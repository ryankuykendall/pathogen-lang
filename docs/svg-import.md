<!--
SVG Import (project-docs/modules/116-svg-import-design-round.md, 117-svg-import-docs-and-mockups.md).
Committed before the build, as the font docs were, and built 2026-12-04 by note 118's plan (notes
119 to 129). Workspace behaviour (an .svg file in the tree, opening one, uploads, limits):
workspace-files.md "SVG files".
Drafted 2026-12-03 in project-docs/modules/svg-import-drafts/svg-import.md, which stays as the
version the first content review read (reviews/svg-import-docs-review.md, six findings, all taken).
Note 116's answers (2026-12-03): geometry plus each element's paint as a style (1b); toPathBlock()
on groups and the document, scoped queries, el.boundingBox() (2); nothing is said at the import
about what isn't read (3c); a read-only SVG view (4); SVG files travel as data files do (5a).
Note 117's answers (2026-12-03): other tools' attributes are readable and selectable (3a); the
wordings (4); a stroke's width as drawn (5a). Answer 2, "Agreed on el.styles plus
el.computedStyles": the member is `styles`, as a layer's is, and `computedStyles` holds each
property as the file resolves it, as text. Turning a file's gradient into a Pathogen gradient is on
the backlog. The second content review (the Paint section as changed) is in the same review file.
Note 118's answers (2026-12-04): the docs approved; an SVG file is a kind of its own in a workspace.
Note 119's answers (2026-12-04, "all six as recommended"), from what 27 real files write: a length
with a fixed size (pt, pc, mm, cm, in) is converted, where it was an error; the same for a root's
size when the file has no viewBox; an entity that is plain text is read (Illustrator declares
them); <switch> draws its first child with no condition; <marker> isn't drawn. Note 120: animation
elements are dropped as the file is read; a plain <rect> is three lines and the close; the line on
`inkscape\:label` is about a web page. The third content review (these changes) is in the same file.
-->

# SVG Import

> **Prerequisites:** This page assumes you know how imports work ([Modules](#modules-importing)), what a [PathBlock](#path-blocks-path-blocks) is, and where a program finds its [project folder](#projects-the-project-folder).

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
- **`toPathBlock()` turns a shape into a [PathBlock](#path-blocks-path-blocks),** placed where the file has it. From there it's any PathBlock: draw it, move it, offset it, cut it ([Shapes](#svg-import-shapes)).
- **Only shapes and their paint are read.** Text, images, gradients, filters, masks, clip paths and markers (arrowheads) aren't. Nothing in the file is copied into your SVG as markup ([What isn't read](#svg-import-what-isnt-read)).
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
| `plate.viewBox` | the file's `viewBox`, or one made from its `width` and `height`: `{ x, y, width, height }`; `null` when it has neither |
| `plate.width`, `plate.height` | the file's size as written, such as `"210mm"`; `null` when it has none |

A file with no `viewBox` takes one from its `width` and `height`, starting at 0, 0. A size with a unit is converted as a length inside the file is ([Shapes](#svg-import-shapes)): a file `210mm` wide with no `viewBox` has one 793.7 wide, and `plate.width` still reads `"210mm"`. A file with neither a `viewBox` nor a `width` and `height` with a fixed size has no box of its own: `plate.viewBox` is `null`. Use `plate.boundingBox()`, the box around its shapes.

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

An attribute's name can hold a colon, as Inkscape writes its own: `[inkscape:label="Cuts"]`. In a web page, a browser needs `inkscape\:label` there; Pathogen takes it either way.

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
| `el.getAttribute(name)` | the attribute as written, a string, or `null`. Other tools' attributes, such as `inkscape:label` and `data-name`, are kept, and so is a reference inside the file, such as `href="#fade"`. Event attributes and links out of the file read as `null` |
| `el.toPathBlock()` | its shape, or for a group, every shape inside it ([Shapes](#svg-import-shapes)) |
| `el.boundingBox()` | the box around its shape. A hidden shape has one too, so a `display="none"` circle left in the file as a guide can mark a point for your program |
| `el.styles` | its paint as a style, the kind a layer's `styles` holds, ready to give a layer ([Paint](#svg-import-paint)) |
| `el.computedStyles` | the same properties as the file works them out, each as text, with nothing converted ([What the file says](#svg-import-what-the-file-says)) |
| `el.querySelector(selector)`, `el.querySelectorAll(selector)` | elements inside it |

```pathogen
import plate from "./art/plate.svg";

let cuts = plate.querySelector("#cuts");
log(cuts.querySelectorAll("circle").length);   // 2
log(cuts.boundingBox());                        // {x: 10, y: 10, width: 190, height: 100}
```

## Shapes

`toPathBlock()` reads these elements:

| Element | Becomes |
|---|---|
| `<path>` | its path data: arcs stay arcs, curves stay curves. The short forms `S` and `T` become `C` and `Q`, the same curves written in full |
| `<rect>` | three lines and a close (`z`), which is its fourth side; with `rx` or `ry`, four lines and four arcs, closed |
| `<circle>`, `<ellipse>` | two arcs, closed |
| `<line>` | one line |
| `<polyline>`, `<polygon>` | its points joined by lines; a polygon is closed |
| `<g>`, and the document | every shape inside, in the file's order, as one PathBlock |
| `<use>` | the shape it points to, moved as the `<use>` says. One that points to a `<symbol>` with its own `viewBox` is an error |
| `<switch>` | A set of alternatives, of which a browser draws one: one per language, say. Pathogen draws the first child with no condition on it (no `systemLanguage`, `requiredExtensions` or `requiredFeatures`), which is the one a browser falls back on. A browser may pick another child, for its own language. With no such child, nothing is drawn |

**A shape lands where the file has it.** Every `transform` on the shape and on the groups around it is applied: `translate`, `rotate`, `scale`, `skewX`, `skewY` and `matrix`. The numbers are the file's own, those of its `viewBox`: a file `210mm` wide with `viewBox="0 0 210 120"` gives shapes from 0 to 210. The file's `width` and `height` don't move or scale its shapes: they say how large the file shows.

**A length inside the file can have a unit, when the unit has a fixed size.** Most are plain numbers, or `px`, which is the same. A length in `pt`, `pc`, `mm`, `cm` or `in` is converted as a browser converts it:

| Written | Read as |
|---|---|
| `1in` | 96 |
| `1cm` | 37.795 (96 ÷ 2.54) |
| `1mm` | 3.7795 (96 ÷ 25.4) |
| `1pt` | 1.3333 (96 ÷ 72) |
| `1pc` | 16 |

- **A unit is CSS's size, not the file's.** In `plate.svg`, whose numbers are millimetres, `r="4mm"` reads as 15.1, not 4. A browser draws it that way too.
- **A length with no fixed size is an error** that names the element and the attribute: `50%` (of the box around it), `2em` or `1ex` (of the font's size). A group's or the document's `toPathBlock()` stops on it too, so no shape goes missing without a word.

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

An element has its paint in two forms:

| | `el.styles` | `el.computedStyles` |
|---|---|---|
| What it is | a [style](#layers-style-blocks), ready to give a layer | an object to read: each property as text |
| It gives the paint | as the file draws it | as the file writes it |
| A fill that's a gradient | `fill: none` | `fill: "url(#fade)"` |
| A `stroke-width` of 1 in a group scaled by 2 | `stroke-width: 2` | `"stroke-width": "1"` |

The examples below read this file, `art/logo.svg`:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs>
    <linearGradient id="fade" x2="1">
      <stop offset="0" style="stop-color:#1A6B5C"/>
      <stop offset="1" style="stop-color:#7FD1B9"/>
    </linearGradient>
  </defs>
  <g transform="scale(2)">
    <circle id="mark" cx="30" cy="30" r="12" fill="#1A6B5C"/>
    <circle id="ring" cx="30" cy="30" r="24" fill="url(#fade)" stroke="#0B3B33" stroke-width="1"/>
  </g>
</svg>
```

**Both gather the paint from everywhere the file keeps it:**

- on the element, as an attribute (`fill="#1A6B5C"`) or in its `style="…"`;
- in the file's `<style>` rules, where their selectors are ones [`querySelector` reads](#svg-import-finding-elements). A rule with any other selector is skipped;
- on a group around it, for the properties SVG hands down: `fill`, `stroke`, the `stroke-` properties and `fill-rule`.

When two disagree, the file's own order holds, as in a browser: `style="…"` over a `<style>` rule over an attribute, and the element over its group.

### As a style

Give `el.styles` to a layer, and the shape is drawn as the file shows it:

```pathogen
import logo from "./art/logo.svg";

define ViewBox(0, 0, 120, 120);

let mark = logo.querySelector("#mark");
define PathLayer('mark') mark.styles;

layer('mark').apply {
  mark.toPathBlock().drawTo(0, 0);
}
```

- **It holds** `fill`, `stroke`, `stroke-width`, `stroke-linecap`, `stroke-linejoin`, `stroke-miterlimit`, `stroke-dasharray`, `stroke-dashoffset`, `fill-rule`, `fill-opacity`, `stroke-opacity` and `opacity`.
- **`fill`, `stroke` and `stroke-width` are always there,** with SVG's own defaults when the file sets none: black, `none` and 1. Any other property the file doesn't set is left out.
- **A stroke follows the shape.** Inside a group scaled by 2, a `stroke-width` of 1 reads as 2, as the file draws it, and a dash pattern's lengths double with it. A group scaled unevenly, by 2 across and 1 down, has no one width. It reads as the square root of the two multiplied, about 1.41: one even width, where the file's stroke is wider one way than the other.
- **`vector-effect: non-scaling-stroke`** keeps the width as written, as it does in the file.
- **A group's `opacity` is multiplied in.** A shape with `opacity` 0.5 inside a group with `opacity` 0.5 reads as 0.25. Where the group's shapes overlap, they then show through each other, which they don't in the file.
- **A gradient or a pattern reads as `none`,** since gradients aren't read. `#ring` above is filled only by a gradient, so it draws its stroke and no fill until you give it one: `ring.styles << #{ fill: teal; }`.
- **`currentColor`** reads as the colour the file gives it: its `color` property, or black.
- **A width or a dash length with a unit is converted,** as a shape's lengths are ([Shapes](#svg-import-shapes)): `stroke-width: 2px` reads as 2, and Inkscape's `stroke-width: 0.75pt` as 1, which is CSS's size for it. With a length that has no fixed size (`2em`, `10%`), reading `el.styles` is an error that names the element. `el.computedStyles` gives each as written: `"0.75pt"`, `"2em"`.
- **Each value is checked as it's read,** as a style you write is ([Security](#security-whats-allowed-in-style-blocks)). One the checks refuse, such as `fill: var(--brand)`, is an error that names the element.
- **A `<use>` has its own paint.** `use.styles` is what the `<use>` itself sets or is handed down, which is what the shape it points to is drawn in wherever that shape sets none of its own.
- **To change one property,** merge yours over it: `mark.styles << #{ stroke-width: 3; }` ([Merge Operator](#layers-merge-operator)).

**A group's `toPathBlock()` is one PathBlock, drawn in one style.** For a drawing in several colours, give each shape a layer of its own:

```pathogen
import logo from "./art/logo.svg";

define ViewBox(0, 0, 120, 120);

for ([shape, i] in logo.querySelectorAll("circle")) {
  let part = PathLayer(`part-${i}`);
  part << shape.styles;
  part.apply {
    shape.toPathBlock().drawTo(0, 0);
  }
}
```

### What the file says

`el.computedStyles` is an [object](#objects-objects) with the same properties, each a string as the file works it out. Read it to see what `el.styles` couldn't carry, or to take a value as the file wrote it:

```pathogen
import logo from "./art/logo.svg";

let ring = logo.querySelector("#ring");
let paint = ring.computedStyles;

log(paint.fill);              // "url(#fade)": a gradient, which ring.styles reads as none
log(paint['stroke-width']);   // "1": as written, though its group is scaled by 2

// The same style, with the stroke as wide as the file wrote it.
let asWritten = ring.styles << #{ stroke-width: ${paint['stroke-width']}; };
```

- **It keeps the file's text.** A browser's `getComputedStyle()` turns `#1A6B5C` into `rgb(26, 107, 92)` and lengths into pixels. `computedStyles` converts nothing: a colour is as written (`"#1A6B5C"`, `"currentColor"`), a width keeps its unit (`"2px"`, `"0.5mm"`), and a gradient is its reference (`"url(#fade)"`).
- **`fill`, `stroke` and `stroke-width` are always there,** as in `el.styles`: `"black"`, `"none"` and `"1"` when the file sets none. Any other property the file doesn't set reads as `null`.
- **Read a property by its name in quotes:** `paint['stroke-width']`. It's an object, so `paint.strokeWidth` is `null`, though a style has that form.
- **Nothing is checked here.** A value from `computedStyles` is checked when you put it into a style.
- **`opacity` is the element's own,** without the groups around it.
- **On a gradient's `<stop>`,** it also holds `stop-color` and `stop-opacity`.

**To see a gradient the file uses,** find it by the id in the reference, and read its attributes and stops:

```pathogen
import logo from "./art/logo.svg";

let fade = logo.querySelector("#fade");
log(fade.tagName);                // "linearGradient"
log(fade.getAttribute("x2"));     // "1"

for (stop in fade.querySelectorAll("stop")) {
  log(stop.getAttribute("offset"), stop.computedStyles['stop-color']);
}
```

With those you can write the gradient yourself as a [Pathogen gradient](#gradients-gradients), and give it to the layer as its fill. Two things to expect in real files: an offset can be written `"50%"`, and Inkscape often keeps the stops on a second gradient that the first names in `xlink:href` or `href`, so look there when a gradient has no stops of its own.

## What isn't read

| In the file | What you get |
|---|---|
| `<text>` | It's found by a selector, but has no outline: `toPathBlock()` on it is an error. In the tool that made the file, convert the text to paths |
| `<image>` | Found, with no outline: the same error |
| A gradient or a pattern | Not turned into paint: a fill or stroke that uses one reads as `none` in `el.styles`, and the shape keeps its outline. The element itself is found by a selector, with its attributes and stops ([What the file says](#svg-import-what-the-file-says)) |
| A filter | Not applied. A shape that uses one keeps its outline, and the `<filter>` element is found by a selector |
| A mask or a clip path | Not applied: a clipped shape comes out whole |
| A marker: an arrowhead, or a dot on each corner of a line | Not drawn: a line with markers comes out as the line alone. The `<marker>` element is found by a selector |
| Shapes inside `<defs>`, `<clipPath>`, `<mask>`, `<pattern>`, `<marker>` or `<symbol>`; hidden ones (`display: none`, a hidden layer); and the children of a `<switch>` that it doesn't draw | Found by a selector, and each has its `toPathBlock()`. A group's or the document's `toPathBlock()` leaves them out, since the file doesn't draw them |
| `<script>`, `<foreignObject>`, event attributes, links out of the file | Dropped as the file is read: no selector finds them |
| Other tools' own elements, such as `<sodipodi:namedview>` | Dropped. Their attributes on SVG's elements, such as `inkscape:label`, are kept |
| Animation (such as `<animate>`, `<set>`, `<animateTransform>` and `<animateMotion>`) | Dropped as the file is read: no selector finds its elements. A shape is where its own attributes put it, as if there were no animation |
| A length with no fixed size (`width="50%"`, `r="2em"`) | An error at `toPathBlock()`, naming the element and the attribute. A length with a fixed size is read ([Shapes](#svg-import-shapes)) |
| An `<svg>` inside the `<svg>` | Its shapes aren't read |
| A `transform` written in CSS (`style="transform: …"`), and `transform-origin` | Not read, and nothing says so: a shape is placed by the `transform` attributes on it and on its groups. Drawing tools write the attribute. A file styled by hand for the web may use the CSS form, and its shapes then sit somewhere else |

A group's or the document's `toPathBlock()` skips what has no outline, without a message.

**Nothing from the file is copied into your SVG.** A PathBlock is numbers. `el.styles` is checked as it's read, and text from `getAttribute` or `el.computedStyles` is checked when you put it into a style, as a value you type is.

## In the editor

In VS Code and the playground:

- **Completion inside `querySelector("…")`** lists the file's ids and classes.
- **Hover on the name** says what the file holds: `art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline`.
- **A selector that matches nothing is underlined** when it names an id or a class the file doesn't have: `art/plate.svg has no element with the id outlne. Did you mean outline?` An underlined selector doesn't stop the program: `querySelector` gives `null` for it, and `querySelectorAll` gives no elements. Hover the underline to read the warning; in the playground it's also a **warn** row in the console. The playground checks the program in the preview, and the modules it imports, each time that program compiles without an error; a file it doesn't import isn't checked.
- **Completion inside the import's quotes** lists the project's SVG files.

## In each tool

- **CLI and VS Code:** an SVG file is read from the project folder. It's UTF-8 text, and can be up to 50 MB, as a data file can ([Data files](#cli-data-files)). In VS Code, when an SVG file changes (typed in its tab, or saved again from the drawing tool), the preview redraws if the program shown imports it, and the open files that import it are checked again, as for a data file.
- **Playground:** a workspace holds SVG files, 5 MB each ([SVG files](#workspace-files-svg-files)). A program that isn't in a saved workspace can't import one.

## Errors

A mistake in the SVG file names the file and the place, then the import that reads it.

| Situation | Message |
|---|---|
| A file that isn't well formed | `art/plate.svg line 14, col 9: </g> closes a <path> that's still open.`, then `imported from main.pathogen line 2` |
| A file that isn't SVG | `art/plate.svg isn't an SVG file: its first element is <html>, not <svg>.` |
| An entity that isn't plain text. An entity is a name the file's DOCTYPE gives to some text (`<!ENTITY big "…">`) and then writes as `&big;`. One whose text holds `<`, `&` or `%`, or comes from another file, is refused | `art/plate.svg line 3: the entity "big" in this file's DOCTYPE isn't plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.` |
| Entities that come to more text than the file itself, and more than 64,000 characters | `art/plate.svg line 9, col 4: this file's entities come to more text than the file itself, which Pathogen doesn't read. Save the file again as plain SVG.` |
| A selector Pathogen doesn't read | `querySelector(".hole:first-child"): :first-child isn't supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.` |
| `toPathBlock()` on `null` | `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?` |
| `toPathBlock()` on text or an image | `<text id="title"> has no outline. In the tool that made art/plate.svg, convert the text to paths.` |
| Path data with a mistake | `art/plate.svg line 9: the path data of <path id="outline"> stops making sense at character 41 ("L 10"): L needs 2 numbers.` |
| A length with no fixed size | `<rect id="outline"> at art/plate.svg line 4 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.` |
| `el.styles` on such a length | `<circle id="ring"> at art/logo.svg line 10 has stroke-width: 2em. A style reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in. el.computedStyles has it as written.` |
| `el.styles` on a value a style can't hold | `<circle id="ring"> at art/logo.svg line 10 has fill: var(--brand), which a style can't hold. el.computedStyles has it as written.` |
| A file that isn't UTF-8 | `import file "./art/plate.svg" isn't UTF-8 text, so it can't be read. Save it as UTF-8.` |
| A `<use>` that points nowhere | `<use> at art/plate.svg line 12 points to #gear, which the file doesn't have.` |
| A `<use>` that points at itself, or at something that points back | `<use> at art/plate.svg line 12 points to #gear, which leads back to this <use>.` |
| A `<use>` of a `<symbol>` with its own `viewBox` | `<use> at art/plate.svg line 12 points to the symbol #gear, which has its own viewBox. Pathogen doesn't read that yet: in the tool that made the file, expand the symbol.` |
| Elements nested more than 100 deep | `art/plate.svg line 240: elements are nested more than 100 deep, which Pathogen doesn't read.` |
| Hints on an SVG file | `An SVG file takes no hints. Remove with { … } from this import.` |
| Braces or `* as` on an SVG file | `"./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";` |
| Changing what's imported | `Cannot change plate — it comes from art/plate.svg, and imported values are fixed.` |
| A file over the limit (CLI, VS Code) | `import file "./art/map.svg" is 82 MB, more than the 50 MB an SVG file can be. To read it anyway, pass --max-data-size=100 (in VS Code, the pathogen.maxDataSize setting).` |
| No such file, a folder, a different letter case, a path outside the project folder | as for a module: see [Modules](#modules-errors) |
