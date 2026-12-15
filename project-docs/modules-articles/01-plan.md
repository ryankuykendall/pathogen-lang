<!-- Saved from the plan-mode session of 2026-12-11, as you approved it. Later rounds go beside it as new files. -->

# Plan: articles on modules, files and data, and what they open up for domains

## Context

The modules, data and files effort (2026-10-26 to 2026-12-11, `project-docs/modules/` notes 01–143) is live on pathogen.studio: modules, several files in a workspace, JSON/CSV/TSV/YAML data files, font files and SVG import. Nothing on the blog covers any of it; the newest post is from 2026-10-20.

The domain survey (`project-docs/domain-survey/04-synthesis/`) ranked **modules #1** by reach (about 26 domains, 3 gated) and **data import #4** (about 18 domains, 5 gated), and said "modules should precede kit-building". Both gates are now cleared in the web app, so this is the first point where a domain kit can be written as a module and fed from a data file.

**Outcome:** two blog series and a closing status article, with screenshots of the web app's new workflows, and domain projects a reader can open in the playground with every file.

Your decisions (2026-12-11): the eight domains below; web app first, with the CLI and VS Code article held until the npm and `.vsix` release; blog samples must support several files.

## What gets published

| | Series | Posts |
|---|---|---|
| A | Feature tour (working title **"A Program Is a Set of Files"**) | 5 now, 1 held |
| B | Domains (working title **"A Kit and a Table"**) | 8 |
| C | Status article against the survey | 1 |

### Series A: the feature tour

Each post ladders from one bare mechanism to a finished workspace, with screenshots, and links its docs page.

| # | Post | Covers | Screenshots | Docs |
|---|---|---|---|---|
| A1 | Move a fn into a module | `module;`, `export`, `import { }` and `* as`, imported fns draw with your pen, imported values are fixed, an error in another file | tree and tabs; the error panel naming another file | `modules.md` |
| A2 | Files in a workspace | the tree, tabs, the main, the program list, adding, uploading, renaming and moving (imports rewritten), the phone layout, download and "a workspace from a project", snapshots and publishing with every file, the 20-file limit | the most of any post | `workspace-files.md`, `snapshots.md`, `publishing.md` |
| A3 | Data files: JSON, YAML, CSV | import by a name, column types, `with { }` hints, the sheet view, hover and completion from the data, the YAML unquoted-colour trap | the sheet; hover on a column; New data file | `data-import.md` |
| A4 | Font files | upload, `@font "./fonts/…"`, the font view, what a public copy leaves out | the font view; the picker | `fonts.md`, `workspace-files.md` |
| A5 | SVG import | the document value, `querySelector`, `toPathBlock()`, paint, the SVG view, what isn't read, the editor's warnings | the SVG view; a warning's underline and hover | `svg-import.md` |
| A6 | **Held until the release:** one project in the CLI and VS Code | `pathogen.json`, `entryPoints`, the VS Code program chip | VS Code | `projects.md`, `cli.md` |

### Series B: the domains

One template for every post: the chore as the domain does it today (from its survey profile) → the project's files (a tree screenshot) → the kit, a `module;` file → the table, a data file → the finished piece → **"Still missing"**, the gates the survey lists that haven't shipped. Every project opens in the playground whole.

| # | Domain (survey id) | The kit (module) | The table and other files | Still missing, said plainly |
|---|---|---|---|---|
| B1 | Laser flat-pack (A1) | finger and tab-slot joints | `materials.csv`: thickness, kerf | physical units, DXF, nesting |
| B2 | Packaging dielines (A5) | box styles (mailer, tuck-end), cut and crease line classes | `board.yaml`: caliper | units, DXF |
| B3 | Origami crease patterns (C1) | molecules (waterbomb), mountain and valley line styles | a crease pattern as JSON (check whether a FOLD file reads once renamed `.json`) | validity checks |
| B4 | Cross-stitch charts (B2) | alphabet and border motifs, chart symbols | `threads.csv`: a thread palette | photo-to-chart (raster images are out of scope), multi-page PDF |
| B5 | Music education (D2) | fretboard and chord box; builds on "The Fretboard Is a Formula" | `chords.json` | multi-page PDF |
| B6 | Weaving drafts (B4) | structures (twills), the drawdown | `yarns.csv` | WIF isn't read (text imports are struck); convert to JSON |
| B7 | Event stationery (C6) | die-cut edges (scallop, wave) | `guests.csv`, a font file, `ornament.svg` | a file per guest (CLI batch), pagination |
| B8 | Personal data art (E1) | route and frame styles | `route.json` (GeoJSON as plain JSON, no projections), `order.yaml` | HTTP, GPX, batch per order |

B1 and B2 share ground, so B1 is about joints and thickness and B2 about style families and line classes.

Heraldry (E5) was offered and set aside for higher-scoring kit domains (your answer, 2026-12-11); kirigami, PCB front panels, scientific figures and RC ribs were candidates not chosen.

### C: the status article

What the survey asked for (in plain words, not its internal scores), what shipped, what's still gated (units, multi-view export, machine formats, CLI batch, number and date formatting), what's out of scope (raster images, text-format readers), and how a kit is shared today (download a workspace, or "Open as new workspace" from a public page; importing another workspace's module isn't built). Every claim is checked against `docs/` and the code, not the survey, which is from 2026-08-30.

## Step 0: what the blog needs first

**0a. Blog samples with several files** (your request; today each embed is one program).

| | Today | After |
|---|---|---|
| A sample | one `.pathogen` file in `samples/postN/` | also a folder `samples/postN/<name>/` with `main.pathogen` and its modules, data, SVG and font files |
| The embed's code panel | one file | the file list in `<source-files>`, as the snapshots page shows it |
| `compile:samples` | each `.pathogen` file alone | a folder's `main.pathogen` only, imports read from the folder |
| Open in Playground | code and font files | every file, its folders and its program list |

- `scripts/build-blog.ts` (`processMiniWorkspaceTags`): for a folder sample, write its files for the component. Small text inline; fonts and large files by address, as `data-fonts` does. Keep the main's `<code>` child as the fallback. New `scripts/lib/sample-files.ts` beside `sample-fonts.ts`, with the same path rules (plain paths, no `..`, the blog's own addresses only).
- `playground/components/blog/mini-workspace.ts`: read the files into the existing `sourceFiles` property; `_getImportState` carries them.
- `playground/components/views/new-workspace-view.ts`: reuse the project path from 2g (`createWorkspace` with `files`, `fonts`, `folders`, `entryPoints`) and `utils/sample-fonts.ts`'s checks.
- `scripts/compile-samples.ts` (`findSamples` is one level deep), `validate-samples.ts`, `format:samples`, `compile-bbwp.ts`: take folder samples.
- Mockups first, as for any playground change: a screenshot set of a blog embed with a file list (light, dark, phone) in the bbwp gallery through `project-docs/modules/mockups-bbwp.ts`, for your review before wiring. Storybook entry updated.
- `website/blog/CLAUDE.md`: the pipeline section updated (its `code-data` description is already stale, note 59).

**0b. Screenshots in posts.** The two posts with screenshots keep PNGs in `website/blog-static/` in one theme. Confirm how the build serves them, then reuse the docs' image handling (`scripts/lib/doc-images.ts`, `playground/utils/doc-image-css.ts`) so a post's screenshot has a dark version. If that proves more than a small change, light only.

**0c. A home for the paper trail:** `project-docs/modules-articles/` with this plan, synopses, shoot scripts, the friction log and `reviews/`.

## Per post: the blogging playbook (`website/blog/CLAUDE.md`)

1. **Synopsis** of about 250 words, for your review. All synopses for a series come in one batch. Before each domain synopsis, re-check the profile's community section and any figure quoted (web search); the profiles are a dated snapshot.
2. **Samples:** written, `format:samples`, `compile:samples -- --post=N`, BBWPs, `validate:samples`. Domain kits live in the sample's folder as modules, not as built-ins.
3. **Screenshots:** one `shoot-<slug>.ts` per post, modelled on `project-docs/modules/verify/shoot-2e-step7-workspace-files.ts`, on the dev stack against a throwaway workspace made from the sample's own folder. Each set gets a gallery page. Each screenshot is listed in the post's header comment so it's retaken when that UI changes.
4. **Draft**, following Voice and Audience: a Prerequisites callout, "module" never "library", jargon translated once, gotchas early.
5. **Agentic review** (content-reviewer, 3–4 items per message, dispositions in `reviews/`); you see the outcome before anything is committed.
6. **Publish:** `build:website:dev`, then `check-links`; posts in a series get consecutive dates; commit on main.

**Friction log.** As in the Cutting Room series, each domain project records what was awkward. A bug is fixed with a test; anything larger goes to `project-docs/modules/backlog.md`.

**Your uncommitted blog output** (`blog-content.js`, `website/blog-static/*`) is handled as in note 110 step 5h: saved first, the rebuild compared against it, and only this work's hunks staged.

## Order

1. Step 0 (0c, then 0a's mockups, 0a, 0b).
2. Series A synopses → A1–A5, written and published in order.
3. Series B synopses → B1–B8. Proposed order: B5, B6, B4, B7, B1, B2, B3, B8 (fewest caveats first).
4. C, after the last domain post, so it can cite them.
5. A6 when the release is out.

## Verification

- **Step 0:** unit tests beside `tests/blog-sample-fonts.test.ts` and `tests/playground-sample-fonts.test.ts`; a verify script on the dev stack: the static page and the SPA route show the file list, Open in Playground → Create makes a workspace holding every file that draws with no error; before and after screenshots of an existing one-file post show no change; the rebuilt blog output differs only where expected; `npm run test:run` and `npm run typecheck:playground`.
- **Each post:** `npx vitest run tests/docs-examples.test.ts`; samples formatter-clean and validated; each sample project gives the same drawing from the CLI, the playground and the VS Code preview; the post read at `localhost:3000/blog/<slug>` in light and dark and on a phone width; every embed's Open in Playground tried; `check-links` after a fresh website build.
- **Facts:** each feature claim checked against its `docs/` page; each "Still missing" line checked against the code.

## Assumed, change at approval

- Series titles are working titles.
- The status article names domains and gates, not the survey's scores.
- Dark versions of screenshots, if 0b stays small.
- Thirteen posts now, one held.

## Your answers

- 2026-12-11: approved as written.
