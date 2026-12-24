// The screenshots of the crease-pattern post (series B, post 7), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account), the way b6's script does it
// (project-docs/modules-articles/b6/shoot-carton.ts, which this one is copied from). The
// workspace, "Waterbomb", holds every file of the post's sample samples/post70/04-waterbomb
// that a workspace holds: two programs (main.pathogen, the main, and check.pathogen), two
// modules in parts/ and one YAML data file in data/. The programs and their order are read
// from the sample's pathogen.json, and the workspace writes its own project file; the
// tree's rows are printed, with whether pathogen.json is among them.
//
//   1  files   the Files panel open with both folders unfolded, main.pathogen in the
//              editor, and the preview fitted: main's sheet (pale paper with a black
//              outline, red dash-dot mountain folds, blue dashed valley folds)
//   2  check   parts/waterbomb.pathogen opened from the tree (a second tab), check chosen
//              with the program chip beside the zoom controls (choosing a row closes the
//              list), and then ONE change typed into the editor as a person types it: a
//              click after `row % 2` in bricks, seven Backspaces and a `0`, so the line
//              reads `let moved = 0;`. The editor is scrolled to its end, where bricks is.
//              The preview, fitted, is check's drawing of the units stacked in columns: 16
//              green dots, 21 orange rings and four lines of words.
//
// With that change main.pathogen can't draw (its mustPass stops it at the first point), and
// check.pathogen can. What the page shows of main's failure while check is the program shown
// is printed for the second shot ("signs of main's failure") and held to SIGNS below, so a
// change in it stops the script. The second shot also has "Saved" at the right of the
// breadcrumb's bar, which stays from the save on.
//
// Each shot is checked before it's saved: the tree's rows, the program that drew, the
// preview's layers, its words and (for the second) its count of dots and rings, the
// editor's visible lines, no error panel, no warning, no message. The account's name is in
// the site's header, so each shot is clipped below it, from the workspace's breadcrumb down
// (and the script stops if the name shows below that). The workspace and the account are
// deleted at the end, also when a step throws.
//
// Retake when the workspace's chrome changes (the breadcrumb, the Files panel, the editor's
// tabs, the preview's controls, the program chip, the tree's and the chip's red dots) or
// when the sample's files change.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/b7/shoot-creases.ts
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
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post70', '04-waterbomb');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'b7', 'shots');
const PREFIX = 'a-crease-pattern-that-checks-itself';
// The series' size: b4's, b5's and b6's shots are taken at the same.
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Waterbomb';
const MAIN = 'main.pathogen';
const CHECK = 'check.pathogen';
const SHEETS = 'data/sheets.yaml';
const KIT = 'parts/creases.pathogen';
const UNIT = 'parts/waterbomb.pathogen';
const SHOTS = ['files', 'check'];

// The texts sent, and the project file the workspace writes itself.
const TEXTS = [MAIN, CHECK, KIT, UNIT, SHEETS];
const PROJECT = 'pathogen.json';
const FILES: Record<string, string> = Object.fromEntries(TEXTS.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
// The sample's programs, in its own project file's order: main first.
const PROGRAMS = (JSON.parse(readFileSync(join(SAMPLE, PROJECT), 'utf8')) as { entryPoints: string[] }).entryPoints;
if (JSON.stringify(PROGRAMS) !== JSON.stringify([MAIN, CHECK])) throw new Error(`the sample's programs are ${JSON.stringify(PROGRAMS)}, not ${MAIN}, then ${CHECK}`);
const FOLDERS = ['data', 'parts'];
// The tree's rows, top to bottom, as the post's alt text reads them: the folders first, each
// with its files, then the programs by name. The workspace's own pathogen.json comes last.
const TREE = ['data', SHEETS, 'parts', KIT, UNIT, CHECK, MAIN];
const IMPORT_LINE = 'import * as kit from "./parts/creases.pathogen";';

// The one change of the second shot, in bricks.
const BEFORE = '    let moved = row % 2;';
const AFTER = '    let moved = 0;';
const TAKEN_OUT = 'row % 2';
if (FILES[UNIT].split(BEFORE).length !== 2) throw new Error(`${UNIT} doesn't hold the line "${BEFORE}" exactly once`);
const STACKED = FILES[UNIT].replace(BEFORE, AFTER);
const STACKED_LINES = STACKED.split('\n');
if (STACKED_LINES[STACKED_LINES.length - 1] === '') STACKED_LINES.pop();
// bricks, from the comment over it to the file's last line.
const BRICKS_FROM = STACKED_LINES.findIndex((line) => line.startsWith('// Units laid like bricks'));
if (BRICKS_FROM < 0) throw new Error(`${UNIT} has no comment "// Units laid like bricks" over bricks`);

// What each program draws: its layers, as the preview names them, and its words in order.
const MAIN_LAYERS = ['paper', 'valley', 'mountain'];
// The group marks holds passes and fails.
const CHECK_LAYERS = ['page', 'paper', 'creases', 'marks', 'passes', 'fails', 'words'];
// The sample as it is: every point passes.
const SOUND_WORDS = ['35 points inside the sheet.', '0 of them break a rule.'];
// The units stacked in columns, as the post's alt text reads the drawing.
const STACKED_WORDS = [
  '37 points inside the sheet.',
  '21 of them break a rule.',
  'At 2, 2: 4 mountain and 4 valley folds;',
  'every other angle adds up to 180°.',
];
const RINGS = 21;
const DOTS = 16;

// What the page shows of main's failure while check is the program shown (the second shot),
// as it was when the shots were taken (2026-12-21): no error panel, no message and nothing
// in the editor, but three red dots. One is on the chip's corner; one on main.pathogen's
// icon in the tree and one on parts/creases.pathogen's, where main's mustPass stops. Each
// string is what hovering the dot says, with the line's number written N.
const SIGNS: Signs = {
  error: null,
  panel: '',
  toasts: [],
  warnings: [],
  chipDot: 'Another program has an error',
  treeDots: [`${KIT}: ${MAIN} fails here, line N`, `${MAIN}: Error in ${KIT} line N`],
  editorMarks: 0,
  tabMarks: [],
};

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `b7-${tag}`, token: `b7-${randomUUID()}`, handle: `b7${tag}` };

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
  };
  // The numbers of the first and the last of those lines, as the gutter shows them.
  window.__numbers = () => {
    const view = window.__cm();
    const s = view.scrollDOM.getBoundingClientRect();
    const whole = [...view.contentDOM.querySelectorAll('.cm-line')]
      .filter((l) => { const r = l.getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= s.bottom + 1; })
      .map((l) => view.state.doc.lineAt(view.posAtDOM(l)).number);
    return whole.length ? whole[0] + ' to ' + whole[whole.length - 1] : 'none';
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

/**
 * Everything on the page that could say a program has failed: the store's error, the error
 * panel, messages, the compile's warnings, the chip's red dot, the tree's red dots, the
 * editor's marks, a tab's mark, the Console toggle.
 */
interface Signs {
  error: string | null;
  panel: string;
  toasts: string[];
  warnings: string[];
  chipDot: string;
  treeDots: string[];
  editorMarks: number;
  tabMarks: string[];
}
async function signsOf(page: Page): Promise<Signs & { status: string; chipDotBox: number[]; treeDotBoxes: string[]; consoleToggle: string; saveStatus: string }> {
  return ev(
    page,
    `const s = (await import('/state/store.js')).store;
     const pick = __chip().querySelector('.pick');
     const dot = pick ? pick.querySelector('.pick-err') : null;
     const failing = [...__tree().querySelectorAll('[role="treeitem"].has-error')];
     const toggle = __deep('#console-toggle');
     return {
       error: s.get('error') ?? null,
       panel: __panel(),
       toasts: __toasts(),
       status: s.get('compilationStatus'),
       saveStatus: String(s.get('saveStatus')),
       warnings: (s.get('warnings') ?? []).map((w) => w.message ?? String(w)),
       chipDot: dot ? (dot.title || dot.getAttribute('aria-label') || 'a dot without words') : '',
       chipDotBox: dot ? __box(dot) : [0, 0, 0, 0],
       treeDots: failing.map((r) => r.dataset.path + ': ' + (r.querySelector('.icon')?.title ?? '').replace(/\\n/g, ' / ')),
       treeDotBoxes: failing.map((r) => r.dataset.path + ' icon at ' + __box(r.querySelector('.icon')).join(',')),
       editorMarks: __cm().dom.querySelectorAll('.cm-lintRange, .cm-error-char, .cm-warning-char, .cm-lint-marker').length,
       tabMarks: [...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].filter((t) => /err|fail|problem/.test(t.className) || t.querySelector('[class*="err"]')).map((t) => __flat(t.querySelector('.label')) + ' (' + t.className + ')'),
       consoleToggle: toggle ? __flat(toggle) + ' [' + toggle.className + ']' + (toggle.title ? ' title "' + toggle.title + '"' : '') : 'none',
     };`,
  );
}
const signsOnly = (s: Signs): Signs => ({
  error: s.error,
  panel: s.panel,
  toasts: s.toasts,
  warnings: s.warnings,
  chipDot: s.chipDot,
  treeDots: s.treeDots.map((said) => said.replace(/line \d+/g, 'line N')),
  editorMarks: s.editorMarks,
  tabMarks: s.tabMarks,
});

/** No error, no error panel, nothing the compile warned of, no message, no red dot anywhere. */
async function clean(page: Page, theme: string, what: string): Promise<void> {
  const state = await signsOf(page);
  if (state.error || state.panel) throw new Error(`${theme}: ${what}: an error is showing: ${JSON.stringify(state)}`);
  if (state.warnings.length) throw new Error(`${theme}: ${what}: the compile warned: ${state.warnings.join(' | ')}`);
  if (state.toasts.length) throw new Error(`${theme}: ${what}: a message is showing: ${JSON.stringify(state.toasts)}`);
  if (state.chipDot || state.treeDots.length || state.editorMarks || state.tabMarks.length) throw new Error(`${theme}: ${what}: something is marked as failing: ${JSON.stringify(state)}`);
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
  // The order the post's alt text gives: check.pathogen before main.pathogen, and the
  // workspace's own project file last and locked.
  if (JSON.stringify(paths) !== JSON.stringify([...TREE, PROJECT])) throw new Error(`${theme}: ${what}: the tree's rows are in the order ${paths.join(', ')}, not ${[...TREE, PROJECT].join(', ')}`);
  const project = tree.rows.find((r) => r.path === PROJECT);
  if (!project?.locked) throw new Error(`${theme}: ${what}: ${PROJECT} has no lock`);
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
  dash: string;
}
interface Drawing {
  program: string;
  texts: string[];
  paths: number;
  layers: Layer[];
  // How many pieces (each started by a move) the paths of each layer hold: a circle is one.
  pieces: Record<string, number>;
  // The length of each path's data, in the drawing's order: the same drawing every time.
  shape: string;
  drawing: number[];
  frame: number[];
}
/** The preview holds the drawing of `program`, with these layers and these words, whole and at a size that reads. */
async function previewDrawn(page: Page, theme: string, what: string, program: string, layers: string[], words: string[]): Promise<Drawing> {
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
     const pieces = {};
     for (const el of svg.querySelectorAll('[data-layer-name]')) {
       const n = el.getAttribute('data-layer-name');
       const own = el.tagName.toLowerCase() === 'path' ? [el] : [...el.querySelectorAll('path')];
       pieces[n] = (pieces[n] ?? 0) + own.reduce((sum, p) => sum + ((p.getAttribute('d') ?? '').match(/[Mm]/g) ?? []).length, 0);
     }
     return {
       program: rendered.program,
       texts: [...svg.querySelectorAll('text')].map((t) => __flat(t)),
       paths: paths.length,
       // Each layer once, by its first element (a text layer is an element a line).
       layers: [...svg.querySelectorAll('[data-layer-name]')].filter((el) => { const n = el.getAttribute('data-layer-name'); if (seen.has(n)) return false; seen.add(n); return true; }).map((el) => {
         const style = view.getComputedStyle(el);
         return { name: el.getAttribute('data-layer-name'), tag: el.tagName.toLowerCase(), stroke: style.stroke, fill: style.fill, dash: style.strokeDasharray };
       }),
       pieces,
       shape: paths.map((p) => (p.getAttribute('d') ?? '').length).join(','),
       // The drawing in the window's own pixels: the frame's place plus its place in the frame.
       drawing: [Math.round(frame.left + l.left), Math.round(frame.top + l.top), Math.round(frame.left + l.right), Math.round(frame.top + l.bottom)],
       frame: [Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom)],
     };`,
    60_000,
  );
  const names = drawing.layers.map((layer) => layer.name);
  for (const layer of layers) {
    if (!names.includes(layer)) throw new Error(`${theme}: ${what}: the preview has no ${layer} layer: ${names.join(', ')}`);
  }
  if (JSON.stringify(drawing.texts) !== JSON.stringify(words)) {
    throw new Error(`${theme}: ${what}: the preview's words aren't ${JSON.stringify(words)}: ${JSON.stringify(drawing.texts)}`);
  }
  const [dl, dt, dr, db] = drawing.drawing;
  const [fl, ft, fr, fb] = drawing.frame;
  if (dl < fl || dt < ft || dr > fr || db > Math.min(fb, HEIGHT)) {
    throw new Error(`${theme}: ${what}: the drawing (${drawing.drawing.join(',')}) runs past the preview (${drawing.frame.join(',')})`);
  }
  // Fitted: the drawing takes most of the preview's height or of its width. Fit fits the
  // ViewBox, and the sheet (160 units) has a border of 20 round it, so the drawing is 80%
  // of what is fitted: 72% of the preview's width when the shots were taken.
  const share = Math.max((db - dt) / (Math.min(fb, HEIGHT) - ft), (dr - dl) / (fr - fl));
  if (share < 0.65) throw new Error(`${theme}: ${what}: the drawing is small in the preview (${Math.round(share * 100)}% of it): ${drawing.drawing.join(',')} in ${drawing.frame.join(',')}`);
  return drawing;
}
const drawnLine = (d: Drawing): string =>
  `${d.program}, ${d.paths} paths, ${d.texts.length} texts (${d.texts.join(' | ')}); layers ${d.layers.map((l) => `${l.name} <${l.tag}> stroke ${l.stroke} dash ${l.dash} fill ${l.fill}`).join('; ')}; pieces ${JSON.stringify(d.pieces)}; the drawing at ${d.drawing.join(',')} in the preview at ${d.frame.join(',')}`;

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
 * The program chip: with more than one program it shows. It reads the program's name, it
 * sits inside the window and its list is shut. Also printed: the zoom controls it sits
 * beside. Its red dot is signsOf's to report.
 */
async function chipReads(page: Page, theme: string, what: string, reads: string): Promise<void> {
  const chip = await ev<{ present: boolean; name: string; title: string; hidden: boolean; listShut: boolean; box: number[]; pill: string; pillBox: number[] }>(
    page,
    `const host = __deep('program-chip'); const pick = host && host.shadowRoot ? host.shadowRoot.querySelector('.pick') : null;
     if (!host || !pick) return { present: false, name: '', title: '', hidden: true, listShut: true, box: [0, 0, 0, 0], pill: '', pillBox: [0, 0, 0, 0] };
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
       box: __box(pick),
       pill: parts.join(' '),
       pillBox: pill ? __box(pill) : [0, 0, 0, 0],
     };`,
  );
  if (!chip.present || chip.hidden) throw new Error(`${theme}: ${what}: the program chip is ${chip.present ? 'hidden' : 'not on the page'}, with ${PROGRAMS.length} programs`);
  console.log(`${theme}: ${what}: the program chip reads "${chip.name}" (its title: "${chip.title}"), at ${chip.box.join(',')}; the zoom controls at ${chip.pillBox.join(',')}: ${chip.pill}`);
  if (chip.name !== reads) throw new Error(`${theme}: ${what}: the program chip reads "${chip.name}", not "${reads}"`);
  if (!chip.listShut) throw new Error(`${theme}: ${what}: the program list is open`);
  if (chip.box[3] > HEIGHT || chip.box[2] > WIDTH) throw new Error(`${theme}: ${what}: the program chip is out of the window: ${chip.box.join(',')}`);
}

/**
 * The editor scrolled to its end, then back by the part of a line that the scroller's top
 * edge cuts, so the first line in sight is a whole one.
 */
async function toEnd(page: Page): Promise<void> {
  await ev(page, `const s = __cm().scrollDOM; s.scrollTop = s.scrollHeight; return 1;`);
  await pause(300);
  await ev(
    page,
    `const view = __cm(); const s = view.scrollDOM; const top = s.getBoundingClientRect().top;
     const cut = [...view.contentDOM.querySelectorAll('.cm-line')].find((l) => { const r = l.getBoundingClientRect(); return r.top < top - 0.5 && r.bottom > top + 0.5; });
     if (cut) s.scrollTop += cut.getBoundingClientRect().top - top;
     return 1;`,
  );
  await pause(300);
}

/** The chip's list, opened with a click on the chip. */
async function openList(page: Page): Promise<void> {
  await click(page, `__chip().querySelector('.pick')`);
  await poll(page, `const list = __chip().querySelector('.list'); return list && !list.hidden && __chip().querySelectorAll('.prow').length === ${PROGRAMS.length} ? 1 : null;`);
}

type Stored = Record<string, { text?: string }>;
/** Every file as stored is the sample's, but for the ones named in `changed`. */
function sameAsSample(files: Stored, when: string, changed: Record<string, string> = {}): void {
  for (const path of TEXTS) {
    const want = changed[path] ?? FILES[path];
    if (files[path]?.text !== want) throw new Error(`${path} ${when} differs from ${path in changed ? 'the sample with the one line changed' : 'the sample'}: ${Object.keys(files).join(', ')}`);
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

  // 1. The files: the tree, main.pathogen in the editor, main's sheet in the preview.
  await click(page, row(MAIN));
  await poll(page, `return __pane().activePath === ${JSON.stringify(MAIN)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[MAIN])} ? 1 : null;`);
  await fitPreview(page, theme);

  const crumb = await ev<string>(page, `return __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav.breadcrumb'));`);
  if (!crumb.includes(NAME)) throw new Error(`${theme}: the breadcrumb doesn't name the workspace: ${crumb}`);
  const tabs = `[...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].map((t) => __flat(t.querySelector('.label')) + (t.getAttribute('aria-selected') === 'true' ? ' (open)' : '')).join(', ')`;
  let rows = await treeComplete(page, theme, 'files');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  console.log(`${theme}: the rows' words: ${rows.map((r) => `${r.path}: "${r.text}"`).join(' | ')}`);
  console.log(`${theme}: the Files panel's words: ${await ev<string>(page, `return __words(__tree());`)}`);
  console.log(`${theme}: the breadcrumb: ${crumb}`);
  const fileTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${fileTabs}`);
  if (fileTabs !== 'main (open)') throw new Error(`${theme}: files: the tabs are ${fileTabs}`);
  const mainDrawn = await previewDrawn(page, theme, 'files', MAIN, MAIN_LAYERS, []);
  console.log(`${theme}: the preview: ${drawnLine(mainDrawn)}`);
  // The kit's look: blue dashed valley folds, red dash-dot mountain folds, and pale paper
  // with a solid black outline.
  const look = Object.fromEntries(mainDrawn.layers.map((l) => [l.name, l]));
  if (look.paper.stroke !== 'rgb(0, 0, 0)' || look.paper.dash !== 'none' || look.paper.fill !== 'rgb(255, 253, 247)') throw new Error(`${theme}: files: the paper isn't pale with a solid black outline: ${JSON.stringify(look.paper)}`);
  if (JSON.stringify(mainDrawn.layers.map((l) => l.name)) !== JSON.stringify(MAIN_LAYERS)) throw new Error(`${theme}: files: the preview's layers are ${mainDrawn.layers.map((l) => l.name).join(', ')}, not ${MAIN_LAYERS.join(', ')}`);
  if (look.valley.stroke !== 'rgb(0, 0, 255)' || look.valley.dash === 'none') throw new Error(`${theme}: files: the valley folds aren't blue and dashed: ${JSON.stringify(look.valley)}`);
  if (look.mountain.stroke !== 'rgb(255, 0, 0)' || look.mountain.dash === 'none') throw new Error(`${theme}: files: the mountain folds aren't red and dashed: ${JSON.stringify(look.mountain)}`);
  const first = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${first.length} lines of ${MAIN} (of ${FILES[MAIN].split('\n').length - 1}), "${first[0]}" to "${first[first.length - 1]}"; their numbers ${await ev<string>(page, `return __numbers();`)}`);
  if (!first.some((l) => l.includes(IMPORT_LINE))) throw new Error(`${theme}: files: the editor doesn't show ${MAIN}'s imports`);
  await chipReads(page, theme, 'files', 'main');
  await clean(page, theme, 'files');
  await shoot(page, 'files', theme);

  // 2. The check: parts/waterbomb.pathogen in the editor, check chosen from the chip's list
  //    (which closes on a choice), then the one change typed, as the post's reader makes it
  //    with check's drawing already in the preview.
  await click(page, row(UNIT));
  await poll(page, `return __pane().activePath === ${JSON.stringify(UNIT)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[UNIT])} ? 1 : null;`);
  await openList(page);
  const listed = await ev<string>(page, `return [...__chip().querySelectorAll('.prow')].map((r) => r.dataset.path + (r.querySelector('.badge') ? ' [main]' : '') + (r.querySelector('.chk') ? ' (shown)' : '')).join(', ');`);
  console.log(`${theme}: the program list, before the choice: ${listed}`);
  await click(page, `__chip().querySelector('.prow[data-path="${CHECK}"] .show')`);
  const closed = await poll<string>(page, `const list = __chip().querySelector('.list'); return !list || list.hidden ? 'closed' : null;`, 5000).catch(() => 'stayed open');
  console.log(`${theme}: after choosing ${CHECK} the list ${closed}`);
  if (closed !== 'closed') throw new Error(`${theme}: check: the program list stayed open after a choice`);
  await poll(page, `const rendered = ${store('renderedFiles')}; return rendered && rendered.program === ${JSON.stringify(CHECK)} ? 1 : null;`, 60_000);
  await fitPreview(page, theme);
  // The sample as it is: every point passes.
  const sound = await previewDrawn(page, theme, 'check, before the change', CHECK, CHECK_LAYERS, SOUND_WORDS);
  console.log(`${theme}: the preview before the change: ${drawnLine(sound)}`);
  await clean(page, theme, 'check, before the change');

  // The editor scrolled to its end, where bricks is; a click just after `row % 2`; that much
  // taken out with Backspace; a 0 typed.
  await toEnd(page);
  const at = FILES[UNIT].indexOf(BEFORE) + BEFORE.length - 1;
  const spot = await ev<{ x: number; y: number; inside: boolean }>(
    page,
    `const view = __cm(); const c = view.coordsAtPos(${at}); const s = view.scrollDOM.getBoundingClientRect();
     return { x: c.left, y: (c.top + c.bottom) / 2, inside: c.top >= s.top && c.bottom <= s.bottom };`,
  );
  if (!spot.inside) throw new Error(`${theme}: check: the line to change isn't in sight after scrolling to the end`);
  await page.mouse.click(spot.x, spot.y);
  const caret = await ev<{ head: number; empty: boolean; focused: boolean }>(page, `const view = __cm(); const sel = view.state.selection.main; return { head: sel.head, empty: sel.empty, focused: view.hasFocus };`);
  if (caret.head !== at || !caret.empty || !caret.focused) throw new Error(`${theme}: check: the click put the caret at ${caret.head} (${caret.empty ? 'no selection' : 'a selection'}, ${caret.focused ? 'focused' : 'not focused'}), not at ${at}`);
  for (let i = 0; i < TAKEN_OUT.length; i += 1) await page.keyboard.press('Backspace');
  await page.keyboard.type('0');
  await pause(300);
  if (await ev<boolean>(page, `return !!__cm().dom.querySelector('.cm-tooltip-autocomplete');`)) {
    console.log(`${theme}: a completion list opened on the typed 0: shut with Escape`);
    await page.keyboard.press('Escape');
  }
  const typed = await ev<string>(page, `return __cm().state.doc.toString();`);
  if (typed !== STACKED) throw new Error(`${theme}: check: after the typing ${UNIT} isn't the sample with the one line changed`);
  console.log(`${theme}: typed the change: a click after "${TAKEN_OUT}", ${TAKEN_OUT.length} Backspaces, "0"; the line reads "${AFTER.trim()}"`);
  // Drawn from the changed file, and saved.
  await poll(
    page,
    `const doc = __deep('svg-preview-pane')._iframeDoc; const svg = doc && doc.getElementById('preview');
     return svg && [...svg.querySelectorAll('text')].some((t) => __flat(t) === ${JSON.stringify(STACKED_WORDS[0])}) ? 1 : null;`,
    60_000,
  );
  await poll(page, `return ${store('saveStatus')} === 'saved' && ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await toEnd(page);
  await fitPreview(page, theme);
  // Every program's row drawn again (the chip's dot waits on main's), then at rest.
  await pause(2500);
  await rest(page);

  const checkTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${checkTabs}`);
  if (checkTabs !== 'main, waterbomb (open)') throw new Error(`${theme}: check: the tabs are ${checkTabs}`);
  rows = await treeComplete(page, theme, 'check');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  console.log(`${theme}: the rows' words: ${rows.map((r) => `${r.path}: "${r.text}"`).join(' | ')}`);
  console.log(`${theme}: the breadcrumb: ${await ev<string>(page, `return __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav.breadcrumb'));`)}`);
  const stacked = await previewDrawn(page, theme, 'check', CHECK, CHECK_LAYERS, STACKED_WORDS);
  console.log(`${theme}: the preview: ${drawnLine(stacked)}`);
  // A circle is one piece of its layer's path: a ring on each failing point, a dot on each passing one.
  if (stacked.pieces.fails !== RINGS || stacked.pieces.passes !== DOTS) {
    throw new Error(`${theme}: check: the preview holds ${stacked.pieces.fails} rings and ${stacked.pieces.passes} dots, not ${RINGS} and ${DOTS}`);
  }
  console.log(`${theme}: ${stacked.pieces.fails} rings and ${stacked.pieces.passes} dots; the marks group ${'marks' in stacked.pieces ? `is a layer of the preview, holding ${stacked.pieces.marks} pieces` : 'is not an element of the preview'}`);
  const lines = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${lines.length} lines of ${UNIT} (of ${STACKED_LINES.length}), "${lines[0]}" to "${lines[lines.length - 1]}"; their numbers ${await ev<string>(page, `return __numbers();`)}; "${AFTER.trim()}" is line ${STACKED_LINES.indexOf(AFTER) + 1}`);
  for (const line of STACKED_LINES.slice(BRICKS_FROM)) {
    if (!lines.includes(line)) throw new Error(`${theme}: check: the editor doesn't show the line "${line}"`);
  }
  if (!lines.includes(AFTER) || lines.includes(BEFORE)) throw new Error(`${theme}: check: the editor doesn't show "${AFTER.trim()}"`);
  await chipReads(page, theme, 'check', 'check');

  // What the page shows of main's failure, with check shown. The dots wait on main's own
  // compile, which comes after check's: looked for until they are as SIGNS has them.
  let seen = await signsOf(page);
  for (const until = Date.now() + 20_000; Date.now() < until && JSON.stringify(signsOnly(seen)) !== JSON.stringify(SIGNS); ) {
    await pause(300);
    seen = await signsOf(page);
  }
  console.log(`${theme}: signs of main's failure, with check shown: ${JSON.stringify(seen)}`);
  if (seen.status !== 'idle') throw new Error(`${theme}: check: the preview is still ${seen.status}`);
  if (JSON.stringify(signsOnly(seen)) !== JSON.stringify(SIGNS)) {
    throw new Error(`${theme}: check: the page's signs of main's failure aren't what they were: ${JSON.stringify(signsOnly(seen))}, not ${JSON.stringify(SIGNS)}`);
  }
  // The breadcrumb's bar says "Saved" from the save on: in both themes' shots.
  if (seen.saveStatus !== 'saved') throw new Error(`${theme}: check: the save status is ${seen.saveStatus}, not saved`);
  await shoot(page, 'check', theme);

  // The one change was saved, and nothing else changed.
  const after = await api('GET', `/workspace/${id}`);
  sameAsSample((after.files ?? {}) as Stored, 'after the shots', { [UNIT]: STACKED });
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
  console.log(`failed: ${n} page(s) shot to tmp/b7/shots/shoot-failed-*.png`);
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
const model = join(IMAGES, 'a-carton-from-three-numbers-files.png');
if (existsSync(model)) console.log(`(b6's files shot is ${sizeOf(model)})`);
console.log('done');
