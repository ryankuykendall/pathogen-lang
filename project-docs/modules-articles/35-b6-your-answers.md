# 35: B6 after your answers: the gate audited, the section drawn, the export named

2026-12-21, later. Your answers to note 34's questions 1 to 3, and what was done. Nothing is
committed. The `calc()` work you answered in the same message is in
`project-docs/calc-strictness/` (notes 03 to 05).

- **Read the post:** http://localhost:3000/blog/a-carton-from-three-numbers
- **The new section in it:** "A check you can look at"

## 1. The loosened sample gate: audited, and no older sample touched

Your answer: "It would be beneficial to do an audit of the update on our existing examples,
but I want to be careful about modifying older samples if we identify new or previously
unseen collisions."

The rule (2026-12-20): a text that lies wholly inside a shape's fill, and touches none of
its stroke, is a label on that shape and not a collision.

`validate:samples` has two new options for this: `--labels` lists each text the rule passes
that the area test alone would have flagged, and `--no-previews` checks without writing a
file. The audit was one run of both over every post, summarised by
`b6/label-rule-audit.ts` (its list of every text: `b6/label-rule-audit.json`).

| | |
|---|---|
| Drawings read | 357, every post |
| Texts the rule passes that the old test flagged | 212, in 31 drawings of 14 posts |
| Of those, the carton post's own | 26, in 3 drawings |
| In older posts | 186, in 28 drawings of 13 posts: 1, 2, 3, 4, 5, 6, 9, 10, 11, 16, 22, 24 and 41 |
| Older drawings that now have no warning at all | 6: five in post 24 (`harmonies-blueprint`, `harmonies-wheel`, `methods-radial`, `variant-b-radial`, `variant-b3-slim-wedges`) and one in post 41 (`06-medallion-kit`) |
| Older drawings that still have other warnings | 22 |
| Every other post | No text affected |

What the 186 are, from the audit's list (each shape with the first six texts on it): a
name on a card or a chip ("primary" on `chip1`), a line of code on a code panel's
background (`let c = #cc0000;` on `after-code-bg`), a legend's entries on its panel, a
title on a hub, a number on a wedge, a box's words in a flow diagram. I saw none that
looks like a collision the old test was right about, and I did not open the drawings
themselves. What the rule can't judge is contrast: a label that is hard to read on its
shape passes like any other.

**Nothing was changed in any older sample,** and none needs changing on this evidence. If
you want a second pair of eyes on the six drawings that went clean, their previews are in
`website/blog/samples/post24/previews/` and `post41/previews/`.

## 2. The height-rule picture: drawn, as a third program

Your answer: "draw it with a caption saying it is one way to see it… you can always add a
new file to the project and spin the cross-section drawing as a way of adding visual
diagnostic checks for a users projects. That is something that I would do."

`section.pathogen` is the carton project's third program: a section through a top corner
of the closed box, ten times its size, for one board of the table. The post has a new
section for it, "A check you can look at", after the second carton.

| | |
|---|---|
| What it draws | The side wall and the outer flap as one folded piece of board; the inner flap under the outer one; the two creases, dashed red; the corner of the room that was asked for, dotted blue |
| What makes it a check | The dotted corner is placed from the board's two allowances, not from its thickness. For a row on the kit's rule the dots lie on the board's faces. For C flute they sit 0.4 and 0.75 inside the room: that row's box is 0.8 longer and wider and 1.5 higher than asked, which is what the post's "What to know first" says. A row whose dots fell inside the board would be a box too small |
| How it is framed | Caption: "One way to see the rule, not a measurement of a real box". The text says what the picture assumes (a wall folds about the middle of its thickness; a closed end about the middle of the two flaps lying there) and "Nobody has checked it against a box" |
| The kit | Unchanged. The section program is about 100 lines of its own and reads the table through `kit.boardNamed` |

The rest of the post follows: three programs where it said two, the file tree and the
program list in the screenshots (retaken), `pathogen.json`'s listing, a "Check another
board by eye" line under "Change it", and "Every program that uses that row follows: here
that is `main.pathogen`, and `section.pathogen`".

## 3. The export's file name: built

Your answer: "could we just output the name of the project (slug from the url) plus the
root name of the program file… `${workspaceSlug}--${programRootFileName}`".

**As it now stands, after your second answer** ("let's make this consistent with what we
just decided with multiple program exports where we name it something like:
`${workspaceTitle} -- ${path} -- ${filename}`… Where we would drop `-- ${path}` if the file
is in the root of the workspace"): one rule for every export of a program.

| Workspace | Before today | Now |
|---|---|---|
| One program, `main.pathogen`, workspace "Gear train" | `Gear-train.svg`, or whatever the legend's Name field held | `gear-train--main.svg` |
| Several programs, exporting `main` | `Cartons.svg` | `cartons--main.svg` |
| The same, exporting `large` | `Cartons.svg` again | `cartons--large.svg` |
| A program in a folder, `tries/large.pathogen` | `Cartons.svg` | `cartons--tries--large.svg` |
| A folder in a folder, `tries/small/large.pathogen` | `Cartons.svg` | `cartons--tries--small--large.svg` |
| An address with no slug (`/workspace/<id>`) | `Cartons.svg` | `Cartons--main.svg`: the workspace's name stands in |
| The legend's **Name** field changed to "Final" | `Final.svg` | No effect on the file: it is the legend's title |
| An export from a snapshot | The snapshot's name | Unchanged: the snapshot's name |

For SVG, PNG and PDF alike. Three readings of your template that I took, each easy to
change:

1. **`workspaceTitle` is the slug in the address** (`cartons`), as you chose earlier the
   same day ("slug from the url"), not the title as typed (`Cartons`).
2. **No spaces round the `--`,** as in the address itself (`cartons--<id>`).
3. **A workspace with one program follows the rule too** (`gear-train--main.svg`). That is
   what "consistent" asks for, and it changes the name every one-program export has had
   until now.

The first version of this, built earlier in the day, wrote a folder into the program's
part with a hyphen (`cartons--tries-large.svg`). The review of the docs paragraph pointed
out that a program named `tries-large.pathogen` would get the same name; a part of its
own for the folder ends that.

`playground/utils/export-file-name.ts`, 21 tests, a paragraph in docs/exporting.md ("The
file's name"), and the post now gives the two names where it told readers to rename.

## Two things the page check turned up, both dealt with

| Seen | What was done |
|---|---|
| The post tells a reader to close the eye beside `notes` before exporting. The section's text layer was also named `notes`, so choosing `section` afterwards showed it with none of its words | The section's text layer is `words`, with a comment saying why |
| **Open in Playground** under the section opens the project on its first carton, and the post didn't say so | A sentence there: choose `section` in the chip |

## Checks

| Check | Result |
|---|---|
| `b6/check-carton.ts` | 1,351 of 1,351 (112 new: the section as published, and for the E flute and C flute rows; a copy with the inner flap drawn 3 too low fails 12 of them) |
| `b6/quoted-messages.ts` | 15 cases: 5 messages, 10 changes that compile (two new: the section as it is, and with C flute) |
| `b6/verify-post.ts`, dev site | 144 of 144 (112 before the section): five embeds; three programs in the card, the workspace, the chip and the post's own counts; the new listing; the section's numbers; choosing `section` in the chip; each program's export under its own name; the six screenshots served byte for byte |
| Part 4's page check, whose workspace has two programs and so the new file names | 44 of 44 |
| `validate:samples` post69 | 0 warnings, six drawings |
| `tests/playground-export-file-name.test.ts` | 21 of 21 (the one rule) |
| Full suite | 364 files, 12,621 pass. One timing test, `tests/playground-svg-file-view.test.ts`, timed out in three of about ten full runs that day and passed in the rest and alone; nothing here touches it (on the backlog) |
| `check-links` | 2,284 links, 0 broken |

Not checked: nothing was cut or folded. The VS Code preview was not opened. Parts 1, 2, 3
and 5 were not run again after the export's name changed: each has one program, so its
file names are as before.

## For your approval

1. **docs/exporting.md, "The file's name",** and one clause each in that page's snapshot
   paragraph and docs/snapshots.md. Reviewed the same day (8 findings, all taken:
   `reviews/export-file-name-docs-review.md`), and you approved it. **It was then rewritten
   for the one rule** you asked for afterwards, so the paragraph as it stands is new text
   again; it is at the end of that review record.
2. ~~The folder case in the export's name~~: you said to keep it.
3. **The six older drawings that now pass clean:** leave as they are?
