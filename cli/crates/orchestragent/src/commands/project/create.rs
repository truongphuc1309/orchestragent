//! `orchestragent project create`.

use std::process::ExitCode;

use oa_protocol::CreateProjectRequest;

use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    body: &CreateProjectRequest,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = workspace::find(&session, api, at).await?;
    let id = workspace.id.as_str();
    let check = super::check_list(&workspace.key);
    let project = signed_in::send(&session, &check, |token| async move {
        api.create_project(&token, id, body).await
    })
    .await
    .map_err(|error| super::failed(error, at, &body.key))?;
    super::print(&project, json)
}
