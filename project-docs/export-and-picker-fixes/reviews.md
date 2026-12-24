# Reviews of the Export dialog and colour picker fixes

**2026-12-24.** Two reviews before the commit: the wording (the content-reviewer agent, change-scope) and the code (the code-reviewer agent). Every finding and what was done with it.

## Wording: `docs/exporting.md`, the dialog's words, part 8's changed steps

Eight findings, all taken.

| # | Where | Finding | Done |
|---|---|---|---|
| 1 | docs | "A drawing that paints its own paper… ends at the trim line" is true only with margins at 0; at the default half inch the Background is a border inside the trimmed print too | Rewritten: the drawing "stops at the canvas's edge. Everything outside that is the Background…: the margins, if you have any, and the bleed, where a cut slightly off the line leaves a thin gray edge on the print" |
| 2 | docs | "The whole page is filled with it": the fill stops at the bleed's edge, and the sentence before had called the larger sheet "the file's page" | "It fills everything out to the bleed's outer edge… The area with the crop marks stays unprinted." |
| 3 | dialog | A newcomer can't act on the note: "bleed" isn't explained, and "paints its own paper" is our phrase | "The bleed, the strip a print shop trims off, is filled with the workspace's Background, … If your drawing has its own background color, set Background to match before you export: it's in the inspector's Canvas section." |
| 4 | dialog | "The page around your artwork": "page" can also mean the whole sheet | "The space around your artwork" |
| 5 | dialog | The transparent note gives no next step | It ends with the same second sentence |
| 6 | post, step 7 | "When its first sentence says so" has no clear referent, and the larger page isn't explained | "The first sentence is the one to check: 297 units at 29.7 cm means a unit is a millimetre on paper. The second gives a larger page because the file also has room for the bleed and the crop marks, which are the next step." |
| 7 | post, step 8 | Doesn't say what to do if the colour is wrong | "If it is another colour, close the dialog, set the Background as above, and open Export again." |
| 8 | docs | "While the page has a bleed or margins, a note…": the note also shows for a page of another shape with no margins | "Whenever the page extends past your drawing, a note under the checkbox names the color that will fill the space." |

Passed as written: the file-name sentence in the docs, "Saved as …" and "Downloaded …", the summary's second sentence, the post's step 3, step 9 and "Both files were measured".

## Code

"Nothing serious." Seven findings; six taken, one in part.

| # | Kind | Finding | Done |
|---|---|---|---|
| 1 | bug | `_download` cleared the "written" line but not the status: an SVG export that failed and then worked left the red error over "Saved as …" | Both are cleared at the start of a download |
| 2 | risk | The Export dialog's Escape listener is on `document` in the capture phase, so it runs before the picker's: Escape in the dialog's Grid Color field shut the whole dialog (as before today; the colour wasn't taken back). The same for colour chips in the text-layer popups. A unit test claimed otherwise, with a bubble-phase listener | `takeEscapeForPicker(event)`: an owner asks it first. In an open picker, Escape shuts the picker (keeping its colour) and the owner stays. Used by the Export dialog and both text-layer popups. The test is renamed for what it shows, six tests cover an owner in the capture phase, and the dialog's browser check has three checks of it |
| 3 | risk | An export that outlasts the dialog wrote "Saved as …" (or its error) into the dialog opened next, for another workspace | The dialog counts its openings; an export writes its messages only into the opening that started it |
| 4 | nit | No `isComposing` guard: Escape that cancels an input method's composition also shut the picker. No `preventDefault` | Both added |
| 5 | nit | An element that isn't a `<color-input>` yet has no shadow root: it was marked as corrected and never got the Escape listener | It is left unmarked, so a later call corrects it |
| 6 | nit | A comment said the sliders follow `updateColor`; they follow at the next open | The comment says so |
| 7 | test gaps | No unit test of the wrapper's same-value setter or its attribute skip, nor of the dialog's two new lines | The wrapper has `tests/pathogen-color-input.test.ts` (7 tests) over a shared stand-in for the package's element (`tests/fake-color-input.ts`). The dialog's lines are still checked in the browser only (`verify-export-dialog.ts`); the note's words are unit-tested |

Checked by the reviewer and found fine: no caller depends on the echo of a value it set itself; the flag that marks a re-read is cleared in `finally`; the Canvas section's echo during a drag doesn't rebuild the sliders; `event.target` in the shadow-root listener is the inner field; the note's "painted" test is the one the PDF's fill uses.

Not checked in a browser: a colour chip inside a text-layer popup (unit tests only, through the same function the Export dialog uses).
