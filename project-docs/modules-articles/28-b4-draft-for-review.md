# 28: B4, "One Guest List, Every Place Card", drafted for your read

2026-12-17. The fourth post of "A Kit and a Table": a sheet of place cards. Drafted, reviewed
and checked; not committed.

- **Read it:** http://localhost:3000/blog/one-guest-list-every-place-card
- **Post:** `website/blog/one-guest-list-every-place-card.md` (dated 2026-12-23, part 4)
- **Samples:** `website/blog/samples/post67/` (three: one edge in one file; one card three
  ways; the sheet)
- **Review record:** `reviews/b4-one-guest-list-every-place-card-review.md` (15 findings,
  all taken)

## What the post is

The post where the first series' pieces meet: a module, a CSV file, a font file and an
imported SVG drawing in one project.

| Step | Files | What it shows |
|---|---|---|
| 1 | `01-edge.pathogen` | A scalloped edge as a function of a card's size. Asked for scallops about 14 wide, three cards of three widths get 6, 9 and 12 whole ones. |
| 2 | `02-card/` (program, kit, font, drawing) | One card three ways: the kit's scallop, wave and ticket edges. Lettering drawn as outlines from the font file and made smaller when a line is too wide for its card. A sprig from the drawing, placed with its mirror image, in the drawing's own paint. |
| 3 | `03-sheet/` (plus the guest list) | A sheet with a card for each row of the list: eleven guests on a sheet that holds twelve. The cut line is one layer, the printing a group of three. The program stops with a sentence when the list outgrows the sheet. |

## Where it differs from the synopsis you approved (note 20)

| Synopsis | Post | Why |
|---|---|---|
| "Today a designer adjusts ten templates by hand and mail-merges the names." | The chore is the hand-made one, with no claim about how the trade works. | No page was read for this post, so it says nothing about weddings, print shops or cutting machines. |
| "die-cut edges" | "edges for a cutter to follow"; the word "die" isn't used. | The same reason. |
| "a script font" | Baumans, as you chose ("Baumans again"). | It is a display face, not a script; the post calls it "the font". |
| "a count that the sheet holds them all" | The line under the heading ("11 guests on a sheet that holds 12") and a check that stops the program when the list is longer than the sheet. | A count alone wouldn't stop a thirteenth card hanging off the page. |
| "thirty cards over four sheets means four programs" | "Thirty guests on sheets of twelve is three programs." | The sheet in the post holds twelve. |
| not in the synopsis | The page's size is worked out from the cards (`define ViewBox(0, 0, page.width, page.height)`), so a fifth row or a wider card is one change. | The reviewer's point: "make the page taller" with no number is a trap. |
| not in the synopsis | "Still missing" also says: the export has no "this layer only", so the cut line can't leave in a file of its own; a line of lettering is never broken in two; a visitor's copy of the workspace comes without the font. | Each is what a reader would meet first. |

## What the review changed most

The first draft's list filled the sheet exactly, twelve of twelve, so the post's own
promise, "add a guest and the sheet has another card", stopped at the capacity check on the
sample as published. The list now has eleven guests: a twelfth is a card, a thirteenth is
the message. The review also found five unsourced claims about the trade (cut), a wrong
count of loops, and a licence sentence that left out the OFL's condition (now in the font
post's own words, with the notice).

## Checks

| Check | Result |
|---|---|
| `b4/check-cards.ts` | 44 of 44: each edge worked out a second time and compared with the drawings, command by command; no edge outside its card's size; a cut line for each guest in rows of three; every letter inside its card's room; the widths of the eleven names measured by the compiler, and the two that are made smaller; the ornament twice on every card, once mirrored, in the file's green; the font and its licence byte for byte the font post's. |
| `b4/quoted-messages.ts` | 12 cases: the three messages and the warning the post quotes in full and the one it quotes in a sentence are the compiler's; the five changes it tells a reader to try compile. |
| `b4/verify-post.ts` on the dev site | 35 of 35: light, dark and a phone; each embed shows the drawing the build wrote, lettering and all (so the font loaded in the embed); Open in Playground on two samples through to workspaces that draw their lettering from the font file. |
| Part 3 after its series list gained part 4 | `b3/verify-post.ts` 34 of 34. Parts 1 and 2: see the final message. |
| `validate:samples` on post67 | 0 warnings. |
| `tests/docs-examples.test.ts` and the blog tests | pass. |
| Link check | see the final message. |

Not checked: the samples in the VS Code preview.

## For you to weigh

1. **An export of one layer.** The post has to say that the cut line and the printing leave
   in one file: the export writes every layer, whatever the inspector hides. The next two
   posts (a laser-cut box, a carton) are about cut lines and score lines, and will say the
   same unless there is an export of the visible layers, or a file for each layer. Friction
   log 77. Not on the backlog; say if it should be, or built before B5.
2. **Fitting a line of lettering is fourteen lines by hand** (friction log 68). The post
   shows the function whole, which works as teaching. A built-in way to fit or wrap a line
   of glyphs would help anything with names in it.
