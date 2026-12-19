//! `orchestragent project ...`: what each command sends, what it prints for people and for programs, and how it fails.

mod support;

use serde_json::{Value, json};
use support::{Cli, Run, pair, problem, server_that_drops_changes};
use wiremock::matchers::{header, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

const WORKSPACES: &str = "/api/daemon/workspaces";
const AT: &str = "/api/daemon/workspaces/id-acme/projects";

fn workspaces() -> Value {
    json!([
        { "id": "id-sn", "key": "SN", "name": "Studio Nine", "role": "member", "createdAt": "2026-12-17T09:30:00Z" },
        { "id": "id-acme", "key": "ACME", "name": "Acme", "role": "admin", "createdAt": "2026-12-17T09:30:00Z" }
    ])
}

fn ok(body: Value) -> ResponseTemplate {
    ResponseTemplate::new(200).set_body_json(body)
}

async fn answers(server: &MockServer, verb: &str, at: &str, answer: ResponseTemplate) {
    Mock::given(method(verb))
        .and(path(at))
        .and(header("authorization", "Bearer access-1"))
        .respond_with(answer)
        .mount(server)
        .await;
}

fn signed_in(server: &str) -> Cli {
    let cli = Cli::new();
    cli.write_credentials(server, pair("1", chrono::Duration::minutes(10)));
    cli
}

/// Runs `orchestragent project <args>` in Acme.
async fn run(server: &MockServer, args: &[&str]) -> Run {
    let uri = server.uri();
    let mut all = vec!["project"];
    all.extend(args);
    all.extend(["--workspace", "ACME", "--server", uri.as_str()]);
    signed_in(&uri).run(&all).await
}

/// The bodies of the requests that were not GET, with `METHOD path`.
async fn changes(server: &MockServer) -> Vec<(String, Value)> {
    let all = server.received_requests().await.unwrap();
    all.iter()
        .filter(|r| r.method.as_str() != "GET")
        .map(|r| {
            let body = serde_json::from_slice(&r.body).unwrap_or(Value::Null);
            (format!("{} {}", r.method, r.url.path()), body)
        })
        .collect()
}

fn failed(run: &Run, code: i32, message: &str) {
    assert_eq!(run.code, Some(code), "{run:?}");
    assert_eq!(run.stdout, "", "{run:?}");
    assert!(run.stderr.contains(message), "{run:?}");
}

fn project(key: &str, name: &str, archived: bool) -> Value {
    json!({
        "id": format!("id-{key}"), "key": key, "name": name, "description": "The public site\nand its blog",
        "archived": archived, "issueCount": 3, "createdAt": "2026-12-19T08:00:00Z"
    })
}

fn two() -> Value {
    json!([
        project("WEB", "Website", false),
        project("LEG", "Legacy Portal", true)
    ])
}

async fn acme() -> MockServer {
    let server = MockServer::start().await;
    answers(&server, "GET", WORKSPACES, ok(workspaces())).await;
    answers(&server, "GET", AT, ok(two())).await;
    server
}

#[tokio::test]
async fn the_list_is_a_table_in_the_order_of_the_server_or_json() {
    let server = acme().await;
    let text = run(&server, &["list"]).await;
    assert!(text.success, "{text:?}");
    assert_eq!(
        text.stdout,
        "KEY  NAME           STATE\nWEB  Website        active\nLEG  Legacy Portal  archived\n"
    );
    let programs = run(&server, &["list", "--json"]).await;
    assert_eq!(
        serde_json::from_str::<Value>(&programs.stdout).unwrap(),
        two()
    );
    assert_eq!(programs.stderr, "");
}

#[tokio::test]
async fn without_a_project_the_list_says_so_and_the_json_is_empty() {
    let server = MockServer::start().await;
    answers(&server, "GET", WORKSPACES, ok(workspaces())).await;
    answers(&server, "GET", AT, ok(json!([]))).await;
    let text = run(&server, &["list"]).await;
    assert_eq!(text.stdout, "This workspace has no projects.\n");
    let programs = run(&server, &["list", "--json"]).await;
    assert_eq!(programs.stdout, "[]\n");
}

#[tokio::test]
async fn the_option_wins_over_the_variable_and_any_case_is_fine() {
    let server = acme().await;
    answers(
        &server,
        "GET",
        "/api/daemon/workspaces/id-sn/projects",
        ok(json!([])),
    )
    .await;
    let uri = server.uri();
    let cli = signed_in(&uri);
    let list = ["project", "list", "--server", uri.as_str()];
    let from_variable = cli.run_in(&list, Some("sn")).await;
    assert_eq!(
        from_variable.stdout, "This workspace has no projects.\n",
        "{from_variable:?}"
    );
    let mut named = list.to_vec();
    named.extend(["--workspace", "acme"]);
    let from_option = cli.run_in(&named, Some("SN")).await;
    assert!(from_option.stdout.contains("WEB"), "{from_option:?}");
}

#[tokio::test]
async fn without_a_workspace_the_usage_is_explained_and_nothing_is_sent() {
    let server = acme().await;
    let uri = server.uri();
    let cli = signed_in(&uri);
    for variable in [None, Some("")] {
        let run = cli
            .run_in(&["project", "list", "--server", uri.as_str()], variable)
            .await;
        failed(&run, 2, "--workspace <KEY>");
    }
    assert!(server.received_requests().await.unwrap().is_empty());
}

#[tokio::test]
async fn an_unknown_workspace_and_one_lost_in_between_fail_in_the_same_words() {
    let server = MockServer::start().await;
    answers(&server, "GET", WORKSPACES, ok(workspaces())).await;
    answers(&server, "GET", AT, problem(404, "workspace.not_found")).await;
    answers(&server, "POST", AT, problem(404, "workspace.not_found")).await;
    let uri = server.uri();
    for key in ["GLOBEX", "ACME"] {
        for args in [
            vec!["list", "--json"],
            vec!["create", "--name", "Website", "--key", "WEB"],
        ] {
            let mut all = vec!["project"];
            all.extend(args);
            all.extend(["--workspace", key, "--server", uri.as_str()]);
            let run = signed_in(&uri).run(&all).await;
            assert_eq!(run.code, Some(1), "{run:?}");
            assert_eq!(run.stdout, "");
            assert_eq!(run.stderr, format!("error: Workspace not found: {key}\n"));
        }
    }
}

#[tokio::test]
async fn a_view_shows_the_description_last_with_its_lines_indented() {
    let server = acme().await;
    let text = run(&server, &["view", "web"]).await;
    assert!(text.success, "{text:?}");
    assert_eq!(
        text.stdout,
        "Name:        Website\nKey:         WEB\nState:       active\nCreated:     2026-12-19\nIssues:      3\n\
         Description: The public site\n             and its blog\n"
    );
    let programs = run(&server, &["view", "LEG", "--json"]).await;
    assert_eq!(
        serde_json::from_str::<Value>(&programs.stdout).unwrap(),
        two()[1]
    );
    let unknown = run(&server, &["view", "NOPE"]).await;
    failed(&unknown, 1, "error: Project not found: NOPE\n");
}

#[tokio::test]
async fn what_people_wrote_cannot_play_tricks_on_the_terminal() {
    let server = MockServer::start().await;
    let mut evil = project("WEB", "We\u{202e}b\u{1b}[2J", false);
    evil["description"] = "one\u{1b}]0;x\u{7}\nState: \u{200b}archived".into();
    answers(&server, "GET", WORKSPACES, ok(workspaces())).await;
    answers(&server, "GET", AT, ok(json!([evil]))).await;
    for args in [vec!["list"], vec!["view", "WEB"]] {
        let run = run(&server, &args).await;
        assert!(run.stdout.contains("Web[2J"), "{run:?}");
        assert!(
            !run.stdout
                .contains(['\u{202e}', '\u{1b}', '\u{7}', '\u{200b}']),
            "{run:?}"
        );
        assert!(!run.stdout.contains("\nState: archived"), "{run:?}");
    }
    let programs = run(&server, &["list", "--json"]).await;
    let programs: Value = serde_json::from_str(&programs.stdout).unwrap();
    assert_eq!(programs[0], evil);
}

#[tokio::test]
async fn create_sends_the_project_and_prints_it() {
    let server = acme().await;
    answers(
        &server,
        "POST",
        AT,
        ResponseTemplate::new(201).set_body_json(project("WEB", "Website", false)),
    )
    .await;
    let text = run(&server, &["create", "--name", "Website", "--key", "web"]).await;
    assert!(
        text.success && text.stdout.contains("Key:         WEB"),
        "{text:?}"
    );
    let args = [
        "create",
        "--name",
        "Website",
        "--key",
        "WEB",
        "--description",
        "Public",
        "--json",
    ];
    let programs = run(&server, &args).await;
    assert_eq!(
        serde_json::from_str::<Value>(&programs.stdout).unwrap(),
        project("WEB", "Website", false)
    );
    assert_eq!(
        changes(&server).await,
        [
            (
                format!("POST {AT}"),
                json!({ "name": "Website", "key": "web" })
            ),
            (
                format!("POST {AT}"),
                json!({ "name": "Website", "key": "WEB", "description": "Public" })
            ),
        ]
    );
}

#[tokio::test]
async fn edit_sends_only_what_is_given() {
    let server = acme().await;
    answers(
        &server,
        "PATCH",
        &format!("{AT}/WEB"),
        ok(project("WEB", "Site", false)),
    )
    .await;
    let run1 = run(&server, &["edit", "WEB", "--name", "Site"]).await;
    assert!(run1.stdout.starts_with("Name:        Site\n"), "{run1:?}");
    let run2 = run(&server, &["edit", "WEB", "--description", "", "--json"]).await;
    assert!(run2.success, "{run2:?}");
    let sent: Vec<Value> = changes(&server)
        .await
        .into_iter()
        .map(|(_, body)| body)
        .collect();
    assert_eq!(
        sent,
        [json!({ "name": "Site" }), json!({ "description": "" })]
    );
}

#[tokio::test]
async fn edit_without_a_change_explains_the_usage_and_sends_nothing() {
    let server = acme().await;
    let run = run(&server, &["edit", "WEB"]).await;
    failed(&run, 2, "--name <NAME>|--description <TEXT>");
    assert!(server.received_requests().await.unwrap().is_empty());
}

#[tokio::test]
async fn archive_and_restore_print_the_project() {
    let server = acme().await;
    answers(
        &server,
        "POST",
        &format!("{AT}/web/archive"),
        ok(project("WEB", "Website", true)),
    )
    .await;
    answers(
        &server,
        "POST",
        &format!("{AT}/web/restore"),
        ok(project("WEB", "Website", false)),
    )
    .await;
    let archived = run(&server, &["archive", "web"]).await;
    assert!(
        archived.stdout.contains("State:       archived"),
        "{archived:?}"
    );
    let restored = run(&server, &["restore", "web", "--json"]).await;
    let restored: Value = serde_json::from_str(&restored.stdout).unwrap();
    assert_eq!(restored["archived"], false);
}

#[tokio::test]
async fn a_key_that_cannot_exist_never_becomes_a_part_of_the_address() {
    let server = acme().await;
    for key in [
        "../../me",
        "W1",
        "",
        "ABCDEFGHIJK",
        "WEB/archive",
        "WEB?x=1",
    ] {
        for command in ["archive", "restore"] {
            failed(
                &run(&server, &[command, key]).await,
                1,
                "error: Project not found: ",
            );
        }
        failed(
            &run(&server, &["edit", key, "--name", "x"]).await,
            1,
            "error: Project not found: ",
        );
    }
    assert!(server.received_requests().await.unwrap().is_empty());
}

#[tokio::test]
async fn a_refusal_gives_the_reason_of_the_server_and_leaves_standard_output_empty() {
    let server = acme().await;
    answers(&server, "POST", AT, problem(403, "project.forbidden")).await;
    answers(
        &server,
        "PATCH",
        &format!("{AT}/LEG"),
        problem(409, "project.archived"),
    )
    .await;
    answers(
        &server,
        "PATCH",
        &format!("{AT}/NOPE"),
        problem(404, "project.not_found"),
    )
    .await;
    let create = run(
        &server,
        &["create", "--name", "Website", "--key", "WEB", "--json"],
    )
    .await;
    failed(&create, 1, "error: Problem project.forbidden.\n");
    assert!(
        !create.stderr.contains("may have been applied"),
        "{create:?}"
    );
    failed(
        &run(&server, &["edit", "LEG", "--name", "x", "--json"]).await,
        1,
        "Problem project.archived.",
    );
    failed(
        &run(&server, &["edit", "NOPE", "--name", "x"]).await,
        1,
        "error: Project not found: NOPE\n",
    );
}

const DOUBT: &str = "The change may have been applied; it was not sent again. Check with: orchestragent project list --workspace ACME";

#[tokio::test]
async fn a_change_whose_answer_is_lost_is_sent_once_and_says_how_to_check() {
    let (server, seen) = server_that_drops_changes(vec![(WORKSPACES, workspaces())]).await;
    let cli = signed_in(&server);
    let args = [
        "project",
        "create",
        "--name",
        "Website",
        "--key",
        "WEB",
        "--workspace",
        "acme",
        "--server",
        &server,
    ];
    failed(&cli.run(&args).await, 1, DOUBT);
    assert_eq!(
        *seen.lock().unwrap(),
        [format!("GET {WORKSPACES}"), format!("POST {AT}")]
    );
    assert!(cli.credentials(&server).is_some());
}

#[tokio::test]
async fn a_change_that_the_server_could_not_answer_is_sent_once_too() {
    for answer in [
        problem(503, "auth.unavailable"),
        problem(500, "internal"),
        ok(json!("no project")),
    ] {
        let server = acme().await;
        answers(&server, "POST", AT, answer).await;
        let uri = server.uri();
        let cli = signed_in(&uri);
        let args = [
            "project",
            "create",
            "--name",
            "Website",
            "--key",
            "WEB",
            "--workspace",
            "ACME",
            "--server",
            &uri,
            "--json",
        ];
        failed(&cli.run(&args).await, 1, DOUBT);
        assert_eq!(changes(&server).await.len(), 1);
        assert!(cli.credentials(&uri).is_some());
    }
}

#[tokio::test]
async fn without_credentials_a_change_says_not_signed_in() {
    let server = acme().await;
    let uri = server.uri();
    let args = [
        "project",
        "archive",
        "WEB",
        "--workspace",
        "ACME",
        "--server",
        uri.as_str(),
    ];
    let run = Cli::new().run(&args).await;
    failed(&run, 1, "Not signed in: run orchestragent login\n");
    assert!(server.received_requests().await.unwrap().is_empty());
}
