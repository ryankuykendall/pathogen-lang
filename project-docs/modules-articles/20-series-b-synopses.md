# 20: Series B synopses, "A Kit and a Table": eight domain posts, for your review

2026-12-15. The second series of the plan (note 01): eight posts, each one a domain from
the survey, each built the same way. Nothing is written yet but these.

## Before the synopses

**What every post is.** One template, from the plan:

1. **The chore,** as the domain does it today.
2. **The project's files,** as a tree (a screenshot of the workspace).
3. **The kit:** a module of drawing functions for the craft.
4. **The table:** a data file a person edits, which says what to draw.
5. **The finished piece,** which opens whole in the playground.
6. **Still missing:** what the craft needs that Pathogen doesn't do yet, said plainly.

**What changed since the plan was written.**

| | The plan (2026-12-11) | Now |
|---|---|---|
| Origami's crease pattern | "check whether a FOLD file reads once renamed `.json`" | `.fold` imports as it is, and part 4 of the first series already drew one. B3 has to go further than part 4 did. |
| A route for data art | "GeoJSON as plain JSON" | `.geojson` imports as it is. |
| Where sample data comes from | not said | Your rule of 2026-12-13: real data is taken from a source, checked by a script, and named in the post. Each synopsis has a **Data** line. |
| The survey's numbers | to be re-checked | Re-checked 2026-12-15 by web search. Most community sizes (subreddit counts, "100k weavers") **could not be confirmed**, so no post will quote one. What was confirmed is used below; some of those confirmations rest on a search result's summary, not the opened page, so each source is opened and read before a post quotes it. |

**Four things in the survey's profiles turned out wrong,** and the posts won't repeat them:

- WIF, weaving's file format, is not "JSON-simple". It is an INI-style text file.
- Box generators such as Boxes.py and MakerCase already allow for kerf. "Kerf included" is not what sets a kit apart; being able to change the box is.
- Blackwork is traditionally double running stitch, not backstitch.
- "A7" in stationery is the US envelope (5.25 × 7.25 in), not ISO A7 paper.

**Order,** fewest caveats first, as the plan proposed: music, weaving, cross-stitch,
stationery, laser, dielines, origami, data art. Dates would follow the first series, from
2026-12-20.

---

## B1. One Chord Box, Twelve Keys (music teaching)

**The chore.** A guitar teacher's worksheet needs the same diagram in every key, every
position and sometimes another tuning. Today each one is drawn again, in Illustrator or
in a table in Word: "the twelve-keys problem".

**Files.** `main.pathogen`, `parts/fretboard.pathogen`, `data/chords.json`,
`data/tunings.yaml`.

**The kit.** `fretboard.pathogen`: a chord box (strings, frets, dots, a barre, open and
muted marks, a position number) and a fretboard map. Notes are numbers, so moving a
chord up two frets is adding 2. It builds on the post
[The Fretboard Is a Formula](/blog/the-fretboard-is-a-formula).

**The table.** `chords.json`: each chord's shape as frets and fingers per string.
`tunings.yaml`: standard, drop D, ukulele. The same shapes, another tuning, another
page.

**The finished piece.** A worksheet page: one movable barre chord in all twelve keys,
each box labelled with its name, worked out by the kit from the shape and the tuning.

**Still missing.** A workbook is eighty pages, and a drawing is one: there is no
multi-page PDF. Staff notation isn't attempted.

**Data.** Chord shapes are common knowledge, written by us; the post says so.
**Screenshots (2):** the tree; the chords file open beside the page it draws.

---

## B2. A Weaving Draft Is Three Lists (handweaving)

**The chore.** A weaving draft is a grid diagram that says how a loom is threaded and
worked, and what cloth comes out. Weavers' software is a grid editor: you click cells.
A family of twills, or a colour order tried six ways, is clicked six times.

**Files.** `main.pathogen`, `parts/draft.pathogen`, `data/twill.yaml`,
`data/yarns.csv`.

**The kit.** `draft.pathogen`: the standard four-part layout (threading, tie-up,
treadling, and the drawdown, the picture of the cloth) and the one rule that makes the
drawdown: a thread shows where its shaft is lifted.

**The table.** `twill.yaml`: threading, tie-up and treadling as three short lists, in
the notation weavers write by hand. `yarns.csv`: the colour of each warp and weft thread.

**The finished piece.** A sampler: one threading, four treadlings, each drawn as a draft
with its cloth in colour, on one sheet.

**Still missing.** WIF, the format weavers exchange drafts in, isn't read: it is an
INI-style text file, and text imports aren't planned. A draft has to be retyped as YAML.
Rigid-heddle looms and sliders for trying colours aren't covered.

**Data.** A 2/2 twill and its relatives are textbook structures, written by us. The post
names handweaving.net ("over 75,000" drafts, confirmed) as where real drafts live.
**Screenshots (2):** the tree; the YAML draft with hover on the import.

---

## B3. A Sampler from a Thread List (cross-stitch charts)

**The chore.** A chart designer sells a PDF: a grid of symbols, a legend, and a count of
how much thread to buy. Borders and alphabets repeat by rule, and they are placed cell
by cell. The legend and the skein count are kept by hand and go stale.

**Files.** `main.pathogen`, `parts/chart.pathogen`, `parts/motifs.pathogen`,
`data/threads.csv`.

**The kit.** `chart.pathogen`: the chart's conventions (a symbol for each colour, a
heavier line every ten squares, centre marks) and a legend that counts stitches as it
draws them. `motifs.pathogen`: a border and a small alphabet as functions.

**The table.** `threads.csv`: each thread's code, name, symbol and colour.

**The finished piece.** A small sampler, a border around three initials, with its legend
and a stitch count for each thread, both produced by the same loop that draws the chart.

**Still missing.** A photograph can't be turned into a chart: raster images are out of
scope. A large chart has to be split over pages with overlap marks, and there is no
multi-page PDF. Half stitches aren't drawn.

**Data.** **A question for you, below:** thread makers don't publish screen colours for
their codes. **Screenshots (2):** the tree; the thread table in the editor.

---

## B4. One Guest List, Every Place Card (event stationery)

**The chore.** A wedding's paper is one look carried across many pieces, and some pieces
exist once for each guest. Today a designer adjusts ten templates by hand and
mail-merges the names.

**Files.** `main.pathogen`, `parts/edges.pathogen`, `data/guests.csv`,
`fonts/<a script font>.ttf`, `art/ornament.svg`.

**The kit.** `edges.pathogen`: die-cut edges as functions of a card's size (scallop,
wave, ticket corners), and a card that takes a name, a table number and an ornament.
This is the post where the first series' pieces meet: a module, a table, a font file and
an imported drawing.

**The table.** `guests.csv`: name, table, meal. Exported from the spreadsheet the couple
already keeps.

**The finished piece.** A sheet of place cards, one per row of the table, each with its
cut line and its print layer, and a count that the sheet holds them all.

**Still missing.** One sheet is one drawing: thirty cards over four sheets means four
programs, or the command line, and a file per guest needs a batch run that isn't built.
Sizes are in drawing units, not inches.

**Data.** A made-up guest list, and the post says so. The font and the ornament need a
licence that allows passing them on, as part 5's did. **Screenshots (2):** the tree; the
guest list beside the sheet.

---

## B5. A Box That Fits Its Plywood (laser-cut flat-pack)

**The chore.** A box generator gives you a box. Add one cable slot and you are redrawing
in a drawing tool, where a finger joint is rectangles placed by arithmetic that breaks
when the plywood is 3.2 mm and not 3.

**Files.** `main.pathogen`, `parts/joints.pathogen`, `data/materials.csv`.

**The kit.** `joints.pathogen`: a finger-jointed edge and a tab-and-slot as functions of
a length, a thickness and a kerf (the width the beam burns away). A panel is four edges.

**The table.** `materials.csv`: each sheet's measured thickness and kerf. Change the row
the program reads and every joint is redrawn to fit.

**The finished piece.** A small open box, five panels laid out for cutting, with cut and
engrave lines on separate layers in the colours laser software sorts by, and a slot the
generators wouldn't have given you.

**Still missing.** Units: the numbers are millimetres only by agreement, kept by
exporting at the right size. No DXF, which many machines want. The panels are laid out by
hand: there is no nesting.

**Data.** Thickness and kerf are example measurements, and the post says to measure your
own. Existing generators are named fairly: they allow for kerf too.
**Screenshots (2):** the tree; the materials table.

---

## B6. A Carton from Three Numbers (packaging dielines)

**The chore.** A dieline is the flat drawing a box is cut and creased from. A small brand
takes a template, stretches it to its product, and hopes the flaps still meet.

**Files.** `main.pathogen`, `parts/carton.pathogen`, `data/board.yaml`.

**The kit.** `carton.pathogen`: one box style, the regular slotted case (FEFCO 0201, the
commonest shipping box, whose outer flaps meet in the middle), as a function of length,
width and depth, with the allowances that the board's thickness asks for. Cut and crease
are separate line classes on separate layers.

**The table.** `board.yaml`: the board's caliper (its thickness) and the allowances that
follow from it, with comments.

**The finished piece.** The dieline for one product, with a second program in the same
workspace drawing the same style for another size: one kit, two cartons.

**Still missing.** Units, again. No DXF or CF2, the formats die makers take. One style,
not the catalogue. Nothing checks that the box folds.

**Data.** The style is FEFCO's code, named and linked. **A question for you, below,**
about the allowances. **Screenshots (2):** the tree; the two programs in the program
list.

---

## B7. Molecules: a Crease Pattern from Parts (origami)

**The chore.** A complex crease pattern is hundreds of lines placed by hand. Designers
think in repeated units (a waterbomb, a pleat), but their tools don't have a way to say
"this unit, here, four times".

**Files.** `main.pathogen`, `parts/creases.pathogen`, `parts/molecules.pathogen`,
`data/grid.yaml`.

**The kit.** `creases.pathogen`: mountain, valley and edge as line classes, as folders
draw them. `molecules.pathogen`: the waterbomb unit as a function of a cell, and a check,
written with `assert`, that every vertex inside the sheet obeys the two rules a flat fold
must (Maekawa's and Kawasaki's).

**The table.** `grid.yaml`: how many cells across and down, and the sheet's size.

**The finished piece.** A waterbomb tessellation, the pattern behind the origami "magic
ball", sized by two numbers, with the check passing. Part 4 of the first series drew a
crease pattern from a file; this one generates it.

**Still missing.** Passing the two rules is necessary, not sufficient: nothing here
proves a pattern folds flat. No fold simulation. The pattern can't be written out as a
FOLD file for other tools.

**Data.** Generated. The two rules are named for their authors. **Screenshots (2):** the
tree; an assertion's message when a unit is drawn wrong.

---

## B8. A Route on the Wall (personal data art)

**The chore.** A seller of personalised prints makes each order by hand: a GPS track from
the customer, a map service, a template in Illustrator, export, repeat.

**Files.** `main.pathogen`, `parts/poster.pathogen`, `data/route.geojson`,
`data/order.yaml`.

**The kit.** `poster.pathogen`: the product's look. A route fitted to a frame (the
flat-map scaling of part 4, in a function), a title block, the coordinates of the start
and finish set as type.

**The table.** `order.yaml`: the customer's title, date, colours and paper size.
`route.geojson`: the track.

**The finished piece.** A print of one route. Change the two data files and it is
another customer's print; the program doesn't change.

**Still missing.** This domain is the one the survey says is gated hardest. A program
can't fetch anything from the web, so there are no map tiles and no live data. GPX, the
format tracks come in, isn't read: it has to be converted to GeoJSON first. An order
queue needs a batch run. Numbers can't be formatted as coordinates with degrees and
minutes without doing it by hand.

**Data.** **A question for you, below:** the route has to be a real, public one.
**Screenshots (2):** the tree; the order file beside the print.

---

## Questions

1. **The eight titles and the order.** Working titles all. Change any.
2. **Cross-stitch thread colours (B3).** DMC and Anchor don't publish screen colours for
   their thread codes; the tables in circulation are made by hobbyists and differ. Three
   ways: **(a)** invent a palette ("our own six threads") and say that a designer would
   put their brand's codes in; **(b)** use real DMC codes with colours from one named
   community table, credited, saying they are approximate; **(c)** leave codes out and
   use colour names. I'd take **(a)**: it claims nothing we can't stand behind.
3. **Carton allowances (B6).** How much a crease is moved for the board's thickness is
   trade practice and varies by maker. The post can **(a)** use one simple rule (each
   panel grows by one caliper per fold it wraps) and say plainly that a converter's own
   rules differ, or **(b)** leave allowances out and draw the nominal box. I'd take
   **(a)**.
4. **A route for B8.** Options: **(a)** a route we trace ourselves over a public-domain
   map (a made-up run); **(b)** a published, openly licensed track of a famous route,
   credited; **(c)** generate one. I'd take **(b)** if a clearly licensed one is found,
   else **(a)**.
5. **Screenshots.** Two a post, the same two kinds each time (the workspace tree, and the
   table beside the piece), since the first series already toured the interface. Enough?
6. **B4 uses a font and an ornament.** Baumans again, and a drawing of our own, unless
   you have ones you'd rather show.
7. **Still missing, said plainly.** Each post ends on what isn't there. Is the tone
   right: stated once, without apology, with no promise of when?
