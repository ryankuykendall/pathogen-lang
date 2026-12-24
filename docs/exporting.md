# Exporting Your Work

Pathogen Studio exports any workspace from a single **Export** dialog — open it from the overflow menu (`⋮` → **Export**) or press **Ctrl/Cmd+Shift+E**. Three formats are available:

- **SVG** — a vector file for the web, further editing, or re-import into design tools. It carries the legend's fonts but not your artwork's ([SVG export](#exporting-svg-export)). With **Drawing only**, it's a file for a laser cutter or a plotter.
- **PNG** — a raster image at the resolution you choose, with optional transparency.
- **PDF** — a print-ready document with real page sizes, margins, bleed and crop marks, and all text converted to vector outlines.

The dialog's live preview shows your artwork, the optional legend, and the branding line as they will appear in the file. One exception: text from a text layer keeps its font in a PNG or a PDF, but an SVG only names the font ([SVG export](#exporting-svg-export)).

In a workspace of several programs, Export takes the program the preview shows, and the dialog's title names it, such as **Export try-sizes**. To export another program, choose it with the chip beside the preview's zoom controls first ([The preview and the program list](#workspace-files-the-preview-and-the-program-list)). To download the workspace's code rather than a drawing, use **Download workspace** ([Downloading a workspace](#workspace-files-downloading-a-workspace)).

**The file's name.** An exported file is named for the workspace and the program it draws, with `--` between them: the workspace's name as it appears in the page's address, in lowercase with hyphens, then the program's name. In a workspace named "Cartons", at `/workspace/cartons--…`, `main.pathogen` exports as `cartons--main.svg` and `large.pathogen` as `cartons--large.svg`. A program in a folder has the folder's name between the two: `tries/large.pathogen` exports as `cartons--tries--large.svg`. A workspace with one program is named the same way, such as `gear-train--main.svg`. PNG and PDF files are named as SVG files are. The legend's **Name** is the title on its card, and changing it doesn't change the file's name. If your browser asks where to save the file, you can change the name there. When the file is written, a line above the dialog's buttons names it; the dialog stays open, so you can export again with other settings.

The same dialog opens from a saved [snapshot](#snapshots-snapshots) (**Export…** on the workspace's snapshots page). It exports the image you captured without recompiling, so random values don't change. The legend lists the snapshot's code, and the file is named after the snapshot.

## The legend (optional)

A **legend** is a caption card embedded in the export — title, creator, date, description, and the Pathogen source that produced the artwork. It's off by default; flip **Include legend** on to add it.

1. Fill in the legend fields — name, description, export date, and creator. The **Source Code** block is included automatically.
2. Drag the legend card anywhere over the artwork; drag its corner handle to resize. Enable **Snap** in the floating control next to the zoom pill for grid-aligned placement.
3. Choose a format and press **Download**.

**Syntax highlighting** (on by default) colors the legend's source listing with Pathogen's print palette — the same token colors used across pathogen.studio, tuned for the legend's white card. The colors are baked into the file as literal fills, so they survive PDF text outlining and PNG rasterization identically. Turn the checkbox off for a plain monochrome listing.

**Advanced Export Settings** holds **Drawing only**, for an SVG that a machine reads ([Drawing only](#exporting-drawing-only)), the workspace grid and its color, and **Precision** ([Optimizing output](#exporting-optimizing-output)).

## Branding

Every export but one carries a small *Created in pathogen.studio* attribution:

- With the legend **on**, it appears as the legend card's footer.
- With the legend **off**, a quiet single line marks the artwork's bottom-right corner.

The line is shown in the live preview, so its placement is never a surprise.

The one without it is an SVG with **Drawing only** turned on, which is a file for a machine ([Drawing only](#exporting-drawing-only)).

## SVG export

The fonts used by the legend and branding line are embedded directly in the file as data URIs, so they render identically offline, in any browser, with no font substitution. Your artwork's text is different: text from a text layer asks for its font by name, without carrying it, and wherever no font of that name is installed, it shows in another font. That's true of a Google Fonts family and of a [font file in the workspace](#workspace-files-font-files) alike. For text that keeps its font everywhere, export a PNG or a PDF, or draw the text as paths ([Text to Path Conversion](#text-block-text-to-path-conversion)): glyphs from `PathBlock.fromGlyph` and `TextBlock.toPathBlock()` look the same everywhere. Use SVG when you want to keep the export editable, embed it in a web page, or re-import it into design tools.

### Drawing only

The software for a laser cutter, a plotter or a cutting machine takes every shape in a file as something to cut or draw. An SVG export holds two things you didn't draw: a rectangle the size of the page, in the canvas's background color, and the branding line. For a file without them, open **Advanced Export Settings** and turn on **Drawing only**, which is there while SVG is the format. The file then holds your program's layers and nothing else:

- no background rectangle, so the file is transparent where nothing is drawn;
- no branding line and no legend;
- no grid;
- no embedded fonts, which were only for the legend and the branding line.

What the file does hold:

- The `<svg>` element, with its `viewBox`, `width` and `height`.
- The definitions your layers use, such as gradients, markers and masks.
- One element for each layer, in the program's order: a `path` for a path layer, a `text` for each piece of text in a text layer, a `g` for a group layer with its layers inside it. Each carries the layer's name as `data-layer-name`, and a layer you named has it as `id` too, on its first element, so whoever opens the file can find the lines of a layer named `cut` by that name. Without **Drawing only**, an element has `data-layer-name` alone.

A layer you've hidden in the inspector is left out of the file. Text from a text layer is still text that names its font, as in any SVG export, and a machine's software may set it in another font or pass over it: for a machine, draw lettering as paths ([Text to Path Conversion](#text-block-text-to-path-conversion)). The command line writes the same kind of file with [`--output-svg-file`](#cli-output-as-complete-svg-file).

While **Drawing only** is on:

- **Include legend** is hidden, and **Show Grid** is off and can't be turned on.
- The preview shows the drawing without the branding line. It keeps the canvas's background color so that pale lines can still be seen; the file has no background.
- **Precision** works as it does for any export.

The choice applies to SVG alone: a PNG or a PDF carries the branding line whether it's on or off. The dialog keeps it, with the format, the PNG settings and the PDF's page size and margins, while you export the same workspace again, so you don't set it for every cut, and it opens **Advanced Export Settings** when it's on, so you can see why the branding line is gone. That holds for every program in the workspace: turn it off before you export a drawing that should keep its background. The legend and the grid are off, and **Precision** is **Match workspace**, at every export. In another workspace, and after the page is reloaded, the dialog starts from its defaults.

The file's `width` and `height` are plain numbers: your `ViewBox`'s width and height. In an SVG a plain number is a pixel, 96 to an inch, so a drawing 328 units wide that you meant as 328 mm may open about 87 mm wide, a little over a quarter of its size. In the machine's software, set its width to 328 mm, or scale it by 3.78 (96 ÷ 25.4). A PDF with **Match artwork** does carry an exact size ([Page sizing](#exporting-page-sizing)), but it also carries the background and the branding line: use it to check a size on paper, not as the machine's file.

## PNG export

The PNG export rasterizes exactly what the preview shows — artwork, legend, branding, and (if enabled) the grid. The fonts the preview sets your text in, from Google Fonts or from a [font file in the workspace](#workspace-files-font-files), are embedded before the image is drawn, so the PNG's text is set in them too, as the legend's is.

- **Scale** — 1×, 2× (default), or 4× of the artwork's `ViewBox` units, or **Custom width** in pixels; height always follows the artwork's aspect ratio. A live summary line shows the computed pixel dimensions. Sizes are capped at 16,384 px per side.
- **Transparent background** — omits the workspace background color, for compositing the artwork over other designs.

## PDF export (print-ready)

The PDF export is built for handing off to a print shop. It solves the problem that generic SVG-to-PDF converters routinely mangle: **font fidelity**. Before the PDF is generated, every piece of text — in your artwork, the legend, and the branding line — is converted to vector outlines. The PDF contains no font references at all, so there is nothing for a print shop's software to substitute. What you see in the editor is what comes off the press, at any size.

### Page sizing

Three ways to size the page, selected from **Page size**:

- **Match artwork — exact print size.** You enter the printed size of the *artwork itself*; the aspect ratio is locked to your `ViewBox`, so editing width recomputes height and vice versa. The page is the artwork plus your margins — the artwork prints at exactly the size you typed, with no letterboxing. This is the mode to use when you know how large the piece should be on the wall.
- **Presets.** US sizes (18 × 24 in and 24 × 36 in posters, Letter, Tabloid) and ISO A-series (A4 through A0), with a portrait/landscape toggle. The artwork scales to fit the printable area (page minus margins), centered.
- **Custom page.** Enter any page width and height (1–100 inches per side). A chain-link toggle locks the page to your artwork's aspect ratio; unlock it for a free page shape, and the artwork scales to fit, centered.

A single **Units** selector (inches or centimeters) applies to every dimension — sizes and margins — and each input shows its unit beside the value. A live summary line beneath the size controls spells out exactly what will print: the artwork's printed dimensions and the resulting page size.

### Margins, bleed, and crop marks

- **Margins** inset the printable area on all four sides (default 0.5 in). In Match-artwork mode they extend the page outward instead, so the artwork size you entered is preserved.
- **Bleed + crop marks** adds a 0.125 in / 3 mm bleed around the trimmed page and corner crop marks outside it — the setup commercial printers ask for on edge-to-edge posters. The bleed convention follows your Units selection: 0.125 in when working in inches, 3 mm when working in centimeters. With the option on, the summary line adds the size of the file's page, which is larger than the trimmed page by the bleed and the room for the crop marks.

**The bleed's color is the workspace's Background,** the color in the **Canvas** section of the inspector. It fills everything out to the bleed's outer edge before your drawing goes on top: the bleed, the margins, and the canvas wherever your drawing leaves it showing. The area with the crop marks stays unprinted. So a drawing on the canvas's own color has no white slivers after trimming. A drawing that paints its own paper, with a shape that covers the canvas, stops at the canvas's edge. Everything outside that is the Background, which for a new workspace is a pale gray: the margins, if you have any, and the bleed, where a cut slightly off the line leaves a thin gray edge on the print. Before you export a drawing like that, set **Background** to the color of its paper. Whenever the page extends past your drawing, a note under the checkbox names the color that will fill the space.

A fully transparent Background leaves the bleed and the margins as bare paper, and a semi-transparent one is flattened over white — the printed tint matches what you see over a white canvas.

If you're unsure whether your print shop wants bleed, leave the option on for posters and off for framed prints with a border.

### Cover sheet

**Cover sheet — preview + print specs** adds a job-ticket page in front of your artwork. Page 1 is Letter-sized (A4 when your Units are centimeters) and carries a fast raster preview of the finished piece, a specification manifest — trim size in your units, page size including bleed, margins, bleed and crop marks, artwork mode and detail, precision, export date, and creator — and handling notes for the print counter: *print or send page 2 only*, and (for vector artwork) a heads-up that the artwork page may take a while to render in PDF viewers even though it prints correctly.

The cover also solves a practical annoyance with dense vector artwork: Finder, Quick Look, and Preview all render **page 1** for thumbnails and the initial view. With a cover in front, the file previews instantly instead of appearing broken while a heavy artwork page rasterizes. That's why the option defaults **on** when complex artwork is detected (the same heuristic that defaults Raster mode), and off otherwise.

One caveat: some automated print-upload portals require single-page files and validate page counts. If you're uploading to one of those rather than handing the file to a person, turn the cover sheet off.

Like everything else in the PDF export, the cover's text is converted to vector outlines — the whole document stays font-free.

### Vector or raster artwork

The **Artwork** setting chooses how your artwork is written into the PDF:

- **Vector** — exact path geometry, crisp at any print size. The default for most artwork.
- **Raster** — the artwork is embedded as a print-resolution image (300 DPI, sized for your page). Text outlines, the legend, and the branding line stay vector either way.

Very complex artwork — hundreds of thousands of path segments, as dense generative patterns can produce — makes technically valid vector PDFs that Preview, Acrobat, and print-shop software render for minutes or show as blank. The export detects this and defaults such artwork to **Raster**, which previews instantly and prints reliably; you can always switch back to Vector.

### Optimizing output

Two controls trim the exported file without changing how it looks.

**Precision** (under **Advanced Export Settings** — applies to every format). Pathogen emits coordinates at full floating-point precision by default. The workspace's **Precision** setting, in the **Canvas** section of the inspector (open it with the top button at the preview's top right, whose tooltip reads "Toggle inspector"), rounds every coordinate when the program compiles, so the live preview and every export use the rounded values. **Off** keeps full precision. In the CLI it's `--to-fixed=<N>`, from 0 to 20. The export dialog's Precision select goes one step further: it trims decimals for *this export only*, without touching your workspace setting or preview. It defaults to **Match workspace**, only ever removes precision (never adds it back), and rewrites artwork paths as absolute coordinates so rounding can never accumulate into visible drift. Text outlines and the legend are left untouched. Two decimals is comfortably sub-pixel for screen SVGs and far below print resolution.

**Detail** (PDF format, Vector artwork only). Dense generative artwork often packs many path segments inside the area of a single printed dot — invisible individually, but every one of them costs the print shop's software rendering time. The Detail select removes segments smaller than a threshold derived from your chosen print size:

- **Full** — every segment, exact geometry (the default for typical artwork).
- **Fine** — culls segments smaller than half a printed dot at 300 DPI.
- **Standard** — culls segments smaller than one printed dot (1/300 in) at the chosen print size. The default when complex artwork is detected.

Visual error is bounded by the threshold — by construction, below what a 300 DPI printer can reproduce. The export dialog reports what was removed (e.g. *"Detail: removed 18,240 of 96,411 path segments"*). Detail is unavailable in Raster mode, where resolution is already governed by the 300 DPI image.

PDF coordinates are additionally written at bounded float precision, which keeps the file free of 17-digit floating-point artifacts.

These passes apply to artwork path data only — transforms, gradient geometry, and basic shapes are left as-is.

### What stays vector

Paths, strokes, linear and radial gradients, patterns, clip paths, and all text (as outlines) are written to the PDF as true vectors — they stay crisp at any print size. Two constructs always fall back to a high-resolution raster:

- Conic, mesh, and freeform gradients are rasterized (as they are in every Pathogen output).
- If your artwork uses **masks or filters**, the artwork layer is embedded as a 300 DPI image sized for your chosen page; the legend remains vector. A notice appears in the export dialog when this happens.

### Known limitations

- Text outlining fetches font glyph data from Google Fonts, using the Latin subset. Text in non-Latin scripts may be missing glyphs in the outlined output. A [font file in the workspace](#workspace-files-font-files) is outlined from the whole file you added, so all its characters are there.
- Outlined text is no longer selectable or searchable in the PDF — a deliberate trade for guaranteed print fidelity.
- Extremely complex artwork (for example, thousands of layers with filters) can exceed what your browser is able to rasterize at 300 DPI. The export verifies every raster and automatically retries — first in tiles at full resolution, then at stepped-down sizes — with live progress shown in the export dialog, which also reports the resolution actually achieved. If even the minimum fails, the export stops with an error rather than producing a blank image.
