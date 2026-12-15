# 18: A6, "Import an SVG and Take It Apart": drafted, reviewed, and the series is whole

2026-12-14. The sixth and last post of *A Program Is a Set of Files*, from the synopsis
you approved in note 09. Nothing is committed.

- **The post:** `website/blog/import-an-svg-and-take-it-apart.md`, at
  `http://localhost:3000/blog/import-an-svg-and-take-it-apart`. Dated 2026-12-19.
- **The review:** `reviews/a6-import-an-svg-and-take-it-apart-review.md`. Fourteen
  findings, thirteen taken and one in part.

## What there is

| | |
|---|---|
| **The drawing** | `art/bird.svg`: a paper-cut bird, five named parts in a group that is moved, paint as attributes, and a hidden circle at the wing's shoulder. **Written by hand for the post** as a drawing tool would save it; it was not exported from one. The post says "as a drawing tool would save it". |
| **Samples** (`samples/post63/`) | `01-whole`: the file as one PathBlock. `02-wing`: one part found by its id, with a line offset around it. `03-poses`: each part on a layer in the file's own paint, the wing turned about the shoulder mark, three poses. `04-flock`: thirty birds from the one drawing, in three bands. |
| **Screenshots** (3, each light and dark) | The SVG view; the list of the file's ids inside `querySelector('#`; a misspelt id underlined, with its hover and the Console's row. |

## A fix the screenshots turned up

**Typed straight through, `bird.querySelector('#` never showed the file's ids.** The `(`
opens the completion list, the older completion source answered with every keyword
(about a hundred rows), and that list stayed open through the quote and the `#`. The ids
showed only after Escape. The docs promise that list, and the post has a screenshot of
it; the first take of the screenshot needed the Escape.

- **Fixed:** that source offers nothing inside a quoted string
  (`playground/utils/codemirror-setup.ts`). Its "am I in a string" scan also skips
  comments now, so an apostrophe in a comment no longer counts as an open quote.
- **Tests:** `tests/playground-legacy-completion-deferral.test.ts`.
- **In the real app:** the screenshot script now types the line straight through and
  stops if `#wing` isn't in the list. On the final build the list opened 61 ms after
  the `#`.

## One docs sentence, for your approval

`docs/svg-import.md`: `el.boundingBox()` was "the box around what it draws". A hidden
shape draws nothing and still has a box, which the post's pivot relies on. It now reads
"the box around its shape. A hidden shape has one too, so a `display="none"` circle
left in the file as a guide can mark a point for your program".

## Found while making it (friction log, entries 40 to 45)

- **`turn` is a built-in name** (entry 40). With `star`, `polygon`, `arc` and `round`,
  that is five ordinary words the six posts tripped on.
- **A swapped pair of letters gets no "Did you mean"** (entry 43): `#wnig` for `#wing`.
  The post uses `#wng`, which does.
- **A hidden guide shape is a good home for a pivot** (entry 44).

## The series

All six posts are drafted and reviewed, each links the other five, and they are dated
2026-12-14 to 2026-12-19.

## Checked, on the final build (2026-12-15)

| | |
|---|---|
| Each post's own check script (`a1` … `a6/verify-post.ts`) | 13, 17, 21, 19, 23 and 22 checks, all passing |
| The full test suite, run by itself | 355 files, 12,001 tests pass |
| `validate:samples` on posts 60 to 63 | no warnings |
| `tests/docs-examples.test.ts` and `tests/blog-json-format.test.ts`, after the last text change | 134 pass |
| `npm run check-links`, after the final build | 61 pages, 2,078 links, 0 broken (an earlier run found one: part 4 linked to a heading in its own page, and blog headings have no ids; it is plain words now) |

Two things that went wrong on the way and didn't repeat:

- **The full suite once failed five command-line tests on a 5-second timeout,** and the
  command-line test file alone then took 35 minutes and failed four others the same
  way. Each launches the CLI through `npm exec`, and the machine was slow at that for
  about an hour (its network services were busy). The file passed alone afterwards, and
  the full suite passed after that.
- **Part 4's check stalled once** at the step that opens the world map as a workspace:
  the page went away mid-check. The world compiles at once from the command line, and
  the same check passed on the next run. Not explained.

## Open across the six posts, for you

1. **Read parts 5 and 6.**
2. **Three docs sentences need your approval** before they're committed:
   `docs/layers.md` and `docs/color.md` (a colour in `${}`, note 17) and
   `docs/svg-import.md` (a hidden shape's box, above). The earlier one,
   `docs/workspace-files.md`'s project-card sentence, is still waiting too.
3. **`offset` on one contour of a letter moves it** (friction log, entry 34): keep the
   frame, give the result an `anchor`, or document it.
4. **The colour of function names in post code,** which you asked for after part 1
   (entry 13), isn't started: it changes the playground's editor too, so it wants
   mockups first.
5. **156 older sample programs aren't clean under today's formatter** (entry 30a).
   Untouched; a sweep of its own if you want it.
6. **Nothing is committed.** The six posts publish in one push, when you say.
