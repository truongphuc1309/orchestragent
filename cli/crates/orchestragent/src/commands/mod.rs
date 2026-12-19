//! One folder per area, one file per subcommand.

pub mod auth;
pub mod me;
pub mod output;
pub mod project;
pub mod signed_in;
pub mod status;
pub mod workspace;

use crate::client::session::SessionError;

/// What every command prints when the computer has no working credentials.
pub const NOT_SIGNED_IN: &str = "Not signed in: run orchestragent login";

/// The text of a failed command, for standard error.
pub fn failure(error: &anyhow::Error) -> String {
    match error.downcast_ref::<SessionError>() {
        Some(SessionError::SignedOut) => NOT_SIGNED_IN.to_string(),
        _ => format!("error: {error:#}"),
    }
}
