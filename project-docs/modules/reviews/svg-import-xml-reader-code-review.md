# SVG import, step 2 (the XML reader): code review

2026-12-04. The code-reviewer agent, read-only, on `src/svg-file/xml.ts` and `tests/svg-file-xml.test.ts`, asked to break the reader. It had no tool to write probes with, so its findings came from reading. I ran every one (`verify/svg-import/probe-review-xml.ts`) before acting on it: all were real.

## Findings

| # | Finding | Confirmed by running | Done |
|---|---|---|---|
| 1 | **A hang.** An element that declares a namespace copied every prefix in force. A root with 20,000 prefixes and 50,000 children that each declare one more copies a thousand million entries. The file is about 1 MB | 62.5 seconds | **Fixed.** Each open element keeps only what it declares; a prefix is looked up by walking up the open elements, at most 100. The same file: 75 ms. A test with a time limit |
| 2 | **A link out of the file kept as one inside it.** `href=" #a"` with a no-break space before the `#`: the check trimmed the space, as JavaScript's `trimStart` does, but to a browser it's part of the address, so the link points out of the file | Kept, with the space | **Fixed.** Only what a browser strips from the front of an address is skipped: spaces and control characters. And the check now covers `href` under any prefix and in any capitals (`HREF`, `x:href`) |
| 3 | `<SCRIPT>` and `<ForeignObject>` were kept: XML tells them from `<script>`, and they aren't scripts to an SVG reader. But written into a web page they would be | Kept | **Fixed:** dropped by name whatever the capitals |
| 4 | Animation elements were kept with their attributes: `<set attributeName="href" to="javascript:…">` holds a link the check on `href` never sees | Kept | **Fixed:** `<animate>`, `<set>`, `<animateMotion>`, `<animateTransform>`, `<animateColor>` and `<discard>` are dropped as the file is read. The docs already say animation isn't read (note 120, decision 8) |
| 5 | `xmlns:="…"` set the default namespace; `<a:b:script>` was kept as an element named `b:script` | Both | **Fixed:** the first declares nothing; a name with two colons isn't SVG's, and is dropped |
| 6 | White space was JavaScript's, not XML's: a no-break space between two attributes was accepted. Control characters (a NUL) were accepted in text and values | Both | **Fixed:** XML's four white-space characters only; a control character XML doesn't allow is refused, with its place |
| 7 | An element on line 1 after a byte order mark was at column 2. A file with `\r` alone for its line endings was all line 1 | Both | **Fixed,** with tests |
| 8 | `&#x0000041;` was refused: valid, with zeros in front | Refused | **Fixed** |
| 9 | `&#10;` inside a value became a space. XML keeps a line break written as a number, and turns one written as itself into a space | Became a space | **Fixed:** the spaces first, then the entities |
| 10 | Text: `a<!-- -->  <!-- -->b` read as `ab`; CDATA kept `\r\n` | `ab` | **Fixed:** space after text has begun is part of it; `\r\n` is one line break in CDATA too |
| 11 | DOCTYPE: a quote inside a `<? … ?>` instruction in it was read as the start of a quoted string, which could run past a real `<!ENTITY` or make a good file look unclosed. `<!DOCTYPEfoo` was accepted | Refused as "never closed" | **Fixed:** instructions are skipped whole; a DOCTYPE needs a space after the word. The reviewer noted that neither mattered for safety, since an entity the file declares is never read anyway |
| 12 | Memory: a list of every line's start, built for every file. A 50 MB file of empty lines made one of 400 MB | By reading | **Fixed:** no list. The text is walked once, a stretch at a time, counting lines as places are asked for |
| 13 | Two attributes that are the same by namespace but written with different prefixes (`xlink:href` and `x:href`) both pass. A browser refuses the file | By reading | **Kept.** Both are read as written, and both go through the same check on links |

## What the reviewer found sound

- Nothing calls itself, so no file can nest it into a crash; the depth limit counts dropped and self-closing elements.
- An entity can't throw anything but the reader's error, for `&#x;`, `&#;`, surrogates, numbers past the last character, `&constructor;` or `&__proto__;`. A decoded `<` or `&` is never read again.
- A search for an end that fails stops the reader; nothing searches from the same place twice.
- A dropped element's children are dropped even when one of them switches the default namespace back to SVG's.
- Content after a self-closed root, a second root, an unclosed root, a late or second DOCTYPE, and text outside the root are all refused.

## Its gaps in the tests, and what was added

| Gap | Added |
|---|---|
| No test for findings 1 to 12 | One or more for each |
| The damaged-copy test only asked "read or refused?", so a wrong tree would pass | **A second reader.** jsdom's XML reader reads the same text; the same things are dropped from its tree by rules written out again in the test; the two trees are compared. All 13 readable fixtures agree name for name and value for value, and so does each of the 2,250 damaged copies that both read. Where only one reads a copy, the test says which reasons are allowed |
| The entity test passed through the DOCTYPE check, not the check on the reference | A test with no DOCTYPE: `&lol9;` is refused where it's used |
| Time limits of 100 and 200 ms could fail on a slow machine | Loosened to 1 s |

## What the second reader found

Run as a test, the comparison with jsdom found one more thing on its first run: a `]]>` in text with no `<![CDATA[` before it, which XML doesn't allow and the reader had accepted. **Fixed:** refused, with its place.

It also showed the three places the reader is easier than XML asks. Each is deliberate and harmless, and the test names them:

- It doesn't read the `<?xml … ?>` line, so a mistake inside it isn't one.
- A prefix nobody declared (`inkscape:label` in a file that lost its `xmlns:inkscape`): the attribute is kept as written, and an element with such a prefix is dropped.
- A file with no `xmlns` at all reads as SVG (note 120, decision 1).
