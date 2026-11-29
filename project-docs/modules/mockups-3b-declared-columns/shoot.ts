// 3b mockups v2 (note 89): declared columns, the log lines, and a format kept
// in a module, as the revised docs say (docs/data-import.md "Declaring the
// columns", "How cells are read", "A format in a module", "In the editor",
// "Errors"). Built on v1's script (../mockups-3b-csv-files/shoot.ts): it opens
// a workspace on the dev playground and puts the proposals into the real page.
// Each state is shot light and dark.
//
//   npm run dev:stack   (the dev server and the dev API, built with build:playground:dev)
//   npx tsx project-docs/modules/mockups-3b-declared-columns/shoot.ts
//
// What's real: the workspace (main.pathogen and data/gears.json), the tree,
// tabs and editor components, the editor's theme and highlight colours, its
// error marks (the error highlight's own setErrors), the error panel
// (showSections), and the console (its own logs setter, opened from the
// breadcrumb's Console button). What's made up: the CSV files and the format
// module (the dev API can't hold a CSV yet), their icons, the CSV
// highlighting (v1's proposal A), the hover and completion text, the log
// lines, and the stored main.pathogen, which holds the table inline so the
// preview draws what the import would.

import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'mockups-3b-declared-columns');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// ── The files ──
const CITIES_CSV = `name,x,y,population,capital,postcode
Oslo,60,30,709000,true,0150
Bergen,25,28,286000,false,5003
Tromsø,75,8,77000,false,9008
"Kristiansand, Agder",40,48,116000,false,4611
`;
// A new copy whose header writes Population with a capital.
const CITIES_RENAMED = CITIES_CSV.replace('population', 'Population');
// A new copy with N/A for Tromsø's population.
const CITIES_NA = CITIES_CSV.replace('Tromsø,75,8,77000', 'Tromsø,75,8,N/A');
const GEARS_JSON = `[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 150, "y": 50, "radius": 28, "teeth": 8 }
]
`;
const DRAW = `
define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.capital) {
    circle(city.x, city.y, 7);
  }
}
`;
// Types read from the cells (line 2 is the import).
const MAIN_READ = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv";
${DRAW}`;
// Declared columns; postcode isn't listed, so it's left out.
const COLUMNS_DECLARED = `columns: [
    { key: "name", type: String },
    { key: "x", type: Number },
    { key: "y", type: Number },
    { key: "population", type: Integer },
    { key: "capital", type: Boolean }
  ]`;
const MAIN_DECLARED = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv" with {
  ${COLUMNS_DECLARED}
};
${DRAW}`;
// Typing the declaration: completion after \`columns: \`.
const MAIN_COLUMNS_TYPING = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv" with {
  columns:${' '}
};
${DRAW}`;
// Typing a type: completion after \`type: \`.
const MAIN_TYPE_TYPING = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "x", type: Number },
    { key: "y", type: Number },
    { key: "population", type:${' '}
  ]
};
${DRAW}`;
// Completion after \`city.\`, types read from the cells.
const MAIN_READ_TYPING = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv";

define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.
}
`;
// A format kept in a module, with a misspelled hint on line 4.
const FORMATS = `module;

export const partsFormat = {
  delimeter: ";",
  decimal: ",",
  columns: [
    { key: "part", type: String },
    { key: "price", type: Number },
    { key: "count", type: Integer }
  ]
};
`;
// What the dev API stores: the table inline, so the preview draws.
const MAIN_STORED = `// Cities, from the table in data/cities.csv.
let cities = [
  { name: "Oslo", x: 60, y: 30, population: 709000, capital: true },
  { name: "Bergen", x: 25, y: 28, population: 286000, capital: false },
  { name: "Tromsø", x: 75, y: 8, population: 77000, capital: false },
  { name: "Kristiansand, Agder", x: 40, y: 48, population: 116000, capital: false },
];
${DRAW}`;

// ── Icons: the tree's own wrapper (playground/utils/file-icons.ts) ──
const icon = (body: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
/** CSV and TSV (v1's proposal): a sheet, its header row across the top, three columns under it. */
const CSV_ICON = icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12M15 9v12"/>');

// ── The proposals' words (docs/data-import.md) ──
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const HOVER_DECLARED =
  '<strong>cities</strong> — <em>imported data</em><br><br><code>data/cities.csv</code> · 4 rows: name (String), x (Number), y (Number), population (Integer), capital (Boolean)<br><br>Left out, since columns doesn\'t list it: postcode';
const HOVER_READ =
  '<strong>cities</strong> — <em>imported data</em><br><br><code>data/cities.csv</code> · 4 rows: name (String), x (Number), y (Number), population (Number), capital (Boolean), postcode (String)<br><br>postcode (String): kept as text because line 2 holds 0150, which starts with a zero';
const COLUMN_COMPLETIONS = [
  { label: 'name', detail: 'String' },
  { label: 'x', detail: 'Number' },
  { label: 'y', detail: 'Number' },
  { label: 'population', detail: 'Number' },
  { label: 'capital', detail: 'Boolean' },
  { label: 'postcode', detail: 'String' },
];
const DECLARATION_COMPLETION = [
  { label: '[{ key: "name", type: String }, …]', detail: '6 columns, as read from data/cities.csv', icon: 'snippet' },
];
const TYPE_COMPLETIONS = [
  { label: 'String', detail: 'text, as written', icon: 'type' },
  { label: 'Number', detail: 'a number', icon: 'type' },
  { label: 'Integer', detail: 'a whole number', icon: 'type' },
  { label: 'Boolean', detail: 'true or false', icon: 'type' },
];
const NO_SUCH_COLUMN =
  'the header has no column population. Did you mean Population? Rename the column in the file, or change its key in columns.';
const BAD_CELL = "N/A in population isn't a whole number. Fix the cell, or empty it.";
const FORMAT_MISTAKE =
  "delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.";
const LOG_READ =
  'data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: [{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Number }, { key: "capital", type: Boolean }, { key: "postcode", type: String }] }';
const LOG_LEFT_OUT = "data/cities.csv: postcode isn't in columns, so the rows leave it out.";

// ── In the page: find through shadow roots, and the mock's helpers ──
const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const MOCK = `
window.__mock = {
  // Files in the tree, then the CSV ones given their icon.
  addFiles(files) {
    const tree = __find('file-tree');
    const extra = files.map((f) => ({ path: f.path, kind: f.kind }));
    tree.files = [...tree.files.filter((f) => !extra.some((e) => e.path === f.path)), ...extra];
    this.patchTree(files);
  },
  patchTree(files) {
    const tree = __find('file-tree');
    for (const f of files) {
      if (!f.icon) continue;
      const row = tree.shadowRoot.querySelector('.row[data-path="' + f.path + '"]');
      if (row) row.querySelector('.icon').innerHTML = f.icon;
    }
  },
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
  // v1's proposal A: each cell coloured as Pathogen reads it, the header bold.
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
  setEditor(text, mode, cursor) {
    const pane = __find('code-editor-pane');
    const cm = pane._cmModules;
    const { view, language } = cm;
    let extensions;
    if (mode === 'pathogen') extensions = pane._buildExtensions();
    else {
      extensions = [
        view.lineNumbers(),
        view.highlightActiveLineGutter(),
        view.drawSelection(),
        view.highlightActiveLine(),
        pane._themeCompartment.of(pane._getThemeExtensions()),
        this.csvTokens(language),
        ...(text.length > 0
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
  clearTips() {
    for (const old of this.editorView().dom.querySelectorAll('.mock-tip')) old.remove();
  },
  // An error under its file in the panel, the red dots in the tree.
  showError(file, line, column, message, from, markAt) {
    this.mark([{ line, column: markAt ?? column ?? 1, message }]);
    __find('error-panel').showSections(
      [{ heading: file, file, errors: [{ line, column, text: message, steps: [{ kind: 'imported from', file: from.file, line: from.line }] }] }],
      1,
    );
    __find('file-tree').errors = new Map([
      [file, 'Line ' + line + ': ' + message],
      [from.file, 'Stopped at ' + file + ' line ' + line],
    ]);
  },
  clearErrors() {
    this.mark([]);
    __find('error-panel').showSections([], 0);
    __find('file-tree').errors = new Map();
  },
  // The console, opened by its own button, given a log line from main.pathogen.
  showLog(line, text) {
    const toggle = __find('app-breadcrumb').shadowRoot.querySelector('#console-toggle');
    const pane = __find('console-pane');
    if (!pane.isOpen) toggle.click();
    pane.program = 'main.pathogen';
    pane.logs = [{ line, parts: [{ type: 'string', value: text }] }];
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

interface TreeFile {
  path: string;
  kind: 'data' | 'library' | 'program';
  icon?: string;
}
const CITY_FILES: TreeFile[] = [{ path: 'data/cities.csv', kind: 'data', icon: CSV_ICON }];
const FORMAT_FILES: TreeFile[] = [
  { path: 'formats.pathogen', kind: 'library' },
  { path: 'data/parts-2025.csv', kind: 'data', icon: CSV_ICON },
  { path: 'data/parts-2026.csv', kind: 'data', icon: CSV_ICON },
];

/** The workspace with its extra files, and a file open. */
async function showFile(
  page: Page,
  opts: { files: TreeFile[]; open: string; text: string; mode: 'csv' | 'pathogen'; cursor?: number },
): Promise<void> {
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.addFiles(f), opts.files);
  const tabs = [{ path: 'main.pathogen', name: 'main', kind: 'program' }];
  if (opts.open !== 'main.pathogen') {
    const file = opts.files.find((f) => f.path === opts.open);
    const base = opts.open.slice(opts.open.lastIndexOf('/') + 1);
    tabs.push({ path: opts.open, name: file?.kind === 'data' ? base : base.replace(/\.pathogen$/, ''), kind: file?.kind ?? 'data' });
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
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), opts.files);
  await wait(300);
}

async function shot(page: Page, name: string, theme: string, files: TreeFile[]): Promise<void> {
  // The tree redraws on its own now and then: its CSV icons go back on first.
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), files);
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

/** A completion list at `at`, drawn as the editor's own. */
async function completion(page: Page, items: { label: string; detail: string; icon?: string }[], at: number): Promise<void> {
  const html = items
    .map(
      (c, i) =>
        `<li role="option"${i === 0 ? ' aria-selected="true"' : ''}><div class="cm-completionIcon cm-completionIcon-${c.icon ?? 'property'}" aria-hidden="true"></div><span class="cm-completionLabel">${esc(c.label)}</span><span class="cm-completionDetail">${esc(c.detail)}</span></li>`,
    )
    .join('');
  await page.evaluate(
    (h: string, pos: number) =>
      (window as any).__mock.tooltip('cm-tooltip-autocomplete', `<ul role="listbox" aria-expanded="true">${h}</ul>`, pos, {
        above: false,
        dx: -22,
      }),
    html,
    at,
  );
  await wait(200);
}

/** A hover box at `at`. */
async function hover(page: Page, html: string, at: number, maxWidth = 560): Promise<void> {
  await page.evaluate(
    (h: string, pos: number, w: number) =>
      (window as any).__mock.tooltip('cm-tooltip-hover', `<div class="cm-hover-tooltip">${h}</div>`, pos, { above: false, maxWidth: w }),
    html,
    at,
    maxWidth,
  );
  await wait(200);
}

/** Type into main.pathogen: the text, the cursor at the end of `after`, the editor focused. */
async function typing(page: Page, text: string, after: string): Promise<number> {
  const found = text.indexOf(after);
  if (found < 0) throw new Error(`typing: ${JSON.stringify(after)} isn't in the text`);
  const cursor = found + after.length;
  await page.evaluate(
    (t: string, at: number) => {
      (window as any).__mock.setEditor(t, 'pathogen', at);
      (window as any).__mock.editorView().focus();
    },
    text,
    cursor,
  );
  await wait(200);
  return cursor;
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
    // main.pathogen: hover, completion and the console.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);

      // 5a. Declared columns: hover on the name names each type, and what was left out.
      await showFile(page, { files: CITY_FILES, open: 'main.pathogen', text: MAIN_DECLARED, mode: 'pathogen' });
      await hover(page, HOVER_DECLARED, MAIN_DECLARED.indexOf('import cities') + 'import '.length);
      await shot(page, '5a-declared-hover', theme, CITY_FILES);

      // 5b. After `columns: `, completion offers the whole list as read from the file.
      await completion(page, DECLARATION_COMPLETION, await typing(page, MAIN_COLUMNS_TYPING, 'columns: '));
      await shot(page, '5b-columns-completion', theme, CITY_FILES);

      // 5c. After `type: `, the four types.
      await completion(page, TYPE_COMPLETIONS, await typing(page, MAIN_TYPE_TYPING, '"population", type: '));
      await shot(page, '5c-type-completion', theme, CITY_FILES);

      // 6a. Types read from the cells: hover names them as you'd declare them.
      await page.evaluate(() => (window as any).__mock.clearTips());
      await showFile(page, { files: CITY_FILES, open: 'main.pathogen', text: MAIN_READ, mode: 'pathogen' });
      await hover(page, HOVER_READ, MAIN_READ.indexOf('import cities') + 'import '.length);
      await shot(page, '6a-read-hover', theme, CITY_FILES);

      // 6b. Completion after `city.`, with the same type names.
      await completion(page, COLUMN_COMPLETIONS, await typing(page, MAIN_READ_TYPING, 'if (city.'));
      await shot(page, '6b-read-completion', theme, CITY_FILES);

      // 5f. Types read from the cells: the console's log line, a declaration to paste.
      await page.evaluate(() => (window as any).__mock.clearTips());
      await showFile(page, { files: CITY_FILES, open: 'main.pathogen', text: MAIN_READ, mode: 'pathogen' });
      await page.evaluate((text: string) => (window as any).__mock.showLog(2, text), LOG_READ);
      await wait(400);
      await shot(page, '5f-log-types-read', theme, CITY_FILES);

      // 5g. Declared columns that leave postcode out: the console names it.
      await showFile(page, { files: CITY_FILES, open: 'main.pathogen', text: MAIN_DECLARED, mode: 'pathogen' });
      await page.evaluate((text: string) => (window as any).__mock.showLog(2, text), LOG_LEFT_OUT);
      await wait(400);
      await shot(page, '5g-log-left-out', theme, CITY_FILES);
      await closePage(page);
    }

    // The data file against the declaration: two errors.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);

      // 5d. A new copy whose header writes Population: the import stops at line 1.
      await showFile(page, { files: CITY_FILES, open: 'data/cities.csv', text: CITIES_RENAMED, mode: 'csv' });
      // The message names line 1; the mark sits on the near match, Population.
      await page.evaluate(
        (message: string, at: number) =>
          (window as any).__mock.showError('data/cities.csv', 1, null, message, { file: 'main.pathogen', line: 2 }, at),
        NO_SUCH_COLUMN,
        CITIES_RENAMED.indexOf('Population') + 1,
      );
      await wait(300);
      await shot(page, '5d-missing-column', theme, CITY_FILES);

      // 5e. N/A in an Integer column: the import stops at the cell.
      await showFile(page, { files: CITY_FILES, open: 'data/cities.csv', text: CITIES_NA, mode: 'csv' });
      const lineText = CITIES_NA.split('\n')[3];
      const column = lineText.indexOf('N/A') + 1;
      await page.evaluate(
        (message: string, col: number) =>
          (window as any).__mock.showError('data/cities.csv', 4, col, message, { file: 'main.pathogen', line: 2 }),
        BAD_CELL,
        column,
      );
      await wait(300);
      await shot(page, '5e-bad-cell', theme, CITY_FILES);
      await closePage(page);
    }

    // 5h. A format kept in a module, with a misspelled hint: marked in the module, under it in the panel.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await showFile(page, { files: FORMAT_FILES, open: 'formats.pathogen', text: FORMATS, mode: 'pathogen' });
      await page.evaluate(
        (message: string) => (window as any).__mock.showError('formats.pathogen', 4, 3, message, { file: 'main.pathogen', line: 2 }),
        FORMAT_MISTAKE,
      );
      await hover(page, esc(FORMAT_MISTAKE), FORMATS.indexOf('delimeter'), 520);
      await shot(page, '5h-format-mistake', theme, FORMAT_FILES);
      await closePage(page);
    }
  }
} finally {
  if (id) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
