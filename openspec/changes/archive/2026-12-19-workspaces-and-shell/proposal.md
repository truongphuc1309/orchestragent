# Proposal

## Why

People can sign in and edit their profile, but there is no workspace yet: every later area (projects, statuses,
issues, agents, the daemon API) lives under a workspace and checks membership, so nothing else can be built first
(`PLAN.md` Step 3). The pages that exist (`/profile`, `/computers`) each draw a temporary header because the app
has no shell. The design canvas now covers this area (pages "7 Settings", "10 Onboarding" and "11 App shell and
members", updated 2026-12-17), and the business rules were written into `docs/PRD.md` section 6 the same day.

## What Changes

- Anyone signed in can create a workspace with a name and a **key** of 2 to 10 letters. The key is the workspace's
  address (`/w/acme`), unique and fixed; it is not an issue prefix (issue IDs stay per project). The creator is its
  owner.
- First sign-in without a workspace leads to an onboarding page: join pending invitations (several at once), or create
  a workspace and then invite people (a step that can be skipped). "Signed in as ... / Sign out" is always shown.
- Owners and admins edit the workspace name and picture on **Settings > Information**, which also shows an overview and
  details of the workspace.
- **Settings > Members:** list members, change roles and remove members by the rules of PRD section 3 (owners manage
  anyone, admins manage members only, at least one owner always), invite by email with a role, resend and revoke
  invitations, leave the workspace (not as the last owner). Removals, revocations and leaving ask for confirmation.
- **Invitations by email** with a link to an invitation page; valid 7 days, resend restarts the 7 days, one pending
  invitation per address, 50 invitations per workspace per day. Joining requires a Google account whose email equals
  the invited address; other cases (another account, expired, revoked) have their own page.
- **Workspace access:** every workspace address and request checks membership; outsiders and wrong addresses get
  "not found". After sign-in a person lands on My Issues of the workspace they opened last.
- **App shell:** sidebar (workspace switcher with "Create workspace", navigation, collapse to 56 px, "Connect a
  machine" card), top bar (breadcrumb, Search and "Create issue" shown but disabled until their features exist, theme
  switch, account menu with role and workspace, Profile, Settings, theme, Sign out), drawer below 768 px, loading
  skeletons. Navigation entries whose page does not exist yet are shown disabled.
- The Profile and Computers pages move into the shell: **Settings > Profile** and **Machines**. The user-facing word
  becomes **Machines** (decided 2026-12-17); old addresses `/profile` and `/computers` lead to the new ones.
- First use of email sending (SMTP; Mailpit in development and tests).

## Capabilities

### New Capabilities

- `workspaces`: creating a workspace, its key and address, its name and picture, the Information page, landing on the
  last workspace, and "not found" for outsiders and unknown addresses.
- `workspace-members`: roles and who may change them, removing and leaving, the last-owner rule, invitations (email,
  link, validity, resend, revoke, daily limit, matching the account's email, joining) and the onboarding page.
- `app-shell`: the frame every workspace page shares: sidebar, workspace switcher, top bar, account menu, collapsed
  sidebar, phone drawer, loading state, disabled entries for features not built yet.

### Modified Capabilities

- `computer-connection`: the page that lists, guides and disconnects machines is called **Machines** and lives inside a
  workspace; the requirements that name the "Computers page" change wording and place, not behaviour.
- `user-profile`: the Profile page is also reached from the workspace Settings, and its address moves inside the
  workspace.

`user-sign-in` keeps its invitation requirement unchanged (an invitation is offered to the account whose email
matches); `workspace-members` builds on it.

## Impact

- **Backend:** new area `workspace` (domain, application, presentation, infrastructure, schema `workspace`, migration
  `workspace/V1`); a workspace access service other areas will use; identity gains a read of several users at once
  (names, emails, pictures for the member list); first mail code in `infrastructure/mail` with Spring's mail starter
  (new dependency); the Redis rate limiter is reused for the daily invitation limit; workspace pictures reuse the file
  storage. New environment variables for SMTP and the sender address in `.env.example`.
- **Daemon API and CLI:** not changed. `GET /api/daemon/me` does not return workspaces in this change (see design).
- **Frontend:** `features/workspace`, shell parts in `shared/layouts`, `app/layouts/WorkspaceLayout`, pages for
  onboarding, invitations, Settings (Information, Members, Profile), Machines, workspace not found, a My Issues
  placeholder; `AccountMenu` changes; routes move under `/w/:key`. User-facing "Computers" text becomes "Machines";
  the folder `features/computer` keeps its name.
- **Tests:** Mailpit in Testcontainers and in E2E; E2E story: create a workspace, invite a second person, join, change
  role, leave.
- **Documents:** `docs/TECHNICAL-DESIGN.md` (workspace schema, endpoints, mail), `PLAN.md` Step 3, `README.md`,
  `CLAUDE.md`. PRD and UI-SPEC were already updated on 2026-12-17.
- **Later, not in this change:** deleting a workspace, changing its key, unassigning issues of a member who leaves (P1),
  workspaces in `GET /api/daemon/me`, a page showing another member's profile.
