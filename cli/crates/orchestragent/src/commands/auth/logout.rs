//! `orchestragent logout`: ends the connection on the server, then removes the credentials here even when the
//! server cannot be reached (and says so).

use std::process::ExitCode;

use crate::client::Api;
use crate::config::DataDir;
use crate::config::credentials::CredentialStore;

pub async fn run(data: &DataDir, server_flag: Option<&str>) -> anyhow::Result<ExitCode> {
    let server = crate::config::server(data, server_flag)?;
    let store = CredentialStore::open(data);
    let Some(credentials) = store.load(&server)? else {
        println!("Not signed in on {server}.");
        return Ok(ExitCode::SUCCESS);
    };
    let told = Api::new(&server)?.revoke(&credentials.refresh_token).await;
    store.delete(&server)?;
    match told {
        Ok(()) => println!("Signed out: this computer is disconnected from {server}."),
        // The server had already ended this connection.
        Err(error) if error.status() == Some(401) => {
            println!("Signed out: this computer is disconnected from {server}.");
        }
        Err(error) => {
            println!("Signed out on this computer, but {server} could not be told ({error}).");
            println!("The computer stays listed until you disconnect it on the Computers page.");
        }
    }
    Ok(ExitCode::SUCCESS)
}
