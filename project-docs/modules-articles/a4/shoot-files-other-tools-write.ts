// The screenshots of "Files Other Tools Write: GeoJSON, TopoJSON and FOLD"
// (website/blog/files-other-tools-write.md), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, with nothing put into the page. Each workspace is made from one
// of the post's samples in samples/post61/, the way Open in Playground makes one
// (the note it leaves, then Create Workspace), signed out.
//
//   1  hover-fold      04-crease-pattern: the pointer on `pattern` in main.pathogen,
//                      what the .fold file holds
//   2  new-data-file   01-coast: New data file…, its list of kinds open, the three formats
//                      of this post at its foot. The list opens upward and is
//                      taller than a short window (friction log, entry 24), so this
//                      shot's window is 960 px tall, and all of it is in the shot.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/a4/shoot-files-other-tools-write.ts

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post61', '04-crease-pattern');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const PREFIX = 'files-other-tools-write';
const WIDTH = 1280;
const HEIGHT = 780;
const TALL = 960;
const SCALE = 1.5;

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const project = (folder: string, data: string): unknown => ({
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    { path: data, text: readFileSync(join(folder, data), 'utf8'), kind: 'data' },
    { path: 'main.pathogen', text: readFileSync(join(folder, 'main.pathogen'), 'utf8'), kind: 'program' },
  ],
  fonts: [],
  drawings: [],
});
const CREASES = project(SAMPLE, 'data/bird-base.fold');
const COAST = project(join(SAMPLE, '..', '01-coast'), 'data/iceland.geojson');

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__tree = () => window.__deep('file-tree').shadowRoot;`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(150);
  }
  throw new Error(`timed out: ${src.slice(0, 160)}`);
}
const store = (key: string): string => `(await import('/state/store.js')).store.get('${key}')`;

async function click(page: Page, src: string): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.click(rect.x, rect.y);
}

async function newPage(browser: Browser, theme: string): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => console.log(`page error (${theme}): ${String(e)}`));
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
  return page;
}

const fileOf = (name: string, theme: string): string =>
  join(IMAGES, `${PREFIX}-${name}${theme === 'dark' ? '.dark' : ''}.png`);

mkdirSync(IMAGES, { recursive: true });
const browser = await puppeteer.launch({ headless: true, args: [`--window-size=${WIDTH},${TALL}`] });

/** A workspace from a sample, as Open in Playground makes one, its tree showing. */
async function makeWorkspace(page: Page, title: string, sample: unknown, data: string): Promise<void> {
  const key = `mw-import-${Date.now()}`;
  await page.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((k, state) => localStorage.setItem(k, JSON.stringify(state)), key, { title, desc: '', code: '', project: sample });
  await page.goto(`${APP}/workspace/new?import=${key}`, { waitUntil: 'networkidle2' });
  const view = `__deep('new-workspace-view').shadowRoot`;
  await poll(page, `return ${view}?.querySelectorAll('.project-files li').length > 0 ? 1 : null;`);
  await ev(page, `${view}.querySelector('form').requestSubmit(); return 1;`);
  await poll(page, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? 1 : null;`);
  await poll(page, `return __deep('file-tree') && __deep('#files-toggle') ? 1 : null;`);
  await poll(page, `return ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await pause(1500);
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await poll(page, `return __tree().querySelector('[data-path="${data}"]') ? 1 : null;`);
}

for (const theme of ['light', 'dark']) {
  const page = await newPage(browser, theme);
  await makeWorkspace(page, 'Bird base', CREASES, 'data/bird-base.fold');

  // 1. The pointer on the imported name.
  const at = await ev<{ x: number; y: number }>(
    page,
    `const view = __deep('code-editor-pane')._editor;
     const pos = view.state.doc.toString().indexOf('import pattern') + 'import pat'.length;
     const c = view.coordsAtPos(pos);
     return { x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 };`,
  );
  await page.mouse.move(at.x - 40, at.y + 30);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  const hover = await poll<string>(page, `return __deep('.cm-tooltip-hover')?.textContent || null;`);
  console.log(`${theme}: hover: ${hover}`);
  await pause(400);
  const top = await ev<number>(page, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
  await page.screenshot({
    path: fileOf('hover-fold', theme),
    clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top },
    captureBeyondViewport: false,
  });
  console.log(`${theme}: hover-fold`);
  await page.mouse.move(5, 5);
  await pause(400);

  // 2. New data file…, its list open, in a window tall enough for the whole list.
  // In the coast's workspace: the post shows it before any of the three formats.
  await page.setViewport({ width: WIDTH, height: TALL, deviceScaleFactor: SCALE });
  await makeWorkspace(page, 'Iceland', COAST, 'data/iceland.geojson');
  await ev(page, `__tree().querySelector('[role="treeitem"][data-path="main.pathogen"]').click(); return 1;`);
  await pause(600);
  await ev(page, `__tree().querySelector('[role="treeitem"][data-path="data"]')?.click(); return 1;`);
  await pause(400);
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return __tree().querySelector('.menu [role="menuitem"][data-action="new-data"]') ? 1 : null;`);
  await click(page, `__tree().querySelector('.menu [role="menuitem"][data-action="new-data"]')`);
  await poll(page, `return __deep('new-data-file-dialog')?.shadowRoot?.querySelector('input') ? 1 : null;`);
  await page.keyboard.type('towns');
  await pause(300);
  await ev(page, `__deep('new-data-file-dialog').shadowRoot.querySelector('.ext-button').click(); return 1;`);
  await poll(page, `return __deep('new-data-file-dialog').shadowRoot.querySelector('[role="option"]') ? 1 : null;`);
  await pause(500);
  const list = await ev<{ top: number; rows: string }>(
    page,
    `const d = __deep('new-data-file-dialog').shadowRoot;
     const options = [...d.querySelectorAll('[role="option"]')];
     return { top: options[0].getBoundingClientRect().top, rows: options.map((o) => o.textContent.replace(/\\s+/g, ' ').trim()).join(' | ') };`,
  );
  if (list.top < 0) throw new Error(`the list's first row is ${list.top}px above the window`);
  console.log(`${theme}: New data file…: ${list.rows}`);
  await page.screenshot({ path: fileOf('new-data-file', theme), captureBeyondViewport: false });
  console.log(`${theme}: new-data-file`);
  await page.close();
}

await browser.close();
console.log('done');
