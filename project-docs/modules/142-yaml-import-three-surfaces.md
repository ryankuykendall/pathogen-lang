# 142. YAML import, step 7: the three surfaces

2026-12-11. Step 7 of note 135's plan: one project with YAML files through the CLI, VS Code and the playground, then Download workspace and the CLI again. Done when the drawing is the same and the messages are the same. **It is: 40 of 40 checks pass.** The run found one bug in the reader, `!!float 3`, now fixed (below). Committed locally; nothing is pushed.

## Before and after

| | Before | Now |
|---|---|---|
| `!!float 3`, `!!float "2"` (YAML 1.2 reads both as numbers) | A mistake: "!!float can't read 3 as a number." The library's float tags want a `.` or an `e`, and a test pinned that by accident | The number. Under `!!float`, a value YAML 1.2's float pattern accepts is read as one (`src/data/yaml-reader.ts`, `YAML_12_FLOAT`). Hex, `.` and text stay mistakes |
| One project through every surface | Not run for YAML | `verify/yaml-import/verify-step7-surfaces.ts`, 40 checks |

## What was run

`verify/yaml-import/verify-step7-surfaces.ts`, built on SVG import's step 8 (`verify/svg-import/verify-step8-surfaces.ts`). Each surface runs through the code it ships:

| Surface | Through |
|---|---|
| CLI | The built `dist/cli.js` |
| VS Code | The extension's shipped `out/` code, which reads the project from disk; the real preview page under its CSP with the bundled library; the bundled language server over stdio for what the Problems panel would show |
| Playground | The dev playground against the dev API, a saved workspace holding the same files |
| Download workspace | The playground's own `.zip`, unzipped, through the built CLI |

**The project** (screenshots in `verify/yaml-import/step7/`):
- **`data/gears.yaml`:** mockup v1's gears. It has comments, two anchors, `<<: *defaults`, a key beside the merge that wins over it, and `<<: [*small, *defaults]`, where the first listed wins.
- **`data/palette.yml`:** the `.yml` spelling.
  - It opens with `---` and holds a flow mapping of quoted colours, `!!float 2` (which found the bug), and `title: Gear train #3` (the docs' trap: it reads as `Gear train`).
  - It has a `|` block and a `>` block.
  - The program and a module (`parts/paint.pathogen`) both read it.
- **`data/track.yaml`:** flow lists of points, `0x0A` and `0o12`, `1e1`, and a quoted key `"1"`.
- **`data/parts.yaml`, 2.2 MB:**
  - it is past the 2 MB an answer carries, so the playground reads it by its hash;
  - it is past the page's 200 KB, so the page doesn't read it for the editors.
- **The program:** each gear in a layer of its own, in its palette colour and stroke (through the module); the track; the large file's last part; and six log lines.

## What was compared

| | CLI | VS Code | Playground | Downloaded, then CLI |
|---|---|---|---|---|
| Every path's data, in order, numbers within 1e-9 | the reference | same | same | same |
| Every layer's name and paint | the reference | same | same | same |
| The six log lines, whole, at their lines | printed | (VS Code shows no logs) | the same words in the console | — |
| The files | — | sent to the page as read from disk | carried as text, the large one by hash | every file byte for byte in the `.zip` |

**The largest gap between two surfaces' numbers: 7e-15.** The page's sine and Node's differ in the last bit (note 141). Step 6 set the rule, and every surface now uses it: the same commands, numbers within 1e-9.

**The mistakes**, each a small project of its own:

| Mistake | The CLI's words (then `imported from main.pathogen line 1`) | VS Code host and Problems | Playground |
|---|---|---|---|
| A tab for indentation | `data/gears.yaml line 3, col 1: a tab indents this line. YAML indents with spaces.` | The same words: the preview stops, and one error at the import | The error panel, under the file's name |
| A key written twice | `data/gears.yaml line 4, col 3: radius is written twice in this mapping; the first is on line 2. Remove one of them.` | The same | The same |
| Aliases that add too much (the one message about a whole file) | `data/laughs.yml: its aliases add more than 1,000,000 values. Write the repeated values out, or split the file.` | The same | The same |
| A second document | `data/gears.yaml line 2, col 1: a second document starts here. An import reads one: split the file in two.` | The same | The same |
| A key no item has (the editors' check; the CLI doesn't run it, as the docs say) | — | A warning on line 3: `data/gears.yaml has no key radus. Did you mean radius?` | A warn row in the console at line 3, in the same words, and the underline |

## Two display differences, not YAML's

- **A layer the program doesn't style** (the track, like the default layer) takes each surface's own stroke. The CLI writes it `#000`, the playground `#000000`. `fill` and `stroke` are compared as colours; every other attribute as written.
- **The playground's console shows a list as a tree** (`▶ Array(4) 0: 10 1: 10 …`), where the CLI prints `[10, 10, -3, 4]`. The check builds the console's form from the CLI's line, so the values are still the CLI's.

The breadcrumb's "(18 KB)" next to a workspace holding 2.2 MB isn't a gap: it is the exported SVG's size ("Export SVG size with default settings").

## The code review

The code-reviewer agent found nothing that blocks.

| Finding | Disposition |
|---|---|
| The fix is the YAML 1.2.2 core float pattern exactly. `.inf` and `.nan` never reach it; overflow still gives "too large"; keys are untouched; an alias or merge reads the same number; the cache is unaffected | No change |
| Add an alias and merge test, overflow tests, and a key test | **Added.** The reviewer expected `!!float 3: v` to keep the key `"3"`. It is a mistake, as `!!int 1: one` is (keys take no tag but `!!str`), so the test pins that |
| Colours compared as colours on every attribute | **Narrowed** to `fill` and `stroke` |
| The zip's default layer's paint was never compared | **Added** |
| The console check had no right edge, so `Gear train` would match `Gear train #3` | **Fixed:** each row is matched whole, a `\|` block's second line included |
| "No problems" read the first publish plus 1.5 s, which is thin beside a 2.2 MB read | **Fixed:** it waits until nothing new comes for 2 s |
| Docs: "with the preview open" is broader than the code, which rereads only while the preview shows a program that imports the file | **Fixed** in the held docs text; recorded in `reviews/yaml-import-step6-docs-review.md` |
| An alias to a tagged scalar used as a key takes its text from the read value | Not new (the library does the same for `3.0`), and keys take no tag; left |

## Checks

- **Full suite: 11,842 pass, 0 fail**, after the fix and before the review's added tests. With those, `tests/data-yaml-reader.test.ts` passes 98 of 98.
- **`verify-step7-surfaces.ts`: 40 of 40**, rerun after the review's changes, on a rebuilt `.vsix` and dev playground.
- **Held for your approval:** the docs text on large YAML files in VS Code (note 141's follow-up). `docs/data-import.md` isn't in this commit.

## Next

- Your approval of the docs text, then its commit.
- Step 8: the CHANGELOG for your approval, then the two pushes, API first, on your go-ahead.

## Pushed, 2026-12-11

Your answers: "Approved docs text" (b88db351), "Changelog approved. Let's proceed with the push." (4370ad0c).

1. `git push origin 90709f3a:main` (aadf7c71..90709f3a): the notes 132 to 136, the docs, and steps 1 to 4. "Deploy pathogen-api" (run 48891886809) succeeded in 37 s.
2. `git push origin main` (90709f3a..4370ad0c): steps 5 to 7, the docs line, notes 137 to 142, and the CHANGELOG. Step 5 changed `src/data/data-extensions.ts` (the page's 200 KB constant, which the API doesn't use), so a second API deploy ran (run 48894135839) and succeeded. The API accepted YAML files from the first push, so the order held.

**Read-only checks of production** (`tmp/yaml/prod-yaml-probe.ts`, GET requests only, naming no one), all passing:
- the playground's YAML language (`utils/cm-yaml-language.js`) and New data file… with the YAML row are served, and the interim rule is gone from `services/workspace-files.js`;
- the library and the worker read YAML: the tab and second-document messages are in both, and the can't-import list names YAML;
- the docs page has the YAML section, the playground's 200 KB rule and the VS Code line;
- the homepage and Explore answer 200, and the API answers `/me` for a visitor.

Three of the probe's first checks failed on the probe itself and were corrected: the dialog lives at `components/shared/`; the can't-import list is built from the extension table, so its words aren't one string in the bundle; and the docs' merge example sits in a highlighted code block.

**Still to do, with the release:** the npm package and the `.vsix` (the hand check of an installed `.vsix` in VS Code with it).
