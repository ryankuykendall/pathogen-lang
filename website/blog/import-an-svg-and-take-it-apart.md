---
title: "Import an SVG and Take It Apart"
slug: import-an-svg-and-take-it-apart
date: 2026-12-19
description: "Draw a shape in another tool, keep the SVG file as it was saved, and import it by a name. Find its parts by id, turn each into a PathBlock, pose them, and fill a sky with thirty birds from one drawing."
series: "A Program Is a Set of Files"
seriesPart: 6
---

<!--
  Screenshots (project-docs/modules-articles/a6/shoot-import-an-svg.ts takes all
  three, light and dark; take them again when the SVG view, completion inside a
  selector or the warning's underline and hover change):
  - images/import-an-svg-and-take-it-apart-svg-view.png: the third sample as a
    workspace named "Paper bird", art/bird.svg open: the SVG view.
  - …-completion.png: main.pathogen, a new line typed after the `let guide`
    line as far as `bird.querySelector('#`, the list of the file's ids open.
  - …-no-match.png: that line finished with the id misspelt (#wng): the
    underline, its hover, and the Console's warn row.
  The drawing, art/bird.svg, is ours: written by hand for this post as a drawing
  tool would save it, not exported from one (a6/copy-art.ts puts it in each
  sample). Each compiler message quoted below was produced from the post's
  samples, changed as the post says: a6/quoted-messages.ts prints them again.
-->

*Part 6 of 6 in A Program Is a Set of Files — a drawing made in another
tool, imported and taken apart.*

> **Series: A Program Is a Set of Files**
> 1. [Move a Function into a Module](/blog/move-a-function-into-a-module) — a petal, a flower and a wreath
> 2. [One Workspace, Several Files](/blog/one-workspace-several-files) — a deck of cards
> 3. [The Table Says Where: JSON, YAML and CSV Files](/blog/the-table-says-where) — a star chart
> 4. [Files Other Tools Write: GeoJSON, TopoJSON and FOLD](/blog/files-other-tools-write) — a coastline, a world map and a paper crane's first folds
> 5. [Bring Your Own Font File](/blog/bring-your-own-font-file) — a neon sign
> 6. **Import an SVG and Take It Apart** (this post) — a paper-cut bird and a flock

> **Prerequisites:** This post assumes you can write an `import`
> ([part 1](/blog/move-a-function-into-a-module)), know how a file gets
> into a workspace ([part 2](/blog/one-workspace-several-files)), and have
> drawn with a [PathBlock](/docs#path-blocks-path-blocks) and given a
> [layer](/docs#layers-layers) a style. The reference is
> [SVG Import](/docs#svg-import-svg-import).

Some shapes are easier to draw by hand than to describe in numbers: a
bird, a leaf, a signature. Until now, a drawing made in another tool came
into a program one way. You opened the SVG file, copied the path data out
of it, and pasted the numbers into your code. When the drawing changed,
you did it again.

This post keeps the file. The program imports it by a name and asks it
for its parts. When the drawing changes, you upload the new file over
the old one, and the program draws the new shapes.

## What to know first

- **An SVG file is imported by a name, without braces:**
  `import bird from "./art/bird.svg";`. Braces are for modules.
- **Only shapes and their paint are read.** Text, images, gradients,
  filters, masks and clip paths aren't. A section below lists what
  happens to each.
- **A shape lands where the file has it,** and the PathBlock you get
  remembers the file's (0, 0), its top-left corner here. That matters
  when you scale or turn it, and the poses below depend on it.
- **What you import is fixed.** A program reads the file and can't change
  it.
- **`turn` is taken,** as `star` and `polygon` were in earlier parts: it
  is a built-in function. The programs below call an angle `angle`.
- **In the playground, a workspace holds SVG files** up to 5 MB each.
  Upload one, or drag it onto the tree, as in
  [part 2](/blog/one-workspace-several-files).

## The drawing

Here is the file this post imports, `art/bird.svg`: a bird cut from
coloured paper, as a drawing tool would save it.

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="230" height="150" viewBox="0 0 230 150">
  <title>Paper-cut bird</title>
  <g id="bird" transform="translate(16 18)" fill="#2f4858">
    <path id="tail" d="M 50 80 L 54 94 L 6 110 L 24 88 L 4 62 Z"/>
    <path id="body" d="M 44 86 C 70 70 104 62 134 62 C 142 52 158 48 168 56 C 178 64 180 74 174 84 C 166 96 146 104 118 106 C 90 108 62 100 44 86 Z"/>
    <path id="beak" fill="#f6ae2d" d="M 176 64 L 198 72 L 177 78 Z"/>
    <path id="wing" fill="#f26419" d="M 84 80 C 74 72 68 62 74 58 C 64 50 60 42 68 40 C 60 30 62 20 56 4 C 90 20 112 46 118 74 C 110 82 96 84 84 80 Z"/>
    <circle id="eye" fill="#fdf6e3" cx="164" cy="66" r="3"/>
    <circle id="shoulder" class="guide" display="none" cx="106" cy="76" r="2"/>
  </g>
</svg>
```

Three things about it are typical of a file from a drawing tool:

- **Each part has an `id`:** `tail`, `body`, `beak`, `wing`, `eye`. In a
  drawing tool, you give an object its id; some tools write ids only
  when their export is told to.
- **The parts sit in a group that is moved:**
  `transform="translate(16 18)"`. The numbers in each path are not where
  the part ends up on the page.
- **The paint is in the file too:** the group's fill, and a fill of its
  own on the beak, the wing and the eye.

The last circle is hidden (`display="none"`). The artist put it where the
wing joins the body, as a mark for whoever poses the bird. It comes back
later.

## The file as a value

Import the file, and the name holds the whole document.
`bird.toPathBlock()` is every shape in it as one PathBlock, and
`drawTo(0, 0)` draws that where the file has it:

<mini-workspace src="samples/post63/01-whole/main.pathogen" caption="Every shape in art/bird.svg, as one PathBlock in one colour." code-open></mini-workspace>

The document also says how large it is. `bird.width` and `bird.height`
are the size as the file writes it, 230 and 150 here. `bird.viewBox` is
the area of the file's coordinates that its picture shows: a box at
(0, 0), 230 wide and 150 high. The sample's own `ViewBox` is written to
match; a program can also take it from the file:

```pathogen
import bird from "./art/bird.svg";

define ViewBox(bird.viewBox.x, bird.viewBox.y, bird.viewBox.width, bird.viewBox.height);
```

One PathBlock is drawn in one style, so the bird is a silhouette here.
The hidden circle isn't in it: the document's `toPathBlock()` leaves out
what the file doesn't draw.

In a workspace, clicking the file in the tree opens it:

![The SVG view for art/bird.svg: "SVG file · 776 B · can't be edited here"; the bird's picture beside its Size (230 × 150), its viewBox (0 0 230 150) and its Shapes (6: 4 paths, 2 circles); under "Import it" the line import bird from "./art/bird.svg"; with a copy button; under "Find its elements" a chip for each selector (#bird group · 6 shapes, #tail path, #body path, #beak path, #wing path, #eye circle, #shoulder circle, .guide 1 circle); then the file's text, numbered](images/import-an-svg-and-take-it-apart-svg-view.png "The SVG view: what the file holds, the import line to copy, and each id and class as a selector. Click a selector to copy it.")

The view can't change the file. To change a drawing, edit it in the tool
that made it, upload it again, and choose **Replace** when the workspace
says the name is taken.

## Find a part

A document is searched the way a web page is, with a selector: a short
pattern that names the parts you want. `querySelector` takes one and
gives the first element it matches:

- `"#wing"` names a part by its id: the element with `id="wing"`.
- `".guide"` names parts by a class, a label several parts can share:
  an element with `class="guide"`.
- `"path"` names parts by kind: the first `<path>`. `"g > path"` is a
  path directly inside a group.

`querySelectorAll` gives every match, as an array.

You don't have to remember the file's ids. Inside the quotes, the editor
lists them:

![The program in the editor, with a new line being typed: let part = bird.querySelector('#'). A list under the caret offers #bird (group · 6 shapes), #tail, #body, #beak and #wing (each a path), and #eye and #shoulder (each a circle)](images/import-an-svg-and-take-it-apart-completion.png "Type # inside a selector's quotes and the list is the file's own ids, each with what kind of element it is.")

An element's `toPathBlock()` is its shape as a PathBlock, placed where
the file has it, with the group's move already applied. From there it is
any PathBlock. This program draws the wing, and a line 5 units outside
it with [`offset`](/docs#path-blocks-offsetdistance-options-pathblock-projectedpath):

<mini-workspace src="samples/post63/02-wing/main.pathogen" caption="The wing, found by its id. The dashed line is the wing's PathBlock, offset by 5." code-open></mini-workspace>

For comparison, this is the same wing brought in the old way, by pasting
its path data:

```pathogen
M 100 98
C 90 90 84 80 90 76
C 80 68 76 60 84 58
C 76 48 78 38 72 22
C 106 38 128 64 134 92
C 126 100 112 102 100 98
Z
```

Those aren't the numbers in the file. The file's group moves everything
by 16 and 18, so each of the 32 numbers had to have one or the other
added by hand. When the artist reshapes the wing, the paste and the sums
are done again. With the import, the new file replaces the old one and
the program doesn't change.

## Take it apart

The bird's parts are separate elements, so the program can treat them
separately. Here the body, tail, beak and eye stay as they are, and the
wing turns about its shoulder, three times:

<mini-workspace src="samples/post63/03-poses/main.pathogen" caption="One drawing, three poses. Each part is on its own layer in the file's paint; only the wing turns." code-open></mini-workspace>

Three things make that work.

**The paint comes from the file.** `part.styles` is an element's fill
and stroke as a style, ready to give a layer, so the wing is orange and
the beak yellow because the file says so. The body has no fill of its
own; it gets the group's, as it does in the file. The loop makes a layer
for each part, in the order the file stacks them.

**The pivot comes from the file too.** The hidden circle with the id
`shoulder` is found by a selector like any element, and
`boundingBox()` gives the box around it. Its middle is the point the wing
turns about. The artist can move that mark in the drawing tool, and with
the new file in the workspace, the wing turns about the new point.

**`rotate` and `scale` work from the file's (0, 0) unless you say
otherwise.** A PathBlock from an SVG file remembers that point, the top
left corner of this file: that is how `drawTo(0, 0)` can put it back
where the file has it. So:

- `shape.rotate(angle, shoulder)` turns the wing about the shoulder,
  because the point is given. Without the point it would swing about the
  file's corner, far off to the upper left.
- `posed.scale(0.72, 0.72)` shrinks every part toward that same corner,
  which keeps the parts together: the wing stays on the body.
- `drawTo(x, y)` then puts the file's corner at (x, y).

## What isn't read

Pathogen reads a file's shapes and their paint. A real file from a
drawing tool often holds more, and it's worth knowing what becomes of
each before you import one:

- **Text and images have no outline.** They are found by a selector, but
  `toPathBlock()` on one is an error. A group's or the document's
  `toPathBlock()` skips them without a word, so a file's lettering can
  go missing quietly. In the tool that made the file, convert the text
  to paths.
- **A gradient or a pattern reads as no paint.** A shape filled with one
  keeps its outline, and its `styles` say `fill: none` until you give it
  a fill. The element's `computedStyles` has the paint as the file wrote
  it, such as `fill: "url(#fade)"`, so a program can find the gradient
  and rebuild it.
- **Filters, masks, clip paths and arrowheads aren't applied.** A clipped
  shape comes out whole, and a line with arrowheads comes out as the line.
- **Hidden shapes are left out of a group's or the document's
  `toPathBlock()`,** as the shoulder mark was, though a selector still
  finds them.
- **A move or a turn written in CSS is ignored,** and nothing says so.
  A shape is placed by the `transform` attributes on it and its groups,
  which is how drawing tools write them. A file styled by hand for the
  web may use `style="transform: …"` instead, and its shapes then sit
  somewhere else.
- **Scripts, and links to other files, are dropped** as the file is read.

Nothing from the file is copied into your drawing as it stands. A
PathBlock is numbers, and paint is checked as a style you write is. The
docs list every case under
[What isn't read](/docs#svg-import-what-isnt-read).

## A selector that matches nothing

Misspell an id, and `querySelector` matches nothing. It doesn't stop the
program by itself: it gives `null`. In the editor the selector is
underlined, and the warning says what the file doesn't have and, when a
real id is close, which one you probably meant:

![The program with the line let part = bird.querySelector('#wng'); and a wavy underline under #wng. A box over it reads "art/bird.svg has no element with the id wng. Did you mean wing?". The Console panel is open with one row marked WARN: "Line 20: [warn] art/bird.svg has no element with the id wng. Did you mean wing?". The preview still shows the three birds](images/import-an-svg-and-take-it-apart-no-match.png "A selector that matches nothing is a warning, not an error: the program still draws. The same line is in the Console.")

What happens next depends on what the program does with the `null`.
Asking it for a shape is an error. Misspell the id in the wing program
above, where line 29 reads `bird.querySelector('#wing').toPathBlock()`,
and the compile stops at that line:

```text
Error: Line 29, col 12: querySelector("#wng") matched nothing in art/bird.svg, so there's no element to read. Did you mean #wing?
```

A selector Pathogen can't read is an error too, and the message says
what a selector can hold:

```text
Error: Line 29, col 12: querySelector("path:first-child"): :first-child isn't supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.
```

## A flock

One bird, drawn once, is enough for a sky. The finished program places
the imported bird thirty times: sixteen far off, ten nearer, four close.
Each has its wing at its own angle, and the far ones are smaller and
paler.

<mini-workspace src="samples/post63/04-flock/main.pathogen" caption="Thirty birds from one drawing. Each band of the sky is a layer of its own colour; each bird's wing has its own angle." code-open></mini-workspace>

- **`fly` draws one bird:** the parts that don't move, then the wing,
  turned about the shoulder. All of it is scaled and put in its place.
- **`band` draws a row of them.** A bird's place, size and wing angle
  come from [`hash01` and `hashRange`](/docs#stdlib-hash-noise), which
  give the same number for the same bird every time, so the flock
  doesn't reshuffle when you edit the program.
- **Each band is one layer in one colour,** like a sheet of cut paper, so
  here the birds are silhouettes again and the file's paint isn't used.

Change the drawing and every bird changes. Open `art/bird.svg` in a
drawing tool, give the bird a longer tail, and upload it over the old
file: the sky has thirty long-tailed birds.

## The series, in one paragraph

A program began this series as one file. It is now a folder: a
[module](/blog/move-a-function-into-a-module) for the functions several
programs share, [several programs](/blog/one-workspace-several-files)
side by side, [tables and settings](/blog/the-table-says-where) in files
a person can edit, [files other tools write](/blog/files-other-tools-write),
a [font](/blog/bring-your-own-font-file), and now a drawing. Each kind of
file comes in the same way, by an `import` or an `@font` at the top of
the program, and each can be opened, replaced and downloaded with the
rest of the workspace.

Next, a second series puts these files to work on real jobs, from a
laser-cut box to a cross-stitch chart: each one a project of several
files that opens whole in the playground.

[SVG Import](/docs#svg-import-svg-import) has every rule for SVG files,
and [Files in a Workspace](/docs#workspace-files-files-in-a-workspace)
covers the workspace itself.
