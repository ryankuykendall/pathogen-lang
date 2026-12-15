# 09: Series A synopses, v2: a subject for each post, and the three JSON formats

2026-12-12. After your answers to note 08: a fresh subject for each post, with
more appeal than the gear train; A2 one post; the titles stand; and "we have
three other data file types (.geojson, .topojson, and .fold) that don't seem to
have representation in this series".

Note 08 keeps v1 as it was.

## Your question: where are `.geojson`, `.topojson` and `.fold`?

Half there, and under the wrong names.

| File type | In the plan (note 01) | What's true |
|---|---|---|
| `.fold` | B3, origami: "a crease pattern as JSON (check whether a FOLD file reads once renamed `.json`)" | A `.fold` file is imported as it is. No rename |
| `.geojson` | B8, personal data art: "`route.json` (GeoJSON as plain JSON)" | A `.geojson` file is imported as it is |
| `.topojson` | nowhere | Imported as it is. Drawing one takes a reader of your own (docs/data-import.md "JSON") |
| any of the three | not in Series A | A3 covered JSON, YAML and CSV only |

I wrote the plan as if the three needed renaming. They don't: each is a data
file a workspace holds and a program imports by a name, and **New data file…**
offers all three.

**What changes:**

1. **A new post in Series A,** A4 below: *Files Other Tools Write: GeoJSON,
   TopoJSON and FOLD*. All three, each drawn. It is the post where the reader
   brings a file they didn't make.
2. **B3 (origami)** imports a `.fold` file by that name, and **B8 (personal data
   art)** a `.geojson` file. Each can point back to A4 for the format.

The series is then six posts now and one held: A1 modules, A2 the workspace, A3
tables and settings, A4 the three formats, A5 font files, A6 SVG import, and A7
(the CLI and VS Code) when the release is out.

The alternative is at the end, as question 1.

## The series

**Title:** *A Program Is a Set of Files*.

**Reader:** someone who has written a Pathogen program in one file. Each post
opens with a Prerequisites callout and has its own subject, so it can be read
alone; each sample is a project that **Open in Playground** opens whole.

| # | Post | Subject |
|---|---|---|
| A1 | Move a fn into a Module | a petal: one flower, then a wreath |
| A2 | One Workspace, Several Files | a deck of playing cards |
| A3 | The Table Says Where: JSON, YAML and CSV Files | a star chart |
| A4 | Files Other Tools Write: GeoJSON, TopoJSON and FOLD | a coastline, a world map, a paper crane |
| A5 | Bring Your Own Font File | a neon sign |
| A6 | Import an SVG and Take It Apart | a paper-cut bird, then a flock |

Subjects were picked to be recognised at a glance, to differ from each other and
from what the blog has drawn already (gears, a fretboard, a drill schedule,
jigsaws, stained glass), and so that each one needs the feature its post teaches.

---

## A1. Move a fn into a Module

**Subject:** a petal. **Docs:** `modules.md`. **Prerequisites:** fns and layers.

A flower is one petal drawn eight times around a centre. The next drawing, a
wreath for a card, wants the same petal, and gets a copy of it. From then on
there are two petals to fix. This post moves the fn into a file of its own and
has both drawings import it.

The ladder:

1. **One file.** The flower, with `petal` at the top.
2. **A module.** `parts/petals.pathogen` starts with `module;` and says
   `export fn petal`. The program imports it by name and draws the same flower.
3. **Your pen, not the module's.** An imported fn draws where the caller's pen
   is and the way it's heading, into the caller's layer. That is why one `petal`
   makes a whole flower: the program turns, and the petal follows. A contrast
   pair calls it from two layers.
4. **What you import is fixed.** The module exports a few named petal shapes
   (a narrow one, a round one); the program reads them and can't change them.
   Said early, with the message a reader sees when they try.
5. **Everything under one name.** `import * as petals` once the module holds
   more than a couple of things.
6. **A mistake in the other file.** The error panel names the module and its
   line, then the import that led there.

**The finished piece:** the wreath, a second program importing the same module.
Change the petal once and the flower and the wreath both change.

**Screenshots (2):** the module open beside the program; the error panel naming
the other file.

---

## A2. One Workspace, Several Files

**Subject:** a deck of playing cards. **Docs:** `workspace-files.md`,
`snapshots.md`, `publishing.md`. **Prerequisites:** A1.

A deck is a good stand-in for a project that has grown: the four suits live in a
module, each card is a program, and one of them, the ace of spades, is the
picture the workspace is known by. This post is the tour of the workspace that
holds them. It has the most screenshots of the series and the least code.

The ladder:

1. **The tree, the tabs and the preview.** The tree lists the files, the editor
   shows the one you opened, the preview shows one program. Edit the spade in
   `suits.pathogen` while the preview keeps drawing the ace.
2. **The main.** The program the workspace opens on and its thumbnail comes
   from. `pathogen.json`, written for you, lists the programs; the program chip
   beside the zoom controls shows another card.
3. **Adding and uploading.** A new program for the queen; a folder dragged in;
   what is refused and why.
4. **Renaming and moving.** Move `suits.pathogen` into `parts/`: every card's
   import is rewritten, and the message's **Undo** puts the names and the
   imports back together. Stated early: a path a program builds for itself
   isn't rewritten.
5. **On a phone.** The editor sits above the preview, and **Files** opens the
   tree as a panel over them. Nothing is dragged; **Move to…** moves a file.
6. **In and out.** Download the deck as a `.zip`; start a workspace from a
   project folder or a `.zip`, the page listing what comes in as a tree before
   anything is made.
7. **Snapshots and publishing** carry every file. What a public copy leaves out
   is named here and explained in A5.

**Limits, plainly:** 20 files and 50 MB a workspace, so not all 52 cards.

**Screenshots (about 8):** the three parts; the program chip's list; the + menu;
an upload's message; a move with its rewritten imports; the phone layout; the
New Workspace page's project card; a snapshot's file list.

---

## A3. The Table Says Where: JSON, YAML and CSV Files

**Subject:** a star chart. **Docs:** `data-import.md`.
**Prerequisites:** A1; A2 for where a file goes.

A star chart is a table before it is a picture: each star has a position and a
brightness, and somebody measured them. Typed into the program as numbers, they
are hard to check and harder to extend. This post keeps them in a file a
spreadsheet can open, and the program reads it by a name:
`import stars from "./data/stars.csv";`.

The ladder:

1. **One JSON file.** Seven stars of Orion as an array of objects, imported by a
   name and looped over. The contrast row: the same numbers as a literal.
2. **The same table as CSV.** Rows become objects, the header gives the keys,
   and each cell is read as a number, a string or a boolean. In the editor each
   cell is coloured as Pathogen reads it.
3. **When a cell is read wrong.** A catalogue number with a leading zero is a
   name, not a number. Declaring the columns, and hints with `with { }`.
4. **The editor knows the file.** Hover on the name says what the file holds;
   completion offers its keys; a key no row has is underlined.
5. **A second file joins the first.** `lines.json` lists which stars to join,
   by name, to draw the figure.
6. **YAML for settings.** The chart's colours and sizes, with comments. The
   traps, before the example: a colour needs quotes (`stroke: #f5d76e` reads as
   `null`, since `#` starts a comment), and a leading zero is dropped.
7. **A mistake in the file.** Named at its line and column, then the import
   that read it.

**The finished piece:** Orion and its neighbours, each star sized by its
brightness, from `stars.csv`, `lines.json` and `chart.yaml`. Add a row and a
star appears.

**Said early:** what you import is fixed; an import names a file in the
workspace, not a web address; and sky positions are angles, which the program
scales to the page itself.

**Screenshots (4):** the CSV file in the editor, its cells coloured; hover on
the imported name; **New data file…**; the error for a bad row.

**To settle at the sample:** the star positions come from a public-domain
catalogue, typed into our own small table.

---

## A4. Files Other Tools Write: GeoJSON, TopoJSON and FOLD

**Subject:** a coastline, a world map and a paper crane.
**Docs:** `data-import.md` "File types" and "JSON".
**Prerequisites:** A1 and A3.

A3's files were ones you'd write yourself. Many of the best data files are
written by other tools: a mapping tool saves a coastline, an atlas project
publishes the world, an origami program saves a crease pattern. Three of these
formats are JSON with their own extension, and Pathogen imports each by a name,
as it is.

**Stated first:** Pathogen reads the file and nothing more. The coordinates come
as the file has them, with no map projection and no knowledge of the format.
Each rung is a few lines that walk the format's own structure.

The ladder:

1. **GeoJSON: a coastline.** `import island from "./data/island.geojson";`.
   A feature has a geometry, a geometry has rings of longitude and latitude.
   Scale them to the ViewBox and flip y, since north is up and y runs down.
2. **Its properties are data too.** Each feature's name and kind, read with a
   dot, choose the layer it's drawn on.
3. **TopoJSON: the world in one small file.** Borders are stored once, as arcs
   shared between neighbours, each written as steps from the last point. The
   file reads fine; drawing it takes a reader. The post writes one as a module,
   about thirty lines, which is A1's lesson put to work.
4. **FOLD: a crease pattern.** Vertices, edges, and for each edge whether it is
   a mountain fold, a valley fold or the paper's edge. One loop, three line
   styles.
5. **The editor knows these too.** Hover and completion, as for any JSON file.

**The finished piece:** the crane's crease pattern as a printable sheet, with
the mountain and valley lines in the colours folders expect, and the world map
drawn by the module's reader beside it as a second program.

**Screenshots (2):** **New data file…** with the three extensions; hover on an
imported `.fold` file.

**To settle at the sample:** each file's source and licence (Natural Earth data
is public domain; the crane we can draw up ourselves), and that each fits a
sample's limit of 128 KB a file. A coarse world map does; a detailed one
doesn't, and the post says so.

---

## A5. Bring Your Own Font File

**Subject:** a neon sign. **Docs:** `fonts.md`, `workspace-files.md` "Font
files". **Prerequisites:** text layers or `PathBlock.fromGlyph`; A2.

A neon sign is lettering turned into tube: each letter's outline, followed by a
line of light a little way inside it. To draw one, the program needs the
letters as paths, and needs them to be the same letters in every tool. Naming a
font family doesn't promise that. For a family name the playground loads what
Google Fonts sends a browser, the font cut into slices with some characters left
out, while the CLI loads the complete file. The docs give the count for Raleway
Bold: 936 characters complete, 856 in the slices. A font file in the workspace
is read whole, everywhere.

**Gotchas, first:**

- **An SVG doesn't carry the font.** Text from a text layer asks for the font by
  name, and shows in another font wherever it isn't installed. A PNG, a PDF, or
  text drawn as paths keeps it.
- **A public page keeps font files with their owner.** **View source** lists a
  font by name and size; **Open as new workspace** leaves it out and says so,
  and the copy stops at its `@font` line until you add your own copy.

The ladder:

1. **By family name.** The sign's word as a text layer, as posts have set type
   so far.
2. **By file.** Upload a `.ttf`, write `@font "./fonts/Baumans-Regular.ttf";`,
   and name it by the file's name in the style. The two `@font` lines side by
   side.
3. **The font view.** Opening the file shows the name your styles use, the
   `@font` line to copy, the font's own name and weight, and how many
   characters it has.
4. **The Aa picker.** Choosing a workspace font beside a text layer writes the
   name and weight, and adds the `@font` line when none loads the font yet.
5. **Letters as paths.** `PathBlock.fromGlyph` for each letter, then an offset
   inward for the tube.
6. **Renaming the file** rewrites the `@font` lines and the `font-family` names.

**The finished piece:** the sign, its tubes glowing on a dark wall, the same in
the preview, a PNG and a PDF.

**Screenshots (4):** the font view; the Aa picker; an upload's message; View
source's font row on a public page.

---

## A6. Import an SVG and Take It Apart

**Subject:** a paper-cut bird, then a flock. **Docs:** `svg-import.md`.
**Prerequisites:** PathBlocks; A1 and A2.

Some shapes are easier to draw by hand than to describe: a bird, a leaf, a
signature. Until now a drawing made in another tool came into a program by
pasting its path data. This post imports the file and asks it for its parts.

The ladder:

1. **The file as a value.** `import bird from "./art/bird.svg";` and what the
   document says about itself: its size and its viewBox.
2. **Find a part.** `querySelector("#wing")`, with the editor offering the
   file's ids as you type.
3. **A shape becomes a PathBlock.** `toPathBlock()`, then everything a PathBlock
   does: place it, turn it, scale it, offset it. The contrast row: the pasted
   path data it replaces.
4. **Take it apart.** The body stays; the wing turns about its shoulder. One
   drawing, several poses.
5. **Paint.** A part's fill and stroke as a style, or as the file wrote them.
6. **What isn't read,** before the finished piece, from the docs' table: text
   and images have no outline (convert text to paths in the tool that made the
   file); gradients read as no paint; filters, masks, clip paths and markers
   aren't applied; scripts and links are dropped.
7. **A selector that matches nothing.** Underlined as you type, with the nearest
   id in the hover and a row in the Console; the program still draws.

**The finished piece:** a flock: one imported bird, thirty placements, each
with its wing at a different angle and its size falling away into the distance.

**Screenshots (3):** the SVG view; completion inside `querySelector("#…")`; the
underline and its hover.

**Closes the series** with a pointer to the domain posts.

---

## Questions

1. **The three JSON formats.**
   (a) Their own post, A4 above, recommended: each format is drawn, the TopoJSON
   reader is a real use of a module, and B3 and B8 can lean on it.
   (b) One closing rung in A3 that names the three and draws only the coastline,
   leaving TopoJSON and FOLD to the domain posts. Five posts, but TopoJSON is
   then drawn nowhere.
2. **The subjects.** Petal and wreath, a deck of cards, a star chart, the
   coastline, world map and crane, a neon sign, a bird and a flock. Change any.

## Your answers

2026-12-12: "give the three formats their own post, subjects are good". So 1 a,
and the six subjects stand. Series A is six posts now and one held.
