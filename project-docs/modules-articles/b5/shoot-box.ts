// The screenshots of the plywood-box post (series B, post 5), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account), the way b4's script does it
// (project-docs/modules-articles/b4/shoot-place-cards.ts). The workspace, "Desk box",
// holds every file of the post's sample samples/post68/04-box that a workspace holds: one
// program (main.pathogen), one module in parts/ and one data file in data/. The sample has
// no pathogen.json (one program), and the workspace writes its own project file; the
// tree's rows are printed, with whether pathogen.json is among them.
//
//   1  files      the Files panel open with both folders unfolded, main.pathogen in the
//                 editor, and the preview fitted: the five panels of the box on the cut
//                 layer and the fifteen rays on the etch layer
//   2  materials  data/materials.csv opened from the tree (a second tab): its five lines
//                 in the editor, and the preview still the same drawing
//   3  layers     main.pathogen in the editor again and the preview's inspector open
//                 (the preview's own "Toggle inspector" button): its Layers section lists
//                 the drawing's two layers, cut and etch, each with its swatch and eye
//
// Each shot is checked before it's saved: the tree's rows, the editor's visible lines, the
// preview's layers (cut and etch, the etch layer fifteen strokes), no error panel, no
// warning, no message. The account's name is in the site's header, so each shot is clipped
// below it, from the workspace's breadcrumb down (and the script stops if the name shows
// below that). The workspace and the account are deleted at the end, also when a step
// throws.
//
// With --export, the light theme's tour ends in the Export dialog (the breadcrumb's "More
// actions" menu, then Export), and prints what the post says of it: the SVG file the
// dialog's defaults write (and the one with "Include legend" on), and the height and the
// summary line the PDF settings give for an artwork 32.8 cm wide. The save dialog is the
// operating system's, which a headless browser can't answer, so window.showSaveFilePicker
// is replaced with one that keeps what the Download button writes; everything before it is
// the dialog's own code. The files go to tmp/b5/ (export-default.svg, export-legend.svg,
// export-facts.json), not into the repository.
//
// Retake when the workspace's chrome changes (the breadcrumb, the Files panel, the editor's
// tabs, the preview's controls, the inspector) or when the sample's files change.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/b5/shoot-box.ts
//   (--theme=light or --theme=dark takes one theme; --export adds the Export dialog's facts)

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post68', '04-box');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'b5');
const PREFIX = 'a-box-that-fits-its-plywood';
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Desk box';
const MAIN = 'main.pathogen';
const MATERIALS = 'data/materials.csv';

// The texts sent, and the project file the workspace writes itself.
const TEXTS = [MAIN, 'parts/joints.pathogen', MATERIALS];
const PROJECT = 'pathogen.json';
const FILES: Record<string, string> = Object.fromEntries(TEXTS.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
// One program, so the sample has no project file of its own.
if (existsSync(join(SAMPLE, PROJECT))) throw new Error(`the sample has a ${PROJECT} now: read its programs from it, as b4's script does`);
const PROGRAMS = [MAIN];
const FOLDERS = ['data', 'parts'];
const LAYERS = ['cut', 'etch'];
const RAYS = 15;
const MATERIAL_LINES = FILES[MATERIALS].split('\n').filter((line) => line.length > 0);
// A header and four sheets.
if (MATERIAL_LINES.length !== 5) throw new Error(`${MATERIALS} has ${MATERIAL_LINES.length} lines, not five`);
const WITH_EXPORT = process.argv.includes('--export');

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `b5-${tag}`, token: `b5-${randomUUID()}`, handle: `b5${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__tree = () => window.__deep('file-tree').shadowRoot;
  window.__pane = () => window.__deep('code-editor-pane');
  window.__cm = () => window.__pane()._editor;
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();
  // A shadow root's words, without its style sheet.
  window.__words = (root) => root ? [...root.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.textContent).join(' ').replace(/\\s+/g, ' ').trim() : '';
  window.__box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  window.__panel = () => {
    const panel = window.__deep('error-panel');
    if (!panel || !panel.classList.contains('visible')) return '';
    return window.__words(panel.shadowRoot) || 'visible';
  };
  window.__toasts = () => {
    const host = window.__deep('app-toast');
    return host && host.shadowRoot ? [...host.shadowRoot.querySelectorAll('.toast')].map((t) => window.__flat(t)) : [];
  };
  window.__inspector = () => window.__deep('inspector-panel');
  window.__modal = () => window.__deep('export-modal');
  // The editor's lines that are wholly inside its scroller, top to bottom.
  window.__visible = () => {
    const view = window.__cm();
    const s = view.scrollDOM.getBoundingClientRect();
    return [...view.contentDOM.querySelectorAll('.cm-line')]
      .filter((l) => { const r = l.getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= s.bottom + 1; })
      .map((l) => l.textContent);
  };`;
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

/** A real click at the middle of an element. */
async function click(page: Page, src: string): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.click(rect.x, rect.y);
}
const row = (path: string): string => `__tree().querySelector('[role="treeitem"][data-path="${path}"]')`;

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

async function newPage(browser: Browser, theme: string): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => {
    console.log(`dialog (${theme}): ${d.type()}: ${d.message()}`);
    void d.accept();
  });
  page.on('pageerror', (e) => console.log(`page error (${theme}): ${String(e)}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warn') console.log(`console ${m.type()} (${theme}): ${m.text().slice(0, 300)}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(`answered ${r.status()} (${theme}): ${r.request().method()} ${r.url().replace(OWNER.handle, '<handle>')}`);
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

async function openWorkspace(page: Page, url: string): Promise<void> {
  await go(page, url);
  await poll(page, `return __deep('file-tree') && __deep('#files-toggle') ? 1 : null;`);
  await poll(page, `return ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await pause(1500);
}

const fileOf = (name: string, theme: string): string =>
  join(IMAGES, `${PREFIX}-${name}${theme === 'dark' ? '.dark' : ''}.png`);

/**
 * The workspace, from its breadcrumb down, within the window. Stops if the account's name
 * is anywhere in what's shot.
 */
async function shoot(page: Page, name: string, theme: string): Promise<void> {
  const top = await ev<number>(page, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
  const png = await page.screenshot({ clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top }, captureBeyondViewport: false });
  const named = await ev<string>(
    page,
    `const walk = (root, out = []) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot, out);
         if (el.children.length === 0 && el.textContent.includes('${OWNER.handle}')) out.push(el);
       }
       return out;
     };
     return walk(document)
       .map((el) => el.getBoundingClientRect())
       .filter((r) => r.width && r.height && r.bottom > ${top})
       .map((r) => Math.round(r.left) + ',' + Math.round(r.top))
       .join(' ');`,
  );
  if (named) throw new Error(`${theme}: ${name}: the account's name is in the shot, at ${named}`);
  writeFileSync(fileOf(name, theme), png);
  console.log(`${theme}: ${name} shot (from ${top} px down)`);
}

/** No error, no error panel, nothing the compile warned of, no message over the page. */
async function clean(page: Page, theme: string, what: string): Promise<void> {
  const state = await ev<{ error: string | null; panel: string; toasts: string[]; status: string; warnings: string[] }>(
    page,
    `const s = (await import('/state/store.js')).store;
     return {
       error: s.get('error'),
       panel: __panel(),
       toasts: __toasts(),
       status: s.get('compilationStatus'),
       warnings: (s.get('warnings') ?? []).map((w) => w.message ?? String(w)),
     };`,
  );
  if (state.error || state.panel) throw new Error(`${theme}: ${what}: an error is showing: ${JSON.stringify(state)}`);
  if (state.warnings.length) throw new Error(`${theme}: ${what}: the compile warned: ${state.warnings.join(' | ')}`);
  if (state.toasts.length) throw new Error(`${theme}: ${what}: a message is showing: ${JSON.stringify(state.toasts)}`);
  if (state.status !== 'idle') throw new Error(`${theme}: ${what}: the preview is still ${state.status}`);
}

interface TreeRow {
  path: string;
  level: number;
  folder: boolean;
  expanded: string | null;
  badge: string;
  locked: boolean;
  selected: boolean;
  classes: string;
  text: string;
  box: number[];
}
/**
 * The tree lists every file, top to bottom, every folder unfolded, every row inside the
 * panel and the window. The workspace's own pathogen.json may be a row; nothing else may.
 */
async function treeComplete(page: Page, theme: string, what: string): Promise<TreeRow[]> {
  const tree = await ev<{ rows: TreeRow[]; list: number[]; scrolls: boolean }>(
    page,
    `const list = __tree().querySelector('.list');
     return {
       list: __box(list),
       scrolls: list.scrollHeight > list.clientHeight + 1,
       rows: [...__tree().querySelectorAll('[role="treeitem"]')].map((r) => ({
         path: r.dataset.path,
         level: Number(r.getAttribute('aria-level')),
         folder: r.classList.contains('folder'),
         expanded: r.getAttribute('aria-expanded'),
         badge: __flat(r.querySelector('.badge-main')),
         locked: !!r.querySelector('.lock'),
         selected: r.getAttribute('aria-selected') === 'true' || r.classList.contains('selected') || r.classList.contains('active'),
         classes: r.className,
         text: __flat(r),
         box: __box(r),
       })),
     };`,
  );
  const paths = tree.rows.map((r) => r.path);
  for (const path of [...FOLDERS, ...TEXTS]) {
    if (!paths.includes(path)) throw new Error(`${theme}: ${what}: the tree has no ${path}: ${paths.join(', ')}`);
  }
  const extra = paths.filter((path) => !FOLDERS.includes(path) && !TEXTS.includes(path) && path !== PROJECT);
  if (extra.length) throw new Error(`${theme}: ${what}: the tree lists more than the sample: ${extra.join(', ')}`);
  for (const r of tree.rows) {
    if (r.folder && r.expanded !== 'true') throw new Error(`${theme}: ${what}: the folder ${r.path} is folded`);
    const inside = r.box[2] > r.box[0] && r.box[1] >= tree.list[1] - 1 && r.box[3] <= tree.list[3] + 1 && r.box[3] <= HEIGHT && r.box[0] >= 0;
    if (!inside) throw new Error(`${theme}: ${what}: the row ${r.path} is cut off: ${r.box.join(',')} in ${tree.list.join(',')}`);
  }
  if (tree.scrolls) throw new Error(`${theme}: ${what}: the tree scrolls, so some of it is out of sight`);
  return tree.rows;
}
const treeLine = (rows: TreeRow[]): string =>
  rows
    .map((r) => `${'  '.repeat(r.level - 1)}${r.path.split('/').pop()}${r.folder ? '/' : ''}${r.badge ? ` [${r.badge}]` : ''}${r.locked ? ' [lock]' : ''}${r.selected ? ' (selected)' : ''}`)
    .join(' | ');

interface Layer {
  name: string;
  // Its paths' stroke and fill as drawn, and how many strokes it holds: an M each.
  stroke: string;
  fill: string;
  width: string;
  outlines: number;
  length: number;
}
interface Drawing {
  program: string;
  texts: string[];
  paths: number;
  layers: Layer[];
  // The length of each path's data, in the drawing's order: the same drawing every time.
  shape: string;
  drawing: number[];
  frame: number[];
}
/** The preview holds the box's drawing, whole and at a size that reads. */
async function previewDrawn(page: Page, theme: string, what: string): Promise<Drawing> {
  const drawing = await poll<Drawing>(
    page,
    `const rendered = ${store('renderedFiles')};
     if (!rendered || rendered.program !== ${JSON.stringify(MAIN)}) return null;
     const pane = __deep('svg-preview-pane'); const doc = pane._iframeDoc; if (!doc) return null;
     const svg = doc.getElementById('preview'); const layers = doc.getElementById('preview-layers');
     if (!svg || !layers || !svg.querySelectorAll('path').length) return null;
     const paths = [...svg.querySelectorAll('path')];
     const f = pane.getBoundingClientRect();
     const l = layers.getBoundingClientRect();
     const frame = [...pane.shadowRoot.querySelectorAll('iframe')][0].getBoundingClientRect();
     const view = doc.defaultView;
     return {
       program: rendered.program,
       texts: [...svg.querySelectorAll('text')].map((t) => __flat(t)),
       paths: paths.length,
       layers: [...svg.querySelectorAll('[data-layer-name]')].map((el) => {
         const own = el.tagName.toLowerCase() === 'path' ? [el] : [...el.querySelectorAll('path')];
         const data = own.map((p) => p.getAttribute('d') ?? '').join(' ');
         const style = view.getComputedStyle(own[0] ?? el);
         return { name: el.getAttribute('data-layer-name'), stroke: style.stroke, fill: style.fill, width: style.strokeWidth, outlines: (data.match(/M/gi) ?? []).length, length: data.length };
       }),
       shape: paths.map((p) => (p.getAttribute('d') ?? '').length).join(','),
       // The drawing in the window's own pixels: the frame's place plus its place in the frame.
       drawing: [Math.round(frame.left + l.left), Math.round(frame.top + l.top), Math.round(frame.left + l.right), Math.round(frame.top + l.bottom)],
       frame: [Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom)],
     };`,
    60_000,
  );
  const names = drawing.layers.map((layer) => layer.name);
  if (JSON.stringify(names) !== JSON.stringify(LAYERS)) throw new Error(`${theme}: ${what}: the preview's layers are ${names.join(', ')}, not ${LAYERS.join(' then ')}`);
  if (drawing.texts.length) throw new Error(`${theme}: ${what}: the preview has text: ${drawing.texts.join(' | ')}`);
  const etch = drawing.layers[1];
  if (etch.outlines !== RAYS) throw new Error(`${theme}: ${what}: the etch layer has ${etch.outlines} strokes, not ${RAYS}`);
  // Five panels, and more outlines than that only if a panel is cut in pieces.
  if (drawing.layers[0].outlines < 5) throw new Error(`${theme}: ${what}: the cut layer has ${drawing.layers[0].outlines} outlines, fewer than the box's five panels`);
  const [dl, dt, dr, db] = drawing.drawing;
  const [fl, ft, fr, fb] = drawing.frame;
  if (dl < fl || dt < ft || dr > fr || db > Math.min(fb, HEIGHT)) {
    throw new Error(`${theme}: ${what}: the drawing (${drawing.drawing.join(',')}) runs past the preview (${drawing.frame.join(',')})`);
  }
  // Fitted: the drawing takes most of the preview's height or of its width.
  const share = Math.max((db - dt) / (Math.min(fb, HEIGHT) - ft), (dr - dl) / (fr - fl));
  if (share < 0.75) throw new Error(`${theme}: ${what}: the drawing is small in the preview (${Math.round(share * 100)}% of it): ${drawing.drawing.join(',')} in ${drawing.frame.join(',')}`);
  return drawing;
}
const drawnLine = (d: Drawing): string =>
  `${d.program}, ${d.paths} paths; ${d.layers.map((l) => `${l.name}: ${l.outlines} strokes, stroke ${l.stroke} ${l.width}, fill ${l.fill}`).join('; ')}; the drawing at ${d.drawing.join(',')} in the preview at ${d.frame.join(',')}`;

/** The preview's Fit, in its zoom controls; then the pointer off the controls. */
async function fitPreview(page: Page, theme: string): Promise<void> {
  const fit = await poll<{ x: number; y: number; label: string }>(
    page,
    `const walk = (root) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.tagName === 'BUTTON' && el.textContent.trim() === 'Fit') return el;
         if (el.shadowRoot) { const f = walk(el.shadowRoot); if (f) return f; }
       }
       return null;
     };
     const b = walk(__deep('svg-preview-pane').shadowRoot) ?? walk(__deep('workspace-view').shadowRoot); if (!b) return null;
     const r = b.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, label: b.title || b.getAttribute('aria-label') || 'Fit' } : null;`,
  );
  await page.mouse.click(fit.x, fit.y);
  console.log(`${theme}: clicked the preview's Fit ("${fit.label}")`);
  await rest(page);
}
/**
 * The pointer off the controls, so nothing of its own shows there; then the preview at rest.
 * It stays in the preview's corner, also with the inspector beside the preview: the zoom
 * controls fade when the pointer is anywhere else.
 */
async function rest(page: Page): Promise<void> {
  const right = await ev<number>(page, `return Math.round(__deep('svg-preview-pane').getBoundingClientRect().right);`);
  await page.mouse.move(Math.min(WIDTH, right) - 6, HEIGHT - 6);
  await pause(900);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
}

/**
 * What sits with the preview's zoom controls, printed: the zoom pill's buttons and its
 * percentage, and the program chip, which a workspace with one program may not show.
 */
async function controlsRead(page: Page, theme: string, what: string): Promise<void> {
  const read = await ev<{ pill: string; chip: string }>(
    page,
    `const pane = __deep('svg-preview-pane');
     const pill = pane.shadowRoot.querySelector('pathogen-zoom-pill');
     const parts = pill && pill.shadowRoot
       ? [...pill.shadowRoot.querySelectorAll('button, input')].filter((el) => el.getBoundingClientRect().width > 0).map((el) => el.tagName === 'INPUT' ? '[' + el.value + ']' : (__flat(el) || el.title || el.getAttribute('aria-label') || '?'))
       : [];
     const host = __deep('program-chip'); const pick = host && host.shadowRoot ? host.shadowRoot.querySelector('.pick') : null;
     const shown = !!pick && !host.hidden && pick.getBoundingClientRect().width > 0;
     return {
       pill: parts.join(' ') + ' | all its words: ' + (pill && pill.shadowRoot ? __words(pill.shadowRoot) : ''),
       chip: !host || !pick ? 'not on the page' : shown ? 'reads "' + __flat(pick.querySelector('.name')) + '" (title "' + pick.title + '") at ' + __box(pick).join(',') : 'hidden',
     };`,
  );
  console.log(`${theme}: ${what}: the zoom controls: ${read.pill}`);
  console.log(`${theme}: ${what}: the program chip is ${read.chip}`);
}

type Stored = Record<string, { text?: string }>;
/** Every file as stored is the sample's. */
function sameAsSample(files: Stored, when: string): void {
  for (const path of TEXTS) {
    if (files[path]?.text !== FILES[path]) throw new Error(`${path} ${when} differs from the sample: ${Object.keys(files).join(', ')}`);
  }
}

interface Saved {
  name: string;
  type: string;
  text: string;
}
interface Outline {
  depth: number;
  tag: string;
  attrs: string;
  text: string;
}
/** Every element of an SVG file, in order: its tag, its attributes (a long value cut short) and its own text. */
async function outlineOf(page: Page, text: string): Promise<Outline[]> {
  return ev<Outline[]>(
    page,
    `const doc = new DOMParser().parseFromString(${JSON.stringify(text)}, 'image/svg+xml');
     const out = [];
     const walk = (el, depth) => {
       const own = [...el.childNodes].filter((n) => n.nodeType === 3 || n.nodeType === 4).map((n) => n.nodeValue).join('').replace(/\\s+/g, ' ').trim();
       out.push({
         depth,
         tag: el.tagName,
         attrs: [...el.attributes].map((a) => a.name + '="' + (a.value.length > 90 ? a.value.slice(0, 60) + '… (' + a.value.length + ' characters)' : a.value) + '"').join(' '),
         text: own.length > 140 ? own.slice(0, 140) + '… (' + own.length + ' characters)' : own,
       });
       for (const child of el.children) walk(child, depth + 1);
     };
     walk(doc.documentElement, 0);
     return out;`,
  );
}
const outlineLines = (outline: Outline[]): string =>
  outline.map((o) => `${'  '.repeat(o.depth)}<${o.tag}${o.attrs ? ` ${o.attrs}` : ''}>${o.text ? ` ${o.text}` : ''}`).join('\n');
/** An element's opening, from its `<` to where its d attribute starts (or to its `>`). */
function openingOf(text: string, layer: string): string {
  const at = text.indexOf(`data-layer-name="${layer}"`);
  if (at < 0) return '(not in the file)';
  const from = text.lastIndexOf('<', at);
  const d = text.indexOf(' d="', from);
  const end = text.indexOf('>', from);
  return d > 0 && d < end ? `${text.slice(from, d)} d="…` : text.slice(from, end + 1);
}

/** The Download button, pressed; what it wrote, and what the dialog said under its settings. */
async function download(page: Page, n: number): Promise<{ saved: Saved; status: string }> {
  await click(page, `__modal().shadowRoot.querySelector('.download-btn')`);
  await poll(page, `const m = __modal(); const s = __flat(m.shadowRoot.querySelector('.export-status')); return (window.__saved ?? []).length >= ${n} || s ? 1 : null;`, 60_000);
  await pause(300);
  const got = await ev<{ saved: Saved[]; status: string }>(page, `return { saved: window.__saved ?? [], status: __flat(__modal().shadowRoot.querySelector('.export-status')) };`);
  if (got.saved.length < n) throw new Error(`the Download button wrote nothing; the dialog says: ${got.status}`);
  return { saved: got.saved[n - 1], status: got.status };
}

/** The Export dialog, opened from the breadcrumb's menu: the SVG its defaults write, and the PDF's sizes. */
async function exportFacts(page: Page, theme: string): Promise<void> {
  const facts: Record<string, unknown> = {};
  // The operating system's save dialog can't be answered here: keep what the button writes.
  await ev(
    page,
    `window.__saved = [];
     window.showSaveFilePicker = async (opts) => ({
       createWritable: async () => ({
         write: async (blob) => { window.__saved.push({ name: opts.suggestedName, type: blob.type, text: await blob.text() }); },
         close: async () => {},
       }),
     });
     return 1;`,
  );
  const crumb = `__deep('app-breadcrumb').shadowRoot`;
  await click(page, `${crumb}.querySelector('.menu-btn')`);
  await poll(page, `const b = ${crumb}.querySelector('.menu-dropdown [data-action="export"]'); return b && b.getBoundingClientRect().width ? 1 : null;`);
  const menu = await ev<string>(page, `return [...${crumb}.querySelectorAll('.menu-dropdown [data-action]')].map((b) => __flat(b) + (b.disabled ? ' (off)' : '')).join(' | ');`);
  console.log(`${theme}: export: the "More actions" menu: ${menu}`);
  await click(page, `${crumb}.querySelector('.menu-dropdown [data-action="export"]')`);
  await poll(page, `return __modal().classList.contains('open') && __modal().shadowRoot.querySelector('.preview-area svg') ? 1 : null;`);
  await pause(600);

  const m = `__modal().shadowRoot`;
  const defaults = await ev<Record<string, unknown>>(
    page,
    `const root = ${m};
     return {
       title: __flat(root.querySelector('.form-header h2')),
       format: [...root.querySelectorAll('.format-toggle button')].map((b) => __flat(b) + (b.classList.contains('active') ? ' (chosen)' : '')).join(' | '),
       includeLegend: root.querySelector('#include-legend').getAttribute('aria-checked'),
       legendNote: __flat(root.querySelector('.legend-toggle-row + .row-note')),
       advancedOpen: root.querySelector('.advanced-settings').open,
       showGrid: root.querySelector('#export-grid-enabled').checked,
       precision: root.querySelector('#export-precision').selectedOptions[0].textContent,
       button: __flat(root.querySelector('.download-btn')),
       background: (await import('/state/store.js')).store.get('background'),
     };`,
  );
  console.log(`${theme}: export: the dialog as it opens: ${JSON.stringify(defaults)}`);
  facts.dialog = defaults;

  // A. The SVG, as the defaults write it.
  const first = await download(page, 1);
  writeFileSync(join(SCRATCH, 'export-default.svg'), first.saved.text);
  const svgTag = first.saved.text.match(/<svg[^>]*>/)?.[0] ?? '(no <svg> tag)';
  const firstOutline = await outlineOf(page, first.saved.text);
  console.log(`${theme}: export A: wrote ${first.saved.name} (${first.saved.type}), ${first.saved.text.length} characters${first.status ? `; the dialog says: ${first.status}` : ''}`);
  console.log(`${theme}: export A: its first line: ${first.saved.text.split('\n')[0]}`);
  console.log(`${theme}: export A: its <svg> tag: ${svgTag}`);
  for (const layer of LAYERS) console.log(`${theme}: export A: the ${layer} layer opens: ${openingOf(first.saved.text, layer)}`);
  console.log(`${theme}: export A: every element of the file:\n${outlineLines(firstOutline)}`);
  facts.svgDefault = { name: first.saved.name, characters: first.saved.text.length, svgTag, layers: Object.fromEntries(LAYERS.map((l) => [l, openingOf(first.saved.text, l)])), outline: firstOutline };

  // The same with "Include legend" on: the one control the dialog has for the corner's line.
  await click(page, `${m}.querySelector('#include-legend')`);
  await poll(page, `return ${m}.querySelector('#include-legend').getAttribute('aria-checked') === 'true' ? 1 : null;`);
  await pause(600);
  const second = await download(page, 2);
  writeFileSync(join(SCRATCH, 'export-legend.svg'), second.saved.text);
  const secondOutline = await outlineOf(page, second.saved.text);
  console.log(`${theme}: export A, legend on: wrote ${second.saved.name}, ${second.saved.text.length} characters${second.status ? `; the dialog says: ${second.status}` : ''}`);
  console.log(`${theme}: export A, legend on: the file's top-level elements: ${secondOutline.filter((o) => o.depth === 1).map((o) => `<${o.tag} ${o.attrs}>`).join(' ')}`);
  console.log(`${theme}: export A, legend on: ${secondOutline.length} elements; the words in it: ${secondOutline.filter((o) => o.text && o.tag !== 'style').map((o) => o.text).join(' / ').slice(0, 600)}`);
  facts.svgLegend = { characters: second.saved.text.length, topLevel: secondOutline.filter((o) => o.depth === 1), elements: secondOutline.length };
  await click(page, `${m}.querySelector('#include-legend')`);
  await poll(page, `return ${m}.querySelector('#include-legend').getAttribute('aria-checked') === 'false' ? 1 : null;`);

  // Every switch, checkbox and list the dialog shows for an SVG, by its label.
  const controls = await ev<string>(
    page,
    `const root = ${m};
     return [...root.querySelectorAll('input, select, textarea, button.switch')]
       .filter((el) => el.getBoundingClientRect().width > 0 || el.closest('.advanced-settings'))
       .map((el) => { const label = el.id ? root.querySelector('label[for="' + el.id + '"]') : null; return (label ? __flat(label) : el.id) + (el.closest('.advanced-settings') ? ' (advanced)' : ''); })
       .join(' | ');`,
  );
  console.log(`${theme}: export A: the dialog's controls for an SVG: ${controls}`);
  facts.svgControls = controls;

  // B. The PDF: "Match artwork", centimeters, and 32.8 typed as the artwork's width.
  await click(page, `${m}.querySelector('.format-toggle button[data-format="pdf"]')`);
  await poll(page, `return !${m}.querySelector('.pdf-settings').hidden ? 1 : null;`);
  const before = await ev<Record<string, string>>(
    page,
    `const root = ${m};
     return { pageSize: root.querySelector('#pdf-page-size').selectedOptions[0].textContent, unit: root.querySelector('#pdf-unit').selectedOptions[0].textContent, w: root.querySelector('#pdf-art-w').value, h: root.querySelector('#pdf-art-h').value, margin: root.querySelector('#pdf-margin').value, summary: __flat(root.querySelector('#pdf-summary')) };`,
  );
  console.log(`${theme}: export B: the PDF settings as they open: ${JSON.stringify(before)}`);
  const choose = async (id: string, value: string): Promise<void> => {
    await ev(page, `const el = ${m}.querySelector('#${id}'); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
    await poll(page, `return ${m}.querySelector('#${id}').value === ${JSON.stringify(value)} ? 1 : null;`);
  };
  await choose('pdf-page-size', 'match');
  await choose('pdf-unit', 'cm');
  await ev(page, `${m}.querySelector('#pdf-art-w').scrollIntoView({ block: 'center' }); return 1;`);
  await pause(200);
  // The width typed with the keyboard, over what the field held.
  await click(page, `${m}.querySelector('#pdf-art-w')`);
  await ev(page, `${m}.querySelector('#pdf-art-w').select(); return 1;`);
  await page.keyboard.type('32.8');
  await pause(300);
  const pdf = await ev<Record<string, unknown>>(
    page,
    `const root = ${m};
     return {
       pageSize: root.querySelector('#pdf-page-size').selectedOptions[0].textContent,
       unit: root.querySelector('#pdf-unit').selectedOptions[0].textContent,
       width: root.querySelector('#pdf-art-w').value,
       height: root.querySelector('#pdf-art-h').value,
       suffixes: [...new Set([...root.querySelectorAll('#pdf-artwork-row .unit-suffix')].map((s) => s.textContent))].join(','),
       margin: root.querySelector('#pdf-margin').value,
       summary: root.querySelector('#pdf-summary').textContent,
       summaryIsError: root.querySelector('#pdf-summary').classList.contains('error'),
       bleed: root.querySelector('#pdf-print-prep').checked,
       artwork: [...root.querySelectorAll('.artwork-toggle button')].filter((b) => b.classList.contains('active')).map((b) => __flat(b)).join(','),
       button: __flat(root.querySelector('.download-btn')),
     };`,
  );
  console.log(`${theme}: export B: with 32.8 typed: ${JSON.stringify(pdf)}`);
  facts.pdf = { before, after: pdf };
  await page.screenshot({ path: join(SCRATCH, 'export-pdf-dialog.png'), captureBeyondViewport: false });

  await click(page, `${m}.querySelector('.cancel-btn')`);
  await poll(page, `return !__modal().classList.contains('open') ? 1 : null;`);
  writeFileSync(join(SCRATCH, 'export-facts.json'), `${JSON.stringify(facts, null, 2)}\n`);
}

async function tour(browser: Browser, theme: string, made: string[], withExport: boolean): Promise<void> {
  const texts = Object.fromEntries(TEXTS.map((path) => [path, { text: FILES[path] }]));
  const created = await api('POST', '/workspace', { name: NAME, files: texts, folders: [], entryPoints: PROGRAMS });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);

  const stored = await api('GET', `/workspace/${id}`);
  const files = (stored.files ?? {}) as Stored;
  sameAsSample(files, 'as stored');
  if (JSON.stringify(stored.entryPoints) !== JSON.stringify(PROGRAMS)) {
    throw new Error(`the workspace's programs are ${JSON.stringify(stored.entryPoints)}, not ${JSON.stringify(PROGRAMS)}`);
  }
  console.log(`${theme}: the workspace as stored holds ${Object.keys(files).join(', ')}`);
  const url = `${APP}/workspace/${created.slug as string}--${id}`;

  const page = await newPage(browser, theme);
  await openWorkspace(page, url);
  // The toggles remember their state: the tree open, the Console shut, the inspector shut.
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await ev(page, `const t = __deep('#console-toggle'); if (t && t.getAttribute('aria-pressed') === 'true') t.click(); return 1;`);
  if (await ev<boolean>(page, `return !!${store('inspectorOpen')};`)) {
    console.log(`${theme}: the inspector came open: closed with its own button`);
    await click(page, `__inspector().shadowRoot.querySelector('.close-btn')`);
    await poll(page, `return !${store('inspectorOpen')} ? 1 : null;`);
  }
  await poll(page, `return ${row(MAIN)} ? 1 : null;`);
  for (const folder of FOLDERS) {
    await poll(page, `return ${row(folder)} ? 1 : null;`);
    const folded = await ev<boolean>(page, `return ${row(folder)}.getAttribute('aria-expanded') === 'false';`);
    console.log(`${theme}: the folder ${folder} came ${folded ? 'folded: clicked to unfold it' : 'unfolded'}`);
    if (folded) await click(page, row(folder));
    await poll(page, `return ${row(folder)}.getAttribute('aria-expanded') === 'true' ? 1 : null;`);
  }
  await poll(page, `return ${TEXTS.filter((path) => path !== MAIN).map((path) => row(path)).join(' && ')} ? 1 : null;`);
  // Nothing has changed yet, so nothing is saved: drawn is enough.
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);

  // 1. The files: the tree, main.pathogen in the editor, the box's panels in the preview.
  await click(page, row(MAIN));
  await poll(page, `return __pane().activePath === ${JSON.stringify(MAIN)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[MAIN])} ? 1 : null;`);
  await fitPreview(page, theme);

  const crumb = await ev<string>(page, `return __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav.breadcrumb'));`);
  if (!crumb.includes(NAME)) throw new Error(`${theme}: the breadcrumb doesn't name the workspace: ${crumb}`);
  const tabs = `[...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].map((t) => __flat(t.querySelector('.label')) + (t.getAttribute('aria-selected') === 'true' ? ' (open)' : '')).join(', ')`;
  let rows = await treeComplete(page, theme, 'files');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  console.log(`${theme}: the rows' words: ${rows.map((r) => `${r.path}: "${r.text}"`).join(' | ')}`);
  console.log(`${theme}: the rows' classes: ${rows.map((r) => `${r.path}: ${r.classes}`).join(' | ')}`);
  console.log(`${theme}: ${PROJECT} is ${rows.some((r) => r.path === PROJECT) ? 'a row of the tree' : 'not in the tree'}`);
  console.log(`${theme}: the Files panel's words: ${await ev<string>(page, `return __words(__tree());`)}`);
  console.log(`${theme}: the breadcrumb: ${crumb}`);
  console.log(`${theme}: the tabs: ${await ev<string>(page, `return ${tabs};`)}`);
  const mainDrawn = await previewDrawn(page, theme, 'files');
  console.log(`${theme}: the preview: ${drawnLine(mainDrawn)}`);
  const first = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${first.length} lines of ${MAIN}, "${first[0]}" to "${first[first.length - 1]}"`);
  if (!first.some((l) => l.includes('import * as kit from "./parts/joints.pathogen";'))) throw new Error(`${theme}: files: the editor doesn't show ${MAIN}'s imports`);
  await controlsRead(page, theme, 'files');
  await clean(page, theme, 'files');
  await shoot(page, 'files', theme);

  // 2. The materials: data/materials.csv, opened from the tree.
  await click(page, row(MATERIALS));
  await poll(page, `return __pane().activePath === ${JSON.stringify(MATERIALS)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[MATERIALS])} ? 1 : null;`);
  await rest(page);

  const lines = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${lines.length} lines of ${MATERIALS}: ${lines.map((l) => `"${l}"`).join(' ')}`);
  for (const line of MATERIAL_LINES) {
    if (!lines.includes(line)) throw new Error(`${theme}: materials: the editor doesn't show the line ${line}`);
  }
  const marks = await ev<number>(page, `return __cm().dom.querySelectorAll('.cm-error-char, .cm-warning-char, .cm-lintRange').length;`);
  if (marks) throw new Error(`${theme}: materials: the editor marks ${marks} problem(s) in ${MATERIALS}`);
  const materialTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${materialTabs}`);
  if (materialTabs !== 'main, materials.csv (open)')throw new Error(`${theme}: materials: the tabs are ${materialTabs}`);
  rows = await treeComplete(page, theme, 'materials');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  // Opening a data file leaves the preview on the program: the same drawing, path for path.
  const stillDrawn = await previewDrawn(page, theme, 'materials');
  console.log(`${theme}: the preview: ${drawnLine(stillDrawn)}`);
  if (stillDrawn.shape !== mainDrawn.shape) throw new Error(`${theme}: materials: the preview's paths changed when ${MATERIALS} was opened`);
  await controlsRead(page, theme, 'materials');
  await clean(page, theme, 'materials');
  await shoot(page, 'materials', theme);

  // 3. The layers: main.pathogen again, and the inspector opened with the preview's own button.
  await click(page, row(MAIN));
  await poll(page, `return __pane().activePath === ${JSON.stringify(MAIN)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[MAIN])} ? 1 : null;`);
  const opener = `__deep('svg-preview-pane').shadowRoot.querySelector('#inspector-open-btn')`;
  console.log(`${theme}: the inspector's button: "${await ev<string>(page, `return ${opener}.title;`)}" at ${(await ev<number[]>(page, `return __box(${opener});`)).join(',')}`);
  await click(page, opener);
  await poll(page, `return ${store('inspectorOpen')} && __inspector().classList.contains('open') && __inspector().shadowRoot.querySelector('layers-panel').shadowRoot.querySelectorAll('.layer-row').length >= ${LAYERS.length} ? 1 : null;`);
  await pause(900);
  // The preview is narrower with the inspector beside it: fitted again.
  await fitPreview(page, theme);

  interface Section {
    tag: string;
    header: string;
    words: string;
    box: number[];
  }
  interface LayerRow {
    name: string;
    badge: string;
    dot: string;
    dotBox: number[];
    eye: string;
    eyeLabel: string;
    box: number[];
  }
  const inspector = await ev<{ header: string; close: string; box: number[]; pane: number[]; frame: number[]; sections: Section[]; rows: LayerRow[]; badge: string }>(
    page,
    `const host = __inspector(); const root = host.shadowRoot;
     const layers = root.querySelector('layers-panel').shadowRoot;
     const pane = __deep('svg-preview-pane');
     return {
       header: __flat(root.querySelector('.inspector-header span')),
       close: root.querySelector('.close-btn').title,
       box: __box(root.querySelector('.inspector')),
       pane: __box(pane),
       frame: __box([...pane.shadowRoot.querySelectorAll('iframe')][0]),
       sections: [...root.querySelectorAll('canvas-panel, layers-panel, palette-panel, cssvar-panel')].map((el) => ({
         tag: el.tagName.toLowerCase(),
         header: __flat(el.shadowRoot.querySelector('.panel-header')),
         words: __words(el.shadowRoot),
         box: __box(el),
       })),
       badge: __flat(layers.querySelector('.badge')),
       rows: [...layers.querySelectorAll('.layer-row')].map((r) => ({
         name: __flat(r.querySelector('.layer-name')),
         badge: __flat(r.querySelector('.type-badge')),
         dot: getComputedStyle(r.querySelector('.color-dot')).backgroundColor + ' (set as ' + r.querySelector('.color-dot').getAttribute('style') + ')',
         dotBox: __box(r.querySelector('.color-dot')),
         eye: r.querySelector('.eye-btn').title,
         eyeLabel: r.querySelector('.eye-btn').getAttribute('aria-label'),
         box: __box(r),
       })),
     };`,
  );
  console.log(`${theme}: the inspector: headed "${inspector.header}" (its close button: "${inspector.close}"), at ${inspector.box.join(',')}; the preview pane at ${inspector.pane.join(',')}, its frame at ${inspector.frame.join(',')}`);
  for (const section of inspector.sections) console.log(`${theme}: the inspector's ${section.tag} at ${section.box.join(',')}: header "${section.header}"; words: ${section.words}`);
  console.log(`${theme}: the Layers section's count: "${inspector.badge}"; its rows: ${inspector.rows.map((r) => `${r.name} [${r.badge}] swatch ${r.dot} at ${r.dotBox.join(',')}, eye "${r.eye}" (${r.eyeLabel}), row at ${r.box.join(',')}`).join(' | ')}`);
  if (JSON.stringify(inspector.rows.map((r) => r.name)) !== JSON.stringify(LAYERS)) throw new Error(`${theme}: layers: the list's rows are ${inspector.rows.map((r) => r.name).join(', ')}, not ${LAYERS.join(' then ')}`);
  for (const r of inspector.rows) {
    if (r.box[3] > HEIGHT || r.box[2] > WIDTH || r.box[0] < 0) throw new Error(`${theme}: layers: the row ${r.name} is out of the window: ${r.box.join(',')}`);
    if (r.eye !== 'Hide layer') throw new Error(`${theme}: layers: the layer ${r.name} is hidden (its eye reads "${r.eye}")`);
  }
  const layerTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${layerTabs}`);
  if (layerTabs !== 'main (open), materials.csv')throw new Error(`${theme}: layers: the tabs are ${layerTabs}`);
  rows = await treeComplete(page, theme, 'layers');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  const layersDrawn = await previewDrawn(page, theme, 'layers');
  console.log(`${theme}: the preview: ${drawnLine(layersDrawn)}`);
  if (layersDrawn.shape !== mainDrawn.shape) throw new Error(`${theme}: layers: the preview's paths changed when the inspector was opened`);
  // The whole drawing shows beside the list, not under it.
  if (layersDrawn.drawing[2] > inspector.box[0] && layersDrawn.drawing[0] < inspector.box[2]) {
    throw new Error(`${theme}: layers: the drawing (${layersDrawn.drawing.join(',')}) is under the inspector (${inspector.box.join(',')})`);
  }
  const again = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${again.length} lines of ${MAIN}, "${again[0]}" to "${again[again.length - 1]}"`);
  if (!again.some((l) => l.includes('import * as kit from "./parts/joints.pathogen";'))) throw new Error(`${theme}: layers: the editor doesn't show ${MAIN}'s imports`);
  await controlsRead(page, theme, 'layers');
  await clean(page, theme, 'layers');
  await shoot(page, 'layers', theme);

  // The inspector shut again, with its own button.
  await click(page, `__inspector().shadowRoot.querySelector('.close-btn')`);
  await poll(page, `return !${store('inspectorOpen')} ? 1 : null;`);

  if (withExport) await exportFacts(page, theme);

  // Nothing was edited: every file is still the sample's, and the main is still main.pathogen.
  const after = await api('GET', `/workspace/${id}`);
  sameAsSample((after.files ?? {}) as Stored, 'after the shots');
  if (JSON.stringify(after.entryPoints) !== JSON.stringify(PROGRAMS)) throw new Error(`${theme}: the programs changed during the shots: ${JSON.stringify(after.entryPoints)}`);
  await page.close();

  const gone = await api('DELETE', `/workspace/${id}`);
  if (gone.status === 200) made.splice(made.indexOf(id), 1);
}

mkdirSync(IMAGES, { recursive: true });
mkdirSync(SCRATCH, { recursive: true });
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', '${OWNER.handle}', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);

const only = process.argv.find((a) => a.startsWith('--theme='))?.slice('--theme='.length);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, args: [`--window-size=${WIDTH},${HEIGHT}`] });
try {
  let exported = false;
  for (const theme of ['light', 'dark']) {
    if (only && only !== theme) continue;
    // The Export dialog's facts once, in the first theme taken.
    await tour(browser, theme, made, WITH_EXPORT && !exported);
    exported = true;
  }
} catch (err) {
  // What each open page showed when the step threw, for whoever fixes it.
  let n = 0;
  for (const page of await browser.pages()) {
    if (page.url() === 'about:blank') continue;
    n += 1;
    await page.screenshot({ path: join(SCRATCH, `shoot-failed-${n}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }
  console.log(`failed: ${n} page(s) shot to tmp/b5/shoot-failed-*.png`);
  throw err;
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
}

// Each shot's two versions are the same size, as the blog's build asks.
const sizeOf = (path: string): string => {
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
for (const name of ['files', 'materials', 'layers']) {
  const light = fileOf(name, 'light');
  const dark = fileOf(name, 'dark');
  if (!existsSync(light) || !existsSync(dark)) throw new Error(`${name}: a version is missing (run both themes once)`);
  console.log(`${PREFIX}-${name}: ${sizeOf(light)}`);
  if (sizeOf(light) !== sizeOf(dark)) throw new Error(`${name}: light is ${sizeOf(light)}, dark is ${sizeOf(dark)}`);
}
// The post before this one, for the size its shots were taken at.
const model = join(IMAGES, 'one-guest-list-every-place-card-files.png');
if (existsSync(model)) console.log(`(b4's files shot is ${sizeOf(model)})`);
console.log('done');
