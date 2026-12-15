// The screenshots of "Move a Function into a Module" (website/blog/move-a-function-into-a-module.md),
// light and dark, written to website/blog/images/ as the post names them.
//
// On the dev stack, with nothing put into the page. Each workspace is made from
// one of the post's own samples in samples/post58/, the way Open in Playground
// makes one (the note it leaves, then Create Workspace), signed out.
//
//   1  module-open       02-flower: the module open in the editor, the flower
//                        still in the preview
//   2  error-other-file  04-shapes, with `long` given a spread of 120deg: the
//                        error panel names the module's line and the call that
//                        led there
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/a1/shoot-move-a-function-into-a-module.ts

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post58');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const PREFIX = 'move-a-function-into-a-module';

const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');
// 1 is the post's second sample, the flower with its petal in a module.
const FLOWER = read('02-flower/main.pathogen');
// 2 is its fourth. The mistake the post describes is made in the editor, below:
// the program's own shape, `long`, given a spread past a right angle. The call
// that fails is then on line 30.
const SHAPES = read('04-shapes/main.pathogen');

const project = (sample: string, main: string): unknown => ({
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    { path: 'main.pathogen', text: main, kind: 'program' },
    { path: 'parts/petals.pathogen', text: read(`${sample}/parts/petals.pathogen`), kind: 'library' },
  ],
  fonts: [],
});

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src);
    if (value) return value;
    await pause(150);
  }
  throw new Error(`timed out: ${src.slice(0, 120)}`);
}

async function newPage(browser: Browser, theme: string): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => console.log(`page error (${theme}): ${String(e)}`));
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
  await page.setViewport({ width: 1100, height: 700, deviceScaleFactor: 2 });
  return page;
}

/** Make a workspace from the sample's files, as Open in Playground does, and give its address. */
async function makeWorkspace(page: Page, title: string, sample: string, main: string): Promise<string> {
  const key = `mw-import-${Date.now()}`;
  await page.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((k, state) => localStorage.setItem(k, JSON.stringify(state)), key, {
    title,
    desc: '',
    code: '',
    project: project(sample, main),
  });
  await page.goto(`${APP}/workspace/new?import=${key}`, { waitUntil: 'networkidle2' });
  const view = `__deep('new-workspace-view').shadowRoot`;
  await poll(page, `return ${view}?.querySelectorAll('.project-files li').length > 0 ? 1 : null;`);
  await ev(page, `${view}.querySelector('form').requestSubmit(); return 1;`);
  const path = await poll<string>(page, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
  await openWorkspace(page, path);
  return path;
}

async function openWorkspace(page: Page, path: string): Promise<void> {
  if (new URL(page.url()).pathname !== path) await page.goto(`${APP}${path}`, { waitUntil: 'networkidle2' });
  await poll(page, `return __deep('file-tree')?.shadowRoot?.querySelectorAll('[role="treeitem"]').length > 1 ? 1 : null;`);
  await pause(2500);
}

mkdirSync(IMAGES, { recursive: true });
const browser = await puppeteer.launch({ headless: 'shell' });
const fileOf = (name: string, theme: string): string =>
  join(IMAGES, `${PREFIX}-${name}${theme === 'dark' ? '.dark' : ''}.png`);

const first = await newPage(browser, 'light');
const good = await makeWorkspace(first, 'Flower', '02-flower', FLOWER);
await first.close();
// A workspace a theme for the second shot: each is edited, and an edit may be saved.
const shapes: Record<string, string> = {};
for (const theme of ['light', 'dark']) {
  const page = await newPage(browser, 'light');
  shapes[theme] = await makeWorkspace(page, 'Flower, two rings', '04-shapes', SHAPES);
  await page.close();
}

for (const theme of ['light', 'dark']) {
  const page = await newPage(browser, theme);

  // 1. The module open in the editor; the preview keeps the wreath.
  await openWorkspace(page, good);
  await ev(page, `__deep('file-tree').shadowRoot.querySelector('[data-path="parts/petals.pathogen"]').click(); return 1;`);
  await pause(1500);
  const tab = await ev<string>(
    page,
    `return [...(__deep('file-tree')?.shadowRoot?.querySelectorAll('.row.active .name') ?? [])].map((n) => n.textContent.trim()).join(',');`,
  );
  console.log(`${theme} 1: the tree's open row: ${tab}`);
  await page.screenshot({ path: fileOf('module-open', theme) });

  // 2. The error from the module, under its file's name. The flower draws first,
  // then the line is added in the editor, as the post asks the reader to, so the
  // preview keeps the last good drawing; the editor is scrolled to show the line.
  await openWorkspace(page, shapes[theme]);
  const edited = await ev<string>(
    page,
    `const view = __deep('code-editor-pane')._editor;
     const text = view.state.doc.toString();
     const after = '  size: 100,\\n';
     const at = text.indexOf(after);
     if (at < 0) return 'no size line';
     view.dispatch({ changes: { from: at + after.length, insert: '  spread: 120deg,\\n' }, userEvent: 'input.type' });
     return 'ok';`,
  );
  if (edited !== 'ok') throw new Error(`the editor's text has no line to add after: ${edited}`);
  await poll(page, `return __deep('error-panel')?.classList.contains('visible') ? 1 : null;`);
  await ev(
    page,
    `const view = __deep('code-editor-pane')._editor;
     const line = view.state.doc.line(19);
     view.scrollDOM.scrollTop = view.lineBlockAt(line.from).top;
     return 1;`,
  );
  await pause(1200);
  const error = await ev<string>(
    page,
    `const panel = __deep('error-panel'); return [...panel.shadowRoot.querySelectorAll('.content *')].filter((n) => n.children.length === 0).map((n) => n.textContent.trim()).filter(Boolean).join(' | ');`,
  );
  console.log(`${theme} 2: the error panel: ${error.slice(0, 200)}`);
  // The panel sits over the editor's foot, 12 px in from its left edge (friction log, entry 12).
  const [panelLeft, editorLeft] = await ev<number[]>(
    page,
    `return [__deep('error-panel').getBoundingClientRect().left, __deep('code-editor-pane').getBoundingClientRect().left];`,
  );
  if (Math.abs(panelLeft - editorLeft - 12) > 1) {
    throw new Error(`the error panel is at ${panelLeft}px, the editor at ${editorLeft}px: it should be 12px in`);
  }
  await page.screenshot({ path: fileOf('error-other-file', theme) });

  await page.close();
}

await browser.close();
console.log('done');
