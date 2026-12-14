//! `orchestragent whoami` and the automatic renewal of the computer's tokens (design D8, task 7.4).

mod support;

use std::fs;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use serde_json::json;
use support::{Cli, me, pair, problem};
use wiremock::matchers::{body_json, header, method, path};
use wiremock::{Mock, MockServer, Request, Respond, ResponseTemplate};

const NOT_SIGNED_IN: &str = "Not signed in: run orchestragent login";

async fn me_for(server: &MockServer, access: &str) {
    Mock::given(method("GET"))
        .and(path("/api/daemon/me"))
        .and(header("authorization", format!("Bearer {access}").as_str()))
        .respond_with(ResponseTemplate::new(200).set_body_json(me("dev-laptop")))
        .with_priority(10)
        .mount(server)
        .await;
}

async fn refresh_gives(server: &MockServer, from: &str, answer: ResponseTemplate) {
    Mock::given(method("POST"))
        .and(path("/api/auth/token/refresh"))
        .and(body_json(json!({ "refreshToken": from })))
        .respond_with(answer)
        .mount(server)
        .await;
}

async fn refreshes(server: &MockServer) -> usize {
    server
        .received_requests()
        .await
        .unwrap()
        .iter()
        .filter(|r| r.url.path() == "/api/auth/token/refresh")
        .count()
}

#[tokio::test]
async fn a_signed_in_computer_shows_account_server_computer_and_expiry() {
    let server = MockServer::start().await;
    me_for(&server, "access-1").await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert!(
        run.stdout
            .contains("Signed in as Ada Lovelace <ada@example.com>"),
        "{run:?}"
    );
    assert!(
        run.stdout.contains(&server.uri())
            && run.stdout.contains("dev-laptop")
            && run.stdout.contains("Expires:")
    );
    assert_eq!(refreshes(&server).await, 0);
}

#[tokio::test]
async fn without_credentials_whoami_says_not_signed_in() {
    let server = MockServer::start().await;
    let run = Cli::new().run(&["whoami", "--server", &server.uri()]).await;
    assert!(!run.success);
    assert!(run.stderr.contains(NOT_SIGNED_IN), "{run:?}");
    assert!(server.received_requests().await.unwrap().is_empty());
}

#[tokio::test]
async fn revoked_credentials_say_not_signed_in_and_are_removed() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/api/daemon/me"))
        .respond_with(problem(401, "auth.unauthenticated"))
        .mount(&server)
        .await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(!run.success);
    assert!(run.stderr.contains(NOT_SIGNED_IN), "{run:?}");
    assert_eq!(cli.credentials(&server.uri()), None);
}

#[tokio::test]
async fn an_access_token_about_to_expire_is_renewed_first_and_stored() {
    let server = MockServer::start().await;
    refresh_gives(
        &server,
        "refresh-1",
        ResponseTemplate::new(200).set_body_json(pair("2", chrono::Duration::minutes(15))),
    )
    .await;
    me_for(&server, "access-2").await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::seconds(30)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert_eq!(refreshes(&server).await, 1);
    assert_eq!(
        cli.credentials(&server.uri()).unwrap()["refreshToken"],
        "refresh-2"
    );
}

#[tokio::test]
async fn token_expired_renews_once_and_retries() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/api/daemon/me"))
        .and(header("authorization", "Bearer access-1"))
        .respond_with(problem(401, "auth.token_expired"))
        .mount(&server)
        .await;
    refresh_gives(
        &server,
        "refresh-1",
        ResponseTemplate::new(200).set_body_json(pair("2", chrono::Duration::minutes(15))),
    )
    .await;
    me_for(&server, "access-2").await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert_eq!(refreshes(&server).await, 1);
}

#[tokio::test]
async fn a_refused_renewal_signs_the_computer_out() {
    let server = MockServer::start().await;
    refresh_gives(&server, "refresh-1", problem(401, "auth.unauthenticated")).await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::seconds(5)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(!run.success);
    assert!(run.stderr.contains(NOT_SIGNED_IN), "{run:?}");
    assert_eq!(cli.credentials(&server.uri()), None);
}

/// Another process renews first: the server says "superseded" and the winner's pair is already stored.
struct RenewedElsewhere {
    credentials: std::path::PathBuf,
    server: String,
    done: Arc<AtomicBool>,
}

impl Respond for RenewedElsewhere {
    fn respond(&self, _: &Request) -> ResponseTemplate {
        let all = json!({ &self.server: pair("2", chrono::Duration::minutes(15)) });
        fs::write(&self.credentials, all.to_string()).unwrap();
        self.done.store(true, Ordering::SeqCst);
        problem(409, "auth.refresh_superseded")
    }
}

#[tokio::test]
async fn superseded_reloads_the_pair_another_process_stored() {
    let server = MockServer::start().await;
    let cli = Cli::new();
    let done = Arc::new(AtomicBool::new(false));
    refresh_gives(&server, "refresh-1", ResponseTemplate::new(500)).await;
    Mock::given(method("POST"))
        .and(path("/api/auth/token/refresh"))
        .respond_with(RenewedElsewhere {
            credentials: cli.path("credentials.json"),
            server: server.uri(),
            done: done.clone(),
        })
        .with_priority(1)
        .mount(&server)
        .await;
    me_for(&server, "access-2").await;
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::seconds(5)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert!(done.load(Ordering::SeqCst));
    assert_eq!(refreshes(&server).await, 1);
    assert_eq!(
        cli.credentials(&server.uri()).unwrap()["refreshToken"],
        "refresh-2"
    );
}

#[tokio::test]
async fn an_unavailable_server_is_tried_again_and_the_tokens_are_kept() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/api/daemon/me"))
        .respond_with(problem(503, "auth.unavailable"))
        .up_to_n_times(1)
        .with_priority(1)
        .mount(&server)
        .await;
    me_for(&server, "access-1").await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert!(run.stderr.contains("trying again"), "{run:?}");
}

#[tokio::test]
async fn a_server_that_stays_unavailable_fails_without_signing_out() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/api/daemon/me"))
        .respond_with(problem(503, "auth.unavailable"))
        .mount(&server)
        .await;
    refresh_gives(&server, "refresh-1", problem(503, "auth.unavailable")).await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["whoami", "--server", &server.uri()]).await;

    assert!(!run.success);
    assert!(!run.stderr.contains(NOT_SIGNED_IN), "{run:?}");
    assert_eq!(
        cli.credentials(&server.uri()).unwrap()["refreshToken"],
        "refresh-1"
    );
}
