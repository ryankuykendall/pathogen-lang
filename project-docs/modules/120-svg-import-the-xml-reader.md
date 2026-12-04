# SVG import: the XML reader and selectors (step 2, first part)

2026-12-04. Step 2 is the reader: XML, the tree, what's dropped, selectors, `<use>`, and the paint cascade. This note covers the two parts that none of note 119's questions touch: reading the file's XML into a tree, and finding elements in it with a selector. `<use>`, `<switch>`, paint and lengths come next, after your answers.

## Before and after

| | Before | Now |
|---|---|---|
| Reading an SVG file's XML | Nothing in Pathogen could | `src/svg-file/xml.ts`: our own reader, no DOM, no dependency |
| A broken file | — | One error, with the line and column, in the docs' form: `art/plate.svg line 4, col 3: </g> closes a <path> that's still open.` |
| A hostile file | — | Refused or read in a time that grows with its length; never a hang, never a crash |
| Finding elements | — | `src/svg-file/selectors.ts`: the selectors the docs name; anything else is an error that names the part |
| The real files | Path data found by matching text | 13 of the 15 fixtures read into a tree, the same tree a second XML reader gives. The other 2 declare entities and are refused, as the docs say today (note 119, question 3) |

Still nothing a program can reach.

## What the reader does

One pass over the text with a list of open elements; no function calls itself, so no file can nest it into a crash.

**Kept:** SVG's elements, each with its name, its attributes as written and in order, its children, its parent, the text directly inside it (a `<style>`'s rules), and its line and column. An index of elements by `id`.

**Dropped as the file is read,** so nothing later can hand them on:

| In the file | What happens |
|---|---|
| `<script>`, `<foreignObject>`, in any capitals | Dropped with everything inside |
| Animation: `<animate>`, `<set>`, `<animateMotion>`, `<animateTransform>`, `<animateColor>`, `<discard>` | Dropped with everything inside |
| An element that isn't SVG's: `<sodipodi:namedview>`, `<rdf:RDF>`, an HTML `<div>` | Dropped with everything inside |
| An attribute whose name starts with `on` (`onload`, `ONCLICK`) | Dropped |
| `href`, under any prefix and in any capitals, that doesn't point inside the file | Dropped; `href="#fade"` is kept |
| `xmlns` and `xmlns:…` | Read for what they mean, then dropped |

**Refused:** a file that isn't well-formed XML; one whose first element isn't `<svg>`; one that declares entities in its DOCTYPE; elements nested more than 100 deep; a control character XML doesn't allow.

## Decisions made in the reader

Each is small, and each is a place where the docs were silent. Say if any is wrong.

1. **Which elements are SVG's.** One in SVG's namespace, by a default `xmlns` or by a prefix (`<svg:path>`). And one with no prefix in a file that declares no default namespace at all: a hand-written `<svg><path …/></svg>` reads. A browser wouldn't draw that file on its own, but it's plainly SVG, and refusing it would only make people add a line.
2. **An `<a>` stays, as a group,** and loses its link. It draws what's inside it, as a `<g>` does.
3. **Two elements with the same `id`:** the first is the one `#id` finds, as in a browser.
4. **`&nbsp;` and other names XML doesn't have are refused.** A browser refuses them in an SVG file too. The message says what XML has.
5. **Text inside a dropped element is still checked.** A file is well formed or it isn't; a mistake inside a `<foreignObject>` is still a mistake.
6. **A line break or a tab inside an attribute's value reads as a space,** which is XML's rule. Illustrator breaks long path data across lines.
7. **`getAttribute("xmlns")` will read `null`.** Namespace declarations aren't the drawing's data.
8. **Animation elements are dropped as the file is read,** so `querySelector("animate")` finds nothing. The docs say animation "isn't read"; this makes that literal. The reason is safety: `<set attributeName="href" to="javascript:…">` holds a link in an attribute that the check on `href` never looks at.
9. **A prefix nobody declared** (`inkscape:label` in a file that has lost its `xmlns:inkscape` line): the attribute is kept as written, and an element with such a prefix is dropped as another tool's. XML calls this a mistake and a browser refuses the file. Reading it does no harm, and such files turn up after a clean-up tool has been at them.

## The security review, and a second reader

`reviews/svg-import-xml-reader-code-review.md`. The reviewer was asked to break the reader, and did. I confirmed each finding by running it before fixing it.

- **A hang.** A file of about 1 MB took 62.5 seconds: a root that declares 20,000 namespace prefixes, with 50,000 children that each declare one more, made the reader copy every prefix for every child. It now reads in 53 ms.
- **A link out of the file kept as one inside it:** `href` with a no-break space before the `#`. My check trimmed the space; a browser counts it as part of the address.
- **Eleven smaller ones,** all fixed but one: `<SCRIPT>` in capitals, animation's attributes, white space that was JavaScript's and not XML's, control characters, a byte order mark's column, `\r` line endings, and details of entities, text and the DOCTYPE.

**The test now has a second opinion.** The reviewer pointed out that a test which only asks "was it read or refused?" can't tell a right tree from a wrong one. So jsdom's XML reader, which the project already uses for tests, reads the same text; the same things are dropped from its tree by rules written out again in the test; and the two trees are compared.

- All 13 readable fixtures give the same tree, name for name and value for value.
- So does every one of the 2,250 damaged copies that both readers accept.
- Where only one reader accepts a copy, the test names the reasons allowed: the three places the reader is deliberately easier than XML (decisions 1 and 9, and it doesn't read the `<?xml … ?>` line), and the one place it's stricter (entities in a DOCTYPE).
- **On its first run it found one more:** a `]]>` in text with no `<![CDATA[` before it, which XML doesn't allow. Now refused.

## The hostile-file gate

From note 118. All in `tests/svg-file-xml.test.ts`, each with a time limit:

| File | What happens | Time (`verify/svg-import/measure-hostile.ts`, best of five) |
|---|---|---|
| Nesting 10,000 deep | Refused at 101 | 0.2 ms |
| A DOCTYPE with nested entities (the "billion laughs") | Refused at the DOCTYPE; nothing is expanded | under 0.1 ms |
| A 5 MB attribute | Read | 13 ms |
| A 5 MB attribute that never closes | Refused | 0.1 ms |
| 200,000 elements side by side | Read | 195 ms |
| 100,000 attributes on one element | Read; a repeated name is still found | 55 ms |
| 20,000 namespace prefixes, and 50,000 elements that each declare one more | Read | 53 ms |
| 5 MB of `&amp;` | Read | 111 ms |
| 5 MB of `<`; of text; of comments; of empty lines | Refused; read; read; read | under 0.1 ms; 11 ms; 25 ms; 18 ms |
| 500 elements deep inside a `<foreignObject>` | Refused: dropped elements count too | 0.1 ms |
| 2,250 damaged copies of the real files (cut, spliced, with stray `<`, `"`, `&`, `<!--`, `]]>` and NUL put in) | 314 read, 1,936 refused; nothing else is ever thrown | 0.3 s in all |

Still to come in this gate, with the parts that own them: a `<use>` that points at itself, and a `<style>` of 100,000 rules. A 5 MB `d` goes through step 1's path reader in 266 ms, as 454,001 commands.

## Time and memory on 5 MB

`verify/svg-import/measure-xml.ts`, on this machine, best of five:

| A 5 MB file of | Elements | Time | The tree holds |
|---|---|---|---|
| an Inkscape drawing, repeated | 15,632 | 57 ms | 6 MB, 1.2 times the file |
| a Figma drawing, repeated | 35,314 | 87 ms | 6 MB, 1.1 times |
| elements with 9 attributes each | 51,548 | 172 ms | 17 MB, 3.4 times |
| the smallest elements there can be (`<path d="M0 0L1 1"/>`) | 250,001 | 236 ms | 32 MB, 6.5 times |

- **The tree keeps the file's text alive,** because every value is a piece of it, not a copy. That's the 1 in "1.2 times".
- **The last row is the worst a file can do:** an element for every 20 characters. My first version held 66 MB there. Two changes halved it: an element's attributes are a flat list cut to size, where a Map costs about 200 bytes an element, and elements with no children share one empty list.
- **These times are the worker's.** Note 118's gates for the page (no long task over 100 ms while typing, or opening the SVG view) hold by decisions 5 and 6 there: the page never reads the file, and the worker reads it once per content.

## Selectors

`src/svg-file/selectors.ts`, with `tests/svg-file-selectors.test.ts`. It reads what the docs' table lists, and matches it against the tree:

- **Read:** a name, `#id`, `.class`, `[attribute]`, `[attribute="value"]`, a space, `>`, parts joined (`rect.hole`), and commas.
- **Anything else is an error that names the part,** as the docs promise: `:first-child isn't supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.` The same for `:hover`, `:nth-child(2)`, `+`, `~`, `*`, and `[a^="b"]`. The error also carries where the part sits in the selector, for the editor's underline.
- **Results are in the file's order,** and inside an element they never include the element itself.

**Five things to know:**

1. **A file can't make matching slow.** A file's own `<style>` rules will be read with these selectors (note 118, decision 6), so a selector can come from a hostile file. My first matcher tried each ancestor in turn and backed up when the rest failed; `g g g g g g g g g g x` over a hundred nested groups would have taken longer than anyone would wait. It's rewritten to fill one row per part of the selector, which costs parts times ancestors. A test holds it to that.
2. **Checked against a browser's own answer.** On each real file, 30 or so selectors give the same elements as jsdom's `querySelectorAll`. jsdom differs from Chrome in two ways, which I checked in Chrome itself: it doesn't always return a list's results in the file's order, and asked on a group for `g > path` it leaves out the group's own paths. The reader does what Chrome does in both.
3. **A correction to the docs.** The docs say of `[inkscape:label="Cuts"]`: "A browser needs `inkscape\:label` there". That's true of SVG inside a web page. In an SVG file opened on its own, Chrome finds nothing with either spelling, because it knows the attribute as `label` in Inkscape's namespace. Pathogen's rule stays as documented: the name as the file writes it. The sentence needs four more words; it's item 6 on the docs' list below.
4. **A selector can be 4,096 characters long at most.** One a person writes is a few dozen. The limit is for a selector that comes from a hostile file.
5. **CSS's backslash is read as CSS reads it.** `#Frame\ 1` finds the id `Frame 1`, which is how Figma names a frame; `#\31 23` finds the id `123`; and `[id="say \"hi\""]` holds its quotes. The code review (`reviews/svg-import-selectors-code-review.md`) found my first version read the second of these as something else. All ten of its findings are tests now.

## New wordings, for your approval

The docs give three of the reader's messages (a close that doesn't match, a file that isn't SVG, entities in the DOCTYPE) and the one for nesting. The reader has these as well. Each follows `art/plate.svg line L, col C:`.

**Tags that don't match up**

- `the file ends with <g> (line 2) still open.`
- `</g> has nothing to close: no element is open here.`
- `a second element, <g>, after the closing </svg>. An SVG file has one <svg>.`
- `there is text after the closing </svg>.`
- `there is text before the first element. An SVG file starts with <svg, after an optional <?xml … ?> line.`
- `art/plate.svg isn't an SVG file: it has no elements.`

**Inside a tag**

- `in <path>, the value of d isn't in quotes. Write d="…".`
- `in <path>, the attribute d has no value. Write d="…".`
- `in <path>, the attribute d needs a space before it.`
- `<path> has the attribute d twice.`
- `in <path>, the value of d holds a <. Inside a value, write &lt;.`
- `in <path>, the value of d that starts here is never closed with ".`
- `the tag <path> that starts here is never finished with >.`
- `in <path>, a / that isn't followed by >.`
- `in <path>, "=" where an attribute's name or > should be.` For a character that can't be seen: `in <g>, the character U+00A0 where an attribute's name or > should be.`
- `a < that doesn't start a tag. For the character itself, write &lt;.`
- `a closing tag that starts here is never finished with >.`

**Things that never close, or are in the wrong place**

- `the comment that starts here is never closed with -->.`
- `the <![CDATA[ that starts here is never closed with ]]>.`
- `the <? that starts here is never closed with ?>.`
- `the DOCTYPE that starts here is never closed.`
- `a DOCTYPE comes before the first element, not here.`
- `a second DOCTYPE. A file has one.`
- `a ]]> with no <![CDATA[ before it. For the characters themselves, write ]]&gt;.`

**Characters**

- `&nbsp; isn't an entity XML has. It has &lt; &gt; &amp; &quot; and &apos;; for any other character, write the character itself.`
- `an & that doesn't start an entity. For the character itself, write &amp;.`
- `&#0; isn't a character.`
- `a character XML doesn't allow (U+0000).`

**Selectors.** Each follows `querySelector("…"): `.

- `the selector is empty. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.`
- `a comma needs a selector on each side of it.`
- `> needs a selector before it, as in g > path.` and `> needs a selector after it, as in g > path.`
- `# needs a name after it, as in #outline.` and `. needs a name after it, as in .hole.`
- `#a#b asks for two ids, and an element has one.`
- `[ needs an attribute's name after it, as in [data-name="Cuts"].`
- `[data-name is never closed with ].`
- `[data-name= needs a value after it, as in [data-name="Cuts"].`
- `a \ needs a character after it, as in #a\.b.`
- `a selector can be 4,096 characters long at most, and this one is 4,100.`

Most people will never see the XML ones: Inkscape, Illustrator and Figma write well-formed files. They're for a file edited by hand or cut short in a download, and the docs' Errors table needs only its one example row.

## The docs' changes waiting on you

Nothing in `docs/` has changed. With your answers to note 119, these go in together, with a content review:

1. Lengths with units (note 119, question 1).
2. A root with no `viewBox` and a size in units (question 2).
3. Entities (question 3).
4. `<switch>` (question 4).
5. `<marker>` (question 5).
6. "A browser needs `inkscape\:label` there" becomes "In a web page, a browser needs…".
7. "What isn't read": animation's row says its elements aren't found by a selector (decision 8 above).
8. `<rect>`'s row: "four lines, closed" becomes "three lines and the close" (note 119).

## Next

With your answers to note 119's six questions: the docs' changes and their content review, then the rest of step 2 (`<use>` and `<switch>`, the paint cascade, lengths with units).
