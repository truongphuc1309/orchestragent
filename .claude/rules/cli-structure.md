---
paths:
  - "cli/**"
  - "contracts/**"
---

# CLI / daemon structure (Rust workspace)

## Layout

This is the target layout. Today only `orchestragent` and `oa_protocol` exist: the human had the empty crates removed on
2026-12-15. Create each of the others with its first real code, never as an empty placeholder.

```
cli/
  Cargo.toml              workspace: members = ["crates/*"], edition 2024, versions in [workspace.dependencies]
  Cargo.lock              committed
  rust-toolchain.toml
  crates/
    orchestragent/        the binary `orchestragent`
      src/main.rs         argument parsing (clap) and dispatch only
      src/commands/       one folder per area, one file per subcommand: auth/ (login, logout), me/ (whoami), workspace/
                          (list, view, members: read only), project/, status/ (issue statuses; both also change things); later
                          doctor, start, daemon/ (status), providers, sandbox. Shared: signed_in.rs (stored sign-in, GET with
                          retries, changes sent once), output.rs (--json, tables, names made safe for a terminal)
      src/daemon/         run loop: register, heartbeat, claim, run, report, cancel, shutdown
      src/client/         HTTP client of the daemon API (reqwest), retries for idempotent calls only
      src/config/         config file, data folder, keyring / token file
      src/workdir/        work folders, attachments in, outputs/ out, skill and instruction files
      src/providers.rs    the registry: the one place that lists the built-in providers
      tests/              end-to-end tests of the binary against a fake server (wiremock) and oa_fake_cli
    oa_protocol/          serde types of the daemon API; no I/O, no HTTP client
    oa_provider/          AgentProvider trait, Capabilities, RunRequest, AgentEvent, OutputParser, SandboxNeeds
    oa_provider_claude/   one crate per agent CLI: arguments, output parser, skill folder, credential files
    oa_provider_codex/
    oa_provider_pi/
    oa_provider_mock/     for tests and E2E: markers [mock:fail], [mock:hang], [mock:attach]
    oa_provider_manifest/ providers described by a TOML file in the user's config folder
    oa_sandbox/           SandboxDriver trait, SandboxPolicy, drivers in src/drivers/ (bwrap, seatbelt, none)
    oa_fake_cli/          test-only binary that pretends to be claude, codex or pi (replays fixtures, scenarios)
```

## Dependency rules

| Crate | May depend on (workspace crates) |
| --- | --- |
| `oa_protocol` | none |
| `oa_provider` | none |
| `oa_sandbox` | none |
| `oa_provider_<id>`, `oa_provider_manifest` | `oa_provider` only |
| `oa_fake_cli` | none |
| `orchestragent` | all of the above except `oa_fake_cli` (dev-dependency only) |

- Providers never depend on each other, on `oa_protocol`, `oa_sandbox` or the binary. The binary translates between
  wire types (`oa_protocol`), provider types (`oa_provider`) and sandbox types (`oa_sandbox`).
- **Adding an agent CLI** = a new `oa_provider_<id>` crate + one line in `src/providers.rs` (or a TOML manifest, no
  rebuild). No change to the server, the frontend or the other crates.
- Everything that runs an agent goes through `oa_sandbox`; no crate spawns an agent CLI directly. Code specific to
  an operating system (`#[cfg(target_os = ...)]`) stays in `oa_sandbox` and in the binary's process handling.
- Wire types in `oa_protocol` follow `contracts/`; their tests read `contracts/fixtures/`.

## Files and tests

- Crate names `oa_<thing>`, modules `snake_case`. Errors: `thiserror` in library crates, `anyhow` only in the binary.
- Unit tests in a `#[cfg(test)] mod tests` at the bottom of the file; integration tests in `crates/<crate>/tests/`.
- Real CLI recordings: `crates/oa_provider_<id>/tests/fixtures/<cli-version>/<scenario>.jsonl`, cleaned of paths
  and account details. `oa_fake_cli` reads them; tests never call a real agent CLI.
- Tests with a real CLI run only with `ORCHESTRAGENT_RUN_REAL_<PROVIDER>=1` and only after asking the user (they
  cost money). Sandbox tests run for real where the driver exists and skip with a stated reason elsewhere.
- Tests that start processes must not be able to hang: wrap them in a timeout, and make every fake child exit on
  its own.
