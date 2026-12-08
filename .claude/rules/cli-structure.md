---
paths:
  - "cli/**"
  - "contracts/**"
---

# CLI / daemon structure (Rust workspace)

## Layout

```
cli/
  Cargo.toml              workspace: members = ["crates/*"], edition 2024, versions in [workspace.dependencies]
  Cargo.lock              committed
  rust-toolchain.toml
  crates/
    orchestragent/        the binary `orchestragent`
      src/main.rs         argument parsing (clap) and dispatch only
      src/commands/       one file per subcommand: login, doctor, start, status, providers, sandbox
      src/daemon/         run loop: register, heartbeat, claim, run, report, cancel, shutdown
      src/client/         HTTP client of the daemon API (reqwest), retries for idempotent calls only
      src/config/         config file, data folder, keyring / token file
      src/workdir/        work folders, attachments in, outputs/ out, skill and instruction files
      src/providers.rs    the registry: the one place that lists the built-in providers
      tests/              end-to-end tests of the binary against a fake server (wiremock) and oa-fake-cli
    oa-protocol/          serde types of the daemon API; no I/O, no HTTP client
    oa-provider/          AgentProvider trait, Capabilities, RunRequest, AgentEvent, OutputParser, SandboxNeeds
    oa-provider-claude/   one crate per agent CLI: arguments, output parser, skill folder, credential files
    oa-provider-codex/
    oa-provider-pi/
    oa-provider-mock/     for tests and E2E: markers [mock:fail], [mock:hang], [mock:attach]
    oa-provider-manifest/ providers described by a TOML file in the user's config folder
    oa-sandbox/           SandboxDriver trait, SandboxPolicy, drivers in src/drivers/ (bwrap, seatbelt, none)
    oa-fake-cli/          test-only binary that pretends to be claude, codex or pi (replays fixtures, scenarios)
```

## Dependency rules

| Crate | May depend on (workspace crates) |
| --- | --- |
| `oa-protocol` | none |
| `oa-provider` | none |
| `oa-sandbox` | none |
| `oa-provider-<id>`, `oa-provider-manifest` | `oa-provider` only |
| `oa-fake-cli` | none |
| `orchestragent` | all of the above except `oa-fake-cli` (dev-dependency only) |

- Providers never depend on each other, on `oa-protocol`, `oa-sandbox` or the binary. The binary translates between
  wire types (`oa-protocol`), provider types (`oa-provider`) and sandbox types (`oa-sandbox`).
- **Adding an agent CLI** = a new `oa-provider-<id>` crate + one line in `src/providers.rs` (or a TOML manifest, no
  rebuild). No change to the server, the frontend or the other crates.
- Everything that runs an agent goes through `oa-sandbox`; no crate spawns an agent CLI directly. Code specific to
  an operating system (`#[cfg(target_os = ...)]`) stays in `oa-sandbox` and in the binary's process handling.
- Wire types in `oa-protocol` follow `contracts/`; their tests read `contracts/fixtures/`.

## Files and tests

- Crate names `oa-<thing>`, modules `snake_case`. Errors: `thiserror` in library crates, `anyhow` only in the binary.
- Unit tests in a `#[cfg(test)] mod tests` at the bottom of the file; integration tests in `crates/<crate>/tests/`.
- Real CLI recordings: `crates/oa-provider-<id>/tests/fixtures/<cli-version>/<scenario>.jsonl`, cleaned of paths
  and account details. `oa-fake-cli` reads them; tests never call a real agent CLI.
- Tests with a real CLI run only with `ORCHESTRAGENT_RUN_REAL_<PROVIDER>=1` and only after asking the user (they
  cost money). Sandbox tests run for real where the driver exists and skip with a stated reason elsewhere.
- Tests that start processes must not be able to hang: wrap them in a timeout, and make every fake child exit on
  its own.
