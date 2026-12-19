//! The data folder, `config.json` (the server address, never a token), the machine ID and the credentials.

pub mod credentials;
pub mod machine;

use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use anyhow::{Context, bail};
use serde::{Deserialize, Serialize};

/// `~/.local/share/orchestragent` (Linux), `~/Library/Application Support/orchestragent` (macOS), or
/// `ORCHESTRAGENT_HOME`.
#[derive(Clone, Debug)]
pub struct DataDir(PathBuf);

impl DataDir {
    pub fn resolve() -> anyhow::Result<Self> {
        if let Some(home) = std::env::var_os("ORCHESTRAGENT_HOME").filter(|v| !v.is_empty()) {
            return Ok(Self(PathBuf::from(home)));
        }
        let base =
            dirs::data_dir().context("no data folder on this system: set ORCHESTRAGENT_HOME")?;
        Ok(Self(base.join("orchestragent")))
    }

    #[cfg(test)]
    pub fn at(path: &Path) -> Self {
        Self(path.to_path_buf())
    }

    pub fn path(&self) -> &Path {
        &self.0
    }

    /// Creates the folder, readable by the user only.
    pub fn ensure(&self) -> io::Result<()> {
        fs::create_dir_all(&self.0)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(&self.0, fs::Permissions::from_mode(0o700))?;
        }
        Ok(())
    }

    fn config_path(&self) -> PathBuf {
        self.0.join("config.json")
    }
}

/// `<data>/config.json`. Holds no secret.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Config {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub server: Option<String>,
}

impl Config {
    pub fn load(data: &DataDir) -> anyhow::Result<Self> {
        let path = data.config_path();
        match fs::read_to_string(&path) {
            Ok(text) => serde_json::from_str(&text)
                .with_context(|| format!("cannot read {}", path.display())),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(e).with_context(|| format!("cannot read {}", path.display())),
        }
    }

    pub fn save(&self, data: &DataDir) -> anyhow::Result<()> {
        data.ensure()?;
        let text = serde_json::to_string_pretty(self)?;
        write_atomic(&data.config_path(), text.as_bytes(), 0o644)
            .with_context(|| format!("cannot write {}", data.config_path().display()))
    }
}

/// The server to talk to: `--server` (or `ORCHESTRAGENT_SERVER`), else the one `login` saved.
pub fn server(data: &DataDir, flag: Option<&str>) -> anyhow::Result<String> {
    if let Some(raw) = flag {
        return normalize_server(raw);
    }
    match Config::load(data)?.server {
        Some(saved) => normalize_server(&saved),
        None => bail!("no server set: run orchestragent login --server <address>"),
    }
}

/// `http(s)://host[:port][/path]` without a trailing slash, query or fragment.
pub fn normalize_server(raw: &str) -> anyhow::Result<String> {
    let url =
        reqwest::Url::parse(raw.trim()).with_context(|| format!("not a server address: {raw}"))?;
    if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
        bail!("the server address must start with http:// or https://: {raw}");
    }
    if url.query().is_some()
        || url.fragment().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        bail!("the server address must not hold a query, a fragment or a user name: {raw}");
    }
    Ok(url.as_str().trim_end_matches('/').to_string())
}

/// Writes a whole file or nothing: a temporary file in the same folder, flushed, then renamed over the target.
/// `mode` applies from the first byte on Unix, so a secret is never readable by others, even for a moment.
pub fn write_atomic(path: &Path, bytes: &[u8], mode: u32) -> io::Result<()> {
    let dir = path.parent().unwrap_or_else(|| Path::new("."));
    let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("file");
    let temp = dir.join(format!(".{name}.{}.tmp", std::process::id()));
    let mut options = OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(mode);
    }
    #[cfg(not(unix))]
    let _ = mode;
    let result = (|| {
        let mut file = options.open(&temp)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            file.set_permissions(fs::Permissions::from_mode(mode))?;
        }
        file.write_all(bytes)?;
        file.sync_all()?;
        fs::rename(&temp, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_server_address_is_kept_without_its_trailing_slash() {
        assert_eq!(
            normalize_server("http://localhost:8080/").unwrap(),
            "http://localhost:8080"
        );
        assert_eq!(
            normalize_server(" https://app.example.com ").unwrap(),
            "https://app.example.com"
        );
        assert_eq!(
            normalize_server("https://example.com/oa/").unwrap(),
            "https://example.com/oa"
        );
    }

    #[test]
    fn other_addresses_are_refused() {
        for bad in [
            "localhost:8080",
            "ftp://example.com",
            "file:///etc/passwd",
            "https://a@example.com",
            "https://example.com/?x=1",
            "not a url",
        ] {
            assert!(normalize_server(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn the_server_comes_from_the_flag_then_from_the_saved_config() {
        let dir = tempfile::tempdir().unwrap();
        let data = DataDir::at(dir.path());
        assert!(
            server(&data, None)
                .unwrap_err()
                .to_string()
                .contains("orchestragent login --server")
        );
        Config {
            server: Some("http://saved:8080/".into()),
        }
        .save(&data)
        .unwrap();
        assert_eq!(server(&data, None).unwrap(), "http://saved:8080");
        assert_eq!(
            server(&data, Some("http://flag:1")).unwrap(),
            "http://flag:1"
        );
    }

    #[cfg(unix)]
    #[test]
    fn an_atomic_write_has_the_requested_mode_and_leaves_no_temporary_file() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("secret.json");
        write_atomic(&path, b"one", 0o600).unwrap();
        write_atomic(&path, b"two", 0o600).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "two");
        assert_eq!(
            fs::metadata(&path).unwrap().permissions().mode() & 0o777,
            0o600
        );
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
    }
}
