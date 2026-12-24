# B8 sources: what each page says, and what the post takes from it

Pages opened and read on 2026-12-22 (by a web-fetch agent, asked to quote the page and to
say "the page does not say" where it didn't). The post paraphrases and links; it quotes
none at length. A claim with no page behind it is not in the post: the last section lists
what was cut for that reason.

## The hike

| Page | What it says (quoted) | What the post takes |
|---|---|---|
| Washington Trails Association, "Enchantment Lakes", https://www.wta.org/go-hiking/hikes/enchantment-lakes (read twice) | "18.0 miles, one-way"; "4,500 feet" of gain; highest point 7,800 feet; "you can backpack in via the Snow Lakes or Stuart Lake trailheads"; a through-hike "from one trailhead to the other"; "The thru-hike is typically done from the Stuart Lake trailhead, because it reduces the total elevation gain by 2,600 feet relative to going the opposite direction"; "the punishing climb up Aasgard Pass, which rises 1,900 feet in less than a mile"; "Starting from the Stuart Lake trailhead, follow the route to Colchuck Lake."; "this is the start of Aasgard Pass"; "These are the Upper Enchantments."; "begin the descent to the Snow Lakes trail."; region "Central Cascades > Leavenworth Area"; "Okanogan-Wenatchee National Forest, Wenatchee River Ranger District"; "Enchantment Lakes (#1553)". **The page does not name the Alpine Lakes Wilderness** as the hike's wilderness. | 18.0 miles one way; the highest point, 7,800 feet, set beside the file's 7,831 (the page's 4,500 feet of gain is not in the post: the file's start-to-top is 4,432 and its every rise added up is 5,200, and the page doesn't say which it means); the direction walked (Stuart Lake to Snow Lakes); the order of Colchuck Lake, Aasgard Pass and the Upper Enchantments; "Central Cascades, Washington" as the print's second line; that the hike is in a national forest. **Not** "Alpine Lakes Wilderness", which the first draft's order printed. |
| The Forest Service's own pages for the area (fs.usda.gov/r06/okanogan-wenatchee/recreation/…: enchantments, stuart-lake-trail, colchuck-lake-trail, snow-lakes-trailhead, snow-lakes-trail, alpine-lakes-wilderness) | HTTP 403 to an automated read, six of six. Not retried. | Nothing. |

## The data

| Page | What it says (quoted) | What the post takes |
|---|---|---|
| "National Forest System Trails (Feature Layer)", data.gov, https://catalog.data.gov/dataset/national-forest-system-trails-feature-layer | Licence "https://creativecommons.org/publicdomain/zero/1.0"; "As a work of the United States Government, these data are within the public domain of the United States."; the Forest Service "waives copyright and related rights in the work worldwide through the CC0 1.0 Universal Public Domain Dedication"; publisher "USFS Chief Information Office, Enterprise Data Warehouse"; formats CSV, GeoJSON, KML, Shapefile, and an ArcGIS REST service at apps.fs.usda.gov/arcx/rest/services/EDW/EDW_TrailNFSPublish_01/MapServer/0; "The Trails Layer is designed to provide information about National Forest System trail locations" | "Its trails as open data, in the public domain". The three trails themselves were read from the service (`fetch-trails.ts`), not from a page. |
| The same layer, as the service describes itself (`probe-trails.ts meta`) | name "Trans_Trail_NFS_Publish"; copyrightText "USDA Forest Service"; fields `trail_name`, `trail_no`, `bmp`, `emp`, `segment_length`, `gis_miles`… | The credit in `forest-service.geojson`: "Trail data: USDA Forest Service". |
| USGS, The National Map, transportation service, layer 37 "Trails" (`probe-usgs.ts`) | The same three lines, each row "USFS Trails Update 03/2026", "sourceoriginator": "U.S. Forest Service" | Nothing in the post. It is why there was no second public-domain source to try. |
| NPS trails layer and disclaimer | Read for the synopsis (note 39). The route is in a national forest, not a park. | Nothing. |
| USGS, "Copyrights and Credits", https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits | "USGS-authored or produced data and information are considered to be in the U.S. Public Domain."; "not all information, illustrations, or photographs on our site are."; credit form "Credit: U.S. Geological Survey" | "What the Survey produces is in the public domain, with a credit asked for"; the words "Heights: U.S. Geological Survey" on the print, in the file and in each program's first comment. |
| USGS, the 3DEP elevation image service, as it describes itself (`fetch-heights.ts` saves its name, copyright text and description with the answers), https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer | name "3DEPElevation"; copyrightText "USGS National Map 3D Elevation Program (3DEP). November 24, 2026."; "The USGS 3D Elevation Program (3DEP) Bare Earth DEM Dynamic service is based on multi-resolution USGS DEM sources"; pixel size 1 (metre); each answer carries "resolution": 1 | "Its 3D Elevation Program answers how high the ground is at a place"; "heights of the ground under the line on the map". The heights were read from the service (2,414 places, `source/usgs-heights.json`), not from a page. |
| USGS, the Elevation Point Query Service (epqs.nationalmap.gov/v1/json), tried first | Five places answered: 1036.017 m at the start, 418.330 m at the finish; the image service gave 1036.032 and 418.331 for the same places. About four answers a minute after the first hundred, so it was dropped. | Nothing in the post. It is the cross-check that the two services agree. |
| OpenStreetMap, named places in the walk's box (`fetch-landmarks.ts`, `source/osm-landmarks.json`) | 61 named passes, saddles, peaks and waters, among them node "Aasgard Pass" (mountain_pass, ele 2390), relations "Colchuck Lake" (ele 1697.7), "Lake Viviane" (2068.1), "Snow Lakes" (1656), "Nada Lake" (1504) | The five named places in the walk's file, at the middle OpenStreetMap gives each. Their heights on the print are NOT these: a label carries the walk's own height where it passes nearest. |
| OpenStreetMap, "Copyright and License", https://www.openstreetmap.org/copyright | "OpenStreetMap is open data, licensed under the Open Data Commons Open Database License (ODbL)"; "Provide credit to OpenStreetMap by displaying our attribution notice."; "Make clear that the data is available under the Open Database License."; "If you alter or build upon our data, you may distribute the result only under the same license."; "In media where links are not possible (e.g. printed works), please include the full URL on the page, e.g. https://www.openstreetmap.org/copyright."; "If you are distributing OSM in data form, please name and link directly to the license(s)." | "Its data is open, under the Open Database License"; that a changed copy stays under the same licence and says so. |
| OSM Foundation, "Attribution Guidelines" (last edited 10 September 2026), https://osmfoundation.org/wiki/Licence/Attribution_Guidelines | "Attribution must be to “OpenStreetMap”."; "The historical forms of attribution “© OpenStreetMap contributors” or “© OpenStreetMap” are acceptable."; "feel free to qualify the credit… “Map data from OpenStreetMap.”"; "Attribution must be placed in the vicinity of the produced work or in a location where customarily attribution would be expected"; printed maps: "the credit must appear beside the map if that is where other such credits appear", "The URL to openstreetmap.org/copyright must be printed out."; "Static images must be generally attributed the same way as interactive maps."; data: "You must include attribution to OpenStreetMap and either the text of the ODbL or a link to it", in "a relevant directory", "a readme file, or within the data or metadata". No size exemption for data. | The credit's words, "Map data from OpenStreetMap", and the address printed out; the credit in each embed's caption; the notice inside the data file's `properties` and at the top of each program. |
| OSM Foundation, "Licence and Legal FAQ" (last edited 21 November 2026), https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ | "Where you make our data or any Derivative Database available to others, it must continue to be licensed under the ODbL."; "A produced work is where you take the OSM data and turn it into a finished work", such as to "print OSM data onto paper maps"; "you can apply whatever terms you like to the Produced Work"; share-alike "will not apply to any other data forming part of a Collective Database" | "The print itself is yours to sell: … a finished work made from the data can carry whatever terms you like, and … the same-licence rule is for the data." Linked in "What to know first". Also background for where the notices go. |
| Open Data Commons, the licence itself, https://opendatacommons.org/licenses/odbl/1-0/ | Title "Open Data Commons Open Database License (ODbL) v1.0" | The address written in the data file's `licence` property. |

## Tools and numbers

| Page | What it says (quoted) | What the post takes |
|---|---|---|
| GpxTrackPoster, README, https://github.com/flopp/GpxTrackPoster | "Create a visually appealing poster from your GPX tracks"; takes a directory of GPX files (`--gpx-dir`), or Strava; writes an SVG, by default `poster.svg`; poster types grid, calendar, heatmap, circular, github; MIT, Florian Pigorsch | "It takes a folder of GPS tracks and writes a poster as an SVG file, in one of several layouts." |
| TopoGrafix, "GPX: the GPS Exchange Format", https://www.topografix.com/gpx.asp | "GPX (the GPS Exchange Format) is a light-weight XML data format for the interchange of GPS data" | "GPS devices and apps pass tracks around as GPX, which is XML". |
| togeojson, README, https://github.com/placemark/togeojson | "Convert KML, GPX, and TCX to GeoJSON."; "a JavaScript library"; for a command line "use @tmcw/togeojson-cli"; for a single file "my online tool", an Observable notebook that converts "one KML or GPX file"; BSD-2-Clause | "A converter whose page links a web tool for one file at a time." |
| NASA, "Earth Fact Sheet" (NSSDCA, last updated 15 November 2024), https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html | "Volumetric mean radius (km)" 6371.000 | 6,371 km, and from it 111,195 metres to a degree of latitude (2π × 6,371,000 ÷ 360 = 111,194.9). |
| Wikipedia, "ISO 216", https://en.wikipedia.org/wiki/ISO_216 | A3 297 × 420 mm; A4 210 × 297 mm | The two rows of `papers`. 18 by 24 inches is arithmetic: 457.2 by 609.6 mm. |

## Cut for want of a page

- **"A common gift", and anything else about the trade in such prints.** A search returned
  sellers' pages and none was opened. The post describes the job and names one tool.
- **Trimming a track's ends to keep a home off the print.** From a search result's
  summary of one paid tool. You left the feature out (note 40), so the page was never
  read.
- **"Alpine Lakes Wilderness".** A search result's summary of a Forest Service page said
  the Stuart Lake Trail is in it. That page answers 403, and the WTA page doesn't say it.
- **Why the Forest Service's layer has no line over Aasgard Pass.** The post says the
  file has nothing there, which is what the data shows, and gives no reason.
- **"A recording has gaps where the signal was lost."** No page read. The post says a gap
  "shows before it prints" if there is one.
- **An elevation profile as a usual part of such a print, and "as on the stage profiles
  of a bicycle race".** No page read. The profile is in the post because you asked for
  one (2026-12-22, with a Tour de France stage profile as the model); the post says what
  it is and how it is drawn, and makes no claim about where else such things are seen.
- **The highest point's name from the Survey or the Forest Service.** The name "Aasgard
  Pass" on the print is OpenStreetMap's, and the WTA's page uses it too.
