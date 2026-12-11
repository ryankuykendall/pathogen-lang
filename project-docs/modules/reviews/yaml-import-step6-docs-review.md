# Content review: a large YAML file in VS Code (docs/data-import.md, 2026-12-11)

Scope: the sentences added to the **VS Code.** bullet of "In each tool", after note 141 (your answer: keep the cost and document it). Four personas (content-reviewer agent).

## The draft reviewed

> A large YAML file is slow to read there: about half a second for each MB, 30 times as long as JSON. VS Code reads it again each time you pause while editing it, so with a 5 MB file the preview, the checks and your other extensions wait about 3 seconds after each pause.

## Verdicts

- **UXD:** right place, short; the figures stack a little densely.
- **UXE:** the numbers hold. Missing: the reread happens only when the file is in use. "30 times" is the middle of 20 to 40, against the same value as JSON. It doesn't say that typing isn't blocked.
- **PM:** honest and early, but no way out for the reader.
- **ID:** the voice fits. "there" is redundant; "the checks" is vague (underlines and hover); "large" has no size.

## Suggestions and dispositions

| Suggestion | Disposition |
|---|---|
| 1. Add the condition, the reassurance and a remedy (keep large data as JSON) | **Taken, corrected.** The language server rereads whenever an open program imports the file, preview or not. Only the preview's read (in the extension host) holds up other extensions. The text says both. Remedy: keep large data in JSON, or close the preview and the files that import it while editing |
| 2. Say that JSON, CSV and SVG files don't have this problem | **Not taken.** Only JSON was measured at these sizes. The text compares with JSON, which was |
| 3. Give "large" a size | **Taken:** "Past about 1 MB" (0.56 s per pause at 1 MB) |
| 4. Say it's for now | **Not taken:** the docs don't hint at plans |

## The text now

> Past about 1 MB, a YAML file is slow to read in VS Code: about half a second for each MB, 20 to 40 times as long as the same data in JSON. While a program that imports it is open or in the preview, VS Code reads it again each time you pause while editing it. With a 5 MB file, the underlines and hover in your Pathogen files wait about 3 seconds after each pause; when the preview shows a program that imports it, so do the preview and your other extensions. Typing itself isn't held up. To avoid the wait, keep large data in JSON, or close the preview and the files that import it while you edit it.

## After the code review (step 7)

The code reviewer checked the text against the code (`preview.ts` `scheduleRefresh`, `data-file-texts.ts`, the server's `pathogen/dataFile`): accurate, except that the extension host rereads only while the preview shows a program that imports the file, not whenever a preview is open. "with the preview open" became "when the preview shows a program that imports it".
