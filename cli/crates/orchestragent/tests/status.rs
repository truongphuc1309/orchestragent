//! `orchestragent status ...`: the statuses of issues, found by name and changed once.

mod support;

use serde_json::{Value, json};
use support::{Cli, Run, pair, problem, server_that_drops_changes};
use wiremock::matchers::{header, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

const WORKSPACES: &str = "/api/daemon/workspaces";
const AT: &str = "/api/daemon/workspaces/id-acme/statuses";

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

/// Runs `orchestragent status <args>` in Acme.
async fn run(server: &MockServer, args: &[&str]) -> Run {
    let uri = server.uri();
    let mut all = vec!["status"];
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

fn status(name: &str, color: &str, category: &str) -> Value {
    json!({ "id": format!("id-{}", name.len()), "name": name, "color": color, "category": category, "issueCount": 0 })
}

fn four() -> Value {
    json!([
        status("To do", "grey", "todo"),
        status("In Progress", "blue", "in_progress"),
        status("Code  review", "purple", "in_progress"),
        status("Done", "green", "done"),
    ])
}

async fn acme() -> MockServer {
    let server = MockServer::start().await;
    answers(&server, "GET", WORKSPACES, ok(workspaces())).await;
    answers(&server, "GET", AT, ok(four())).await;
    server
}

#[tokio::test]
async fn the_list_prints_the_words_that_the_commands_take() {
    let server = acme().await;
    let text = run(&server, &["list"]).await;
    assert!(text.success, "{text:?}");
    let expected = [
        "NAME          CATEGORY     COLOR   ISSUES",
        "To do         todo         grey    0",
        "In Progress   in_progress  blue    0",
        "Code  review  in_progress  purple  0",
        "Done          done         green   0",
    ];
    assert_eq!(text.stdout.lines().collect::<Vec<_>>(), expected);
    let programs = run(&server, &["list", "--json"]).await;
    assert_eq!(
        serde_json::from_str::<Value>(&programs.stdout).unwrap(),
        four()
    );
    assert_eq!(programs.stderr, "");
}

#[tokio::test]
async fn without_a_workspace_the_usage_is_explained() {
    failed(
        &Cli::new().run(&["status", "list"]).await,
        2,
        "--workspace <KEY>",
    );
}

#[tokio::test]
async fn create_sends_the_codes_and_prints_the_status() {
    let server = acme().await;
    let made = status("Testing", "teal", "in_progress");
    answers(
        &server,
        "POST",
        AT,
        ResponseTemplate::new(201).set_body_json(&made),
    )
    .await;
    let args = [
        "create",
        "--name",
        "Testing",
        "--color",
        "teal",
        "--category",
        "in_progress",
        "--json",
    ];
    let programs = run(&server, &args).await;
    assert_eq!(
        serde_json::from_str::<Value>(&programs.stdout).unwrap(),
        made,
        "{programs:?}"
    );
    let sent = json!({ "name": "Testing", "color": "teal", "category": "in_progress" });
    assert_eq!(changes(&server).await, [(format!("POST {AT}"), sent)]);
}

#[tokio::test]
async fn an_unknown_colour_lists_the_nine_and_sends_nothing() {
    let server = acme().await;
    let args = [
        "create",
        "--name",
        "Testing",
        "--color",
        "magenta",
        "--category",
        "todo",
    ];
    let run = run(&server, &args).await;
    failed(
        &run,
        2,
        "[possible values: grey, blue, green, yellow, red, purple, orange, teal, pink]",
    );
    assert!(server.received_requests().await.unwrap().is_empty());
}

#[tokio::test]
async fn a_status_is_found_by_its_name_in_any_case_and_edited() {
    let server = acme().await;
    let at = format!("{AT}/id-12");
    answers(
        &server,
        "PATCH",
        &at,
        ok(status("Review", "purple", "done")),
    )
    .await;
    let args = [
        "edit",
        "CODE  review",
        "--name",
        "Review",
        "--category",
        "done",
    ];
    let text = run(&server, &args).await;
    assert_eq!(
        text.stdout, "NAME    CATEGORY  COLOR   ISSUES\nReview  done      purple  0\n",
        "{text:?}"
    );
    let sent = json!({ "name": "Review", "category": "done" });
    assert_eq!(changes(&server).await, [(format!("PATCH {at}"), sent)]);
    failed(
        &run(&server, &["edit", "Done"]).await,
        2,
        "--name <NAME>|--color <COLOR>|--category <CATEGORY>",
    );
}

#[tokio::test]
async fn move_sends_the_direction_and_prints_the_new_order() {
    let server = acme().await;
    let at = format!("{AT}/id-12/move");
    answers(
        &server,
        "POST",
        &at,
        ok(json!([four()[0], four()[2], four()[1], four()[3]])),
    )
    .await;
    let text = run(&server, &["move", "code  review", "up"]).await;
    let names: Vec<&str> = text
        .stdout
        .lines()
        .skip(1)
        .map(|l| l[..12].trim_end())
        .collect();
    assert_eq!(
        names,
        ["To do", "Code  review", "In Progress", "Done"],
        "{text:?}"
    );
    assert_eq!(
        changes(&server).await,
        [(format!("POST {at}"), json!({ "direction": "up" }))]
    );
    failed(
        &run(&server, &["move", "Done", "left"]).await,
        2,
        "[possible values: up, down]",
    );
}

#[tokio::test]
async fn delete_asks_nothing_and_tells_what_is_gone() {
    let server = acme().await;
    answers(
        &server,
        "DELETE",
        &format!("{AT}/id-12"),
        ResponseTemplate::new(204),
    )
    .await;
    let text = run(&server, &["delete", "Code  Review"]).await;
    assert_eq!(text.stdout, "Deleted status: Code  review\n", "{text:?}");
    let programs = run(&server, &["delete", "Code  Review", "--json"]).await;
    assert_eq!(
        serde_json::from_str::<Value>(&programs.stdout).unwrap(),
        four()[2]
    );
}

#[tokio::test]
async fn an_unknown_name_and_a_status_deleted_in_between_are_not_found() {
    let server = acme().await;
    answers(
        &server,
        "DELETE",
        &format!("{AT}/id-4"),
        problem(404, "status.not_found"),
    )
    .await;
    failed(
        &run(&server, &["delete", "Nope"]).await,
        1,
        "error: Status not found: Nope\n",
    );
    assert!(changes(&server).await.is_empty());
    failed(
        &run(&server, &["delete", "Done"]).await,
        1,
        "error: Status not found: Done\n",
    );
}

#[tokio::test]
async fn a_refusal_gives_the_reason_of_the_server() {
    let server = acme().await;
    answers(
        &server,
        "DELETE",
        &format!("{AT}/id-4"),
        problem(409, "status.last_in_category"),
    )
    .await;
    let run = run(&server, &["delete", "Done", "--json"]).await;
    failed(&run, 1, "error: Problem status.last_in_category.\n");
}

#[tokio::test]
async fn a_status_with_issues_is_not_deleted_and_the_reason_is_told() {
    let server = acme().await;
    let reason = "This status still has issues. Choose another status for them in the web app.";
    answers(
        &server,
        "DELETE",
        &format!("{AT}/id-12"),
        ResponseTemplate::new(409).set_body_json(json!({
            "type": "about:blank", "title": "Conflict", "status": 409, "detail": reason, "code": "status.in_use"
        })),
    )
    .await;
    let run = run(&server, &["delete", "Code  review"]).await;
    failed(&run, 1, &format!("error: {reason}\n"));
    assert_eq!(changes(&server).await.len(), 1);
}

#[tokio::test]
async fn a_move_whose_answer_is_lost_is_not_sent_again() {
    let (server, seen) =
        server_that_drops_changes(vec![(WORKSPACES, workspaces()), (AT, four())]).await;
    let cli = signed_in(&server);
    let run = cli
        .run(&[
            "status",
            "move",
            "Done",
            "up",
            "--workspace",
            "ACME",
            "--server",
            &server,
        ])
        .await;
    failed(
        &run,
        1,
        "Check with: orchestragent status list --workspace ACME",
    );
    let seen = seen.lock().unwrap();
    assert_eq!(
        seen.iter().filter(|r| r.starts_with("POST ")).count(),
        1,
        "{seen:?}"
    );
    assert!(cli.credentials(&server).is_some());
}

#[tokio::test]
async fn names_are_safe_for_the_terminal() {
    let server = MockServer::start().await;
    answers(&server, "GET", WORKSPACES, ok(workspaces())).await;
    answers(
        &server,
        "GET",
        AT,
        ok(json!([status("Do\u{1b}[2Jne\u{202e}", "green", "done")])),
    )
    .await;
    answers(
        &server,
        "DELETE",
        &format!("{AT}/id-11"),
        ResponseTemplate::new(204),
    )
    .await;
    for args in [vec!["list"], vec!["delete", "do\u{1b}[2jne\u{202e}"]] {
        let run = run(&server, &args).await;
        assert!(run.stdout.contains("Do[2Jne"), "{run:?}");
        assert!(!run.stdout.contains(['\u{1b}', '\u{202e}']), "{run:?}");
    }
}
