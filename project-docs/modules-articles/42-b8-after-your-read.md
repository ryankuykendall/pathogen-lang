# Part 8 after your read

**2026-12-24.** Your answers to the five questions of note 41, and what was done about the fourth.

## Your answers

1. **The post and the print:** "Looks great! It's approved".
2. **The labels:** "Seven is fine, and the choice of lakes is fine."
3. **The emptier foot:** "Go ahead and keep."
4. **The playground faults:** "Yes, let's fix these issues...I have encountered a couple of these issues in my own testing."
5. **Commit and push:** "Let's commit and push once we address the playground issues."

While the picker was being looked at you added: "We might need to update the node package..." There is no later release of the picker's package to update to (0.4.4 is the newest), so the fault is corrected from outside it; the three choices are in `project-docs/export-and-picker-fixes/README.md`.

## What was fixed

Six of the nine faults on the backlog, in the playground itself. The table of before and after, the reasons and the checks are in `project-docs/export-and-picker-fixes/README.md`. In short:

- the Export dialog names the colour a PDF's bleed will be, gives the file's page in its summary line, shows Page size whole, says when a file is written, and draws its number fields' arrows for the dark theme;
- the colour picker's sliders show its colour, and Escape in its field keeps a typed colour.

## What that changed in the post

The post was approved with the old dialog in it, so these are changes after your approval. Each follows the dialog as it now is:

| Where | Before | After |
|---|---|---|
| Setting the Background, step 3 | "…and press Enter: `#f4f1ea`. The row now reads `#f4f1ea`. Then press Escape to shut the picker. Enter comes first: Escape while the field is still being typed in puts the old colour back." | "…in place of what is there: `#f4f1ea`. The row now reads `#f4f1ea`. Press Escape to shut the picker." |
| The file, step 7 | The grey line quoted as one sentence, then "When it does, a unit is a millimetre on paper." | Quoted with its second sentence, "With the bleed and crop marks, the file's page is 31.57 × 43.87 cm.", then "The first sentence is the one to check: 297 units at 29.7 cm means a unit is a millimetre on paper. The second gives a larger page because the file also has room for the bleed and the crop marks, which are the next step." |
| Step 8 | (nothing about the note) | "The note under the box names the colour the bleed will be: it should be the order's, `#f4f1ea`. If it is another colour, close the dialog, set the Background as above, and open Export again." |
| Step 9 | (nothing about a confirmation) | "A line above the buttons says so when the file is written." |
| After the Export picture | "The grey line gives the print's size either way, not the larger page's." | "Ticked, it is 315.7 by 438.7 mm, the page the grey line's second sentence gives" |
| The Export picture | The dialog before the fixes | Taken again, both themes; its alt text reads the new note and line, and no longer names the Cover sheet box, which is below the picture's edge now |

The post's first three steps (set the Background by hand) stay: the dialog now says what colour the bleed will be, but a program still can't set it.

These changes, the docs paragraph and the dialog's own words went through a wording review (8 findings, all taken) and the code through a code review (7 findings, all taken; one in part): `project-docs/export-and-picker-fixes/reviews.md`.

## Committed, pushed and checked

At your word ("Let's commit and push once we address the playground issues"), on 2026-12-24: `3f074a76..980768e2`, five commits.

| Commit | What |
|---|---|
| b726a881 | core: `obj.key = value`; an enum's members are fixed |
| f34e4164 | a post can show a recording |
| 1a750e8c | the Export dialog and colour picker fixes |
| 235ceaf3 | parts 7 and 8 |
| 980768e2 | notes 36 to 42, checks, reviews, backlog, changelog |

Before the push: the full suite, 12,718 passing and one known timing test of the SVG file view that timed out in the full run and passes alone (backlog, "A test that times out when the whole suite runs"); the link check, 69 pages and 2,396 links, none broken; part 8's page check, 165 of 165.

After it, on pathogen.studio (`verify/prod-check.ts`): 28 of 28. Both posts and their pictures are live, the six earlier parts list them, the docs and the playground's changed modules are the new ones, and part 7's recording answers a request for part of itself with 206, which the dev site can't show.

Left out of the commits: your own uncommitted files; the three scan outputs in `project-docs/calc-strictness/`; and the pictures that this session's re-runs of parts 1 to 6's page checks had rewritten, which were put back as committed.

This section was added after the push, so it is uncommitted until the next commit.

## Not fixed

On the backlog (`project-docs/modules/backlog.md`, "Found printing part 8's poster"): a program can't set the Background and the dialog's preview doesn't draw the bleed; the PDF has no TrimBox; a new workspace has "Show grid" ticked; an embed's zoom controls cover a tall drawing's foot; the dev server's three crashes of 2026-12-22, not looked into.
