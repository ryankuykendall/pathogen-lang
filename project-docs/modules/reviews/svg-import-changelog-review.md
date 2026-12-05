# SVG import: content review of the CHANGELOG draft and four docs sentences

2026-12-04. The content reviewer on `svg-import-drafts/changelog-draft.md` (the entry, not the editor's notes under it), against the font files entry as its model, and on the docs sentences changed or proposed since the last docs review. Read-only. Every finding was taken.

## What it checked and found right

- **The numbers,** each against its note: 28/28, 19/19, 32/32, 615 paths, about 65 ms (63 to 66), about 180 ms, 175 ms, 156 and 104 cases, 57 ms and 1.2 times, 236 ms and 6.5 times, 117 ms, 1.1 s, 206,293 bytes, 1,014 paths, 2,250 and 667, the five files that match exactly, and 1,520 = 1,466 + 50 + 4.
- **The lead:** about 215 words, the model's kind, and it claims nothing the body doesn't support.

## Must fix

| # | Finding | Done |
|---|---|---|
| 1 | **The entry repeated an error the docs had:** a file "whose entities come to more text than the file itself is refused" is untrue of a file under 64,000 characters. | The entry and `docs/security.md` give the real limit; the Errors row in `docs/svg-import.md` names it. |
| 2 | **"A program hears of one only when it touches it" was false.** A gradient reads as `none` with no message; filters, masks, clips and markers are ignored without one; a group's `toPathBlock()` skips text silently. | Now: "Nothing is said about any of them: only `toPathBlock()` on a text or an image is an error." |
| 3 | **The underline item didn't let you decide from the entry:** it pointed at note 126, gave no recommendation, and didn't say it stood in the way of the push. | The docs are corrected now (below), so it no longer does. The entry states the limit plainly, and what's left to choose is when to build the underlines. |
| 4 | **Numbers with no source:** the link check's count, and the audit's 16 requests. | Both are in note 129 now, from the runs' own output. |

## The docs sentences

| | Before | Now |
|---|---|---|
| `svg-import.md`, "In each tool" | In VS Code, editing or saving an SVG file redraws the preview when its program is shown, and rechecks the open files that import it, as for a data file. | In VS Code, when an SVG file changes (typed in its tab, or saved again from the drawing tool), the preview redraws if the program shown imports it, and the open files that import it are checked again, as for a data file. |
| `security.md`, entities | …and a file whose entities come to more text than the file itself is refused, so a file can't read as much more than twice its size. | …and the text a file's entities come to is limited: to the file's own length, or to 64,000 characters for a shorter file. A file past that is refused, so a file reads as at most twice its length, or, for a shorter file, its length plus 64,000 characters. |
| `svg-import.md`, "In the editor" | **A selector that matches nothing is underlined** when it names an id or a class the file doesn't have: … | **A selector that matches nothing is underlined in VS Code** when it names an id or a class the file doesn't have: … The playground doesn't underline it. Its error panel shows the error at the line once the program uses the `null`, as every tool does: … |

Why, for each: "its program" pointed at nothing (an SVG file has no program), and saving from the drawing tool is the usual case; "a smaller file" didn't say smaller than what, and the sentence should end on the real limit; "says so" didn't say where, and it's the `null` that is used, not a "missing element". On the first, one persona would have kept the data-import page's own sentence; the other two wanted the drawing tool named.

The same correction went into `docs/data-import.md`'s line about a key no item has, which made the same promise for the playground. That one wasn't sent to the reviewer: it adds "in VS Code" and one sentence in the words of the line above.

## Should improve, done

- **The Show the picture item** says what happens without it (about 175 ms, past the 100 ms gate) and the three choices, and "Coming back to the tab shows the button again" for "lets the picture go".
- **The browser audit** is under Fixed › Development: it was live while broken, so it isn't a fix folded into Added.
- **A hostile file's limits** gain the `<style>` rules that take more than 5 million tries.
- **A `transform` written in CSS, and `transform-origin`,** aren't read and nothing says so. A row in the docs' "What isn't read", and a clause in the entry.
- **Words:** "never its tree" (a reader would take "tree" for the file tree) is "work from a summary of each file"; "The page never reads an SVG file" (the view shows its text) is "never runs the reader on"; "has no line" is "names no line number"; "come deferred" is "follow, each fetched by its hash".

## Consider, done

- The lead named `el` before anything said what it was.
- Completion's order in the playground: the first 40 ids and the first 40 classes keep the file's order.
- The underline also leaves a selector with a backslash alone (`#Frame\ 1`).
- jsdom doesn't agree with Chrome in two ways, and there the reader does what Chrome does.
