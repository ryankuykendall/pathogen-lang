# Review: docs/exporting.md, "The file's name"

2026-12-21. The content-reviewer agent's round table (UXD, UXE, PM, ID) over the one new
paragraph and how it sits among its neighbours. It read the code and the tests and ran
nothing.

**8 findings: 2 MUST, 4 SHOULD, 2 COULD. All 8 taken.** The paragraph below is what awaits
your approval.

| # | Finding | What was done |
|---|---|---|
| 1 MUST | "so two exports never ask for one name" is false: `tries/large.pathogen` and a program named `tries-large.pathogen` both give `cartons--tries-large.svg`, and one program exported twice asks for one name twice. Two code comments overstated it the same way. | "each program's file has a name of its own". The comments say what is true, and name the one collision. A test holds it as known behaviour. |
| 2 MUST | An export opened from a snapshot is named after the snapshot, whatever the workspace's programs: the snapshots page hands the dialog the snapshot's name and no programs. The next paragraph says "The same dialog opens from a saved snapshot", so a reader would take the rule to hold there. | That paragraph now ends "and the file is named after the snapshot"; docs/snapshots.md's **Export…** line says the same. Checked in `workspace-snapshots-view.ts`. |
| 3 | "the workspace's name as its address writes it": an address doesn't write, and the reader has to work out the form. | "the workspace's name as it appears in the page's address, in lowercase with hyphens". |
| 4 | `Gear-train.svg` beside `cartons--main.svg` looks like a mistake in the case. | The paragraph gives both workspaces' names ("Gear train", "Cartons"), and "in lowercase" explains the second. |
| 5 | The folder case belongs in the paragraph: "the program's file name" is wrong for `tries/large.pathogen`. The no-slug case is clutter: the page adds the slug to the address as it loads. | One sentence for the folder. The no-slug case stays out of the docs (it is in the code's comment and a test). |
| 6 | With one program, the name is the legend's **Name** field, so changing that renames the file; with several programs it doesn't. | "If you change **Name** in the legend, the file takes that name instead." Checked in `export-modal.ts` (the form's Name input writes the value the file's name is made from). |
| 7 | Only SVG was shown. | "PNG and PDF files are named the same way. If your browser asks where to save the file, you can change the name there." |
| 8 | Keep the bold run-in: the page opens other paragraphs so (**Syntax highlighting**, **Precision**). | Kept. It has no anchor of its own; nothing links to it. |

No other page contradicts it: docs/workspace-files.md's "Gear studies" downloading as
`Gear-studies.zip` is the one-program form.

## The paragraph, for your approval

> **The file's name.** In a workspace with one program, the file takes the workspace's
> name, with dashes for spaces and punctuation: "Gear train" exports as `Gear-train.svg`.
> If you change **Name** in the legend, the file takes that name instead. In a workspace
> with several programs, each program's file has a name of its own: the workspace's name
> as it appears in the page's address, in lowercase with hyphens, then `--`, then the
> program's name. In a workspace named "Cartons", at `/workspace/cartons--…`,
> `main.pathogen` exports as `cartons--main.svg` and `large.pathogen` as
> `cartons--large.svg`. A program in a folder keeps the folder's name:
> `tries/large.pathogen` exports as `cartons--tries-large.svg`. PNG and PDF files are named
> the same way. If your browser asks where to save the file, you can change the name there.

You approved that text on 2026-12-21 and then changed the rule it describes ("let's make
this consistent with what we just decided with multiple program exports… `${workspaceTitle}
-- ${path} -- ${filename}`… drop `-- ${path}` if the file is in the root of the
workspace"). **The paragraph as it now stands, which has not been through a second
review:**

> **The file's name.** An exported file is named for the workspace and the program it
> draws, with `--` between them: the workspace's name as it appears in the page's address,
> in lowercase with hyphens, then the program's name. In a workspace named "Cartons", at
> `/workspace/cartons--…`, `main.pathogen` exports as `cartons--main.svg` and
> `large.pathogen` as `cartons--large.svg`. A program in a folder has the folder's name
> between the two: `tries/large.pathogen` exports as `cartons--tries--large.svg`. A
> workspace with one program is named the same way, such as `gear-train--main.svg`. PNG and
> PDF files are named as SVG files are. The legend's **Name** is the title on its card,
> and changing it doesn't change the file's name. If your browser asks where to save the
> file, you can change the name there.

What the first review found still holds in it: findings 2, 3, 5, 7 and 8 as taken. Finding
1's collision is gone (a folder is now a part of its own, so `tries/large.pathogen` and
`tries-large.pathogen` get two names). Finding 6's sentence is turned round: the legend's
Name no longer names the file. Finding 4's two examples in two cases are gone: every name
is from the address.

And one clause added to each of two other places:

| Where | Added |
|---|---|
| docs/exporting.md, the paragraph on exporting from a snapshot | "…and the file is named after the snapshot." |
| docs/snapshots.md, **Export…** | "…and the exported file is named after the snapshot." |
