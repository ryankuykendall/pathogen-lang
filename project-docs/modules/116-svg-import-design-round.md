# SVG import: design round

2026-12-03. Note 101's order puts SVG import after font files, which shipped on 2026-12-02 (note 115). You said: "Let's start the design round for SVG import".

A program imports an `.svg` file made in another tool (Inkscape, Illustrator, Figma) and takes shapes out of it as PathBlocks. This note lists what's decided, proposes the rules the docs will state, records what the code does today, and asks only what's still open. Docs drafts and mockups come after your answers, as note 102 led to note 103.

## Before and after

| | Today | With SVG import |
|---|---|---|
| A shape drawn in Inkscape | Copy one path's `d` text and paste its commands into the program. A rect, a circle, a group's transform or a second path is retyped by hand | `import plate from "./art/plate.svg";` then `plate.querySelector("#outline").toPathBlock()` |
| `import plate from "./art/plate.svg";` | An error: `import path "./art/plate.svg" isn't a file Pathogen can import. Imports read .pathogen modules, JSON files (…) and CSV files (.csv, .tsv).` | The name holds the SVG document |
| An `.svg` file dropped on a workspace | Left out: `plate.svg: a workspace holds .pathogen files, data files (…) and font files (…).` | Held, as a data file is |
| The file changes in the other tool | Paste again | The program draws the new shape on its next compile |

**In a program,** in terms of what exists today:

```
import plate from "./art/plate.svg";
define ViewBox(0, 0, 400, 300);

// One shape, where the file has it.
let outline = plate.querySelector("#outline").toPathBlock();
outline.drawTo(0, 0);

// The same shape moved, then used like any PathBlock.
let moved = outline.translateCenterPointTo(200, 150);
moved.offset(4).drawTo(0, 0);

// Every cut line.
for (cut in plate.querySelectorAll("path.cut")) {
  cut.toPathBlock().drawTo(0, 0);
}
```

- `toPathBlock()` already names this on a ProjectedPath, and glyphs come as PathBlocks the same way.
- **A shape keeps its place in the file.** Its PathBlock starts with a move from (0, 0) to where the shape is, as a glyph's does, so `drawTo(0, 0)` draws it where the file has it. `translateStartPointTo` and `translateCenterPointTo` move it.
- Everything after that is today's PathBlock: `offset`, `union`, `cut`, `fillet`, `scale`, `boundingBox`.

## Already decided (not asked again)

| What | Decision | From |
|---|---|---|
| The form | `import plate from "./art/plate.svg";`, a default import by a name, as a data file's | decision log §14.3, decision 2; built for data in 3a |
| The value | An SVG document, with `querySelector(selector)` (an Element or null) and `querySelectorAll(selector)` (an array, in document order) | decisions 13 and 14 (2026-10-22) |
| An Element | `tagName`, `id`, its classes, `getAttribute(name)` for allow-listed attributes, and `toPathBlock()` for path, rect, circle, ellipse, line, polyline and polygon | decision 14 |
| Selectors | Type (`path`), id (`#logo`), class (`.cut`), attribute (`[data-op="score"]`), descendant and child combinators, and `,`. Anything else is a compile error naming the part | §15.3 |
| One reader | Parsing and selector matching are one implementation in `src/`, never the browser's DOM. The CLI and the compile worker have none, and the three surfaces must match the same elements | §15.3 |
| Markup never passes through | Only geometry and attribute text come out of the file. Disallowed elements and attributes are dropped while parsing. DOCTYPE and entities are refused. There's a size cap | §14.3, §15.3 |
| Fixed once loaded | The document, as all imported data | decision log §15.1 |
| No `type` hint | A file is read by its extension | 3b (`type isn't a hint. A file is read by its extension.`) |
| No raster images | An `<image>` in the file is never read | note 101 |
| Globs (`"./icons/*.svg"`) | Later, with the other globs | note 37, phase 5 |

**What note 37 found wrong with that v1:** transforms, units, paint, text and `<use>` were all left for later. "Exports from Inkscape, Illustrator or Figma rely on transforms and groups, so that v1 would misplace most real files." The rules below put placement in this phase.

## Proposed rules (my defaults: say if any is wrong)

**Where a shape lands**
- **`toPathBlock()` applies every transform above the shape:** its own `transform` and each group's around it, in every form SVG has (`translate`, `rotate`, `scale`, `skewX`, `skewY`, `matrix`). So a shape lands where the other tool shows it.
- **Coordinates are the file's own user units:** the numbers of its `viewBox`. A file `width="210mm" viewBox="0 0 210 297"` gives shapes in 0 to 210. Nothing is scaled to millimetres or pixels.
- **The document says its size:** `plate.viewBox` (`{ x, y, width, height }`), and `plate.width` and `plate.height` as written (`"210mm"`). A file with no `viewBox` takes it from its width and height.
- **Lengths with units inside the file** (`x="1in"`, `stroke-width="2mm"`) are rare in exports. A shape that has one is an error at `toPathBlock()`, naming the attribute. Percentages are too.

**What becomes a PathBlock**
- `path`, `rect` (with its `rx` and `ry`), `circle`, `ellipse`, `line`, `polyline` and `polygon`.
- **A path's data is kept as written,** arcs as arcs and curves as curves. `S` and `T` become `C` and `Q`, as the export passes already read them.
- **`<use>`** gives the shape it points to, with its own `x`, `y` and transform. One that points to a `<symbol>` with its own `viewBox` is an error naming it.
- **A `<path>` whose data has a mistake** is an error naming the element and where in its data: other tools' output isn't checked today, and a silent skip would shift every later number.

**What's read, and what isn't**
- **The reader is ours,** as the JSON and CSV readers are: one message on every surface, with the file's line and column. `logo.svg line 14, col 9: …`.
- **Tolerated and skipped:** the `<?xml?>` line, comments, `<title>`, `<desc>`, `<metadata>`, and other tools' own elements and attributes (`sodipodi:`, `inkscape:`, `data-name`). Real exports are full of them.
- **Refused:** a DOCTYPE with entities, and a file that isn't well formed. Not an SVG at all (no `<svg>` root): `plate.svg isn't an SVG file: its first element is <html>.`
- **Never queryable:** `script`, `foreignObject`, event attributes, and links out of the file.
- **Nothing from the file reaches your SVG as markup.** A PathBlock is numbers. An attribute read with `getAttribute` is a string, and a string used in a style goes through the style checker like any other.
- **No hints.** `with { … }` on an SVG import is an error, as on a JSON file.

**Limits**
- In a workspace, an `.svg` file is a data file: 5 MB each, within the 50 MB and 20 files.
- In the CLI and VS Code, the data limit: 50 MB, raised with `--max-data-size`.
- Nesting deeper than 100 elements is refused, so a hostile file can't exhaust the reader.

**In the editors** (all three, from the engine)
- **Completion inside `querySelector("…")`** lists the file's ids and classes.
- **Hover on the name:** `art/plate.svg · viewBox 0 0 210 297 · 14 shapes · ids: outline, holes, logo`.
- **A selector that matches nothing** is underlined in `querySelector("#outlne")`, with the nearest id: `art/plate.svg has no element with the id outlne. Did you mean outline?`
- **Completion of the path** inside `import … from "…"` lists `.svg` files, as it lists data files.

**In a workspace**
- Uploads, a project's `.zip`, Download workspace, copies, snapshots and the review screen carry an `.svg` file as text, as they carry a data file.
- Opening one: question 4. Public pages: question 5.

**Not in this phase** (each to the backlog with its reason):
- globs;
- drawing a file's text (`<text>` has no outline without its font);
- gradients, patterns, filters, masks and clip paths as Pathogen values;
- `SVGDocumentFragment`, which stays as it is: it takes markup written in the program, and this takes a file's geometry.

## Found in the code (facts for the build plan)

**The import path is ready for a third kind of data**
- `DataFormat` is `'json' | 'csv' | 'tsv'` (`src/data/data-extensions.ts:9`), and every table keyed by it needs an entry (`VALUE_PER_CHAR`, `load-modules.ts:391`).
- A data import's value is typed `DataValue` (JSON's shapes), but the evaluator binds any `Value` (`types.ts:1335`). An SVG document is a new value type with members, so it goes in `pathogen-api.ts` as a `@type`, with generated completion and hover.
- **The playground reads data in the worker,** from the file's text (`graphFromMessage`, `load-modules.ts:1121`). The SVG reader must run there too, which the no-DOM rule already requires.
- `KINDS_HELD` and the "can't import" message list the kinds by hand-built phrases (`src/workspace/files.ts:40`, `module-messages.ts:336`). `dataExtensionGroups()` labels everything that isn't JSON "CSV" (`data-extensions.ts:32`).
- **Hand-kept lists that miss a new extension silently:**
  - VS Code's `DATA_EXTENSIONS` and file watcher glob (`packages/vscode-pathogen/src/data-files.ts:7, 40`);
  - the playground's "New data file…" types (`new-data-file-dialog.ts:16`).

**Reading SVG**
- **No XML reader exists,** and no dependency has one. `src/evaluator/svg-sanitize.ts` scans tags for `SVGDocumentFragment` but builds no tree, and it refuses what every export has: the `<svg>` root, the `<?xml?>` line, comments, `style=""`, `<title>`, and `inkscape:` elements. It isn't a base for this; the new reader is.
- **A reader for untrusted path data exists:** `parsePathDataExpanded` (`path-data.ts:395`), used by the export passes. It expands repeated commands and turns `S`/`T` into `C`/`Q`.
  - Its tokenizer skips junk silently and doesn't check how many numbers a command has. Its own comment says to "revisit before exposing this tokenizer to raw user-pasted d strings" (117–123). This phase is that.
- **Glyphs are the precedent** for outside geometry becoming a PathBlock that keeps its place: `glyphToPathBlockCommands` then `fromCommandsKeepingFrame` (`font-provider.ts:210`, `index.ts:1900`).

**Transforms: the largest missing piece**
- A PathBlock has `mirror`, `rotate` and `scale(sx, sy)`. There is no translate by an amount, no skew and no matrix.
- `scaleArcParams` handles an arc under a plain x/y scale only (`path-transforms.ts:1203`). **Nothing transforms an arc by a general matrix.** An ellipse under any matrix is still an ellipse, so the new radii and rotation can be computed exactly; arcs stay arcs. This is new geometry code with its own tests.
- `computeBoundingBox` has no `S`/`T` case, which the reader above avoids.

**Shapes**
- The stdlib's `rect`, `circle` and `line` return path text, not commands. There's no `ellipse`, no polygon from a list of points, and `roundRect` uses curves with one radius where SVG uses arcs with `rx` and `ry`. The importer builds its own commands for the seven shapes.

**A trap for the docs:** `boundingBox()` counts a PathBlock's first move, so an imported shape's box reaches back to (0, 0), as a glyph's does. Question 2 proposes `boundingBox()` on the Element.

**Paint (for question 1)**
- One PathLayer is one `<path>` with one style. No value carries several styled paths.
- A style is already a value (`let s = #{ fill: red; };`), and a layer takes one.
- **Where exports keep paint,** from what I know of the tools, not measured; the build would collect real files from each:
  - Inkscape: `style="fill:#f00;stroke:none"` on each element;
  - Figma: attributes (`fill="#f00"`);
  - Illustrator, by default: a `<style>` block with classes (`.cls-1{fill:#f00}`).

## Questions for you

1. **What comes out besides geometry.** A PathBlock has no colour.
   - **(a) Geometry only.** `getAttribute("fill")` reads an attribute as written. It misses Inkscape's and Illustrator's paint, which isn't in attributes.
   - **(b) Geometry, and each element's paint as a style:** `el.style` is a style value holding the element's fill, stroke, stroke-width, opacity and the like, wherever the file keeps them (attributes, `style=""`, the file's `<style>` classes, a group above). A layer takes it: `define PathLayer('logo') plate.querySelector("#logo").style;`. Each value passes the style checker. A gradient or pattern fill reads as `none`, with a note.
   - **(c) Also place a whole file as artwork,** colours and all, in one call. That needs a value that holds many styled shapes, which Pathogen doesn't have.

   *Recommended: (b).* It serves both uses people have for another tool's file: cutting and plotting need the shapes, and reusing a logo needs its colours. (c) goes on the backlog with the "drawing as a value" entry already there.
2. **Three additions to decision 14's Element.** Each was left out or deferred in October.
   - **`toPathBlock()` on a group and on the document:** every shape inside, as one PathBlock. `plate.toPathBlock()` is the whole file's geometry in one line.
   - **Queries inside an element:** `group.querySelectorAll("path")`. The reader has the tree, so it costs little.
   - **`boundingBox()` on an Element:** the shape's own box in the file's coordinates, without the reach back to (0, 0).

   *Recommended: all three.*
3. **What the file has that Pathogen doesn't read.** Text, images, gradients, filters, masks and clip paths. A clipped shape comes out whole.
   - **(a) A warning** at the import for each kind found. `--strict` then fails on most real files.
   - **(b) A log line** at the import, as a CSV's notes are: `art/plate.svg: 2 text elements and 1 clip path aren't read. A clipped shape comes out whole.` Never a warning.
   - **(c) Nothing** until the program touches one: `toPathBlock()` on a `<text>` is an error either way (`<text id="title"> has no outline. In the tool that made the file, convert the text to paths.`).

   *Recommended: (b).* October's rule was "never silently", and a log line keeps that without failing strict builds.
4. **Opening an `.svg` file in the playground.**
   - **(a) Its text,** editable, coloured as XML, like a data file.
   - **(b) A picture of it,** read-only, with a list of its ids and classes to copy.
   - **(c) Both:** the picture and the list above the text.

   *Recommended: (c).* The first thing a person needs from an imported file is what's in it and what its ids are. The picture is drawn as an image, which can't run anything in the file. Mockups of (a) and (c).
5. **An `.svg` file on a public page.** Fonts stay with their owner, because many font licences forbid handing the file on.
   - **(a) It travels like a data file:** View source shows its text, and Open as new workspace copies it.
   - **(b) It stays with its owner,** as a font does.

   *Recommended: (a).* The page's drawing already shows the shapes, and a copy that can't draw is the worse outcome. The owner chooses what to make public.

## Answered 2026-12-03

1. **(b),** with (c) on the backlog: "I like all three of these, but let's do b, and add c to the backlog." Each element's paint is a style value, `el.style`.
2. **All three:** "Agreed". `toPathBlock()` on a group and on the document, queries inside an element, and `boundingBox()` on an Element.
3. **(c):** "I think c". Nothing is said at the import about text, gradients, clip paths and the rest. A program hears of one only when it touches it: `toPathBlock()` on a `<text>` is an error. Not the recommended (b).
   - **What follows from (c), for the docs draft:** a clipped or masked shape comes out whole, without a message, and the docs say so. What `el.style` gives for a gradient or pattern fill is decided in the draft.
4. **(c), read-only:** "Yes, please mock up as described in C. I think we would only ever want the SVG markup to be read only." The picture and the ids above the file's text, and the text can't be edited.
   - **What follows:** an `.svg` file is added to a workspace (an upload, a project), never made or changed in it. "New data file…" doesn't offer one. It's the second kind of file that's read-only in the editor, after a font.
5. **(a):** "Agreed with this." An `.svg` file travels like a data file on a public page.

## After your answers

1. **Docs drafts,** then a content review and your approval:
   - a new docs page, `docs/svg-import.md` (registered in `DOC_FILES`): the import, queries, `toPathBlock()`, where shapes land, what isn't read, the errors;
   - docs/data-import.md, modules.md and workspace-files.md: `.svg` among the files an import reads and a workspace holds;
   - docs/security.md: what's read from an SVG file, and that none of it passes through as markup.
2. **Mockups,** with a page in the BBWP gallery:
   - an `.svg` file in the tree and the tabs;
   - opening one (question 4);
   - completion inside `querySelector("…")`, the hover, the no-match underline;
   - an upload's message for a file that isn't an SVG.
3. **A build plan,** with these gates:
   - **real files:** exports from Inkscape, Illustrator and Figma, each drawn by Pathogen and compared with the tool's own picture;
   - **the matrix transform of arcs,** tested against sampled points;
   - **the collision check** for the new built-in names, if any (an Element type isn't a name a program declares, but checked all the same);
   - **parse time** for a 5 MB file in the worker;
   - three-surface parity, as step 7 was for fonts.
