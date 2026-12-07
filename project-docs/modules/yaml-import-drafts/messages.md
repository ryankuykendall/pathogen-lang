# Draft: a YAML file's messages

For note 134; new wordings, for your approval. Each mistake is shown as every data file's are: `data/gears.yaml line 3, col 1: <message>`, then `imported from main.pathogen line 2`, the same in the CLI, VS Code and the playground (the playground's editor marks it in the YAML file as you type).

The first table is the `yaml` library's mistakes, by the code it gives: our words hang on the code, not on its sentence. Which mistake gives which code was found by writing each one (`verify/yaml-import/probe-mistakes.ts`). The second table is the mistakes our own checks find, which the library lets through.

Where a message names text from the file (a key, a tag, an anchor), it's cut at 30 characters, as the JSON reader's are.

## The library's mistakes

| Code | Written, for example | Placed at | Our message |
|---|---|---|---|
| `TAB_AS_INDENT` | a line indented with a tab | the tab | `a tab indents this line. YAML indents with spaces.` |
| `BAD_INDENT`, a mapping's keys | `  radius: 4` then ` teeth: 8` | the key out of line | `this key isn't lined up with the keys above it. The keys of one mapping start in the same column.` |
| `BAD_INDENT`, a `[` or `{` not closed | `sizes: [1, 2, 3` and the next line | the next line | `the [ on line 1 isn't closed. End the list with ] before this line.` (`{`: `the mapping`, `}`). The `[`'s line is found from the list's place in the parsed file |
| `BLOCK_AS_IMPLICIT_KEY` | `title: Gears: a study`; also `a: b: c`, and a key indented more than the one above | the text that would be a key | `": " here would start a key inside a value. If it's part of the text, put the text in quotes: "Gears: a study". If it's a key, start it on a line of its own.` The quoted example is the value as written, when it fits on the line |
| `MULTILINE_IMPLICIT_KEY` | `radius:4` (no space after the colon); a key spread over two lines | the line's start | `YAML can't read a key on this line. A key is followed by a colon and a space, such as radius: 4, on one line.` |
| `DUPLICATE_KEY` | `radius` twice in one mapping | the second | `radius is written twice in this mapping; the first is on line 3. Remove one of them.` |
| `MISSING_CHAR`, a quote | `title: "Gears` never closed | the end of the file; we place it at the quote | `the " on this line isn't closed before the file ends. Close it, or if the " is part of the text, put the text in single quotes.` (for `'`: `…put the text in double quotes`) |
| `UNEXPECTED_TOKEN`, text after a quote | `title: "Gears" and more` | the text after it | `there's text after the closing quote. Put all of the value in the quotes.` |
| `UNEXPECTED_TOKEN`, a closing bracket too many | `sizes: [1, 2]]` | the bracket | `this ] has nothing to close. Remove it.` (`}` the same) |
| `BAD_DQ_ESCAPE` | `path: "C:\data"` | the escape | `\d isn't an escape in double quotes. For a backslash write \\, or use single quotes: 'C:\data'.` |
| `BAD_SCALAR_START` | `handle: @gears` | the character | `text can't start with @ in YAML. Put it in quotes: "@gears".` (and `` ` ``) |
| `KEY_OVER_1024_CHARS` | a key of 1,100 characters | the key | `a key can be at most 1,024 characters.` |
| `NON_STRING_KEY` | `? [1, 2]` | the key | `this key is a list. In Pathogen keys are strings.` (`a mapping`) |
| `MULTIPLE_ANCHORS` | `a: &x &y 1` | the second | `this value has two anchors. Give it one.` |
| `ALIAS_PROPS` | `b: &y *x` | the alias | `an alias can't have an anchor or a tag of its own.` |
| `TAG_RESOLVE_FAILED`, a tag Pathogen doesn't read (a warning in the library, a mistake for us) | `!Ref thing`, `!!binary …` | the tag | `the tag !Ref isn't one Pathogen reads. Remove it, or use !!str, !!int, !!float, !!bool, !!null, !!seq or !!map.` |
| `TAG_RESOLVE_FAILED`, one of the seven that can't read its value | `!!float 3`, `!!int abc` | the tag | `!!int can't read abc as a whole number.` (`!!float`: `as a number`; `!!bool`: `as true or false`; `!!null`: `as null`) |
| `RESOURCE_EXHAUSTION` | lists inside lists, thousands deep | where the reader stopped | `this is nested more than 100 deep. Flatten the data, or split it into files.` (the depth check's own message, so every tool says the same, wherever the library's own limit falls) |
| Any other | | where the library places it | `YAML can't read this: ` and the library's sentence. The same in every tool, since every tool uses the same library |

## Our own checks

| Mistake | Placed at | Our message |
|---|---|---|
| A second document | its first line | `a second document starts here. An import reads one: split the file in two.` |
| An alias with no anchor before it | the alias | `*defaults names no anchor above this line. Set &defaults on a value before it.` With an anchor of a near name above it: `*defualts names no anchor above this line. Did you mean *defaults?` |
| An alias inside the value it names | the alias | `*defaults is inside the value &defaults names, so it would never end. Write out the values it needs instead.` |
| Aliases that add more than 1,000,000 values | the whole file | `its aliases add more than 1,000,000 values. Write the repeated values out, or split the file.` |
| A number too large to hold, such as `1e400` (the library reads it as infinity) | the number | `the number 1e400 is too large. For infinity, write .inf.` |
| Nesting over 100 deep | the 101st | `this is nested more than 100 deep. Flatten the data, or split it into files.` |
| A `%YAML 1.1` line (note 134, answer 1) | the line | `%YAML 1.1 asks for YAML 1.1. Pathogen reads YAML 1.2: remove this line, and check the file's yes, no, on and off, numbers with a leading 0, and times such as 1:30.` |
| A `%YAML` line for any version but 1.1 and 1.2 | the line | `%YAML 1.3 isn't a version Pathogen reads. It reads YAML 1.2: remove this line.` (`%YAML 1.2` is fine) |

## Added while building (note 136, approved 2026-12-07)

| Mistake | Placed at | Our message |
|---|---|---|
| A `[` or `{` open when the file ends | the `[` | `the [ on this line isn't closed before the file ends. End the list with ].` (`{`: `the mapping`, `}`). With lines after it, the `BAD_INDENT` row above |
| `!!seq`, `!!map` or `!!str` that can't read its value | the tag | `!!seq can't read gears as a list.` `!!map can't read a list as a mapping.` `!!str can't read a list as text.` |
| An empty key written twice | the second | `an empty key is written twice in this mapping; the first is on line 1. Remove one of them.` |
| `<<` given something other than a mapping | the `<<` | `<< copies the keys of a mapping, and this is a number. Give it a mapping, an alias to one, or a list of them.` (`null`, `text`, `a list`) |
| `%YAML` written twice | the second | `%YAML is written twice; the first is on line 1. Remove one of them.` |
| A directive with no document after it | the line | `this line needs a document after it, started by ---.` |
| An alias as a key | the key | `this key is the alias *k. In Pathogen keys are strings: write the key itself.` |
| A tag that makes a key something other than a string, `!!int 1: a` | the key | `this key's tag makes it something other than a string. In Pathogen keys are strings: remove the tag.` |

## Not mistakes (written down so the build doesn't make them so)

These read without a word, as YAML says, and the docs name the ones that surprise:

| Written | Read as |
|---|---|
| `stroke: #1f2a44` | `stroke: null`: the colour is a comment (backlog: "A colour without quotes in a YAML file") |
| `colour: red#comment` | the string `"red#comment"`: a comment needs a space before `#` |
| `  -1` `  -2` under `sizes:` | the string `"-1 -2"`: a list item needs a space after its `-` |
| `items:` then `- a` at the same indent, then `b: 1` | `{ items: ["a"], b: 1 }`: valid YAML |
| An unknown directive, `%FOO bar` | ignored, as YAML says |
| A byte order mark, Windows line ends | read as any data file's |
