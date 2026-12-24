# Modules backlog

Deferred work from the modules, data and files effort. Each entry says what it is, where it stands today, why it waits, and where it came from. Status of the effort as a whole: `37-roadmap-status.md`. Add new entries at the end of their section; mark done ones with the commit rather than deleting them.

## Editor

### Rename and find-references across files
- **What:** F2 on an imported or exported name renames it in every file that uses it; Find All References lists uses in every file of the project.
- **Today:** F2 on a shared name is refused with the reason (`gear is imported from parts/gears.pathogen. Renaming across files isn't supported yet: rename it in each file.`), so it never renames half the uses. Find All References covers the current file. Same in VS Code and the playground.
- **Needs:** an index of every `.pathogen` file in the project folder. A start exists: the language server lists the project's modules for path completion (`listProjectModules`, `DocumentModules.listed`).
- **From:** plan 12 decision 25 ("1b"). Put on the backlog by you on 2026-11-05 ("YES, let's add this to the backlog").

### Imports follow a file renamed in VS Code
- **What:** renaming or moving a `.pathogen` file in VS Code's explorer updates the imports that name it, and the moved file's own `./` and `../` imports, as the playground does (`docs/workspace-files.md` "Renaming, moving and deleting").
- **Today:** the engine has the edits (`importEditsForMoves`, `src/host/move-imports.ts`, 2d step 1); only the playground calls it. In VS Code a rename leaves the imports as they were, and they show a not-found error.
- **Needs:** the language server's `workspace/willRenameFiles` handler, reading every `.pathogen` file in the project folder (the same index as "Rename and find-references across files" above), and answering with a `WorkspaceEdit`.
- **From:** 2d step 1 (note 52), 2026-11-09.

### A listed program that's missing or a module, in VS Code's program list
- **What:** VS Code's program list says why a program that `pathogen.json` lists isn't offered: the file doesn't exist, or it's a module.
- **Today (2f):** such an entry is left out of the list without a word, as in the playground, where the workspace writes `entryPoints` itself and can't name one. Only the main gets a row that says why ("Not found", or "A module now, so it can't draw as the main"). In VS Code, `pathogen.json` is written by hand, so a typo in an entry goes unnoticed.
- **Needs:** a row's wording (a mockup), and the same check as the main's for each entry.
- **From:** the 2f code review, suggestion 4, and note 66 "Decided while building", 2026-11-23.

### Sharing a workspace
- **What:** a way to share a workspace with someone, every file of it, that replaces the old Copy URL.
- **Today:** Copy URL put one program's code in the link (`?state=`), so it can't carry a workspace with several files; it leaves the menu in 2d. Links copied before still open. Publishing to Explore is the only way to share a workspace.
- **Needs:** a design first. Some shapes: a share link to a read-only copy, served by the API with its files; or a fork link like the detail page's "Open as new workspace", for workspaces that aren't published.
- **From:** your answer on 2026-11-09 (note 52): "let's drop copy URL from the menu. We should probably come up with a more robust sharing solution, but we can save that experience for another time."

### Logs in VS Code
- **What:** VS Code shows a program's `log()` output, and the log lines Pathogen writes itself, as the playground's console and the CLI's `--print-logs` do. From 3b those include the types read from a CSV file's cells (as a declaration to paste) and the columns a declaration leaves out.
- **Today:** neither the extension nor the language server shows logs anywhere: there's no output channel, and the preview has no console (checked 2026-11-29). `docs/debug.md`'s opening says `log()` works "the same way in the CLI, the playground, and VS Code", which isn't true. 3b's `docs/data-import.md` draft says VS Code doesn't show log output, and that hover there gives the same types and completion writes the declaration.
- **Needs:**
  - a place to show them: an output channel, or a console under the preview, each line linking to its file and line;
  - `docs/debug.md`'s opening corrected, now or when this is built.
- **From:** found while checking 3b's log lines (note 90, "A gap found while checking"). Put on the backlog by you on 2026-11-29: "Per VSCode and logging...can we add something to the backlog that reminds us to address this issue at a later point?"

## Playground

### The playground's code kept across a deploy
- **What:** a returning visitor never runs some of the playground's files from before a deploy with others from after it.
- **Found:** 2026-11-23, before 2f's push (note 66, "Before the push"). The live site sent JS and CSS with `max-age=14400` (4 hours), with no version in their URLs: the zone's Browser Cache TTL replaces Pages' `max-age=0` for files Cloudflare's edge caches. After 2f, a fresh pan-zoom bundle with an old cached `components/program-chip.js` would define `<program-chip>` twice and stop the workspace view loading. You chose to push 2f as is.
- **Built, 2026-11-23 (the fixes batch):** the Pages worker sends the playground's code (`.js`, `.mjs`, `.css`, and `.json`, `.wasm`, `.map` beside it) with `Cache-Control: private, no-cache` (`website/_worker.ts` `revalidateEveryLoad`; `tests/pages-asset-cache.test.ts`): kept, but checked on every load, an unchanged file answering 304. HTML needs nothing: live, Pages' pages already come back `max-age=0, must-revalidate`.
- **To check on the live site after the push:** whether Cloudflare keeps that header (`tmp/2f/check-cache-headers.ts`). The docs don't say whether the Browser Cache TTL replaces `no-cache`; they say `private` isn't cached at the edge and is passed on. If it's replaced anyway: a Cache Rule with Browser TTL "Respect origin" for `.js` and `.css` (a dashboard setting), or versioned URLs in the playground build.
- **Done, checked live 2026-11-23** (pushed b5cefe4b..0a9438c8, live 76 s later): on pathogen.studio, `components/app-shell.js`, `styles/theme.css`, `dist/index.global.js` and `dist/pan-zoom.global.js` come back `private, no-cache` with `cf-cache-status: BYPASS` (the zone keeps the header and no longer caches them), and a revalidation with the ETag answers 304. Pages are unchanged (`public, max-age=0, must-revalidate`).

### A render queue for thumbnails, not tied to the preview
- **What:** a service anywhere in the app can ask for a workspace's thumbnail (or another raster size: the hero, a miniature, a snapshot) as a job: which workspace, which program (its main), which files at which content hash. The job compiles that program from those files on its own worker, draws it with the engine (`buildSvgTree` / `generateSvg`, the way the CLI and the admin "Regenerate" path do), rasterizes it, and uploads it. What the user does next (shows another program, switches or leaves the workspace, closes a tab) can't cancel it or change what it draws.
- **Today:** the workspace thumbnail is taken from the preview's live `<svg>`. The idle timer in `services/thumbnail-service.ts` sends `thumbnail-auto-generate`, and workspace-view answers with `previewPane.preview` (`_generateThumbnailFor`), so a thumbnail can be taken only while the preview holds the main's drawing (2d step 5a's `_thumbnailWait`). Leaving the workspace while another program is shown drops a thumbnail that was due; the next edit with the main shown makes it due again. The workspace-switch path has to serialize the outgoing drawing synchronously, before the preview pane is cleared (`buildRenderSnapshots`). The admin "Regenerate" path (`views/admin-thumbnails-view.ts`) already compiles a workspace's code and draws it without the preview, as one program.
- **Needs:** a queue keyed by workspace and content hash (a newer hash replaces a waiting job for the same workspace; one job at a time, as now); the job takes its files from the saved workspace or a snapshot of the store, never the editor; the multi-file compile (`compileAs` with the workspace's files and its main); the hero and the square crop drawn from the same SVG string; the manual Set Thumbnail (with its crop) as a job with a higher priority. Then the preview-tied paths, the `thumbnail-auto-generate` event and `_thumbnailWait`'s "Show the main first" can go. Step 5b's miniature compiles (`programsCompiler`) are the same shape, so the two may share the worker and the drawing code.
- **From:** your note on the 5a report, 2026-11-13: "our current system for generating thumbnails is too tightly coupled to the current state of the app/workspace. It seems like we should have a generally available service inside of our app that allows a job to be enqueued to generate a thumbnail (or other sizes of rasterized preview) regardless of how user behavior or interactions change the state of the workspace."

### Count how often a workspace hits the 20-file limit
- **What:** a count of the uploads (and New program, New module, Duplicate) refused because the workspace would pass 20 files, so the limit can be raised when people bump into it (note 50: the limit was set "to see if we have users who bump up against this limit").
- **Today:** the refusal is a toast ("A workspace can hold at most 20 files: this one has 18, and the upload would make 23.") and nothing is recorded. The app has no usage counting of any kind.
- **Needs:** a small way to count events: a counter the API Worker keeps (a D1 table or a KV counter, per day, no user data), and a call from the playground when the limit refuses something. A privacy note in the docs if anything about a user is kept.
- **From:** your answer on step 6a, 2026-11-13: "That's fine, although it would be beneficial to log how often this happens at some point."
- **See also:** "Usage events: what Cloudflare offers" below. That research comes first and may replace the counter described here (2026-11-14).

### Usage events: what Cloudflare offers
- **What:** research, after the first release: does Cloudflare have a product that stores usage events, summarizes them and draws dashboards for us, so we don't build our own counters?
- **Events in mind:**
  - uploads refused by the 20-file limit (above);
  - snapshots refused by the 50 MB image cap ("Snapshots over 50 MB", below).

  Both are refused in the browser, so each needs a call from the playground to the API Worker.
- **Start with:** Workers Analytics Engine, which, as far as I know, takes custom events written from a Worker and answers SQL queries over them. Not checked yet: what it charts on its own, how long it keeps data, and what it costs. Also needed: a privacy note in the docs, if anything about a user is kept.
- **From:** your answer 7 on note 58, 2026-11-14: "I have identified two scenarios where we might want to capture analytics/telemetry events based on user behavior. Does CloudFlare provide some kind of product for this particular need that we could integrate with, and that would do all of the data storage, summarization, and dashboarding on our behalf? Let's create a follow-up item to do this research after we do the initial release."

### A console "mole", with the errors in it
- **What:** the console as a narrow bottom sheet over the workspace, like Gmail's chat "mole", instead of a pane in the row. It could also take in the error panel, so logs and errors are one place.
- **Today (from 2026-11-16):** the preview pane is the gap the other panes leave, and the editor keeps half the room the tree leaves (`project-docs/preview-raster-perf/`, option 1, 90997bc). The console is a 280 px pane after the editor. With the tree, the console and the inspector open, the preview is 0 px wide on 1024 and 1280 px windows, 73 px at 1440 and 193 px at 1680 (`measure-gap-widths.ts`). You chose to leave it that way until the mole (2026-11-16: "Leave it until the console 'mole'").
- **Needs:** a mockup first: where the mole sits, how it opens and resizes, and how errors show in it.
- **Categories to filter on (2026-12-05):** the redesign should give errors and warnings categories that a user can filter the console by, and when errors move into the console, that work names the categories of errors. Today's rows have what a filter could start from: a compile's warnings carry a code (`WARNING_CODES`, such as `non-finite` and `corner-op`), and the editor's warnings about imported files (note 131) carry none yet, though each is one of three kinds (a data file's key, a CSV file's column, an SVG file's id or class). The order of rows is part of this too: for now the editor's warnings come first, before the program's rows (your answer 3 on note 130, "for now").
- **From, for the categories:** your answer 3 on note 130, 2026-12-05: "we can go with a for now, but please make a note in anticipation of the redesign of the console, that we should try to develop categories of errors and warnings that users can filter on in the console. This is going to be particularly true once we add error messages to the console (and we should identify categories of errors when we do that work.)"
- **From:** your answer 5 on the option 1 mockup, 2026-11-16: "Perhaps we should try to pull the console out of flow as well. In Google's GMail, they have a UI view component call a 'mole'… I think that as a follow-up we should consider mocking up a version of a 'mole' style console, perhaps one that ultimately also combines absorbing errors as well into a unified interface. For now, we will just have to be limited to 72px of viewspace until we are able to circle back on mocking up the new console mole."

### The editor's warnings in the playground
- **What:** the playground's editor underlines what the language services warn about, with the warning's words: a key no item of a data file has (`data/gears.json has no key radus. Did you mean radius?`), a column `columns` left out, and a selector that names an id or a class an SVG file doesn't have (`art/plate.svg has no element with the id outlne. Did you mean outline?`).
- **Today:** VS Code draws these (verify-step7-vscode.ts, C6). The playground draws none of them: its editor marks only what a compile reports, and these come from the language services, which it asks only when a compile fails. A program that reads such a key or element and doesn't use it compiles, and nothing is marked (`verify/svg-import/probe-playground-warning-underlines.ts`, 2026-12-04). The data-import page said the playground underlines a missing key from the day it went live; both pages say "in VS Code" now.
- **Needs:** a mockup first: where a warning's words show (the playground has no place for one beside its underline; compile warnings reach the Console through the program's log), and how it sits with the error panel. Then the warnings themselves: the worker has the files, so it can send them back with a compile that succeeds.
- **From:** note 126, question 2, and note 129 (SVG import's steps 6 and 9).
- **Built, 2026-12-05** (notes 130 and 131; your answer on note 129, "before the push"): the underline over the name, its words in the editor's hover box and as a `warn` row first in the console, for the program in the preview and the modules it imports, made in the compile's worker. Every warning underline shows its words on hover, a compile's own too. Left for the console's redesign: categories to filter on (the console "mole", below).

### A program picker in the Export modal
- **What:** the Export modal lets you choose which program to export (SVG, PNG or PDF), and perhaps several at once, without first showing that program in the preview.
- **Today (2g):** Export, Copy SVG and Snapshot take the program the preview shows. To export another program, you show it with the chip first.
- **Needs:** a design first: how the modal lists the programs (the chip's list, with miniatures?), what its preview shows while you choose, and what file name each export gets. Exporting a program that isn't shown means drawing it without the preview, as the thumbnail render queue above would.
- **From:** your answer 4 on note 67, 2026-11-23: "Copy SVG and Snapshot will be for the currently selected entry point. For the initial release, the same will hold for Export. However, we should add a follow-up item to provide a workflow that supports an entrypoint picker in the export modal."
- **Seen 2026-12-21 (the carton post, B6): every program's export was offered under one file name.** The dialog's title said "Export main" or "Export large", and the file was named after the workspace both times, so the second download took the first one's name. **Built the same day, at your word** ("`${workspaceSlug}--${programRootFileName}`… This way we don't have to instruct the user to change the file name"): in a workspace with more than one program the file is `<the slug in the workspace's address>--<the program's file name>`, such as `cartons--large.svg`; a workspace with one program is named as before. `playground/utils/export-file-name.ts`, `tests/playground-export-file-name.test.ts`, docs/exporting.md "The file's name". A program in a folder keeps the folder, which your first template didn't say; you said to keep it. **Then one rule for every export, at your second word the same day** ("`${workspaceTitle} -- ${path} -- ${filename}`… drop `-- ${path}` if the file is in the root of the workspace"): `<slug>--<folder>--<program>`, a workspace with one program included (`gear-train--main.svg`, where it was `Gear-train.svg`), and the legend's Name field no longer names the file. A snapshot's export is still named after the snapshot.

### The New Workspace card leaves a sample's `pathogen.json` out of its list
- A blog sample that has its own `pathogen.json` (several programs: the carton post's, B6) shows "5 files" in the post's code panel and "4 files in 2 folders" on the New Workspace card, with no row for `pathogen.json`. The workspace it makes does have the file, with the sample's programs in the sample's order. The box post's card, for a sample with no such file, showed a row "pathogen.json new". Seen 2026-12-21 by `project-docs/modules-articles/b6/verify-post.ts`. The count and the missing row are the fault; nothing is lost.

### An SVG export of the drawing alone, for a machine
- **What:** a way to export an SVG file that holds the program's layers and nothing else, for a laser cutter, a plotter or a print shop's cutter.
- **Today:** the SVG export adds things of its own. Read from the real dialog on 2026-12-18 (`project-docs/modules-articles/b5/shoot-box.ts --export`), for a drawing with two path layers: a `<rect id="preview-bg">` the size of the page in the canvas's background colour; a `<g id="pathogen-watermark">` with the text "Created in pathogen.studio" at the bottom right corner (the legend takes its place when "Include legend" is on); an empty `<path id="preview-path">`; and a `<style>` of about 14,000 characters with embedded fonts, though the drawing has no text. The size is `width="328" height="170"`, plain numbers with no unit. Each layer's element has `data-layer-name` and no `id`, where the command line's SVG has both. Nothing in the dialog leaves the rectangle and the text out together. A machine's software would take the rectangle for a shape and the text for lettering.
- **Not this:** an export of one layer, which you declined on 2026-12-17 (two programs do that). This is the whole drawing, without what the export adds.
- **Needs:** a decision on the branding line first, since docs/exporting.md "Branding" says every export carries it. Then a choice in the dialog ("Drawing only"?), and perhaps a real size (`width="328mm"`) with it, which is where physical units would first show.
- **From:** the laser-cut box post (B5), 2026-12-18, checking what its promise "one file, two named layers" comes to in the file. The post says what the file holds and to delete the two additions in the laser's software; part 4's cut file has the same two, and now says so.
- **Built, 2026-12-18** (your answer the same day: "Add a 'drawing only' choice to the SVG export… for the time being"): a **Drawing only** checkbox under Advanced Export Settings (moved there at your word, from under Format), for SVG alone. Kept while the same workspace is exported again; the dialog's settings start from their defaults in another workspace (also your word). The file is the `<svg>`, the definitions the layers use and one element for each layer, with the layer's name as its `id` as the command line writes it; no background rectangle, branding line, legend, grid or embedded fonts; a layer hidden in the inspector is left out. `playground/utils/export-drawing-only.ts`, docs/exporting.md "Drawing only", the checks and screenshots in `project-docs/export-drawing-only/`. Not committed until you have seen the screenshots.
- **Still open:**
  - **Drawing only kept for each program, not for the workspace.** As built, the dialog keeps the choice while the same workspace is exported again, whichever program the preview shows. A workspace with two programs, one to print and one to cut (part 4's place cards), turns it on for the cut file and finds it still on for the sheet to print; the post and the docs say to turn it off again. Keeping it for each program would mean no such step. Your answer, 2026-12-19: "Let's add this as an item to the backlog since it will require us to determine a means of persisting this state." What it needs: a place to keep the choice by program. In the dialog's memory it would last until the page is reloaded, as the other settings do, keyed by workspace and program path (and a renamed or moved program would lose it). Kept with the workspace it would survive a reload and travel with a copy or a download, which means a place in the workspace's stored record or in `pathogen.json`, and a decision on whether the other export settings (the PDF's page size, the PNG's scale) belong there too.
  - **A real size.** The file's `width` and `height` are still plain numbers, which an SVG reader takes as pixels, 96 to an inch. Writing `width="328mm"` needs a place to say what one unit is, which is the physical-units work the survey lists.
  - **The same file from Copy SVG,** which copies the preview's own markup, with its background rectangle and its grid pattern (`drawingSvgMarkup` in `playground/utils/preview-fit.ts`).
  - **`id` on a layer's element in every SVG export,** not only this one. Without Drawing only the playground's file has `data-layer-name` alone, and the command line's has both.

## Publishing and snapshots

After the first release (phase 2 ships with 2e). Each entry comes from your answers on note 58.

### Publish every program's drawing
- **What:** publishing makes a drawing of each program in `pathogen.json`'s list, and the whole set is what's published: the card, the public page, the review.
- **Today (the first release):** publishing shows the main. The card is the main's drawing, the public page draws the main with its imports, and its source is every file (note 58, answer 1).
- **Needs:** a design: how Explore and the public page show several drawings, and how the review screen approves them. The thumbnail render queue (Playground, above) could make each image.
- **From:** your answer 1, 2026-11-14: "For the initial release, we can limit publishing to just the image generated from the first entrypoint (main) in the workspace. However, for a future release, we should actually be generating images for each entrypoint and making the whole collection the published artifact."

### Publish from a snapshot
- **What:** publishing is an explicit action on a snapshot, or makes one when you publish. The snapshot is the record of the code and the image that were published.
- **Today (the first release):** Make public freezes the workspace's last saved files for review. Any later change to an approved workspace's files sends it back to review (note 58, question 2).
- **Needs:** a design round:
  - where the action lives (the snapshot panel, the snapshots page);
  - what re-review becomes;
  - what happens to Make public and Make private;
  - how existing approvals move over.

  A snapshot already keeps a card image, and from 2e every file as drawn and which program drew it. So it could hold the frozen card that note 58's question 9 is about.
- **Then also:**
  - bring back the review modal's ↗, hidden in 2e, as a Start new workspace from the snapshot under review, with every file (note 60, your answer 2, 2026-11-14: "suppress the button for the time being, but bring it back at the point where we move publishing to point at a specific snapshot");
  - **edits made while a submission is pending.** Today they aren't reviewed until the next save after approval (docs/publishing.md). Revisit this when publishing points at a snapshot (note 58, "Step 7, done", your answer 2, 2026-11-17);
  - **what a never-approved Rejected or Flagged card opens.** Today its modal says "No approval record". You expect option 2 of note 58's question (keep what was rejected), with the rejected snapshot as that record (your answer 4, 2026-11-17).
- **From:** your answer 2, 2026-11-14: "I am starting to feel like we should only allow publishing from a specific snapshot (or, when whe publish, we would simply create a snapshot as the reference for the state of the generated image and the code at that point in time.) Publishing should be an explicit action, and I would like to see this workflow changed. Let's add this as a post initial release follow-up."
- **Then also:** "Publishing a workspace with a restricted font", below.

### Publishing a workspace with a restricted font
- **What:** a workspace whose font file's license doesn't allow it can't be published. Some licenses forbid showing the font on a public page, or anywhere outside the buyer's own work.
- **Today (the font-files phase, notes 102 and 103):** a public page never hands out a font file: View source lists it by name and size, and Open as new workspace leaves it out. The drawing is the approved SVG, which names the font without carrying it, and the cards are images.
- **Open:**
  - how a license is known: a font names its license in its own name table (`Font.info(styles).license` and `licenseUrl`; Raleway's is `scripts.sil.org/OFL`), but many commercial fonts don't, or say it in words a program can't read;
  - who decides: the owner declares it when making the workspace public, or the reviewer checks it, or both;
  - what the restriction stops: publishing at all, or only showing the font (the drawing and the cards).
- **Needs:** a design round, together with "Publish from a snapshot": a snapshot would be the record of which fonts were published.
- **From:** note 103, question 4. Your answer (d), 2026-11-30: "based on the font license, we might have to disable the ability to publish certain workspaces if they contain a restricted font. We can add this requirement to the backlog for the time being, and perhaps integrate the restriction on our work to move publishing over to discrete snapshots."

### Snapshots of every program
- **What:** a snapshot can keep the drawing of each program in the list, not only the one the preview shows.
- **Today (2e):** a snapshot keeps the drawing the preview showed, every file as it was then, and which program drew it.
- **From:** your answer 3, 2026-11-14: "We can then circle back at a later point to determine whether we want give the user the ability to snapshot the results of each entrypoint."

### Snapshots of a program that isn't the main
- **What:** note 58's question 4:
  - **(a)** the snapshot panel names the program under its thumbnail (`demos/gears.pathogen`);
  - **(b)** the snapshots page labels it;
  - **(c)** "Start new workspace" opens the new workspace showing that program;
  - **(d)** "Copy code" copies that program's file.
- **Today:** what 2e does for such a snapshot is note 58's question A.
- **From:** your answer 4, 2026-11-14: "Let's hold off on this until a future release based on my answers above."

### Copy for the code examples in the docs and the blog
- **What:** the code examples on docs and blog pages (code blocks, not the embeds) get the same copy icon as every code panel in 2e: at the top right of the example, copying its text, with "Copied" only once the copy has worked.
- **Today:** they have no copy at all. 2e puts the icon in the workspace, the snapshots page, the review modal, the public page and blog embeds (notes 61 and 62).
- **Needs:** the docs build (`scripts/build-docs.ts`, the static page and the docs panel) and the blog build (`scripts/build-blog.ts`) to emit it, and a small shared script to run it. The blog can't be rebuilt while blog edits are in progress in the working tree.
- **From:** your answer on v13, 2026-11-14: "Per the code examples in the doces and blog pages, let's add that as another follow-up item we need to revisit after the initial release."

### Line-by-line differences on a re-review
- **What:** in a re-review, each changed file shows what changed in its text, line by line, against the approved version.
- **Today (2e):** a re-review marks each file new, changed, moved or removed, with a line for a new main and for a folder added or removed. The marks come from comparing the two manifests by hash, without reading any text (note 59, question 4).
- **Needs:** the approved and submitted texts of each changed file (the admin can read both from 2e), and a diff view in the review modal.
- **From:** note 59, question 4, agreed 2026-11-14. Line-by-line differences were put on the backlog there.

### Public workspaces from before reviews
- **What:** 16 of your own early workspaces are still listed on Explore (places 21–36) but were never reviewed. Each has no approval record, `isPublic: true` and an index entry without an owner handle (note 58, "The count").
- **Today (from 2e):**
  - only the owner can open `/workspace/…`, so a visitor clicking one of these cards gets "You do not have access to this workspace";
  - Make public does nothing for them, since `updateWorkspace` submits only when the record isn't public (`router.ts:618`).
- **The fix, built and rehearsed but not run:** `tmp/2e-step8/unpublish-unreviewed.ts`, not committed; note 58 has its design and its dev rehearsals. It calls the existing admin Unpublish for each Explore entry without an approval: off Explore, `isPublic` false, and Make public works again. It needs the production admin token.
- **Not done:** a read-only scan of every production workspace for others in the same state that aren't on Explore. Their owners' Make public is stuck the same way.
- **Could go with it:** a visitor at an approved workspace's playground link goes to its public page instead of "no access". That doesn't help these 16, which have no public page.
- **From:** your answer, 2026-11-17: option 2, leave them as they are.

### Snapshots over 50 MB
- **What:** a way to snapshot images larger than 50 MB. You've seen an SVG of 80 MB.
- **Today:** the browser refuses before uploading: "This render is … Snapshots are limited to 50 MB. Try a lower Precision, or export it directly." (`playground/services/snapshot-controller.ts:213-220`). The server checks the same limit (`SNAPSHOT_LIMITS.svgBytes`, `website/api/snapshots.ts`). Nothing records a refusal.
- **Needs:**
  1. first, a count of refusals ("Usage events", above);
  2. then a way to take larger uploads. The Worker reads the whole form with `request.formData()`, and a 49 MB upload was checked only against the local runtime.
- **From:** your answer 7, 2026-11-14: "although that are some snapshots that get quite large (where the SVG was as large as 80MB)...we don't have to accommodate that immediately, but we might want to log when users try to snapshot an image result that exceeds our cap." Later the same day: "50MB for a snapshot's image is a fine limit." So this waits until the refusal counts say otherwise.

### Download workspace on a public page
- **What:** a visitor on an approved workspace's public page can download its approved files as a .zip, as the owner's Download workspace does in the workspace.
- **Today (2g):** Download workspace is in the owner's ⋮ menu only. A visitor can read every file on the public page (View source), or copy them all with Open as new workspace, and download that copy.
- **Needs:** where the link sits on the public page, and the .zip built from the approved files (the `source.json` the fork already reads), not the live ones.
- **From:** your answer 5 on note 67, 2026-11-23: "Agreed, yes, but add it to the backlog for the time being."

## Language

### ~~Assigning to a named property: `here.count = here.count + 1`~~ (built 2026-12-22)
- **Built:** `obj.key = value` sets a key of a plain object, as `obj['key'] = value` does (docs/objects.md "Writing Properties"; `tests/object-property-assignment.test.ts`; `project-docs/object-property-assignment/`). With it, an enum's members became fixed. The two posts it had cost a rewrite use it: the weaving draft's kit (`draft.at = at;`) and the crease pattern's (`here.mountains = here.mountains + 1;`).
- **From:** note 25's open questions, and note 37, question 3. Your answer, 2026-12-22: "let's go ahead and add it now, and then update affected blog posts to use the updated syntax".

### A write to a built-in value's property says only "Cannot assign to property 'x'"
- **What:** `corner.x = 5;` on a `Point` (or a `Color`, the `viewbox`, a string, a number, `null`) stops with `Cannot assign to property 'x'`, with a line and no column. Now that a plain object takes the write, a reader will try it on a Point next. The message could name what the value is and what to write instead: `Cannot assign to corner.x — a Point's values are fixed. Make a new one: Point(5, corner.y)`.
- **Needs:** a decision on the wording per kind of value (the `viewbox` docs and a test quote today's message), and the column.
- **From:** building `obj.key = value`, 2026-12-22 (`project-docs/object-property-assignment/01-what-was-built.md`).

### A write through a variable named with a path command's letter is misread
- **What:** when the variable at the start is one letter that is also a path command, a write two steps deep is read as a command: `let c = { m: { z: 0 } }; c.m.z = 1;` says `Undefined variable: m`, and `let a = [{ b: { c: 1 } }]; a[0].b.c = 2;` says `Property 'b' does not exist on array`. `rows[0].b.c = 2;` and `shape.m.z = 1;` work. The docs already say those letters are commands, and samples don't use them as names; the messages don't say that is the cause.
- **From:** the code review of `obj.key = value`, 2026-12-22. Not traced in the grammar.

### A loop variable that hides a function says "is not a function"
- **What:** `for (crease in creases) { … crease(start, end, kind) … }` fails with "crease is not a function", since inside the loop `crease` is the loop's variable. Nothing is wrong with the rule; the message could say that a variable of that name is in the way and where it was declared.
- **From:** friction 117 (the crease pattern post), where it cost a compile and a rename (`fold`).

### A colour without quotes in a YAML file
- **What:** in YAML `#` starts a comment, so `stroke: #1f2a44` reads as `stroke: null` and the colour is thrown away, with nothing wrong as far as YAML goes. Pathogen would notice the one pattern (a key with no value, and the comment after it exactly a hex colour) and say so: a log line at the import in every tool, as a CSV import's log lines are, and the line marked in the playground's YAML editor. Proposed wording (note 133): `data/palette.yaml line 1: #1f2a44 starts a comment here, so stroke is null. For the colour, write "#1f2a44".`
- **Today (once YAML import is built):** the file is read as YAML says and nothing is said. The docs' YAML section tells you to quote a colour.
- **Needs:** the parsed document's comments with their places (the `yaml` library keeps them on nodes); a rule for which comments count as a colour (`#rgb`, `#rrggbb`, `#rrggbbaa`); a mockup of the mark in the editor.
- **From:** note 132, question 5, and note 133. Your answer, 2026-12-05: "For the time being I would say that we will not auto-detect colors as values in yaml, but we can add that to our backlog and circle back on it at another time."

### Default import of a drawing
- **What:** `import badge from "./badge.pathogen";` gives that file's drawing as a value to place (decision 5 in `02-decision-log-v1.md`).
- **Today:** any default import is an error that shows the `{ }` and `* as` forms.
- **Open:** the use case. Since step 5e only `module;` files can be imported and modules never draw, so this would mean importing an ordinary program, reopening that rule. It also needs a value type for "a drawing" (placement, layers, ViewBox). SVG import (phase 4) is the closest relative.
- **From:** plan 12 decision 25 ("1b, after a design round"). Delayed by you on 2026-11-05: "I'm not sure I understand the use case for this or believe it is a priority."

### Placing a whole SVG file as artwork
- **What:** one call that draws an imported `.svg` file as it looks, colours and all: every shape with its own fill and stroke, in the file's order.
- **Today (SVG import, note 116):** an import gives shapes as PathBlocks, and each element's paint as a style (`el.styles`). Drawing a whole coloured file means a layer per shape, written by hand or in a loop.
- **Needs:** a value that holds many styled shapes, which Pathogen doesn't have: one PathLayer is one path with one style. "Default import of a drawing" above needs the same value.
- **From:** note 116, question 1, option (c). Your answer, 2026-12-03: "I like all three of these, but let's do b, and add c to the backlog."

### An SVG file's gradient as a Pathogen gradient
- **What:** a fill or stroke that's a gradient in an imported `.svg` file comes through as paint: the file's `<linearGradient>` or `<radialGradient>` becomes a Pathogen gradient, and `el.styles` names it.
- **Today (SVG import, note 117):** `el.styles` reads such a fill as `none`. `el.computedStyles` gives the reference as text (`"url(#fade)"`), and the gradient's element is found by a selector, with its attributes and its stops, so a program can rebuild the gradient by hand.
- **Looks feasible:** SVG's `<linearGradient x1 y1 x2 y2>` with `<stop offset stop-color>` is nearly the shape of `LinearGradient(id, x1, y1, x2, y2) {|g| g.stop(offset, color) }`.
- **Open:**
  - `gradientUnits="userSpaceOnUse"` and `gradientTransform` (Pathogen's gradients use the shape's box);
  - a gradient that takes its stops from another with `href`;
  - `spreadMethod`;
  - a gradient needs an id in the program's output, so who names it;
  - patterns, which are a larger question.
- **From:** your answer 2 on note 117, 2026-12-03: "It's also not out of the realm of possibility that we could regenerate the native SVG gradient into a pathogen-lang compatible interface/bridge. But we would put that on the backlog."

### An option for how an SVG shape's stroke width is read
- **What:** a way to ask for the paint with the stroke's width as written, in one call, such as an option on the style.
- **Today (SVG import, note 117):** `el.styles` gives the width as drawn (scaled with its group), and `el.computedStyles['stroke-width']` gives it as written, to merge over the style with `<<`.
- **Waits for:** someone needing more than the two.
- **From:** your question on note 117's answer 5, 2026-12-03: "is this a place where we might have to provide an opportunity to include transform options where the user can choose between the two to produce the preferred styling?" Answered by the two members ("Agreed on el.styles plus el.computedStyles").

### The `demo { }` block
- **What:** a block in a module that runs only when the module itself is compiled, so a library can show itself.
- **Today:** a module's preview is empty, with the notice "This file is a module: a module doesn't draw, so its preview is empty. To see its fns draw, open a program that imports it."
- **From:** the step 5e decision (`23-modules-are-libraries-plan.md`). Delayed by you on 2026-11-05: "I am not sure that we need to focus on the demo block."

### Text imports and string methods
- **Struck, 2026-12-11 (note 101):** text imports are off the list for good. Your words: "I am not interested in pursuing .txt imports because I feel like users could pretty easily use another programming language in order to convert the .txt files to a more structured format we support. I would like to permanently strike it from the list." The string methods below were held only because of text imports; they stay here as their own item, with no use case driving them, until you say otherwise.
- **What:** `import profile from "./data/profile.txt";` giving the file's text as a string, and string methods for reading it: `lines()`, `trim()`, `split(separator)`, `replace(find, replacement)`, `startsWith()`, `endsWith()`, `toNumber()` (note 72, question 3).
- **Today:** a `.txt` path is an extension Pathogen doesn't read; `.split()` splits into characters only.
- **Open:** what to support. Reading text formats well takes regular expressions, which the first round leaves out.
- **Drafts:** `held-text-imports/` (the docs as drafted, the `profile.txt` example and the string-method sections).
- **From:** note 74. Held by you on 2026-11-24: "In order to do that adequately, we would need to support regular expressions and that is too out of scope for the initial round of work. So let's put a hold on .txt files for the time being until we have a better idea of what we want to support."

### Fn and enum bindings fixed in every file
- **What:** decision 30 option (b): fn and enum names behave like `const` in every file, and enum members can't change. Breaking; needs its own audit and KV check.
- **Today:** imported fns and enums are fixed; inside one file `f = 3` and `Dir["Up"] = "zz"` still work.
- **From:** plan 12 decision 30 (a), "propose separately".

### Positions on every evaluator error
- **What:** errors in the compiled file that have no line today get one, as errors in imported files already do.
- **Why it waits:** it changes error text, so it needs its own audit (plan 12 amendments, "Step 3, positions").

### `@font` file paths follow a moved file
- **What:** when font files can be added to a workspace, moving a file updates its relative `@font "./fonts/…"` paths, and moving a font file updates the `@font` lines that name it, as moving a file does for imports.
- **Today:** a workspace holds only `.pathogen` files, and an `@font` file path in a workspace gets a warning that suggests a Google Fonts family (note 51), so a move can't break one. `importEditsForMoves` (`src/host/move-imports.ts`) rewrites imports only.
- **Needs:** the same edits over `planFontDirectives`' paths, in the same function, when fonts arrive (note 50's data files and fonts).
- **From:** 2d step 1 (note 52), 2026-11-09.
- **Taken into the font-files phase** (note 102's proposed rules, 2026-11-30).

### Fonts in SVG outputs
- **What:** the SVG outputs keep a TextLayer's font: SVG export, the CLI's `--output-svg-file`, and the public page's drawing (the approved SVG). Either embed the fonts a drawing uses, as `@font-face` with the font as data, or outline the text into paths in its font.
- **Today:** they name the family and carry no font, so text shows in a fallback unless the viewer has that font installed. True of Google fonts too. A workspace font makes it plainer: it's on nobody's machine. The font-files phase covers the raster outputs (PNG export, and thumbnails and snapshot images if their rasterizer can take an embedded font) and the PDF, which already outlines.
- **Open:**
  - embedding costs size (a font is up to 20 MB, and the approval SVG is capped at 12 MB; keeping only the characters drawn would cut it);
  - docs/security.md forbids `url()` and `<style>` in compiled output, so tool-embedded fonts would need an exception;
  - some font licences allow embedding and some don't;
  - outlining is exact and ships no font, but the text can't be selected or edited.
- **From:** note 102, question 1. Your answer on 2026-11-30: (c), "SVG outputs wait on a backlog entry to choose between (a) and (b)".

### Hover on a font's path
- **What:** hover on the path in `@font "./fonts/Raleway-Bold.ttf";` shows the font view's details: the name to write in `font-family`, the font's own family and weight, its size and how many characters it has.
- **Today:** no editor hovers on `@font`. The font-files phase adds completion of the path in all three editors (note 102, answer 5).
- **Needs:** the font's bytes in the editors' language services. The VS Code language server has them; the playground's language services don't.
- **From:** note 102, question 5. Your answer on 2026-11-30: (a), with hover on the backlog.

### A call node in the grammar
- **What:** `gear(3)` and `.drawTo(x)` parse to a node of their own (a call, with its name and its arguments), so that "this name is being called" is a fact of the syntax tree.
- **Today:** a call is an `Identifier` followed by a sibling `ArgList`, and a method call is `"." Identifier ArgList`; nothing in the tree joins them. Function and method names are coloured (2026-12-15) by a second pass that looks at each name's neighbours and lays an overlay over the editor's tree (`src/parser/highlight.ts`, "Function names"; `src/parser/editor-parser.ts`). It is tree-driven and tested, and it has three costs: a pass over the tree on every parse, a look at the text before a name to tell a method from a function, and `resolveInner` on a name landing in the overlay's node. The pass was timed on 2026-12-15 (`tmp/fn-colour-perf/probe.ts`, the editor's parser re-parsing after one typed character): 3.1 ms with and without it at 1,100 lines; 32 ms without and 34 ms with at 11,000 lines; 74 ms without and 107 ms with at 22,000 lines.
- **Needs:** the grammar (and a regenerate), the AST builder, the path-args shadow grammar, the formatter (a missing case deletes source), the language-services walkers, the all-syntax fixture, and the three surfaces checked. VS Code's TextMate grammar already scopes calls and methods as functions, so nothing changes there.
- **From:** the function-name colour mockups (`project-docs/modules-articles/verify/function-colour/`, modules-articles note 19). The mockups' author would have shipped this first; it was put here so the colours could ship with the six posts.

### `??`: a value, or another when it is missing
- **What:** `row.size ?? 10` is `row.size` unless that is `null`, and then `10`. The right side is worked out only when it is needed.
- **Today:** a table with a gap is read with a ternary, `row.size != null ? row.size : 10`, which names the value twice. `&&` and `||` can't do it: they answer `true` or `false`, never one of their sides (decided 2026-12-16, docs/syntax.md "Logical Operators"), and `||` would be wrong for it anyway, since 0 is a real size and `0 || 10` would be taken as missing.
- **Needs:** a new operator, so the whole syntax checklist: `docs/syntax.md` first, the grammar (and a regenerate), the AST and its builder, the path-args shadow grammar, the evaluator, the formatter (a missing case deletes source; its precedence table), the TextMate grammar, the highlight tables, type inference, and the three surfaces. To settle first: where it binds (JavaScript puts it below `||` and forbids mixing the two without brackets), and whether only `null` is "missing" (yes: there is no `undefined`).
- **From:** the `&&` fix, 2026-12-16. The user asked for it as a follow-up.

### `?.`: a key of something that may not be there
- **What:** `order.customer?.name` is `null` when `order.customer` is `null`, where today it stops the program. With `??` it reads a deep value in one line: `order.customer?.address?.city ?? 'unknown'`.
- **Today (checked 2026-12-16, `tmp/modules-articles/b1/probe/missing.ts`):** a key an object doesn't have is `null`, with no error. The next step down is an error: `row.maker.name`, when `row` has no `maker`, is `Cannot access property 'name' on non-object value`, and the message has no line number. So one level of a table can have gaps and two can't, without a test in between: `row.maker != null && row.maker.name`.
- **Needs:** as `??`, plus the tokenizer question that is this one's real cost: `?.` beside the ternary's `?` and a number that starts with a dot (`a ?.5 : b`), which JavaScript settles by looking one character ahead. Also `?.[index]` and `?.method()`, or a decision to leave them out; member completion and hover after `?.`; and what an array index out of range should be, since `list[5]` on a short list is an error today, not `null`.
- **Worth doing with it:** the line number on `Cannot access property … on non-object value` ("Positions on every evaluator error", above).
- **From:** the same conversation, 2026-12-16. The user asked whether it belongs here; it does, after `??`, which is the smaller and more often wanted of the two.

### Asking what kind of value something is
- **What:** `isNumber(value)` and its relations, so a program can ask what a value from a data file is before it uses it. `if (isNumber(fret) && fret > 0)` says what the code needs; `fret != null` only says what it isn't.
- **Today (the same probe):** there is no such function. `!= null` passes a string, a list and an object, and the comparison after it then fails with `Binary operator > requires numeric operands`. Nothing tells a whole number from one with a fraction but `floor(v) == v`, which itself fails on a string.
- **Proposed (2026-12-16, for the user's go-ahead):** `isNumber`, `isInteger`, `isString`, `isBoolean`, `isArray`, `isObject`, `isAngle`, `isNull`, each taking any value and answering `true` or `false`, never an error. The questions that need the user: the names (`isInt` or `isInteger`; whether `isFloat`/`isDecimal` is wanted as "a number that isn't whole"); whether `true` is a number (it is one in arithmetic today); whether an angle is a number (it compares and adds as one). No program in the repository declares any of these names (`scripts/check-builtin-collisions.ts`, 1,581 programs, 2026-12-16); stored workspaces haven't been checked, which needs a read-only export of production and so the user's word.
- **Needs:** new built-in names, so the collision check over stored workspaces, `docs/stdlib.md` first, `src/stdlib/`, `src/pathogen-api.ts` and `generate:completions`, the three surfaces, and the CHANGELOG naming each.
- **From:** the user, 2026-12-16, reading the chord kit's `fret != null`.
- **BUILT 2026-12-16** (docs/stdlib.md "Type Tests", `src/stdlib/type-tests.ts`, `tests/type-tests.test.ts`), on the user's answers the same day: `isInteger` spelled out; no `isFloat`/`isDecimal` (`isNumber(v) && !isInteger(v)` says it); `isNumber(true)` is `false`; `isNumber(30deg)` is `false` and `isAngle` is `true`, so each value has one type. Stored workspaces were checked after a read-only export the user allowed. Left for later, not asked for: handing one to an array method as a worker (`cells.filter() << isNumber` is refused, as every standard function is there; write `cells.filter {|cell| return isNumber(cell); }`), and tests for the built-in types (`isPoint`, `isColor`).

### A warning when a program's own function is tested without being called
- **What:** `fn ready() { … }` and then `if (ready)`: the test is always true, because a function is a value. A built-in named this way is an error since 2026-12-16 (docs/syntax.md "Logical Operators"); a program's own function is allowed, and silent. A warning in the console ("`ready` is a function, so this is always true: did you mean `ready()`?") would say so without stopping a program.
- **Today:** no error and no warning. The docs say it: "`if (ready)` is always true, so write `if (ready())`".
- **To settle:** which names get it. A name declared with `fn` and written directly in the test is the clear case. A variable or a parameter that holds a function must stay silent: `if (after && after() > 0)` is how a program asks whether it was handed a function at all, and `after` could have been `null`. So the evaluator has to tell a `fn` declaration from a variable that was assigned a function, at the place the test is asked (`countsAsTrue` in `src/evaluator/index.ts`, and `caseMatches` for a guard); whether an imported function counts; and whether the editors show it as a diagnostic as well as the console (the warning mechanism does both: `warn()` and a code for `--strict`).
- **Needs:** `docs/syntax.md` and `docs/debug.md` (the list of warnings) first; a warning code; tests beside `tests/logical-operators.test.ts`; the three surfaces.
- **From:** the user, 2026-12-17, approving the built-in refusal: "this is fine for now, although I wonder if we should at least display a warning in the console?"

### Setting a key on an object with a dot
- **What:** `draft.at = Point(10, 20);` sets the key `at` on the object `draft`, as `draft['at'] = Point(10, 20);` does today.
- **Today (checked 2026-12-16, building the weaving kit):** the dot form is refused with `Cannot assign to property 'at'`, for a key the object already has and for a new one. The bracket form works for both. Reading is the other way round: `draft.at` and `draft['at']` both read. The weaving kit builds a new object in its place, `{ ...draft, at: at }`, which is the better style for a value handed in from a data file but shouldn't be the only one that works.
- **Needs:** `docs/syntax.md` first (objects: reading and setting a key); the evaluator's assignment to a member; a decision on what stays refused and what the message then says (a key of a Point, a Color, a layer, an imported value, which is fixed, and a `const`); type inference and hover for the key afterwards; the three surfaces.
- **From:** the weaving post (modules-articles note 25, friction log 2026-12-16). The user: add it, 2026-12-16.

### `includes`, `indexOf` and `join` on a list
- **What:** `lifted.includes(shaft)` answers whether a list holds a value; `names.indexOf('flax')` answers where (and `-1` or `null` when it doesn't: to settle); `parts.join(', ')` makes one string of a list.
- **Today (checked 2026-12-16, the same kit):** none of the three is a method of a list. The kit's `warpShows` loops over a treadle's shafts and returns at the first match, four lines for what `draft.tieUp[treadle - 1].includes(shaft)` would say. `join` was reached for in a check that printed a list (`.join` is "unknown" on a list) and a loop was written in its place; the published kit doesn't need it.
- **Needs:** `docs/` first (the arrays section of `docs/syntax.md` or `docs/stdlib.md`, where the other list methods are); the struct-properties registry (`struct-properties.ts`); `src/pathogen-api.ts` and `generate:completions`; what "the same value" means for `includes` and `indexOf` (numbers and strings by value; a Point, an object or a list: by its parts, or never; an angle against a number); a string has `.includes(substring)` already (docs/syntax.md, strings), so the list's should read the same way, and a string's `indexOf` belongs in the same change; the three surfaces. Methods on a value are not built-in names, so no collision check.
- **From:** the weaving post, as above. The user: all three are useful, 2026-12-16.

### Fitting and wrapping a line of lettering
- **What:** a way to say "this line of glyphs, no wider than this room" and "these words, broken over lines no wider than this room", so a program doesn't measure and place glyphs by hand. Fitting makes a line smaller until it fits; wrapping breaks it at spaces.
- **Today (checked 2026-12-17, building the place card kit):** `PathBlock.fromGlyph(words, style)` gives a list of glyphs, each with an `advanceWidth`, and that is all. The kit's `lettering(words, style, at, room)` adds the advances up, works out `min(1, room / width)`, and draws each glyph scaled, moving the pen by the scaled advance: fourteen lines, in `website/blog/samples/post67/03-sheet/parts/edges.pathogen`. It reads well as teaching, and every project with a name in it would write it again. Wrapping is not written anywhere: a name too long for its card is set smaller, however small, and the post says so under "Still missing". A text layer has no measure a program can read, so text set as text can't be fitted at all.
- **To settle:** where it lives (a method of the glyph list such as `.fitTo(room)` and `.wrapTo(room)`, a function of the standard module, or an option of `fromGlyph`); what comes back (a path block the program places, as the user's rule for a kit's lettering has it for text blocks); whether fitting may also enlarge; the anchor (start, middle, end) and the line height for wrapped lines; kerning, which adding advances ignores; whether a text block (`&{ }`) gets a width a program can read.
- **Larger than this entry.** The user, 2026-12-17: "we have a fairly limited and naive toolbox for laying out text, and there are many investments we could make to elevate what we can give to our users. But that is a much larger effort that we should leave for a later time." This entry is the first tool of that effort, not the effort.
- **Needs:** `docs/path-blocks.md` (or `docs/text-block.md`) first; a collision check for any new built-in name; `src/pathogen-api.ts` and `generate:completions`; the three surfaces.
- **From:** the place card post (modules-articles notes 28 and 29, friction log 68). The user: add it, 2026-12-17.

### A comment that tells the formatter to leave a statement as written
- **BUILT 2026-12-17** (modules-articles note 30; `docs/syntax.md` "Keeping code as you wrote it: `// format-ignore`"). The user chose the words `// format-ignore` and both reaches: the next statement, and a `// format-ignore-start` … `// format-ignore-end` pair. What was settled of the list below: it works between statements and between the items of a text body, and not inside a list or a call (a comment inside a statement already keeps that statement as written), in a style block, or between the cases of a `switch`; a file that uses it is formatter-clean; the rule for published samples is in `website/guidelines/code-example-guidelines.md`; hover says what a working comment keeps. **Left open:** completion after `// `; a warning in the editor for a comment that looks like one of the three and is not acted on (hover shows nothing there, which is the only sign); the pair between the cases of a `switch`. The rest of this entry is kept as it was written.
- **What:** a comment on the line before a statement, as Prettier's `// prettier-ignore` is, that makes the formatter print that statement exactly as its author wrote it. The case that asked for it is a list that is a picture: a cross-stitch motif as rows of text reads only with one row to a line, and the formatter packs short rows several to a line.
- **Today (checked 2026-12-17):** there is no such comment. The formatter writes a list of plain values on one line when it fits in 60 characters, packs a longer one several items to a line, and writes one item to a line only when an item is over 12 characters as written (`src/language-services/formatter.ts`). So the cross-stitch post's heart was made eleven squares wide to get rows that stay one to a line (modules-articles note 27, friction 64), and a call with an object literal was redesigned to keep it on a line (friction 63). The user said no to a rule that keeps a list one item to a line (2026-12-17); this is the other answer, the author saying so case by case.
- **How it could work:** the AST keeps a comment as an item of the statement list it is in (`pushComment` in the formatter), and the formatter already prints a statement from its own source text when it holds a comment the AST has no place for. So the statement after the comment can be printed from the source between its offsets, at the indent the formatter gives its neighbours for the first line, with the lines after it left as they are.
- **To settle:** the comment's words (`// format-ignore` reads plainly; `// prettier-ignore` is the one people know and is another tool's name); its reach (the next statement only, as Prettier's; or a pair, off and on, for a run of statements); whether it works inside a list or a call's arguments (one item), in a style block and in a text body; what `validate:samples`' "formatter-clean" check and the blog's samples rule say of a file that uses it (clean, since formatting it changes nothing; but a guideline for when a published sample may use it, or it becomes the way round every wrap); whether the editors mark the comment (a hover that says what it does, completion after `// `).
- **Needs:** `docs/` first (where the formatter is described: `docs/syntax.md` "Comments", and the CLI's and VS Code's formatting notes); the formatter, with tests beside its others (a statement kept to the letter, the statement after it formatted, the comment itself kept, formatting twice changes nothing, a list as a picture); `format:samples`, `validate:samples`, the playground's and VS Code's Format Document (one formatter, so one change, but each is tried); a note in `website/guidelines/code-example-guidelines.md`.
- **From:** the user, 2026-12-17, looking at the cross-stitch post's heart: "Should we consider adding something like 'prettier-ignore' in order to ensure that code formatting for a given block or statement is skipped by our formatting tools? That might be something useful to land for this release as a 'learning' from the process of writing these domain specific posts." Recommended, and proposed for building before the next post (note 29); not built until the user picks the comment's words and its reach.

## Bugs

### `difference` leaves a line across the opening when the cutter starts exactly on the edge
- `@{ h 120 v 50 h -120 z }.difference(@{ m 55 0 h 10 v 18 h -10 z })` gives `m 0 0 l 55 0 l 10 0 l 55 0 v 50 h -120 l 0 -50 z m 55 0 l 0 18 l 10 0 l 0 -18 z`: the plate's top edge whole (split in three), and the bite as a ring of its own that closes back along that edge. As a filled region it is right, since the ring is wound against the plate. As an outline it is wrong: the stretch from 55 to 65 is drawn twice, a stroke shows a line across the slot's mouth, and `offset` treats the ring as a hole inside the plate. A cutter that starts above the edge (`m 55 -5 …`) gives the right outline, `… l 55 0 l 0 18 l 10 0 l 0 -18 z`. The same with the cutter drawn the other way, and with a round foot (checked 2026-12-18, `tmp/b5/probe6.ts`). Found drawing the cable slot of the box post (B5); the post tells readers to start a cutout above the edge it opens, and says under "Still missing" that this is a fault.
- **Where to look:** the shared-edge rule for `difference` in `selectSegments` (`src/evaluator/boolean-ops.ts`, §2.13: both copies of a shared stretch are dropped), and why the plate's copy is kept here. A fix needs the audit's care (`project-docs/path-block-boolean-operations-audit/`), and a test with the cutter flush to one edge and to two.

### A boolean result follows the first shape's direction
- **The docs said otherwise until 2026-12-18,** in two places in docs/path-blocks.md: under `offset` ("On pieces produced by `cut()` and results of boolean operations, winding is canonicalized with material on the left, so a positive distance always grows the piece outward") and under `normal(t)` ("guaranteed"). True of `cut()`. Both sentences now say what happens, and so does a line under "Boolean Operations" (reviewed; they wait for the user's approval with the box post). What is left here is the behaviour. A boolean result is wound the way its first operand was drawn: `@{ v 50 h 120 v -50 z }.difference(cutter).offset(1)` (a plate drawn anticlockwise) comes back 118 by 48, shrunk, where the same plate drawn clockwise grows to 122 by 52 (checked 2026-12-18, `tmp/b5/probe6.ts`). The same is true of a plain shape with no boolean operation, where the docs promise nothing. `xor` gives two pieces that can be wound opposite ways when its operands were.
- **The choice:** wind every boolean result clockwise, so that `offset` and `normal(t)` never depend on how a shape happened to be drawn (a change to what existing programs draw wherever a first operand was drawn anticlockwise: dashes, `partition` and `get(t)` would run the other way round, so it needs a look at stored workspaces first), or leave it as the docs now describe it. Found with the fix below it in the changelog (opposite-wound operands, 2026-12-18), which made the second operand's direction stop mattering and left the first's alone on purpose.
- **Your answer, 2026-12-18:** "Let's put this on the backlog to revisit...I feel like I need to have some diagrams and more context in order to better assess what the request is here." The docs changes were approved the same day, so the docs describe today's behaviour.
- **To bring next time, before asking again:**
  - a diagram of one shape drawn clockwise and the same shape drawn anticlockwise, with arrows along each outline, showing that they fill the same area;
  - the same pair after `offset(1)`: one grows and one shrinks;
  - the same pair after `difference` and then `offset(1)`, which is the case the docs used to promise;
  - what `normal(t)`, dashes, `partition` and `get(t)` do on each, since those are what would change;
  - a count of the published samples and stored workspaces where a boolean operation's first shape is drawn anticlockwise (a read-only export of production needs your go-ahead), so the cost of a change is a number.

### A path command swallows a call on the next line
- `M at.x at.y` on one line and `upper.draw();` on the next is read as one statement: the call becomes a third argument of the `M`. It compiles, and Format Document then joins them, `M at.x at.y upper.draw()`, which is how it was seen (2026-12-18, writing the box post's first sample). The drawing happened to come out right. A statement that starts with a name and a dot is not a number, so the path command could end there; or the formatter could refuse to join what the author wrote on two lines. The sample uses `drawTo(x, y)` and has no `M`.
- **Format Document takes away the `;` that prevents it** (seen 2026-12-21, `project-docs/calc-strictness/probe-format-2.ts`). `h 5;` then `both().draw();` draws; formatted, the command loses its `;`, the call is read as its argument, and the program stops with "Function both did not return a valid path value". Fixed that day for one case only, a next statement that starts with `(`, where the formatter now keeps the `;`. A next statement that starts with a call (`both().draw();`) is still broken by formatting. A method on a name (`shape.draw();`) is not.

### On a phone, an embed's zoom controls cover the foot of its drawing
- **What:** at 390 wide the `− Fit + 100%` bar (60% opaque) sits over the bottom of a `<mini-workspace>`'s preview. A drawing with words at its foot has them covered: the page check of the crease pattern post found both legend lines of its first sample under the bar.
- **Today:** worked round in that post's three one-file samples by making the page taller than the drawing (a comment in each says why). Part 6's drawings escape it only because their words sit higher.
- **A fix:** Fit could leave the bar's height free below the drawing on a narrow screen, or the bar could sit under the preview there. It touches every post's embeds, so it wants a mockup.
- **From:** note 37 (`b7/verify-post.ts`).

### `check-links` doesn't check a recording
- **What:** it checks that every image on a page loads as an image; an `.mp4` in a `<video>` (website/blog/CLAUDE.md "Recordings") isn't looked at. The one post with a recording has a page check that plays it.
- **Also:** the dev site answers a Range request for the `.mp4` with 200 and the whole file, so a recording plays there but can't be scrubbed, and Safari on a phone wants ranges. Cloudflare Pages should answer 206 in production; `verify/prod-check.ts` should ask after the push that publishes the first recording.

### Left from the review before the 2026-12-21 push
- **Format Document and a comment after a path command's `;`.** `M 0 0; // note` followed by a line that starts with `(`: the `;` the formatter puts back lands after the comment's text, the formatter then sees a comment it would lose, and leaves the whole file unformatted. Nothing is corrupted. The `;` should go at the end of the command's own text.
- **An export's file name has no limit on its length,** and a workspace whose name has no Latin letters comes out as dashes (`safeFileName`). The scratch workspace's file is `untitled--main.svg`.
- **Some errors still read line 1, or a line that isn't theirs.** One whose message starts like a file's (`Font.info: …`) is taken for placed and left alone; one raised after the last statement (subscriptions, building the result) takes the last statement's line; one swallowed inside a style value leaves the line of the function it came from behind it. All were on line 1 before, so none is worse.
- **A `calc()` that isn't arithmetic inside a CSS function's arguments** (`drop-shadow(calc(a > b) …)`) is still kept as raw text and refused by the style checker in its own words, where the same `calc()` as a whole value now gets the rule's message (`css-function-resolve.ts`).

- **`validate:samples` passes a label that a later shape covers.** The label rule asks only that a text lie wholly inside one shape's fill and touch none of its stroke; it doesn't ask whether a shape drawn afterwards sits on top of the text. None of the 212 texts the rule passes today is covered (each was looked at in the audit), so this is a gap in the gate, not a wrong drawing.

### A test that times out when the whole suite runs
- `tests/playground-svg-file-view.test.ts`, "the view writes 200 lines as it opens and the rest a moment later…": about 2 seconds alone, and over its 5-second limit in three of roughly ten full-suite runs on 2026-12-21 (the dev stack was up each time). It waits on real timers. It passed in the other runs and every time alone, and nothing changed that day touches the SVG file view. Either a longer limit for that one test or fake timers would end it; left as found.

### An error inside a `return`'s value, an `if`'s condition or a `${}` is dropped
- A `return`'s value, an `if`'s condition, a `for`'s list, a `calc()` in a path argument and a template's `${}` are each parsed again on their own, as a small program. An error the builder raises inside one (a `break` outside a loop in a returned block, a malformed `case` pattern in a returned `switch`) is caught and dropped: the value becomes `null`, the condition `true`, with no message. Found 2026-12-21 building the rule that `<<` can't be in `calc()`: `return calc(a << b);` returned `null`. That rule's error is now carried through and placed (`BuildRuleError` in `src/parser/ast-builder.ts`); every other builder error there is still dropped. The fix is to throw them all as `BuildRuleError`, after a look at what each would newly stop.
### A ViewBox that doesn't start at 0 0 is cut in every export, and likely in snapshots and thumbnails
- **FIXED 2026-12-18,** the same day, at the user's word ("Yes, let's fix this now"). Every copy of the preview takes its frame's corner from the drawing itself: `canvasOrigin` in `playground/utils/svg-snapshot.ts` reads it from the preview's background rectangle, which a stored snapshot keeps too. The Export dialog (preview, legend, branding line, SVG, PNG, PDF), the export-size estimate, snapshots, thumbnails and the thumbnail crop dialog use it. The checks are in `project-docs/export-drawing-only/verify-drawing-only.ts`, section M. **Left:** snapshots and thumbnails made before the fix keep their cut pictures until they are made again (a stored snapshot's SVG holds the whole drawing and its corner, so its picture could be re-framed where it is shown; not done).
- **Seen 2026-12-18** (`project-docs/export-drawing-only/verify-drawing-only.ts`, section M, with `origin.pathogen`: `define ViewBox(-100, -50, 200, 100)` and a rectangle from −90 −40 to 90 40). The workspace's preview shows the whole rectangle. The Export dialog's preview shows its right half with the top cut off, the pale background covers only the upper left of the page, and the branding line sits outside it (`screens/origin-export-light.png`). Both SVG downloads, ordinary and Drawing only, have `viewBox="0 0 200 100"` with the path data unchanged, so only the rectangle's lower right quarter is inside the frame. The command line's file for the same program has `viewBox="-100 -50 200 100"` and shows all of it. Not made by Drawing only: the ordinary export does the same. PNG and PDF were not downloaded in that run; they are drawn from the same clone.
- **Where:** the preview keeps the starting corner in the store (`viewBoxOriginX`, `viewBoxOriginY`; `svg-preview-pane.ts` uses them). Nothing that copies the preview does. `playground/utils/svg-snapshot.ts` sets `viewBox` to `0 0 width height` unless it is given one, and these give it none or a `0 0` one: `export-modal.ts` (`_buildPreviewSvg`, and `_prepareExportClone` sets `0 0` again), `utils/svg-export-size.ts`, `services/snapshot-capture.ts` (both copies), `services/thumbnail-service.ts` (the hero image; check where its crop starts) and `components/thumbnail-crop-modal.ts` (its first view). In the Export dialog the legend's place, the branding line's place, the pan and zoom canvas (`_pzCanvas`: "this modal's viewBox origin is 0,0") and the PDF's page all count from 0 0 too.
- **To do:** one place that reads the canvas's frame (corner and size) from the store, used by every copy; then the dialog's legend, branding line, grid and PDF placed from that corner. Check a published workspace with such a ViewBox for a cut card image before deciding how urgent it is: a count over stored workspaces of `define ViewBox(` with a first or second argument that isn't 0 would say how many are affected (a read-only export of production needs the user's go-ahead).
- **Found by** the writing review of the Drawing only docs, which asked whether "the command line writes the same kind of file" holds for such a ViewBox. It doesn't yet.

### `rotate` at a right angle leaves numbers like `-1.7763568394002505e-15`
- `.rotate(90deg)` leaves the rounding of a cosine in every turned edge, so the box post's cut file has `l -1.7763568394002505e-15 -9.85` where it means `l 0 -9.85` (2026-12-18, friction log entry 97). Harmless to a drawing, and ugly in a file somebody opens to see what a machine is being sent. `offset` and the boolean operations already snap such residue to 0 (`snapEpsilon`); `rotate` could do the same at a right angle. The export's Precision setting and the CLI's `--to-fixed` round it away today.

### A call with five arguments, or with a list of names in it, is wrapped one to a line
- The formatter wraps a call by how many arguments it has, not by how long it is: `edge(wide, thickness, sides.top, left, right)` is 46 characters and becomes five lines. A list of names, `[left, right]`, is written one to a line too, since only a list of numbers or strings counts as plain (`project-docs/modules-articles/friction-log.md` entries 2, 63 and 96). The cross-stitch and box kits were both designed around it, with four arguments where five read better. Worth a look when the formatter is next open: wrap by length, and treat a short list of names as plain. A change here rewrites published samples, so measure it over them first, as the plain-lists change was measured.

### `compile:bbwp` prints `ViewBox: 0 0 200 200` for a ViewBox the program works out
- **FIXED 2026-12-20,** when it bit a third time (the carton post, B6): for such a program the script passes no size to the compile, which then uses the program's own, and reads the size back from the drawing for its report and its page. A ViewBox written as four numbers, and the `--viewBox` option, work as before.
- A program with `define ViewBox(0, 0, page.width, page.height)` gets the default size in the script's report and its page, as B4's sheet and the box did (friction log entries 76 and 98). `compile:samples` reads the size from the compile and is right. The script reads the statement's text; it should take the size from the compile's result too.

### Three type errors in the playground that no change of 2026-12-18 made
- `npm run typecheck:playground` stops on `components/svg-preview-pane.ts` lines 724 and 737 (an `HTMLElement` cast to an SVG element type) and `services/font-loader.ts` line 565 (`ArrayBuffer | SharedArrayBuffer` given where an `ArrayBuffer` is asked for). All three files are unchanged from the last commit (seen 2026-12-18, building the export's Drawing only). The transpiler doesn't type-check, so the site builds; the type gate is not clean. Probably a newer TypeScript's library types; each needs a cast through `unknown` or a narrower type.

### A branch of the boolean operations that nothing reaches
- In `handleNoIntersections` (`src/evaluator/boolean-ops.ts`) the `xor` case for a nested cutter looks unreachable, the code review of the opposite-direction fix found (2026-12-18): `xor` is made from two `difference` calls (`pathXor`), so the handler is not asked for `xor`. Confirm that nothing else calls it with `xor`, then remove the case.

### Format Selection in VS Code can replace the selection with the wrong lines
- `connection.onDocumentRangeFormatting` in `packages/pathogen-language-server/src/server.ts` formats the whole document, then answers with the formatted text's lines at the SAME line numbers as the selection, as the replacement for the selection. That is right only when formatting changes no line count above or inside the selection. When it does (a list above the selection is joined onto one line, a body's statements are split one to a line), the lines that come back are other lines of the file: code from below the selection is written into it, and the code that was selected is gone until undo. Read in the code 2026-12-17 while checking `// format-ignore` through the language server; not reproduced in VS Code itself. Format Document (the whole file) is not affected.
- **A fix:** answer with the whole-document edit when the line counts differ, or with nothing; or format only the top-level statements the selection covers, which the formatter can now do from a statement's source span. Needs a test that drives the handler (there is none for it; `project-docs/developer-experience/format-ignore/verify-language-server.ts` speaks the protocol to the bundled server and could ask `textDocument/rangeFormatting`).

### A call that gives a number or a boolean, on a line of its own, writes it into the path
- `sin(1);` as a statement draws `m 0 0 0.8414709848078965`, `max(1, 2);` draws `m 0 0 2`, and a function of the program that returns `true` writes `1` the same way (checked 2026-12-16, `tmp/modules-articles/b1/probe/kinds-statement.ts`). No warning. `toFixed(1, 2);` is refused: `Function toFixed did not return a valid path value`. A bare number is no path command, so each of these could be refused the same way, or warned about as a value that was thrown away. The new type tests behave as the rest do (`isNumber(3);` writes `1`); they weren't made a special case. A change here alters what existing programs draw, so it needs a look at stored workspaces first. Found building the type tests.

### An error inside a `text() { }` body names the wrong line
- The line is counted from the body's first line, not the file's. `let label = &{` / `  text(0, 0) {` / `    if (nope) { tspan()` + "`a`" + `; }` / `  }` / `};` stops with `Line 1, col 9: Undefined variable: nope`: the column is right and the line should be 3. The same for `Cannot use null in arithmetic expression` and for a built-in named as a test (checked 2026-12-16, `tmp/builtin-as-condition/text-line.ts`). An `if` straight inside `&{ }` names the right line. Found making `if (PI)` an error; `tests/logical-operators.test.ts` pins no line for that one case and says why.

### `star(…)` with a string point count
- `star(cx, cy, r1, r2, 'twelve')` draws `m 0 0 z` instead of failing. Found while checking phase 1a's examples (plan 12 follow-ups).

### A missing enum member is `null`, not an error
- `enum Teeth { Few = 8, Fine = 20 } log(Teeth.Huge);` logs `Teeth.Huge = null` (checked 2026-11-06). A typo in a member name silently becomes `null`. A namespace's missing member is an error that lists the exports; an enum could do the same. Not documented either way (docs/syntax.md "User-Defined Enums"). Found while building the phase 2 v2 mockups.

### A fn that only writes text fails inside a TextLayer `apply`
- `layer('captions').apply { caption(10, 20); }`, where `caption` only calls `text(x, y)`, fails with `Line 10: Path commands cannot be used inside a TextLayer apply block` (checked 2026-11-06, `tmp/phase1/probe-textlayer-fn.pathogen`). docs/layers.md "Restrictions" only forbids path commands (`M`, `L`) there. A bare call statement seems to go through path output. Found while building the phase 2 v2 mockups; `parts/labels`' `caption()` there opens the layer itself to work around it.
- **Not a bug: by design (the user, 2026-12-15).** "The solution, using a TextBlock, was absolutely the correct call here": a function that makes lettering returns a text block (`return &{ … };`) and the program places it, `kit.fingering(shape).drawTo(x, y)`. A function drawing path commands into an open PathLayer stays as it is (2026-12-16: "it is fine for modules to return functions that can draw directly within a PathLayer.apply block"). What is left is words: the message speaks of path commands for a function that holds none, and docs/layers.md "Restrictions" doesn't say that a function call on a line of its own is refused there, or what to write instead.

### The centre of an exact half-circle arc is off by about 1e-6
- `arcEndpointToCenter` (`src/evaluator/sampling.ts:339`) finds an arc's centre through the square root of a number that is 0 for an exact half-ellipse, and that rounding leaves near 0 instead. The centre moves by the square root of the rounding, about 1e-6 for radii in the hundreds. Sampling, `boundingBox()` and `offset` all read it. SVG's own rule gives the chord's middle exactly when the radii only just reach. Found building SVG import's matrix transform (note 119), which writes such arcs' radii a hair short so the rule applies. A fix here changes existing output in about the sixth decimal, so it needs the semantics audit.

### Found in the phase 2 audit (playground and API)
Existing issues outside the modules work, found while mapping phase 2 (`38-phase-2-audit.md`, "Found along the way"):
- **"Copy URL" always opens the create form.** It reads `route.params.id`, but the workspace route's parameter is `slugId`, so every link is `/workspace/new?state=…` (`playground/utils/url-state.ts:105`, `utils/router.ts:39`). Decide what the link should open, then fix. **Moot since fb8a7798** (2d step 9a): Copy URL left the menu; links copied before still open. Its replacement is "Sharing a workspace" (Editor, above).
- **Admin writes can lose a code save.** Unpublish, flag, unflag, requeue and approve rewrite the whole workspace record without re-reading it (`website/api/router.ts:1087-1088, 1417, 1485, 1514, 1563`). **Fixed in 80f193f8** (storage step 3, 2026-11-08): every write of a workspace record goes through `patchWorkspaceRecord`, which re-reads it and applies only that request's change just before writing (KV has no compare-and-swap, so a read→put gap of a moment remains). The entry wasn't marked then. Pinned on 2026-11-23 by `tests/api/admin-writes-keep-saves.test.ts`: a save that lands while approve or requeue works is kept, and the approve test fails against the old whole-record write.
- **Deleting a workspace leaves its thumbnail PNGs in R2** (`router.ts:545-590`).
- **`POST /workspace/:id/copy` copies `flagged`.** The SPA doesn't use it (`router.ts:593-641`). **Fixed in 80f193f8** (storage step 3): a copy starts unflagged and unpublished (`router.ts:861-865` today).
- **A dead read:** the client reads `workspace.thumbnailContentHash`, which the server never writes (`workspace-view.ts:530`).
- **No server-side limit on workspace code size.** **Fixed in 80f193f8:** a save's files are checked against the workspace limits (now 1 MB a file and 20 files), each size taken from what's stored, never from the client (`filesFromBody`, `website/api/workspace-store.ts`).
- The other three (admin writes, thumbnails left on delete, the dead read) weren't re-checked after phase 2 (2026-11-21); look again before fixing.

### Found printing part 8's poster (2026-12-22; `project-docs/modules-articles/reviews/b8-a-route-on-the-wall-review.md`)

Each was seen on the dev site by the agent that took the post's screenshots, through the real controls. Six were fixed on 2026-12-24, before the post was published (your answer on the read of part 8: "Yes, let's fix these issues"); the record is `project-docs/export-and-picker-fixes/README.md`.

Still open:

- **A program can't set the Background, and the Export dialog's preview doesn't draw the bleed.** The dialog now names the colour the bleed will be (below), but a drawing that paints its own paper still has its Background set by hand, once for each order of part 8's table. A `define` for the Background, a Background of its own in the dialog (its grid already has one, kept for one export), or a bleed taken from the drawing's own edge would end the typing-twice. At a 3 mm bleed on an A3 page the strip is about four pixels wide in the preview, so drawing it there would show that there is a bleed more than what colour it is.
- **In a post's embed, the zoom controls sit over the foot of a tall drawing at a desk too,** not only on a phone (the entry above): on part 8's two prints the credit line was under them as the page came. The post's layout was moved up to clear them at a desk; on a phone it is still under them, and the captions carry the credit.
- **The PDF has a MediaBox only,** no TrimBox or BleedBox, so the trim is known from the drawn crop marks alone.
- **A new workspace has "Show grid" ticked** in the inspector's Canvas section.
- **The dev server (wrangler) died three times on 2026-12-22,** each time while a script was at the inspector's colour picker, after a burst of requests for the icon file and a save of the workspace. Not looked into. One guess is ruled out: the picker doesn't save at every keystroke (a preference is saved five seconds after the last change, `services/autosave.ts`). It did not die on 2026-12-24, when the screenshot script and the page check each went through the same steps twice.
- **An editor colour chip's own value is rewritten as it joins the page** (`#336699` reads back as `#369`, `#cc3311` as `#cc3312`), by the package, with no event: the code isn't changed until the first edit, which writes a colour from the sliders either way. Seen while fixing the sliders; it was so before.

Fixed on 2026-12-24:

- **The colour picker's sliders didn't follow its colour.** First seen as "don't follow a colour typed into its field"; they followed nothing: every picker made by the wrapper opened at L 75, C 75, H 180, and the first touch of a slider replaced the colour with `oklch(76% 75% 180)`. `hdr-color-input` 0.4.4 builds its sliders once and not from a value that arrives later; corrected from outside (`playground/utils/color-input-fixes.ts`) until a release has the fix on its main branch.
- **Escape in the colour picker's field took back a colour that had already been applied and saved,** and left the picker open: the package's design. Escape now keeps the colour and shuts the picker. (The earlier note that the page and the store were "out of step" after Escape was the five-second wait before a preference is saved, not a second fault.)
- **A PDF's bleed is the workspace's Background, and the Export dialog didn't say so.** A note under "Bleed + crop marks" names the colour, with its swatch, and where to change it; the summary line gives the file's page; `docs/exporting.md` says why a drawing that paints its own paper gets a strip.
- **The Export dialog's Page size list was too narrow for its own first choice.** It has a line of its own.
- **Nothing confirmed a download.** A line above the buttons names the file.
- **Dark theme, the Margins field's stepper arrows were a white box.** Drawn for the theme.

## Performance

### The inspector's one-time freeze on its first close
- **What:** find out why the first inspector toggle after the drawing is redrawn redraws part of the drawing, and stop it.
- **Today:** 0.17–0.31 s on kablammo-investigations (thousands of drop-shadow layers), once: on the first close (or, if the inspector is toggled first, the first open) after an edit, a pan or a zoom. Later opens and closes cost nothing.
- **Known:** it's GPU raster of part of the drawing, with the main thread idle. Hiding the drawing removes it. Hiding the inspector's contents, turning the grain off and hiding the preview's layers button don't. Which tiles are redrawn isn't known: the traces didn't record Chrome's tile details. `project-docs/preview-raster-perf/README.md`, "The inspector's one-time freeze"; `measure-overlay.ts` has the flags used.
- **From:** your answer on the option 1 build, 2026-11-16: "Let's leave 'The 0.17 s on the inspector's first close' for another follow-up."

### Cache parsed modules across compiles in VS Code
- Keyed by content hash. Only if large projects get slow (plan 12 follow-ups).

### VS Code's drawing thread starts again after every stopped draw
- **What:** the thread that draws the program list's miniatures (`packages/vscode-pathogen/src/programs-thread.ts`) is ended to stop a draw, and the next draw starts a new one, which loads the library and its fonts again.
- **Today:** an edit to a file a program being drawn reads stops that draw. Typing in a module that many programs import can restart the thread often. The playground's programs worker is stopped the same way.
- **Needs:** only if it feels slow: a draw that checks a cancel flag between its steps, ending the thread only after a timeout.
- **From:** the 2f code review, finding 7 (`reviews/phase-2f-code-review.md`), 2026-11-23.

### Typing an import's hints reads its data file on the page
- **What:** the editors' reads of a data file (hover, completion and the "has no column" underlines in the program that imports it) move to a worker, so the page never reads a data file. The worker would read the file and send back what the editors use: each column's or key's name and type, and the rows' shapes, never the values.
- **Today (3b step 6, note 97):** the compile and the open data file's check read in workers. Two reads stay on the page, from step 3's editor data (`refreshOpenFileModules`):
  - typing an import's hints, `with { … }`, re-reads the file with the hints as typed at each pause: 93–100 ms for a 5.1 MB CSV, so the editor hitches once a pause (the typing gate, `verify/verify-3b-step6-typing.ts`). A hint at its default reads nothing new;
  - opening a program after its CSV changed reads it once, about 80 ms at 5 MB.

  They're the known exceptions to note 91's approved "The main thread never parses a data file, so typing never stalls, whatever the size".
- **Needs:** `src/language-services/data-shapes.ts` to take its shapes from the worker's answer; tests that hover, completion and the underlines give the same as now; the typing gate run again on the hints.
- **From:** note 97, "For your decision", option 2. Your answer 4 on step 6, 2026-11-30: option 1, "leave it, and add it to the backlog".
- **3b's step 9 measured it again:** 95–110 ms a pause (note 98).

### Pauses of about 60 ms while typing in a large data file
- **What:** find what makes the one or two tasks of about 60 ms while typing in a 5 MB CSV, and cut them.
- **Today (3b, notes 97 and 98):** the typing gate (`verify/verify-3b-step6-typing.ts`) sees 1 or 2 long tasks of 56–63 ms across 30 keystrokes in a 5.1 MB CSV. A small CSV typed the same way sees 0 or 1, of 51–54 ms. They're under the gate's 100 ms, and they aren't CodeMirror's drawing: opening, re-colouring and scrolling the same file costs no long task (`verify-3b-step7-recolour.ts`). Not traced.
- **The likely suspects, our own code:**
  - on every keystroke, the editor builds the whole document as one 5 MB string twice (`_updateExtension` in `code-editor-pane.ts`: once for the store's `code`, once for the `code-change` event);
  - the workspace hands that text on to the autosave;
  - after the pause, the compile's request copies it to its worker.
- **Needs:** a performance trace of the typing gate to name the task. Then cut the copies it shows: build the text once a keystroke, or not at all for a data file, whose text the store and the compile could read from the editor when they need it.
- **From:** the user's question on 2026-11-30 ("Does CodeMirror allow us to virtualize the rendering of large files…?", note 98, "Large files in the editor"), then "let's add these to the backlog".

### A picture of a drawing with a 20 MB font
- **What:** only if workspaces with very large fonts (a Chinese, Japanese or Korean font) become common: cut each raster copy's font down to the characters its text uses, with HarfBuzz's subsetter, in the font worker.
- **Today:** the PNG export, the thumbnail, a snapshot's card and the crop dialog's previews draw the SVG as an image, which sees only fonts inside it, so each copy carries the whole font. With a 19.5 MiB font, a copy takes about 0.3–0.4 s on the page; at 4f's run of 2026-12-02 the thumbnail took 0.44 s, with tasks up to 0.26 s. The crop dialog repeats it on each change. Typing and the preview are unaffected; a normal font costs a few ms. verify-4f's two capture checks record it.
- **Needs:** a WebAssembly vendor file (`hb-subset-wasm`, about 775 KB unpacked on npm; the download not measured), a font worker request, a size above which copies are cut, tests, and a pixel comparison of copies against the preview. About a day.
- **From:** note 109, Q2. Your answer, 2026-12-02: "Let's just accept the thumbnails as they are currently rendered." Option (b), kept here.

### A large YAML file in VS Code holds up the extension host
- **What:** editing a large YAML file in VS Code doesn't freeze the extension host, and the language server answers while it reads one.
- **Today (YAML import step 6, note 141):** the `yaml` library reads about 0.55–0.6 s per MB, 20 to 40 times JSON's time (`verify/yaml-import/measure-step6-large-yaml.json`: 5 MB takes 3.0 s in the host, 2.8 s in the server, 1.6 s in the preview page). An open data tab's unsaved text stands for its file (`openTabText`), so each pause in typing re-reads it:
  - in the extension host (`previewModules`, 150 ms after a pause), when the preview shows a program that imports it. Every extension shares that thread;
  - in the language server (150 ms plus 100 ms a MB, at most 2 s), holding hover and checks on every Pathogen file.
  
  Typing in the program beside it costs nothing more: the value is kept by its text. docs/data-import.md "In each tool" says so (2026-12-11).
- **Ways out, smallest first:**
  - **Redraw on save, not as you type.** `openTabText` is the one rule for a data tab. It could return nothing for a data file (always, by a setting, or past a size), so the disk counts and the watcher's save event redraws and rechecks. One read for each save instead of one for each pause. A save still costs one read (3 s at 5 MB) until the read is off the main thread. The playground redraws as you type, so this would be a VS Code difference, written in the docs.
  - **The host doesn't read the file.** The preview's message carries the file's text, and the page reads it again in its own process. The host reads it only for its errors. If the page gives a YAML mistake in the CLI's words, the host can send the text unread.
  - **Read off the main thread:** a worker thread in the host (the drawing thread is one already, `programs-thread.ts`) and in the server, and the editors keep the value.
  - **A faster reader.** The time is the library's, not JavaScript's: `js-yaml` read the same 4.9 MB in 174 ms against `yaml`'s 1,838 ms (note 133), but misreads files `yaml` reads right. A WebAssembly reader (Rust's) is another way; see note 141's follow-up for what it would and wouldn't buy.
- **From:** note 141, "What a large YAML file costs". Your answer, 2026-12-11: "Let's keep it and document the issue so that we can return to it at a later point", with questions on redrawing only on save, and on moving the reading off the main thread.

## Storage

After the first release. Both come from note 50 and were moved here on 2026-11-21 (note 65).

### The sweep: file blobs nothing names
- **What:** delete the blobs under `files/{ws}/` in R2 that no workspace record, approval, review-queue entry or snapshot manifest names.
- **Today:** nothing deletes them. A save never deletes a blob, and a failed create, copy or start-from-snapshot can leave a prefix with no workspace record. They only cost storage (note 48 §3: "the sweep can wait").
- **Designed, not built:** note 50, "Step 8, the sweep".
  - Admin routes in the API Worker (wrangler can't list R2), driven by a script, with a dry run by default.
  - A mark pass, then a sweep at least 24 hours later that re-reads the references and keeps any blob named or uploaded again since the mark.
  - The design names its one remaining race: a save landing between the sweep's re-read and its delete, a window of milliseconds that the next save of that text repairs.
- **From:** your answer, 2026-11-08: "Let's wait until after 2e ships." 2e shipped on 2026-11-17.
- **Your answer, 2026-11-23** (note 71, question 3: "(c)"): leave it on the backlog. Workspaces hold only `.pathogen` texts, so unreferenced blobs come to a few megabytes at most, and deleting stored files is the only real risk in this work. Revisit when data files and fonts arrive (phase 3). The bucket's size is on the Cloudflare dashboard (R2, the bucket, Metrics).
- **What phase 3a changed (live 2026-11-24):** data files arrived (5 MB each, 50 MB a workspace), and `PUT /workspace/:id/file` stores one file before the save that names it (note 80, "files nothing names"). If that save never comes (the tab closes, the network drops), the file stays unnamed. Nothing limits an account's stored bytes, so an owner could also store 5 MB files on purpose without end; saving large changed texts over and over could already fill storage, more slowly. Deleting a workspace removes everything under `files/{ws}/` (`deleteWorkspaceFiles`), and a create that fails after its PUTs (`createWorkspace`, 3a step 8a) deletes its workspace, so an unnamed file lasts only as long as its workspace. The options offered: leave it; the sweep as designed, run by hand (keep what the live record, its snapshots and its approval name); or limit PUTs per workspace per hour (note 80's (c)).
- **Your answer, 2026-11-25:** "hold off on the clean-up script for the moment (save this as a follow-up on our list.)" It stays here.

### Removing the reader for records from before phase 2
- **What:** drop the path for a record that holds one `code` string and no files (`legacyText` in `website/api/workspace-store.ts`). Note 50's shipping list: "removing the old-shape reader once nothing old remains".
- **Today:** production's second dry run after the migration found all 219 records in the new shape (2026-11-17, note 58). The reader is still on every load, copy and save path.
- **Before removing it:**
  - check that no write path still makes a record with only `code`;
  - migrate dev's KV too: its dry run on 2026-11-17 counted 397 records to migrate.
- **From:** note 50, "At shipping", step 6.
- **Done, 2026-11-23** (note 71; 19ce8ec3): production checked first (228 records, all in today's shape; every stored file readable). The API reads `files` only and refuses an old record with a message, never writing over it; the migration script keeps its own reader. Dev's KV is converted locally with it, with backups in `tmp/kv-backups/files-dev-2026-11-23`.

## Waiting a while

### Release the npm package and the VS Code extension
- **What:** publish `pathogen-lang` to npm and the VS Code extension, so what the CLI and VS Code gained since the last release reaches people who install them. That starts with phase 3a's data imports: the CLI's `--max-data-size`, and VS Code's `pathogen.maxDataSize` setting and its hover and completion for data. It grows with each phase that ships before the release, 3b included.
- **Today:** the playground and the API are live with data files (pushed 2026-11-24 and 25). The published docs describe the CLI's and VS Code's data imports too (docs/data-import.md "In each tool", docs/cli.md "Data files"). The released package and extension are from before 3a, so for anyone who installs them, those pages describe things they don't have yet (note 84, "Live but unfinished"). The CHANGELOG's 2026-11-27 entry says so.
- **Needs:**
  - a version;
  - `npm publish`;
  - the `.vsix` built and installed in a clean VS Code, with every advertised feature checked;
  - your explicit go-ahead for each publish.
- **From:** your answer, 2026-11-25: "we are not quite ready for #3 yet...let's add that to the backlog." Then on 2026-11-27: "#2 is going to have to wait for awhile, so just put that one very deep in the backlog."
