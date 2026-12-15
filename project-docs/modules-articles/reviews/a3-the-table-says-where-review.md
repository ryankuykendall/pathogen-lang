# Review: "The Table Says Where: JSON, YAML and CSV Files" (A3)

2026-12-12. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of `website/blog/the-table-says-where.md`,
its four samples and its four screenshots. Twenty-six findings over three
messages. Twenty-three were taken, and three were not, with the reasons. The
reviewer found no "library" or "fn" slips and no rung of the synopsis missing.

## The roundtable's four

| # | Finding | What changed |
|---|---|---|
| 1 | **"A line to nowhere" was wrong, and hid a gotcha.** A name in `lines.json` that the table lacks doesn't draw a short line: `spots[…]` is `null`, and the program stops at `M start.x …` with a message about a missing property that names neither file. | Samples 3 and 4 check each name with `assert` before drawing its line. The post quotes the real message ("lines.json names Rigle, which stars.csv doesn't have") and says what happens without the check. |
| 2 | **The editor claims pointed both ways.** "The editor shows what it found" and "coloured as Pathogen reads it" suggested column types, but each cell is coloured on its own. And "nothing in the table is flagged" said too little: `0.5v` is the one plain cell among numbers, and hover names it. | The caption says each cell is coloured by what it holds. Rung 3 says what the editor does show, then that the program still runs and stops elsewhere. |
| 3 | **Quotes and listings that didn't match the files.** The JSON error's "imported from main.pathogen line 2" came from a probe, not the sample (line 11). "It begins:" showed lines from the middle of `lines.json`. "Only the import line changed" wasn't true: sample 2 had also lost sample 1's comments. | `a3/quoted-messages.ts` now produces every quoted message from the post's own samples, changed as the post says; all seven match. The pairs are introduced with "such as". Samples 1 and 2 are the same file but for the import's path. |
| 3b | The post quotes `stars.map {\|item\| …}`; the docs' table has `gears.map {\|gear\| …}`. | **Both are right.** The compiler names the item after the array, and falls back to `item` when the singular (`star`) is a built-in name. Nothing changed. |
| 4 | **The finished chart had dropped the declared columns** the post had just argued for, and a row of a class with no colour in the settings drew nothing and said nothing. | Sample 4 declares its five columns, `class` among them, and the post says so. It checks each row's class against the settings with `assert`. `chart.yaml` gains class G. |

## From the first message's second tier

| Finding | What changed |
|---|---|
| The New data file… shot's open list hid the "Adds data/lines.json" line its caption describes, and it alone showed the site's header. | Retaken with the list shut, framed as the others. The kinds are named in the sentence before it. |
| The bad-cell shot showed sample 3's figure before the post reaches it. | Retaken on sample 2 with its import declaring its columns, as the post's listing does at that point. |
| "So `place` subtracts" explained right ascension only. | Both subtractions are explained, in the post and in the samples' comment. |
| The `02134` bullet mixed up a CSV's default with a declared `Number`. | Rewritten around `hd`, the table's own catalogue number. |
| The finale's loop over the settings' classes went unexplained. | Three things "worth a look" in the finished program, the loop among them. |
| A star fainter than magnitude 4.3 got a negative radius. | `max(1, …)`. |

## Instructional design

| # | Finding | What changed |
|---|---|---|
| ID-1 | **The reader types `columns` by hand when the product writes it.** | Said: the console logs the declaration, and completion after `columns: ` writes it. |
| ID-2 | **With columns declared, a column left out is underlined too,** which the reader meets right after rung 3. | A bullet. |
| ID-3 | **The catalogue-number advice had nothing to attach to.** | It names `hd` and shows its declaration. |
| ID-4 | **`${ }` in a style block was new to the series and got one line,** while the finale also uses it in backticks. | Both uses said, and told apart. |

## Engineering

| # | Finding | What changed |
|---|---|---|
| UXE-1 | **The post never said what `null` does next.** | Both mentions now say arithmetic on `null` is an error, one with the check to write. |
| UXE-2 | **"Columns you don't read cost nothing"** isn't in the docs: each row holds them. | "Each row holds them too, and the program can ignore them." |
| UXE-3 | **Name VS Code beside the workspace** for hover and completion. | **Not taken.** The docs say it, but the VS Code release that reads data imports isn't out (note 143), and the plan holds that surface for the held post. As in A2. |
| UXE-4 | **The chart is flat and the post didn't say so:** an hour of right ascension is drawn 15 degrees wide at every declination. | A paragraph: close enough near the sky's equator; a chart round the pole needs a projection. |

## Product

| # | Finding | What changed |
|---|---|---|
| PM-1 | **The spreadsheet loop was half closed:** why UTF-8, and how the file comes back in. | Why, and "drag the file onto `data/`… choose Replace, and the chart redraws". |
| PM-2 | **No hand-off from part 2,** which ended by pointing at the deck's lists of spots. | A sentence in the opening. |
| PM-3 | **The title lists JSON, YAML, CSV; the post teaches JSON, CSV, YAML.** | **Not taken: the user's to rule on.** The title was approved in note 09. |
| PM-4 | **No invitation to bring the reader's own data.** | A closing sentence. |

## Design

| # | Finding | What changed |
|---|---|---|
| UXD-1 | **The hover shot's alt text described a pointer that doesn't show, and paraphrased the box.** (The shot itself was current: all four were retaken in one run.) | The alt text quotes the box as it reads. |
| UXD-2 | **The class colours were too close to tell apart.** | Spread: a bluer O, a pure white A, a yellower G, a deeper K and M. |
| UXD-3 | **Betelgeuse's name sat on the figure,** its outline cutting a line. | The settings file says which names go to the left (`nameToLeft`), and the program reads it. |
| UXD-4 | **Each shot's breadcrumb shows the workspace's id, and two workspaces appear.** | **Not taken.** The breadcrumb is the product's; the bad-cell shot needs a program the other three don't have. |
| Images | csv-cells, new-data-file and bad-cell: fine after the retake. Previews 1 to 3: fine. | |

## After the review

`a3/verify-post.ts` holds the post's listings to the samples, makes the three changes
the post invites (a row added, `nameBelow`, `perDegree`) and draws each with the
command line, and takes the last sample through Open in Playground.
