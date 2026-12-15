// Mockups: the New Workspace page's project card with its files as a tree (note 05;
// your word on note 04: "I am not a fan of the flattened directory structure styling
// of the project directory manifest").
//
// On the dev stack, light and dark. Real: the New Workspace page, the card, its head
// and foot, every row's icon, name, badge and kind word (the page's own rows, made by
// the planner from a sample's files). Made up: the rows' order and indent, and the
// folder rows, which are put together here from the page's rows by a script and a
// stylesheet on the page. No component code is changed.
//
//   A  folders first, as the workspace's Files panel orders them
//   B  the top-level files first, so the main leads
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/mockups-project-card-tree-v1/shoot.ts

import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { ElementHandle, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'mockups-project-card-tree-v1');
const GEARS = join(ROOT, 'project-docs', 'modules-articles', 'verify', '0a', 'sample');
const FONT = 'website/blog/samples/post30/fonts/Baumans-Regular.ttf';
const FONT_URL = '/blog/samples/post30/fonts/Baumans-Regular.ttf';
const FONT_SIZE = statSync(join(ROOT, FONT)).size;

const read = (path: string): string => readFileSync(join(GEARS, path), 'utf8');

interface Project {
  name: string;
  title: string;
  project: {
    program: string;
    main: string | null;
    files: { path: string; text: string; kind: string }[];
    fonts: { path: string; url: string; size: number }[];
  };
}

/** The sample of note 04's screenshot. */
const GEAR_TRAIN: Project = {
  name: 'gears',
  title: 'Gear train: the kit draws, the table says where',
  project: {
    program: 'main.pathogen',
    main: 'main.pathogen',
    files: [
      { path: 'main.pathogen', text: read('main.pathogen'), kind: 'program' },
      { path: 'parts/gears.pathogen', text: read('parts/gears.pathogen'), kind: 'library' },
      { path: 'data/sizes.csv', text: read('data/sizes.csv'), kind: 'data' },
    ],
    fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: FONT_URL, size: FONT_SIZE }],
  },
};

const PROGRAM = 'define ViewBox(0, 0, 100, 100);\nM 10 10\nL 90 90\n';
const MODULE = 'module;\nexport fn mark(size) {\n  h size\n}\n';

/** A larger one, as a domain post's sample might be: folders in folders, two programs. */
const FLAT_PACK: Project = {
  name: 'box',
  title: 'Flat-pack box: joints from a module, thickness from a table',
  project: {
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
      {
        path: 'art/logo.svg',
        text: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1 L9 9"/></svg>\n',
        kind: 'svg',
      },
    ],
    fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: FONT_URL, size: FONT_SIZE }],
  },
};

type Order = 'now' | 'folders-first' | 'files-first';

const TREE_CSS = `
  .project-files.tree li { padding-left: calc(0.75rem + (var(--level, 1) - 1) * 1.375rem); }
  .project-files.tree li.folder svg { color: var(--text-tertiary); }
`;

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The page's import section, once the card lists the files. */
async function card(page: Page): Promise<ElementHandle> {
  for (let i = 0; i < 100; i++) {
    const handle = (
      await page.evaluateHandle(() => {
        const walk = (root: Document | ShadowRoot): Element | null => {
          const found = root.querySelector('.import-section');
          if (found) return found;
          for (const el of root.querySelectorAll('*')) {
            if (el.shadowRoot) {
              const inner = walk(el.shadowRoot);
              if (inner) return inner;
            }
          }
          return null;
        };
        return walk(document);
      })
    ).asElement() as ElementHandle | null;
    if (handle && (await handle.evaluate((el) => el.querySelectorAll('.project-files li').length > 0))) return handle;
    await pause(100);
  }
  throw new Error('no project card with files');
}

/** Open the New Workspace page on a sample, as Open in Playground does. */
async function open(page: Page, project: Project): Promise<ElementHandle> {
  const key = `mw-import-${Date.now()}`;
  await page.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    (k, state) => localStorage.setItem(k, JSON.stringify(state)),
    key,
    { title: project.title, desc: '', code: '', project: project.project },
  );
  await page.goto(`${APP}/workspace/new?import=${key}`, { waitUntil: 'networkidle2' });
  return card(page);
}

/** Put the card's own rows in a tree: a row for each folder, each file under its folder by its name. */
async function treeify(section: ElementHandle, order: Exclude<Order, 'now'>, css: string): Promise<string[]> {
  return section.evaluate(
    (el, filesFirst, text) => {
      const root = el.getRootNode() as ShadowRoot;
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];

      const list = el.querySelector('.project-files') as HTMLElement;
      const folderIcon = el.querySelector('.project-head svg') as SVGElement;
      const rows = [...list.querySelectorAll('li')].map((li) => ({
        li,
        path: li.querySelector('code')?.textContent ?? '',
      }));
      const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
      const parentOf = (path: string): string => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');
      const byName = (a: string, b: string): number => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

      const folders = new Set<string>();
      for (const row of rows) for (let f = parentOf(row.path); f !== ''; f = parentOf(f)) folders.add(f);

      const out: HTMLElement[] = [];
      const said: string[] = [];
      const folderRow = (path: string, level: number): void => {
        const li = document.createElement('li');
        li.className = 'folder';
        li.style.setProperty('--level', String(level));
        li.append(folderIcon.cloneNode(true));
        const p = document.createElement('span');
        p.className = 'p';
        const code = document.createElement('code');
        code.textContent = baseOf(path);
        p.append(code);
        li.append(p);
        out.push(li);
        said.push(`${'  '.repeat(level - 1)}${baseOf(path)}/`);
      };
      const fileRow = (row: (typeof rows)[number], level: number): void => {
        row.li.style.setProperty('--level', String(level));
        row.li.querySelector('code')!.textContent = baseOf(row.path);
        out.push(row.li);
        said.push(`${'  '.repeat(level - 1)}${baseOf(row.path)}`);
      };
      const walk = (folder: string, level: number): void => {
        const dirs = [...folders].filter((f) => parentOf(f) === folder).sort((a, b) => byName(baseOf(a), baseOf(b)));
        // pathogen.json last at the top, as in the Files panel.
        const inFolder = rows.filter((r) => parentOf(r.path) === folder && r.path !== 'pathogen.json');
        // B keeps the top-level files in the card's present order: the main, then the other programs.
        const leaves =
          filesFirst && folder === '' ? inFolder : inFolder.sort((a, b) => byName(baseOf(a.path), baseOf(b.path)));
        const doDirs = (): void => {
          for (const dir of dirs) {
            folderRow(dir, level);
            walk(dir, level + 1);
          }
        };
        const doLeaves = (): void => {
          for (const leaf of leaves) fileRow(leaf, level);
        };
        if (filesFirst && folder === '') {
          doLeaves();
          doDirs();
        } else {
          doDirs();
          doLeaves();
        }
      };
      walk('', 1);
      const project = rows.find((r) => r.path === 'pathogen.json');
      if (project) fileRow(project, 1);
      list.classList.add('tree');
      list.replaceChildren(...out);
      return said;
    },
    order === 'files-first',
    css,
  );
}

const VARIANTS: { order: Order; file: string }[] = [
  { order: 'now', file: '0-now' },
  { order: 'folders-first', file: 'a-folders-first' },
  { order: 'files-first', file: 'b-files-first' },
];

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
  // tsx names the functions it sends to the page with a helper the page doesn't have.
  await page.evaluateOnNewDocument('window.__name = (f) => f');

  for (const project of [GEAR_TRAIN, FLAT_PACK]) {
    for (const variant of VARIANTS) {
      await page.setViewport({ width: 1100, height: 1000, deviceScaleFactor: 2 });
      const section = await open(page, project);
      if (variant.order !== 'now') {
        const said = await treeify(section, variant.order, TREE_CSS);
        if (theme === 'light') console.log(`${project.name} ${variant.order}:\n${said.join('\n')}\n`);
      }
      await pause(150);
      await section.screenshot({ path: join(HERE, `${project.name}-${variant.file}-${theme}.png`) });

      // On a phone: the larger project only.
      if (project === FLAT_PACK) {
        // Taller than a phone, so the whole card is in the picture.
        await page.setViewport({ width: 390, height: 1500, deviceScaleFactor: 2 });
        const phone = await open(page, project);
        if (variant.order !== 'now') await treeify(phone, variant.order, TREE_CSS);
        await pause(150);
        await phone.screenshot({ path: join(HERE, `${project.name}-${variant.file}-phone-${theme}.png`) });
      }
    }
  }
  await page.close();
}

await browser.close();
if (errors.length > 0) console.log(`page errors:\n${errors.join('\n')}`);
console.log('done');
