---
title: "One Chord Box, Twelve Keys"
slug: one-chord-box-twelve-keys
date: 2026-12-20
description: "A guitar teacher's worksheet from three kinds of file: a module that draws a chord box, a JSON table of chord shapes, and a YAML table of tunings. One line picks the shape, and the page shows it in all twelve keys, each box named by arithmetic."
series: "A Kit and a Table"
seriesPart: 1
seriesDescription: "Real jobs done with a project of several files: a module of drawing functions for a craft, and a data file a person edits that says what to draw. Each project opens whole in the playground."
---

<!--
  Screenshots (project-docs/modules-articles/b1/shoot-one-chord-box.ts takes
  both, light and dark; take them again when the file tree, the program list's
  chip or the editor's JSON view change, and when the third sample's page or
  its chords.json change, since both are in the pictures):
  - images/one-chord-box-twelve-keys-files.png: the third sample as a workspace
    named "Twelve keys", main.pathogen open, the tree showing every file.
  - …-table.png: the same workspace with data/chords.json open in the editor
    and the page it draws in the preview.
  The chord shapes are common knowledge and written by us. They are checked by
  arithmetic, not copied from a source: b1/check-chords.ts works out the notes
  each shape sounds, at every fret, and compares them with the chord it is
  named for. The tunings are checked there against the Wikipedia pages the
  post links. The kit and the tables are edited in samples/post64/03-twelve-keys
  and copied to the other samples by b1/copy-kit.ts, which also writes
  minor.pathogen, power.pathogen and ukulele.pathogen from main.pathogen.
  Each compiler message quoted below was produced from the post's samples,
  changed as the post says: b1/quoted-messages.ts prints them again, and
  compiles the page for the row the post tells a reader to add.
-->

*Part 1 of A Kit and a Table — a guitar teacher's worksheet, from a
module, two tables and one line.*

> **Series: A Kit and a Table**
> 1. **One Chord Box, Twelve Keys** (this post) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. [A Route on the Wall](/blog/a-route-on-the-wall) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post assumes you can write an `import`
> ([Move a Function into a Module](/blog/move-a-function-into-a-module)),
> have imported a data file
> ([The Table Says Where](/blog/the-table-says-where)), and have given a
> [layer](/docs#layers-layers) a style. You don't need to play the guitar:
> the post explains each musical term it uses. The references are
> [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

The [first series](/blog/move-a-function-into-a-module) showed that a
program can be a folder: modules, data files, a font, a drawing. This
series uses that for real jobs. Each post takes one craft and builds the
same two things:

- **a kit:** a module of drawing
  [functions](/docs#syntax-functions) for the craft, written once;
- **a table:** a data file that says what to draw, which a person who
  doesn't program can edit.

The first job is a music teacher's.

## The chore

A guitar teacher hands out chord diagrams: small grids that show where
the fingers go. A student who has learned one chord needs to see the
same hand shape again starting from another note, then from each of the
twelve notes there are (musicians say "in all twelve keys"), then on a
guitar tuned another way. Each of those is the same little drawing with
something moved. In a drawing program, or in a table in a word
processor, each one is drawn again by hand.

The drawing is regular enough to work out. A shape is a fret for each
string. A key is one number more. By the end of this post, a page of
twelve diagrams comes from one line of a program, and a page for another
chord from changing that line.

## The project's files

This is where the post ends up: one workspace, eight files.

![The playground with a workspace named "Twelve keys". The file tree lists a data folder with chords.json and tunings.yaml, a parts folder with fretboard.pathogen, then main.pathogen, minor.pathogen, power.pathogen and ukulele.pathogen, and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows a page headed "The E-shape major chord in twelve keys" with twelve chord boxes, named F to E. A chip under the preview reads "main"](images/one-chord-box-twelve-keys-files.png "The whole project: a kit, two tables, and four programs that each draw a page.")

- **`parts/fretboard.pathogen` is the kit:** the functions that draw a
  chord diagram and work out a chord's name.
- **`data/chords.json` and `data/tunings.yaml` are the tables:** the
  chord shapes, and what each string of an instrument is tuned to.
- **The four programs each draw a page.** They are the same program but
  for one line. `pathogen.json` lists them; the workspace writes it.

The sections below build these one at a time, starting with the kit and
one chord.

## What to know first

- **A chord box** is the diagram's usual name. Strings run down the
  page, in the order they sit on the neck; on a guitar that puts the
  lowest-sounding string on the left. Frets, the metal strips across the
  neck, run across the page. A dot is a finger. A ring above a string
  means it is played open, with no finger on it, and a cross means it
  isn't played. The thick bar across the top is the nut, where the neck
  ends.
- **Players number the strings from the other side.** On a guitar the
  highest-sounding string, on the right of the box, is string 1, and the
  lowest, on the left, is string 6. The tables here use those numbers.
- **Notes are numbers here.** There are twelve notes, and the kit counts
  them from C: C is 0, the next note up is 1, and so on to B, which
  is 11. Pressing a string one fret higher adds 1. After 11 comes 0
  again, which is what `% 12` does.
- **Five of the twelve notes have two names each.** The note between C
  and D is C sharp or D flat, written `C#` or `Db`. The kit writes one
  name for each: `Db`, `Eb`, `F#`, `Ab` and `Bb`.
- **Lines and lettering reach the page in two ways.** A kit function
  that draws lines draws into whichever path layer the program has
  open. Lettering is always placed by the program: the kit hands back a
  [text block](/docs#text-block-textblock), and `drawTo` puts it in a
  text layer.
- **The programs keep each layer in a variable.** `lines.apply { … }`
  draws into the layer made as `lines` a few lines above it.

## One box

Here is the kit drawing one chord, C major. The program is short; the
kit, `parts/fretboard.pathogen`, is the other file in the sample. Click
the file's name over the code to open the list of files.

<mini-workspace src="samples/post64/01-box/main.pathogen" caption="C major. The cross is the low string, which isn't played; the rings are the two strings played open; the numbers underneath are the fingers." code-open></mini-workspace>

The chord is four things. Each of the two lists has a number for each
string, in the order the box draws them, left to right:

- **`frets`:** the fret each string is pressed at. `0` is a string
  played open, and `null` is one that isn't played.
- **`fingers`:** the finger that presses each string, counted from the
  index finger as 1. `0` is no finger.
- **`root`:** the number of the string that sounds the note the chord
  is named for. Here it is string 5, second from the left.
- **`suffix`:** what is written after that note. Major and minor are
  the two commonest kinds of chord: a major chord is written with its
  note alone, and a minor chord with an `m` after it.

The program never says "C". The kit works the name out. String 5 is
tuned to A, which is note 9, and the shape presses it at fret 3:
9 + 3 is 12, and 12 is 0 again, which is C.

```pathogen
// parts/fretboard.pathogen
module;

export fn chordName(shape, tuning, barre) {
  let root = rootIndex(shape);
  let note = (tuning[root] + shape.frets[root] + barre) % 12;
  return `${noteNames[note]}${shape.suffix}`;
}
```

`rootIndex` turns the string's number into its place in the lists:
string 5 of six is at place 1, counting from 0. The `barre` in the sum
is 0 for now. It comes back when the shape moves.

### What the kit holds

Open `parts/fretboard.pathogen` and read down it. It has four kinds of
thing:

- **Measures:** `gap`, the distance between two strings; `fretHeight`;
  and `fretsShown`, how many frets a box has.
- **Styles:** `lineStyle`, `inkStyle`, `nameStyle` and two for small
  print. A program gives one to a layer as it makes it:
  `let lines = PathLayer('lines') << kit.lineStyle;`. The kit owns the
  look, so every page that uses it matches.
- **Functions that draw:** `grid` draws the strings and frets, `marks`
  the rings and crosses, and `dots` the nut and the fingers. Each takes
  `at`, the box's top left corner.
- **A function that returns lettering:** `fingering`, the numbers
  underneath.
- **Functions that work something out:** `chordName`, above; `boxWidth`;
  and `nameRise`, how far above the box the name goes.

Four more, further down the file, are for the page of twelve: `neck`,
`neckNotes`, `fretPlace` and `twelveKeys`.

### Lines are drawn, lettering is placed

Here is `grid`:

```pathogen
// parts/fretboard.pathogen
module;

export fn grid(at, strings) {
  for (string in 0..<strings) {
    M calc(at.x + string * gap) at.y
    v calc(fretsShown * fretHeight)
  }
  for (fret in 0..fretsShown) {
    M at.x calc(at.y + fret * fretHeight)
    h calc(boxWidth(strings))
  }
}
```

It holds path commands, and it has no layer of its own. An
[imported function](/docs#modules-modules) draws into the layer that is
open where it is called, so the program decides which:

```pathogen
lines.apply {
  kit.grid(at, tuning.length);
  kit.marks(at, chord, barre);
}

ink.apply {
  kit.dots(at, chord, barre);
}
```

The grid and the marks land in `lines`, which is stroked, and the dots
in `ink`, which is filled.

Lettering doesn't work that way. A function called on a line of its own
can't write into a text layer. The finger numbers come back as a
[text block](/docs#text-block-textblock), `&{ … }`: lettering kept as a
value, each number with its place, measured from the block's own
(0, 0).

```pathogen
// parts/fretboard.pathogen
module;

export fn fingering(shape, barre) {
  return &{
    for ([finger, string] in shape.fingers) {
      let number = finger;
      // …a barre, or a string that isn't played, changes the
      // number; that part comes later.
      if (number > 0) {
        text(string * gap, fretsShown * fretHeight + 12)`${number}`;
      }
    }
  };
}
```

The program places it, with the block's (0, 0) on the box's corner:

```pathogen
small.apply {
  kit.fingering(chord, barre).drawTo(at.x, at.y);
}
```

So where lettering goes is always written in the program.

## The table

A chord written in a program is a chord only a programmer can change.
The shapes belong in a file a teacher can open. This is
`data/chords.json`, with its five open chords cut to two and its other
section left out:

```json
{
  "open": [
    {
      "frets": [null, 3, 2, 0, 1, 0],
      "fingers": [0, 3, 2, 0, 1, 0],
      "root": 5,
      "suffix": ""
    },
    {
      "frets": [3, 2, 0, 0, 0, 3],
      "fingers": [2, 1, 0, 0, 0, 3],
      "root": 6,
      "suffix": ""
    }
  ]
}
```

No row has a name. The program imports the file by a name, makes a box
for each row, and asks the kit what each is called:

<mini-workspace src="samples/post64/02-chords/main.pathogen" caption="Five chords from five rows of data/chords.json. The kit worked out each name from the row's root string and the tuning." code-open></mini-workspace>

A JSON `null` arrives as Pathogen's [`null`](/docs#syntax-null), and
`null > 0` is an error. So before the kit compares a fret it asks
whether the entry holds a number, in one condition:
`if (isNumber(fret) && fret > 0)`.
[`isNumber`](/docs#stdlib-type-tests) answers `true` or `false` for any
value, and the second test is worked out only when the first passes
([Logical Operators](/docs#syntax-logical-operators)), so a guitar
string marked `null` is skipped without an error.

Add a row to the list and there is a sixth box. The boxes are 102
apart, so give the page 102 more: make the `ViewBox` and the paper's
`rect` 662 wide where they are 560.

These shapes are common knowledge among guitarists and were written for
this post. They aren't copied from a chart, so they were checked by the
kit's own arithmetic: a script worked out the notes each shape sounds
and compared them with the notes of the chord it is named for. C major
is C, E and G, and the first row sounds C, E, G, C and E.

## A shape that moves

The five chords above each use open strings, so each works in one place
on the neck. A **barre chord** replaces the open strings with a finger
laid flat across them. With no open strings left, the whole shape can
slide up the neck, and each fret it moves raises every note by 1. One
shape is then twelve chords.

In the kit's sum, that slide is the `barre`: the fret the flat finger is
at. The shape's own frets count from there. The best-known case is the
last box above, E major, `[0, 2, 2, 1, 0, 0]`. With a barre at fret 1
it is F major. At fret 3 it is G.

Three things change in the drawing when there is a barre, and the kit
handles them:

- **`dots` adds the barre,** a bar across the played strings in the
  box's first row, and puts the other dots one row further down. It
  keeps the nut only when the barre is at fret 1; higher up the neck,
  the nut is out of the picture.
- **The program writes the barre's fret beside it,** "fret 3", since
  the box no longer starts at the nut.
- **`fingering` renumbers.** The index finger is now the barre, so each
  other finger moves over by one: the open shape's fingers 2, 3 and 1
  become 3, 4 and 2.

## The finished project

Two more files make the page.

`data/tunings.yaml` says what each string is tuned to, as note numbers.
YAML allows comments, so the note names sit beside the numbers:

```yaml
guitar:
  name: Guitar, standard tuning
  strings: [4, 9, 2, 7, 11, 4] # E A D G B E
dropD:
  name: Guitar, drop D tuning
  strings: [2, 9, 2, 7, 11, 4] # D A D G B E
ukulele:
  name: Ukulele, standard tuning
  strings: [7, 0, 4, 9] # G C E A
```

The notes are those of the
[standard tuning](https://en.wikipedia.org/wiki/Standard_tuning) of a
guitar, of [drop D](https://en.wikipedia.org/wiki/Drop_D_tuning), where
the lowest string is tuned down from E to D, and of a
[ukulele](https://en.wikipedia.org/wiki/Ukulele).

`data/chords.json` has a second section, `movable`, whose rows have two
more keys: a `title` for the page, and the `tuning` the shape is for.
The row for the shape above:

```json
{
  "title": "The E-shape major chord",
  "tuning": "guitar",
  "frets": [0, 2, 2, 1, 0, 0],
  "fingers": [0, 2, 3, 1, 0, 0],
  "root": 6,
  "suffix": ""
}
```

### The page

<mini-workspace src="samples/post64/03-twelve-keys/main.pathogen" caption="One shape at each fret from 1 to 12. Open minor.pathogen, power.pathogen or ukulele.pathogen in the file list to see that program's page." code-open></mini-workspace>

One line of the program chooses the page:

```pathogen
let shape = chords.movable.major;
```

The next line follows from it. The shape's row names its tuning, and
that name is a key in the other table:

```pathogen
let instrument = tunings[shape.tuning];
```

The kit's `twelveKeys` then makes the twelve boxes: for each fret, a
place on the page, the barre, the name, and where the name goes. The
rest of the program is the loops you have seen, over twelve boxes.

### The neck across the top

The strip under the heading is one string of the neck, on its side, with
the note each fret sounds. It is there for the student: the note under
the barre on that string is the chord's name, so the strip is the key
to the page.

The frets on it get closer together, as they do on a real neck. That
spacing is one line, from
[The Fretboard Is a Formula](/blog/the-fretboard-is-a-formula):

```pathogen
// parts/fretboard.pathogen
module;

export fn fretPlace(fret, length) {
  return length * (1 - pow(2, -fret / 12));
}
```

`neck` draws the strip's lines, and `neckNotes` returns its lettering as
a text block, like `fingering`.

### Three more pages

The sample holds four programs. Each of the other three is
`main.pathogen` with that one line changed:

| Program | The line | The page |
|---|---|---|
| `minor.pathogen` | `chords.movable.minor` | the same barre with one finger lifted: F minor to E minor |
| `power.pathogen` | `chords.movable.power` | a [power chord](https://en.wikipedia.org/wiki/Power_chord): a root and the note 7 above it, called its fifth, so the name ends in a 5. In drop D it is one finger across the three low strings |
| `ukulele.pathogen` | `chords.movable.ukulele` | a four-string box, from a four-number shape and a four-number tuning |

The power chord's row leaves three strings unplayed, so its boxes have
three crosses and a short barre. Its tuning's lowest string is D, two
frets lower than E, so the neck strip starts two notes lower and every
name follows. None of that is in the program: it is the same program.

`twelveKeys` also checks that the two tables agree. Give the ukulele's
four-string shape the guitar's tuning in `chords.json`, and
`ukulele.pathogen` stops with the kit's own words, by an
[`assert`](/docs#debug-assert):

```text
Error: parts/fretboard.pathogen line 214, col 3: assertion failed: this shape is for 4 strings, and the tuning has 6
  called from ukulele.pathogen line 39
```

With several programs in a workspace, the
[program list](/docs#workspace-files-the-preview-and-the-program-list)
shows each one's page, and editing the kit or a table redraws all four.

## A new page from a new row

Click **Open in Playground** under the last sample. The New Workspace
page lists seven files in two folders: the kit, the two tables and the
four programs. The workspace it makes has all of them, and a
`pathogen.json` that names the four programs.

The teacher's side of that workspace is `data/chords.json`:

![The same workspace with data/chords.json open in a second tab of the editor, from line 34: the "movable" section, with the rows major, minor, power and ukulele, each with its title, tuning, frets, fingers, root and suffix. The preview beside it still shows the page of twelve E-shape major chord boxes](images/one-chord-box-twelve-keys-table.png "The table a teacher edits, beside the page it draws. Save a change to a row and the page follows.")

Here is a row to add: the other common barre shape, from the open chord
of A major, with its root one string over, on string 5.

```json
{
  "title": "The A-shape major chord",
  "tuning": "guitar",
  "frets": [null, 0, 2, 2, 2, 0],
  "fingers": [0, 0, 1, 2, 3, 0],
  "root": 5,
  "suffix": ""
}
```

Put it in the `movable` section under a key of your own, such as
`"aShape"`, and change the program's one line to
`chords.movable.aShape`. The page comes out with a cross over the low
string, a barre across the other five, the neck strip for string 5, and
the names `Bb` to `A`. Nothing else in the program changed, and nothing
in the kit.

Other changes are as small:

- **Another tuning** is three lines in `tunings.yaml`, and a `tuning`
  key that names it.
- **The other name for a note,** `C#` where the kit writes `Db`, is the
  `noteNames` list at the top of the kit.
- **Bigger boxes** are `gap` and `fretHeight` in the kit. The rows space
  themselves. The page's own size is the program's, so make its
  `ViewBox` and its `page` line larger to match.
- **A left-handed page** is `marks`, `dots` and `fingering` counting
  strings from the right. Nothing in a table changes.

## Still missing

A workbook is many pages, and a program draws one. Each of the four
pages above is its own program and its own
[PDF export](/docs#exporting-pdf-export-print-ready). Nothing says
"these four, as one PDF", so an eighty-page book is eighty exports put
together in another tool.

Staff notation, the five lines and the notes on them, isn't attempted
here. It is a much larger kit.

Next in the series:
[A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists),
where the table is three lists and the kit turns them into cloth.

[Modules](/docs#modules-modules) has every rule for a kit, and
[Data Imports](/docs#data-import-data-imports) every rule for a table.
