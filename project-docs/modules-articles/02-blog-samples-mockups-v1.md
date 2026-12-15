# Blog samples with several files: mockups v1

2026-12-11. Step 0a of `01-plan.md`. You said blog samples were supposed to support several files. This note says what exists, shows mockups of what a post would look like, and asks five questions. Nothing in the playground or the blog build has changed yet.

**The gallery page:** `website/bbwp/2026-12-11-18:00:00--modules--blog-samples-several-files-mockups-v1.bbwp.html` (six states, light and dark; open the file, or `npm run serve:bbwp` and `localhost:3001/website/bbwp/`).

## Before and after

| | Today | Proposed |
|---|---|---|
| A sample | one `.pathogen` file in `samples/postN/` | also a folder, `samples/postN/<name>/`, with `main.pathogen` and its modules, data, SVG and font files |
| The embed's code panel | one file | the same panel, naming the open file and "3 files", with the files in its menu |
| `compile:samples` | each `.pathogen` file on its own | a folder's `main.pathogen` only; the CLI reads its imports from the folder |
| Open in Playground | the code, and font files (note 110, 5h) | every file, with its folders |

## What exists today

- **The viewer already shows several files.** `<mini-workspace>` takes `sourceFiles` and shows them in `<source-files>` (2e step 3b, mockups v12 to v14). The snapshots page and the review modal use it. There the ↗ is hidden, because it would carry one file.
- **The blog build writes one program per embed** (`processMiniWorkspaceTags`, `scripts/build-blog.ts`), plus `data-fonts`.
- **`compile:samples` looks one folder deep** (`findSamples`), so a folder inside `postN/` is ignored today. Nothing breaks by adding one.
- **No published sample uses `import`.**
- I found no earlier decision on this in the notes or `backlog.md`. Note 58 says the blog's embeds "are one program".

## The mockups

Made on the dev site by `mockups-blog-samples-v1/shoot.ts`. The sample is `mockups-blog-samples-v1/project/`: a program, a module (`parts/gears.pathogen`) and a table (`data/sizes.csv`), which the CLI compiles to three gears.

- **Real:** the post's page, `<mini-workspace>` and its code panel, the drawing, the New Workspace page and its project card (read from a .zip of the same three files).
- **Made up:** that a post's embed is given several files, that the ↗ shows with them, and the New Workspace page's words for a sample.

| Screen | What it shows |
|---|---|
| 1a | The sample in a post, open on `main.pathogen`. The panel's line reads "main.pathogen ⌄ · 3 files". The ↗ shows. |
| 1b | The menu open: the viewer's sheet at the bottom of the window, with the files as the workspace tree shows them. |
| 1c | The module, chosen from the menu. |
| 1d | The CSV file, coloured as a table. |
| 1e | A phone: the same menu above the code, the drawing under it. |
| 2a | Open in Playground: the New Workspace page with the sample's files in the project card, the main badged, and `pathogen.json` marked new. |

## What the mockups found

- **In a post, the list is a menu, not a list beside the code.** A post's column is 768 px, so the code panel is about 380 px. The viewer shows its list beside the code from 480 px. The storybook's "several files" story is 1,100 px wide, which is why it shows the list.
- **The menu's sheet spans the window on a wide screen** (1b). It was built for phones. It works, and it's heavier than a post needs on a desktop.
- **A sample with the default black stroke can't be seen in the dark theme.** The first run drew black gears on the dark canvas. Samples set their own colours, as published ones do; the mock now uses a `PathLayer` with a stroke.
- **The page reads a .zip of the sample exactly as a project import does**, so Open in Playground can reuse that path as the plan said.

## Questions for you

1. **The embed** (1a, 1c to 1e): the viewer as it is, opening on the program that drew the picture, with the ↗ shown. *Recommended: as shown.*
2. **The file list on a wide screen** (1b):
   - (a) the menu and its sheet, as built. *Recommended for now:* nothing new to build, and it's the same on every screen;
   - (b) a small list that drops from the file's name on screens wide enough. This is new work in `<source-files>` and needs its own mockup;
   - (c) a wider code panel for a sample with several files, so the list sits beside the code. That leaves the drawing about 290 px.
3. **Open in Playground** (2a):
   - (a) the New Workspace page lists the sample's files in the project card. *Recommended;*
   - (b) the page as it is today, with no list.
4. **Which files come along:**
   - (a) every file in the sample's folder. *Recommended:* the folder is the project, and a reader gets exactly what the post's author had;
   - (b) only the files the main's imports reach.
5. **`pathogen.json`:** a sample's folder has one only when it has several programs. Without one, the workspace writes its own. *Recommended.*

## Not checked yet

- What a signed-out reader gets from Create Workspace with several files. The mock's page was signed out and showed the card; Create wasn't pressed.
- The limits: a sample folder over 20 files, or a data file over the size a create can send. The build will follow the project import's rules.

## Files

- `mockups-blog-samples-v1/project/`: the sample, with the CLI's `main.svg` and `main.png`.
- `mockups-blog-samples-v1/shoot.ts`: the script.
- `mockups-blog-samples-v1/*.png`: the six states, light and dark.
- `project-docs/modules/mockups-bbwp.ts`: the gallery entry. Its "Source:" line now gives each set's path from the repository's root, so a set outside `project-docs/modules/` reads correctly; the other pages' lines are unchanged.

## Your answers

2026-12-11:

1. Not answered directly. Your other answers build on the embed as shown, so I'm taking it as agreed unless you say otherwise.
2. A version of (b): "The bottom sheet in the mock-ups for the file-picker feels too disconnected from the code. Can we see a version where file-picker is just a fly-out menu over the code-editor (or a drawer from the left that slides in and out?" Mockups v2 show both (`03-blog-samples-mockups-v2.md`).
3. (a): the New Workspace page lists the sample's files in the project card.
4. (a): every file in the sample's folder comes along.
5. Agreed: a sample's folder has a `pathogen.json` only when it has several programs.
