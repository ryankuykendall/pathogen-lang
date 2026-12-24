# 37: B7, "A Crease Pattern That Checks Itself": a draft for your review

2026-12-21. The seventh domain post is drafted, reviewed and checked; not committed.

- **Read it:** http://localhost:3000/blog/a-crease-pattern-that-checks-itself
- **The recording alone:** http://localhost:3000/blog/images/a-crease-pattern-that-checks-itself-fold.mp4
- **Review record:** `reviews/b7-a-crease-pattern-that-checks-itself-review.md` (18 findings,
  all taken)
- **Sources read:** `b7/sources.md`
- **The synopsis this follows:** note 36, with your three answers below

## Your answers to note 36, and what was done

| You said | Done |
|---|---|
| "use the title you are most confident with… you could also ask the reviewers" | **"A Crease Pattern That Checks Itself"**, and the reviewers were asked: three of four ranked it first. The fourth preferred "One Fold Unit, a Whole Sheet", as promising nothing the rules can't keep; the post was reworded where it had promised more ("checks", never "proves"). "Molecules" was last with all four. |
| The table: "go with the recommendation" | `data/sheets.yaml`, a row a sheet: its name, units across, rows down, and the paper's width. |
| "can we take a screen recording of the project being run in Origami Simulator (using puppeteer?) I really like the idea" | **Yes, and it is in the post.** The simulator takes the file as it is: no warning, 64 valley folds read for 64 drawn, and the sheet folds to a gathered strip at 96 percent. `b7/fold-in-simulator.ts` drives the simulator's own controls (its file input, its Import SVG button, its Pattern and Simulation tabs, its Fold Percent slider) and records the page: 27.6 seconds, 1.3 MB. |

## What the post is

| | |
|---|---|
| The chore | A tessellation is one unit of folds repeated, well over a hundred creases on a small sheet, each one of two kinds, and one of the wrong kind means it can't fold flat |
| Files | `main.pathogen`, `check.pathogen`, `parts/creases.pathogen`, `parts/waterbomb.pathogen`, `data/sheets.yaml`, `pathogen.json` |
| The kit | A pattern is a list of creases, each two points and a kind. `join` puts units together, `onSheet` keeps them to the paper, `check` finds every point where creases meet and holds it to Maekawa's rule and Kawasaki's, `mustPass` stops the program at the first that fails and says which rule |
| The unit | A module of its own: the waterbomb base as a function of its centre, and the brick layout |
| The table | Two sheets: `sampler`, 4 units by 4 on paper 160 square, and `band`, 8 by 4 on paper 240 wide |
| The finished piece | The sampler's crease pattern, which the program won't draw unless every point passes; a second program that marks every point with a green dot or an orange ring; and the exported file folding in Origami Simulator |
| Samples | Four: one unit; units laid like bricks on a sheet; the two rules at a point; the project |
| Screenshots | Two: the files; the check with the units stacked in columns |
| Recording | One, the series' first: the simulator importing the file, showing the pattern it read, and folding it |

It is the series' first kit that computes more than it draws, its first post with two
modules, and the blog's first post with a recording.

## Where it differs from the synopsis you approved (note 36)

| Synopsis | Post | Why |
|---|---|---|
| "the pattern behind the origami 'magic ball'" | Not said | The two pages meant to carry it answered 404, and no page read says it |
| "Tools exist that repeat a unit, and the post names them. Checking the result is still done by folding it" | Four tools named, each in its own page's words. Nothing said about what they can't do | No page read says whether they check a pattern. ORIPA's page says it works out the folded shape |
| The check is one `assert` | Two, one a rule, so the message says which was broken | The check's author found that both of the post's mistakes break the same rule, and the message didn't say which |
| Screenshot: "`check.pathogen` with one unit drawn wrong" | The units stacked in columns, not laid like bricks | A wrong unit rings every point. Stacked, every unit's centre passes and every point between rows fails: the picture says where, which is what the section is for |
| not in the synopsis | The pattern's credit is R. D. Resch's, and the unit is "seen from the other side" of one paper's figure | The paper read (Verrill, Bridges 2021) draws the diagonals as mountains. Turn the sheet over and they are valleys, which is how two other pages have them |
| not in the synopsis | The kit's colours are pure red, blue and black | Origami Simulator matches a stroke exactly: `#ff0000` is a mountain and `#e03131`, this series' red until now, is ignored with a warning |
| not in the synopsis | Every drawing has paper behind it; the sheet is one rectangle with a pale fill and a black outline | The review found that on the dark page the embeds drew black and dark blue on near-black. The simulator reads the rectangle's outline as the paper's edge exactly as it read 32 pieces |
| not in the synopsis | "Break the other rule" under "Change it": one changed line that leaves the counts right and the angles wrong | So that a reader can see Kawasaki's rule fail |

## New in the blog: a recording, for you to approve with the post

| | Before | After |
|---|---|---|
| A post can show | PNG images | A PNG, or an MP4 written the same way: `![what it shows](images/fold.mp4 "caption")` |
| What the page does | | Shows a still (`fold.png`, beside the MP4) at its size, with a player's controls. **Nothing moves until the reader presses play, and nothing of the recording is fetched until then.** No sound, loops, can be paused |
| For a screen reader | Alt text | The alt text is the player's name; a browser that can't play it shows it as a link to the file |
| Limits | | 6 MB; the still is required; one version for both themes |
| Where | | `scripts/lib/doc-images.ts` (the docs can use it too), 4 new tests in `tests/build-docs-images.test.ts`, and "Recordings" in `website/blog/CLAUDE.md`. No new CSS: the player takes the image's border and width, so no other post's page changes |

No mockup was made first: the figure is the image figure with a `<video>` in the `<img>`'s
place, and the post's page is the mockup. Say if you'd rather see it another way.

**It is a recording of somebody else's tool.** Origami Simulator is Amanda Ghassaei's, MIT
licensed; the caption names her and the post links the tool and its page. The recording
shows the whole of its page as a visitor sees it, including the line in its header about a
newer product of the author's.

## Nothing claimed about the craft or another tool without a page read

`b7/sources.md` has each page, what it says in quotes, and what the post takes from it:
one paper read whole (Verrill, Bridges 2021), five Wikipedia pages, the FOLD specification,
and the pages of four tools. Its last section lists six things cut for want of a page.
Nothing was folded from paper, and the post says so in its first list.

## Found on the way

| What | Where it stands |
|---|---|
| `here.valleys = here.valleys + 1` is refused, where `here['valleys'] = …` works (friction 114; you met it with B2) | Worked round. A reader's first counting loop will try it. Worth building |
| A loop variable with a function's name hides the function: `for (crease in creases)` then "crease is not a function" (117) | Renamed. The message could say that a local of that name is in the way |
| The formatter breaks a list of two short names one to a line (115) | Rewritten as a list of numbers. Your rule from note 22; not changed |
| puppeteer's `page.screencast` needs an ffmpeg with libvpx, and this machine's hasn't it (121) | The script takes pictures and encodes them itself |
| With `check` on the chip and `main` unable to compile, the workspace shows three red dots: on the chip ("Another program has an error"), on `main.pathogen` and on the kit file | Not a problem: it is in the post, as a thing the workspace does well |
| The folds' line ends show as small nubs over the sheet's black outline, now that the paper is drawn first | Left. Drawing the outline once more on top would remove them, at the cost of a fourth layer and the outline drawn twice in the sample. Your call |
| On a phone an embed's zoom controls cover the foot of its drawing, and three of the four samples had their words there (the page check found it) | The three pages are taller than their drawings, with a comment in each. The embed's to fix, on the backlog: it touches every post |
| A group added to quiet `validate:samples` moved the third sample's shading over its creases: a group sits where it is declared (the page check's author saw it in a screenshot; the validator, the formatter and the reviewers had passed it) | Fixed, and looked at. Friction 124 |
| The dev site answers a request for part of the recording with the whole file, so its time bar can't be moved there, and Safari won't play a video from such a server | **The live site answers properly:** asked today for the first hundred bytes of a published image, by the same route, it sent those hundred bytes (206). `verify/prod-check.ts` now has a place to ask the same of the recording after the push that publishes it |
| `check-links` checks images and not a recording | On the backlog |

## Checks

| Check | Result |
|---|---|
| `b7/check-creases.ts` | **2,503 of 2,503.** The sheet built a second way, from the grid's lines and not from units, for both table rows and every sheet from 1 by 1 to 8 by 8: the same pieces, kind for kind, as the kit's; both rules at every point by whole-number arithmetic, rule by rule against the kit's own verdicts; the same for three broken variants; Euler's formula; the three small samples' numbers. A copy of the kit with either rule loosened makes it fail |
| `b7/quoted-messages.ts` | 21 cases: the three broken variants, eight table mistakes, two units that disagree, the loop limit, and the unchanged sample |
| `b7/fold-in-simulator.ts`, on origamisimulator.org | No warning, no dialog left open; 64 valley, 66 mountain, 28 border edges, 96 faces (the simulator joins the 14 places where a mountain fold runs straight through a point: 80 − 14 = 66) |
| `validate:samples` post70 | 0 warnings, five drawings |
| `b7/verify-post.ts`, dev site | **158 of 158,** and one thing it can't check there, recorded as a note (the recording's time bar: see "Found on the way"). Light, dark, phone; four embeds equal to the compiled drawings, every word of them on pale paper in the dark theme, no word under a phone's zoom controls (12.6, 11.7 and 17.4 px clear); all 15 listings exact runs of the samples' lines; the error panel's three lines to the letter; a check for each number against `facts.json`; 28 claims against `sources.md`; the two screenshots; **the recording in 8 combinations** (the static page and the app's view, two widths, two themes: only the still is fetched before play, it plays, 27.7 s, 960 by 640, no sound, no wider than its column); Open in Playground through to a workspace that draws; both mistakes made in that workspace, with the panel's message, the stale preview, the 37 and 21, and the three red dots with their hover texts; the exported file with Drawing only (`waterbomb--main.svg`: three paths, strokes `#000000`, `#0000ff`, `#ff0000`, straight lines only); **that exported file opened in Origami Simulator** (no warning; 64, 66, 28; 96 faces); the series lists of parts 1 to 6; 26 links into the site, 16 of them docs anchors; 10 outside addresses, each in `sources.md` |
| Earlier parts, after their series lists changed | Part 1: 32 of 32. Part 2: 37 of 37. Part 3: 38 of 38. Part 4: 44 of 44. Part 5: 103 of 103. Part 6: 144 of 144 |
| Full suite (`npm run test:run`) | 364 files, 12,630 pass (6 more than the last push's 12,624; 4 of them are the recording's) |
| `check-links` | 68 pages, 2,332 links, 0 broken. It checks images and not yet a recording; the page check plays the recording |

A sheet's size is no worry: 48 units by 48 (23,232 creases) compiles in 1.7 seconds.

## Questions

1. **The recording in a post** (the table above): the way it is written, that nothing
   plays or downloads until asked, and that it shows another person's tool with credit.
   Approve, or change?
2. **The nubs on the outline** (last row of "Found on the way"): leave, or draw the edge
   once more on top?
3. **`obj.key = value`** (friction 114): build it? It has now cost two posts a rewrite.
4. **The post itself:** anything to change before it is committed.

Next after your read: B8, the route to hang on a wall, synopsis first. Its open question
from note 20 still stands (a published, openly licensed track of a real route).
