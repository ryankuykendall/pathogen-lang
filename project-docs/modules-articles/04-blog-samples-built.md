# Blog samples with several files: built

2026-12-11. Step 0a of `01-plan.md`, built to your answers on notes 02 and 03. Local, not committed.

**The gallery page, built beside its mockups:** `website/bbwp/2026-12-11-23:00:00--modules--blog-samples-several-files-built.bbwp.html`.

## Before and after

| | Before | Now |
|---|---|---|
| A sample | one `.pathogen` file in `samples/postN/` | also a folder, `samples/postN/<name>/`, with a program and the modules, data files, SVG files and font files it imports |
| The embed's code panel | one file | every file of the sample; the open file's name and "4 files" |
| Its file list, where the panel is narrow | a sheet at the foot of the window | a drawer that slides over the code from the panel's left edge |
| `compile:samples` | each `.pathogen` file on its own | each program of a sample's folder, never a module; again when any file of the folder changes |
| `format:samples` | refused a program that had an `import` | reads the file's imports from its folder |
| `validate:samples` | a folder's SVGs | also each sample folder inside a post's; its modules held to the formatter |
| Open in Playground | the code and font files | every file: the New Workspace page lists them, then makes the workspace |

## Your answers, and how each was built

| Answer | Built as |
|---|---|
| Note 02, 3 (a): the New Workspace page lists the files | The project card a .zip import uses, headed **From the blog**, with no "Choose another…". The same planner reads a sample (`pickFromSample`, a third kind of pick beside a folder and a .zip). |
| Note 02, 4 (a): every file in the folder comes along | Every file a workspace can hold. Left out: a program's own drawing (`main.svg` beside `main.pathogen`), kinds a workspace doesn't hold (a licence's `.txt`, a `.png`), and names that start with a dot. |
| Note 02, 5: `pathogen.json` only with several programs | Without one, the card marks `pathogen.json` **new** and shows the one the workspace writes. With one, its first program is the main. |
| Note 03, 1 (B): the drawer | `picker = 'drawer'` on `<source-files>`. It's in the page while closed, so it slides; closed, it's hidden and takes no keyboard. |
| Note 03, 2 (b): on every screen, in the mini-workspace | No width rule: a phone gets the drawer too. Its list scrolls there, and opens with the shown file's row in view. |
| Note 03, 3 (b): blog posts only | **Read as "the mini-workspace":** see "For you to confirm". |
| Note 03, 4 (a): closed until asked for | It starts closed. |

## For you to confirm

**The drawer reaches two more places than you named.** `<mini-workspace>` is on blog posts, and also on your snapshots page and in the review screen's modal. All three now use the drawer when their code panel is narrower than 480 px, which for those two means a phone or a narrow window. A public page's View source uses `<source-files>` on its own and keeps the bottom sheet. Your answers 2 and 3 pointed two ways here ("limited to the mini-workspace experience", and "the only place where we use the mini-workspace"), so I took the one behaviour. Keeping it to blog posts is one attribute on the embed.

## What changed

**The build**
- `scripts/lib/sample-files.ts` (new): reads a sample's folder, gives each file its kind (a program or a module is the engine's call), and writes the files as a JSON child of the embed. It stops the build, naming the sample, when `src` names a module or a missing file, the folder holds more than 20 files, a file is over 128 KB, or the texts together are over 256 KB.
- `scripts/build-blog.ts`: calls it. A sample's text is now put into the page by a function, so a `$&` or `$$` in a file is kept as written (it was read as a pattern before; no published sample has one).
- `scripts/compile-samples.ts`, `validate-samples.ts`, `format-samples.ts`: take a sample's folder.

**The page**
- `playground/components/shared/source-files.ts`: the drawer.
- `playground/components/blog/mini-workspace.ts`: reads the JSON child, shows the files, asks for the drawer, and hands every file to Open in Playground.
- `playground/utils/sample-files.ts` (new): checks a sample's files before they're used, wherever they came from. One entry that doesn't fit and it isn't a sample.
- `playground/services/project-import.ts`, `playground/components/views/new-workspace-view.ts`: the sample as a pick, and the card's wording for it.

**Docs for whoever writes the next post:** `website/blog/CLAUDE.md`, "Samples with several files". Its description of what the build writes was stale (it described a `code-data` attribute nothing reads) and is rewritten. `scripts/CLAUDE.md` has the scripts' rows.

## How it was checked

- **End to end, on the dev stack** (`verify/0a/verify-0a.ts`, 33 checks, all pass). The post is a temporary one (`verify/0a/setup.ts` puts it in place and takes it away), built by the real blog build, with a sample of a program, a module, a table and a font file:
  - what the build wrote, and that the font is served as bytes;
  - the embed on the static page in light and dark: the drawer in place and away (measured against the panel), each kind of file shown, Escape and a press on the shaded code;
  - a phone;
  - a one-file sample beside it, and a published post's (heading-turn): unchanged;
  - the app's own blog route;
  - Open in Playground signed in: the card, then Create Workspace, then the workspace's files by hash from the API, and its drawing with no error;
  - Open in Playground signed out: the same card, and a workspace that draws.
- **Tests:** `tests/blog-sample-files.test.ts` (11), `tests/playground-sample-files.test.ts` (16), and the drawer's in `tests/playground-source-files.test.ts` (9 new). The full suite passes.
- **The published posts' pages are unchanged.** After the check, the generated blog output is byte for byte what it was before this work (your uncommitted output included).
- **`npm run typecheck:playground` reports three errors, in `svg-preview-pane.ts` and `font-loader.ts`.** Neither file is touched here, and both are as they are at HEAD. None is in a file this step changed.

## The code review, and what it changed

The code-reviewer agent read the change. It found the trust boundary clean: a sample's paths are plain names, a font is fetched only from the blog's own address, a file's kind is the planner's call and not the note's, and every string that reaches the card is escaped. Fixed from its findings:

| Finding | Fix |
|---|---|
| A sample could stay on "Reading…" for good if the page was left while a font was still coming, with Create off | The plan is kept when it arrives; a test leaves the page mid-read and comes back |
| The card's sample wording hung on a field only some paths reset | Every pick now says whether it's a sample |
| The test "opening and closing lay nothing out again" couldn't fail (it compared elements by shape, not identity) | It compares the very elements |
| Laid out again while open (a theme change), the drawer lost the keyboard | It goes back to the shown file's row; tested |
| `.DS_Store` in a sample's folder made it compile on every run | Names that start with a dot aren't inputs |
| `validate:samples` told a sample folder by a pattern over the whole path, so a checkout under a folder named `post1` would change its behaviour | It reads the path from its `samples` folder on |
| A note with a title that isn't text would throw | Only text is taken as text |
| `?import=` could name any of the site's stored keys, which was then removed (older than this step) | Only a key Open in Playground makes is read |
| A note whose sample wasn't whole opened the program alone | It adds nothing and says so |

Left as they are: Escape closes every open drawer on a page, not only the last opened; and a drawer open when its embed is taken off the page comes back open. Neither loses anything.

## Not done here

- **Step 0b,** a post's screenshots with a dark version: next.
- **No published post uses a several-file sample yet.** The first will be the feature tour's first post.
- **The CHANGELOG** entry, with the rest of step 0.
- **A font that can't be fetched** is left out by the card with "couldn't be read.", the planner's words for any file it can't read. "Couldn't be fetched" would be truer.
- **Each run of the check leaves one workspace in the dev API,** the signed-out reader's: the script can delete only the signed-in one. Four runs, four workspaces, in local state only.

## Files

- `verify/0a/setup.ts`, `verify/0a/verify-0a.ts`, `verify/0a/verify-0a-results.json`, `verify/0a/sample/` (the check's sample), `verify/0a/*.png` (the built screens).
- `friction-log.md`: five things found on the way.

## Your answers

(none yet)
