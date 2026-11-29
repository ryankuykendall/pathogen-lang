# Phase 3b, reopened: declared columns, the import's form, and reusable formats

2026-11-28. Your reply to note 88 reopens 3b's language design. You said the mockups look right; this note is about the syntax and the compiler. Note 88's five questions and the docs approval wait on it, except its UI questions 2 to 5 (the icon, the highlighting, the dialog's list, an empty new file), which don't depend on it.

## What you proposed

> I thought that when we initially discussed .csv and .tsv import that we were leaning towards more explicit declarations of columns and types using the 'with {...}' clause. While I appreciate the automatic type detection, it seems like it could be brittle and could easily [be] lost/overwritten if the user wanted to use a different copy [of] the data (because the new file might not have the column names.)
>
> I am also struggling a bit with how the import is naming the variable associated with the import. Even though it is more verbose, I am leaning towards following a format where we reserve a keyword of sorts for each data type and import like the:
>
> ```
> import CSV_DATA as parts from "./data/parts.csv" with { columns: [...] };
> import TSV_DATA as cities from "./data/cities.tsv" with { ... };
> ```
>
> The other thing I am noticing is a lack of reuse for declaring a data format that could be reused in the 'with' clause such as:
>
> ```
> let partsDataFormat = DataFormat({ columns: [ ... ]});
> let citiesDataFormat = DataFormat({ columns: [ ... ]});
>
> import CSV_DATA as parts from "./data/parts.csv" with partsDataFormat;
> import TSV_DATA as cities from "./data/cities.tsv" with citiesDataFormat;
> ```
>
> If we went with CSV_DATA and TSV_DATA, we would need to introduce additional identifiers for JSON_DATA and YAML_DATA. […] In some ways it begs the question, what else would a user want to extract from a CSV file other than its data?

## Before and after

| | The drafts (notes 87 and 88) | With declared columns |
|---|---|---|
| Where a column's type comes from | Read from its cells | Written in the program; read from the cells only when the import declares none |
| A new copy of the data with no header | `header: false` gives arrays of cells, so `part.price` stops working | The declared columns name the cells, in order |
| A copy whose columns were renamed | `part.price` is underlined where it's used: "has no column price" | An error at the import: "has no column price. Its header has: part, cost, count" |
| A copy whose columns were reordered | Works (rows are keyed by the header) | Works (columns are found by name) |
| `N/A` in a number column | The whole column turns to text, and the error appears later, at `sqrt(part.price)` | An error at the import that names the line and the cell |
| An ID column like `1001, 1002` | Read as numbers, until 3c's `columnTypes` | `id: string` |
| Colours or angles in cells | Text | `Color` and `Angle` (a later step) |
| Two files with one shape | The `with { … }` written twice | One format, written once (section 3) |

## You remembered right

Your first sketch was explicit: `with { columnTypes: [string, string, integer, float, angle] }` (decision log §15.2). Decision 11 then settled on "infer by default, plus `columnTypes`". Note 72 answer 2 moved `columnTypes` to 3c, and note 87 question 2 kept 3b to inference only. Both were my recommendations, and both pushed the explicit part later.

Your point is the reason to bring it back into 3b. When types and names come from the file, the program depends on whatever the next copy of the file holds. When the program declares them, a copy that doesn't match fails at the import, with a message that says how.

## 1. Declared columns

```
import parts from "./data/parts.csv" with {
  delimiter: ";",
  columns: { part: string, price: number, count: integer }
};
```

A copy of the same data with no header:

```
import parts from "./data/parts-copy.csv" with {
  header: false,
  columns: { part: string, price: number, count: integer }
};
```

- **An object, not your array.** You wrote `columns: [...]`, and §15.2's sketch was a list of types. A list of types can't name the cells of a file with no header, which is the case you raised. An object holds each name with its type, in the file's order. If you'd rather keep a list, Frictionless's form is one: `columns: [{ name: "part", type: string }, …]`, longer to write.
- **The type names** are decision 12's: lowercase `string`, `number`, `integer` (a number checked to be whole) and `boolean`. They mean a type only inside `columns`, so `let number = 3;` keeps working. `Color` and `Angle` come after: a bare `45` in an angle column needs a unit from somewhere, so they need their own rules.
- **Matching** (question 2): with a header, each declared column is found by name, in any order. Without one, the columns are taken in order, and a row must have as many cells as `columns` names.
- **A copy whose header names differ,** such as `Price (EUR)` or another language, with the columns in the same order: skip the header and name the cells yourself, with `with { header: false, skip: 1, columns: { … } }`. The drafts' `skip` rule already allows this.
- **A cell that doesn't fit** is an error at the import, naming the file, the line and the column, as the ragged-row error does: `data/parts.csv line 47: N/A in count isn't a whole number.`
- **An empty cell** is `null`, as in the drafts. A way to say a column can't be empty can come later.
- **Hover and completion** read the declaration from the import itself, so they work before the file is uploaded or while it's broken.
- **Writing the declaration:** inside `columns: `, completion offers the whole declaration as read from the file, so you don't have to type ten columns by hand.
- **The cost:** these are Pathogen's first type names (decision 12). That's a bigger grammar change than hints that are only literals, and it touches the formatter, highlighting, hover and completion.

`columns` replaces 3c's `columnTypes`. A declaration that names every column you use does what the cast list would have done.

## 2. `CSV_DATA as parts`

I'd keep `import parts from "./data/parts.csv"`:
- **The extension already says it, on the same line.** `import CSV_DATA as parts from "./data/parts.csv"` says CSV twice, and needs an error for when the two disagree (`TSV_DATA` with a `.csv` file). Decision 10 made the extension the type. CUE, Bun and Vite work the same way (survey row 6).
- **One word per format.** `CSV_DATA` and `TSV_DATA`, then `JSON_DATA` (for `.json`, `.geojson`, `.topojson` and `.fold`), `TEXT_DATA`, `SVG_DATA` and the rest. Each is a new name for completion, hover, highlighting and the built-in collision check. Each is also in a style no Pathogen name uses: built-ins are PascalCase (`Color`, `ViewBox`), and keywords lowercase.
- **3a's form is live.** JSON imports reached pathogen.studio on 2026-11-24. A new form means keeping both, or moving stored workspaces over.

What your form gets right, and cheaper ways to get it:
- **It shows that `parts` is a name you chose, not something inside the file.** Decision 2 made a bare name mean "the file's content", and `import parts from` reads that way to anyone who knows JavaScript, but maybe not to everyone. If it reads unclearly to you, one word for every format would make the point without repeating the extension: `import data as parts from "./data/parts.csv";` (question 5b).
- **It could read a file whose extension doesn't say what it is,** such as a `.txt` that's really a table. That's the `type` hint note 87 answer 1 dropped. We could bring it back, reversing that answer. Until then, the docs say to rename the file.
- **It could choose what you take from a file.** See section 4.

YAML isn't one of the planned formats (the decision log plans JSON, CSV and TSV, SVG and text). Adding it is its own question, whatever the import looks like.

## 3. A format you can reuse

With declared columns, reuse matters more: a ten-column declaration copied into every import of a monthly export goes out of step as the copies are edited. Two rules decide how a format can be shared:
- **Imports come first** (docs/modules.md, "Importing"). `let partsDataFormat = …` above an import is an error today.
- **A format has to be known without running the program.** Hover, completion, the "has no column" underline, the playground's check of a CSV with its importers' hints, and the one-read-per-set-of-hints cache all read the hints from the program's text. A `let` can change, and a computed value isn't known until the program runs. That's why hints are literals.

The options:

- **(a) A format exported from a module** (recommended):

  ```
  // formats.pathogen
  module;

  export const partsFormat = DataFormat({
    delimiter: ";",
    columns: { part: string, price: number, count: integer }
  });
  ```

  ```
  // main.pathogen
  import { partsFormat } from "./formats.pathogen";
  import parts2025 from "./data/parts-2025.csv" with partsFormat;
  import parts2026 from "./data/parts-2026.csv" with partsFormat;
  ```

  - Imports stay first, and a `const` can't change. A format can be shared by any number of programs.
  - `DataFormat({ … })` is written out in literals, the same rule as `with { }`, so the editors can read it from the module's text without running it.
  - `partsFormat.columns` is also a value, so a program can use the column names, say for a table's header row.
  - **The cost:** the compiler must load `formats.pathogen` before it reads the CSV (it already loads modules first). The editors must follow `with partsFormat` to the module, much as they follow an imported fn for hover. `DataFormat` is a new built-in name, so it goes through the collision check.
- **(b) Works today, with no new syntax:** a module imports the file once, with its hints, and exports the rows:

  ```
  // parts.pathogen
  module;

  import rows from "./data/parts.csv" with { delimiter: ";" };

  export const parts = rows;
  ```

  I checked this with a JSON file, and it works through the CLI today. But it shares one file's rows, not a format for other files.
- **(c) A schema file beside the data.** Frictionless Data's Table Schema is a JSON file listing `fields` (each a `name`, a `type` and constraints such as `required`), in the file's column order. It keeps that apart from the "dialect": `delimiter`, `header`, `commentChar` and so on. Other tools read those files, but they aren't Pathogen, and the editor couldn't help you write one. Not now.

Later, a glob import (§14.3: `import months from "./data/*.csv"`) would cover "many files, one shape" with one declaration.

## 4. What else would you take from a CSV?

Mostly nothing: the rows are the file. The candidates:
- **The column names, in order,** for a table's header row or a legend. `Object.keys(parts[0])` gives them today, except when the file has no rows: an empty or header-only file gives `[]`, and its columns exist only in hover. A declared format closes that gap (`partsFormat.columns`).
- **One column as a list,** for a scale's largest value: `parts.map {|p| p.price }`, one call away.
- **Lines above the table,** such as a title or a units row (`km, people`). `skip` drops them today. Science exports often have a units row, so it may be worth a member later.
- **Each row's line number,** for your own `assert()` messages. Rare.

So there's one main thing to take, and a per-format word doesn't earn its place. If we ever do want more than the rows, Pathogen's braces already have the syntax, and the editor could list what each format offers: `import { rows as parts, units } from "./data/parts.csv";`. I'd keep the value a plain array of rows (question 7).

## Questions for you

1. **Declared columns in 3b.** *Recommended:* yes. `columns` replaces 3c's `columnTypes`.
2. **How columns are matched.** *Recommended:* by name when the file has a header (any order), in order when it doesn't.
3. **A file column you didn't declare.**
   - **(a)** Left out of the rows; hover says which were left out. *Recommended:* rows hold exactly what you declared, so a copy with extra columns still works.
   - **(b)** Read and inferred as today, so `columns: { zip: string }` fixes one column and leaves the rest.
   - **(c)** An error.
4. **An import with no `columns`.**
   - **(a)** Inferred, as drafted, with completion offering the declaration. *Recommended:* one line still works for a first look. The docs then show how to declare the columns, so a program keeps working with new copies.
   - **(b)** `columns` required on every CSV import.
5. **The import's form.**
   - **(a)** `import parts from "./data/parts.csv"`, as JSON's today. *Recommended.*
   - **(b)** One word for every format: `import data as parts from "./data/parts.csv"`.
   - **(c)** A word per format, as you sketched.
6. **Reuse.**
   - **(a)** A `DataFormat` exported from a module and named after `with`, built in 3b as its second step, after inline `columns`. *Recommended.*
   - **(b)** Only (b) above (a module that exports the rows), for now.
   - **(c)** A schema file beside the data.
7. **The value.** *Recommended:* a plain array of rows, as drafted. Or a table value, `{ rows, columns }`, which every use would then reach through `.rows`.

## What stays and what changes

- **The mockups stand.** Hover and completion may show a declared column differently from one read from the file, and a mockup for "has no column price" at the import comes with the docs revision.
- **The docs drafts change.** `data-import.md`'s CSV section gets a "Declaring the columns" part, and the inference rules get shorter if question 4 goes (b). Then another content review, and your approval.
- **Note 88's question 1** (the 15-digit rule) applies only to inference, so it stands only if question 4 is (a).
- **3b grows:** the first type names in Pathogen, then, as a second step, the loader reading a format's module before the file (question 6a).
- **Nothing pushed.** The three local commits (e1ce09e6, 43eb929c and 08f1a6ec) stay as they are.

After your answers: the docs revision, a mockup of the new import errors, the content review, then the build plan (note 90).

## Answered 2026-11-29

You pointed out that a list keeps the order and the names together:

```
import cities from './data/cities.csv' with {
  columns: [
    {key: 'city', type: string},
    {key: 'population', type: integer},
    ...
  ]
};
```

You're right. My reply overstated it: a list of bare types can't name the columns, but a list of `{ key, type }` can, and §1 above had offered one.

1. **Declared columns in 3b, in your list form:** `columns: [{ key, type }, …]`, with `key` as you wrote it.
2. **One form for this release, yours.** You'd include several forms if they'd draw more users. I'd ship one: each form is another thing to document, complete, format and give errors for, and the list does everything the object form does. A shorthand can be added later without breaking a program; once shipped, it can't be taken away (decision 32's reasoning). The list also has room per column, such as a `header` to rename `Population (2020)`, later.

   **Matching, as I'll draft it:** with a header, each `key` is found in the header by name, in any order. With `header: false`, the list is the file's order, and every row must have as many cells as the list.
3. **A column in the file but not declared:** you lean "error". Open, question B below.
4. **No `columns`:** types are read from the cells, as drafted, and a note lists the types it read, by position. Its shape is question C.
5. **`import parts from "./data/parts.csv"`**, as JSON's today.
6. **A format is an object literal, exported as a `const` from a module and named after `with`.** No `DataFormat` yet, and no schema file. The object is written out, with no computed values, the same rule as `with { … }`.
7. **A plain array of rows.**

Note 88's question 1 (the 15-digit rule) stays live, since answer 4 keeps inference.

### Imports first, and the limit underneath it

- **"Imports come first" is decision 32** (note 12, approved 2026-11-03), and the compiler enforces it today: `import must come before the file's other statements, @font and define included. Only comments and the module; line may come before it.` It was chosen because it can be loosened later without breaking a program. So you're right that it isn't the real limit.
- **How a compile runs today** (`src/host/load-modules.ts`, `resolveModules`):
  1. your file is parsed;
  2. every file it imports, directly or through modules, is read: modules are parsed, and data files are read into values, before any code runs;
  3. the modules run, each after the files it imports;
  4. your file runs.
- **The limit underneath** is that the hints are read in step 2, from the program's text, before anything runs. The editors work the same way: hover, completion and the "has no column" underline read the imports and the data without running your program.
- **A format in a module** is read from that module's syntax tree in step 2. It isn't dynamic: the module only holds it. A computed format would still work in the compiler, since modules run before your file, but hover and completion would then have to run the module. That's why the object is written out.
- **A format in the same file, written out** (`const partsFormat = { … };` above the import), needs no partial build. The loader reads it from the syntax tree, as it reads `with { … }`. Only decision 32 is in the way, and it could be loosened to allow such a `const` before the imports.
- **A computed format in the same file** (`const partsFormat = { columns: names.map … };`) is the case that would need a staged build. Part of your file would have to run before its own imports are read, while the rest of it needs them. Nothing planned needs that.

### New: how a type is written (question A)

Answers 1 and 6 meet at one point. `type: string` works only where Pathogen knows it's reading a type. Inside `with { … }` the grammar can know that. In a module, `export const partsFormat = { … };` is an ordinary value that runs, and today that fails:

```
Error: formats.pathogen line 5, col 26: Undefined variable: string
```

So a type has to be written as a real value, the same way in both places. Bare names inside `with { }` with strings in a module would be two spellings for one thing.
- **(a) Strings:** `{ key: 'population', type: 'integer' }`. *Recommended.*
  - Works in both places today, and Frictionless writes types this way.
  - The editor completes and checks them inside `with { }`, and checks a module's object at the import, pointing to the module's line.
  - It takes "Pathogen's first type names", 3b's biggest grammar cost, out of 3b.
  - It reverses decision 12 for formats only: bare type names stay free for type annotations later.
- **(b) PascalCase built-in values:** `type: Integer`, with `String`, `Number`, `Integer` and `Boolean`.
  - Completed and checked everywhere, as values.
  - These are four new built-in names. No program in the repository declares any of them (1,506 checked, with the built-in-name rule's own check). Stored workspaces need a read-only production scan, with your go-ahead.
  - Decision 12 kept PascalCase for structured types (`Color`, `Angle`).
- **(c) Lowercase built-in values:** `type: integer`, as you wrote it. This is (b) with your spelling, but under decision 18 a declaration such as `let number = 3;` would become an error. `number` is a likely name in programs outside the repository.

### Still open

- **A. How a type is written:** (a) strings, *recommended*; (b) PascalCase values; (c) lowercase values.
- **B. A column in the file that isn't declared.** You lean "error". The case for "left out" comes from your own concern, copies that change:
  - with "error", a new export that gains a column the program never reads stops compiling, though nothing it uses changed;
  - with "left out", it keeps working, and every check that matters still fails at the import: a declared column that's missing, a cell that doesn't fit, a row without a header that has the wrong number of cells.

  The note (C) would list what was left out. If you still prefer an error, I'll draft that.
- **C. The note for types read from the cells.** *Recommended:* a log entry, not a warning, because `--strict` turns warnings into a failed compile, and every import without `columns` would fail.
  - It's labelled with the file, as a module's logs are.
  - It shows wherever `log()` output shows: in the CLI with `--print-logs` and in `--json`'s logs, and in the playground's log panel.
  - It's written as the declaration, in your form and in the file's order, so you can paste it:

  ```
  [data/cities.csv] Column types were read from the cells. To fix them, add:
  columns: [{ key: 'name', type: 'string' }, { key: 'x', type: 'number' }, { key: 'y', type: 'number' }, { key: 'population', type: 'number' }, { key: 'capital', type: 'boolean' }]
  ```

After A to C: the docs revision, mockups of the new import errors and the note, the content review, your approval, then the build plan (note 90).

## Answered 2026-11-29, second round

"Let's go with PascalCase values, left out, and log line are all fine."

- **A. Types are PascalCase built-in values:** `String`, `Number`, `Integer` and `Boolean`. `{ key: "population", type: Integer }` works inline and in a module's object alike. Decision 12 is amended: these four are values, not contextual names, so declaring them is an error under decision 18, and lowercase `let number = 3;` keeps working. They're four new built-in names. The repository has no program that declares them (1,506 checked); the read-only production scan needs your go-ahead before the build is pushed, and the CHANGELOG names all four.
- **B. A column that `columns` doesn't list is left out of the rows,** and a log line names what was left out.
- **C. An import without `columns` logs the types it read,** written as a declaration to paste. Log lines, not warnings.
