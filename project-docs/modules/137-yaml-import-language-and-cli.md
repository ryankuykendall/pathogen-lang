# 137. YAML import, step 2: the language and the CLI

2026-12-10. Step 2 of note 135's plan. A program imports a YAML file and the CLI reads it. Workspaces don't hold YAML files yet: the API from step 4, the playground from step 5, as the plan says. Committed locally; nothing is pushed.

## Before and after

| | Before | Now |
|---|---|---|
| `import shop from "./data/shop.yaml";` in the CLI | `isn't a file Pathogen can import` | The file's value. The docs' gears example draws what `gears.json` draws; the shop example gives the values the docs give |
| A `.yml` file | The same | Read as a `.yaml` file |
| A mistake in a YAML file | | Each of the docs' 15 YAML Errors rows, word for word, with `imported from main.pathogen line 2` |
| `with { … }` on a YAML file | | `A YAML file takes no hints. Remove with { … } from this import.` |
| The can't-import message | JSON, CSV and SVG files | `… JSON files (.json, .geojson, .topojson, .fold), YAML files (.yaml, .yml), CSV files (.csv, .tsv) and SVG files (.svg).` |
| Completion after `with {` on a JSON, YAML or SVG file or a module | The six CSV hints, though none applies | Nothing |
| Hover on `import` | "a data file (JSON) by a name" | "a data file (JSON, YAML or CSV) or an SVG file by a name" |
| What a workspace holds | | Unchanged: no YAML until steps 4 and 5 |

## What changed

- **One table** (`src/data/data-extensions.ts`): `.yaml` and `.yml` read as `yaml`. A new `takesHints(format)`, true for CSV and TSV only, replaces the checks for "JSON or SVG" in the loader, the data check and the editors' caches. So a fourth format with no hints needs no new branch.
- **What a workspace holds** comes from `DATA_EXTENSIONS`. That list leaves YAML out until steps 4 and 5, by one set named for the steps. Everything the language reads goes by the table itself.
- **The loader** reads a YAML file with the step 1 reader, caches it as JSON is cached, and gives YAML its own message for hints.
- **A whole-file message that needs a colon.** An SVG file's whole-file messages read on from its name: `art/plate.svg isn't an SVG file: …`. YAML's one, `its aliases add more than 1,000,000 values. …`, follows the name and a colon, as the docs show. The load error carries which it is (`standsAlone`), and the one formatter every tool uses writes the colon.

## Found by running the docs' Errors rows

Each YAML row of the docs' Errors table was run through the CLI as written. Three rows came out in the library's words, or in the wrong words, because inside a list item the library reports these mistakes under other codes:

| Written | Was | Now |
|---|---|---|
| A list item's key indented with a tab | `there's text after the closing quote. …` (there's no quote) | `a tab indents this line. YAML indents with spaces.` |
| A list item's key out of line with the others | `YAML can't read this: Sequence item without - indicator.` | `this key isn't lined up with the keys above it. …` |
| `radius:4` in a list item | `YAML can't read this: Implicit map keys need to be followed by map values.` | `YAML can't read a key on this line. …` |

The quote message now needs a quote before the text it's about. Each case has a test in the reader's tests.

## Checks

| Check | Result |
|---|---|
| `tests/data-import-yaml-cli.test.ts` (new, 22) | Reads the docs page itself: its gears and shop examples and its 15 YAML Errors rows, through the CLI. A row reworded on the page and not in the code fails |
| `tests/yaml-reader-bundle.test.ts` | Now also bundles `tsup.config.ts`'s own browser-global and worker entries, with their plugins, and runs a check of a YAML file in each with nothing of Node's. Taking the plugin out of the worker entry fails it (tried) |
| The CLI as npm ships it | `npm pack`, installed into a scratch folder, `pathogen` run from the install: the shop example's values, and a mistake's message. `yaml` resolves as the package's own dependency |
| Completion, hover | Tests for hints on each file type, and the hover's words |
| Full suite | 11,796 pass, 0 fail (an earlier run had one timing failure in the playground's SVG file view, which this step doesn't touch; it passed alone and in this run) |
| Lint, type check | Clean on changed files; the type check's 84 errors are in files this step doesn't touch, as in step 1 |

No new built-in names (note 135, decision 10): there's nothing to check for collisions.

## The code review

| Point | Done |
|---|---|
| VS Code's own list of data extensions (`packages/vscode-pathogen/src/data-files.ts`) leaves YAML out. A YAML file a program imports isn't watched, so saving it doesn't redraw the preview. The test that pins that list compares it with `DATA_EXTENSIONS`, which now leaves YAML out on purpose, so it can't notice | Step 6 is VS Code's, as planned: the list, the watcher's glob, and a pin against the full table rather than `DATA_EXTENSIONS`. Until then, VS Code reads a YAML import (the language server knows the format) but doesn't redraw when the YAML file alone changes |
| The colon form of a whole-file message was tested only in the CLI | `tests/data-import-yaml-editors.test.ts`: the editors' underline on the import gives `data/gears.yaml: its aliases add …`, and a mistake at its place gives its line and column |
| The tab rule takes any error on a line indented with a tab, outside flow collections | Kept: a tab in a block's indentation is always a mistake, and the first one on that line |
| A comment in `data-extensions.ts` said three names leave the same things out | It now points at the set that leaves YAML out for now |
| Checked and fine | Every map keyed by format is exhaustive (the type checker would say); the playground's format branches fall back to JSON's handling; the language server's and the CLI's file listings use the full table

## Next

Step 3: the editors' engine. Hover, completion and the underline on YAML data, beside JSON's, and the large-file hook in the graph the page builds.
