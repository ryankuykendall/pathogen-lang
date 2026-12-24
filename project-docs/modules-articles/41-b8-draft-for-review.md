# Note 41: part 8, "A Route on the Wall", drafted, reviewed and checked (2026-12-22)

Nothing is committed: parts 7 and 8 wait together for your word. The post is at
http://localhost:3000/blog/a-route-on-the-wall.

## What you asked for, and what was built

| You said | Built |
|---|---|
| The route: the Forest Service's data, the Enchantments, "and only fallback to c if we get stuck" (note 40), then "1. a" | **OpenStreetMap's whole through-hike.** The Forest Service's file holds 13.5 of the 18 miles. It is in the sample too, as the file the check catches |
| The check: "2. a" (both) | `main.pathogen` stops when the file's places and the order's miles are more than 5% apart; `proof.pathogen` draws every place and marks a step over 500 m |
| "Let's leave it out for now" (trimming the ends) | Out |
| "It needs to be an SVG, but we can walk the user through the step necessary (as well as the screenshots) for exporting the PDF for printing" | The samples draw SVGs as every sample does. "Print it" is twelve steps with two pictures: set the Background, then export the PDF at the paper's width |
| "Is there any way to capture and label the peaks and valleys (and their elevation) along the route?", then a Tour de France stage profile "but without all of the labels (and below the route map)" | **A filled profile under the map, with seven upright labels.** Heights from the US Geological Survey, a new sample and a new section |
| "Let's hold off on the push until we complete part eight" | Held, commit and push both |

## The print

- **The walk** is 638 places, cut from the 2,414 of 30 named pieces of path, 17.57 miles
  as the file adds up, against the 18.0 the Washington Trails Association gives.
- **The profile** is drawn from the height of the ground at each place. The kit finds the
  walk's high and low points itself. This walk has three at any sensible threshold: the
  start, one high point and the finish. It is one long climb and a longer way down.
- **The seven labels** are those three and four lakes the walk passes, which are
  named places in the walk's file that a seller can edit: Start 3,399 ft, Colchuck Lake
  5,577, Aasgard Pass 7,831, Lake Viviane 6,893, Snow Lakes 5,440, Nada Lake 4,944,
  Finish 1,371. A high or low point near a named place takes its name.
- **A label's height is the walk's,** not the lake's or the pass's, and the post says so:
  the high point is about a hundred metres from the pass, where the walk is 11 m lower.

## Three readings of yours that I acted on

1. "Without all of the labels": fewer, not none. Seven, where the stage profile has
   twenty-odd. Empty the list of named places and there are three.
2. No axis and no scale on the strip.
3. Feet, since the order prints miles. The file keeps metres.

## Decisions I made without asking

1. **The lettering sits higher on the page than a print would need,** with an emptier
   foot. On the blog page the embed's zoom controls cover the foot of a tall drawing, and
   the credit OpenStreetMap asks for was under them. The cause is the embed (on the
   backlog); the print's layout works round it.
2. **Informal shortcuts are left out of the route.** The shortest join of OpenStreetMap's
   pieces took four unnamed ones, 13 m shorter than the Snow Lakes Trail.
3. **The check allows 5%.** Cutting places costs 2.05% of this walk's length, and its
   climb another 1.6% that a length on the map leaves out.
4. **The order's keys:** `paper` is the paper's name; `background`, `ink` and `accent`
   are the colours.
5. **A fix to part 7** on the way: a sentence of its "Still missing" had lost its middle.

## Found in the playground, not fixed (on the backlog, under "Bugs")

1. **A PDF's bleed takes the workspace's Background, not the drawing's own paper, and
   the Export dialog doesn't say so.** The first PDF had a grey strip round the cream.
   The post starts its walk-through by setting Background, for each order.
2. **In the colour picker, Escape takes back a colour that was already applied and
   saved,** on screen only: the stored workspace keeps it. The post says Enter, then
   Escape.
3. **The picker's L, C and H sliders don't follow a typed colour.**
4. **The Export dialog:** its summary line leaves the bleed out; its Page size list cuts
   off its own first choice; nothing confirms a download; the PDF has no TrimBox.
5. **A post's embed:** the zoom controls cover the foot of a tall drawing at a desk too.
6. **The dev site's web server died three times today,** each time while a script was at
   the inspector's colour picker: a burst of requests for the icon sprite, a save, then
   wrangler's empty error. The picker saves the whole workspace as each character is
   typed. Not looked into further.

## Reviews

`reviews/b8-a-route-on-the-wall-review.md` has every finding and what was done.

- **Content, two rounds:** 21 findings and then 16, all taken. Three were statements that
  were false: the bleed's colour, which side of a frame the walk fills (twice, since the
  profile changed the frame).
- **The independent check's author, two rounds:** 25 findings. Taken: the unnamed
  shortcuts, a place held twice, "NULL" lettered on a poster with no date, a low point
  invented beside the start when the walk is reversed, labels printing on top of each
  other, a flat walk, two orders with one name. Not taken: `feet` below minus a thousand
  has no comma; the credit still says "Heights:" when only some places have heights.
- **The page check's author:** the Escape key, the unnamed workspace in the PDF's name,
  a preview that stays on main when proof is opened, and the covered credit line.

## Checks

All on the final state of the samples, the post, the pictures and the site.

| Check | Result |
|---|---|
| `validate:samples` post71 | 0 warnings, six drawings |
| `b8/build-data.ts --check` | every data file is what the script builds |
| `b8/quoted-messages.ts` | 24 cases, each stops or compiles as its label says |
| `b8/check-route.ts` (the numbers worked out a second way: the join by shared nodes, the cut, both length formulas, every height against the Survey's saved answer, the high and low points by another method, the seven labels, every point of every drawing) | **243 of 243** |
| `b8/shoot-route.ts` | four pictures in both themes; the kept PDF is 315.7 by 438.7 mm with bleed and paper written as one colour; unticked, 297 by 420 mm exactly |
| `b8/verify-post.ts` (the page as a reader meets it, through Open in Playground to the downloaded PDF) | **163 of 163**. On a desk the credit line clears the embed's zoom controls by 18 px; on a phone it is still under them, which the check records as the embed's known fault |
| Full suite (`npm run test:run`) | 365 files, 12,686 pass |
| `check-links` | 69 pages, 2,396 links, 0 broken |

Not done: nothing was printed on paper; the VS Code extension is not rebuilt (yours to
check when the series is done); the production checks wait for a push.

## For your read

1. **The post,** and the print in it.
2. **The profile:** is seven labels the right number, and are the four lakes the ones
   you'd name?
3. **The emptier foot** of the print (decision 1): keep, or put the credit back at the
   foot and live with the embed covering it?
4. **The six playground faults:** which, if any, to fix before the series is pushed? I'd
   take 1 and 2 first: both cost a reader a wrong print.
5. **Commit and push** parts 7 and 8 together, when you say.
