# Review: "Bring Your Own Font File" (A5)

2026-12-14. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of `website/blog/bring-your-own-font-file.md`,
its three samples, its four screenshots, and the two docs sentences that came with the
compiler fix. Twenty findings over two messages. Eighteen were taken; two, both about
cropping screenshots, were not.

## The roundtable's four

| # | Finding | What changed |
|---|---|---|
| 1 | **The offset's direction was stated as a rule; it holds for this font.** `offset` goes to the left of a path's direction of travel, a glyph keeps the direction its font drew it in, and TrueType and CFF fonts draw their outer outlines opposite ways round. "A negative distance goes inward" can be false for a font a reader brings. | The post says what the distance does in Baumans, that fonts differ, and to use a positive distance if the line lands outside. The samples' comments say "In this font". |
| 2 | **The font's licence notice didn't go where the copies go.** No sample program had it; Open in Playground copies the `.ttf` and not `OFL.txt`. | The notice (the copyright line and the licence line of `OFL.txt`) is printed in the post and is each sample program's first comment. Cyreal is linked. |
| 3 | **Two rungs of the synopsis were missing or thin.** The two `@font` lines weren't side by side; the sign's section never mentioned exporting; the rename was a paragraph of claims. | One listing holds both `@font` lines, and "two things change" became "change two lines". The sign's section says it exports the same as a PNG, a PDF or an SVG, and why. The rename names **Rename…** and quotes what the workspace says before you confirm. |
| 4 | **Type terms went unexplained, and the callout left out PathBlocks.** | "Family", "weight", "glyph" and "baseline" each get a plain phrase where they first appear. The callout links Introduction to PathBlocks; "Letters as paths" links From Fonts to Paths. |

## The rest

| # | Finding | What changed |
|---|---|---|
| 5 | **Where an upload goes:** not "the top when none is selected". | "The menu's first line says where an upload will go: the folder you last selected, or else the folder of the file you're editing." |
| 6 | **"New folder…":** the menu's item has no ellipsis. | Fixed. |
| 7 | **The font view's lines add the weight,** so they aren't quite the lines written by hand. | The caption says "with the weight spelt out", and the weight bullet says 400 is the default. |
| 8 | **"A word in Greek … would come out in another [font]"** is true of a text layer only; `fromGlyph` draws placeholder boxes. | "This font has no Greek, so a Greek word wouldn't be set in it." |
| 9 | **The picker's large "Aa" is a serif** though Baumans is chosen, and the screenshot shows it. | A sentence says it is a stand-in today and that the preview shows the real font (friction log, entry 37). |
| 10 | **Choosing on an `@font` line also writes the weight.** | Added. |
| 11 | **The "why" was missing:** a font Google Fonts doesn't have; `.ttc` not supported. | Both are in the opening and the first list. |
| 12 | **"Change the string" with a fixed frame.** | The post says the frame is a fixed size. |
| 13 | **`drawTo` "with its left edge at x"** is wrong: it places the glyph's origin, and most letters leave a space before their ink. | "…starting at `x`. Most letters leave a little space before their ink." |
| 14 | **"The only way to use a font Google Fonts doesn't have"** overclaims. | "…how a workspace uses a font…". |
| 15 | **"The command line loads the complete file"** and "every tool that opens the workspace". | "A complete file: a copy on your computer if there is one, or the one Google Fonts sends it." The second claim is gone: the post doesn't say other tools open a workspace, since that release isn't out. The reviewer's wording named VS Code; that part was not taken, for the same reason. |
| 16 | **"Only for a reader who has it installed":** the SVG asks for `Baumans-Regular`, the file's name. | Reworded to say so. |
| 17 | **"View source shows each program and data file"** leaves out modules and SVG files. | "Shows every other file". |
| 18 | **`wide` as a name, and 520 repeated.** | `wordWidth`, and a comment that the drawing is 520 wide. |

## The two docs sentences

Both accurate, and they agree. Two rewordings taken: `docs/layers.md` says "as the bare
name does" (the term `docs/color.md` uses) and its example variable is `glow`, since
`pink` is also a CSS colour's name; `docs/color.md` no longer uses `c` before its
listing defines it. The reviewer asked that the backtick form
(`` stroke: `${glow}`; ``) be pinned by a test: the fix's tests run each colour kind in
both forms.

## Not taken

| Finding | Why |
|---|---|
| **Crop the upload shot** to the tree and the message (it is close to a twin of the font view). | The reviewer called it a should-improve, not a must-fix. The whole window shows that the added font opens by itself, which the caption says. |
| **Cut View source's empty lower two-thirds.** | The same: it is the panel as a reader sees it. |

## After the review

`a5/verify-post.ts` holds the post's two `@font` lines, the family name, the offset's
distance and the Raleway counts to the samples and the docs; checks in a browser that
the first embed's word is set in the sample's own font file and that the embeds whose
letters are paths never fetch it; and takes the sign through Open in Playground.
