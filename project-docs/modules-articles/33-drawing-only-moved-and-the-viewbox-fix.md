# 33. Your answers on note 32: Drawing only moved, the forms reset, the ViewBox fault fixed

2026-12-18. Nothing here is committed.

## Your answers

| You said | Done |
|---|---|
| "Let's move this option into 'Advanced export settings'" | Drawing only is the first row of Advanced Export Settings, there while SVG is the format. Added: the dialog opens with that section open when Drawing only is on from an earlier export of the same workspace, so the reason the legend and the branding line are gone is on the screen. |
| 1. "Let's go with a… we should be resetting the forms in the export workflow each time a user moves from one workspace to another" | Kept from one export to the next of a workspace: the format, Drawing only, the PNG's scale and transparency, the PDF's page size, units, margins and bleed. In another workspace the dialog starts from its defaults, with the advanced section closed. Before, these carried from workspace to workspace until the page was reloaded. |
| 2. A hidden layer left out: "fine for now" | As built. |
| 3. "The copy here is approved" | Unchanged. |
| 4. The ViewBox fault: "Yes, let's fix this now" | Fixed. Below. |

## The ViewBox fault

| | Before | After |
|---|---|---|
| The Export dialog's preview, `define ViewBox(-100, -50, 200, 100)` | half the drawing, the background over the upper left only, the branding line outside it | the whole drawing in its own frame |
| The SVG file | `viewBox="0 0 200 100"`: a quarter of the drawing in the frame | `viewBox="-100 -50 200 100"`, as the command line's file |
| PNG, PDF | drawn from the same cut frame (not downloaded before the fix) | whole, measured from the downloaded files |
| A snapshot's stored drawing and card | framed from 0 0 | framed from the canvas's corner |
| A thumbnail and the larger picture | framed from 0 0 | the centred square, and the whole canvas |
| Set Thumbnail | its square and its limits counted from 0 0 | from the canvas's corner |
| A drawing whose ViewBox starts at 0 0 | | character for character as before (the box's ordinary SVG, 21,675 characters) |

**How:** the preview records where its canvas starts on its background rectangle, and every copy keeps that rectangle. One function reads it (`canvasOrigin`, `playground/utils/svg-snapshot.ts`), and each copy frames itself from it. A stored snapshot keeps the rectangle too, so exporting an old snapshot now gives the whole drawing.

**Left:** snapshots and thumbnails made before the fix keep their cut pictures until they are made again.

## Found on the way

- **Part 4 has two programs in one workspace.** Drawing only, turned on for the cut file, is still on when the sheet to print is exported as an SVG. The post and the docs now say to turn it off again. This follows from keeping the choice for the workspace; keeping it for each program would avoid it. Put to you as a question, and your answer, 2026-12-19: "Let's add this as an item to the backlog since it will require us to determine a means of persisting this state." It is on the backlog, under "An SVG export of the drawing alone, for a machine". The same day you said to commit and push all of this work.
- **The Advanced section stayed open** after the forms were reset for another workspace (the browser check found it). The reset closes it.
- **A new workspace's first save** would have counted as another workspace and reset the form (the code review found it). It doesn't.

## Files

`playground/utils/svg-snapshot.ts`, `export-chrome.ts`, `svg-export-size.ts`, `export-drawing-only.ts`; `playground/services/thumbnail-service.ts`; `playground/components/export-modal.ts` and `.css`, `thumbnail-crop-modal.ts`, `views/workspace-snapshots-view.ts`; two comments in `utils/svg-origin.ts` and `views/admin-moderation-view.ts`. Tests: `tests/svg-export-size.test.ts`, `tests/playground-thumbnail-capture.test.ts`, `tests/export-drawing-only.test.ts`. Docs: `docs/exporting.md`. The browser check, its screenshots and both reviews: `project-docs/export-drawing-only/`. Gallery: `website/bbwp/2026-12-18-19:30:00--modules--export-drawing-only-v2.bbwp.html` (the first version's page is kept beside it).

## Checks

All on the last build of the dev site, 2026-12-18.

| Check | Result |
|---|---|
| The dialog and the copies in a browser, both themes (`project-docs/export-drawing-only/verify-drawing-only.ts`): the row in its new place, the reset between two workspaces in one page, and for a ViewBox at -100 -50 the dialog's preview, legend, grid, SVG, PNG and PDF files, a snapshot, a thumbnail and Set Thumbnail | 123 of 123 |
| The box's ordinary SVG against the file from before the ViewBox fix | the same 21,675 characters |
| The Drawing only file against the command line's, for the box and for the ViewBox at -100 -50 | the same elements, attributes and frame |
| Unit tests: the strip (13), the frame's corner and the branding line (in `tests/svg-export-size.test.ts`), the thumbnail's frames (in `tests/playground-thumbnail-capture.test.ts`) | all pass |
| The box post on the dev site (`b5/verify-post.ts`), opening Advanced Export Settings to reach the checkbox | 103 of 103 |
| Part 4 on the dev site (`b4/verify-post.ts`) | 44 of 44 |
| Full suite | 360 files, 12,462 tests pass |
| Links | 2,240 checked, 0 broken |
| Writing review, second round | 3 should, 3 could: 5 taken, 1 left out of the docs |
| Code review, second round | nothing serious; 6 smaller: 4 fixed, 2 left, with reasons (`project-docs/export-drawing-only/reviews.md`) |

Not checked: a new workspace's first save keeping the form (no way found to script the save); a drawing with masks, gradients or text through Drawing only in a browser (unit tests cover what is stripped); the snapshots page's own Export dialog; the workspaces list showing the new thumbnail (the thumbnail was fetched and measured); the review screen's Set Thumbnail, which shifts its drawing to 0 0 itself and was read, not run. `npm run typecheck:playground` still reports the three errors on the backlog, none in a file this work changed.
