# 141. YAML import, step 6: VS Code

2026-12-11. Step 6 of note 135's plan. The VS Code extension treats `.yaml` and `.yml` files as files an import reads: its watchers take them in, an open YAML tab's unsaved text counts, and a save redraws and rechecks. The `.vsix` was rebuilt and checked where it ships (decision 5). The gate "the watcher measured on a project full of CI files" is met. **One finding needs your decision before the push:** a large YAML file's edit holds the extension host for about 0.6 s per MB (below, "What a large YAML file costs"). Committed locally; nothing is pushed.

## Before and after

| | Before | Now |
|---|---|---|
| The extension's list (`packages/vscode-pathogen/src/data-files.ts` `DATA_EXTENSIONS`) | `.json .geojson .topojson .fold .csv .tsv` | `.json .geojson .topojson .fold .yaml .yml .csv .tsv`, the language's table in its order |
| The watchers' glob (the language server's and the preview's) | `**/*.{pathogen,json,geojson,topojson,fold,csv,tsv,svg}` | `**/*.{pathogen,json,geojson,topojson,fold,yaml,yml,csv,tsv,svg}` |
| A YAML file saved on disk | Nothing redrew or rechecked (note 137's review): only an edit to the program did | Redraws the preview when its program is shown, and rechecks the open files that import it |
| An open YAML tab with unsaved edits | Not seen: the disk counted | Stands for the file, as a JSON tab does (`openTabText`): sent to the server (`pathogen/dataFile`) and read by the preview |
| The tests' pins | A filter, `DATA_EXTENSIONS_IN_VSCODE`, held YAML out of the comparison | Gone: the copy is compared with the whole table |
| The stand-in for VS Code (`tests/fakes/vscode.ts`) | A watcher heard every event a test fired | A watcher keeps its glob and says whether it `sees` a file; the YAML tests fire only to watchers that do (the code review's finding 1) |

## Checks against the built extension

`verify/yaml-import/verify-step6-vscode.ts`, after `npm run build` and `npm run build:vscode`; results in `verify-step6-vscode-results.json`. **18 checks, all passing.** Offline, as SVG import's step 7 was.

- **The package (decision 5):** the `.vsix` holds `server/node_modules/yaml` 2.9.1, which the server and the preview's host code need.
- **The extension's code (`out/`):**
  - the glob;
  - a YAML file is one an import reads, in either spelling and any case, and `.yamlx` isn't;
  - the tab rule;
  - the preview's message carries the file as text and watches it;
  - a tab in the file stops the preview with the CLI's exact words: `data/tabbed.yml line 3, col 1: a tab indents this line. YAML indents with spaces.`, then `imported from bad.pathogen line 1`.
- **The real webview under its CSP:**
  - the page reads the YAML file itself and draws mockup v1's two gears (the idler takes radius 28 and 8 teeth through `<<: *defaults`), as the CLI draws them;
  - an unsaved edit redraws;
  - no CSP violations;
  - screenshot `verify/yaml-import/step6-vscode-webview.png`.
- **The bundled language server over stdio:**
  - hover on the import's name: `data/gears.yaml · an object with 2 keys: defaults, gears`;
  - completion after `train.` offers the keys;
  - the YAML mistake is an error at the import, in the CLI's words;
  - an unsaved edit fixes it and taking it back restores it;
  - a save on disk rechecks.

**The preview against the CLI:** the paths agree to within 7e-15, not to the byte. `star()` takes a sine, and the page's V8 and Node's differ in its last bit. The check compares numbers within 1e-9 and records the largest gap. This predates YAML. Step 7's "the same drawing" will meet it on every surface, so step 7 should state one rule: the same commands, numbers within 1e-9.

## The watcher on a project full of CI files (the gate)

The verify script's part D. 300 workflows go in `.github/workflows`, and 1,500 Kubernetes-style manifests in `deploy/`: 1,800 YAML files that no program reads. Two programs are open.

| What happened | Result |
|---|---|
| All 1,800 changed in place (a branch switch) | **No recheck at all**: the server asks only whether an open document reads the file |
| All 1,800 created (a branch with them checked out) | **Each open document checked once**, the last result 229 ms after the event: one project re-list, one debounced check per document |
| Path completion in an import's quotes, in that project | 22 ms. It lists `./data/gears.yaml` and `./docker-compose.yml`, and nothing from `.github` (a dot folder, skipped) |
| The preview, 500 CI files created, changed and deleted (`tests/yaml-import-vscode-preview.test.ts`) | Posts nothing: no redraw, and the program list is unchanged |

**Noted, not changed:**
- **Path completion lists every YAML file outside dot folders.** That includes the 1,500 `deploy/` manifests, up to the list's 2,000-file stop. They are files an import can read, so they're correct, but in a repo of manifests they crowd the list. JSON files already do the same.
- **Many events, each with a small cost.** With the preview open, each watcher event also passes through `drawings.touched`. Each keystroke in any YAML tab schedules a refresh of the program list (150 ms debounce). A program in the list whose last draw failed is redrawn after a burst of events, once, because one timer coalesces the burst. All of this is bounded, and it is what JSON files already cost. It is noted because CI YAML is edited more often than JSON data.

## What a large YAML file costs (decision needed)

`verify/yaml-import/measure-step6-large-yaml.ts` → `measure-step6-large-yaml.json`. Each figure is one read of an edit, cold, because every edit is new text. The same value as JSON sits beside it.

| Size | Extension host (`previewModules`) | Webview (to "Compiled") | Language server (less its 200 ms wait) |
|---|---|---|---|
| 1 MB YAML / JSON | **559** / 12 ms | 364 / 27 ms | 593 / 38 ms |
| 5 MB YAML / JSON | **3,047** / 79 ms | 1,625 / 80 ms | 2,838 / 182 ms |
| 10 MB YAML / JSON | **5,708** / 125 ms | 3,426 / 153 ms | 5,916 / 278 ms |

- **It grows linearly**, about 0.55 to 0.6 s per MB in the host and the server: roughly 20 to 40 times JSON's cost.
- **Where it happens:** typing in a 5 MB YAML file, with the preview showing a program that imports it.
  - **The extension host:** after each 150 ms pause, it freezes for about 3 s. That thread is shared by every extension, so for those 3 s other extensions don't respond either. The editor itself keeps typing.
  - **The language server:** it is held for about the same time. A hover on another Pathogen file asked meanwhile waited 3.5 s (JSON: 27 ms).
  - **The webview** reads in its own process, and only the preview waits.
- **Typing in the program beside it costs nothing more**, because the value is kept by its text: 253 ms, which is the server's 200 ms wait.
- **This is new with this step.** Before it, a YAML tab's edits weren't seen at all; only the first read from disk was paid, once per file text.
- **Today the docs say** that VS Code and the CLI read a YAML file "at any size" (docs/data-import.md "In the editor"). `pathogen.maxDataSize` allows 50 MB, which by this rate is about 30 s per edit.

The options are put to you in the session. Nothing is changed until you choose.

## The code review

The code-reviewer agent found no critical issues.

| Finding | Disposition |
|---|---|
| 1. The test "a YAML file saved on disk redraws" passed without the change: the stand-in's watchers ignored their glob, and the file was already watched, so any event redrew | **Fixed.** The stand-in keeps each watcher's glob (`sees`), and the test fires only to watchers that see the file. With `.yaml` taken out of the list, the test now fails (checked) |
| 2. The burst test covers one program only. A second program whose draw failed would be redrawn after the burst and post `programs` | **Kept as one program.** It is the JSON behaviour, bounded by one timer. Noted above |
| 3. Each keystroke in any YAML tab schedules a list refresh, and unsaved project tabs are sent to the drawing thread | Bounded and as JSON; noted above |
| 4. `getText().length` on every keystroke, to size the send's wait | As JSON; part of the large-file decision |
| 5. Path completion lists every YAML file outside dot folders | Noted above |
| 6. Nothing else keys on the list or the language id: `.yml` tabs are never the server's documents | No change |
| Verify nits: a no-op `.replace` in C4, an unused file | Fixed |
| `typingRecheckMs < 1000` in D4 is wall-clock | Kept: it tells a cached read (250 ms) from a parse (3 s), a margin of twelve times |
| The test's own wall-clock bound (`handled < 250 ms`) | Removed before the review: the contract is that nothing is posted |

## Checks

- Full suite: **11,841 pass, 0 fail** (8 skipped), before the review's fixes. After them, the five suites that use the stand-in: 73 pass.
- `verify-step6-vscode.ts`: 18 of 18, rerun after the fixes.
- Lint and format are clean on the new test. The stand-in's 14 lint errors were all there before this change (the same count at HEAD).
- **Not run:** the hand check of an installed `.vsix` in VS Code. It stays with the release, as for fonts, 3b and SVG import. To try it now: `npm run build:vscode:install`, then open a folder with a program that imports a YAML file.

## Next

- **Your decision on large YAML files in VS Code** (the options in the session).
- Step 7: three surfaces. One project with YAML files through the CLI, VS Code and the playground; Download workspace, then the CLI; the same drawing and the same messages, with numbers compared within 1e-9.
- Step 8: the CHANGELOG for approval, then the two pushes, API first, on your go-ahead.

## Your answer, and two questions (2026-12-11)

**Your answer:** keep it and document it, to return to later. docs/data-import.md "In each tool" now says so in the VS Code bullet (content review in `reviews/yaml-import-step6-docs-review.md`; it now names the size, the condition and what to do), and the backlog has "A large YAML file in VS Code holds up the extension host" under Performance, with the ways out.

**Redrawing only on save.** Possible, and small. Today a data tab with unsaved edits stands for its file (`openTabText`, the one rule both the preview and the server follow): the preview reads it 150 ms after a pause, and the server after 150 ms plus 100 ms a MB (at most 2 s). If `openTabText` returned nothing for a data file, the disk would count, and the watcher's save event would redraw and recheck. That could apply always, behind a setting, or past a size. What it changes:
- **The cost:** one read for each save instead of one for each pause. A save of a 5 MB YAML file would still freeze the host for 3 s until the read is off the main thread.
- **The behaviour:** JSON and CSV files would wait for a save too, unless the rule is by size or format. The playground redraws as you type, so the difference would go in the docs.

**WebAssembly, in short:**
- **WebAssembly makes the read faster, not off the thread.** A WebAssembly call blocks the thread that makes it, just as JavaScript does. A worker thread stops the freeze, and a faster reader shortens it; they solve different problems and combine.
- **Most of the time is the library's, not JavaScript's.** `yaml` builds a full document (every node, with its place and its comments) before it gives values. That is what gives our messages their lines and columns, and what makes it right where others aren't. `js-yaml`, plain JavaScript, read the same 4.9 MB ten times faster (174 ms against 1,838 ms, note 133), but misreads files that `yaml` reads right. So a faster reader doesn't need WebAssembly; it needs a different trade.
- **Handing values back costs.** A WebAssembly reader (Rust has good ones) builds its values in its own memory, and turning them into millions of small JavaScript objects is a large share of the work. The usual trick is to have it write JSON text and let `JSON.parse` build the objects, at about 16 ms a MB here. Together that might come to a tenth of today's time. That figure is a guess, not a measurement.
- **What it would cost us:**
  - a Rust toolchain in a TypeScript project;
  - a `.wasm` file loaded in every place that reads YAML: the playground's worker and page, the CLI, VS Code's host, its server and its webview (whose CSP would need `wasm-unsafe-eval`);
  - our messages, places, and alias and depth limits rebuilt on another reader, and checked again against the YAML test suite (308 of 308 valid files read today).
- **Recommendation:**
  1. Move the read off the main thread first. That ends the freeze at any speed.
  2. Look at a faster reader only if 0.6 s a MB is still too slow after that. Then measure a WebAssembly reader against a JavaScript one before choosing; that measurement is about a day.
