# Note 114's docs: content review

2026-12-02. The content-reviewer agent (four personas), read-only, on two edits:
- docs/projects.md: the `@font` table's row "A table in the font can't be read" loses "(CLI and VS Code)".
- docs/security.md: one sentence on a quoted name in a `font-family` list.

## Findings and dispositions

| # | Finding | Who | Done |
|---|---|---|---|
| — | projects.md's row reads correctly beside its neighbours; nothing else on the page needs to change (line 148's "(CLI)" is right: `--root` is the CLI's) | all | **Ships as is** |
| 1 | **Must fix.** "So is a quoted name…" follows "…nothing else inside it is checked", so it can read as "so is it checked", the opposite. "The same forms" reaches back a sentence. A reader with a font-family list wants the yes/no first | UXD, PM, ID | **Taken:** "CSS's own list form works too: `font-family: Arial, "Times New Roman", serif`." Then the rule, its forms named again |
| 2 | Say the quotes stay: the bullet opens with Pathogen's own quotes being gone | ID, UXE | **Taken:** "Each quoted name is taken whole and keeps its quotes." (tested: the value comes out as written, `&quot;Times New Roman&quot;` in the SVG) |
| 3 | **Must fix.** The next sentence's "It still can't reach another property" now points at the new sentence's subject | ID, UXD | **Taken:** "Either way, the value can't reach another property:" (the guideline's touch-up of an adjacent sentence) |
| 4 | Name the failure case: text right after a closing quote is refused | ID | **Taken:** "Text right after a closing quote, such as `"a"b`, is refused." (tested). Not "a quote left open": that's the style block's own parse error (`Missing ';'`), not this check |

**Outside the change:** the upload check (`fontFileDetails`) never calls `fontTablesProblem`. It reads the font with the same reader, so a font the `@font` check refuses is refused at upload too. The difference is the words: `is damaged: <the reader's own words>`. That is the open upload-message question (note 111).

## The sentence, as it stands

> CSS's own list form works too: `font-family: Arial, "Times New Roman", serif`. Each quoted name is taken whole and keeps its quotes. As above, the forms listed under [Compiler contract](#security-compiler-contract), and angle brackets, are refused anywhere in the value, quotes included, and nothing else inside the quotes is checked. Text right after a closing quote, such as `"a"b`, is refused. Either way, the value can't reach another property: …
