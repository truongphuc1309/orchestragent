//! `orchestragent workspace members <KEY>`.

use std::process::ExitCode;

use chrono::{DateTime, Utc};
use oa_protocol::WorkspaceMember;
use serde::Serialize;

use crate::commands::output::{self, plain};
use crate::commands::signed_in::{self, SignedIn};
use crate::config::DataDir;

pub async fn run(
    data: &DataDir,
    server_flag: Option<&str>,
    key: &str,
    json: bool,
) -> anyhow::Result<ExitCode> {
    let machine = SignedIn::open(data, server_flag)?;
    let session = machine.session();
    let api = &machine.api;
    let workspace = super::find(&session, api, key).await?;
    let id = workspace.id.as_str();
    let members = signed_in::get(&session, |token| async move {
        api.workspace_members(&token, id).await
    })
    .await
    .map_err(|error| super::failed(error, key))?;

    if json {
        let all: Vec<MemberJson> = members.iter().map(MemberJson::from).collect();
        output::json(&all)?;
        return Ok(ExitCode::SUCCESS);
    }
    let mut rows = vec![["NAME", "EMAIL", "ROLE", "JOINED"].map(String::from)];
    rows.extend(members.iter().map(|m| {
        [
            plain(&m.display_name),
            plain(&m.email),
            plain(&m.role),
            m.joined_at.format("%Y-%m-%d").to_string(),
        ]
    }));
    print!("{}", output::table(&rows));
    Ok(ExitCode::SUCCESS)
}

/// A member in the `--json` output. Programs rely on these names: add fields, never rename or remove one.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct MemberJson<'a> {
    user_id: &'a str,
    display_name: &'a str,
    email: &'a str,
    role: &'a str,
    joined_at: DateTime<Utc>,
}

impl<'a> From<&'a WorkspaceMember> for MemberJson<'a> {
    fn from(m: &'a WorkspaceMember) -> Self {
        Self {
            user_id: &m.user_id,
            display_name: &m.display_name,
            email: &m.email,
            role: &m.role,
            joined_at: m.joined_at,
        }
    }
}
