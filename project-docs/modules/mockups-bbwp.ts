// The modules mockups as review pages in the BBWP gallery (website/bbwp/, served at
// localhost:3001/website/bbwp/index.html). One self-contained page per mockup set, every
// state in light and dark with a theme toggle, as the 2e-5d page was made. Each set has a
// fixed timestamp (when it was first committed), so running this again replaces its page
// rather than adding another.
//
//   npx tsx project-docs/modules/mockups-bbwp.ts
//   npx tsx scripts/update-bbwp-index.ts

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface Figure {
  /** The PNGs are `<base>-light.png` and `<base>-dark.png`. */
  base: string;
  caption: string;
  note: string;
  /** A phone-width shot: shown narrower. */
  phone?: boolean;
  /** For a build's screenshots: the mockup it's checked against, shown beside it (folder under project-docs/modules, base). */
  mockup?: { dir: string; base: string };
  /** Shot in the light theme only: shown in both. */
  lightOnly?: boolean;
}

interface MockupSet {
  dir: string;
  stamp: string;
  slug: string;
  title: string;
  lede: string;
  figures: Figure[];
  /** Extra HTML after the figures, such as the questions for the owner. */
  after?: string;
}

const MODULES = join(process.cwd(), 'project-docs', 'modules');

const SETS: MockupSet[] = [
  {
    dir: 'mockups-2f-vscode-chip',
    stamp: '2026-11-21-15:34:29',
    slug: '2f-vscode-program-chip',
    title: '2f: the program chip in VS Code’s preview',
    lede: 'Phase 2f, mockup v1 (note 66; approved). The playground’s program chip in VS Code’s preview, in a VS Code window drawn by hand, in Dark Modern and Light Modern. The interactive page is <code>project-docs/modules/mockups-2f-vscode-chip/vscode-chip-mockup.html</code>.',
    figures: [
      { base: 'today', caption: 'Today: editing a module', note: 'For comparison. Switching to a module, the preview follows you and is empty; the panel is titled “Pathogen Preview” whatever it shows, and there’s no chip.' },
      { base: 'opened', caption: '1 · Opened on the main', note: 'The preview button on main.pathogen’s tab. The chip, beside the zoom controls as in the playground, names the program shown, and so does the panel’s title.' },
      { base: 'list', caption: '2 · The program list', note: 'The main first, then entryPoints in order, each with its miniature, name and path; a check marks the program shown. Hovering a row shows Open in the editor.' },
      { base: 'list-toolbar', caption: '2 · Variant: the chip in the toolbar', note: 'The same list, opened from a chip in the preview’s toolbar instead of beside the zoom controls.' },
      { base: 'list-names', caption: '2 · Variant: names only', note: 'The same list without miniatures.' },
      { base: 'module', caption: '3 · Editing a module', note: 'toothDepth changed to 10 in parts/gears.pathogen: the preview stays on main and redraws. With the list open, a dot marks each program that uses the file you’re editing.' },
      { base: 'demo', caption: '4 · A demo’s preview button', note: 'The preview button on demos/train.pathogen’s tab shows that program and makes it the choice.' },
      { base: 'unlisted', caption: '5 · A program not in pathogen.json', note: 'Switching to sketch.pathogen leaves the preview on the program shown; the list adds it at the end, marked “not in pathogen.json”.' },
      { base: 'error', caption: '6 · Another program has an error', note: 'The chip’s red dot says another program has one, and its row says where. The program shown draws as usual.' },
      { base: 'broken', caption: '7 · The main is missing', note: 'pathogen.json lists poster.pathogen first, and it doesn’t exist: the preview shows the CLI’s message for a folder compile, and the chip still offers the other programs.' },
      { base: 'lone', caption: '8 · No pathogen.json: unchanged', note: 'The preview follows the file you’re editing, with no chip, as today. Only the panel’s title is new.' },
    ],
  },
  {
    dir: 'mockups-2g-project',
    stamp: '2026-11-23-12:02:13',
    slug: '2g-project-mockups-v1',
    title: '2g v1: Download source, and a workspace from a project',
    lede: 'Phase 2g, mockups v1 (note 68). The dev playground with the proposals added to the real page. v2 renamed the menu item and changed three states; the rest of v1 was approved as it is.',
    figures: [
      { base: '1a-menu', caption: '1a · The ⋮ menu', note: 'Download source, small text “A .zip of every file” (renamed Download workspace in v2).' },
      { base: '1b-downloaded', caption: '1b · Downloaded', note: 'The menu’s own feedback, “Downloaded Gear-studies.zip”. The card beside it is a note on the mockup, not part of the page.' },
      { base: '1c-menu-phone', caption: '1c · The menu on a phone', note: '', phone: true },
      { base: '2a-new', caption: '2a · The New Workspace page', note: 'A new section, Or import a project, with Choose folder…, Choose .zip… and a drop area.' },
      { base: '2b-dragging', caption: '2b · Dragging over the drop area', note: '' },
      { base: '2c-picked', caption: '2c · gears.zip picked', note: 'The name is filled in, and Starting Template goes. The card lists the programs in the list’s order with the main badged, then the modules.' },
      { base: '2d-left-out', caption: '2d · Files left out', note: 'Listed under “Not added”, with Upload’s reasons. The last line is an entryPoints entry that names a missing file.' },
      { base: '2e-no-pathogen-json', caption: '2e · No pathogen.json', note: 'Changed in v2: the card shows the pathogen.json the workspace will write.' },
      { base: '2f-refused', caption: '2f · More than 20 files', note: 'Nothing is added, and Create Workspace is off.' },
      { base: '2g-new-phone', caption: '2g · On a phone', note: 'Only Choose .zip…: phones can’t pick a folder.', phone: true },
      { base: '2h-picked-phone', caption: '2h · Picked, on a phone', note: '', phone: true },
      { base: '3a-copy-svg', caption: '3a · Copy SVG names the program', note: 'Small text “The program shown: try-sizes”.' },
      { base: '3b-export', caption: '3b · Export names the program', note: 'The modal titled “Export try-sizes”.' },
      { base: '3c-snapshot', caption: '3c · Snapshot names the program', note: '“Of try-sizes, the program shown”. The image is blank in the mockup; the real popover shows the drawing.' },
    ],
  },
  {
    dir: 'mockups-2g-project-v2',
    stamp: '2026-11-23-12:22:02',
    slug: '2g-project-mockups-v2',
    title: '2g v2: Download workspace, and the import’s pathogen.json',
    lede: 'Phase 2g, mockups v2 (note 69; approved 2026-11-23). The states that changed from v1 after your review.',
    figures: [
      { base: '1a-menu', caption: '1a · The ⋮ menu', note: 'The item renamed Download workspace.' },
      { base: '1b-downloaded', caption: '1b · Downloaded', note: '' },
      { base: '1c-menu-phone', caption: '1c · The menu on a phone', note: '', phone: true },
      { base: '2a-new', caption: '2a · The New Workspace page', note: 'The lead names “a .zip made by Download workspace”.' },
      { base: '2e-no-pathogen-json', caption: '2e · No pathogen.json', note: 'The card lists pathogen.json, marked new, and shows the file the workspace will write (from its own writer, projectFileText).' },
      { base: '2g-new-phone', caption: '2g · On a phone', note: '', phone: true },
      { base: '2i-malformed', caption: '2i · A pathogen.json that can’t be read', note: 'New in v2. The import stops with the CLI’s message, and Create Workspace is off.' },
      { base: '3a-copy-svg', caption: '3a · Copy SVG names the program', note: '' },
    ],
  },
  {
    dir: 'mockups-3a-data-files',
    stamp: '2026-11-23-16:41:07',
    slug: '3a-data-files-mockups-v1',
    title: '3a: data files in a workspace',
    lede: 'Phase 3a, mockups v1 (note 73), for your review with the drafted docs (<code>docs/workspace-files.md</code> “Data files”, <code>docs/data-import.md</code> “In the editor”). The dev playground with the data-file parts put into the page: the dev API holds <code>.pathogen</code> files only, so the stored <code>main.pathogen</code> holds the table inline, and the preview draws what the import would. <b>Superseded by v2</b> (note 74, your answers of 2026-11-24): text files on hold, a dialog for New data file…, and a refused save in the error panel.',
    figures: [
      { base: '1a-tree-editor', caption: '1a · The tree and the editor', note: 'data/gears.json and data/profile.txt with their own icons; the gears.json tab keeps its extension; the JSON highlighted. (Question 1.)' },
      { base: '1b-json-error', caption: '1b · A mistake in the JSON', note: 'A comma missing: the editor marks line 3; the error sits under data/gears.json with “imported from main.pathogen line 2”; red dots on gears.json and main.pathogen. The preview keeps its last drawing, as for any error.' },
      { base: '1c-hover', caption: '1c · Hover on an imported name', note: '“gears — imported data”, then “data/gears.json · an array of 2 objects: name, x, y, radius, teeth”. (Question 6.)' },
      { base: '1d-completion', caption: '1d · Completion after gear.', note: 'The keys, each with its value’s type. The signature help above is the real one. (Question 6.)' },
      { base: '1e-tree-phone', caption: '1e · The tree on a phone', note: '', phone: true },
      { base: '2a-plus-menu', caption: '2a · The + menu', note: 'New data file, small text “JSON or text”, after New module. (Question 2.)' },
      { base: '2b-name-field', caption: '2b · The name field', note: 'In data/, holding trips.json, with no .pathogen after it; “Starts as [] · Enter to create, Esc to cancel”. (Question 2.)' },
      { base: '3a-upload-message', caption: '3a · An upload with data files', note: 'Added gears.json and profile.txt to data/ (marked in the tree); not added: trips.json (6.2 MB) and notes.md, each with its reason.' },
      { base: '3b-save-refused', caption: '3b · A save over the limit: today’s surface', note: 'The whole sentence in the save status, which squeezes the breadcrumb. (Question 3, option b.)' },
      { base: '3c-save-refused-toast', caption: '3c · A save over the limit: a toast', note: 'The save status reads “Not saved”, and a toast says why in two lines. (Question 3, option a: recommended.)' },
      { base: '3d-not-saved-status', caption: '3d · The toast closed', note: 'The save status at the breadcrumb’s right end still reads “Not saved”.' },
      { base: '4a-import-project', caption: '4a · A workspace from a project', note: 'Programs, the module, and the data files with a “data” label; under Not added, data/trips.json at 82 MB.' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (note 73)</h2>
    <ol>
      <li><b>Icons</b> (1a): braces for JSON, a page with two lines for text. <i>Recommended: as shown.</i></li>
      <li><b>New data file</b> (2a, 2b): in the + menu, “JSON or text”; you type the extension; a new JSON file starts as <code>[]</code>, a text file empty. <i>Recommended: as shown</i>, or start JSON as <code>{}</code>.</li>
      <li><b>A save over a limit:</b> (a) “Not saved” in the save status and a two-line toast (3c, 3d), <i>recommended</i>; or (b) the whole sentence in the save status (3b).</li>
      <li><b>Copy Debug Info:</b> a data file comes with its size and first 20 lines, unless the error is in it, and lines over 200 characters are cut. <i>Recommended: yes.</i></li>
      <li><b>Public pages, snapshots and downloads</b> carry data files like every other file. <i>Recommended: yes.</i></li>
      <li><b>Hover and completion</b> (1c, 1d) as shown. <i>Recommended: yes.</i></li>
      <li><b>A project over 50 MB in all</b> adds nothing when it comes in as a new workspace, as one over 20 files does. <i>Recommended: yes.</i></li>
    </ol>
  </section>`,
  },
  {
    dir: 'mockups-3a-data-files-v2',
    stamp: '2026-11-24-11:54:26',
    slug: '3a-data-files-mockups-v2',
    title: '3a v2: data files in a workspace',
    lede: 'Phase 3a, mockups v2 (note 74): your answers to v1. JSON only, since text files (<code>.txt</code>) are on hold; braces for every data file; <b>New data file…</b> opens a dialog for the name and the type, and a new file starts as <code>{}</code>; a save over a limit says why in the error panel. The dialog’s frame is the playground’s own (the Delete… question’s), with the form put into it. <b>The dialog (2b, 2c) is superseded by v3,</b> a lighter one: the name with the extension as a dropdown after it.',
    figures: [
      { base: '1a-tree-editor', caption: '1a · The tree and the editor', note: 'data/gears.json and data/sizes.json, both with the braces; the gears.json tab keeps its extension; the JSON highlighted.' },
      { base: '1b-json-error', caption: '1b · A mistake in the JSON', note: 'Unchanged from v1 but for the tree.' },
      { base: '1c-hover', caption: '1c · Hover on an imported name', note: 'As agreed.' },
      { base: '1d-completion', caption: '1d · Completion after gear.', note: 'As agreed.' },
      { base: '1e-tree-phone', caption: '1e · The tree on a phone', note: '', phone: true },
      { base: '2a-plus-menu', caption: '2a · The + menu', note: '<b>Changed:</b> New data file…, with no small text (as New module has none). The ellipsis says it opens a dialog, as Upload files… does.' },
      { base: '2b-new-data-dialog', caption: '2b · The New data file dialog', note: '<b>New:</b> the name, then the type: JSON, GeoJSON, TopoJSON or FOLD, each with what it’s for. The type adds its extension, and the line under the field shows the file it will make and that it starts as <code>{}</code>. Typing an extension yourself (<code>trips.geojson</code>) chooses that type. Enter or Create makes the file and opens it; Esc cancels.' },
      { base: '2c-name-taken', caption: '2c · A name that’s taken', note: '<b>New:</b> the tree’s own words for a taken name, “data/ already has gears.json.”, and Create is off. The same goes for a name that breaks the name rules, an extension that isn’t one of the four (<code>trips.txt</code>), and a workspace that already holds 20 files.' },
      { base: '3a-upload-message', caption: '3a · An upload with data files', note: '<b>Changed:</b> profile.txt is left out now, with the reason: what a workspace holds.' },
      { base: '3b-save-refused', caption: '3b · A save over the limit', note: '<b>Changed:</b> the error panel at the bottom of the editor says why, under the file’s name (which opens the file): “Not saved: 5.4 MB, more than the 5 MB a data file can be in a workspace. Your edits stay in the editor.” The save status reads “Not saved”. Both stay, with any other errors, until the file saves.' },
      { base: '4a-import-project', caption: '4a · A workspace from a project', note: '<b>Changed:</b> two JSON files come in; under Not added, data/trips.json (82 MB) and data/profile.txt (not a kind a workspace holds).' },
    ],
    after: `
  <section class="questions">
    <h2>Still open (note 74)</h2>
    <ol>
      <li><b>Which formats, and when.</b> You listed JSON, CSV, TSV, YAML and SVG. <i>Recommended:</i> 3a JSON (with GeoJSON, TopoJSON and FOLD, which are JSON); 3b CSV and TSV, as planned; then YAML as a short step of its own, since it reads into the same values as JSON (it needs a YAML reader in all three tools); SVG stays phase 4, which needs its own design round (note 37: real SVG files lean on transforms and groups).</li>
      <li><b>A <code>.pathogen</code> file over 1 MB</b> is refused today with the whole sentence in the save status, the surface you turned down. <i>Recommended:</i> every refused save says why in the error panel, as in 3b.</li>
      <li><b>The dialog</b> (2b, 2c): the type list and its descriptions, and Create off for a taken name. <i>Recommended: as shown.</i></li>
    </ol>
  </section>`,
  },
  {
    dir: 'mockups-3a-data-files-v3',
    stamp: '2026-11-24-12:09:07',
    slug: '3a-data-files-mockups-v3',
    title: '3a v3: a lighter New data file dialog',
    lede: 'Phase 3a, mockups v3 (note 75). Your answer to v2’s dialog: “a little lighter weight … the text field on the left and the extension selection as a select/dropdown (almost suffix like) on the right. When the user clicks on the extension drop down, we can use progressive disclosure to provide hints about the contents of the files.” Only the dialog’s states; the rest of v2 stands.',
    figures: [
      { base: '2b-new-data-dialog', caption: '2b · The dialog', note: 'One field: the name, and the extension after it as a dropdown (<code>.json</code> first). The line under it says what it adds: <code>data/trips.json</code>. Typing <code>trips.geojson</code> chooses <code>.geojson</code>. Enter or Create makes the file, starting as <code>{}</code>; Esc cancels.' },
      { base: '2c-extension-list', caption: '2c · The extension’s list', note: 'Opened from the extension: each one with what it holds, in the + menu’s look (its small text under each item). Arrow keys move, Enter chooses, Esc closes the list and leaves the dialog open.' },
      { base: '2d-name-taken', caption: '2d · A name that’s taken', note: 'The tree’s own words, and Create is off. The same for a name that breaks the name rules, an extension that isn’t one of the four (<code>trips.txt</code>), and a workspace that already holds 20 files.' },
    ],
  },
  {
    dir: 'mockups-3b-csv-files',
    stamp: '2026-11-28-09:39:12',
    slug: '3b-csv-files-mockups-v1',
    title: '3b: CSV and TSV files in a workspace',
    lede: 'Phase 3b, mockups v1 (note 88), for your review with the drafted docs (<code>docs/data-import.md</code> “CSV and TSV”, <code>docs/workspace-files.md</code> “Data files”). The dev playground with the CSV parts put into the page. The tree, tabs, editor, error marks, error panel and New data file dialog are the real ones; the dev API can’t hold a <code>.csv</code> yet, so the CSV files, their icon and highlighting, and the hover, completion and underline text are added after the page loads. The stored <code>main.pathogen</code> holds the table inline, so the preview draws what the import would.',
    figures: [
      { base: '1a-csv-cells', caption: '1a · A CSV file: each cell as Pathogen reads it', note: 'The sheet icon for <code>.csv</code> in the tree and the tab (question 1). Highlighting, proposal A (question 2): the header bold, in the JSON key colour (the text colour, in the light theme); numbers, <code>true</code>/<code>false</code> and quoted text in their JSON colours; anything read as text plain. So <code>0150</code>, which keeps the postcode column as text, stands out from the numbers.' },
      { base: '1b-csv-columns', caption: '1b · Proposal B: each column its own colour', note: 'The header bold, and each column in one colour, cycling through six. Easier to follow a column across a wide file; says nothing about types.' },
      { base: '1c-hover', caption: '1c · Hover on the imported name', note: '“4 rows: name (string), x (number), …, capital (boolean), postcode (string)”, then why postcode is text: “kept as text because line 2 holds 0150, which starts with a zero”.' },
      { base: '1d-completion', caption: '1d · Completion after city.', note: 'The columns, each with its type: <code>boolean</code> is the word hover and completion use from 3b on, JSON included (answer 6).' },
      { base: '1e-wrong-delimiter', caption: '1e · A semicolon file read with commas', note: '<code>parts.csv</code> has no commas, so it reads as one column named <code>part;count;size</code>. The underline on <code>count</code> says what to add. In the playground the underline’s message shows as the browser’s own tooltip; it’s drawn here as the editor’s hover so the screenshot holds it.' },
      { base: '2a-extension-list', caption: '2a · New data file…: the list', note: 'The real dialog, with <code>.csv</code> (“CSV: a table from a spreadsheet”) and <code>.tsv</code> (“TSV: a table with tabs between cells”) after the JSON formats (question 3).' },
      { base: '2b-csv-chosen', caption: '2b · .csv chosen', note: '“Adds data/stations.csv”. Typing <code>stations.csv</code> chooses <code>.csv</code> too.' },
      { base: '2c-new-csv-empty', caption: '2c · The new file', note: 'It starts empty (question 4): an empty file is an empty array, so nothing is underlined until you type.' },
      { base: '4a-csv-error', caption: '4a · A row with a cell too many', note: '<code>77,000</code> typed in line 4 makes seven cells. The editor marks the line; the error sits under <code>data/cities.csv</code> with “imported from main.pathogen line 2”; red dots on the file and its program.' },
      { base: '4b-wrong-delimiter-error', caption: '4b · A semicolon file with commas in its numbers', note: 'Read with commas, <code>bolt;0,25;1,5</code> is three cells under a one-column header, so the row error carries the hint, with <code>decimal: ","</code> because the numbers hold commas (review finding: the hint must ride on this error, not only on the underline).' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (note 88)</h2>
    <ol>
      <li><b>The icon</b> (1a): a sheet with a header row and three columns, for <code>.csv</code> and <code>.tsv</code>. <i>Recommended: as shown.</i></li>
      <li><b>CSV highlighting:</b> (A) each cell coloured as Pathogen reads it (1a), <i>recommended</i>, since a cell that keeps a column as text stands out; or (B) each column its own colour (1b).</li>
      <li><b>The dialog’s list</b> (2a): <code>.csv</code> and <code>.tsv</code> at the end, with the text shown. <i>Recommended: as shown.</i></li>
      <li><b>A new <code>.csv</code> or <code>.tsv</code></b> starts empty (2c). <i>Recommended.</i> Or with a header line, such as <code>name,x,y</code>.</li>
    </ol>
  </section>`,
  },
  {
    dir: 'mockups-3b-declared-columns',
    stamp: '2026-11-29-12:14:00',
    slug: '3b-declared-columns-mockups-v2',
    title: '3b: declared columns, the log lines, and a format in a module',
    lede: 'Phase 3b, mockups v2 (notes 89 and 90), for your review with the revised <code>docs/data-import.md</code> (“Declaring the columns”, “How cells are read”, “A format in a module”, “In the editor”, “Errors”). Built as v1 was: the dev playground, with the tree, tabs, editor, error marks, error panel and console real, and the CSV files, the format module, the hover and completion text and the log lines put into the page. The CSV highlighting is v1’s proposal A.',
    figures: [
      { base: '5a-declared-hover', caption: '5a · Declared columns: hover on the name', note: 'Each column’s type as declared (<code>population (Integer)</code>), then the column the file has but <code>columns</code> doesn’t list: <code>postcode</code>, left out of the rows.' },
      { base: '5b-columns-completion', caption: '5b · Completion after columns:', note: 'One item: the whole list, as read from the file, ready to edit. Choosing it writes all six columns with the types the cells gave.' },
      { base: '5c-type-completion', caption: '5c · Completion after type:', note: 'The four types, each with what it reads: <code>String</code> text as written, <code>Number</code> a number, <code>Integer</code> a whole number, <code>Boolean</code> true or false.' },
      { base: '5d-missing-column', caption: '5d · A new copy that renames a column', note: 'The header writes <code>Population</code>, and the key is <code>population</code>: the letter case must match, so the import stops at line 1, with the near match and both fixes. The mark sits on the near match.' },
      { base: '5e-bad-cell', caption: '5e · A cell that doesn’t fit its type', note: '<code>N/A</code> in the <code>Integer</code> column: the import stops at that cell, not later where the program uses it.' },
      { base: '5f-log-types-read', caption: '5f · No columns: the console logs the types it read', note: 'A log line, not a warning (so <code>--strict</code> doesn’t fail on it), written as the declaration to paste after the path. The CLI prints the same with <code>--print-logs</code>: <code>[line 2] data/cities.csv: …</code>' },
      { base: '5g-log-left-out', caption: '5g · Declared columns: the console names what was left out', note: '<code>postcode</code> isn’t in <code>columns</code>, so the rows leave it out, and the log says so.' },
      { base: '5h-format-mistake', caption: '5h · A format kept in a module, with a misspelled hint', note: 'The mistake is marked at its line in <code>formats.pathogen</code>, and listed under it in the panel with the import that brought the module in. Compiled alone, the module has no error: a format is checked where an import uses it. This file has no <code>// formats.pathogen</code> label line, so the hint is on line 4 here and on line 5 in the docs’ example.' },
      { base: '6a-read-hover', caption: '6a · Types read from the cells: hover', note: 'v1’s 1c, with the types named as you’d declare them (<code>Number</code>, <code>String</code>, <code>Boolean</code>): question 1.' },
      { base: '6b-read-completion', caption: '6b · Completion after city.', note: 'v1’s 1d, with the same type names. JSON keys get them too (answer 1).' },
    ],
    after: `
  <section class="questions">
    <h2>Answered 2026-11-29 (note 90)</h2>
    <ol>
      <li><b>How hover and completion name a type</b> (6a, 6b): <code>Number</code>, <code>String</code>, <code>Boolean</code>, in JSON files and CSV files alike.</li>
      <li><b>The revised docs:</b> approved, with the rules note 90 lists and note 88’s UI recommendations.</li>
    </ol>
  </section>`,
  },
  {
    dir: 'verify/3b-step7',
    stamp: '2026-11-30-10:20:00',
    slug: '3b-step7-built-vs-mockups',
    title: '3b step 7: the CSV UI as built, beside its mockups',
    lede: 'Phase 3b step 7 (note 98). Screenshots from <code>verify-3b-step7.ts</code> on the real dev playground, with nothing put into the page: the CSV files are stored in the dev API, the icon and highlighting are the playground’s own. Each is shown beside the mockup it was checked against (v1, <code>mockups-3b-csv-files/</code>; v2, <code>mockups-3b-declared-columns/</code>). The workspace differs a little from the mockups’: it also holds <code>parts/prices.pathogen</code>, a module that reads <code>prices.csv</code> with semicolons, and <code>stations.tsv</code>.',
    figures: [
      { base: '1a-csv-cells', caption: '1a · A CSV file: the sheet, and each cell as Pathogen reads it', note: 'The sheet on the CSV and TSV rows and the tab; the header bold; <code>0150</code> plain among the numbers, <code>5003</code> a number, <code>true</code>/<code>false</code> in their colour, the quoted city in the string colour.', mockup: { dir: 'mockups-3b-csv-files', base: '1a-csv-cells' } },
      { base: '2a-extension-list', caption: '2a · New data file…: the list', note: 'Six extensions, <code>.csv</code> and <code>.tsv</code> last, each with what it holds.', mockup: { dir: 'mockups-3b-csv-files', base: '2a-extension-list' } },
      { base: '2b-csv-chosen', caption: '2b · .csv chosen', note: '“Adds data/stations-light.csv” (the run names the file by theme).', mockup: { dir: 'mockups-3b-csv-files', base: '2b-csv-chosen' } },
      { base: '2c-new-csv-empty', caption: '2c · The new file', note: 'Empty, open in its tab, with the sheet.', mockup: { dir: 'mockups-3b-csv-files', base: '2c-new-csv-empty' } },
      { base: '4a-csv-error', caption: '4a · A row with a cell too many', note: '<code>77,000</code> in line 4: the line marked, the error under <code>data/cities.csv</code> with “imported from main.pathogen line 2”, red dots on the file and its program. The two halves of <code>77,000</code> are each coloured as a number: each cell on its own.', mockup: { dir: 'mockups-3b-csv-files', base: '4a-csv-error' } },
      { base: '5f-log-types-read', caption: '5f · No columns: the console logs the types it read', note: 'Nothing new here: the loader’s log line reached the console from step 2. Checked word for word.', mockup: { dir: 'mockups-3b-declared-columns', base: '5f-log-types-read' } },
      { base: '5g-log-left-out', caption: '5g · Declared columns: the console names what was left out', note: 'Also from step 2, checked word for word.', mockup: { dir: 'mockups-3b-declared-columns', base: '5g-log-left-out' } },
      { base: '8-viewer', caption: '8 · The read-only viewer (its storybook story)', note: 'The public page’s, the review’s and the snapshots page’s viewer: the sheet in its list, and the CSV highlighted as a table with its extension’s defaults, in the viewer’s own GitHub colours. No mockup drew it.' },
    ],
  },
  {
    dir: 'verify/3b-step8',
    stamp: '2026-11-30-11:05:00',
    slug: '3b-step8-csv-round-trip',
    title: '3b step 8: a workspace with CSV files, through every carrier',
    lede: 'Phase 3b step 8 (note 99). Screenshots from <code>verify-3b-step8.ts</code> on the real dev stack. The workspace holds <code>data/cities.csv</code> (1.5 MB), <code>data/stations.tsv</code> (1 MB, loaded by its hash), <code>data/prices.csv</code> (read with a format kept in a module) and an empty <code>data/empty.csv</code>. Each carrier’s copy matched the original file by file; these are the places a person sees the files.',
    figures: [
      { base: 'import-card', caption: 'A .zip imported: the card on the New Workspace page', note: 'Each data file with its icon: the sheet for the CSV and TSV files, the empty one included.', lightOnly: true },
      { base: 'snapshot-page', caption: 'A snapshot’s page', note: '<code>stations.tsv</code>, loaded by its hash, whole, with the sheet, split at its tabs: the header bold, the numbers coloured.' },
      { base: 'review-card', caption: 'The review screen, as the admin', note: 'The submission’s card draws from <code>cities.csv</code> (the small circle) and <code>stations.tsv</code>, loaded by its hash (the large one); Approve is on.', lightOnly: true },
      { base: 'view-source', caption: 'The public page’s View source, signed out', note: 'From the small highlight bundle, without the playground’s library: the sheet on every CSV and TSV file, the header bold, <code>0150</code> plain among the numbers.' },
    ],
  },
  {
    dir: 'mockups-fonts-v1',
    stamp: '2026-11-30-14:08:54',
    slug: 'font-files-mockups-v1',
    title: 'Font files in a workspace: mockups v1',
    lede: 'Notes 102 and 103, for your review with the drafted docs (<code>docs/workspace-files.md</code> “Font files”, <code>docs/publishing.md</code>, <code>docs/exporting.md</code>). The dev playground with the font parts put into the page. The tree, tabs, editor, error marks, error panel, the tree’s Rename field, the toast and <code>&lt;source-files&gt;</code> are the real ones; the dev API can’t hold a font yet, so the font files, their icon, the font view, the completion list and every message are added after the page loads. The sample is set in <code>fonts/Raleway/Raleway-Bold.ttf</code> from the repository, with its real details. The preview draws the stored program, which loads Raleway 700 from Google Fonts, the same face.',
    figures: [
      { base: '1a-font-view', caption: '1a · Opening a font file: the font view', note: 'Read-only, in the editor’s place (note 102, answer 3). A sample set in the font; the <code>@font</code> line and the style to copy; the file-name rule, and what writing the font’s own name does instead (question 3); the font’s own details, read from the file: Raleway, Bold, weight 700, 936 characters, version 4.026, its license’s link. The “Aa” icon in the tree and the tab (question 1).' },
      { base: '1b-completion', caption: '1b · Completion inside @font "./fonts/"', note: 'The workspace’s font files, each with its size (note 102, answer 5). Only font files are offered inside <code>@font</code>.' },
      { base: '1c-missing-font', caption: '1c · A font the workspace doesn’t hold', note: 'The CLI’s error (note 102, answer 2), with the workspace path in place of the computer’s, then where to add the file. The line marked, the dot on the program.' },
      { base: '2a-upload-message', caption: '2a · An upload: one font added, four left out', note: 'The real toast. Each refusal in the CLI’s words with the file’s name in front: damaged, a collection, not a font, and over 20 MB.' },
      { base: '2b-rename-font', caption: '2b · Renaming a font file', note: 'The real Rename field (its <code>.ttf</code> and icon set by hand: the tree doesn’t know fonts yet). The hint is question 2’s recommended answer: the <code>@font</code> lines and the <code>font-family</code> names that say the old name both change.' },
      { base: '3a-view-source-font', caption: '3a · View source on a public page: a font kept back', note: 'The real viewer on the storybook page. The font is listed with its icon; where its contents would be, its name, size and why it isn’t shown (note 102, answer 4).' },
      { base: '3b-copy-without-fonts', caption: '3b · Open as new workspace: the copy, without its font', note: 'A message names the font left out (question 5); the program stops at its <code>@font</code> line with 1c’s error. The preview here is the stored program’s drawing; in the real copy, the program stops at line 2 and draws nothing.' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (note 103)</h2>
    <ol>
      <li><b>The font view</b> (1a) and the “Aa” icon, as shown. <i>Recommended.</i></li>
      <li><b>Renaming a font file</b> (2b): (a) it rewrites the <code>font-family</code> names that say the old name too, where a style writes it out, and a project import’s name fixing does the same, <i>recommended</i>; or (b) it rewrites the <code>@font</code> paths only, and the hint warns that the name changes.</li>
      <li><b>Writing the font’s own name</b>, <code>font-family: Raleway</code> after loading <code>Raleway-Bold.ttf</code>: (a) the docs and the font view say so; (b) also a <code>font-name</code> warning, in all three tools, which <code>--strict=font-name</code> makes an error, <i>recommended</i>; or (c) a font file answers to its own name too, which changes the CLI’s rule.</li>
      <li><b>The public page’s drawing</b> when it has text from a text layer: (a) the SVG, as today, its text in another font; (b) the image captured at approval, for text in a font file; or (c) the image for any such text, Google families included, <i>recommended</i>.</li>
      <li><b>The copy’s message</b> (3b) and the new wordings, as shown. <i>Recommended.</i></li>
    </ol>
  </section>`,
  },
  {
    dir: 'verify/fonts/step3e',
    stamp: '2026-12-01-07:15:00',
    slug: 'font-files-3e-built-vs-mockups',
    title: 'Font files 3e: View source and the copy, as built, beside their mockups',
    lede: 'Font files, build step 3e (note 108). Screenshots from <code>shoot-3e.ts</code> on the dev stack, with nothing drawn by hand: the real <code>&lt;source-files&gt;</code> on the storybook page, given what the served mappings make of a source answer, and the real toast, made by the served <code>fontsLeftOutToast</code>. Each beside the mockup it was checked against (v1, <code>mockups-fonts-v1/</code>). The size reads 139 KB where the mockup said 135 KB: the mockup’s script divided by 1,024; the build uses the app’s own size format, as Copy Debug Info and the upload messages do.',
    figures: [
      { base: '3a-view-source-font', caption: '3a · View source on a public page: a font kept back', note: 'The font’s row with its “Aa”; where its contents would be, its name and size over note 103’s approved words. The copy icon is off (“Nothing to copy: a font file has no text”). A program opens first; the font shows when chosen.', mockup: { dir: 'mockups-fonts-v1', base: '3a-view-source-font' } },
      { base: 'owner-font', caption: 'Your snapshots page and the review screen: a font that isn’t kept back', note: 'No mockup drew it. The same place, with a new line for your approval: “A font file: it has no text to show here.” The owner and the reviewer can read the font by its hash, so View source’s note about the owner doesn’t apply.' },
      { base: '3b-copy-without-fonts', caption: '3b · Open as new workspace: the copy, without its font', note: 'The real toast, as mocked. Its plural for your approval: “Font files stay with their owner, so these weren’t copied:”. Until step 4 the copy shows today’s notice (the playground can’t load font files yet) and draws in a fallback face; with step 4 it stops at its <code>@font</code> line, as the mockup shows.', mockup: { dir: 'mockups-fonts-v1', base: '3b-copy-without-fonts' } },
    ],
  },
  {
    dir: 'verify/fonts/step3f',
    stamp: '2026-12-01-07:45:00',
    slug: 'font-files-3f-round-trip',
    title: 'Font files 3f: a workspace with font files, through every carrier',
    lede: 'Font files, build step 3f (note 108). Screenshots from <code>verify-3f.ts</code> on the dev stack, signed in. The workspace holds <code>fonts/Raleway-Bold.ttf</code> and <code>fonts/Raleway-Regular.woff</code> (WOFF2 data), stored by themselves and saved by their hashes. Every copy matched the original file by file, by sha256: Copy Workspace, a snapshot and the workspace started from it, the downloaded <code>.zip</code> (the CLI compiles it, loading both fonts). Until step 4 the playground still draws text from a font file in a fallback face, with today’s notice.',
    figures: [
      { base: 'snapshot-page', caption: 'A snapshot’s page', note: 'Both fonts listed with the “Aa”; the font shown by name and size, with the short note (for your approval), its copy icon off.' },
      { base: 'review-card', caption: 'The review screen, as the admin', note: 'The card draws, and Approve is on: a font isn’t a file nobody has seen.', lightOnly: true },
      { base: 'view-source', caption: 'The public page’s View source, signed out', note: 'source.json lists each font by its size only, its hash nowhere; asking for its hash gets the same 404 as any hash the approval doesn’t name. The font shows with the note that it stays with its owner (note 103).' },
      { base: 'open-as-new', caption: 'Open as new workspace', note: 'The copy holds the texts, not the fonts, and its message names both (the plural is new, for your approval). The program still draws until step 4, which stops it at its <code>@font</code> line.', lightOnly: true },
    ],
  },
  {
    dir: 'verify/fonts/step4f',
    stamp: '2026-12-01-09:30:00',
    slug: 'font-files-4f-every-output',
    title: 'Font files 4f: a workspace font in every output',
    lede: 'Font files, build step 4f (note 109). Screenshots and exports from <code>verify-4f.ts</code> on the dev stack, signed in. The workspace holds Baumans, a display face, stored as <code>fonts/Roboto.ttf</code>, so its family is Roboto: a fallback to Google’s Roboto or to Inter would draw other shapes and ask Google Fonts for them. No page asked, and the editor’s path and log equal the CLI’s for the same files. “Gear” is drawn from the glyphs (<code>PathBlock.fromGlyph</code>); “Works” is a text layer.',
    figures: [
      { base: 'preview', caption: 'The editor', note: 'The preview draws both words in the file’s face, with no error and no notice.', lightOnly: true },
      { base: 'png-export', caption: 'PNG export', note: 'The copy carries the file’s face, so the text layer keeps it.', lightOnly: true },
      { base: 'thumbnail', caption: 'The thumbnail', note: 'As the thumbnail service builds and draws it.', lightOnly: true },
      { base: 'snapshot-page-png-export', caption: 'A snapshot’s Export, on the snapshots page', note: 'The face comes from the snapshot’s own font file, read by its hash; Google Fonts isn’t asked for its name.', lightOnly: true },
      { base: 'review-card', caption: 'The review screen, as the admin', note: 'The card draws the glyphs from the file (its path equals the CLI’s), and Approve is on.', lightOnly: true },
      { base: 'missing-font', caption: 'A font file that isn’t there', note: 'The CLI’s message, with the owner’s hint (where to add the file); the compile stops at the <code>@font</code> line.', lightOnly: true },
    ],
  },
  {
    dir: 'verify/fonts/step5g',
    stamp: '2026-12-01-12:30:00',
    slug: 'font-files-5g-built-vs-mockups',
    title: 'Font files step 5: the editor’s font screens, as built, beside their mockups',
    lede: 'Font files, build step 5 (note 110), with the door open. Screenshots from <code>verify-5g.ts</code> on the dev stack, signed in, 35 checks passing (1a from <code>verify-5c.ts</code>, 4a and 4b from <code>verify-5e.ts</code>). Each beside the mockup it was checked against: v1 in <code>mockups-fonts-v1/</code>, v2 in <code>mockups-fonts-v2/</code>. Nothing is drawn by hand: the workspace, its fonts, the uploads and the dialogs are real.',
    figures: [
      { base: '1a-font-view', caption: '1a · A font file opened', note: 'As mocked. <b>Different, for your approval:</b> the tabs’ copy icon is gone while a font is open (a font has no text to copy).', mockup: { dir: 'mockups-fonts-v1', base: '1a-font-view' } },
      { base: '1b-completion', caption: '1b · Typing a path inside <code>@font "…"</code>', note: 'Each font file with its size. <b>Different, for your approval:</b> the label is the path from the file (<code>./fonts/Raleway-Bold.ttf</code>), as an <code>import</code>’s completion shows it and as VS Code does, not the file’s name alone. The compile runs on the path typed so far, so its error shows under the editor until the path is chosen.', mockup: { dir: 'mockups-fonts-v1', base: '1b-completion' } },
      { base: '2a-upload-message', caption: '2a · Upload files… into fonts/: one font added, four left out', note: 'The mockup’s words for each. <b>Different:</b> the list is in name order (the mockup had another); one file uploaded opens in its tab, as one uploaded file always does, so its view shows. Read in the font worker: the 19.5 MiB WOFF2 uploads in 0.45 s with no long task on the page.', mockup: { dir: 'mockups-fonts-v1', base: '2a-upload-message' } },
      { base: '2b-rename-font', caption: '2b · Rename… on a font file', note: 'The approved hint. Enter renames it and rewrites the <code>@font</code> lines and <code>font-family</code> names in both files.', mockup: { dir: 'mockups-fonts-v1', base: '2b-rename-font' } },
      { base: '4a-font-picker', caption: '4a · The Aa beside @font', note: 'As mocked: the line’s file chosen, each file’s path and own weight, no generic families.', mockup: { dir: 'mockups-fonts-v2', base: '4a-font-picker' } },
      { base: '4b-textlayer-picker', caption: '4b · The Aa beside a text layer', note: 'As mocked. <b>Different, for your approval:</b> a long path is cut short so its note (“adds its @font line”) shows whole.', mockup: { dir: 'mockups-fonts-v2', base: '4b-textlayer-picker' } },
      { base: '3b-rename-toast', caption: 'The rename’s toast (note 108’s words)', note: '“Renamed fonts/Raleway-Bold.ttf to Raleway-Heavy.ttf, and updated the @font lines and font-family names in main.pathogen and parts/badge.pathogen.” No mockup: for your approval.' },
      { base: '3b-undo-refused', caption: 'Undo, after the <code>@font</code> line was retyped', note: '“main.pathogen no longer loads "./fonts/Raleway-Heavy.ttf" where it did, so its @font lines were left as they are.” For your approval.' },
      { base: '3b-move-hint', caption: 'Move to…, over parts/', note: '“Moving it to parts/ updates the @font lines in parts/badge.pathogen.” (main.pathogen no longer loads it here: its line was retyped above). For your approval.' },
      { base: '3b-drag-label', caption: 'A font dragged over parts/', note: '“Move to parts/ · updates the @font lines in 1 file”. For your approval.' },
      { base: 'import-card', caption: 'A .zip with a font, on the New Workspace page', note: 'No mockup: the font after the data file, with the “Aa” and <code>font</code>, as the data files show theirs. Create Workspace stores it, and the new workspace names it by its hash. For your approval.', lightOnly: true },
      { base: 'trap4-export-dialog', caption: 'Trap 4: a font file named Inconsolata.ttf, the export dialog open', note: 'The file holds Baumans, and the dialog sets the drawing in it. The editor behind the dialog (covered here) keeps its own Inconsolata, measured: the width of MMMMMMMM over iiiiiiii stays 1.0, where before the fix (5b72779b) it went to 3.0. An export names the font Inconsolata, as the program does.', lightOnly: true },
    ],
  },
  {
    dir: 'mockups-fonts-v2',
    stamp: '2026-11-30-15:30:00',
    slug: 'font-files-mockups-v2-pickers',
    title: 'Font files in a workspace: mockups v2, the font pickers',
    lede: 'Note 104, from your question on note 103: “were going to update the font-picker (opened with ‘Aa’) to be augmented with the list of fonts that are already included in the project?” The dev playground: the editor, its two <b>Aa</b> buttons and their popups are the real ones, opened by clicking them, with their own family lists. The font files, their icon and the “In this workspace” section are put in after the page loads. The names are in the page’s own font: setting each in its face would read every font file, up to 20 MB, just to open the list (the content review). The list is wider than today’s, and grows leftward from the search field, so a path fits.',
    figures: [
      { base: '4a-font-picker', caption: '4a · The Aa beside @font', note: 'The workspace’s font files first, by file name, each with its path from this file and the weight the file gives itself. Choosing one writes both into the <code>@font</code> line. Then the families by name, without the generic families (<code>serif</code>, <code>monospace</code>…), which are errors after <code>@font</code>: today’s picker offers them, a fix found by the review.' },
      { base: '4b-textlayer-picker', caption: '4b · The Aa beside a text layer', note: 'The same files, by the name styles use (<code>Raleway-Bold</code>). Choosing one writes <code>font-family</code> and <code>font-weight</code> to match the file. <code>Inconsolata-Regular</code> has no <code>@font</code> line in this program yet, so its line says choosing it adds one (question 1). The grey area and the small box above the field are today’s popup, unchanged.' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (note 104)</h2>
    <ol>
      <li><b>Choosing a font file in a text layer’s picker when the file has no <code>@font</code> line for it</b>: (a) the picker adds the line, after any imports, <i>recommended</i>, since without it nothing loads the file and the text quietly shows in another font; or (b) it writes the name only.</li>
      <li><b>The section’s headings</b>, “In this workspace” and “By family name” (the list starts with generic families, so not “Google Fonts”). <i>Recommended: as shown.</i></li>
    </ol>
  </section>`,
  },
  {
    dir: 'mockups-svg-v1',
    stamp: '2026-12-03-12:00:00',
    slug: 'svg-import-mockups-v1',
    title: 'SVG import: mockups v1',
    lede: 'Notes 116 and 117, for your review with the drafted docs page (<code>svg-import-drafts/svg-import.md</code>). The dev playground with the SVG parts put into the page. The tree, tabs, editor, error mark, error panel and toast are the real ones; the dev API can’t hold an <code>.svg</code> file yet, so the file, its icon, the SVG view, the completion list, the hover and every message are added after the page loads. The preview draws the stored program, which draws the same plate by hand.',
    figures: [
      { base: '1a-svg-view', caption: '1a · Opening an SVG file: the SVG view', note: 'Read-only, in the editor’s place (note 116, answer 4). The file as a picture, drawn as an image, so nothing in it can run; its size and what it holds; the import line to copy; each id and class as a selector to copy; then the file’s text, which can’t be edited. The picture sits on a light checked ground in both themes, since most files are drawn for white paper. The curve icon in the tree and the tab is new.' },
      { base: '2a-selector-completion', caption: '2a · Completion inside querySelector("#…")', note: 'The file’s ids, each with what it is. After a <code>.</code>, its classes.' },
      { base: '2b-hover', caption: '2b · Hover on the imported name', note: 'What the file holds, in one line, as a CSV’s hover says its rows and columns.' },
      { base: '2c-no-match', caption: '2c · A selector that matches nothing', note: 'The compile stops where the missing element is used, and names the nearest id. The editor underlines the selector before that, as you type. (The real underline would run under the whole selector; the mock’s is short.)' },
      { base: '3a-upload-message', caption: '3a · An upload: one SVG file added, two left out', note: 'The real toast. A file named <code>.svg</code> that isn’t one, and a file over 5 MB.' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (note 117)</h2>
    <ol>
      <li><b>The SVG view</b> (1a) and the curve icon, as shown. <i>Recommended.</i></li>
      <li><b>A fill or stroke that’s a gradient or a pattern,</b> in <code>el.style</code>: (a) it reads as <code>none</code>, <i>recommended</i>; or (b) an error when the style is read.</li>
      <li><b>Other tools’ own attributes,</b> such as Inkscape’s layer names: (a) readable and selectable, <code>g[inkscape:label="Cuts"]</code>, <i>recommended</i>, since that’s where Inkscape keeps a layer’s name; or (b) dropped with the rest of what isn’t SVG.</li>
      <li><b>The new wordings</b> in 2b, 2c and 3a, and the docs draft’s Errors table. <i>Recommended: as shown.</i></li>
      <li><b>A stroke’s width inside a scaled group:</b> (a) <code>el.style</code> gives the width as drawn, <i>recommended</i>; or (b) as written.</li>
    </ol>
    <h2>Answered 2026-12-03</h2>
    <ol>
      <li>“Agreed”: the SVG view and the icon as shown.</li>
      <li>Two members, “Agreed on el.styles plus el.computedStyles”: <code>el.styles</code> is the style as drawn, where a gradient reads as <code>none</code>; <code>el.computedStyles</code> is each property as the file works it out, as text. Turning a file’s gradient into a Pathogen gradient is on the backlog.</li>
      <li>(a): other tools’ attributes are readable and selectable.</li>
      <li>“Agreed”: the wordings.</li>
      <li>(a): <code>el.styles</code> gives the width as drawn, and <code>el.computedStyles</code> gives it as written.</li>
    </ol>
  </section>`,
  },
  {
    dir: 'verify/svg-import/step6-screens',
    stamp: '2026-12-04-18:00:00',
    slug: 'svg-import-step-6-built',
    title: 'SVG import, step 6: the playground as built',
    lede: 'Note 126. The dev playground against the dev API, in headless Chrome: a workspace holding <code>art/plate.svg</code>, opened, imported and uploaded to. Every screen is the real page (<code>verify/svg-import/verify-step6.ts</code>, 28 checks), each beside the mockup it was built from. The last two have no mockup: a file over 1 MB, for your approval.',
    figures: [
      { base: '1a-svg-view', caption: '1a · Opening an SVG file: the SVG view', note: 'The picture is an image of the file’s own bytes. Its size, viewBox, shapes, ids and classes come from a worker: the page never reads the file.', mockup: { dir: 'mockups-svg-v1', base: '1a-svg-view' } },
      { base: '2a-selector-completion', caption: '2a · Completion inside querySelector("#…")', note: 'The file’s ids in the file’s order, each with what it is, in the words the SVG view uses. The error panel behind the list is the real page’s: the line is unfinished while the list is open.', mockup: { dir: 'mockups-svg-v1', base: '2a-selector-completion' } },
      { base: '2b-hover', caption: '2b · Hover on the imported name', note: '', mockup: { dir: 'mockups-svg-v1', base: '2b-hover' } },
      { base: '2c-no-match', caption: '2c · A selector that matches nothing', note: 'The compile stops where the missing element is used and names the nearest id. The mockup’s note also promised an underline before that, as you type: the playground doesn’t draw one yet (question 2).', mockup: { dir: 'mockups-svg-v1', base: '2c-no-match' } },
      { base: '3a-upload-message', caption: '3a · An upload: one SVG file added, two left out', note: 'The uploaded file opens in its view. The reasons are the docs’ words.', mockup: { dir: 'mockups-svg-v1', base: '3a-upload-message' } },
      { base: '4a-large-file', caption: '4a · A file over 1 MB: the picture waits for a click', note: 'New, with no mockup. A browser draws an SVG image on the page’s own thread: this file’s 76,000 shapes held the page for about 175 ms, past the plan’s gate (no task over 100 ms when a file’s view opens). Everything else of the view is there at once. The file is 5.1 MB; 200 ids and classes are listed, and a line under them says how many more there are.' },
      { base: '4b-large-file-picture', caption: '4b · After “Show the picture”', note: 'The same view with the picture drawn. Leaving the tab and coming back shows the button again.' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (note 126)</h2>
    <ol>
      <li><b>A large file’s picture</b> (4a): (a) drawn when you click <b>Show the picture</b>, for a file over 1 MB, with the line “At this size, the page can freeze for a moment while the picture is drawn.”, <i>recommended and built</i>; (b) always drawn at once, accepting that the page freezes once for about 175 ms when a 5 MB file of tens of thousands of shapes is opened; or (c) another size for the line.</li>
      <li><b>The underline on a selector that matches nothing, before the null is used</b> (2c). VS Code will draw it; the playground has no place that shows an editor warning with its words, for this or for a data file’s “has no key”. (a) Build it for both, as a piece of its own with a mockup first, <i>recommended</i>; or (b) change the two docs sentences to say the playground names the selector when the null is used.</li>
    </ol>
  </section>`,
  },
  {
    dir: 'mockups-editor-warnings-v1',
    stamp: '2026-12-04-21:00:00',
    slug: 'editor-warnings-in-the-playground',
    title: 'The editor’s warnings in the playground: mockup v1',
    lede: 'Note 130; your answer on note 129: build the playground’s underlines before the push. A program that reads a name its imported file doesn’t have still compiles, because the value is <code>null</code>, and today the playground says nothing about it. VS Code underlines the name. <b>Real here:</b> the two workspaces on the dev playground, their compiles and drawings, the Console’s rows, and the warning mark and the <code>warn</code> row themselves, which are the ones a compile’s warning has today. Each warning’s words are the ones VS Code shows. <b>Made up:</b> that the mark and the row are there, and the hover box.',
    figures: [
      { base: '1a-selector-underline-and-row', caption: '1a · A selector that matches nothing: the underline, and a row in the Console', note: 'The plate’s outline isn’t drawn, and the program has no error: line 7 checks for <code>null</code>. The underline is on <code>#outlne</code>, the name the file doesn’t have. The Console’s row says why, first, before the program’s own rows; its “Line 6” goes to the line, as every row’s does.' },
      { base: '1b-selector-hover', caption: '1b · The pointer on the underline: the warning’s words', note: 'In the editor’s own hover box, above the name. Where the name also has a hover of its own (a variable, a function), the warning comes first and the hover under it.' },
      { base: '2a-data-key', caption: '2a · A key no item of a data file has', note: 'The same three for <code>gear.radus</code>. The program’s own rows show what follows from it: <code>gear.radus = null</code>. A CSV column the file doesn’t have, and one that <code>columns</code> leaves out, get the same.' },
    ],
    after: `
  <section class="questions">
    <h2>How it would work</h2>
    <ul>
      <li><b>Which warnings:</b> the three the language services give about an imported file’s contents, in their own words: a key no item has, a column the file doesn’t have or <code>columns</code> leaves out, and an id or a class an SVG file doesn’t have.</li>
      <li><b>When:</b> with each compile that succeeds, for the program the preview shows and the modules it imports, as a compile’s own warnings are marked today. Worked out in the compile’s worker, never on the page.</li>
      <li><b>When the compile fails:</b> as today. The error panel shows the error, and its line is marked (screen 2c of the SVG import mockups).</li>
      <li><b>The docs</b> go back to saying both tools underline these, and say where the words show.</li>
    </ul>
    <h2>Questions for you</h2>
    <ol>
      <li><b>Where the warning’s words show.</b> (a) In the hover box <i>and</i> as a row in the Console, as shown, <i>recommended</i>: the hover is at the place, and the row is seen when the line is off the screen. (b) In the hover box only. (c) As a Console row only, exactly as a compile’s warning shows today.</li>
      <li><b>The hover box for a compile’s own warnings too.</b> Today a compile’s warning (a fillet that doesn’t fit, a number that isn’t finite) is an underline with no words at the place; its words are only in the Console. (a) Every warning underline shows its words on hover, <i>recommended</i>; or (b) only the three new ones.</li>
      <li><b>The row’s place in the Console.</b> (a) First, before the program’s rows, as shown, <i>recommended</i>: it’s known before the program runs, and a loop’s rows don’t bury it. (b) Last.</li>
    </ol>
    <h2>Your answers (2026-12-05)</h2>
    <ol>
      <li>(a): the hover box and a Console row.</li>
      <li>(a): every warning underline shows its words on hover.</li>
      <li>(a) for now, first. For the Console’s redesign: categories of errors and warnings that a user can filter on (the backlog’s console “mole”).</li>
    </ol>
  </section>`,
  },
  {
    dir: 'verify/editor-warnings/screens',
    stamp: '2026-12-05-10:00:00',
    slug: 'editor-warnings-built',
    title: 'The editor’s warnings in the playground: as built',
    lede: 'Note 131. The dev playground against the dev API, in headless Chrome. Nothing is put into the page: the workspaces are stored, the page compiles them, and every screen is what it drew (<code>verify/editor-warnings/verify-editor-warnings.ts</code>, 35 checks in both themes). Each is beside the mockup it was built from.',
    figures: [
      { base: '1a-selector-underline-and-row', caption: '1a · A selector that matches nothing: the underline, and a row in the Console', note: 'The underline covers <code>#outlne</code>, the row is first, and the program draws its four holes with the error panel shut.', mockup: { dir: 'mockups-editor-warnings-v1', base: '1a-selector-underline-and-row' } },
      { base: '1b-selector-hover', caption: '1b · The pointer on the underline', note: 'The pointer is really on the name here. The box stays inside the editor: before this, a box on a name near the editor’s right edge was drawn over the pane beside it, and the first build of this screen covered the Console’s row. Every box of the editor (hover, completion, signature help) now keeps to the editor’s width.', mockup: { dir: 'mockups-editor-warnings-v1', base: '1b-selector-hover' } },
      { base: '2a-data-key', caption: '2a · A key no item of a data file has', note: 'The warning’s row comes before the program’s own rows.', mockup: { dir: 'mockups-editor-warnings-v1', base: '2a-data-key' } },
    ],
  },
  {
    dir: 'mockups-yaml-v1',
    stamp: '2026-12-05-16:00:00',
    slug: 'yaml-import-mockups-v1',
    title: 'YAML import: mockups v1',
    lede: 'Note 134; the answers on notes 132 and 133. The dev playground with a stored workspace (a program and its data file, which the preview draws). <b>Real:</b> the workspace, the compile and its drawing, the tree, tabs, editor, error panel and New data file… dialog, the editor\u2019s theme and its error marks. <b>Made up:</b> the .yaml file (the dev API can\u2019t hold one yet), YAML\u2019s colours (a small tokenizer, as JSON\u2019s is), the dialog\u2019s .yaml row, the hover boxes, and every message, which are new wordings for your approval.',
    figures: [
      { base: '1a-yaml-file', caption: '1a · A YAML file in the editor', note: 'Its tab keeps <code>.yaml</code>, and the tree gives it the braces, as a JSON file. Keys, text, numbers, comments, the anchor <code>&amp;defaults</code> and the merge <code>&lt;&lt;: *defaults</code> each have their colour. The colour on line 5 is in quotes: without them, <code>#</code> starts a comment.' },
      { base: '1b-hover', caption: '1b · Hover on the imported name', note: 'The words a JSON file\u2019s object gets today: what the file holds, its keys.' },
      { base: '2a-mistake', caption: '2a · A mistake: a tab on line 3', note: 'Marked in the YAML file as you type, as a JSON file\u2019s mistakes are. The program that imports it shows the error under the file\u2019s name, with the import that read it, and the preview keeps its last drawing.' },
      { base: '3a-new-data-file-list', caption: '3a · New data file…: the list', note: '<code>.yaml</code> after the JSON formats, before the tables. <code>.yml</code> isn\u2019t listed: typing <code>settings.yml</code> keeps it.' },
      { base: '3b-new-data-file-yaml', caption: '3b · .yaml chosen', note: 'The file starts empty, which reads as <code>null</code>.' },
      { base: '4a-large-file-hover', caption: '4a · A large YAML file: hover gives its size', note: 'Past a size measured in the build (near 250 KB), the editor doesn\u2019t read a YAML file for hover and completion: reading it on the page would hold up typing. The compile reads it in its worker at any size, and the underline on a key the file doesn\u2019t have still comes with each compile.' },
    ],
  },
  {
    dir: 'verify/yaml-import/step5-screens',
    stamp: '2026-12-10-21:30:00',
    slug: 'yaml-import-step5-built-vs-mockups',
    title: 'YAML import, step 5: the playground as built, beside mockups v1',
    lede: 'Note 140. Screenshots from <code>verify/yaml-import/step5-shoot.ts</code> on the real dev playground, with nothing put into the page: the YAML files are stored in the dev API, and every colour, hover, mark, panel and dialog is the playground\u2019s own. The run checks what each screen shows (32 checks, all pass). Each is beside the mockup it was checked against (<code>mockups-yaml-v1/</code>).',
    figures: [
      { base: '1a-yaml-file', caption: '1a · A YAML file in the editor', note: 'The braces in the tree and the tab. The comment, numbers and the quoted string in their colours; keys plain in the light theme, as the mockup has them. The anchor, <code>&lt;&lt;</code> and the alias share the mark colour, which in the dark theme is the comment\u2019s grey, as in the mockup.', mockup: { dir: 'mockups-yaml-v1', base: '1a-yaml-file' } },
      { base: '1b-hover', caption: '1b · Hover on the imported name', note: 'The real hover: <code>data/gears.yaml · an object with 2 keys: defaults, gears</code>.', mockup: { dir: 'mockups-yaml-v1', base: '1b-hover' } },
      { base: '2a-mistake', caption: '2a · A tab on line 3', note: 'The line is marked as you type, and the program\u2019s error panel gives the reader\u2019s message with its <code>imported from</code> line. The preview keeps the last drawing.', mockup: { dir: 'mockups-yaml-v1', base: '2a-mistake' } },
      { base: '3a-new-data-file-list', caption: '3a · New data file…: the list', note: 'In your order: <code>.json</code>, <code>.csv</code>, <code>.tsv</code>, <code>.yaml</code>, <code>.geojson</code>, <code>.topojson</code>, <code>.fold</code>. The mockup had the earlier order.', mockup: { dir: 'mockups-yaml-v1', base: '3a-new-data-file-list' } },
      { base: '3b-new-data-file-yaml', caption: '3b · .yaml chosen', note: 'The line is the dialog\u2019s own: \u201cAdds data/settings.yaml\u201d.', mockup: { dir: 'mockups-yaml-v1', base: '3b-new-data-file-yaml' } },
      { base: '3c-new-yaml-file', caption: '3c · After Create (no mockup)', note: 'The file is added and opens, empty; <code>size: 4</code> is typed after.' },
      { base: '4a-large-file-hover', caption: '4a · A large YAML file: hover gives its size', note: 'A 3.3 MB file. The page\u2019s limit is now 200 KB, measured in the page (note 140). The program reads the file in the worker and draws from it.', mockup: { dir: 'mockups-yaml-v1', base: '4a-large-file-hover' } },
      { base: '5a-snapshot-viewer', caption: '5a · A snapshot\u2019s page (no mockup)', note: 'The read-only viewer, as a published page\u2019s View source uses it, shows <code>data/gears.yaml</code> in YAML\u2019s colours, in the viewer\u2019s palette (its JSON\u2019s). Shot signed in, as a snapshot is an account\u2019s.' },
    ],
  },
];

const STYLE = `
  :root { --bg: #f6f3ee; --fg: #1c1722; --muted: #5a4f6a; --card: #fff; --line: rgba(28,23,34,.1); }
  :root[data-theme="dark"] { --bg: #16131b; --fg: #ece8f2; --muted: #a79fb4; --card: #201c27; --line: rgba(255,255,255,.1); }
  body { margin: 0; padding: 32px 16px 64px; background: var(--bg); color: var(--fg); font: 15px/1.5 system-ui, sans-serif; }
  main { max-width: 1360px; margin: 0 auto; }
  h1 { font-size: 22px; margin: 0 0 6px; }
  h2 { font-size: 18px; margin: 0 0 8px; }
  .lede { color: var(--muted); max-width: 80ch; }
  .toggle { margin: 16px 0 24px; display: flex; gap: 8px; }
  .toggle button { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--card); color: var(--fg); cursor: pointer; }
  .toggle button[aria-pressed="true"] { outline: 2px solid #9461c4; }
  .stack { display: grid; gap: 24px; }
  figure, .questions { margin: 0; background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 16px; }
  figcaption { font-weight: 600; margin-bottom: 10px; }
  figure img { max-width: 100%; height: auto; display: block; border-radius: 6px; border: 1px solid var(--line); }
  figure.phone img { max-width: 420px; }
  figure p { color: var(--muted); margin: 10px 0 0; font-size: 14px; }
  .questions { margin-top: 24px; }
  .questions li { margin: 6px 0; }
  code { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; }
  :root:not([data-theme="dark"]) img.dark, :root[data-theme="dark"] img.light { display: none; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .pair .tag { font-size: 13px; color: var(--muted); margin-bottom: 6px; }
  @media (max-width: 900px) { .pair { grid-template-columns: 1fr; } }
`;

const TOGGLE_SCRIPT = `
  for (const b of document.querySelectorAll('.toggle button')) {
    b.addEventListener('click', () => {
      document.documentElement.dataset.theme = b.dataset.theme;
      for (const o of document.querySelectorAll('.toggle button')) o.setAttribute('aria-pressed', String(o === b));
    });
  }
`;

for (const set of SETS) {
  const folder = join(MODULES, set.dir);
  const img = (file: string): string => {
    const path = join(folder, file);
    if (!existsSync(path)) throw new Error(`${set.dir}: ${file} is missing`);
    return `data:image/png;base64,${readFileSync(path).toString('base64')}`;
  };
  const pairOf = (dir: string, base: string, label: string): string => {
    const from = (file: string): string => {
      const path = join(MODULES, dir, file);
      if (!existsSync(path)) throw new Error(`${dir}: ${file} is missing`);
      return `data:image/png;base64,${readFileSync(path).toString('base64')}`;
    };
    return `<img class="light" src="${from(`${base}-light.png`)}" alt="${label}, light">
      <img class="dark" src="${from(`${base}-dark.png`)}" alt="${label}, dark">`;
  };
  const figures = set.figures
    .map((f) => {
      const shots = f.mockup
        ? `<div class="pair"><div><div class="tag">Built</div>${pairOf(set.dir, f.base, f.caption)}</div><div><div class="tag">Mockup: ${f.mockup.dir}/${f.mockup.base}</div>${pairOf(f.mockup.dir, f.mockup.base, `${f.caption}, the mockup`)}</div></div>`
        : f.lightOnly
          ? `<img src="${img(`${f.base}-light.png`)}" alt="${f.caption} (light theme)">`
          : `<img class="light" src="${img(`${f.base}-light.png`)}" alt="${f.caption}, light">
      <img class="dark" src="${img(`${f.base}-dark.png`)}" alt="${f.caption}, dark">`;
      return `
    <figure${f.phone ? ' class="phone"' : ''}><figcaption>${f.caption}</figcaption>
      ${shots}
      ${f.note ? `<p>${f.note}</p>` : ''}</figure>`;
    })
    .join('');
  const name = `${set.stamp}--modules--${set.slug}.bbwp.html`;
  writeFileSync(
    join(process.cwd(), 'website', 'bbwp', name),
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${set.title}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
  <h1>${set.title}</h1>
  <p class="lede">${set.lede} Source: <code>project-docs/modules/${set.dir}/</code>.</p>
  <div class="toggle" role="group" aria-label="Theme">
    <button type="button" data-theme="light" aria-pressed="true">Light</button>
    <button type="button" data-theme="dark" aria-pressed="false">Dark</button>
  </div>
  <div class="stack">${figures}
  </div>${set.after ?? ''}
</main>
<script>${TOGGLE_SCRIPT}</script>
</body>
</html>
`,
  );
  console.log(`Wrote website/bbwp/${name} (${set.figures.length} states)`);
}
