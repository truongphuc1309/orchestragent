# Tasks

The daemon API grows (group 2): ask the human to review it before merge. Authentication does not change.

## 1. Business documents

- [x] 1.1 Update `docs/PRD.md` (sections 6 and 14): the program can list a person's workspaces and show one; everything else
  about workspaces is done in the web app; actions of the web app get commands area by area, each area's scope decided when
  it is built. Verify by reading that it holds no technical detail and does not contradict `specs/workspaces/spec.md`.

## 2. Daemon API (review)

- [x] 2.1 Add the two endpoints and their schemas to `contracts/daemon-api.yaml` (design D1), and the fixtures
  `contracts/fixtures/workspace/workspaces.json`, `workspace-overview.json` and `problem-workspace-not-found.json`; update the
  endpoint table and the `/api/daemon/me` line of `docs/TECHNICAL-DESIGN.md` section 7. Verify that each fixture matches its
  schema through tasks 2.2 and 2.3.
- [x] 2.2 Add `DaemonWorkspaceController` and its response records; verify with `ContractFixturesTest` (extended to the new
  folder), `LayerRulesTest`, and a new `DaemonWorkspaceIT`: own workspaces only and last opened first; overview equal to the
  web's; outsider and unknown ID give the same 404; a removed member gets 404 at once; a cookie without a token gets 401; a
  machine's token on `PATCH /api/workspaces/{id}` gets 401 and the name stays; viewing does not change the landing order.
- [x] 2.3 Add the wire types to `oa_protocol` (`workspace.rs`, the code `workspace.not_found`); verify with the fixture tests
  of `crates/oa_protocol/tests/fixtures.rs`.

## 3. CLI

- [x] 3.1 Move the signed-in call with its retry from `whoami` to `commands/signed_in.rs` (design D3); verify that
  `tests/whoami.rs` passes unchanged.
- [x] 3.2 Add `workspace list` with `--json` (`commands/workspace/list.rs`, client call, text table without control and format
  characters); verify binary tests against wiremock: order kept, no workspace (text and `[]`), not signed in, 503 three times
  keeps the credentials, JSON alone on standard output, a name with a right-to-left override character.
- [x] 3.3 Add `workspace view <KEY>` with `--json` (`commands/workspace/view.rs`); verify binary tests: key in lower case,
  unknown key, 404 of the overview giving the same message, empty standard output on failure, missing key exits with 2, and a
  test that `workspace --help` lists only `list` and `view` and points to the web app for changes.
- [x] 3.4 Update `README.md` (CLI commands), `docs/TECHNICAL-DESIGN.md` section 6 and the folder list of
  `.claude/rules/cli-structure.md`; verify that the commands in the README run as written against a real
  server (the one of the E2E suite, so that no test data lands in the dev database).

## 4. Whole system

- [x] 4.1 Extend `e2e/tests/computer-login.spec.ts`: after `login`, the real binary lists and views a workspace created in the
  browser, with `--json`; verify that the E2E suite passes.
- [x] 4.2 Break the rules one at a time, see the right test fail, restore: overview without the membership check, list of all
  workspaces, a different message for an unknown key, messages on standard output with `--json`, names printed unfiltered.
  Verify by listing each edit and the test that failed in the closing message.
- [x] 4.3 Run `./mvnw verify`, `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings` and
  `cargo test --workspace`; verify that all pass.
- [x] 4.4 Record the decisions and the state in `CLAUDE.md` and `PLAN.md` (Steps 3 and 8); verify that neither still says that
  the CLI has only `login`, `logout` and `whoami`.

## 5. Members (added on 2026-12-19 at the human's request; daemon API: review)

- [x] 5.1 Add `GET /api/daemon/workspaces/{id}/members` to the contract with the fixture `workspace-members.json`, to
  `DaemonWorkspaceController` and to `oa_protocol`; verify with the fixture tests of both sides and `DaemonWorkspaceIT`: the
  same members in the same order as on the web, a plain member may list them, outsider and removed member get the same 404,
  401 without a machine's token.
- [x] 5.2 Add `workspace members <KEY>` with `--json`; verify binary tests: table, JSON, key in lower case, unknown key and
  404 in the same words, names made safe for the terminal, `workspace --help` lists the three commands.
- [x] 5.3 Extend the E2E story and the documents (PRD 6, TECHNICAL-DESIGN 6 and 7, README, `cli-structure.md`, PLAN.md,
  CLAUDE.md); verify that the E2E suite passes and no document still says that members cannot be listed.
- [x] 5.4 Break the rules (members without the membership check, order changed, names unfiltered, own message for a 404), see
  the right test fail, restore; then run every suite of 4.3 again; verify that all pass.
