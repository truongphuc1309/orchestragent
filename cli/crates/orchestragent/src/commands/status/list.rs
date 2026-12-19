//! `orchestragent status list`.

use std::process::ExitCode;

use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = workspace::find(&session, api, at).await?;
    let id = workspace.id.as_str();
    let statuses = signed_in::get(
        &session,
        |token| async move { api.statuses(&token, id).await },
    )
    .await
    .map_err(|error| workspace::failed(error, at))?;
    super::print_all(&statuses, json)
}
