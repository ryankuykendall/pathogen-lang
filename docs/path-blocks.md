# Path Blocks

Path Blocks let you define reusable, introspectable paths without immediately drawing them. A PathBlock captures relative path commands and exposes metadata (length, vertices, endpoints) for positioning other elements relative to the path.

## Syntax

```
let myPath = @{
  v 20
  h 30
  v -20
};
```

`@{` opens a Path Block, `}` closes it. The body contains **relative** path commands, control flow, variables, and function calls. The result is a `PathBlock` value — no path commands are emitted.

## Drawing a Path Block

Use `.draw()` to emit the path's commands at the current cursor position:

```
let shape = @{ v 20 h 20 v -20 z };

M 10 10
shape.draw()     // emits: v 20 h 20 v -20 z
M 50 50
shape.draw()     // reuse at a different position
```

`draw()` advances the cursor to the path's endpoint and returns a `ProjectedPath` with absolute coordinates.

### Assigning the draw result

```
let shape = @{ v 20 h 20 };
M 10 10
let proj = shape.draw();
// proj.startPoint = Point(10, 10)
// proj.endPoint = Point(30, 30)
```

### Drawing at a specific position

Use `.drawTo(x, y)` to emit `M x y` followed by the path's commands in a single call. This combines positioning and drawing — no separate `M` command needed.

```
let shape = @{ v 20 h 20 v -20 z };

shape.drawTo(10, 10);     // emits: M 10 10 v 20 h 20 v -20 z
shape.drawTo(50, 50);     // reuse at a different position
```

`drawTo()` returns a `ProjectedPath` with absolute coordinates, just like `draw()`:

```
let shape = @{ v 20 h 30 };
let proj = shape.drawTo(10, 10);
// proj.startPoint = Point(10, 10)
// proj.endPoint = Point(40, 30)
```

`drawTo()` also works on ProjectedPath values — it moves the path so its `startPoint` lands at `(x, y)`:

```
let shape = @{ h 50 v 30 };
let proj = shape.project(0, 0);
proj.drawTo(100, 100);    // emits: M 100 100 h 50 v 30
```

### Drawing a ProjectedPath in place

A ProjectedPath already knows where it lives, so `.draw()` on one draws it exactly there — no anchor arguments, no cursor dependence:

```
let pieces = plate.cut(knife);
let placed = pieces[0].project(40, 60);
placed.draw();                    // the piece, exactly where placed says it is

for (seam in placed.segmentAll('cut')) {
  seam.draw();                    // each healed seam, stroked on itself
}
```

This is the idiom for decorating query results — seams, labeled runs, offsets — where the value's own coordinates *are* the target. The cursor advances to the path's endpoint, and the same ProjectedPath comes back for chaining.

**The `drawTo` anchor contract — by receiver.** `drawTo(x, y)` anchors a different thing depending on what it is called on:

| Receiver | What lands at `(x, y)` |
|---|---|
| ProjectedPath | its `startPoint`, the **first inked point** — `get(0)` always agrees with it |
| PathBlock | its **frame origin** — the block's `(0, 0)`, so a leading `m 10 10` offsets the ink to `(x + 10, y + 10)`, exactly as `M x y` then `block.draw()` would |
| [ProjectedText](#text-block-projectedtextvalue) | its `origin`, the total translation applied so far |

Because `startPoint` is always the first inked point, `drawTo(p.startPoint.x, p.startPoint.y)` redraws a cut piece or a seam exactly where it was. `.draw()` is the shorter spelling for drawing a projected value in place.

The block and projection rows coincide only for a block with no leading move:

```
@{ m 10 10 h 20 }.drawTo(100, 100);                // M 100 100 m 10 10 h 20  — ink at (110, 110)
@{ m 10 10 h 20 }.project(0, 0).drawTo(100, 100);  // M 100 100 m 0 0 h 20    — ink at (100, 100)
```

Project first when you want the ink at the target.

## Projecting Without Drawing

Use `.project(x, y)` to compute absolute coordinates without emitting commands or moving the cursor:

```
let shape = @{ v 20 h 30 };
let proj = shape.project(10, 10);
// proj.startPoint = Point(10, 10)
// proj.endPoint = Point(40, 30)
// No path commands emitted, cursor unchanged
```

## `anchor` — putting a re-based result back

Some operations hand back geometry **re-based**, moved so that it starts at its own `(0, 0)`: the shape is right, but where it came from has been subtracted out. On a PathBlock receiver (the path you called the method on), `subPath`, `segment`, `reverse`, `offset` and the [variable-offset](#variable-offset-variable-offset) family all do this. (On a ProjectedPath they keep their page coordinates instead, so there is nothing to recover. `subPath` and the variable-offset family still answer `anchor` there, equal to `startPoint`; the others do not.) [`translateStartPointTo` and `translateCenterPointTo`](#path-blocks-translatestartpointtox-y-translatecenterpointtox-y-pathblock-projectedpath) are different: they move the geometry because you asked, on either kind of path, and record the move as `anchor`.

Each of them records the shift it removed, as `anchor`:

```
let shape = @{ h 100 v 40 };
let slice = shape.subPath(0.2, 0.8);

slice.startPoint;     // Point(0, 0)   — re-based
slice.anchor;         // Point(28, 0)  — where it was cut from
```

So a re-based result can always be put back using nothing but itself:

```
let at = slice.anchor;
slice.drawTo(at.x, at.y);      // exactly where subPath took it from
```

That is the point of `anchor`: without it you would have to go back to the receiver and remember which `t` you asked for. What it names depends on the operation. For the operations that re-base, it is where the result's first command started, in the receiver's coordinates; for the two `translate…PointTo` methods it is the shift itself. Either way, drawing the result at its `anchor` gives back the original ink:

| Operation (on a PathBlock) | `anchor` is |
|---|---|
| `subPath(t0, t1)` | the receiver sampled at `t0` — the same point as `receiver.get(t0)` |
| `segment('name')` | where that labelled run starts |
| `reverse()` | the receiver's `endPoint`, since the reversed path starts there |
| `offset(distance)` | where the offset path's first command starts. When the receiver begins with a move, that is the point the move leaves from: `Point(0, 0)` for a block you wrote. When it begins by drawing (a `cut()` or `dash()` piece does, whatever its `.d` shows), it is the offset's first point; on a closed path, that is the corner the join makes there |
| `variableOffset` / `compoundVariableOffset` | the spine sampled at the first stop, stepped out by that stop's offset |
| `translateStartPointTo(x, y)` / `translateCenterPointTo(x, y)` | the shift that was removed: where the moved point was, minus `(x, y)`. (On a ProjectedPath: where the receiver started.) |

**A result that records no shift does not answer `anchor`,** and asking is an error that says so. `outline`, `dash`, `fillet`, the boolean operations and `cut` never moved the geometry, so there is nothing to recover. `rotateAtVertexIndex` and `toPathBlock()` do re-base and record nothing. On a ProjectedPath, `offset`, `reverse` and `segment` keep their page coordinates and have none.

`anchor` does not survive composition. `@{ m -10 0 } << slice`, `slice.offset(5)` and `slice.reverse()` each produce a new value. The first has no `anchor`. The other two re-base again and answer an `anchor` of their own, measured from the slice and not from `shape`: `slice.offset(5).anchor` is `Point(0, -5)`, the slice's first point stepped out by the offset, and not the slice's `Point(28, 0)`. Read `anchor` off each result before composing, and add the two to get back to `shape`.

## Back to a PathBlock — `toPathBlock()`

A ProjectedPath is anchored: its coordinates *are* its position. `toPathBlock()` gives you the same geometry free-floating, re-based to its own first point, so you can place copies of it wherever you like:

```
let ring = layer('plate').query('call(circle)').block;   // a ProjectedPath
let shape = ring.toPathBlock();                          // relative, portable

for (i in 0..3) {
  M calc(40 + i * 60) 100
  shape.draw();
}
```

The position you gave up is still readable as `startPoint` on the projected value, so putting it back is one call:

```
let rel = placed.toPathBlock();
rel.drawTo(placed.startPoint.x, placed.startPoint.y);    // exactly where it was
```

Segment and endpoint labels survive the conversion. Reach for it when a query or subscription hands you geometry in page coordinates and you want to *reuse* it rather than annotate it in place — for annotating in place, the projected value's own `draw()` is shorter.

## Properties

### PathBlock

| Property | Type | Description |
|---|---|---|
| `length` | `number` | Total arc-length of the path |
| `vertices` | `Point[]` | Unique start/end points of each command segment |
| `subPathCount` | `number` | Number of subpaths — pen-down runs between moves, by the SVG rule (drawing after a `z` with no move starts a new one) |
| `subPathCommands` | `Command[]` | Alias of `commands` (see below) |
| `startPoint` | `Point` | The **first inked point** — where drawing begins. `Point(0, 0)` for blocks that start drawing immediately; a block that opens with `m` moves reports where the ink actually lands, so `get(0)` always agrees with `startPoint` |
| `endPoint` | `Point` | Final cursor position (relative to origin) |
| `isEmpty` | `boolean` | `true` when the block contains no path commands — e.g. a space glyph from `fromGlyph`, or `subPath(t, t)` |
| `d` | `string` | The relative path data the block emits when drawn at the origin — exactly what `.draw()` writes, before placement |
| `commands` | `Command[]` | Every executed command as a `Command` struct — the same values [`queryAll('command')`](#path-queries-path-queries) returns |

### ProjectedPath

Same properties as PathBlock but with absolute coordinates; `d` is absolute path data. A ProjectedPath returned by [`variableOffset`/`compoundVariableOffset`](#variable-offset-placement-origin-normalization-and-anchor) also answers `anchor`, which equals its `startPoint` because a projected result is already registered on its spine.

### Command entries

Each entry in `commands` / `subPathCommands` is a `Command` struct. The four members programs have always read are still there, and the struct carries more:

```
let cmd = box.commands[1];
log(cmd.command, cmd.args);      // v [40]
log(cmd.start, cmd.end);         // Point(40, 0) Point(40, 40)
log(cmd.index, cmd.length);      // 1 40
log(cmd.segment, cmd.endpoint);  // labels, or null
```

Arc commands add `rx`, `ry`, `rotation`, `largeArc`, `sweep`, and `center`; curves add their control points. The full member table is in [Path Queries](#path-queries-command).

## Control Flow Inside Path Blocks

Variables, `for` loops (range and for-each), `if` and `switch` statements, and function calls all work inside path blocks:

```
let zigzag = @{
  for (i in 0..4) {
    v 10
    h calc(i % 2 == 0 ? 10 : -10)
  }
};
```

Context-aware functions like `arcFromPolarOffset`, `tangentLine`, and `tangentArc` work against the block's temporary path context. So does everything else that runs inside the block: `ctx` reads the block's cursor, and a function or lambda called there draws into the block (see [ctx Object](#debug-ctx-object)).

## Accessing Outer Variables

Path blocks can read variables from enclosing scope:

```
let size = 20;
let box = @{ v size h size v calc(-size) z };
```

## First-Class Values

PathBlocks can be passed as function arguments and returned from functions:

```
fn makeStep(dx, dy) {
  return @{ h dx v dy };
}

let step = makeStep(10, 5);
M 0 0
step.draw()    // emits: h 10 v 5
```

## Using Path Metadata

Access path properties for layout calculations:

```
let segment = @{ v 20 h 30 };

// Use length to create a matching horizontal line
let total = segment.length;       // 50

// Use endpoint for positioning
let end = segment.endPoint;       // Point(30, 20)
M end.x end.y                     // Position at path endpoint
```

## Restrictions

Path blocks enforce these rules at runtime:

1. **Relative commands only** — All path commands must be lowercase (`m`, `l`, `h`, `v`, etc.). Uppercase (absolute) commands throw an error.
2. **No layer definitions** — `define PathLayer/TextLayer` is not allowed
3. **No layer apply blocks** — `layer().apply { }` is not allowed
4. **No text statements** — `text()` / `tspan()` are not allowed
5. **No nesting** — Path blocks cannot contain other `@{ }` expressions
6. **No draw/project inside blocks** — Calling `.draw()` or `.project()` inside a path block throws an error

The rules also hold for a function or lambda called inside the block: what is written in its body is checked as if it were written in the block. Stdlib shapes such as `circle()` still work there. For example, `fn edge() { L 10 10 }` draws normally at the top level, but called inside a block it fails with *Absolute path command 'L' is not allowed inside path blocks*; write it as `l 10 10` to use it in both places.

## Parametric Sampling

Parametric sampling lets you query points, tangent directions, and normal directions at any position along a path. The parameter `t` is a fraction from 0 (start) to 1 (end) measured by arc length.

These methods work on both PathBlock values and ProjectedPath values.

### `get(t)` → Point

Returns the point at arc-length fraction `t` along the path.

```
let p = @{ v 50 h 100 };
let mid = p.get(0.5);       // Point roughly at distance 75 along path
M mid.x mid.y               // position at midpoint
```

### `tangent(t)` → `{ point, angle }`

Returns the point and tangent angle at fraction `t`. The angle is the direction of travel, as a plain number in radians in the range **(−π, π]** — the range `atan2` returns — measured in screen space, where `y` grows downward:

| Direction on screen | `angle` |
|---|---|
| right | `0` |
| down | `0.5pi` |
| left | `pi` |
| up | `-0.5pi` |
| down-left | `0.75pi` |
| up-right | `-0.25pi` |

```
let p = @{ v 50 h 100 };
let tangent = p.tangent(0.0);
log(tangent.point);          // Point(0, 0)
log(tangent.angle);          // ~1.5708 (π/2, pointing down)
```

Because nothing is ever reported above `pi`, a comparison or `switch` range such as `case 1.2pi..<1.8pi` can never match a tangent or normal angle. Write the upper half of the circle with negative values (`case -0.8pi..<-0.2pi` for up-facing), or pass the angle through [`normalizeAngle()`](#stdlib-angle-conversion) when you want a `0 … 2pi` view.

### `normal(t)` → `{ point, angle }`

Returns the point and left-hand normal angle at fraction `t`. The normal is the tangent turned a quarter turn to the right of travel (tangent angle minus π/2) and wrapped into the same **(−π, π]** range, so the table above applies to it too.

```
let p = @{ h 100 };
let n = p.normal(0.5);
log(n.point);                // Point(50, 0)
log(n.angle);                // ~-1.5708 (pointing up — left-hand normal of rightward path)

let q = @{ l -100 -100 };
log(q.normal(0.5).angle);    // ~2.3562 (0.75π, pointing down-left)
```

**On cut results, the normal points away from the piece's material — guaranteed.** [`cut()`](#path-blocks-cutcutter-array-of-pathblock) canonicalizes its result's winding so material always lies on the same side of the direction of travel, and the normal is a fixed rotation of that travel — so on any seam or boundary edge of a piece, `normal(t)` faces *out* of the piece: glue tabs, ticks, and offsets aimed along it point away from the material with no direction test needed. The result of a [boolean operation](#path-blocks-boolean-operations) runs the way its first shape was drawn, so the same holds for it when that shape was drawn clockwise, as `rect()` and `circle()` are. Two footnotes: on a **hole's** boundary, "away from the material" points *into* the hole (that is the outside of the material there); and on **hand-authored** paths there is no such guarantee — the normal is simply left-of-travel, and which side is "outside" depends on how you wound the path.

### `partition(n)` → OrientedPoint[]

Divides the path into `n` equal-length segments, returning `n + 1` oriented points (endpoints inclusive). Each oriented point has `point`, `angle`, and `t` properties.

| Property | Type | Description |
|---|---|---|
| `point` | `Point` | Position at this sample |
| `angle` | `number` | Tangent angle (radians) |
| `t` | `number` | Arc-length fraction (`i / n`) |

```
let p = @{ h 100 };
let pts = p.partition(4);    // 5 points at x = 0, 25, 50, 75, 100
for (op in pts) {
  log(op.point.x, op.angle, op.t);
}
// t values: 0, 0.25, 0.5, 0.75, 1
```

### Sampling on ProjectedPath

Projected paths return absolute coordinates:

```
let p = @{ h 100 };
let proj = p.project(10, 20);
let mid = proj.get(0.5);    // Point(60, 20) — offset by projection origin
```

### Curve Support

Sampling works on all command types including cubic/quadratic Bézier curves and arcs. Curves use arc-length parameterization so that `t = 0.5` always represents the geometric midpoint, not the parametric midpoint.

## Transforms

Transforms create new paths from existing ones — reversing direction, computing bounding boxes and their centers, and constructing parallel paths. These methods work on both PathBlock values and ProjectedPath values.

### Where the result lands

A PathBlock has no position of its own, so a transform of one is free-floating by definition — you place it with `draw()` or `drawTo()`. A **ProjectedPath** does have a position, and the rule is that transforms keep it: the result stays in page coordinates, so `draw()` puts it where the geometry actually belongs.

| On a ProjectedPath | Result |
|---|---|
| `offset`, `variableOffset`, `compoundVariableOffset`, `outline`, `dash` | page coordinates — the new curve sits alongside the original |
| `reverse`, `startAt` | page coordinates — same path, different starting end |
| `rotate`, `scale`, `mirror` | page coordinates — transformed about `startPoint` (`rotate` also takes an origin) |
| `rotateAtVertexIndex` | page coordinates — about the absolute vertex |
| `fillet`, `chamfer`, `ellipticalFillet` (and their `AtVertex` forms) | page coordinates — only the corner changes |
| `union`, `difference`, `intersection`, `xor`, `cut` | page coordinates — the pieces stay where they were |
| `toPathBlock` | free-floating, re-based to its own first point — this is what it is for |
| `translateStartPointTo`, `translateCenterPointTo` | page coordinates — the same shape, with that point at the `(x, y)` you gave |
| `subPath` | page coordinates — the slice stays where it was cut from |

Every operation that re-bases carries [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back) — the position the re-base removed — and so do the two `translate…PointTo` methods, which record the shift they made. Operations that leave the geometry where it was have nothing to recover and do not answer it.

### `translateStartPointTo(x, y)` / `translateCenterPointTo(x, y)` → PathBlock / ProjectedPath

Return the same geometry, shifted so that one named point of it sits at `(x, y)`:

- `translateStartPointTo(x, y)` moves `startPoint` — the first drawn point — to `(x, y)`.
- `translateCenterPointTo(x, y)` moves the center of the shape's bounding box — measured without a leading move — to `(x, y)`.

Nothing else changes: every subpath, a closing `z`, the length and any labels come through as they were. The drawn shape keeps its size; the box `boundingBox()` reports shrinks if the block opened with a move, because that move is no longer counted. On a PathBlock, `(x, y)` is in the block's own coordinates, so `(0, 0)` means "at the pen" — the current drawing position, where the last `M` left the cursor — once it is drawn. On a ProjectedPath, `(x, y)` is in page coordinates and the result is a ProjectedPath there.

A leading move counts as where the block was, not as part of its shape. So `@{ m 10 10 h 20 }.translateStartPointTo(0, 0)` gives back `h 20`, and `translateCenterPointTo` centers the box measured without that move. That can differ from `centerPoint()`, whose box also includes the point the move started from: for that block the drawn center is `(20, 10)`, while `centerPoint()` is `(15, 5)`. Only a move at the start is set aside. A move at the end of the block stays in the result and still counts: `@{ h 20 m 30 30 }.translateCenterPointTo(0, 0)` centers the `50 × 30` box that reaches the move's landing point, not the 20-unit line. [What the box measures](#path-blocks-what-the-box-measures) has the full rule.

These are the methods to reach for with a piece of something — a `cut()` piece, a `dash()` piece, a glyph contour. A piece keeps the place it had in the path it came from, which is what lets a set of pieces reassemble. It also means `draw()` does not start the piece at the pen:

```
let plate = @{
  h 100
  v 40
  h -100
  z
};
let knife = @{
  m 50 -10
  v 60
};
let piece = plate.cut(knife)[1];    // the left half; its first point is (50, 40) in the plate

// Where it sat: the plate's corner is at the pen, so the piece starts 50 right and 40 down
M 200 70
piece.draw()

// The piece's first point is at the pen
M 200 70
piece.translateStartPointTo(0, 0).draw()

// The piece is centred on the pen
M 200 70
piece.translateCenterPointTo(0, 0).draw()
```

| You want | Write |
|---|---|
| the piece where it sat, so the pieces reassemble | `piece.draw()` |
| the piece to start at the pen | `piece.translateStartPointTo(0, 0).draw()` |
| the piece centred on the pen — an exploded view, a scatter | `piece.translateCenterPointTo(0, 0).draw()` |

The arguments are a destination, not a distance, as in `drawTo(x, y)`: `translateStartPointTo(10, 0)` returns a block whose first point is at `(10, 0)`, wherever it was before.

The result carries [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back), so the shift can always be undone from the result alone — `drawTo(anchor.x, anchor.y)` draws it exactly where the path you called the method on was:

```
let loose = piece.translateStartPointTo(0, 0);

loose.startPoint;     // Point(0, 0)
loose.anchor;         // Point(50, 40) — where the piece's first point sat in the plate
loose.drawTo(loose.anchor.x, loose.anchor.y);    // the same ink as piece.drawTo(0, 0)
```

On a ProjectedPath the same line works, and `anchor` is the point the original path started at:

```
let moved = piece.project(300, 200).translateCenterPointTo(60, 60);
moved.drawTo(moved.anchor.x, moved.anchor.y);    // back at (350, 240), where the projected piece started
```

### `reverse()` → PathBlock / ProjectedPath

Returns a new path with reversed direction of travel. The reversed path starts where the original ended and ends where the original started.

```
let p = @{ h 50 v 30 };
let r = p.reverse();
log(r.endPoint);             // Point(-50, -30) — reversed from original
M 100 100
r.draw()                     // draws the path in reverse
```

Smooth commands (S/T) are automatically converted to their explicit forms (C/Q) before reversal. Closed paths (ending with `z`) preserve closure.

```
let closed = @{ h 30 v 30 h -30 z };
let rev = closed.reverse();  // reversed, still ends with z
```

### `boundingBox()` → `{ x, y, width, height }`

Returns the axis-aligned bounding box of the path. Accounts for Bézier curve extrema and arc extrema — not just endpoints.

```
let p = @{ c 0 -40 50 -40 50 0 };
let bb = p.boundingBox();
log(bb.y);                    // negative — curve extends above endpoints
log(bb.width, bb.height);    // full extent of the curve
```

For a straight-line path the bounding box matches the endpoint coordinates:

```
let straight = @{ h 100 };
let bb = straight.boundingBox();
// bb = { x: 0, y: 0, width: 100, height: 0 }
```

#### What the box measures

**The box follows the pen, not the ink** — the ink being the lines the path actually draws. It covers every point the pen visits, starting from where the path begins — for a block, its own `(0, 0)`. A move (`m`) draws nothing, but both of its ends count: where the pen was, and where it went.

The place this shows up first is a stdlib shape inside a block. `circle(50, 50, 20)` moves the pen from `(0, 0)` out to the rim and then draws, so the box reaches back to the origin:

```
let hole = @{
  circle(50, 50, 20);
};
let box = hole.boundingBox();
log(box.x, box.y, box.width, box.height);    // 0 0 70 70 — the circle alone is 30 30 40 40
log(hole.centerPoint());                     // Point(35, 35) — the circle's center is (50, 50)
```

The same rule, one move at a time (boxes are written `x y width height`):

| Block | `boundingBox()` | `centerPoint()` | What the move added |
|---|---|---|---|
| `@{ h 20 }` | `0 0 20 0` | `(10, 0)` | no move — the box is the line |
| `@{ m 10 10 h 20 }` | `0 0 30 10` | `(15, 5)` | a move at the start adds the origin it left from; the line alone is `10 10 20 0` |
| `@{ h 20 m 30 30 }` | `0 0 50 30` | `(25, 15)` | a move at the end adds the point it lands on |
| `@{ h 20 m 0 40 h 20 }` | `0 0 40 40` | `(20, 20)` | nothing — this move leaves from the end of the first line and lands where the second begins, so both of its ends are already in the box |
| `@{ m 10 10 }` | `0 0 10 10` | `(5, 5)` | everything — the block draws nothing, and still has a box |

A ProjectedPath follows the same rule in page coordinates, and the point it was projected to takes the origin's place: `@{ m 10 10 h 20 }.project(100, 100).boundingBox()` is `100 100 30 10`, though the line starts at `(110, 110)`.

**Whether a move at the start counts depends on where the path came from.** It counts for blocks you write, and it is already taken out of the pieces the language cuts for you:

| Where the path came from | Does the box reach back to `(0, 0)`? |
|---|---|
| a block you wrote, including stdlib shapes inside it | yes |
| `.contours`, `union` / `difference` / `intersection` / `xor`, `scale`, `rotate`, `mirror` on a block you wrote | yes — the result keeps the block's origin |
| `offset` | yes, to the result's own `(0, 0)`, where its first command starts. That is the block's origin only when the block begins with a move from there; otherwise add [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back) |
| a `cut()` piece, a `dash()` piece, an `outline()` | no |
| a [query](#path-queries-path-queries) match's `block` | no |
| a shape, a group or the whole of an [imported SVG file](#svg-import-shapes) (`toPathBlock()`) | yes — `(0, 0)` is the file's own |
| a `translateStartPointTo` / `translateCenterPointTo` result | no (a move at the end still counts) |

`.d` does not tell the two kinds apart. Both of these read `m 30 0 l 20 0`, and they report different boxes:

```
let written = @{
  m 30 0
  l 20 0
};
let piece = @{ h 100 }.dash(#{ stroke-dasharray: 20, 10; })[2].path;

log(written.d, written.boundingBox().x);    // m 30 0 l 20 0, 0  — the travel from the origin counts
log(piece.d, piece.boundingBox().x);        // m 30 0 l 20 0, 30 — the dash is measured where it is
```

**To measure only what a block draws when it starts with a move**, translate it to the place it already is. `translateStartPointTo` returns a path measured from its first drawn point instead of from `(0, 0)`; aiming it at the block's own `startPoint` leaves the shape where it was and changes only how it is measured. The result draws identically and its `.d` reads the same — the box is what differs:

```
let inked = hole.translateStartPointTo(hole.startPoint.x, hole.startPoint.y);
let box = inked.boundingBox();
log(box.x, box.y, box.width, box.height);    // 30 30 40 40
log(inked.centerPoint());                    // Point(50, 50)
```

This removes a move at the start only. Nothing strips a move from the end of a block, so leave one out of any block you intend to measure.

### `centerPoint()` → Point

Returns the center of the path's bounding box as a Point. Use it as the pivot for `rotate()`, or anywhere you need a shape's middle as a Point. The box is the one `boundingBox()` reports, so a curve that bulges past its endpoints is included in the center. Moves count too: `@{ circle(50, 50, 20); }.centerPoint()` is `(35, 35)`, not `(50, 50)`, because a stdlib circle begins with a move out from the block's `(0, 0)`. [What the box measures](#path-blocks-what-the-box-measures) has the rule, and how to get the center of the drawn shape alone.

Before `centerPoint()`, the same value took a bounding box and two `calc()` expressions:

```
let pb = p.boundingBox();
let c = Point(calc(pb.x + pb.width / 2), calc(pb.y + pb.height / 2));
```

Now it is one call, and the result is ready to use as a pivot:

```
let plate = @{
  h 60
  v 40
  h -60
  z
};
let center = plate.centerPoint();
log(center);                          // Point(30, 20)
M 20 20
plate.rotate(15deg, center).draw()    // spins in place, pivoting on (50, 40)
```

An empty block has no box, so `centerPoint()` returns `Point(0, 0)` — the same answer a shape genuinely centered on the origin gives. Check `isEmpty` first when the block came from `subPath(t, t)` or a `fromGlyph` space glyph.

A block that only moves the pen is not empty. `@{ m 10 10 }` draws nothing and has a `length` of `0`, but `isEmpty` is `false` and its box runs from the origin to where the move landed, so `centerPoint()` is `Point(5, 5)`.

Because the result is a Point, its members and methods are available directly:

```
let arch = @{ c 0 -40 50 -40 50 0 };
let center = arch.centerPoint();
log(center.x, center.y);              // 25, -15 — the curve rises 30 above its endpoints
log(center.translate(0, -10));        // Point(25, -25) — Point methods chain off the result
```

### `intersects(geometry)` → Boolean

AABB overlap test — returns `true` if this path's bounding box overlaps the argument's bounding box. Works on both PathBlock and ProjectedPath values.

The boxes are the ones `boundingBox()` reports, so they [count where the pen travels](#path-blocks-what-the-box-measures). Every block you write has a box that includes its own `(0, 0)`, so a block that starts with a move can overlap another block there, however far apart their ink is: `@{ h 10 v 10 h -10 z }.intersects(@{ m 40 40 h 10 v 10 h -10 z })` is `true`, though the two squares do not touch. To test only what is drawn, call `translateStartPointTo(startPoint.x, startPoint.y)` on the block that starts with a move and compare the result; for those two squares that is `false`. Projected paths are compared in page coordinates, where each box starts at the point its path was projected to.

**Accepted arguments:**

| Argument type | Comparison |
|---|---|
| PathBlock or ProjectedPath | Bounding box vs bounding box |
| ProjectedText | Path bbox vs text bbox |
| `{x, y, width, height}` object | Path bbox vs rectangle |

```
let a = @{ h 60 v 40 h -60 z };
let b = @{ h 40 v 30 h -40 z };

// Overlapping — both start at origin
let projA = a.project(0, 0);
let projB = b.project(10, 10);
log(projA.intersects(projB));        // true

// Non-overlapping
let projC = b.project(200, 200);
log(projA.intersects(projC));        // false
```

Testing against a rectangle object:

```
let shape = @{ h 50 v 50 h -50 z };
let proj = shape.project(10, 10);
log(proj.intersects({x: 0, y: 0, width: 100, height: 100}));    // true
log(proj.intersects({x: 200, y: 200, width: 10, height: 10}));  // false
```

Works on unprojected PathBlocks too (bounding box computed from relative coordinates):

```
let a = @{ h 60 v 40 h -60 z };
let b = @{ h 40 v 30 h -40 z };
log(a.intersects(b));                // true (both at origin)
```

### `intersectionPoints(geometry)` → Array\<Point\>

Returns the intersection points between this path's bounding box edges and the geometry's line segments. Works on both PathBlock and ProjectedPath values.

**Accepted arguments:**

| Argument type | Returns |
|---|---|
| PathBlock or ProjectedPath | Points where bbox edges cross path segments |
| ProjectedText | Corners of the overlap rectangle (4 points), or empty array if no overlap |

```
let box = @{ h 100 v 100 h -100 z };
let crossbar = @{ m -10 50 h 120 };

let projBox = box.project(0, 0);
let projCrossbar = crossbar.project(0, 0);
let pts = projBox.intersectionPoints(projCrossbar);
// pts contains the points where the crossbar crosses the box's bounding box edges
```

Non-overlapping paths return an empty array:

```
let a = @{ h 50 v 50 h -50 z };
let b = @{ h 10 v 10 h -10 z };
let projA = a.project(0, 0);
let projB = b.project(200, 200);
let pts = projA.intersectionPoints(projB);
log(pts.length);                     // 0
```

### `offset(distance, options?)` → PathBlock / ProjectedPath

Creates a parallel path offset by `distance` units. Positive values offset to the left of the travel direction, negative to the right. On pieces produced by [`cut()`](#path-blocks-cutting-paths), winding is canonicalized with material on the left, so a positive distance always grows the piece outward — including through hole boundaries. The result of a [boolean operation](#path-blocks-boolean-operations) runs the way its first shape was drawn: when that shape was drawn clockwise, as `rect()` and `circle()` are, a positive distance grows the result, and when it was drawn counter-clockwise, a positive distance shrinks it.

```
let p = @{ h 60 v 40 };
let outer = p.offset(5);     // 5 units left of travel
let inner = p.offset(-5);    // 5 units right of travel
```

**Placement.** On a PathBlock, `offset` moves its result so that it starts at `(0, 0)`, as `subPath` does. A path that begins with a move from `(0, 0)` stays put: `@{ m 10 10 h 40 }`, a whole glyph, a shape from an imported SVG file. Three kinds of path move:

- **a path that begins by drawing:** its offset starts on the path's own first point, not `distance` out from it;
- **a contour after the first** of a path with several ([`contours`](#path-blocks-contours));
- **a `cut()` or `dash()` piece.**

The result's [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back) is that move, and `Point(0, 0)` when there was none. So to draw an offset beside the path it came from, add `anchor` to where you drew the path: `r.drawTo(x + r.anchor.x, y + r.anchor.y)`.

```
let square = @{ h 40 v 40 h -40 z };
let grown = square.offset(5);
grown.startPoint;     // Point(0, 0)   — drawn where the square is, it starts on the square's corner, not 5 outside
grown.anchor;         // Point(-5, -5) — where the offset begins, measured from the square

M 100 100
square.draw();
grown.drawTo(100 + grown.anchor.x, 100 + grown.anchor.y);    // 5 units outside the square, all the way round
```

On a ProjectedPath the offset stays in page coordinates, so `draw()` lands it beside the original and it has no `anchor`.

**Corners.** Where two segments meet, the join is chosen by the corner and the `join` option:

- Gentle corners between two straight segments keep a sharp **miter** (the true corner point), up to a miter length of 2× the offset distance — so rectangular offsets stay rectangles.
- Sharper corners, and every corner involving a curve, get a **bevel**: each segment is offset with its own normals and a short connecting line bridges the gap. Join geometry is never folded into a curve's own shape — a sharp corner cannot distort the curve next to it.
- `offset(d, { join: 'round' })` replaces the bevels with circular arcs of radius `|distance|` centered on the original corner — the offset a rolling pen would draw. `{ join: 'bevel' }` forces bevels even at gentle straight corners; the default is `'miter'` (miter where safe, bevel beyond the limit).
- Join options apply only to **convex** corners — the side the offset opens a gap on. **Concave** corners are always trimmed back to where the two offset sides cross (exactly for straight segments, by curve subdivision for curves), never given an external connector. One current limitation: a concave corner where an *arc* segment meets the join falls back to a connector; and an offset distance large enough to swallow a feature entirely (an inward offset wider than half the shape) can still self-intersect rather than collapsing.

A connector between two segments that carry the same segment label inherits that label, so a labeled edge that turns a corner still answers as one run.

**Curves.** Cubic and quadratic segments are offset as true parallel curves: the curve is subdivided where it bends strongly and each piece is offset via its control polygon, so a deep scoop's offset stays `distance` away along its whole length — at the cost of the output containing more curve segments than the input. Arcs offset by radius adjustment, quadratics are emitted as cubics.

```
let curve = @{ c 0 -40 50 -40 50 0 };
let parallel = curve.offset(3);
curve.drawTo(0, 50);
parallel.drawTo(0 + parallel.anchor.x, 50 + parallel.anchor.y);    // anchor is Point(-3, 0): 3 outside the arch
```

### Pivots and placement by receiver

`mirror`, `rotate` and `scale` pivot on the **block origin `(0, 0)`** when called on a PathBlock and on the value's **`startPoint`** when called on a ProjectedPath. For a block with no leading move the two are the same point; for a positioned block (one that starts with `m`) or a cut piece they are not, so the same call can give a different result on a block and on its projection. On a PathBlock, three of the four keep the block's frame — the result is not re-based, its `(0, 0)` is still its placement origin, so `M x y` then `.draw()` places it exactly as it placed the original; the fourth re-bases:

| Method | PathBlock | ProjectedPath |
|---|---|---|
| `mirror(angle)` | line through `(0, 0)`; frame kept | line through `startPoint`; stays in place |
| `rotate(angle, origin?)` | about `origin`, default `(0, 0)`; frame kept | about `origin` (absolute), default `startPoint`; stays in place |
| `scale(sx, sy)` | from `(0, 0)`; frame kept | from `startPoint`; stays in place |
| `rotateAtVertexIndex(i, angle)` | re-based — the index is **unobservable** (see below) | about the absolute vertex `i`; stays in place |

To pivot a PathBlock about one of its own points, pass the point: `p.rotate(angle, p.vertices[1])` or `p.rotate(angle, p.centerPoint())`.

### `mirror(angle)` → PathBlock / ProjectedPath

Reflects the path across a line through the pivot at the given angle — the block origin `(0, 0)` for a PathBlock, the `startPoint` for a ProjectedPath. The angle uses standard language units (radians).

```
let p = @{ h 60 v 40 };
let m = p.mirror(0.5pi);       // reflect across vertical axis → goes left
M 100 100
m.draw()
```

Common angles:
- `mirror(0)` — horizontal axis (y → -y)
- `mirror(0.5pi)` — vertical axis (x → -x)
- `mirror(0.25pi)` — diagonal (swaps x and y)

Mirror preserves path length and curve types. Arc commands have their sweep flag flipped (reflection reverses chirality) and their rotation parameter adjusted.

```
let curve = @{ c 0 -40 50 -40 50 0 };
let flipped = curve.mirror(0);
M 0 50
curve.draw()
M 0 50
flipped.draw()               // curve reflected below the axis
```

### `rotateAtVertexIndex(index, angle)` → PathBlock / ProjectedPath

Rotates the path by `angle` about the vertex at `index` (from the `.vertices` array). On a **ProjectedPath** that vertex is the pivot. On a **PathBlock** the result is re-based to its own first point, so the index has no visible effect: a rotation about vertex 1 differs from one about vertex 0 only by a translation, which the re-basing removes. `p.rotateAtVertexIndex(i, a)` is therefore the same block as `p.rotate(a)` for every `i`. When the pivot matters on a block, pass the point to `rotate` — `p.rotate(a, p.vertices[1])` keeps the frame and honours the pivot — or project first.

```
let p = @{ h 50 v 50 };
// p.vertices = [Point(0,0), Point(50,0), Point(50,50)]
let r = p.rotateAtVertexIndex(1, 0.5pi);  // l 0 50 l -50 0          — same as index 0, and as p.rotate(0.5pi)
let s = p.rotate(0.5pi, p.vertices[1]);    // m 50 -50 l 0 50 l -50 0 — pivots on the corner
M 10 10
r.draw()
```

The index must be a non-negative integer within range. The rotation preserves path length and curve types. Arc commands have their rotation parameter adjusted.

```
// Create a radial pattern by rotating around the first vertex
let arm = @{ h 50 v 10 };
for (i in 0..5) {
  let angle = calc(i * 60deg);
  let r = arm.rotateAtVertexIndex(0, angle);
  M 100 100
  r.draw()
}
```

### `rotate(angle, origin?)` → PathBlock / ProjectedPath

Rotates the path by `angle` around `origin` — a [`Point`](#syntax-points), defaulting to the block origin `(0, 0)` when omitted. The angle accepts plain radians or Angle values (`0.5pi`, `45deg`).

```
let arm = @{
  h 50
  v 10
};
let quarter = arm.rotate(0.5pi);          // about the block origin
let spun = arm.rotate(45deg, arm.centerPoint());  // about the arm's center
```

Unlike `rotateAtVertexIndex`, the result is **not** re-based: the geometry rotates about the pivot inside the block's own coordinate frame and stays where it is. A piece that carries placement — a [`cut()`](#path-blocks-cutting-paths) shard, for example — keeps that placement, so rotating it in place needs no compensation:

```
let plate = @{
  h 60
  v 40
  h -60
  z
};
let knife = @{
  m 30 -10
  l 0 60
};
let pieces = plate.cut(knife);
for (piece in pieces) {
  let center = piece.centerPoint();
  let spunPiece = piece.rotate(5deg, center);
  M 20 20
  spunPiece.draw();
}
```

`rotate(a)` with no origin gives the same block as `rotateAtVertexIndex(i, a)` for any `i` (see above). Rotation preserves path length and curve types; arc commands have their rotation parameter adjusted. Segment and endpoint labels survive (see [Labels Survive Derived Paths](#segment-labels-labels-survive-derived-paths)).

### `scale(sx, sy)` → PathBlock / ProjectedPath

Scales the path from the block origin `(0, 0)` (a PathBlock keeps its frame) or from `startPoint` (a ProjectedPath). `sx` scales x-coordinates, `sy` scales y-coordinates.

```
let p = @{ h 50 v 30 };
let doubled = p.scale(2, 2);      // endPoint (100, 60)
let wide = p.scale(3, 1);         // endPoint (150, 30)
let flipped = p.scale(-1, 1);     // mirror across y-axis
```

Uniform scaling (`sx == sy`) preserves shape and scales arc radii proportionally. Non-uniform scaling (`sx != sy`) performs full ellipse eigendecomposition to compute new arc radii and rotation. Negative scale values flip the arc sweep flag (reflection reverses chirality).

```
let semicircle = @{ a 25 25 0 0 1 50 0 };
let wide = semicircle.scale(2, 1);   // stretched elliptical arc
let big = semicircle.scale(3, 3);    // uniform: radii tripled
```

### `subPath(startT, endT)` → PathBlock

Extracts the geometric portion of a path between two arc-length fractions. Both `startT` and `endT` must be between 0 and 1. The receiver decides: on a PathBlock the slice is re-based to `(0, 0)` and carries [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back); on a ProjectedPath it keeps the page coordinates it was cut from, so `draw()` lands it there.

> Not to be confused with the `subpath` noun in [Path Queries](#path-queries-path-queries). That selects whole pen-down runs between moves — SVG subpaths — while `subPath(startT, endT)` slices any path by arc-length fraction.

```
let p = @{ h 100 v 100 };
let first = p.subPath(0, 0.5);    // first half of the path
let second = p.subPath(0.5, 1);   // second half of the path
M 10 10
first.draw()
M 10 10
second.draw()                      // visually reconstructs the original
```

If `startT > endT`, the result is reversed (equivalent to `.subPath(endT, startT).reverse()`):

```
let p = @{ h 100 };
let rev = p.subPath(1, 0);        // full path, reversed direction
```

On a ProjectedPath the slice keeps its page coordinates — it stays where it was cut from — so `.draw()` puts it back in place with no positioning:

```
let p = @{ h 100 v 50 };
let proj = p.project(10, 20);
let sub = proj.subPath(0.2, 0.8);  // ProjectedPath(40, 20 → 110, 40)
sub.draw();                          // draws the middle 60% where it already is
```

Edge cases:

- `subPath(0, 1)` returns approximately the original path
- `subPath(t, t)` returns an empty PathBlock (not an error)
- Works with all command types including curves and arcs

```
let curve = @{ c 0 -40 50 -40 50 0 };
let front = curve.subPath(0, 0.5);
M 0 50
curve.draw()
M 0 80
front.draw()                        // first half of the Bézier curve
```

### Transforms on ProjectedPath

Projected paths return results in absolute coordinates:

```
let p = @{ h 100 };
let proj = p.project(10, 20);
let bb = proj.boundingBox();
// bb.x = 10, bb.y = 20 — absolute coordinates
log(proj.centerPoint());     // Point(60, 20) — absolute, while p.centerPoint() is Point(50, 0)

let rev = proj.reverse();
log(rev.startPoint);         // Point(110, 20) — starts at original end
```

For `mirror()` on a ProjectedPath, the mirror line passes through the projection's start point. For `rotateAtVertexIndex()`, the rotation center is the absolute vertex position. For `rotate()`, the `origin` is an absolute point; when omitted, the pivot defaults to the projection's start point.

```
let p = @{ h 50 };
let proj = p.project(100, 100);
let m = proj.mirror(0.5pi);
// Mirrors across vertical line through (100, 100)
// startPoint stays at (100, 100), endPoint moves to (50, 100)
```

For `scale()` on a ProjectedPath, the scale center is the projection's start point:

```
let p = @{ h 50 v 30 };
let proj = p.project(10, 20);
let s = proj.scale(2, 2);
// startPoint stays at (10, 20), endPoint moves to (110, 80)
```

## Concatenation (`<<`)

The `<<` operator joins two PathBlocks end-to-end. The right path's relative commands continue from where the left path ends.

```
let a = @{ h 50 };
let b = @{ v 30 };
let c = a << b;                     // endPoint (50, 30)
M 10 10
c.draw()                            // draws "h 50 v 30"
```

Chaining works naturally since `<<` is left-associative and the result is a PathBlock:

```
let a = @{ h 50 };
let b = @{ v 30 };
let d = a << b << a;                // endPoint (100, 30)
```

Self-concatenation repeats the path:

```
let p = @{ h 50 };
let doubled = p << p;               // endPoint (100, 0)
```

Concatenated paths support all PathBlock methods — draw, project, sampling, and transforms:

```
let combined = a << b;
let rev = combined.reverse();
let mid = combined.get(0.5);
```

Write `<<` on its own, not as an operator of `calc()`: `calc(a << b)` is a compile error ([calc() and the merge operator](#syntax-calc-and-the-merge-operator)). To use a number from a joined path in a path command, name the join and read from the name, `h calc(combined.length)`, or read it from the join in parentheses: `h calc((a << b).length)`.

The `<<` operator also works for [style block merging](#syntax-style-blocks). The operand types must match — mixing PathBlocks and style blocks throws an error. `<<` has one more job on PathBlocks: applying a [worker function](#syntax-applying-workers) to a `variableOffset()`/`compoundVariableOffset()` call written without a trailing block.

## Chamfers

Chamfers cut corners by replacing a vertex with a straight line segment. The incoming and outgoing edges are trimmed by the specified distance, and a line connects the two trim points.

### `chamfer(distance)` → PathBlock / ProjectedPath

Chamfers all corner vertices with equal distance on both sides:

```
let box = @{ h 60 v 40 h -60 z };
let chamfered = box.chamfer(8);
M 10 10
chamfered.draw()
```

### `chamfer(d1, d2)` → PathBlock / ProjectedPath

Asymmetric chamfer — `d1` is the trim distance on the incoming edge, `d2` on the outgoing edge:

```
let box = @{ h 60 v 40 h -60 z };
let asym = box.chamfer(5, 15);
M 10 10
asym.draw()
```

### `chamferAtVertex(index, distance)` → PathBlock / ProjectedPath

Chamfers a single vertex by index (from the `.vertices` array):

```
let box = @{ h 60 v 40 h -60 z };
// box.vertices: Point(0,0), Point(60,0), Point(60,40), Point(0,40)
let oneCorner = box.chamferAtVertex(1, 10);
M 10 10
oneCorner.draw()
```

### `chamferAtVertex(index, d1, d2)` → PathBlock / ProjectedPath

Asymmetric chamfer at a single vertex:

```
let box = @{ h 60 v 40 h -60 z };
let asym = box.chamferAtVertex(2, 5, 15);
M 10 10
asym.draw()
```

### Edge cases

If the chamfer distance exceeds the available edge length, it is clamped to the edge length and a warning is logged. If the vertex index is out of range, an error is thrown.

Chamfers work with all command types — lines, curves, and arcs. For curves, the trim operation uses arc-length parameterization to find the exact split point.

## Fillets

Fillets round corners by replacing a vertex with a circular arc. The incoming and outgoing edges are trimmed, and an arc tangent to both edges is inserted.

**Scope:** any junction with a definite direction on both sides — lines, arcs
and curves alike. The rounding is tangent-based, so what decides eligibility is
the angle between the edges, not the commands that formed them. The one case it
skips is a **tangent-collinear** junction, where the edges already flow into one
another and there is no corner to round: an arc meeting a line along its own
tangent is left untouched, which is why rounding a shape built from quarter arcs
often changes nothing.

> **Name-based alternative:** instead of a numeric vertex index, you can label a vertex with `as endpoint('name')` and round it with `pb.vertex('name').fillet(radius)` — or attach the fillet where you draw the corner with `with fillet(radius)`. Labels don't break when commands are added earlier in the path. See [Segment Labels & Corner Suffixes](#segment-labels-segment-labels-corner-suffixes).

### `fillet(radius)` → PathBlock / ProjectedPath

Fillets all corner vertices with the given radius:

```
let box = @{ h 60 v 40 h -60 z };
let rounded = box.fillet(8);
M 10 10
rounded.draw()
```

### `filletAtVertex(index, radius)` → PathBlock / ProjectedPath

Fillets a single vertex:

```
let box = @{ h 60 v 40 h -60 z };
let oneRound = box.filletAtVertex(1, 12);
M 10 10
oneRound.draw()
```

If the radius is too large for the available edge length, it is clamped and a warning is logged. If the vertex index is out of range, an error is thrown.

## Elliptical Fillets

Elliptical fillets replace a corner with an elliptical arc instead of a circular one, allowing for more expressive corner shapes.

**Scope:** line-line junctions only — *unlike* circular fillets, which also
handle arcs and curves. At any other junction the elliptical fillet is skipped
and a `corner-op` warning is logged.

### `ellipticalFillet(rx, ry)` → PathBlock / ProjectedPath

Fillets all corners with an elliptical arc of radii `rx` and `ry`:

```
let box = @{ h 60 v 40 h -60 z };
let eFilleted = box.ellipticalFillet(12, 6);
M 10 10
eFilleted.draw()
```

### `ellipticalFillet(rx, ry, rotation)` → PathBlock / ProjectedPath

Elliptical fillet with a rotated ellipse (rotation in radians, default 0):

```
let box = @{ h 60 v 40 h -60 z };
let rotated = box.ellipticalFillet(12, 6, 0.3rad);
M 10 10
rotated.draw()
```

### `ellipticalFilletAtVertex(index, rx, ry)` → PathBlock / ProjectedPath

Elliptical fillet at a single vertex:

```
let box = @{ h 60 v 40 h -60 z };
let one = box.ellipticalFilletAtVertex(1, 15, 8);
M 10 10
one.draw()
```

### `ellipticalFilletAtVertex(index, rx, ry, rotation)` → PathBlock / ProjectedPath

Elliptical fillet at a single vertex with rotation:

```
let box = @{ h 60 v 40 h -60 z };
let one = box.ellipticalFilletAtVertex(2, 15, 8, 0.5rad);
M 10 10
one.draw()
```

## Boolean Operations

The four set operations — `union`, `difference`, `intersection`, and `xor` — combine two closed paths. Both operands must be closed (end with `z` or have coincident start and end points). The result preserves original curve types — no linearization. To slice a path along open cut lines instead, see [Cutting Paths](#path-blocks-cutting-paths).

See also: [Standard Library path functions](#stdlib-path-functions) for creating shapes to use with boolean operations.

### `union(other)` → PathBlock

Combines two paths into their union (outer boundary):

```
let a = @{ circle(0, 0, 30); };
let b = @{ circle(0, 0, 30); };
let combined = a.project(50, 50).union(b.project(70, 50));
```

### `difference(other)` → PathBlock

Subtracts `other` from the path:

```
let plate = @{ circle(0, 0, 40); };
let hole = @{ circle(0, 0, 15); };
let result = plate.project(50, 50).difference(hole.project(50, 50));
```

### `intersection(other)` → PathBlock

Returns only the overlapping region:

```
let a = @{ circle(0, 0, 30); };
let b = @{ circle(0, 0, 30); };
let overlap = a.project(50, 50).intersection(b.project(70, 50));
```

### `xor(other)` → PathBlock

Returns the symmetric difference — everything in either path but not both:

```
let a = @{ circle(0, 0, 30); };
let b = @{ circle(0, 0, 30); };
let exclusive = a.project(50, 50).xor(b.project(70, 50));
```

### Requirements and behavior

- Both paths must be closed for `union`, `difference`, `intersection`, and `xor`. Open paths throw an error. ([`cut()`](#path-blocks-cutting-paths) is the exception — its cutter is usually open, and its subject may be too.)
- The `other` argument can be a PathBlock or ProjectedPath.
- Which way round you draw either shape doesn't change what the result covers. Clockwise or counter-clockwise, the same area is filled, and a hole runs the opposite way round to the outline it sits in, so it stays empty when filled. Which way the result runs does depend on how the shapes were drawn: a new outline runs the way the first shape was drawn, and a shape handed back whole (a `union` of shapes that don't touch, an `intersection` of one inside the other) runs as it was drawn. That direction is what [`offset`](#path-blocks-offsetdistance-options-pathblock-projectedpath) and `normal(t)` go by.
- Start a cutter that opens an edge outside the shape, not on the edge. If it starts exactly on the edge, `difference` fills correctly but its outline keeps a line across the opening (a known fault).
- Multi-component results produce multiple subpaths (`M...z M...z`).
- All curve types (lines, cubics, quadratics, arcs) are preserved through the operation.
- The receiver decides the result: a PathBlock in, a PathBlock out, sharing the operands' frame; a ProjectedPath in, a ProjectedPath out, in page coordinates.
- Segment and endpoint labels from **both** operands survive into the result (see [Labels Survive Derived Paths](#segment-labels-labels-survive-derived-paths)).

## Cutting Paths

Where the [set operations](#path-blocks-boolean-operations) combine two closed shapes, `cut()` slices one shape along cut lines — like drawing a knife across it — and hands back the resulting pieces. Each piece is a complete PathBlock, healed shut along the lines that cut it (a cut *open* path is the exception: its pieces stay open fragments).

### `cut(cutter)` → array of PathBlock

Cuts the path along every stroke of `cutter` and returns the pieces. The cutter may be a single PathBlock or ProjectedPath, **or an array of them** — every knife in the array cuts, exactly as if their strokes lived in one block. Arrays make cutters compositional: build knives in a loop and hand the whole set to one `cut()` call.

One conversion caveat: each array element is its own block, so its `m`/`l` deltas resolve relative to **that block's own origin** — not to where the previous knife in the array left off. If you're splitting an existing multi-stroke knife block into an array, recompute each knife's starting move relative to the origin rather than copying a chained delta verbatim; a copied delta compiles fine and cuts in the wrong place.

```
let disc = @{
  circle(0, 0, 90);
};
let knives = [];
for (k in 0..7) {
  let spokeAngle = calc(k * PI() / 4);
  knives.push(@{
    m calc(36 * cos(spokeAngle)) calc(36 * sin(spokeAngle))
    l calc(76 * cos(spokeAngle)) calc(76 * sin(spokeAngle))
  });
}
knives.push(@{
  circle(0, 0, 36);    // the ring the spokes anchor to
});
let panes = disc.cut(knives);    // eight ring panes + the medallion
```

```
let box = @{
  h 60
  v 40
  h -60
  z
};
let knife = @{
  m 30 -10
  l 0 60
};
let pieces = box.cut(knife);
log(pieces.length);    // 2
```

Each subpath of the cutter is one knife stroke, and strokes may be lines or curves. An open stroke slices the shape wherever it crosses. A closed loop acts as a cookie cutter, stamping out the region inside it — and the loop doesn't have to be authored with `z`: separate strokes whose endpoints meet are recognized as a loop geometrically:

```
let box = @{
  h 60
  v 40
  h -60
  z
};
let stamp = @{ circle(0, 0, 10); };
let pieces = box.cut(stamp.project(30, 20));
log(pieces.length);    // 2 — the stamped-out disk, and the box now carrying a hole
```

Alignment works exactly like the set operations: both blocks are overlaid in block-local coordinates, and you position the cutter with [`project()`](#path-blocks-projecting-without-drawing):

```
let plate = @{ circle(0, 0, 40); };
let knife = @{
  l 100 20
};
let pieces = plate.project(50, 50).cut(knife.project(0, 40));
log(pieces.length);    // 2
```

Pieces keep their original placement inside the subject, so drawing them all at the same position reassembles the shape — and moving each one apart produces an exploded view. To draw a piece's [`offset`](#path-blocks-offsetdistance-options-pathblock-projectedpath) in place, add the offset's `anchor`. (To draw one piece starting at the pen instead, see [`translateStartPointTo(0, 0)`](#path-blocks-translatestartpointtox-y-translatecenterpointtox-y-pathblock-projectedpath).)

```
let box = @{
  h 60
  v 40
  h -60
  z
};
let knife = @{
  m 30 -10
  l 0 60
};
let pieces = box.cut(knife);

for ([piece, i] in pieces) {
  M calc(20 + i * 10) 20
  piece.draw()
}
```

Cutting works on multi-contour subjects — a glyph, a donut, a shape with holes. Here the knife crosses both contours of an 'O' (from [`PathBlock.fromGlyph`](#path-blocks-pathblockfromglyphtext-styles)), so each piece's boundary follows the outer edge, the cut line, and the inner edge — two C-shapes:

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 96; };
let glyphs = PathBlock.fromGlyph("O", styles);
let knife = @{ m -10 -40 l 90 8 };
let pieces = glyphs[0].cut(knife);
log(pieces.length);    // 2 — two C-shaped pieces
```

A hole the cut *misses* isn't lost — it rides along as an extra subpath inside whichever piece contains it (inspect it with [`contours`](#path-blocks-contours)).

Open subjects can be cut too. Cutting an open path severs it at each crossing and returns the open fragments — no healing, since there is no interior to close:

```
let wave = @{
  q 20 -20 40 0
  q 20 20 40 0
};
let knife = @{
  m 30 -30
  l 0 60
};
let parts = wave.cut(knife);    // 2 open fragments
```

Because every piece is a full PathBlock, styling them individually is just iteration — cut once, then route pieces to differently-styled layers:

```
let warm = PathLayer(`warm`) #{ fill: #e0b17c; stroke: #40311f; stroke-width: 1; };
let cool = PathLayer(`cool`) #{ fill: #7c9ce0; stroke: #1f2540; stroke-width: 1; };

let disc = @{ circle(0, 0, 40); };
let knives = @{
  m -20 -50
  l 0 100
  m 20 -100
  l 0 100
  m 20 -100
  l 0 100
};
let slices = disc.cut(knives);    // 4 slices

for ([piece, i] in slices) {
  if (calc(i % 2) == 0) {
    warm.apply {
      M calc(50 + i * 6) 50
      piece.draw()
    }
  } else {
    cool.apply {
      M calc(50 + i * 6) 50
      piece.draw()
    }
  }
}
```

### `seams()` → array of PathBlock

Every interior seam exists twice in the pieces — once in each adjacent piece — so decorating seams per piece draws each one twice (visible with dashed strokes, whose opposite-direction passes fill each other's gaps). `seams()`, called **on the array cut() returns**, answers with each *physical* seam exactly once:

```
let pieces = card.cut(creases);
for (seam in pieces.seams()) {
  foldLayer.apply {
    seam.project(20, 30).draw();    // each fold drawn once, by contract
  }
}
```

The returned seams are PathBlocks that keep **subject-local placement**, exactly like the pieces themselves — draw them at the same origin you draw the pieces (`M x y` + `seam.draw()`, or `seam.project(x, y).draw()`) and they land on the cuts. Each seam's direction of travel is unspecified (it comes from whichever piece was encountered first). A cookie cutter's ring is one closed seam (it closes with `z`, so dashes wrap); a knife split by a crossing knife counts as one seam per crossing-bounded fragment.

Details worth knowing:

- **Seam normals face outward.** On any piece's seams and boundary edges, [`normal(t)`](#path-blocks-normalt-point-angle) points away from the piece's material — guaranteed by the same winding canonicalization that powers the cut (see the normal(t) docs for the hole footnote).
- **Chained cuts compose.** Cut a piece again and its inherited seams stay identified: `subPieces.seams()` returns the new cut's seams plus each surviving fragment of the older seams, every physical stretch exactly once.
- **Severing an open path creates no healed boundary**, so `seams()` on an open subject's fragments is empty.
- `seams()` is answered from identity the cut records into the pieces — call it on arrays whose elements came from `cut()`. Hand-built pieces don't carry it, and transformed copies may change how sides pair (after `offset()` the two sides of a seam are genuinely different curves, so both return; corner-shaping ops may drop the identity entirely). When in doubt, query seams() on the cut result itself and transform the *seams*.

### Cutting behavior

**Arguments and results**

- The `cutter` argument can be a PathBlock or ProjectedPath; so can the receiver. Pieces follow the receiver: PathBlocks from a PathBlock, ProjectedPaths from a ProjectedPath — so pieces cut from a projected shape can simply be `draw()`n back where they came from.
- Pieces keep their original placement inside the subject (like the set operations, results are normalized to a `(0, 0)` origin). Drawing every piece at one position reassembles the shape. A piece on its own does not start at the pen: [`translateStartPointTo(0, 0)`](#path-blocks-translatestartpointtox-y-translatecenterpointtox-y-pathblock-projectedpath) returns one that does, and `translateCenterPointTo(0, 0)` returns one centred on it.
- Piece order is deterministic but unspecified — style pieces by iterating, not by assuming which index is which.
- Labels survive: pieces keep the subject's `as segment(...)` / `as endpoint(...)` names on their surviving boundary fragments, and every healed seam edge carries the automatic segment label `cut` (query the seams with `segmentAll('cut')`). See [Labels Survive Derived Paths](#segment-labels-labels-survive-derived-paths).
- **Name your knives.** A cutter edge labeled `as segment('valley')` stamps the seams it heals with the sub-label `cut.valley`. `segmentAll('cut')` still returns *every* seam — sub-labeled or not, merged into runs exactly as before — while `segmentAll('cut.valley')` answers just that knife's seams. Unlabeled cutter edges, cookie boundaries, and bridging segments stay plain `cut` (a bridge that seals a gap *inside* one named knife's seam inherits that knife's name, so the run stays contiguous). Because [`cut()` takes an array of cutters](#path-blocks-cutcutter-array-of-pathblock), each knife can carry its own name: mountain and valley folds, cut in one call, dashed differently. [Query pseudo-selectors](#segment-labels-query-pseudo-selectors) compose with the namespace — `segment('cut:first')`, `segmentAll('cut.valley:atomic')`. The cutter's endpoint labels do not propagate — seam identity is a per-edge affair.

**Tolerances and fidelity**

- A cutter endpoint that lands on the subject's boundary — or close to it — snaps onto the boundary and completes the cut there (a T-junction). "Close" means about half a unit for typical viewBox-scale drawings, growing with the drawing's size (`max(0.5, bounding-box diagonal × 0.001)`) — so on very small coordinate systems the snap is proportionally generous. The same snapping applies when a stroke passes through a subject vertex.
- All curve types are preserved through the cut; the healed edges follow the cutter's own geometry.

**Strokes that don't cut**

- A stroke that ends deep inside the shape without reaching the far boundary does not cut — that stroke is ignored and the region stays whole. Cutting never invents geometry beyond the tolerance snap.
- A stroke that only grazes the boundary tangentially, or runs collinear along an edge, also leaves the shape whole.
- Portions of the cutter outside the shape (or inside a hole) are ignored.
- A cutter that never touches the shape — or has no drawable strokes at all — returns a single-element array containing the original. Cutting an empty PathBlock returns an empty array.

**Compound cases**

- Strokes crossing each other inside the shape subdivide it together: an X of two strokes produces four pieces from one region.
- A subject mixing closed and open subpaths returns both kinds of pieces: healed closed pieces for the closed contours, open fragments for the open ones.
- In rare degenerate cases — a fragment that can't be traced cleanly, or a sliver thinner than the geometric tolerance — `cut()` drops the fragment and emits a `[warn]` entry in the log output rather than failing.

## Stroke Geometry

Stroke geometry turns styling concepts — dashes, stroke widths, caps, joins — into real, queryable path geometry. Instead of asking the renderer to *paint* a dashed or fat stroke, these methods hand you the underlying paths themselves: dash pieces you can style individually, closed outlines you can fill and combine with boolean operations, and re-anchored loops that start wherever you choose.

### `dash(styles)` → array of `{ path, kind, t0, t1 }`

Partitions a path into its dash and gap pieces, using the same properties you would write in CSS. The argument is a style block; `stroke-dasharray` is required, `stroke-dashoffset` is optional.

```
let wave = @{
  c 20 -30 40 -30 60 0;
  c 20 30 40 30 60 0;
};
let pieces = wave.dash(#{
  stroke-dasharray: 12 6;
});
M 20 100
for (piece in pieces) {
  if (piece.kind == 'dash') {
    piece.path.draw();
  }
}
```

Each entry in the returned array is an object:

- `path` — the piece's geometry, unclosed, as a PathBlock (or a ProjectedPath when called on a ProjectedPath). Pieces keep their original placement inside the source (normalized to a `(0, 0)` origin, like [`cut()`](#path-blocks-cutting-behavior)): drawing every piece at one position reassembles the original path exactly. For a single dash that starts at the pen, use [`translateStartPointTo(0, 0)`](#path-blocks-translatestartpointtox-y-translatecenterpointtox-y-pathblock-projectedpath).
- `kind` — `'dash'` for inked spans, `'gap'` for the spaces between them. Pieces alternate in path order, so the array reconstructs the whole path with nothing missing.
- `t0`, `t1` — where the piece lives along the path, as arc-length fractions between 0 and 1. Useful for fading, scaling, or coloring pieces by position.

**Dash array values.** Plain numbers are arc lengths in user units, exactly as in SVG. An odd number of entries repeats the list doubled (`12 6 3` behaves as `12 6 3 12 6 3`), also as in SVG. Percentages are supported with one deliberate difference: `25%` means *a quarter of this path's total length* — the same number `.length` reports, all subpaths combined — not SVG's viewport-diagonal percentage, which has no useful meaning inside a path-space partition:

```
let ring = @{
  a 50 50 0 1 1 0.1 0;
  z;
};
let quarters = ring.dash(#{
  stroke-dasharray: 20% 5%;
});
```

Negative entries are an error. If every entry is zero, the whole path comes back as a single `'dash'` piece — the same "render as solid" behavior SVG falls back to.

The pattern restarts at each subpath, as in SVG, but a percentage is resolved once against the combined length. On a multi-subpath receiver, `20% 5%` gives every subpath the same absolute dash length rather than dividing each contour into four. For per-contour division, dash each entry of [`contours`](#path-blocks-contours) on its own.

A percentage in a **layer's** style block is different: it is written to the SVG attribute as-is and means SVG's viewport-diagonal percentage. See [Style Properties](#layers-style-properties).

**Dash offset.** `stroke-dashoffset` advances the pattern's starting position, wrapping around the pattern length; negative offsets are allowed, as in CSS:

```
let ticks = line.dash(#{
  stroke-dasharray: 2 10;
  stroke-dashoffset: 6;
});
```

**Merging across a closed path's seam.** On a closed path the pattern starts at the seam, so a pattern that ends mid-dash leaves a trailing piece and a leading piece that a renderer would draw as one joined stroke. By default they come back as two pieces (`dash-seam: split`). Set the Pathogen-specific property `dash-seam: merge` to get them as one continuous piece instead:

```
let loop = @{
  h 80; v 80; h -80; z;
};
let joined = loop.dash(#{
  stroke-dasharray: 25 15;
  dash-seam: merge;
});
```

The merged piece sits at the end of its subpath's run, starts before the seam and continues past it — so its `t1` is `t0` plus the piece's length as a fraction, which can exceed `1`. A `t1` above the wrap point is the signal that a piece crosses the seam.

**Behavior notes:**

- The dash pattern restarts at the beginning of each subpath, matching SVG rendering. A multi-subpath source returns all pieces in path order, subpath by subpath.
- Style values are live expressions, so a space-separated pair that reads as arithmetic — `stroke-dasharray: 10 -5` — evaluates to `5` before `dash()` ever sees it. Use commas (`stroke-dasharray: 10, -5` — which is then correctly rejected as negative) for any list whose tokens could parse as math.
- Only `stroke-dasharray`, `stroke-dashoffset`, and `dash-seam` are read. Passing `stroke-width`, `stroke-linecap`, or other stroke properties is an error — dash pieces are centerlines; to give them thickness, pass those properties to [`outline()`](#path-blocks-outlinestyles-pathblock) on each piece.

### `outline(styles)` → PathBlock

Converts a stroked path into the **closed** path that outlines it — the same operation as "Outline Stroke" in Illustrator or "Stroke to Path" in Inkscape. The result is real filled geometry: it can be filled with gradients, sampled, and — because it is closed — used directly in [boolean operations](#path-blocks-boolean-operations).

```
let stem = @{
  c 0 -40 50 -40 50 0;
};
let solid = stem.outline(#{
  stroke-width: 12;
  stroke-linecap: round;
});
M 30 80
solid.draw();
```

The argument is a style block; `stroke-width` is required and must be positive. Optional properties mirror CSS stroke styling:

- `stroke-linecap` — `butt` (default), `round`, or `square`
- `stroke-linejoin` — `miter` (default), `round`, or `bevel`
- `stroke-miterlimit` — a number (default `4`, as in SVG); when a miter join would spike past the limit it falls back to a bevel, exactly as a renderer would

The outline keeps the source's placement (normalized to a `(0, 0)` origin): drawn at the same position as the original path, the outline straddles the original centerline. An open path becomes a single closed contour — one side, an end cap, the other side back, a start cap. A closed path becomes two concentric contours (outer and inner edges of the stroke) that fill as a band.

Composing with `dash()` is the intended workflow — partition first, then thicken exactly the pieces you want, with any width per piece:

```
let pieces = wave.dash(#{
  stroke-dasharray: 18 9;
});
M 20 100
for (piece in pieces) {
  if (piece.kind == 'dash') {
    let fat = piece.path.outline(#{
      stroke-width: calc(4 + 10 * piece.t0);
      stroke-linecap: round;
    });
    fat.draw();
  }
}
```

And because outlines are closed, fat dashes participate in boolean operations:

```
let plate = @{
  h 120; v 80; h -120; z;
};
let slot = pieces[2].path.outline(#{
  stroke-width: 10;
});
let plaque = plate.difference(slot);
```

**Behavior notes:**

- A very tight curve or sharp interior corner can make a wide outline overlap itself. The overlap fills correctly under the default nonzero fill rule. To clean the geometry itself, set the Pathogen-specific property `outline-overlap: union` in the style block — the outline is unioned with itself, dissolving self-intersections and merging overlapping caps into one clean boundary (`fat.union(fat)` is the equivalent manual form). The default (`outline-overlap: raw`) keeps the raw contours.
- A near-zero-length dash piece (`stroke-dasharray: 0.01 20`) outlines to a dot with `stroke-linecap: round` and a small square with `square`; with `butt` it produces no visible area, matching SVG.

### `startAt(t)` → PathBlock / ProjectedPath

Returns the same path re-anchored to start at arc-length fraction `t`. Percent literals read naturally: `startAt(22.5%)` is `startAt(0.225)`. Values outside `0..1` wrap around the path.

On a **closed** path the result is seamless — the same loop, traversed from a new starting point, with the old seam healed:

```
let pentagon = @{
  polygon(0, 0, 40, 5);
};
let rotated = pentagon.startAt(40%);
```

This matters wherever the start point is load-bearing: where a dash pattern begins, where `subPath(0, t)` measures from, which corner `startAt(0)`-anchored effects treat as first.

On an **open** path the geometry cannot be re-joined, so the result has two runs: the path from `t` to the original end, then a jump back to the original start covering the remainder — every piece stays in its original placement:

```
let curve = @{
  c 0 -60 100 -60 100 0;
};
let shifted = curve.startAt(0.25);
// draws t=0.25..1 first, then jumps back and draws t=0..0.25
```

Combine with `dash()` to slide a dash pattern around a closed loop without touching the offset math:

```
let marching = ring.startAt(phase).dash(#{
  stroke-dasharray: 6 6;
});
```

**Behavior notes:**

- Multi-subpath sources are an error — rotation is only well-defined along one continuous run. Split compound paths first (e.g. with `segmentAll()` or `cut()`).
- `startAt(0)` returns an equivalent path; values outside `0..1` wrap, so `startAt(1.25)` equals `startAt(0.25)`.

## Font Integration

Font integration lets you convert text characters into PathBlock values — turning each glyph into vector paths you can draw, transform, sample, and combine with boolean operations.

### @font Directive

The `@font` directive declares a font for use in the program. It must appear at the top level; one inside a function or block is an error: `@font must be at the top level of the program, not inside a function or block.`

```
@font "Inter";
@font "Roboto Mono" 700;
@font "./fonts/CustomFont.ttf";
```

The source can also be a variable, as long as it is a top-level `const` or `let` bound to a plain string literal:

```
const family = "Inter";

@font family;
@font family 700;
```

The font is chosen from that declaration before the program runs, so giving the variable a new value later doesn't change which font loads. A `const` can't be given a new value, so the variable and the loaded font always agree. The declaration can come before or after the directive.

An `@font` in a file you [import](#modules-fonts-in-imported-files) loads too, before anything runs, and fonts are shared across files by family and weight.

**Syntax:**

```text
@font "family-or-path" [weight];
@font <variable> [weight];
```

| Part | Required | Description |
|------|----------|-------------|
| Source | Yes | Font family name (e.g., `"Inter"`), file path (e.g., `"./fonts/Custom.ttf"` — see [Font Loading by Environment](#path-blocks-font-loading-by-environment)), or a top-level `const` or `let` variable bound to a string literal |
| Weight | No | Numeric weight 100–900 (default: 400) |

Because fonts are loaded by the host environment *before* the program runs, a variable source must be resolvable statically: a top-level `const` or `let` whose value is a plain string literal. Referencing anything else fails with:

```text
@font directive references 'x', which is not a top-level string variable.
Declare it at the top level: const x = "Family Name";
```

#### Font Loading by Environment

The directive is declarative: the tool you're using loads every font before the program runs. A file path and a family name are found differently, and the tools differ in where they look.

**A file path** (`"./fonts/Baumans-Regular.ttf"`) follows the [project path rules](#projects-writing-paths): `./` and `../` start at the file the directive is written in, `/` at the project folder; the path stays inside the project folder, uses forward slashes, and must match the letter case on disk. A font loaded from a file takes the file's name as its family: `./fonts/Baumans-Regular.ttf` is `font-family: Baumans-Regular`. A name with a dot in it, or one that starts with a digit, goes in quotes: `./fonts/Inter.var.woff2` is `font-family: 'Inter.var'`. The weight after the path labels it (default 400), so write the file's real weight to make `font-weight` in your styles match: `@font "./fonts/Raleway-Bold.ttf" 700;`. `.ttf`, `.otf`, `.woff` and `.woff2` files all work. In the CLI and VS Code the file is in your project folder; in the playground it's a [font file in the workspace](#workspace-files-font-files), read whole, as you added it. In every editor, typing a path inside the quotes lists the font files in the project folder or the workspace.

**A family name** (`"Raleway"`) is looked up in different places by each tool:

| Tool | Where it looks |
|------|----------------|
| CLI and VS Code preview | Folders on your computer, then Google Fonts, in the four steps below |
| Playground | Google Fonts. Google sends web browsers a large font as slices, each covering part of the Unicode chart (a Korean family like `"Nanum Gothic"` or `"Moirai One"` comes as about 100 of them); the playground loads the Latin slice up front and fetches others when the text you render needs them — no extra directives required. |

In the CLI and the VS Code preview, each step looks for the weight you asked for:

1. The folders listed in the `PATHOGEN_FONT_DIRS` environment variable.
2. The nearest `fonts/` folder: in the program's folder, or up to seven folders above it.
3. The system font folders, listed below.
4. Google Fonts, which sends the complete font. It is downloaded once and kept in a cache folder.

If none of them has that weight, the nearest weight is used, with a `font-weight` warning that says which: Google Fonts' nearest weight when Google has the family, otherwise the nearest weight installed on your computer. The installed weight is also used when Google Fonts can't be reached or downloads are off.

Steps 1 and 2 also search each folder directly inside them, along with its `static/` folder, so a family unzipped from Google Fonts into `fonts/` works as is. Step 3 searches each system folder two levels deep, since Linux keeps families in folders such as `/usr/share/fonts/truetype/<family>/`:

| System | Font folders |
|--------|--------------|
| macOS | `/Library/Fonts`, `/System/Library/Fonts`, `/System/Library/Fonts/Supplemental`, `~/Library/Fonts` |
| Linux | `/usr/share/fonts`, `/usr/local/share/fonts`, `~/.fonts`, `~/.local/share/fonts` |
| Windows | `C:\Windows\Fonts`, and the fonts installed for you alone in `%LOCALAPPDATA%\Microsoft\Windows\Fonts` |

Font files on your computer are found by name, in any letter case. For `@font "Playfair Display" 700;`, these names are found, each as `.ttf` or `.otf`:

- `PlayfairDisplay-Bold.ttf`, as Google Fonts names its files, and the same with the family's spaces kept (`Playfair Display-Bold.ttf`) or made hyphens (`Playfair-Display-Bold.ttf`)
- `Playfair Display Bold.ttf`, as macOS names its own fonts (`Georgia Bold.ttf`)
- at weight 400, also the family name alone: `PlayfairDisplay.ttf` or `Playfair Display.ttf` (`Georgia.ttf`)
- `Inter_18pt-Bold.ttf`, as Google Fonts names the files of a family that comes in optical sizes. When there are several sizes (Inter has 18pt, 24pt and 28pt), the smallest is used.

The weight names are Thin (100), ExtraLight (200), Light (300), Regular (400), Medium (500), SemiBold (600), Bold (700), ExtraBold (800) and Black (900). A file named any other way isn't found — Windows' `arialbd.ttf`, for example. Copy it into your project's `fonts/` folder as `Arial-Bold.ttf` for `@font "Arial" 700;`, or keep its name and load it by path: `@font "./fonts/arialbd.ttf" 700;` (its family is then `arialbd`).

A file that isn't a complete font is passed over. Font collections (`.ttc`) can't be loaded at all, and macOS keeps many of its own fonts in them: `@font "Menlo";` says no font of that name is installed, although Menlo is. Some of those families, such as Helvetica and Avenir, are served by Google Fonts and download instead.

Because the CLI and VS Code load the complete font while the playground loads slices for a family name, a family can have fewer characters in the playground — see [what the font file knows](#fonts-before-you-start-what-the-font-file-knows).

**A family named only in a style block.** When a text layer's style names a curated family that no `@font` loads — `font-family: Raleway;` — the playground and the VS Code preview load it anyway so the live text shows in that face. Glyph calls are stricter: in the CLI and VS Code, `PathBlock.fromGlyph`, `TextBlock.toPathBlock()` and `Font.*` need an `@font` for the family. The playground loads such a family for them too, so a program that relies on that works only in the playground. Write the `@font`.

Downloaded fonts are cached in `~/Library/Caches/pathogen-lang/fonts` on macOS, `$XDG_CACHE_HOME/pathogen-lang/fonts` (or `~/.cache/pathogen-lang/fonts`) on Linux, and `%LOCALAPPDATA%\pathogen-lang\fonts` on Windows; set `PATHOGEN_CACHE_DIR` to use another folder. When you're online, a cached font is checked for a newer release every 30 days. To never download, pass `--offline` to the CLI or set `PATHOGEN_OFFLINE=1`. VS Code has no switch of its own: it reads `PATHOGEN_OFFLINE` from your shell profile when it starts, even when opened from the Dock or a launcher, but a variable you `export` in one terminal only reaches a VS Code started from that terminal. Opening a program in VS Code is enough to download its fonts, since the editor's error checking loads them as well as the preview.

**When a font can't be loaded**, compilation stops with an error at the `@font` line, in every tool. That covers a file that's missing or isn't a font, a family that is neither on your computer nor on Google Fonts, and a download that fails while no weight of the family is on your computer or in the cache. Two cases are warnings instead, and compilation continues:

| Case | Warning code |
|------|--------------|
| The family exists, but not at that weight — on Google Fonts, or on your computer when Google Fonts can't supply it: the nearest weight is used, and the warning says which | `font-weight` |
| You turned downloads off, and the family isn't on your computer or in the cache: only the calls that need the font — `PathBlock.fromGlyph`, `TextBlock.toPathBlock()`, `Font.*` — fail | `font-load` |

The codes work with [strict mode](#debug-strict-mode): `--strict=font-load` makes an offline miss stop the compile.

**Naming a font file by the font's own name.** A font loaded from a file is named by the file's name, so after `@font "./fonts/Raleway-Bold.ttf" 700;` a style that says `font-family: Raleway` doesn't use the file. In every tool that's a `font-name` warning at the style's line, which says what to write: `font-family: Raleway names the font inside ./fonts/Raleway-Bold.ttf, which styles call Raleway-Bold. Write font-family: Raleway-Bold to use the file.` There's no warning when an `@font` also loads that family by name (`@font "Raleway";`), since then the name is the one you mean. `--strict=font-name` makes it an error.

Each font file is a family of its own. Loading `Raleway-Regular.ttf` and `Raleway-Bold.ttf` gives two families, `Raleway-Regular` and `Raleway-Bold`, so a style picks the file by its `font-family`, and `font-weight` doesn't switch between them. With several such files, the warning names the one whose weight is nearest the style's.

Generic families such as `serif`, `sans-serif` or `monospace` aren't fonts and can't be loaded: `@font "serif";` is an error that asks for a family name. The messages for file paths are listed in [Projects and Files](#projects-errors).

**Curated families vs. any Google Font (playground)**

The playground's font picker — opened by clicking the `font-family` value in the inspector — lists about 100 popular families: the *curated list*. `@font` is not limited to it. It accepts **any family published on [Google Fonts](https://fonts.google.com)**, so a display face that never appears in the picker still works — browse the catalog and paste the family name:

```
@font "Gravitas One";
```

The difference between the two tiers is what the playground knows about a family: it has the curated families' weight lists; for any other family it must ask Google.

| | In the curated list | Not in the curated list |
|---|---------------------|-------------------------|
| **Loading** | Loads silently | Loads, plus a dismissible warning: `"Gravitas One" is not in the curated font list; loaded directly from Google Fonts.` |
| **Unavailable weight** | Snapped to the nearest known weight *before* any request — `@font "Baumans" 900;` loads its only weight, 400 | The requested weight is tried first; if Google rejects it, the playground *retries* without a weight and takes Google's default: `Gravitas One does not provide weight 700 on Google Fonts; using its default weight 400` |
| **Family can't be served** | Compile error reporting the CDN's reason | Compile error. The name may be wrong *or* the network request may have failed — the browser cannot read Google's error details across origins. Check the spelling at [Google Fonts](https://fonts.google.com) |

Warnings appear in the workspace's dismissible warning banner and never stop compilation. Weight substitution applies to both `@font` weights and `font-weight` in a style block. Other font-loading failures are also compile errors: a CSS generic family (`@font "sans-serif";` — generics can't be fetched from Google Fonts, even though the picker lists them), an unresolvable variable (shown above), or a malformed directive. See [Error cases](#path-blocks-error-cases) for `fromGlyph`-specific errors.

A variable source pairs naturally with style blocks, letting a single declaration drive both the font load and the styles that use it:

```
let family = "Inter";

@font family;

let styles = #{
  font-family: ${family};
  font-size: 48;
};
```

### PathBlock.fromGlyph(text, styles)

Converts text into an array of PathBlock values — one per character. Each PathBlock contains the glyph's vector outline as relative path commands.

```
@font "Inter";

let glyphs = PathBlock.fromGlyph("A", #{ font-family: Inter; font-size: 48; });

M 50 100
glyphs[0].draw()
```

**Arguments:**

| Argument | Type | Description |
|----------|------|-------------|
| `text` | string | Characters to convert (each becomes a separate PathBlock) |
| `styles` | style block | Must contain `font-family`; optionally `font-size` (default 16) and `font-weight` (default 400) |

**Returns:** Array of PathBlock values. Each element has all standard PathBlock properties and methods (`draw()`, `project()`, `get()`, `tangent()`, `boundingBox()`, `centerPoint()`, `scale()`, boolean operations, etc.).

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 48; };
let glyphs = PathBlock.fromGlyph("Hi", styles);
log(glyphs.length);    // 2
```

### advanceWidth

Each glyph PathBlock has an `.advanceWidth` property — the horizontal distance to advance the cursor after drawing the glyph. This enables manual text layout:

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 48; };
let glyphs = PathBlock.fromGlyph("Hello", styles);

let x = 10;
let y = 100;
for (g in glyphs) {
  M x y
  g.draw()
  x = calc(x + g.advanceWidth);
}
```

Note the plain assignment `x = calc(...)` — a `let` inside the loop body would declare a fresh per-iteration variable that shadows the outer `x`, so the cursor would never advance.

Space characters return an empty PathBlock (no path commands) but still have a non-zero `advanceWidth`.

### Glyph provenance and character classes

Each glyph PathBlock records where it came from and whether it drew anything:

| Property | Type | Description |
|---|---|---|
| `char` | `string` | The source character this glyph was generated from (1 character) |
| `codePoint` | `number` | The Unicode code point of `char` (e.g. `32` for a space, `12288` for the ideographic space `U+3000`) |
| `isWhitespace` | `boolean` | `true` when the source character is whitespace (space, tab, newline, …) |
| `isSpace` | `boolean` | `true` for every whitespace character that is not a tab or a line break — regular space, no-break space, ideographic space `U+3000`, en/em/thin spaces, and the zero-width no-break space `U+FEFF` |
| `isTab` | `boolean` | `true` for the tab character `U+0009` |
| `isNewline` | `boolean` | `true` for line-break characters — `\n`, `\r`, vertical tab, form feed, and the Unicode line/paragraph separators `U+2028`/`U+2029` |
| `isMark` | `boolean` | `true` for combining marks — accents and vowel signs that overlay the previous glyph (see below) |
| `isEmpty` | `boolean` | `true` when the glyph produced no outline commands (spaces, and other outline-less characters) |

`char`, `codePoint`, and the `is*` classifications exist only on glyphs produced by `fromGlyph` or [`Font.glyphs`](#fonts-fontglyphsstyles-selection) — reading them on any other PathBlock is an error. `isEmpty` works on every PathBlock (and ProjectedPath).

Use `isNewline` to honor hard line breaks during layout:

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 48; };
let glyphs = PathBlock.fromGlyph("Hello\nworld", styles);

let marginX = 10;
let x = marginX;
let y = 60;
let lineHeight = 56;
for (g in glyphs) {
  if (g.isNewline) {
    y = calc(y + lineHeight);
    x = marginX;
    continue;
  }
  if (!g.isWhitespace) {
    M x y
    g.draw()
  }
  x = calc(x + g.advanceWidth);
}
```

`isSpace`, `isTab`, and `isNewline` partition `isWhitespace` exactly: every whitespace character is exactly one of the three, and a non-whitespace character is none of them. That is what makes the loop above safe — a whitespace glyph that is not a newline can only be a space or a tab, and both just advance the cursor. Two caveats worth knowing:

- **Tabs are not tab stops.** A tab has no glyph in most fonts, so its `advanceWidth` is the font's placeholder-box width — commonly about half an em — not a jump to the next tab column. If tab stops matter, branch on `isTab` and compute the next stop yourself (or expand tabs to spaces before calling `fromGlyph`).
- **Windows line endings.** `\r\n` is two characters, both `isNewline`; break-once code should treat a `\r` followed by `\n` as one break or normalize the input string first.

`isWhitespace` and `isEmpty` are not the same test, in either direction: `isWhitespace` classifies the *source character*, while `isEmpty` reports whether the *outline* is blank. An unmapped control character can be empty without being whitespace — and whitespace can be non-empty: a tab or newline has no glyph in most fonts, so it renders the font's placeholder box (some fonts' placeholder has a visible outline, some don't). That is why the layout example above skips on `isWhitespace`, not `isEmpty`.

`isMark` matters whenever you add your own spacing: a combining mark must stay on top of its base glyph, so never insert tracking (or a line break) between a base and its mark:

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 48; };
// Decomposed "é": "e" followed by the combining acute U+0301 (code point 769)
let glyphs = PathBlock.fromGlyph("é", styles);
log(glyphs[1].isMark);      // true
log(glyphs[1].codePoint);   // 769

let tracking = 6;
let x = 10;
for (g in glyphs) {
  M x 60
  g.draw()
  x = calc(x + g.advanceWidth);
  if (!g.isMark) {
    x = calc(x + tracking);  // letter-space after base glyphs only —
  }                          // never between a base and its combining mark
}
```

#### Scripts and Unicode notes

- **Newlines are universal.** Every script — Latin, Arabic, Hangul, CJK, Devanagari — uses the same Unicode line-break characters, so `isNewline` works identically for all of them. (One deliberate exclusion: the rare legacy NEL character `U+0085` is not `isNewline` — it is not `isWhitespace` either, and the three classes always partition `isWhitespace` exactly.)
- **Spaces are more than `U+0020`.** `isSpace` also covers the no-break space, the ideographic (full-width) space `U+3000` used in CJK text, and the typographic en/em/thin spaces — so CJK spacing works without special cases. Note that Chinese, Japanese, and Thai text does not separate words with spaces at all; space-based word handling only applies to scripts that use spaces.
- **Zero-width space is not whitespace.** `U+200B`, the break-opportunity character often used in CJK and Thai text, is a format character: every `is*` member here is `false` for it (it renders as an invisible zero-advance glyph). Detect it with `g.codePoint == 8203` if your layout should treat it as a break opportunity.
- **Combining marks overlay, they don't advance.** Characters like Arabic harakat, Hebrew niqqud, Thai vowel signs, or a decomposed accent (`e` + `◌́`) are *combining marks*: they render on top of the previous base glyph and typically have little or no `advanceWidth`. Use `isMark` to detect them and keep them attached to the preceding glyph (see the tracking example above).
- **No contextual shaping.** `fromGlyph` looks up one glyph per character, so scripts that reshape letters by position — Arabic's isolated/initial/medial/final forms — render each letter in its isolated form. Full shaping is outside `fromGlyph`'s per-character model.
- **`codePoint` is the escape hatch.** For any classification not covered above, compare code points directly, e.g. `if (g.codePoint == 12288) { … }` to detect the ideographic space `U+3000` (Pathogen number literals are decimal, so write the code point in decimal).

### contours

Glyphs with multiple contours (e.g., "O" has an outer ring and inner hole) can be decomposed with the `.contours` property. This returns an array of PathBlock values, one per contour:

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 48; };
let glyphs = PathBlock.fromGlyph("O", styles);
let contours = glyphs[0].contours;
log(contours.length);              // 2 (outer + inner)

for (c in contours) {
  c.drawTo(100, 100)
}
```

Each contour is a PathBlock with all standard properties and methods. Contours split by the SVG subpath rule — a new one starts at every move, and after a `z` when drawing continues without a move — so every glyph contour is closed.

Every contour keeps its place in the glyph. One after the first begins with a move from where the contour before it ended, and `offset` re-bases its result, so the offset of such a contour lands away from the letter by that much unless you add its [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back):

```
@font "Inter";
let styles = #{ font-family: Inter; font-size: 48; };
let glyph = PathBlock.fromGlyph("O", styles)[0];
let counter = glyph.contours[1];                 // the hole of the "O"
let wider = counter.offset(-2);

glyph.drawTo(100, 100);
wider.drawTo(100 + wider.anchor.x, 100 + wider.anchor.y);    // in place, inside the letter
```

Offsetting the whole glyph keeps its place without it: `glyph.offset(-2).drawTo(100, 100)` lands on the letter.

### Non-Latin text and missing glyphs

`fromGlyph` handles any script the font provides glyphs for — Hangul, Cyrillic, Greek, kana, and so on:

```
@font "Nanum Gothic";
let styles = #{ font-family: "Nanum Gothic"; font-size: 48; };
let glyphs = PathBlock.fromGlyph("안녕하세요", styles);
```

In the playground, the extra script subsets are fetched automatically on the first compile that needs them (see the `@font` directive above).

When a character has **no glyph in the font at all** — for example Hangul text with a Latin-only family, or an emoji — the glyph renders as the font's placeholder box and a warning is logged to the console pane:

```text
[warn] Font 'Inter' (weight 400) has no loaded glyph for: 한 — rendered as placeholder boxes
```

The program still compiles; the warning tells you the font itself lacks those characters, so switch to a family that covers the script. `TextBlock.toPathBlock()` reports missing glyphs the same way.

### Error cases

| Condition | Error message |
|-----------|---------------|
| Wrong number of arguments | `PathBlock.fromGlyph() expects 2 arguments (text, styles)` |
| First argument not a string | `PathBlock.fromGlyph() first argument must be a string` |
| Second argument not a style block | `PathBlock.fromGlyph() second argument must be a style block` |
| Style block missing font-family | `PathBlock.fromGlyph() requires font-family in style block` |
| No fonts loaded | `PathBlock.fromGlyph() requires font data, but no fonts were loaded. If you wrote an @font directive, font loading may have failed earlier — look for a preceding font-loading message.` |
| Font not in registry | `Font 'X' not found in font registry. Available fonts: [list]` |
