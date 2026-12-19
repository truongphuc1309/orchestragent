//! `orchestragent status delete <NAME>`.

use std::process::ExitCode;

use crate::commands::output::plain;
use crate::commands::signed_in::{self, SignedIn};
use crate::commands::workspace;
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    at: &str,
    name: &str,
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
    signed_in::send(&session, &check, |token| async move {
        api.delete_status(&token, id, status_id).await
    })
    .await
    .map_err(|error| super::failed(error, at, name))?;
    if json {
        return super::print_one(&status, json);
    }
    println!("Deleted status: {}", plain(&status.name));
    Ok(ExitCode::SUCCESS)
}
