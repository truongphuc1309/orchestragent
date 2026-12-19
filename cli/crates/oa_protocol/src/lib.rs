//! Wire types of the daemon API (`contracts/daemon-api.yaml`). No I/O and no HTTP client.
//!
//! Every type follows the contract field by field; `tests/fixtures.rs` reads the shared JSON fixtures of
//! `contracts/fixtures/` (the Java server reads the same files).

pub mod auth;
pub mod issue;
pub mod problem;
pub mod workspace;

pub use auth::*;
pub use issue::*;
pub use problem::{Problem, codes};
pub use workspace::*;
