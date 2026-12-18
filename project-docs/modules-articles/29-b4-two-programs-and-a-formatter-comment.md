# 29: B4 reworked as two programs; two backlog entries; a formatter comment proposed

2026-12-17, after your answers to note 28. The place card post is reworked, reviewed again
and checked; not committed.

- **Read it:** http://localhost:3000/blog/one-guest-list-every-place-card
- **Review record:** `reviews/b4-one-guest-list-every-place-card-review.md` (second round:
  12 findings and 9 smaller ones, all taken)

## Your answers

| Question (note 28) | Your answer | What I did |
|---|---|---|
| An export of one layer? | No. Show how two entry points do it: one program lays out and decorates the cards, a second holds only the cards' outlines for a laser cutter. Print the sheet, put it in a table top laser cutter, cut. For the laser-cut box, cuts and etchings live in one file and the layer names say which treatment each gets. | The finished project is two programs (below). Nothing about export was built or put on the backlog. The box post (B5) will keep cuts and etchings in one drawing, told apart by layer names. |
| Fitting or wrapping lettering on the backlog? | Yes; text layout is a much larger effort for later. | Backlog entry "Fitting and wrapping a line of lettering" (Language), with your words that it is the first tool of a larger effort. |
| (new) Something like `prettier-ignore`? | A question, with "might be something useful to land for this release". | Recommended. Backlog entry "A comment that tells the formatter to leave a statement as written". Not built: two choices are yours first (below). |

## The finished project, before and after

| | Before (note 28) | After |
|---|---|---|
| Programs | `main.pathogen`: printing and cut line in one drawing, in separate layers | `print.pathogen`: lettering, ornament, heading, no cut line. `cut.pathogen`: the eleven cut lines and nothing else, fifteen lines long |
| What they share | (one program) | `parts/sheet.pathogen`, a second module: the guest list's import, the card's size, the counts, the edge's name, the page, the check that the sheet holds the list, each card's corner |
| The check | `Error: Line 76 …` in the program | In the module, so both programs stop with one message: `parts/sheet.pathogen line 41 … imported from print.pathogen line 5` |
| Changing the edge, a row, the card | One line in the program | One line in the module; both files follow |
| Getting two files out | Not possible; said under "Still missing" | Choose each program with the chip beside the zoom controls and export: the dialog reads "Export cut" for the second |
| Sample 2 (one card three ways) | Three cards, all "Ada Okafor" | Three guests; the third, Katharina Oberholzer-Brandt, is set smaller inside its edge (the review's point: nothing showed a fitted name inside a card) |
| Screenshots | Two (files, guests) | Three (files, guests, the cut program chosen) |
| "Still missing" | "The cut line and the printing leave in one file" | "A file of only some layers needs a program that draws only those", and "neither draws anything to line one up with the other" |

The one-program sheet is kept in `b4/03-sheet-as-one-program/main.pathogen`.

## What the post says of the cutter, and what it doesn't

You described the plan: print, then a table top laser cutter. The post states it as the plan
the two files serve, and says "This post has not run it on a machine". It makes no claim
about what a cutter needs: no page was read. The reviewer found three sentences that still
read as facts about machines, and they are gone.

One thing the post says plainly under "Still missing": the two files share a page and every
card's place on it, and neither draws anything to line the cut up with the print. Marks that
both programs draw from the shared module would be a few lines; I didn't add them, since
what marks a cutter's software wants is a fact about a machine.

## The formatter comment: recommended, and two choices

The case is real: the cross-stitch heart was made eleven squares wide so its rows stay one
to a line, and a kit call was redesigned to stay on one line. You said no to a rule that
keeps lists one to a line; a comment is the author saying so case by case, which is better.

It looks small to build. The formatter already keeps a comment with the statement after it,
and already prints a statement from its own source in one case, so "the statement after this
comment, as written" has a place to go. The work is docs first, the formatter, tests, and a
try in each place the formatter runs (`format:samples`, the playground, VS Code).

Two choices before I build it:

1. **The comment's words.**
   1. `// format-ignore` (my pick: plain words, and not another tool's name)
   2. `// prettier-ignore` (the one people know, but Prettier is not our formatter)
   3. something else
2. **Its reach.**
   1. the next statement only, as Prettier's (my pick: it covers the list-as-a-picture case
      and can't be left on by accident)
   2. a pair, off and on, around a run of statements
   3. both

And one rule to settle with it: when may a published sample use it? My suggestion: where the
layout carries meaning (a motif, a table of numbers laid out as a table), not to avoid a
wrap the formatter chose.

## Checks

| Check | Result |
|---|---|
| `b4/check-cards.ts` | 52 of 52 (was 44): adds the two programs' drawings on one page, the cut file holding only cut lines, `cut.pathogen` with no number of its own, sample 2's fitted name |
| `b4/quoted-messages.ts` | 12 cases; each change is made and both programs compiled |
| `b4/verify-post.ts`, dev site | 44 of 44 (was 35): light, dark, phone; four embeds equal to the compiled drawings; Open in Playground on the one card and on both of the sheet's embeds (each makes the same workspace, which opens on `print.pathogen`); the second program chosen with the chip; the Export dialog's title read |
| `validate:samples` post67 | 0 warnings |
| docs and blog sample tests | 4 files, 159 pass |
| Full suite (`npm run test:run`) | 359 files, 12,271 pass |
| `check-links` | 2,197 links checked, 0 broken |

Not checked: the VS Code preview, and an export's bytes (the dialog's title was read; no
file was exported and opened).

## Open

1. Your read of the post, then the commit; and when to push (four commits from earlier
   today are on main, not pushed).
2. The formatter comment's words and reach, and whether to build it before the box post.
