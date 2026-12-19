//! The projects of a workspace. Changes need an owner or admin; the server checks the role on every call.

pub mod archive;
pub mod create;
pub mod edit;
pub mod list;
pub mod restore;
pub mod view;

use std::process::ExitCode;

use anyhow::anyhow;
use chrono::{DateTime, Utc};
use clap::{Args, Subcommand};
use oa_protocol::{Project, codes};
use serde::Serialize;

use crate::commands::output::{self, plain};
use crate::commands::signed_in;
use crate::commands::workspace::{self, WorkspaceArg};
use crate::config::DataDir;

#[derive(Debug, Subcommand)]
pub enum ProjectCommand {
    /// List the projects: active ones first, each group by name.
    List {
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Show one project with its description.
    View {
        /// The project's key, for example WEB (any case).
        key: String,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Create a project (owners and admins).
    Create {
        /// One line, at most 80 characters.
        #[arg(long)]
        name: String,
        /// 2 to 10 letters, unique in the workspace. It can never be changed.
        #[arg(long)]
        key: String,
        /// What the project is for, at most 2,000 characters.
        #[arg(long, value_name = "TEXT")]
        description: Option<String>,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Change the name or the description (owners and admins).
    Edit {
        /// The project's key, for example WEB (any case).
        key: String,
        #[command(flatten)]
        changes: ProjectChanges,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Archive a project: it becomes read only and leaves the sidebar (owners and admins).
    Archive {
        /// The project's key, for example WEB (any case).
        key: String,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Make an archived project active again (owners and admins).
    Restore {
        /// The project's key, for example WEB (any case).
        key: String,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
}

/// At least one of them; what is not given stays as it is.
#[derive(Debug, Args)]
#[group(required = true, multiple = true)]
pub struct ProjectChanges {
    /// New name.
    #[arg(long)]
    name: Option<String>,
    /// New description; an empty text clears it.
    #[arg(long, value_name = "TEXT")]
    description: Option<String>,
}

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    command: &ProjectCommand,
) -> anyhow::Result<ExitCode> {
    match command {
        ProjectCommand::List { at, json } => {
            list::run(data, server_flag, &at.workspace, *json).await
        }
        ProjectCommand::View { key, at, json } => {
            view::run(data, server_flag, &at.workspace, key, *json).await
        }
        ProjectCommand::Create {
            name,
            key,
            description,
            at,
            json,
        } => {
            let body = oa_protocol::CreateProjectRequest {
                name: name.clone(),
                key: key.clone(),
                description: description.clone(),
            };
            create::run(data, server_flag, &at.workspace, &body, *json).await
        }
        ProjectCommand::Edit {
            key,
            changes,
            at,
            json,
        } => {
            let body = oa_protocol::EditProjectRequest {
                name: changes.name.clone(),
                description: changes.description.clone(),
            };
            edit::run(data, server_flag, &at.workspace, key, &body, *json).await
        }
        ProjectCommand::Archive { key, at, json } => {
            archive::run(data, server_flag, &at.workspace, key, *json).await
        }
        ProjectCommand::Restore { key, at, json } => {
            restore::run(data, server_flag, &at.workspace, key, *json).await
        }
    }
}

/// `key` as a part of an address; text that cannot be a key names no project and is never sent.
fn address(key: &str) -> anyhow::Result<&str> {
    let key = key.trim();
    if (2..=10).contains(&key.len()) && key.bytes().all(|b| b.is_ascii_alphabetic()) {
        Ok(key)
    } else {
        Err(not_found(key))
    }
}

fn not_found(key: &str) -> anyhow::Error {
    anyhow!("Project not found: {}", plain(key))
}

/// The error of a call about the project `key` in the workspace that the person named `at`.
fn failed(error: anyhow::Error, at: &str, key: &str) -> anyhow::Error {
    if signed_in::refused_with(&error, codes::PROJECT_NOT_FOUND) {
        return not_found(key);
    }
    workspace::failed(error, at)
}

/// Where to look when a change got no answer.
fn check_list(workspace_key: &str) -> String {
    format!("orchestragent project list --workspace {workspace_key}")
}

fn state(project: &Project) -> &'static str {
    if project.archived {
        "archived"
    } else {
        "active"
    }
}

fn print(project: &Project, json: bool) -> anyhow::Result<ExitCode> {
    if json {
        output::json(&ProjectJson::from(project))?;
        return Ok(ExitCode::SUCCESS);
    }
    // The description comes last and its further lines are indented, so that none of them can look like a field.
    let description: Vec<String> = project.description.lines().map(plain).collect();
    let lines = [
        ("Name", plain(&project.name)),
        ("Key", plain(&project.key)),
        ("State", state(project).to_string()),
        ("Created", project.created_at.format("%Y-%m-%d").to_string()),
        ("Issues", project.issue_count.to_string()),
        ("Description", description.join("\n             ")),
    ];
    for (label, value) in lines {
        println!(
            "{}",
            format!("{:<13}{value}", format!("{label}:")).trim_end()
        );
    }
    Ok(ExitCode::SUCCESS)
}

/// A project in the `--json` output. Programs rely on these names: add fields, never rename or remove one.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectJson<'a> {
    id: &'a str,
    key: &'a str,
    name: &'a str,
    description: &'a str,
    archived: bool,
    issue_count: u32,
    created_at: DateTime<Utc>,
}

impl<'a> From<&'a Project> for ProjectJson<'a> {
    fn from(p: &'a Project) -> Self {
        Self {
            id: &p.id,
            key: &p.key,
            name: &p.name,
            description: &p.description,
            archived: p.archived,
            issue_count: p.issue_count,
            created_at: p.created_at,
        }
    }
}
