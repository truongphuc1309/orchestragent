//! Runs the real binary against a fake server, with its own data folder and the file credential store (never
//! the keyring of the person running the tests).

#![allow(dead_code)]

use std::fs;
use std::path::PathBuf;
use std::process::Output;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde_json::{Value, json};
use tempfile::TempDir;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

pub struct Cli {
    pub home: TempDir,
}

impl Cli {
    pub fn new() -> Self {
        Self {
            home: tempfile::tempdir().unwrap(),
        }
    }

    /// Runs `orchestragent <args>`; fails the test instead of hanging.
    pub async fn run(&self, args: &[&str]) -> Run {
        self.run_in(args, None).await
    }

    /// Like `run`, with `ORCHESTRAGENT_WORKSPACE` set to `workspace` (or not set at all).
    pub async fn run_in(&self, args: &[&str], workspace: Option<&str>) -> Run {
        let mut command = tokio::process::Command::new(env!("CARGO_BIN_EXE_orchestragent"));
        command
            .args(args)
            .env("ORCHESTRAGENT_HOME", self.home.path())
            .env("ORCHESTRAGENT_CREDENTIAL_STORE", "file")
            .env("ORCHESTRAGENT_NO_BROWSER", "1")
            .env_remove("ORCHESTRAGENT_SERVER")
            .env_remove("ORCHESTRAGENT_WORKSPACE")
            .stdin(std::process::Stdio::null())
            .kill_on_drop(true);
        if let Some(key) = workspace {
            command.env("ORCHESTRAGENT_WORKSPACE", key);
        }
        let output = tokio::time::timeout(Duration::from_secs(60), command.output())
            .await
            .expect("the command did not finish within 60 s")
            .unwrap();
        Run::from(output)
    }

    pub fn path(&self, name: &str) -> PathBuf {
        self.home.path().join(name)
    }

    pub fn write_credentials(&self, server: &str, credentials: Value) {
        fs::write(
            self.path("credentials.json"),
            json!({ server: credentials }).to_string(),
        )
        .unwrap();
    }

    /// The stored credentials of `server`, or None.
    pub fn credentials(&self, server: &str) -> Option<Value> {
        let text = fs::read_to_string(self.path("credentials.json")).ok()?;
        serde_json::from_str::<Value>(&text)
            .unwrap()
            .get(server)
            .cloned()
    }
}

pub struct Run {
    pub success: bool,
    pub code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

impl From<Output> for Run {
    fn from(output: Output) -> Self {
        Self {
            success: output.status.success(),
            code: output.status.code(),
            stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
            stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
        }
    }
}

impl std::fmt::Debug for Run {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "success={}\n--- stdout\n{}--- stderr\n{}",
            self.success, self.stdout, self.stderr
        )
    }
}

fn at(from_now: chrono::Duration) -> String {
    let time: DateTime<Utc> = Utc::now() + from_now;
    time.to_rfc3339_opts(chrono::SecondsFormat::Secs, true)
}

/// A token pair as the server sends it; the access token expires `access_left` from now.
pub fn pair(tag: &str, access_left: chrono::Duration) -> Value {
    json!({
        "accessToken": format!("access-{tag}"),
        "refreshToken": format!("refresh-{tag}"),
        "accessExpiresAt": at(access_left),
        "refreshExpiresAt": at(chrono::Duration::days(7)),
        "email": "ada@example.com",
    })
}

pub fn problem(status: u16, code: &str) -> wiremock::ResponseTemplate {
    wiremock::ResponseTemplate::new(status)
        .insert_header("content-type", "application/problem+json")
        .set_body_json(
            json!({ "status": status, "code": code, "detail": format!("Problem {code}.") }),
        )
}

pub fn me(hostname: &str) -> Value {
    json!({
        "userId": "0193b0f2-0000-7000-8000-000000000001",
        "email": "ada@example.com",
        "displayName": "Ada Lovelace",
        "machine": {
            "id": "0193b0f2-0000-7000-8000-000000000002",
            "machineId": "0193b0f2-7c1e-7d2a-9b3c-4d5e6f708192",
            "hostname": hostname,
            "os": "linux",
            "cliVersion": "0.1.0",
            "connectedAt": "2026-12-13T10:00:00Z",
            "lastSeenAt": "2026-12-13T10:00:00Z"
        }
    })
}

/// A server that answers each GET from `answers` (path, body) and, for every other request, reads it and then closes the
/// connection without an answer. Returns its address and the requests it got, as `METHOD path`.
pub async fn server_that_drops_changes(
    answers: Vec<(&'static str, Value)>,
) -> (String, Arc<Mutex<Vec<String>>>) {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = format!("http://{}", listener.local_addr().unwrap());
    let seen = Arc::new(Mutex::new(Vec::new()));
    let log = seen.clone();
    tokio::spawn(async move {
        while let Ok((mut socket, _)) = listener.accept().await {
            let (log, answers) = (log.clone(), answers.clone());
            tokio::spawn(async move {
                while let Some(line) = read_request(&mut socket).await {
                    log.lock().unwrap().push(line.clone());
                    let Some(path) = line.strip_prefix("GET ") else {
                        return;
                    };
                    let body = answers
                        .iter()
                        .find(|(at, _)| *at == path)
                        .unwrap()
                        .1
                        .to_string();
                    let answer = format!(
                        "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\n\r\n{body}",
                        body.len()
                    );
                    socket.write_all(answer.as_bytes()).await.unwrap();
                }
            });
        }
    });
    (address, seen)
}

/// Reads one whole request and returns its `METHOD path`; None when the client closed the connection.
async fn read_request(socket: &mut TcpStream) -> Option<String> {
    let mut bytes = Vec::new();
    let mut part = [0u8; 4096];
    loop {
        let text = String::from_utf8_lossy(&bytes).into_owned();
        if let Some((head, body)) = text.split_once("\r\n\r\n") {
            let length = head
                .lines()
                .filter_map(|l| l.split_once(':'))
                .find(|(name, _)| name.eq_ignore_ascii_case("content-length"))
                .map_or(0, |(_, value)| value.trim().parse().unwrap());
            if body.len() >= length {
                let line = head.lines().next().unwrap();
                return line.rsplit_once(' ').map(|(line, _)| line.to_string());
            }
        }
        match socket.read(&mut part).await {
            Ok(0) | Err(_) => return None,
            Ok(n) => bytes.extend_from_slice(&part[..n]),
        }
    }
}

/// An address where nothing listens.
pub fn unreachable_server() -> String {
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    drop(listener);
    format!("http://{address}")
}
