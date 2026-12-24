# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] - 2026-12-24 (the Export dialog names the bleed's colour and the file it wrote; the colour picker's sliders follow its colour, and Escape keeps a typed one)

Six of the nine faults met while printing part 8's poster, fixed before the post is published. No change to the compiler. No new built-in names. The record is `project-docs/export-and-picker-fixes/README.md`.

### Fixed

#### Playground

- **A PDF's bleed: the Export dialog now says what colour it will be.** The page of a PDF is filled with the workspace's Background, out to the bleed's edge, before the drawing goes on top. A drawing that paints its own paper ends at the trim line, so its bleed was the Background (a pale grey in a new workspace), and nothing in the dialog said so: a poster on cream paper came out with a grey strip round it. A note under **Bleed + crop marks** now names the colour, with its swatch, and says where to change it: "The bleed, the strip a print shop trims off, is filled with the workspace's Background, #f5f5f5. If your drawing has its own background color, set Background to match before you export: it's in the inspector's Canvas section." It covers the space round the artwork too, when there are margins or the artwork doesn't fill a preset page, and says the paper is left bare when the Background is transparent. The fill itself is unchanged. (`playground/utils/pdf-page-fill.ts`, 8 tests in `tests/pdf-page-fill.test.ts`)
- **The size summary gives the file's page.** With bleed and crop marks on, the line read "page 29.7 × 42 cm with margins." for a file whose page is 31.57 × 43.87 cm. It now adds "With the bleed and crop marks, the file's page is 31.57 × 43.87 cm."
- **Page size shows its first choice whole.** The list was too narrow beside its label and read "Match artwork — exact pri". It has a line of its own.
- **The dialog says when a file is written.** After a download the dialog stayed open with nothing changed. A line above its buttons now names the file: "Saved as cartons--main.pdf.", or "Downloaded cartons--main.pdf." in a browser with no save dialog. It goes when another format is chosen and when the dialog is opened again, as the last export's notices now do.
- **Dark theme: the stepper arrows of the dialog's number fields** (Margins, the sizes) were the browser's light ones, a white box in a dark field. They are drawn for the theme (`--native-controls` in `styles/theme.css`, used with `color-scheme` by the fields that ask for it).
- **The colour picker's sliders show its colour.** Every picker made by `<pathogen-color-input>` (the inspector's Canvas section and CSS variables, the Export dialog's grid colour, Preferences, a post's embed) opened with its sliders at L 75, C 75, H 180 whatever the colour, and the first touch of a slider or of the 2D area replaced the colour with a bright teal, `oklch(76% 75% 180)`. The sliders now show the colour, in its own notation (R, G and B for a hex colour), when the picker opens and when the colour is set from outside, and one step of a slider is one step from it. The fault is in `hdr-color-input` 0.4.4, the latest release: its sliders are built once and not from a value that arrives later. It is corrected from outside the element (`playground/utils/color-input-fixes.ts`) until a release has the fix that is on the package's main branch.
- **Escape in the picker's text field keeps a typed colour.** A colour typed there is applied as it is typed, and in the inspector it is saved. Escape then put the old colour back and left the picker open, which is the package's design ("abandons the edit"). Escape now keeps the colour and shuts the picker, as it does anywhere else in it; text that isn't a colour is dropped. In the editor's colour chips too. (18 tests in `tests/color-input-fixes.test.ts`, 7 in `tests/pathogen-color-input.test.ts`)
- **Escape in a colour picker inside the Export dialog or a text-layer popup shuts the picker, not the dialog.** Those listen for Escape ahead of the picker and shut themselves; they now ask the picker first (`takeEscapeForPicker`), and the next Escape is theirs.
- **An export's messages stay with the dialog that started it.** An SVG export that failed and then worked left the first try's error above "Saved as …"; and an export still running when the dialog was shut and opened for another workspace wrote its result there.

### Changed

#### Documentation

- **`docs/exporting.md`**, "Margins, bleed, and crop marks": the bleed's colour is the workspace's Background, why a drawing that paints its own paper gets a strip of another colour, what to do about it, and the dialog's note; the summary line's second sentence; and, under "The file's name", the line that names a written file.
- **"A Route on the Wall"** (part 8, not yet published): its export steps follow the dialog as it is now. Setting the Background ends with Escape (it was "Enter, then Escape", with a warning); the grey line is quoted with its second sentence; step 8 points at the note; step 9 at the line for a written file. The Export picture is taken again, both themes.

#### Development

- **`project-docs/export-and-picker-fixes/`:** the note, and two checks on the dev site: `verify-picker.ts` (the picker in eight colour notations, the Canvas Background and an editor chip: 70 checks) and `verify-export-dialog.ts` (the dialog's PDF settings in both themes: 43 checks), with their pictures; and `reviews.md`, the wording review (8 findings) and the code review (7), all taken.
- **Backlog** (`project-docs/modules/backlog.md`, "Found printing part 8's poster"): six entries struck as fixed. Left: a program can't set the Background and the dialog's preview doesn't draw the bleed; the PDF has no TrimBox; a new workspace has "Show grid" ticked; an embed's zoom controls cover a tall drawing's foot.

## [Unreleased] - 2026-12-22 (blog series "A Kit and a Table", part 8, the last)

The eighth domain post, and the end of the series: a print of a real walk, with its profile. No change to the compiler, the playground or the docs. No new built-in names. Nine faults of the Export dialog, the colour picker and a post's embed were met and put on the backlog; the entry above fixes six.

### Added

#### Documentation

- **"A Route on the Wall"** (`/blog/a-route-on-the-wall`, part 8 of "A Kit and a Table"): samples in `website/blog/samples/post71/`. A print of the Enchantments through-hike (Washington State): the walk as a GeoJSON `LineString`, fitted to a frame; its length worked out from its places; its profile from the height at each place; a kit, `parts/poster.pathogen`, that fits the walk to a page, letters a title block as outlines in a font file (Bebas Neue, OFL), draws the profile with upright labels at the walk's high and low points and at the named places in its file, and prints the credit its data asks for; a YAML table of orders and papers, `data/orders.yaml`; a check that stops the print when the file's places and the order's distance are more than 5% apart; a second program, `proof.pathogen`, that draws every place and marks a step over 500 m; and a walk-through of the PDF export at the paper's size, which starts with setting the workspace's Background so that the bleed is the print's colour. The route is OpenStreetMap's (ODbL; the notice is in the data file, in each program and on the print), cut from 2,414 places to 638; the heights are the US Geological Survey's (public domain); a second file, three trails from the Forest Service's public-domain layer put end to end, is in the sample as the file the check catches. Nothing was printed on paper, and the post says so; what it says of the hike, the licences and other tools is from pages read and listed in `project-docs/modules-articles/b8/sources.md`. Parts 1 to 7 link it in their series lists.

### Fixed

#### Documentation

- **Part 7, "Still missing":** a sentence that had lost its middle ("The kit checks two things at each point checked point by point") reads as it was meant to.

#### Development

- **Part 8's notes and checks** (`project-docs/modules-articles/`): notes 39 to 41; `b8/build-data.ts` (where both data files came from and what was done to them, and `facts.json`), `fetch-trails.ts`, `fetch-heights.ts`, `fetch-landmarks.ts` with their saved answers in `b8/source/`, `quoted-messages.ts` (23 cases), `check-route.ts` (the lengths, the cut, the heights and every drawing worked out a second way), `shoot-route.ts` (four screenshots and the PDF, with its measurements), `verify-post.ts` (the page as a reader meets it), `sources.md`, and the reviews in `reviews/b8-a-route-on-the-wall-review.md`.
- **Backlog** (`project-docs/modules/backlog.md`, "Bugs"): nine things met while exporting the poster, among them that a PDF's bleed takes the workspace's Background and the dialog doesn't say so, and that the colour picker's sliders don't follow a colour typed into its field.

## [Unreleased] - 2026-12-22 (blog series "A Kit and a Table", part 7; `obj.key = value`; an enum's members are fixed; a recording in a post)

The seventh domain post: an origami crease pattern that checks itself, and folds on screen in Origami Simulator. Its read asked for `obj.key = value`, which two posts had worked round. One change stops programs that ran before (a write to an enum), and no stored program does that. No new built-in names.

### Added

#### Core

- **`obj.key = value` sets a key of an object.** A new value for a key the object has, a new key otherwise, as `obj['key'] = value` does; until now the dot form stopped with `Cannot assign to property 'key'`. What is written before the last dot can be anything that gives an object: `shape.center.x = 120;`, `rows[0].count = 3;`, a loop's item, a function's parameter. Two things a dot won't set on an object: `length`, which a dot always reads as the number of keys (`Cannot assign to tally.length — length is the number of keys an object has. For a key named length, write tally['length']`), and an enum's member (below). A built-in value's property (`corner.x = 5` on a Point) is the error it was. An imported value is fixed for both forms, as before. ([docs](docs/objects.md), "Writing Properties")

#### Documentation

- **"A Crease Pattern That Checks Itself"** (`/blog/a-crease-pattern-that-checks-itself`, part 7 of "A Kit and a Table"): samples in `website/blog/samples/post70/`. A waterbomb tessellation from one unit of creases: a crease as two points and a kind; units laid like bricks and joined; the two rules a point of a flat-folding sheet obeys (Maekawa's and Kawasaki's), worked out at every point where creases meet; a kit, `parts/creases.pathogen`, that stops the program at the first point that breaks one, with a message that names the point and the rule; a YAML table of sheets, `data/sheets.yaml`; a second program, `check.pathogen`, that marks every point as passing or failing; and the exported file opened in Origami Simulator (Amanda Ghassaei's, credited and linked), which folds it. Nothing was folded in paper, and the post says so; what it says of the craft and of other tools is from pages read and listed in `project-docs/modules-articles/b7/sources.md`. Parts 1 to 6 name it in their series lists.

#### Development

- **A post can show a recording.** `![what it shows](images/name.mp4 "caption")`, written as an image is, with a still `name.png` of the same size beside it. The page shows the still with a player's controls: nothing plays and nothing of the recording is fetched until the reader presses play; no sound; it can be paused. An MP4 over 6 MB, one with no still, or a file that isn't an MP4 stops the build with a message that names the post. One version for both themes. The rules are in `scripts/lib/doc-images.ts` with the image rules, so the docs can use it too (`website/blog/CLAUDE.md`, "Recordings"; 4 tests in `tests/build-docs-images.test.ts`). The first is the post's, made by `project-docs/modules-articles/b7/fold-in-simulator.ts`.

### Changed

#### Core

- **BREAKING: an enum's members are fixed.** `Season.Spring = 'early';`, `Season['Autumn'] = 'late';` and `Object.delete(Season, 'Spring')` are errors, for an `enum` you declare and for a built-in one: `Cannot change Season — it is an enum, and an enum's members are fixed. For values that change, copy it into an object: { ...Season }`. Until now the bracket write and `Object.delete` changed a declared enum without a word, and a write to a built-in enum was lost on a copy. A dot write would have opened a second way to do it. Of the 237 stored workspaces exported on 2026-12-16 and the 759 programs in the repository, none writes to an enum. ([docs](docs/syntax.md), "User-Defined Enums")

#### Documentation

- **`docs/objects.md`:** "Writing Properties" is rewritten: the dot write first, brackets for any string key, what the left side can be, a copy being one level deep, and the four things that can't be written. **`docs/syntax.md`**, "User-Defined Enums": an enum's members are fixed. **`docs/modules.md`** and **`docs/data-import.md`**, "What you import is fixed": the examples use the dot form.
- **"A Weaving Draft Is Three Lists"** (part 2, published): its kit's `sampler` gives a draft its place with two writes, `draft.at = at;` and `draft.nameAt = …;`, where it built a new object with the old one spread into it. In both of the post's samples; the drawings are the same bytes.

### Fixed

#### Core

- **A path function's result, written to a key or to an item of a list, drew nothing and kept the wrong thing.** `turn['end'] = arcFromPolarOffset(0deg, 10, 90deg);` and `ends[0] = tangentArc(…);` stored the function's wrapper (it logged as `[object Object]`) and left the arc out of the path. Both writes, and the new dot write, now do what `let` and `=` do: the arc is drawn and the result is kept.

#### Development

- **`project-docs/object-property-assignment/`:** what was built, with its before and after, and `verify-playground.ts`, which reads the dot write, and each refusal with its line, off the dev site (13 checks). `tests/object-property-assignment.test.ts` (39). `tests/modules-freeze.test.ts`: the dot write on an imported object and on an imported enum, and an enum fixed in its own file while it loads.
- **`project-docs/modules-articles/b7/`:** `check-creases.ts` builds each sheet a second way, from 1 by 1 to 8 by 8 units, and asks the compiled layers to hold exactly those pieces and every meeting point to pass both rules in whole numbers (2,503 checks), and writes the numbers the post states to `facts.json`; `quoted-messages.ts` (21 cases); `fold-in-simulator.ts`, which opens the exported file in Origami Simulator, reads what it imported and takes the recording; `shoot-creases.ts`; `verify-post.ts` (158 checks); `sources.md`. Notes 36 to 38, and two review records.
- **`project-docs/modules-articles/verify/prod-check.ts`** can ask the live site for part of a file and expects the answer a player needs (206), for the recording.
- **Backlog:** built and struck, "Assigning to a named property". Added: a write to a built-in value's property says only "Cannot assign to property 'x'"; a write through a variable named with a path command's letter is misread; a loop variable that hides a function says "is not a function"; on a phone, an embed's zoom controls cover the foot of its drawing; `check-links` doesn't check a recording; a `validate:samples` label covered by a later shape; a test that times out when the whole suite runs.

## [Unreleased] - 2026-12-21 (blog series "A Kit and a Table", part 6; `calc()` is arithmetic and nothing else; an error names the line it happened on; an export named for its program)

The sixth domain post: the flat blank of a shipping carton. Reading part 5 as published turned up `calc(a << b)` in its kit, copied from the docs' own examples, and `calc()` is now held to arithmetic: two changes that stop programs which compiled before. No new built-in names.

### Changed

#### Core

- **BREAKING: `<<` can't be an operator of `calc()`.** `calc(a << b)` is a compile error wherever it is written: a `let`, a `return`, a condition, an argument, a template, a path command's argument. `<<` merges, joins or applies a worker; it was never arithmetic, and `let joined = a << b;` has always worked without `calc()`. Parentheses alone change nothing (`calc((a << b))` is the same error), and so is a `<<` that does give a number, a worker applied to `reduce`: name the result with a `let` and use the name. What `calc()` can use is a number read from a merge, `calc((a << b).length)`, or a merge passed to a function. The error is reported as the program is read, so it names its line even in a function nothing calls, and the editor underlines it. In the 237 stored workspaces exported on 2026-12-16, none used the form. ([docs](docs/syntax.md), "calc() and the merge operator")
- **BREAKING: `calc()` gives a number or an angle, wherever it is written.** Until now only a path command's argument required that; in a `let`, `calc('text')`, `calc([1, 2])` and `calc(a > b)` handed back whatever was inside. A comparison, a logical operator, `!`, text, a list, an object, a block, `true`, `false` or `null` as the value of `calc()` is now an error found by reading the program; a name, a member or a call that turns out not to hold a number is an error when that `calc()` runs. A comparison is still fine as a ternary's test, `calc(wide > 100 ? 8 : 4)`. A boolean still counts as 1 or 0 in arithmetic and as a bare path argument, as "Booleans" documents, but it can't be what `calc()` gives back: `h calc(isWide)` drew `h 1` and is now an error. The message names what it was handed: `calc() works out a number or an angle, and this gives true or false. If that is the value you want, leave out calc(); if you want a number, give calc() one`. Run over every program in the repository and the stored workspaces of that export: six `calc(a > b)` in two diagnostic samples of an older post (changed), and nothing else. ([docs](docs/syntax.md), "What calc() gives back")

#### Playground

- **An exported file is named for its workspace and its program.** `<the workspace's name as its address has it>--<the program's folder, if it is in one>--<the program's file name>`: `cartons--main.svg`, `cartons--large.svg`, `cartons--tries--large.svg`. One rule for SVG, PNG and PDF, and for a workspace with one program as with several (`gear-train--main.svg`, where it was `Gear-train.svg`). Before, every program of a workspace was offered under the workspace's name, so a second export asked for the first one's file name. The legend's **Name** field no longer names the file: it is the legend's title. An export from a snapshot is still named after the snapshot. ([docs](docs/exporting.md), "The file's name")

#### Documentation

- **`docs/syntax.md`:** two new subsections after the operator table, "What calc() gives back" and "calc() and the merge operator", a sentence in "Expressions with calc()" that points to them, a line under the table saying whose operators those are, and a paragraph in "Applying workers". **`docs/path-blocks.md`**, "Concatenation": its four examples were written `calc(a << b)`, from when every operator needed `calc()`, and are now `a << b`. **`docs/exporting.md`:** "The file's name". **`docs/snapshots.md`:** an export from a snapshot is named after the snapshot.
- **"A Box That Fits Its Plywood"** (part 5, published): three lines of its kit lose their `calc()`, in all four samples, and the sentence "A chain of `<<` is an expression, so it goes in `calc(…)` too" is gone. The drawings are the same bytes.

### Added

#### Documentation

- **"A Carton from Three Numbers"** (`/blog/a-carton-from-three-numbers`, part 6 of "A Kit and a Table"): samples in `website/blog/samples/post69/`. A regular slotted case from the length, width and height of its inside: the four panels as a strip; flaps half the width; a panel one caliper longer than the room it gives and the body two; a kit, `parts/carton.pathogen`, that works the blank out and draws the line to cut along and the lines to crease along; a YAML table of boards, `data/board.yaml`, where a row can carry a box maker's own allowances and a mistyped number stops the program; `cut` and `crease` as two layers for the maker and a group, `notes`, to hide before exporting; a second program for a second carton; and a third, `section.pathogen`, that draws a corner of the closed box in section as a check a reader can look at. Nothing was cut or folded, and the post says so; what it says of the craft is from pages read and listed in `project-docs/modules-articles/b6/sources.md`. Parts 1 to 5 name it in their series lists.

### Fixed

#### Core

- **An error with no position was shown on line 1.** `let both = shape << 5;` on line 15 failed with "Operator << requires matching operand types…" and no line, and the editor puts a diagnostic with no place at the top of the file. The `<<` operator's two errors now carry their line, and any evaluator error raised without one takes the line of the statement that was running, as an error in an imported file always has. After a function returns, that line is the caller's again. The line is the statement's first: for a statement over several lines the error may be a little further down. Reported from production.
- **Format Document changed what a program meant** when an operator expression in parentheses was followed by `.name`, `[i]` or `.method()`: `(first ? a : b).length` became `first ? a : b.length`, and `(a << b).reverse()` became `a << b.reverse()`, both of which compile and mean something else. A ternary used as another ternary's test lost its parentheses the same way. The formatter keeps them. No file that was formatter-clean changes. It also keeps the `;` after a path command when the next statement starts with `(`, which the command would otherwise read as one more argument.
- **An error inside a `return`'s value was dropped** when it was one of the new `calc()` rules': those parts of a statement are parsed on their own, and an error raised there turned the value into `null`. The rules' errors are carried through and placed. Other builder errors in those places are still dropped (on the backlog).
- **A call's argument in a path command reported its column a space or more to the left** for every argument after the first.

#### Development

- **`validate:samples`:** a text that lies wholly inside a shape's fill, and touches none of its stroke, is a label on that shape and no longer a collision; `--labels` lists each one the area test alone would have flagged, and `--no-previews` checks without writing a file. Run over every post: 212 texts in 31 drawings, all names on cards, chips, code panels and wedges; no older sample was changed. A drawing whose ViewBox isn't whole numbers can now be opened. **`compile:bbwp`** reads the size of a ViewBox the program works out from the drawing, where it printed `0 0 200 200`.
- **`project-docs/calc-strictness/`:** five notes (the `<<` rule, its docs review, the number rule, its two reviews, the error on line 1), the probes, the scans of what `calc()` holds in every program, the run of every program the number rule could touch, and `verify-playground.ts`, which reads both rules and the error's line off the dev site's error panel (14 checks). `tests/calc-merge.test.ts` (77), `tests/calc-number.test.ts` (52), `tests/error-statement-line.test.ts` (9), `tests/playground-export-file-name.test.ts` (21).
- **`project-docs/modules-articles/b6/`:** `check-carton.ts` lays each blank out a second way as rectangles and asks the compiled cut line to be the outline of exactly that, for three boards and six sizes, folds the box up by arithmetic, checks the section for every row of the table (1,351 checks), and writes the numbers the post states to `facts.json`; `quoted-messages.ts`; `shoot-carton.ts`; `verify-post.ts` (144 checks); `label-rule-audit.ts`; `sources.md`. Notes 34 and 35, and two review records.
- **Backlog:** the New Workspace card leaves a sample's own `pathogen.json` out of its list and its count; Format Document takes the `;` off a path command before a call on the next line (fixed for a next statement that starts with `(` only); an error inside a `return`'s value, an `if`'s condition or a `${}` is dropped; a timing test that fails when the whole suite runs. Under "A program picker in the Export modal": one file name for every program, now built.

## [Unreleased] - 2026-12-18 (blog series "A Kit and a Table", part 5; boolean operations and the direction a shape is drawn; an SVG export of the drawing alone)

The fifth domain post: a box for a laser cutter. Its joints are a module, its sheets are a table, and its cut lines and etched lines are two named layers of one file. Drawing its cable slot found a fault in the boolean operations, fixed here. Reading its exported file found that an export is not the drawing alone, and the Export dialog now has a choice for that. No new built-in names.

### Added

#### Playground

- **Drawing only**, a checkbox in the Export dialog under Advanced Export Settings, there while SVG is the format. With it on, the file holds the program's layers and nothing the export adds: no background rectangle, no *Created in pathogen.studio* line, no legend, no grid, and no embedded fonts, which were only for the legend and the branding line. Each layer's element is a child of the `<svg>` and carries its layer's name as `id` as well as `data-layer-name`, as the command line's `--output-svg-file` writes it. A layer hidden in the inspector is left out. It is for software that takes every shape in a file as something to cut or draw: a laser cutter's, a plotter's, a cutting machine's. While it is on, Include legend is hidden, Show Grid is off, and the preview shows the drawing without the branding line. The dialog keeps the choice while the same workspace is exported again, and opens Advanced Export Settings when it is on. PNG and PDF are unchanged, and so is an SVG exported without it. ([docs](docs/exporting.md), "Drawing only")

### Changed

#### Playground

- **The Export dialog starts from its defaults in each workspace.** The format, the PNG scale and transparency, the PDF's page size, units, margins and bleed, and Drawing only stay from one export to the next of the same workspace, as before. Opening Export in another workspace (or on another workspace's snapshots page) now starts them again, where a choice made for one drawing used to carry to the next until the page was reloaded.

#### Documentation

- **`docs/exporting.md`:** a new section, "Drawing only", under "SVG export": what the file leaves out and holds, what the dialog does while it is on, and that the file's size is in plain numbers, which an SVG reader takes as pixels. "Branding" names it as the one export without the branding line.

- **"A Box That Fits Its Plywood"** (`/blog/a-box-that-fits-its-plywood`, part 5 of "A Kit and a Table"): four samples in `website/blog/samples/post68/`. A finger joint as a function of the sheet's thickness; a panel as four edges, from a kit, `parts/joints.pathogen`; a table of sheets, `data/materials.csv`, with the thickness and kerf of each; the cut line as `offset(kerf / 2)`, so a piece is drawn at its true size and the beam's width is allowed for once; and an open box of five panels with a cable slot taken out by `difference`. Cut lines and etched lines are on two layers, `cut` and `etch`, in one file. Nothing was cut on a machine, and the post says so; what it says of the craft is from pages read and listed in `project-docs/modules-articles/b5/sources.md`. Parts 1 to 4 name it in their series lists.
- **"One Guest List, Every Place Card"** (part 4): one paragraph added under "Two files out". An exported SVG holds two things the export adds, a rectangle in the canvas's background colour and the line "Created in pathogen.studio", and in a cut file neither is a line to cut along, so the paragraph says to turn on Drawing only for that file. Read from the real export dialog while checking part 5.
- **`docs/path-blocks.md`:** under "Boolean Operations", two lines in "Requirements and behavior": which way round a shape is drawn doesn't change what a result covers, and a cutter that opens an edge should start outside the shape (a known fault, below). And two older sentences corrected, under `offset` and `normal(t)`: they said every boolean result is wound with its material on the left, which was only ever true when the first shape was drawn clockwise, as `rect()` and `circle()` are. A result runs the way its first shape was drawn, and both sentences now say so.

### Fixed

#### Core

- **A boolean operation gave a wrong outline when its two shapes were drawn in opposite directions,** one clockwise and one anticlockwise. `plate.difference(slot)` ran a line across the slot's mouth and then traced the slot backwards, so a stroke showed the mouth closed and `offset` widened the slot where it should have narrowed it; `union` and `intersection` doubled back along an edge; and a cutter wholly inside its plate left a hole wound the same way as the plate, which fills. A shape is the same shape drawn either way round, so the second operand is now read as wound like the first, and a hole is always wound against the shape it is in. Results that were right before are unchanged: the 16 published samples that use these operations compile to the same bytes. A result that hands one operand back whole (a `union` of two shapes that don't touch) still returns it as it was drawn. ([docs](docs/path-blocks.md), "Boolean Operations")

#### Playground

- **A drawing whose ViewBox doesn't start at 0 0 was cut in everything copied from the preview.** With `define ViewBox(-100, -50, 200, 100)`, the workspace's preview showed the whole drawing, and the Export dialog showed half of it: every SVG, PNG and PDF it wrote was framed from 0 0, so only the drawing's lower right quarter was inside the file's frame, with the background and the branding line in the wrong places. A snapshot's stored drawing and card, a workspace's thumbnail and its larger picture, and the thumbnail's crop dialog had the same fault; the command line's file was always whole. Each copy now takes its frame's corner from the drawing itself (`canvasOrigin` in `playground/utils/svg-snapshot.ts`): the Export dialog's preview, legend, branding line and files, the export-size estimate in the breadcrumb, snapshots, thumbnails and the crop dialog. A drawing whose ViewBox starts at 0 0 comes out byte for byte as before. Snapshots and thumbnails made before this keep their cut pictures until they are made again; exporting an old snapshot now gives the whole drawing.

#### Development

- **`project-docs/modules-articles/b5/`:** `check-box.ts` works every piece of the box out a second way, stands the five up as solids and checks that they fill the box's shell with nothing shared and nothing missing, for four sheets and six sizes (252 checks), and writes the numbers the post states to `facts.json`; `quoted-messages.ts` produces each compiler message the post quotes; `copy-kit.ts` keeps the three project samples' kit and table the same; `shoot-box.ts` takes the screenshots; `verify-post.ts` reads the post on the dev site; `sources.md` lists each page read; `boolean-winding/compare-samples.ts` compiles every published sample that uses a boolean operation, before and after a change.
- **Backlog, three new bugs:** `difference` leaves a line across the opening when the cutter starts exactly on the edge; a boolean result follows the first shape's direction (the docs now say so; whether it should is the open question); a path command swallows a call on the next line. The second holds the user's answer (revisit, with diagrams) and what to bring next time. **One found checking Drawing only and fixed above:** a ViewBox that doesn't start at 0 0 was cut in every export from the playground. **Five smaller ones:** `rotate` at a right angle leaves numbers like `-1.776e-15`; the formatter wraps a call by its number of arguments; `compile:bbwp` prints the default ViewBox for one the program works out; three type errors in the playground that this work didn't make; a branch of the boolean operations that nothing reaches. **And "An SVG export of the drawing alone, for a machine"**, now built, with what is still open (keeping the choice for each program and not for the workspace, which needs a place to store it; a real size; Copy SVG; `id` in every SVG export).
- **`project-docs/export-drawing-only/`:** `verify-drawing-only.ts` opens the Export dialog on the dev site, downloads the file with and without Drawing only, reads both, compares the first with the command line's file for the same program, and takes the screenshots. `tests/export-drawing-only.test.ts`: ten tests of what is stripped and what is named.

## [Unreleased] - 2026-12-17 (`// format-ignore`: code the formatter leaves as written)

A lesson from writing the domain posts. The formatter decides how a list is laid out, and a list that is a picture or a table loses: the cross-stitch post's heart was made eleven squares wide only so that its rows would stay one to a line. Now the author can say so. No new built-in names: the three comments are comments.

### Added

#### Core

- **`// format-ignore`** on a line of its own keeps the next statement as written when the file is formatted: a list of rows, a table of objects, or a whole function down to its closing brace. **`// format-ignore-start`** and **`// format-ignore-end`** keep everything between them (several path commands on a line, values lined up in columns, blank lines); with no end comment, the start reaches the end of its block. Kept code still moves with its block when the indentation around it changes. The comments work between statements and between the items of a text body; at the end of a line of code, with other words after them, or between the cases of a `switch`, they are ordinary comments. One formatter serves every tool, so this is Format Document in the playground and in VS Code, `format:samples` and `format:pathogen`. ([docs](docs/syntax.md), "Keeping code as you wrote it")
- **Hover** on one of the three comments says what it keeps, in the playground and in VS Code, and only when the formatter will act on it: a comment that is in the wrong place or misspelled shows nothing, which is how to tell.

#### Documentation

- **`docs/syntax.md`:** a new section under Comments, "Keeping code as you wrote it: `// format-ignore`".
- **`website/guidelines/code-example-guidelines.md`:** when a published sample may use the comment (a picture or a table, never to get round a wrap, and only where taking it out changes what the formatter writes), and that a post explains its first use.
- **"A Sampler from a Thread List"** (part 3 of "A Kit and a Table"): the module's alphabet is now written seven rows to seven lines, so a letter can be read as a picture, and the post shows the letter A and explains the comment there. The hearts need none: their rows are long enough that the formatter leaves them one to a line, and the post says so. One quoted message names a new line number. The drawings are the same, byte for byte.
- **"A Weaving Draft Is Three Lists"** (part 2): the one draft's two yarns are written as two rows, as the yarn list's rows they stand in for, and the post shows them. The drawing is the same.

### Fixed

#### Core

- **An error inside a `{|…| }` block that is part of a `return` named a line too early.** A return's value is parsed on its own and its positions are then moved to where it sits in the file; the move stopped at a block, so `return list.map() {|value| … }` reported an error on the block's fourth line as "Line 4" counted from the `return`, not from the top of the file. Every position under the value is moved now. Blocks in a `let`, an `if` and elsewhere were always right.
- **Formatting added a blank line after a body that had a blank line in it,** one on each format, up to two: after a function, a loop or a list spread over lines. The blank lines between two statements were counted from the start of the first, so a blank line inside it was taken for one after it. Only the blank lines directly above a statement count now. A file that was formatter-clean still is (checked over the 366 published sample programs: none that was clean is changed).
- **Formatting added a blank line after a statement that lacked its semicolon and was followed by a comment,** again one on each format.

#### Development

- **`project-docs/developer-experience/format-ignore/`:** `compare-with-head.ts` (every published sample formatted with the committed formatter and the working one), `verify-playground.ts` (Format Document and the three hovers on a real workspace on the dev stack) and `verify-language-server.ts` (the same through the language server the VS Code extension bundles, in the editor's protocol), with a README of what was measured.
- **`project-docs/modules-articles/b3/alphabet-rows.ts`** rewrote the alphabet and checks that the letters it wrote are the letters it read. Notes 29 and 30, and the backlog entry, record the decision: the user chose the words `// format-ignore` and both reaches (2026-12-17).
- **Backlog:** a new bug, "Format Selection in VS Code can replace the selection with the wrong lines".

## [Unreleased] - 2026-12-17 (blog series "A Kit and a Table", part 4)

The fourth of the eight posts. No change to the language or the tools.

### Added

#### Documentation

- **Blog post: "One Guest List, Every Place Card",** part 4 of "A Kit and a Table": a sheet of place cards, and the post where four kinds of file from the first series meet: a module, a CSV file, a font file and an imported SVG drawing. The post builds it in three steps: a scalloped edge as a function of a card's size, which always fits a whole number of scallops; one card three ways, with a kit that has three edges, lettering drawn as outlines that is made smaller when a name is too long for its card, and a sprig from a drawing, placed with its mirror image in the drawing's own paint; and a sheet with a card for every row of a guest list. The sheet is two programs in one workspace: `print.pathogen` draws what is printed, and `cut.pathogen` draws only the line each card is cut along, because the export writes every layer of a drawing and a file of cut lines alone has to be a drawing of its own. A second module, `parts/sheet.pathogen`, holds what the two must agree on (the guest list, the card's size and edge, the page, each card's place), so a change shows in both files. Both programs stop with one sentence when the list outgrows the sheet. The guests are invented and the ornament was drawn for the post, and it says so; it also says the cut file has not been run on a machine.
- **Parts 1 to 3** list part 4 in their series lists, and part 3's closing line links it.

#### Development

- **`project-docs/modules-articles/b4/`:** `check-cards.ts` (each edge worked out a second time and compared with the drawings; every line of lettering inside its card's room; which names were made smaller, from widths the compiler measured; the ornament counted; the font's licence beside the font; the two programs' drawings on one page, the cut file holding nothing but cut lines), `widths-probe.ts`, `quoted-messages.ts` (each change made, and both programs compiled), `copy-kit.ts`, `shoot-place-cards.ts` and `verify-post.ts` (which also chooses the second program with the program chip and reads the Export dialog's title); the sheet as the one program it first was is kept in `03-sheet-as-one-program/`; the review record is `reviews/b4-one-guest-list-every-place-card-review.md`.
- **Backlog (`project-docs/modules/backlog.md`):** two entries under Language, "Fitting and wrapping a line of lettering" and "A comment that tells the formatter to leave a statement as written".

## [Unreleased] - 2026-12-16 (blog series "A Kit and a Table", part 3)

The third of the eight posts. No change to the language or the tools.

### Added

#### Documentation

- **Blog post: "A Sampler from a Thread List",** part 3 of "A Kit and a Table": a cross-stitch chart. A motif is rows of text, one character for each square, written in the threads' own chart symbols, so the text looks like the chart it makes. The post builds it in three steps: a heart from nine rows of text in one file; the heart on a chart, with a module that draws the grid, a heavier line every ten squares, arrows to the centre and a key, and the threads in a CSV file; and a sampler, 53 stitches by 25, with a border made by rule, three initials from an alphabet and two hearts, from a second module of motifs. The key under the chart is worked out from the stitches, so it lists the threads that are used and how many stitches each has, and can't go out of date. The six threads are invented and the post says so.
- **Parts 1 and 2** list part 3 in their series lists, and part 2's closing line links it.

#### Development

- **`project-docs/modules-articles/b3/`:** `check-chart.ts` (every stitch of the sampler worked out a second time and compared with the drawing, the key's counts and the size line; the three pages the post quotes are listed there with the words read on them), `quoted-messages.ts`, `copy-kit.ts`, `shoot-a-sampler.ts` and `verify-post.ts`; the review record is `reviews/b3-a-sampler-from-a-thread-list-review.md`.

## [Unreleased] - 2026-12-16 (a built-in function is never a test; YAML in colour in posts)

Two small changes from reading part 2 of "A Kit and a Table".

### Changed

#### Core

- **A built-in function named without its parentheses is refused wherever a test is asked for.** `if (PI)`, `PI ? a : b`, a `case`'s `where PI` and `assert(PI)` now stop with the message `!PI` already gave: ``Line 2: `PI` is a built-in function, so it always counts as true — call it: `PI()` ``. Until now those four took the function as true without a word, so the branch always ran and the `assert` could never fail. `PI` is a function, not a variable, and it is always there, so the test can only be a forgotten `()`. Still allowed: a variable or a parameter that holds a function (`if (after && after() > 0)`), a built-in held in one included, and a function of the program by its own name. One helper, `countsAsTrue` in the evaluator, now answers the question for `if` (in all three places an `if` is evaluated), the conditional, `assert` and the three operators, and `caseMatches` asks the same of a guard. Checked first: no program in the repository or in stored workspaces tests a built-in name this way (`project-docs/modules-articles/verify/builtin-as-condition/check-corpus.ts`, 1,849 programs, 58 of which don't parse). Docs: `docs/syntax.md` "Logical Operators".

### Fixed

#### Documentation

- **A YAML block in a blog post is coloured,** as a JSON block there and a YAML block in the docs already were. The blog's build kept its own list of languages for fenced code, with no YAML in it; a post's data file showed with its comments greyed and nothing else. Both builds now colour a block from one list, `scripts/lib/fence-languages.ts`. Three posts change (the weaving post, the chord post, "The Table Says Where"); no docs block changes (770 compared, `project-docs/modules-articles/verify/fence-colours/compare-docs.ts`).

#### Development

- **`tests/fence-languages.test.ts`** pins what a YAML and a JSON block get, that a block with no tag is never guessed to be YAML outside the docs, and that neither build keeps a list of its own.
- **Backlog:** setting a key on an object with a dot; `includes`, `indexOf` and `join` on a list; a console warning when a program's own function is tested without being called (`if (ready)`), which the user asked about and which stays allowed for now; and a bug found on the way, an error inside a `text() { }` body counts its lines from the body.
- **`project-docs/modules-articles/verify/prod-check.ts`:** a read-only check that a push's pages are live.

## [Unreleased] - 2026-12-16 (blog series "A Kit and a Table", part 2)

The second of the eight posts. No change to the language or the tools: the post uses what part 1's work added (`isInteger`, `&&` that skips its right side, layers kept in variables).

### Added

#### Documentation

- **Blog post: "A Weaving Draft Is Three Lists",** part 2 of "A Kit and a Table": a handweaver's sampler. A weaving draft is three short lists (which shaft each warp thread is on, which shafts each treadle lifts, which treadle is pressed for each pass of the weft), and one rule turns them into the picture of the cloth. The post builds it in three steps: the rule in one file; a module that lays a draft out in its four parts, with the lists in `twill.yaml`; and a sheet of one threading treadled four ways, with the yarn colours in a CSV file. A second program differs by one line, the yarn list it names, and four dark threads then four light turn the same twill into houndstooth. It also shows what declaring a CSV import's columns buys: a wrong cell reported at the cell, where an undeclared import is caught later, by the module's own `isInteger` check, with a message that points at the wrong place.
- **Part 1's series list and closing line** link part 2.

#### Development

- **`project-docs/modules-articles/b2/`:** `check-drafts.ts` (the module's cloth against the rule written a second time, and what each cloth does: over two and under two, a diagonal, a zigzag, diamonds from a point threading, houndstooth from four and four; every page the post leans on is listed there with the words read on it), `quoted-messages.ts`, `copy-kit.ts`, `shoot-a-weaving-draft.ts` and `verify-post.ts`; the review record is `reviews/b2-a-weaving-draft-is-three-lists-review.md`.
- **Friction log entries 57 to 62,** from writing the weaving kit. Two are language gaps worth a decision: a key can't be set on an object with a dot (`draft.at = …` is refused, though `draft['at'] = …` is allowed), and a list has no `.includes`, `.indexOf` or `.join`.

## [Unreleased] - 2026-12-16 (blog series "A Kit and a Table", part 1; eight type tests; `&&` and `||` skip what they don't need; the formatter keeps a short list on one line)

The first of eight posts that each take one craft and build a kit (a module of drawing functions) and a table (a data file a person edits). Writing it changed three things. In the language, eight functions ask what type a value is, and `&&`, `||` and `!` decide the way `if` does, with `&&` and `||` working out their right side only when it is needed; together they read a table with gaps in one condition, `isNumber(fret) && fret > 0`. In the tools, the formatter writes a list of plain values across, not down.

**New built-in names:** `isNumber`, `isInteger`, `isString`, `isBoolean`, `isArray`, `isObject`, `isAngle`, `isNull`. A program can't declare a built-in's name, so one that has a variable or a function by one of these names stops compiling, with a message that says to use another name.

### Added

#### Core

- **Type tests: `isNumber`, `isInteger`, `isString`, `isBoolean`, `isArray`, `isObject`, `isAngle`, `isNull`** (docs/stdlib.md "Type Tests"). Each takes one value of any type and answers `true` or `false`; none is an error whatever it is handed, so it is the safe first question to ask of a value from a data file. `fret != null && fret > 0` lets a string or a list through and then fails on the comparison; `isNumber(fret) && fret > 0` is `false` for everything that isn't a number.
  - **Every value has one type.** `isNumber(true)` and `isNumber(30deg)` are `false`, though a boolean adds as 1 and an angle compares as a number; `isBoolean` and `isAngle` answer for those. `isNumber('6')` is `false`.
  - `isInteger(2.0)` is `true`. There is no test for "a number with a fraction": `isNumber(v) && !isInteger(v)`.
  - `isArray` is `true` for a range written as a value; `isObject` only for a plain object, not a Point, a color or a layer.
  - Completion, hover and signature help in VS Code and the playground; a variable set from one hovers as a boolean.

#### Documentation

- **Blog post: "One Chord Box, Twelve Keys",** part 1 of "A Kit and a Table": a guitar teacher's worksheet. A module draws a chord box into the program's layers, hands its lettering back as text blocks for the program to place, and works a chord's name out from its shape and a tuning. `chords.json` holds the shapes and `tunings.yaml` the tunings; one line of the program picks a movable shape, and the page shows it at each fret from 1 to 12. Four programs differ by that line (major, minor, a drop D power chord, a ukulele). The shapes are checked by arithmetic, and the tunings against the Wikipedia pages the post links.

#### Development

- **`project-docs/modules-articles/b1/`:** `check-chords.ts` (every shape sounds the chord it is named for, at every fret), `quoted-messages.ts`, `copy-kit.ts`, `shoot-one-chord-box.ts` and `verify-post.ts` (checks on the dev site); the review record is `reviews/b1-one-chord-box-twelve-keys-review.md`.
- **`project-docs/developer-experience/formatter-short-lists/`:** the list rule, and three scripts: `measure.ts` (which published programs a formatter change makes not formatter-clean), `apply.ts` (rewrites exactly those) and `same-program.ts` (proves each rewrite is the same program: same tree, same drawing).
- **Friction log entries 46 to 52,** from writing the first kit. Open: a bar with a fillet of half its height warns; the embed and the New Workspace page count a sample's files differently.
- **Backlog (`project-docs/modules/backlog.md`):** under "Language", `??` and then `?.`; under "Bugs", a call that gives a number or a boolean on a line of its own writes it into the path (`sin(1);` draws `m 0 0 0.84…`).
- **Example style guide** (`website/guidelines/code-example-guidelines.md`): a sample keeps each layer in a variable and draws through it (`let lines = PathLayer('lines') …; lines.apply { … }`), not `define` and `layer('lines')`. New samples only.

### Changed

#### Core

- **`&&`, `||` and `!` decide the way `if` does, and `&&` and `||` work out the right side only when it is needed.** `null`, `0`, `false` and the empty string count as false and everything else as true, so `null && x`, `!null` and `'a' || 0` are answers where they were errors ("Cannot use null in arithmetic expression", "requires numeric operands"). `a && b` stops at `a` when it counts as false, and `a || b` when it counts as true, so a test can guard the one after it: `fret != null && fret > 0` is `false` on a null. The result is always `true` or `false`, never one of the two values. Both sides had been worked out, and had to be numbers, since the first version of the language, when every value was a number; nothing had chosen it.
  - **What can change in a program that worked:** a right side that did something (a `log()`, a call that drew, a `push`) and is now skipped. None was found in the docs or the blog's samples.
  - **A built-in function named without its parentheses is still an error in all three:** `!PI` stops with "`PI` is a built-in function, so it always counts as true — call it: `PI()`" (it said "`PI` is a function, not a number"). It is always there, so the test can only be a forgotten `()`. A variable that may hold a function or `null` can be tested, `after && after() > 0`, and counts as true when it holds one. `if (PI)` takes it as true, as it always has.
  - Hover shows the result of `&&` and `||` as a boolean.

#### Language services (VS Code and the playground)

- **The formatter writes a list of plain values across.** A list whose every element is a number (with a sign, with a unit), a quoted string, `true`, `false` or `null` is put on one line when it is at most 60 characters: `[4, 9, 2, 7, 11, 4]`. Longer, with no item over 12 characters, it is packed several to a line, the items shared out evenly over as few lines as fit. Longer with a long item, and any list with a name, a call, a colour, a template, a spread, an object or a list in it, is one element to a line, as before. A list written one to a line is rewritten the next time the file is formatted. In VS Code this arrives with the next `.vsix`.

#### Documentation

- **Twenty-one published sample programs were formatted again** under that rule, in posts 24, 45, 46, 50, 51, 54, 56, 57 and 63: the ones that were formatter-clean and had such a list. Each is the same program (the parsed trees match, and the drawings where the file compiles alone); no drawing changed. The samples that were never formatter-clean were left as they are.
- **`docs/syntax.md`, "Logical Operators":** what counts as true, that the right side is skipped, and that the result is `true` or `false`.
- **`docs/data-import.md`:** a cell or a key that may be missing is tested with `isNumber(…)`, where the page had `!= null`.

### Fixed

#### Documentation

- **Two published drawings showed an older `dash()`.** `06-startat-march.svg` (Broken Lines, part 1) and `04-seigaiha.svg` (part 2) were committed on 2026-09-01 and not compiled again when `dash()` changed: the seigaiha stitches were about 11 long in the picture where the program asks for 7. Both are recompiled, and match what Open in Playground draws and what their posts say.

## [Unreleased] - 2026-12-12 (blog samples with several files, and screenshots in posts)

A blog post's sample can be a project: a program with the modules, data files, SVG files and font files it imports. The post shows every file, and **Open in Playground** makes a workspace with all of them. The New Workspace page lists a project's files as a tree. A post can show a screenshot with a dark version. Writing the six posts of "A Program Is a Set of Files" turned up two changes to the language: the result of `offset()` answers `anchor`, and a colour in `${}` in a style value is written as a colour. No new built-in names.

### Added

#### Core

- **The result of `offset()` on a PathBlock answers `anchor`.** `offset` re-bases its result to its own first point, as `subPath` and `reverse` do, and until now nothing on the result said by how much. It shows when the receiver carries a position of its own: one contour of a letter (`glyph.contours[1].offset(-3)` landed half a letter away), a `cut()` or `dash()` piece, or a block that begins by drawing instead of with a move (`@{ h 40 v 40 h -40 z }.offset(5)` starts where the square starts, not 5 outside it). `anchor` is the shift the re-base removed: `result.drawTo(x + result.anchor.x, y + result.anchor.y)` puts the offset where it belongs beside the path drawn at `(x, y)`. Where `offset` puts its geometry is unchanged, so every program draws as it did. On a ProjectedPath the offset stays in page coordinates and has no `anchor`, as before. Docs: `path-blocks.md` (`anchor`, `offset`, contours) and two sentences of `variable-offset.md`. Tests: `path-blocks` ("anchor on offset results").

#### Playground

- **A blog sample with several files shows them all.** The sample's code panel names the open file and counts the files; pressing the name slides a file list over the code from the panel's left edge. Choosing a file shows it; Esc, or a press on the code, closes the list. A font file shows its name and size.
- **Open in Playground takes every file.** The New Workspace page lists the sample's files under **From the blog** before anything is made, and **Create Workspace** makes a workspace with its files, folders, font files and program list. A sample that can't be read whole adds nothing and says so.
- **`<source-files>` has a second picker for a narrow panel:** `picker = 'drawer'`, the list sliding over the code, beside the bottom sheet. `<mini-workspace>` uses it wherever it shows several files in a narrow panel (a post, the snapshots page, the review screen). A public page's **View source** keeps the sheet.

#### Documentation

- **A post's screenshot can have a dark version.** `![What it shows](images/name.png "Caption")` in a paragraph of its own, with `name.dark.png` beside it in `website/blog/images/`: the docs' rules, checks and look (website/blog/CLAUDE.md "Screenshots"). Posts written before this keep their raw `<img>` tags and show as they did.
- **Blog post: "Move a Function into a Module",** part 1 of six in *A Program Is a Set of Files*. A petal drawn from the pen moves into a module; a flower and a wreath import it. Its samples are the first with several files, and its screenshots the first with dark versions.
- **Blog post: "One Workspace, Several Files",** part 2 of the series: a tour of the workspace (the tree, tabs and program list, adding, uploading and moving files, the phone layout, download and import, snapshots and publishing), told with a deck of cards and nine screenshots.
- **Blog post: "The Table Says Where: JSON, YAML and CSV Files",** part 3: data files, told with a star chart of Orion drawn from a CSV table, a JSON list of lines and a YAML settings file. Declared columns, the YAML traps, and checks (`assert`) where two files must agree. The star table is the Bright Star Catalogue's (5th revised edition, VizieR V/50), which the post names and links.
- **Blog post: "Import an SVG and Take It Apart",** part 6, the last of the series: a paper-cut bird drawn as an SVG file, imported by a name; its parts found by id, each a PathBlock in the file's own paint; the wing turned about a mark the file carries; what isn't read; a selector that matches nothing; and a flock of thirty from the one drawing.
- **Blog post: "Bring Your Own Font File",** part 5: a font file in a workspace, told with a neon sign. A font by its family name and the same font as a file; the upload's check, the font view and the Aa picker; `PathBlock.fromGlyph` and `offset` for the tubes; renaming; what a public page leaves out. The font is Baumans Regular (Cyreal, SIL Open Font License).
- **Blog post: "Files Other Tools Write: GeoJSON, TopoJSON and FOLD",** part 4: Iceland's coast from a GeoJSON file, the world's countries from Natural Earth's TopoJSON through a reader module the post writes, and the bird base's crease pattern from a FOLD file. The world data is world-atlas 2.0.2 (ISC; Natural Earth is public domain): its licence is beside the file, printed at the end of the post, and named in each map program.

#### Development

- **A sample folder** (website/blog/CLAUDE.md "Samples with several files"): `samples/postN/<name>/` holds a program and what it imports, and the post's `<mini-workspace src>` names the program. `build:blog` gives the embed every file a workspace can hold (128 KB a file, 256 KB of text in all, 20 files) and stops with a message for a sample it can't publish.
- **`compile:samples` compiles each program of a sample folder,** never a module, and again whenever any file of the folder changes. **`validate:samples`** sweeps sample folders, takes only an `.svg` beside the program that drew it for a drawing, and holds every `.pathogen` file of a sample to the formatter.
- **Tests for the embed's drawings:** `blog-sample-files` (each program's drawing by its address, a module's `.svg` left as a file) and `playground-sample-files` (the check of each entry; the preview following the program opened, staying for a module, dropping a drawing that comes back late; Open in Playground and a host's files unchanged). On the dev site: `project-docs/modules-articles/verify/embed-programs/` (15 checks).
- **Tests for completion inside a string:** `playground-legacy-completion-deferral` (nothing offered inside a quoted string or a selector; offered again after the string closes, on the next line, and after a comment that holds a quote).
- **Tests for the embed's fonts:** `playground-sample-text-fonts` (a font file's family; which files a drawing's text names; the rule's family, weights and bytes; the embed fetching a font once, only for text that names it, and again after a failure).
- **The blog writes JSON one way.** A sample's JSON data files (`.json`, `.geojson`, `.topojson`, `.fold`) and every ` ```json ` listing in a post are indented as `JSON.stringify(data, null, 2)` writes them, keys in the file's order, except that a list of only numbers or strings stays on one line (`[-21.94, 64.15]`). `scripts/lib/format-json.ts` is the rule; `npm run format:samples` now applies it to a sample's data files (a file over 64 KB stays as its tool wrote it), `scripts/format-post-json.ts` to a post's listings, and `tests/blog-json-format.test.ts` holds both to it. Rules in `website/blog/CLAUDE.md`, with one for data a sample didn't make up: taken from a source, checked by a script, named in the post.
- **Tests:** `blog-sample-files`, `playground-sample-files`, the drawer in `playground-source-files`, the card's tree in `playground-new-workspace-import`, a post's images in `build-docs-images`. End to end on the dev site: `project-docs/modules-articles/verify/` (`0a`, `card-tree`, `0b`).

### Changed

#### Playground

- **Function names and method names have colours of their own in code.** A name being called (`gear(3)`, `hash01(i)`, `Point(1, 2)`), the name an `fn` defines, and a method called after a dot (`.scale(…)`, `.drawTo(…)`) were the colour of any variable. Each now takes its own: in the editor and a public page's View source, blue for functions and violet for methods (`#1a5fb4` and `#5b4bc4` in the light theme, `#61afef` and `#93a5f5` in the dark); in a post's listings and a sample's code panel, purple and lilac (`#d2a8ff` and `#f0a8ff` on dark, `#8250df` and `#a83dbd` on white). A name that is only read or passed, a parameter, a `let` name and a property (`.width`) are unchanged, and so are keywords (`calc`, `layer`) and layer types (`PathLayer`). VS Code and the docs page already coloured them. The grammar has no node for a call, so the names are found by a pass over the tree and laid over it for the editor (`src/parser/highlight.ts`, `src/parser/editor-parser.ts`); a call node is on the backlog. Colours: `playground/utils/function-name-colours.ts` and `scripts/pathogen-code-css.ts`. Mockups: `project-docs/modules-articles/verify/function-colour/`.
- **A blog sample with several programs draws the program you open.** In a post's embed, opening another program in the file list (the seven of diamonds beside the ace) now shows that program's drawing; before, the preview kept the one drawing the embed came with. Opening a module or a data file leaves the preview on the last program shown, as a workspace's preview stays put when a file is opened. **Open in Playground** is unchanged. The blog build gives the embed each program's drawing by its address (`scripts/lib/sample-files.ts`, `drawings`); the embed checks each one is a program of the sample at an `.svg` on the blog before it fetches it.
- **A blog sample's text shows in the sample's own font file.** A sample's drawing is an SVG, which names a font without carrying it, so a text layer set in a font file the sample brings showed in a fallback font for a reader who didn't have it. The embed now gives its preview the font files the drawing's text names, as `@font-face` rules with the font as data (the preview's frame takes nothing from the network): fetched once, and only when text names them (`playground/utils/sample-text-fonts.ts`). A family loaded by name from Google Fonts isn't covered.
- **The New Workspace page lists a project's files as a tree** (docs/workspace-files.md "A workspace from a project"), for a project folder, a `.zip` and a blog sample: folders first, then files, each by name, in the order the workspace's file tree shows them. A file shows its name under its folder's row, with its whole path on hover; an empty folder says so. Before, each file was listed by its whole path, by kind.

#### Documentation

- **Modules: a module is pictured as a toolbox,** not a workshop (docs/modules.md). A toolbox is where tools are kept, which is what a module is; a workshop is where things are made. "Imported fns draw with your pen" states its rule without the picture. "A module makes things; it doesn't draw" now reads "defines things": a module defines, a program draws.

### Fixed

#### Core

- **A colour in `${}` in a style value is written as a colour.** With `let pink = #ff3d9a;`, `stroke: ${pink};` wrote `stroke="Color(#ff3d9a)"`, the form `log()` shows, which no browser reads as a colour: the stroke wasn't drawn, and nothing said so. It now writes what the bare name writes (`stroke="#ff3d9a"`), for every way a colour is made (a literal, `Color(…)`, a method's result, `Color(CSSVar(…))`, `Color.lightDark(…)`), in a layer's style, a text layer's, a tspan's and a style kept in a variable, alone or inside a longer value. A `var()` the compiler writes for a `Color(CSSVar(…))` is no longer read again as an expression (a variable named like the CSS variable used to be spliced into it). Other values in `${}` are written as before. Found when a blog sample's glow didn't draw (modules-articles friction log, entry 33). Docs: one sentence in `layers.md`, and `color.md`'s "Template Literals" names the exception.

#### Playground

- **Completion inside a selector's quotes lists the file's ids as you type.** Typing `bird.querySelector('#` straight through showed a list of every keyword and none of the SVG file's ids: the `(` opens completion, the older completion source answered with its whole word list, and that list stayed open through the quote and the `#`. The ids showed only after Escape. That source now offers nothing inside a quoted string, where a keyword is just text, so the shared engine's answer (a selector's ids and classes) is what shows. Its check for "inside a string" also skips comments now: an apostrophe in a comment no longer counts as an open quote.
- **The error panel is opaque in the dark theme.** Its red was 60% see-through there, and the code behind it showed through the message.
- **The error panel stays over the editor.** When an error showed as a workspace loaded, the panel could sit to the left, over the file tree: it was placed again only when the editor changed size, and the tree taking its width moves the editor without resizing it.

#### Development

- **`format:samples` formats a program that imports another file.** It took the missing project folder for a refusal and left the file as it was; it now reads the file's imports from its folder.

## [Unreleased] - 2026-12-11 (YAML import)

A program or a module imports a YAML file by a name, as it imports a JSON file: `import shop from "./data/shop.yaml";`. YAML is read by YAML 1.2's rules, and the value is the one the same data in JSON gives, with the same hover, completion and underlines. It works in the CLI, VS Code and the playground, and a workspace holds `.yaml` and `.yml` files. No new built-in names.

### Added

#### Core

- **A YAML file is imported by a name** (docs/data-import.md "YAML"), `.yaml` or `.yml`, without braces and without hints. Its value is what the same data in JSON gives: a mapping is an object with its keys in the file's order, a list is an array, and numbers, strings, `true`, `false` and `null` are read as YAML 1.2 reads them.
  - **YAML 1.2's rules:** `NO` and `yes` are strings, `02134` is the number 2134, `0x0A` and `0o12` are 10, `.inf` is infinity, and a date is a string. A file that asks for 1.1 (`%YAML 1.1`) is a mistake that says what 1.1 reads differently.
  - **What a hand-written file uses:** comments, `|` and `>` blocks, flow lists and mappings, and quoted keys.
  - **Anchors, aliases and merge keys:** `&name`, `*name`, `<<: *defaults` and `<<: [*small, *steel]`. A key beside `<<` wins; of several merges, the first listed wins. Aliases can repeat up to 1,000,000 values in all.
  - **Tags:** `!!str`, `!!int`, `!!float`, `!!bool`, `!!null`, `!!seq` and `!!map`. Any other tag is a mistake that names it.
  - **One value a file:** a second document is a mistake. An empty file, or one with only comments, is `null`. Nesting goes 100 deep.
- **A mistake in a YAML file is named at its line and column, with what to write instead,** then the import that reads it, in the same words on every surface:

  ```text
  data/gears.yaml line 3, col 1: a tab indents this line. YAML indents with spaces.
    imported from main.pathogen line 2
  ```

  docs/data-import.md "Errors" gives the ones met most: a tab, a key out of line, a quote or a bracket never closed, a key written twice, a tag Pathogen doesn't read, an alias with no anchor before it, aliases that add too much, too deep. `with { }` on a YAML file says that a YAML file takes no hints.
- **The message for a file Pathogen can't import names YAML files:** `Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), YAML files (.yaml, .yml), CSV files (.csv, .tsv) and SVG files (.svg).`

#### CLI

- **YAML imports are read from disk** as JSON imports are, up to `--max-data-size` (50 MB unless raised).

#### Language services (VS Code and the playground)

- **Hover** on a YAML import says what it holds, in the words the same data in JSON gets: `data/gears.yaml · an array of 2 objects: name, x, y, radius, teeth`.
- **Completion** offers a YAML file's keys after a dot, the keys a merge copies included. Import-path completion offers `.yaml` and `.yml` files.
- **A key no item has is underlined** with the nearest one: `data/gears.yaml has no key radus. Did you mean radius?`

#### VS Code

- **`.yaml` and `.yml` files are files an import reads.** Editing one (its unsaved text counts) or saving it redraws the preview when its program is shown, and rechecks the open files that import it. A CI workflow that no program reads changes nothing. The `.vsix` carries the `yaml` library.

#### Playground

- **A workspace holds YAML files.** Upload one, bring one in with a project, pick one, or make one with New data file…. Its list is now `.json, .csv, .tsv, .yaml, .geojson, .topojson, .fold`, with "YAML: settings and lists, written for people". A new YAML file starts empty, and `.yml` typed is kept.
- **YAML's colours** in the editor, the read-only viewer (a snapshot's page) and a published page's View source: keys, values by what YAML 1.2 reads them as, comments, anchors, aliases, tags and `<<`, and `|` and `>` blocks. Enter keeps the line's indentation, two more after a key with no value; Tab indents with spaces, as YAML requires; the comment shortcut writes `#`.
- **A YAML file past about 200 KB isn't read on the page** for hover and completion, so typing isn't held up. Hover gives its size, and the program reads it as usual, in the compile worker.
- **A mistake in a YAML file** is marked at its line in the file, and shown in the error panel under the file's name.

#### API

- **A workspace stores `.yaml` and `.yml` files** as data files: saved, loaded, copied and stored by itself as sent, up to 5 MB. The messages that say what a workspace holds list them. The API's bundle carries no YAML library and no reader, which a test checks.

#### Documentation

- **docs/data-import.md:** a "YAML" section (what reads as what, the traps of text without quotes, keys, sharing values, one document and the rest), YAML's rows in "Errors", the playground's rule for a large YAML file, and, in "In each tool", that a large YAML file is slow to read in VS Code and what to do about it.
- **docs/workspace-files.md, docs/modules.md and docs/cli.md** name YAML files in their lists.

#### Development

- **`yaml` 2.9.1 is a dependency.** `src/data/yaml-reader.ts` builds Pathogen values itself, with its own alias count, depth count and messages. `src/data/text-position.ts` counts lines and columns for JSON and YAML alike. The browser bundles take the library's browser build (`scripts/lib/yaml-browser-build.ts`), and `tests/yaml-reader-bundle.test.ts` checks the built bundles.
- **Gates and measurements** in `project-docs/modules/verify/yaml-import/`:
  - YAML's test suite: every file that must be refused is refused, and the valid ones read with the suite's value or are refused on purpose;
  - hostile files, memory, and the page's timings that set its 200 KB rule;
  - the built VS Code extension (`verify-step6-vscode.ts`, 18 checks), including a project full of CI files;
  - one project through all three surfaces and Download workspace (`verify-step7-surfaces.ts`, 40 checks).
- **The tests' stand-in for VS Code** (`tests/fakes/vscode.ts`) keeps each watcher's glob, so a test fires only to the watchers that would see the file.

### Changed

#### Language services (VS Code and the playground)

- **Hover on `import`** says it reads "a data file (JSON, YAML or CSV) or an SVG file by a name" (it said "a data file (JSON)").

### Fixed

#### Language services (VS Code and the playground)

- **Completion after `with {`** on a JSON or SVG file or a module offered the six CSV hints, though none applies. It offers nothing there now.

### Known limits

- **A large YAML file is slow to read in VS Code:** about half a second a MB, 20 to 40 times as long as JSON. While a program that imports it is open, each pause in typing in it waits for that read (docs/data-import.md "In each tool"). Moving the read off VS Code's main thread is on the backlog.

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

## [Unreleased] - 2026-12-02 (font files in a workspace)

A playground workspace holds font files: `.ttf`, `.otf`, `.woff` and `.woff2`, up to 20 MB each. A program or a module loads one with `@font "./fonts/Raleway-Bold.ttf" 700;`, as the CLI and VS Code already load one from a project folder, through the same loader, with the same checks and messages. A style names the font by the file's name, `font-family: Raleway-Bold`, and a new `font-name` warning catches a style that names the font's own name (`Raleway`) instead. The text is set in the font in the preview, in PNG and PDF exports, in thumbnails and in cards; an SVG still names the font without carrying it. Font files travel with every copy of a workspace except a public page's: there, they stay with their owner. One project with two font files and a module with its own `@font` line drew the same paths in the CLI, the built VS Code extension's preview and the playground, and its warning and errors read the same in each (step 7's check, below). The playground and the API are live on pathogen.studio. The CLI, VS Code and library parts aren't released yet: until they are, they reach only people who build from this repository, and the published docs describe five things an installed CLI or extension doesn't have: completion inside `@font "…"`, the `font-name` warning, `--png`'s fonts, the message for a font with an unreadable table, and quoted font-file names. **New built-in names: none.** The new warning code is `font-name`.

### Added

#### Core

- **The `font-name` warning** (docs/path-blocks.md "Naming a font file by the font's own name"). After `@font "./fonts/Raleway-Bold.ttf" 700;`, a style that says `font-family: Raleway` doesn't use the file. It can show Raleway from Google Fonts instead, so the preview looks right while the file goes unused. Now it's a warning at the style's line, in every tool:

  ```text
  font-family: Raleway names the font inside ./fonts/Raleway-Bold.ttf, which styles call Raleway-Bold. Write font-family: Raleway-Bold to use the file.
  ```

  - **No warning when the name is meant:** an `@font` line also loads that family by name (`@font "Raleway";`), or the file's name comes first and `Raleway` is a fallback (`font-family: Raleway-Bold, Raleway`).
  - **Once per place:** a style warns once for each place it's written, however often it runs, and in the file it's written in.
  - **`--strict=font-name` makes it an error.**
  - **A known limit:** the warning knows a font by the names the font gives itself. Raleway-ExtraLight.ttf, cut by Google from the variable font, calls itself "Raleway Thin", so `font-family: Raleway` with that file doesn't warn.
- **A font file named with a dot or a leading digit is named in quotes** (docs/workspace-files.md "Font files"):
  - `Inter.var.woff2` is `font-family: 'Inter.var'`, and `3D-Font.ttf` is `font-family: '3D-Font'`. CSS reads such a name only in quotes, so the compiler puts them back in the SVG: `font-family="'3D-Font'"`.
  - Only a name that starts with a letter or digit and holds nothing but letters, digits, `.`, `-` and `_` gets them.
  - `PathBlock.fromGlyph` and `Font.info` find the file by the quoted name.
  - Written bare, such a name is an error that says how to write it (Changed, below).
- **For library callers:**
  - `checkFontFile` and `FONT_COLLECTION_PROBLEM` (a font file's checks, its messages; `fontFileKind` moved beside them, same name); `fontFileDetails`; `answerFontRequest`;
  - `fontEditsForMoves`, `applyFontEdits` and `fontRefsIn` (the `@font` paths and `font-family` names a rename or a move changes); `familyNameInStyle` and `needsFamilyQuotes`; `formatBytes`; `relativeImportPath`; `styleDeclarationsIn`; `workspaceFileEntryForBytes`, `WORKSPACE_FONT_EXTENSIONS` and `WORKSPACE_FONT_FILE_HINT`;
  - the types `DecodeWoff2`, `FontFileCheck`, `FontDetailsAnswer`, `FontFileDetails`, `FontRequest`, `FontResponse`, `FileFontEdits`, `FontRef`, `FontTextEdit` and `StyleDeclarationSpan`;
  - `FontHost.missingFileHint` and `FontHost.checkFontTables`; `resolveFontsInFiles`'s `families: false` (font files only); `FontBuffer.id`, with `buffer` optional, and `missingFontIds` (the worker keeps fonts by id); `LanguageServiceOptions.projectFileSizes`;
  - `pathogen-lang/node`: `listProjectFontFiles`.

#### CLI

- **`--png` sets text in the fonts the program loads** (docs/cli.md "Output as PNG"), font files and family names alike, as the playground's PNG export does.
  - Before, headless Chrome set a text layer's text in whatever font it found installed under that name, so a project's own font file came out in Times.
  - `--render-gpu`'s PNG takes the same path.
  - The SVG from `--output-svg-file` still only names its fonts.

#### Language services (VS Code and the playground)

- **Completion inside `@font "…"`** lists the project's font files, each with its size: `./fonts/Raleway-Bold.ttf`, `font file · 139 KB`.
  - The path is written from the file being edited, as an import's is.
  - It offers paths only, once what's typed is empty or starts with `./`, `../` or `/`. `@font "Ral` is a family name, completed as before.
  - In the playground, the list opens on its own after `"`, `'` or `/` inside the quotes.
- **Underlines:**
  - the `font-name` warning at the style, with its fix;
  - a bare `font-family: Inter.var;`, with `Write font-family: 'Inter.var';`.

#### VS Code

- **The language server reads each font file's size** when it lists the project, for completion's detail. The preview sets `'Inter.var'` text in its file, and its glyphs draw exactly as the CLI's.

#### Playground

- **Font files in a workspace** (docs/workspace-files.md "Font files"), with the "Aa" icon in the tree and the tabs. A font's tab keeps its extension.
  - **Loaded by the CLI's own loader:** `@font "./fonts/Raleway-Bold.ttf" 700;` in a program or a module reads the workspace's file, with the CLI's checks, its rule for two files loading one family, and its messages. A missing file adds where to add it:

    ```text
    @font file "./fonts/Raleway-Bold.ttf" was not found (looked for fonts/Raleway-Bold.ttf). Add the font file with Upload files…, or drag it onto the tree.
    ```

  - **A font whose tables the font reader can't read stops at its `@font` line, in the CLI's words.** The font worker checks it, not the page. Only a font written straight to the API can be such a font: every way in through the page reads a font whole first.
  - **A font file is read the first time a program uses it,** by its hash, then the browser keeps it. Opening a workspace doesn't wait for its fonts.
  - **Deleting a font file** leaves an error at each `@font` line that loaded it.
- **Adding a font file:**
  - **Ways in:** Upload files… (its picker now offers font files), Upload folder…, a drop on the tree, or a project folder or `.zip` made into a workspace. That page lists each font file after the data files.
  - **Each font is read in a worker and checked as the CLI checks a font it loads,** so a file the CLI would refuse is left out, and the message says why:

    ```text
    Raleway-Heavy.ttf is damaged or incomplete: its tables run past the end of the file.
    Menlo.ttc is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file.
    notes.ttf is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.
    NotoSansSC-Regular.otf: 23.4 MB, more than the 20 MB a font file can be in a workspace.
    ```

  - **A font that passes those checks but whose tables the font reader can't read is left out too,** in the words `@font` uses for it: `Bad.ttf can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.`
  - **A 19.5 MiB font uploads in about 0.45 s,** without stalling the page.
- **Opening a font file shows the font view,** read-only, where the editor would be:
  - its kind and size: `TrueType font · 139 KB · can’t be edited`;
  - a line of sample text set in the font;
  - **Load it**, the `@font` line with the weight the file gives itself, and **Use it in a style**, `font-family: Raleway-Bold; font-weight: 700;`, each with a copy button;
  - the file-name rule;
  - the font's own details, read in a worker: Family, Style (`Bold, weight 700`), Characters (`936: Latin, Cyrillic, Greek`), Version and License.

  The **Load it** line is written from the workspace's top (`./fonts/…`). A 19.5 MiB font's view opens in about 0.4 s, without a stall.
- **The font pickers,** opened by the **Aa** beside an `@font` line or a text layer, list the workspace's font files first, under "In this workspace", then "By family name".
  - **Beside `@font`,** a file shows as `./fonts/Raleway-Bold.ttf · weight 700`. Choosing it writes its path from the file the line is in, and the weight the font gives itself.
  - **Beside a text layer,** choosing a file writes `font-family` and `font-weight` to match. When no line loads the file, it also adds `@font "./fonts/Inconsolata-Regular.ttf" 400;` after the imports, in the same change, so one Undo takes both back. Until then, its row says `· adds its @font line`.
  - **No request to Google Fonts carries a workspace path or a font file's name.**
- **Renaming or moving a font file updates the `@font` lines that name it.**
  - **A rename also updates the `font-family` names that say the old name,** where a style writes it out (`font-family: Raleway-Bold;`), adding quotes when the new name needs them. A name built another way (`${family}`) is yours to change.
  - **Moving a program or a module updates its own `@font` paths,** as it does its imports.
  - **Rename… and Move to… say what will change** (`Updates the @font lines and font-family names in 2 files`), and so does the message after: `Renamed fonts/Raleway-Bold.ttf to Raleway-Heavy.ttf, and updated the @font lines and font-family names in main.pathogen and parts/badge.pathogen.`
  - **Its Undo puts them back.** It refuses, and says why, when a line has been retyped since: `main.pathogen no longer loads "./fonts/Raleway-Heavy.ttf" where it did, so its @font lines were left as they are.`
  - **A project made into a workspace does the same** when a font file's name is changed to fit the name rules, so the project still draws.
- **The text is set in the font everywhere but an SVG:**
  - the preview;
  - PNG export;
  - PDF export, which outlines the text from the font file itself, every character included;
  - the workspace's thumbnail, a snapshot's card, and the cards on Explore and your Workspaces page, including the ones the review screen's Regenerate preview and Set thumbnail make;
  - Export on the snapshots page, from the snapshot's own font file.

  An SVG (SVG export, Copy SVG, a snapshot's SVG, the public page's drawing) names the font without carrying it, as it does a Google family (docs/workspace-files.md "An SVG doesn't carry the font").
- **Everything that carries a workspace carries its font files:**
  - Download workspace, whose `.zip` holds each font byte for byte and compiles in the CLI, and a `.zip` imported back;
  - Copy Workspace;
  - a snapshot, and Start new workspace from it;
  - the review screen, where a font doesn't hold Approve off.

  Copy Debug Info lists each font by name and size: `- fonts/Raleway-Bold.ttf: font file, 139 KB`.
- **On a public page, font files stay with their owner.**
  - **View source** lists each one by name and size, with the note `Font files stay with the workspace’s owner: many fonts’ licenses allow using them, but not handing them out. …`.
  - **Open as new workspace** leaves them out, with a message: `Font files stay with their owner, so this one wasn’t copied:` (or `these weren’t copied:`), then the files. The copy's programs stop at their `@font` line until you add your own copy at the same path.
  - **The API enforces this** (below).
- **Open in Playground brings a blog sample's font file along.**
  - **The samples:** four draw glyphs from Baumans, post27's 07, 08 and 09 (the-swelling-line) and post30's (unified-export). Each now loads `./fonts/Baumans-Regular.ttf`, with a copy of the font beside it and its license. Open in Playground → Create makes a workspace holding the font, and the sample draws.
  - **Before,** all four stopped at `PathBlock.fromGlyph` in the playground.
  - **A font the blog can't serve** gives a message: `Baumans-Regular.ttf couldn’t be fetched, so it wasn’t added (HTTP 404). Programs that load it stop at their @font line.`

#### API

- **Workspaces hold font files** (`.ttf`, `.otf`, `.woff` and `.woff2`): 20 MB each, within the workspace's 50 MB and 20 files.
  - **Stored by itself:** `PUT /workspace/:id/font` takes the font's bytes, read under the 20 MB cap. It checks them with the loader's checks (a `.woff2` file by its header, since the server has no decoder), hashes them as sent and keeps the font's type (`font/ttf`, `font/otf`, `font/woff`, `font/woff2`). A save then names the font by its hash.
  - **Refusals:** `A font file can be at most 20 MB.` (413) and `The file is not a font file: …` (400).
- **A save checks font paths.** A font path sent as text is refused, and so is one whose stored file isn't a font. A `.pathogen` or data path that names a font gets `"data/a.json" names a font file, which only a .ttf, .otf, .woff or .woff2 path can hold.`
- **A font is never sent as text.** Every load, copy, snapshot view and approval source names it by its hash.
- **Visitors never get a font's bytes.** A public workspace's `source.json` lists a font with its size only. The public file route answers a font's hash with `File not found` (404), as it answers any hash the approval doesn't name, so it doesn't confirm which fonts a workspace holds.
- **A copy reads a file over 5 MB by itself,** so copying a workspace of 20 MB fonts stays within a Worker's memory.
- **An admin route counts the stored bytes that nothing names,** workspace by workspace, and `scripts/count-unnamed-files.ts` sums it (`--confirm` for production). The sweep that would delete those bytes stays on the backlog.

#### Documentation

- **docs/workspace-files.md** gains "Font files": adding one, the checks, the file-name rule and its quotes, what an SVG carries, the font view, completion, the pickers, renames, the 20 MB limit and public pages. Its tree, Uploading files, Renaming, Copy Debug Info, Snapshots, Downloading, A workspace from a project and Limits sections gain lines for font files.
- **docs/path-blocks.md** `@font`: a file path reads a workspace's font file in the playground, and completion lists font files in every editor. New: "Naming a font file by the font's own name" (the `font-name` warning), and quotes for a dotted name.
- **docs/projects.md, security.md, exporting.md, publishing.md, fonts.md, debug.md and cli.md:**
  - projects.md: a workspace holds font files, and the `@font` errors gain "A table in the font can't be read";
  - security.md: the playground reads only the workspace's own files, and "Quoted strings" says what the check takes;
  - exporting.md and publishing.md: a font file in exports and on the public page;
  - fonts.md: a workspace's font file is read whole;
  - debug.md: `font-name` among the warning codes;
  - cli.md, "Output as PNG": text in the fonts the program loads.

#### Development

- **New tests:**
  - the engine: `host/font-file-check`, `font-name-warning`, `font-path-completion`, `host/move-fonts`, `font-family-file-names`, `font-details`, `compile-request-held-fonts` and `format-bytes-parity`;
  - the playground: `playground-text-fonts`, `playground-workspace-fonts`, `playground-font-uploads`, `playground-workspace-font-compile`, `playground-font-delivery`, `playground-font-worker`, `playground-font-file-view`, `playground-font-open`, `playground-font-pickers`, `playground-style-block-edits`, `playground-font-import-card` and `playground-sample-fonts`;
  - the blog: `blog-sample-fonts`;
  - the API: `api/workspace-font-files` and `api/unnamed-files`;
  - and additions to 31 existing test files and two helpers (`api/memory-r2`, `host/font-bytes`).
- **Checks on the dev stack,** each in `project-docs/modules/verify/fonts/` with its results:
  - **`step0/verify-step0.ts`:** each raster output before and after the fix, as pictures;
  - **`step3f/verify-3f.ts` (33/33):** a TrueType and a WOFF2 font through everything that carries a workspace, each copy compared by hash, and the `.zip` compiled by the CLI;
  - **`step4f/verify-4f.ts` (27/29):** a workspace font in every output and every approval path. Baumans is stored as `fonts/Roboto.ttf`, so a fallback to Google's Roboto would show. The two failures are the slow pictures of a drawing with a 20 MB font, accepted as they are (Gates, below);
  - **step 5's checks:**
    - `step5a/verify-5a-worker.ts` (4/4);
    - `step5c/verify-5c.ts` (13/13), `step5e/verify-5e.ts` (17/17) and `step5g/verify-5g.ts` (35/35, with font uploads turned on), in both themes, beside the mockups on gallery pages;
    - `step5h/verify-5h.ts` (19/19): the four blog samples through Open in Playground;
    - the review's checks in `step5-review/`: the font view (6/6), the text layer picker (2/2) and quoted file names (6/6);
  - **`step6/verify-6-vscode.mjs` (11/11):** the built `.vsix`'s font session, its webview page under its CSP, and its language server over stdio;
  - **`step7/verify-7-surfaces.ts` (24/24):**
    - the surfaces: one project through the built CLI, the built extension's preview host, webview page and language server (not a running VS Code), and the dev playground, then Download workspace and the CLI;
    - the same paths within 1e-9, and the same words for the `font-name` warning and a missing file's error;
    - a damaged font at its line in the CLI and the playground;
    - the PNGs: the playground's text band differs from the CLI's on 0.7% of its ink, where the CLI's SVG with no fonts differs on 71%;
  - **`step8/verify-8-last-changes.ts` (6/6):** an upload's unreadable font in the `@font` check's words, and a snapshot's WOFF2 font decoded in the font worker for Export.
- **Gates** (a 19.5 MiB test font):
  - **typing** in a program that loads it, TrueType or WOFF2: no long task at all, in a burst or at one key every 350 ms;
  - **opening its font view:** 0.42 s, no long task. **Uploading it:** 0.45 s, no long task;
  - **the first load:** no long task beyond the app's own boot (about 100 ms with no font at all). The first drawing comes 0.8 to 1.1 s after opening, and about 0.1 s later since the playground checks a font's tables (note 114);
  - **the API:** a font of exactly 20 MB is stored, and one byte more is refused before it's checked. The Worker's bundle grew 11.2 KB (194,121 to 205,284 bytes), without the Google Fonts catalog;
  - **PNG export and thumbnails with their fonts embedded:** 17 ms and 8 ms, against 17 ms and 7 ms before;
  - **a picture of a drawing with a 20 MB font, accepted as it is:** the thumbnail's capture, PNG export, a snapshot's card and the crop dialog's previews each take about 0.3–0.4 s on the page per copy (the thumbnail 0.44 s, its tasks up to 0.26 s). An `<img>` sees only fonts inside the SVG, so the whole font goes in. A normal font costs a few ms, and typing is unaffected. Cutting each copy's font down to the characters it uses (HarfBuzz's subsetter) is on the backlog.
- **`deploy-api.yml`** also redeploys the API when `src/host/font-file-check.ts` or `src/font-family-names.ts` change, since the API bundles both.
- **The WOFF2 decoder's IIFE build,** `/vendor/woff2-decompress.iife.js` (build-vendor.ts), for the font worker. `scripts/backfill-approval-svgs.ts` reads a workspace's fonts through its harness, its token kept on the Node side.
- **Tested:**
  - the full suite (10,695 tests);
  - each commit's tree on its own;
  - the semantics audit at step 1: 1,458 programs, 0 changed after its review. The first run's one change was the new warning on post22's sample, fixed in ee7582ef;
  - the 232 stored programs of a read-only production export (2026-11-30), compiled before and after note 112's two fixes and note 114's: 0 changed. None holds a `var()` in a `font-family` or `content` value, and none has a `font-family` string that now gains quotes;
  - `validate:samples`: no errors;
  - a code review of each step, and of notes 112 and 114.
- **Not run:** the hand check of an installed `.vsix` in VS Code, which stays with the release, as for 3b.
- **Notes:**
  - notes 101 to 115 hold the order of file types after 3b (no raster images), the design round, the docs and mockups (v1 and v2) and their answers, the build plan, each step's record, the CSS-function and color-literal fixes, step 7, the two fixes after it, and step 8;
  - note 100 records 3b's pushes;
  - the content reviews are in `reviews/` (`fonts-docs-review.md`, `110-q2-docs-review.md`, `111-step6-docs-review.md` and `114-docs-review.md`);
  - `backlog.md` gains "Fonts in SVG outputs", "Hover on a font's path", "Publishing a workspace with a restricted font", and the untraced pauses of about 60 ms while typing in a large data file.

### Changed

#### Core

- **A bare `font-family` name with a dot or a leading digit** used to be refused with `contains a disallowed token`. Now the message says how to write it:
  - `Style value for "font-family": Inter.var has a dot in it, so it goes in quotes. Write font-family: 'Inter.var';`
  - in a list: `… 3D-Font starts with a digit, so it goes in quotes. Write font-family: '3D-Font', sans-serif;`

  A plain number (`font-family: 12.5`) passes as before.
- **A `font-family` string that reads as a number** (`"1942"`, `"12.5"`, `"12px"`) now goes into the SVG in quotes, `font-family="'1942'"`, as a font file named `1942.ttf` needs. It went in bare before. None of the 232 stored programs has one.

#### Playground

- **`@font` with a file path loads the workspace's font file.**
  - **Before,** it was skipped with a warning that suggested a Google Fonts family, and the text showed in another font.
  - **Now,** a missing file is an error at its line, as in the CLI.
  - **Stored programs:** none of the 232 on pathogen.studio had an `@font` file path (counted 2026-11-30).
- **A program outside a workspace** (a `?state=` link) still can't load a font file. Its message has new words: `@font "./fonts/Raleway-Bold.ttf": a program outside a workspace can't load font files, so this font was skipped. Use the Google Fonts family instead: @font "Raleway" 700;`
- **The upload and import refusal for another kind of file** lists font files: `profile.txt: a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .csv and .tsv) and font files (.ttf, .otf, .woff and .woff2).`
- **Each font goes to the compile worker once,** a Google family's included, not with every compile. The preview adds each font's face once, instead of writing them all again on every compile.

#### API

- **The file routes answer with a file's stored type** (`font/ttf`…), instead of always `text/plain`, and a copy keeps each file's type.

### Fixed

#### Core

- **A variable inside a CSS function's arguments went into the SVG as its bare name** when it came before a comma, or sat inside a color written as a literal, and nothing complained. docs/syntax.md promises variables work anywhere inside a CSS function value:
  - `fill: color-mix(in oklch, v, red);`, `v` a CSSVar, gave `color-mix(in oklch, v, red)`. Now: `color-mix(in oklch, var(--c, #000000), red)`;
  - `fill: color-mix(in oklch, c, white);`, `c` a Color, now gives `color-mix(in oklch, #ff0000, white)`;
  - `fill: oklch(0.5 0.1 alpha);` gave `oklch(0.5 0.1 alpha)`. Now: `oklch(0.5 0.1 0.4)`. So does `rgba(255, alpha, 0, 1)`.

  A relative color's channels (`oklch(from red l c h)`) and `none` stay as written, even in a program with variables named `c` or `l`. None of the 232 stored programs changes.
- **Security: a color written as a literal skipped the style checker.**
  - **What got through:** `fill: rgb(0 0 0 \75\72\6c);` (an escape), `rgb(0 0 0 /* x */)` (a comment), `rgb(@import x)`, `rgb(javascript:x)`, `rgb(0 0 0 ; stroke: red)` and `rgb(0 0 0 <x)` reached the SVG as written, against docs/security.md's contract.
  - **The effect:** each was one attribute and an invalid color, and no harm was found.
  - **Now:** a function color literal is checked like any style value, and still kept exactly as written. Colors as people write them (`oklch(0.5 0.1 120 / 50%)`, `rgb(none 0 0)`, `rgba(0,0,0,.5)`) are unchanged.
- **Security: a hand-typed `var()` could ride a quoted style value.**
  - **What got through:** `font-family: 'a' drop-shadow(2px 2px 4px v) var(--host) 'b';` (or `content:`) compiled with the hand-typed `var(--host)` in the SVG, beside the compiler's own `var()` for `v`. docs/security.md says such a `var()` is refused.
  - **The effect:** Chrome drops such a font-family value whole, so none was found.
  - **Now:** it's refused: `Style value for "font-family" contains a raw var(): use the Pathogen CSSVar() constructor instead.`
- **A quoted name with spaces in a `font-family` list was refused:** `font-family: Arial, "Times New Roman", serif;`, and `'Noto Sans JP', Raleway, sans-serif`. The style checker split the value on spaces, so `"Times` came alone. Now the list is kept as CSS writes it, and reaches the SVG with its quotes escaped: `font-family="Arial, &quot;Times New Roman&quot;, serif"`. The one-string form (`font-family: "Times New Roman, serif";`) worked before and still does.
- **An error in a style value inside a function's return value read "Line 1".** It names the value's own line now.
- **A font file whose tables the font reader can't read stopped the CLI and VS Code with the reader's words alone, with no file or line,** such as `Error: Unsupported GDEF table version.` or `Error: this.font._push is not a function`.
  - **Now** it's an error at its `@font` line in the CLI, VS Code's preview and VS Code's Problems panel: `main.pathogen:1:1: error: @font file "./fonts/Bad.ttf" can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.`
  - **The cost:** a font's tables are read once per session, about 0.1 s for a 10.5 MB font.

#### Playground

- **PNG export, thumbnails and cards set a text layer's text in a fallback serif,** even in a Google Fonts family: an `<img>` sees only the fonts inside the SVG it draws.
  - **Now each embeds the faces its text uses,** only the slices its characters need: PNG export, the workspace's thumbnail and its hero (automatic and Set thumbnail), a snapshot's card, and the review screen's Regenerate preview and Set thumbnail.
  - **The dialogs:** the export dialog's preview and the thumbnail crop dialog's size previews show the same fonts while open.
  - **The snapshots page's Export** fetches the Google families its text names, waiting up to 4 seconds.
  - **An SVG still names the font without carrying it.**
- **Since 2026-11-08, the text layer's "Aa" picker wrote nothing.**
  - **Why:** every change in it (family, weight, size, colors) was dropped. It looked for the block after `${`, and the style opener has been `#{` since then.
  - **Before that,** a write rewrote the whole block with every default the picker showed, and cut a value at its first `}`: `fill: ${ink};` became `${ink`.
  - **Now** only what changed is written, each in its own declaration. A block with a mistake is left alone, with a note under the picker's fields: `This style block has a mistake, so the picker can’t change it. Fix the line its error names first.`
- **A font picker opened before the list of families arrived** stayed empty of families until you typed in it. It fills when they arrive.
- **The `@font` picker offered generic families** (`serif`, `monospace`…), which are errors after `@font`, and beside a path it took the path for a family name, asked Google Fonts for it, and overwrote the path on a pick. Now it offers none, and the **Aa** beside a path opens on the workspace's files with that one chosen.

#### Documentation

- **docs/exporting.md** said an SVG export is "self-contained" and that the dialog's preview is "exactly what downloads". Both were false for a text layer's text, which an SVG names without carrying. Both lines are rewritten.
- **docs/security.md** quoted the preview frame's policy without `font-src data:`. It has it now.
- **The blog's post22 "Architecture" sample** loaded Inconsolata's font file but named the family `Inconsolata` in its style, so its text never used the file. The new `font-name` warning found it. It loads the family by name now: `@font "Inconsolata";`.

## [Unreleased] - 2026-11-30 (data imports: CSV and TSV files)

Phase 3b of the modules work: a program or a module imports a CSV or TSV file by a name, `import cities from "./data/cities.csv";`, and the name holds its rows, each keyed by the header, its numbers already numbers. Hints after the path read a European spreadsheet's semicolons and decimal commas, skip a title, or declare each column's type. It works in the CLI, in VS Code and in the playground. One program that touches each rule of the docs drew the same drawing, path by path, in all three, and a mistake in its CSV file reads the same in each (step 9's check, below). The playground and the API are live on pathogen.studio. The CLI, VS Code and library parts aren't released yet: until they are, they reach only people who build from this repository, and the published docs describe CSV imports that an installed CLI or extension doesn't have. **New built-in names: `String`, `Number`, `Integer` and `Boolean`,** the column types (no program among 1,741, the repository's and the production workspaces', declares any of them).

### Added

#### Core

- **CSV and TSV imports** (docs/data-import.md "CSV and TSV"). `.csv` and `.tsv` files are data files, imported by a name as a JSON file is. Each row is an object keyed by the header's names, in the file's order.
  - **Each column's type is read from its cells** ("How cells are read"): a column of numbers is numbers, a column of `true` and `false` (in any letter case) is true and false, anything else is text. A leading zero (`02134`; `0`, `0.5` and `-0.25` stay numbers) or a whole number of more than 15 digits keeps its column as text, so ZIP codes and long IDs keep their digits.
  - **An empty cell is `null`,** and doesn't count toward its column's type. Only an empty cell is: `N/A` or `-` turns a column of numbers into text.
  - **Quotes** hold the delimiter, line breaks and spaces: `"Oslo, Norway"`; `""` inside them is one quote. Quotes don't change a cell's type.
  - **Spreadsheet leftovers are skipped:** blank lines, rows of empty cells (`,,,,`) and empty, unnamed columns at the end (`name,x,y,,`). Spaces around a cell are dropped.
- **Hints**, after the path: `import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };`. Six hints: `columns`, `header` (default `true`), `delimiter` (`","` for a `.csv` file, a tab for a `.tsv`), `decimal` (`"."`), `skip` (`0`) and `comment` (none). Each value is written out, not a variable. `header: false` without `columns` makes each row a list of its cells. Hints in another order, or a hint given its default, are the same hints: one value. A hint's mistake is an error at the hint, with the nearest name: `delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.`
- **Declared columns:** `columns: [{ key: "name", type: String }, { key: "population", type: Integer }]` reads each listed column as its type, and a cell that doesn't fit stops the import at that cell. A key the header doesn't have (letter case counts) stops the import and lists the header's names. With a header, a column `columns` doesn't list is left out of the rows, so a new copy of the file that adds a column still works.
- **The column types `String`, `Number`, `Integer` and `Boolean`** are built-in values, so a format kept in a module can hold them. They can't be declared as names: `Cannot use Number as a name — it is a built-in column type. Use another name`. Lowercase `string` and `number` stay ordinary names.
- **A format kept in a module:** `export const partsFormat = { delimiter: ";", decimal: "," };` in a module, then `import { partsFormat } from "./formats.pathogen";` and `with partsFormat` (or `with formats.partsFormat`) on each import that uses it. The file is read before the program runs, so the format is read from the module's text: it's written out there, with no other names, calls or `...`, and `with { ...partsFormat, skip: 1 }` is an error. A mistake in it is reported once, at its line in the module. The format is also an ordinary value the program can read.
- **One file imported two ways is two values:** the same CSV imported with other hints, or with and without `columns`, is read once for each.
- **Two log lines** (logs, never warnings, so `--strict` doesn't fail on them): without `columns`, the types the import read, as a declaration ready to paste; with `columns` and a header, the columns it leaves out:

  ```text
  [line 1] data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: [{ key: "name", type: String }, …] }
  [line 1] data/cities.csv: region and notes aren't in columns, so the rows leave them out.
  ```

- **Mistakes say what to do.** A row with a cell too many or too few names its file and line. A header of one column that holds another delimiter gives the hints to add, `decimal: ","` included when the numbers hold commas:

  ```text
  data/prices.csv line 2: 3 cells, but the header has 1. The header is one column, part;price;weight: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.
    imported from main.pathogen line 2
  ```

  A `.csv` file with tabs between its cells is told to rename itself to `.tsv`. A CSV file that isn't UTF-8 adds `In Excel, save it as "CSV UTF-8".`, and a TSV file `In Excel, save it as "CSV UTF-8" and import the .csv file.` Also new: a quote never closed, text after a closing quote, a column with no name or a name twice, a cell that doesn't fit its declared type, and `with` on a JSON file or a module. Each message is in docs/data-import.md "Errors".
- **For library callers:**
  - `csvCellKind`, `defaultHintsOf`, `notUtf8Advice`, `resolveModulesWithoutReadingData`, `recordingHost` and `replayHost`, `answerCompileRequest`, `dataFileReadings` and `answerDataCheck`;
  - the types `CsvHints`, `ResolveModulesWithoutReadingDataResult`, `RecordedAnswer`, `RecordedAnswers`, `RecordedImports`, `CompileRequestOptions`, `FontBuffer`, `WorkerRequest`, `WorkerResponse`, `DataFileReading`, `DataFileReadings`, `DataCheckRequest`, `DataCheckResponse`, `DataCheckResult` and `DataMistake`;
  - `ModuleGraph.dataKeys` (which reading each import is), `notes` (the log lines) and `dataTexts`; `ModuleLoadError.wholeLine` and `formatUses`;
  - the highlight bundle exports `dataFormatOf`, `csvCellKind` and `defaultHintsOf`.

#### CLI

- **A CSV file can be up to 50 MB, as a JSON file can:** about two million short rows, which load in about 2 s without raising Node's memory limit. `--print-logs` prints the two log lines.

#### Language services (VS Code and the playground)

- **Hover** an imported table to see its rows and each column's type as a declaration writes it: `data/cities.csv · 3 rows: name (String), x (Number), y (Number), population (Number), capital (Boolean)`. Then why a column was kept as text (`zip (String): kept as text because line 3 holds 02134, which starts with a zero`), the columns `columns` leaves out, and a one-column header's advice.
- **Completion** offers a row's columns after a dot. Inside `with { … }`: the six hints, each with what it does; after `columns: `, the whole list as read from the file, ready to edit; after a column's `type: `, the four types.
- **Underlines:** `data/cities.csv has no column populaton. Did you mean population?`; `data/cities.csv has a column region, but this import's columns leave it out. Add it to columns.`; a hint's mistake at the hint; a format's mistake on each `with partsFormat` that uses it and at its line in the module. A clause half typed (`with` alone, `with {` never closed) gets a message of its own.

#### VS Code

- **The preview reads each CSV file with its import's hints,** and redraws on an unsaved edit to a CSV file.
- **A data file open in a tab is read from disk, as the CLI reads it, until the tab has unsaved edits.** So a file that isn't UTF-8, opened just to look at it, shows the CLI's error and its advice.

#### Playground

- **CSV and TSV files in a workspace** (docs/workspace-files.md "Data files"), with a sheet icon in the tree, the tabs and the read-only viewer.
  - **Highlighted as a table:** the header bold, and each cell coloured as Pathogen reads it on its own, so `0150` stands out plain among the numbers. In the editor, the cells are split as the first import that reads the file splits them; the read-only viewer uses the extension's defaults.
  - **Checked as you type with the hints of the imports that read it,** so a semicolon file read `with { delimiter: ";" }` isn't underlined as rows with too many cells. Read two ways or more, each mark names the imports whose hints find it: `imported from other.pathogen line 1`. A file that no program or module imports is checked without hints.
- **New data file…** offers `.csv` ("CSV: a table from a spreadsheet") and `.tsv` ("TSV: a table with tabs between cells"); a new one starts empty.
- **Uploads and a project's import** take CSV and TSV files. One that isn't UTF-8 is left out with the import's advice: `cities.csv: isn't UTF-8 text, so it can't be a data file. In Excel, save it as "CSV UTF-8".`
- **Everything that carries a workspace carries them:** Download workspace and a `.zip` imported back, Copy Workspace, a snapshot and Start new workspace from it, the public page's View source and Open as new workspace, the review screen. Copy Debug Info fences a CSV or TSV file as `csv` or `tsv`.

#### API

- **Workspaces hold `.csv` and `.tsv` files,** with every data file's limits: 5 MB each, 50 MB and 20 files in all.

#### Documentation

- **docs/data-import.md** gains "CSV and TSV": How cells are read, Declaring the columns, Hints, A format in a module, the editor's help, and the Errors rows.
- **docs/workspace-files.md, modules.md, syntax.md and cli.md** describe CSV files: the data files' list, New data file…'s entries, the check with each import's hints, uploads' advice, the four types among syntax.md's built-in names, and cli.md's row count.

#### Development

- **New tests:**
  - the reader and the loader: `data-csv-reader`, `data-import-csv-loader`, `data-import-csv-notes`, `data-import-csv-cli`, `data-import-csv-encoding`, `data-import-hints-syntax`, `data-import-hints-read` and `data-column-types`;
  - the editors and VS Code: `data-import-csv-editors`, `data-import-hints-editors`, `data-import-csv-vscode` and `vscode-data-file-texts`;
  - the playground: `playground-compile-off-main-thread`, `playground-data-check`, `playground-csv-language` and `csv-cell-kind`;
  - the API: `api/session-lookup-failure` and `deploy-api-paths`;
  - and additions to 28 existing files.
- **Checks on the dev stack,** each in `project-docs/modules/verify/` with its results:
  - `verify-3b-step4.mjs` (16/16) and `verify-3b-step5.mjs` (6/6), against the built extension;
  - `verify-3b-step6.ts` (13/13) and `verify-3b-step7.ts` (55/55, both themes, beside the mockups on a gallery page);
  - `verify-3b-step8.ts` (30/30): one workspace through every carrier, each copy compared by hash;
  - `verify-3b-step9-surfaces.ts` (15/15): one program through the built CLI, the built extension's preview host and webview page (not a running VS Code), and the dev playground; the same drawing path by path, the CLI's log lines in the playground's console, and a CSV mistake in the same words.
- **Gates:**
  - memory: 50 MB of short rows (2.3 million) loads in about 2 s, the heap at 1.3 GB;
  - typing in a 5.1 MB CSV in the playground: no stall over 100 ms (the longest 62–63 ms; a small file's 0–53 ms);
  - opening, re-colouring and scrolling a 5.1 MB CSV: no stall over 50 ms.
- **`deploy-api.yml`** also redeploys the API when the `src/` files it bundles change (the data extensions, the messages, the workspace rules), checked by `deploy-api-paths`.
- **Tested:**
  - the full suite (10,347 tests in step 9's tree);
  - each build step's tree on its own;
  - the semantics audit at the steps that changed the compiler: 1,741 programs, 0 changed;
  - a code review of each step.
- **Notes:**
  - notes 87 to 100 hold the design round, the mockups (v1 and v2) and their answers, the build plan, each step's record, and step 9;
  - the content reviews are in `reviews/`;
  - `backlog.md` gains showing the log lines in VS Code, and moving the editors' read of a data file to a worker.

### Changed

#### Core

- **The message for a file Pathogen can't import** lists CSV: `…isn't a file Pathogen can import. Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold) and CSV files (.csv, .tsv).`. A spreadsheet's (`.xlsx`, `.xls`, `.ods`, `.numbers`) adds `Save the sheet as CSV.`, and a `.txt` or `.dat` file's `If it's a table, rename it to .csv or .tsv.`

#### Language services

- **Hover and completion name a JSON key's type as a declaration writes it:** `Number`, `String` and `Boolean`, where they said `number`, `string` and `true/false`.

#### Playground

- **Typing in a large data file no longer stalls the editor.** The compile and the editor's check read data files in workers. Two reads stay on the page: typing an import's hints (about 100 ms a pause for a 5 MB CSV), and one read when a program opens after its data file changed. Before, each pause in typing in a data file read it on the page.
- **After an edit to a data file, the check and the redraw each wait about twice as long as their last run took,** 150 ms to a second, so a large file doesn't queue reads it would throw away.
- **The upload and import refusal for another kind of file** lists CSV: `profile.txt: a workspace holds .pathogen files and data files (.json, .geojson, .topojson, .fold, .csv and .tsv).`

### Fixed

#### Playground

- **Since 2026-11-24, in a page that can't start the compile worker,** every data import failed with `Cannot import "./data/gears.json": the file was not loaded.` It works there now. Few pages take this path.

#### API

- **A database error during a sign-in check no longer signs people out.** When the database failed for a moment while checking a session:
  - the check every page makes answered "not signed in" and also dropped the session cookie, so the person was signed out;
  - opening, saving, creating and copying a workspace were refused with `User ID required`, snapshots with `Sign in to save snapshots`, and publishing with `Publishing requires a signed-in account`; claiming anonymous workspaces failed with an error.

  Now the page's check still shows "not signed in" for that page, but keeps the cookie, so the next page is signed in again. Those requests answer 503: `Couldn't check who you are just now. Try again in a moment.` Autosave tries again on its own.
- **Security: while the database failed, a request could be taken as a signed-in person's,** and read, change or delete their workspaces. It's refused now with the same 503, as it is in production when the users table is missing. While the database fails, people who aren't signed in get the 503 too.

## [Unreleased] - 2026-11-27 (data imports: a JSON file by a name)

Phase 3a of the modules work: a program or a module imports a JSON file by a name, `import gears from "./data/gears.json";`, and the name holds the file's data. It works in the CLI, in VS Code, and in the playground, where a workspace now holds data files beside its programs. One program that touches each rule of the docs drew the same drawing, path by path, in all three (step 9's check, below). The playground and the API are live on pathogen.studio. The CLI, VS Code and library parts aren't released yet: until they are, they reach only people who build from this repository, and the published docs describe data imports that an installed CLI or extension doesn't have. No new built-in names.

### Added

#### Core

- **Data imports** (docs/data-import.md). A name without braces imports a data file: `import gears from "./data/gears.json";`. `.json`, `.geojson`, `.topojson` and `.fold` files are read as JSON, and the name holds the file's value: objects (with their keys in the file's order, so a key such as `"2"` stays where the file has it), arrays, numbers, strings, `true`, `false` and `null`.
  - **Imported data is fixed, all the way in.** Giving the name a new value, or changing an array or object inside the data, is an error that says what to do instead: `Cannot change an object inside gears — it comes from data/gears.json, and imported values are fixed. Make new objects: gears.map {|gear| return { ...gear }; }`.
  - **Each data file is read once per compile,** before any module runs, so a module can import data too, and every file that imports it sees the same value.
  - **A JSON mistake** names the data file, its line and column, what was expected where the reading stopped, and each import that read it:

    ```text
    data/gears.json line 3, col 3: expected , or ] after an array item
      imported from main.pathogen line 2
    ```

  - **New errors at the import:** a data file that isn't UTF-8 text, a path with no extension, an extension Pathogen doesn't read, braces or `* as` on a data file. Each is in docs/data-import.md "Errors".
  - Pathogen reads JSON with its own reader, so a mistake reads the same on every surface. A file nested 100,000 levels deep reads fine, and a number too large to hold, such as `1e400`, is an error at its place.
- **For library callers:**
  - `readJson`, `dataFormatOf`, `DATA_EXTENSIONS`, `DEFAULT_MAX_DATA_BYTES`, `megabytes`, `graphForMessage` and `graphFromMessage`, and `WORKSPACE_KINDS_HELD`;
  - the types `DataFile`, `DataFileMessage`, `DataFormat`, `DataValue`, `ImportForm`, `JsonReadResult`, `ModuleGraphMessage` and `ReadOptions`;
  - `ModuleGraph.data`, `resolveModules`' `maxDataBytes` option and `unread` result, and `HostReadResult.text` (a host may answer with text it already holds);
  - in `pathogen-lang/node`: `listProjectDataFiles`, a `maxBytes` option on `readProjectFile` (a larger file answers `too-large` without being read), a `maxDataBytes` option on `resolveEditorModules`, and `EditorModules.unread`;
  - the highlight bundle exports `workspaceFileKind`.

#### CLI

- **A data file can be up to 50 MB;** `--max-data-size=<MB>` raises that. A larger file stops at its import line, before it's read, so a file of several gigabytes stops with this message rather than running out of memory: `import file "./data/trips.json" is 82 MB, more than the 50 MB a data file can be. To read it anyway, pass --max-data-size=100 (in VS Code, the pathogen.maxDataSize setting).`

#### Language services (VS Code and the playground)

- **Hover** an imported name to see what it holds: `data/gears.json · an array of 2 objects: name, x, y, radius, teeth`.
- **Completion** offers an object's keys after a dot: after `gears[0].`, after a loop over the array (`gear.`), after `let first = gears[0];`, and in a `.map` block. A key that needs brackets, such as `length` or `Population (2020)`, is offered in its bracket form.
- **A key no item has** gets a warning with the nearest key: `data/gears.json has no key radus. Did you mean radius?`. A key that only some items have doesn't.
- **Import paths:** a name alone is offered data files; braces and `* as` are offered modules.
- **Rename** (F2) on a data import's name renames it in the file: the name is the file's own.

#### VS Code

- **Data imports work as in the CLI,** up to 50 MB. The new `pathogen.maxDataSize` setting, the extension's first, raises that.
- **Editing a data file, saved or not,** redraws the preview when its program is shown, and rechecks the open files that import it. Fixing a broken data file rechecks them too. JSON files no program reads, such as `package.json`, are left alone.

#### Playground

- **Data files in a workspace** (docs/workspace-files.md "Data files"). They show in the tree and in tabs with a braces icon, and keep their extension. In the editor:
  - JSON is highlighted, and a mistake is underlined as you type; hover the mark to read it, and a screen reader hears it;
  - a file written on long lines, such as a minified one, is shown plain;
  - Format Document is off ("It formats Pathogen code").

  A data file is never a program: it isn't in the program list, and it can't be set as the main. Renaming or moving one updates the imports that name it, as for a module.
- **New data file…,** in the tree's + menu and a folder's menu, opens a dialog with one field: the name, with the extension after it as a dropdown. A new file starts as `{}`.
- **Programs redraw** when a data file they read changes. A JSON mistake shows in the error panel under the data file's name, at its line, with the import that read it.
- **Uploads and a project's import** take data files. Anything else is left out, and the message says why: `profile.txt: a workspace holds .pathogen files and data files (.json, .geojson, .topojson and .fold).` The import's page lists the data files after the modules.
- **Limits:** a data file can be up to 5 MB, and a workspace up to 50 MB and 20 files, data files included. A larger file is left out of an upload or an import, with its size. An upload or an import that would take the workspace past 50 MB adds nothing, and says so (docs/workspace-files.md "Limits" quotes each message).
- **Everything that carries a workspace carries its data files:**
  - Download workspace, and a `.zip` imported back;
  - Copy Workspace;
  - a snapshot, and Start new workspace from it;
  - Open as new workspace from a public page.

  View source on a public page, the snapshots page and the review screen list data files with the braces, their JSON highlighted. Copy Debug Info includes the data files the program reads, with their size and first 20 lines.

#### API

- **Workspaces hold data files** (`.json`, `.geojson`, `.topojson`, `.fold`): 5 MB each, 50 MB and 20 files in all.
- **No request holds a whole workspace's data.** A load, a viewer's or a copy's answer carries every `.pathogen` text and up to 2 MB of data text. Any other data file comes as `{ sha256, size, deferred: true }`, read by its hash:
  - the owner, through `GET /workspace/:id/file/:sha256`;
  - anyone, for an approved workspace, through the new `GET /approval-source/:id/file/:sha256`;
  - the owner, for a snapshot, through the new `GET /snapshot/:sid/file/:sha256`.

  The site's `source.json` for a public page (served by the Pages worker) names its `workspaceId` for this.
- **`PUT /workspace/:id/file`** (new) stores one file's text (owner only, UTF-8, up to 5 MB) and answers its hash. A save then names the file by that hash, so large files go up one at a time.
- **Request bodies have a cap:** 24 MB for a create or a save, 5 MB for one file. Past it, a 413 says how to send large files.

#### Documentation

- **docs/data-import.md** is new.
- **docs/modules.md, cli.md, projects.md and workspace-files.md** describe data files:
  - cli.md has a new "Data files" section;
  - workspace-files.md covers Data files, uploads, New data file…, the limits, errors, Copy Debug Info, downloads and imports;
  - its "Limits" section quotes the three 50 MB refusals: a save's, an upload's and an import's.

#### Development

- **New tests:**
  - `data-json-reader`, `data-import-syntax`, `data-import-loader`, `data-import-runtime`, `data-import-cli`, `data-import-editors`, `data-import-vscode` and `data-import-graph-message`;
  - `api/workspace-data-files`;
  - `playground-deferred-files`, `playground-editor-data-file`, `playground-new-data-file-dialog`, `playground-save-limits` and `playground-workspace-create`;
  - and additions to 26 existing files.
- **Checks on the dev stack,** each in `project-docs/modules/verify/` with its results:
  - `verify-3a-api-limits.ts` (5/5, through the real Worker runtime);
  - `verify-3a-step4.mjs` (15/15, the built extension's pieces);
  - `verify-3a-step6.ts` (11/11) and `verify-3a-step7.ts` (34/34, both themes);
  - `verify-3a-step8a.ts` to `8e.ts` (23, 5, 11, 7 and 12 checks), the last taking one workspace through every carrier and comparing each copy by hash;
  - `verify-3a-step9-surfaces.ts` (14/14): one program through the built CLI, the built extension's preview host and webview page (not a running VS Code), and the dev playground, the same drawing path by path, and a JSON mistake in the same words.
- **Gates:**
  - the memory gate: 57 MB of records read in 0.7 s into 360 MB; the worst shape, 6.5 million tiny objects, needs 1.45 GB, under Node's default limit;
  - typing beside 50 MB of data costs under 1 ms a keystroke, down from 137 ms;
  - checking a file that reads 500,000 records costs 1 ms, down from 95 ms.
- **`project-docs/modules/mockups-bbwp.ts`** builds a gallery page for each mockup set (every state, light and dark), so 3a's mockups and 2f's and 2g's reach the BBWP gallery.
- **Tested:**
  - the full suite (9,926 tests in step 9's tree);
  - each build step's tree on its own;
  - the semantics audit at steps 1 to 3, the steps that changed the compiler: 1,502 programs, 0 changed;
  - a code review of each step.
- **Notes:**
  - note 71 records that dev's data finished converting to today's workspace format: 397 records, 0 errors;
  - notes 72 to 86 hold the design round, the mockups (v1 to v3) and their answers, the build plan, each step's record, the pushes, and step 9;
  - the content reviews are in `reviews/`;
  - `backlog.md` gains the release (npm and the VS Code extension), keeps the sweep of stored files nothing names there by choice, and holds text imports (`.txt`), which wait for regular expressions.

### Changed

#### Core

- **Changing an object or an array inside any imported value,** a module's too, has its own message ("Cannot change an object inside …", "Cannot change an array inside …"). Before, changing `rows[0]` advised copying `rows`, which doesn't help: the copy holds the same items. `docs/modules.md` adds that copying is one level deep.
- **The import messages follow the path and the form:**
  - a module imported by a name gets "…Pathogen has no default export…" at the path; before, it was a parse error that stopped the editors' checks for the whole file;
  - another extension reads "…isn't a file Pathogen can import. Imports read .pathogen modules and JSON files (.json, .geojson, .topojson, .fold).", in place of "…isn't a .pathogen file. Only .pathogen files can be imported."

#### Playground

- **A save past a limit says why in the error panel.** The save status reads "Not saved", and the error panel says why under the file's name, until it fits again: `Not saved: 5.4 MB, more than the 5 MB a data file can be in a workspace. Your edits stay in the editor.` That includes a `.pathogen` file over 1 MB, whose message used to be in the save status.
- **The read-only viewer highlights `pathogen.json` as JSON;** before, it highlighted it as Pathogen.
- **A project's import says "A workspace can hold at most …",** as every other limit message does.

#### API

- **A load can answer with deferred files** (above). The playground reads them. Browsers check the site's code on every load, so a page loaded after the push runs code that knows them; a tab left open from before keeps its old code until it's reloaded.

### Fixed

#### Playground

- **The error panel no longer lists a data key's warning as an error.** Since 2026-11-24, when a program failed to compile, a key no item has (an editor underline) also showed in the panel, counted among the errors. The panel holds errors only now. Found by step 9's check.
- **Between the first push (steps 1 to 7, 2026-11-24) and step 8's (2026-11-25),** some of 3a didn't work yet. Step 8's push fixed it:
  - uploads and a project's import refused data files, though the docs said they took them;
  - a data file that didn't fit in the 2 MB of data a load carries came without its text, so the review screen compiled it as empty and could approve the wrong drawing;
  - Make public on the Workspaces page refused a workspace whose main imports such a file;
  - View source, the snapshots page and Open as new workspace couldn't read such a file.

#### Documentation

- **docs/syntax.md:** `.empty()`, on a string or an array, and a string's `.includes()` return `true` or `false`, not `1` or `0` as the page said. So does a comparison, such as `5 > 3`.

## [Unreleased] - 2026-11-23 (workspaces are read in one format)

Housekeeping after phase 2's storage migration: the API stops reading workspaces in the format from before phase 2 (replaced on 2026-11-17), after a read-only check of production found none left. Nothing changes for anyone using the site. The site and the API both deployed.

### Changed

#### API

- **Only today's workspace format is read.** A workspace, approval, review entry or snapshot stored the old way (one `code` string, with no list of files) is refused (a 500) with a message ending "…stored in a format from before 17 November 2026 that the site no longer reads. Nothing was changed." It's never written over. Production has none: the migration rewrote all of them on 2026-11-17, and today's check found all 228 records in today's format. The branches that read them are gone from loading, copying, saving, reviewing, approving and snapshots, and from the public page's source. A request may still send one `code` string; it's stored in today's format, as before.
- **Admin lists and actions work on any record.** The Approved, Featured, Flagged and Rejected lists, and an admin's flag, unflag and unpublish, take a record's hash in a way that can't fail. A record the API can't read shows with no hash, and the reason is logged. Without this, one stray old record would have failed the Approved, Featured or Flagged list, and lost its owner and flags in the Rejected list. It would also have stopped a flag, unflag or unpublish halfway: the record changed, the public index and history not, and a 500.

#### Development

- **The migration script reads both formats itself** (`readEitherShape` in `scripts/lib/workspace-files-migration.ts`), so an old backup can still be migrated, and it still checks each result against the API's own reader. Local dev data is being converted with it (backups in `tmp/kv-backups/files-dev-2026-11-23`); that isn't part of the push.
- **The production check** (approved first, read-only):
  - **the migration's dry run:** 228 records, all in today's format, 0 errors;
  - **the export of every workspace's files:** 223 files read from storage, and one reported missing that was there (see Fixed);
  - **the built-in name check over them:** only the one program already known to declare `GridPatternType`.
- **Tested:**
  - the full suite (9,566 tests) and the API tests (306);
  - one code review, its two should-fix findings taken (`reviews/storage-old-reader-code-review.md`);
  - against the dev API running this code: `verify-2g.ts` (40 of 40), and an unconverted dev record refused with the message;
  - on the live site: every approved workspace's source before and after the deploy (20 of 20), and every detail page linked from `/explore` with its `source.json` (20 of 20).
- **Notes:**
  - note 71 records the plan, the answers and the check. The sweep of stored files nothing names stays on the backlog by choice: it would save very little today, and it's the only step that deletes data;
  - note 70 records that 2g shipped (`c752a015`), live in about two minutes, with `check-live-2g.ts` 7 of 7 on pathogen.studio and the hand check;
  - `backlog.md` marks the reader done and keeps the sweep, with the 2026-11-23 answer;
  - `reviews/storage-changelog-review.md` records this entry's review.

### Fixed

#### Development

- **`scripts/export-workspace-sources.ts` no longer reports a file as missing when a read just failed.** It counted any failed read as "not in R2": in today's check, one file was reported missing that was there and intact. It now retries twice, and says "couldn't be read" unless storage itself answers that the file doesn't exist.

## [Unreleased] - 2026-11-23 (download a workspace, or make one from a project)

Phase 2g of the multi-file work: a workspace can leave the playground as a project folder, and a project folder can come in as a workspace. Export, Copy SVG and Snapshot say which program they take. The playground only: no API change and no new built-in names.

### Added

#### Playground

- **Download workspace**, in the workspace's ⋮ menu under Copy Workspace, saves a `.zip` of the workspace as a project folder, and the menu says "Downloaded Gear-studies.zip". The `.zip` and its one folder take the workspace's name, changed to fit the name rules ("Gear studies" saves `Gear-studies.zip`). The folder holds `pathogen.json`, every file as the editor holds it (edits not saved yet included), and the empty folders. Unzipped, when the main is a program, `pathogen-lang Gear-studies` compiles it, and VS Code lists the same programs in the same order. It's in the menu of your own workspaces only, and stays there when the workspace has no program.
- **A workspace from a project.** The New Workspace page has a new section, **Or import a project**: Choose folder…, Choose .zip…, or a folder or `.zip` dropped on it. A touch screen offers Choose .zip… only. Before you create the workspace, the page lists the programs (the main marked), the modules, the names changed, and what isn't added and why. The name is filled in from the folder or the `.zip`.
  - The program list comes from the project's `pathogen.json`; programs it doesn't list join the end. Without a `pathogen.json`, the page shows the one the workspace will write, with `main.pathogen` as the main, or else the first program in order of their paths. A project of modules only comes in with no main, and the page says so.
  - A `pathogen.json` that can't be read stops the import with the CLI's own message. An `entryPoints` entry naming a missing file, a module, or a file left out is taken out of the list, and the page says so. An entry that differs from its file only in letter case finds the file.
  - Names that break the name rules are changed to fit, and the imports and `entryPoints` entries that name them change with them. Two file or folder names that would then be the same, or differ only in letter case, get a number as Keep both gives one (`gears-2.pathogen`, `parts-2/`), and their imports follow.
  - A project of more than 20 `.pathogen` files, not counting what's left out, adds nothing. What's left out is what an upload leaves out; names that start with a dot, such as `.git/`, and macOS's `__MACOSX` folder are left out without a mention.
  - A `.zip` is read in pieces, so a large one isn't loaded whole, and only its `pathogen.json` and `.pathogen` files are read. Zips made by the `zip` command (Linux and macOS) and by macOS's `ditto`, which Finder's Compress uses, are read, zip64 ones too; so are paths written with backslashes and names in an older encoding. An encrypted file, or one compressed another way, is listed under "Not added".
  - New messages: a file that isn't a `.zip`, or a damaged, cut-short or split one, is refused ("This .zip can't be read, so nothing was added: …"); dropping two things at once says "Drop one project folder, or one .zip."; a path a `.zip` holds twice brings in the last copy, and the page says so.

#### Documentation

- `docs/workspace-files.md`: two new sections, "Downloading a workspace" and "A workspace from a project"; the intro's pointer to them, in place of the "Not yet" note; a sentence in "A new workspace"; the Download workspace bullet in "Snapshots, copies and publishing"; the Export/Copy SVG/Snapshot bullet; the "Uploading files" advice for project folders, which now points to the import; and the "Limits" paragraph. `projects.md` ("In each tool") and `snapshots.md` gain a sentence each, `exporting.md` a paragraph.

#### Development

- **Tests:** `tests/zip.test.ts` (23: zips made by Info-ZIP's `zip`, with and without zip64 fields, and by macOS's `ditto`, in `tests/fixtures/zips/` from `make-fixtures.ts`; zips built byte by byte for the other shapes and the damaged ones; the writer checked by `unzip -t`), `tests/project-import.test.ts` (34, every plan also passed through the server's own manifest check), `tests/workspace-download.test.ts` (6: unzipped, the CLI compiles the folder to exactly what the project it came from gives, and VS Code's program list matches), `tests/playground-new-workspace-import.test.ts` (15) and `tests/playground-2g-menu-and-names.test.ts` (7).
- **`project-docs/modules/verify/verify-2g.ts`**: 40 checks on the dev server, signed in, in both themes, with screenshots in `verify/2g/`.
- **Code:** `playground/services/zip.ts`, `project-import.ts` and `workspace-download.ts` are new. `uploads.ts` now exports its left-out reasons (`kindReason`, `tooLargeReason`) and `withoutName` for the import. A new store key, `programNames`, carries the names the chip shows.
- **Tested:** the full suite (9,568 tests); one code review and a recheck: the must-fix, the four should-fixes in code and the recheck's one taken, the test gaps where the page can reach them, seven nits left as they are (`reviews/phase-2g-build-code-review.md`); `verify-2g.ts`, 40 of 40.
- **Notes:** note 70 records the build and ten decisions it made that the notes and docs didn't settle, among them reading `.zip` files with the browser's own `DecompressionStream` instead of a new dependency. `reviews/phase-2g-docs-review.md` and `reviews/phase-2g-changelog-review.md` record the docs' and this entry's reviews.

### Changed

#### Playground

- **Export, Copy SVG and Snapshot name the program** they take, in a workspace of more than one program: the Export dialog's title reads `Export try-sizes`, Copy SVG's line in the menu `The program shown: try-sizes`, and the Snapshot panel `Of try-sizes, the program shown`. With one program, nothing changes.

### Fixed

#### Playground

- **The New Workspace page's name field escapes quotes.** It escaped `<`, `>` and `&` but not `"`, so a name holding a quote could end the field's value and add code that runs on the page. Three things fill that name: a link that opens code in a new workspace (its title), Open as new workspace (someone else's public workspace's name), and now a picked folder or `.zip`. A link is the worst of them, since anyone can send one, and it was open on the live site until this push. Found in 2g's code review; the other escape helpers that write into attributes already escaped quotes.

## [Unreleased] - 2026-11-23 (the playground's code is checked on every load)

Three small changes after the VS Code preview work: browsers check the site's code on every load, a test pins an earlier fix to admin actions, and the website's tests run without a blog build.

### Added

#### Development

- **`tests/api/admin-writes-keep-saves.test.ts`** lands an owner's save while an admin approves or requeues a workspace, and checks that the save is kept. It pins the phase 2 audit's "Admin writes can lose a code save", fixed in storage step 3 (80f193f8, 2026-11-08): each write re-reads the workspace and applies only its own change. KV has no compare-and-swap, so there is still a moment between the read and the write.
- **`tests/pages-asset-cache.test.ts`** checks that code files (`.js`, `.mjs`, `.css`, `.json`, `.wasm`, `.map`, in any case) get `private, no-cache` and keep their ETag. It also checks that the request reaches Pages unchanged, that a 304 stays a 304, and that images, fonts and four HTML routes (the playground's shell, `/docs`, `/blog` and a post) keep Pages' header.
- **Tested:** the full suite (9,483 tests); one code review, 3 of its 6 findings taken (more file types, the HTML and request checks, the requeue test checked against the old write); the headers and a 304 on the live site after the push.
- **Notes:**
  - note 66 records the choice to push 2f as it was, before this fix;
  - `backlog.md` marks the admin fix, records the cached-code item, and adds two follow-ups from 2f;
  - note 65 records that 2f shipped, and this batch;
  - `reviews/fixes-batch-2026-11-23-code-review.md` and `fixes-batch-2026-11-23-changelog-review.md` record the reviews;
  - notes 67 to 69 hold the design for phase 2g, exporting and importing a project. They cover a **Download workspace** item in the workspace's menu, a new workspace from a project folder or a `.zip`, and Export, Copy SVG and Snapshot naming the program they take, with the approved mockups (`mockups-2g-project/` and `mockups-2g-project-v2/`). Nothing of 2g is built yet. Two of its answers went on the backlog: a program picker in the Export modal, and Download workspace on a public page.

### Fixed

#### Playground

- **Browsers check the site's code on every load.** The site used to let browsers keep its JavaScript and CSS for up to 4 hours without checking. A visitor who came back within those hours, just after an update, could run some files from before it and some from after, and a workspace could fail to open. The playground's code, the site's other scripts and styles, and the data, WebAssembly and source-map files they load now come with `Cache-Control: private, no-cache`. Browsers keep them but ask each time, and a file that hasn't changed isn't downloaded again. Each load makes one small check per file. Checked on pathogen.studio after the push: the files come back `private, no-cache`, and an unchanged file answers 304 Not Modified. Cloudflare's servers no longer keep their own copy of these files (`cf-cache-status: BYPASS`), so each check is answered by Pages.

#### API

- **An admin's action no longer undoes an owner's save.** Approve, requeue, unpublish, flag and unflag wrote back the whole workspace as they had read it, so a save made in between was lost. Fixed with phase 2 (80f193f8), live since 2026-11-17, and not recorded then.

#### Development

- **The Pages worker's tests run in a fresh checkout.** Without the blog's generated data (`npm run build:blog`), `vitest.config.ts` uses a stand-in (`tests/fakes/blog-data.ts`), so `pages-card-images`, `pages-detail-source` and `pages-asset-cache` no longer fail there.

## [Unreleased] - 2026-11-23 (the VS Code preview shows a project's programs)

Phase 2f of the multi-file work: VS Code's preview works like the playground's. It shows the program you choose in a project, and a program chip beside the zoom controls chooses it. Not released yet: VS Code users build the extension from this repository.

### Added

#### Core

- **For library callers:**
  - `readProjectMain` (`pathogen-lang/node`) reads and checks a project folder's main as the CLI's folder compile does, with the CLI's messages;
  - `pathogen-lang/pan-zoom` registers `<program-chip>` beside `<pathogen-zoom-pill>`, and exports `registerProgramChip`, `DEFAULT_BADGE_TITLE` and the types `ProgramChipElement` and `ProgramChipItem`. The chip's colors fall back to VS Code's theme when the playground's aren't there.
- **No new built-in names.** 2f adds no keywords, standard-library functions, constructors, enums or namespaces.

#### VS Code

- **In a project with a main,** the preview stays on the program you choose while you move between the project's files (docs/projects.md "The preview in VS Code"). That's a project whose `pathogen.json` has `entryPoints`, or one with a `main.pathogen` beside its `pathogen.json`.
  - **The preview button chooses what's shown.** From a program's tab, it shows that program; from a module's tab, it shows the program chosen in that project, the main at first.
  - **Editing a module redraws the program shown,** so you can change a module and watch a program that uses it. Before, a module's preview was empty.
  - **Each project keeps its own choice** while the preview is open. A file in another project shows that project's choice; a file without a main shows itself. The next preview starts from the tab you open it from.
  - **If the program shown is deleted, or becomes a module,** the preview goes back to the main. If you rename or move it in VS Code, the preview follows it; renamed or moved outside VS Code, it counts as deleted.
  - **If the main can't be shown,** the preview says why in the CLI's words. You can still choose another program.
- **The program chip,** beside the zoom controls, names the program shown when the list has more than one program. Click it for the **program list**; a check marks the program shown, and choosing another shows it. The list holds:
  - the main, then the other programs in `entryPoints`' order, each with a small drawing, its name and its path;
  - a program `pathogen.json` doesn't list, while you're editing it or it's shown, marked "not in pathogen.json";
  - a dot on each program that uses the file you're editing, and on that file if it's a program, while it isn't the one shown;
  - a main that can't be shown, saying "Not found", or "A module now, so it can't draw as the main".

  When another program has an error, the chip shows a red dot, and that program's row says where it failed. A program too detailed for its small drawing gets a blank tile; hover it to see "Too detailed to draw this small". The small drawings are made on a thread of their own, so a slow program never holds up the preview or the editor. Hover a row and click **Open in the editor** to open its file without changing the preview.
- **Without a main,** the preview works as before: it shows the file you're editing, and a module's preview is empty. That's a file with no `pathogen.json` in its folder or above, or one whose `pathogen.json` has no `entryPoints` and no `main.pathogen` beside it (a `{}` that only marks the project folder), or has an error.

#### Documentation

- **docs/projects.md:**
  - a new section, "The preview in VS Code";
  - its VS Code bullet under "In each tool" points to the new section;
  - under `pathogen.json`, `{}` and `{ "entryPoints": ["main.pathogen"] }` now "name the same main", with a note that the VS Code preview treats a `{}` with no `main.pathogen` beside it as a project without a main.
- **docs/modules.md:** the VS Code preview bullet under "In each tool" says what the preview shows with and without a main.

#### Development

- **New tests,** each named for what it covers:
  - `tests/node-project-main.test.ts`
  - `tests/vscode-preview-programs.test.ts`
  - `tests/vscode-program-drawing.test.ts`
  - `tests/vscode-preview-drawings.test.ts`
  - `tests/vscode-programs-thread.test.ts`
- **`tests/vscode-preview-parity.test.ts`** pins each playground rule the extension copies (it can't import them) to its original.
- **`tests/vscode-preview-panel.test.ts`** drives the preview panel's VS Code code against a stand-in for VS Code (`tests/fakes/vscode.ts`, which `vitest.config.ts` aliases as `vscode`).
- **Updated tests:** `tests/playground-program-chip.test.ts` (the chip from `src/ui`, its note, `popover-only`, badge title and height) and `tests/vscode-preview-modules.test.ts` (one spelling for a deleted file's path).
- **The tests that need builds** (`vscode-preview-panel`, `vscode-programs-thread`) skip by name in a tree without them, such as a fresh checkout.
- **`project-docs/modules/verify/verify-2f-preview.mjs`** checks the shipped extension code and the real preview page under its security policy, in Dark and Light Modern.
- **`project-docs/modules/verify/shoot-2f-chip-height.ts`** measures and shoots the zoom controls and the chip on both surfaces.
- **Moved:**
  - The playground's program chip moved from `playground/components/program-chip.ts` and its `.css` to `src/ui/program-chip.ts`. The playground loads it with the pan-zoom bundle and looks and works as before.
  - The CLI's folder compile checks the main through `readProjectMain`. Its behavior and messages are unchanged.
- **`packages/vscode-pathogen/CLAUDE.md`** lists the new files and tests.
- **Tested:**
  - the full suite (9,463 tests);
  - `verify-2f-preview.mjs`, 26 of 26 checks;
  - the playground's chip checks from 2d (steps 5a, 5b and 9b), against the moved chip;
  - one code review, whose six fixes are in;
  - the installed `.vsix`, checked by hand in VS Code.
- **Notes:**
  - note 65 records where the modules effort stands after phase 2;
  - note 66 has 2f's design, the design decisions and the build;
  - `mockups-2f-vscode-chip/` holds the approved mockup;
  - `reviews/phase-2f-docs-review.md`, `phase-2f-code-review.md` and `phase-2f-changelog-review.md` record the three reviews.

### Changed

#### VS Code

- **The preview's title names the program it shows,** such as `Preview poster.pathogen`. It still says "Pathogen Preview" when there's no program to name: a project whose `entryPoints` is empty or names a file twice.
- **The zoom controls are their full height,** 34 px, as in the playground. The preview page's own styles had taken their padding, leaving them 28 px.

#### Playground

- **The program chip is the zoom controls' height,** 34 px rather than 30, in the playground and in VS Code. Its open and focus rings are drawn inside it, so it never stands taller than the zoom controls beside it.

## [Unreleased] - 2026-11-16 (a workspace holds several files)

Phase 2 of the multi-file playground, live on pathogen.studio since 2026-11-17. Everything saved before then moved to the new storage that day (workspaces, approvals, the review queues and snapshots), and older approvals got their card images on 2026-11-21 (see Development, below).

### Added

#### Core

- **For library callers:**
  - `createMemoryProjectHost`, a project held in memory, as a workspace is;
  - `importEditsForMoves`, `applyImportEdits` and `pathAfterMoves`, the edits that keep every import reaching the same file when files move;
  - the workspace rules the server shares: `checkWorkspaceManifest`, `workspaceContentHash`, `workspaceFileEntry`, `workspaceFileKind`, `isJustMainWorkspace`, `WORKSPACE_LIMITS`, `WORKSPACE_MAIN_FILE`, `workspaceNameProblem`, `workspacePathProblem`, and `workspaceProjectFileText`, the one writer of `pathogen.json`.
  - The highlight bundle exports `isModuleSource` and `workspaceProjectFileText`.
- **No new built-in names.** Phase 2 adds no keywords, standard-library functions, constructors, enums or namespaces, so the reserved-name list is unchanged.

#### Playground

- **A workspace holds several files, like a project folder:** programs, modules (files that start with `module;`) and folders, with a `pathogen.json` the workspace writes itself. `import` works as in the CLI and VS Code: `./` and `../` start at the importing file's folder, and `/` at the top of the workspace.
  - **The preview compiles the program it shows with every file it imports,** and loads `@font` from each of them. Editing a module redraws the programs that import it.
  - **Completion, hover, parameter hints and go-to-definition** read the imported files. Inside an import's quotes, the editor lists the workspace's modules; typing `"` or `/` there opens the list.
  - **Limits:** 20 files (`pathogen.json` doesn't count), 1 MB a file, folders 8 deep, 100 characters a name and 255 a path.
  - **Names** use ASCII letters, digits, `-`, `_` and `.`, and start with a letter or a digit. Windows' reserved names (`con`, `aux`, `nul`, …) can't be used. Two names in one folder must differ by more than letter case. `pathogen.json` is reserved in every folder.
  - An unsaved scratch buffer is still one program, and an `import` there is an error.
- **The file tree, beside the editor.** **Files**, before Console in the breadcrumb, shows and hides it.
  - Folders come first, then files. The main has a `main` badge, unless it's `main.pathogen`.
  - `pathogen.json` comes last, with a lock. It opens read-only, written from the program list; typing in it shows a tip.
  - A click opens a file in a tab and leaves the preview alone. The keyboard follows the tree pattern: one Tab stop, the arrow keys, Home and End.
- **Tabs, one per open file,** each keeping its own undo history and scroll position.
  - A tab's label leaves out `.pathogen`, and adds the folder when two open files share a name. The × or a middle-click closes it.
  - The breadcrumb names the open file with its folder.
  - **Closing every tab** leads to the editor's zero-state. It offers **Open <main>**, and **Show files** when the tree is hidden. With no program, it says "No program yet" or "No files yet", why nothing draws, and offers **New program**.
- **Making files and folders.** The tree's **+** offers New program, New module, New folder, Upload files… and Upload folder….
  - Its first line says where they go: the folder last selected in the tree, else the folder of the file you're editing, else the top.
  - The name field checks the name as you type and says why one can't be used. A slash makes folders (`shapes/star`).
  - A new module starts with `module;` and `// Export fns, consts and enums here, for other files to import.`
- **Each file's and folder's own menu,** from its ⋮, a right-click, Shift+F10 or the menu key:
  - a program: Set as main, Duplicate, Rename…, Move to…, Delete…;
  - a module: Duplicate, Rename…, Move to…, Delete…;
  - a folder: the + menu's items, for that folder, then Rename…, Move to… and Delete….
- **Imports follow moved files.** Rename…, Move to… and dragging a row onto a folder update every import that reaches a moved file, and a moved file's own `./` and `../` imports. Comments and strings are never touched.
  - Before you confirm, the menu says what will change: `Moves its 2 files, and updates the imports in 3 files`. While you drag, the folder under the pointer lights up with the same count (`Move to demos/ · updates the imports in 2 files`). Where a row can't go, the label says why.
  - The rewritten lines are marked until your next edit. They stay out of each file's own undo history, so Cmd+Z never points an import at a name that's gone.
  - **The toast's Undo** puts the names, imports and tabs back as one change. A later change to the files withdraws it.
  - **Delete… asks first,** listing the files that go and the files that import them.
- **Uploads.** Drop files or a folder from your computer onto the tree, or use Upload files… and Upload folder…. The folder under the pointer lights up (`Drop 2 items to add to parts/`).
  - **A name already taken,** in any letter case, asks beside its row: **Replace**, **Keep both** (`labels-2.pathogen`) or **Skip**, with "Do the same for the others".
  - **A name that breaks the rules is changed to fit:** each run of other characters becomes one dash, and letters lose their accents (`my gear.pathogen` → `my-gear.pathogen`, `über.pathogen` → `uber.pathogen`).
  - **Left out, with the reason:** anything but `.pathogen` files (`pathogen.json` too; the workspace writes its own), a file over 1 MB or not text, and a path too deep or too long. Dot-files such as `.DS_Store` are left out silently.
  - **Past 20 files,** an upload adds nothing.
  - A dropped folder keeps its empty folders.
  - One toast lists what went in, each name changed and what was left out. Its **Undo** takes the upload back.
- **The program list.** Once a workspace has two programs, a chip beside the zoom controls names the program the preview shows. Its list shows each program drawn small, with its path and the main's badge. Choosing a row changes what the preview shows; **Open in the editor** opens its file.
  - The programs not shown compile in the background, one at a time, after you stop typing. A spinner shows while each redraws. One too detailed to draw small says "Too detailed to draw this small".
  - A dot marks the programs whose imports reach the file you're editing. There are no dots while you're editing the program the preview shows, since the preview already shows your edits.
  - A program that fails says where (`Error in parts/gears.pathogen line 9`), and the chip shows a red dot.
- **The main** is the first entry in `pathogen.json`'s list: the program the workspace opens on, and the one its thumbnail and publishing use. **Set as main** changes it.
  - The thumbnail is taken only while the preview shows the main. Otherwise **Set Thumbnail** is off, with its reason: "Add a program first", "The main is a module now" or "Show the main first".
  - A program that gains `module;` leaves the program list, and one that loses it joins the end.
  - A main that's a module can't draw as the main. The error panel says `A module can't draw as the main. Take out module;, or set another program as main.`, and its link opens the next program's menu on Set as main.
- **Errors in other files.** The error panel puts each error under the name of its file. The name, `Line 5` and each `called from` or `imported from` line are links that open the file there, with the line marked.
  - In the console, a log or warning from another file starts with its place, which is a link.
  - **Red dots in the tree** mark each program that fails and the file where it fails, the programs the preview doesn't show included. A folded folder shows the dot of a file inside it, and hovering a dot says where.
  - **Cmd+click (Ctrl+click)** on a name imported from another file opens that file at its declaration. On an import's path or a namespace's name, it opens the file.
- **A workspace with no program** draws nothing, and the status says "No programs", with the reason on hover. Export, Snapshot, Set Thumbnail and Make public wait, each saying why. On the Workspaces page, its card says so and Make Public is held back.
- **On narrow screens (800 px or less):**
  - the tree is a drawer from the left. Files opens it, and choosing a file closes it;
  - the tree's menus are sheets from the bottom, ending with **Cancel**, and so is the program list;
  - the breadcrumb leaves out the workspace's id and size, and Snapshot shows as its icon.
  - On these screens and on any touch screen, nothing is dragged, and every ⋮ and Open in the editor shows. Upload folder… isn't offered on a touch screen.
- **Copy Debug Info carries the workspace.** The report starts from the program the preview shows, and names the file open. It includes:
  - each error with its `called from` lines; the first five come with five lines either side, numbered as in the file;
  - the other programs' errors;
  - the text of the program shown and of the files its imports reach (200 lines each, about 1,500 together), the error's file first;
  - every other file by name, kind and length;
  - warnings and logs with their file.
  - Its note for an assistant names no syntax and points to the docs.
- **Copy from an icon in the code's own panel.** At the end of the tabs, before the docs book, an icon copies the file in the editor; its tooltip names the file.
  - "Copied" shows only once the clipboard has the text. A refusal says to select the text and press ⌘C.
  - With no file open, the icon isn't there.
  - The same icon is in every code panel: blog embeds (where it says "Copy the code"), the snapshots page, the review screen and the public page.
- **Snapshots keep every file.** A snapshot keeps every file as the preview drew it, the folders, `pathogen.json`'s list, and which program drew the image.
  - Only edits you haven't saved yet are uploaded, so the 1 MB limit counts only those.
  - The "edited since this rendered" note names the file and line (`line 5 of parts/gears.pathogen`), or says the workspace's files changed.
- **The snapshots page shows every file.**
  - **The code panel** lists the snapshot's files in the tree's order and opens on the program that drew the image. Its icon copies the file shown, and Export's legend lists that file.
  - On a narrow screen, the list is a menu above the code. In the list, ← and → move between files.
  - **Start new workspace** copies "this snapshot's files", the folders and the program list, and opens on the main. The viewer's own Open in playground (↗) is hidden there, since it would carry one file.
  - A snapshot taken before workspaces held files shows its one program, as before.
- **A file that can't be read** keeps its row, with a warning icon. Where its code would be, it says "This file couldn't be read. The other files show as saved.", and its copy icon is off. The other files still show: on the snapshots page, the review screen and the public page.
- **Copies carry every file.** Copy Workspace and the Workspaces page's Duplicate copy on the server, with the name and description you give:
  - every saved file, the folders, the program list and the canvas settings;
  - an edit typed just before Copy Workspace;
  - the copy opens on its main.
- **The public page shows every file.** Its summary reads `Pathogen · 4 files`, and the drawing is the main's, compiled with its imports.
  - **View source** lists the approved files beside the code and opens on the main. The other files' text loads when you open it, with Try again if it fails. A one-file workspace shows its code as before.
  - **Open as new workspace** gives a visitor every approved file, the folders and the program list, and opens on the main. An edit waiting for review isn't carried.
- **The review screen (admins) reads every file.**
  - Each card compiles the main with its imports and says how many files it has. A re-review's card says what changed since the approved version: `Since the approved version: 1 changed, 1 new, 1 removed`.
  - The modal shows the drawing and every file, opening on the main. Changed, new, moved and removed files have badges, and a box lists the changes; each line opens its file.
  - Approve is off until the files load, then sends the drawing of those files. An entry whose files can't be read says so, with Approve off and Reject on.
  - The Approved and Featured tabs, Regenerate, Set thumbnail, the thumbnail tool and `backfill-approval-svgs.ts` all compile the main with its imports.
- **Blog embeds: Background, Grid and Reset** in the control bar:
  - **Background** has five named swatches, a hex field and Default;
  - **Grid** draws under the drawing, as the playground's preview does;
  - **Reset** puts the variables, the background and the grid back.
  - They stay with the embed: Open in Playground carries the code alone.

#### API

- **Workspaces hold files.** A workspace's record is a manifest in KV: every file's path, size and hash, the folders and the entry points. Each file's bytes are in R2, by hash.
  - Create, load, save and copy take and give `files`.
  - A load still gives `code` for a workspace that is just `main.pathogen`, so a one-program client keeps working. A `code`-only save to a workspace of several files answers 409.
- **New routes:**
  - `GET /workspace/:id/file/:sha256`: one file's bytes, for the owner and admins. An admin can read any file the workspace has held, an older approval's included;
  - `POST /workspace/:id/copy`: copies every file, with `name` and `description`, for the owner and signed-in admins;
  - `GET /snapshot/:sid/files`: a snapshot's files and `program`. `GET /snapshot/:sid/code` answers 409 for a snapshot of several files;
  - `GET /approval-source/:id`: an approved workspace's files, for visitors, guarded like `/approval-svg/:id`;
  - `GET /approval-card/:id/:size` (`256`, `512`, `1024`, `hero`): the card image frozen at approval;
  - `GET /admin/review/:id/source?queue=review|rereview`: a queue entry's files, and for a re-review, `changes` and `approvedAt`;
  - `POST /admin/approval-cards`: the one-time copy of card images for older approvals, with `dryRun`.
- **A snapshot takes `files`,** each as text or by `sha256` for bytes the workspace already holds, and `program`, the path of the program that drew the image. `code` still works.
- **Answers carry more:**
  - every save carries `rereviewPending` and `publicationState`;
  - `GET /workspaces` adds `noPrograms` and `rereviewPending`;
  - the Re-review listing carries `changes`;
  - `source.json` carries `files`, `folders` and `entryPoints`.
- **A file that can't be read** comes back as `{ sha256, size, unreadable: true }` from the reads that show files: `/snapshot/:sid/files`, `/approval-source/:id` and `/admin/approval/:id`. The others are still read. The reads that save or copy files still fail rather than lose one.

#### Documentation

- **docs/workspace-files.md, published** (registered in `DOC_FILES` as `workspaceFiles`, after modules.md): "Files in a Workspace". It has a screenshot in light and dark (`docs/images/workspace-files.png`, `.dark.png`), and a "What changed (November 2026)" note: older snapshots and public pages draw as before. Its sections:
  - A new workspace;
  - The file tree and tabs;
  - Programs and modules;
  - The main;
  - The preview and the program list;
  - Try it: move a fn into a module;
  - pathogen.json;
  - When the main is gone or can't draw;
  - Adding files and folders;
  - Uploading files;
  - Renaming, moving and deleting;
  - On a phone or a tablet;
  - Errors in other files;
  - Copy Debug Info;
  - Snapshots, copies and publishing;
  - Limits.
- **Images in the docs.** A page shows a PNG from `docs/images/` on a line of its own: `![What it shows](images/name.png "caption")`. A `name.dark.png` beside it shows in the dark theme.
  - The build checks each image: alt text, a real PNG, a paragraph of its own. A failure stops it, with a message naming the page and the fix.
  - `check-links` checks that each image loads.
  - docs/CLAUDE.md, "Images", says how to use it.

#### Development

- **Run once on production** (`project-docs/modules/50-storage-decisions-and-plan.md`):
  - **`scripts/migrate-workspace-files-kv.ts`** moves every program saved before phase 2 into R2 and rewrites its record as a manifest: workspaces, approvals, both review queues and snapshots.
    - It's a dry run by default. `--write` needs `--backup-dir`, production needs `--confirm` (a dry run too), and `--only` limits it to one workspace.
    - Each result is checked with the API's own reader, and every approval's re-review answer must come out unchanged.
    - **It ran on production on 2026-11-17:** 218 records moved (194 workspaces, 20 approvals, the two review queues and 2 snapshots), each backed up first, with no errors. One workspace was already in the new shape, since a save through the new API converts the record. A second dry run found all 219 in the new shape, and all 20 public pages load their files.
  - **`scripts/copy-approval-cards.ts`** gives each approval made before this release its card image. Run with `--dry-run` first; a non-local API needs `--confirm`.
    - **The copy ran on production on 2026-11-21** without this script, since no admin token was saved: an admin, signed in, made its `POST /admin/approval-cards` calls from the browser console (the route takes an admin's session as well as the token). 20 cards copied, and a second count found none left.
  - **No cleanup for the re-review entries of private workspaces** that an older server left: the review screen withdraws each one, with a notice, when an admin acts on it.
- **Scripts:**
  - `export-workspace-sources.ts` reads files from R2;
  - `backfill-approval-svgs.ts` compiles the main with its imports;
  - `backfill-publication-state.ts` keeps `cardAt` and `ownerHandle`;
  - the older KV migration scripts and `migrate-viewbox.ts` leave records that hold files alone;
  - `npm run build:playground:dev` and `npm run build:website:dev` build against the local API, with no variable typed in front.
- **New files:**
  - the engine's `src/workspace/files.ts`, `src/host/memory-host.ts`, `src/host/move-imports.ts` and `src/parser/module-source.ts`;
  - the API's `website/api/workspace-files.ts`, `file-store.ts`, `workspace-store.ts`, `review-changes.ts` and `approval-card.ts`, and the Pages worker's `website/approval-source.ts`;
  - the playground's components `file-tree`, `editor-tabs`, `editor-zero-state`, `program-chip`, `canvas-panel`, `clash-prompt`, `shared/confirm-dialog` and `shared/source-files` (one viewer for code that's shown but not edited);
  - its services `workspace-files`, `workspace-modules`, `workspace-edits`, `workspace-apply`, `open-files`, `program-list`, `program-drawings`, `error-place` and `uploads`.
- **Tested:**
  - Each step wrote its tests first and ran the full suite (9,375 tests at step 6).
  - Each feature commit had a code review.
  - Each step had a browser check against `npm run dev:stack`, in light and dark (`project-docs/modules/verify/`).
  - The two preview fixes (c3b63c8, 90997bc) were measured in full Chrome at 2× (`project-docs/preview-raster-perf/`: `verify-preview-layer.ts`, 15 checks, and `verify-option-1.ts`, 23).

### Changed

#### Core

- **The message for an import with no project folder** now reads `Cannot import "./parts/gears.pathogen": this program has no project folder to read files from. Imports work in a saved playground workspace, the CLI and VS Code.` It shows for an unsaved scratch buffer, and for a library caller that passes no `modules`.

#### Language services

- **Hover on `module;`** reads "Makes this file a module, which other files can import". It said "a library other files can import".

#### Playground

- **The layout has no footer.**
  - Background, Grid and Precision are in a **Canvas** section at the top of the inspector.
  - The preview fills its pane, with no card around it, so zoomed-in art runs edge to edge. Fit leaves a margin.
  - The minimap is gone, and the fullscreen button takes its corner. The docs book is at the end of the tabs.
  - Copy SVG copies the drawing's own viewBox, as Export does; it used to copy the view on screen.
  - A link saved zoomed in opens slightly wider than before.
- **Copy URL has left the workspace's menu;** links copied before still open. **Copy Code has left the breadcrumb,** replaced by the icon at the end of the tabs.
- **Blog embeds copy from the code panel.** Copy has left the control bar; the panel's icon copies the code while the code is open.
- **Copy Workspace is the owner's,** signed in or not. Anyone else copies a public workspace with Open as new workspace on its public page, which takes the approved files. That form now reads like Copy Workspace: "Copy Workspace", "Creating a copy of …", and no starting template.
- **Someone else's public workspace no longer opens in the playground.** It used to open from an old link, or from a card on Explore, a profile or Featured whose workspace has no public page to link to. Now it says "You do not have access to this workspace", as a private one does.
- **Make private stays in the menu while an edit waits for review,** with "An edit is waiting for review" under it, in the workspace's menu and on the Workspaces page. Before, the menu showed "Pending re-review", off, and Make private wasn't offered there.

#### Documentation

- **docs/projects.md:** a workspace is a project folder. `/` paths start at its top, the preview shows the program chosen with its chip, it holds `.pathogen` files only for now, and it writes its own `entryPoints`. An unsaved scratch buffer (code opened from a link, not yet saved as a workspace) can't import, and the page says how to copy it into one.
- **docs/modules.md:**
  - imports work in a saved workspace, with rechecking and errors in other files;
  - the "No project folder" error row is for an unsaved scratch buffer, with the new message;
  - "module" replaces "library" in five sentences.
- **docs/snapshots.md:**
  - every file as drawn, and the program that drew it;
  - the code panel's list and copy icon, which replace Copy code;
  - Start new workspace copies the files and opens on the main;
  - Export's legend is the drawing program's file;
  - "Up to 1 MB of edits not saved yet";
  - no snapshot without a program.
- **docs/publishing.md:**
  - the menus' real names, Make public and Make private. It said "Publish workspace" and "Unpublish workspace", and named a form option that doesn't exist;
  - Make public saves, then checks the main with its imports;
  - the reviewer sees every file;
  - re-review only while public, at the next save after any change to the files, folders or program list; withdrawn by Make private or by undoing your edits, with "An edit is waiting for review"; what a rejected re-review looks like;
  - edits made while a submission is pending aren't part of its review;
  - renaming, a description or a thumbnail don't send it for review on their own;
  - the URL comes from the name as submitted, so a rename changes it at the next approval (it promised a permanent URL);
  - the card image frozen at approval;
  - the public page's View source and Open as new workspace;
  - "approved version" where it said "snapshot".
- **docs/exporting.md** points Precision at the inspector's Canvas section.

### Fixed

#### Playground

- **Heavy drawings no longer stall the editor.** Two changes, measured in full Chrome at 2× on a workspace of several thousand path layers, each with a drop shadow:
  - **The preview's drawing keeps a compositing layer of its own.** Any repaint around the preview (a tab, the breadcrumb's file name, the program chip) used to redraw the drawing. Switching tabs or opening a file took 1.9 s; now it takes no measurable time. Blog embeds, the snapshots page and the review screen get the same layer.
  - **Files, Console and the inspector slide past a still preview.** The panes used to animate their widths, which resized the preview and redrew the drawing on every frame. Files and the inspector took 7 to 8 s, and Console 2 s; now each takes no measurable time.
    - On wide screens, the editor keeps its width and the preview takes the room left.
    - The drawing moves into that room 80 ms after the panes stop, in 250 ms with no redraw; with reduced motion, it jumps.
    - An ordinary drawing is then redrawn to fit. A heavy one keeps its picture, never enlarged, until a compile, a pan or zoom, Fit or fullscreen redraws it.
    - On screens 800 px wide or less, in fullscreen and in blog embeds, nothing changes.
- **Make public saves your latest edits first,** and waits for any save still out. Before, it submitted the last saved version, so an edit made within autosave's delay wasn't what the reviewer saw. A save that fails submits nothing and says why. Make public then checks the main with the files it imports, as the preview compiles it.
- **The menu's publishing state follows each save,** not only a reload. Once an edit to an approved, public workspace is saved, the menu shows that it waits for review. Undoing back to the approved files clears that, with no reload.
- **The Workspaces page's Make Public follows the workspace's state.** It ignored the pending, rejected and re-review states, and marked the card public on its own. Now it runs the breadcrumb's check, keeps the state the server answers, and says "Pending Review", off, while a submission waits.
- **Copy says "Copied" only once the clipboard has the text.** The breadcrumb's Copy Code and the snapshots page's Copy code said "Copied!" whatever happened.
- **The snapshots page:**
  - renaming a snapshot updates the viewer's title at once; it kept the old name until another snapshot was chosen;
  - ← and → no longer jump to another snapshot while you're in the code panel.
- **Messages such as "Workspace not found" stay until another workspace loads;** the next compile used to wipe them.
- **A save as you leave the page, for a workspace over 64 KB,** goes as an ordinary request. The browser refuses a page-closing (`keepalive`) request that large.
- **The public page's code view follows a theme change** made after the page loads.
- **The review screen (admins) in the dark theme:** its error panels, badges and Reject buttons have dark colours. The primary button's text is now dark on the dark theme's light orange, where white was hard to read.

#### API

- **Explore's cards no longer show edits waiting for review.** Explore, the profile page, Featured and the public page's image used the live thumbnail. It follows the owner's edits within about 10 minutes, though docs/publishing.md promised a stable image.
  - Approve now copies the thumbnail as the approval's card, and every public page shows the card. The copy is the thumbnail at the moment of approval, so it can include edits made after submitting.
  - Regenerate and Set thumbnail on the review screen write the card. They used to write the owner's live thumbnail from the approved files, over the owner's own.
  - Approvals made before this release got their card from the one-time copy on 2026-11-21: the workspace's thumbnail that day, so it can include edits made since the approval (see Development). Two approved workspaces whose Explore card showed a blank placeholder, though they had a thumbnail, now show their picture.
- **Re-review is only for a public workspace.** After Make private, the next edit queued a re-review, and approving it **made the workspace public again**, against the owner's choice. Now an edit to a private workspace queues none. On an approved, public workspace, any change to its files, folders or program list sends it back for review at the next save: an edit to any file, a file added, renamed, moved or removed, an empty folder added or removed, or a change to the main or the programs' order. Each of these withdraws a waiting re-review:
  - Make private;
  - a save whose files are back to the approved ones;
  - an admin's Unpublish or Flag;
  - Requeue.

  A re-review left waiting for a workspace that isn't public is withdrawn when an admin acts on it: 409 `{ withdrawn: true }`, and the review screen says why.
- **Approve could approve files nobody had looked at.** A save replaces a waiting re-review, so an admin could approve the newer files with the older drawing. Approve and Reject now send the version the admin saw. A newer one decides nothing, and the screen says "This submission changed after it was opened. Review the version waiting now."
- **A public workspace's live files were readable by anyone,** edits waiting for review included, through `GET /workspace/:id`.
  - That route and the file route are now the owner's (signed in, or by the browser's id) and the admins' (by token, or a signed-in session in `ADMIN_EMAILS`). The copy route is the owner's and a signed-in admin's: a token has no account to copy into.
  - Visitors read the approved files through `/approval-source/:id` and `source.json`.

#### Documentation

- **docs/exporting.md gave `--to-fixed <N>`,** which the CLI refuses (`Unknown option`). It now says `--to-fixed=<N>`, and docs/cli.md gains "Round the numbers", which documents the flag.

## [Unreleased] - 2026-11-07 (pathogen.json lists entry points)

### Changed

#### Core

- **`pathogen.json`'s `main` key is now `entryPoints`, a list of the project's programs whose first entry is the main:** `{ "entryPoints": ["poster.pathogen", "main.pathogen"] }`. Without the key, the main is `main.pathogen`, so `{}` and `{ "entryPoints": ["main.pathogen"] }` mean the same thing. `main` was never in an npm release.
  - **Checked whenever `pathogen.json` is read,** by every tool: a list of paths inside the project folder, each ending in `.pathogen`, with forward slashes. `main.pathogen`, `./main.pathogen` and `/main.pathogen` name the same file.
  - **Checked only when the list is used** (today the CLI's folder compile): not empty, no file twice, and the main exists, with its letter case matching, and isn't a module. A mistake there never stops a file compiled by name.
  - A leftover `main` says what replaces it, with your own value: `… "main" is now "entryPoints", a list whose first entry is the main. Replace it with "entryPoints": ["poster.pathogen"].` A key that differs from `entryPoints` only in letter case asks `Did you mean "entryPoints"?`.
  - For library callers: `projectMain` (the main and the use-time checks), `CONVENTIONAL_MAIN`, and the `ProjectEntry` and `ProjectMain` types. `ProjectFile.main` is replaced by `ProjectFile.entryPoints`.

#### CLI

- **`pathogen-lang <folder>` compiles the project's main:** the first entry in `entryPoints`, or `main.pathogen`. A folder whose `pathogen.json` is `{}` used to stop with `has no "main"`; it now compiles its `main.pathogen`.
- The main is read like an imported file: its letter case must match the disk on every system, and a symbolic link on the way can't lead outside the project folder. A main that is a module, or doesn't exist, says how to fix it, and where it looked (docs/projects.md, Errors).

### Fixed

#### VS Code

- **A broken `pathogen.json` now stops a file that imports, as it does in the CLI.** Before, VS Code reported it only for files that use `@font`, and a file that only imports compiled as if nothing were wrong. The message shows once, at the file's first import, in the Problems panel and the preview (`resolveEditorModules` reports it; the font loading leaves it out for a file with imports). The preview now also redraws when `pathogen.json` changes on disk.

### Documentation

- `docs/projects.md`: the `pathogen.json` section, a "What changed (November 2026)" note, the CLI table and the Errors rows; `docs/cli.md`, "Compile a Folder".
- `docs/workspace-files.md` (new, not yet published): "Files in a Workspace", for the multi-file playground. It isn't in `DOC_FILES` until that ships, but `tests/docs-examples.test.ts` already reads it.

## [Unreleased] - 2026-11-05 (modules: import and export)

### Added

#### Core

- **Modules: a program can import fns, constants and enums from other `.pathogen` files.** A library starts with `module;` and marks what it offers with `export`. A program brings it in with `import { gear } from "./parts/gears.pathogen";`. Imports work in the CLI and VS Code, where files sit side by side on disk; a playground workspace is one program for now.
- **Three ways to import.** `import { gear, Teeth } from "…";` brings in the names you list. `as` gives one another name in your file (`{ gear as cog }`). `import * as gears from "…";` brings in every export under one name: `gears.gear(…)`, `gears.Teeth.Standard`.
  - Imports come first. Only comments, and a module's `module;` line, may come before them; `@font` and `define` count as statements.
  - Paths follow the `@font` rules (docs/projects.md). `./` and `../` start at the file the import is written in, and `/` at the project folder. Forward slashes only, exact letter case, never outside the project folder, `.pathogen` written out. A name (`"gears.pathogen"`), a package (`"@studio/kit"`), another kind of file, a folder, a backslash or a drive letter is an error that says what to write.
  - An imported name is a declaration. It can't be a built-in's name or be imported twice, and nothing else at your file's top level can share it.
  - A name the file doesn't export lists what it does export: `parts/gears.pathogen has no export named gera. It exports: gear, Teeth, toothDepth.` A name it declares without `export` says to add `export`.
  - Pathogen has no default export, so `import gears from "…";` is an error that shows the `{ }` and `* as` forms.
  - Two files that import each other, directly or through others, are an error that names every file: `Import cycle: main.pathogen → parts/a.pathogen → main.pathogen. Move what both files need into a third file that both import.`
- **`module;` makes a file a library, and only a library can be imported.** It must be the file's first statement; only comments may come before it. Importing any other file is `Cannot import "./parts/scene.pathogen": it isn't a module. To make it one, add module; at the top of that file and move its drawing into exported fns.`
  - `export` goes in front of a top-level `const`, `fn` or `enum`. `export let` says to use `export const`. `export` in a file without `module;` is `export only works in a module. Remove export, or add module; at the top of the file to make it a module, which can't draw at its top level.`
  - To pass on another file's name, export it as a const: `export const gear = gears.gear;`.
- **A module makes values; it never draws at its top level.** Its top level declares fns, constants and enums, and builds values: styles, path and text blocks, glyphs, colors, gradients, masks, markers, Cyclers, tables of numbers. `@font`, `log()` and `assert()` are fine there too. Each of these is an error at its line:
  - path commands, drawing calls, `.draw()` and a call to a fn that draws; layers, `apply`, text lines and `.subscribe(…)`: `A module can't draw while it loads. Draw in an exported fn, and call it from the file that imports this one.`
  - `define ViewBox`, and reading `ctx` or `viewbox`, each with its own message (a module has no drawing to describe);
  - the nine functions that work from the pen (`polarPoint`, `polarMove`, `polarLine`, `arcFromCenter`, `arcFromPolarOffset`, `heading`, `turn`, `tangentLine`, `tangentArc`), also through a fn the module calls: `A module has no pen while it loads, so polarPoint can't be called here. …`. A path block has its own pen, so they work inside one. `polarOffset` doesn't use the pen and stays allowed.
  - The editors underline what they can see as you type. A call to a fn that draws is caught when it runs.
  - Compiled by itself, a module draws nothing. Its `log()` and `assert()` lines still run.
- **Each imported file runs once per compile, in a space of its own,** before your file. Only its exports reach your file. An exported fn finds its names in its own file and draws into the drawing that calls it: your pen, your current layer, `ctx` and `viewbox`. `viewbox` now follows the call like `ctx` does; within one file it is the same box either way.
- **What you import is fixed.** Once a file has loaded:
  - giving an imported name a new value is an error that names its file: `Cannot assign to gear — it is imported from parts/gears.pathogen. Declare your own with let if it needs to change`;
  - changing an imported array, object, Cycler, gradient, grid, mask or other value, or adding to a namespace (`kit.extra = 1`), is an error that says what to do instead, such as a copy (`[...sizes]`, `{ ...style }`) or a fn that makes a fresh one;
  - an exported fn can't change its own file's variables or what they hold: `Cannot assign to lastId — it belongs to ids.pathogen, whose variables are fixed once it has loaded. Return the new value instead, or pass it in as a parameter`.
  - Reading is always fine, and inside the file, while it loads, everything works as usual. So a file behaves the same however many files import it.
- **Ids from other files get a prefix.** A mask, clip path, gradient, pattern, marker or filter made by an imported file's code gets that file's path from the project folder in front of its id. `Marker('arrowhead', …)` in `parts/arrows.pathogen` is `parts-arrows--arrowhead` in your SVG, so two files can both use `arrowhead`.
  - Your own ids never change. The prefix comes from the file the code is written in, even when your file calls its fn. Values carry their full id, so `marker-end: tip;` just works.
  - A character an id can't hold is escaped as `_` plus its code point in hex (`my gears.pathogen` → `my_20gears--`), and a leading digit gets a `_` in front.
  - Only what's used reaches your SVG: an imported def joins when your output refers to it, together with the defs it refers to.
  - A raw `url(#…)` in an imported file means that file's own id. In your file, a raw `url(#arrowhead)` that only matches another file's id is a warning, code `imported-id`: `url(#arrowhead) matches no id in this file. The arrowhead made in parts/arrows.pathogen is parts-arrows--arrowhead in your SVG; use the imported value instead.`
  - Clashes stop the compile: two files with one prefix (`parts-gears.pathogen` and `parts/gears.pathogen`), or one of your ids matching an imported one your drawing refers to.
  - A `NoiseFilter()` at its file's top level has the same seed imported or compiled alone, because the seed comes from the id before the prefix.
- **An imported CSSVar color brings its `@property` rule** when your SVG uses the variable. CSSVar names aren't prefixed: every file that uses a name shares one CSS variable. For a name your own code uses, the other file's rule is left out, so importing a file never changes how your own colors render.
- **`@font` in an imported file loads too**, with its `./` paths starting from that file's folder. Fonts are shared across the compile by family and weight, so two files writing `@font "Inter";` use one font. Two files loading different fonts as one family and weight is an error that names both: `Two files load different fonts as "Inter" 400: ./a/Inter.ttf (main.pathogen) and ./b/Inter.ttf (parts/labels.pathogen). Use the same font in both files.`
- **Errors, warnings and logs name their file.** An error in another file gives that file and line, then one `called from <file> line N` line for each file boundary on the way back to yours, or `imported from <file> line N` for each import. Calls within one file aren't listed:
  - `Error: parts/gears.pathogen line 5, col 3: assertion failed: a gear needs at least 3 teeth`, then `  called from main.pathogen line 4`.
  - A log reads `[parts/gears.pathogen line 12] toothDepth = 6`, and a warning `parts/gears.pathogen:12:5: warning: …`. Log entries and warnings carry a `file` field.
  - Errors in the file you compile read exactly as before.
- **For library callers:** `compile`, `compileWithContext` and `getDiagnostics` take `modules`, the files `resolveModules` reads through a host before the compile; without it, an import is the playground's no-project-folder error. Also new: `planImports`, `importPathMistake`, `withOpenDocuments`, `formatModuleLoadError`, `unsavedImportErrors`, `isModuleSource`, `ModuleTraceError`, `resolveFontsInFiles` and `renameRefusal`, and the optional `Diagnostic.alsoIn` (where an error from a call happened in another file); and in `pathogen-lang/node`, `createNodeProjectHost`, `resolveEditorModules`, `editorModulePaths` and `listProjectModules`.

#### CLI

- **`pathogen-lang main.pathogen` reads the files it imports** from `main.pathogen`'s folder and its project folder, before compiling. A file that can't be loaded stops the CLI with exit code 1. In the compiled file the error reads like an `@font` one (`main.pathogen:1:22: error: import file … was not found …`); in an imported file it names that file and position, then the `imported from` lines.
- Code from `-e` or standard input imports from the current folder, or from the folder `--root` names, as `@font` does. A file outside the `--root` folder can't follow its imports: `… so its import paths can't be followed.`
- A project folder compiles its `pathogen.json` `main`, whose imports start from the main's own folder.
- A log or warning from an imported file prints under its path from the project folder, and has a `file` field in `--json` and `--log-file`.
- Fonts load for every file the program imports.

#### Language services

These work in VS Code, which passes in the files a document imports:

- **Hover** on an imported name, its alias, the name before `as`, or a namespace's member shows the export: what it is, its signature line (`fn gear(center, radius, teeth)`) and `Defined in parts/gears.pathogen, line 8`. A namespace lists its file's exports. A name the file doesn't export shows the compiler's message. A name another file passes on is followed to where it's defined.
- **Go-to-definition** leads to the name in the other file, and from a namespace or an import's path to the top of that file.
- **Completion** offers the file's exports inside `import { }` (without those already listed, each with its signature and file), a namespace's exports after `gears.`, and the project's modules inside an import's quotes, written from this file's folder (or from the project folder after a leading `/`). Paths are offered before the closing quote is typed, too.
- **Parameter hints** for an imported fn, an alias, a namespace's fn and a name passed on from another file.
- **Diagnostics:**
  - a file that can't be loaded is an error at the import's path, in the CLI's words;
  - an error in another file sits on the call or the import in your file, naming the other file's line;
  - a font problem in an imported file's `@font` shows on the import that leads to it, naming that file and line.
- **Every tool knows the new syntax:** the formatter, both highlighters, semantic tokens, scope analysis, keyword hover and completion (`module` inserts `module;`).
- The built-in-name quick fix on an import renames the name after `as` (`import * as Color …` → `MyColor`).

#### VS Code

- **The language server reads the files a document imports**, with open tabs, unsaved edits included, standing in for the files on disk. Every feature above works in the editor. Go-to-definition opens the other file.
- **Problems panel:** the diagnostics above, and an unsaved file's imports: `Cannot import "./parts/gears.pathogen" until this file is saved: import paths start at the file's folder.`
- **An error in another open file shows at its own line too.** When your call makes an imported fn fail, the error sits on your call, naming the other file's line. If that file is open, it also shows at that line there, with its `called from` line. It clears when the call is fixed or your file is closed.
- **Rechecking:**
  - editing or closing an imported file rechecks the open files that import it, directly or through others;
  - a `.pathogen` or `pathogen.json` file created, changed or deleted on disk rechecks every open document (a new file watcher, for the workspace folders);
  - open tabs are matched to files by their real path on disk, so a tab opened through a linked folder, or with other letter case on a disk that ignores it, still counts.
- **Path completion** opens when you type `"` or `/` in an import's path, as File items that replace exactly what you typed. Elsewhere those characters open nothing.
- **Fonts across files:** an imported file's `@font` loads for the Problems panel too, so a glyph drawn in a module's font isn't "no fonts were loaded".
- **The preview draws a program that imports modules,** matching the CLI's output to 1e-9, with the imported files' fonts. It redraws when an imported file is edited in a tab or changes on disk. A file that can't be loaded stops the drawing with the CLI's message, and an error inside an imported file shows its trace. A module's preview is empty, with a notice: `This file is a module: a module doesn't draw, so its preview is empty. To see its fns draw, open a program that imports it.`
- Snippets for `import` and the `module;` line. The TextMate grammar highlights `from` only before an import's path and `module` only as the `module;` line.

#### Playground

- **An import is an error at its line**, because a workspace has no files beside it yet: `Cannot import "./parts/gears.pathogen": this program has no project folder to read files from. Imports work in the CLI and VS Code; a playground workspace is one program for now.`
- The other module rules hold as in any file: `export` without `module;` is an error, and a workspace that starts with `module;` draws nothing.
- F2 on an exported name shows the reason it can't be renamed in an alert.

### Changed

#### Core

- **Breaking: `import` and `export` are keywords.** They can't be a variable, a parameter, or a bare object key or property any more: `obj.import` and `{ export: 1 }` no longer parse. A quoted key works: `{ 'export': 1 }`, read back with `o['export']`.
  - No program in the repository used either word (1,452 programs, every position). None of the 216 programs saved on pathogen.studio did either (0 of 406 on the dev site), in a read-only scan on 2026-11-03 that counted names, keys and members.
  - Checked again on 2026-11-05, just before release: none of the 220 programs saved on pathogen.studio (194 workspaces, 20 approvals, 6 review-queue entries) uses `import`, `export` or a bare `module;` line. Each was also compiled with the previous release and this one: 209 give the same result, 0 differ. 10 couldn't be compared because they already fail to parse (missing `;`), and 1 draws 1.9 million commands and didn't finish in the time limit.
- **`from` and `module` stay ordinary names** except in their places: `from` between an import's names and its path, `module` as the `module;` line. A gradient's `.from`, `let from = bar.start;` and `let module = 3;` keep working.
  - One exception: a bare `module;` statement is now read as the header. Anywhere but the top of the file it is `module; must be the file's first statement. Only comments may come before it.` Before, it was a statement that did nothing, or an undefined-variable error.
- **No new built-in names** (decision 21). This release adds keywords, not standard-library functions, constructors, enums or namespaces, so the reserved-name list is unchanged.
- `pathogen-lang/node` now includes the parser, to read a file's imports, so it grows from 20 KB to 197 KB.

#### Language services

- **Hover on a local fn or enum shows its signature line** (`` `fn draw(cx, cy)` ``, `` `enum Teeth { Few, Fine }` ``), the same line an imported one shows.
- **Parameter hints show a local fn's parameters:** `draw(cx, cy)` with the current one marked, and "Defined at line 1". Before, they showed `draw(...)` with no parameters, described from the first fn of that name anywhere in the file. Now it's the fn the call sees, so another fn's inner fn of the same name no longer stands in for it.
- **F2 refuses an imported or exported name, with the reason**, so a rename never changes only some of a name's uses: `gear is imported from parts/gears.pathogen. Renaming across files isn't supported yet: rename it in each file.` For an exported name: `gear is exported, so other files may use it. …`. A module's private names, and every name in a program without imports or exports, still rename. The language server sends the reason as the rename's error; the playground shows it in an alert.
- **Completion inside an import offers only what can go there:** exports between the braces, paths between the quotes, and nothing after `as`. Before, both offered the whole keyword and standard-library list (169 items).

#### VS Code

- **Unsaved (untitled) documents are checked.** Before, the language server never saw a file until it was saved, so an untitled document had no diagnostics, hover or completion.

### Fixed

#### Language services

- **Formatting keeps an `@font` path that holds `"` or `\`.** The formatter printed it without escaping, which changed the path or stopped the file from parsing.

#### Documentation

- **docs/modules.md, a new page** (registered in `DOC_FILES` as `modules`): exporting and the `module;` line, what a module can't do at its top level, importing, an imported file running on its own, imported fns drawing with your pen, what's fixed, ids from other files, fonts, errors in other files, each tool, and every error message in a table.
- docs/syntax.md: `import` and `export` join the keyword list. `from` and `module` are keywords only in their one place. "Built-in names" covers an imported name, the quick fix after `as`, and F2. "Scoping" says `ctx` and `viewbox` both follow the caller.
- docs/stdlib.md "Context-Aware Functions": the intro said every function there uses the pen, which the intersection functions and `polarOffset` don't. It now says which ones do, and that a module can't call them at its top level.
- docs/debug.md lists the `imported-id` warning code.
- docs/projects.md and docs/cli.md: imports are the second kind of file a program reads. They cover `-e` and standard input, and a log or warning from another file with its `file` field. docs/fonts.md and docs/path-blocks.md: `@font` in imported files. docs/markers.md, masks.md, gradients.md and filters.md: ids made in an imported file get a prefix, and noise filters are numbered per file.
- Blog code samples now highlight `as` and `with` as keywords.

#### Development

- **New files:** `src/host/load-modules.ts` (the import step every tool with files runs before compiling; like the font loader, it reads only through a host), `src/evaluator/module-runtime.ts`, `src/module-messages.ts` (every module message, word for word with the docs), `src/parser/module-check.ts`, `src/language-services/module-exports.ts`, the language server's `src/modules.ts` and `src/cross-file-diagnostics.ts`, and the extension's `src/preview-modules.ts`.
- **Tests:**
  - tests/modules-syntax.test.ts (98), modules-loader (66), modules (36), modules-freeze (158, 1 skipped), modules-ids (67, 5 skipped), modules-drawing (84), modules-cssvar (10), modules-fonts (9) and modules-editors (74);
  - tests/language-server-modules.test.ts (10), language-server-cross-file (7), node-editor-modules (9), vscode-preview-modules (8) and playground-rename-refusal (2, jsdom);
  - tests/cli.test.ts "imports" (21), and additions to language-server-fonts (+5), vscode-font-session (+3), signature-help, keyword-registry and the all-syntax fixture. The VS Code fixture project `test-fixtures/modules/` holds a module and a program.
  - Every documented message is pinned word for word.
- **Verify scripts:**
  - `project-docs/modules/verify/verify-step6c-lsp.mjs` drives a language server over stdio on a real folder: 19/19 for the package's build, and 19/19 for the server the `.vsix` ships (`PATHOGEN_SERVER=packages/vscode-pathogen/server/out/server.js`).
  - `verify-step6d-preview.mjs`, run after `npm run build:vscode`, runs the shipped preview code and the real webview under its CSP in headless Chrome (8/8).
  - `verify-phase1-surfaces.ts` runs one project through the engine, the CLI, the VS Code preview's path (the bundled `pathogen-lang/node` and compiler) and the playground bundle (17/17): the same drawing with imports, the playground's no-project-folder error, and the module rules on all four.
  - `verify-phase1-playground.mjs` drives the real playground (4/4): the import and `export` errors in the error panel, a module workspace drawing nothing, and F2's alert.
- **Semantics audit against `8cbe778`** (the last pushed commit) on the final tree: 1,470 programs.
  - 1,398 unchanged and 0 changed.
  - 68 skipped: the 16 module examples in docs/modules.md and the VS Code fixture's 2 files, which the old parser can't read, plus the 50 skipped as always.
  - 4 too large, as always.
- **Each step's audit** found 0 changed. In step 5e, 8 programs went from error to ok: the docs' and the fixture's libraries, whose `module;` line the old code read as an undefined variable.
- **Benchmarks** at each step: one-file programs within noise. With files, hot write loops pay 4–10% for the fixed-value check, and a follow-up took a method-call loop from 18.7 to 17.2 ms.
- Each commit's tree was tested alone. At 6f2e3f1: 196 files, 8,398 passed.
- tests/cross-channel-parity.test.ts reads `'"'` as one trigger character, and `feature-catalog.ts` lists the new `"` and `/` triggers.

## [Unreleased] - 2026-11-02 (built-in names can't be declared)

### Changed

#### Core

- **Breaking: a program can't declare a name the language already defines.** `let line = @{ h 100 };` is now a compile error: `Cannot use line as a name — it is a built-in function. Use another name`. It is reported before the program runs, at the name, even inside a function that is never called.
  - **Why:** a built-in name now always means the built-in. Before, a declaration hid it for the rest of its scope, and only some of the time. A user `fn circle` replaced the stdlib one, a user `fn Point` was ignored in call position, and `let viewbox = 5;` hid the program's viewBox. Imported modules (phase 1) need the rule to be the same in every file.
  - **Which names:** every standard-library function, plus `log` and `assert`; every constructor; every built-in enum and namespace; `ctx` (the drawing context) and `viewbox`. The list is derived from the runtime's own registries, so a new built-in is covered as soon as it exists.
  - **Every way of declaring a name:** `let` and `const`, a `fn`'s name and parameters, lambda and block parameters, loop variables, destructured names, `case` bindings, and an `enum`'s name (post50's `enum Marker` was one).
  - **Destructuring:** a property taken under its own name says how to rename it: `let { min } = range;` → `… Take the property under another name: { min: minValue }`.
  - **What stays allowed:** object keys (`{ min: 2 }`), properties (`range.min`), enum members, strings and style properties. Names are case-sensitive, so `let point = Point(20, 20);` is fine. `pi`, `deg` and `rad` keep their unit-suffix message.
  - **Newly reserved names (143)**, for the record (decision 21: from now on, a release that adds a built-in names it here):
    - Functions: `abs`, `acos`, `arc`, `arcFromCenter`, `arcFromPolarOffset`, `asin`, `assert`, `atan`, `atan2`, `bump`, `cbrt`, `ceil`, `circle`, `circleCircle`, `clamp`, `clippedQuadSpline`, `closePath`, `cos`, `cosh`, `cubic`, `cubicBezier`, `cubicSpline`, `deg`, `E`, `ease`, `easeIn`, `easeInOut`, `easeOut`, `exp`, `floor`, `hash01`, `hash11`, `hashRange`, `heading`, `hexagonGrid`, `lerp`, `line`, `lineCircle`, `lineLine`, `lineTo`, `ln`, `log`, `log10`, `log2`, `map`, `max`, `min`, `moveTo`, `mpi`, `noise`, `noise2`, `normalizeAngle`, `PI`, `polarCubicBezier`, `polarLine`, `polarMove`, `polarOffset`, `polarPoint`, `polarX`, `polarY`, `polygon`, `pow`, `quadratic`, `quadSpline`, `rad`, `radialWedge`, `random`, `randomRange`, `rect`, `round`, `roundRect`, `sign`, `sin`, `sinh`, `smoothstep`, `sqrt`, `squareGrid`, `star`, `tan`, `tangentArc`, `tangentLine`, `tanh`, `TAU`, `toFixed`, `triangleGrid`, `trunc`, `turn`.
    - Constructors: `ClipPath`, `Color`, `ConicGradient`, `CSSVar`, `Cycler`, `ElevationShadowFilter`, `EmbossFilter`, `FreeformGradient`, `GlowFilter`, `Grid`, `GroupLayer`, `InnerShadowFilter`, `LinearGradient`, `Marker`, `Mask`, `MeshGradient`, `MotionBlurFilter`, `NoiseFilter`, `PathLayer`, `Pattern`, `PixelateFilter`, `Point`, `PolarVector`, `RadialGradient`, `SVGDocumentFragment`, `TextLayer`, `TopoGradient`.
    - Enums: `BBoxAnchor`, `BlendMode`, `ConicSpread`, `CurveContinuity`, `Direction`, `Easing`, `GlowMode`, `GradientUnits`, `GridPatternType`, `HexagonOrientation`, `InnerFill`, `Interpolation`, `MarkerOrient`, `MarkerPreserveAspectRatio`, `MarkerRefX`, `MarkerRefY`, `MarkerUnits`, `MotionBlurType`, `NoiseFilterScale`, `NoiseFilterStyle`, `SpreadMethod`, `TopoMethod`, `VerticalAnchor`.
    - Namespaces: `Cap`, `Font`, `Object`, `PathBlock`. Values: `ctx`, `viewbox`.
- **Saved workspaces were renamed before this shipped**, so they keep compiling. 34 of the 216 programs saved on pathogen.studio declared a built-in name: 22 copies of a font specimen with `let min` / `let max`, 10 programs with their own `fn mpi` (one of them approved for the gallery, and its pending re-review), one `let map` and one `enum GridPatternType`. Each was renamed the way the editor's quick fix does it: `minValue`, `maxValue`, `myMpi`, `mapValue`. A rename was kept only when the renamed program compiles to the same drawing, logged values and warnings as the original under the previous release. 30 do. 3 already failed for other reasons and fail with the same error after. The `enum GridPatternType` program already doesn't parse (a missing `;`), so it was left alone and keeps showing that error. The migration ran on 2026-11-02: 33 records rewritten (31 workspaces, the approval and its re-review queue entry), each backed up first, none skipped, and a second dry run found nothing left. Workspace snapshots also keep code; production had none.

#### Language services

- Every declared built-in name is underlined, not just the first. F2 renames it everywhere it's used, in the playground and VS Code. In VS Code a quick fix also renames it to a free name it picks (`minValue`, or `myMpi` for a function). Style values, `${…}` interpolations and `calc()` arguments follow the rename; object keys, properties, strings and a built-in call in another scope don't change. `{ min }` becomes `{ min: minValue }`, so the property name stays.

### Fixed

#### Language services

- **Rename changes the occurrence you asked about.** It used to edit the first matching word on the line, so renaming `size` in `log('size', size);` changed the string. Declarations and references now use their exact positions.
- **Renaming a destructured shorthand binding keeps the property name.** Renaming `x` in `case { x, y }` or `let { x } = p` used to rename the key too, so the pattern read a property that doesn't exist. It now writes `{ x: newName, y }`.
- **A function body sees names declared later in its scope.** Hover, go-to-definition, find references and rename now resolve a top-level `let` written below the function that uses it, as the language does since named functions became lexical.

#### Documentation

- docs/syntax.md: a "Built-in names" section, with each error next to its program, what stays allowed and the destructuring fix. The naming rules list now has four rules, and the `pi`/`deg`/`rad` rule covers every declaration form. docs/viewbox.md no longer says `let viewbox = 5;` is legal. docs/stdlib.md and docs/objects.md point to the new section.
- Examples that declared a built-in were renamed: 15 in docs and the blog (`heading` → `bearing`, `ease` → `sCurve`, `line` → `stripe`, `circle` → `disc`, `tan` → `tangent`, `arc` → `semicircle` / `curve` / `arcCommand`, `turn` → `quarter`, `round` → `rounded`, and the inline `{ deg, rad, pi, turns }`), and 28 blog samples (`sign` → `signText`, `heading` → `travelAngle` / `bearing` / `headingLayer`, `line` → `lineLayer` / `metric`, `enum Marker` → `MarkerShape`, `arc` → `arcCommand`, `tan` → `tangent`, `fn hash01` → `sinFract`). All 28 samples compile to byte-identical SVGs.
- "The Reliable Line" said a user `fn hash01` "shadows the built-in, by design". It now has a dated editor's note, and its folklore-hash example is `sinFract`, the name the post already used.

#### Development

- `src/builtin-names.ts` holds the one table, derived from the registries. The parser check, the evaluator's backstop, the namespace lookup, scope analysis, code actions and the audit all read it. The hand-kept lists in scope analysis and code actions are gone (scope analysis missed `Font` and listed `Infinity`/`NaN`, which the runtime doesn't resolve).
- `scripts/check-builtin-collisions.ts --names <name> [--kv-dir …]` lists the programs that declare a name: the repository corpus, and stored workspaces from a read-only export. `.claude/CLAUDE.md` and `src/CLAUDE.md` make it a step before adding any built-in.
- `scripts/migrate-builtin-names-kv.ts` (logic in `scripts/lib/builtin-name-codemod.ts`) migrates stored workspaces, approvals and review queues. It dry-runs by default; a write needs `--write` and `--backup-dir`, and prod needs `--confirm`. It recomputes hashes and bumps `rev`, and re-reads each record before writing it.
- Semantics audit against the step 4 commit (`--step 5`): 1,447 programs. 1,397 are unchanged and 31 change; every one of the 31 declares a built-in. 2 are the docs examples written to show the error. 29 are project-docs records kept as they were: pre-stdlib spline prototypes, the step 3 probe that pinned the old behaviour, primer and demo copies. The rest are 15 skipped (the baseline parser rejects them) and 4 too large, as always.
- Tests: `tests/builtin-names.test.ts` (67) pins the documented messages word for word, every declaration form, each kind of name, what stays allowed, the run-time backstop and the editor features. `tests/migrate-builtin-names.test.ts` (15) covers the codemod and its gate. About 45 older tests that declared built-in names were renamed, and the pins that asserted shadowing now assert the error. `project-docs/modules/verify/verify-step5-surfaces.ts` (32 checks) covers the CLI, the playground and VS Code bundles, and the editor features from both. `verify-step5-playground.mjs` drives the real playground: the error panel, then F2.

## [Unreleased] - 2026-10-30 (`const`)

### Added

#### Core

- **`const`** declares a variable that is never given a new value: `const margin = 10;`. It works as in JavaScript: the name can't be assigned again, but a const array or object can still change (`steps.push(10)`, `steps[0] = 20`, `box['w'] = 5`).
  - Assigning to a const is an error: `Cannot assign to margin — it is a const. Declare it with let if it needs to change`.
  - Declaring a const's name again in the same scope (with `let`, `const` or `fn`), or declaring a const with a name the scope already has, is an error that says to use another name. Two `let`s of the same name are still fine; the second replaces the first.
  - A function, loop or block can declare its own variable with a const's name. A const in a loop body or a function is a new const on each pass or call. Destructuring works: `const [a, b] = pair;`, `const { x, y } = point;`.
  - Most of these mistakes are reported before the program runs, at the line, even in a function that is never called. The rest are reported when the line runs: a function written above the const that assigns to it, or a const that shares its name with a parameter.
  - `@font family;` accepts a top-level `const family = "Inter";` as well as a `let`, and its error now suggests a const.
  - Editors: completion, hover, a `const` snippet, semantic highlighting marks consts readonly, the outline lists them as constants, and the formatter keeps `const` (it printed every declaration as `let`).

### Fixed

#### Core

- **A naming mistake no longer blanks the outline, inlay hints or formatting while you type.** A reserved name used as a variable (`let rad = 3;`) made the editor's outline and inlay hints return nothing for the whole file until it was fixed. The same would have happened for a reassigned const. They now ignore naming mistakes, which the error list still reports (`parse()` takes `{ namingChecks: false }`).

### Changed

#### Core

- **`const` is a keyword**, so it can't be a variable, parameter or bare object key any more, the same as `let` or `text` (a quoted key, `{ 'const': 1 }`, works). No program in the repository used it as a name, and none of the 215 programs saved on pathogen.studio contains the word at all.

#### Documentation

- docs/syntax.md "Variables": when to choose `const`, a "Three naming rules" list that now names every keyword (with the quoted-key workaround), and a `const` section with each error next to the program that causes it, shadowing, mutable contents, loops and destructuring. "let or const" where the docs listed only `let` (syntax.md, objects.md). docs/path-blocks.md `@font`: a const as the source, and why: reassigning a `let` doesn't change which font loads.

#### Development

- tests/const.test.ts pins the docs examples, both rules at compile time and at run time, eight shadowing forms, the editor features and `@font`. The keyword-registry test now expects `const` in every registry; the all-syntax fixture uses it. `project-docs/modules/verify/step4-probes/` and `verify-step4-surfaces.ts` check the CLI, the playground bundle and the VS Code bundle, including the editor features.

## [Unreleased] - 2026-10-30 (named functions are lexical)

### Changed

#### Core

- **Breaking: a named `fn` sees the variables where it is written, not where it is called** (lexical scope, as lambdas already did). A name in the body that isn't a parameter or a local `let` used to resolve in the *caller's* scope, so `fn f() { return amt; }` called from `fn g() { let amt = 7; return f(); }` returned g's 7, even with a top-level `let amt = 1;`. Now it returns that top-level 1, the `amt` around `f`'s definition, and if there is none, it stops with an error. The planned module system needs this: an imported function has to find its own file's names. What changes for a program:
  - **Most programs:** nothing. A function that reads only its parameters, top-level names and other functions behaves the same, unless a function that calls it declares its own variable with one of those names (the silent case, below). A top-level name can still be declared after the function, and two functions can still call each other in either order.
  - **A name only the caller has:** an error that names the variable and shows the fix: `Undefined variable: amt — a function sees the variables where it is written, not where it is called. Pass it in: add amt to f's parameters, fn f(amt), and pass it where f is called`. When the name is several calls away, the error also names the functions in between, which have to pass it along. The same holds inside a style value (`#{ stroke: col; }`, a `${…}` interpolation, a CSS function argument such as `brightness(level)`, `translate-x: dx`): there a failed lookup normally keeps the raw text, which would have written `stroke="col"` without a word, so this case stops with the error instead. Assigning to such a name says `Cannot assign to count here — … Return the new value instead: count = reset();`. A named fn applied with `<<` (a worker, or a `subscribe()` callback) gets the builtin's arguments, so its error says instead to write it where the name is visible, as a trailing block or a `let`-bound lambda (a lambda written directly after `<<` is not allowed).
  - **The silent case:** if the same name also exists where the function is written, the function now uses that one, with no error. In the example above, `g()` goes from 7 to 1. To spot it in an older program, look for a function that reads a name one of its callers also declares.
  - **Programs that work now:** a named fn written inside another function keeps that call's variables, so one returned from a factory works (it used to stop with "Undefined variable"). A caller's variable named like a built-in (`let round = 9;`) no longer hides the built-in from the functions it calls.

  Where a function *draws* is unchanged: always with the caller's pen. The editor's "Did you mean" fix still works on the new error.

#### Documentation

- docs/syntax.md "Scoping: where a function finds its names" (renamed; the old link still works) teaches the new rule: the `amt` example with its new results, the silent case, factories, passing values in as parameters, each error message next to the program that causes it, and the worker case with its lambda fix. The Lambdas section says lambdas are lexical "like named functions", and the editor's `fn` hover says the same. Added dated editor's notes to the blog posts "Lambdas come to Pathogen" and "Easing with lambdas", which said named `fn`s would stay dynamic, and corrected a comment in a post37 sample that said the same.

#### Development

- Semantics audit against the step 2 commit: 1,424 programs. 1,407 are unchanged. The only ones that change, and the only ones the recorder flags, are this change's own new docs examples: the factory now works, and the two examples written to show the new errors stop with them. No blog sample, existing docs example or project-docs program in the repository relied on the old rule.
- `scripts/export-workspace-sources.ts` copies every stored workspace, approval and review-queue source out of the `WORKSPACES` KV namespace into `tmp/kv-sources/<env>/`, read-only (it has no write path; prod needs `--confirm`), and `audit-semantics.ts --probe-dir` audits a folder of such files. Run on production before this change shipped: of 215 stored programs, the 205 that compile today are all unchanged with no name resolved differently, and the 10 that don't (a missing `;`) are unchanged too once the semicolons are added, or define no named function. No stored program needed migrating.
- tests/lexical-fns.test.ts (41 tests) pins the docs examples, every hint (including the functions-in-between note, recursion, path blocks, style values, and Grid and subscription workers), the hover, the code action, and the audit hook. The evaluator gains `__setScopeAudit`, a recorder that reports every name a named fn resolves differently under the two rules (one null check per lookup when off), and `scripts/audit-semantics.ts --step 3` tags programs from it and lists them, including the silent cases whose output didn't change. `project-docs/modules/verify/step3-probes/` and `verify-step3-surfaces.ts` check every kind of change on the engine, the CLI, the playground bundle and the VS Code bundle.

## [Unreleased] - 2026-10-30 (the drawing context follows the call)

### Fixed

#### Core

- **`ctx` and the pen belong to whatever is drawing right now.** Inside a `@{ }` path block, `ctx` was fixed at the block's start, so `@{ m 5 0; log(ctx.position.x); }` read 0. And every command, the block's included, rewrote the program's `ctx`, so after a block it still reported the block's cursor. A lambda drew with the pen of the place it was *written*: called inside a block after `M 50 50`, `polarLine(0deg, 10)` drew on the program's pen and the block got nothing, and `g.forEach() << worker` inside a block lost what it drew. Now `ctx`, and the pen a call draws with, is:
  - a path block's cursor, moving as the block draws;
  - a layer's pen inside `layer().apply`;
  - otherwise the program's pen.

  That holds for code written there and for any fn, lambda or callback called there. A lambda still takes its *names* from where it is written. `ctx.heading` and `ctx.start` follow too: inside a block, `ctx.heading` read `null` even after a line. Unchanged: a subscription callback's `ctx` is the program's final pen, `let saved = ctx;` is a snapshot, and `ctx.transform` inside a block is still an error.
- **Traced compiles are fast.** `ctx` was rebuilt after every command, copying the whole command history in trace mode; now it is computed only when read. A 100,000-command program compiled with trace on, as `--json` does, took 539 s and now takes 0.3 s. 5,000 commands inside one path block went from 308 ms to 35 ms.

### Changed

#### Core

- **A path block's rules hold for code called inside it.** In a fn or lambda called inside `@{ }`, an absolute command, `define PathLayer`/`TextLayer` or `layer().apply` is now an error, with the block's own message (e.g. "Absolute path command 'L' is not allowed inside path blocks. Use lowercase 'l' for relative commands"). Before, an absolute command there was quietly made relative, `define PathLayer` was accepted, and `layer().apply` failed with "Undefined layer". Stdlib shapes such as `circle()` still work there. `.draw()`, `.project()`, `text()` and nested blocks were already errors in a named fn, and now are in a lambda too. The relative-commands rule was only checked on the block's own lines, so an uppercase command inside an `if` or `for` body in a block was accepted. Inside a builder block such as `Pattern(…) {|p| … }` written in a block, it even leaked into the block's path. Both are errors now. Write functions meant for use inside blocks with lowercase commands.

#### Documentation

- docs/debug.md "ctx Object" says `ctx` is the pen drawing right now, in blocks, layers, fns, lambdas, callbacks and subscriptions, and that a saved `ctx` is a snapshot. docs/syntax.md "Lambdas" says a lambda takes its names from where it is written and draws where it is called (`ctx` is never captured). docs/path-blocks.md "Restrictions" says the rules hold for a function called inside a block.

#### Development

- tests/ctx-follows-call.test.ts pins every case, with the docs examples verbatim. The semantics audit gains step 2 tags. `project-docs/modules/verify/step2-probes/` and `verify-step2-surfaces.ts` check the cases on the engine, the CLI, the playground bundle and the VS Code bundle.
- Semantics audit against the step 1 commit: 1,410 programs. 1,394 are unchanged. 2 differ as expected: they are this change's own new docs examples. No program in the repository changes unexpectedly, and none hits the new block-rule errors. The boolean-operations failure matrices, re-run with a 20-minute limit, are unchanged except `failure-matrix.pathogen` (133,648 commands), which gave no result in that time and is the one program the audit couldn't check.

## [Unreleased] - 2026-10-29 (a move a shape ignores is a warning)

### Added

#### Core

- **The `ignored-move` warning.** The shape functions — `circle()`, `rect()`, `roundRect()`, `polygon()`, `star()`, `line()`, `quadratic()`, `cubic()` — `moveTo()` and the grid functions start a new subpath at the coordinates in their own arguments, so a move right before one has no effect: `M 85 52 roundRect(0, 0, 320, 220, 14);` draws the rectangle at (0, 0). That used to happen without a word. The compiler now warns at the call — "roundRect() draws at the coordinates in its own arguments, so the move to (85, 52) before it has no effect — put the position in its arguments instead" — naming the move's line when it is on an earlier one, and inside path blocks too. The output is unchanged, and in a loop the instances show as one ×N entry, like other repeated warnings. Functions that draw from the pen (`arc()`, `lineTo()`, `radialWedge()`, the splines, the context-aware functions) never warn, and neither does a move with extra coordinate pairs, which draws lines. `--strict=ignored-move` makes it an error. Across the blog samples, the project-docs programs and every docs and blog example (1,389 programs), it fires only on the docs example written to show it.

#### Documentation

- Debug & Console has a section on the warning ("A move a shape ignores") and lists its code, and the stdlib Path Functions introduction has a table of which functions start their own subpath and which draw from the pen. The NaN example on that page moved with `M radius 0` right before a `circle()`, a move the new warning flags; it is an `L` now, and the Strict mode section names that example instead of "the program above". The broken-lines retrospective's editor's note says the planned diagnostic has shipped.

#### Development

- The VS Code all-syntax fixture moved to a point and then called `circle()`; that move is an `L` now, so the fixture still compiles with no diagnostics.

## [Unreleased] - 2026-10-29 (a function named without its parentheses says so)

### Fixed

#### Core

- **A function used as a number names itself.** `PI` without its parentheses is the function, not π: `PI / 2` and `-PI` stopped with "Binary operator / requires numeric operands" or "Unary operator - requires numeric operand", `sin(PI)` returned NaN without a word, and `heading(PI)` put JavaScript source in its error. Each now says "`PI` is a function, not a number — call it: `PI()` (or, for an angle, write `1pi`)", for an operator, a comparison or `calc()`, and for an argument to a standard-library function ("sin(): argument 1 (`PI`) is a function, not a number — …"). User fns and lambdas get the same message ("`half` is a function, not a number — call it: `half(…)`"). `log(PI)` and `${PI}` in a template show `StdlibFunction(PI)` instead of the function's JavaScript source. A function is still a value: `let f = sin; f(0.5)` works as before.

#### Documentation

- The stdlib Constants section says `PI()`, `E()` and `TAU()` need their parentheses and points at the `pi` suffix for angles (π is `1pi`); Debug & Console says how a function displays in `log()`.

## [Unreleased] - 2026-10-28 (every published blog example parses)

### Fixed

#### Documentation

- **Every Pathogen example on the blog parses again.** 60 examples across 21 posts had stopped compiling, most of them written before `;` became mandatory between statements; they now have their semicolons. Some were out of date in other ways and now use today's language: an elliptical-fillet rotation and three `polarProject()` angles that needed units (`0.3rad`, `-0.5pi` — `PI` on its own is the function `PI()`), a variable named `layer` (a keyword; glyph extraction), and `...` placeholders, now `// …` comments. The heading post now says `ctx.heading` reads `null` at the start and after `M`, and no longer says `turn()` can set a heading when there is none (it rotates the current one). The broken-lines retrospective gets an October 2026 editor's note: a stdlib shape after `M` now parses when the statement ends with `;`, and still ignores the move, as the post warned; its bare style declarations now sit in a `#{ … }` block, so the example is checked. Formulas, signatures, routing tables and config snippets are tagged as text, SVG attributes as XML, and the three examples shown failing on purpose (two historical parse errors, half-typed code showing completions) as `pathogen invalid`.
- **The boolean-operations post draws its results where they belong.** It said a boolean result is always a PathBlock re-based to `(0, 0)`; a result now follows its receiver — a ProjectedPath in, a ProjectedPath out, in page coordinates — so `drawTo(0, 0)` moved each result's first point instead, and the closing example's sample dots no longer sat on its outline. The examples now project shapes where they go and `.draw()` the result, the prose states the receiver rule (with an editor's note), a chain that called `.project()` on a ProjectedPath is fixed, and a variable named after `circle()` is now `disc`.

### Changed

#### Development

- `tests/docs-examples.test.ts` checks the blog's examples as well as the docs', with a floor on how many each holds. `scripts/build-blog.ts` registers a plain `text` language, so those fences render as typed instead of being guessed at by auto-detection, and `website/blog/CLAUDE.md` lists the tags and the parse rule.

## [Unreleased] - 2026-10-28 (`ctx.heading` with no direction reads `null`)

### Fixed

#### Core

- **`ctx.heading` reads `null` when no direction is set** — before `heading()` or a drawing command sets one, and after `M` clears it. Reading it there was an error ("Property 'heading' does not exist on context object") while the stdlib docs said it read as undefined; the docs now say `null` and show `ctx.heading == null` as the test for it (not truthiness: a rightward heading is `0`). `layer(…).ctx.heading` behaves the same, and the JavaScript API's `compileWithContext(…).context.heading` is still `undefined` there.

## [Unreleased] - 2026-10-28 (builder blocks and a stray `return`)

### Fixed

#### Core

- **A builder block's last line may leave off the `;`.** `LinearGradient(…) {|g| g.stop(1, Color('#2a9d8f')) }` — and the same in the other gradients, `Pattern`, `Marker`, `Grid` and the seven filters — stopped the program with "[object Object]" or "undefined": a block body's last line without `;` counts as its result, and nothing caught it. Builder blocks don't use a result, so that line now runs as the statement it would be with the `;`, and an explicit `return` ends the block early, as it does in a subscription callback.
- **A `return` outside a fn, a lambda or a `{|…| }` block is a positioned error** — "Line N: 'return' is only valid inside a fn, a lambda or a {|…| } block" — at the top level, in a layer's `apply` block or in a path block, where it also used to come out as "[object Object]".

## [Unreleased] - 2026-10-28 (every published docs example parses)

### Fixed

#### Documentation

- **Every Pathogen example in the docs parses again.** 131 examples had stopped compiling, most of them written before `;` became mandatory between statements: the first example on Getting Started, every example on the Examples page, and blocks across the stdlib, layers, syntax, color, gradients and path-blocks pages. Copying one gave "Parse error … Missing ';'". They now have their semicolons. A few were out of date in other ways and now use today's language: a path block built from `M()`/`C()` calls and a four-argument `project()` (gradients), `layer PathLayer(…)` (color), `radians()` (layers), bare numbers where an angle needs a unit (layers, path blocks), `/* … */` placeholders (Pathogen has no block comments), a parameter named `layer` (a keyword, in stdlib), `polygon(5, 40)` (path blocks), and the old `${` style opener inside two JavaScript `compile()` examples (layers). The TextBlock section on escaping `${` was written for the old style opener; it now shows a real `${…}` in text, escaped and not. The text-rotation note in layers no longer says a bare number is radians (a rotation literal needs a unit), and the gradients page says a contour may end with `z` as well as `closePath()`. Blocks that show compiler output, signatures or grammar are tagged as text and render as plain text, and SVG output is highlighted as XML.

#### Development

- `tests/docs-examples.test.ts` parses every untagged or ```` ```pathogen ```` code block in `docs/`, reading the pages with the same Markdown parser the docs build uses, so an example that stops parsing fails the suite. A block that shows Pathogen failing to parse on purpose is tagged ```` ```pathogen invalid ````, which the site renders exactly like ```` ```pathogen ````. Examples are parsed, not run: one that leans on an earlier block is fine, and one that only fails at runtime isn't caught.
- `scripts/build-docs.ts` registers highlight.js's plain-text and XML languages, so ```` ```text ```` blocks render plain and ```` ```xml ```` blocks as XML instead of being auto-detected.

## [Unreleased] - 2026-10-28 (a literal `${` in template literals)

### Fixed

#### Core

- **`\$` in a template literal now gives a literal `$`.** `` `\${count} items` `` already kept `${count}` from being interpolated, but the backslash stayed in the string, so the text read `\${count} items` instead of `${count} items`, the escape `docs/textblock.md` documents. Template literals in text, logs and style values all go through the same step. No program in the repository uses `\$` apart from that docs example.

## [Unreleased] - 2026-10-28 (boolean operations no longer run out of memory)

### Fixed

#### Core

- **`union()`, `difference()`, `intersection()`, `xor()` and `cut()` no longer run out of memory when two curves can't be told apart.** The search that finds where two curves cross never gave up. When one curve was a speck lying on the other (a few hundred-millionths of a unit long), or the two shared a stretch of the same curve, it split both into more and more pieces until the compiler ran out of memory. A ten-line program could hit it, and so did glyph unions: one cell of the boolean-operations failure matrices (Raleway ExtraLight "Encyclopedia" at tracking 0.7) never compiled. The search now stops after 100,000 steps and takes the points where one curve's end lies on the other, or, if neither end does, the places the search had narrowed in on. The most any curve pair in the 96 glyph unions of those matrices needs is about 17,000 steps, and a pair that finishes within the limit takes the same path as before. Two curves that just touch at a tangent point can need more; they used to get there slowly (about a second for one pair) and now stop at the limit, so the touching point can land slightly differently. In the test case it moved from x = 15.0004 to x = 14.9997, against a true touching point of x = 15. None of the 1,232 programs in the repository that the semantics audit can run changed. Two shapes that share a stretch of the same curve still draw that stretch twice, joined by a straight line inside the shape. The default nonzero fill is right, but a stroke or `fill-rule: evenodd` shows the extra piece.

#### Development

- The boolean-operations failure matrices (`project-docs/path-block-boolean-operations-audit/failure-matrix*.pathogen`) draw each union over its glyphs again. They drew it with `drawTo()`, which on a ProjectedPath moves the path's first point to the target, so every overlay sat off its glyphs by the word's first point. They now also declare their canvas with `define ViewBox` instead of a comment, and the original matrix's difference column, which called `project()` on a ProjectedPath (it has none) and stopped the program, compiles.

## [Unreleased] - 2026-10-26 (a path argument is evaluated once)

### Fixed

#### Core

- **A path command's arguments are evaluated once.** Each argument used to be evaluated a second time to move the pen, so anything with state ran twice. `L c.pick() 0` skipped every other element of a `Cycler` (`L 10 0 L 30 0` instead of `L 10 0 L 20 0`). A fn with side effects called on the line after a path command ran twice. `L calc(random() * 100) 0` wrote one number and moved the pen by another, so `ctx`, `polarLine` and the other pen-dependent calls after it started from a point the drawing never reached. Programs without state in their path arguments produce the same bytes as before (all 1,386 programs in the repository that the audit below could run give the same result), and each expression argument is now computed once instead of twice.

#### Development

- `scripts/audit-semantics.ts` compiles every Pathogen program in the repository (blog samples, docs and blog fences, project-docs programs, the playground's templates, the VS Code fixture) with the evaluator at a baseline commit and with the working tree, and sorts what changed. Both runs get the same seeded `Math.random` and fonts; the comparison covers the error message, the whole compile result and `generateSvg()`. Trace is on unless the program draws more than `--trace-limit` path commands (20,000 by default): trace mode copies a pen's whole history after every command, so a traced compile of a very long program never finishes. Programs run in small batches in separate processes. A program that runs out of memory or gives no result within `--timeout` seconds (240 by default) is listed as too-large, and the rest of its batch runs in a fresh process. `--probe` adds files that aren't in git yet, such as a step's positive controls. `--after-dir` compares against a snapshot folder holding a `src/` instead of the working tree, so edits made elsewhere during a run can't leak in. `scripts/lib/markdown-fences.ts` is the fence reader it shares with the style-opener codemod.
- `project-docs/modules/verify/step1-probes/` holds one program per case of the bug plus a control, and `verify-step1-surfaces.ts` runs them through the engine, the CLI binary, the playground's browser bundle and the VS Code extension's bundled compiler.
- `project-docs/modules/05-phase-0a-audit.md` and `06-phase-0a-plan.md`: what the audit for the language change (lexical fns, the drawing context following the call, `const`, built-in names) found, the decisions taken, and the plan.

## [Unreleased] - 2026-10-23 (one font loader for every tool; fonts in the VS Code preview)

### Added

#### Core

- **One font loader for the CLI, the VS Code preview and the language server** (`src/host/`, with the Node pieces in a new `pathogen-lang/node` entry). `@font` file paths follow one rule set everywhere: `./` and `../` start at the file, `/` at the project folder; forward slashes; exact letter case; no leaving the project folder, symbolic links included. A link that leads outside the project, or passes through an outside folder on its way back in, leaves it whatever is there: nothing outside the project is ever looked at, so the messages never say what exists there. A project folder, or a program's folder, spelled in another letter case than on disk (`--root=MY-PROJ`, `POSTERS/main.pathogen` for `posters/`, or the `c:\` VS Code hands over for `C:\`) is the same folder. Family names are looked up on the computer first, then downloaded from Google Fonts as one complete font file into a shared cache (`~/Library/Caches/pathogen-lang/fonts` on macOS, `~/.cache/pathogen-lang/fonts` on Linux, `%LOCALAPPDATA%\pathogen-lang\fonts` on Windows; `PATHOGEN_CACHE_DIR`), checked for a newer release every 30 days. A cached copy is used when Google can't be reached. A download gives up after 30 seconds with no data, so a large CJK font still finishes on a slow link, and is abandoned past 64 MB or 10 minutes. Font files come only from `fonts.gstatic.com`, and redirects aren't followed. The cache folder is shared by every tool and version, so a cached file that isn't a complete font, or an index entry that doesn't check out, counts as a miss; concurrent writers never share a temporary file.
- **Damaged files are caught at their `@font` line**: a font file cut short, a WOFF2 file that won't decode, a folder named as a font (`@font "./fonts"`, `@font "/"`) and a `pathogen.json` that is a folder each get a message saying so, instead of an opaque failure in the first glyph call or a stack trace.
- **Projects and `pathogen.json`.** The project folder is the nearest folder with a `pathogen.json`, from the program's folder upward, stopping before your home folder (recognized however the program's folder is spelled); otherwise the program's folder. v1 has one key, `main`; a byte-order mark at the start of the file is ignored. This repository now has one at its root.
- **CLI:** downloads Google fonts by default (`--offline` or `PATHOGEN_OFFLINE=1` turns that off); `--root=<folder>` sets the project folder; `pathogen-lang <folder>` compiles the `main` in its `pathogen.json`. Font problems print as `file:line:col: error:` / `warning:` and count toward `--json` and `--strict`. Two new warning codes: `font-weight` (the nearest weight was used) and `font-load` (a family was skipped because downloads are off). Code from `-e` or standard input, with `--root` naming a folder the current folder isn't in, starts its paths and its search for a family's `fonts/` folder at that folder; a file outside the `--root` folder still compiles unless it has an `@font` path. A program without `@font` reads no files, as in the editors, so a broken `pathogen.json` it doesn't need can't stop it.
- The installed-font search looks inside a family's `static/` folder, so a family unzipped from Google Fonts into `fonts/` works as is, and in macOS's `/System/Library/Fonts/Supplemental` (Georgia and friends). System font folders are searched two levels deep (Linux keeps families in `/usr/share/fonts/truetype/<family>/`), Windows' per-user font folder is searched, installed file names match in any letter case and Unicode form on every system (two Linux names that differ only in case are both tried), macOS's own names are found (`Georgia Bold.ttf`, `Times New Roman Bold.ttf`), and so are the files of a family that comes in optical sizes as Google's download names them (`Inter_18pt-Bold.ttf`; the smallest size is used), a file named `fonts` doesn't hide a `fonts/` folder above it, and an installed file that isn't a complete font is passed over. `PATHOGEN_FONT_DIRS` is split on `;` on Windows. `.woff2` files are decoded. A project path whose name differs from the file on disk only in Unicode form (macOS can store "é" as "e" plus an accent) finds the file.
- Library: `resolveFonts` reports `retryable` (a stand-in weight after a network failure) beside `downloadsSkipped`; `pathogen-lang/node` adds `projectEntry` (a program's project path, spelled as on disk). `planFontDirectives`, `resolveFonts`, `buildFontRegistry`, `parseProjectFile`, `classifyFontSource`, `fontFaceCss`, `addFontData` and the Google Fonts helpers are exported; `getDiagnostics(document, { fonts })` accepts the fonts a host loaded. `pathogen-lang/node` exports the Node font host (`createNodeFontHost`, `findProjectRoot`, `loadProjectFile`, `defaultCacheDir`, `systemFontDirs`, …); the README shows how to load a program's fonts with it.

#### VS Code Extension

- **The preview loads fonts.** `@font` with `PathBlock.fromGlyph`, `TextBlock.toPathBlock()` and `Font.*` work in the preview, from the same font file the CLI uses, and the geometry is byte-identical to the CLI's (checked for a project font file and a downloaded Google font). Live `<text>` renders in the loaded face, and curated families that `<text>` names only in a style block are loaded for display, as in the playground. Font warnings show in a bar under the toolbar; a font error stops the compile, as in the CLI.
- **The Problems panel shows what a real compile would**: font problems at their `@font` lines, and every warning and error after a font call (diagnostics used to stop at the first one). Diagnostics never wait for a download: they run with installed and cached fonts first and refresh when the download lands. A weight that stood in because the network failed is retried after 10 seconds in the preview and the Problems panel, as an error is, so the requested weight appears once the network is back.
- The extension doesn't run in Restricted Mode (`untrustedWorkspaces: { supported: false }`), so an untrusted folder can't read files or download.

#### Playground

- A file path in `@font` is skipped with a warning that names the Google family to use (`Use the Google Fonts family instead: @font "Raleway" 700;`); it used to be skipped silently. `@font` source mistakes — `"serif"`, `"Inter.ttf"`, a web address, `@font` inside a block — stop the compile with the CLI's message at their line.

#### Documentation

- `docs/projects.md` (new, "Projects and Files"): the project folder, `pathogen.json`, writing paths, each tool, errors.
- `docs/cli.md`: "Compile a Folder" and "Fonts and Files". `docs/path-blocks.md`: "Font Loading by Environment" rewritten for every tool. `docs/fonts.md`: complete fonts vs browser slices — Raleway Bold has 936 characters in the complete file and 856 in the slices, from the same release (the old "older download" explanation was wrong). `docs/security.md`: "Compile-side inputs". `docs/debug.md`: the new warning codes.
- Blog posts "What's in the Font?" and "The VS Code Developer Experience" carry dated update notes.
- README: the Quick Start, Library Usage and Syntax Overview examples compile again (they predated mandatory semicolons; `circle()` now prints relative arcs; `compile()` returns an object, so the example reads `result.layers[0].data` and shows `generateSvg`), the math list says `ln`, `PI()` and `TAU()`, the CLI options list `<folder>`, `--root` and `--offline`, the examples run `npx pathogen-lang` (npm's `pathogen` is an unrelated package, so `npx pathogen` works only after an install), and doc links point at pathogen.studio so they work on npmjs.com.

### Changed

#### Core

- **CLI: a font that can't be loaded is an error** (it was a warning): a missing or unreadable file, a family that is neither installed nor on Google Fonts, a failed download. With downloads turned off on purpose, a family that isn't installed or cached is a `font-load` warning, and only the calls that need it fail. With downloads on or off, a family installed at another weight stands in, with a `font-weight` warning, when Google Fonts can't supply the weight asked for (doesn't serve the family, can't be reached, or the download fails), so downloads on never do worse than downloads off.
- **Stricter `@font` paths in every tool**: `"Inter.ttf"` needs `./`; `"fonts/Inter"`, computer paths (`/System/…`, `C:\…`, `~/…`), backslashes, web addresses and paths that leave the project folder are errors that say how to fix them. A leading `/` now means the project folder. Every `@font` program in this repository was compiled under the new rules (`project-docs/modules/verify/font-sweep-offline.md`); one demo used an absolute macOS path and now names the family.
- **The CLI uses the network** to download Google fonts unless told not to.
- An installed `Family.ttf` without a weight in its name counts as weight 400 only; it used to stand in for any weight.

#### Development

- `tests/setup.ts` sets `PATHOGEN_OFFLINE=1` and an empty cache folder, so tests never download fonts or read this machine's cache. `vitest.config.ts` maps `pathogen-lang` and `pathogen-lang/node` to the sources.
- `scripts/build-vscode-extension.ts` ships `pathogen-lang/node` (with an `exports` map) and its `woff2-encoder` dependency, and refuses to package unless the bundle loads the font host and decodes WOFF2.
- `project-docs/modules/`: the modules survey (v1) and decision log, the phase 0b plan and its review corrections, review dispositions, and the verification kit — `verify-vscode-fonts.mjs` (extension host, real webview under its CSP, bundled language server; 19/19), `verify-playground-fonts.mjs` (6/6), `sweep-font-programs.ts` (the repository's 73 `@font` programs, and all 299 blog samples under `--strict=non-finite`), `live-google-fonts.pathogen`, `smoke-node-entry.mjs`, `probe-sfnt-real-fonts.ts` (the font-file completeness check against 537 real fonts), `readme-node-example.ts` and `readme-node-example-v2.ts` (every README example against the built package), and `georgia-weights.pathogen` (macOS font names and the online weight fallback, live).
- `tests/host/node-host.test.ts` drives downloads through a real HTTP server on `127.0.0.1` (redirect refusal, stall, size and time limits) and checks that `.woff` and `.woff2` files made from the Inter fixture draw exactly its glyphs. `tests/host/font-bytes.ts` makes the smallest font file the loader accepts, and a real WOFF 1.0 file from a TrueType one (the repo's `fonts/Raleway/*.woff` hold WOFF2 data).

### Fixed

#### Playground

- The no-worker fallback dropped the `partial` flag of fonts Google serves in slices, so `Font.*` there saw only the slices loaded so far.
- The playground's hand-kept `WarningCode` union had fallen three codes behind; it is in sync and guarded by `tests/playground-warning-codes.test.ts`.

#### VS Code Extension

- The preview no longer gains a duplicate set of listeners each time it is closed and reopened, and an edit to another `.pathogen` file no longer replaces the one on show. A preview that was hidden and shown again shows the current file.

## [Unreleased] - 2026-10-23 (blocks share the program's fonts, strict mode and statements)

### Fixed

#### Core

- **`PathBlock.fromGlyph` and `Font.*` inside `@{ }` and `&{ }`** said "no fonts were loaded" even when `@font` had loaded the font: a block evaluates with its own state, and that state left out the loaded fonts and the missing-glyph and Font-coverage reports. Every program-wide part of the state is now shared with blocks, and a new field that is neither shared nor listed as block-local fails to compile.
- **`--strict` reaches inside blocks.** A NaN or Infinity inside `@{ }` stayed a warning even under `--strict` / `--strict=non-finite`. All 299 blog samples still build with `--strict=non-finite`.
- **Statements inside `&{ }` behave as they do at the top level.** `x = 2` updates the variable declared outside the block (it created a hidden copy); `arr[i] = …`, `o['k'] = …` and `enum` definitions run (they were skipped); `let r = blk.draw()` binds the drawn path's result; assigning to an undeclared name is the usual positioned error.
- **`sub.unsubscribe()` inside a block in a subscription callback** stops delivery, as it does outside the block (it was ignored).

### Changed

#### Core

- `.subscribe()` inside a path block or text block is an error: `Cannot call .subscribe() inside a path block. Subscribe outside the block.` Such a subscription was never delivered, silently. Subscribing inside a loop or a function still works.

#### Documentation

- `docs/textblock.md` lists assignments and `enum` among the statements a text block can use, and `define ViewBox` and `.subscribe()` among those it can't; `docs/subscriptions.md` says not to subscribe inside a block.

## [Unreleased] - 2026-10-19 (the Font namespace: what a font contains)

### Added

#### Core

- **`Font.info(styles)`, `Font.characters(styles, selection?)` and `Font.glyphs(styles, selection?)`** — ask a font loaded with `@font` what it contains. `Font.info` returns names (family, style, version, designer, license…), metrics scaled to the style's font-size (cap height, x-height, ascender…) and coverage: character / glyph / unmapped counts plus the Unicode **scripts**, **blocks** and **categories** present, with counts. `Font.characters` returns the characters as a string; `Font.glyphs` returns them as glyph PathBlocks, identical to `PathBlock.fromGlyph` for the same characters, and warns above 5,000. A selection is a script name (`"Cyrillic"`), a block name (`"Latin-1 Supplement"`), a category (`"digit"`), an array of code points (`(48..57)`), or an object combining them (`{ script: "Cyrillic", category: "letter" }`); unknown names suggest the closest. Glyphs that no character maps to (alternates, ligatures) are counted but not listed.
- **New glyph properties** on every glyph PathBlock (`fromGlyph` too): `script`, `block`, `category`, `isLetter`, `isDigit`, `isPunctuation`, `isSymbol`, `glyphName`.
- Unicode 16 block and script tables (`src/evaluator/unicode-data.generated.ts`, `npm run generate:unicode-data` from vendored UCD files). Completions, hover and signature help for `Font.*`, the info object and the new properties are generated from `pathogen-api.ts`.

#### Playground

- `Font` calls on a family Google serves in slices fetch exactly the slices they need (a script, block or code-point selection) or all of them (`Font.info`, unselected or category calls; a banner note says how many). A program that fails because a selection was empty before its slices arrived is retried once they're loaded. Failed slices wait 60 s before another attempt. Measured on Noto Sans SC after loading all 101 slices: about 70 ms more per keystroke.

#### Documentation

- `docs/fonts.md` (new): the three functions, selections, categories, the new glyph properties, slice loading, errors. Every example compiled through the CLI; content-reviewed (12 findings applied).
- **Blog: "What's in the Font? Reading the Packing List"** (`website/blog/whats-in-the-font.md`, samples in `website/blog/samples/post57/`). Five samples climb from `Font.characters(styles, "digit")` to a type specimen that reads its name, metrics, Latin-1 letters and script coverage from the font and lays itself out for any family (checked with 11 families across the CLI and the playground). Content-reviewed (19 findings applied).

### Fixed

#### Core

- The editor no longer shows a false "font is not loaded" error on every `Font` call. Editor diagnostics run without fonts; `Font` calls now report that the same way `fromGlyph` does, so the check recognises it and stays quiet.
- `Font.info` reported Google-served weights under the variable font's default name ("Raleway Thin", "Raleway Thin Bold"). It now reports the family that was loaded ("Raleway", "Raleway Bold").

### Changed

#### Core

- **Snapshot images can be up to 50 MB** (was 12 MB). The API no longer copies uploads in memory: sizes come from the uploaded file, format checks read only its first bytes, and the file goes straight to R2. Verified with a 49 MB upload against the local Workers runtime.

#### Development

- `project-docs/glyph-listing/`: proposals v1/v2 with the decisions, CLI doc-example renders, playground verification (`verify/verify-font-namespace.mjs`, 10/10 against real Google Fonts) and the keystroke measurement; review dispositions in `reviews-disposition.md`.

## [Unreleased] - 2026-10-19 (workspace snapshots)

### Added

#### Playground

- **Snapshots.** One button saves the picture in the preview together with the exact code that drew it. A split **Snapshot** button sits between Refresh and Console (the count half opens the workspace's snapshots); fullscreen preview has a camera button under Refresh and a tray of this visit's snapshots. A small panel takes a name and an optional note, then confirms with *Saved · View snapshots · Undo*. The image is captured at the click, so pressing Refresh while naming doesn't change it; the code is the code of the last successful render, and the panel says so when the editor has unrendered edits. The button is disabled while compiling and on errors. Signed-out users are asked to sign in; a scratch buffer is saved as a new workspace first. A failed upload keeps the capture for Retry or Download SVG, and closing the panel mid-upload doesn't cancel it.
- **`/workspace/:id/snapshots[/:n]`**: the stock mini-workspace shows the stored SVG and code (nothing recompiles), with name, details and an editable note beneath and a filmstrip of every snapshot (←/→ to step; Newest / Oldest / With notes). Copy code, Start new workspace, Export… (the normal dialog; the legend lists the snapshot's code) and ⋯ Rename / Delete live in the breadcrumb bar. Deleting a workspace now names its snapshot count in the confirmation.

#### Core

- **Snapshots API** on the API Worker: `POST/GET /workspace/:id/snapshots`, `GET /snapshot/:sid[/svg|/code|/card]`, `PUT/DELETE /snapshot/:sid`, `POST /snapshot/:sid/workspace`. Signed-in, owner-only; both POSTs require `X-Pathogen-Snapshot` so they are CORS-preflighted. Limits: 12 MB SVG, 1 MB code, 500 per account (enforced atomically). Stored SVG is served with a script-blocking CSP. Deleting a workspace deletes its snapshots (batched R2 deletes plus a prefix sweep). D1 migration `0003_snapshots.sql` — applied to production on 2026-10-19.

#### Documentation

- `docs/snapshots.md` (new): taking, browsing, exporting and starting from snapshots, the random re-roll caveat up front, deletion with the workspace, and limits. `docs/exporting.md` points to exporting from a snapshot. Content-reviewed (4 personas, 20 findings applied).
- `docs/path-blocks.md` / `docs/markers.md`: `boundingBox()` and `centerPoint()` count moves that draw nothing — the box follows the pen, not the ink — with a table, which results are ink-only, and the recipe for the ink box (94819a5).

#### Development

- `tests/api/snapshots.test.ts` runs the snapshot SQL against real SQLite (`node:sqlite`) built from the migration files; race, batching and cascade tests are mutation-checked. `tests/playground-snapshots.test.ts` covers capture, the changed-line helper and the SVG sanitizer used before export.
- `project-docs/snapshots/verify/verify-snapshots.mjs`: puppeteer end-to-end run against the local stack (42 checks, light + dark screenshots).
- Snapshot design trail in `project-docs/snapshots/`: mockups v1–v3, primer, docs and code review dispositions.
- `project-docs/domain-survey/`: beginner / intermediate / advanced project ideas for all 50 domains (4f70154).

### Changed

#### Playground

- The thumbnail service's hero rasterizer moved to `utils/svg-raster.ts`, shared with snapshot cards (same output).

## [Unreleased] - 2026-10-03 (smooth curves in stroke geometry; a piece that starts at the pen)

### Added

#### Core

- **`translateStartPointTo(x, y)` and `translateCenterPointTo(x, y)`**, on PathBlock and ProjectedPath. The same geometry, shifted so its first drawn point — or the centre of its drawn shape — sits at `(x, y)`. A `cut()` or `dash()` piece keeps the place it had in the path it came from, which is what lets pieces reassemble and also means `M 200 70 piece.draw()` does not start the piece at the pen; `piece.translateStartPointTo(0, 0).draw()` does, and `translateCenterPointTo(0, 0)` centres it there. Closure, subpaths, length and labels are untouched (`subPath(0, 1)`, the nearest older spelling, drops the `z`). The result carries `anchor`, so `result.drawTo(anchor.x, anchor.y)` puts it back. The receiver decides the type: a PathBlock in block coordinates, a ProjectedPath in page coordinates. This closes placement audit V3 by giving the intent a name instead of a warning. Completions, hover and signature help are generated from the declarations.

#### Documentation

- `docs/path-blocks.md`: a section for the two methods under Transforms, with the three-way "where it sat / starts at the pen / centred on the pen" example; the `anchor` section and the "Where the result lands" table cover them; the cutting and dash sections point at them. Content-reviewed (4 personas) and code-reviewed; findings and dispositions in `project-docs/placement-audit/reviews/translate-point-2026-10-03.md`.

### Fixed

#### Core

- **`dash()`, `outline()` and `startAt()` treat a smooth command as the curve it is** (ISSUE-030). An `s` or `t` takes its first control point from the command before it, and stroke geometry measured and split each command alone. An `s` came out 0.3% short; a `t`, which has no control point of its own, was cut as a straight line — on `@{ q 20 30 40 0 t 40 0 t 40 0 }` a `50%` dash returned a first piece 18% too long — and `outline()` capped a path ending in a smooth command along the wrong direction. The subpath grouping all three methods share now resolves smooth commands first, so a smooth spelling dashes and outlines identically to its explicit `c`/`q` spelling. Compared over all 294 published samples before and after: none changed.

#### Development

- `project-docs/placement-audit/probes/count-warnings.sh` — compiles every published sample with `--json` and lists the warnings carrying one code. The sample render comparison cannot see a warning; this is the measurement a new warning needs before it ships.
- **Placement audit V3-A measured, not shipped.** The proposed `cursor-dependent-placement` warning was built as a spike and compiled against every published sample: 1652 warnings in 33 of 294 files, all of them the documented reassembly idiom (`M x y piece.draw()` for every piece). The spike is reverted and kept as a patch with the measurement in `project-docs/placement-audit/v3a-spike/`; the brief and the violations list record the result.
- Placement audit trail for the two translate methods: probe rows in `probes/cases.tsv` and the regenerated `02-surface-matrix.md`, a diagram and a three-surface probe in `v3-translate/`, the decision recorded in `v3a-spike/README.md`, the brief and the violations list.
- Correction to 18752f5's message: four of the five ISSUE-030 tests fail on the previous source. The fifth (a smooth command that opens a subpath) held before the fix too and is a guard, not a regression test.

## [Unreleased] - 2026-09-26 (the placement audit's open items close)

Everything the 2026-09-24 placement audit (`project-docs/placement-audit/`) left open and
had a recorded fix for. Three defects fixed, one decided as-spec and documented, the docs
brought in line with the measured behaviour, the audit's own regression script made
truthful, and the two design items written up as a brief.

### Fixed

#### Core

- **Conic gradients honour the viewBox origin, on all three surfaces** (ISSUE-027). Every conic path assumed the viewport was `(0, 0) → (W, H)`: with `define ViewBox(-100, -100, 200, 200)` the `<pattern>` tile that carries the gradient sat at `x="0" y="0"` and repeated, so the visible area showed wrapped quadrants instead of the wheel the author centred — in the CLI, the playground (WebGPU and Canvas 2D) and the VS Code preview alike. One rule now, `resolveConicPlacement`, and it is *tile-local*: SVG draws pattern content in the tile's own coordinates and the rasters cover the same tile, so every renderer subtracts the origin from the centre and only the `<pattern>` is placed at the origin. Verified pixel-for-pixel against a `0 0 200 200` control on every surface and the live playground (`project-docs/placement-audit/verify/d5/`); the committed conic-parity renders are unchanged. No published sample was affected.

- **`ProjectedText.polarProject()` keeps a cumulative `origin`** (ISSUE-028). Called on an already-projected value it stored only the shift it had just applied, discarding the prior origin; the text landed right, but a later `.drawTo(x, y)` — which subtracts `origin` — landed off by the discarded amount. `t.project(50, 100).polarProject(…).origin` now reports the same point as the unchained call. Pinned by an origin-invariant matrix over every ProjectedText producer.

- **The `marker` style shorthand now renders** (ISSUE-031). `#{ marker: dotMarker; }` was written to the SVG as a `marker="url(#dot)"` attribute, which no browser honours (`marker` is a CSS property, not a presentation attribute), so a layer styled with the documented shorthand showed no markers at all. It is now expanded into `marker-start`, `marker-mid` and `marker-end` at declaration time, so a later `marker-end:` still overrides it. Found while drawing the V7 marker-space diagrams.

- **`dash()` resolves a `%` against exactly the number `.length` reports** (ISSUE-029). The denominator was a second length function that measured a smooth `s` segment differently (0.02% on the measured receiver). The combined-total rule itself stays — one absolute dash length across all subpaths, like SVG, with the pattern restarting per subpath — and is now documented, with the per-contour recipe (`.contours`) and the note that a `%` in a *layer* style block is SVG's viewport-diagonal percentage.

#### Documentation

- **`drawTo` is documented per receiver.** A PathBlock seats its frame origin at the target (so a leading `m` offsets the ink); a ProjectedPath seats its first inked point; a ProjectedText its `origin`. The page had stated the ink contract for every value.
- **Pivots are documented per receiver** — a table for `mirror`, `rotate`, `scale` and `rotateAtVertexIndex`: block origin `(0, 0)` on a PathBlock, `startPoint` on a ProjectedPath. The `mirror` and `scale` intros said "start point" for both; the runtime never did that on a block.
- **`rotateAtVertexIndex` on a PathBlock says the index is unobservable** (the result is re-based, so every index yields `rotate(angle)`), and shows `rotate(angle, p.vertices[i])` for the pivot people wanted. Deliberately unchanged behaviour (audit D6).
- **`polarOffset` returns `{dx, dy}`**, a relative step; the stdlib page said `{x, y}`. The `polarMove` example next to it did not parse (no semicolons) and now does.
- The `subPath` example on a ProjectedPath still said "PathBlock, normalized to (0,0)" — stale since the receiver-decides change; it now draws the slice in place.
- `docs/cli.md`: the styling examples heading no longer collides with the page's Examples anchor, and the ten `.svgx` mentions are `.pathogen`.
- `docs/textblock.md` states that a ProjectedText's `.origin` is cumulative; `docs/gradients.md` states that a conic gradient fills the viewBox whatever its origin.

### Added

#### Core

- **`Marker.fromPathBlock(id, shape, styles?, anchor?)`** — a marker whose viewBox *is* the shape's bounding box, its size the box, its reference point the box's centre or any `BBoxAnchor` (`BBoxAnchor.Right` for an arrowhead's tip). A numeric `stroke-width` in the styles pads the box by half of it so the stroke is not clipped. A `ProjectedPath` is fitted where it is. The result is an ordinary marker: `.append()` and every mutable property still work. Placement audit V7, the conversion users reached for by hand: a block centred on its own origin (`circle()`, a glyph contour) appended to a default `0 0 w h` marker lost three quadrants, and a projected shape never appeared.

- **The `marker-space` warning.** At the end of the program every marker is checked once: an appended shape whose bounding box is not inside the marker's final viewBox is reported, naming the span and the viewBox, and saying when the shape was a `ProjectedPath` that kept its page coordinates. Checking at the end means assigning `viewBox` after `.append()` is honoured. `--strict=marker-space` makes it an error. No published sample trips it.

### Development

- **Two named constructors for derived PathBlocks** (audit V8): `fromCommandsKeepingFrame` and `fromCommandsRebased` replace `buildPathBlockFromCommands(cmds, origin?)`, whose `{ x: 0, y: 0 }` argument *preserved* the frame — read as "put it at the origin" it meant the opposite, and each of 22 call sites had picked by hand. Renamed to what each already did; all 294 published samples render byte-identically before and after, and the probe matrix is unchanged. The naming made one thing visible: `offset` and `mirror` re-base, and only look frame-keeping because a block literal's first command starts at `(0, 0)`.
- **The audit's regression script tells the truth.** Its D7 probe printed PRESENT for a fixed bug (it expected the old output; the fix rejects the program), and its D2 probe tested for the deliberately unbuilt full fix rather than the mitigation. Both rewritten; probes added for D5, D8 and D9; text receivers added to the placement matrix (V9), where the D8 defect shows as a non-zero origin drift.
- `project-docs/placement-audit/probes/compare-samples.sh`: render every published sample to SVG and diff two such directories — the safety net for behaviour-preserving evaluator refactors, checked in this time.
- Trackers: ISSUE-002 closed (re-measured fixed; pinned by a test), ISSUE-025 given the RESOLVED marker it had been missing since its fix, ISSUE-027/028/029 registered and resolved, **ISSUE-030 registered** — stroke geometry measures `s`/`t` commands without their reflected control point (0.3% short on the measured segment), so dash pieces on smooth curves re-measure a few tenths of a percent off; deliberately not folded into ISSUE-029.
- `project-docs/placement-audit/07-design-brief.md`: options and a recommendation for V3 (injected vs authored position — a provenance field carried by the two constructors, with a warning) and V7 (the Marker edge — a warning naming both spaces, then `Marker.fromPathBlock`). Nothing built; each ends with the decisions it needs.

## [Unreleased] - 2026-09-26 (an angle literal says which unit it is)

D7 of the placement audit, plus the two defects found while cataloguing it.
**The last item is a behaviour change.**

### Fixed

#### Core

- **The SVG arc rotation slot is degrees, not radians.** `A rx ry ROT …` is degrees by spec and pathogen wrote the value verbatim, but an Angle was flattened with `v.radians` like every other angle — so `arc(50, 50, 45deg, 1, 1, 150, 100)` emitted `A 50 50 0.785…`, i.e. 0.785 *degrees*. Writing the unit produced **less** rotation than omitting it. A bare number is unchanged: already degrees, per the spec.

  The slot is reached by two independent paths and fixing one alone was worse than fixing neither: `evaluatePathArg` builds the emitted text, `getNumericArgs` feeds context tracking and the structured records. With only the text corrected, `ctx.heading` for `A 80 30 45deg 0 1 100 0` read 0.285 against the bare form's 0.925 and `boundingBox().height` read 6.59 against 76.04 — the bytes said one thing and every query said another. Both now agree.

- **An Angle is accepted wherever a rotation is.** `TextBlock.radialProject()`, `Endpoint.ellipticalFillet()` and the `with ellipticalFillet(...)` clause guarded with `typeof v !== 'number'` instead of coercing, so `45deg` was rejected outright even though `docs/syntax.md` promises "an angle is an angle wherever it flows". Lengths are unchanged — `fillet(8deg)` and `ellipticalFillet(8deg, 4, 0)` still error — and a boolean is still not a rotation.

- **`ConicGradient.from` / `.to` accept a bare `0`**, matching the language-wide rule and `sanitize.ts`: 0 is 0 in any unit.

### Changed

#### Core

- **An angle LITERAL now requires a unit.** A bare number in a radians position is an error:

  ```
  sq.rotate(45);       // error
  sq.rotate(45deg);    // fine
  sq.rotate(45rad);    // fine — a different rotation, said out loud
  ```

  > `rotate() takes an angle — 45 needs a unit. As written it means 45 radians (2578.31deg). Write 45deg for degrees, or 45rad to keep radians.`

  The failure this closes was silent: `#{ rotate: 45; }` rendered as `rotate(2578.31)` — seven full turns — with no diagnostic. Which parameters are angles is now declared once in `src/angle-params.ts`, locked by a behavioural coverage matrix that compiles every registered position twice, so a new angle parameter cannot be added without registering it.

  **Two deliberate limits, both documented.**

  *It is a rule about literals.* The check reads the expression you wrote, so anything that is not a literal still passes and a plain number there still means radians:

  ```
  let spin = 45;
  sq.rotate(spin);                 // compiles; still means 45 RADIANS
  sq.rotate(calc(spin * 1deg));    // say which unit you meant
  ```

  *Degrees positions are exempt*, because a bare number there already means what it says: the OKLCH hue family (`Color(L, C, H)`, `hueShift`, `analogous`, `splitComplementary`) and the SVG arc rotation. Requiring units there would have churned 349 sites across 29 published samples against 26 across 6, for slots that were never ambiguous.

  **Migrating.** A bare number already meant radians, so the change is mechanical and preserves geometry exactly:

  | Was | Now |
  |---|---|
  | `rotate(45)` | `rotate(45rad)` — or `45deg` if that is what you meant |
  | `calc(45 * 3.14159265358979 / 180)` | `45deg` |
  | `calc(0.5 * 3.14159265358979)` | `0.5pi` |
  | `rotate(x)`, x a variable | unchanged — still radians |
  | computed, in degrees | `calc(x * 1deg)` |

  `rad()` and `deg()` remain converters returning plain numbers; `rotate(rad(45))` still compiles and still means 45 degrees, but `rotate(45deg)` says it directly. Zero is exempt everywhere. Of the 294 published samples, 6 needed migration and every one renders geometrically identical to a pre-change baseline.

### Documentation

- `docs/syntax.md` gains **Angle Literals Require a Unit**, stating the rule, the zero and degrees exemptions, the literal-versus-variable limit and the `calc(x * 1deg)` idiom. Its "one place radians are not the reading" claim is corrected to two.
- `docs/stdlib.md`'s `arc()` entry now says the rotation is degrees, with the SVG spec citation that makes it so.
- **Audited the features introduced by [Building a Radial Bar Chart](/blog/radial-bar-chart) against the published reference.** The post ends by pointing readers at the stdlib and TextBlock docs "for the full function signatures and parameter details"; three of its seven features were not there, and a fourth was described wrongly.

  - **`radialWedge()` now has a reference entry** in `docs/stdlib.md` — the post's headline feature had no published signature at all. Covers the cursor-relative centre, the all-relative output, the angle convention and the way corner rounding clamps rather than self-intersects.
  - **`polarX()` / `polarY()` now have entries.** Only a passing prose mention of `polarX` existed. The Trigonometry example was the exact `100 + cos(angle) * r` boilerplate they replace, so it now shows both spellings.
  - **`VerticalAnchor` has its own section** in `docs/textblock.md`, beside `BBoxAnchor`, with the shift each value applies as a fraction of `font-size`.
  - `normalizeAngle()` and ternary expressions were already documented; no change.

- **`TextBlock.radialProject()` is documented.** It shipped with [Building a Radial Bar Chart](/blog/radial-bar-chart) but never reached `docs/textblock.md`, where its sibling `polarProject` has had a row all along. The new **Radial Projection** section covers all seven arguments, the auto-flip rule (strictly `cos(angle) < 0`, so `90deg` does not flip) and the `VerticalAnchor` shift table.

### Fixed

#### Documentation

- **`docs/path-blocks.md` said circular fillets handle "Line-line junctions only. At curve junctions, the fillet is skipped."** Both clauses were wrong. `filletCommands` is tangent-based and imposes no command-type restriction — it rounds arc↔line and curve↔line corners alike, and skips only **tangent-collinear** junctions, where the edges already flow into one another. That last part is why rounding a shape built from quarter arcs often appears to do nothing. `docs/segment-labels.md` has described this correctly all along, so the two pages contradicted each other. Elliptical fillets *are* line-line only, and that entry no longer claims circular fillets match them.

### Added

#### Development

- **Signature help now works for methods.** It had only ever covered top-level functions: `SIGNATURE_DATA` is built from `sourceFile.getFunctions()`, so the moment a call had a receiver — `pb.rotate(`, `t.radialProject(` — the popup went silent, on every type in the language.

  It was not merely silent, either. The lookup was keyed by bare name, so `xs.map(` matched the *stdlib* `map(val, inMin, inMax, outMin, outMax)` and described a completely different function.

  Method names collide across receivers, so the new `METHOD_SIGNATURE_DATA` is keyed by Pathogen type — 32 types, 204 signatures, generated from the same `@type` interfaces that already drive member completions. Signature help resolves the receiver through `resolveMemberAccess`, the same AST-first path completion and hover use, and returns nothing when the receiver will not resolve rather than guessing. Optional parameters keep their `?`, which is the detail the popup is uniquely placed to show:

  ```
  b.rotate(              rotate(angle, origin?)
  t.drawTo(              drawTo(x, y, rotation?)      TextBlock — takes a rotation
  b.drawTo(              drawTo(x, y)                 PathBlock — does not
  t.radialProject(       radialProject(cx, cy, angle, distance, anchor?, autoFlip?, verticalAlign?)
  ```

  Also fixes a pre-existing off-by-one: a zero-parameter signature (`PI(`, `grid.map(`, whose parameters arrive in a trailing block) reported `activeParameter: -1`, which is not a valid LSP index.

- **TextBlock and ProjectedText now have editor support.** `TextBlock` was absent from `src/pathogen-api.ts` entirely and `ProjectedText` declared only its three properties and `translate()`, so typing `.` after a text block offered nothing useful. Both types are now declared in full — 7 TextBlock methods, 8 further ProjectedText methods — which generates member completions, hover, and chain return types.

  The declarations alone were not enough: `inferExprType` mapped a `&{ }` expression to `ProjectedText`, a stand-in from before a TextBlock type existed. The two are genuinely different — an unplaced TextBlock has no `origin` and cannot `draw()` — so `&{ }` now infers as `TextBlock`, and `.project()` / `.drawTo()` / `.polarProject()` / `.radialProject()` are what turn it into a `ProjectedText`. Typing `.` on a text block went from 12 wrong members to 9 right ones.

  Note that **signature help still does not work for methods on any receiver** — `PathBlock.rotate()` has never offered it either. That is a pre-existing language-wide limitation, unrelated to these declarations.

### Development

- **`radialProject` has behavioural tests.** It had none: position, rotation, the hemisphere flip and the four vertical-metric offsets were all unasserted, and each fails silently — a mis-flipped label still renders, just unreadable. `tests/textblock.test.ts` now pins each against a value derived from the documented contract, including the `90deg` flip boundary and a rotated case proving the vertical shift follows the radius rather than the page. Both were confirmed to fail against deliberately mutated implementations.

- **Fillet junction eligibility is pinned.** Nothing asserted which junctions `fillet()` actually rounds, which is how the docs drifted. `tests/path-blocks.test.ts` now covers arc→line, line→arc, the tangent-collinear skip, and the contrast with `ellipticalFillet` (skipped, with a `corner-op` warning). Confirmed falsifiable by restricting the implementation to line-line junctions, which fails the two arc cases.

## [Unreleased] - 2026-09-25 (the receiver decides, for boolean ops and slices too)

Fix A of the placement audit's V1, closing D4 and ISSUE-025. **This is a behaviour change.**

### Changed

#### Core

- **`subPath`, `union`, `difference`, `intersection`, `xor` and `cut` on a `ProjectedPath` now return projected values.** They used to hand back a PathBlock that merely carried page numbers in a leading `m` — so the result was cursor-dependent: drawn from `M 0 0` it landed correctly, drawn from `M 40 40` it silently landed 40,40 away. The receiver now decides, as it does everywhere else: a ProjectedPath in, a ProjectedPath out, and `draw()` puts it where it belongs regardless of the pen.

  **Migrating.** Two idioms change, and only on a *projected* receiver:

  | Was | Now |
  |---|---|
  | `result.drawTo(0, 0)` | `result.draw()` |
  | `result.project(0, 0)` | drop it — the value is already projected |
  | `result.drawTo(a, b)` meaning "translate by (a, b)" | `let at = result.startPoint; result.drawTo(calc(a + at.x), calc(b + at.y))` |

  `drawTo(0, 0)` is the one to look for: it used to seat the block's frame and now seats the ink, so it moves geometry to the canvas origin without erroring. Of the 294 published samples, 4 failed to compile and 5 changed geometry; all nine were migrated and every sample verified geometrically identical to a pre-change baseline.

- **`subPath` on a ProjectedPath keeps the page coordinates it was cut from**, so `slice.draw()` lands it where it came from. On a PathBlock it still re-bases and carries [`anchor`](#path-blocks-anchor-putting-a-re-based-result-back).

## [Unreleased] - 2026-09-25 (declarations tell the truth; `anchor` generalized)

D4 from the placement audit, plus the half of ISSUE-025 that does not need a breaking change.

### Fixed

#### Core

- **Six methods on a `ProjectedPath` declared the wrong return type.** `subPath`, `union`, `difference`, `intersection` and `xor` were declared to return a `ProjectedPath` while the runtime handed back a `PathBlock` — so completions offered `toPathBlock()`, which threw `Unknown PathBlock method`, an error naming a type the program never saw, while hiding `project()`, which works. The declarations now say what the runtime does. No behaviour changed; `cut` already declared PathBlock elements.

### Added

#### Core

- **`anchor` on every result that was re-based.** An operation that re-bases its result to its own first point used to discard where the geometry came from, leaving the caller to recover it from the receiver — which meant remembering which `t` had been asked for. `subPath`, `segment` and `reverse` now record the translation they removed, as `variableOffset` always has, so `result.drawTo(result.anchor.x, result.anchor.y)` puts a value back using nothing but itself. `anchor` names the result's first point in the receiver's coordinates: `receiver.get(t0)` for `subPath`, the run start for `segment`, the receiver's `endPoint` for `reverse`. Operations that keep their placement — `offset`, `outline`, `dash`, `fillet`, the boolean ops, `cut` — have nothing to recover and still refuse it, with an error that now says which operations do. Docs: Path Blocks "`anchor` — putting a re-based result back".

#### Development

- **A return-type parity test.** The existing receiver-parity suite compared which *methods* each receiver has; it could not catch a method present on both but declared with the wrong return type, which is how this defect and ISSUE-025 survived. The new check probes the runtime with the one member each kind has that the other does not, and cross-checks the generated completion data.

## [Unreleased] - 2026-09-24 (one transform store; queries name their space)

D2 from the placement audit, in the agreed order: fix the readback defect, then name the space, then warn on the case that is actually wrong. Full write-up in `project-docs/placement-audit/D2-layer-transform-queries.md`.

### Fixed

#### Core

- **A layer's transform shorthand is now readable, and composes.** `translate-x`, `scale`, `rotate` and friends were resolved to an attribute string at emit time and never reached the layer's transform state, so `#{ translate-x: 100; }` rendered with the transform while `ctx.transform.translate` read back `0,0` — a program could not inspect, let alone compensate for, its own layer's transform. Mixing the two spellings silently dropped one: a style `translate-x: 100` plus a later `ctx.transform.scale.set(2, 2)` emitted only the translate. There is now one store; the emitted attribute is unchanged.
- **`ProjectedPath.drawTo()` no longer drops every label.** (See the entry above for the full note.)

### Added

#### Core

- **A `layer-transform` warning when a subscription annotates across a transform boundary.** A layer transform moves the rendered picture, not the geometry the compiler holds, so a subscription match is in the *source* layer's coordinates. Drawing it into a layer whose transform differs puts the annotation where the geometry is not — 100,50 off in the audit's repro, silently. The warning compares **effective** transforms, composed with any groups the layers sit in, so annotating inside the same transformed group stays silent; it fires once per layer pair, not per match. `--strict=layer-transform` makes it an error. Zero published samples trip it.

### Changed

#### Documentation

- **Layers gains "Queries and layer transforms".** Queries answer in the layer's own coordinates; scale makes it plainest, since a queried length on a 2× layer is half the rendered length. Two worked ways to live with it — annotate inside the same layer, or compose `ctx.transform` yourself — both verified against the compiler. Corrects two false promises the audit found: "Results are in page coordinates" and "ProjectedPath (absolute coords)".

## [Unreleased] - 2026-09-24 (every path begins with a moveto)

ISSUE-015 resolved, and the same failure found and fixed in every `<defs>` producer. Found by the placement audit in `project-docs/placement-audit/`; the probes there are now the regression check.

### Fixed

#### Core

- **A layer's path data always begins with a moveto.** Per the SVG spec an initial relative command has no starting point, so the browser discards the **entire** path — the layer compiled clean and rendered nothing, with no warning. Any block with no leading move hit it: a `variableOffset` result, a `<<` concatenation, a bare `H 50`. It cost a prior session most of a day (48 halo-stroke layers compiled cleanly and were invisible). A zero-length relative `m 0 0` is now prepended where a layer's data is assembled; at the start of path data a relative moveto resolves as absolute, so it names the (0,0) the layer's cursor already starts from and adds no geometry.
- **Every `<defs>` producer emitted invalid path data.** `Mask`, `ClipPath`, `Pattern` and `Marker` `.append()`, and `.contour()`, serialized to `d="H 40 V 40 H 0 Z"` — no moveto, so the mask was empty and whatever it masked vanished or showed unmasked. They now prepend the **absolute** first point, not a relative move: defs content has no cursor for a relative move to resolve against. The `ProjectedPath.d` getter had always done this; the defs path never did.

Both repairs are **serialization only**. The command list is never touched, because a synthesized move must not become a value the language can see — it would add a phantom `command` match, shift every `:nth` index, and change what `command:first` selects. So `let foo = @{ h 10 } << @{ v 10 };` still reports `foo.d` as `h 10 v 10` with two commands and one subpath, while the layer it is drawn into emits `m 0 0 h 10 v 10`.

- **`ProjectedPath.drawTo()` no longer drops every label.** It rebuilt its commands with a hand-rolled map that omitted the `meta` spread `projectCommands` has, so a path with `as segment(...)` / `as endpoint(...)` labels came back with none — measured 0 of 2. Sharpened by there being no `translate` member on a ProjectedPath: `drawTo` is the only way to move one, so the single available move operation was the destructive one. `PathBlock.drawTo`, which already went through `projectCommands`, was unaffected.

### Changed

#### Core

- **Programs that omit an initial moveto now emit one.** The repair covers all layer output, not only `draw()`, so `H 50` compiles to `m 0 0 H 50`. The previous output was invalid SVG that would not render, so nothing that rendered before renders differently. 22 unit tests asserted the unrepaired strings and were updated; no published sample changed and no byte-snapshot fixture moved.

#### Development

- **`rotateAtVertexIndex`'s index is inert on a PathBlock, and that is deliberate.** Audited, a frame-preserving version implemented, then reverted: the result is re-based on purpose, `tests/path-blocks.test.ts` pins it, and `website/blog/samples/post40/shattered-glyph.pathogen` documents it in a comment and adds the pivot back by hand. `validate:samples` checks warnings and collisions, not geometric identity, so the change would have shipped a silent shift. Recorded at the call site and in the audit; the honest fix is documentation or deprecating the index on that receiver, not a behaviour change.
- **`tests/leading-move.test.ts`** pins both halves of the contract: the output is repaired at both boundaries, and the value — `d`, `commands`, `subPathCount`, `command:first`, query counts — is not.

## [Unreleased] - 2026-09-21 (variable offsets on projected paths; absolute commands in query blocks)

ISSUE-019 resolved, ISSUE-025 logged. Paper trail, repro and the four engine-variance controls are in `project-docs/observable-reactive-paths/projected-variable-offset/`.

### Added

#### Core

- **`variableOffset()` and `compoundVariableOffset()` work on a `ProjectedPath`.** They were PathBlock-only, so a subscription callback that reached for the obvious thing — `match.block.variableOffset() {|go, pb| ... }` — got `Unknown ProjectedPath method`. A diff of the two dispatch switches showed these were the entire parity gap (`project` is the only other difference, and is correctly absent). The geometry never cared: the builders take a command list and sample through `start`/`end`, so a projected spine works unchanged. The result comes back **registered on its spine** rather than origin-normalized — `.draw()` lands the curve exactly where the queried or subscribed geometry is, with no `M` and no `anchor` arithmetic — which is the shape the annotation use case wants. `anchor` is still answered, equal to `startPoint`, so one `<<` worker reads correctly on either receiver. Docs: Variable Offset "On a projected spine".
- **`ProjectedPath.toPathBlock()`.** The inverse of `project()`/`draw()`: the same geometry re-based to its own first point, so query results can be *reused* elsewhere rather than only annotated in place. Labels survive; the position stays readable as `startPoint`. Docs: Path Blocks "Back to a PathBlock".
- **The origin-preservation matrix is published.** Which ProjectedPath transforms keep page coordinates and which hand back free-floating geometry — measured, not assumed. Docs: Path Blocks → Transforms → "Where the result lands".

### Fixed

#### Core

- **Absolute path commands in a query block no longer serialize malformed.** `commandsToAbsoluteD` existed twice; the copy the evaluator used dispatched on the exact lowercase letter and fell through to a two-number `<LETTER> endX endY` fallback for anything uppercase. Layer records preserve the case a command was authored in, so a `queryAll('command')` block off a layer written with absolute commands emitted `Z 50 50`, `H 200 150`, `C 250 250` and `A 380 380` — control points, radii and flags dropped, arguments invented for commands that take none. Only `M`, `L` and `T` came through intact. The case-aware implementation already existed in `path-data.ts`, exported and never called by the evaluator; it is now the only one. This also corrupted `Mask`, `ClipPath`, `Pattern` and `Marker` `.append()` and `.contour()`, all of which accept a ProjectedPath. Lowercase output is byte-identical, verified command-by-command before and after.
- **Absolute curves are sampled and measured against their real control points.** `calculateCommandLength`, `sampleOnCommand`, `getParametricTForCommand` and `resolveSmooth` all read a `C`/`S`/`Q`/`T` argument pair as a delta from `start` whatever the command's case, so an absolutely-authored curve reached through a layer query measured and sampled against control points reflected off its own start: `length`, `get`, `tangent`, `normal` and `partition` all answered from the wrong curve, and a `C` measured 456 where the true arc length is 79. `A` was never affected, nor were `L/H/V/M/Z`. The relative branch returns its arguments untouched, so no lowercase result moves.
- **A spine with no arc length is an error instead of a collapsed curve.** A move-only or empty spine sampled the same point for every stop and produced a plausible-looking squiggle built from nothing. Both forms now say so, and name the usual cause: a bare `'command'` selector matches the leading move, so select drawing commands with `'command[length>0]'`. Ordered after the existing `< 2 stops` check, so nothing that errors today changes its message.

- **A query block is lowercase and relative, as the docs have always said it is.** The same case-blindness lived at roughly twenty curve-argument reads in `path-transforms.ts`, which treat arguments as deltas from `start` throughout. So a block off an absolutely-authored layer transformed into the wrong shape while its `d` still looked right — measured across the method surface, ten disagreed with the identical curve authored relatively: `subPath`, `offset`, `reverse`, `startAt`, `scale`, `mirror`, `boundingBox`, `dash`, `outline` and `fillet`. Rather than patch twenty reads with three different shapes, `wrapCommands` now normalizes once, where layer geometry becomes a standalone block. That is what [Path Queries](#path-queries-path-queries) already promised in three places — "Path blocks always report lowercase relative commands", and `absolute` is "always false on blocks and projections" — while the runtime answered `true`. A layer `Command` still reports the case you authored. Nothing moves for lowercase input. ISSUE-026.

### Changed

#### Core

- **Completions no longer promise what the runtime refuses.** `variableOffset`, `compoundVariableOffset`, `toPathBlock` and `anchor` are declared on `ProjectedPath`, along with `intersects` and `intersectionPoints` — which were in the ProjectedPath dispatch but had never been declared, the same drift in the opposite direction. `<<`-worker return typing is receiver-aware in `type-inference-ast.ts` and `inlay-hints.ts`.

#### Development

- **`tests/receiver-parity.test.ts`** derives the PathBlock method set from the generated completion data and probes the real ProjectedPath dispatch in both directions — a method added to one receiver and not the other now fails a test, as does a by-design exclusion that quietly becomes available. Nothing hand-maintained. It does not cover return types, which is how ISSUE-025 survived.
- **An absolute/relative coverage matrix** in `tests/path-queries.test.ts` authors every command letter twice, once each way from the same start, and requires identical `d`, `length` and samples.

## [Unreleased] - 2026-09-20 (non-finite warnings, strict mode, and error positions)

ISSUE-023 and ISSUE-022, both logged by the entry below and both wider than first logged. Demo, verification scripts and review records are in `project-docs/non-finite-warnings/`; the resolutions are in `project-docs/known-issues.md`.

### Added

#### Core

- **A `NaN` or `Infinity` reaching path data is a warning (`non-finite`).** `M NaN 0` used to compile with exit 0 and no warning; the browser then stopped reading that path at the token, with nothing pointing at a line. It now warns at the argument — `` `ratio` is Infinity in a path argument — SVG cannot represent it; the path will be drawn only up to here `` — on all three surfaces, and the path is still emitted. A warning rather than an error because the value is usually the edge of a formula (`sqrt(-1)`, a division by zero, `smoothstep` with equal edges) and should not take the whole drawing down with it; five tests that observe documented math contracts through a path argument pass untouched. No tracked program emits one today. Docs: Debug "Numbers SVG cannot draw".
- **Strict mode: warnings as errors.** `compile(source, { strict: true })` makes every warning an error, carrying the warning's position when it has one (`gradient` and `font-glyph` warnings have none); `{ strict: ['non-finite'] }` only the named codes, so a program keeps the warnings it has accepted. Also on `compileWithContext`. On the CLI, `--strict` and `--strict=non-finite,gradient`; an unknown code is an error that lists the valid ones. It lives in `warn()`, the one function every warning passes through, so it covers every code, and the error says which: `… (strict: non-finite)`. `WARNING_CODES` is exported as a runtime list, with the `WarningCode` type derived from it. Docs: Debug "Strict mode", CLI "Treat warnings as errors".

### Changed

#### Core

- **A `NaN` or `Infinity` argument to a function that draws is a warning, not an error.** For a few hours on 2026-09-19 (the entry below) `circle(50, 50, sqrt(-1))` was fatal while `M NaN 0` was silent — the same number, two policies. Both now warn. **`null` and a missing argument are still errors**: those are always mistakes. A missing argument to a context-aware function is still caught by inspecting what the call produced, but only when every argument was finite — a `NaN` argument has already warned, and the `NaN` it produces is expected. Docs: Syntax "Null" → "Error Behavior".

### Fixed

#### Core

- **A method called on a literal reports where it is.** `[1, 2].slice('a')` raised its error with no line or column: a method call takes its position from its receiver, and ten kinds of expression node were built without one — array, object, string, template, number, boolean and null literals, `calc()`, unary expressions, and a fallback identifier. All carry a position now, and chains inherit it (`{ list: [1, 2] }.list.slice('a')`, `[[1, 2]][0].slice('a')`). A `calc()` path argument had a position computed and never attached.
- **A non-finite number no longer corrupts the structured trace.** `NaN` and `Infinity` are numbers spelled with letters, and two of those letters are path commands — the `a` in `NaN`, the `t` in `Infinity`. The scanner that rebuilds commands from emitted text read them as commands: with `trace` on, `circle(50, 50, sqrt(-1))` came back as ten commands instead of three, and `L calc(1 / 0) 20` grew a phantom `t`. Raw arguments had always done this, silently; code review caught it once drawing functions could reach it too. Every scanner in `src/evaluator/path-data.ts` now reads the words as numbers first, sign included. Across 23,500 path layers emitted by the tracked programs, the command sequence is unchanged.
- **An error in a `for`-each header no longer says "Line 1, col 9".** The header was parsed from its own `let _ = …;` wrapper and never rebased onto the document, so every error in one — at the top level, in a function body, a path block or a text block — pointed at line 1, column 9 (the width of the wrapper). Found by a derived check on the new positions: the `2` in `radii.mapSlice(2)` on line 3 reported `1:24`.
- **Parsing is no longer quadratic in the size of the program.** `loc()` sliced the document from 0 and split it on newlines for every node, and `offsetToLoc()` did the same once per path argument. A 1.4 MB, 20,000-line program took **18.8 s to parse; it now takes 0.5 s**, while carrying 140,000 more positions. The three copies share one function — line starts computed once, binary search — that clamps exactly as `slice(0, offset)` did. The first version cached line starts for one source; every `calc()` is parsed from its own short wrapped string, evicted it, and rebuilt the document's line starts per `calc()` — quadratic again, somewhere else (11× the time for 4× the lines, found by profiling one construct at a time). Short sources bypass the cache now.

#### Development

- **The old location definition is kept verbatim as a test oracle.** `tests/source-locations.test.ts` checks the new function against it over 22,000+ generated `(source, offset)` pairs — CRLF, astral characters, negative, beyond-length, fractional, `NaN` and ±Infinity offsets — plus a case that evicts the line-start cache on every call, a receiver-shape matrix, a `for`-each header matrix, and a test that parse time grows close to linearly. Two "never reaches the path" matrices returned from their `catch` without asserting anything, so nine cases in ten proved nothing (code review); both now assert both outcomes. The line-start cache's policy — two entries, short sources never enter it — is pinned by counting cache misses rather than by timing, and the tests were shown to fail against a one-entry cache and against a missing bypass before the source was restored byte-identical.
- **Published samples are built under `--strict=non-finite`** (`scripts/compile-samples.ts`), so a sample cannot ship a path the browser stops reading partway. A named code, so warnings a sample has accepted do not fail the build.
- **Logged, not fixed: ISSUE-024** — inside a method's trailing block, `loc.offset` is relative to the block's own text. Line and column are right, so errors there are positioned correctly; nothing user-visible was found.

## [Unreleased] - 2026-09-19 (strict mapSlice, and drawing functions reject a missing number)

Both came out of one workspace: neighbouring radii paired into rings with `mapSlice(2)`, where the last ring's inner radius was `null` and the compiler wrote it into the path anyway. Plan, demo and three-surface verification scripts are in `project-docs/strict-mapslice/`; the diagnosis, probes and the corrected artwork are in `project-docs/variable-offset/closed-spine-diagnosis/`.

### Changed

#### Core

- **BREAKING: `mapSlice(length)` returns full windows only.** `[1, 2, 3, 4].mapSlice(2)` is now `[[1, 2], [2, 3], [3, 4]]`; it used to end with a short `[4]`. An array of `n` elements gives `n - length + 1` windows, and a `length` longer than the array gives `[]` (was the short leftovers). The method's main job is pairing neighbours, and there the short tail only caused harm: `let [outer, inner] = pair` bound `inner` to `null` on the last pass, so every such loop needed a `pair.length` check to be correct. **To keep the old output, pass `{ partial: true }`** — `mapSlice(2, { partial: true })` is byte-identical to the previous behaviour. The options object rejects unknown keys by name (`unknown key 'strict' (supported: partial)`), and a bare `mapSlice(2, true)` is told what shape it wants. **`length` must now be a positive integer**: it used to be rounded without a word, so `mapSlice(2.6)` made windows of 3 and `mapSlice(0.4)` rounded to 0 and then complained about "at least 1". Both are now `mapSlice() length must be a positive integer, got 2.6 — wrap a computed length in round()`; the `round()` hint appears only when rounding is the fix (not for `0`, `-2` or `NaN`), and a whole number that arrives as a float (`4 / 2`) is accepted. Kotlin's `windowed` (`partialWindows = false`), Rust's `windows` and Ruby's `each_cons` make the same choice. No published sample or doc example used `mapSlice`; stored workspaces that iterate the short slices will see fewer of them. Docs: Syntax ".mapSlice(length, options?)".

### Fixed

#### Core

- **A drawing function no longer writes a missing number into the path.** `circle(50, 50, inner)` with `inner` null compiled successfully — exit 0, no warning — to `a null null …`, and inside a `@{ }` block to `a undefined undefined … NaN NaN`; the browser then rejected the whole path with "Expected number" while the compiler reported success. `circle(10)` (one argument of three) produced `M NaN undefined …`, `sqrt(-1)` as a radius produced `a NaN NaN`, `polarLine(0deg, null)` quietly drew a zero-length line, and `tangentArc(null, 45deg)` wrote `A null null`. The Syntax page already promised that null "as a path argument throws a descriptive error"; raw path commands honoured that and the functions did not. Every path function and every context-aware function now stops with a positioned error that names the function, the argument and — when the argument is a plain variable — the variable to chase: `Line 49, col 7: circle(): argument 3 (`inner`) is null — path functions need a number here`, or `circle() expects 3 arguments, got 1`. A *missing* argument to a context-aware function needed a different check: those are cases of one switch rather than function objects, so there is no arity to read, and the declared signatures do not mark optional parameters. A missing argument always comes out as NaN, so the guard inspects what the call produced — emitted path text, coordinates handed back to the program (`polarPoint`), and the heading itself, since `turn()` emits nothing and poisons the pen's direction instead — and reports how many arguments arrived: `polarLine() produced a non-numeric coordinate (NaN) — check its arguments (it received 1 argument)`. Code review found that hole; the first version checked only the arguments that were present. The rule lives in one module (`src/evaluator/path-emit-guard.ts`) and recognises the shape helpers by function identity, derived from the stdlib export, so a helper added later is covered on arrival and a user function that shadows a stdlib name is not misjudged. Swept against all 511 tracked `.pathogen` sources: none is newly rejected. Docs: Syntax "Null" → "Error Behavior".

#### Development

- **A path-blocks test had been passing on garbage.** `drawTo() › works with stdlib path functions` called `circle(10)` and asserted only the `M 50 50` prefix, so `M NaN undefined a undefined …` satisfied it. The new guard rejected the call and exposed it; the test now makes a valid call and asserts the exact output.
- **The guard's test matrix is derived, not listed**: every fixed-arity function in `pathFunctions` × every argument position, and every name in `contextAwareFunctions`, with a check that the matrix is not empty. The too-few-arguments matrix asserts the contract itself — the call either stops the compile or puts nothing non-numeric in the path — and calls each function as a *statement*: written as `let got = polarLine(…)` the segment is captured as a value and never emitted, and the matrix passed with the leak wide open.
- **Logged, not fixed: ISSUE-023** — a raw path argument still accepts NaN and Infinity (`M NaN 0`). Rejecting it is six call sites in one function, and was written and then reverted: five tests pin those outputs as the way they observe a math function's documented degenerate value, and making the argument fatal would turn "one broken path" into "no image" for generative programs. It is a policy decision (error, warning, or warning-and-drop), and it should be made once for raw arguments and drawing functions together; `project-docs/known-issues.md` has the options.
- **Logged, not fixed: ISSUE-022** — a method called directly on an array *literal* (`[1, 2].slice('a')`) reports its error with no line or column, because a method call takes its position from its receiver and an array literal carries none. It predates this work and affects every array method; `project-docs/known-issues.md` has the receiver matrix.

## [Unreleased] - 2026-09-19 (comments anywhere)

A `//` comment is legal anywhere whitespace is. Spike, tree probes, demo and notes are in `project-docs/comments-anywhere/`.

### Fixed

#### Core

- **A comment no longer has to be its own statement.** Putting `//` in front of one `case` of a `switch` to switch it off was a parse error, and so was a comment inside an array or object literal or a call's arguments spread over several lines, in a method chain, between enum members, between the items of a text body, or in the middle of any statement — all reported as a misleading `Missing ';'`. The grammar had two identical tokens: a `Comment` that was a *statement*, and a skipped `LineComment` for "everywhere else". `Comment` outranked `LineComment`, so the tokenizer always produced it, the skipped token never fired, and a comment anywhere a statement could not go was rejected. There is now one skipped token. A comment at statement level lands exactly where it did (the parse trees are identical), and `//` inside a string or a template is still text. Docs: Syntax "Comments".
- **The AST builder is comment-blind by construction.** A skipped token can turn up as a child of any node, and the builder walks children in ~150 places. Rather than teach each one, the cursor it walks with steps over comments (`commentBlindCursor`); the lists that keep their comments — statement lists, switch clause lists, text bodies — step raw at that one level.

#### Development

- **Formatting keeps every comment.** Comments in a list are carried in the AST and re-indented with their neighbours: statement lists (as before), and now the clauses of a `switch` (`leadingComments` / `trailingComments` — a commented-out clause stays between its neighbours) and the items of a text body. A comment anywhere else has no AST node, so the statement that contains it is emitted verbatim, re-indented as a unit (lines inside a multi-line template are never touched) — the comment stays attached to what it describes, and the rest of the document still formats. The "never loses a word" net gained a sibling that compares the comments themselves, in order, so a comment made only of punctuation (`// ----`) cannot slip through.
- **`all-syntax.pathogen` shows the new positions**, and the fixture test's one exception (`LineComment`, "unreachable today") is gone — its own "is this exception still needed?" test failed the moment the grammar was fixed.

## [Unreleased] - 2026-09-18 (ranges as values)

A range in parentheses is now an array, so numeric sequences no longer need a loop and a `push` accumulator. Plan, grammar spike, timings and verification scripts are in `project-docs/range-values/`.

### Added

#### Core

- **Ranges as values: `(a..b)` and `(a..<b)`.** A parenthesized range evaluates to an ordinary array of exactly the numbers `for (i in a..b)` visits — inclusive `..`, half-open `..<`, counting down when start > end, fractional start preserved, same 32,000 limit — so `(1..100).map {|index| return index * 2; }`, `(0..<20).filter {…}`, `.reduce`, `.sort`, `.slice`, `.mapSlice`, `.length`, spread (`[0, ...(1..3)]`), destructuring, for-each with an index (`for ([value, index] in (10..12))`) and `<<` workers all work with no new rules. Each evaluation yields a fresh array. The parentheses are part of the spelling: `for` headers and `case` arms keep their bare form and build no array, and `case (1..5)` is the same interval pattern as `case 1..5`. One shared helper (`resolveRange` + `rangeValues` in `range-loop.ts`) validates bounds and produces values for both the loop and the value, and a parity-matrix test compares them row by row. Language services type a range value as `array`, its elements and `.map`/`.filter` block params as `number`, and offer array members after `(1..100).`. Docs: Syntax "Ranges as Values".

### Changed

#### Core

- **Array `.map`, `.filter` and `.reduce` no longer pay a throw per element.** A top-level `return` in the callback now short-circuits without throwing, and a nested `return` is caught in a small helper (`runCallbackBody`) instead of inline in the ~3,700-line `evaluateMethodCall`, where V8 would not optimize around the handler. Over 32,000 elements, cold CLI: `.map` 14.4 s → 0.36 s; `.map` + `.filter` + `.reduce` 34.4 s → 0.38 s; 16,000 nested returns 0.61 s. `.sort` and the Grid callbacks already worked this way. One observable difference, matching `.sort` and `Grid.map`: the statements of a single callback invocation now share one discard sink (path output inside these callbacks is still discarded, per element).

### Fixed

#### Core

- **A range in a path argument is a compile error instead of wrong path data.** The path-argument shadow grammar is blind to `..`: `L (1..3) 5` compiled to `L 1 .3 5`, and `L f((1..3)) 5` passed `1` to `f`, both silently. `calc(…)` interiors and array literals (which go to the real expression parser) are unaffected. The message also names the likeliest cause — a statement starting with `(` on the line after a path command with no `;` is swallowed into that command's arguments.
- **A `for` loop inside a text block has the same limit and the same errors as every other `for` loop.** The `&{ }` text-block walker kept a hardcoded 10,000-iteration cap when the limit was raised to 32,000 on 2026-04-12 (the two named constants were updated; the bare literal was missed), so a loop the docs promised would run was rejected with `for loop exceeds 10000 iteration limit`. Both text walkers (`&{ }` bodies and `text() { }` bodies) also had their own wording for non-numeric and non-finite bounds, with no line number. All three loop sites and the range value now go through one helper (`resolveRange`): 32,000 everywhere, `for loop range must be numeric` / `… must be finite (got Infinity or NaN)` / `for loop would run N iterations (max 32000)` everywhere, each with `Line N:`. Docs: Syntax "For Loops" (the documented limit is now true of every loop).
- **The reserved-name error (`pi`, `deg`, `rad`) points at the name.** It used to carry no position at all: the rule lived only in the evaluator's binding funnel (`setVariable`, 74 callers, no location), so the CLI printed no line and both editors put the squiggle on line 1 wherever the declaration was — and `let rad = 50;` for a radius is an easy thing to write. It is now a static check over the parse tree (`src/parser/reserved-bindings.ts`), folded into the scan `parse()` already does: `Parse error at line 3, column 5: 'rad' is reserved — …`, for every binding form — `let`, every destructuring shape, `for` variables (statement, text-block and text-body loops), `fn` names and parameters, lambda and trailing-block parameters, enum names, and `case [a, ...rest]` / `case { x, y: alias }` patterns. Because it no longer waits for the binding to execute, it also catches what slipped through before: a parameter of a function or lambda that is never called, and a pattern in a case arm that never matches. Enum members (`AngleUnit.deg`) and object keys (`{ rad: 1 }`) are not variables and stay legal. The language services' lenient parse is unaffected, so completion and hover keep working while the diagnostic shows. The evaluator check remains as the backstop. Docs: Syntax "Two naming rules".
- **`let steps = 1..5;` asks for parentheses** (`A range used as a value needs parentheses — write (1..5)`, positioned at the operator) instead of `Missing ';' after let declaration`; `(1..)` and `(..5)` say a range value needs both bounds, and `case (100..)` says an open-ended case range takes no parentheses. The compile error and the editor diagnostic come from one detector (`describeBareRange`), so CLI, playground and VS Code show the same text.

#### Playground

- **Member completions after a receiver ending in `)` or `]` are no longer buried.** The editor merges two completion sources, and the legacy one only stepped aside for `name.` receivers; after `(1..100).`, `layer('main').` or `points[0].` — where the `.` trigger opens the popup explicitly — it flooded the list with 100+ keywords and stdlib names ahead of the real members. It now defers on any member access.

#### Documentation

- **Gradients "Pattern"**: the published tiling-pattern example did not compile — `let dot = @{ circle(10, 10, 3) };` is missing the `;` a statement call needs. Fixed, and pinned by a test (there is no doc-fence compiler).
- **Syntax "Applying workers (`<<`)"** no longer says the right side may be a lambda literal — that is a compile error, as the paragraph above it already stated.
- **Syntax "Expressions with calc()"** now says where `calc()` is actually required — the arguments of a path command — instead of "for mathematical expressions"; a `let` value, a `return` and call arguments take infix arithmetic directly (verified: `M width / 2 0` is a parse error, `let half = width / 2;` is not).

#### Development

- **Member completions and hover on receivers that end in a bracket.** `points[0].` offers the members of the array's element type (`x`, `y` for an array of Points), `[1, 2].` and `(1..100).` offer the array members; `member-resolution.ts` previously had no branch for any of them. Only the current line is examined, so comment text is never scanned and the cost does not grow with the document.
- **`all-syntax.pathogen` compiles, covers the grammar, and is guarded.** The VS Code highlighting fixture was referenced by nothing executable, so it rotted: it did not compile (four errors, each hidden behind the one before — a reserved name, an undefined variable, absolute commands inside a path block, a corner op with no joint) and it never showed `switch`/`case`/`where`/`default`, `break`/`continue`, `define ViewBox`, text blocks, queries and subscriptions, `Grid`, `Marker` or `Pattern`. Rewritten, and `tests/all-syntax-fixture.test.ts` now holds it to both promises: zero diagnostics, and a parse tree containing every node type and keyword the Lezer grammar can produce (one justified exception, `LineComment`). A new grammar node fails the suite until the fixture shows it. The test found two operators the rewrite had still missed.
- **Internal docs swept against the code.** `project-docs/developer-experience/cross-system-feature-lifecycle.md` and the quick checklist in `.claude/CLAUDE.md` still described the VS Code preview as a stub, the CLI as the place `<defs>` are emitted, a `completion-data.ts` that no longer exists, constructors registered in `api-surface.ts`, "no enum completion infrastructure", a "proposed" completion generator, and `/pathogen/…` dev URLs. They now describe what is there: one shared `src/render/build-defs.ts`, a functional preview webview that needs only a rebuilt `.vsix`, `src/pathogen-api.ts` → `generate:completions`, `builtin-enums.ts`, `constructor-registry.ts`, apex-path URLs — plus a new checklist for adding an expression node, written from what the range-value work ran into. `src/CLAUDE.md`'s docs-verification URL fixed too. `playground/CLAUDE.md` got the same treatment: `.ts` sources with `.js` import specifiers, apex `BASE_PATH`, extracted component CSS, the 150/600 ms debounce and cancellable `editorCompiler`, the `gpu/` and `types/` directories, the two merged completion sources, and the `dev:stack` rebuild rule.
- **The `<<` worker coverage matrix gained its missing `array.filter` row**, plus `map` / `filter` / `reduce` / `sort` rows on a range receiver.

## [Unreleased] - 2026-09-18 (language candidates from "Drawing Without Bookkeeping")

The proposals in `project-docs/observable-reactive-paths/language-candidates-v1.md`, approved 2026-09-18, landing one by one.

### Added

#### Core

- **Headings on query structs.** `Command.startHeading` and `endHeading`, and `Endpoint.arriving`, `leaving` (null at an open end) and `outward` — the bisector of the exterior angle at a joint, `arriving + turn/2 − 90°`, the direction a label goes to sit clear of both bars. All Angle values. Docs: Path Queries "What comes back".
- **`toFixed(value, digits)`** returns a string with exactly `digits` decimals, sign kept; `toFixed(angle, digits, 'deg' | 'rad')` formats an Angle, and an Angle without a unit is an error rather than a silent radian. Docs: Standard Library "Formatting".
- **`circleCircle(c1, r1, c2, r2)`, `lineCircle(p1, p2, c, r)`, `lineLine(p1, p2, p3, p4)`** return arrays of Points (empty when there is no intersection), with documented ordering — left of `c1→c2` first, along `p1→p2`. Docs: Standard Library "Intersections".
- **`:nth` accepts a bracketed list**, which is what an interpolated array produces: `` `command(line):nth(${indexes})` ``. Docs: Path Queries.
- **`text(x, y, #{ … })`** — the per-text style block can be the third argument when there is no rotation. Docs: Layers "text() — Two Forms".
- **`tab-stops` on a text layer.** `tab-stops: 11 end, 24 end, 40 end;` declares where a row's columns sit and how each is anchored; a tab in the text moves to the next stop, and each field after a tab is emitted as a `<tspan>` with its own `x` and `text-anchor`, so a table is one statement per row and an end-anchored column's decimal points line up. Docs: Layers "Tab Stops".
- **`marker-scope: subpath`** on a path layer emits the layer as a `<g>` carrying its id, name, styles and transform with one `<path>` per subpath, so `marker-start` and `marker-end` land on every run instead of the first and last vertex of the whole layer. A run that begins without a move gets its own absolute `M`. The default, `path`, keeps the single element; other values are an error. Shared by the CLI, the playground and VS Code through the one DOM builder. Docs: Markers "Markers on Every Subpath".

### Fixed

#### Core

- **Source offsets inside sub-parsed expressions are document offsets.** Expressions parsed through the `let _ = …` wrapper (function bodies' return values, style-value interpolations) kept wrapper-relative offsets on every line but the first; the formatter read blank-line counts from the wrong stretch of the file and padded a block's closing command with two blank lines. Both `adjustLocations` and `adjustLocs` now rebase every node.
- **A zero-length command is not an endpoint.** A zero-length line, a close onto its own start or an arc back to its start was enumerated as an endpoint, so `turn` at the next joint (and now `arriving`, `leaving`, `outward`) read a degenerate tangent and came back wrong — 0° for a 45° heading. Such commands are skipped and `next` steps over them; a curve back to its own start still counts when a control point gives it reach. `command(...)` still lists every command. Found in the code review of the headings.
- **`toFixed(value, digits, unit)` rejects a unit on a plain number** instead of ignoring it; the intersection helpers' tolerance now scales with the geometry.
- **`A.x` is a member access in path position.** A command letter followed directly by `.name` cannot be a command, so the path-argument tokenizer reads `L A.x A.y` and `M c.x c.y` as the variables they are; `A .5` and `A.5` stay arcs. A bare shadowed letter is still reported, and the hint names the member spelling when there is one.

#### Development

- **The formatter never loses a word.** After formatting, every identifier-like word in the source must still be present (the recovered parse of `return @{ l a.x … }` produced `return null` with no error node to refuse on); otherwise no edit is made.

## [Unreleased] - 2026-09-16 (blog series "Drawing Without Bookkeeping", parts 1–2, and the friction fixes their samples exposed)

Five evaluator bugs the first blog samples exposed, logged in `project-docs/observable-reactive-paths/FRICTION-LOG.md` (entries 12–16) and told in the posts' closing sections.

### Added

#### Documentation

- **Blog series "Drawing Without Bookkeeping", parts 1 and 2.** Every sample is a form on the left and its annotated twin on the right, and the twin never re-types a coordinate the form already knows. Part 1, *Ask the Path* (`/blog/ask-the-path`, six samples in `website/blog/samples/post52/`), teaches `query()`/`queryAll()` noun by noun — every arc with its centre, labels through the same grammar, everything one `call` drew, filters and `:nth` ranges, and the `subpath` noun against the unrelated `.subPath()` method. Part 2, *Thinking and Drawing in Parallel* (`/blog/thinking-and-drawing-in-parallel`, `post53/`), teaches `subscribe()`: a subscription declared before the drawing, one block fanning out to two layers, windows and `unsubscribe()`, `:nth(-3..-1)` under a subscription, a second round annotating the annotations, and the closure caveat made visible. Both posts close with a working friction log; three domain posts follow. Review dispositions in `project-docs/observable-reactive-paths/reviews/`.
- The older *Name Your Corners* post no longer calls its samples "live editors" (the code panel is read-only; the button opens a playground workspace).
- **Blog series "Drawing Without Bookkeeping", parts 3–5: three domain projects.** Each draws its form in real units inside a scaled group layer, so layer queries answer in millimetres, and lets the twin do the domain's paperwork. Part 3, *A Linkage That Dimensions Itself* (`/blog/a-linkage-that-dimensions-itself`, `post54/`): a four-bar linkage as a labelled block drawn in both panels; pivots named by subscription, a `dimension(link, offset)` helper written once from the segment's ends, length, label and normal, the crank angle from the leaving bar's tangent and the transmission angle from the joint's turn, a five-position sweep annotated by the same subscriptions, and a worksheet that runs the Grashof test on the queried lengths. Part 4, *The Panel Prints Its Own Drill Schedule* (`/blog/the-panel-prints-its-own-drill-schedule`, `post55/`): a Eurorack panel with HP as the parameter; holes numbered and crossed by a subscription on `call(circle)`, the drill schedule printed from each hole's block, a legend from the `as segment` names, and the 10HP wiggle. Part 5, *The Fretboard Is a Formula* (`/blog/the-fretboard-is-a-formula`, `post56/`): 22 slots from one scale length by the twelfth root of two; frets numbered by ordinal, distances to 0.01 mm under each slot with per-text rotation, marker frets by an `:nth` list with dots in the space before, a 24.75-inch wiggle, and a fanned-fret finale whose leans come from each slot's tangent. Friction log entries 16–24; review dispositions in `project-docs/observable-reactive-paths/reviews/`.

### Fixed

#### Development

- **`validate:samples` measures text collisions against real geometry.** Check 3 compared a text's rect with each `<path>`'s bounding box, so any label inside a shape's hull — a pivot name, an angle value, a dimension beside its extension line — counted as a full collision. The check now samples a grid over the text and asks the element whether each point is on its stroke or inside its fill; the bounding-box overlap is only the fallback, and the message says which measure it used.
- **`validate:samples` flags a label that crosses a panel divider.** A hairline spanning most of the canvas is a divider, and a label straying across it has left its column; the area test cannot see a 0.5-wide stroke, so check 3a warns on any overlap.
- **The formatter never writes back a recovered parse that lost code.** `formatDocument` falls back to the error-recovery parse so a missing semicolon can still be formatted; when that recovery skipped an unparseable region (a doubled `#{{ … }}`), the recovered AST omitted it and the file was rewritten without it — in `format:samples`, the playground and VS Code alike. The fallback now refuses when the tree holds an error node with extent; a zero-length node (a missing `;`) still formats. `format:samples` reports such files as `REFUSED … parse error at line N` and exits non-zero instead of counting them as unchanged.

#### Core

- **The one-line `M x y block.draw()` idiom records what it draws.** The greedy path-argument tokenizer folds a following `block.draw()` into the preceding command's arguments; the block's commands were tracked against the live context *before* the command moved the pen, and the statement's structured record kept only the leading command. `layer('x').queryAll('endpoint')` on such a layer found nothing past the move, trace histories carried the wrong cursors, and `ctx.position` after the statement sat at the move rather than the block's end. The evaluator now snapshots the context before a command's arguments evaluate and, when the emitted text carries further commands, rewinds and replays the whole fragment in order; the record is named after the emitting call so `call(draw)` covers the statement. Emitted bytes unchanged.
- **Blocks taken from a layer draw in place whatever case the layer was authored in.** The relative serializer compared command letters case-sensitively, so a run copied from a layer with an authored `M` (every `subpath(k)` block) or an uppercase `L` was emitted with the absolute letter and relative numbers. It compares and emits lowercase now.
- **`subPath(t0, t1)` keeps the move between runs.** Moves were filtered out to measure arc length and never put back, so a slice spanning two runs spliced the second run onto the end of the first. A gap between fragments is now a relative move, and a `z` that would close to the slice's own start instead of the run's becomes the run's explicit closing line.
- **A query block that begins with a move answers for its own run.** `Call.block`, `Segment.block` and `Subpath.block` on a run whose first command is a move were built with that move's recorded start — the pen position before it, which belongs to the previous statement — so `boundingBox()` reached back to the previous shape. The leading move is dropped when the block is wrapped; a lone move becomes a zero-length run at its own point.
- **A text layer's transform reaches its `<text>` elements.** `rotate`, `translate-*`, `scale-*` and an explicit `transform` on a `TextLayer` were computed by the evaluator and then dropped by both emitters (the CLI string writer and the shared DOM builder the playground and VS Code use); path and group layers honoured them and the docs promised them for text layers. Both emitters now compose the layer transform with a per-text rotation, `transform="rotate(-90) rotate(30, x, y)"`.
- **Labels travel with a drawn block.** A labelled `@{ }` block lost every `as segment(...)`/`as endpoint(...)` label when drawn into a layer with `draw()` or `drawTo()` (on its own line or as `M x y block.draw()`): the relative serializer carried the labels in its tracked commands, but only the emitted text reached the record site, which re-parsed it. The statement now collects its path-emitting arguments' tracked commands and copies their meta back onto the re-parsed commands by position, guarded by letter-for-letter agreement, so `layer('x').query('endpoint(name)')` and `segment('name')` find geometry a block authored. Corner operations were already applied when the block closed and are not applied again. Docs: "Labels travel with their block" in Segment Labels.

## [Unreleased] - 2026-09-15 (subscriptions: `layer.subscribe(selector)`)

Milestone 2 of the observable/reactive-paths track (`project-docs/observable-reactive-paths/`, design trail in `discussion-02-push-model-proposal-v1.md`): a path query that runs itself. Contract in `docs/subscriptions.md`.

### Added

#### Core

- **`layer.subscribe(selector) {|match, i, sub| …}` on path layer references** (also `subscribe(selector) << worker`). Registers a window over the layer's records — `subscribe` opens it, `unsubscribe()` closes it — and at program end runs the selector once over the finalized geometry in that window (the milestone-1 matcher, so `:last` and `:nth(-3..-1)` deliver exactly the final items), then replays the global queue in program order, calling the block per match with the struct the selector's noun names, the ordinal among this subscription's matches, and the `Subscription` handle. Callbacks run as top-level code once the program has finished: apply blocks on other layers (path or text) are legal, bare path commands go to the default layer, variables hold their final values (documented caveat), and every result knows its `next`/`turn` because the source is complete. Records that callbacks produce feed subscriptions on the target layers in further rounds, capped at eight — a cycle errors naming the chain (`shape → dots → shape`) — and a callback that draws into its own source is an immediate error. `unsubscribe()` during delivery cancels the remaining matches. New value type `Subscription` (`source`, `selector`, `active`, `count`, `unsubscribe()`; `log()` prints `Subscription(shape: 'endpoint', 4 delivered)`). Implementation: `src/evaluator/subscriptions.ts` (dispatcher), `matchPathQuery` with a subject window in `src/evaluator/path-query.ts`, global record sequence `meta.record` stamped in `recordPath`. Tests: `tests/subscriptions.test.ts`.
- **Editor support:** `subscribe` completes on layer references with a block snippet; the block's first param is typed by the selector noun, the second as number, the third as `Subscription`.

#### Documentation

- New page **Subscriptions** (`docs/subscriptions.md`, registered in `DOC_FILES`): the dot-on-every-corner program as a subscription, the things to know first (end-of-program dispatch, final variable values, no self-writes, output lands last, windows), when callbacks run, chains and cycles, where the drawing goes, the `Subscription` value, errors. Cross-linked from Path Queries and Layers.

### Fixed

#### Core

- **Arc length honours the flags (ISSUE-021).** `PathBlock.length`, `Command.length`, `[length]` filters, `get(t)`, `partition`, `subPath`, `dash` and the corner-op trims all measured arcs from the chord alone, so a half circle counted as its diameter (a `circle()` reported `4r`) and a large arc as its minor complement. Circular arcs are now exact (`|sweep| · r`) and elliptical arcs integrate the true speed. Published sample output is byte-identical; only paths mixing lines with half-circle or large arcs sample differently along `t`. Tests: `tests/arc-length.test.ts`.
- **Command identity now survives every transform that rebuilds meta.** Corner-op trims, the closing line a `z` expands to, offset connectors, `subPath` fragments and the arc a fillet inserts rebuilt meta from a label whitelist, silently dropping `call` (and the new `record`) identity — so `call(lineTo)` could miss a filleted statement and a subscription would skip a trimmed edge. One helper (`identityMeta` in `src/evaluator/path-data.ts`) now carries seam, call and record identity at each site. Emitted bytes unchanged.

## [Unreleased] - 2026-09-14 (path queries: `query()` / `queryAll()`)

Milestone 1 of the observable/reactive-paths track (`project-docs/observable-reactive-paths/`): a pull-model query language over path structure. Design trail and approved plan preserved in that folder; contract in `docs/path-queries.md`.

### Added

#### Core

- **`query(selector)` / `queryAll(selector)` on `PathBlock`, `ProjectedPath`, and `layer('name')`.** One CSS-flavoured string grammar asks a path for things by kind, labels optional: `command(a)` every arc, `endpoint` every joint, `call(circle)` everything one statement emitted, `segment(rib)` a labeled run, `subpath(1..3)` pen-down runs by position. Nouns take their natural key in parentheses (letters or shape words `line cubic quadratic curve arc move close` for commands, the emitting function for calls, labels for segments and endpoints, index specs for subpaths); `[filters]` compare scalar properties (`x y length index absolute relative closed label cornerOp` and the SVG parameter names `x1 y1 x2 y2 rx ry rotation largeArc sweep`); `:first` / `:last` / `:nth(...)` take the language's own index spellings (`k`, `a..b`, `a..<b`, negatives from the end, comma lists); a space is the descendant combinator (`segment(rim) command`, `call(circle) endpoint`, `subpath(1) command:nth(0..2)`), with the rightmost noun as the result and `:nth` counting inside the scope. `query` errors on no match listing what the path has (querySelector); `queryAll` returns `[]` (querySelectorAll). A comma list must keep one noun so every result array has one element type. Queries answer finalized geometry. Implementation: `src/evaluator/path-query.ts` (parser + matcher + struct builders), `src/evaluator/subpaths.ts` (the SVG subpath rule). Tests: `tests/path-queries.test.ts`.
- **Five result structs, with member access and destructuring:** `Command` (letter, `absolute`, `args`, `start`, `end`, `index`, `subpath`, `length`, `block`, labels, plus `cp1`/`cp2`, `cp`, and `rx ry rotation largeArc sweep center` on their kinds), `Call` (`name`, `commands`, `block`, `start`, `end`, `index`), `Endpoint` (`point x y label index command next turn isJoint` + the corner operations), `Segment`, and `Subpath`. Registered in `src/evaluator/struct-properties.ts`; `log()` prints them recognisably; `Object.keys/values/entries` accept built-in structs.
- **Records remember the emitting call.** `recordPath` stamps `meta.call = { fn, id }` on every command of a statement that was a stdlib, method, or user-function call; `--json` / `trace` records carry `fn`. Boolean-op results do not carry call identity (documented).
- **Editor support:** `query(...)` results are typed by the selector noun in completions, hover, loop variables, and `.map` block params (`src/language-services/query-noun-types.ts`; hooks in `type-inference-ast.ts` and `member-resolution.ts`, which now resolves `.query('command(a)').` despite the parentheses inside the string). `pathogen-api.ts` declares the five `@type`s; union return types stay deliberately unparsed by the generator (pinned in `generate-completions.test.ts`).

#### Documentation

- New page **Path Queries** (`docs/path-queries.md`, registered in `DOC_FILES`), laddered from "a dot on every corner" to filters, the combinator, ranges, and the `subpath` noun vs `.subPath(t0, t1)` method — two unrelated jobs behind one word. Cross-links from `path-blocks.md` (Command entries, `subPathCount`, `.subPath`, `.contours`), `segment-labels.md` (the legacy methods as shortcuts; `vertex()` → Endpoint), `layers.md`, and `debug.md` (`records[].fn`).

### Changed

#### Core

- **`.commands` / `.subPathCommands` return `Command` structs** — the same values `queryAll('command')` returns. `command`, `args`, `start`, `end` keep their names; labels are no longer stripped. `log()` of an entry now reads `Command(v 40: Point(40, 0) → Point(40, 40))`.
- **`VertexHandle` is now `Endpoint`.** `vertex('name')` / `vertexAll('name')` return the same struct `query('endpoint(name)')` does, grown with `index`, `command`, `next`, `turn`, `isJoint`; corner operations unchanged (PathBlock sources only; layer and projected endpoints still say "not supported yet"). Type name in hover/completions changes accordingly.
- **One subpath rule.** `subPathCount`, `.contours`, and the `subpath` noun all split by the SVG rule: a subpath starts at every move, and at the first drawing command after a `z` with no move. Previously `subPathCount` split on moves only and `.contours` on `z` only; they now agree (glyph outlines are unaffected — every contour is `m … z`). The corner-op finalizer keeps its move-only split so emitted bytes never change.

### Fixed

#### Core

- **Labels survive `.draw()` / `.drawTo()` into the receiving layer.** The draw tracker built bare `{command, args, start, end}` records, so segment and endpoint labels authored inside a block were lost by the time they reached the layer store (they already survived onto the returned `ProjectedPath`). The tracker now carries derived meta (labels, seam and call identity; pending corner ops stripped as for every derived path), so `layer('x').segment('lid')` and `layer('x').query('endpoint(c)')` find geometry drawn from a labeled block. Emitted bytes are unchanged. Found by the pre-commit code review.

#### Language services

- **`apply { }` is no longer offered on GroupLayer.** The API declaration carried a snippet for a block the runtime rejects ("GroupLayer does not support apply blocks. Use .append() to add children"); completion now offers `append` only.

### Known issues

- **ISSUE-021** (`project-docs/known-issues.md`): the arc-length approximation ignores the sweep flags, so a half-circle arc reports its chord and a `circle()` reports `4r` instead of `2πr`. Pre-existing; surfaced by `Call.block.length` during this work; deliberately left for its own change because fixing it moves `partition`/`get(t)` sample positions on affected paths.

## [Unreleased] - 2026-09-12 (cancellable compiles, conic gradient parity, normal angle range)

Four fixes from the glyph-halo diagnosis (`project-docs/glyph-halo-diagnosis/`, `project-docs/known-issues.md` ISSUE-016 / ISSUE-017 / ISSUE-020). Verified end to end by `scripts/debug-compile-cancel-and-conic.ts` (23 browser checks) plus `project-docs/conic-parity/` renders of one fixture through the CLI wedges, the WebGPU shader and the Canvas 2D fallback.

### Fixed

#### Playground

- **Compiles can be cancelled.** The compile worker never stopped a compile once started: editing during a long one queued another full compile behind it, and stale results were discarded only after they finished and were cloned to the main thread. The editor now owns its own worker (`editorCompiler`, a `CompilerWorkerClient` instance in `playground/services/compiler-worker.ts`; the shared instance still backs the publish precheck and admin views unchanged). A newer compile terminates the running worker before posting (`[compiler-worker] cancelled superseded compile` in the console), a **Cancel** control beside the `Compiling…` chip — in the breadcrumb and the fullscreen chrome — stops a long compile by hand (chip reads "Cancelled", the last render stays on screen marked stale, no error panel), and a request that is already stale is refused before it is posted. Cancellation rejects with `CompileCancelledError` (`name: 'CompileCancelled'`), which the view treats as silence, never as an error; a crashed worker still surfaces as an error. No timer ever kills a compile. Tests: `tests/compiler-worker-cancel.test.ts`, `tests/compilation-status.test.ts`, `tests/app-breadcrumb-compile-clock.test.ts`, `tests/svg-preview-pane-compile-clock.test.ts`.
- **Conic (and mesh, freeform, topo) gradients no longer render blank above a 32768-unit viewBox.** `clampScale` floored the reduced texture scale at 0.25, so a 48000-wide viewBox asked WebGPU for a 12000-wide texture over its own 8192 cap; Dawn rejected it with uncaptured validation errors, nothing threw, `toDataURL` returned a transparent PNG and that blank was cached. The floor is gone (`playground/gpu/raster-size.ts`), every WebGPU render runs inside error scopes (`playground/gpu/gpu-error-scopes.ts`) with a size pre-check so a failure throws and the Canvas 2D fallback actually runs, a failed render is never cached, and the device now requests the adapter's texture limit (up to 16384 — a 48000-wide viewBox renders at 16384×6349 instead of 8192×3174). The texture cache keys on the post-clamp size and the renderer (`gpu` / `2d`). When a gradient falls back to Canvas 2D or cannot be rasterized at all, the Pathogen console says so (`[warn] Gradient 'wheel' (conic) …`) instead of only DevTools. `?gpu=off` (or `localStorage.pathogenForceCanvas2D = '1'`) forces the Canvas 2D path to preview what a browser without WebGPU shows; the CLI's `--render-gpu` honours the same switch as `PATHOGEN_GPU=off`.
- **PNG/PDF export no longer triggers Chrome's `willReadFrequently` warning.** Verification of a GPU-backed raster canvas now always goes through the CPU-backed downscale probe (one `drawImage` + one readback) instead of a 25-point sample grid of 1×1 `getImageData` calls on the accelerated canvas.

### Changed

#### Core

- **`normal(t).angle` is wrapped into the same (−π, π] range as `tangent(t).angle`.** It used to be the tangent minus π/2 with no re-wrap, so a normal facing the bottom-left quadrant came back below −π (down-left was −1.25π, exactly left −π) — and because nothing was ever reported above 0.5π, a `switch` arm such as `case 1.2pi..<1.8pi` on a normal could never match, which cost a user two rounds of debugging. Only bottom-left-facing normals change value (−1.25π → 0.75π; exactly left is now +π, matching what `tangent(t)` reports); every direction-only use (`cos`/`sin`/`heading`/`rotate` of the angle) is unaffected, and a range above π still never matches — the upper half of the circle is written with negative values. `docs/path-blocks.md` now states the range for both methods with a screen-space (y-down) orientation table and the `switch`-range trap; `docs/syntax.md` lists which angle producers are wrapped (`atan2`, `.angleTo()`, `tangent`, `normal`) and which accumulate (`PolarVector.angle`, `ctx.heading`). Helper `wrapToPi` in `src/evaluator/sampling.ts`; hover text regenerated. Tests: `tests/wrap-to-pi.test.ts`, `tests/path-blocks.test.ts` (down-left normal, exactly-left parity with the tangent, full-circle range sweep on arcs and lines in both windings, the switch case). Diagram: `project-docs/glyph-halo-diagnosis/normal-angle-and-winding-after-issue-020.pathogen` (ISSUE-020).
- **Conic gradients render the same on every surface.** `innerRadius`, `innerFill`, `spread` and `direction` were honoured only by the playground's WebGPU shader; the CLI / VS Code wedge renderer ignored `innerRadius` and `spread` entirely (and reversed `direction` by flipping stop offsets rather than reflecting the angle), and the Canvas 2D fallback ignored `direction`, `spread`, `innerRadius` and `innerFill`. New `src/conic-param.ts` is a line-for-line port of the shader's per-angle rules (angle wrap, `ccw` reflection, sweep division, `clamp` / `repeat` / `transparent`, inner-fill modes and the smoothstep blend). `src/conic-renderer.ts` now builds every wedge from it: the gap outside a partial sweep is painted for `clamp` (last stop) and `repeat` (tiled ramp), `innerRadius` with the default `'transparent'` fill cuts annular sectors, `'center'` / custom-color fills add a `<radialGradient>` disc following the shader's blend curve at five stops, `'transparent-blend'` masks the wedges the same way, and stop colors mix in gamma-encoded sRGB with straight alpha — the space the shader actually mixes in (its stops are canvas bytes uploaded as-is; the helper that feeds it was misnamed `cssColorToLinearRGBA` and is now `cssColorToRGBA`) and the default for CSS gradients (previously OKLCh when available, nearest-stop otherwise). `src/render/build-defs.ts` emits the extra defs, so the VS Code preview inherits the fix; the CLI's "ignored in CLI output" warning is gone because nothing is ignored. Adjacent wedges now overlap by 0.6 of a step (the last wedge painted keeps its true edge), which removes the faint seams SVG anti-aliasing drew between them. The playground's Canvas 2D fallback draws those same wedges through `Path2D` (the shared `renderConic` is exported on `window.PathogenLang`). Measured on the `project-docs/conic-parity/` fixture at 1,440 sampled pixels: WebGPU vs CLI wedges and WebGPU vs Canvas 2D both differ by a mean of 0.1 and at most 2 of 255 (scenario 5 of `scripts/debug-compile-cancel-and-conic.ts`). Tests: `tests/conic-param.test.ts`, `tests/conic-renderer.test.ts`, `tests/render/build-defs.test.ts`, `tests/cli.test.ts`, `tests/gpu-raster-size.test.ts`, `tests/gpu-error-scopes.test.ts`, `tests/gpu-texture-cache.test.ts`, `tests/gpu-gradient-notices.test.ts`.

#### Documentation

- `docs/gradients.md`: the conic "Rendering" sections describe the three renderers and their shared rules (including the mixing space), the raster resolution rule (viewBox × 2, reduced to the device's maximum texture edge — 16384 on most desktop GPUs, 8192 at minimum; 16384 for Canvas 2D), `?gpu=off`, and no longer promise a CLI warning for ignored properties. `docs/cli.md`: `PATHOGEN_GPU=off` for `--render-gpu`.

## [Unreleased] - 2026-09-06 (switch spelling and arm semicolons)

### Changed

#### Core

- **`switch(value)` is the canonical spelling** — the parenthesis hugs the keyword, like a call. The parser still accepts `switch (value)`; the formatter (statement and expression forms), the completion and VS Code snippets, hover text, `docs/syntax.md`, and the switch/case blog post and samples now all print `switch(`.
- **Switch-expression arms accept a trailing semicolon.** `case 1 { 4; }` and `case 1 { 4 }` are the same arm; the formatter prints the second. Grammar: the arm's `(";" ~armEnd)?` plus a matching marker after `ExpressionStatement`'s `;` resolve the shift/reduce this opens against a one-statement `Block`, and `SwitchStatement` gained an optional trailing `;` with `@dynamicPrecedence=1` so a statement-position `switch(x) { case 1 { f(); } default { g(); } };` stays the statement form (it used to be a `Missing ';'` parse error). The same `;` is accepted inside `calc()` in a path argument (the path-argument tokenizer now treats `;` inside a switch expression's braces as content) and after a switch inside a `text() { }` body. Two expressions in one arm still fail with `Unexpected '…' in switch expression arm — one expression per arm (a trailing ';' is fine)`; the old "holds a single expression" diagnostic is gone because nothing can trigger it. Tests: `tests/parser.test.ts`, `tests/evaluator.test.ts`, `tests/textblock.test.ts`, `tests/language-services/{formatter,diagnostics,completion}.test.ts`.

### Fixed

#### Core

- **A `calc()` whose content does not parse now reports where.** It used to fall back to treating the whole text as a variable name and fail later with `Undefined variable: switch(k) { … }` at line 1, column 1. It now stops with `Parse error at line N, column M: cannot parse the expression inside calc() — check for an unclosed brace or bracket`, pointing at the first token the expression grammar rejects.

## [Unreleased] - 2026-09-05 (dependency upgrade pass)

The first deliberate upgrade pass over `package.json` (root, `api/`, `packages/`). Every bump landed as its own commit with a named gate, so `git bisect` can isolate a regression to one dependency. Baseline and final state are identical on every gate: 131 test files / 5482 tests / 1 todo, root `tsc` error list (80 pre-existing) and playground `tsc` error list (7 pre-existing) byte-identical, `npm run build`, `build:website`, `build:vscode` and `npm ci` green.

### Changed

#### Development

- **Runtime pinned to Node 24.** New `.node-version` (read by Cloudflare Pages, nvm, fnm), `deploy-api.yml` moves from Node 22 to 24, `@types/node` 20 → 24, and `package.json` declares `engines.node >=22.12`. Watch the first Pages deploy after this lands — it is the first build on Node 24.
- **TypeScript 5.9 → 6.0.3** in the root, the language server and the VS Code extension. 6.0 is the last JavaScript-based TypeScript and turns every 7.0 deprecation into an error, which forced three config changes: root `tsconfig.json` now declares `types: ["node"]` (6.0 no longer auto-includes `@types/*`) and `lib: ["ES2022", "DOM", "DOM.Iterable"]` (the pan-zoom controller, zoom pill and `render/mount.ts` always used DOM types that previously leaked in through auto-included typings); both `packages/*/tsconfig.json` move from `module: commonjs` + `moduleResolution: node` (node10, now an error) to `module: nodenext`, which still emits CommonJS because neither package is `"type": "module"`; `tsup.config.ts` passes `ignoreDeprecations: "6.0"` to the declaration step only, because tsup 8.5.1's dts bundler injects the deprecated `baseUrl` option. **TypeScript 7 is held**: its `typescript` package exports only a version stub (the compiler API moved to `typescript/unstable/*`), which tsup's dts step, typescript-eslint (peer `<6.1.0`) and `scripts/lib/legacy-style-opener.ts` all still need.
- **Vitest 1.6 → 4.1.11** with `@vitest/coverage-v8` 4.1.11 (brings Vite 8). Every documented breaking change from 2.0 through 4.x was checked against the suite; none applied, zero test or config edits, wall time 39 s → 33 s. **Vitest 5.0.0 is held**: it shipped 2026-09-03, raises the Node floor to 22.12, changes the matcher augmentation shape to `Matchers<R, T>` and defaults `clearMocks` to true — revisit after 5.0.x patches.
- **marked 15 → 18** (with `marked-highlight` 2.2.4). Docs output is byte-identical; two blog pages lost the blank line marked used to emit after a raw `<img>` block (v18 trims trailing blank lines from block tokens), which is insignificant whitespace between block elements. `scripts/build-docs.ts` now renders each document with its own `Marked` instance instead of stacking a `use({ renderer })` call per document on the global singleton.
- **Commander 14 → 15** (ESM-only), **Puppeteer 24 → 25** (ESM-only), **Concurrently 9 → 10** — all Node ≥22 packages, covered by the Node 24 pin. Four scripts that still passed the long-removed `headless: 'new'` string through an `as any` cast now use `headless: true`.
- **ts-morph 27 → 28** — `npm run check:completions` regenerates `completion-data.generated.ts` byte-identically.
- **vscode-languageserver / vscode-languageclient 9 → 10** (LSP 3.18); `engines.vscode` and `@types/vscode` move from `^1.85.0` to `^1.91.0` as the client requires. The server's code-action handler normalizes the widened `Diagnostic.message` (`string | MarkupContent`) back to the plain string our language-services type carries.
- **Lint toolchain**: eslint 9.39.5, `@eslint/js` 9.39.5, `@eslint/compat` 2.1.1, `eslint-config-airbnb-extended` 3.2.0 (pulls eslint-plugin-n 18, import-x 4.17, typescript-eslint 8.69), `eslint-plugin-prettier` 5.5.6, `globals` 17.12, Prettier 3.9.6. Lint is not enforced in this repo; the problem count moved 5654 → 5777 on a clean checkout, entirely from typescript-eslint detecting more unnecessary type assertions (177 → 306), Prettier 3.9 formatting preferences (+11) and import-x flagging `@types/vscode` (+2). **ESLint 10 is held** because `eslint-config-airbnb-extended` peers `eslint ^9`.
- **Patch/minor**: `@lezer/common` 1.5.2, `@lezer/lr` 1.4.10, `@types/opentype.js` 1.3.10, `@webgpu/types` 0.1.72, jsdom 29.1.1, highlight.js 11.12, esbuild 0.27.7 (staying on the 0.27 line tsup pins; 0.28 held), wrangler 4.129 in both the root and `api/` (the root range was a stale `^4.69.0`), `hdr-color-input` 0.4.4 (the shadow `button.trigger` the playground reaches into still exists — checked headlessly with 8 upgraded chips), `svg2pdf.js` 2.8.1 (the data-URI regex vendor patch still applies exactly once), `vscode-languageserver-textdocument` 1.0.14, tsx 4.23.
- **opentype.js stays at 1.3.4.** 2.0.0 was attempted and reverted: its text shaper runs the `ccmp` GSUB step unconditionally with no feature gate or error handling, so any font whose `ccmp` uses a chaining-context lookup (Inter, in our fixtures) makes `Font.getPath` / `getAdvanceWidth` throw `substFormat: 2 is not yet supported` — 15 font tests failed. Upstream issue #627 (open since 2023) covers the same error class. Revisit when a 2.x release gates or catches that step; 2.0's fixes for hostile fonts (CFF subroutine recursion, circular composite glyphs, hinting-VM loops) are the reason to keep trying.

### Fixed

#### Core

- **The published CLI could never render a PNG.** tsup inlines devDependencies, so the CLI's lazy `import('puppeteer')` became a code-split CommonJS chunk that died with `Dynamic require of "http" is not supported`, and `--png` / `--render-gpu` reported "requires puppeteer" even with Puppeteer installed — only `npx tsx src/cli.ts` ever worked. `puppeteer` and `esbuild` are now external to the CLI bundle and resolve from the caller's install; the built CLI renders the same PNG and byte-identical SVG as the tsx path, WebGPU path included.

#### Development

- `npx eslint .` no longer aborts with "You have used a rule which requires type information" — the `.mjs` probe scripts under `scripts/` and `project-docs/` sit outside every tsconfig project and are now ignored, so lint runs to completion again.
- `scripts/build-vscode-extension.ts` installed the language server's runtime dependencies into the `.vsix` at `@latest`, so the bundle could ship a different major than the server was compiled against. It now installs the ranges the server's `package.json` declares.
- **Cloudflare Pages builds pin npm through `packageManager`.** The v3 build image kept its baked-in npm 10.9.2 even after installing Node 24 from `.node-version`, and `npm clean-install` rejected a lockfile written by npm 11 (`Missing: @emnapi/runtime@1.11.3 from lock file`). `NPM_VERSION` is ignored by that image whether set in `wrangler.toml [vars]` or as a project variable; `"packageManager": "npm@11.6.2"` in `package.json` is honoured and the build now detects npm 11.6.2. `.puppeteerrc.cjs` skips Puppeteer's browser downloads when `CF_PAGES=1` (dependency install 27 s → 16 s).
- **The VS Code extension installed from a `.vsix` never started its language server** (no completions, hover, or diagnostics; the preview still worked). The package never contained `vscode-languageclient`: `vsce --no-dependencies` strips the extension's own module directory and the build script tried to copy the client from the root install, where it is not a dependency. The build now writes a `server/package.json` listing every runtime dependency at its declared range — the server's, the extension's, and the packages `dist/index.cjs` leaves external (derived by scanning the bundle) — installs them with one `npm install`, and refuses to package unless each resolves from the bundle. `extension.ts` reports a descriptive error if the client still cannot load instead of failing activation silently.

## [0.8.1] - 2026-09-05 (many-warnings hardening)

### Changed

#### Core

- **Repeated warnings collapse to one row per family on every surface.** A family is the warning code, its source position, and the message with every number replaced by `#` (`Fillet radius clamped at vertex #: effective radius #`), so the thousands of near-identical corner-op warnings a glyph-filleting program emits from one call site become two rows instead of thousands. `groupWarnings()`, `groupWarnLogEntries()`, `warningFamily()`, and `WARNING_GROUP_INSTANCE_LIMIT` (200) are exported from the library (`src/evaluator/warning-groups.ts`). CLI stderr prints the first instance of each family followed by `  … N more like this`; `--json` and `CompileResult.warnings` still carry every instance. LSP diagnostics publish one `Warning` per family with `(×N similar)` appended. Tests: `tests/warning-groups.test.ts`, `tests/cli.test.ts`, `tests/warnings.test.ts`.

#### Playground

- **Console** shows one row per warning family at its first occurrence with a `×N` chip; clicking the chip lists up to 200 instances with a `… N more` trailer. Plain `log()` rows are unchanged. Test: `tests/playground-console-grouping.test.ts`; browser check: `project-docs/debug-features/verify/many-warnings-e2e.mjs` (6,000 warning mirrors → 2 rows).
- **Copy Debug Info** lists warnings once per family with `(×N)` and no longer repeats the `[warn]` log mirrors under Log Output. Test: `tests/playground-debug-capture.test.ts`.

#### Documentation

- `docs/debug.md` gains a "Repeated warnings" section describing the grouping on each surface; `docs/cli.md` documents the stderr count line.

### Fixed

#### Playground

- **"Maximum call stack size exceeded" after a correct render.** A program that applied `fillet()` to every glyph contour emitted thousands of corner-op warnings at one call site. The editor squiggle added in 0.8.0 built one decoration per warning, so CodeMirror nested thousands of identical mark spans on one token and overflowed the stack while rendering them; the exception escaped the success path of `updatePreview`, was reported as a compile error, and left the layers panel empty even though the SVG had already rendered. Highlight positions are now deduplicated by (line, column, severity) and capped at `MAX_HIGHLIGHT_POSITIONS` (200) before any decoration is built, and a decoration failure can no longer masquerade as a compile error. Regression test: `tests/playground-error-highlight.test.ts`.
- **Copy Debug Info** caps each section (layers, log output, warnings) at 200 rows and reports how many were left out, instead of producing a 10,000-line paste.
- **Vector-mode PDF export of artwork with a rasterized gradient failed with "Maximum call stack size exceeded".** Conic/mesh/freeform/topo gradients reach the SVG as a `<pattern><image href="data:image/png;base64,…">`; a 4000×4000 conic fill is a 41 MB data URI. svg2pdf.js parses that href with a regex whose payload group is `((?:.|\s)*)` — an alternation inside a repetition, one backtrack frame per character — so V8 overflowed its regex stack inside `String.match` before the image was decoded. Precision and Detail settings never mattered because the failure precedes any path work. The vendor build (`scripts/build-vendor.ts`) now rewrites that group to the equivalent `([\s\S]*)` via `scripts/lib/vendor-patches.ts`, which fails the build loudly if a svg2pdf upgrade moves the anchor. Regression tests: `tests/vendor-patches.test.ts` (patch applies once, groups identical, 40 MB payload); browser repro: `project-docs/pdf-export/verify/huge-vector-repro.ts gradient 4000`.

## [0.8.0] - 2026-09-04 (debuggability: warnings, --json, assert, ln, --png)

### Added

#### Core

- **Compiler warnings are first-class.** `CompileResult.warnings` (and the playground's `compileWithContext` result) lists every non-fatal problem the evaluator worked around — a clamped or skipped fillet / chamfer / elliptical fillet, a `cut()` stroke that separated nothing, labels dropped in a path block, a degenerate gradient, a font with missing glyphs — as `{ code, message, line, column }`. The 22 sites that used to push `'[warn] …'` strings into `logs` with no line now route through one `warn()` helper, and the corner-op sites carry the call's (or the `with` clause's) position. The `[warn]` log entry is kept as a mirror (now with the line and `severity: 'warn'`). Surfaces: the CLI prints `file:line:col: warning: message` to stderr (exit code unchanged; the mirror is skipped under `--print-logs` so nothing prints twice), the playground console shows a **warn** chip and the editor a yellow squiggle, VS Code gets a warning diagnostic. Documented in `docs/debug.md` → Warnings.
- **`assert(condition, message?)`** — a statement that stops compilation with `Line N, col M: assertion failed: <message>` (the condition's source text when no message is given). Works everywhere a statement does, including `&{ }` text blocks and constructor callbacks.
- **`ln(x)`** is the natural logarithm. **`log(...)` is now logging only.** It used to double as `Math.log` whenever its single argument was a number literal or a stdlib call — `log(sqrt(9))` printed nothing and, in statement position, leaked `1.0986…` into the path data. Using `log(...)` as a value is a compile error that names `ln()`. Statement builtins live in `STATEMENT_BUILTINS` (`src/evaluator/constructor-registry.ts`) so completions, hover, signature help, scope analysis, and the drift guard all know them.
- **`compile(src, { trace: true })`** keeps provenance: each path layer gets `records` (`loc`, `label`, `raw`, `commandCount` per emitted fragment) and `commands` (the executed history of that layer's context with the cursor before and after each command); the result gets the default layer's `commands`. Off by default.
- **PathBlock `.d` and `.commands`** — the relative path data the block emits when drawn at the origin, and every executed command as `{ command, args, start, end }`; a ProjectedPath answers `.d` in absolute coordinates. `log(block)` now previews the first commands (`PathBlock(4 commands: h 40 v 40 h -40 z)`).

#### CLI

- **`--json`** prints one JSON document — every layer's `d`, styles, `records`, and `commands`, the defs, CSS properties, logs, warnings, and the default-layer command trace (`toJsonDocument()` in the library). Combines with `-o`; exclusive with `--output-svg-file` / `--render-gpu` / `--png`.
- **`--png=<file>`** rasterizes the compiled SVG at viewBox size × `--scale` on a white background (chrome-headless-shell via the puppeteer dev dependency, with a clear error when absent — the new headless mode's screenshots can stall on a sleeping display, the shell's cannot); composes with `--output-svg-file` and `--render-gpu`.

#### Development

- `npm run validate:samples [-- <dir>]` — the sample validator finally has a script entry; with no argument it sweeps every post under `website/blog/samples`. `--margin` now actually applies (it was parsed and ignored), and the warning type union matches what the script emits. `website/blog/CLAUDE.md` lists the real seven checks (it documented six, one of which never existed).
- `expectCommandSequence()` in `tests/helpers.ts` asserts a structured command list (`trace` output, a layer's `commands`, `context.commands`, a block's `commands`) with float tolerance; `tests/CLAUDE.md` decision tree gains entry 2b.
- **Agent playbook**: `project-docs/developer-experience/pathogen-debugging-playbook.md` — the warnings → `--json` → `--png` loop, how to read the output, assertions as guardrails, the language and tooling traps from prior cycles, three-surface verification, sample style. Referenced from `.claude/CLAUDE.md`, `src/CLAUDE.md`, `scripts/CLAUDE.md`, and the blog playbook.

### Fixed

#### Playground

- The store's `logs` key was never written (the console pane was assigned directly), so "Copy Debug Info" always reported `(no log output)`. Logs and warnings now flow through the store and the capture gains a Warnings section.

## [0.8.0] - 2026-09-03 (style blocks open with `#{`)

### Changed

#### Core

- **BREAKING: the style-block opener is `#{ … }`, no longer `${ … }`.** `${` is now only ever an interpolation — inside backtick templates and inside style-block values — and `#{` is only ever a style block: `let s = #{ fill: red; stroke-width: ${w}; };`, `define PathLayer('a') #{ stroke: blue; }`, `p.dash(#{ stroke-dasharray: 10 5; })`. There is no transitional alias. Why: both constructs were spelled `${`, told apart only by Lezer's contextual token groups and a pile of text scanners guessing which one a given `${` was. That ambiguity was the root of a whole class of bugs and dead ends (LR-structuring the block silently broke every interpolation; externalizing the content token collapsed the token groups; the 2026-09-01 completion misroute offered CSS property names inside an expression). With distinct openers the grammar needs no precedence rule between them, every scanner keys on a unique two-character sequence, and a `$` inside a style block can only mean interpolation. The sigil family is now `@{` path block, `&{` text block, `#{` style block — `#` being the CSS hash. Documented in `docs/syntax.md` and `docs/layers.md`.
- **A legacy `${` in block position is a parse error that names the fix**: `Style blocks open with '#{ … }' — '${ … }' is only template interpolation now. Change this '${' to '#{'`, reported once at the opener (the cascade inside the old block is suppressed) by the CLI, the playground, and VS Code. Two quick fixes accompany it: *Change '${' to '#{'* for the one at hand, and *Convert all legacy '${' style blocks to '#{'*, which finds every opener with the parser (iterated to a fixpoint) rather than a text scan, so interpolations are never touched.
- The path-argument tokenizer no longer swallows a bare `#` (one with no hex digit after it) into the arguments, so `#{` directly after a path command line parses as a style block.

#### Playground / VS Code

- Typing `#` in expression position offers the `#{…}` style-block snippet (and declaration snippets at statement start); typing `$` inside a style value still offers the `${expr}` interpolation snippet. `#` joins the LSP completion trigger characters. The TextMate `style-block` scope begins at `#{`; the bare `${…}` interpolation rule inside it is unchanged. The `newfile` and `define` VS Code snippets emit `#{`.

#### Documentation / corpus

- Every published docs page, blog post, blog sample, guideline, test fixture, playground template, and VS Code fixture was migrated mechanically by `scripts/migrate-style-opener.ts`: the FROZEN pre-change grammar (`scripts/legacy-style-opener/`) is built at runtime and its own parse tree decides which `${` are openers, so roughly 4,400 openers changed and none of the ~1,300 interpolations did. Verified by byte-identical CLI output for all 264 blog samples before and after, unchanged render snapshots, and the full test suite. `project-docs/**/*.md` primers keep the syntax of their day; their `.pathogen` demos are migrated so they still compile.

## [0.8.0] - 2026-09-03 (retire the annotated evaluator)

### Removed

#### Core

- **The annotated evaluator is gone.** `compileAnnotated()`, `evaluateAnnotated()`, `formatAnnotated()`, the `AnnotatedLine` / `AnnotatedOutput` / `FormatOptions` types, the CLI's `--annotated` flag, and the worker's `compileAnnotated` message type are removed. The annotated path was a second, parallel evaluator (`src/evaluator/annotated.ts`, 6,611 lines) whose original job — verifying output through interleaved comments and call traces — the language itself long outgrew, while every feature and bug fix still paid a parity tax to keep it in sync (45 of the 52 evaluator commits since June also touched it, and a recurring class of review-critical "annotated parity" bugs came with them: its own `sort()`, its own `styleValueToCSS`, two independent template formatters, a module-level `pendingFlow` flag, and a still-open `buildAnnotatedResult` re-origin divergence). There is now one evaluator. The shared helper modules that were extracted to keep the two in step (`value-semantics.ts`, `switch-match.ts`, `struct-properties.ts`, `css-function-resolve.ts`, `iteration-lock.ts`) stay as the single home of each rule. `value-semantics.ts` and `switch-match.ts` now take the real `Value` type and `UserFunction.closure` is a `Scope` (the `unknown` typing only existed because the two evaluators declared separate unions); `struct-properties.ts` and `iteration-lock.ts` keep structural `unknown` inputs by design, since they act as type guards.
- Every gap that existed only in annotated mode closes with it: `cut()`, `variableOffset()` / `compoundVariableOffset()`, `with` clauses, `ctx.transform`, Mask / ClipPath / MeshGradient / FreeformGradient, and the stdlib-block and text-in-`if` divergences.

#### Playground

- The **Annotated** pane and its header / breadcrumb toggles are removed. Older share links that carry the pane's `ao` URL-state key still load (the key is read and ignored). "Copy Debug Info" keeps the layers table, per-layer path data, and log output; the Annotated Output section is dropped.

#### Documentation

- `docs/cli.md` loses its "Annotated Output" section; the "not supported in `--annotated`" caveats in `docs/path-blocks.md`, `docs/variable-offset.md`, and the Cutting Paths blog post are gone with the mode.

### Changed

#### Core

- **The CLI rejects unknown options.** A dash-prefixed argument no branch recognizes now exits 1 with `Error: Unknown option '--x'. Run with --help for the list of options.` instead of being silently skipped — so a script still passing the retired `--annotated` fails loudly rather than emitting plain path output.

#### Development

- Tests that pinned main-evaluator behaviour only by equality with annotated output are re-homed as direct `compile()` assertions (`tests/path-blocks.test.ts` pinned derived-path output for `offset()` joins, `ProjectedPath.draw()`, and `rotate()`; `tests/textblock.test.ts` text-in-`if`; `tests/style-value-interpolation.test.ts` fragment splicing; `tests/struct-properties.test.ts` value-checks through `compile()`). `tests/annotated.test.ts` and the scattered annotated-parity `describe` blocks are deleted.
- `src/CLAUDE.md`, `.claude/CLAUDE.md`, and `project-docs/developer-experience/cross-system-feature-lifecycle.md` no longer list `evaluator/annotated.ts` as a required edit site. Paper trail in `project-docs/retire-annotated/`.

## [0.8.0] - 2026-09-03 (named easing family: ease() + 21 new Easing members, shared with gradients)

### Added

#### Core

- **`ease(curve, t)`** — any `Easing` member (or its string) applied to `t`: `ease(Easing.BounceOut, t)`, `ease('elastic-out', t)`. The curve comes first and `t` last, matching `cubicBezier`. `t` clamps to `[0, 1]` with exact endpoints; the output is deliberately not clamped, so `back` and `elastic` overshoot. An unknown curve is a compile error, with the call position, that lists every valid name. `ease('ease-in', t)` is exactly `easeIn(t)` and `ease('smoothstep', t)` is `smoothstep(0, 1, t)`.
- **21 new `Easing` members** — `SineIn/SineOut/SineInOut`, `Cubic…`, `Expo…`, `Circ…`, `Back…`, `Elastic…`, `Bounce…` (strings `'sine-in'` … `'bounce-in-out'`), the standard Penner curves, alongside the legacy `Linear`, `Smoothstep`, `EaseIn`, `EaseOut`, `EaseInOut`. Enum completions and hover regenerate from the table.
- **One curve table for the language and the gradients.** `src/stdlib/easing-curves.ts` is the single source: the `Easing` enum derives its members from it, `ease()` and the quadratic trio read it, and `buildEasingWgsl()` generates the shaders' `applyEasing` from the same specs (each JS body sits beside its WGSL twin). Exported as `EASING_SPECS`, `EASING_ORDER`, `EASING_CURVES`, `easingModeIndex`, `buildEasingWgsl`. `tests/easing-curves.test.ts` pins the legacy u32 wire values 0..4, enum ↔ table agreement, and the shader splice.

#### Playground

- **`TopoGradient.easing` accepts every `Easing` member**, on both the `distance` and `laplace` methods, in WebGPU and in the Canvas fallback. The two WGSL shaders no longer hand-copy the easing switch: they carry a splice marker that `playground/gpu/easing-wgsl.ts` fills from the served compiler's `buildEasingWgsl()` at pipeline creation, and the Canvas fallback reads `EASING_CURVES`. For gradients the eased elevation is clamped back onto the color ramp (input and output), so overshooting curves hold at the ramp's edge instead of wrapping; the Canvas fallback used to skip the input clamp the shaders applied.

### Fixed

#### Core

- **The formatter keeps the parentheses around a `%` right operand of `*`.** `a * (b % c)` was flattened to `a * b % c`, which parses as `(a * b) % c` and changes the value (`6 * (3 % 2)` is 6, `6 * 3 % 2` is 0). `%` shares the times precedence level but is not regroupable, so it is now excluded from the associative-parent shortcut; `+`/`-` and `*`/`/` regrouping is unchanged. Found while formatting the easing blog samples; pinned by tests in `tests/language-services/formatter.test.ts`.
- **String arguments inside `calc()` in bare path arguments parse.** The greedy path-argument tokenizer stopped at a quote, so `M calc(ease('sine-in', t)) 0` (and `squareGrid('shape', …)`, `Color('#fff')` in the same position) failed with `Missing ';'`. It now consumes a quoted literal whole, escapes included, so a `)` or `;` inside the string cannot end the token. Function-call statements such as `circle(calc(ease('sine-in', t)), …)` were unaffected.

### Documentation

- `docs/stdlib.md` Easing → "ease": the curve family table, overshoot and clamping rules, the enum/string equivalence. `docs/gradients.md`: the `easing` property row points at the full family and states the ramp clamp. `docs/syntax.md`: the built-in enum table now lists all 23 enums (it listed 8) and the new `Easing` members.
- **Blog: "Ease Once, Apply Everywhere: Easing with Lambdas"** (`/blog/easing-with-lambdas`, dated 2026-09-07) — a practical walkthrough of the new curves through lambdas: the cam-under-a-slider model, the overshoot and arity gotchas up front, then six samples (`website/blog/samples/post51/`) that apply one eased `t` to ranges (`lerp`, `.mix`, radius), to wave amplitudes as envelopes, to cycles versus half-cycles, to factories that return lambdas with their numbers baked in, and finally to a twelve-strand plume. Samples validate clean (margins, collisions, formatting) and are archived as BBWPs.

## [0.8.0] - 2026-09-03 (cubicBezier timing curve)

### Added

#### Core

- **`cubicBezier(x1, y1, x2, y2, t)`** — the CSS `cubic-bezier()` timing curve as a stdlib function: the four handle numbers first, exactly as a stylesheet or a design tool writes them, then the value to ease. `t` clamps to `[0, 1]`; `x1`/`x2` must be within `[0, 1]` and all handles finite (a compile error otherwise, with the call's line and column); `y1`/`y2` are free, and the output is deliberately **not** clamped, so handles outside the box give anticipation and overshoot (`cubicBezier(0.68, -0.6, 0.32, 1.6, t)` is the classic back in-out). Solved with Newton then bisection using only `+ − × ÷` and a fixed structure, so results are bit-identical across engines like the hash family. The reusable form is a lambda holding the handles — `let smooth = {|t| cubicBezier(0.42, 0, 0.58, 1, t)};` — whose eased `t` feeds `lerp`, `Color.mix`, a Point's `.lerp()`, widths and stops. Completions, hover and signature help flow from the `pathogen-api.ts` declaration; the playground's editor list gained the entry. Documented in `docs/stdlib.md` → Easing → "cubicBezier", with a paste-ready table of the CSS keyword curves and the standard sine/cubic/expo/circ/back fits. The quadratic `easeIn`/`easeOut`/`easeInOut` trio is unchanged so it still matches gradient easing.

### Changed

#### Core

- **Stdlib errors carry the call position.** A message thrown inside a stdlib function (`cubicBezier` handle validation, `cubicSpline: points array must not be empty`, …) used to surface bare; both evaluators now prefix it with `Line N, col M:` of the call, the same way undefined-variable and arity errors already did.

### Development

- `project-docs/easing-interpolation/`: Ryan's original "Easing Interpolation API" proposal, the assessment that shaped this work (why `t -> t'` timing functions rather than `(start, end, time)` interpolators, and why not an `Easing.` namespace), the three-phase plan, the `demo-cubic-bezier.pathogen` demo with its CLI-rendered SVG and PNG, and `render-png.mjs`.
- `.claude/hooks/block-vendor-paths.sh` + a `PreToolUse` hook in `.claude/settings.json`: auto-denies Bash commands, Reads, Greps and Globs that name `node_modules/`, `dist/`, `public/` or `api/.wrangler-backup-*/` as a path (exclusion idioms such as `--exclude-dir=node_modules` pass; indirection through a shell variable is not caught), replacing prompt-level instructions that subagents kept ignoring.
- `scripts/debug-cubic-bezier.ts`: puppeteer check against the dev playground (run and passing 2026-09-03): CLI ↔ preview path parity for the demo, served completion/hover, the bit-exact value from the served bundle, and the positioned error for an out-of-range handle.

## [0.8.0] - 2026-09-02 (centerPoint() on PathBlock and ProjectedPath)

### Added

#### Core

- **`centerPoint()` on PathBlock and ProjectedPath** — returns the center of the path's axis-aligned bounding box as a real `Point`, so `shape.rotate(angle, shape.centerPoint())`, `shape.centerPoint().translate(0, -10)`, and `log(shape.centerPoint())` all work without rebuilding the point by hand from `boundingBox()`. It is the same box `boundingBox()` reports (Bézier and arc extrema included): relative coordinates on a PathBlock, absolute on a ProjectedPath; an empty block reports `Point(0, 0)`; passing any argument is an error. The math lives once in `computeBoundingBoxCenter` (`src/evaluator/path-transforms.ts`) and both evaluators call it. Completions, hover, chained member completion (`shape.centerPoint().`), and inlay type hints all flow from the `pathogen-api.ts` declaration. Documented in `docs/path-blocks.md` → "centerPoint()"; the `cut()` and `rotate()` examples on that page now use it instead of a hand-built center.

### Development

- `project-docs/pathblock-center-point/`: the plan, the review record, a demo program (one arrow pinwheeled about its center; cut bands each spun about their own), and its CLI-rendered SVG and PNG. `scripts/debug-centerpoint.ts` loads that demo in the playground and checks CLI ↔ preview path parity, completions/hover on both receivers, and the arity error.

## [0.8.0] - 2026-09-02 (elapsed clock on the Compiling chip)

### Added

#### Playground

- **The "Compiling..." status chip shows elapsed time** — `Compiling... MM:SS`, advancing once a second, in both the workspace bar (editor mode) and the fullscreen preview chrome. Long compiles used to sit behind a pulsing chip with no sense of progress. One clock (`playground/utils/compile-ticker.ts`, owned by the workspace view) writes a new `compilationElapsedMs` store key quantized to whole seconds, and the shared `compilationStatusView()` renders it, so the three chip surfaces (breadcrumb, fullscreen pane, storybook header) cannot drift. The breadcrumb patches its chip in place on each tick rather than re-rendering the bar, so the overflow menu, focus, and the pulse animation survive a multi-minute compile; a compile superseded by a newer one restarts the clock at `00:00`. Storybook stories: "Compiling (long, fullscreen chip)" on the preview pane and "Compiling (long)" on the header.

### Fixed

#### Playground

- **The preview pane releases its store subscriptions on disconnect** — all seven were left attached for the life of the page, so a detached pane (a storybook story, for instance) kept repainting on every store change; with a once-a-second clock that would have become a repaint per second for the length of every compile.
- The storybook header applies the compilation chip once on mount, so a story that seeds a compile before the element connects actually shows it.

### Development

- New tests: `tests/compile-ticker.test.ts` (fake-timer contract: reset on start, 1 Hz advance, whole-second quantization with no sub-second notifies, self-stop when status moves on, restart with a single live interval, idempotent stop), `tests/svg-preview-pane-compile-clock.test.ts`, `tests/app-breadcrumb-compile-clock.test.ts` (node identity across a tick proves ticks do not re-render), and `tests/playground-header-compile-clock.test.ts`; `tests/compilation-status.test.ts` gains the `formatElapsedClock` table. Browser verification in `project-docs/workspace-fullscreen-chrome/verify-compile-clock.mjs`: 38 checks across light/dark × editor/fullscreen, including wall-clock agreement, zero breadcrumb re-renders during ticks, and the Refresh-mid-compile restart.

## [0.8.0] - 2026-09-02 (switch / case statements)

### Added

#### Core

- **`switch` / `case` statement** — match one value against a list of patterns with braced case bodies and no fallthrough: the scrutinee is evaluated once, cases are tested in source order, the first match runs in its own child scope, and the switch ends. Patterns are a Swift-style family rather than bare equality: any expression (compared with `==` rules; non-comparable kinds like a Point against a number simply don't match), comma alternatives (`case "circle", "dot"`), inclusive ranges `a..b` (the `for` loop's spelling), half-open ranges `a..<b` (new `..<` token), open-ended ranges `..<0` / `100..`, ranges over angles (`case 0deg..<90deg`), object and array destructuring reusing `let`'s patterns (`case {x, y}`, `case {x: px, ...rest}`, `case [first, ...others]`, exact arity unless `...rest`), and `where` guards that run after the bindings. `default` must be last and appear at most once. `break`/`continue` inside a case act on the enclosing loop exactly as inside `if`; `return` returns from the enclosing function. Works everywhere `if` does, including path blocks, `apply` blocks, and both text-body forms (`text(x, y) { }` and `&{ }`). Documented in `docs/syntax.md` → "Switch Statements".
- Implementation: destructuring case patterns are a cover grammar (parsed as array/object literals and reinterpreted by the AST builder, mirroring how assignment is handled); the `{` after a call or member in pattern position forks against trailing-block lambdas via `~caseBody` ambiguity markers and the generator reports zero conflicts. Matching lives once in `src/evaluator/switch-match.ts` and is driven by both evaluators through a six-line host adapter; `==`, `if`, `? :`, and `where` now share `src/evaluator/value-semantics.ts` (`valuesEqual`, `isTruthy`), so `case` can never drift from `==`. Editor surfaces flow through: completions (`switch`, `case`, `default`, `where` snippets), hover, syntax highlighting (playground, docs/blog fences, VS Code TextMate), formatter, scope analysis (case bindings), inlay hints, and contextual parse diagnostics (including a hint for the colon form).
- **Compatibility note**: `switch`, `case`, and `where` are now reserved words and can no longer be used as variable names (`default` already was one). No sample in the repository used them.
- **Switch expressions** — `let radius = switch (level) { case 1, 2 { 4 } case 3..<7 { 8 } default { 12 } };`. The statement's clauses (value, range, and destructuring patterns, comma alternatives, `where` guards, bindings visible in the arm) with one expression per arm and a mandatory `default`, so a value always results and only the chosen arm's expression runs. Usable on the right of `let`, in function arguments, in template interpolation, and inside `calc()`, including in path-command arguments (the path-args tokenizer now nests braces opened inside parentheses, tracked separately from paren depth so an unclosed paren still fails where it always did). Not inside a style value's `${ }` interpolation (one brace level) or as a bare path argument. Formatter, scope analysis, inlay hints, unit inference, type inference, highlighting, and arm-specific diagnostics (`case 1 { 5; }` → "A switch expression arm holds a single expression") all handle it. Documented in `docs/syntax.md` → "Switch Expressions".
- **Half-open ranges in `for` loops** — `for (i in 0..<points.length)` visits every index exactly once; `5..<0` counts down to 1; `0..<0` runs zero times. Same spelling as the case pattern, so the range vocabulary is uniform. Every range-loop site in both evaluators (statement bodies and both text-body walkers) now shares one planner in `src/evaluator/range-loop.ts`, which also makes the iteration-limit count exact for fractional bounds; the annotated trace prints the `..<` form. Documented in `docs/syntax.md` → "Half-Open Ranges".

#### Documentation

- Blog post: [Say It Once: switch and case Come to Pathogen](/blog/switch-case-comes-to-pathogen) — the feature tour, with six live samples in `website/blog/samples/post50/` (the `else if` chain it replaces, values and enum members, ranges over numbers and angles, destructuring with guards, the expression form, and switch inside text bodies).

### Fixed

#### Core

- **The formatter keeps `else if` chains flat** — an `else if` parses as an alternate holding one `if`, and the formatter printed it back as `} else {` with a nested `if`, turning every documented chain into a pyramid on format. It now prints the chain the author wrote, at any nesting depth.
- **The formatter no longer adds a `;` after a bare template item in a text body** — the grammar has none there, so formatting `text(0, 0) { `a` tspan()`b` }` used to produce a file the parser rejects.
- **A `let` (or `fn`) inside an `apply { }` block is now visible to the rest of the block** — TextLayer apply bodies (and both annotated-mode apply handlers, for every layer type) created a fresh scope per statement, so `layer('t').apply { let level = 4; text(10, level)`…` }` failed with "Undefined variable" while the same code worked at top level. One scope per block now, matching the PathLayer branch that always had it.
- **Array literals as function-call arguments in path-argument position** — `M first([5, 6]) 0` silently became `first(5)` (the hand-rolled path-arg walker had no case for `[` and kept only the first node), so the callee saw a number where an array was written. The bracketed span now goes to the real expression parser, and `.prop` / `[index]` chains apply to it like any other argument (`sum([1, 2][0])`, nested literals, spread).
- **Every runtime constructor, enum, and context-aware function is a builtin for scope analysis** — the resolver's name sets were hand-written and missing all 26 constructors (`Point`, `Mask`, `Grid`, …), five enums (`BlendMode`, `GlowMode`, …), and the ten context-aware functions (`polarPoint`, …), so those names were unresolved references and went uncolored by semantic tokens; `PathLayer`/`TextLayer`/`GroupLayer` produced no reference at all. The sets are now derived from `constructor-registry.ts`, `builtin-enums.ts`, and `stdlib` + `contextAwareFunctions`, and the layer constructor name is recorded as a reference.
- Annotated (`--annotated`) mode had no `AssignmentStatement` case at all — `len = 70;` failed even at top level — and opened a fresh scope per *statement* inside `if` branches, so `if (x) { let size = 5; M size 0 }` failed only in annotated mode. Both now match the main evaluator.
- The path-args tokenizer's keyword stop-set was missing `break` and `continue`: `M i 0` followed by `break;` on the next line failed with "Undefined variable: break".
- Text bodies were built by four hand-copied dispatchers with different coverage — a `for` nested inside a text `if` came back with an empty body, and a text `foreach` never dispatched nested `if`/`for` at all. One shared `buildTextBodyItem` now serves every text-body position.
- Truthiness was written inline in seven places and had diverged: `""` was truthy in `? :` but falsy in `if`, and `0deg` was truthy inside `&{ }` conditions. All seven sites now share `isTruthy` and agree with `if`.
- The formatter deleted `tspan` and template items nested inside text `if`/`for` bodies.

### Development

- `tests/keyword-registry.test.ts` reads every `kw<"…">` term from `pathogen.grammar` and fails if any hand-maintained keyword list (tokenizer stop-set, both highlight maps, completions, hover, rename, code actions, snippet highlighter, TextMate regex) is missing one, or if the generated parser does not reserve it; the cross-system lifecycle checklist for keywords was rewritten around it and now names every file a keyword touches.
- `scripts/debug-switch-case.ts` drives the playground with the `project-docs/switch-case/` demos and compares the preview against the CLI; the VS Code preview webview was verified headlessly against the same demos. Full suite at 5,439 tests (+267).

## [0.8.0] - 2026-09-01 (expression completions inside interpolations)

### Fixed

#### Core

- **Completions inside `${...}` interpolations are real expression completions** — in-scope variables, member chains (`${p.di` → `distanceTo`), and stdlib — in the playground and VS Code alike. Bare style-value interps had been *misrouted* (the context scanner mistook the interp's `${` for the style-block opener and offered CSS property names inside an expression), and backtick interps everywhere — ordinary code included — returned before member resolution ever ran. Property-name context now correctly resumes after a balanced interp, and typing `$` in a style value offers the `${expr}` interpolation snippet rather than the nested style-block one. (The Broken Lines follow-up, resolved same-day.)
- **Member-head references inside style-value interps no longer double their line numbers** — `adjustLocs` shifted a loc object shared between a `MemberExpression` and its head twice; rename and find-references inside interps now land on the right line.

### Development

- Ten completion tests calling `getCompletions` directly (the prior interp describe only covered the exported context helpers — exactly why the misroute shipped unnoticed), bridge tests for the member replacement range and the intentional explicit-only popup at a bare `${`, and an `adjustLocs` scope-analysis regression. Full suite at 5,172 tests.

## [0.8.0] - 2026-09-01 (bare ${} interpolation in style values)

### Added

#### Core

- **Bare `${expr}` interpolation in style-block values** — the language's universal interpolation marker now works where it was a parse-killing trap: whole values (`stroke-linecap: ${capName};`), list tokens (`stroke-dasharray: ${cell} ${cell};`), and inside function arguments fused to units (`filter: blur(${softness}px);`). Semantics are exactly the backtick form's — evaluate, splice, untrusted, same CSS-value validation — via one shared splice path; backtick templates remain equivalent, and `${` inside quoted strings stays literal. This resolves the Broken Lines friction log's #1 in the dedicated session part 5 promised; the closing post's bench item is now its third "Fixed" section, with the diagnosis told in full.
- Grammar shape: a `StyleInterp` sibling token plus a `StyleBody` wrapper node — the interp cannot live inside the `StyleContent` DFA (16-bit tokenizer-table overflow against the quote-superposition states), and the wrapper keeps the editor's inner style grammar direct-mountable over one contiguous range so every tree walker (fence renderer, color chips, parity tests) keeps working. Both historical dead ends (external tokens; LR-structuring the block) remain untouched. Bonus fix: single-quoted values containing `${}` now parse. Known asymmetry: a *template's* interpolation inside a style value still allows no nested braces (table-size limit) — the bare form allows one level.
- Editor/services support: an `Interp` value node in the inner style grammar (highlighted like templates in the playground, blog fences, and PDF legends), scope-analysis references inside bare interps (rename/find-references/semantic tokens), completion context detection that treats balanced interps as transparent and suppresses style completions inside an unclosed `${`, a color-chip fallback that no longer truncates at an interp's brace, and a VS Code TextMate pattern so the interp's `}` doesn't end the style-block scope.

#### Documentation

- `docs/layers.md` teaches the bare form as the default interpolation story (backticks documented as the equivalent long form); `docs/syntax.md`, `docs/filters.md`, and `docs/path-blocks.md` examples swept; all Broken Lines samples and published fences use the bare form; part 5 revised (five of seven log entries now fixed, two deferred).

### Development

- Parity corpus and outer-tree invariance suites extended with bare-interp programs; 12-test interpolation suite; completion-context and chip regression tests. Full suite at 5,159 tests. Follow-up logged: full expression completions inside a bare interp (suppress-only shipped).

## [0.8.0] - 2026-09-01 (stroke geometry + the Broken Lines series)

### Added

#### Core

- **Stroke geometry: `dash()`, `outline()`, and `startAt()` on PathBlock/ProjectedPath** — stroke *styling* concepts turned into real, queryable geometry. `dash(styles)` partitions a path into tagged `{path, kind, t0, t1}` pieces from `stroke-dasharray`/`stroke-dashoffset` (SVG odd-count doubling, negative-offset wrapping, per-subpath pattern restart; `%` entries resolve against the path's own length rather than SVG's viewport diagonal). `outline(styles)` is stroke-to-path: a **closed**, boolean-ready outline built from both-sided offsetting plus `butt`/`round`/`square` caps, with `stroke-miterlimit` honored (new in the join machinery; `offset()` keeps its historical cap of 2) and near-zero spines becoming cap-shaped dots. `startAt(t)` re-anchors a path at an arc-length fraction — seamless rotation on closed paths, two runs with a jump on open ones; percent literals read naturally and wrap. Pieces and outlines keep subject-local placement (the `cut()` origin convention), so drawing everything at one anchor reassembles the source.
- **`dash-seam: merge`** — heals the seam-crossing dash on closed paths into one piece (its `t1 > 1` signals the wrap); default `split` unchanged.
- **`outline-overlap: union`** — opt-in self-union that dissolves outline self-intersections and merges touching caps into one clean boundary; default `raw` unchanged.
- **Expression-bodied lambdas** — `{|piece| piece.kind == 'dash'}` is sugar for a single implicit `return` (grammar `TrailingBlock` admits a trailing bare expression; the formatter round-trips each form as written). From the Broken Lines friction log.
- Completions for the new methods and style properties, a typed `DashPiece` member set, and enumerated `dash-seam`/`outline-overlap` values.

#### Documentation

- **The Broken Lines blog series** (five parts, `series: "Broken Lines"`): a stroke-geometry overview, three craft applications — sashiko/hitomezashi running stitches, leather stitch holes with matched seams and a card-wallet punch template, stencil bridges as dash gaps with a laser-ready trail marker — and a closing post publishing the series' working friction log (seven entries; four fixed before publication, three deferred with diagnoses). Every post went through the 4-persona agentic review with syntheses preserved in `project-docs/broken-lines/reviews/`.
- `docs/path-blocks.md` gains the Stroke Geometry reference section; `docs/syntax.md`'s Lambdas and worker-application sections cover the new sugar and the `<<` rules.

### Changed

#### Core

- **An inline lambda literal directly after `<<` is now a compile error** — `<<` applies a worker defined elsewhere (a lambda variable or named `fn`); the inline spelling is the trailing block (`arr.filter {|x| ...}`). The error message names that form. User design ruling, friction log #6.
- **Style blocks preserve bare percent literals for `stroke-dasharray`/`stroke-dashoffset` only** — `dash()` resolves `%` against path length itself; every other property keeps the historical bake-to-fraction behavior (`fill-opacity: 50%` still emits `0.5`), with regression tests locking both.

#### Development

- **The legacy `// viewBox="..."` line-1 sample comment convention is dropped** — `define ViewBox(...)` is the single source of truth. Stripped from all 88 samples that carried it (compiled SVGs verified unchanged); the authoring docs and checklists now prescribe the define only.

### Fixed

#### Core

- **`difference()` with a holed subtrahend no longer displaces the hole** — the boolean engine's subpath splitter only recognized boundaries at an explicit `z`, so a ring closed by coincident endpoints (what `circle()` emits) got glued to the hole-ring after it and the subtraction's contour reversal scrambled the pair. An `m` after drawing commands now starts a new subpath; `cut()`'s private workaround for the same limitation is now redundant. Friction log #4.

#### Playground

- **Pathogen code is highlighted by the real parser on every blog surface** — fenced blocks were highlighted as JavaScript (splitting `stroke-width` into two colors) and the mini-workspace loaded `@codemirror/lang-javascript` (coloring dashed vs undashed property names differently). Fences now render via `highlightPathogen()` walking the editor parser (structured style-block tokens; new `pr` property-name class wired through `theme.css`, the print palette with its drift guard, and the github-theme CSS on blog/docs pages), and the mini-workspace wraps `PathogenLang.editorParser` with a `/dist/highlight.global.js` fallback. PDF-export legends color style-block properties as a side effect. Friction log #7.

### Development

- Broken Lines ran as a full Cutting-Room-style cycle: live friction log (`project-docs/broken-lines/FRICTION-LOG.md`), in-cycle fixes, per-post agentic reviews, and a published wrap-up. Deferred with diagnoses: bare `${var}` whole-value style interpolation (StyleContent tokenizer), a contextual diagnostic for stdlib shapes after `M`, and offset-parameterized dashing (the leather wallet's motivating gap).
- Stroke-geometry visual demo (`project-docs/stroke-geometry/`), 66 feature tests plus lambda/boolean/highlighting regression suites; full suite at 5,139 tests.

## [0.8.0] - 2026-08-31 (inspector virtualization follow-ups)

### Fixed

#### Playground

- **Virtualized inspector lists now react to viewport growth without a scroll** — a `ResizeObserver` on each virtual list's scroller (the shared `.inspector` shell, or the list itself in standalone panels) re-windows when the viewport gets taller (window resize, fullscreen entry, mobile-sheet expansion); previously the window stayed under-filled until the next scroll, masked only by the 400px overscan. The refresh runs synchronously in the observer callback — resizes are low-frequency and slice renders never change the scroller's own size, so there's no observer-loop risk.

### Development

- Light/dark visual verification of the palette's fixed-height group headers: `project-docs/inspector-virtualization/inspector-{light,dark}.png` — no regressions, no CSS changes needed.

## [0.8.0] - 2026-08-31 (inspector virtualization for 20k-layer projects)

### Fixed

#### Playground

- **Inspector no longer stalls the editor on layer-heavy projects** — at 20,000 layers the inspector rebuilt ~80,000 rows (layers list + per-layer fill/stroke palette rows) via full `innerHTML` teardown on every compile, costing ~1.3–1.8 s of main-thread long tasks per keystroke pause — even while the panel was closed, since "closed" only clipped it. Now: a closed inspector does zero work (`setData` defers latest-wins and renders on open), and an open one windows both the layers and palette lists to the ~40 visible rows via a new shared `utils/virtual-list.ts` (fixed-row-height prefix sums + binary search, driven by the shared `.inspector` scroller with a self-scroll fallback for standalone panels). Measured after: ~43 ms of JS per compile open, ~0 closed. Event delegation, HTML escaping, and group collapse behavior are unchanged.
- **Eye toggles were two full inspector rebuilds** — visibility never changes the row set, so layer/defs visibility changes now diff by value and patch the flipped rows' eye button in place (O(1)); the store echo is a no-op.
- **A fresh `layerVisibility` object every compile defeated the inspector's differential cache** — `pruneVisibility` returns the same reference when no entries are stale, so unchanged visibility skips the notify entirely. Live names now include group children, whose hidden state used to reset on every recompile.
- **Layers inside groups never got their mask/clip-path sub-rows** — def refs are resolved during the recursive walk instead of a top-level-only map.
- **Per-row gradient/mask/clip scans hoisted** — `gradients.find()` and `masks.some()`/`clipPaths.some()` per row became per-update Maps (first match wins on duplicate ids, matching SVG's `url(#id)` resolution); palette color/var/gradient resolution now runs only for windowed rows.
- **Collapsing one inspector section left its sibling's scroll window stale** — panels dispatch `inspector-section-resize` on section/group collapse and the inspector re-windows every virtualized panel.
- **Storybook layers/palette stories rendered empty** — they set store keys the prop-driven panels never read; they now assign `panel.layers` directly.

### Development

- Perf instrumentation for the inspector: `perfSpan` wrapping all three panels' `updateList`, plus `perf-typing-audit.ts` knobs — `--wide-layers <n>` (cheap one-circle layers for row stress), `--inspector <closed|open>`, and `--kill-inspector` (`__PATHOGEN_NO_INSPECTOR__` A/B baseline, since spans can't see huge-DOM layout cost). Before/after runs and the design write-up in `project-docs/inspector-virtualization/`.
- New tests: `playground-virtual-list.test.ts` (pure window math) and `playground-inspector-virtualization.test.ts` (windowing bounds, scroll re-slice, delegated clicks on windowed rows, open-gate semantics, visibility diff-patches, prune identity contract, sibling re-window). Real-browser E2E: `scripts/debug-inspector-virtualization.ts`.
- Recorded a harness gotcha: this machine's puppeteer Chrome never runs the rendering loop (no rAF ticks or scroll-event dispatch, even headful), so rAF/scroll-driven behavior must be verified by direct invocation.

## [0.8.0] - 2026-08-31 (opaque hover fills for canvas chrome)

### Changed

#### Playground

- **Canvas-chrome buttons respond instantly on hover** — removed the `transition: all 0.15s` from the preview chrome buttons (inspector/export/refresh, fullscreen toggle, mini-preview inspector); the cross-fade made hover feedback feel laggy.

### Fixed

#### Playground

- **Hovered canvas-chrome buttons went ghost-transparent over artwork** — the hover rule on the preview chrome (inspector/export/refresh, the fullscreen toggle, and the blog mini-preview's inspector button) replaced the solid `--bg-elevated` base with `--accent-subtle` (0.10 light / 0.15 dark alpha), so the button all but vanished over busy canvases. Hover now composites a 0.9 accent tint over the solid base (`color-mix(in srgb, var(--accent-color) 90%, var(--bg-elevated))` — fully opaque) with the icon flipped to the new `--accent-contrast` ink (4.71:1 light, 8.35:1 dark on the fill) and an `--accent-hover` border. Color options were prototyped as a bbwp mockup (`workspace-fullscreen-chrome--hover-colors.mw.html`) with live WCAG ratios before the pick.

### Added

#### Playground

- **`--accent-contrast` theme token** — the highest-contrast ink for icons/UI glyphs on accent-filled surfaces (`#1c1722` light / `#1a1424` dark), distinct from `--accent-text`, whose light-theme warm-white is tuned for brand CTAs rather than maximum legibility.

### Development

- Verification harness extended to 32 checks: a real-mouse hover asserts the computed fill is the opaque 0.9 composite and the icon uses `--accent-contrast` (Chrome serializes `color-mix` results as `color(srgb …)` — the check parses both forms). Hover screenshots in `project-docs/workspace-fullscreen-chrome/`.

## [0.8.0] - 2026-08-31 (fullscreen compilation-status chip)

### Added

#### Playground

- **Compilation-status chip in fullscreen** — the workspace preview's fullscreen mode now shows the pulsing Compiling…/Rendering…/Ready/Error chip top-center, so a fullscreen Refresh gives the same feedback as the breadcrumb bar (which fullscreen covers). Fullscreen-only, driven by a targeted `compilationStatus` subscription (no re-render, so the pulse never resets mid-cycle). When a compile error puts the "Stale preview" badge at top-center, the chip drops below it instead of overlapping. The chip's map + styling moved to a shared `utils/compilation-status.ts` helper consumed by the breadcrumb, the preview pane, and the storybook header — which fixes the storybook header's long-standing missing "Rendering…" state, a drifted hand copy.

### Fixed

#### Playground

- **Dark-theme Error chip was red-on-red** — the chip (breadcrumb included) colored its Error state with `--error-color` (#ef4444) on dark mode's 0.6-alpha red `--error-bg`, making the text illegible. It now uses `--error-text`, the token pair designed for that background, in both themes.

### Development

- `tests/compilation-status.test.ts`: table-driven pin of the shared status→text/class map (three consumers, one contract). Storybook's "Stale (compile error)" story now also sets `compilationStatus: 'error'` so the chip-below-stale-badge case is reachable in isolation; verification harness extended to 30 checks (chip visibility/centering/timeout, normal-mode suppression, badge-overlap regression).

## [0.8.0] - 2026-08-31 (fullscreen preview chrome + wide-screen editor caps)

### Added

#### Playground

- **Refresh and export in fullscreen** — the workspace preview's fullscreen mode now carries its own icon-only Refresh and Export buttons, stacked beneath the inspector toggle in a new top-right chrome column. Fullscreen (`position: fixed`, z-index 9999) covers the breadcrumb bar, so programs using `random`/`randomRange` previously forced a round-trip out of fullscreen just to regenerate. Refresh appears only for programs that call `random`/`randomRange` (shared `usesRandomValues()` predicate in `utils/uses-random.ts`, now also used by the breadcrumb); Export is always available in fullscreen and opens the export modal *above* the fullscreen pane (`fullscreen-overlay` z-index 10001, toggled alongside the inspector's overlay class). ESC closes the modal first, a second ESC exits fullscreen. When the inspector overlay is open in fullscreen, the chrome column shifts clear of its 280px panel instead of being painted underneath it (caught by agentic review; regression-checked). Storybook gains a "Random program (fullscreen chrome)" story + `usesRandom` control so the states are reachable in isolation.
- **Wide-screen editor width caps** — on displays wider than a 16" MacBook Pro the code editor no longer takes 50% of the window: `code-editor-pane` caps at 80ch from 1800px, 100ch from 2400px, and 120ch from 3000px, handing the reclaimed width to the preview. The caps set the mono font on the same rule so `ch` measures Inconsolata at the editor's `--editor-font-size` (14px, now a single custom property shared with `.cm-editor`); below 1800px the 50/50 split is unchanged, as is the ≤800px stacked layout. Verified 561/701/841px at 1920/2560/3200 viewports, with completion-list fonts stable across the breakpoint.

### Development

- Fullscreen-chrome verification harness (`project-docs/workspace-fullscreen-chrome/`): 24-check puppeteer script covering fullscreen button states, refresh regeneration, modal stacking, ESC ordering, inspector-occlusion regression, and editor widths per viewport; plus breadcrumb/storybook spot-checks, light/dark screenshots, and STATUS.md.
- `calledStdlibFunctions` store default is now typed `string[]` (was inferred `never[]`, which rejected typed writes).
- Cutting Room post-loop agentic review: blog post restructure, remediation, and tic sweep, with a disposition record for the review's findings (2026-08-28).
- Domain survey Stage 1: 50 domain one-pagers with profiles and feature synthesis in `project-docs/domain-survey/` (2026-08-31).

## [0.8.0] - 2026-08-27 (truthful startPoint + annotated label parity + ternary path args — Cutting Room feedback loop, F2/B2/#18)

### Fixed

#### Core

- **`startPoint` reports the first inked point** — it had been hardcoded `Point(0, 0)` at every construction site since the language's first commit, while the day-one type comment specified an `m`-exception that was never implemented. The rule now: the last leading move's end, else the first command's own start — so `.contours[i].startPoint` reports each contour's real in-block position, `@{ m 10 15 … }` reports `(10, 15)`, and `get(0)` always agrees with `startPoint`. **Deliberate contract change** (one coherent rule): `drawTo(x, y)` now anchors the *ink* at the target — the garment post's piece-misplacement footgun fixed at the root (`placed.drawTo(placed.startPoint.x, …)` draws in place for every value now); `M x y` + `draw()` still seats the *pen* and lets a leading `m` offset. Emitted output changes only for off-origin blocks — exactly the cases that were wrong. Also fixed en route: an `endPoint` copy-paste in both evaluators' empty-commands ProjectedPath builders.
- **Annotated mode validates label names identically to `compile()`** — the F2 parity gap: `as segment('cut')` and punctuation labels compiled silently under `--annotated` while the main evaluator rejected them. The validation core is now shared (one module, both evaluators), labels stay emit-neutral in debug output, and 9 parity tests pin every rejection form.
- **Ternaries and comparisons work inside a path argument's `calc()`** — `L calc(arr[flag ? 2 : 0]) 0` was a parse error because the path-args tokenizer stopped at `?`/`:`/comparison characters even inside parens. It now consumes them at paren depth; top-level path-arg punctuation still errors as before.

## [0.8.0] - 2026-08-26 (ternary docs + index-interior postfix — Cutting Room feedback loop, item K + #17)

### Fixed

#### Core

- **Index-bracket interiors accept postfix expressions** — `calc(arr[o.n])`, `arr[pick()]`, `arr[idx[0]]`, and chains after the bracket (`pts[o.n].x`) now work; both postfix walkers built `[…]` contents with the non-postfix-aware helper (item J's review found this as the one orthogonal sibling of its eight-site class). Pinned by 6 tests including plain-index regression guards.

### Added

#### Documentation

- **The conditional (ternary) operator is documented** — a `?:` row in the syntax operators table plus a dedicated section covering value selection, string branches, use inside `${}` interpolation and style-block values (all forms compile-verified), and the `if`-reassignment alternative for multi-step choices. The garment post's pattern-sheet idioms — used in published samples before the docs admitted they existed — now have a manual entry, with a closing-section note telling that story.

## [0.8.0] - 2026-08-26 (postfix expressions in argument positions — Cutting Room feedback loop, item J)

### Fixed

#### Core

- **Postfix expressions (member access, indexing, function calls) now work in six argument positions that silently flattened them** — `layer(names[i]).apply`, `for (i in 0..arr.length)` (the everyday headline: loop bounds needed a hoisted `let n = arr.length;`), the same ranges inside text blocks, `PathLayer(names[i])` in both the `define` and constructor-expression forms, and `define ViewBox(0, 0, sheet.w, …)`. One mechanism: postfix chains sit at sibling level in the parse tree, and these builders scanned siblings with the non-postfix-aware helper — `layer(o.n)` even errored `Undefined variable: n` because the trailing property *overwrote* the target. Parser-level fix, so both evaluators and all three surfaces inherit it. Round-robin layer routing is now data-driven — `layer(shards[calc(i % 3)]).apply { … }` — and the `i % 3` if-chains are gone from the three published samples that used them (renders byte-identical or float-tail-only). Pinned by a 13-case forms×sites matrix plus regression guards for the two cursor traps the tests caught (a start bound resting on `..` silently defaulted the end bound to 0; paren-less `variable.apply { }` swallowing `.apply`).

## [0.8.0] - 2026-08-25 (reserved unit suffixes + shadowing diagnostics — Cutting Room feedback loop, item I)

### Added

#### Core

- **`pi`, `deg`, and `rad` are reserved words** — they exist only as angle unit suffixes (`0.5pi`, `90deg`, `1.5rad`). Binding one (`let pi = …`, loop variables, destructuring, `fn deg(…)`, function/lambda parameters) is a compile error in **both** evaluators (enforced at the single binding funnel each evaluator has, via one shared module — the rule cannot drift between `compile()` and `--annotated`). Referencing one standalone (`calc(pi)`) errors with the three spellings that do exist: the suffix, `PI()`, and the `deg(x)`/`rad(x)` converters — replacing both the unhelpful `Undefined variable: pi` and the silent footgun where `let f = deg;` stored an uncallable raw function. Call position, suffix position, and the Angle members `.pi`/`.deg`/`.rad` are untouched. Pinned by a 36-case binding-form coverage matrix.

#### Language services

- **The command-letter shadowing trap gets a real diagnostic.** `let m = 25;` then `L m 40` used to fail with `Missing ';'` pointed at punctuation nowhere near the mistake (the bare letter reads as a path command and recovery reparses it as one). Both error paths — the CLI's `parse()` and the editor's diagnostics — now detect the two tree shapes this takes (variable-as-next-command `L m 40`, and variable-consumed-as-command `L 5 V`) and say what happened: `'m' is a path command here, so it cannot be used as a bare variable in path arguments — write calc(m), or rename the variable`, positioned at the letter itself. Fires only when the letter is actually a declared variable, so genuine typos keep the generic message. The playground/VS Code quick fix offers a one-click `calc()` wrap (replacing the previously *wrong* add-semicolon fix), and hovering a single-letter variable at its declaration or inside `calc()` now shows the variable instead of the path-command reference.

## [0.8.0] - 2026-08-25 (query pseudo-selectors — Cutting Room feedback loop, item G)

### Added

#### Core

- **Segment queries accept CSS-style pseudo-selectors** — `segmentAll('rim:atomic')` returns every matching *drawing command* as its own block (the run-merge rule's official escape hatch: a labeled `circle()` hands back its individual arcs, no more `subPath` at guessed fractions); `:first` / `:last` / `:nth(k)` (0-indexed, unlike CSS) select whole runs from a group. One pseudo per query; unknown or chained pseudos error listing the set; point/vertex queries reject pseudo syntax with a pointer at segment queries; out-of-range `:nth` returns `[]` from the `All` form and errors with the run count from the singular. Pseudos apply after matching and merging, so they compose with the seam namespace (`'cut:first'`, `'cut.valley:atomic'`). This cashes in the `:` character that item F's label-name validation deliberately reserved — authored labels can never contain `:`, so the suffix is unambiguous by construction.

## [0.8.0] - 2026-08-25 (cutter label propagation — Cutting Room feedback loop, item F)

### Added

#### Core

- **Cutter labels propagate as `cut.<name>` sub-labels** — a knife edge authored `as segment('valley')` heals into seams labeled `cut.valley`, so each knife's seams are addressable on their own (`segmentAll('cut.valley')`) while the umbrella query `segmentAll('cut')` still answers the *whole* seam namespace merged into runs exactly as before. Composes with array cutters: mountain and valley folds, cut in one call, dashed differently. Unlabeled knife edges, cookie boundaries, and bridging segments stay plain `cut`; knife *endpoint* labels do not propagate (cut endpoints land on junction points shared by several pieces). `pieces.seams()` results keep the sub-labels. Because sub-label queries are exact, adjacent seams from differently-named knives come back one edge at a time — the unmerged escape hatch for cut seams (friction log #8, partial).
- **Label names are validated at authoring time** — `as segment(...)` / `as endpoint(...)` names must be identifier-shaped (letters, digits, `-`, `_`, starting with a letter); all punctuation — `.`, `:`, whitespace included — is a compile error, keeping the space free for the query language (`.` is the namespace delimiter; `:` is deliberately reserved for possible CSS-like pseudo-selectors). Bare `'cut'` is reserved — authoring it previously fused your geometry silently and indistinguishably into the seam group — and `cut.<name>` is the explicit segment-only opt-in that joins the seam namespace on purpose. Computed labels are validated after evaluation, per iteration. Queries stay lenient: any string can be queried. Pinned by a punctuation coverage-matrix test.

#### Documentation

- New **Label names** section in the segment-labels docs (naming rules, the reserved `cut` namespace, the opt-in); the cutting docs' label contract rewritten ("the cutter's own labels do not propagate" → the propagation contract); fold-lines sample (post41/02) rewritten as a real alternating mountain/valley accordion template; medallion kit (post41/06) replaces its merged-V `subPath` surgery with per-knife sub-label queries; stained-glass rim-join sample migrated from the bare-`'cut'` accident to the `cut.rim` opt-in with byte-identical came geometry; closing-section entries in the papercraft and stained-glass posts.

## [0.8.0] - 2026-08-25 (outward seam normals documented + pinned — Cutting Room feedback loop, item E)

### Added

#### Documentation

- **`normal(t)` on cut and boolean results is guaranteed to point away from the piece's material** — this always held (winding canonicalization pins material to a fixed side of travel), but it was undocumented, so the tab samples shipped a dot-product-and-flip direction test that never fired. The guarantee is now stated in the `normal(t)` docs (with the hole footnote — "away from the material" points *into* a hole — and the hand-authored-path caveat), cross-referenced from the cutting section, and **pinned by two tests** so a future winding change cannot silently break it. Both tab samples dropped the flip dance with byte-identical compiled output. No new API: an `outwardNormal()` alias was deliberately rejected — it would imply `normal()` isn't already outward.

## [0.8.0] - 2026-08-24 (pieces.seams() — Cutting Room feedback loop, item D)

### Added

#### Core

- **`pieces.seams()`** — called on the array `cut()` returns, answers each *physical* healed seam exactly once (per-piece queries see every interior seam twice, once per adjacent piece — the double-draw that makes opposite-phase dashed strokes fill each other's gaps). Powered by a `seamId` stamped into command meta at cut time: both twin halves of a seam share one id (cookie rings included; face-walk bridges get their own), so pairing survives the merged-V-run case that defeats geometric matching. Returned seams keep subject-local placement, exactly like the pieces. Four meta-reconstruction sites gained seamId passthroughs (normalizeMeta/derivedMeta, split fragments, ring reversal); both evaluators dispatch the new array method; declared on `PathogenArray` with completions regenerated; docs carry the seams-once contract. 8 new tests including a drawn-output equivalence proof against the old ownership-rule dedupe.

#### Documentation

- Fold-lines sample (post41/02) rewritten to the one-loop `seams()` form — the right-hand-side ownership rule is gone — with a papercraft closing-section entry (before/after) and a deliberate note in the stained-glass post that its came loops stay per-piece for teaching reasons.

## [0.8.0] - 2026-08-24 (annotated-mode divergence fixes — Cutting Room feedback loop, item C)

### Fixed

#### Core

- **Annotated mode: text statements inside `if`/`for` bodies no longer vanish from `&{}` text blocks** — the annotated evaluator routed control-flow statements through a walker with no elements accumulator, silently dropping any `text()` they contained (the main evaluator was always correct). Text blocks now walk recursively, mirroring the main evaluator, including for/for-each loop scoping and break/continue.
- **Annotated mode: stdlib-call path blocks are no longer empty** — `@{ circle(0, 0, 30); }` compiled to zero commands under `--annotated` because stdlib `PathSegment` results were never tracked into the live path context (found while writing item B's parity tests). Annotated stdlib calls now track segment commands exactly as the main evaluator does, so such blocks draw, cut, and boolean correctly in debug mode.

## [0.8.0] - 2026-08-24 (cut() array cutters — Cutting Room feedback loop, item H)

### Added

#### Core

- **`cut()` accepts an array of cutters** — `plate.cut([k1, k2, k3])` cuts along every knife exactly as if their strokes lived in one block, on both PathBlock and ProjectedPath receivers, with mixed block/projected elements allowed. Knives become compositional: build them in a loop (`knives.push(@{...})`) and hand the set to one call — the rose window's eight spokes are now a parameterized `for` loop instead of sixteen lines of chained relative-move arithmetic (the friction-log #6 bug class). Declared in `pathogen-api.ts`, completions regenerated, docs updated with the loop-built-knives contract.
- The deeper in-block re-orientation need (returning to origin/known points inside `@{}` without pen bookkeeping) is deliberately deferred to the ctx-block-argument design (user-authored, preserved as feedback-loop item L) rather than shipping an interim absolute-`M` that the ctx surface would supersede.

#### Documentation

- Six knife-bearing samples rewritten as loop-built cutter arrays (hex medallion, both 3×3 grids, both radial roses, the rose window's spokes+ring); renders verified identical (float-tail-only diffs from knife ordering). Closing-section entries added to the papercraft, jigsaw, and stained-glass posts telling the knives-stopped-doing-arithmetic story.

## [0.8.0] - 2026-08-24 (ProjectedPath.draw() — Cutting Room feedback loop, item B)

### Added

#### Core

- **Serializer fix (pre-existing `drawTo` bug):** the relative-emission walk never seated its cursor at the emitted anchor, so any projected value with a mid-list `m` — union/difference/intersection/xor results, cut pieces with holes — double-offset every subsequent contour when drawn at a non-zero position (invisible at `drawTo(0, 0)`, which is all the old tests used). `path-data.ts` gained a `startCursor` option, set by the four world-space call sites; regression-tested for boolean results and holed pieces in both evaluators.
- **`ProjectedPath.draw()`** — draws a projected value exactly where it lies, anchored on its first command; no anchor arguments, no cursor dependence. This collapses the series' central seam-decoration idiom from `seam.drawTo(seam.startPoint.x, seam.startPoint.y)` to `seam.draw()`, and makes the cut-piece placement footgun unreachable (a piece's projected `startPoint` is its frame origin, not its first command, so the old re-anchor silently shifted whole pieces — content review caught annotations 63 units off their pattern piece). Both evaluators at parity; declared in `pathogen-api.ts` with completions regenerated; the `drawTo` anchor contract is now documented in `docs/path-blocks.md` ("Drawing a ProjectedPath in place"). The deeper `startPoint` question (the backlogged 2026-08-01 "first inked point" audit) is queued as feedback-loop item B2.

#### Documentation

- All 21 Cutting Room samples and both idiom fences swept to `seam.draw()`; the two garment pattern panels now draw via `placed.draw()`. Closing "What this project taught the language" sections added to the papercraft (full story), jigsaw, and stained-glass posts, and the garment post gained the footgun chapter. Seam-idiom sample output verified byte-identical; the two panel conversions render identically.

## [0.8.0] - 2026-08-24 (offset() joins + true parallel curves — Cutting Room feedback loop, item A)

### Fixed

#### Core

- **`offset()` no longer distorts curves at sharp corners** — the miter join at a sharp corner (up to 4× the offset distance) was folded into the neighboring curve's coordinate frame, warping the curve body (the Cutting Room garment post's yoke allowance came out spiked and unusable). Joins now live *between* segments: every segment is offset with its own normals, gentle line-line corners keep a true miter (≤2× distance), and everything else gets a bevel connector. The closure corner of closed contours is now joined too (a 60×40 rectangle offset by 5 is finally a symmetric 70×50 rectangle).
- **Curve offsets are true parallel curves** — cubics/quadratics subdivide adaptively and re-fit via their control polygons (Tiller–Hanson) instead of translating control points, so a deep scoop's offset stays `distance` away along its whole length. Quadratics emit as cubics; arcs keep radius adjustment. Bevel connectors between same-labeled edges inherit the label, so labeled runs stay whole.

### Added

#### Core

- **`offset(distance, { join: 'miter' | 'bevel' | 'round' })`** — optional join control on PathBlock and ProjectedPath; `'round'` inserts arcs centered on the original corner (the rolling-pen offset), making sharp-corner rings grow by exactly 2×distance. Declared in `pathogen-api.ts`, completions regenerated, annotated evaluator at parity. Docs: the join contract in `docs/path-blocks.md`.

#### Documentation

- Garment post: the offset caveat is gone — the yoke wears its seam allowance in the pattern sheet — and the series' first **"What this project taught the language"** section tells the friction-log-to-fix story (the logged "direction flip" turned out to be miter spikes; the diagnosis lesson is part of the post). Part 1 now frames the series as a working friction log.

## [0.8.0] - 2026-08-23 (The Cutting Room series + sample formatting gate)

### Added

#### Documentation

- **Blog: "The Cutting Room"** — a new four-part project series putting `cut()` and segment labels to work together, in the Stdlib Primers format: **Papercraft** (seam queries, fold lines, generated glue tabs, label-identified pieces, exploded view, hex-medallion kit sheet), **Jigsaw** (knife authorship incl. the interlocking nub, rim-label classification, registration marks, a scattered puzzle spun with pivot-free `rotate()`), **Garment patterns** (a fully labeled half-bodice draft, label-driven yoke/body identification and layout, `offset()` seam allowance, direction-normalized notches, a finished pattern sheet), and **Stained glass** (seams as leading, the label-merge rule, tinted panes, both-operand boolean labels, a rose-window finale stamped by a cookie-cutter + spoke knife in one cut). 21 samples, each compiled with inspector metadata, validated, and BBWP-archived; two 4-persona review rounds with all must/should-fix findings applied. The Cutting Paths post's now-outdated "labels don't survive" claims corrected and its `rotateAtVertexIndex` pivot workaround annotated with a pointer to `rotate(angle, origin)`.
- Internal: `project-docs/cutting-room/FEATURE-OPPORTUNITIES.md` — a 13-entry friction log of language bugs, footguns, and API gaps surfaced by building the series (including an `offset()` direction bug on cut pieces' curved edges, with preserved repro), feeding a follow-up improvement program.

#### Development

- **Blog sample formatting is now a required, enforced step** — `npm run format:samples` (wraps the language-services formatter; previously an unwired script) must run after the last source edit; `validate-samples.ts` gained check #6 flagging unformatted sources, and the requirement is documented in the blog playbook (step 1.5, checklist, §3.5). All 21 series samples formatted; recompiled SVGs verified byte-identical.

## [0.8.0] - 2026-08-23 (PathBlock.rotate() + labels survive derived paths)

### Added

#### Core

- **`rotate(angle, origin?)` on PathBlock and ProjectedPath** — rotates the path around `origin` (a `Point`, defaulting to the block origin `(0, 0)` / the projected start point), frame-preserving like `scale()`: the result is not re-based, so pieces spin in place with no pivot compensation. Accepts plain radians or Angle values. Kernel extracted as `rotateAboutPointCommands`; `rotateAtVertexCommands` is now a two-line wrapper over it (byte-identical output, pinned by existing tests), and sub-epsilon residue is snapped so right-angle rotations emit clean numbers. Declared in `pathogen-api.ts`, so completions, hover, and signature help flow to all three surfaces.
- **Segment and endpoint labels survive derived paths** — `as segment(...)` / `as endpoint(...)` names now carry through `reverse()`, `offset()`, `mirror()`, `scale()`, `rotate()`, `rotateAtVertexIndex()`, `subPath()`, the corner-shaping family, boolean operations (labels from both operands coexist), and `cut()` (pieces keep the subject's labels). Reversal moves endpoint labels to the correct vertex, including ring-reversed subpaths inside boolean results; a label on a zero-length closing `z` re-attaches to the close vertex through every operation. Pending `with fillet(...)`-style corner ops are consumed by the block they were written in and never re-apply on a derived path (byte-equality guarded by tests). Excluded by design: `variableOffset`/`compoundVariableOffset` (full resample, no correspondence), labels on `m` commands through draw-command-rebuilding ops, and the cutter's own labels.
- **`cut()` seams are auto-labeled `'cut'`** — every healed knife edge in every piece answers `segmentAll('cut')`, so seam decoration (dashed fold lines, glue tabs) is a query away; a user's own `'cut'` label merges into the same group, matching label-group semantics.

#### Documentation

- `docs/path-blocks.md`: `rotate(angle, origin?)` section with a cut-shard example (pieces spun in place), plus ProjectedPath pivot notes and cut/boolean label bullets.
- `docs/segment-labels.md`: "Labels Survive Derived Paths" section — the operation family, the seam contract, exclusions, and caveats (open-path reversal end vertex, `m`-command labels, corner-op consumption).

## [0.8.0] - 2026-08-22 (Cutting Paths blog post, CLI named-font resolution, series spotlight)

### Added

#### Documentation

- **Blog: "Cutting Paths: Slicing Shapes Apart with cut()"** — Part 5 of the PathBlock Extensions series, closing on a shattered "pathogen.studio" wordmark (every glyph laid out by advance width, cut with its own hash-varied knife, fragments drifting and rotating per piece). Six interactive samples with on-canvas piece-count labels, knife legends, and panel dividers; every numeric claim verified by compilation; four-persona agentic review completed with all must-fix findings applied. Parts 1–4 updated to "of 5" with five-entry TOCs and `series`/`seriesPart` frontmatter.

#### Core

- **CLI resolves `@font` family names against local font files** — named lookup now searches `PATHOGEN_FONT_DIRS`, then a `fonts/` directory found by walking up from the source file, then system font directories, matching files by the Google Fonts naming convention (`@font "Playfair Display" 700;` → `PlayfairDisplay-Bold.ttf`). The same family-name declaration now works in the CLI and the playground, which fixed a class of blog samples whose file-path `@font` declarations broke the playground's "Open in a new workspace" (post12's six samples migrated alongside the new post's).

### Changed

#### Playground

- **Blog index: latest-part series spotlight** — when the newest part of a series is a late addition (published ≥14 days after the part before it), it renders as a full accent-bordered card with a "New · Part N" pill (aging to "Latest" after 45 days) while earlier parts collapse into a compact ordered list. Series published as one sequential run keep the plain all-cards layout. Implemented in both index surfaces (static SSR pages and the SPA blog view).

#### Development

- Code-example guidelines: path blocks with more than one command in published samples are written multiline, one command per line.

## [0.8.0] - 2026-08-22 (PathBlock.cut() — slice paths apart with knife strokes)

### Added

#### Core

- **`PathBlock.cut(cutter)`** — slice a subject path along the strokes of a second PathBlock and get back an array of pieces, each a complete PathBlock healed shut along the cut lines. Subjects may be open, closed, or multi-contour (glyphs, donuts, islands); holes ride along as extra subpaths in whichever piece contains them. Each cutter subpath is one knife stroke: open strokes (lines or curves) slice wherever they fully cross material, closed loops act as cookie cutters (a loop assembled geometrically from separate meeting strokes counts), and strokes crossing each other subdivide together (an X quarters a region). Cutter endpoints on or near the boundary snap onto it (scale-aware tolerance, `max(0.5, bboxDiag × 0.001)`); a stroke that dead-ends inside cuts nothing — no invented geometry. Open subjects sever into open fragments. Pieces keep subject-local placement, so drawing them at one position reassembles the shape and per-piece offsets make exploded views. Curve types are preserved end to end. Works on both PathBlock and ProjectedPath receivers; degenerate drops (untraceable fragment, sub-tolerance sliver, unassignable hole) surface as `[warn]` log entries rather than failing silently. Implementation: a planar-arrangement face walk in `boolean-ops.ts` (`pathCut`) — winding canonicalization puts material on the left of every boundary edge, one-sided subject half-edges + twinned cutter fragments make every traced face a piece, and a union-find node table with scale-aware clustering keeps distinct cuts distinct at tiny coordinate scales. Declared in `pathogen-api.ts`, so completions, hover, signature help, and array-element type inference flow to the playground and VS Code. Not yet supported in `--annotated` debug mode (clear error, matching the `variableOffset` precedent). 30 new tests (`tests/path-cut.test.ts` + annotated) cover the edge-case catalog: T-junctions, vertex crossings, tangency/collinear no-ops, donuts, islands, cookie cutters (inside, straddling, stroke-assembled), 16-cell grid decomposition, radial sectoring on arc subjects, tiny scales, mixed open+closed subjects, and both receivers.

### Fixed

#### Core

- **Winding classification no longer degenerates on chord-symmetric contours** — `subpathSignedArea` used a chord-only shoelace that evaluates to exactly 0 for a circle built from two arcs, so the §2.14 normalization prologue classified a circle-built donut's outer and hole as "same winding" and silently deleted the hole on any subsequent boolean/cut operation. Curves are now sampled for area, fixing hole preservation for all `circle()`/`arc()`-derived inputs.
- **Arc-heavy winding tests are ~15x faster** — `adaptiveCrossing` re-derived the arc's center parameterization at every recursion sample; it now takes a precomputed evaluator and threads endpoints through the recursion. An 80-stroke cut of a circle drops from ~1s to 70ms, and the boolean-ops test suite itself runs ~9x faster (6.1s → 0.7s).

### Changed

#### Documentation

- **New "Cutting Paths" section in the Path Blocks reference** — knife mental model, seven compiling examples with verified outcomes (basic slice, cookie cutter, projected alignment, exploded reassembly, two-contour glyph cut, open-path severing, and a closing per-piece-styling composition), a grouped behavior contract (arguments/results, tolerances, strokes that don't cut, compound cases), and the `--annotated` limitation callout. Passed the four-persona agentic review with all must-fix findings applied. The Boolean Operations lede is now scoped to the four set operations with a cross-link, and its example blocks were repaired — they called a one-argument `circle(30)` that compiled to NaN geometry (`circle` is `(cx, cy, r)`, and calls inside `@{}` need a trailing `;`).

## [0.8.0] - 2026-08-19 (angles survive stdlib calls — hueShift(randomRange(…)) fixed)

### Fixed

#### Core

- **Angle values now survive angle-preserving standard-library calls** (real report: `c.hueShift(randomRange(-0.5pi, 0.5pi))` showed no visible hue variation — the pi-suffixed range was flattened to bare radians at the stdlib call boundary, and the degree-based color methods read the bare result as degrees: a ±1.57° shift instead of ±90°). `abs`, `min`, `max`, `lerp`, `clamp`, `map`, `normalizeAngle`, `randomRange`, and `hashRange` now pass angle-ness through — an Angle in a deciding slot means an Angle result, with the display unit taken from the first Angle among those slots (`map` decides by its output range, `lerp`'s `t` stays a plain ratio). The per-function contract lives in `src/stdlib/angle-preserving.ts` — a single source of truth consumed by both evaluators' dispatch and locked by a metadata-driven coverage-matrix test, so a function added to the map without the behavior (or vice versa) fails CI. Angle-*consuming* functions (`sin`, `cos`, `deg`, rounding) and angle-*computing* functions (`atan2`, `rad`, `mpi`) still return plain numbers as documented. Visible behavior change: interpolating such a result now prints its unit — `${lerp(0deg, 90deg, 0.5)}` is `45deg`, no longer `0.7853981633974483`.
- **Editor type inference follows the same contract** — `let b = clamp(0deg, 0deg, 1pi)` now hovers as an Angle and offers `.deg`/`.rad`/`.pi`/`.turns` member completions in the playground and VS Code (previously untyped); the inference consults the same `ANGLE_PRESERVING_ARGS` map the runtime uses.

### Changed

#### Documentation

- New **Angle-Preserving Functions** section in the stdlib reference: the same-space rule, the deciding-slot table, a deterministic `hashRange` hue-jitter example, and an explicit warning that mixing bare numbers with Angles in deciding slots reads the bare number as radians (`min(90deg, 1)` is `57.2957795131deg`, not `1deg`). `normalizeAngle` gains its first published definition (Angle Conversion table). The syntax and color guides' "an angle is an angle wherever it flows" narratives and behavior-change callouts extended to cover the stdlib boundary.

## [0.8.0] - 2026-08-19 (verified export rasterization — no more black/blank exports)

### Fixed

#### Playground

- **PDF and PNG exports of very complex artwork no longer silently ship black or blank images** (real report: a 24×24 in filter-forced raster PDF whose artwork page was solid black, and a blank 4× PNG of the same piece). At print resolution (~52–77 MP) with thousands of `drop-shadow`-filtered layers, the browser loses the canvas context or silently no-ops the `drawImage`; the export then encoded the untouched buffer without ever looking at it (transparent → solid-black JPEG / blank PNG). Every raster attempt is now verified (context-loss check + pixel classification; pure decision logic in `playground/utils/raster-verify.ts`), and on failure the export recovers in stages: a tiled full-resolution render (2048px tiles composited into a CPU-backed destination — the single giant GPU surface allocation was the observed failure on real hardware), then a ×1/√2 size ladder down to a 2048px floor with a notice reporting the resolution actually achieved, and finally a clear error — never a blank file. Targets above 32 MP skip the doomed full-size single draw entirely (field data: single draws silently no-op somewhere between 19 MP and 39 MP even on an M2 Max).
- **Export rasterization now shows live progress** — the modal status line narrates each stage ("Rendering the artwork at 8,800 × 8,800 px in tiles — 12/25…", "Retrying at a reduced …") with paint-flushing yields (`requestAnimationFrame` → `setTimeout`; a bare `setTimeout(0)` resumes before the next frame, so messages were written but never rendered). Verification of large GPU canvases uses a single downscale-probe readback instead of banded `getImageData` scans, which forced repeated GPU pipeline syncs and locked the UI for about a minute in the field.
- **Honest resource-limit notices** — "Your browser limits how much it can rasterize at once…" replaces the misleading "free up GPU memory (close other tabs)" framing: the binding constraint is the browser's per-context budget, which doesn't scale with the machine.

### Added

#### Development

- **PDF/raster inspection dev tooling** — `npm run inspect:pdf` (`scripts/inspect-pdf.ts` + shared `scripts/lib/pdf-inspect.ts`; devDependencies `pdf-lib`, `jpeg-js`, `pngjs`): page/MediaBox summary, embedded-image listing and extraction, pixel statistics (a solid-black page prints `UNIFORM (failure signature!)`), and decoded content streams. Shared with the export E2E harness so raster pixel-truth is a permanent regression check — the original bug passed every structural assertion because nothing ever decoded the embedded image.
- `tests/raster-verify.test.ts` (25 tests) covering the pure verification/size-ladder/tile-grid logic; the export harness (`project-docs/unified-export/verify-export.ts`) grew sections 10b–10g: embedded-image pixel truth on raster and cover-sheet PDFs, prototype-patch failure injection (headless SwiftShader cannot lose a real GPU context) proving the tiled path keeps full 300 DPI, the size ladder lands in range with the reduced-DPI notice, total failure raises a red error with no file written, and the PNG path reduces with its notice — 62/62 checks.

### Changed

#### Documentation

- `docs/exporting.md` known limitations now covers complexity-limited rasterization: automatic tiled and stepped-down retries with live progress in the export dialog, the achieved-resolution notice, and a hard error instead of a blank image when even the minimum fails.

## [0.8.0] - 2026-08-11 (voice-and-audience writing standard, blog series grouping)

### Added

#### Documentation

- **`website/guidelines/voice-and-audience.md` — the canonical audience/voice standard for user-facing writing** (docs, blog, website copy; **new writing only** — existing pages are not retroactively rewritten). Generalizes the stdlib-primers positioning: written for people who build things with code — working developers, designers who code, creative coders — with no formal CS background or deep mathematical expertise assumed. Four voice principles (physical-object mental models, jargon translated on first use, examples laddered simple → complex, gotchas stated early), a short-form/UI-copy section pinning canonical audience phrasings so surfaces don't drift, the Prerequisites-callout convention, an adjacency caveat for tonal seams next to older content, and a review checklist. Wired into `docs/CLAUDE.md`, `website/CLAUDE.md`, and `website/blog/CLAUDE.md` (whose shared-guideline link lists were also de-drifted), the agentic-review personas (PM audience-fit + ID voice-alignment focus areas, a new **change scope** prerequisite so voice review can target new/changed text only, and a prose-only carve-out for the PNG-preview requirement), the content-reviewer agent, and the `new-blog-post.ts` scaffold (Prerequisites stub in an HTML comment + a `build-blog.ts` warning on leftover scaffold text).
- **Blog index series grouping** — posts carrying `series`/`seriesPart` frontmatter (plus `seriesDescription` on part 1) render as one labeled series section on the blog index: eyebrow with part count, `aria-labelledby` section header, parts ascending as `h3` cards under the series `h2`. Implemented in parallel on the static index (`build-blog.ts`) and the SPA view (`blog-view.ts`); grouping is by series key across the whole date-sorted index, so a post dated between two parts can't split the section. The seven stdlib primers are the first series.

### Changed

#### Documentation

- **Website copy now names the audience** per the new standard: homepage lede/meta/JSON-LD gained "made for anyone who builds things with code"; blog index subtitle is now "Tutorials, deep-dives, and updates about pathogen-lang — written in plain language for people who build things with code"; docs meta descriptions gained plain-language framing; /explore and /featured subtitles and both of their `<meta name="description">` tags were rewritten; and the default title fallback no longer leaks the internal repo name ("SVG Path Extended") into title tags.

### Development

- `project-docs/writing-voice/` — implementation plan, the 4-persona agentic-review synthesis with per-finding dispositions (all 7 must-fix findings applied in-session), and the deferred-opportunities list. Most urgent deferral: the homepage hero code sample now sits directly under a lede promising approachability while opening with raw OKLCH triples and radians.

## [0.8.0] - 2026-08-07 (workspace switches refresh the old workspace's thumbnail)

### Fixed

#### Playground

- **In-app workspace→workspace switches now refresh the outgoing workspace's thumbnail** — previously only leaving the workspace view (to the landing page etc.) regenerated a changed workspace's card thumbnail; switching directly to another workspace left it stale. The switch branch now captures the old workspace id before it's overwritten and runs the same generate-if-dirty path, plus dispatches `thumbnail-updated` so landing-view cards refresh, and explicitly stops the old workspace's auto-generation timer (it previously leaked when the incoming workspace wasn't owned).
- **Hero renders are captured synchronously (blank-hero clobber fix)** — the hero image (uncropped render for the workspace detail page) was re-cloned from the **live** preview element *after* the thumbnail upload await. The preview pane is a singleton whose SVG node is emptied in place when the next workspace initializes, so on a switch the old workspace's hero would have been rasterized from empty/next-workspace content and silently overwritten. Both raster sources (square-crop thumbnail + full-aspect hero) are now serialized in one synchronous pass (`buildRenderSnapshots`, exported for tests) before any await; the hero rasterizes from the captured string via the existing `uploadHeroFromSvgString` (the now-redundant `uploadHeroRender` is removed).
- **Thumbnail tracking is stamped per-generation and switch-guarded** — completion previously wrote the *current* content hash into the "already thumbnailed" tracking slot. Because tracking is module-global, a generation for workspace A completing after workspace B loaded would stamp **B's** hash, falsely marking B clean so its thumbnail never regenerated; edits typed *during* a generation were likewise marked clean. The hash is now captured at generation start and only stamped if no workspace switch happened mid-flight.
- **Thumbnails are only generated for workspaces you own** — the navigate-away path ran generate-if-dirty unconditionally, so editing a `?state=` scratch doc or someone else's workspace produced a doomed upload (403/404) and a spurious "Thumbnail not updated" error toast (reproduced: leaving a share-link visit PUT a thumbnail to the literal id `scratch`). All four call sites (leave, switch, idle auto-generate, beforeunload) now share one ownership-guarded helper.

#### Development

- `scripts/debug-workspace-switch-undo.ts` gained scenario 6 (switch triggers auto + hero uploads for the old workspace, `thumbnail-updated` fires, and the next workspace's own thumbnail still generates — the cross-stamp backstop) and a global invariant that thumbnail uploads only ever target owned workspaces. Now 6 scenarios / 23 checks.
- `tests/playground-thumbnail-capture.test.ts` — 6 jsdom tests pinning the synchronous-capture contract (snapshots survive the source element being cleared in place) and the crop/hero geometry (centered square crop, supersample floor, explicit crop regions, 1440px aspect-fit hero, grid-chrome stripping).

## [0.8.0] - 2026-08-07 (returning to a workspace re-arms autosave)

### Fixed

#### Playground

- **Leaving the workspace view and returning to the same workspace no longer disarms autosave for the rest of the session** — leaving flushes and stops autosave (correct), but returning to the *same* workspace skipped `initialize()` via the `_initialized && same-id` guard, so `autosave.init()` never re-fired: every edit made after returning was silently never saved (reproduced: zero save requests for the remainder of the session). The leave branch now marks the view uninitialized — but only when the visit actually armed autosave (owned workspaces), so `?state=` scratch visits and non-owned workspaces keep the non-destructive skip path and in-memory edits survive an away-and-back (review-caught: an unconditional re-init would have re-decoded the share link's original code over the user's tweaks). A return then re-runs the full `initialize()` path — re-arming autosave (at a fresh server rev), the multi-tab coordinator, and thumbnail auto-generation. `initialize()` also gained a generation stamp so a leave/return oscillation faster than the flush round-trip can't overlap two same-id initializations (review-caught), and a bail caused by leaving mid-load marks the view uninitialized so the next return recovers instead of resuming half-loaded. Side benefit: returning re-fetches the workspace, so edits saved from another tab meanwhile are picked up instead of resuming a stale in-memory document (which previously guaranteed a 409 conflict on the next save). Note: per-visit undo semantics apply — returning starts a fresh visit with fresh undo history, consistent with the workspace-switch isolation fix below.

#### Development

- `scripts/debug-workspace-switch-undo.ts` gained scenario 5 (away-and-back re-arms autosave — pre-fix: the after-return edit produced zero save requests and was lost; exactly-once save assertion; `?state=` scratch edits survive leave-and-return). Now 5 scenarios / 19 checks.

## [0.8.0] - 2026-08-07 (workspace switches: undo isolation + autosave flush)

### Fixed

#### Playground

- **Undo can no longer resurrect the previous workspace's code (data loss)** — the code editor is a per-tab singleton, and switching workspaces used to load the new document via an ordinary (undoable) full-document transaction. In workspace B, one Cmd+Z past your own edits restored workspace A's entire text, which autosave then persisted into B — destroying it. Workspace loads now install a **fresh `EditorState`** (`_resetDocument` in `code-editor-pane.ts`): undo history starts empty on every switch, and since `setState` fires no update listener, programmatic loads no longer emit spurious `code-change`/`isModified`/autosave signals (callers set `store('code')` explicitly — all existing call sites already did). The error-highlight extension set and theme compartment are cached across resets so diagnostics and theme toggling keep working; behavior delta: loading a workspace no longer marks it modified, and auto-thumbnails now require an actual edit.
- **Stale autosave can no longer write foreign code into the previous workspace** — an in-app workspace→workspace switch never flushed/stopped autosave, leaving a live debounce (and page-teardown keepalive) save bound to workspace A while the next route's code streamed in. On the `?state=` share-link, non-owned-workspace, and 404/defaultCode paths — which never re-init autosave — that stale save wrote the *new* page's code into A (reproduced: a share-link visit persisted the shared code into the previously open workspace on tab close). `handleRouteChange` now flushes A's pending edits at switch time (they were previously **dropped** if you switched within the 5s debounce window) and `initialize()` awaits the flush then stops autosave unconditionally before any new-workspace state exists.

#### Development

- `scripts/debug-workspace-switch-undo.ts` — puppeteer repro + verification (4 scenarios, 15 checks: undo bleed incl. server-side destruction via the teardown keepalive save, flush-on-switch, share-link and 404 stale-save vectors; `--slow` waits out the 30s autosave interval). Pre-fix it fails 10/15, reproducing the reported data loss exactly.
- Tests: 6 new service-level tests (`tests/playground-workspace-switch-autosave.test.ts`) pinning the flush/stop/init ordering contract that workspace-view relies on. Full suite: 4665 passing.

## [0.8.0] - 2026-08-06 (arrays are read-only while being iterated)

### Changed

#### Core

- **Arrays are now locked against mutation during iteration** — calling `.push()`/`.pop()`/`.shift()`/`.unshift()` on an array, or assigning to an element (`arr[i] = x`), from inside a `.map`/`.filter`/`.reduce`/`.sort` block or a `for (item in arr)` body throws `Cannot call push() on an array while it is being iterated — callbacks and for-each bodies receive the array read-only. Iterate a copy with .slice(0) if you need to mutate.` Previously the iteration loops re-read the live length, so a callback pushing to its own array visited (and could keep) the appended elements — flagged in the `.filter` review as a plausible-bug generator. **Behavior change**: this is stricter than JavaScript (which permits mid-iteration mutation and snapshots the length in `map`/`filter`), and it intentionally breaks the for-each worklist pattern (`for (job in queue) { queue.push(...) }`) — iterate a copy (`queue.slice(0)`) instead. Reading the array (including nested read-only iteration of the same array) and mutating *other* arrays inside callbacks are unaffected; `.sort` locks its receiver while comparators run even though it sorts a copy. Implemented as a shared counter-based lock (`src/evaluator/iteration-lock.ts`) with an `iterationLock` field on both evaluators' `ArrayValue` types, acquired in `try/finally` at all 14 iteration sites (4 callback methods + 3 for-each walkers, per evaluator) and checked at all 11 mutation sites (4 mutator methods per evaluator + 3 indexed-assignment handlers). Documented authoritatively in `docs/syntax.md` → Reference Semantics, with pointers from the `arrayRef` param lists, the mutate-vs-copy note, the sort comparator restriction, and For-Each Iteration.

#### Development

- `scripts/debug-array-first-last-filter.ts` gained a third scenario asserting the iteration-lock error surfaces in the playground error panel.
- Tests: 23 new (evaluator lock matrix incl. arrayRef-vs-closure routes, sort comparator, reduce accumulator === receiver, lock release after completion, slice-copy escape hatch, object-for-each unaffected; annotated parity subset; exact-message assertions in errors suite). Full suite: 4657 passing. Zero pre-existing tests needed changes — no shipped program in the repo relied on mutation during iteration.

## [0.8.0] - 2026-08-06 (arrays: .first / .last / .filter)

### Added

#### Core

- **`.first` and `.last` array properties** — return the first/last element, or `null` when the array is empty (same contract as `.pop()`/`.shift()`), without mutating the array. The safe alternative to `list[0]` / `list[list.length - 1]`, which throw on empty arrays. Implemented as inline branches beside `.length` in both evaluators (deliberately *not* a `struct-properties.ts` descriptor, which would have silently enabled `let { first, last } = arr;` destructuring); completions/hover flow from `pathogen-api.ts`.
- **`.filter {|item, index, arrayRef| ... }` array method** — returns a new array containing the elements whose callback returns a truthy value (`null`/`0`/`false` falsy; non-zero numbers, `true`, non-empty strings truthy — same rules as `if`). No `return` in the block yields `null`, so the element is dropped. Supports the `<<` worker form (`arr.filter() << pred`) via `CALLBACK_METHODS` — now nine callback builtins. Modeled on `.map` in both evaluators: per-index error wrapping (`Error in .filter() callback at index N`), discard-sink callback bodies, original array untouched. Type inference and inlay hints treat `filter` like `map` (element/index block params, array-preserving returns).
- Known limitation (inherited from `.map`, flagged in review): a callback that pushes to the array being iterated visits the appended elements — iteration re-reads the live length. A follow-up change locks arrays against mutation during iteration.

#### Documentation

- `docs/syntax.md`: new `.first`/`.last` sections (with the `null`-element-vs-empty ambiguity note) and a `.filter` section styled after `.map` (three-example scaffold: item → index → arrayRef neighbor-reads), all examples verified against the evaluator. Multi-persona review fixes: the `<<` rule's "eight callback builtins" enumeration corrected to nine (two locations), the `## Null` intro now names `.first`/`.last` among null-on-empty sources, filter's truthiness rules stated inline with links to Null + Booleans, and the mutate-vs-copy note includes `.filter()`.

#### Development

- `scripts/debug-array-first-last-filter.ts` — puppeteer verification that `.filter`/`.first`/`.last` render correctly in the playground surface and the missing-block error reaches the error panel.
- Tests: ~40 new across evaluator (filter semantics, truthiness, copy behavior), annotated parity (incl. `<<` worker form — added from review), errors (exact messages), lambdas (`filter() << f` ≡ trailing block), and completions (phantom-method guard updated). Full suite: 4634 passing.

## [0.8.0] - 2026-08-06 (glyph character classes: isSpace / isTab / isNewline / isMark / codePoint)

### Added

#### Core

- **Granular character classes on `fromGlyph()` glyphs** — five new read-time members alongside `char`/`isWhitespace`: `isSpace` (all horizontal spaces: regular, no-break, ideographic `U+3000`, en/em/thin), `isTab`, `isNewline` (`\n`, `\r`, VT, FF, `U+2028`/`U+2029`), `isMark` (combining marks — harakat, niqqud, Thai vowel signs, combining accents), and `codePoint` (numeric escape hatch). `isSpace`/`isTab`/`isNewline` partition `isWhitespace` exactly — every whitespace character is exactly one of the three — so layout loops can branch space-vs-newline safely. NEL `U+0085` is deliberately excluded from `isNewline`: JS `\s` (the shipped `isWhitespace` test) does not match it, and the partition invariant wins over Unicode completeness. Astral-safe (`for...of` iteration + `codePointAt`). Implemented via a shared classifier (`src/evaluator/char-class.ts`) used by both evaluators — identical fromGlyph-only error guidance in each; completions/hover flow from `pathogen-api.ts`. Documented in `docs/path-blocks.md` ("Glyph provenance and character classes") with a hard-line-break layout example, an `isMark`-aware letter-spacing example (decomposed `é`), a tabs-are-not-tab-stops caveat, and a "Scripts and Unicode notes" section (newlines are script-universal, NEL exclusion noted; CJK spacing covered by `isSpace`; zero-width space `U+200B` is *not* whitespace — detect via `codePoint`; marks overlay rather than advance; no Arabic contextual shaping in the per-character model). Both doc examples are backed by compile tests. Multi-persona docs review applied (hex literals removed — Pathogen numbers are decimal; `isSpace` defined as the whitespace remainder incl. `U+FEFF`).

#### Development

- `scripts/debug-glyph-char-classes.ts` — puppeteer verification that the classification members and the docs' line-wrap pattern work end-to-end in the playground surface.
- Tests: unit coverage matrix over the classifier (27 characters spanning space/tab/newline/mark/none classes, asserting the partition invariant per character), end-to-end compile tests (including NBSP, ideographic space, combining accent, astral emoji `codePoint`), and non-glyph error paths in both evaluators.

## [0.8.0] - 2026-08-06 (workspace breadcrumb: export SVG size)

### Added

#### Playground

- **Export-SVG size in the workspace breadcrumb** — the breadcrumb now shows the generated SVG's human-readable size in parentheses after the workspace title (as a sibling of the ellipsis-truncated title span, so it survives long names; hidden ≤600px). The number is the **default-settings Export → SVG download size** (watermark, grid off, precision off) and is byte-identical to the file the export modal produces — verified end-to-end by comparing against the modal's real `_downloadSvg()` blob (`scripts/debug-export-size-breadcrumb.ts`). Computed via `requestIdleCallback` after successful compiles only (coalesced, `perfSpan('export-size')`-instrumented, never in the compile/render path); recomputes on background and layer/defs-visibility changes; keeps the last-good value on compile errors (matching stale-preview behavior) and resets on workspace switch, with an armed-flag guard against stale idle/font-fetch continuations writing a size from a half-cleared preview (caught in review).
- New store key `exportSvgBytes` (number | null) and `playground/utils/format-bytes.ts` (1000-based B/KB/MB, matches Finder).

#### Development

- **Export chrome extracted into shared utils** — the modal's watermark/brand-text (`playground/utils/export-chrome.ts`) and chrome-font fetch/cache/inject logic (`playground/utils/export-fonts.ts`, replacing `ExportModal._fontCache`) are now single-source modules delegated to by both the export modal and the size estimate, so the two paths cannot drift. `playground/utils/svg-export-size.ts` mirrors the download pipeline exactly.
- `scripts/debug-export-size-breadcrumb.ts` — puppeteer verification of span rendering, format, byte-identity with the export blob, and absence outside workspace view.
- Tests: `tests/format-bytes.test.ts` and `tests/svg-export-size.test.ts` (12 tests, exact byte-delta assertions incl. UTF-8 multi-byte and font-rule injection). Full suite: 4561 passing.
- Known limitations (pre-existing, flagged): SVG export embeds only the watermark/legend chrome fonts, never artwork fonts (`result.fontBinaries` lives in the iframe head, outside the cloned SVG) — the size correctly reflects this; and the breadcrumb story cannot demonstrate the span because storybook must not mutate `currentView`.

## [0.8.0] - 2026-08-05 (loop control: continue / break)

### Added

#### Core

- **`continue;` and `break;` loop-control statements** — C-family semantics: `continue` skips to the next iteration of the innermost enclosing `for` loop, `break` exits it. Valid in range loops, for-each loops (arrays and objects), loops inside `text` blocks, and `if`/`else` branches nested in a loop body. Everything else is a boundary — `fn` bodies, lambdas, callback blocks, `apply { }`, path blocks, text-block top levels — enforced at parse time with `'break' is only valid inside a for loop`. Implemented as no-throw flow codes in the main evaluator (per the Grid callback throw-deopt lesson — zero allocation and no try/catch on the hot path) and a flag in the annotated evaluator, with full parity. Editor surfaces flow through: completions, hover, syntax highlighting (playground + VS Code TextMate), formatter, and missing-`;` diagnostics. Documented in `docs/syntax.md` → "Loop Control: continue and break".
- **Compatibility note**: `break` and `continue` are now reserved words and can no longer be used as variable names.
- Review hardening: loop control also works in loops inside `&{ }` text-block *expressions* (a separate evaluator walker from the `text(x,y){}` statement form — caught in review with an empirical repro), and every callback/defs-producer body site carries the defensive boundary guard.
- Known pre-existing follow-up (not from this change): `buildTextIfStatement` drops the body of a text-for-loop nested inside a text-block `if` (`ast-builder.ts` uses the generic loop builder there), so statements in that position are silently discarded — needs its own fix.

## [0.8.0] - 2026-08-05 (glyph provenance: char / isWhitespace / isEmpty)

### Added

#### Core

- **`PathBlock.isEmpty`** — `true` when a block has no path commands; the documented way to detect space glyphs from `fromGlyph` (and other empty blocks like `subPath(t, t)`), replacing the undocumented `subPathCount == 0` idiom.
- **`glyph.char` and `glyph.isWhitespace`** on `PathBlock.fromGlyph()` results — each glyph now records its source character (1-char string expando, like `advanceWidth`) and whether it is whitespace. Reading them on a non-glyph PathBlock errors with a pointer to `fromGlyph`/`isEmpty`. Implemented in both evaluators; completions/hover flow via `pathogen-api.ts`; documented in `docs/path-blocks.md` → "char, isWhitespace, isEmpty".

## [0.8.0] - 2026-08-05 (CJK Google Fonts subset loading)

### Fixed

#### Core

- **Non-Latin text in `PathBlock.fromGlyph()` / `TextBlock.toPathBlock()` no longer renders as placeholder boxes** — the playground fetched only the latin `@font-face` block of a Google Fonts css2 response, so CJK families (Google splits e.g. Korean fonts into ~90 `unicode-range` slices) silently mapped every non-Latin character to `.notdef`. The registry now supports multiple subset buffers per family+weight (`FontData.unicodeRanges`, `getFontVariants`), and a new coverage-aware `lookupGlyph` in `font-provider.ts` — shared by both evaluators and all three glyph call sites — selects the variant whose unicode-range and cmap actually cover each character.
- **Missing glyphs now warn instead of failing silently** — characters no registered variant can render still draw the font's placeholder box but emit a `[warn]` log naming the font, weight, and characters, and are reported structurally via `CompileResult.missingGlyphs`.

#### Playground

- **On-demand unicode-range subset fetching** — `font-loader.ts` parses all css2 `@font-face` blocks into a per-family subset index (`parseGoogleFontsCss`, `parseUnicodeRange`); when a compile reports missing glyphs, `compiler-worker.ts` fetches only the slices covering those codepoints and recompiles once (max 2 passes, progress-gated). Fetched slices are cached and included up front on later compiles, so steady-state stays at one compile per keystroke. Preview-iframe `@font-face` data URIs now carry `unicode-range` so `<text>` rendering composes the slices correctly.
- Known follow-ups: (1) PDF-export text outlining (`svg-text-outliner.ts`) still resolves only the primary subset per family; per-character variant selection there is deferred. (2) Once fetched, all of a family's subset slices ride every keystroke recompile's postMessage clone — fine for a handful of slices, but a CJK-heavy document touching many Hangul-block slices deserves a perf check and possibly a worker-side buffer cache. (3) `font-metrics.ts` bounding-box estimation still uses weight-only `getFont`, so CJK `.boundingBox()` estimates use the primary subset's metrics.

#### Documentation

- `docs/path-blocks.md`: `@font` now documents automatic script-subset loading; new "Non-Latin text and missing glyphs" section documents the placeholder-box + `[warn]` behavior.

## [0.8.0] - 2026-08-04 (Color.flatten)

### Added

#### Core

- **`Color.flatten(background?)`** — merges a translucent color down onto a solid background, image-editor style, returning the opaque color the user actually sees on screen. Compositing is Porter-Duff source-over on gamma-encoded sRGB channels (the same math browsers use to paint a translucent CSS color over a page), with the background defaulting to white. A translucent background is allowed and keeps the correctly composited alpha (`αs + αbg·(1−αs)`); flattening onto any opaque background always yields alpha 1. Theme-dynamic colors (`CSSVar(...)`-backed or `Color.lightDark(...)`) are rejected with a targeted error — CSS has no alpha-compositing expression, so the result could not follow the theme. Implemented in both evaluators with parity tests; completions, hover, and inlay hints flow via `pathogen-api.ts`; documented in `docs/color.md` → Flattening.

## [0.8.0] - 2026-08-04 (stdlib primers)

### Added

#### Documentation

- **"Stdlib Primers" blog series (posts 33–39)** — the seven internal primers published to pathogen.studio as a seven-part series (`primer-hash01` … `primer-noise2`, dated 2026-08-04 → 08-10), one post per deterministic stdlib function, each with five interactive mini-workspace examples (35 samples in `samples/post33..39/`, all validated at 0 warnings). Series TOC + part subtitles per the multi-part conventions; the internal `project-docs/stdlib-primers/` pages remain as the paper trail, cross-linked from the BBWP pinned section.
- **Blog date rendering fixed across surfaces** — `YYYY-MM-DD` frontmatter dates parse as UTC midnight but were formatted in the local/runtime timezone, so the static build (PDT) showed one day earlier than the CF worker (UTC). All five blog-date formatters now pass `timeZone: 'UTC'`; "The Reliable Line" renders August 3 everywhere.

#### Development

- **Internal stdlib primers** (`project-docs/stdlib-primers/`, linked from the pinned section atop `website/bbwp/index.html`) — seven standalone blog-post-style pages, one per deterministic stdlib function (`hash01`, `hash11`, `hashRange`, `smoothstep`, `bump`, `noise`, `noise2`), each with a plain-language mental model and five worked examples climbing from a bare function plot to a finished composition. 35 compiled-in-process `.pathogen` examples; regenerable via `build-primers.ts` (`--only`, `--check`); local-only (serve:bbwp), never deployed. Multi-persona reviewed.

## [0.8.0] - 2026-08-03 (`<<` worker application)

### Changed

#### Core

- **Lambda application to callback builtins moved from argument position to the `<<` operator** — `arr.map(f)` / `spine.compoundVariableOffset(mk)` are replaced by `arr.map() << f` / `spine.compoundVariableOffset() << mk` across all eight callback positions (array `.map`/`.reduce`/`.sort`, `Grid.fill`/`.forEach`/`.map`, `variableOffset`/`compoundVariableOffset`). Rationale: parentheses parameterize the builtin (`reduce(init) << f`), `<<` supplies the worker — the same application shape as `PathLayer('name') << styleBlock` and object merge, and it keeps the parens free for future parameters on block-taking builtins. The argument form is removed (it never reached production use) and errors with a pointer to `<<`. Trailing literal blocks are unchanged; lambdas remain first-class values and user functions still take them as ordinary arguments. Evaluation order: receiver → parenthesized args → worker → iteration. Error text at every site now advertises the `<<` form, and a callable landing on the merge path gets a targeted hint. Annotated-evaluator parity rides along: the previously missing `ObjectValue << ObjectValue` merge case now works under `--annotated`, and its `<<` error text matches the main evaluator. Editor intelligence follows (test-pinned): worker-lambda params (`<< {|go, pb| ...}`) bind to their owning call and get the same member completions and typed hover as trailing-block params, and `let a = arr.map() << f;` infers the completed call's type for chain completions.

## [0.8.0] - 2026-08-02 (deterministic hash & shaping stdlib)

### Added

#### Core

- **`hash01(n, seed?)` — deterministic random, bit-identical everywhere** — hashes an integer index to `[0, 1)` using only exactly-specified operations (lowbias32 integer mixing, `Math.imul`, IEEE arithmetic — no trigonometry), so it returns the identical value for identical arguments on every engine and surface — CLI, playground, and VS Code preview agree on every recompile, and the hash constants are a fixed contract. The optional `seed` selects an independent stream (`hash01(i, layerIndex)` replaces ad-hoc salts like `hash01(i * 7 + layer * 1013)`). Inputs truncate to 32-bit integers (`hash01(0.9) === hash01(0)`, non-finite inputs truncate to 0 — documented; continuous-input `noise()` is the companion). Supersedes the sin-fract folklore hash from blog post 31, whose `Math.sin` core is not bit-specified across JS engines. User-defined `fn hash01` still shadows the builtin (test-pinned), so existing programs are untouched.
- **`smoothstep(edge0, edge1, x)`** — the GLSL Hermite ease (`t*t*(3-2*t)` over the clamped normalized range): rises 0 → 1 with zero slope at both edges, saturates outside them, reverses when the edges are swapped (defined and tested, unlike GLSL), and collapses to a hard step when the edges are equal (NaN only at `x === edge0`). The callable analog of `Easing.Smoothstep`.
- **`noise(x, seed?)` and `noise2(x, y, seed?)` — deterministic value noise** — the continuous companions to `hash01`: `hash01` at every integer lattice point (`noise(k) === hash01(k)` exactly), smoothstep-faded between them, so the result is smooth with zero slope at each lattice point and stays in `[0, 1)`. `noise2` bilinearly blends the four surrounding corners. Scale the input for frequency (`noise(t * 8)`), pass a seed for independent streams. Same bit-exact cross-engine guarantee as `hash01` (floor + IEEE blend arithmetic only). Test-pinned: exact blended values, lattice identity, continuity across a lattice point, negative inputs, corner collapse.
- **`hash11(n, seed?)` and `hashRange(n, min, max, seed?)`** — range conveniences over the same hash: `hash11` remaps to `[-1, 1)` for signed jitter (`1 + hash11(i, layer) * 0.2`), `hashRange` scales into `[min, max)` as the deterministic drop-in for `randomRange`.
- **`bump(t, center, spread)`** — the raised-cosine width-envelope kernel from blog post 31's `bulge`, now built in: exactly 1 at `center`, eased to exactly 0 (zero slope) at `center ± spread` and beyond. Test-pinned as a term-for-term drop-in for the hand-rolled `0.5 * (1 + cos(mpi(clamp(abs(t-center)/spread, 0, 1))))`. Uses cosine, so deterministic per engine rather than bit-pinned cross-engine — docs scope the guarantee accordingly.
- **`easeIn(t)` / `easeOut(t)` / `easeInOut(t)`** — callable forms of the `Easing` enum members, using the enum runtime's exact quadratic formulas (`t²`, `1−(1−t)²`, piecewise) so a width profile eased with `easeInOut(t)` matches a gradient eased with `Easing.EaseInOut`; inputs clamp to `[0, 1]`. `Easing.Smoothstep` ↔ `smoothstep(0, 1, t)` and `Easing.Linear` ↔ identity complete the mapping (documented in a docs table, with the CSS cubic-bézier distinction called out).

#### Documentation

- `docs/stdlib.md`: new **Hash & Noise** section (determinism contract, seed streams, integer-truncation note, Cycler cross-reference), `smoothstep` in Interpolation & Clamping, and the Random section now points to `hash01` for reproducible output.
- New blog post **"The Reliable Line: Hash, Noise, and Envelopes Join the Stdlib"** (`website/blog/the-reliable-line.md`, five samples in `samples/post32/`) — why the built-in hash is deliberately not the sin-fract folklore hash (bit-exactness argument), the glow from "The Shape of a Stroke" rebuilt on `bump`/`hash11` with zero helper fns, the envelope vocabulary as one-liners (including the two-smoothstep plateau idiom), `noise()` frequency sweeps, and the `noise2()` coherent-field finale. Validated (0 warnings) + multi-persona agentic review applied.
- **Variable-Width Strokes series formalized**: "The Swelling Line" (part 1), "The Shape of a Stroke" (part 2), and "The Reliable Line" (part 3) now carry part subtitles and a shared series TOC with forward/back links.

## [0.8.0] - 2026-08-02 (lambda expressions)

### Added

#### Core

- **Lambda expressions — function literals with lexical capture (closures)** — the trailing-block syntax is now a first-class expression: `let f = {|a, b| return a + b; };` then `f(1, 2)`. `{|| ... }` is the zero-parameter form (previously the two pipes lexed as logical-or). Lambdas capture the scope where they are *written* — by reference, so later reassignments are visible, and for-loops (which create a per-iteration scope) give each loop-born lambda its own iteration's bindings. Named `fn`s deliberately keep their historical dynamic scoping (free names resolve in the caller's scope); both behaviors are now pinned by tests (`tests/evaluator.test.ts` "scoping" describe) and documented for the first time. Grammar: `TrailingBlock` joined `primaryExpression` (zero LALR conflicts; parser regenerated — the generator now emits the `keyof` annotation itself, no hand patch needed). Runtime: `UserFunction` gained optional `closure`/`isLambda`; the call path is `createScope(fn.closure ?? scope)`, so named fns are untouched. Body semantics match named fns (`return` a value, or path-command fall-through → PathSegment), and the stdlib-vs-user Angle-unwrap asymmetry is preserved. Full parity in the annotated evaluator, including the PathCommand-arg second dispatch; `log()`/template display renders `Lambda(a, b)` / `Function(x)` instead of `[object Object]`.
- **Builtins accept workers via `<<`** — wherever an iteration builtin takes a trailing block, a lambda (or named fn) now applies with the `<<` operator, mirroring `PathLayer('x') << styleBlock`: array `.map() << f`/`.reduce(init) << f`/`.sort() << cmp`, `Grid.fill() << f`/`.forEach() << f`/`.map() << f`, `spine.variableOffset() << f`/`.compoundVariableOffset() << f`. Parentheses keep the builtin's real parameters (`reduce(init)`); `<<` supplies the worker. Structural rule: a callback builtin written without a trailing block takes its worker from `<<`; anywhere else `<<` remains merge/concat (`vo() {|go,pb| ...} << edge` still concatenates). One shared `resolveCallbackBlock` helper per evaluator; lambda invocation rides the existing top-level-return fast path, and block-vs-worker output parity is test-pinned per builtin family (`tests/lambdas.test.ts`, incl. a position coverage matrix). Deliberate v1 limits, documented in `docs/syntax.md`: callee expressions (`fns[0](5)`, `obj.f(1)`, IIFE) are not yet callable — bind to a `let` first (pre-existing gap shared with named fns); lambda *literals* cannot sit inside path-argument calls (path args stop at `|`) — `<< {|x| ...}` is unaffected; constructor binding blocks (gradients/Marker/Pattern/filters/Grid ctor) still require literal blocks (`<<` there is a possible future extension).

#### Development

- Language services: lambda params bind as block parameters in scope analysis (rename/references/semantic tokens flow); `describeError` gained TrailingBlock-aware messages (malformed params, unclosed block, zero-param hint); formatter emits lambdas idempotently and never collapses `{||` to an object literal; `lambda` snippet + hover entry (static completion data and the VS Code snippet file); hover binding-form matrix rows for lambda literals and lambda params (documented-uninferable). TextMate grammar needed zero changes (its `{\|` rule is position-independent). Playground smoke-verified end-to-end via `scripts/smoke-lambda-playground.mts`.

### Documentation

- `docs/syntax.md` § Functions gained **Scoping: functions vs lambdas** (documents the long-standing dynamic scoping of named `fn`s, previously unwritten) and **§ Lambdas** (syntax, closures, loop capture, mutation visibility, builtin callback interop, limitations), plus a first-class-functions example under Defining Functions; existing Function examples gained their mandatory semicolons.
- Fixed `docs/variable-offset.md`: same-sign compound offsets produce a **detached band** floating beside the spine (previously mis-described as a "self-intersecting ribbon" — contradicted by actual renders).
- New blog post **"The Shape of a Stroke: Envelopes, Bulges, and Lambdas"** (`website/blog/lambdas-come-to-pathogen.md`, five interactive samples in `samples/post31/`) — builds a richer variable-width stroke via width-as-a-function envelopes and introduces lambdas as the capability that makes envelopes composable; validated via `scripts/validate-samples.ts` (0 warnings) and multi-persona agentic review.
- Internal: `project-docs/bulge-strokes/` — the bulge-strokes tutorial (stages 0–6 plus lambda-refactored `03b`/`06b`, with `06b` diff-verified byte-identical to `06`), review fixes, self-contained preview renderer, and blog-context primer.

## [0.8.0] - 2026-08-01 (first-class Angle values)

### Changed

#### Core

- **Angle literals are now first-class Angle values** — `90deg`, `1.5pi`, `2rad` evaluate to a runtime Angle (radians inside, written unit remembered) instead of decaying to a plain number. An angle survives variables, arrays, and function calls, and coerces to its radians value in every ordinary numeric context (path arguments, trig, comparisons, loop bounds), so existing numeric behavior and emitted path output are byte-identical. Behavior changes, all deliberate:
  - `let turn = 0.5pi; c.hueShift(turn)` now shifts 90° (previously a silent 1.57° shift — the angle-variable trap this feature removes). Same for `analogous`/`splitComplementary` and ConicGradient `from`/`to`, Marker `orient`, filter angle slots, and transform/rotation APIs, which all accept Angle-carrying variables.
  - `Color(L, C, H)` with an Angle `H` auto-converts to degrees — `Color(0.6, 0.15, 90deg)` now stores hue 90, not 1.57. (`.hue` still returns a plain number in degrees.)
  - Interpolating an Angle into a template literal or `log()` displays its written unit (`90deg`, `0.5pi`) instead of the raw radians number; use the new `.rad`/`.deg`/`.pi`/`.turns` members for bare numbers, or `.toDeg()`/`.toRad()`/`.toPi()`/`.toTurns()` to re-tag the display unit without changing the angle (`turns` is display-only — it has no literal form).
  - `calc()` arithmetic propagates angle-ness (angle ± angle, angle × plain, angle ÷ plain stay angles; angle ÷ angle is a plain ratio). Static literal mismatch errors are unchanged.
  - `sort()` now orders arrays of Angles (and booleans) instead of erroring.
  - The `deg()` escape hatch is no longer needed (still works; returns a plain number).

### Documentation

- Rewrote `docs/syntax.md` § Angle Units around the new value semantics (members, arithmetic, display); inverted the "units do not survive a variable" callout in `docs/color.md` § Hue; updated gradients/stdlib/layers/filters/markers angle notes accordingly.

## [0.8.0] - 2026-07-31 (admin Set Thumbnail from moderation)

### Added

#### Playground

- **Admin "Set thumbnail" on the moderation Approved/Featured tabs** — admins can now enter the interactive thumbnail crop workflow from `/admin/moderation` for workspaces they don't own. The button sits beside "Regenerate preview" and opens the existing `<thumbnail-crop-modal>` on a render of the frozen approval code (the same immutable source Regenerate uses), saving as `kind=manual` so the crop takes precedence over the auto layer on all public reads; the hero render refreshes from the same frozen SVG. Auth rides the session cookie via the existing session-admin upload bypass — no API changes. The modal's `open()` gained an optional `{workspaceId, context, title}` parameter (owner path unchanged): admin context hides the Clear button (DELETE remains owner-only), skips the owner-workspace store sync, shows the target workspace's name in the header, and adjusts the toast copy. The compiled SVG is origin-normalized before opening — the crop math assumes a `0 0 w h` viewBox but `define ViewBox` allows any origin — via the new pure helper `computeOriginNormalization` (`playground/utils/svg-origin.ts`, unit-tested in `tests/playground-svg-origin.test.ts`), and gets an injected white `#preview-bg` rect so the crop preview is WYSIWYG with the white-filled PNG output. The modal is body-mounted once (the view's `render()` wipes its shadow root on every state change), closed on SPA navigation, and guarded against two cards racing onto the shared instance. Owner-path Set Thumbnail has the same non-zero-origin latent bug — deferred, see `project-docs/admin-set-thumbnail/STATUS.md`.

### Fixed

#### Playground

- **Moderation toasts were silent no-ops** — `admin-moderation-view`'s `_toast` dispatched a `'toast'` event, but the only listener anywhere is `<app-toast>`'s `'show-toast'`; every toast in the view ("Approved: …", "Regenerate failed: …") was a dead event. Now dispatches `show-toast` with `detail.title`, and failure toasts carry `type: 'error'` styling.
- **Stale moderation card thumbnails after Regenerate / Set thumbnail** — the card's R2 `<img>` URL was stable, so the browser kept serving its cached PNG after a regenerate. The URL is now cache-busted on `thumbnailAt`, and a `thumbnail-updated` listener stamps the entry and drops the cached compile (which would otherwise shadow the fresh image) so the card repaints immediately.

## [0.8.0] - 2026-07-30 (detail-page live hero viewer)

### Added

#### Website

- **Live hero viewer on workspace detail pages** — the public `/u/:handle/:slug` hero upgraded from a static plate to a live viewer over the pre-compiled approval SVG: frameless stage, pan/zoom with the shared controller + zoom pill, a hover-revealed fullscreen button with viewport-fill fullscreen, and a layers inspector gated to fullscreen. All viewer behavior reuses the existing component stack (`<mini-preview>` sandboxed iframe, `<inspector-panel>`, shared fullscreen-toggle util); new code is host glue only (`playground/utils/detail-hero-mount.ts` hydration + `website/_worker.ts` gating so non-vector pages serve byte-identical HTML). The static object/img/swatch fallback chain is unchanged and remains the no-JS/failure experience. Verified 31/31 E2E checks on the dev stack in both themes.

#### Development

- **Approval-SVG backfill sweep** (`scripts/`) — regenerates missing approval SVGs through the exact admin "Regenerate preview" pipeline (puppeteer harness running the real compiler worker + `generateSvg`, PUT to `/admin/approval/:id/svg`). Unions the approved and featured listings (they're disjoint), skips GPU-gradient sources by default (their vector fallback would degrade accurate raster heroes; `--include-gpu` overrides), reports and leaves per-item failures untouched, and refuses non-local `--api-base` writes without `--confirm`. Local run: 15 candidates, 7 regenerated to the live viewer; over-cap/parse-error items correctly kept their static heroes.

## [0.8.0] - 2026-07-29 (PDF export: transparent-background black band)

### Fixed

#### Playground

- **Thick black border in exported PDFs when the workspace background is transparent** — the PDF export paints the margin+bleed area with the workspace background so trimmed posters print edge-to-edge, but `resolveCssColorToHex` resolved any zero-alpha color (e.g. `oklch(75% 75% 180 / 0%)`) to opaque `#000000`, painting the whole band solid black (found via a real user export with Bleed + crop marks on). Zero-alpha colors now resolve to `null` — the fill is skipped and the paper stays white, matching the `transparent` keyword — and semi-transparent backgrounds are flattened over white (new pure helper `flattenOverWhite` in `playground/utils/svg-pdf-colors.ts`) instead of painting at full strength. The same resolution feeds the raster/JPEG flatten, which now correctly falls back to white paper instead of black. The SVG paint-normalization path (`normalizeSvgPaintColors`), which folds alpha into `*-opacity` attributes, is unchanged. The PDF path also strips the clone's `#preview-bg` rect — the page-level fill is the single source of background paint, so a semi-transparent background no longer composites a second time inside the artwork area (which would have printed a deeper tint there than in the margins). Unit tests in `tests/svg-pdf-colors.test.ts`; red/green E2E verification on the real export path plus regression checks in `project-docs/unified-export/verify-export.ts` (which also documents that the pre-unification `verify-pdf-export.ts` harness can no longer drive the renamed modal). One sentence added to `docs/exporting.md` documenting the transparent/semi-transparent background behavior.

## [0.8.0] - 2026-07-29 (array reverse + sort)

### Added

#### Core

- **`.reverse()` and `.sort()` array methods** — both return a new array, leaving the original unmodified. Bare `.sort()` sorts in natural ascending order (numbers numerically, strings by character-code order); arrays holding anything else (Points, Colors, `null`, mixed types) — or numeric arrays containing `NaN`, which the sort algorithm would otherwise silently treat as "equal" — throw a clear error directing the user to a comparator. `.sort {|a, b| return calc(a - b); }` takes a JS-style comparator trailing block (negative → `a` first, positive → `b` first, zero → keep order; stable). A comparator that returns a non-number — including a boolean from `return a < b;` or nothing at all — is an error naming the `calc(a - b)` form. The comparator loop uses the top-level-return fast path (no per-comparison throw/catch), and both methods behave identically in the annotated evaluator. Editor support flows end-to-end: completions with snippets, hover, chain return-type inference, comparator block params infer the array's element type, and array-receiver `.reverse()` inlay hints now say `Array` instead of `PathBlock`. Documented in `docs/syntax.md` (Arrays → Methods).

## [0.8.0] - 2026-07-29 (editor typing-latency overhaul)

### Fixed

#### Playground

- **Typing choppiness on layer-heavy programs eliminated** — every debounced compile used to land a ~550 ms main-thread long task on a ~900-layer program (measured: keystrokes queued behind it with 440–560 ms input delays; 52% of wall-clock frozen during sustained typing). The compile itself was already off-thread in the worker — the freeze was the inspector pipeline: one store subscription over seven keys re-ran a full `inspectorPanel.setData(everything)` once per changed key, and each `setData` reassigned every field to all three child panels, each assignment a full re-render. Three-part fix: (1) the workspace-view subscription coalesces to a single `setData` per microtask; (2) `setData` is differential — only fields whose object identity changed are forwarded (callers must replace arrays/objects, never mutate in place); (3) the panels batch their own property-setter re-renders into one `updateList` per microtask, and layers-panel + palette-panel build their row lists as a single HTML string assigned via one `innerHTML` pass (one parse instead of one per row) with click handling moved to event delegation. Measured after: ~2.4 ms per compile for the store-update block, ~52 ms worst long task, zero keystrokes over 50 ms during sustained typing on the same program. Interpolated layer names, def ids, and style values are now HTML-escaped (previously unescaped), and swatch/dot style values pass a `cssValueForStyleAttr` guard (`playground/utils/html-escape.ts`) so the `style="…"` attributes don't depend solely on the evaluator's `validateCSSValue` allow-list. Regression tests in `tests/playground-inspector-coalescing.test.ts` cover coalescing, differential forwarding, delegated eye/group/defs-row clicks, escaping, and the injection guard.

### Added

#### Development

- **Flag-gated editor perf instrumentation** (`playground/utils/perf-marks.ts`) — inert unless `localStorage.pathogenPerf = '1'` or `?perf=1`; emits `performance.measure('pathogen:*')` spans plus `[perf]` console lines for the compile round-trip, GPU gradient pre-render, post-compile store updates, per-key store notifies, defs/layer mount, the getBBox reflow loop, font base64 encode, `getDiagnostics`, signature help, and scope analysis, and installs observers logging input events > 50 ms and all long tasks.
- **`npm run perf:typing`** (`scripts/perf-typing-audit.ts`) — puppeteer editor-latency profiler: loads a `.pathogen` source (or a generated heavy program) via `/workspace/scratch?state=`, drives real typing / cursor-movement / error-state bursts against live CodeMirror, and aggregates the perf spans per phase. Diagnosis narrative and before/after numbers in `project-docs/editor-perf/FINDINGS.md`.
- Benchmarked but deferred (tracked in `project-docs/editor-perf/FINDINGS.md`): `showError()`'s main-thread `getDiagnostics` re-evaluates the whole program per errored compile — ~64 ms per keystroke pause in a long-lived error state on a loop-heavy program, scaling 1:1 with compile time (glyph-font programs dodge it because the fonts-absent main-thread evaluation skips glyph loops — itself a diagnostics-divergence hazard). Fix direction: run diagnostics in the existing compiler worker.

## [0.8.0] - 2026-07-28 (readable `viewbox` global)

### Added

#### Core

- **Ambient `viewbox` global** — the values set by `define ViewBox(originX, originY, width, height);` are now readable anywhere after the define executes, via a read-only struct with members `originX`/`originY`/`width`/`height`. This removes the update-two-places pattern for full-canvas backgrounds: `let {width, height} = viewbox; rect(0, 0, width, height);`. Lowercase `viewbox` is a plain identifier resolved as a scope-chain fallback (the `ViewBox` keyword is untouched; zero grammar changes), so a user variable named `viewbox` shadows the global and existing programs keep their meaning. Reading it before the define has run — including in a program with no `define ViewBox` at all — is an error (`viewbox is not available until define ViewBox(...) has run`); the implicit `0 0 200 200` rendering default is deliberately not readable. Each read returns a fresh copy, and dot access, destructuring, and rest patterns all work via the shared struct-property registry in both evaluators. Full editor support: member completions, destructuring-pattern completions, hover, and scope analysis treat `viewbox` like `ctx`. Documented in `docs/viewbox.md` (new "Reading the viewbox" section) with a cross-link from `docs/syntax.md`.
- **Annotated evaluator now implements `define ViewBox`** — previously a silent no-op (no validation, no storage), it now mirrors the main evaluator's guards (top-level-only, duplicate rejection with first-defined line, finite numbers, positive dimensions) so `viewbox` reads and error behavior are identical in annotated mode.

### Fixed

#### Core

- **`define ViewBox` inside path and text blocks is now rejected** (`ViewBox definitions are not allowed inside path blocks`) — previously it was silently discarded into the block's isolated state, contradicting the documented top-level-only placement rule. The guard lives in the `ViewBoxDefinition` evaluator case itself (not just the block-body loops), so a definition nested in `if`/`for` inside a block is caught at any depth.
- **Struct values in style-block values are now a compile error instead of silent CSS corruption** — `stroke-width: viewbox;` (or `ctx`, a `Point`, a `Grid`, …) used to keep the raw source text and emit invalid SVG like `stroke-width="viewbox"` that browsers silently drop. Any value with a struct descriptor now errors with `a ViewBox value has no CSS form — use one of its members instead`. The keep-raw fallback for *unparseable/unevaluable* values (`rgb(...)`, `context-stroke`, multi-value strings) is deliberately unchanged.
- **`log(viewbox)` and `` `${viewbox}` `` interpolation format as `ViewBox(originX, originY, width, height)`** instead of `[object Object]`.
- **Annotated evaluator rejects `viewbox` member assignment** (`Cannot assign to property 'width'`), matching the main evaluator. (The annotated evaluator's broader silent-accept of unhandled member assignments — e.g. `point.x = 5` — predates this work and is left as a tracked follow-up, since fixing it wholesale needs its own regression pass.)

## [0.8.0] - 2026-07-28 (any Google Font via @font)

### Added

#### Playground

- **`@font` accepts any family published on Google Fonts** — the curated ~100-family picker list no longer gates the directive; `@font "Gravitas One";` now loads instead of erroring with `Unknown Google Font`. The fetch itself is the existence probe: a family Google serves compiles with a non-fatal dismissible notice (`"Gravitas One" is not in the curated font list; loaded directly from Google Fonts.`); a family it can't serve is a compile error whose message notes it may equally be a network failure (css2 errors carry no CORS headers, so the two are indistinguishable in the browser) and points at fonts.google.com and the picker. Requesting a weight a non-curated family lacks retries at the family's css2 default weight and reports an accurate substitution (`does not provide weight 700 on Google Fonts; using its default weight 400`) rather than failing — the playground knows the curated families' weight lists but not anyone else's. Failed probes are negative-cached for 60 s so per-keystroke recompiles don't refetch bad names; curated-family behavior (pre-fetch nearest-weight snapping, no failure caching) and the style-block `font-family` whitelist gate (per-keystroke typing protection) are unchanged. Publish precheck and admin re-renders inherit the probe, so published workspaces may now use any Google Font. Documented in `docs/path-blocks.md` (Font Integration — new curated-vs-any comparison table quoting the exact runtime strings).

### Fixed

#### Development

- **`check-links` was validating almost nothing** — the link checker now actually resolves and verifies cross-references; running the fixed checker surfaced 30 broken cross-references across the docs, all repaired.

## [0.8.0] - 2026-07-28 (object shorthand + style-value interpolation)

### Added

#### Core

- **Object literal shorthand properties**: `{ contour, leftOffset }` is now sugar for `{ contour: contour, leftOffset: leftOffset }` — the mirror of the destructuring shorthand the language already had. The AST builder desugars to an ordinary `key: value` pair, so evaluation, scope analysis, and navigation needed no changes; the formatter and annotated source printer round-trip the sugar instead of expanding it, and rename expands a shorthand reference to `{ key: newName }` rather than silently renaming the property key. Documented in `docs/objects.md` (new Shorthand Properties section) with a cross-link from `docs/syntax.md`.
- **Template fragments inside style values**: a backtick template can now sit *anywhere* in a style-block value, not just span the whole value — ``filter: blur(`${randomRange(1.1, 2.2)}`px);`` splices the evaluated fragment into the surrounding text (previously a misleading `disallowed token` error; the editor grammar already accepted the shape). Spliced results are validated against the same strict allow-list as hand-written values, so interpolation remains convenience, not an escape hatch. Works identically in annotated mode.
- **Numeric variables substitute inside CSS function args**: `filter: brightness(level);` now emits `brightness(1.4)` — matching the existing Color/CSSVar substitution — instead of silently emitting invalid CSS (`brightness(level)`) that browsers drop. Literal tokens are never touched, including unit-carrying negatives like `hue-rotate(-90deg)`. Chained filter functions (`blur(2px) brightness(level)`) now resolve embedded variables too; previously only single-function values did. Substitution is not unit-aware — documented, with the unitless filter functions named explicitly.
- **All interpolation forms behave identically**: a whole-value template's result now gets the same function-argument resolution as a fragment, so `` `blur(${s}px) brightness(level)` `` resolves `level` instead of emitting it verbatim for the browser to drop.

- **CSS function arguments are checked for units.** `filter: blur(4);` used to compile and emit `blur(4)` — a unitless length that browsers silently drop — and the same held for a substituted variable or an interpolated fragment. Pathogen now rejects it with a fix-it message (`blur() takes a length — "4" needs a unit (try 4px)`). The check runs on the final value, so literal, variable, and interpolated arguments are all covered, and it reaches the CLI, playground, and VS Code through the existing diagnostics path. Rules are per function: lengths for `blur`/`drop-shadow`, angles for `hue-rotate`, length-or-percentage for the basic shapes, and plain numbers for `cubic-bezier`/`steps`/`matrix`/`scale` (where a unit is now an error in the other direction). Unitless zero is always allowed. The rule is that Pathogen checks units only where CSS and SVG agree on the answer: **`rotate`/`translate`/`skew` and the color functions are deliberately unchecked** — transforms are emitted into SVG's `transform` attribute, whose grammar takes unitless user units (`rotate(45)` is correct there and is what Pathogen's own convenience properties generate) while CSS requires units, and color channels accept numbers, percentages, and angles interchangeably. `scale*`/`matrix*` are the transform-family exception: a unit is invalid in *both* grammars, so there is one right answer and it is enforced.
- **Functions must match the property they're used on.** `fill: rotate(45);` was accepted because no property-to-function mapping existed; it is now an error. The mapping covers `filter`, `clip-path`, `transform`, the color properties, and the timing-function properties — any property outside that list still accepts any allow-listed function, and only the outermost function is matched, so `drop-shadow(4px 4px 8px oklch(…))` keeps working.

### Fixed

#### Core

- **Lenient parse no longer fabricates an identifier from a colonless string key** (`{ 'radius' }`, the mid-typing state of `{ 'radius': … }`) — previously (during this same unreleased window) rename could mangle the string literal in place.
- **Same-line rename references no longer collapse onto the first occurrence**: `let p = { radius, scaled: radius };` (and `calc(a + a)`) now rename every occurrence; the line scan skips positions already claimed by an earlier edit.
- **Object-property type inference is live**: parsed longhand properties were missing their AST discriminant, leaving the `objectProp` inference branch dead — hover now infers types for bindings destructured from inline object literals (`let { x } = { x: 5 };`).
- **Style-value validator hints at template problems**: when a value still contains a backtick at validation time (e.g. an unterminated template), the error now points at the interpolation syntax instead of only citing the allow-list.
- **Security: `var()` permission is now per-token, not per-value.** The style-value validator's `allowVar` was a single flag flipped whenever *any* token in a value resolved to a compiler-emitted `CSSVar()` — so an unrelated `var()` sitting elsewhere in the same value rode through unvalidated (e.g. `drop-shadow(2px 2px var(--evil,1) c)`). The validator now allow-lists the exact `var()` strings the compiler emitted for that value; every other `var()` is rejected as before. The flaw predates the interpolation work but was reachable then and would have been widened by it.
- **Cross-evaluator number formatting parity in style values**: the annotated evaluator formatted substituted/spliced numbers with `String()` while the primary evaluator used `formatNum`, so the two surfaces emitted different CSS under a `--to-fixed` precision option. Both now use `formatNum`. The annotated evaluator's template-fragment error also gained the positioned-error fallback the primary path already had.

#### Documentation

- `docs/layers.md` documents fragment interpolation, unit-inside vs unit-outside equivalence, and numeric substitution; `docs/security.md` states that interpolation results are validated post-evaluation; `docs/filters.md` adds a dynamic filter-arguments example.

## [0.8.0] - 2026-07-26 (unit-aware color-method angles)

### Fixed

#### Core

- **`hueShift(90deg)` now shifts 90° (was a silent 1.57°).** Color methods (`hueShift`, `analogous`, `splitComplementary`) take degrees, but angle-suffixed literals evaluate to radians — so a suffixed argument was reinterpreted as a much smaller degree value with no error. A new operator-aware unit-inference pass (`src/evaluator/units.ts`) detects arguments *written* with angle units — including `calc()` arithmetic over them, like `hueShift(calc(i / 9 * 2pi))`, which now sweeps the full hue wheel instead of an invisible 5.6° — and converts radians→degrees at the call site. Bare numbers (`hueShift(180)`) are unchanged. The conversion also flows to the `CSSVar` color path (`oklch(from … calc(h + 90))`). Known limitation (documented): units don't survive variable assignment — `let a = 90deg; c.hueShift(a)` still reads as degrees; use `c.hueShift(deg(a))`.
- **Angle-unit guardrail extended to `*` and to the annotated evaluator.** Multiplying two angle values (`calc(90deg * 45deg)`) is now an error; scaling by a plain number (`calc(2 * 45deg)`) and angle/angle ratios (`calc(1pi / 2pi)`) remain valid. The `+`/`-` mismatch check now sees through nested arithmetic (`calc((90deg * 2) + 5)` throws) and runs in the annotated evaluator, which previously had no angle-unit checking at all. `convertUnitSuffix`/`hasAngleUnit`/`checkAngleUnitMismatch` are consolidated in the shared `units.ts` module instead of hand-copied between the two evaluators.
- **Gradient, Pattern, Marker, and MeshPoint property validation now matches between the primary and annotated evaluators.** The annotated evaluator's member-assignment handling was "lenient by design" — a bare `g.from = 45` (rejected by normal compilation with `requires an angle unit`), an invalid Marker enum (`mk.refX = 'middle'`), or a wrong-typed value was silently accepted or dropped under `--annotated`, so annotated/debug output could show a "working" program that the real compiler rejects. Both evaluators now share the strict validation via a new `src/evaluator/member-assign.ts` (`assignGradientProperty`/`assignPatternProperty`/`assignMarkerProperty`/`assignMeshPointProperty` — same no-drift consolidation as `units.ts`). Also fixed along the way: one of the annotated evaluator's two statement evaluators — the one that runs every top-level statement and nested block body — had no Marker assignment handling at all, so `marker.prop = value` was a silent no-op under `--annotated` at any nesting level; and its local `GradientValue` was missing the `innerRadius`/`innerFill` fields, so those assignments silently vanished instead of being stored. Remaining known gap in annotated mode (unchanged, tracked): filter property assignments (`NoiseFilter`, `GlowFilter`, …) are still complete no-ops there.
- **9 built-in enums were unresolvable in annotated mode.** `BUILTIN_ENUMS` was hand-copied into the annotated evaluator and had drifted: `BlendMode`, `NoiseFilterStyle`, `NoiseFilterScale`, `GlowMode`, `MotionBlurType`, `BBoxAnchor`, `GridPatternType`, `HexagonOrientation`, and `VerticalAnchor` were missing, so e.g. `BlendMode.Multiply` threw `Undefined variable` only under `--annotated`. The table now lives in a shared `src/evaluator/builtin-enums.ts` (re-exported from the evaluator for existing importers) consumed by both evaluators.

#### Documentation

- `docs/color.md` now states the degrees contract for hue/harmony methods (previously the unit was documented only by a `°` in a code comment) with the auto-conversion rules and the `deg()` escape hatch; `docs/syntax.md` documents that `calc()` is unit-blind and the extended mismatch rules.

## [0.8.0] - 2026-07-26 (template literals: CST-walk fix + parseMixed assessment)

### Fixed

#### Core

- **Silent template-AST corruption for interpolations containing braces in strings.** `` let x = `${ f("}") }`; `` parsed to a correct syntax tree but a garbage AST (the builder re-scanned raw text with a brace counter that had no string-awareness), compiling wrong output with zero diagnostics. `buildTemplateLiteral` now walks the CST the grammar already produced: interpolation expressions come from the single inline parse (correct absolute source positions — no more `let _ = expr;` re-parse, wrap-offset location rewrites, or silent depth-cap fallback to a bogus identifier), and literal text runs are recovered as ranges between interpolations. The raw-text scanner survives only as the error-recovery fallback for opaque/recovered nodes.

### Added

#### Playground

- **Template literals finally have string coloring**: `TemplateLiteral` is styled as a special string (oneDark cyan / light `#e40`), with interpolation expressions keeping their own token colors (verified per-painted-span in both themes). The previous highlight entries targeted template token names that never existed as tree nodes — dead code, removed from both highlight maps.

### Development

- **parseMixed assessment recorded** (`project-docs/template-literals/ASSESSMENT.md`): extracting template literals into a separate parseMixed-mounted parser would *subtract* structure — the grammar already parses interpolations inline as real expression subtrees, a mount would replace them unless unproven `overlay` machinery re-mounted the full parser inside every interpolation, and the `${` token-group fragility stays either way. The inner style grammar's opaque `Template` token remains the one legitimate future parseMixed candidate.

## [0.8.0] - 2026-07-25 (style-block scope awareness: references in values, rename/find-refs, Member expressions)

### Added

#### Core

- **Scope analysis now sees inside style-block values.** Identifiers in `${ ... }` values that resolve to user declarations become real references with **exact full-width ranges** (`Reference.inStyleValue`), extracted via the inner style grammar (`'_: value;'` wrap) plus full expression parsing for `${...}` template interpolations. The reference rule matches evaluator semantics: bare values and member heads reference only USER declarations (`stroke-linejoin: round;` stays plain CSS; a user `let round` shadowing it becomes a reference); function names (`drop-shadow`, `.alpha`) never do. This fixes a silent hole: **rename and find-references previously skipped style values entirely** — renaming `shadowColor` did not update it inside `drop-shadow(4px 4px shadowColor)`. Rename now edits style-value occurrences with exact ranges (including several on one line — the old first-match-per-line scan couldn't), find-references/go-to-definition work from inside values, and VS Code semantic tokens color them at exact positions.
- **Member expressions in the inner style grammar**: `fill: c.alpha(40%);`, `rgba(0,0,200,1).lighten(20%)`, and chains like `a.b.c(1).d` now parse as first-class `Member` nodes in both grammar scopes (previously the `.` was an error node). `.5` numbers are unaffected.

#### Playground

- **Variable references inside style values take the variable color again.** A new decoration extension (`cm-style-ref-recolor.ts`) marks style-value identifiers that resolve to declarations, so `stroke: c;` and `drop-shadow(1px 1px c)` render `c` coral in dark mode / default text in light — matching the variable everywhere else — while CSS keywords (`middle`) and undeclared names keep the value color. Backed by a shared size-1 scope-analysis memo (`scope-cache.ts`) reused by the color-chip extension. **Post-ship fix (2026-07-26):** the theme rule must target the NESTED syntax span (`.cm-style-var-ref span`) — CodeMirror nests the highlight span inside the mark span, so styling only the mark recolors the wrapper while the glyphs keep the old color; `getComputedStyle` on the mark reports success while the screen disagrees. Found via Ryan's side-by-side color-literal calibration; verification scripts now measure the deepest span.
- **Color chips are scope-aware**: `let tomato = ...; stroke: tomato;` no longer renders a chip (clicking it would have overwritten the variable reference with a literal color — the KNOWN LIMITATION from the previous entry, now fixed in both the mounted-tree and regex-fallback chip paths). An undeclared `stroke: tomato;` still chips.

## [0.8.0] - 2026-07-25 (style-block structure: comma-form filter error, inner grammar, editor intelligence)

### Fixed

#### Core

- **Comma-form CSS filter functions are now a positioned compile error instead of a silent no-op.** `filter: drop-shadow(4px, 4px, 4px, color)` previously compiled and emitted invalid CSS the browser dropped — the shadow just never appeared (Pathogen call syntax uses commas, but CSS `drop-shadow()` is space-separated, and a `font-family`-fallback comma branch in the validator incidentally let `4px,` through). All 10 CSS filter functions now reject top-level commas with a fix-it message (`drop-shadow() uses space-separated CSS syntax: drop-shadow(4px 4px 4px color) — remove the commas`), and comma-chained filters (`blur(2px), brightness(1)`) get `filter chains are space-separated`. Errors point at the declaration **value** via the new `StyleProperty.valueLoc`. Genuinely comma-separated functions (`rgba`, `color-mix`, `cubic-bezier`, `polygon`, transform functions, font-family lists) are untouched, with negative-control tests for each family.
- **Annotated-evaluator drift**: `--annotated` never resolved Pathogen expressions embedded in CSS function args (`drop-shadow(4px 4px 8px shadowColor)` kept the raw variable name). Both evaluators now share `css-function-resolve.ts`, so resolution and the comma error behave identically; annotated validation errors gained line/col positions.

### Added

#### Core

- **Structured syntax tree inside style blocks** (`editorParser`): a new dedicated Lezer grammar (`src/parser/style.grammar` — `Declaration`, `PropertyName`, `Call`, `ArgList`, `NumberUnit`, `ColorLiteral`, `StringLiteral`, `Template` nodes) is mounted over the opaque `StyleContent` token via `parseMixed`. The outer grammar is untouched (no `${` state-merge risk — outer-tree invariance is tested), and the compiler keeps the unwrapped parser. A parity corpus test locks the inner grammar to `parseStyleDeclarations` boundary rules (top-level `;`/newline termination, paren/quote/template awareness, mid-typing leniency). New `npm run generate:style-parser`; `editorParser` ships in both `dist/index.global.js` and `dist/highlight.global.js`.
- **`StyleProperty` source extents**: AST style declarations now carry `nameEnd`, `valueLoc`, and `valueEnd` alongside `loc`, so tooling and diagnostics can address the value text without re-scanning.
- **Style completion coverage**: `filter`, `mask`, `clip-path`, `stroke-dashoffset`, `color`, `mix-blend-mode`, and `paint-order` join the property completions (previously absent — `filter` is the 6th most-used property in the sample corpus). Value position after `filter:` offers the 10 CSS filter functions as space-separated snippets (`drop-shadow(${dx} ${dy} ${blur} ${color})` — teaching the correct syntax), `url(#id)`, and ranks in-scope filter-constructor variables first with a `NoiseFilter — renders as url(#id)` detail (type-aware via AST inference). `mask`/`clip-path` get `url(#id)` + basic-shape snippets; `mix-blend-mode`/`paint-order` get their keyword enumerations. The function list is **imported from the sanitizer allow-list** (`CSS_FILTER_FUNCTION_NAMES` et al., now exported groups) so completions cannot drift from what the evaluator accepts. Declaration-shaped binding-block constructor snippets (`NoiseFilter() {|f| ...}`) are no longer inserted in value position (offered as plain names instead). A property × value-kind coverage-matrix test guards the whole surface.

#### Playground

- **Color chips everywhere in style values**: chips now come from the mounted inner tree instead of a whole-value regex — a hex or color-function literal gets a chip **anywhere in any property's value**, including nested inside `drop-shadow(...)` (the reported gap: `filter: drop-shadow(4px 4px 4px #c00)` had no chip because `filter` wasn't in the six-property regex allow-list). Bare **named** colors chip only as the entire value of a color-typed property, so a variable named `tomato` is never rewritten. The regex fallback remains for unmounted trees.
- **Structured highlighting inside `${ }`**: property names, numbers/units, strings, templates, and function calls get real token colors in both themes (previously the whole block interior was one flat string color). Applies to the editor and the read-only workspace detail mount (`dist/highlight.global.js`). Tags are tuned against the stock theme palettes so the roles contrast: dark mode reads blue property names / red variable names / orange values / yellow numbers (measured via `inspect-colors.mjs`, not assumed — `t.propertyName` would have collapsed property names into oneDark's variable-name coral).

### Documentation

- `docs/syntax.md`: new **CSS Function Values** section — space-separated filter-function syntax, the comma error with before/after example, comma-taking function families, and variable resolution inside CSS functions. `docs/filters.md`: native-CSS-syntax callout in "Layering with Native CSS Filters".

### Development

- `project-docs/style-block-structure/` — plan, primer (parser-identity diagram, comma policy, inner-grammar boundary rules), demo `.pathogen`, and the puppeteer verification scripts used for the playground surface checks.

## [0.8.0] - 2026-07-25 (font weight fallback)

### Fixed

#### Playground

- **Unavailable Google Font weights no longer kill the compile.** Requesting a weight a family doesn't ship (e.g. `Baumans` at `font-weight: 900` — Baumans only has 400) used to fetch `css2?...wght@900`, which Google rejects with a CORS-invisible 400; the playground surfaced it as a fatal "Failed to load fonts referenced by @font directive: … Failed to fetch" error plus a wall of misleading CORS console errors, refetched on every keystroke. `fetchFontBinary` now validates the weight against the fonts catalog *before* any network access (the HTTP status is unobservable cross-origin, so pre-flight is the only workable check) and snaps to the nearest available variant — min distance, ties toward lighter. The substituted binary registers under the **requested** weight so the injected `@font-face` matches the source's `font-weight` on `<text>` (no faux-bold divergence from outlined glyphs), and the buffer is cached under both weight keys, eliminating the per-keystroke refetch.
- **Non-fatal substitution warning banner**: substitutions ride the compile result (`fontSubstitutions`) into a dismissible workspace banner — "Baumans is only available at weight 400 (requested 900); using 400" (multi-variant families also list their available weights). Dismissal is remembered per message set (re-appears when the substitutions change), resets on workspace switch, and clears on compile errors. The banner styling is shared with the multi-tab warning (`.warning-banner`).
- **Font-picker preview links request only real variants**: `loadGoogleFont` previously requested `wght@100;…;900` for every family, silently 400ing for single/partial-variant families.

### Development

- New `getKnownVariants` (returns `null` for unknown families — deliberately not `getAvailableWeights`, whose `[400, 700]` default would mis-snap uncatalogued families) and `nearestWeight` in `google-fonts.ts`; first tests for that module. `font-loader` tests gain a weight-substitution coverage matrix over every curated single-variant family, tie-breaking, unknown-family passthrough, dual-key cache behavior, and exact banner message formats.

### Documentation

- `path-blocks.md` @font section: documents playground weight substitution, and corrects the load-failure claim (CLI warns and continues; the playground reports a compile error).

## [0.8.0] - 2026-07-24 (AST-based type inference + member hover)

### Added

#### Core

- **Member hover across the language service**: hovering any property or method after a `.` (e.g. `glyph.contours`, `contour.variableOffset`, `vo.stop`) now shows its signature, doc, and value type — hover previously had no member-access path at all. Powered by a new shared `member-resolution.ts` used identically by completion and hover, so both surfaces always agree. VS Code inherits it via the shared `getHoverInfo`.
- **AST-based type inference** (`type-inference-ast.ts`, the regex-audit Phase 5b design): declarations carry their real AST context (`Declaration.typeContext`) and are typed structurally — position-aware scope resolution, so shadowed names resolve to the declaration that governs the cursor. Covers what the regex engine missed: array-destructure positions (`let [num, pb, sb] = [5, @{}, ${}]`), `[element, index]` loop bindings (index is `number`), method-trailing-block params, number/boolean/`calc()`/StyleBlock literals, and element types through `PathBlock.fromGlyph(...)` / `glyph.contours` (displayed as `array<PathBlock>`). The regex rules in `type-inference.ts` remain solely as a fallback.
- **variableOffset builder registration**: new `@type VariableOffsetBuilder` / `CompoundVariableOffsetBuilder` interfaces in `pathogen-api.ts` — `vo.` inside a `variableOffset() {|vo, pb|}` block now completes and hovers `stop`/`startTangent`/`endTangent` (caps on the compound builder), with `CurveContinuity`-aware snippets. New `@blockparams` JSDoc tag feeds the generated `METHOD_BLOCK_PARAMS` so both block params infer their types.
- New generated metadata maps: `TYPE_ELEMENT_TYPES` (array element types from `PathogenArray<X>` members), `NAMESPACE_METHOD_RETURNS` (namespace function returns, e.g. `Color.palette` → array of Color), and number/boolean property types in `TYPE_PROPERTY_TYPES` (destructured numeric bindings hover as `number`).

### Changed

#### Core

- **`analyzeScopes` uses the lenient Lezer parse** (error recovery) instead of the strict parser: scope-dependent features — completions, hover, go-to-definition, rename, semantic tokens — keep working while the document has mid-typing parse errors (an unterminated `vo.` no longer blanks the whole document's intelligence).
- Hover resolves names at their **declaration sites** too (`let` names, fn params, loop vars, `{|block params|}`), and block params get their own "block parameter" label.

### Development

- Hover test suite gains the full variableOffset repro program as an integration fixture plus a binding-form × hover-site coverage matrix (every literal kind, destructure position, loop form, and block-param form) so future inference holes fail a test instead of surfacing as UX reports.
- `src/language-services/CLAUDE.md` and the cross-system lifecycle checklist now cover trailing-block methods (`@blockparams` + builder `@type` interface) and direct new inference rules to the AST module.

## [0.8.0] - 2026-07-23 (zoom/pan parity + shared zoom pill)

### Added

#### Core

- **`<pathogen-zoom-pill>`** — the single shared zoom control for every preview surface, shipped inside the pan-zoom bundle (`src/ui/zoom-pill.ts`, registered by `dist/pan-zoom.global.js`) so even the VS Code webview gets it from the script it already loads. Glass pill styled after the mini-workspace design (999px radius, backdrop-blur, borderless buttons, editable % input with arrow-key nudges), bottom-center with hover-fade, themed via a `--playground-token → --vscode-* → literal` fallback chain, styles applied through constructed `adoptedStyleSheets` (webview-CSP-safe). Storybook entry under Shared.
- **`shouldStartPan` predicate on `PanZoomConfig`** — surfaces with foreground drag interactions (legend drag/resize, thumbnail crop box) can veto pan capture per press; the controller stands down before `preventDefault`, leaving the event untouched for the surface's own handlers. First instance-level controller unit tests (fake DOM harness).

### Changed

#### Playground

- **All five preview surfaces now share one zoom/pan system**: the Export and Set Thumbnail modals migrated from hand-rolled viewBox-mutation zoom to the transform-mode `PanZoomController` — zooming now magnifies the artwork to fill the pane (matching the primary preview) instead of clipping inside a fixed window. The export modal's preview goes full-bleed: the bottom zoom-bar strip is gone, replaced by the floating pill plus a glass Snap chip (legend mode only). Four duplicated copies of zoom-chrome CSS deleted.
- **Zoom range standardized to 10%–2000%** (was 25%–1000% on controller surfaces, 10%–1000% in modals) via the now-exported shared `DEFAULTS`; all per-component MIN/MAX/STEP constants deleted.
- Export downloads are transform-proof: `_prepareExportClone` force-bakes any in-flight gesture and strips the controller's inline styles, so SVG/PNG/PDF bytes are identical even when a download races a pan (E2E-verified).

#### VS Code

- Preview panel adopts the shared pill (replacing its bespoke `--vscode-*` zoom bar) and the shared zoom range; the stale hard-coded 25–1000% input validation is gone.

### Development

- `project-docs/unified-export/verify-export.ts` extended to 41 checks: PointerEvent pan gestures, predicate veto on legend targets, mid-gesture byte-clean download, a fills-the-pane zoom-window geometry pin, a visible-artwork-layers guard, and a standalone-bundle check that `pan-zoom.global.js` alone registers a styled pill (the VS Code path). Execution record in `project-docs/pan-zoom-performance/zoom-surface-parity.md`.

## [0.8.0] - 2026-07-21 (unified export workflow)

### Added

#### Playground

- **The Export dialog is now the single export workflow** (⋮ → Export, or Ctrl/Cmd+Shift+E): SVG, **PNG** (new format — 1×/2×/4×/custom-width scaling capped at 16,384 px per side, transparent-background option, embedded fonts), and print-ready PDF from one dialog. The legend is now **optional and off by default**; legend-less exports carry a small *Created in pathogen.studio* watermark (vector through PDF outlining, even in raster mode). The legend's source listing gains **syntax highlighting** (default on) via the new `highlightPathogenTokens()` API with the light print palette inlined as literal fills — identical colors in SVG text, PNG pixels, and PDF outlines. The legend is clamped inside the canvas everywhere it can move (drag, arrows, resize, content growth) so exports never silently crop it.
- The old "Export with Legend" menu item and the raw-source `.svgx` download are retired; Ctrl+S remains autosave-only.

#### Core

- `highlightPathogenTokens(source)` — token-level highlighter API (one array per source line, round-trip invariant); `highlightPathogen` reimplemented on top of the same walk.

### Documentation

- `docs/exporting.md` rewritten around the unified dialog (formats at a glance, optional legend, branding, PNG section).
- New launch blog post: *Export Anything: SVG, PNG, and Print-Ready PDF from One Dialog* (`/blog/unified-export`, post30 sample `meridian-bloom.pathogen`).

### Development

- New tests: `highlight-tokens`, `legend-code-tokens`, `code-print-palette` (drift-guard against theme.css), outliner multi-tspan fills; Puppeteer E2E harness `project-docs/unified-export/verify-export.ts`.

## [0.8.0] - 2026-07-20 (font-family variables)

### Added

#### Core

- **`@font` accepts a variable source** — `@font fontFamily;` (optionally with a weight) now parses, where `fontFamily` is a top-level `let` bound to a plain string literal. Resolution is static (fonts load before evaluation): the new `resolveFontDirectives(program)` export const-folds top-level string `let`s; an unresolvable identifier is a positioned hard error in both the CLI and the playground. `@fontFamily` (no space) stays an error with a "did you mean `@font fontFamily`?" hint — `@font` is a single token, so without the guard it would silently parse as `@font Family`. AST gains `FontDirective.sourceKind: 'literal' | 'identifier'`; the formatter emits identifier sources unquoted.
- **Template-literal values in style blocks** — `` font-family: `${family}`; `` now parses and interpolates. The `StyleContent` grammar token is redefined to be quote- and template-aware (one brace level inside `${...}`), so a `}` inside a quoted value or an interpolation no longer terminates the style block; the AST-builder value scanner mirrors the same states and reports "Unterminated template literal in style value". Comments, `//` inside `url(...)`, and slashes keep the old stop-at-`}` extent — quotes are simultaneously plain content and string starts, with the DFA's longest-match rule picking the right boundary (adversarial single-line cases like `${ fill: red; // note }` and `url(https://…)` are regression-tested after code review caught the first formulation crossing the brace). One deliberate asymmetry: a literal `}` value needs **double** quotes — single-quoted strings never cross `}`, so everyday comment apostrophes (`// don't … // it's`) on one line can't swallow the block's closing brace. Double-quoted strings remain literal: `font-family: "${f}"` is now a clear disallowed-token error instead of a confusing "Missing ';'".

#### Playground

- **Variable- and expression-valued `font-family` now loads the right Google Font** (the reported bug: `font-family: fontFamily;` rendered a fallback font and wrong weight even though the compiler resolved it correctly). Font fetching is now two-tier: the pre-compile scan resolves `@font` directives **AST-first** — when the library global is loaded it uses the same `parse` + `resolveFontDirectives` as the CLI for exact surface parity (indented top-level `let`s, multiple statements per line, optional trailing `;`), with the regex scan kept only as a mid-typing fallback — plus style-block variable substitution through top-level string `let`s; and a new post-compile pass (`extractFontReferencesFromCompileResult`) walks the compiled layers' *resolved* styles — recursing into group children and merging text-element styles — fetching any binaries the source scan missed. No recompile is needed: compile-time font consumers throw on a missing family, so late binaries only feed the preview iframe's `@font-face` injection.

#### Playground (follow-ups)

- **Stale-preview marker** — when compilation fails, the preview pane keeps the last good render for context but now dims it and shows a "Stale preview — fix errors to update" badge, clearing on the next successful compile. Previously a stale render (with stale injected fonts) was indistinguishable from current output — the source of the "quoted font-family appeared to work" misread in the original bug report. Storybook gains a Stale story + toggle.
- **`@fontFamily` typo now gets a positioned editor diagnostic** — the adjacency guard's "unknown directive '@fontFamily' — did you mean '@font fontFamily'?" message carries line *and column*, so `getDiagnostics` anchors the squiggle to the directive (was: a generic parse error pinned to the top of the file), and the suggestion names the full intended variable rather than the `Family` remainder token.

### Documentation

- `docs/path-blocks.md`: `@font` variable form, resolution rule, and error message; variable + template pairing example.
- `docs/layers.md`: "Variables and Interpolation in Values" — bare identifiers, backtick interpolation, and the double-quotes-are-literal rule.
- `docs/syntax.md`: style-block value evaluation cross-link.

### Development

- New tests across `tests/parser.test.ts` (style-block templates, `}` in quoted values, unterminated-template error, `@font` identifier + `@fontFamily` guard), `tests/font-provider.test.ts` (`resolveFontDirectives`), `tests/layers.test.ts` (identifier/template/quoted-literal resolution pins), `tests/cli.test.ts` (file font via variable, unresolved-identifier error), `tests/font-loader.test.ts` (let-map extraction, identifier refs, compile-result extraction), and the formatter suite.
- `scripts/debug-font-variable-resolution.ts` — puppeteer verification that the Noto Sans binary is fetched, injected into `#pathogen-fonts`, and computed on the rendered `<text>` for the variable program; plus a cold repro of the quoted-literal case. Artifacts in `project-docs/font-variable-resolution/`.
- Deferred: scope-analysis reference (rename/go-to-def) for the `@font` identifier — needs an `identifierLoc` on the AST node first (see `project-docs/font-variable-resolution/STATUS.md`).

## [0.8.0] - 2026-07-19 (export output optimization)

### Added

#### Playground

- **Export output optimization in "Export with Legend"** (mockup-reviewed):
  - **Precision** (Advanced Export Settings; SVG + PDF): per-export coordinate-decimal trimming, seeded from but never mutating the workspace footer Precision (`toFixed`) setting. Applied as a post-processing pass over artwork `path[d]` attributes that re-emits **absolute** commands — rounding absolute coordinates never accumulates drift, unlike rounding the compiler's relative deltas. Text outlines and the legend are untouched.
  - **Detail** (PDF, Vector artwork only): resolution-aware decimation — culls path segments smaller than a fraction of one printed dot (300 DPI) at the chosen print size (`Fine` = ½ dot, `Standard` = 1 dot; complex artwork defaults to Standard). Visual error is bounded by the sub-dot epsilon; the dialog reports the reduction ("Detail: removed 2,447 of 4,007 path segments"). Hidden in Raster mode.
  - PDF coordinates now written at `floatPrecision: 5` (0.00001 pt), eliminating 17-digit float artifacts from the content stream.
  - **Cover sheet — preview + print specs** (mockup-reviewed): an optional page-1 job ticket (Letter for inch users, A4 for cm) with a fast raster preview, a spec manifest (trim/page size, margins, bleed, artwork mode + detail reduction, precision, date, creator), a technical summary, and handling notes ("print or send page 2 only"; a slow-render heads-up for vector artwork). Because Finder/Quick Look/Preview render page 1 for thumbnails, the cover makes dense-artwork PDFs preview instantly instead of appearing broken. Defaults ON when complex artwork is detected; docs note to disable it for automated upload portals requiring single-page files. Cover text is outlined like everything else — the document stays 100% font-free.

### Changed

#### Playground

- **Export with Legend layout** (mockup-reviewed, 4 variations): the modal's top bar is gone — the form column now owns a sticky header (title + close) and a sticky bottom action bar (Cancel + Download). The Download action sits adjacent to the form it acts on and never scrolls away; the preview pane gains the full modal height. Blog screenshot re-shot to match.

### Fixed

#### Playground

- **Optimization passes no longer touch defs-scoped geometry** — markers, clip paths, and patterns live in their own local coordinate systems where the artwork-derived epsilon/precision are meaningless; they are now excluded (was: every `path[d]` outside the legend). Guarded by an E2E marker fixture.
- **Decimation can no longer corrupt `S`/`T` smooth-curve reflections** — smooth shorthands are normalized to explicit `C`/`Q` at parse time (while original command adjacency is known), so culling a tiny predecessor no longer re-bases the reflection on a distant unrelated curve (previously up to a ~56-unit silent shape shift on hand-authored paths).
- Reduction counters now only count paths whose optimized `d` was actually written.
- **Export failed with `SecurityError: showSaveFilePicker … Must be handling a user gesture` on large artwork** — the save dialog now opens FIRST, inside the click, before the export pipeline runs (Chrome expires transient user activation after ~5s; dense artwork's outlining/rasterization/svg2pdf easily exceed that). Bonus: cancelling the dialog now skips the whole pipeline, and the file writes to the pre-acquired handle when generation finishes. Geometry validation still runs before the dialog so margin errors surface without a pointless save prompt.

#### Library

- New exports: `trimPathDataPrecision(d, decimals)`, `decimatePathData(d, epsilon)` (+ `DecimateResult`), `commandsToAbsoluteD(commands, {format})`, `parsePathDataExpanded(d)` — additive absolute-emission path passes in `src/evaluator/path-{precision,decimate}.ts` and `path-data.ts`; multi-group commands expanded per the SVG grammar (extra `M` groups become LineTos). Existing byte-locked serializers unchanged.

### Documentation

- `docs/exporting.md` gains an "Optimizing output" section — including the first published documentation for the workspace Precision control / CLI `--to-fixed`.

### Development

- New suites `tests/path-precision.test.ts` (18), `tests/path-decimate.test.ts` (13), and `tests/pdf-cover-sheet.test.ts` (15) — incl. a no-drift proof vs naive relative rounding, epsilon-monotonicity/idempotence invariants, S/T reflection normalization across subpath boundaries, and cover manifest formatting. E2E harness extended to 56 checks (decimation op-count reduction, precision decimals/absolute assertions, floatPrecision probe, marker-untouched guard, cover-sheet page structure incl. the long-values + Standard-detail combination).
- `playground/CLAUDE.md` drive-by: the browser global is `window.PathogenLang` (stale `SvgPathExtended` reference fixed).

## [0.8.0] - 2026-07-18 (print-ready PDF export)

### Added

#### Playground

- **Print-ready PDF export in "Export with Legend"** — the export modal gains a Format selector (SVG / PDF). The PDF path is built for third-party print handoff at poster sizes:
  - **Text outlining**: every `<text>`/`<tspan>` in the artwork and legend is converted to vector path outlines via opentype.js (`playground/utils/svg-text-outliner.ts` — pen model with tspan `x`/`dx`/`dy`, `text-anchor`, `dominant-baseline: hanging`, letter-spacing, whitespace-preserving code runs, per-family weight fallback with surfaced warnings). The produced PDF contains **no font programs and no text operators** — nothing for a print shop's RIP to substitute.
  - **Page sizing modes** (`playground/utils/pdf-page-layout.ts`, pure + unit-tested): *Match artwork — exact print size* (enter the printed artwork size, W↔H permanently locked to the ViewBox ratio, page = artwork + margins, never letterboxed), US/ISO presets (18×24, 24×36, Letter, Tabloid, A4–A0) with portrait/landscape, and *Custom page* (1–100 in per side) with a toggleable aspect-ratio chain lock. One **Units** select (in/cm) governs every dimension, with unit suffixes on the width/height/margin inputs and a live size-summary line.
  - **Print prep**: margins control plus a bleed (0.125 in / 3 mm) + corner crop marks checkbox; the artwork background fills to the bleed edge so trimmed posters are edge-to-edge.
  - **Raster fallback**: artwork using masks/filters (unsupported by svg2pdf.js) is embedded as a ≥300 DPI PNG capped at 8192 px, with a user-visible notice; the legend stays vector.
  - Rendering via lazily-loaded vendor bundle `public/vendor/pdf-export.js` (jsPDF + svg2pdf.js behind a shim entry so they share one jsPDF instance) — zero main-bundle growth.
- **Legend footer rebrand** — "Pathogen built with pathogen-lang" → "Created in **pathogen.studio**" with the domain set in Baumans; the embedded Baumans subset now covers the `pathogen.studio` glyphs.

### Fixed

#### Playground

- **PDF export rendered all artwork black for oklch-colored workspaces** — svg2pdf.js cannot parse modern CSS color functions (`oklch()`, `lab()`, `color()`), which Pathogen uses everywhere. New `playground/utils/svg-pdf-colors.ts` normalizes every paint (fill/stroke/stop-color/color, attributes and inline styles) to sRGB hex before PDF conversion via a 1×1-canvas `getImageData` read-back (the `fillStyle` getter no longer serializes to sRGB in modern Chrome), folding color alpha into the matching `*-opacity`.
- **Advanced Export Settings collapsed to a 2px sliver when PDF format was selected** — `overflow: hidden` on the details box removed its automatic flex minimum size, so the overflowing form column crushed it. The panel's children no longer flex-shrink (the panel scrolls), and the grid controls moved above the Format selector.
- **Vector PDFs of dense generative artwork rendered for minutes or blank in Preview/Quick Look** (a 463k-operator export needed ~114s of CPU for a single thumbnail). New **Artwork: Vector / Raster** toggle in the PDF settings; artwork exceeding complexity thresholds (>1.5M chars of path data or >20k geometry nodes) auto-defaults to the 300 DPI raster path — text outlines and the legend stay vector either way.
- **Raster-mode export crashed with `RangeError: Maximum call stack size exceeded` on large canvases** — svg2pdf's image handling regexes the entire data-URL string, which overflows at print resolution. Rasterized artwork now bypasses svg2pdf entirely: flattened print-resolution **JPEG bytes** go straight into the page via jsPDF `addImage` (no data URL anywhere, no RGBA channel-splitting), with svg2pdf drawing only the vector legend on top.
- **PDF size fields overflowed the form panel** — width/height now stack on their own lines with `w`/`h` prefixes in the inputs and the aspect-ratio lock spanning both rows.
- **Raw-HTML images in SPA blog posts rendered at natural size and overflowed the article column** — `blog-post-view` now constrains `.post-content img` to `max-width: 100%` (the static blog shell already did); benefits every post with screenshots.

### Documentation

- New published docs page `docs/exporting.md` ("Exporting Your Work") covering the Export-with-Legend workflow, SVG export, PDF sizing modes, bleed/crop marks, what stays vector, and limitations.
- Announcement blog post `print-ready-pdf-export` with a poster-shaped `post29` sample.

### Development

- `scripts/build-vendor.ts` gains `entryPath` for local shim entries; vendored `opentype.js` for the playground outliner.
- Dynamic vendor imports in `font-loader.ts`/`svg-text-outliner.ts` use variable specifiers + `@vite-ignore` so jsdom vitest suites can import these modules.
- New suites: `tests/pdf-page-layout.test.ts` (23 tests — preset/pt conversions, bleed+slug+crop-mark geometry, centering, match/custom modes, bounds), `tests/svg-text-outliner.test.ts` (12 tests against the Inter fixture font). End-to-end Puppeteer verification harness at `project-docs/pdf-export/verify-pdf-export.ts` (21 checks incl. PDF MediaBox, no-font-programs probe, raster fallback, margin-error surfacing).

## [0.8.0] - 2026-07-18 (regex-audit remediation)

Audit and remediation of risky regex-based parsing in the compiler (see
`project-docs/regex-audit/`). Structured, grammar-shaped content that was being
parsed with regexes is now parsed by purpose-built tokenizers/parsers, closing
several latent correctness bugs and two confirmed security vulnerabilities.

### Security

- **SVG fragment sanitizer hardened from a deny-list to an allow-list.** `SVGDocumentFragment()` markup is validated before it reaches the DOM (innerHTML embedding) or CLI output. Two confirmed-exploitable holes are closed: (1) the sanitizer blocked a fixed deny-list while `docs/security.md` promised an allow-list, so `<meta http-equiv="refresh">` (HTML5 foreign-content breakout → full-page hijack), `<div>`/`<img>`/`<math>` and other non-SVG elements passed through — it now rejects any element not on the documented safe set; (2) presentation attributes (`fill`/`stroke`/`mask`/`filter`/`clip-path`/`marker*`) carrying a remote `url()` were never validated (SSRF/tracking) — `url()` must now be a local fragment ref. Also: the regex tag scanner is replaced by a quote-aware cursor tokenizer (closing `>`-in-quoted-attribute truncation and whitespace-split `on*` handler bypasses), namespace-prefixed element/attribute aliases (`<svg:script>`, `x:href`) are rejected, the `data:image` href allow-list is scoped to `<image>`/`<feImage>`, unquoted attribute values and comments/CDATA/DOCTYPE/PIs are rejected. Fixtures F8/F9 in `project-docs/security/svg-attack-fixtures.md`.
- **Remote `url()` in a style value is now rejected explicitly** instead of being silently dropped (it was only dropped as a side effect of the old comment-strip eating the `//` in `https://`).

### Fixed

- **Style-block declarations missing a trailing `;` were silently dropped.** The old regex scrape (`/([a-zA-Z…])\s*:\s*([^;\n]+);/g`) required a `;` after every declaration, so a `;`-less last declaration (common in hand-written blocks) was dropped — its style property (`stroke-width`, `font-family`, …) never applied. A proper quote/paren/bracket/comment-aware declaration parser now requires `;` on every declaration and reports a positioned `Missing ';'` compile error. AST-building stays lenient (attaches an `incomplete` marker) so the language service remains resilient while a block is typed; the evaluator enforces strictly. 22 blog/demo samples that relied on the drop are fixed. Docs: `docs/syntax.md`.
- **SVG path-data tokenizing bugs.** The path round-trip tokenizer mis-parsed implicit-decimal chains (`1.5.5` dropped the second number) and packed arc flags (`1110`); a single cursor-based tokenizer (`src/evaluator/path-data.ts`) fixes both and handles exponents/sign-separators uniformly.
- **CSS color parsing** now rejects malformed forms the old regexes accepted by silently truncating (`rgb(50%50% 0)`, `rgb(1.5.5 0)`, embedded signs) — the tokenizer requires real whitespace between modern components.

### Changed

- `StyleProperty` AST nodes carry a `loc`; `StyleBlockLiteral` carries an optional `incomplete` marker. CSS-value validation errors now report per-declaration line/column.

### Development

- **Path serialize→reparse round-trip eliminated.** `draw()`/`drawTo()` previously serialized structured commands to a string and immediately regex-reparsed it to track the path context. `serializeRelativeAndTrack` (new `src/evaluator/path-data.ts`) does both in one walk, and the three diverging duplicate tokenizers + two `commandsToRelativeD` serializers across `segments.ts`/`index.ts`/`annotated.ts` are consolidated into one module. Emitted output is byte-identical (render snapshots unchanged; verified against pre-refactor CLI output).
- **`parseColor` regex ladder → tokenizer.** The nine hand-rolled CSS color-function regexes in `src/color.ts` are replaced by `src/color-parse.ts` (one scanner + a per-function acceptance table). Public `parseColor(input): OKLCH` and all call sites unchanged; the 36-row conformance suite and 136 color tests pass byte-identical, including the `hdr-color-input` picker round-trip.
- **Style-block grammar note.** A Lezer-grammar approach to structuring style declarations was attempted and abandoned: `${` is shared between `styleBlockOpen` and `templateInterpStart`, and structuring `StyleBlockLiteral` merges their LALR states, breaking template interpolation. The declaration parser lives in the AST builder instead; the grammar's `StyleContent` token stays opaque.
- New/expanded suites: `tests/path-data.test.ts`, `tests/path-roundtrip.test.ts`, `tests/color-parse.test.ts`, `tests/color-conformance.test.ts`, plus F8/F9 sanitizer fixtures and strict style-declaration tests across `parser`/`errors`/`diagnostics`.

## [0.8.0] - 2026-07-17 (segment labels & corner suffixes)

### Added

#### Definition-site path annotations: `with` corner ops and `as` labels

- **`with fillet(r)` / `with chamfer(d1, d2?)` / `with ellipticalFillet(rx, ry, rot?)` on path commands** — attach a corner operation to the joint a command creates, at the point of definition: `v 20 with fillet(5)` rounds the corner where the previous edge meets this one. Semantics are **record-then-apply**: the op is recorded on the vertex and applied at finalization via the same machinery as `.fillet()`/`.filletAtVertex()` (equivalence covered by tests), so `ctx.position` mid-program reflects authored geometry and authored records stay non-destructive. Works in `@{ }` path blocks, `apply { }` blocks, top level, and user function bodies. Errors: annotating a statement that begins a subpath, or with no previous drawing command in the subpath ("no joint to round"); curve-junction and clamping behavior matches the existing fillet methods. Not yet supported in `--annotated` mode (honest error).
- **`as segment('name')` / `as endpoint('name')` labels** — name a command range or the vertex it creates: `h 20 as segment('lid'), endpoint('corner');`. Labels are emit-neutral (byte-identical output), expression-valued (`as segment('rib-${i}')` in loops), attach at statement granularity (`circle(...) as segment('c1');` labels the whole generated range), survive corner-op trims/splices via identity propagation, and may be freely reused — a shared name forms a **group**. They are the addressing foundation for the upcoming name-based query APIs (`segment()`/`point()`/`vertex()`).
- **Optional trailing semicolon on path commands** — `h 20;` is now valid (previously a parse error with a misleading "Missing ';'" message). Clause ordering is grammar-enforced: one `with`, one `as`, `with` before `as`, comma list only on `as`. `with`/`as` remain usable as identifiers outside path-argument position (contextual keywords). New docs page `docs/segment-labels.md`; TextMate keywords, snippets, and highlight tags updated.

#### Name-based query APIs: `segment()`, `point()`, `vertex()`

- **Labels are queryable by name** on PathBlock values, ProjectedPath values, and PathLayer references: `pb.segment('lid')` returns the labeled command range as a full PathBlock (ProjectedPath in absolute coordinates for projected/layer sources) with the complete sampling/geometry API; `pb.point('corner')` returns the labeled vertex as a Point — an anchor for `drawTo`/layout that answers the **authored** sharp corner even after a corner op trims it; `pb.vertex('corner')` returns a **VertexHandle** (new value type: properties `x`/`y`/`point`/`label`, destructurable) whose `.fillet(r)` / `.chamfer(d1, d2?)` / `.ellipticalFillet(rx, ry, rot?)` are the name-based counterparts to `filletAtVertex` — robust against commands inserted earlier in the path. Layer queries (`layer('a').segment('top')`) read a non-destructive finalized snapshot of the layer's records, making layers queryable for the first time. Singular queries follow the querySelector model — first match, erroring on unknown names with the list of labels the path actually has — while the new **`segmentAll` / `pointAll` / `vertexAll`** queries return every match in authoring order (querySelectorAll-style; empty array when nothing matches), so duplicate labels form loopable groups with no index bookkeeping. Not supported in `--annotated` mode (honest error); layer/projected vertex handles reject corner ops with a "not supported yet" error (modifiability is deferred). Documented in `docs/segment-labels.md` (with `docs/layers.md` and `docs/path-blocks.md` cross-references); all docs examples compile verbatim against the shipped implementation.

### Fixed

- **Conditions nested inside re-parsed expressions were silently dropped.** `parseExpression`'s boolean recursion guard made any expression parsed while another parse was in flight return null — most visibly, an `if (param)` condition inside a path block returned from a function defaulted to `true`, running the branch regardless of the argument (`fn tab(withNotch) { return @{ ... if (withNotch) { ... } }; }` ignored `tab(false)`). The guard is now a depth limit (each nested parse handles a strictly shorter span, so legitimate nesting terminates; pathological recursion still bounds at 32). Found while authoring the announcement blog post's robustness sample; regression tests in `tests/evaluator.test.ts`.

### Changed

- **Breaking (pre-1.0):** `PathBlockValue.pathStrings: string[]` is replaced by `PathBlockValue.records: PathRecord[]` — the statement-granularity authored store pairing each byte-exact raw fragment with its structured commands. `PathLayerState.accum` is now a `PathStore` (records) instead of `string[]`. `PathRecord`, `PathStore`, `PathCommandMeta`, and `RecordedCornerOp` are exported from the package root. The field was write-only in practice; emitted SVG is unchanged.

### Development

- **Segments-everywhere refactor.** Both evaluators now accumulate structured `PathRecord`s (raw fragment + commands + optional label/loc) through a single write path (`src/evaluator/segments.ts` `recordPath`); `LayerOutput.data` joins the byte-exact raw fragments, so zero-annotation programs emit byte-identical output (render snapshots unchanged). `PathWithResult`/`PathSegment` carry their structured commands from tracking time (draw/drawTo, projected drawTo, `arcFromCenter`, `arcFromPolarOffset`, `tangentArc`, stdlib returns). Command identity (`meta`) propagates through `resolveSmooth`, corner-op trims, and splices in `sampling.ts`/`path-transforms.ts`, with inserted corner commands inheriting a segment label only when both neighbors share it. `PathCommand` GLR ambiguity against `ExpressionStatement` resolved with dynamic precedence (`h -120 with ...` parses as a path command).
- **Fixed a latent double-adjustment bug in `parseExpressionAt`** — AST nodes sharing a `loc` object (method call + its object) were line-shifted twice, corrupting error locations for single-letter-variable method calls (`s.foo();`). Locations are now adjusted exactly once (visited-set guard).
- New suites: `tests/segments.test.ts` (store/parse units + 30k-command perf smoke), `tests/segment-labels.test.ts` (recording, validation, finalization equivalence), snapshot fixture `13-segment-suffixes` exercising the syntax end-to-end. Note for grammar regens: `npx lezer-generator src/parser/pathogen.grammar -o src/parser/pathogen.generated.ts`, then re-apply the `keyof typeof spec_Identifier` type patch on the `specialized:` line (required for the DTS build).

## [0.8.0] - 2026-07-17

### Added

#### Object destructuring for built-in struct values

- **`let { x, y } = Point(20, 20);` now works** — object destructuring, previously limited to object literals, extends to every fixed-shape built-in value: `Point`, `PolarVector`, `Grid`, `MeshPoint`, `Color`, and context objects (`let { x, y } = ctx.position;`). Renaming (`{ x: px }`) and rest patterns work too; rest collects the remaining data properties into a plain object, including computed ones (a `Grid` rest carries `width`/`height`). Missing keys on a struct throw the same error as dot access (`Line N: Property 'z' does not exist on Point`) — object literals keep their lenient `null` binding. Documented in `docs/objects.md` (new "Destructuring Built-in Values" section) and cross-referenced from `docs/syntax.md`. (`src/evaluator/struct-properties.ts`, `src/evaluator/index.ts`, `src/evaluator/annotated.ts`.)
- **Editor support for destructured bindings.** Member completions and chains resolve through destructured names — `let { origin } = grid;` gives `origin.` the full Point member set; `let { color } = meshPoint;` gives `color.` the Color set. Inside the pattern braces themselves, `let { | } = grid;` suggests the RHS type's data properties (already-used keys excluded, methods and keywords suppressed; object-literal RHS suggests its keys). Backed by a new generated `TYPE_PROPERTY_TYPES` map extracted from `pathogen-api.ts` property declarations. (`src/language-services/completion.ts`, `scripts/lib/completion-extract.ts`.)
- **Type-aware hover for all inferable variables.** Hovering a variable now shows its inferred type — `let p = Point(10, 20);` hovers as `*variable: Point*`, destructured bindings resolve through the same rules (`origin` from a Grid hovers as Point), colors display as `Color`, and un-inferable variables keep the previous hover text unchanged. (`src/language-services/hover.ts`, new shared `src/language-services/type-inference.ts`.)

### Development

- **Single source of truth for struct properties.** New `src/evaluator/struct-properties.ts` registry (`getStructDescriptor` → `has`/`get`/`keys`) now backs both member access and destructuring in **both** evaluators; the six duplicated per-type member-access branches were deleted from each. `has()` uses `Object.hasOwn`, fixing a latent leak where `point.toString` resolved `Object.prototype.toString` instead of throwing. A drift-guard suite (`tests/struct-properties.test.ts`) mechanically asserts destructuring ≡ member access for every registry key through both evaluators.
- **annotated.ts type dedup.** 19 locally re-declared value interfaces replaced with `import type` from `evaluator/types.ts`; only genuinely divergent types (`GradientValue`, `PathWithResult`, `EvaluationState`, `Scope`) and the four that embed the module-local `Value` union (`GridValue`, `CyclerValue`, `ArrayValue`, `ObjectValue`) remain local, each with the reason documented.
- **Shared type-inference module.** `inferType` and friends moved out of `completion.ts` into `src/language-services/type-inference.ts` so hover and completion share one inference engine; new `inferRhsType` handles destructuring right-hand sides (`ctx.position`, constructor calls, color literals, variables).
- Destructuring error messages in text-block bodies now carry line numbers (three `bindDestructuringPattern` call sites previously dropped them).

## [0.8.0] - 2026-07-13

### Added

#### Language-service audit — snippet templates, defs-constructor completions, drift guards

- **Snippet templates on every callable completion.** Accepting a method or constructor now inserts a usable template instead of the bare name: block methods insert braces with the cursor inside (`apply { … }`), calls insert tab-stop placeholders per required parameter (`drawTo(x, y)` with `x` selected), and binding-block constructors insert the full block form (`Marker('id', 10, 10) {|m| … }`). Templates are generated from `src/pathogen-api.ts` parameter lists, with an explicit `@snippet` JSDoc tag for trailing-block syntax TypeScript can't express. The playground uses CodeMirror's native `snippet()` for real Tab-cycling between placeholders; VS Code gets LSP snippet format (with a plain-text fallback for clients without `snippetSupport`). (`scripts/generate-completions.ts`, `scripts/lib/completion-extract.ts`, `playground/utils/cm-completion-bridge.ts`, `packages/pathogen-language-server/src/server.ts`.)
- **Completions, hover, and signature help for all 12 defs constructors.** `Mask`, `ClipPath`, `LinearGradient`, `RadialGradient`, `ConicGradient`, `MeshGradient`, `FreeformGradient`, `TopoGradient`, `Pattern`, `Marker`, `SVGDocumentFragment`, and the `PathBlock` namespace previously had **zero** editor support — no completion, no hover, no signature help — despite being documented and dispatched by the evaluator. All are now declared in `pathogen-api.ts` with `@type` member interfaces, so their returned objects complete too: `m.append` inside a `Marker` block, `g.stop(...)` on gradients, `g.getPoint(0, 0).color` on meshes (with a new per-type method-return map that also keeps `grid.getPoint()` → Point distinct from `mesh.getPoint()` → MeshPoint). A new `ProjectedPath` member set covers `.project()`/`.draw()`/`.drawTo()` results.
- **Style property names complete as full declarations.** Accepting a property name inside a `${ … }` style block inserts `name: ;` with the cursor in value position (e.g. `stroke-width: |;`), so the value can be typed immediately. When a `:` already follows the cursor (retyping a name over an existing declaration), just the name is inserted — no doubled punctuation. (`src/language-services/completion-data-static.ts`, `completion.ts`.)
- **Value-position suggestions after the colon.** Typing `:` in a style block now triggers property-specific value completions — `stroke-linecap:` offers `butt`/`round`/`square`, `fill-rule:` offers `nonzero`/`evenodd`, `stroke:`/`fill:` offer `none`/`currentColor`/`context-stroke`/`context-fill`, and so on for the ten enumerated properties — ranked above generic CSS keywords and alongside the user's own variables. Hyphenated value keywords (`line-through`, `text-top`) get the same replacement-range treatment as property names via a new `getStyleValueKeywordRun` helper (both surfaces), scoped so expression-like values (`4 2`, `w - 2`) keep normal word handling. `:` added to completion trigger characters in the playground and LSP. (`completion-data-static.ts`, `completion.ts`, `cm-completion-bridge.ts`, `cm-language-services.ts`, `server.ts`.)
- **Constructor registry + self-verifying drift guards.** New `src/evaluator/constructor-registry.ts` enumerates every evaluator-dispatched constructor; `tests/constructor-registry.test.ts` compiles a canonical program per name through **both** evaluators so the registry can't rot. The generator's `crossCheck()` now validates `pathogen-api.ts` against stdlib + context-aware functions + the registry, and `npm run check:completions` runs it in `--strict` mode (non-zero exit on drift). The pre-commit hook runs the check when a commit touches the API surface, evaluator, stdlib, or the generator (warn-only).

### Fixed

#### Completion bugs from the language-service audit

- **`stroke-` + accept → `stroke-stroke-width`.** Style-block property names are hyphenated, but both editors' word patterns treat `-` as a boundary, so accepting a completion re-inserted the already-typed prefix. The playground bridge now widens its word/`validFor` patterns to include `-` **only** in style property-name position (via a new `isStylePropertyNamePosition` export — `a-b` subtraction is untouched), and the LSP attaches an explicit `textEdit` covering the hyphenated prefix. The engine also filters property-name completions by the hyphen-aware prefix so the popup narrows as you type. (`playground/utils/cm-completion-bridge.ts`, `packages/pathogen-language-server/src/server.ts`, `src/language-services/completion.ts`.)
- **`drawTo` documented a signature that throws.** Completion detail read `drawTo(layerName) — Emit to layer`; the runtime signature is `drawTo(x, y)` (returns a ProjectedPath). Root cause was a wrong declaration in `src/pathogen-api.ts` — the published docs page was already correct. Also corrected `draw()`/`project()` return-type declarations.
- **Choice-syntax snippets inserted raw `${2|Grain,Paper|}` text in the playground.** The bridge's placeholder handling didn't understand VS Code choice fields (used by the NoiseFilter/GlowFilter/MotionBlurFilter declaration snippets); they now convert to their first choice, and the manual fallback selects the first placeholder default so typing replaces it.
- **`--annotated` mode was missing 5 defs constructors, all 7 filters, `PolarVector`, and `Cycler`.** `Mask`, `ClipPath`, `MeshGradient`, `FreeformGradient`, and `TopoGradient` (plus every filter constructor, `PolarVector`, and `Cycler`) threw `Undefined variable` under `pathogen-lang --annotated`. All now evaluate with full member/property support (gradient sub-methods, `append`, MeshPoint color assignment); filters evaluate as lenient stubs since annotated mode emits no defs. Statement-level defs-constructor calls now report the same error as the main evaluator instead of a misleading `Undefined variable`. (`src/evaluator/annotated.ts`.)

### Development (language-service audit)

- `completion-data.generated.ts` gains `CONSTRUCTOR_RETURN_TYPES` and `TYPE_METHOD_RETURNS`; `completion.ts` type inference now derives constructor and binding-block rules from them instead of hand-maintained regex ladders (adding a constructor to `pathogen-api.ts` propagates everywhere with no engine change).
- Generator logic extracted to `scripts/lib/completion-extract.ts` with unit tests (`tests/language-services/generate-completions.test.ts`); `escapeString` now encodes newlines/tabs so multi-line templates emit valid code.
- Deleted the hand-maintained `packages/pathogen-language-server/src/pathogen-lang.d.ts` type shim — the LSP now typechecks against the real `dist/index.d.ts`.
- Rewrote stale `src/language-services/CLAUDE.md` (referenced a deleted `completion-data.ts`, claimed all enums were missing) and fixed the same stale references in `src/CLAUDE.md`.
- New tests: method-snippet/detail assertions in `completion.test.ts`, replacement-range + snippet-apply coverage in `completion-bridge.test.ts`, defs-constructor hover in `hover.test.ts`.

### Added (2026-05-24)

#### `variableOffset` / `compoundVariableOffset` — variable-distance offset paths with per-stop curve continuity

- **Core.** Two new PathBlock methods that trace a *new* path alongside a reference "spine" using a gradient-stop-like syntax. Where `offset(distance)` produces a uniform parallel curve, these let the offset distance **vary** per stop and let you choose the join continuity at each stop. Model A ("rail-guided points"): each stop samples the spine at an arc-length fraction and steps along the spine normal to a point; the points are connected by a curve whose joins you control. (`src/evaluator/variable-offset-geometry.ts`, `src/evaluator/index.ts`.)
  ```
  let edge = spine.variableOffset() {|go, pb|
    go.stop(10%, 5,  CurveContinuity.G1);
    go.stop(50%, 15, CurveContinuity.G2);
    go.stop(90%, 20, CurveContinuity.G1);
  };
  ```
- **`CurveContinuity` enum** — `G0` (corner), `G1` (tangent-continuous, no kink), `G2` (curvature-continuous, seamless flow). A run of `G1`/`G2` stops is built as one spline; `G2` runs solve a **clamped** cubic spline for curvature continuity, with centripetal parameterization. Endpoint tangents default to the spine's own direction (natural ⅓-chord tension) or take an explicit `PolarVector` handle via `go.startTangent`/`go.endTangent`.
- **`compoundVariableOffset`** — two profiles (one per side), closeable into a filled ribbon with **end caps**: `Cap.butt()`, `Cap.round()`, `Cap.elliptical(projection)`, `Cap.tapered(length, continuity?)`. Omitting a cap leaves that end open; omitting both yields two unconnected profiles. The `pb` block parameter is the spine itself, exposing the existing `get`/`tangent`/`normal`/`length`/`vertices` sampling API.
- **Documentation.** New published page `docs/variable-offset.md`.
- **Three-surface parity.** Works identically in the CLI, playground preview, and VS Code preview (returns a standard `PathBlockValue`); editor completions for the methods, `Cap.*`, and `CurveContinuity.*` in both the playground and VS Code LSP. Not supported in `--annotated` debug mode (raises a clear error).

#### Shared CSS-transform pan/zoom controller — large-SVG pan/zoom ~16× faster

- **Problem.** Panning/zooming a large workspace was janky. Puppeteer profiling (`scripts/perf-pan-zoom-audit.ts`, `scripts/perf-transform-probe.ts`, `project-docs/pan-zoom-performance/`) proved it was **raster-bound, not JS-bound**: mutating an SVG's `viewBox` makes Chrome re-rasterize the whole drawing every frame (~300 ms/frame for a scene of 481 paths carrying 72.5M chars of path data — *not* the assumed ~422k DOM nodes; `circle()` in a `PathLayer` emits path data, not elements). Driving pan/zoom with a CSS `transform` on the composited layer instead is ~25× cheaper for pan / ~12× for zoom.
- **`PanZoomController`** (`src/ui/pan-zoom-controller.ts`, shipped as `dist/pan-zoom.global.js` → `window.PathogenPanZoom`, plus ESM/types via the `pathogen-lang/pan-zoom` sub-path). Framework-agnostic, DOM-only, zero top-level DOM. CSS-`transform` during a gesture, baked into the `viewBox` on idle (atomic, flash-free — verified by CDP screencast). Wheel + pointer drag + **touch pinch-zoom**; rAF-batched; loop-safe (input → `onChange`; external writes → `setView`, no echo). Configurable `rebaselineThreshold` (default 0.5) bounds the "blank while panning far when zoomed in" reveal by re-rasterizing mid-drag. A `viewbox` mode keeps viewBox mutation for surfaces whose overlays can't ride a transform. Pure math (`clampPan`/`adjustPanForZoom`/`viewToViewBox`/`computeTransform`) unit-tested (`tests/pan-zoom-controller.test.ts`).
- **Adopted across every pan/zoom surface:** workspace preview (`svg-preview-pane.ts`, ~16× faster / ~300× less raster on the big scene), blog/BBWP mini-preview (`blog/mini-preview.ts`), VS Code preview webview (`packages/vscode-pathogen/src/preview.ts`), and — math-only (dedup, keep viewBox) — the thumbnail-crop and export-legend modals. Surfaces with a navigator minimap also split the viewport rect into a GPU-promoted overlay SVG so its per-frame update stops re-rasterizing the heavy minimap paths.
- **Wheel-zoom modifier per surface.** The workspace editor and blog/website embeds gate wheel-zoom behind Ctrl/Cmd (with a brief "⌘ + scroll to zoom" hint) so plain scrolling doesn't trap the page; the VS Code preview — a dedicated panel — zooms on plain scroll.
- **`bakeDelayMs` default is 72 ms** (idle before the crisp re-raster bakes in), so the area revealed by zooming out fills in quickly.

### Changed

#### Playground pan/zoom hygiene (folded into the controller)

- Pan/zoom no longer rebuilds the navigator minimap or re-styles every path each frame, no longer double-fires the viewBox update, and is rAF-batched with a cached screen-CTM — previously every `mousemove`/`wheel` ran the heavy `updateSvgStyles` path twice. These were stepping-stones now subsumed by the shared controller.

### Fixed

#### Formatter could silently change program meaning

- `formatDocument` (VS Code "Format Document", playground, and the new `npm run format:pathogen` CLI) had three semantic-corruption bugs: it dropped precedence parentheses (`calc((i + 0.5) / 28)` → `calc(i + 0.5 / 28)` — different math), re-quoted double-quoted strings containing single quotes without escaping (parse error), and printed `-(a + b)` as `-a + b`. Fixed with a grammar-mirrored operator-precedence table, quote-aware string re-escaping, and unary-argument parenthesization; regression tests assert formatting is meaning-preserving and idempotent. (`src/language-services/formatter.ts`.)

#### Uncapped `compoundVariableOffset` teleported its second profile to the canvas origin

- The no-`endCap` case emitted the profile-2 subpath break as an uppercase `M`, which the relative-command serializer turned into a literal absolute `M 0 0` — so the second profile jumped to the canvas origin whenever the ribbon was drawn anywhere else. Found by an independent model audit of the geometry; the exact-coordinate test had encoded the bug as the expected shape. Fixed to a lowercase relative `m` with a `drawTo(200,300)` regression test. Also hardened: `go.stop()` rejects decreasing times (silent cap-direction flip) and `Cap.elliptical()` rejects non-positive projections. (`src/evaluator/variable-offset-geometry.ts`, `src/evaluator/index.ts`.)

#### VS Code preview rendered blank / wrong aspect for `define ViewBox(...)` sources

- The preview webview sized its canvas from a `// viewBox="..."` source **comment** (an old convention); modern sources use the `define ViewBox(...)` construct, so `canvasW/H` fell back to the 200×200 default and all content (at the real coordinates, e.g. 13200×7200) rendered entirely outside that tiny square viewBox — a blank white box with the wrong aspect ratio. The preview now reads dimensions from the compiled `result.viewBox` (origin + size), matching the playground. (`packages/vscode-pathogen/src/preview.ts`.)

#### The default layer and the "global" layer were two distinct things internally (drift outside the viewBox)

- **Symptom.** A workspace combining `define default PathLayer(...)` with top-level (non-`apply`) path commands and context-aware stdlib functions (`polarLine`, `tangentArc`, `polarPoint`, `polarMove`, …) rendered as a long diagonal smear escaping the viewBox, instead of the intended shape. The "semi-circle-example" workspace (a spiral that re-centers each loop iteration via absolute `M`) regressed this way.
- **Root cause — a default layer forked a second set of state.** There is conceptually only **one** default layer (the implicit layer that receives bare top-level commands; `define default PathLayer` just names and styles it). But the evaluator created the named default layer with its *own* fresh `pathContext`, `accum`, and `transformState`, leaving the original global `evalState.pathContext`/`transformState`/top-level accumulator orphaned. Bare commands were redirected into the new layer's accumulator, while context-aware functions (and `parseAndTrackPathString`) kept reading the orphaned global `pathContext`. That context never saw the per-iteration `M` reset, so its position drifted monotonically and `polarLine`/`tangentArc` emitted *absolute* coordinates from the drifting base → ever-longer lines. (`apply` blocks were unaffected — they swap `evalState.pathContext` to the layer's context for the block body.) The latent split has existed since the multi-layer work; the `define ViewBox(...)` migration (`scripts/migrate-viewbox.ts`) began triggering it by prepending a `define default PathLayer` to existing workspaces.
- **Fix — collapse global and default into one layer.** A `default PathLayer` now **adopts** the global `pathContext`, `transformState`, and the top-level (root) accumulator instead of forking new ones (`src/evaluator/index.ts`, `LayerDefinition` handler), so bare commands, the pen position, the `ctx` variable, and the layer transform all refer to a single layer. The per-command "route to default layer" redirects and the temporary `getActivePathContext` resolver were removed — every site reads `evalState.pathContext` directly. The default layer adopts `evalState.rootAccum` (the top-level accumulator) rather than the locally-threaded one, so a `define default PathLayer` placed inside a function body, `.map()` callback, or another layer's `apply` block still captures top-level commands instead of silently dropping them. The annotated evaluator already used one context and needed no change. Docs (`docs/layers.md`) were corrected to describe the single default layer (previously "an implicit unnamed layer" / "Default Context (No Layers)" implied two distinct things).
- **Two latent bugs fixed as a consequence.** (1) Bare commands written *before* a `define default PathLayer` were silently dropped (they landed in the orphaned global accumulator that the output builder discarded once a named default existed) — they now render in the default layer. (2) A top-level `ctx.transform` (e.g. `ctx.transform.translate.set(...)`) mutated the orphaned global `transformState` and never reached the named default layer — it now applies correctly.
- **Verified.** The workspace compiles fully inside its 8192×8192 viewBox (rendered bbox x:[85, 8016] y:[1072, 6639]); regression tests in `tests/context.test.ts` (no per-iteration `polarLine`/`tangentArc` drift) and `tests/layers.test.ts` (pre-define commands render, top-level transform applies, single shared context). Full suite green.

#### Moderation "Regenerate preview" follow-ups

- **Regenerate hit a 404.** The action posted the preview to `/admin/approval/:id/svg` via the `_post()` helper, which defaults to `POST`, but the route is registered `PUT`-only — so it failed in production. `_post()` now accepts `PUT` and the call sends it.
- **A too-large preview aborted the whole regenerate.** Gradient-heavy workspaces bake GPU-rendered raster data into the captured SVG, so the browser's preview can be several times larger than the CLI's and exceed the 12 MB server cap (HTTP 400). The 400 threw before the thumbnail step, leaving such workspaces with neither artifact. The preview upload is now best-effort: the PNG thumbnail (the grid image and detail-page hero fallback) is always generated, and the toast reports the outcome ("Regenerated preview + thumbnail" vs "Updated thumbnail. Preview not stored: …"). Verified end-to-end in a browser via Puppeteer against `dev:stack`.
- **Regenerated non-square workspaces showed a distorted, square detail-page hero.** The admin regenerate path produced only the square (center-crop) thumbnails and never an uncropped hero — `uploadHeroRender` needs a live `<svg>` element, which the string-based admin path doesn't have. So the detail page fell back to the square 1024 thumbnail, squashing non-square art (e.g. an 8000×4800 workspace rendered 1:1). Added `uploadHeroFromSvgString` (mirrors `uploadHeroRender` but rasterizes a full-aspect SVG string), and regenerate now uploads a source-aspect hero. Verified via Puppeteer: regenerating a 600×480 workspace yields a 600×480 hero (was 1024×1024) and the detail page renders it undistorted.
- **Featured cards showed "approved Invalid Date".** `adminListFeatured` omitted `approvedAt` from its response (the Featured card renders an "approved &lt;date&gt;" meta line), so `new Date(undefined)` formatted as "Invalid Date". The endpoint now returns `approvedAt`, and `_fmtDate` degrades missing/unparseable values to "unknown date" instead.

#### Grid `fill()` / `map()` / `forEach()` compiled ~100× slower than necessary

- **Root cause — per-cell `throw`.** Each grid cell's callback body was evaluated inside a `try`, and a `return` was implemented as `throw new ReturnSignal(value)` caught once per cell. The per-cell throw-through-`try` kept V8 from optimizing the loop, so cost scaled with cell count independent of the body — a 64,000-cell `Grid(320, 200)` took ~14s to compile even when the callback was a bare `return 0.5;` (not `calc()`, not the math, not the drawing loops downstream).
- **Fix — top-level-return fast path.** A new `evaluateGridCellBody()` (`src/evaluator/index.ts`) short-circuits a **top-level** `return` without throwing; **nested** returns (inside `if`/`for`) still throw `ReturnSignal` and are caught, so all semantics are preserved (no-return → `null` cell, top-level early-return stops the body, nested return honored, `forEach` ignores returns, callback-error message unchanged). The 64k-cell fill dropped **14,400ms → 27ms**; a real flow-field workspace (64k-cell grid + 115k circles across 241 layers) went **15,049ms → 831ms (18×)**. The annotated/`--annotated` evaluator keeps the old pattern (debug-only path).

#### Public previews silently dropped for large artwork (1 MB cap)

- **Root cause.** The admin-captured preview SVG (`approval.svg`) was inlined in the KV approval record and capped at 1 MB — anything larger was silently set to `null`. A 6 MB flow-field workspace lost its preview entirely, so the detail page (`/u/:handle/:slug`) fell through to a "Preview pending" swatch no matter how it compiled.
- **Fix — R2-backed previews.** The preview SVG now lives in R2 (`{id}/approval.svg`) with the approval record stamping `approvalSvgAt`; the cap is raised to a 12 MB sanity ceiling. A new public, visibility-guarded `GET /approval-svg/:id` serves it (with `Content-Security-Policy: script-src 'none'` defense-in-depth), and the detail page references it via `<object>` with a thumbnail/swatch fallback. Legacy inline `approval.svg` records still render (backward compatible); `deleteWorkspace` cascades an R2 delete. `hasSvg` in admin listings now reflects either storage location.

#### `partition()` / sampling treated smooth `t`/`s` commands as straight lines

- Smooth-quadratic (`t`/`T`) and smooth-cubic (`s`/`S`) path commands were sampled as if they were straight line segments, so `partition()` and other length/position sampling produced wrong points along any path that used them. They are now reflected into their full quadratic/cubic control points before sampling, matching how the renderer draws them.

#### Workspace code reverting after edits (silent data loss)

- **Root cause — server-side clobber.** The thumbnail upload (`PUT /workspace/:id/thumbnail`) and clear (`DELETE /workspace/:id/thumbnail`) endpoints did a full-document read-modify-write of the `workspace:${id}` KV value just to stamp three timestamp fields — carrying `workspace.code` along. A code save (autosave, or a fresher second tab) that landed between the handler's read and write was silently reverted. The thumbnail is rendered client-side from the live preview, so it always looked up-to-date while the persisted code rolled back to an older version.
- **Fix — field isolation.** Thumbnail timestamps (`thumbnailAt`, `manualThumbnailAt`, `autoThumbnailAt`) now live in a sidecar KV key (`thumbmeta:${id}`). The thumbnail endpoints write **only** the sidecar and never touch `workspace:${id}`, so a thumbnail operation can no longer clobber code. Reads merge the sidecar with a lazy fallback to the legacy inline fields (`readThumbMeta` in `website/api/utils.ts`) — no migration job; pre-existing workspaces migrate on their next thumbnail write. The sidecar uses the `thumbmeta:` namespace (not `workspace:`) so `KV.list({ prefix: 'workspace:' })` scans don't pick it up. `deleteWorkspace` cascades a sidecar delete.
- **Root cause — dropped unload saves.** The playground API client issued saves with a plain `fetch`, so a save fired from the `beforeunload` handler (closing/navigating away) was cancelled mid-flight by the browser. Combined with the 5s debounce + 30s min-interval, edits made shortly before leaving could never land.
- **Fix — keepalive flush + UX guards.** The leave-the-page flush now uses `fetch(..., { keepalive: true })` so the request survives document teardown. A native "unsaved changes" prompt appears on unload while a save is still pending. Saves also flush on `visibilitychange → hidden` (the reliable mobile/backgrounding signal) and on editor blur, shrinking the unsaved-edit window. Auto-thumbnail failures, previously swallowed (`console.warn` only), now surface a non-blocking toast. The keepalive fetch is dispatched **synchronously** (no `await` before it) so it actually fires during teardown.
- **Root cause — multi-tab code-vs-code clobber.** Two tabs open on the same workspace both autosaved `code`; the slower (stale) tab's save overwrote the faster tab's newer code. Last-write-wins with no concurrency control.
- **Fix — optimistic concurrency.** The workspace doc carries a monotonic `rev` counter, bumped on every accepted code write. Each save sends `baseRev` (the revision the client edited from); the server rejects with **409** when the doc has advanced, so a stale tab can't clobber newer code. The client advances `baseRev` from each save's response (sequential saves keep working), and on a 409 stops autosaving, surfaces the multi-tab conflict (warning banner + save-status message), and keeps the local edit in memory — the user reconciles by reloading. Clients that omit `baseRev` keep the old behavior (backward compatible). Non-code updates (rename, preferences, publish toggle) re-read `code`/`rev` immediately before their full-doc write so they can't revert a concurrent code save either. Residual: KV has no compare-and-swap, so two saves landing in the *same* sub-second window can still race — exceedingly unlikely for one user given the 5s/30s autosave cadence; a Durable Object would close it fully.

### Added

#### Admin "Regenerate preview" action (Approved / Featured moderation tabs)

- **Per-workspace regeneration in `/admin/moderation`.** Each Approved and Featured card has a **Regenerate preview** button that recompiles the **frozen `approval.code`** (what visitors see — not the possibly-diverged live workspace), writes the full multi-layer preview SVG to R2 (the detail-page hero), and rasterizes a square-cropped variant into the grid PNG thumbnails. Used to heal entries whose preview was dropped by the old 1 MB cap or that never got a thumbnail. The card repaints immediately (local `thumbnailAt`/`hasSvg` stamp).
- **Session-admin thumbnail uploads.** `uploadThumbnail` now grants the ownership bypass to a session-authed admin (`isAdminRequest`), not only the legacy `?token=` param, so the moderation UI can refresh any workspace's thumbnail over its session cookie. The session-admin (D1) check is consulted lazily — only for non-owner uploads — so frequent owner auto-uploads pay no extra latency.

#### `MotionBlurFilter()` — directional and progressive blur

- **New custom filter constructor** (the seventh, alongside `NoiseFilter`/`GlowFilter`/`EmbossFilter`/`ElevationShadowFilter`/`InnerShadowFilter`/`PixelateFilter`) bringing the effects of the CSS [`motion-blur` proposal](https://github.com/w3c/csswg-drafts/issues/11134) — which no browser implements — to Pathogen, synthesized from stock SVG filter primitives. Configured via a trailing block: `let b = MotionBlurFilter() {|f| f.type = MotionBlurType.Linear; f.distance = 20; f.angle = 30deg; f.samples = 12; };` then `filter: b;` in a style block.
- **Two `MotionBlurType`s.** `Linear` — a directional smear along `angle` (the way a fast object blurs along its travel). `Progressive` — blur that ramps across the element, sharp at one edge and increasingly blurred toward the other (the iOS "variable/frosted blur"). New `MotionBlurType` enum (`Linear` | `Progressive`).
- **Properties:** `type` (`MotionBlurType`, default `Linear`), `distance` (≥ 0, user-space units — smear length for Linear, max blur radius for Progressive, default 10), `angle` (angle unit, default `0deg`; `0deg` = right, `90deg` = down), `samples` (integer 2–32, Linear-only tap count / quality, default 12).
- **How it's built.** Linear averages `samples` centered `feOffset` taps along the motion vector, each scaled to `1/samples` alpha and summed additively with `feComposite operator="arithmetic"` (summation, not `feMerge`, so the average isn't brightened); a final **direction-aligned** `feGaussianBlur` (two-value `stdDeviation` along the motion axis) fuses the discrete taps into a continuous smear without dulling the perpendicular edge, so the result reads as a smooth blur rather than ghost copies. Progressive crossfades a single `feGaussianBlur` copy against the sharp source through an `feImage` gradient mask in `objectBoundingBox` units, so the ramp tracks the **element's own bounding box** and supports any `angle`; the two complementary halves are summed (not merged) so a solid shape keeps full opacity through the midband.
- **Renderer support.** Linear renders in every SVG engine. Progressive depends on `feImage`, solid in Chromium-class engines (Chrome, Edge, the Electron VS Code preview) but weak in non-Chromium engines (notably Firefox), where the shape may render unblurred — documented in `docs/filters.md`. Radial/zoom blur is intentionally **not** included: it cannot be expressed as a static SVG filter (no scale/rotate primitive).
- **Surfaces & language services.** Renders in the CLI SVG output and the playground (verified via the `buildDefs` + `mountInto` DOM path). Completions, hover, member access (`f.<TAB>`), and a declaration snippet are wired for `MotionBlurFilter` and `MotionBlurType`.
- **Playground fix (incidental).** The SVG preview pane's defs-cleanup selector omitted `[data-filter-def]`, so every filter's `<filter>` def leaked across recompiles (`mountInto` appends, never clears) — a changed filter could resolve `url(#id)` to a stale duplicate. Added `[data-filter-def]` to the cleanup selector.

#### `Grid()` constructor — 2D data containers for flow fields, heatmaps, sampling tables

- **New typed value `Grid(rows, cols, options) {|grid| ... }`** for spatial data that maps cells to canvas coordinates. The trailing block runs once at construction and receives the (mutable) grid — same pattern as `Marker(...)`, `Mask(...)`, and `Pattern(...)`. `rows` and `cols` are positive integers; `options` is an object literal whose keys are all optional.
- **Constructor options:** `xDim` / `yDim` (cell size, default 1), `origin` (Point, default `Point(0, 0)`), `defaultValue` (initial cell value, default `null`), `outOfBounds` (`'clamp'` | `'wrap'` | `'null'`, default `'clamp'`), `interpolation` (`'nearest'` | `'bilinear'`, default `'nearest'`). `defaultValue` is named that way because `default` is a reserved Pathogen keyword.
- **Driving use case.** Pathogen arrays throw on out-of-bounds access; assignment doesn't auto-extend. That makes the JS-style `if (!map[row]) map[row] = []` lazy-init pattern impossible. `Grid` removes the manual init entirely (`grid.fill {|row, col, center| return ... }`), removes the manual `row*cellSize + cellSize/2` arithmetic (`grid.getPoint(row, col)`), and adds the `outOfBounds: 'wrap'` mode common in toroidal flow-field art.
- **Members:** `rows`, `cols`, `xDim`, `yDim`, `origin`, `width` (`cols * xDim`), `height` (`rows * yDim`).
- **Methods.** Cell access: `get(r, c)`, `set(r, c, v)` (mutates, returns self), `getPoint(r, c)` (cell center as `Point`), `getRow(r)`, `getCol(c)`, `cells()` (flat row-major). Iteration: `fill {|row, col, center| return ... }` (mutate every cell), `forEach {|cell, row, col, center| ... }` (side effects — drawing arrows etc.), `map {|cell, row, col, center| return ... }` (new grid). Sampling: `sample(x, y)`, `sampleNearest(x, y)`, `sampleBilinear(x, y)`. `getPoint`/`getRow`/`getCol` deliberately mirror `MeshGradient`'s vocabulary.
- **`forEach` threads the active layer's accum** when invoked inside `layer.apply { }`, so `drawTo()` / path commands inside the block emit to the surrounding layer — same semantics users already get from a regular `for` loop.
- **Bilinear sampling handles both numeric and Point cells.** Numeric cells get the standard three-lerp (`(1-fx)`/`fx` × `(1-fy)`/`fy`) blend. Point cells interpolate `x` and `y` separately — the standard fix for direction sampling, since bilinear on raw angles produces wrong directions at every wrap-around. Cells of other types throw a clear `Grid.sampleBilinear() requires cells to be numbers or Points` error.
- **`docs/grid.md`** is the new user-facing page (registered in `scripts/build-docs.ts` `DOC_FILES`). Covers the constructor, options, members, methods, a full flow-field example, the bilinear-sampling primer, and the angle-wraparound caveat (`Point(cos(a), sin(a))` then `atan2(v.y, v.x)`). `docs/stdlib.md` and `docs/grid.md` carry reciprocal "not to be confused with" callouts disambiguating the new data-container `Grid()` from the existing `squareGrid`/`triangleGrid`/`hexagonGrid` PathSegment generators.
- **Completion + hover + signature help.** `Grid` is declared in `src/pathogen-api.ts` as `PathogenGrid` with `PathogenGridOptions`. `npm run generate:completions` produces the top-level constructor entry, the 7-property/12-method member set, and the signature `Grid(rows, cols, options)`. `let g = Grid(...)` triggers Grid member completions on `g.` via the inference table in `src/language-services/completion.ts`. Hover automatically picks up the constructor doc from `STDLIB_COMPLETIONS`.
- **VS Code.** TextMate grammar adds `Grid` to the constructor token list. A new `grid` snippet expands to `Grid(rows, cols, { xDim, yDim }) {|g| g.fill {|row, col, center| return ... }; };`.
- **Annotated evaluator parity.** `src/evaluator/annotated.ts` mirrors the constructor, member access, all 11 methods, and the sampling helpers so the Annotated debug pane doesn't error on programs using Grid.

### Tests

- **`tests/evaluator.test.ts`** — 20 new tests covering construction (defaults, `defaultValue`, fill block), members, cell access (`get`/`set`/`getPoint` with origin, `getRow`/`getCol`/`cells`), iteration (`forEach` row-major, `map` returns new grid, `forEach` inside `layer.apply` emits paths to the surrounding layer), and sampling (nearest at cell centers, bilinear at centers and midpoints, all three `outOfBounds` modes, `sample` dispatching on `interpolation`, bilinear Point interpolation).
- **`tests/errors.test.ts`** — 7 new tests pinning the error messages for argument validation, `get`/`set` out-of-bounds, invalid option values, and `sampleBilinear` on non-numeric/non-Point cells.
- **`tests/language-services/completion.test.ts`** — 1 new test verifying Grid members appear on `g.` after `let g = Grid(...)`.
- Full suite passing: **3050 tests** (up from 3022 pre-feature), no regressions.

#### `define ViewBox(...)` — viewBox in source

- **New language statement.** `define ViewBox(originX, originY, width, height);` declares the SVG viewBox in Pathogen source. Arguments are full expressions (`calc(...)`, variables, negative origins are all supported). One ViewBox per program; duplicates are a compile error.
- **Render precedence.** Source `define ViewBox` wins over the CLI's `--viewBox`/`--width`/`--height` flags; flags continue to apply for inline `-e` snippets that don't declare one. Default remains `0 0 200 200`.
- **Strict validation.** Zero or negative `width`/`height` rejected at compile time. Negative `originX`/`originY` are allowed (valid SVG, useful for centering around 0,0). Non-numeric arguments produce a clear "must evaluate to a finite number" diagnostic. `define ViewBox` inside a layer apply / path / text block is rejected ("ViewBox must appear at top level").
- **CompileResult carries the resolved viewBox.** `CompileResult.viewBox = { originX, originY, width, height } | undefined`. `compileWithContext` exposes the same field. `--include-metadata` emits it inside the metadata `<script>` block.
- **`docs/viewbox.md`** is the new user-facing page (registered in `scripts/build-docs.ts` `DOC_FILES`). `docs/cli.md`, `docs/layers.md`, and `docs/getting-started.md` cross-link to it; `getting-started.md` now opens its first example with the canonical boilerplate.
- **Completion + hover.** `define V…` completes to `define ViewBox(${1:0}, ${2:0}, ${3:200}, ${4:200});`. Hovering `ViewBox` shows the syntax and precedence rules. The `define` hover documents all three variants (PathLayer / TextLayer / ViewBox).
- **VS Code.** TextMate grammar adds `ViewBox` to the keyword token list. The `viewbox` and `newfile` snippets emit the `define ViewBox(...)` form instead of the old `// viewBox=...` comment header.
- **`scripts/migrate-viewbox.ts`** + `npm run migrate:viewbox:dev` / `migrate:viewbox:prod`. Idempotent migration: iterates every `workspace:*` KV record, parses the code with `parseLezer` to detect any existing `ViewBoxDefinition` (AST-walked, not regex'd, so comment / template-literal mentions don't fool the skip check), and prepends `define ViewBox(0, 0, ${w}, ${h});` using `preferences.width`/`height` (default 200/200) when absent. Sets a `_viewboxMigratedAt` marker. Re-reads before write to skip concurrent autosaves. Supports `--dry-run`; requires `--confirm` for `--env=prod`.

#### Rename workspace from the overflow menu

- **New "Rename workspace" action** in the workspace breadcrumb overflow menu. Owner-only (`currentUser.id === workspaceOwnerId`); appears just under "Format Document". Opens a centered card dialog with Name and Description fields, validation matching the new-workspace form (name required, ≤ 100 chars; description ≤ 500 chars), and inline error display.
- **Save flow** calls `workspaceApi.update(id, { name, description })`, updates the store (`workspaceName`, `workspaceDescription`, `currentFileName`, `workspaceUpdatedAt`), syncs the matching entry in the workspaces list, refreshes the URL slug via `history.replaceState`, and closes. Errors surface inside the modal without dismissing the entered values.
- **Shared `updateWorkspaceSlugUrl(id, slug)`** util extracted from `workspace-view.updateUrlWithSlug` so both the workspace loader and the rename modal use the same path.
- **Storybook entry** for `edit-workspace-metadata-modal` under the Shared category with default, empty, and long-description stories. New `mi-edit` icon added to the material-icons sprite.

### Changed

- **Admin moderation tabs no longer compile every card up front.** The view previously compiled every Pending/Re-review card's source in the browser on load, and re-fetched all seven tabs after every moderation action — a single slow-compiling workspace janked the whole tab and re-janked on each click. Eager compilation is now bounded (at most two concurrent, each raced against a 4s timeout so a slow card falls back to its avatar), and the post-action full refetch is gone (local list mutations keep the active tab correct; other tabs re-fetch on visit, so non-active counts may briefly lag).
- **Workspace canvas size is no longer user-editable in the playground.** The W/H number inputs are gone from the workspace footer (replaced with a read-only viewBox display), the new-workspace dialog (no longer asks for canvas size on create), and the preferences page (`Canvas Size` section removed). `store.preferences` no longer carries `width`/`height`; the new-workspace boilerplate is `define ViewBox(0, 0, 200, 200);` followed by a `define default PathLayer('main-path-layer') ${ ... };` block. The footer's viewBox display updates live from `result.viewBox` after each compile.
- **API stops persisting `preferences.width`/`height`.** POST `/api/workspace`, PUT `/api/workspace/:id`, and PUT `/api/preferences` strip those keys from incoming payloads (via `stripDimensions`). Existing KV records keep their legacy values until the migration script runs; old values are inert because the new client never reads them.
- **Optional trailing `;` on `define <LayerType>(...) ${ ... }`.** Previously a trailing `;` was a parse error; now it's accepted (matching the user-facing boilerplate style and `define ViewBox(...);`'s mandatory `;`). Existing layer definitions without `;` continue to parse unchanged.
- **`scripts/compile-bbwp.ts` + `compile-samples.ts`** prefer the canonical `define ViewBox(...)` statement when auto-detecting dimensions, falling back to the legacy `// viewBox=...` / `// Set viewBox: ...` comment forms for unmigrated source files.

### Breaking

- **`ViewBox` is now a reserved keyword.** Variable or layer names matching `ViewBox` will no longer parse. The keyword is contextual at the AST level (specialized only inside `define ViewBox(...)`) but, like other keywords (`let`, `for`, `define`), it is specialized at tokenization and cannot appear as an identifier. No examples in the codebase used it.

### Migration Path

The migration runs against KV before deploy. Atomic single-PR rollout: migrate prod KV → merge → auto-deploy. Old workers can still serve unmigrated workspaces because `preferences.width`/`height` are retained alongside the new `define ViewBox` statement during the transition window. Storage cleanup (removing the legacy `width`/`height` keys from KV entirely) is a no-op follow-up done at our convenience.

### Tests

- **`tests/viewbox.test.ts`** — 19 tests covering parsing (basic, expression args, negative origin, coexistence with layers, `ViewBox` reservedness, trailing `;` on layer defs), evaluation (validation, duplicates, zero/negative width/height, non-numeric args, no-viewbox case), and render precedence (source wins / CLI fallback / default).
- **`tests/migration-viewbox.test.ts`** — 9 tests pinning the AST-walk skip check used by the migration. Verifies that comment-only and template-literal mentions of `define ViewBox` do NOT suppress the migration, and unparseable code falls through to "prepend" mode.
- **`tests/cli.test.ts`** — 2 new tests verify CLI flag precedence (source-defined ViewBox wins over `--viewBox`, falls back to flag when source has no declaration).
- **`tests/language-services/completion.test.ts`** — 1 new test verifies `ViewBox` appears among keyword completions.
- Full suite passing: **2997 tests** (up from 2966 pre-feature).

#### Blog sample sweep

- **143 `.pathogen` files under `website/blog/samples/post*/`** updated: line 1 `// viewBox="0 0 W H"` comments replaced with `define ViewBox(0, 0, W, H);` canonical form (commit b784152). All 143 now compile successfully via `npm run compile:samples` (commits 7486f5e, ea02745).
- **Inline `svg-path` / `pathogen` code fences** in `website/blog/*.md` (101 fences across 18 posts) intentionally left untouched — they're short illustrative snippets (`arrow.draw()`, `dot.drawTo(...)`), not full programs, and adding `define ViewBox(...)` to each would clutter the teaching context.

#### AST builder postfix folding (commit 7486f5e)

The viewBox sweep surfaced a cluster of AST-builder bugs that were
silently dropping function-call argument lists in five expression
contexts. Five builders iterated CST children with `buildExpression`
(which stops at the primary node) and then fell through to
`buildExpression`'s case `'ArgList'` branch — which returns NullLiteral.
Effect: `calc(foo(5))` parsed as `CalcExpression { expression: NullLiteral }`
and `let x = calc(foo(5))` set `x` to `null` instead of the function's
return value; `text(polarX(...), polarY(...))` parsed as
`text(polarX, polarY)` (just identifiers).

Fixed builders: `buildCalcExpression`, `buildUnaryExpression`,
`buildTernaryExpression`, `buildTextStatement`, `buildTspanStatement`.
All five now use `buildExpressionWithPostfix` which folds ArgList /
MemberExpression / IndexExpression chains at sibling level.

9 new tests in `tests/ast-builder-postfix.test.ts`.

#### Sample-rot fixes (commits 7486f5e, ea02745)

After commit b784152 surfaced 27 pre-existing compile failures:

- **post16/* (7 files)** — missing trailing semicolons in `apply` blocks. Fixed via diagnostic-driven semicolon insertion (the parser's "Missing ';'" diagnostic points at the exact insertion position).
- **post7, post11, post13, post14 (8 files)** — runtime `Cannot use null in arithmetic expression` / `text() x must be a number` errors. All resolved by the AST builder postfix fixes above; no per-file changes needed.
- **post24/* (14 files)** — style values with raw `var()` / `oklch(from var(...) ...)` / `color-mix(in oklch, var(...), ...)` strings, rejected by the security validator. Sweep migrated to Pathogen `Color()` + `CSSVar()` constructors via `scripts/fix-post24.ts`.
- **post16/wedge-diag-{4,16}** — silent timeout in `compile-samples.ts` (these samples do dozens of XOR ops and take ~2:27 each). Timeout raised from 120s to 600s.

`npm run compile:samples` final state: **143 compiled, 0 errors**.

## [0.8.0] - 2026-05-13

### Added

#### Publication & Moderation (Phase 4)
- **`ownerHandle` frozen into approvals + public index.** `WorkspaceApproval` and `PublicIndexEntry` carry the workspace owner's handle from approval time, so `/u/<handle>/<slug>` URLs can be built without a per-card D1 lookup and stay stable if the owner later renames themselves.
- **Card links now go to the SSR detail page.**
  - `/explore` cards link to `/u/<ownerHandle>/<slug>` when both fields are present; legacy entries (pre-Phase-4) fall back to the prior `/workspace/<slug--id>` URL.
  - `/featured` rendering pivots from reading `workspace:{id}` to reading `approval:{id}` so each card gets the frozen owner-handle and slug from the moderated snapshot. Stale-index defense still consults the live workspace record (skipping cards that are no longer public or have been flagged).
- **Interactive `<mini-workspace>` embed on the workspace detail page.** The admin's browser captures the rendered SVG at approval time (via `compileWithContext` + the library's `generateSvg`) and POSTs it alongside the decision. The detail page embeds the frozen code + captured SVG into a `<mini-workspace>` so visitors get the same interactive viewer blog posts use today. Legacy approvals without `svg` fall back to the prior code-only render — no flag-day required.
- **Admin moderation card now renders the SVG preview.** Expanding "Review code" lazy-mounts a side-by-side preview (SVG render + source code, side-by-side at ≥700px, stacked below). The render is cached on the view, re-used on Approve so we don't double-compile. Approve without expand triggers an invisible background compile right before sending so capture still happens. Compile errors degrade gracefully to no-SVG.
- **`scripts/backfill-owner-handle.ts`** (`npm run backfill:owner-handle`): idempotent backfill that walks `approval:*` records, looks up each owner in D1, and patches the missing `ownerHandle`. Also rewrites `public:workspaces` to carry the field. Dry-run default; `--apply` to commit; `PRODUCTION_CONFIRM=1 ... --remote --apply` for production.
- **Seed dev queues for moderation UI demo.** `npm run seed:dev` now populates `queue:review` with 3 pending submissions (Alice Draft, Bob Kite, Dan Star) and `queue:rereview` with 2 drifted entries (Alice Circle, Bob Star). Pending entries also get a `pending` state row in D1; re-review entries don't (per Phase 3 design — queue membership alone signals re-review while effective state stays `approved`). Re-running the seed clears and re-populates the queues deterministically.
- **Tests**: 5 new tests in `tests/api/workspace-publication.test.ts` covering `ownerHandle` propagation through `publishApprovalToIndex`, legacy entries deserializing without `ownerHandle`, and `WorkspaceApproval` round-trip with `svg`. Publication tests now total **29**; full suite **2966 passing**.

#### Phase 4 — admin UI overhaul + queue refinements
- **Seed sample code corrected.** The four `.pathogen` snippets in `scripts/seed-dev-users.ts` now use the project's actual syntax (parens around `for (i in 0..N)`, `calc(…)` for math, mandatory trailing semicolons on expression statements, `TAU()` for full-turn). CLI-verified to compile.
- **Admin moderation UI rebuilt** with seven tabs (Pending review / Re-review / Approved / Featured / Rejected / Flagged workspaces / Flagged users). Each card carries a thumbnail (compile-on-demand inline SVG for queue entries; R2 thumbnail or letter-avatar placeholder otherwise), owner handle, and per-tab actions.
- **Review opens a modal with `<mini-workspace>` embed.** The old inline expand-the-card preview is gone. Clicking Review on any card opens a modal with the full mini-workspace component (code panel + rendered SVG, fullscreen-friendly). The cached SVG from compile is reused on Approve so we don't double-compile.
- **Scroll fix.** The admin view's host element now sets `height: 100%; overflow-y: auto` so long queues scroll properly when many cards stack.
- **State transitions exposed in UI.** New tab-aware actions:
  - **Approved / Featured tabs**: Review · Feature/Unfeature · Unpublish · Flag ws · Flag user
  - **Rejected tab**: Flag ws · Flag user (re-approval still happens via owner re-submission through `queue:review`)
  - **Featured tab**: Unfeature without unpublishing
- **New admin endpoints**: `GET /admin/queue/approved` (filtered to currently-public workspaces), `GET /admin/queue/featured`, `GET /admin/queue/rejected`. `POST /admin/unpublish/:id` (admin force-unpublish; appends `unpublished` state row + drops from public + featured indexes; approval record retained). `POST /admin/feature/:id` and `DELETE /admin/feature/:id` (feature/unfeature an approved workspace).
- **Approval records now carry `ownerHandle`** in the seed too, fixing the `@None` rendering when the seed admin viewed featured cards before the next backfill.
- **Approved listing filters to currently-public workspaces** — `isPublic && !flagged` — so admin-unpublished workspaces don't clutter the Approved tab. They remain in KV as approval records (recoverable) but aren't shown.

#### Phase 4 — admin UI bug fixes (round 2)
- **Tab counts now refresh in parallel on view load.** The view fetches every queue concurrently on first mount and after each mutating action, so the count next to every tab label is always accurate — previously the count for a tab stayed at zero until the admin clicked into it. State transitions (approve/reject/unpublish/feature/unfeature/flag) also kick off a background `Promise.all` refresh.
- **Fixed 404 on `/admin/queue/pending`.** The tab id is `pending` but the server endpoint is `/admin/queue/review` (the underlying KV key is `queue:review`). Added a `_queuePath()` translator on the client.
- **Review modal no longer hangs on "Compiling preview…".** The modal now tracks a discrete status (`idle / loading / ready / failed`) and renders three distinct states. On compile failure or missing source, the modal shows an error banner plus the source code so the admin can still review what was submitted and reject it with notes. The old `_modalSvg === null` path stayed perpetually in "Compiling…" — gone.
- **Approved/Featured Review now reads the frozen approval snapshot.** Added `GET /admin/approval/:id` (admin-gated) returning the full approval record (`code`, `svg`, `slug`, `ownerHandle`, …). The modal prefers `approval.svg` when present (instantly interactive), falls back to background compile against `approval.code`, and finally to the source-only/error view if even the code no longer parses. Legacy workspaces with pre-mandatory-semicolons syntax render their source so the admin can decide whether to unpublish or flag.
- **Fixed: every valid workspace previewed as "Compile failed".** The SVG-capture code referenced `window.SvgPathExtended.generateSvg`, but the tsup bundle's `globalName` is `PathogenLang`. `compilerWorker.compileWithContext` succeeded but the subsequent serialize call hit `undefined.generateSvg` and threw, which the catch silently cached as a failure. Switched to `window.PathogenLang.generateSvg` (matching `playground/services/compiler-worker.ts:153`) and added a separate warn when the global isn't present at all — easier to diagnose if a bundle drift recurs.

#### Phase 4 — admin modal rendering (round 3)
- **Fixed: mini-workspace preview collapsed into the upper-left of the modal.** The admin moderation view's modal CSS rule `.modal-body mini-workspace { display: block; }` overrode the component's own `:host { display: flex; flex-direction: column; }`. With block display, `flex: 1` on the internal content-area didn't grow, so the code + preview panels each shrunk to `mini-preview`'s 200px min-height. Removed the override and let mini-workspace use its own 60dvh sizing. After the fix, the diagnostic shows content-area at the full 571px (was 200px).
- **Fixed: empty-code submissions silently rendered as a blank preview.** A stale "Testing something out!" entry from earlier dev testing carried an empty `code` field. Compiling empty source produced a valid SVG with `<path d="" />`, which the modal happily displayed as an empty pane with no error. Now empty `code.trim()` short-circuits to the failed-state modal up-front, and `POST /workspace/:id/submit-for-review` rejects empty code with `400 Workspace has no code to review` so the queue can never accumulate non-renderable entries in the first place.
- **New diagnostic**: `scripts/debug-admin-modal.ts` — Puppeteer script that signs in as the seed admin, opens the moderation page, clicks the first Review button, and dumps the modal + mini-workspace + iframe internals (computed CSS, dimensions, theme-variable cascade). Re-runnable with `npx tsx scripts/debug-admin-modal.ts`; uses a disposable session token. Saved as a reproducer for the modal layout issues so future regressions surface immediately.

#### Phase 4 — simplified card actions + flagged-user badge
- **Tab actions trimmed to the minimum per the spec.** Each moderation card now shows exactly the actions needed to move the workspace between adjacent states — Review is no longer a button; clicking the thumbnail opens the review modal.
  - **Pending review**: Approve · Reject
  - **Re-review**: Approve · Reject
  - **Approved**: Pending review (requeue) · Feature
  - **Featured**: Unfeature
  - **Rejected**: Pending review (requeue) · Flag workspace
  - **Flagged workspaces**: Unflag (→ Rejected) · Flag user
  - **Flagged users**: Unflag user
- **"⚑ Flagged user" badge propagates everywhere.** Every queue listing endpoint now resolves `ownerFlagged` from the user record and surfaces it in the entry payload (Pending / Re-review / Approved / Featured / Rejected / Flagged-workspaces). Card titles render a red `⚑ Flagged user` badge whenever the owner is flagged — visible across every queue the workspace appears in.
- **`POST /admin/requeue/:id`** (new endpoint) — moves an Approved or Rejected workspace back into `queue:review`. Drops the workspace from `public:workspaces` + `featured:workspaces`, sets `isPublic: false`, pushes a fresh review queue entry with the current code as the frozen snapshot, and appends a `pending` state row attributed to the admin (with `internal_notes = "admin requeued for review"`). Rejects empty submissions with 400.
- **Unflag-workspace semantics changed.** Previously, `DELETE /admin/flag-workspace/:id` auto-restored to approved when an approval record existed. Per the simplified flow the action is now strictly "back to Rejected" — the workspace gains a fresh rejection record (internal note "Unflagged from flagged-workspaces queue."), an appended `rejected` state row, and stays off the public + featured indexes. Admin has to send it through Pending review to publish again.
- **Approved tab excludes Featured.** Cleaner disjoint sets — featured workspaces appear only in the Featured tab and admin doesn't see the same card in two places with different action buttons.
- **Rejected tab filters out currently-flagged workspaces.** Flagging a workspace from Rejected used to leave it on both lists; the listing now skips entries whose workspace record has `flagged: true` so the Flagged Workspaces tab is the only home for them while flagged.
- **`scripts/debug-admin-tabs.ts`** (new diagnostic) — Puppeteer walker that visits every moderation tab, captures the per-card action labels, and screenshots each into `/tmp/admin-tab-<id>.png`. Lets future spec changes be verified against expected action sets in one run.

#### Local dev — shared wrangler state
- **Fixed: `/explore` and `/featured` didn't reflect admin moderation actions in local dev.** Each `wrangler dev` process maintains its own miniflare KV/D1 store under its working dir's `.wrangler/state`. The two `dev:stack` workers (Pages on :3000, API on :8787) were running from different dirs, so admin writes on the API side never reached the Pages SSR reads. Production is unaffected — both projects bind to the same Cloudflare KV namespace by id.
- **Both `wrangler dev` calls now use `--persist-to=<repo>/.wrangler/state`.** Pages dev runs from the repo root and writes/reads there directly; API dev runs from `api/` and points at `../.wrangler/state`. The seed and backfill scripts now also pass `--persist-to=../.wrangler/state` on every `wrangler kv key` / `wrangler d1 execute` invocation so the CLI surface and the runtime share the same sqlite mirror.
- **`POST /admin/reconcile-indexes`** (new admin endpoint) — rebuilds `public:workspaces` + `featured:workspaces` from the canonical `approval:*` records. Useful when index drift accumulates from a long sequence of flag/unflag/unpublish/requeue operations. Idempotent.
- **`scripts/merge-wrangler-state.ts`** (`npm run merge:wrangler-state`) — one-shot tool that lifts `api/.wrangler/state` into the new shared `.wrangler/state` so existing dev data survives the path move. Dry-run by default; `--apply` to copy. After running this once + restarting `dev:stack`, both workers see the same state.
- **Thumbnail origin is now env-configured.** SSR pages (`/explore`, `/featured`, `/u/:handle`, `/u/:handle/:slug`) previously hardcoded `https://api.pathogen.studio/thumbnail/...` for every `<img src>`. In local dev that returned 404 because the workers run on `localhost:8787`. Added `env.API_BASE` to the Pages worker config (`[vars] API_BASE = "https://api.pathogen.studio"` in `wrangler.toml`, overridden to `http://localhost:8787` in `.dev.vars`). New `thumbnailUrl(env, id, size)` helper in `website/_worker.ts` reads the env var; the four hardcoded URLs in the SSR renderers now route through it. Admin moderation view's thumbnail rendering already uses the playground's `__PATHOGEN_API_BASE__` define; tightened the URL construction to handle trailing slashes cleanly.

#### Publishing UX polish
- **Removed the Visibility section from the New Workspace form.** Workspaces always start private; publishing happens later via the overflow menu on the Workspaces card or in the workspace breadcrumb. Cleaner create dialog, and the publish decision now happens on a workspace that already has code.
- **Unified labels to "Make public" / "Make private".** The workspace-breadcrumb overflow menu used to read "Submit for review" / "Unpublish workspace"; the landing-view card menu already used the cleaner phrasing. Both surfaces now match. The disabled "Pending review" / "Pending re-review" states stay where they were.
- **Toast on successful publish**: `Thank you for sharing your workspace.` (with the existing "We review public workspaces before they appear on Explore." follow-up as the body). Make-private also gets a brief confirmation toast.
- **Publishing now requires the workspace to compile.** New `playground/services/publish-precheck.ts` runs the workspace's code through `compilerWorker.compileWithContext` before issuing the `PUT /workspace/:id {isPublic:true}`. If the parser throws, or the compile produces no path data (empty SVG), the publish is blocked and the user sees a red toast explaining why ("Can't publish — workspace has compile errors"). Both the workspace breadcrumb and the landing-view card menu run the precheck. The API Worker can't enforce the same gate (the compiler bundle is ~9 MB, beyond the Workers size limit), so the client is the authority; the empty-code rejection in `submitWorkspaceForReview` stays as belt-and-suspenders for scripted/cURL bypasses.
- **Landing-view publish menu is feature-gated.** "Make Public" is hidden for users without `UserFeature.Publishing` (matches the breadcrumb). "Make Private" stays available unconditionally — opting out is always allowed.

#### Workspace detail page — always mini-workspace
- **`/u/:handle/:slug` now always renders the workspace as a `<mini-workspace>` embed.** Previously the page only used mini-workspace when the approval record had a pre-rendered `svg` field — legacy approvals (pre-Phase-4) fell back to a thumbnail-plus-source split view. The conditional is gone: the detail page always emits `<mini-workspace>` with the frozen `<code>` child plus the inline `<svg>` (when present) so visitors get the same interactive embed used in blog posts. mini-workspace.js is loaded unconditionally.
- **New `PUT /admin/approval/:id/svg`** (admin-only, 1 MB cap) — backfills `approval.svg` on an existing approval record.
- **Modal silently backfills `approval.svg`** for legacy approvals. When an admin opens the review modal on an Approved/Featured card and the approval lacks a pre-rendered SVG, the admin's browser compiles `approval.code`, renders the SVG, and POSTs it to `/admin/approval/:id/svg` while showing the modal. The next visit to `/u/<handle>/<slug>` for that workspace ships the live preview. Best-effort: PUT failures don't block the modal — just no backfill that round. Legacy approvals whose code no longer parses (e.g. pre-mandatory-semicolons syntax) stay code-only on the detail page until an owner updates the source.

#### Publication & Moderation (Phase 3)
- **Re-review on code drift**: `PUT /workspace/:id` on an approved workspace whose new code hash differs from `approval.codeHash` pushes a `queue:rereview` entry (idempotent on workspaceId — re-edits during re-review refresh the queue entry). No new state row is appended — the effective state stays `approved`, matching what visitors see on /explore. Workspace responses carry a separate `rereviewPending: boolean` flag (true when in the re-review queue) so the playground can render "Pending re-review" without lying about visibility state. `<app-breadcrumb>` reads `workspaceRereviewPending` and disables Unpublish during re-review.
- **Flagging endpoints**:
  - `POST /admin/flag-workspace/:id` — flips `workspace.flagged`, pushes to `queue:flagged-workspaces`, drops from public + featured, appends a `flagged` state row with internal notes. Approval record retained for restoration.
  - `DELETE /admin/flag-workspace/:id` — clears the flag and re-publishes from the approval record (restoring featured if `featuredAt` was set).
  - `POST /admin/flag-user/:id` — sets `users.flagged = 1` in D1, cascades through every approval the user owns to drop them from public + featured. Optional `internalNotes` body is stored in `users.flag_notes`.
  - `DELETE /admin/flag-user/:id` — clears the flag and restores every approval to public (and featured for `featuredAt` records), unless the workspace itself is independently flagged.
- **Listing endpoints**: `GET /admin/queue/rereview`, `GET /admin/queue/flagged-workspaces`, `GET /admin/queue/flagged-users`. All require `isAdminUser` (session) or the `?token=` fallback.
- **Admin UI**: `<admin-moderation-view>` extended with four tabs (Pending review / Re-review / Flagged workspaces / Flagged users), per-tab lazy-load on first visit, refresh button. Flagged tabs render with a single Unflag action. Approve handler now clears both the review queue and the re-review queue.
- **Workspace detail page**: SSR'd at `/u/:handle/:slug` in `website/_worker.ts`. Resolves the user by handle, scans approval records for `(userId, slug)`, then renders the frozen `approval.code` snapshot plus breadcrumb (`Explore › @handle › name`), description, thumbnail (with OG meta), and "Open in playground" link. Falls back to 404 when the approval is missing or the underlying workspace has been unpublished/flagged. Profile page (`/u/:handle`) cards now link to `/u/:handle/:slug` when a slug exists.
- **Workspace lifecycle cascades**: re-review queue is also cleared on workspace delete (alongside the Phase 2 review queue, approval, rejection, public-index and featured-list cleanup).
- **Tests**: 9 new tests in `tests/api/workspace-publication.test.ts` covering re-review queue idempotency, flag-queue helpers, `listApprovalsForUser`, the full flag-user cascade (drop + restore with featured preservation), and `findApprovalForUserAndSlug` per-user scoping. Total 24 publication tests; `MemoryD1` extended for the `users.flagged` UPDATE used by flag/unflag.
- **Profile-page defense**: `/u/:handle` stale-index check now also drops cards where `workspace.flagged === true`, even if the public-index entry somehow wasn't removed. Belt-and-suspenders against future cascade gaps.
- **Docs**: `docs/publishing.md` extended with the re-review behavior (auto-queue on edit, "Pending re-review" label, prior snapshot stays public) and the workspace detail page URL structure.

#### Publication & Moderation (Phase 2)
- Append-only state machine: `appendState` / `getEffectiveState` / `getStateHistory` over the `workspace_publication_states` D1 table (states: `unpublished`/`pending`/`approved`/`rejected`/`flagged`). The latest row for a workspace is the effective state.
- Frozen-snapshot review queue: `pushReviewQueue` / `getReviewQueueEntry` / `listReviewQueue` / `removeFromReviewQueue` in `website/api/moderation.ts`. Queue entries carry the code + hash + slug at submission time so admins approve exactly what was submitted, even if the live workspace is edited in the interim.
- Approval and rejection KV records (`approval:{id}` / `rejection:{id}`) with full audit metadata (`approvedByUserId`, `approvedAt`, `featuredAt`, `internalNotes`). Rejection notes are internal-only and never surfaced to the owner.
- Slug uniqueness per user: `pickUniqueSlugForUser` scans existing approvals and appends an `-id-prefix` suffix on collision so `/u/<handle>/<slug>` URLs always disambiguate.
- Public index: 100-entry cap, `approvedAt`-descending ordering, populated only by approvals via `publishApprovalToIndex` (legacy `addToPublicIndex` removed; `removeFromPublicIndex` kept for delete cascade).
- New API endpoints:
  - `POST /workspace/:id/submit-for-review` — owner-only, Publishing-gated; freezes a queue snapshot and appends a `pending` state row.
  - `GET /admin/queue/review` — admin-only (session or `?token=` fallback); returns frozen queue entries with owner handles resolved.
  - `POST /admin/review/:id` — admin-only; `decision: 'approve' | 'reject'`, optional `feature: bool`, optional `internalNotes`. Approve writes the snapshot to `approval:{id}`, appends `approved`, flips the workspace's `isPublic`, adds to the public index, and optionally features. Reject writes `rejection:{id}` with internal notes and appends `rejected`.
- `PUT /workspace/:id` now routes `isPublic` transitions through the moderation flow: true→false on an approved workspace appends `unpublished` and removes from the index; false→true triggers submission (queue + pending state) without flipping the workspace's public flag until approval.
- Workspace responses now include `publicationState` (derived from the latest state row). Listing, get, create, update, and submit all return it.
- `<admin-moderation-view>` SPA route at `/admin/moderation` gated by `UserFeature.AdminModeration`. Pending tab renders frozen-code cards with Approve / Reject (with internal-notes textarea) / Feature toggle. Re-review and Flagged tabs are placeholders for Phase 3.
- `docs/publishing.md` — user-facing reference covering submission, the review timeline, the 100-workspace cap, edits-after-approval behavior, and how the `/u/<handle>/<slug>` URL is constructed. Registered in `scripts/build-docs.ts` `DOC_FILES`.
- `scripts/backfill-publication-state.ts` (`npm run backfill:publication-state`): idempotent backfill that synthesizes approval records + `approved` state rows for pre-Phase-2 `isPublic:true` workspaces and rebuilds the public index. Dry-run by default; `--apply` to commit, `--remote` (with `PRODUCTION_CONFIRM=1`) to target production.
- 15 new unit tests in `tests/api/workspace-publication.test.ts` covering the state machine (append-only, latest wins, rejected→resubmitted), frozen-snapshot rule, slug uniqueness, public index cap + ordering, and approval/rejection round-trips. `MemoryD1` and `MemoryKV` helpers extended with `workspace_publication_states` and `.list()` support.

#### Phase 2 — state-aware UI + cleanup
- `workspacePublicationState` added to playground store; populated from `/workspace/:id` responses and threaded into `<app-breadcrumb>`. The Publish action now renders state-aware labels: "Submit for review" (unpublished/rejected), "Pending review" (disabled, pending), "Unpublish workspace" (approved). Owners see the same label after the API silently rejects them — preserves the silent-rejection contract.
- `seed:dev` now writes `approval:{id}` records and `approved` state rows for every seeded `isPublic:true` workspace, so a fresh dev DB is consistent with the Phase 2 flow without requiring a follow-up backfill.
- `backfill-publication-state.ts` enforces per-user slug uniqueness — pre-existing approval slugs are loaded once, in-progress writes also disambiguate against each other, and colliding entries get an `-id-prefix` suffix at synthesis time.
- `DELETE /workspace/:id` now cascades to moderation state: drops `approval:{id}` / `rejection:{id}`, removes from `queue:review`, `public:workspaces`, and `featured:workspaces`. State-history rows in D1 are retained (audit trail).

#### Publication & Moderation (Phase 1)
- New `0002_moderation.sql` D1 migration adds `users.flagged` + `users.flag_notes` columns and an append-only `workspace_publication_states` audit table (state ∈ `unpublished`/`pending`/`approved`/`rejected`/`flagged`). The state table is the source of truth for upcoming moderation workflows; Phase 1 lays the schema without writing to it yet.
- `UserFeature` enum (`Publishing`, `AdminModeration`) and server-side `computeUserFeatures` helper in `website/auth/features.ts`. `/me` and SSR (`window.__SSR_CURRENT_USER`) now carry a `features: UserFeature[]` array; clients gate UI on `hasFeature(user, UserFeature.Publishing)` instead of raw `verifiedAt` / `flagged` checks. The deny-list reason never reaches the client.
- `POST /workspace` and `PUT /workspace/:id` now reject `isPublic: true` transitions unless the caller has `UserFeature.Publishing` (verified email + not flagged + authenticated session, never an anonymous header).
- Playground gates: the "Make this workspace public" checkbox in `new-workspace-view` and the Publish menu item in `app-breadcrumb` are hidden unless the current user has the Publishing feature. Owners of an already-public workspace retain the Unpublish action regardless.
- `ADMIN_EMAILS` env-var-gated admin identity (`isAdminUser`). Admin membership is evaluated fresh from env on every request — no `is_admin` column, no DB-mediated privilege escalation vector.
- New `scripts/seed-dev-users.ts` (`npm run seed:dev`) seeds 10 mock users (admin, verified, unverified, flagged) with sample workspaces into the local dev D1 + KV. Idempotent (deletes seed-prefixed rows first), refuses to run with `PRODUCTION=1`.
- Backstop tests: `tests/auth/features.test.ts` pins the Publishing/AdminModeration deny-list rules across 11 cases (case-insensitive admin matching, multi-entry lists, pre-migration row tolerance).

## [0.8.0] - 2026-05-11 (pre-moderation)

Post-0.7.0 polish. Custom filter pipeline added with six constructors (Noise, Glow, Emboss, ElevationShadow, InnerShadow, Pixelate). Inspector population is now correct on every blog post; sitewide typography refresh; homepage and docs responsive cleanup.

### Added

#### Filters
- **`NoiseFilter()`** — five-preset (`Grain` / `Paper` / `Speckle` / `Static` / `Gradient`) custom filter with trailing-block configuration, per-property finite-number guards, deterministic seed derivation, and read-side property access for `id` / `style` / `scale` / `octaves` / `amount` / `monochrome` / `seed` / `blend` / `contrast` / `stitch`.
- **`GlowFilter()`** — outer halo or inner edge light selected via the `GlowMode` enum (`Outer` | `Inner`). Knobs: `color`, `radius`, `spread`, `opacity`.
- **`EmbossFilter()`** — `feSpecularLighting`-based bevel with named light parameters: `angle`, `elevation`, `depth`, `strength`, `shininess`, `lightColor`, `smooth`.
- **`ElevationShadowFilter()`** — Material-style three-layer depth shadow tuned by a single `elevation` knob (0–24); `color`, `direction`, `tightness` for fine control.
- **`InnerShadowFilter()`** — inset shadow (the capability native CSS `drop-shadow()` cannot express); `offsetX`, `offsetY`, `blur`, `color`, `opacity`.
- **`PixelateFilter(width, height, radius)`** — mosaic via `feFlood` + `feTile` + `feMorphology`. Positional canonical form; trailing-block form also supported.
- `BlendMode` enum — CSS blend-mode keywords as enum members (`Multiply`, `Screen`, `Overlay`, `ColorBurn`, `ColorDodge`, `HardLight`, `SoftLight`, `Darken`, `Lighten`, `Difference`, `Exclusion`, `Normal`).
- `GlowMode` enum — `Outer` and `Inner` selectors for `GlowFilter`.
- `NoiseFilterScale` enum — `Fine` / `Medium` / `Coarse` packaged as discoverable members (each evaluates to the same string value the scale write handler accepts, so the enum form and the bare-string form are equivalent).
- Filter values auto-wrap to `url(#id)` when assigned to the `filter` style property in a style block; reused via `let` binding (one `<filter>` def, many references); composable across layers via `GroupLayer` stacking.

#### Documentation
- New `docs/filters.md` reference page covering all six custom filters, the `BlendMode` and `GlowMode` enums, the per-filter primitive chains, and the auto-wrapping `filter:` style property.
- New blog series: ["Custom Filters in Pathogen: First-Class Visual Effects"](website/blog/custom-filters-pipeline.md) (Part 1) and ["The Full Filter Family: Glow, Emboss, Shadows, Pixelate"](website/blog/custom-filters-family.md) (Part 2), with 23 side-by-side parameter-sweep samples between them.

#### Compiler / CLI
- `data-layer-name="<layer>"` attribute on every layer-rendered element (path, group, **and every text sibling of a multi-text TextLayer**) in CLI mode — not just playground. Enables the blog mini-workspace inspector to toggle every element of a multi-text layer in one query (`[data-layer-name="X"]`). CLI also keeps `id` on the first sibling for backward compat with consumers that resolve cross-references by id-fragment.
- BBWP server (`src/cli.ts`) gained directory-aware import resolution (extensionless paths, 308 redirects to `<path>/` for index files, `.ts → .js` on-the-fly transpilation) so the GPU render pipeline can resolve relative imports without bundling. Closes a latent regression that broke `--render-gpu` for any sample using mesh / freeform / conic / topo gradients.
- `src/render/build-tree.ts` now forwards `useImageGradients` and `gpuGradientUrls` through to `buildDefs`. Previously dropped silently, so GPU-rendered BBWPs were emitting CLI-fallback flat-color rects for non-linear gradients.
- `scripts/compile-bbwp.ts` mw.html template now references `public/components/...` (the actual layout) instead of the broken `public/pathogen/components/...` path. Every previously generated BBWP mw.html had 404'd script tags; new BBWPs load mini-workspace + theme-toggle correctly.

#### Homepage
- Dynamic version eyebrow ("built on Pathogen v{version}") that codegens from `package.json` at build time. Aligns the displayed VS Code extension name with the published marketplace handle.

### Changed

#### Typography
- DM Serif Display headings sitewide (homepage, blog, docs) — replaces the previous mixed heading stack with a single editorial display face.

#### Docs
- Sidebar background made transparent so the page backplate (grain + halos) reads through.
- Horizontal page scroll locked; wide content (column text, tables) capped at the column width with internal scroll, so the page no longer drifts sideways on long lines.

#### Tooling
- `npm` workspaces array scoped to `packages/pathogen-language-server` only (was `packages/*`). The previous glob registered `packages/vscode-pathogen` as a workspace member with the same `"name": "pathogen-lang"` as the root, producing a duplicate-version lock-file entry that failed Cloudflare Pages' `npm ci`. The VS Code extension is now installed via `cd packages/vscode-pathogen && npm install`.

### Fixed

#### Blog mini-workspace inspector
- **Inspector panels (Layers / Palette / CSS Variables) now populate on every blog post.** Mini-workspaces read inspector data from a `<script id="pathogen-metadata">` block baked into each pre-compiled `.svg`. The block is emitted only when the CLI is invoked with `--include-metadata`, which the canonical `npm run compile:samples` script passes but the manual `npx tsx src/cli.ts …` recipe (previously documented in `website/blog/CLAUDE.md`) did not. Seven blog posts (Clifford Attractor, several gradient and text posts) shipped SVGs without metadata; all newly compiled samples now include it. `website/blog/CLAUDE.md` updated to recommend `npm run compile:samples` and warn against the hand-rolled command.
- **Toggling a multi-text TextLayer now hides every text element, not just the first.** Pre-fix, only the first sibling carried `id="<layer>"` and the inspector's `[id]` query matched one element of N. Fixed by emitting `data-layer-name` on every sibling (newly compiled SVGs) plus a sibling-walk fallback in `mini-preview.setLayerVisibility` (pre-existing SVGs whose `.pathogen` sources can't currently be re-compiled).
- **Layer-toggle handler now reaches the compiled SVG.** The post-0.7.0 sandboxed-iframe migration (commit `354c4b9`) moved the SVG into the iframe document, but `mini-workspace.ts` was still querying `preview.shadowRoot` — a path that returned `null` after the migration, so toggles silently no-op'd. New `mini-preview.setLayerVisibility(name, visible)` method forwards the toggle into the iframe document, mirroring the existing `setCssVar` pattern, with a pending-toggle buffer for events that arrive before the iframe finishes parsing.

#### Renderer
- **Serializer no longer leaks `<__text-siblings__>` into output when a multi-text TextLayer is nested inside a GroupLayer.** The synthetic wrapper was unwrapped at top-level but not in `serializeBlockChild`'s recursive path. Nested TextLayers (e.g. the Clifford Attractor `concept` group containing `labels` and `formula`) serialized with literal `<__text-siblings__>` tags that browsers treated as unknown elements, silently dropping every wrapped `<text>`. Two regression tests added in `tests/render/serialize.test.ts`.

#### Homepage
- Mobile-responsive pass: nav grid overflow fixed; six showcase tiles, three tool cards, and the latest-blog card all reflow under 768px without horizontal scroll.

### Development
- `--include-metadata` documented in `pathogen-lang --help`; behavior unchanged (still off by default — the security contract in `tests/security/compiler-emission.test.ts` forbids any `<script>` in default compiler output).
- `tests/render-snapshots.test.ts` fixtures updated to reflect the new `data-layer-name` attribute (intentional API addition; not a refactor regression).
- All ~67 blog sample SVGs across post1–post16 + post22–post23 regenerated via `npm run compile:samples -- --force`. GPU-rendered samples in post2/3/4/5/24 still error in local Puppeteer with `Waiting failed: 10000ms exceeded`; their existing committed SVGs work via the inspector's legacy fallback path.

## [0.7.0] - 2026-05-09

A platform release. Pathogen now lives at `pathogen.studio` — its own
domain, its own brand, its own two-project Cloudflare architecture
(Pages for the site, Workers for the API). The companion repo was
renamed to `pathogen-lang` to match. The `/pathogen/` URL prefix that
used to scope the SPA under `pedestal.design/pathogen/...` is gone;
URLs are now apex-relative (`pathogen.studio/`, `/workspaces`, `/blog`).
Old URLs 301 to their new locations.

### Added

#### Auth
- Passwordless email-OTP accounts via Cloudflare Email Sending + D1 (commit `d4faf4a`).
- Session cookie is `Domain=.pathogen.studio` so the same login works on `pathogen.studio` (Pages) and `api.pathogen.studio` (API Worker) without a token-auth refactor.
- SSR seeds `window.__SSR_CURRENT_USER` on every server-rendered page so the account chip renders signed-in on first paint without a client-side fetch.
- `/auth/start` rate-limit: per-email + per-IP counters in KV.
- Public profile pages (`/u/:handle`).

#### Marketing site
- Atmospheric homepage at `pathogen.studio/` — code-and-render hero, three tool cards (GitHub / CLI / VS Code), latest-blog card, six showcase tiles wired to real Pathogen-rendered SVGs from the blog samples directory.
- "Pathogen Studio" rebrand — Baumans wordmark with lavender-gradient "Studio", DM Serif Display headings, Inconsolata mono code, atmospheric grain + halos backplate. Single-CTA-per-view contract.
- Top-nav redesign with anti-shift Grid layout, glassy tab pills, Material-icons sprite for overflow menu.
- Sign-in modal + claim-anonymous-workspaces flow.

#### API Worker (`api/`)
- New Cloudflare Workers project at `api.pathogen.studio` hosting every `/api/*` endpoint (`/auth/*`, `/me`, `/u/:handle`, `/workspaces`, `/workspace/:id`, `/preferences`, `/thumbnail/*`, `/admin/*`).
- `[[send_email]]` binding declared in version-controlled `api/wrangler.toml` (Pages projects don't accept this binding — that constraint drove the split).
- Origin-allowlist CORS with credentials (`pathogen.studio`, `www.pathogen.studio`, `localhost:3000`); wildcard `*` was incompatible with credentialed cookie auth.
- GitHub Action (`.github/workflows/deploy-api.yml`) auto-deploys the Worker on `git push` when `api/`, `website/api/`, or `website/auth/` change.

#### Tooling
- `scripts/migrate-anonymous-workspaces.ts` — one-off (now committed) for re-keying workspaces from anonymous browser IDs to an authenticated user.
- `scripts/build-website.ts` codegens `playground/utils/version.ts` from `package.json` so the displayed `built on Pathogen v{version}` subtitle stays in sync with releases.
- `scripts/verify-nav-stability.ts` extended to cover the new prefix-less URLs.
- `npm run dev:stack` runs both wranglers in parallel (Pages :3000, API :8787).
- `concurrently` dev-dep for the parallel-wrangler script.

### Changed

#### Domain + URL routing
- **Site moved**: `pedestal.design/pathogen/...` → `pathogen.studio/...`. Pages custom domain attached.
- **API moved**: `pedestal.design/pathogen/api/...` → `api.pathogen.studio/...`. The Pages worker no longer serves API traffic.
- **`/pathogen/` URL prefix dropped**. URLs are now apex-relative — `pathogen.studio/workspaces`, `pathogen.studio/blog/clifford-attractor`, `pathogen.studio/docs`. The old prefix path 301-redirects to its new location for backward compatibility with bookmarks and external links.
- SPA `BASE_PATH` is now `''` (was `/pathogen`). All internal navigation, top-nav tabs, and SSR-emitted hrefs use prefix-less paths. Build output writes directly to `public/` (was `public/pathogen/`).
- SPA shell renamed to `public/spa.html` so it doesn't collide with the SSR-rendered apex (`/index.html`).
- SPA `API_BASE` defaults to `https://api.pathogen.studio` at build time; override via `PATHOGEN_API_BASE` env var for local dev. All SPA fetches use `credentials: 'include'`.
- Canonical URLs, sitemap.xml, robots.txt, schema.org JSON-LD, og:url tags all reference `https://pathogen.studio` (no `/pathogen/` prefix).

#### Cloudflare config
- Pages `wrangler.toml` shrunk: drops THUMBNAILS R2 binding (only the API Worker reads/writes thumbnails now), drops email-related env vars (live in `api/wrangler.toml` instead). Keeps WORKSPACES (KV, read-only for SSR) and USERS_DB (D1, read-only for `getSsrUser`).
- All Cloudflare bindings now version-controlled in two `wrangler.toml` files (root for Pages, `/api/wrangler.toml` for Workers). No dashboard-managed config.

#### Repo + branding
- GitHub repo renamed `svg-path-extended` → `pathogen-lang`.
- npm package renamed `svg-path-extended` → `pathogen-lang`. Verified unpublished (`npm view` returned 404 for both names) so no consumers were affected. CLI binary now exposes both `pathogen` (short, daily ergonomics) and `pathogen-lang` (full, matches package name) as aliases — the legacy `svg-path-extended` binary entry was removed.
- Browser global `window.SvgPathExtended` renamed `window.PathogenLang`. Internal-only — set via `tsup.config.ts` `globalName`; no external consumers.
- CF resource names (`svg-path-extended` Pages project, `svg-path-extended-thumbnails` R2 buckets, `svg-path-extended-users` D1 database) intentionally **kept** — those are independent identifiers and renaming would require resource recreation + data migration.
- README title updated to `pathogen-lang` with a description that names the npm package.
- Visible "built on svg-path-extended v1.0" subtitle in nav header + homepage footer changed to "built on Pathogen v{version}", with `{version}` codegenned from `package.json`.
- Default playground welcome comment ("Welcome to svg-path-extended!") updated to "Welcome to Pathogen!".

#### Compiler / language services
(Older changes since the previous CHANGELOG entry — these landed before the API split:)
- @font directive: surface fetch failures + uncover errors masked by diagnostics (commit `bff7fef`).
- Color literals: support modern CSS L4 forms (`oklch(L% C H)` etc) with source-located errors (commit `6e9a7b3`).
- Boolean operations: §2.13–2.16 fixes for shared-edge disambiguation, contour chain ordering, U-bowl notch, RW-l-50 bowl-as-disk (commits `a3d29da` through `220d0fa`).
- Various boolean-ops audit closes (Class B/C/D, O3–O6, PF-A-60).

### Fixed

- Workspace migration: 50 workspaces stranded under anonymous browser IDs after the auth migration are now re-keyable to an authenticated user via the new migration script.
- SSR-side cookie reading (`getSsrUser`): correctly extends `SsrUser` with `id` + `email` so the seeded `window.__SSR_CURRENT_USER` matches the SPA's `CurrentUser` type.
- `wrangler.toml` `[[send_email]]` block was rejected by CF Pages CI — resolved by moving the binding to the new Workers project's `wrangler.toml` (commit `bad0b93`).

### Removed

- Pedestal-Design apex landing page (`website/index.html`) — the Pages worker now SSRs the apex directly via `renderHomepage()`.
- Pages worker's `apiHandlers` + `handleApiRequest` + wildcard CORS — moved to the API Worker. The Pages worker is now SSR + static-fallback only; old `/pathogen/api/*` URLs return 410 with a hint pointing at `api.pathogen.studio`.

## [0.7.0] - 2026-04-10

### Added

#### Core
- Spread operator (`...`) and destructuring (array `[a, b, ...rest]`, object `{ x, y: alias, ...rest }`) in let declarations and for-each loops.
- Object merge (`<<`) operator for ObjectValue types.
- Multi-param trailing blocks for `.reduce()` and `.mapSlice()`.
- `squareGrid()`, `triangleGrid()`, and `hexagonGrid()` stdlib functions for grid-based pattern generation.
- `generateSvg()` exported from library — shared SVG document assembly used by CLI and VS Code preview.

#### Parser
- **Lezer migration complete** — Lezer is now the sole parser (Parsimmon fully removed). 213-line grammar replaces 1,558 lines of Parsimmon code.
- Mandatory semicolons on expression statements (function calls, assignments, let, return); block statements (for, if, fn, apply) do not require them.
- Optional trailing semicolons on text and tspan statements.
- Comments preserved in AST (top-level and block bodies) for formatter round-tripping.
- Fix: object literal property values now correctly parse function calls, method chains, and member access (previously dropped to NullLiteral).

#### Language Services
- **Leading-character completion triggers** — typing `@`, `&`, `$`, or `${` no longer dead-ends in a parse error. The completion menu now offers contextual snippets:
  - `@` / `@f` / `@font` at statement start → `@font "Name" weight;` directive and `@{ }` PathBlock snippets.
  - `@` and `&` in expression position (after `=`, `(`, `,`, etc.) → `@{ }` PathBlock and `&{ }` TextBlock.
  - `&` at statement start → `&{ }` TextBlock.
  - `$` at statement start → `let`, `PathLayer`, `TextLayer` declaration snippets.
  - `$` in expression position → `${ }` style-block snippet.
  - `$` or `${` inside a backtick template literal → `${expr}` interpolation snippet.
  - Fix: backtick interpolations were misclassified as style blocks and offered CSS property completions; now the engine distinguishes the two contexts.
- **Completion engine rewrite** — generated from TypeScript API declarations via ts-morph instead of hand-maintained static data.
  - All 12 enums with 42 members now have completions.
  - 79 stdlib/constructor completions with accurate signatures.
  - 14 type member sets (93→118 total members) including Color instance (21 members), BoundingBox, and all layer types with `apply` method.
  - Type inference: Color constructors, hex literals, `layer()`, stdlib path functions, method return types (boundingBox→BBox, get→Point, lighten→Color), assignment propagation, map/loop callback parameters, object literal properties.
- **Formatter** — AST-based code formatter implementing the Pathogen style guide.
  - Always multi-line: arrays, objects, style blocks, enums, path blocks, text blocks, apply blocks.
  - Trailing commas on collections. One item per line.
  - Function call/def wrapping (5+ args, 4+ with complex args). Method chain wrapping (3+ steps).
  - Trailing block formatting with gradient stop column alignment.
  - Comment preservation through round-trips.
  - Range formatting and on-type formatting (auto-indent after `{`).
  - Lezer fallback for formatting code with missing semicolons.
  - Preserves trailing newline at end of file.
  - Semicolons on function calls and method calls in PathCommand context.
- **Diagnostics** — contextual Lezer error messages with 20+ specific patterns. Server-side debouncing (200ms default, 500ms mid-expression). Better message for incomplete member access (`bg.` → "Expected property or method name after 'bg.'"). Map/reduce callback errors include iteration index.
- **Semantic highlighting** — constructor types, enum names/members, SVG path commands classified via semantic tokens. All classification sets derived from generated data (no hardcoded lists).
- **Code actions** — extract variable, extract function, inline variable refactoring. Missing semicolon and typo suggestion quick fixes.
- **Code lens** — reference counts above variable, function, and enum declarations.
- **Inlay hints** — expanded type inference for Color, gradients, Mask, ClipPath, method returns, StyleBlockLiteral, merge operator.

#### VS Code Extension
- **Language server activation** — the extension now activates and runs all 16 language server features from installed .vsix packages.
- **Live preview panel** — compiles Pathogen source to SVG in real-time via bundled IIFE compiler.
  - Pan/zoom with navigator minimap.
  - Layer inspector with visibility toggles, color swatches, type badges.
  - CSS variable color pickers with live recompilation.
  - Color palette showing all colors across layers.
  - Recompile button (re-roll random values) and reset button.
  - ViewBox detection from source comments.
- **TextMate grammar** — constructor keyword highlighting (LinearGradient, Color, Point, etc.), trailing block pipe-param syntax (`{|g| ...}`).
- **Snippets** — 29 total (up from 18): gradients, Color, textblock, styleblock, Point, CSSVar, viewBox, new file template.
- **Build pipeline** — `npm run build:vscode:install` builds and installs the complete .vsix with all dependencies bundled.
- **Workspace integration** — captures workspace root, task definitions, problem matcher for CLI errors.

#### Playground
- Inspector panel with stacked layers, palette, and CSS variable panels.
- Completion UX fix — error panel no longer covers completion popups (z-index override + longer debounce during member access).
- Error panel badge showing error count.
- Auto-balanced brackets and quotes — typing `(`, `[`, `{`, `"`, `'`, or `` ` `` now inserts the matching closer, so a stray opener no longer cascades into a chain of "missing token" parse errors.

#### Documentation
- Formatter style guide and 25-question formatting questionnaire.
- 10-phase VS Code developer experience roadmap.
- Deduplication audit proposal for language-services layer.
- Cross-system feature lifecycle documentation.
- Quality standard added to project CLAUDE.md.
- Grid functions blog post with interactive demos.
- Chained Bézier splines and heading/turn blog posts.
- Radial bar chart blog post.
- VS Code developer experience blog post with hero screenshot and architecture diagram.

### Fixed

#### Core
- Object literal property values dropping function calls — `{ y: randomRange(calc(...), calc(...)) }` was parsed as NullLiteral. Fixed by using `buildExpressionWithPostfix()` for property values.
- Map/reduce error messages now include iteration index and callback line number.
- Boolean XOR diagonal artifacts with arc-heavy paths.

#### VS Code Extension
- Preview panel white screen on initial open — captured editor reference before panel creation, use `preserveFocus: true`.
- CSS variable panel losing variables after color override — scan original source instead of compiled result.
- Missing transitive dependencies (semver, minimatch, brace-expansion, balanced-match, concat-map) added to build script.
- Removed non-functional preview command (re-added with working implementation).
- Language server type shim updated for all new exports.

#### Playground
- Uncommitted playground changes from prior sessions pushed to production.

### Changed

#### Development
- Lezer is sole parser — Parsimmon fully removed.
- Completion data generated from TypeScript API declarations instead of hand-maintained.
- Semantic token classification derived from generated data (TYPE_MEMBERS, ENUM_MEMBER_MAP, NAMESPACE_MEMBERS, PATH_COMMAND_HOVER) instead of hardcoded sets.
- VS Code extension CLAUDE.md updated with readiness status and development lifecycle.
- Quality standard: no placeholders in shipped code, end-to-end verification mandatory, be honest about readiness.

## [0.7.0] - 2026-03-21

### Added

#### Core
- PathBlock extensions: `drawTo(x, y)` convenience method, chamfers (symmetric, asymmetric, per-vertex corner beveling), fillets (circular arc rounding, elliptical arc rounding with optional rotation), and boolean operations (curve-preserving union, difference, intersection, xor).
- Color literals: bare hex (`#cc0000`, `#f00`, `#cc000080`, `#f008`), CSS color function literals (`rgb`, `hsl`, `oklch`, `hwb`, `lab`, `lch`, `oklab`), and percent suffix (`20%` → `0.2`) disambiguated from modulus by spacing.
- Booleans: `true`/`false` keywords as semantic subtypes of number, displaying as `"true"`/`"false"` in `log()` and template literals. Comparisons, logical ops, `has()`, `empty()`, `includes()` now return `BooleanValue`.
- Built-in enums: `Easing`, `Interpolation`, `SpreadMethod`, `GradientUnits`, `Direction`, `ConicSpread`, `InnerFill`, `TopoMethod` with dot notation access (e.g., `Easing.Smoothstep`).
- User-defined enums: `enum Name { Member, Member = value }` with auto-valued (lowercase string) and explicit typed values (string, number, angle, color, boolean).
- Font integration: `@font` directive for declarative font loading and `PathBlock.fromGlyph()` for converting text to manipulable path geometry via opentype.js.
- `TextBlock.toPathBlock()` for flattening text glyph outlines into a single PathBlock, removing font dependency at SVG render time.
- `TextBlock.toCodeSnippetBlock()` for generating syntax-highlighted code snippets as a GroupLayer with Pathogen-aware token coloring.
- `.intersects()` and `.intersectionPoints()` on PathBlock and ProjectedPath, mirroring the TextBlock intersection API.
- `heading(angle)` and `turn(delta)` for tangent context control — enables tangent-dependent functions immediately after `M` without workarounds.
- `cubicSpline`, `quadSpline`, `clippedQuadSpline` as stdlib functions (moved from userland definitions).
- `PolarVector(angle, distance)` value type with `turn()`, `scale()`, `mirror()` methods and `polarCubicBezier` stdlib function.
- Array `.map` with block syntax (`{|param| body}`) and `.slice` with inclusive end indexes and negative index support.
- `Point.offset(other)` method returning `{dx, dy}` vector for calculating component-wise displacement between points.
- `--print-logs` CLI flag to dump `log()` output to stderr and `--log-file=<path>` to write structured `LogEntry[]` as JSON.

#### Playground
- Consolidated inspector panel with stacked layers, palette, and CSS vars in a 2:3:1 flex layout.
- GroupLayer expand/collapse with chevron toggle and full-row click targets.
- Button bar in breadcrumb: Annotated/Console/Inspector as unified toggle group.
- RadialGradient interactive examples in blog post with SVG CDATA fix.
- Mobile inspector as fixed bottom drawer at 60vh.

#### Documentation
- PathBlock Extensions blog series (4 parts): introduction, parametric sampling, fillets & chamfers, boolean operations.
- Color Literals blog post with 6 interactive mini-workspace demos.
- TextBlock & Font Integration blog series (2 parts): measure-first text, glyph extraction with `PathBlock.fromGlyph()`.
- Published 6 previously unpublished doc files: textblock, color, gradients, cssvar, masks, objects.
- Font Integration section added to path-blocks.md.
- Heading/turn and chained bezier spline documentation with visual demos.
- PolarVector documentation and demo.

### Fixed

#### Core
- Boolean assembly artifacts on overlapping curved paths — replaced greedy closest-endpoint matching with Weiler-Atherton style ring traversal using original path ordering and explicit intersection links.
- Multi-subpath relative move compounding in `commandsToRelativeD` — after `z`, relative `m` deltas were computed from wrong start point, cascading holes in chained boolean operations.
- Scientific notation parsing in `parseAndTrackPathString` — numbers like `1.83e-15` from stdlib functions were split incorrectly.
- CLI tspan rendering now outputs style attributes on `<tspan>` elements.
- CLI `@font` path resolution: font paths now resolve relative to the source file, not cwd.
- opentype.js ESM loading: async initializer using dynamic `import()` with `require()` fallback for vitest compatibility.

#### Playground
- CSS 404s and CodeMirror error highlight crash.
- Inherited GPU gradient stops: resolve stops from parent for rasterized gradient types (conic, mesh, freeform, topo) since they can't use SVG `xlink:href`.
- Mini-workspace default background changed from white to transparent.
- "Open in Playground" URL length limits — replaced URL state param with localStorage.
- Navigator now walks all descendants to find paths inside `<g>` groups.

#### Deployment
- Cloudflare Pages build: downgrade `@eslint/js` from v10 to v9 to resolve peer dependency conflict with eslint 9 — blocked 13 deployments since Mar 9.

### Changed

#### Development
- TypeScript & ESLint hardening: stricter `tsconfig` options, `eslint-config-airbnb-extended`, Prettier formatting, `~50` evaluator interfaces extracted to `evaluator/types.ts`.
- Playground and website worker fully migrated from JavaScript to TypeScript.
- Test infrastructure: SVG path parser, custom Vitest matchers (`toMatchSVGPath`, `toContainSVGCommands`, `toHaveSVGCommandCount`, `toClosePath`), and `~47` weak assertions remediated across 6 test files.
- Project agents added for code review, content review, and test running.
- Blogging playbook and website guidelines reorganized; Instructional Designer/Writer added as 4th review persona.
- Text collision debugging guideline; agentic review now required before committing new features.
- Removed old `.js` utility files replaced by TypeScript migration.
- Gitignored `tests/tmp/` and `website/bbwp/` render artifacts.

## [0.7.0] - 2026-03-08

### Added

#### Core
- First-class `Color` type with OKLCH color space, harmony generation (`complement`, `triad`, `tetrad`, `analogous`, `splitComplement`), palette generation (`tints`, `shades`, `tones`), contrast utilities (`contrastRatio`, `wcagCompliant`, `accessiblePair`), and component access (`hue`, `chroma`, `lightness`, `alpha`).
- `CSSVar()` constructor for referencing CSS custom properties with `var()` output and OKLCh fallback extraction.
- CSS relative color syntax for CSSVar-backed Colors — `Color(cssvar, 'oklch(from var(--x) l c h / 0.5)')`.
- CSS `@property` declarations via `CSSVar.register()` with type, initial value, and inheritance control.
- `Color.lightDark(light, dark)` for automatic light/dark mode color switching.
- Native SVG gradient support: `LinearGradient()`, `RadialGradient()`, `ConicGradient()` constructors with trailing-block stop definitions.
- Gradient interpolation modes (`srgb`, `oklch`) and stepped interpolation via `.steps`.
- Pattern paint server: `Pattern()` constructor with embedded path drawing.
- Conic gradient `innerRadius` property for smooth center plateau effects (WebGPU-only rendering) with configurable `innerFill` (`'transparent'` default, `'center'`, or `Color(...)`).
- Conic gradient features: partial sweep (`from`/`to` angles), `direction` (`cw`/`ccw`), `spread` modes (`clamp`/`repeat`/`transparent`).
- Gradient `.inherit(newId)` for creating child gradients that reference parents via SVG `href`.
- CSS custom property (`--var`) output from gradients with OKLCh fallback extraction.
- MeshGradient with bilinear interpolation over control point grids and FreeformGradient with IDW (inverse distance weighting) for scattered color points.
- TopoGradient: topological elevation gradients with distance-based SDF interpolation. Contours defined via `g.contour(path, elevation, color)`. Supports easing modes (`linear`, `smoothstep`, `ease-in`, `ease-out`, `ease-in-out`), `baseColor`, and `oklch` interpolation.
- Laplace solver for TopoGradient (`method = 'laplace'`) — solves ∇²h = 0 via Jacobi iteration for smooth elevation fields. `iterations` property (default 200, range 1–2000).
- GroupLayer for SVG `<g>` element composition with `.append()`, max nesting depth of 10, and circular reference detection.
- Transform convenience properties (`translate-x`, `translate-y`, `translate`, `scale-x`, `scale-y`, `scale`, `rotate`) on PathLayer, GroupLayer, and TextLayer style blocks.
- First-class `Mask()` and `ClipPath()` constructors for SVG masking and clipping.
- `SVGDocumentFragment()` for injecting arbitrary SVG content (filters, markers, etc.).
- String type with `length`, `empty()`, index access, `split()`, `append()`, `prepend()`, `includes()`, and `slice()`.
- First-class `Point` type with `x`/`y` properties and geometric methods: `translate()`, `polarTranslate()`, `midpoint()`, `lerp()`, `rotate()`, `distanceTo()`, `angleTo()`.
- Objects with key-value literals, property access, `length`, `has()`, iteration, and `Object.keys()`/`values()`/`entries()`/`delete()` namespace methods.
- Path Blocks (`@{ ... }`) — reusable path data with `draw()`, `project()`, parametric sampling (`get`, `tangent`, `normal`, `partition`), transforms (`reverse`, `boundingBox`, `offset`, `mirror`, `rotateAtVertexIndex`, `scale`), properties (`length`, `vertices`, `subPathCount`, `subPathCommands`, `startPoint`, `endPoint`), and `<<` concatenation.
- `partition` `t` property and `subPath()` method on PathBlocks.
- `Cycler(array, shuffle?)` stdlib function for deterministic round-robin cycling with `.pick()` and `.length`.
- Matrix transforms (`translate`, `rotate`, `scale`) on layer contexts with `set()`/`reset()` and property access.
- Dynamic layer constructors — `PathLayer` and `TextLayer` names can be expressions.
- Universal tangent tracking for all SVG path commands.
- Line and column numbers in runtime error messages, including method calls.
- Void function call support (functions that return no value).
- Improved missing semicolon error diagnostics with targeted suggestions.
- `--render-gpu` CLI flag for headless browser GPU gradient rendering via Puppeteer.

#### Playground
- WebGPU rendering pipeline for conic gradients with WGSL fragment shader, LRU texture cache (32 entries), and Canvas 2D fallback.
- GPU gradient service with pre-rendering between compilation and DOM update, staleness re-checks, and automatic cache invalidation.
- WebGPU rendering pipelines for MeshGradient (bilinear shader) and FreeformGradient (IDW shader).
- WebGPU WGSL shader for topo gradients (ray-cast containment, SDF distance interpolation, easing, OKLab color blending) with Canvas 2D fallback.
- WebGPU compute shader pipeline for Laplace solver (init + N Jacobi iterations + render in single GPU submission) with Canvas 2D fallback using 4× downscale and bilinear upsampling.
- SVG path parser utility (`flattenToSegments`) for converting d-strings to GPU-ready line segment arrays.
- GroupLayer nesting support in layers panel with recursive visibility toggling.
- CSS custom property panel for gradients with OKLCh/CSSVar warnings.
- OKLCH color picker, palette panel, and CSS var panel for the Color system.
- Floating error panel with Copy Debug Info capture.
- Scroll padding so error panel doesn't block bottom code lines.
- Autocompletion for Cycler, PathBlock, ProjectedPath, Object types, `mpi()`, `null`, and `Object` namespace methods with `pathblock` snippet template.
- Line/column error highlighting in the code editor.
- SEO-friendly static pages with JSON-LD structured data, breadcrumbs, semantic HTML, and theme toggle component.
- Extended pan clamp to allow 1/3 viewport over-pan and panning down to 50% zoom.
- `mini-workspace` and `mini-preview` Web Components for interactive blog post embeds with code toggle.
- BBWP compilation pipeline (`npm run compile:bbwp`) for archived render artifacts with auto GPU/CPU detection.

#### Documentation
- Gradient blog series (5 posts): linear/radial, conic, mesh/freeform, topological, and pipeline infrastructure.
- Annotated TopoGradient schematics — 3 samples with side-by-side rendered gradients and contour map diagrams (paint chips, elevation labels, leader lines).
- 20 blog samples for gradient posts (post1–post4) including easing modes, method comparisons, terrain maps, crystal formations, and organic contours.
- Gradients documentation covering all gradient types, Pattern, inheritance, interpolation, `innerRadius`/`innerFill`, and rendering implementation.
- TopoGradient documentation with examples (terrain, rings, peaks, Laplace solver).
- Path Blocks documentation covering definition, drawing, projection, parametric sampling, and transforms.
- Blog post: *Reactive Color in SVG* — interactive Color system demos.
- Blog post: *SEO Pages and Cloudflare Workers Routing*.
- Single-page markdown docs for AI/LLM consumption.
- `Content-Signal` directive added to `robots.txt`.

### Fixed

#### Core
- Array trailing commas and for-in loop destructuring.
- Context-aware functions emitting absolute commands inside PathBlocks.
- XML attribute injection vulnerability in CLI SVG output.

#### Playground
- Style block syntax in layer autocomplete and TextLayer widget.
- Autosave data loss when navigating away from workspace.
- Dark mode link contrast in blog and docs views.
- Mobile scroll cutoff in blog and blog post views.
- Workspace loading failure when nano ID contains hyphens.
- Nano ID generating "undefined" in workspace IDs.
- Blog static page regressions (breadcrumb, code styling, reactive-svg).

### Changed

#### Playground
- Conic gradient rendering moved from inline Canvas 2D to GPU gradient service with WebGPU primary path and Canvas 2D fallback.
- Cmd/Ctrl+S now saves immediately instead of exporting.
- Thumbnail-updated event dispatched on workspace exit.

## [0.7.0] - 2026-02-16

### Added

#### Core
- Multi-layer support — `path` layers for SVG paths and `text` layers for text elements with template literals.
- Style blocks as first-class values with merge (`+`), property access (`.fill`), and per-element inline styles.
- Arrays and `null` as first-class data types with `len()`, `push()`, `map()`, `filter()`, `reduce()`, `join()`, index access, and spread.
- `for`/`if`/`let` control flow inside text blocks.
- Radians-based text/tspan rotation (converted to degrees at render time).

#### Playground
- Thumbnail system — R2-backed storage, crop modal, landing page thumbnails, admin backfill view, and supersampled rasterization with step-down halving.
- Layer controls panel for toggling visibility and managing multi-layer compositions.
- Inline color picker and TextLayer style editor in the code editor.
- Scoped autocompletion for function parameters and layer keywords.
- Docs sidebar with anchor navigation and scroll spy.
- Export legend improvements — snap-to-grid positioning, advanced settings with font embedding, Baumans branding, compact metadata line, content-driven width, and 128-line code limit.
- Shared SVG snapshot utility for consistent multi-layer rendering across export, thumbnails, and preview.
- Loading spinner on workspace transitions with stale SVG preview clearing.
- Admin token rotation script (`npm run website:admin-token`) with Wrangler secret + redeploy.

#### Documentation
- Layers documentation covering PathLayer, TextLayer, template literals, and style blocks.
- Style blocks and template literals documented in syntax reference.
- Arrays and null documented in syntax reference.
- Conditionals docs updated to include `else if` syntax.
- Blog post: *The SVG Serialization Trap*.

### Fixed

#### Playground
- Navigator viewport stroke vanishing on large canvases.
- Navigator blank for text-only layers (clone text elements for minimap).
- Navigator per-layer styling and viewport-fill zoom for small canvases.
- Overflow menu clipped in workspace cards.
- Empty admin thumbnails — wait for in-progress generation and validate results.
- Thumbnail worker path resolution in production.

### Changed

#### Core
- Deprecated global stroke/fill controls in favor of per-layer styling.

#### Development
- Converted all scripts from JavaScript/Bash to TypeScript with Commander CLI framework for `--help`, argument parsing, and type safety.
- Scripts now run via `tsx` instead of `node`; added `commander` as a dev dependency.
- Added `scripts/CLAUDE.md` prescribing TypeScript + Commander conventions for new scripts.
- Git hook installer (`install-git-hooks.ts`) now writes shims that invoke TypeScript source via `npx tsx`.
- Added `playground/CLAUDE.md` and `src/CLAUDE.md` with conventions and workflow guardrails; refreshed project-level CLAUDE.md for multi-layer era.

## [0.7.0] - 2026-02-09

### Added

#### Core
- `else if` conditional chains — chain as many `else if` blocks as needed between `if` and `else`.
- `pi` numeric suffix for angle literals (e.g., `0.25pi`, `2pi`) and `mpi(x)` stdlib function for multiplying expressions by pi.
- Variable reassignment support (`x = value;`) — reassign previously declared variables without `let`.
- `toFixed` number precision post-processing — available as a `compile()` option and CLI flag (`--precision`).
- Async interpreter execution via Web Worker (`src/worker.ts`) for non-blocking compilation.

#### Playground
- Export with Legend feature — modal for exporting SVG with a customizable code legend overlay.
- Light/dark theme system with visual refresh and system preference detection.
- Refresh button for recompiling programs that use random functions.
- Persist workspace preferences (canvas size, stroke, fill, grid) on change via autosave service.
- Copy workspace form workflow and increased canvas size limit.
- Toggle publish action on workspace cards.
- Async compilation via Web Worker with performance optimizations.

### Fixed

#### Playground
- Width/height input max validation in footer.
- Console log objects not expandable in console pane.

### Changed

#### Branding
- Playground rebranded to **Pathogen**.

#### Deployment
- Migrated from GitHub Pages to Cloudflare Pages; removed GitHub Actions deploy workflow.

## [0.7.0] - 2026-02-02

### Added

- `arcFromPolarOffset(angle, radius, angleOfArc)` - New context-aware function for drawing arcs where the center is at a polar offset from the current position. Guarantees continuous paths by only emitting `A` commands (never `M` or `L`). Positive `angleOfArc` draws clockwise, negative draws counter-clockwise.
- Context-aware functions documentation in `docs/stdlib.md` covering polar movement, arc functions, and tangent functions.
- Known issue ISSUE-002 documenting M command timing with context-aware functions.
#### Playground
- Autocomplete for the playground CodeMirror editor with snippets, stdlib functions, and context-aware completions.
- Save/load workspace support for `.svgx` files with File System Access API fallbacks and keyboard shortcuts.
- Refactored playground into modular Web Components with shared components, extracted styles, and state store.
- App shell + History API routing with landing, workspace, docs, preferences, and storybook views plus Cloudflare Pages deployment scaffolding.
- Blog feature in the playground with list and post views, markdown rendering, and build/new-post scripts.
- Enhanced component storybook with sidebar navigation, deep links, and interactive demos.
#### Documentation
- Documentation now generated from markdown sources via `scripts/build-docs.js`, including new getting-started/debug content and syntax updates.
- Syntax highlighting for docs using highlight.js (GitHub Dark theme).

#### Development
- Added an optional post-commit hook installer (`scripts/install-git-hooks.sh`) to remind contributors to update `CHANGELOG.md`.

### Fixed

#### Core
- `arcFromCenter` now emits `L` (lineto) instead of `M` (moveto) to reach the arc start point. This keeps paths continuous so that `Z` (closepath) closes to the original path start, not the arc start. If the current position already matches the arc start, only the `A` command is emitted.

#### Deployment
- SPA routing on Cloudflare Pages now supports direct navigation to playground routes via `_worker.js` and a base href update.

### Changed

#### Core
- `arcFromPolarOffset` uses the convention that positive `angleOfArc` is clockwise and negative is counter-clockwise, matching the visual behavior in SVG's Y-down coordinate system.

#### Deployment
- Build output moved to `public/` for Cloudflare Pages auto-detection.

#### Branding
- Page titles updated to include Pedestal Design branding.
