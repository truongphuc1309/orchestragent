//! `orchestragent workspace list`.

use std::process::ExitCode;

use super::WorkspaceJson;
use crate::commands::output::{self, plain};
use crate::commands::signed_in::{self, SignedIn};
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspaces = signed_in::get(
        &session,
        |token| async move { api.workspaces(&token).await },
    )
    .await?;

    if json {
        let all: Vec<WorkspaceJson> = workspaces.iter().map(WorkspaceJson::from).collect();
        output::json(&all)?;
    } else if workspaces.is_empty() {
        println!("You are not a member of any workspace.");
    } else {
        let mut rows = vec![["KEY", "NAME", "ROLE"].map(String::from)];
        rows.extend(
            workspaces
                .iter()
                .map(|w| [plain(&w.key), plain(&w.name), plain(&w.role)]),
        );
        print!("{}", output::table(&rows));
    }
    Ok(ExitCode::SUCCESS)
}
