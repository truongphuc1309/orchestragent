//! `orchestragent workspace list`, `view` and `members`: what they print for people and for programs, and how they fail.

mod support;

use serde_json::{Value, json};
use support::{Cli, Run, pair, problem};
use wiremock::matchers::{header, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

const NOT_SIGNED_IN: &str = "Not signed in: run orchestragent login";
const LIST: &str = "/api/daemon/workspaces";
const ACME_OVERVIEW: &str = "/api/daemon/workspaces/id-acme/overview";
const ACME_MEMBERS: &str = "/api/daemon/workspaces/id-acme/members";

fn workspace(id: &str, key: &str, name: &str, role: &str) -> Value {
    json!({ "id": id, "key": key, "name": name, "role": role, "createdAt": "2026-12-17T09:30:00Z" })
}

fn two() -> Value {
    json!([
        workspace("id-sn", "SN", "Studio Nine", "member"),
        workspace("id-acme", "ACME", "Acme", "owner"),
    ])
}

async fn answers(server: &MockServer, at: &str, answer: ResponseTemplate) {
    Mock::given(method("GET"))
        .and(path(at))
        .and(header("authorization", "Bearer access-1"))
        .respond_with(answer)
        .mount(server)
        .await;
}

async fn list_of(workspaces: Value) -> MockServer {
    let server = MockServer::start().await;
    answers(
        &server,
        LIST,
        ResponseTemplate::new(200).set_body_json(workspaces),
    )
    .await;
    server
}

/// A server with both workspaces and the overview of Acme.
async fn acme() -> MockServer {
    let server = list_of(two()).await;
    answers(
        &server,
        ACME_OVERVIEW,
        ResponseTemplate::new(200).set_body_json(json!({
            "members": 3, "pendingInvitations": 1, "projects": 2, "openIssues": 14, "agents": 4, "machinesOnline": 5,
            "owners": [{ "id": "u1", "displayName": "Ada Lovelace" }, { "id": "u2", "displayName": "Grace Hopper" }]
        })),
    )
    .await;
    server
}

fn signed_in(server: &MockServer) -> Cli {
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));
    cli
}

async fn run(cli: &Cli, server: &MockServer, args: &[&str]) -> Run {
    let uri = server.uri();
    let mut all = vec!["workspace"];
    all.extend(args);
    all.extend(["--server", uri.as_str()]);
    cli.run(&all).await
}

#[tokio::test]
async fn the_list_is_a_table_in_the_order_of_the_server() {
    let server = list_of(two()).await;
    let run = run(&signed_in(&server), &server, &["list"]).await;
    assert!(run.success, "{run:?}");
    assert_eq!(
        run.stdout,
        "KEY   NAME         ROLE\nSN    Studio Nine  member\nACME  Acme         owner\n"
    );
}

#[tokio::test]
async fn the_list_as_json_is_the_only_thing_on_standard_output() {
    let server = list_of(two()).await;
    let run = run(&signed_in(&server), &server, &["list", "--json"]).await;
    assert!(run.success, "{run:?}");
    assert_eq!(serde_json::from_str::<Value>(&run.stdout).unwrap(), two());
    assert_eq!(run.stderr, "");
}

#[tokio::test]
async fn without_a_workspace_the_list_says_so_and_the_json_is_empty() {
    let server = list_of(json!([])).await;
    let cli = signed_in(&server);
    let text = run(&cli, &server, &["list"]).await;
    assert!(text.success, "{text:?}");
    assert_eq!(text.stdout, "You are not a member of any workspace.\n");
    let json = run(&cli, &server, &["list", "--json"]).await;
    assert!(json.success, "{json:?}");
    assert_eq!(json.stdout, "[]\n");
}

#[tokio::test]
async fn a_name_cannot_play_tricks_on_the_terminal_and_json_keeps_it() {
    let name = "Ac\u{202e}me\u{1b}[2J";
    let server = list_of(json!([workspace("id", "ACME", name, "owner")])).await;
    let cli = signed_in(&server);
    let text = run(&cli, &server, &["list"]).await;
    assert!(text.stdout.contains("Acme[2J"), "{text:?}");
    assert!(!text.stdout.contains(['\u{202e}', '\u{1b}']), "{text:?}");
    let json = run(&cli, &server, &["list", "--json"]).await;
    let json: Value = serde_json::from_str(&json.stdout).unwrap();
    assert_eq!(json[0]["name"], name);
}

#[tokio::test]
async fn a_workspace_is_viewed_by_its_key_in_any_case() {
    let server = acme().await;
    let run = run(&signed_in(&server), &server, &["view", "acme"]).await;
    assert!(run.success, "{run:?}");
    let lines: Vec<(&str, &str)> = run
        .stdout
        .lines()
        .map(|l| l.split_once(':').unwrap())
        .map(|(label, value)| (label, value.trim()))
        .collect();
    assert_eq!(
        lines,
        [
            ("Name", "Acme"),
            ("Key", "ACME"),
            ("Your role", "owner"),
            ("Created", "2026-12-17"),
            ("Owners", "Ada Lovelace, Grace Hopper"),
            ("Members", "3"),
            ("Pending invitations", "1"),
            ("Projects", "2"),
            ("Open issues", "14"),
            ("Agents", "4"),
            ("Machines online", "5"),
        ]
    );
}

#[tokio::test]
async fn a_view_as_json_is_one_object() {
    let server = acme().await;
    let run = run(&signed_in(&server), &server, &["view", "ACME", "--json"]).await;
    assert!(run.success, "{run:?}");
    assert_eq!(
        serde_json::from_str::<Value>(&run.stdout).unwrap(),
        json!({
            "id": "id-acme", "key": "ACME", "name": "Acme", "role": "owner", "createdAt": "2026-12-17T09:30:00Z",
            "overview": {
                "members": 3, "pendingInvitations": 1, "projects": 2, "openIssues": 14, "agents": 4, "machinesOnline": 5
            },
            "owners": [{ "id": "u1", "displayName": "Ada Lovelace" }, { "id": "u2", "displayName": "Grace Hopper" }]
        })
    );
    assert_eq!(run.stderr, "");
}

#[tokio::test]
async fn an_unknown_key_and_a_workspace_lost_in_between_fail_in_the_same_words() {
    let server = list_of(two()).await;
    answers(&server, ACME_OVERVIEW, problem(404, "workspace.not_found")).await;
    answers(&server, ACME_MEMBERS, problem(404, "workspace.not_found")).await;
    let cli = signed_in(&server);
    for key in ["GLOBEX", "ACME"] {
        for args in [
            vec!["view", key],
            vec!["view", key, "--json"],
            vec!["members", key],
            vec!["members", key, "--json"],
        ] {
            let run = run(&cli, &server, &args).await;
            assert_eq!(run.code, Some(1), "{run:?}");
            assert_eq!(run.stdout, "");
            assert_eq!(run.stderr, format!("error: Workspace not found: {key}\n"));
        }
    }
}

#[tokio::test]
async fn without_credentials_the_commands_say_not_signed_in() {
    let server = list_of(two()).await;
    for args in [
        vec!["list", "--json"],
        vec!["view", "ACME"],
        vec!["members", "ACME"],
    ] {
        let run = run(&Cli::new(), &server, &args).await;
        assert_eq!(run.code, Some(1), "{run:?}");
        assert_eq!(run.stdout, "");
        assert_eq!(run.stderr, format!("{NOT_SIGNED_IN}\n"));
    }
    assert!(server.received_requests().await.unwrap().is_empty());
}

#[tokio::test]
async fn refused_credentials_say_not_signed_in_and_are_removed() {
    let server = MockServer::start().await;
    answers(&server, LIST, problem(401, "auth.unauthenticated")).await;
    let cli = signed_in(&server);
    let run = run(&cli, &server, &["list"]).await;
    assert_eq!(run.code, Some(1), "{run:?}");
    assert_eq!(run.stderr, format!("{NOT_SIGNED_IN}\n"));
    assert_eq!(cli.credentials(&server.uri()), None);
}

#[tokio::test]
async fn a_server_that_stays_unavailable_fails_after_three_tries_and_stays_signed_in() {
    let server = MockServer::start().await;
    answers(&server, LIST, problem(503, "auth.unavailable")).await;
    let cli = signed_in(&server);
    let run = run(&cli, &server, &["list", "--json"]).await;
    assert_eq!(run.code, Some(1), "{run:?}");
    assert_eq!(run.stdout, "");
    assert!(
        run.stderr.ends_with("error: Problem auth.unavailable.\n"),
        "{run:?}"
    );
    assert_eq!(server.received_requests().await.unwrap().len(), 3);
    assert!(cli.credentials(&server.uri()).is_some());
}

#[tokio::test]
async fn a_view_without_a_key_explains_the_usage() {
    let run = Cli::new().run(&["workspace", "view"]).await;
    assert_eq!(run.code, Some(2), "{run:?}");
    assert_eq!(run.stdout, "");
    assert!(run.stderr.contains("<KEY>") && run.stderr.contains("Usage:"));
}

#[tokio::test]
async fn workspaces_can_only_be_looked_at() {
    let run = Cli::new().run(&["workspace", "--help"]).await;
    assert!(run.success, "{run:?}");
    assert!(run.stdout.contains("changed in the web app"), "{run:?}");
    let commands: Vec<&str> = run
        .stdout
        .lines()
        .skip_while(|l| *l != "Commands:")
        .skip(1)
        .take_while(|l| !l.is_empty())
        .filter_map(|l| l.split_whitespace().next())
        .collect();
    assert_eq!(commands, ["list", "view", "members"]);
}

fn members() -> Value {
    json!([
        { "userId": "u1", "displayName": "Ada Lovelace", "email": "ada@example.com", "role": "owner",
          "joinedAt": "2026-12-13T10:00:00Z" },
        { "userId": "u3", "displayName": "Le\u{202e}na\u{1b}", "email": "lena@example.com", "role": "member",
          "joinedAt": "2026-12-17T09:30:00Z" },
    ])
}

#[tokio::test]
async fn the_members_are_a_table_in_the_order_of_the_server_with_safe_names() {
    let server = list_of(two()).await;
    answers(
        &server,
        ACME_MEMBERS,
        ResponseTemplate::new(200).set_body_json(members()),
    )
    .await;
    let run = run(&signed_in(&server), &server, &["members", "acme"]).await;
    assert!(run.success, "{run:?}");
    let expected = [
        "NAME          EMAIL             ROLE    JOINED",
        "Ada Lovelace  ada@example.com   owner   2026-12-13",
        "Lena          lena@example.com  member  2026-12-17",
    ];
    assert_eq!(run.stdout.lines().collect::<Vec<_>>(), expected);
}

#[tokio::test]
async fn the_members_as_json_are_the_only_thing_on_standard_output() {
    let server = list_of(two()).await;
    answers(
        &server,
        ACME_MEMBERS,
        ResponseTemplate::new(200).set_body_json(members()),
    )
    .await;
    let run = run(&signed_in(&server), &server, &["members", "ACME", "--json"]).await;
    assert!(run.success, "{run:?}");
    assert_eq!(
        serde_json::from_str::<Value>(&run.stdout).unwrap(),
        members()
    );
    assert_eq!(run.stderr, "");
}
