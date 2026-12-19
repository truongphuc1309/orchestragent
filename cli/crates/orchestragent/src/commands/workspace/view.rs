//! `orchestragent workspace view <KEY>`.

use std::process::ExitCode;

use oa_protocol::{WorkspaceOverview, WorkspaceOwner};
use serde::Serialize;

use super::WorkspaceJson;
use crate::commands::output::{self, plain};
use crate::commands::signed_in::{self, SignedIn};
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    key: &str,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = &super::find(&session, api, key).await?;
    let id = workspace.id.as_str();
    let overview = signed_in::get(&session, |token| async move {
        api.workspace_overview(&token, id).await
    })
    .await
    .map_err(|error| super::failed(error, key))?;

    if json {
        output::json(&ViewJson {
            workspace: workspace.into(),
            overview: (&overview).into(),
            owners: overview.owners.iter().map(OwnerJson::from).collect(),
        })?;
        return Ok(ExitCode::SUCCESS);
    }
    let owners: Vec<String> = overview
        .owners
        .iter()
        .map(|o| plain(&o.display_name))
        .collect();
    let lines = [
        ("Name", plain(&workspace.name)),
        ("Key", plain(&workspace.key)),
        ("Your role", plain(&workspace.role)),
        (
            "Created",
            workspace.created_at.format("%Y-%m-%d").to_string(),
        ),
        ("Owners", owners.join(", ")),
        ("Members", overview.members.to_string()),
        (
            "Pending invitations",
            overview.pending_invitations.to_string(),
        ),
        ("Projects", overview.projects.to_string()),
        ("Open issues", overview.open_issues.to_string()),
        ("Agents", overview.agents.to_string()),
        ("Machines online", overview.machines_online.to_string()),
    ];
    for (label, value) in lines {
        println!("{:<21}{value}", format!("{label}:"));
    }
    Ok(ExitCode::SUCCESS)
}

#[derive(Debug, Serialize)]
struct ViewJson<'a> {
    #[serde(flatten)]
    workspace: WorkspaceJson<'a>,
    overview: CountsJson,
    owners: Vec<OwnerJson<'a>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CountsJson {
    members: u32,
    pending_invitations: u32,
    projects: u32,
    open_issues: u32,
    agents: u32,
    machines_online: u32,
}

impl From<&WorkspaceOverview> for CountsJson {
    fn from(o: &WorkspaceOverview) -> Self {
        Self {
            members: o.members,
            pending_invitations: o.pending_invitations,
            projects: o.projects,
            open_issues: o.open_issues,
            agents: o.agents,
            machines_online: o.machines_online,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct OwnerJson<'a> {
    id: &'a str,
    display_name: &'a str,
}

impl<'a> From<&'a WorkspaceOwner> for OwnerJson<'a> {
    fn from(o: &'a WorkspaceOwner) -> Self {
        Self {
            id: &o.id,
            display_name: &o.display_name,
        }
    }
}
