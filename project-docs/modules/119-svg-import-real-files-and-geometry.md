# SVG import: the real files (step 0) and the geometry (step 1)

2026-12-04. After your answers on note 118: the docs approved, public files, the plan fine, and nothing pushed until the feature is whole. This note records what the real files showed, what step 1 built, and five questions the files raise about the docs.

## Before and after

| | Note 116 | Now |
|---|---|---|
| What the tools write | "From what I know of the tools, not measured" | Measured on 27 files; 15 kept as fixtures |
| Path data from a file | The evaluator's lenient reader | A strict reader; it read all 1,014 paths in the 27 files and refused none |
| A shape under a `matrix(…)` or a skew | Couldn't be done | Done, arcs kept as arcs, to 1e-6 |
| A length in `pt` or `mm` | An error | Still an error in the docs; the files say that's wrong (question 1) |

## Step 0: the files

**Where from.** Wikimedia Commons sorts SVG files by the tool that made them. I listed three categories through its API, kept only files under 300 KB whose licence Commons records as CC0, and downloaded 8 made with Inkscape, 11 with Illustrator and 8 with Figma. Fifteen are kept, byte for byte, in `tests/fixtures/svg-import/`, with each file's Commons page and licence in `SOURCES.md` there.

**Two limits of this set:**

- **No picture from the tool.** A browser's rendering will stand in, at step 3's gate.
- **Figma leaves no mark in a file.** That these eight came from Figma is the uploader's word on Commons. They do look alike, and unlike the other two tools' files.

**What each tool writes** (counts over all 27 files):

| | Inkscape (8 files, all 1.3.2) | Illustrator (11 files, versions 14 to 30) | Figma (8 files) |
|---|---|---|---|
| Paint | `style="…"` on nearly every shape (273 fills); attributes are rare (7) | Attributes (109 fills) in older versions; a `<style>` block with class rules in newer ones | Attributes only (834 fills) |
| `<style>` rules | none | 21, every one a single class: `.st0 { … }` | none |
| Transforms | `matrix(…)` 60 times, `translate` 20, `scale` 15, `rotate` 9; on paths more than on groups | `matrix(…)` on text, `translate` on groups | `rotate(a cx cy)` 101 times, on circles and rects |
| Size and `viewBox` | **6 of 8 have no `viewBox`**; one has its width in `pt` | A `viewBox` always; width as `191px`, or none | Always both, plain numbers |
| Lengths with units | **`stroke-width` in `pt` 44 times** | `x="0px"` on the root | none |
| Layers and names | `inkscape:groupmode="layer"`, `inkscape:label` | `id` (and `data-name` in one) | `id` on masks and clips only |
| Extras | `<marker>` 56 (arrowheads), `<symbol>` 12, `<clipPath>` 13, `<metadata>`, `<sodipodi:namedview>` | `<switch>` 11, a DOCTYPE in 4, **entities declared in 2** | `<mask>` 30, `<filter>` 6, `<clipPath>` 4; `&#x2028;` in text |
| Numbers in path data | `1e-5` forms; arcs | packed forms (`c-3.318,3.319-6.637`) | plain, many digits |

**Corrections to note 116:**

- Inkscape keeps paint in `style="…"`, as note 116 said. Illustrator does both, by version: attributes up to about version 16, class rules after.
- Figma writes `rotate(a cx cy)` on shapes far more than I'd said; it's the commonest transform in its files.
- A file often carries two tools' marks. One Illustrator 19 file here was saved again by Inkscape 1.4.2.
- None of the 27 has a `<use>`, a nested `<svg>`, a `var(…)`, `currentColor`, `!important`, a BOM or a `<script>`.

## What the files say the docs have wrong

Each is a question below. Nothing in `docs/` has been changed.

1. **Lengths in `pt`, `mm`, `in`, `cm` and `pc`.** The docs make any unit but `px` an error, in geometry and in `el.styles`. But `stroke-width:0.75pt` is ordinary Inkscape output, so `el.styles` would fail on real files. These units have fixed sizes in SVG: 1pt is 4/3 of the file's units, 1in is 96, 1mm is 96/25.4. A browser converts them, and the result is exact.
2. **A file with no `viewBox` and a width in `pt`.** The docs say such a file "takes one from its `width` and `height`". With a width of `531.02185pt` that needs the same conversion.
3. **Entities in Illustrator's DOCTYPE.** Illustrator up to about version 16 writes `<!ENTITY ns_flows "http://ns.adobe.com/Flows/1.0/">` and the like, and uses them only as short names for namespace addresses. The docs refuse any file that declares entities. The danger with entities is one that refers to others, growing without end, or one that reads a file from disk. An entity whose value is plain text can do neither.
4. **`<switch>`.** The docs don't mention it. Illustrator wraps a drawing in one, and Commons uses it for translations (`systemLanguage="fr"`). A browser draws the first child whose conditions hold.
5. **`<marker>`.** Inkscape's arrowheads. The docs' list of places whose shapes aren't drawn (`<defs>`, `<clipPath>`, `<mask>`, `<pattern>`, `<symbol>`) leaves it out, and "What isn't read" doesn't say that arrowheads aren't drawn.

## Step 1: the geometry

All in `src/`, with `tests/svg-file-geometry.test.ts` (167 tests). Nothing a program can reach yet.

| File | What |
|---|---|
| `src/svg-file/path-data.ts` | The strict reader. SVG's grammar as written: packed numbers, one-character arc flags, lines after a move's first pair. It stops at the first thing outside the grammar and says where. Out come a PathBlock's commands: lowercase, relative, `S` and `T` written in full |
| `src/evaluator/path-transforms.ts` | `matrixCommands`: a matrix applied to commands. Lines and curves point by point; an arc stays an arc, with new radii and turn worked out from the matrix, and its sweep flipped when the matrix mirrors |
| `src/svg-file/matrix.ts` | The matrix itself: multiply, translate, scale, rotate, the two skews, and how much a stroke grows |
| `src/svg-file/shapes.ts` | `<rect>`, `<circle>`, `<ellipse>`, `<line>`, `<polyline>` and `<polygon>` as commands, each starting where SVG says and running the same way round |
| `src/svg-file/place.ts` | Where a shape lands. A transformed shape still starts with its move from the file's (0, 0), which is what makes `drawTo(0, 0)` draw it where the file has it. And several shapes joined into one run, for a group's `toPathBlock()` |
| `src/evaluator/path-data.ts` | `parsePathDataExpanded` split in two so the strict reader shares its second half. The export passes use it unchanged |

**The gates this step owns:**

- **Arcs under a matrix:** 8 arcs under 13 matrices (translate, turns, even and uneven scale, mirrors, both skews, `matrix(…)`, products). Each of the 104 is checked two ways: it agrees with points sampled from the original to 1e-6, and every moved point of the original lies on the ellipse the new command names.
- **Against a browser** (`verify/svg-import/step1-arcs-in-a-browser.md` and `.png`): 12 shapes under the same 13 matrices, 156 cases. Chrome draws each shape twice, once with `transform="matrix(…)"` and once from our transformed commands with no transform, and the two are measured against each other command by command. None is over its limit; the largest gap is 0.09 on a drawing about 250 across, which is Chrome's own error in drawing arcs. In the picture, the first is thick red and the second thin black, and every black line runs down the middle of a red one.
- **Real files:** every `d` and `points` in the 15 fixtures reads.
- **The export passes:** the full suite passed with the split in place.

**Three things found on the way:**

- **Half-circles.** An arc that is exactly half an ellipse is fragile: rounding in the last digit of a radius moves its centre by about 1e-6. `matrixCommands` writes such an arc's radii a hair short, so every reader grows them back to exactly half, which is SVG's own rule.
- **The same weakness is in Pathogen today.** `arcEndpointToCenter` (`src/evaluator/sampling.ts:339`) has it for any half-circle, imported or not. It's about 1e-6, and I've left it alone: fixing it changes existing output in the sixth decimal. It's in the backlog.
- **A plain `<rect>` is three lines and the close,** where the docs say "four lines, closed". The close is the fourth side, so the shape is the same; a fourth line of its own would leave a line of no length at the corner, which `offset` and the fillets handle badly.

**The code review** (`reviews/svg-import-step1-code-review.md`) found no bugs. It probed the reader with packed and hostile input, and the arc maths with 3,000 random matrices. Its one design point is now `place.ts`: a matrix moves a shape's first move with everything else, so a translated shape would have landed where it began. Of six smaller findings, four were taken and two kept, each with its reason.

**New wordings, for your approval.** The docs give one path-data message (`L needs 2 numbers.`). The reader has eight more endings, each after `…stops making sense at character N ("…"):`

| The mistake | The ending |
|---|---|
| Doesn't start with a move | `path data starts with M or m.` |
| Numbers left over | `L takes its numbers 2 at a time, and 1 is left over.` |
| A number after `Z` | `Z takes no numbers.` |
| A character that isn't path data | `"X" isn't part of path data.` |
| A sign or a dot alone | `"-" isn't a number.` |
| A comma with nothing after it | `a comma needs a number after it.` |
| An arc's flag that isn't 0 or 1 | `an arc's two flags are 0 or 1.` |
| A number too large to hold | `1e999 is too large a number.` |

## Questions for you

1. **Lengths with units.**
   - **(a) Convert the units that have a fixed size** (`pt`, `pc`, `mm`, `cm`, `in`, and `px`), as a browser does; keep the error for `%`, `em` and `ex`, which depend on something else. *Recommended:* it's what the file draws, and real Inkscape files need it.
   - (b) Keep the error for every unit but `px`, as the docs have it.
2. **The root's size in units,** for a file with no `viewBox`: the same conversion as question 1 (a width of `210mm` gives a `viewBox` 793.7 wide). `plate.width` still reads `"210mm"`, as written. *Recommended, if 1 is (a).*
3. **Entities.**
   - **(a) Read an entity whose value is plain text** (no `&`, no `<`), and refuse a file that declares any other kind. *Recommended:* Illustrator's files then read, and neither attack is possible.
   - (b) Refuse every file that declares entities, as the docs have it. Two of the eleven Illustrator files here would be refused.
4. **`<switch>`:** read as a group that draws its first child with no condition on it (no `systemLanguage`, `requiredExtensions` or `requiredFeatures`). The other children are found by a selector and left out of the group's `toPathBlock()`. *Recommended.*
5. **`<marker>`:** add it to the list of places whose shapes aren't drawn, and a row to "What isn't read": arrowheads and other markers aren't drawn.

And from note 118, asked again in plainer words:

6. **Should an SVG file be a kind of file of its own in a workspace?** A workspace sorts its files into kinds: programs, data files and fonts. The kind decides a file's icon, its size limit, whether it opens in the editor or in a view of its own, and what the messages call it.
   - **(a) A fourth kind, "SVG file".** It opens in the read-only SVG view from mockups v1, has its own icon, isn't offered by "New data file…", and messages say "an SVG file". This is what the docs you approved describe. *Recommended.*
   - (b) One more data file, beside JSON and CSV. Less to build, but it would open in the text editor and could be edited there, messages would say "a data file", and the docs would need changing.

## Answered 2026-12-04

"all six as recommended":

1. Lengths with a fixed size (`pt`, `pc`, `mm`, `cm`, `in`, `px`) are converted; `%`, `em` and `ex` stay errors.
2. The same conversion for a root's size when the file has no `viewBox`.
3. An entity whose value is plain text is read; any other kind is refused.
4. `<switch>` draws its first child with no condition on it.
5. `<marker>` isn't drawn.
6. An SVG file is a kind of its own in a workspace.

The new wordings in this note and note 120, and note 120's nine decisions, were listed for approval beside the questions and weren't answered. They stand as built, and are listed again in note 122.

## Next

The docs' changes and their content review (note 122), then the rest of step 2.
