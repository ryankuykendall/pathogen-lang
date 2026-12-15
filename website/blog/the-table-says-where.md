---
title: "The Table Says Where: JSON, YAML and CSV Files"
slug: the-table-says-where
date: 2026-12-16
description: "A star chart drawn from files: the stars in a table a spreadsheet can open, the constellation's lines in a list, and the chart's look in a settings file."
series: "A Program Is a Set of Files"
seriesPart: 3
---

<!--
  Screenshots (project-docs/modules-articles/a3/shoot-the-table-says-where.ts takes
  all four, light and dark; take them again when the editor's colouring of a CSV
  file, its hover, the New data file… dialog or the error panel change):
  - images/the-table-says-where-csv-cells.png: the second sample as a workspace,
    data/stars.csv in the editor, the seven stars in the preview.
  - …-hover.png: the pointer on `stars` in main.pathogen, the hover naming the
    file's rows and each column's type.
  - …-new-data-file.png: New data file…, "lines" typed.
  - …-bad-cell.png: the second sample with its import declaring its columns,
    Betelgeuse's magnitude typed as 0.5v in the table; the error names
    data/stars.csv line 2 and main.pathogen line 2.
  The star positions (right ascension in hours, declination in degrees, J2000),
  V magnitudes and classes are the Bright Star Catalogue's, 5th revised edition
  (VizieR V/50), rounded: a3/star-data.ts holds the catalogue's rows as printed,
  works the table out from them, and checks every star row in the samples and in
  this post (run it with --write after a change). For a double star the catalogue
  gives the brighter star's magnitude (Alnitak 2.05, Meissa 3.54), not the
  pair's together. Each message quoted below was
  produced by the compiler on the post's samples, changed as the post says:
  a3/quoted-messages.ts prints them all again.
-->

*Part 3 of 6 in A Program Is a Set of Files — data files: a table, a
list and a settings file, each imported by a name.*

> **Series: A Program Is a Set of Files**
> 1. [Move a Function into a Module](/blog/move-a-function-into-a-module) — a petal, a flower and a wreath
> 2. [One Workspace, Several Files](/blog/one-workspace-several-files) — a deck of cards
> 3. **The Table Says Where: JSON, YAML and CSV Files** (this post) — a star chart
> 4. [Files Other Tools Write: GeoJSON, TopoJSON and FOLD](/blog/files-other-tools-write) — a coastline, a world map and a paper crane's first folds
> 5. [Bring Your Own Font File](/blog/bring-your-own-font-file) — a neon sign
> 6. [Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart) — a paper-cut bird and a flock

> **Prerequisites:** This post assumes you can write an `import`
> ([part 1](/blog/move-a-function-into-a-module)) and know how a file gets
> into a workspace ([part 2](/blog/one-workspace-several-files)). It loops
> over [arrays](/docs#syntax-arrays) and reads keys from
> [objects](/docs#objects-reading-properties). The reference for everything
> here is [Data Imports](/docs#data-import-data-imports).

A star chart is a table before it is a picture. Every star has a place in
the sky and a brightness, and somebody measured them. Typed into a program
as numbers, they are hard to check against the source and tedious to add
to. Kept in a file, they can be opened in a spreadsheet, sorted, corrected
and extended, and the program that draws them doesn't change.

This post draws Orion from three files: the stars in a table, the lines
between them in a list, and the chart's colours in a settings file.
Part 2's deck of cards kept where its pips go as lists written in code.
Here tables like those move into files of their own.

## What to know first

- **A data file is imported by a name, without braces:**
  `import stars from "./data/stars.csv";`. Braces are for modules.
- **An import names a file in the workspace.** It can't name a web
  address. To draw from data on the web, download it and add the file.
- **What you import is fixed.** A program reads the table and can't change
  it. To work on a changed copy, make new objects from the rows.
- **In a YAML file, a colour needs quotes.** Without them the colour reads
  as nothing at all, with no error. The section on YAML shows it.
- **`star` is taken.** It is the built-in function that draws a
  star-shaped polygon, so a program can't use it as a name. The programs
  below call one row of the table `row`.
- **The numbers come as the file has them.** A star's place is two angles,
  and the program below scales them to the page itself.

## The numbers in the program

Here are seven stars of Orion as most programs would start, typed in:

```pathogen
let stars = [
  { name: "Betelgeuse", ra: 5.92, dec: 7.41, mag: 0.5 },
  { name: "Rigel", ra: 5.242, dec: -8.2, mag: 0.12 },
  { name: "Bellatrix", ra: 5.419, dec: 6.35, mag: 1.64 },
  { name: "Mintaka", ra: 5.533, dec: -0.3, mag: 2.23 },
  { name: "Alnilam", ra: 5.604, dec: -1.2, mag: 1.7 },
  { name: "Alnitak", ra: 5.679, dec: -1.94, mag: 2.05 },
  { name: "Saiph", ra: 5.796, dec: -9.67, mag: 2.06 },
];
```

Each star has three numbers. `ra`, right ascension, is how far round the
sky it is, in hours: the sky's version of longitude, 15 degrees to the
hour. `dec`, declination, is how far above or below the sky's equator, in
degrees. `mag`, magnitude, is brightness, and it runs backwards: the
smaller the number, the brighter the star.

The numbers are the Bright Star Catalogue's (5th revised edition,
Hoffleit and Warren, 1991), rounded. Every star table in this post is
from it, and you can read
[the same twelve rows as the catalogue has them](https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=V/50/catalog&-out=HR,Name,HD,RAJ2000,DEJ2000,Vmag,SpType&-out.max=50&HD=39801,34085,35468,36486,37128,37742,38771,36861,37043,48915,61421,29139).

## One JSON file

Move the list to a file of its own, `data/stars.json`, and import it by a
name. The name holds what the file holds:

<mini-workspace src="samples/post60/01-json/main.pathogen" caption="Seven stars of Orion, read from data/stars.json. Press the file's name to see the table." code-open></mini-workspace>

`stars` is the same array of objects as before, so the loop is the one
you'd have written anyway: `for (row in stars)`, then `row.ra`, `row.dec`
and `row.mag`.

The function `place` turns a row's two angles into a point on the page,
and it subtracts both from the middle of the chart. Right ascension grows
to the left, because a chart shows the sky as you look up at it, not a map
as you look down on it. Declination grows upward, and a drawing's y grows
downward.

This is a flat chart, like a map of a small patch of ground: an hour of
right ascension is drawn 15 degrees wide wherever it is. That is close
enough this near the sky's equator. A chart of the stars round the pole
would need a projection.

JSON is strict: no comments, and no comma after the last item. It suits
data that another program wrote. For a table that a person keeps, there
is a better fit.

## The same table as a CSV file

A CSV file is a table as a spreadsheet saves it. The first line names the
columns, and every line after it is a row. `data/stars.csv` begins:

```text
name,ra,dec,mag,class,hd
Betelgeuse,5.920,7.41,0.50,M,39801
Rigel,5.242,-8.20,0.12,B,34085
Bellatrix,5.419,6.35,1.64,B,35468
```

Import it the same way, and each row is an object keyed by the header:

<mini-workspace src="samples/post60/02-csv/main.pathogen" caption="The same drawing from data/stars.csv. Only the import line changed." code-open></mini-workspace>

One line of the program changed. `row.ra` is still a number, because
Pathogen read the cells of that column and found that every one of them is
a number. In a workspace, the table opens in the editor like any file:

![A workspace with data/stars.csv open in the editor: the header in bold, the names plain, and the numbers in another colour; the preview shows seven stars on a dark sky](images/the-table-says-where-csv-cells.png "The table in the editor. Each cell is coloured by what it holds: numbers in one colour, text in another.")

- **A column has one type,** worked out from all of its cells: numbers,
  `true` and `false`, or text.
- **An empty cell is `null`,** in any column, and `null` in arithmetic is
  an error. In a column with gaps, check first:
  `if (row.mag != null) { … }`.
- **The table has two columns this program doesn't use:** `class`, the
  star's colour class, and `hd`, its number in the Henry Draper catalogue.
  Each row holds them too, and the program can ignore them.

To get a table out of a spreadsheet, save or download the sheet as CSV. In
Excel choose **CSV UTF-8**: its plain CSV can't be read once a name holds
a letter such as é. Then drag the file onto `data/` in the workspace's
tree. For a new copy of a table that's already there, choose **Replace**,
and the chart redraws.

## When a cell is read wrong

Betelgeuse is a variable star, and some lists mark its magnitude with a
`v`. Suppose the next copy of the table arrives with `0.5v` in that cell.

One cell that isn't a number makes its whole column text. In the editor,
`0.5v` is the one plain cell in a column of numbers, and hover on `stars`
says that `mag` is text and which line made it so. But that is for you to
notice. The program runs, and stops somewhere else:

```text
Error: Line 42: Binary operator * requires numeric operands
```

Line 42 is where the program multiplies `row.mag`. The message is true
and no help: it doesn't name the file, the row or the cell.

The fix is to say in the program what the table should hold. After the
path, `with { … }` takes **hints** about how to read the file, and
`columns` lists the columns the program uses, each with its type:

```pathogen
import stars from "./data/stars.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "ra", type: Number },
    { key: "dec", type: Number },
    { key: "mag", type: Number }
  ]
};
```

You don't have to type that list. When a program imports a table without
`columns`, the console logs the declaration for the types it read, ready
to paste after the path; and in the editor, completion after `columns: `
writes it.

Now the file must match the program, and the same cell stops the import
with a message that names it:

![The workspace with data/stars.csv open: the second line, Betelgeuse's, is marked, and the error panel reads "data/stars.csv, Line 2: 0.5v in mag isn't a number. Fix the cell, or empty it. imported from main.pathogen line 2"; the preview is marked stale and keeps the seven stars](images/the-table-says-where-bad-cell.png "The error is under the data file's name, at the row with the bad cell, followed by the import that read it. The preview keeps its last good drawing.")

The command line prints the same, with the column:

```text
Error: data/stars.csv line 2, col 23: 0.5v in mag isn't a number. Fix the cell, or empty it.
  imported from main.pathogen line 2
```

- **The types are `String`, `Number`, `Integer` and `Boolean`.**
- **A column the file has and `columns` doesn't list is left out of the
  rows,** so a new copy of the table can add columns without breaking the
  program. Here `class` and `hd` are left out, and the console says so:
  `data/stars.csv: class and hd aren't in columns, so the rows leave them out.`
- **A number that is really a name should be a `String`.** `hd` is a
  catalogue number, never added up. To keep it, declare it as text:
  `{ key: "hd", type: String }`, and each cell stays as the file has it.
  That matters for a code with a leading zero: declared `Number`, `02134`
  reads as 2134.
- **Other hints say how the file is laid out.** A European spreadsheet
  often saves semicolons between cells and commas in its numbers:
  `with { delimiter: ";", decimal: "," }`. The
  [reference](/docs#data-import-hints) lists them all.

## The editor knows the file

In a workspace, the editor reads the data files a program imports. Point
at the imported name:

![The program in the editor with a box over its import line that reads "stars — imported data" and, under that, "data/stars.csv · 7 rows: name (String), ra (Number), dec (Number), mag (Number), class (String), hd (Number)"](images/the-table-says-where-hover.png "Hover on the imported name: the file, how many rows it has, and each column's type as you would declare it.")

- **Completion offers the columns.** Type `row.` inside the loop and the
  list is the header's names, each with its type.
- **A column the file doesn't have is underlined,** with a message that
  names the file and, when one is close, the column you probably meant.
  Reading that column gives `null`, and arithmetic on `null` stops the
  program at that line.
- **With `columns` declared, a column it leaves out is underlined too,**
  and the message says to add it to `columns`.
- **Editing the table redraws the chart,** as editing a module does.

## A second file joins the first

Stars alone aren't a constellation. The figure is a list of which star to
join to which, and that is a second file.

In a workspace, **New data file…** in the + menu makes one. Type its
name. The kind after it is `.json` unless you choose another from its
list: `.csv`, `.tsv`, `.yaml`, and three kinds that part 4 is about.

![The New data file… dialog over the workspace, with "lines" typed in its one field, .json after it, and under it the line "Adds data/lines.json"; Cancel and Create below](images/the-table-says-where-new-data-file.png "New data file…. The line under the name says where the file will go.")

`data/lines.json` is a list of pairs, each pair two names from the table,
such as:

```json
[
  ["Betelgeuse", "Bellatrix"],
  ["Betelgeuse", "Alnitak"],
  ["Bellatrix", "Mintaka"]
]
```

The program keeps each star's point under its name, in an object, so a
line can look its two ends up:

<mini-workspace src="samples/post60/03-figure/main.pathogen" caption="Orion's figure. The stars come from data/stars.csv, with two more rows than before, and the lines from data/lines.json." code-open></mini-workspace>

Neither file knows about the other. The names are what join them, so the
program checks each one with
[`assert`](/docs#debug-assert) before it draws the line. Add a pair and
the figure gains a line. Misspell a name, and the program stops with a
message that says which:

```text
Error: Line 57, col 7: assertion failed: lines.json names Rigle, which stars.csv doesn't have
```

Without that check, the misspelt name would stop the program a few lines
later with a message about a missing property, and no mention of either
file. When two files have to agree, a check that names both is worth its
two lines.

## YAML for the settings

A chart has settings too: its colours, its scale, which stars get a name.
Those are for a person to read and change, so they want comments and few
quote marks. That is YAML.

Two traps come first, because neither gives an error:

- **A colour needs quotes.** In YAML, `#` after a space starts a comment.
  So `sky: #0b1026` reads as `sky:` followed by a comment, and `sky` is
  `null`. Write `sky: "#0b1026"`.
- **A leading zero is dropped.** `zip: 02134` is the number 2134. Write
  `"02134"`.

Here is the chart's file, `data/chart.yaml`:

```yaml
# How the chart looks. Each colour is in quotes: without
# them, the # would start a comment.
sky: "#0b1026"
figure: "#5b6b9a"
names: "#c9d4f0"

# Units of the drawing for one degree of sky.
perDegree: 7

# The middle of the chart: right ascension in hours,
# declination in degrees.
centre:
  ra: 6.1
  dec: 0

# A star brighter than this gets its name, under it. For
# these, the name sits to the left, clear of the figure.
nameBelow: 1
nameToLeft:
  Betelgeuse: true

# A star's colour, by its class.
classes:
  O: "#7f9dff"
  B: "#b9c8ff"
  A: "#ffffff"
  F: "#fff2d0"
  G: "#ffe39a"
  K: "#ffc680"
  M: "#ff9f5a"
```

`import chart from "./data/chart.yaml";` gives an object, and the program
reads `chart.perDegree`, `chart.centre.ra` and `chart.classes`. Indentation
is the structure, and it is spaces: a tab is an error.

Inside a style block, `${ }` puts a value from the program in a
property's place: `fill: ${chart.sky};`. Inside backticks, the same
`${ }` puts one in a string, as the finished chart's layer names do.

## A mistake in a data file

A mistake in any data file is reported the way the bad cell was: the
file, the line and the column, then the import that read it. Here a comma
is missing at the end of a line in `lines.json`:

```text
Error: data/lines.json line 4, col 3: expected , or ] after an array item
  imported from main.pathogen line 11
```

In a workspace the line is underlined in the data file as you type, and
the preview keeps its last drawing until the file reads again.

A program can't change what it imported, either. Add
`stars[0]["mag"] = 0;` at the end of the second sample's program, and it
stops there:

```text
Error: Line 46, col 1: Cannot change an object inside stars — it comes from data/stars.csv, and imported values are fixed. Make new objects: stars.map {|item| return { ...item }; }
```

## Orion and its neighbours

The finished chart reads all three files. The table has twelve rows now:
Orion's nine, and the three bright stars around it.

<mini-workspace src="samples/post60/04-chart/main.pathogen" caption="Orion with Sirius, Procyon and Aldebaran. The stars come from data/stars.csv, the figure from data/lines.json, and the colours, the scale and which stars are named from data/chart.yaml." code-open></mini-workspace>

Each star is coloured by its class, from the settings file: Betelgeuse
orange, Rigel blue-white. The five brightest are named, because
`nameBelow` is 1.

Three things in the program are worth a look:

- **It declares its columns,** `class` among them this time, since it
  reads that column. A bad cell in a new row is caught at the import.
- **It loops over the settings' classes:**
  `for ([letter, colour] in chart.classes)` gives each key of that part of
  the file with its value. For each, it makes a layer in that colour and
  draws the stars of that class into it.
- **It checks that the two files agree.** A row whose class has no colour
  in the settings stops with
  `chart.yaml has no colour for class S, which Mira has`, where it would
  otherwise have drawn nothing and said nothing.
- **A name's place is a setting too.** Names go under their stars, but
  Betelgeuse's would sit on the figure, so `nameToLeft` in the settings
  moves it aside.

Open it in the playground and change the files, not the program:

- **Add a row** to `data/stars.csv`: `Alhena,6.629,16.40,1.93,A,47105`.
  A star appears at the top, to the left of Orion.
- **Change `nameBelow`** in `data/chart.yaml` to 0.4, and only Sirius,
  Rigel and Procyon keep their names.
- **Change `perDegree`** to 6, and the whole sky is drawn smaller.

The program is a little over a hundred lines and holds no star, no line
and no colour.

## Where to go next

The three kinds of file here are ones you write yourself. Other tools
write data files too: a map is one, and so is an origami crease pattern.
The next part,
[Files Other Tools Write: GeoJSON, TopoJSON and FOLD](/blog/files-other-tools-write),
draws from those.

A table of your own works the same way: save it as CSV, add it to a
workspace, and declare the columns your program reads.

[Data Imports](/docs#data-import-data-imports) has what this post left
out: every hint, how each kind of cell is read, a format kept in a module
for several imports, and the full list of errors.
