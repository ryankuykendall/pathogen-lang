// 3b mockups v1 (notes 87 and 88): CSV and TSV files in a workspace, as the
// drafted docs say (docs/workspace-files.md "Data files", docs/data-import.md
// "CSV and TSV" and "In the editor"). As 3a's did, the script opens a
// workspace on the dev playground and puts the proposals into the real page.
// Each state is shot light and dark.
//
//   npm run dev:stack   (the dev server and the dev API, built with build:playground:dev)
//   npx tsx project-docs/modules/mockups-3b-csv-files/shoot.ts
//
// What's real: the workspace (main.pathogen and data/gears.json, which 3a
// stores), the tree, tabs and editor components, the editor's theme and
// highlight colours, its error and warning marks (the error highlight's own
// setErrors), the error panel (showSections), and the New data file dialog
// (the real component, with .csv and .tsv added to its list). What's made up:
// the CSV files (the dev API can't hold them yet), their icon, the CSV
// highlighting (two proposals), the hover, completion and underline text, and
// the stored main.pathogen, which holds the table inline so the preview draws
// what the import would.

import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'mockups-3b-csv-files');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// ── The files ──
// Norway's postcodes: Oslo's starts with a zero, so the column stays text.
const CITIES_CSV = `name,x,y,population,capital,postcode
Oslo,60,30,709000,true,0150
Bergen,25,28,286000,false,5003
Tromsø,75,8,77000,false,9008
"Kristiansand, Agder",40,48,116000,false,4611
`;
// A thousands separator typed into line 4 makes it seven cells.
const CITIES_BROKEN = `name,x,y,population,capital,postcode
Oslo,60,30,709000,true,0150
Bergen,25,28,286000,false,5003
Tromsø,75,8,77,000,false,9008
"Kristiansand, Agder",40,48,116000,false,4611
`;
// A semicolon file with commas in its numbers: read with commas, line 2 is three cells.
const PRICES_CSV = `part;price;weight
bolt;0,25;1,5
nut;0,10;0,8
`;
const GEARS_JSON = `[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 150, "y": 50, "radius": 28, "teeth": 8 }
]
`;
// What main.pathogen says with 3b (line 2 is the import the error panel names).
const MAIN_SHOWN = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv";

define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.capital) {
    circle(city.x, city.y, 7);
  }
}
`;
// The same, being typed: completion after `city.`.
const MAIN_TYPING = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv";

define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.
}
`;
// A semicolon file with no commas, imported without its hint: it reads as one column.
const MAIN_PARTS = `// Parts, from data/parts.csv.
import parts from "./data/parts.csv";

let total = 0;
for (part in parts) {
  total = total + part.count;
}
log(total);
`;
// What the dev API stores: the table inline, so the preview draws.
const MAIN_STORED = `// Cities, from the table in data/cities.csv.
let cities = [
  { name: "Oslo", x: 60, y: 30, population: 709000, capital: true },
  { name: "Bergen", x: 25, y: 28, population: 286000, capital: false },
  { name: "Tromsø", x: 75, y: 8, population: 77000, capital: false },
  { name: "Kristiansand, Agder", x: 40, y: 48, population: 116000, capital: false },
];

define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.capital) {
    circle(city.x, city.y, 7);
  }
}
`;

// ── Icons: the tree's own wrapper (playground/utils/file-icons.ts) ──
const icon = (body: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
/** CSV and TSV (proposed): a sheet, its header row across the top, three columns under it. */
const CSV_ICON = icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12M15 9v12"/>');

// ── The proposals' words ──
const HOVER_HTML =
  '<strong>cities</strong> — <em>imported data</em><br><br><code>data/cities.csv</code> · 4 rows: name (string), x (number), y (number), population (number), capital (boolean), postcode (string)<br><br>postcode (string): kept as text because line 2 holds 0150, which starts with a zero';
const COMPLETIONS = [
  { label: 'name', detail: 'string' },
  { label: 'x', detail: 'number' },
  { label: 'y', detail: 'number' },
  { label: 'population', detail: 'number' },
  { label: 'capital', detail: 'boolean' },
  { label: 'postcode', detail: 'string' },
];
const NO_COLUMN =
  'data/parts.csv has no column count. The header is one column, part;count;size: if the file is separated by semicolons, import it with { delimiter: ";" }';
const RAGGED = '7 cells, but the header has 6';
const RAGGED_ONE_COLUMN =
  '3 cells, but the header has 1. The header is one column, part;price;weight: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.';
const NEW_TYPES = [
  { extension: '.csv', holds: 'CSV: a table from a spreadsheet' },
  { extension: '.tsv', holds: 'TSV: a table with tabs between cells' },
];

// ── In the page: find through shadow roots, and the mock's helpers ──
const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const MOCK = `
window.__mock = {
  // CSV files in the tree: added as data files, then given their icon.
  addFiles(files) {
    const tree = __find('file-tree');
    const extra = files.map((f) => ({ path: f.path, kind: 'data' }));
    tree.files = [...tree.files.filter((f) => !extra.some((e) => e.path === f.path)), ...extra];
    this.patchTree(files);
  },
  patchTree(files) {
    const tree = __find('file-tree');
    for (const f of files) {
      const row = tree.shadowRoot.querySelector('.row[data-path="' + f.path + '"]');
      if (row) row.querySelector('.icon').innerHTML = f.icon;
    }
  },
  // The tabs: a data file's keeps its extension; a CSV tab gets its icon.
  setTabs(items, active, csvIcon) {
    const tabs = __find('editor-tabs');
    tabs.items = items.map((i) => ({ path: i.path, kind: i.kind, name: i.name, hint: null }));
    tabs.active = active;
    for (const i of items) {
      if (!/\\.(csv|tsv)$/.test(i.path)) continue;
      const tab = tabs.shadowRoot.querySelector('.tab[data-path="' + i.path + '"]');
      if (tab) tab.querySelector('.icon').innerHTML = csvIcon;
    }
    __find('file-tree').active = active;
  },
  setCrumb(path) {
    const crumb = __find('app-breadcrumb').shadowRoot.querySelector('.breadcrumb-file');
    if (!crumb) return;
    const slash = path.lastIndexOf('/');
    crumb.title = path;
    crumb.innerHTML = (slash >= 0 ? '<span class="dir">' + path.slice(0, slash + 1) + '</span>' : '') + path.slice(slash + 1);
  },
  // Proposal A: each cell coloured as Pathogen reads it, with the theme's JSON colours.
  csvTokens(language) {
    const NUMBER = /^[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?$/;
    const kind = (cell) => {
      const t = cell.trim();
      if (t === '') return null;
      if (t.startsWith('"')) return 'string';
      if (/^(true|false)$/i.test(t)) return 'bool';
      const whole = /^[+-]?\\d+$/.test(t);
      if (NUMBER.test(t) && !/^[+-]?0\\d/.test(t) && !(whole && t.replace(/^[+-]/, '').length > 15)) return 'number';
      return null;
    };
    return language.StreamLanguage.define({
      name: 'csv',
      startState: () => ({ line: 0 }),
      token(stream, state) {
        if (stream.sol()) state.line += 1;
        if (stream.peek() === ',') { stream.next(); return 'punctuation'; }
        let cell = '';
        if (stream.peek() === '"') {
          cell += stream.next();
          while (!stream.eol()) {
            const ch = stream.next();
            cell += ch;
            if (ch === '"') { if (stream.peek() === '"') cell += stream.next(); else break; }
          }
        }
        while (!stream.eol() && stream.peek() !== ',') cell += stream.next();
        return state.line === 1 ? 'propertyName' : kind(cell);
      },
    });
  },
  // Proposal B: each column its own colour, the header in bold.
  csvColumns(dark) {
    const pane = __find('code-editor-pane');
    const { view, state } = pane._cmModules;
    const colors = dark
      ? ['#79c0ff', '#d2a8ff', '#7ee787', '#ffa657', '#ff7b72', '#a5d6ff']
      : ['#0550ae', '#8250df', '#116329', '#953800', '#cf222e', '#0a3069'];
    const marks = colors.map((c) => [view.Decoration.mark({ attributes: { style: 'color:' + c } }), view.Decoration.mark({ attributes: { style: 'color:' + c + ';font-weight:600' } })]);
    const build = (v) => {
      const builder = new state.RangeSetBuilder();
      for (let n = 1; n <= v.state.doc.lines; n++) {
        const line = v.state.doc.line(n);
        const text = line.text;
        let col = 0;
        let i = 0;
        while (i < text.length) {
          const start = i;
          if (text[i] === '"') {
            i++;
            while (i < text.length) {
              if (text[i] === '"') { if (text[i + 1] === '"') i += 2; else { i++; break; } } else i++;
            }
          }
          while (i < text.length && text[i] !== ',') i++;
          if (i > start) builder.add(line.from + start, line.from + i, marks[col % marks.length][n === 1 ? 1 : 0]);
          col++;
          i++;
        }
      }
      return builder.finish();
    };
    return view.ViewPlugin.fromClass(
      class { constructor(v) { this.decorations = build(v); } update(u) { if (u.docChanged) this.decorations = build(u.view); } },
      { decorations: (p) => p.decorations },
    );
  },
  // The editor: a CSV file (proposal A or B), or Pathogen.
  setEditor(text, mode, cursor) {
    const pane = __find('code-editor-pane');
    const cm = pane._cmModules;
    const { view, language } = cm;
    let extensions;
    if (mode === 'pathogen') extensions = pane._buildExtensions();
    else {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      extensions = [
        view.lineNumbers(),
        view.highlightActiveLineGutter(),
        view.drawSelection(),
        view.highlightActiveLine(),
        pane._themeCompartment.of(pane._getThemeExtensions()),
        mode === 'csv-columns' ? this.csvColumns(dark) : this.csvTokens(language),
        // Proposal A's header in bold too: the light theme's key colour is the text colour.
        ...(mode === 'csv' && text.length > 0
          ? [view.EditorView.decorations.of(view.Decoration.set([view.Decoration.line({ attributes: { style: 'font-weight:600' } }).range(0)]))]
          : []),
        ...pane._errorHighlight.extension,
        view.EditorView.lineWrapping,
      ];
    }
    const config = { doc: text, extensions };
    if (cursor !== undefined) config.selection = { anchor: cursor };
    pane._editor.setState(cm.state.EditorState.create(config));
    pane._updateEditorTheme();
  },
  editorView() {
    return __find('code-editor-pane')._editor;
  },
  mark(marks) {
    const pane = __find('code-editor-pane');
    pane._errorHighlight.setErrors(pane._editor, marks);
  },
  // A tooltip inside the editor, so the editor's theme styles it.
  tooltip(className, html, pos, place) {
    const view = this.editorView();
    for (const old of view.dom.querySelectorAll('.mock-tip')) old.remove();
    const at = view.coordsAtPos(pos);
    const tip = document.createElement('div');
    tip.className = 'cm-tooltip mock-tip ' + className;
    tip.style.position = 'fixed';
    tip.style.left = (at.left + (place.dx || 0)) + 'px';
    tip.style.top = '0px';
    if (place.maxWidth) tip.style.maxWidth = place.maxWidth + 'px';
    tip.innerHTML = html;
    view.dom.appendChild(tip);
    const h = tip.getBoundingClientRect().height;
    tip.style.top = (place.above ? at.top - h - 2 : at.bottom + 3) + 'px';
  },
  // New data file…: the real dialog, its list given .csv and .tsv.
  async dataDialog(name, types, list) {
    const shell = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /components\\/app-shell\\.js/.test(n));
    const loaded = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /new-data-file-dialog\\.js/.test(n));
    const url = loaded ?? shell.replace(/app-shell\\.js.*$/, 'shared/new-data-file-dialog.js');
    const mod = await import(url);
    for (const t of types) if (!mod.DATA_FILE_TYPES.some((d) => d.extension === t.extension)) mod.DATA_FILE_TYPES.push(t);
    const exts = mod.DATA_FILE_TYPES.map((t) => t.extension);
    const read = (typed) => {
      const ext = exts.find((e) => typed.endsWith(e)) ?? null;
      return { name: ext ? typed.slice(0, -ext.length) : typed, extension: ext };
    };
    const check = (typed, ext) => ({ path: 'data/' + read(typed).name + ext });
    document.querySelector('new-data-file-dialog')?.remove();
    const dlg = document.createElement('new-data-file-dialog');
    document.body.append(dlg);
    void dlg.ask({ read, check, name }, { modal: true, list });
    return dlg.shadowRoot.querySelectorAll('[role="option"]').length;
  },
};
`;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

async function newPage(theme: string): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860, deviceScaleFactor: 1 });
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => {
    if (page.url() !== 'about:blank') errors.push(`${theme}: ${String(e)}`);
  });
  // tsx names functions with a helper the page doesn't have.
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  await page.evaluateOnNewDocument(FIND);
  await page.evaluateOnNewDocument(MOCK);
  await page.evaluateOnNewDocument(
    (owner: string, t: string) => {
      localStorage.setItem('pathogen-lang:userId', owner);
      localStorage.setItem('pathogen-theme', t);
    },
    ownerId,
    theme,
  );
  return page;
}

async function poll(page: Page, expr: string, tries = 150): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (await page.evaluate(expr)) return true;
    await wait(200);
  }
  return false;
}

/** The workspace, loaded and drawn, with the tree shown. */
async function openWorkspace(page: Page, id: string): Promise<void> {
  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  if (!(await poll(page, `!!(window.__find && window.__find('code-editor-pane')?._editor)`))) {
    throw new Error('the editor never loaded');
  }
  await poll(page, `!!window.__find('app-breadcrumb')?.shadowRoot?.querySelector('#files-toggle')`);
  const open = await page.evaluate(
    `window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').getAttribute('aria-pressed') === 'true'`,
  );
  if (!open) await page.evaluate(`window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').click()`);
  if (!(await poll(page, `!!window.__find('file-tree')?.shadowRoot?.querySelector('[data-path="data/gears.json"]')`))) {
    throw new Error('the tree never showed data/gears.json');
  }
  // The breadcrumb redraws as "Ready" fades; the page settles after that.
  await wait(3500);
}

/** Close a page once its requests have finished (a page closed mid-request has crashed the dev API's Wrangler). */
async function closePage(page: Page): Promise<void> {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => {});
  await page.goto('about:blank').catch(() => {});
  await page.close();
}

const CSV_FILES = [
  { path: 'data/cities.csv', icon: CSV_ICON },
  { path: 'data/parts.csv', icon: CSV_ICON },
  { path: 'data/prices.csv', icon: CSV_ICON },
];

/** The workspace with its CSV files, and a file open. */
async function showFile(
  page: Page,
  opts: { files?: { path: string; icon: string }[]; open: string; text: string; mode: 'csv' | 'csv-columns' | 'pathogen'; cursor?: number },
): Promise<void> {
  const files = opts.files ?? CSV_FILES;
  await page.evaluate((f: { path: string; icon: string }[]) => (window as any).__mock.addFiles(f), files);
  const tabs = [{ path: 'main.pathogen', name: 'main', kind: 'program' }];
  if (opts.open !== 'main.pathogen') {
    tabs.push({ path: opts.open, name: opts.open.slice(opts.open.lastIndexOf('/') + 1), kind: 'data' });
  }
  await page.evaluate(
    (t: unknown[], active: string, svg: string) => (window as any).__mock.setTabs(t, active, svg),
    tabs,
    opts.open,
    CSV_ICON,
  );
  await page.evaluate((p: string) => (window as any).__mock.setCrumb(p), opts.open);
  await page.evaluate(
    (text: string, mode: string, cursor: number | undefined) => (window as any).__mock.setEditor(text, mode, cursor),
    opts.text,
    opts.mode,
    opts.cursor,
  );
  await page.evaluate((f: { path: string; icon: string }[]) => (window as any).__mock.patchTree(f), files);
  await wait(300);
}

async function shot(page: Page, name: string, theme: string, files = CSV_FILES): Promise<void> {
  // The tree redraws on its own now and then: its CSV icons go back on first.
  await page.evaluate((f: { path: string; icon: string }[]) => (window as any).__mock.patchTree(f), files);
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

const errors: string[] = [];
const shots: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });
let id = '';
try {
  const created = await api('POST', '/workspace', {
    name: 'Norway cities',
    files: {
      'main.pathogen': { text: MAIN_STORED },
      'data/gears.json': { text: GEARS_JSON },
    },
    entryPoints: ['main.pathogen'],
  });
  id = created.id as string;

  for (const theme of ['light', 'dark']) {
    // 1a, 1b. cities.csv in the editor: proposal A (cells as Pathogen reads them), then B (columns).
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await showFile(page, { open: 'data/cities.csv', text: CITIES_CSV, mode: 'csv' });
      await shot(page, '1a-csv-cells', theme);
      await page.evaluate((text: string) => (window as any).__mock.setEditor(text, 'csv-columns'), CITIES_CSV);
      await wait(300);
      await shot(page, '1b-csv-columns', theme);

      // 4a. A row with a cell too many: the mark at line 4, the error under the file, the dots.
      await page.evaluate((text: string) => (window as any).__mock.setEditor(text, 'csv'), CITIES_BROKEN);
      await page.evaluate((message: string) => {
        (window as any).__mock.mark([{ line: 4, column: 1, message }]);
        const panel = (window as any).__find('error-panel');
        panel.showSections(
          [
            {
              heading: 'data/cities.csv',
              file: 'data/cities.csv',
              errors: [{ line: 4, column: null, text: message, steps: [{ kind: 'imported from', file: 'main.pathogen', line: 2 }] }],
            },
          ],
          1,
        );
        const tree = (window as any).__find('file-tree');
        tree.errors = new Map([
          ['data/cities.csv', `Line 4: ${message}`],
          ['main.pathogen', 'Stopped at data/cities.csv line 4'],
        ]);
      }, RAGGED);
      await wait(300);
      await shot(page, '4a-csv-error', theme);

      // 4b. A semicolon file with commas in its numbers, read with commas: the row error carries the hint.
      await showFile(page, { open: 'data/prices.csv', text: PRICES_CSV, mode: 'csv' });
      await page.evaluate((message: string) => {
        (window as any).__mock.mark([{ line: 2, column: 1, message }]);
        const panel = (window as any).__find('error-panel');
        panel.showSections(
          [
            {
              heading: 'data/prices.csv',
              file: 'data/prices.csv',
              errors: [{ line: 2, column: null, text: message, steps: [{ kind: 'imported from', file: 'main.pathogen', line: 2 }] }],
            },
          ],
          1,
        );
        const tree = (window as any).__find('file-tree');
        tree.errors = new Map([
          ['data/prices.csv', `Line 2: ${message}`],
          ['main.pathogen', 'Stopped at data/prices.csv line 2'],
        ]);
      }, RAGGED_ONE_COLUMN);
      await wait(300);
      await shot(page, '4b-wrong-delimiter-error', theme);
      await closePage(page);
    }

    // 1c. main.pathogen, hovering the imported name; 1d. completion after `city.`.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await showFile(page, { open: 'main.pathogen', text: MAIN_SHOWN, mode: 'pathogen' });
      const pos = MAIN_SHOWN.indexOf('import cities') + 'import '.length;
      await page.evaluate(
        (html: string, at: number) =>
          (window as any).__mock.tooltip('cm-tooltip-hover', `<div class="cm-hover-tooltip">${html}</div>`, at, {
            above: false,
            maxWidth: 560,
          }),
        HOVER_HTML,
        pos,
      );
      await wait(200);
      await shot(page, '1c-hover', theme);

      const cursor = MAIN_TYPING.indexOf('if (city.') + 'if (city.'.length;
      await page.evaluate(
        (text: string, at: number) => {
          (window as any).__mock.setEditor(text, 'pathogen', at);
          (window as any).__mock.editorView().focus();
        },
        MAIN_TYPING,
        cursor,
      );
      await wait(200);
      const items = COMPLETIONS.map(
        (c, i) =>
          `<li role="option"${i === 0 ? ' aria-selected="true"' : ''}><div class="cm-completionIcon cm-completionIcon-property" aria-hidden="true"></div><span class="cm-completionLabel">${c.label}</span><span class="cm-completionDetail">${c.detail}</span></li>`,
      ).join('');
      await page.evaluate(
        (html: string, at: number) =>
          (window as any).__mock.tooltip('cm-tooltip-autocomplete', `<ul role="listbox" aria-expanded="true">${html}</ul>`, at, {
            above: false,
            dx: -22,
          }),
        items,
        cursor,
      );
      await wait(200);
      await shot(page, '1d-completion', theme);

      // 1e. A semicolon file with no commas, imported without its hint: the underline on `count`, and its message.
      await page.evaluate((text: string) => (window as any).__mock.setEditor(text, 'pathogen'), MAIN_PARTS);
      const at = MAIN_PARTS.indexOf('part.count') + 'part.'.length;
      const line = MAIN_PARTS.slice(0, at).split('\n').length;
      const column = at - MAIN_PARTS.lastIndexOf('\n', at - 1);
      await page.evaluate(
        (l: number, c: number, message: string) => (window as any).__mock.mark([{ line: l, column: c, message, severity: 'warning' }]),
        line,
        column,
        NO_COLUMN,
      );
      await page.evaluate(
        (text: string, pos: number) =>
          (window as any).__mock.tooltip('cm-tooltip-hover', `<div class="cm-hover-tooltip">${text}</div>`, pos, {
            above: false,
            maxWidth: 520,
          }),
        NO_COLUMN.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
        at,
      );
      await wait(200);
      await shot(page, '1e-wrong-delimiter', theme);
      await closePage(page);
    }

    // 2a. New data file…, its list open: six extensions, .csv and .tsv at the end.
    // 2b. .csv chosen. 2c. The new file, open and empty.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await showFile(page, { open: 'data/cities.csv', text: CITIES_CSV, mode: 'csv' });
      const count = await page.evaluate(
        (types: unknown) => (window as any).__mock.dataDialog('stations', types, true),
        NEW_TYPES,
      );
      if (count !== 6) errors.push(`${theme}: the dialog's list holds ${count} extensions, not 6`);
      await wait(300);
      await page.evaluate(() => {
        const dlg = document.querySelector('new-data-file-dialog') as any;
        dlg._active = 4;
        dlg._markActive();
      });
      await wait(200);
      await shot(page, '2a-extension-list', theme);

      await page.evaluate(() => (document.querySelector('new-data-file-dialog') as any)._choose('.csv'));
      await wait(200);
      await shot(page, '2b-csv-chosen', theme);

      await page.evaluate(() => (document.querySelector('new-data-file-dialog') as any).cancel());
      const withNew = [...CSV_FILES, { path: 'data/stations.csv', icon: CSV_ICON }];
      await showFile(page, { files: withNew, open: 'data/stations.csv', text: '', mode: 'csv' });
      await page.evaluate(() => (window as any).__mock.editorView().focus());
      await wait(200);
      await shot(page, '2c-new-csv-empty', theme, withNew);
      await closePage(page);
    }
  }
} finally {
  if (id) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
