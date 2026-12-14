//! The computer's signed-in session: hands out a fresh access token and renews the pair (design D8).
//!
//! - One renewal at a time in this process (a mutex), when the access token expires within 60 s or once after a
//!   401 `auth.token_expired`.
//! - 409 `auth.refresh_superseded`: another process renewed first; reload the stored pair and use it.
//! - 401 from the refresh endpoint (or `auth.unauthenticated` anywhere): signed out; the stored entry is deleted.
//! - 503 or no answer: the tokens are kept, the caller retries later.

use std::future::Future;
use std::time::Duration;

use chrono::Utc;
use oa_protocol::codes;
use tokio::sync::Mutex;

use super::{Api, ApiError};
use crate::config::credentials::{CredentialStore, Credentials};

/// Renew when the access token has less than this left.
const MARGIN: chrono::Duration = chrono::Duration::seconds(60);

#[derive(Debug, thiserror::Error)]
pub enum SessionError {
    /// The credentials are no longer accepted: run `orchestragent login`.
    #[error("signed out")]
    SignedOut,
    /// The server could not check the credentials right now; they are kept.
    #[error("{0}")]
    Unavailable(ApiError),
    #[error("{0}")]
    Api(ApiError),
    #[error(transparent)]
    Store(#[from] anyhow::Error),
}

impl From<ApiError> for SessionError {
    fn from(error: ApiError) -> Self {
        if error.status() == Some(401) {
            Self::SignedOut
        } else if error.is_temporary() {
            Self::Unavailable(error)
        } else {
            Self::Api(error)
        }
    }
}

pub struct Session<'a> {
    api: &'a Api,
    server: &'a str,
    store: &'a CredentialStore,
    current: Mutex<Credentials>,
}

impl<'a> Session<'a> {
    pub fn new(
        api: &'a Api,
        server: &'a str,
        store: &'a CredentialStore,
        credentials: Credentials,
    ) -> Self {
        Self {
            api,
            server,
            store,
            current: Mutex::new(credentials),
        }
    }

    /// The credentials as they are now (after any renewal).
    pub async fn credentials(&self) -> Credentials {
        self.current.lock().await.clone()
    }

    /// Calls the server with a valid access token, renewing the pair first or after one `auth.token_expired`.
    pub async fn call<T, F, Fut>(&self, request: F) -> Result<T, SessionError>
    where
        F: Fn(String) -> Fut,
        Fut: Future<Output = Result<T, ApiError>>,
    {
        let token = self.access_token().await?;
        let result = match request(token.clone()).await {
            Err(error) if error.is(codes::TOKEN_EXPIRED) => {
                let token = {
                    let mut current = self.current.lock().await;
                    if current.access_token == token {
                        self.renew(&mut current).await?;
                    }
                    current.access_token.clone()
                };
                request(token).await
            }
            other => other,
        };
        result.map_err(|error| self.signed_out_if_refused(error.into()))
    }

    async fn access_token(&self) -> Result<String, SessionError> {
        let mut current = self.current.lock().await;
        if current.access_expires_at - Utc::now() <= MARGIN {
            self.renew(&mut current).await?;
        }
        Ok(current.access_token.clone())
    }

    /// Renews the pair held in `current` and stores it. Called with the lock held.
    async fn renew(&self, current: &mut Credentials) -> Result<(), SessionError> {
        // Another process (a second command next to `start`) may have renewed already.
        if self.adopt_stored(current)? {
            return Ok(());
        }
        for attempt in 1..=3u32 {
            match self.api.refresh(&current.refresh_token).await {
                Ok(pair) => {
                    *current = pair.into();
                    self.store.save(self.server, current)?;
                    return Ok(());
                }
                Err(error) if error.is(codes::REFRESH_SUPERSEDED) => {
                    // The winner stores its pair a moment later.
                    tokio::time::sleep(Duration::from_millis(300 * u64::from(attempt))).await;
                    if self.adopt_stored(current)? {
                        return Ok(());
                    }
                }
                Err(error) => return Err(self.signed_out_if_refused(error.into())),
            }
        }
        Err(SessionError::Api(ApiError::Unexpected(
            "the sign-in was renewed elsewhere, but its new credentials were not found".into(),
        )))
    }

    /// Takes the stored pair when it is newer than `current`; true when it did.
    fn adopt_stored(&self, current: &mut Credentials) -> Result<bool, SessionError> {
        match self.store.load(self.server)? {
            Some(stored) if stored.refresh_token != current.refresh_token => {
                *current = stored;
                Ok(true)
            }
            _ => Ok(false),
        }
    }

    /// A refused sign-in removes the stored entry: it can never work again.
    fn signed_out_if_refused(&self, error: SessionError) -> SessionError {
        if matches!(error, SessionError::SignedOut) {
            let _ = self.store.delete(self.server);
        }
        error
    }
}
