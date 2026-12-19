//! `orchestragent project list`.

use std::process::ExitCode;

use super::ProjectJson;
use crate::commands::output::{self, plain};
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
    let projects = signed_in::get(
        &session,
        |token| async move { api.projects(&token, id).await },
    )
    .await
    .map_err(|error| workspace::failed(error, at))?;

    if json {
        let all: Vec<ProjectJson> = projects.iter().map(ProjectJson::from).collect();
        output::json(&all)?;
    } else if projects.is_empty() {
        println!("This workspace has no projects.");
    } else {
        let mut rows = vec![["KEY", "NAME", "STATE"].map(String::from)];
        rows.extend(
            projects
                .iter()
                .map(|p| [plain(&p.key), plain(&p.name), super::state(p).to_string()]),
        );
        print!("{}", output::table(&rows));
    }
    Ok(ExitCode::SUCCESS)
}
