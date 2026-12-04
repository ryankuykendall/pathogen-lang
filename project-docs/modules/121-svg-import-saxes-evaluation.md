# SVG import: our XML reader, or the `saxes` library?

2026-12-04. You asked whether we're really writing our own XML parser, and whether existing libraries were considered. They weren't: "no dependency" was my addition to the build plan (note 118, decision 3), made without a comparison. You chose to have `saxes` evaluated properly first. This is that evaluation. Nothing is changed by it; the choice is yours.

## Before and after

| | Before this note | Now |
|---|---|---|
| Why our own reader | Asserted in the plan | Measured against the strongest library, on six counts |
| `saxes` as a route | Not tried | Built: the same reader on top of it, 176 lines, in `verify/svg-import/saxes-eval/` |

## Why `saxes`, and why not `DOMParser`

- **`DOMParser`** is ruled out by where the code runs: the playground compiles in a Web Worker, and workers have no `DOMParser`; Node has none either (decision log, `02-decision-log-v1.md:270`).
- **`saxes`** is the one library that fits: strict XML with namespaces, pure JavaScript, runs in a worker and in Node. It's what jsdom reads XML with. Version 6.0.0, licence ISC, one dependency (`xmlchars`), last released May 2022. It's already in the project, because the tests use jsdom.
- **The others** I ruled out without building: `@xmldom/xmldom` is a whole DOM and has been lenient about malformed input; `fast-xml-parser` gives plain objects, not an ordered tree with namespaces; `htmlparser2` and `sax` don't refuse a broken file, which the docs promise.

## What I built to compare

`read-with-saxes.ts`: `saxes` does the XML, and our code on top does what's ours either way: the tree, what's dropped as the file is read, the depth limit, the DOCTYPE's entities, the id index. `evaluate.ts` runs both readers over the same input.

## The six counts

### 1. Do they read the same thing?

The 15 real files and 4,500 damaged copies of them (the same damage as the tests'):

| | Count |
|---|---|
| Both read it, and give the same tree: names, attributes, values, text | 667 |
| Both read it, and give different trees | **0** |
| Both refuse it | 3,830 |
| Only `saxes` refuses it | 18 |
| Only ours refuses it | 0 |

The 18 are the places our reader is easier than XML asks, all known (note 120): a prefix nobody declared (10), a mistake inside the `<?xml … ?>` line (6), a name with two colons (2). One more turned up in the messages below: `--` inside a comment.

**So on what a file means, there is nothing to choose.** This is the same result the tests already hold our reader to, since jsdom reads with `saxes`.

### 2. Hostile files

Neither hangs or crashes on any of the 18 cases. The larger ones, in milliseconds, best of three:

| File | Ours | `saxes` |
|---|---|---|
| Nesting 10,000 deep | 0.2 | 0.2 |
| Entities that grow as they're expanded | under 0.1 | 0.1 |
| A 5 MB attribute | 11 | 139 |
| A 5 MB attribute, never closed | 0.1 | 138 |
| 200,000 elements | 181 | 310 |
| 100,000 attributes on one element | 46 | 99 |
| 20,000 prefixes, 50,000 children that each declare one more | 55 | 113 |
| 5 MB of `&amp;` | 103 | 344 |
| 5 MB of text | 11 | 138 |
| 5 MB of comments | 24 | 310 |
| 5 MB of empty lines | 17 | 341 |
| A 5 MB comment, never closed | 0.1 | 132 |
| A name of 5 MB | 18 | 141 |
| A 5 MB DOCTYPE | 65 | 223 |

**`saxes` never had the hang our reader had on day one** (the 62-second file): it reads that file in 113 ms. That is the library's real advantage, and it's a class of mistake, not one mistake: code that has been run on hostile input for years.

### 3. Speed and memory on 5 MB

| A 5 MB file of | Ours | `saxes` |
|---|---|---|
| an Inkscape drawing, repeated | 51 ms | 213 ms |
| a Figma drawing, repeated | 83 ms | 250 ms |
| elements with 9 attributes | 164 ms | 403 ms |
| the smallest elements | 225 ms | 430 ms |

Memory held is close, since the tree is ours either way: `saxes` holds 5% to 14% more. `saxes` is 2 to 4 times slower, because it reads character by character where ours jumps to the next `<` or quote. Both are fast enough: this runs once per file, in the worker.

### 4. Size

Each reader bundled alone and minified:

| | Minified | Gzipped | Lines of ours |
|---|---|---|---|
| Ours | 8.1 KB | 3.7 KB | 593 |
| On `saxes` | 31.0 KB | 9.2 KB | 176, on top of the library |

So `saxes` adds 23 KB (5.6 KB gzipped) to the playground's bundle, the worker's and the VS Code extension's, and takes 417 lines off what we maintain.

### 5. Messages

This is where they differ most. The same mistakes, with the place each names as line:column:

| The mistake | Ours | `saxes` |
|---|---|---|
| `</g>` where a `<path>` is open | 4:3 `</g> closes a <path> that's still open.` | 4:7 `unexpected close tag.` |
| A value with no closing quote | 1:49 `in <path>, the value of d that starts here is never closed with ".` | 1:54 `unclosed tag: svg` |
| A comment never closed | 1:41 `the comment that starts here is never closed with -->.` | 1:56 `unclosed tag: svg` |
| `AT&T` in text | 1:50 `an & that doesn't start an entity. For the character itself, write &amp;.` | 1:66 `unclosed tag: title` |
| `&nbsp;` | 1:49 `&nbsp; isn't an entity XML has. It has &lt; &gt; &amp; &quot; and &apos;…` | 1:55 `undefined entity.` |
| A value with no quotes | 1:49 `in <path>, the value of d isn't in quotes. Write d="…".` | 1:50 `unquoted attribute value.` |
| A `<` inside a value | 1:56 `in <path>, the value of d holds a <. Inside a value, write &lt;.` | 1:57 `disallowed character.` |
| The same attribute twice | 1:54 `<path> has the attribute d twice.` | 1:62 `duplicate attribute: d.` |
| Text after `</svg>` | 2:1 `there is text after the closing </svg>.` | 2:5 `text data outside of root node.` |

- **`saxes` says what rule was broken; ours says what to do.** Its messages are a parser's own terms, and it doesn't name the element or the attribute.
- **`saxes` points to where it noticed, ours to where the mistake starts.** Three of the rows above are the worst case: something never closed is reported at the end of the file as `unclosed tag: svg`, which is true and no help.
- **The docs' example can't be produced from `saxes`.** `</g> closes a <path> that's still open` needs both names; `saxes` gives neither in its error. We'd know the open element from our own list, but not the closing tag's name, without reaching into the library's insides.
- **An element's line and column** (which the docs' other messages use: `<use> at art/plate.svg line 12`) need extra work with `saxes`. It reports where it is, not where a tag began; simple arithmetic gets 502 of 667 files' elements all right and is wrong where a tag breaks across lines after its name, as Inkscape writes them.

Each of these can be worked around: a table from its messages to ours, and our own count of lines beside its. That's code we'd write and keep in step with the library.

### 6. Who maintains it

- **Ours:** we do. 593 lines; a code review that was asked to break it; 107 tests; the comparison with jsdom's tree on every fixture and 2,250 damaged copies.
- **`saxes`:** one maintainer, no release since May 2022. It's stable, not abandoned: jsdom depends on it. A bug in it would be ours to work around.

## What I'd do, and why

**Keep ours.** Measured, the case is this:

- **For `saxes`:** it had none of our first-day mistakes in reading XML, and it would take 417 lines off our hands.
- **For ours:** the messages, which are the part a person meets. And the mistake that mattered most for safety (a link out of the file kept as one inside it) was in the layer we write either way: `saxes` wouldn't have caught it.
- **What narrows the gap:** our reader is already tested against `saxes`'s answer, tree for tree. We get the library as a referee without shipping it.

It's a judgement, and the other answer is defensible: if you'd rather not own a parser, `saxes` is a sound base, and the cost is plainer messages or a table to translate them.

**Whichever you choose, one thing from this is worth taking:** `saxes` refuses `--` inside a comment, which XML forbids and ours accepts. It's harmless, and a one-line check; I'd add it to ours so the list of places we're easier than XML doesn't grow.

## The choices

1. **Keep our reader,** and add the `--` check. *Recommended.* Nothing else changes.
2. **Keep our reader, and make it as strict as `saxes`** on all four points (an undeclared prefix, the `<?xml … ?>` line, a name with two colons, `--` in a comment). Then the two readers refuse exactly the same files. The cost: an Inkscape file that has lost its `xmlns:inkscape` line stops reading, with a message that says how to fix it. A browser refuses that file too.
3. **Switch to `saxes`.** About half a day: the adapter is written; what's left is the table from its messages to ours, our own line counting beside it, moving the tests over, and rewording the docs' Errors row for a close that doesn't match. 23 KB more in each bundle.

## Answered 2026-12-04

"Let's go with 1": keep our reader, and add the `--` check. Done in note 122's commit: `a -- inside a comment. XML keeps -- for the end of one: -->.`

## Where this is

- `project-docs/modules/verify/svg-import/saxes-eval/read-with-saxes.ts`: the reader on `saxes`.
- `project-docs/modules/verify/svg-import/saxes-eval/evaluate.ts`: the comparison. `node --expose-gc --import tsx project-docs/modules/verify/svg-import/saxes-eval/evaluate.ts` runs all of it, or name a section: `agree`, `hostile`, `speed`, `messages`, `size`.
