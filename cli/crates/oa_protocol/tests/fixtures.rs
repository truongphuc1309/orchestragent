//! The wire types read and write exactly the shapes of `contracts/fixtures`, which the server's
//! `ContractFixturesTest` reads too.

use std::fs;
use std::path::PathBuf;

use oa_protocol::{
    CreateProjectRequest, CreateStatusRequest, DaemonMe, DeviceAuthorizationRequest,
    DeviceAuthorizationResponse, DeviceTokenRequest, EditProjectRequest, EditStatusRequest,
    MoveStatusRequest, Problem, Project, RefreshRequest, RevokeRequest, Status, TokenPair,
    Workspace, WorkspaceMember, WorkspaceOverview, codes,
};
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;

fn fixture(name: &str) -> Value {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../../contracts/fixtures")
        .join(name);
    let text = fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    serde_json::from_str(&text).unwrap()
}

fn round_trip<T: Serialize + DeserializeOwned>(name: &str) -> T {
    let json = fixture(name);
    let value: T = serde_json::from_value(json.clone()).unwrap_or_else(|e| panic!("{name}: {e}"));
    assert_eq!(
        serde_json::to_value(&value).unwrap(),
        json,
        "{name} does not write back the same"
    );
    value
}

#[test]
fn every_message_of_the_contract_reads_and_writes_back_the_same() {
    round_trip::<DeviceAuthorizationRequest>("auth/device-authorization-request.json");
    let started: DeviceAuthorizationResponse =
        round_trip("auth/device-authorization-response.json");
    assert_eq!(started.user_code, "WDJB-MJHT");
    assert_eq!((started.expires_in, started.interval), (600, 5));
    let poll: DeviceTokenRequest = round_trip("auth/device-token-request.json");
    assert_eq!(poll.previous_refresh_token, None);
    let pair: TokenPair = round_trip("auth/token-pair.json");
    assert_eq!(pair.email, "ada@example.com");
    round_trip::<RefreshRequest>("auth/refresh-request.json");
    round_trip::<RevokeRequest>("auth/revoke-request.json");
    let me: DaemonMe = round_trip("auth/daemon-me.json");
    assert_eq!(me.machine.hostname, "dev-laptop");
    let workspaces: Vec<Workspace> = round_trip("workspace/workspaces.json");
    assert_eq!(workspaces[0].key, "SN");
    let overview: WorkspaceOverview = round_trip("workspace/workspace-overview.json");
    assert_eq!(overview.open_issues, 14);
    assert_eq!(overview.owners[0].display_name, "Ada Lovelace");
    let members: Vec<WorkspaceMember> = round_trip("workspace/workspace-members.json");
    assert_eq!(members[1].email, "lena@example.com");
    round_trip::<Project>("issue/project.json");
    let projects: Vec<Project> = round_trip("issue/projects.json");
    assert_eq!((projects[0].archived, projects[1].archived), (false, true));
    round_trip::<CreateProjectRequest>("issue/create-project-request.json");
    let edit: EditProjectRequest = round_trip("issue/edit-project-request.json");
    assert_eq!(edit.description.as_deref(), Some(""));
    round_trip::<Status>("issue/status.json");
    let statuses: Vec<Status> = round_trip("issue/statuses.json");
    assert_eq!(statuses[1].category, "in_progress");
    round_trip::<CreateStatusRequest>("issue/create-status-request.json");
    round_trip::<EditStatusRequest>("issue/edit-status-request.json");
    let step: MoveStatusRequest = round_trip("issue/move-status-request.json");
    assert_eq!(step.direction, "up");
}

#[test]
fn a_field_that_is_not_given_is_not_sent() {
    let edit = EditProjectRequest::default();
    assert_eq!(serde_json::to_value(edit).unwrap(), serde_json::json!({}));
    let edit = EditStatusRequest::default();
    assert_eq!(serde_json::to_value(edit).unwrap(), serde_json::json!({}));
}

#[test]
fn a_colour_added_by_a_newer_server_can_still_be_read() {
    let mut status = fixture("issue/status.json");
    status["color"] = "magenta".into();
    status["icon"] = "new field".into();
    let status: Status = serde_json::from_value(status).unwrap();
    assert_eq!(status.color, "magenta");
}

#[test]
fn every_problem_of_the_contract_has_a_known_code() {
    let expected = [
        (
            "auth/problem-authorization-pending.json",
            400,
            codes::AUTHORIZATION_PENDING,
        ),
        ("auth/problem-slow-down.json", 400, codes::SLOW_DOWN),
        ("auth/problem-access-denied.json", 400, codes::ACCESS_DENIED),
        ("auth/problem-expired.json", 400, codes::EXPIRED),
        ("auth/problem-token-expired.json", 401, codes::TOKEN_EXPIRED),
        (
            "auth/problem-unauthenticated.json",
            401,
            codes::UNAUTHENTICATED,
        ),
        (
            "auth/problem-refresh-superseded.json",
            409,
            codes::REFRESH_SUPERSEDED,
        ),
        ("auth/problem-unavailable.json", 503, codes::UNAVAILABLE),
        ("auth/problem-rate-limited.json", 429, codes::RATE_LIMITED),
        (
            "workspace/problem-workspace-not-found.json",
            404,
            codes::WORKSPACE_NOT_FOUND,
        ),
        (
            "issue/problem-project-forbidden.json",
            403,
            codes::PROJECT_FORBIDDEN,
        ),
        (
            "issue/problem-project-archived.json",
            409,
            codes::PROJECT_ARCHIVED,
        ),
        (
            "issue/problem-status-in-use.json",
            409,
            codes::STATUS_IN_USE,
        ),
        (
            "issue/problem-status-last-in-category.json",
            409,
            codes::STATUS_LAST_IN_CATEGORY,
        ),
    ];
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../contracts/fixtures");
    let on_disk = fs::read_dir(root)
        .unwrap()
        .flat_map(|area| fs::read_dir(area.unwrap().path()).unwrap())
        .filter(|e| {
            e.as_ref()
                .unwrap()
                .file_name()
                .to_string_lossy()
                .starts_with("problem-")
        })
        .count();
    assert_eq!(
        on_disk,
        expected.len(),
        "a problem fixture has no test here"
    );
    for (name, status, code) in expected {
        let problem: Problem = round_trip(name);
        assert_eq!(problem.status, status, "{name}");
        assert!(problem.is(code), "{name}");
    }
}
