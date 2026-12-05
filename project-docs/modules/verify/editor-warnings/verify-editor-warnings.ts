// The editor's warnings in the playground, checked in the real page (note 131;
// mockups-editor-warnings-v1; docs/data-import.md and docs/svg-import.md, "In
// the editor"). The dev playground against the dev API, in headless Chrome,
// light and dark. Nothing is put into the page: the workspaces are stored by
// the API, the page compiles them, and the checks read what it draws.
//
//   npm run dev:stack   (built with npm run build:website:dev)
//   npx tsx project-docs/modules/verify/editor-warnings/verify-editor-warnings.ts
//
// What it checks:
//   A. A selector that matches nothing: the underline over `#outlne`, its
//      words in the hover box, a warn row first in the Console, the drawing
//      unharmed, no error panel. Fixing the name clears all three. Using the
//      null is the compile's error, as before, with no warning beside it.
//   B. A key no item of a data file has: the same three, the warn row before
//      the program's own rows.
//   C. In a module: the row names the module and its line; the mark is in the
//      module when it's the file open, and not in the program.
//   D. A compile's own warning says its words on hover too, above the name's
//      own hover.
// Screens 1a, 1b and 2a are shot as the mockup's were, for the gallery.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(here, 'screens');
mkdirSync(SHOTS, { recursive: true });
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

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
const PLATE_FIXED = PLATE_MAIN.replace('#outlne', '#outline');
const PLATE_USED = `import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

plate.querySelector("#outlne").toPathBlock().drawTo(0, 0);
`;
const PLATE_WARNING = 'art/plate.svg has no element with the id outlne. Did you mean outline?';

const GEARS_JSON = `[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 120, "y": 50, "radius": 24, "teeth": 8 },
  { "name": "output", "x": 165, "y": 50, "radius": 20, "teeth": 6 }
]
`;
const GEARS_MAIN = `// A gear train, from a data file.
import gears from "./data/gears.json";

define ViewBox(0, 0, 200, 100);

for (gear in gears) {
  log(gear.name, gear.radus);
  circle(gear.x, gear.y, gear.radius);
}
`;
const GEARS_WARNING = 'data/gears.json has no key radus. Did you mean radius?';

const TRAIN_MODULE = `module;
import gears from "../data/gears.json";

export fn train() {
  for (gear in gears) {
    log(gear.radus);
    circle(gear.x, gear.y, gear.radius);
  }
}
`;
const TRAIN_MAIN = `import { train } from "./parts/train.pathogen";

define ViewBox(0, 0, 200, 100);

train();
`;

const NAN_MAIN = 'let bad = sqrt(-1);\nM bad 0 L 10 10\n';

const INIT = `
  window.__name = (f) => f;
  window.__find = (sel) => {
    const walk = (root) => {
      const hit = root.querySelector(sel);
      if (hit) return hit;
      for (const el of root.querySelectorAll('*')) {
        const inner = el.shadowRoot ? walk(el.shadowRoot) : null;
        if (inner) return inner;
      }
      return null;
    };
    return walk(document);
  };
  window.__paths = () => {
    let n = 0;
    const walk = (root) => {
      n += root.querySelectorAll('path').length;
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.tagName === 'IFRAME') { try { if (el.contentDocument) walk(el.contentDocument); } catch (e) {} }
      }
    };
    walk(document);
    return n;
  };
  window.__longTasks = [];
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push(Math.round(entry.duration));
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}
  // What the page copies (Copy Debug Info), kept here: a headless page has no clipboard to read back.
  window.__copied = null;
  try {
    const keep = async (text) => { window.__copied = String(text); };
    if (navigator.clipboard) navigator.clipboard.writeText = keep;
    else Object.defineProperty(navigator, 'clipboard', { value: { writeText: keep }, configurable: true });
  } catch (e) {}
`;
const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const toggle = (id: string): string => `window.__find('app-breadcrumb').shadowRoot.querySelector('#${id}')`;

const pause = async (ms: number): Promise<void> => {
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

const results: { theme: string; check: string; ok: boolean; detail?: unknown }[] = [];
let theme = 'light';
function check(name: string, ok: boolean, detail?: unknown): void {
  results.push({ theme, check: name, ok, ...(ok ? {} : { detail }) });
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${theme}] ${name}${ok ? '' : `\n     ${JSON.stringify(detail)}`}`);
}

async function waitFor<T>(what: string, read: () => Promise<T>, tries = 100): Promise<T | null> {
  for (let i = 0; i < tries; i++) {
    const value = await read().catch(() => null);
    if (value) return value;
    await pause(150);
  }
  console.log(`     (timed out waiting for ${what})`);
  return null;
}

interface Seen {
  /** The text each warning mark covers, by line. */
  warnings: { line: number; text: string }[];
  errors: { line: number; text: string }[];
  rows: { warn: boolean; text: string }[];
  panel: string;
  paths: number;
}

async function see(page: Page): Promise<Seen> {
  return (await page.evaluate(`(() => {
    const pane = ${PANE};
    const view = pane._editor;
    const marks = (cls) => {
      const byLine = new Map();
      for (const el of view.dom.querySelectorAll('.' + cls)) {
        const line = view.state.doc.lineAt(view.posAtDOM(el)).number;
        byLine.set(line, (byLine.get(line) || '') + el.textContent);
      }
      return [...byLine].map(([line, text]) => ({ line, text }));
    };
    const consolePane = window.__find('console-pane');
    const rows = [...(consolePane.shadowRoot || consolePane).querySelectorAll('log-entry')].map((el) => ({
      warn: el.classList.contains('warn'),
      text: (el.shadowRoot || el).textContent.replace(/\\s+/g, ' ').trim(),
    }));
    const panel = ${WV}.shadowRoot.querySelector('error-panel');
    const panelText = panel && panel.classList.contains('visible')
      ? [...panel.shadowRoot.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.textContent).join(' ').replace(/\\s+/g, ' ').trim()
      : '';
    return { warnings: marks('cm-warning-char'), errors: marks('cm-error-char'), rows, panel: panelText, paths: window.__paths() };
  })()`)) as Seen;
}

/** The editor's text replaced as typing would, then the compile that follows. */
async function setText(page: Page, text: string): Promise<void> {
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(text)} },
      selection: { anchor: 0 },
      userEvent: 'input.type',
    });
  })()`);
  await pause(1500);
}

/** Put the pointer on the first warning mark of a line, as a person would, and read the hover box. */
async function hover(
  page: Page,
  line: number,
): Promise<{ warnings: string[]; info: string | null; inside: boolean } | null> {
  const at = (await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    for (const el of view.dom.querySelectorAll('.cm-warning-char')) {
      if (view.state.doc.lineAt(view.posAtDOM(el)).number !== ${line}) continue;
      const r = el.getBoundingClientRect();
      return { x: r.left + Math.min(r.width / 2, 12), y: r.top + r.height / 2 };
    }
    return null;
  })()`)) as { x: number; y: number } | null;
  if (!at) return null;
  await page.mouse.move(at.x - 40, at.y + 60);
  await pause(100);
  await page.mouse.move(at.x - 3, at.y, { steps: 3 });
  await page.mouse.move(at.x, at.y, { steps: 3 });
  const shown = await waitFor('the hover box', async () =>
    page.evaluate(`!!${PANE}._editor.dom.querySelector('.cm-tooltip-hover .cm-hover-tooltip')`),
  );
  if (!shown) return null;
  // CodeMirror places a box a frame after it makes it.
  await pause(300);
  return waitFor('the hover box, placed', async () =>
    page.evaluate(`(() => {
      const tip = ${PANE}._editor.dom.querySelector('.cm-tooltip-hover .cm-hover-tooltip');
      if (!tip) return null;
      const info = tip.querySelector('.cm-hover-info');
      const box = tip.closest('.cm-tooltip').getBoundingClientRect();
      const editor = ${PANE}._editor.dom.getBoundingClientRect();
      return {
        warnings: [...tip.querySelectorAll('.cm-hover-warning')].map((el) => el.textContent),
        info: info ? info.textContent : null,
        // Inside the editor's width: never over the pane beside it (a box's own border may sit on the edge).
        inside: box.left >= editor.left - 3 && box.right <= editor.right + 3,
        edges: [Math.round(box.left), Math.round(box.right), Math.round(editor.left), Math.round(editor.right)],
      };
    })()`),
  ) as Promise<{ warnings: string[]; info: string | null; inside: boolean } | null>;
}

async function unhover(page: Page): Promise<void> {
  await page.mouse.move(900, 700, { steps: 2 });
  await pause(400);
}

const shots: string[] = [];
async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: join(SHOTS, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
const made: string[] = [];
const pageErrors: string[] = [];

async function open(id: string): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (err) => pageErrors.push(`${theme}: ${err.message}`));
  await page.evaluateOnNewDocument(INIT);
  // Every document the page makes runs this, the preview's sandboxed frame too, which has no storage.
  await page.evaluateOnNewDocument(
    `try { localStorage.setItem('pathogen-lang:userId', ${JSON.stringify(ownerId)}); localStorage.setItem('pathogen-theme', ${JSON.stringify(theme)}); } catch (e) {}`,
  );
  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitFor('the editor', async () => page.evaluate(`!!(window.__find && ${WV} && ${PANE} && ${PANE}._editor)`));
  await waitFor('the toggles', async () => page.evaluate(`!!${toggle('files-toggle')}`));
  for (const button of ['files-toggle', 'console-toggle']) {
    const pressed = await page.evaluate(`${toggle(button)}.getAttribute('aria-pressed') === 'true'`);
    if (!pressed) await page.evaluate(`${toggle(button)}.click()`);
    await pause(300);
  }
  // The breadcrumb redraws as "Ready" fades; the page settles after that.
  await pause(3500);
  return page;
}

async function close(page: Page): Promise<void> {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => {});
  await page.goto('about:blank').catch(() => {});
  await page.close();
}

async function workspace(name: string, files: Record<string, string>): Promise<string> {
  const created = await api('POST', '/workspace', {
    name,
    files: Object.fromEntries(Object.entries(files).map(([path, text]) => [path, { text }])),
    entryPoints: ['main.pathogen'],
  });
  made.push(created.id as string);
  return created.id as string;
}

try {
  for (theme of ['light', 'dark']) {
    // ── A. A selector that matches nothing ──
    let page = await open(
      await workspace('Mounting plate', { 'main.pathogen': PLATE_MAIN, 'art/plate.svg': PLATE_SVG }),
    );
    let seen = await see(page);
    check(
      'A1 the underline covers #outlne, on its line, and nothing else is marked',
      JSON.stringify(seen.warnings) === JSON.stringify([{ line: 6, text: '#outlne' }]) && seen.errors.length === 0,
      seen,
    );
    check(
      'A2 the Console’s first row is the warning, with its line',
      seen.rows[0]?.warn === true && seen.rows[0].text.includes('Line 6') && seen.rows[0].text.includes(PLATE_WARNING),
      seen.rows,
    );
    check('A3 the program draws its four holes, and the error panel stays shut', seen.paths >= 4 && seen.panel === '', {
      paths: seen.paths,
      panel: seen.panel,
    });
    await shot(page, '1a-selector-underline-and-row');
    let box = await hover(page, 6);
    check(
      'A4 the hover box says the warning’s words',
      JSON.stringify(box?.warnings) === JSON.stringify([PLATE_WARNING]) && box?.info === null,
      box,
    );
    check('A4b the box stays inside the editor: it isn’t drawn over the Console', box?.inside === true, box);
    await shot(page, '1b-selector-hover');
    await unhover(page);

    // Copy Debug Info: the warning is in the report, though its console row is left out of the log there.
    await page.evaluate(`document.dispatchEvent(new CustomEvent('copy-debug-info', { bubbles: true, composed: true }))`);
    const report = (await waitFor('the report', async () => page.evaluate('window.__copied'))) as string | null;
    const hashColumn = PLATE_MAIN.split('\n')[5].indexOf('#outlne') + 1;
    check(
      'A4c Copy Debug Info lists the warning under Warnings, at its line and column',
      typeof report === 'string' &&
        report.includes(`- [editor] line 6:${hashColumn} ${PLATE_WARNING}`) &&
        !report.includes('(no warnings)'),
      report ? report.slice(report.indexOf('## Warnings'), report.indexOf('## Warnings') + 300) : report,
    );

    await setText(page, PLATE_FIXED);
    seen = await see(page);
    check(
      'A5 the name fixed: no mark, no row, and the outline drawn',
      seen.warnings.length === 0 && seen.rows.every((r) => !r.warn) && seen.panel === '',
      seen,
    );

    await setText(page, PLATE_USED);
    seen = await see(page);
    check(
      'A6 the null used: the compile’s error at its line, as before, and no warning beside it',
      seen.panel.includes('querySelector("#outlne") matched nothing in art/plate.svg') &&
        seen.errors.length > 0 &&
        seen.warnings.length === 0 &&
        seen.rows.every((r) => !r.warn),
      seen,
    );

    // ── D. A compile's own warning ──
    await setText(page, NAN_MAIN);
    seen = await see(page);
    check(
      'D1 a compile’s own warning is marked as before',
      JSON.stringify(seen.warnings) === JSON.stringify([{ line: 2, text: 'bad' }]),
      seen.warnings,
    );
    box = await hover(page, 2);
    check(
      'D2 its words show on hover, above the name’s own hover',
      box?.warnings.length === 1 &&
        box.warnings[0].startsWith('`bad` is NaN in a path argument') &&
        typeof box.info === 'string' &&
        box.info.includes('bad'),
      box,
    );
    await unhover(page);
    const longA = (await page.evaluate('window.__longTasks')) as number[];
    await close(page);

    // ── B. A key no item has ──
    page = await open(await workspace('Gear train', { 'main.pathogen': GEARS_MAIN, 'data/gears.json': GEARS_JSON }));
    seen = await see(page);
    check(
      'B1 the underline covers radus',
      JSON.stringify(seen.warnings) === JSON.stringify([{ line: 7, text: 'radus' }]),
      seen.warnings,
    );
    check(
      'B2 the warning’s row comes before the program’s own rows',
      seen.rows[0]?.warn === true &&
        seen.rows[0].text.includes('Line 7') &&
        seen.rows[0].text.includes(GEARS_WARNING) &&
        seen.rows.length === 4 &&
        seen.rows.slice(1).every((r) => !r.warn && r.text.includes('gear.radus = null')),
      seen.rows,
    );
    box = await hover(page, 7);
    check(
      'B3 the hover box says the warning’s words',
      JSON.stringify(box?.warnings) === JSON.stringify([GEARS_WARNING]),
      box,
    );
    await shot(page, '2a-data-key');
    await unhover(page);
    await close(page);

    // ── C. In a module ──
    page = await open(
      await workspace('Gear train, in a module', {
        'main.pathogen': TRAIN_MAIN,
        'parts/train.pathogen': TRAIN_MODULE,
        'data/gears.json': GEARS_JSON,
      }),
    );
    seen = await see(page);
    check(
      'C1 the program has no mark of its own, and the row names the module and its line',
      seen.warnings.length === 0 &&
        seen.rows[0]?.warn === true &&
        seen.rows[0].text.includes('parts/train.pathogen line 6') &&
        seen.rows[0].text.includes(GEARS_WARNING),
      seen,
    );
    await page.evaluate(
      `window.__find('file-tree').shadowRoot.querySelector('.row.file[data-path="parts/train.pathogen"]').click()`,
    );
    await pause(1200);
    seen = await see(page);
    check(
      'C2 with the module open, the mark is in it',
      JSON.stringify(seen.warnings) === JSON.stringify([{ line: 6, text: 'radus' }]),
      seen.warnings,
    );
    box = await hover(page, 6);
    check(
      'C3 and its words show on hover there',
      JSON.stringify(box?.warnings) === JSON.stringify([GEARS_WARNING]),
      box,
    );
    await unhover(page);
    const longC = (await page.evaluate('window.__longTasks')) as number[];
    await close(page);

    // The page's own start-up task is about 100 ms with any workspace (note 126): nothing past it.
    check(
      'no long task past the page’s own start-up',
      [...longA, ...longC].every((ms) => ms < 150),
      { longA, longC },
    );
  }
  theme = 'both';
  check('no page error', pageErrors.length === 0, pageErrors);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
writeFileSync(
  join(here, 'verify-editor-warnings-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), passed: results.length - failed.length, of: results.length, shots, results }, null, 2)}\n`,
);
console.log(`\n${results.length - failed.length} of ${results.length} passed; ${shots.length} screenshots`);
if (failed.length > 0) process.exitCode = 1;
