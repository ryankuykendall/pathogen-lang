---
title: "One Guest List, Every Place Card"
slug: one-guest-list-every-place-card
date: 2026-12-23
description: "A sheet of place cards from one guest list: a module with cut edges that fit any card and lettering that shrinks to fit, a CSV file of guests, a font file and an imported drawing. One program draws the sheet to print and a second draws only the lines to cut along."
series: "A Kit and a Table"
seriesPart: 4
---

<!--
  Screenshots (project-docs/modules-articles/b4/shoot-place-cards.ts takes
  all three, light and dark; take them again when the file tree, the program
  chip beside the preview's zoom controls or the editor's CSV view change, and
  when the third sample's two drawings, the first lines of its print.pathogen,
  its cut.pathogen or its guests.csv change, since they are in the pictures):
  - images/one-guest-list-every-place-card-files.png: the third sample as a
    workspace named "Place cards", print.pathogen open and shown, the tree
    showing every file.
  - …-cut.png: the same workspace with cut.pathogen open in the editor and
    chosen with the program chip, so the preview shows the cut lines alone.
  - …-guests.png: the same workspace with data/guests.csv open in the editor
    and the printed sheet in the preview.
  The eleven guests are invented, and the ornament was drawn for the post. The
  font is Baumans (Cyreal, SIL Open Font License 1.1), the font post's own
  file, carried with its licence into both samples by b4/copy-kit.ts, which
  also copies the kit and the ornament from samples/post67/03-sheet to
  02-card. The post makes no claim about what a cutter or a print shop asks
  for, and says it hasn't run the cut file on a machine. The third sample was
  one program until 2026-12-17 (kept in b4/03-sheet-as-one-program); it is two
  because the export writes every layer, so a file of cut lines alone is a
  program of its own (note 29). b4/check-cards.ts works each edge out a second
  time and compares the drawings with it, checks that the two programs'
  drawings share a page and that the cut file holds nothing but cut lines,
  that every line of lettering stays in its card's room and which names were
  made smaller, and counts the ornament. Each compiler message quoted below
  was produced from the post's samples, changed as the post says:
  b4/quoted-messages.ts prints them again, and compiles both programs for each
  change the post tells a reader to make.
-->

*Part 4 of A Kit and a Table — a sheet of place cards, from a kit, a
guest list, a font file and a drawing.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. **One Guest List, Every Place Card** (this post) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post uses four kinds of file the first series
> introduced, and assumes you have met each: a module
> ([Move a Function into a Module](/blog/move-a-function-into-a-module)),
> a CSV file ([The Table Says Where](/blog/the-table-says-where)), a font
> file ([Bring Your Own Font File](/blog/bring-your-own-font-file)) and
> an imported drawing
> ([Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart)).
> Its finished project is a workspace with two programs, as
> [One Workspace, Several Files](/blog/one-workspace-several-files)
> describes.
> The references are [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of drawing
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit. This one is for
someone who makes the place cards for a dinner or a wedding: the small
card at each seat with a guest's name on it. The piece it ends with is
a sheet of them.

## The chore

A place card is one design, made again for every guest. The design is
made once. The work is the repeating: a name set on each card, sized
down where it is too long for the card, a cut line drawn around each
one, and the whole sheet laid out again when the list changes.

By hand that is one card copied as many times as there are guests and a
name typed into each copy. A guest added later is a card made, and a
sheet rearranged to make room for it.

Here the guest list is a file, and the sheet is drawn from it. A row
added to the list is a card to print and a line to cut it along, while
the sheet has a place for it.

## The project's files

This is where the post ends up: one workspace, and in it two modules, a
CSV file, a font file, an SVG drawing and two programs.

![The playground with a workspace named "Place cards". The file tree lists an art folder with ornament.svg, a data folder with guests.csv, a fonts folder with Baumans-Regular.ttf, a parts folder with edges.pathogen and sheet.pathogen, then cut.pathogen and print.pathogen, which has a badge that reads "main", and last pathogen.json with a lock beside it. print.pathogen is open in the editor, and the preview shows a page headed "Place cards": the printing for eleven cards in rows of three, each a table number, a guest's name, a small green sprig and its mirror image, and a meal, with no line around any of them. The twelfth place is empty. A chip beside the preview's zoom controls reads "print"](images/one-guest-list-every-place-card-files.png "The whole project: a kit, a guest list, a font, an ornament, and two programs. This is the one that draws the sheet to print.")

- **`parts/edges.pathogen` is the kit:** edges for a cutter to follow,
  lettering that fits its card, and where things go on a card.
- **`parts/sheet.pathogen` is a second module,** and holds what the two
  programs have to agree on: the guest list, a card's size and edge, the
  page, and where each card goes. Each is said once, there, so the
  programs can't drift apart.
- **`data/guests.csv` is the guest list:** a name, a table and a meal on
  each row.
- **`fonts/Baumans-Regular.ttf` is the font** the names are set in.
- **`art/ornament.svg` is a drawing,** a sprig of leaves, made for
  this post.
- **`print.pathogen` is a program.** It draws the sheet that is printed:
  every guest's lettering and ornament.
- **`cut.pathogen` is a second program.** It draws only the line each
  card is cut along.
- **`pathogen.json` lists the workspace's programs,** here two. It has
  a lock because the workspace keeps it up to date.

The sections below build these one at a time, starting with one edge and
no kit at all.

## What to know first

- **Printed, then cut.** A card here has two kinds of line. Some are
  printed: the lettering and the ornament. One is not: the cut line,
  which is where the card is cut out of the sheet. By the end of the
  post each kind has a program of its own, so the printing leaves as
  one file and the cut lines as another.
- **Lettering as outlines.** The names are not text that asks for a
  font when the file is opened. Each letter is drawn as its outline,
  taken from the font file, so the sheet looks the same on a machine
  that has never heard of the font
  ([Exporting](/docs#exporting-exporting-your-work) says when that
  matters).
- **Sizes are in the drawing's own units.** A card is 150 units wide
  and 90 tall. What that is in inches is decided when the sheet is
  exported, not in the program. "Still missing", at the end, comes back
  to this.

## An edge is a function of the card's size

A scalloped edge is a row of half circles, side by side, in place of
a straight side. Drawn by hand, the row has to be made to fit. Too few
and there is a gap at the corner; too many and the last one is cut off.
A function can do that sum every time.

<mini-workspace src="samples/post67/01-edge.pathogen" caption="One function, three cards. Each is asked for scallops about 14 wide and gets a whole number of them: 6, 9 and 12." code-open></mini-workspace>

The function takes the card's top left corner, its size, and `bite`,
about how wide one scallop should be:

```pathogen
fn scallop(at, size, bite) {
  let count = max(1, round(size.width / bite));
  let step = size.width / count;
  let radius = step / 2;
  M at.x calc(at.y + radius)
  for (each in 0..<count) {
    a radius radius 0 0 1 step 0
  }
  v calc(size.height - step)
  for (each in 0..<count) {
    a radius radius 0 0 1 calc(-step) 0
  }
  z
}
```

The first three lines are the fitting. `size.width / bite` is how many
scallops of that width would fit, which is rarely a whole number: 6.4
for the first card. `round` takes the nearest whole number, and `step`
is then the width each scallop really has, a little more or less than
was asked for, so that they fill the edge exactly.

The rest draws, in path commands. `M` moves the pen to the start, and
`calc(…)` lets a sum stand where a number goes. `a` is the command for
an arc: `a radius radius 0 0 1 step 0` is half a circle from where the
pen is to a point `step` to the right, and the `1` makes it bulge
upward on the way there. The first loop draws `count` of them along the
top; `0..<count` counts from 0 up to, and not including, `count`.

`v` runs down the right side. The second loop comes back along the
bottom: the same arc with `-step`, which goes left and so bulges
downward. `z` closes the shape up the left side. The row starts
`radius` below the card's top, so the scallops rise to the top and no
further: the card stays inside the size it was given.

Change a card's width in the sample and its scallops are counted again.

## One card

The kit has that function and two more like it, and the rest of what a
card needs.

<mini-workspace src="samples/post67/02-card/main.pathogen" caption="One card three ways: the kit's scallop, wave and ticket edges, each fitted to the same size. The third guest's name is too long for the card and is set smaller, to fit." code-open></mini-workspace>

Open the file list in the sample above to see its files: the program,
the kit, the font and the drawing.

### An edge by name

The kit's three edges are `scallop`, `wave` and `ticket`, and a fourth,
`plain`, with four straight sides. Each is a function of the card's
corner and size, as `scallop` was. A program can call one directly. It
can also ask for an edge by name, which lets the name be a value: here
a list of three, later one word in the module the two programs share.

```pathogen
cut.apply {
  for ([edge, index] in edges) {
    kit.edge(edge, corners[index], card);
  }
}
```

`kit.edge` is a [switch](/docs#syntax-switch-statements) that calls the
function with that name, at the kit's own measure for it: scallops
about 10 wide, waves about 25 long, corners bitten out by a circle of
radius 9. Change `'ticket'` in the sample's list to a name the kit
doesn't know, `'deckle'`, and it says what it has:

```text
Error: parts/edges.pathogen line 106, col 7: assertion failed: the kit has no edge named deckle: it has plain, scallop, wave and ticket
  called from main.pathogen line 67
```

### Lettering that fits

A name has to fit its card, and names vary. The third card above shows
it: Katharina Oberholzer-Brandt is set smaller than the other two
guests, and stays inside the card. The kit's `lettering` draws one line
of words with its middle at a point on its baseline, the line the
letters stand on, and makes the line smaller when it is wider than the
room it is given:

```pathogen
// parts/edges.pathogen
module;

export fn lettering(words, style, at, room) {
  let glyphs = PathBlock.fromGlyph(words, style);
  let width = 0;
  for (glyph in glyphs) {
    width = width + glyph.advanceWidth;
  }
  let fit = min(1, room / width);
  let x = at.x - width * fit / 2;
  for (glyph in glyphs) {
    if (!glyph.isEmpty) {
      glyph.scale(fit, fit).drawTo(x, at.y);
    }
    x = x + glyph.advanceWidth * fit;
  }
}
```

[`PathBlock.fromGlyph`](/docs#path-blocks-pathblockfromglyphtext-styles)
turns the words into a list of glyphs: one shape for each character, in
the font and at the size the style names. Each has an `advanceWidth`:
how far the pen moves on after that character. Added up, they are the
line's width.

`fit` does the work. `room / width` is the scale at which the line
fits, and `min(1, …)` keeps a line that already fits at its own size:
nothing is ever made larger. Then each glyph is drawn at that scale,
starting half the fitted width to the left of the middle, and the pen
moves on by the fitted advance. A space has an advance and no shape,
which is what `isEmpty` asks.

The font comes from the program. Its `@font` line loads the file, and
its styles name the face:

```pathogen
@font "./fonts/Baumans-Regular.ttf";
```

```pathogen
let nameStyle = #{
  font-family: Baumans-Regular;
  font-size: 15;
};
```

The kit's lettering has no font of its own. It draws in whatever face
the style it is handed names, so the same kit sets a card in any font a
program loads.

### The ornament, from a drawing

The sprig under each name is a drawing of its own, the SVG file
`art/ornament.svg`, made for this post. It has two parts with names, a
stem and its leaves, and the program asks for each:

```pathogen
let stem = ornament.querySelector('#stem');
let leaf = ornament.querySelector('#leaves');
```

Each part brings its own paint. `leaf.styles` is the fill the file
gives the leaves, as a style a layer can take
([As a style](/docs#svg-import-as-a-style)), so the green on the card is
the green in the drawing, and changing it there changes it here:

```pathogen
let leaves = PathLayer('leaves') << leaf.styles;
let stems = PathLayer('stems') << stem.styles << #{
  stroke-width: 0.7;
};
```

The second `<<` lays one property over the file's: the stem's line is
made finer, because the sprig is drawn at half its size in the file,
and a line's width doesn't shrink with it.

On the card the sprig appears twice, once as drawn and once mirrored.
The program turns each part into a shape it can place, and reads the
drawing's height from the file:

```pathogen
let leafShape = leaf.toPathBlock();
let stemShape = stem.toPathBlock();
let tall = ornament.viewBox.height;
```

Then it hands each to the kit, with the point where the two sprigs
meet, the scale, and that height:

```pathogen
    kit.pair(leafShape, spot.sprig, 0.5, tall);
```

`kit.pair` is two lines:

```pathogen
// parts/edges.pathogen
module;

export fn pair(part, at, size, tall) {
  part.scale(size, size).drawTo(at.x, at.y - tall * size);
  part.scale(-size, size).drawTo(at.x, at.y - tall * size);
}
```

`scale(size, size)` makes the part smaller both ways. `scale(-size,
size)` does the same and flips it left to right, because the first
number is negative. The flip turns the drawing over the file's
(0, 0), its left edge, so the mirror image lands to the left of the
point and the two sprigs grow away from each other. `at.y - tall *
size` stands the drawing's foot on the point.

### Where things go

A card's arrangement is the kit's too. `kit.layout` takes a card's
corner and size and gives back a point for each thing on it, as
fractions of the card's height, and `room`, the width a line of
lettering may take:

```pathogen
// parts/edges.pathogen
module;

export fn layout(at, size) {
  let middle = at.x + size.width / 2;
  return {
    table: Point(middle, at.y + size.height * 0.3),
    name: Point(middle, at.y + size.height * 0.55),
    sprig: Point(middle, at.y + size.height * 0.78),
    meal: Point(middle, at.y + size.height * 0.9),
    room: size.width - 26,
  };
}
```

Because every place is worked out from the size, a card of another size
is still arranged. The program never writes a coordinate inside a card.

### Two kinds of layer

The program keeps the printing and the cutting apart. The three printed
layers, `ink` and the two above, go into a group:

```pathogen
let print = GroupLayer('print') #{};
```

```pathogen
print.append(ink, leaves, stems);
let cut = PathLayer('cut') << kit.cutStyle;
```

`print` holds the printing, and `cut` is a layer outside it. In the SVG
file the card compiles to, each is an element with its name on it,
`data-layer-name="print"` and `data-layer-name="cut"`. The paper's
colour is a layer outside both.

That is still one file. The playground's export writes the whole
drawing, every layer of it, whatever the preview's list of layers has
hidden, and has no "this layer only". On a screen that is what you
want: the card with its edge around it. For a sheet that is printed and
then cut it isn't: the cut line should not be printed, and the
lettering should not be cut. The finished project below answers that
with two programs.

## The guest list

`data/guests.csv` is the table, a row for each guest:

```text
name,table,meal
Ada Okafor,1,fish
Bram Visser,1,beef
Chidi Anand,1,vegetable
Delphine Marchetti,1,fish
Emeka Lindqvist,2,beef
Fenna de Wolff,2,vegetable
Gideon Abernathy-Solís,2,fish
Hana Kobayashi,2,beef
Ines Fairweather,3,vegetable
Jomo Castellanos,3,fish
Katharina Oberholzer-Brandt,3,beef
```

The eleven guests are made up for this post. A list of your own needs
these three columns.

Two programs draw from this list, one for the printing and one for the
cut lines, and they have to read it the same way. So the list is
imported once, by the module they share, `parts/sheet.pathogen`, which
starts like this:

```pathogen
// parts/sheet.pathogen
module;

import * as kit from "./edges.pathogen";
import rows from "../data/guests.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "table", type: Integer },
    { key: "meal", type: String }
  ]
};

export const guests = rows;
```

The two paths start differently. `./edges.pathogen` is in the module's
own folder, `parts`. `../data/guests.csv` goes out of `parts` and then
into `data`.

The `with` part says what each column holds, as part 2 recommended for
any file somebody else edits. The last line passes the list on. What a
module imports stays inside it, so to give the rows to the programs the
module exports them, under a second name, `guests`.

With the columns declared, a table number typed as a word is caught at
the cell, and the message follows the imports back to the program:

```text
Error: data/guests.csv line 3, col 13: top in table isn't a whole number. Fix the cell, or empty it.
  imported from parts/sheet.pathogen line 8
  imported from print.pathogen line 5
```

![The same workspace with data/guests.csv open in a second tab of the editor: a header line, "name,table,meal", and eleven rows, from "Ada Okafor,1,fish" to "Katharina Oberholzer-Brandt,3,beef". The preview beside it shows the printed sheet for eleven place cards, and under the heading the line "11 guests on a sheet that holds 12"](images/one-guest-list-every-place-card-guests.png "The guest list, beside the sheet it makes: a row is a card.")

## The finished project

The sheet is printed and then cut, so it leaves as two files: one to
print, and one that holds the lines to cut along and nothing else. A
workspace can hold more than one program
([One Workspace, Several Files](/blog/one-workspace-several-files)), and
this one holds two, a program for each file.

<mini-workspace src="samples/post67/03-sheet/print.pathogen" caption="print.pathogen: eleven guests on a sheet that holds twelve. The two longest names are set smaller, to fit. Nothing here is a cut line." code-open></mini-workspace>

<mini-workspace src="samples/post67/03-sheet/cut.pathogen" caption="cut.pathogen: the same page, and only the line around each of the eleven cards. The empty band at the top is where the printed sheet has its heading." code-open></mini-workspace>

Both embeds hold the same files, eight with `pathogen.json`, and each
opens on its own program. Open in Playground makes the same workspace
from either, and it opens on `print.pathogen`, its main.

### What two programs have to agree on

The cut has to land around the lettering. That needs the two programs
to agree on the page's size, a card's size, how many cards there are and
where each one sits, to the unit. Two copies of those numbers would
agree until the day one was changed.

So neither program has them. `parts/sheet.pathogen` says each once, and
both programs import it:

```pathogen
// parts/sheet.pathogen
module;

export const card = {
  width: 150,
  height: 90,
};
export const across = 3;
export const down = 4;
export const edge = 'scallop';
```

The page is worked out from those, with two sums from the kit: how wide
a row of cards is, and how tall the rows are together. So the page is
never a number to keep in step with the cards:

```pathogen
// parts/sheet.pathogen
module;

const top = 62;
export const page = {
  width: kit.rowWidth(across, card) + 50,
  height: top + kit.rowsHeight(down, card) + 28,
};
```

The 50 is a margin of 25 on each side, `top` is the room the heading
takes, and 28 is the margin at the foot.

Then the module asks the kit where each card's corner goes:

```pathogen
// parts/sheet.pathogen
module;

const first = Point((page.width - kit.rowWidth(across, card)) / 2, top);
export const corners = kit.places(guests.length, across, first, card);
```

`kit.places` gives a list of corners, one for each guest, in rows of
`across`. `first` is the first card's corner, placed so that a row sits
in the middle of the page, under the heading. `top` and `first` have no
`export`: they are the module's own working, and no program needs them.

### The sheet has to hold them

A sheet has a fixed number of places, and a list can outgrow it. The
module checks:

```pathogen
// parts/sheet.pathogen
module;

export const holds = across * down;
assert(guests.length <= holds, `the sheet holds ${holds} cards, and the list has ${guests.length} guests`);
```

The list has eleven guests and the sheet twelve places, so one more row
in the list is one more card. Add two and both programs stop. This is
`print.pathogen`:

```text
Error: parts/sheet.pathogen line 41, col 1: assertion failed: the sheet holds 12 cards, and the list has 13 guests
  imported from print.pathogen line 5
```

`cut.pathogen` says the same, since it imports the same module. Without
the check, the thirteenth card would start 18 units above the foot of
the page: a strip of scallops, with its name off the page.

### The program that prints

`print.pathogen` imports the kit, the sheet and the ornament, and takes
its page from the sheet:

```pathogen
import * as kit from "./parts/edges.pathogen";
import * as sheet from "./parts/sheet.pathogen";
import ornament from "./art/ornament.svg";
```

```pathogen
define ViewBox(0, 0, sheet.page.width, sheet.page.height);
```

From there it is three short loops, one for each layer that every card
draws into: the lettering, the leaves and the stems. This is the
lettering's:

```pathogen
ink.apply {
  for ([guest, index] in sheet.guests) {
    let spot = kit.layout(sheet.corners[index], sheet.card);
    kit.lettering(`Table ${guest.table}`, noteStyle, spot.table, spot.room);
    kit.lettering(guest.name, nameStyle, spot.name, spot.room);
    kit.lettering(guest.meal, noteStyle, spot.meal, spot.room);
  }
}
```

For each guest it asks the kit where things go on that guest's card and
sets three lines there. Nine of the eleven names fit at the size the
style asks for. Gideon Abernathy-Solís and Katharina Oberholzer-Brandt
don't, and `lettering` sets each as large as its card allows.

Two things on this sheet are for the screen. The heading is in the
page's top margin, outside every card, so it is cut away with the rest
of the sheet. The paper's cream is a layer, `paper`, and is exported
like any other: set its fill to `none` to export the sheet without it.

### The program that cuts

This is all of `cut.pathogen` but its comment:

```pathogen
import * as kit from "./parts/edges.pathogen";
import * as sheet from "./parts/sheet.pathogen";

define ViewBox(0, 0, sheet.page.width, sheet.page.height);

let cut = PathLayer('cut') << kit.cutStyle;

cut.apply {
  for (corner in sheet.corners) {
    kit.edge(sheet.edge, corner, sheet.card);
  }
}
```

It has one layer, and everything in that layer is a line to cut along:
no paper, no heading, no lettering. Apart from the corner of its
ViewBox it has no number of its own. Its page and its corners come from
`parts/sheet.pathogen`, the same values `print.pathogen` reads, so each
cut line lands around the lettering it belongs to.

### Two files out

In a workspace, the preview shows one program at a time. A chip beside
its zoom controls names the one shown, and choosing the other there
changes the drawing:

![The same workspace with cut.pathogen open in a third tab of the editor, fifteen lines long. The chip beside the preview's zoom controls reads "cut", and the preview shows eleven scalloped cut lines in orange, in rows of three, and nothing else: no lettering, no heading](images/one-guest-list-every-place-card-cut.png "The second program, chosen with the chip: the cut lines alone, on the same page.")

Export takes the program the preview shows, and says which: with
`cut.pathogen` chosen, the dialog's title is "Export cut". So the two
files are two exports, one with each program shown. Export both with
the same settings, so the two pages come out the same size.

Besides the program's layers, an exported SVG holds two things the
export adds: a rectangle the size of the page, in the canvas's
background colour, and a small line of text in the bottom right corner
that reads "Created in pathogen.studio"
([Branding](/docs#exporting-branding)). In the cut file neither is a
line to cut along. So for that file alone, turn on **Drawing only**,
under "Advanced Export Settings" in the Export dialog, which leaves
both out ([Drawing only](/docs#exporting-drawing-only)). It doesn't
change the page's size. The dialog keeps the choice for the workspace,
so turn it off again before you export the sheet to print as an SVG.

The plan those two files serve is to print the first, put the printed
sheet in a desktop laser cutter, and give the cutter the second. This
post has not run it on a machine. One style in the kit, `cutStyle`,
sets the cut line's colour and width, so that is the place to change
either.

## A new sheet from a changed line

The first three of these are changes to the list or to
`parts/sheet.pathogen`. Both files follow the list and the card's size.
The edge changes only the cut file.

- **Another guest** is a row in the list. The twelfth fills the sheet.
  A thirteenth needs a fifth row of cards: change `down` to `5`, and
  the page grows by a row.
- **Another edge** is one word. Change `'scallop'` to `'wave'` or
  `'ticket'` and every card is cut that way.
- **Another size of card** is `card`. Make it 170 wide and the scallops
  are counted again, the page widens, and the lettering has more room:
  the two long names shrink less.
- **Another font** is a file in `fonts`, and in `print.pathogen` its
  `@font` line and the `font-family` in the two styles.
- **Another ornament** is a drawing with a part to ask for. Ask for one
  it doesn't have, `#stalk` for `#stem`, and the message names the file:
  `querySelector("#stalk") matched nothing in art/ornament.svg, so
  there's no element to read.`

One change the compiler warns about instead of stopping. A font has the
letters its maker drew, and a guest's name may need one it lacks. Add
Katarzyna Wiśniewska as the twelfth guest and both programs still
compile, `print.pathogen` with this beside it:

```text
print.pathogen: warning: Font 'Baumans-Regular' (weight 400) has no loaded glyph for: ś — rendered as placeholder boxes
```

The card is drawn with a box where the letter should be. Read the
warnings before a sheet goes to print; the fix is a font that has the
letter.

## Still missing

One drawing is one sheet. Thirty guests on sheets of twelve is three
sheets, each with its own pair of programs taking its own part of the
list, and there is no way to say "as many sheets as it takes". A
separate file for each guest needs a run for every row of the table,
and that isn't built either.

A file of only some layers needs a program that draws only those. The
export writes the whole drawing, which is why the cut lines have
`cut.pathogen`. The shared module keeps the two programs' numbers in
step, but which layer goes in which program is yours to write.

Lining the cut up with the print is outside the two programs. The two files
share a page and every card's place on it, and neither draws anything
to line one up with the other.

Sizes are the drawing's units, not inches or millimetres. The PDF export
gives the sheet a real size
([Page sizing](/docs#exporting-page-sizing)), and a card's size follows
from the sheet's by proportion. A program can't say that a card is
three and a half inches wide.

A line of lettering is one line. A name too long for its card is set
smaller, however small that is, and never broken over two lines.

The font file stays with the workspace's owner. Publish this workspace
and a visitor who copies it gets everything but the font, and the copy
stops at its `@font` line until they add one, as
[Bring Your Own Font File](/blog/bring-your-own-font-file) explains.
These samples do carry theirs. Baumans is © 2011 Cyreal
([www.cyreal.org](https://www.cyreal.org)), with Reserved Font Name
"Baumans", under the
[SIL Open Font License](https://openfontlicense.org), Version 1.1, which
lets anyone use, copy and pass on the font file as long as its notice
goes with it. Each program repeats the notice in a comment, and the
licence's full text is beside the font in both samples' folders.

Next in the series:
[A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood), a box
for a laser cutter, with joints that fit the plywood's thickness.

[Modules](/docs#modules-modules) has every rule for a kit, and
[Data Imports](/docs#data-import-data-imports) every rule for a table.
