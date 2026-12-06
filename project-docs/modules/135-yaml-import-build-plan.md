# 135. YAML import: the build plan

2026-12-06. After your answers on note 134: the docs are approved and in `docs/`, the mockups are approved, and the push waits until YAML ships. This is the plan, for your approval before the first test.

## Before and after

| | Now | When this plan is done |
|---|---|---|
| The docs | YAML in `docs/data-import.md`, `workspace-files.md`, `modules.md` and `cli.md`, committed, not pushed | The same, true in every tool |
| The `yaml` library | A dev dependency, measured (note 133) | A dependency, in the library, the worker, the CLI and the `.vsix`; never in the API's bundle |
| A `.yaml` import | "isn't a file Pathogen can import" | The file's value, in the CLI, VS Code and a playground workspace |

## Decisions made before the first test

1. **What can be pushed, and when.** `a884c68a` is the last commit that could go out alone. The docs commit and everything after it wait for the whole build, then go as two pushes minutes apart, API first: adding `.yaml` to the extension table changes what the API accepts in a workspace, and `deploy-api.yml` redeploys it.
2. **A YAML file is a data file,** format `yaml` beside `json`, `csv` and `tsv`: kind `data`, 5 MB in a workspace, 50 MB from a project folder, no limit of its own. One more row in `FORMAT_BY_EXTENSION` (`src/data/data-extensions.ts`), and every list that follows from it (note 132, "Found in the code").
3. **One reader, `src/data/yaml-reader.ts`,** returning what `readJson` returns (`{ ok, value }` or a message with its line, column and offset), so the loader, the data check and the editors treat it as JSON's. It uses the library's parser for the document and its nodes, and does the rest itself:
   - **Values are built from the nodes by our own walk,** with its own stack: objects as Maps in file order, keys as strings, merge keys applied as the docs say, a value read through two aliases built once and fixed. The library's `toJS` isn't used (it resolves each alias by walking the whole file, and it reads `!!binary` and `!!set` even under 1.2).
   - **Our checks, before any value is built:** one document; the `%YAML` line (note 134, answer 1); the seven tags; an alias before its anchor or inside its own value; what aliases add (1,000,000); depth (100); a number too large (`1e400`); a key that's a list or a mapping; a key written twice.
   - **Every message is ours** (`yaml-import-drafts/messages.md`, approved), keyed by the library's code, at the place the docs give.
4. **The library stays out of the API's bundle.** `data-extensions.ts`, `module-messages.ts` and `src/workspace/files.ts` never import the reader. A test checks the API's bundle holds no `yaml`, as one checks for the SVG reader.
5. **The library moves to `dependencies`,** and the build is checked where it ships: the library's bundles, the worker, the CLI run from the built package, and the `.vsix` (its language server and its preview). The CHANGELOG names it as the first parsing library Pathogen depends on.
6. **The silent fall-throughs** note 132 found are each fixed and each gets a test: the can't-import message's label, the hints message, the data check's skip, the three highlighting branches, a new file's text, the `import` keyword's hover, and the hints offered after `with {` on a file that takes none.
7. **The large-file rule** (note 133): the page's graph for the editors doesn't read a YAML file past a size; hover gives its size and completion offers no keys. The compile and its underlines read it in the worker at any size. The size is measured in the real page (decision's gate below); the docs say "about 250 KB" until then.
8. **YAML's colours** are a small tokenizer of the kind JSON's is (`playground/utils/cm-yaml-language.ts`), used by the editor, the read-only viewer and a public page's View source.
9. **New data file…** lists, in your order: `.json`, `.csv`, `.tsv`, `.yaml`, `.geojson`, `.topojson`, `.fold`. `.yml` is accepted when typed. A new YAML file starts empty.
10. **No new built-in names.** The collision check runs all the same, for the record.

## The steps

Each step is its own commits; each commit's tree passes the suite alone, with lint and the playground's type check. A code review per step.

| Step | What | Done when |
|---|---|---|
| 1 | **The reader** (decision 3), with `yaml` as a dependency (decision 5) | Tests for every message and every rule in the docs' YAML section, word for word; the test-suite and hostile-file gates; the docs' YAML examples read as the docs say |
| 2 | **The language and the CLI:** `yaml` in the extension table, the loader, the messages' lists, the hints message, the data check; the fall-throughs (decision 6) | The docs' examples through the CLI; `pathogen-lang` on a project with a YAML file, and every Errors row from the CLI |
| 3 | **The editors' engine:** hover, completion and the underline on YAML data (expected to need nothing, tested); the large-file rule's hook in the graph the page builds (decision 7) | Language-services tests on YAML imports, beside JSON's |
| 4 | **The API:** a workspace holds `.yaml` and `.yml`; the bundle check (decision 4). The playground keeps refusing YAML by a rule of its own until step 5 turns it on | API tests; the bundle holds no `yaml` |
| 5 | **The playground:** YAML's colours (decision 8), the dialog (decision 9), the large-file rule measured and set, the viewer and View source. Its last commit turns YAML on | The screens beside mockups v1, both themes, on a gallery page; the page gates |
| 6 | **VS Code:** the extension list and the watcher's glob; the `.vsix` rebuilt and checked (decision 5) | A check against the built extension; the watcher measured on a project full of CI files |
| 7 | **Three surfaces:** one project with YAML files through the CLI, VS Code and the playground; Download workspace, then the CLI | The same drawing, and the same messages |
| 8 | **The CHANGELOG,** for your approval, **and the push,** API first | Your go-ahead |

## Gates

- **YAML's own test suite** (402 cases): every file that must be refused is refused, and every file that must be read is read with the suite's value, except where our rules refuse more on purpose (a second document, a list as a key, a tag outside the seven, a key written twice), each listed.
- **Hostile files:** none hangs the reader, grows memory past a small multiple of the file, or throws anything but a message: aliases that multiply, an alias inside its own value, nesting 100,000 deep, a 5 MB line, a 5 MB file of short lines, 20,000 merges. Plus randomly damaged copies of the suite's valid files.
- **The depth in a worker:** the library's own stack limit in the playground's worker falls past our 100, so every tool gives our message.
- **Reading a 5 MB file:** the time in the worker, recorded (about 1.9 s in Node, note 133).
- **Typing in a program that imports a 5 MB YAML file:** no long task over 100 ms on the page.
- **The large-file size,** measured in the page: the largest YAML file the editors can read on the page in under 100 ms. The docs' "about 250 KB" changes to it.
- **Three-surface parity,** as step 7.

## Questions for you

1. **This plan.**
   1. As written. *Recommended.*
   2. Changes: say which.
