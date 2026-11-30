# Phase 3b step 6: the content review of one docs line

2026-11-30. Your answer 2 on note 97 ("a"): docs/workspace-files.md "Data files" changes to match the build, where an import in a module counts too. Drafted as "A CSV file nothing imports is checked without hints.", then put through a content-reviewer pass (four personas, scaled down to the one bullet). The reviewer was told the decision and not to argue it, and was given what the build does.

## Findings

| # | Finding | Disposition |
|---|---|---|
| 1 | should-fix. "A CSV file nothing imports" has to be read twice; the page defines "program" and "module" just above (lines 113–114), so use those words | **Taken.** "A CSV file that no program or module imports is checked without hints" |
| 2 | should-fix. The section opens "A program imports one by a name", which leads a reader to think only programs import data, so "the imports that read it" reads as programs only | **Taken.** "A program or a module imports one by a name", as docs/modules.md line 37 says it |
| 3 | nit. Say what "without hints" means for the bullet's semicolon example | **Taken.** "…, so it's read with commas between cells (tabs in a `.tsv` file)." Checked: a file nothing imports is read with its format's defaults (`answerDataCheck`, `src/data-check.ts`) |
| 4 | nit. "an underline names the import whose hints it's for" suggests one import per underline; proposed "an underline that only some of the hints cause names the imports with those hints" | **Not taken.** The proposed wording is wrong for the build: read two ways or more, every underline names the imports whose hints find it, including one that every reading finds (`dataMistakeMarks`, `playground/services/data-check.ts`). The sentence as approved stays |

The reviewer found nothing must-fix, and found that the new sentence doesn't mislead about the case it leaves out (a CSV whose every import has a hint mistake isn't checked; the mistake shows at the import).

## The bullet, as it now reads

> - **A CSV file is checked with the [hints](#data-import-hints) of the imports that read it,** so a `prices.csv` imported `with { delimiter: ";", decimal: "," }` isn't underlined as rows with too many cells. A CSV file that no program or module imports is checked without hints, so it's read with commas between cells (tabs in a `.tsv` file). When two imports read it with different hints, it's checked with each, and an underline names the import whose hints it's for.

And the section's opening: "A program or a module imports one by a name, as in the CLI: …".

Uncommitted until you approve.
