//! The machine ID: a random UUID that names this computer to the server, kept across logins (not a secret).

use std::fs;
use std::io;

use anyhow::Context;
use uuid::Uuid;

use super::{DataDir, write_atomic};

const FILE: &str = "machine-id";

/// Reads `<data>/machine-id`, or creates it on first use (or when it was damaged).
pub fn machine_id(data: &DataDir) -> anyhow::Result<String> {
    let path = data.path().join(FILE);
    match fs::read_to_string(&path) {
        Ok(text) => {
            if let Ok(id) = Uuid::parse_str(text.trim()) {
                return Ok(id.to_string());
            }
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => {}
        Err(e) => return Err(e).with_context(|| format!("cannot read {}", path.display())),
    }
    data.ensure()?;
    let id = Uuid::new_v4().to_string();
    write_atomic(&path, id.as_bytes(), 0o644)
        .with_context(|| format!("cannot write {}", path.display()))?;
    Ok(id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_machine_id_is_created_once_and_then_kept() {
        let dir = tempfile::tempdir().unwrap();
        let data = DataDir::at(&dir.path().join("data"));
        let first = machine_id(&data).unwrap();
        assert!(Uuid::parse_str(&first).is_ok());
        assert_eq!(machine_id(&data).unwrap(), first);
    }

    #[test]
    fn a_damaged_machine_id_is_replaced() {
        let dir = tempfile::tempdir().unwrap();
        let data = DataDir::at(dir.path());
        fs::write(dir.path().join(FILE), "garbage").unwrap();
        let id = machine_id(&data).unwrap();
        assert!(Uuid::parse_str(&id).is_ok());
        assert_eq!(fs::read_to_string(dir.path().join(FILE)).unwrap(), id);
    }
}
