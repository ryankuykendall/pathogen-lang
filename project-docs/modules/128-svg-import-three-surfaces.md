# SVG import: the three surfaces (step 8)

2026-12-04. Step 8 of note 118's plan: one project with step 0's real files through the CLI, VS Code and the playground, then Download workspace and the CLI again. Done when the drawing is the same path by path and the messages are the same. **It is: 32 of 32 checks pass.** No code changed in this step.

## What was run

`verify/svg-import/verify-step8-surfaces.ts`, with each surface through the code it ships:

| Surface | Through |
|---|---|
| CLI | The built `dist/cli.js` |
| VS Code | The extension's shipped code reads the project; the real preview page, under its content security policy and with the bundled library, draws it; the bundled language server over stdio gives what the Problems panel would |
| Playground | The dev playground against the dev API, a saved workspace holding the same files |
| Download workspace | The playground's own `.zip`, unzipped, through the built CLI |

**The project:** all 15 files of step 0's set (5 from Figma, 6 from Illustrator, 4 from Inkscape), as downloaded, and one program. For each file the program draws it whole (`toPathBlock()`), then draws each of its shapes in a layer of its own in the shape's paint (`shape.styles`). A sixteenth file of 2.2 MB and 34,000 shapes makes the playground read one file by its hash. The program logs two values read from the files.

That comes to 615 paths: 614 shape elements, each in its own layer, and one path on the default layer holding the 15 whole files and the large file's shape. (614 is more than the 566 shapes note 122 counted as drawn: a selector also finds the shapes a file keeps aside, in `<defs>`, clip paths and markers.)

## What was compared

| | CLI | VS Code | Playground | Downloaded, then CLI |
|---|---|---|---|---|
| Every path's data, in order, within 1e-9 | the reference | same | same | same |
| Every layer's name | the reference | same | same | same |
| Every shape's paint, attribute by attribute | the reference | same | same | same |
| The two log lines, at their lines | printed | (VS Code shows no logs) | same words in the console | — |
| The files themselves | — | sent as read from disk | carried as text, the large one by hash | every file byte for byte in the `.zip`, CRLF line ends too |

**The three mistakes,** each a small project, in the CLI's words on every surface:

| Mistake | The words | VS Code | Playground |
|---|---|---|---|
| A selector that matches nothing, then used | `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?` on line 5 | An error on line 5 with the same words | The error panel, `Line 5` and the same words |
| A file that isn't SVG | `art/notes.svg isn't an SVG file: its first element is <html>, not <svg>.` then `imported from main.pathogen line 1` | The preview stops with both lines; an error at the import with both | The error panel, under the file's name |
| A mistake at a place in the file | `art/broken.svg line 3, col 1: </svg> closes a <g> that's still open.` then `imported from main.pathogen line 1` | The same two ways | The error panel, under the file's name |

## One difference, and it isn't SVG import's

The default layer has no style of the program's, so each surface paints it by its own setting: the CLI's `--stroke` default, written `#000`, and the playground's canvas colour, written `#000000`. The same black, spelled two ways. The check compares the default layer's paint as colours, and every layer the program styled attribute by attribute.

## Not covered here

- **An installed `.vsix` in VS Code itself.** As for fonts and 3b, the hand check stays with the release. Everything the extension ships was driven directly (this step and step 7).
- **The playground's underline on a selector that matches nothing before the null is used** (note 126, question 2): VS Code warns there and the playground doesn't. That difference stands until you choose.
- **The SVG view** has no counterpart on the other surfaces, so it isn't a parity question (step 6 checked it against its mockups).

## Pictures

`verify/svg-import/step8/`: `cli.png` (the CLI's own PNG of all 15 files in their cells), `vscode-preview.png`, `playground.png`, and the error panel for each mistake. Results: `verify-step8-surfaces-results.json`.
