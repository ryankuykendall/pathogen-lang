<!--
  Data Imports (phase 3a; project-docs/modules/72-phase-3-design-round.md).
  JSON files imported by a name. Phase 3b (notes 87, 89 and 90; reviewed twice,
  approved 2026-11-29) adds CSV and TSV, the `with { … }` hints, declared columns
  (which replace 3c's `columnTypes`), and formats kept in a module. Committed
  with 3b's grammar change: the `with` examples don't parse until then. The
  memory gate (note 93) kept CSV at 50 MB, about two million short rows, which
  docs/cli.md "Data files" now says. Text files (.txt) were held on 2026-11-24 and struck
  for good on 2026-12-11 (note 101); their drafts are in project-docs/modules/held-text-imports/.
  YAML files (.yaml, .yml; notes 132 to 134, approved 2026-12-06) are read by
  the `yaml` library (note 133), as YAML 1.2, into the values a JSON file gives.
  Committed ahead of the build: no YAML import works until it ships.
  Workspace behaviour (data files in the tree, the editor, uploads, limits):
  docs/workspace-files.md.
-->

# Data Imports

> **Prerequisites:** This page assumes you know how imports work ([Modules](#modules-importing)) and where a program finds its [project folder](#projects-the-project-folder).

A drawing often comes from data: a table of sizes, the places on a map, a profile measured by someone else. Keep the data in a file of its own, as it came, and import it by a name. The name holds the file's content, ready to use:

In `data/gears.json`:

```json
[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 150, "y": 50, "radius": 28, "teeth": 8 }
]
```

```pathogen
// main.pathogen
import gears from "./data/gears.json";

define ViewBox(0, 0, 200, 100);

for (gear in gears) {
  star(gear.x, gear.y, gear.radius, gear.radius - 6, gear.teeth);
  circle(gear.x, gear.y, gear.radius * 0.3);
}
```

Compiling `main.pathogen` draws a 12-tooth gear on the left and an 8-tooth gear on the right. To add a gear or change a size, edit the table: the program stays as it is.

**Know these before you start:**

- **A data file is imported by a name,** without braces: `import gears from "./data/gears.json";`. Braces and `* as` are for [modules](#modules-importing).
- **Data files are JSON, YAML or CSV:** `.json`, or a format built on JSON (`.geojson`, `.topojson`, `.fold`); `.yaml` or `.yml`; and `.csv` or `.tsv` for a table. Any other extension is an error ([File types](#data-import-file-types)).
- **In a YAML file, quote a colour:** `stroke: "#1f2a44"`. Without quotes, the `#` starts a comment and `stroke` is `null` ([YAML](#data-import-yaml)).
- **A CSV or TSV file can take hints** after its path, such as its columns and their types, or the character between its cells: `import prices from "./data/prices.csv" with { delimiter: ";" };` ([Hints](#data-import-hints)). Hints you use in several imports can live in a module ([A format in a module](#data-import-a-format-in-a-module)).
- **What you import is fixed.** You can't change the data; copy it first ([What you import is fixed](#data-import-what-you-import-is-fixed)).
- **The rules of every import hold:** imports come first; the path is written in full and follows [Writing paths](#projects-writing-paths); it can't leave the project folder; and the name can't be a [built-in name](#syntax-built-in-names) or one your file already declares.
- **Each data file is read once per compile for each set of hints,** however many files import it. Every importer that gives the same hints sees the same value: hints in another order, or a hint given its default, count as the same.
- **Data imports work wherever imports do:** in the CLI and VS Code, and in a saved playground workspace, which holds data files beside its programs ([Data files](#workspace-files-data-files)).

## File types

| Extension | Read as | The name holds |
|---|---|---|
| `.json`, `.geojson`, `.topojson`, `.fold` | JSON | the JSON value: an array, an object, a number, a string, `true`, `false` or `null` |
| `.yaml`, `.yml` | YAML 1.2 | the YAML value, which is a JSON value: an array, an object, a number, a string, `true`, `false` or `null` ([YAML](#data-import-yaml)) |
| `.csv` | CSV, with commas between cells | an array of rows, each an object keyed by the header, or with `header: false` and no `columns`, an array of its cells ([CSV and TSV](#data-import-csv-and-tsv)) |
| `.tsv` | CSV, with tabs between cells | the same |

Any other extension is an error that lists these. A file is read by its extension, so to read a table saved as `.txt` or `.dat`, rename it to `.csv` or `.tsv`. A `.pathogen` file is a [module](#modules-importing): import its names with braces or `* as`. An `.svg` file is imported by a name too, but it isn't data: the name holds the file's shapes ([SVG Import](#svg-import-svg-import)).

## JSON

JSON values become Pathogen values as you'd expect:

| JSON | Pathogen |
|---|---|
| an object | an [object](#objects-object-literals), its keys in the order the file has them |
| an array | an [array](#syntax-arrays) |
| a number | a number |
| a string | a string |
| `true`, `false` | `true`, `false` |
| `null` | `null` |

- **Read a key** with a dot, `gear.radius`, or with brackets for a key that isn't a name or is a [keyword](#syntax-variables): `place["Population (2020)"]`, `label["text"]` ([Reading Properties](#objects-reading-properties)).
- **`length` always takes brackets.** On an object, `.length` is the number of keys, even when the file has a `length` key: write `beam["length"]`.
- **A key that isn't there reads as `null`,** as for any object. Check with [`.has()`](#objects-checking-key-existence) when a key is optional, or ask for the type you need: `isNumber(gear.bore)` is `false` for a missing key, for `null` and for anything else that isn't a number ([Type Tests](#stdlib-type-tests)).
- **Numbers are plain numbers.** An angle stored in degrees and passed as it is reads as radians, with no warning. Give it its unit: `gear.angle * 1deg` ([Angle units](#syntax-angle-units)).
- **The file must be strict JSON,** as JavaScript's `JSON.parse` reads it: no comments and no commas after the last item. A key written twice keeps its last value.
- **GeoJSON, TopoJSON and FOLD** (origami crease patterns) are JSON, read the same way, and their coordinates come as the file has them. GeoJSON's are longitude and latitude in degrees, north up, so scale them to your ViewBox and flip y. TopoJSON keeps its shapes as shared arcs, often written as steps from the last point: the file reads fine, but drawing it takes a reader of your own.

## YAML

A YAML file holds the values a JSON file holds, written for people: indentation instead of braces, most text without quotes, and comments. Settings files and hand-kept lists are often YAML.

In `data/gears.yaml`:

```yaml
# One entry for each gear.
- name: drive
  x: 55
  y: 50
  radius: 40
  teeth: 12
- name: idler
  x: 150
  y: 50
  radius: 28
  teeth: 8
```

`import gears from "./data/gears.yaml";` gives the array that `gears.json` gives at the top of this page, and the program there draws the same two gears. Read a key as in a JSON file: `gear.radius`, or `place["Population (2020)"]` with brackets ([JSON](#data-import-json)).

| YAML | Pathogen |
|---|---|
| a mapping: `key: value` lines, or `{ key: value }` | an [object](#objects-object-literals), its keys in the order the file has them |
| a sequence: `- ` lines, or `[ … ]` | an [array](#syntax-arrays) |
| `12`, `-3`, `+12`, `1.5`, `6.02e23`, `0x1F` (31), `0o17` (15), without quotes | a number. `1e400` is too large to read, as in a JSON file |
| `.inf`, `-.inf`, `.nan` | the numbers Infinity, −Infinity and NaN. A JSON file can't hold these; a path that's given one warns ([Numbers SVG cannot draw](#debug-numbers-svg-cannot-draw)) |
| `true`, `True`, `TRUE`, `false`, `False`, `FALSE` | `true`, `false`. Other mixes, such as `tRUE`, are strings |
| `null`, `Null`, `NULL`, `~`, or nothing after the colon | `null` |
| anything else, and anything in quotes | a string |

A `|` or `>` block is a string over several lines: `|` keeps the line breaks, `>` joins the lines with spaces.

**A comment** starts with `#` at the start of a line, or after a space, and runs to the end of the line. `#` with no space before it is text: `colour: red#comment` is the string `"red#comment"`.

**Indentation is the structure.** A value on the lines below its key is indented further, with spaces: a tab can't indent. The keys of one mapping, and the `- ` items of one list, start in the same column. Any number of spaces works, as long as they line up. A list may start at its key's column: `items:`, then `- a` on the next line.

### Text without quotes: the traps

Most text needs no quotes, but these don't read as they look:

- **A colour needs quotes.** `#` after a space starts a comment, so `stroke: #1f2a44` reads as `stroke: null`. Write `stroke: "#1f2a44"`. The same cuts text short: `title: Gear #2` reads as `"Gear"`.
- **A leading zero is dropped:** `zip: 02134` is the number 2134, and `0930` is 930. A CSV cell keeps them as text. Write `"02134"`.
- **Quotes make a string:** `"12"` is the string `"12"`, not the number. In a CSV file, quotes don't change a cell's type.
- **A version needs quotes:** `1.10` is the number 1.1. Write `"1.10"`.
- **A list item needs a space after its `-`.** Under `sizes:`, the lines `-1` and `-2` read as one string, `"-1 -2"`. Write `- -1`.
- **Text that starts with punctuation needs quotes:** `&`, `*`, `!`, `@`, `` ` ``, `%`, `,`, `|`, `>`, `[` and `{` each mean something else. Most give an error, but `&` doesn't: `handle: &gears` names an anchor, and `handle` is `null`. Write `handle: "&gears"`.
- **A date is a string,** as written: `2026-12-05`.

Pathogen reads YAML 1.2. A file written for a tool that reads the older 1.1 may differ: there, `yes`, `no`, `on` and `off` were `true` and `false`, and `0755` was octal. Here `country: NO` is the string `"NO"`; write `true` or `false`, and write octal as `0o755`.

A file that starts with `%YAML 1.1` asks to be read by 1.1's rules, and is a mistake: remove the line, and check its `yes`, `no`, `on` and `off`, its numbers with a leading 0, and times such as `1:30`, which 1.1 read as numbers.

### Keys

- **Keys are strings.** `1: one` has the key `"1"`, and `true: x` the key `"true"`. Read them with brackets: `sizes["1"]`.
- **A key written twice in one mapping is a mistake.** A JSON file keeps the last value; YAML doesn't allow it.
- **A key that's a list or a mapping,** which YAML writes `? [1, 2]`, is a mistake: Pathogen's keys are strings.

### Sharing values

An anchor, `&name`, names a value, and an alias, `*name`, repeats it further on. A merge key, `<<`, copies a mapping's keys into another, so many entries can share their defaults:

```yaml
defaults: &defaults
  radius: 20
  teeth: 10
gears:
  - name: drive
    <<: *defaults
    teeth: 12
  - name: idler
    <<: *defaults
```

Saved as `data/shop.yaml` and imported with `import shop from "./data/shop.yaml";`, `shop.gears[0]` is `{ name: "drive", radius: 20, teeth: 12 }`, and `shop.gears[1]` is `{ name: "idler", radius: 20, teeth: 10 }`. Their keys come in the file's order, the copied ones where `<<` is. `shop.defaults` is there too.

- **A key written beside `<<` wins** over the one it copies, before or after it.
- **`<<: [*small, *steel]`** copies from several. Where two have the same key, the first listed wins.
- **An alias comes after its anchor.** An alias before it, or inside the value it names, is a mistake.
- **Aliases can repeat up to 1,000,000 values in all,** each counted as if written out. A file past that is refused: aliases inside aliases multiply fast.

### One document, and the rest

- **A file holds one value.** YAML can hold several in one file, each called a document and started by a `---` line. A `---` at the top is fine, but a second document is a mistake: an import reads one value. Split the file in two.
- **An empty file, one with only comments, or one with only `---` is `null`.** (An empty JSON file is a mistake.)
- **Tags:** a tag, written before a value, says how to read it. `!!str 12` is the string `"12"`, and `!!int "12"` the number 12. Pathogen reads `!!str`, `!!int`, `!!float`, `!!bool`, `!!null`, `!!seq` and `!!map`; any other tag, such as `!!binary` or `!Ref`, is a mistake.
- **A number too large to hold,** such as `1e400`, is a mistake, as in a JSON file. Write `.inf` for infinity.
- **Nesting goes 100 deep at most.**
- **A YAML file takes no hints:** `with { }` is for CSV files.

## CSV and TSV

A CSV file is a table, as a spreadsheet saves it: the first line names the columns, and each line after it is a row. Save or download the sheet as CSV from Excel, Numbers or Google Sheets. In Excel, choose **CSV UTF-8**: its plain "CSV" can't be read once the table holds a letter such as ø or é. Numbers and Google Sheets write UTF-8 already.

In `data/cities.csv`:

```text
name,x,y,population,capital
Oslo,60,30,709000,true
Bergen,25,28,286000,false
Tromsø,75,8,77000,false
```

```pathogen
// main.pathogen
import cities from "./data/cities.csv";

define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.capital) {
    circle(city.x, city.y, 7);
  }
}
```

`cities` is an array of three rows. Each row is an object keyed by the header, in the header's order: `cities[0]` is `{ name: "Oslo", x: 60, y: 30, population: 709000, capital: true }`. The numbers are numbers and the `true` is `true`, so the program uses them as they are.

Here each column's type comes from its cells ([How cells are read](#data-import-how-cells-are-read)). To state the types in your program, so that every copy of the file is checked against them, declare the columns.

A `.tsv` file is read the same way, with a tab between cells.

### Declaring the columns

`columns` lists the columns your program uses, each with a key and a type:

```pathogen
import cities from "./data/cities.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "x", type: Number },
    { key: "y", type: Number },
    { key: "population", type: Integer },
    { key: "capital", type: Boolean }
  ]
};
```

Now the file must match the program. If a new copy of `cities.csv` renames `population`, or holds `N/A` in it, the import stops with an error that names the line, rather than the program failing later where it uses the column.

| Type | A cell reads as | Such as | Not, so the import stops |
|---|---|---|---|
| `String` | its text, as written | `Oslo`, `02134`, `"1,234"` | (every cell is text) |
| `Number` | a number | `12`, `-3.5`, `.5`, `1e3`; `007` reads as 7 | `"1,234"`, `$12`, `12%`, `0x1F`, `NaN`, `Infinity`, `N/A`, and a whole number of more than 15 digits |
| `Integer` | a whole number | `12`, `-3`, `1e3`; `12.0` reads as 12, and `007` as 7 | `2.5`, and whatever `Number` doesn't read |
| `Boolean` | `true` or `false` | `true`, `FALSE`, `True` | `yes`, `1`, `0` |

- **An empty cell is `null`,** in a declared column as in any other.
- **`Integer` is a number checked to be whole.** Pathogen has one kind of number.
- **Past 15 digits, a whole number may lose its last ones,** so a cell that long stops the import in a `Number` or `Integer` column. Declare a long ID as a `String`.
- **`decimal` applies to `Number` and `Integer` columns:** with `decimal: ","`, `0,25` is 0.25.
- **With a header,** each key is found in the header by its name, in any order. The letter case must match: `population` doesn't find `Population`. The rows hold the columns in the order `columns` lists them. A key the header doesn't have stops the import, and the error lists the header's names.
- **With a header, a column the file has but `columns` doesn't list is left out of the rows,** so a new copy of the file that adds a column still works. Only the columns `columns` lists need a name of their own: a left-out column may have no name, or share one. If a new copy adds `region` and `notes` columns, the log names them ([Console Output](#debug-console-output)):

  ```text
  [line 1] data/cities.csv: region and notes aren't in columns, so the rows leave them out.
  ```

- **Without a header** (`header: false`), `columns` names the cells in the file's order, and each row is an object keyed by `columns`, as with a header. Nothing is left out: `columns` lists every cell, and every row must have as many cells as `columns` lists.
- **A header whose names differ from yours,** such as `Price (EUR)` or a header in another language, can be skipped, and the cells named by `columns` in order: `with { header: false, skip: 1, columns: [ … ] }`, listing every column.
- **A key can be any name,** as a header's can. One that isn't a Pathogen name is read with brackets: `place["Population (2020)"]`.
- **`String`, `Number`, `Integer` and `Boolean` are [built-in names](#syntax-built-in-names),** so they can't be declared. Lowercase `string` and `number` are ordinary names.

### How cells are read

Without `columns`, each column gets one type, from all of its cells:

| When a column's cells are all | They become | Such as |
|---|---|---|
| numbers | numbers | `12`, `-3.5`, `+2`, `.5`, `1e3`, `-2.5E-4` |
| `true` or `false`, in any letter case | `true` and `false` | `true`, `FALSE`, `True` |
| anything else | strings, as written | `Oslo`, `02134`, `"1,234"` |

Empty cells don't count toward the type: each one is `null`, in any column. A column whose cells are all empty counts as strings.

- **One cell that isn't a number makes its whole column strings.** So a column never holds a number in one row and a string in the next. Hover names the first cell that did it ([In the editor](#data-import-in-the-editor)). Declare the column `Number` to have that cell stop the import instead. A program that tests each cell with `isNumber` gets `false` on every row of such a column and no error, so when nothing draws, look here first.
- **An empty cell is still `null`,** and `null` in arithmetic is an error. In a column with gaps, check first: `if (isNumber(city.population)) { … }` ([Type Tests](#stdlib-type-tests)). The check and the comparison can share one condition, `if (isNumber(city.population) && city.population > 100000)`, since `&&` works out its right side only when the left passes ([Logical Operators](#syntax-logical-operators)).
- **These are read as text, so their column is strings too:**
  - **A leading zero:** `007`, `02134` or `-007`. ZIP codes, part numbers and times such as `0930` keep their zeros. `0`, `0.5` and `-0.25` are numbers. A column declared `Number` reads `007` as 7.
  - **A whole number of more than 15 digits** (no `.`, no exponent), such as a card number or a long ID: past 15 digits, a number may lose its last ones. A long decimal, such as `0.30000000000000004`, stays a number.
  - **Thousands separators** (`"1,234"`, as a spreadsheet quotes it, or `1 234`), **currency and percent** (`$12`, `12%`), **hex** (`0x1F`), and **`NaN` and `Infinity`**.
  - **Dates and times,** such as `2026-11-02` and `09:30`.
- **A code with an `E` between digits,** such as `1E5`, reads as a number with an exponent: 100000. Declare a column of such codes `String` to keep them as written.
- **A column of `0` and `1` holds numbers,** not `true` and `false`.
- **Only an empty cell is `null`.** `NA`, `N/A`, `null` and `-` are text, so a column of numbers holding one becomes strings, and hover names the line. Empty those cells to keep the numbers.
- **A column of numbers that you want as text,** such as order numbers `1001` and `1002`: declare it `String`, and each cell stays as the file has it, `1.50` included.
- **Numbers are plain numbers,** as in JSON: give an angle in degrees its unit, `row.angle * 1deg`.
- **The types it read are logged** as a declaration you can paste into the import ([Console Output](#debug-console-output)). For the cities example above, whose import has no hints:

  ```text
  [line 2] data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: [{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Number }, { key: "capital", type: Boolean }] }
  ```

  When the import has hints already, the log gives `columns: [ … ]` to add inside its `with { }`. Without a header, it gives each column's type in order, with a key for you to fill in: `{ key: "…", type: Number }`.

  VS Code doesn't show log output. There, hover on the imported name shows the same types and the columns left out, and completion after `columns: ` writes the declaration ([In the editor](#data-import-in-the-editor)).

**Cells and quotes:**

- **Spaces around a cell are dropped,** so `Oslo, 60, 30` reads as `Oslo`, `60` and `30`. So are spaces around a header's names: `name, x, y` names the columns `name`, `x` and `y`. Tabs aren't dropped.
- **A cell in double quotes** can hold the delimiter, line breaks, and spaces at its ends: `"Oslo, Norway"`. Spaces outside the quotes are dropped, as for any cell. Inside the quotes, write a quote as two: `"the ""old"" town"` reads as `the "old" town`. A quote anywhere else in a cell is an ordinary character: `5'11"` reads as written.
- **Quotes don't change a cell's type:** `"12"` is the number 12. They're how a cell holds the delimiter.
- **An empty cell** is one with nothing in it, only spaces, or `""`.
- **Blank lines are skipped,** anywhere in the file, and so are rows of empty cells, such as `,,,,`, which spreadsheets write for rows that were once formatted.
- **The file is UTF-8.** An invisible mark at its start (a byte-order mark, which Excel's CSV UTF-8 writes) is dropped, and a line can end in `\r\n`, `\n` or `\r`. A file of plain English letters, digits and punctuation reads whether or not it was saved as UTF-8.

**The header:**

- **The header's names are the keys,** or with `columns`, the keys it lists. Read one with a dot, `city.population`, or with brackets for a name that isn't a Pathogen name or is a keyword: `place["Population (2020)"]`. As in JSON, `length` always takes brackets: `beam["length"]`.
- **Every column needs a name, and a name of its own** (with `columns`, every column it lists). A column with no name, and two columns with the same name, are errors that name the line ([Errors](#data-import-errors)). Columns at the end with no name and no cells, such as the `,,` that ends `name,x,y,,`, are dropped: spreadsheets write them too.
- **Every row has as many cells as the header.** A row with more or fewer is an error that names its line.
- **A file that's empty,** or holds only a header, gives an empty array.

### Hints

After the path, `with { … }` says how to read the file. A European spreadsheet often saves CSV with semicolons between cells and commas in its numbers.

In `data/prices.csv`:

```text
part;price;weight
bolt;0,25;1,5
nut;0,10;0,8
```

```pathogen
import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };
```

`prices[0]` is `{ part: "bolt", price: 0.25, weight: 1.5 }`.

| Hint | Default | What it does |
|---|---|---|
| `columns` | none: types come from the cells | the columns your program uses, each `{ key: "…", type: … }` ([Declaring the columns](#data-import-declaring-the-columns)) |
| `header` | `true` | `true`: the first line names the columns. `false`: every line is a row, and each row is an array of its cells, or with `columns`, an object keyed by it |
| `delimiter` | `","` for `.csv`, a tab for `.tsv` | the character between cells, such as `";"` or `"\|"`. A tab is written `"\t"`. It can't be a space, a double quote or a line break |
| `decimal` | `"."` | `","` reads `3,25` as 3.25. Then `.` isn't a decimal point, so `1.234,5` is text. It can't be the same as the delimiter |
| `skip` | `0` | how many lines to skip before the header (with `header: false`, before the first row), counting every line, blank and comment lines included |
| `comment` | none | one character: a line that starts with it is skipped, before the header or after it |

- **Each hint's value is written out:** `delimiter: ";"`, not a variable. The file is read before your program runs, so the program can't choose how it's read. To give several imports the same hints, name a format kept in a module after `with` ([A format in a module](#data-import-a-format-in-a-module)). A `const` in your own file won't do: imports come before everything else in a file.
- **Hints are for CSV and TSV files.** `with` on a JSON file or a module is an error.
- **The same file with other hints is a value of its own,** read once for those hints.

**Notes and a title above the table** are common in files that come from instruments. Skip them by count, or as comments:

```text
# Survey of 2026-11-02
# depth in metres
station,depth
1,2.5
2,4.1
```

```pathogen
import survey from "./data/survey.csv" with { comment: "#" };
```

`with { skip: 2 }` reads this file the same way.

**Without a header,** and without `columns`, each row is an array of its cells, typed by column as before:

```text
10,20
40,25
70,60
```

```pathogen
import points from "./data/points.csv" with { header: false };

for (point in points) {
  circle(point[0], point[1], 3);
}
```

`points[0]` is `[10, 20]`. A row with more or fewer cells than the first row is an error.

### A format in a module

Hints you use in several imports, such as the columns of a table you export every month, can be written once in a module and named after `with`:

```pathogen
// formats.pathogen
module;

export const partsFormat = {
  delimiter: ";",
  decimal: ",",
  columns: [
    { key: "part", type: String },
    { key: "price", type: Number },
    { key: "count", type: Integer }
  ]
};
```

```pathogen
// main.pathogen
import { partsFormat } from "./formats.pathogen";
import parts2025 from "./data/parts-2025.csv" with partsFormat;
import parts2026 from "./data/parts-2026.csv" with partsFormat;
```

- **After `with`, a name is a format imported from a module:** with braces, under its own name or another (`import { partsFormat as euroFormat }`), or through a namespace import (`with formats.partsFormat`). Its import can be anywhere among the imports. `with partsFormat` reads the file exactly as writing its hints out in `with { … }` would.
- **The format is written out where it's exported:** an object of hints whose values are strings, numbers, `true` or `false`, and a `columns` list whose types are `String`, `Number`, `Integer` and `Boolean`. Any other name, a call or `...` inside it is an error. So is passing a format on from another module, as [Exporting](#modules-exporting) shows for other names: import it from the module that writes it out. The file is read before your program runs, so the format must be readable from the module's text.
- **A format without `delimiter` reads a `.csv` file with commas and a `.tsv` file with tabs.** One with `delimiter: ";"` reads either with semicolons.
- **It's checked where an import uses it.** A mistake in it is shown once, at its line in the module, with the import that brought the module in, however many imports use the format. Compiled on its own, the module has no error: until an import uses it, a format is an ordinary object. Had line 5 read `delimeter: ";"`:

  ```text
  Error: formats.pathogen line 5, col 3: delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.
    imported from main.pathogen line 2
  ```

- **A format is also a value,** so a program can read it. `partsFormat.columns.map {|column| return column.key; }` lists the keys, say for a table's header row.
- **One format is one set of hints.** `with { ...partsFormat, skip: 1 }` is an error: for a file that needs one hint changed, export a second format, with every hint written out.

## What you import is fixed

Imported data is fixed, as a module's exports are ([Modules](#modules-what-you-import-is-fixed)), so every file that imports it sees the same values:

| You try | Result | Instead |
|---|---|---|
| `gears = [];` | error: an imported name can't be given a new value | declare your own: `let myGears = …` |
| `gears.push(row);` | error | copy it first: `let myGears = [...gears]; myGears.push(row);` |
| `gears[0].teeth = 16;` | error | make a new object: `let bigger = { ...gears[0], teeth: 16 };` |

**Fixed goes all the way in.** The objects and arrays inside the data stay fixed wherever they go. `[...gears]`, `.filter`, `.slice` and `.sort` give a new array, which you can add to, but its items are still the file's objects, so after `let myGears = [...gears];`, `myGears[0].teeth = 16;` is an error too. To change the items, copy each one as you make the array:

```pathogen
let myGears = gears.map {|gear| return { ...gear }; };
myGears[0].teeth = 16;
```

`{ ...gear }` copies one level: an array inside each gear is still the file's, so copy it too if you change it. Values you work out from the data, such as `gears.map {|gear| return gear.radius * 2; }`, are new and yours. A CSV file's rows are fixed in the same way.

## In the editor

In VS Code and the playground, the editor reads the data files a program imports:

- **Hover** an imported name to see what it holds:
  - `gears` shows `data/gears.json · an array of 2 objects: name, x, y, radius, teeth`;
  - `cities` shows `data/cities.csv · 3 rows: name (String), x (Number), y (Number), population (Number), capital (Boolean)`. A column's type is named as you'd declare it, whether it was declared or read from the cells.

  A column of strings that holds some numbers, or some `true` and `false`, names the first cell that kept it as text: `zip (String): kept as text because line 3 holds 02134, which starts with a zero`. With `columns`, hover also names the columns it left out.
- **Completion** offers an object's keys after a dot, with each one's type (`Number`, `String`, `Boolean`, `array`, `object`, …): after `gears[0].`, and after the name of a loop over the array, `gear.` in the example at the top. A row's columns come the same way, after `city.`. A number, a string and `true`/`false` are named as a CSV declaration writes them, in JSON files and CSV files alike. A key that needs brackets, such as `length` or `Population (2020)`, is offered in its bracket form.
- **A key no item has** is underlined with the nearest one: `data/gears.json has no key radus. Did you mean radius?`, and for a CSV file, `data/cities.csv has no column populaton. Did you mean population?`. A column the file has but `columns` left out is underlined too: `data/cities.csv has a column region, but this import's columns leave it out. Add it to columns.` A JSON key that only some items have isn't underlined: it may be optional. An underlined name doesn't stop the program: reading it gives `null`. Hover the underline to read the warning; in the playground it's also a **warn** row in the console. The playground checks the program in the preview, and the modules it imports, each time that program compiles without an error; a file it doesn't import isn't checked.
- **A file read with the wrong delimiter** has a header of one column, whose name is the whole first line. Its rows then have too many cells, when their numbers hold commas, or the file reads as that one column. Either way, the error, the underline on a column it doesn't have, and the hover say what to add: `The header is one column, part;price;weight: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }`. `decimal: ","` is named only when the file's numbers hold commas, and a tab-separated `.csv` is told to rename itself to `.tsv` ([Errors](#data-import-errors)).
- **Inside `with { }`,** completion offers the hints. After `columns: `, it offers the whole list as read from the file, ready to edit, and after `type: `, the four types. A hint that's wrong is underlined as you type, with the message the compile would give. A mistake in a format kept in a module is underlined at its line in the module, and on its name after `with`.
- **Editing a data file** rechecks the files that import it, and redraws the preview, as editing a module does.
- **A large YAML file in the playground** isn't read for hover and completion: reading it there would hold up typing. Past about 200 KB, hover on its name gives only its size, and completion doesn't offer its keys. A key it doesn't have is still underlined after each compile, and the program draws as usual. VS Code and the CLI read it at any size.

## In each tool

- **CLI.** `pathogen-lang main.pathogen` reads each data file from disk, starting at the file the import is written in, as for modules. A data file can be up to 50 MB; `--max-data-size=<MB>` raises that ([CLI](#cli-data-files)).
- **VS Code.** Data files work as in the CLI, up to 50 MB; the `pathogen.maxDataSize` setting raises that. Editing or saving a data file redraws the preview when its program is shown, and rechecks the open files that import it. Past about 1 MB, a YAML file is slow to read in VS Code: about half a second for each MB, 20 to 40 times as long as the same data in JSON. While a program that imports it is open or in the preview, VS Code reads it again each time you pause while editing it. With a 5 MB file, the underlines and hover in your Pathogen files wait about 3 seconds after each pause; when the preview shows a program that imports it, so do the preview and your other extensions. Typing itself isn't held up. To avoid the wait, keep large data in JSON, or close the preview and the files that import it while you edit it.
- **Playground.** A saved workspace holds data files beside its programs: uploaded, in the tree, and edited in the editor ([Data files](#workspace-files-data-files)). There, a data file can be up to 5 MB, and a workspace up to 50 MB and 20 files, data files included ([Limits](#workspace-files-limits)). An [unsaved scratch buffer](#projects-in-each-tool) has no files beside it, so an import there is an error.

## Errors

A mistake in a data file names the file and the line, and the import that read it, as an error in a module does ([Errors in other files](#modules-errors-in-other-files)):

```text
Error: data/gears.json line 3, col 3: expected , or ] after an array item
  imported from main.pathogen line 2
```

| Situation | Message |
|-----------|---------|
| JSON that isn't valid | `data/gears.json line 3, col 3: expected , or ] after an array item`, then `imported from main.pathogen line 2`. Each message says what was expected where the reading stopped |
| YAML that isn't valid | Each message says what's wrong at the place, and what to write instead. The ones met most: |
| A tab for indentation | `data/gears.yaml line 3, col 1: a tab indents this line. YAML indents with spaces.`, then `imported from main.pathogen line 2` |
| A key out of line with the keys above it | `data/gears.yaml line 4, col 2: this key isn't lined up with the keys above it. The keys of one mapping start in the same column.` |
| `: ` inside a value | `data/book.yaml line 1, col 8: ": " here would start a key inside a value. If it's part of the text, put the text in quotes: "Gears: a study". If it's a key, start it on a line of its own.` |
| No space after a key's colon | `data/gears.yaml line 2, col 3: YAML can't read a key on this line. A key is followed by a colon and a space, such as radius: 4, on one line.` |
| A quote never closed | `data/book.yaml line 1, col 8: the " on this line isn't closed before the file ends. Close it, or if the " is part of the text, put the text in single quotes.` |
| A `[` or `{` never closed | `data/sizes.yaml line 2, col 1: the [ on line 1 isn't closed. End the list with ] before this line.` |
| A value that starts with a character YAML keeps | `data/people.yaml line 1, col 9: text can't start with @ in YAML. Put it in quotes: "@gears".` |
| A key written twice | `data/gears.yaml line 5, col 3: radius is written twice in this mapping; the first is on line 3. Remove one of them.` |
| A second document | `data/gears.yaml line 7, col 1: a second document starts here. An import reads one: split the file in two.` |
| A tag Pathogen doesn't read | `data/stack.yaml line 4, col 9: the tag !Ref isn't one Pathogen reads. Remove it, or use !!str, !!int, !!float, !!bool, !!null, !!seq or !!map.` |
| An alias with no anchor before it | `data/gears.yaml line 9, col 11: *defaults names no anchor above this line. Set &defaults on a value before it.` |
| Aliases that add too much | `data/gears.yaml: its aliases add more than 1,000,000 values. Write the repeated values out, or split the file.` |
| A number too large | `data/sizes.yaml line 2, col 7: the number 1e400 is too large. For infinity, write .inf.` |
| Too deep | `data/gears.yaml line 102, col 5: this is nested more than 100 deep. Flatten the data, or split it into files.` |
| A file that starts with `%YAML 1.1` | `data/old.yaml line 1, col 1: %YAML 1.1 asks for YAML 1.1. Pathogen reads YAML 1.2: remove this line, and check the file's yes, no, on and off, numbers with a leading 0, and times such as 1:30.` |
| A quote in a CSV file that's never closed | `data/cities.csv line 14, col 9: the quote that opens here isn't closed before the file ends. Close it, or if the " is part of the text, put the whole cell in quotes and write each " inside it as "".` |
| Text after a cell's closing quote (spaces aren't counted) | `data/cities.csv line 4, col 15: there's text after this cell's closing quote. Put the whole cell in quotes, and write each " inside it as "".` |
| A row with more or fewer cells than the header | `data/cities.csv line 14: 4 cells, but the header has 5`. With `header: false`, `but line 1 has 2`, naming the first row's line |
| The same, when the header is one column holding `;`, a tab or `\|` | `data/prices.csv line 2: 3 cells, but the header has 1. The header is one column, part;price;weight: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.` `decimal: ","` is named only when the file's numbers hold commas. For tabs, the advice is `rename it to prices.tsv` |
| A column with no name | `data/cities.csv line 1: column 3 has no name. Name it in the header, or delete the column.` |
| Two columns with the same name | `data/cities.csv line 1: columns 2 and 5 are both named population. Rename one of them.` |
| A key in `columns` that the header doesn't have | `data/parts.csv line 1: the header has no column price. Its columns are part, cost and count. Rename the column in the file, or change its key in columns.` With a close match, `Did you mean Price?` takes the list's place. When the header is one column holding `;`, a tab or `\|`, the delimiter advice takes it instead: `data/parts.csv line 1: the header has no column price. The header is one column, part;price;count: if the file is separated by semicolons, import it with { delimiter: ";" }.` |
| A cell that doesn't fit its declared type | `data/parts.csv line 47, col 12: N/A in count isn't a whole number. Fix the cell, or empty it.` For `Number`, `isn't a number`; for `Boolean`, `isn't true or false`. When a hint or another type would read the cell, the advice names it instead: `0,25 in price isn't a number. If the file's numbers use commas, add decimal: "," to the import.`, `0 in capital isn't true or false. For a column of 0 and 1, declare it as a Number.`, `2.5 in count isn't a whole number. For a column with decimals, declare it as a Number.` An `Integer` or `Number` cell of more than 15 digits: `4012888888881881 in id is too long to hold exactly. Declare id as a String.` |
| With `header: false`, a row with more or fewer cells than `columns` lists | `data/points.csv line 3: 3 cells, but columns lists 2.` When the first row is one cell holding `;`, a tab or `\|`, the delimiter advice follows, as for a header |
| Any of these, when the import uses a format | The advice names the format and its module: `Rename the column in the file, or change its key in partsFormat's columns, in formats.pathogen.` |
| A key listed twice in `columns` | `columns lists population twice. Remove one of them.` |
| A column without its key or its type, or with something else in it | `Each column is { key: "…", type: … }: this one has no type.` A column with `name` gets `name isn't part of a column. Did you mean key?` |
| A type that isn't one | `Integr isn't a column type. Did you mean Integer? The types are String, Number, Integer and Boolean.` Written in lowercase, `integer` gets `Did you mean Integer?` too. In quotes, `"Number"` gets `type is written without quotes: type: Number.` |
| A hint that isn't one | `delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.` With no close match, as JavaScript's `type`: `type isn't a hint. A file is read by its extension. The hints are columns, header, delimiter, decimal, skip and comment.` |
| A hint's value of the wrong kind | `columns is a list of columns, such as [{ key: "name", type: String }]`, `header is true or false`, `delimiter is one character, such as ";"`, `decimal is "." or ","`, `skip is a whole number of lines, such as 2`, `comment is one character, such as "#"` |
| A hint's value that isn't written out | `delimiter needs its value written out, such as delimiter: ";". The file is read before the program runs.`, and the same for each hint |
| A delimiter or comment that can't be one | Each names the character given: `delimiter can't be a space: spaces around cells are dropped. Put commas, semicolons or tabs between the cells.`, `delimiter can't be a double quote: quotes hold a cell's text.`, `comment can't be the delimiter.` |
| The same character for `decimal` and `delimiter` | `decimal and delimiter are both ",". A file with commas in its numbers is usually separated by semicolons: import it with { delimiter: ";", decimal: "," }.` The second sentence comes only when the character is `,` |
| A hint given twice | `delimiter is given twice`, and the same for each hint |
| Hints on a JSON or YAML file, or a module | `A JSON file takes no hints. Remove with { … } from this import.`, `A YAML file takes no hints. Remove with { … } from this import.` and `A module takes no hints. Remove with { … } from this import.` With a format's name, the message names it: `Remove with partsFormat from this import.` |
| A name after `with` that isn't a format imported from a module | `partsFormat isn't imported from a module. Import it from the module that exports it, as import { partsFormat } from "./formats.pathogen";, or write the hints out: with { … }.` |
| A format that isn't written out where it's exported | For `export const partsFormat = sharedFormat;` on line 3: `formats.pathogen line 3, col 28: partsFormat must be written out, so it can be read before the program runs. Write its hints and columns here, without names or calls.`, then `imported from main.pathogen line 2` |
| `...` inside `with { }` | `with { … } takes hints written out, not ...partsFormat. For a file that needs other hints, export a second format with every hint written out.` |
| A data file that isn't UTF-8 text | `import file "./data/gears.json" isn't UTF-8 text, so it can't be read. Save it as UTF-8.` A CSV file's message adds `In Excel, save it as "CSV UTF-8".`, and a TSV file's `In Excel, save it as "CSV UTF-8" and import the .csv file.` |
| No extension | `import path "./data/gears" has no extension. Write the file's full name, such as "./data/gears.json".` |
| An extension Pathogen doesn't read | `import path "./data/sizes.xlsx" isn't a file Pathogen can import. Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), YAML files (.yaml, .yml), CSV files (.csv, .tsv) and SVG files (.svg).` A spreadsheet's (`.xlsx`, `.xls`, `.ods`, `.numbers`) adds `Save the sheet as CSV.`, and a `.txt` or `.dat` file's `If it's a table, rename it to .csv or .tsv.` |
| Braces or `* as` on a data file | `"./data/gears.json" is a data file: import it by a name, as import gears from "./data/gears.json";` |
| A name without braces on a module | `import gears from "./parts/gears.pathogen" isn't supported: Pathogen has no default export. Import its names: import { … } from "./parts/gears.pathogen"; or import * as gears from "./parts/gears.pathogen";` |
| Changing imported data | `Cannot change gears — it comes from data/gears.json, and imported values are fixed. Copy it first: [...gears]` |
| Changing an object inside it, even in a copied array | `Cannot change an object inside gears — it comes from data/gears.json, and imported values are fixed. Make new objects: gears.map {\|gear\| return { ...gear }; }` |
| A data file over the limit (CLI, VS Code) | `import file "./data/trips.json" is 82 MB, more than the 50 MB a data file can be. To read it anyway, pass --max-data-size=100 (in VS Code, the pathogen.maxDataSize setting).` |
| No such file, a folder, a different letter case, a path outside the project folder | as for a module: see [Modules](#modules-errors) |

A mistake in a hint, and `with` on a JSON or YAML file or a module, is shown at the import line, in the file the import is written in. A mistake in a format kept in a module is shown at its line there ([A format in a module](#data-import-a-format-in-a-module)).

```text
Error: Line 1, col 47: delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.
```
