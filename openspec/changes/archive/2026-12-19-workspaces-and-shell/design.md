# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behaviour. What shapes the approach:

- The backend has one business area, `identity`. `FlywayMigrations` already runs a `workspace` schema (empty
  location), and the layer rules hold: application classes are plain and created by an `XxxContext`; the layers meet
  only through `domain/<area>/interfaces/`; other areas are reached through their `interfaces/service`.
- Reusable parts exist: `IRateLimiter` (Redis, fixed windows, fails closed), `IFileStorage` and the `Avatar` value
  object (2 MB, real type), `DomainException` with `ErrorKind` mapped to statuses, `ICurrentUser`, the Modulith event
  outbox (`platform.event_publication`), Mailpit in `docker-compose.yml`. Nothing sends mail yet; the Spring mail starter
  is not in `pom.xml`.
- The REST rule of `AGENTS.md`: workspace resources live under `/api/workspaces/{workspaceId}/...`, outsiders get 404.
- Frontend: `/profile` and `/computers` draw their own header; `AccountMenu` is in `features/auth`; `shared/layouts`
  holds only `Logo` and `CardPage`; `features/workspace` is empty. Features import each other only through `index.ts`.
- Look: canvas pages "7 Settings" (Information, Members), "10 Onboarding" and "11 App shell and members"; behaviour:
  `docs/PRD.md` 3 and 6, `docs/UI-SPEC.md` 5, 6.2, 6.14, 6.15 (updated 2026-12-17).

## Goals / Non-Goals

**Goals:**

- One membership check that every later area calls, answering "not found" to outsiders, read on every request.
- One truth table of who may manage whom, written once in the domain and mirrored by hand in the frontend.
- The last-owner rule holds under concurrent requests.
- An invitation is never lost because the mail server was down.

**Non-Goals:**

- Workspaces in `GET /api/daemon/me`, runtimes, live updates (SSE) of member changes: they come with the steps that
  need them (`PLAN.md` Steps 6 and 7). Other members see changes after a refetch (window focus, navigation).
- Deleting a workspace, changing its key, transferring ownership as one action (an owner promotes someone instead).
- Unassigning issues of a removed member (PRD P1).
- A real search or "Create issue" (shown disabled).

## Decisions

### D1. Data: schema `workspace`, three tables (`workspace/V1__workspaces.sql`)

```
workspaces   id UUID PK, key TEXT UNIQUE CHECK (key ~ '^[A-Z]{2,10}$'), name TEXT CHECK (length 1..100),
             avatar_id UUID NULL, avatar_type TEXT NULL (same CHECKs as identity.users), audit columns
members      workspace_id UUID FK -> workspaces ON DELETE CASCADE, user_id UUID (no FK: identity schema),
             role TEXT CHECK (role IN ('owner','admin','member')), joined_at, last_opened_at NULL, audit columns,
             PRIMARY KEY (workspace_id, user_id), INDEX (user_id)
invitations  id UUID PK, workspace_id UUID FK ON DELETE CASCADE, email TEXT (trimmed, lower case, 3..320),
             role TEXT CHECK (role IN ('admin','member')), invited_by UUID, sent_at, expires_at,
             state TEXT CHECK (state IN ('pending','accepted','revoked')), accepted_by UUID NULL, accepted_at NULL,
             audit columns, UNIQUE (workspace_id, email) WHERE state = 'pending'
```

The key is stored in upper case; addresses use lower case and are matched ignoring case. "Expired" is not stored:
`pending` and `expires_at < now`. The partial unique index makes "one pending invitation per address" hold even when
two admins invite at once (the second gets `invitation.already_pending`). The name limit of 100 is my choice (same as a
person's display name); the PRD names none.

*Alternatives:* a slug column (rejected, decided 2026-12-17: the key is the address); an `expired` state set by a job
(rejected: a job that has not run yet would let an old link work).

### D2. Domain types and the truth table

`domain/workspace`: entities `Workspace`, `Member`, `Invitation`; value objects `WorkspaceId`, `WorkspaceKey`
(shape check), `WorkspaceName`, `InvitedEmail` (trim, lower case, simple shape check); enums `Role`, `InvitationState`;
policy `MemberPolicy` (`canChangeRole(actor, target, newRole)`, `canRemove(actor, target)`, `canInvite(actor,
role)`, `canEditWorkspace(actor)`) and `InvitationLimits` (7 days, 50 per 24 hours). The frontend copy is
`features/workspace/permissions.ts` with the same hand-written table in its test and a comment naming `MemberPolicy` as
the truth (rule 2 of `project-structure.md`). The key suggestion is only a typing help, so it lives in the frontend alone
(`features/workspace/key.ts`, after the canvas: one word, its first 4 letters; several words, their initials, up to 4;
accents dropped). `AvatarFile` moves from identity to `domain/shared/valueobject`, since workspaces send pictures too.

### D3. One access check, read on every request

`IWorkspaceAccess` (`domain/workspace/interfaces/service`, implemented in `application/workspace`):
`Membership require(WorkspaceId, UserId)` throws `NOT_FOUND` `workspace.not_found` for a missing workspace and for a
non-member alike. Every workspace endpoint calls it first (or a use case does, before anything else). No cache: one
primary-key read per request, so a removal works at once. Later areas call the same interface.

*Alternative:* a membership claim in the access token. Rejected: a removed member would keep access up to 15 minutes.

### D4. Concurrency: lock the workspace row

Role change, removal and leaving run in one transaction that first locks the workspace row (`SELECT ... FOR UPDATE`,
as `MachineRepository.connect` locks its row), then reads the owners and applies `MemberPolicy` and the last-owner
rule. Two owners demoting each other therefore run one after the other, and the second sees one owner left
(`member.last_owner`, 409). An `*IT` test runs the two requests in parallel; removing the lock must make it fail.

### D5. Invitation email through the outbox

Creating or resending an invitation saves the row and publishes `InvitationSent(invitationId, sentAt)` in the same
transaction (Modulith outbox). A listener in `presentation/event` calls `IInvitationMailer` (`domain/workspace/
interfaces/gateway`), implemented in `infrastructure/mail` with Spring's `JavaMailSender`
(`spring-boot-starter-mail`, new dependency). The listener skips the event when the invitation is no longer pending or
was sent again since (`sentAt` differs), so a redelivered old event sends nothing. A failed send marks the publication
failed; a job in `presentation/scheduling` resubmits **failed** publications older than 1 minute, every minute, so
the email goes out once the mail server is back. Only failed ones: resubmitting every incomplete publication also
resubmitted those whose listener was still waiting on a slow mail server, and one invitation was emailed five times
(found by `InvitationSentListenerIT`). Async listeners need `@EnableAsync` (new `infrastructure/config/AsyncConfig`). A crash between sending and completing can send one email twice:
accepted.

The email is plain text plus a small HTML part built in code (no template engine), every inserted value escaped; the
link is `<APP_BASE_URL>/invitations/<id>`. New variables: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`,
`SMTP_PASSWORD`, `SMTP_STARTTLS` (true/false), `MAIL_FROM`; development defaults point at Mailpit (`localhost:1025`).

*Alternative:* send inside the request. Rejected: a slow or down mail server would fail or slow the invite.

### D6. The daily limit uses the existing rate limiter

`IRateLimiter.hit("invitation.sent", workspaceId, 50, 24h)` before saving a new or resent invitation (each address of
the onboarding step counts). Fixed window: the 24 hours start at the first email of the window, so in the worst case
100 emails go out within a short time around a window's end; accepted for a spam guard. Redis down: 503, nothing saved.

### D7. Invitation link and its page

The link carries the invitation ID (UUIDv7, 74 random bits): it is not the secret; joining also needs the account's
email to equal the invited address (D8). `GET /api/invitations/{id}` (signed in) answers the page's state:
`valid`, `expired`, `revoked`, `joined` (the caller is now a member: the page opens the workspace), or
`other_account` (with the invited address and the caller's), plus the workspace name, picture and member count, the
inviter's name and the role. An unknown ID is 404. A signed-out visitor goes through sign-in and comes back (existing return-to rule).

### D8. Joining

`POST /api/invitations/{id}/accept` checks, in one transaction with the invitation row locked: state pending, not expired,
the caller's current email (`IUserService.me`) equals the invited address ignoring case. It then inserts the member with
the invited role, marks the invitation accepted and sets `last_opened_at`. Already a member: the invitation is marked
accepted and the role is left as it is. Onboarding joins several by calling this once per invitation;
`GET /api/me/invitations` lists the valid pending invitations for the caller's email.

### D9. Endpoints

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/workspaces` | the caller's workspaces with role and picture address, last opened first, then by join date |
| POST | `/api/workspaces` | `{name, key}`; 409 `workspace.key_taken` |
| PATCH | `/api/workspaces/{id}` | `{name}`; owners and admins |
| PUT, DELETE | `/api/workspaces/{id}/avatar` | multipart `file`; same rules and storage order as the profile picture |
| GET | `/api/workspaces/{id}/avatar/{avatarId}` | members only, cache headers as the user picture |
| POST | `/api/workspaces/{id}/opened` | sets `last_opened_at`; called by the shell when a workspace opens |
| GET | `/api/workspaces/{id}/overview` | counts; areas not built yet answer 0 |
| GET | `/api/workspaces/{id}/members` | with name, email, picture address from `IUserService.findAll` (new, one query) |
| PATCH, DELETE | `/api/workspaces/{id}/members/{userId}` | `{role}`; remove |
| POST | `/api/workspaces/{id}/leave` | |
| GET, POST | `/api/workspaces/{id}/invitations` | owners and admins; `{invitations: [{email, role}]}`, one address or several (onboarding) |
| POST | `/api/workspaces/{id}/invitations/{invitationId}/resend` | |
| DELETE | `/api/workspaces/{id}/invitations/{invitationId}` | revoke |
| GET | `/api/me/invitations` | onboarding |
| GET | `/api/invitations/{id}`, POST `/api/invitations/{id}/accept` | invitation page |

The frontend resolves the URL key from `GET /api/workspaces` (the list is needed for the switcher anyway), so there is
no lookup by key and an outsider's key and an unknown key are the same "not in my list". Error codes follow the
existing `area.reason` style (`member.forbidden`, `member.last_owner`, `invitation.already_member`,
`invitation.already_pending`, `invitation.expired`, `invitation.other_account`, `invitation.rate_limited`).

### D10. Landing on the last workspace: `members.last_opened_at`

Stored on the server so it follows the person to another browser (the spec's "on any browser"). `/` and the sign-in
return go to the first workspace of `GET /api/workspaces`, or `/onboarding` when the list is empty.

*Alternative:* browser storage. Rejected: a new browser would land on an arbitrary workspace.

### D11. Frontend structure and routes

```
/                     RootRedirect (app/)            -> /w/<key>/issues or /onboarding
/onboarding           pages/onboarding/OnboardingPage
/invitations/:id      pages/invitations/InvitationPage
/w/:key               app/layouts/WorkspaceLayout    resolves the key, POST opened, shell; unknown -> WorkspaceNotFoundPage
  (index)             -> issues
  issues              pages/issues/MyIssuesPage       placeholder: empty state until Step 5
  machines            pages/machines/MachinesPage     was pages/computers/ComputersPage
  settings            -> settings/information
  settings/information|members|profile               pages/settings/...
/profile, /computers  redirects to the same pages of the last workspace (or /onboarding)
/device, /sign-in     unchanged, outside the shell
```

- `shared/layouts`: `AppShell` (grid, scroll areas, drawer below 768 px), `Sidebar`, `NavItem` (enabled, current,
  disabled with "Coming soon" tooltip, collapsed icon with tooltip and badge), `TopBar`. They know no feature.
- `app/layouts/WorkspaceLayout` joins features: the switcher and the create dialog (`features/workspace`), the account
  menu (`features/auth`, now taking the workspace name and role as props, so `auth` does not import `workspace`), the
  "Connect a machine" card. Until runtimes exist (Step 7) no machine is ever online, so the card always shows.
- `features/workspace`: schemas, api, hooks (keys start with `['workspaces', id, ...]`; the list is `['workspaces']`),
  `permissions.ts`, `key.ts` (suggestion), components for onboarding, invitation page, members, information, dialogs.
- Collapsed sidebar: `localStorage` key `oa.sidebar.collapsed`, read before first paint like the theme.
- Disabled entries (decided: same treatment as Search and "Create issue"): Inbox, Projects, Agents, Usage, Statuses.
- User-facing "Computers" becomes "Machines"; `features/computer` keeps its folder name (rule 8).

### D12. Reads across areas

The member list and the join check need people's names, emails and pictures: `IUserService` gains
`List<User> findAll(Collection<UserId>)` (one `WHERE id IN` query), called by the workspace presentation and
application code through the identity interface, never its repository. The picture address is built in the presentation
layer as `MeResponse.of` does.

## Risks / Trade-offs

- [Access check on every request costs one read] → primary-key read; measure when later areas call it many times per
  request, then cache per request only.
- [Fixed-window limit lets up to 100 emails out around a window's end] → acceptable for a spam guard; the limit can
  move to a sliding window in the rate limiter later without changing the spec.
- [Invitation ID in the link is also its key in the API] → joining needs the matching account email, the state check
  and a signed-in session; the page shows the invited address only to someone who holds the link.
- [Email sent twice after a crash] → harmless; the second link is the same invitation.
- [Removed member's open tab] → next request is 404 and the shell shows "Workspace not found"; no live push until SSE.
- [Mailpit as SMTP in tests and E2E] → a real provider may refuse the sender address; `MAIL_FROM` is configurable and
  documented.
- [Access control is security-sensitive] → not authentication in the sense of `AGENTS.md` rule 4, but the access
  check, `MemberPolicy` and the accept endpoint should get the human's review.

## Migration Plan

New schema and tables only (`workspace/V1`); existing accounts have no workspace and land on onboarding. Rollback:
drop the `workspace` schema and its history table; identity is untouched. Frontend: the old addresses `/profile` and
`/computers` keep working as redirects.
