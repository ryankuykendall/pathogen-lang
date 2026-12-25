# 43: the status article (C), synopsis for your review

> **Your answer, 2026-12-24, later the same day:** "Let's just summarize this
> status update in a document in project-docs. I still need to create a release
> process for the vscode plugin and the node library, and how they relate to
> everything going on with the web app." So there is no published article for
> now. The status is in
> `../domain-survey/05-status/STATUS-2026-12-24.md`, which carries the tables
> below, corrected and extended, and a section on the release question. This
> note stays as written, as the synopsis a published article would start from.
> Its four questions are unanswered.

2026-12-24. Your word: "let's proceed with the status article." The plan
(note 01, "C: the status article") asks for what the survey asked for in plain
words, what shipped, what is still gated, what is out of scope, and how a kit is
shared today, with every claim checked against `docs/` and the code and not
against the survey, which is from 2026-08-30.

Nothing is written but this note. The draft waits for your answers below.

## Synopsis

**Working title:** Fifty Crafts, Twelve Gaps: Where Pathogen Stands

**Date and place:** 2026-12-28, the day after part 8. It stands alone (no
`series:` key) and links both series.

**Reader:** someone who has read a post or two of either series and wants to
know whether their own kind of work can be done here yet.

In August we read up on fifty kinds of work that end in a flat drawing: boxes
for a laser, quilt blocks, planners, crease patterns, prints of a route. For
each we wrote down what it would need from Pathogen that Pathogen didn't have.
Nobody was polled. It was reading, and the post says so in its first
paragraphs. The needs came to twelve.

The post goes down the twelve, the ones that touched the most kinds of work
first. Each gets one of four words, **built**, **partly**, **not built** or
**not planned**, then what "partly" means, then a link to the post or the docs
page that shows it.

After the twelve:

- **The eight crafts against the twelve gaps,** as one table: which line of
  each post's "Still missing" comes from which gap. Units come up in four of
  the eight, pages in three.
- **The kits the reading expected,** such as joints, line classes, a chart
  grid and checks, and where each now exists as a sample a reader can copy.
- **How a kit is shared today:** Open in Playground from a post, Open as new
  workspace from a public page, Download workspace. A program can't import
  from another workspace, and a workspace holds 20 files.
- **Where each tool stands:** the web app, the command line, VS Code.

No dates are promised.

## The twelve, checked on 2026-12-24

The survey's names are in the first column for us; the post uses the plain
words in the second. "Reach" is the survey's count of kinds of work the need
touched, used only for the order.

| Survey | In the post's words | Reach | Today | Checked against |
|---|---|---|---|---|
| R2 Modules | A kit in a file of its own | ~26 | **Built.** `module;`, `export`, `import`. A kit can't be imported from another workspace | `docs/modules.md`; `docs/projects.md` "Writing paths" (an import takes only paths inside the project) |
| R1 Physical units | A drawing that knows its millimetres | ~22 | **Partly.** A PDF can carry an exact size (Match artwork). A program can't say that a panel is 120 mm, and an SVG's size is plain numbers | `docs/exporting.md` "Page sizing", "Drawing only"; parts 5, 6, 4 and 7 of B say so |
| R3 Multi-view export | Several pages, sheets or tiles from one drawing | ~18 | **Partly.** A workspace holds several programs and each exports alone, to a file named for it. Nothing says "these four as one PDF" or "as many sheets as it takes" | `docs/exporting.md` (Export takes the program shown; the file's name); `docs/workspace-files.md`; B parts 1, 3 and 4 |
| R4 Data import | Read a table | ~18 | **Built** for files: JSON, YAML, CSV, TSV, and three formats built on JSON (GeoJSON, TopoJSON, FOLD). Font files and SVG drawings are read too, which the list didn't ask for | `docs/data-import.md` "File types"; `docs/svg-import.md`; `docs/fonts.md` |
| R4 phase 2 and 3 | Photographs; formats of their own | (part of the above) | **Not planned.** A photograph's pixels aren't read. WIF and GPX aren't read: convert to JSON or CSV in another tool | your decisions of 2026-12-11 (note 101 in `project-docs/modules/`); B parts 2 and 3 |
| R5 Machine formats | A file a machine reads | ~12 | **Partly.** An SVG with Drawing only holds the layers and nothing else, each layer findable by name. No DXF, HPGL or G-code | `docs/exporting.md` "Drawing only"; B parts 5 and 6 |
| R7 CLI batch | One program, many files | ~12 | **Not built.** The command line compiles one program a run and takes no values from outside. A file for each guest or each order is a run for each | `docs/cli.md` (no parameter option; "Process Multiple Files" is a shell loop); B parts 4 and 8 |
| R8 Number and date formatting | Numbers and dates as a person writes them | ~11 + 4 | **Partly.** `toFixed` sets the decimals. Nothing puts the comma in 7,831 (part 8 wrote its own), and there are no dates or calendars at all | `docs/stdlib.md` lines 94–97; `a-route-on-the-wall.md` line 395 |
| R6 Robust offset | A line a set distance from another, on curves too | ~9 | **Built,** with two limits the docs name: a concave corner where an arc meets the join, and an offset wide enough to swallow a feature | `docs/path-blocks.md` "offset(distance, options?)"; B part 5's kerf |
| R9 Sheet nesting | Pack the parts onto a sheet | ~8 | **Not built.** Parts are laid out by hand, and nothing checks that they fit the sheet | B part 5 |
| R10 Sliders | A slider for a number | ~8 | **Not built.** Trying a value is editing a row and looking | B part 2; no docs page has one |
| R12 Testing | A drawing that checks itself | ~5 | **Partly.** `assert()` stops the compile with a message, and the command line then exits with 1, so a build can refuse a bad drawing. There are no test files and no test runner | `docs/debug.md` "assert()"; `docs/cli.md` "Exit Codes"; B parts 4, 7 and 8 hold their table to their kit this way |
| R11 HTTP | Fetch from the web | 3 | **Not built.** A program reads the files in its project and nothing else | B part 8; `docs/projects.md` |

That is three built (one of them in files only), five partly, four not built,
and one part of a need set aside for good.

### Two things the dates turned up

- **`offset` on curves shipped on 2026-08-24, six days before the survey's
  date** (CHANGELOG, "offset() joins + true parallel curves"), and the survey
  still lists curves as open. The post gives today's state from the docs and
  doesn't retell the survey's.
- **`assert()` and `toFixed` both came after the survey** (2026-09-04 and
  2026-09-18), so those two rows moved from nothing to "partly" in the four
  months.

## The eight crafts against the gaps

From each post's "Still missing", read today:

| Part | Craft | Units | Pages or sheets | A file per row | Machine file | Other gaps it names |
|---|---|---|---|---|---|---|
| 1 | Chord boxes | | a workbook is many exports | | | |
| 2 | Weaving | | | | | WIF not read; no slider |
| 3 | Cross-stitch | | a big chart can't be split | | | photographs not read |
| 4 | Place cards | yes | as many sheets as it takes | a file per guest | a file of some layers only | lettering can't wrap |
| 5 | Plywood box | yes | | | no DXF | nothing packs a sheet |
| 6 | Carton | yes | | | no DXF | nothing folds the box |
| 7 | Crease pattern | yes | | | | can't write a FOLD file |
| 8 | Route print | | | a file per order | | no map from the web |

Part 4's "a file of only some layers needs a program that draws only those" is
still true: Drawing only leaves out the page and the branding, not layers,
except the ones hidden in the inspector.

## The kits the survey expected, and where they are now

The survey listed kits that three or more kinds of work wanted. Six of the ten
now exist as a sample's module. None is a built-in, which is what the survey
recommended ("modules should precede kit-building").

| The survey's kit | Where a reader finds one |
|---|---|
| Joints and thickness sums | B part 5 (finger joints), B part 6 (a carton's allowances) |
| Kerf | B part 5: every cut line moved out by half the kerf, from a CSV of sheets |
| Line classes (cut, crease, mountain, valley) | B part 6 and B part 7, as named layers |
| A chart grid (symbols, a key, counts) | B part 3, and B part 2's drawdown |
| Checks that stop a bad drawing | B part 7 (two rules at every point), B part 4 (guests to cards), B part 8 (a file to its order) |
| A palette as data | B part 3's `threads.csv`, B part 2's yarn list |
| Dimension lines | Not in these series. "A Linkage That Dimensions Itself" (September) drew its own |
| Registration marks | Not built. Part 4 says the cut and the print share a page and nothing lines them up |
| Hatching and halftone fills | Not built as a kit |
| Rings and radial steps | Not built as a kit |

## Questions

1. **What can a reader install today?** The docs tell a reader to
   `npm install -g pathogen-lang`, and two of our notes disagree about what
   that gets them. Note 65 (2026-11-21) found no such package on the npm
   registry and called the VS Code extension a local build. The backlog
   (2026-11-27) speaks of a released package that predates data imports. I
   didn't ask the registry, since that sends the project's name outside.
2. **A drawing in the post.** Tables only, or the status table drawn by a
   Pathogen program from a CSV file, a kit and a table of its own?
3. **What comes next.** Say nothing of order, or name what the reading put
   next (units, then pages).
4. **The title.**
