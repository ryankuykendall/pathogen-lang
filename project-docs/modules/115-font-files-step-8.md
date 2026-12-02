# Font files, step 8: the CHANGELOG and the push

2026-12-02. Note 104's step 8: "the CHANGELOG (for your approval); the push, API first." Done when: your go-ahead.

## What's unpushed

Everything since 61d7d21a, the last push (3b's CHANGELOG, 2026-11-30): 75 commits, from eb6af6b6 (note 100's record of 3b's pushes) to a034370e (note 114). They are notes 100 to 114, the approved docs, and steps 0 to 7 with their reviews and fixes. Not yet committed: note 114's two docs edits, which await your approval.

## The CHANGELOG

The entry covers every commit since the last CHANGELOG change, 61d7d21a, which is also the last push.

The draft is `tmp/fonts/changelog-fonts-draft.md`. **Its content review waits for two answers,** so it's reviewed once:
- **The upload message:** whether an upload refused for a damaged font uses the approved words, as `@font` does (note 111). The entry describes that message.
- **The capture gate:** note 109 Q2, HarfBuzz. Answer (a) with its 100 ms trim, or (b), means more code before step 8.

The entry goes into CHANGELOG.md only with your approval.

**The draft** (a drafting agent, from notes 101 to 114 and the source; then checked here):
- It places all 72 commits to 7468b0f8, and note 114's two fixes, since committed. Review fixes to code never pushed are folded into their Added bullets. Fixed holds only bugs people could hit.
- **New built-in names: none.** The new warning code is `font-name`.
- **It quotes wordings never given an explicit yes,** so approving the entry approves them:
  - note 107's API messages (the note ties them to this entry);
  - note 108's rename, move, Undo, download and Copy Debug Info wordings;
  - note 110's font view, picker, import card, Open in Playground and notice wordings.

  The quotes were checked against the source.
- **Two Fixed items beyond the first list:**
  - a style value's error inside a fn's return named "Line 1" (36f39768; note 104 asks for it);
  - a font picker opened before the families arrived stayed empty of them. Confirmed in production: 61d7d21a's `_loadFonts` didn't refill an open list.
- The suite: 10,693 tests at a034370e.

## Your answers, 2026-12-02

"Let's just accept the thumbnails as they are currently rendered. I approve your message changes as well as your pushing. Let's make the optional change you describe in #6 as well."

1. **The capture gate:** accepted as it is, (a) without the trim (note 109's answer; (b) on the backlog).
2. **The message changes, approved:**
   - the upload message, now the `@font` check's words;
   - note 114's two docs edits, as content-reviewed.
3. **The push:** approved, option 1, two pushes, API first.
4. **#6, done:** the snapshots page's Export decodes a WOFF2 font in the font worker.

**Read as approved with the push:** the CHANGELOG entry, after its content review. You approved the push without asking to read it first. The entry goes in with the review's fixes, and the report links it, so it can be amended after.

**Built:**
- `src/host/font-details.ts`: an upload, or the font view, refused because the font reader can't read a table now gives `FONT_TABLES_UNREADABLE`. That's the `@font` check's words, as in `Bad.ttf can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.` Before, it gave the reader's own: `Bad.ttf is damaged: this.font._push is not a function`.
- `workspace-snapshots-view.ts`: Export passes `fontWorker.decodeWoff2`, as the editor's compiles do (note 109's gate). The page's decoder is no longer imported there.

**Checked:**
- **Tests:**
  - the details read for a zeroed maxp and a zeroed GDEF;
  - an upload's sentence for both.
- **On the dev stack** (`verify/fonts/step8/verify-8-last-changes.ts`, 6 of 6):
  - the upload's toast lists `Bad.ttf can't be used: …` beside the font it added;
  - a snapshot with a WOFF2 font: its Export sets the text in the file's font, and the snapshots page never loads `/vendor/woff2-decompress.js`. It loads only the worker's `woff2-decompress.iife.js`, so the check can see a page decode when there is one.

**The CHANGELOG, in:**
- **The two placeholders** are filled with your answers:
  - an upload's unreadable font, in the `@font` check's words;
  - the pictures with a 20 MB font, accepted as they are.
- **The content review** (`reviews/changelog-fonts-review.md`): five findings, four of them must-fixes, all taken:
  - the lead cut to the model's length, without the claim that the PNGs "matched";
  - the font view's real size and apostrophe;
  - three internal words replaced;
  - the `@font` picker's two live bugs moved to Fixed.

  Every message it quotes was checked against the code.
- **CHANGELOG.md:** the entry, dated 2026-12-02, sits above 3b's. The suite stands at 10,695 tests.

## The push

Note 104 says "API first", as 3a's and 3b's pushes were (notes 84 and 100).

**What redeploys the API** (deploy-api.yml's watch list):
- **Step 2's five commits** (0d51582e, 70a139e3, 95721897, d40d0c66, f98e7375): workspaces hold font files. This is what the playground needs from the API.
- **Step 1's 92950545 and 36f39768:** the font file check and the messages the API shares.
- **Three later commits:**
  - 70e49c9b: `FONT_COLLECTION_PROBLEM` named;
  - bf32b235: `FONT_EXTENSIONS` named;
  - eafcd0a7: `font-family-names.ts` and its line in the messages.

  The first two only name a value that was already there, and eafcd0a7's watched change is a message's text. None changes what the API does. The API at f98e7375 already holds what the final playground needs.

**Nothing else to apply:** no D1 migration and no wrangler.toml change in the range. Fonts go in the R2 bucket the API already binds.

**Options:**
1. **Two pushes, API first** (as 3a and 3b):
   - `git push origin f98e7375:main` sends notes 100 to 107, the approved docs (79372461, c2c017ec), step 0, step 1 and step 2. The API learns font files.
   - The site deploys at the same commit. That's before ab9887bc, the first commit that can't go out alone (note 109), so the playground there works as today. But **the docs page describes font files in a workspace for the minutes** until the second push, while uploads still refuse them.
   - Wait for "Deploy pathogen-api" to succeed. It cancels a run in progress on a new push.
   - `git push origin main` sends the rest and the CHANGELOG. The three later commits redeploy the API, with nothing changed in what it does.
2. **One push.** The site and the API deploy together, a minute or two apart. Until the API's deploy finishes, a font upload is refused by the old API, and is tried again by hand.

*Recommended: 1*, as in 3b. Either way, push only on your go-ahead.

**After the push:**
- Read-only checks of production, GET requests only, as in 3b:
  - the font view's module is served;
  - the docs page has "Font files";
  - the homepage and Explore answer 200;
  - `/me` answers a visitor.
- Then delete the production export `tmp/kv-sources/prod` (taken 2026-11-30 for note 102's question 2 and used since by the audits).
- **Not released:** the npm package and the VS Code extension stay on the backlog ("Waiting a while"), as after 3b.

## Pushed, 2026-12-02

1. `git push origin f98e7375:main` (61d7d21a..f98e7375): notes 100 to 107, the approved docs, and steps 0 to 2. "Deploy pathogen-api" (run 46993129735) succeeded in 42 s.
2. `git push origin main` (f98e7375..526dcc6c): steps 3 to 8, notes 108 to 115 and the CHANGELOG. The API deployed again (run 46993288519), which succeeded in 46 s.

About a minute passed between the two pushes.

**Read-only checks of production** after the second push (`tmp/fonts/prod-fonts-probe.ts`, GET requests only):
- step 5b's `components/font-file-view.js` is served, 343 s after the push;
- the library holds the table check's words and `checkFontTables`, and the worker answers it;
- the docs page has "Font files", the security line ("list form works too") and the `font-name` warning;
- the homepage and Explore answer 200;
- the API's `/me` answers a visitor `200 {"currentUser":null}`.

Not checked live: uploading a font in a signed-in workspace, which would write to production.

**The production export** `tmp/kv-sources/prod` is deleted.

Font files in a workspace are shipped to pathogen.studio. The npm package and the VS Code extension stay on the backlog ("Waiting a while").
