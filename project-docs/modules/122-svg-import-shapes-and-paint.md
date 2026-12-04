# SVG import: shapes and paint (step 2, second part)

2026-12-04. After your answers: "Let's go with 1" on note 121 (keep our reader, add the `--` check) and "all six as recommended" on note 119. This note covers the docs' changes those answers needed, and the rest of step 2: lengths, the file's CSS, paint, `<use>` and `<switch>`, and shapes placed where the file has them. Step 2 is done. Still nothing a program can reach: that is step 3.

## Before and after

| | Before | Now |
|---|---|---|
| A length in `pt` or `mm` | An error | Converted, as a browser converts it |
| Illustrator files that declare entities | Refused: 2 of the 6 fixtures | Read |
| An element's shape | Geometry for a shape on its own (step 1) | Any element's shape or group of shapes, under every transform around it, with what the file doesn't draw left out |
| An element's paint | — | Both forms: as the file writes it, and as it draws it |
| The 15 real files | Read into a tree | **Drawn from what was read, and compared with Chrome's drawing of the file.** Every difference is something the docs say isn't read |

## The real-files gate

This is note 118's first gate, met a step early: it doesn't need the language, only what step 2 reads.

`verify/svg-import/real-files-in-a-browser.ts` has Chrome draw each file twice, 420 pixels wide: the file itself, and one `<path>` per shape Pathogen read, in the paint `el.styles` gives. The pictures are `verify/svg-import/step2-real-files-inkscape.png`, `-illustrator.png` and `-figma.png`: the file, what was read, and where they differ in red.

| File | Shapes | Pixels that differ | What differs |
|---|---|---|---|
| Inkscape: Intervals of lattice | 10 | 3.1% | text |
| Inkscape: Right-hand and left-hand coordinate systems | 24 | 0.7% | text, arrowheads |
| Inkscape: Supporting hyperplane | 6 | 0.0% | — |
| Inkscape: Tetrahedron and edge midpoints | 25 | 1.0% | text |
| Illustrator: A rake and a shovel | 4 | 0.0% | — |
| Illustrator: Available Energy | 12 | 21.9% | text; gradient fills, which read as `none` |
| Illustrator: Counting the triangles | 22 | 0.0% | — |
| Illustrator: Dipole in uniform H field | 41 | 1.3% | text; two spheres filled by gradients |
| Illustrator: Leitner system | 51 | 4.6% | text |
| Illustrator: Wikimania fork | 12 | 0.0% | — |
| Figma: Codex OR icon | 2 | 0.0% | — |
| Figma: Magnetic Dip | 80 | 3.6% | gradient strokes; a clip path; drop shadows |
| Figma: Magnetic dip and shifting in CG | 42 | 1.2% | drop shadows |
| Figma: Traffic Signal Components | 194 | 2.2% | text |
| Figma: Turning error diagram | 41 | 0.8% | drop shadows |

**What this shows is right:** every shape's place under its transforms (Inkscape's `matrix(…)`, Figma's `rotate(a cx cy)`), arcs under a matrix in real drawings, colours from attributes, from `style="…"` and from Illustrator's class rules, stroke widths scaled by their groups, widths in `pt`, dashes, opacity, and what's left out (`<defs>`, markers, clip paths).

**What it shows about one decision:** a gradient reading as `none` is very visible. In "Available Energy" the cube's lit faces are gradients, and come out empty. That's as you decided (note 117), with the bridge to a Pathogen gradient on the backlog; the picture is worth a look before the feature ships.

## What was built

| File | What |
|---|---|
| `src/svg-file/lengths.ts` | A length with a fixed-size unit converted; a `transform="…"` as one matrix |
| `src/svg-file/css.ts` | A `style="…"` and a `<style>` element's rules. `@media`, `@import` and every other at-rule are skipped; a rule whose selector isn't read is skipped whole |
| `src/svg-file/paint.ts` | Which value wins for each property (attribute, rule, `style="…"`, `!important`, the heavier selector, the later rule), what a group hands down, and the two forms |
| `src/svg-file/document.ts` | The file's `viewBox`; any element's shapes in place; `<use>`, `<switch>`, what's hidden or kept aside; the error messages |
| `src/svg-file/xml.ts` | Plain-text entities read; `--` in a comment refused |

Tests: `tests/svg-file-document.test.ts` (119), with the entity and comment tests in `tests/svg-file-xml.test.ts`. The four SVG-file test files hold 560 tests; the full suite passes (329 files, 11,256 tests).

## The docs' changes, for your approval

All in `docs/svg-import.md`, with a line each in `workspace-files.md` and `security.md`. A content review found 12 things, all taken (`reviews/svg-import-docs-review.md`, the third review).

**From your six answers:**

1. Shapes: a length in `pt`, `pc`, `mm`, `cm` or `in` is converted, with a table of what each comes to. A length with no fixed size (`50%`, `2em`) is an error.
2. The document: a file with no `viewBox` takes one from its size, units converted.
3. Errors: an entity that isn't plain text, with what an entity is.
4. Shapes: a row for `<switch>`.
5. What isn't read: a row for markers.

**The one the content review made me add, and the one to read:** "A unit is CSS's size, not the file's. In `plate.svg`, whose numbers are millimetres, `r="4mm"` reads as 15.1, not 4. A browser draws it that way too." Converting as a browser does is what you chose, and it's right; but in a file drawn in millimetres, a length written in millimetres is not that many of the file's units. The page now says so.

**Decided while building, where the docs were silent.** Each is in the docs or the code as written; say if any is wrong.

1. **`plate.viewBox` is `null`** when the file has neither a `viewBox` nor a `width` and `height` with a fixed size. The page points to `plate.boundingBox()`.
2. **Entities can't come to more text than the file itself.** Plain text can't grow by holding other entities, but a long entity used often still can: 50,000 characters used a thousand times is 50 MB from a file of 60,000 characters. Past the file's own length (or 64,000 characters, for a small file) the file is refused.
3. **`use.styles` is the `<use>`'s own paint,** which is what the shape it points to is drawn in wherever that shape sets none itself.
4. **A `<use>` that leads back to itself** has its own message, where the docs had one row for that and for pointing nowhere.
5. **`visibility: hidden` hides a shape as `display: none` does,** except that a shape can say `visible` inside a hidden group, and is then drawn.
6. **A thing kept aside, asked by name, gives its shapes:** `querySelector("defs").toPathBlock()`, a `<symbol>`'s, a `<clipPath>`'s.
7. **A transform, or a polygon's points, that can't be read is an error** that names the element. Skipped quietly, the shape would land in the wrong place.
8. **An `<svg>` inside the `<svg>`:** skipped in a group, as the docs say; a shape inside it, asked by name, is an error, since the inner `<svg>`'s box and scale aren't read and the shape would be misplaced.
9. **Not read, and not yet said in the docs:** a `transform` written as a CSS property (`style="transform: …"`) and `transform-origin`. None of the 27 files has either. If you'd like them named in "What isn't read", say.
10. **A rounded `<rect>` as wide as its corners** (a pill) leaves out its two sides of no length.

## A question from the content review

**A background `<rect width="100%" height="100%">` stops `plate.toPathBlock()`.** That's what "an error" means for a group, and the page now says so. None of the 27 files has a length in `%`; files made by hand for the web often do.

A `%` on a shape isn't unknowable, though: it's a share of the file's `viewBox`, which we have. So:

- **(a) Read `%` on a shape's lengths against the file's `viewBox`,** as a browser does: `width="100%"` in a file with `viewBox="0 0 210 120"` is 210. An error only where there's no box to take a share of, and for `em` and `ex`. *Recommended:* it's what the file draws, and it's the common case.
- (b) Keep it an error, as you answered in note 119, where I had put `%` with `em` as "depending on something else". It does, but on something we know.

## New wordings, for your approval

Notes 119 and 120 listed theirs beside the six questions, and your answer covered the questions. They stand as built. This note's:

**In the docs' Errors table:**

- `<rect id="outline"> at art/plate.svg line 4 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.`
- `<circle id="ring"> at art/logo.svg line 9 has stroke-width: 2em. A style reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in. el.computedStyles has it as written.`
- `art/plate.svg line 3: the entity "big" in this file's DOCTYPE isn't plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.`
- `art/plate.svg line 9, col 4: this file's entities come to more text than the file itself, which Pathogen doesn't read. Save the file again as plain SVG.`
- `<use> at art/plate.svg line 12 points to #gear, which leads back to this <use>.`

**In the code only:**

- `<g id="cuts"> at art/plate.svg line 2 has transform="rotate(45deg)", which Pathogen can't read.`
- `<g id="g"> at art/plate.svg line 2 is under transforms too large for a number to hold.`
- `<polygon id="p"> at art/plate.svg line 1 has points="0,0 10px,0", which Pathogen can't read.`
- `<image id="photo"> has no outline.` (the docs' message for text, without the advice about text)
- `<path id="p"> at art/plate.svg line 2 is inside a second <svg>, which Pathogen doesn't read.`
- `<use> at art/plate.svg line 1 is more than 100 steps along a chain of <use> elements, each pointing to the next, which Pathogen doesn't read.`
- `art/plate.svg asks for more shapes at once than Pathogen reads: its <use> elements draw each other over and over.`
- `art/plate.svg has more <style> rules, matching more elements, than Pathogen reads.`
- `a -- inside a comment. XML keeps -- for the end of one: -->.`

## The hostile-file gate, finished

Note 120 had two cases still to come. `verify/svg-import/measure-paint.ts`, best of three:

| File | What happens | Time |
|---|---|---|
| A `<style>` of 100,000 rules | Read; rules are sorted by the id, class or name they end in, so one shape tries one of them | 243 ms |
| 20,000 rules that each of 1,000 elements could match | Refused at 5 million tries | 835 ms |
| A `<use>` that points at itself | Refused | under 1 ms |
| 250,000 `<use>` elements, each pointing to the next | Refused at 100 steps | 368 ms, nearly all of it reading the file |
| `<use>` ten levels deep, ten at each: ten thousand million shapes from 600 characters | Refused at a million | 762 ms |
| Entities that hold other entities | Refused at the declaration | under 1 ms |
| A long plain entity used a thousand times | Refused when it passes the file's length | under 1 ms |
| 5 MB of each awkward kind of CSS (`{`, `}`, `/*`, quotes, `(`, `a;`) | Read, in one walk each | in the tests, with a limit |

**And on honest 5 MB files,** reading the file, placing every shape and working out every shape's paint:

| A 5 MB file of | Shapes | Time |
|---|---|---|
| an Inkscape drawing, repeated | 5,325 | 117 ms |
| a Figma drawing, repeated | 28,906 | 285 ms |
| the smallest paths there can be | 250,000 | 1.1 s |

## The code review

`reviews/svg-import-paint-shapes-code-review.md`. It asked for changes, and I confirmed each finding by running it:

- **A crash:** `<use>` elements pointing one to the next. A chain of 20,000 ran the reader out of stack. Now refused at 100 steps.
- **Paint through a `<use>`,** settled as decision 3 above.
- **Smaller ones, fixed:** a `<switch>` choosing a `<title>`; a visible shape in a hidden group; `opacity: inherit`; a dash pattern's message.
- **One the probe itself found:** two nested scales of 1e200 gave a stroke width of `NaN` and a shape of `NaN`s. Now an error.

## Next

Step 3, the language: the document and element values and their members, the `svg` format in the import path, the CLI, and the docs page's examples run word for word. With your answer on `%`, and anything in this note you'd change.
