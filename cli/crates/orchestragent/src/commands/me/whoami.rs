//! `orchestragent whoami`: checks the stored credentials with the server and says whose they are.

use std::process::ExitCode;
use std::time::Duration;

use crate::client::Api;
use crate::client::session::{Session, SessionError};
use crate::commands::NOT_SIGNED_IN;
use crate::config::DataDir;
use crate::config::credentials::CredentialStore;

/// Tries when the server is temporarily unavailable (503 or no answer), with growing waits between them.
const TRIES: u32 = 3;

pub async fn run(data: &DataDir, server_flag: Option<&str>) -> anyhow::Result<ExitCode> {
    let server = crate::config::server(data, server_flag)?;
    let store = CredentialStore::open(data);
    let Some(credentials) = store.load(&server)? else {
        eprintln!("{NOT_SIGNED_IN}");
        return Ok(ExitCode::FAILURE);
    };
    let api = Api::new(&server)?;
    let session = Session::new(&api, &server, &store, credentials);

    let mut attempt = 0;
    let me = loop {
        attempt += 1;
        match session
            .call(|token| {
                let api = &api;
                async move { api.me(&token).await }
            })
            .await
        {
            Ok(me) => break me,
            Err(SessionError::SignedOut) => {
                eprintln!("{NOT_SIGNED_IN}");
                return Ok(ExitCode::FAILURE);
            }
            Err(SessionError::Unavailable(error)) if attempt < TRIES => {
                eprintln!("{error}; trying again...");
                tokio::time::sleep(Duration::from_secs(u64::from(attempt))).await;
            }
            Err(error) => return Err(error.into()),
        }
    };

    let expires = session.credentials().await.refresh_expires_at;
    println!("Signed in as {} <{}>", me.display_name, me.email);
    println!("Server:   {server}");
    println!("Computer: {} ({})", me.machine.hostname, me.machine.os);
    println!(
        "Expires:  {} if this computer is not used before then",
        expires.format("%Y-%m-%d %H:%M UTC")
    );
    Ok(ExitCode::SUCCESS)
}
