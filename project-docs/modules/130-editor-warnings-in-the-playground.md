# 130. The editor's warnings in the playground: the mockup, and the part built

2026-12-04. Your answer 4 on note 129: build the playground's underlines before the push. This note is the mockup for your review, how the piece would work, and the part that's built already because every answer needs it.

**The mockup:** <http://localhost:3001/website/bbwp/2026-12-04-21:00:00--modules--editor-warnings-in-the-playground.bbwp.html> (`mockups-editor-warnings-v1/`, three screens, light and dark).

## Before and after

| | Today | Proposed |
|---|---|---|
| `plate.querySelector("#outlne")`, and the `null` checked for | The program compiles; the outline isn't drawn; nothing says why | `#outlne` is underlined. Its words show on hover, and as a `warn` row in the Console: `art/plate.svg has no element with the id outlne. Did you mean outline?` |
| `gear.radus` on a data file's item | The program compiles; `null` is logged; nothing says why | `radus` is underlined, with `data/gears.json has no key radus. Did you mean radius?` in the same two places |
| A CSV column the file doesn't have, or one `columns` leaves out | Nothing | The same |
| The `null` is used (`.toPathBlock()` on it, arithmetic) | The error panel shows the error at the line | Unchanged |
| VS Code | Underlines all of these | Unchanged |

## How it would work

- **Which warnings:** the ones the language services give about what a file reads from the files it imports, in their words. There are three kinds today: a key no item has, a column the file doesn't have or `columns` leaves out, and an id or a class an SVG file doesn't have.
- **When:** with each compile that succeeds, for the program the preview shows and every module it imports. That's how a compile's own warnings are marked today: the playground's marks are always about the program shown. A file that the shown program doesn't import gets none, as it gets no error marks.
- **Where they're worked out:** in the compile's worker, beside the files it has just read. The page reads neither a data file nor an SVG file, and that doesn't change.
- **The underline** is the one a compile's warning has today, over the name itself (`#outlne`, `radus`), as in VS Code.
- **When the compile fails:** as today. The error panel shows the error, and its line is marked.

## What's built, and what isn't

**Built, tested, not wired to the page** (so the playground behaves as before):

- `getImportedFileWarnings(document, graph)` in `src/language-services/diagnostics.ts`: the part of `getDiagnostics` that makes these warnings, on its own. `getDiagnostics` calls the same code, so VS Code and the playground can't word them differently.
- `importWarnings: true` on a compile request (`src/compile-request.ts`): a compile that worked answers with the list, the program's first, then each module's, each with its file, where the name starts and ends, and its words. A module is checked as the editors check an open file: against the same graph, with itself as the file whose imports are read.
- `tests/compile-request-import-warnings.test.ts`, 9 tests: each kind; a module's own (read from the module's folder); the order; the same places and words as `getDiagnostics` gives VS Code; nothing when not asked, when every name is there, with no imports, and on a failed compile.

**Not built, waiting for your answers on the mockup:** asking for the list from the editor's compile, the marks, the hover box, the Console's rows, the docs' two sentences going back to "VS Code and the playground", the check in the real page, and what the check costs on a large file.

## Decisions I made, for you to confirm

1. **The warnings are about the program shown and its modules,** not about whichever file is open. VS Code checks each open file on its own. The playground's marks and Console have always been the shown program's, and its Console would otherwise change with the tab.
2. **They aren't the compile's warnings.** The CLI doesn't print them, and `--strict` doesn't turn them into errors: reading a key that isn't there is `null` by the language's rule (docs/data-import.md, "A key that isn't there reads as `null`"), and a key only some items have may be meant. They stay the editors' aid.
3. **Nothing new for a failed compile.** Its diagnostics already hold these warnings beside the error (tested), and the playground reads only the errors from them, as today.

## Questions (the mockup's)

1. **Where the warning's words show.**
   1. In the hover box and as a row in the Console, as shown (recommended): the hover is at the place, and the row is seen when the line is off the screen.
   2. In the hover box only.
   3. As a Console row only, exactly as a compile's warning shows today.
2. **The hover box for a compile's own warnings too.** Today a compile's warning (a fillet that doesn't fit, a number that isn't finite) is an underline with no words at the place.
   1. Every warning underline shows its words on hover (recommended).
   2. Only the three new ones.
3. **The row's place in the Console.**
   1. First, before the program's rows, as shown (recommended): it's known before the program runs, and a loop's rows don't bury it.
   2. Last.

## After your answers

Wire it, test it in the real page in both themes, measure a large file, code review, the docs' two sentences (content review), the CHANGELOG entry's two bullets, then the entry into `CHANGELOG.md` and the two pushes, each on your go-ahead.
