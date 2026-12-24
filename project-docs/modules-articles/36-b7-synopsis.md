# 36: B7 synopsis, the origami post, for your review

2026-12-21. Part 7 of "A Kit and a Table". You approved a synopsis for it on 2026-12-15
(note 20, B7). This one is that synopsis again, changed where six posts and four web
searches say it should be. Nothing is written yet but this: no sample, no prose.

## What changed from the synopsis you approved

| Note 20 said | This synopsis says | Why |
|---|---|---|
| "their tools don't have a way to say 'this unit, here, four times'" | Tools that do exist are named: Tess (a tessellation as one unit copied many times) and Rabbit Ear (a JavaScript library). What this post adds is a pattern, a check and a table in one project a person can change. | Not true as written. B5 had the same correction for box generators. |
| The check is an `assert` | The `assert` stays, and a second program, `check.pathogen`, draws every vertex with a mark that says whether it passes. | Your answer to B6: "add a new file to the project… visual diagnostic checks… That is something that I would do." |
| `data/grid.yaml`: cells across, cells down, the sheet's size | `data/sheets.yaml`: a row for each sheet to fold (a name, cells across and down, the paper's size). A program reads one row. | Two numbers are not a table. B6's boards table is the model. |
| "Still missing: no fold simulation" | To try before it is promised: the exported SVG opened in Origami Simulator, a free web tool that folds a crease pattern on screen. | A search result says it reads red lines as mountains and blue as valleys, which are this series' colours already. Not yet tried. |
| Title "Molecules: a Crease Pattern from Parts" | A question, below. | "Molecule" has a narrower meaning in origami design than the post's repeated unit. |

## The synopsis

**A Crease Pattern That Checks Itself** (working title). Part 7, dated 2026-12-26.

**The chore.** A crease pattern is the map of an origami model: every fold, drawn on the
flat sheet. A tessellation's map is one small unit repeated, hundreds of lines in all, and
one line of the wrong kind means the sheet won't fold. Tools exist that repeat a unit, and
the post names them. Checking the result is still done by folding it.

**Files.** `main.pathogen`, `check.pathogen`, `parts/creases.pathogen`,
`parts/waterbomb.pathogen`, `data/sheets.yaml`.

**The kit.** `creases.pathogen`: a pattern is a list of creases, each with two ends and a
kind (mountain, valley, edge); the kit draws each kind on its own layer and holds the two
rules every point inside a flat-folding sheet obeys, Maekawa's (mountains and valleys
differ by two) and Kawasaki's (alternate angles add to a half turn). `waterbomb.pathogen`:
one unit as a function of a cell.

**The table.** `sheets.yaml`: a row for each sheet to fold, with its name, its cells
across and down, and its paper size.

**The finished piece.** A waterbomb tessellation, the pattern behind the origami "magic
ball", sized by a row of the table. `main.pathogen` stops with a message that names the
point if a rule is broken; `check.pathogen` draws the same sheet with a mark on every
point, so a wrong unit shows where it is wrong. Part 4 of the first series drew a crease
pattern from a file. This one makes it and checks it.

**Still missing.** The two rules are necessary, not enough: nothing proves the sheet
folds flat. The pattern can't be written out as a FOLD file. One unit, not a library.

**Data.** Generated. The rules are named for their authors, each from a page read.
**Screenshots (2):** the tree; `check.pathogen` with one unit drawn wrong.

## Questions

1. **The title.**
   1. *A Crease Pattern That Checks Itself* (my choice: it says what part 4 didn't do).
   2. *One Fold Unit, a Whole Sheet.*
   3. *Molecules: a Crease Pattern from Parts*, as approved. My worry, from memory and not
      from a page read: in origami design a "molecule" is a pattern that fills one polygon
      of a base, and a tessellation's repeated piece is called a unit or a tile.
2. **The table.**
   1. A row for each sheet, as above (my choice).
   2. A map: rows of letters that say which unit goes in which cell. It is closest to the
      chore, but a cell left empty breaks the rules at its neighbours, so only a full map
      passes. I'd want a second unit that sits correctly beside the first, and I haven't
      found one.
   3. Two numbers, as approved.
3. **What the exported file is for.**
   1. Origami Simulator: export the SVG, open it there, watch it fold (my choice, if it
      works when tried; if it doesn't, the post says so under "Still missing").
   2. A scoring machine: mountains and valleys as two layers, the valleys mirrored for
      the back of the sheet, as one maker's guide describes. B5 and B6 both ended on a
      machine's file, so this would be the third.
   3. Both, the second as one paragraph.
   4. Neither: a sheet to print.

## What is not checked yet

- **The geometry.** Which creases of the waterbomb sheet are mountains, and that every
  point passes both rules, will be worked out by a script and checked a second way, as
  part 4's bird base was. I have not drawn it.
- **The tools.** Tess, Rabbit Ear, Origami Simulator and the scoring guide are known to
  me from four search results' summaries. Each page is opened and read before the post
  says anything about it, and listed in `b7/sources.md`.
- **Whether the check is comfortable to write in Pathogen.** It needs the creases
  gathered by point and sorted by angle. Lists sort and objects take computed keys, so I
  expect it to work; the friction log gets whatever it costs.

## Pages the searches returned (not yet read)

- Tess's documentation: https://www.scribd.com/doc/272755122/Documentation-Tess
- Rabbit Ear: https://github.com/rabbit-ear/rabbit-ear
- FOLD's specification: https://edemaine.github.io/fold/doc/spec.html
- Verrill, "Continuous Variations of the Waterbomb Base Tessellation" (Bridges 2021): https://archive.bridgesmathart.org/2021/bridges2021-225.html
- "Origami Magic Ball" (Instructables): https://www.instructables.com/Origami-magic-ball
- A Fab Academy page that draws fold lines with a pen plotter and cites Origami Simulator's colours: https://fabacademy.org/2021/labs/waag/students/nadieh-bremer/blog/week-16/
- "Creating a Twist Octahedron" (Instructables), on scoring with a laser: https://www.instructables.com/Creating-a-Twist-Octahedron
- A study of pre-creasing with a cutting plotter (Furman): https://scholarexchange.furman.edu/scjas/2019/all/138
