# The Export dialog and the colour picker: faults found printing part 8's poster

**2026-12-24.** Part 8 of "A Kit and a Table" (`website/blog/a-route-on-the-wall.md`) walks a reader through the PDF export. Taking its screenshots and checking its steps found nine faults in the playground (`project-docs/modules/backlog.md`, "Found printing part 8's poster"). On the read of part 8 your answer was "Yes, let's fix these issues...I have encountered a couple of these issues in my own testing", with the commit and push to follow. This note is what was found and what was changed.

## What changed

| Fault | Before | After |
|---|---|---|
| A PDF's bleed is the workspace's Background, and the dialog doesn't say so | A poster on cream paper got a pale grey strip round it. The only way to know was to open the PDF | A note under "Bleed + crop marks" names the colour that will fill the bleed (and the page round the artwork, when there are margins), with its swatch, and says where to change it |
| The summary line gives the trimmed page while the file's page is larger | "page 29.7 × 42 cm with margins." for a file whose page is 31.57 × 43.87 cm | The line adds "With the bleed and crop marks, the file's page is 31.57 × 43.87 cm." |
| Page size cuts off its own first choice | "Match artwork — exact pri" | The list has a line to itself and shows the whole choice |
| Nothing confirms a download | The dialog stays open with nothing changed | A line above the buttons: "Saved as enchantments--main.pdf." (or "Downloaded …" in a browser with no save dialog) |
| Dark theme: the Margins field's stepper arrows are a white box | Light arrows on a dark field | The field draws them for the theme |
| Escape in the picker's field takes back a colour already applied and saved | The typed colour was on the canvas and saved; Escape put the old one back and left the picker open | Escape keeps the colour and shuts the picker |
| Escape in a picker that sits in the Export dialog or a text-layer popup (found by the code review) | It shut the whole dialog or popup | It shuts the picker; the next Escape shuts the dialog |
| The picker's sliders don't follow its colour | The sliders stayed at L 75, C 75, H 180 whatever the colour, and the first touch of one replaced the colour with `oklch(76% 75% 180)`, a bright teal | The sliders show the colour, in its own notation (R G B for a hex colour), and one step of a slider is one step from it |

Not changed, and still on the backlog: a program can't set the Background; the dialog's preview doesn't draw the bleed; the PDF has a MediaBox only (no TrimBox or BleedBox); a new workspace has "Show grid" ticked; a post's embed has its zoom controls over the foot of a tall drawing; the dev server's crashes.

## The picker: what was wrong

The picker is `<color-input>` from the npm package `hdr-color-input`, 0.4.4, which is the latest release. Two things about it, both seen on the dev site from outside the element (`tmp/picker/probe-*.ts`, not kept) and then read in the package's public repository (`github.com/argyleink/css-color-component`, read through a web fetch on 2026-12-24; nothing under `node_modules/` was opened):

1. **Its sliders are built once, when the element joins the page, from the value it has then.** After that only its own controls move them: the text field's typing, the sliders, the 2D area. Its `value` setter and its `value` attribute change the colour and leave the sliders alone. The playground's wrapper, `<pathogen-color-input>`, gave the inner element its value after it had joined the page, so every picker in the inspector, the Export dialog and Preferences opened with the sliders at the package's defaults. The repository's main branch has a fix (`#syncPanel`, called from the `value` setter), in 29 commits since 0.4.4 that aren't released.
2. **Escape in its text field is "abandon the edit", by design.** The source's comment: "First Escape abandons the edit — including any color already committed live — and keeps the popover open". The field applies each colour as it is typed, with a `change` event, so in the playground the colour was on the canvas and (five seconds later) saved before Escape took it back.

## The fix, and why it is outside the package

`playground/utils/color-input-fixes.ts`, used by the wrapper and by the editor's colour chips (`utils/cm-color-picker.ts`), which use `<color-input>` directly:

- **`syncColorInputControls(el)`** sets the element's colour space to the one it has. That is the one public path that rebuilds the sliders from the value. It also rewrites the value's text (`#cc3311` came back as `#cc3312`, a different colour by one step; `rgb(51 102 153)` as percentages), so the value is put back after it, and the `change` events of both are stopped before any listener of ours. It runs when the picker opens, and when the wrapper is given a value that is new.
- **Escape** is taken on the element's shadow root, ahead of the field's own listener: the field's text goes back to the colour in use (text that isn't a colour was never applied), the picker shuts, and the keyboard goes to its button.
- **`takeEscapeForPicker(event)`** is for an owner that shuts itself on Escape from a listener on `document` in the capture phase, which runs before anything in the picker: the Export dialog and the two text-layer popups ask it first, and when the key was pressed in an open picker, the picker shuts and the owner stays.

The dialog's note is worded by `playground/utils/pdf-page-fill.ts` from the page's layout: it names the bleed, the space around the artwork (margins, or the bars beside artwork whose shape isn't the page's), or both, and is hidden when the artwork covers the page.

You wrote "We might need to update the node package". There is no later release to update to: 0.4.4 is the newest on npm. The choices were:

1. **Correct it from outside** (done). Nothing in the build changes, and it comes out when a release has the fix: the comment at the top of `color-input-fixes.ts` says which half.
2. **Install the package from its repository's main branch.** That takes 29 commits nobody has released, needs the package's own build to run at install time (here and on Cloudflare Pages), and doesn't change Escape, which is the package's design.
3. **Patch the built bundle** (`scripts/lib/vendor-patches.ts`). It needs the exact text of the package's built file, which is under `node_modules/`.

## Checks

| Check | Result |
|---|---|
| `npx vitest run tests/color-input-fixes.test.ts tests/pathogen-color-input.test.ts tests/pdf-page-fill.test.ts` | 33 pass (18, 7 and 8) |
| `verify-picker.ts`: the wrapper in eight colour notations, the Canvas Background, an editor chip | 70 of 70 |
| `verify-export-dialog.ts`: the note, the summary, Page size, the "written" line, the stepper, Escape in the dialog's own picker, both themes | 43 of 43 |
| Part 8's own scripts, updated for the dialog as it is now: `b8/shoot-route.ts` (the pictures, and the PDF measured again) and `b8/verify-post.ts` (the page as a reader meets it) | see note 42 |

Pictures beside this file: `export-dialog-light.png`, `export-dialog-dark.png`, `export-dialog-margins-*.png`, `export-dialog-written-*.png`, `verify-picker-background.png`.

Both reviews, with every finding and what was done: `reviews.md`.

## One thing seen and left

A colour chip in the editor is made with its `value` attribute before it joins the page, and the package rewrites the value as it builds its sliders then: the chip's own `value` reads `#369` for `#336699` in the code, and `#cc3312` for `#cc3311`. The code isn't changed by this (no `change` is sent), and the first edit writes a colour from the sliders either way. It was so before today.
