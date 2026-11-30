// Phase 3b step 7 (note 98): what the CSV highlighting costs the page when a
// large file is opened and split again with its import's hints, which the
// typing gate (verify-3b-step6-typing.ts) never does: its CSV is imported
// without hints, and it doesn't scroll.
//
// Two 5.1 MB CSV files of short rows: control.csv imported without hints (the
// highlighting never changes) and hinted.csv imported with { comment: "#" }
// (its shape differs from the defaults, so the editor splits it again once the
// check answers). Each is opened from the tree, left 3 s, then scrolled to its
// end and left 3 s. The page's long tasks (50 ms or more) in each window.
//
//   npm run dev:stack
//   npx tsx project-docs/modules/verify/verify-3b-step7-recolour.ts

import { writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const RESULTS = 'project-docs/modules/verify/verify-3b-step7-recolour-results.json';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

/** About `bytes` of short rows, as the typing gate makes them. */
function citiesCsv(bytes: number): string {
  const lines = ['city,country,population,lat,lon'];
  let size = lines[0].length + 1;
  for (let i = 0; ; i++) {
    const line = `City${i},Norway,${10000 + (i % 90000)},${(59 + (i % 1000) / 1000).toFixed(3)},${(10 + (i % 500) / 100).toFixed(2)}`;
    if (size + line.length + 1 > bytes) break;
    lines.push(line);
    size += line.length + 1;
  }
  return `${lines.join('\n')}\n`;
}

const BIG = citiesCsv(5_100_000);
const MAIN = [
  'import control from "./data/control.csv";',
  'import hinted from "./data/hinted.csv" with { comment: "#" };',
  '',
  'define ViewBox(0, 0, 200, 100);',
  'circle(50, 50, 20);',
  'log(control.length, hinted.length);',
  '',
].join('\n');

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const pause = async (ms: number): Promise<void> =>
  new Promise((r) => {
    setTimeout(r, ms);
  });

async function waitFor<T>(what: string, probe: () => Promise<T | null | false>, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await pause(100);
  }
  console.log(`  (timed out waiting for ${what})`);
  return null;
}

const INSTRUMENT = `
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
  window.__long = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__long.push({ start: e.startTime, duration: e.duration });
  }).observe({ type: 'longtask', buffered: true });
`;

const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const TREE = `window.__find('file-tree').shadowRoot`;

interface Window {
  count: number;
  longest: number;
  total: number;
}

async function longTasksSince(page: Page, since: number): Promise<Window> {
  const tasks = (await page.evaluate('window.__long')) as { start: number; duration: number }[];
  const inside = tasks.filter((t) => t.start >= since).map((t) => Math.round(t.duration));
  return {
    count: inside.length,
    longest: inside.length ? Math.max(...inside) : 0,
    total: inside.reduce((a, b) => a + b, 0),
  };
}

async function open(page: Page, path: string): Promise<{ opened: Window; scrolled: Window; recoloured: boolean }> {
  const t0 = (await page.evaluate('performance.now()')) as number;
  await page.evaluate(`${TREE}.querySelector('.row.file[data-path="${path}"]').click()`);
  await waitFor(`${path} shown`, async () => page.evaluate(`${PANE}._editor.state.doc.length === ${BIG.length}`));
  await page.evaluate(`window.__held = ${PANE}._csvCompartment.get(${PANE}._editor.state), true`);
  // Split again with the hints, once the check answers (the control never is).
  const recoloured =
    (await waitFor(
      `${path} split again`,
      async () => page.evaluate(`${PANE}._csvCompartment.get(${PANE}._editor.state) !== window.__held`),
      path.includes('hinted') ? 15_000 : 4_000,
    )) === true;
  await pause(3000);
  const opened = await longTasksSince(page, t0);
  const t1 = (await page.evaluate('performance.now()')) as number;
  await page.evaluate(`(() => {
    const pane = ${PANE};
    const view = pane._editor;
    view.dispatch({ effects: pane._cmModules.view.EditorView.scrollIntoView(view.state.doc.length) });
  })()`);
  await pause(3000);
  const scrolled = await longTasksSince(page, t1);
  return { opened, scrolled, recoloured };
}

const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
const out: Record<string, unknown> = { bytes: BIG.length };
try {
  const created = await api('POST', '/workspace', {
    name: '3b step 7 recolour',
    files: {
      'main.pathogen': { text: MAIN },
      'data/control.csv': { text: BIG },
      'data/hinted.csv': { text: BIG },
    },
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  made.push(id);
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(INSTRUMENT);
  await page.evaluateOnNewDocument(
    (key: string, value: string) => {
      localStorage.setItem(key, value);
      localStorage.setItem('pathogen-theme', 'light');
    },
    ANON_KEY,
    ownerId,
  );
  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await waitFor('the tree', async () => page.evaluate(`!!${TREE}?.querySelector('[data-path="data/hinted.csv"]')`));
  await waitFor('the load', async () => page.evaluate(`!${WV}._loadingWorkspace`));
  await pause(4000);
  out.control = await open(page, 'data/control.csv');
  console.log('control.csv (no hints):', JSON.stringify(out.control));
  out.hinted = await open(page, 'data/hinted.csv');
  console.log('hinted.csv ({ comment: "#" }):', JSON.stringify(out.hinted));
  // That the observer sees long tasks at all: the page's own, loading the workspace included.
  out.pageLongTasks = await longTasksSince(page, 0);
  console.log('every long task on the page, the load included:', JSON.stringify(out.pageLongTasks));
} catch (err) {
  out.error = (err as Error).message;
  console.log('the run failed:', out.error);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}
writeFileSync(RESULTS, `${JSON.stringify({ date: new Date().toISOString(), ...out }, null, 2)}\n`);
