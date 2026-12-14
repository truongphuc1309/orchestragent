//! The wire types read and write exactly the shapes of `contracts/fixtures/auth`, which the server's
//! `ContractFixturesTest` reads too.

use std::fs;
use std::path::PathBuf;

use oa_protocol::{
    DaemonMe, DeviceAuthorizationRequest, DeviceAuthorizationResponse, DeviceTokenRequest, Problem,
    RefreshRequest, RevokeRequest, TokenPair, codes,
};
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;

fn fixture(name: &str) -> Value {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../../contracts/fixtures/auth")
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
    round_trip::<DeviceAuthorizationRequest>("device-authorization-request.json");
    let started: DeviceAuthorizationResponse = round_trip("device-authorization-response.json");
    assert_eq!(started.user_code, "WDJB-MJHT");
    assert_eq!((started.expires_in, started.interval), (600, 5));
    let poll: DeviceTokenRequest = round_trip("device-token-request.json");
    assert_eq!(poll.previous_refresh_token, None);
    let pair: TokenPair = round_trip("token-pair.json");
    assert_eq!(pair.email, "ada@example.com");
    round_trip::<RefreshRequest>("refresh-request.json");
    round_trip::<RevokeRequest>("revoke-request.json");
    let me: DaemonMe = round_trip("daemon-me.json");
    assert_eq!(me.machine.hostname, "dev-laptop");
}

#[test]
fn every_problem_of_the_contract_has_a_known_code() {
    let expected = [
        (
            "problem-authorization-pending.json",
            400,
            codes::AUTHORIZATION_PENDING,
        ),
        ("problem-slow-down.json", 400, codes::SLOW_DOWN),
        ("problem-access-denied.json", 400, codes::ACCESS_DENIED),
        ("problem-expired.json", 400, codes::EXPIRED),
        ("problem-token-expired.json", 401, codes::TOKEN_EXPIRED),
        ("problem-unauthenticated.json", 401, codes::UNAUTHENTICATED),
        (
            "problem-refresh-superseded.json",
            409,
            codes::REFRESH_SUPERSEDED,
        ),
        ("problem-unavailable.json", 503, codes::UNAVAILABLE),
        ("problem-rate-limited.json", 429, codes::RATE_LIMITED),
    ];
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../contracts/fixtures/auth");
    let on_disk = fs::read_dir(dir)
        .unwrap()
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
