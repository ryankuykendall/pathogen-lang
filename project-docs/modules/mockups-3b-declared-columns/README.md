# 3b mockups v2: declared columns, the log lines, and a format in a module

2026-11-29. What the revised docs say (note 89's answers; `docs/data-import.md` "Declaring the columns", "How cells are read", "A format in a module", "In the editor", "Errors"), drawn on the real playground. The questions are in note 90. v1, the CSV files themselves, is in `../mockups-3b-csv-files/`.

- **Review them in the gallery:** `website/bbwp/2026-11-29-12:14:00--modules--3b-declared-columns-mockups-v2.bbwp.html` (localhost:3001), built by `../mockups-bbwp.ts`. After a re-shoot, run `npx tsx project-docs/modules/mockups-bbwp.ts`, then `npx tsx scripts/update-bbwp-index.ts`.
- `<state>-light.png`, `<state>-dark.png`: 10 states in both themes.
- `shoot.ts`: makes them, with `npm run dev:stack` up: `npx tsx project-docs/modules/mockups-3b-declared-columns/shoot.ts`.
  - **Real:** the tree, tabs and editor, the error marks, the error panel, and the console (opened by its own button, given the log line through its `logs` setter).
  - **Added after the page loads:** the CSV files and `formats.pathogen`, the CSV icon and highlighting (v1's proposal A), the hover and completion text, and the log lines. The dev API can't hold a `.csv` yet.
  - **The stored `main.pathogen`** holds the table inline, so the preview draws what the import would.

| State | Shows |
|---|---|
| `5a-declared-hover` | Hover on `cities` with declared columns: each type as declared, and `postcode` left out |
| `5b-columns-completion` | Completion after `columns: `: the whole list, as read from the file |
| `5c-type-completion` | Completion after `type: `: the four types |
| `5d-missing-column` | A copy whose header writes `Population`: the import stops at line 1, with the near match |
| `5e-bad-cell` | `N/A` in an `Integer` column: the import stops at the cell |
| `5f-log-types-read` | No `columns`: the console's log line, the declaration to paste |
| `5g-log-left-out` | Declared columns: the console names `postcode`, left out |
| `5h-format-mistake` | `delimeter` in `formats.pathogen`: marked in the module, under it in the panel, with the import |
| `6a-read-hover` | v1's 1c, with the types named as you'd declare them |
| `6b-read-completion` | v1's 1d, with the same type names |

Two runs on 2026-11-29. In the first, 5b and 5c drew their completion at line 2: the file write had dropped the space after `columns:` and `type:`, so the cursor's text wasn't found. The script now writes those spaces explicitly and stops when a cursor's text is missing. The second run also moved 5d's mark onto `Population` and made 5h's chain line `main.pathogen line 2`. Each run made and deleted one "Norway cities" workspace in the dev KV.
