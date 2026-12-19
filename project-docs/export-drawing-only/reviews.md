# Drawing only: the two reviews, and what was done with each finding

2026-12-18. The change: a **Drawing only** checkbox in the Export dialog for SVG (docs/exporting.md "Drawing only"), from the user's answer to the box post's question 1 ("Add a 'drawing only' choice to the SVG export… for the time being").

## Writing review (content-reviewer)

Scope: the new docs section and the sentence under "Branding"; the changed paragraph and listing in the box post; the changed paragraph in part 4; the dialog's note. 11 findings: 2 MUST, 6 SHOULD, 3 COULD. All four links it was asked about resolve.

| # | Level | Finding | Done |
|---|---|---|---|
| 1 | MUST | The docs' size paragraph sent a reader to the PDF's Match artwork for an exact size. A PDF carries the background and the branding line, so that undoes the section. The box post's "Still missing" said the same with no warning. | **Taken.** Both now say the PDF carries the two and is for checking a size on paper, not the machine's file. |
| 2 | MUST | "so an editor such as Inkscape shows a layer named `cut`": the code sets `id` on a `path`, and an Inkscape layer is a group with Inkscape's own attribute, so `cut` would show as an object. | **Taken.** The sentence no longer names Inkscape or says "layer" of what an editor shows: "whoever opens the file can find the lines of a layer named `cut` by that name". |
| 3 | SHOULD | "One element for each layer … carries the layer's name twice" has exceptions: a text layer gives several elements with the `id` on the first; a group layer is a `g`; the unnamed layer gets no `id`. | **Taken.** The bullet says which element each kind of layer gives, and that a layer you named has `id` on its first element. Not said: a name a definition already uses gets no `id` (rare, and a test covers it). |
| 4 | SHOULD | The size paragraph: say whose numbers, say that 87 mm is not what was meant, and how to put it right. | **Taken:** "meant as 328 mm may open about 87 mm wide, a little over a quarter of its size… set its width to 328 mm, or scale it by 3.78 (96 ÷ 25.4)". |
| 5 | SHOULD | The box post says "This is all of it", and the file starts with an `<?xml …?>` line the listing left out. | **Taken.** The line is in the listing, and the post's check compares it with the file's first line. |
| 6a | SHOULD | Part 4: "Export both with the same settings" now sits before a paragraph that says to turn on Drawing only for one of them. | **Taken in part.** The paragraph says "for that file alone" and that it doesn't change the page's size. The earlier sentence is left as it was. |
| 6b | SHOULD | Part 4: "two things besides the program's layers, which the export adds": "which" attaches to "layers". | **Taken:** "Besides the program's layers, an exported SVG holds two things the export adds". |
| 7 | SHOULD | A text layer is still `text` that names its font; a machine's software may set it in another font or pass over it. | **Taken.** One sentence, with the link to Text to Path Conversion. |
| 8 | SHOULD | The dialog's note shows while the box is unchecked, so "the file holds your layers and nothing else" reads as true of every export; and it doesn't say a hidden layer is left out. | **Taken:** "With this on, the file holds the layers the preview shows and nothing else: …". |
| 9 | COULD | "Every export carries…" two lines before its exception. | **Taken:** "Every export but one carries…". |
| 10 | COULD | The comparison with `--output-svg-file`: "the same kind of file" is the right hedge. Two real differences: no `<?xml` line from the command line, and the dialog always writes `viewBox="0 0 W H"`, where the command line keeps the ViewBox's starting corner. The second may be a fault in every export. | **Words kept. The fault is checked in the browser and on the backlog** (see the check's results). |
| 11 | COULD | Box post, "What to know first": "says how the size is kept when the file leaves", where "Still missing" says it isn't kept. | **Taken:** "says what happens to the size". |

### Second round, after the user's answers

The checkbox moved into Advanced Export Settings, and the dialog's settings are kept for a workspace and start again in another. Scope: the four sentences that changed. 3 SHOULD, 3 COULD.

| # | Level | Finding | Done |
|---|---|---|---|
| 1 | SHOULD | "with the format and the PNG and PDF settings" overstates what is kept: the legend, the grid, Precision and the PDF's Artwork, Detail and Cover sheet are set again at every export. | **Taken:** "the format, the PNG settings and the PDF's page size and margins", and a sentence on what is set at every export. |
| 2 | SHOULD | Part 4 has two programs in one workspace, so Drawing only, turned on for the cut file, is still on when the print file is exported as an SVG. | **Taken** in the post ("turn it off again before you export the sheet to print as an SVG") and in the docs ("That holds for every program in the workspace"). Put to the user: whether the choice should be kept for a program, not a workspace. |
| 3 | SHOULD | The docs' one sentence on what Advanced Export Settings holds named the grid only. | **Taken:** it names Drawing only, the grid and Precision, each with its link. |
| 4 | COULD | The section opens by itself when Drawing only is kept; the page didn't say. | **Taken.** |
| 5 | COULD | Two exceptions to "starts from its defaults in another workspace": the snapshots page has its own dialog; choices made in a workspace not yet saved carry to the next one opened. | **Not in the docs.** The second follows from not resetting at a first save, which the code review asked for. |
| 6 | COULD | Name the new use in the list of formats at the top. | **Taken.** |

## Code review (code-reviewer)

Read-only, of `playground/utils/export-drawing-only.ts`, the dialog's changes and the tests. No serious fault. Checked and found clean: an SVG without the box, a PNG and a PDF are as before; the dialog's state through format switches, the box, the legend, the grid, and closing and opening; the strip against fragment, group, text and marker-scope layers; the Precision setting; the markup.

| # | Finding | Done |
|---|---|---|
| 1 | The strip left other attributes the preview keeps for itself: `data-orig-mask` and `data-orig-clip-path` on a layer whose mask or clip path is switched off in the inspector, and `data-…-def` and `data-fragment-layer` on the definitions. | **Fixed,** with a test: twelve attributes are removed, on every element. An ordinary export still carries them, as it did. |
| 2 | A legend whose width was dragged loses that width when Drawing only is turned on and off again. Its position is kept. | **Withdrawn by the reviewer** in the second round: the width comes from the scale factor, which the drag changes and the rebuild keeps. Nothing to do. |
| 3 | A hidden layer's own definitions (its mask, its gradient) stay in the file with nothing using them. | **Left.** Nothing dangles, and a machine's software ignores definitions nothing uses. |
| 4 | The grid's colour stays live while Show Grid is disabled, and the note wasn't tied to the checkbox for a screen reader. | **Half.** Both new notes are tied to their checkboxes with `aria-describedby`. The colour input has no disabled state; changing it while the grid is off does nothing and is kept for when it is back. |
| Tests | Asked for: a switched-off mask, `display: none` among other declarations and oddly spaced, a namespaced attribute through the `id` move, and tests of the dialog's state. | **The first three added** (13 tests). The dialog's state is checked in the browser (`verify-drawing-only.ts`: F, G, H, I), not by a unit test. |

### Second round: the ViewBox fix, the reset between workspaces, the move

Read-only again. Nothing serious.

| # | Finding | Done |
|---|---|---|
| 1 | A workspace not yet saved has no id; its first save gave it one, which counted as another workspace and reset the form in the middle of a session. | **Fixed:** going from no id to an id is not a reset. The cost, accepted: choices made in an unsaved workspace carry into the next workspace opened. |
| 2 | "The same workspace" holds within one dialog: the editor and the snapshots page each have their own. | **Left,** and the docs don't claim otherwise. |
| 3 | The grid's checkbox named its note for a screen reader while the note was hidden, so "Off while Drawing only is on" would be read out on an ordinary export. | **Fixed:** the checkbox names the note only while it shows. |
| 4 | The legend snapped from the canvas's corner while the grid's lines count from the drawing's 0 0, so with a ViewBox starting at -105 a snapped legend would sit off the lines. | **Fixed:** the corner is added before rounding and taken off after. |
| 5 | `canvasOrigin` falls back to the element's own `viewBox` when it has no background rectangle, which would be wrong for a zoomed preview without one. The store's `viewBoxOriginX/Y` could be preferred for live exports. | **Left.** The preview's shell always has the rectangle, and the rectangle is the one source a stored snapshot has too, so every copy reads its corner the same way. |
| 6 | Two comments still said the crop dialog assumes 0 0 (`utils/svg-origin.ts`, the review screen). | **Corrected.** The review screen's shift to 0 0 is kept: its drawing then has a corner of 0 0, which is still right. |
| Tests | Asked for: output at 0 0 unchanged; the dialog's legend, frame, drag and reset; the crop dialog with a negative corner; `canvasOrigin`'s odd inputs; PNG and PDF with a corner that isn't 0 0. | **Added:** the corner from the rectangle, from a drawing's own viewBox, from nothing and from odd text; the frame and the branding line at a corner that isn't 0 0 and at 0 0; the thumbnail's square and larger picture. **In the browser check** (section M): the dialog's preview, legend, grid, SVG, PNG and PDF, the snapshot, the thumbnail and the crop dialog, and the box's ordinary SVG character for character as before. **Not added:** unit tests of the dialog's own drag and resize code. |

One finding came from the browser check, not a review: after the reset between workspaces the Advanced section stayed open. **Fixed:** the reset closes it.
