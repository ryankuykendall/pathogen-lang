# Phase 3b's CHANGELOG entry: the content review

2026-11-30. The draft, `tmp/phase3/changelog-3b-draft.md`, covers every commit since the last entry (92e0c7b0): notes 87 to 100, steps 0 to 9 and the auth fixes. Two content-reviewer passes ran side by side, since replies cut off near 4,000 characters:
1. the intro, Added › Core, CLI and Language services;
2. VS Code to the end.

Each was told to hold the entry to docs/data-import.md and docs/workspace-files.md (approved, and pinned word for word by tests), to the build notes, and to the 2026-11-27 entry's style.

## Part 1: the intro, Core, CLI, language services

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. "A CSV or TSV file that isn't UTF-8 adds `In Excel, save it as "CSV UTF-8".`" is wrong for TSV, which adds `… and import the .csv file.` | **Taken.** Both messages, each for its file |
| 2 | must-fix. "The module's object is read from its text, never run" contradicts the docs: a format is also a value the program reads. The `import { partsFormat }` the `with` needs, and the written-out rule, were missing | **Taken.** The import is shown; the format is read from the module's text before the program runs, so it's written out (no other names, calls or `...`; spreading it is an error); it's also an ordinary value |
| 3 | must-fix. The hover and log quotes weren't the docs' pinned text (`4 rows`, `postcode … line 2 holds 0150`, the log lines without `[line N]`) | **Taken.** The docs' own examples: `3 rows: name (String), …, capital (Boolean)`, `zip (String): kept as text because line 3 holds 02134, …`, and the log lines as the docs print them |
| 4 | should-fix. "An empty cell is `null`" beside "anything else is text" reads as if a column with gaps becomes text; the leading-zero rule needs its exceptions | **Taken.** An empty cell is `null` and doesn't count toward the type; `N/A` or `-` makes a number column text; `0`, `0.5` and `-0.25` stay numbers |
| 5 | should-fix. No defaults; "read the file the same way"; "left out" holds only with a header; the declared columns' main check missing | **Taken.** Each hint's default; written out, not a variable; `header: false` without `columns` gives lists; "the same hints: one value"; a key the header doesn't have stops the import; left out "with a header" |
| 6 | should-fix. "go live with this push" dates itself; the 11-27 caveat about the published docs still holds; the other new errors could be named | **Taken.** "are live on pathogen.studio"; the caveat; one line naming the other new errors |

Also taken from the reviewer's notes:
- "print by name, compare by name" left the entry: it isn't on the docs page;
- "Node's default memory" now reads "without raising Node's memory limit";
- the half-typed clause's message is new, without comparing it to a state never released.

## Part 2: VS Code to the end

| # | Finding | Disposition |
|---|---|---|
| 1 | must-fix. "The page reads none" is false: two reads stay on the page (typing an import's hints; a program opening after its CSV changed), and "about 120 ms" is Node's figure | **Taken.** The two reads are named; the before is "each pause in typing in a data file read it on the page", with no figure |
| 2 | must-fix. "A mark found by only some readings names their imports" is wrong (read two ways, every mark names the imports whose hints find it); "nothing imports" was the pre-review docs line; the split by the import's hints holds only in the editor | **Taken.** The approved docs line; each mark names its imports; the viewer uses the extension's defaults |
| 3 | should-fix. The no-worker fallback entry doesn't say what happens now, and "(3a shipped this…)" can read as "3a shipped the fix" | **Taken.** "Since 2026-11-24, … every data import failed with `Cannot import "./data/gears.json": the file was not loaded.` It works there now." |
| 4 | should-fix. The security entry's "(their ids are public)" beside the header name reads as the recipe; the first entry undercounts the routes and leaves out claiming; "keeps the cookie" without saying the page still shows signed out | **Taken.** The security entry states the impact and the fix, without the recipe. Opening, saving, creating and copying; claiming. The page still shows "not signed in" for that page, and the next is signed in again |
| 5 | should-fix. The VS Code tab entry used fix language ("no longer hides") and "stands for"; "reads each CSV import as its import does" is circular | **Taken.** "A data file open in a tab is read from disk, as the CLI reads it, until the tab has unsaved edits"; "reads each CSV file with its import's hints" |
| 6 | should-fix. Group the new tests and count the additions; "as a small file's" overstates; split the notes; "logs in VS Code" unclear; "the last one took" blurs two timers | **Taken.** Four groups; "additions to 28 existing files"; "a small file's 0–53 ms"; the notes as sub-bullets; "showing the log lines in VS Code"; "each wait about twice as long as their last run took" |

The second reviewer also checked that every test file and check the entry names exists, and they do. It noted that the 503's message is still a wording for the user's approval (note 99). It goes to the user with the entry.
