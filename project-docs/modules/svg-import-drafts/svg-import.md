<!--
  SVG Import (project-docs/modules/116-svg-import-design-round.md). A DRAFT:
  it moves to docs/svg-import.md, registered in DOC_FILES, once approved.
  Nothing here is built. Workspace behaviour (an .svg file in the tree, opening
  one, uploads, limits): docs/workspace-files.md "SVG files" (drafted in note 117).
-->

# SVG Import

> **Prerequisites:** This page assumes you know how imports work ([Modules](#modules-importing)), what a [PathBlock](#path-blocks-pathblocks) is, and where a program finds its [project folder](#projects-the-project-folder).

A shape is often drawn somewhere else first: an outline traced in Inkscape, a logo from Illustrator, an icon from Figma. Keep the SVG file as that tool saved it, and import it by a name. The name holds the file, and you take shapes out of it as PathBlocks:

In `art/plate.svg`, saved from a drawing tool:

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="20" cy="20" r="4"/>
    <circle class="hole" cx="170" cy="20" r="4"/>
  </g>
</svg>
```

```pathogen
// main.pathogen
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

let outline = plate.querySelector("#outline").toPathBlock();
outline.drawTo(0, 0);

for (hole in plate.querySelectorAll(".hole")) {
  hole.toPathBlock().drawTo(0, 0);
}
```

Compiling `main.pathogen` draws the rounded plate and its two holes where the drawing tool shows them: 10 in from the corner, because the group they're in is moved by 10. When the file is saved again from the tool, the program draws the new shapes.

**Know these before you start:**

- **An SVG file is imported by a name,** without braces: `import plate from "./art/plate.svg";`. It takes no hints.
- **You find elements as a web page does:** `querySelector` gives the first element a selector matches, and `querySelectorAll` gives them all ([Finding elements](#svg-import-finding-elements)).
- **`toPathBlock()` turns a shape into a [PathBlock](#path-blocks-pathblocks),** placed where the file has it. From there it's any PathBlock: draw it, move it, offset it, cut it ([Shapes](#svg-import-shapes)).
- **Only shapes and their paint are read.** Text, images, gradients, filters, masks and clip paths aren't. Nothing in the file is copied into your SVG as markup ([What isn't read](#svg-import-what-isnt-read)).
- **What you import is fixed,** as [imported data](#data-import-what-you-import-is-fixed) is.
- **The rules of every import hold:** imports come first; the path is written in full and follows [Writing paths](#projects-writing-paths); it can't leave the project folder; and the name can't be a [built-in name](#syntax-built-in-names) or one your file already declares.
- **SVG imports work wherever imports do:** in the CLI and VS Code, and in a saved playground workspace, which holds SVG files beside its programs ([SVG files](#workspace-files-svg-files)).

## The document

The name holds the SVG document:

| Member | Gives |
|---|---|
| `plate.querySelector(selector)` | the first element the selector matches, or `null` |
| `plate.querySelectorAll(selector)` | every element it matches, in the file's order |
| `plate.toPathBlock()` | every shape in the file, as one PathBlock |
| `plate.boundingBox()` | the box around every shape: `{ x, y, width, height }` |
| `plate.viewBox` | the file's `viewBox`: `{ x, y, width, height }` |
| `plate.width`, `plate.height` | the file's size as written, such as `"210mm"`; `null` when it has none |

A file with no `viewBox` takes one from its `width` and `height`, starting at 0, 0.

To draw in the file's own coordinates, give your program the same box:

```pathogen
import plate from "./art/plate.svg";

define ViewBox(plate.viewBox.x, plate.viewBox.y, plate.viewBox.width, plate.viewBox.height);

plate.toPathBlock().drawTo(0, 0);
```

## Finding elements

A selector is written as in CSS:

| Selector | Matches |
|---|---|
| `path` | every `<path>`; any element's name works: `rect`, `circle`, `g` |
| `#outline` | the element with `id="outline"` |
| `.hole` | elements with the class `hole` |
| `[data-name="Cuts"]` | elements with that attribute and value; `[data-name]` matches any value |
| `g path` | paths anywhere inside a group |
| `g > path` | paths directly inside a group |
| `rect.hole`, `g#cuts .hole` | parts joined: a name, an id, classes and attributes together |
| `.hole, .slot` | either |

Anything else CSS allows (`:hover`, `:nth-child(2)`, `+`, `~`) is an error that names the part.

An attribute's name can hold a colon, as Inkscape writes its own: `[inkscape:label="Cuts"]`. A browser needs `inkscape\:label` there; Pathogen takes it as written.

**Where each tool keeps its names:**

| Tool | A named object | A layer |
|---|---|---|
| Inkscape | `#outline`: the id in Object Properties | `g[inkscape:label="Cuts"]` |
| Illustrator | `#outline`, and `[data-name="Outline"]` for a name with spaces or capitals | a group with the layer's name as its id |
| Figma | `#outline`, when "Include id attribute" is on in the export | a group with the frame's name as its id |

### An element

| Member | Gives |
|---|---|
| `el.tagName` | its name: `"path"`, `"rect"`, `"g"` |
| `el.id` | its id, or `null` |
| `el.classes` | its classes, as an array of strings |
| `el.getAttribute(name)` | the attribute as written, a string, or `null`. Other tools' attributes, such as `inkscape:label` and `data-name`, are kept. Event attributes and links out of the file read as `null` |
| `el.toPathBlock()` | its shape, or for a group, every shape inside it ([Shapes](#svg-import-shapes)) |
| `el.boundingBox()` | the box around what it draws |
| `el.style` | its paint, as a style, gathered from everywhere the file keeps it ([Paint](#svg-import-paint)). A browser's `el.style` holds only the element's own `style="…"` |
| `el.querySelector(selector)`, `el.querySelectorAll(selector)` | elements inside it |

```pathogen
import plate from "./art/plate.svg";

let cuts = plate.querySelector("#cuts");
log(cuts.querySelectorAll("circle").length);   // 2
log(cuts.boundingBox());                        // { x: 10, y: 10, width: 190, height: 100 }
```

## Shapes

`toPathBlock()` reads these elements:

| Element | Becomes |
|---|---|
| `<path>` | its path data: arcs stay arcs, curves stay curves. The short forms `S` and `T` become `C` and `Q`, the same curves written in full |
| `<rect>` | four lines, closed; with `rx` or `ry`, four lines and four arcs |
| `<circle>`, `<ellipse>` | two arcs, closed |
| `<line>` | one line |
| `<polyline>`, `<polygon>` | its points joined by lines; a polygon is closed |
| `<g>`, and the document | every shape inside, in the file's order, as one PathBlock |
| `<use>` | the shape it points to, moved as the `<use>` says. One that points to a `<symbol>` with its own `viewBox` is an error |

**A shape lands where the file has it.** Every `transform` on the shape and on the groups around it is applied: `translate`, `rotate`, `scale`, `skewX`, `skewY` and `matrix`. The numbers are the file's own, those of its `viewBox`: a file `210mm` wide with `viewBox="0 0 210 120"` gives shapes from 0 to 210. Nothing is converted to millimetres or pixels.

**The PathBlock remembers where the shape sat in the file.** It starts with an invisible move from the file's (0, 0) to the shape's first point, and `drawTo(x, y)` puts the file's (0, 0) at (x, y). So:

| You write | The shape is drawn |
|---|---|
| `shape.drawTo(0, 0)` | where the file has it |
| `shape.drawTo(40, 0)` | 40 to the right of that |
| `shape.translateCenterPointTo(100, 60).drawTo(0, 0)` | centred on (100, 60) |
| `shape.translateStartPointTo(20, 20).drawTo(0, 0)` | with its first point at (20, 20) |

**That first move counts when you measure or turn the PathBlock:** `boundingBox()` and `centerPoint()` reach back to the file's (0, 0), and `scale` and `rotate` turn about it ([What the box measures](#path-blocks-what-the-box-measures)).

- For the shape's own box, ask the element: `el.boundingBox()`.
- To scale or turn a shape about itself, move it to (0, 0) first: `shape.translateCenterPointTo(0, 0).rotate(45deg)`, then place the result.

```pathogen
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

// The outline, and a second line 3 inside it.
let outline = plate.querySelector("#outline").toPathBlock();
outline.drawTo(0, 0);
outline.offset(-3).drawTo(0, 0);
```

A `<rect>` runs clockwise, so a negative offset is inside it. For a `<path>`, which side is inside depends on the direction it was drawn.

## Paint

`el.style` is the element's paint as a [style](#layers-style-blocks), wherever the file keeps it: on the element, in its `style="…"`, in the file's `<style>` classes, or on a group around it. Give it to a layer, and the shape is drawn as the file shows it:

```pathogen
import logo from "./art/logo.svg";

define ViewBox(0, 0, 120, 120);

let mark = logo.querySelector("#mark");
define PathLayer('mark') mark.style;

layer('mark').apply {
  mark.toPathBlock().drawTo(0, 0);
}
```

- **It holds** `fill`, `stroke`, `stroke-width`, the other `stroke-` properties, `fill-rule`, `fill-opacity`, `stroke-opacity` and `opacity`.
- **`fill`, `stroke` and `stroke-width` are always there,** with SVG's own defaults when the file sets none: black, `none` and 1.
- **A stroke's width follows the shape.** Inside a group scaled by 2, a `stroke-width` of 1 reads as 2, as the file draws it.
- **A gradient or a pattern reads as `none`,** since gradients aren't read. A shape filled only by a gradient draws nothing until you give it a fill: `mark.style << #{ fill: teal; }`.
- **`px` is the file's own unit:** `stroke-width: 2px` reads as 2. Another unit is an error when the style is read.
- **Each value is checked** as a style you write is ([Security](#security-whats-allowed-in-style-blocks)).
- **To change one property,** merge yours over it: `mark.style << #{ stroke-width: 3; }` ([Merge Operator](#layers-merge-operator)).

## What isn't read

| In the file | What you get |
|---|---|
| `<text>` | It's found by a selector, but has no outline: `toPathBlock()` on it is an error. In the tool that made the file, convert the text to paths |
| `<image>` | Found, with no outline: the same error |
| A gradient, a pattern, a filter | Not read. A shape that uses one keeps its outline |
| A mask or a clip path | Not applied: a clipped shape comes out whole |
| Shapes inside `<defs>`, `<clipPath>`, `<mask>`, `<pattern>` or `<symbol>`, and hidden ones (`display: none`, a hidden layer) | Found by a selector, and each has its `toPathBlock()`. A group's or the document's `toPathBlock()` leaves them out, since the file doesn't draw them |
| `<script>`, `<foreignObject>`, event attributes, links out of the file | Dropped as the file is read: no selector finds them |
| Animation | Not read. A shape is where the file first draws it |
| A length with a unit inside the file (`x="1in"`, `width="50%"`) | An error at `toPathBlock()`, naming the attribute. `px` is read as a plain number |
| An `<svg>` inside the `<svg>` | Its shapes aren't read |

A group's or the document's `toPathBlock()` skips what has no outline, without a message.

**Nothing from the file is copied into your SVG.** A PathBlock is numbers, and an attribute or a style value read from the file passes the same checks as one you type.

## In the editor

In VS Code and the playground:

- **Completion inside `querySelector("…")`** lists the file's ids and classes.
- **Hover on the name** says what the file holds: `art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline`.
- **A selector that matches nothing is underlined** when it names an id or a class the file doesn't have: `art/plate.svg has no element with the id outlne. Did you mean outline?`
- **Completion inside the import's quotes** lists the project's SVG files.

## In each tool

- **CLI and VS Code:** an SVG file is read from the project folder. It can be up to 50 MB, as a data file can ([Data files](#cli-data-files)).
- **Playground:** a workspace holds SVG files, 5 MB each ([SVG files](#workspace-files-svg-files)). A program that isn't in a saved workspace can't import one.

## Errors

A mistake in the SVG file names the file and the place, then the import that reads it.

| Situation | Message |
|---|---|
| A file that isn't well formed | `art/plate.svg line 14, col 9: </g> closes a <path> that's still open.`, then `imported from main.pathogen line 2` |
| A file that isn't SVG | `art/plate.svg isn't an SVG file: its first element is <html>, not <svg>.` |
| A DOCTYPE that declares entities | `art/plate.svg line 2: this file declares entities in its DOCTYPE, which Pathogen doesn't read. Save it again as plain SVG.` |
| A selector Pathogen doesn't read | `querySelector(".hole:first-child"): :first-child isn't supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.` |
| `toPathBlock()` on `null` | `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?` |
| `toPathBlock()` on text or an image | `<text id="title"> has no outline. In the tool that made art/plate.svg, convert the text to paths.` |
| Path data with a mistake | `art/plate.svg line 9: the path data of <path id="outline"> stops making sense at character 41 ("L 10"): L needs 2 numbers.` |
| A length with a unit | `<rect id="outline"> has x="1in". Pathogen reads plain numbers here, in the file's own units.` |
| A `<use>` that points nowhere, or at itself | `<use> at art/plate.svg line 12 points to #gear, which the file doesn't have.` |
| A `<use>` of a `<symbol>` with its own `viewBox` | `<use> at art/plate.svg line 12 points to the symbol #gear, which has its own viewBox. Pathogen doesn't read that yet: in the tool that made the file, expand the symbol.` |
| Elements nested more than 100 deep | `art/plate.svg line 240: elements are nested more than 100 deep, which Pathogen doesn't read.` |
| Hints on an SVG file | `An SVG file takes no hints. Remove with { … } from this import.` |
| Braces or `* as` on an SVG file | `"./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";` |
| Changing what's imported | `Cannot change plate — it comes from art/plate.svg, and imported values are fixed.` |
| A file over the limit (CLI, VS Code) | `import file "./art/map.svg" is 82 MB, more than the 50 MB a data file can be. To read it anyway, pass --max-data-size=100 (in VS Code, the pathogen.maxDataSize setting).` |
| No such file, a folder, a different letter case, a path outside the project folder | as for a module: see [Modules](#modules-errors) |
