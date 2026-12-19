//! `orchestragent logout`, online and offline.

mod support;

use serde_json::json;
use support::{Cli, pair, problem, unreachable_server};
use wiremock::matchers::{body_json, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

#[tokio::test]
async fn logout_ends_the_connection_on_the_server_and_removes_the_credentials() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/api/auth/token/revoke"))
        .and(body_json(json!({ "refreshToken": "refresh-1" })))
        .respond_with(ResponseTemplate::new(204))
        .expect(1)
        .mount(&server)
        .await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["logout", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert!(
        run.stdout.contains("this computer is disconnected"),
        "{run:?}"
    );
    assert_eq!(cli.credentials(&server.uri()), None);
}

#[tokio::test]
async fn logout_offline_removes_the_credentials_and_says_the_computer_stays_listed() {
    let server = unreachable_server();
    let cli = Cli::new();
    cli.write_credentials(&server, pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["logout", "--server", &server]).await;

    assert!(run.success, "{run:?}");
    assert!(run.stdout.contains("could not be told"), "{run:?}");
    assert!(
        run.stdout
            .contains("stays listed until you disconnect it on the Computers page"),
        "{run:?}"
    );
    assert_eq!(cli.credentials(&server), None);
}

#[tokio::test]
async fn logout_of_a_connection_the_server_already_ended_is_a_plain_sign_out() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/api/auth/token/revoke"))
        .respond_with(problem(401, "auth.unauthenticated"))
        .mount(&server)
        .await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("1", chrono::Duration::minutes(10)));

    let run = cli.run(&["logout", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert!(
        run.stdout.contains("this computer is disconnected"),
        "{run:?}"
    );
    assert_eq!(cli.credentials(&server.uri()), None);
}

#[tokio::test]
async fn logout_without_credentials_changes_nothing() {
    let server = MockServer::start().await;
    let run = Cli::new().run(&["logout", "--server", &server.uri()]).await;
    assert!(run.success, "{run:?}");
    assert!(run.stdout.contains("Not signed in"), "{run:?}");
    assert!(server.received_requests().await.unwrap().is_empty());
}
