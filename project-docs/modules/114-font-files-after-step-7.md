# Font files: two fixes after step 7, before step 8

2026-12-02. After step 7 (note 113) you said: "Let's proceed with the next steps". The next steps were:
- the font-worker table check for a damaged font, so the playground gives the CLI's words;
- a quoted name with spaces in a `font-family` list;
- step 8: the CHANGELOG and the push plan.

You also asked for the HarfBuzz thumbnail question (note 109 Q2) to be put plainly. That is in the report, not here; note 109 keeps the question.

## First, a probe of eabf6dc9 (the advisor's)

eabf6dc9 sent every function color literal through the style checker. Its tests covered `fill` and four color functions only. The probe (tmp/fonts/probe-color-functions.ts) compiled 11 colors on 6 properties, plus a `let`-bound style:
- the colors: the 9 functions the grammar takes, a relative color and `none`;
- the properties: `fill`, `stroke`, `color`, `stop-color`, `flood-color` and `lighting-color`.

All 77 were kept as written, and none was refused. The 66 on the properties are now a test (tests/layers.test.ts, "every color function the grammar takes…").

## Fix 1: a damaged font in the playground, at its `@font` line

**Before:** a font whose tables the font reader refuses, written to a workspace straight through the API, showed the reader's own words in the playground's error panel, with no line: `this.font._push is not a function` (note 113). The CLI, VS Code and the language server have checked a font's tables when they load it since 6a.

**Now:** the playground checks too, in the font worker, never on the page:
- **src/font-request.ts:** a new request, `checkFontTables`, answered with `fontTablesProblem` (the Node host's own check).
- **playground/services/compiler-worker.ts:** `checkFontTables(bytes)` sends a copy of the font and routes the answer.
- **playground/services/workspace-font-load.ts:** the loader's host is given the check, from the editor's compiles and from the snapshots page's Export. The shared loader keeps each font's answer by its id, as for the CLI.
- **A check that fails** (a worker that stopped) is not a damaged font. The font loads as it would with no check. Nothing keeps that load: not the shared loader's answers (src/host/load-fonts.ts), and not the playground's kept loads (the code review's W1). The next compile asks again.

**Checked:**
- **Tests:**
  - the worker's answer for a sound font and a damaged one;
  - the round trip from the page, the page's bytes left whole;
  - a compile with a damaged font stops at line 1 in the CLI's words, and the second compile doesn't ask again;
  - a failed check loads the font, and the next compile asks; a failed check followed by a damaged answer stops at the line;
  - the shared loader's failed check, unkept.
- **Step 7** (verify-7-surfaces.ts): the damaged font, until now a MEASURE, is two checks. The CLI reports it at line 1, and the playground's error panel shows the CLI's words at line 1 (`playground-damaged.png`).
- **verify-4f, re-run** for the first load and typing: 27 of 29. The two failures are the known capture gate (note 109 Q2). Typing has no long task, as before. The first load has no long task beyond the app's own boot. The new baseline is 105 ms; the TrueType file's run had one task of 109 ms, and the WOFF2 file's one of 100 ms.
  - **The cost:** the first drawing of a workspace with the 19.5 MiB font comes about 0.1 s later. TrueType went from 977 ms to 1086 ms, and WOFF2 from 793 ms to 879 ms. Each is one run, inside the 0.8 to 1.1 s spread recorded at 4f.
  - The time is the font worker starting, plus its 0.2 s read of the font's tables. A workspace with no font file has no check, and a font is checked once per load of its bytes.
  - The record (screenshots, results) was restored afterwards, not overwritten, as at 5g. The numbers are here.
- **Docs:** docs/projects.md's row "A table in the font can't be read" loses "(CLI and VS Code)": every surface gives it now. **For your approval.**

**Still the reader's words:** an upload's refusal of such a font (`Bad.ttf is damaged: this.font._push…`), from the font view's details read (note 111, the upload message question, open).

## Fix 2: a quoted name in a `font-family` list

**Before:** `font-family: Arial, "Times New Roman", serif;` was refused, and so was `'Noto Sans JP', Raleway, sans-serif`. The style checker split the value on spaces without regard to quotes, so `"Times` came alone (note 112, "found, not fixed"). The one-string form worked.

**Now:** for `font-family` and `content` (the string-valued properties), the checker keeps each quoted name whole: `splitTopLevel(value, { quotes: true })` in src/css-value-utils.ts. Every other property splits as before.
- **Kept as written:**
  - `Arial, "Times New Roman", serif`;
  - `'Noto Sans JP', Raleway, sans-serif`;
  - `'Raleway, Bold', serif`;
  - `Arial, "Times (New) Roman", serif`.

  Each reaches the SVG with its quotes escaped: `font-family="Arial, &quot;Times New Roman&quot;, serif"`.
- **Refused anywhere in the value, quotes included:**
  - `<`;
  - a comment;
  - `url(`;
  - `var(`;
  - an escape.

  This was already true, since the scan for these runs over the whole value first.
- **Refused:** a quote opened and never closed, and text glued to a quoted name (`"a"b`).
- **Accepted, and harmless:** `Arial, "Times New Roman" serif`, with its comma missing. That's invalid CSS, which the browser ignores, like `"a" "b"`, which was accepted before. The checker is a security allow-list, not a CSS validator.
- **Every reader of a font-family already took the list form:**
  - the font-name warning (`firstFamily`);
  - the playground's faces for PNG export and thumbnails (`splitFamilies`);
  - VS Code's preview (the first family, unquoted);
  - the CLI's `--png` (the computed style).

**Checked:**
- **Tests:**
  - the list forms, kept;
  - the escaped attribute;
  - five refusals;
  - the glued name;
  - a formatter round trip that keeps both list forms (`tests/language-services/formatter.test.ts`).

  The old test that pinned the recursion guard (a quoted name split by spaces) moved to `stroke`, which still splits that way.
- **Stored programs** (tmp/fonts/audit-112.ts): 0 of 232 changed.
- **Step 7:** its `mono` text layer is now `font-family: 'Inter.var', "Times New Roman", serif`. Its text is still set in the font file on every surface, and the PNG ink is unchanged (0.7% against 71%). A new check reads the CLI's attribute.
- **Docs:** docs/security.md's "Quoted strings" gains one sentence. **For your approval:** "So is a quoted name in a list written the way CSS writes it, such as `font-family: Arial, "Times New Roman", serif`: the same forms are refused anywhere in the value, and nothing else inside the quotes is checked."

## Code review (eabf6dc9 and both fixes)

The code-reviewer agent, read-only, found no security issue in eabf6dc9 or in the quoted split, and nothing critical.

| # | Finding | Done |
|---|---|---|
| W1 | A failed check's load was kept by the playground, so the next compile never asked again; the test hid it by clearing the kept loads | **Fixed:** an unchecked load isn't kept. The test now compiles three times without clearing: asked, asked again, then kept |
| W2 | The shared loader's test didn't cover a failure followed by a real problem | **Added:** a failed check, then the unreadable answer, gives the error |
| S1 | `bytes.slice()` copies a 20 MB font on the page once per font | No change. It's a few ms, once per font id, and the page hashes the same bytes anyway |
| S2 | `isQuotedString` checks only the first and last characters | No change. It's unchanged by this work, the value is one escaped attribute, and docs/security.md says so |
| S3 | security.md could say a quote never closed refuses the value | Left to the content review |
| S4 | Test and type notes | No change needed |

## Found, not fixed

- **The snapshots page decodes a WOFF2 font on the page** for its Export (`decodeWoff2` from font-loader.ts), while the editor's compiles decode in the font worker (note 109's gate, note 110). This is older than this note, and only for that page's Export.

## The docs' content review

`reviews/114-docs-review.md`.
- **projects.md's row** ships as it is.
- **security.md's sentence** had two must-fixes:
  - "So is…" could read as its opposite;
  - the next sentence's "It" pointed at the wrong subject.

  Both are taken, with the reviewer's two other points: the quotes stay, and glued text is refused. As it stands, **for your approval:**

  > CSS's own list form works too: `font-family: Arial, "Times New Roman", serif`. Each quoted name is taken whole and keeps its quotes. As above, the forms listed under [Compiler contract](#security-compiler-contract), and angle brackets, are refused anywhere in the value, quotes included, and nothing else inside the quotes is checked. Text right after a closing quote, such as `"a"b`, is refused. Either way, the value can't reach another property: …

- **The reviewer's side note:** does an upload add a font the `@font` check refuses? No. The upload's details read (`fontFileDetails`) parses with the same reader, so it refuses the same fonts, in the reader's own words. That's the open upload-message question.

The two docs edits stay uncommitted until you approve them.

## Commits

| Commit | What |
|---|---|
| 9f631adb | Fix 1: the font worker's table check (code and tests) |
| 5f648394 | Fix 2: quoted names in a `font-family` list, and eabf6dc9's wider test |
| (this note's) | Step 7 re-run on 5f648394, 24 of 24; this note; the review |

Each commit's tree was tested alone: 10,659 and 10,665 tests.

## Results

- **Step 7, on the final code:** 24 of 24.
- **verify-4f:** 27 of 29, the two known failures.
- **The full suite:** 10,693.
