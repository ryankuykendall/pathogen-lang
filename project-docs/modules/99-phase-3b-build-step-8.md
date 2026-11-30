# Phase 3b build: step 8, everything that carries a workspace

2026-11-30. Note 91's step 8: "Upload, project import, Download workspace, snapshots, Copy Workspace, public pages and the review viewer, Copy Debug Info". Done when "each one round-trips a workspace with `data/cities.csv`". Nothing is pushed.

The user, after note 98's question on large files: "Let's move onto step 8". So the large-file typing pauses stay as note 98 describes them: hint typing on the backlog, the ~62 ms tasks untraced.

## What step 8 found

3a's step 8 (note 85) made every carrier take data files by the engine's kind (`workspaceFileKind`, `DATA_EXTENSIONS`), not by extension. So CSV and TSV files went through every carrier already, and none needed a change. Step 8 is the round trip; the places a person sees the files (the import card, a snapshot's page, the review screen, the public page); and tests behind each finding.

| Carrier | Checked on the dev stack | Result |
|---|---|---|
| **Download workspace** | The .zip; the CLI on the unzipped folder | Every file whole, the empty CSV as zero bytes, the empty folder, pathogen.json. The CLI draws both circles and logs `[line 9] prices.length = 2 none.length = 0`: the format kept in a module, and the empty CSV read as `[]` |
| **A .zip imported** (New Workspace) | The card; the created workspace | The data files listed with the sheet (the empty one too); the same files |
| **Copy Workspace** | The copy | The same files |
| **Snapshots** | A snapshot, its page, Start new workspace from it | Saved; its page shows `stations.tsv`, loaded by its hash, whole, with the sheet, as a table, in both themes; the new workspace holds the same files |
| **Upload files…** | The unzipped CSV, TSV and empty CSV, into another workspace | Each arrives whole |
| **Copy Debug Info** | The report, the main shown | Each data file the main reaches, fenced as `csv` or `tsv`: its first 20 lines, then `…69,240 more lines`; the TSV loaded by its hash; the empty CSV listed at 0 B |
| **The review screen** (the seed admin) | The submission's card; Approve; the backfill script | The card draws from the CSV and the TSV (loaded by its hash), Approve on; the approved drawing has both circles; `scripts/backfill-approval-svgs.ts` regenerates it in Node |
| **The public page**, signed out | source.json; View source; Open as new workspace | source.json carries `cities.csv` and the empty CSV (`text: ""`) and leaves `stations.tsv` to load by its hash. View source, from the small highlight bundle (no library on the page), shows the sheet, the header bold, `0150` plain, and `stations.tsv` whole as a table, in both themes. The copy holds the same files |

Every copy was compared with the original file by file, by sha256.

## The empty CSV

A new CSV starts empty (step 2), so an empty data file is common. Every carrier kept it: zero bytes in the .zip, `text: ""` in source.json, the empty text's hash in every copy. On the review screen it counts as read, and Approve was on (`unreadableFiles` tests `typeof text`, not its truth). It compiles as `[]`.

## Changed

- Four code comments listed only the JSON extensions. They now name CSV and TSV, or the engine's list: `services/uploads.ts`, `services/workspace-files.ts`, and two in `services/workspace-edits.ts`.
- `mockups-bbwp.ts`: a figure shot in one theme (`lightOnly`), and this step's gallery page.

## Tests

- `tests/playground-new-workspace-import.test.ts`: a .zip with a CSV, a TSV and an empty CSV. They're listed as data with the sheet, and the empty one is sent as `''`.
- `tests/playground-review-entry.test.ts`: an empty CSV counts as read and compiles as empty, so Approve stays on.
- `tests/playground-debug-capture.test.ts`: an empty CSV is listed at 0 B, with one empty line, as the editor shows it.
- `tests/playground-uploads.test.ts`: a zero-byte CSV or TSV reads as empty text, not as a mistake.

## Checks

- **`project-docs/modules/verify/verify-3b-step8.ts`**, 30/30 (`verify-3b-step8-results.json`; screenshots in `verify/3b-step8/`).
  - **The gallery page:** `website/bbwp/2026-11-30-11:05:00--modules--3b-step8-csv-round-trip.bbwp.html` (localhost:3001).
  - **Two of eight runs failed at Open as new workspace, both the same way** (diagnosed below). Each other check passed in every run.
  - **The .zip check compares bytes,** as unzipped, not decoded text (the code review's finding), so a byte-order mark or changed line ends would show.
  - **The first version's public page wasn't signed out:** its page shared the owner's cookies. It now has a browser context of its own, and the check confirms the account menu offers Sign in.
- The full suite; this commit's tree alone; lint on the changed lines.
- **A code review:** approve, nothing critical.
  - Taken: the .zip check compares bytes.
  - Already covered: an empty file removed and another added show as removed and new in a re-review, not moved (`tests/api/review-changes.test.ts`, "an empty file gone and another added").
  - Not taken: "Upload files… isn't in the browser check" (it is: section 5 uses the real picker).

## Found along the way: a signed-in request fails as "User ID required" when the session lookup errors

Not 3b's, and not changed here. In two of the eight runs, the owner's Open as new workspace stayed on its form, saying `User ID required`. The dev stack's log shows the same sequence both times:
1. The local D1 throws `internal error` (miniflare's `D1DatabaseObject.queryExecute`).
2. The copy's `POST /workspace` gets 401.
3. Later requests with the same session work again.

The cause is `getEffectiveUserId` (`website/auth/effective-id.ts:24-33`). When the session lookup throws, it swallows the error and falls through to the anonymous `X-User-Id` path. A signed-in person sends no such header, so the request counts as having no user, and the router answers 401 `User ID required`. The comment there gives the reason: local dev with no migrations applied.

- **In production,** D1 errors are rare. But when one happens, a signed-in person's save or create fails with words that say nothing about what went wrong, and that suggest they aren't signed in.
- **Locally,** it's what made the round trip flaky.

A fix would answer 503 ("try again") when the session lookup fails for a request that carries a session cookie, instead of falling through. That touches the API's auth, which the API Worker deploys, so it waits for your word.

### Corrected 2026-11-30: most likely, /me dropped the cookie

The user: "Let's fix the auth bug then move onto step 9". Read again before fixing, the log puts the database's error inside `GET /me`, the check each page makes for who's signed in. The `POST /workspace` came after it, with a 401. `handleMe` (`website/auth/handlers.ts`) answered any failed lookup with "not signed in" and also cleared the session cookie. So the browser most likely dropped the owner's cookie, and the create went with no session at all. `getEffectiveUserId`'s fall-through (above) is real, but on its own it wouldn't have made this failure. The log fits a dropped cookie but doesn't prove it; the round trip, run again after the fix, records whether the cookie is still there if it fails.

So a passing database error didn't just refuse one request: it signed the person out.

### The fix: a failed session check is never taken for signed out

The same flaw was in four places. Each is now fixed through one check, `lookupSessionUserId` (`website/auth/session.ts`):
- **No session** (none for the token, expired, or no sessions table: local dev with no migrations applied) answers null, as before.
- **A database failure** throws `UserLookupError`.
- **An expired session whose revoke fails** is still no session.

| Where | Before, on a database error | After |
|---|---|---|
| `GET /me` (`handleMe`) | "Not signed in", and the cookie cleared: signed out | "Not signed in" for this page, the cookie kept; only a session that's gone drops it |
| `getEffectiveUserId` (every workspace route) | Taken for anonymous: `401 User ID required` | `503`, try again |
| Snapshots (`snapshots.ts`) | `401 Sign in to save snapshots` | `503` |
| The publishing gate (`requirePublishingFeature`) | `Publishing requires a signed-in account` | `503` |
| `requireSessionUserId` (claiming anonymous workspaces) | A raw error, so a 500 | `503` |

`handleApiRequest` answers `UserLookupError` with 503 for every route. In the two handlers whose catch-all would have made it a 500 (`getWorkspace`, `getWorkspaceFile`), and in the publishing gate, `lookupFailedResponse` answers it the same way. Autosave already retries a failed save after its interval, so a 503 is retried; meanwhile the save status shows the message.

Left as they were, and why:
- **The admin checks** (`isAdminRequest`, and the two places that record which admin acted): a failure denies admin access, or records the action as the admin token. That fails closed, or only changes a log.
- **The server-rendered pages' header** (`getSsrUser` in `_worker.ts`): a failure draws the signed-out header for that page, and drops nothing.

**Wording for your approval** (new; the 503's message, which the copy form and the save status show): `Couldn't check who you are just now. Try again in a moment.` Approved 2026-11-30, and the security fix below kept (note 100, "Your answers").

Tests:
- `tests/auth/me-handler.test.ts`: a failed session lookup, and a failed user lookup, keep the cookie; no sessions table still drops it.
- `tests/auth/effective-id.test.ts`: a failed lookup throws `UserLookupError`; no sessions table still goes on as anonymous; an expired session whose revoke fails is no session.
- `tests/api/session-lookup-failure.test.ts` (new), through the router, each answering 503 with the message:
  - `POST /workspace`;
  - `GET /workspace/:id` and a file by its hash (inside the catch-alls);
  - a snapshot's save;
  - submit-for-review;
  - the publishing gate's own check;
  - and a stale cookie with no sessions table still creates as anonymous.

Checks: the changed API and auth files type-check under `--strict` with no errors, as before the change. The API Worker bundles (`wrangler deploy --dry-run`).

### A second fix, in its own commit: a header the database fails to check is refused

Not asked for. Found while fixing the above, so it's its own commit, for you to keep or drop.

**The hole.** `getEffectiveUserId` takes an anonymous person by their `X-User-Id` header. It refuses a header that names a real user, because real ids are public ("rule 3" in the file: `/u/:handle`, the public index). But when the database failed while checking the header, it trusted the header. So while that check failed, a request with a real user's id in its header was taken as that user: it could read, change or delete their workspaces.

**Now:** that failure refuses with the same 503.

**What it costs:** while the database fails, an anonymous person's requests get the 503 too, where they used to work. Their account can't be told apart from a real one until the check works again.

**Left as before:** with no users table (local dev with no migrations applied), or with no database bound, there's no account to impersonate, so the header is still taken.

Tests:
- `tests/auth/effective-id.test.ts`: a header the database fails to check throws; with no users table, the header is the anonymous id.
- `tests/api/session-lookup-failure.test.ts`: an anonymous `POST /workspace` the database fails to check answers 503.

### The code review of the two fixes

Approve, nothing critical. Taken, in a third commit:
- **In production, a missing users table is a fault,** never "no accounts": the header isn't trusted then, since the KV still holds real users' workspaces. "No such table" still means local dev only where `PRODUCTION` isn't set.
- **The publishing gate's read of the account** answers 503 when it fails, as its session check does, instead of a raw 500.
- **Tests:** claiming anonymous workspaces answers 503; the gate's failed account read answers 503; production with no users table refuses the header.

**After all three fixes,** the round trip passed 30/30 (`verify-3b-step8-results.json`): saves, copies, the snapshot, submit for review through the publishing gate, the admin's approval and Open as new workspace, all through the new checks. One run before it was stopped by wrangler's local proxy (note 100), with the owner's session cookie still there.

Not taken:
- **The admin checks** answer a failure as "not an admin" (403). They fail closed, as left above.
- **A `Retry-After` header:** autosave retries on its own interval.
- **`/me` rethrowing anything but `UserLookupError`:** its rule is never to answer 500.

## Next

Step 9, the release:
- one program through the CLI, VS Code and the playground, the outputs compared;
- the CHANGELOG, for your approval: it gathers the items in notes 92–99, among them 3a's no-worker fallback fix;
- the push, API first, on your go-ahead.
