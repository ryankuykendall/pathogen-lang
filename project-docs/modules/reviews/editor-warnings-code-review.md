# The editor's warnings in the playground: code review

2026-12-05. The code reviewer, read-only, on the piece in notes 130 and 131: the worker's list (`src/compile-request.ts`, `getImportedFileWarnings`), the marks and the hover box (`playground/utils/cm-error-highlight.ts`, `cm-hover-tooltip.ts`, `warning-marks.ts`), the workspace view's wiring, the boxes' placement, `declarationFinder`, and the tests. It read the files and the diffs and ran nothing.

**Its summary:** no critical defect on the compiler side. The two worth fixing were in the playground's wiring.

## Must fix, both fixed

| # | Finding | Fixed |
|---|---|---|
| 1 | **Copy Debug Info lost the new warnings and pointed at nothing.** The report leaves every `warn` row out of Log Output and says "see Warnings", which lists a compile's own warnings only. A program reading `gear.radus` gave a report that said one warning mirror was omitted, and "(no warnings)". | The store keeps the list (`importWarnings`), and the report lists each under Warnings as `[editor] line 6:36 …`. Tested (`playground-debug-capture`), and checked in the real page (A4c). |
| 2 | **A file opened while another program's compile is still out could get the wrong program's marks.** The marks asked the chip which program was shown, not the compile that made the warnings: with the chip moved from A to B and B's compile not back yet, opening B marked A's own warnings in B's text, with their words on hover. | The kept warnings remember their program (`_lastOutcome.program`), and the marks are made for it. Tested (`warningMarks`: another program's own warnings mark nothing in the file open). |

## Consider, each taken

| # | Finding | Done |
|---|---|---|
| 3 | **The console counted two missing names on one line as one** when their messages differ only by a digit (`row.col1 + row.col2`): a family leaves digits out, and the second name wasn't shown. | A row for a missing name keeps its column, and rows with a column are grouped by it. A compile's own rows carry none and group as before. Tested. |
| 4 | **The editor draws 200 places at most, and the new marks came last:** a program with more than 200 places from its own warnings would have lost every underline for a missing name, with no word of it. | The missing names' marks come first. Tested against the limit. |
| 5 | **Marks don't follow an edit.** They're drawn again at their lines and columns until the next compile, as before. With words on hover, text typed before the name would have been spoken for by the old warning for up to the compile's wait. | After an edit a mark says nothing on hover until a compile sets it again; the underline stays, as before. Tested. |

| 6 | **The box showed for the character after a mark,** since an offset at the mark's end counted as on it. And where the name has a hover of its own, the box sat over the hover's range alone, so moving along the rest of the mark could close it. | The hover's side is read: the end with the pointer after it, and the start with the pointer before it, aren't the mark. With both, the box is over the two ranges together. Tested, through the hover's own source. |
| 7 | **`declarationFinder` is equivalent to `findDeclaration`,** with no stale-cache risk. A name declared thousands of times is still read through for each lookup of that name. | Left: the answers must be `findDeclaration`'s, which doesn't promise sorted declarations, and the measured worst case is 0.45 s for a 1 MB program. |
| 8 | **The boxes' new placement wasn't checked in a narrow editor** (a list wider than the editor, a phone's width). | Checked in the real page: `verify/editor-warnings/verify-narrow-editor.ts`, 6 of 6. At 1024 px with the tree and the Console open (the editor 388 px wide) and at 390 px, the hover box, the completion list and signature help are each shown, inside the editor. |

## Checked and found fine

- **A module checked with itself as the file whose imports are read** (`{ ...graph, entry: file }`): hints and `with { }` readings are found per module; where a reading can't be told, the answer is no warning, never a wrong one. Data that reaches a module through another module isn't followed (a miss).
- **The words are text:** `textContent`, never HTML; only the language's own hover goes through Markdown, as before. The box still closes when the text changes.
- **`markRange`:** an empty line, a line past the document, an end past the document, a range over two lines.
- **File names:** compared without their leading slash on both sides.
- **Cost:** `warningMarks` is linear; thousands of warnings at one call are one place.
- **The store's logs:** read by the Console and the debug report only. Nothing relied on the Console counting two files' warnings as one.
- **A failed compile, and a workspace with no programs,** reset what's kept.

## Test gaps it named, each closed

The hover's wiring (`hoverTooltipExtension` with a mark's words); the 200-place limit; marks after an edit; a range over two lines; the pointer at a mark's end; a file named with a leading slash; another program's warnings; the debug report with the new rows. All in `tests/playground-warning-marks.test.ts` and `tests/playground-debug-capture.test.ts`.

**Its verdict:** request changes for 1 and 2. Both are fixed, and the rest taken as above. It ran nothing; every fix here was run (the tests, and the real page).
