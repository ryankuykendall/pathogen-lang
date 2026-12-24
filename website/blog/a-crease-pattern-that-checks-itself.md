---
title: "A Crease Pattern That Checks Itself"
slug: a-crease-pattern-that-checks-itself
date: 2026-12-26
description: "An origami crease pattern from a kit and a table: a module that builds a sheet out of one repeated unit, holds every point where creases meet to the two rules of flat folding, and stops with the point's name when one is broken. A YAML file of sheets says how many units and how wide the paper. A second program marks every point that passes or fails, and the exported file opens in Origami Simulator, which folds it on screen."
series: "A Kit and a Table"
seriesPart: 7
---

<!--
  Screenshots (project-docs/modules-articles/b7/shoot-creases.ts takes them,
  light and dark; take them again when the file tree, the program chip or
  the error panel change, and when the fourth sample's drawings, its
  sheets.yaml or the first lines of its programs change, since they are in
  the pictures):
  - images/a-crease-pattern-that-checks-itself-files.png: the fourth sample
    as a workspace named "Waterbomb", main.pathogen open, the tree showing
    every file, the crease pattern in the preview.
  - …-check.png: the same workspace with parts/waterbomb.pathogen open and
    `let moved = 0;` in bricks, check chosen in the program list, and the
    preview showing rings on the rows where units meet.
  The recording (b7/fold-in-simulator.ts takes it; take it again when
  main.pathogen's drawing changes, or when origamisimulator.org does):
  - images/a-crease-pattern-that-checks-itself-fold.mp4, with its still,
    …-fold.png: Origami Simulator importing the SVG the command line writes
    for main.pathogen, showing its Pattern tab, then folding the sheet with
    its own Fold Percent slider.
  Nothing in this post was folded from paper, and the post says so. What it
  says about origami and about other tools comes from pages opened and read
  on 2026-12-21, listed with what each says in
  project-docs/modules-articles/b7/sources.md; the post paraphrases and
  links them.
  b7/check-creases.ts works every sheet out a second way (from the grid's
  lines, where the kit lays units), checks both rules at every point with
  whole-number arithmetic, and writes the numbers this post states to
  b7/facts.json. Each message quoted below was produced from the post's
  samples, changed as the post says: b7/quoted-messages.ts prints them
  again. b7/verify-post.ts reads the page as a reader meets it, on the dev
  stack: every listing against the samples, every number against
  facts.json, the embeds, the screenshots, the recording, the links, and
  Open in Playground through to the exported file, which it then opens in
  Origami Simulator.
-->

*Part 7 of A Kit and a Table — an origami crease pattern built from one
repeated unit, with a check on every point where its creases meet.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. **A Crease Pattern That Checks Itself** (this post) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post uses two modules
> ([Move a Function into a Module](/blog/move-a-function-into-a-module))
> and a YAML file ([The Table Says Where](/blog/the-table-says-where)),
> and assumes you have met both. Its finished project has two programs
> in one workspace, as
> [One Workspace, Several Files](/blog/one-workspace-several-files)
> explains. A crease pattern read from a file is in
> [Files Other Tools Write](/blog/files-other-tools-write). The
> references are [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit. This one is for
someone who folds paper and designs what they fold. The piece it ends
with is a **crease pattern**: the map of an origami model, every fold
drawn on the flat sheet.

## The chore

Some origami is taught as a sequence of folds. A **tessellation** is
not: it is one small arrangement of folds, the **unit**, repeated
across the sheet, and it is
[given as its crease pattern](https://archive.bridgesmathart.org/2021/bridges2021-225.html).
A sheet four units by four is well over a hundred creases, and each is
one of two kinds. At a **valley fold** the paper is
[folded in front of itself](https://en.wikipedia.org/wiki/Yoshizawa%E2%80%93Randlett_system).
At a **mountain fold** it is folded behind itself.

One crease of the wrong kind and the sheet can't fold flat.

Tools exist for drawing these patterns.
[ORIPA](https://github.com/oripa/oripa) is a drawing program made for
crease patterns, and works out the folded shape from one.
[Tess](http://www.papermosaics.co.uk/software.html) makes crease
patterns for tessellations.
[Rabbit Ear](https://github.com/rabbit-ear/rabbit-ear) is a JavaScript
library for modelling origami. And
[Origami Simulator](https://origamisimulator.org/) folds a pattern on
screen, which this post comes back to.

What this post adds is small and in one place: the unit is a function
you can read and change, the sheet is a row of a table, and the two
rules that every point of a flat-folding sheet obeys are checked each
time the program runs, before anything is drawn.

## The project's files

This is where the post ends up: one workspace, and in it two modules, a
YAML file and two programs.

![The playground with a workspace named "Waterbomb". The file tree lists a data folder with sheets.yaml, a parts folder with creases.pathogen and waterbomb.pathogen, then check.pathogen, main.pathogen and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows a square sheet outlined in black, crossed by red lines of a dash and two dots in a grid and blue dashed diagonals that make a row of X shapes, each row of them moved half an X along from the row above](images/a-crease-pattern-that-checks-itself-files.png "The whole project: a kit for crease patterns, the unit, a table of sheets, the program that draws a sheet, and one that checks it by eye.")

- **`parts/creases.pathogen` is the kit:** what a crease is, how units
  are put together on a sheet, the two rules, and the lines.
- **`parts/waterbomb.pathogen` is the unit,** and the way its copies
  are laid.
- **`data/sheets.yaml` is the table:** a row for each sheet, with how
  many units it holds and how wide the paper is.
- **`main.pathogen` draws a sheet,** and won't draw one that breaks a
  rule.
- **`check.pathogen` is a check you can look at:** the same sheet with
  a mark on every point.
- **`pathogen.json` lists the workspace's programs.** It has a lock
  because the workspace keeps it up to date.

The sections below build these one at a time, starting with no kit at
all.

## What to know first

- **Nothing here was folded from paper.** The arithmetic is checked: for
  every sheet from one unit by one to eight by eight, the pattern the
  kit builds is the pattern worked out a second way, and every point
  passes both rules by whole-number arithmetic. The sheet was also
  folded on screen, further down. Neither is a sheet of paper in your
  hands.
- **The rules are necessary, and not enough.** A pattern that breaks one
  can't fold flat. A pattern that passes both at every point may still
  not fold: "Still missing" comes back to this.
- **A length of 1 in a drawing is a millimetre,** by agreement, as in
  the last two posts. Nothing in a drawing makes that so.
- **Mountain and valley depend on which side you look at.** Turn the
  sheet over and every mountain is a valley. This post draws valleys as
  blue dashes and mountains as red lines of a dash and two dots. Dashes
  for a valley, and dashes with dots for a mountain, are the lines of
  [the Yoshizawa–Randlett system](https://en.wikipedia.org/wiki/Yoshizawa%E2%80%93Randlett_system),
  the system origami diagrams are drawn in; the colours are the ones
  Origami Simulator reads.

## A crease is two points and a kind

The unit here is the **waterbomb base**: a square with
[valley folds down both diagonals](https://en.wikipedia.org/wiki/Yoshizawa%E2%80%93Randlett_system)
and, in the form a tessellation uses, one mountain fold through the
middle. Repeated, it makes the waterbomb tessellation, which
[one paper](https://archive.bridgesmathart.org/2021/bridges2021-225.html)
calls ubiquitous and credits to R. D. Resch. The unit below is that
paper's first figure, seen from the other side of the sheet.

<mini-workspace src="samples/post70/01-unit.pathogen" caption="One unit. Four valley folds run from the centre to the corners. A mountain fold runs up and down through the centre, and the four sides are mountain folds too. The numbers are the grid's: the centre is at 1, 1." code-open></mini-workspace>

A drawing program would hold this as lines. The program holds it as a
list, and each item of the list is a crease: where it starts, where it
ends, and its kind.

```pathogen
fn crease(start, end, kind) {
  return {
    start: start,
    end: end,
    kind: kind,
  };
}
```

`fn` declares a function, and this one returns an
[object](/docs#objects-objects): three values, each with a name. The
two ends are [points](/docs#syntax-points), and they are counted in
**steps** of a grid, not in millimetres. A unit is two steps wide and
two tall, so its corners and its centre all have whole numbers. That matters later: two creases meet when their ends are the
same point, and whole numbers are either the same or they aren't.

The unit is a function of its centre:

```pathogen
fn unit(centre) {
  let creases = [];
  // A step of -1 goes left or up, and a step of 1 goes right
  // or down.
  for (stepX in [-1, 1]) {
    for (stepY in [-1, 1]) {
      let corner = Point(centre.x + stepX, centre.y + stepY);
      creases.push(crease(centre, corner, 'valley'));
    }
  }
  for (stepY in [-1, 1]) {
    let middle = Point(centre.x, centre.y + stepY);
    creases.push(crease(centre, middle, 'mountain'));
    for (stepX in [-1, 1]) {
      creases.push(crease(middle, Point(centre.x + stepX, middle.y), 'mountain'));
    }
  }
  for (stepX in [-1, 1]) {
    let middle = Point(centre.x + stepX, centre.y);
    for (stepY in [-1, 1]) {
      creases.push(crease(middle, Point(middle.x, centre.y + stepY), 'mountain'));
    }
  }
  return creases;
}
```

The first pair of loops makes the four valley folds. The second makes
the mountain fold through the centre, in two halves, and with each half
the two pieces of the side it ends on. The third makes the left and
right sides, each in two pieces. The program counts each piece as a
crease, so that is fourteen, and the drawing says so: four valley and
ten mountain.

Each side is in two pieces a step long for a reason the next section
needs. A piece is then the same crease, end for end, in this unit and
in the unit beside it.

Drawing the list is one loop. `M` moves the pen to a point and `L`
draws a straight line to another, and
[`calc()`](/docs#syntax-expressions-with-calc) works a number out where
a path command takes one:

```pathogen
fn lines(creases, kind) {
  for (fold in ofKind(creases, kind)) {
    M calc(at.x + fold.start.x * step) calc(at.y + fold.start.y * step)
    L calc(at.x + fold.end.x * step) calc(at.y + fold.end.y * step)
  }
}
```

`ofKind`, a few lines above it in the sample, keeps the creases of one
kind. `step` is how long a step of the grid is in the drawing, 80
here, and `at` is where the grid's 0, 0 goes. The program calls `lines`
once in
each [layer](/docs#layers-layers), so the valley folds are one layer of
the drawing and the mountain folds another.

## Units laid like bricks

A sheet is rows of units, and every other row is moved half a unit
along, as bricks are laid.

<mini-workspace src="samples/post70/02-bricks.pathogen" caption="Seven units on a sheet three units wide and two rows tall. The second row is moved half a unit along, so it starts and ends with a unit that hangs half off the paper: those creases are dotted grey, and are dropped. A side that lies along the paper's border becomes its edge, in black." code-open></mini-workspace>

```pathogen
fn bricks(across, down) {
  let units = [];
  for (row in 0..down - 1) {
    let moved = row % 2;
    for (column in 0..across - 1 + moved) {
      units.push(unit(Point(column * 2 + 1 - moved, row * 2 + 1)));
    }
  }
  return units;
}
```

`row % 2` is the remainder when the row's number is divided by two: 0
for the first row, 1 for the second, 0 again for the third. A moved row
starts one step to the left and holds one more unit, so it covers the
sheet with half a unit left over at each end.

That gives a list of units, each a list of creases, and two things are
wrong with it as a pattern.

**Neighbours each bring the line between them.** Two units side by side
both have that side, so it is in the list twice. `join` puts every
unit's creases in one list and keeps one of each:

```pathogen
fn join(units) {
  let seen = {};
  let kept = [];
  for (unitCreases in units) {
    for (fold in unitCreases) {
      let name = nameOf(fold);
      if (isNull(seen[name])) {
        seen[name] = fold.kind;
        kept.push(fold);
      }
    }
  }
  return kept;
}
```

`nameOf` writes a crease's two ends as text, left end first, or upper
end first when the line is upright, so the same crease has the same
name whichever way round it was made. `seen`
is an object used as a lookup: `seen[name]` is
[`null`](/docs#syntax-null) until that name has been put there.

**The sheet has an edge.** `onSheet` goes through the joined list. A
crease with an end off the paper is dropped. A crease that lies along
the paper's border isn't a fold any more: it becomes the kind `'edge'`.
Everything else stays as it was. In this sample the dropped ones are
kept, as the kind `'off'`, so that the drawing can show them.

The drawing's two lines of text are worked out from the lists: seven
units bring 98 creases, 82 are left when they are joined, 12 of those
hang off the sheet and 20 are its edge.

## Two rules at every point

A crease pattern that folds flat, like a pressed shirt, obeys two rules
at every point where creases meet inside the sheet.

**[Maekawa's theorem](https://en.wikipedia.org/wiki/Maekawa%27s_theorem):
the mountain folds and the valley folds at the point differ in number
by two.** It is named for Jun Maekawa. One thing follows at once: the
number of creases at a point is even.

**[Kawasaki's theorem](https://en.wikipedia.org/wiki/Kawasaki%27s_theorem):
go round the point and add up every other angle between creases, and
you get 180 degrees.** The angles you skipped add up to the other 180.
It is named for Toshikazu Kawasaki, and also called the Kawasaki–Justin
theorem.

<mini-workspace src="samples/post70/03-rules.pathogen" caption="The two kinds of point a waterbomb sheet has. At a unit's centre, two mountain folds and four valley folds meet. At a corner, where units meet, four mountain folds and two valley folds. Either way the two kinds are two apart, and the yellow angles add up to 180 degrees, as the blue ones do." code-open></mini-workspace>

A waterbomb sheet has only these two kinds of point. At a unit's
centre the angles go 45, 45, 90, 45, 45, 90, and every other one is
45 + 90 + 45. At a corner three units meet. The one drawn here has two
above it, side by side, and one below, whose mountain fold comes
straight up to it; about half the corners of a sheet are this one
upside down. The angles go 90, 90, 45, 45, 45, 45, and every other one is
90 + 45 + 45.

In this sample each point is written out by hand, as a table of the
creases that leave it:

```pathogen
// format-ignore
let centre = {
  name: 'the centre of a unit',
  at: Point(115, 105),
  creases: [
    { toward: 45, kind: 'valley' },
    { toward: 90, kind: 'mountain' },
    { toward: 135, kind: 'valley' },
    { toward: 225, kind: 'valley' },
    { toward: 270, kind: 'mountain' },
    { toward: 315, kind: 'valley' },
  ],
};
```

`// format-ignore` asks
[the formatter](/docs#syntax-keeping-code-as-you-wrote-it-format-ignore) to
leave the statement under it as written, which keeps a row of the table
on a line. The kit doesn't write points out. It finds them.

## The kit

Put the functions above in a [module](/docs#modules-modules), a file
that starts with `module;` and marks what other files may use with
`export`, and you have most of the kit. `parts/creases.pathogen` has
`crease`, `join`, `onSheet` and `lines`, with two changes: `join` stops
the program if two units give the same crease different kinds, and
`lines` is told where the sheet goes and how long a step is. It has
the styles, and a few small functions the programs need. The main
thing it adds is a function that finds every point where creases meet
and holds it to the two rules.

```pathogen
// parts/creases.pathogen
module;

export fn check(creases, sheet) {
  let points = {};
  for (fold in creases) {
    arrive(points, fold.start, fold.end, fold.kind);
    arrive(points, fold.end, fold.start, fold.kind);
  }
  let checked = [];
  for (here in Object.values(points)) {
    if (insidePaper(here.at, sheet) && !runsThrough(here)) {
      here.alternate = round(alternateAngles(here.directions));
      here.byCount = abs(here.mountains - here.valleys) == 2;
      here.byAngle = here.directions.length % 2 == 0 && here.alternate == 180;
      here.passes = here.byCount && here.byAngle;
      checked.push(here);
    }
  }
  return checked;
}
```

The first loop goes through the creases and adds each one to what is
known of the points at its two ends. `arrive` looks a point up by its
name, as `join` looked up a crease, and keeps a count for each kind of
fold:

```pathogen
fn arrive(points, point, other, kind) {
  let here = meeting(points, point);
  if (kind == 'mountain') {
    here.mountains = here.mountains + 1;
  }
  if (kind == 'valley') {
    here.valleys = here.valleys + 1;
  }
  here.directions.push(deg(atan2(other.y - point.y, other.x - point.x)));
}
```

`here` is what is known of one point, an object as a crease is:
`here.at` is where it is, `here.mountains` and `here.valleys` start at
0, and `here.directions` is a list of the directions its creases leave
in. `here.mountains = here.mountains + 1;` works out the right side
first, then
[stores the result under the same name](/docs#objects-writing-properties),
so the point's count of mountain folds goes up by one. The last line
works out the direction from this point to the crease's other end, in
degrees, and adds it to the list.

The second loop of `check` goes through the points.
[`Object.values`](/docs#objects-objectvaluesobj) gives the values of an
object as a list. Two kinds of point are passed over. One on the
paper's edge has no rules to obey. And one where only two pieces meet,
both of one kind and in opposite directions, isn't a meeting at all: it
is one crease in two pieces, running through. In the code, `&&` means
and, and `!` means not.

For each point that is left, the function writes down what it finds,
with the same `here.name = value`, which adds a name the object doesn't
have yet. `alternate` is the sum of every other angle, `byCount` and
`byAngle` say whether each rule holds, and `passes` is true when both
do. `byCount` is Maekawa's rule, from the two counts. Kawasaki's,
`byAngle`, needs two things: an even number of creases at the point, or
"every other angle" means nothing, and a sum of 180. This function adds
up every other angle:

```pathogen
fn alternateAngles(directions) {
  let inOrder = directions.sort();
  let sum = 0;
  for ([direction, index] in inOrder) {
    if (index % 2 == 0) {
      let next = index + 1 < inOrder.length ? inOrder[index + 1] : inOrder[0] + 360;
      sum = sum + next - direction;
    }
  }
  return sum;
}
```

[`sort()`](/docs#syntax-sort-sort-a-b) puts the directions in order
round the point. `for ([direction, index] in inOrder)` gives each one
with its place in the list, and the loop takes the angle from each
even-numbered direction to the one after it. The last direction's
neighbour is the first, a whole turn on.

`check` returns a list and stops nothing. Stopping is one more
function:

```pathogen
// parts/creases.pathogen
module;

export fn mustPass(checked) {
  for (here in checked) {
    let point = `the point ${here.at.x}, ${here.at.y} can't fold flat`;
    assert(here.byCount, `${point}: ${here.mountains} mountain and ${here.valleys} valley folds meet there, and the two numbers have to be 2 apart`);
    assert(here.byAngle, `${point}: every other angle round it adds up to ${here.alternate} degrees, and it has to be 180`);
  }
}
```

[`assert`](/docs#debug-assert) stops the program with a message when
its first value is false. The message is text in backticks, and each
`${ }` in it is replaced by a value. There is one `assert` for each
rule, so the message says which one was broken.

The unit has a module of its own, `parts/waterbomb.pathogen`, with
`unit` and `bricks` as they are above. It imports the one function it
needs from the kit:

```pathogen
import { crease } from "./creases.pathogen";
```

A second unit two steps square would be a second file like it, and the
kit wouldn't change.

## The table

The table is a [YAML](/docs#data-import-yaml) file, a list of named
values as plain text, with comments:

```yaml
# Sheets to fold, a row each.
#
# across: how many units side by side.
# down:   how many rows of units.
# width:  how wide the paper is, in millimetres. Its height
#         follows: a unit is as tall as it is wide.
sheets:
  - name: sampler
    across: 4
    down: 4
    width: 160

  - name: band
    across: 8
    down: 4
    width: 240
```

A row says how many units and how wide the paper. The kit's
`sheetNamed` finds a row by its name and works the rest out: the sheet
is twice as many steps wide as it has units across, a step is the
paper's width divided by that, and the paper's height follows. For
`sampler` that is 8 steps of 20, on paper 160 square.

It also refuses a row it can't use. `across: 4.5` stops the program
with *sampler: across is 4.5. Write a whole number above 0, digits
alone and no quotes, as in across: 4*. A row with no `down` gets
*sampler: the row has no down*, and a name the table doesn't have gets
a message that lists the names it does have.

## The sheet

<mini-workspace src="samples/post70/04-waterbomb/main.pathogen" caption="The sampler: four units across and four rows, on paper 160 square. The files are in the panel's menu, and check.pathogen is the second program: open it there and the preview follows." code-open></mini-workspace>

With a kit, a unit and a table, the program is short. It imports the
three, finds its row, builds the pattern and checks it:

```pathogen
import * as kit from "./parts/creases.pathogen";
import * as waterbomb from "./parts/waterbomb.pathogen";
import table from "./data/sheets.yaml";

let sheet = kit.sheetNamed(table.sheets, 'sampler');

// The units, laid like bricks, as one list of creases on
// the sheet.
let units = waterbomb.bricks(sheet.across, sheet.down);
let pattern = kit.onSheet(kit.join(units), sheet);

// No drawing unless every point inside the sheet passes.
kit.mustPass(kit.check(pattern, sheet));
```

`import * as kit` brings in everything the kit exports under one name,
so `kit.check` is the kit's `check`, and `waterbomb.bricks` is the
unit module's `bricks`. `table` is the whole YAML file, and
`table.sheets` its list of rows.

Then it draws: the paper first, then a layer for each kind of fold,
each given its look by the kit.

```pathogen
// The paper first, so the folds are drawn on it. Its black
// outline is the paper's edge.
let paper = PathLayer('paper') << kit.paperStyle;
let valley = PathLayer('valley') << kit.valleyStyle;
let mountain = PathLayer('mountain') << kit.mountainStyle;

paper.apply {
  kit.outline(at, sheet);
}

valley.apply {
  kit.lines(pattern, 'valley', at, sheet.step);
}
```

`<<` gives a layer a [style](/docs#syntax-style-blocks), and the kit
exports three. `at` is the sheet's top left corner, 20 in from the
page's. `kit.outline` draws the sheet as one rectangle, which runs
along every crease of the kind `'edge'`. To draw the other sheet,
change `'sampler'` to `'band'`. To fold a sheet of your own, add a row.

### When a rule is broken

The embeds on this page show a sample and can't be edited. Press
**Open in Playground** on the one above and you have the whole project
as a workspace of your own, and the rest of this post is things to try
in it.

Open `parts/waterbomb.pathogen` and, in `unit`, change the mountain
fold through the centre to a valley fold: the first `'mountain'`
becomes `'valley'`. The preview keeps the last drawing, faded, under
the words "Stale preview", and the error panel says:

```text
parts/creases.pathogen
Line 231: assertion failed: the point 1, 1 can't fold flat: 0 mountain and 6 valley folds meet there, and the two numbers have to be 2 apart
called from main.pathogen line 15
```

The point 1, 1 is the first unit's centre, where six valley folds now
meet. Six and none are six apart, so Maekawa's rule is broken. The
angles haven't changed, and Kawasaki's still holds there.

## A check you can look at

A message names the first point that fails. It doesn't show you the
rest, and where a pattern fails says a lot about why.

`check.pathogen` builds the same sheet and calls `kit.check` without
`kit.mustPass`, so nothing stops it. Then it draws every point that was
checked: a green dot where both rules pass, an orange ring where one
doesn't.

```pathogen
let checked = kit.check(pattern, sheet);
let failed = checked.filter() {|here|
  return !here.passes;
};
```

[`filter`](/docs#syntax-filter-item-filter-item-index-arrayref) keeps the items of a list for which its
block returns true. The block's value is named between the bars, `here`,
and `!here.passes` is true for a point that doesn't pass.

With the kit as it is, the sheet is 35 green dots. Put the unit right
again and make a different mistake: in `bricks`, change
`let moved = row % 2;` to `let moved = 0;`, so that the units are
stacked in columns.

![The same workspace with parts/waterbomb.pathogen open in a second tab of the editor, its line 46, "let moved = 0;", highlighted in the bricks function, and check chosen on the chip beside the preview's zoom controls. The preview shows the sheet in grey with its units stacked in columns. A small green dot sits on each of the sixteen units' centres. An orange ring sits on every point along the three lines between rows, seven to a line. Under the sheet: "37 points inside the sheet. 21 of them break a rule. At 2, 2: 4 mountain and 4 valley folds; every other angle adds up to 180°." Three small red dots mark an error in the other program: one on the chip, one on main.pathogen in the file tree and one on creases.pathogen](images/a-crease-pattern-that-checks-itself-check.png "Units stacked in columns. Every unit's centre passes. Every point where rows meet fails.")

Every unit is right: each centre has its dot. Every point between two
rows has a ring. At 2, 2 four units' corners meet, with four mountain
folds and four valley folds, which are none apart. The picture says the
units are fine and the way they are laid is not, which the first
message alone would not have.

The three red dots in the picture are the workspace reporting on the
other program. `main.pathogen` refuses this sheet, as it should, and
the dot on the chip says a program you aren't looking at has an error.
The dots in the tree say where: on `main.pathogen`, and on the kit file
whose `assert` stopped it.

This is the second program of the workspace, and it costs nothing to
keep. It imports the same kit and the same table as `main.pathogen`,
and the chip beside the preview's zoom controls chooses which of the
two is drawn.

## Watch it fold

Passing both rules at every point means neither rule stands in the way
of a flat fold. To see this sheet fold, without paper,
[Origami Simulator](https://origamisimulator.org/) will fold it. It
runs in a browser, it is open source, and Amanda Ghassaei wrote it.
[Its page](https://github.com/amandaghassaei/OrigamiSimulator) says it
simulates how any crease pattern will fold, by trying to fold every
crease at once.

It reads a crease pattern from an SVG file, and tells the kinds apart
by the colour of its line: pure red is a mountain fold, pure blue is a
valley fold, and black is the paper's edge. Those are the three colours
in the kit's styles, and the reason they are so plain:

```pathogen
// parts/creases.pathogen
module;

export const mountainStyle = #{
  fill: none;
  stroke: #ff0000;
  stroke-width: 1.5;
  stroke-dasharray: 10 3 2 3 2 3;
  stroke-linecap: round;
};
```

The dashes and their round ends are for a person, and so is the pale
fill in the paper's own style. The simulator tells the kinds apart by
colour and ignores the dashes.

So the hand-off is three steps:

1. In your workspace, put `bricks` back as it was if you changed it,
   and choose **main** on the chip beside the preview's zoom controls:
   Export takes the program the preview shows. Open the `⋮` menu and
   choose **Export**, with **SVG** as the format. Open **Advanced
   Export Settings**, turn on
   [**Drawing only**](/docs#exporting-drawing-only), so that the file
   holds the three layers and nothing else, and press **Download**. In
   a workspace named Waterbomb the file is `waterbomb--main.svg`.
2. In Origami Simulator, choose **File**, then **Import…**, and pick the
   file. Press **Import SVG** in the dialog that follows.
3. Drag the **Fold Percent** slider.

![A recording of Origami Simulator. Its SVG Import Settings dialog is open and Import SVG is pressed. The sheet appears in pink, part folded. The Pattern tab shows the sheet as the simulator read it: a black square, red lines in a grid and blue diagonals. Then the Simulation tab again, where the Fold Percent slider is dragged to Flat, and the sheet lies flat, and then slowly toward Folded: the sheet buckles into rows of small peaks, curls, and at 96 percent lies gathered almost flat, a narrow pleated strip](images/a-crease-pattern-that-checks-itself-fold.mp4 "The sampler in Origami Simulator, by Amanda Ghassaei: imported, shown as the pattern it read, and folded with the simulator's own slider. It read all 64 valley folds. It counts fewer mountain folds than the program drew, 66 for 80, because it joins pieces that run straight on.")

On the way the sheet buckles into rows of peaks and curls. The paper
cited above calls this pattern a **corrugation**. Near the end of the
slider it lies gathered, a narrow strip of pleats.

The simulator's page mentions no check of the two rules. It folds what
it is given and shows what happens. So the two answer different
questions: the kit says whether any point breaks a rule, and the
simulator shows this one sheet folding, here as far as 96 percent.

## Change it

- **Another sheet.** Add a row to `data/sheets.yaml` and name it in
  `main.pathogen`. `across: 8` and `down: 4` on paper 240 wide is the
  `band` row.
- **The other side.** In `unit`, swap `'mountain'` and `'valley'`
  everywhere. Every point still passes, and you have the same sheet
  seen from behind, which is how
  [the paper cited above](https://archive.bridgesmathart.org/2021/bridges2021-225.html)
  draws it.
- **A different look.** The three styles are at the top of the kit. If
  the file is going to the simulator, keep the three colours.
- **Break the other rule.** Both mistakes above break Maekawa's rule
  and leave the angles alone. In `unit`, change the line that makes
  `corner` so that one of the four valley folds ends at the middle of
  a side:

  ```pathogen
  let corner = Point(centre.x + stepX, stepX == 1 && stepY == -1 ? centre.y : centre.y + stepY);
  ```

  The program stops at 1, 1, where two mountain folds and four valley
  folds still meet, and *every other angle round it adds up to 135
  degrees, and it has to be 180*.
- **A second unit.** Write it in a file of its own, as a function that
  returns a list of creases, two steps square, with each side in pieces
  a step long. The kit will join it, check it and draw it. Expect rings
  at first, or a message that two units disagree about a crease.

## Still missing

- **Nothing here proves a sheet folds flat.** The two rules are about
  one point at a time, and even one point can pass both and not fold
  flat: Maekawa's rule
  [doesn't settle that by itself](https://en.wikipedia.org/wiki/Maekawa%27s_theorem),
  and Kawasaki's says nothing of which crease is a mountain. A pattern
  can also pass both at every point and still
  have no way to fold flat as a whole, and
  [deciding that for a whole pattern](https://en.wikipedia.org/wiki/Kawasaki%27s_theorem)
  is one of the problems computer scientists class as hard. The kit
  checks two things at each point, and the simulator shows one sheet
  folding. A sheet of paper is still the last check.
- **The pattern can't be written out as a FOLD file.** A program draws,
  and a drawing is all it can write.
  [FOLD](https://edemaine.github.io/fold/doc/spec.html) is a file
  format for origami models, and its keys are what this kit already
  has: the coordinates of each point, the two points of each crease,
  and a letter for each crease's kind.
  [Part 4 of the first series](/blog/files-other-tools-write) read one.
  The SVG file gets the pattern into the simulator, and the simulator's
  File menu can save it as FOLD from there.
- **One unit.** The kit is written for a unit two steps square, and has
  been tried with one. Units whose creases aren't at whole steps, or that
  don't lie on a square grid at all, would need `join` to compare
  points some other way, and `check` rounds its sum of angles to a
  whole degree, which is exact here and wouldn't be there.
- **Millimetres, again.** The numbers are millimetres only by
  agreement, and
  a file exported with Drawing only gives its size in plain numbers. A
  plotter's or a cutter's software has to be told what they are.

[The last post in this series](/blog/a-route-on-the-wall) leaves the
workshop: a route, drawn to hang on a wall.
