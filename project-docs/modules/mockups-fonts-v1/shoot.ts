// Font files in a workspace, mockups v1 (notes 102 and 103), as the drafted
// docs say (docs/workspace-files.md "Font files", docs/publishing.md). As 3b's
// did, the script opens a workspace on the dev playground and puts the
// proposals into the real page. Each state is shot light and dark.
//
//   npm run dev:stack   (the dev server and the dev API, built with build:playground:dev)
//   npx tsx project-docs/modules/mockups-fonts-v1/shoot.ts
//
// What's real: the workspace (main.pathogen, which the dev API stores), the
// tree, tabs and editor components, the editor's theme, its error marks, the
// error panel (showSections), the tree's Rename field (its hint comes from
// checkRename, as workspace-view's does), the app's toast, and <source-files>
// on the storybook page. What's made up: the font files (the dev API can't
// hold one yet), their icon, the font view, the completion list, the messages
// (new wordings, for approval), and View source's note for a font kept back.
// The sample text is set in fonts/Raleway/Raleway-Bold.ttf from this
// repository, loaded into the page; the preview draws the stored program, which
// loads Raleway 700 from Google Fonts, the same face.

import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'mockups-fonts-v1');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const FONT_FILE = join(root, 'fonts', 'Raleway', 'Raleway-Bold.ttf');
const FONT_B64 = readFileSync(FONT_FILE).toString('base64');
const FONT_KB = Math.round(statSync(FONT_FILE).size / 1024);
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// ── The program ──
// What main.pathogen says with font files (line 2 is the @font the error names).
const MAIN_SHOWN = `// A badge, set in the workspace's own font.
@font "./fonts/Raleway-Bold.ttf" 700;

define ViewBox(0, 0, 240, 90);
define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }

rect(10, 10, 220, 70);
layer('title').apply {
  text(120, 57)\`Gear Works\`
}
`;
// The same, the path being typed: completion inside the quotes.
const MAIN_TYPING = `// A badge, set in the workspace's own font.
@font "./fonts/

define ViewBox(0, 0, 240, 90);
`;
// What the dev API stores: Raleway 700 from Google Fonts, so the preview draws the same face.
const MAIN_STORED = `// A badge, set in Raleway Bold.
@font "Raleway" 700;

define ViewBox(0, 0, 240, 90);
define TextLayer('title') #{ font-family: Raleway; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }

rect(10, 10, 220, 70);
layer('title').apply {
  text(120, 57)\`Gear Works\`
}
`;

// ── Icons, in the tree's own wrapper (playground/utils/file-icons.ts) ──
const icon = (body: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
/** A font file (proposed): "Aa", a capital A and a small a. */
const FONT_ICON = icon('<path d="M3 19 8.5 5 14 19M5 14h7"/><circle cx="18" cy="16.5" r="2.5"/><path d="M20.5 14v5"/>');
const COPY_ICON = icon('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>');

// ── The proposals' words (new wordings, for approval: note 103) ──
const MISSING =
  '@font file "./fonts/Raleway-Bold.ttf" was not found (looked for fonts/Raleway-Bold.ttf). Add the font file with Upload files…, or drag it onto the tree.';
const UPLOAD_ITEMS = [
  'Raleway-Heavy.ttf is damaged or incomplete: its tables run past the end of the file.',
  "Menlo.ttc is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file.",
  'notes.ttf is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.',
  'NotoSansSC-Regular.otf: 23.4 MB, more than the 20 MB a font file can be in a workspace.',
];
// Note 103, question 2 (recommended): a rename rewrites the font-family names that say the old one too.
const RENAME_HINT = 'Updates the @font lines and font-family names in 2 files';
const KEPT_TITLE = `Raleway-Bold.ttf · ${FONT_KB} KB`;
const KEPT_DETAIL =
  'Font files stay with the workspace’s owner: many fonts’ licenses allow using them, but not handing them out. Open as new workspace leaves this file out, and its programs stop at their @font line until you add your own copy at the same path.';

/** The font view (question 3a in note 102): what the font file is, and how to use it. */
function fontViewHtml(): string {
  return `
<style>
  .fv { position: absolute; inset: 0; overflow: auto; z-index: 5; background: var(--bg-primary); color: var(--text-primary); font-family: var(--font-sans, system-ui); padding: 22px 26px 28px; display: grid; gap: 18px; align-content: start; }
  .fv-kind { font-size: 12px; color: var(--text-secondary); letter-spacing: .01em; }
  .fv-sample { border: 1px solid var(--border-color); border-radius: var(--radius-md, 8px); padding: 18px 22px 20px; background: var(--bg-secondary); overflow: hidden; }
  .fv-sample .big { font-family: 'Raleway-Bold'; font-size: 46px; line-height: 1.08; }
  .fv-sample .line { font-family: 'Raleway-Bold'; font-size: 19px; margin-top: 12px; }
  .fv-sample .chars { font-family: 'Raleway-Bold'; font-size: 15px; margin-top: 10px; color: var(--text-secondary); line-height: 1.5; }
  .fv-use { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 10px; align-items: center; }
  .fv-label { grid-column: 1 / -1; font-size: 12px; font-weight: 600; color: var(--text-secondary); margin-top: 6px; }
  .fv-code { font-family: var(--font-mono, monospace); font-size: 13px; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 6px; padding: 7px 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fv-copy { display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid var(--border-color); border-radius: 6px; background: transparent; color: var(--text-secondary); }
  .fv-copy svg { width: 15px; height: 15px; }
  .fv-note { grid-column: 1 / -1; font-size: 13px; color: var(--text-secondary); line-height: 1.45; margin: 2px 0 0; }
  .fv-note b { color: var(--text-primary); }
  .fv-note code { font-family: var(--font-mono, monospace); font-size: 12px; }
  .fv-facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 18px; font-size: 13px; margin: 0; }
  .fv-facts dt { color: var(--text-secondary); }
  .fv-facts dd { margin: 0; }
  .fv-facts a { color: var(--accent-color); text-decoration: none; }
</style>
<div class="fv" role="region" aria-label="Raleway-Bold.ttf">
  <div class="fv-kind">TrueType font · ${FONT_KB} KB · can't be edited</div>
  <div class="fv-sample" aria-label="A sample set in the font">
    <div class="big">Gear Works</div>
    <div class="line">The quick brown fox jumps over the lazy dog</div>
    <div class="chars">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 &amp;?!</div>
  </div>
  <div class="fv-use">
    <div class="fv-label">Load it</div>
    <code class="fv-code">@font "./fonts/Raleway-Bold.ttf" 700;</code>
    <button class="fv-copy" type="button" title="Copy the @font line">${COPY_ICON}</button>
    <div class="fv-label">Use it in a style</div>
    <code class="fv-code">font-family: Raleway-Bold; font-weight: 700;</code>
    <button class="fv-copy" type="button" title="Copy the style">${COPY_ICON}</button>
    <p class="fv-note">Styles name a font file by the file’s name, <b>Raleway-Bold</b>, not by the font’s own name, Raleway: <code>font-family: Raleway</code> would use Raleway from Google Fonts instead.</p>
  </div>
  <dl class="fv-facts">
    <dt>Family</dt><dd>Raleway</dd>
    <dt>Style</dt><dd>Bold, weight 700</dd>
    <dt>Characters</dt><dd>936: Latin, Cyrillic, Greek</dd>
    <dt>Version</dt><dd>4.026</dd>
    <dt>License</dt><dd><a href="#">scripts.sil.org/OFL</a></dd>
  </dl>
</div>`;
}

// ── In the page: find through shadow roots, and the mock's helpers ──
const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const MOCK = `
window.__mock = {
  // The font itself, for the font view's sample.
  async loadFont(b64) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const face = new FontFace('Raleway-Bold', bytes.buffer);
    await face.load();
    document.fonts.add(face);
  },
  // Font files in the tree: added as data files, then given their icon.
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
  setTabs(items, active, fontIcon) {
    const tabs = __find('editor-tabs');
    tabs.items = items.map((i) => ({ path: i.path, kind: i.kind, name: i.name, hint: null }));
    tabs.active = active;
    for (const i of items) {
      if (!/\\.(ttf|otf|woff2?)$/.test(i.path)) continue;
      const tab = tabs.shadowRoot.querySelector('.tab[data-path="' + i.path + '"]');
      if (tab) tab.querySelector('.icon').innerHTML = fontIcon;
    }
    __find('file-tree').active = active;
  },
  setCrumb(path) {
    const crumb = __find('app-breadcrumb').shadowRoot.querySelector('.breadcrumb-file');
    if (!crumb) return;
    const slash = path.lastIndexOf('/');
    crumb.title = path;
    crumb.innerHTML = (slash >= 0 ? '<span class="dir">' + path.slice(0, slash + 1) + '</span>' : '') + path.slice(slash + 1);
  },
  setEditor(text, cursor) {
    this.hideFontView();
    for (const old of this.editorView().dom.querySelectorAll('.mock-tip')) old.remove();
    const pane = __find('code-editor-pane');
    const cm = pane._cmModules;
    const config = { doc: text, extensions: pane._buildExtensions() };
    if (cursor !== undefined) config.selection = { anchor: cursor };
    pane._editor.setState(cm.state.EditorState.create(config));
    pane._updateEditorTheme();
  },
  // The font view, in the editor's place.
  showFontView(html) {
    const pane = __find('code-editor-pane');
    const dom = pane._editor.dom;
    const host = dom.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    dom.style.visibility = 'hidden';
    host.querySelector('.mock-fv')?.remove();
    const wrap = document.createElement('div');
    wrap.className = 'mock-fv';
    wrap.innerHTML = html;
    host.appendChild(wrap);
  },
  hideFontView() {
    const pane = __find('code-editor-pane');
    pane._editor.dom.style.visibility = '';
    pane._editor.dom.parentElement.querySelector('.mock-fv')?.remove();
  },
  editorView() {
    return __find('code-editor-pane')._editor;
  },
  mark(marks) {
    const pane = __find('code-editor-pane');
    pane._errorHighlight.setErrors(pane._editor, marks);
  },
  // A tooltip inside the editor, so the editor's theme styles it.
  tooltip(className, html, pos, place) {
    const view = this.editorView();
    for (const old of view.dom.querySelectorAll('.mock-tip')) old.remove();
    const at = view.coordsAtPos(pos);
    const tip = document.createElement('div');
    tip.className = 'cm-tooltip mock-tip ' + className;
    tip.style.position = 'fixed';
    tip.style.left = (at.left + (place.dx || 0)) + 'px';
    tip.style.top = (at.bottom + 3) + 'px';
    tip.innerHTML = html;
    view.dom.appendChild(tip);
  },
  errors(file, line, text) {
    __find('error-panel').showSections([{ heading: file, file, errors: [{ line, column: null, text, steps: [] }] }], 1);
    __find('file-tree').errors = new Map([[file, 'Line ' + line + ': ' + text]]);
  },
  clearErrors() {
    __find('error-panel').showSections([], 0);
    __find('file-tree').errors = new Map();
  },
  toast(detail) {
    document.dispatchEvent(new CustomEvent('show-toast', { detail: { duration: 600000, ...detail } }));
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
    if (await page.evaluate(expr)) return true;
    await wait(200);
  }
  return false;
}

/** The workspace, loaded and drawn, with the tree shown and the font loaded into the page. */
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
  await page.evaluate((b64: string) => (window as any).__mock.loadFont(b64), FONT_B64);
  // The breadcrumb redraws as "Ready" fades; the page settles after that.
  await wait(3500);
}

/** Close a page once its requests have finished (a page closed mid-request has crashed the dev API's Wrangler). */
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
const WITHOUT_FONTS: TreeFile[] = [{ path: 'main.pathogen', kind: 'program' }];

async function showProgram(page: Page, files: TreeFile[], text: string, cursor?: number): Promise<void> {
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.setFiles(f), files);
  await page.evaluate(
    (svg: string) =>
      (window as any).__mock.setTabs([{ path: 'main.pathogen', name: 'main', kind: 'program' }], 'main.pathogen', svg),
    FONT_ICON,
  );
  await page.evaluate(() => (window as any).__mock.setCrumb('main.pathogen'));
  await page.evaluate((t: string, c: number | undefined) => (window as any).__mock.setEditor(t, c), text, cursor);
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), files);
  await wait(300);
}

async function shot(page: Page, name: string, theme: string, files: TreeFile[] | null = WITH_FONTS): Promise<void> {
  // The tree redraws on its own now and then: its font icons go back on first.
  if (files) await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), files);
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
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
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);

      // 1a. The font view: Raleway-Bold.ttf open, in its tab.
      await page.evaluate((f: TreeFile[]) => (window as any).__mock.setFiles(f), WITH_FONTS);
      await page.evaluate(
        (svg: string) =>
          (window as any).__mock.setTabs(
            [
              { path: 'main.pathogen', name: 'main', kind: 'program' },
              { path: 'fonts/Raleway-Bold.ttf', name: 'Raleway-Bold.ttf', kind: 'data' },
            ],
            'fonts/Raleway-Bold.ttf',
            svg,
          ),
        FONT_ICON,
      );
      await page.evaluate(() => (window as any).__mock.setCrumb('fonts/Raleway-Bold.ttf'));
      await page.evaluate((html: string) => (window as any).__mock.showFontView(html), fontViewHtml());
      await wait(400);
      await shot(page, '1a-font-view', theme);

      // 1b. Completion inside @font "./fonts/: the workspace's font files.
      const cursor = MAIN_TYPING.indexOf('./fonts/') + './fonts/'.length;
      await showProgram(page, WITH_FONTS, MAIN_TYPING, cursor);
      await page.evaluate(() => (window as any).__mock.editorView().focus());
      const items = [
        { label: 'Inconsolata-Regular.ttf', detail: 'font file · 104 KB' },
        { label: 'Raleway-Bold.ttf', detail: `font file · ${FONT_KB} KB` },
      ]
        .map(
          (c, i) =>
            `<li role="option"${i === 0 ? ' aria-selected="true"' : ''}><div class="cm-completionIcon cm-completionIcon-text" aria-hidden="true"></div><span class="cm-completionLabel">${c.label}</span><span class="cm-completionDetail">${c.detail}</span></li>`,
        )
        .join('');
      await page.evaluate(
        (html: string, at: number) =>
          (window as any).__mock.tooltip(
            'cm-tooltip-autocomplete',
            `<ul role="listbox" aria-expanded="true">${html}</ul>`,
            at,
            { dx: -22 },
          ),
        items,
        cursor,
      );
      await wait(200);
      await shot(page, '1b-completion', theme);

      // 1c. The font isn't in the workspace: the CLI's error, in the workspace's words.
      await showProgram(page, WITHOUT_FONTS, MAIN_SHOWN);
      await page.evaluate((message: string) => {
        (window as any).__mock.mark([{ line: 2, column: 1, message }]);
        (window as any).__mock.errors('main.pathogen', 2, message);
      }, MISSING);
      await wait(300);
      await shot(page, '1c-missing-font', theme, WITHOUT_FONTS);
      await page.evaluate(() => (window as any).__mock.clearErrors());

      // 2a. An upload: one font added, four left out, each saying why.
      await showProgram(page, WITH_FONTS, MAIN_SHOWN);
      await page.evaluate((items2: string[]) => {
        (window as any).__mock.toast({
          type: 'success',
          title: 'Added Inconsolata-Regular.ttf to fonts/',
          message: 'Not added:',
          items: items2,
          action: { label: 'Undo' },
        });
      }, UPLOAD_ITEMS);
      await wait(500);
      await shot(page, '2a-upload-message', theme);
      await closePage(page);
    }

    // 2b. Rename… on a font file: the hint says which @font lines change.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await showProgram(page, WITH_FONTS, MAIN_SHOWN);
      await page.evaluate((hint: string) => {
        const tree = (window as any).__find('file-tree');
        tree.checkRename = () => ({ hint });
        tree._startRenaming('fonts/Raleway-Bold.ttf');
      }, RENAME_HINT);
      await wait(200);
      await page.evaluate((fontIcon: string) => {
        const tree = (window as any).__find('file-tree');
        const field = tree._field as HTMLInputElement;
        field.value = 'Raleway-Heavy';
        field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        // The tree doesn't know fonts yet: the field's row gets the font's extension and icon.
        const row = field.closest('.row') ?? field.parentElement;
        const ext = row?.querySelector('.ext');
        if (ext) ext.textContent = '.ttf';
        const i = row?.querySelector('.icon');
        if (i) i.innerHTML = fontIcon;
      }, FONT_ICON);
      await wait(300);
      await shot(page, '2b-rename-font', theme);
      await closePage(page);
    }

    // 3b. Open as new workspace, from a public page: the copy opens without its font.
    {
      const page = await newPage(theme);
      await openWorkspace(page, id);
      await showProgram(page, WITHOUT_FONTS, MAIN_SHOWN);
      await page.evaluate((message: string) => {
        (window as any).__mock.mark([{ line: 2, column: 1, message }]);
        (window as any).__mock.errors('main.pathogen', 2, message);
        (window as any).__mock.toast({
          type: 'success',
          title: 'Opened as your own workspace',
          message: 'Font files stay with their owner, so this one wasn’t copied:',
          items: ['fonts/Raleway-Bold.ttf'],
        });
      }, MISSING);
      await wait(500);
      await shot(page, '3b-copy-without-fonts', theme, WITHOUT_FONTS);
      await closePage(page);
    }

    // 3a. View source on a public page: the font listed, its contents kept back.
    {
      const page = await newPage(theme);
      await page.goto(`${PAGES_URL}/storybook/source-files`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      if (!(await poll(page, `!!customElements.get('source-files')`))) throw new Error('source-files never loaded');
      await wait(1500);
      await page.evaluate(
        async (main: string, fontIcon: string, title: string, detail: string) => {
          const find = (window as any).__find;
          const old = find('source-files');
          const holder = old?.parentElement ?? document.body;
          document.querySelectorAll('source-files').forEach((n) => n.remove());
          find('source-files')?.remove();
          const el = document.createElement('source-files') as any;
          el.files = [
            { path: 'main.pathogen', text: main, kind: 'program' },
            { path: 'fonts/Raleway-Bold.ttf', text: '', kind: 'file', unreadable: true },
            { path: 'pathogen.json', text: '{\n  "entryPoints": ["main.pathogen"]\n}\n', kind: 'project' },
          ];
          el.folders = [];
          el.main = 'main.pathogen';
          el.open = 'fonts/Raleway-Bold.ttf';
          el.style.cssText =
            'display: flex; height: 340px; width: 100%; max-width: 720px; border: 1px solid var(--border-color); border-radius: 8px; overflow: hidden;';
          holder.appendChild(el);
          await el.activate();
          const r = el.shadowRoot;
          // The font's row and header: the font icon, not a warning; plain, not "couldn't be read".
          for (const n of r.querySelectorAll('[data-path="fonts/Raleway-Bold.ttf"], .path')) {
            n.classList.remove('unreadable');
            const i = n.querySelector('.icon');
            if (i) i.innerHTML = fontIcon;
          }
          const header = r.querySelector('.path');
          if (header) header.title = 'fonts/Raleway-Bold.ttf';
          const unread = r.querySelector('.unread');
          if (unread) unread.innerHTML = `<strong>${title}</strong> <span>${detail}</span>`;
        },
        MAIN_SHOWN,
        FONT_ICON,
        KEPT_TITLE,
        KEPT_DETAIL,
      );
      await wait(500);
      await shot(page, '3a-view-source-font', theme, null);
      await closePage(page);
    }
  }
} finally {
  if (id) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
