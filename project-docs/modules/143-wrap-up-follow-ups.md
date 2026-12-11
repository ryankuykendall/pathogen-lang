# Wrap-up: every follow-up noted along the way

2026-12-11. You asked for one document listing every follow-up the modules, data and files effort noted, to use as a backlog for future work. That effort ran from phase 0 (2026-10-26) through YAML import, which shipped today.

**What this gathers:**
- the open entries in `backlog.md`, the effort's running list. That file keeps each entry's full history and your words;
- open questions and found-not-fixed items in notes 102–142 that never reached it. These are marked **(new)**.

**Left out:** what's done. That covers the code kept across a deploy, the editor's warnings in the playground, `@font` paths following a moved file, the old-record reader, Copy URL, admin writes, copies keeping `flagged`, the size limit, and the found-not-fixed items in notes 111, 112 and 114 (all fixed later).

**Kind** says what each item needs first:
- **decision**: an answer from you;
- **design**: a design round with mockups before code;
- **build**: ready to build;
- **check**: look again before doing anything.

## 1. Release (the one item with users waiting)

| Item | Kind | Where it stands | From |
|---|---|---|---|
| **Release the npm package and the VS Code extension** | build | The playground and API are live with data files, CSV, fonts, SVG and YAML. The released package and extension date from before 3a (2026-11-24), so the published docs describe CLI and VS Code features that installed copies don't have. Needs a version, `npm publish`, and the `.vsix` installed in a clean VS Code with every advertised feature checked by hand. That hand check hasn't been run for any of the five pieces since 3a; each verify script checked the built `.vsix` programmatically. Your go-ahead for each publish. | backlog "Waiting a while"; notes 111, 141 |

## 2. Decisions waiting on you

Small questions asked and never answered. None blocks anything.

| Item | Kind | The question | From |
|---|---|---|---|
| **`%` on an SVG shape's length** (new) | decision | Read `%` against the file's `viewBox` (recommended), or keep it an error, as it is today. | notes 122, 123 item 4; note 129 item 5 |
| **A member for "the shapes this file draws", one by one** (new) | decision | `plate.toPathBlock()` joins them; `querySelectorAll` also returns shapes the file doesn't draw (in `<defs>`, markers, hidden layers). The reader already has the list (`SvgDocument.drawnShapes`). Shall I propose a member? | note 123 item 1; note 129 item 6 |
| **SVG-aware words for three messages on an element** (new) | decision | `el == "rect"` says `Binary operator == requires numeric operands`. `let { tagName } = el;` and `for (x in el)` give the language's general messages too. New wordings, if you want them. | note 123 item 3 |
| **The drafted string methods** | decision | `.split()`, `.lines()`, `.trim()`, `.replace()`, `.startsWith()`, `.endsWith()`, `.toNumber()`. They were held only for text imports, which are now struck. Keep them on the backlog with no use case driving them, or strike them too. | backlog "Text imports and string methods"; note 101 |

## 3. Editor and VS Code

| Item | Kind | What | From |
|---|---|---|---|
| **Rename and find-references across files** | build | F2 on an imported name renames it everywhere, and Find All References covers every file. Today F2 refuses, with the reason. Needs an index of the project's `.pathogen` files. | plan 12 decision 25 |
| **Imports follow a file renamed in VS Code** | build | `workspace/willRenameFiles` answering with `importEditsForMoves`'s edits. The playground already does this. Same index as above. | note 52 |
| **A listed program that's missing or a module, in VS Code's program list** | design | A row saying why a `pathogen.json` entry isn't offered. A typo in a hand-written entry goes unnoticed today. | 2f review; note 66 |
| **Sharing a workspace** | design | A replacement for Copy URL that carries every file: a read-only share link, or a fork link. | note 52 |
| **Logs in VS Code** | design | No output channel or console shows `log()` or Pathogen's own log lines (such as CSV types). **`docs/debug.md`'s opening still says `log()` works the same in VS Code, which is false.** That sentence could be fixed now, ahead of the feature. | note 90 |
| **Hover on a font's path** | build | Hover on `@font "./fonts/….ttf"` shows the font view's details. VS Code's server has the bytes; the playground's language services don't. | note 102 Q5 |

## 4. Playground

| Item | Kind | What | From |
|---|---|---|---|
| **A render queue for thumbnails, not tied to the preview** | design | Thumbnails (and other raster sizes) as jobs, keyed by workspace and content hash, compiled on their own worker. Today a thumbnail is taken from the live preview. | your note on 2d step 5a |
| **Usage events: what Cloudflare offers** | check | Research first (Workers Analytics Engine). The events in mind: uploads refused by the 20-file limit, and snapshots refused at 50 MB. Needs a privacy note if anything about a user is kept. | note 58 answer 7 |
| **Count how often a workspace hits the 20-file limit** | build | After the research above, which may replace it. | step 6a answer |
| **A console "mole", with the errors in it** | design | The console as a bottom sheet that takes in the error panel, with categories of errors and warnings to filter by. With the tree, console and inspector open, the preview is 0 px wide at 1024–1280 px today. | option 1 answer 5; note 130 answer 3 |
| **A program picker in the Export modal** | design | Export a program, or several, without showing it first. Exporting a program that isn't shown means drawing it without the preview, as the render queue would. | note 67 answer 4 |
| **The playground's own start-up task** (new) | check | About 100 ms at load with no SVG file at all. Seen while measuring SVG import; not that feature's cost. | note 126; note 129 item 9 |

## 5. Publishing and snapshots

| Item | Kind | What | From |
|---|---|---|---|
| **Publish from a snapshot** | design | Publishing as an explicit action on a snapshot. It also covers: the review modal's hidden ↗, edits made while a submission is pending, and what a never-approved Rejected or Flagged card opens. | note 58 answer 2 |
| **Publishing a workspace with a restricted font** | design | With "Publish from a snapshot": how a font's license is known, who decides, and what the restriction stops. | note 103 Q4 |
| **Publish every program's drawing** | design | The published artifact as every program's drawing, not just the main. | note 58 answer 1 |
| **Snapshots of every program** | design | A snapshot keeps each program's drawing. | note 58 answer 3 |
| **Snapshots of a program that isn't the main** | design | Note 58's question 4: label it in the panel and the page, and make Start new workspace and Copy code follow it. | note 58 answer 4 |
| **Snapshots over 50 MB** | check | After the refusal counts. You've seen an 80 MB SVG. The Worker reads the whole form at once. | note 58 answer 7 |
| **Line-by-line differences on a re-review** | build | A text diff per changed file in the review modal. Today a re-review marks files only as new, changed, moved or removed. | note 59 Q4 |
| **Copy for the code examples in the docs and the blog** | build | The copy icon on static code blocks. The blog can't be rebuilt while your blog edits are in the working tree. | your answer on v13 |
| **Download workspace on a public page** | build | A .zip of the approved files for visitors. | note 67 answer 5 |
| **Public workspaces from before reviews** | decision | 16 early workspaces on Explore that were never reviewed. A visitor gets "no access", and Make public is stuck. The fix script is rehearsed but not run, and needs the production admin token. You chose to leave them (2026-11-17). Also never done: a read-only scan for others like them. | note 58 |

## 6. Language and file imports

| Item | Kind | What | From |
|---|---|---|---|
| **An SVG file's gradient as a Pathogen gradient** | design | `<linearGradient>`/`<radialGradient>` become Pathogen gradients, and `el.styles` names them. Real files show the gap plainly: gradient fills read as `none` (note 122's pictures). Open: `userSpaceOnUse`, `gradientTransform`, `href` stops, `spreadMethod`, and who names the id. | note 117 answer 2 |
| **Placing a whole SVG file as artwork** | design | One call that draws a file with all its colours. Needs a value holding many styled shapes. "Default import of a drawing" needs the same value. | note 116 Q1 (c) |
| **Default import of a drawing** | design | `import badge from "./badge.pathogen";` as a value to place. Open: the use case (you weren't sure of it). | plan 12 decision 25 |
| **SVG import's other non-goals** (new as a list) | design | Each was named in note 116 as "to the backlog with its reason", and never got an entry: drawing a file's `<text>` (no outline without its font); filters, masks, clip paths and patterns as Pathogen values; globs. Globs are also phase 5 in note 37. | note 116 |
| **Fonts in SVG outputs** | design | SVG export, `--output-svg-file` and the public page's SVG name a font but don't carry it. Embed (size, `security.md`'s ban on `url()` and `<style>`, licenses) or outline (exact, but not selectable). Raster outputs and PDF are already done. | note 102 Q1 (c) |
| **A colour without quotes in a YAML file** | build | `stroke: #1f2a44` reads as `null` (a comment). Say so at the import, and mark the line in the editor. The wording is proposed in note 133. | note 133 Q5 |
| **An option for how an SVG shape's stroke width is read** | decision | Waits for someone needing more than `el.styles` (as drawn) and `el.computedStyles` (as written). | note 117 answer 5 |
| **The `demo { }` block** | design | A module shows itself when compiled alone. You weren't sure it's needed. | 5e decision |
| **Fn and enum bindings fixed in every file** | build | `fn` and enum names act as `const` everywhere. Breaking, so it needs its own audit and a KV check. | plan 12 decision 30 |
| **Positions on every evaluator error** | build | A line for every error in the compiled file. It changes error text, so it needs its own audit. | plan 12 amendments |

## 7. Bugs

| Item | Kind | What | From |
|---|---|---|---|
| **`star(…)` with a string point count** | build | `star(cx, cy, r1, r2, 'twelve')` draws `m 0 0 z` instead of failing. | plan 12 follow-ups |
| **A missing enum member is `null`, not an error** | build | `Teeth.Huge` logs `null`; a typo goes unnoticed. A namespace's missing member is already an error that lists the exports. | phase 2 v2 mockups |
| **A fn that only writes text fails inside a TextLayer `apply`** | build | `caption()` calling `text()` fails with "Path commands cannot be used…". | phase 2 v2 mockups |
| **The centre of an exact half-circle arc is off by about 1e-6** | build | `arcEndpointToCenter`. Fixing it changes existing output around the sixth decimal, so it needs the semantics audit. | note 119 |
| **Thumbnails left in R2 when a workspace is deleted** | check | From the phase 2 audit; not re-checked since 2026-11-21. | `38-phase-2-audit.md` |
| **A dead read of `thumbnailContentHash`** | check | The client reads a field the server never writes. Not re-checked. | `38-phase-2-audit.md` |
| **Completion inside a `//` comment offers SVG ids** (new) | build | A comment holding `plate.querySelector("` gets id completion. Harmless; left at the time. | note 124 |
| **YAML colouring doesn't follow multi-line quoted or plain values** (new) | build | Colouring only, and rare in settings files; the reader reads them right. | note 140 |

## 8. Performance

| Item | Kind | What | From |
|---|---|---|---|
| **A large YAML file in VS Code holds up the extension host** | build | 5 MB takes about 3 s per pause in the host and the server. Ways out, smallest first: (1) redraw on save (`openTabText`); (2) the host doesn't read the file; (3) read off the main thread; (4) a faster or WebAssembly reader. Measure before choosing (4). | note 141 |
| **Typing an import's hints reads its data file on the page** | build | `with { … }` re-reads the file at each pause: 95–110 ms at 5 MB. Move the editors' reads to the worker. This is the backlog item for all data files that YAML's note 133 pointed to. | note 97 |
| **Pauses of about 60 ms while typing in a large data file** | check | Trace first. Suspects: the 5 MB document string built twice a keystroke, the autosave, and the copy to the worker. | note 98 |
| **A picture of a drawing with a 20 MB font** | build | HarfBuzz subsetting of each raster copy's font, only if CJK-size fonts become common. About a day. | note 109 Q2 (b) |
| **The inspector's one-time freeze on its first close** | check | 0.17–0.31 s of GPU raster, once per edit. Which tiles are redrawn is unknown. | option 1 build answer |
| **VS Code's drawing thread starts again after every stopped draw** | build | Only if it feels slow: a cancel flag instead of ending the thread. | 2f review finding 7 |
| **Cache parsed modules across compiles in VS Code** | build | Keyed by content hash; only if large projects get slow. | plan 12 follow-ups |

## 9. Storage and housekeeping

| Item | Kind | What | From |
|---|---|---|---|
| **The sweep: file blobs nothing names** | build | Designed (note 50 step 8), not built. Fonts made it matter more (up to 20 MB each). The admin count of unnamed bytes (`website/api/unnamed-files.ts`, font files step 2) is how to tell when it's needed; run it now and then. | notes 50, 80, 104 |
| **`37-roadmap-status.md` is out of date** (new) | build | Its table still says phase 2 is "Next" and phase 3 includes text. Phases 2, 3a, 3b, fonts, SVG and YAML have all shipped, and text is struck. A short update would make it a correct index again. | found writing this note |

## Outside this effort, for completeness

These are recorded in project memory from earlier work, outside the modules effort, and **not re-checked for this note**:
- the four closed-spine offset proposals awaiting your choice;
- glyph-halo ISSUE-018;
- filter-assignment parity for angle units;
- the array sort/reverse follow-ups (context leaking from discard-sink callbacks, and hover shadowing).

Each has its own primer in `project-docs/`. Say if you'd like them checked and folded in here.

## Your answers

(none yet)
