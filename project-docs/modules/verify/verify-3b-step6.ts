// Phase 3b, step 6 (note 97): the playground's engine with CSV files, in the
// served playground against the dev API, with the real compile worker and the
// real data checker.
//
// A workspace whose main imports data/cities.csv (plain) and data/prices.csv
// (semicolons, through a format in formats.pathogen); other.pathogen reads
// prices.csv without hints; data/orphan.csv is imported by nothing.
// 1. The main draws a circle per city.
// 2. prices.csv, opened: one mark, naming other.pathogen's import (its hints
//    find the semicolons a mistake); the format's reading finds none.
// 3. orphan.csv, opened: checked without hints, so its semicolons are a
//    mistake, with the delimiter advice, and no import named.
// 4. cities.csv: an edit redraws the main; a row with a cell too many is
//    marked in the editor, shown in the panel under data/cities.csv with
//    "imported from main.pathogen", and dotted in the tree; fixed, all go.
// 5. The check and the compile ran in workers (the page made them).
//
//   npm run dev:stack
//   npx tsx project-docs/modules/verify/verify-3b-step6.ts

import { writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const RESULTS = 'project-docs/modules/verify/verify-3b-step6-results.json';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

const MAIN = [
  'import cities from "./data/cities.csv";',
  'import prices from "./data/prices.csv" with semis;',
  'import { semis } from "./formats.pathogen";',
  '',
  'define ViewBox(0, 0, 200, 100);',
  'for (city in cities) {',
  '  circle(city.x, 50, city.r);',
  '}',
  'log(prices.length);',
  '',
].join('\n');
const OTHER = 'import prices from "./data/prices.csv";\nM 0 0 h 10\nlog(prices.length);\n';
const FORMATS = 'module;\nexport const semis = { delimiter: ";", decimal: "," };\n';
const CITIES = 'name,x,r\nOslo,50,10\nBergen,150,20\n';
const CITIES_EDITED = 'name,x,r\nOslo,50,30\n';
const CITIES_BROKEN = 'name,x,r\nOslo,50,30\nBergen,150,20,9\n';
const PRICES = 'part;price\nbolt;1,5\nnut;0,25\n';
const ORPHAN = 'part;price\nwasher;0,1\n';

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 800)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

async function waitFor<T>(what: string, probe: () => Promise<T | null | false>, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await new Promise((r) => {
      setTimeout(r, 200);
    });
  }
  console.log(`  (timed out waiting for ${what})`);
  return null;
}

const pause = async (ms: number): Promise<void> =>
  new Promise((r) => {
    setTimeout(r, ms);
  });

const FIND = `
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
    const out = [];
    const walk = (root) => {
      for (const p of root.querySelectorAll('path')) out.push(p.getAttribute('d') || '');
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.tagName === 'IFRAME') { try { if (el.contentDocument) walk(el.contentDocument); } catch (e) {} }
      }
    };
    walk(document);
    return out;
  };
  // Every worker the page starts, by script.
  window.__workers = [];
  const RealWorker = window.Worker;
  window.Worker = class extends RealWorker {
    constructor(url, options) {
      super(url, options);
      window.__workers.push(String(url));
    }
  };
`;

const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const TREE = `window.__find('file-tree').shadowRoot`;

async function click(page: Page, root: string, selector: string): Promise<void> {
  const at = (await page.evaluate(`(() => {
    const el = (${root}).querySelector('${selector}');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)) as { x: number; y: number } | null;
  if (!at) throw new Error(`nothing at ${selector}`);
  await page.mouse.click(at.x, at.y);
  await pause(400);
}

async function open(page: Page, path: string, text: string): Promise<void> {
  await click(page, TREE, `.row.file[data-path="${path}"]`);
  await waitFor(`${path} in the editor`, async () =>
    page.evaluate(`${PANE}._editor.state.doc.toString() === ${JSON.stringify(text)}`),
  );
}

async function setText(page: Page, text: string): Promise<void> {
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(text)} } });
  })()`);
}

/** The editor's marks: each one's line and hover words, and the screen reader's line. */
async function marks(page: Page): Promise<{ marks: { line: number; title: string | null }[]; status: string }> {
  return (await page.evaluate(`(() => {
    const root = ${PANE}.shadowRoot;
    const lines = [...root.querySelectorAll('.cm-line')];
    const marks = [...root.querySelectorAll('.cm-error-line')].map((l) => ({
      line: lines.indexOf(l) + 1,
      title: l.getAttribute('title'),
    }));
    return { marks, status: root.querySelector('.data-status')?.textContent ?? '' };
  })()`)) as { marks: { line: number; title: string | null }[]; status: string };
}

const drawn = async (page: Page, start: string): Promise<boolean> =>
  ((await page.evaluate('window.__paths()')) as string[]).some((d) => d.replace(/\s+/g, ' ').includes(start));

const panelText = async (page: Page): Promise<string> =>
  (await page.evaluate(`(() => {
    const panel = ${WV}.shadowRoot.querySelector('error-panel');
    if (!panel || !panel.classList.contains('visible')) return '';
    return [...panel.shadowRoot.querySelectorAll(':not(style)')]
      .filter((n) => n.children.length === 0)
      .map((n) => n.textContent)
      .join(' ')
      .replace(/\\s+/g, ' ')
      .trim();
  })()`)) as string;

const dotted = async (page: Page, path: string): Promise<boolean> =>
  (await page.evaluate(
    `${TREE}.querySelector('.row.file[data-path="${path}"]')?.classList.contains('has-error') ?? false`,
  )) as boolean;

const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
try {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.evaluateOnNewDocument(FIND);
  await page.evaluateOnNewDocument(
    (key: string, value: string) => {
      localStorage.setItem(key, value);
      localStorage.setItem('pathogen-theme', 'light');
    },
    ANON_KEY,
    ownerId,
  );
  const created = await api('POST', '/workspace', {
    name: '3b step 6 CSV',
    files: {
      'main.pathogen': { text: MAIN },
      'other.pathogen': { text: OTHER },
      'formats.pathogen': { text: FORMATS },
      'data/cities.csv': { text: CITIES },
      'data/prices.csv': { text: PRICES },
      'data/orphan.csv': { text: ORPHAN },
    },
    entryPoints: ['main.pathogen', 'other.pathogen'],
  });
  const id = created.id as string;
  check('the dev API creates a workspace with CSV files', typeof id === 'string', created);
  made.push(id);

  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitFor('the editor', async () => page.evaluate(`!!${PANE}?._editor`));

  // 1. The main draws a circle per city (relative arcs, as the preview writes them).
  const citiesDrawn = await waitFor('the cities drawn', async () => drawn(page, 'M 40 50 a 10 10'), 40_000);
  check('the main draws a circle per row of data/cities.csv', citiesDrawn === true, {
    panel: await panelText(page),
    paths: ((await page.evaluate('window.__paths()')) as string[]).filter((d) => d.startsWith('M ')),
  });

  // 2. prices.csv: the format's reading finds nothing; other.pathogen's plain import does, and is named.
  await open(page, 'data/prices.csv', PRICES);
  const priceMarks = await waitFor('prices.csv checked', async () => {
    const m = await marks(page);
    return m.marks.length > 0 ? m : null;
  });
  const title = priceMarks?.marks[0]?.title ?? '';
  check(
    'prices.csv: one mark, from other.pathogen’s plain import, naming it; the format’s reading finds none',
    priceMarks?.marks.length === 1 &&
      priceMarks.marks[0].line === 2 &&
      title.includes('import it with { delimiter: ";", decimal: "," }') &&
      title.endsWith('\nimported from other.pathogen line 1') &&
      !title.includes('main.pathogen'),
    priceMarks,
  );
  check(
    'the screen reader hears the same, with the import named',
    (priceMarks?.status ?? '').startsWith('Line 2: ') &&
      (priceMarks?.status ?? '').endsWith('(imported from other.pathogen line 1)'),
    priceMarks?.status,
  );

  // 3. orphan.csv: no import, so read without hints; no import named.
  await open(page, 'data/orphan.csv', ORPHAN);
  const orphanMarks = await waitFor('orphan.csv checked', async () => {
    const m = await marks(page);
    return m.marks.length > 0 ? m : null;
  });
  check(
    'orphan.csv (no import): checked without hints, the delimiter advice, no import named',
    orphanMarks?.marks.length === 1 &&
      (orphanMarks.marks[0].title ?? '').includes('import it with { delimiter: ";", decimal: "," }') &&
      !(orphanMarks.marks[0].title ?? '').includes('imported from'),
    orphanMarks,
  );

  // 4. cities.csv: an edit redraws; a row with a cell too many is marked, in the panel, and dotted.
  await open(page, 'data/cities.csv', CITIES);
  const clean = await waitFor('cities.csv checked clean', async () => {
    await pause(300);
    return (await marks(page)).marks.length === 0;
  });
  check('cities.csv, as imported: no mark', clean === true, await marks(page));
  await setText(page, CITIES_EDITED);
  const redrawn = await waitFor('the edited city drawn', async () => drawn(page, 'M 20 50 a 30 30'), 20_000);
  check('editing cities.csv redraws the main with the new radius', redrawn === true);

  await setText(page, CITIES_BROKEN);
  const broken = await waitFor('the CSV mistake marked', async () => {
    const m = await marks(page);
    return m.marks.length > 0 ? m : null;
  });
  check(
    'the row with a cell too many is marked at its line, with the import’s words alone (one reading)',
    broken?.marks.length === 1 && broken.marks[0].line === 3 && !(broken.marks[0].title ?? '').includes('imported from'),
    broken,
  );
  const panel = await waitFor('the panel', async () => {
    const text = await panelText(page);
    return text.includes('data/cities.csv') ? text : null;
  });
  check(
    'the panel shows it under data/cities.csv at line 3, imported from main.pathogen line 1',
    /data\/cities\.csv Line 3\b/.test(panel ?? '') && (panel ?? '').includes('main.pathogen line 1'),
    panel,
  );
  check('the tree dots data/cities.csv', await dotted(page, 'data/cities.csv'));

  await setText(page, CITIES_EDITED);
  await waitFor('the panel to close', async () => (await panelText(page)) === '', 20_000);
  const cleared = await waitFor('the mark to go', async () => (await marks(page)).marks.length === 0, 10_000);
  check('fixed: the panel closes, the mark and the dot go', cleared === true && !(await dotted(page, 'data/cities.csv')));

  // 5. Workers: the compile's and the data checker's.
  const workers = (await page.evaluate('window.__workers')) as string[];
  check(
    'the compile and the check ran in workers the page started',
    workers.filter((url) => url.includes('worker.worker.js')).length >= 2,
    workers,
  );
  check('no page errors', pageErrors.length === 0, pageErrors);
} catch (err) {
  check('the run', false, (err as Error).message);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}

writeFileSync(RESULTS, `${JSON.stringify({ date: new Date().toISOString(), results }, null, 2)}\n`);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exitCode = failures ? 1 : 0;
