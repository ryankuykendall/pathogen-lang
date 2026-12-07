# 136. YAML import, step 1: the reader, built

2026-12-07. Step 1 of note 135's plan: `src/data/yaml-reader.ts`, with `yaml` 2.9.1 as a dependency. Nothing imports the reader yet, so no tool reads a YAML file until step 2. Committed locally; nothing is pushed (the push waits for the whole build, note 135, decision 1).

Some things here need your eye:
- Eight new wordings, for your approval (below).
- One place where the hostile-file gate doesn't check what note 135 says it checks: memory.
- What the memory measurements did and didn't show.

## Your answers (2026-12-07)

"1. a; 2. a;"

| | Asked | Answer |
|---|---|---|
| 1 | The eight new wordings | (a) As written. Added to `yaml-import-drafts/messages.md`, "Added while building" |
| 2 | Memory while a large YAML file is read | (a) Step 5's in-page gate, "Reading a 5 MB file", records the worker's heap at its highest, and the limit is decided there with the page's numbers |

## Before and after

| | Before | Now |
|---|---|---|
| `yaml` | A dev dependency, for note 133's measurements | A dependency, pinned at `2.9.1` |
| A YAML file's text | Nothing reads it | `readYaml(text)` gives the value, or the earliest mistake with its line and column, as `readJson` does |
| Where a JSON mistake's line and column come from | The JSON reader's own count | `src/data/text-position.ts`, shared, so a JSON and a YAML file count columns alike |
| The library's global and the compile worker | Bundled for Node | Given the `yaml` library's browser build, by `scripts/lib/yaml-browser-build.ts` (below) |

## What the reader does

As note 135, decision 3 says:
- One document.
- The `%YAML` line.
- The seven tags.
- Aliases: before their anchor, inside their own value, and adding at most 1,000,000 values.
- Depth: at most 100.
- A number too large, a key that's a list or a mapping, and a key written twice.

Every message is ours, keyed by the library's code. Values are built by our own walk, objects in file order. A value reached through two aliases is built once, and merge keys follow the docs.

Tests: `tests/data-yaml-reader.test.ts`, 92 tests.
- Every example in the docs' YAML section, word for word.
- Each trap the docs list.
- Each message at its place.
- The limits.
- The library's own converter as a second opinion on every value it reads.

`tests/yaml-reader-bundle.test.ts` covers the worker-shaped bundle (below).

## Gates

| Gate | Result |
|---|---|
| YAML's test suite, 402 cases (`verify/yaml-import/gate-test-suite.ts`) | **Passes.** All 94 files that must be refused are refused. Of the valid ones: 239 read with the suite's value, 11 read with no value given to compare, and 58 refused on purpose by our rules (a key that's a list or a mapping 17, an alias as a key 2, a key written twice 1, a tag outside the seven 17, a second document 19, a `%YAML` line for another version 4). None refused otherwise; nothing threw |
| Hostile files (`gate-hostile.ts`) | **Passes on time and on throwing.** Every file finishes within its limit. The slowest is 1.8 s, for a 5 MB file of short lines. 3,080 randomly damaged copies of the suite's files: 1,860 refused with a message, 1,220 read, 0 threw. **Memory is recorded, not judged:** see "A change to the plan" |
| The full suite | 11,765 pass, 0 fail |
| Lint, type check | Clean on every changed file. The playground's type check fails on three errors that were there before this work (below) |

### A change to the plan: the hostile gate and memory

Note 135 says no hostile file may "grow memory past a small multiple of the file". The gate as built doesn't check that, and some files do. Here is the heap at its highest during the read, uncollected garbage included:

| File | Size | Time | Heap at its highest |
|---|---|---|---|
| A 5 MB file of short lines (one list) | 5.6 MB | 1,768 ms | 494 MB (89× the file) |
| An unclosed `[` at the top of 1 MB | 0.9 MB | 814 ms | 409 MB |
| One mapping of 200,000 keys | 3.4 MB | 1,371 ms | 404 MB |
| 100,000 anchors and aliases | 3.7 MB | 1,427 ms | 369 MB |
| A 5 MB quoted string | 5.2 MB | 201 ms | 178 MB |
| Nesting 100,000 deep | 0.2 MB | 210 ms | 123 MB |
| 20,000 merges of one anchor | 0.5 MB | 368 ms | 115 MB |

Most of it is the library's own parse, measured alone on the same files:

| File | Library's parse alone | Whole reader |
|---|---|---|
| 5 MB of short lines | 401 MB | 525 MB |
| 200,000 keys | 234 MB | 349 MB |
| The unclosed `[` | 382 MB | 374 MB |

Our walk adds about 100 MB on the large files. Most of it is garbage the engine collects when it needs the room. Still, it's real pressure in the playground's worker. I recommend recording the heap's highest point in step 5's in-page gate, "Reading a 5 MB file", and deciding there (question 2).

### Memory: what a value keeps

Three ways of measuring it in Node, for a file of 20,000 small objects:

| Way | YAML | JSON |
|---|---|---|
| A heap snapshot's sum of live objects, value held less value dropped | 4.6 MB | 5.1 MB |
| Ten values held, the growth divided by ten | 4.7 MB | 5.1 MB |
| One value held, the growth | 39 MB | 5.2 MB |

The first two agree. The third has about 30 MB that comes with the first value and doesn't grow with more. Dropping the value frees it. The likeliest reading: the value's objects sit among the library's garbage, so the first value pins heap pages that later reads fill in. I stopped there, because no answer would change the reader. The one change that helped is in:
- Keys and strings up to 4 KB are copied into strings of the reader's own, once per file.
- Before that, 20,000 objects of short strings kept 30 MB, where the JSON reader's keep 7.
- A 5 MB quoted string kept 168 MB until the reader flattened it.

`verify/yaml-import/measure-memory.ts` records the readings and passes no judgement.

### The worker needs the library's browser build

Bundled as the worker is bundled, the reader failed before it read a line: `Dynamic require of "process" is not supported`. The library's package gives Node its Node build, and that build reaches for `process`. Its browser build isn't exported by a name of its own. So a small build plugin, `scripts/lib/yaml-browser-build.ts`, points the global and worker bundles at it, and leaves the npm package's ESM, CJS and CLI builds as they were.

`tests/yaml-reader-bundle.test.ts` bundles the reader as the worker is bundled and runs it with no `process`, `require` or `Buffer`. It checks a read, a mistake in our words, a tag, a directive, a merge's value and the depth message. A second test shows the failure without the plugin.

The test copies the plugin's setting rather than reading `tsup.config.ts`. Nothing imports the reader yet, so today's real bundles hold no `yaml`. **Step 2 adds the check that counts:** once the loader imports the reader, the built `dist/index.global.js` and `dist/index.worker.js` are run in a bare context by a test.

### The playground's type check

`npm run typecheck:playground` fails on three errors:
- `svg-preview-pane.ts:724`
- `svg-preview-pane.ts:737`
- `font-loader.ts:565`

None is in a file this step changed. The same three are there in a checkout of the commit before YAML work began (`b6a163dc~1`). Installing `yaml` (5928f103) moved no TypeScript or DOM-types package: only peer flags and two optional `@emnapi` entries. So they predate YAML. They're for a fix of their own, outside this feature.

## The code review

The project's code reviewer read the reader, the plugin and the bundle test. I tried each point it raised on real input first:

| Point | Tried | Done |
|---|---|---|
| Many aliases with no anchor: each compared with every anchor | 5,000 of each: 5.6 s | A near name only for the first: only the earliest mistake is given. Now 67 ms; a test at 20,000 |
| A library mistake's bracket or quote found by a walk of the whole file, once per mistake | 5,000 unclosed `[`: 4.4 s | Where each `[`, `{` and quote starts is listed once per document and searched by halves. Now 217 ms; a test |
| `<<: *b` to an anchor in the same mapping read without a word, the number dropped | `base: &b 5` then `<<: *b`: read | A mapping's keys are checked after its values, with each alias's real target. Now the `<<` message; a test |
| An alias cycle wasn't one of our mistakes for "the earliest" | A cycle on line 2 and an unknown tag on line 5 gave line 5 | The cycle joins our mistakes, and the first cycle in the file is the one named. Tests |
| An alias as a key said "this key is a list" | `*k : 2` | Its own message (new wording 7). Two suite cases now count under it |
| The library's mistakes outrank ours, though ours may be earlier | A key twice on line 2 and a bad quote on line 4 gives line 4 | Kept, as built on purpose: a file the library can't read isn't a tree to check. A test says so |
| Deep block nesting might throw past the library | `- ` 100,000 times on one line | Our depth message, 136 ms. Nothing to change |
| Keys `~`, `null`, `0x10`, `1e3`, `1.0` | | Read as written, as the docs say. Nothing to change |
| The bundle test's merge only checked that it read | | It checks the merged value |

## New wordings, for your approval

These came up while building, past the messages you approved in note 134. Each is shown as the reader gives it:

| # | Written | Placed at | Message |
|---|---|---|---|
| 1 | `sizes: [1, 2, 3` as the file's last line (a `[` or `{` open when the file ends) | the `[` | `the [ on this line isn't closed before the file ends. End the list with ].` (`{`: `the mapping`, `}`). The approved "before this line" wording stays for a `[` with lines after it; at the file's end it pointed at the `[`'s own line |
| 2 | `a: !!seq gears`, `a: !!map [1, 2]`, `a: !!str [1]` | the tag | `!!seq can't read gears as a list.` `!!map can't read a list as a mapping.` `!!str can't read a list as text.` The approved `!!int` row, for the other three tags |
| 3 | `: a` then `: b` | the second | `an empty key is written twice in this mapping; the first is on line 1. Remove one of them.` |
| 4 | `<<: 4`, `<<: [1, 2]`, `<<:` with nothing | the `<<` | `<< copies the keys of a mapping, and this is a number. Give it a mapping, an alias to one, or a list of them.` (`null`, `text`, `a list`) |
| 5 | `%YAML 1.2` twice | the second | `%YAML is written twice; the first is on line 1. Remove one of them.` |
| 6 | `%YAML 1.2` and no document after it | the line | `this line needs a document after it, started by ---.` |
| 7 | `*k : 2` (an alias as a key) | the key | `this key is the alias *k. In Pathogen keys are strings: write the key itself.` |
| 8 | `!!int 1: a` (a tag that makes a key a number) | the key | `this key's tag makes it something other than a string. In Pathogen keys are strings: remove the tag.` |

An unknown tag on a key, `!Ref k: a`, gives the approved unknown-tag message.

## Questions for you

1. **The eight wordings above.**
   1. As written. *Recommended.*
   2. Changes: say which.
2. **Memory while a large YAML file is read** (the change to the plan above).
   1. Record the heap's highest point in step 5's in-page gate, "Reading a 5 MB file", and decide there with the page's numbers. *Recommended*: the worker's heap is what matters, and Node's numbers here include garbage.
   2. Set a limit now from Node's numbers.
   3. Leave memory unmeasured past this note.
