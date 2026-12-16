# 22: "One Chord Box, Twelve Keys" after your three answers

2026-12-15. You read the draft (note 21), liked the application and the post, and answered
the three questions about the language. This is what changed, and what is still yours.
Nothing here is committed.

## Before and after

| | The draft you read | Now |
|---|---|---|
| **How the kit draws** | Its line functions drew into the open layer (`kit.grid(at, strings);`); only its lettering came back as a text block | **Every function hands back a block,** and the program places it: `kit.grid(tuning.length).drawTo(at.x, at.y);`. Lines and lettering alike |
| **What the post says about that** | "A function can't write text into a text layer", with the refusal's message, as a thing to work around | "This kit's functions don't draw", as the kit's design, with why: the line that puts ink on the page is always in the program |
| **`&&`** | A section, "A gap in a list", showing the error and the workaround | Gone. The kit's `if (fret == null) { continue; }` reads naturally and needs no excuse. The question itself is open: see below |
| **A six-number list** | Eight lines in a program; a bullet warned the reader | One line: `[null, 3, 2, 0, 1, 0]`. The formatter changed |
| **The first sample** | 86 lines | 66 |

## 2. Modules don't draw into layers: taken as the rule for a kit

Your words: "the solution, using a TextBlock, was absolutely the correct call here. We
don't want our modules writing directly into PathLayers or TextLayers, we want more
explicit drawing to occur."

I took that further than the case you were answering, and you should know I did: the
kit's **line** functions drew directly too (`grid`, `marks`, `dots`, `neck`), which the
language allows and part 1 of the first series teaches ("an imported function draws with
your pen"). They now return path blocks, built with `line()`, `rect()` and `circle()`
(an absolute `M` isn't allowed in a block, and those helpers are how a block places a
shape). The drawings are the same to the pixel.

The post has one honest sentence on the other way: "A function in a module can draw
directly; the petal in *Move a Function into a Module* did. A kit is easier to live with
when it doesn't." If you meant only text, say so and the four functions go back; if you
meant it as I took it, the seven kits to come follow the same pattern.

## 3. The formatter: what the compromise is

| A list | Before | Now |
|---|---|---|
| Only plain values, at most 60 characters | one to a line | one line: `[4, 9, 2, 7, 11, 4]` |
| Only plain values, longer, items short | one to a line | packed evenly: twelve note names are six and six |
| Only plain values, longer, a long item | one to a line | one to a line |
| A name, a call, a colour, an object or a list in it | one to a line | one to a line |

A plain value is a number (with a sign or a unit), a quoted string, `true`, `false` or
`null`. The whole rule and its reasons are in
`project-docs/developer-experience/formatter-short-lists/README.md`.

**What it did to what is published.** Of 347 sample programs, 191 were formatter-clean.
The rule made 26 of them not clean; those 26, and only those, were formatted again (21 in
nine older posts, five in this one). A script parsed each as it is and as it was
committed: the same program every time, and the same drawing wherever the file compiles
alone (19 of 21). Part 6's screenshots were retaken, since its third sample is one of
them.

**Where it reaches.** The command line's `format:samples` and the playground use it now
(the library is rebuilt). VS Code gets it with the next `.vsix`.

## 1. `&&`: what I found, for the discussion

Not changed. The facts are in the reply that came with this note and in friction log 46.

## Found on the way, and left alone

**Two published drawings are out of date.** Recompiling posts 45 and 46 changed
`06-startat-march.svg` and `04-seigaiha.svg` though their programs didn't change in
meaning. They were committed on 2026-09-01 and `dash()` has changed since: the seigaiha
drawing's stitches are about 11 long as published, and 7 long as the compiler draws them
today, which is what its `stroke-dasharray: 7 4` asks for. I put both back as committed.
They want recompiling, and their posts' words a look.

## Checks, after all of it

- `b1/verify-post.ts`: 29 of 29.
- `b1/check-chords.ts`: every shape, every fret.
- The formatter's tests: 152 in `tests/language-services/formatter.test.ts`, with the new
  rule's 20; a code review of the change (one stale test elsewhere, fixed; five more
  cases added, all passing).
- The full suite, the link check and part 6's verify: see the reply.
