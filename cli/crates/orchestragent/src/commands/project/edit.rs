//! `orchestragent project edit <KEY>`.

use std::process::ExitCode;

use oa_protocol::EditProjectRequest;

use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    key: &str,
    body: &EditProjectRequest,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let key = super::address(key)?;
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = workspace::find(&session, api, at).await?;
    let id = workspace.id.as_str();
    let check = format!(
        "orchestragent project view {key} --workspace {}",
        workspace.key
    );
    let project = signed_in::send(&session, &check, |token| async move {
        api.edit_project(&token, id, key, body).await
    })
    .await
    .map_err(|error| super::failed(error, at, key))?;
    super::print(&project, json)
}
