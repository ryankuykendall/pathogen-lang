---
title: "Move a Function into a Module"
slug: move-a-function-into-a-module
date: 2026-12-14
description: "A petal drawn from the pen moves into a file of its own, and a flower and a wreath both import it."
series: "A Program Is a Set of Files"
seriesPart: 1
seriesDescription: "How a Pathogen program grows past one file: modules, a workspace with several files, data files, font files and SVG files."
---

<!--
  Screenshots (project-docs/modules-articles/a1/shoot-move-a-function-into-a-module.ts
  takes both, light and dark; take them again when the workspace's tree, tabs or
  error panel change):
  - images/move-a-function-into-a-module-module-open.png: the second sample as a
    workspace, parts/petals.pathogen open in the editor, the flower in the preview.
  - images/move-a-function-into-a-module-error-other-file.png: the fourth sample with
    `long` given spread: 120deg; the error panel names parts/petals.pathogen
    line 17, called from main.pathogen line 30.
-->

*Part 1 of 6 in A Program Is a Set of Files — what changes when a
drawing's code stops fitting in one file.*

> **Series: A Program Is a Set of Files**
> 1. **Move a Function into a Module** (this post) — a petal, a flower and a wreath
> 2. [One Workspace, Several Files](/blog/one-workspace-several-files) — a deck of cards
> 3. [The Table Says Where: JSON, YAML and CSV Files](/blog/the-table-says-where) — a star chart
> 4. [Files Other Tools Write: GeoJSON, TopoJSON and FOLD](/blog/files-other-tools-write) — a coastline, a world map and a paper crane's first folds
> 5. [Bring Your Own Font File](/blog/bring-your-own-font-file) — a neon sign
> 6. [Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart) — a paper-cut bird and a flock

> **Prerequisites:** This post assumes you have written a
> [function](/docs#syntax-functions) and drawn into a
> [layer](/docs#layers-layers). The petal below is drawn with
> [`heading`, `turn`](/docs#stdlib-heading-control) and
> [`tangentArc`](/docs#stdlib-tangent-functions); the post explains what it
> needs of them. The reference for everything here is the
> [Modules](/docs#modules-modules) page.

A flower is one petal, drawn eight times around a centre. The petal is
the part worth getting right: two arcs that leave a point, meet at a tip,
and come back.

The next drawing wants the same petal. It gets a copy, because a copy is
the fastest way to have one. Now there are two petals. The one you improve
next week is whichever file you happen to have open, and the other keeps
its old shape.

A **module** is a file that holds the petal once, for every drawing in the
same workspace or project folder. This post moves the petal into one, and
ends with two drawings that share it.

## What to know first

- **A module doesn't draw.** It defines
  [functions](/docs#syntax-defining-functions), which Pathogen writes with
  the keyword `fn`, and values for other files to use. Its shapes appear
  only when a program calls one of its functions.
- **What you import is fixed.** A program can use an imported value, but
  can't change it. *What you import is fixed*, below, shows the message
  and the way round it.
- **A module is shared within one project:** one workspace in the
  playground, one folder on disk. A drawing in another workspace can't
  import it, which is why the wreath at the end is a second program in the
  flower's workspace.
- **Imports need a place for files to live.** Code opened from a link and
  not yet saved is one file with nothing beside it, so `import` is an error
  there. Each sample below opens as a workspace with all its files.

## One file

Here is the flower as most programs start, with everything in one file.

<mini-workspace src="samples/post58/01-flower.pathogen" caption="Eight petals around a centre. The function at the top draws one; the loop at the bottom turns an eighth of the way round between each." code-open></mini-workspace>

`petal` never says where it is. It starts at the pen, wherever the program
left it, and draws along the **heading**, the direction the pen is facing.
`turn` swings the heading (a positive angle turns clockwise), and
`tangentArc(radius, sweep)` draws an arc of that radius, through that
angle, carrying on from the heading.

Read the function's five lines against that. It leans to one side
(`turn(-spread)`), arcs out to the tip, swings round, arcs back, and
squares up again with the last `turn`. The line before them picks the
circle the arcs are cut from, so that the tip lands exactly `length` from
the start. You can take that line as a recipe.

The function ends where it began, facing the way it began, and that is what
makes the loop so short. The program turns 45 degrees and calls `petal`
again, and the next petal comes out at the new angle. `heading(-90deg)`
points the pen straight up to start, since y grows downward in SVG.

## The petal gets a file of its own

Two changes make the petal a module. The function moves to a new file that
starts with `module;`, and it gets `export` in front. Think of the module
as a toolbox: `export` puts a tool in it for other files to use.

```pathogen
// parts/petals.pathogen
module;

export fn petal(length, spread) {
  let radius = calc(length / (2 * sin(spread)));
  turn(-spread);
  tangentArc(radius, spread * 2);
  turn(180deg - spread * 2);
  tangentArc(radius, spread * 2);
  turn(180deg - spread);
}
```

The program takes it by name, in braces, with the path to the file:

```pathogen
import { petal } from "./parts/petals.pathogen";
```

<mini-workspace src="samples/post58/02-flower/main.pathogen" caption="The same flower from two files. The panel shows main.pathogen; press its name to see parts/petals.pathogen." code-open></mini-workspace>

The drawing is the same, line for line. Three rules are worth knowing
before you write your own:

- **Imports go first,** before `define ViewBox` and everything else.
- **The path is written in full,** with `.pathogen` at the end. `./` starts
  at the folder of the file you're writing in.
- **Only `fn`, `const` and `enum` can be exported.** A module's `let` is
  for the module's own use.

In a workspace, the module is a second file in the tree. You can open it
in the editor while the preview keeps drawing the program that uses it:

![A workspace with the files tree on the left, parts/petals.pathogen open in the editor, and the eight-petal flower in the preview](images/move-a-function-into-a-module-module-open.png "The module is open in the editor. The preview still shows main, the program that imports it, and redraws as the module changes.")

## Your pen, not the module's

The module never draws anything itself. It has no pen, no layers and no
ViewBox. Its functions draw where your program calls them, with your pen.
An imported function answers two questions, in two places:

- **What its words mean** is settled in the module. Any function or
  constant it names is the one in `parts/petals.pathogen`. It can't see your program's
  variables, so whatever it needs from you comes in as an argument. That is
  why `length` and `spread` are parameters.
- **Where it draws** is settled by your program: at your pen, along your
  heading, in your layer, however many of the module's functions the call passes
  through.

Here one petal is called from two layers. Each call lands in the layer it
was made from, with that layer's colours, at that layer's pen:

<mini-workspace src="samples/post58/03-two-layers/main.pathogen" caption="One imported function, two layers. The outer ring is drawn in a pink layer and the inner in a gold one; the inner ring's heading starts half a step round." code-open></mini-workspace>

This is why a module of pen-drawn parts works at all. The module supplies
the shape, and the program decides where it goes, which way it faces and
what it looks like.

The same rule has a sharp edge. While a module loads, nothing in it can
draw or move a pen, and it can't define a layer at its top level. So the
first thing most people try, calling `petal(95, 26deg);` at the bottom of
the module to see it, is an error:

```text
Error: parts/petals.pathogen line 6, col 3: A module has no pen while it loads, so turn can't be called here. Call it inside a path block (@{ … }), which has its own pen, or in an exported fn, which uses the pen of the place that calls it.
  imported from main.pathogen line 1
```

To see a petal, call it from a program.

## What you import is fixed

A module can export values as well as functions. This version keeps two petal
shapes worth reusing. `petal` now takes one shape, a size and a spread
together, and a new function, `ring`, draws a whole ring by calling `petal` and
turning between each:

```pathogen
// parts/petals.pathogen
module;

export const narrow = { size: 95, spread: 18deg };
export const wide = { size: 48, spread: 40deg };

export fn petal(shape) {
  // …the same two arcs, from shape.size and shape.spread.
}

export fn ring(count, shape) {
  for (i in 0..<count) {
    petal(shape);
    turn(360deg / count);
  }
}
```

Suppose the program wants a longer narrow petal, and reaches in to change
the one it imported:

```pathogen invalid
import { narrow } from "./parts/petals.pathogen";

narrow.size = 100;
```

```text
Error: Line 3, col 1: Cannot change narrow — it comes from parts/petals.pathogen, and imported values are fixed. Copy it first: { ...narrow }
```

When a program compiles, the module runs once, and every file that imports
`narrow` shares that one object. If your program could stretch it, another
file in the same drawing that reads `narrow` would get the long petal or
the short one, depending on which ran first. So an imported value can be
read and can't be changed. The message gives the way round it, which is to
make a copy and change that:

```pathogen
import { narrow } from "./parts/petals.pathogen";

let long = { ...narrow, size: 100 };
```

The copy goes one level deep. That is enough for a flat value like this
one; the [docs](/docs#modules-what-you-import-is-fixed) cover values
nested inside values.

## Everything under one name

The program now uses three of the module's four exports. Instead of
listing them, `* as` brings in everything a module exports under one name,
and a dot reaches each one. Each use then says where it comes from:

<mini-workspace src="samples/post58/04-shapes/main.pathogen" caption="Twelve long petals and twelve wide ones. petals.ring draws a ring of any count, petals.wide is the module's own shape, and long is the program's copy of petals.narrow." code-open></mini-workspace>

`petals.ring(12, long)` reads as the module's function and the program's shape.

Look inside `ring`, in the module. It calls `petal` by its bare name,
though `main.pathogen` has no `petal`, only `petals.petal`. `ring` finds
`petal` in its own file, and a `fn petal` of your own in `main.pathogen`
wouldn't change which one it calls. It still draws with your pen. That is
both halves of the last section in one function.

Pick a name that isn't already taken. A built-in's name can't be declared
anywhere: `import * as Color` is an error in your program, and a shape
called `round` is an error in the module itself, since `round` is already
Pathogen's rounding function. Putting it behind `petals.` doesn't help,
because the module can't declare the name in the first place.

## A mistake in the other file

Sooner or later a call goes wrong inside the module. The petal's arcs only
make sense when each side leans less than a right angle, so the module in
the sample above checks this, in a line this post hasn't shown yet.
[`assert(condition, message)`](/docs#debug-assert) stops the compile with
that message when the condition is false:

```pathogen
// parts/petals.pathogen
module;

export fn petal(shape) {
  assert(shape.spread < 90deg, 'a petal spreads less than 90deg to a side');
  // …then the two arcs, as before.
}
```

Open that sample in the playground and give `long` a spread it can't have:

```pathogen
let long = {
  ...petals.narrow,
  size: 100,
  spread: 120deg,
};
```

The error names both places: the line in the module where the check
failed, then the line in your program that started it.

![The workspace's error panel over the foot of the editor: under the heading parts/petals.pathogen, "Line 17: assertion failed: a petal spreads less than 90deg to a side", then "called from main.pathogen line 30"](images/move-a-function-into-a-module-error-other-file.png "The error sits under the module's name. Each line number opens that file at that line.")

The command line prints the same two lines:

```text
Error: parts/petals.pathogen line 17, col 3: assertion failed: a petal spreads less than 90deg to a side
  called from main.pathogen line 30
```

Line 30 is the program's call to `petals.ring`. The call from `ring` to
`petal` isn't listed, because calls inside one file never are. In the
tree, both files carry a red dot: the module, where the check is, and the
program, which can't draw until it's fixed.

## Two drawings, one petal

The wreath is the second drawing, the one that would have had a copy. At
each of twenty stops round a ring, the pen faces along the ring, leans 35
degrees to one side for a leaf, then turns 70 degrees to lean 35 the other
way for a second. Four small flowers sit on top, each a ring of six.

<mini-workspace src="samples/post58/05-wreath/main.pathogen" caption="A wreath from the flower's petal. The sample holds two programs, main.pathogen and flower.pathogen, and the one module they both import." code-open></mini-workspace>

Open this one in the playground and it arrives as a workspace with both
programs. In `parts/petals.pathogen`, change `wide`'s `spread` from
`40deg` to `50deg`. The preview redraws the wreath, and its four flowers
open up. (`wide`'s `size` won't reach the wreath, which sets its own.)

The preview shows one program at a time. Click the `main` chip beside the
zoom controls for the program list: a dot marks each program that uses
the file you're editing, and both are marked. Choose `flower`, and its
inner ring has opened the same way. There is one petal now.

## Where to go next

The wreath's workspace has four files in it, and this post has said very
little about how they got there. The next part,
[One Workspace, Several Files](/blog/one-workspace-several-files), is the
tour: the tree, the tabs, which program the preview shows,
and what happens to an import when its file moves.

The [Modules](/docs#modules-modules) page has the full rules, including
what this post skipped: ids for gradients and masks made in a module,
fonts a module loads, and the list of every error with its message.
