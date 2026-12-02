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
| 6a | (below) | **A damaged font at its `@font` line.** See the section below. |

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

**Docs:** docs/projects.md's table of `@font` errors gains the row "A table inside the font is damaged" (content review below).

**Tests:**
- tests/host/load-fonts.test.ts: the error at its line, the answer kept, and the Node host on both damaged fonts and a sound one;
- tests/cli.test.ts: the real CLI on both, `main.pathogen:1:1: error: …`, exit 1, nothing compiled;
- tests/language-server-fonts.test.ts: the diagnostic at the `@font` line. The call that needed the font points back to it, as for a missing font;
- tests/vscode-font-session.test.ts: the preview's error, `Line 2, col 1: …`;
- tests/host/font-bytes.ts: `withTableZeroed`.

The full suite passes, 10,666.
