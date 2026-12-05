# SVG import, step 9: the last gate, the CHANGELOG and the push

2026-12-04. Note 118's step 9: "The CHANGELOG, for your approval, and the push: API first, minutes apart." Done when: your go-ahead. **Nothing is pushed.** This note says what's ready, what was found on the way, and what waits for you.

## Where things stand

| Step | What | Commit | Check |
|---|---|---|---|
| 0, 1 | Real files; the geometry | f74af0fb | 167 tests; arcs against Chrome |
| 2 | The reader, selectors, shapes, paint | 7ff189ae, c915ff9b | Each real file drawn against Chrome's drawing of it |
| 3 | The language and the CLI | d54690c5 | The docs' examples, word for word |
| 4 | The editors' engine | 924a621b | Hover, completion, the underline |
| 5 | The file kind and the API | b263f9b5 | A round trip on the dev stack, by hash |
| 6 | The playground | 613c5954, 42447d0e | 28 of 28 in the real page; the gates |
| 7 | VS Code | 6c48bc3d | 19 of 19 against what the `.vsix` ships |
| 8 | Three surfaces | a5ff68d5 | 32 of 32 |
| — | Nothing passes through | a7966d81 | The test, and the browser audit |

## The last gate: nothing passes through

Note 118: "for a file with `<script>`, `onload`, `href="javascript:…"`, `<foreignObject>` and a `style` with `url(http://…)`, the compiled SVG of a program that uses every member holds none of it. The existing browser audit gains the case." It hadn't been done. It is now (a7966d81).

- **The file:** `tests/fixtures/svg-hostile/everything.svg`, written by hand. Every way an SVG file can run code or reach out of itself, each address under `attacker.example`, each script setting one marker.
- **The test** (`tests/security/svg-import-nothing-passes.test.ts`, 9 tests):
  - what the import gives of that file: nothing that was dropped is found; handlers and links out read as `null`; `el.styles` never holds a way out; text from `computedStyles` is refused when it's put into a style;
  - the compiled SVG of a program that uses every member, read as the text the CLI writes and as the page's elements: paths only, with none of the file's ways out and none of its code.

### The browser audit didn't run, and couldn't have failed

`npm run security:browser-audit` is the check that the playground's preview blocks outside requests even if the compiler let something through. Two things were wrong with it, both from before this work:

1. **It didn't run.** It opened `/pathogen/`, where the playground was before the site's paths changed. It found no preview there and stopped at its first payload.
2. **It couldn't have failed.** It counted a leak only when a response came back. Its payloads name a host that never answers, so a request that got out would have failed the same way as one that was blocked.

Now it opens a scratch workspace, and reads from the browser why each request failed, so "blocked by the page's policy" and "left, and found no such host" are told apart. A control on a blank page must be seen as *not* blocked, or the audit stops and says it can't judge.

| | Result |
|---|---|
| The eight old payloads in the preview | Every request blocked by the browser |
| A ninth: the hostile file's whole markup, as if an import had passed it through | 8 requests, every one blocked; none of its code ran. (16 requests across the 9 payloads) |
| The SVG view's picture of the hostile file, on the playground's own page | It drew; nothing was requested; nothing ran |

The third row is the claim in `docs/security.md` ("drawn as an image, which runs no scripts and loads nothing from outside the file"), now checked in a browser. A second control showed that the playground's own page doesn't block outside images. So the picture's safety is its being an `<img>`, exactly as the docs say, and the audit would catch a change that drew the file any other way.

**Worth knowing:** nothing was found leaking. But this audit has given no evidence since the site's paths changed, whenever that was run.

## Before the push

| Check | Result |
|---|---|
| The full suite | 11,626 pass, none fail (8 skipped, as before) |
| `npm run check:completions` | In step |
| `npm run check-links` (after rebuilding the site) | 55 pages, 1,898 links, none broken. Its first run found one: two links on the SVG import page went to `#path-blocks-pathblocks`, an anchor that doesn't exist (the PathBlock page's is `#path-blocks-path-blocks`). They had been wrong since the page was written. Fixed |
| `npm run security:browser-audit` | Passes (above) |
| The built `.vsix` | Builds; 19 of 19 (step 7) |
| Three surfaces | 32 of 32 (step 8) |
| New built-in names | None (note 118, decision 10). The collision check over the repository's 1,520 programs, for all 147 built-in names, lists the same 39 old demos and docs examples that show the error on purpose |
| D1 migrations, `wrangler.toml` | None in the range |
| A production export | Not needed: no built-in name is added, and no program that compiles today changes (the semantics audits at steps 3 and 4) |

## The CHANGELOG

The draft is `svg-import-drafts/changelog-draft.md`, in the shape of the font files entry. A drafting agent wrote it from notes 116 to 128 and the source; every message it quotes was found at a line of the source, listed under the draft. A content review then found four things to fix and nine to improve, all taken (`reviews/svg-import-changelog-review.md`).

It goes into `CHANGELOG.md` only with your approval. Two of its bullets are tagged `[awaiting approval]`: the large file's picture, and when to build the playground's underlines.

## What writing the CHANGELOG turned up

The drafting agent was asked to list where the notes, the docs and the source disagree. Five were real, and are fixed:

| What | Fixed |
|---|---|
| **The docs said the playground underlines a selector that matches nothing.** It doesn't. Nor does it underline a data file's missing key, which `docs/data-import.md` has promised since that page went live. Checked in the real page: both programs draw, and nothing is marked (`verify/svg-import/probe-playground-warning-underlines.ts`) | Both pages now say "in VS Code", and what the playground does. Building the underlines is on the backlog ("The editor's warnings in the playground") |
| **`docs/security.md` said a file "can't read as much more than twice its size".** Untrue of a file under 64,000 characters, which may hold 64,000 characters of entity text | The sentence gives the real limit. The Errors row in `docs/svg-import.md` names it too |
| **A `transform` written in CSS, and `transform-origin`, aren't read, and the docs didn't say** (note 122, decision 9). A shape that uses one lands somewhere else, without a word | A row in "What isn't read" |
| **Two header comments in the docs said nothing was built yet** | Brought up to date |
| **Two comments** gave a wrong line number and a wrong count | Corrected |

And one from the link check, above: two links on the new page went nowhere.

**Still as it was:** note 118's gate reads "no long task over 100 ms on the page" when a 5 MB file is read. The page's own start-up task measures 99 to 112 ms, with or without an SVG file (note 126). The CHANGELOG entry says what was measured.

## The push

**What's unpushed:** 16 commits, 43af4c4c (note 115's record of fonts' pushes) to a7966d81, and this note and the CHANGELOG to come. The last push is 526dcc6c, fonts' CHANGELOG.

**What redeploys the API** (`deploy-api.yml`'s list): d54690c5, 924a621b and b263f9b5. The first two change only shared messages and the list of import extensions. b263f9b5 is the one the playground needs: the `svg` kind, its limit, and carrying the file as text. Nothing after it touches the API.

**Options:**

1. **Two pushes, API first** (note 118's plan, as for fonts and 3b):
   - `git push origin b263f9b5:main` sends the notes, the docs and steps 0 to 5.
   - Wait for "Deploy pathogen-api" to succeed.
   - `git push origin main` sends steps 6 to 8, the gate and the CHANGELOG.
   - **For the minutes between:** the docs page describes SVG import while the playground still refuses an `.svg` file, and its refusal reads oddly (it lists SVG files among what a workspace holds; note 125).
2. **One push.** The API's deploy took 42 and 46 seconds for fonts, and the site's took about five minutes, so the API is very likely ready first. If the API's deploy failed, an SVG upload would be refused by the old API until it was fixed.

*Recommended: 1.* Either way, only on your go-ahead.

**After the push,** read-only checks of production (GET requests only), as for fonts: the SVG view's module is served; the docs page has "SVG Import"; the homepage and Explore answer 200.

**Not released:** the npm package and the VS Code extension stay on the backlog, as after fonts. Until they're released, an installed CLI or extension doesn't have SVG import, and the published docs describe it.

## What waits for you

**To approve before the push:**

1. **The CHANGELOG entry** (`svg-import-drafts/changelog-draft.md`).
2. **The docs' changes since your approval of the page** (note 118), each content-reviewed unless marked:
   - from your six answers on note 119, and what the real files showed (note 122's list);
   - two rows' line numbers and one example's comment (note 123);
   - `docs/workspace-files.md`: a file over 1 MB shows its picture on a click (note 126; it stands or falls with 3 below);
   - `docs/svg-import.md` "In each tool": what a changed SVG file does in VS Code (note 127);
   - **this step's five:**
     - `svg-import.md` "In the editor" and `data-import.md` "In the editor": the underline is VS Code's, and what the playground does (the second wasn't sent to the reviewer: "in VS Code", and one sentence in the words of the line above it);
     - `security.md`: the real limit on entities;
     - `svg-import.md` "What isn't read": a row for a `transform` written in CSS;
     - `svg-import.md` Errors: the entities row names the 64,000 characters;
     - two links on `svg-import.md` that went nowhere.
3. **A large file's picture** (note 126, question 1): on a click for a file over 1 MB (built, recommended), or always drawn at once.
4. **When to build the playground's underlines** (note 126, question 2). The docs no longer promise them, so nothing is wrong at the push either way.
   1. After the push, as a piece of its own, with a mockup first (recommended; it's on the backlog).
   2. Before the push.

**Open, and not in the way of the push:**

5. **`%` on a shape's length** (note 122): read it against the file's `viewBox` (recommended), or keep the error.
6. **A member for "the shapes this file draws", one by one** (note 123): say if you'd like a proposal.
7. **A gradient reading as `none`** is very visible in real files (note 122's pictures). As you decided; the bridge to a Pathogen gradient is on the backlog.
8. **The decisions and new wordings in notes 120, 122, 123, 124, 125, 126 and 127.** They were listed for approval as each step was built and stand as built. Approving the CHANGELOG entry approves the ones it quotes.
9. **The playground's own start-up task** is about 100 ms with no SVG file at all (note 126). Not this feature's.

## Your answers (2026-12-04)

"1. approved; 2. approved; 3. a; 4. b; 5. a;", to the five in my report, which were 1 to 4 above and the push:

| | Asked | Answer |
|---|---|---|
| 1 | The CHANGELOG entry | Approved |
| 2 | The docs' changes since the page's approval | Approved |
| 3 | A large file's picture | (a) Keep it: on a click, for a file over 1 MB |
| 4 | When to build the playground's underlines | (b) Before the push |
| 5 | The push | (a) Two pushes, the API first |

So the push waits for the underlines, and they start with a mockup: note 130. The CHANGELOG entry goes into `CHANGELOG.md` once they're built, since two of its bullets and two docs sentences change with them.
