// The New Workspace page's project card as a tree (modules-articles note 05, your
// answers: folders first, and the tree for a sample, a folder and a .zip).
//
// On the dev stack, with nothing put into the page: a sample as Open in Playground
// leaves it, a .zip and a folder through the page's own pickers. Checks the card's
// rows, their indent and their whole paths, then makes the workspace from the .zip
// and compares its Files panel with the card, row for row.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/verify/card-tree/verify-card-tree.ts

import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import puppeteer from 'puppeteer';

import { writeZip } from '../../../../playground/services/zip.js';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'verify', 'card-tree');
const WORK = join(ROOT, 'tmp', 'modules-articles', 'card-tree');
const GEARS = join(ROOT, 'project-docs', 'modules-articles', 'verify', '0a', 'sample');
const FONT = join(ROOT, 'website', 'blog', 'samples', 'post30', 'fonts', 'Baumans-Regular.ttf');
const FONT_URL = '/blog/samples/post30/fonts/Baumans-Regular.ttf';

const read = (path: string): string => readFileSync(join(GEARS, path), 'utf8');
const PROGRAM = 'define ViewBox(0, 0, 100, 100);\nM 10 10\nL 90 90\n';
const MODULE = 'module;\nexport fn mark(size) {\n  h size\n}\n';
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1 L9 9"/></svg>\n';

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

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
async function poll<T>(page: Page, src: string, ms = 20_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src);
    if (value) return value;
    await pause(150);
  }
  return null;
}
const view = `__deep('new-workspace-view').shadowRoot`;

interface CardRow {
  cls: string;
  level: number;
  text: string;
  title: string;
  indent: number;
}

/** The card's rows as the page shows them: class, level, words, whole path, and the left padding in px. */
const cardRows = (page: Page): Promise<CardRow[]> =>
  ev(
    page,
    `return [...${view}.querySelectorAll('.project-files li')].map((li) => ({
      cls: li.className,
      level: Number(li.getAttribute('aria-level')),
      text: [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map((n) => n.textContent.trim()).join(' '),
      title: li.title,
      indent: parseFloat(getComputedStyle(li).paddingLeft),
    }));`,
  );
const shape = (rows: CardRow[]): string[] => rows.map((r) => `${'  '.repeat(r.level - 1)}${r.text}`);

async function waitForCard(page: Page): Promise<void> {
  await poll(
    page,
    `const r = ${view}; const what = r?.querySelector('.project-head .what')?.textContent; return (what && what !== 'Reading…') || r?.querySelector('.refused') ? 1 : null;`,
  );
  await pause(250);
}

/** The New Workspace page on a sample, as Open in Playground reaches it. */
async function openSample(page: Page, title: string, project: unknown): Promise<void> {
  const key = `mw-import-${Date.now()}`;
  await page.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((k, state) => localStorage.setItem(k, JSON.stringify(state)), key, {
    title,
    desc: '',
    code: '',
    project,
  });
  await page.goto(`${APP}/workspace/new?import=${key}`, { waitUntil: 'networkidle2' });
  await waitForCard(page);
}

/** Pick a .zip or a folder with the page's own picker. */
async function pickWith(page: Page, button: 'zip' | 'folder', path: string): Promise<void> {
  await page.goto(`${APP}/workspace/new`, { waitUntil: 'domcontentloaded' });
  await poll(page, `return ${view}?.querySelector('[data-project="${button}"]') ? 1 : null;`);
  await pause(300);
  const [chooser] = await Promise.all([
    page.waitForFileChooser({ timeout: 5000 }),
    ev(page, `${view}.querySelector('[data-project="${button}"]').click(); return 1;`),
  ]);
  await chooser.accept([path]);
  await waitForCard(page);
}

async function shoot(page: Page, name: string, theme: string): Promise<void> {
  const handle = (await page.evaluateHandle(`(() => { ${DEEP} return ${view}.querySelector('.import-section'); })()`)).asElement();
  await handle!.screenshot({ path: join(HERE, `${name}-${theme}.png`) });
}

// ---------- the projects ----------

const fontSize = statSync(FONT).size;
const GEAR_TRAIN = {
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    { path: 'main.pathogen', text: read('main.pathogen'), kind: 'program' },
    { path: 'parts/gears.pathogen', text: read('parts/gears.pathogen'), kind: 'library' },
    { path: 'data/sizes.csv', text: read('data/sizes.csv'), kind: 'data' },
  ],
  fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: FONT_URL, size: fontSize }],
};
const FLAT_PACK = {
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    { path: 'main.pathogen', text: PROGRAM, kind: 'program' },
    { path: 'lid.pathogen', text: PROGRAM, kind: 'program' },
    { path: 'parts/panels.pathogen', text: MODULE, kind: 'library' },
    { path: 'parts/joints/finger.pathogen', text: MODULE, kind: 'library' },
    { path: 'parts/joints/tab-slot.pathogen', text: MODULE, kind: 'library' },
    { path: 'data/materials.csv', text: 'name,thickness,kerf\nbirch ply,3,0.15\nacrylic,3,0.2\n', kind: 'data' },
    { path: 'data/sizes.yaml', text: 'width: 120\ndepth: 80\nheight: 60\n', kind: 'data' },
    { path: 'art/logo.svg', text: LOGO, kind: 'svg' },
  ],
  fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: FONT_URL, size: fontSize }],
};

// A project with its own pathogen.json, a program it doesn't list, an empty folder and a folder in a folder.
const PROJECT: { path: string; text?: string }[] = [
  { path: 'pathogen.json', text: '{\n  "entryPoints": ["main.pathogen"]\n}\n' },
  { path: 'main.pathogen', text: PROGRAM },
  { path: 'lid.pathogen', text: PROGRAM },
  { path: 'parts/panels.pathogen', text: MODULE },
  { path: 'parts/joints/finger.pathogen', text: MODULE },
  { path: 'parts/joints/tab-slot.pathogen', text: MODULE },
  { path: 'data/materials.csv', text: 'name,thickness,kerf\nbirch ply,3,0.15\n' },
  { path: 'art/logo.svg', text: LOGO },
  { path: 'drafts/' },
];
const PROJECT_TREE = [
  'art',
  '  logo.svg SVG',
  'data',
  '  materials.csv data',
  'drafts empty',
  'parts',
  '  joints',
  '    finger.pathogen module',
  '    tab-slot.pathogen module',
  '  panels.pathogen module',
  'lid.pathogen Not in pathogen.json’s list: it joins the end.',
  'main.pathogen main',
];

rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });
const ZIP = join(WORK, 'flat-pack-box.zip');
writeFileSync(
  ZIP,
  writeZip(
    PROJECT.map((e) =>
      e.text === undefined
        ? { path: `flat-pack-box/${e.path}` }
        : { path: `flat-pack-box/${e.path}`, bytes: new TextEncoder().encode(e.text) },
    ),
  ),
);
// The folder: the same files. A folder picker gives no empty folders, so drafts/ isn't in its card.
const FOLDER = join(WORK, 'flat-pack-box');
for (const e of PROJECT) {
  if (e.text === undefined) continue;
  mkdirSync(dirname(join(FOLDER, e.path)), { recursive: true });
  writeFileSync(join(FOLDER, e.path), e.text);
}

// ---------- the run ----------

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
  await page.setViewport({ width: 1100, height: 1000, deviceScaleFactor: 2 });

  // ── 1. The sample of note 04's screenshot ──────────────────────────────
  await openSample(page, 'Gear train: the kit draws, the table says where', GEAR_TRAIN);
  const gears = await cardRows(page);
  check(
    `${theme} sample: the gear train as a tree, folders first`,
    same(shape(gears), [
      'data',
      '  sizes.csv data',
      'fonts',
      '  Baumans-Regular.ttf font',
      'parts',
      '  gears.pathogen module',
      'main.pathogen main',
      'pathogen.json new',
    ]),
    shape(gears),
  );
  check(
    `${theme} sample: each row's title is its whole path`,
    same(
      gears.map((r) => r.title),
      ['data', 'data/sizes.csv', 'fonts', 'fonts/Baumans-Regular.ttf', 'parts', 'parts/gears.pathogen', 'main.pathogen', 'pathogen.json'],
    ),
    gears.map((r) => r.title),
  );
  check(
    `${theme} sample: the head still says “4 files in 3 folders”, under “From the blog”`,
    same(
      await ev(page, `return [${view}.querySelector('.import-section h2').textContent.trim(), ${view}.querySelector('.project-head .what').textContent.trim()];`),
      ['From the blog', '4 files in 3 folders'],
    ),
  );
  await shoot(page, '1-sample-gears', theme);

  // ── 2. A larger sample, and on a phone ─────────────────────────────────
  await openSample(page, 'Flat-pack box: joints from a module, thickness from a table', FLAT_PACK);
  const box = await cardRows(page);
  check(
    `${theme} sample: a larger one, a folder in a folder at the third level`,
    same(shape(box), [
      'art',
      '  logo.svg SVG',
      'data',
      '  materials.csv data',
      '  sizes.yaml data',
      'fonts',
      '  Baumans-Regular.ttf font',
      'parts',
      '  joints',
      '    finger.pathogen module',
      '    tab-slot.pathogen module',
      '  panels.pathogen module',
      'lid.pathogen',
      'main.pathogen main',
      'pathogen.json new',
    ]),
    shape(box),
  );
  // The indent: one step a level, the same step each time, wide enough to clear the icon above (16 px).
  const byLevel = new Map<number, Set<number>>();
  for (const r of box) byLevel.set(r.level, new Set([...(byLevel.get(r.level) ?? []), r.indent]));
  const indents = [1, 2, 3].map((l) => [...(byLevel.get(l) ?? [])]);
  const step = (indents[1][0] ?? 0) - (indents[0][0] ?? 0);
  check(
    `${theme} indent: one value a level, a step of ${step} px each time`,
    indents.every((v) => v.length === 1) && step >= 16 && Math.abs(indents[2][0] - indents[1][0] - step) < 0.01,
    indents,
  );
  await shoot(page, '2-sample-box', theme);

  await page.setViewport({ width: 390, height: 1500, deviceScaleFactor: 2 });
  await openSample(page, 'Flat-pack box: joints from a module, thickness from a table', FLAT_PACK);
  const phone = await cardRows(page);
  const fits = await ev<boolean>(
    page,
    `const list = ${view}.querySelector('.project-files'); const right = list.getBoundingClientRect().right; return [...list.querySelectorAll('li')].every((li) => [...li.children].every((c) => c.getBoundingClientRect().right <= right + 0.5));`,
  );
  check(`${theme} phone: the same tree, and no row runs past the card`, same(shape(phone), shape(box)) && fits, { fits });
  await shoot(page, '2-sample-box-phone', theme);
  await page.setViewport({ width: 1100, height: 1000, deviceScaleFactor: 2 });

  // ── 3. A .zip, with its own pathogen.json ──────────────────────────────
  await pickWith(page, 'zip', ZIP);
  const zip = await cardRows(page);
  check(`${theme} .zip: the tree, an empty folder saying so, the unlisted program’s note kept`, same(shape(zip), PROJECT_TREE), shape(zip));
  check(
    `${theme} .zip: its own pathogen.json has no row, as before, and the head is the .zip’s`,
    !zip.some((r) => r.cls === 'json') &&
      same(
        await ev(page, `return [${view}.querySelector('.import-section h2').textContent.trim(), ${view}.querySelector('.project-head b').textContent.trim(), ${view}.querySelector('.project-head .what').textContent.trim()];`),
        ['Import a project', 'flat-pack-box.zip', '7 files in 5 folders'],
      ),
    await ev(page, `return ${view}.querySelector('.project-head').textContent.replace(/\\s+/g, ' ').trim();`),
  );
  await shoot(page, '3-zip', theme);

  // ── 4. A folder ────────────────────────────────────────────────────────
  await pickWith(page, 'folder', FOLDER);
  const folder = await cardRows(page);
  check(
    `${theme} folder: the same tree, without the empty folder a folder picker doesn’t give`,
    same(
      shape(folder),
      PROJECT_TREE.filter((line) => line !== 'drafts empty'),
    ),
    shape(folder),
  );
  await shoot(page, '4-folder', theme);

  // ── 5. The workspace made from the .zip: its Files panel, beside the card ──
  if (theme === 'light') {
    await pickWith(page, 'zip', ZIP);
    const card = await cardRows(page);
    await ev(page, `${view}.querySelector('form').requestSubmit(); return 1;`);
    const made = await poll<string>(page, `return /\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`, 30_000);
    check('Create Workspace: the workspace opens', made !== null, await page.evaluate(() => location.pathname));
    const tree = await poll<{ level: number; name: string; folder: boolean }[]>(
      page,
      `const t = __deep('file-tree')?.shadowRoot; const rows = t ? [...t.querySelectorAll('[role="treeitem"]')] : []; return rows.length > 1 ? rows.map((r) => ({ level: Number(r.getAttribute('aria-level')), name: r.querySelector('.name').textContent.trim(), folder: r.classList.contains('folder') })) : null;`,
      30_000,
    );
    // The panel always shows pathogen.json; the card shows it only when the workspace writes it.
    const panel = (tree ?? []).filter((r) => r.name !== 'pathogen.json').map((r) => `${'  '.repeat(r.level - 1)}${r.name}`);
    const cardNames = card.map((r) => `${'  '.repeat(r.level - 1)}${r.text.split(' ')[0]}`);
    check('The Files panel lists the same rows in the same order, at the same levels', same(panel, cardNames), { panel, cardNames });
    await pause(1200);
    await page.screenshot({ path: join(HERE, '5-workspace-files-panel-light.png') });
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-card-tree-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
