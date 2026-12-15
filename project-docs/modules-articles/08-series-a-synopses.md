# 08: Series A synopses, for review

2026-12-12. The plan's step 2: one synopsis of about 250 words for each post of
the feature tour, in one batch, before any sample or prose is written
(website/blog/CLAUDE.md, the playbook's step 1). The CLI and VS Code post (A6)
stays held until the npm and `.vsix` release.

## The series

**Working title:** *A Program Is a Set of Files* (five parts).

**Reader:** someone who has written a Pathogen program in one file and now has
a second drawing that wants the same gear, the same sizes or the same lettering.
Each post stands on the one before it, and each opens with a Prerequisites
callout.

**One project through all five posts.** A small gear train grows a part a post:
its `gear` fn moves into a module (A1), the workspace holds the files (A2), a
table says where each gear goes (A3), a title is set in a font file (A4), and a
maker's mark comes in from an SVG file (A5). Each post's sample is the project
as it stands at that point, opened whole by **Open in Playground**. A reader who
skips ahead still gets a project that draws.

**Every claim is checked against its docs page at the draft,** not against these
synopses.

---

## A1. Move a fn into a Module

**Docs:** `modules.md`; `workspace-files.md` "Try it: move a fn into a module".
**Prerequisites:** fns and layers.

A program that draws three gears has a `gear` fn at the top. The second program
that needs a gear gets a copy of it, and from then on there are two gears to
fix. This post moves the fn into a file of its own and has both programs import
it.

The ladder:

1. **One file.** The gear train as it is, `gear` and all.
2. **A module.** `parts/gears.pathogen` starts with `module;` and says
   `export fn gear`. The program says `import { gear } from "./parts/gears.pathogen";`
   and draws the same picture.
3. **Your pen, not the module's.** An imported fn draws where the caller's pen
   is, into the caller's layer. A contrast pair shows the same fn called from
   two layers.
4. **What you import is fixed.** The module exports a table of standard tooth
   sizes; the program reads it and can't change it. Said early, with the message
   a reader will see when they try.
5. **Everything under one name.** `import * as gears` when a module exports
   more than a couple of things.
6. **A mistake in the other file.** The error panel names the module and the
   line, and the import that led there.

**The finished piece:** a second program, a gear chart, that imports the same
module: two drawings, one gear.

**Screenshots (2):** the workspace with the module open beside the program; the
error panel naming the other file.

**Not here:** how the workspace's files are managed, which is A2.

---

## A2. One Workspace, Several Files

**Docs:** `workspace-files.md`, `snapshots.md`, `publishing.md`.
**Prerequisites:** A1.

A1 used two files without saying where they live. This post is the tour of the
workspace that holds them. It has the most screenshots of the five and the least
code, since it is about the tool.

The ladder:

1. **The tree, the tabs and the preview.** Three parts with three jobs: the tree
   lists the files, the editor shows the one you opened, the preview shows one
   program. You can edit a module while the preview keeps drawing the program
   that uses it.
2. **The main.** Which program the workspace opens on, the thumbnail comes
   from, and a snapshot shows. `pathogen.json`, written for you, lists the
   programs. The program chip beside the zoom controls changes which one the
   preview shows.
3. **Adding and uploading.** New program, new module, new folder; dragging files
   in; what is refused and why.
4. **Renaming and moving.** The imports that name a file are rewritten when it
   moves, and the message's **Undo** puts the names and the imports back
   together. The gotcha, stated early: a path a program builds for itself isn't
   rewritten.
5. **On a phone.** The editor sits above the preview, and **Files** opens the
   tree as a panel over them. Nothing is dragged: **Move to…** moves a file.
6. **In and out.** Download a workspace as a `.zip`; start a workspace from a
   project folder or a `.zip`, with the page listing what comes in before
   anything is made.
7. **Snapshots and publishing** carry every file. What a public copy leaves out
   is named here and explained in A4.

**Limits, plainly:** 20 files and 50 MB a workspace.

**Screenshots (about 8):** the three parts; the program chip's list; the + menu;
an upload's message; a rename with its rewritten import; the phone layout; the
New Workspace page's project card; a snapshot's file list.

**Open question for you:** this is long. It could split after rung 4 into "the
workspace" and "in, out and published". I'd keep it one post and cut depth, not
breadth.

---

## A3. The Table Says Where: JSON, YAML and CSV Files

**Docs:** `data-import.md`.
**Prerequisites:** A1; A2 for where the file goes.

The gear train's sizes are numbers typed into the program. Change the train and
you edit code. This post moves them into a file a spreadsheet can open, and the
program reads it by a name: `import sizes from "./data/sizes.csv";`.

The ladder:

1. **One JSON file.** An array of objects, imported by a name, looped over. The
   contrast row: the same numbers as a literal in the program.
2. **The same table as CSV.** Rows become objects, the header gives the keys,
   and each cell is read as a number, a string or a boolean. In the editor each
   cell is coloured as Pathogen reads it, so a number that came in as text
   shows before the program runs.
3. **When a cell is read wrong.** `0150` is a part number, not 150. Declaring
   the columns, and hints with `with { }`.
4. **The editor knows the file.** Hover on the name says what the file holds;
   completion offers its keys; a key no row has is underlined.
5. **YAML for settings.** One file of named values with comments. The traps,
   stated before the example: a colour needs quotes (`stroke: #c2410c` reads as
   `null`, since `#` starts a comment), and a leading zero is dropped.
6. **A mistake in the file.** Named at its line and column, then the import that
   read it.

**The finished piece:** the gear train drawn from `sizes.csv` and
`settings.yaml`. Editing a cell redraws it.

**Said early:** what you import is fixed; and an import names a file in the
workspace, not a web address.

**Screenshots (4):** a CSV file in the editor, its cells coloured; hover on the
imported name; New data file…; the error for a bad row.

**A correction to the plan (note 01):** it promised "the sheet view". There
isn't one: a CSV file opens as text, with a sheet icon on its row and tab.

---

## A4. Bring Your Own Font File

**Docs:** `fonts.md`, `workspace-files.md` "Font files".
**Prerequisites:** text layers or `PathBlock.fromGlyph`; A2.

Naming a font family gets you what Google Fonts sends a browser: the font cut
into slices, with some characters left out. The docs give the count for Raleway
Bold: 936 characters in the complete file, 856 in the slices. The CLI loads the
complete file, so the same program can measure differently in two tools. A font
file in the workspace is read whole, everywhere.

The ladder:

1. **By family name.** A title on the gear train, as posts have done it so far.
2. **By file.** Upload a `.ttf`, write `@font "./fonts/Baumans-Regular.ttf";`,
   and name it by the file's name in the style. The contrast row: the two
   `@font` lines side by side.
3. **The font view.** Opening the file shows the name your styles use, the
   `@font` line to copy, the font's own name and weight, how many characters it
   has, and a line of sample text.
4. **The Aa picker.** Choosing a workspace font beside a text layer writes the
   name and weight, and adds the `@font` line when no line loads the font yet.
5. **Outlines from the file.** `PathBlock.fromGlyph` on the title, so the
   letters are paths that can be cut or offset.
6. **Renaming the file** rewrites the `@font` lines and the `font-family` names.

**The finished piece:** the gear train with its title cut into the plate, the
same in the playground's preview, a PNG and a PDF.

**Gotchas, first:**

- **An SVG doesn't carry the font.** Text from a text layer asks for the font by
  name, and shows in another font wherever it isn't installed. A PNG, a PDF, or
  text drawn as paths (rung 5) keeps it.
- **A public page keeps font files with their owner.** **View source** lists a
  font by name and size; **Open as new workspace** leaves it out and says so,
  and the copy stops at its `@font` line until you add your own copy.

**Screenshots (4):** the font view; the Aa picker; an upload's message; View
source's font row on a public page.

---

## A5. Import an SVG and Take It Apart

**Docs:** `svg-import.md`.
**Prerequisites:** PathBlocks; A1 and A2.

A drawing made elsewhere, a logo or an outline traced in another tool, has until
now come in by pasting its path data into a program. This post imports the file
and asks it for its parts.

The ladder:

1. **The file as a value.** `import mark from "./art/mark.svg";` and what the
   document says about itself: its size and its viewBox.
2. **Find an element.** `querySelector("#outline")`, with the editor offering
   the file's ids as you type.
3. **A shape becomes a PathBlock.** `toPathBlock()`, then everything a PathBlock
   does: place it, scale it, offset it, cut with it. The contrast row: the
   pasted path data it replaces.
4. **Paint.** The element's fill and stroke as a style, or as the file wrote
   them.
5. **What isn't read,** before the finished piece, said bluntly from the docs'
   table: text and images have no outline (convert text to paths in the tool
   that made the file); gradients read as no paint; filters, masks, clip paths
   and markers aren't applied; scripts and links are dropped.
6. **A selector that matches nothing.** Underlined as you type, with the nearest
   id in the hover and a row in the Console; the program still draws.

**The finished piece:** the maker's mark placed on each gear, sized from the
table of A3 and offset for an engraving line. The whole project, five kinds of
file, in one sample.

**Screenshots (3):** the SVG view; completion inside `querySelector("#…")`; the
underline and its hover.

**Closes the series** with a pointer to the domain posts, where the same five
kinds of file are a kit and a table for one craft.

---

## Questions

1. **The running project.** (a) One gear train through all five posts,
   recommended: each post adds one kind of file, and the last sample is the
   whole thing. (b) A fresh subject for each post, which lets each stand alone
   but shows less of how the files work together.
2. **A2's length.** (a) One post, recommended. (b) Two.
3. **Titles.** The series title and the five above are proposals. Change any.

## Your answers

2026-12-12:

> 1. b I am looking for something that has a bit more pizazz than the gears
> project. Although it has served us well during the process of creating these
> features, I would like to see subjects that have broader appeal; 2. a; 3. The
> titles are fine; One thing to note is that we have three other data file types
> (.geojson, .topojson, and .fold) that don't seem to have representation in
> this series (are they represented in a second series? Apologies is that is
> already represented in step B.)

So: a fresh subject for each post, with broader appeal than gears; A2 stays one
post; the titles stand. On the three file types: the plan had two of them in
Series B under the wrong names and TopoJSON nowhere. Note 09 answers that and
has the synopses again with new subjects.
