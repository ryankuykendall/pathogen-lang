# Blog samples with several files: mockups v2, the file picker

2026-12-11. Follows `02-blog-samples-mockups-v1.md`. Your answer to its question 2:

> The bottom sheet in the mock-ups for the file-picker feels too disconnected from the code. Can we see a version where file-picker is just a fly-out menu over the code-editor (or a drawer from the left that slides in and out?

Both are mocked here. Your other answers (3 a, 4 a, 5 agreed) are recorded in note 02 and stand. Nothing in the playground or the blog build has changed yet.

**The gallery page:** `website/bbwp/2026-12-11-20:00:00--modules--blog-samples-several-files-mockups-v2.bbwp.html` (eight states, light and dark).

## The two pickers

| | v1: the bottom sheet | A: the fly-out | B: the drawer |
|---|---|---|---|
| Opens from | the file's name | the file's name | the file's name (a button of its own in a build) |
| Where the files show | the bottom of the window | under the name, over the code | the panel's left edge, over the code |
| The code while it's open | covered by the page's dimming | not dimmed; about five lines covered | dimmed; a little over half covered |
| Room for a long list | 70% of the window's height | the code panel's height | the code panel's height |
| Closes on | a file, Esc, a press outside | the same | the same |

## How the mockups were made

`mockups-blog-samples-v2/shoot.ts`, on the dev site, with v1's post and sample.

- **Real:** the post's page, `<mini-workspace>`, its `<source-files>` code panel, and the file rows, which are the viewer's own (its sheet's).
- **Made up:** that a post's embed is given several files, and where the rows show. A stylesheet put on the panel moves the viewer's sheet under the file's name (A) or to the panel's left edge (B).
- Nothing moves in a screenshot. In a build the fly-out would appear in place, and the drawer would slide.

| Screen | What it shows |
|---|---|
| A1 | The fly-out, closed: the file's name with a chevron, and "3 files". |
| A2 | The fly-out, open, in the embed. |
| A3 | The same in the whole window, to compare with v1's 1b. |
| A4 | The fly-out on a phone. |
| B1 | The drawer, closed: the chevron points right. |
| B2 | The drawer, open, in the embed. |
| B3 | The same in the whole window. |
| B4 | The drawer on a phone. |

## What the mockups found

- **Both sit with the code,** which was your point about the sheet.
- **The fly-out covers less.** Three files and two folders cover about five lines. The drawer covers 204 px of the 380 px code panel.
- **On a phone, both have only the code panel's height,** about 165 px. Five rows just fit the fly-out (A4). A sample with ten files would scroll inside it. The bottom sheet has 70% of the window.
- **The viewer is shared.** The snapshots page, the review screen and a public page's View source use `<source-files>` too, and show the menu and sheet when their panel is narrow. A new picker either reaches all of them or is a second behaviour only posts have.

## Questions for you

1. **Which picker:**
   - (A) the fly-out. *Recommended:* it opens from the name you pressed, covers the least code, and a sample has few files;
   - (B) the drawer. It's the workspace's tree in its usual place, and a long list gets the panel's full height. While it's open, half the code is covered.
2. **On a phone:**
   - (a) the bottom sheet stays. *Recommended:* it has room for 20 files, where a fly-out or a drawer has about 165 px;
   - (b) the new picker on every screen, so there is one behaviour.
3. **Where else it applies:**
   - (a) wherever the viewer's panel is narrow and the window is wide, on every page that uses it. *Recommended:* one viewer, one behaviour;
   - (b) in blog posts only.
4. **If you choose the drawer:**
   - (a) closed until asked for. *Recommended;*
   - (b) open when the code panel opens.

## What the build would add, for either picker

- The picker in `playground/components/shared/source-files.ts`, with the tree's own keys (arrows, Enter, Esc) and the keyboard given back to the name when it closes.
- Its story in the storybook, and a built-against-mockup page in the gallery.
- A check that nothing above the panel clips it in a post, on the snapshots page, in the review modal and on a public page.

## Files

- `mockups-blog-samples-v2/shoot.ts`: the script.
- `mockups-blog-samples-v2/*.png`: the eight states, light and dark.
- `project-docs/modules/mockups-bbwp.ts`: the gallery entry.

## Your answers

2026-12-11:

1. (B): the drawer.
2. (b), "but this would be limited to the mini-workspace experience": the drawer on every screen, phones included, in `<mini-workspace>`.
3. (b): "I think that this is the only place where we use the mini-workspace other than on the explore and featured pages, where code is separated from the preview".
4. (a): closed until asked for.

**One correction to 3, and how the build reads it.** `<mini-workspace>` is in three places, not one: blog posts (`blog-post-view.ts` and the static pages), the snapshots page (`workspace-snapshots-view.ts`) and the review screen's modal (`admin-moderation-view.ts`). The explore and featured detail pages use `<source-files>` on its own (`detail-source-mount.ts`), as you say. Taking 2 and 3 together, the build gives the drawer to `<mini-workspace>` wherever it shows several files in a narrow panel, so the snapshots page and the review modal get it too when they're narrow (a phone), and a public page's View source keeps the bottom sheet. Keeping it to blog posts alone is one attribute less on two pages; say if you'd rather.
