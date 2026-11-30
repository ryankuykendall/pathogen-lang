# Phase 3b, step 3: the editors

2026-11-29. Note 91's step 3: hover, completion and the underlines learn CSV imports (docs/data-import.md "In the editor"). In two commits; the second adds to this note.

| Commit | What it does |
|---|---|
| **3a** (this note's first commit) | Each import is looked up by its reading, not its path. Hover describes a CSV file by its rows and columns. Completion offers a row's columns with their types. The underlines name a column no row has, a column `columns` left out, and the delimiter advice. Type words are PascalCase for JSON too. The playground's language-service graph is rebuilt when an import's hints change |
| **3b** | Completion inside `with { }`; a format's mistake on its name after `with`; messages for a half-typed clause |

## Before and after (3a)

| | Before | After |
|---|---|---|
| Hover on a CSV import | `data/cities.csv · an array of 3 objects: name, x, y, population, capital` | `data/cities.csv · 3 rows: name (String), x (Number), y (Number), population (Number), capital (Boolean)`, then a line for each column kept as text, the columns left out, and a one-column header's advice |
| Hover, completion and underlines on a CSV read with hints | nothing: the editors looked a file up by its path, and a file read with hints is kept under its path and hints | the import's own reading, found by where its statement starts |
| Completion types | `name string`, `capital true/false` | `name String`, `capital Boolean`, and `Integer` for a column declared so; in JSON files too |
| A CSV column's type in completion | its first cell's (`null` when that cell is empty) | its column's, declared or read from every cell |
| Underline | `data/cities.csv has no key populaton.` | `has no column populaton. Did you mean population?`; `has a column postcode, but this import's columns leave it out. Add it to columns.`; for a header of one column, the delimiter advice in place of a near name |
| The playground's language-service graph | rebuilt when an import's path changed | also when its hints change (a mistake as it's typed included), or a line above the imports moves where they start |

## Decided while building (3a)

- **One rule for which reading an import is,** in the evaluator and the editors: by its file and where its statement starts, when that names a reading of the import's own file; else the file's only reading; a file read two ways isn't guessed at. `isReadingOf` (`src/data/data-files.ts`) is shared; the editors' lookup is `dataFileOf` (`src/host/load-modules.ts`).
- **A CSV column's type comes from the table,** never from its first cell, so an empty first cell doesn't make it `null`.
- **The delimiter advice on a file that reads** is shown only when its rows split at that delimiter into as many parts as the header (the first 1,000 rows). A column of notes whose header holds a `;` (`Notes; misc`) reads as it should, so it gets no advice (code review).
- **Hover's prose for JSON is unchanged** (`an array of 3 numbers`, `true/false values`); only the completion details changed words.

## For your approval: wordings the docs and mockups don't give (3a)

The docs give hover's rows line and one "kept as text" reason; mockups v2 give "Left out, since columns doesn't list it: postcode". These follow them:

| Case | Hover |
|---|---|
| A whole number of more than 15 digits | `id (String): kept as text because line 2 holds 4012888888881881, a whole number of more than 15 digits` |
| A cell that isn't a number, in a column of numbers | `count (String): kept as text because line 3 holds N/A, which isn't a number` |
| A cell that isn't true or false, in a column of them | `flag (String): kept as text because line 3 holds yes, which isn't true or false` |
| Two columns left out | `Left out, since columns doesn't list them: region, notes` |
| Without a header | `data/points.csv · 3 rows of 2 cells: Number, Number` |
| An empty file; one with only a header | `data/empty.csv · no rows`; `data/header.csv · no rows: name (String), x (String)` |
| More than 12 columns | `…, … (15 columns)`, as JSON's keys stop |
| A header of one column | the rows line, then the advice its errors give: `The header is one column, part;count: if the file is separated by semicolons, import it with { delimiter: ";" }.` |

## For the CHANGELOG (step 9)

- **Changed:** completion names a JSON key's type as a CSV declaration writes it: `Number`, `String`, `Boolean` (was `number`, `string`, `true/false`).

## Checks (3a)

- The full suite; `npm run build` with its declarations; lint on the changed lines; a code review (no critical findings; the advice false positive fixed, the shared rule moved to one function, a test that a column's value isn't offered columns).
- No semantics audit: the language services don't change what a program compiles to.
- `project-docs/modules/verify/verify-3a-step4.mjs`, step 4's hand-run gate, expects the new type words.

## Left for later

- A header-only CSV gets no completion after a row's dot: there's no row to reach. The table knows the columns, so it could; left as is (code review suggestion).
