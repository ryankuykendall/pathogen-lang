# 139. YAML import, step 4: the API

2026-12-10. Step 4 of note 135's plan. A workspace holds `.yaml` and `.yml` files as far as the shared rules and the API go. The playground still adds none, by a rule of its own, until step 5. Committed locally; nothing is pushed (decision 1: two pushes at the end, API first).

## Before and after

| | Before | Now |
|---|---|---|
| The API, given `data/settings.yaml` | Refused: `"data/settings.yaml": a workspace holds .pathogen files, data files (.json, …, .csv and .tsv), …` | Stored as a data file: saved, loaded, copied and stored by itself as sent, up to 5 MB |
| What a workspace holds, as messages say it | `data files (.json, .geojson, .topojson, .fold, .csv and .tsv)` | `data files (.json, .geojson, .topojson, .fold, .yaml, .yml, .csv and .tsv)`, the docs' sentence (docs/workspace-files.md) |
| The playground: an upload, a project's import, New data file…, the upload picker | Refused YAML, by the shared rules | Still refuses it, by its own rule (`NOT_YET_IN_THE_PLAYGROUND`), until step 5 |
| The API's bundle | | Checked by a test: no YAML library, no reader of any kind, no evaluator |

## What changed

- **`src/data/data-extensions.ts`:** `DATA_EXTENSIONS` is now the whole table. The set that left YAML out of every workspace (step 2) is gone. `src/workspace/files.ts`, which the API Worker and the playground share, holds YAML as a data file, with a data file's 5 MB.
- **The API needed nothing else.** A YAML file is kind `data`, and everything that carries data files already carries it: a load sends its text within the 2 MB budget data files share, and the rest by hash; a copy; a file stored by itself; a snapshot; a visitor's source. The API doesn't read a YAML file, as it doesn't read a JSON file: a file with a mistake is stored as sent, and its import says what's wrong.
- **The playground's interim rule** is one set in `playground/services/workspace-files.ts`, read at every way a file comes in:
  - `canHold` (an upload, a dropped folder, a project's `.zip`);
  - `dataExtensions()` (New data file…, whose typed `settings.yaml` would otherwise have made a YAML file starting `{}`);
  - `pickAccept` (Upload files…'s picker).

  Step 5 removes the set. A file left out gets the sentence above, which names YAML: a sentence that's wrong for a step, never pushed alone, as SVG import's step 5 did.
- **VS Code's pins** (`tests/data-import-vscode.test.ts`, `tests/svg-import-vscode.test.ts`) now compare its copy with the whole table, less YAML by a named filter until step 6. Note 137's review found the old pin couldn't notice the gap. It now names the gap: step 6 removes the filter, and the pin then fails until VS Code's list has YAML.

## Checks

| Check | Result |
|---|---|
| `tests/api/workspace-data-files.test.ts` (5 new) | `.yaml`, `.yml` and `.YAML` saved, loaded and copied as sent, sizes in UTF-8 bytes; a file with a mistake stored as sent; a new empty file created, loaded, and one stored by itself and saved by its hash; 5 MB saves, a byte more is refused naming the file; never a program |
| `tests/api/api-bundle.test.ts` (new) | The Worker bundled from `api/src/index.ts`: it holds `src/workspace/files.ts` and `src/data/data-extensions.ts`, and no YAML library, YAML, JSON or CSV reader, SVG reader or evaluator. Fails with the YAML reader imported into `data-extensions.ts` (tried: 74 files) |
| `tests/playground-yaml-not-yet.test.ts` (new) | Every way in leaves YAML out, beside a JSON file it takes; the set is exactly the table's YAML extensions |
| The running dev API (`verify/yaml-import/api-round-trip.ts`, results in `step4-api-round-trip.md`) | The docs' two YAML files, a `.yml` with non-ASCII text, a 2.1 MB file past the load's budget (deferred, read by hash as `text/plain`) and a JSON file: a load, a save by hash, a copy and its load, each file compared by SHA-256, size and stored hash; a YAML file over 5 MB refused. Every check passed; both workspaces deleted |
| Full suite | 11,826 pass, 0 fail; then two lint fixes in the new test |
| Lint, type checks | Clean on changed files; 84 and 3 errors, the ones from before |

## The code review

| Point | Done |
|---|---|
| A YAML file left out of an upload gets the sentence of what a workspace holds, which names YAML | Kept for this step, as SVG import's step 5 kept it: never pushed alone, and step 5 takes the file instead. A wording of its own would need your approval and go at step 5. The test now asserts the reason, so it's explicit; the comment that quoted the old list is corrected |
| Every way in reads the rule: uploads, dropped folders and a project's `.zip` (`canHold`), New data file… (a typed `.yaml` is refused, and its message lists no YAML), the picker. Rename keeps a file's extension (`x.yaml` typed becomes `x.yaml.json`); Duplicate and Move work on files already there | Nothing to change |
| A YAML file already in a workspace (made through the API) opens and works, but looks like JSON: the braces icon (`file-icons.ts`), and JSON's colours and bracket closing in the editor (`code-editor-pane.ts` `_dataExtensions`) | Step 5's, listed below |
| The bundle test bundles as wrangler does but for its `workerd` condition | Added |
| The API treats files by kind, never by format: snapshots, publication, the review and a visitor's source need nothing for YAML. `error-place.ts` now places a message that names `data/x.yaml line 3, col 2` in its file, as wanted | Nothing to change |

**What step 5 must change for YAML,** beside its plan: the tree's icon (`file-icons.ts`), the editor's language and its bracket closing (`code-editor-pane.ts`), the read-only viewer and View source (a published page's viewer, `snapshot-viewer-files.ts`, takes any data file as JSON's), a new file's text (`planNewDataFile`: empty, not `{}`), New data file…'s list and order, and removing `NOT_YET_IN_THE_PLAYGROUND` with `tests/playground-yaml-not-yet.test.ts` turned round.

## Next

Step 5: the playground. YAML's colours, New data file…'s entry in your order, the read-only viewer and View source, the large-file limit measured in the page with the worker's heap peak at the 5 MB gate. Its last commit removes `NOT_YET_IN_THE_PLAYGROUND` and turns YAML on. Mockups v1 are approved; the screens go beside them on a gallery page.
