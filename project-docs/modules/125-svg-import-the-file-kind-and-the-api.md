# SVG import: the file kind and the API (step 5)

2026-12-04. Step 5 of note 118's plan: a workspace can hold an SVG file as far as the shared rules and the API go, and everything that carries a workspace's files carries it. The playground still refuses `.svg` at every way in, by its own rule (`canHold`), until step 6 turns it on: so nothing a person can do has changed yet.

## Before and after

| | Before | Now |
|---|---|---|
| A save naming `art/plate.svg` | Refused: not a kind a workspace holds | Stored, as text |
| Its kind | None | `svg`, a kind of its own beside `pathogen`, `data` and `font` |
| Its limit | — | 5 MB, counted in the workspace's 50 MB and 20 files |
| As an entry point | — | Refused: `"entryPoints" lists "art/plate.svg", which isn't a .pathogen file.` |
| A load, a copy, a snapshot, the review screen, a public page's source | — | Each has the file's text, or for a large one its hash to read it by. Compared by hash |
| "A workspace holds…" | `.pathogen` files, data files and font files | The docs' sentence, with `SVG files (.svg)` |

## The one thing that would have gone wrong

The API decided what to send by asking "is it a program, a data file, or a font?". A fourth kind fell through to "send its text", and its text was never read: **every answer would have carried an SVG file as an empty text.** A load, a copy's answer, a snapshot's files, a workspace started from a snapshot, the review screen and a public page's source all go through the same two functions.

- Open as new workspace would have made the copy with an empty SVG file, for good.
- Download workspace would have zipped an empty file.
- A reviewer would have checked a program against an empty SVG file.
- The playground's own check for "a file that came without its text" doesn't catch an empty text.

Found by a search of every place that asks a file's kind, before the kind was added. The fix is one rule, `isCarriedAsData` (`src/workspace/files.ts`): a data file and an SVG file travel the same way. A test checks that no answer ever has an SVG file with neither its text nor `deferred`.

A second one of the same sort: the size limits were written as `{ … } as Record<FileKind, number>`, which compiles with a kind left out, and a kind with no limit reads as "no limit". It now fails to compile.

## What was built

| File | What |
|---|---|
| `src/workspace/files.ts` | The kind `svg`; `.svg` → `svg`; allowed; 5 MB; `isCarriedAsData`; the docs' sentence for what a workspace holds |
| `website/api/workspace-store.ts` | A load's text budget (2 MB) is shared by data files and SVG files, in path order; past it a file is deferred by its hash |
| `website/api/router.ts` | A text stored on its own (`PUT /workspace/:id/file`) is capped at the larger of the two 5 MB limits |
| `playground/services/workspace-create.ts` | A new workspace with several large SVG files (Open as new workspace, a project) sends them after the create, as it does data files, so its body stays under 24 MB |
| `src/svg-file/value.ts` | `svgFileProblem`: why a workspace leaves an SVG file out as it comes in, for step 6's uploads |

## Decisions I made, for you to confirm

1. **The API doesn't read an SVG file as SVG.** It stores the text it's sent, as it does a data file's. The check the docs describe ("An SVG file is checked as it comes in") runs in the playground, in step 6, with the reader. Reasons: the reader would add to the Worker's bundle and run on its CPU budget for a 5 MB file; and nothing depends on it for safety, since only our reader ever reads the file and its picture is drawn as an image. A file that isn't SVG, saved through the API by another client, fails at its import with the usual message. Note 118 left this open ("the API's bundle (if it needs the check)").
2. **Served as plain text, always.** An SVG file's text comes back as `text/plain` with `nosniff`, from every route, as a data file's does: never as `image/svg+xml`, which a browser would run scripts in.
3. **One text budget for data files and SVG files.** A load sends 2 MB of them in all, in path order; the rest come deferred. Not 2 MB each: the limit is there for the Worker's memory.
4. **A visitor gets an SVG file as they get a data file** (your answer 5 on note 116): its text on a public page's source, not withheld as a font is.
5. **`.svgz` isn't held.** Only `.svg`, in any letter case.
6. **An upload's reason is the import's own sentence, after the file's name.** `notes.svg isn't an SVG file: its first element is <html>, not <svg>.` (the docs' example), `plate.svg line 4, col 3: </g> closes a <path> that's still open.` A mistake inside a shape (bad path data, a `%` length) doesn't keep a file out: the file comes in, and the import says so when that shape is read.

## Wordings

All from the docs or already in use. The one sentence that changed:

| | |
|---|---|
| Before | `a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .csv and .tsv) and font files (.ttf, .otf, .woff and .woff2).` |
| Now | `a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .csv and .tsv), SVG files (.svg) and font files (.ttf, .otf, .woff and .woff2).` |

Until step 6, the playground gives this sentence as its reason for refusing an `.svg` file, which reads wrongly. It isn't pushed in that state.

Two new ones, from the code review:

- A snapshot whose program is an SVG file or a data file: `"program" names "art/plate.svg", which isn't a .pathogen file.` (the entry points' words; before, a snapshot could name a data file as its program).
- An upload's reason if the reader ever fails in a way it doesn't name: `can't be read as an SVG file.` Tests on 900 damaged copies of the real files never reach it.

One existing message to look at in step 6: when a visitor's Open as new workspace can't read a deferred file, it says "its larger data files couldn't be read yet". A large SVG file is now one of them.

## Checks

- **Tests:** `tests/api/workspace-svg-files.test.ts` (14: save and load, the limit, never a program, the shared budget, a copy, a text stored alone, the reviewer's and a visitor's source); a snapshot naming SVG files, and a workspace started from it (`tests/api/snapshots.test.ts`); the kind, its limit and the sentence (`tests/api/workspace-files.test.ts`); the upload check against the docs' message and an import's (`tests/svg-file-upload-check.test.ts`); the create past its cap, and the playground's readers of deferred files.
- **The dev stack, by hash** (`verify/svg-import/api-round-trip.ts`, `step5-api-round-trip.md`): a workspace with the docs' plate, a real Inkscape export and a 2.3 MB file, through a load, a save by hash, a copy and a load of the copy. Every file came back with the hash it was sent with; the large one deferred and read as `text/plain`; one over 5 MB refused. Both workspaces deleted afterwards.
- **The API's bundle** (`verify/svg-import/measure-api-bundle.ts`): 206,293 bytes; the SVG reader isn't in it.
- **The deploy trigger** already watches the files changed (`src/workspace/**`, `src/data/data-extensions.ts`).
- **Code review:** no server-side bug; two things done from it (`reviews/svg-import-file-kind-code-review.md`).

## Left for step 6, found by the same search

The playground treats anything that isn't a data file or a font as a `.pathogen` file. Once it holds an SVG file, each of these needs the new kind; none can be reached today, since it refuses the file:

- **Would break:** an upload or a project with an SVG file is refused whole (the file is taken for a program and put among the entry points); Rename turns `logo.svg` into `logo.svg.pathogen`.
- **Would mislead:** the file shows as a program in the tree, the program chip and the tabs; it opens in the Pathogen editor and can be typed in; Format Document runs on it; a mistake in it isn't placed in its file; import-path completion leaves `.svg` out.
- **Needs its icon and view:** the tree, the tabs, the import card, the snapshot and review viewers and View source.

The full list, with file and line: `verify/svg-import/file-kind-branches.md`.
