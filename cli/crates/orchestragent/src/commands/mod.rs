//! One folder per area, one file per subcommand.

pub mod auth;
pub mod me;

/// What every command prints when the computer has no working credentials.
pub const NOT_SIGNED_IN: &str = "Not signed in: run orchestragent login";
