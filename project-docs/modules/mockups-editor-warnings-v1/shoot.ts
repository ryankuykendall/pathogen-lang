// The editor's warnings in the playground, mockups v1 (note 130; the backlog's
// "The editor's warnings in the playground"; your answer 4 on note 129: build
// them before the push). The script opens two workspaces on the dev playground
// and puts the proposal into the real page. Each state is shot light and dark.
//
//   npm run dev:stack   (the dev server and the dev API, built with build:website:dev)
//   npx tsx project-docs/modules/mockups-editor-warnings-v1/shoot.ts
//
// What's real: both workspaces (the program, the SVG file and the JSON file,
// stored by the dev API), the compile and its drawing, the tree, tabs, editor
// and Console components, the editor's warning mark (the one a compile's
// warning has today) and the Console's `warn` row (the one a compile's warning
// has today). Each warning's words are the language services' own, the ones VS
// Code shows. What's made up: that the mark and the row are there at all (the
// page draws neither today: verify/svg-import/probe-playground-warning-underlines.ts),
// and the hover box with the warning's words.

import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'mockups-editor-warnings-v1');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// ── A selector that matches nothing ──
const PLATE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" fill="none" stroke="#1f2a44" stroke-width="1" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
    <circle class="hole" cx="176" cy="14" r="4"/>
    <circle class="hole" cx="14" cy="86" r="4"/>
    <circle class="hole" cx="176" cy="86" r="4"/>
  </g>
</svg>
`;
// It compiles: the missing element is checked for, so the plate's outline just isn't drawn.
const PLATE_MAIN = `// A mounting plate, drawn in another tool.
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

let outline = plate.querySelector("#outlne");
if (outline != null) {
  outline.toPathBlock().drawTo(0, 0);
}

for (hole in plate.querySelectorAll(".hole")) {
  hole.toPathBlock().drawTo(0, 0);
}
`;
const PLATE_WARNING = 'art/plate.svg has no element with the id outlne. Did you mean outline?';

// ── A key no item has ──
const GEARS_JSON = `[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 120, "y": 50, "radius": 24, "teeth": 8 },
  { "name": "output", "x": 165, "y": 50, "radius": 20, "teeth": 6 }
]
`;
// It compiles: \`has\` is false for the misspelled key, so no gear is drawn.
const GEARS_MAIN = `// A gear train, from a data file.
import gears from "./data/gears.json";

define ViewBox(0, 0, 200, 100);

for (gear in gears) {
  log(gear.name, gear.radus);
  circle(gear.x, gear.y, gear.radius);
}
`;
const GEARS_WARNING = 'data/gears.json has no key radus. Did you mean radius?';

const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const MOCK = `
window.__mock = {
  pane() { return __find('code-editor-pane'); },
  // The mark a compile's warning has today, at each place.
  mark(marks) {
    const pane = this.pane();
    pane._errorHighlight.setErrors(pane._editor, marks.map((m) => ({ ...m, severity: 'warning' })));
  },
  // The row a compile's warning has today, before the program's own rows: it's known before the program runs.
  row(line, text) {
    const consolePane = __find('console-pane');
    const kept = (consolePane.logs || []).filter((entry) => entry.severity !== 'warn');
    consolePane.logs = [{ line, parts: [{ type: 'string', value: '[warn] ' + text }], severity: 'warn' }, ...kept];
  },
  // The hover box, in the editor, so the editor's theme styles it.
  hover(pos, html) {
    const view = this.pane()._editor;
    for (const old of view.dom.querySelectorAll('.mock-tip')) old.remove();
    if (html === null) return;
    const at = view.coordsAtPos(pos);
    const tip = document.createElement('div');
    tip.className = 'cm-tooltip cm-tooltip-hover cm-tooltip-above mock-tip';
    tip.style.position = 'fixed';
    tip.innerHTML = '<div class="cm-hover-tooltip">' + html + '</div>';
    view.dom.appendChild(tip);
    // Above the mark, and inside the editor, as CodeMirror keeps a box in its space.
    const box = tip.getBoundingClientRect();
    const edge = view.dom.getBoundingClientRect().right - 8;
    tip.style.left = Math.min(at.left, edge - box.width) + 'px';
    tip.style.top = (at.top - box.height - 4) + 'px';
  },
};
`;

const wait = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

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

const errors: string[] = [];
const shots: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });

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
    if (await page.evaluate(expr).catch(() => false)) return true;
    await wait(200);
  }
  return false;
}

const toggle = (id: string): string => `window.__find('app-breadcrumb').shadowRoot.querySelector('#${id}')`;

/** The workspace, loaded and drawn, with the tree and the Console shown. */
async function openWorkspace(page: Page, id: string): Promise<void> {
  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  if (!(await poll(page, `!!(window.__find && window.__find('code-editor-pane')?._editor)`))) {
    throw new Error('the editor never loaded');
  }
  await poll(page, `!!${toggle('files-toggle')}`);
  for (const button of ['files-toggle', 'console-toggle']) {
    const open = await page.evaluate(`${toggle(button)}.getAttribute('aria-pressed') === 'true'`);
    if (!open) await page.evaluate(`${toggle(button)}.click()`);
    await wait(300);
  }
  if (!(await poll(page, `!!window.__find('file-tree')?.shadowRoot?.querySelector('[data-path="main.pathogen"]')`))) {
    throw new Error('the tree never showed main.pathogen');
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

async function shot(page: Page, name: string, theme: string): Promise<void> {
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

/** 1-based line and column of `text` in `source`. */
function placeOf(source: string, text: string): { line: number; column: number; offset: number } {
  const offset = source.indexOf(text);
  if (offset < 0) throw new Error(`${text} isn't in the program`);
  const before = source.slice(0, offset);
  const line = before.split('\n').length;
  return { line, column: offset - before.lastIndexOf('\n'), offset };
}

const made: string[] = [];
try {
  const plate = await api('POST', '/workspace', {
    name: 'Mounting plate',
    files: { 'main.pathogen': { text: PLATE_MAIN }, 'art/plate.svg': { text: PLATE_SVG } },
    entryPoints: ['main.pathogen'],
  });
  made.push(plate.id as string);
  const gears = await api('POST', '/workspace', {
    name: 'Gear train',
    files: { 'main.pathogen': { text: GEARS_MAIN }, 'data/gears.json': { text: GEARS_JSON } },
    entryPoints: ['main.pathogen'],
  });
  made.push(gears.id as string);

  for (const theme of ['light', 'dark']) {
    // 1. A selector that matches nothing: the underline, and the Console's row.
    let page = await newPage(theme);
    await openWorkspace(page, plate.id as string);
    const hash = placeOf(PLATE_MAIN, '#outlne');
    await page.evaluate(
      (line: number, column: number, text: string) => {
        // `#` and the name: the mark's own reach stops at a character that isn't a letter.
        (window as any).__mock.mark([
          { line, column },
          { line, column: column + 1 },
        ]);
        (window as any).__mock.row(line, text);
      },
      hash.line,
      hash.column,
      PLATE_WARNING,
    );
    await wait(400);
    await shot(page, '1a-selector-underline-and-row', theme);

    // 1b. The pointer on the underline: the warning's words, in the editor's hover box.
    await page.evaluate(
      (pos: number, text: string) => (window as any).__mock.hover(pos, text),
      hash.offset,
      PLATE_WARNING,
    );
    await wait(200);
    await shot(page, '1b-selector-hover', theme);
    await closePage(page);

    // 2. A key no item of a data file has: the same three.
    page = await newPage(theme);
    await openWorkspace(page, gears.id as string);
    const key = placeOf(GEARS_MAIN, 'radus');
    await page.evaluate(
      (line: number, column: number, text: string, pos: number) => {
        (window as any).__mock.mark([{ line, column }]);
        (window as any).__mock.row(line, text);
        (window as any).__mock.hover(pos, text);
      },
      key.line,
      key.column,
      GEARS_WARNING,
      key.offset,
    );
    await wait(400);
    await shot(page, '2a-data-key', theme);
    await closePage(page);
  }
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
