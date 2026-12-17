# Debug & Console

Pathogen gives you four ways to see what a program is doing: `log()` messages, compiler **warnings**, `assert()` guards, and a **structured result** you can read as JSON or as values inside the language. All of them work the same way in the CLI, the playground, and VS Code.

## Console Output

In the playground, click the **Console** button in the header to open the console. It shows every `log()` message and every warning, each with the line it came from. Warnings that differ only in their numbers (a vertex index, an effective radius) are shown once, at their first occurrence, with a count chip such as **×2,600**; click the chip to list up to 200 of the individual instances. The CLI prints logs to stderr with `--print-logs` (or writes them as JSON with `--log-file=<file>`) and always prints warnings to stderr.

## log() Function

`log()` records a message. It is a statement, not a value:

```
log("message");            // String message
log(myVar);                // Variable with label
log("pos:", ctx.position); // Multiple args
log(ctx);                  // Full context object
```

### Output Format

String arguments display as-is. Other expressions show a label with the source:

```
let r = 50;
log("radius is", r);
// Output:
// radius is
// r = 50
```

Objects are expandable in the console — click the arrow to explore nested properties.

Values display in a readable form: [angles](#syntax-angle-units) in their written unit (`90deg`, `0.5pi`), points as `Point(x, y)`, colors as their OKLCH CSS, and path blocks with their first few commands:

```
let box = @{
  h 40
  v 40
  h -40
  z
};
log(box);
// box = PathBlock(4 commands: h 40 v 40 h -40 z)
```

Functions show their parameters: `Function(x)` for a `fn`, `Lambda(x)` for a lambda. A standard-library function written without parentheses, like `PI`, shows as `StdlibFunction(PI)`; call it, `PI()`, for the number.

### log() has no value

`log(...)` cannot be used where a value is expected. `let y = log(3);` is a compile error that points you at the right function: the natural logarithm is [`ln(x)`](#stdlib-exponential-logarithmic).

## Warnings

Some operations cannot do exactly what you asked and quietly do the nearest thing instead — a fillet radius larger than the edge is clamped, a corner operation at a curve junction is skipped, a cut stroke that stops inside the shape leaves it whole. Each of these produces a **warning** with the source line:

```
let plate = @{
  h 40
  v 40
  h -40
  z
};
let soft = plate.fillet(30);   // 30 is larger than half an edge
M 10 10
soft.draw();
```

```text
Line 7, col 12: Fillet radius clamped at vertex 2: effective radius 10.00
Line 7, col 12: Fillet skipped at vertex 2: radius too large for edge length
Line 7, col 12: Fillet radius clamped at vertex 0: effective radius 10.00
Line 7, col 12: Fillet skipped at vertex 0: radius too large for edge length
```

Warnings never stop compilation unless you ask them to. They appear:

- in the playground console, marked with a **warn** chip, and as a yellow squiggle on the line in the editor; hover the squiggle to read the warning;
- in VS Code, as a warning diagnostic on the line;
- on the CLI's stderr as `file:line:col: warning: message` (exit code stays 0 unless [strict mode](#debug-strict-mode) is on);
- in the structured result under `warnings`, one entry per instance, each with a `code`: `corner-op`, `cut`, `annotation-transfer`, `font-glyph`, `gradient`, `non-finite`, `layer-transform`, `marker-space`, `ignored-move`, `imported-id` (a raw `url(#…)` in your file that only matches an id made in an imported file; see [Ids from other files](#modules-ids-from-other-files)), or `font-name` (a style names a font file by the font's own name instead of the file's; see [Font Loading by Environment](#path-blocks-font-loading-by-environment)) — and, from the CLI and VS Code font loader, `font-weight` (the nearest weight was used) or `font-load` (a font was skipped because downloads are off; see [Font Loading by Environment](#path-blocks-font-loading-by-environment)).

A warning is also mirrored into the log stream as a `[warn] …` entry, so `--log-file` output keeps everything in one place.

The editors add warnings of their own about imported files: a name the program reads that the file doesn't have, such as a data file's key or column, or an SVG file's id or class ([Data Import](#data-import-in-the-editor), [SVG Import](#svg-import-in-the-editor)). Both editors underline them like the compiler's warnings, with the words on hover; the playground also lists them in its console. They aren't the compiler's: the CLI doesn't print them, the structured result doesn't list them, and [strict mode](#debug-strict-mode) doesn't turn them into errors.

### Numbers SVG cannot draw

`NaN` and `Infinity` are numbers, just not ones a path can hold. They usually come from the edge of a formula rather than from a mistake — `sqrt(-1)`, a division by zero, `smoothstep` with equal edges. A value like that reaching the path used to go unreported — the compiler said nothing and the browser quietly stopped drawing partway. It is now a warning, in a path argument or handed to a function that draws:

```
let radius = sqrt(-1);
L radius 0
circle(50, 50, radius);
```

```text
Line 2, col 3: `radius` is NaN in a path argument — SVG cannot represent it; the path will be drawn only up to here
Line 3, col 1: circle(): argument 3 (`radius`) is NaN — SVG cannot represent it; the path will be drawn only up to here
```

Each line is one warning's line, column and message. On the CLI, for a file saved as `poster.pathogen`, the first reads `poster.pathogen:2:3: warning: …`.

The rest of the program still compiles and other layers are unaffected, but nothing after the bad number is drawn in that layer — check the preview, not just the exit code. When it should cost the build instead, use [strict mode](#debug-strict-mode).

A `NaN` buried inside a structured argument — a point handed to `cubicSpline()` — warns the same way, naming what the call produced rather than which argument: `cubicSpline() produced a non-numeric coordinate (NaN) — check its arguments`.

### A move a shape ignores

Shape functions such as `circle()` and `rect()` draw at the coordinates in their own arguments: each starts a new subpath, lifting the pen and putting it down at its own `M`. ([Path Functions](#stdlib-path-functions) lists which functions do this and which draw from the pen.) A move right before one has no effect, so the shape doesn't land where the pen is:

```
M 85 52 roundRect(0, 0, 320, 220, 14);
```

```text
Line 1, col 9: roundRect() draws at the coordinates in its own arguments, so the move to (85, 52) before it has no effect — put the position in its arguments instead
```

The rectangle is drawn at (0, 0). To draw it at (85, 52), pass the position: `roundRect(85, 52, 320, 220, 14);`. To draw a shape from the pen instead, make it a path block, whose [`draw()`](#path-blocks-drawing-a-path-block) starts where the pen is:

```
let tile = @{ roundRect(0, 0, 320, 220, 14); };
M 85 52 tile.draw();
```

When the move is on an earlier line, the warning names that line: `the move to (85, 52) on line 1 has no effect`. Functions that draw from the pen, such as `arc()`, the splines and the [context-aware functions](#stdlib-context-aware-functions) like `polarLine()`, never warn. The check covers a direct call to a shape function; a path block's `draw()` or `drawTo()` isn't checked. The warning's code is `ignored-move`; `--strict=ignored-move` makes it an error.

### Strict mode

Strict mode turns warnings into errors: the first one stops compilation, carrying the warning's own position when it has one. Use it where a warning means the output is wrong — a build script, a published sample — and leave it off while sketching.

Saved as `poster.pathogen`, the `NaN` program from [Numbers SVG cannot draw](#debug-numbers-svg-cannot-draw) stops at its first warning:

```bash
pathogen-lang poster.pathogen --strict               # any warning is an error
pathogen-lang poster.pathogen --strict=non-finite    # only these codes; comma-separate several
```

```text
Error: Line 2, col 3: `radius` is NaN in a path argument — SVG cannot represent it; the path will be drawn only up to here (strict: non-finite)
```

The full flag reference — the exit code, what an unknown code does — is under [Warnings and strict mode](#cli-warnings-and-strict-mode).

Naming codes lets a program keep the warnings it has accepted — a fillet it means to clamp — while still refusing a `NaN`. From the library it is the `strict` option, with the same two forms:

```js
compile(source, { strict: true });
compile(source, { strict: ['non-finite'] });
```

`compileWithContext` takes the same option. `false` or an empty list mean off, and the runtime `WARNING_CODES` export is the full list of codes.

Strict mode is a CLI and library setting — the playground and VS Code always show warnings as warnings.

### Repeated warnings

A fillet applied to every contour of a glyph can produce thousands of warnings from one line, differing only in the vertex index and the effective radius. Warnings that share a code, a source position, and a message with every number outside quotes removed belong to one **family**, and every surface shows a family once with its count:

- the playground console shows the first instance with a **×N** chip; click it to list up to 200 instances;
- VS Code shows one diagnostic per family, suffixed `(×N similar)`;
- the CLI prints the first instance, then `  … N more like this`;
- `--json` and `compile()`'s `warnings` keep every instance — nothing is collapsed there.

Quoted names stay part of the family, digits included, so `TopoGradient 'surface1'` and `TopoGradient 'surface2'` are two families. Warnings that carry no source position (a gradient with too few points, a font missing glyphs) are never merged: each one names a different thing.

The library exports the same grouping as `groupWarnings(warnings)` and `groupWarnLogEntries(logs)`.

## assert()

`assert(condition, message?)` stops compilation with an error when the condition is false. The condition counts as true or false the way `if` decides ([Logical Operators](#syntax-logical-operators)). Use it to pin an invariant the rest of the program depends on — a sample that must stay inside its viewBox, a measured width that must not exceed a column:

```
let label = PathBlock.fromGlyph('Wingspan', #{ font-family: system-ui; font-size: 14; });
let width = label[0].boundingBox().width;
assert(width < 120, `label is ${width} wide, column is 120`);
```

A failed assertion reports its line, column, and message — `Line 3, col 1: assertion failed: label is 131.2 wide, column is 120`. Without a message, the condition's own source text is used. Like `log()`, `assert()` is a statement and has no value. Both work at the top level, inside loops and `if` bodies, in function and lambda bodies, in `apply { }` blocks, in path blocks, and in `&{ }` text blocks.

## Seeing Your Output

An SVG file is not something you can read; a PNG is. The CLI can rasterize what it compiled:

```bash
pathogen-lang scene.pathogen --output-svg-file=scene.svg --png=scene.png
```

`--png` renders the SVG in a headless browser (it needs the `puppeteer` dev dependency; the CLI tells you if it is missing) at the program's viewBox size, scaled by `--scale`. Programs that use GPU-rasterized gradients need `--render-gpu` as well; `--png` composes with it.

For a directory of samples, `npm run validate:samples -- <dir>` writes a PNG preview for every compiled SVG into `<dir>/previews/` and reports margin, collision, dead-space, layering, and formatting problems. Run it after `npm run compile:samples`.

## Structured Output

### `--json` on the CLI

```bash
pathogen-lang scene.pathogen --json
```

prints one JSON document instead of path data:

```json
{
  "viewBox": { "originX": 0, "originY": 0, "width": 200, "height": 200 },
  "layers": [
    {
      "name": "main",
      "type": "path",
      "d": "M 10 10 l 40 0 …",
      "styles": { "stroke": "#333" },
      "records": [
        { "loc": { "line": 8, "column": 1 }, "label": "lid", "raw": "h 40", "commandCount": 1 },
        { "loc": { "line": 9, "column": 1 }, "fn": "circle", "raw": "M 30 50 a 20 20 0 1 1 40 0 a 20 20 0 1 1 -40 0", "commandCount": 3 }
      ]
    }
  ],
  "defs": { "masks": [], "clipPaths": [], "gradients": [], "patterns": [], "markers": [], "filters": [] },
  "cssProperties": [],
  "logs": [],
  "warnings": [],
  "commands": [
    { "command": "M", "args": [10, 10], "start": { "x": 0, "y": 0 }, "end": { "x": 10, "y": 10 } }
  ]
}
```

Every `loc` also carries the character `offset` of the statement, and the document ends with `calledStdlibFunctions` (the stdlib names the program used) and, when a font could not render every character, `missingGlyphs`.

Each layer's `records` say where every emitted fragment came from (`loc` is the source line and column, `label` is its `as segment('…')` name when it has one, `fn` is the stdlib function, method, or user function when the statement was a call — what `call(fn)` [queries](#path-queries-path-queries) match — and `raw` is the authored fragment). `commands` is the full trace of executed path commands with the cursor before and after each one. `--json` can be combined with `-o <file>`; it cannot be combined with `--output-svg-file`.

### `trace` from the library

```ts
import { compile } from 'pathogen-lang';
const result = compile(source, { trace: true });
result.warnings;            // CompileWarning[]
result.layers[0].records;   // PathRecordOutput[]
result.commands;            // CommandHistoryEntry[]
```

Without `trace: true`, `records` and `commands` are omitted and the result is as small as before.

### Path data from inside the language

A path block can report its own emitted data. `d` is the relative path string the block draws (as `.draw()` would emit at the origin), and `commands` is the list of executed commands:

```
let box = @{
  h 40
  v 40
  h -40
  z
};
log(box.d);            // "h 40 v 40 h -40 z"
log(box.commands[1]);  // {command: "v", args: [40], start: Point(40, 0), end: Point(40, 40)}
```

On a [ProjectedPath](#path-blocks-projecting-without-drawing), `d` is absolute. Colors answer `.hex`, `.css`, `.oklch`, `.lightness`, `.chroma`, and `.hue`.

## ctx Object

The `ctx` object tracks path state during evaluation.

### ctx.position

Current pen position after the last command.

| Property | Description |
|----------|-------------|
| `ctx.position.x` | X coordinate |
| `ctx.position.y` | Y coordinate |

```
M 100 50
log(ctx.position);  // {x: 100, y: 50}
L 150 75
log(ctx.position);  // {x: 150, y: 75}
```

`ctx` describes the pen that is drawing right now. Inside a `@{ }` path block, that is the block's own pen, its cursor: it starts at `(0, 0)`, moves as the block draws, and doesn't report where the block will eventually be drawn. When the block ends, `ctx` is the surrounding pen again:

```
M 10 10
let block = @{
  m 5 0
  log(ctx.position.x);   // 5, the block's cursor
};
log(ctx.position.x);     // 10, the program's pen again
```

The same holds for a function, a lambda, or a callback such as `.map {|v| … }`: inside it, `ctx` is the pen of the place it is called from.

- Inside a path block: the block's cursor.
- Inside `layer(…).apply { }`: that layer's pen.
- Anywhere else: the program's pen.

A [subscription](#subscriptions-where-the-drawing-goes) callback runs after the program finishes, so its `ctx` is the program's final pen.

`let saved = ctx;` is a snapshot: `saved.position` keeps that moment's values. Read `ctx` again for the current ones:

```
M 0 0
let saved = ctx;
L 10 0
log(saved.position.x);   // 0
log(ctx.position.x);     // 10
```

### ctx.start

Subpath start position (set by `M`/`m`, used by `Z`).

| Property | Description |
|----------|-------------|
| `ctx.start.x` | X coordinate |
| `ctx.start.y` | Y coordinate |

### ctx.commands

Array of all executed commands with their positions:

```js
// Each entry contains:
{
  command: "L",        // Command letter
  args: [150, 75],     // Evaluated arguments
  start: {x: 100, y: 50},
  end: {x: 150, y: 75}
}
```

## Using ctx in Paths

Access position values with `calc()`:

```
M 50 50
// Draw relative to current position
L calc(ctx.position.x + 30) ctx.position.y
circle(ctx.position.x, ctx.position.y, 5);
```

## Example: Debug a Loop

```
M 20 100
for (i in 0..4) {
  log("iteration", i, ctx.position);
  L calc(ctx.position.x + 40) 100
}
```

This logs the iteration number and current position at each step, helping you trace how the path is constructed.
