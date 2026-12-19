# 32. Your answers on note 31, and "Drawing only"

2026-12-18. Nothing here is committed.

## Your answers

| Question (note 31) | Your answer | Done |
|---|---|---|
| 1. An SVG export of the drawing alone | "Let's go with B for this for the time being": a "drawing only" choice in the SVG export | Built on the dev site. Below. |
| 2. The new paragraph in part 4 | "Keep it." | Kept. Its last two sentences now point at Drawing only, since the fix it described by hand has a checkbox. |
| 3. The docs changes in `docs/path-blocks.md` | "Approved." | Unchanged since. They go in with the box post's commit. |
| 4. Should every boolean result be wound one way | "Let's put this on the backlog to revisit… I need to have some diagrams and more context" | On the backlog, with your words and a list of what to bring next time: diagrams of one shape drawn both ways, before and after `offset` and `difference`, and a count of the programs a change would touch. |
| The bugs | "let's make sure to add those to the backlog" | The three from the box post were there. Six more added (below). |

## Drawing only

A checkbox under **Format** in the Export dialog, shown while SVG is chosen.

| | Without it (as before) | With it |
|---|---|---|
| Background rectangle | in the file | not in the file |
| "Created in pathogen.studio" | in the file | not in the file |
| Legend, grid | if turned on | never; Include legend is hidden and Show Grid is off |
| Embedded fonts | about 14,000 characters, for the branding line | none |
| A layer's element | `data-layer-name="cut"` | `data-layer-name="cut" id="cut"`, a child of the `<svg>` |
| A layer hidden in the inspector | in the file, marked not displayed | left out |
| The box post's file | 21,675 characters | 6,861 characters |

PNG and PDF are unchanged, and so is an SVG exported without the box.

**See it:** the gallery page `website/bbwp/2026-12-18-18:30:00--modules--export-drawing-only.bbwp.html` (five screens, light and dark), or the dialog itself on the dev site.

**Files:** `playground/utils/export-drawing-only.ts` (the strip), `playground/components/export-modal.ts` and `.css` (the checkbox), `tests/export-drawing-only.test.ts`, `docs/exporting.md` ("Drawing only", and one sentence under "Branding"), and `project-docs/export-drawing-only/` (the browser check, its results, the screenshots, the two reviews).

**The two posts:** the box post tells a reader to turn it on and shows the whole file; its two paragraphs about deleting the rectangle and the text by hand are gone, and "Still missing" now says a PDF, which can set a real size, still carries both. Part 4's paragraph ends with Drawing only.

## Choices I made, for you to change

1. **The name and its note:** "Drawing only", with "For a laser cutter, a plotter or a cutting machine. With this on, the file holds the layers the preview shows and nothing else: no background, no *Created in pathogen.studio* line, no legend."
2. **How long it lasts:** until the page is reloaded. The other way is off again each time the dialog opens, as Include legend is, so the branding line is never left off by accident.
3. **A hidden layer is left out.** The file holds what the preview shows. Hiding `etch` and exporting gives a file of `cut` alone, which is near the export of one layer you declined.
4. **The preview keeps the canvas's background,** as the PNG's Transparent background does, so pale lines can still be seen.
5. **`id` on each layer's element,** in this file only.

## Found while checking

**A ViewBox that doesn't start at 0 0 is cut in every export.** `define ViewBox(-100, -50, 200, 100)` with a rectangle around 0 0: the workspace's preview shows all of it, the Export dialog's preview shows half, and both SVG files (with and without Drawing only) frame only its lower right quarter. The command line's file is whole. It was there before this change: nothing that copies the preview (exports, snapshots, thumbnails) uses the ViewBox's starting corner. On the backlog as a bug, with where to look. It reaches five places, so it is not fixed here.

Also added to the backlog: stray numbers like `-1.776e-15` from `rotate` at a right angle; the formatter wrapping a call by its number of arguments; `compile:bbwp` printing the default ViewBox; three type errors in the playground in files nothing here changed; a branch of the boolean operations nothing reaches.

## Not built

- **A real size.** The file's width and height are plain numbers, which an SVG reader takes as pixels, so 328 units may open about 87 mm wide. The docs say so and say what to do.
- **Copy SVG** still copies the ordinary export.
- **A storybook entry.** The Export dialog has none today.

## Checks

All on the last build of the dev site, 2026-12-18.

| Check | Result |
|---|---|
| The dialog in a browser, both themes (`project-docs/export-drawing-only/verify-drawing-only.ts`): the row, the preview, the two files, the legend, the grid, the other formats, close and reopen, a hidden layer | 82 of 82 |
| The Drawing only file against the command line's file for the box | the same two elements: path data, colours, widths and the `<svg>`'s size all equal |
| Unit tests of the strip (`tests/export-drawing-only.test.ts`) | 13 of 13 |
| The box post on the dev site (`b5/verify-post.ts`), now downloading both files and comparing the post's listing with the second | 103 of 103 |
| Part 4 on the dev site (`b4/verify-post.ts`) | 44 of 44 |
| Full suite | 360 files, 12,454 tests pass |
| Links | 2,240 checked, 0 broken |
| Writing review | 11 findings (2 must, 6 should, 3 could): 10 taken, 1 in part |
| Code review | no serious fault; 4 smaller: 1 fixed, 1 half, 2 left, with reasons (`project-docs/export-drawing-only/reviews.md`) |

Not checked: a drawing with masks, gradients or text through the browser (the unit tests cover what is stripped from them); the snapshots page's Export; a PNG or a PDF downloaded after the change (the code review read those paths as unchanged); parts 1 to 3's checks, which nothing here touched; `npm run typecheck:playground` is not clean, for the three errors on the backlog.
