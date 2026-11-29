# Phase 3b: the build plan

2026-11-29. You approved the docs (note 90): "Docs are approved". The production scan found no program that declares the four type names (1,741 programs). This note splits 3b's build into steps and records the decisions the build needs before its first test. The file references come from a read-only map of 3a's code, made today.

## Before and after

| | Today (3a) | When 3b is done |
|---|---|---|
| `import cities from "./data/cities.csv";` | `isn't a file Pathogen can import` | An array of rows keyed by the header, types read from the cells, on all three surfaces |
| `with { columns: [{ key: "population", type: Integer }, …] }` | Parse error | The file is checked against the program: a missing column or a cell that doesn't fit stops the import at its line |
| `with partsFormat` | Parse error | The hints come from a written-out object exported by a module |
| `String`, `Number`, `Integer`, `Boolean` | Undefined names | Four built-in values: the column types |
| A workspace | JSON data files | `.csv` and `.tsv` too: uploaded, created, edited, highlighted, checked with their importers' hints |
| Hover and completion on data | `number`, `string`, `true/false` | `Number`, `String`, `Boolean`, in JSON and CSV alike |
| The console | Your `log()` lines | Also the types read from a CSV file's cells, and the columns a declaration leaves out |

## Decisions made before the first test

1. **The API redeploys when its shared code changes.** `deploy-api.yml` watches `api/**`, `website/api/**` and `website/auth/**` only (`.github/workflows/deploy-api.yml:27-31`). The API also bundles `src/workspace/**`, `src/data/data-extensions.ts` and `src/module-messages.ts`, so adding `.csv` to the data extensions wouldn't redeploy it. Step 0 adds the three paths (note 87 answer 7).
2. **A data file is known by its path and its hints.** 3a knows it by path alone:
   - `ModuleGraph.data` and `failedData` (`src/host/load-modules.ts:219`, `:384-387`);
   - the reader cache's key (`:403`) and `graphFromMessage` (`:529`);
   - the evaluator's `dataImports.get(path)` (`src/evaluator/index.ts:11549`), with `markData` and `dataNames`;
   - the editors' `dataOfDeclaration` (`src/language-services/data-shapes.ts:177`).

   Two imports of one CSV with different hints would collide at each of these. The key becomes the path plus the hints in a fixed form: defaults dropped, hint names sorted, `columns` kept in its order. A JSON file has no hints, so its key is its path, as now.
3. **The clause in the grammar:** `ImportDeclaration { … DefaultImport fromKw String ImportHints? ";" }`, where `ImportHints { withKw (ObjectLiteral | FormatName) }` and `FormatName` is a name or `name.name`.
   - `withKw` already exists as a contextual word (`pathogen.grammar:281`), so `with` stays an ordinary name elsewhere.
   - The rule takes a new name, because `WithClause` is the corner suffix's (`:266`).
   - Any object literal parses. The written-out rule is checked on the tree by one function, `readHints`, which the loader and the editors share. So `with { delimiter: d }` gets its message, not a parse error, and the editors underline exactly what the compile would report.
   - The clause parses after any import. On a JSON file or a module, it gets the docs' "takes no hints" message.
4. **Every walker of imports learns the clause:**
   - the formatter (`formatter.ts:400`), where a missing case deletes source;
   - scope analysis: the format's name is a use of its import, so references, rename's refusal and "unused import" see it;
   - `const-check.ts:53`, symbols, and the helpers that find an import under the cursor;
   - the TextMate grammar;
   - `NOT_NAMES` (`src/data/data-files.ts:16`), so a suggested data name is never `with`.

   `with` is already a clause word in the path-args tokenizer (`path-args-tokenizer.ts:41`).
5. **A format is read from its module's syntax tree, never run.**
   - The loader resolves `with partsFormat` (or `formats.partsFormat`) through the importing file's own imports. It finds `export const partsFormat = { … }` in that module's tree, which the loader has already parsed, and reads it with `readHints`.
   - Data is still read before any module runs (`load-modules.ts:437`, evaluator `:12554`), so no order changes.
   - A mistake in a format is placed at its line in the module, with `imported from` the line that imports the module. It's reported once, however many imports use the format.
6. **Our own CSV reader** (`src/data/csv-reader.ts`), built like the JSON reader (`src/data/json-reader.ts`):
   - one iterative pass, with lines and columns counted as the compiler counts them;
   - it builds Pathogen values directly, objects as `Map`s, so a header named `__proto__` is just a key;
   - it applies the docs' rules: quotes, trimming, blank and empty rows, `skip`, `comment`, `decimal`, and inference per column or the declared types;
   - it returns the columns it left out and the declaration it inferred, for the log lines.

   `readDataText` (`load-modules.ts:263-280`) picks the reader by format. Every message is in `src/module-messages.ts`, word for word as the docs give it, and pinned in tests.
7. **The four types are a value kind of their own.** An enum is a plain object (`evaluator/index.ts:1622-1626`), and `type: Number` must be told apart from `{ name: "Number" }`.
   - A tagged column-type value, which `log(Integer)` prints as `Integer`.
   - A new `BuiltinKind` in `src/builtin-names.ts`, whose `WHAT_IT_IS` reads "a column type", since "namespace" is wrong for them. Declaring one gets the built-in-name message (docs/syntax.md "Built-in names") with that kind: `Cannot use Number as a name — it is a column type. Use another name`.
   - Declared in `src/pathogen-api.ts` for hover and completion (`npm run generate:completions`).
   - The CHANGELOG names all four.
8. **Log lines come from the loader.** Its result gains notes (file, line, text). The compile merges them into `logs` as ordinary entries, never warnings, so `--strict` doesn't fail on them. The CLI prints them with `--print-logs`; the playground's console shows them; VS Code shows none (backlog: "Logs in VS Code").
9. **Type words in the editors.** `DataTypeLabel` (`data-shapes.ts:19`) changes from `number`, `string`, `true/false` to `Number`, `String`, `Boolean`, plus `Integer` for a declared column. `array`, `object` and `null` stay. This changes 3a's JSON completion, so the CHANGELOG lists it under Changed.
10. **The extension lists come from one place.**
    - `importNotImportableError` (`module-messages.ts:306`) hard-codes JSON's list today. It will build "JSON files (…) and CSV files (.csv, .tsv)" from `DATA_EXTENSIONS`, grouped by format.
    - Two copies remain, each with a test that keeps it in step:
      - VS Code's (`packages/vscode-pathogen/src/data-files.ts:7`, pinned by `tests/vscode-preview-parity.test.ts`);
      - the dialog's `DATA_FILE_TYPES` (`playground/components/shared/new-data-file-dialog.ts:16-21`), which carries the text shown for each.
11. **The playground checks a CSV with its importers' hints.** The workspace's graph gives each data path its sets of hints. The editor's data check (`_dataLint`, `code-editor-pane.ts:582`, and `_markJsonMistake`, `:605-614`) reads the file once for each set: with no importer, without hints. The CSV highlighting (mockups v1's proposal A) splits cells with the first set's delimiter, or the extension's.
12. **The API goes first,** as in 3a. `KINDS_HELD` and the allowed extensions come from `DATA_EXTENSIONS` (`src/workspace/files.ts:22-36`), so the API accepts `.csv` once it's deployed with them. Step 0 makes that redeploy automatic.
13. **Gates that could send an approved doc or plan back to you:**
    - **Memory:** 50 MB of CSV as Pathogen values in Node, and 5 MB in the playground's worker. A short CSV row is about 23 bytes, so 50 MB is 2 to 3 million row objects. If that crashes below Node's default heap, CSV's limit and advice come back to you. The measurement also gives `docs/cli.md` its CSV row count.
    - **Typing:** a program importing a 500,000-row CSV stays responsive. Parsed data is cached by text and hints. Editing the CSV itself re-reads it once for each set of hints, so that cost is measured against a control, and moved off the main thread if it's over budget. (Amended with your answer below: data edits wait four times as long first.)
    - **The semantics audit:** with the clause and the four names, every one-file program in the repository and the production export behaves the same (0 changed). It uses today's read-only export (`tmp/kv-sources/prod`, taken for the name scan with your go-ahead), which stays there until 3b ships and is then deleted. A fresh export would need your go-ahead again.

## The steps

Each step: tests first, the build, its checks (the commit's tree tested alone, the semantics audit with 0 changed, a code review). Nothing is pushed until 3b works on all three surfaces.

| Step | What | Done when |
|---|---|---|
| **0. The API's watch list** | `deploy-api.yml` paths and its header comment | The workflow lists the three `src/` paths |
| **1. Syntax and the four types** | The `ImportHints` clause (grammar, regenerate, AST, builder); every walker; `readHints` and every hint message; the column-type value kind, its `BuiltinKind` and API declarations; the docs commit (the five drafted pages) | Every docs example parses (docs-examples green again); each hint message pinned; the formatter keeps both forms; `log(Integer)` prints `Integer` |
| **2. Reading CSV** | The CSV reader; the loader's CSV branch, keyed by path and hints; formats from module trees; the log notes; the evaluator binding by key; values fixed; the memory gate | Every CSV example in `data-import.md` compiles in the CLI as the page says; each Errors row word for word; both log lines with `--print-logs` |
| **3. Language services** | Hover (types, columns left out, why a column is text); completion of columns, of the hints, of the whole `columns:` list and of the four types; the "has no column" and "left out" underlines; hint and format mistakes as you type; the type words | Tests from "In the editor", for JSON and CSV |
| **4. VS Code** | The extension's data list; the watchers (their glob comes from the list); the preview on a CSV edit, saved or not; the TextMate `with`; the built `.vsix` in a clean VS Code | The preview redraws on a CSV edit; hover and completion in the built `.vsix` |
| **5. Workspace rules and the API** | `.csv` and `.tsv` in `DATA_EXTENSIONS`; uploads' reasons and the Excel advice for a CSV that isn't UTF-8; the generated extension message | API tests: a `.csv` saves; 5 MB + 1 byte doesn't; a non-UTF-8 CSV is refused with the advice |
| **6. The playground's engine** | Workspaces compile with CSV; editing a CSV redraws its programs; a CSV checked with each importer's hints, its dots and error places; Copy Debug Info fences a CSV as `csv` (`utils/debug-capture.ts:215`); the typing gate | Tests for each reader; the typing check |
| **7. The playground's UI** | A CSV kind with the sheet icon (`TreeFileKind`, `FILE_ICONS`, tabs); the CSV highlighting and read-only viewer language; the dialog's two entries, starting empty; Format Document off; the console's log lines; the storybook's stale "data files come later" message (`storybook-registry.ts:1573`) | A verify script on the real dev playground, both themes, against mockups v1 and v2 |
| **8. Everything that carries a workspace** | Upload, project import, Download workspace, snapshots, Copy Workspace, public pages and the review viewer, Copy Debug Info | Each one round-trips a workspace with `data/cities.csv` |
| **9. Release** | One program through the CLI, VS Code and the playground, outputs compared; the CHANGELOG (for your approval); the push, API first | Your go-ahead |

The npm package and the `.vsix` stay on the backlog ("Waiting a while"). Step 4 builds and checks the `.vsix`, but doesn't publish it.

## Approved 2026-11-29

"On 'typing speed with a 500,000-row file'...why wouldn't we just have a longer idle timeout / recompile trigger when the user is editing data? For instance...why wouldn't we make it 4X longer than when the user is modifying code? Otherwise, I approve of the build plan."

**Data edits wait four times as long, 600 ms, before the redraw and the check.** Today a data edit redraws after 150 ms (`workspace-view.ts:2426`; "a data file has no popups to wait for") and is re-checked after 150 ms (`DATA_LINT_MS`, `code-editor-pane.ts:114`). Both become 600 ms for a data file, the wait code already gets mid-expression. It's step 6's first change.

What the longer wait does and doesn't do, and so what the gate still measures:
- **It spaces the re-reads out.** Fewer re-reads while you type, so less work in all.
- **It doesn't make one re-read shorter.** The check runs on the main thread. When it runs, the editor waits for it, and a key pressed during it is late by its length. A file that takes 400 ms to read stalls the editor for 400 ms at every pause, however long the pause was.
- **So the gate measures one re-read of the largest file the playground holds,** with the longer wait in place. If that stall is over budget, the re-read moves to the compile worker, which has the reader already.
- **The sizes.** The playground holds 5 MB a data file, about 200,000 short rows. 500,000 rows is a CLI and VS Code size, and there the editors' work runs in the language server's own process, so typing doesn't stall; what's measured there is how late the underlines come.
- **Typing in the program that imports the file** never re-reads it: its rows are cached by text and hints. The gate checks that the cache holds.

### Replaced the same day: the check moves off the editor's thread, and the wait follows the file

"Per the 4x recommendation...that more of an idea than a requirement...it there is a better opportunity that we should pursue that improve the user experience, we should move forward with that."

A flat 600 ms makes a small CSV, the common case, four times slower to answer than today, and still stalls the editor at every pause on a large one. Two changes serve both better:

1. **The data check runs in the playground's compile worker, from the start,** not as a fallback after measuring. The editor sends the text and its importers' sets of hints; the worker reads the file with each set and sends back the mistakes. A result that arrives after a newer edit is dropped. The main thread never parses a data file, so typing never stalls, whatever the size. JSON's check moves with it, so there's one path for both.
2. **The wait after a data edit follows the file's last read:** at least 150 ms, today's pace, so a small file answers as fast as now; for a file whose last read took longer, about twice that time, up to a second. Large files then don't queue reads they'd throw away. The redraw after a data edit waits the same way, by the last redraw's time.

The typing gate then checks three things on the largest file the playground holds:
- the editor's main thread stays free while you type;
- how soon after a pause the underline appears;
- no stale result is ever shown.

These are step 6's first changes.

## Next

Step 0, then step 1, tests first.
