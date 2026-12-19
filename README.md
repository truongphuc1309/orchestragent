# Orchestragent

A web app where people and AI agents work on the same issues. A person assigns an issue to an agent; a program on
their own computer (`orchestragent`) picks up the work, runs the agent CLI (Claude Code, Codex or Pi) in a sandbox,
streams its progress back and posts the result as a comment.

This branch (`rebuild`) is the v2 rewrite. What exists so far: the build skeletons of the three parts, Google sign-in,
browser sessions, the connection of a computer by approving it in the browser (device flow), the connected-computers
list, and the profile page (name, about text, picture). Business requirements: `docs/PRD.md`; technical design: `docs/TECHNICAL-DESIGN.md`; UI: `docs/UI-SPEC.md`.

| Part | Folder | Stack |
| --- | --- | --- |
| Server | `backend/` | Java 21, Spring Boot 4, Maven (`./mvnw`), PostgreSQL, Redis |
| Web app | `frontend/` | React 19, Vite, TypeScript, npm |
| Computer program | `cli/` | Rust (one binary, `orchestragent`) |
| Daemon API contract | `contracts/` | OpenAPI + JSON fixtures read by the Java and Rust tests |
| End-to-end tests | `e2e/` | Playwright |

## Requirements

JDK 21, Node 22 + npm, Rust (rustup reads `cli/rust-toolchain.toml`), Docker with the compose plugin. On Linux the
Rust build also needs a C toolchain and D-Bus headers (for the keyring): `sudo apt install build-essential
pkg-config libdbus-1-dev`.

## Run it locally

1. Copy `.env.example` to `.env` and fill in at least `DATABASE_PASSWORD`, `STORAGE_ACCESS_KEY`,
   `STORAGE_SECRET_KEY` (any values for development) and `JWT_SECRET` (`openssl rand -base64 48`).
2. Start the services: `docker compose up -d` (Postgres, Redis, the fake Google, Mailpit, RustFS).
3. Start the server with the fake Google:

   ```bash
   cd backend
   set -a; . ../.env; set +a
   APP_BASE_URL=http://localhost:5173 AUTH_OIDC_ISSUER_URI=http://localhost:8090/google \
   GOOGLE_CLIENT_ID=dev-client GOOGLE_CLIENT_SECRET=dev-secret \
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
   ```

4. Start the web app: `cd frontend && npm install && npm run dev`, then open http://localhost:5173.

Vite forwards `/api`, `/oauth2` and `/login/oauth2` to the server (`API_PROXY_TARGET`, default
`http://localhost:8080`), so the browser sees one origin and the session cookies stay on it.

### Signing in with the fake Google

The `mock-oidc` service of docker-compose plays Google at `http://localhost:8090/google`. "Sign in with Google" opens
its form: the user name is the Google account ID (keep it the same to come back to the same account), and the
claims box takes what Google would say about the account, for example:

```json
{ "email": "ada@example.com", "email_verified": true, "name": "Ada Lovelace" }
```

`"email_verified": false` is refused, as it would be with Google. With `AUTH_ALLOWED_DOMAINS=company.com` only
addresses of that domain may sign in.

### Signing in with the real Google

1. In the Google Cloud console, create an OAuth client of type "Web application".
2. Add the authorised redirect URI `<APP_BASE_URL>/login/oauth2/code/google` (in development
   `http://localhost:5173/login/oauth2/code/google`).
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the client, and leave `AUTH_OIDC_ISSUER_URI` empty.

### Environment variables

Every variable is listed with a comment in `.env.example`. The ones of sign-in and file storage:

| Variable | Meaning |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The Google OAuth client (any values with the fake Google). |
| `AUTH_OIDC_ISSUER_URI` | Empty for Google; `http://localhost:8090/google` for the fake one. |
| `AUTH_ALLOWED_DOMAINS` | Comma-separated email domains allowed to sign in; empty = any Google account. |
| `APP_BASE_URL` | Public address of the web app (redirect URI, the link printed by `orchestragent login`). |
| `JWT_SECRET` | At least 32 random bytes; signs access and refresh tokens. The server refuses to start without it. |
| `REDIS_URL` | Redis holding revoked tokens, CLI connection requests and rate limits. |
| `STORAGE_ENDPOINT`, `STORAGE_BUCKET` | Address of the S3 store (RustFS in docker-compose) and the bucket for files. The server creates the bucket when it is missing. |
| `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` | Keys of the store. |
| `SMTP_HOST`, `SMTP_PORT` | Mail server for invitation emails. Development: Mailpit from docker-compose (`localhost`, `1025`, the defaults). |
| `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_STARTTLS` | Login and TLS of a real mail server; empty and `false` for Mailpit. |
| `MAIL_FROM` | Sender of the emails (empty: `Orchestragent <no-reply@localhost>`; set it for a real mail server). |

The store holds profile pictures. Without it the server still starts and people can sign in and edit their name; only
uploading and showing pictures fails (503 `storage.unavailable`, the app shows the person's initials).

Redis runs **without persistence on purpose**: it only holds short-lived data. When Redis is down the server answers
503 (it never lets a token through unchecked) and nobody is signed out; when it comes back everything continues.

### Workspaces and invitations

After the first sign-in the app asks you to create a workspace (a name and a key of 2 to 10 letters: the key is its
address, `/w/acme`, and never changes) and lets you invite people by email. Invitation emails go through SMTP; in
development Mailpit catches every email, so open http://localhost:8025 to read them and follow the link. An invitation
is valid 7 days and is joined by signing in with the Google account of the invited address.

## Connecting a computer

Build the program with `cd cli && cargo build --release` (binary `cli/target/release/orchestragent`), then:

```bash
orchestragent login --server http://localhost:8080   # once; later commands reuse the saved server
orchestragent whoami                                  # account, server, computer, expiry
orchestragent workspace list                          # the workspaces you belong to: key, name, your role
orchestragent workspace view ACME                     # one of them: owners, members, projects, issues, agents, machines
orchestragent workspace members ACME                  # its members: name, email address, role, when they joined

export ORCHESTRAGENT_WORKSPACE=ACME                   # for the commands below, or add --workspace ACME to each
orchestragent project list                            # active projects first, then the archived ones
orchestragent project create --name Website --key WEB --description "The public site"
orchestragent project view WEB
orchestragent project edit WEB --name "Public website"
orchestragent project archive WEB                     # read only until: orchestragent project restore WEB
orchestragent project restore WEB
orchestragent status list                             # the issue statuses, by category
orchestragent status create --name "Code review" --color purple --category in_progress
orchestragent status edit "code review" --color teal
orchestragent status move "code review" up            # one place up inside its category
orchestragent status delete "code review"             # does not ask

orchestragent logout                                  # disconnects this computer and removes its credentials
```

The `workspace` commands only show: workspaces, members and invitations are changed in the web app. Projects and statuses
can be changed by owners and admins of the workspace. Add `--json` to any of these commands to use it from a program or an AI
agent: standard output is then one JSON document, messages go to standard error, and the exit code is 0, 1 (refused or
failed) or 2 (wrong usage, such as no workspace given). The commands act as the person who connected the computer. A change is
sent only once: when the answer gets lost, the command fails and says that the change may have been applied.

`login` asks the server for a connection request, opens `<APP_BASE_URL>/device?code=XXXX-XXXX` in the browser (on a
computer without a display or over SSH it only prints the link: open it on any device), and waits until you press
Approve there. Check that the page shows the same code as the terminal. The credentials go to the system keyring, or
to `credentials.json` (readable by you only) in the data folder when there is no keyring. The data folder is
`~/.local/share/orchestragent` on Linux and `~/Library/Application Support/orchestragent` on macOS
(`ORCHESTRAGENT_HOME` overrides it). The connection renews itself while the computer is used at least once every 7
days. The Machines page of a workspace lists your connected computers and can disconnect any of them; the computer
then says "Not signed in: run orchestragent login".

## Tests

```bash
cd backend && ./mvnw verify          # unit tests (*Test) and integration tests (*IT, need Docker)
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
cd cli && cargo fmt --all --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace
```

End-to-end tests run the real server jar and Vite on their own ports (18080, 15173), their own database
(`orchestragent_e2e`, recreated each run), Redis database 15 and storage bucket (`orchestragent-e2e`), against the fake
Google. With docker-compose running:

```bash
cd e2e && npm install && npx playwright install chromium
set -a; . ../.env; set +a     # E2E needs DATABASE_PASSWORD, STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY
npm test                      # E2E_SKIP_BUILD=1 reuses backend/target/*.jar
```
