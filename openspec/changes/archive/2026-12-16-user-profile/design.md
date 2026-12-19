# Design

## Context

See `proposal.md` for the motivation and `specs/user-profile/spec.md` for the behaviour. What shapes the approach:

- `SignInService.googleSucceeded` builds the user with Google's name each time, and `IUserJpaRepository.upsert` writes
  `display_name` on conflict. Both must stop, or an edited name is lost at the next sign-in.
- `identity/V1` and `V2` are committed, so the new columns go in `V3`. Every write sets the audit columns itself.
- Nothing stores files yet. The MinIO SDK (9.0.4) is in `pom.xml`, RustFS is in `docker-compose.yml`, and `STORAGE_*` are
  in `.env.example`; no code reads them. v1 has a working storage class to take as reference
  (`git show main:backend/platform/src/main/java/com/orchestragent/platform/storage/S3ObjectStorage.java`).
- The layer rules apply: application classes are plain, created in `IdentityContext`; enums in `enums/`, value objects in
  `valueobject/`; file storage classes are named `...FileStorage`.
- The browser session is a cookie with `Path=/api`, so an `<img>` under `/api` is authenticated. An `<img>` cannot renew an
  expired session by itself.
- There is no workspace and no app shell yet; `/computers` already lives at a temporary address with a small header.
- Look: canvas page "9 Profile" (`ProfileScreen.dc.html`, `ProfileScreenDark.dc.html`). Since 2026-12-14 the
  light one draws a read-only email between name and about text; the dark one still has none and follows the light one.

## Goals / Non-Goals

**Goals:**

- One file storage port that agent pictures and issue attachments can reuse later.
- A picture change and a name change never overwrite each other, nor does a sign-in.
- The server trusts nothing the cropping dialog did.

**Non-Goals:**

- Resizing or re-encoding on the server; several sizes of one picture.
- Repairing files left in storage when a delete fails (see Risks).
- Account deletion on the server, in any form.
- A theme switch or a Settings entry in the account menu, both drawn on the canvas: Settings has no page yet.

## Decisions

### D1. Data: two pairs of columns on `identity.users`

```
V3__profile.sql
  bio          TEXT NOT NULL DEFAULT ''   CHECK (length(bio) <= 500)
  avatar_id    UUID NULL
  avatar_type  TEXT NULL                  CHECK (avatar_type IN ('image/png','image/jpeg','image/webp'))
  CHECK ((avatar_id IS NULL) = (avatar_type IS NULL))
```

`User` gains `bio` and an optional `Avatar(id, type)`. `DisplayName` (1 to 100, one line) and `Bio` (0 to 500, `\r\n` becomes
`\n`) are value objects of `domain/identity/valueobject` that check themselves; the limits are v1's. Google's name is not
passed through `DisplayName`'s refusal: `GoogleIdentity.displayName()` keeps cutting it to 100, so an odd Google name
never blocks a sign-in. `Avatar` and `ImageType` go to `domain/shared/valueobject` and `domain/shared/enums`, because
agents will use them.

*Alternative:* a separate `profiles` table. Rejected: always read together with the user, one row each.

### D2. Three writers, three statements

| Writer | Statement changes |
| --- | --- |
| Sign-in (`upsert`) | insert: all; on conflict: `email` and the audit columns only |
| `updateProfile(id, name, bio)` | `display_name`, `bio`, audit columns |
| `replaceAvatar(id, avatar or none)` | `avatar_id`, `avatar_type`, audit columns; returns the previous avatar |

`replaceAvatar` locks the row first (`PESSIMISTIC_WRITE`, as `MachineRepository.connect` does) and reads the old avatar,
so two uploads at once each get a different previous avatar and no file is forgotten. No code saves a whole `User` over
an existing row.

### D3. File storage port

`IFileStorage` in `domain/shared/interfaces/repository`: `put(key, bytes, contentType)`, `read(key)` (empty when missing),
`delete(key)` (missing is fine). Implementation `infrastructure/storage/FileStorage` with the MinIO SDK and
`StorageProperties` (`orchestragent.storage.*` from `STORAGE_*`). The bucket is created when a `put` finds none, not at start, so the
server starts and signs people in without a store, and goes on when the store was emptied while it runs. Every storage failure becomes `StorageUnavailableException`, answered
503 `storage.unavailable`; the log names the action, never the keys. Streams and delete-by-prefix come with attachments.

Found while building: the MinIO SDK needs `okhttp-jvm` named in `pom.xml` (`okhttp` 5 is an empty shell for Maven), and
Tomcat needs `max-swallow-size: 30MB`, or an upload over the limit ends as a closed connection instead of a 413.

Object key: `identity/avatars/{userId}/{avatarId}`. A new upload gets a new `avatarId`, so an address always means the
same bytes and can be cached for good.

### D4. Order of a picture change

```
check size and type --> put new object --> replaceAvatar (own transaction) --> delete old object
      400                  503, nothing         fails: delete the new            fails: log a warning,
                           changed              object, rethrow                  the change stands
```

`ProfileService` is not transactional as a whole: no database lock is held during a call to the store. Removing is the
last two steps.

### D5. API

| Method | Path | Body | Result |
| --- | --- | --- | --- |
| GET | `/api/me` | | `{id, email, displayName, bio, avatarUrl}`; `avatarUrl` null without a picture |
| PATCH | `/api/me` | `{displayName?, bio?}` | the same shape; an absent field is unchanged, other fields are ignored |
| PUT | `/api/me/avatar` | multipart, part `file` | the same shape |
| DELETE | `/api/me/avatar` | | the same shape; fine when there is none |
| GET | `/api/users/{userId}/avatar/{avatarId}` | | the picture |

Errors (400): `profile.name_required`, `profile.name_too_long`, `profile.name_invalid`, `profile.bio_too_long`,
`profile.bio_invalid`, `avatar.empty`, `avatar.too_large`, `avatar.unsupported_type`.

The servlet limit becomes 10 MB per file (Spring's default is 1 MB, below our 2 MB; 10 MB is what attachments need
later). A file between 2 and 10 MB is refused by the domain with `avatar.too_large`; above 10 MB by the servlet with 413
`upload.too_large`. The daemon API and `DaemonMeResponse` do not change.

### D6. Checking and serving a picture

`ImageType` is decided from the first bytes (PNG, JPEG, RIFF...WEBP). SVG is refused because it can carry scripts, GIF
because the dialog produces stills. The stored type is the detected one.

The picture is served only when `avatarId` is that user's current avatar, otherwise 404 `not_found` (same answer for an
unknown user). Headers: the stored type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none';
sandbox`, `Cache-Control: private, max-age=31536000, immutable`. Any signed-in person may load it: there is no workspace to
check yet, the IDs are not guessable, and the PRD wants people's pictures everywhere. Agent pictures will be stricter.

*Alternative:* signed links to the store. Rejected: the store would have to be reachable from browsers, and a link
would work without a session.

### D7. Cropping in the browser, without a library

`AvatarCropDialog` (560 px wide) shows the picture behind a 300 px round frame. The state is `{zoom 1..3, quarter turns,
offset}`. The pure rules are in `features/profile/crop.ts`: the scale at which the rotated picture just covers the frame,
the clamp that keeps the frame covered, and the source rectangle for the result. `features/profile/cropImage.ts` draws that
on a 512 x 512 canvas and returns a PNG.

- Input: pointer drag, mouse wheel, slider and - / + buttons for zoom, a rotate button; arrow keys move the picture when
  the frame has the focus.
- Always PNG: one path for every source, transparency kept, encoding WebP is not available in every browser, and 512 x 512
  pixels stay under 2 MB even uncompressed (1 MB). Drawing again also drops hidden data such as the place a photo was taken.
- The browser applies a photo's stored orientation when it decodes it, so phone photos start upright.
- Client checks before the dialog opens: declared type, size at most 2 MB. They only give a quick answer; the truth is
  `Avatar.forUpload` on the server, and the code says so.
- The black area and the dimmed ring of the canvas become tokens in `index.css` (no raw colours in components).

*Alternatives:* `react-easy-crop` or similar (a dependency for about a hundred lines of arithmetic, styling and keyboard
support not ours); cropping on the server (needs image decoding of untrusted files on the server).

### D8. Frontend structure

- `features/auth` keeps the signed-in person: `meSchema` gains `bio` and `avatarUrl` (must start with `/api/`), and
  `index.ts` also exports `meSchema` and `meQueryKey`. `features/profile` sends the changes and puts each answer into that
  one cache entry, so the account menu follows without a reload.
- `features/profile/components`: `ProfileForm` (name, email, about, "Save changes"), `AvatarField` (80 px avatar, Change,
  Remove), `AvatarCropDialog`, `DeleteAccountSection`. The page `pages/profile/ProfilePage.tsx` puts them together with the
  loading and error states. The form takes its first values when the profile is loaded and is not reset by a picture
  change.
- Route `/profile` under `RequireAuth`, with the same header as `/computers`. Both move into the workspace shell with
  `PLAN.md` Step 3 (Settings > Profile). `AccountMenu` gains "Profile" and the picture.
- `shared/api/http.ts` sends a `FormData` body as it is, without a `Content-Type` of its own.
- `UserAvatar` tries again when `imageUrl` changes (today one failed load hides every later picture). `initials` gives two
  letters for a one-word name and counts whole characters, so a letter outside the basic plane is not cut in half.
  `AVATAR_SIZES` gains 80.
- "Delete Account" is a real `disabled` button, described by the visible text "Not available yet."

### D9. Tests

- Testcontainers gets RustFS (same image as `docker-compose.yml`), properties through `DynamicPropertyRegistrar`. The "store
  is down" case uses a context whose endpoint points at a closed port.
- Application tests use an in-memory `IFileStorage` that can be told to fail.
- MockMvc does not apply the multipart limit; the 10 MB limit is tested over real HTTP with `BrowserClient`.
- jsdom has no canvas: `crop.ts` is tested as arithmetic, `cropImage.ts` with a fake canvas, the dialog with `cropImage`
  mocked. The real pixels are checked in E2E.
- E2E uses the RustFS of docker-compose with its own bucket `orchestragent-e2e` and needs the two `STORAGE_*` keys.

## Risks / Trade-offs

- [A failed delete leaves a file in the store that nothing points to] → Logged with its key; it is unreachable through the
  app. A cleanup job is not worth it for files of at most 2 MB.
- [A removed picture stays in browsers that loaded it, because of the long cache] → Only in browsers of signed-in people
  who already saw it; the app stops showing it at once.
- [An `<img>` gets 401 when the 15-minute access token has just expired] → Pages load their data first, which renews the
  session, before they know the picture's address. If it still happens, the letters are shown until the next load.
- [A 2 MB file can decode to a huge picture and slow the person's own browser] → It happens only in their browser; a
  failure to decode shows the "cannot be read" message. The server never decodes pictures.
- [Changing sign-in code can lock people out] → Small change (one column fewer in the upsert), existing sign-in tests stay,
  human review.
- [People who changed nothing no longer get a new name from Google] → Follows the PRD: only the email follows Google.

## Migration Plan

`V3` only adds columns with safe defaults, so existing accounts keep their data and get an empty about text. The server
needs the `STORAGE_*` variables for pictures only. Rolling back the code leaves unused columns behind, which do no harm.
