# Phase 3b docs, round 2: the content review

2026-11-29. A content-reviewer pass over the revised drafts (note 89's answers: declared columns, the four type values, left-out columns, the log lines, formats kept in a module). Three parts ran side by side, each asked for at most six findings, since replies cut off near 4,000 characters:
1. `docs/data-import.md` "CSV and TSV", "Declaring the columns", "How cells are read";
2. the intro bullets, "Hints", "A format in a module";
3. "In the editor", "Errors", and `docs/syntax.md` "Built-in names".

Each reviewer was told the owner's decisions and not to argue them.

Claims about today's behaviour were checked before the review (note 89): a module can import a data file and export its rows; `type: string` in a module's object fails with `Undefined variable: string`; single-quoted import paths work; the CLI prints a main-file log as `[line N] …` and a module's as `[path line N] …`; the four type names are free (1,506 programs).

## Part 1: declaring columns, how cells are read

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. With `header: false`, the page never says `columns` turns each row into an object, though the `skip: 1` example depends on it; File types, the hints table and "Without a header" say each row is an array, with no exception | **Taken.** "Without a header" says each row is an object keyed by `columns`; the three places say "without `columns`" |
| 2 | should-fix. Without a header, `columns` has to list every cell, so "the columns your program uses" and "left out" don't apply there | **Taken.** Left-out is "with a header"; without one, "nothing is left out: `columns` lists every cell"; the header-skip tip says "listing every column" |
| 3 | should-fix. The "ready to paste" log can't be pasted into an import with no `with`; "the example at the top of this section" points at nothing | **Taken.** The log says "add this after the path: `with { columns: [ … ] }`"; with hints already, it gives `columns: [ … ]`; without a header, keys to fill in. "The cities example above" |
| 4 | should-fix. The type table leaves `Infinity`, a long whole number in a `Number` column, and `12.0` and `007` in `Integer` open | **Taken.** `Infinity` added; a whole number of more than 15 digits stops the import in `Number` and `Integer` alike; `Integer` reads `12.0` as 12 and `007` as 7 |
| 5 | should-fix. No rule for a column whose cells are all empty, nor for a left-out column with no name or a repeated one | **Taken.** An all-empty column counts as strings; only the columns `columns` lists need a name of their own |
| 6 | nit. `1,234` unquoted is two cells; "with its letter case as written" is unclear; the left-out log names columns the file doesn't have | **Taken.** `"1,234"`; "the letter case must match: `population` doesn't find `Population`"; "if a new copy adds `region` and `notes` columns" |

The reviewer checked the two `[line N]` numbers and the type list against syntax.md: both right.

## Part 2: hints, formats in a module

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. The error example's numbers are wrong: the docs count the `// formats.pathogen` label as line 1 (as modules.md's examples do), so `delimiter` is line 5, and main.pathogen's import of the module is line 2 | **Taken.** "Had line 5 read `delimeter: ";"`", `formats.pathogen line 5, col 3`, `imported from main.pathogen line 2`; the "not written out" row's chain line too. Kept `imported from` (the module's import), not the `with` line: a mistake in a format doesn't depend on the file it reads, and it's shown once however many imports use the format |
| 2 | must-fix. "A name inside it is an error" forbids `type: String` | **Taken.** "Any other name" than the four types |
| 3 | should-fix. "A hint's value is written out, not a variable" then `with partsFormat` reads as a contradiction; a reader will try a `const` in their own file | **Taken.** "Each hint's value is written out"; the format is named after `with`; "A `const` in your own file won't do: imports come before everything else in a file" |
| 4 | should-fix. `import * as formats` then `with formats.partsFormat` isn't covered, and the error row would be false for it | **Taken, by allowing it.** A namespace import works, and so does `{ partsFormat as euroFormat }`: both are read from the module's text as easily as a plain name. The error row now says "Import it from the module that exports it" |
| 5 | should-fix. Readers will try `with { ...partsFormat, skip: 1 }`, and modules.md's way of passing a name on | **Taken.** Passing a format on is an error, with a link to Exporting; spreading a format is an error, with an Errors row; the second format repeats every hint |
| 6 | nit. "A CSV file can take hints" leaves out TSV; nothing says how a format without `delimiter` reads a `.tsv`; nothing says whether the format's import must come first | **Taken.** "A CSV or TSV file"; a format without `delimiter` reads a `.csv` with commas and a `.tsv` with tabs; its import can be anywhere among the imports |

## Part 3: the editor, Errors, syntax.md

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. Declared columns with a forgotten delimiter: the key lookup on the one-column header fails first, so the user gets "no column part… Rename the column", not the delimiter advice the page promises; without a header, "1 cells, but columns lists 3" | **Taken.** Both rows give the one-column variant: the delimiter advice takes the place of the list |
| 2 | must-fix. "Fix the cell, or empty it" is wrong when every cell fails the same way: `0,25` with no `decimal`, `0`/`1` in a `Boolean` column, `2.5` in an `Integer` column | **Taken.** When a hint or another type would read the cell, the advice names it: `add decimal: ","`, `declare it as a Number` |
| 3 | should-fix. Under `with partsFormat`, "add it to columns" and "change its key in columns" point at an import with no `columns`; the left-out underline lacks the `data/cities.csv` prefix its neighbours have | **Taken.** A row: with a format, the advice names the format and its module. The underline reads `data/cities.csv has a column region, but this import's columns leave it out. Add it to columns.` |
| 4 | should-fix. `with formats.partsFormat` after `import * as` gets a false message; `...partsFormat` has no row | **Already taken** from part 2: a namespace import works, and spreading has its own row |
| 5 | should-fix. `type: "Number"`, quoted but cased right, is the likeliest habit, and "Did you mean Number?" repeats what was written | **Taken.** `type is written without quotes: type: Number.` |
| 6 | nit. The format error example's line numbers | **Already taken** from part 2 |

syntax.md had no finding. Its optional wording was taken: "used in `columns` to declare a CSV file's columns", since the types themselves declare nothing.

## After the review

- The docs-examples test fails on five examples, all `with` imports in `data-import.md` (three before this round, plus the declared-columns and format examples). The module example of a format parses today. Red by design until the grammar change.
- Every in-page link resolves (837 ids), the four new targets included.
- The mockups (v2, `mockups-3b-declared-columns/`) use the reviewed messages.
