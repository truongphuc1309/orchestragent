//! What every command that needs a connected machine shares: the stored sign-in and a patient GET.

use std::future::Future;
use std::time::Duration;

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
