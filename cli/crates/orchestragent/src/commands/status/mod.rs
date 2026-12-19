//! The statuses of the issues of a workspace (not the state of the daemon: that will be `daemon status`). Changes need
//! an owner or admin; the server checks the role on every call.

pub mod create;
pub mod delete;
pub mod edit;
pub mod list;
pub mod r#move;

use std::process::ExitCode;

use anyhow::anyhow;
use clap::{Args, Subcommand, ValueEnum};
use oa_protocol::{Status, codes};
use serde::Serialize;

use crate::client::Api;
use crate::client::session::Session;
use crate::commands::output::{self, plain};
use crate::commands::signed_in;
use crate::commands::workspace::{self, WorkspaceArg};
use crate::config::DataDir;

#[derive(Debug, Subcommand)]
pub enum StatusCommand {
    /// List the statuses in their order: by category, then by place.
    List {
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Add a status, last in its category (owners and admins).
    Create {
        /// One line, at most 30 characters, unique in the workspace.
        #[arg(long)]
        name: String,
        #[arg(long)]
        color: Color,
        /// What the status means: work not started, being worked on, or finished.
        #[arg(long)]
        category: Category,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Change name, colour or category; a new category puts the status last in it (owners and admins).
    Edit {
        /// The status's name now, for example "Code review" (any case).
        status: String,
        #[command(flatten)]
        changes: StatusChanges,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Move a status one place up or down inside its category, and print all of them (owners and admins).
    Move {
        /// The status's name, for example "Code review" (any case).
        status: String,
        direction: Direction,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Delete a status, without asking; every category keeps at least one (owners and admins).
    Delete {
        /// The status's name, for example "Code review" (any case).
        status: String,
        #[command(flatten)]
        at: WorkspaceArg,
        /// Print JSON for programs: the deleted status.
        #[arg(long)]
        json: bool,
    },
}

/// At least one of them; what is not given stays as it is.
#[derive(Debug, Args)]
#[group(required = true, multiple = true)]
pub struct StatusChanges {
    /// New name.
    #[arg(long)]
    name: Option<String>,
    /// New colour.
    #[arg(long)]
    color: Option<Color>,
    /// New category.
    #[arg(long)]
    category: Option<Category>,
}

#[derive(Clone, Copy, Debug, ValueEnum)]
pub enum Color {
    Grey,
    Blue,
    Green,
    Yellow,
    Red,
    Purple,
    Orange,
    Teal,
    Pink,
}

#[derive(Clone, Copy, Debug, ValueEnum)]
#[value(rename_all = "snake_case")]
pub enum Category {
    Todo,
    InProgress,
    Done,
}

#[derive(Clone, Copy, Debug, ValueEnum)]
pub enum Direction {
    Up,
    Down,
}

/// The word of the command line, which is the one of the daemon API.
fn code(value: impl ValueEnum) -> String {
    value
        .to_possible_value()
        .map(|v| v.get_name().to_string())
        .unwrap_or_default()
}

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    command: &StatusCommand,
) -> anyhow::Result<ExitCode> {
    match command {
        StatusCommand::List { at, json } => {
            list::run(data, server_flag, &at.workspace, *json).await
        }
        StatusCommand::Create {
            name,
            color,
            category,
            at,
            json,
        } => {
            let body = oa_protocol::CreateStatusRequest {
                name: name.clone(),
                color: code(*color),
                category: code(*category),
            };
            create::run(data, server_flag, &at.workspace, &body, *json).await
        }
        StatusCommand::Edit {
            status,
            changes,
            at,
            json,
        } => {
            let body = oa_protocol::EditStatusRequest {
                name: changes.name.clone(),
                color: changes.color.map(code),
                category: changes.category.map(code),
            };
            edit::run(data, server_flag, &at.workspace, status, &body, *json).await
        }
        StatusCommand::Move {
            status,
            direction,
            at,
            json,
        } => {
            let body = oa_protocol::MoveStatusRequest {
                direction: code(*direction),
            };
            r#move::run(data, server_flag, &at.workspace, status, &body, *json).await
        }
        StatusCommand::Delete { status, at, json } => {
            delete::run(data, server_flag, &at.workspace, status, *json).await
        }
    }
}

/// The status with this name, ignoring case; `at` is the workspace as the person named it, `id` its ID.
async fn find(
    session: &Session<'_>,
    api: &Api,
    at: &str,
    id: &str,
    name: &str,
) -> anyhow::Result<Status> {
    let wanted = name.trim().to_lowercase();
    signed_in::get(
        session,
        |token| async move { api.statuses(&token, id).await },
    )
    .await
    .map_err(|error| workspace::failed(error, at))?
    .into_iter()
    .find(|s| s.name.to_lowercase() == wanted)
    .ok_or_else(|| not_found(name))
}

fn not_found(name: &str) -> anyhow::Error {
    anyhow!("Status not found: {}", plain(name))
}

/// The error of a change of the status that the person named `name` in the workspace `at`.
fn failed(error: anyhow::Error, at: &str, name: &str) -> anyhow::Error {
    if signed_in::refused_with(&error, codes::STATUS_NOT_FOUND) {
        return not_found(name);
    }
    workspace::failed(error, at)
}

/// Where to look when a change got no answer.
fn check_list(workspace_key: &str) -> String {
    format!("orchestragent status list --workspace {workspace_key}")
}

/// Colours and categories are printed as the words that the commands take.
fn print_table(statuses: &[Status]) {
    let mut rows = vec![["NAME", "CATEGORY", "COLOR", "ISSUES"].map(String::from)];
    rows.extend(statuses.iter().map(|s| {
        [
            plain(&s.name),
            plain(&s.category),
            plain(&s.color),
            s.issue_count.to_string(),
        ]
    }));
    print!("{}", output::table(&rows));
}

fn print_all(statuses: &[Status], json: bool) -> anyhow::Result<ExitCode> {
    if json {
        let all: Vec<StatusJson> = statuses.iter().map(StatusJson::from).collect();
        output::json(&all)?;
    } else {
        print_table(statuses);
    }
    Ok(ExitCode::SUCCESS)
}

fn print_one(status: &Status, json: bool) -> anyhow::Result<ExitCode> {
    if json {
        output::json(&StatusJson::from(status))?;
    } else {
        print_table(std::slice::from_ref(status));
    }
    Ok(ExitCode::SUCCESS)
}

/// A status in the `--json` output. Programs rely on these names: add fields, never rename or remove one.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StatusJson<'a> {
    id: &'a str,
    name: &'a str,
    color: &'a str,
    category: &'a str,
    issue_count: u32,
}

impl<'a> From<&'a Status> for StatusJson<'a> {
    fn from(s: &'a Status) -> Self {
        Self {
            id: &s.id,
            name: &s.name,
            color: &s.color,
            category: &s.category,
            issue_count: s.issue_count,
        }
    }
}
