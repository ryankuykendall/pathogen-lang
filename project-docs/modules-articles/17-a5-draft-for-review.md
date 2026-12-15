# 17: A5, "Bring Your Own Font File": drafted and checked, with two fixes it turned up

2026-12-14. The fifth post of *A Program Is a Set of Files*, from the synopsis you
approved in note 09. Nothing is committed.

- **The post:** `website/blog/bring-your-own-font-file.md`, at
  `http://localhost:3000/blog/bring-your-own-font-file`. Dated 2026-12-18.
- **The review:** `reviews/a5-bring-your-own-font-file-review.md`.

## What there is

| | |
|---|---|
| **Samples** (`samples/post62/`) | `02-font-file`: the word OPEN as a text layer, set in `fonts/Baumans-Regular.ttf`. `03-letters`: the word as paths (`PathBlock.fromGlyph`), each letter's outline and the same outline moved 3.5 units inward. `04-sign`: the neon sign, each tube one path stroked three times, the word in pink inside a blue frame. |
| **Rung 1, by family name** | A listing, not an embed. An embed can only show a font the sample brings as a file. |
| **Screenshots** (4, each light and dark) | An upload's message (one font added, a damaged one refused); the font view; the Aa picker on a text layer; View source on a public page with the font file chosen. |
| **The font** | Baumans Regular, the repository's own copy (`fonts/Baumans/`), SIL Open Font License; `a5/copy-font.ts` puts it and its `OFL.txt` in each sample. The post names the font, Cyreal and the licence. |

## Two fixes the post turned up

### 1. A post's embed showed a sample's text in the wrong font

A sample's drawing is an SVG, and an SVG names a font without carrying it. So the
embed of `02-font-file` showed OPEN in a serif for anyone without Baumans installed:
the post about font files, showing the wrong font.

| | Before | After |
|---|---|---|
| A text layer set in a font file the sample brings | whatever font the reader's computer picks | the sample's font file |
| When the font is fetched | never | once, and only when the drawing's text names it |
| A sample whose letters are paths | no font fetched | the same |

- The embed fetches the file from the blog and gives its preview an `@font-face` rule
  with the font as data, since the preview's frame takes nothing from the network.
  `playground/utils/sample-text-fonts.ts`, `mini-preview.setFontCss`.
- **Not covered:** a family loaded by name from Google Fonts with a text layer, and
  the embed's small navigator picture. `validate:samples`' preview PNGs have the same
  gap.
- **No mockup was made first.** Nothing about the embed's layout or controls changed;
  the text shows in its font. Say if you'd have wanted one.
- Tests: `tests/playground-sample-text-fonts.test.ts`. On the dev site,
  `a5/verify-post.ts` checks that the first embed's frame has Baumans-Regular loaded
  and that the page fetched the font once.

### 2. A colour in `${}` in a style wrote `Color(#ff3d9a)` into the SVG

The sign's glow didn't draw. `let pink = #ff3d9a;` then `stroke: ${pink};` wrote
`stroke="Color(#ff3d9a)"`, the form `log()` shows, which a browser ignores without a
word. The bare name (`stroke: pink;`) was fine, and so was a string, which is why
part 3's `fill: ${chart.sky};` worked.

- **Fixed in the compiler** (`src/evaluator/index.ts`, `css-function-resolve.ts`): a
  colour in `${}` is written as the bare name writes it, for every way a colour is
  made, in every kind of style. 28 new assertions failed before the fix; the full
  suite passed after it (355 files).
- **Two docs sentences** came with it: `docs/layers.md` ("Variables and Interpolation
  in Values") and `docs/color.md` ("Template Literals"). **Docs changes need your
  approval before they are committed;** the content review read both.
- **Seen and left alone:** other values in `${}` that leak their display form
  (`CSSVar(…)`, a Point, an array) are refused with an error, so they aren't silent;
  `true` and `null` pass as the words; an angle writes `45deg` in `${}` and radians
  bare.

Both changes, and the JSON formatter of note 16, went to the code reviewer. It found
the colour fix sound; one race in the embed's fonts (a font still coming was dropped
when a reader opened another program and came straight back), fixed with a test; and
that the JSON formatter could reorder number-like keys or respell a number, fixed by
comparing the result with the source token for token and refusing when they differ.

## Found while making it (friction log, entries 32 to 39)

- **Offsetting one contour of a letter moves it** (entry 34). `letter.contours[1]
  .offset(-3)` lands half a letter away. It is the documented rule (`offset` re-bases a
  piece that has a frame) and still a trap, with nothing to put the piece back by.
  The post offsets the whole letter. **Yours to decide** whether `offset` should keep
  the frame, give an `anchor`, or just be documented.
- **The font picker's big "Aa" is a serif** when a workspace's font file is chosen
  (entry 37). It shows in the post's own screenshot.
- **Upload files… doesn't make a `fonts/` folder** (entry 38); the post says to make
  it first.

## For you

1. **Read the post.**
2. **The two docs sentences** (`docs/layers.md`, `docs/color.md`): approve, or reword.
3. **Entry 34:** what `offset` should do with a piece that has a frame.
