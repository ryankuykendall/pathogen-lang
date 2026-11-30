// Font files in a workspace, mockups v2 (note 104): the editor's font pickers
// (the "Aa" beside `@font` and beside a TextLayer) list the workspace's font
// files above the Google Fonts families. The user's answer 1 on note 103:
// "were going to update the font-picker (opened with 'Aa') to be augmented with
// the list of fonts that are already included in the project?"
//
//   npm run dev:stack   (the dev server and the dev API, built with build:playground:dev)
//   npx tsx project-docs/modules/mockups-fonts-v2/shoot.ts
//
// What's real: the workspace, the tree, the editor, its "Aa" buttons and both
// popups (opened by clicking them), with their Google Fonts lists. What's made
// up: the font files (the dev API can't hold one yet), their icon, and the
// "In this workspace" section put at the top of each popup's list. The font
// files' names are set in their own faces, loaded into the page from
// fonts/Raleway/Raleway-Bold.ttf and fonts/Inconsolata/Inconsolata-Regular.ttf.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'mockups-fonts-v2');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const FONTS = [
  { family: 'Raleway-Bold', b64: readFileSync(join(root, 'fonts', 'Raleway', 'Raleway-Bold.ttf')).toString('base64') },
  {
    family: 'Inconsolata-Regular',
    b64: readFileSync(join(root, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')).toString('base64'),
  },
];
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// The program with its @font line: the @font picker (4a).
const MAIN_WITH_FONT = `// A badge, set in the workspace's own font.
@font "./fonts/Raleway-Bold.ttf" 700;

define ViewBox(0, 0, 240, 90);
define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }

rect(10, 10, 220, 70);
layer('title').apply {
  text(120, 57)\`Gear Works\`
}
`;
// A second layer, in a file with no @font for Inconsolata: the TextLayer picker (4b).
const MAIN_LABELS = `// A badge, set in the workspace's own font.
@font "./fonts/Raleway-Bold.ttf" 700;

define ViewBox(0, 0, 240, 90);
define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }
define TextLayer('label') #{ font-family: sans-serif; font-size: 9; fill: #555; }

rect(10, 10, 220, 70);
layer('title').apply {
  text(120, 57)\`Gear Works\`
}
`;
const MAIN_STORED = `// A badge, set in Raleway Bold.
@font "Raleway" 700;

define ViewBox(0, 0, 240, 90);
define TextLayer('title') #{ font-family: Raleway; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }

rect(10, 10, 220, 70);
layer('title').apply {
  text(120, 57)\`Gear Works\`
}
`;

const icon = (body: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
const FONT_ICON = icon('<path d="M3 19 8.5 5 14 19M5 14h7"/><circle cx="18" cy="16.5" r="2.5"/><path d="M20.5 14v5"/>');

interface PickerItem {
  /** What's set in the font: the path (the @font picker) or the name styles use (the TextLayer picker). */
  label: string;
  face: string;
  /** The line under it. */
  detail: string;
}
// The names are in the page's own font (the content review: setting each in its face
// would read every font file, up to 20 MB, just to open the list). `face` stays empty.
const AT_FONT_ITEMS: PickerItem[] = [
  { label: 'Inconsolata-Regular.ttf', face: '', detail: './fonts/Inconsolata-Regular.ttf · weight 400' },
  { label: 'Raleway-Bold.ttf', face: '', detail: './fonts/Raleway-Bold.ttf · weight 700' },
];
const TEXT_LAYER_ITEMS: PickerItem[] = [
  {
    label: 'Inconsolata-Regular',
    face: '',
    detail: './fonts/Inconsolata-Regular.ttf · adds its @font line',
  },
  { label: 'Raleway-Bold', face: '', detail: './fonts/Raleway-Bold.ttf · weight 700' },
];

const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const MOCK = `
window.__mock = {
  async loadFonts(fonts) {
    for (const f of fonts) {
      const bytes = Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0));
      const face = new FontFace(f.family, bytes.buffer);
      await face.load();
      document.fonts.add(face);
    }
  },
  setFiles(files) {
    const tree = __find('file-tree');
    tree.files = files.map((f) => ({ path: f.path, kind: f.kind }));
    this.patchTree(files);
  },
  patchTree(files) {
    const tree = __find('file-tree');
    for (const f of files) {
      if (!f.icon) continue;
      const row = tree.shadowRoot.querySelector('.row[data-path="' + f.path + '"]');
      if (row) row.querySelector('.icon').innerHTML = f.icon;
    }
  },
  setEditor(text) {
    const pane = __find('code-editor-pane');
    const cm = pane._cmModules;
    pane._editor.setState(cm.state.EditorState.create({ doc: text, extensions: pane._buildExtensions() }));
    pane._updateEditorTheme();
  },
  // Open the nth "Aa" button's popup, empty its search so the whole list shows, and open the list.
  openPicker(n) {
    const pane = __find('code-editor-pane');
    const buttons = pane._editor.dom.querySelectorAll('.cm-textlayer-btn');
    const btn = buttons[n];
    if (!btn) return 'no button ' + n + ' of ' + buttons.length;
    btn.click();
    const input = pane._editor.dom.querySelector('.cm-textlayer-editor .cm-textlayer-font-input');
    if (!input) return 'no popup';
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
    return 'ok';
  },
  // The proposal: "In this workspace" above the families by name.
  addWorkspaceSection(items, fontIcon, dropGenerics) {
    const pane = __find('code-editor-pane');
    const dropdown = pane._editor.dom.querySelector('.cm-textlayer-editor .cm-textlayer-font-dropdown');
    if (!dropdown) return 'no list';
    // Beside @font, a generic family is an error (docs/path-blocks.md), so that picker leaves them out.
    if (dropGenerics) {
      for (const el of [...dropdown.querySelectorAll('.cm-textlayer-font-item')]) {
        if (/^(sans-serif|serif|monospace|cursive|fantasy|system-ui)$/.test(el.textContent.trim())) el.remove();
      }
    }
    dropdown.style.display = '';
    // A path and its detail need more room than a family's name: the list is wider.
    dropdown.style.width = '300px';
    dropdown.style.maxHeight = '300px';
    // Grown leftward from the field's right edge, so it stays inside the editor.
    dropdown.style.left = 'auto';
    dropdown.style.right = '0';
    const head = (text) => {
      const h = document.createElement('div');
      h.textContent = text;
      h.style.cssText = 'font: 600 11px var(--font-sans, system-ui); color: var(--text-secondary); padding: 8px 10px 4px; letter-spacing: .02em;';
      return h;
    };
    const first = dropdown.firstChild;
    dropdown.insertBefore(head('In this workspace'), first);
    for (const it of items) {
      const item = document.createElement('div');
      item.className = 'cm-textlayer-font-item mock-ws';
      item.style.display = 'grid';
      item.style.gridTemplateColumns = '16px minmax(0, 1fr)';
      item.style.columnGap = '8px';
      item.style.alignItems = 'center';
      item.innerHTML =
        '<span style="width:16px;height:16px;color:var(--text-secondary)">' + fontIcon + '</span>' +
        '<span><span style="' + (it.face ? 'font-family:\\'' + it.face + '\\';' : '') + 'font-size:14px">' + it.label + '</span><br>' +
        '<span style="font: 11px var(--font-sans, system-ui); color: var(--text-secondary)">' + it.detail + '</span></span>';
      dropdown.insertBefore(item, first);
    }
    // Not "Google Fonts": a text layer's list starts with the generic families (sans-serif, serif, …).
    dropdown.insertBefore(head('By family name'), dropdown.querySelector('.cm-textlayer-font-item:not(.mock-ws)'));
    const items2 = dropdown.querySelectorAll('.cm-textlayer-font-item');
    items2.forEach((el, i) => el.classList.toggle('is-active', i === items.length - 1));
    dropdown.scrollTop = 0;
    return 'ok';
  },
};
`;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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

async function newPage(theme: string): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860, deviceScaleFactor: 1 });
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => {
    if (page.url() !== 'about:blank') errors.push(`${theme}: ${String(e)}`);
  });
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
    if (await page.evaluate(expr)) return true;
    await wait(200);
  }
  return false;
}

async function openWorkspace(page: Page, id: string): Promise<void> {
  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  if (!(await poll(page, `!!(window.__find && window.__find('code-editor-pane')?._editor)`))) {
    throw new Error('the editor never loaded');
  }
  await poll(page, `!!window.__find('app-breadcrumb')?.shadowRoot?.querySelector('#files-toggle')`);
  const open = await page.evaluate(
    `window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').getAttribute('aria-pressed') === 'true'`,
  );
  if (!open) await page.evaluate(`window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').click()`);
  if (!(await poll(page, `!!window.__find('file-tree')?.shadowRoot?.querySelector('[data-path="main.pathogen"]')`))) {
    throw new Error('the tree never showed main.pathogen');
  }
  await page.evaluate((f: unknown) => (window as any).__mock.loadFonts(f), FONTS);
  await wait(3500);
}

async function closePage(page: Page): Promise<void> {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => {});
  await page.goto('about:blank').catch(() => {});
  await page.close();
}

interface TreeFile {
  path: string;
  kind: string;
  icon?: string;
}
const WITH_FONTS: TreeFile[] = [
  { path: 'main.pathogen', kind: 'program' },
  { path: 'fonts/Inconsolata-Regular.ttf', kind: 'data', icon: FONT_ICON },
  { path: 'fonts/Raleway-Bold.ttf', kind: 'data', icon: FONT_ICON },
];

async function picker(page: Page, text: string, button: number, items: PickerItem[]): Promise<void> {
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.setFiles(f), WITH_FONTS);
  await page.evaluate((t: string) => (window as any).__mock.setEditor(t), text);
  await wait(800);
  const opened = await page.evaluate((n: number) => (window as any).__mock.openPicker(n), button);
  if (opened !== 'ok') throw new Error(`the picker didn't open: ${opened}`);
  // The Google list arrives a moment after the popup opens.
  await wait(1500);
  await page.evaluate(() => {
    const pane = (window as any).__find('code-editor-pane');
    const input = pane._editor.dom.querySelector('.cm-textlayer-editor .cm-textlayer-font-input');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait(300);
  // The @font picker (the first button) leaves the generic families out.
  const added = await page.evaluate(
    (its: PickerItem[], svg: string, drop: boolean) => (window as any).__mock.addWorkspaceSection(its, svg, drop),
    items,
    FONT_ICON,
    button === 0,
  );
  if (added !== 'ok') throw new Error(`the section wasn't added: ${added}`);
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), WITH_FONTS);
  await wait(500);
}

const errors: string[] = [];
const shots: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });
let id = '';
try {
  const created = await api('POST', '/workspace', {
    name: 'Gear Works badge',
    files: { 'main.pathogen': { text: MAIN_STORED } },
    entryPoints: ['main.pathogen'],
  });
  id = created.id as string;

  for (const theme of ['light', 'dark']) {
    // 4a. The "Aa" beside @font: the workspace's font files, by path, above Google Fonts.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await picker(page, MAIN_WITH_FONT, 0, AT_FONT_ITEMS);
      await page.screenshot({ path: join(DIR, `4a-font-picker-${theme}.png`) });
      shots.push(`4a-font-picker-${theme}.png`);
      await closePage(page);
    }
    // 4b. The "Aa" beside a TextLayer: the font files by the name styles use.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await picker(page, MAIN_LABELS, 2, TEXT_LAYER_ITEMS);
      await page.screenshot({ path: join(DIR, `4b-textlayer-picker-${theme}.png`) });
      shots.push(`4b-textlayer-picker-${theme}.png`);
      await closePage(page);
    }
  }
} finally {
  if (id) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
