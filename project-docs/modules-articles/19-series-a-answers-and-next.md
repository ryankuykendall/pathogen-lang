# 19: your answers after part 6, and what they start

2026-12-15. Your answers to the five decisions at the end of note 18.

| # | Decision | Your answer | What it starts |
|---|---|---|---|
| 1 | The docs sentences waiting for approval | **Approved.** | Nothing more to do before a commit: `docs/layers.md` and `docs/color.md` (a colour in `${}`), `docs/svg-import.md` (a hidden shape's box), `docs/workspace-files.md` (the project card), and note 11's `docs/modules.md` wording, approved earlier. |
| 2 | `offset` on one contour of a letter moves it | **Expose an anchor.** | The result of `offset` answers `anchor`, as `subPath` and `reverse` do; where `offset` puts its geometry doesn't change. Docs first (`docs/path-blocks.md`), then tests, then the compiler. Those docs sentences come back to you. |
| 3 | A colour for function names in code | **"Let's address this next."** | Mockups first, since the editor changes too: the editor, a post's listings and an embed's code panel, before and after, light and dark, in the gallery. Nothing ships until you've seen them. |
| 4 | The 156 older samples that aren't formatter-clean | **Leave them.** | Nothing. |
| 5 | Commit the series, or start the domain posts | **Start the synopses.** | Series B, "A Kit and a Table": eight synopses of about 250 words, in one batch, for your review (plan, step 2). Each domain's profile is read again and its quoted figures checked on the web first, since the survey is from 2026-08-30. |

The series itself is still uncommitted, by your choice of 5: nothing is committed until
you say.

## Where each stands (end of 2026-12-15)

- **2, the anchor:** done. `tests/path-blocks.test.ts` ("anchor on offset results"); the
  docs were reviewed (`reviews/offset-anchor-docs-review.md`, eleven findings, all
  taken) and wait for your approval. It turned up that a block which begins by drawing
  has always had its offset start on the block's own first point.
- **3, function names in colour:** mockups for your review, nothing shipped. Gallery page
  `website/bbwp/2026-12-15-10:00:00--modules--function-names-in-colour.bbwp.html`;
  shots, the script and the colour values in `verify/function-colour/`. Two variants:
  **A** colours called names and `fn` names; **B** also colours method names after a
  dot. The working tree and the dev site hold variant A as a prototype
  (`variant-b.diff.txt` is the one line that makes it B). Three things it found: the
  grammar has no node for a call, so the prototype marks names with an overlay; the
  editor, the embed and a post's listing each use a different stock palette, so the
  colours are our own, in `playground/utils/function-name-colours.ts`; and VS Code and
  the docs page already colour calls and methods.
- **5, the synopses:** note 20, with seven questions.

## Function names in colour: your answer, and what shipped into the working tree

**2026-12-15, later.** "Let's go with variant B … different hues is fine between the
different interfaces." You didn't say how to ship it, so it went the way I had
recommended: the tested overlay now, a call node in the grammar on the backlog
(`project-docs/modules/backlog.md`, "A call node in the grammar").

| | |
|---|---|
| **What is coloured** | A name being called, the name an `fn` defines, and a method called after a dot, with parentheses or with a block (`items.filter {|item| … }`). `Point(…)` and `Color(…)` are calls. |
| **What isn't** | A name only read or passed, a parameter, a `let` name, a property (`.width`), keywords (`calc`, `layer`), layer types (`PathLayer`). A call inside a path command's arguments (`M calc(x) polar(2)`) takes no colour: those arguments are one token to the editor's grammar. |
| **Where** | The editor and a public page's View source (blue and violet); a post's listings and a sample's code panel (purple and lilac); the export's printed code and the public page before its editor loads (the theme's one function colour for both). |
| **After the code review** | A method name had no colour in the export's printed code or the public page's fallback, and a function name there turned italic: both fixed. Tests added for a style block under the overlay, an empty document, and the less usual calls. |
| **What it costs the editor** | Timed: nothing measurable at 1,100 lines; 2 ms a keystroke at 11,000 (32 to 34); 32 ms at 22,000 (74 to 107). |
| **Screenshots** | All six posts' screenshots were taken again, since they show code. Their scripts' own checks (hovers, completion, the font picker, error panels) passed with the overlay in place. |

One thing seen on the way that is not part of this work: **the homepage's code sample
still opens a style block with `${`** (`PathLayer(…) ${`), the spelling that was replaced
by `#{` in September. It is hand-written markup on the homepage and was not touched.
