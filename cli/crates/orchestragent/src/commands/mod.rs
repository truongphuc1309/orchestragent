//! One file per subcommand.

pub mod login;
pub mod logout;
pub mod whoami;

/// What every command prints when the computer has no working credentials.
pub const NOT_SIGNED_IN: &str = "Not signed in: run orchestragent login";
