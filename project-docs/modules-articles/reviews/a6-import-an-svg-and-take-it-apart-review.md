# Review: "Import an SVG and Take It Apart" (A6)

2026-12-14. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of
`website/blog/import-an-svg-and-take-it-apart.md`, its four samples, its drawing and
its three screenshots. Fourteen findings in one message. Thirteen were taken; one was
taken in part.

## What the reviewer checked and found right

The order of the sections (it is the synopsis's); the wording on where the drawing came
from ("as a drawing tool would save it"); the pasted wing's numbers (the file's, with 16
and 18 added: 32 numbers); and the three bullets on what `rotate`, `scale` and `drawTo`
do with a PathBlock from a file, against the docs. The four previews and the three
screenshots: fine.

## Must fix

| # | Finding | What changed |
|---|---|---|
| 1 | **"When the file is saved again from the drawing tool, the program draws the new shapes"** (and "it never goes stale", "the program follows", "save it over the old file"). In the playground a save on disk never reaches the workspace: you upload the file again and choose Replace. | All four reworded: the new file is uploaded over the old one, and the SVG view's paragraph names **Replace**. |
| 2 | **The error's "Line 29" is in the wing program,** but the screenshot above it shows line 20 of the poses program. | The sentence says which program, and what its line 29 reads. |
| 3 | **"A selector the reader doesn't understand":** "the reader" reads as the person reading. | "A selector Pathogen can't read". |
| 4 | **Selector, class and viewBox were never explained.** | A selector is "a short pattern that names the parts you want", with id, class and kind each said in words; the viewBox is "the area of the file's coordinates that its picture shows". |
| 5 | **Size and wing angle come from `hashRange`,** not `hash01`. | "`hash01` and `hashRange`". |
| 6 | **The closing had no pointer to what comes next,** which the synopsis asked for. | One sentence: a second series puts these files to work on real jobs. No links, since none is written. |

## Also taken

| # | Finding | What changed |
|---|---|---|
| 7 | **Rung 5's second half was missing:** paint "as the file wrote them". | The gradient bullet says `computedStyles` has the paint as written, such as `fill: "url(#fade)"`, so a program can find the gradient and rebuild it. |
| 8 | **`bird.width` is text as written; the log isn't seen in the embed; the ViewBox is copied by hand.** | The prose says what each member is, and a three-line listing shows the ViewBox taken from the file. **In part:** the sample itself keeps its numbers, because `compile:samples` reads a sample's size from the `define ViewBox` line as text. |
| 9 | **Two silent cases were left out:** a group's `toPathBlock()` skips text without a message, and a transform written in CSS is ignored without one. | Both are in "What isn't read", which now links the docs' table. |
| 10 | **"The file's corner":** the docs say the file's (0, 0), a corner only when the viewBox starts there. | "The file's (0, 0), its top-left corner here", at first use and in the heading of the paragraph that depends on it. |
| 11 | **"In a drawing tool that is the object's name"** isn't true of every tool. | "You give an object its id; some tools write ids only when their export is told to." |
| 12 | **"Scripts and links are dropped":** only links out of the file are. | "Scripts, and links to other files". |
| 13 | **The prerequisites left out layers and styles.** | Added, with a link. |
| 14 | **A gap in the docs:** `el.boundingBox()` is "the box around what it draws", and a hidden circle draws nothing, yet the post's pivot is such a circle's box. | `docs/svg-import.md` now says "the box around its shape", and that a hidden shape has one. **A docs change: it needs your approval before it is committed.** |

## Noted, not changed

- In the flock, a far bird and a middle bird cross the sun's edge. Left: birds across
  the sun is the picture.
- The completion screenshot shows the third sample's program before the post reaches
  it. Left: the list is the subject, and the line being typed is the one the section
  is about.

## After the review

`a6/verify-post.ts` holds the SVG file the post prints to the sample's, to the letter;
the pasted path data to the file's wing plus the group's move; both quoted messages to
what the compiler says (`a6/quoted-messages.ts`); the flock's thirty to the program;
and takes the flock through Open in Playground.
