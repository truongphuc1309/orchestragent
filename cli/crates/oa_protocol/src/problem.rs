//! Errors of the API: RFC 7807 ProblemDetail with the `code` the clients branch on.

use serde::{Deserialize, Serialize};

/// An error answer of the server (`application/problem+json`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Problem {
    #[serde(rename = "type", default, skip_serializing_if = "Option::is_none")]
    pub problem_type: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    pub status: u16,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub instance: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
}

impl Problem {
    /// True when the problem carries this `code`.
    pub fn is(&self, code: &str) -> bool {
        self.code.as_deref() == Some(code)
    }
}

/// The `code` values the CLI branches on (contract `Problem.code`).
pub mod codes {
    /// The access token is past its expiry: refresh, then retry once.
    pub const TOKEN_EXPIRED: &str = "auth.token_expired";
    /// Not signed in, or the credentials were revoked: run `orchestragent login`.
    pub const UNAUTHENTICATED: &str = "auth.unauthenticated";
    /// Another request renewed this refresh token a moment ago: reload the stored pair.
    pub const REFRESH_SUPERSEDED: &str = "auth.refresh_superseded";
    /// Sign-in cannot be checked right now (503): keep the tokens, retry later.
    pub const UNAVAILABLE: &str = "auth.unavailable";
    pub const RATE_LIMITED: &str = "rate_limited";
    pub const AUTHORIZATION_PENDING: &str = "device.authorization_pending";
    pub const SLOW_DOWN: &str = "device.slow_down";
    pub const ACCESS_DENIED: &str = "device.access_denied";
    pub const EXPIRED: &str = "device.expired";
    /// No such workspace, or the person is not a member of it: the server does not say which.
    pub const WORKSPACE_NOT_FOUND: &str = "workspace.not_found";
    /// No project with this key in the workspace.
    pub const PROJECT_NOT_FOUND: &str = "project.not_found";
    /// The person is neither owner nor admin of the workspace.
    pub const PROJECT_FORBIDDEN: &str = "project.forbidden";
    /// The project must be restored before it can be edited.
    pub const PROJECT_ARCHIVED: &str = "project.archived";
    /// The status was deleted a moment ago.
    pub const STATUS_NOT_FOUND: &str = "status.not_found";
    /// The last status of a category can be neither deleted nor moved to another category.
    pub const STATUS_IN_USE: &str = "status.in_use";
    pub const STATUS_LAST_IN_CATEGORY: &str = "status.last_in_category";
}
