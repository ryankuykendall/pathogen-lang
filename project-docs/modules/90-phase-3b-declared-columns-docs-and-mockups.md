# Phase 3b, round 2: the revised docs and mockups v2, for your review

2026-11-29. Note 89's answers (declared columns as a list of `{ key, type }`; the PascalCase type values; left-out columns; the log lines; a format kept in a module), drafted into the docs, put through a content review, and drawn as mockups.

## Before and after

| | The first drafts (note 88) | Now |
|---|---|---|
| A column's type | Read from its cells; `columnTypes` in 3c | Declared in the program: `columns: [{ key: "population", type: Integer }, …]`, or read from the cells when there's no `columns` |
| A new copy of the file that doesn't match | The program fails where it uses the column | The import stops, at the line and cell, with what to do |
| A column the program doesn't use | In every row | Left out of the rows, and the log says so |
| The types read from the cells | In hover only | Also logged, as a declaration to paste |
| The same hints for several files | Written out in each import | Written once in a module: `with partsFormat` |
| A number column you want as text | `` `${order.id}` `` | `type: String` |

## What to look at

- **The docs** (drafts, not committed):
  - `docs/data-import.md`:
    - the new "Declaring the columns" and "A format in a module";
    - "How cells are read", now for imports without `columns`, with the log line;
    - the hints table, "In the editor", and 13 new or changed Errors rows;
  - `docs/syntax.md` "Built-in names": the four types, and `let number = 3;` still works.
- **The mockups:** http://localhost:3001/website/bbwp/2026-11-29-12:14:00--modules--3b-declared-columns-mockups-v2.bbwp.html (10 states, light and dark). The PNGs, `shoot.ts` and a README are in `mockups-3b-declared-columns/`.
- **The content review:** `reviews/phase-3b-docs-review-v2.md`, three parts, 18 findings, all taken (two were found twice).

## What the review changed

- **Declared columns with a forgotten delimiter** would have said "no column part. Rename the column", not the delimiter advice. The delimiter advice now comes first, as it does for a row error.
- **The log line couldn't be pasted:** it gave `columns: [ … ]` for an import with no `with`. It now gives `with { columns: [ … ] }`, or `columns: [ … ]` when the import has hints already.
- **Without a header, `columns` makes each row an object,** and lists every cell. The page had said "each row is an array" with no exception.
- **"No names inside a format"** would have forbidden `type: String`. It now says no names but the four types.
- **The format's error example had the wrong line numbers.** The docs count a `// formats.pathogen` label as line 1, as modules.md does.
- **"Fix the cell"** is the wrong advice when every cell fails the same way. When a hint or another type would read the cell, the message names it: `add decimal: ","`, `declare it as a Number`.
- **`with formats.partsFormat`** after `import * as formats` now works, rather than getting an error. It's read from the module's text as easily as a plain name.
- **`type: "Number"`** in quotes gets its own message: `type is written without quotes: type: Number.`

## Questions for you

1. **How hover and completion name a CSV column's type** (6a, 6b). Note 87 answer 6 chose `boolean` so that hover would teach the word a declaration uses, and that word is now `Boolean`.
   - **(a)** A CSV column's type is named as you'd declare it (`Number`, `String`, `Boolean`), and JSON keys keep `number`, `string`, `boolean`. *Recommended:* what hover shows for a CSV is what you'd paste, and JSON has no declarations.
   - **(b)** JSON follows, with `Number`, `String`, `Boolean` (and `array`, `object`, `null` as they are).
   - **(c)** Everything lowercase, as the rest of the editor's hover is.
2. **Your approval of the revised docs**, with the rules below.
3. **The production scan.** The four type names are new built-in names, so a stored workspace that declares one (`let Number = …`) would stop compiling. The repository has none (1,506 programs). Checking stored workspaces needs a read-only export from production, with your go-ahead. It gates the push, not the build.

I've read "the mock-ups look generally correct" as yes to note 88's UI recommendations: the sheet icon, highlighting A, the dialog's text, and an empty new file. Say if not.

## New rules inside the drafts (each can go the other way)

Approving the docs approves these too:
- **Types:**
  - `Number` reads `007` as 7.
  - `Integer` reads `12.0` as 12.
  - `Boolean` reads only `true` and `false`, in any letter case: `0`, `1` and `yes` stop the import.
  - A whole number of more than 15 digits stops the import in a `Number` or `Integer` column. Without `columns`, it keeps its column as text: note 88's question 1.
- **Matching:**
  - A key matches the header with the exact letter case.
  - The rows hold the columns in the order `columns` lists them.
  - Only the columns `columns` lists need a name of their own.
  - Without a header, `columns` lists every cell, and each row is an object.
- **Without `columns`:** a column whose cells are all empty counts as strings.
- **The log lines:**
  - The types-read line gives `with { columns: [ … ] }`, or `columns: [ … ]` for an import with hints. Without a header, it gives keys for you to fill in.
  - The left-out line comes only with a header.
- **Completion after `columns:`** offers the whole list as read from the file (5b). Note 89 proposed it; it wasn't asked as a question.
- **A format in a module:**
  - It's written out, with no names but the four types, no calls and no `...`.
  - It can't be passed on from another module.
  - It's checked only where an import uses it, and a mistake in it is reported once.
  - It can be imported with braces, renamed with `as`, or reached through `* as`, and its import can be anywhere among the imports.
  - Without `delimiter`, it reads a `.csv` with commas and a `.tsv` with tabs.
  - When an import uses a format, an error's advice names the format and its module.

## Answered 2026-11-29

"1. JSON switches to Number too; Docs are approved; Yes go ahead and do the scan; Per VSCode and logging...can we add something to the backlog that reminds us to address this issue at a later point?"

1. **(b): hover and completion name a number, a string and `true`/`false` as `Number`, `String` and `Boolean`, in JSON files and CSV files alike.** `array`, `object` and `null` stay as they are. This replaces note 87 answer 6's `boolean`. `docs/data-import.md` "In the editor" says so.
2. **The docs are approved,** with the rules listed below and note 88's UI recommendations: the sheet icon, highlighting A, the dialog's text, and a new file starts empty. They're committed with 3b's grammar change.
3. **The production scan ran** (read-only, `scripts/export-workspace-sources.ts --env prod`): 206 workspaces, 20 approvals and 6 queue entries. Across 1,741 programs, the repository's and production's, none declares `String`, `Number`, `Integer` or `Boolean`, nor their lowercase forms (`scripts/check-builtin-collisions.ts`). The four names are clear to add. The CHANGELOG will name them.
4. **The VS Code logging gap is on the backlog:** `backlog.md`, Editor, "Logs in VS Code".

## A gap found while checking

**VS Code shows no `log()` output.** Neither the extension nor the language server displays a program's logs, so the two new log lines reach the playground's console and the CLI (`--print-logs`) only. The page now says so. In VS Code, hover gives the same types and the columns left out, and completion after `columns:` writes the declaration, so the information is there. The gap predates 3b. `docs/debug.md`'s opening says logs "work the same way in the CLI, the playground, and VS Code", which isn't true today. That's for the build plan to weigh: show logs in VS Code, or correct `debug.md`.

## Commit plan

As in round 1:
1. This note, the review record, the mockups and the gallery script are committed now, locally.
2. The docs stay uncommitted until the grammar commit. `tests/docs-examples.test.ts` fails on five examples, all `with` imports in `data-import.md`, and on nothing else.
3. Nothing is pushed until 3b works on all three surfaces. Then the API goes first, with your go-ahead.

## Next

After your answers: the build plan, **note 91**. Its gates:
- the memory a 50 MB CSV takes;
- the typing cost over 500,000 rows;
- the semantics audit, since `with` and the four names change the grammar and the built-ins;
- the collision scan of stored workspaces (question 3).

Its first step is note 87 answer 7: `deploy-api.yml` watches the three `src/` paths the API bundles.
