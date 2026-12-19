//! `orchestragent login` against a fake server (design D8).

mod support;

use std::fs;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

use serde_json::{Value, json};
use support::{Cli, pair, problem};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

const DEVICE_CODE: &str = "dc-secret-device-code";

fn started(server: &str, interval: u64, expires_in: u64) -> Value {
    json!({
        "deviceCode": DEVICE_CODE,
        "userCode": "WDJB-MJHT",
        "verificationUri": format!("{server}/device"),
        "verificationUriComplete": format!("{server}/device?code=WDJB-MJHT"),
        "expiresIn": expires_in,
        "interval": interval,
    })
}

async fn server_with(interval: u64, expires_in: u64, answers: Vec<ResponseTemplate>) -> MockServer {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path("/api/auth/device"))
        .respond_with(ResponseTemplate::new(200).set_body_json(started(
            &server.uri(),
            interval,
            expires_in,
        )))
        .mount(&server)
        .await;
    let count = answers.len();
    for (i, answer) in answers.into_iter().enumerate() {
        let mock = Mock::given(method("POST"))
            .and(path("/api/auth/device/token"))
            .respond_with(answer);
        // Earlier answers first, once each; the last one keeps answering.
        let mock = if i + 1 < count {
            mock.up_to_n_times(1).with_priority(1 + i as u8)
        } else {
            mock.with_priority(100)
        };
        mock.mount(&server).await;
    }
    server
}

async fn bodies(server: &MockServer, at: &str) -> Vec<Value> {
    server
        .received_requests()
        .await
        .unwrap()
        .into_iter()
        .filter(|r| r.url.path() == at)
        .map(|r| serde_json::from_slice(&r.body).unwrap())
        .collect()
}

#[tokio::test]
async fn an_approved_login_stores_the_credentials_and_says_who_signed_in() {
    let fresh = pair("1", chrono::Duration::minutes(15));
    let server = server_with(
        1,
        600,
        vec![
            problem(400, "device.authorization_pending"),
            ResponseTemplate::new(200).set_body_json(&fresh),
        ],
    )
    .await;
    let cli = Cli::new();

    let run = cli
        .run(&["login", "--server", &format!("{}/", server.uri())])
        .await;

    assert!(run.success, "{run:?}");
    assert!(
        run.stdout
            .contains(&format!("{}/device?code=WDJB-MJHT", server.uri())),
        "{run:?}"
    );
    assert!(run.stdout.contains("WDJB-MJHT") && run.stdout.contains("Waiting for approval..."));
    assert!(
        run.stdout.contains("Signed in as ada@example.com"),
        "{run:?}"
    );
    let all = format!("{}{}", run.stdout, run.stderr);
    assert!(
        !all.contains("refresh-1") && !all.contains("access-1") && !all.contains(DEVICE_CODE),
        "{run:?}"
    );

    assert_eq!(
        cli.credentials(&server.uri()).unwrap()["refreshToken"],
        "refresh-1"
    );
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = fs::metadata(cli.path("credentials.json"))
            .unwrap()
            .permissions()
            .mode();
        assert_eq!(mode & 0o777, 0o600);
    }
    let config: Value =
        serde_json::from_str(&fs::read_to_string(cli.path("config.json")).unwrap()).unwrap();
    assert_eq!(config, json!({ "server": server.uri() }));
    assert!(
        !fs::read_to_string(cli.path("config.json"))
            .unwrap()
            .contains("refresh")
    );

    let start = &bodies(&server, "/api/auth/device").await[0];
    assert_eq!(
        start["machineId"],
        fs::read_to_string(cli.path("machine-id")).unwrap().trim()
    );
    assert_eq!(start["os"], std::env::consts::OS);
    assert_eq!(start["cliVersion"], env!("CARGO_PKG_VERSION"));
    let polls = bodies(&server, "/api/auth/device/token").await;
    assert_eq!(polls.len(), 2);
    assert_eq!(
        polls[0],
        json!({ "deviceCode": DEVICE_CODE, "previousRefreshToken": null })
    );
}

#[tokio::test]
async fn logging_in_again_sends_the_previous_refresh_token_from_the_same_machine() {
    let server = server_with(
        1,
        600,
        vec![ResponseTemplate::new(200).set_body_json(pair("2", chrono::Duration::minutes(15)))],
    )
    .await;
    let cli = Cli::new();
    cli.write_credentials(&server.uri(), pair("old", chrono::Duration::minutes(15)));
    fs::write(
        cli.path("machine-id"),
        "0193b0f2-7c1e-7d2a-9b3c-4d5e6f708192",
    )
    .unwrap();

    let run = cli.run(&["login", "--server", &server.uri()]).await;

    assert!(run.success, "{run:?}");
    assert_eq!(
        bodies(&server, "/api/auth/device").await[0]["machineId"],
        "0193b0f2-7c1e-7d2a-9b3c-4d5e6f708192"
    );
    assert_eq!(
        bodies(&server, "/api/auth/device/token").await[0]["previousRefreshToken"],
        "refresh-old"
    );
    assert_eq!(
        cli.credentials(&server.uri()).unwrap()["refreshToken"],
        "refresh-2"
    );
}

#[tokio::test]
async fn a_denied_request_ends_the_login_without_credentials() {
    let server = server_with(1, 600, vec![problem(400, "device.access_denied")]).await;
    let cli = Cli::new();

    let run = cli.run(&["login", "--server", &server.uri()]).await;

    assert!(!run.success, "{run:?}");
    assert!(run.stderr.contains("denied"), "{run:?}");
    assert!(!cli.path("credentials.json").exists());
    assert!(!cli.path("config.json").exists());
}

#[tokio::test]
async fn a_request_the_server_calls_expired_ends_the_login() {
    let server = server_with(1, 600, vec![problem(400, "device.expired")]).await;
    let run = Cli::new().run(&["login", "--server", &server.uri()]).await;
    assert!(!run.success);
    assert!(
        run.stderr
            .contains("The code expired: run orchestragent login again."),
        "{run:?}"
    );
}

#[tokio::test]
async fn nobody_approving_before_the_code_expires_ends_the_login() {
    let server = server_with(1, 2, vec![problem(400, "device.authorization_pending")]).await;
    let began = Instant::now();
    let run = Cli::new().run(&["login", "--server", &server.uri()]).await;
    assert!(!run.success);
    assert!(run.stderr.contains("The code expired"), "{run:?}");
    assert!(began.elapsed().as_secs_f64() < 10.0);
}

#[tokio::test]
async fn slow_down_makes_the_wait_five_seconds_longer() {
    let server = server_with(
        1,
        600,
        vec![
            problem(400, "device.slow_down"),
            ResponseTemplate::new(200).set_body_json(pair("1", chrono::Duration::minutes(15))),
        ],
    )
    .await;
    let began = Instant::now();
    let run = Cli::new().run(&["login", "--server", &server.uri()]).await;
    assert!(run.success, "{run:?}");
    // 1 s before the first poll, then 1 + 5 s before the second.
    assert!(
        began.elapsed().as_secs_f64() >= 7.0,
        "{:?}",
        began.elapsed()
    );
}

/// A server that drops the first poll's connection without answering, then hands out the tokens.
#[tokio::test]
async fn a_dropped_connection_does_not_end_the_login() {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let base = format!("http://{}", listener.local_addr().unwrap());
    let polls = Arc::new(AtomicUsize::new(0));
    let (base2, polls2) = (base.clone(), polls.clone());
    tokio::spawn(async move {
        loop {
            let (mut socket, _) = listener.accept().await.unwrap();
            let (base, polls) = (base2.clone(), polls2.clone());
            tokio::spawn(async move {
                let mut request = Vec::new();
                let mut buf = [0u8; 4096];
                while !request.windows(4).any(|w| w == b"\r\n\r\n") {
                    let n = socket.read(&mut buf).await.unwrap();
                    if n == 0 {
                        return;
                    }
                    request.extend_from_slice(&buf[..n]);
                }
                let head = String::from_utf8_lossy(&request).into_owned();
                let body = if head.starts_with("POST /api/auth/device/token") {
                    if polls.fetch_add(1, Ordering::SeqCst) == 0 {
                        return; // dropped: closed without an answer
                    }
                    pair("1", chrono::Duration::minutes(15))
                } else {
                    started(&base, 1, 600)
                };
                let body = body.to_string();
                let answer = format!(
                    "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                let _ = socket.write_all(answer.as_bytes()).await;
            });
        }
    });

    let cli = Cli::new();
    let run = cli.run(&["login", "--server", &base]).await;

    assert!(run.success, "{run:?}");
    assert!(polls.load(Ordering::SeqCst) >= 2);
    assert_eq!(cli.credentials(&base).unwrap()["refreshToken"], "refresh-1");
}

#[tokio::test]
async fn login_without_a_server_says_how_to_give_one() {
    let run = Cli::new().run(&["login"]).await;
    assert!(!run.success);
    assert!(
        run.stderr.contains("orchestragent login --server"),
        "{run:?}"
    );
}
