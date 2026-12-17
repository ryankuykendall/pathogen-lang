// The screenshots of the weaving-draft post (series B, post 2), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account), the way b1's script does it
// (project-docs/modules-articles/b1/shoot-one-chord-box.ts). The workspace, "Twill sampler",
// holds every file of the post's sample samples/post65/03-sampler that a workspace holds:
// two programs, a module in parts/, three data files in data/. Its pathogen.json is the
// workspace's own, written from the sample's list of programs (the API takes the list, not
// the file), and is checked against the sample's.
//
//   1  files   the Files panel open with both folders unfolded, main.pathogen in the
//              editor, and the preview fitted: main's page, headed "A 2/2 twill, treadled
//              four ways", four drafts (Straight, Reversed, Point, Broken); the program
//              chip reads "main"
//   2  yarns   houndstooth chosen in the program chip's list, then data/houndstooth.csv
//              opened from the tree: its five lines in the editor, and the preview the
//              page of houndstooth.pathogen; the chip reads "houndstooth"
//
// Each shot is checked before it's saved: the tree's rows, the preview's heading and the
// drafts' names, the program that drew, the chip's text, the editor's visible lines, no
// error panel, no message. The account's name is in the site's header, so each shot is
// clipped below it, from the workspace's breadcrumb down (and the script stops if the name
// shows below that). The workspace and the account are deleted at the end, also when a
// step throws.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/b2/shoot-a-weaving-draft.ts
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
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post65', '03-sampler');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'modules-articles', 'b2');
const PREFIX = 'a-weaving-draft-is-three-lists';
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Twill sampler';
const HEADING = 'A 2/2 twill, treadled four ways';
const DRAFTS = ['Straight', 'Reversed', 'Point', 'Broken'];
const MAIN = 'main.pathogen';
const OTHER = 'houndstooth.pathogen';
const YARNS = 'data/houndstooth.csv';

// The files sent, and the project file the workspace writes itself.
const SENT = [
  'main.pathogen',
  'houndstooth.pathogen',
  'parts/draft.pathogen',
  'data/twill.yaml',
  'data/yarns.csv',
  'data/houndstooth.csv',
];
const PROJECT = 'pathogen.json';
const FILES: Record<string, string> = Object.fromEntries(SENT.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
const PROGRAMS = (JSON.parse(readFileSync(join(SAMPLE, PROJECT), 'utf8')) as { entryPoints: string[] }).entryPoints;
const EVERY_FILE = [...SENT, PROJECT];
const FOLDERS = ['data', 'parts'];
if (JSON.stringify(PROGRAMS) !== JSON.stringify([MAIN, OTHER])) throw new Error(`the sample's programs are ${JSON.stringify(PROGRAMS)}`);
const YARN_LINES = FILES[YARNS].split('\n').filter((line) => line.length > 0);
if (YARN_LINES.length !== 5) throw new Error(`${YARNS} has ${YARN_LINES.length} lines, not five`);

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `b2-${tag}`, token: `b2-${randomUUID()}`, handle: `b2${tag}` };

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
  window.__chip = () => window.__deep('program-chip').shadowRoot;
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

/** No error, no error panel, no message over the page. */
async function clean(page: Page, theme: string, what: string): Promise<void> {
  const state = await ev<{ error: string | null; panel: string; toasts: string[]; status: string }>(
    page,
    `const s = (await import('/state/store.js')).store;
     return { error: s.get('error'), panel: __panel(), toasts: __toasts(), status: s.get('compilationStatus') };`,
  );
  if (state.error || state.panel) throw new Error(`${theme}: ${what}: an error is showing: ${JSON.stringify(state)}`);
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
  box: number[];
}
/** The tree lists every file, top to bottom, both folders unfolded, every row inside the panel and the window. */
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
         box: __box(r),
       })),
     };`,
  );
  const paths = tree.rows.map((r) => r.path);
  for (const path of [...FOLDERS, ...EVERY_FILE]) {
    if (!paths.includes(path)) throw new Error(`${theme}: ${what}: the tree has no ${path}: ${paths.join(', ')}`);
  }
  if (paths.length !== FOLDERS.length + EVERY_FILE.length) throw new Error(`${theme}: ${what}: the tree lists more than the sample: ${paths.join(', ')}`);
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
  // The length of each path's data, in the drawing's order: which cloth was drawn.
  shape: string;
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
     return {
       program: rendered.program,
       texts: [...svg.querySelectorAll('text')].map((t) => __flat(t)),
       paths: paths.length,
       fills: [...new Set(paths.map((p) => view.getComputedStyle(p).fill))],
       shape: paths.map((p) => (p.getAttribute('d') ?? '').length).join(','),
       // The drawing in the window's own pixels: the frame's place plus its place in the frame.
       drawing: [Math.round(frame.left + l.left), Math.round(frame.top + l.top), Math.round(frame.left + l.right), Math.round(frame.top + l.bottom)],
       frame: [Math.round(f.left), Math.round(f.top), Math.round(f.right), Math.round(f.bottom)],
     };`,
    60_000,
  );
  if (!drawing.texts.includes(HEADING)) throw new Error(`${theme}: ${what}: the preview has no heading "${HEADING}": ${drawing.texts.slice(0, 6).join(' | ')}`);
  for (const name of DRAFTS) {
    if (!drawing.texts.includes(name)) throw new Error(`${theme}: ${what}: the preview has no draft named ${name}: ${drawing.texts.join(' | ')}`);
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

/** The program chip: its text, whether its list is shut, and whether it sits inside the window. */
async function chipReads(page: Page, theme: string, what: string, name: string): Promise<void> {
  const chip = await ev<{ name: string; title: string; hidden: boolean; listShut: boolean; alert: string; box: number[] }>(
    page,
    `const host = __deep('program-chip'); const pick = __chip().querySelector('.pick');
     return {
       name: __flat(pick.querySelector('.name')),
       title: pick.title,
       hidden: host.hidden,
       listShut: __chip().querySelector('.list').hidden,
       alert: pick.querySelector('.pick-err')?.title ?? '',
       box: __box(pick),
     };`,
  );
  console.log(`${theme}: the program chip reads "${chip.name}" (its title: "${chip.title}"), at ${chip.box.join(',')}`);
  if (chip.hidden) throw new Error(`${theme}: ${what}: the program chip is hidden`);
  if (chip.name !== name) throw new Error(`${theme}: ${what}: the program chip reads "${chip.name}", not "${name}"`);
  if (!chip.listShut) throw new Error(`${theme}: ${what}: the program list is open`);
  if (chip.alert) throw new Error(`${theme}: ${what}: the program chip has a red dot: ${chip.alert}`);
  if (!(chip.box[2] > chip.box[0]) || chip.box[3] > HEIGHT || chip.box[2] > WIDTH) throw new Error(`${theme}: ${what}: the program chip is out of the window: ${chip.box.join(',')}`);
}

async function tour(browser: Browser, theme: string, made: string[]): Promise<void> {
  const created = await api('POST', '/workspace', {
    name: NAME,
    files: Object.fromEntries(SENT.map((path) => [path, { text: FILES[path] }])),
    folders: [],
    entryPoints: PROGRAMS,
  });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);
  const stored = await api('GET', `/workspace/${id}`);
  const files = (stored.files ?? {}) as Record<string, { text?: string }>;
  for (const path of SENT) {
    if (files[path]?.text !== FILES[path]) throw new Error(`${path} as stored differs from the sample: ${Object.keys(files).join(', ')}`);
  }
  if (JSON.stringify(stored.entryPoints) !== JSON.stringify(PROGRAMS)) {
    throw new Error(`the workspace's programs are ${JSON.stringify(stored.entryPoints)}; the sample's are ${JSON.stringify(PROGRAMS)}`);
  }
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
  await poll(page, `return ${row(YARNS)} && ${row('parts/draft.pathogen')} ? 1 : null;`);
  // Nothing has changed yet, so nothing is saved: drawn is enough.
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);

  // 1. The files: the tree, main.pathogen in the editor, main's page in the preview.
  await click(page, row(MAIN));
  await poll(page, `return __pane().activePath === ${JSON.stringify(MAIN)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[MAIN])} ? 1 : null;`);
  await fitPreview(page, theme);

  const crumb = await ev<string>(page, `return __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav.breadcrumb'));`);
  if (!crumb.includes(NAME)) throw new Error(`${theme}: the breadcrumb doesn't name the workspace: ${crumb}`);
  const tabs = `[...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].map((t) => __flat(t.querySelector('.label')) + (t.getAttribute('aria-selected') === 'true' ? ' (open)' : '')).join(', ')`;
  let rows = await treeComplete(page, theme, 'files');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  console.log(`${theme}: the rows' classes: ${rows.map((r) => `${r.path}: ${r.classes}`).join(' | ')}`);
  console.log(`${theme}: the breadcrumb: ${crumb}`);
  console.log(`${theme}: the tabs: ${await ev<string>(page, `return ${tabs};`)}`);
  const mainDrawn = await previewDrawn(page, theme, 'files', MAIN);
  console.log(`${theme}: the preview: ${mainDrawn.program}, ${mainDrawn.paths} paths, the texts ${mainDrawn.texts.join(' | ')}; fills ${mainDrawn.fills.join(' ')}; the drawing at ${mainDrawn.drawing.join(',')} in the preview at ${mainDrawn.frame.join(',')}`);
  const first = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${first.length} lines of ${MAIN}, "${first[0]}" to "${first[first.length - 1]}"`);
  if (!first.some((l) => l.includes('import yarns from "./data/yarns.csv" with {'))) throw new Error(`${theme}: files: the editor doesn't show main.pathogen's imports`);
  await chipReads(page, theme, 'files', 'main');
  await clean(page, theme, 'files');
  await shoot(page, 'files', theme);

  // 2. The yarns: houndstooth chosen in the program chip's list, as a user chooses it.
  await click(page, `__chip().querySelector('.pick')`);
  await poll(page, `return __chip().querySelector('.list').hidden ? null : 1;`);
  const listed = await poll<string[]>(
    page,
    `const rows = [...__chip().querySelectorAll('.prow')];
     return rows.length ? rows.map((r) => r.dataset.path + (r.classList.contains('on') ? ' (shown)' : '') + ': ' + __flat(r.querySelector('.t'))) : null;`,
  );
  console.log(`${theme}: the program list: ${listed.join(' | ')}`);
  if (listed.length !== PROGRAMS.length) throw new Error(`${theme}: the program list has ${listed.length} programs, not ${PROGRAMS.length}`);
  await pause(400);
  await click(page, `__chip().querySelector('.prow[data-path="${OTHER}"] .show')`);
  await poll(page, `return ${store('shownProgram')} === ${JSON.stringify(OTHER)} ? 1 : null;`);
  await poll(page, `const r = ${store('renderedFiles')}; return r && r.program === ${JSON.stringify(OTHER)} && ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  const shut = await ev<boolean>(page, `return __chip().querySelector('.list').hidden;`);
  console.log(`${theme}: after the choice the program list is ${shut ? 'shut' : 'still open: clicked the chip to shut it'}`);
  if (!shut) {
    await click(page, `__chip().querySelector('.pick')`);
    await poll(page, `return __chip().querySelector('.list').hidden ? 1 : null;`);
  }
  await pause(600);
  await fitPreview(page, theme);

  // Then data/houndstooth.csv, opened from the tree.
  await click(page, row(YARNS));
  await poll(page, `return __pane().activePath === ${JSON.stringify(YARNS)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[YARNS])} ? 1 : null;`);
  await page.mouse.move(WIDTH - 6, HEIGHT - 6);
  await pause(900);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  // Opening a file leaves the preview on the program chosen.
  const still = await ev<string | null>(page, `return ${store('shownProgram')};`);
  if (still !== OTHER) throw new Error(`${theme}: yarns: opening ${YARNS} moved the preview to ${String(still)}`);

  const lines = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${lines.length} lines of ${YARNS}: ${lines.map((l) => `"${l}"`).join(' ')}`);
  for (const line of YARN_LINES) {
    if (!lines.includes(line)) throw new Error(`${theme}: yarns: the editor doesn't show the line ${line}`);
  }
  const marks = await ev<number>(page, `return __cm().dom.querySelectorAll('.cm-error-char, .cm-warning-char, .cm-lintRange').length;`);
  if (marks) throw new Error(`${theme}: yarns: the editor marks ${marks} problem(s) in ${YARNS}`);
  console.log(`${theme}: the tabs: ${await ev<string>(page, `return ${tabs};`)}`);
  rows = await treeComplete(page, theme, 'yarns');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  const otherDrawn = await previewDrawn(page, theme, 'yarns', OTHER);
  console.log(`${theme}: the preview: ${otherDrawn.program}, ${otherDrawn.paths} paths, the texts ${otherDrawn.texts.join(' | ')}; fills ${otherDrawn.fills.join(' ')}; the drawing at ${otherDrawn.drawing.join(',')}`);
  // The two programs differ only in their yarns, so the cloth's paths are what tells them apart.
  if (otherDrawn.shape === mainDrawn.shape) throw new Error(`${theme}: yarns: the preview's paths are main's: the cloth didn't change`);
  await chipReads(page, theme, 'yarns', 'houndstooth');
  await clean(page, theme, 'yarns');
  await shoot(page, 'yarns', theme);

  // Nothing was edited: every file is still the sample's, and the main is still main.pathogen.
  const after = await api('GET', `/workspace/${id}`);
  const afterFiles = (after.files ?? {}) as Record<string, { text?: string }>;
  for (const path of SENT) {
    if (afterFiles[path]?.text !== FILES[path]) throw new Error(`${theme}: ${path} changed during the shots`);
  }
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
  console.log(`failed: ${n} page(s) shot to tmp/modules-articles/b2/failed-*.png`);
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
for (const name of ['files', 'yarns']) {
  const light = fileOf(name, 'light');
  const dark = fileOf(name, 'dark');
  if (!existsSync(light) || !existsSync(dark)) throw new Error(`${name}: a version is missing (run both themes once)`);
  console.log(`${PREFIX}-${name}: ${sizeOf(light)}`);
  if (sizeOf(light) !== sizeOf(dark)) throw new Error(`${name}: light is ${sizeOf(light)}, dark is ${sizeOf(dark)}`);
}
console.log('done');
