# 132. YAML import: the design round

2026-12-05. The next file type in note 101's order: `.yaml` and `.yml`, after fonts and SVG, before text. As 3a, 3b, fonts and SVG began: a design round with questions for you, then a docs draft and mockups for your review, then a build plan. No code and no docs are changed by this note.

**The short of it:** YAML reads into the values a JSON import gives, so most of the work is already done: fixed values, hover, key completion, the "has no key" underline, a workspace's data files. What's new is the reader, the rules for the parts of YAML that JSON doesn't have, and YAML's colours in the playground's editor. There are five questions, at the end.

## Before and after

| | Today | Proposed |
|---|---|---|
| `import settings from "./data/settings.yaml";` | An error: `…isn't a file Pathogen can import. Imports read .pathogen modules, JSON files (…), CSV files (…) and SVG files (.svg).` | The file's value: objects, arrays, numbers, text, `true`/`false`, `null`, as a JSON import gives |
| A `.yml` file | The same error | The same value |
| The editors (VS Code and the playground) | Nothing | What a JSON import has: hover on the name, keys after a dot, the underline on a key no item has |
| A workspace in the playground | Refuses a `.yaml` upload | Holds YAML files as data files, 5 MB each: upload, New data file…, editing with YAML's colours, mistakes marked as you type |
| The CLI and VS Code | Nothing | Read from the project folder, up to `--max-data-size` (50 MB) |
| A mistake in the file | | One message in every tool, at its line and column, under the file's name |

## Already decided (not asked again)

1. **The extensions are `.yaml` and `.yml`** (note 101, your answer of 2026-11-30).
2. **A data file is imported by a name,** `import settings from "…";`, and its value is fixed (docs/data-import.md, "What you import is fixed"). YAML is a data file.
3. **`with { }` hints are a CSV file's.** A JSON import takes none, and says so. A YAML import takes none either.
4. **A workspace holds data files as text,** 5 MB each within its 50 MB and 20 files, and everything that carries a workspace carries them (note 76 and after).
5. **No new built-in names and no new syntax,** so no collision check is needed.

## Proposed rules (my defaults: say if any is wrong)

**What a file reads as**

1. **One value.** A mapping is an object, with its keys in the file's order. A sequence is an array. A file can also be one number or one piece of text, as a JSON file can.
2. **Plain values, by YAML 1.2's rules** (question 2 asks about 1.1's):

   | Written | Reads as |
   |---|---|
   | `true`, `false` (and `True`, `TRUE`, `False`, `FALSE`) | `true`, `false` |
   | `null`, `~`, or nothing after the colon | `null` |
   | `12`, `-3`, `0x1F`, `0o17` | numbers: 12, −3, 31, 15 |
   | `1.5`, `6.02e23` | numbers |
   | `.inf`, `-.inf`, `.nan` | the numbers they name. A JSON file can't say these; Pathogen has them, and warns when one reaches a path |
   | `yes`, `no`, `on`, `off` | text |
   | `2001-12-14`, `1:30` | text: 1.2 has no dates and no base-60 numbers |
   | `0755` | the number 755 (1.2 writes octal as `0o755`) |
   | `1.10` | the number 1.1. A version has to be quoted: `"1.10"` |
   | `"…"`, `'…'`, a `\|` or `>` block, anything else | text |

3. **Keys are text.** A number, `true`, `false` or `null` written as a key is its text as written: `1: one` has the key `"1"`. A key that's a list or a mapping is a mistake.
4. **A key written twice in one mapping is a mistake.** YAML's own rule is that keys are unique, and both libraries I looked at refuse it. This differs from a JSON file, which keeps the last value, as `JSON.parse` does.
5. **Tags:** `!!str`, `!!int`, `!!float`, `!!bool`, `!!null`, `!!seq` and `!!map` do what they say. Any other tag (`!!binary`, `!!set`, `!Ref`) is a mistake that names it.
6. **An empty file, or one with only comments, is `null`,** as YAML reads it. (An empty JSON file is a mistake: JSON has no empty value.)
7. **A number too long to hold exactly** (past 2^53) reads as the nearest number, as in a JSON file.
8. **The text is UTF-8,** with or without a byte order mark; lines end `\n` or `\r\n`. As every data file.

**Limits**

9. **Aliases can't multiply without end.** 313 bytes of YAML can name 100 million values (measured below). A file whose aliases repeat its values more than 1,000,000 times is refused. The values aren't copied: a value read through two aliases is one fixed value.
10. **A depth limit,** set when measured. An SVG file's is 100.

**Messages**

11. **One wording in every tool, ours,** with the line and the column, as for JSON and CSV. The docs draft will propose each for your approval. For a sense of them:

    ```text
    data/settings.yaml line 4, col 1: a tab can't indent YAML. Use spaces.
    data/settings.yaml line 7, col 3: the key radius is written twice in this mapping. Its first is on line 5.
    data/settings.yaml line 9, col 8: *base names an anchor this file doesn't have.
    data/settings.yaml line 12, col 1: a second document starts here. An import reads one.
    data/settings.yaml line 3, col 9: the tag !Ref isn't one Pathogen reads.
    ```

12. **A YAML import with hints:** `A YAML file takes no hints. Remove with { … } from this import.`, JSON's message with the kind changed.

**In each tool**

13. **The editors need nothing new beyond knowing the extension.** Hover, key completion and the "has no key" underline read the value, not the format (found in the code, below).
14. **The playground opens a YAML file in the editor,** as it opens a JSON file: you can type in it, it's coloured as YAML, and a mistake is marked as you type, with its words. New data file… offers `.yaml`. Format Document doesn't run on it, as on any data file.
15. **Both extensions everywhere, one in the dialog.** `.yml` is accepted wherever `.yaml` is; New data file… offers `.yaml`, and you can type `.yml`.
16. **The tree's icon is the braces,** JSON's: a YAML file is a tree of keys, not a table.

**Not included**

17. Writing YAML. Several documents in a file (question 4). YAML 1.1's rules (question 2). Custom tags. YAML at the top of a Markdown file.

## The reader: a library, or our own

Last time (note 121) I had written "no dependency" into a plan without comparing, and you asked. So here it is first, with what I could measure.

**Why this isn't the XML question again.** Our XML reader is 593 lines, because SVG needs a small part of XML and XML's grammar is regular. YAML's isn't: indentation carries structure, the same text means different things in block and flow context, and plain text can run over lines. A reader of our own would have to be a stated subset that refuses everything else, and its risk is the bad kind: reading a real file differently from every other tool without saying so. For XML we checked ourselves against a second reader on thousands of files; for YAML that second reader would be one of these libraries anyway.

| | `js-yaml` 4.3.2 | `yaml` 2.9.1 | Our own |
|---|---|---|---|
| **How I know** | Measured (`verify/yaml-import/probe-js-yaml.ts`) | Its docs and registry page only: not measured | An estimate |
| **In a bundle** | 42.6 KB, 14.4 KB gzipped | Not known | Smaller than either, for the part it reads |
| **A 4.9 MB file** | 198 ms. Our JSON reader takes about 50 ms on the same items | Not known | — |
| **YAML's test suite** | Not claimed on the page I read | "Passes all of the yaml-test-suite tests" | Only what we test |
| **1.2's rules** | `yes` and `no` are text. By default it also makes dates and `!!binary`; its `core` schema doesn't, but then drops merge keys, so we'd build a schema | 1.2 and `core` by default; merge keys an option | Ours |
| **Mistakes** | Words and a place, but the place is where reading stopped: an unclosed quote on line 1 is reported at line 3. No codes, so our wording would be matched to its text | A `code` for each (`TAB_AS_INDENT`, `DUPLICATE_KEY`, `MULTIPLE_DOCS`…) and the text's own range, so our wording hangs on the code | Ours |
| **Aliases that multiply** | No limit: 313 bytes read in 0.2 ms as 100 million values. We'd count them ourselves | A limit built in (`maxAliasCount`) | Ours |
| **A list as a key** | Read without a word, as the key `"1,2"` | An error with `stringKeys` | Ours |
| **Licence, upkeep** | MIT. The installed 4.3.2 is ESLint's; the newest is 5.5.0 | ISC, no dependencies, a browser build | Ours to keep right |

**What I'd do:** use a library, and `yaml` if its size and speed hold up, with our own messages on top of its codes, our own value building (objects as Maps, in file order) and our own limits. It would be the project's first parsing dependency for data: JSON, CSV and XML are ours.

**Why `yaml` isn't measured.** It isn't in the project. I installed a copy under `tmp/` (gitignored; `package.json` and the lockfile are untouched) and wrote the same probe for it, and the permission system declined to run code from that copy. I didn't work around it. Two ways to get the numbers: you run it, `! npx tsx tmp/yaml/probe-yaml.ts`, or you say yes to question 1's (a) and I add it as a dev dependency and measure it properly as the build's step 0, as note 121 did for `saxes`, before anything depends on it.

## Found in the code (facts for the build plan)

Two read-only maps, of the compiler side and of the playground, the API and VS Code.

**What comes free**

- **One table names the data formats:** `FORMAT_BY_EXTENSION` in `src/data/data-extensions.ts`. From it follow a workspace's kinds and limits, the API's rules (it imports the same file), the upload's accept list, the "a workspace holds…" sentence, the public pages' kinds and the language server's.
- **The evaluator doesn't know formats.** An imported value is bound and fixed the same way whatever read it.
- **The editors read the value.** `data-shapes.ts` excludes only SVG, and its CSV behaviour hangs on the table, not the format: a tree format gets JSON's hover, completion and underline as it is.
- **The limits are per kind:** 5 MB for a data file in a workspace, 50 MB from a project folder. Nothing to add.
- **The API redeploys by itself** when the table changes (`deploy-api.yml` watches it), so the push goes API first again.

**What a third format would fall through, silently**

| Where | What happens if nothing is done |
|---|---|
| `data-extensions.ts:32`, a two-way label | The "can't import" message lists `.yaml` under "CSV files" |
| `load-modules.ts:804` and `:808` | A YAML import with hints is told "A JSON file takes no hints" |
| `data-check.ts:66` | The playground never checks an imported YAML file whose imports all failed |
| Three display branches: the editor, the read-only viewer, a public page's View source | A YAML file is coloured as JSON |
| `workspace-edits.ts:737` | A new YAML file starts as `{}` |
| `hover.ts:75` | The `import` keyword's hover says a data file is JSON (stale today, for CSV) |
| Completion after `with {` | CSV's hints are offered on any data import (JSON gets them today: a small bug to fix on the way) |

TypeScript catches the rest: the loader's per-format table and the CSV-only functions don't compile with a format left out.

**Three things to plan around**

1. **The parser must stay out of the API's bundle.** `data-extensions.ts`, `module-messages.ts` and `workspace/files.ts` are kept free of imports for the Worker; a test fails if the reader reaches them.
2. **The page reads a data file for the editors today.** The compile reads it in the worker, but hover and completion in the page build their own graph, and that reads JSON and CSV on the page (it's on the backlog). A 5 MB JSON file is about 50 ms there. A 5 MB YAML file would be 200 ms or more, a long task. So the gate "no long task when a 5 MB file is read" needs either the worker to read it for the editors too, as it does for SVG, or a measured decision. Hand-written YAML is rarely near 5 MB, but the limit allows it.
3. **VS Code's watcher would see every `.yaml` and `.yml` in a project:** CI files, lockfiles. A change in place is cheap; a file made or deleted rechecks every open Pathogen file. To measure.

**Hand copies, pinned by tests:** the New data file… dialog's list, and VS Code's extension list and glob. About 20 tests write out the full list of extensions or the exact message, and change with it.

**The playground's colours:** JSON's are a small tokenizer of our own (`cm-json-language.ts`), not a package. YAML's would be the same kind.

## Questions for you

1. **The reader.**
   1. A library, `yaml`, measured first as the build's step 0 (size, speed, messages, its test suite), and `js-yaml` if it disappoints. *Recommended.*
   2. A library, `js-yaml`, which is measured: 43 KB, with our own checks for what it lets through.
   3. Our own reader, for a stated part of YAML, refusing the rest.

2. **`yes`, `no`, `on`, `off`.** YAML 1.1 read these as `true` and `false`; 1.2 reads them as text, and only `true` and `false` are booleans. Tools are split: Python's and Ruby's standard readers follow 1.1; both JavaScript libraries above follow 1.2, as the common Go and Rust readers do (the JavaScript ones I measured or read; the rest is from what I know of them, not checked here).
   1. 1.2: they're text. *Recommended:* it's the current standard, and `country: NO` stays Norway.
   2. 1.1's booleans too: `yes` is `true`.

3. **Anchors, aliases and merge keys** (`&base`, `*base`, `<<: *base`). Merge keys aren't in YAML 1.2 itself, but nearly every tool reads them, and they're how a hand-written file shares defaults.
   1. All three, with rule 9's limit. *Recommended.*
   2. Anchors and aliases; `<<` is a mistake with a message.
   3. None: a file that uses them is a mistake.

4. **A file with several documents** (a `---` between them). One `---` at the top is fine either way.
   1. A mistake, at the second document's line. *Recommended:* an import is one value.
   2. An array of the documents whenever there's more than one. The shape then changes with the count: one document gives its value, two give an array.
   3. The first document, the rest ignored.

5. **A colour without quotes is a comment.** In YAML `#` starts a comment, so `stroke: #1f2a44` reads as `stroke: null`, with nothing wrong as far as YAML goes. In a drawing tool it's the first thing someone will write.
   1. Say so. Where a value is empty and the comment after it is a hex colour, a log line from the import, in every tool, as a CSV import's log lines are: `data/palette.yaml line 3: #1f2a44 starts a comment here, so stroke is null. For the colour, write "#1f2a44".` And the playground marks the line in the YAML file. *Recommended.*
   2. Nothing: it's YAML's rule.

## Answered 2026-12-05

"1. a; 2. a; 3. a; 4. a; 5. The choices don't seem to relate to the description: 'A colour without quotes is a comment'...can you clarify?"

1. **(a):** a library, `yaml`, measured first (note 133), with `js-yaml` if it disappoints.
2. **(a):** YAML 1.2. `yes`, `no`, `on` and `off` are text.
3. **(a):** anchors, aliases and merge keys are all read, within rule 9's limit.
4. **(a):** a second document is a mistake, at its line.
5. **Not answered:** the question wasn't clear. Asked again, with an example, in my reply and in note 133.

## After your answers

1. **The reader's measurement,** if question 1 is (a): a note of its own, as note 121 was, before anything depends on the library.
2. **Docs drafts,** then a content review and your approval: a "YAML" section in `docs/data-import.md` (what reads as what, the traps, the errors), and the lines in `docs/workspace-files.md`, `docs/modules.md` and `docs/cli.md` that list data files.
3. **Mockups,** with a page in the gallery: a YAML file open in the editor with its colours; a mistake marked, with its words; New data file… with `.yaml`; and question 5's line if you choose it.
4. **A build plan,** with gates: real YAML files read the same as the library's own reading; hostile files (aliases, depth, a 5 MB line); a 5 MB file with no long task on the page; the three tools reading one project the same.
