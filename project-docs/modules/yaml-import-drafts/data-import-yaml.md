# Draft: docs/data-import.md, the YAML changes

For note 134. Nothing here is in `docs/` yet. Each part says where it goes. Text in the draft is written as the page would read; `> ` marks are left off.

---

## 1. The header comment

Add after the line about 3b:

```text
  YAML files (.yaml, .yml; notes 132 to 134, 2026-12-05) are read by the `yaml`
  library (note 133), as YAML 1.2, into the values a JSON file gives.
```

## 2. "Know these before you start": the second bullet

**Before:** Data files are JSON or CSV: `.json`, or a format built on JSON (`.geojson`, `.topojson`, `.fold`), and `.csv` or `.tsv` for a table. Any other extension is an error ([File types](#data-import-file-types)).

**After:** **Data files are JSON, YAML or CSV:** `.json`, or a format built on JSON (`.geojson`, `.topojson`, `.fold`); `.yaml` or `.yml`; and `.csv` or `.tsv` for a table. Any other extension is an error ([File types](#data-import-file-types)).

And a new bullet after it:

**In a YAML file, quote a colour:** `stroke: "#1f2a44"`. Without quotes, the `#` starts a comment and `stroke` is `null` ([YAML](#data-import-yaml)).

The third bullet ("A CSV or TSV file can take hints") stays as it is.

## 3. "File types": a row, between JSON's and CSV's

| Extension | Read as | The name holds |
|---|---|---|
| `.yaml`, `.yml` | YAML 1.2 | the YAML value, which is a JSON value: an array, an object, a number, a string, `true`, `false` or `null` ([YAML](#data-import-yaml)) |

## 4. A new section, "YAML", after "JSON"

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

Pathogen reads YAML 1.2. A file written for a tool that reads the older 1.1 may differ: there, `yes`, `no`, `on` and `off` were `true` and `false`, and `0755` was octal. Here `country: NO` is the string `"NO"`; write `true` or `false`, and write octal as `0o755`. QUESTION_1_1 (note 134, question 1.)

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

## 5. "In the editor": a line after "Editing a data file"

- **A large YAML file in the playground** isn't read for hover and completion: reading it there would hold up typing. Past SIZE_KB KB, hover on its name gives only its size, and completion doesn't offer its keys. A key it doesn't have is still underlined after each compile, and the program draws as usual. VS Code and the CLI read it at any size.

## 6. "Errors": rows, after JSON's first row

| Situation | Message |
|-----------|---------|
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

And the existing rows change:

- **"An extension Pathogen doesn't read":** the message becomes `import path "./data/sizes.xlsx" isn't a file Pathogen can import. Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), YAML files (.yaml, .yml), CSV files (.csv, .tsv) and SVG files (.svg).`
- **"Hints on a JSON file or a module":** becomes "Hints on a JSON or YAML file, or a module", adding `A YAML file takes no hints. Remove with { … } from this import.`
- **"A data file that isn't UTF-8 text":** unchanged; a YAML file gets the plain message.

The sentence under the table, "A mistake in a hint, and `with` on a JSON file or a module, …", becomes "…`with` on a JSON or YAML file or a module, …".

---

# Draft: the lines other pages gain

## docs/workspace-files.md

- **"The file tree and tabs":** no change; the icon line names kinds, not formats. A YAML file has the braces icon, as a JSON file does.
- **"Data files", first paragraph:** "JSON files (`.json`, `.geojson`, `.topojson`, `.fold`) and CSV files (`.csv`, `.tsv`)" becomes "JSON files (`.json`, `.geojson`, `.topojson`, `.fold`), YAML files (`.yaml`, `.yml`) and CSV files (`.csv`, `.tsv`)". The examples gain `import settings from "./data/settings.yaml";`.
- **"A data file opens in the editor":** "JSON and CSV are highlighted" becomes "JSON, YAML and CSV are highlighted".
- **New data file…, the extension list:** "`.json`, `.geojson`, `.topojson`, `.fold`, `.csv` or `.tsv`" becomes "`.json`, `.geojson`, `.topojson`, `.fold`, `.yaml`, `.csv` or `.tsv`", with "YAML: settings and lists, written for people" among the examples of what the list says. "Typing `trips.yml` in the name keeps `.yml`."
- **The same, its mistakes:** "ends in an extension that isn't one of the six" becomes "isn't one of the eight" (the seven offered and `.yml`).
- **The same, what a new file holds:** "A JSON file starts as `{}`, and a CSV or TSV file starts empty." becomes "A JSON file starts as `{}`; a YAML, CSV or TSV file starts empty." (An empty YAML file reads as `null`.)
- **"Uploading files", the list of what can be added:** data files gain `.yaml` and `.yml`, and the refusal it quotes in full: `…data files (.json, .geojson, .topojson, .fold, .yaml, .yml, .csv and .tsv)…`.
- **"Errors in other files":** "a mistake in its JSON or a CSV row…" becomes "a mistake in its JSON or YAML, or a CSV row…".
- **The header comment:** a line for YAML (note 134).

## docs/modules.md

The "can't import" message where the page quotes it, with `YAML files (.yaml, .yml)` added as above.

## docs/cli.md, "Data files"

The 50 MB limit "covers JSON, YAML, CSV and SVG files". No other change: the CLI reads YAML as it reads JSON.

## In the editor: two hovers

- **Hover on an imported YAML name** is a JSON file's: `data/gears.yaml · an array of 2 objects: name, x, y, radius, teeth`.
- **Hover on the `import` keyword** says a data file is "a JSON, YAML or CSV file" (it says JSON only today, which was stale once CSV came).
