// "Drawing only" in the Export dialog (docs/exporting.md "Drawing only"), and an export of a
// drawing whose ViewBox doesn't start at 0 0: the checks, and the screenshots, light and dark.
//
// On the dev stack, as a throwaway owner (a session in the local D1), the way
// project-docs/modules-articles/b5/shoot-box.ts does it. Two workspaces:
//   A  "Desk box": the sample website/blog/samples/post68/04-box, a laser-cut box on two
//      layers, cut and etch (one per theme)
//   B  "Origin check": origin.pathogen, beside this script: ViewBox(-100, -50, 200, 100) with
//      a rectangle 180 by 80 centred on 0 0 and a vertical line through 0
// The Export dialog is opened from the breadcrumb's "More actions" menu. The operating
// system's save dialog can't be answered by a headless browser, so window.showSaveFilePicker
// is replaced with one that keeps what the Download button writes; everything before it is
// the dialog's own code.
//
// The checks (all in the light theme; A, C, D and the dialog's preview of B again in dark):
//   A  the dialog as it opens          H  PNG and PDF
//   B  the default download            I  kept for the workspace, until the page reloads
//   C  the box checked                 J  a layer hidden in the inspector
//   D  the drawing-only download       L  no page error, no console error
//   E  the same drawing from the CLI   M  workspace B: preview, SVG, PNG, PDF, legend, grid,
//   F  the legend                         snapshot, thumbnail, crop dialog
//   G  the grid                        N  the settings start again in another workspace
//
// The screenshots, in screens/, each light and dark: 1-opens, 2-drawing-only, 3-advanced,
// 4-png, origin-export (the whole window, 1280 by 860 at 1.5) and 5-row (the open Advanced
// section, at 2). Light only: origin-preview, origin-crop, origin-snapshot.
// The results: verify-results.json. The files downloaded: tmp/export-drawing-only/.
//
//   npm run dev:stack
//   npx tsx project-docs/export-drawing-only/verify-drawing-only.ts

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLE_PATH = 'website/blog/samples/post68/04-box';
const SAMPLE = join(ROOT, ...SAMPLE_PATH.split('/'));
const HERE = join(ROOT, 'project-docs', 'export-drawing-only');
const SCREENS = join(HERE, 'screens');
const SCRATCH = join(ROOT, 'tmp', 'export-drawing-only');
const CLI_FILE = 'tmp/export-drawing-only/cli.svg';
const ORIGIN_FILE = 'project-docs/export-drawing-only/origin.pathogen';
const ORIGIN_CLI = 'tmp/export-drawing-only/origin-cli.svg';
// The default download as it was before the ViewBox fix, kept from the run before this one.
const BASELINE = join(SCRATCH, 'default-before-origin-fix.svg');
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Desk box';
const MAIN = 'main.pathogen';
const TEXTS = [MAIN, 'parts/joints.pathogen', 'data/materials.csv'];
const FILES: Record<string, string> = Object.fromEntries(TEXTS.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
const LAYERS = ['cut', 'etch'];
const BRAND = 'pathogen.studio';
// Workspace B: its ViewBox, and the rectangle its program draws.
const ORIGIN_VIEWBOX = '-100 -50 200 100';
const RECT = [-90, -40, 90, 40];

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// --- The checks ---

interface Check {
  theme: string;
  name: string;
  pass: boolean;
  seen: string;
}
const checks: Check[] = [];
const notes: { name: string; seen: string }[] = [];
const facts: Record<string, unknown> = {};
function check(theme: string, name: string, pass: boolean, seen: unknown): boolean {
  const text = typeof seen === 'string' ? seen : JSON.stringify(seen);
  checks.push({ theme, name, pass, seen: text });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${theme}  ${name}  |  ${text.length > 500 ? `${text.slice(0, 500)}…` : text}`);
  return pass;
}
/** Something recorded for the report that is not a check. */
function note(name: string, seen: unknown): void {
  const text = typeof seen === 'string' ? seen : JSON.stringify(seen);
  notes.push({ name, seen: text });
  console.log(`NOTE  ${name}  |  ${text.length > 700 ? `${text.slice(0, 700)}…` : text}`);
}

// --- The account and the workspaces ---

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `dro-${tag}`, token: `dro-${randomUUID()}`, handle: `dro${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}
async function apiBytes(path: string): Promise<{ status: number; type: string; bytes: Buffer }> {
  const res = await fetch(`${API}${path}`, { headers: { Cookie: `pathogen_session=${OWNER.token}` } });
  return { status: res.status, type: res.headers.get('content-type') ?? '', bytes: Buffer.from(await res.arrayBuffer()) };
}

interface Workspace {
  id: string;
  path: string;
  url: string;
}
async function makeWorkspace(name: string, files: Record<string, string>, made: string[]): Promise<Workspace> {
  const texts = Object.fromEntries(Object.entries(files).map(([path, text]) => [path, { text }]));
  const created = await api('POST', '/workspace', { name, files: texts, folders: [], entryPoints: [MAIN] });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);
  const path = `/workspace/${created.slug as string}--${id}`;
  return { id, path, url: `${APP}${path}` };
}

// --- The page ---

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();
  window.__box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  window.__inspector = () => window.__deep('inspector-panel');
  window.__modal = () => window.__deep('export-modal');
  // Displayed, with a height, and not inside a closed <details> (whose rows keep their boxes).
  window.__shown = (el) => !!el && el.checkVisibility() && el.getBoundingClientRect().height > 0;`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000, every = 150): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(every);
  }
  throw new Error(`timed out: ${src.slice(0, 160)}`);
}
const store = (key: string): string => `(await import('/state/store.js')).store.get('${key}')`;

/** A real click at the middle of an element, scrolled into its panel first if it's out of it. */
async function click(page: Page, src: string): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null;
     el.scrollIntoView({ block: 'nearest' });
     const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.click(rect.x, rect.y);
}

/** Another agent may be building while this runs: a page that fails to load is tried again. */
async function go(page: Page, url: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 45_000 });
      if (res && res.status() < 400) return;
      throw new Error(`${url} answered ${res?.status() ?? 'nothing'}`);
    } catch (err) {
      if (attempt === 3) throw err;
      console.log(`${url} didn't load (${(err as Error).message}); trying again`);
      await pause(4000);
    }
  }
}

interface Troubles {
  pageErrors: string[];
  consoleErrors: string[];
  consoleWarnings: string[];
  failedResponses: string[];
  dialogs: string[];
}
const noTroubles = (): Troubles => ({ pageErrors: [], consoleErrors: [], consoleWarnings: [], failedResponses: [], dialogs: [] });
const hideHandle = (text: string): string => text.split(OWNER.handle).join('<handle>');

async function newPage(browser: Browser, theme: string, troubles: Troubles): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => {
    troubles.dialogs.push(`${d.type()}: ${d.message()}`);
    void d.accept();
  });
  page.on('pageerror', (e) => troubles.pageErrors.push(hideHandle(String(e))));
  page.on('console', (m) => {
    if (m.type() === 'error') troubles.consoleErrors.push(hideHandle(`${m.text().slice(0, 400)}${m.location()?.url ? ` (${m.location().url})` : ''}`));
    if (m.type() === 'warn') troubles.consoleWarnings.push(hideHandle(m.text().slice(0, 400)));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) troubles.failedResponses.push(`${r.status()} ${r.request().method()} ${hideHandle(r.url())}`);
  });
  // The preview's frame runs this too, and has no localStorage.
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  return page;
}

/** The workspace's program drawn: its layers in the preview, the first of them by name. */
async function waitDrawn(page: Page, id: string, layers: string[]): Promise<void> {
  await poll(page, `return __deep('app-breadcrumb') && __deep('svg-preview-pane') ? 1 : null;`);
  await poll(page, `return ${store('workspaceId')} === ${JSON.stringify(id)} && ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await poll(
    page,
    `const doc = __deep('svg-preview-pane')._iframeDoc; const svg = doc && doc.getElementById('preview');
     const names = svg ? [...svg.querySelectorAll('[data-layer-name]')].map((el) => el.getAttribute('data-layer-name')) : [];
     return names.join(',') === ${JSON.stringify(layers.join(','))} ? 1 : null;`,
    60_000,
  );
  await pause(1200);
}
/** The workspace loaded, drawn, its inspector shut, and the save dialog replaced. */
async function openWorkspace(page: Page, workspace: Workspace, layers: string[]): Promise<void> {
  await go(page, workspace.url);
  await waitDrawn(page, workspace.id, layers);
  if (await ev<boolean>(page, `return !!${store('inspectorOpen')};`)) {
    await click(page, `__inspector().shadowRoot.querySelector('.close-btn')`);
    await poll(page, `return !${store('inspectorOpen')} ? 1 : null;`);
  }
  // The operating system's save dialog can't be answered here: keep what the button writes
  // (an SVG as its text, a PNG or a PDF as base64).
  await ev(
    page,
    `window.__saved = [];
     window.showSaveFilePicker = async (opts) => ({
       createWritable: async () => ({
         write: async (blob) => {
           const entry = { name: opts.suggestedName, type: blob.type, size: blob.size, text: '', b64: '' };
           if (blob.type.includes('svg')) entry.text = await blob.text();
           else {
             const bytes = new Uint8Array(await blob.arrayBuffer()); let s = '';
             for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
             entry.b64 = btoa(s);
           }
           window.__saved.push(entry);
         },
         close: async () => {},
       }),
     });
     return 1;`,
  );
}
/** To another page of the app without loading it again: the address changed, and the router told, as Back and Forward tell it. */
async function navigateInApp(page: Page, path: string): Promise<void> {
  await ev(page, `history.pushState(null, '', ${JSON.stringify(path)}); window.dispatchEvent(new PopStateEvent('popstate')); return 1;`);
}

// --- The dialog ---

const M = `__modal().shadowRoot`;
const mq = (sel: string): string => `${M}.querySelector('${sel}')`;
const CRUMB = `__deep('app-breadcrumb').shadowRoot`;

async function openMenu(page: Page, action: string): Promise<{ disabled: boolean; words: string }> {
  await click(page, `${CRUMB}.querySelector('.menu-btn')`);
  const item = `${CRUMB}.querySelector('.menu-dropdown [data-action="${action}"]')`;
  await poll(page, `const b = ${item}; return b && b.getBoundingClientRect().width ? 1 : null;`);
  return ev<{ disabled: boolean; words: string }>(page, `return { disabled: ${item}.disabled, words: __flat(${item}) };`);
}
async function openExport(page: Page): Promise<void> {
  await openMenu(page, 'export');
  await click(page, `${CRUMB}.querySelector('.menu-dropdown [data-action="export"]')`);
  await poll(page, `return __modal().classList.contains('open') && ${mq('.preview-area svg')} ? 1 : null;`);
  await pause(600);
}
async function closeExport(page: Page): Promise<void> {
  await click(page, mq('.cancel-btn'));
  await poll(page, `return !__modal().classList.contains('open') ? 1 : null;`);
  await pause(300);
}

interface GridSeen {
  styleDisplay: string;
  computedDisplay: string;
  fill: string | null;
  x: string | null;
  y: string | null;
  width: string | null;
  height: string | null;
  box: number[];
}
interface DialogState {
  theme: string | null;
  open: boolean;
  title: string;
  format: string;
  advancedOpen: boolean;
  checkbox: boolean;
  checked: boolean;
  label: string;
  note: string;
  row: boolean;
  rowHidden: boolean | null;
  noteShown: boolean;
  noteHidden: boolean | null;
  describedBy: string | null;
  describedByWords: string | null;
  gridDescribedBy: string | null;
  gridDescribedByWords: string | null;
  legendRow: boolean;
  legendNote: boolean;
  legendSettings: boolean;
  legendSwitch: string | null;
  transparent: boolean;
  viewBox: string | null;
  zoom: number | null;
  watermark: boolean;
  watermarkWords: string;
  watermarkBox: number[] | null;
  watermarkText: string;
  previewBox: number[] | null;
  legend: boolean;
  legendTransform: string | null;
  bg: boolean;
  bgFill: string | null;
  grid: GridSeen | null;
  patterns: string[];
  gridDisabled: boolean;
  gridChecked: boolean;
  gridNote: boolean;
  gridNoteWords: string;
  button: string;
  status: string;
  layers: string[];
}
async function read(page: Page): Promise<DialogState> {
  return ev<DialogState>(
    page,
    `const root = ${M}; const svg = root.querySelector('.preview-area svg');
     const q = (sel) => root.querySelector(sel);
     const mark = svg ? svg.querySelector('#pathogen-watermark') : null;
     const markText = mark ? mark.querySelector('text') : null;
     const legend = svg ? svg.querySelector('#pathogen-legend') : null;
     const bg = svg ? svg.querySelector('#preview-bg') : null;
     const grid = svg ? svg.querySelector('#preview-grid') : null;
     const box = q('#svg-drawing-only'); const gridBox = q('#export-grid-enabled');
     const named = (el) => { const id = el ? el.getAttribute('aria-describedby') : null; const target = id ? root.getElementById(id) : null; return target ? __flat(target) : null; };
     return {
       theme: document.documentElement.getAttribute('data-theme'),
       open: __modal().classList.contains('open'),
       title: __flat(q('.form-header h2')),
       format: [...root.querySelectorAll('.format-toggle button')].filter((b) => b.classList.contains('active')).map((b) => b.dataset.format).join(','),
       advancedOpen: !!q('details.advanced-settings') && q('details.advanced-settings').open,
       checkbox: !!box,
       checked: !!box && box.checked,
       label: __flat(q('label[for="svg-drawing-only"]')),
       note: __flat(q('#svg-drawing-only-note')),
       // Shown: displayed and with a height, which a closed section's rows don't have.
       row: __shown(q('#svg-drawing-only-row')),
       rowHidden: q('#svg-drawing-only-row') ? q('#svg-drawing-only-row').hidden : null,
       noteShown: __shown(q('#svg-drawing-only-note')),
       noteHidden: q('#svg-drawing-only-note') ? q('#svg-drawing-only-note').hidden : null,
       // What each box names as its description, and that element's words (null: no element has the id).
       describedBy: box ? box.getAttribute('aria-describedby') : null,
       describedByWords: named(box),
       gridDescribedBy: gridBox ? gridBox.getAttribute('aria-describedby') : null,
       gridDescribedByWords: named(gridBox),
       legendRow: __shown(q('.legend-toggle-row')),
       legendNote: __shown(q('#legend-note')),
       legendSettings: __shown(q('.legend-settings')),
       legendSwitch: q('#include-legend') ? q('#include-legend').getAttribute('aria-checked') : null,
       transparent: !!q('#png-transparent') && q('#png-transparent').checked,
       viewBox: svg ? svg.getAttribute('viewBox') : null,
       zoom: __modal()._panZoom ? __modal()._panZoom.getView().zoom : null,
       watermark: !!mark,
       watermarkWords: __flat(mark),
       watermarkBox: mark ? __box(mark) : null,
       watermarkText: markText ? 'x=' + markText.getAttribute('x') + ' y=' + markText.getAttribute('y') + (mark.getAttribute('transform') ? ' in a group with transform=' + mark.getAttribute('transform') : '') : '',
       previewBox: svg ? __box(bg ?? svg) : null,
       legend: !!legend,
       legendTransform: legend ? legend.getAttribute('transform') : null,
       bg: !!bg,
       bgFill: bg ? bg.getAttribute('fill') : null,
       grid: grid ? { styleDisplay: grid.style.display, computedDisplay: getComputedStyle(grid).display, fill: grid.getAttribute('fill'), x: grid.getAttribute('x'), y: grid.getAttribute('y'), width: grid.getAttribute('width'), height: grid.getAttribute('height'), box: __box(grid) } : null,
       patterns: svg ? [...svg.querySelectorAll('pattern')].map((p) => p.getAttribute('id') ?? '(no id)') : [],
       gridDisabled: !!gridBox && gridBox.disabled,
       gridChecked: !!gridBox && gridBox.checked,
       gridNote: __shown(q('#export-grid-note')),
       gridNoteWords: __flat(q('#export-grid-note')),
       button: __flat(q('.download-btn')),
       status: __flat(q('.export-status')),
       layers: svg ? [...svg.querySelectorAll('[data-layer-name]')].map((el) => el.getAttribute('data-layer-name') + (el.getAttribute('style') ? ' [style ' + el.getAttribute('style') + ']' : '')) : [],
     };`,
  );
}
const gridShows = (s: DialogState): boolean => !!s.grid && s.grid.computedDisplay !== 'none';

/** The Advanced section opened or closed with its summary, as a person does it. */
async function setAdvanced(page: Page, want: boolean): Promise<void> {
  if ((await ev<boolean>(page, `return ${mq('details.advanced-settings')}.open;`)) !== want) await click(page, mq('details.advanced-settings > summary'));
  await pause(350);
}
/** Drawing only is in the Advanced section: opened first, then the box. */
async function setDrawingOnly(page: Page, want: boolean): Promise<void> {
  await setAdvanced(page, true);
  if ((await ev<boolean>(page, `return ${mq('#svg-drawing-only')}.checked;`)) !== want) await click(page, mq('#svg-drawing-only'));
  await pause(450);
}
async function setFormat(page: Page, format: string): Promise<void> {
  await click(page, mq(`.format-toggle button[data-format="${format}"]`));
  await pause(450);
}
async function setLegend(page: Page, want: boolean): Promise<void> {
  if ((await ev<string>(page, `return ${mq('#include-legend')}.getAttribute('aria-checked');`)) !== String(want)) await click(page, mq('#include-legend'));
  await pause(600);
}
async function setGrid(page: Page, want: boolean): Promise<void> {
  await setAdvanced(page, true);
  if ((await ev<boolean>(page, `return ${mq('#export-grid-enabled')}.checked;`)) !== want) await click(page, mq('#export-grid-enabled'));
  await pause(600);
}
async function setBox(page: Page, sel: string, want: boolean): Promise<void> {
  if ((await ev<boolean>(page, `return ${mq(sel)}.checked;`)) !== want) await click(page, mq(sel));
  await pause(350);
}
async function choose(page: Page, sel: string, value: string): Promise<void> {
  await ev(page, `const el = ${mq(sel)}; el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  await pause(350);
}

interface Saved {
  name: string;
  type: string;
  size: number;
  text: string;
  b64: string;
}
/** The Download button, pressed; what it wrote, and what the dialog said under its settings. */
async function download(page: Page): Promise<{ saved: Saved; status: string }> {
  const n = (await ev<number>(page, `return (window.__saved ?? []).length;`)) + 1;
  await click(page, mq('.download-btn'));
  // Done when the button is back: a file was written, or the dialog says why not.
  await pause(250);
  await poll(page, `return !${mq('.download-btn')}.disabled ? 1 : null;`, 120_000);
  await pause(300);
  const got = await ev<{ count: number; status: string; error: boolean }>(
    page,
    `return { count: (window.__saved ?? []).length, status: __flat(${mq('.export-status')}), error: ${mq('.export-status')}.classList.contains('error') };`,
  );
  if (got.count < n) throw new Error(`the Download button wrote nothing; the dialog says: ${got.status}`);
  const saved = await ev<Saved>(page, `return window.__saved[${n - 1}];`);
  return { saved, status: got.status };
}

// --- An SVG file, read ---

interface Outline {
  depth: number;
  tag: string;
  attrs: string;
  text: string;
}
interface Described {
  parseError: string;
  rootTag: string;
  rootNamespace: string | null;
  rootAttrs: Record<string, string>;
  children: { tag: string; id: string | null; layer: string | null }[];
  outline: Outline[];
  counts: Record<string, number>;
  dataHas: string[];
  dataAttrs: string[];
  layers: { tag: string; parent: string; attrs: Record<string, string> }[];
  comments: string[];
}
const put = async (page: Page, text: string): Promise<void> => {
  await page.evaluate((t: string) => {
    (window as unknown as { __text: string }).__text = t;
  }, text);
};
/** Every element of an SVG file, in order, and what the checks ask of it. Parsed by the browser. */
async function describe(page: Page, text: string): Promise<Described> {
  await put(page, text);
  return ev<Described>(
    page,
    `const doc = new DOMParser().parseFromString(window.__text, 'image/svg+xml');
     const failed = doc.querySelector('parsererror');
     const short = (v) => (v.length > 90 ? v.slice(0, 60) + '… (' + v.length + ' characters)' : v);
     const outline = []; const counts = {}; const dataHas = []; const dataAttrs = new Set();
     const walk = (el, depth) => {
       const own = [...el.childNodes].filter((n) => n.nodeType === 3 || n.nodeType === 4).map((n) => n.nodeValue).join('').replace(/\\s+/g, ' ').trim();
       outline.push({ depth, tag: el.tagName, attrs: [...el.attributes].map((a) => a.name + '="' + short(a.value) + '"').join(' '), text: own.length > 140 ? own.slice(0, 140) + '… (' + own.length + ' characters)' : own });
       counts[el.tagName] = (counts[el.tagName] ?? 0) + 1;
       for (const a of el.attributes) if (a.name.startsWith('data-has-')) dataHas.push(el.tagName + ' ' + a.name);
       for (const a of el.attributes) if (a.name.startsWith('data-')) dataAttrs.add(a.name);
       for (const child of el.children) walk(child, depth + 1);
     };
     const root = doc.documentElement;
     walk(root, 0);
     const attrsOf = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
     const comments = []; const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT);
     while (walker.nextNode()) comments.push(short(walker.currentNode.nodeValue.replace(/\\s+/g, ' ').trim()));
     return {
       parseError: failed ? __flat(failed).slice(0, 200) : '',
       rootTag: root.tagName,
       rootNamespace: root.namespaceURI,
       rootAttrs: attrsOf(root),
       children: [...root.children].map((c) => ({ tag: c.tagName, id: c.getAttribute('id'), layer: c.getAttribute('data-layer-name') })),
       outline, counts, dataHas, dataAttrs: [...dataAttrs],
       layers: [...doc.querySelectorAll('[data-layer-name]')].map((el) => ({ tag: el.tagName, parent: el.parentElement.tagName + (el.parentElement.getAttribute('id') ? '#' + el.parentElement.getAttribute('id') : ''), attrs: attrsOf(el) })),
       comments,
     };`,
  );
}
const outlineLines = (outline: Outline[]): string[] =>
  outline.map((o) => `${'  '.repeat(o.depth)}<${o.tag}${o.attrs ? ` ${o.attrs}` : ''}>${o.text ? ` ${o.text}` : ''}`);
const childLine = (d: Described): string => d.children.map((c) => `${c.tag}${c.id ? `#${c.id}` : ''}${c.layer ? `[layer ${c.layer}]` : ''}`).join(' ');
const layerLine = (d: Described): string =>
  d.layers.map((l) => `${l.tag} in ${l.parent}: id=${l.attrs.id ?? '(none)'} data-layer-name=${l.attrs['data-layer-name']}`).join('; ');
const brief = (v: string | undefined): string => (v === undefined ? '(absent)' : v.length > 60 ? `${v.slice(0, 40)}… (${v.length} characters)` : JSON.stringify(v));

/** Two files' roots and layers, compared: what differs in what's checked, and what else differs. */
function compare(ours: Described, cli: Described, layers: string[]): { differences: string[]; others: string[]; missing: string[] } {
  const differences: string[] = [];
  const others: string[] = [];
  const missing: string[] = [];
  for (const key of ['viewBox', 'width', 'height']) {
    if (ours.rootAttrs[key] !== cli.rootAttrs[key]) differences.push(`svg ${key}: dialog ${JSON.stringify(ours.rootAttrs[key])}, CLI ${JSON.stringify(cli.rootAttrs[key])}`);
  }
  for (const key of new Set([...Object.keys(ours.rootAttrs), ...Object.keys(cli.rootAttrs)])) {
    if (['viewBox', 'width', 'height'].includes(key)) continue;
    if (ours.rootAttrs[key] !== cli.rootAttrs[key]) others.push(`svg ${key}: dialog ${brief(ours.rootAttrs[key])}, CLI ${brief(cli.rootAttrs[key])}`);
  }
  for (const layer of layers) {
    const mine = ours.layers.find((l) => l.attrs['data-layer-name'] === layer);
    const theirs = cli.layers.find((l) => l.attrs['data-layer-name'] === layer) ?? cli.layers.find((l) => l.attrs.id === layer);
    if (!mine || !theirs) {
      missing.push(`${layer}: dialog ${mine ? 'has it' : 'has none'}, CLI ${theirs ? 'has it' : 'has none'}`);
      continue;
    }
    if (mine.attrs.d !== theirs.attrs.d) {
      const x = mine.attrs.d ?? '';
      const y = theirs.attrs.d ?? '';
      let at = 0;
      while (at < x.length && at < y.length && x[at] === y[at]) at += 1;
      differences.push(`${layer} d: dialog ${x.length} characters, CLI ${y.length}; first difference at ${at}: dialog "${x.slice(at, at + 40)}", CLI "${y.slice(at, at + 40)}"`);
    }
    for (const key of ['fill', 'stroke', 'stroke-width']) {
      if (mine.attrs[key] !== theirs.attrs[key]) differences.push(`${layer} ${key}: dialog ${brief(mine.attrs[key])}, CLI ${brief(theirs.attrs[key])}`);
    }
    if (mine.tag !== theirs.tag) others.push(`${layer}: dialog <${mine.tag}>, CLI <${theirs.tag}>`);
    for (const key of new Set([...Object.keys(mine.attrs), ...Object.keys(theirs.attrs)])) {
      if (['d', 'fill', 'stroke', 'stroke-width'].includes(key)) continue;
      if (mine.attrs[key] !== theirs.attrs[key]) others.push(`${layer} ${key}: dialog ${brief(mine.attrs[key])}, CLI ${brief(theirs.attrs[key])}`);
    }
  }
  return { differences, others, missing };
}

// --- Where workspace B's rectangle lands ---

interface Placed {
  viewBox: string | null;
  width: string | null;
  height: string | null;
  overflow: string;
  svgBox: number[];
  clipBox: number[];
  corners: number[][];
  bg: Record<string, string> | null;
  transforms: string[];
  d: string;
}
/** Where the rectangle's two corners land on screen, against the <svg>'s own box and what clips it. */
const PLACED = `
  const placed = (svg, clip, view) => {
    const el = svg.querySelector('[data-layer-name="marks"]');
    const m = el.getScreenCTM();
    const at = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(m); return [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10]; };
    const s = svg.getBoundingClientRect();
    const bg = svg.querySelector('#preview-bg');
    const transforms = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentNode) if (n.getAttribute('transform')) transforms.push(n.tagName + (n.id ? '#' + n.id : '') + ' transform="' + n.getAttribute('transform') + '"');
    const r = (v) => Math.round(v * 10) / 10;
    return {
      viewBox: svg.getAttribute('viewBox'), width: svg.getAttribute('width'), height: svg.getAttribute('height'),
      overflow: view.getComputedStyle(svg).overflow,
      svgBox: [r(s.left), r(s.top), r(s.right), r(s.bottom)],
      clipBox: clip.map(r),
      corners: [at(${RECT[0]}, ${RECT[1]}), at(${RECT[2]}, ${RECT[3]})],
      bg: bg ? Object.fromEntries([...bg.attributes].map((a) => [a.name, a.value])) : null,
      transforms,
      d: el.getAttribute('d') ?? '',
    };
  };`;
function wholeShown(p: Placed): boolean {
  const inside = (box: number[]): boolean => p.corners.every(([x, y]) => x >= box[0] - 0.6 && x <= box[2] + 0.6 && y >= box[1] - 0.6 && y <= box[3] + 0.6);
  return p.overflow === 'visible' ? inside(p.clipBox) : inside(p.svgBox) && inside(p.clipBox);
}
/** Said plainly: the whole rectangle, or cut. */
const shows = (p: Placed): string =>
  `${wholeShown(p) ? 'shows the whole rectangle' : 'CUTS the rectangle'}: its corners land at ${p.corners.map((c) => c.join(',')).join(' and ')}; the <svg> covers ${p.svgBox.join(',')} (overflow ${p.overflow}), inside ${p.clipBox.join(',')}`;
/** A downloaded file drawn in a frame of its own: its root, its background rectangle, and where the rectangle lands. */
async function fileDrawn(page: Page, text: string): Promise<Placed> {
  await put(page, text);
  return ev<Placed>(
    page,
    `${PLACED}
     const frame = document.createElement('iframe');
     frame.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:420px;opacity:0;pointer-events:none;border:0;';
     const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
     frame.srcdoc = '<!doctype html><body style="margin:0">' + window.__text.replace(/^<\\?xml[^>]*\\?>\\s*/, '');
     document.body.appendChild(frame);
     await loaded;
     try {
       const doc = frame.contentDocument; const svg = doc.querySelector('svg');
       return placed(svg, [0, 0, frame.contentWindow.innerWidth, frame.contentWindow.innerHeight], frame.contentWindow);
     } finally { frame.remove(); }`,
  );
}

interface Pixels {
  width: number;
  height: number;
  blueBox: number[] | null;
  blueCount: number;
  rows: Record<string, number[]>;
  cols: Record<string, number[]>;
  corner: number[];
}
/** A PNG's size and where its blue (the stroke, #228be6) is: over the whole image, and along the rows and columns asked for. */
async function pixels(page: Page, b64: string, rows: number[], cols: number[]): Promise<Pixels> {
  await put(page, b64);
  return ev<Pixels>(
    page,
    `const bytes = Uint8Array.from(atob(window.__text), (c) => c.charCodeAt(0));
     const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
     const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
     const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bitmap, 0, 0);
     const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
     const blue = (x, y) => { const i = (y * canvas.width + x) * 4; return data[i + 3] > 40 && data[i + 2] - data[i] > 40 && data[i + 2] > data[i + 1]; };
     let box = null; let count = 0;
     for (let y = 0; y < canvas.height; y += 1) for (let x = 0; x < canvas.width; x += 1) if (blue(x, y)) {
       count += 1;
       if (!box) box = [x, y, x, y];
       else { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; }
     }
     const rows = {}; const cols = {};
     for (const y of ${JSON.stringify(rows)}) { rows[y] = []; if (y < canvas.height) for (let x = 0; x < canvas.width; x += 1) if (blue(x, y)) rows[y].push(x); }
     for (const x of ${JSON.stringify(cols)}) { cols[x] = []; if (x < canvas.width) for (let y = 0; y < canvas.height; y += 1) if (blue(x, y)) cols[x].push(y); }
     return { width: canvas.width, height: canvas.height, blueBox: box, blueCount: count, rows, cols, corner: [...data.slice(0, 4)] };`,
  );
}
const near = (found: number[], want: number, by = 1.5): boolean => found.some((v) => Math.abs(v - want) <= by || Math.abs(v + 1 - want) <= by);

// --- The screenshots ---

/** Where the account's name shows through a dialog that covers the window, or in one of its fields: nowhere, or the shot isn't taken. */
async function nameShowing(page: Page, host: string): Promise<string> {
  return ev<string>(
    page,
    `const modal = ${host}; const handle = ${JSON.stringify(OWNER.handle)};
     const walk = (root, out = []) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot, out);
         if (el.children.length === 0 && el.textContent.includes(handle)) out.push(el);
       }
       return out;
     };
     const within = (el) => { for (let n = el; n; n = n.parentNode || n.host) if (n === modal) return true; return false; };
     const topAt = (x, y) => {
       let el = document.elementFromPoint(x, y);
       while (el && el.shadowRoot) { const inner = el.shadowRoot.elementFromPoint(x, y); if (!inner || inner === el) break; el = inner; }
       return el;
     };
     const seen = walk(document)
       .map((el) => el.getBoundingClientRect())
       .filter((r) => r.width && r.height && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)
       .filter((r) => { const top = topAt(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))); return !top || !within(top); })
       .map((r) => Math.round(r.left) + ',' + Math.round(r.top));
     for (const field of modal.shadowRoot.querySelectorAll('input, textarea')) if (String(field.value).includes(handle)) seen.push('a field of the dialog: ' + field.id);
     return seen.join(' ');`,
  );
}
/** The pointer on the dialog's title, so nothing shows a hover, and the form at its top unless told otherwise. */
async function settle(page: Page, top = true): Promise<void> {
  if (top) await ev(page, `${mq('.form-scroll')}.scrollTop = 0; return 1;`);
  const at = await ev<number[]>(page, `return __box(${mq('.form-header h2')});`);
  await page.mouse.move((at[0] + at[2]) / 2, (at[1] + at[3]) / 2);
  await pause(500);
}
/** The whole window with the Export dialog over it. */
async function grab(page: Page, what: string): Promise<Uint8Array> {
  const named = await nameShowing(page, '__modal()');
  if (named) throw new Error(`${what}: the account's name is in the shot, at ${named}`);
  return page.screenshot({ captureBeyondViewport: false });
}
async function shoot(page: Page, theme: string, base: string): Promise<void> {
  writeFileSync(join(SCREENS, `${base}-${theme}.png`), await grab(page, `${theme}: ${base}`));
  console.log(`shot  ${theme}  ${base}`);
}
/** A page of the app from its breadcrumb down: the site's header, above it, names the account. */
async function shootBelowHeader(page: Page, file: string): Promise<void> {
  const top = await ev<number>(page, `const crumb = __deep('app-breadcrumb'); return crumb ? Math.max(0, Math.round(crumb.getBoundingClientRect().top)) : -1;`);
  if (top < 0) throw new Error(`${file}: the page has no breadcrumb to clip from`);
  const named = await ev<string>(
    page,
    `const walk = (root, out = []) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot, out);
         if (el.children.length === 0 && el.textContent.includes(${JSON.stringify(OWNER.handle)})) out.push(el);
       }
       return out;
     };
     return walk(document).map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height && r.bottom > ${top}).map((r) => Math.round(r.left) + ',' + Math.round(r.top)).join(' ');`,
  );
  if (named) throw new Error(`${file}: the account's name is in the shot, at ${named}`);
  writeFileSync(join(SCREENS, file), await page.screenshot({ clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top }, captureBeyondViewport: false }));
  console.log(`shot  ${file} (from ${top} px down)`);
}
/** Which of these are wholly inside the form's scroller. */
async function inView(page: Page, selectors: string[]): Promise<Record<string, boolean>> {
  return ev<Record<string, boolean>>(
    page,
    `const scroll = ${mq('.form-scroll')}.getBoundingClientRect(); const out = {};
     for (const sel of ${JSON.stringify(selectors)}) {
       const el = ${M}.querySelector(sel); const r = el ? el.getBoundingClientRect() : null;
       out[sel] = !!r && r.height > 0 && r.top >= scroll.top - 1 && r.bottom <= scroll.bottom + 1;
     }
     return out;`,
  );
}
/** The open Advanced section alone, at twice the size. */
async function shootSection(page: Page, theme: string): Promise<void> {
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 2 });
  await pause(500);
  await ev(page, `${mq('details.advanced-settings')}.scrollIntoView({ block: 'nearest' }); return 1;`);
  await settle(page, false);
  const clip = await ev<{ x: number; y: number; width: number; height: number }>(
    page,
    `const panel = __box(${mq('.form-panel')}); const d = __box(${mq('details.advanced-settings')});
     return { x: panel[0], y: d[1] - 14, width: panel[2] - panel[0], height: d[3] - d[1] + 28 };`,
  );
  const named = await nameShowing(page, '__modal()');
  if (named) throw new Error(`${theme}: 5-row: the account's name is in the shot, at ${named}`);
  writeFileSync(join(SCREENS, `5-row-${theme}.png`), await page.screenshot({ clip, captureBeyondViewport: false }));
  console.log(`shot  ${theme}  5-row (${clip.width} by ${clip.height} at 2)`);
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
  await pause(500);
}

/** No page error and no console error (the browser's own request for /favicon.ico aside). */
function troubleChecks(theme: string, letter: string, troubles: Troubles): void {
  check(theme, `${letter}1 no page error`, troubles.pageErrors.length === 0, troubles.pageErrors.length ? troubles.pageErrors.join(' | ') : 'none');
  // The browser asks for /favicon.ico on its own, once, and the dev site has none: that 404 is
  // recorded and not counted. Every other console error is.
  const ownFavicon = (text: string): boolean => text.startsWith('Failed to load resource') && text.endsWith(`(${APP}/favicon.ico)`);
  const counted = troubles.consoleErrors.filter((text) => !ownFavicon(text));
  const favicons = troubles.consoleErrors.length - counted.length;
  check(
    theme,
    `${letter}2 no console error (the browser's own request for /favicon.ico aside)`,
    counted.length === 0,
    `${counted.length ? counted.join(' | ') : 'none'}${favicons ? `; not counted: ${favicons} 404 for ${APP}/favicon.ico` : ''}`,
  );
  if (troubles.dialogs.length) note(`${theme} ${letter}: dialogs accepted`, troubles.dialogs.join(' | '));
  const other = troubles.failedResponses.filter((r) => !r.endsWith('/favicon.ico'));
  if (other.length) note(`${theme} ${letter}: answers of 400 or more`, other.join(' | '));
}

// --- The tour of workspace A ---

let drawingOnlyLight: Described | null = null;
let defaultSize = 0;

async function tour(browser: Browser, theme: string, made: string[], b: Workspace): Promise<void> {
  const whole = theme === 'light';
  const a = await makeWorkspace(NAME, FILES, made);
  const troubles = noTroubles();
  const page = await newPage(browser, theme, troubles);
  /** A lettered part: a step that throws is a failed check, and the next part still runs. */
  const part = async (name: string, run: () => Promise<void>): Promise<void> => {
    try {
      await run();
    } catch (err) {
      check(theme, `${name}: the step ran`, false, hideHandle((err as Error).message));
      await page.screenshot({ path: join(SCRATCH, `failed-${theme}-${name.replace(/[^A-Za-z0-9]+/g, '-')}.png`), captureBeyondViewport: false }).catch(() => undefined);
    }
  };

  try {
    await openWorkspace(page, a, LAYERS);
    await openExport(page);

    // A. As the dialog opens: the Advanced section closed, the box in it unchecked.
    const opened = await read(page);
    if (!opened.checkbox) throw new Error(`the dialog has no #svg-drawing-only: the site served isn't the build with Drawing only (${JSON.stringify(opened)})`);
    let advancedOff: Uint8Array | null = null;
    await part('A', async () => {
      check(theme, 'A1 the page is in this theme', opened.theme === theme, `data-theme="${opened.theme}"`);
      check(theme, 'A2 SVG is the format chosen; no .svg-settings block is left', opened.format === 'svg' && !(await ev<boolean>(page, `return !!${mq('.svg-settings')};`)), `format ${opened.format}; title "${opened.title}"; button "${opened.button}"`);
      check(theme, 'A3 on a fresh open the Advanced section is closed and the Drawing only box unchecked', !opened.advancedOpen && !opened.checked && !opened.row, `section open ${opened.advancedOpen}; checked ${opened.checked}; label "${opened.label}"; row showing ${opened.row}`);
      check(theme, 'A4 the note reads', opened.note.length > 0, opened.note);
      check(theme, 'A5 the preview has #pathogen-watermark', opened.watermark, `watermark ${opened.watermark}: "${opened.watermarkWords}" at ${opened.watermarkBox?.join(',')}; the page's rectangle at ${opened.previewBox?.join(',')}`);
      check(theme, 'A6 the Include legend row and its note show', opened.legendRow && opened.legendNote, `legend row ${opened.legendRow}, note ${opened.legendNote}`);
      check(
        theme,
        'A7 the Drawing only box names its note with aria-describedby (an element has that id); Show Grid names none while Drawing only is off',
        opened.describedBy === 'svg-drawing-only-note' && opened.describedByWords !== null && opened.gridDescribedBy === null,
        `#svg-drawing-only aria-describedby="${opened.describedBy}": ${opened.describedByWords === null ? 'no element has that id' : `"${opened.describedByWords.slice(0, 50)}…"`}; #export-grid-enabled aria-describedby: ${opened.gridDescribedBy === null ? 'absent' : `"${opened.gridDescribedBy}"`}`,
      );
      if (whole) facts.note = opened.note;
      // 1. The dialog as it opens: the section closed, the branding line in the page's bottom right corner.
      await settle(page);
      const w = opened.watermarkBox;
      const p = opened.previewBox;
      const inCorner = !!w && !!p && w[2] <= p[2] + 1 && w[3] <= p[3] + 1 && w[0] > (p[0] + p[2]) / 2 && w[1] > (p[1] + p[3]) / 2 && w[3] <= HEIGHT && w[2] <= WIDTH;
      check(theme, '1-opens: the branding line is in the bottom right corner of the page, in the window', inCorner, `the line at ${w?.join(',')}; the page's rectangle at ${p?.join(',')}`);
      await shoot(page, theme, '1-opens');

      // The section opened, the box still off: the close-up, and a shot kept for 3-advanced.
      await setAdvanced(page, true);
      const s = await read(page);
      await settle(page);
      await ev(page, `${mq('details.advanced-settings')}.scrollIntoView({ block: 'nearest' }); return 1;`);
      await pause(200);
      const seen = await inView(page, ['#svg-drawing-only-row', '#svg-drawing-only-note', '#export-grid-enabled', 'details.advanced-settings']);
      check(
        theme,
        '5-row: the section open, the box off: the Drawing only row is first, with its note; Show Grid is enabled, its note hidden; all in view',
        s.advancedOpen && s.row && s.noteShown && !s.checked && !s.gridDisabled && !s.gridNote && Object.values(seen).every(Boolean) &&
          (await ev<boolean>(page, `return ${mq('details.advanced-settings .advanced-body')}.firstElementChild === ${mq('#svg-drawing-only-row')};`)),
        `section open ${s.advancedOpen}; row ${s.row}, note ${s.noteShown}, checked ${s.checked}; grid disabled ${s.gridDisabled}, grid note ${s.gridNote}; in view: ${JSON.stringify(seen)}`,
      );
      advancedOff = await grab(page, `${theme}: 3-advanced (box off)`);
      await shootSection(page, theme);
      await setAdvanced(page, false);
    });

    // B. The default download: nothing changed for it.
    if (whole) {
      await part('B', async () => {
        const got = await download(page);
        writeFileSync(join(SCRATCH, 'default.svg'), got.saved.text);
        const d = await describe(page, got.saved.text);
        defaultSize = got.saved.text.length;
        facts.default = { name: got.saved.name, type: got.saved.type, characters: defaultSize, status: got.status, outline: outlineLines(d.outline) };
        const style = d.outline.find((o) => o.tag === 'style');
        check(theme, 'B1 the default file parses, and has rect#preview-bg', !d.parseError && d.children.some((c) => c.tag === 'rect' && c.id === 'preview-bg'), `${got.saved.name}, ${defaultSize} characters; children: ${childLine(d)}${d.parseError ? `; parse error: ${d.parseError}` : ''}`);
        check(theme, 'B2 it has g#pathogen-watermark, with the branding words', d.children.some((c) => c.tag === 'g' && c.id === 'pathogen-watermark') && got.saved.text.includes(BRAND), `"${BRAND}" in the file: ${got.saved.text.includes(BRAND)}`);
        check(theme, 'B3 it has a <style> with @font-face', !!style && style.text.includes('@font-face'), style ? style.text.slice(0, 120) : 'no <style>');
        check(theme, 'B4 it has g#preview-layers', d.outline.some((o) => o.tag === 'g' && o.attrs.includes('id="preview-layers"')), `counts: ${JSON.stringify(d.counts)}`);
        check(
          theme,
          'B5 its two layer elements carry data-layer-name and no id',
          d.layers.length === 2 && d.layers.every((l, i) => l.attrs['data-layer-name'] === LAYERS[i] && l.attrs.id === undefined),
          layerLine(d),
        );
        // The same bytes as before the ViewBox fix: an ordinary drawing's export didn't change.
        if (existsSync(BASELINE)) {
          const before = readFileSync(BASELINE, 'utf8');
          let at = 0;
          while (at < before.length && at < got.saved.text.length && before[at] === got.saved.text[at]) at += 1;
          check(
            theme,
            'B6 the default file is, character for character, the one downloaded before the ViewBox fix',
            before === got.saved.text,
            before === got.saved.text
              ? `${defaultSize} characters in both (kept as tmp/export-drawing-only/default-before-origin-fix.svg, the second run's file)`
              : `now ${defaultSize} characters, before ${before.length}; first difference at ${at}: now "${got.saved.text.slice(at, at + 60)}", before "${before.slice(at, at + 60)}"`,
          );
        } else {
          check(theme, 'B6 the default file is 21,675 characters, as before the ViewBox fix (no earlier file to compare with)', defaultSize === 21675, `${defaultSize} characters`);
        }
      });
    }

    // C. The box checked (the section opened first).
    await part('C', async () => {
      await setDrawingOnly(page, true);
      const s = await read(page);
      check(theme, 'C1 the section is open and the box checked', s.advancedOpen && s.checked, `section open ${s.advancedOpen}; checked ${s.checked}`);
      check(theme, 'C2 .legend-toggle-row and #legend-note are not displayed', !s.legendRow && !s.legendNote, `legend row shown ${s.legendRow}; note shown ${s.legendNote}`);
      check(theme, 'C3 the preview has no #pathogen-watermark', !s.watermark, `watermark ${s.watermark}`);
      check(theme, 'C4 the preview still has #preview-bg', s.bg, `#preview-bg ${s.bg}, fill ${s.bgFill}`);
      check(theme, 'C5 Show Grid is disabled and unchecked, and its note shows', s.gridDisabled && !s.gridChecked && s.gridNote, `disabled ${s.gridDisabled}, checked ${s.gridChecked}, note shown ${s.gridNote}: "${s.gridNoteWords}"`);
      check(
        theme,
        'C6 while Drawing only is on, Show Grid names its note with aria-describedby (an element has that id); the Drawing only box still names its own',
        s.gridDescribedBy === 'export-grid-note' && s.gridDescribedByWords !== null && s.describedBy === 'svg-drawing-only-note',
        `#export-grid-enabled aria-describedby: ${s.gridDescribedBy === null ? 'absent' : `"${s.gridDescribedBy}"`}${s.gridDescribedBy && s.gridDescribedByWords === null ? ' (no element has that id)' : ''}; #svg-drawing-only aria-describedby="${s.describedBy}"`,
      );
      if (whole) facts.gridNote = s.gridNoteWords;
      // 2. Drawing only on: its row and note in view.
      await settle(page);
      let seen = await inView(page, ['#svg-drawing-only-row', '#svg-drawing-only-note', '#export-grid-enabled', '#export-grid-note']);
      if (!seen['#svg-drawing-only-row'] || !seen['#svg-drawing-only-note']) {
        await ev(page, `${mq('#svg-drawing-only-note')}.scrollIntoView({ block: 'center' }); return 1;`);
        await pause(300);
        seen = await inView(page, ['#svg-drawing-only-row', '#svg-drawing-only-note', '#export-grid-enabled', '#export-grid-note']);
      }
      check(theme, '2-drawing-only: the Drawing only row and its note are in view', seen['#svg-drawing-only-row'] && seen['#svg-drawing-only-note'], JSON.stringify(seen));
      await shoot(page, theme, '2-drawing-only');
      // 3. Show Grid's disabled row and its note: if 2 shows them already, 3 is the section open with the box off.
      if (seen['#export-grid-enabled'] && seen['#export-grid-note']) {
        if (!advancedOff) throw new Error('the shot of the open section with the box off was not taken');
        writeFileSync(join(SCREENS, `3-advanced-${theme}.png`), advancedOff);
        console.log(`shot  ${theme}  3-advanced (the section open, the box off: 2-drawing-only already shows Show Grid's disabled row and note)`);
        if (whole) facts.shot3 = 'the section open with the box off, since 2-drawing-only shows Show Grid disabled with its note';
      } else {
        await ev(page, `${mq('details.advanced-settings')}.scrollIntoView({ block: 'end' }); return 1;`);
        await settle(page, false);
        const lower = await inView(page, ['#export-grid-enabled', '#export-grid-note']);
        check(theme, "3-advanced: Show Grid's disabled row and its note are in view", lower['#export-grid-enabled'] && lower['#export-grid-note'], JSON.stringify(lower));
        await shoot(page, theme, '3-advanced');
        if (whole) facts.shot3 = 'the box on, scrolled to Show Grid and its note';
      }
    });

    // D. The drawing-only download.
    await part('D', async () => {
      const got = await download(page);
      const text = got.saved.text;
      writeFileSync(join(SCRATCH, whole ? 'drawing-only.svg' : 'drawing-only-dark.svg'), text);
      const d = await describe(page, text);
      if (whole) {
        drawingOnlyLight = d;
        facts.drawingOnly = { name: got.saved.name, type: got.saved.type, characters: text.length, defaultCharacters: defaultSize, status: got.status, outline: outlineLines(d.outline) };
      } else {
        facts.drawingOnlyDark = { characters: text.length, outline: outlineLines(d.outline) };
      }
      console.log(`      ${theme}: the drawing-only file's elements:\n${outlineLines(d.outline).map((l) => `        ${l}`).join('\n')}`);
      check(theme, 'D1 the file starts with the <?xml line and parses', text.split('\n')[0] === '<?xml version="1.0" encoding="UTF-8"?>' && !d.parseError, `first line: ${text.split('\n')[0].slice(0, 80)}${d.parseError ? `; parse error: ${d.parseError}` : ''}`);
      const attrs = d.rootAttrs;
      check(
        theme,
        'D2 the root is <svg> with xmlns, width 328, height 170, viewBox 0 0 328 170',
        d.rootTag === 'svg' && d.rootNamespace === 'http://www.w3.org/2000/svg' && /<svg[^>]*\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(text) && attrs.width === '328' && attrs.height === '170' && attrs.viewBox === '0 0 328 170',
        `<${d.rootTag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}>`,
      );
      check(
        theme,
        'D3 its children are exactly path#cut then path#etch, each with its data-layer-name',
        d.children.length === 2 && d.children.every((c, i) => c.tag === 'path' && c.id === LAYERS[i] && c.layer === LAYERS[i]),
        childLine(d) || '(no children)',
      );
      check(theme, 'D4 no rect, text, style, defs or g anywhere', ['rect', 'text', 'style', 'defs', 'g'].every((t) => !d.counts[t]), `counts: ${JSON.stringify(d.counts)}`);
      check(theme, 'D5 no attribute starts data-has-', d.dataHas.length === 0 && !text.includes('data-has-'), d.dataHas.length ? d.dataHas.join(', ') : 'none');
      check(theme, `D6 "${BRAND}" is nowhere in the file`, !text.includes(BRAND), `in the file: ${text.includes(BRAND)}`);
      const cutStart = '<path data-layer-name="cut" id="cut" d="';
      const cutAt = text.indexOf('<path data-layer-name="cut"');
      check(theme, `D8 the cut layer's text starts ${cutStart}`, text.includes(cutStart), cutAt < 0 ? 'no <path data-layer-name="cut" in the file' : text.slice(cutAt, cutAt + 60));
      check(theme, 'D9 the only attribute starting data- anywhere in the file is data-layer-name', d.dataAttrs.length === 1 && d.dataAttrs[0] === 'data-layer-name', d.dataAttrs.join(', ') || 'none');
      check(theme, 'D7 the dialog reports no error', got.status === '', `status "${got.status}"; ${got.saved.name} (${got.saved.type}), ${text.length} characters${whole ? `, the default ${defaultSize}` : ''}`);
    });

    // E. The same drawing from the command line.
    if (whole) {
      await part('E', async () => {
        const out = execFileSync('npx', ['tsx', 'src/cli.ts', `${SAMPLE_PATH}/${MAIN}`, `--output-svg-file=${CLI_FILE}`], { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        const text = readFileSync(join(ROOT, ...CLI_FILE.split('/')), 'utf8');
        const cli = await describe(page, text);
        const ours = drawingOnlyLight;
        if (!ours) throw new Error('D wrote no file to compare with');
        const { differences, others, missing } = compare(ours, cli, LAYERS);
        check(
          theme,
          'E1 the dialog file and the CLI file agree: root viewBox, width, height; each layer d, fill, stroke, stroke-width',
          differences.length === 0 && missing.length === 0,
          differences.length || missing.length ? [...missing, ...differences].join(' || ') : `no difference; cut d ${(ours.layers[0]?.attrs.d ?? '').length} characters, etch d ${(ours.layers[1]?.attrs.d ?? '').length}; root ${JSON.stringify(ours.rootAttrs)}`,
        );
        facts.cli = { said: out.trim().slice(0, 300), characters: text.length, children: childLine(cli), comments: cli.comments, outline: outlineLines(cli.outline), differencesChecked: differences, otherDifferences: others };
        note('E: other differences between the two files (not failures)', others.length ? others.join(' || ') : `none; the CLI file is ${text.length} characters, children ${childLine(cli)}, comments ${cli.comments.length}`);
      });
    }

    // H. Other formats, with the section open and the box on (and 4, the PNG).
    await part('H', async () => {
      await setDrawingOnly(page, true);
      await setFormat(page, 'png');
      const png = await read(page);
      check(
        theme,
        `${whole ? 'H1' : '4-png:'} PNG: the section is open, the Drawing only row and note are not displayed, the legend row shows, the preview has the watermark`,
        png.format === 'png' && png.advancedOpen && !png.row && !png.noteShown && png.rowHidden === true && png.noteHidden === true && png.legendRow && png.watermark,
        `format ${png.format}; section open ${png.advancedOpen}; row shown ${png.row} (hidden attribute ${png.rowHidden}), note shown ${png.noteShown} (hidden ${png.noteHidden}); legend row ${png.legendRow}; watermark ${png.watermark}; button "${png.button}"`,
      );
      // 4. The PNG with the box still on: the open section without the row, Include legend and the branding line back.
      await settle(page);
      let seen = await inView(page, ['.legend-toggle-row', 'details.advanced-settings']);
      if (!seen['details.advanced-settings']) {
        await ev(page, `${mq('details.advanced-settings')}.scrollIntoView({ block: 'end' }); return 1;`);
        await settle(page, false);
        seen = await inView(page, ['.legend-toggle-row', 'details.advanced-settings']);
      }
      check(theme, '4-png: the Include legend row and the open Advanced section are both in view', seen['.legend-toggle-row'] && seen['details.advanced-settings'], JSON.stringify(seen));
      await shoot(page, theme, '4-png');
      if (whole) {
        await setFormat(page, 'pdf');
        const pdf = await read(page);
        check(
          theme,
          'H2 PDF: the Drawing only row and note are not displayed, the legend row shows, the preview has the watermark',
          pdf.format === 'pdf' && pdf.advancedOpen && !pdf.row && !pdf.noteShown && pdf.legendRow && pdf.watermark,
          `format ${pdf.format}; section open ${pdf.advancedOpen}; row shown ${pdf.row}, note shown ${pdf.noteShown}; legend row ${pdf.legendRow}; watermark ${pdf.watermark}; button "${pdf.button}"`,
        );
      }
      await setFormat(page, 'svg');
      const svg = await read(page);
      if (whole) {
        check(
          theme,
          'H3 SVG again: the row and its note are back, the box still checked, the watermark gone',
          svg.format === 'svg' && svg.advancedOpen && svg.row && svg.noteShown && svg.checked && !svg.watermark && !svg.legendRow,
          `format ${svg.format}; section open ${svg.advancedOpen}; row shown ${svg.row}, note shown ${svg.noteShown}; checked ${svg.checked}; watermark ${svg.watermark}; legend row ${svg.legendRow}`,
        );
      }
    });

    if (whole) {
      // F. The legend.
      await part('F', async () => {
        await setDrawingOnly(page, false);
        await setLegend(page, true);
        const on = await read(page);
        check(theme, 'F1 unchecked, Include legend on: the preview has #pathogen-legend', on.legend && on.legendSwitch === 'true' && on.legendSettings, `legend ${on.legend}, transform ${on.legendTransform}; switch ${on.legendSwitch}; .legend-settings shown ${on.legendSettings}; watermark ${on.watermark}`);
        await setDrawingOnly(page, true);
        const hid = await read(page);
        check(theme, 'F2 checked: no #pathogen-legend, no #pathogen-watermark, .legend-settings hidden', !hid.legend && !hid.watermark && !hid.legendSettings, `legend ${hid.legend}; watermark ${hid.watermark}; .legend-settings shown ${hid.legendSettings}; legend row shown ${hid.legendRow}`);
        await setDrawingOnly(page, false);
        const back = await read(page);
        check(theme, 'F3 unchecked: #pathogen-legend is back with the same transform, the switch still on', back.legend && back.legendTransform === on.legendTransform && back.legendSwitch === 'true' && back.legendSettings, `legend ${back.legend}, transform ${back.legendTransform} (was ${on.legendTransform}); switch ${back.legendSwitch}; .legend-settings shown ${back.legendSettings}; watermark ${back.watermark}`);
        await setLegend(page, false);
        const off = await read(page);
        check(theme, 'F4 the legend turned off again: the watermark is back', !off.legend && off.watermark && off.legendSwitch === 'false', `legend ${off.legend}; watermark ${off.watermark}; switch ${off.legendSwitch}`);
      });

      // G. The grid.
      await part('G', async () => {
        await setDrawingOnly(page, false);
        await setGrid(page, true);
        const on = await read(page);
        check(theme, 'G1 Show Grid checked: the preview shows a grid', on.gridChecked && gridShows(on), `box checked ${on.gridChecked}; #preview-grid ${JSON.stringify(on.grid)}; patterns: ${on.patterns.join(', ') || 'none'}`);
        await setDrawingOnly(page, true);
        const hid = await read(page);
        check(theme, 'G2 Drawing only checked: the grid is gone from the preview', !gridShows(hid) && hid.patterns.length === 0, `#preview-grid ${JSON.stringify(hid.grid)}; patterns: ${hid.patterns.join(', ') || 'none'}; watermark ${hid.watermark}`);
        check(theme, 'G3 #export-grid-enabled is disabled and unchecked, #export-grid-note shows', hid.gridDisabled && !hid.gridChecked && hid.gridNote, `disabled ${hid.gridDisabled}; checked ${hid.gridChecked}; note shown ${hid.gridNote}`);
        const got = await download(page);
        writeFileSync(join(SCRATCH, 'drawing-only-grid-was-on.svg'), got.saved.text);
        const d = await describe(page, got.saved.text);
        check(theme, 'G4 the file has no grid rect and no pattern', !d.counts.rect && !d.counts.pattern && !d.counts.defs && !got.saved.text.includes('grid'), `children: ${childLine(d)}; counts: ${JSON.stringify(d.counts)}; "grid" in the file: ${got.saved.text.includes('grid')}; ${got.saved.text.length} characters`);
        await setDrawingOnly(page, false);
        const back = await read(page);
        check(theme, 'G5 unchecked: the grid is back, the box enabled and checked', gridShows(back) && !back.gridDisabled && back.gridChecked && !back.gridNote, `#preview-grid ${JSON.stringify(back.grid)}; disabled ${back.gridDisabled}; checked ${back.gridChecked}; note shown ${back.gridNote}; watermark ${back.watermark}`);
        await setGrid(page, false);
        const off = await read(page);
        check(theme, 'G6 the grid turned off again', !gridShows(off) && !off.gridChecked, `#preview-grid ${JSON.stringify(off.grid)}; checked ${off.gridChecked}`);
      });

      // I. Kept for the workspace while the page stays loaded.
      await part('I', async () => {
        await setDrawingOnly(page, true);
        await closeExport(page);
        await openExport(page);
        const again = await read(page);
        check(
          theme,
          'I1 the box on, Cancel, Export again: the section is open, the box checked, the preview has no watermark',
          again.advancedOpen && again.checked && again.row && !again.watermark && again.format === 'svg' && !again.legendRow,
          `section open ${again.advancedOpen}; checked ${again.checked}; row shown ${again.row}; watermark ${again.watermark}; format ${again.format}; legend row shown ${again.legendRow}`,
        );
        // Recorded, not counted: the section left open by hand with the box off.
        await setDrawingOnly(page, false);
        await closeExport(page);
        await openExport(page);
        const left = await read(page);
        note('I: the section opened by hand, the box turned off, Cancel, Export again (same workspace)', `the section is ${left.advancedOpen ? 'OPEN' : 'closed'}; box checked ${left.checked}; watermark ${left.watermark}`);
        await closeExport(page);
        await openWorkspace(page, a, LAYERS);
        await openExport(page);
        const fresh = await read(page);
        check(theme, 'I2 the page reloaded: the box is unchecked, the section closed', !fresh.checked && !fresh.advancedOpen && fresh.watermark && fresh.legendRow, `checked ${fresh.checked}; section open ${fresh.advancedOpen}; watermark ${fresh.watermark}; legend row shown ${fresh.legendRow}`);
        await closeExport(page);
      });

      // J. A layer hidden in the inspector.
      await part('J', async () => {
        if (await ev<boolean>(page, `return __modal().classList.contains('open');`)) await closeExport(page);
        await click(page, `__deep('svg-preview-pane').shadowRoot.querySelector('#inspector-open-btn')`);
        const rows = `__inspector().shadowRoot.querySelector('layers-panel').shadowRoot`;
        await poll(page, `return ${store('inspectorOpen')} && ${rows}.querySelectorAll('.layer-row').length >= ${LAYERS.length} ? 1 : null;`);
        await pause(900);
        const eye = `${rows}.querySelector('.layer-row[data-layer-name="etch"] .eye-btn')`;
        const live = `__deep('svg-preview-pane')._iframeDoc.querySelector('[data-layer-name="etch"]')`;
        await click(page, eye);
        await poll(page, `return ${eye}.title === 'Show layer' ? 1 : null;`, 10_000);
        await pause(400);
        const hidden = await ev<{ title: string; style: string | null }>(page, `return { title: ${eye}.title, style: ${live}.getAttribute('style') };`);
        check(theme, 'J1 the etch layer is hidden with its eye', hidden.title === 'Show layer' && /display:\s*none/.test(hidden.style ?? ''), `the eye reads "${hidden.title}"; the preview's etch element: style="${hidden.style}"`);
        await openExport(page);
        await setDrawingOnly(page, true);
        const s = await read(page);
        const got = await download(page);
        writeFileSync(join(SCRATCH, 'drawing-only-hidden-etch.svg'), got.saved.text);
        const d = await describe(page, got.saved.text);
        facts.hiddenEtch = { characters: got.saved.text.length, outline: outlineLines(d.outline), dialogPreviewLayers: s.layers };
        check(theme, "J2 the file's only layer element is cut", d.layers.length === 1 && d.layers[0].attrs['data-layer-name'] === 'cut' && d.children.length === 1 && d.children[0].id === 'cut', `children: ${childLine(d) || '(none)'}; ${got.saved.text.length} characters; the dialog's preview held: ${s.layers.join(', ')}`);
        await setDrawingOnly(page, false);
        await closeExport(page);
        await click(page, eye);
        await poll(page, `return ${eye}.title === 'Hide layer' ? 1 : null;`, 10_000);
        await pause(300);
        const shown = await ev<{ title: string; style: string | null }>(page, `return { title: ${eye}.title, style: ${live}.getAttribute('style') };`);
        check(theme, 'J3 the layer is shown again', shown.title === 'Hide layer' && !/display:\s*none/.test(shown.style ?? ''), `the eye reads "${shown.title}"; style="${shown.style}"`);
        await click(page, `__inspector().shadowRoot.querySelector('.close-btn')`);
        await poll(page, `return !${store('inspectorOpen')} ? 1 : null;`);
      });

      // N. The settings start again in another workspace (same page, no reload).
      await part('N', async () => {
        if (await ev<boolean>(page, `return __modal().classList.contains('open');`)) await closeExport(page);
        await openExport(page);
        await setFormat(page, 'png');
        await setBox(page, '#png-transparent', true);
        await setFormat(page, 'svg');
        await setDrawingOnly(page, true);
        const set = await read(page);
        check(theme, 'N1 in A: Transparent background on (PNG), then SVG with Drawing only on', set.transparent && set.format === 'svg' && set.checked && set.advancedOpen, `transparent ${set.transparent}; format ${set.format}; Drawing only ${set.checked}; section open ${set.advancedOpen}`);
        await closeExport(page);
        const marker = `marker-${tag}`;
        await ev(page, `window.__marker = ${JSON.stringify(marker)}; return 1;`);

        const defaults = async (where: string, n: string): Promise<void> => {
          await openExport(page);
          const s = await read(page);
          check(theme, `${n} ${where}: the format is SVG, Drawing only is off, the section closed`, s.format === 'svg' && !s.checked && !s.advancedOpen && s.watermark, `format ${s.format}; Drawing only ${s.checked}; section open ${s.advancedOpen}; watermark ${s.watermark}; title "${s.title}"`);
          await setFormat(page, 'png');
          const png = await read(page);
          check(theme, `${n}b ${where}: PNG chosen, Transparent background is off`, png.format === 'png' && !png.transparent, `format ${png.format}; transparent ${png.transparent}`);
          await setFormat(page, 'svg');
          await closeExport(page);
        };

        await navigateInApp(page, b.path);
        await waitDrawn(page, b.id, ['marks']);
        const inB = await ev<{ marker: string | null; path: string; workspace: string }>(page, `return { marker: window.__marker ?? null, path: location.pathname, workspace: ${store('workspaceId')} };`);
        check(theme, 'N2 workspace B opened in the same page (history.pushState and a popstate event): window.__marker is still there', inB.marker === marker && inB.workspace === b.id, `marker ${inB.marker === marker ? 'kept' : `lost (${inB.marker})`}; the store's workspace is ${inB.workspace === b.id ? 'B' : 'not B'}; path ${inB.path.replace(b.id, '<B>')}`);
        await defaults('in B', 'N3');

        await navigateInApp(page, a.path);
        await waitDrawn(page, a.id, LAYERS);
        const inA = await ev<{ marker: string | null; workspace: string }>(page, `return { marker: window.__marker ?? null, workspace: ${store('workspaceId')} };`);
        check(theme, 'N4 back in A the same way: window.__marker is still there', inA.marker === marker && inA.workspace === a.id, `marker ${inA.marker === marker ? 'kept' : `lost (${inA.marker})`}; the store's workspace is ${inA.workspace === a.id ? 'A' : 'not A'}`);
        await defaults('back in A', 'N5');
      });
    }
  } catch (err) {
    check(theme, 'the tour ran to its end', false, hideHandle((err as Error).message));
    await page.screenshot({ path: join(SCRATCH, `failed-${theme}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }

  // L. No page error and no console error in the whole run.
  await pause(300);
  troubleChecks(theme, 'L', troubles);
  facts[`troubles-${theme}`] = troubles;

  await page.close();
  const gone = await api('DELETE', `/workspace/${a.id}`);
  if (gone.status === 200) made.splice(made.indexOf(a.id), 1);
}

// --- M. Workspace B: a ViewBox that doesn't start at 0 0 ---

async function origin(browser: Browser, theme: string, b: Workspace): Promise<void> {
  const whole = theme === 'light';
  const record: Record<string, unknown> = {};
  const troubles = noTroubles();
  const page = await newPage(browser, theme, troubles);
  const part = async (name: string, run: () => Promise<void>): Promise<void> => {
    try {
      await run();
    } catch (err) {
      check(theme, `${name}: the step ran`, false, hideHandle((err as Error).message));
      await page.screenshot({ path: join(SCRATCH, `failed-${theme}-${name.replace(/[^A-Za-z0-9]+/g, '-')}.png`), captureBeyondViewport: false }).catch(() => undefined);
    }
  };
  const frameOf = (box: number[]): string => `x ${box[0]}…${box[2]}, y ${box[1]}…${box[3]}`;

  try {
    await openWorkspace(page, b, ['marks']);

    // The command line's file, for what the downloads are held to.
    let cli: Described | null = null;
    if (whole) {
      await part('M0', async () => {
        const said = execFileSync('npx', ['tsx', 'src/cli.ts', ORIGIN_FILE, `--output-svg-file=${ORIGIN_CLI}`], { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        const cliText = readFileSync(join(ROOT, ...ORIGIN_CLI.split('/')), 'utf8');
        cli = await describe(page, cliText);
        const drawn = await fileDrawn(page, cliText);
        record.cli = { said: said.trim(), root: cli.rootAttrs, outline: outlineLines(cli.outline), drawn };
        check(theme, 'M0 the CLI file: viewBox -100 -50 200 100, and the whole rectangle on its page', cli.rootAttrs.viewBox === ORIGIN_VIEWBOX && wholeShown(drawn), `root viewBox="${cli.rootAttrs.viewBox}" width="${cli.rootAttrs.width}" height="${cli.rootAttrs.height}"; drawn: ${shows(drawn)}`);
      });

      // The workspace: what the store holds, and its own preview.
      await part('M1', async () => {
        const kept = await ev<Record<string, unknown>>(
          page,
          `const s = (await import('/state/store.js')).store;
           return { viewBoxOriginX: s.get('viewBoxOriginX'), viewBoxOriginY: s.get('viewBoxOriginY'), width: s.get('width'), height: s.get('height'), error: s.get('error'), warnings: (s.get('warnings') ?? []).length };`,
        );
        const preview = await ev<Placed>(
          page,
          `${PLACED}
           const doc = __deep('svg-preview-pane')._iframeDoc; const view = doc.defaultView;
           return placed(doc.getElementById('preview'), [0, 0, view.innerWidth, view.innerHeight], view);`,
        );
        record.store = kept;
        record.workspacePreview = preview;
        check(theme, "M1 the workspace: the store's origin is -100, -50, and its own preview shows the whole rectangle", kept.viewBoxOriginX === -100 && kept.viewBoxOriginY === -50 && wholeShown(preview), `store ${JSON.stringify(kept)}; preview viewBox="${preview.viewBox}"; ${shows(preview)}`);
        await page.mouse.move(WIDTH - 6, HEIGHT - 6);
        await pause(600);
        await shootBelowHeader(page, 'origin-preview-light.png');
      });
    }

    // The Export dialog as it opens.
    await openExport(page);
    await part('M2', async () => {
      const s = await read(page);
      const dialog = await ev<Placed>(
        page,
        `${PLACED}
         const area = ${mq('.preview-area')}.getBoundingClientRect();
         return placed(${mq('.preview-area svg')}, [area.left, area.top, area.right, area.bottom], window);`,
      );
      record[`dialogPreview-${theme}`] = { state: s, placed: dialog };
      check(theme, `M2 the dialog's preview: viewBox ${ORIGIN_VIEWBOX} at zoom 100%`, s.viewBox === ORIGIN_VIEWBOX && s.zoom === 1, `viewBox="${s.viewBox}"; zoom ${s.zoom}`);
      check(theme, "M3 the dialog's preview shows the whole rectangle", wholeShown(dialog), `${shows(dialog)}; #preview-bg ${JSON.stringify(dialog.bg)}`);
      check(theme, "M4 the branding line's text is at x 98, y 48", /^x=98 y=48$/.test(s.watermarkText), s.watermarkText || 'no branding line');
      await settle(page);
      await shoot(page, theme, 'origin-export');
    });

    if (whole) {
      // The ordinary SVG.
      await part('M5', async () => {
        await setDrawingOnly(page, false);
        await setAdvanced(page, false);
        const plain = await download(page);
        writeFileSync(join(SCRATCH, 'origin-default.svg'), plain.saved.text);
        const d = await describe(page, plain.saved.text);
        const drawn = await fileDrawn(page, plain.saved.text);
        record.default = { root: d.rootAttrs, bg: drawn.bg, transforms: drawn.transforms, d: drawn.d, outline: outlineLines(d.outline), drawn, status: plain.status };
        check(theme, `M5 the ordinary SVG: root viewBox ${ORIGIN_VIEWBOX}, width 200, height 100`, d.rootAttrs.viewBox === ORIGIN_VIEWBOX && d.rootAttrs.width === '200' && d.rootAttrs.height === '100', `viewBox="${d.rootAttrs.viewBox}" width="${d.rootAttrs.width}" height="${d.rootAttrs.height}"`);
        check(theme, 'M6 its #preview-bg is at x -100, y -50', drawn.bg?.x === '-100' && drawn.bg?.y === '-50', JSON.stringify(drawn.bg));
        check(theme, "M7 drawn in a frame, the rectangle's corners land at 10,10 and 190,90 of a 200 by 100 page", JSON.stringify(drawn.corners) === '[[10,10],[190,90]]' && JSON.stringify(drawn.svgBox) === '[0,0,200,100]', shows(drawn));
      });

      // The Drawing only SVG, against the command line's.
      await part('M8', async () => {
        await setDrawingOnly(page, true);
        const only = await download(page);
        writeFileSync(join(SCRATCH, 'origin-drawing-only.svg'), only.saved.text);
        const d = await describe(page, only.saved.text);
        const drawn = await fileDrawn(page, only.saved.text);
        record.drawingOnly = { root: d.rootAttrs, outline: outlineLines(d.outline), drawn, status: only.status, text: only.saved.text };
        check(theme, `M8 the Drawing only SVG: root viewBox ${ORIGIN_VIEWBOX}, and the whole rectangle on its page`, d.rootAttrs.viewBox === ORIGIN_VIEWBOX && wholeShown(drawn), `viewBox="${d.rootAttrs.viewBox}" width="${d.rootAttrs.width}" height="${d.rootAttrs.height}"; children: ${childLine(d)}; drawn: ${shows(drawn)}`);
        if (!cli) throw new Error('no CLI file to compare with');
        const { differences, others, missing } = compare(d, cli, ['marks']);
        check(theme, "M9 it equals the CLI's file: root viewBox, width, height; the path's d, fill, stroke, stroke-width, and every other attribute", differences.length === 0 && missing.length === 0 && others.length === 0, [...missing, ...differences, ...others].join(' || ') || `no difference; path attributes: ${Object.keys(d.layers[0]?.attrs ?? {}).join(', ')}`);
        await setDrawingOnly(page, false);
        await setAdvanced(page, false);
      });

      // The legend.
      await part('M10', async () => {
        await setLegend(page, true);
        const legend = await ev<{ transform: string | null; bbox: number[]; card: number[] } | null>(
          page,
          `const g = ${mq('.preview-area svg')}.querySelector('#pathogen-legend'); if (!g) return null;
           const bb = g.getBBox(); const card = g.querySelector('.legend-bg');
           return { transform: g.getAttribute('transform'), bbox: [bb.x, bb.y, bb.width, bb.height], card: card ? [Number(card.getAttribute('width')), Number(card.getAttribute('height'))] : [] };`,
        );
        if (!legend) throw new Error('the preview has no #pathogen-legend with Include legend on');
        const m = /translate\(\s*(-?[\d.e+-]+)[\s,]+(-?[\d.e+-]+)\s*\)/.exec(legend.transform ?? '');
        const tx = m ? Number(m[1]) : NaN;
        const ty = m ? Number(m[2]) : NaN;
        const r = (v: number): number => Math.round(v * 100) / 100;
        const box = [r(tx + legend.bbox[0]), r(ty + legend.bbox[1]), r(tx + legend.bbox[0] + legend.bbox[2]), r(ty + legend.bbox[1] + legend.bbox[3])];
        const over = { left: r(Math.max(0, -100 - box[0])), top: r(Math.max(0, -50 - box[1])), right: r(Math.max(0, box[2] - 100)), bottom: r(Math.max(0, box[3] - 50)) };
        const widerThanCanvas = legend.bbox[2] > 200;
        const tallerThanCanvas = legend.bbox[3] > 100;
        const okX = widerThanCanvas || (over.left <= 0.5 && over.right <= 0.5);
        const okY = tallerThanCanvas || (over.top <= 0.5 && over.bottom <= 0.5);
        record.legend = { ...legend, box, over };
        check(
          theme,
          'M10 the legend lies inside the frame (x -100…100, y -50…50), or is larger than this canvas',
          !!m && okX && okY,
          `transform="${legend.transform}"; its box (getBBox plus the translate) ${frameOf(box)}, ${r(legend.bbox[2])} by ${r(legend.bbox[3])} (the card ${legend.card.map(r).join(' by ')})${widerThanCanvas ? '; WIDER than the 200-unit canvas' : ''}${tallerThanCanvas ? '; TALLER than the 100-unit canvas' : ''}; overhang ${JSON.stringify(over)}`,
        );
        // A snapped legend lands on the grid's lines, wherever the ViewBox starts. The snap's size is
        // the dialog's own (its Snap field, which opens at the workspace's grid size).
        const snap = await ev<{ size: string; on: string | null; grid: unknown }>(page, `return { size: ${mq('#legend-snap')}.value, on: ${mq('#snap-toggle')}.getAttribute('aria-checked'), grid: ${store('gridSize')} };`);
        const size = Number(snap.size);
        const onLines = size > 0 && Number.isInteger(tx / size) && Number.isInteger(ty / size);
        record.legendSnap = snap;
        check(theme, "M10b the legend's translate is on the snap grid's lines in x and in y", snap.on === 'true' && onLines, `transform="${legend.transform}"; Snap is ${snap.on === 'true' ? 'on' : 'off'}, size ${snap.size} (the workspace's grid size: ${JSON.stringify(snap.grid)})`);
        note("M: the legend's translate against the third run's", legend.transform === 'translate(-20, 10)' ? 'unchanged: translate(-20, 10)' : `CHANGED: now ${legend.transform}, then translate(-20, 10); the snap size is ${snap.size}, so y 10 was not on a grid line and ${ty} is`);
        const got = await download(page);
        writeFileSync(join(SCRATCH, 'origin-legend.svg'), got.saved.text);
        await put(page, got.saved.text);
        const inFile = await ev<string | null>(page, `const g = new DOMParser().parseFromString(window.__text, 'image/svg+xml').querySelector('#pathogen-legend'); return g ? g.getAttribute('transform') : null;`);
        const d = await describe(page, got.saved.text);
        check(theme, "M11 the SVG downloaded with the legend: the same viewBox, and the legend's translate is the preview's", d.rootAttrs.viewBox === ORIGIN_VIEWBOX && inFile === legend.transform, `root viewBox="${d.rootAttrs.viewBox}"; #pathogen-legend transform="${inFile}" (the preview's: "${legend.transform}")`);
        await setLegend(page, false);
      });

      // The grid.
      await part('M12', async () => {
        await setGrid(page, true);
        const s = await read(page);
        check(theme, 'M12 Show Grid on: the preview shows #preview-grid at x -100, y -50', gridShows(s) && s.grid?.x === '-100' && s.grid?.y === '-50', JSON.stringify(s.grid));
        await setGrid(page, false);
        await setAdvanced(page, false);
      });

      // The PNG, at scale 1.
      await part('M13', async () => {
        await setFormat(page, 'png');
        await choose(page, '#png-scale', '1');
        await setBox(page, '#png-transparent', false);
        const summary = await ev<string>(page, `return __flat(${mq('#png-summary')});`);
        const got = await download(page);
        writeFileSync(join(SCRATCH, 'origin.png'), Buffer.from(got.saved.b64, 'base64'));
        const px = await pixels(page, got.saved.b64, [50], [60]);
        record.png = { summary, status: got.status, ...px };
        check(theme, 'M13 the PNG at scale 1 is 200 by 100 px', px.width === 200 && px.height === 100, `${px.width} by ${px.height}; the dialog said "${summary}"${got.status ? `; status "${got.status}"` : ''}`);
        const row = px.rows['50'] ?? [];
        const col = px.cols['60'] ?? [];
        check(
          theme,
          "M14 its stroke crosses row y=50 near x=10 and x=190 (and x=100, the centre line), and column x=60 near y=10 and y=90",
          near(row, 10) && near(row, 190) && near(row, 100) && near(col, 10) && near(col, 90),
          `blue on row 50 at x = ${row.join(', ') || 'nowhere'}; on column 60 at y = ${col.join(', ') || 'nowhere'}; all the blue lies in x ${px.blueBox?.[0]}…${px.blueBox?.[2]}, y ${px.blueBox?.[1]}…${px.blueBox?.[3]}`,
        );
      });

      // The PDF: Match artwork, no bleed, no cover sheet.
      await part('M15', async () => {
        await setFormat(page, 'pdf');
        await choose(page, '#pdf-page-size', 'match');
        await setBox(page, '#pdf-print-prep', false);
        await setBox(page, '#pdf-cover-sheet', false);
        const settings = await ev<Record<string, unknown>>(
          page,
          `const q = (sel) => ${M}.querySelector(sel);
           return {
             pageSize: q('#pdf-page-size').selectedOptions[0].textContent, unit: q('#pdf-unit').value, width: q('#pdf-art-w').value, height: q('#pdf-art-h').value,
             margin: q('#pdf-margin').value, bleed: q('#pdf-print-prep').checked, cover: q('#pdf-cover-sheet').checked,
             artwork: [...${M}.querySelectorAll('.artwork-toggle button')].filter((b) => b.classList.contains('active')).map((b) => __flat(b)).join(','),
             summary: __flat(q('#pdf-summary')),
           };`,
        );
        const got = await download(page);
        const pdfPath = join(SCRATCH, 'origin.pdf');
        const pngPath = join(SCRATCH, 'origin-pdf.png');
        writeFileSync(pdfPath, Buffer.from(got.saved.b64, 'base64'));
        record.pdf = { settings, status: got.status, bytes: got.saved.size };
        note('M: the PDF', `settings ${JSON.stringify(settings)}; ${got.saved.size} bytes; the dialog said "${got.status}"`);
        let turned = '';
        try {
          turned = execFileSync('sips', ['-s', 'format', 'png', 'tmp/export-drawing-only/origin.pdf', '--out', 'tmp/export-drawing-only/origin-pdf.png'], { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        } catch (err) {
          check(theme, "M15 the PDF's page turned into a PNG with sips", false, `sips could not: ${(err as Error).message.slice(0, 300)}`);
          return;
        }
        const px = await pixels(page, readFileSync(pngPath).toString('base64'), [], []);
        (record.pdf as Record<string, unknown>).page = px;
        const bb = px.blueBox;
        // The art is 200 units on a page 200 units plus two margins wide: the rectangle is 180 of them, the centre line 100 tall.
        const pageUnitsW = 200 + (2 * Number(settings.margin) * 200) / Number(settings.width);
        const pageUnitsH = 100 + (2 * Number(settings.margin) * 200) / Number(settings.width);
        const shareW = bb ? (bb[2] - bb[0] + 1) / px.width : 0;
        const shareH = bb ? (bb[3] - bb[1] + 1) / px.height : 0;
        check(
          theme,
          "M15 the PDF's page holds the whole rectangle and its centre line: the blue spans 180 of the page's units across and 100 down, clear of the edges",
          !!bb && Math.abs(shareW - 180 / pageUnitsW) < 0.02 && Math.abs(shareH - 100 / pageUnitsH) < 0.02 && bb[0] > 2 && bb[1] > 2 && bb[2] < px.width - 3 && bb[3] < px.height - 3,
          `the page as a PNG is ${px.width} by ${px.height} px (${turned.trim().split('\n').pop()?.trim().replace(ROOT, '')}); the blue lies in x ${bb?.[0]}…${bb?.[2]}, y ${bb?.[1]}…${bb?.[3]}: ${Math.round(shareW * 1000) / 10}% of the width (whole: ${Math.round((180 / pageUnitsW) * 1000) / 10}%), ${Math.round(shareH * 1000) / 10}% of the height (whole: ${Math.round((100 / pageUnitsH) * 1000) / 10}%)`,
        );
      });
      await part('M close', async () => {
        await setFormat(page, 'svg');
        await closeExport(page);
      });

      // The thumbnail crop dialog.
      await part('M16', async () => {
        const item = await openMenu(page, 'set-thumbnail');
        if (item.disabled) {
          await page.keyboard.press('Escape');
          note('M: Set Thumbnail', `the menu item is off: "${item.words}"`);
          check(theme, 'M16 the thumbnail crop dialog opens for the owner', false, `the menu item is disabled: "${item.words}"`);
          return;
        }
        await click(page, `${CRUMB}.querySelector('.menu-dropdown [data-action="set-thumbnail"]')`);
        const crop = `__deep('thumbnail-crop-modal')`;
        await poll(page, `return ${crop}.classList.contains('open') && ${crop}.shadowRoot.querySelector('.preview-area svg') ? 1 : null;`);
        await pause(900);
        const seen = await ev<{ viewBox: string | null; x: number; y: number; size: number; title: string }>(
          page,
          `const m = ${crop}; return { viewBox: m.shadowRoot.querySelector('.preview-area svg').getAttribute('viewBox'), x: m._cropX, y: m._cropY, size: m._cropSize, title: __flat(m.shadowRoot.querySelector('.top-bar h2')) };`,
        );
        const placed = await ev<Placed>(
          page,
          `${PLACED}
           const area = ${crop}.shadowRoot.querySelector('.preview-area').getBoundingClientRect();
           return placed(${crop}.shadowRoot.querySelector('.preview-area svg'), [area.left, area.top, area.right, area.bottom], window);`,
        );
        record.crop = { ...seen, placed };
        check(theme, 'M16 the crop dialog: the crop square is x -50, y -50, size 100, and its preview shows the whole rectangle', seen.x === -50 && seen.y === -50 && seen.size === 100 && wholeShown(placed), `"${seen.title}": preview viewBox="${seen.viewBox}"; crop x ${seen.x}, y ${seen.y}, size ${seen.size}; ${shows(placed)}`);
        await page.mouse.move(WIDTH / 2, 20);
        await pause(400);
        const named = await nameShowing(page, crop);
        if (named) throw new Error(`origin-crop: the account's name is in the shot, at ${named}`);
        writeFileSync(join(SCREENS, 'origin-crop-light.png'), await page.screenshot({ captureBeyondViewport: false }));
        console.log('shot  light  origin-crop');
        await click(page, `${crop}.shadowRoot.querySelector('.cancel-btn')`);
        await poll(page, `return !${crop}.classList.contains('open') ? 1 : null;`);
      });

      // A snapshot: what is stored, and its page.
      let snapshotN = 0;
      await part('M17', async () => {
        await poll(page, `const btn = __deep('#snapshot-btn'); return btn && !btn.disabled ? 1 : null;`);
        await click(page, `__deep('#snapshot-btn')`);
        await poll(page, `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('[data-act=save]') ? 1 : null;`);
        await pause(500);
        await ev(page, `document.querySelector('snapshot-popover').shadowRoot.querySelector('[data-act=save]').click(); return 1;`);
        await poll(page, `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('.done .title') ? 1 : null;`, 60_000);
        const listed = await api('GET', `/workspace/${b.id}/snapshots`);
        const first = ((listed.snapshots ?? []) as { id: string; n: number; width?: number; height?: number }[])[0];
        if (!first) throw new Error(`no snapshot was saved: ${JSON.stringify(listed)}`);
        snapshotN = first.n;
        const stored = await apiBytes(`/snapshot/${first.id}/svg`);
        const text = stored.bytes.toString('utf8');
        writeFileSync(join(SCRATCH, 'origin-snapshot.svg'), text);
        const d = await describe(page, text);
        const drawn = await fileDrawn(page, text);
        const card = await apiBytes(`/snapshot/${first.id}/card`);
        if (card.status === 200) writeFileSync(join(SCRATCH, 'origin-snapshot-card.png'), card.bytes);
        record.snapshot = { n: first.n, width: first.width, height: first.height, root: d.rootAttrs, drawn, bytes: stored.bytes.length, card: card.status === 200 ? `${card.bytes.length} bytes` : `answered ${card.status}` };
        check(theme, `M17 the snapshot's stored SVG: root viewBox ${ORIGIN_VIEWBOX}, and the whole rectangle on its page`, stored.status === 200 && d.rootAttrs.viewBox === ORIGIN_VIEWBOX && wholeShown(drawn), `GET /snapshot/<id>/svg answered ${stored.status}, ${stored.bytes.length} bytes; root viewBox="${d.rootAttrs.viewBox}" width="${d.rootAttrs.width}" height="${d.rootAttrs.height}"; drawn: ${shows(drawn)}`);
        await page.keyboard.press('Escape');
        await pause(300);
      });

      // The thumbnail: the app makes one as a workspace is left, if its program changed in the
      // visit. So a comment is typed at the program's end (the drawing is the same), the save
      // waited for, and the workspace left within the app.
      await part('M thumbnail', async () => {
        const editor = `__deep('code-editor-pane')._editor`;
        await click(page, `${editor}.contentDOM`);
        await ev(page, `const view = ${editor}; view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } }); return 1;`);
        await page.keyboard.type('// checked');
        await page.keyboard.press('Enter');
        let savedText = '';
        for (let i = 0; i < 30 && !savedText.includes('// checked'); i += 1) {
          await pause(500);
          const stored = await api('GET', `/workspace/${b.id}`);
          savedText = ((stored.files ?? {}) as Record<string, { text?: string }>)[MAIN]?.text ?? '';
        }
        await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
        await pause(800);
        note('M: the thumbnail: the edit that makes one due', `"// checked" typed at the end of main.pathogen; the stored file ${savedText.includes('// checked') ? 'holds it (saved)' : 'does NOT hold it after 15 seconds'}; error in the store: ${JSON.stringify(await ev<unknown>(page, `return ${store('error')};`))}`);
        await navigateInApp(page, '/workspaces');
        await poll(page, `return ${store('currentView')} === 'landing' ? 1 : null;`, 15_000);
        let thumb = await apiBytes(`/thumbnail/${b.id}/256`);
        for (let i = 0; i < 20 && thumb.status !== 200; i += 1) {
          await pause(1000);
          thumb = await apiBytes(`/thumbnail/${b.id}/256`);
        }
        if (thumb.status !== 200 || !thumb.type.includes('png')) {
          note('M: the thumbnail', `none was made in this run: GET /thumbnail/<B>/256 answered ${thumb.status} (${thumb.type}) for 20 seconds after the edited workspace was left for the workspaces list`);
          record.thumbnail = `none: ${thumb.status}`;
          return;
        }
        writeFileSync(join(SCRATCH, 'origin-thumb.png'), thumb.bytes);
        const px = await pixels(page, thumb.bytes.toString('base64'), [128], [60]);
        record.thumbnail = px;
        const row = px.rows['128'] ?? [];
        const col = px.cols['60'] ?? [];
        // A centred square of the 200 by 100 canvas is x -50…50, y -50…50: the rectangle's top and
        // bottom edges a tenth in from the top and the bottom, the centre line down the middle.
        const middle = near(row, px.width / 2, 3) && near(col, px.height * 0.1, 4) && near(col, px.height * 0.9, 4);
        check(
          theme,
          "M19 the thumbnail holds the middle of the rectangle: its centre line down the middle, its top and bottom edges a tenth in",
          middle,
          `${px.width} by ${px.height} px; blue on row 128 at x = ${row.join(', ') || 'nowhere'}; on column 60 at y = ${col.join(', ') || 'nowhere'}; all the blue lies in x ${px.blueBox?.[0]}…${px.blueBox?.[2]}, y ${px.blueBox?.[1]}…${px.blueBox?.[3]}`,
        );
      });

      // The snapshot's page.
      await part('M18', async () => {
        if (!snapshotN) throw new Error('no snapshot to show');
        await go(page, `${b.url}/snapshots/${snapshotN}`);
        await poll(page, `const v = __deep('workspace-snapshots-view'); return v && v.shadowRoot.querySelector('mini-workspace') ? 1 : null;`);
        await pause(2500);
        const large = await ev<(Placed & { framed: boolean; found: number }) | null>(
          page,
          `${PLACED}
           // Every drawing of the marks layer on the page (the viewer has a small navigator too): the largest is the picture.
           const hits = [];
           const find = (root) => {
             for (const hit of root.querySelectorAll('[data-layer-name="marks"]')) hits.push(hit);
             for (const el of root.querySelectorAll('*')) {
               if (el.shadowRoot) find(el.shadowRoot);
               if (el.tagName === 'IFRAME') { try { if (el.contentDocument) find(el.contentDocument); } catch (e) { /* another origin */ } }
             }
           };
           find(__deep('workspace-snapshots-view').shadowRoot);
           const outer = (el) => { let svg = el.ownerSVGElement; while (svg && svg.ownerSVGElement) svg = svg.ownerSVGElement; return svg; };
           const area = (svg) => { const r = svg.getBoundingClientRect(); return r.width * r.height; };
           const svgs = hits.map(outer).filter(Boolean).sort((p, q) => area(q) - area(p));
           if (!svgs.length) return null;
           const svg = svgs[0];
           const view = svg.ownerDocument.defaultView;
           return { ...placed(svg, [0, 0, view.innerWidth, view.innerHeight], view), framed: view !== window, found: svgs.length };`,
        );
        const cards = await ev<string>(
          page,
          `const out = [];
           const walk = (root) => { for (const el of root.querySelectorAll('*')) { if (el.tagName === 'IMG' && el.getBoundingClientRect().width) out.push(el.naturalWidth + 'x' + el.naturalHeight + ' shown ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height)); if (el.shadowRoot) walk(el.shadowRoot); } };
           walk(__deep('workspace-snapshots-view').shadowRoot); return out.join('; ');`,
        );
        record.snapshotPage = { large, cards };
        check(theme, "M18 the snapshot's page: the large picture shows the whole rectangle", !!large && wholeShown(large), large ? `the largest of ${large.found} drawings of the layer on the page: viewBox="${large.viewBox}"${large.framed ? ' (in a frame of its own, whose coordinates these are)' : ''}; ${shows(large)}; <img> elements on the page: ${cards || 'none'}` : 'no element of the marks layer was found on the page');
        await page.mouse.move(WIDTH - 6, HEIGHT - 6);
        await pause(500);
        await shootBelowHeader(page, 'origin-snapshot-light.png');
      });
    } else {
      await closeExport(page);
    }
  } catch (err) {
    check(theme, 'M: the steps ran to their end', false, hideHandle((err as Error).message));
    await page.screenshot({ path: join(SCRATCH, `failed-origin-${theme}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }
  troubleChecks(theme, 'M-L', troubles);
  record[`troubles-${theme}`] = troubles;
  facts[`origin-${theme}`] = record;
  await page.close();
}

mkdirSync(SCREENS, { recursive: true });
mkdirSync(SCRATCH, { recursive: true });
// The default download of the run before this one, kept before this run writes its own.
if (!existsSync(BASELINE) && existsSync(join(SCRATCH, 'default.svg'))) copyFileSync(join(SCRATCH, 'default.svg'), BASELINE);

const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', '${OWNER.handle}', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);

const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, args: [`--window-size=${WIDTH},${HEIGHT}`] });
try {
  const b = await makeWorkspace('Origin check', { [MAIN]: readFileSync(join(ROOT, ...ORIGIN_FILE.split('/')), 'utf8') }, made);
  await tour(browser, 'light', made, b);
  await origin(browser, 'light', b);
  await tour(browser, 'dark', made, b);
  await origin(browser, 'dark', b);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
}

// Each shot's two versions are the same size.
const sizeOf = (path: string): string => {
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
const sizes: Record<string, string> = {};
for (const base of ['1-opens', '2-drawing-only', '3-advanced', '4-png', '5-row', 'origin-export']) {
  let seen = '';
  let same = false;
  try {
    const light = sizeOf(join(SCREENS, `${base}-light.png`));
    const dark = sizeOf(join(SCREENS, `${base}-dark.png`));
    seen = `light ${light}, dark ${dark}`;
    same = light === dark;
    sizes[base] = light;
  } catch (err) {
    seen = `a version is missing: ${(err as Error).message}`;
  }
  check('both', `${base}: both versions are saved, the same size`, same, seen);
}
facts.screens = sizes;
facts.notes = notes;

const failed = checks.filter((c) => !c.pass);
writeFileSync(
  join(HERE, 'verify-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), passed: checks.length - failed.length, of: checks.length, checks, notes, facts }, null, 2)}\n`,
);
console.log(`\n${checks.length - failed.length} of ${checks.length} checks passed`);
for (const c of failed) console.log(`FAILED  ${c.theme}  ${c.name}  |  ${c.seen}`);
process.exit(failed.length ? 1 : 0);
