# Font files' CHANGELOG entry: content review

2026-12-02, before step 8's push (note 115). The content-reviewer agent (four personas), read-only, on the draft entry (`tmp/fonts/changelog-fonts-draft.md`, drafted by an agent from notes 101 to 115 and the source).

**Checked exact against the code:**
- the `font-name` warning, the missing-file hint, the unreadable-tables message (CLI and upload), the bare-name quotes error, the raw `var()` error, the outside-a-workspace notice;
- the upload refusals, `KINDS_HELD` and the completion detail;
- the rename toast, the Undo refusal, the public-page notes, the blog-fetch toast and the picker's mistake note;
- the API's 413, 400 and save messages, and its `File not found` routes.

The quoted-list fix belongs under Fixed: the refusal predates the phase (note 112).

| # | Finding | Done |
|---|---|---|
| 1 | **Must fix.** The lead said the playground's PNG export "matched" the CLI's `--png`; they differ on 0.7% of the text's ink | **Taken:** the step 7 sentences merged into one, without the claim |
| 2 | **Must fix.** The font view's line said `135 KB` (mockup 1a's number) with a straight apostrophe; the code writes `can’t`, and Raleway-Bold.ttf is 139 KB elsewhere in the entry | **Taken:** `TrueType font · 139 KB · can’t be edited` |
| 3 | **Must fix.** Jargon: "uploads with the door open", "the capture gate", "every carrier" | **Taken:** "with font uploads turned on", "the slow pictures of a drawing with a 20 MB font, accepted as they are (Gates, below)", "everything that carries a workspace" |
| 4 | **Must fix.** The lead was about 370 words to the model's 200: it repeated Added, and its closing "which…" read as if it applied only to quoted names | **Taken:** the completion, picker and rename sentences, `Inter.var.ttf`, "within 1e-9" and `--strict=font-name` cut; one step 7 sentence; "the published docs describe five things an installed CLI or extension doesn't have: …" |
| 5 | **Should fix.** The `@font` picker's generic families and its overwriting of a path were live, so they're fixes, not changes | **Taken:** moved to Fixed › Playground (note 110, line 11, records them before step 5) |
| — | "under the webview's policy"; "a fn's"; "which looks right in the preview"; "VS Code's preview" (step 7 ran the built extension, not a running VS Code) | **Taken:** dropped; "a function's"; "so the preview looks right while the file goes unused"; "the built VS Code extension's preview" |
| — | Open in Playground's samples, a live fix filed under Added (consider) | **Kept:** the bullet says what was broken ("Before, all four stopped at `PathBlock.fromGlyph`"), and the feature is the font coming along |

Verdict: "close; fix items 1–4 before it goes in". All five are taken.
