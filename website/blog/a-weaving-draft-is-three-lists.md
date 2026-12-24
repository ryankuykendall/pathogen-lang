---
title: "A Weaving Draft Is Three Lists"
slug: a-weaving-draft-is-three-lists
date: 2026-12-21
description: "A handweaver's sampler from three kinds of file: a module that lays out a weaving draft and works out its cloth, a YAML file that holds the draft as three short lists, and a CSV list of yarn colours. Change the yarn list and the same twill comes out as houndstooth."
series: "A Kit and a Table"
seriesPart: 2
---

<!--
  Screenshots (project-docs/modules-articles/b2/shoot-a-weaving-draft.ts takes
  both, light and dark; take them again when the file tree, the program list's
  chip or the editor's CSV view change, and when the third sample's two pages,
  its twill.yaml or its houndstooth.csv change, since they are in the pictures):
  - images/a-weaving-draft-is-three-lists-files.png: the third sample as a
    workspace named "Twill sampler", main.pathogen open, the tree showing every
    file.
  - …-yarns.png: the same workspace with data/houndstooth.csv open in the
    editor and the houndstooth page in the preview.
  The draft is a textbook structure and written by us. It is checked by
  arithmetic, not copied from a file: b2/check-drafts.ts asks the kit for each
  cloth through a small program and compares it with the rule written a second
  time, then checks what the pages the post links say such a cloth does (over
  two and under two; a diagonal; four dark and four light for houndstooth).
  Every page the post quotes or leans on is listed at the top of that script,
  with the words read there on 2026-12-16; what the post says about weaving
  with no page behind it is listed there too, as our own. The kit and the draft
  file are edited in samples/post65/03-sampler and copied to 02-draft by
  b2/copy-kit.ts, which also writes houndstooth.pathogen from main.pathogen.
  Each compiler message quoted below was produced from the post's samples,
  changed as the post says: b2/quoted-messages.ts prints them again, and
  compiles the sheet for each change the post tells a reader to make.
-->

*Part 2 of A Kit and a Table — a weaver's sampler, from a module, a
draft of three lists and a list of yarns.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. **A Weaving Draft Is Three Lists** (this post) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post assumes you can write an `import`
> ([Move a Function into a Module](/blog/move-a-function-into-a-module)),
> have imported a YAML file and a CSV file
> ([The Table Says Where](/blog/the-table-says-where)), and have given a
> [layer](/docs#layers-layers) a style. You don't need to weave: the post
> explains each weaving term it uses. The references are
> [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of drawing
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit.
[Part 1](/blog/one-chord-box-twelve-keys) was a guitar teacher's. This
one is a handweaver's.

## The chore

Before a weaver puts a thread on a loom, the cloth is planned as a
diagram of small grids. The plan is called a draft. It says which
threads the loom will lift together and in what order, and from that
you can work out, square by square, what the cloth will look like.

Working it out is the chore. The cloth's picture is a few hundred
squares, each one filled or left by following a rule across the other
grids. Try the same loom set-up with another order of the pedals and it
is a few hundred squares again. Try it in two colours of yarn and the
picture changes everywhere.

Weavers have software for drafts. What a short program adds is the
sheet you want to look at: one set-up woven four ways, side by side, and
the same sheet again in another order of colours, from one changed
line. The draft itself turns out to be three short lists.

## The project's files

This is where the post ends up: one workspace, seven files.

![The playground with a workspace named "Twill sampler". The file tree lists a data folder with houndstooth.csv, twill.yaml and yarns.csv, a parts folder with draft.pathogen, then houndstooth.pathogen and main.pathogen, and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows a page headed "A 2/2 twill, treadled four ways" with four weaving drafts named Straight, Reversed, Point and Broken, each with its cloth in dark blue and tan. A chip under the preview reads "main"](images/a-weaving-draft-is-three-lists-files.png "The whole project: a kit, a draft, two yarn lists, and two programs that each draw a sheet.")

- **`parts/draft.pathogen` is the kit:** the functions that lay a draft
  out and work out its cloth.
- **`data/twill.yaml` is the draft,** as three lists a weaver could
  write on the back of an envelope.
- **`data/yarns.csv` and `data/houndstooth.csv` are yarn lists:** which
  colour each thread is.
- **The two programs each draw a sheet.** They are the same program but
  for one line. `pathogen.json` lists them; the workspace writes it.

The sections below build these one at a time, starting with the rule
and no kit at all.

## What to know first

- **Warp and weft.** The warp is the set of threads stretched on the
  loom; in a draft they run down the page. The weft is the thread woven
  across them, over some and under others. One warp thread is called an
  *end*, and one pass of the weft a *pick*
  ([Warp and weft](https://en.wikipedia.org/wiki/Warp_and_weft) on
  Wikipedia has both words).
- **Shafts and treadles.** A shaft is a frame that lifts some of the
  warp threads at once, and each warp thread goes through one shaft. A
  treadle is a pedal, and pressing it lifts the shafts it is tied to.
  The weft passes under the lifted threads and over the rest.
- **These drafts are for a loom whose shafts rise.** On some looms a
  treadle makes its shafts sink instead. A draft says which kind it is
  for by the marks in it: rings for shafts that rise, crosses for
  shafts that sink
  ([Schacht Spindle's guide to drafts](https://schachtspindle.com/blogs/faqs/what-is-a-weaving-draft-and-how-do-i-use-it)).
  The kit draws rings.
- **Weavers count from 1, and a list counts from 0.** Shafts and
  treadles are numbered 1, 2, 3, 4, and the lists below hold those
  numbers. The first entry of a list is entry 0, so the code looks up
  treadle 1 as `tieUp[treadle - 1]`, and counts warp threads and picks
  from 0 as well.
- **Lines and lettering reach the page in two ways,** as in part 1. A
  kit function that draws lines draws into whichever path layer the
  program has open. Lettering is always placed by the program: the kit
  hands back a [text block](/docs#text-block-textblock), and `drawTo`
  puts it in a text layer.

## The rule

Here is the whole idea in one file, with no kit and no data file yet.
Three lists, one function, and two loops that draw.

<mini-workspace src="samples/post65/01-rule.pathogen" caption="Sixteen threads each way of one cloth. The dark threads are the warp, running down; the light ones are the weft, running across." code-open></mini-workspace>

The three lists are the draft:

- **`threading`:** the shaft each warp thread goes through. `[1, 2, 3, 4]`
  is one repeat: the first thread on shaft 1, the next on shaft 2, and
  after shaft 4 it starts again.
- **`tieUp`:** one list for each treadle, holding the shafts it lifts.
  The first treadle lifts shafts 1 and 2.
- **`treadling`:** the treadle pressed for each pick. `[1, 2, 3, 4]`
  presses them in order, and starts again.

The rule is `warpShows`. For one warp thread at one pick, it finds the
thread's shaft and the pick's treadle, then looks for the shaft among
those the treadle lifts. Where the shaft is lifted, the weft passed
under that thread, so the warp shows. Everywhere else the weft crossed
over it, so the weft shows. `% threading.length` is what makes a list
repeat: the fifth thread, thread 4 when counting from 0, uses the
list's first entry again.

This cloth is a twill, a weave with diagonal lines. More exactly it is
a 2/2 twill: every thread goes over two and under two. The tie-up is
the one Gist Yarn's
[guide to twill](https://www.gistyarn.com/blogs/how-to-weave/basic-weave-structures-twill)
gives for it, "lifting, in sequence, shafts 1+2, 2+3, 3+4, and 1+4".
Each treadle lifts two shafts of the four, and each lifts the pair one
along from the last, which is what moves the pattern one thread over at
every pick and makes the diagonal.

## One draft

The second sample moves the rule into a kit and the lists into a file,
and draws the draft the way a weaver would. The kit,
`parts/draft.pathogen`, and the draft file, `data/twill.yaml`, are the
sample's other two files: click `main.pathogen` over the code to open
the list.

<mini-workspace src="samples/post65/02-draft/main.pathogen" caption="One draft. Read the threading from the right: the first warp thread is the column nearest the tie-up, on shaft 1, the bottom row." code-open></mini-workspace>

A draft has four parts, and the drawing names them:

- **The threading,** across the top, says which shaft each warp thread
  is on: one column for each thread, one row for each shaft.
- **The tie-up,** the small square at the top right, says which shafts
  each treadle lifts: one column for each treadle.
- **The treadling,** down the right side, says which treadle is pressed
  for each pick: one row for each pick.
- **The drawdown,** the large square, is the picture of the cloth.

Gist Yarn's
[How to Read a Weaving Draft](https://www.gistyarn.com/blogs/how-to-weave/how-to-read-a-weaving-draft)
shows the same layout, and the drafts here follow its reading order:
the threading from the right, the treadling from the top.

Look along the top row of the cloth. The first pick presses treadle 1,
which lifts shafts 1 and 2, so the threads on those two shafts show
dark, and the weft covers the two after them. The next pick lifts
shafts 2 and 3, and the dark pair has moved one thread to the left.

### The draft file

`data/twill.yaml` holds the three lists. It has four treadlings, each
with a name; this sample draws the first, and the next one draws all
four.

```yaml
# A 2/2 twill on four shafts, written for a loom whose shafts
# rise.
name: A 2/2 twill, treadled four ways
shafts: 4

# The shaft each warp thread goes through, in the order the
# loom is threaded. This is one repeat.
threading: [1, 2, 3, 4]

# One list for each treadle: the shafts it lifts.
tieUp:
  - [1, 2]
  - [2, 3]
  - [3, 4]
  - [1, 4]

# Four ways to treadle it. Each treadling is the treadle
# pressed for each pick, the weft's pass across: one repeat.
treadlings:
  - name: Straight
    treadling: [1, 2, 3, 4]
  - name: Reversed
    treadling: [4, 3, 2, 1]
  - name: Point
    treadling: [1, 2, 3, 4, 3, 2]
  - name: Broken
    treadling: [1, 2, 4, 3]
```

The program picks one and asks the kit for a draft:

```pathogen
let draft = kit.draftOf(twill, twill.treadlings[0]);
kit.check(draft);
```

### What the kit holds

`draftOf` puts the file's threading and tie-up together with one of its
treadlings. The result is a draft: three lists, the number of shafts
and a name. Every other function in the kit takes one.

The rule is the function from the first sample, now reading its lists
from the draft it is handed:

```pathogen
// parts/draft.pathogen
module;

export fn warpShows(draft, end, pick) {
  let shaft = draft.threading[end % draft.threading.length];
  let treadle = draft.treadling[pick % draft.treadling.length];
  for (lifted in draft.tieUp[treadle - 1]) {
    if (lifted == shaft) {
      return true;
    }
  }
  return false;
}
```

`export` is what lets a program use a function, and a function without
it is the kit's own ([Modules](/docs#modules-modules)).

### The three lists have to agree

A draft is typed by a person, and its lists can disagree: a thread on
shaft 5 of a loom with four. `check` stops the program with a sentence
about the draft when they do. It leans on a helper that asks whether a
value is a shaft the loom has:

```pathogen
// parts/draft.pathogen
module;

fn isShaft(draft, shaft) {
  return isInteger(shaft) && shaft >= 1 && shaft <= draft.shafts;
}
```

[`isInteger`](/docs#stdlib-type-tests) is the whole-number relation of
the `isNumber` in [part 1](/blog/one-chord-box-twelve-keys): it answers
`true` or `false` for any value, so a gap in the list or a word in it
gets the same sentence as a shaft that is too high.

Change the file's threading to `[1, 2, 3, 5]` and the program stops, by
an [`assert`](/docs#debug-assert), with the kit's words:

```text
Error: parts/draft.pathogen line 68, col 5: assertion failed: the threading names shaft 5, and the loom has shafts 1 to 4
  called from main.pathogen line 24
```

### Lines are drawn, lettering is placed

The kit draws each part of the draft into the layer the program has
open:

| Function | Draws | The program's layer |
|---|---|---|
| `grids` | the squares of the threading, the tie-up and the treadling, and a frame for the cloth | `lines` |
| `marks` | a black square for each thread's shaft and each pick's treadle | `ink` |
| `rings` | a ring in the tie-up where a treadle lifts a shaft | `rings` |
| `cloth` | the threads of one colour | one layer for each colour |

Each takes `at`, the draft's top left corner, and the draft. The first
three also take `size`, which says how much cloth to show: the number
of ends and of picks. The kit keeps the layout to itself: a thread's
square is 6 wide, the parts sit 8 apart, the first warp thread is the
column nearest the tie-up, and shaft 1 is the row nearest the cloth. A
program never works out where a square goes.

The parts' names and the numbers beside the shafts and over the
treadles are lettering, so each comes back as a text block for the
program to place:

```pathogen
small.apply {
  kit.partNames(draft, size).drawTo(at.x, at.y);
}

digits.apply {
  kit.numbers(draft, size).drawTo(at.x, at.y);
}
```

### The cloth, a colour at a time

A layer has one fill, so the cloth is drawn one colour at a time: a
layer for the dark threads and a layer for the light. Two things come
from the kit first. `kit.colours(yarns, size)` works out the colour of
every thread, as a list for the warp and a list for the weft; the
program keeps it as `colours`. `kit.palette(yarns)` gives each colour
once. Then the program makes a layer for each colour and asks the kit
for that colour's threads:

```pathogen
for (yarn in kit.palette(yarns)) {
  let yarnLayer = PathLayer(`yarn-${yarn.name}`) #{
    fill: ${yarn.colour};
    stroke: none;
  };
  cloth.append(yarnLayer);
  yarnLayer.apply {
    kit.cloth(at, draft, colours, yarn.colour);
  }
}
```

`kit.cloth` walks every square, asks `warpShows`, and draws the square
only when the thread on top is the colour it was asked for. A warp
thread is drawn upright and a weft thread lying across, each a hair
narrower than its square, which is what makes the picture read as
threads.

In this sample the yarns are two rows written in the program: every warp
thread dark, every weft thread light.

```pathogen
// format-ignore
let yarns = [
  { part: 'warp', count: 1, colour: '#27364f', name: 'indigo' },
  { part: 'weft', count: 1, colour: '#d9c8a0', name: 'flax' },
];
```

The comment `// format-ignore` is there for **Format Document**, which
tidies a file's spacing and line breaks. It would write each of those
rows over six lines, a key to a line, and they would stop reading as
rows. The comment tells it to leave the next statement as typed
([Keeping code as you wrote it](/docs#syntax-keeping-code-as-you-wrote-it-format-ignore)).
The next sample moves the rows out of the program.

## The yarn list

A weaver plans colour as an order: so many threads of this, then so
many of that, and repeat. That is a table with a row for each run, and
the weaver's side of this project is a CSV file:

```text
part,count,colour,name
warp,1,#27364f,indigo
weft,1,#d9c8a0,flax
```

- **`part`** is `warp` or `weft`.
- **`count`** is how many threads in a row are this colour.
- **`colour`** is the colour, and **`name`** what the layer is called.

Each part's rows repeat for as long as the cloth goes on. Here that is
one dark thread, again and again, in the warp, and one light in the
weft.

The program says what each column holds when it imports the file:

```pathogen
import yarns from "./data/yarns.csv" with {
  columns: [
    { key: "part", type: String },
    { key: "count", type: Integer },
    { key: "colour", type: String },
    { key: "name", type: String }
  ]
};
```

It doesn't have to: left alone, the import reads each column's type
from its cells. [Declaring the columns](/docs#data-import-declaring-the-columns)
is worth the extra lines for a file somebody else will edit, because a
mistake is then reported where it was made. Type `all` in place of the
first `1`, and the import stops and names the cell:

```text
Error: data/yarns.csv line 2, col 6: all in count isn't a whole number. Fix the cell, or empty it.
  imported from main.pathogen line 5
```

Without the declaration, one word turns the whole `count` column into
text, the digits included, and nothing complains until the kit goes to
use a count. The kit does check, with `isInteger` again, so the program
still stops:

```text
Error: parts/draft.pathogen line 179, col 7: assertion failed: the yarn list needs a whole number of threads for indigo
  called from main.pathogen line 32
```

That message points at the kit, which isn't where the mistake is. And
it names indigo only because indigo is the first row: with every count
turned to text, the first row fails wherever the word was typed. The
declared import pointed at the cell.

## The finished project

The third sample is the sampler: the file's one threading, woven all
four ways, each as a full draft.

<mini-workspace src="samples/post65/03-sampler/main.pathogen" caption="One threading, four ways of treadling it: only the column down the right of each draft differs. Open houndstooth.pathogen in the file list for the same sheet in other yarns." code-open></mini-workspace>

### The sheet

`kit.sampler` makes a draft for each treadling in the file, checks it,
and gives it a place on the page: two to a row, each row centred. The
program draws them with one loop for each layer:

```pathogen
lines.apply {
  for (draft in drafts) {
    kit.grids(draft.at, draft, size);
  }
}
```

The four cloths differ by one short list each:

| Treadling | The list | The cloth |
|---|---|---|
| Straight | `[1, 2, 3, 4]` | a diagonal: each pick is the one before, moved one thread along |
| Reversed | `[4, 3, 2, 1]` | the diagonal leaning the other way |
| Point | `[1, 2, 3, 4, 3, 2]` | a zigzag: the diagonal climbs, turns at the point and comes back |
| Broken | `[1, 2, 4, 3]` | the diagonal broken into short pieces: the order skips where it turns |

"Point" and "broken" are weavers' names for these orders. Handwoven
magazine's
[twill glossary](https://handwovenmagazine.com/refresh-your-weaving-knowledge-with-this-twill-glossary)
defines point twill as orders that "progress through the shafts (or
treadles) to the last and then reverse and return to the first", and
broken twill as orders that skip at their reversing points, "breaking
the twill diagonals".

### Houndstooth, from the yarn list

The sample holds a second program, `houndstooth.pathogen`. To see its
sheet, click `main.pathogen` over the sampler's code and choose
`houndstooth.pathogen` from the list: the preview changes to it.

It is `main.pathogen` with one line changed, the line that names the
yarn list: `"./data/yarns.csv"` has become `"./data/houndstooth.csv"`.
And that list is four rows:

```text
part,count,colour,name
warp,4,#27364f,indigo
warp,4,#d9c8a0,flax
weft,4,#27364f,indigo
weft,4,#d9c8a0,flax
```

Four dark threads then four light, in the warp and in the weft. Nothing
about the weave changed: the threading, the tie-up and the four
treadlings are the same file. Under the straight treadling the cloth is
now houndstooth, the check with the pointed teeth. That is the
traditional recipe, as
[Wikipedia's article on it](https://en.wikipedia.org/wiki/Houndstooth)
gives it: "alternating bands of four dark and four light threads" in
both directions, "woven in a simple 2:2 twill". The reversed treadling
weaves the same check upside down, and Point and Broken turn the same
yarns into figures of their own.

![The same workspace with data/houndstooth.csv open in a second tab of the editor: a header row, "part,count,colour,name", and four rows, warp 4 indigo, warp 4 flax, weft 4 indigo, weft 4 flax, each with its colour's code. The preview beside it shows the sheet of four drafts with the cloth in four-thread bands of dark blue and tan: Straight and Reversed are houndstooth checks, one the other upside down, and Point and Broken are larger figures. A chip under the preview reads "houndstooth"](images/a-weaving-draft-is-three-lists-yarns.png "A yarn list a weaver edits, beside the cloth it makes. The weave is the same as before; only the colours' order changed.")

With two programs in a workspace, the
[program list](/docs#workspace-files-the-preview-and-the-program-list)
shows each one's sheet, and editing the kit or the draft redraws both.

## A new cloth from a changed list

Click **Open in Playground** under the last sample. The New Workspace
page lists six files in two folders: the kit, the draft, the two yarn
lists and the two programs. The workspace it makes has all of them, and
a `pathogen.json` that names the two programs.

Now change one list in `data/twill.yaml`. Make the threading a point
too:

```yaml
threading: [1, 2, 3, 4, 3, 2]
```

All four drafts redraw. Under the Point treadling, the cloth turns into
diamonds. The treadling there is now the same list as the threading,
which weavers call "tromp as writ", treadle as written; Handwoven's
[note on the phrase](https://handwovenmagazine.com/tromp-as-writ/) says
what to expect: "the design will be symmetrical along the diagonal".
Under the Straight treadling the same threading gives what the twill
glossary calls "a horizontal zigzag design".

Other changes are as small:

- **Another colour order** is rows in a yarn list. Change each `4` to a
  `2` for a figure half the size.
- **Another weave on four shafts** is the `tieUp`. Give it two
  treadles, `[1, 3]` and `[2, 4]`, and replace the four treadlings with
  one, named as you like, with a `treadling` of `[1, 2]`. The cloth is
  plain weave, over one and under one.
- **More shafts** is `shafts`, longer lists, and nothing in the kit. The
  kit's `check` tells you when a list names a shaft or a treadle the
  draft doesn't have: press a fifth treadle in the Broken treadling,
  and the message is `Broken presses treadle 5, and the tie-up has
  treadles 1 to 4`.
- **More cloth** is `size` in the program, the number of ends and picks
  each draft shows. The page's own size is the program's too, so make
  its `ViewBox` and its `page` line larger to match.
- **Bigger squares** are `cell` and `space` at the top of the kit.

## Still missing

The file format weaving programs share is WIF, and Pathogen doesn't
read it. WIF, the Weaving Information File, is a format of its own:
Handwoven
[describes it](https://handwovenmagazine.com/ever-wonder-what-wifs-are-good-for/)
as "a non-proprietary file format for weaving drafts" that lets one
program open a draft made in another. It is text, and none of the kinds
of text Pathogen imports, so a draft you find has to be retyped as the
three lists above. There are plenty to find:
[Handweaving.net](https://handweaving.net/) holds "over 75,000 weaving
drafts", by
[Handwoven's count](https://handwovenmagazine.com/handweaving-net-from-the-beginning-and-into-the-future/)
in 2022.

A drawdown here is a diagram, not a picture of finished cloth. Every
thread is drawn as wide as every other, on a square grid. It shows
which thread is on top, and nothing about how a yarn of a given
thickness will look.

Nothing on the sheet can be dragged. Trying a colour is editing a row
and looking, which is quick, but it isn't a slider.

The kit knows one kind of draft: a threading, a tie-up and a treadling,
for a loom with treadles whose shafts rise. A draft written any other
way isn't covered.

Next in the series:
[A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list), a
cross-stitch chart drawn from a list of threads.

[Modules](/docs#modules-modules) has every rule for a kit, and
[Data Imports](/docs#data-import-data-imports) every rule for a table.
