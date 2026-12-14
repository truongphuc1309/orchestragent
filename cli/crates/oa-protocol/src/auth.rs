//! Sign-in of a computer: the device authorization flow and the token endpoints (design D7, D8).

use std::fmt;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// `POST /api/auth/device`: asks for a connection request for this computer.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceAuthorizationRequest {
    pub machine_id: String,
    pub hostname: String,
    pub os: String,
    pub cli_version: String,
}

/// Answer of `POST /api/auth/device`. `device_code` is a secret of this computer: it is never printed.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceAuthorizationResponse {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub verification_uri_complete: String,
    /// Seconds until the request expires.
    pub expires_in: u64,
    /// Seconds to wait between two polls.
    pub interval: u64,
}

impl fmt::Debug for DeviceAuthorizationResponse {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("DeviceAuthorizationResponse")
            .field("device_code", &"<hidden>")
            .field("user_code", &self.user_code)
            .field("verification_uri_complete", &self.verification_uri_complete)
            .field("expires_in", &self.expires_in)
            .field("interval", &self.interval)
            .finish()
    }
}

/// `POST /api/auth/device/token`: one poll for the result. `previous_refresh_token` is the refresh token this
/// computer held before, so the server can revoke it (always sent, `null` when there is none).
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceTokenRequest {
    pub device_code: String,
    pub previous_refresh_token: Option<String>,
}

impl fmt::Debug for DeviceTokenRequest {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("DeviceTokenRequest { <hidden> }")
    }
}

/// The computer's credentials: answer of the device token and refresh endpoints.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenPair {
    pub access_token: String,
    pub refresh_token: String,
    pub access_expires_at: DateTime<Utc>,
    pub refresh_expires_at: DateTime<Utc>,
    pub email: String,
}

impl fmt::Debug for TokenPair {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("TokenPair")
            .field("access_token", &"<hidden>")
            .field("refresh_token", &"<hidden>")
            .field("access_expires_at", &self.access_expires_at)
            .field("refresh_expires_at", &self.refresh_expires_at)
            .field("email", &self.email)
            .finish()
    }
}

/// `POST /api/auth/token/refresh`: renews the pair (the refresh token is used up).
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RefreshRequest {
    pub refresh_token: String,
}

/// `POST /api/auth/token/revoke`: `orchestragent logout`; ends the computer's connection.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RevokeRequest {
    pub refresh_token: String,
}

macro_rules! hide_debug {
    ($($t:ty),*) => {$(
        impl fmt::Debug for $t {
            fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
                f.write_str(concat!(stringify!($t), " { <hidden> }"))
            }
        }
    )*};
}
hide_debug!(RefreshRequest, RevokeRequest);

/// `GET /api/daemon/me`: the account and the computer behind an access token (`orchestragent whoami`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DaemonMe {
    pub user_id: String,
    pub email: String,
    pub display_name: String,
    pub machine: Machine,
}

/// A connected computer as the server knows it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Machine {
    /// The server's ID of the row.
    pub id: String,
    /// The computer's own ID (the machine ID file).
    pub machine_id: String,
    pub hostname: String,
    pub os: String,
    pub cli_version: String,
    pub connected_at: DateTime<Utc>,
    pub last_seen_at: DateTime<Utc>,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pair() -> TokenPair {
        TokenPair {
            access_token: "secret-access".into(),
            refresh_token: "secret-refresh".into(),
            access_expires_at: DateTime::UNIX_EPOCH,
            refresh_expires_at: DateTime::UNIX_EPOCH,
            email: "ada@example.com".into(),
        }
    }

    #[test]
    fn debug_output_never_shows_a_token_or_a_device_code() {
        let shown = format!(
            "{:?} {:?} {:?} {:?}",
            pair(),
            RefreshRequest {
                refresh_token: "secret-refresh".into()
            },
            RevokeRequest {
                refresh_token: "secret-refresh".into()
            },
            DeviceTokenRequest {
                device_code: "secret-device".into(),
                previous_refresh_token: Some("secret-refresh".into()),
            },
        );
        assert!(!shown.contains("secret"), "{shown}");
        assert!(shown.contains("ada@example.com"));
    }
}
