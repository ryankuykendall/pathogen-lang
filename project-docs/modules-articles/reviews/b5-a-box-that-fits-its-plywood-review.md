# Review: "A Box That Fits Its Plywood" (B5)

2026-12-18. The content-reviewer agent's round table (UXD, UXE, PM, ID), over the first
draft, its four samples, their preview images, `b5/sources.md` and `b5/facts.json`. Its
reply came in two messages: findings 1 to 14, then 15 to 35.

**35 findings: 5 MUST, 14 SHOULD, 16 COULD. 34 taken, 1 taken in part.**

## MUST

| # | Finding | What was done |
|---|---|---|
| 1 | The kit's colours were the reverse of the one convention the post cites: Ponoko asks for blue to cut and red to engrave a line, and the kit cut in orange-red and etched in blue. Sent there as it was, the file would have cut the rays through. | **The colours are swapped,** not warned about: `cutStyle` is a blue (#228be6, lightened once more after the page check found #1971c2 faint on the dark theme) and `etchStyle` a red (#e03131). The post says the kit follows that convention with a blue and a red that show on a screen, and to put in the exact colours a service asks for. The xml excerpt shows both strokes. Screenshots retaken. |
| 2 | "the base should measure 120 by 80": in the file its outline is 120.15 by 80.15. | Fixed: "120.15 by 80.15, which is 120 by 80 and a kerf". |
| 3 | "The slot is three lines of the program": it is four statements over fourteen lines. | "a few lines". |
| 4 | Two claims past their sources: "and to measure every sheet", and fingers "don't keep the panels together". | The second reworded to what the page says: glue or hardware holds a box, finger joints alone don't fully hold the panels. The first kept, as "measure each sheet": the manual does say it, and the row was missing from `sources.md`; added. |
| 5 | "does not go together in a sheet 3.2 thick": by the arithmetic it does go together, with nothing flush. | Reworded: every notch is 0.2 too shallow for the panel that sits in it, and no finger comes out flush. |

## SHOULD

| # | Finding | What was done |
|---|---|---|
| 6 | Boxes.py "asks for how much the beam burns away" contradicts the later point that its number is half; "a row of rectangles placed by hand" has no source. | "an allowance for the beam"; "a change of sheet means generating the box and drawing the slot again". |
| 7 | One source stated as many, and a model stated as fact, in six places. | All six: "Boxes.py wants half of it"; "MakerCase, a box generator, also writes"; "often not what its label says"; "with the right kerf, comes out 10"; "stops at" for "stops exactly at"; "loose" for "rattle". |
| 8 | "What happens at a corner" skipped steps: that `top` to `left` hold insets, what `m` does, why two edges get their insets the other way round, `calc` around a chain of `<<`, and "a corner that isn't there". | Rewritten: the wall's bottom corners in the drawing above as the case; what would be drawn without the shortening; each edge's two numbers in the order it is drawn; `m left top`; `calc` for an expression; and one sum, a short wall's top, 80 − 3.2 − 3.2 = 73.6. |
| 9 | The `anchor` sentence. | The reviewer's wording, nearly as given. |
| 10 | Not explained: `0..<parts`, `<<` on a layer, `.apply {}`, `kit.` (the import line was never shown), and `sheet` before the table introduces it. | Each now explained where it first appears; the import line is shown at the head of "Three kinds of edge". |
| 11 | The too-short-edge message names line 22 of the finished box's program, under the second sample. | The lead-in now says to make the finished box 15 tall and cut it from `mdf-6`. |
| 12 | The page counted only the base's depth and the lower row's width: a box taller than it is deep, or much wider than deep, ran off the page, and no checked size tried it. | **Fixed in the sample** (`max` of the two rows' widths, and of the height and the depth). `check-box.ts` has both cases and a check that every panel is on the page: 4 sheets by 6 sizes. |
| 13 | "A cutout has to cross the edge it opens" said twice, as a rule and as a fault; and is the fault still there after the boolean fix? | Said once, in the slot section, as a fault. It is still there (`tmp/b5/probe6.ts`, after the fix) and is on the backlog. |
| 14 | Diagrams: the second sample's pale parts had no outline and could lose their joints on a light page; the third's "dark band" is brown. | The second sample adds an outline to the kit's part style. "brown band" in the caption and the sample's comment. Labels inside the third drawing were not added: the caption names the line, the band and the piece. |
| 15 | "Until it does" and "it is on the list" promise a fix. | Both gone. |
| 16 | "and so can a tool that reads names": no source found laser software that reads names; and the Glowforge and LightBurn line-mode rows could each be used once. | The names are "for whoever opens the file". A new paragraph, "A colour is not yet a treatment": the same kind of line at different power in LightBurn, every line a cut on upload in Glowforge, so check what the red layer is set to do. |
| 17 | "Cut a rectangle and measure it" measures nothing if the allowance was already made. | "with no allowance for kerf (from a row whose `kerf` is 0)". |
| 18 | "its foot is rounder". | "a wider half circle". |
| 19 | "Some does: LightBurn". | "LightBurn, for one,". |

## COULD

| # | Finding | What was done |
|---|---|---|
| 20 | Heading "Five panels from three numbers": four, with the thickness. | "Five panels from a box and a sheet". |
| 21 | Rays "stopped 8 short of the panel's sides": the top too. | "kept 8 inside the panel's sides and top". |
| 22 | Caption "One function, two sheets" against "Two functions do it". | "The same two functions, two sheets". |
| 23 | `calc` "lets a sum stand": the example is a choice. | "an expression". |
| 24 | Boxes.py's fingers "start at" twice the thickness: it is a default. | "are twice the thickness unless you change them". |
| 25 | "found by cutting" three times; "a cutout the kit has never heard of" just before the heading that says it. | Varied; the sentence cut. |
| 26 | "size for size", "press fit", and "true size" used before it means anything. | "to the same size"; "tight"; "true size" defined at first use. |
| 27 | "Cut one corner": the program can't cut one corner. | "Cut a small box first: 40 by 40 by 30". Compiled (`quoted-messages.ts`, case 10). |
| 28 | The inside size. | "Inside, the box is 113.6 by 73.6 by 46.8" (in `facts.json`). |
| 29 | What `max(3, …)` is for. | The reviewer's wording. |
| 30 | "after parts 0, 2, 4". | "after the first, third and fifth parts". |
| 31 | "Open the file list": say what to click. | "Click the file's name above the code". |
| 32 | The xml excerpt shortens its numbers; one fence keeps an indent. | "its numbers shortened" in the sentence before it. **The indent is kept, and the other fence from inside a function now has its own too:** a fence is an exact piece of its file, which `verify-post.ts` checks. (The one finding taken in part.) |
| 33 | In the first drawing's thicker pair, the gap equalled the thickness, so the finger corners touched. | The gap is 10. |
| 34 | The description said "half the beam's width". | "half the kerf". |
| 35 | Give the box's own numbers for the kerf. | In "Five panels": a part 9.23 long, its finger cut 9.38 wide and its notch 9.08. |

## The code review (the boolean fix)

A separate record: `b5/boolean-winding/README.md`. No fault found; three gaps in the
tests named and filled.
