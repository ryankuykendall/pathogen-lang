---
title: "Bring Your Own Font File"
slug: bring-your-own-font-file
date: 2026-12-18
description: "A font file in a workspace gives every tool the same letters. Upload one, load it by its path, read what the font view says about it, and turn its letters into the tubes of a neon sign."
series: "A Program Is a Set of Files"
seriesPart: 5
---

<!--
  Screenshots (project-docs/modules-articles/a5/shoot-bring-your-own-font-file.ts
  takes all four, light and dark; take them again when the upload message, the
  font view, the Aa picker or a public page's View source change):
  - images/bring-your-own-font-file-upload.png: a workspace whose program names
    the font by family; New folder "fonts", then Upload files… with the real
    Baumans-Regular.ttf and a copy cut to 2,000 bytes named Baumans-Bold.ttf; the
    message, and the added font open by itself.
  - …-font-view.png: fonts/Baumans-Regular.ttf open: the font view.
  - …-aa-picker.png: main.pathogen as the second sample has it, the Aa on its
    text layer pressed, the picker's box emptied so the whole list shows.
  - …-view-source.png: the workspace published and approved on the dev stack,
    its public page signed out, View source with the font file chosen.
  The font is Baumans Regular (Cyreal, SIL Open Font License 1.1), the repository's
  own copy in fonts/Baumans/; a5/copy-font.ts puts it, with its licence, into each
  sample that loads it. The Raleway counts (936 and 856 characters) are docs/fonts.md's.
-->

*Part 5 of 6 in A Program Is a Set of Files — a font file in the
workspace, and the letters it holds.*

> **Series: A Program Is a Set of Files**
> 1. [Move a Function into a Module](/blog/move-a-function-into-a-module) — a petal, a flower and a wreath
> 2. [One Workspace, Several Files](/blog/one-workspace-several-files) — a deck of cards
> 3. [The Table Says Where: JSON, YAML and CSV Files](/blog/the-table-says-where) — a star chart
> 4. [Files Other Tools Write: GeoJSON, TopoJSON and FOLD](/blog/files-other-tools-write) — a coastline, a world map and a paper crane's first folds
> 5. **Bring Your Own Font File** (this post) — a neon sign
> 6. [Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart) — a paper-cut bird and a flock

> **Prerequisites:** This post assumes you have set text with a
> [text layer](/docs#layers-textlayer), have drawn a PathBlock
> ([Introduction to PathBlocks](/blog/pathblock-introduction)), and know
> how a file gets into a workspace
> ([part 2](/blog/one-workspace-several-files)). The reference is
> [Font files](/docs#workspace-files-font-files).

A neon sign is lettering bent out of glass tube. To draw one, a program
needs each letter as a path it can follow, and it needs the same letter
in every tool that draws the sign. Naming a font doesn't promise that.
A font file in the workspace does. It is also how a workspace uses a
font that Google Fonts doesn't have: one you bought, or one made for you.

Every file so far in this series has been text. A font file isn't: a
program can't read it as characters, and the editor can't open it as
code. This post adds one to a workspace, sets a word in it, and then
takes the word's letters out of it as paths.

## What to know first

- **A font file is added, never made.** There's no "new font file".
  Upload one, or drag it onto the workspace's tree. `.ttf`, `.otf`,
  `.woff` and `.woff2` files all work. A font collection (`.ttc`), the
  kind macOS keeps many of its own fonts in, doesn't.
- **Your styles name the font by its file's name,** not by the name
  inside the font. `Baumans-Regular.ttf` is
  `font-family: Baumans-Regular`.
- **An SVG doesn't carry the font.** Text from a text layer asks for the
  font by name, and shows in another font wherever that name isn't
  installed. A PNG or a PDF keeps the font, and so does text drawn as
  paths, which is how this post ends.
- **On a public page, a font file stays with its owner.** A reader sees
  the file's name and size, and a copy of the workspace comes without
  it. The last section shows what that looks like.
- **Size.** A font file can be up to 20 MB, and it counts as one of a
  workspace's 20 files.

## A font by its family name

Posts so far have set type the short way: name a family (the name a font
goes by, such as Baumans), and let the tool find it.

```pathogen
@font "Baumans";

define TextLayer('word') #{
  font-family: Baumans;
  font-size: 170;
}
```

That works, and it hides a difference between tools. Given a family name,
the playground asks Google Fonts, which sends a web browser the font cut
into slices, with some characters left out. The command line loads a
complete file: a copy on your computer if there is one, or the one
Google Fonts sends it. For Raleway Bold the docs count 936 characters in the
complete file and 856 in the slices. A word in capital letters comes out
the same either way. A program that asks the font what it holds, or sets
text in another alphabet, can get different answers in different tools.

A font file in the workspace is read whole, as you added it. The file
is the font, wherever the program runs.

## The same font, as a file

In a workspace, make a folder for it first: **New folder** in the + menu
above the tree, named `fonts`. Select the folder, then choose
**Upload files…** from the same menu, or drag the file from your computer
onto the folder. The menu's first line says where an upload will go: the
folder you last selected, or else the folder of the file you're editing.

A font file is checked as it comes in. One that is damaged, or isn't a
font at all, is left out, and the message says why. Here two files were
uploaded, and one of them was cut short:

![A workspace after an upload. A message at the top right reads "Added Baumans-Regular.ttf to fonts/. Not added: Baumans-Bold.ttf is damaged or incomplete: its tables run past the end of the file." with an Undo button. The tree shows fonts/Baumans-Regular.ttf, main.pathogen and pathogen.json; the font file is open where the editor would be, and the preview shows the word OPEN in pink on a dark wall](images/bring-your-own-font-file-upload.png "Two files uploaded, one added. The file that was added opens by itself.")

Then change two lines in the program. The `@font` line names the file's
path instead of a family. Here are the two side by side, the old line
and the new:

```pathogen
@font "Baumans";
@font "./fonts/Baumans-Regular.ttf";
```

And in the style, `font-family: Baumans` becomes
`font-family: Baumans-Regular`: the file's name, without its extension.

<mini-workspace src="samples/post62/02-font-file/main.pathogen" caption="The word, set in the font file fonts/Baumans-Regular.ttf." code-open></mini-workspace>

- **The path starts at the file the line is written in,** as an
  `import`'s does: `./fonts/…` from a program at the top of the
  workspace, `../fonts/…` from a file in a folder.
- **A weight after the path labels the file.** A weight is how heavy the
  strokes are, as a number: 400 is regular and 700 is bold. For a bold
  file, write the weight it really is:
  `@font "./fonts/Raleway-Bold.ttf" 700;`, and then `font-weight: 700` in
  the style. With no number, the weight is 400.
- **The font's own name doesn't use your file.** With the file loaded,
  `font-family: Baumans` asks for a font called Baumans, and the
  playground can find one on Google Fonts that looks the same in the
  preview. A warning at that line says which name to write.
- **Each font file is a family of its own.** With a regular and a bold
  file, a style picks one by its `font-family`, not by `font-weight`.

## What the file says about itself

A font file can't be edited, but it can be opened. Click it in the tree
and the font view takes the editor's place:

![The font view for fonts/Baumans-Regular.ttf: "TrueType font · 49 KB · can't be edited"; a sample set in the font ("Gear Works", "The quick brown fox jumps over the lazy dog", the alphabet and the digits); under "Load it" the line @font "./fonts/Baumans-Regular.ttf" 400; with a copy button; under "Use it in a style" the line font-family: Baumans-Regular; font-weight: 400; with a copy button; then Family: Baumans, Style: Regular, weight 400, Characters: 215: Latin, Version: 001.002 and a License link](images/bring-your-own-font-file-font-view.png "The font view. Its two lines to copy are the ones the last section wrote by hand, with the weight spelt out.")

The view answers the questions you would otherwise guess at:

- **Load it** is the `@font` line for this file, with the weight the font
  gives itself, ready to copy.
- **Use it in a style** is the name and weight your styles should say.
- **Family** is the font's own name, Baumans here, which is *not* the
  name your styles use. The sentence above it says so.
- **Characters** is how many the file has, and in which alphabets: 215,
  all Latin. This font has no Greek, so a Greek word wouldn't be set in
  it.

## Choosing a font from the editor

You don't have to type the name. On the line that defines a text layer,
and on an `@font` line, the editor shows a small **Aa**. Press it and the
font picker opens, with the workspace's font files first:

![The program in the editor with the Aa on the line "define TextLayer('word')" pressed. A panel under it has a Font Family box and a list: under "In this workspace", the row "Baumans-Regular" with "./fonts/Baumans-Regular.ttf · weight 400" under it, marked as chosen; under "By family name", sans-serif, serif, monospace, cursive, Roboto and Open Sans. The preview shows OPEN set in Baumans](images/bring-your-own-font-file-aa-picker.png "The font picker on a text layer. A workspace's own font files come first, each with its path and weight.")

- **On a text layer's line,** choosing a file writes its name and weight
  into the style. When no line loads the font yet, it adds the `@font`
  line to the program too.
- **On an `@font` line,** choosing a file writes its path, from the file
  the line is in, and the weight the font gives itself.

The large "Aa" at the top of the picker is a sample, and for a font file
it is drawn in a stand-in font today. The preview shows the real one.

## Letters as paths

A text layer draws text. To bend a tube around a letter, the program
needs the letter's outline as a path. A font keeps one for every
character it has, called a glyph: the drawn shape of the character.
[`PathBlock.fromGlyph`](/docs#path-blocks-pathblockfromglyphtext-styles)
hands them over: a PathBlock for each character of a string, in the font
and at the size a style names.
[From Fonts to Paths](/blog/pathblock-glyph-extraction) is a whole post
about it.

<mini-workspace src="samples/post62/03-letters/main.pathogen" caption="Each letter's outline in grey, and the same outline moved 3.5 units inward in pink." code-open></mini-workspace>

Three things in that program are new:

- **`letter.advanceWidth`** is how far the next letter starts from this
  one. The font decides it, letter by letter, and the sum is the word's
  width. The program uses the sum to centre the word.
- **`letter.drawTo(x, baseline)`** puts the letter on its baseline, the
  line the letters sit on, starting at `x`. Most letters leave a little
  space before their ink.
- **[`letter.offset(-3.5)`](/docs#path-blocks-offsetdistance-options-pathblock-projectedpath)**
  is the outline moved 3.5 units sideways. In Baumans a negative
  distance moves every outline toward the inside of its stroke: the O
  has two outlines, an outer one and the hole, and both move into the
  stroke between them. Fonts don't all draw their outlines the same way
  round, so with another font, if the line lands outside the letter, use
  a positive distance.

The letters are paths now, not text. The drawing no longer asks anyone
for a font: an SVG of it looks the same on a computer that has never
heard of Baumans.

## The sign

A glowing tube is one path stroked three times: a wide, faint stroke for
the glow on the wall, a narrower and brighter one around the glass, and
a thin pale one for the tube itself. The sign draws the letters' inner
line that way in pink, and a frame around them in blue.

<mini-workspace src="samples/post62/04-sign/main.pathogen" caption="The finished sign. Each tube is one path, stroked three times." code-open></mini-workspace>

The function `wordTube` draws the word's path, and each of the three
layers calls it. A function draws on the layer it's called from, so one
function serves all three.

Export the sign as a PNG, a PDF or an SVG and it looks as it does in the
preview: it holds no text, so nothing asks for a font.

To change the sign, change the string given to `fromGlyph`, or the size
in its style. The word is centred again from its new letters. The frame
is a fixed size, so a longer word needs a smaller size or a wider frame.

## Renaming the file

A font file's name is also the name your styles use, so renaming one
could break every program that sets text in it. It doesn't. Choose
**Rename…** from the file's menu in the tree, and before you confirm, the
workspace says what it will change, such as
`Updates the @font lines and font-family names in 2 files`. It rewrites
the `@font` lines that load the file and the `font-family` names that
say the old name. Moving the file to another folder rewrites the paths.

One case is yours to fix: a name the program builds, such as
`font-family: ${family};`, isn't text the workspace can find.

## A public page keeps the font with you

A font is somebody's work, and many fonts are sold under a licence that
doesn't let you pass the file on. So when you publish a workspace, its
font files stay with you.

On the public page, **View source** shows every other file, and lists a
font file by its name and size, without its contents:

![A public page's View source: the file list shows fonts/Baumans-Regular.ttf, main.pathogen and pathogen.json; with the font file chosen, the panel reads "Baumans-Regular.ttf · 49 KB" and "Font files stay with the workspace's owner: many fonts' licenses allow using them, but not handing them out. Open as new workspace leaves this file out, and its programs stop at their @font line until you add your own copy at the same path."](images/bring-your-own-font-file-view-source.png "View source on a public page. The font file is named, and not handed out.")

**Open as new workspace** makes the reader a copy without the font
files, and says which were left out. In the copy, a program that loads
one stops at its `@font` line until the reader adds their own copy of
the font at the same path.

The drawing on the public page is an SVG, so the first gotcha applies
there too: a text layer's words ask for `Baumans-Regular` by name, and
show in another font wherever no font of that name is installed. Letters
drawn as paths, like the sign's, look the same for everyone.

The samples in this post do carry their font, because its licence allows
it. Baumans is published by [Cyreal](https://www.cyreal.org) under the
[SIL Open Font License](https://openfontlicense.org), which lets anyone
use, copy and pass on the font file, as long as its notice goes with it:

```text
Copyright (c) 2011, Cyreal (www.cyreal.org),
with Reserved Font Name "Baumans".

This Font Software is licensed under the SIL Open Font License, Version 1.1.
```

Each sample's program repeats that notice in its first comment, and the
licence's full text is beside the font in the sample's folder.

## Where to go next

A font file is a set of drawings that a program asks for by character.
The last part, [Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart), imports a drawing made
in another tool and asks for its shapes by name.

[Font files](/docs#workspace-files-font-files) has every rule for a font
file in a workspace, and [Fonts](/docs#fonts-fonts) covers asking a font
what it holds.
