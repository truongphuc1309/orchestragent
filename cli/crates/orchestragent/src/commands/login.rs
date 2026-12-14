//! `orchestragent login`: the device authorization flow (design D7, D8).

use std::collections::HashMap;
use std::process::{ExitCode, Stdio};
use std::time::Duration;

use anyhow::Context;
use oa_protocol::{
    DeviceAuthorizationRequest, DeviceAuthorizationResponse, DeviceTokenRequest, TokenPair, codes,
};
use tokio::time::Instant;

use crate::client::{Api, ApiError};
use crate::config::credentials::CredentialStore;
use crate::config::{Config, DataDir, machine};

/// Added to the wait after `device.slow_down` (RFC 8628).
const SLOW_DOWN_STEP: Duration = Duration::from_secs(5);
/// Longest wait between two polls after network errors.
const MAX_BACKOFF: Duration = Duration::from_secs(30);

pub async fn run(data: &DataDir, server_flag: Option<&str>) -> anyhow::Result<ExitCode> {
    let server = crate::config::server(data, server_flag)?;
    data.ensure()
        .with_context(|| format!("cannot create {}", data.path().display()))?;
    let store = CredentialStore::open(data);
    let previous = store.load(&server).ok().flatten().map(|c| c.refresh_token);
    let api = Api::new(&server)?;

    let request = DeviceAuthorizationRequest {
        machine_id: machine::machine_id(data)?,
        hostname: gethostname::gethostname().to_string_lossy().into_owned(),
        os: std::env::consts::OS.to_string(),
        cli_version: env!("CARGO_PKG_VERSION").to_string(),
    };
    let started = api
        .start_device(&request)
        .await
        .with_context(|| format!("could not start the connection with {server}"))?;

    println!("To connect this computer, open this link and approve it:");
    println!();
    println!("    {}", started.verification_uri_complete);
    println!();
    println!("Check that the page shows the code {}.", started.user_code);
    if open_browser(&started.verification_uri_complete) {
        println!("The link was opened in your browser.");
    }
    println!("Waiting for approval...");

    match wait_for_approval(&api, &started, previous).await {
        Ok(pair) => {
            let email = pair.email.clone();
            store
                .save(&server, &pair.into())
                .context("could not store the credentials")?;
            Config {
                server: Some(server.clone()),
            }
            .save(data)?;
            println!("Signed in as {email} on {server}.");
            if store.is_file() {
                println!(
                    "No system keyring found: the credentials are in {} (readable by you only).",
                    store.describe()
                );
            }
            Ok(ExitCode::SUCCESS)
        }
        Err(Ending::Denied) => {
            eprintln!("The connection request was denied in the browser.");
            Ok(ExitCode::FAILURE)
        }
        Err(Ending::Expired) => {
            eprintln!("The code expired: run orchestragent login again.");
            Ok(ExitCode::FAILURE)
        }
        Err(Ending::Failed(error)) => Err(error).context("the connection failed"),
    }
}

#[derive(Debug)]
enum Ending {
    Denied,
    Expired,
    Failed(ApiError),
}

/// Polls until the request is approved, denied or expired: waits `interval` between polls, 5 s more after each
/// `slow_down`, and backs off on network errors without giving up before the request expires.
async fn wait_for_approval(
    api: &Api,
    started: &DeviceAuthorizationResponse,
    previous_refresh_token: Option<String>,
) -> Result<TokenPair, Ending> {
    let deadline = Instant::now() + Duration::from_secs(started.expires_in);
    // Never faster than once a second, whatever the server says.
    let mut interval = Duration::from_secs(started.interval.max(1));
    let mut wait = interval;
    let mut failures = 0u32;
    let body = DeviceTokenRequest {
        device_code: started.device_code.clone(),
        previous_refresh_token,
    };
    loop {
        if Instant::now() + wait > deadline {
            tokio::time::sleep_until(deadline).await;
            return Err(Ending::Expired);
        }
        tokio::time::sleep(wait).await;
        match api.device_token(&body).await {
            Ok(pair) => return Ok(pair),
            Err(e) if e.is(codes::AUTHORIZATION_PENDING) => {
                failures = 0;
                wait = interval;
            }
            Err(e) if e.is(codes::SLOW_DOWN) => {
                interval += SLOW_DOWN_STEP;
                wait = interval;
            }
            Err(e) if e.is(codes::ACCESS_DENIED) => return Err(Ending::Denied),
            Err(e) if e.is(codes::EXPIRED) => return Err(Ending::Expired),
            Err(e) if e.is_temporary() => {
                failures += 1;
                let backoff = Duration::from_secs(1u64 << failures.min(5)).min(MAX_BACKOFF);
                wait = interval.max(backoff);
            }
            Err(e) => return Err(Ending::Failed(e)),
        }
    }
}

/// Opens the link with `xdg-open` / `open` when this session can show a browser. Returns true when started.
fn open_browser(url: &str) -> bool {
    let env: HashMap<String, String> = std::env::vars().collect();
    let Some(opener) = browser_opener(&env, std::env::consts::OS) else {
        return false;
    };
    // The link comes from the server: only web addresses, passed as one argument (no shell).
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return false;
    }
    std::process::Command::new(opener)
        .arg(url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .is_ok()
}

/// The program that opens a link, or None when there is no browser to show (over SSH, no display on Linux,
/// `ORCHESTRAGENT_NO_BROWSER` set).
fn browser_opener(env: &HashMap<String, String>, os: &str) -> Option<&'static str> {
    let set = |name: &str| env.get(name).is_some_and(|v| !v.is_empty());
    if set("ORCHESTRAGENT_NO_BROWSER") || set("SSH_CONNECTION") || set("SSH_TTY") {
        return None;
    }
    match os {
        "linux" if set("DISPLAY") || set("WAYLAND_DISPLAY") => Some("xdg-open"),
        "macos" => Some("open"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn env(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect()
    }

    #[test]
    fn a_desktop_session_opens_the_browser() {
        assert_eq!(
            browser_opener(&env(&[("DISPLAY", ":0")]), "linux"),
            Some("xdg-open")
        );
        assert_eq!(
            browser_opener(&env(&[("WAYLAND_DISPLAY", "wayland-0")]), "linux"),
            Some("xdg-open")
        );
        assert_eq!(browser_opener(&env(&[]), "macos"), Some("open"));
    }

    #[test]
    fn no_browser_over_ssh_without_a_display_or_when_asked() {
        assert_eq!(browser_opener(&env(&[]), "linux"), None);
        assert_eq!(
            browser_opener(&env(&[("DISPLAY", ""), ("WAYLAND_DISPLAY", "")]), "linux"),
            None
        );
        assert_eq!(
            browser_opener(
                &env(&[("DISPLAY", ":0"), ("SSH_CONNECTION", "1 2 3 4")]),
                "linux"
            ),
            None
        );
        assert_eq!(
            browser_opener(&env(&[("SSH_TTY", "/dev/pts/1")]), "macos"),
            None
        );
        assert_eq!(
            browser_opener(
                &env(&[("DISPLAY", ":0"), ("ORCHESTRAGENT_NO_BROWSER", "1")]),
                "linux"
            ),
            None
        );
    }
}
