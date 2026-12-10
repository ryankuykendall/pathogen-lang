# 138. YAML import, step 3: the editors' engine

2026-12-10. Step 3 of note 135's plan. The editors read a YAML file's value as they read a JSON file's, and the page's graph leaves a large YAML file unread (decision 7). Committed locally; nothing is pushed. Workspaces still don't hold YAML (steps 4 and 5), so nothing changes on the page yet.

## Before and after

| | Before | Now |
|---|---|---|
| Hover on a YAML import | Already the same as JSON's, untested | Tested: `data/gears.yaml · an array of 2 objects: name, x, y, radius, teeth`, the words the same gears in JSON get |
| Completion after a dot | Already worked, untested | Tested on the docs' examples: a loop's name, an index, a `.map` block's parameter, keys a merge copies (`shop.gears[0].` gives `name`, `radius`, `teeth`), and values YAML 1.2 reads (`NO` a string, `02134` a number, `True` true) |
| A key no item has | Already worked, untested | Tested: `data/gears.yaml has no key radus. Did you mean radius?` |
| Import-path completion | | Offers `.yaml` and `.yml` files beside `.json` |
| A YAML file past 250 KB, on the page | Read on the page as it opens, holding up typing | Not read there. Hover: `data/catalog.yaml · 320 KB, too large for the editor to read for hover and completion. The program reads it as usual.` Its keys aren't offered; the compile in the worker reads it, and its warnings underline a key it doesn't have |
| The same file in VS Code and the CLI | | Read at any size: only the page passes the limit |

## How it works

- **Nothing new was needed for hover, completion and the underline.** They read the graph's values, and a YAML file's value is built like a JSON file's. Step 3 tests them.
- **The hook** is an option on the walk, `readYamlUpTo`. Past it, a YAML file goes down the branch that already keeps an SVG file unread on the page. Its entry holds its text and `notRead: { bytes }`, never a value. Every check that needs no reading still runs: the path, the size limit, UTF-8, hints.
- **Only `build()` in `playground/services/workspace-modules.ts` passes it**, for the page's graph for the editors. The compile's own walk on the page reads no data at all already. The worker reads every file at any size, then `getImportedFileWarnings` gives the key underlines from its graph.
- **The editors** reach a data file's value through one function, `dataOfDeclaration`, which gives nothing for a file left unread. Hover alone asks for the file's size instead (`notReadLineOf`).
- **The size is counted in bytes,** as a file on disk is, without encoding the text: `utf8Length`, beside the playground's own copy, held to the same answers by the parity test. A text so short that it can't be past the limit isn't counted.
- **`PAGE_YAML_READ_LIMIT` is 250,000 bytes,** the docs' "about 250 KB", until step 5 measures it in the real page. A test reads the docs' sentence with the constant in it, so the two change together.

## Checks

| Check | Result |
|---|---|
| `tests/data-import-yaml-editors.test.ts` (18) | The docs page's own YAML files: hover, completion, the underline, import paths, mistakes. The large-file rule: hover's words, no keys, no underline on the page; read without the limit, with the underline from the worker's warnings; a JSON file as large is read; the limit itself read, a byte past it not; a size in bytes, not characters, through the page's own host; a posted graph drops the mark |
| `tests/playground-workspace-files.test.ts` | The page's graph leaves a YAML file just past the limit unread, with its size, and reads a small one. Fails with the option taken out of `build()` (tried) |
| `tests/format-bytes-parity.test.ts` | The two UTF-8 counters against `TextEncoder`, a lone surrogate and the playground's long-text cache included |
| `tests/compile-request-import-warnings.test.ts` (2 new) | Through the compile as the page asks for it: the page's graph has no warning and no error for a large YAML file; the compile gives `data/parts.yaml has no key sise. Did you mean size?` and draws, and a mistake inside the file comes back placed on its import |
| Full suite | 11,816 pass, 0 fail, after the review's changes |
| Type checks | The engine's 84 and the playground's three errors are the ones from before this work |

One thing found and left alone: after a dot on a value of no known kind, the engine offers the general list (174 items). So does a file that couldn't be read, `let x = foo(); x.`, or `[1][0].`. A large YAML file's dot gets the same list, and none of its keys, which is what the docs promise. Narrowing the general list is a change for every unknown receiver, not this step's.

## The code review

| Point | Done |
|---|---|
| No test ran a large YAML file through the compile the page asks for: the underline after a compile held only by how the code is wired | Two tests in `tests/compile-request-import-warnings.test.ts` (above) |
| A large YAML file's own mistake isn't found on the page any more, only by the next compile; the option's comment said every check that needs no reading still runs | Right as built: the worker places the mistake on the import, as it does every error. The comment now says what runs (the path, the size, UTF-8, hints) and that a mistake inside the file is the compile's |
| Found while writing those tests: run on the page with the page's graph, a program that imports a large YAML file says `Cannot import "./data/parts.yaml": the file was not loaded.` | The page runs a program itself only to read a failure the worker didn't place (`_readFailure` in `workspace-view.ts`), and already skipped that for a program importing an SVG file, for this reason. It now skips it for any file it left unread. The page has no other caller of `getDiagnostics`. This guard has no test of its own: it's a private method of the workspace view, as its SVG rule was |
| The evaluator's comment on a file with no value named only SVG files | It names a large YAML file too |
| `utf8Length` counted a lone high surrogate followed by another character as a pair: `\ud83d` then `é` gave 4 bytes, `TextEncoder` 5 | Fixed in both copies (the next unit must be a low surrogate); the parity test has those cases |
| Checked and fine | The compile reads the files again in the worker with no limit; the fallback compile on the page does the same; the preview's set of files a drawing depends on, the data check's readings, VS Code's and the language server's graphs, and the debug capture don't read a value from this graph; the graph is rebuilt when a file's text changes, so a file cut below the limit is read |

## Next

Step 4: the API holds `.yaml` and `.yml` in a workspace, and its bundle is checked to hold no `yaml`. The playground keeps refusing YAML by a rule of its own until step 5.
