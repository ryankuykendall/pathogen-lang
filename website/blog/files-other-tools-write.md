---
title: "Files Other Tools Write: GeoJSON, TopoJSON and FOLD"
slug: files-other-tools-write
date: 2026-12-17
description: "Three data formats that other tools write, each imported as it is: a coastline from a GeoJSON file, the world's countries from a TopoJSON file, and the crease pattern a paper crane starts from, out of a FOLD file."
series: "A Program Is a Set of Files"
seriesPart: 4
---

<!--
  Screenshots (project-docs/modules-articles/a4/shoot-files-other-tools-write.ts
  takes both, light and dark; take them again when the editor's hover or the New
  data file… dialog change):
  - images/files-other-tools-write-new-data-file.png: the first sample as a
    workspace; New data file…, "towns" typed, its list of kinds open.
  - …-hover-fold.png: the last sample as a workspace, the pointer on `pattern`.
  The data (project-docs/modules-articles/a4/build-data.ts builds all three
  files, and says where each came from):
  - iceland.geojson: Iceland's main island from Natural Earth's 1:50m countries,
    as world-atlas 2.0.2 publishes them, written out as GeoJSON; six towns added.
  - countries.topojson: world-atlas 2.0.2's countries-110m.json, byte for byte
    (ISC licence, kept beside it in the sample's folder; Natural Earth's data is
    in the public domain).
  - bird-base.fold: worked out in build-data.ts, which checks its folds against
    Maekawa's and Kawasaki's rules at every vertex.
-->

*Part 4 of 6 in A Program Is a Set of Files — data files that other
tools write, imported as they are.*

> **Series: A Program Is a Set of Files**
> 1. [Move a Function into a Module](/blog/move-a-function-into-a-module) — a petal, a flower and a wreath
> 2. [One Workspace, Several Files](/blog/one-workspace-several-files) — a deck of cards
> 3. [The Table Says Where: JSON, YAML and CSV Files](/blog/the-table-says-where) — a star chart
> 4. **Files Other Tools Write: GeoJSON, TopoJSON and FOLD** (this post) — a coastline, a world map and a paper crane's first folds
> 5. [Bring Your Own Font File](/blog/bring-your-own-font-file) — a neon sign
> 6. [Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart) — a paper-cut bird and a flock

> **Prerequisites:** This post assumes you have imported a data file by a
> name and looped over it ([part 3](/blog/the-table-says-where)), and
> written a module ([part 1](/blog/move-a-function-into-a-module)). The
> reference is [Data Imports](/docs#data-import-json).

Part 3's files were ones you would write yourself: a table, a list, some
settings. Many of the best data files are written by other tools. A
mapping tool saves a coastline. An atlas project publishes the borders of
every country. An origami program saves a crease pattern.

Three of those formats are JSON under another extension: `.geojson`,
`.topojson` and `.fold`. Pathogen imports each one by a name, as it is.
This post draws from all three.

## What to know first

- **Pathogen reads the file, and nothing more.** It knows these three
  extensions hold JSON. It doesn't know what a coastline or a crease is,
  and it has no map projections. Each drawing below is a few lines that
  walk the format's own structure.
- **The file keeps its own name.** No renaming to `.json`:
  `import island from "./data/iceland.geojson";`.
- **The numbers come as the file has them.** A map file gives longitude
  and latitude in degrees, longitude first, with north up. A drawing's y
  grows downward, so every program here flips it.
- **`polygon` and `arc` are taken,** as `star` was in part 3: both are
  built-in functions. A program that walks a map file wants those names,
  and has to call its variables something else.
- **A TopoJSON file needs a reader** before it can be drawn. This post
  writes one, as a module of about seventy-five lines that you can copy.
- **Size.** A workspace takes a data file up to 5 MB. The world map here
  is a coarse one, 108 KB.

In a workspace, **New data file…** offers all three kinds, after the ones
from part 3:

![The New data file… dialog with "towns" typed, and its list of kinds open: .json, .csv, .tsv, .yaml, then .geojson "places and shapes on a map", .topojson "maps with shared borders" and .fold "origami crease patterns"](images/files-other-tools-write-new-data-file.png "New data file…. The last three kinds are this post's.")

More often you won't make one of these files. You'll upload one that a
tool saved, by dragging it onto the workspace's tree.

## GeoJSON: a coastline

GeoJSON is how mapping tools pass shapes around. This file holds the
coast of Iceland's main island, from [Natural Earth](https://www.naturalearthdata.com),
a public-domain map of the world. With its 453 places cut to three, it
looks like this:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "name": "Iceland",
        "kind": "coast"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [-15.543, 66.229],
            [-15.428, 66.224],
            [-15.241, 66.259]
          ]
        ]
      }
    }
  ]
}
```

Read it from the outside in:

- **A `FeatureCollection`** holds a list of **features**: things on the
  map.
- **A feature** has `properties`, which say what it is, and a `geometry`,
  which says where.
- **A geometry** has a `type` and its `coordinates`. For a `Polygon`, the
  coordinates are a list of rings: the outline first, then any holes.
- **A ring** is a list of places, each a pair: longitude, then latitude.
  This one has 453 of them.
- **A country with islands is a `MultiPolygon`:** a list of polygons, each
  a list of rings, so one level deeper. This file keeps only the main
  island, as one `Polygon`. A map file of your own will likely have both
  kinds, and the world map below reads both.

So the coast is `island.features[0].geometry.coordinates[0]`, and drawing
it is one loop:

<mini-workspace src="samples/post61/01-coast/main.pathogen" caption="Iceland's coast: 453 places from data/iceland.geojson, joined in order." code-open></mini-workspace>

The function `place` does what Pathogen won't do for you. It takes a
longitude and a latitude and says where on the page they go:

- **North is up,** so it takes the latitude away from the map's top edge.
- **A degree of longitude isn't as wide as a degree of latitude,** except
  at the equator. At Iceland, 65 degrees north, it is less than half as
  wide: `cos(65deg)` is 0.42. Without that line the island comes out
  stretched to more than twice its width.

That is a map projection, the simplest there is: mapmakers call it
equirectangular. It's good for one island. A map of a continent needs a
better one, which is more than this post covers.

## A feature's properties are data too

The same file can hold more than one kind of thing. This copy has six
more features, each a town: a `Point`, whose coordinates are one place.

```json
{
  "type": "Feature",
  "properties": {
    "name": "Reykjavík",
    "kind": "town"
  },
  "geometry": {
    "type": "Point",
    "coordinates": [-21.94, 64.15]
  }
}
```

The program reads each feature's `properties.kind` and lets it choose how
the feature is drawn: a line for the coast, a dot and a name for a town.

<mini-workspace src="samples/post61/02-places/main.pathogen" caption="The coast and six towns from one file. Each feature's kind chooses its layer; a town's name is its label." code-open></mini-workspace>

`kind` isn't part of GeoJSON. The format leaves `properties` to whoever
makes the file, so open yours in the editor and see what its features
carry before you write the loop.

## TopoJSON: every border once

Draw two neighbouring countries from a GeoJSON file and their shared
border is in the file twice, once for each. TopoJSON stores it once. The
file keeps a list of **arcs**, stretches of border, and each country lists
the numbers of the arcs that go round it.

That, and the whole numbers described below, make the file small. The
world's 177 countries, with 8,246 places on their borders, fit in 108 KB.
It also means the file can't be drawn as it is. Three things stand between
the file and a line:

- **The places are whole numbers, not degrees,** in most published files,
  this one among them. The file's `transform` says how to turn them back:
  multiply by `scale`, add `translate`. The reader below expects a file
  with a `transform`, and says so if it's given one without.
- **Each place is a step from the one before,** not a position of its
  own. To find where an arc goes, add its steps up.
- **A negative arc number means the arc walked backwards.** A border runs
  one way for the country on its left and the other way for the country on
  its right. `-1` is arc 0 backwards, `-2` is arc 1.

Pathogen reads the file without complaint. Turning it into rings is your
program's job, and this is what a module is for. Here is the reader,
`parts/topojson.pathogen`, and the world drawn with it:

<mini-workspace src="samples/post61/03-world/main.pathogen" caption="177 countries from data/countries.topojson, read by the module parts/topojson.pathogen. Iceland, found by its name, is in red. Press the file's name to see the module and the second program." code-open></mini-workspace>

The module exports two functions:

- **`arcsOf(topology)`** works every arc out once, as places in degrees.
- **`ringsOf(arcs, shape)`** gives the rings of one country, each a list
  of places, ready for the same loop that drew Iceland.

One more thing in it is about the world, not the format. Longitude starts
again at 180 degrees, and Russia crosses that line. Drawn naively, its
eastern tip jumps to the other side of the map and drags a streak across
the whole sheet. The module carries such a shape on past the line
instead, which is why the map has room on its right.

The program that uses the module is short, and it never mentions steps,
scales or backwards arcs.

The sample has a second program, `iceland.pathogen`, which imports the
same reader and draws one country out of the world's file, at the size of
the first map in this post. Open it from the file list above and the
preview draws it. Iceland is about twenty places here, where the first
file had 453. That is what "coarse" means: a map of the whole world has
no room for fjords.

The data is [world-atlas](https://github.com/topojson/world-atlas), which
packages Natural Earth as TopoJSON, at its coarsest scale. The file is in
the sample as the project publishes it, not a byte changed. Its licence
is at the end of this post, under "The map data".

## FOLD: a crease pattern

A crease pattern is the map of an origami model: every fold, drawn on the
flat sheet. [FOLD](https://github.com/edemaine/fold) is the format
origami software saves one in. This is the whole file for the **bird
base**, the folded shape every paper crane starts from:

```json
{
  "file_spec": 1.1,
  "file_creator": "pathogen.studio blog",
  "file_title": "Bird base",
  "file_classes": ["singleModel"],
  "frame_classes": ["creasePattern"],
  "frame_unit": "mm",
  "vertices_coords": [
    [0, 0],
    [400, 0],
    [400, 400],
    [0, 400],
    [200, 200],
    [200, 0],
    [400, 200],
    [200, 400],
    [0, 200],
    [200, 82.843],
    [317.157, 200],
    [200, 317.157],
    [82.843, 200],
    [141.421, 141.421],
    [258.579, 258.579]
  ],
  "edges_vertices": [
    [0, 5],
    [5, 1],
    [1, 6],
    [6, 2],
    [2, 7],
    [7, 3],
    [3, 8],
    [8, 0],
    [4, 9],
    [4, 10],
    [4, 11],
    [4, 12],
    [1, 4],
    [4, 3],
    [0, 9],
    [0, 12],
    [1, 9],
    [1, 10],
    [2, 10],
    [2, 11],
    [3, 11],
    [3, 12],
    [9, 13],
    [13, 12],
    [10, 14],
    [14, 11],
    [0, 13],
    [13, 4],
    [4, 14],
    [14, 2],
    [5, 9],
    [6, 10],
    [7, 11],
    [8, 12]
  ],
  "edges_assignment": [
    "B", "B", "B", "B", "B", "B", "B", "B", "M", "M", "M", "M", "V", "V", "M",
    "M", "M", "M", "M", "M", "M", "M", "V", "V", "V", "V", "F", "F", "F", "F",
    "F", "F", "F", "F"
  ]
}
```

Three lists carry the pattern:

- **`vertices_coords`**: where each point is. Fifteen points.
- **`edges_vertices`**: each crease, as two numbers, each a point's place
  in `vertices_coords`. `[0, 5]` runs from point 0 to point 5.
- **`edges_assignment`**: what each crease is. It lines up with
  `edges_vertices` by position: the first letter is the first crease's.
  - `V` is a **valley fold**: the paper folds toward you, and the crease
    sinks like a valley.
  - `M` is a **mountain fold**: the paper folds away from you, and the
    crease stands up as a ridge.
  - `B` is the paper's edge.
  - `F` is a crease that lies flat. In this file those are creases made on
    the way and opened out again.

A file from another tool may also have `U`, a crease whose direction
isn't decided. The program below draws the four letters above and leaves
any other out.

The editor shows what the file holds, as for any data file:

![A workspace with main.pathogen open and a box over its import line: "pattern — imported data" and, under it, "data/bird-base.fold · an object with 9 keys: file_spec, file_creator, file_title, file_classes, frame_classes, frame_unit, vertices_coords, edges_vertices, edges_assignment"; the preview shows the crease pattern](images/files-other-tools-write-hover-fold.png "Hover on the imported name. The keys are the file's own, underscores and all.")

Drawing it is one loop over the edges, run once for each kind of line:

<mini-workspace src="samples/post61/04-crease-pattern/main.pathogen" caption="The bird base as a sheet to print. Mountain folds are red dash-dot-dot lines and valley folds blue dashes, as many folders draw them; the grey lines are creases that end up flat." code-open></mini-workspace>

`for ([edge, index] in pattern.edges_vertices)` gives each edge with its
position in the list, and that position finds its letter in
`edges_assignment`. A key with an underscore in it reads with a dot like
any other.

The file says its unit is millimetres, but a drawing has no unit of its
own: the square is 400 of the sheet's 460 units across. To print it at
the size of your paper, [export a PDF](/docs#exporting-page-sizing) with
**Page size** set to **Match artwork**, and type the width you want. For a
15 cm square, make the artwork 17.25 cm wide.

## What the three have in common

None of these files was written for Pathogen, and none had to be changed.
Each time the work was the same:

1. **Find out how the file is laid out.** Hover on the imported name, or
   open the file in the editor.
2. **Write the few lines that walk it.** One loop for a ring of places or
   a list of edges.
3. **Say where a place goes on the page.** A function that turns the
   file's numbers into a point: `place`, in every program here.
4. **If the walking is more than a few lines, put it in a module.** The
   TopoJSON reader is one file, and the program that draws the world never
   looks inside it.

## Where to go next

Every file so far has been text. The next part,
[Bring Your Own Font File](/blog/bring-your-own-font-file), adds a kind of file a program can't read as
text at all, and uses it to set a sign in neon.

[Data Imports](/docs#data-import-json) has the rules for JSON files,
these three kinds among them.

## The map data

The coastline and the borders in this post's samples are
[Natural Earth](https://www.naturalearthdata.com)'s, which is in the
public domain. They come by way of
[world-atlas](https://github.com/topojson/world-atlas) 2.0.2:
`countries.topojson` is its `countries-110m.json` unchanged, and
`iceland.geojson` is Iceland's main island taken from its
`countries-50m.json`. The six towns' positions are the ones their
Wikipedia articles give, to two places. world-atlas is published under
the ISC licence:

```text
Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```
