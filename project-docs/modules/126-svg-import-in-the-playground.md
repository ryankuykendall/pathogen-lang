# SVG import: the playground (step 6)

2026-12-04. Step 6 of note 118's plan: a workspace in the playground holds SVG files. They upload, show in the tree, open in a view of their own, and programs import them. The engine's part (what the worker answers about a file) was committed first (`613c5954`); this is the playground itself.

Screens of the real page, each beside its mockup: **the gallery page "SVG import, step 6: the playground as built"** (`website/bbwp/2026-12-04-18:00:00--modules--svg-import-step-6-built.bbwp.html`, at `localhost:3001/website/bbwp/`).

## Before and after

| | Before | Now |
|---|---|---|
| Uploading `plate.svg`, or a project that has one | Refused: "a workspace holds .pathogen files, data files … and font files" | Added, after a check that it reads as SVG. One that doesn't is left out with the import's own reason |
| In the tree and the tabs | — | A file of its own kind, with the curve icon; never a program, never the main |
| Opening it | — | The SVG view, where the editor would be: its picture, size, viewBox and shapes, the import line, each id and class as a selector to copy, then its text. Read-only |
| `import plate from "./art/plate.svg";` in a program | "the file was not loaded" | Draws |
| Typing inside `plate.querySelector("…")` | Nothing | The file's ids, then its classes, in the file's order, each with what it is (`#cuts  group · 5 shapes`) |
| Hover on `plate` | Nothing | `art/plate.svg · viewBox 0 0 210 120 · 7 shapes · ids: cuts, outline, logo, mark, hub` |
| A misspelled id, once the missing element is used | — | The error panel: `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?`, on its line |
| Uploading it again | — | The question for a taken name; Replace redraws every program that imports it |
| A mistake inside the file, met by an import | — | Placed in the file, with the import that read it |

## How it's built

**The page never reads an SVG file** (note 118, decisions 5 to 7). Three things follow.

1. **A worker answers what the page needs to know.** `services/svg-details.ts` asks the data-check worker for a file's details once per text and keeps the answer. The SVG view shows them. The editors (hover, completion, the import graph) get the same answer's summary through `resolveModules(…, { svgSummaryOf })`, so a file a program imports is never read on the page either.
2. **The picture is an `<img>`** of the file's own bytes (a blob address, let go when the view is hidden). An image runs no script and loads nothing from outside the file.
3. **The compile reads the file in its worker,** from the import graph as before.

| File | What |
|---|---|
| `playground/components/svg-file-view.ts` | The view. Everything from the file is written as text, never as markup |
| `playground/services/svg-details.ts` | A file's details, asked for once per text, kept, and told to listeners when they arrive |
| `playground/utils/svg-view-text.ts` | The view's words |
| `playground/services/workspace-files.ts` | `isSvgFile`, `isImportedFile` (a data file or an SVG file): what every "is this a program?" now asks |
| `playground/services/uploads.ts`, `project-import.ts` | The check as a file comes in (in the worker), and the reasons |
| `playground/components/code-editor-pane.ts` | The view in the editor's place, as a font's is; the editor holds no file meanwhile |
| `src/svg-file/summary.ts` | The summary now says what each id and class is, so the view's chips and the completion list use one sentence-maker (`svgNamedNote`) |

Every place that asks a file's kind was worked through from `verify/svg-import/file-kind-branches.md`: the tree, tabs, breadcrumb (no Format), the program chip, rename (keeps `.svg`), move, delete and undo, set-as-main, the import card, the snapshot and review viewers, View source, the debug capture, the save limits.

## The gates for a large file

Note 118: no task over 100 ms on the page when a 5 MB file is read, typed beside, or opened. Measured in Chrome against the dev stack, three runs, with a 5.1 MB file of 76,000 shapes, each with an id and a class (`verify/svg-import/verify-step6-gates.ts`, results in `verify-step6-gates-results.json`). A workspace with a small file is the control.

| | First measured | Now | The control |
|---|---|---|---|
| Reading the file, in the worker | 150–177 ms | 180–189 ms | 45–58 ms |
| Longest task while the page loads | 97–99 ms | 99–112 ms | 100–101 ms |
| Longest task while typing in the program | none | none in the recorded runs; one of 53–56 ms in two earlier runs | none |
| Longest task opening the file's view | two tasks, 100–116 ms and 136–150 ms | one task, 63–66 ms | none |
| Longest task after **Show the picture** (not a gate) | — | 170–176 ms | — |

"First measured" was a 3.9 MB file of 60,000 shapes, before the fixes; "Now" is the 5.1 MB file. The two columns were measured before and after the dev servers were restarted, and the page's own start-up task moved with that (96–99 ms before, 100–101 ms after, with no SVG file at all).

**The load's task is the page's own start-up, not the file.** It begins 420–540 ms into the page and has ended before the page first has the file (first asked about at 630–830 ms), and the control has the same task. With the large file it measured up to 11 ms longer, in a task that ends before the file arrives: I take that for the heavier load on the machine, and can't show it more exactly. So "no long task over 100 ms from reading the file" holds, while the playground's own start-up task sits at the line with or without an SVG file. That one isn't this feature's; it's worth a look of its own.

Opening the view failed its gate at first. A profile of the click found four causes:

1. **The browser draws an SVG image on the page's own thread.** Parsing and laying out 60,000 shapes held it for about 150 ms (76,000: about 175 ms), and nothing a page can do moves that elsewhere. So a file over 1 MB shows a **Show the picture** button in the picture's place, and draws when it's clicked (decision 1 below).
2. **The view wrote itself twice:** once saying it was reading the file, and again with details it already had. Now once.
3. **A thousand lines of text were laid out in one go** (about 40 ms). The view writes 200 with itself and the rest a moment later.
4. **Every save measured and hashed the whole 5 MB text again** (about 20 ms on each blur). A long text's size and hash are now kept while the text is the same (`playground/utils/kept-by-text.ts`). This is in the autosave, and helps a large data file as much. The hash a save sends is unchanged.

## Decisions I made, for you to confirm

1. **A file over 1 MB shows its picture when you click Show the picture.** Built to meet the gate. It's new UI with no mockup, and one sentence in the docs. The other choices are in "Questions" below.
2. **The view lists at most 200 ids and classes,** then says how many more there are. Completion still offers every one that can be written as a selector.
3. **The view shows the file's first 1,000 lines,** each cut at 2,000 characters, then a count of the rest. An export can be 5 MB on one line.
4. **The upload's check runs in the worker,** with the reader's own reason. The details it reads are kept, so the file opens at once.
5. **An SVG file is never the main and never a program,** in every menu and message.
6. **Completion's order** is ids first, then classes, each in the file's order. VS Code will get the whole order. The playground's editor ranks in two digits, so there the first 40 of each kind keep the file's order and the rest follow by name.
7. **When a program that imports an SVG file fails, the page doesn't run it again to place the error** (it can't: it never has the file). The worker's own placing is used, as for data files.
8. **Leaving a large file's tab lets its picture go,** and coming back shows the button again.
9. **The tab bar's copy button copies an SVG file's text,** as it does any other file's.
10. **When the worker can't answer about a file,** the view says so above the file's text, with a **Try again** button.

## Wordings, for your approval

New in this step, after the content review (`reviews/svg-import-playground-code-review.md`):

| Where | Words |
|---|---|
| The view's first line | `SVG file · 678 B · can’t be edited here` |
| Under the selectors | `Each is a selector for plate.querySelector("…"). Click one to copy it.` |
| More names than are listed | `120 more ids and classes aren’t listed here.` / `1 more id or class isn’t listed here.` |
| A file with no ids or classes | `This file has no ids or classes. plate.querySelector("…") also finds an element by its name, such as path, and plate.toPathBlock() takes every shape.` |
| A file whose ids and classes all have no plain selector | `This file’s ids and classes can’t be written as selectors here.` then the same second sentence |
| Under the text | `… 75,000 more lines aren’t shown` |
| While the worker reads it | `Reading the file…` |
| The worker couldn't answer | `Couldn’t read the shapes in plate.svg (<why>).` and a button, `Try again` |
| A large file's picture | Button `Show the picture`; under it `At this size, the page can freeze for a moment while the picture is drawn.` |
| Set as main, on an SVG file | `An SVG file can't be the main.` |
| A project's `entryPoints` naming one | `…, which isn't a .pathogen file` |
| A kind's name in messages | `an SVG file` |
| The import card's label for the kind | `SVG` |
| A completion item's detail | What it is: `group · 5 shapes`, `rect`, `4 circles`, `2 elements` (a class on a mix). Before (step 4): `id in art/plate.svg` |

One changed, so it's true of an SVG file too: a visitor's Open as new workspace that can't read a deferred file said `its larger data files couldn’t be read yet. Try again in a minute.` It now says `its larger files couldn’t be read yet. Try again in a minute.`

One sentence added to the docs (`docs/workspace-files.md`, "SVG files"), which stands or falls with decision 1: `A file over 1 MB isn't drawn until you click **Show the picture**: the page can freeze for a moment while a file that large is drawn.`

The font view's own message for a worker that couldn't answer, `Couldn’t read <file>: <why>. Try opening it again.`, has the weakness the review found here: opening the file that's already open doesn't ask again. Not changed in this step.

## Questions

1. **A large file's picture.**
   1. Drawn when you click Show the picture, for a file over 1 MB (built; recommended).
   2. Always drawn at once. Opening a 5 MB file of tens of thousands of shapes then freezes the page once, for about 175 ms.
   3. Another size for the line.
2. **The underline on a selector that matches nothing, before the null is used.** The docs say "In VS Code and the playground". The playground shows the compile's error once the missing element is used (mockup 2c), and nothing before that. It has no place that shows an editor's warning with its words. The same is true today of a data file's `has no key`, which the data-import page also promises for the playground.
   1. Build it for both, as a piece of its own with a mockup first (recommended).
   2. Change the two docs sentences to say what the playground does.

## Checks

- **The real page** (`verify/svg-import/verify-step6.ts`): 28 checks against the dev stack in Chrome, all passing. The tree, the main drawing from the import, the view's every line against the mockup's words, the picture drawn, the tab and its copy button, read-only, details from a worker, completion, hover, the misspelled id's error, an upload with two files left out in the docs' words, the file saved and not a program, Replace asked and redrawing, no page errors.
- **The gates:** above.
- **Tests:** `tests/playground-svg-files.test.ts` (the kind in every service; answers arriving out of order; the kept-by-text helper), `tests/playground-svg-file-view.test.ts` (the view, its words, the large file's picture, the lines in two parts, the picture let go, nothing of the file as markup), and the summary and completion in `tests/svg-file-details.test.ts` and `tests/svg-import-editors.test.ts`. The full suite passes.
- **Code review and content review:** no blocker; two fixes and the tests it asked for from the first, three wordings corrected from the second (`reviews/svg-import-playground-code-review.md`).
- **Not checked in a browser:** the **Try again** button after a worker failure (a worker can't be made to fail there on demand). Its event is tested, and what hears it is three lines.
