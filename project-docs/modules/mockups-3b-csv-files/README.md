# 3b mockups v1: CSV and TSV files in a workspace

2026-11-28. What the drafted docs say a workspace does with CSV files (`docs/workspace-files.md` "Data files", `docs/data-import.md` "CSV and TSV" and "In the editor"), drawn on the real playground. The questions are in note 88.

- **Review them in the gallery:** `website/bbwp/2026-11-28-09:39:12--modules--3b-csv-files-mockups-v1.bbwp.html` (localhost:3001), built by `../mockups-bbwp.ts`. After a re-shoot, run `npx tsx project-docs/modules/mockups-bbwp.ts`, then `npx tsx scripts/update-bbwp-index.ts`.
- `<state>-light.png`, `<state>-dark.png`: 10 states in both themes.
- `shoot.ts`: makes them, with `npm run dev:stack` up: `npx tsx project-docs/modules/mockups-3b-csv-files/shoot.ts`.
  - **Real:** the tree, tabs and editor, the error marks, the error panel, and the New data file dialog (its list given `.csv` and `.tsv`).
  - **Added after the page loads:** the CSV files, their icon, their highlighting, and the hover, completion and underline text. The dev API can't hold a `.csv` yet.
  - **The stored `main.pathogen`** holds the table inline, so the preview draws what the import would.

| State | Shows |
|---|---|
| `1a-csv-cells` | `data/cities.csv` with the sheet icon in the tree and the tab. Highlighting proposal A: the header bold, each cell coloured as Pathogen reads it; `0150` plain among the numbers |
| `1b-csv-columns` | Proposal B: each column its own colour, the header bold |
| `1c-hover` | Hover on `cities`: the rows and each column's type, then why `postcode` is text |
| `1d-completion` | Completion after `city.`: the columns with their types, `capital` a `boolean` |
| `1e-wrong-delimiter` | `parts.csv`, separated by `;` with no commas, reads as one column; the underline on `part.count` says to add `with { delimiter: ";" }`. The real message shows as the browser's tooltip; it's drawn as the editor's hover here |
| `2a-extension-list` | The real New data file dialog, its list open: six extensions, `.csv` and `.tsv` last |
| `2b-csv-chosen` | `.csv` chosen: "Adds data/stations.csv" |
| `2c-new-csv-empty` | The new `stations.csv`, open and empty |
| `4a-csv-error` | `77,000` in line 4 makes seven cells: the line marked, the error under the file with "imported from main.pathogen line 2", red dots |
| `4b-wrong-delimiter-error` | `prices.csv`, `;`-separated with decimal commas, read with commas: the row error carries the hint, `decimal: ","` included |

Three runs on 2026-11-28. The second followed the content review: Bergen moved north of Oslo, the dialog's `.csv` text changed, 1e changed file, and 4b was added. The third made proposal A's header bold: in the light theme the JSON key colour is the text colour, so the header didn't stand out. Each run made and deleted one "Norway cities" workspace in the dev KV.
