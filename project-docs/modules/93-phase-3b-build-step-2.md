# Phase 3b, step 2: reading CSV

2026-11-29. Note 91's step 2, in two commits, each tested alone. Step 2a (the reader) and 2b (the loader) went in as one commit: the messages file holds both, so neither half builds alone.

| Commit | What it does |
|---|---|
| **2a+b** eb3680d1 | `src/data/csv-reader.ts` reads a CSV or TSV file in one pass, with every message in the docs' Errors table. The loader reads `.csv` and `.tsv` imports with their hints or a format from a module, keeps each file once per set of hints (a data key), and tells the evaluator which key each import reads. The six data extensions reach the New data file dialog, uploads and VS Code's list |
| **2c** (this note's commit) | The two log lines (the types read, as a declaration to paste; the columns left out), every CSV example in `docs/data-import.md` run through the CLI, and the VS Code fixture project's CSV imports. The all-syntax test's last two exceptions went |

## Checks

- **Full suite:** 290 files after 2a+b, and that commit's tree alone: 287 passed, 2 skipped (they need a built `dist/`), 0 failed. 2c: see its commit.
- **The semantics audit** after 2a+b, over 1,741 programs: 1,676 unchanged, 0 changed; 5 too large and 60 skipped, as at step 1.
- `npm run build` with its declarations; `tsc` over 2a+b's tree alone (no error in a file it touches); lint on the changed lines.
- **The memory gate** (note 91, decision 13; `tmp/phase3/csv-memory-gate.ts`), through the real loader in Node's default heap (4,288 MB):

  | File | Rows | Load | Heap |
  |---|---|---|---|
  | 50 MB, rows of 23 bytes, types read from the cells | 2,281,832 | 2.1 s | 1,295 MB |
  | the same, columns declared | 2,281,832 | 2.1 s | 1,100 MB |
  | 50 MB, rows of 45 bytes | 1,150,000 | about 1 s | 778 MB |

  So CSV keeps the 50 MB limit. The cache counts 16 bytes a character for CSV, 8 for JSON.
- **Code reviews:**
  - 2a+b: two critical findings.
    - The editors' watched files (`editorModulePaths`) and the playground's files used (`filesUsed`) took data keys as paths, so an edit to a CSV read with hints never recompiled. Fixed, with a test.
    - The VS Code preview passes data files without their hints. That's step 4's, as the plan has it: below.
  - 2a+b: four warnings, all fixed:
    - a format's advice now names it as each import writes it, cached readings included;
    - with the loader's keys, the evaluator never falls back to the path, which could be another reading;
    - a cell under a nameless trailing column is reported at its own row;
    - the comma-advice scan counts `\r\n` as one line break.
  - 2c: no critical findings. Two warnings, both fixed:
    - the pasted declaration wrote keys with `JSON.stringify`, which isn't Pathogen's string syntax (`\u0001`); it now writes them as Pathogen reads strings, and a test pastes one back;
    - a fallback that can't happen (a format without its name) is now spelled out.

    Its suggestions became tests: a multi-line import, two imports of one reading, the notes before a module's `log()` lines, a file that doesn't read, and a positive case beside each "no line" check.

## Decided while building

**The reader's calls on cases the spec didn't settle** (the subagent's; I kept each):

1. `12.` is text: a number ending in a point isn't among the docs' number forms.
2. A quoted cell of spaces only is `null`. A quoted number is trimmed before its type is read (`" 12 "` is 12), as the docs' "quotes don't change a cell's type" implies.
3. A quoted header name is trimmed, as an unquoted one is.
4. A nameless column between named ones is an error, unless `columns` is declared (then a left-out column may have no name, as the docs say).
5. A cell under a trailing nameless column is the "column N has no name" error, at that cell's row.
6. "but the header has N" counts the named columns, so `name,x,y,,` has 3.
7. When a column read from its cells ends as text, the first cell that made it so decides the reason hover gives.
8. The delimiter advice reads the same when the hints come from a format.
9. The advice to rename a file to `.tsv` comes only with the default delimiter.
10. No delimiter advice with `header: false` and no `columns`: there's no header to be one column.
11. A cell quoted in a message is cut at 60 characters.
12. Every `true` cell is one shared value, and every `false` cell another. Values are fixed, so sharing them is safe and saves memory.
13. The comma advice scans at most 1,000 lines.
14. The docs' punctuation is followed exactly, full stops included.

**The data key.** A file read with no hints is kept under its path; with hints, under its path and the hints' key, so two imports of one file with other hints are two values, and the same hints in another order one. `ModuleGraph.dataKeys` says which key each import reads, by its file and where its statement starts. Everything that means "the file" (watched files, files used, what couldn't be read) uses the path; everything that means "this reading" (the value, a mistake in the file read that way) uses the key.

**The log lines.** The loader writes them (`ModuleGraph.notes`), and every compile adds them to its logs first, at the import's line: the line its path is on, the line an error's "imported from" names. An import in a module is labelled with the module's file, as its `log()` lines are, and a module reached first has its lines first. They're logs, never warnings. A graph posted to the playground's worker carries them.

**A pasted key** is written as Pathogen reads a string: a backslash, a quote, a line break and a tab escaped, everything else as it is. One case doesn't come back: a header name with a backslash followed by `n`, `t` or `r`. The language's string reader turns `\\n` into a backslash and a line break (note 92's quirk), so the pasted key wouldn't find its column. Every string in a program has the same problem, so it's fixed with the reader.

## For your approval

**Wordings for cases the docs don't quote.** The docs give the types line for an import with no hints and say what it gives inside a `with { }`; these follow them:

| Case | Log line |
|---|---|
| The hints come from a format | `data/parts.csv: the column types were read from its cells. To declare them, add this to partsFormat, in formats.pathogen: columns: [{ key: "part", type: String }, …]` |
| One column left out | `data/cities.csv: postcode isn't in columns, so the rows leave it out.` |
| Left out by a format's columns | `data/parts.csv: region and notes aren't in partsFormat's columns, so the rows leave them out.` |

The first would add a sentence to "How cells are read": *"When they come from a format, it names the format and its module, to add `columns: [ … ]` there."* Unless you'd like it, the docs stay as they are: the three lines are what a reader would expect.

**`docs/cli.md`, "Data files".** It says a 50 MB file is "about half a million short JSON records". The gate measured CSV at about 2.3 million rows of 23 bytes. A proposal: *"…about half a million short JSON records, or two million short CSV rows."* Docs changes go through a review and your approval, so this waits for you.

**Approved 2026-11-29:** "1, proceed with step 3", the first of the numbered choices: the three wordings as they are, and the `cli.md` line, which goes through a content review before it's committed. The docs sentence for the format's wording wasn't asked for, so `data-import.md` stays as it is.

The `cli.md` line's content review (four personas, one pass): ship as is. "Short" matches the docs' own example row (23 bytes with its line break), "two million" rounds the measured 2.28 million down, and "CSV rows" covers TSV, which the docs define as CSV with tabs. It caught one stale line elsewhere: `data-import.md`'s header comment still said the CSV figure waited on the memory gate. Fixed in the same commit.

## Known gaps, each with its step

- **Step 3, the editors:**
  - `src/language-services/data-shapes.ts` looks a data file up by its path, so a CSV read with hints gets no member completion or shapes yet. It should look the import up by `dataKeys`, by the file it's in and where its statement starts.
  - The playground's language-service graph (`graphKey` in `playground/services/workspace-modules.ts`) is keyed by the open file's import paths alone. So an edit to an import's hints keeps the old graph, and a line typed above the imports moves every statement away from its `dataKeys` entry. The key needs each import's hints. The lookup by place needs the fallback below, or the place written into the key.
- **Step 4, VS Code:** `packages/vscode-pathogen/src/preview-modules.ts` builds each data entry by path, without its key, format and hints, and the message has no `dataKeys`. So the VS Code preview reads a CSV with hints as if it had none, or not at all. The fix: send `{ path, key, format, hints, where, text, name, importedFrom }` by key, add `dataKeys`, and rebuild the `.vsix`.
  - Until then, the fixture project's own preview fails: `test-fixtures/modules/main.pathogen` reads `sizes.csv` with `sizesFormat` (semicolons, a comment line), which the preview reads with commas. A hand check of the VS Code preview before step 4 shouldn't take that for a new bug.

**Main isn't pushable until step 9.** The local commits include the approved CSV docs, which the VS Code preview and the playground editor don't match yet. An unrelated fix goes out as a push of its own commit (`git push origin <sha>:main`), as 644cd0d2 did.

**An import its statement's place doesn't find** (follow-up commit after 2c). A graph built from an earlier text of the file, such as one a keystroke old, has its imports starting elsewhere. 2a+b's strict lookup would have made every such import "not loaded", JSON included, where 3a bound JSON by path. Now a file the compile reads one way binds as before, which covers every JSON file. Only a file read two ways with other hints is "not loaded" rather than guessed. The compile paths checked pair the graph with the text it was built from: the playground worker, the CLI, and the language server's check. The test resolves on one text and compiles it with a line added above the imports.
- **Steps 6 and 7, the playground:** until then the editor treats a CSV like JSON in `_markJsonMistake`, its viewer's language and the debug fence.
- **Left alone:**
  - `skip` larger than the file gives an empty table. The docs don't promise an error, and a file that's all notes is one too.
  - The reader makes a closure per row for its count check, and a pass over the rows per typed column. Both are linear; the gate's numbers include them.

## Next

Step 3: the editors. Hover and completion for CSV imports (the types, the columns left out, completion after `columns: `), PascalCase type names for JSON too, the half-typed clause messages, and the data-shapes lookup by key.
