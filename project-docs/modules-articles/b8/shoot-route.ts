// The screenshots of the route post (series B, post 8, a-route-on-the-wall), light and dark,
// written to website/blog/images/ as the post names them, and the PDF the post's reader
// exports, written beside this script.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account), the way b7's script does it
// (project-docs/modules-articles/b7/shoot-creases.ts, which this one is copied from). The
// workspace, "Enchantments", holds every file of the post's sample samples/post71/05-prints
// that a workspace holds: two programs (main.pathogen, the main, and proof.pathogen), one
// module in parts/, three data files in data/ (a YAML table and two GeoJSON files) and one
// font file in fonts/. The font is a binary file, so it goes in as the playground sends one
// (services/api.ts storeFont, as b4's script does it): the workspace is made with its
// texts, the font's bytes are stored with PUT /workspace/:id/font, and one save names the
// font by its sha256. fonts/OFL.txt stays behind: a workspace holds no .txt.
//
//   1  files   the Files panel open with its three folders unfolded, main.pathogen in the
//              editor, and the preview fitted: the poster (a pale sheet, the walk's dark
//              line with an orange ring at each end, under it the walk's profile as a
//              filled orange shape with a label standing upright over each named place,
//              and the lettering under that)
//   2  background  the inspector opened with the button at the preview's top right, the
//              round swatch beside Background (in the Canvas section) clicked, and the
//              first order's background colour, #f4f1ea, put in over the colour in the
//              picker's text field (whole, as a paste: see the note at that step). The shot
//              is taken with the picker shut again (its L, C
//              and H sliders don't follow a typed colour, so open it reads as if the colour
//              hadn't taken), and is a part of the window: the right of the top bar, the
//              preview's top, and the inspector from its heading down to the Layers
//              heading, with the Canvas section whole. Why: with Bleed + crop marks, a PDF's bleed is filled
//              with the workspace's Background (#f5f5f5 as a workspace comes), not with
//              the paper the program draws, so the sheet gets a grey strip round the
//              cream unless the two are the same colour.
//   3  export  the files unchanged, the Background set, main shown: More actions (the three
//              dots at the right of the breadcrumb's bar), Export, then in the dialog PDF,
//              Units centimeters, the artwork's width typed as 29.7 (its height follows as
//              42) and Margins typed as 0 (then a click on the summary line, to take the
//              caret out of Margins). Bleed + crop marks stays ticked, as it comes. The
//              dialog covers the whole window, so this shot is the whole window; its form
//              is longer than the window, and the shot has it from the top down to the
//              Cover sheet note. Then Download PDF is pressed and the file kept as
//              enchantments--main.pdf beside this script, once its bleed and its paper
//              have been read from it and are the same colour; and once more with Bleed +
//              crop marks unticked, kept in tmp/b8/downloads/, for that page's size.
//   4  proofproof.pathogen opened from the tree (a second tab), proof chosen with the
//              program chip beside the zoom controls, and then ONE change typed into the
//              editor as a person types it: a click after `enchantments` in the import of
//              the walk, twelve Backspaces and `forest-service`, so the line reads
//              `import track from "./data/forest-service.geojson";`. The preview, fitted,
//              is the Forest Service's file place by place: dots, one long orange line
//              across the stretch the file leaves out, and four lines of words.
//
// Before the pictures, the script exports the poster once from a workspace of its own with
// the Background as it comes, takes no picture, and prints that PDF's two colours (the fill
// out to the bleed's edge, and the paper's): the reason for the second shot, read from the
// file. It is kept in tmp/b8/downloads/background-as-it-comes/. The script also prints
// whether the workspace's preview and the dialog's preview change with the Background, pixel
// by pixel, and it measures the profile's labels in the preview: each one's box, and the
// least clear space between a label and its neighbour, the map's line, the profile and the
// title.
//
// What a checker may want of a run is written to shoot-route-results.json beside this
// script, when both themes ran: each PDF's bytes, page (points and millimetres) and two
// colours, the top bar's sizes, the drawings' words, the labels' boxes, each picture's size.
//
// main.pathogen imports the walk itself, so the change in proof.pathogen leaves it drawing:
// the proof shot is held to having no red dot anywhere. It has "Saved" at the right of the
// breadcrumb's bar, which stays from the save on.
//
// Each shot is checked before it's saved: the tree's rows, the program that drew, the
// preview's layers and words, the editor's visible lines, no error panel, no warning, no
// message. The account's name is in the site's header, so the workspace's shots are clipped
// below it, from the breadcrumb down (and the script stops if the name shows below that).
// The workspace and the account are deleted at the end, also when a step throws.
//
// Retake when the workspace's chrome changes (the breadcrumb, the Files panel, the editor's
// tabs, the preview's controls, the program chip), when the Export dialog's PDF controls
// change, or when the sample's files change.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/b8/shoot-route.ts
//   (--theme=light or --theme=dark takes one theme)

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer';

import { formatJsonValue } from '../../../scripts/lib/format-json.js';

import type { Browser, ElementHandle, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b8');
const SAMPLE_FOLDER = 'website/blog/samples/post71/05-prints';
const SAMPLE = join(ROOT, ...SAMPLE_FOLDER.split('/'));
const RESULTS = join(HERE, 'shoot-route-results.json');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'b8', 'shots');
const DOWNLOADS = join(ROOT, 'tmp', 'b8', 'downloads');
const PREFIX = 'a-route-on-the-wall';
// The series' size: b4's to b7's shots are taken at the same.
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Enchantments';
const MAIN = 'main.pathogen';
const PROOF = 'proof.pathogen';
const KIT = 'parts/poster.pathogen';
const ORDERS = 'data/orders.yaml';
const WALK = 'data/enchantments.geojson';
const OTHER_WALK = 'data/forest-service.geojson';
const FONT = 'fonts/BebasNeue-Regular.ttf';
const SHOTS = ['files', 'background', 'export', 'proof'];
// The file the export is kept as, and what the post says the browser names it.
const PDF_NAME = 'enchantments--main.pdf';

// The texts sent, the font sent as its bytes, and the project file the workspace writes itself.
const TEXTS = [MAIN, PROOF, KIT, ORDERS, WALK, OTHER_WALK];
const PROJECT = 'pathogen.json';
const FILES: Record<string, string> = Object.fromEntries(TEXTS.map((path) => [path, readFileSync(join(SAMPLE, path), 'utf8')]));
const FONT_BYTES = readFileSync(join(SAMPLE, FONT));
const FONT_SHA = createHash('sha256').update(FONT_BYTES).digest('hex');
// The sample's programs, in its own project file's order: main first.
const PROGRAMS = (JSON.parse(readFileSync(join(SAMPLE, PROJECT), 'utf8')) as { entryPoints: string[] }).entryPoints;
if (JSON.stringify(PROGRAMS) !== JSON.stringify([MAIN, PROOF])) throw new Error(`the sample's programs are ${JSON.stringify(PROGRAMS)}, not ${MAIN}, then ${PROOF}`);
const FOLDERS = ['data', 'fonts', 'parts'];
// The tree's rows, top to bottom, as the post's alt text reads them: the folders first, each
// with its files, then the programs by name. The workspace's own pathogen.json comes last.
const TREE = ['data', WALK, OTHER_WALK, ORDERS, 'fonts', FONT, 'parts', KIT, MAIN, PROOF];

// The one change of the proof shot: which file the walk is read from.
const BEFORE = 'import track from "./data/enchantments.geojson";';
const AFTER = 'import track from "./data/forest-service.geojson";';
const TAKEN_OUT = 'enchantments';
const TYPED = 'forest-service';
if (FILES[PROOF].split(BEFORE).length !== 2) throw new Error(`${PROOF} doesn't hold the line "${BEFORE}" exactly once`);
if (FILES[MAIN].split(BEFORE).length !== 2) throw new Error(`${MAIN} doesn't hold the line "${BEFORE}" exactly once`);
const CHANGED = FILES[PROOF].replace(BEFORE, AFTER);

// What each program draws: its layers, as the preview names them, and its words in order.
const MAIN_LAYERS = ['sheet', 'route', 'marks', 'heights', 'leaders', 'ink', 'small'];
// The sample's own drawing of the poster (compile:samples, with the font file).
const MAIN_SVG = readFileSync(join(SAMPLE, 'main.svg'), 'utf8');
const sampleLayer = (name: string): string => MAIN_SVG.match(new RegExp(`<path data-layer-name="${name}"[^>]* d="([^"]*)"`))?.[1] ?? '';
// The poster's one line of text, the credit the walk's file asks for; its lettering is outlines.
const MAIN_WORDS = [...MAIN_SVG.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
if (MAIN_WORDS.length !== 1) throw new Error(`the sample's own main.svg has ${MAIN_WORDS.length} lines of text, not the one credit line`);
// Its lettering (the title's lines and the profile's labels): how long its path is.
const SAMPLE_INK = sampleLayer('ink').length;
if (SAMPLE_INK < 10_000) throw new Error(`the sample's drawing has no lettering to compare with (${SAMPLE_INK} characters)`);
// How many pieces (each started by a move) the sample's own drawing has in a layer.
const samplePieces = (name: string): number => (sampleLayer(name).match(/[Mm]/g) ?? []).length;
// The profile's labels: a dashed line up from the profile for each.
const LABELS = samplePieces('leaders');
if (LABELS < 2) throw new Error(`the sample's own main.svg has ${LABELS} leaders: where is the profile?`);
// The sample as it is: OpenStreetMap's walk, whole, so no orange line and no gaps layer.
const WHOLE_LAYERS = ['page', 'trail', 'dots', 'words'];
// Its words are the ones in the sample's own drawing of it (compile:samples).
const WHOLE_WORDS: (string | RegExp)[] = [...readFileSync(join(SAMPLE, 'proof.svg'), 'utf8').matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
if (WHOLE_WORDS.length !== 4 || WHOLE_WORDS[3] !== 'Steps longer than 500 m: 0.') throw new Error(`the sample's own proof.svg reads ${JSON.stringify(WHOLE_WORDS)}`);
// The Forest Service's file, as the post's alt text reads the drawing: one stretch left out.
// Its numbers are the ones the data's own script worked out (build-data.ts, in facts.json).
const SHORT_LAYERS = ['page', 'trail', 'dots', 'gaps', 'words'];
const FACTS = (JSON.parse(readFileSync(join(HERE, 'facts.json'), 'utf8')) as { forestService: { points: number; milesWithTheJump: number; jumpMetres: number } }).forestService;
const SHORT_WORDS: (string | RegExp)[] = [
  `${FACTS.points} places add up to ${FACTS.milesWithTheJump.toFixed(1)} miles.`,
  /^The order prints \d+ miles: \d+\.\d% apart, and 5% is allowed\.$/,
  `The longest step is ${FACTS.jumpMetres.toFixed(0)} m.`,
  'Steps longer than 500 m: 1.',
];
// One orange line and a ring at each of its ends: three pieces of the gaps layer's path.
const GAP_PIECES = 3;

// The colour of the first order's paper, which the workspace's Background is set to before
// the export: the bleed round a PDF's page is filled with the Background, not with what the
// program draws.
const BACKGROUND = /- name: first light\n(?: {4}.*\n)*? {4}background: "(#[0-9a-f]{6})"/.exec(FILES[ORDERS])?.[1] ?? '';
if (!BACKGROUND) throw new Error(`${ORDERS}: the order "first light" has no background colour written as "#rrggbb"`);

// The export: an A3 sheet, in the dialog's centimetres.
const A3 = { width: '29.7', height: '42' };
const SUMMARY_AFTER =
  'Artwork 297 × 420 units prints at 29.7 × 42 cm — page 29.7 × 42 cm with margins. With the bleed and crop marks, the file’s page is 31.57 × 43.87 cm.';
// Under "Bleed + crop marks": the colour the bleed will be, which is the Background set above.
const fillNote = (background: string): string =>
  `The bleed, the strip a print shop trims off, is filled with the workspace’s Background, ${background}. If your drawing has its own background color, set Background to match before you export: it’s in the inspector’s Canvas section.`;

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// Everything printed is kept in tmp/b8/shoot-route.log too: the dialog's lines are long.
const LOG = join(ROOT, 'tmp', 'b8', 'shoot-route.log');
mkdirSync(join(ROOT, 'tmp', 'b8'), { recursive: true });
writeFileSync(LOG, '');
const say = console.log.bind(console);
console.log = (...args: unknown[]): void => {
  say(...args);
  appendFileSync(LOG, `${args.join(' ')}\n`);
};

const d1 =(sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `b8-${tag}`, token: `b8-${randomUUID()}`, handle: `b8${tag}` };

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
  window.__chip = () => window.__deep('program-chip').shadowRoot;
  window.__crumb = () => window.__deep('app-breadcrumb').shadowRoot;
  window.__modal = () => window.__deep('export-modal').shadowRoot;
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

/** A real click at the middle of an element, scrolled into sight first; `count` 3 selects a field's text. */
async function click(page: Page, src: string, count = 1): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.click(rect.x, rect.y, { count });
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

// What the pages have asked of the dev stack so far: its icon file, saves of a workspace, and
// requests that were answered 500 or more, or not at all.
const asked = { icons: 0, saves: 0, failed: 0 };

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
  page.on('request', (r) => {
    if (r.url().includes('material-icons-sprite')) asked.icons += 1;
    if (r.method() === 'PUT' && r.url().includes('/workspace/')) asked.saves += 1;
  });
  page.on('requestfailed', () => {
    asked.failed += 1;
  });
  page.on('response', (r) => {
    if (r.status() >= 500) asked.failed += 1;
    if (r.status() >= 400) console.log(`answered ${r.status()} (${theme}): ${r.request().method()} ${r.url().replace(OWNER.handle, '<handle>')}`);
  });
  // The preview's frame runs this too, and has no localStorage. The save dialog
  // (showSaveFilePicker) can't be answered in a headless browser: without it the Export
  // dialog downloads the file as Firefox and Safari do, under the name it suggests.
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
    try {
      delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
      delete (Window.prototype as unknown as Record<string, unknown>).showSaveFilePicker;
    } catch {
      /* not there to take away */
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
 * The workspace, from its breadcrumb down, within the window; with `whole`, the whole
 * window (the Export dialog covers it). Stops if the account's name is anywhere in what's shot.
 */
async function shoot(page: Page, name: string, theme: string, whole = false): Promise<void> {
  const top = whole ? 0 : await ev<number>(page, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
  const png = await page.screenshot({ clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top }, captureBeyondViewport: false });
  // Behind the dialog the header is covered: only the dialog's own words are in the shot.
  const named = await ev<string>(
    page,
    `const walk = (root, out = []) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot, out);
         if (el.children.length === 0 && (el.textContent.includes('${OWNER.handle}') || (el.value ?? '').includes?.('${OWNER.handle}'))) out.push(el);
       }
       return out;
     };
     return walk(${whole ? `__modal()` : 'document'})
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
  status: string;
  saveStatus: string;
  consoleToggle: string;
}
async function signsOf(page: Page): Promise<Signs> {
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
       treeDots: failing.map((r) => r.dataset.path + ': ' + (r.querySelector('.icon')?.title ?? '').replace(/\\n/g, ' / ')),
       editorMarks: __cm().dom.querySelectorAll('.cm-lintRange, .cm-error-char, .cm-warning-char, .cm-lint-marker').length,
       tabMarks: [...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].filter((t) => /err|fail|problem/.test(t.className) || t.querySelector('[class*="err"]')).map((t) => __flat(t.querySelector('.label')) + ' (' + t.className + ')'),
       consoleToggle: toggle ? __flat(toggle) + ' [' + toggle.className + ']' + (toggle.title ? ' title "' + toggle.title + '"' : '') : 'none',
     };`,
  );
}

/** No error, no error panel, nothing the compile warned of, no message, no red dot anywhere. */
async function clean(page: Page, theme: string, what: string): Promise<Signs> {
  const state = await signsOf(page);
  if (state.error || state.panel) throw new Error(`${theme}: ${what}: an error is showing: ${JSON.stringify(state)}`);
  if (state.warnings.length) throw new Error(`${theme}: ${what}: the compile warned: ${state.warnings.join(' | ')}`);
  if (state.toasts.length) throw new Error(`${theme}: ${what}: a message is showing: ${JSON.stringify(state.toasts)}`);
  if (state.chipDot || state.treeDots.length || state.editorMarks || state.tabMarks.length) throw new Error(`${theme}: ${what}: something is marked as failing: ${JSON.stringify(state)}`);
  if (state.status !== 'idle') throw new Error(`${theme}: ${what}: the preview is still ${state.status}`);
  return state;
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
  for (const path of [...FOLDERS, ...TEXTS, FONT]) {
    if (!paths.includes(path)) throw new Error(`${theme}: ${what}: the tree has no ${path}: ${paths.join(', ')}`);
  }
  const extra = paths.filter((path) => !FOLDERS.includes(path) && !TEXTS.includes(path) && path !== FONT && path !== PROJECT);
  if (extra.length) throw new Error(`${theme}: ${what}: the tree lists more than the sample: ${extra.join(', ')}`);
  for (const r of tree.rows) {
    if (r.folder && r.expanded !== 'true') throw new Error(`${theme}: ${what}: the folder ${r.path} is folded`);
    const inside = r.box[2] > r.box[0] && r.box[1] >= tree.list[1] - 1 && r.box[3] <= tree.list[3] + 1 && r.box[3] <= HEIGHT && r.box[0] >= 0;
    if (!inside) throw new Error(`${theme}: ${what}: the row ${r.path} is cut off: ${r.box.join(',')} in ${tree.list.join(',')}`);
  }
  if (tree.scrolls) throw new Error(`${theme}: ${what}: the tree scrolls, so some of it is out of sight`);
  // The order the post's alt text gives, with the workspace's own project file last and locked.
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
  // How long each layer's path data is, in characters.
  lengths: Record<string, number>;
  drawing: number[];
  frame: number[];
}
/** The preview holds the drawing of `program`, with these layers and these words, whole and at a size that reads. */
async function previewDrawn(page: Page, theme: string, what: string, program: string, layers: string[], words: (string | RegExp)[]): Promise<Drawing> {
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
     const lengths = {};
     for (const el of svg.querySelectorAll('[data-layer-name]')) {
       const n = el.getAttribute('data-layer-name');
       const own = el.tagName.toLowerCase() === 'path' ? [el] : [...el.querySelectorAll('path')];
       pieces[n] = (pieces[n] ?? 0) + own.reduce((sum, p) => sum + ((p.getAttribute('d') ?? '').match(/[Mm]/g) ?? []).length, 0);
       lengths[n] = (lengths[n] ?? 0) + own.reduce((sum, p) => sum + (p.getAttribute('d') ?? '').length, 0);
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
       lengths,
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
  if (drawing.texts.length !== words.length || !words.every((w, i) => (typeof w === 'string' ? drawing.texts[i] === w : w.test(drawing.texts[i])))) {
    throw new Error(`${theme}: ${what}: the preview's words aren't ${JSON.stringify(words.map(String))}: ${JSON.stringify(drawing.texts)}`);
  }
  const [dl, dt, dr, db] = drawing.drawing;
  const [fl, ft, fr, fb] = drawing.frame;
  if (dl < fl || dt < ft || dr > fr || db > Math.min(fb, HEIGHT)) {
    throw new Error(`${theme}: ${what}: the drawing (${drawing.drawing.join(',')}) runs past the preview (${drawing.frame.join(',')})`);
  }
  // Fitted: the drawing takes most of the preview's height or of its width.
  const share = Math.max((db - dt) / (Math.min(fb, HEIGHT) - ft), (dr - dl) / (fr - fl));
  if (share < 0.65) throw new Error(`${theme}: ${what}: the drawing is small in the preview (${Math.round(share * 100)}% of it): ${drawing.drawing.join(',')} in ${drawing.frame.join(',')}`);
  return drawing;
}
const drawnLine = (d: Drawing): string =>
  `${d.program}, ${d.paths} paths, ${d.texts.length} texts (${d.texts.join(' | ')}); layers ${d.layers.map((l) => `${l.name} <${l.tag}> stroke ${l.stroke} fill ${l.fill}`).join('; ')}; pieces ${JSON.stringify(d.pieces)}; path data ${JSON.stringify(d.lengths)}; the drawing at ${d.drawing.join(',')} in the preview at ${d.frame.join(',')}`;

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

/** The chip's list, opened with a click on the chip. */
async function openList(page: Page): Promise<void> {
  await click(page, `__chip().querySelector('.pick')`);
  await poll(page, `const list = __chip().querySelector('.list'); return list && !list.hidden && __chip().querySelectorAll('.prow').length === ${PROGRAMS.length} ? 1 : null;`);
}

type Stored = Record<string, { text?: string; sha256?: string; size?: number }>;
/** Every file as stored is the sample's, but for the ones named in `changed`; the font by its hash. */
function sameAsSample(files: Stored, when: string, changed: Record<string, string> = {}): void {
  for (const path of TEXTS) {
    const want = changed[path] ?? FILES[path];
    if (files[path]?.text !== want) throw new Error(`${path} ${when} differs from ${path in changed ? 'the sample with the one line changed' : 'the sample'}: ${Object.keys(files).join(', ')}`);
  }
  if (files[FONT]?.sha256 !== FONT_SHA) throw new Error(`${FONT} ${when} isn't the sample's font: ${JSON.stringify(files[FONT])}`);
}

/**
 * Everything the Export dialog's form shows, top to bottom, a line for each label, control
 * and note, with its words as they are on the screen. A line ends "(scrolled out)" when it
 * isn't inside the form's visible part.
 */
async function dialogLines(page: Page): Promise<string[]> {
  return ev(
    page,
    `const root = __modal();
     const scroller = root.querySelector('.form-scroll').getBoundingClientRect();
     const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
     const out = [];
     const add = (el, line) => {
       const r = el.getBoundingClientRect();
       const inForm = el.closest('.form-scroll');
       out.push(line + (inForm && (r.top < scroller.top - 1 || r.bottom > scroller.bottom + 1) ? '   (scrolled out)' : ''));
     };
     const walk = (node) => {
       for (const el of node.children) {
         const tag = el.tagName.toLowerCase();
         if (tag === 'style' || tag === 'svg' || !shown(el)) continue;
         if (tag === 'h2') add(el, 'title: "' + __flat(el) + '"');
         else if (tag === 'label') add(el, 'label: "' + __flat(el) + '"');
         // A shut fold's rows keep their boxes (content-visibility), so they are passed over by hand.
         else if (tag === 'details' && !el.open) add(el, 'fold: "' + __flat(el.querySelector('summary')) + '" (shut)');
         else if (tag === 'summary') add(el, 'fold: "' + __flat(el) + '" (open)');
         else if (tag === 'select') add(el, '  list #' + el.id + ' reads "' + __flat(el.selectedOptions[0]) + '"; its choices: ' + [...el.querySelectorAll('option')].map((o) => (o.parentElement.tagName === 'OPTGROUP' ? '[' + o.parentElement.label + '] ' : '') + __flat(o)).join(' | '));
         else if (tag === 'input') add(el, '  field #' + el.id + ' (' + el.type + '): ' + (el.type === 'checkbox' ? (el.checked ? 'ticked' : 'not ticked') : '"' + el.value + '"') + (el.placeholder ? ', placeholder "' + el.placeholder + '"' : ''));
         else if (tag === 'button') {
           const sub = el.querySelector('.fmt-sub');
           const words = sub ? '"' + el.childNodes[0].textContent.trim() + '" over the smaller words "' + __flat(sub) + '"' : '"' + __flat(el) + '"';
           add(el, '  button' + (el.id ? ' #' + el.id : '') + ': ' + words + (el.classList.contains('active') ? ' (chosen)' : '') + (el.getAttribute('aria-checked') ? ' (switch, ' + (el.getAttribute('aria-checked') === 'true' ? 'on' : 'off') + ')' : '') + (el.title ? ', hover text "' + el.title + '"' : '') + (el.disabled ? ' (disabled)' : ''));
         }
         else if (tag === 'p') add(el, (el.id === 'pdf-summary' ? 'summary line: "' : 'note: "') + __flat(el) + '"');
         else if (tag === 'span' && /unit-suffix|dim-prefix|px-suffix/.test(el.className)) add(el, '    (beside the field: "' + __flat(el) + '")');
         else walk(el);
       }
     };
     walk(root.querySelector('.form-panel'));
     return out;`,
  );
}
const summaryLine = (page: Page): Promise<string> => ev<string>(page, `return __flat(__modal().querySelector('#pdf-summary'));`);
const field = (page: Page, id: string): Promise<string> => ev<string>(page, `return __modal().querySelector('#${id}').value;`);

/** A list's choice, set as puppeteer sets one (the option chosen, then the list's input and change events). */
async function choose(page: Page, id: string, value: string): Promise<void> {
  const handle = await page.evaluateHandle(`(() => { ${DEEP} return __modal().querySelector('#${id}'); })()`);
  await (handle.asElement() as ElementHandle<HTMLSelectElement>).select(value);
  await handle.dispose();
}

/** A field's text selected with three clicks, and a value typed over it. */
async function typeOver(page: Page, id: string, value: string): Promise<void> {
  await click(page, `__modal().querySelector('#${id}')`, 3);
  await page.keyboard.type(value);
  await pause(200);
}

interface Download {
  named: string;
  bytes: number;
  path: string;
  status: string;
  open: boolean;
}
/** The dialog's Download button pressed, and the file the browser saves caught in a folder of its own. */
async function download(page: Page, theme: string, into: string): Promise<Download> {
  rmSync(into, { recursive: true, force: true });
  mkdirSync(into, { recursive: true });
  const cdp = await page.createCDPSession();
  const names: string[] = [];
  cdp.on('Browser.downloadWillBegin', (e: { suggestedFilename: string }) => names.push(e.suggestedFilename));
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: into, eventsEnabled: true });
  const button = await ev<string>(page, `return __flat(__modal().querySelector('.download-btn'));`);
  await click(page, `__modal().querySelector('.download-btn')`);
  const seen = new Set<string>();
  let file = '';
  let size = -1;
  for (const until = Date.now() + 120_000; Date.now() < until; ) {
    const words = await ev<string>(page, `return __flat(__modal().querySelector('.download-btn')) + ' / ' + __flat(__modal().querySelector('.export-status'));`).catch(() => '');
    if (words && !seen.has(words)) {
      seen.add(words);
      console.log(`${theme}: while exporting, the button and the status read: ${words}`);
    }
    const found = readdirSync(into).find((f) => f.endsWith('.pdf'));
    if (found) {
      const now = statSync(join(into, found)).size;
      if (now > 0 && now === size) {
        file = found;
        break;
      }
      size = now;
    }
    await pause(300);
  }
  if (!file) throw new Error(`${theme}: no PDF came down after "${button}": the folder holds ${readdirSync(into).join(', ') || 'nothing'}`);
  await poll(page, `return __modal().querySelector('.download-btn').disabled ? null : 1;`, 60_000);
  const after = await ev<{ status: string; open: boolean; button: string; done: string }>(
    page,
    `return { status: __flat(__modal().querySelector('.export-status')), open: __deep('export-modal').classList.contains('open'), button: __flat(__modal().querySelector('.download-btn')), done: __flat(__modal().querySelector('.export-done')) };`,
  );
  await cdp.detach();
  console.log(`${theme}: pressed "${button}": the browser was offered the name "${names.join(', ')}" and saved ${file}, ${size} bytes; afterwards the dialog is ${after.open ? 'still open' : 'closed'}, its button reads "${after.button}", its status "${after.status}" and its line for a written file "${after.done}"`);
  // The post's step 9: "A line above the buttons says so when the file is written."
  if (after.done !== `Downloaded ${file}.`) throw new Error(`${theme}: after the download the dialog's line reads "${after.done}", not "Downloaded ${file}."`);
  return { named: names[0] ?? file, bytes: size, path: join(into, file), status: after.status, open: after.open };
}

interface Colours {
  page: string;
  bleed: string;
  bleedBox: string;
  paper: string;
}
/**
 * A PDF's page, and two of its colours, read from its page's drawing commands as the
 * repository's own tool prints them (npm run inspect:pdf): the fill of the first rectangle,
 * which with Bleed + crop marks is the sheet out to the bleed's edge, and the fill of the
 * first closed outline after it, which is the program's own paper. Each is given as the
 * file writes it: `0.96 g` is a grey, `0.96 0.95 0.92 rg` a red, a green and a blue, each
 * from 0 to 1 and to two decimals.
 */
function coloursOf(pdf: string): Colours {
  const tool = (command: string): string =>
    execFileSync('npx', ['tsx', 'scripts/inspect-pdf.ts', command, pdf], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const page = tool('summary').split('\n').find((line) => line.startsWith('page 1:')) ?? 'no page';
  const lines = tool('dump-stream').split('\n').map((line) => line.trim());
  let fill = 'none';
  let bleed = '';
  let bleedBox = '';
  let paper = '';
  for (let i = 0; i < lines.length && !paper; i += 1) {
    if (/^[\d.]+ g$/.test(lines[i]) || /^[\d.]+ [\d.]+ [\d.]+ rg$/.test(lines[i])) fill = lines[i];
    else if (!bleed && / re$/.test(lines[i]) && lines[i + 1] === 'f') {
      bleed = fill;
      bleedBox = lines[i];
    } else if (bleed && lines[i] === 'h' && lines[i + 1] === 'f') paper = fill;
  }
  if (!bleed || !paper) throw new Error(`${pdf}: its drawing commands don't start with a filled rectangle and then a filled outline`);
  return { page, bleed, bleedBox, paper };
}
/** A colour as a PDF writes it, as three numbers. */
const asRgb = (written: string): number[] => {
  const parts = written.split(' ');
  const numbers = parts.slice(0, -1).map(Number);
  return parts[parts.length - 1] === 'g' ? [numbers[0], numbers[0], numbers[0]] : numbers;
};
/** A hex colour as a PDF writes one: `#f4f1ea` is `0.96 0.95 0.92`. */
const asWritten = (hex: string): string =>
  [1, 3, 5].map((at) => String(Math.round((parseInt(hex.slice(at, at + 2), 16) / 255) * 100) / 100)).join(' ');

/** How two pictures of the same size differ: how many pixels, and by how much at most in one channel. */
function difference(a: Buffer, b: Buffer): string {
  const one = PNG.sync.read(a);
  const two = PNG.sync.read(b);
  if (one.width !== two.width || one.height !== two.height) return `sizes differ: ${one.width}x${one.height} and ${two.width}x${two.height}`;
  let pixels = 0;
  let most = 0;
  // The box the differing pixels lie in, and how many of them are on its outline's rows and columns.
  const box = [one.width, one.height, -1, -1];
  for (let i = 0; i < one.data.length; i += 4) {
    const d = Math.max(Math.abs(one.data[i] - two.data[i]), Math.abs(one.data[i + 1] - two.data[i + 1]), Math.abs(one.data[i + 2] - two.data[i + 2]));
    if (d === 0) continue;
    pixels += 1;
    most = Math.max(most, d);
    const x = (i / 4) % one.width;
    const y = Math.floor(i / 4 / one.width);
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  if (pixels === 0) return `the same, pixel for pixel (${one.width}x${one.height})`;
  let onEdge = 0;
  for (let i = 0; i < one.data.length; i += 4) {
    if (one.data[i] === two.data[i] && one.data[i + 1] === two.data[i + 1] && one.data[i + 2] === two.data[i + 2]) continue;
    const x = (i / 4) % one.width;
    const y = Math.floor(i / 4 / one.width);
    if (x - box[0] < 3 || box[2] - x < 3 || y - box[1] < 3 || box[3] - y < 3) onEdge += 1;
  }
  return `${pixels} of ${one.width * one.height} pixels differ, by ${most} of 255 at most, inside the box ${box.join(',')} of ${one.width}x${one.height}, ${onEdge} of them within 3 pixels of that box's outline`;
}
/** A picture of one part of the window (an element, or a box in the window's pixels), kept in tmp/b8/shots/ too. */
async function partShot(page: Page, src: string | number[], name: string): Promise<Buffer> {
  const box = typeof src === 'string' ? await ev<number[]>(page, `return __box(${src});`) : src;
  const png = Buffer.from(await page.screenshot({ clip: { x: box[0], y: box[1], width: Math.min(WIDTH, box[2]) - box[0], height: Math.min(HEIGHT, box[3]) - box[1] }, captureBeyondViewport: false }));
  writeFileSync(join(SCRATCH, `${name}.png`), png);
  return png;
}

interface Labels {
  // Each label of the profile, left to right: its leader's x, how many outlines (letters and
  // figures) it holds, and its box, in the drawing's units (millimetres).
  labels: { x: number; outlines: number; box: number[] }[];
  // The least clear space, in millimetres: between two neighbouring labels; from a label to
  // the map's line (its ink, not its middle); to the end rings; to the profile's shape; to the
  // title's lettering. Below zero, two things overlap.
  least: { labelToLabel: number; labelToRoute: number; labelToRings: number; labelToProfile: number; labelToTitle: number; profileToTitle: number; routeToLabelsTop: number };
  // Where the labels are in the window, in its own pixels.
  band: number[];
}
/**
 * The profile's labels in the preview, measured: the lettering is outlines in one path, a
 * move to a place for each letter, so each letter's box is asked of the browser, and the
 * ones over the leaders' tops are the labels', gathered by the leader they stand over.
 */
async function labelsOf(page: Page): Promise<Labels> {
  return ev(
    page,
    `const pane = __deep('svg-preview-pane'); const doc = pane._iframeDoc; const svg = doc.getElementById('preview');
     const NS = 'http://www.w3.org/2000/svg';
     const layer = (n) => svg.querySelector('path[data-layer-name="' + n + '"]');
     const host = layer('ink').parentNode;
     const boxOf = (d) => { const p = doc.createElementNS(NS, 'path'); p.setAttribute('d', d); host.appendChild(p); const b = p.getBBox(); p.remove(); return [b.x, b.y, b.x + b.width, b.y + b.height]; };
     const round = (n) => Math.round(n * 100) / 100;
     const letters = layer('ink').getAttribute('d').split(/(?=M)/).map((s) => s.trim()).filter(Boolean).map(boxOf);
     const leaders = [...layer('leaders').getAttribute('d').matchAll(/M\\s*([-\\d.e]+)[ ,]+([-\\d.e]+)\\s*L\\s*([-\\d.e]+)[ ,]+([-\\d.e]+)/g)].map((m) => ({ x: Number(m[1]), from: Number(m[2]), to: Number(m[4]) }));
     const foot = Math.min(...leaders.map((l) => l.to));
     const labels = leaders.map((l) => ({ x: l.x, from: l.from, outlines: 0, box: [Infinity, Infinity, -Infinity, -Infinity] }));
     const others = [];
     for (const g of letters) {
       if (g[3] > foot + 0.01) { others.push(g); continue; }
       const middle = (g[0] + g[2]) / 2;
       const label = labels.reduce((best, l) => (Math.abs(l.x - middle) < Math.abs(best.x - middle) ? l : best));
       label.outlines += 1;
       label.box = [Math.min(label.box[0], g[0]), Math.min(label.box[1], g[1]), Math.max(label.box[2], g[2]), Math.max(label.box[3], g[3])];
     }
     labels.sort((a, b) => a.x - b.x);
     // How far apart two boxes are (below zero when they overlap both ways), and a point from a box.
     const apart = (a, b) => { const dx = Math.max(a[0] - b[2], b[0] - a[2]); const dy = Math.max(a[1] - b[3], b[1] - a[3]); return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy); };
     const from = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
     const halfOf = (n) => parseFloat(doc.defaultView.getComputedStyle(layer(n)).strokeWidth) / 2;
     const route = [...layer('route').getAttribute('d').matchAll(/([-\\d.e]+)[ ,]+([-\\d.e]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
     const rings = (() => { const b = layer('marks').getBBox(); const h = halfOf('marks'); return [b.x - h, b.y - h, b.x + b.width + h, b.y + b.height + h]; })();
     const profile = (() => { const b = layer('heights').getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; })();
     const titleTop = Math.min(...others.map((g) => g[1]));
     const all = [Math.min(...labels.map((l) => l.box[0])), Math.min(...labels.map((l) => l.box[1])), Math.max(...labels.map((l) => l.box[2])), Math.max(...labels.map((l) => l.box[3]))];
     const mark = doc.createElementNS(NS, 'rect');
     mark.setAttribute('x', all[0] - 2); mark.setAttribute('y', all[1] - 2); mark.setAttribute('width', all[2] - all[0] + 4); mark.setAttribute('height', all[3] - all[1] + 4); mark.setAttribute('fill', 'none');
     host.appendChild(mark);
     const m = mark.getBoundingClientRect(); mark.remove();
     const frame = [...pane.shadowRoot.querySelectorAll('iframe')][0].getBoundingClientRect();
     return {
       labels: labels.map((l) => ({ x: round(l.x), outlines: l.outlines, box: l.box.map(round) })),
       least: {
         labelToLabel: round(Math.min(...labels.slice(1).map((l, i) => apart(l.box, labels[i].box)))),
         labelToRoute: round(Math.min(...labels.map((l) => Math.min(...route.map((p) => from(p, l.box))))) - halfOf('route')),
         labelToRings: round(Math.min(...labels.map((l) => apart(l.box, rings)))),
         labelToProfile: round(Math.min(...labels.map((l) => apart(l.box, profile)))),
         labelToTitle: round(titleTop - Math.max(...labels.map((l) => l.box[3]))),
         profileToTitle: round(titleTop - profile[3]),
         routeToLabelsTop: round(all[1] - Math.max(...route.map((p) => p[1])) - halfOf('route')),
       },
       band: [Math.floor(frame.left + m.left), Math.floor(frame.top + m.top), Math.ceil(frame.left + m.right), Math.ceil(frame.top + m.bottom)],
     };`,
  );
}
/** A picture turned a quarter of a turn clockwise, so that lettering that reads upward reads across. */
function turned(png: Buffer): Buffer {
  const from = PNG.sync.read(png);
  const to = new PNG({ width: from.height, height: from.width });
  for (let y = 0; y < from.height; y += 1) {
    for (let x = 0; x < from.width; x += 1) {
      const at = (y * from.width + x) * 4;
      const put = (x * to.width + (from.height - 1 - y)) * 4;
      from.data.copy(to.data, put, at, at + 4);
    }
  }
  return PNG.sync.write(to);
}

// What another script may want to read of this run: written to shoot-route-results.json.
const results: Record<string, unknown> = {};
/** A PDF's page as its MediaBox gives it, in points and in millimetres. */
function pageOf(pdf: string): { points: number[]; millimetres: number[] } {
  const box = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(readFileSync(pdf, 'latin1'));
  if (!box) throw new Error(`${pdf}: no MediaBox`);
  const points = [Number(box[3]) - Number(box[1]), Number(box[4]) - Number(box[2])];
  return { points, millimetres: points.map((n) => Math.round((n / 72) * 25.4 * 100) / 100) };
}

// The Export dialog's preview as it is with the Background the workspace comes with, light theme.
let dialogBefore: Buffer | null = null;
// The workspace's preview in that same run: another workspace and another page with the same
// Background, for how much two pictures of the same thing differ by themselves.
let previewAsItCame: Buffer | null = null;

/**
 * One theme's pictures. With `asItComes`, no picture is taken and the Background is left as
 * a workspace comes (#f5f5f5): the poster is exported, the PDF's two colours are printed,
 * and that is all.
 */
async function tour(browser: Browser, theme: string, made: string[], asItComes = false): Promise<void> {
  if (asItComes) console.log(`\n=== first, light theme, no pictures: the export with the Background as a workspace comes ===`);
  else console.log(`\n=== ${theme}: the pictures ===`);
  // The texts first: a font is never sent as text, and its bytes need a workspace to go to.
  const texts = Object.fromEntries(TEXTS.map((path) => [path, { text: FILES[path] }]));
  const created = await api('POST', '/workspace', { name: NAME, files: texts, folders: [], entryPoints: PROGRAMS });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);
  const font = await storeFont(id, FONT_BYTES);
  if (font.sha256 !== FONT_SHA) throw new Error(`the font wasn't stored: ${JSON.stringify(font)}`);
  const saved = await api('PUT', `/workspace/${id}`, { files: { ...texts, [FONT]: { sha256: FONT_SHA } }, entryPoints: PROGRAMS });
  if (saved.status !== 200) throw new Error(`the save that names the font was refused: ${JSON.stringify(saved)}`);

  const stored = await api('GET', `/workspace/${id}`);
  const files = (stored.files ?? {}) as Stored;
  sameAsSample(files, 'as stored');
  if (JSON.stringify(stored.entryPoints) !== JSON.stringify(PROGRAMS)) {
    throw new Error(`the workspace's programs are ${JSON.stringify(stored.entryPoints)}, not ${JSON.stringify(PROGRAMS)}`);
  }
  console.log(`${theme}: the workspace as stored holds ${Object.keys(files).join(', ')}; its programs ${JSON.stringify(stored.entryPoints)}; the font ${FONT_BYTES.byteLength} bytes`);
  const url = `${APP}/workspace/${created.slug as string}--${id}`;
  console.log(`${theme}: the workspace's address ends /workspace/${created.slug as string}--…`);

  const page = await newPage(browser, theme);
  await openWorkspace(page, url);
  console.log(`${theme}: the save dialog is ${await ev<boolean>(page, `return 'showSaveFilePicker' in window;`) ? 'still there' : 'taken away: the Export dialog downloads its file'}`);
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
  await poll(page, `return ${[...TEXTS.filter((path) => path !== MAIN), FONT].map((path) => row(path)).join(' && ')} ? 1 : null;`);
  // Nothing has changed yet, so nothing is saved: drawn is enough.
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);

  // 1. The files: the tree, main.pathogen in the editor, the poster in the preview.
  await click(page, row(MAIN));
  await poll(page, `return __pane().activePath === ${JSON.stringify(MAIN)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[MAIN])} ? 1 : null;`);
  await fitPreview(page, theme);

  const crumbWords = `__flat(__crumb().querySelector('nav.breadcrumb'))`;
  const crumb = await ev<string>(page, `return ${crumbWords};`);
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
  const poster = await previewDrawn(page, theme, 'files', MAIN, MAIN_LAYERS, MAIN_WORDS);
  console.log(`${theme}: the preview: ${drawnLine(poster)}`);
  // The lettering is outlines from the font file: a path about as long as the sample's own.
  if (Math.abs(poster.lengths.ink - SAMPLE_INK) > SAMPLE_INK * 0.2) throw new Error(`${theme}: files: the lettering's path is ${poster.lengths.ink} characters, and the sample's own is ${SAMPLE_INK}: is it drawn from the font file?`);
  // The rings, the profile and its leaders: as many pieces as in the sample's own drawing.
  for (const name of ['marks', 'heights', 'leaders']) {
    if (poster.pieces[name] !== samplePieces(name)) throw new Error(`${theme}: files: the ${name} layer holds ${poster.pieces[name]} pieces, and the sample's own drawing ${samplePieces(name)}`);
  }
  // The profile's labels, measured, and a close picture of them turned to read across (for
  // whoever reads the labels off: tmp/b8/shots/labels-*.png, top to bottom is left to right).
  const measured = await labelsOf(page);
  console.log(`${theme}: the profile's ${measured.labels.length} labels, left to right (leader's x, outlines, box in mm): ${measured.labels.map((l) => `${l.x}: ${l.outlines} outlines, ${l.box.join(' ')}`).join(' | ')}`);
  console.log(`${theme}: the least clear space, in mm (below zero is an overlap): ${JSON.stringify(measured.least)}`);
  if (measured.labels.length !== LABELS || measured.labels.some((l) => l.outlines === 0)) throw new Error(`${theme}: files: the profile has ${measured.labels.length} labels with ${measured.labels.map((l) => l.outlines).join(', ')} outlines, and the sample's own drawing ${LABELS} leaders`);
  const [bl, bt, br, bb] = measured.band;
  writeFileSync(join(SCRATCH, `labels-${asItComes ? 'as-it-comes' : theme}.png`), turned(Buffer.from(await page.screenshot({ clip: { x: bl, y: bt, width: br - bl, height: bb - bt }, captureBeyondViewport: false }))));
  if (!asItComes) {
    results.labels = measured;
    // The same outlines large, on a page of their own: the preview's own lettering path, each
    // label turned to read across, a row each, left to right from the top.
    const inkData = await ev<string>(page, `return __deep('svg-preview-pane')._iframeDoc.querySelector('#preview path[data-layer-name="ink"]').getAttribute('d');`);
    console.log(`${theme}: the preview's lettering path is ${inkData === sampleLayer('ink') ? 'the same, character for character, as' : 'NOT the same as'} the one in the sample's own main.svg (${inkData.length} and ${sampleLayer('ink').length} characters)`);
    const per = 18;
    const rowHeight = 7 * per;
    const wide = 48 * per;
    const rowsOf = measured.labels
      .map((l, i) => `<svg x="0" y="${i * rowHeight}" width="${wide}" height="${rowHeight}"><use href="#ink" transform="translate(${per} ${rowHeight / 2}) scale(${per}) rotate(90) translate(${-(l.box[0] + l.box[2]) / 2} ${-l.box[3]})"/></svg>`)
      .join('');
    const large = await browser.newPage();
    await large.setViewport({ width: wide, height: rowHeight * measured.labels.length, deviceScaleFactor: 1 });
    await large.setContent(`<body style="margin:0;background:#fff"><svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${rowHeight * measured.labels.length}" style="display:block"><defs><path id="ink" d="${inkData}" fill="#111"/></defs>${rowsOf}</svg></body>`);
    await large.screenshot({ path: join(SCRATCH, `labels-large-${theme}.png`) });
    await large.close();
  }
  const first = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${first.length} lines of ${MAIN} (of ${FILES[MAIN].split('\n').length - 1}), "${first[0]}" to "${first[first.length - 1]}"; their numbers ${await ev<string>(page, `return __numbers();`)}`);
  if (!first.includes(BEFORE)) throw new Error(`${theme}: files: the editor doesn't show ${MAIN}'s imports`);
  await chipReads(page, theme, 'files', 'main');
  let signs = await clean(page, theme, 'files');
  console.log(`${theme}: files: nothing marked as failing; the save status is "${signs.saveStatus}", the Console toggle ${signs.consoleToggle}`);
  if (!asItComes) await shoot(page, 'files', theme);
  if (!asItComes) results[`${theme}TopBarMain`] = /\((\d+(?:\.\d+)? [KM]B)\)/.exec(crumb)?.[1] ?? crumb;
  const paperFill = poster.layers.find((l) => l.name === 'sheet')?.fill ?? '';
  const [pr, pg, pb] = [1, 3, 5].map((at) => parseInt(BACKGROUND.slice(at, at + 2), 16));
  if (paperFill !== `rgb(${pr}, ${pg}, ${pb})`) throw new Error(`${theme}: the poster's paper is ${paperFill} in the preview, and the order's background is ${BACKGROUND}`);
  // The drawing alone, as the preview shows it: not the zoom controls, whose figure fades in.
  const previewBefore = await partShot(page, poster.drawing, `preview-before-${asItComes ? 'as-it-comes' : theme}`);
  if (asItComes) previewAsItCame = previewBefore;
  else if (previewAsItCame && theme === 'light') console.log(`${theme}: the drawing in the preview, in two workspaces with the same Background (#f5f5f5): ${difference(previewAsItCame, previewBefore)}`);

  // 2. The Background: the inspector opened with the button at the preview's top right, the
  //    swatch beside Background clicked, and the order's colour typed over the picker's own.
  if (!asItComes) {
    const opener = await ev<string>(page, `const b = __deep('#inspector-open-btn'); return 'hover text "' + b.title + '", at ' + __box(b).join(',');`);
    console.log(`${theme}: the inspector's button, at the preview's top right: ${opener}`);
    await click(page, `__deep('#inspector-open-btn')`);
    await poll(page, `return ${store('inspectorOpen')} && __deep('canvas-panel') && __deep('canvas-panel').getBoundingClientRect().width > 0 ? 1 : null;`);
    await pause(800);
    const inspector = await ev<Record<string, unknown>>(
      page,
      `const i = __deep('inspector-panel').shadowRoot; const c = __deep('canvas-panel').shadowRoot;
       const heads = [...i.querySelectorAll('canvas-panel, layers-panel, palette-panel, cssvar-panel')].map((p) => __flat(p.shadowRoot.querySelector('.panel-header, button, h3, summary')));
       return {
         at: __box(__deep('inspector-panel')),
         header: __flat(i.querySelector('.inspector-header span')), close: i.querySelector('.close-btn').title,
         sections: heads,
         canvas: [...c.querySelectorAll('.row')].map((r) => __flat(r.querySelector('.row-label')) + ': ' + [...r.querySelectorAll('.row-controls > *')].map((el) =>
           el.tagName === 'SELECT' ? 'list "' + __flat(el.selectedOptions[0]) + '"' + (el.title ? ' (hover "' + el.title + '")' : '')
           : el.tagName === 'INPUT' ? 'tick box ' + (el.checked ? 'ticked' : 'not ticked') + ' (hover "' + el.title + '")'
           : el.tagName === 'PATHOGEN-COLOR-INPUT' ? 'swatch ' + el.value + ' (hover "' + el.shadowRoot.querySelector('color-input').shadowRoot.querySelector('.trigger').title + '")'
           : 'words "' + __flat(el) + '"').join(', ')),
         // The button that opened it: where it is now, and whether the open inspector lies over it.
         opener: (() => { const b = __deep('#inspector-open-btn').getBoundingClientRect(); const p = __deep('inspector-panel').getBoundingClientRect(); const x = b.left + b.width / 2;
           return (b.width ? 'at ' + __box(__deep('#inspector-open-btn')).join(',') : 'not shown') + (b.width && x >= p.left && x <= p.right ? ', under the inspector' : ', clear of the inspector'); })(),
       };`,
    );
    console.log(`${theme}: the inspector: ${JSON.stringify(inspector)}`);
    const picker = `__deep('canvas-panel').shadowRoot.querySelector('#bg').shadowRoot.querySelector('color-input').shadowRoot`;
    const pickerState = `const s = ${picker}; const st = (await import('/state/store.js')).store;
       return { open: s.querySelector('.panel').matches(':popover-open'), field: s.querySelector('.info').value, list: __flat(s.querySelector('.space').selectedOptions[0]),
         row: __flat(__deep('canvas-panel').shadowRoot.querySelector('.bg-value')), store: st.get('background'), save: String(st.get('saveStatus')),
         sliders: [...s.querySelectorAll('.control')].map((c) => __flat(c.querySelector('label')) + ' ' + c.querySelector('input[type=number]').value).join(', '), wrong: s.querySelector('.info').getAttribute('aria-invalid') };`;
    await click(page, `__deep('canvas-panel').shadowRoot.querySelector('#bg')`);
    await poll(page, `return ${picker}.querySelector('.panel').matches(':popover-open') ? 1 : null;`);
    await pause(500);
    const parts = await ev<string>(
      page,
      `const s = ${picker};
       return [...s.querySelectorAll('.panel label, .panel input, .panel select, .panel button, .panel .gamut, .panel .contrast-scores span')].filter((el) => el.getBoundingClientRect().width > 0).map((el) =>
         el.tagName === 'LABEL' ? 'label "' + __flat(el) + '" (hover "' + el.title + '")'
         : el.tagName === 'SELECT' ? 'list "' + __flat(el.selectedOptions[0]) + '" (hover "' + el.title + '"; choices ' + [...el.options].map((o) => __flat(o)).join(', ') + ')'
         : el.tagName === 'BUTTON' ? 'button "' + __flat(el.querySelector('.visually-hidden') ?? el) + '"'
         : el.tagName === 'INPUT' ? el.type + ' field "' + el.value + '"' + (el.title ? ' (hover "' + el.title + '")' : '')
         : 'words "' + __flat(el) + '"' + (el.title ? ' (hover "' + el.title + '")' : '')).join(' | ');`,
    );
    console.log(`${theme}: the picker, as it opens: ${JSON.stringify(await ev(page, pickerState))}`);
    console.log(`${theme}: the picker's parts, top to bottom: ${parts}`);
    // Three clicks select the field's text; the colour goes in over it, whole, as a paste
    // does. Typed a key at a time, the field changes the Background at every character that
    // makes a colour (#f4f and #f4f1 are colours too), each change draws the top bar again
    // and asks the dev server for its icons again, and wrangler has died three times at this
    // step (2026-12-22). One change, then nothing more until the save is done and the page
    // has been quiet for two seconds.
    await pause(1500);
    const before = { ...asked };
    await click(page, `${picker}.querySelector('.info')`, 3);
    const selected = await ev<string>(page, `const f = ${picker}.querySelector('.info'); return f.value.slice(f.selectionStart, f.selectionEnd);`);
    if (selected !== '#f5f5f5') throw new Error(`${theme}: background: three clicks selected "${selected}" in the picker's field, not the colour a workspace comes with`);
    await page.keyboard.sendCharacter(BACKGROUND);
    await pause(600);
    const typedState = await ev<{ open: boolean; field: string; row: string; store: string; save: string }>(page, pickerState);
    console.log(`${theme}: the picker, with ${BACKGROUND} put in whole and no key pressed after it: ${JSON.stringify(typedState)}`);
    if (typedState.field !== BACKGROUND || typedState.row !== BACKGROUND || typedState.store !== BACKGROUND) throw new Error(`${theme}: background: putting in ${BACKGROUND} left the Background at ${JSON.stringify(typedState)}`);
    await poll(page, `return ${store('saveStatus')} === 'saved' && ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
    await pause(2000);
    console.log(`${theme}: from the click in the picker's field to two seconds after "Saved", the page asked the site for its icon file ${asked.icons - before.icons} times and sent ${asked.saves - before.saves} saves of the workspace (${asked.failed - before.failed} requests answered 500 or more, or not at all)`);
    const prefs = (await api('GET', `/workspace/${id}`)).preferences as { background?: string } | undefined;
    console.log(`${theme}: the workspace as stored: its Background is ${prefs?.background ?? 'not there'}; the breadcrumb: ${await ev<string>(page, `return ${crumbWords};`)}`);
    if (prefs?.background !== BACKGROUND) throw new Error(`${theme}: background: the stored workspace's Background is ${JSON.stringify(prefs)}`);

    // The open picker, for the record only (tmp/b8/shots/). Until 2026-12-24 its sliders
    // didn't follow the colour typed (they do now: utils/color-input-fixes.ts); the post's
    // picture is still taken with the picker shut.
    await page.mouse.move(560, 700);
    await pause(500);
    await page.screenshot({ path: join(SCRATCH, `picker-open-${theme}.png`), captureBeyondViewport: false });

    // Escape, as the post's step 3 says. Until 2026-12-24 Escape here took the typed colour
    // back and left the picker open, and the post said "Enter, then Escape". Now Escape
    // keeps the colour and shuts the picker (project-docs/export-and-picker-fixes/).
    await page.keyboard.press('Escape');
    await poll(page, `return ${picker}.querySelector('.panel').matches(':popover-open') ? null : 1;`);
    // "Saved" shows in the top bar for two seconds after a setting of the inspector is saved
    // (services/autosave.ts clears it), and then the bar is as it was. The picture is taken
    // with it gone, which is how a reader finds the bar a moment after setting the colour.
    await poll(page, `return ${store('saveStatus')} === 'idle' ? 1 : null;`);
    const shut = await ev<{ open: boolean; row: string; store: string; save: string }>(page, pickerState);
    console.log(`${theme}: after Escape: ${JSON.stringify(shut)}`);
    if (shut.open || shut.row !== BACKGROUND || shut.store !== BACKGROUND || shut.save !== 'idle') throw new Error(`${theme}: background: with the picker shut the Background is ${JSON.stringify(shut)}`);
    const keptPrefs = (await api('GET', `/workspace/${id}`)).preferences as { background?: string } | undefined;
    if (keptPrefs?.background !== BACKGROUND) throw new Error(`${theme}: background: after Escape the stored workspace's Background is ${JSON.stringify(keptPrefs)}`);

    // The picture, with the picker shut: the right of the top bar, the preview's top with
    // its corner button, and the inspector from its heading down to the Layers heading, so
    // the Canvas section is whole.
    await pause(500);
    const frame = await ev<{ crumb: number[]; inspector: number[]; pane: number[]; canvas: number[]; layersHead: number[]; focus: string; rows: string[]; bar: string[] }>(
      page,
      `const c = __deep('canvas-panel'); const active = c.shadowRoot.activeElement;
       const walk = (root, out = []) => { for (const el of root.querySelectorAll('*')) { if (el.shadowRoot) walk(el.shadowRoot, out); if ((el.tagName === 'BUTTON' || el.tagName === 'A') && el.getBoundingClientRect().width > 0) out.push(el); } return out; };
       return {
         crumb: __box(__deep('app-breadcrumb')), inspector: __box(__deep('inspector-panel')), pane: __box(__deep('svg-preview-pane')), canvas: __box(c),
         layersHead: __box(__deep('layers-panel').shadowRoot.querySelector('.panel-header, button, h3, summary')),
         focus: active ? active.tagName.toLowerCase() + '#' + active.id : 'nothing',
         rows: [...c.shadowRoot.querySelectorAll('.row')].map((r) => __flat(r.querySelector('.row-label')) + ' at ' + __box(r).join(',')),
         bar: walk(__deep('app-breadcrumb').shadowRoot).map((b) => (__flat(b) || b.title || '?') + ' at ' + __box(b).join(',')),
       };`,
    );
    console.log(`${theme}: for the background shot: the top bar at ${frame.crumb.join(',')}, the preview at ${frame.pane.join(',')}, the inspector at ${frame.inspector.join(',')}, its Canvas section at ${frame.canvas.join(',')} (${frame.rows.join('; ')}), its Layers heading at ${frame.layersHead.join(',')}; the focus in the Canvas section is on ${frame.focus}; the top bar's buttons: ${frame.bar.join(' | ')}`);
    // To the foot of the Layers heading and no further: the first layer's row starts a few pixels under it.
    const clip = { x: frame.pane[0], y: frame.crumb[1], width: WIDTH - frame.pane[0], height: frame.layersHead[3] + 1 - frame.crumb[1] };
    if (frame.canvas[3] > frame.layersHead[1] + 1 || clip.y + clip.height > HEIGHT) throw new Error(`${theme}: background: the Canvas section isn't whole over the Layers heading: ${frame.canvas.join(',')} and ${frame.layersHead.join(',')}`);
    writeFileSync(fileOf('background', theme), await page.screenshot({ clip, captureBeyondViewport: false }));
    console.log(`${theme}: background shot (${clip.width} x ${clip.height} from ${clip.x},${clip.y})`);
    await click(page, `__deep('inspector-panel').shadowRoot.querySelector('.close-btn')`);
    await poll(page, `return !${store('inspectorOpen')} ? 1 : null;`);
    await fitPreview(page, theme);
    const again = await previewDrawn(page, theme, 'after the Background', MAIN, MAIN_LAYERS, MAIN_WORDS);
    if (again.drawing.join(',') !== poster.drawing.join(',')) throw new Error(`${theme}: after the Background the drawing is at ${again.drawing.join(',')} in the window, not at ${poster.drawing.join(',')}`);
    const previewAfter = await partShot(page, again.drawing, `preview-after-${theme}`);
    console.log(`${theme}: the drawing in the preview, Background ${BACKGROUND} against #f5f5f5: ${difference(previewBefore, previewAfter)}`);
    await clean(page, theme, 'after the Background');
  }

  // 3. The export: More actions, Export, then the dialog's PDF controls set for an A3 sheet.
  const menu = await ev<string>(page, `const b = __crumb().querySelector('.menu-btn'); return 'title "' + b.title + '", at ' + __box(b).join(',');`);
  console.log(`${theme}: the menu button: ${menu}`);
  await click(page, `__crumb().querySelector('.menu-btn')`);
  await poll(page, `return __crumb().querySelector('.menu-dropdown.open [data-action="export"]') ? 1 : null;`);
  console.log(`${theme}: the menu's rows: ${await ev<string>(page, `return [...__crumb().querySelectorAll('.menu-dropdown.open [data-action]')].map((b) => '"' + __flat(b) + '"' + (b.disabled ? ' (disabled)' : '') + (b.title ? ' [hover: ' + b.title + ']' : '')).join(' | ');`)}`);
  await click(page, `__crumb().querySelector('.menu-dropdown [data-action="export"]')`);
  await poll(page, `return __deep('export-modal').classList.contains('open') && __modal().querySelector('.preview-area svg') ? 1 : null;`);
  await pause(600);
  console.log(`${theme}: the Export dialog as it opens:\n    ${(await dialogLines(page)).join('\n    ')}`);
  await click(page, `__modal().querySelector('.format-toggle [data-format="pdf"]')`);
  await poll(page, `return !__modal().querySelector('.pdf-settings').hidden ? 1 : null;`);
  await pause(300);
  console.log(`${theme}: with PDF chosen, before any other change:\n    ${(await dialogLines(page)).join('\n    ')}`);
  const summaryBefore = await summaryLine(page);
  const defaults = await ev<Record<string, unknown>>(
    page,
    `const m = __modal(); return {
       pageSize: __flat(m.querySelector('#pdf-page-size').selectedOptions[0]),
       units: __flat(m.querySelector('#pdf-unit').selectedOptions[0]),
       width: m.querySelector('#pdf-art-w').value, height: m.querySelector('#pdf-art-h').value,
       margins: m.querySelector('#pdf-margin').value,
       bleed: m.querySelector('#pdf-print-prep').checked, cover: m.querySelector('#pdf-cover-sheet').checked,
       artwork: __flat(m.querySelector('.artwork-toggle button.active')), detail: __flat(m.querySelector('#pdf-detail').selectedOptions[0]),
     };`,
  );
  console.log(`${theme}: the PDF defaults: ${JSON.stringify(defaults)}`);
  if (defaults.pageSize !== 'Match artwork — exact print size') throw new Error(`${theme}: export: Page size starts at "${String(defaults.pageSize)}"`);

  await choose(page, 'pdf-unit', 'cm');
  await pause(300);
  console.log(`${theme}: after Units → centimeters: w ${await field(page, 'pdf-art-w')}, h ${await field(page, 'pdf-art-h')}, margins ${await field(page, 'pdf-margin')}; the summary line: "${await summaryLine(page)}"`);
  await typeOver(page, 'pdf-art-w', A3.width);
  console.log(`${theme}: after the width typed as ${A3.width}: w ${await field(page, 'pdf-art-w')}, h ${await field(page, 'pdf-art-h')}; the summary line: "${await summaryLine(page)}"`);
  await typeOver(page, 'pdf-margin', '0');
  console.log(`${theme}: after Margins typed as 0: margins ${await field(page, 'pdf-margin')}; the summary line: "${await summaryLine(page)}"`);
  if ((await field(page, 'pdf-art-w')) !== A3.width || (await field(page, 'pdf-art-h')) !== A3.height || (await field(page, 'pdf-margin')) !== '0') {
    throw new Error(`${theme}: export: the fields read w ${await field(page, 'pdf-art-w')}, h ${await field(page, 'pdf-art-h')}, margins ${await field(page, 'pdf-margin')}`);
  }
  const summaryAfter = await summaryLine(page);
  if (summaryAfter !== SUMMARY_AFTER) throw new Error(`${theme}: export: the summary line reads "${summaryAfter}", not "${SUMMARY_AFTER}"`);
  console.log(`${theme}: the summary line, before: "${summaryBefore}"; after: "${summaryAfter}"`);

  // A click on the summary line takes the caret out of Margins: while that field has it, it
  // shows its stepper arrows, which are a white box over the 0 in the dark theme. Then the
  // form from its top, the pointer over the dialog's preview and off its controls.
  await click(page, `__modal().querySelector('#pdf-summary')`);
  const focused = await ev<string>(page, `const a = __modal().activeElement; return a ? a.tagName.toLowerCase() + '#' + a.id : 'nothing';`);
  console.log(`${theme}: after a click on the summary line, the dialog's focus is on ${focused}`);
  if ((await summaryLine(page)) !== SUMMARY_AFTER || (await field(page, 'pdf-margin')) !== '0') throw new Error(`${theme}: export: the click on the summary line changed a setting`);
  await ev(page, `__modal().querySelector('.form-scroll').scrollTop = 0; return 1;`);
  await page.mouse.move(WIDTH - 6, Math.round(HEIGHT / 2));
  await pause(700);
  const lines = await dialogLines(page);
  console.log(`${theme}: the Export dialog as shot:\n    ${lines.join('\n    ')}`);
  for (const must of ['summary line: ', 'label: "Page size"', 'label: "Units"', 'label: "Artwork size"', 'label: "Margins"', 'label: "Format"']) {
    const line = lines.find((l) => l.startsWith(must));
    if (!line || line.endsWith('(scrolled out)')) throw new Error(`${theme}: export: ${must} isn't in sight in the dialog: ${line ?? 'no such line'}`);
  }
  const frames = await ev<Record<string, unknown>>(
    page,
    `const m = __modal(); const host = __deep('export-modal');
     const art = m.querySelector('.preview-area svg');
     return {
       dialog: __box(host), form: __box(m.querySelector('.form-panel')), formScroll: __box(m.querySelector('.form-scroll')),
       scrolls: m.querySelector('.form-scroll').scrollHeight + ' of ' + m.querySelector('.form-scroll').clientHeight,
       preview: __box(m.querySelector('.preview-panel')), artwork: art ? __box(art) : null,
       artworkTexts: art ? [...art.querySelectorAll('text')].map((t) => __flat(t)) : [],
       floating: [...m.querySelectorAll('.floating-controls *')].filter((el) => el.children.length === 0 && el.getBoundingClientRect().width > 0).map((el) => el.tagName.toLowerCase() + ':' + (__flat(el) || el.title || el.value || '')).join(' | '),
     };`,
  );
  console.log(`${theme}: the dialog's parts: ${JSON.stringify(frames)}`);
  if (!(await ev<boolean>(page, `return __modal().querySelector('#pdf-print-prep').checked;`))) throw new Error(`${theme}: export: Bleed + crop marks isn't ticked`);
  // The note under the box names the colour the bleed will be: the Background as it is now.
  const fillSaid = await ev<string>(page, `const n = __modal().querySelector('#pdf-page-fill-note'); return n.hidden ? '(hidden)' : __flat(n);`);
  console.log(`${theme}: the note under "Bleed + crop marks": "${fillSaid}"`);
  if (fillSaid !== fillNote(asItComes ? '#f5f5f5' : BACKGROUND)) throw new Error(`${theme}: export: the note under "Bleed + crop marks" reads "${fillSaid}"`);
  const dialogPreview = await partShot(page, `__modal().querySelector('.preview-panel')`, `dialog-preview-${asItComes ? 'as-it-comes' : theme}`);
  const backdrop = await ev<string>(
    page,
    `const art = __modal().querySelector('.preview-area svg'); const first = art.querySelector('rect');
     return 'its first rectangle is filled ' + (first ? first.getAttribute('fill') + ' (' + ['x', 'y', 'width', 'height'].map((a) => first.getAttribute(a)).join(' ') + ')' : 'not there');`,
  );
  console.log(`${theme}: the dialog's preview: ${backdrop}`);

  if (asItComes) {
    // The file with the Background as a workspace comes: what its bleed is filled with.
    dialogBefore = dialogPreview;
    const plain = await download(page, theme, join(DOWNLOADS, 'background-as-it-comes'));
    const colours = coloursOf(plain.path);
    console.log(`with the Background as a workspace comes (#f5f5f5, which a PDF writes as ${asWritten('#f5f5f5')}): ${plain.path.slice(ROOT.length + 1)}, ${plain.bytes} bytes; ${colours.page}`);
    console.log(`  the sheet out to the bleed's edge (${colours.bleedBox}) is filled ${colours.bleed}; the poster's paper is filled ${colours.paper}: ${JSON.stringify(asRgb(colours.bleed)) === JSON.stringify(asRgb(colours.paper)) ? 'the same colour' : 'two colours, so the bleed is a strip of another colour round the paper'}`);
    results.pdfWithBackgroundAsItComes = { file: plain.path.slice(ROOT.length + 1), background: '#f5f5f5', bleedAndCropMarks: true, bytes: plain.bytes, page: pageOf(plain.path), bleedFill: colours.bleed, paperFill: colours.paper };
    await click(page, `__modal().querySelector('.cancel-btn')`);
    await page.close();
    const gone = await api('DELETE', `/workspace/${id}`);
    if (gone.status === 200) made.splice(made.indexOf(id), 1);
    console.log('=== end of the export with the Background as a workspace comes ===');
    return;
  }
  if (dialogBefore && theme === 'light') console.log(`${theme}: the dialog's preview, Background ${BACKGROUND} against #f5f5f5: ${difference(dialogBefore, dialogPreview)}`);
  await shoot(page, 'export', theme, true);

  // The file, as the dialog is in the shot: its bleed is the paper's colour now.
  const kept = await download(page, theme, join(DOWNLOADS, theme, 'as-shot'));
  if (kept.named !== PDF_NAME) throw new Error(`${theme}: export: the browser named the file ${kept.named}, not ${PDF_NAME}`);
  const colours = coloursOf(kept.path);
  console.log(`${theme}: with the Background ${BACKGROUND} (which a PDF writes as ${asWritten(BACKGROUND)}): ${kept.bytes} bytes; ${colours.page}`);
  console.log(`${theme}:   the sheet out to the bleed's edge (${colours.bleedBox}) is filled ${colours.bleed}; the poster's paper is filled ${colours.paper}`);
  if (JSON.stringify(asRgb(colours.bleed)) !== JSON.stringify(asRgb(colours.paper))) throw new Error(`${theme}: export: the bleed (${colours.bleed}) isn't the paper's colour (${colours.paper}) with the Background set to ${BACKGROUND}`);
  writeFileSync(join(HERE, PDF_NAME), readFileSync(kept.path));
  const keptPage = pageOf(kept.path);
  console.log(`${theme}: kept as project-docs/modules-articles/b8/${PDF_NAME}: ${kept.bytes} bytes; its page ${keptPage.points.join(' x ')} pt, ${keptPage.millimetres.join(' x ')} mm`);
  const keptFacts = { file: `project-docs/modules-articles/b8/${PDF_NAME}`, namedByTheBrowser: kept.named, background: BACKGROUND, bleedAndCropMarks: true, bytes: kept.bytes, page: keptPage, bleedFill: colours.bleed, paperFill: colours.paper };
  if (results.pdf && JSON.stringify(results.pdf) !== JSON.stringify(keptFacts)) throw new Error(`${theme}: export: this theme's PDF isn't the other's: ${JSON.stringify(keptFacts)} and ${JSON.stringify(results.pdf)}`);
  results.pdf = keptFacts;

  // Once more with Bleed + crop marks unticked, for the page the post gives for that: kept in tmp/.
  await click(page, `__modal().querySelector('#pdf-print-prep')`);
  await pause(300);
  if (await ev<boolean>(page, `return __modal().querySelector('#pdf-print-prep').checked;`)) throw new Error(`${theme}: export: a click left Bleed + crop marks ticked`);
  console.log(`${theme}: Bleed + crop marks unticked; the summary line: "${await summaryLine(page)}"`);
  const trimmed = await download(page, theme, join(DOWNLOADS, theme, 'no-bleed'));
  const trimmedPage = pageOf(trimmed.path);
  const trimmedColours = coloursOf(trimmed.path);
  console.log(`${theme}: without bleed and crop marks: ${trimmed.path.slice(ROOT.length + 1)}, ${trimmed.bytes} bytes; its page ${trimmedPage.points.join(' x ')} pt, ${trimmedPage.millimetres.join(' x ')} mm; its first rectangle (${trimmedColours.bleedBox}) is filled ${trimmedColours.bleed}, the poster's paper ${trimmedColours.paper}`);
  results.pdfWithoutBleed = { file: trimmed.path.slice(ROOT.length + 1), background: BACKGROUND, bleedAndCropMarks: false, bytes: trimmed.bytes, page: trimmedPage, firstRectangleFill: trimmedColours.bleed, paperFill: trimmedColours.paper };
  if (await ev<boolean>(page, `return __deep('export-modal').classList.contains('open');`)) {
    console.log(`${theme}: the dialog stays open after a download: closed with "${await ev<string>(page, `return __flat(__modal().querySelector('.cancel-btn'));`)}"`);
    await click(page, `__modal().querySelector('.cancel-btn')`);
  }
  await poll(page, `return __deep('export-modal').classList.contains('open') ? null : 1;`);
  const untouched = await api('GET', `/workspace/${id}`);
  sameAsSample((untouched.files ?? {}) as Stored, 'after the export');

  // 4. The proof: proof.pathogen in the editor, proof chosen from the chip's list (which
  //    closes on a choice), then the one change typed, as the post's reader makes it with
  //    proof's drawing already in the preview.
  await click(page, row(PROOF));
  await poll(page, `return __pane().activePath === ${JSON.stringify(PROOF)} && __cm().state.doc.toString() === ${JSON.stringify(FILES[PROOF])} ? 1 : null;`);
  await openList(page);
  const listed = await ev<string>(page, `return [...__chip().querySelectorAll('.prow')].map((r) => r.dataset.path + (r.querySelector('.badge') ? ' [main]' : '') + (r.querySelector('.chk') ? ' (shown)' : '')).join(', ');`);
  console.log(`${theme}: the program list, before the choice: ${listed}`);
  await click(page, `__chip().querySelector('.prow[data-path="${PROOF}"] .show')`);
  const closed = await poll<string>(page, `const list = __chip().querySelector('.list'); return !list || list.hidden ? 'closed' : null;`, 5000).catch(() => 'stayed open');
  console.log(`${theme}: after choosing ${PROOF} the list ${closed}`);
  if (closed !== 'closed') throw new Error(`${theme}: proof: the program list stayed open after a choice`);
  await poll(page, `const rendered = ${store('renderedFiles')}; return rendered && rendered.program === ${JSON.stringify(PROOF)} ? 1 : null;`, 60_000);
  await fitPreview(page, theme);
  // The sample as it is: the whole walk, and no step longer than 500 m.
  const whole = await previewDrawn(page, theme, 'proof, before the change', PROOF, WHOLE_LAYERS, WHOLE_WORDS);
  console.log(`${theme}: the preview before the change: ${drawnLine(whole)}`);
  await clean(page, theme, 'proof, before the change');

  // A click just after `enchantments` in the import of the walk; that much taken out with
  // Backspace; `forest-service` typed.
  const at = FILES[PROOF].indexOf(BEFORE) + BEFORE.indexOf(TAKEN_OUT) + TAKEN_OUT.length;
  const spot = await ev<{ x: number; y: number; inside: boolean }>(
    page,
    `const view = __cm(); view.scrollDOM.scrollTop = 0; const c = view.coordsAtPos(${at}); const s = view.scrollDOM.getBoundingClientRect();
     return { x: c.left, y: (c.top + c.bottom) / 2, inside: c.top >= s.top && c.bottom <= s.bottom };`,
  );
  if (!spot.inside) throw new Error(`${theme}: proof: the line to change isn't in sight at the editor's top`);
  await page.mouse.click(spot.x, spot.y);
  const caret = await ev<{ head: number; empty: boolean; focused: boolean }>(page, `const view = __cm(); const sel = view.state.selection.main; return { head: sel.head, empty: sel.empty, focused: view.hasFocus };`);
  if (caret.head !== at || !caret.empty || !caret.focused) throw new Error(`${theme}: proof: the click put the caret at ${caret.head} (${caret.empty ? 'no selection' : 'a selection'}, ${caret.focused ? 'focused' : 'not focused'}), not at ${at}`);
  for (let i = 0; i < TAKEN_OUT.length; i += 1) await page.keyboard.press('Backspace');
  await page.keyboard.type(TYPED, { delay: 20 });
  await pause(400);
  const popup = await ev<string>(page, `const tip = __cm().dom.querySelector('.cm-tooltip-autocomplete'); return tip ? [...tip.querySelectorAll('li')].map((li) => __flat(li)).join(' | ') || 'open' : '';`);
  if (popup) {
    console.log(`${theme}: a completion list was open after the typing (${popup}): shut with Escape`);
    await page.keyboard.press('Escape');
    await pause(200);
  } else {
    console.log(`${theme}: no completion list was open after the typing`);
  }
  const typed = await ev<string>(page, `return __cm().state.doc.toString();`);
  if (typed !== CHANGED) throw new Error(`${theme}: proof: after the typing ${PROOF} isn't the sample with the one line changed`);
  console.log(`${theme}: typed the change: a click after "${TAKEN_OUT}", ${TAKEN_OUT.length} Backspaces, "${TYPED}"; the line reads: ${AFTER}`);
  // Drawn from the changed file, and saved.
  await poll(
    page,
    `const doc = __deep('svg-preview-pane')._iframeDoc; const svg = doc && doc.getElementById('preview');
     return svg && [...svg.querySelectorAll('text')].some((t) => __flat(t) === ${JSON.stringify(SHORT_WORDS[0])}) ? 1 : null;`,
    60_000,
  ).catch(async () => {
    throw new Error(`${theme}: proof: the preview never read "${SHORT_WORDS[0]}": it reads ${JSON.stringify(await ev<string[]>(page, `const doc = __deep('svg-preview-pane')._iframeDoc; return [...doc.querySelectorAll('#preview text')].map((t) => __flat(t));`))}; signs ${JSON.stringify(await signsOf(page))}`);
  });
  await poll(page, `return ${store('saveStatus')} === 'saved' && ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await ev(page, `__cm().scrollDOM.scrollTop = 0; return 1;`);
  await fitPreview(page, theme);
  // Every program's row drawn again (the chip's and the tree's dots wait on main's), then at rest.
  await pause(2500);
  await rest(page);

  const proofTabs = await ev<string>(page, `return ${tabs};`);
  console.log(`${theme}: the tabs: ${proofTabs}`);
  if (proofTabs !== 'main, proof (open)') throw new Error(`${theme}: proof: the tabs are ${proofTabs}`);
  rows = await treeComplete(page, theme, 'proof');
  console.log(`${theme}: the tree, top to bottom: ${treeLine(rows)}`);
  console.log(`${theme}: the breadcrumb: ${await ev<string>(page, `return ${crumbWords};`)}`);
  const short = await previewDrawn(page, theme, 'proof', PROOF, SHORT_LAYERS, SHORT_WORDS);
  results[`${theme}TopBarProof`] = /\((\d+(?:\.\d+)? [KM]B)\)/.exec(await ev<string>(page, `return ${crumbWords};`))?.[1] ?? '';
  results.proofWords = short.texts;
  results.posterText = poster.texts;
  console.log(`${theme}: the preview: ${drawnLine(short)}`);
  if (short.pieces.gaps !== GAP_PIECES) throw new Error(`${theme}: proof: the gaps layer holds ${short.pieces.gaps} pieces, not ${GAP_PIECES} (one line and a ring at each end)`);
  const gaps = short.layers.find((l) => l.name === 'gaps');
  console.log(`${theme}: the gaps layer: ${JSON.stringify(gaps)}; ${short.pieces.dots} dots`);
  if (gaps?.stroke !== 'rgb(232, 89, 12)') throw new Error(`${theme}: proof: the gaps layer's line isn't the orange #e8590c: ${JSON.stringify(gaps)}`);
  const shown = await ev<string[]>(page, `return __visible();`);
  console.log(`${theme}: the editor shows ${shown.length} lines of ${PROOF} (of ${CHANGED.split('\n').length - 1}), "${shown[0]}" to "${shown[shown.length - 1]}"; their numbers ${await ev<string>(page, `return __numbers();`)}; the changed line is line ${CHANGED.split('\n').indexOf(AFTER) + 1}`);
  if (!shown.includes(AFTER) || shown.includes(BEFORE)) throw new Error(`${theme}: proof: the editor doesn't show the changed line`);
  await chipReads(page, theme, 'proof', 'proof');
  // main.pathogen reads the walk itself, so nothing is marked as failing.
  signs = await clean(page, theme, 'proof');
  console.log(`${theme}: proof: nothing marked as failing; the save status is "${signs.saveStatus}"`);
  // The breadcrumb's bar says "Saved" from the save on: in both themes' shots.
  if (signs.saveStatus !== 'saved') throw new Error(`${theme}: proof: the save status is ${signs.saveStatus}, not saved`);
  await shoot(page, 'proof', theme);

  // The one change was saved, and nothing else changed.
  const after = await api('GET', `/workspace/${id}`);
  sameAsSample((after.files ?? {}) as Stored, 'after the shots', { [PROOF]: CHANGED });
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
  await tour(browser, 'light', made, true);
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
  console.log(`failed: ${n} page(s) shot to tmp/b8/shots/shoot-failed-*.png`);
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
const model = join(IMAGES, 'a-crease-pattern-that-checks-itself-files.png');
if (existsSync(model)) console.log(`(b7's files shot is ${sizeOf(model)})`);

// What was measured, for a script that checks the post against it. Written when both themes
// ran: a run of one theme leaves the file as it was.
if (!only) {
  const pictures = Object.fromEntries(
    SHOTS.flatMap((name) => ['light', 'dark'].map((theme) => [fileOf(name, theme).slice(ROOT.length + 1), sizeOf(fileOf(name, theme)).split('x').map(Number)])),
  );
  writeFileSync(
    RESULTS,
    `${formatJsonValue({
      taken: new Date().toISOString(),
      by: 'project-docs/modules-articles/b8/shoot-route.ts',
      sample: SAMPLE_FOLDER,
      workspace: NAME,
      pageUnits: 'page.points is the MediaBox in points; page.millimetres is that times 25.4 / 72, to two decimals',
      fillUnits: 'a fill is as the PDF writes it: "0.96 g" a grey, "0.96 0.95 0.92 rg" red green blue, each 0 to 1 to two decimals',
      pdf: results.pdf,
      pdfWithoutBleed: results.pdfWithoutBleed,
      pdfWithBackgroundAsItComes: results.pdfWithBackgroundAsItComes,
      topBar: { light: { main: results.lightTopBarMain, proof: results.lightTopBarProof }, dark: { main: results.darkTopBarMain, proof: results.darkTopBarProof } },
      posterText: results.posterText,
      proofWords: results.proofWords,
      profileLabels: results.labels,
      pictures,
    })}\n`,
  );
  console.log(`written: ${RESULTS.slice(ROOT.length + 1)}`);
}
console.log('done');
