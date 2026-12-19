//! Workspaces as a machine sees them: read only (`orchestragent workspace`).

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// One entry of `GET /api/daemon/workspaces`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    /// Upper case; never changes.
    pub key: String,
    /// Written by people.
    pub name: String,
    /// The signed-in person's role: `owner`, `admin` or `member`.
    pub role: String,
    pub created_at: DateTime<Utc>,
}

/// `GET /api/daemon/workspaces/{id}/overview`: the counts of the web app's Information page.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceOverview {
    pub members: u32,
    pub pending_invitations: u32,
    pub projects: u32,
    pub open_issues: u32,
    pub agents: u32,
    pub machines_online: u32,
    pub owners: Vec<WorkspaceOwner>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceOwner {
    pub id: String,
    pub display_name: String,
}

/// One entry of `GET /api/daemon/workspaces/{id}/members`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceMember {
    pub user_id: String,
    /// Written by people.
    pub display_name: String,
    /// Empty only when the account no longer exists.
    pub email: String,
    /// `owner`, `admin` or `member`.
    pub role: String,
    pub joined_at: DateTime<Utc>,
}
