---
title: "A Box That Fits Its Plywood"
slug: a-box-that-fits-its-plywood
date: 2026-12-24
description: "A small box for a laser cutter, from a kit and a table: a module that draws finger joints from the sheet's thickness and moves every cut line out by half the kerf, and a CSV file of sheets with the thickness and kerf of each. Cut lines and etched lines leave in one file, on two layers named for what the laser does."
series: "A Kit and a Table"
seriesPart: 5
---

<!--
  Screenshots (project-docs/modules-articles/b5/shoot-box.ts takes all three,
  light and dark; take them again when the file tree, the editor's CSV view
  or the preview's inspector change, and when the fourth sample's drawing,
  the first lines of its main.pathogen, its materials.csv or the kit's two
  colours change, since they are in the pictures):
  - images/a-box-that-fits-its-plywood-files.png: the fourth sample as a
    workspace named "Desk box", main.pathogen open, the tree showing every
    file, the five panels in the preview.
  - …-materials.png: the same workspace with data/materials.csv open in the
    editor beside the drawing.
  - …-layers.png: the same workspace with the preview's inspector open,
    its Layers section showing the two layers, cut and etch.
  What the post says an exported SVG holds (the background rectangle and the
  branding line of an ordinary export, the size as plain numbers) and what
  the PDF dialog fills in were read from the real export dialog on
  2026-12-18: `shoot-box.ts --export` does it again. The file shown under
  "Two layers, named for what the laser does" is the Drawing only export of
  the same date, downloaded and read by
  project-docs/export-drawing-only/verify-drawing-only.ts: read it again when
  the export dialog or the SVG it writes changes.
  Nothing in this post was cut on a machine, and the post says so. What it
  says about the craft comes from pages opened and read on 2026-12-18, listed
  with what each says in project-docs/modules-articles/b5/sources.md; the post
  paraphrases and links them and quotes none. The four sheets in the table
  are example measurements, made up for the post. b5/check-box.ts works
  every piece out a second way (a rectangle with notches taken out, where the
  kit walks along each edge), stands the five pieces up as solids and checks
  that they fill the box's shell with nothing shared and nothing missing, for
  four sheets and six sizes of box, and writes the numbers this post states
  to b5/facts.json. Each compiler message quoted below was produced from the
  post's samples, changed as the post says: b5/quoted-messages.ts prints them
  again, and compiles each change the post tells a reader to make.
  b5/copy-kit.ts copies the kit and the table from samples/post68/04-box into
  02-sheets and 03-kerf.
-->

*Part 5 of A Kit and a Table — a box for a laser cutter, from a kit of
joints and a table of sheets.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. **A Box That Fits Its Plywood** (this post) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post uses a module
> ([Move a Function into a Module](/blog/move-a-function-into-a-module))
> and a CSV file ([The Table Says Where](/blog/the-table-says-where)),
> and assumes you have met both. It builds shapes as path blocks, which
> are pieces of a drawing held in a variable;
> [Path Blocks](/docs#path-blocks-path-blocks) is the reference, and the
> post explains each tool it takes from there.
> The references for the two kinds of file are
> [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of drawing
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit. This one is for
someone with a laser cutter, or the use of one, who wants a box that
isn't quite the box a generator offers. The piece it ends with is a
small open box for a desk: five panels on one sheet, drawn for cutting.

## The chore

A laser cutter cuts flat shapes out of a sheet. A box is five or six of
them, and their edges lock together with **finger joints**: a row of
square fingers along one panel's edge, and along its neighbour's a row
of notches for them to sit in. (Woodworkers call the same thing a
[box joint](https://en.wikipedia.org/wiki/Box_joint).)

Every finger is as long as the sheet is thick, so the whole drawing
depends on one measurement. Draw a box for a sheet 3 thick and cut it
from a sheet 3.2 thick, and every notch is 0.2 too shallow for the
panel that sits in it: no finger comes out flush.

Box generators do this arithmetic for you.
[Boxes.py](https://florianfesti.github.io/boxes/html/usermanual.html), a
free one, asks for the thickness and for an allowance for the beam, and
draws the joints to match. What a generator can't know is the one thing
your box needs that its form has no field for. Add a slot for a cable
and you are editing its output in a drawing program, and a change of
sheet means generating the box and drawing the slot again.

Here the joints are a function of the sheet, and the sheet is a row of a
table. The slot is a few lines of the program.

## The project's files

This is where the post ends up: one workspace, and in it a module, a CSV
file and a program.

![The playground with a workspace named "Desk box". The file tree lists a data folder with materials.csv, a parts folder with joints.pathogen, then main.pathogen, and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows five panels drawn as blue outlines with square fingers and notches along their edges: two long walls in a row, one with red rays fanned across it and the other with a round-footed slot in its top edge, and under them two short walls and a larger base](images/a-box-that-fits-its-plywood-files.png "The whole project: a kit of joints, a table of sheets, and the program that draws the box.")

- **`parts/joints.pathogen` is the kit:** an edge with fingers along it,
  a panel made of four edges, the five panels of an open box, and the
  line a laser follows to cut one out.
- **`data/materials.csv` is the table:** a row for each sheet you cut
  from, with its thickness and how much the beam burns away.
- **`main.pathogen` is the program.** It picks a sheet, says how big the
  box is, adds a slot and some decoration, and lays the panels out.
- **`pathogen.json` lists the workspace's programs,** here one. It has
  a lock because the workspace keeps it up to date.

The sections below build these one at a time, starting with one joint
and no kit at all.

## What to know first

- **Nothing here was cut on a machine.** The arithmetic is checked: the
  five panels, at the size the program means them to be, fill the box
  with no finger missing its notch and no corner claimed twice. Whether
  a joint of that size is tight or loose in your plywood is a question
  for a test cut, and "Still missing" comes back to it.
- **One unit is a millimetre,** by agreement. The program says the box
  is 120 wide and means 120 mm. Nothing in a drawing makes that so:
  "Still missing" says what happens to the size when the file leaves.
- **Measure the sheet.** Plywood sold as 3 mm is commonly a little
  over: one cutting service
  [puts it at 3.2 to 3.3](https://laserflair.co.uk/plywood-pitfalls/).
  Boxes.py's manual says the same of materials in general, and to
  measure each sheet. The table in this post is where that
  measurement goes.
- **Glue or hardware holds a box together.** Finger joints alone
  [don't fully hold the panels](https://courses.ideate.cmu.edu/16-223/f2017/text/flatpack/boxes.html).

## A joint is a function of the thickness

Take one edge of one panel. It is cut into an odd number of equal
parts, and the parts alternate: a finger, a notch, a finger. The edge
it meets is the same row started the other way round, so every finger
faces a notch.

<mini-workspace src="samples/post68/01-fingers.pathogen" caption="The same two functions, two sheets: a joint pulled apart, for a sheet 3 thick and one 6 thick. Slide each pair together and the fingers fill the notches, with nothing over." code-open></mini-workspace>

Two functions do it. The first decides how many parts an edge has:

```pathogen
fn count(length, thickness) {
  let fit = round(length / (thickness * 3));
  if (fit % 2 == 0) {
    fit = fit + 1;
  }
  return max(3, fit);
}
```

This kit aims for parts about three times as long as the sheet is
thick. That is a choice, and others make another: Boxes.py's fingers
are twice the thickness unless you change them. So
`length / (thickness * 3)` is how many would fit, and `round` makes it
a whole number. The `if` makes it odd: `%` gives the remainder of a
division, and an even number has none when divided by 2. An odd number
of parts means the edge ends as it starts, with a finger at both ends
or a notch at both. `max(3, …)` keeps every edge a joint: one part
alone would be a plain edge.

For the edge 120 long in the sample, a sheet 3 thick gives 13 parts and
a sheet 6 thick gives 7.

The second function draws the edge:

```pathogen
fn edge(length, depth) {
  let parts = count(length, abs(depth));
  let step = length / parts;
  return @{
    for (index in 0..<parts) {
      h step
      if (index < parts - 1) {
        v calc(index % 2 == 0 ? depth : -depth)
      }
    }
  };
}
```

`@{ … }` is a path block: a piece of drawing that is kept in a variable
and placed later. Inside it are two path commands. `h step` draws a
line `step` to the right, and `v` draws one straight down, or up when
its number is negative. The loop runs once for each part: `0..<parts`
counts from 0 up to, and not including, `parts`. So it draws a part,
then steps down by `depth` to the floor of a notch; draws the next
part, then steps back up; and so on, stopping after the last part.

`index % 2 == 0 ? depth : -depth` picks the direction: down after the
first, third and fifth parts, and up after the others. `? :` chooses
between two values, and `calc(…)` lets an expression stand where a path
command wants a number.

The mate needs no function of its own. Give `edge` the thickness with
a minus sign and every step is reversed: the edge starts at the floor
of a notch and steps up to its first finger. `abs(depth)` hands
`count` the thickness without the sign, so both edges are cut into the
same number of parts.

```pathogen
  let fingers = edge(length, thickness).rotate(180deg);
  let mate = edge(length, -thickness);
```

The upper board's joint runs along its bottom, so its edge is turned
half way round with `rotate`: the same steps, drawn right to left, with
the board above them. Change `thin` from 3 to 4 near the end of the
sample and that pair is counted and drawn again, with 11 parts.

## A panel is four edges

A wall of a box has a joint on three of its sides, and the fourth is
its plain top. The kit builds any such panel from one function, which
takes the panel's size, the sheet's thickness, and what kind of edge
each side is.

<mini-workspace src="samples/post68/02-sheets/main.pathogen" caption="One wall, 120 by 45, drawn for two rows of the table. In the thinner sheet it has 13 parts along its foot and 5 up each side; in the thicker, 7 and 3, each finger nearly twice as long." code-open></mini-workspace>

The sample above has three files: the program, the kit and the table.
Click the file's name above the code to list them.

### Three kinds of edge

The program's first line imports the kit, and gives it a name to call
it by:

```pathogen
import * as kit from "./parts/joints.pathogen";
```

Everything the kit exports is then written `kit.` and its name. The
program describes the wall with two small objects:

```pathogen
let wall = {
  width: 120,
  height: 45,
};
let sides = {
  top: 'plain',
  right: 'finger',
  bottom: 'notch',
  left: 'finger',
};
```

A `'finger'` edge starts and ends with a finger, a `'notch'` edge is
its mate, and a `'plain'` edge is straight. Then one call makes the
shape:

```pathogen
  let shape = kit.panel(wall, sheet.thickness, sides);
```

`sheet` is a row of the table, which "The table" below explains: its
`thickness` is 3.2 for one wall here and 6.1 for the other. `shape` is
the wall at its **true size**, the piece you want before any allowance
for the beam, as a path block. Nothing is drawn until the program
places it, with `shape.drawTo(corner.x, corner.y)`.

### What happens at a corner

Inside the kit, `panel` makes four edges with the function from the
first sample, turns three of them to face the right way, and joins them
end to end:

```pathogen
// parts/joints.pathogen
module;

export fn panel(size, thickness, sides) {
  let depth = {
    plain: 0,
    finger: thickness,
    notch: -thickness,
  };
  let inset = {
    plain: 0,
    finger: 0,
    notch: thickness,
  };
  let top = inset[sides.top];
  let right = inset[sides.right];
  let bottom = inset[sides.bottom];
  let left = inset[sides.left];
  let wide = size.width;
  let tall = size.height;
  let across = edge(wide, depth[sides.top], left, right);
  let down = edge(tall, depth[sides.right], top, bottom);
  let back = edge(wide, depth[sides.bottom], right, left);
  let up = edge(tall, depth[sides.left], bottom, top);
  let start = @{
    m left top
  };
  let close = @{
    z
  };
  let upper = start << across << down.rotate(90deg);
  let lower = back.rotate(180deg) << up.rotate(270deg);
  return upper << lower << close;
}
```

`depth` turns a side's name into the number `edge` wants: the
thickness, the thickness with a minus sign, or 0 for a straight edge.
`depth[sides.top]` looks a value up by a name held in a variable.

`<<` between two path blocks
[joins them end to end](/docs#path-blocks-concatenation): the second
starts where the first stopped. The four edges make one outline, and
`z` closes it.

The kit's `edge` takes two more numbers than the first sample's did,
and they are there for the corners. Look at the wall's two bottom
corners in the drawing above. Its foot is a `'notch'` edge, which
begins and ends at the floor of a notch, one thickness inside the
wall's rectangle. So the side that runs down into that corner has to
stop one thickness short of it. If it ran the whole 45, it would draw
the corner of the rectangle, and the notch that belongs there would be
filled in.

`inset` says how far each kind of side is set in at its ends: a
thickness for a `'notch'` edge and nothing for the other two. `top`,
`right`, `bottom` and `left` hold that number for each side of this
panel. Each edge is then told how far to stop short of its two
corners, in the order it is drawn. The top edge runs from the left
side to the right, so it gets `left, right`. The bottom edge is drawn
from right to left, so it gets `right, left`, and the left side is
drawn upward, so it gets `bottom, top`. `m left top` moves the pen to
where the outline starts, which is not the rectangle's corner when a
side there is set in.

A short wall of the finished box shows the sum. It is 80 wide with a
`'notch'` edge on both sides, so its plain top stops 3.2 short of each
corner and runs 80 − 3.2 − 3.2 = 73.6.

Here is the kit's `edge`:

```pathogen
// parts/joints.pathogen
module;

export fn edge(length, depth, before, after) {
  let parts = depth == 0 ? 1 : count(length, abs(depth));
  let step = length / parts;
  assert(step > abs(depth), `an edge ${length} long is too short for a joint in a sheet ${abs(depth)} thick`);
  return @{
    for (index in 0..<parts) {
      let run = step;
      if (index == 0) {
        run = run - before;
      }
      if (index == parts - 1) {
        run = run - after;
      }
      h run
      if (index < parts - 1) {
        v calc(index % 2 == 0 ? depth : -depth)
      }
    }
  };
}
```

It is the first sample's loop with the first and last parts shortened
by `before` and `after`. A straight edge is one part and no steps.

The [`assert`](/docs#debug-assert) is the kit refusing a joint it can't
draw. A part has to be longer than the sheet is thick, or a part
shortened at a corner would have no length left. Make the finished box
15 tall and cut it from `mdf-6`, the thickest sheet in the table, and
the program stops and says why:

```text
Error: parts/joints.pathogen line 68, col 3: assertion failed: an edge 15 long is too short for a joint in a sheet 6.1 thick
  called from main.pathogen line 22
```

## The table

`data/materials.csv` has a row for each sheet:

```text
name,thickness,kerf
birch-3,3.2,0.15
poplar-3,3,0.18
mdf-6,6.1,0.2
acrylic-3,2.9,0.2
```

The four rows are example measurements, made up for this post. Yours
come from a caliper and a test cut. `thickness` is what the sheet
measures, which is often not what its label says. `kerf` is the next
section's subject.

The program imports the table and says what each column holds, as
[part 2](/blog/a-weaving-draft-is-three-lists) recommended for any file
somebody else edits:

```pathogen
import materials from "./data/materials.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "thickness", type: Number },
    { key: "kerf", type: Number }
  ]
};
```

With the columns declared, a thickness typed with its unit is caught at
the cell:

```text
Error: data/materials.csv line 2, col 9: 3.2mm in thickness isn't a number. Fix the cell, or empty it.
  imported from main.pathogen line 5
```

A program asks for a row by its name:

```pathogen
let sheet = kit.sheetNamed(materials, 'birch-3');
```

`sheet.thickness` is then 3.2 and `sheet.kerf` is 0.15. Ask for a name
the table doesn't have and the kit lists the ones it does:

```text
Error: parts/joints.pathogen line 44, col 3: assertion failed: the table has no sheet named birch-4: it has [birch-3, poplar-3, mdf-6, acrylic-3]
  called from main.pathogen line 14
```

![The same workspace with data/materials.csv open in a second tab of the editor: a header line, "name,thickness,kerf", and four rows, from "birch-3,3.2,0.15" to "acrylic-3,2.9,0.2". The preview beside it shows the five panels of the box](images/a-box-that-fits-its-plywood-materials.png "The table of sheets, beside the box drawn from its first row.")

## The kerf

A laser doesn't cut a line with no width. The beam burns away a narrow
strip of the sheet, and the strip's width is the **kerf**. It is
[centred on the line](https://help.ponoko.com/en/articles/4442594-how-much-material-does-the-laser-burn-away)
the beam follows, so half of it comes off the piece you wanted and half
off the scrap. The cutting service at that link gives about 0.2 mm as
where its own kerf starts, and says it varies with the material.

Cut a 12 mm piece along a line drawn at 12 mm, with a kerf of 0.15,
and the piece comes out 11.85. For a nameplate that doesn't matter. For
a finger that has to fill a notch, both are wrong in the direction
that makes the joint loose: the finger is thin and the notch is wide.

The answer is to move the line. If the beam runs half a kerf outside
the piece, the half it burns on the inside stops at the piece's edge.

<mini-workspace src="samples/post68/03-kerf/main.pathogen" caption="A piece 12 wide with a notch 4 wide, drawn 20 times its size. The blue line is where the beam runs, and the brown band is what it burns: 0.15 wide, with its inner edge on the edge of the piece." code-open></mini-workspace>

The line runs outside the piece everywhere, and that includes inside
the notch, where "outside the piece" is toward the middle of the gap.
So the piece's outline is cut 12.15 wide and its notch 3.85 wide, and
what is left when the band has burnt away is 12 and 4.

The kit does this with one tool,
[`offset`](/docs#path-blocks-offsetdistance-options-pathblock-projectedpath),
which gives back a path that runs a set distance outside a shape:

```pathogen
// parts/joints.pathogen
module;

export fn cut(shape, at, kerf) {
  let path = shape.offset(kerf / 2);
  path.drawTo(at.x + path.anchor.x, at.y + path.anchor.y);
}
```

`shape.offset(kerf / 2)` is the cut line. The second line places it.
`offset` hands back a path moved so that its first point is at (0, 0),
and `anchor` is where that point was, measured from the shape's
corner. Adding it to `at` draws the line around the shape.

This is why the kit's panels are made at their true size. `panel`
knows nothing about kerf. The shape is the piece you want, and the
kerf is applied once, at the moment a shape becomes a cut line.

Two things to know about the number itself:

- **Measure it with a test cut.** Cut a rectangle with no allowance for
  kerf (from a row whose `kerf` is 0), measure how much smaller it came
  out than you drew it, and that difference is the kerf. This is the
  test Boxes.py's manual describes.
- **Boxes.py wants half of it.** It calls its setting `burn`, and
  defines it as about half the width of the cut: the distance the line
  is moved, where this post's `kerf` is the width of the strip. The
  same sheet is 0.15 here and 0.075 there. Check which one a number
  means before copying it between tools.

## The finished box

<mini-workspace src="samples/post68/04-box/main.pathogen" caption="The box, 120 by 80 by 50, for the sheet named birch-3. Top row: the front, with rays to mark on it, and the back, with its cable slot. Bottom row: the two sides and the base. Blue lines are cut through; red lines are marked on the surface." code-open></mini-workspace>

### Five panels from a box and a sheet

The program says how big the box is, outside to outside, and asks the
kit for its panels:

```pathogen
let box = {
  width: 120,
  depth: 80,
  height: 50,
};
let parts = kit.openBox(box, sheet.thickness);
```

`parts` holds five shapes: `parts.front`, `parts.back`, `parts.left`,
`parts.right` and `parts.base`. `kit.openBox` is five calls to `panel`,
and what it adds is the decision of which side of which panel is which
kind of edge:

```pathogen
// parts/joints.pathogen
module;

export fn openBox(box, thickness) {
  let long = {
    width: box.width,
    height: box.height,
  };
  let short = {
    width: box.depth,
    height: box.height,
  };
  let flat = {
    width: box.width,
    height: box.depth,
  };
  let longSides = {
    top: 'plain',
    right: 'finger',
    bottom: 'notch',
    left: 'finger',
  };
  let shortSides = {
    top: 'plain',
    right: 'notch',
    bottom: 'notch',
    left: 'notch',
  };
  let flatSides = {
    top: 'finger',
    right: 'finger',
    bottom: 'finger',
    left: 'finger',
  };
  return {
    front: panel(long, thickness, longSides),
    back: panel(long, thickness, longSides),
    left: panel(short, thickness, shortSides),
    right: panel(short, thickness, shortSides),
    base: panel(flat, thickness, flatSides),
  };
}
```

The rule is in the three objects in the middle. The base has fingers
on all four edges, so it reaches every corner of the box's floor. Each
wall stands on it with a `'notch'` edge. Where two walls meet, the long
wall has the fingers and the short wall the notches.

Every pair of edges that meet is the same length and is cut from the
same sheet, so `count` gives both the same number of parts, and the two
fit. With `birch-3` the box has 13 parts along its width, 9 along its
depth and 5 up its height. A part along the width is 9.23 long. Its
finger is cut 9.38 wide and its notch 9.08, and both are 9.23 once the
beam has passed. Inside, the box is 113.6 by 73.6 by 46.8.

### A slot the kit doesn't know about

The back panel needs a slot for a cable: 10 wide, 18 deep, with a
round foot. The kit has no function for that, and doesn't need one.
The program draws the slot's shape and takes it away from the panel:

```pathogen
let slot = {
  width: 10,
  depth: 18,
  over: 5,
};
let radius = slot.width / 2;
let cable = @{
  m calc(box.width / 2 - radius) calc(-slot.over)
  v calc(slot.over + slot.depth - radius)
  a radius radius 0 0 0 slot.width 0
  v calc(radius - slot.depth - slot.over)
  z
};
let back = parts.back.difference(cable);
```

`cable` is a path block in the panel's own coordinates, where (0, 0) is
the panel's top left corner. `m` moves to the slot's left side, `v`
runs down it, `a` draws the half circle of the foot, and `v` comes back
up. [`difference`](/docs#path-blocks-differenceother-pathblock) gives
back the first shape with the second removed.

The slot's shape starts 5 above the panel's top edge, and that is
deliberate. `difference` with a shape that starts exactly on the edge
leaves a line across the slot's mouth, which a laser would cut. That is
a fault in the compiler. A cutout that crosses the edge it opens comes
out right.

`back` is a shape at its true size, like the kit's own, so it goes to
`kit.cut` like the others. The offset moves the line out from the wood
all the way round, and inside the slot that is inward: the slot drawn
10 wide is cut 9.85 wide and, with the right kerf, comes out 10.

### Two layers, named for what the laser does

A laser does two jobs on this box. It cuts the panels out, and it
marks rays on the front panel's surface without going through. Both
kinds of line are in one drawing, on two layers, and each layer is
named for its job:

```pathogen
let cut = PathLayer('cut') << kit.cutStyle;
let etch = PathLayer('etch') << kit.etchStyle;
```

`PathLayer('cut')` makes a layer with that name, and `<<` after a layer
gives it a style: here the look the kit keeps for a cut line. What is
drawn inside a layer's `apply { … }` block goes into that layer:

```pathogen
cut.apply {
  kit.cut(parts.front, spots.front, sheet.kerf);
  kit.cut(back, spots.back, sheet.kerf);
  kit.cut(parts.left, spots.left, sheet.kerf);
  kit.cut(parts.right, spots.right, sheet.kerf);
  kit.cut(parts.base, spots.base, sheet.kerf);
}
```

In the SVG file the playground exports, each layer is one `path`
element that carries its name and its colour. An ordinary export adds
two things of its own around them: a rectangle the size of the page, in
the canvas's background colour, and a small line of text in the bottom
right corner that reads "Created in pathogen.studio". A laser's
software would take the first for a shape and the second for
lettering. So in the Export dialog, with SVG chosen, open "Advanced
Export Settings" and turn on **Drawing only**
([Drawing only](/docs#exporting-drawing-only)). The file is
then the two layers and nothing else. This is all of it, with the path
data cut short and its numbers shortened:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="328" height="170" viewBox="0 0 328 170">
  <path data-layer-name="cut" id="cut" d="M 16 16 …" fill="none" stroke="#228be6" stroke-width="0.5" />
  <path data-layer-name="etch" id="etch" d="M 68.04 57.16 …" fill="none" stroke="#e03131" stroke-width="0.5" />
</svg>
```

The names are for whoever opens the file: they say which lines get
which treatment. The preview's inspector, opened with the button at
the preview's top right corner, lists the same two:

![The same workspace with the inspector open in a column to the right of the preview. Under the heading "Layers", with the count 2, are two rows: "cut" with a blue dot and "etch" with a red dot, each with the tag "path" and an eye. Under "Palette" the same two names have their stroke colours, #228be6 and #e03131](images/a-box-that-fits-its-plywood-layers.png "The drawing's two layers, as the preview's inspector lists them.")

[Part 4](/blog/one-guest-list-every-place-card) sent its printing and
its cut lines out as two files, from two programs, because a printer
and a cutter each want their own. Here one machine does both jobs, so
there is one program and one file.

The two layers also have two colours, and those are for the machine's
software, which goes by colour.
[LightBurn](https://docs.lightburnsoftware.com/latest/GetStarted/ColorsAndLayers/)'s
documentation speaks only of colours: each colour in a drawing is a
layer there, with its own settings. A cutting service,
[Ponoko](https://help.ponoko.com/en/articles/2688732-how-should-i-specify-laser-actions),
asks for a blue line where it should cut and a red line where it should
engrave one. The kit's two colours follow that, as a blue and a red
that show on a screen, and both are set in one place:

```pathogen
// parts/joints.pathogen
module;

export const cutStyle = #{
  fill: none;
  stroke: #228be6;
  stroke-width: 0.5;
};
export const etchStyle = #{
  fill: none;
  stroke: #e03131;
  stroke-width: 0.5;
};
```

Change the two `stroke` colours there to the exact ones your software
or your cutting service asks for. The line's width is there too, half
a unit so that it shows on a screen.

A colour is not yet a treatment. In LightBurn, cutting through and
marking the surface are
[the same kind of line](https://docs.lightburnsoftware.com/latest/Reference/CutSettingsEditor/LineMode/)
at different power and speed, and
[Glowforge](https://support.glowforge.com/hc/en-us/articles/360033633394-make-a-gift-tag-from-scratch-using-inkscape)
takes every line as a cut when a file is uploaded, each colour as a
step with settings of its own. So check what the red layer is set to
do before anything runs.

The rays are the program's own. `rays` is a function in
`main.pathogen`: fifteen lines fanned from the middle of the front
panel's foot, kept 8 inside the panel's sides and top. It draws into
the `etch` layer and takes no kerf: a line marked on the surface
removes nothing that has to fit anything.

### Laid out by hand

The last thing the program decides is where each panel goes on the
sheet:

```pathogen
let gap = 8;
let border = 16;
let lower = border + box.height + gap;
let spots = {
  front: Point(border, border),
  back: Point(border + box.width + gap, border),
  left: Point(border, lower),
  right: Point(border + box.depth + gap, lower),
  base: Point(border + (box.depth + gap) * 2, lower),
};
```

Two rows, with 8 between panels and 16 around the edge. Each place is
worked out from the box's size, and so is the page, which is as wide
as the wider row and for this box comes to 328 by 170. A bigger box
moves its panels apart and grows the page. The arrangement itself is
written by hand: two rows, in this order, because its author chose
them.

## Another box from a changed line

- **Another sheet** is one word. Change `'birch-3'` to `'mdf-6'` and
  every finger is 6.1 long, the counts drop to 7, 5 and 3, and every
  cut line moves out by 0.1 where it was 0.075.
- **A sheet of your own** is a row in the table: a name, what your
  caliper reads, and what your test cut says. Then that name in the
  program.
- **Another size** is `box`. Make it 200 by 140 by 90 and the joints
  are counted again and the page grows.
- **Another slot** is `slot`. Make it 16 wide and its foot is a wider
  half circle.
- **Software that allows for kerf itself.** LightBurn, for one,
  [has a setting for it](https://docs.lightburnsoftware.com/latest/Reference/CutSettingsEditor/LineMode/),
  applied to closed shapes. Allow for the kerf in one place, not two.
  To leave it to the software, set the row's `kerf` to 0 and the lines
  are drawn at the pieces' true size.

## Still missing

A millimetre is an agreement, and the file doesn't carry it. The SVG
export gives the drawing's size as plain numbers, 328 by 170, with no
unit. Check the size wherever the file is opened: the base's outline
should measure 120.15 by 80.15, which is 120 by 80 and a kerf. The PDF
export can set a real size: with "Match artwork", a width of 32.8
centimetres makes the height 17, and one unit is then one millimetre
([Page sizing](/docs#exporting-page-sizing)). But a PDF has no Drawing
only, so it carries the background and the line of text: it is for
checking the size on paper, not for the laser. A program can't say that
a panel is 120 mm wide.

The drawing leaves as SVG or PDF. There is no DXF, which MakerCase, a
box generator, also writes.

The panels are laid out by hand. Nothing packs them onto a sheet to
waste less of it, and nothing checks that they fit the sheet you have.

A fit can't be tried here. The joints are drawn to the same size: a
finger 9.23 wide for a notch 9.23 wide. Whether that is tight or loose
in your sheet takes a cut to learn, and Boxes.py has a setting for the
play in a joint that this kit doesn't. Without one, the `kerf` column
is the adjustment: a larger number moves every line further out and
makes every joint tighter. Cut a small box first: 40 by 40 by 30 has
every joint this one has.

One kind of joint, and one kind of box. No lid, no hinge and no
dividers.

Next in the series:
[A Carton from Three Numbers](/blog/a-carton-from-three-numbers), a
shipping carton folded from one piece of board.

[Modules](/docs#modules-modules) has every rule for a kit, and
[Data Imports](/docs#data-import-data-imports) every rule for a table.
