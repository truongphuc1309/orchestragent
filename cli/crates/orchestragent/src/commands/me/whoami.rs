//! `orchestragent whoami`: checks the stored credentials with the server and says whose they are.

use std::process::ExitCode;

use crate::commands::signed_in::{self, SignedIn};
use crate::config::DataDir;

pub async fn run(data: &DataDir, server_flag: Option<&str>) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let me = signed_in::get(&session, |token| async move { api.me(&token).await }).await?;

    let expires = session.credentials().await.refresh_expires_at;
    println!("Signed in as {} <{}>", me.display_name, me.email);
    println!("Server:   {}", machine.server);
    println!("Computer: {} ({})", me.machine.hostname, me.machine.os);
    println!(
        "Expires:  {} if this computer is not used before then",
        expires.format("%Y-%m-%d %H:%M UTC")
    );
    Ok(ExitCode::SUCCESS)
}
