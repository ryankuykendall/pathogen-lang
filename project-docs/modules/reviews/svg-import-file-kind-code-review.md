# Code review: the `svg` file kind and the API (step 5)

2026-12-04. The code-reviewer agent read the uncommitted work (`src/workspace/files.ts`, `website/api/workspace-store.ts`, `router.ts`, `src/svg-file/value.ts`, `playground/services/workspace-create.ts` and the tests) and ran the new API tests. Its verdict: no server-side bug; approve once the upload check can't throw.

## Findings and what was done

| # | Finding | Done |
|---|---|---|
| 1 | `svgFileProblem` passes on anything the reader throws that isn't its own error, and an upload's message would then be an exception | Guarded: anything else gives `can't be read as an SVG file.` And tested that it never comes to that: 60 damaged copies of each of the 15 real files (pieces lost, doubled, swapped, cut short, stray `<` `&` `]]>` and a NUL), 900 in all, and ten hostile files. Every refusal is the reader's own, with its place |
| 2 | A snapshot's `program` is checked to be one of its files, not to be a `.pathogen` file: it could name an SVG file (or, before this step, a data file) | Fixed: `"program" names "art/plate.svg", which isn't a .pathogen file.`, in the entry points' words. A name of no kind a workspace holds is still left to the files' own check, which an existing test (`__proto__`) relies on. Tested with an SVG file and a data file |
| 3 | `satisfies Record<FileKind, number> as Record<FileKind, number>`: the `as` looks redundant | Kept: `LIMITS` is `as const`, and without the `as` each limit's type would be its own number. It does fail to compile with a kind missing, which was the point |

## Asked and answered

- **Is an SVG file ever served as something a browser would run?** No. Every route that serves a stored file (`/workspace/:id/file/:sha256`, `/snapshot/:id/file/:sha256`, `/approval-source/:id/file/:sha256`) sends the type it was stored with, or `text/plain`, with `nosniff`. A text is always stored as `text/plain; charset=utf-8`; the type is never taken from the path's extension. The routes that send `image/svg+xml` send Pathogen's own drawings, not a user's files. Tested with a file that holds a `<script>`.
- **Can an `.svg` path name a font, or a font path an SVG file's text?** No: both are refused, as for any text and any font. Tested.
- **A copy of a workspace with large SVG files:** a file past the text budget is copied blob to blob and keeps its type. Twenty 5 MB SVG files copy six at a time, about 30 MB held at once, as data files do.
- **The diff a reviewer sees** compares hashes and sizes and reads no text, so an SVG file needs nothing there.
- **A visitor's source** withholds only fonts, as designed.

## What the playground does today with a workspace that holds an SVG file

Only a workspace made through the API can hold one before step 6. Read, not run:

- **Nothing is lost.** A load keeps the file's text (a deferred one is read by its hash); a save sends it back as text under the same path.
- **It's shown wrongly:** it can be the file that opens, it counts as a program, and it has a program's icon. That is step 6's list (`verify/svg-import/file-kind-branches.md`).

## Checked and found sound

- `inlinedHashes`, `filesWithText` and `filesToShow` all use the one rule, so an SVG file is never sent as an empty text.
- Every reader of a kind's size limit finds one for `svg`.
- The create that leaves large files for after uses the engine's rule, with a fallback for an older library.
