---
title: "A Carton from Three Numbers"
slug: a-carton-from-three-numbers
date: 2026-12-25
description: "The flat blank for a shipping carton, from a kit and a table: a module that works the regular slotted case out from the length, width and height of its inside, and a YAML file of boards with the thickness of each and the room a fold in it takes. Cut lines and crease lines are two named layers, a second program draws a second carton from the same kit, and a third draws a corner of the box in section, to check the rule by eye."
series: "A Kit and a Table"
seriesPart: 6
---

<!--
  Screenshots (project-docs/modules-articles/b6/shoot-carton.ts takes them,
  light and dark; take them again when the file tree, the editor's YAML
  colours or the program chip change, and when the fourth sample's drawings,
  its board.yaml, the first lines of main.pathogen or large.pathogen, or
  the list of its programs change, since they are in the pictures):
  - images/a-carton-from-three-numbers-files.png: the fourth sample as a
    workspace named "Cartons", main.pathogen open, the tree showing every
    file, the blank in the preview.
  - …-board.png: the same workspace with data/board.yaml open in the editor
    beside the drawing.
  - …-programs.png: the same workspace with large.pathogen open in the
    editor and the program list open from the chip beside the preview's
    zoom controls, large chosen.
  Nothing in this post was cut, creased or folded, and the post says so. What
  it says about the craft comes from pages opened and read on 2026-12-19,
  listed with what each says in project-docs/modules-articles/b6/sources.md;
  the post paraphrases and links them and quotes none. The table's three
  boards are examples: their calipers are one encyclopedia table's, and the
  C flute row's two allowances are one published table's.
  b6/check-carton.ts works every blank out a second way (rectangles for the
  body, the flaps and the glue flap, where the kit walks round the outline),
  folds the box up by arithmetic, and writes the numbers this post states to
  b6/facts.json. Each compiler message quoted below was produced from the
  post's samples, changed as the post says: b6/quoted-messages.ts prints them
  again, and compiles each change the post tells a reader to make.
  b6/verify-post.ts reads the page as a reader meets it, on the dev stack:
  every listing against the samples, every number against facts.json, the
  embeds, the screenshots, the links, and Open in Playground through to the
  exported file.
-->

*Part 6 of A Kit and a Table — the flat blank for a shipping carton, from
a kit that knows one box style and a table of boards.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. **A Carton from Three Numbers** (this post) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post uses a module
> ([Move a Function into a Module](/blog/move-a-function-into-a-module))
> and a YAML file ([The Table Says Where](/blog/the-table-says-where)),
> and assumes you have met both. Its finished project has three programs
> in one workspace, as
> [One Workspace, Several Files](/blog/one-workspace-several-files)
> explains. The references are [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of drawing
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit. This one is for
someone who ships things in corrugated boxes and wants a box made to the
size of the thing. The piece it ends with is a **blank**: a carton drawn
flat, as the one piece of board it is cut and creased from.

## The chore

The commonest shipping box has a name. American makers call it the
[regular slotted container](https://en.wikipedia.org/wiki/Corrugated_box_design),
or RSC, and in the
[code that FEFCO, the European makers' federation, keeps](https://www.fefco.org/technical-information/fefco-code)
for box styles it is
[number 0201](https://www.fibrebox.org/what-is-corrugated/). It is one
piece of board: four side panels in a row, a flap above and below
each, and a narrow flap at one end that is glued, stitched or taped to
the other end to make a tube.

You usually order one by three numbers: the length, the width and the
height of its inside. The blank is more than those three numbers laid out,
because board has a thickness. Every fold takes some of it, so each
panel is drawn a little longer than the room it gives.

Generators do this arithmetic for you.
[GoVisually's](https://govisually.com/free-tools/dieline/rsc-box-dieline),
a free one, asks for the three sizes, the board's thickness and the
width of the glue flap, and draws the blank. Its own page also says
where a generator stops: the allowances depend on the board and on the
machines that make the box, and the box plant has to apply its own.

So the numbers that matter most are the box plant's own allowances.
Here they sit in a table you can read and change, the box style
is a function you can read and change, and the three numbers are three
lines of a program.

## The project's files

This is where the post ends up: one workspace, and in it a module, a
YAML file and three programs.

![The playground with a workspace named "Cartons". The file tree lists a data folder with board.yaml, a parts folder with carton.pathogen, then large.pathogen, main.pathogen, section.pathogen and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows a carton's blank as a pale brown shape outlined in blue: four panels in a row with a flap above and below each, narrow slots between the flaps, and a small slanted flap at the left end. Red lines cross it where it folds, and each part has its name written on it](images/a-carton-from-three-numbers-files.png "The whole project: a kit for one box style, a table of boards, two programs that each draw a carton, and one that checks the rule by eye.")

- **`parts/carton.pathogen` is the kit:** the blank's measurements, the
  line to cut along, the lines to crease along, and a name for each
  part.
- **`data/board.yaml` is the table:** a row for each board, with its
  thickness and, if you have them, the allowances your box maker uses.
- **`main.pathogen` and `large.pathogen` are the cartons.** Each says
  how big one carton's inside is and which board it is cut from.
- **`section.pathogen` is a check you can look at:** a corner of the
  closed box drawn in section, for one board of the table.
- **`pathogen.json` lists the workspace's programs.** It has a lock
  because the workspace keeps it up to date.

The sections below build these one at a time, starting with no kit at
all.

## What to know first

- **Nothing here was cut, creased or folded.** The arithmetic is
  checked: for three boards and six sizes of box, the blank the kit
  draws is the blank worked out a second way. Folded up by arithmetic,
  the two boards on the kit's rule give the room that was asked for,
  and C flute, with its larger allowances, a little more. Whether a
  real box from it closes squarely is a question for a sample, and
  "Still missing" comes back to it.
- **One unit is a millimetre,** by agreement. Nothing in a drawing makes
  that so. Two suppliers in the United Kingdom,
  [a box maker](https://www.whskinner.co.uk/guide-to-fefco-box-styles/)
  and [a box seller](https://www.kitepackaging.co.uk/mcp/box-style-guide/),
  state a box's size in millimetres, inside, as length by width by
  height.
- **The length is the longer side of the opening,** as the second of
  those puts it, and the width the shorter. The height is the distance
  between the two sets of flaps.
- **Measure the board, or ask.** Board is named by its **flute**, the
  wave of paper in its middle. One table gives
  [B flute as 3.2 thick, C flute as 4.0 and E flute as 1.6](https://en.wikipedia.org/wiki/Corrugated_fiberboard),
  and says makers' figures vary slightly. A German maker
  [gives ranges](https://thimm.com/en/knowledge/corrugated-cardboard):
  2.2 to 3.0 for the wave of B flute alone. This post calls the
  thickness the **caliper**.

## A carton is a strip of four panels

Stand a carton on a table and look at its four sides. Unfold them and
they are four rectangles in a row: a long one, a short one, a long one
and a short one, each as tall as the box. One more piece, the **glue
flap**, joins the last to the first.

<mini-workspace src="samples/post69/01-body.pathogen" caption="A carton's body laid flat, for a box 300 long, 200 wide and 150 high: four panels, with a glue flap at the left end. Blue is where the board is cut and red is where it is creased." code-open></mini-workspace>

The program starts from the three numbers and puts the panels in the
order they wrap round the box:

```pathogen
let inside = {
  long: 300,
  wide: 200,
  high: 150,
};
let joint = 35;

// The panels in the order they wrap round the box: a long
// one, a short one, and the same again.
let panels = [
  inside.long,
  inside.wide,
  inside.long,
  inside.wide,
];
```

`joint` is the glue flap's width. The trade calls the seam it makes the
manufacturer's joint, and a freight rule in the United States, as
[one packaging seller reports it](https://ipack.com/blog/corrugated-manufacturers-joint),
asks for at least 1¼ inches of overlap, which is about 32 mm.

A blank has two kinds of line, and the drawing keeps them on two
[layers](/docs#layers-layers) named for what happens along each. The
blade follows `cut`, all the way round the outside. A blunt rule or a
wheel presses along `crease`, and the board folds there:

```pathogen
crease.apply {
  let left = border + joint;
  for (panel in panels) {
    M left border
    v inside.high
    left = left + panel;
  }
}
```

What is drawn inside `crease.apply { }` goes into the `crease` layer.
`M` moves the pen to a point and `v` draws straight down. The loop
draws a crease at the left edge of each panel and then steps `left`
along by that panel's width, so the first crease is the glue flap's and
the other three fall between panels.

## Every flap is half the width

Each panel has a flap above it and a flap below. On this style of box
[all the flaps are one length](https://en.wikipedia.org/wiki/Corrugated_box_design),
and that length is
[half the box's width](https://www.packsize.com/blog/7-variants-on-the-regular-slotted-container-box).

<mini-workspace src="samples/post69/02-flaps.pathogen" caption="The top of the same box, seen from above, closing in two steps. The two flaps on the short sides fold in first and leave the middle open. The two on the long sides fold over them and meet; the dashed lines are the edges of the flaps underneath." code-open></mini-workspace>

The flaps on the two long sides fold toward each other across the
width. Half the width each, and they meet in the middle with nothing
over: that seam is where the tape goes. The flaps on the two short
sides are the same length, and they fold toward each other along the
length, which is longer. So they stop short and leave a gap:

```pathogen
let flap = inside.wide / 2;
let open = inside.long - flap * 2;
```

For this box `open` is 100. Only a box as wide as it is long has inner
flaps that meet. The trade calls the pair that meets the outer or major
flaps, and the pair underneath the inner or minor flaps.

## The board has a thickness

So far the board has been a sheet with no thickness, and a panel 300
long gave a box 300 long. Real board is a few millimetres thick, and a
box's size is the room inside it.

<mini-workspace src="samples/post69/03-thickness.pathogen" caption="A carton's four walls seen from above, with the board drawn 12 thick so that it shows. The room inside is 150 long. The creases, in dashed red, are 162 apart." code-open></mini-workspace>

A crease folds the board
[about the middle of its thickness](https://automateprint.com/docs/estimating/board-and-allowances/).
So at each corner the crease is half a caliper outside the wall's inner
face, and a panel that reaches from one corner's crease to the next is
longer than the room by half a caliper at each end:

```pathogen
let between = {
  long: inside.long + caliper,
  wide: inside.wide + caliper,
};
```

That is this kit's rule for a side panel: **the inside, plus one
caliper.** It is also a reason to ask what a quoted size means. Not
every maker states the inside: the German maker quoted above
[gives a box's dimensions from the middle of the board to the middle of the board](https://www.thimm.com/en/packaging/fefco/),
which is the distance between creases and not the room.

The height gets more. The page that gives the half-caliper rule is the
documentation of a print-estimating program, and it has a table of
allowances that it says most plants use. In that table the height's
allowance is twice the length's and the width's. The page doesn't say
why. One way to see it: at the top and the bottom of the box two flaps
lie one over the other, where a side wall is one thickness of board.
The project's third program draws that, further down. So this kit's
rule for the body is **the inside height, plus two calipers.**

These are one simple rule, and a box plant's own differ. In that table
E flute and B flute get what the rule gives, to the nearest tenth of a
millimetre. C flute gets more: 4.8 for a panel and 9.5 for the height,
on a board 4.0 thick. A rule gets you a first sample. The numbers that
come back from cutting it belong in a table.

## The table

The table is a [YAML](/docs#data-import-yaml) file. YAML is a way of
writing a list or a set of named values as plain text, and unlike a CSV
file it takes comments, which is why this post uses it: an allowance
needs a line saying what it is.

![The same workspace with data/board.yaml open in a second tab of the editor, all 28 lines of it: a comment at the top explaining caliper, panel and height, then three rows named E flute, B flute and C flute, the last with two more numbers, then joint: 35 and slot: 6. The preview beside it shows the blank](images/a-carton-from-three-numbers-board.png "The table, open in the editor beside the drawing it sizes.")

```yaml
# The boards a carton can be cut from. One unit is a
# millimetre. These rows are examples: put your supplier's
# numbers in their place.
#
# caliper: how thick the board is.
# panel:   how much longer than the inside of the box a side
#          panel is, from crease to crease.
# height:  the same for the body, between the flaps' creases.
#
# A row that leaves out panel and height gets the kit's rule:
# one caliper for a panel, two for the height.
boards:
  - name: E flute
    caliper: 1.6
  - name: B flute
    caliper: 3.2
  # A row with allowances of its own, from a published table:
  # more than the rule would give this board.
  - name: C flute
    caliper: 4
    panel: 4.8
    height: 9.5

# The glue flap that closes the box into a tube.
joint: 35

# The gap cut between two flaps that stand side by side.
slot: 6
```

A line that starts with `#` is a comment. `boards:` is a list, each
item starting with a dash, and each item is a row: a name, a caliper,
and for the last row two allowances of its own. `joint` and `slot` are
single values. The slot's 6 is this post's own example, not a trade
figure.

A program imports the whole file under one name:

```pathogen
import table from "./data/board.yaml";
```

`table.boards` is then the list, and `table.joint` is 35.

The kit turns a row into a board with both allowances filled in:

```pathogen
// parts/carton.pathogen
module;

fn allowance(row, column, byRule) {
  let own = row[column];
  if (isNull(own)) {
    return byRule;
  }
  assert(isNumber(own), `${row.name}: ${column} is ${own}, which is not a number. Write digits alone, as in 4.8`);
  return own;
}

// One row of the table of boards, by its name, with its two
// allowances filled in. The rule: a side panel is one
// caliper longer than the inside of the box, and the body
// two calipers taller.
export fn boardNamed(boards, name) {
  let names = [];
  for (row in boards) {
    if (row.name == name) {
      assert(isNumber(row.caliper), `${name}: caliper is ${row.caliper}, which is not a number. Write digits alone, as in 3.2`);
      return {
        name: row.name,
        caliper: row.caliper,
        panel: allowance(row, 'panel', row.caliper),
        height: allowance(row, 'height', row.caliper * 2),
      };
    }
    names.push(row.name);
  }
  assert(false, `the table has no board named ${name}: it has ${names}`);
}
```

`allowance` reads one of a row's two allowances. `row[column]` looks a
value up by a name held in a variable, so one function serves `'panel'`
and `'height'`. A key that a row leaves out reads as `null`, which is
Pathogen's word for "nothing here", and
[`isNull`](/docs#stdlib-type-tests) asks whether a value is that. So a
row without a `panel` gets the rule's number, which for a panel is its
caliper, and a row with one keeps it. The rule is in one place, and a
row that knows better overrides it.

A number somebody typed is not always a number. `panel: 4.8mm` and
`panel: 4,8` are both text to a YAML file, and a kit that quietly used
the rule in their place would draw a blank nobody asked for.
[`assert`](/docs#debug-assert) stops the program with a message when
its first argument is false, and [`isNumber`](/docs#stdlib-type-tests)
is the test. Type `4.8mm` in the C flute row and `large.pathogen`
stops with:

```text
Error: parts/carton.pathogen line 44, col 3: assertion failed: C flute: panel is 4.8mm, which is not a number. Write digits alone, as in 4.8
  called from large.pathogen line 13
```

`main.pathogen` still draws, because it reads another row. The caliper
gets the same test.

The last line of `boardNamed` runs only when no row has the name, and
its message lists the names the table does have. Ask for `'A flute'`
and the program stops with:

```text
Error: parts/carton.pathogen line 66, col 3: assertion failed: the table has no board named A flute: it has [E flute, B flute, C flute]
  called from main.pathogen line 14
```

## The kit

### The blank, as measurements

One function turns the three numbers and a board into every distance
the drawing needs:

```pathogen
// parts/carton.pathogen
module;

export fn blank(inside, board, table) {
  assert(inside.long >= inside.wide, `the length is the longer side of the opening: ${inside.long} is shorter than the width, ${inside.wide}`);
  let lengthPanel = inside.long + board.panel;
  let widthPanel = inside.wide + board.panel;
  let body = inside.high + board.height;
  // Every flap is half as long as the box is wide, so the two
  // flaps on the length panels meet in the middle.
  let flap = widthPanel / 2;
  assert(table.slot < widthPanel, `a slot ${table.slot} wide leaves no flap on a panel ${widthPanel} wide`);
  assert(table.joint < widthPanel, `a glue flap ${table.joint} wide is wider than the panel it is glued to, ${widthPanel}`);
  assert(table.joint < body, `a glue flap ${table.joint} wide needs a body taller than ${body}`);
  return {
    panels: [
      lengthPanel,
      widthPanel,
      lengthPanel,
      widthPanel,
    ],
    joint: table.joint,
    slot: table.slot,
    flap: flap,
    body: body,
    width: table.joint + (lengthPanel + widthPanel) * 2,
    height: body + flap * 2,
  };
}
```

These are the three sections above, in order. Each panel is the inside
plus the board's allowance. The body is the inside height plus its
allowance. A flap is half the width panel, measured from crease to
crease like everything else here, so the outer flaps meet over the
middle of the walls and not short of it.

The first `assert` holds the program to the way of naming the sides
given above. Swap the first two numbers of the box and it stops:

```text
Error: parts/carton.pathogen line 74, col 3: assertion failed: the length is the longer side of the opening: 200 is shorter than the width, 300
  called from main.pathogen line 15
```

The other three refuse a blank that couldn't be made or glued: a slot
wider than its flap, a glue flap wider than the panel it is glued to,
or a body no taller than the glue flap is wide.

For the box 300 by 200 by 150 in B flute, the long panels are 303.2,
the short ones 203.2, the body 156.4 and each flap 101.6. The whole
blank is 1047.8 wide and 359.6 tall.

### The line to cut along

The cut line goes once round the outside of the blank. Most of it is
the flaps:

```pathogen
// parts/carton.pathogen
module;

export fn cutLine(at, blank) {
  let last = blank.panels.length - 1;
  let slant = blank.joint / 3;
  M calc(at.x + blank.joint) at.y
  for (index in 0..last) {
    h flapEdge(blank, index)
    if (index < last) {
      v blank.flap
      h blank.slot
      v calc(-blank.flap)
    }
  }
  v blank.height
  for (step in 0..last) {
    let index = last - step;
    h calc(-flapEdge(blank, index))
    if (index > 0) {
      v calc(-blank.flap)
      h calc(-blank.slot)
      v blank.flap
    }
  }
  v calc(-blank.flap)
  l calc(-blank.joint) calc(-slant)
  v calc(slant * 2 - blank.body)
  l blank.joint calc(-slant)
  z
}
```

`h` draws across and `v` draws down, each by a distance, and a minus
sign turns either round. `l` draws a straight line across and down at
once. `calc( … )` is how a path command takes a sum. `0..last` counts
from 0 to `last`, both included.

The first loop runs along the top. For each panel it draws the outer
edge of that panel's flap, and after every flap but the last it drops
down to the crease, crosses the slot and comes back up. A **slot** is
the gap between two flaps: without it, neighbouring flaps would be one
piece and couldn't fold separately.

`v blank.height` runs down the right side. The second loop is the first
one backwards, along the bottom: `last - step` counts the panels from
right to left. The last five lines climb the left side, out round the
glue flap and back. The glue flap's two ends are cut at a slant, a
third of its width, so that its corners stay clear of the flaps'
creases when it is folded in. `z` closes the outline.

`flapEdge` is a small function that the kit keeps to itself, since it
has no `export`. A flap's edge is its panel's width, less half a slot
on each side where another flap stands beside it.

### The lines to crease along

```pathogen
// parts/carton.pathogen
module;

export fn creaseLines(at, blank) {
  let top = at.y + blank.flap;
  let foot = top + blank.body;
  let left = at.x + blank.joint;
  for ([panel, index] in blank.panels) {
    M left top
    v blank.body
    let start = left;
    if (index > 0) {
      start = start + blank.slot / 2;
    }
    M start top
    h flapEdge(blank, index)
    M start foot
    h flapEdge(blank, index)
    left = left + panel;
  }
}
```

This is the first sample's loop, drawing two more creases for each
panel. It draws the upright crease at the panel's left edge, as tall as
the body, and then the two creases its flaps fold on: one across the
top of the body and one across the foot, each exactly as long as the
flap's edge. So each runs from slot to slot, except at the blank's two
ends, where there is no slot. The `if` moves the start past half a slot
for every panel but the first. `[panel, index]` gives the loop each
panel together with its place in the list.

Both functions draw into whichever layer the program has open. That is
what lets a program use `cutLine` twice.

## The finished carton

<mini-workspace src="samples/post69/04-carton/main.pathogen" caption="The blank for a carton 300 by 200 by 150 inside, in B flute. Each side panel is 3.2 longer than the room it gives, and the body 6.4 taller. Open the code to read the kit and the table, large.pathogen for the second carton, or section.pathogen for a corner of the box in section."></mini-workspace>

The program is short, because the kit and the table hold everything
that isn't about this one box:

```pathogen
import * as kit from "./parts/carton.pathogen";
import table from "./data/board.yaml";

// The room inside the closed box.
let inside = {
  long: 300,
  wide: 200,
  high: 150,
};

// The board it is cut from: a row of the table.
let board = kit.boardNamed(table.boards, 'B flute');
let blank = kit.blank(inside, board, table);

// The page is the blank and a border round it.
let border = 30;
let at = Point(border, border);

define ViewBox(0, 0, blank.width + border * 2, blank.height + border * 2);
```

`import * as kit` brings in everything the kit exports under one name,
so `kit.blank` is the kit's `blank`. The page is worked out from the
blank: [`define ViewBox`](/docs#viewbox-viewbox) sets the drawing's
size, and here it is whatever this box needs.

### Layers for the box maker, and a group for people

```pathogen
// Notes for people, kept together in a group: the blank as
// a sheet of board, and a name on each part of it.
let sheet = PathLayer('sheet') << kit.sheetStyle;
let names = TextLayer('names') << kit.nameStyle;
let notes = GroupLayer('notes') #{};
notes.append(sheet, names);

// Two layers for the box maker, named for what is done
// along each.
let cut = PathLayer('cut') << kit.cutStyle;
let crease = PathLayer('crease') << kit.creaseStyle;

sheet.apply {
  kit.cutLine(at, blank);
}

names.apply {
  kit.names(blank).drawTo(at.x, at.y);
}

cut.apply {
  kit.cutLine(at, blank);
}

crease.apply {
  kit.creaseLines(at, blank);
}
```

`<<` gives a layer a style, and `#{}` is an empty one, for the group.

`kit.cutLine` is drawn twice. In the `sheet` layer, whose style has a
fill and no line, the same outline is a sheet of brown board. In the
`cut` layer it is a blue line with no fill.

`cut` and `crease` are the two layers a box maker needs, and their
names say what each is for. The names are not a standard. One packaging
maker's [guide to dielines](https://pakfactory.com/blog/what-is-a-dieline/)
puts each kind of line in a spot colour named "cut" or "crease". A
layer's name isn't a spot colour, so ask your maker what their software
reads. The colours are house rules too. That guide draws cuts in black
and creases in red, [another](https://packhelp.co.uk/packaging-dieline/)
draws cuts in green and folds in red, and the first says to check the
key on whatever template you are given. So the kit sets its two colours
in one place, `cutStyle` and `creaseStyle`, for you to change.

The other two layers are for people: the board's colour and the names.
A [`GroupLayer`](/docs#layers-grouplayer) holds layers together, and
`notes.append(sheet, names)` puts both in a group called `notes`.

That group is one switch. The preview's inspector, opened with the
button at the preview's top right corner, lists `notes`, `cut` and
`crease`, each with an eye. For a file to send to a machine, close the
eye beside `notes`, then export an SVG with **Drawing only** turned on,
under "Advanced Export Settings"
([Drawing only](/docs#exporting-drawing-only)). The file then holds the
`cut` and `crease` layers and nothing else: a layer hidden in the
inspector is left out, and so are the background and the line of text
an ordinary export adds. In the same section, set **Precision** to 2
decimals: sums of numbers such as 3.2 leave figures like
874.5999999999999 in a file, and that setting writes 874.6. Set it at
each export: unlike Drawing only, it isn't kept for the next one.

### The names

`kit.names(blank)` doesn't draw. It returns the lettering as a block of
text, and the program places it with `drawTo`, at the blank's corner.
Each side panel gets its name and its size from crease to crease (the
last panel's runs from its crease to the cut edge), and each flap gets
"outer flap" or "inner flap". Those sizes are what you would check a
sample against with a ruler.

## A second carton from the same kit

`large.pathogen` is the same program with four things changed:

```pathogen
let inside = {
  long: 400,
  wide: 300,
  high: 250,
};

let board = kit.boardNamed(table.boards, 'C flute');
```

C flute is the row with allowances of its own, so this blank's panels
are 404.8 and 304.8, its body 259.5, and the page it sits on 1514.2 by
624.3. Nothing in the kit changed.

![The same workspace with large.pathogen open in a third tab of the editor, its three numbers 400, 300 and 250 and its board 'C flute' in view, and the program list open above a chip beside the preview's zoom controls. The chip reads "large". The list is headed "Programs 3" and has three rows, each with a small picture of its drawing: "main", with main.pathogen under it, "large", with large.pathogen under it and a check at its right, and "section", with section.pathogen under it. The preview shows the larger blank, its panels marked 404.8 by 259.5 and 304.8 by 259.5](images/a-carton-from-three-numbers-programs.png "Three programs, one kit: the chip beside the zoom controls chooses which drawing the preview shows.")

A workspace with more than one program shows a chip beside the
preview's zoom controls, and the chip's list chooses which one the
preview draws
([The preview and the program list](/docs#workspace-files-the-preview-and-the-program-list)).
Export takes the program shown, so two cartons are two exports, and
each file is named for its program: in a workspace called Cartons,
`cartons--main.svg` and `cartons--large.svg`. In the sample above, open
the code and choose `large.pathogen` in the file list, and the preview
draws the larger blank.

Why a program for each carton, and not one that draws both? A blank is
a file that goes to a machine or a maker, one box to a file. A program
is one drawing. `pathogen.json` lists the project's programs in order,
the two cartons and a third that the next section is about:

```json
{
  "entryPoints": ["main.pathogen", "large.pathogen", "section.pathogen"]
}
```

## A check you can look at

The rule for the height, two calipers, came from a table that gives no
reason. A program can at least draw what the rule means.
`section.pathogen` is the project's third program: a section through a
top corner of the closed box, ten times its size.

<mini-workspace src="samples/post69/04-carton/section.pathogen" caption="One way to see the rule, not a measurement of a real box: a top corner of the closed carton in section, in B flute, ten times its size. The side wall and the outer flap are one piece of board, folded, and the inner flap lies under the outer one. Red dashes are the creases. Blue dots mark the room that was asked for."></mini-workspace>

The picture is a model, and it assumes two things. A side wall folds
about the middle of its own thickness. A closed end folds about the
middle of the two flaps that lie there, one over the other. On that
reading the room starts half a caliper from a wall's crease and a whole
caliper from an end's, which is where one caliper for a panel and two
for the height come from. Nobody has checked it against a box.

What makes it a check is the dotted line. It is drawn from the board's
two allowances, not from its thickness:

```pathogen
let room = Point(corner.x + board.panel / 2 * zoom, corner.y + board.height / 2 * zoom);
```

For B flute the dots lie on the board's faces: by this model the box
holds exactly what was asked. Change `'B flute'` to `'C flute'` in this
file and the dots move into the room, 0.4 from the wall and 0.75 from
the flap. That row asks for more than the board's thickness needs, so
its box comes out a little roomy: 0.8 longer and wider and 1.5 higher,
as "What to know first" said. A row whose dots fell inside the board
would be a box too small for what it has to hold.

A program like this draws nothing a box maker needs. It is for you: an
assumption, drawn, and kept beside the drawings that depend on it.
**Open in Playground** here opens the whole project on its first
carton. Choose `section` in the chip beside the zoom controls to see
this drawing there.

## Change it

Each of these is a small change. Use **Open in Playground** on the
finished sample to try them.

- **Another board.** In `main.pathogen`, change `'B flute'` to
  `'E flute'`. Every panel shrinks by 1.6 and the body by 3.2.
- **Your box maker's numbers.** In `board.yaml`, give the B flute row a
  `panel:` and a `height:` of its own. Every program that uses that row
  follows: here that is `main.pathogen`, and `section.pathogen`, which
  shows where the new numbers put the room.
- **A new board.** Add a row with a name and a caliper, and use its
  name in a program.
- **A wider glue flap, or wider slots.** Change `joint` or `slot` in the
  table. Every carton in the workspace changes.
- **Check another board by eye.** In `section.pathogen`, change
  `'B flute'` to another row's name.
- **A third carton.** In the file tree, choose **Duplicate** in
  `large.pathogen`'s menu and change the three numbers in the copy,
  `large-2.pathogen`. It joins the end of the program list.

## Still missing

A millimetre is an agreement, and the file doesn't carry it. An
exported SVG gives the drawing's size as plain numbers, which other
software may read as pixels
([Drawing only](/docs#exporting-drawing-only) says what to do about
it). A program can't say that a panel is 303.2 mm long.

The drawing leaves as SVG, PDF or PNG. There is no DXF, which the
generator named above also writes.

This is one box style. FEFCO's code numbers many. Structural design
software such as
[ArtiosCAD](https://www.esko.com/en/products/artioscad) comes with a
library of box styles, and
[EngView's](https://www.engview.com/en/packaging/packaging-design-library)
holds FEFCO's standard designs, each one resizable. Here a second style
is a second function to write.

Nothing folds the box. The check behind this post folds it by
arithmetic, for one model of how board bends. Nothing in Pathogen shows
the closed box, or warns that a flap would hit another on the way
down.

The rule is simple, and the trade's isn't. How much a fold takes
depends on the board and on the machines that make the box. That is
what a row with numbers of its own is for, and a sample is what fills
it in.

No row can allow for the glue flap. It adds a thickness of board to one
side of the box, inside or outside, and a row's allowance goes on all
four panels alike. That would take a change to the kit.

Next in the series: an origami crease pattern, built from parts.
