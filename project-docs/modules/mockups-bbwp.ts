// The modules mockups as review pages in the BBWP gallery (website/bbwp/, served at
// localhost:3001/website/bbwp/index.html). One self-contained page per mockup set, every
// state in light and dark with a theme toggle, as the 2e-5d page was made. Each set has a
// fixed timestamp (when it was first committed), so running this again replaces its page
// rather than adding another.
//
//   npx tsx project-docs/modules/mockups-bbwp.ts
//   npx tsx scripts/update-bbwp-index.ts

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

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
  /**
   * The same place shot several times (before a change, then each variant of it):
   * shown stacked in this order, each with its tag and what changed in it. The PNGs
   * are `<label>-<base>-light.png` and `<label>-<base>-dark.png`.
   */
  variants?: { label: string; tag: string; note: string }[];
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
  {
    dir: '../modules-articles/mockups-blog-samples-v1',
    stamp: '2026-12-11-18:00:00',
    slug: 'blog-samples-several-files-mockups-v1',
    title: 'Blog samples with several files: mockups v1',
    lede: 'Step 0a of the articles plan (<code>project-docs/modules-articles/01-plan.md</code>, note 02 there). Today a post’s sample is one program, and Open in Playground carries its code and font files only. <b>Real:</b> the post’s page on the dev site, <code>&lt;mini-workspace&gt;</code> and its code panel (the several-files look the snapshots page has, mockups v12 to v14), the drawing (the CLI’s, from the three files shown), and the New Workspace page with its project card, read from a .zip of the same files. <b>Made up:</b> that a post’s embed is given several files, that the ↗ shows with them, and the New Workspace page’s words for a sample.',
    figures: [
      { base: '1a-embed-main', caption: '1a · A sample with several files, in a post', note: 'The panel opens on the program that drew the picture. Its line names the open file and says “3 files”. In a post’s column the code panel is about 380 px wide, under the 480 px where the viewer shows its list beside the code, so the list is a menu, as on a phone. The ↗ (Open in playground workspace) shows: on the snapshots page it’s hidden, because it would carry one file.' },
      { base: '1b-embed-menu', caption: '1b · The menu, open', note: 'The whole window. Choosing the file’s name opens the viewer’s sheet at the bottom of the page, with the files in the workspace tree’s order and look. This is the viewer as built for a narrow panel: on a wide screen the sheet spans the window (question 2).' },
      { base: '1c-embed-module', caption: '1c · The module, chosen from the menu', note: 'A reader can read the kit without leaving the post. The copy icon copies the open file.' },
      { base: '1d-embed-data', caption: '1d · The data file', note: 'A CSV file as a table, with the sheet icon, as every read-only viewer shows it.' },
      { base: '1e-embed-phone', caption: '1e · On a phone', note: 'The same menu above the code, and the drawing under it.', phone: true },
      { base: '2a-new-workspace', caption: '2a · Open in Playground: the New Workspace page', note: 'The name and description come from the sample, as today. New: the sample’s files in the card a project import uses, with the main badged. <code>pathogen.json</code> is marked new because the sample’s folder has none, so the workspace writes its own. Create Workspace makes the workspace with every file.' },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (modules-articles note 02)</h2>
    <ol>
      <li><b>The embed</b> (1a, 1c to 1e): the viewer as it is, opening on the program that drew the picture, with the ↗ shown. <i>Recommended: as shown.</i></li>
      <li><b>The file list on a wide screen</b> (1b): (a) the menu and its sheet, as built, <i>recommended for now</i>: nothing new to build, and it’s the same on every screen; (b) a small list that drops from the file’s name, on screens wide enough, which is new work in <code>&lt;source-files&gt;</code> and needs its own mockup; or (c) a wider code panel for a sample with several files, so the list sits beside the code, which leaves the drawing about 290 px.</li>
      <li><b>Open in Playground</b> (2a): (a) the New Workspace page lists the sample’s files in the project card, <i>recommended</i>; or (b) the page as it is today, with no list.</li>
      <li><b>Which files come along:</b> (a) every file in the sample’s folder, <i>recommended</i>, since the folder is the project and a reader gets exactly what the post’s author had; or (b) only the files the main’s imports reach.</li>
      <li><b><code>pathogen.json</code>:</b> a sample’s folder has one only when it has several programs; without one, the workspace writes its own. <i>Recommended.</i></li>
    </ol>
  </section>`,
  },
  {
    dir: '../modules-articles/mockups-blog-samples-v2',
    stamp: '2026-12-11-20:00:00',
    slug: 'blog-samples-several-files-mockups-v2',
    title: 'Blog samples with several files: mockups v2, the file picker',
    lede: 'Your answer to v1’s question 2 (modules-articles note 03): “The bottom sheet in the mock-ups for the file-picker feels too disconnected from the code. Can we see a version where file-picker is just a fly-out menu over the code-editor (or a drawer from the left that slides in and out?” Both are here, on the same post and sample as v1. <b>Real:</b> the post’s page, <code>&lt;mini-workspace&gt;</code>, its code panel, and the file rows, which are the viewer’s own. <b>Made up:</b> that a post’s embed is given several files, and where the rows show: a stylesheet put on the panel moves the viewer’s bottom sheet under the file’s name (A) or to the panel’s left edge (B). Nothing slides in the screenshots; the drawer would.',
    figures: [
      { base: '2a-flyout-closed', caption: 'A1 · The fly-out, closed', note: 'As v1’s 1a: the file’s name with a chevron, and “3 files”.' },
      { base: '2b-flyout-open', caption: 'A2 · The fly-out, open', note: 'Pressing the file’s name opens the files under it, over the code. The code isn’t dimmed. The chevron turns up. Choosing a file shows it and closes the fly-out; so do Esc and a press anywhere else.' },
      { base: '2c-flyout-window', caption: 'A3 · The fly-out in the post', note: 'The whole window, to compare with v1’s 1b, where the sheet sat at the bottom of the window.' },
      { base: '2d-flyout-phone', caption: 'A4 · The fly-out on a phone', note: 'The code panel is about 165 px tall here, and these five rows just fit. A longer list would scroll inside the fly-out (question 2).', phone: true },
      { base: '3a-drawer-closed', caption: 'B1 · The drawer, closed', note: 'The same line, its chevron pointing right. In a build the drawer’s button would get an icon of its own.' },
      { base: '3b-drawer-open', caption: 'B2 · The drawer, open', note: 'The workspace tree’s list, in its own look and place, slid in from the panel’s left edge under the file’s line. The code beside it is dimmed, and a press on it closes the drawer. It covers a little over half of the code panel.' },
      { base: '3c-drawer-window', caption: 'B3 · The drawer in the post', note: 'The whole window.' },
      { base: '3d-drawer-phone', caption: 'B4 · The drawer on a phone', note: 'The same height limit as the fly-out: the list has the code panel’s height.', phone: true },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (modules-articles note 03)</h2>
    <ol>
      <li><b>Which picker:</b> (A) the fly-out, <i>recommended</i>: it opens from the name you pressed, covers the least code, and a sample has few files; or (B) the drawer, which is the workspace’s tree in its usual place and gives a long list the panel’s full height, at the cost of half the code while it’s open.</li>
      <li><b>On a phone:</b> (a) the bottom sheet stays, <i>recommended</i>: it has room for 20 files, where a fly-out or drawer has the code panel’s 165 px; or (b) the new picker on every screen, so there is one behaviour.</li>
      <li><b>Where else it applies.</b> The snapshots page, the review screen and a public page’s View source use the same viewer, and show the menu and sheet when their panel is narrow. (a) The new picker wherever the panel is narrow and the window is wide, on every page, <i>recommended</i>: one viewer, one behaviour; or (b) in blog posts only.</li>
      <li><b>If the drawer:</b> (a) closed until asked for, <i>recommended</i>; or (b) open when the code panel opens.</li>
    </ol>
  </section>`,
  },
  {
    dir: '../modules-articles/verify/0a',
    stamp: '2026-12-11-23:00:00',
    slug: 'blog-samples-several-files-built',
    title: 'Blog samples with several files: as built, beside the mockups',
    lede: 'Step 0a as built (modules-articles note 04), after your answers to mockups v2: the drawer, on every screen, in <code>&lt;mini-workspace&gt;</code>. Screenshots from <code>verify-0a.ts</code> on the dev site, with nothing put into the page: a temporary post whose sample is a folder (a program, a module, a table and a font file), built by the real blog build, and the New Workspace page as Open in Playground reaches it. The run checks what each screen shows (33 checks, all pass). Each is beside the mockup it was built from, where there is one.',
    figures: [
      { base: '1a-closed', caption: '1 · The sample in a post, closed', note: 'The open file’s name and “4 files”: the built sample has a font file too. The chevron points right, as mocked.', mockup: { dir: '../modules-articles/mockups-blog-samples-v2', base: '3a-drawer-closed' } },
      { base: '1b-drawer-open', caption: '2 · The drawer, open', note: 'It slides in from the panel’s left edge, 204 px wide, and the code beside it is shaded. The keyboard is on the open file’s row; the arrow keys move through the files and Enter chooses one.', mockup: { dir: '../modules-articles/mockups-blog-samples-v2', base: '3b-drawer-open' } },
      { base: '1c-module', caption: '3 · A file chosen (no mockup)', note: 'The module shows, the drawer slides away, and the keyboard is back on the file’s name.' },
      { base: '1d-font', caption: '4 · A font file (no mockup)', note: 'It has no text, so its place gives its name and size, in the words your snapshots page uses. Its copy icon is off.' },
      { base: '1e-phone', caption: '5 · On a phone', note: 'The same drawer (your answer: on every screen). The panel is about 165 px tall, so a longer list scrolls: the drawer opens with the shown file’s row in view, which the mockup’s three files didn’t need.', phone: true, mockup: { dir: '../modules-articles/mockups-blog-samples-v2', base: '3d-drawer-phone' } },
      { base: '2a-new-workspace', caption: '6 · Open in Playground: the New Workspace page', note: 'The sample’s files in the project card, read by the same planner as a .zip. Different from the mockup: the line beside the title says what comes in (“4 files in 3 folders”), not which post it came from, since the page isn’t told the post; and the card keeps the folder icon.', mockup: { dir: '../modules-articles/mockups-blog-samples-v1', base: '2a-new-workspace' } },
    ],
  },
  {
    dir: '../modules-articles/mockups-project-card-tree-v1',
    stamp: '2026-12-12-09:00:00',
    slug: 'project-card-tree-mockups-v1',
    title: 'The project card’s files as a tree: mockups v1',
    lede: 'Your word on the built New Workspace page (modules-articles note 05): “I am not a fan of the flattened directory structure styling of the project directory manifest.” Here the card’s files are a tree, in two orders. <b>Real:</b> the New Workspace page as Open in Playground reaches it, the card’s head and foot, and every row’s icon, name, badge and kind word. <b>Made up:</b> the folder rows, the indent and the order, put together from the page’s own rows by a script on the page. Two samples: the gear train of your screenshot, and a larger one with a folder in a folder and two programs.',
    figures: [
      { base: 'gears-0-now', caption: '0 · Now: each file by its whole path', note: 'As built in step 0a, and as a project folder or a .zip has shown since 2g: programs, then modules, data, SVG and font files, then <code>pathogen.json</code>.' },
      { base: 'gears-a-folders-first', caption: 'A1 · A tree, folders first', note: 'The order of the workspace’s Files panel, and of the drawer in the post: folders by name, then the top-level files, <code>pathogen.json</code> last. Each file shows its name alone, under its folder’s row.' },
      { base: 'gears-b-files-first', caption: 'B1 · A tree, the main first', note: 'The top-level files lead, the main before the other programs, then the folders. <code>pathogen.json</code> stays last.' },
      { base: 'box-0-now', caption: '0 · Now, a larger sample', note: 'Nine files in five folders.' },
      { base: 'box-a-folders-first', caption: 'A2 · Folders first, a larger sample', note: 'A folder in a folder (<code>parts/joints</code>) steps in once more. The two programs come after the folders, by name, so <code>lid.pathogen</code> is above the main.' },
      { base: 'box-b-files-first', caption: 'B2 · The main first, a larger sample', note: 'The main, then <code>lid.pathogen</code>, in the program list’s order, as the card has them now.' },
      { base: 'box-a-folders-first-phone', caption: 'A3 · Folders first, on a phone', note: 'Three levels fit with room to spare.', phone: true },
      { base: 'box-b-files-first-phone', caption: 'B3 · The main first, on a phone', note: '', phone: true },
    ],
    after: `
  <section class="questions">
    <h2>Questions for you (modules-articles note 05)</h2>
    <ol>
      <li><b>Which order:</b> (A) folders first, <i>recommended</i>: it is the order the new workspace’s Files panel shows a moment later, and the order of the drawer in the post; or (B) the main first, which keeps the card’s present lead (the programs in the program list’s order) but is an order nothing else in the app uses.</li>
      <li><b>A project folder and a .zip:</b> they use this same card. (a) The tree for all three, <i>recommended</i>: one card, and <code>docs/workspace-files.md</code>’s sentence on the list’s order changes to match; or (b) the tree for a blog sample only.</li>
    </ol>
  </section>`,
  },
  {
    dir: '../modules-articles/verify/card-tree',
    stamp: '2026-12-12-10:00:00',
    slug: 'project-card-tree-built',
    title: 'The project card’s files as a tree: as built, beside the mockups',
    lede: 'Your answers to mockups v1 (modules-articles note 05): “folders first, and the tree for all three”. Screenshots from <code>verify-card-tree.ts</code> on the dev site, with nothing put into the page: a sample as Open in Playground leaves it, and a .zip and a folder through the page’s own pickers. The run checks each card’s rows, levels and whole paths, then makes the workspace from the .zip and compares its Files panel with the card, row for row (21 checks, all pass).',
    figures: [
      { base: '1-sample-gears', caption: '1 · A blog sample: the gear train', note: 'As mocked. Each row’s whole path shows on hover.', mockup: { dir: '../modules-articles/mockups-project-card-tree-v1', base: 'gears-a-folders-first' } },
      { base: '2-sample-box', caption: '2 · A larger sample', note: 'As mocked: a folder in a folder at the third level, 22 px a level.', mockup: { dir: '../modules-articles/mockups-project-card-tree-v1', base: 'box-a-folders-first' } },
      { base: '2-sample-box-phone', caption: '3 · On a phone', note: 'No row runs past the card.', phone: true, mockup: { dir: '../modules-articles/mockups-project-card-tree-v1', base: 'box-a-folders-first-phone' } },
      { base: '3-zip', caption: '4 · A .zip with its own pathogen.json (no mockup)', note: 'Not in the mockups: an empty folder’s row says “empty” (before, an empty folder was only counted in the head), and a program its <code>pathogen.json</code> doesn’t list keeps its note under its name. A project’s own <code>pathogen.json</code> has no row, as before.' },
      { base: '4-folder', caption: '5 · A folder (no mockup)', note: 'The same project picked as a folder. A browser’s folder picker gives no empty folders, so <code>drafts</code> isn’t here.' },
      { base: '5-workspace-files-panel', caption: '6 · The workspace made from the .zip', note: 'Its Files panel holds the card’s rows in the card’s order, at the same levels. The panel adds <code>pathogen.json</code>, which it always shows, and says “Empty” on a line of its own.', lightOnly: true },
    ],
  },
  {
    dir: '../modules-articles/verify/0b',
    stamp: '2026-12-12-11:00:00',
    slug: 'post-screenshots-with-dark-version-built',
    title: 'Screenshots in a post, with a dark version: as built',
    lede: 'Step 0b (modules-articles note 07). A post shows a screenshot written as <code>![What it shows](images/name.png "Caption")</code>; with <code>name.dark.png</code> beside it, the dark theme shows that one. The docs’ image code and look, used from the blog’s folder. Screenshots from <code>verify-0b.ts</code> on the dev site against a temporary post (since removed), with nothing put into the page; the pictures in the post are the project card’s own screenshots. 27 checks, all pass.',
    figures: [
      { base: '1-figure-static', caption: '1 · The static page', note: 'The figure with its caption. Each theme shows its own version; the tag carries the file’s width and height, so the page doesn’t jump as it loads.' },
      { base: '1-figure-spa', caption: '2 · The SPA’s post view', note: 'The same figure, from the same string of CSS.' },
      { base: '3-phone', caption: '3 · On a phone', note: 'Scaled to the column; the page doesn’t scroll sideways.', phone: true },
      { base: '2-post-after-theme-change', caption: '4 · The theme changed with the post open', note: 'The first screenshot (top, cut off) changed to its dark version with no reload. The second has no dark version, so it shows as it is: a light box on a dark page, which is why each screenshot should have both.', lightOnly: true },
    ],
  },
  {
    dir: '../modules-articles/verify/embed-programs',
    stamp: '2026-12-12-15:00:00',
    slug: 'blog-sample-draws-the-program-opened',
    title: 'A blog sample with several programs draws the one you open: as built',
    lede: 'You, reading post A2: “when I click on seven-of-diamonds.pathogen or ten-of-clubs.pathogen in the mini-workspace file picker, I do not get to see the rendered version of those programs.” Built at your word, with no mockup round: there is no new control. Opening a program in the embed’s file list shows that program’s drawing; opening a module or a data file leaves the preview on the last program shown, as a workspace’s preview stays put. Screenshots from <code>verify-embed-programs.ts</code> on the dev site (15 checks, all pass).',
    figures: [
      { base: '1-seven-opened', caption: '1 · The deck’s first sample, the seven of diamonds opened', note: 'The sample opens on the ace. The seven was opened from the file list, and the preview drew it. The bar above still shows the post’s caption, which is about the sample, not the card.' },
      { base: '2-module-opened', caption: '2 · Then a module opened', note: '<code>suits.pathogen</code> is in the panel and the seven stays in the preview.' },
      { base: '3-back-opened', caption: '3 · The finished deck: a program in a folder', note: 'The sample opens on the queen; <code>backs/back.pathogen</code> was opened.' },
    ],
  },
  {
    dir: '../modules-articles/verify/function-colour',
    stamp: '2026-12-15-10:00:00',
    slug: 'function-names-in-colour',
    title: 'Function names in colour: before, variant A, variant B',
    lede: 'You, on the blog: the highlighter gives a function’s name the same colour as a variable’s, “although it does strangely with calc()” (<code>calc</code> is a keyword, so it was always coloured). Two variants, each shown under the page as it is today. <b>Variant A:</b> a name being called (<code>fly(…)</code>, <code>hash01(…)</code>, <code>Point(…)</code>) and the name an <code>fn</code> defines take a function colour; a method after a dot (<code>.drawTo(…)</code>) stays as it is. <b>Variant B:</b> A, and a method being called after a dot takes a second colour, a neighbour of the first. In both, a name that is only read or passed (<code>let pick = gear;</code>, an argument, a parameter, <code>guide.width</code>) stays a variable, and keywords (<code>calc</code>, <code>layer</code>) and layer types (<code>PathLayer</code>) keep their colours. The colours are ours, laid over each place’s own palette: blue in the editor, and purple in a post, where a listing and the sample beside it now agree. The table at the foot gives every value. The dev site is serving variant A. Screenshots from <code>shoot-function-colour.ts</code>; nothing is committed.',
    figures: [
      {
        base: 'editor-top',
        caption: '1 · The playground’s editor: a constructor, an fn, method calls',
        note: 'A workspace made from the blog sample <code>post63/04-flock</code>. The lines to compare: 39 (<code>Point(…)</code>, with <code>guide.width</code> read beside it), 43 (<code>fn fly</code> and its parameters), and 33 to 38, 45, 47 and 48 (method calls).',
        variants: [
          { label: 'before', tag: 'Today', note: 'Every name is the text colour (light) or the same red (dark): <code>Point</code>, <code>fly</code>, <code>querySelector</code>, <code>size</code> and <code>wing</code> look alike.' },
          { label: 'a', tag: 'Variant A', note: '<code>Point</code> on line 39 and <code>fly</code> on line 43 are blue. The method names, the parameters and <code>guide.width</code> are unchanged.' },
          { label: 'b', tag: 'Variant B', note: 'As A, and every method being called is blue-violet: <code>querySelector</code>, <code>toPathBlock</code>, <code>boundingBox</code>, <code>scale</code>, <code>drawTo</code>, <code>rotate</code>. <code>Point</code> and <code>fly</code> stay blue. <code>guide.width</code>, a property that is read, is still unchanged.' },
        ],
      },
      {
        base: 'editor-calls',
        caption: '2 · The playground’s editor: an fn that calls built-ins and another fn',
        note: 'The same file further down: <code>fn band</code>, <code>hash01(…)</code>, <code>hashRange(…)</code>, <code>fly(…)</code>, <code>rect(…)</code>, <code>circle(…)</code>, <code>band(16, …)</code>. There is no method call in these lines, so A and B are the same picture here.',
        variants: [
          { label: 'before', tag: 'Today', note: 'A call and its arguments are one colour: in <code>fly(x, y, scaled, angle)</code> nothing says which word is the function.' },
          { label: 'a', tag: 'Variant A', note: '<code>band</code>, <code>hash01</code>, <code>hashRange</code>, <code>fly</code>, <code>rect</code> and <code>circle</code> are blue; their arguments are not. <code>layer</code> stays a keyword.' },
          { label: 'b', tag: 'Variant B', note: 'The same as A.' },
        ],
      },
      {
        base: 'listing-fn',
        caption: '3 · A listing in a post: the first that defines an fn',
        note: '“Move a Function into a Module”. A post’s listings are dark blocks in both themes, so the two themes show the same colours here.',
        variants: [
          { label: 'before', tag: 'Today', note: 'Only keywords, numbers and the comment are coloured; <code>petal</code>, <code>turn</code>, <code>tangentArc</code>, <code>sin</code> and <code>radius</code> are all the same grey.' },
          { label: 'a', tag: 'Variant A', note: '<code>petal</code>, <code>sin</code>, <code>turn</code> and <code>tangentArc</code> are purple. <code>calc</code> stays the keyword red, and <code>radius</code>, <code>length</code> and <code>spread</code> stay grey.' },
          { label: 'b', tag: 'Variant B', note: 'The same as A: this listing has no method call.' },
        ],
      },
      {
        base: 'listing-calls',
        caption: '4 · A listing in a post: one fn calling another',
        note: 'The same post: <code>ring</code> calls <code>petal(shape)</code> and <code>turn(…)</code>.',
        variants: [
          { label: 'before', tag: 'Today', note: 'The names being defined and the names being called are grey, like <code>narrow</code>, <code>wide</code>, <code>count</code> and <code>shape</code>.' },
          { label: 'a', tag: 'Variant A', note: '<code>petal</code> and <code>ring</code> where they are defined, and <code>petal(shape)</code> and <code>turn(…)</code> where they are called, are purple. The constants <code>narrow</code> and <code>wide</code> are unchanged.' },
          { label: 'b', tag: 'Variant B', note: 'The same as A.' },
        ],
      },
      {
        base: 'listing-methods',
        caption: '5 · A listing in a post: method calls',
        note: '“One Workspace, Several Files” (the first post has no method call in a listing). The middle of a long listing; the lines to compare are <code>twice(heart.scale(0.7, 0.7).translateCenterPointTo(-36, -90));</code> and <code>card.corners(heart);</code>, two thirds of the way down.',
        variants: [
          { label: 'before', tag: 'Today', note: 'No name is coloured.' },
          { label: 'a', tag: 'Variant A', note: '<code>twice</code> is purple, every time it is called. <code>scale</code>, <code>translateCenterPointTo</code> and <code>corners</code> are unchanged.' },
          { label: 'b', tag: 'Variant B', note: 'As A, and <code>scale</code>, <code>translateCenterPointTo</code> and <code>corners</code> are a pinker lilac. <code>heart</code> and <code>card</code>, the things they are called on, are unchanged.' },
        ],
      },
      {
        base: 'embed',
        caption: '6 · A sample embedded in a post: its code panel',
        note: 'The first sample of “Move a Function into a Module”. It has no method call, so A and B are the same picture. Purple beside blue is the quietest change on this page: look at <code>petal</code> on line 6 and <code>turn</code>, <code>tangentArc</code> and <code>sin</code> on lines 7 to 12, against <code>length</code>, <code>spread</code> and <code>radius</code> beside them.',
        variants: [
          { label: 'before', tag: 'Today', note: 'Every name is blue, the numbers too.' },
          { label: 'a', tag: 'Variant A', note: '<code>petal</code>, <code>sin</code>, <code>turn</code> and <code>tangentArc</code> are purple, the listings’ purple. <code>calc</code> and <code>PathLayer</code> stay red, as today.' },
          { label: 'b', tag: 'Variant B', note: 'The same as A.' },
        ],
      },
      {
        base: 'embed-methods',
        caption: '7 · A sample embedded in a post: method calls',
        note: 'The third sample of “Import an SVG and Take It Apart”, for a method call in an embed: line 19, <code>bird.querySelector(…).boundingBox()</code>. This shot was added after the change was made, so there is none of today; today every name in it is the blue of <code>guide</code>.',
        variants: [
          { label: 'a', tag: 'Variant A', note: '<code>rect</code> on line 14 and <code>Point</code> on line 20 are purple. <code>querySelector</code> and <code>boundingBox</code> are blue, like <code>bird</code> and <code>guide</code>.' },
          { label: 'b', tag: 'Variant B', note: 'As A, and <code>querySelector</code> and <code>boundingBox</code> are magenta.' },
        ],
      },
    ],
    after: `
  <div class="questions">
    <h2>The colours</h2>
    <p>Read from the pages by the script (<code>before-colours.json</code>, <code>a-colours.json</code>, <code>b-colours.json</code>), with each colour’s contrast on the background it sits on. All are over 4.5 to 1. Today a function’s name and a method’s name have the variable’s colour.</p>
    <table class="colours">
      <tr><th>Place</th><th>A variable (today, and unchanged)</th><th>A function name in A and B</th><th>A method name in B</th><th>On</th></tr>
      <tr><td>Editor, light</td><td><span class="chip" style="background:#1c1722"></span>#1c1722</td><td><span class="chip" style="background:#1a5fb4"></span>#1a5fb4 (5.86)</td><td><span class="chip" style="background:#5b4bc4"></span>#5b4bc4 (6.03)</td><td>#fdf6ed</td></tr>
      <tr><td>Editor, dark</td><td><span class="chip" style="background:#e06c75"></span>#e06c75</td><td><span class="chip" style="background:#61afef"></span>#61afef (5.92)</td><td><span class="chip" style="background:#93a5f5"></span>#93a5f5 (5.96)</td><td>#282c34</td></tr>
      <tr><td>Listing in a post, both themes</td><td><span class="chip" style="background:#c9d1d9"></span>#c9d1d9</td><td><span class="chip" style="background:#d2a8ff"></span>#d2a8ff (9.72)</td><td><span class="chip" style="background:#f0a8ff"></span>#f0a8ff (10.59)</td><td>#0d1117</td></tr>
      <tr><td>Embedded sample, light</td><td><span class="chip" style="background:#005cc5"></span>#005cc5</td><td><span class="chip" style="background:#8250df"></span>#8250df (5.05)</td><td><span class="chip" style="background:#a83dbd"></span>#a83dbd (5.16)</td><td>#ffffff</td></tr>
      <tr><td>Embedded sample, dark</td><td><span class="chip" style="background:#79c0ff"></span>#79c0ff</td><td><span class="chip" style="background:#d2a8ff"></span>#d2a8ff (9.72)</td><td><span class="chip" style="background:#f0a8ff"></span>#f0a8ff (10.59)</td><td>#0d1117</td></tr>
    </table>
    <p><b>Why the editor is blue and a post is purple.</b> The editor’s dark palette already has a blue for function names (#61afef) that the parser never reached, so the dark editor uses it and the light editor takes a blue of its own. A post’s listing and its sample use another palette, in which a variable is already light blue (#79c0ff): that blue beside it would not read as a different colour, so both take that palette’s purple. A listing is a dark block in the light theme too, so there the sample’s purple is a darker one, for its white background.</p>
    <p><b>Is <code>Point(</code> a function?</b> Here, yes: <code>Point(…)</code>, <code>Color(…)</code> and every other constructor is a name followed by its arguments, so it takes the function colour in both variants. <code>PathLayer(…)</code>, <code>TextLayer(…)</code> and <code>GroupLayer(…)</code> are layer types and keep the type colour; <code>calc(…)</code>, <code>layer(…)</code>, <code>text(…)</code> and <code>ViewBox(…)</code> are keywords and keep the keyword colour.</p>
    <h2>What isn’t final</h2>
    <ul>
      <li><b>The colours are a first pick.</b> They are in one file (<code>playground/utils/function-name-colours.ts</code>, and the listings’ CSS beside it), so another blue or purple is a one-line change and a new set of screenshots.</li>
      <li><b>How the editor finds a function name is a prototype.</b> The grammar has no node for a call, so the editor’s colour comes from a second pass over the tree. It works on the dev site and its tests pass; a call node in the grammar is the sturdier way and a larger change.</li>
      <li><b>Three other places change with it,</b> none of them in these screenshots: the public workspace page’s View source (the editor’s colours, not yet looked at in a browser), the code printed on an export (function names become #a83d80, a colour that was already set aside for them), and every other file viewer built on the sample’s code panel (snapshots, the review screen), which take the sample’s purple.</li>
      <li><b>VS Code and the docs page already colour both.</b> VS Code marks a called name and a method name as functions today, and the docs page colours Pathogen listings as JavaScript, which does the same. Neither gives methods a colour of their own.</li>
    </ul>
    <h2>To decide</h2>
    <ol>
      <li><b>Variant A:</b> function names and constructors only.</li>
      <li><b>Variant B:</b> A, and method names in the second colour.</li>
      <li><b>Variant B with one colour:</b> method names in the function colour, as VS Code and the docs page show them.</li>
      <li><b>Neither:</b> leave names as they are.</li>
    </ol>
    <p>With 1, 2 or 3: whether these colours will do, or which to change.</p>
  </div>`,
  },
  {
    dir: '../modules-articles/verify/fence-colours',
    stamp: '2026-12-16-19:00:00',
    slug: 'yaml-colours-in-posts',
    title: 'YAML in a post’s code block, in colour',
    lede: 'You, reading the weaving post: a YAML block in a post’s body shows almost uncoloured, and JSON and YAML there and in the docs should have light syntax colours. What was found: JSON was already coloured in both places and YAML in the docs; the blog’s build kept a language list of its own with no YAML in it, so a post’s YAML block got its comments greyed and nothing else. Both builds now colour a block from one list (<code>scripts/lib/fence-languages.ts</code>). The colours are the ones the docs’ YAML and every JSON block already had; nothing new was designed. Three posts change (the weaving post, the chord post, “The Table Says Where”); no docs block changes (770 compared). Screenshots from <code>shoot.ts</code> on the dev site; nothing is committed.',
    figures: [
      {
        base: 'blog-yaml',
        caption: '1 · A YAML block in a post',
        note: 'The draft file in “A Weaving Draft Is Three Lists”. A code block is dark in both themes, as every code block on the blog is.',
        variants: [
          { label: 'before', tag: 'Before', note: 'Seven comments greyed; keys, numbers and names all the text colour.' },
          { label: 'after', tag: 'After', note: 'Keys blue, numbers blue, names a paler blue, the dash of a list item yellow, comments grey. One thing to know: the highlighter goes by the look of the text, so the 2s in the name “A 2/2 twill” take the number blue, though the whole name is one string. The two blues are close.' },
        ],
      },
      {
        base: 'blog-json',
        caption: '2 · A JSON block in a post: unchanged',
        note: 'The chord file in “One Chord Box, Twelve Keys”. It was coloured before and is the same now; shown so the two formats can be seen side by side.',
        variants: [{ label: 'after', tag: 'Now, as before', note: 'Keys and numbers blue, strings a paler blue, null in the keyword red.' }],
      },
      {
        base: 'docs-yaml',
        caption: '3 · A YAML block in the docs: unchanged',
        note: 'The first YAML block on the docs page. The docs coloured YAML already; the post’s block now matches it.',
        variants: [{ label: 'after', tag: 'Now, as before', note: 'The same colours as figure 1’s “After”.' }],
      },
    ],
  },
  {
    dir: '../export-drawing-only/screens',
    // v1 of this set (the checkbox under Format) was written as
    // 2026-12-18-18:30:00--modules--export-drawing-only.bbwp.html and is kept as it is:
    // its screenshots were retaken for v2, so that page can't be made again.
    stamp: '2026-12-18-19:30:00',
    slug: 'export-drawing-only-v2',
    title: 'Export: Drawing only under Advanced Export Settings, and a ViewBox that doesn’t start at 0 0',
    lede: 'Your answers of 2026-12-18 to the first version of this page: move the option into Advanced Export Settings; keep it while the same workspace is exported again, and reset the export’s forms from one workspace to another; a hidden layer left out is fine; the copy is approved; fix the ViewBox fault now. All built on the dev site and not committed. These are the real dialog, from <code>verify-drawing-only.ts</code>, with nothing put into the page. Figures 1 to 5 are the box post’s fourth sample; 6 to 9 are a small program whose ViewBox is <code>(-100, -50, 200, 100)</code>, a rectangle around 0 0 with a line down its middle. The first version of this page is kept beside this one in the gallery.',
    figures: [
      { base: '1-opens', caption: '1 · The dialog as it opens', note: 'As before your change: nothing new shows until Advanced Export Settings is opened. The branding line is in the preview’s bottom right corner.' },
      { base: '5-row', caption: '2 · Advanced Export Settings, opened', note: 'Drawing only is the first row, its name at the left and its box at the right, as Show Grid’s; the approved note is under it. The row and its note are there while SVG is the format.' },
      { base: '3-advanced', caption: '3 · The whole dialog, the section open and the box off', note: '' },
      { base: '2-drawing-only', caption: '4 · Drawing only, on', note: 'The preview loses the branding line and keeps the canvas’s background. Include legend is gone from above, and Show Grid is off with a line that says why. The file is 6,861 characters where the ordinary one is 21,675. Exporting this workspace again opens the dialog with the section open and the box still on.' },
      { base: '4-png', caption: '5 · PNG chosen, with Drawing only still on', note: 'The row is the SVG’s, so it goes; Include legend and the branding line come back.' },
      { base: 'origin-preview', caption: '6 · A ViewBox that starts at -100 -50: the workspace', note: 'The workspace’s own preview always showed the whole drawing.', lightOnly: true },
      { base: 'origin-export', caption: '7 · The same drawing in the Export dialog, fixed', note: 'Before the fix the dialog showed the rectangle’s right half with its top cut off, the background covered only the upper left of the page, and the branding line sat outside it; every file it wrote was framed the same way. Now the frame is the canvas’s own: the SVG has <code>viewBox="-100 -50 200 100"</code>, as the command line’s file has, and the PNG and the PDF show the whole rectangle (measured from the downloaded files).' },
      { base: 'origin-snapshot', caption: '8 · Its snapshot', note: 'The stored drawing and the card are framed from the same corner. A snapshot taken before the fix keeps its cut picture; exporting it now gives the whole drawing.', lightOnly: true },
      { base: 'origin-crop', caption: '9 · Set Thumbnail', note: 'The crop square starts centred on the canvas, at -50 -50, and stays inside it.', lightOnly: true },
    ],
    after: `
  <section class="questions">
    <h2>What the file holds</h2>
    <p>With the box on, for the box post’s drawing, the whole file is:</p>
    <pre><code>&lt;?xml version="1.0" encoding="UTF-8"?&gt;
&lt;svg xmlns="http://www.w3.org/2000/svg" width="328" height="170" viewBox="0 0 328 170"&gt;
  &lt;path data-layer-name="cut" id="cut" d="M 16 16 …" fill="none" stroke="#228be6" stroke-width="0.5"/&gt;
  &lt;path data-layer-name="etch" id="etch" d="M 68.04 57.16 …" fill="none" stroke="#e03131" stroke-width="0.5"/&gt;
&lt;/svg&gt;</code></pre>
    <p>Left out: the background rectangle, the branding line, the legend, the grid, the embedded fonts (they were only for the legend and the branding line), the preview’s group around the layers, its empty path, and the attributes the preview keeps for itself. A layer hidden in the inspector is left out too.</p>
    <h2>Your answers, as built</h2>
    <ol>
      <li><b>In Advanced Export Settings</b> (figures 2 to 4). One thing added: when Drawing only is on from an earlier export of the same workspace, the dialog opens with the section open, so the reason the legend and the branding line are gone is on the screen.</li>
      <li><b>Kept for the workspace, reset between workspaces.</b> The format, Drawing only, the PNG’s scale and transparency and the PDF’s page settings stay from one export to the next of one workspace. Opening Export in another workspace starts them, and the advanced section, from their defaults. Before, they carried from one workspace to the next until the page was reloaded. A new workspace’s first save doesn’t count as another workspace.</li>
      <li><b>A hidden layer is left out of the file:</b> as built.</li>
      <li><b>The name and the note:</b> as approved.</li>
      <li><b>The ViewBox fault:</b> fixed in the Export dialog (its preview, legend, branding line, grid, SVG, PNG and PDF), the size shown in the breadcrumb, snapshots, thumbnails and the Set Thumbnail dialog. A drawing whose ViewBox starts at 0 0 exports character for character as before.</li>
    </ol>
    <h2>Not built</h2>
    <ul>
      <li><b>A real size.</b> The file’s width and height are plain numbers, which an SVG reader takes as pixels (96 to an inch), so 328 units may open about 87 mm wide. The docs section says so and what to do. Writing <code>width="328mm"</code> needs a place to say what one unit is.</li>
      <li><b>Snapshots and thumbnails made before the fix</b> keep their cut pictures until they are made again.</li>
    </ul>
  </section>`,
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
  pre { overflow-x: auto; margin: 8px 0; }
  :root:not([data-theme="dark"]) img.dark, :root[data-theme="dark"] img.light { display: none; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .pair .tag { font-size: 13px; color: var(--muted); margin-bottom: 6px; }
  @media (max-width: 900px) { .pair { grid-template-columns: 1fr; } }
  .variants { display: grid; gap: 18px; }
  .variant .tag { font-size: 14px; color: var(--muted); margin-bottom: 6px; max-width: 80ch; }
  .variant .tag b { color: var(--fg); margin-right: 6px; }
  .variant img { width: auto; max-width: min(100%, 700px); }
  table.colours { border-collapse: collapse; font-size: 14px; margin: 10px 0; }
  table.colours th, table.colours td { text-align: left; padding: 5px 12px 5px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
  .chip { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 5px; border: 1px solid var(--line); }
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
      const shots = f.variants
        ? `<div class="variants">${f.variants
            .map(
              (v) =>
                `<div class="variant"><div class="tag"><b>${v.tag}</b> ${v.note}</div>${pairOf(set.dir, `${v.label}-${f.base}`, `${f.caption}, ${v.tag}`)}</div>`,
            )
            .join('')}</div>`
        : f.mockup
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
  <p class="lede">${set.lede} Source: <code>${relative(process.cwd(), folder)}/</code>.</p>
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
