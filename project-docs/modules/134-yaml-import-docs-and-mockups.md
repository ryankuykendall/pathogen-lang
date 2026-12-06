# 134. YAML import: the docs draft and mockups v1

2026-12-05. After your answers on notes 132 and 133. For your review: the docs draft, the messages, six mockups, and two questions. Nothing is built, and no published page has changed.

**Mockups:** <http://localhost:3001/website/bbwp/2026-12-05-16:00:00--modules--yaml-import-mockups-v1.bbwp.html>

## What's here

| What | Where |
|---|---|
| The docs draft: a "YAML" section for `docs/data-import.md`, and the lines other pages gain | `yaml-import-drafts/data-import-yaml.md` |
| Every new message, by the library's code and by our own checks | `yaml-import-drafts/messages.md` |
| The mockups | `mockups-yaml-v1/` (`shoot.ts` and twelve screenshots, light and dark), and the gallery page above |
| The limits, measured | `verify/yaml-import/probe-limits.ts` |
| Which mistake gives which code | `verify/yaml-import/probe-mistakes.ts` |
| Its content review: ten findings, all taken but one naming of a tool | `reviews/yaml-import-docs-review.md` |

## Before and after

| | Today | In the draft |
|---|---|---|
| `import settings from "./data/settings.yaml";` | `…isn't a file Pathogen can import` | The YAML value, as a JSON file's |
| The data-import page | JSON, CSV and TSV | A "YAML" section: what reads as what, YAML 1.2's traps, keys, anchors and merge keys, one document, tags, limits, errors |
| An unquoted colour | — | Read as YAML says (`null`); the page tells you to quote it, first in its traps and in "Know these before you start" |
| The playground | Refuses a `.yaml` upload | A data file: YAML's colours, mistakes marked as you type, `.yaml` in New data file…, the braces icon |
| A large YAML file in the playground | — | Hover gives its size; its keys aren't offered after a dot; the compile reads it at any size |

## What your answers changed

- **Note 132, answers 2 to 4,** are the draft's rules: YAML 1.2, so `yes` and `no` are strings; anchors, aliases and merge keys, with an example; a second document is a mistake.
- **Note 133, the reader:** the messages hang on the `yaml` library's codes (`TAB_AS_INDENT`, `DUPLICATE_KEY`, …), each given our own words.
- **Note 133, the colour:** nothing is detected, so the page's list of traps says it plainly: `stroke: #1f2a44` reads as `stroke: null`, and the colour is lost without a message. Write `stroke: "#1f2a44"`.

## The limits, pinned

Note 133 found that the library's own limits won't do: its alias limit refuses an honest file of 500 merges, and it stops deep nesting by catching its own stack overflow, which would fall at a different depth in Node, a worker and VS Code's language server. So both limits are counted by us, on the parsed file, before any value is built (`probe-limits.ts`):

| File | Values written in it | Values once its aliases are written out | Counted in |
|---|---|---|---|
| 314 bytes, eight levels of aliases | 27 | 123,456,797 | 0.2 ms |
| 238 bytes, six levels | 23 | 1,234,573 | 0.1 ms |
| 200 jobs merging one set of defaults (13 KB) | 1,615 | 3,815 | 7 ms |
| 20,000 merges of one anchor (549 KB) | 80,011 | 220,011 | 35 ms |

- **Aliases can add at most 1,000,000 values** (what's written out, less what's written). The six-level file is refused; an honest 549 KB file of 20,000 merges adds 140,000.
- **Nesting goes 100 deep at most,** counted by us. The library read 800 levels here without overflowing, so in Node it stops well past ours. Whether that holds in a worker's smaller stack is a gate in the build.
- **Two mistakes the library lets through,** found here: an alias inside the value it names (`a: &a [1, *a]`), and an alias before its anchor. Both are ours to refuse, with their place.

## What the review and the measurements added

- **The traps come first,** headed "Text without quotes": a colour, a leading zero (`02134` is 2134, where a CSV cell keeps it), quotes making a string (where a CSV cell is still a number), a version, a list item without its space, and leading punctuation. YAML 1.1 is a paragraph of its own.
- **Two silent traps found by measuring,** not in note 132: `handle: &gears` reads as `null` (the `&` names an anchor), and `1e400` reads as infinity in the library. The first is in the traps; the second is a mistake, as in a JSON file: `the number 1e400 is too large. For infinity, write .inf.`
- **Every message now says what to write instead.**
- **Comments, indentation, documents and tags** are each explained where they first come up.

## Decided in the draft (say if any is wrong)

1. **A new YAML file starts empty,** which reads as `null`. (A JSON file starts as `{}`.)
2. **New data file… lists `.yaml`, not `.yml`.** Typing `settings.yml` keeps `.yml`.
3. **The braces icon,** JSON's: a YAML file is a tree of keys, not a table.
4. **A mistake in a YAML file is marked as a JSON file's is:** in the file as you type, and under the file's name in the error panel when a program imports it.
5. **A key in a mapping that's a list is a mistake** with our words; the library's own message for anything we haven't worded is shown after `YAML can't read this: `. Every tool uses the same library, so the words are the same everywhere.
6. **The size for "large" is measured in the build,** in the real page. The draft's `SIZE_KB` would go into the docs as "about 250 KB", and the build's gate corrects it: at the 0.37 ms a kilobyte measured in Node, that's about the 100 ms a page task should stay under.

## New wordings, for your approval

All in `yaml-import-drafts/messages.md`, and these:

| Where | Wording |
|---|---|
| New data file…, its row | `.yaml` · `YAML: settings and lists, written for people` |
| Hover on a large YAML file's name | `data/catalog.yaml · 3.2 MB, too large for the editor to read for hover and completion. The program reads it as usual.` |
| Hints on a YAML file | `A YAML file takes no hints. Remove with { … } from this import.` |
| The can't-import message | `…Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), YAML files (.yaml, .yml), CSV files (.csv, .tsv) and SVG files (.svg).` |

## Questions for you

1. **A file that starts with `%YAML 1.1`.** A file can say which version of YAML it's written in, and the library then reads all of it by that version's rules. Measured, the same lines read differently (`tmp/yaml/check-1-1.ts`):

   | Written | Under YAML 1.2 | After a `%YAML 1.1` line |
   |---|---|---|
   | `yes`, `y`, `Yes`, `off` | strings | `true`, `true`, `true`, `false` |
   | `0755` | 755 | 493 (octal) |
   | `1:30` | the string `"1:30"` | 90 (base 60) |
   | `1_000`, `0b101` | strings | 1000, 5 |
   | `2026-12-05` | the string | a date, which Pathogen has no value for |

   Your answer 2 on note 132 chose 1.2. Honouring the line would read some files by 1.1 after all, and with a date the result can't be a Pathogen value anyway: it would need our own exception (dates as strings) inside 1.1's rules, a mix no other tool reads.

   1. **A mistake, with what to check:** `%YAML 1.1 asks for YAML 1.1. Pathogen reads YAML 1.2: remove this line, and check the file's yes, no, on and off, numbers with a leading 0, and times such as 1:30.` *Recommended:* nothing is read differently from what the author meant without a word, and the file needs one line removed and a look.
   2. **Always 1.2:** the line is ignored, and every value reads by 1.2's rules, as your answer 2 says, silently.
   3. **Read it as 1.1,** with dates kept as the strings written: the table's right-hand column.

2. **The mockups** (the gallery page above): the YAML file in the editor with its colours (1a), hover on its name (1b), a mistake marked (2a), New data file… (3a, 3b), and a large file's hover (4a).
   1. As shown. *Recommended.*
   2. Changes: say which.

## The push

Six local commits since the last push (`aadf7c71`), counting this note's two: note 131's record of the pushes, notes 132 to 134, the backlog item, and `yaml` as a dev dependency. That last one changes `package-lock.json` as npm 11.6.2 wrote it (22 entries re-marked as peers, two optional packages dropped), and the site rebuilds from it on a push. The full suite (11,671) and the dev build pass on it; the API's deploy watches its own lockfile, not this one, so it doesn't run. Once the approved YAML docs are committed, nothing after them can go out until YAML is built, as with fonts: the docs would describe an import the site refuses. So:

1. **Push the six now,** before the docs land. *Recommended:* it keeps the trail on the remote, and the last commit that can go out alone is then this note's.
2. **Hold them** until YAML ships.

## After your answers

1. **The docs,** with your answers and the review's changes, into `docs/data-import.md`, `docs/workspace-files.md`, `docs/modules.md` and `docs/cli.md`; YAML's highlighting registered in the docs build (`scripts/build-docs.ts` has none today, so a `yaml` example would be guessed at); `npm run build:docs` and the link check.
2. **A build plan,** with its gates: the library moves to `dependencies` and is checked in the CLI, the worker and the `.vsix`; it never reaches the API's bundle; the YAML test suite; the hostile files (aliases, depth, a 5 MB file); the size for "large", measured in the page; the depth limit in a worker; the three tools reading one project the same.

## Answered 2026-12-06

"Not on the list of questions, but we should also reorder the 'New data file' options like this in the select: .json, .csv, .tsv, .yaml, .geojson, .topojson, .fold; 1. a; 2. a; 3. a; 4. b;"

1. **(a):** a file that starts with `%YAML 1.1` is a mistake: `%YAML 1.1 asks for YAML 1.1. Pathogen reads YAML 1.2: remove this line, and check the file's yes, no, on and off, numbers with a leading 0, and times such as 1:30.`
2. **(a):** the mockups as shown.
3. **(a):** the docs draft and the new wordings, approved. They go into `docs/`, with the large-file size as "about 250 KB" until the build measures it.
4. **(b):** the six local commits wait until YAML ships. The last commit that could go out alone is `a884c68a`; the docs commit that follows can't.
5. **New, not asked:** New data file…'s list in this order: `.json`, `.csv`, `.tsv`, `.yaml`, `.geojson`, `.topojson`, `.fold`. The docs say it in that order, and the build reorders the dialog.
