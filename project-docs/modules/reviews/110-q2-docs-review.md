# Content review: font names that go in quotes (note 110, Question 2)

2026-12-02. A content-reviewer agent (website/guidelines/agentic-review.md, four personas: UXD, UXE, PM, ID) on the four docs changes for Question 2:
- docs/workspace-files.md "Font files": the file-name bullet and the rename bullet;
- docs/path-blocks.md, the `@font` file path paragraph;
- docs/security.md, the "Quoted strings" bullet.

The agent checked the wording against src/font-family-names.ts and traced the error path in sanitize.ts.

## Findings and what was done

| # | Where | Finding | Done |
|---|---|---|---|
| A | path-blocks.md, the `@font` file path paragraph | The new clause sat inside an em-dash aside in a ~90-word sentence, its "and" competing with the one after the dashes (ID, UXD, UXE) | **Taken as proposed:** split into three sentences: the family, the quotes, the weight |
| B | workspace-files.md, the rename bullet | "…as `font-family: Raleway-Bold;` does, and puts the new name in quotes…" can read as if the example adds the quotes (ID, UXE) | **Taken as proposed:** "When the new name needs quotes, such as `Inter.var`, the rename adds them." |
| C | security.md, "Quoted strings" | The character list left out the first-character rule; "as a font file's name is" isn't true of CLI files; the sentence didn't say why it's safe, the point of the page (UXE, ID) | **Taken as proposed:** names the first-character rule, and says nothing in such a name can close the quotes or start a second name |
| D | workspace-files.md, the file-name bullet | Optional: a reader may write the whole list as one string (`"Inter.var, serif"`), which is refused; suggested adding "With a fallback, quote the name alone" | **Not taken:** the error says what to write (`Write font-family: 'Inter.var', serif;`), and the bullet is six sentences already (the ID persona's cross-critique) |

Verdicts on the rest: the file-name bullet's new sentence kept as written. Its two examples also show that only the last extension is dropped.
