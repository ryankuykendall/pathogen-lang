# 39: B8 synopsis, the route post, for your review

2026-12-22. Part 8 of "A Kit and a Table", the last of the domain posts. You approved a
synopsis for it on 2026-12-15 (note 20, B8), with the route left open: "a published,
openly licensed track of a famous route, credited", if one is found. This is that synopsis
again, changed where seven posts and this morning's page reads say it should be. Nothing
is written yet but this: no sample, no prose.

Part 7 is approved (note 38) and not committed: you have not said to commit or push.

## What changed from the synopsis you approved

| Note 20 said | This synopsis says | Why |
|---|---|---|
| A seller "makes each order by hand: a GPS track, a map service, a template in Illustrator" | Tools that turn a track into a poster exist, and the post names one it has read: GpxTrackPoster, open source, which writes an SVG from a folder of GPX files. What this post adds is the look as a module a seller can change, and the order as a row of a table. | Not true as written. Parts 5 and 7 had the same correction. |
| `order.yaml`: one order | `orders.yaml`: a row for each order. A program reads one row. | Part 6's boards and part 7's sheets are the model, and two programs in one workspace is your near-term answer for a batch (note 29). |
| No check | A second program, `proof.pathogen`: the route's length worked out from its points, beside the length its publisher states, and a mark wherever two points are far apart. `main.pathogen` stops with a message if the two lengths are far apart. | Your answer to part 6: "visual diagnostic checks… That is something that I would do." It is also what the series has done in every post since. |
| "Numbers can't be formatted as coordinates… without doing it by hand" | `toFixed` is in the language now, so a place in decimal degrees is one call. Degrees and minutes are still arithmetic, and the kit does it. | The line was written before `toFixed`. |
| Nothing on what the file is for | To try before it is promised: the PDF export, with the page sized by the order's paper. | The exporting docs say the PDF turns all text to outlines and can add bleed and crop marks. Not yet tried with this project. |
| The route: a question | Sources found and read (below). The choice is question 1. | |
| Nothing on the track's size | A script cuts the track to a few hundred points, and the post says so. | A sample's files travel in the post's page, 128 KB a file at most. Part 4 of the first series did the same for Iceland's coast. |

## The synopsis

**A Route on the Wall** (the title you approved; parts 1 to 7 already promise "a route to
hang on a wall"). Part 8, dated 2026-12-27.

**The chore.** A print of a walk, a race or a ride is a common gift: the route as one
line, a title, a date, where it began and ended. A seller makes one for each order, and
every order differs in the same few ways: the track, the words, the paper, the colours.
Tools exist that draw a track as a poster, and the post names one. Each has its own look.
A seller's look is the product.

**Files.** `main.pathogen`, `proof.pathogen`, `parts/poster.pathogen`,
`data/orders.yaml`, `data/<route>.geojson`, a font file.

**The kit.** `poster.pathogen`: the product's look. It fits a route to a frame (part 4's
flat-map scaling, as a function, with its limit said), works out the route's length from
its points, trims a stretch off each end, letters a title block, and writes the start
and finish as coordinates.

**The table.** `orders.yaml`: a row for each order, with its title, its date, its paper
size and its colours. The track is the other data file, as its publisher wrote it, cut to
fewer points.

**The finished piece.** A print of one real route, at the size of the order's paper.
Change the row the program reads and it is another order's print. `proof.pathogen` draws
the same route with its points showing and its length beside the published one, which is
the sheet a seller looks at before printing.

**Still missing.** A program can't fetch anything, so there is no map behind the line: no
streets, no contours, no place names. GPX, the format a watch or a phone writes, isn't
read, and has to be converted first. One program draws one print, so an order queue is
a row and a short program for each order. No map projections are built in.

**Data.** A real route from a published file, credited, with its licence's notice where
the copies go. **Screenshots (2):** the tree; the orders table beside the print.

## Questions

1. **The route.** What I read this morning:

   | | Source | Licence, as the page says | What I found |
   |---|---|---|---|
   | 1 | The US Forest Service's trails dataset (data.gov) | "these data are within the public domain of the United States", with a CC0 dedication | GeoJSON is a listed download. I have not opened the data. From memory, not a page: it should hold the Timberline Trail, a loop of about 40 miles round Mount Hood, and the Loowit Trail round Mount St. Helens. A loop makes a good print. |
   | 2 | A National Park's own trail file | NPS material is "generally considered in the public domain", with exceptions for other people's content | The national trails layer I queried holds nothing for Mount Rainier, so the Wonderland Trail (93 miles, a loop) isn't there. A park's file would have to be found and its terms read, park by park. |
   | 3 | OpenStreetMap | ODbL | Nearly any route in the world. The data file in the repository and in a reader's workspace would carry the ODbL, and the print a credit line. More licence text than the others. |
   | 4 | A route we trace ourselves | ours | No source to credit, and nothing real to check a length against. |
   | 5 | A track of your own | yours | The post would be about a real order. Its two ends would be trimmed, which the kit does anyway. |

   **I'd take 1,** and pick the trail once the data is open: a loop, one named trail, with
   a length its manager publishes to check against. I'd tell you which before drawing it.
2. **The check.**
   1. `proof.pathogen` as above, and an `assert` in `main.pathogen` on the two lengths (my choice).
   2. The `assert` alone.
   3. Neither: a print needs no check.
3. **Trimming the ends.** A search result says one poster tool takes 200 m to 1 km off
   each end of a track "to keep your home off the poster". A published trail has no home
   to hide, so in this post it would be shown working and left at zero in the order's row.
   1. Keep it in the kit, with a sentence saying what it is for (my choice, if the tool's page says what the search result says).
   2. Leave it out: the post's route doesn't need it.
4. **What the exported file is for.**
   1. A PDF for a print shop, the page sized by the order's paper (my choice, if it works when tried; if it doesn't, the post says so under "Still missing").
   2. An SVG, as parts 5 to 7.
5. **Commit and push part 7 now,** or with part 8? It is approved and checked. With it go
   the recording feature, `obj.key = value`, the enum rule, the docs, and part 2's kit.

## What is not checked yet

- **The data.** Whether the dataset holds a whole named trail as one line or as pieces to
  be put in order, how many points it has, and whether it carries heights. An elevation
  profile under the route is common on these prints, and it is only possible if the file
  has heights. I have not promised one.
- **The length.** A length worked out from a few hundred points comes out shorter than
  the trail's published one, since cutting points cuts corners. The check has to allow
  for that, and the post has to say how much. I don't know the number yet.
- **The tools.** GpxTrackPoster's page is read. Two paid desktop apps (PathPosters, Route
  Poster Maker) are known to me from a search result's summary only. Each page is opened
  and read before the post says anything about it, and listed in `b8/sources.md`. The
  same holds for a GPX converter, if the post names one.
- **The PDF.** Whether a text layer in the sample's font file, a paper size from a table
  and "Match artwork" give a page of exactly that size.
- **The font.** Bebas Neue is in the repository with its OFL notice and suits a poster's
  title. Part 4 and the first series used Baumans.

## Pages read (2026-12-22)

- NPS disclaimer: https://www.nps.gov/aboutus/disclaimer.htm ("material created by the National Park Service and presented on this website, unless otherwise indicated, is generally considered in the public domain"; "a citation or acknowledgement of the National Park Service as the source is appreciated")
- NPS public trails layer: https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails/FeatureServer/0 (states no licence; answers GeoJSON; three queries for Mount Rainier and for "Wonderland" each returned nothing)
- The Wonderland Trail: https://www.nps.gov/mora/planyourvisit/the-wonderland-trail.htm ("about 93 miles (150 km) long and encircles Mount Rainier")
- National Forest System Trails: https://catalog.data.gov/dataset/national-forest-system-trails-feature-layer (CC0; "As a work of the United States Government, these data are within the public domain of the United States"; CSV, GeoJSON, KML, Shapefile; record last updated 2022-08-25)
- GpxTrackPoster: https://github.com/flopp/GpxTrackPoster ("Create a visually appealing poster from your GPX tracks"; takes a folder of GPX files or Strava; writes an SVG; MIT, Florian Pigorsch)
- USGS copyrights and credits: https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits ("USGS-authored or produced data and information are considered to be in the U.S. Public Domain")

## Pages the searches returned (not yet read)

- PathPosters: https://www.producthunt.com/posts/pathposters
- Route Poster Maker: https://flaviocopes.com/apps/route-poster-maker/
- OSM Foundation, attribution guideline: https://osmfoundation.org/wiki/Attribution
- OSM, produced work guideline: https://wiki.openstreetmap.org/wiki/Open_Data_License/Produced_Work_-_Guideline
- The Forest Service's Pacific Crest Trail data page: https://www.fs.usda.gov/trails/pacific-crest-nst/data-tools/gis
