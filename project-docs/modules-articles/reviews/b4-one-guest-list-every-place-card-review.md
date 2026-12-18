# Review record: "One Guest List, Every Place Card" (B4)

2026-12-17. Content review by the content-reviewer agent (four personas), on the first
draft, before the user's read. Fifteen findings; all taken, and the first changed the sample.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | must | The headline promise broke on the sample: "Add a guest to the list and the sheet has another card", but the list filled the sheet (12 of 12), so a thirteenth guest stopped at the assert. | **Taken, in the sample and not only the words.** The list has eleven guests on a sheet of twelve, so a row added is a card added; the description reads "Change the list and the sheet is drawn again", and the chore's last line ends "while the sheet has a place for it". The assert is still shown: add two. |
| 2 | must | "every kind of file the first series introduced": that series also covered JSON, YAML, GeoJSON, TopoJSON and FOLD. | **Taken.** "four kinds of file", and the four are named. |
| 3 | must | "Put Katarzyna Wiśniewska on the list and the sheet still compiles": as a thirteenth row she tripped the assert; the script had put her in place of a guest. | **Taken.** With eleven guests she is added as the twelfth, in the post and in `quoted-messages.ts` (case 7). |
| 4 | must | "drawn below the page, where nobody would see": the thirteenth card's corner is 462 down a page 480 tall. | **Taken.** "would start 18 units above the foot of the page: a strip of scallops, with its name off the page"; `check-cards.ts` has the sum. |
| 5 | must | The licence: "which allows passing it on" left out the OFL's condition, and the notice belongs in the post. | **Taken,** in the font post's own words: © 2011 Cyreal, Reserved Font Name "Baumans", SIL Open Font License 1.1, "as long as its notice goes with it"; each program repeats the notice; the full text is beside the font in both samples' folders. `verify-post.ts` checks those words against `OFL.txt`. |
| 6 | must | Five claims about the world with no source ("The design is the easy part"; "exported from whatever spreadsheet"; "which a menu or an envelope would want"; "a planner edits"; "makes the paper for"). | **Taken,** each cut or replaced with the reviewer's words. |
| 7 | should | "three short loops": there are four. | **Taken:** "four short loops, one for each layer". |
| 8 | should | The "deckle" message was the sheet's (line 85) under the card sample. | **Taken, by making the message the card sample's:** `quoted-messages.ts` case 11 changes the list of three in sample 2, and the post quotes that message (line 63). |
| 9 | should | "The kit has no font of its own": its two text styles name fonts for the heading. The paper and the heading are layers outside both print and cut. | **Taken.** "The kit's lettering has no font of its own", and a sentence on the layers outside both. |
| 10 | should | `toPathBlock()` and `tall` were never shown; the mirror's geometry was unexplained. | **Taken.** The three lines and one `kit.pair` call are shown, and the flip is explained: over the file's (0, 0), so the mirror lands left of the point. |
| 11 | should | The layers listing repeated two lines; "outline" meant both the cut line and a letter; several terms and one heavy paragraph. | **Taken.** The layers section shows only the group and the cut layer; "cut line" for the edge and "glyph" or "shape" for a letter; "top left corner"; the baseline defined; the arc paragraph split in three, with the `1` and `calc(…)` explained. |
| 12 | should | "Still missing" left out a visitor's copy stopping at `@font`, and that the export has no way to leave a layer out. | **Taken.** Both added. The second was checked in the code first: the export modal reads nothing of the inspector's layer visibility. |
| 13 | should | "make the page taller" gave no number; `define ViewBox` takes expressions and the kit's `rowsHeight` was exported and unused. | **Taken, in the sample.** The page is worked out from the cards (`kit.rowWidth`, `kit.rowsHeight`) and the ViewBox is the page, so a fifth row or a wider card is one change. The blog's pipeline reads the compiled drawing's size, so a worked-out ViewBox publishes as any other. |
| 14 | should | "fewer names need shrinking" on a 170-wide card was unverified. | **Checked and corrected.** The same two names are still wider than the room; "the two long names shrink less". `check-cards.ts` has the check. |
| 15 | optional | Five wordings; name the attribute. | **Taken.** |

## What changed in the samples because of the review

- `data/guests.csv`: eleven guests (Leif Sorensen removed).
- `03-sheet/main.pathogen`: the card's size and the sheet's shape first, then the page worked
  out from them, then `define ViewBox(0, 0, page.width, page.height)`.
- The screenshots were taken again.

## Checks after the revision

`b4/check-cards.ts` (44), `b4/quoted-messages.ts` (12 cases), `b4/verify-post.ts` on the dev
site, `tests/docs-examples.test.ts`, and the link check: results in note 28.

# Second round: the sheet as two programs (2026-12-17, later)

The user's answer to note 28 made the finished project two programs over a shared module
(note 29). The changed sections went to the content-reviewer again, with the first round's
record so that settled points were not raised twice. Twelve findings and nine smaller ones
it listed in a line each; all taken.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | must | Three sentences read as facts about machines: "What a given cutter wants of a line, such as a colour or a width"; "How a cutter finds the corner of a printed sheet is the cutter's business… a mark to help it"; "make its fill white before printing on paper of another colour" (also in `print.pathogen`'s comment), which assumes what a printer does with white. | **Taken.** "One style in the kit, `cutStyle`, sets the cut line's colour and width, so that is the place to change either"; "neither draws anything to line one up with the other"; "set its fill to `none` to export the sheet without it", in the post and in the program's comment. The plan (print, then a desktop laser cutter) stays, as a plan, with "This post has not run it on a machine". |
| 2 | must | "later one word at the top of the program": the word is now in `parts/sheet.pathogen`. | **Taken:** "later one word in the module the two programs share". |
| 3 | should | "three short loops, one for each printed layer": the paper and the heading are printed layers too. | **Taken:** "one for each layer that every card draws into: the lettering, the leaves and the stems". |
| 4 | should | The reason for the shared module came after its code had been shown, and its bullet was seventh in the files list. | **Taken.** Its bullet follows the kit's and ends "Each is said once, there, so the programs can't drift apart"; "The guest list" opens its import with "Two programs draw from this list… and they have to read it the same way". |
| 5 | should | Each export chooses its own size, and nothing said the two must match. | **Taken:** "Export both with the same settings, so the two pages come out the same size." |
| 6 | should | The prerequisites left out One Workspace, Several Files, and "an `import`" is not a kind of file. | **Taken:** "a module", and a sentence naming that post for the two programs. |
| 7 | should | The first listing of `sheet.pathogen` left out its import of the kit, so `kit.rowWidth` came from nowhere; `./` beside `../` explains the path better than "beside it". | **Taken.** The line is shown, and the two paths are explained together. |
| 8 | should | "under a name of its own" gave no reason for the second name. | **Taken,** in the docs' terms (docs/modules.md, "To pass on a name from another file"): "What a module imports stays inside it, so to give the rows to the programs the module exports them, under a second name, `guests`." |
| 9 | should | No picture showed a shrunk name inside its card: the printed sheet has no edges. | **Taken, in sample 2:** its three cards are lettered for three guests, the third Katharina Oberholzer-Brandt, set smaller inside the ticket edge. The caption and "Lettering that fits" point at it; `check-cards.ts` checks two fit and one is wider than the room. The quoted "deckle" message moved from line 63 to 67. |
| 10 | should | "outline" was back as a word for the cut line (settled in round one, finding 11). | **Taken:** "each cut line lands around the lettering it belongs to"; the screenshot's alt text says "cut lines". |
| 11 | should | "A file of some layers is a program of its own… the split is written by hand" would lose a non-programmer. | **Taken:** "A file of only some layers needs a program that draws only those… which layer goes in which program is yours to write." |
| 12 | could | "cut line and all" in The chore; "both files follow each one", though the edge changes only the cut file. | **Taken:** "a card to print and a line to cut it along"; "Both files follow the list and the card's size. The edge changes only the cut file." |
| — | could (nine in a line each) | "the sheet" for both the paper and the module; "the program stops" for two; Open in Playground from the cut embed opens the main; seven files against eight; the 50, 62 and 28 unexplained; the empty band at the top of the cut preview; "the one that letters"; "from a module" in the subtitle; "inspector" unexplained. | **All nine taken:** "come from `parts/sheet.pathogen`"; "both programs stop. This is `print.pathogen`"; a sentence that either embed makes the same workspace, which opens on its main; "eight with `pathogen.json`"; a sentence for the three numbers after the listing; the caption names the band; "`print.pathogen` with this beside it"; "from a kit"; "the preview's list of layers". |

Checked by the reviewer and found right: eight files, eleven guests, three loops, fifteen
lines, the line numbers in the quoted errors, the 18-unit sum, the "Export cut" title, and
part 2's advice on columns.

## Checks after the second round

Results in note 29.
