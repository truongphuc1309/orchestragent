//! `orchestragent project view <KEY>`.

use std::process::ExitCode;

use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    key: &str,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = workspace::find(&session, api, at).await?;
    let id = workspace.id.as_str();
    let projects = signed_in::get(
        &session,
        |token| async move { api.projects(&token, id).await },
    )
    .await
    .map_err(|error| workspace::failed(error, at))?;
    let project = projects
        .iter()
        .find(|p| p.key.eq_ignore_ascii_case(key.trim()))
        .ok_or_else(|| super::not_found(key))?;
    super::print(project, json)
}
