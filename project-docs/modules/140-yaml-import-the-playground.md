# 140. YAML import, step 5: the playground

2026-12-11. Step 5 of note 135's plan. The playground adds, colours, checks and shows YAML files: the editor, the read-only viewer (a snapshot's page, a published page's View source), New data file…, uploads and a project's import. The page gates are measured in the real page, and the page's large-file limit is set from them: **200 KB** (it was a placeholder of 250 KB). Committed locally in two commits; nothing is pushed (decision 1: two pushes at the end, API first).

## Before and after

| | Before | Now |
|---|---|---|
| A YAML file in the playground | Refused everywhere by an interim rule (`NOT_YET_IN_THE_PLAYGROUND`, step 4) | Added by an upload, a project's import, the picker and New data file…; the interim rule is gone |
| Its colours | None (the step 4 build had no YAML language) | `playground/utils/cm-yaml-language.ts`: keys, values by what YAML 1.2 reads them as, comments, anchors, aliases, tags and `<<`, `\|` and `>` blocks; in the editor, the viewer and View source |
| Enter and Tab in a YAML file | | Enter keeps the line's indentation, two more after a key with no value; Tab indents with spaces (YAML forbids tabs) |
| New data file…'s list | `.json, .geojson, .topojson, .fold, .csv, .tsv` | Your order: `.json, .csv, .tsv, .yaml, .geojson, .topojson, .fold`, with "YAML: settings and lists, written for people". `.yml` typed is kept |
| A new file's text | `{}` for any but CSV and TSV | `{}` for the JSON formats; CSV, TSV and YAML start empty (an empty YAML file reads as `null`) |
| The page's large-file limit (`PAGE_YAML_READ_LIMIT`; docs/data-import.md "Past about … KB") | 250 KB, a placeholder | 200 KB, measured below; the docs say "about 200 KB" |

## The page gates

Scripts and numbers in `verify/yaml-import/`: `page-gates.ts` → `step5-page-gates.md` and `.json`; `page-gates-near.ts` → `step5-page-gates-near.json`. Chrome (puppeteer) against the dev playground.

| Gate (note 135) | Result |
|---|---|
| **The large-file size**: the largest YAML file the editors read on the page in under 100 ms | The first read of a file (cold): list-shaped 200 KB in 91 ms, flow style (`- { … }` lines) 99 ms, settings 38 ms; 250 KB takes 106 and 115 ms. Later reads of the same text are kept by the page: 1 to 2 ms (`page-gates-near.ts`, which times each `resolveModules` while an import line is typed). **Limit set at 200 KB.** |
| **Reading a 5 MB file in the worker**: its time, and the heap at its highest (your answer 2 on note 136) | A list of 5 MB: about 2.0 s, heap at its highest 407 to 422 MB. Settings of 5 MB: 0.7 s, 128 to 130 MB. **After a collection the worker keeps 1 MB**: the peak is the library's garbage, freed when the engine needs room. **No worker limit added**: the file is already capped at 5 MB by the workspace, the read is off the page, and nothing is kept. |
| **Depth in a worker**: the library's stack limit falls past our 100 | Nesting 101 deep and 100,000 deep (flow) both give our message, "this is nested more than 100 deep…", in 26 and 171 ms; no stack error. |
| **Typing beside a 5 MB YAML import**: no long task over 100 ms | No long tasks at all while typing (the page doesn't read it: past the limit). Opening the workspace has one long task, 131 to 140 ms, the page's start, as with any workspace. |

The run also met a dev-server crash: thirty fresh home pages in a row brought wrangler's Pages server down with an empty error. The gates now load a small static file of the site instead; the stack was restarted, and nothing in the product was involved.

## The screens

Gallery page: `2026-12-10-21:30:00--modules--yaml-import-step5-built-vs-mockups.bbwp.html` (localhost:3001/website/bbwp/), each screen beside its mockup in v1, light and dark. Made by `verify/yaml-import/step5-shoot.ts` on the real dev playground with nothing put into the page; its **32 checks all pass**, in both themes, with no page errors:

- 1a: the YAML file's colours (a comment, a number, a string each their own; the anchor, `<<` and the alias in the mark colour); Enter after `gears:` gives two spaces, Tab adds spaces, and undo restores the file.
- 1b: hover, `data/gears.yaml · an object with 2 keys: defaults, gears`.
- 2a: a tab on line 3: the line is marked as typed, and the panel says "a tab indents this line. YAML indents with spaces." with its `imported from` line.
- 3a–3c: the list in your order; `.yaml` chosen says "Adds data/settings.yaml"; Create adds it empty and opens it.
- 4a: a 3.3 MB file: hover gives its size, the approved wording; the program still draws from it (read in the worker).
- 5a (no mockup): a snapshot's page shows the YAML file in YAML's colours in the read-only viewer. A published page's View source uses the same `<source-files>` with the highlight bundle, which exports `dataFormatOf`; a published page itself wasn't shot (it needs moderation's approval).

Two things to know when comparing:
- In the dark theme, an anchor or alias is the same grey as a comment. The theme gives the `meta` tag the comment's colour; mockups v1 used the same tag and look the same.
- The snapshot's viewer has its own palette (the one it gives JSON), so YAML there doesn't take the editor's colours.

## The code review

A code-reviewer agent read both commits. Its findings, with what was done:

| Finding | Done |
|---|---|
| **A bug**: inside braces, the key pattern ran past `]`, `,` and `}`. In `{a: [1, 2], b: 3}` the text `1, 2], b` was one key, so a `]` was lost and the braces' depth stayed raised for the rest of the file: list dashes and `\|` blocks went uncoloured after it. Confirmed with a probe | Fixed: a key in braces stops at `, [ ] { }`. Tests: the review's line followed by block lines; `[x, {k: v}, y: z]`. And `---` now closes any braces left open, so one unclosed `{` can't colour the next document |
| A plain key couldn't hold `#` (`a#b: 1` is a key in YAML: `#` starts a comment only after a space) | Fixed, with a test |
| Every token read back over the line before it: a long line cost O(n²). Measured: 836 ms for one 27,000-character line, on the page's main thread | Fixed: the tokenizer reads only forward (sticky patterns from the token's start; what came before on the line is in its state). The same line: 4 ms. A test checks that a flow list near 20,000 characters (the longest line still highlighted) costs linear time |
| Multi-line quoted and plain values aren't followed across lines | Left: colouring only, and rare in settings files; the reader is right about them |
| The storybook entry for `<source-files>` didn't mention YAML | Fixed |

The reviewer also checked that nothing else still keeps YAML out (the picker, drag and drop, uploads, a project's import and New data file… all read the engine's `DATA_EXTENSIONS`), and that `.geojson`, `.topojson` and `.fold` still start as `{}`.

## Checks

- Tests: tests/playground-cm-yaml.test.ts (14: the mockup's file, the docs' traps, flow style, blocks, Enter, the review's cases, linear time, the StreamLanguage spec); tests/playground-yaml-files.test.ts (step 4's "not yet" test, turned round: every way in takes YAML; New data file… makes it empty with `.yaml` chosen or `.yml` typed); the dialog's order; three tests that pin the picker's list and the unknown-extension message, now with `.yaml, .yml`.
- Full suite: see the commit message. Type check: the three errors that were there before (svg-preview-pane.ts, font-loader.ts), none new. Lint clean on the changed files.

## Commits

1. e786590b (earlier): YAML's colours in the editor and the viewer.
2. This note's commit: YAML on in the playground; New data file…; the limit from the gates; the review's fixes to the tokenizer.

## Next

Step 6: VS Code. `packages/vscode-pathogen/src/data-files.ts` and the watcher's glob; remove the `DATA_EXTENSIONS_IN_VSCODE` filter in tests/data-import-vscode.test.ts and tests/svg-import-vscode.test.ts; rebuild and check the `.vsix`; measure the watcher on a project full of CI files. Then step 7 (three-surface parity) and step 8 (the CHANGELOG for your approval, then the two pushes, API first, on your go-ahead).
