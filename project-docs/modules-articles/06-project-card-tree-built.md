# 06: the project card's files as a tree, built

2026-12-12. Your answers to note 05: "folders first, and the tree for all three".
Not committed.

Gallery page, each screen beside its mockup:
`website/bbwp/2026-12-12-10:00:00--modules--project-card-tree-built.bbwp.html`

## Before and after

| | Before | Now |
|---|---|---|
| A file's row | its whole path (`parts/gears.pathogen`) | its name, under its folder's row; the whole path on hover |
| Order | by kind: programs, modules, data, SVG, fonts | the Files panel's: folders by name, then files by name |
| An empty folder | counted in the head only | a row that says "empty" |
| `pathogen.json` | last, when the workspace writes it | the same |
| Where | a blog sample, a project folder, a `.zip` | all three: it is one card |

Unchanged: the head, the foot, the "main" and "new" badges, the kind word after a
module, data, SVG or font file, and the note under a program the project's
`pathogen.json` doesn't list.

## What changed

- `docs/workspace-files.md`, "A workspace from a project": the sentence on what
  the page lists now says it's a tree in the file tree's order. Written first.
- `playground/components/views/new-workspace-view.ts`: `projectRowsHtml(plan)`
  makes the rows from `utils/file-tree-rows.ts` (`treeRows`), the same function
  the Files panel and the code panel order their rows with, so the three can't
  drift apart. Each row has `aria-level` (a list's item may say its level) and
  its whole path as its `title`.
- `new-workspace-view.css`: 22 px a level; the folder's icon in the quiet colour.
- Tests: `playground-new-workspace-import` (the order, levels and paths; a
  folder in a folder; names sorted with numbers by value), `playground-font-import-card`,
  `playground-sample-files`.

## Checked

- `verify/card-tree/verify-card-tree.ts` on the dev site, light and dark, nothing
  put into the page: 21 checks, all pass.
  - a sample (the gear train, and a larger one), also at phone width;
  - a `.zip` with its own `pathogen.json`, an empty folder and an unlisted program;
  - the same project picked as a folder;
  - the workspace made from the `.zip`: its Files panel has the card's rows in
    the card's order at the same levels.
- The three test files: 35 pass. The full suite: see the session's report.
- `npm run typecheck:playground`: the same three errors as before, in
  `svg-preview-pane.ts` and `font-loader.ts`; none in a changed file.

## To know

- **The main is no longer first.** With folders first it sits among the top-level
  files, after the folders, by name: in the larger sample `lid.pathogen` is above
  `main.pathogen`. The badge marks it and the foot names it. This is what order A
  showed in the mockups.
- **`verify/0a/verify-0a.ts`** expected the old rows; its list is updated but the
  script hasn't been run since (it needs the temporary post). Its screenshots in
  `verify/0a/` are note 04's, left as they were.
- **The docs sentence needs the agentic review** before it's committed, as every
  docs change does.
- Each run leaves one signed-out workspace (`flat-pack-box`) in the local dev
  API's state.
