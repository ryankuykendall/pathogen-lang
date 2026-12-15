---
title: "One Workspace, Several Files"
slug: one-workspace-several-files
date: 2026-12-15
description: "A deck of cards as a workspace: the file tree, the tabs and the program list, adding and moving files, and taking the whole project out and back in."
series: "A Program Is a Set of Files"
seriesPart: 2
---

<!--
  Screenshots (project-docs/modules-articles/a2/shoot-one-workspace-several-files.ts
  takes all nine, light and dark, by doing what this post does, in its order; take
  them again when the workspace's tree, tabs, menus, messages, program list, phone
  layout, the New Workspace page or the snapshots page change):
  - images/one-workspace-several-files-three-parts.png: the first sample as a
    workspace, suits.pathogen in the editor, the ace in the preview.
  - …-program-list.png: the program chip's list, three programs.
  - …-add-menu.png: the + menu, "Add at the top".
  - …-upload.png: the message after Upload folder… brought backs/ in and left
    notes.txt out.
  - …-move-menu.png: Move to… for suits.pathogen, parts/ chosen, with the line
    that names the five files whose imports will change.
  - …-move-done.png: the ace's import rewritten, and the message with Undo.
  - …-phone.png: two phone screens side by side, the Files panel closed and open.
  - …-project-card.png: the New Workspace page listing Deck.zip's files as a tree.
  - …-snapshot.png: a snapshot's page, its code open beside its file list.
  The queen's code below is samples/post59/02-deck/queen-of-hearts.pathogen with
  its two imports written for the modules still at the top. After the sample
  changes, a2/sync-queen-listing.ts writes it here again, and a2/verify-post.ts
  compares the two.
-->

*Part 2 of 6 in A Program Is a Set of Files — a tour of the workspace
that holds the files.*

> **Series: A Program Is a Set of Files**
> 1. [Move a Function into a Module](/blog/move-a-function-into-a-module) — a petal, a flower and a wreath
> 2. **One Workspace, Several Files** (this post) — a deck of cards
> 3. [The Table Says Where: JSON, YAML and CSV Files](/blog/the-table-says-where) — a star chart
> 4. [Files Other Tools Write: GeoJSON, TopoJSON and FOLD](/blog/files-other-tools-write) — a coastline, a world map and a paper crane's first folds
> 5. [Bring Your Own Font File](/blog/bring-your-own-font-file) — a neon sign
> 6. [Import an SVG and Take It Apart](/blog/import-an-svg-and-take-it-apart) — a paper-cut bird and a flock

> **Prerequisites:** This post assumes you know what `module;`, `export`
> and `import` do;
> [part 1](/blog/move-a-function-into-a-module) covers all three. This
> one has very little code
> and a lot of pictures. The reference for everything here is
> [Files in a Workspace](/docs#workspace-files-files-in-a-workspace).

A deck of cards is a small project with a familiar shape. Every card has
the same blank, the same two corners and one of four suits, so those live
in two modules. Each card is a short program that imports them. One card,
the ace of spades, is the face the deck is known by.

Here is the deck as this post begins: three cards, and the two modules
they share.

<mini-workspace src="samples/post59/01-deck/ace-of-spades.pathogen" caption="The ace of spades, one of three programs in this sample. card.pathogen holds what every card shares, and suits.pathogen holds the four suits. Press the file's name to see the others; open another card and the preview draws it." code-open></mini-workspace>

**Open in Playground** makes a workspace of all five files. The rest of
this post is a tour of that workspace, and you can take it in your own
copy.

## What to know first

- **A workspace holds at most 20 files and 50 MB.** A deck with a program
  for each of its 52 cards doesn't fit: beside the two modules there is
  room for 18. This deck draws four cards and a back.
- **The preview shows one program at a time.** Opening a file in the
  editor doesn't change which one. You choose it, in the program list.
- **Moving or renaming a file rewrites the imports that name it,** in
  every other file. Undo in one of those files (Cmd+Z) won't take the
  rewrite back. The **Undo** on the message that follows the move takes
  all of it back together.
- **`pathogen.json` is written for you.** It lists the workspace's
  programs. You can open it, and you can't edit it.
- **Snapshots and publishing need an account.**

## The tree, the tabs and the preview

A workspace has three parts. The **tree** on the left lists the files,
folders first. The **editor** shows the file you opened, in a tab. The
**preview** shows one program's drawing.

![A workspace named Deck: the file tree lists five files and pathogen.json, suits.pathogen is open in the editor beside a tab for ace-of-spades, and the preview shows the ace of spades](images/one-workspace-several-files-three-parts.png "The module suits.pathogen is in the editor. The preview still shows the ace of spades, which imports it.")

- **Files**, at the top right beside Console, shows or hides the tree.
- **The icons tell the kinds apart.** A page is a program, a file that
  draws. A box is a module.
- **Click a file to open it in a tab.** Tabs leave out `.pathogen`. Every
  tab can be closed, and opening the workspace again opens its main.
- **The editor and the preview are independent.** Click `suits.pathogen`
  and the editor shows the module, while the preview goes on drawing the
  ace. Change a number in the spade, and the ace redraws as you type.
- **Cmd+click a name you imported** (Ctrl+click on Windows and Linux) to
  open the file it comes from, at the line that declares it.

## The main, and the other programs

In the tree, `ace-of-spades.pathogen` carries a `main` badge. The
**main** is the program the workspace opens on, the one its thumbnail
shows, and the one publishing uses. In a new workspace it's
`main.pathogen`. Here it's the ace, because the ace comes first in
`entryPoints`, the list of programs in the project's `pathogen.json`:

```json
{
  "entryPoints": [
    "ace-of-spades.pathogen",
    "seven-of-diamonds.pathogen",
    "ten-of-clubs.pathogen"
  ]
}
```

That file is the last row of the tree, with a lock. The playground
rewrites it as you add, rename and delete programs. Modules aren't in it.

To make another program the main, open its menu in the tree (the ⋮ that
appears when you point at its row) and choose **Set as main**.

With more than one program, a chip beside the preview's zoom controls
names the one the preview shows. Click it for the **program list**:

![The program list open above the chip: three programs, each with a small drawing of its card, its name and its path; the ace of spades is checked and has a main badge](images/one-workspace-several-files-program-list.png "The program list. The check marks the program in the preview, and the dot before each name says that program uses the file in the editor.")

- **Click a program to show it** in the preview. The editor stays where
  it is.
- **Point at a program and click Open in the editor** (the `<>`) to open
  its file without changing the preview.
- **A dot before a name** marks a program that uses the file you're
  editing. With `suits.pathogen` in the editor, all three cards have one,
  since a change to a suit redraws all three.
- **Export, Copy SVG and Snapshot take the program the preview shows,**
  and each says which when there is more than one. To export the seven of
  diamonds, show it first.

## Adding a file

The **+** at the top of the tree opens a menu. Its first line says where
a new file will go: the folder you last selected in the tree, else the
folder of the file you're editing, else the top.

![The + menu open over the tree, headed "Add at the top": New program, New module, New data file…, New folder, Upload files… and Upload folder…](images/one-workspace-several-files-add-menu.png "The + menu. A folder's own menu has the same items, for that folder.")

The deck needs a queen. Choose **New program**, type `queen-of-hearts` in
the field that appears in the tree, and press Enter. The playground adds
`.pathogen` for you, and a slash in the name makes a folder on the way:
`court/queen-of-hearts` would make `court/` too.

The new program opens in a tab, holding what a new workspace holds.
Replace that with the queen. She is the longest program in the deck,
because a court card has a picture on it. The picture is drawn once,
from the waist up, and a small function called `twice` draws each piece
again turned half way round the middle of the card:

```pathogen
// The queen of hearts: a queen from the waist up, and the
// same again upside down.
import * as card from "./card.pathogen";
import { heart } from "./suits.pathogen";

define ViewBox(0, 0, 198, 270);

define PathLayer('paper') card.paper
define GroupLayer('queen') #{}
define PathLayer('hair') card.blackInk
define PathLayer('gown') card.redInk
define PathLayer('skin') #{
  fill: #fbe3cd;
  stroke: #1c1917;
  stroke-width: 0.8;
}
define PathLayer('gold') #{
  fill: #facc15;
  stroke: #1c1917;
  stroke-width: 0.8;
  stroke-linejoin: round;
}
define PathLayer('features') card.blackInk
define TextLayer('rank') card.redRank

// Back to front: the order the queen is painted in.
layer('queen').append(layer('hair'), layer('gown'), layer('skin'));
layer('queen').append(layer('gold'), layer('features'));

// Every piece is drawn from the middle of the card, its
// own (0, 0), so turning it half way round gives the
// queen at the other end.
fn twice(piece) {
  piece.drawTo(card.center.x, card.center.y);
  piece.rotate(180deg).drawTo(card.center.x, card.center.y);
}

// The card, then a panel inside it with a line across
// its middle.
layer('paper').apply {
  card.blank();
  rect(51, 33, 96, 204);
  M 51 135
  h 96
}

layer('hair').apply {
  twice(@{
    m -20 -24
    c -8 -24 -4 -56 20 -56
    c 24 0 28 32 20 56
    z
  });
}

// Shoulders, a neckline that dips in the middle, and a
// waist. A small heart sits in the panel's corner.
layer('gown').apply {
  twice(@{
    m -22 0
    l -12 -22
    q 10 -12 26 -14
    l 8 10
    l 8 -10
    q 16 2 26 14
    l -12 22
    z
  });
  twice(heart.scale(0.7, 0.7).translateCenterPointTo(-36, -90));
  card.corners(heart);
}

// A neck, its top edge along the chin, then a face.
layer('skin').apply {
  twice(@{
    m -5 -43.4
    v 12.4
    l 5 5
    l 5 -5
    v -12.4
    a 12 15 0 0 1 -10 0
    z
  });
  twice(@{
    m -12 -57
    a 12 15 0 1 0 24 0
    a 12 15 0 1 0 -24 0
    z
  });
}

// A crown, and a belt where the two queens meet.
layer('gold').apply {
  twice(@{
    m -14 -68
    l -3 -17
    l 8 8
    l 9 -12
    l 9 12
    l 8 -8
    l -3 17
    z
  });
  twice(@{
    m -22 -3
    h 44
    v 3
    h -44
    z
  });
}

// Two eyes and a mouth.
layer('features').apply {
  twice(@{
    m -6 -59
    a 1.3 1.3 0 1 0 2.6 0
    a 1.3 1.3 0 1 0 -2.6 0
    z
    m 9.4 0
    a 1.3 1.3 0 1 0 2.6 0
    a 1.3 1.3 0 1 0 -2.6 0
    z
    m -7.4 9
    q 3 3 6 0
    q -3 1.2 -6 0
    z
  });
}

layer('rank').apply {
  text(card.rankAbove.x, card.rankAbove.y)`Q`;
  text(card.rankBelow.x, card.rankBelow.y, 180deg)`Q`;
}
```

You don't need to read it to carry on. The preview hasn't moved: it still
shows the ace. A new program joins the end of the program list, so open
the list and choose the queen to see her.

**New module** works the same way, and its file starts with `module;`.

## Uploading files

Files that already exist on your computer come in through **Upload
files…** and **Upload folder…** in the same menu, or by dragging them
onto the tree.

Suppose the back of the cards is in a folder called `backs`, with the
program `back.pathogen` and some notes beside it in `notes.txt`. (You
won't have that folder. Any folder holding a `.pathogen` file gets the
same kind of message. The pictures from here on have `backs/` in them and
your copy won't; the finished deck at the end of this post has it.)

Upload the folder, and a message says what happened:

![The workspace after an upload: a backs folder in the tree with back.pathogen inside, that file open in the editor, and a message saying that backs/back.pathogen was added and backs/notes.txt was not, naming the kinds of file a workspace holds, with an Undo button](images/one-workspace-several-files-upload.png "The folder came in with its name. The message lists what was added and what was left out, with the reason, and its Undo takes the upload out again.")

- **A workspace holds four kinds of file:** `.pathogen` files, data
  files, SVG files and font files. Parts 3 to 6 of this series cover the
  last three. Anything else is left out, and the message says so.
- **A folder keeps its name and the folders inside it.** `back.pathogen`
  arrived as `backs/back.pathogen`.
- **When a name is taken,** a prompt asks whether to replace the file,
  keep both, or skip it.
- **A name a workspace can't use is changed to fit.** `my card.pathogen`
  arrives as `my-card.pathogen`, and the message lists the change.
- **A file that is too big is left out and listed,** such as a
  `.pathogen` file over 1 MB.
- **An upload that would pass 20 files or 50 MB adds nothing,** and a
  message headed "Nothing was added" says why.

`back.pathogen` imports the two modules as `../card.pathogen` and
`../suits.pathogen`. The `../` climbs out of `backs/` to the top of the
workspace, where they are.
## Moving a file, and every import that names it

The two modules sit at the top of the tree among the cards. They would
read better in a folder of their own.

First make the folder. Click `ace-of-spades.pathogen` in the tree, so the
+ menu reads **Add at the top**, then choose **New folder** and name it
`parts`. Then point at `suits.pathogen`, click its ⋮ and choose
**Move to…**. The menu
lists the places the file can go, and its last line says what the move
will change:

![The Move to… menu for suits.pathogen, listing the top of the workspace, backs/ and parts/; under them: "Moving it to parts/ updates the imports in ace-of-spades.pathogen, seven-of-diamonds.pathogen, ten-of-clubs.pathogen, queen-of-hearts.pathogen and backs/back.pathogen"](images/one-workspace-several-files-move-menu.png "Before anything moves, the menu names every file whose imports will be rewritten.")

In this tour five files import `suits.pathogen`: the four cards and the
back. All five would break if the file moved and nothing else changed.
Click `parts/`:

![After the move: suits.pathogen is inside parts/ in the tree, the ace's fourth line now reads import { spade } from "./parts/suits.pathogen", and a message names the five files whose imports were updated, with an Undo button](images/one-workspace-several-files-move-done.png "Line 4 of the ace now names the module's new place. The cards never stopped drawing.")

- **Every import that named the file is rewritten.** The ace's
  `"./suits.pathogen"` became `"./parts/suits.pathogen"`, and the back's
  `"../suits.pathogen"` became `"../parts/suits.pathogen"`.
- **A moved file that imports others has its own `./` and `../` paths
  rewritten as well,** so they still reach the same files. `suits.pathogen`
  imports nothing, so here only the five files that import it changed.
- **The message's Undo puts the file and the imports back together.**
  Cmd+Z in the ace undoes only your own typing there: it can't put back a
  path the module no longer answers to.
- **Rename…** is in the same menu and rewrites imports the same way. It
  changes the name only: Move to… changes the folder.
- **You can also drag a file** onto a folder in the tree. A label by the
  pointer says what the move will change.
- **Delete… asks first.** The files that imported a deleted module show an
  error at their import line until you change them.

Move `card.pathogen` into `parts/` the same way, and the tree is tidy:
programs at the top, the modules they share in `parts/`.

## On a phone or a tablet

On a screen 800 pixels wide or less, such as a phone's, the editor sits
above the preview, and the tree is out of the way until you ask for it:

![Two phone screens of the Deck workspace. On the left, the editor above the preview. On the right, the Files panel open over both, listing the folders and files, each row with its own menu button](images/one-workspace-several-files-phone.png "Left: the editor above the preview. Right: Files opens the tree as a panel over both, and tapping a file opens it and closes the panel.")

- **Every row shows its ⋮** without hovering, and the menus open from the
  bottom of the screen.
- **Nothing is dragged on a touch screen.** Move to… moves a file, and
  Upload files… adds some. Upload folder… isn't offered there.

## Out to a folder, and back in

**Download workspace**, in the workspace's own ⋮ menu at the top right,
downloads every file as a `.zip` named after the workspace. Inside is one
folder:

```text
Deck/
  pathogen.json
  ace-of-spades.pathogen
  queen-of-hearts.pathogen
  seven-of-diamonds.pathogen
  ten-of-clubs.pathogen
  backs/
    back.pathogen
  parts/
    card.pathogen
    suits.pathogen
```

Unzipped, that is a [project folder](/docs#projects-the-project-folder):
the files, their folders, and the `pathogen.json` that says which
programs there are and which is the main.

The way back in is the **New Workspace** page. Under **Or import a
project**, choose a folder or a `.zip`, or drop one there. (On a touch
screen, only **Choose .zip…** is offered.) Before it makes anything, the
page lists what will come in:

![The New Workspace page's Import a project section showing Deck.zip, 7 files in 2 folders, as a tree: backs with back.pathogen, parts with card.pathogen and suits.pathogen marked module, then the four cards, the ace marked main](images/one-workspace-several-files-project-card.png "Deck.zip, about to become a workspace. The tree is in the order the workspace's own tree will show.")

- **The main and the order of the programs come from the project's
  `pathogen.json`.** A project without one gets one, which the page lists
  before you create the workspace.
- **What can't come in is listed,** each file with its reason, as an
  upload lists it.
- **Create Workspace** makes the workspace, which opens on its main.

This is the page that **Open in Playground** took you through at the top
of this post. A sample in a post is a project, too.

## Snapshots, copies and publishing

Everything that copies a workspace takes all its files.

A **snapshot** keeps the picture in the preview with every file as it was
drawn, and remembers which program drew it. On the snapshot's page,
**Code** opens that program beside the list of files:

![A snapshot's page: the list of the deck's files and folders on the left, the ace's code in the middle, and the saved picture of the ace on the right, with Start new workspace and Export buttons above](images/one-workspace-several-files-snapshot.png "A snapshot of the ace. Its page holds the whole deck as it was when the picture was taken. Start new workspace makes a workspace from it, which opens on its main: for a snapshot of another program, choose that program with the chip.")

Copying and publishing take every file too:

- **Copy Workspace**, in the workspace's menu, copies every file with
  your latest edits.
- **Make public** checks the main, with the files it imports, and sends
  the workspace for review. Once it's approved, its public page shows the
  main's drawing, **View source** shows every file, and **Open as new
  workspace** gives a visitor a copy of their own.
- **Every file goes public,** even a module no program imports. Delete
  anything you don't want seen before you submit.

There is one exception. A public page doesn't hand out font files, since
many fonts' licences allow using them but not passing them on. Part 5
shows what a visitor sees in their place.

## The deck, after the tour

<mini-workspace src="samples/post59/02-deck/queen-of-hearts.pathogen" caption="The queen of hearts, from the deck as the tour leaves it: four cards and the back in backs/, five programs in all, and the two modules in parts/. Open in Playground opens on its main, the ace." code-open></mini-workspace>

Seven files and a `pathogen.json`, each where you would look for it. No
card says how a spade is drawn or how big a card is. Each one names its
suit and its rank, and imports the rest, down to the spots where its pips
go.

## Where to go next

Look in `parts/card.pathogen` for `seven` and `ten`: two lists of spots
that say where the pips go. They are tables, written out as code. The next
part,
[The Table Says Where: JSON, YAML and CSV Files](/blog/the-table-says-where),
moves a table like that into a data file, where a spreadsheet can edit it.

The reference pages have what this tour left out:

- [Files in a Workspace](/docs#workspace-files-files-in-a-workspace): the
  rules for names, every limit, and what the error panel shows when a
  mistake is in another file.
- [Snapshots](/docs#snapshots-snapshots) and
  [Publishing](/docs#publishing-publishing-workspaces).
