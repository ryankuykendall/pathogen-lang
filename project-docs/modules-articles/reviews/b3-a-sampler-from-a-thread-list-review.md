# Review record: "A Sampler from a Thread List" (B3)

2026-12-16. Content review by the content-reviewer agent (four personas), on the first
draft, before the user's read. Nineteen findings; all taken, three with a change to the
reviewer's wording.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | must | "A chart's key tells a stitcher which thread to buy, so a designer would put a thread maker's own codes and names…" and "The colours are the designer's choice…": no source. | **Taken.** "For a real design, put your own threads' codes and names in `code` and `name`; `colour` is only how the chart shows each one on a screen." |
| 2 | must | "The key counts stitches, not skeins … the number to buy is still the designer's sum": nothing read covers skeins or buying, and "skein" is never explained. | **Taken.** "The key counts stitches, not thread: the kit doesn't know how much thread a stitch takes." |
| 3 | must | The backstitch description wasn't among the words listed as read, and "has no way to say any of those" claims too much (a character could stand for a half stitch). | **Taken, with the page's own words.** The sentence was read on DMC's page and was missing from the list in `check-chart.ts`; it is there now and the post quotes it: "a straight line or dotted line that joins two corners". The claim is now about this kit: "One character for a square describes none of those here." |
| 4 | must | "A design too large to read on one sheet needs several" has no source, and "no way to make the second one" is false: part 2 drew two sheets from two programs. | **Taken.** "A second page is a second program, as in part 2, and the kit can't draw part of a chart, so a design too big for one page can't be split over several." |
| 5 | must | "the fabric is cut larger": no source. | **Taken.** Cut: "That is the size of the stitched area." |
| 6 | must | "Every other square is a full stop", in a paragraph about alternating, reads as "alternate squares". | **Taken.** "All the rest are full stops." |
| 7 | should | "The fabric is woven as a grid of squares": nothing read says "woven". | **Taken.** DMC's sentence in its place. |
| 8 | should | DMC's "follow the four arrows" is about its own example. | **Taken.** LoveCrafts': "The arrows on the outside align to the center point of your pattern." |
| 9 | should | "Still missing" leaves out the kit's tightest limit: seven symbols, so seven threads. | **Taken.** A paragraph, with what adding an eighth takes. |
| 10 | should | "A chart is a list of stitches" is wrong: it is an object with `columns`, `rows`, `stitches` (and `taken`). | **Taken.** |
| 11 | should | "one workspace, four files": every workspace has a `pathogen.json`, and part 2 counted it. | **Taken.** Five, with a bullet for `pathogen.json` ("The workspace writes it"). |
| 12 | should | One table row for `keySymbols` and `keyOutlines` with two layers. | **Taken.** Two rows. |
| 13 | should | "The `symbol` column is the one the kit cares about" is wrong (`byCode` reads `code`; the key prints code and name). | **Taken.** "The `symbol` column ties the list to the chart." |
| 14 | should | "The shapes are kept in the module as text written in `X`" is true of the heart and the letters only. | **Taken.** |
| 15 | should | Explain once: `0..<rows`, `%`, `.has(`, `? :`, the `[item, index]` loop, the `colour` group, `keyAt`. | **Taken,** each where it first appears. |
| 16 | should | "sampler" is never defined. | **Taken,** in the opening: "a sampler: here, a border around three initials, with a heart on each side". |
| 17 | should | "three squares over" and "two squares clear" both leave two empty squares. | **Taken.** One form: two empty rows, two empty columns. The program's two comments were changed to match. |
| 18 | optional | The paragraph on the border's fit needs a worked case. | **Taken.** "53 is 4 × 13 + 1 … on 54 they miss the two on the right." (Checked: on 54 the inner column on the right is column 52 counted from 1, and neither of its corner squares satisfies the rule.) |
| 19 | optional | Six sentences to tighten; "Bigger squares" should name `keyRow` and a larger page. | **Taken.** |

The reviewer checked and found right: 53 by 25, 19 by 15, 375, 59, 18, 3.8 and 1.8, the four
quoted messages with their lines and columns, and the fit on 57 columns.

## What I had already cut before the review

Writing with part 2's review in mind (six unsourced weaving claims), these were removed from
my own first pass before the reviewer saw it: "Aida is the fabric most cross-stitch is
worked on"; "a chart printed in black and white still works, which is why the symbols are
there"; "counting is the stitcher's whole job"; "a code on a skein's label doesn't come with
a colour"; "that is how many charts start" (of photographs); and the description of sheets
that overlap. The reviewer still found five more.

## Checks after the revision

`b3/check-chart.ts` (58), `b3/quoted-messages.ts` (13 cases), `b3/verify-post.ts` on the dev
site, `tests/docs-examples.test.ts`, and the link check: results in note 27.
