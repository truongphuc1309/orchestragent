//! Projects and statuses as a machine sees and changes them (`orchestragent project`, `orchestragent status`).

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// A project of a workspace; every endpoint that returns one uses this shape.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    /// Upper case; never changes.
    pub key: String,
    /// Written by people, one line.
    pub name: String,
    /// Written by people; may span lines, may be empty.
    pub description: String,
    /// Read only until it is restored.
    pub archived: bool,
    pub issue_count: u32,
    pub created_at: DateTime<Utc>,
}

/// Body of `POST /api/daemon/workspaces/{id}/projects`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct CreateProjectRequest {
    pub name: String,
    pub key: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

/// Body of `PATCH /api/daemon/workspaces/{id}/projects/{key}`: a missing field stays as it is.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct EditProjectRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

/// A status of the issues of a workspace. Colour and category are text, so that an older program can still show a
/// value that a newer server added.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub id: String,
    /// Written by people, unique in the workspace ignoring case.
    pub name: String,
    pub color: String,
    /// `todo`, `in_progress` or `done`: what the status means to the workflow.
    pub category: String,
    pub issue_count: u32,
}

/// Body of `POST /api/daemon/workspaces/{id}/statuses`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct CreateStatusRequest {
    pub name: String,
    pub color: String,
    pub category: String,
}

/// Body of `PATCH /api/daemon/workspaces/{id}/statuses/{statusId}`: a missing field stays as it is.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct EditStatusRequest {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
}

/// Body of `POST /api/daemon/workspaces/{id}/statuses/{statusId}/move`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct MoveStatusRequest {
    /// `up` or `down`, one place inside the category.
    pub direction: String,
}
