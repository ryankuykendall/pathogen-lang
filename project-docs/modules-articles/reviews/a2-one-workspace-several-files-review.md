# Review: "One Workspace, Several Files" (A2)

2026-12-12. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of `website/blog/one-workspace-several-files.md`,
its two samples and its nine screenshots. Twenty-two findings over four messages.
Twenty-one were taken; one was declined, with the reason. The reviewer found no
"library" or "fn" slips, no rung of the synopsis missing, and the samples' drawings
clear of the schematic checklist.

## The roundtable's four

| # | Finding | What changed |
|---|---|---|
| 1 | **Following the tour made `backs/parts/`.** The post said the + menu adds to "the folder you last selected, or the top". It left out the middle case, the folder of the file you're editing, and after the upload that file is `backs/back.pathogen`. The shoot script clicks the ace first; the post never said to. | The + menu's rule is given whole (docs/workspace-files.md "Adding files and folders"). The move's first step is "Click `ace-of-spades.pathogen` in the tree, so the + menu reads **Add at the top**". |
| 2 | **The closing paragraph contradicted the next one:** each card "says… where its pips go", then "Where to go next" sends the reader to `parts/card.pathogen` for the spots. | "Each one names its suit and its rank, and imports the rest, down to the spots where its pips go." |
| 3 | **Three counts didn't match what a reader sees.** "This one stops at five" (the deck ends with seven files); the last caption read as six programs; "Five files import `suits.pathogen`" (a reader has no `backs/`, so their menu names four). | "Beside the two modules there is room for 18. This deck draws four cards and a back." The caption counts four cards and the back, five programs in all. "In this tour five files import `suits.pathogen`: the four cards and the back." Where the folder is first mentioned, the post says the reader won't have it and that the pictures from there on do. |
| 4 | **What an upload refuses was thin,** and the upload shot's alt text put a shortened message in quotation marks. | Two bullets: a file that is too big is left out and listed; an upload past 20 files or 50 MB adds nothing, under "Nothing was added". The alt text describes the message without quoting it. |

## Engineering

| # | Finding | What changed |
|---|---|---|
| UXE-1 | **The `<>` button** shows only on the row you point at, and the docs call it Open in the editor. | "Point at a program and click Open in the editor (the `<>`)". |
| UXE-2 | **On a touch screen only Choose .zip… is offered,** with no drop area. | Said, in the import paragraph. |
| UXE-3 | **"The moved file's own imports are rewritten too"** described something the tour never shows: neither module imports anything. | "A moved file that imports others has its own `./` and `../` paths rewritten as well… `suits.pathogen` imports nothing, so here only the five files that import it changed." |
| UXE-4 | **The queen's crown wasn't centred where its comment says:** it ran from y −12 to 8. `drawTo` puts the block's own (0, 0) at the point given, so it matters. | `m -16 8` is `m -16 10`, in the sample and in the post (the verify script holds the two together). The crown runs from −10 to 10. |

## Instructional design

| # | Finding | What changed |
|---|---|---|
| ID-1 | **"The page shows it first"** read as "at the top of the list". | "Which the page lists before you create the workspace." |
| ID-2 | **The snapshot's picture split one list into two.** | The snapshot is a paragraph before its picture; after it, "Copying and publishing take every file too:" and the bullets. |
| ID-3 | **"A place the module has left"** was hard to parse. | "Cmd+Z in the ace undoes only your own typing there: it can't put back a path the module no longer answers to." |
| ID-4 | **`entryPoints` appeared in the JSON with no gloss.** | "The ace comes first in `entryPoints`, the list of programs in the project's `pathogen.json`". |
| ID-5 | **"Which is all of part 1"** read as if part 1 held nothing else. | "Part 1 covers all three." |
| ID-6 | **"On a phone":** the touch rules hold on any touch screen. | "On a phone or a tablet", as the docs head it. |
| ID-7 | **The note that the reader has no `backs` folder came after the picture.** | Moved to where the folder is first mentioned. |

## Product

| # | Finding | What changed |
|---|---|---|
| PM-1 | **The reviewer, and View source, see every file,** even a module no program imports (docs/publishing.md). The warning a reader most needs before publishing. | A bullet: "Every file goes public, even a module no program imports. Delete anything you don't want seen before you submit." |
| PM-2 | **Say that `pathogen-lang Deck` compiles the ace and VS Code lists the same five programs.** | **Declined.** The docs say it, but the npm package and the `.vsix` that read a project of several files aren't released (note 143), and the plan holds the CLI and VS Code post until they are. A reader who installed today's package would find it false. The post links the Projects page and stops there. |
| PM-3 | **A workspace started from a snapshot opens on its main,** not on the program the snapshot drew. | In the snapshot's caption. |
| PM-4 | **"Part 5 says why"** held back a reason that takes one clause. | "Since many fonts' licences allow using them but not passing them on. Part 5 shows what a visitor sees in their place." |

## Design: the nine screenshots

| Shot | Verdict | What changed |
|---|---|---|
| three-parts, program-list, add-menu | Fine. | |
| upload, move-done | The site's header is in these two and not the others. Live with it: the message sits over the header. | Nothing. The script checks that the message hides the account's name. |
| move-menu | The last tab is cut ("bac"). Live with it. | Nothing. |
| phone | **Retake:** the card's foot was cut off. | The phone's window is a phone's height (844, was 720), and the script taps Fit. The card's last few pixels still sit under the zoom bar, which is the page's layout. |
| project-card | **Retake:** about 500 px of empty page on each side made its text half the size of the other shots'. | Cropped to the section and its buttons. |
| snapshot | The viewer's zoom bar sits on the card's bottom edge: the product's layout, not the shot's. | Nothing in the post. Noted in the friction log. |

## The user's read (2026-12-12)

"The post looks great", with three things.

| # | What the user said | What changed |
|---|---|---|
| U-1 | **"When I click on seven-of-diamonds.pathogen or ten-of-clubs.pathogen in the mini-workspace file picker, I do not get to see the rendered version of those programs. Is that a gap we plan to address?"** | Addressed, in the embed itself, for every sample with several programs (post A1's wreath too). Opening a program in the file list shows its drawing; a module or a data file leaves the preview where it was. No new control, so no mockup round; the gallery has the built screens (`blog-sample-draws-the-program-opened`). Unit tests, and `verify/embed-programs/` on the dev site (15 checks). The first sample's caption now ends "open another card and the preview draws it". |
| U-2 | **"It would be great to make the queen look more queen like."** | Redrawn: a queen from the waist up (hair, a face, a crown, a gown with a belt), and the same again upside down, as a court card has it. Six layers in a group. The program went from 45 lines to 134, so the post now says she is the longest program in the deck and that a reader needn't read her to carry on. `a2/sync-queen-listing.ts` writes the listing from the sample. |
| U-3 | **The queen's code length is fine; the docs keep "fn".** | Nothing to change. The length was approved at 45 lines; it is flagged again at 134. |

## After the review

All nine shots were taken again, light and dark, by the script. Each run ends by
comparing the workspace's seven files with `02-deck`: they match.
