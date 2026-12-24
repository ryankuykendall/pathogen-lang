# B7 sources: what each page says, and what the post takes from it

Pages opened and read on 2026-12-21 (by web-fetch agents, each asked to quote the page and
to say "the page does not say" where it didn't; one PDF read directly). The post
paraphrases and links; it quotes none at length. A claim with no page behind it is not in
the post: the last section lists what was cut for that reason.

## Origami: the pattern and the rules

| Page | What it says (quoted) | What the post takes |
|---|---|---|
| H. A. Verrill, "Continuous Deformations of the Waterbomb Base Tessellation", Bridges 2021, https://archive.bridgesmathart.org/2021/bridges2021-225.html (the PDF read whole, 8 pages) | "Traditionally origami instructions are given by a sequence of folds. However, origami tessellations are typically defined by a crease pattern – a collection of vertices, joined by crease lines, either mountain folds (solid line) or valley folds (dashed line)"; "An origami tessellation is an origami for which the crease pattern consists of a tessellation of a certain tile, the unit of the tessellation"; "The ubiquitous waterbomb tessellation, Figure 1, conceived by Resch" (reference 12: R. D. Resch, 1973); "The waterbomb tessellation is a corrugation"; "the sum of alternate angles at any vertex is 180°"; "Consider the waterbomb unit as a hexagon, since it has 6 vertices on the perimeter". Figure 1 (1): a square, its two diagonals solid, one upright line through the middle dashed, its border dashed. Figure 1 (2): the units in rows, every other row moved half a unit. | That a tessellation is given as its crease pattern, with a unit; "ubiquitous"; the credit to R. D. Resch; "corrugation"; the unit and the brick layout. **Her mountains are our valleys:** her diagonals are solid (mountain) and ours are valley. That is the other side of the same sheet, and the post says so twice. |
| Wikipedia, "Yoshizawa–Randlett system" (where "Waterbomb base" redirects; revision of 29 May 2026; read twice), https://en.wikipedia.org/wiki/Yoshizawa%E2%80%93Randlett_system | "The Yoshizawa–Randlett system is a diagramming system used to describe the folds of origami models."; "It was then accepted as the default throughout the international origami community."; valley fold: "The paper is folded in front of itself."; mountain fold: "The paper is folded behind itself..."; "A dashed line shows a valley fold."; "A dashed and dotted line shows a mountain fold."; the waterbomb base: "two perpendicular valley folds down the diagonals of the square and two perpendicular mountain folds down the center of the square" | What a valley fold and a mountain fold are, in the page's words. The line styles, and "the system origami diagrams are drawn in". Valley folds down both diagonals. **Not** "two mountain folds down the centre": the tessellation's unit has one (Verrill's figure), and the post says "in the form a tessellation uses, one". |
| Wikipedia, "Maekawa's theorem", https://en.wikipedia.org/wiki/Maekawa%27s_theorem | "at every vertex, the numbers of valley and mountain folds always differ by two in either direction"; "the total number of folds at each vertex must be an even number"; "named after Jun Maekawa"; also found by Jacques Justin and, earlier, S. Murata; it "does not completely characterize the flat-foldable vertices" | The rule, its name, the even count. |
| Wikipedia, "Kawasaki's theorem", https://en.wikipedia.org/wiki/Kawasaki%27s_theorem | a single-vertex pattern "may be folded flat if and only if the alternating sum and difference of the angles adds to zero"; "the sum of the angles in either of the two subsets is exactly 180 degrees"; named for Toshikazu Kawasaki, "one of its discoverers", also the Kawasaki–Justin theorem; "there exist crease patterns that are locally flat-foldable but that have no global flat folding that works for the whole crease pattern at once"; "Bern and Hayes showed that the problem of testing global flat-foldability is NP-complete" | The rule in its 180-degree form, its names, and "Still missing": the rules are local, and the whole-pattern question is hard. |
| Wikipedia, "Crease pattern", https://en.wikipedia.org/wiki/Crease_pattern | for patterns with several vertices the two conditions "are necessary rather than sufficient for global flat-foldability"; applies Maekawa's to "a single interior vertex" | "Necessary, and not enough"; that a point on the paper's edge is left out. |
| A Fab Academy student's page (Kochi, 2026, week 17), https://fabacademy.org/2026/labs/kochi/students/mishael-sharaf/assignments/week17.html | "Horizontal and vertical grid lines are mountain folds."; "Diagonal lines are valley folds."; calls it "the Waterbomb Tessellation by Eric Gjerde"; for Origami Simulator: "Red for mountain folds", "Blue for valley folds", "Black for the outer boundary" | Not linked in the post. It is the description `b7/check-creases.ts` builds the sheet from the second way, and it agrees with the kit's kinds. Its credit (Gjerde) differs from Verrill's (Resch); the post follows the paper. |

## Tools

| Page | What it says (quoted) | What the post takes |
|---|---|---|
| Origami Simulator, README, https://github.com/amandaghassaei/OrigamiSimulator | "This app allows you to simulate how any origami crease pattern will fold."; it attempts "to fold every crease simultaneously"; built by Amanda Ghassaei; MIT licence; paper: "Fast, Interactive Origami Simulation using GPU Computation", Ghassaei, Demaine, Gershenfeld (7OSME). No mention of Maekawa, Kawasaki or any flat-foldability check. | What it is, who wrote it, that it is open source, that it simulates and doesn't check rules. |
| Origami Simulator, source (`js/pattern.js`, `js/importer.js`, `index.html`, main branch) | The stroke, lowercased with spaces removed, is matched exactly: border `#000000`, `#000`, `black`, `rgb(0,0,0)`; mountain `#ff0000`, `#f00`, `red`, `rgb(255,0,0)`; valley `#0000ff`, `#00f`, `blue`, `rgb(0,0,255)`. Any other colour is ignored and listed in a warning. Opacity is the fold angle (1 is 180°). Elements read: path, line, rect, polygon, polyline; path commands M L H V Z and their lower-case forms; no curves. Dashes are set to none on import. Ends within `vertTol` (3 px) are merged. The file input is `#fileSelector`; an SVG opens `#importSettingsModal`, whose button is `#doSVGImport`. The File menu has "Save Simulation as FOLD…". | The three colours in the kit's styles; "the simulator goes by the colour and ignores the dashes"; the three steps of the hand-off; that it can save FOLD. Tried, not only read: `b7/fold-in-simulator.ts`. |
| ORIPA, README, https://github.com/oripa/oripa | "ORIPA is a drawing software dedicated to designing the crease patterns of origami."; "The unique feature of ORIPA is calculation of the folded shape from the pattern."; Jun Mitani; GPL-3.0. The page doesn't say whether it repeats a unit, or name the two theorems. | One sentence. The post does **not** say other tools can't check a pattern: no page read says either way. |
| Tess, http://www.papermosaics.co.uk/software.html | "Tess is a computer program that can make crease patterns for origami tessellations."; version 1.4. The page names no author and no licence. | One sentence, with no author. (The Scribd copy of its documentation gave a title and nothing else.) |
| Rabbit Ear, README, https://github.com/rabbit-ear/rabbit-ear | "This is a Javascript library for modeling origami."; GPLv3; version "0.9.41 alpha, released 2026.10.16". Its docs site, rabbitear.org/docs, answered 404. | One sentence. |
| FOLD, README, https://github.com/edemaine/fold, and its specification (version 1.2), https://edemaine.github.io/fold/doc/spec.html | README: "FOLD (Flexible Origami List Datastructure) is a file format (with extension .fold) for describing origami models."; by Erik Demaine, Jason Ku and Robert Lang; MIT. Spec: `vertices_coords`: "For each vertex, an array of coordinates"; `edges_vertices`: "For each edge, an array [u, v] of two vertex IDs for the two endpoints of the edge."; `edges_assignment`: "B" "border/boundary edge", "M" "mountain crease", "V" "valley crease", "F" "flat (unfolded) crease", "U" "unassigned/unknown crease". The spec names no program that reads or writes it. | "Still missing": "a file format for origami models", and its three keys. **Not** "the format origami tools exchange": no page read says which tools use it. |
| Origami Simulator, README, read a second time for two points | "Export FOLD files or 3D models ( STL or OBJ ) of the folded state of your design ( File > Save Simulation as... )."; "Upload your own crease patterns in SVG or FOLD formats". It doesn't say which colours mean what (that is in its source, above), and has no sentence on checking a pattern. | "The simulator's File menu can save it as FOLD"; "its page mentions no check of the two rules". |

## Tried, not read

- **Origami Simulator runs in a browser, and its File menu has "Import... (SVG / FOLD)"
  and "Save Simulation as FOLD...".** Read off its page by `b7/fold-in-simulator.ts` and
  the probes before it. The recording uses the page's file input and not the menu, so the
  menu's name is in the post from the page's own markup, not from a frame of the
  recording.
- **Origami Simulator imports the file and folds it.** `b7/fold-in-simulator.ts`, 2026-12-21,
  on origamisimulator.org with the SVG the command line writes for `main.pathogen`: no
  warning, no dialog left open; 64 valley, 66 mountain and 28 border edges, 96 faces, none
  read as anything else (the simulator joins pieces that run straight on, so its counts of
  mountain and border edges are lower than the kit's pieces; its valley count is the
  kit's); strain shown 0.0003 % flat, 0.81 % at 30 %, 1.25 % at 60 %, 0.018 % at 96 %.

## Cut for want of a page

- **"The pattern behind the origami magic ball"** (in the synopsis). The two pages meant
  to carry it answered 404 (an Instructables guide and a university blog), and no page
  read says it. Not in the post.
- **"Folders crease every line first and gather the sheet at once."** True as far as I
  know, and no page read says it.
- **"The waterbomb base is one of the oldest bases."** No page read says it.
- **"Other tools can't repeat a unit" / "can't check a pattern."** The first was in the
  approved synopsis. No page read says either; Tess exists to make tessellations.
- **How the simulator works inside** (hinges, stiff faces). The README says only that it
  tries to fold every crease at once.
- **Scoring a pattern with a laser or a cutting plotter** (the valley lines mirrored for
  the back of the sheet). Found by search, pages not read; you chose the simulator.
