# SVG import, step 6 (the playground): code review and content review

2026-12-04. Two reviews of the working tree before step 6's commit: the code reviewer agent on the code, and the content reviewer on the new words. What each found and what was done.

## Code review

Read: every changed file but the tests (skimmed) and the diffs of `file-tree.ts`, `compiler-worker.ts` and `file-icons.ts`. Nothing was run by the reviewer.

**No blocker.**

### Should fix

| # | Finding | Done |
|---|---|---|
| 1 | **The tab bar's copy button copied nothing for an SVG file.** It copied the editor's text, and the editor holds none while the SVG view shows; the tick still said "copied". The one file-kind branch that was missed. | Fixed: `copyCode` copies the file's text from the workspace when the open file is an SVG file. Checked in the real page (`verify-step6.ts`, "the tab bar's copy button copies the file's text"). |
| 2 | **The two caches for long texts let go in the order added, not the order used.** Typing in any long file adds a text at each save, so after four saves the unchanged 5 MB file's size and hash were gone and worked out again: the saving they exist for was lost exactly then. | Fixed: one helper, `playground/utils/kept-by-text.ts` (`KeptByText`), which lets go of the one asked for longest ago, used by both; 8 kept each. Tested by itself, including "a text asked for at every save stays". Confirmed correct as written: the value is always the same text's; the autosave's hash is unchanged; a failed hash isn't kept. |

### Nits

| # | Finding | Done |
|---|---|---|
| 3 | The view's click listener could be added twice if the element is connected, moved, and connected again before its first drawing. | Fixed: a flag, not "is the shadow root empty". |
| 4 | With no file to show, or a file being read again, the picture's blob stayed until the view was hidden. | Fixed: let go at once. Tested (leaving the page, a Replace being read, no file). |
| 5 | An error from the worker stays for the same path and text. | By design then; now there's a **Try again** button (content review, 2). |
| 6 | An upload's kept answer for a name that then clashes is asked for again once. | Left: harmless. |
| 7 | An id with a line break would write a broken selector into a one-line string. | Fixed: such an id has no selector, as one with a quote has none. (A backtick string never reaches selector completion.) |
| 8 | Tests: an assertion that was nearly always true; one that passed whatever happened; no test that a cache is used; none for the blob let go, an answer arriving late, the copy button, the cache's order. | All added or made strict: markup in the file's name, an id and its text, with exactly one image whose address is the blob's; answers out of order; the blob; `KeptByText`; the copy button in the browser check. |

### Checked and clean

- **Nothing of the file reaches the page as markup.** Every slice and token of a line is escaped; every attribute is double-quoted and escaped; the picture is only ever an `<img>` of a blob.
- **State:** answers for a replaced text are dropped; an answer for a view no longer shown is ignored; kept answers are forgotten on a workspace switch; a failed ask is tried again; the timer for the later lines is cleared and checks it's still wanted.
- **File kinds** (apart from 1): never an entry point or the main (`planSetMain`, `entryPointsAfterEdit`, `programToShow`, `fileToOpen`, `_isProgram`, a project's program list); never the data editor or its check; no Format; rename keeps `.svg`; delete never reads it for imports; undo, Replace and delete work; the debug capture and the read-only viewers.
- **The editor pane:** each way of showing a file clears the other kinds' paths; no `code-change` fires for an SVG file; the file shown before keeps its state.
- **The summary and completion:** nested groups counted; a duplicated id once; a class twice on one element once; ranks stay two digits, ids before classes.
- **Conventions:** theme variables throughout; the white checked ground under the picture is the one deliberate exception.

Not checked by the reviewer: `file-tree.ts`'s insides (the rename field, dragging), `compiler-worker.ts`, `file-icons.ts`.

## Content review of the new words

Only the new text: one docs sentence, the view's words, two messages.

### Must fix

| # | Finding | Done |
|---|---|---|
| 1 | **"This file has no ids or classes." could be false:** a file whose only id has a quote in it has one, and it isn't listed. | Fixed: that sentence only for a file with none. Otherwise: `This file’s ids and classes can’t be written as selectors here.` Tested. |
| 2 | **"Couldn’t read plate.svg … Try opening it again." was wrong twice.** The file's text is read and shown below; what failed is the worker's reading of what's in it. And clicking the file that's already open didn't ask again. | Fixed: `Couldn’t read the shapes in plate.svg (<why>).` with a **Try again** button that asks again. The font view has the same sentence and the same weakness; not changed here (a font file really wasn't read), noted for you. |
| 3 | **"It can take a moment" undersold it, and the docs and the view didn't match.** The page stops responding while the picture is drawn. The view's line also named "1 MB" beside a first line that can itself read "1 MB". | Fixed. Docs: `A file over 1 MB isn't drawn until you click **Show the picture**: the page can freeze for a moment while a file that large is drawn.` The view: `At this size, the page can freeze for a moment while the picture is drawn.` (One persona found "freeze" alarming for about 160 ms; the others held that "for a moment" keeps it in proportion. Kept.) |

### Should improve, done

- `120 more aren’t listed here.` → `120 more ids and classes aren’t listed here.` (and `1 more id or class isn’t listed here.`): the count was far from its noun, and includes ids with no plain selector.
- `… 75,000 more lines` → `… 75,000 more lines aren’t shown`: as written it could read as lines still loading.

### Fine as written

The first line (`can’t be edited here`: "here" is deliberate), the line under the selectors, `Reading the file…`, `An SVG file can't be the main.`, and `its larger files couldn’t be read yet. Try again in a minute.`

### Not done

- Saying under the selectors that completion offers the rest: not true of ids with no plain selector, which the count includes.
