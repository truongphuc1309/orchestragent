# Tasks

Replaces `PLAN.md` Step 3. Groups 3, 4 and 6 hold the access control (membership check, `MemberPolicy`, joining): ask
the human to review them before merge (design, Risks).

## 1. Documents

- [x] 1.1 Update `docs/TECHNICAL-DESIGN.md`: schema `workspace` (design D1), the endpoints of D9, mail through the outbox
  (D5) and the SMTP variables, the access check (D3), `GET /api/daemon/me` without workspaces until the daemon step; verify
  by reading that nothing contradicts `design.md` and that `docs/PRD.md` keeps no technical detail.
- [x] 1.2 Rewrite `PLAN.md` Step 3 to point at this change (key instead of slug, Machines, onboarding invite step, mail,
  daily limit); verify no line of Step 3 contradicts `proposal.md`.

## 2. Backend: domain

- [x] 2.1 Add `WorkspaceId`, `WorkspaceKey` (shape, upper case), `WorkspaceName` (1 to 100), `InvitedEmail` (trim,
  lower case, shape, 320) and the enums `Role`, `InvitationState`; verify unit tests at and over each edge, `ACME1`,
  `ÉCOLE`, 11 letters. (The key suggestion is only a typing help: it lives in the frontend `key.ts`, task 8.1.)
- [x] 2.2 Add `MemberPolicy` and `InvitationLimits` (design D2) and the entities `Workspace`, `Member`, `Invitation`
  (expired = pending and past `expires_at`); verify a unit test with the whole hand-written truth table (actor role x
  target role x new role) and the expiry at exactly 7 days.
- [x] 2.3 Add the domain interfaces: `IWorkspaceAccess`, `IWorkspaceService`, `IMemberService`, `IInvitationService`
  (service), `IWorkspaceRepository`, `IMemberRepository`, `IInvitationRepository` (repository), `IInvitationMailer`
  (gateway); add `findAll(Collection<UserId>)` to `IUserService`; verify `LayerRulesTest` passes.

## 3. Backend: persistence (review)

- [x] 3.1 Write `workspace/V1__workspaces.sql` (design D1) with audit columns; verify Flyway runs it on the dev database
  and `AuditColumnsIT` and `SchemaIsolationIT` pass.
- [x] 3.2 Implement the three repositories in `infrastructure/persistence/workspace/db` (entities, Spring Data, the
  row lock of D4, the partial unique index answered as `invitation.already_pending`); verify `*IT` tests for each query,
  for the key unique ignoring case, and for two parallel pending invitations of one address leaving one.
- [x] 3.3 Implement `UserRepository.findAll` / `UserService.findAll` (one query); verify an `*IT` test with two users and
  an unknown ID.

## 4. Backend: use cases (review)

- [x] 4.1 Implement `WorkspaceAccess` (D3) and `WorkspaceService` (create with the creator as owner, rename, picture with the
  storage order of the profile picture, opened, overview, list sorted by `last_opened_at`); create them in a new
  `WorkspaceContext`; verify unit tests with in-memory fakes: outsider and unknown workspace give the same
  `workspace.not_found`, member cannot rename, picture store down changes nothing.
- [x] 4.2 Implement `MemberService` (change role, remove, leave) with the lock of D4 and `MemberPolicy`; verify unit tests
  for every refusal of the truth table, the last owner (remove, demote self, leave), and an `*IT` test where two owners
  demote each other in parallel and one owner remains.
- [x] 4.3 Implement `InvitationService` (create one or several, resend, revoke, list, my invitations, view for the page, accept
  of D8) publishing `InvitationSent` and calling the rate limiter (D6); verify unit tests for each state of the page
  (`valid`, `expired`, `revoked`, `joined`, `other_account`), the email compared ignoring case, already a member,
  already pending, the 51st email refused with nothing saved, Redis down answering 503.

## 5. Backend: mail

- [x] 5.1 Add `spring-boot-starter-mail`, `infrastructure/mail` (`InvitationMailer`: text and escaped HTML, link
  `<APP_BASE_URL>/invitations/<id>`), the `SMTP_*` and `MAIL_FROM` variables in `application.yml` and `.env.example`
  (Mailpit defaults for development); verify a unit test that a workspace name with `<script>` is escaped in the HTML part.
- [x] 5.2 Add the `InvitationSent` listener (`presentation/event`, skips revoked, accepted or re-sent invitations) and the
  job that resubmits incomplete publications (`presentation/scheduling`); add Mailpit to the Testcontainers configuration;
  verify `*IT` tests: an invitation's email arrives in Mailpit with the link, a resend sends a second email, an email
  created while Mailpit is paused arrives after it resumes, a redelivered old event sends nothing.

## 6. Backend: endpoints (review)

- [x] 6.1 Add the workspace controllers and request/response records of D9 (`presentation/web/workspace`), the error codes
  and their statuses; verify `*IT` tests for each endpoint's success, each error code, outsiders answered 404 on every
  workspace endpoint (members, rename, avatar, invitations, overview, leave), a member answered 403 where only admins act,
  missing CSRF refused, a machine token refused on browser endpoints.
- [x] 6.2 Verify with `*IT` tests the invitation story end to end through the API: invite, read the link from Mailpit,
  sign in as the invited person with the fake Google, view, accept, appear in members; another account answered
  `other_account` and refused on accept.
- [x] 6.3 Break-the-rule checks: outsider answered 403 instead of 404, admin manages an admin, last owner removed, lock
  removed (parallel test), email not compared ignoring case, expired invitation accepted, rate limit skipped, HTML not
  escaped, listener sending for a revoked invitation; verify each makes the right test fail, then restore. Verify
  `./mvnw verify` passes.

## 7. Frontend: shell parts

- [x] 7.1 Add `shared/layouts` `AppShell` (sidebar, top bar, only the page area scrolls, drawer below 768 px with Escape,
  outside tap and close button), `Sidebar`, `NavItem` (current, disabled with "Coming soon" tooltip, collapsed icon with
  tooltip and badge), `TopBar` (breadcrumb, disabled Search and "Create issue", theme switch, a slot for the account
  menu); the collapsed state in `localStorage` read before first paint; verify unit tests per file, including keyboard
  focus of disabled entries and the drawer closing on Escape, and the `scrollContainers` and `designTokens` guard tests.
- [x] 7.2 Change `AccountMenu` to the design (picture 36, name, email, role lozenge and workspace name passed as props,
  Profile, Settings, Dark/Light theme, Sign out); verify its unit test, keyboard use included.

## 8. Frontend: `features/workspace`

- [x] 8.1 Add `schemas.ts`, `api.ts`, `hooks.ts`, `permissions.ts` (same truth table as `MemberPolicy`, comment naming
  it) and `key.ts` (suggestion: `Studio Nine` -> `SN`, `Acme` -> `ACME`, accents dropped); verify unit tests, the truth table copied from 2.2.
- [x] 8.2 Add the onboarding components (invitation cards with multi-select, create form with key hint and server
  errors, invite step with rows, done screen), the invitation page states, and the workspace switcher with the create
  dialog; verify unit tests per component against the canvas texts of page 10 and 11.
- [x] 8.3 Add the Information form (picture reusing the profile crop dialog, name, read-only key and address, overview,
  details; read only for members) and the Members parts (table with role menu, read-only view with note, invite form
  with its four errors, pending list with Expired, Resend toast, Revoke, Leave card, the four confirmation dialogs);
  verify unit tests per component, each permission case of `permissions.ts` visible in the table.

## 9. Frontend: routes and pages

- [x] 9.1 Add `app/layouts/WorkspaceLayout` (key resolved from the list, case-insensitive, lower-case address, POST opened,
  not found page, loading and "Try again" states, "Connect a machine" card), `RootRedirect`, the redirects of
  `/w/:key`, `settings`, `/profile` and `/computers` (design D11); verify unit tests of the layout and `routes`.
- [x] 9.2 Add the pages `OnboardingPage`, `InvitationPage`, `MyIssuesPage` (placeholder), `settings/InformationPage`,
  `settings/MembersPage`, `settings/ProfilePage` (moved), `machines/MachinesPage` (moved, "Machines" wording in
  `features/computer` texts) and `WorkspaceNotFoundPage`; delete `HomePlaceholderPage`, `ProfilePage` and `ComputersPage`
  of their old places with their tests; verify unit tests per page and `npm run typecheck`, `lint`, `test`, `build` clean.

## 10. End to end and by hand

- [x] 10.1 Add an E2E story: Ana signs in, creates Acme in onboarding, invites Lena; Lena opens the link read from Mailpit,
  joins; Ana makes Lena an admin; Lena leaves; the last owner cannot leave; an outsider's `/w/acme` shows "Workspace not
  found"; verify `npm -C e2e test` passes.
- [x] 10.2 Check by hand in a real browser against canvas pages 10 and 11: both themes, 390 px with the drawer, collapsed
  sidebar after a reload, keyboard only through the account menu and the role menu, invitation email in Mailpit; record
  what was and was not checked in `CLAUDE.md`, and update `README.md` (Mailpit, SMTP variables).

## Workflow follow-up

- The human reviews groups 3, 4 and 6 (access control) and commits.
- Archive the change after review, then verify that `openspec/specs/` holds `workspaces`, `workspace-members`,
  `app-shell` and the updated `computer-connection` and `user-profile`.
