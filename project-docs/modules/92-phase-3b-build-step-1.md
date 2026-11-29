# Phase 3b, step 1: the `with` clause, the column types, and readHints

2026-11-29. Note 91's step 1, in three commits, each tested alone and audited. Step 0 (the API's watch list, 270f6e8c) came first.

| Commit | What it does |
|---|---|
| **1a** 3d0ebc68 | `with { … }` and `with partsFormat` (or `formats.partsFormat`) parse after an import's path. The AST keeps the clause, the formatter keeps it as written, and scope analysis counts a format's name as a use of its import. The five approved 3b docs pages are committed |
| **1b** b467d9ef | `String`, `Number`, `Integer` and `Boolean`: built-in values of their own kind. They print and compare by name, can't be declared, and hover and completion describe them |
| **1c** cc27e663 | `readHints`, `hintsFor` and `formatObjectOf` (`src/data/import-hints.ts`), with every hint message in `module-messages.ts`. Nothing calls them yet: the loader does in step 2, the editors in step 3 |

## Checks

- **Full suite:** 286, 287 and 288 files passed after 1a, 1b and 1c. Each commit's tree alone passed with 2 skipped (they need a built `dist/`). On 1c's tree one network-timing test timed out while the audit loaded the machine, then passed when run again.
- **The semantics audit,** over the repository and the read-only production export (1,741 programs):
  - 1a: 0 changed.
  - 1b: 0 changed. One program went from an error to running: `docs/data-import.md`'s format example, whose `type: String` now resolves, as intended.
  - 1c: 0 changed.
- `npm run build` (with its declarations) after each; lint on the changed lines; a code review of each.

## Decided while building

- **The formatter prints `with { … }` as written.** The object printer would spread each `{ key, type }` over four lines; a column list is a table its author lays out.
- **A format's name is an `Identifier`, never a `VariableName`,** so the built-in-name, imported-twice and collision checks never see it as a declaration. Scope analysis resolves it after every import is declared, so its import can come later among the imports.
- **The inline `with { … }` object isn't walked as code,** so a name in it gets readHints' "needs its value written out", not "undefined variable" too.
- **The column types:**
  - They compare by name.
  - Against anything else they're not comparable: `==` errors as it does for a Point, and `case` doesn't match.
  - `Integer.name` says "a column type has no properties".
  - A module's exports aren't walked into them when fixed, since they have nothing to change.
  - Declaring one says "it is a built-in column type", wording that starts "a built-in" so the rename quick fix's pattern still matches. Note 91 had "a column type" before this was noticed.
- **readHints:**
  - A hint with a mistake is left out, so the reader never sees half of one.
  - A duplicate keeps the first.
  - Comments are trivia anywhere.
  - Strings are read by the language's own function, which moved to `src/parser/string-content.ts`, so a column's key reads the same as the string a program looks it up with.
- **Wordings the docs' rows imply, written for cases they don't quote.** Each follows its row's pattern:
  - `delimiter can't be a line break: each line is a row.`
  - `comment can't be a double quote: quotes hold a cell's text.`
  - `comment can't be a line break: each line is a row.`
  - `Each column is { key: "…", type: … }.` for a column that isn't an object, and `…: this one has no key.` and `…: this one has no key or type.`
  - `A column's key is its name in quotes, such as key: "population".`
  - `label isn't part of a column. Each column is { key: "…", type: … }.` for a part other than `name`, which gets the docs' "Did you mean key?"
  - `key is given twice`, `type is given twice`, as for a hint.
  - `Date isn't a column type. The types are String, Number, Integer and Boolean.` with no near match.

## Carried to later steps

- **Step 2:** the VS Code fixture project gains a CSV import with `with { … }` and `with <format>`. The two node-type exceptions in `tests/all-syntax-fixture.test.ts` then go, and that test makes sure of it.
- **Step 3 (moved from 1c):** a half-typed clause gets only "Missing ';'", sometimes on the next line: `with;`, or an unclosed `with {`. It's a parse error, not a hint, so its message belongs with the editors' diagnostics.
- **Known and left alone:**
  - `skip: 1e3` reads as a value that isn't written out: the grammar doesn't make `1e3` one number.
  - The language's string reader handles `"\\t"` oddly, as a backslash then a tab, for every string. The hints share it on purpose, so a key and a lookup agree; fixing it is its own change.
  - Completion offers the four types everywhere an expression goes (boost 2), as it does any built-in value.

## Next

Step 2: reading CSV. It covers:
- the reader;
- the loader's CSV branch, keyed by path and hints;
- formats from module trees;
- the log notes;
- the memory gate.
