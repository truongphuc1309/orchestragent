# Tasks

Prerequisites outside this change: PLAN.md Step 0 (Maven, Cargo and npm skeletons, docker-compose) and the parts of
Step 1 that are not sign-in (ProblemDetail advice, the two filter chains, Flyway per schema, frontend foundation).
This change replaces the sign-in part of Step 1, the API-token part of Step 2 and `orchestragent login` of Step 8.
Authentication, computer credentials and the daemon API need human review before merge.

## 1. Documents and design

- [x] 1.1 Rewrite `docs/PRD.md` section 5 (Google only, allowed domains, sessions that last while used for 7 days,
  sign-out, no hand-made tokens), section 14 (connect with `orchestragent login`, `logout`, `whoami`, connected
  computers and disconnect) and section 20 (limits); verify by reading that no "6-digit code" or "personal access
  token" text remains and that no technical detail (JWT, Redis) entered the PRD.
- [x] 1.2 Update `docs/TECHNICAL-DESIGN.md` sections 2, 6, 7, 8 and 9 from `design.md` (D1 to D11); verify the
  stack lists Redis, the daemon API section lists the device and token endpoints and a Bearer access token, and the
  `identity` schema lists `users` and `machines` with no `login_codes` or `api_tokens`.
- [x] 1.3 Update `docs/UI-SPEC.md` sections 4, 6.1, 6.11 and settings (Sign in with Google, `/device` approval
  page, connected computers on the Computers page, API tokens page removed); ask the human to add these screens to
  canvas pages 5 and 6; verify by reading the canvas pages before tasks 5.1 and 6.1 start.
- [x] 1.4 Update `PLAN.md` (Steps 0, 1, 2, 8 and section 2) and `.env.example` (`GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET`, `AUTH_OIDC_ISSUER_URI`, `AUTH_ALLOWED_DOMAINS`, `APP_BASE_URL`, `JWT_SECRET`,
  `REDIS_URL`, empty values); verify `grep DEV_LOGIN_CODE` finds nothing outside v1 history.
- [x] 1.5 After asking the human, remove `token` from the feature list in `.claude/rules/frontend-structure.md`
  and delete `frontend/src/features/token/`; verify the folder is gone and the rule lists connected computers
  under `computer`.

## 2. Infrastructure

- [x] 2.1 Add Redis without persistence and the mock OIDC server to `docker-compose.yml`; verify
  `docker compose up -d` starts both and `redis-cli CONFIG GET appendonly` answers `no`.
- [x] 2.2 Add Testcontainers configurations for Redis and the mock OIDC server in `support/`, plus Spring Data
  Redis; verify an `*IT` test can write a key with a TTL and fetch the fake issuer's discovery document.

## 3. Backend: tokens and revocation

- [x] 3.1 Domain: `TokenClaims` (sub, aud, typ, jti, fid, mid, exp), lifetimes, the `IRevocationStore` port
  (blacklist `jti`, revoke family, rotation marker); verify unit tests for lifetimes, `aud`/`typ` mismatches and
  TTL = time left.
- [x] 3.2 `TokenService`: sign and verify with `JWT_SECRET` (start refused without it), 30 s leeway; Redis adapter of
  `IRevocationStore` with one round trip per check; verify unit tests with an in-memory fake and an `*IT` test on Redis.
- [ ] 3.3 Filter chains: browser API reads `oa_access` (`aud=web`) with CSRF on writes, daemon API reads Bearer
  (`aud=machine`); 401 `auth.token_expired` vs `auth.unauthenticated`; 503 `auth.unavailable` when Redis is down;
  SSE streams closed at access expiry; verify `*IT` tests for each, including one that stops the Redis container.
- [x] 3.4 Refresh with rotation (design D5): `SET NX` ownership, 10 s allowance (409), replay revoking the family,
  domain re-check; verify `*IT` tests for a normal refresh, two parallel refreshes, a replay after 10 s, and a user
  whose domain became disallowed.
- [x] 3.5 Log hygiene: verify a test that captures logs during sign-in, refresh and logout finds no token, and that
  Postgres and Redis hold no token, only `jti`, `fid` and hashes.
- [x] 3.6 Break-the-rule checks: accept an access token as refresh, accept `aud=machine` on the browser API, skip
  the blacklist check, fail open when Redis is down, allow two rotations of one token, skip replay detection; verify
  each makes the right test fail, then restore.

## 4. Backend: Google sign-in and web sessions

- [x] 4.1 Write migration `identity/V1` with `users` (`google_subject` unique, email not unique) and `machines`
  (design D3); verify Flyway runs it in an `*IT` test and the schema isolation test passes.
- [x] 4.2 Domain: `GoogleIdentity` (subject, email, verified, name), `AllowedDomains`, `ReturnPath` (same-origin
  only); verify unit tests cover unverified email, domain match ignoring case, empty list, and `//evil.com`,
  `https://evil.com`, `/\\evil` rejected.
- [x] 4.3 Configure `oauth2Login()` with the cookie `AuthorizationRequestRepository` and the success and failure
  handlers (design D1) issuing `oa_access` and `oa_refresh`; verify `*IT` tests against the fake issuer: a first
  sign-in gets both cookies with the right flags and paths and is redirected to `returnTo`; cancelled consent,
  unverified email and a refused domain each redirect to `/sign-in?error=...` with no rows created; no
  `JSESSIONID` is ever set; no mail is sent.
- [x] 4.4 Account creation and update on sign-in (subject is the key, email and name refreshed); verify tests for
  first sign-in, email changed on Google's side, and two Google accounts with the same email getting two accounts.
- [x] 4.5 `POST /api/auth/logout` blacklists both tokens and clears the cookies, computers untouched; verify an `*IT`
  test that a copy of the cookies taken before sign-out is refused and a computer token still works.
- [x] 4.6 Break-the-rule checks: accept unverified email, ignore allowed domains, follow a foreign `returnTo`, key
  accounts by email, sign-out without blacklisting; verify each makes the right test fail, then restore.

## 5. Backend: device flow, machines and the daemon contract (needs human review)

- [x] 5.1 Describe `POST /api/auth/device`, `/api/auth/device/token`, `/api/auth/token/refresh`,
  `/api/auth/token/revoke`, the Bearer access token and their errors in `contracts/` with JSON fixtures; verify the
  fixtures parse in a Java test and (in 7.1) in a Rust test.
- [x] 5.2 Domain: `DeviceRequest` (pending, approved, denied; 10 min; poll interval) and `ConnectionCode` (alphabet,
  normalisation); verify unit tests for each transition, `wdjbmjht` matching `WDJB-MJHT`, approving an expired
  request refused.
- [x] 5.3 Redis adapter for device requests with Lua scripts for approve/deny and the single-use exchange (design D7);
  verify `*IT` tests for pending, slow_down, expired, denied, a double approve, and a single successful exchange.
- [x] 5.4 Browser endpoints `GET /api/auth/device/{userCode}`, `approve`, `deny`; wrong connection codes limited
  per account; verify `*IT` tests that approval needs a session, that opening the details approves nothing, and that
  the limit refuses even a correct code once reached.
- [x] 5.5 Exchange creates or replaces the `machines` row and revokes the old family; `previousRefreshToken` revoked
  (same `sub` only); computer refresh requires the row and updates `last_seen_at`; verify `*IT` tests for a first
  login, a second login on the same machine, a login without the old tokens, and a refresh after the row is gone.
- [x] 5.6 `POST /api/auth/token/revoke`, `GET` and `DELETE /api/me/machines` (own rows only, 404 otherwise),
  `GET /api/daemon/me` for `whoami`; verify `*IT` tests that logout and disconnect stop both tokens at once and
  remove the row, and that a browser token is refused on `/api/daemon` and a computer token on `/api/me`.
- [x] 5.7 Rate limits in Redis (design D9) with a low-limit test context; verify a test for each rule.
- [x] 5.8 Break-the-rule checks: approve on opening the details, exchange twice, keep the old family after re-login,
  let a computer refresh without its `machines` row, let a person disconnect another account's computer; verify each
  makes the right test fail, then restore.

## 6. Frontend

- [x] 6.1 Read canvas page 6 and build `SignInPage` (Google button linking to
  `/oauth2/authorization/google?returnTo=`, messages for each `?error=` value) and the route guard; verify component
  tests for each error value and the guard keeping the requested path.
- [x] 6.2 `shared/api` refresh handling (design D10): one shared refresh on `auth.token_expired`, retry once, 409
  retry, redirect on a failed refresh, 503 kept as a retryable error, SSE reconnect; verify unit tests for parallel
  401s causing one refresh, each error path, and the SSE reconnect.
- [x] 6.3 Sign-out in the account menu; verify a component test of the call and the redirect to `/sign-in`.
- [x] 6.4 Read canvas page 6 and build `DeviceApprovalPage` at `/device` (code input when absent, computer details,
  warning, Approve / Deny, done, denied and expired states), every response parsed with zod; verify component tests
  for each state and that opening the page sends no approve request.
- [x] 6.5 Read canvas page 5 and build the connected-computers list on the Computers page (disconnect with
  confirmation) and the guide without tokens; verify component tests, lint and the `designTokens` guard test.
- [x] 6.6 Vite proxy for `/oauth2` and `/login/oauth2`; verify by hand against the mock OIDC server that cookies land
  on the Vite origin, a deep link survives sign-in, an idle tab works after 20 minutes, in light and dark theme.
- [x] 6.7 Break-the-rule checks: auto-approve on load, one refresh per failed request, sign out on 503, follow a
  foreign `returnTo`; verify each makes the right test fail, then restore.

## 7. CLI

- [x] 7.1 `oa_protocol` types for the device and token endpoints and their errors; verify a Rust test reads the
  `contracts/` fixtures.
- [ ] 7.2 Credential store (keyring, 0600 file fallback, atomic write, per server URL) and the machine ID file; verify
  unit tests for both backends and the file mode.
- [x] 7.3 `commands/auth/login.rs` (design D8) including `previousRefreshToken`; verify tests against a wiremock fake
  server for success, denied, expired, slow_down and a dropped connection.
- [ ] 7.4 Automatic refresh in the client (mutex, 60 s margin, retry after `auth.token_expired`, 409 reload, 401
  signs out, 503 backoff) and the daemon's signed-out stop; verify tests of the binary against the fake server for
  each path.
- [x] 7.5 `commands/auth/logout.rs` and `commands/me/whoami.rs`; verify tests for logout online and offline, whoami signed in,
  not signed in and revoked.
- [ ] 7.6 `sandbox check` attempts to read `credentials.json` and the keyring from inside the sandbox; verify the
  check fails when the sandbox policy is loosened to allow either.
- [ ] 7.7 Verify by hand on Linux: `login` with a browser and with `DISPLAY` unset, `whoami`, the daemon running past
  two access-token lifetimes, a second `login` replacing the first, disconnect on the Computers page signing the
  daemon out, `logout`.

## 8. End to end

- [ ] 8.1 E2E with Redis and the mock OIDC server: sign-in, sign-out and sign-in again, `orchestragent login`
  approved in the browser, mock daemon picks a task, disconnect stops it; verify `npm -C e2e test` passes.
- [x] 8.2 Update `README.md` (creating the Google OAuth client, redirect URI, environment variables, Redis, the fake
  OIDC server for development, `login`/`logout`/`whoami`); verify the documented steps by following them once with
  the mock server.
