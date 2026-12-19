//! `orchestragent status move <NAME> <up|down>`.

use std::process::ExitCode;

use oa_protocol::MoveStatusRequest;

use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    name: &str,
    body: &MoveStatusRequest,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = workspace::find(&session, api, at).await?;
    let id = workspace.id.as_str();
    let status = super::find(&session, api, at, id, name).await?;
    let status_id = status.id.as_str();
    let check = super::check_list(&workspace.key);
    let all = signed_in::send(&session, &check, |token| async move {
        api.move_status(&token, id, status_id, body).await
    })
    .await
    .map_err(|error| super::failed(error, at, name))?;
    super::print_all(&all, json)
}
