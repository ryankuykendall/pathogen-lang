# 12: A2, "One Workspace, Several Files": drafted, reviewed, ready for you to read

2026-12-12. The second post of *A Program Is a Set of Files*, from the synopsis you
approved in note 09. Nothing is committed.

- **The post:** `website/blog/one-workspace-several-files.md`, at
  `http://localhost:3000/blog/one-workspace-several-files`. Dated 2026-12-15.
- **The review:** `reviews/a2-one-workspace-several-files-review.md`. Twenty-two
  findings, twenty-one taken, one declined.

## What there is

| | |
|---|---|
| **Subject** | A deck of cards: each card a program, the suits and the card's blank in two modules, the ace of spades as the main. |
| **Samples** (`samples/post59/`) | `01-deck`: three cards and two modules at the top, as the tour starts. `02-deck`: the deck as the tour leaves it, with the queen, the back in `backs/`, and the modules in `parts/`. |
| **Screenshots** (9, each light and dark) | The three parts; the program list; the + menu; an upload's message; Move to… with the line that says what will change; the import rewritten, with Undo; a phone, the Files panel closed and open; the New Workspace page's card for a `.zip`; a snapshot's page. |
| **Code in the post** | One program, the queen, which the reader pastes into a new file. |

## The ladder, as written

1. The tree, the tabs and the preview.
2. The main, `pathogen.json` and the program list.
3. Adding a file: the + menu, and the queen.
4. Uploading files: a folder, and what is left out.
5. Moving a file, and every import that names it.
6. On a phone or a tablet.
7. Out to a folder, and back in.
8. Snapshots, copies and publishing.

The synopsis had seven rungs; adding and uploading are two sections here.

## How the screenshots are taken

`a2/shoot-one-workspace-several-files.ts` starts a workspace from `01-deck` and then
does what the post does, in the post's order, through the workspace's own controls:
New program, Upload folder…, New folder, Move to… twice, a snapshot, Download
workspace, and the New Workspace page with the `.zip` it just downloaded.

**After the tour it compares the workspace's seven files with `02-deck`, and stops if
any differs.** They match, byte for byte, the rewritten imports included. So the
post's "before" and "after" samples are what the playground does to one to make the
other.

It runs as a throwaway account in the local database, since a snapshot needs one, and
deletes the account and its workspaces at the end.

## Checked

- `a2/verify-post.ts`: see the session's report for the final count. It checks the
  page in light, dark and on a phone; both samples through Open in Playground to a
  workspace that draws; and what the post quotes (the queen, the `pathogen.json`, the
  downloaded folder's listing) against the samples.
- `format:samples` clean; `compile:samples -- --post=59`, eight programs;
  `validate:samples`, no warnings; `tests/docs-examples.test.ts` passes.
- `check-links` after the last rebuild: see the session's report.

## Found while making it (friction log, entries 14 to 22)

- **A function can't be called inside a text layer's `apply` block,** so a module
  can't export a function that writes text. Each card writes its own two ranks.
- **A const named `middle` changed what `text-anchor: middle` meant** in the same file.
- **`let x = PathLayer('x') someStyle;` doesn't parse;** the `define` form does.
- **The validator took the ranks for text run over by a shape** (the card), until the
  card filled enough of its drawing to count as a background.
- **The preview's zoom bar sits on a tall drawing's foot,** on a phone and on the
  snapshots page.

None is fixed here; each is logged with where it stands.

## Declined from the review

**Saying that `pathogen-lang Deck` compiles the ace, and that VS Code lists the same
five programs.** The docs say so, but the npm package and the `.vsix` that read a
project of several files aren't released, and the plan holds the CLI and VS Code post
until they are. The post links the Projects page and says no more.

## For you

1. **Read the post.**
2. **The queen's code is the one long listing in a post that promised little code.**
   It is there so a reader can follow the New program step. Say if you'd rather the
   post only pointed at the finished deck.
3. **The reader has no `backs` folder to upload,** so that step is shown and not
   followed; the post says so where the folder is first mentioned.
4. **Two shots include the site's header** (the upload's message and the move's),
   because a message sits over it. The other seven start at the workspace's own bar.
