# 31: B5, "A Box That Fits Its Plywood": a draft for your review

2026-12-18. The fifth domain post is drafted, reviewed and checked; not committed.

- **Read it:** http://localhost:3000/blog/a-box-that-fits-its-plywood
- **Review record:** `reviews/b5-a-box-that-fits-its-plywood-review.md` (35 findings, 34
  taken and 1 in part)
- **Sources read:** `b5/sources.md`
- **The compiler fix it led to:** `b5/boolean-winding/README.md`

## What the post is

| | |
|---|---|
| The chore | A box generator gives you its box. Add a cable slot and you are redrawing it, and again for the next sheet |
| Files | `main.pathogen`, `parts/joints.pathogen`, `data/materials.csv` |
| The kit | An edge of fingers and notches from a length and a thickness; a panel as four edges; the five panels of an open box; the cut line, moved out by half the kerf |
| The table | Four sheets, each with its measured thickness and its kerf (example values, made up, and said to be) |
| The finished piece | A box 120 by 80 by 50: five panels on one sheet, a round-footed cable slot in the back, rays to mark on the front |
| Samples | Four: a joint pulled apart (one file); one wall for two sheets; a piece at 20 times its size with the kerf drawn as a band; the box |
| Screenshots | Three: the files, the table beside the drawing, the inspector's two layers |

## Your two decisions for this post, and how they came out

**Cuts and etchings in one file, told apart by layer names.** The box is one program
and one drawing with two layers, `cut` and `etch`. In the exported SVG each is a `path`
element with `data-layer-name="cut"` or `"etch"`, and the preview's inspector lists the
same two; the post shows both.

Two things I learned checking that against the real export, which the post now says:

1. **Laser software goes by colour, not by name,** as far as its makers' pages say.
   LightBurn's documentation speaks only of colours. So the names tell a person which
   lines get which treatment, and the two colours are what the software sorts by. The
   kit's colours follow the one convention I found written down (a cutting service,
   Ponoko: blue to cut, red to engrave a line), and both are set in one place in the kit.
   My first draft had them the other way round; the review caught it.
2. **An exported SVG is not the drawing alone.** The export adds a rectangle the size of
   the page in the canvas's background colour, and the line "Created in
   pathogen.studio" in a corner. A machine's software will see both as shapes. The post
   says to delete them there. **Part 4's cut file has the same two,** and I added a
   paragraph to that post saying so (it is live, so this is a change to a published
   post). See the first question below.

**Nothing claimed about machines without a page read.** Every sentence about lasers,
plywood, kerf and laser software is in `b5/sources.md` with the page it came from. The
post says plainly that nothing was cut on a machine.

## How the kerf is done

The kit draws every panel at its true size and knows nothing of kerf. One function,
`kit.cut`, turns a shape into a cut line with `shape.offset(kerf / 2)`: the line runs
half a kerf outside the wood, which inside a notch or a slot is toward the middle of
the gap. The slot is the program's own shape, taken out of the back panel with
`difference`, and it gets the same treatment with no code of its own: drawn 10 wide,
cut 9.85 wide.

This is the survey's own idea for this craft ("kerf compensation as a first-class
idiom, `offset(kerf/2)` on closed pieces"), and it worked as hoped.

## A compiler fault found and fixed

| | Before | After |
|---|---|---|
| `plate.difference(slot)` with the slot drawn the other way round from the plate | A line across the slot's mouth, then the slot traced backwards; `offset` then widened the slot | The same result as for a slot drawn the plate's way |
| `union`, `intersection`, `xor` of two shapes drawn opposite ways | The outline doubled back along an edge | Right |
| A cutter wholly inside its plate, drawn against it | A hole that fills | A hole |

Two shapes drawn the same way round were always right, which is why nobody had met it.
70 tests; the 16 published samples that use these operations compile to the same bytes;
a code review found no fault and named three gaps in the tests, now filled.

**Docs, for your approval** (`docs/path-blocks.md`; reviewed, four findings, all taken):

| Where | Before | After |
|---|---|---|
| Boolean Operations, "Requirements and behavior" | Nothing about direction | Which way round you draw either shape doesn't change what the result covers; a new outline runs the way the first shape was drawn |
| The same list | Nothing | Start a cutter that opens an edge outside the shape, not on the edge (a known fault) |
| Under `offset`, and under `normal(t)` | Every boolean result is wound with its material on the left, "guaranteed" | True of `cut()`. A boolean result runs the way its first shape was drawn: clockwise, as `rect()` and `circle()` are, and a positive offset grows it; counter-clockwise, and it shrinks it |

The last row corrects a promise that was never kept for a first shape drawn
counter-clockwise. It changes no output.

## Three faults found and not fixed (on the backlog, under Bugs)

1. **`difference` leaves a line across the opening when the cutter starts exactly on
   the edge.** The sample starts its slot 5 above the edge, and the post says so and
   calls it a fault.
2. **A boolean result follows the first shape's direction.** The docs said it was always
   wound one way; they now say what happens (above). Whether every result should be
   wound one way is left: it would change what some existing programs draw.
3. **A path command swallows a call on the next line** (`M x y` then `shape.draw();`).

## Checks

| Check | Result |
|---|---|
| `b5/check-box.ts` | 252 of 252. For 4 sheets and 6 sizes of box: each cut line is half a kerf outside the piece worked out a second way; the five pieces, stood up as solids, fill the box's shell with nothing shared and nothing missing; the slot is a kerf narrower than drawn; every panel is on the page. And the three smaller samples |
| `b5/quoted-messages.ts` | 11 cases: 4 messages, and 7 changes the post tells a reader to make, each compiled |
| `b5/verify-post.ts`, dev site | 99 of 99: light, dark, phone; four embeds equal to the compiled drawings; all 18 code listings exact pieces of the samples; the three quoted messages; a check for each number in `facts.json` and 27 sums; the screenshots; Open in Playground on the box (the new workspace's drawing equals the compiled one), and the SVG its Export dialog would download read for what the post says is in it; 16 internal links, 10 docs anchors, 9 external links |
| `validate:samples` post68 | 0 warnings, four samples |
| Earlier posts, after their series lists changed (and part 4's new paragraph) | Part 1: 32 of 32. Part 2: 37 of 37. Part 3: 38 of 38. Part 4: 44 of 44 |
| docs and blog sample tests | 145 pass |
| Full suite (`npm run test:run`) | 359 files, 12,441 pass (71 more than before: the boolean tests) |
| `check-links` | 2,238 links checked, 0 broken (run before the last change, which was the colour of one band in one drawing) |

Not checked: nothing was cut. The VS Code preview was not opened. The PDF export's
file was not saved and opened (the dialog's numbers were read).

## Questions

1. **An SVG export of the drawing alone.** For a file on its way to a machine, the
   background rectangle and the branding line are in the way, and the dialog can't leave
   both out. This is not the one-layer export you declined: it is the whole drawing
   without what the export adds. It touches the branding line, so it is yours to decide.
   On the backlog with what the file holds today.
   1. Leave it: the posts say to delete the two in the machine's software (as now)
   2. Add a "drawing only" choice to the SVG export
   3. Something else
2. **The change to part 4** (the paragraph about what an exported SVG holds). It is in
   the working tree with this post. Keep it, reword it, or take it out?
3. **The docs changes** in `docs/path-blocks.md` (the table above): approve, or reword?
4. **Should every boolean result be wound one way,** so that `offset` and `normal(t)`
   never depend on how a shape happened to be drawn? No hurry: nothing in the posts
   depends on it, and it needs a look at stored workspaces first.
