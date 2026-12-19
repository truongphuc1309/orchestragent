//! `orchestragent status create`.

use std::process::ExitCode;

use oa_protocol::CreateStatusRequest;

use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    body: &CreateStatusRequest,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = workspace::find(&session, api, at).await?;
    let id = workspace.id.as_str();
    let check = super::check_list(&workspace.key);
    let status = signed_in::send(&session, &check, |token| async move {
        api.create_status(&token, id, body).await
    })
    .await
    .map_err(|error| workspace::failed(error, at))?;
    super::print_one(&status, json)
}
