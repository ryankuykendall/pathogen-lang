// The screenshots of the carton post (series B, post 6), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account), the way b4's and b5's scripts do it
// (project-docs/modules-articles/b4/shoot-place-cards.ts, b5/shoot-box.ts). The workspace,
// "Cartons", holds every file of the post's sample samples/post69/04-carton that a
// workspace holds: three programs (main.pathogen, the main, large.pathogen and
// section.pathogen), one module in parts/ and one YAML data file in data/. The programs and
// their order are read from the
// sample's pathogen.json, and the workspace writes its own project file; the tree's rows
// are printed, with whether pathogen.json is among them.
//
//   1  files     the Files panel open with both folders unfolded, main.pathogen in the
//                editor, and the preview fitted: main's blank (the board, its cut line, its
//                crease lines and a name on each part)
//   2  board     data/board.yaml opened from the tree (a second tab), scrolled to its top,
//                and the preview still main's blank
//   3  programs  large.pathogen in the editor (a third tab), large chosen with the program
//                chip beside the zoom controls, the preview fitted on large's blank, and the
//                chip's list open again (choosing a row closes it): headed "Programs 3", its
//                three rows (main, large, section), each with its miniature, and the check
//                on large alone
//
// Each shot is checked before it's saved: the tree's rows, the program that drew, the
// preview's layers and its words (the same as the sample's own drawing of that program),
// the editor's visible lines, no error panel, no warning, no message. The account's name
// is in the site's header, so each shot is clipped below it, from the workspace's
// breadcrumb down (and the script stops if the name shows below that). The workspace and
// the account are deleted at the end, also when a step throws.
//
// Retake when the workspace's chrome changes (the breadcrumb, the Files panel, the editor's
// tabs, the preview's controls, the program chip and its list) or when the sample's files
// change.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/b6/shoot-carton.ts
//   (--theme=light or --theme=dark takes one theme)

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post69', '04-carton');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'b6');
const PREFIX = 'a-carton-from-three-numbers';
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Cartons';
const MAIN = 'main.pathogen';
const LARGE = 'large.pathogen';
const SECTION = 'section.pathogen';
const BOARD = 'data/board.yaml';
const KIT = 'parts/carton.pathogen';
const SHOTS = ['files', 'board', 'programs'];

// The texts sent, and the project file the workspace writes itself.
const TEXTS = [MAIN, LARGE, SECTION, KIT, BOARD];
const PROJECT = 'pathogen.json';
const FILES: Record<string, string> = Object.fromEntries(TEXTS.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
// The sample's programs, in its own project file's order: main first.
const PROGRAMS = (JSON.parse(readFileSync(join(SAMPLE, PROJECT), 'utf8')) as { entryPoints: string[] }).entryPoints;
if (JSON.stringify(PROGRAMS) !== JSON.stringify([MAIN, LARGE, SECTION])) throw new Error(`the sample's programs are ${JSON.stringify(PROGRAMS)}, not ${MAIN}, ${LARGE}, then ${SECTION}`);
const FOLDERS = ['data', 'parts'];
// The tree's rows, top to bottom, as the post's alt text reads them: the folders first, each
// with its file, then the programs by name. The workspace's own pathogen.json comes last.
const TREE = ['data', BOARD, 'parts', KIT, LARGE, MAIN, SECTION];
// The layers of a blank, as a program names them: the notes group holds board and names.
const LAYERS = ['notes', 'sheet', 'names', 'cut', 'crease'];
const BOARD_LINES = FILES[BOARD].split('\n');
if (BOARD_LINES[BOARD_LINES.length - 1] === '') BOARD_LINES.pop();
const IMPORT_LINE = 'import * as kit from "./parts/carton.pathogen";';

/** The words in the sample's own drawing of a program (compile:samples), sorted. */
function sampleWords(program: string): string[] {
  const svg = readFileSync(join(SAMPLE, program.replace(/\.pathogen$/, '.svg')), 'utf8');
  const words = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  if (words.length === 0) throw new Error(`the sample's drawing of ${program} has no words to compare with`);
  return words.sort();
}
const WORDS: Record<string, string[]> = Object.fromEntries(PROGRAMS.map((program) => [program, sampleWords(program)]));
if (new Set(PROGRAMS.map((program) => JSON.stringify(WORDS[program]))).size !== PROGRAMS.length) throw new Error('two of the programs draw the same words: nothing tells their previews apart');

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `b6-${tag}`, token: `b6-${randomUUID()}`, handle: `b6${tag}` };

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
  window.__chip = () => window.__deep('program-chip').shadowRoot;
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
  // The order the post's alt text gives: section.pathogen after main.pathogen, and the
  // workspace's own project file, when it is a row, last and locked.
  const order = paths.filter((path) => path !== PROJECT);
  if (JSON.stringify(order) !== JSON.stringify(TREE)) throw new Error(`${theme}: ${what}: the tree's rows are in the order ${paths.join(', ')}, not ${TREE.join(', ')}`);
  const project = tree.rows.find((r) => r.path === PROJECT);
  if (project && (paths[paths.length - 1] !== PROJECT || !project.locked)) throw new Error(`${theme}: ${what}: ${PROJECT} is a row of the tree but not the last, or it has no lock: ${paths.join(', ')}`);
  return tree.rows;
}
const treeLine = (rows: TreeRow[]): string =>
  rows
    .map((r) => `${'  '.repeat(r.level - 1)}${r.path.split('/').pop()}${r.folder ? '/' : ''}${r.badge ? ` [${r.badge}]` : ''}${r.locked ? ' [lock]' : ''}${r.selected ? ' (selected)' : ''}`)
    .join(' | ');

interface Layer {
  name: string;
  tag: string;
  stroke: string;
  fill: string;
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
/** The preview holds the blank of `program`, whole and at a size that reads. */
async function previewDrawn(page: Page, theme: string, what: string, program: string): Promise<Drawing> {
  const drawing = await poll<Drawing>(
    page,
    `const rendered = ${store('renderedFiles')};
     if (!rendered || rendered.program !== ${JSON.stringify(program)}) return null;
     const pane = __deep('svg-preview-pane'); const doc = pane._iframeDoc; if (!doc) return null;
     const svg = doc.getElementById('preview'); const layers = doc.getElementById('preview-layers');
     if (!svg || !layers || !svg.querySelectorAll('path').length) return null;
     const paths = [...svg.querySelectorAll('path')];
     const f = pane.getBoundingClientRect();
     const l = layers.getBoundingClientRect();
     const frame = [...pane.shadowRoot.querySelectorAll('iframe')][0].getBoundingClientRect();
     const view = doc.defaultView;
     const seen = new Set();
     return {
       program: rendered.program,
       texts: [...svg.querySelectorAll('text')].map((t) => __flat(t)),
       paths: paths.length,
       // Each layer once, by its first element (a text layer is an element a line).
       layers: [...svg.querySelectorAll('[data-layer-name]')].filter((el) => { const n = el.getAttribute('data-layer-name'); if (seen.has(n)) return false; seen.add(n); return true; }).map((el) => {
         const style = view.getComputedStyle(el);
         return { name: el.getAttribute('data-layer-name'), tag: el.tagName.toLowerCase(), stroke: style.stroke, fill: style.fill };
       }),
       shape: paths.map((p) => (p.getAttribute('d') ?? '').length).join(','),
       // The drawing in the window's own pixels: the frame's place plus its place in the frame.
       drawing: [Math.round(frame.left + l.left), Math.round(frame.top + l.top), Math.round(frame.left + l.right), Math.round(frame.top + l.bottom)],
       frame: [Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom)],
     };`,
    60_000,
  );
  const names = drawing.layers.map((layer) => layer.name);
  for (const layer of LAYERS) {
    if (!names.includes(layer)) throw new Error(`${theme}: ${what}: the preview has no ${layer} layer: ${names.join(', ')}`);
  }
  // The names on the blank's parts, with its sizes: the same words as the sample's own drawing.
  const words = [...drawing.texts].sort();
  if (JSON.stringify(words) !== JSON.stringify(WORDS[program])) {
    throw new Error(`${theme}: ${what}: the preview's words aren't ${program}'s: ${drawing.texts.join(' | ')}`);
  }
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
  `${d.program}, ${d.paths} paths, ${d.texts.length} texts (${[...new Set(d.texts)].join(' | ')}); layers ${d.layers.map((l) => `${l.name} <${l.tag}> stroke ${l.stroke} fill ${l.fill}`).join('; ')}; the drawing at ${d.drawing.join(',')} in the preview at ${d.frame.join(',')}`;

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
 * It stays in the preview's corner: the zoom controls fade when the pointer is anywhere else.
 */
async function rest(page: Page): Promise<void> {
  const right = await ev<number>(page, `return Math.round(__deep('svg-preview-pane').getBoundingClientRect().right);`);
  await page.mouse.move(Math.min(WIDTH, right) - 6, HEIGHT - 6);
  await pause(900);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
}

/**
 * The program chip: with more than one program it shows. It reads the program's name, it has no red
 * dot and it sits inside the window; its list is open or shut as asked. Also printed: the
 * zoom controls it sits beside.
 */
async function chipReads(page: Page, theme: string, what: string, reads: string, listOpen: boolean): Promise<void> {
  const chip = await ev<{ present: boolean; name: string; title: string; hidden: boolean; listShut: boolean; alert: string; box: number[]; pill: string; pillBox: number[] }>(
    page,
    `const host = __deep('program-chip'); const pick = host && host.shadowRoot ? host.shadowRoot.querySelector('.pick') : null;
     if (!host || !pick) return { present: false, name: '', title: '', hidden: true, listShut: true, alert: '', box: [0, 0, 0, 0], pill: '', pillBox: [0, 0, 0, 0] };
     const list = host.shadowRoot.querySelector('.list');
     const shown = !host.hidden && pick.getBoundingClientRect().width > 0;
     const pill = __deep('svg-preview-pane').shadowRoot.querySelector('pathogen-zoom-pill');
     const parts = pill && pill.shadowRoot
       ? [...pill.shadowRoot.querySelectorAll('button, input')].filter((el) => el.getBoundingClientRect().width > 0).map((el) => el.tagName === 'INPUT' ? '[' + el.value + ']' : (__flat(el) || el.title || el.getAttribute('aria-label') || '?'))
       : [];
     return {
       present: true,
       name: __flat(pick.querySelector('.name')),
       title: pick.title,
       hidden: !shown,
       listShut: !list || list.hidden,
       alert: pick.querySelector('.pick-err')?.title ?? '',
       box: __box(pick),
       pill: parts.join(' '),
       pillBox: pill ? __box(pill) : [0, 0, 0, 0],
     };`,
  );
  if (!chip.present || chip.hidden) throw new Error(`${theme}: ${what}: the program chip is ${chip.present ? 'hidden' : 'not on the page'}, with ${PROGRAMS.length} programs`);
  console.log(`${theme}: ${what}: the program chip reads "${chip.name}" (its title: "${chip.title}"), at ${chip.box.join(',')}; the zoom controls at ${chip.pillBox.join(',')}: ${chip.pill}`);
  if (chip.name !== reads) throw new Error(`${theme}: ${what}: the program chip reads "${chip.name}", not "${reads}"`);
  if (chip.listShut === listOpen) throw new Error(`${theme}: ${what}: the program list is ${chip.listShut ? 'shut' : 'open'}`);
  if (chip.alert) throw new Error(`${theme}: ${what}: the program chip has a red dot: ${chip.alert}`);
  if (chip.box[3] > HEIGHT || chip.box[2] > WIDTH) throw new Error(`${theme}: ${what}: the program chip is out of the window: ${chip.box.join(',')}`);
}

/** The chip's list, opened with a click on the chip; waits for every row's miniature. */
async function openList(page: Page): Promise<void> {
  await click(page, `__chip().querySelector('.pick')`);
  await poll(page, `const list = __chip().querySelector('.list'); return list && !list.hidden && __chip().querySelectorAll('.prow').length === ${PROGRAMS.length} ? 1 : null;`);
}

type Stored = Record<string, { text?: string }>;
/** Every file as stored is the sample's. */
function sameAsSample(files: Stored, when: string): void {
  for (const path of TEXTS) {
    if (files[path]?.text !== FILES[path]) throw new Error(`${path} ${when} differs from the sample: ${Object.keys(files).join(', ')}`);
  }
}

async function tour(browser: Browser, theme: string, made: string[]): Promise<void> {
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
  console.log(`${theme}: the workspace as stored holds ${Object.keys(files).join(', ')}; its programs ${JSON.stringify(stored.entryPoints)}`);
  const url = `${APP}/workspace/${created.slug as string}--${id}`;

  const page = await newPage(browser, theme);
  await openWorkspace(page, url);
  // The toggles remember their state: the tree open, the Console shut, the inspector shut.
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await ev(page, `const t = __deep('#console-toggle'); if (t && t.getAttribute('aria-pressed') === 'true') t.click(); return 1;`);
  if (await ev<boolean>(page, `return !!${store('inspectorOpen')};`)) {
    console.log(`${theme}: the inspector came open: closed with its own button`);
    await click(page, `__deep('inspector-panel').shadowRoot.querySelector('.close-btn')`);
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

  // 1. The files: the tree, main.pathogen in the editor, main's blank in the preview.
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
  // Each file row's icon, as the tree draws it: the YAML file's against the others'.
  const icons = await ev<string>(
    page,
    `return [...__tree().querySelectorAll('[role="treeitem"]')].map((r) => { const i = r.querySelector('.icon'); return r.dataset.path + ': ' + (i ? i.innerHTML.replace(/\\s+/g, ' ').slice(0, 400) + ' (colour ' + getComputedStyle(i).color + ')' : 'no icon'); }).join('\\n  ');`,
  );
  console.log(`${theme}: the rows' icons:\n  ${icons}`);
  console.log(`${theme}: the breadcrumb: ${crumb}`);
  const fileTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${fileTabs}`);
  if (fileTabs !== 'main (open)') throw new Error(`${theme}: files: the tabs are ${fileTabs}`);
  const mainDrawn = await previewDrawn(page, theme, 'files', MAIN);
  console.log(`${theme}: the preview: ${drawnLine(mainDrawn)}`);
  const first = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${first.length} lines of ${MAIN} (of ${FILES[MAIN].split('\n').length - 1}), "${first[0]}" to "${first[first.length - 1]}"`);
  if (!first.some((l) => l.includes(IMPORT_LINE))) throw new Error(`${theme}: files: the editor doesn't show ${MAIN}'s imports`);
  await chipReads(page, theme, 'files', 'main', false);
  await clean(page, theme, 'files');
  await shoot(page, 'files', theme);

  // 2. The board table: data/board.yaml, opened from the tree, at its top.
  await click(page, row(BOARD));
  await poll(page, `return __pane().activePath === ${JSON.stringify(BOARD)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[BOARD])} ? 1 : null;`);
  await ev(page, `__cm().scrollDOM.scrollTop = 0; return 1;`);
  await rest(page);

  const lines = await ev<string[]>(page, `return __visible();`);
  const allFit = BOARD_LINES.every((line, i) => lines[i] === line);
  console.log(`${theme}: the editor shows ${lines.length} lines of ${BOARD} (of ${BOARD_LINES.length}; ${allFit ? 'all of it fits' : 'not all of it fits'}), "${lines[0]}" to "${lines[lines.length - 1]}"`);
  if (lines[0] !== BOARD_LINES[0]) throw new Error(`${theme}: board: the editor isn't at the top of ${BOARD}: its first line is "${lines[0]}"`);
  // The comment block and the three rows, to the last row's last line.
  const lastRow = BOARD_LINES.findIndex((line) => line.includes('height: 9.5'));
  for (const line of BOARD_LINES.slice(0, lastRow + 1)) {
    if (!lines.includes(line)) throw new Error(`${theme}: board: the editor doesn't show the line ${line}`);
  }
  const marks = await ev<number>(page, `return __cm().dom.querySelectorAll('.cm-error-char, .cm-warning-char, .cm-lintRange').length;`);
  if (marks) throw new Error(`${theme}: board: the editor marks ${marks} problem(s) in ${BOARD}`);
  // Whether a YAML file is coloured: the colours of the editor's text, piece by piece.
  const colours = await ev<string>(
    page,
    `const content = __cm().contentDOM; const base = getComputedStyle(content).color; const seen = new Map();
     for (const span of content.querySelectorAll('.cm-line span')) {
       const c = getComputedStyle(span).color; if (!span.textContent.trim()) continue;
       if (!seen.has(c)) seen.set(c, span.textContent.trim().slice(0, 24));
     }
     return 'plain text is ' + base + '; coloured pieces: ' + (seen.size ? [...seen].map(([c, t]) => c + ' ("' + t + '")').join(', ') : 'none');`,
  );
  console.log(`${theme}: ${BOARD} in the editor: ${colours}`);
  const boardTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${boardTabs}`);
  if (boardTabs !== 'main, board.yaml (open)') throw new Error(`${theme}: board: the tabs are ${boardTabs}`);
  rows = await treeComplete(page, theme, 'board');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  // Opening a data file leaves the preview on the program: the same drawing, path for path.
  const stillDrawn = await previewDrawn(page, theme, 'board', MAIN);
  console.log(`${theme}: the preview: ${drawnLine(stillDrawn)}`);
  if (stillDrawn.shape !== mainDrawn.shape) throw new Error(`${theme}: board: the preview's paths changed when ${BOARD} was opened`);
  await chipReads(page, theme, 'board', 'main', false);
  await clean(page, theme, 'board');
  await shoot(page, 'board', theme);

  // 3. The programs: large.pathogen in the editor, so the code beside the drawing is the
  //    drawing's own (the review: with main.pathogen open a reader tries to match 300 by
  //    200 by 150 to the larger blank); large chosen from the chip's list (which closes on
  //    a choice), the preview fitted on it, and the list opened again.
  await click(page, row(LARGE));
  await poll(page, `return __pane().activePath === ${JSON.stringify(LARGE)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[LARGE])} ? 1 : null;`);
  await ev(page, `__cm().scrollDOM.scrollTop = 0; return 1;`);
  await openList(page);
  const listed = await ev<string>(page, `return [...__chip().querySelectorAll('.prow')].map((r) => r.dataset.path + (r.querySelector('.badge') ? ' [main]' : '') + (r.querySelector('.chk') ? ' (shown)' : '')).join(', ');`);
  console.log(`${theme}: the program list, before the choice: ${listed}`);
  await click(page, `__chip().querySelector('.prow[data-path="${LARGE}"] .show')`);
  const closed = await poll<string>(page, `const list = __chip().querySelector('.list'); return !list || list.hidden ? 'closed' : null;`, 5000).catch(() => 'stayed open');
  console.log(`${theme}: after choosing ${LARGE} the list ${closed}`);
  await poll(page, `const rendered = ${store('renderedFiles')}; return rendered && rendered.program === ${JSON.stringify(LARGE)} ? 1 : null;`, 60_000);
  if (closed !== 'closed') {
    // Fit's click would close it: shut it first, then open it again after the fit.
    await page.keyboard.press('Escape');
    await poll(page, `const list = __chip().querySelector('.list'); return !list || list.hidden ? 1 : null;`);
  }
  await fitPreview(page, theme);
  const largeDrawn = await previewDrawn(page, theme, 'programs, before the list', LARGE);
  await openList(page);
  // Every row's miniature drawn, none being redrawn; then the pointer off the list and the chip.
  await poll(
    page,
    `const rows = [...__chip().querySelectorAll('.prow')];
     return rows.length === ${PROGRAMS.length} && rows.every((r) => { const img = r.querySelector('.tile img'); return img && img.complete && img.naturalWidth > 0 && !r.classList.contains('upd'); }) ? 1 : null;`,
    60_000,
  );
  await rest(page);

  interface ListRow {
    path: string;
    name: string;
    sub: string;
    badge: string;
    shown: boolean;
    on: boolean;
    dot: string;
    picture: string;
    error: boolean;
    openButton: string;
    box: number[];
  }
  const list = await ev<{ head: string; box: number[]; rows: ListRow[]; scrolls: boolean; expanded: string | null }>(
    page,
    `const root = __chip(); const el = root.querySelector('.list'); const rowsEl = root.querySelector('.rows');
     return {
       head: __flat(root.querySelector('.head')),
       box: __box(el),
       scrolls: rowsEl.scrollHeight > rowsEl.clientHeight + 1,
       expanded: root.querySelector('.pick').getAttribute('aria-expanded'),
       rows: [...root.querySelectorAll('.prow')].map((r) => {
         const img = r.querySelector('.tile img'); const open = r.querySelector('.open');
         return {
           path: r.dataset.path,
           name: __flat(r.querySelector('.nm')),
           sub: __flat(r.querySelector('.p') ?? r.querySelector('.e')),
           badge: __flat(r.querySelector('.badge')),
           shown: !!r.querySelector('.chk'),
           on: r.classList.contains('on'),
           dot: r.querySelector('.udot')?.title ?? '',
           picture: img ? img.naturalWidth + 'x' + img.naturalHeight + ' shown at ' + Math.round(img.getBoundingClientRect().width) + 'x' + Math.round(img.getBoundingClientRect().height) : 'none',
           error: r.classList.contains('err'),
           openButton: open ? getComputedStyle(open).visibility : 'none',
           box: __box(r),
         };
       }),
     };`,
  );
  console.log(`${theme}: the program list: headed "${list.head}", at ${list.box.join(',')}${list.scrolls ? ' (it scrolls)' : ''}; the chip's aria-expanded is ${list.expanded}`);
  for (const r of list.rows) {
    console.log(`${theme}: the list's row ${r.path}: name "${r.name}", under it "${r.sub}"${r.badge ? `, badge "${r.badge}"` : ', no badge'}${r.shown ? ', the check' : ', no check'}${r.on ? ', highlighted' : ''}${r.dot ? `, a dot ("${r.dot}")` : ', no dot'}, picture ${r.picture}, its Open button ${r.openButton}, at ${r.box.join(',')}`);
  }
  if (JSON.stringify(list.rows.map((r) => r.path)) !== JSON.stringify(PROGRAMS)) throw new Error(`${theme}: programs: the list's rows are ${list.rows.map((r) => r.path).join(', ')}`);
  // Headed as the post's alt text reads it: the word and the count of programs.
  if (list.head.replace(/\s+/g, '') !== `Programs${PROGRAMS.length}`) throw new Error(`${theme}: programs: the list is headed "${list.head}", not "Programs ${PROGRAMS.length}"`);
  if (JSON.stringify(list.rows.map((r) => r.shown)) !== JSON.stringify(PROGRAMS.map((program) => program === LARGE))) throw new Error(`${theme}: programs: the check isn't on ${LARGE} alone`);
  // Each row reads as the alt text says: the program's name, and its file under it.
  for (const r of list.rows) {
    if (r.name !== r.path.replace(/\.pathogen$/, '') || r.sub !== r.path) throw new Error(`${theme}: programs: the row for ${r.path} reads "${r.name}" with "${r.sub}" under it`);
    if (r.picture === 'none') throw new Error(`${theme}: programs: the row for ${r.path} has no picture of its drawing`);
  }
  if (list.rows.some((r) => r.error)) throw new Error(`${theme}: programs: a row of the list says its program doesn't draw`);
  if (list.scrolls) throw new Error(`${theme}: programs: the list scrolls`);
  if (list.box[0] < 0 || list.box[1] < 0 || list.box[2] > WIDTH || list.box[3] > HEIGHT) throw new Error(`${theme}: programs: the list is out of the window: ${list.box.join(',')}`);

  const programTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${programTabs}`);
  if (programTabs !== 'main, board.yaml, large (open)') throw new Error(`${theme}: programs: the tabs are ${programTabs}`);
  rows = await treeComplete(page, theme, 'programs');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  const stillLarge = await previewDrawn(page, theme, 'programs', LARGE);
  console.log(`${theme}: the preview: ${drawnLine(stillLarge)}`);
  if (stillLarge.shape !== largeDrawn.shape) throw new Error(`${theme}: programs: the preview's paths changed when the list was opened`);
  // How much of the blank the open list covers, for whoever writes the caption.
  const [dl, dt, dr, db] = stillLarge.drawing;
  const over = Math.max(0, Math.min(dr, list.box[2]) - Math.max(dl, list.box[0])) * Math.max(0, Math.min(db, list.box[3]) - Math.max(dt, list.box[1]));
  console.log(`${theme}: the open list covers ${Math.round((over / ((dr - dl) * (db - dt))) * 100)}% of the blank's box (the list ${list.box.join(',')}, the blank ${stillLarge.drawing.join(',')})`);
  const again = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${again.length} lines of ${LARGE}, "${again[0]}" to "${again[again.length - 1]}"`);
  if (!again.some((l) => l.includes(IMPORT_LINE))) throw new Error(`${theme}: programs: the editor doesn't show ${LARGE}'s imports`);
  if (!again.some((l) => l.includes("'C flute'"))) throw new Error(`${theme}: programs: the editor doesn't show ${LARGE}'s board`);
  await chipReads(page, theme, 'programs', 'large', true);
  await clean(page, theme, 'programs');
  await shoot(page, 'programs', theme);

  // The list shut again, from the keyboard.
  await page.keyboard.press('Escape');
  await poll(page, `const l = __chip().querySelector('.list'); return !l || l.hidden ? 1 : null;`);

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
  for (const theme of ['light', 'dark']) {
    if (only && only !== theme) continue;
    await tour(browser, theme, made);
  }
} catch (err) {
  // What each open page showed when the step threw, for whoever fixes it.
  let n = 0;
  for (const page of await browser.pages()) {
    if (page.url() === 'about:blank') continue;
    n += 1;
    await page.screenshot({ path: join(SCRATCH, `shoot-failed-${n}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }
  console.log(`failed: ${n} page(s) shot to tmp/b6/shoot-failed-*.png`);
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
for (const name of SHOTS) {
  const light = fileOf(name, 'light');
  const dark = fileOf(name, 'dark');
  if (!existsSync(light) || !existsSync(dark)) throw new Error(`${name}: a version is missing (run both themes once)`);
  console.log(`${PREFIX}-${name}: ${sizeOf(light)}`);
  if (sizeOf(light) !== sizeOf(dark)) throw new Error(`${name}: light is ${sizeOf(light)}, dark is ${sizeOf(dark)}`);
}
// The post before this one, for the size its shots were taken at.
const model = join(IMAGES, 'a-box-that-fits-its-plywood-files.png');
if (existsSync(model)) console.log(`(b5's files shot is ${sizeOf(model)})`);
console.log('done');
