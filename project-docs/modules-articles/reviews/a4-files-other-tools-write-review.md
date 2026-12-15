# Review: "Files Other Tools Write: GeoJSON, TopoJSON and FOLD" (A4)

2026-12-12. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of `website/blog/files-other-tools-write.md`,
its four samples, its reader module and its two screenshots. Sixteen findings over
two messages. Fourteen were taken, and two were not, with the reasons.

## What the reviewer checked and found right

- **The TopoJSON reader**, line by line against the format: `scale` and `translate`,
  the steps added up, a negative number read as `arcs[-n - 1]` walked backwards, the
  nesting of a Polygon and a MultiPolygon, and the 180° crossing (the file's box runs
  −180 to 180, so it is needed). Antarctica's flat foot is the data's.
- **"Three things stand between the file and a line"** matches the code.
- **The crease pattern.** Maekawa's and Kawasaki's rules hold at each P and at O. The
  assignment is right for a bird base folded coloured side out and seen from that
  side: the lines from the middle are mountains, the diagonal between the two lower
  points a valley, the two hinges valleys, the eight corner creases mountains. The
  grey lines are right too. **The reviewer put its confidence at about 85% for the
  mountain and valley letters and 95% for the geometry:** seen from the other side,
  every letter swaps. That is not certainty, and an origami folder should look at it.

## The roundtable's four

| # | Finding | What changed |
|---|---|---|
| 1 | **The print-size claim was wrong.** "Change one number in `place` and it prints at another size": both numbers are offsets, and a drawing has no unit, so nothing made it print at 400 mm. | The post says a drawing has no unit of its own, and gives the way to print at a size: PDF export, Page size "Match artwork", with the width for a 15 cm square. |
| 2 | **The file is a bird base, not a crane.** The body said so; the description and the series lists in all four posts said "a paper crane". | The description says "the crease pattern a paper crane starts from". The series lists say "a paper crane's first folds", in parts 1 to 4. |
| 3 | **"Mountain" and "valley" were never explained,** `F` was described only for this file, and the spec's `U` was left out, though the program skips it. | Each letter explained, `V` and `M` by what the paper does. A sentence on `U`, and that the program leaves it out. |
| 4 | **MultiPolygon was never mentioned,** so a reader's own map file breaks the first program. | "Iceland's main island", and a bullet: a country with islands is a MultiPolygon, one level deeper; this file keeps one Polygon, and the world map reads both. |

## Instructional design

| # | Finding | What changed |
|---|---|---|
| ID-1 | **`transform` is optional in TopoJSON,** and the reader failed without one. | The reader checks for it with `assert` and says what it takes. The post says "in most published files, this one among them". |
| ID-2 | **"They line up by position" is true of the two `edges_` lists only.** | Said of those two; `edges_vertices` names points by their place in `vertices_coords`. |
| ID-3 | **Name the projection** so a reader can look it up. | "Mapmakers call it equirectangular." |

## Engineering

| # | Finding | What changed |
|---|---|---|
| UXE-1 | **`arc` is a built-in name too,** and it is TopoJSON's own word. | "`polygon` and `arc` are taken." |
| UXE-2 | **`ringsOf` took every shape that isn't a Polygon for a MultiPolygon.** | `else if (shape.type == 'MultiPolygon')`; another kind has no rings. |
| UXE-3 | **"That makes the file small":** most of the saving is the whole-number steps. | "That, and the whole numbers described below, make the file small." |

## Product

| # | Finding | What changed |
|---|---|---|
| PM-1 | **The synopsis promised the world map's reader used by a second program.** | `03-world` has one: `iceland.pathogen` imports the same module and draws one country out of the world's file, at the first map's size. It comes out as about twenty places against the first file's 453, which the post uses to say what "coarse" means. With the embed change of note 13, a reader opens it from the file list and sees it drawn. |
| PM-2 | **"Which is also what fits in a post's sample"** was the author's reason, not the reader's. | Cut. The post doesn't promise the finer files: one country's ring there may pass the evaluator's 32,000 turns of a loop, and that wasn't tried. |
| PM-3 | **The editor's rung is one hover;** add completion and the underline for a misspelt key. | **Not taken.** Neither was checked for a `.fold` file in this session, and the synopsis's screenshot for the rung is the hover, which is there. |

## Design

| # | Finding | What changed |
|---|---|---|
| UXD-1 | **Fill the land in the first two maps,** as the world map does. | **Not taken.** With the land filled, the towns' names are text on a filled shape, which `validate:samples` reports (friction log, entry 18), and the first two samples draw a coastline, which is a line. The world map has no text. |
| UXD-2 | **"As folders draw them" is only partly true:** diagrams draw a mountain fold dash-dot-dot. | The mountain line is dash-dot-dot, and the caption says "as many folders draw them". |
| UXD-3 | **The New data file… shot showed the crease pattern's workspace,** in a section before any format. | Retaken in the first sample's workspace, Iceland behind the dialog. |
| Images | The hover shot and the four previews: fine. | |

## After the review

`a4/verify-post.ts` holds the post's listings and counts to the files (the FOLD file
to the letter), and takes the world map through Open in Playground to a workspace
with both programs.
