---
title: "A Route on the Wall"
slug: a-route-on-the-wall
date: 2026-12-27
description: "A print of a walk from a kit and a table: a module that fits a route's line to a page, works out its length from its places, draws its profile with labels at its high point and at the lakes it passes, each giving the walk's height there, and letters a title under it, and a YAML file with a row for each order. The route is a real one, the Enchantments through-hike, from OpenStreetMap, with heights from the US Geological Survey. The program won't draw a print when the file's places don't add up to the distance on the order, a second program shows where a file has a stretch missing, and the last step is a PDF at the paper's size."
series: "A Kit and a Table"
seriesPart: 8
---

<!--
  Screenshots (project-docs/modules-articles/b8/shoot-route.ts takes them,
  light and dark; take them again when the file tree, the program chip or
  the Export dialog change, and when the fifth sample's drawings, its
  orders.yaml or the first lines of its programs change, since they are in
  the pictures):
  - images/a-route-on-the-wall-files.png: the fifth sample as a workspace
    named "Enchantments", main.pathogen open, the tree showing every file,
    the print in the preview.
  - …-proof.png: the same workspace with proof.pathogen open, its import
    changed to data/forest-service.geojson, proof chosen in the program
    list, and the preview showing the long orange step across the gap.
  - …-background.png: the inspector's Canvas section with Background set
    to the first order's colour, and the colour picker shut.
  - …-export.png: the Export dialog on main.pathogen with PDF chosen and
    the page set to the artwork's size, 29.7 cm wide.
  The route is OpenStreetMap's data (ODbL): the notice is in the data
  file's properties, in a comment at the top of each program, in the
  drawing of every print, and in this post. The heights are the US
  Geological Survey's (public domain), credited in the same places.
  project-docs/modules-articles/b8/build-data.ts is the record of where
  both data files came from and what was done to them, and writes the
  numbers this post states to b8/facts.json. Nothing in this post was
  printed on paper, and the post says so. What it says about other tools,
  the hike and the licences comes from pages opened and read on
  2026-12-22, listed with what each says in b8/sources.md; the post
  paraphrases and links them. Each message quoted below was produced from
  the post's samples, changed as the post says: b8/quoted-messages.ts
  prints them again. b8/check-route.ts works the lengths out a second way.
  b8/verify-post.ts reads the page as a reader meets it, on the dev stack.
-->

*Part 8 of A Kit and a Table — a print of a real walk, sized and worded
by a row of a table, and held to the distance the order states.*

> **Series: A Kit and a Table**
> 1. [One Chord Box, Twelve Keys](/blog/one-chord-box-twelve-keys) — a worksheet of chord diagrams
> 2. [A Weaving Draft Is Three Lists](/blog/a-weaving-draft-is-three-lists) — a twill sampler, and houndstooth from a yarn list
> 3. [A Sampler from a Thread List](/blog/a-sampler-from-a-thread-list) — a cross-stitch chart with a key that counts itself
> 4. [One Guest List, Every Place Card](/blog/one-guest-list-every-place-card) — a sheet of cards, each cut and lettered for one guest
> 5. [A Box That Fits Its Plywood](/blog/a-box-that-fits-its-plywood) — five panels whose joints follow the sheet they are cut from
> 6. [A Carton from Three Numbers](/blog/a-carton-from-three-numbers) — a shipping carton's blank, from the size of its inside and the board it is cut from
> 7. [A Crease Pattern That Checks Itself](/blog/a-crease-pattern-that-checks-itself) — a sheet of one folded unit, repeated, with every point held to the rules of flat folding
> 8. **A Route on the Wall** (this post) — a print of a walk, from its file and a row of an order table

> **Prerequisites:** This post uses a module
> ([Move a Function into a Module](/blog/move-a-function-into-a-module)),
> a YAML file ([The Table Says Where](/blog/the-table-says-where)), a
> GeoJSON file ([Files Other Tools Write](/blog/files-other-tools-write))
> and a font file ([Bring Your Own Font File](/blog/bring-your-own-font-file)),
> and assumes you have met them. Its finished project has two programs
> in one workspace, as
> [One Workspace, Several Files](/blog/one-workspace-several-files)
> explains. The references are [Modules](/docs#modules-modules) and
> [Data Imports](/docs#data-import-data-imports).

Each post in this series takes one craft and builds the same two things:
a **kit**, which is a module of
[functions](/docs#syntax-functions) written once, and a **table**, which
is a data file a person who doesn't program can edit. This last one is
for someone who makes prints of journeys: a walk, a race, a ride, drawn
as one line with a few words under it. The piece it ends with is a print
of a real hike, ready to send to a print shop.

## The chore

A print like this is the same job every time. Someone sends the record
of where they went, and what the print should say. The line has to fit
the paper. The words have to fit under it. The distance on the print
has to be the distance they covered. Then the next order comes, with
another paper size and other colours, and it is done again.

Tools that do this exist.
[GpxTrackPoster](https://github.com/flopp/GpxTrackPoster) is one that
is open to read: it takes a folder of GPS tracks and writes a poster as
an SVG file, in one of several layouts.

What this post adds is small and in one place. The look of the print is
a module you can read and change. An order is a row of a table. And
before anything is drawn, the program adds up the length of the line it
was given and compares it with the distance the order prints, because a
file with a stretch missing still draws a handsome line.

## The project's files

This is where the post ends up: one workspace, and in it a module, a
table, two files of the same walk, a font and two programs.

![The playground with a workspace named "Enchantments". The file tree lists a data folder with enchantments.geojson, forest-service.geojson and orders.yaml, a fonts folder with BebasNeue-Regular.ttf, a parts folder with poster.pathogen, then main.pathogen, proof.pathogen and last pathogen.json with a lock beside it. main.pathogen is open in the editor, and the preview shows the print: pale paper, and on it a dark green line that runs down from the upper left, across, and up to the upper right, with an orange ring where it starts and an orange ring with a dot in it where it ends. Under the line is the walk's profile, a pale orange shape that rises to one peak a third of the way along and falls away to the right, with seven small labels standing upright over it, each on a thin dashed line: "3,399 FT START", "5,577 FT COLCHUCK LAKE", "7,831 FT AASGARD PASS", "6,893 FT LAKE VIVIANE", "5,440 FT SNOW LAKES", "4,944 FT NADA LAKE" and "1,371 FT FINISH". Under the profile, in capital letters: "THE ENCHANTMENTS", "CENTRAL CASCADES, WASHINGTON", "18 MILES · 14 AUGUST 2026", and the two ends as coordinates. At the foot, in small type: "Map data from OpenStreetMap · openstreetmap.org/copyright · Heights: U.S. Geological Survey"](images/a-route-on-the-wall-files.png "The whole project: a kit for prints, a table of orders, two files of one walk, a font, the program that draws a print, and one that checks a file by eye. Map data from OpenStreetMap, openstreetmap.org/copyright. Heights: U.S. Geological Survey.")

- **`parts/poster.pathogen` is the kit:** how a walk is fitted to a
  page, how its length is worked out, and how a print looks.
- **`data/orders.yaml` is the table:** a row for each order, and the
  papers an order can name.
- **`data/enchantments.geojson` is the walk,** from OpenStreetMap, with
  the height of the ground at each of its places.
- **`data/forest-service.geojson` is three trails from another
  source,** put end to end for this post. None of the three covers the
  stretch over the pass, so as a file of this walk it has a gap, and it
  is there to be caught.
- **`fonts/BebasNeue-Regular.ttf` is the font** the lettering is drawn
  in.
- **`main.pathogen` draws an order's print,** and won't draw one whose
  distance and file disagree.
- **`proof.pathogen` is a check you can look at:** the file's places,
  one dot each, with a mark where two are far apart.
- **`pathogen.json` lists the workspace's programs.** It has a lock
  because the workspace keeps it up to date.

The sections below build these one at a time, starting with no kit at
all.

## What to know first

- **Nothing here was printed on paper.** The arithmetic is checked: the
  walk's length is worked out a second way, with the full formula for a
  sphere, and the two agree. The PDF's page was measured. Neither is a
  sheet from a print shop in your hands.
- **The walk is real, and its file is OpenStreetMap's.** It is the
  Enchantments through-hike in Washington State, which the Washington
  Trails Association
  [gives as 18.0 miles one way](https://www.wta.org/go-hiking/hikes/enchantment-lakes).
  The order's name, date and words are made up.
- **OpenStreetMap's data comes with two conditions.**
  [Its data is open, under the Open Database License](https://www.openstreetmap.org/copyright).
  A print made from it
  [carries a credit](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines),
  such as "Map data from OpenStreetMap", with the address
  `openstreetmap.org/copyright` printed out. A copy of the data, changed
  or not, stays under the same licence and says so. The kit letters the
  credit, and the file names its licence in its own `properties`. The
  print itself is yours to sell: the licence's
  [own FAQ](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ)
  says a finished work made from the data can carry whatever terms you
  like, and that the same-licence rule is for the data. A track from
  your own watch isn't OpenStreetMap's data, and the kit prints no
  credit for a file that names none.
- **The heights are the US Geological Survey's.** Its
  [3D Elevation Program](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer)
  answers how high the ground is at a place, and
  [what the Survey produces is in the public domain](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits),
  with a credit asked for. They are heights of the ground under the
  line on the map, not readings from anyone's watch.
- **A length of 1 in a drawing is a millimetre,** by agreement, as in
  the last three posts. This time the last step makes it so: the PDF
  export is told the print's width.

## A walk is a list of places

[Part 4 of the first series](/blog/files-other-tools-write) drew a
coastline from a GeoJSON file, where the coast was a `Polygon`: a ring
that closes on itself. A walk is a `LineString`: one list of places, in
the order they were walked. With its 638 places cut to three, and its
five named places cut to one, the file looks like this:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "name": "The Enchantments",
        "from": "Stuart Lake trailhead",
        "to": "Snow Lakes trailhead",
        "credit": "Map data from OpenStreetMap",
        "terms": "openstreetmap.org/copyright",
        "licence": "Open Database License (ODbL) 1.0: opendatacommons.org/licenses/odbl/1-0",
        "changes": "30 ways joined into one line and cut from 2414 points to 638. Taken 2026-12-23.",
        "heights": "Heights: U.S. Geological Survey",
        "heightsAre": "metres, each place's third number, from the 3D Elevation Program of the U.S. Geological Survey (public domain)"
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [-120.82077, 47.52779, 1036],
          [-120.82099, 47.52774, 1037],
          [-120.82094, 47.52741, 1041]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Aasgard Pass",
        "kind": "pass"
      },
      "geometry": {
        "type": "Point",
        "coordinates": [-120.82245, 47.48078]
      }
    }
  ]
}
```

Each place is longitude first, then latitude, then a third number that
this section leaves alone: the height of the ground there, in metres.
The features after the first are named places beside the walk, each a
`Point`. Both come back further down. The `properties`
are whatever the file's maker put there. Here they say where the data
came from and what was done to it: in OpenStreetMap this walk is 30
separate pieces of path, named Stuart Lake Trail, Colchuck Lake Trail,
Aasgard Pass Trail and Snow Lakes Trail. A script joined them end to
end, and dropped every place that lay within about 5 metres of the
line drawn without it. That left 638 of 2,414.

The places are `track.features[0].geometry.coordinates`, and drawing
them is one loop:

<mini-workspace src="samples/post71/01-line/main.pathogen" caption="The Enchantments through-hike: 638 places from data/enchantments.geojson, joined in order. The walk starts at the upper left and ends at the upper right. Map data from OpenStreetMap, openstreetmap.org/copyright." code-open></mini-workspace>

Part 4 chose its map's corner and its scale by hand. A kit can't: the
next order is a walk somewhere else. So the program finds the smallest
box of longitude and latitude that holds every place:

```pathogen
let west = places[0][0];
let east = places[0][0];
let south = places[0][1];
let north = places[0][1];
for (lonLat in places) {
  west = min(west, lonLat[0]);
  east = max(east, lonLat[0]);
  south = min(south, lonLat[1]);
  north = max(north, lonLat[1]);
}
```

Then it fits that box to a `frame`, the part of the page the walk may
fill:

```pathogen
let narrow = cos(rad((south + north) / 2));
let across = (east - west) * narrow;
let down = north - south;
let perDegree = min(frame.width / across, frame.height / down);
```

- **`narrow`** is the rule from part 4: a degree of longitude is
  narrower than a degree of latitude, by the cosine of the latitude.
  `cos` takes its angle in radians, and
  [`rad`](/docs#stdlib-angle-conversion) turns degrees into them. At
  47.5 degrees north, `narrow` is 0.68.
- **`across` and `down`** are the box's size, both in degrees of
  latitude, so that they can be compared.
- **`perDegree`** is the scale: how many units of the drawing one
  degree of latitude takes. `min` takes the smaller of the two scales
  that would fill the frame one way or the other, so the walk fits
  both ways.

In this frame the walk's height is what fills it, so the program
centres it from left to right. In a narrower frame its width would,
and the same lines would centre it up and down.

## How long is it

The print will say how far the walk was, and the file can say so too:
add up the distance from each place to the next.

<mini-workspace src="samples/post71/02-length/main.pathogen" caption="The same walk with its length, worked out from its places, and a ring at each end. Map data from OpenStreetMap, openstreetmap.org/copyright." code-open></mini-workspace>

```pathogen
fn metresBetween(here, there) {
  let north = (there[1] - here[1]) * metresPerDegree;
  let east = (there[0] - here[0]) * metresPerDegree * cos(rad(here[1]));
  return sqrt(north * north + east * east);
}
```

A degree of latitude is the same distance everywhere: the Earth's
[mean radius, 6,371 km](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html),
times two pi, over 360, which is 111,195 metres. The program keeps
that number as `metresPerDegree`. A degree of longitude
is that times the cosine of the latitude again, this time the place's
own. Two places a few hundred metres apart are
so far north of each other and so far east, and the distance between
them is the long side of that right triangle.

```pathogen
let metres = 0;
for ([lonLat, index] in places) {
  if (index > 0) {
    metres = metres + metresBetween(places[index - 1], lonLat);
  }
}
let miles = metres / 1609.344;
```

`for ([lonLat, index] in places)` gives the loop each place and its
number, so `places[index - 1]` is the place before.

The answer is 17.6 miles, and three numbers are worth setting side by
side:

| | Miles |
|---|---|
| The hike, as the Washington Trails Association gives it | 18.0 |
| OpenStreetMap's line, all 2,414 places | 17.94 |
| The file in this post, 638 places | 17.57 |

Cutting places cuts corners, and the file is 2 percent shorter than
the line it was cut from. Keep that number in mind: the check further
down has to allow for it.

The words under the drawing are a
[text layer](/docs#layers-textlayer), and
[`toFixed`](/docs#stdlib-formatting) writes a number with a set count
of decimals: `toFixed(miles, 1)` is `'17.6'`. The same function makes
a place readable:

```pathogen
fn coordinates(lonLat) {
  let northSouth = lonLat[1] < 0 ? 'S' : 'N';
  let eastWest = lonLat[0] < 0 ? 'W' : 'E';
  return `${toFixed(abs(lonLat[1]), 4)}° ${northSouth}, ${toFixed(abs(lonLat[0]), 4)}° ${eastWest}`;
}
```

A latitude below zero is south and a longitude below zero is west, so
`[-120.82077, 47.52779]` reads *47.5278° N, 120.8208° W*. Four decimals
of a degree is about eleven metres, which is plenty for a print.

## How high it goes

The line on the map says where the walk went, and nothing of the climb.
This walk starts at 3,399 feet, tops out at 7,831 and ends at 1,371,
and the file knows it: each place's third number is the height of the
ground there, in metres.

<mini-workspace src="samples/post71/03-heights/main.pathogen" caption="The walk's profile: how far along, from left to right, and how high. The ring is its highest place. Map data from OpenStreetMap, openstreetmap.org/copyright. Heights: U.S. Geological Survey." code-open></mini-workspace>

A **profile** is the walk drawn a second way: how far along it you
are, from left to right, against how high you are. The first of those
is the sum from the section before, kept as it grows:

```pathogen
let along = [0];
let total = 0;
for ([lonLat, index] in places) {
  if (index > 0) {
    total = total + metresBetween(places[index - 1], lonLat) / 1609.344;
    along.push(total);
  }
}
```

`along` ends up with a number for each place: how many miles of the
walk are behind it. The second is already in the file, as
`lonLat[2]`. One loop finds the lowest place and the highest, each by
its number in the list:

```pathogen
let lowest = 0;
let highest = 0;
for ([lonLat, index] in places) {
  if (lonLat[2] < places[lowest][2]) {
    lowest = index;
  }
  if (lonLat[2] > places[highest][2]) {
    highest = index;
  }
}
let low = places[lowest][2];
let high = places[highest][2];
```

With those, a place's spot in the strip is two shares: how far along
out of the whole length, and how high out of the whole range.

```pathogen
fn spot(index) {
  let x = strip.x + along[index] / total * strip.width;
  let y = foot - (places[index][2] - base) / (high - base) * strip.height;
  return Point(x, y);
}
```

`base` is a little under the lowest place, so that the lowest place
sits a fifth of the way up the strip and the shape has some body under
it. The shape itself is the line through every spot, then down to the
strip's foot and back.

The heights are metres, and this print is in miles and feet. A foot is
0.3048 of a metre, and the sample's `feet` divides by that, rounds, and
puts a comma after the thousands, since `toFixed` doesn't.

The Washington Trails Association
[gives the hike's highest point as 7,800 feet](https://www.wta.org/go-hiking/hikes/enchantment-lakes).
The file's highest place is at 7,831.

## The kit

### The walk's sums

Put that work in a [module](/docs#modules-modules), a file that starts
with `module;` and marks what other files may use with `export`, and
you have half the kit:

- **`metresBetween`, `coordinates` and `feet`,** as they are above.
- **`steps`,** a new function, which returns the list of distances from
  each place to the next, and **`miles`,** now a function too, which
  adds that list up. **`milesAlong`** is the list `along` from the
  section before.
- **`placesOf`,** which takes the walk's feature and returns its
  places. A walk recorded in several pieces is a `MultiLineString`, a
  list of lines, and `placesOf` puts the pieces end to end.
- **`fit`,** which is the box and the scale above as one function. It
  takes the places and a frame, and returns the walk as a list of
  [points](/docs#syntax-points) on the page.

`routeLine` draws the line through those points:

```pathogen
// parts/poster.pathogen
module;

export fn routeLine(points) {
  let start = points[0];
  M start.x start.y
  for (point in points) {
    L point.x point.y
  }
}
```

### The look

The other half is the look, and a look has to serve every order. So
nothing in it is a fixed size or a fixed colour.

**Sizes are shares of the page.** `layout` takes a page and says where
things go, each as a fraction of its width or height. `unit` is a
hundredth of the page's width, and line widths and letter heights are
so many units. The same layout is right on A4 and on a poster more
than four times its area.

**Colours are the order's.** `look` returns a
[style](/docs#syntax-style-blocks) for each layer, with the order's
colours written in:

```pathogen
// parts/poster.pathogen
module;

export fn look(order, page) {
  let unit = page.width / 100;
  return {
    sheet: #{
      fill: ${order.background};
      stroke: none;
    },
    route: #{
      fill: none;
      stroke: ${order.ink};
      stroke-width: ${unit * 0.55};
      stroke-linejoin: round;
      stroke-linecap: round;
    },
  };
}
```

`${order.ink}` puts a value into a style, as it does into text. The
listing shows two of the seven styles; the kit's `look` has the rest.

### Lettering

**Lettering is outlines.** An SVG file
[names a font and doesn't carry it](/docs#exporting-svg-export), so
text looks different wherever the font is missing. The title is drawn
as shapes, which look the same everywhere:
[`PathBlock.fromGlyph`](/docs#path-blocks-pathblockfromglyphtext-styles)
turns a line of text into the outline of each letter, in a
[font file the workspace holds](/docs#workspace-files-font-files).
[Part 4 of this series](/blog/one-guest-list-every-place-card) wrote a
function that draws such a line with its middle at a point, and makes
it smaller if it is wider than the room it has. This kit's `lettering`
is that function with one thing added, a size:

```pathogen
// parts/poster.pathogen
module;

export fn lettering(words, face, at, set) {
  let glyphs = PathBlock.fromGlyph(words, face);
  let width = 0;
  for (glyph in glyphs) {
    width = width + glyph.advanceWidth;
  }
  let scale = min(set.size / 100, set.room / width);
  let x = at.x - width * scale / 2;
  for (glyph in glyphs) {
    if (!glyph.isEmpty) {
      glyph.scale(scale, scale).drawTo(x, at.y);
    }
    x = x + glyph.advanceWidth * scale;
  }
}
```

`face` is the font at a size of 100, so a scale of `set.size / 100`
sets the line at a font size of `set.size`. In this font the capital
letters come out shorter than that number. `min` takes that scale or
the one that makes the line exactly fill `set.room`, whichever is
smaller. A customer's title can be any length, and it will fit.

`titleBlock` calls `lettering` four times: the title, a subtitle, how
far and when, and the two ends as coordinates. `endRings` marks the
ends on the line itself: a ring where the walk starts, and a ring with
a dot in it where it ends.

### The profile's labels

The print has the profile of the section before under its map, and a
label there has to earn its room. The kit labels two kinds of place.

**The walk's high and low points.** `highsAndLows` goes along the walk
and keeps the highest place it has passed. Once the walk is 60 metres
below that place, the place was a high point, and the walk is on its
way down. Then it keeps the lowest place and waits for a rise of 60
metres, in the same way. Here the top is at 2,387 metres, and when the
walk is down to 2,327 the kit knows. The two ends are always in the
list, and a dip or a bump of less than 60 metres beside either end
isn't. For this walk the list is three places: the start, one high
point and the finish. The Enchantments is one long climb and one
longer way down. The function is in the kit to read.

**The named places in the file.** `labelled` adds every feature after
the first that is a `Point` with a name, each at the place of the walk
nearest to it. A high or low point within 400 metres of that place
takes the name, which is how the high point comes to be called Aasgard
Pass. A named place whose label would stand that near another label
is left out, and so is one more than a kilometre from the walk. The line that does it, `label.name = place.name;`,
[writes a value into an object](/docs#objects-writing-properties) the
loop already holds. The list of named places is the seller's to edit:
five are in this file, and a file with none gets three labels and no
names but Start and Finish.

**A label's height is the walk's.** It is the height of the walk at
the labelled place, not of the thing the place is named for. The high
point is about a hundred metres from the pass, and the walk's place
nearest the pass itself is 11 metres lower. A lake's label gives
the height of the path where it passes nearest, which is above the
water.

A label stands upright over its point, so that labels can stand close
together. `upright` is `lettering` turned a quarter turn: each letter
gets `.rotate(-90deg)` before it is drawn, and the line advances up the
page and not across it.

### The program

<mini-workspace src="samples/post71/04-poster/main.pathogen" caption="A print on A4, from the kit and one order written in the program. Under the map is the walk's profile, with seven labels: its two ends, its high point, and four lakes it passes, each with the walk's height there. The lettering is Bebas Neue, drawn as outlines. The small line at the foot is the credit the two sources ask for: map data from OpenStreetMap, openstreetmap.org/copyright, and heights from the U.S. Geological Survey." code-open></mini-workspace>

The program is now mostly names. It loads the font, writes an order as
an [object](/docs#objects-objects), and gives each layer its style:

```pathogen
let look = kit.look(order, page);
let sheet = PathLayer('sheet') << look.sheet;
let route = PathLayer('route') << look.route;
let marks = PathLayer('marks') << look.marks;
let drawing = GroupLayer('drawing') #{};
drawing.append(route, marks);
```

`<<` gives a layer a style, and a
[group](/docs#layers-grouplayer) keeps the two layers of the walk
together in the layer list. `kit.profileOf` works the profile out once
for the page: where every place sits in its strip, and what is
labelled. Then each layer draws what the kit gives it:

```pathogen
let points = kit.fit(places, kit.layout(page).frame);
let profile = kit.profileOf(track, places, page);
```

The route, the rings and the profile's shape each take one call. The
last three layers are the dashed lines up to the labels, the lettering,
and the credit:

```pathogen
leaders.apply {
  kit.leaders(profile);
}

ink.apply {
  kit.titleBlock(order, places, face, page);
  kit.profileWords(profile, face);
}

small.apply {
  kit.credit(walk, page).drawTo(0, 0);
}
```

The credit is the one line that isn't outlines. Bebas Neue has capital
letters only, and the address in the credit has to be read as it is
written, so it is a text layer in a serif face. `kit.credit` doesn't
draw: it returns the line as a block of text already at its place on
the page, as `names` did in
[part 6](/blog/a-carton-from-three-numbers), and `drawTo(0, 0)` puts
the block down where it is. It reads the words from the file's own
`properties`, so a file from another source brings its own credit, and
a file with none gets no line.

## The table

The order moves out of the program and into a
[YAML](/docs#data-import-yaml) file, a list of named values as plain
text, with comments. This is the file with one of its three orders:

```yaml
# The orders, a row for each print, and the papers they
# are printed on.

# Papers, by the name an order gives. Sizes are in
# millimetres, and a paper is upright: taller than wide.
papers:
  - name: A4
    width: 210
    height: 297
  - name: A3
    width: 297
    height: 420
  - name: 18 x 24 in
    width: 457.2
    height: 609.6

# An order's words are printed as they are written here.
# `miles` is the distance the customer walked, and the
# print says so. `paper` is a name from the list above.
# `background` is the sheet's colour, `ink` the line's and
# the lettering's, and `accent` the rings' and the
# profile's. A colour is in quotes, because YAML reads a
# bare # as the start of a comment.
orders:
  - name: first light
    title: The Enchantments
    subtitle: Central Cascades, Washington
    date: 14 August 2026
    miles: 18
    paper: A3
    background: "#f4f1ea"
    ink: "#1f3a34"
    accent: "#c2410c"
```

An order's `paper` is a name, and the row of `papers` with that name
gives the size:
[A3 is 297 by 420 mm](https://en.wikipedia.org/wiki/ISO_216), and 18
by 24 inches is 457.2 by 609.6. Its three colours are the print's
`background`, the `ink` of the line and the lettering, and the
`accent` of the two rings and the profile.

The kit's `orderNamed` finds a row by its name and checks every value
the kit works from, with [`assert`](/docs#debug-assert) and the
[type tests](/docs#stdlib-type-tests). An order with no `date` stops
the program with *the order first light needs a date, written as
words: put a number alone, such as a year, in quotes. It has nothing*.
`miles: "18"` stops it with *the order first light needs miles as a
number with no quotes and no unit, such as 18. It has the words "18"*.
A colour typed without its quotes is the mistake YAML makes easy:
`background: #f4f1ea` is an empty value followed by a comment. Without
a check, the print would come out black. With it, the message is *the
order first light needs a colour for background: a # and six
characters, in quotes, as "#f4f1ea". YAML reads a bare # as the start
of a comment. It has nothing*. A name the table doesn't have gets a message that lists the
names it does have, two rows with one name are refused, and so is a
paper wider than it is tall: the kit's layout is for an upright page.

## The print

<mini-workspace src="samples/post71/05-prints/main.pathogen" caption="The order named first light, on A3. The files are in the panel's menu, and proof.pathogen is the second program: open it there and the preview follows. Map data from OpenStreetMap, openstreetmap.org/copyright. Heights: U.S. Geological Survey." code-open></mini-workspace>

With a kit and a table, the program finds its order, its paper and its
walk:

```pathogen
import * as kit from "./parts/poster.pathogen";
import table from "./data/orders.yaml";
import track from "./data/enchantments.geojson";
```

It loads the font as before. Then:

```pathogen
// The order, and the paper it names.
let order = kit.orderNamed(table.orders, 'first light');
let page = kit.paperNamed(table.papers, order.paper);

// The walk: the file's first feature, and its places.
let walk = track.features[0];
let places = kit.placesOf(walk);

// No print unless the places add up to the order's miles.
kit.mustAgree(places, order);

define ViewBox(0, 0, page.width, page.height);
```

`import * as kit` brings in everything the kit exports under one name.
`table` is the whole YAML file, `table.orders` its list of orders. The
[`ViewBox`](/docs#viewbox-viewbox) is the paper, so the drawing is 297
wide and 420 tall, and the rest of the program is the one from the
section before.

To draw another order, change `'first light'` to `'after dark'`: the
same walk in white on dark blue, on 18 by 24 inches. To take an order
of your own, add a row.

### When the file and the order disagree

`kit.mustAgree` is the line that makes this more than a drawing:

```pathogen
// parts/poster.pathogen
module;

// How far apart two lengths may be before a print is
// refused: one part in twenty.
export const allowed = 0.05;

// How far the walk's worked-out length is from the distance
// the order prints, as a share of that distance.
export fn apart(places, order) {
  return abs(miles(places) - order.miles) / order.miles;
}

// No print unless the two agree. A file with a long stretch
// missing comes out short.
export fn mustAgree(places, order) {
  let worked = toFixed(miles(places), 1);
  assert(apart(places, order) <= allowed, `the order prints ${order.miles} miles, and the file's ${places.length} places add up to ${worked}: more than ${allowed * 100}% apart. Is the file the whole walk?`);
}
```

The order says 18 miles. The file's places add up to 17.57, which is
2.4 percent less, and the kit allows 5. That allowance is a choice, and
it covers three things that are not mistakes: the corners that were cut
when the file was made smaller, a customer who rounds, and the slope.
The kit measures along the map, and a walk that climbs is longer on
the ground than on the map: this one by 1.6 percent.

The embeds on this page show a sample and can't be edited. Press
**Open in Playground** on the one above and you have the whole project
as a workspace of your own, and the rest of this post is things to try
in it.

Open `main.pathogen` and change the walk's file to the other one in the
`data` folder:

```pathogen
import track from "./data/forest-service.geojson";
```

The preview keeps the last drawing, faded, under the words "Stale
preview", and the error panel says:

```text
parts/poster.pathogen
Line 283: assertion failed: the order prints 18 miles, and the file's 497 places add up to 15.3: more than 5% apart. Is the file the whole walk?
called from main.pathogen line 30
```

## A check you can look at

The message says the file is short. It doesn't say where.

That second file is how this post began. The United States Forest
Service publishes
[its trails as open data](https://catalog.data.gov/dataset/national-forest-system-trails-feature-layer),
in the public domain, and the Enchantments are in a national forest.
Its data is a list of trails, not of hikes. It has the Stuart Lake
Trail, the Colchuck Lake Trail and the Snow Lakes Trail, each a line
of its own. Drawn together, they look like the walk.
`data/forest-service.geojson` is those three, put end to end in
walking order, which is this post's doing and not the Forest
Service's.

`proof.pathogen` reads a walk's file and draws what is in it: a dot for
every place, and an orange line for every step longer than 500 metres.
It asks the kit for the steps and keeps the long ones:

```pathogen
let far = 500;
let lengths = kit.steps(places);
let longest = 0;
let jumps = [];
for ([length, index] in lengths) {
  longest = max(longest, length);
  if (length > far) {
    jumps.push(index);
  }
}
```

It calls `kit.miles` and `kit.apart` and never `kit.mustAgree`, so
nothing stops it. With OpenStreetMap's file, the longest step is 206
metres and no line is orange. Put `main.pathogen` back as it was. Open
`proof.pathogen`, choose **proof** on the chip beside the preview's
zoom controls, so that the preview shows its drawing, and change its
import to the Forest Service's file:

![The same workspace with proof.pathogen open in a second tab of the editor, its line 9 highlighted: import track from "./data/forest-service.geojson";. proof is chosen on the chip beside the preview's zoom controls. The preview shows a grey page with the walk as a string of small dark dots. On the left, where the dots stop and start again, one straight orange line crosses the gap, with an orange ring at each end. Under the drawing: "497 places add up to 15.3 miles. The order prints 18 miles: 14.9% apart, and 5% is allowed. The longest step is 3324 m. Steps longer than 500 m: 1."](images/a-route-on-the-wall-proof.png "The Forest Service's three trails, end to end. Every place is a dot, and the orange line is the one step with nothing in it. Trail data: USDA Forest Service.")

Between the end of the Colchuck Lake Trail and the top of the Snow
Lakes Trail the file has nothing: one step of 3,324 metres, straight
across the lake and the ridge. In
[the hike's description](https://www.wta.org/go-hiking/hikes/enchantment-lakes)
that stretch is the way round Colchuck Lake, the climb over Aasgard
Pass and the Upper Enchantments, and OpenStreetMap has it as 3.7 miles
of path. The Forest Service's line also stops about a mile short of the
Snow Lakes trailhead.

The file's 15.3 miles counts that straight step, which is about 2.1
miles long. The three trails by themselves, before any place was cut,
come to 13.5.

So the print in this post is drawn from OpenStreetMap, with its credit
line, and the check that caught the difference stayed in the kit.

This is the second program of the workspace, and it costs nothing to
keep. It imports the same kit and the same table as `main.pathogen`,
and the
[chip beside the preview's zoom controls](/docs#workspace-files-the-preview-and-the-program-list)
chooses which of the two is drawn.

## Print it

The drawing is an SVG, and its width of 297 is a plain number. The step
that makes it 297 millimetres is the export.
[The PDF export](/docs#exporting-pdf-export-print-ready) is made for a
print shop: it is told the print's real size, and it turns all text
into outlines, the credit line too.

### First, the colour round the edge

A print whose colour goes to the edge of the sheet is printed a little
too large and trimmed. The strip that is trimmed off is the **bleed**,
and the export fills it with the workspace's **Background** colour, not
with the paper the program draws. A new workspace's Background is a pale
grey, and a program can't set it. So set it to the order's `background`
before you export, for each order:

1. **Open the inspector.** It is the button with a stack of layers on
   it, at the preview's top right corner.
2. **Click the round swatch** in the **Background** row of the
   inspector's **Canvas** section. A colour picker opens.
3. **Type the order's colour** in the picker's text field, in place of
   what is there: `#f4f1ea`. The row now reads `#f4f1ea`. Press Escape
   to shut the picker.

![The top right corner of the workspace, with the inspector open beside the preview. Under the heading "Inspector" is the Canvas section, with three rows. Background: a round cream swatch and "#f4f1ea". Grid: a ticked box, a grey swatch and a list reading "20px". Precision: a list reading "Off". Under them is the heading "Layers", with the number 10](images/a-route-on-the-wall-background.png "The workspace's Background, set to the first order's colour, after the picker is shut.")

### Then the file

With `main` chosen on the chip:

1. **Open the Export dialog.** Press the three dots at the right end of
   the workspace's top bar. **Export** is the first row of the menu.
2. **Choose PDF** under **Format**. The button at the foot now reads
   **Download PDF**.
3. **Leave Page size at "Match artwork — exact print size".** The page
   will be the drawing, at the size you give next
   ([Page sizing](/docs#exporting-page-sizing)).
4. **Set Units to centimeters.**
5. **Type the paper's width into Artwork size:** 29.7 in the field
   marked **w**. The height follows, 42, because the two are locked to
   the drawing's shape.
6. **Set Margins to 0.** The print has its own border inside the page,
   and a margin here would add paper round it.
7. **Read the grey line under Margins.** It should say *Artwork 297 ×
   420 units prints at 29.7 × 42 cm — page 29.7 × 42 cm with margins.
   With the bleed and crop marks, the file’s page is 31.57 × 43.87 cm.*
   The first sentence is the one to check: 297 units at 29.7 cm means a
   unit is a millimetre on paper. The second gives a larger page because
   the file also has room for the bleed and the crop marks, which are
   the next step.
8. **Leave "Bleed + crop marks" ticked,** unless the shop says
   otherwise. It adds 3 mm of the Background colour round the print,
   and marks at the corners that show where to trim, which is
   [what a shop asks for](/docs#exporting-margins-bleed-and-crop-marks)
   when colour goes to the edge of the sheet. The note under the box
   names the colour the bleed will be: it should be the order's,
   `#f4f1ea`. If it is another colour, close the dialog, set the
   Background as above, and open Export again. Unticked, the page is
   the print and nothing more.
9. **Press Download PDF.** The file is named for the workspace and the
   program: in a workspace named Enchantments, it is
   `enchantments--main.pdf`. A line above the buttons says so when the
   file is written.

![The Export dialog, titled "Export main". On its left are three format buttons, SVG, PNG and PDF, with PDF chosen, and a switch, Include legend, turned off. Under them: Page size, set to "Match artwork — exact print size"; Units, set to centimeters; Artwork size, with 29.7 cm in the field marked w, 42 cm in the field marked h, and a chain link beside them; Margins, 0 cm; and a grey line that reads "Artwork 297 × 420 units prints at 29.7 × 42 cm — page 29.7 × 42 cm with margins. With the bleed and crop marks, the file’s page is 31.57 × 43.87 cm." Then a ticked box, "Bleed + crop marks (0.125″ / 3 mm)", with a note under it that reads "The bleed, the strip a print shop trims off, is filled with the workspace’s Background, #f4f1ea", beside a cream swatch, and goes on to say where to change it. Then a choice of Vector or Raster with Vector chosen, and a list marked Detail that reads "Full — every segment". The settings go on below the picture's edge. At the foot are two buttons, Cancel and Download PDF. On the right is the print as the file will have it: the walk's line, its profile with the seven labels, the lettering and the credit, and a very small line of type in its bottom right corner](images/a-route-on-the-wall-export.png "The Export dialog, set to print the first order at A3. Map data from OpenStreetMap, openstreetmap.org/copyright. Heights: U.S. Geological Survey.")

Both files were measured. Unticked, the PDF's page is 297 by 420 mm
exactly. Ticked, it is 315.7 by 438.7 mm, the page the grey line's
second sentence gives: the print, and about 9 mm on every side for the
bleed and the marks.

Two more things before the file goes anywhere:

- **The file carries a small *Created in pathogen.studio* line** in its
  bottom right corner, which the dialog's preview shows
  ([Branding](/docs#exporting-branding)).
- **Another paper is another width.** For the order on 18 by 24 inches,
  set Units to inches and type 18.

The same dialog writes the drawing as an SVG, for a file to keep
working on or to put on a web page. There the title is outlines, as
drawn, and the credit line asks for a serif font by name.

## Change it

- **Another order.** Add a row to `data/orders.yaml` and name it in
  `main.pathogen`. `for the desk` is a third: A4, black on white, with
  a title long enough that the kit makes it smaller to fit. Each
  program names its own order and imports its own file, so make the
  same change in `proof.pathogen` when you want it to check what
  `main.pathogen` draws.
- **Another paper.** Add a row to `papers` with its width and height
  in millimetres, taller than it is wide, and name it in an order's
  `paper`.
- **Other labels.** The named places are the `Point` features at the
  end of `data/enchantments.geojson`. Take one out and its label goes.
  Add one, with a name and a longitude and latitude, and it is labelled
  where the walk passes nearest to it. The kit keeps two labels 400
  metres apart on the ground, which on a long walk can still be too
  near on the page: here, labels less than a third of a mile apart
  along the walk would overlap.
- **Kilometres and metres.** The kit divides metres by 1,609.344 for
  miles and by 0.3048 for feet. Add functions that don't, and decide
  what an order's row should say.
- **A different look.** Every position in `layout` is a share of the
  page, and every width in `look` is so many units. Move the title, or
  give the walk more of the page.
- **A walk of your own.** GPS devices and apps pass tracks around as
  [GPX](https://www.topografix.com/gpx.asp), which is XML, and a
  program can't import that. Convert it to GeoJSON first:
  [togeojson](https://github.com/placemark/togeojson) is a converter
  whose page links a web tool for one file at a time. Then open the
  file in the editor and see what its first feature holds, as part 4 of
  the first series advised. Import it in `proof.pathogen` first, and in
  `main.pathogen` once the proof looks whole, so that a gap in the
  recording shows before it prints. If its places have no heights, the
  print has no profile, and the band under the map stays empty.

## Still missing

- **There is no map behind the line.** A program reads the files in its
  workspace and nothing else, so it can't fetch streets, contours or
  place names. What is in a file can be drawn: a lake's outline or a
  park's boundary from a second GeoJSON file would go under the walk as
  [part 4's coast](/blog/files-other-tools-write) did.
- **One program draws one print.** Three orders are three changes of a
  name, or three short programs in the workspace. Nothing runs down
  the table and writes a file for each row.
- **The check is of one number.** `main.pathogen` compares two lengths.
  A file with a short stretch missing, or an order whose distance is
  wrong by about as much as the file is, passes it. `proof.pathogen`
  shows a gap of any size above the one you set, and somebody has to
  look.
- **The map is flat.** `fit` and `metresBetween` both treat a small
  piece of the Earth as a plane. That is right for a day's walk and
  wrong for a flight, and a walk across the line of longitude 180 comes
  out wrong. The kit has no other way to flatten the Earth onto a page.
- **Upright pages only.** The layout puts the walk above the lettering,
  and on a page wider than it is tall the lines of lettering run into
  each other. The kit refuses such a paper.
- **A label says less than it seems to.** Its height is what the
  Survey's model says of the ground at a place on the line, kept to the
  metre, so a figure in feet can be a foot or two out before any other
  error. It is the path's height, not the lake's. And its name comes
  from the nearest named place in the file: nothing checks that the
  walk really passes it.
- **Lettering can shrink, can't wrap, and needs the font's letters.** A
  very long title becomes a very small one. Bebas Neue has capital
  Latin letters, digits and common marks, and a title in another script
  comes out as empty boxes, with a warning in the console and no error.
- **A PDF with nothing of the tool on it.** Every PDF carries the small
  *Created in pathogen.studio* line. Only an SVG exported with
  [Drawing only](/docs#exporting-drawing-only) goes without it, and an
  SVG carries no paper size.

## Eight crafts, one shape

That is the eighth craft, and the end of this series: a chord box, a
weaving draft, a sampler, a place card, a plywood box, a carton, a
crease pattern and a walk.

Each time the shape was the same. What the craft knows went into
functions, written once, in a module. What changes from one job to the
next went into a table that someone can edit without opening the
module. And more than once the program held the two to each other
before it drew anything: a guest list to the cards a sheet can hold, a
crease pattern to the rules of folding, a walk's file to the distance
on its order.

If your craft isn't one of the eight, it has the same two halves. Find
the part you do again for every job, and the part that is different
each time. [Part 1](/blog/one-chord-box-twelve-keys) builds both from
nothing, a step at a time.
