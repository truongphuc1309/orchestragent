//! The workspaces of the signed-in person. Read only: changes are made in the web app.

pub mod list;
pub mod members;
pub mod view;

use std::process::ExitCode;

use anyhow::anyhow;
use chrono::{DateTime, Utc};
use clap::Subcommand;
use oa_protocol::{Workspace, codes};
use serde::Serialize;

use crate::client::Api;
use crate::client::session::{Session, SessionError};
use crate::commands::output::plain;
use crate::commands::signed_in;
use crate::config::DataDir;

#[derive(Debug, Subcommand)]
pub enum WorkspaceCommand {
    /// List the workspaces you belong to, the one you opened last first.
    List {
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// Show one workspace: your role, its owners and how much is in it.
    View {
        /// The workspace's key, for example ACME (any case).
        key: String,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
    /// List the members of one workspace: name, email address, role and when they joined.
    Members {
        /// The workspace's key, for example ACME (any case).
        key: String,
        /// Print JSON for programs.
        #[arg(long)]
        json: bool,
    },
}

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    command: &WorkspaceCommand,
) -> anyhow::Result<ExitCode> {
    match command {
        WorkspaceCommand::List { json } => list::run(data, server_flag, *json).await,
        WorkspaceCommand::View { key, json } => view::run(data, server_flag, key, *json).await,
        WorkspaceCommand::Members { key, json } => {
            members::run(data, server_flag, key, *json).await
        }
    }
}

/// The person's workspace with this key, in any case.
async fn find(session: &Session<'_>, api: &Api, key: &str) -> anyhow::Result<Workspace> {
    signed_in::get(session, |token| async move { api.workspaces(&token).await })
        .await?
        .into_iter()
        .find(|w| w.key.eq_ignore_ascii_case(key))
        .ok_or_else(|| not_found(key))
}

/// One message for "no such workspace", "not a member" and "removed a moment ago": nobody learns which.
fn not_found(key: &str) -> anyhow::Error {
    anyhow!("Workspace not found: {}", plain(key))
}

/// The error of a call about the workspace that `find` returned for `key`.
fn failed(error: SessionError, key: &str) -> anyhow::Error {
    match error {
        SessionError::Api(e) if e.is(codes::WORKSPACE_NOT_FOUND) => not_found(key),
        other => other.into(),
    }
}

/// A workspace in the `--json` output. Programs rely on these names: add fields, never rename or remove one.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct WorkspaceJson<'a> {
    id: &'a str,
    key: &'a str,
    name: &'a str,
    role: &'a str,
    created_at: DateTime<Utc>,
}

impl<'a> From<&'a Workspace> for WorkspaceJson<'a> {
    fn from(w: &'a Workspace) -> Self {
        Self {
            id: &w.id,
            key: &w.key,
            name: &w.name,
            role: &w.role,
            created_at: w.created_at,
        }
    }
}
