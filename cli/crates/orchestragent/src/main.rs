//! The `orchestragent` binary: argument parsing and dispatch only.

mod client;
mod commands;
mod config;

use std::process::ExitCode;

use clap::{Parser, Subcommand};

use crate::commands::project::ProjectCommand;
use crate::commands::status::StatusCommand;
use crate::commands::workspace::WorkspaceCommand;
use crate::config::DataDir;

/// Runs Orchestragent agents on this computer.
#[derive(Debug, Parser)]
#[command(name = "orchestragent", version, about)]
struct Cli {
    /// Address of the Orchestragent server (saved by `login`; later commands reuse it).
    #[arg(long, global = true, env = "ORCHESTRAGENT_SERVER", value_name = "URL")]
    server: Option<String>,

    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// Connect this computer to your account: approve it in the browser.
    Login,
    /// Disconnect this computer and remove its credentials.
    Logout,
    /// Show the account and the computer these credentials belong to.
    Whoami,
    /// Look at the workspaces you belong to. They are created and changed in the web app.
    #[command(subcommand, disable_help_subcommand = true)]
    Workspace(WorkspaceCommand),
    /// List, create, edit, archive and restore the projects of a workspace.
    #[command(subcommand, disable_help_subcommand = true)]
    Project(ProjectCommand),
    /// List, create, edit, order and delete the statuses that the issues of a workspace can have.
    #[command(subcommand, disable_help_subcommand = true)]
    Status(StatusCommand),
}

#[tokio::main]
async fn main() -> ExitCode {
    let cli = Cli::parse();
    match run(cli).await {
        Ok(code) => code,
        Err(error) => {
            eprintln!("{}", commands::failure(&error));
            ExitCode::FAILURE
        }
    }
}

async fn run(cli: Cli) -> anyhow::Result<ExitCode> {
    let data = DataDir::resolve()?;
    match cli.command {
        Command::Login => commands::auth::login::run(&data, cli.server.as_deref()).await,
        Command::Logout => commands::auth::logout::run(&data, cli.server.as_deref()).await,
        Command::Whoami => commands::me::whoami::run(&data, cli.server.as_deref()).await,
        Command::Workspace(command) => {
            commands::workspace::run(&data, cli.server.as_deref(), &command).await
        }
        Command::Project(command) => {
            commands::project::run(&data, cli.server.as_deref(), &command).await
        }
        Command::Status(command) => {
            commands::status::run(&data, cli.server.as_deref(), &command).await
        }
    }
}

#[cfg(test)]
mod tests {
    use clap::{CommandFactory, Parser};

    use super::{Cli, Command};

    #[test]
    fn the_command_line_is_well_formed() {
        Cli::command().debug_assert();
    }

    #[test]
    fn version_prints_the_package_version() {
        let err = Cli::try_parse_from(["orchestragent", "--version"]).unwrap_err();
        assert_eq!(err.kind(), clap::error::ErrorKind::DisplayVersion);
        assert!(err.to_string().contains(env!("CARGO_PKG_VERSION")));
    }

    #[test]
    fn the_server_can_follow_the_subcommand() {
        let cli = Cli::try_parse_from([
            "orchestragent",
            "login",
            "--server",
            "http://localhost:8080",
        ])
        .unwrap();
        assert!(matches!(cli.command, Command::Login));
        assert_eq!(cli.server.as_deref(), Some("http://localhost:8080"));
    }
}
