# Proposal

## Why

People can sign in, but they cannot say who they are: the name is whatever Google sent, there is no "About you" text
and no picture, and a name changed in the database is overwritten by the next Google sign-in. Every later screen
(members, comments, issue cards) shows people, so the profile and its picture are needed before those screens
(`PLAN.md` Step 2). The design canvas now has the screen (page "9 Profile", 2026-12-14).

## What Changes

- New Profile page, opened from the account menu: avatar, name, "About you", email (read only) and a "Dangerous
  Section" with "Delete Account".
- A person can change their name and write an "About you" text. The name Google gives is used only when the account is
  created; later sign-ins keep the name the person chose. The email still follows Google.
- A person can upload a picture (PNG, JPEG or WebP, at most 2 MB), position it in an "Edit avatar" dialog (move, zoom,
  rotate) and remove it again. The uploaded picture shows wherever that person appears.
- The default avatar, without an uploaded picture, is made by the web app: two letters of the name on a background
  colour. Google's picture is not used (the user considered it and decided against it, 2026-12-15).
- **BREAKING** (against `docs/PRD.md` sections 5 and 20): the PRD says "no cropping tool" and accepts GIF. The user
  chose the cropping dialog of the canvas (2026-12-15); GIF is no longer accepted, because a cropped picture is a still.
- "Delete Account" is drawn but disabled, with a note that it is not available yet. Nothing on the server deletes an
  account. The feature is recorded in `BACKLOG.md`, a new file kept on disk only (gitignored).
- First use of the object storage (S3) that `docker-compose.yml` already runs.

## Capabilities

### New Capabilities

- `user-profile`: what a person can see and change about themselves (name, about text, picture, read-only email), how
  a person is drawn when they have no picture, who can load a picture, and the not yet available account deletion.

### Modified Capabilities

None: `openspec/specs/` is empty. The sign-in rules are in the open change `google-sign-in`; its specification says
only that the first sign-in takes the name from Google and that the email follows Google, which stays true. Its task
4.4 ("email and name refreshed") described more than that, and the code followed it; this change corrects the code.

## Impact

- **Backend (`identity`, `shared`):** profile use case, file storage on S3 (MinIO SDK, already in `pom.xml`),
  migration `identity/V3`, `GET /api/me` gains fields, new endpoints to change the profile and the picture and to load
  a picture, upload size limit of the server.
- **Sign-in:** `SignInService` and the account upsert stop writing the name of an existing account. Two existing tests
  expect the old behaviour and change on purpose. Authentication code: needs human review (`AGENTS.md` rule 4).
- **Frontend:** new `features/profile` and page `/profile` (a temporary address until workspaces exist, like
  `/computers`), "Profile" in the account menu, uploads in `shared/api`, `UserAvatar` with two letters and an 80 px size.
- **Daemon API and CLI:** not changed.
- **Documents:** `docs/PRD.md` 5 and 20, `docs/UI-SPEC.md` 0, 4, 5 and 6.14, `docs/TECHNICAL-DESIGN.md` (identity schema,
  files), `PLAN.md` Step 2, `CLAUDE.md`, `README.md`, `.gitignore`, `BACKLOG.md`.
- **Tests and tools:** RustFS in Testcontainers and in the E2E environment. No new dependency.
- **Later, not in this change:** deleting an account, a page showing another member's profile, the Settings page that
  will hold Profile, agent pictures.
