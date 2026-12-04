# SVG import, step 2 (lengths, CSS, paint, shapes): code review

2026-12-04. The code-reviewer agent, read-only, on `src/svg-file/lengths.ts`, `css.ts`, `paint.ts`, `document.ts`, the entity and comment changes in `xml.ts`, and `tests/svg-file-document.test.ts`. It had no tool to write probes with; I ran each finding (`verify/svg-import/probe-review-document.ts`) before acting on it. Its verdict was "request changes", for findings 1 and 2.

## Findings

| # | Finding | Confirmed by running | Done |
|---|---|---|---|
| 1 | **A crash.** `<use>` elements that point one to the next, in a chain, took the reader one step deeper for each. A chain of 20,000 ran it out of stack: a `RangeError`, which nothing was ready for. The limit on shapes visited didn't stop it, since a chain visits few | Crashed at 20,000 and at 250,000 | **Fixed.** A chain is followed 100 steps and then refused, with its own message. A test at 101, 20,000 and 250,000 |
| 2 | **Paint through a `<use>`.** A shape drawn by a `<use>` is painted, in a browser, with what the `<use>` hands down: `<use href="#p" fill="red">` over a bare path draws it red. The path asked as itself reads black | As described | **Settled as a rule, and documented.** A selector finds the `<use>` as itself (note 118, decision 5), and `use.styles` is the `<use>`'s own paint, red here, which is what the shape is drawn in wherever it sets none of its own. A line in the docs' Paint section, and a test. What isn't done: a symbol in several colours, drawn through one `<use>`, comes out in the `<use>`'s one style, as a group's `toPathBlock()` does |
| 3 | A `<switch>` could choose a `<title>` or a `<desc>` as its first child with no condition, and draw nothing | Drew nothing | **Fixed:** only a child that could be drawn is a candidate |
| 4 | A hidden group hid a child that said `visibility="visible"`, which a browser draws | Hid it | **Fixed.** `display: none` takes out a group and all inside it; `visibility` is asked of each shape |
| 5 | The message for a `<use>` that points at itself differed from the docs' one row for "points nowhere, or at itself" | — | **The docs' row is split in two,** each with its own message |
| 6 | A link with no `#` at its start lost its first character in the message | By reading | **Fixed:** the id is what follows the `#` |
| 7 | A dash pattern's mistake showed one length (`2em`), not the pattern; a comma with nothing after it was a mistake | Both | **Fixed:** the message shows the whole pattern; a trailing comma adds nothing |
| 8 | `opacity: inherit` was given as the word `inherit` | As described | **Fixed:** it's the group's opacity, once more |
| 9 | A very large scale could print a stroke width of `Infinity` | The probe gave `NaN` | **Fixed at the source:** transforms that come to more than a number can hold are an error that names the element. It was a shape of `NaN`s too |
| 10 | `url(#g) red`, a gradient with a colour to fall back on, reads as `none`; a browser would draw the gradient | — | **Kept:** the docs say a gradient reads as `none` |
| 11 | The limit on rule tries is for the whole file. A file with thousands of rules that end in a bare name (`path { … }`) and tens of thousands of elements would reach it | Measured: the limit is reached in 0.8 s | **Kept, and noted.** Illustrator writes tens of class rules. Raising the limit four times over makes a hostile file take 3 s |
| 12 | A hairline stroke under 0.0000005 rounds to 0 | By reading | **Kept** |

## What the reviewer found sound

- **The cascade:** attribute, rule, `style="…"`, important rule, important `style="…"`; then the heavier selector; then the later rule, counted across every `<style>` in the file.
- **Transforms:** a list is applied first-outermost; `rotate(a cx cy)`; no pattern that can be made to back up.
- **Lengths:** the factors; a unit that isn't one can't reach a built-in property of the table.
- **The CSS reader:** each pass is one walk; an unclosed bracket runs to the end.
- **`<use>`:** the groups around the `<use>`, then its own transform, then its `x` and `y`, then the target's own transform; never the groups around the target.
- **Entities:** no way round the limit. Text gone over twice is counted once; entities inside dropped elements are counted; a value with `&`, `%` or `<` is refused; the first declaration of a name counts.
- **Messages:** the seven it checked against the docs' Errors table match character for character.

## Tests added for its gaps

A chain of `<use>`; `use.styles`; a `<switch>` with a `<title>` first; a visible shape in a hidden group; a dash pattern's message; `opacity: inherit`; transforms too large; a link with no `#`. (Two it listed as missing were there: `non-scaling-stroke`, and a mirror and a skew for a stroke's scale.)
