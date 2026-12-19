# Project structure (v2, branch `rebuild`)

Where every kind of file goes. These rules replace the v1 sections "Repository layout" and "Clean Architecture
layers" of `AGENTS.md`. Area rules load with the files they cover: `backend-structure.md` (`backend/**`),
`cli-structure.md` (`cli/**`), `frontend-structure.md` (`frontend/**`, `e2e/**`).

## Top level

```
.claude/rules/        rules for agents (this folder); committed
.github/workflows/    CI (build and test the three parts, sandbox tests on Linux and macOS, daemon binaries)
backend/              Spring Boot server: ONE Maven module (pom.xml, mvnw, .mvn/)
cli/                  Rust workspace: daemon / CLI binary `orchestragent` and its crates
frontend/             React + Vite + TypeScript SPA (npm, package-lock.json)
contracts/            daemon API contract (daemon-api.yaml) and JSON fixtures read by Java AND Rust tests
e2e/                  Playwright end-to-end tests (own package.json, npm), mock provider only
docs/                 PRD.md, TECHNICAL-DESIGN.md, UI-SPEC.md, providers.md, providers-findings.md, brand/
AGENTS.md, CLAUDE.md  agent instructions (CLAUDE.md imports AGENTS.md)
README.md             user-facing description, how to run
docker-compose.yml    Postgres, Mailpit, RustFS for development
.env.example          every environment variable, empty or placeholder values
.gitignore
```

`PLAN.md` lives at the root on disk only (gitignored). Build files (`pom.xml`, `Cargo.toml`, `package.json`,
`docker-compose.yml`, CI workflows) arrive in milestone M0.

## Rules

1. **No new top-level folder, backend layer or business area, Rust crate or Maven module without asking the
   human.** A new frontend feature folder is fine when it maps to an area of the PRD; say so in the closing message.
2. **One home per concern.** Business rules live in the backend domain; the frontend repeats a rule only for
   instant feedback (and says which backend class is the truth); everything specific to one agent CLI lives in its
   provider crate, never in the server or the frontend.
3. **The daemon API has one contract.** Wire shapes are described in `contracts/` and implemented twice:
   `backend/.../presentation/daemon/` (Java) and `cli/crates/oa_protocol` (Rust). A change touches all three
   in the same step, plus a fixture in `contracts/fixtures/`, and needs human review.
4. **Tests sit with what they test**, by each area's convention (backend: mirrored package under `src/test/java`;
   Rust: `#[cfg(test)]` in the file and `crates/<crate>/tests/`; frontend: `frontend/__tests__/`, a tree that mirrors `src/`).
   Cross-part flows go in `e2e/`. Fixtures recorded from real agent CLIs go in the provider crate
   (`cli/crates/oa_provider_<id>/tests/fixtures/<cli-version>/`), cleaned of paths and account details.
5. **Generated output is never committed:** `backend/target/`, `cli/target/`, `frontend/dist/`, `node_modules/`,
   `coverage/`, `e2e/test-results/`, `playwright-report/`. Lock files (`Cargo.lock`, `package-lock.json`) and the
   Maven wrapper are committed.
6. **`.gitkeep` files** only hold empty folders of the skeleton. Delete a folder's `.gitkeep` when its first real file
   lands; never add one to a folder that has files.
7. **Documents:** business rules in `docs/PRD.md` (no technical detail), technical decisions in
   `docs/TECHNICAL-DESIGN.md`, UI in `docs/UI-SPEC.md`, how to add an agent CLI in `docs/providers.md`, results of
   the real-CLI spike in `docs/providers-findings.md`, logo files in `docs/brand/`. Working state and decisions the
   code does not explain go in `CLAUDE.md`.
8. **Names follow the PRD glossary.** User-facing text says *machine* (decided by the human on 2026-12-17; the
   first v2 drafts said *computer*) and *run*; the server, the daemon API and the database keep the technical names
   *machine*, *runtime* and *task*. The frontend feature folders are `computer` (name kept from before the change of
   word, not renamed yet) and `run`. Code, comments, file names and identifiers are English.

9. **Configuration** comes from environment variables only; add each new one to `.env.example` in the same step.
   No secrets, real keys or personal data in any committed file, fixture included.
10. **Every interface name starts with `I`** followed by a capital letter (decided by the human, 2026-12-14), in Java
   (`IUserRepository`, `ICurrentUser`, sealed interfaces and Spring Data repositories included) and in TypeScript
   (`IEventSourceLike`). Classes, records, enums, annotations, TypeScript `type` aliases and Rust traits do not take
   the prefix; an implementation keeps a plain name (`UserRepository implements IUserRepository`). Checked by
   `LayerRulesTest` (Java main code) and ESLint (frontend).
