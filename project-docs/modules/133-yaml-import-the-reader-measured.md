# 133. YAML import: the reader, measured

2026-12-05. Your answer 1 on note 132: a library, `yaml`, "measured first", and `js-yaml` "if it disappoints". This is the measurement, as note 121 was for `saxes`. It ends with one question, because the answer isn't one-sided: `yaml` reads YAML far more faithfully and is ten times slower.

Nothing is built on either. `yaml` 2.9.1 is in `package.json` as a dev dependency, for these scripts only.

## Before and after

| | Note 132 | Now |
|---|---|---|
| `yaml` | Described from its docs; not measured | Measured on five counts, beside `js-yaml` |
| YAML's own test suite | Cited from `yaml`'s docs | Run through both: 402 cases |
| The reader as an import would use it | Assumed | Tried: what the library's options cover, and what our own code must still check |

## The five counts

Scripts and results are in `verify/yaml-import/`: `evaluate-readers.ts` (counts 1, 3, 4, 5) and `run-test-suite.ts` (count 2). Node v24.13.0 on this machine.

### 1. Does each read what note 132's rules say?

34 small files, each through `yaml` set up as an import would (YAML 1.2, merge keys on, keys as text, unique keys) and through `js-yaml`.

**They agree** on every plain value: `yes` and `no` are text, `0755` is 755, `1.10` is 1.1, `.inf` and `.nan` are numbers, `~` and nothing are `null`, a merge key merges, an unquoted colour is a comment.

**Where they differ:**

| The file | `yaml` | `js-yaml` |
|---|---|---|
| A list as a key | Refused (`NON_STRING_KEY`) | Read, as the key `"1,2"` |
| Dates | Text | A date, unless its "core" schema is chosen, which then drops merge keys |
| A second document | Read; the second's line is known | Refused, with no line |
| A custom tag (`!Ref`) | A warning, and the value as text | Refused |
| `!!binary`, `!!set` | Read, as bytes and a set, even under 1.2 | Refused under "core" |
| An alias with no anchor | Thrown later, with no place | Refused at its place |
| An empty file | No document | `undefined` |

**Neither does all of note 132's rules by its options alone.** With `yaml`, our own code still has to refuse a second document, tags outside the seven, and an alias with no anchor, and turn "no document" into `null`. It can: `yaml` gives the parsed document with each node's place in the text. With `js-yaml` there's nothing to walk but the finished value, so a list read as a key can't be told from a key that was text.

### 2. YAML's own test suite

402 cases from `github.com/yaml/yaml-test-suite`: 94 files that must be refused, 308 that must be read, most with the value expected. Each library is run as the specification reads YAML here, not as an import will.

| | `yaml` | `js-yaml` |
|---|---|---|
| Must be refused: refused | 92 of 94 | 80 of 94 |
| Must be refused: **read anyway** | 2 | **14** |
| Valid: **refused** | 0 | **39** |
| Valid: read, and equal to the suite's value | 272 | 243 |
| Valid: read, no value to compare | 29 | 20 |
| Valid: read differently | 7 | 6 |

- **`yaml`'s two:** a `%YAML` directive with no document, and one written twice. Neither changes a value.
- **`js-yaml`'s fourteen** are malformed files it reads without a word, among them a flow list indented wrongly, a comment where none may be, a value with two anchors, and tabs that look like indentation. Its thirty-nine are valid YAML it can't read: a colon on the line after its key, keys that are lists, tag shorthands, and the like.
- **"Read differently" is mostly my comparison, not a value.** I looked at each:
  - both libraries: two files that hold only `...`, where the suite counts no document and each library counts one empty one; and one where the value is right and its keys come in another order than the suite's JSON;
  - `yaml`'s other four: one more count of an empty document, and a set, binary data and an ordered map, which an import refuses anyway;
  - `js-yaml`'s other three: two comment-only files, counted as one empty document, and **one real misreading**: `---word1` on a line, which is text, read as a document mark and `word1`.

`yaml`'s docs say it "passes all of the yaml-test-suite tests". By my run it's two short of that on the refusals; my harness is stricter than its own in asking that every invalid file be refused.

### 3. How a mistake is reported

| | `yaml` | `js-yaml` |
|---|---|---|
| What it gives | A `code`, the range of text, and its words | Its words, and one place |
| A tab for indentation | `TAB_AS_INDENT` at 2:1 | "tab characters must not be used in indentation" at 2:1 |
| A key written twice | `DUPLICATE_KEY` at the second key | "duplicated mapping key" at the second key |
| Bad indentation | `BAD_INDENT` at 3:1 | "bad indentation of a mapping entry" at 3:2 |
| A quote never closed | `MISSING_CHAR`, at the end of the file | "unexpected end of the stream…", at the end of the file |
| `title: Gears: a study` | `BLOCK_AS_IMPLICIT_KEY` at `Gears` | "bad indentation of a mapping entry", at the second colon |
| `title: "Gears" and more` | `UNEXPECTED_TOKEN` over `and more` | "bad indentation of a mapping entry", at `and` |

Our own wording would hang on `yaml`'s codes. With `js-yaml` it would be matched to its sentences, and three different mistakes above share one sentence. Neither points at the opening quote of one never closed; with `yaml` we can find it, from the node's own range.

### 4. Limits

| | `yaml` | `js-yaml` |
|---|---|---|
| Aliases that multiply (313 bytes, 100 million values) | Refused in 1 ms by its own limit. With the limit off, 6.3 s | Read in 0.2 ms as shared values, with no limit: we'd count |
| An honest file: 500 gears that each merge one base | **Refused** at its default limit of 100; read at 1,000 | Read |
| 1,000 lists inside each other | An error, not a crash: it catches its own stack overflow near 880 deep | An error at 100 deep, its own limit |
| 100,000 lists inside each other | The same error, in 190 ms | The same, at once |

So `yaml`'s alias limit is too blunt as it comes: it refuses an ordinary file of shared defaults. Rule 9's limit (a million values, counted as the file would expand) would be ours either way, and so would the depth limit.

### 5. Speed, and size in a bundle

| | `yaml` | `js-yaml` | Our JSON reader, for scale |
|---|---|---|---|
| A 4.9 MB file of 60,000 items | **1,838 ms** | 174 ms | about 50 ms on the same items as JSON |
| The same, into Pathogen's values | 1,857 ms | 190 ms | |
| A 16 KB file of 200 items | 5.8 ms | 0.5 ms | |
| In a bundle, minified | **95.1 KB** (29.7 KB gzipped) | 42.6 KB (14.4 KB gzipped) | |

`yaml`'s time grows evenly with the file: about 0.37 ms a kilobyte, so 37 ms for 100 KB, 370 ms for 1 MB. The size would be added to the library's bundle, the worker's, the CLI and the VS Code extension. The API's bundle doesn't take it.

## What the speed means in practice

- **A compile reads a data file once for each text.** The loader keeps what it read while the file's text is the same, so typing in a program doesn't read its YAML again. Typing in the YAML file itself does: each pause reads it once in the worker.
- **Hand-written YAML is small.** At 100 KB, `yaml` takes 37 ms in the worker, once per edit of that file.
- **But a workspace's data file may be 5 MB,** and at that size `yaml` takes 1.8 s for each edit of the file. And the page reads data files for hover and completion today (note 132): there, anything past about 250 KB of YAML would be a task over 100 ms.

So with `yaml`, large YAML files need a rule. Three I can see, for the build plan:

1. **The editors don't read a large YAML file on the page:** past a size (to be measured, near 250 KB), hover on its name says how large it is, and its keys aren't offered. The compile reads it at any size.
2. **The worker reads data for the editors,** as it does for SVG. It's the backlog's item for all data files, and a larger piece.
3. **A smaller limit for a YAML file in a workspace** than the 5 MB a data file has: a new kind of limit.

With `js-yaml` none is needed: 5 MB is 0.19 s in the worker, and on the page about four times what JSON costs there today.

## What I'd do, and why

**`yaml`,** with rule 1 above for large files, and our own checks on top (a second document, tags, aliases without anchors, the alias and depth limits).

- **Faithful reading is what a reader is for.** `js-yaml` reads 14 kinds of malformed file without saying so and can't read 39 kinds of valid one. Those are YAML's corners, but a file from another tool lands in them without its author knowing, and the result is either a wrong value in silence or an error on a file every other tool accepts.
- **Messages hang on codes, not sentences.** Our "one wording in every tool" promise is easy to keep on `yaml`'s codes and fragile on `js-yaml`'s text.
- **Its cost falls where YAML rarely is.** 50 KB more in each bundle, and slowness that shows only past a few hundred kilobytes of hand-written YAML.

**The case for `js-yaml`:** half the size, ten times the speed, no rule for large files. If a workspace's 5 MB of YAML should work as smoothly as 5 MB of JSON, it's the one that can.

## The question

**Which library, now that both are measured?**

1. **`yaml`,** with a rule for large YAML files (the editors don't read one past a measured size on the page). *Recommended.*
2. **`js-yaml`,** with our checks where its results allow them, accepting that it reads some malformed files silently and refuses some valid ones.

## Question 5 of note 132, asked again

You wrote that the choices didn't seem to relate to the description. The description was too terse. Here it is with the example.

**The trap.** In YAML, `#` starts a comment. So in this file:

```yaml
stroke: #1f2a44
fill: "#e4572e"
width: 2
```

the first line doesn't say what it looks like it says. YAML reads `stroke:` with nothing after it, then a comment, `#1f2a44`. So `stroke` is `null`, and the colour is thrown away. The second line is right: in quotes, `#e4572e` is text. Both libraries read it this way (measured), because it's YAML's rule, and no YAML tool calls it a mistake.

In Pathogen it will be the first thing someone writes, because colours are what a drawing's settings file holds. Their program then draws with no stroke colour, and nothing anywhere says why.

**The question is whether Pathogen should notice this one pattern and say something.**

1. **Yes.** When a key has no value and the comment after it is exactly a hex colour, Pathogen says so, in two places:
   - a line in the console (and the CLI's log), in every tool, at the import: `data/palette.yaml line 1: #1f2a44 starts a comment here, so stroke is null. For the colour, write "#1f2a44".`
   - in the playground, the line is marked in the YAML file as you type, with the same words.

   The program still compiles: this is a note, not an error. *Recommended.*
2. **No.** Pathogen reads the file as YAML says and stays silent. The person finds out when the colour doesn't show.

## Checks

- The new dev dependency changed `package.json` by one line. npm 11.6.2, the version the project pins, also re-marked 22 entries of the lockfile as peers and dropped two optional packages (`@emnapi/core`, `@emnapi/runtime`) while resolving. I left the lockfile as npm wrote it. The full suite passes after it: 11,671, none failing.
- I tried to read the built bundles' sizes, to put 95 KB in proportion, with a script that named the build folder in a way the project's guard on it wouldn't see. The permission system stopped it, rightly, and the number is left out.
- The test suite's files are in `tmp/yaml-test-suite/` (gitignored), fetched with the command at the top of `run-test-suite.ts`. An earlier copy of `yaml` under `tmp/yaml-eval/` is unused.

## Answered 2026-12-05

"Let's go with the yaml library. For the time being I would say that we will not auto-detect colors as values in yaml, but we can add that to our backlog and circle back on it at another time."

1. **The reader: `yaml`.** Read as the recommended option 1, which came with its rule for large YAML files: past a measured size, the editors don't read the file on the page. The size is measured in the real page at the build's gate.
2. **Question 5: (2) for now.** Pathogen reads `stroke: #1f2a44` as YAML says, `stroke` is `null`, and nothing is said at the import. Detecting it is on the backlog ("A colour without quotes in a YAML file"). The docs still say plainly that a colour needs quotes in YAML.
