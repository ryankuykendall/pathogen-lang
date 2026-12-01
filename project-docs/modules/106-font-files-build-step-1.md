# Font files, build step 1: the engine

2026-11-30. Note 104's step 1, in four commits. Local, not pushed (note 104, decision 1).

## What it adds

| Commit | What |
|---|---|
| 1a `92950545` | `checkFontFile`: the loader's checks on a font file's bytes, in a module of its own (`src/host/font-file-check.ts`) that imports nothing, for the API's step 2. Its answer ends the sentence each tool starts: `@font file "./fonts/a.ttf" is damaged or incomplete: …` in the loader, `Raleway-Bold.ttf is damaged or incomplete: …` for an upload. Without a WOFF2 decoder (a server), a `.woff2` file is checked by its header. `sha256Hex` and `entryForBytes` for a font file's hash. `FontHost.missingFileHint`, and note 103's wording `WORKSPACE_FONT_FILE_HINT` |
| 1b `36f39768` | The `font-name` warning (decision 4), in every tool; `--strict=font-name`. Also a fix: a style property's value position inside a re-parsed expression (a fn's return value) stayed relative, so an error there read "Line 1" |
| 1c `f1e5b7bf` | Completion of font paths inside `@font "…"`, in the shared engine and the language server (`listProjectFontFiles`) |
| 1d `ad84d414` | `fontEditsForMoves` / `applyFontEdits` (`src/host/move-fonts.ts`): the `@font` paths and `font-family` names a rename or a move changes (note 103, answer 2), each edit tagged `font-path` or `font-family` for the rename message |

## Decisions made in the step

- **The family a style uses is the first in its list.** `font-family: Raleway-Bold, Raleway` doesn't warn: the file is used, and Raleway is a fallback.
- **The font's own names are its name records 16 and 1.** Raleway-Bold.ttf calls itself "Raleway". Raleway-ExtraLight.ttf, which Google cut from the variable font, calls itself "Raleway Thin" (records 1 and 16): `font-family: Raleway` with that file doesn't warn. A known limit, recorded here.
- **A style warns once for each place it's written,** however often it runs (a loop, a fn), and a style in an imported file warns in that file.
- **Completion offers files only for a path:** what's typed is empty or starts with `./`, `../` or `/`. `@font "Ral` is a family name, left to the other completions as before.
- **A rename leaves `font-family` names alone when another font file has the same name** (`fonts/a/X.ttf` and `fonts/b/X.ttf`): a style that says `X` may mean the other one. A move to another folder keeps the name, so only paths change.
- **A path a top-level `const` holds for an `@font` line is changed in the `const`,** once however many lines use it.

## Checks

- Tests: `tests/host/font-file-check.test.ts`, `tests/font-name-warning.test.ts`, `tests/font-path-completion.test.ts`, `tests/host/move-fonts.test.ts`; the CLI and the language server with real font files (`tests/cli.test.ts`, `tests/language-server-fonts.test.ts`, `tests/language-server-modules.test.ts`); positions inside a return (`tests/source-locations.test.ts`).
- Each commit's tree alone; the full suite; `npm run build`; lint on the changed lines.
- **The semantics audit** (`verify/fonts/semantics-audit-step1b.md`, against 1a): 1,457 programs unchanged, 50 the older parser rejects, 4 too large to finish (boolean-operation matrices that load font files by their file names), and **one change, the warning itself**: `website/blog/samples/post22/architecture.pathogen` loads `../../../../fonts/Inconsolata/Inconsolata-Regular.ttf` and styles its text `font-family: Inconsolata, monospace`, so the CLI's text never used the file. The drawing is otherwise the same. The sample is unchanged (question 1).

## The code review

No regression, no bug that blocks; "approve with warnings". Done in `57c06aa8`, the commit after 1d:

| # | Finding | Done |
|---|---|---|
| 1 | A rename's `font-family` edits reached every program, so one that loads a Google family of the same name by name (`@font "Raleway"` beside a renamed `fonts/Raleway.ttf`) would have its styles rewritten | Fixed: names change only in programs joined by imports to one whose `@font` line loads the renamed file, and not when one of them also loads that name by name. Tested both ways |
| 2 | A style noted once per place kept only its first value, so a name it builds (`${f}`) was checked for one value | Fixed: noted per place and value. Tested |
| 3 | `adjustParsedLocations` could move a node's number fields twice if a node were reached twice | Hardened: each node is moved once |
| 4 | No test for a style inside an array or a call | Added, with the rename edits on them |
| 5 | A path an `export const` holds was missed | Fixed and tested |
| 6 | The font files were parsed for their names on a generic family too (`sans-serif`, `inherit`) | Fixed: generic families and CSS keywords skip it. The 1b commit message overstates how rarely fonts are parsed; the code comment now says when |
| 7 | No test of `--strict=font-name` for a style in an imported file | Added: the warning carries the file, and the strict error is placed in it |
| 8 | Completion: no test just after a closing quote, or for a commented `@font` line | Added. The language server now walks the project three times per listing (modules, data, fonts): fine at today's sizes, one walk later if needed |
| nit | scope-analysis.ts still named `adjustLocs` | Updated |

The semantics audit again, for these fixes, against `ad84d414` (`verify/fonts/semantics-audit-step1-review.md`): 1,458 programs unchanged, none changed; the same 4 too large and 50 the older parser rejects.

## Found along the way

- **The blog's samples that load font files by path** (post22, post27's three glyph samples, post30) run in the browser's mini-workspaces, which can't hold a font file. Today the playground skips such a line with a notice. Step 4 makes a missing workspace font an error; that's for a workspace, so step 4 must keep today's behaviour for the blog's and the docs' examples, or the samples must change. Added to step 4's checks.

## Questions

1. **The post22 sample** (`architecture.pathogen`, the "Architecture" diagram) now warns in the CLI.
   - (a) **Recommended:** load the family by name, `@font "Inconsolata";`, as the browser already does: the CLI then downloads it, and the warning goes. A blog sample change, so it goes through the blog's own checks (`compile:samples`, its BBWP).
   - (b) Keep the file and write `font-family: Inconsolata-Regular`: right for the CLI, but the blog's mini-workspace can't load the file, so its text would show in another font.
   - (c) Leave it: the warning is right, and the drawing doesn't change.

## Your answer, 2026-11-30

"106 Q1: a": the sample loads the family by name. Done in the commit after this note: line 2 of `website/blog/samples/post22/architecture.pathogen` is `@font "Inconsolata"`, with the blog's checks (compile:samples, validate:samples, its BBWP).

A correction to the question's wording, and to "Found along the way" above: the blog page doesn't compile its samples. It shows each one's SVG, compiled by `compile:samples` with the CLI. What runs a sample in the browser is **Open in Playground**, which carries the code alone into a scratch program; note 104's step 4 item now says so.
