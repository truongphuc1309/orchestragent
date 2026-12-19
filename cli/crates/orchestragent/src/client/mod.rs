//! HTTP client of the daemon API and the sign-in endpoints. No retries here: callers decide (see `session`).

pub mod session;

use std::time::Duration;

use oa_protocol::{
    DaemonMe, DeviceAuthorizationRequest, DeviceAuthorizationResponse, DeviceTokenRequest, Problem,
    RefreshRequest, RevokeRequest, TokenPair, Workspace, WorkspaceMember, WorkspaceOverview,
};
use serde::Serialize;
use serde::de::DeserializeOwned;

/// A failed call.
#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    /// The server answered with an error (ProblemDetail, or a bare status).
    #[error("{}", problem_text(.0))]
    Problem(Box<Problem>),
    /// No answer: connection refused or dropped, timeout.
    #[error("the server could not be reached: {0}")]
    Network(String),
    /// An answer that does not follow the contract.
    #[error("the server sent an unexpected answer: {0}")]
    Unexpected(String),
}

fn problem_text(problem: &Problem) -> String {
    match (&problem.detail, &problem.code) {
        (Some(detail), _) => detail.clone(),
        (None, Some(code)) => format!("the server answered {} ({code})", problem.status),
        (None, None) => format!("the server answered {}", problem.status),
    }
}

impl ApiError {
    /// True when the server answered with this `code`.
    pub fn is(&self, code: &str) -> bool {
        matches!(self, Self::Problem(p) if p.is(code))
    }

    pub fn status(&self) -> Option<u16> {
        match self {
            Self::Problem(p) => Some(p.status),
            _ => None,
        }
    }

    /// Worth trying again later: no answer, or the server is temporarily unable to answer.
    pub fn is_temporary(&self) -> bool {
        match self {
            Self::Network(_) => true,
            Self::Problem(p) => matches!(p.status, 429 | 502 | 503 | 504),
            Self::Unexpected(_) => false,
        }
    }
}

/// One server.
#[derive(Clone)]
pub struct Api {
    http: reqwest::Client,
    base: String,
}

impl Api {
    pub fn new(base: &str) -> anyhow::Result<Self> {
        let http = reqwest::Client::builder()
            .user_agent(concat!("orchestragent/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(30))
            .build()?;
        Ok(Self {
            http,
            base: base.trim_end_matches('/').to_string(),
        })
    }

    pub async fn start_device(
        &self,
        body: &DeviceAuthorizationRequest,
    ) -> Result<DeviceAuthorizationResponse, ApiError> {
        self.post("/api/auth/device", body, None).await
    }

    pub async fn device_token(&self, body: &DeviceTokenRequest) -> Result<TokenPair, ApiError> {
        self.post("/api/auth/device/token", body, None).await
    }

    pub async fn refresh(&self, refresh_token: &str) -> Result<TokenPair, ApiError> {
        let body = RefreshRequest {
            refresh_token: refresh_token.to_string(),
        };
        self.post("/api/auth/token/refresh", &body, None).await
    }

    pub async fn revoke(&self, refresh_token: &str) -> Result<(), ApiError> {
        let body = RevokeRequest {
            refresh_token: refresh_token.to_string(),
        };
        let response = self
            .send(
                self.http
                    .post(self.url("/api/auth/token/revoke"))
                    .json(&body),
            )
            .await?;
        drop(response);
        Ok(())
    }

    pub async fn me(&self, access_token: &str) -> Result<DaemonMe, ApiError> {
        self.get("/api/daemon/me", access_token).await
    }

    pub async fn workspaces(&self, access_token: &str) -> Result<Vec<Workspace>, ApiError> {
        self.get("/api/daemon/workspaces", access_token).await
    }

    pub async fn workspace_overview(
        &self,
        access_token: &str,
        id: &str,
    ) -> Result<WorkspaceOverview, ApiError> {
        self.get(
            &format!("/api/daemon/workspaces/{id}/overview"),
            access_token,
        )
        .await
    }

    pub async fn workspace_members(
        &self,
        access_token: &str,
        id: &str,
    ) -> Result<Vec<WorkspaceMember>, ApiError> {
        self.get(
            &format!("/api/daemon/workspaces/{id}/members"),
            access_token,
        )
        .await
    }

    fn url(&self, path: &str) -> String {
        format!("{}{path}", self.base)
    }

    async fn get<T: DeserializeOwned>(
        &self,
        path: &str,
        access_token: &str,
    ) -> Result<T, ApiError> {
        let request = self.http.get(self.url(path)).bearer_auth(access_token);
        read_json(self.send(request).await?).await
    }

    async fn post<B: Serialize, T: DeserializeOwned>(
        &self,
        path: &str,
        body: &B,
        bearer: Option<&str>,
    ) -> Result<T, ApiError> {
        let mut request = self.http.post(self.url(path)).json(body);
        if let Some(token) = bearer {
            request = request.bearer_auth(token);
        }
        read_json(self.send(request).await?).await
    }

    /// Sends and turns an error status into `ApiError::Problem`.
    async fn send(&self, request: reqwest::RequestBuilder) -> Result<reqwest::Response, ApiError> {
        let response = request.send().await.map_err(network)?;
        let status = response.status();
        if status.is_success() {
            return Ok(response);
        }
        let text = response.text().await.unwrap_or_default();
        let problem = serde_json::from_str::<Problem>(&text).unwrap_or(Problem {
            problem_type: None,
            title: None,
            status: status.as_u16(),
            detail: None,
            instance: None,
            code: None,
        });
        Err(ApiError::Problem(Box::new(Problem {
            status: status.as_u16(),
            ..problem
        })))
    }
}

async fn read_json<T: DeserializeOwned>(response: reqwest::Response) -> Result<T, ApiError> {
    let text = response.text().await.map_err(network)?;
    serde_json::from_str(&text).map_err(|e| ApiError::Unexpected(e.to_string()))
}

/// The error without the request it came from (reqwest's text names the URL, which is fine, but keep it short).
fn network(error: reqwest::Error) -> ApiError {
    let kind = if error.is_timeout() {
        "timed out"
    } else if error.is_connect() {
        "connection failed"
    } else {
        "connection error"
    };
    ApiError::Network(kind.to_string())
}

#[cfg(test)]
mod tests {
    use oa_protocol::codes;
    use wiremock::matchers::{body_json, header, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    use super::*;

    #[tokio::test]
    async fn a_problem_answer_keeps_its_status_and_code() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/api/auth/token/refresh"))
            .and(body_json(serde_json::json!({"refreshToken": "old"})))
            .respond_with(ResponseTemplate::new(409).set_body_json(serde_json::json!({
                "status": 409, "code": "auth.refresh_superseded", "detail": "Another request already renewed this sign-in."
            })))
            .mount(&server)
            .await;
        let error = Api::new(&server.uri())
            .unwrap()
            .refresh("old")
            .await
            .unwrap_err();
        assert!(error.is(codes::REFRESH_SUPERSEDED));
        assert_eq!(error.status(), Some(409));
        assert!(!error.is_temporary());
        assert_eq!(
            error.to_string(),
            "Another request already renewed this sign-in."
        );
    }

    #[tokio::test]
    async fn an_answer_without_a_problem_body_still_has_its_status() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(ResponseTemplate::new(503).set_body_string("<html>"))
            .mount(&server)
            .await;
        let error = Api::new(&server.uri()).unwrap().me("t").await.unwrap_err();
        assert_eq!(error.status(), Some(503));
        assert!(error.is_temporary());
    }

    #[tokio::test]
    async fn the_access_token_goes_in_the_authorization_header_and_nowhere_else() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/daemon/me"))
            .and(header("authorization", "Bearer token-1"))
            .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
                "userId": "u", "email": "ada@example.com", "displayName": "Ada", "machine": {
                    "id": "m", "machineId": "x", "hostname": "h", "os": "linux", "cliVersion": "0.1.0",
                    "connectedAt": "2026-12-13T10:00:00Z", "lastSeenAt": "2026-12-13T10:00:00Z"}
            })))
            .mount(&server)
            .await;
        let me = Api::new(&server.uri())
            .unwrap()
            .me("token-1")
            .await
            .unwrap();
        assert_eq!(me.display_name, "Ada");
        let requests = server.received_requests().await.unwrap();
        assert!(!requests[0].url.as_str().contains("token-1"));
    }

    #[tokio::test]
    async fn no_answer_is_a_temporary_network_error() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        drop(listener);
        let error = Api::new(&format!("http://{address}"))
            .unwrap()
            .refresh("r")
            .await
            .unwrap_err();
        assert!(matches!(error, ApiError::Network(_)), "{error:?}");
        assert!(error.is_temporary());
    }
}
