//! Where the computer keeps its credentials (design D8): the system keyring (service `orchestragent`, account =
//! server address), or `<data>/credentials.json` readable by the user only when there is no keyring (SSH servers,
//! WSL2). Never in `config.json`, flags or environment variables.

use std::collections::BTreeMap;
use std::fmt;
use std::fs;
use std::io;
use std::path::PathBuf;

use anyhow::Context;
use chrono::{DateTime, Utc};
use oa_protocol::TokenPair;
use serde::{Deserialize, Serialize};

use super::{DataDir, write_atomic};

const KEYRING_SERVICE: &str = "orchestragent";
const FILE: &str = "credentials.json";

/// The computer's tokens for one server.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Credentials {
    pub access_token: String,
    pub refresh_token: String,
    pub access_expires_at: DateTime<Utc>,
    pub refresh_expires_at: DateTime<Utc>,
    pub email: String,
}

impl From<TokenPair> for Credentials {
    fn from(pair: TokenPair) -> Self {
        Self {
            access_token: pair.access_token,
            refresh_token: pair.refresh_token,
            access_expires_at: pair.access_expires_at,
            refresh_expires_at: pair.refresh_expires_at,
            email: pair.email,
        }
    }
}

impl fmt::Debug for Credentials {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("Credentials")
            .field("email", &self.email)
            .field("access_expires_at", &self.access_expires_at)
            .field("refresh_expires_at", &self.refresh_expires_at)
            .finish_non_exhaustive()
    }
}

/// One way of keeping credentials, per server address.
trait Backend: Send + Sync {
    fn load(&self, server: &str) -> anyhow::Result<Option<Credentials>>;
    fn save(&self, server: &str, credentials: &Credentials) -> anyhow::Result<()>;
    fn delete(&self, server: &str) -> anyhow::Result<bool>;
    fn describe(&self) -> String;
}

/// The credentials of every server this computer is signed in to.
pub struct CredentialStore {
    backend: Box<dyn Backend>,
}

impl CredentialStore {
    /// The system keyring when it answers, else the file. `ORCHESTRAGENT_CREDENTIAL_STORE=file|keyring` forces
    /// one (tests always use `file`, so they never touch the keyring of the person running them).
    pub fn open(data: &DataDir) -> Self {
        let file = || Self {
            backend: Box::new(FileBackend {
                path: data.path().join(FILE),
            }),
        };
        let keyring = || Self {
            backend: Box::new(KeyringBackend),
        };
        match std::env::var("ORCHESTRAGENT_CREDENTIAL_STORE").as_deref() {
            Ok("file") => file(),
            Ok("keyring") => keyring(),
            _ if KeyringBackend::available() => keyring(),
            _ => file(),
        }
    }

    pub fn load(&self, server: &str) -> anyhow::Result<Option<Credentials>> {
        self.backend.load(server)
    }

    pub fn save(&self, server: &str, credentials: &Credentials) -> anyhow::Result<()> {
        self.backend.save(server, credentials)
    }

    /// True when there was something to delete.
    pub fn delete(&self, server: &str) -> anyhow::Result<bool> {
        self.backend.delete(server)
    }

    /// "the system keyring" or the file's path, for messages.
    pub fn describe(&self) -> String {
        self.backend.describe()
    }

    pub fn is_file(&self) -> bool {
        self.describe() != KeyringBackend.describe()
    }
}

/// The OS keyring: Secret Service on Linux, Keychain on macOS.
struct KeyringBackend;

impl KeyringBackend {
    /// The keyring is usable when a read answers "found" or "nothing there" (not "no service" or "no access").
    fn available() -> bool {
        if keyring::Entry::store_status().is_err() {
            return false;
        }
        match keyring::Entry::new(KEYRING_SERVICE, "availability-check") {
            Ok(entry) => matches!(entry.get_password(), Ok(_) | Err(keyring::Error::NoEntry)),
            Err(_) => false,
        }
    }

    fn entry(server: &str) -> anyhow::Result<keyring::Entry> {
        keyring::Entry::new(KEYRING_SERVICE, server).context("cannot open the system keyring")
    }
}

impl Backend for KeyringBackend {
    fn load(&self, server: &str) -> anyhow::Result<Option<Credentials>> {
        match Self::entry(server)?.get_password() {
            Ok(text) => Ok(Some(
                serde_json::from_str(&text).context("the keyring entry is damaged")?,
            )),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(e).context("cannot read the system keyring"),
        }
    }

    fn save(&self, server: &str, credentials: &Credentials) -> anyhow::Result<()> {
        let text = serde_json::to_string(credentials)?;
        Self::entry(server)?
            .set_password(&text)
            .context("cannot write to the system keyring")
    }

    fn delete(&self, server: &str) -> anyhow::Result<bool> {
        match Self::entry(server)?.delete_credential() {
            Ok(()) => Ok(true),
            Err(keyring::Error::NoEntry) => Ok(false),
            Err(e) => Err(e).context("cannot delete from the system keyring"),
        }
    }

    fn describe(&self) -> String {
        "the system keyring".into()
    }
}

/// `<data>/credentials.json`: `{ "<server>": Credentials }`, mode 0600, rewritten atomically.
struct FileBackend {
    path: PathBuf,
}

impl FileBackend {
    fn read_all(&self) -> anyhow::Result<BTreeMap<String, Credentials>> {
        match fs::read_to_string(&self.path) {
            Ok(text) => serde_json::from_str(&text)
                .with_context(|| format!("{} is damaged", self.path.display())),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(BTreeMap::new()),
            Err(e) => Err(e).with_context(|| format!("cannot read {}", self.path.display())),
        }
    }

    fn write_all(&self, all: &BTreeMap<String, Credentials>) -> anyhow::Result<()> {
        if let Some(dir) = self.path.parent() {
            DataDir(dir.to_path_buf()).ensure()?;
        }
        if all.is_empty() {
            return match fs::remove_file(&self.path) {
                Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e.into()),
                _ => Ok(()),
            };
        }
        let text = serde_json::to_string_pretty(all)?;
        write_atomic(&self.path, text.as_bytes(), 0o600)
            .with_context(|| format!("cannot write {}", self.path.display()))
    }
}

impl Backend for FileBackend {
    fn load(&self, server: &str) -> anyhow::Result<Option<Credentials>> {
        Ok(self.read_all()?.remove(server))
    }

    fn save(&self, server: &str, credentials: &Credentials) -> anyhow::Result<()> {
        let mut all = self.read_all()?;
        all.insert(server.to_string(), credentials.clone());
        self.write_all(&all)
    }

    fn delete(&self, server: &str) -> anyhow::Result<bool> {
        let mut all = self.read_all()?;
        let found = all.remove(server).is_some();
        if found {
            self.write_all(&all)?;
        }
        Ok(found)
    }

    fn describe(&self) -> String {
        self.path.display().to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn credentials(tag: &str) -> Credentials {
        Credentials {
            access_token: format!("access-{tag}"),
            refresh_token: format!("refresh-{tag}"),
            access_expires_at: DateTime::UNIX_EPOCH,
            refresh_expires_at: DateTime::UNIX_EPOCH,
            email: "ada@example.com".into(),
        }
    }

    fn file_store(dir: &tempfile::TempDir) -> (CredentialStore, PathBuf) {
        let path = dir.path().join("data").join(FILE);
        (
            CredentialStore {
                backend: Box::new(FileBackend { path: path.clone() }),
            },
            path,
        )
    }

    #[test]
    fn the_file_keeps_one_entry_per_server() {
        let dir = tempfile::tempdir().unwrap();
        let (store, _) = file_store(&dir);
        assert_eq!(store.load("http://a").unwrap(), None);
        store.save("http://a", &credentials("a")).unwrap();
        store.save("http://b", &credentials("b")).unwrap();
        store.save("http://a", &credentials("a2")).unwrap();
        assert_eq!(store.load("http://a").unwrap(), Some(credentials("a2")));
        assert_eq!(store.load("http://b").unwrap(), Some(credentials("b")));
        assert!(store.delete("http://a").unwrap());
        assert!(!store.delete("http://a").unwrap());
        assert_eq!(store.load("http://b").unwrap(), Some(credentials("b")));
    }

    #[cfg(unix)]
    #[test]
    fn the_file_and_its_folder_are_readable_by_the_user_only() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let (store, path) = file_store(&dir);
        store.save("http://a", &credentials("a")).unwrap();
        assert_eq!(
            fs::metadata(&path).unwrap().permissions().mode() & 0o777,
            0o600
        );
        assert_eq!(
            fs::metadata(path.parent().unwrap())
                .unwrap()
                .permissions()
                .mode()
                & 0o777,
            0o700
        );
    }

    #[test]
    fn deleting_the_last_entry_removes_the_file() {
        let dir = tempfile::tempdir().unwrap();
        let (store, path) = file_store(&dir);
        store.save("http://a", &credentials("a")).unwrap();
        store.delete("http://a").unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn a_damaged_file_is_an_error_not_an_empty_store() {
        let dir = tempfile::tempdir().unwrap();
        let (store, path) = file_store(&dir);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, "{ not json").unwrap();
        assert!(store.load("http://a").is_err());
    }

    #[test]
    fn debug_output_never_shows_a_token() {
        let shown = format!("{:?}", credentials("secret"));
        assert!(!shown.contains("secret"), "{shown}");
    }
}
