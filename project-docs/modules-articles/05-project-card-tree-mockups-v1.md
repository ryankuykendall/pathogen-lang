# 05: the project card's files as a tree, mockups v1

2026-12-12. After note 04 (step 0a as built).

## What you said

On the New Workspace page as Open in Playground reaches it (note 04, screen 6):

> For the most part, this looks good, however I am not a fan of the flattened
> directory structure styling of the project directory manifest as it is
> rendered here. Let's address that before moving on.

The card listed each file by its whole path (`parts/gears.pathogen`), grouped by
kind: programs, modules, data, SVG, fonts, then `pathogen.json`. That list is
2g's, made for a project folder and a `.zip`; step 0a reused it for a sample.

## The mockups

Gallery page: `website/bbwp/2026-12-12-09:00:00--modules--project-card-tree-mockups-v1.bbwp.html`
Screenshots and `shoot.ts`: `mockups-project-card-tree-v1/`.

Real: the New Workspace page on the dev site, reached with a sample as Open in
Playground leaves it; the card's head and foot; every row's icon, name, badge
and kind word. Made up: the folder rows, the indent and the order, put together
from the page's own rows by a script on the page. No component code is changed.

Two samples: the gear train of the screenshot (4 files in 3 folders), and a
larger one (9 files in 5 folders, a folder in a folder, two programs).

| | Now | A: folders first | B: the main first |
|---|---|---|---|
| A file's row | its whole path | its name, under its folder's row | the same |
| Order | by kind: programs, modules, data, SVG, fonts | the Files panel's: folders by name, then top-level files by name | top-level files first, in the program list's order, then folders |
| `pathogen.json` | last | last | last |
| Kind words and badges | shown | kept | kept |

Kept in both: the "main" badge, "new" on a written `pathogen.json`, the kind
word after a module, data, SVG or font file (a name alone says less than a
path did), and the note under a program that isn't in the project's list.

Not drawn: chevrons. The card's tree doesn't fold: it's a list of what comes in,
at most 20 files.

## Questions

1. **Which order:** (A) folders first, recommended: the order the new
   workspace's Files panel shows a moment later, and of the drawer in the post;
   or (B) the main first, which keeps the card's present lead but is an order
   nothing else in the app uses.
2. **A project folder and a .zip** use this same card. (a) The tree for all
   three, recommended: one card, and `docs/workspace-files.md`'s sentence on the
   list's order ("each program, with the main marked, then each module, …")
   changes to match; or (b) the tree for a blog sample only.

## Your answers

2026-12-12: "folders first, and the tree for all three". So 1 A and 2 a.
Built in note 06.

## The build, once answered

- `playground/components/views/new-workspace-view.ts`: the rows from
  `utils/file-tree-rows.ts` (`treeRows`, which the Files panel and the code
  panel already use) for A, so the order has one source.
- `new-workspace-view.css`: the indent.
- `docs/workspace-files.md` "A workspace from a project": the sentence on the
  order, if 2a.
- Tests beside `tests/playground-new-workspace-import.test.ts`; the card
  reshot for a folder, a `.zip` and a sample, light and dark and on a phone.
