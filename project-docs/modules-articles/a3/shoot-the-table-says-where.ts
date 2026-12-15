// The screenshots of "The Table Says Where: JSON, YAML and CSV Files"
// (website/blog/the-table-says-where.md), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, with nothing put into the page. Each workspace is made from one
// of the post's own samples in samples/post60/, the way Open in Playground makes
// one (the note it leaves, then Create Workspace), signed out.
//
//   1  csv-cells      02-csv: data/stars.csv in the editor, each cell coloured as
//                     Pathogen reads it, the seven stars in the preview
//   2  hover          the same workspace: the pointer on `stars` in main.pathogen
//   3  new-data-file  the same workspace: New data file…, a name typed
//   4  bad-cell       02-csv again, its import declaring its columns as the post's
//                     listing does: Betelgeuse's magnitude typed as 0.5v in the
//                     table; the error names the cell and the import that read it
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/a3/shoot-the-table-says-where.ts

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import { DECLARED_IMPORT, PLAIN_IMPORT } from './declared';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post60');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const PREFIX = 'the-table-says-where';
const WIDTH = 1280;
const HEIGHT = 780;
const SCALE = 1.5;

const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

interface NoteFile {
  path: string;
  text: string;
  kind: 'program' | 'data';
}
const sample = (folder: string, data: string[]): { program: string; main: string; files: NoteFile[]; fonts: never[]; drawings: never[] } => ({
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    ...data.map((path): NoteFile => ({ path, text: read(`${folder}/${path}`), kind: 'data' })),
    { path: 'main.pathogen', text: read(`${folder}/main.pathogen`), kind: 'program' },
  ],
  fonts: [],
  drawings: [],
});
const CSV = sample('02-csv', ['data/stars.csv']);
// The second sample again, its import declaring its columns as the post's listing does.
const TYPED = sample('02-csv', ['data/stars.csv']);
const typedMain = TYPED.files.find((f) => f.path === 'main.pathogen')!;
if (!typedMain.text.includes(PLAIN_IMPORT)) throw new Error('the second sample’s import has changed');
typedMain.text = typedMain.text.replace(PLAIN_IMPORT, DECLARED_IMPORT);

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

/** Make a workspace from a sample's files, as Open in Playground does, and open it with its tree showing. */
async function makeWorkspace(page: Page, title: string, project: unknown): Promise<void> {
  const key = `mw-import-${Date.now()}`;
  await page.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((k, state) => localStorage.setItem(k, JSON.stringify(state)), key, { title, desc: '', code: '', project });
  await page.goto(`${APP}/workspace/new?import=${key}`, { waitUntil: 'networkidle2' });
  const view = `__deep('new-workspace-view').shadowRoot`;
  await poll(page, `return ${view}?.querySelectorAll('.project-files li').length > 0 ? 1 : null;`);
  await ev(page, `${view}.querySelector('form').requestSubmit(); return 1;`);
  await poll(page, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? 1 : null;`);
  await poll(page, `return __deep('file-tree') && __deep('#files-toggle') ? 1 : null;`);
  await poll(page, `return ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await pause(1500);
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await poll(page, `return __tree().querySelector('[data-path="data/stars.csv"]') ? 1 : null;`);
}

async function openFile(page: Page, path: string): Promise<void> {
  await ev(page, `__tree().querySelector('[role="treeitem"][data-path="${path}"]').click(); return 1;`);
  await poll(page, `return __deep('code-editor-pane').activePath === '${path}' ? 1 : null;`);
  await pause(900);
}

const fileOf = (name: string, theme: string): string =>
  join(IMAGES, `${PREFIX}-${name}${theme === 'dark' ? '.dark' : ''}.png`);
async function shoot(page: Page, name: string, theme: string): Promise<void> {
  const top = await ev<number>(page, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
  await page.screenshot({
    path: fileOf(name, theme),
    clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top },
    captureBeyondViewport: false,
  });
  console.log(`${theme}: ${name}`);
}

mkdirSync(IMAGES, { recursive: true });
const browser = await puppeteer.launch({ headless: true, args: [`--window-size=${WIDTH},${HEIGHT}`] });

for (const theme of ['light', 'dark']) {
  const page = await newPage(browser, theme);

  // 1. The table in the editor.
  await makeWorkspace(page, 'Orion', CSV);
  await openFile(page, 'data/stars.csv');
  await shoot(page, 'csv-cells', theme);

  // 2. The pointer on the imported name.
  await openFile(page, 'main.pathogen');
  const at = await ev<{ x: number; y: number }>(
    page,
    `const view = __deep('code-editor-pane')._editor;
     const pos = view.state.doc.toString().indexOf('import stars') + 'import st'.length;
     const c = view.coordsAtPos(pos);
     return { x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 };`,
  );
  await page.mouse.move(at.x - 40, at.y + 30);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  const hover = await poll<string>(page, `return __deep('.cm-tooltip-hover')?.textContent || null;`);
  console.log(`${theme}: hover: ${hover}`);
  await pause(400);
  await shoot(page, 'hover', theme);
  await page.mouse.move(5, 5);
  await pause(400);

  // 3. New data file…, with a name typed. Its list of kinds stays shut: open, it
  // covers the line that says where the file will go, and in a window this short
  // its first row is above the top of the window (friction log, entry 24). The
  // kinds are read from the list and printed, for the post's sentence about them.
  await ev(page, `__tree().querySelector('[role="treeitem"][data-path="data/stars.csv"]').click(); return 1;`);
  await pause(400);
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return __tree().querySelector('.menu [role="menuitem"][data-action="new-data"]') ? 1 : null;`);
  await click(page, `__tree().querySelector('.menu [role="menuitem"][data-action="new-data"]')`);
  await poll(page, `return __deep('new-data-file-dialog')?.shadowRoot?.querySelector('input') ? 1 : null;`);
  await page.keyboard.type('lines');
  await pause(500);
  await shoot(page, 'new-data-file', theme);
  await ev(page, `__deep('new-data-file-dialog').shadowRoot.querySelector('.ext-button').click(); return 1;`);
  await poll(page, `return __deep('new-data-file-dialog').shadowRoot.querySelector('[role="option"]') ? 1 : null;`);
  console.log(
    `${theme}: New data file…: ${await ev<string>(page, `const d = __deep('new-data-file-dialog').shadowRoot; return d.querySelector('.hint').textContent.trim() + ' | ' + [...d.querySelectorAll('[role="option"]')].map((o) => o.dataset.extension).join(' ');`)}`,
  );
  await page.keyboard.press('Escape');
  await pause(200);
  await page.keyboard.press('Escape');

  // 4. A cell that doesn't fit its declared type: the error names the cell and the import.
  await makeWorkspace(page, 'Orion', TYPED);
  await openFile(page, 'data/stars.csv');
  const edited = await ev<string>(
    page,
    `const view = __deep('code-editor-pane')._editor;
     const text = view.state.doc.toString();
     const cell = 'Betelgeuse,5.920,7.41,0.50';
     const at = text.indexOf(cell);
     if (at < 0) return 'no Betelgeuse row';
     const from = at + cell.length - '0.50'.length;
     view.dispatch({ changes: { from, to: from + 4, insert: '0.5v' }, userEvent: 'input.type' });
     return 'ok';`,
  );
  if (edited !== 'ok') throw new Error(edited);
  await poll(page, `return __deep('error-panel')?.classList.contains('visible') ? 1 : null;`);
  await pause(1500);
  const error = await ev<string>(
    page,
    `const panel = __deep('error-panel'); return [...panel.shadowRoot.querySelectorAll('.content *')].filter((n) => n.children.length === 0).map((n) => n.textContent.trim()).filter(Boolean).join(' | ');`,
  );
  console.log(`${theme}: the error panel: ${error.slice(0, 300)}`);
  await shoot(page, 'bad-cell', theme);
  await page.close();
}

await browser.close();
console.log('done');
