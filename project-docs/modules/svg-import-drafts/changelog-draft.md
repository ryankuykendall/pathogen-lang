## [Unreleased] - 2026-12-05 (SVG import)

A program or a module imports an SVG file made in another tool (Inkscape, Illustrator, Figma) by a name: `import plate from "./art/plate.svg";`. The name holds the file. `plate.querySelector("#outline")` finds an element with a CSS selector, its `toPathBlock()` gives its shape as a PathBlock placed where the file has it, and its `styles` give its paint as a style for a layer. Only shapes and their paint are read: text, images, gradients, filters, masks, clip paths and markers aren't, and nothing in the file is copied into the SVG as markup. It works in the CLI, in VS Code and in a saved playground workspace, which now holds SVG files, 5 MB each, and opens one in a read-only view. The playground's editor now underlines a name an imported file doesn't have, as VS Code does: an SVG file's id or class, and a data file's key or column, which the docs had promised and the playground hadn't done. One project with 15 real files from the three tools and a 2.2 MB file drew the same 615 paths in the built CLI, the built VS Code extension's preview and the playground, each shape in the same paint, and three mistakes read the same in each (step 8's check, below). The playground and the API are live on pathogen.studio. The CLI, VS Code and library parts aren't released yet: until they are, they reach only people who build from this repository, and the published docs describe SVG imports that an installed CLI or extension doesn't have. **New built-in names: none.**

### Added

#### Core

- **An SVG file is imported by a name** (docs/svg-import.md), without braces and without hints: `import plate from "./art/plate.svg";`. The rules of every import hold: imports come first, the path is written in full, and it can't leave the project folder.
  - **The file:** `querySelector(selector)`, `querySelectorAll(selector)`, `toPathBlock()`, `boundingBox()`, `viewBox`, `width` and `height`.
  - **An element:** `tagName`, `id`, `classes`, `getAttribute(name)`, `toPathBlock()`, `boundingBox()`, `styles`, `computedStyles`, and `querySelector` and `querySelectorAll` for the elements inside it.
  - **A list of elements is an ordinary array:** `for`, `filter`, `map` and spread work on it.
  - **What you import is fixed,** as imported data is. A module can import an SVG file and export the file, an element, a style or a list.
  - **`log(plate)` prints `SVG file art/plate.svg`,** and an element prints as its opening tag: `<rect id="outline">`, or `<circle>` with no id.
- **Selectors are written as in CSS** (docs/svg-import.md "Finding elements"): a name (`path`), `#id`, `.class`, `[attribute]` and `[attribute="value"]`, a space, `>`, parts joined (`rect.hole`) and commas.
  - **Other tools' attributes are selectable,** written as the file writes them: `g[inkscape:label="Cuts"]`, `[data-name="Outline"]`.
  - **CSS's backslash is read as CSS reads it:** `#Frame\ 1` finds the id `Frame 1`, which is how Figma names a frame.
  - **Anything else CSS allows is an error that names the part:**

    ```text
    querySelector(".hole:first-child"): :first-child isn't supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.
    ```

  - **Results come in the file's order.** A query inside an element never matches that element.
- **`toPathBlock()` turns a shape into a PathBlock, placed where the file has it** (docs/svg-import.md "Shapes").
  - **What it reads:** `<path>`, `<rect>` (with `rx` and `ry`), `<circle>`, `<ellipse>`, `<line>`, `<polyline>` and `<polygon>`. On a `<g>` or on the file, it gives every shape inside as one PathBlock.
  - **Every `transform` on the shape and on the groups around it is applied:** `translate`, `rotate`, `scale`, `skewX`, `skewY` and `matrix`. An arc under a matrix stays an arc: its new radii and turn come from the matrix, and no arc is turned into curves.
  - **The numbers are the file's own.** A circle of radius 4 inside a moved group is written `a 4 4 …`.
  - **The PathBlock remembers where the shape sat.** It starts with an invisible move from the file's (0, 0), as a glyph's does, so `shape.drawTo(0, 0)` draws the shape where the file has it. `translateStartPointTo` and `translateCenterPointTo` move it. For the shape's own box, ask the element: `el.boundingBox()`.
  - **`<use>`** gives the shape it points to, moved as the `<use>` says.
  - **`<switch>`** draws its first child with no condition on it, the one a browser falls back on.
  - **A group's `toPathBlock()` leaves out what the file doesn't draw:** shapes inside `<defs>`, `<clipPath>`, `<mask>`, `<pattern>`, `<marker>` or `<symbol>`, and hidden ones. Asked by name, each still gives its shape.
- **A length with a fixed size is converted as a browser converts it:** `pt`, `pc`, `mm`, `cm` and `in`, beside plain numbers and `px`. Inkscape writes `stroke-width:0.75pt` on ordinary shapes.
  - **A unit is CSS's size, not the file's:** in a file whose numbers are millimetres, `r="4mm"` reads as 15.1, not 4.
  - **A file with no `viewBox` takes one from its `width` and `height`,** units converted. With neither, `plate.viewBox` is `null`.
  - **A length with no fixed size (`50%`, `2em`) is an error** that names the element and the attribute. A group's `toPathBlock()` stops on it too, so no shape goes missing without a word.
- **An element has its paint in two forms** (docs/svg-import.md "Paint"). Both gather it from the element's attributes, its `style="…"`, the file's `<style>` rules and the groups around it, in CSS's order.
  - **`el.styles` is a style, as the file draws it,** ready to give a layer: `define PathLayer('mark') mark.styles;`.
    - `fill`, `stroke` and `stroke-width` are always there, with SVG's defaults when the file sets none.
    - A `stroke-width` of 1 inside a group scaled by 2 reads as 2, and a dash pattern's lengths double with it.
    - A group's `opacity` is multiplied in.
    - `currentColor` reads as the colour the file gives it.
    - A fill or stroke that's a gradient or a pattern reads as `none`.
    - Each value is checked as it's read, as a style you write is.
  - **`el.computedStyles` is an object of the same properties, each as text, as the file writes it:** `"url(#fade)"` for a gradient, `"1"` for that stroke, `"0.75pt"` with its unit. Nothing is converted and nothing is checked until you put a value into a style.
  - **A gradient the file uses can be read by hand:** `querySelector("#fade")` finds it, with its attributes and its stops. On a `<stop>`, `computedStyles` also holds `stop-color` and `stop-opacity`.
- **What isn't read** (docs/svg-import.md "What isn't read"): text and images (found by a selector, but `toPathBlock()` on one is an error), gradients and patterns as paint, filters, masks and clip paths (a clipped shape comes out whole), markers such as arrowheads, animation, an `<svg>` inside the `<svg>`, and a `transform` written in CSS (`style="transform: …"`) or a `transform-origin`, which drawing tools don't write. Nothing is said about any of them: only `toPathBlock()` on a text or an image is an error.
- **Nothing from the file is copied into your SVG** (docs/security.md "An imported SVG file is read, never passed through").
  - **Pathogen's own reader reads the file,** not a browser's. It has no DOM and no dependency, so the CLI, VS Code and the playground's worker read a file the same way and say the same words about it.
  - **Dropped as the file is read,** so no selector finds them: `<script>`, `<foreignObject>`, animation elements, other tools' own elements (`<sodipodi:namedview>`), event attributes, and links out of the file. A reference inside the file, such as `href="#fade"`, is kept.
  - **An entity is read only when it's plain text.** Illustrator declares such entities for its namespace addresses. What a file's entities come to is limited to the file's length, or to 64,000 characters for a shorter file. A file past that is refused.
  - **Limits a hostile file meets:** elements nested more than 100 deep, a chain of more than 100 `<use>` elements, `<use>` elements that ask for more than a million shapes, `<style>` rules that take more than 5 million tries to match, and a selector over 4,096 characters are each refused with a message.
- **A mistake in the file names the file and the place, then the import that read it** (docs/svg-import.md "Errors"):

  ```text
  art/plate.svg line 14, col 9: </g> closes a <path> that's still open.
    imported from main.pathogen line 2
  art/plate.svg isn't an SVG file: its first element is <html>, not <svg>.
  art/plate.svg line 3: the entity "big" in this file's DOCTYPE isn't plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.
  art/plate.svg line 240: elements are nested more than 100 deep, which Pathogen doesn't read.
  ```

- **A mistake in one shape is an error when that shape is read:**

  ```text
  <text id="title"> has no outline. In the tool that made art/plate.svg, convert the text to paths.
  art/plate.svg line 9: the path data of <path id="outline"> stops making sense at character 41 ("L 10"): L needs 2 numbers.
  <rect id="outline"> at art/plate.svg line 4 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.
  <circle id="ring"> at art/logo.svg line 10 has stroke-width: 2em. A style reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in. el.computedStyles has it as written.
  <circle id="ring"> at art/logo.svg line 10 has fill: var(--brand), which a style can't hold. el.computedStyles has it as written.
  <use> at art/plate.svg line 12 points to #gear, which the file doesn't have.
  <use> at art/plate.svg line 12 points to #gear, which leads back to this <use>.
  <use> at art/plate.svg line 12 points to the symbol #gear, which has its own viewBox. Pathogen doesn't read that yet: in the tool that made the file, expand the symbol.
  ```

  - **Path data from a file goes through a strict reader.** It takes SVG's grammar as written (packed numbers, one-character arc flags) and stops at the first thing outside it. It read all 1,014 paths in 27 real files and refused none.
- **A selector that matched nothing says so when its `null` is used,** for the call itself and for a variable that holds the miss:

  ```text
  querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?
  ```

- **Mistakes at the import:**

  ```text
  An SVG file takes no hints. Remove with { … } from this import.
  "./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";
  Cannot change plate — it comes from art/plate.svg, and imported values are fixed.
  ```

- **For library callers:**
  - `importFormatOf` (what an import reads by a name: a data file's format, or `svg`); `suggestedImportName`;
  - `svgFileProblem` (why a workspace leaves an SVG file out, in the import's words); `answerSvgDetails`, `SVG_VIEW_NAMES` and `svgNamedNote` (an SVG file's details, for a view of it); `workspaceFileIsCarriedAsData`;
  - the types `SvgDetailsRequest`, `SvgDetailsResponse`, `SvgDetailsAnswer`, `SvgFileDetails`, `SvgFileSummary` and `SvgNamedElement`;
  - `resolveModules`' `svgSummaryOf` option, for a thread that leaves SVG files to its worker, and `DataFile.svg`, the summary handed in;
  - `pathogen-lang/node`: the project's `.svg` files are listed with its data files.

#### CLI

- **The CLI compiles a project that imports SVG files** (docs/svg-import.md "In each tool"). An SVG file is read from the project folder, as UTF-8 text.
- **The 50 MB limit on a data file covers an SVG file,** and `--max-data-size` raises it (docs/cli.md "Data files"). The message says "an SVG file":

  ```text
  import file "./art/map.svg" is 82 MB, more than the 50 MB an SVG file can be. To read it anyway, pass --max-data-size=100 (in VS Code, the pathogen.maxDataSize setting).
  ```

#### Language services (VS Code and the playground)

- **Hover on the import's name** says what the file holds, under `plate — imported SVG file`:

  ```text
  art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline
  ```

  - "Shapes" counts every `path`, `rect`, `circle`, `ellipse`, `line`, `polyline` and `polygon` in the file, shapes in `<defs>` included.
  - It lists the first 12 ids, then counts the rest, and leaves out a part the file doesn't have.
- **After a dot, the file's and an element's members.** `plate.` offers the file's seven members and `el.` an element's ten, where `el` is a query's result, a loop variable over `querySelectorAll(…)`, an item of a list or a block's parameter.
- **Completion inside `querySelector("…")`** lists the file's ids, then its classes, in the file's order, each with what it is: `#cuts`, `group · 5 shapes`; `.hole`, `4 circles`.
  - It offers ids after `#`, classes after `.`, and both when nothing is typed. The list opens on `#` or `.`, not on the opening quote.
  - An id that can't follow `#` is offered as an attribute: Figma's `id="Frame 1"` is `[id='Frame 1']`.
  - In the playground, the first 40 ids and the first 40 classes keep the file's order, and the rest follow by name.
- **Completion inside an import's quotes** lists the project's SVG files with its data files, each marked `SVG file`.
- **A selector that names an id or a class the file doesn't have is underlined,** as a warning, with the nearest name:

  ```text
  art/plate.svg has no element with the id outlne. Did you mean outline?
  ```

  - Only a plain string is checked. A selector built with `${…}`, passed in a variable, or holding a backslash (`#Frame\ 1`) is left alone.
  - The program still compiles: the query gives `null`.
  - In the playground the underline is new, for this and for a data file's keys and columns: "The editor's warnings", under Playground.
- **The editors work from a summary of each file,** made once: its ids, classes, `viewBox` and shape count.
- **The library exports `getImportedFileWarnings(document, graph)`:** the warnings `getDiagnostics` gives about what a file reads from the files it imports, on their own, with nothing run. The playground's worker calls it after a compile that works. A log entry may carry a `column`, and `groupWarnLogEntries` keeps two entries on a line apart when it does.

#### VS Code

- **Editing or saving an SVG file redraws the preview** when the program shown reads it, and rechecks the open files that import it, as for a data file. An unsaved edit in the SVG file's tab counts. A change on disk, made in the drawing tool, does too.
- **An `.svg` file no program imports changes nothing** when it's saved or typed in.
- **The program list's row for a file that isn't SVG names no line number:** `Error in art/plate.svg`, as the playground's row says it.

#### Playground

- **SVG files in a workspace** (docs/workspace-files.md "SVG files"), with the curve icon in the tree and the tabs. An SVG file's tab keeps its extension.
  - **Ways in:** Upload files…, Upload folder…, a drop on the tree, or a project folder or `.zip` made into a workspace. That page lists each SVG file after the data files.
  - **An SVG file is checked as it comes in,** in a worker, with the reader the import uses. One that doesn't read is left out, and the message is the import's own, after the file's name:

    ```text
    notes.svg isn't an SVG file: its first element is <html>, not <svg>.
    map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.
    ```

    A mistake inside one shape, such as bad path data, doesn't keep a file out. The import says so when that shape is read.
  - **It can't be made or edited in a workspace.** New data file… doesn't offer one. To change it, change it in the tool that made it and upload it again: Replace, in the upload's prompt, keeps its imports working and redraws every program that imports it.
  - **It's never a program and never the main:** `An SVG file can't be the main.` Rename keeps `.svg`, and Format Document doesn't run on it.
  - **Renaming or moving one updates the imports that name it,** as for a data file.
- **A program or a module in a workspace imports an SVG file,** and it draws as in the CLI. The compile reads the file in its worker. The page never runs the reader on an SVG file.
- **Opening an SVG file shows the SVG view,** read-only, where the editor would be:
  - its kind and size: `SVG file · 678 B · can’t be edited here`;
  - a picture of the file, drawn as an image, which runs no script and loads nothing from outside the file;
  - its size as written, its `viewBox`, and its shapes by kind;
  - **Import it**, the import line, with a copy button;
  - **Find its elements**, each id and class as a selector to copy, with what it is: `Each is a selector for plate.querySelector("…"). Click one to copy it.` It lists at most 200, then says how many more there are;
  - **The file**, its first 1,000 lines of text, each cut at 2,000 characters, then a count of the rest.

  The details come from a worker. When the worker can't answer, the view says so above the file's text, with a button: `Couldn’t read the shapes in plate.svg (…).` and **Try again**.
- **A file over 1 MB shows a Show the picture button** in the picture's place, and draws the picture when it's clicked. Under the button: `At this size, the page can freeze for a moment while the picture is drawn.` A browser draws an SVG image on the page's own thread. Without the button, opening a 5.1 MB file of 76,000 shapes freezes the page for about 175 ms, past note 118's gate of 100 ms. Coming back to the file's tab shows the button again.
- **In the editor:** hover on the import's name, completion inside `querySelector("…")` and inside an import's quotes, and the members after a dot, as above. The page gets the file's summary from its worker.
- **The editor's warnings: a name an imported file doesn't have is underlined,** as VS Code underlines it, in VS Code's words. Until now the playground drew nothing: the program compiles, because reading the name gives `null`, and nothing said why a shape was missing.
  - **Which names:** an id or a class an SVG file doesn't have; a key no item of a data file has; a CSV column the file doesn't have, or one its `columns` leave out.

    ```text
    art/plate.svg has no element with the id outlne. Did you mean outline?
    data/gears.json has no key radus. Did you mean radius?
    ```

  - **Where:** the underline is over the name itself (`#outlne`, `radus`). Hover it to read the warning, in the editor's hover box. The same words are a **warn** row in the console, before the program's own rows, with the line, and the file when it's in a module.
  - **Which files:** the program in the preview and every module it imports, each time that program compiles. A module's underline shows when the module is the file open.
  - **When the `null` is then used,** the compile stops at its error, as before, and the warning isn't shown beside it.
  - **Made in the compile's worker,** with the files it has just read. The page still reads neither a data file nor an SVG file.
  - **They're the editors' warnings, not the compiler's.** The CLI doesn't print them, a compile's `warnings` doesn't list them, and `--strict` doesn't turn them into errors.
  - **Copy Debug Info lists them** under Warnings, marked `[editor]`, each at its line and column.
- **Every warning underline says its words on hover,** a compile's own too (a number that isn't finite, a fillet that doesn't fit). Before, the underline had no words at the place: they were only in the console. One box for a place: many warnings alike are the first, with their count, `(×2600 similar)`, as the console counts them. Where the name has a hover of its own, the warning is above it. After an edit, an underline says nothing until the next compile places it again.
- **Errors go to the error panel.** A mistake in an SVG file sits under the file's name, with an `imported from` line for each import that read it. A selector that matched nothing, once its `null` is used, is an error at its line.
- **Everything that carries a workspace carries its SVG files,** as text, as it carries data files:
  - Download workspace, whose `.zip` holds each file byte for byte, CRLF line ends too, and compiles in the CLI;
  - Copy Workspace, a snapshot, and Start new workspace from it;
  - the review screen;
  - a public page's View source and Open as new workspace. An SVG file isn't withheld as a font file is.

  Copy Debug Info lists an SVG file the imports reach with its size and its first 20 lines.

#### API

- **Workspaces hold SVG files** (`.svg`): 5 MB each, within the workspace's 50 MB and 20 files. `.svgz` isn't held.
  - **A kind of its own, `svg`,** beside `pathogen`, `data` and `font`. It's stored and carried as text, as a data file is.
  - **Never an entry point:** `"entryPoints" lists "art/plate.svg", which isn't a .pathogen file.`
- **The API stores the text it's sent and doesn't read it as SVG.** The check runs in the playground, with the reader. A file that isn't SVG, saved by another client, fails at its import with the usual message.
- **An SVG file's text is served as `text/plain` with `nosniff`,** from every route, never as `image/svg+xml`, which a browser would run scripts in.
- **A load sends 2 MB of data files and SVG files in all,** in path order. The rest follow, each fetched by its hash.
- **A text stored on its own** (`PUT /workspace/:id/file`) is capped at 5 MB.
- **A visitor gets an SVG file's text** on a public page's source, as a data file's.

#### Documentation

- **docs/svg-import.md** is new: the import, the document's and an element's members, selectors and where each tool keeps its names, shapes and where they land, lengths with units, paint in two forms, what isn't read, the editors, each tool, and the errors.
- **docs/workspace-files.md** gains "SVG files": adding one, the check as it comes in, the SVG view, Replace, completion, renames, what travels and the 5 MB limit. Its tree, Uploading files, Renaming, Errors, Copy Debug Info, Snapshots, A workspace from a project and Limits sections gain lines for SVG files.
- **docs/security.md, data-import.md, modules.md, cli.md and path-blocks.md:**
  - security.md: "An imported SVG file is read, never passed through";
  - data-import.md and modules.md: an `.svg` file is imported by a name but isn't data, and the message for a file Pathogen can't import lists SVG files;
  - cli.md, "Data files": the 50 MB limit covers an SVG file;
  - path-blocks.md, "Where the path came from": a row for a shape from an imported SVG file.
- **The editor's warnings:**
  - svg-import.md and data-import.md, "In the editor": an underlined name doesn't stop the program; where the warning's words show; which files the playground checks, and when;
  - debug.md, "Warnings": a warning underline in the playground shows its words on hover, and a paragraph on the editors' own warnings about imported files, which the CLI, the structured result and strict mode leave out.

#### Development

- **Real files:** 15 SVG files in `tests/fixtures/svg-import/`, byte for byte from Wikimedia Commons, each CC0: four made with Inkscape, six with Illustrator, five with Figma. `SOURCES.md` there has each file's page. Note 119 records what 27 downloaded files write: where each tool keeps paint, which transforms it uses, and which lengths have units.
- **New tests:**
  - the reader: `svg-file-geometry`, `svg-file-xml`, `svg-file-selectors` and `svg-file-document`;
  - the language and the CLI: `svg-import-runtime` and `svg-import-cli`;
  - the editors: `svg-import-editors` and `svg-file-details`;
  - the API: `api/workspace-svg-files`;
  - the playground: `playground-svg-files`, `playground-svg-file-view` and `svg-file-upload-check`;
  - VS Code: `svg-import-vscode` and `language-server-typecheck`;
  - security: `security/svg-import-nothing-passes`, with `tests/fixtures/svg-hostile/everything.svg`;
  - the editor's warnings: `compile-request-import-warnings`, `playground-warning-marks` and `language-services/declaration-finder`;
  - and additions to 19 existing test files.
- **A second reader checks the first.** jsdom reads the same text, the same things are dropped from its tree by rules written out again in the test, and the two trees are compared: the readable fixtures agree, and so does every one of 2,250 damaged copies that both readers accept. On each real file, about 30 selectors find the same elements as jsdom's `querySelectorAll`, except where jsdom differs from Chrome: its order, and `g > path` asked on a group. There the reader does what Chrome does, checked in Chrome.
- **Checks,** each in `project-docs/modules/verify/svg-import/` with its results:
  - **`browser-check-arcs.ts`:** 12 shapes under 13 matrices, 156 cases. Chrome draws each with its own `transform` and from our transformed commands, and the two agree within Chrome's own error on arcs;
  - **`real-files-in-a-browser.ts`:** Chrome draws each of the 15 files, and what Pathogen read from it in the paint `el.styles` gives. Five match exactly. Every difference in the rest is text, a gradient, an arrowhead, a drop shadow or a clip path, which the docs say aren't read;
  - **`cli-real-files.ts`:** five real files through the CLI to PNGs, looked at;
  - **`api-round-trip.ts`:** three SVG files through a load, a save by hash, a copy and a load of the copy on the dev stack. Each came back with the hash it was sent with, the 2.3 MB one deferred and read as `text/plain`, and one over 5 MB refused;
  - **`verify-step6.ts` (28/28):** the real page in Chrome against the dev stack: the tree, the main drawing from the import, the view's every line, the picture, read-only, completion, hover, the misspelled id's error, an upload with two files left out, and Replace redrawing. Screens in both themes sit beside the mockups on a gallery page;
  - **`verify-step7-vscode.ts` (19/19):** what the `.vsix` ships: the extension's code, the real preview page under its content security policy, and the bundled language server over stdio;
  - **`verify-step8-surfaces.ts` (32/32):**
    - the surfaces: one project with the 15 real files and a 2.2 MB file through the built CLI, the built extension's preview host, webview page and language server (not a running VS Code), and the dev playground, then Download workspace and the CLI;
    - 615 paths compared in order within 1e-9, each layer by its name, and each shape's paint attribute by attribute;
    - the CLI's two log lines in the playground's console, at their lines;
    - three mistakes in the same words on every surface: a selector that matches nothing, then used; a file that isn't SVG; a mistake at a place in the file;
    - the one difference found isn't SVG import's: the unstyled default layer's stroke is each surface's own setting, written `#000` by the CLI and `#000000` by the playground.
  - **`verify/editor-warnings/verify-editor-warnings.ts` (35/35):** the editor's warnings in the real page, in both themes, with nothing put into the page: the underline over `#outlne`, its words in the hover box and the box inside the editor, the console's first row, Copy Debug Info, the drawing unharmed; the name fixed; the `null` used; a data file's key; a module's; a compile's own warning above the name's hover. Screens sit beside the mockup on a gallery page. Step 6's 28 checks were run again after the boxes' placement changed, and `verify-narrow-editor.ts` (6/6) shows that the hover box, the completion list and signature help are still shown in an editor 388 px wide and at a phone's 390 px.
  - **`verify/editor-warnings/measure-cost.ts`:** what the editor's warnings add to a compile, in the worker's own code under Node: 7 ms on an ordinary program of 200 lines; 252 ms for 200 queries on a 5 MB SVG file of 76,000 shapes, 50 of them misspelled, which is the search's limit; 8 ms for 200 keys of a 5 MB JSON file; 478 ms on a 1 MB program of 20,000 declarations; nothing with no import. In the real page, no long task past the page's own start-up.
- **Gates** (note 118):
  - **arcs under a matrix:** 8 arcs under 13 matrices. Each of the 104 agrees with points sampled from the original to 1e-6;
  - **hostile files:** none hangs the reader or throws anything but the reader's own error. Nesting 10,000 deep is refused at 101 in 0.2 ms. A 5 MB attribute reads in 13 ms. A `<style>` of 100,000 rules reads in 243 ms. `<use>` elements that ask for ten thousand million shapes are refused at a million, in under a second. On 2,250 damaged copies of the real files, nothing but the reader's own error is ever thrown;
  - **nothing passes through:** `tests/security/svg-import-nothing-passes.test.ts` (9 tests). A file with `<script>`, event attributes, a `javascript:` link, `<foreignObject>`, an outside `<image>` and `<use>`, and a `<style>` with `url()`, `@import` and `@font-face` goes through a program that uses every member. The compiled SVG holds paths only, as the text the CLI writes and as the page's elements;
  - **reading a 5 MB file:** an Inkscape drawing repeated to 5 MB reads in 57 ms, and its tree holds 1.2 times the file. The worst a 5 MB file can do is 236 ms and 6.5 times. Reading it, placing every shape and working out every shape's paint takes 117 ms for that Inkscape drawing, and 1.1 s for 250,000 of the smallest paths there can be;
  - **in the playground** (`verify-step6-gates.ts`, a 5.1 MB file of 76,000 shapes, three runs):
    - the worker reads it in about 180 ms;
    - typing in a program that imports it: no long task in the recorded runs. Two earlier runs each had one of 53–56 ms, under the gate's 100 ms;
    - opening its SVG view: one task of about 65 ms. It was two, of up to 150 ms, before the Show the picture button and three smaller fixes;
    - while the page loads, the longest task is 99–112 ms, and 100–101 ms in a workspace with a small file. That task is the app's own start-up and ends before the page first has the file;
  - **the editors' engine** (a 4.5 MB file of 60,000 shapes, a program of 2,000 queries): hover 15–30 ms, completion of 60,001 items 21 ms, one pass of underlines 0.25 s;
  - **the API's bundle:** 206,293 bytes. The SVG reader isn't in it.
- **The browser security audit gains SVG import's two cases** (and runs again: Fixed, below):
  - the hostile file as a ninth payload in the preview: 16 requests across the 9 payloads, every one blocked by the browser;
  - the hostile file in the real SVG view on the playground's own page: the picture draws, nothing is requested, nothing runs. A control shows that a request from that page would be heard, and that the page itself doesn't block it: the picture is safe because it's an image.
- **`tests/language-server-typecheck.test.ts`** type-checks the language server against the library's built type declarations, as the `.vsix` build does. Between steps 3 and 7 the `.vsix` didn't build, and no test showed it: tests read the sources, and the server is compiled against the built declarations. The test needs `npm run build`, and is as fresh as the last build.
- **The size limits fail to compile with a file kind left out.** A kind with no limit used to read as "no limit".
- **A test checks that no API answer carries an SVG file with neither its text nor `deferred`.** A load, a copy, a snapshot's files, the review screen and a public page's source all send a file through the same rule, `isCarriedAsData`.
- **Our own XML reader was measured against the `saxes` library** (note 121) before it was kept. Both give the same tree on all 667 real and damaged files that both read. Ours is 2 to 4 times faster and 23 KB smaller, and its messages name the element and where the mistake starts.
- **Tested:**
  - the full suite (11,671 tests);
  - each step's commit on its own;
  - the semantics audit at steps 3 and 4: no program in the repository changed (step 3: 1,520 programs, 1,466 compared and unchanged, 50 skipped, 4 too large to run);
  - `npm run security:browser-audit` against the dev stack;
  - `npm run check-links` on the rebuilt site: 1,898 links on 55 pages, none broken. Its first run found two links on the new page to an anchor that doesn't exist, fixed before the push;
  - `npm run check:completions`: the generated completion data is in step;
  - the built-in name check over the repository's 1,520 programs, for the record: no name is added, and it lists the same old demos and docs examples that declare one on purpose;
  - a code review of each step and of the editor's warnings, five content reviews of the docs, and one of the SVG view's words.
- **Not run:** the hand check of an installed `.vsix` in VS Code, which stays with the release, as for fonts and 3b. The view's **Try again** button after a worker failure wasn't checked in a browser. Its event is tested.
- **Notes:**
  - notes 116 to 131 hold the design round, the docs and mockups v1, the build plan and its gates, what the real files showed, the XML reader and selectors, the `saxes` comparison, shapes and paint, each later step's record, and the editor's warnings (130, the mockup; 131, as built);
  - the reviews are in `reviews/` (`svg-import-docs-review.md`, nine code reviews, `svg-import-*-code-review.md`, and `editor-warnings-code-review.md` and `editor-warnings-docs-review.md`);
  - `backlog.md` gains "Placing a whole SVG file as artwork", "An SVG file's gradient as a Pathogen gradient", "An option for how an SVG shape's stroke width is read", and the centre of an exact half-circle arc, which is off by about 1e-6 today for any program. Its console "mole" item gains the categories of errors and warnings to filter on.

### Changed

#### Core

- **The message for a file Pathogen can't import lists SVG files:** `import path "./notes.md" isn't a file Pathogen can import. Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), CSV files (.csv, .tsv) and SVG files (.svg).` An `.svg` path used to get this message.

#### Language services (VS Code and the playground)

- **A filtered, sliced, sorted or reversed list keeps its items' type,** for every type. A loop over `plate.querySelectorAll("circle").filter {…}` completes its variable's members. Before, any list lost its items' type at `.filter`.
- **`a.b.` offers the members of `b`'s type:** `plate.viewBox.` offers `x`, `y`, `width` and `height`, and `grid.origin.` gains it too. Before, this worked only for `ctx.position` and a few others.
- **A pass of underlines over a long program is faster.** It searched every declaration in the file for each name it read: a 1 MB program of 20,000 declarations, each reading a data file's key, took 1.6 s to check. The declarations are indexed by name once, and it takes 0.45 s. The underlines are the same.

#### VS Code

- **The `pathogen.maxDataSize` setting covers SVG files.** Its description now starts `The largest data file or SVG file an import reads, in megabytes, …`.

#### Playground

- **The upload and import refusal for another kind of file** lists SVG files: `profile.txt: a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .csv and .tsv), SVG files (.svg) and font files (.ttf, .otf, .woff and .woff2).` An `.svg` file used to get this refusal.
- **A visitor's Open as new workspace that can't read a large file yet** says `its larger files couldn’t be read yet. Try again in a minute.` It said "its larger data files".
- **A long text's size and hash are worked out once while the text is the same.** Before, every save measured and hashed the whole text again, about 20 ms for a 5 MB file. This helps a large data file as much. The hash a save sends is unchanged.
- **The editor's boxes keep to the editor's width:** the hover box, the completion list and signature help. One on a name near the editor's right edge used to be drawn over the pane beside it. It's moved left instead. Up and down are as they were.

### Fixed

#### API

- **A snapshot could name a data file as its program.** The check asked only that the program be one of the snapshot's files. Now it must be a `.pathogen` file: `"program" names "art/plate.svg", which isn't a .pathogen file.` The playground never sent one; only another client could.

#### Playground

- **The playground didn't underline a key no item of a data file has,** nor a CSV column, though docs/data-import.md has said it does since data imports went live. Only VS Code did. It does now, with a selector that matches nothing: "The editor's warnings", under Added.
- **The console counted the same warning in two files as one.** Its rows were grouped by line and message, so a warning on line 3 of the program and the same one on line 3 of a module were one row marked ×2. They're grouped by file too. The library's `groupWarnLogEntries` is where it changed.

#### Development

- **The browser security audit didn't run, and couldn't have failed.** `npm run security:browser-audit` checks that the playground's preview blocks outside requests even if the compiler lets something through.
  - **It didn't run:** it opened `/pathogen/`, where the playground was before the site's paths changed, found no preview and stopped at its first payload.
  - **It couldn't have failed:** it counted a leak only when a response came back, from a host that never answers. A request that got out would have failed the same way as one that was blocked.
  - **Now** it opens a scratch workspace, and reads from the browser why each request failed, so "blocked" and "left, and found no such host" are told apart. A control on a blank page must be seen as not blocked, or the audit stops and says it can't judge.
  - **What it found:** nothing leaking. Every request from the old payloads is blocked by the browser.

---

## Notes for the editor (not part of the entry)

**After these notes were written** (2026-12-04): the content review's findings were applied to the entry above (`reviews/svg-import-changelog-review.md`), and five of the contradictions listed under (b) were fixed in the docs and the source (note 129, "What writing the CHANGELOG turned up"): 2, 3, 4, 10 and 14. So the first tagged item below reads differently now: the docs no longer promise the playground's underline, and what's tagged is when to build it. The link check's numbers and the audit's are in note 129.

**On 2026-12-05,** after the owner's answers on notes 129 and 130: both tags are gone. The picture on a click stays; the playground's underlines were built before the push (note 131), so the entry's bullets about them, its lead, its date and its test counts changed, and it went into `CHANGELOG.md`. The changed bullets are listed in note 131 for approval. What follows is as it was written on 2026-12-04.

### Two things tagged `[awaiting approval]` (both answered since)

1. Playground: "A file over 1 MB shows a Show the picture button". If cut, also cut its Gates clause ("before the Show the picture button and three smaller fixes") and the docs sentence in docs/workspace-files.md:162.
2. Language services: "The playground doesn't draw this underline". If the docs sentence changes instead, the sub-bullet becomes one plain line and the tag goes.

The lead's "The playground and the API are live on pathogen.studio." is written for after the push. Nothing in `43af4c4c..HEAD` is pushed (origin/main is 526dcc6c).

### (a) Wordings quoted, and where each was confirmed

Messages with example values (`art/plate.svg`, `line 14, col 9`, `#gear`, `82 MB`) are the docs' examples, filled into templates found at the lines below. 40 confirmed, 0 quoted without a source line. Four wordings from the notes were left out (below the table).

| # | Wording (as quoted) | Confirmed at |
|---|---|---|
| 1 | `</g> closes a <path> that's still open.` | src/svg-file/xml.ts:603 |
| 2 | `  imported from main.pathogen line 2` | src/host/load-modules.ts:1268 |
| 3 | `isn't an SVG file: its first element is <html>, not <svg>.` | src/svg-file/xml.ts:545 |
| 4 | `the entity "big" in this file's DOCTYPE isn't plain text, …` | src/svg-file/xml.ts:369 |
| 5 | `elements are nested more than 100 deep, which Pathogen doesn't read.` | src/svg-file/xml.ts:442 |
| 6 | `querySelector(".hole:first-child"): :first-child isn't supported. Selectors take …` | src/svg-file/selectors.ts:41 and :98; the `querySelector("…"): ` prefix at src/evaluator/svg-values.ts:169 |
| 7 | `<text id="title"> has no outline. In the tool that made art/plate.svg, convert the text to paths.` | src/svg-file/document.ts:239 |
| 8 | `… stops making sense at character 41 ("L 10"): L needs 2 numbers.` | src/svg-file/path-data.ts:27 and :142; the lead-in `art/plate.svg line 9: the path data of <path id="outline">` at src/svg-file/document.ts:417 |
| 9 | `… has width="50%". Pathogen reads a length with a fixed size: …` | src/svg-file/document.ts:392 |
| 10 | `… has stroke-width: 2em. A style reads a length with a fixed size: … el.computedStyles has it as written.` | src/svg-file/paint.ts:115 |
| 11 | `… has fill: var(--brand), which a style can't hold. el.computedStyles has it as written.` | src/evaluator/svg-values.ts:149 |
| 12 | `<use> at … points to #gear, which the file doesn't have.` | src/svg-file/document.ts:344 |
| 13 | `<use> at … points to #gear, which leads back to this <use>.` | src/svg-file/document.ts:351 |
| 14 | `<use> at … points to the symbol #gear, which has its own viewBox. …` | src/svg-file/document.ts:370 |
| 15 | `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?` | src/evaluator/svg-values.ts:253 |
| 16 | `An SVG file takes no hints. Remove with { … } from this import.` | src/module-messages.ts:651 |
| 17 | `"./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";` | src/module-messages.ts:380 |
| 18 | `Cannot change plate — it comes from art/plate.svg, and imported values are fixed.` | src/module-messages.ts:198 |
| 19 | `SVG file art/plate.svg` (what `log(plate)` prints) | src/evaluator/svg-values.ts:50 |
| 20 | `<rect id="outline">`, `<circle>` (what an element prints as) | src/svg-file/paint.ts:92 |
| 21 | `import file "./art/map.svg" is 82 MB, more than the 50 MB an SVG file can be. To read it anyway, pass --max-data-size=100 …` | src/module-messages.ts:395–396; "an SVG file" chosen at src/host/load-modules.ts:668 |
| 22 | `plate — imported SVG file` | src/language-services/hover.ts:305. The source writes it as markdown: `**plate** — *imported SVG file*` |
| 23 | `art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline` | src/language-services/svg-files.ts:129–138 |
| 24 | `group · 5 shapes`, `4 circles` | src/svg-file/summary.ts:129–132 |
| 25 | `SVG file` (an import path's detail) | src/language-services/completion.ts:435 |
| 26 | `art/plate.svg has no element with the id outlne. Did you mean outline?` | src/module-messages.ts:414 |
| 27 | `Error in art/plate.svg` | packages/vscode-pathogen/src/program-drawing.ts:293 |
| 28 | `map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.` | playground/services/uploads.ts:181, with `an SVG file` at :167 |
| 29 | `An SVG file can't be the main.` (straight apostrophe) | playground/services/workspace-edits.ts:1207 |
| 30 | `SVG file · 678 B · can’t be edited here` (curly apostrophe; `678 B` is note 126's example) | playground/components/svg-file-view.ts:447 |
| 31 | `Each is a selector for plate.querySelector("…"). Click one to copy it.` | playground/components/svg-file-view.ts:427 |
| 32 | `Couldn’t read the shapes in plate.svg (…).` and `Try again` | playground/components/svg-file-view.ts:369 |
| 33 | `Show the picture` and `At this size, the page can freeze for a moment while the picture is drawn.` | playground/components/svg-file-view.ts:396–397; the 1 MB line is `PICTURE_AT_ONCE_BYTES = 1_000_000` at :40 |
| 34 | `"entryPoints" lists "art/plate.svg", which isn't a .pathogen file.` | src/workspace/files.ts:262 |
| 35 | `import path "./notes.md" isn't a file Pathogen can import. Imports read … and SVG files (.svg).` | src/module-messages.ts:355, with the SVG group at src/data/data-extensions.ts:66 |
| 36 | `The largest data file or SVG file an import reads, in megabytes, …` | packages/vscode-pathogen/package.json:31 |
| 37 | `… a workspace holds .pathogen files, data files (…), SVG files (.svg) and font files (…).` | src/workspace/files.ts:59 |
| 38 | `its larger files couldn’t be read yet. Try again in a minute.` | playground/utils/deferred-files.ts:98 |
| 39 | `"program" names "art/plate.svg", which isn't a .pathogen file.` | website/api/snapshots.ts:179 |
| 40 | The view's headings **Import it**, **Find its elements** and **The file** | playground/components/svg-file-view.ts:408, :426 and :452 |

**Left out, because the source no longer has them or I didn't confirm them:**

- `id in art/plate.svg`, `class in art/plate.svg` (note 124, a completion item's detail): not in src/. Note 126 replaced them with `group · 5 shapes`.
- `<circle id="ring"> has stroke-width: 0.5mm. A style reads plain numbers here, in the file's own units. …` (note 118, decision 11): replaced by #10 above.
- `plate.svg isn't an SVG file: its first element is <html>.` (note 116): the source adds `, not <svg>`.
- `Couldn’t read plate.svg … Try opening it again.` (the step 6 content review's "before"): replaced by #32.
- The other reader wordings in notes 119, 120 and 122 (eight path-data endings, about thirty XML messages, eleven selector messages, nine "in the code only"): many are in the source (path-data.ts:68–148, xml.ts:296 and :623, document.ts:114–455, paint.ts:214), but I quoted none in the entry, so they aren't counted.
- The API's refusal for an SVG file over 5 MB, and the "Not saved: …" message for one: not looked up, not quoted.

**Behaviour stated from the docs, not from a check I found:** "Renaming or moving one updates the imports that name it" (docs/workspace-files.md:166). Note 126 lists rename and move among the places worked through, but none of verify-step6's 28 checks names it.

### (b) Contradictions

1. **The commit range.** The brief says the commits are f74af0fb … a7966d81 and the build was on 2026-12-04. `git log 43af4c4c..HEAD` holds 15 commits. Three are from 2026-12-03: 7efcb136 (note 116), 5e864194 (notes 116 and 117, mockups, the docs draft) and 77fbe04d (the published docs, `DOC_FILES`, backlog). The entry's Documentation section and its "Notes" bullet cover them. The heading keeps 2026-12-04.
2. **Stale header comments in two published pages.** docs/svg-import.md:3 says "nothing here is built yet". docs/workspace-files.md:93–98 says the "playground can't hold an SVG file yet". Both are HTML comments, and both are false at HEAD.
3. **The underline in the playground.** docs/svg-import.md:344–348 ("In VS Code and the playground … A selector that matches nothing is underlined") against note 126, question 2, and note 128, "Not covered". Tagged in the entry. Note 126 says docs/data-import.md makes the same promise for `has no key`, and that one is live today.
4. **How much text entities can add.** docs/security.md:99 says "a file can't read as much more than twice its size". src/svg-file/xml.ts:257 sets the budget to `Math.max(64_000, len)`, and note 122 (decision 2) says so: a file under 64,000 characters can read as up to 64,000 characters more.
5. **Typing beside a large file.** The brief and commit 42447d0e say "no long task". Note 126's table says "none in the recorded runs; one of 53–56 ms in two earlier runs". The entry gives both.
6. **The page-load gate.** Note 118's gate is "no long task over 100 ms on the page" when a 5 MB file is read. Note 126 measured 99–112 ms while the page loads (100–101 ms with a small file) and puts it down to the app's own start-up. The entry says what was measured.
7. **Note 118 against later notes and the source,** each replaced by a later answer:
   - decision 4, "A DOCTYPE that declares entities is refused", against note 119's answer 3 and xml.ts:369: plain-text entities are read;
   - step 5, "uploads and a project's import check a file with the reader" as part of the API step, against note 125, decision 1: the API doesn't read the file; the playground's worker does;
   - decision 11's wording, against note 122 and paint.ts:115.
8. **Note 117 against note 118 and the docs:** a stroke in a group scaled unevenly reads as "the mean" (1.5) in note 117, and as the square root of the two multiplied (about 1.41) in note 118, decision 3, and docs/svg-import.md:255.
9. **Note 116 against note 119:** "In a workspace, an `.svg` file is a data file" against answer 6, a kind of its own.
10. **A line number in a comment.** src/svg-file/paint.ts:97 gives the `#ring` example as `line 9`. The docs' Errors table and note 123 say `line 10`.
11. **Two hover examples.** Note 124 and the docs: `3 shapes · ids: cuts, outline`. Note 126: `7 shapes · ids: cuts, outline, logo, mark, hub`. They are two files, the docs' plate and the mockup's. The entry uses the docs'.
12. **Two shape counts.** Note 122's table of the 15 files adds up to 566 shapes. Note 128 says 614 shapes, each in its own layer. Step 8's program picks shapes by name with `querySelectorAll` (verify-step8-surfaces.ts:110), which also finds shapes the file doesn't draw, so the two may count different things. I didn't run anything to settle it. The entry gives only 615 paths, the number the check compared.
13. **The collision check.** Note 118, decision 10, says "The collision check runs all the same, for the record." I found no note or commit that records a run.
14. **How many members the file has.** Note 124 says seven, and docs/svg-import.md "The document" names seven (`width` and `height` share a row). The comment at tests/security/svg-import-nothing-passes.test.ts:161 says "The document's six members". The entry says seven.

The full-suite counts agree from step to step: 11,117, 11,256, 11,369, 11,460, 11,515, 11,587, 11,617, then 11,626 with the 9 security tests.

### (c) Commits and changes I couldn't place

- **cc60233f** (note 121, the `saxes` comparison) changes no shipped code. It's one Development bullet.
- **613c5954, src/evaluator/index.ts:** "a program run on a thread that hasn't read an imported file says the file was not loaded, rather than binding nothing". I couldn't tell whether a live program can reach this, so it isn't in Changed.
- **42447d0e:** `playground/utils/cm-json-language.ts` (2 lines) and `playground/utils/format-bytes.ts` (15 lines) weren't opened.
- **`scripts/CLAUDE.md`, `packages/vscode-pathogen/CLAUDE.md`, `src/language-services/CLAUDE.md`:** contributor notes, not listed.
- **Fixed › API, the snapshot's program:** the hole is live today, but only another client could reach it, since the playground never names a data file as a snapshot's program. It could sit under Changed › API.
- **Test counts per file** are left out of "New tests". The notes give them at each step's commit (geometry 167 then 29 more, xml 107, selectors 147, document 119, runtime 76, cli 8, editors 93, the API's 14), and later steps added to several. I didn't run the suite.
- **"Additions to 17 existing test files"** is counted from `git log --stat` over the range: files under `tests/` that the range changed and didn't create.
- **Open with the owner, beyond the two tagged items,** and not settled by this entry:
  - `%` on a shape's length, still an error (note 122's question, repeated in note 123);
  - the wordings listed "for your approval" in notes 119, 120, 122, 123, 124, 126 and 127, which stand as built;
  - a member for "the shapes this file draws", one by one (note 123);
  - a `transform` written as a CSS property and `transform-origin`, which aren't read and aren't named in the docs (note 122, decision 9);
  - the one sentence added to docs/svg-import.md "In each tool" at step 7, which hasn't had a content review of its own (note 127).
- **No record found of** a run over the stored production programs, as the fonts entry had. No program could import an `.svg` file before, and there are no new built-in names.
