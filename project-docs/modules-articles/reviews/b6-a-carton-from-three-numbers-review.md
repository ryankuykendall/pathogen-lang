# Review: "A Carton from Three Numbers" (B6)

2026-12-21. The content-reviewer agent's round table (UXD, UXE, PM, ID), over the first
draft, its five samples, their preview images, the three screenshots, `b6/sources.md` and
`b6/facts.json`. It read and ran nothing: source checks are against `sources.md`, not
against the pages. Its reply came in three messages: findings 1 to 8, 9 to 16, 17 to 23.

All four personas backed 1 and 2. The engineer raised 3 and 5, and the product and
instruction personas 4 and 6. In cross-critique the picture notes ranked below the false
statements.

**23 findings: 6 MUST, 11 SHOULD, 6 COULD.**

## MUST

| # | Finding | What was done |
|---|---|---|
| 1 | "for three boards and six sizes … it gives the room that was asked for" is false for C flute, 6 of the 18 cases: its blank gives 300.8 by 200.8 by 151.5 for 300 by 200 by 150. | Reworded: the two boards on the kit's rule give the room asked for, and C flute, with its larger allowances, a little more. `b6/verify-post.ts` found the same thing on its own. |
| 2 | "Both programs that use that row follow": only `main.pathogen` reads the B flute row. | "Every program that uses that row follows: here that is `main.pathogen`." |
| 3 | The glue flap's extra thickness "is what a row with numbers of its own is for": a row can't correct it, since a row's allowance goes on all four panels alike. | Two paragraphs now. A row is for how much a fold takes. No row can allow for the glue flap; that would take a change to the kit. |
| 4 | The German maker's page "says the same thing another way": it doesn't. The kit adds a caliper to an inside size; that maker's stated size already runs from mid-board to mid-board. A reader who sent them an inside size would get a box a caliper short. | Rewritten as a warning: not every maker states the inside, so ask what a quoted size means. "You usually order one by three numbers" at the top. |
| 5 | **A mistyped allowance was ignored without a word.** `panel: 4.8mm` or `panel: 4,8` is text in a YAML file, so the kit fell back to its rule and drew a blank nobody asked for. Part 5's CSV caught the same mistake. | **Fixed in the kit.** A new `allowance` function uses the rule only when the row leaves the key out; anything else must be a number, and the caliper too. The post shows the function, explains it and quotes the message (`C flute: panel is 4.8mm, which is not a number. Write digits alone, as in 4.8`). `b6/quoted-messages.ts` has four new cases: the unit, the comma, the caliper, and that a program reading another row still draws. |
| 6 | "so does the trade: one printer's artwork guide" states one company's wording as the trade's, and a layer name isn't a spot colour. | Rewritten: the names are not a standard; one packaging maker's guide puts each kind of line in a spot colour named "cut" or "crease"; a layer's name isn't a spot colour, so ask your maker what their software reads. |

## SHOULD

| # | Finding | What was done |
|---|---|---|
| 7 | "a table of the allowances most plants use" repeats the page's own claim as fact and doesn't say whose page it is. | "the documentation of a print-estimating program … a table of allowances that it says most plants use". |
| 8 | "Box makers in the United Kingdom state …": the link is one maker. | Two suppliers, both linked: a maker and a seller. The second is also the source for "the longer side of the opening", and the post now says so. |
| 9 | ArtiosCAD and EngView's "comes with a library of them, each one resizable": only EngView's page says resizable. | "ArtiosCAD comes with a library of box styles, and EngView's holds FEFCO's standard designs, each one resizable." |
| 10 | "at least 1¼ inches of overlap where it is glued": the rule as recorded has no such condition, and the link is a seller's blog reporting it. | "a freight rule in the United States, as one packaging seller reports it, asks for at least 1¼ inches of overlap". |
| 11 | "The trade's word for the thickness is caliper": nothing in `sources.md` supports it as the trade's term. | "This post calls the thickness the **caliper**." |
| 12 | "that length is half the box's width": the linked page covers equal flap lengths only. | The second half of the sentence links the page that says the outer flaps are each half the container's width. |
| 13 | "The other three keep the drawing from crossing itself": true of the slot check only. | "refuse a blank that couldn't be made or glued … or a body no taller than the glue flap is wide". Also "the trade's way of naming the sides" became "the way of naming the sides given above". |
| 14 | Not explained: `l`, `<<` on a layer, `#{}`, `apply { }`. | Each explained where it first appears. |
| 15 | The `creaseLines` explanation: "two more lines in it" reads as two lines of code; "each starts and ends at a slot" is false at the blank's two ends; the `if` isn't explained. | The reviewer's wording, nearly as given. |
| 16 | The thickness drawing: the "150 inside" line ran wall to wall with ticks and looked like a divider in the box. And the harder rule, two calipers for the height, has no picture. | **Taken in part.** The line is lighter and has arrowheads. **No picture was added for the height rule:** the post says no page read gives a reason for the doubled height and marks its explanation as its own reading. A section drawing of flaps lying over each other would show that reading as a fact of how board folds. |
| 17 | "Each of these is one edit": the third carton is a new file and three numbers, and "copy `large.pathogen`" doesn't say how. | "Each of these is a small change." The third carton: **Duplicate** in the file's menu, which makes `large-2.pathogen` at the end of the program list (docs/workspace-files.md). |

## COULD

| # | Finding | What was done |
|---|---|---|
| 18 | The flaps drawing: the right-hand label was as wide as the box above it, there was more room below the labels than above the boxes, and nothing showed that the inner flaps lie underneath. | All three: "Outer flaps: 100 each, meeting"; the page 14 shorter; the inner flaps' two edges as dashed lines on the right, in a layer `under`. The caption says what the dashed lines are, and `check-carton.ts` checks where they are. |
| 19 | "its size from crease to crease": the last panel has a crease on its left only. | "(the last panel's runs from its crease to the cut edge)". |
| 20 | One word for two things: `board` is a row of the table in the kit, and a layer in the program, where the row is `flute`. | Renamed in both programs and the kit: the row is `board` everywhere, the layer is `sheet` and its style `sheetStyle`. The three one-file drawings keep their `board` layer: they have no table. |
| 21 | The third screenshot showed `main.pathogen` in the editor beside the larger blank. | Retaken with `large.pathogen` open, so the code beside the drawing is the drawing's. |
| 22 | "the numbers that matter most are the ones a form can't know in advance": the form does ask for the thickness and the glue flap. | "the box plant's own allowances". |
| 23 | The Precision step: that setting goes back to **Match workspace** at every export, where Drawing only is kept. | "Set it at each export: unlike Drawing only, it isn't kept for the next one." |

**22 taken, 1 taken in part (16).**

## What the page check found on its own

`b6/verify-post.ts`, written the same day by a second agent from part 5's, failed four of
109 checks on the first draft. Two were the review's findings 1 and 2. The other two:

| Found | What was done |
|---|---|
| Two listings were not runs of a file's lines: the first left out a two-line comment of `01-body.pathogen`, and `let flap` and `let open` are 66 lines apart in `02-flaps.pathogen`. | The first listing shows the comment. In the sample `open` now sits under `flap`. |
| The link on `define ViewBox` went to `/docs#layers-viewbox`, which the docs page doesn't have. | `/docs#viewbox-viewbox`. |

It also reported what a reader would trip on that no check covers:

| Seen | What was done |
|---|---|
| Open in Playground named the workspace "The blank for a shipping carton that holds 300 by 200 by": the program's first comment line, cut where the line ended. | The comment's first line is a whole phrase: "A carton's blank: 300 by 200 by 150 inside, B flute." |
| Both programs' exports are offered under one file name. | The post says to give each its own as you save it. On the backlog under "A program picker in the Export modal". |
| "The drawing leaves as SVG or PDF": the dialog offers PNG too. | "SVG, PDF or PNG". |
| The New Workspace card says "4 files in 2 folders" and has no row for `pathogen.json`; the post's panel says "5 files". | On the backlog. Nothing is lost: the workspace has the file. |
| A dot before a row of the program list that the alt text didn't mention. | In the alt text. |
