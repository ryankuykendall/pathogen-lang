# Font files, step 6: VS Code and the CLI

2026-12-02. Note 104's step 6, with what earlier steps added to it:

- **Note 104's row:**
  - completion of font paths and the `font-name` warning through the language server;
  - the preview's parity;
  - the `.vsix` rebuilt;
  - a check against the built extension, as 3b's steps 4 and 5.
- **Note 104, "Added after step 1"** (your answer 1a to note 105): the CLI's `--png` embeds the fonts the CLI loaded, so its PNG matches the playground's. docs/cli.md's `--png` line says so (content review, your approval).
- **Note 110, 5d:** whether the language server adds a font's size to its completion detail, as the playground does (`font file · 139 KB`).
- **Note 110, found at 5g:** a font the loader's check passes but the font reader can't read stops the CLI with the reader's words alone: `Error: Unsupported GDEF table version.`, `Error: this.font._push is not a function`. No file, no line.
- **Note 110, your answer (b)** to the quoted-string question: docs/security.md says what the "quoted string" check takes.

## What's in place already

- **Completion and the warning reach VS Code.** The language server completes `@font` paths from `listProjectFontFiles` (step 1c, detail `font file`). The `font-name` warning comes from the shared compiler (step 1b; tests/language-server-fonts.test.ts).
- **The VS Code preview loads `@font` files** through the extension host's font session (font-session.ts, `createNodeFontHost`). It sends their bytes to the webview, which sets text in them with `fontFaceCss` under its CSP (phase 0b, verify-vscode-fonts.mjs).
- **The playground never holds a damaged font.** Every way in reads a font whole in the font worker before taking it: uploads, a project's import, a blog sample's font (5f, 5h). So the damaged-font fix is for the three Node surfaces.

## Plan

1. **A damaged font, at its `@font` line, on the three Node surfaces (6a).**
   - **Where it's caught:** fonts are parsed lazily, on first use during the compile (`getParsedFont`), so today the reader's error surfaces mid-compile, unpositioned. The loader gains an optional host hook, which the Node host implements with the font reader. After `checkFontFile` passes, a file font's tables are read once, and a failure is an error at its `@font` line, like the loader's other font errors.
   - **Who gets it:** the CLI, the language server and the VS Code preview's font session all use the Node host, so all three report it. The playground's host doesn't need it.
   - **Wording, for your approval:** the same as note 110's pending proposal for an upload: `@font file "./fonts/Bad.ttf" is damaged: its font tables can't be read.` One decision covers both: if you approve it, the upload's message changes to match.
2. **The CLI's `--png` sets text in its fonts (6b).** `renderPng` embeds `fontFaceCss` for the loaded faces the SVG's `<text>` names (note 104, decision 12), and waits for the page's fonts before the screenshot. Google families the CLI downloaded and font files alike. docs/cli.md's `--png` line says so.
3. **Completion's size in VS Code (6c):** the language server adds the size to a font path's detail (`font file · 139 KB`), from one stat per listed font, as the playground shows it. *Recommended,* for parity. It's cheap: only while completing inside `@font "…"`.
4. **docs/security.md (6d):** the "Quoted strings" bullet says what the check takes: a value that starts and ends with the same quote, with none of the forbidden forms anywhere in it. Content review with 6b's docs line.
5. **The `.vsix` and a check against the built code (6e):**
   - `npm run build:vscode`, then a script in the manner of verify-3b-step4.mjs and verify-vscode-fonts.mjs.
   - **The bundled language server over stdio:**
     - font path completion, with sizes;
     - the `font-name` warning;
     - the damaged font at its line;
     - `'Inter.var'` clean, bare `Inter.var` with its fix.
   - **The font session's errors for the damaged font.**
   - **The real webview under its CSP:** `'Inter.var'` set in its font, and the same drawing as the CLI.

The advisor, on the plan:
- First check that the font reader's `parse()` alone catches both damaged fonts. opentype.js reads some tables lazily, so a parse-only check might pass the maxp one.
- Keep each font's answer by id, since the language server loads again on each change to an `@font` line.
- For `--png`:
  - read the text's families through the DOM, since attributes are escaped and Q2's names carry quotes;
  - load each face before the screenshot;
  - check `--render-gpu`.
- Use one byte formatter for both sizes.
- Write the docs first.

## Built

| Step | Commit | What |
|---|---|---|
| 6a | 810d658e | **A damaged font at its `@font` line.** See the section below. Its message was reworded after the docs review (see 6b). |
| 6d | (below) | **docs/security.md's "Quoted strings"**, your answer (b), and a fix the docs review found. See the section below. |
| 6b | 5b904f51 | **The CLI's `--png` sets text in its fonts.** See the section below. (6d is f6965027.) |
| 6c | 819dc71c | **A font's size in completion, in VS Code and the playground alike.** See the section below. |
| 6e | (below) | **The `.vsix` rebuilt, and checked against the built code.** See the section below. |

### 6a: a damaged font at its `@font` line

**The probe** (tmp/fonts/probe-6a-parse.ts):
- `parse()` alone throws on both of 5g's damaged fonts: `Unsupported GDEF table version.` and `this.font._push is not a function`. So reading a glyph isn't needed.
- A real 10.5 MB CJK font (Noto Sans SC) parses in 83 ms; Raleway Bold in 4 ms.

**What changed:**
- **`FontHost.checkFontTables`** (src/host/types.ts), optional. The loader calls it for a font file once its own check passes. A problem is an error at the `@font` line: `@font file "./fonts/Bad.ttf" is damaged: its font tables can't be read.` (`FONT_TABLES_UNREADABLE`, src/host/font-tables.ts).
- **Answers are kept by font id** in the loader, at most 64, oldest out first. So an editor that loads again on each change to an `@font` line reads a font's tables once.
- **The Node host implements it** (`fontTablesProblem`, with the font reader through `parseFontTables` in font-provider.ts). So the CLI, the language server and the VS Code preview's font session all report it. The playground's host doesn't need it: every font it holds was read whole on the way in.
- **The upload path** (font-details.ts) still gives the reader's own words, as note 110 promised, until you choose the wording. Approving it switches that one reference.

**Cost** (tmp/fonts/probe-6a-cost.ts, Node host, the 10.5 MB font):
- a load takes 34 ms without the check;
- the first load with it takes 151 ms;
- each later load takes 36 ms and 29 ms, the answer kept.

So a font's tables are read twice in a session: once here, once on first use. That's about 0.1 s for a large font, once.

**Docs:** docs/projects.md's table of `@font` errors gains a row. It's committed with 6b, after the content review reworded it.

**The wording, after the review (in 6b's commit).** An unknown GDEF version can be a sound, newer font, so "is damaged" isn't always true. **For your approval:** `@font file "./fonts/Bad.ttf" can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.` The projects.md row: "A table in the font can't be read (CLI and VS Code)". Approving it also changes the upload's message to match: `Bad.ttf can't be used: one of its font tables can't be read. …`, in place of the reader's words (note 110's proposal).

**Tests:**
- tests/host/load-fonts.test.ts: the error at its line, the answer kept, and the Node host on both damaged fonts and a sound one;
- tests/cli.test.ts: the real CLI on both, `main.pathogen:1:1: error: …`, exit 1, nothing compiled;
- tests/language-server-fonts.test.ts: the diagnostic at the `@font` line. The call that needed the font points back to it, as for a missing font;
- tests/vscode-font-session.test.ts: the preview's error, `Line 2, col 1: …`;
- tests/host/font-bytes.ts: `withTableZeroed`.

The full suite passes, 10,666.

### 6d: docs/security.md, and a `var()` fix the docs review found

**The docs.** Your answer (b): docs/security.md's "Quoted strings" bullet now says what the check takes. Pathogen's own string quotes are gone before the check, so `font-family: "Inter, sans-serif"` is checked as a list of names. A value whose own text starts and ends with the same quote is accepted whole: the forms the page refuses are refused anywhere in it, and nothing else inside it is checked. It can't reach another property, since each style value is an attribute of its own, with `"` written `&quot;`.

**The fix.** The content review traced, and a probe (tmp/fonts/probe-6d-var.ts) confirmed, a way past the page's rule on `var()`:
- When a CSSVar's bare name sits inside a CSS function (`drop-shadow(2px 2px 4px v)`), the compiler substitutes its own `var()` and lists it, so the validator lets exactly that one through.
- A value taken whole as one quoted string never reached the per-token check that holds each `var()` to that list.
- So `font-family: 'a' drop-shadow(2px 2px 4px v) var(--host) 'b';` (and `content:`) compiled with the hand-typed `var(--host)` in the SVG.

Now, with the compiler's own `var()` strings listed, any other `var()` anywhere in the value is refused, with the usual message (`contains a raw var(): use the Pathogen CSSVar() constructor instead.`). It's in sanitize.ts `rejectForbiddenTokens`. Tests: tests/layers.test.ts, beside the other smuggling tests: both properties refused, and the compiler's own `var()` in the same shape still passing.

**Found, not fixed (not fonts):** `fill: color-mix(in oklch, v, red);` leaves the CSSVar `v` as the bare text `v` in the SVG. The resolver splits a function's arguments on spaces only, so the `v,` token keeps its comma and isn't recognised, and nothing complains. It's for later, as its own fix.

### 6b: the CLI's `--png` sets text in its fonts

- **`loadFontsForCli`** returns the fonts it loaded with the registry.
- **`renderPng`** reads, in the page, every family the SVG's elements name. It goes through the DOM, since attributes come back unescaped, and splits the list as `splitFamilies` does, quotes off. It adds `fontFaceCss` for the loaded faces of those families, loads each face, then takes the screenshot.
- **`--render-gpu`'s PNG** goes through the same `renderPng`, so it's covered. The SVG file still only names its fonts, as the docs now say.
- **Checked:**
  - step 5's probe programs: the plain-named control and `'Raleway.Bold'` now come out in Raleway Bold, where both were in Times before;
  - tests/cli.test.ts (new): one font under a plain name and under a dotted one gives byte-identical PNGs, and both differ from a family nothing loads. Before this change the plain one matched the fallback.
- **Docs:** docs/cli.md "Output as PNG", content-reviewed twice (reviews/111-step6-docs-review.md).

### 6c: a font's size in completion, one formatter for both editors

- **The engine writes the detail.** `LanguageServiceOptions.projectFileSizes` holds sizes in bytes by project path, and a font file's completion detail reads `font file · 139 KB`, from `formatBytes` (src/format-bytes.ts, new, exported). Without a size it reads `font file`, as before.
- **The language server** reads each font file's size when it lists the project (`listImportable`), since its requests only read what was kept and never wait for the disk. The listing is now `{ files, sizes }`.
- **The playground** passes its store's sizes (`projectFileSizes` in workspace-modules.ts, and in the graph's key, so a font replaced at the same path shows its new size). The bridge's own formatting (`withFontSize`, `workspacePathOf`) is gone.
- **One formatter.** The playground's copy in playground/utils/format-bytes.ts still writes sizes on its pages (the font view's kind line). It can't import src, so tests/format-bytes-parity.test.ts holds the two to the same answers over edges and a spread of counts. The 5d rounding (98 KB, not 97.9 KB) is pinned there too.

**Tests:**
- tests/language-server-modules.test.ts: a real 138,748-byte font, its size listed, and its detail `font file · 139 KB` word for word;
- the playground's 5d tests in tests/playground-workspace-files.test.ts, unchanged, now passing through the engine's formatter;
- the parity test.

The full suite passes, 10,669. `npm run build:vscode` compiles the language server against the new types and packages the `.vsix`.

### 6e: the built extension

`npm run build:vscode`, then verify/fonts/step6/verify-6-vscode.mjs, **11 of 11**, against what the `.vsix` ships. Offline throughout.

**A. The extension host's font session** (out/font-session.js, with the library from the bundled server/node_modules):
1. A damaged font is an error at its `@font` line for the preview: `Line 2, col 1: @font file "./fonts/Bad.ttf" can't be used: …`.
2. `Inter.var.ttf` loads under its name.

**B. The real webview page under its CSP:**
1. `'Inter.var'` text is set in its font: as wide as the same bytes under a plain name, and not as a fallback.
2. Its face is named `"Inter.var"`.
3. Glyphs from `'Inter.var'` draw exactly as the CLI draws them.
4. No CSP violations or page errors.

Screenshot: `vscode-webview-dotted.png`.

**C. The bundled language server over stdio:**
1. Completion inside `@font "./"` lists the three font files, each `font file · 49 KB`, as the playground does.
2. The `font-name` warning's fix reads `Write font-family: 'Inter.var' to use the file.`
3. The damaged font is one error at its `@font` line.
4. A bare `font-family: Inter.var;` gets the fix: `Write font-family: 'Inter.var';`.
5. The program in `'Inter.var'` has no problems.

**Not run (6e):** the hand check of an installed `.vsix` in VS Code, which stays with the release (backlog.md "Release"), as for 3b. To try it now: `npm run build:vscode:install`, then open a folder with a font file named `Inter.var.ttf` and a program that loads it.

## Code review (step 6)

A code-reviewer agent over 810d658e^..a178132a: no critical findings. Two warnings, worth fixing before the push:

| # | Finding | Done |
|---|---|---|
| 1 | `--png` read the families from `font-family` attributes and `style` only, so a family a class rule sets was missed. The page's names had their spaces collapsed, but the fonts' names didn't | **Fixed:** each text element's computed style (`getComputedStyle(el).fontFamily` on `text`, `tspan`, `textPath`), which also counts inherited families. One `familyKey` rule on both sides. The compiler's SVG sets families as attributes today, so this is for safety. The `--png` tests still pass |
| 2 | The table-check memo let out the oldest answer, not the least recently used. With more than 64 fonts, an editor could read a busy 20 MB font's tables again and again | **Fixed:** a hit moves the answer to the back. Test: a font used again stays known past 64 others. With the old rule it would have been read again |
| 3 | 6d's removal of the compiler's own `var()` strings joined the text either side of each | **Taken:** a space replaces each, so removing one can never join text into a `var(`. Tests added: `VAR(` in capitals refused, and two compiler `var()`s in one value passing |
| 4 | The language server stats every font at once | Fine as is: a stat opens no file, and Node runs them a few at a time |
| 5 | The graph key holds sizes, so a font replaced at the same size keeps its key | Fine as is: only the completion detail reads the size |

The full suite passes, 10,670. After the fixes, the `.vsix` was rebuilt and verify-6-vscode.mjs ran again: 11 of 11.

## Your answer (2026-12-02)

"Approved the step 6 docs. Let's fix the color-mix bug then move onto step 7."

- **The docs are approved:** docs/cli.md's `--png` paragraph, docs/security.md's quoted-string text, and docs/projects.md's row.
- **The damaged-font wording** is in that row word for word, so it's taken as approved.
- **The playground's upload message** keeps the reader's words until you say to switch it too (note 110's proposal).
- **The `color-mix` bug** is next (note 112), then step 7.

## Last checks (the advisor)

- **The playground on its served bundle.** 6c moved the completion size into the engine, which the playground reaches through `dist/index.global.js`. After `npm run build:playground:dev`, verify-5g passes 35 of 35. Its first leg types `@font "./fonts/` and finds the size. The 5g artifacts were restored, not overwritten.
- **Stored programs** (tmp/fonts/scan-6d-prod.ts over the read-only production export of 2026-11-30, 232 sources):
  - 0 font-family or content values hold a `var()`, so 6d refuses none of them;
  - 0 font-family strings are a file name that now gains quotes (Question 2).
  - `npm run validate:samples`: no errors, only the samples' existing warnings.
- **Did the `var()` hole matter in production?** (tmp/fonts/probe-6d-chrome-var.ts, headless Chrome):
  - Chrome does honour `var()` in an SVG presentation attribute: `fill="var(--fill)"` takes the page's color, and `font-family="'a', var(--x), 'b'"` computes to `a, Courier, b`.
  - But the old check let a hand-typed `var()` through only beside a compiler-emitted one, which sits inside a CSS function such as `drop-shadow(…)`. A function makes a font-family value invalid CSS, so Chrome drops the whole value: both shapes compute to its default font.
  - So on pathogen.studio today it breaks docs/security.md's rule, but no practical effect was found. It can go out with the rest at step 8.
- **For step 8's CHANGELOG:**
  - under Fixed: 6d (a hand-typed `var()` beside a compiler-emitted one in a quoted value), 6a (a damaged font at its line), and `--png`'s fonts;
  - under Changed: the completion size in VS Code.
