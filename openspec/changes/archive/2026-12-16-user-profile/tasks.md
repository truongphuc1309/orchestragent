# Tasks

Replaces `PLAN.md` Step 2. Group 3 changes sign-in code: it needs human review before merge.

## 1. Documents and backlog

- [x] 1.1 Update `docs/PRD.md` sections 5 and 20: positioning the picture (move, zoom, rotate) replaces "no cropping tool",
  PNG, JPEG and WebP without GIF, the name comes from Google only at the first sign-in, letters on a colour without a
  picture, about text of 500 characters; verify by reading that no technical detail entered and that no GIF is left for
  profile pictures.
- [x] 1.2 Update `docs/UI-SPEC.md`: section 0 (canvas pages 8 and 9), section 4 (avatar sizes with 80, two letters),
  section 6.14 (Profile as designed, with the email field, the "Edit avatar" dialog and the disabled "Delete Account");
  verify against canvas page "9 Profile".
- [x] 1.3 Update `docs/TECHNICAL-DESIGN.md` (identity columns, file storage, the endpoints of design D5) and `PLAN.md` Step 2
  (migration V3, file locations of design D1 and D3, no GIF, cropping dialog); verify no text contradicts `design.md`.
- [x] 1.4 Create `BACKLOG.md` in the root with "Delete account" (what the UI shows today, and the questions to answer first:
  the last owner of a workspace, issues and comments the person wrote, connected computers and open sessions, agents that
  run on their computers, stored pictures, signing in again with the same Google account, confirmation step) and add it to
  `.gitignore` next to `PLAN.md`; verify `git check-ignore BACKLOG.md` prints the name.

## 2. Backend: file storage

- [x] 2.1 Add `IFileStorage`, `FileStorage`, `StorageProperties` and `StorageUnavailableException` (design D3) with the
  `orchestragent.storage` settings, and RustFS in `TestcontainersConfiguration`; verify an `*IT` test for put, open, delete,
  a missing key, and the bucket created at the first put.
- [x] 2.2 Verify with an `*IT` test that the server starts and `GET /api/me` answers while the store is unreachable, and that
  the storage error's log line holds no key or secret.

## 3. Backend: profile and sign-in (needs human review)

- [x] 3.1 Add `DisplayName`, `Bio` (identity), `Avatar` and `ImageType` (shared); verify unit tests for each limit at and
  over the edge, control characters, `\r\n`, each accepted signature, and a renamed SVG, a GIF, an empty and a 2 MB + 1 byte
  file refused.
- [x] 3.2 Write migration `identity/V3__profile.sql` (design D1) and extend `User` and `UserEntity`; verify Flyway runs it on a
  database with accounts from V2 and that `AuditColumnsIT` and `SchemaIsolationIT` pass.
- [x] 3.3 Stop sign-in from writing the name of an existing account (`SignInService`, `upsert`); change the two tests that
  expected the refreshed name (`SignInServiceTest`, `IdentityRepositoriesIT`) and say why; verify a new test that name,
  about text and picture survive a second sign-in while the email follows Google.
- [x] 3.4 Add `updateProfile` and `replaceAvatar` to the user repository (design D2); verify `*IT` tests that each leaves the
  other's columns alone, sets `updated_by`, and that two parallel `replaceAvatar` calls return different previous avatars.
- [x] 3.5 Add `IProfileService` / `ProfileService` (design D4), created in `IdentityContext`; verify unit tests for the order of
  steps: store down changes nothing, a failed database write deletes the new file, a failed delete of the old file still
  succeeds.

## 4. Backend: endpoints

- [x] 4.1 Extend `MeResponse` and add `PATCH /api/me`, `PUT` and `DELETE /api/me/avatar` (design D5) with the 10 MB servlet
  limit; verify `*IT` tests for each success, each error code, an email in the body ignored, a missing CSRF token refused,
  a 3 MB file answering 400 and an 11 MB file answering 413.
- [x] 4.2 Add `GET /api/users/{userId}/avatar/{avatarId}` with the headers of design D6; verify `*IT` tests for another
  signed-in person, no session (401), a computer token refused, an old address and an unknown user (both 404), and every
  header.
- [x] 4.3 Break-the-rule checks for groups 2 to 4: trust the declared type, skip the 2 MB check, keep the old file, serve any
  avatar ID, write the name at sign-in, let the name update clear the picture, drop the row lock; verify each makes the
  right test fail, then restore. Verify `./mvnw verify` passes.

## 5. Frontend: shared parts

- [x] 5.1 Send `FormData` bodies in `shared/api/http.ts`; verify unit tests that no `Content-Type` is set, the CSRF header is,
  and the renewal after `auth.token_expired` sends the file again.
- [x] 5.2 Change `initials` to two letters for a one-word name (the test case `minh` gives `M` changes on purpose), add size 80,
  and let `UserAvatar` try again when its picture changes; verify their unit tests and the gallery at `/dev/components`.
- [x] 5.3 Extend `meSchema` with `bio` and `avatarUrl`, export what design D8 names, show the picture and a "Profile" entry in
  `AccountMenu`; verify unit tests, including an address outside `/api/` refused.

## 6. Frontend: Profile page

- [x] 6.1 Read canvas page "9 Profile" in both themes, then build `ProfileForm` and the profile hooks; verify unit tests for
  saving, "Name is required.", the length limits, a server error, the read-only email, and the account menu's data updated
  from the answer.
- [x] 6.2 Write `crop.ts` and `cropImage.ts` (design D7); verify unit tests for wide, tall and small pictures, each quarter
  turn, the clamp at every edge at zoom 1 and 3, and the 512 x 512 PNG result.
- [x] 6.3 Build `AvatarCropDialog` with drag, wheel, slider, buttons and keyboard; verify unit tests for each control, Reset,
  Cancel, Escape, an unreadable file and the pending state of Save.
- [x] 6.4 Build `AvatarField` (Change, Remove only with a picture, checks before the dialog); verify unit tests for a GIF, a
  file over 2 MB, a failed upload keeping the old picture, choosing the same file twice, and removing.
- [x] 6.5 Build `DeleteAccountSection`, `ProfilePage` and the `/profile` route; verify unit tests that the button is disabled and
  described by the visible text, for the loading and error states, and that a picture change keeps typed text.
- [x] 6.6 Break-the-rule checks: no clamp, upload without the dialog, the form reset after an upload, Remove always shown,
  Delete Account enabled; verify each makes the right test fail, then restore. Verify `typecheck`, `lint`, `test` and
  `build` pass.

## 7. End to end

- [x] 7.1 Add the storage settings to the E2E environment (bucket `orchestragent-e2e`) and a story: change the name and about
  text, upload and position a picture, see it in the account menu, reload, sign out and in again with everything kept,
  remove the picture; verify `npm -C e2e test` passes.
- [ ] 7.2 Check by hand on the development app: a real phone photo, drag with a mouse, keyboard only, both themes, a 768 px wide
  window, RustFS stopped; write down what was and was not checked.
- [x] 7.3 Update `README.md` (what the store is needed for, E2E variables) and `CLAUDE.md` (state and decisions of this change);
  verify the documented commands by running them.
