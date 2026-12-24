# 40: B8, your answers to note 39, and what the route's data holds

2026-12-22. Nothing is drawn yet. Part 7 stays uncommitted until part 8 is done (your
answer 5; I read "hold off on the push" as holding the commit too).

## Your answers

| Question | You said | So |
|---|---|---|
| 1. The route's source | The Forest Service's dataset; "some lovely hikes through the Enchantments in the Cascades of Washington State"; try the Forest Service or a park's file, "and only fallback to c if we get stuck" | The route is the Enchantments through-hike. What the data holds is below: the first two sources hold part of it |
| 2. The check | "I don't understand what is being asked here. Can you provide more context?" | Asked again, with context, in the reply to you |
| 3. Trimming the ends | "Let's leave it out for now" | Out |
| 4. The exported file | "It needs to be an SVG, but we can walk the user through the step necessary (as well as the screenshots) for exporting the PDF for printing" | My reading: the sample draws an SVG as every sample does, and the post has a section that walks through Export, PDF, with screenshots of the dialog |
| 5. Part 7's commit | "Let's hold off on the push until we complete part eight" | Held |

## The route

**The through-hike,** as the Washington Trails Association's page gives it: "18.0 miles,
one-way", 4,500 feet of gain, between the Stuart Lake and Snow Lakes trailheads. "The
thru-hike is typically done from the Stuart Lake trailhead, because it reduces the total
elevation gain by 2,600 feet relative to going the opposite direction", and it takes in
"the punishing climb up Aasgard Pass, which rises 1,900 feet in less than a mile."
(https://www.wta.org/go-hiking/hikes/enchantment-lakes)

The Forest Service's own pages for the area answered 403 to an automated read, six of
six, so nothing here is quoted from them.

## What each source holds

| Source | Licence | What it holds of the 18 miles |
|---|---|---|
| Forest Service trails layer (`b8/fetch-trails.ts`, saved in `b8/source/`) | CC0, public domain | **13.46 miles, in two pieces.** Stuart Lake Trail #1599 (4.46 miles, of which the first 2.21 are on the route), Colchuck Lake Trail #1599.1 (1.57), Snow Lakes Trail #1553 from its mile 1 to mile 10.69 (9.68). The Colchuck trail leaves the Stuart Lake trail at one of its own points, 0.0 m apart. |
| Geological Survey trails layer (`b8/probe-usgs.ts`) | public domain | The same three lines, point for point: its rows say "USFS Trails Update 03/2026". Nothing more. |
| OpenStreetMap (`tmp/b8/probe-osm.ts`) | ODbL | **The whole route, joined: 17.93 miles,** 2,412 points, over 36 ways named Stuart Lake Trail, Colchuck Lake Trail, Aasgard Pass Trail and Snow Lakes Trail. It passes within 5 m of each end of the Forest Service's pieces. |

**What the public-domain lines leave out:**

- **3.70 miles** from the north end of Colchuck Lake, round the lake, up Aasgard Pass and
  across the upper basin to where trail #1553 ends (3.3 km in a straight line). The way
  over the pass is not a Forest Service system trail, as far as its data says.
- **About a mile** at the Snow Lakes trailhead: the layer's line starts at the trail's
  mile 1.

There is no national park here, so a park's file doesn't apply.

## What OpenStreetMap's licence asks, from its pages

- The data file: "You must include attribution to OpenStreetMap and either the text of
  the ODbL or a link to it", in "a relevant directory", "a readme file, or within the
  data or metadata". A changed copy (ours is cut to fewer points) "may distribute the
  result only under the same license".
- A print: "the credit must appear beside the map if that is where other such credits
  appear", and "The URL to openstreetmap.org/copyright must be printed out." The wording
  may be "© OpenStreetMap contributors" or "Map data from OpenStreetMap".
- The rest of the project: share-alike "will not apply to any other data forming part of
  a Collective Database", which "you can license under any terms you like". The FAQ does
  not speak of a code repository by name.

Pages: https://www.openstreetmap.org/copyright,
https://osmfoundation.org/wiki/Licence/Attribution_Guidelines,
https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ

## The choice now

1. **OpenStreetMap, the whole through-hike** (your fallback). The data file carries the
   ODbL notice, and the print a small credit line, which the kit letters. A seller who
   draws from OpenStreetMap owes the same line, so the post shows something true.
2. **The Forest Service alone, a hike it holds whole:** Stuart Lake trailhead to Colchuck
   Lake, 3.77 miles one way, public domain. It is the first leg of the through-hike, and
   stops at the lake below the pass.
3. **The Forest Service alone, the through-hike with its gaps showing:** the pass as a
   dotted straight line across 3.3 km. A poor print.
4. **Both:** the Forest Service's line where it has one and OpenStreetMap's for the
   rest. The file is then under the ODbL anyway, so it gains nothing over 1.

## Scripts and files so far

- `b8/probe-trails.ts`: reads the Forest Service layer's description and rows.
- `b8/fetch-trails.ts`: takes the three trails, saves them as sent, reports their
  lengths and how they meet. `--saved` reports without fetching.
- `b8/probe-usgs.ts`: the same look at the Geological Survey's layer.
- `b8/source/usfs-trails-enchantments.geojson`, `usgs-trails-enchantments.geojson`: the
  answers as sent, both public domain.
- `tmp/b8/probe-osm.ts` and `tmp/b8/osm-paths.json`: OpenStreetMap's paths for the area,
  kept out of the repository until the choice is made.
