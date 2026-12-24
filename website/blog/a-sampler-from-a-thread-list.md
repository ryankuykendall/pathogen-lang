---
title: "A Sampler from a Thread List"
slug: a-sampler-from-a-thread-list
date: 2026-12-22
description: "A cross-stitch chart from three kinds of file: a module that draws the chart and counts its stitches, a module of motifs written as rows of text, and a CSV list of threads. The key under the chart is worked out from the stitches, so it is never out of date."
series: "A Kit and a Table"
seriesPart: 3
---

<!--
  Screenshots (project-docs/modules-articles/b3/shoot-a-sampler.ts takes both,
  light and dark; take them again when the file tree or the editor's CSV view
  change, and when the third sample's chart or its threads.csv change, since
  they are in the pictures):
  - images/a-sampler-from-a-thread-list-files.png: the third sample as a
    workspace named "Sampler", main.pathogen open, the tree showing every file.
  - …-threads.png: the same workspace with data/threads.csv open in the editor
    and the chart in the preview.
  The six threads are invented (the user's choice, note 20): thread makers
  don't publish screen colours for their codes. The motifs are ours. What the
  post says a chart looks like is from three pages, each opened and read on
  2026-12-16 and listed, with the words read there, at the top of
  b3/check-chart.ts, which also works out every stitch of the sampler a second
  time and compares the drawing, the key's counts and the size line with it.
  The kit and the thread list are edited in samples/post66/03-sampler and
  copied to 02-chart by b3/copy-kit.ts. Each compiler message quoted below was
  produced from the post's samples, changed as the post says:
  b3/quoted-messages.ts prints them again, and compiles the chart for each
  change the post tells a reader to make.
-->

*Part 3 of A Kit and a Table — a cross-stitch chart, from a module, a
few motifs written as text and a list of threads.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. **A Sampler from a Thread List** (this post) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post assumes you can write an `import`
> ([Move a Function into a Module](/blog/move-a-function-into-a-module)),
> have imported a CSV file
> ([The Table Says Where](/blog/the-table-says-where)), and have given a
> [layer](/docs#layers-layers) a style. You don't need to stitch: the
> post explains each term it uses. The references are
> [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of drawing
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit. Part 1 was a
guitar teacher's and part 2 a handweaver's. This one is for someone who
designs cross-stitch, and the piece it ends with is a sampler: here, a
border around three initials, with a heart on each side.

## The chore

A cross-stitch design is handed over as a chart: a grid in which each
square is one stitch, with a symbol in the square that says which
thread to use. Beside it is a key, which lists the symbols and their
threads.

Drawn by hand, a chart has two parts to keep right. One is the grid:
every stitch is a square someone fills, and a border that repeats along
four sides is the same few squares filled again and again. The other is
the key. It has to name every thread the chart uses and no others, and
if it says how many stitches each thread has, that number is wrong the
moment a row is added to the border, until someone counts again.

In this post the chart is drawn from text, and the key is worked out
from the chart. The border is a rule, the initials come from an
alphabet, and the count beside each thread is a count of the squares
that were drawn.

## The project's files

This is where the post ends up: one workspace, five files.

![The playground with a workspace named "Sampler". The file tree lists a data folder with threads.csv, a parts folder with chart.pathogen and motifs.pathogen, then main.pathogen, and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows a page headed "A sampler, 53 stitches by 25": a cross-stitch chart with a border of alternating red and green squares, the initials E, M and H in dark blue between two pink hearts, a dotted line over and under the initials, and below the chart a key of five threads, each with a number of stitches](images/a-sampler-from-a-thread-list-files.png "The whole project: a kit that draws a chart, a module of motifs, a thread list, and the program that puts them together.")

- **`parts/chart.pathogen` is the kit:** the functions that put stitches
  on a chart, draw it and work out its key.
- **`parts/motifs.pathogen` is a second module,** of things to stitch: a
  heart, an alphabet and a border.
- **`data/threads.csv` is the thread list:** each thread's code, name,
  symbol and colour.
- **`main.pathogen` is the program.** It says which motif goes where.
- **`pathogen.json` lists the workspace's programs.** The workspace
  writes it, which is why it has a lock.

The sections below build these one at a time, starting with one motif
and no kit at all.

## What to know first

- **A square is a stitch.** DMC's
  [guide to reading a chart](https://dmc.com/technique-cross-stitch-read-chart)
  starts there: "The squares on the design chart correspond to the
  squares on the fabric." LoveCrafts'
  [guide to reading a pattern](https://www.lovecrafts.com/en-us/c/article/how-to-read-a-cross-stitch-pattern)
  describes the chart as a grid "with each square representing a square
  of aida (one stitch)". Aida is the fabric that guide stitches on.
- **A symbol is a thread.** DMC's guide puts it in two sentences:
  "Every square on the design chart that requires a stitch will contain
  a symbol", and "A thread color key shows the symbols that correspond
  to each color."
- **Heavier lines every ten squares.** The LoveCrafts guide: "Darker
  lines mark out 10 x 10 square sections". DMC's says what they are
  for: "to make it easier for you to count blocks of stitches."
- **Arrows point at the centre.** DMC's guide says "it's a good idea to
  start stitching at the center of the pattern". LoveCrafts' says how a
  chart shows where that is: "The arrows on the outside align to the
  center point of your pattern."
- **A fabric has a count.** The count is the number of stitches to an
  inch, and it decides how big the finished piece is. Omni Calculator's
  [cross-stitch page](https://www.omnicalculator.com/everyday-life/cross-stitch)
  has both halves: "16-count Aida fabric means 16 stitches per inch",
  and the sum, "140 stitches wide / 14-count aida = 10 inches wide."
- **Counting from 0 and from 1.** In the code, the first column of a
  chart is column 0 and the first row is row 0, as lists are counted
  in most programming languages. The kit's messages are written for the
  person reading the chart, so they count from 1: "column 7, row 3" is
  the seventh square along and the third down.

## A motif is rows of text

A motif is a small picture to stitch: a heart, a letter, a flower. On
squared paper it is some squares filled and some left. In a program it
can be written the same way, as rows of text, with one character for
each square.

<mini-workspace src="samples/post66/01-motif.pathogen" caption="A heart, eleven squares wide and nine tall. Each X in the text is a filled square." code-open></mini-workspace>

The heart is a [list](/docs#syntax-arrays) of nine strings. A full stop
is an empty square and an `X` is a stitch, so the text looks like the
thing it draws. Two loops read it:

```pathogen
stitches.apply {
  for ([squares, row] in heart) {
    for ([mark, column] in squares.split()) {
      if (mark == 'X') {
        rect(at.x + column * cell, at.y + row * cell, cell, cell);
      }
    }
  }
}
```

A loop written `for ([item, index] in list)` gives each item of a list
together with its place in the list, counted from 0. The outer loop
takes the rows that way: `squares` is a row's text and `row` is which
row it is. `squares.split()` turns that text into a list of its
characters, and the inner loop takes those one at a time, with `column`
counting along. Wherever the character is an `X`, a
square is drawn at that column and row. `cell` is the size of one
square on the page, and `at` is the heart's top left corner.

To change the heart, edit the text. Everything after this is the same
idea with more around it.

## A chart

One coloured shape isn't a chart yet. A chart has a symbol in each
stitch, lines to count by, a mark for the centre, and a key. Those are
the same for every design, so they go into the kit. The threads are
different for every design, so they go into a table.

<mini-workspace src="samples/post66/02-chart/main.pathogen" caption="The heart and a dotted line, charted: a triangle in each stitch of one thread and a ring in each stitch of the other, a heavier line after the tenth square, four arrows to the centre, and a key." code-open></mini-workspace>

Open the file list in the sample above to see all three files.

### The thread list

`data/threads.csv` has a row for each thread:

```text
code,name,symbol,colour
K1,Brick,x,#b5483a
K2,Moss,+,#5d7a3a
K3,Ink,#,#27364f
K4,Straw,o,#d9b45a
K5,Rose,^,#c9788a
K6,Slate,-,#7b8794
```

These six threads are made up for this post. For a real design, put
your own threads' codes and names in `code` and `name`; `colour` is
only how the chart shows each one on a screen.

The `symbol` column ties the list to the chart. Each thread has one
character, and that character does two jobs. The kit draws it in every
stitch of that thread: a cross for `x`, a ring for `o`, a small square
for `#`, a triangle for `^`. And a motif is written in it.

### A motif, written in the threads' symbols

In the first sample every stitch was an `X`. Here each character is the
symbol of a thread in the list:

```pathogen
let heart = [
  '..^^...^^..',
  '.^^^^.^^^^.',
  '^^^^^^^^^^^',
  '^^^^^^^^^^^',
  '.^^^^^^^^^.',
  '..^^^^^^^..',
  '...^^^^^...',
  '....^^^....',
  '.....^.....',
];
let rule = ['o.o.o.o.o.o.o'];
```

`^` is Rose and `o` is Straw. The text is now a small chart in its own
right: it shows the shape and says the thread. A motif in two colours
is text with two symbols in it.

The program makes a chart and puts the motifs on it:

```pathogen
let chart = kit.chartOf(19, 15);
kit.stamp(chart, heart, 4, 2);
kit.stamp(chart, rule, 3, 12);
```

`kit.chartOf(19, 15)` is an empty chart, 19 stitches across and 15
down. `kit.stamp` puts a motif on it: the two numbers are the column
and the row of the motif's top left square, counted from 0. Nothing is
drawn yet. A chart holds its size, `columns` and `rows`, and
`stitches`: a list in which each stitch is a column, a row and a
symbol.

### What the kit refuses

`stamp` is where a chart can go wrong, so it is where the kit checks.
This is the whole function:

```pathogen
// parts/chart.pathogen
module;

export fn stamp(chart, motif, column, row) {
  for ([squares, down] in motif) {
    for ([symbol, along] in squares.split()) {
      if (symbol != '.') {
        let across = column + along;
        let below = row + down;
        let place = `column ${across + 1}, row ${below + 1}`;
        assert(across >= 0 && across < chart.columns && below >= 0 && below < chart.rows, `a stitch at ${place} is off the chart`);
        assert(!chart.taken.has(place), `two stitches on one square: ${place}`);
        chart.taken[place] = true;
        chart.stitches.push({
          column: across,
          row: below,
          symbol: symbol,
        });
      }
    }
  }
}
```

It is the two loops of the first sample. Where that one drew a square,
this one adds a stitch to the chart's list, after two questions asked
with [`assert`](/docs#debug-assert): is the square on the chart, and is
it free? The chart keeps the squares it has used in `taken`, an
[object](/docs#objects-objects) with a key for each, and
`chart.taken.has(place)` asks whether a key is there.

Put the heart at column 12 and the program stops with the kit's words:

```text
Error: parts/chart.pathogen line 82, col 9: assertion failed: a stitch at column 20, row 3 is off the chart
  called from main.pathogen line 50
```

A second function, `kit.check(chart, threads)`, compares the chart with
the thread list. It stops the program when a thread's symbol is one the
kit doesn't draw, when two threads share a symbol, and when a stitch
has a symbol no thread owns. Change Rose's symbol in the list from `^`
to `/`, and the heart, still written in `^`, is in a thread that no
longer exists:

```text
Error: parts/chart.pathogen line 125, col 5: assertion failed: the stitch at column 7, row 3 has the symbol ^, and no thread in the list has it
  called from main.pathogen line 55
```

### The key counts the stitches

The key isn't typed. `kit.keyOf` works it out from the chart:

```pathogen
// parts/chart.pathogen
module;

export fn keyOf(chart, threads) {
  let counts = {};
  for (stitch in chart.stitches) {
    let before = counts.has(stitch.symbol) ? counts[stitch.symbol] : 0;
    counts[stitch.symbol] = before + 1;
  }
  let key = [];
  for (thread in threads) {
    if (counts.has(thread.symbol)) {
      key.push({
        ...thread,
        stitches: counts[thread.symbol],
      });
    }
  }
  return key;
}
```

The first loop counts the stitches of each symbol. `before` is the
count so far: `counts.has(…) ? … : 0` reads it when the symbol has been
met already, and is 0 the first time. The second loop walks the thread
list and keeps each thread that has stitches, with its count
added: `{ ...thread, stitches: … }` is the thread's row with one more
key. So the key lists the threads in the list's order, and leaves out
the ones the chart doesn't use. The sample's list has six threads and
its key has two.

The chart and the key read the same list of stitches. Add a row to the
heart and both change.

### Colour, a thread at a time

A layer has one fill, so the colour is drawn a thread at a time. The
program makes a layer for each thread in the key and asks the kit for
that thread's squares:

```pathogen
for (thread in key) {
  let threadLayer = PathLayer(`thread-${thread.code}`) #{
    fill: ${thread.colour};
    fill-opacity: 0.45;
    stroke: none;
  };
  colour.append(threadLayer);
  threadLayer.apply {
    kit.squares(at, chart, thread.symbol);
    kit.keySquare(keyAt, key, thread.symbol);
  }
}
```

`kit.squares` draws a square for each stitch that has the symbol, and
`kit.keySquare` draws that thread's square in the key, so the two are
always the same colour. `at` is the chart's top left corner on the page
and `keyAt` is the key's. `colour` is a group the program made before
the grid's layers, and each thread's layer is added to it, which keeps
the colour under the grid and the symbols. The colour is laid on thin,
at 45%, so that the symbol over it stays readable.

Everything else the kit draws goes into layers the program made at the
top, each with a look from the kit:

| Function | Draws | The program's layer |
|---|---|---|
| `grid` | a thin line at every square's edge | `grid` |
| `tens` | a heavier line after every tenth square, and the chart's edge | `tens` |
| `symbols` | the symbol of every stitch | `marks` |
| `arrows` | four arrows outside the chart that point at its centre | `arrows` |
| `keySymbols` | the symbol in each of the key's squares | `marks` |
| `keyOutlines` | the outline of each of the key's squares | `grid` |

The numbers along the top and down the left, and the names in the key, are
lettering, so each comes back as a text block for the program to place,
as in the first two parts:

```pathogen
numbers.apply {
  kit.numbers(chart).drawTo(at.x, at.y);
}

names.apply {
  kit.keyNames(key).drawTo(keyAt.x, keyAt.y);
}
```

## The finished project

The last step adds the second module, and with it a design worth
charting.

<mini-workspace src="samples/post66/03-sampler/main.pathogen" caption="A sampler, 53 stitches by 25. The key under it is worked out from the chart: five of the list's six threads have stitches, 375 in all." code-open></mini-workspace>

### Motifs from a module

`parts/motifs.pathogen` holds things to stitch. Each of its functions
gives back a motif, rows of text, the same kind of value as the heart
above:

| Function | Gives |
|---|---|
| `heart(symbol)` | the heart, in one thread |
| `word(letters, symbol)` | capital letters from a small alphabet, each five squares wide and seven tall, in one thread |
| `dotted(length, symbol)` | a line of stitches with a gap after each |
| `border(columns, rows, first, second)` | a border for a chart of that size, in two threads |

The heart and the letters are kept in the module as text written in
`X`, and the other two motifs are worked out. Here is the alphabet, cut
to its first letter:

```pathogen
// parts/motifs.pathogen
module;

// format-ignore
const alphabet = {
  A: [
    '.XXX.',
    'X...X',
    'X...X',
    'XXXXX',
    'X...X',
    'X...X',
    'X...X',
  ],
};
```

The comment `// format-ignore` is there for **Format Document**, which
gives a file one style of spacing and line breaks. Format Document packs
a list of short strings several to a line: a letter's seven rows would
come back as four on one line and three on the next, and stop looking
like a letter. The heart's rows are just long enough to be left alone.
The comment tells it to leave the next statement as typed, and here the
next statement is the whole alphabet, so each of the 26 letters keeps
its seven rows on seven lines and can be read, and mended, as the
picture it is.
[Keeping code as you wrote it](/docs#syntax-keeping-code-as-you-wrote-it-format-ignore)
has the rest.

Each function writes its motif in the symbol it is given. The program
gets that symbol from the thread list:

```pathogen
let named = kit.byCode(threads);
let heart = motifs.heart(named.K5.symbol);
```

`kit.byCode` turns the list into an object with a key for each code, so
`named.K5` is the row for thread K5 and `named.K5.symbol` is its
symbol. Change Rose's symbol from `^` to `/`
in this project's thread list and nothing stops: the hearts are drawn
in slashes, and so is the key. The second sample stopped on the same
change, because its heart was typed in `^`.

### A border by rule

The border is the part that is tedious by hand, and it is one short
function:

```pathogen
// parts/motifs.pathogen
module;

export fn border(columns, rows, first, second) {
  assert((columns - 1) % 4 == 0 && (rows - 1) % 4 == 0, `this border fits a chart one square more than a multiple of four each way (53 by 25 fits); ${columns} by ${rows} doesn't`);
  let motif = [];
  for (row in 0..<rows) {
    let run = '';
    for (column in 0..<columns) {
      let ring = min(column, row, columns - 1 - column, rows - 1 - row);
      let symbol = '.';
      if (ring == 0) {
        symbol = (column + row) % 2 == 0 ? first : second;
      } else if (ring == 2 && (column + row) % 4 == 0) {
        symbol = first;
      }
      run = run.append(symbol);
    }
    motif.push(run);
  }
  return motif;
}
```

`0..<rows` is every row number from 0 up to, and not including, `rows`.
For every square of the chart the function works out `ring`: how many
squares in from the nearest edge. `%` gives the remainder after a
division, so `(column + row) % 2 == 0` is true on every second square,
like the dark squares of a chessboard. The outside ring, ring 0,
alternates the two threads that way. Two squares in, every fourth
square is a stitch in the first thread. All the rest are full stops.
Each row's characters are joined into one string with `append`, and the
rows make a motif the size of the whole chart.

A repeat has to fit the space it runs along, and this one says so. The
stitches two squares in fall on every fourth square, which comes out
even at all four corners only when the chart is one square more than a
multiple of four each way. 53 is 4 × 13 + 1, and the inner stitches
land on all four corners; on 54 they miss the two on the right. Ask for
a chart 54 stitches across and the module answers:

```text
Error: parts/motifs.pathogen line 320, col 3: assertion failed: this border fits a chart one square more than a multiple of four each way (53 by 25 fits); 54 by 25 doesn't
  called from main.pathogen line 41
```

### Where each motif goes

The program places the motifs by arithmetic on their sizes, so nothing
is counted by hand:

```pathogen
let initials = motifs.word('EMH', named.K3.symbol);
let left = (chart.columns - initials[0].length) / 2;
let top = (chart.rows - initials.length) / 2;
kit.stamp(chart, initials, left, top);
```

A motif is a list of rows, so `initials.length` is its height in
squares and `initials[0].length`, the length of its first row, is its
width. Half of what is left over goes on each side. The dotted lines
are the initials' width, one over them and one under, with two empty
rows between each line and the initials. Each heart has two empty
columns between it and the initials, and is level with their middle.

### The key and the size

Under the chart the key lists five threads. Slate, K6, is in the list
and has no stitches, so it isn't there. The last line is the total and
two divisions:

```pathogen
let count = 14;
let wide = kit.inches(chart.columns, count);
let tall = kit.inches(chart.rows, count);
```

`kit.inches` divides a number of stitches by the fabric's count and
rounds to one decimal place: 53 stitches on 14-count fabric is 3.8
inches, and 25 is 1.8. That is the size of the stitched area.

![The same workspace with data/threads.csv open in a second tab of the editor: a header line, "code,name,symbol,colour", and six rows, K1 Brick x, K2 Moss +, K3 Ink #, K4 Straw o, K5 Rose ^ and K6 Slate -, each ending in its colour's code. The preview beside it shows the sampler's chart and, under it, the key: K1 Brick 110 stitches, K2 Moss 76 stitches, K3 Ink 53 stitches, K4 Straw 18 stitches, K5 Rose 118 stitches, and the line "375 stitches in all. On 14-count fabric: 3.8 by 1.8 inches"](images/a-sampler-from-a-thread-list-threads.png "The thread list a designer edits, beside the chart and the key it makes. Slate is in the list and not in the key: nothing is stitched in it.")

## A new chart from a changed line

- **Another colour** is a cell of the thread list. Change Ink's
  `#27364f` to `#5b3a6e` and the initials and their square in the key
  turn purple.
- **Another thread for a motif** is a code in the program. Change
  `named.K4.symbol` to `named.K6.symbol` and the dotted lines are
  worked in Slate, which joins the key with 18 stitches, while Straw
  leaves it.
- **Other initials** are the letters in `motifs.word('EMH', …)`. Two
  letters fit as they are. The alphabet has capitals only, and says so:
  `the alphabet has no m: its letters are the capitals A to Z`.
- **A fourth initial** doesn't fit, and the kit says so. The initials
  grow wider, the hearts move out to keep their two empty columns, and
  one lands on the border:

  ```text
  Error: parts/chart.pathogen line 83, col 9: assertion failed: two stitches on one square: column 3, row 11
    called from main.pathogen line 60
  ```

  Make the chart four squares wider, `kit.chartOf(57, 25)`, and it fits
  again. The border, the centre arrows and the size line follow the new
  width. The page doesn't, so make its `ViewBox` and its `page` line
  wider to match.
- **A new motif** is a list of strings, written in any thread's symbol
  and stamped where you want it.
- **Bigger squares** are `cell` at the top of the kit, with `keyRow`
  beside it for the spacing of the key's rows, and a larger page to
  hold them.

## Still missing

A photograph can't be turned into a chart. That needs the picture's
pixels, which Pathogen doesn't read: it imports data, fonts and SVG
drawings, not photographs.

A chart here is one page. A second page is a second program, as in
part 2, and the kit can't draw part of a chart, so a design too big for
one page can't be split over several.

The kit draws seven symbols, and every thread in the list needs one of
its own, so a chart has seven threads at most. An eighth symbol is a
new `case` in the kit's `shape` function and a new character in its
`drawn` list.

The kit draws every stitch whole. DMC's guide lists what a chart may
also hold: backstitch, marked by "a straight line or dotted line that
joins two corners" of a square, and "half stitches, quarter stitches and
three-quarter stitches". One character for a square describes none of
those here.

The key counts stitches, not thread: the kit doesn't know how much
thread a stitch takes.

Next in the series:
[One Guest List, Every Place Card](/blog/one-guest-list-every-place-card),
a card for every guest on a list.

[Modules](/docs#modules-modules) has every rule for a kit, and
[Data Imports](/docs#data-import-data-imports) every rule for a table.
