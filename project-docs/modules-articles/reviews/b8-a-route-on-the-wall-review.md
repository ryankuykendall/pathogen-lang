# B8, "A Route on the Wall": reviews and what was done with them

2026-12-22. Three readers, each with a different job: a content review (four personas,
`website/guidelines/agentic-review.md`), an independent check of the numbers
(`b8/check-route.ts`, written by an agent told to say what looks wrong), and the agent
that took the screenshots, told to report what surprised it in the playground.

## Round 1: content review, 21 findings, all taken

| # | Severity | Finding | Done |
|---|---|---|---|
| 1 | blocker | "The paper's colour runs 3 mm past the edge" is false: the PDF's bleed is filled with the workspace's Background, a grey by default | Confirmed from the PDF's drawing commands (bleed `0.96 g`, paper `0.96 0.95 0.92 rg`). "Print it" now starts with three steps that set Background to the order's colour, with a picture; with it set the two are written as the same colour. "Still missing" says the colour is typed twice |
| 2 | blocker | "Its width fills the frame" is false for the first sample (the height does) | Reworded: the height in this frame, the width on the print |
| 3 | should fix | A file with no credit would print "null · null" | `credit` draws nothing for a file that names none; a case in `quoted-messages.ts` |
| 4 | should fix | An order's `paper` was a colour and `size` a paper | Keys renamed: `paper` names the paper, `background`, `ink`, `accent` are the colours |
| 5 | should fix | "Letters `high` units tall": it is a font size | `set.size`, and the prose says a font size, with capitals shorter (0.70, measured by the checker) |
| 6 | should fix | The layout breaks on a paper wider than tall | `paperNamed` refuses one; the post says upright papers; "Still missing" has it |
| 7 | should fix | "Won't print from a file with a stretch missing" overstates a check of one total | Subtitle and description reworded; "Still missing: the check is of one number" |
| 8 | should fix | 13.5 and 15.3 miles for the same file, unexplained | Both explained: 15.3 counts the straight step of about 2.1 |
| 9 | should fix | A seller will ask whether the print may be sold | One sentence, from the licence's FAQ, linked |
| 10 | should fix | A colon promised `fit` and the listing was `routeLine` | The paragraph is a list now, and `routeLine` is introduced by name |
| 11 | should fix | `miles` was a number, then a function; `steps` not introduced | Said in the list |
| 12 | should fix | "With a stretch missing" was unfair to the Forest Service | The post says its data lists trails, not hikes, and that joining three was this post's doing |
| 13 | should fix | The bleed step gave no action | "Leave it ticked, unless the shop says otherwise" |
| 14 | should fix | The ending stopped | A closing section, "Eight crafts, one shape" |
| 15 | should fix | Each program has its own import and order | Said under "Change it", twice |
| 16 | consider | 3.7 miles wasn't in facts.json | `build-data.ts` works it out (3.700) and the mile short of the trailhead (0.98) |
| 17 | consider | Alt text: the finish ring's dot, the Detail control | Both added; the dot is in the prose |
| 18 | consider | "Projection" unexplained | Reworded without the word |
| 19 | consider | Why `credit(...).drawTo(0, 0)` | A clause, with part 6's `names` |
| 20 | consider | `ends` and `place` each meant two things | `endRings`; layout keys `subtitle`, `fromTo`; the order's line is `subtitle` |
| 21 | consider | The header comment names verify-post.ts, which didn't exist | Written before your read (see note 41) |

## Round 1: the independent check (179 of 180 at its first run), all taken but one

| Finding | Done |
|---|---|
| "36 pieces, named the four trails": 34 different ways, 4 of them unnamed shortcuts | The join leaves out ways marked informal: 30 ways, all named. The walk is 13 m longer and follows the trail |
| The Forest Service file held one place twice | Kept once: 497 places |
| `miles: "18"` ended "It has 18" | "It has the words "18"" |
| A missing date printed "NULL"; a missing title gave a raw error | `orderNamed` checks title, subtitle and date; messages end "It has nothing" |
| The colour check only asked for a string | `isColour`: a # and six digits |
| Every title was scaled down, so the size never showed | Title size 13 units; only the long title shrinks |
| A year alone refused without saying how to fix it | "put a number alone, such as a year, in quotes" |
| A title in a script the font lacks prints boxes | In "Still missing" |
| A MultiLineString got a message about arithmetic | `placesOf` joins one, and refuses other kinds by name |
| A walk across longitude 180 | In "Still missing" |
| "times `narrow` again" | Reworded |
| Names that mean two things (`paper`, `lettering`, `apart`, `allowed`) | `look.sheet`, group `words`, `percentApart`, `percentAllowed` |
| Two orders with one name: the first wins silently | **Not done.** Told to you in note 41 |

## What the screenshot agent saw in the playground (not fixed: for you to decide)

1. The colour picker's L, C and H numbers stay at 75, 75, 180 whatever colour is typed.
2. Nothing in the Export dialog says the bleed takes the Background; its summary line
   reads "page 29.7 × 42 cm with margins." with the bleed on, while the page is 31.57 by
   43.87 cm.
3. The Page size list cuts its own choice to "Match artwork — exact pri".
4. Nothing confirms a download: the dialog stays open with an empty status.
5. In the dark theme the Margins field's stepper arrows are a white box over the number
   while the caret is in it.
6. The PDF has a MediaBox only: no TrimBox or BleedBox.
7. A new workspace has "Show grid" ticked.

## Round 2: content review after the profile was added, 16 findings, all taken

The reviewer found 18 of its first 21 closed; the three that weren't are 1, 10 and the
last row below.

| # | Severity | Finding | Done |
|---|---|---|---|
| 1 | blocker | "On the print its width fills the frame" became false when the profile shortened the map's frame | The sentence is gone: "In a narrower frame its width would" |
| 2 | should fix | A file with no heights leaves an empty band on the print, unsaid | Said under "A walk of your own" |
| 3 | should fix | `accent` also fills the profile | Said in the post and in the table's comment |
| 4 | should fix | Upright labels can still overlap | "can stand close together"; the limit is under "Other labels" |
| 5 | should fix | The label "Aasgard Pass 7,831" is the high point's height, 108 m from the pass | A paragraph, "A label's height is the walk's" |
| 6 | should fix | A lake's label is the path's height, not the lake's | The same paragraph; the description; "Still missing" |
| 7 | should fix | 4,432 beside the WTA's "gain" of 4,500 reads as one measure | The post compares the high point only (7,800 and 7,831) |
| 8 | should fix | The `turns` listing was too hard for this audience | Cut. The prose carries it, with this walk's numbers |
| 9 | should fix | "Turns" reads as bends in a path | `highsAndLows`; "its high and low points" |
| 10 | should fix | Alt text and captions lacked the profile and the heights credit | Rewritten with the last set of pictures (note 41) |
| 11 | should fix | The background picture's sliders show a teal, not the cream typed | The picture is taken with the picker shut. The stale sliders are a playground fault, listed for you above |
| 12 | should fix | The band between map and title was cramped at A4, and the profile outweighed the route | The strip is shorter, the frame a little shorter, and the profile is a tint (55%) of the accent |
| 13 | should fix | "The kit" was one long section | Five `###` headings |
| 14 | consider | Whole metres make the last digit in feet inexact | In "Still missing" |
| 15 | consider | "Six digits" for a colour with letters in it | "six characters, each 0 to 9 or a to f", in the message and the post |
| 16 | consider | "The fourth sample" in the header; the kit's first comment | Both updated |
| | | Length: about 1,035 lines against 770 and 800 for parts 7 and 6 | Cut: the `turns` listing, five bullets of "Still missing" merged or dropped, two sentences of "Print it", most of the long listing of layers |

## Round 2: the independent check, with heights (233 of 235; both failures one stale line number)

It tried inputs a reader might: the walk backwards, a flat walk, places with no height, names in awkward places. Scratch runs with pictures are in `tmp/b8/check/try-heights/`.

| Finding | Done |
|---|---|
| "Line 273" in the post; the assert was on 274 | The post follows the kit (now 283) |
| A dip of any size beside the start counted as a low point: the same walk backwards got eight labels, two of them on top of each other | `highsAndLows` pushes nothing before its first move of `least` metres |
| A named place could print on top of Start, Finish or a named point; one name could land on two points | `labelled` gives a name to the nearest label only, if it has none, and adds no label within 400 m of another |
| Named places beyond the walk piled up on its last place; "Seattle" got a label | A named place more than 1,000 m off the walk is left out |
| "A third of a mile" is this walk's number | Said as that: the kit's rule is 400 m on the ground |
| A flat walk divided nought by nought | The range is at least a metre |
| A `null` height; a Point with no properties | `hasHeights` and `namedPlaces` each test for it |
| The length leaves the climb out: 17.856 miles on the ground, 1.63% more | The third reason given for the allowance; in facts.json |
| The top is 7,830 ft as answered and 7,831 as printed | Covered by "a foot or two out" in "Still missing" |
| The 400 m is measured walk to walk | The post says "within 400 metres of that place" (the walk's) |
| `isColour`'s message promised a test it doesn't make | The message says what is tested: a # and six characters |
| Two orders with one name | Refused, in `rowNamed`; a 24th case in `quoted-messages.ts` |
| `feet` below minus a thousand has no comma; the credit says "Heights:" when only some places have heights; no drawing shows a width filling a frame | **Not done.** Small, and told to you in note 41 |
