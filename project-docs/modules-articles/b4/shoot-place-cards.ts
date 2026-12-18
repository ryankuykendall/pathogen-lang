// The screenshots of the place-cards post (series B, post 4), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account), the way b3's script does it
// (project-docs/modules-articles/b3/shoot-a-sampler.ts). The workspace, "Place cards",
// holds every file of the post's sample samples/post67/03-sheet that a workspace holds:
// two programs (print.pathogen, the main, and cut.pathogen), two modules in parts/, one
// data file in data/, one SVG file in art/ and one font file in fonts/. The font is a
// binary file, so it goes in as the playground sends one (services/api.ts storeFont): the
// workspace is made with its texts, the font's bytes are stored with
// PUT /workspace/:id/font, and one save names the font by its sha256. The same save is
// tried first with the licence's text, fonts/OFL.txt; when the API refuses a .txt, the
// save is sent again without it and the refusal is printed. The programs and their order
// are read from the sample's pathogen.json, and the workspace writes its own project
// file; the tree's rows are printed, with whether pathogen.json and OFL.txt are among them.
//
//   1  files   the Files panel open with all four folders unfolded, print.pathogen in the
//              editor, and the preview fitted: the sheet to print, headed "Place cards",
//              with the printing of its eleven cards (a guest's table, name and meal drawn
//              as the font file's outlines, a sprig and its mirror image) and no cut line
//   2  guests  data/guests.csv opened from the tree: its twelve lines in the editor, and
//              the preview still the printed sheet
//   3  cut     cut.pathogen opened from the tree and chosen with the program chip: its
//              fourteen lines in the editor, and the preview the eleven cut lines alone
//
// Each shot is checked before it's saved: the tree's rows, the program that drew and what
// the program chip reads, the editor's visible lines, no error panel, no warning, no
// message. For the printed sheet: the preview's heading and its line of totals, and the
// lettering (a path as long as the sample's own drawing has for it, so the names were
// drawn from the font file). For the cut lines: one path of eleven outlines and no text.
// The account's name is in the site's header, so each shot
// is clipped below it, from the workspace's breadcrumb down (and the script stops if the
// name shows below that). The workspace and the account are deleted at the end, also when
// a step throws.
//
// Retake when the workspace's chrome changes (the breadcrumb, the Files panel, the editor's
// tabs, the preview's controls) or when the sample's files change.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/b4/shoot-place-cards.ts
//   (--theme=light or --theme=dark takes one theme)

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post67', '03-sheet');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'modules-articles', 'b4');
const PREFIX = 'one-guest-list-every-place-card';
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Place cards';
const HEADING = 'Place cards';
const MAIN = 'print.pathogen';
const CUT = 'cut.pathogen';
const GUESTS = 'data/guests.csv';
const FONT = 'fonts/Baumans-Regular.ttf';
const LICENCE = 'fonts/OFL.txt';

// The texts sent, the font sent as its bytes, and the project file the workspace writes itself.
const TEXTS = [MAIN, CUT, 'parts/edges.pathogen', 'parts/sheet.pathogen', 'data/guests.csv', 'art/ornament.svg'];
const PROJECT = 'pathogen.json';
const FILES: Record<string, string> = Object.fromEntries(TEXTS.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
const FONT_BYTES = readFileSync(join(SAMPLE, FONT));
const FONT_SHA = createHash('sha256').update(FONT_BYTES).digest('hex');
const LICENCE_TEXT = readFileSync(join(SAMPLE, LICENCE), 'utf8');
// The sample's programs, in its own project file's order: the sheet to print first, as the main.
const PROGRAMS = (JSON.parse(readFileSync(join(SAMPLE, PROJECT), 'utf8')) as { entryPoints: string[] }).entryPoints;
if (JSON.stringify(PROGRAMS) !== JSON.stringify([MAIN, CUT])) throw new Error(`the sample's programs are ${JSON.stringify(PROGRAMS)}, not ${MAIN} then ${CUT}`);
const FOLDERS = ['art', 'data', 'fonts', 'parts'];
const GUEST_LINES = FILES[GUESTS].split('\n').filter((line) => line.length > 0);
// A header and eleven guests: one place on the sheet of twelve is left empty.
if (GUEST_LINES.length !== 12) throw new Error(`${GUESTS} has ${GUEST_LINES.length} lines, not twelve`);
const TOTALS = `${GUEST_LINES.length - 1} guests on a sheet that holds 12`;
// The lettering in the sample's own drawing (compile:samples, with the font file): how long its path is.
const SAMPLE_INK = (readFileSync(join(SAMPLE, 'print.svg'), 'utf8').match(/<path data-layer-name="ink"[^>]* d="([^"]*)"/)?.[1] ?? '').length;
if (SAMPLE_INK < 10_000) throw new Error(`the sample's drawing has no lettering to compare with (${SAMPLE_INK} characters)`);

// Whether the API took the licence's text, and what it said when it didn't.
let licenceKept = false;
let licenceSaid = '';
/** The files the workspace holds, once the save has said whether the licence is one. */
const sent = (): string[] => [...TEXTS, FONT, ...(licenceKept ? [LICENCE] : [])];

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `b4-${tag}`, token: `b4-${randomUUID()}`, handle: `b4${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}
/** A font file's bytes, as the playground sends them (services/api.ts storeFont). */
async function storeFont(id: string, bytes: Uint8Array): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/workspace/${id}/font`, {
    method: 'PUT',
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/octet-stream' },
    body: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }),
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
  window.__box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  window.__panel = () => {
    const panel = window.__deep('error-panel');
    if (!panel || !panel.classList.contains('visible')) return '';
    return [...panel.shadowRoot.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.textContent).join(' ').replace(/\\s+/g, ' ').trim() || 'visible';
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
  for (const path of [...FOLDERS, ...sent()]) {
    if (!paths.includes(path)) throw new Error(`${theme}: ${what}: the tree has no ${path}: ${paths.join(', ')}`);
  }
  const extra = paths.filter((path) => !FOLDERS.includes(path) && !sent().includes(path) && path !== PROJECT);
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

interface Drawing {
  program: string;
  texts: string[];
  paths: number;
  fills: string[];
  // The length of each path's data, in the drawing's order: the same sheet both times.
  shape: string;
  // The longest path's data: the lettering, drawn from the font file.
  longest: number;
  // How many outlines the drawing's paths hold together: an M each.
  outlines: number;
  layers: string[];
  drawing: number[];
  frame: number[];
}
/** The preview holds the page of `program`, whole and at a size that reads. */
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
     const lengths = paths.map((p) => (p.getAttribute('d') ?? '').length);
     return {
       program: rendered.program,
       texts: [...svg.querySelectorAll('text')].map((t) => __flat(t)),
       paths: paths.length,
       fills: [...new Set(paths.map((p) => view.getComputedStyle(p).fill))],
       shape: lengths.join(','),
       longest: Math.max(...lengths),
       // Only a layer's own paths: the preview keeps a path or two of its own beside them.
       outlines: paths.filter((p) => p.hasAttribute('data-layer-name')).reduce((sum, p) => sum + ((p.getAttribute('d') ?? '').match(/M/g) ?? []).length, 0),
       layers: [...new Set([...svg.querySelectorAll('[data-layer-name]')].map((el) => el.getAttribute('data-layer-name')))],
       // The drawing in the window's own pixels: the frame's place plus its place in the frame.
       drawing: [Math.round(frame.left + l.left), Math.round(frame.top + l.top), Math.round(frame.left + l.right), Math.round(frame.top + l.bottom)],
       frame: [Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom)],
     };`,
    60_000,
  );
  if (program === CUT) {
    // The cut lines alone: one layer, an outline for each guest, and not a word.
    const guests = GUEST_LINES.length - 1;
    if (drawing.texts.length) throw new Error(`${theme}: ${what}: the cut lines' preview has text: ${drawing.texts.join(' | ')}`);
    if (JSON.stringify(drawing.layers) !== JSON.stringify(['cut'])) throw new Error(`${theme}: ${what}: the cut lines' preview has the layers ${drawing.layers.join(', ')}, not cut alone`);
    if (drawing.outlines !== guests) throw new Error(`${theme}: ${what}: the cut layer's preview has ${drawing.outlines} outlines, not ${guests} (${drawing.paths} paths in all)`);
  } else {
    if (!drawing.texts.includes(HEADING)) throw new Error(`${theme}: ${what}: the preview has no heading "${HEADING}": ${drawing.texts.slice(0, 6).join(' | ')}`);
    if (!drawing.texts.includes(TOTALS)) throw new Error(`${theme}: ${what}: the preview has no line "${TOTALS}": ${drawing.texts.join(' | ')}`);
    // The names are outlines from the font file: a path about as long as the sample's own lettering.
    if (drawing.longest < SAMPLE_INK / 2) {
      throw new Error(`${theme}: ${what}: the preview has no lettering: its longest path is ${drawing.longest} characters, the sample's lettering ${SAMPLE_INK}`);
    }
    if (drawing.layers.includes('cut')) throw new Error(`${theme}: ${what}: the printed sheet's preview has a cut layer: ${drawing.layers.join(', ')}`);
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
  // The pointer off the controls, so nothing of its own shows there.
  await page.mouse.move(WIDTH - 6, HEIGHT - 6);
  await pause(900);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
}

/**
 * The program chip: with two programs it shows. It reads the program's name, its list is
 * shut, it has no red dot and it sits inside the window.
 */
async function chipReads(page: Page, theme: string, what: string, reads: string): Promise<void> {
  const chip = await ev<{ present: boolean; name: string; title: string; hidden: boolean; listShut: boolean; alert: string; box: number[] }>(
    page,
    `const host = __deep('program-chip'); const pick = host && host.shadowRoot ? host.shadowRoot.querySelector('.pick') : null;
     if (!host || !pick) return { present: false, name: '', title: '', hidden: true, listShut: true, alert: '', box: [0, 0, 0, 0] };
     const list = host.shadowRoot.querySelector('.list');
     const shown = !host.hidden && pick.getBoundingClientRect().width > 0;
     return {
       present: true,
       name: __flat(pick.querySelector('.name')),
       title: pick.title,
       hidden: !shown,
       listShut: !list || list.hidden,
       alert: pick.querySelector('.pick-err')?.title ?? '',
       box: __box(pick),
     };`,
  );
  if (!chip.present || chip.hidden) throw new Error(`${theme}: ${what}: the program chip is ${chip.present ? 'hidden' : 'not on the page'}, with two programs`);
  console.log(`${theme}: ${what}: the program chip reads "${chip.name}" (its title: "${chip.title}"), at ${chip.box.join(',')}`);
  if (chip.name !== reads) throw new Error(`${theme}: ${what}: the program chip reads "${chip.name}", not "${reads}"`);
  if (!chip.listShut) throw new Error(`${theme}: ${what}: the program list is open`);
  if (chip.alert) throw new Error(`${theme}: ${what}: the program chip has a red dot: ${chip.alert}`);
  if (chip.box[3] > HEIGHT || chip.box[2] > WIDTH) throw new Error(`${theme}: ${what}: the program chip is out of the window: ${chip.box.join(',')}`);
}

type Stored = Record<string, { text?: string; sha256?: string; size?: number }>;
/** Every file as stored is the sample's: each text, and the font by its hash. */
function sameAsSample(files: Stored, when: string): void {
  for (const path of TEXTS) {
    if (files[path]?.text !== FILES[path]) throw new Error(`${path} ${when} differs from the sample: ${Object.keys(files).join(', ')}`);
  }
  if (files[FONT]?.sha256 !== FONT_SHA) throw new Error(`${FONT} ${when} isn't the sample's font: ${JSON.stringify(files[FONT])}`);
  if (licenceKept && files[LICENCE]?.text !== LICENCE_TEXT) throw new Error(`${LICENCE} ${when} differs from the sample`);
  if (!licenceKept && files[LICENCE]) throw new Error(`${LICENCE} is stored ${when}, though its save was refused`);
}

async function tour(browser: Browser, theme: string, made: string[]): Promise<void> {
  // The texts first: a font is never sent as text, and its bytes need a workspace to go to.
  const texts = Object.fromEntries(TEXTS.map((path) => [path, { text: FILES[path] }]));
  const created = await api('POST', '/workspace', { name: NAME, files: texts, folders: [], entryPoints: PROGRAMS });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);

  // The font's bytes, then one save that names it by its hash; with the licence's text if the API takes one.
  const font = await storeFont(id, FONT_BYTES);
  if (font.sha256 !== FONT_SHA) throw new Error(`the font wasn't stored: ${JSON.stringify(font)}`);
  console.log(`${theme}: the font is stored: ${FONT_BYTES.byteLength} bytes, sha256 ${FONT_SHA.slice(0, 12)}…`);
  const withFont = { ...texts, [FONT]: { sha256: FONT_SHA } };
  let saved = await api('PUT', `/workspace/${id}`, { files: { ...withFont, [LICENCE]: { text: LICENCE_TEXT } }, entryPoints: PROGRAMS });
  licenceKept = saved.status === 200;
  if (!licenceKept) {
    licenceSaid = `${saved.status}: ${String(saved.error ?? JSON.stringify(saved))}`;
    console.log(`${theme}: the save with ${LICENCE} was refused (${licenceSaid}); saving without it`);
    saved = await api('PUT', `/workspace/${id}`, { files: withFont, entryPoints: PROGRAMS });
    if (saved.status !== 200) throw new Error(`the save that names the font was refused: ${JSON.stringify(saved)}`);
  } else {
    console.log(`${theme}: the save with ${LICENCE} was taken`);
  }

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
  // The toggles remember their state: the tree open, the Console shut.
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await ev(page, `const t = __deep('#console-toggle'); if (t && t.getAttribute('aria-pressed') === 'true') t.click(); return 1;`);
  await poll(page, `return ${row(MAIN)} ? 1 : null;`);
  for (const folder of FOLDERS) {
    await poll(page, `return ${row(folder)} ? 1 : null;`);
    const folded = await ev<boolean>(page, `return ${row(folder)}.getAttribute('aria-expanded') === 'false';`);
    console.log(`${theme}: the folder ${folder} came ${folded ? 'folded: clicked to unfold it' : 'unfolded'}`);
    if (folded) await click(page, row(folder));
    await poll(page, `return ${row(folder)}.getAttribute('aria-expanded') === 'true' ? 1 : null;`);
  }
  await poll(page, `return ${sent().filter((path) => path !== MAIN).map((path) => row(path)).join(' && ')} ? 1 : null;`);
  // Nothing has changed yet, so nothing is saved: drawn is enough.
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);

  // 1. The files: the tree, main.pathogen in the editor, the sheet in the preview.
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
  console.log(`${theme}: ${PROJECT} is ${rows.some((r) => r.path === PROJECT) ? 'a row of the tree' : 'not in the tree'}; ${LICENCE} is ${rows.some((r) => r.path === LICENCE) ? 'a row of the tree' : 'not in the tree'}`);
  console.log(`${theme}: the breadcrumb: ${crumb}`);
  console.log(`${theme}: the tabs: ${await ev<string>(page, `return ${tabs};`)}`);
  const mainDrawn = await previewDrawn(page, theme, 'files', MAIN);
  console.log(`${theme}: the preview: ${mainDrawn.program}, ${mainDrawn.paths} paths (the longest ${mainDrawn.longest} characters; the sample's lettering ${SAMPLE_INK}), the texts ${mainDrawn.texts.join(' | ')}; fills ${mainDrawn.fills.join(' ')}; the drawing at ${mainDrawn.drawing.join(',')} in the preview at ${mainDrawn.frame.join(',')}`);
  const first = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${first.length} lines of ${MAIN}, "${first[0]}" to "${first[first.length - 1]}"`);
  if (!first.some((l) => l.includes('import * as sheet from "./parts/sheet.pathogen";'))) throw new Error(`${theme}: files: the editor doesn't show ${MAIN}'s imports`);
  await chipReads(page, theme, 'files', 'print');
  await clean(page, theme, 'files');
  await shoot(page, 'files', theme);

  // 2. The guests: data/guests.csv, opened from the tree.
  await click(page, row(GUESTS));
  await poll(page, `return __pane().activePath === ${JSON.stringify(GUESTS)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[GUESTS])} ? 1 : null;`);
  await page.mouse.move(WIDTH - 6, HEIGHT - 6);
  await pause(900);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);

  const lines = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${lines.length} lines of ${GUESTS}: ${lines.map((l) => `"${l}"`).join(' ')}`);
  for (const line of GUEST_LINES) {
    if (!lines.includes(line)) throw new Error(`${theme}: guests: the editor doesn't show the line ${line}`);
  }
  const marks = await ev<number>(page, `return __cm().dom.querySelectorAll('.cm-error-char, .cm-warning-char, .cm-lintRange').length;`);
  if (marks) throw new Error(`${theme}: guests: the editor marks ${marks} problem(s) in ${GUESTS}`);
  console.log(`${theme}: the tabs: ${await ev<string>(page, `return ${tabs};`)}`);
  rows = await treeComplete(page, theme, 'guests');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  // Opening a data file leaves the preview on the program: the same sheet, path for path.
  const stillDrawn = await previewDrawn(page, theme, 'guests', MAIN);
  console.log(`${theme}: the preview: ${stillDrawn.program}, ${stillDrawn.paths} paths; the drawing at ${stillDrawn.drawing.join(',')}`);
  if (stillDrawn.shape !== mainDrawn.shape) throw new Error(`${theme}: guests: the preview's paths changed when ${GUESTS} was opened`);
  await chipReads(page, theme, 'guests', 'print');
  await clean(page, theme, 'guests');
  await shoot(page, 'guests', theme);

  // 3. The cut lines: cut.pathogen opened from the tree, then chosen with the program chip.
  await click(page, row(CUT));
  await poll(page, `return __pane().activePath === ${JSON.stringify(CUT)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[CUT])} ? 1 : null;`);
  // Opening a program leaves the preview on the one chosen: still the printed sheet.
  const before = await previewDrawn(page, theme, 'cut, before the chip', MAIN);
  if (before.shape !== mainDrawn.shape) throw new Error(`${theme}: cut: the preview's paths changed when ${CUT} was opened`);
  const chip = `__deep('program-chip').shadowRoot`;
  await click(page, `${chip}.querySelector('.pick')`);
  await poll(page, `const list = ${chip}.querySelector('.list'); return list && !list.hidden && ${chip}.querySelector('.prow[data-path="${CUT}"] .show') ? 1 : null;`);
  const listed = await ev<string>(page, `return [...${chip}.querySelectorAll('.prow')].map((r) => r.dataset.path + (r.querySelector('.badge') ? ' [main]' : '') + (r.querySelector('.chk') ? ' (shown)' : '')).join(', ');`);
  console.log(`${theme}: the program list: ${listed}`);
  await click(page, `${chip}.querySelector('.prow[data-path="${CUT}"] .show')`);
  await poll(page, `const list = ${chip}.querySelector('.list'); return !list || list.hidden ? 1 : null;`);
  await poll(page, `const rendered = ${store('renderedFiles')}; return rendered && rendered.program === ${JSON.stringify(CUT)} ? 1 : null;`, 60_000);
  await fitPreview(page, theme);

  const cutLines = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${cutLines.length} lines of ${CUT}, "${cutLines[0]}" to "${cutLines[cutLines.length - 1]}"`);
  for (const line of FILES[CUT].split('\n').filter((l) => l.trim().length > 0)) {
    if (!cutLines.includes(line)) throw new Error(`${theme}: cut: the editor doesn't show the line ${line}`);
  }
  console.log(`${theme}: the tabs: ${await ev<string>(page, `return ${tabs};`)}`);
  rows = await treeComplete(page, theme, 'cut');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  const cutDrawn = await previewDrawn(page, theme, 'cut', CUT);
  console.log(`${theme}: the preview: ${cutDrawn.program}, ${cutDrawn.paths} path of ${cutDrawn.outlines} outlines, the layers ${cutDrawn.layers.join(', ')}; the drawing at ${cutDrawn.drawing.join(',')} in the preview at ${cutDrawn.frame.join(',')}`);
  await chipReads(page, theme, 'cut', 'cut');
  await clean(page, theme, 'cut');
  await shoot(page, 'cut', theme);

  // Nothing was edited: every file is still the sample's, and the main is still print.pathogen.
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
    await page.screenshot({ path: join(SCRATCH, `failed-${n}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }
  console.log(`failed: ${n} page(s) shot to tmp/modules-articles/b4/failed-*.png`);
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
for (const name of ['files', 'guests', 'cut']) {
  const light = fileOf(name, 'light');
  const dark = fileOf(name, 'dark');
  if (!existsSync(light) || !existsSync(dark)) throw new Error(`${name}: a version is missing (run both themes once)`);
  console.log(`${PREFIX}-${name}: ${sizeOf(light)}`);
  if (sizeOf(light) !== sizeOf(dark)) throw new Error(`${name}: light is ${sizeOf(light)}, dark is ${sizeOf(dark)}`);
}
console.log(licenceKept ? `${LICENCE} is in the workspace` : `${LICENCE} was left out: the API refused it (${licenceSaid})`);
console.log('done');
