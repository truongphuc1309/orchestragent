//! What every command that needs a connected machine shares: the stored sign-in, a patient GET and a change that is
//! sent once.

use std::future::Future;
use std::time::Duration;

use anyhow::anyhow;

use crate::client::session::{Session, SessionError};
use crate::client::{Api, ApiError};
use crate::config::DataDir;
use crate::config::credentials::{CredentialStore, Credentials};

/// Tries when the server is temporarily unavailable (503 or no answer), with growing waits between them.
const TRIES: u32 = 3;

/// This machine's sign-in on one server.
pub struct SignedIn {
    pub server: String,
    pub api: Api,
    store: CredentialStore,
    credentials: Credentials,
}

impl SignedIn {
    /// `SessionError::SignedOut` when this machine has no credentials for the server.
    pub fn open(data: &DataDir, server_flag: Option<&str>) -> anyhow::Result<Self> {
        let server = crate::config::server(data, server_flag)?;
        let store = CredentialStore::open(data);
        let credentials = store.load(&server)?.ok_or(SessionError::SignedOut)?;
        Ok(Self {
            api: Api::new(&server)?,
            server,
            store,
            credentials,
        })
    }

    pub fn session(&self) -> Session<'_> {
        Session::new(
            &self.api,
            &self.server,
            &self.store,
            self.credentials.clone(),
        )
    }
}

/// Calls the server, trying again while it is temporarily unavailable. Only for requests that change nothing.
pub async fn get<T, F, Fut>(session: &Session<'_>, request: F) -> Result<T, SessionError>
where
    F: Fn(String) -> Fut,
    Fut: Future<Output = Result<T, ApiError>>,
{
    let mut attempt = 0;
    loop {
        attempt += 1;
        match session.call(&request).await {
            Err(SessionError::Unavailable(error)) if attempt < TRIES => {
                eprintln!("{error}; trying again...");
                tokio::time::sleep(Duration::from_secs(u64::from(attempt))).await;
            }
            other => return other,
        }
    }
}

/// Sends a change. Never sent again by itself, since the server may have made it before the answer was lost: then the
/// error says so and names the command to `check` with. (A renewed access token is no repeat: the server refused
/// the first request before it did anything.)
pub async fn send<T, F, Fut>(session: &Session<'_>, check: &str, request: F) -> anyhow::Result<T>
where
    F: Fn(String) -> Fut,
    Fut: Future<Output = Result<T, ApiError>>,
{
    session.call(request).await.map_err(|error| match &error {
        SessionError::Unavailable(e) | SessionError::Api(e) if e.leaves_doubt() => anyhow!(
            "{}. The change may have been applied; it was not sent again. Check with: {check}",
            e.to_string().trim_end_matches('.')
        ),
        _ => error.into(),
    })
}

/// True when the server refused with this `code`.
pub fn refused_with(error: &anyhow::Error, code: &str) -> bool {
    matches!(error.downcast_ref(), Some(SessionError::Api(e)) if e.is(code))
}
