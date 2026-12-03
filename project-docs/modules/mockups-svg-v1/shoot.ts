// SVG import, mockups v1 (note 116 and its answers; the drafted docs in
// svg-import-drafts/). As the font mockups did, the script opens a workspace
// on the dev playground and puts the proposals into the real page. Each state
// is shot light and dark.
//
//   npm run dev:stack   (the dev server and the dev API, built with build:website:dev)
//   npx tsx project-docs/modules/mockups-svg-v1/shoot.ts
//
// What's real: the workspace (main.pathogen, which the dev API stores), the
// tree, tabs and editor components, the editor's theme, its error marks, the
// error panel, and the app's toast. What's made up: the .svg file (the dev API
// can't hold one yet), its icon, the SVG view, the completion list, the hover,
// and every message (new wordings, for approval). The preview draws the stored
// program, which draws the same plate by hand.

import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'mockups-svg-v1');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// ── The file ──
const PLATE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" fill="none" stroke="#1f2a44" stroke-width="1" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
    <circle class="hole" cx="176" cy="14" r="4"/>
    <circle class="hole" cx="14" cy="86" r="4"/>
    <circle class="hole" cx="176" cy="86" r="4"/>
  </g>
  <g id="logo" transform="translate(105 60)">
    <path id="mark" fill="#e4572e" d="M0-26 7-9 26-9 11 3 17 22 0 11-17 22-11 3-26-9-7-9Z"/>
    <circle id="hub" fill="#fff" r="4"/>
  </g>
</svg>
`;
const PLATE_BYTES = Buffer.byteLength(PLATE_SVG);
const PLATE_SIZE = PLATE_BYTES < 1024 ? `${PLATE_BYTES} B` : `${(PLATE_BYTES / 1024).toFixed(1)} KB`;
const PLATE_B64 = Buffer.from(PLATE_SVG).toString('base64');

// ── The program ──
const MAIN_SHOWN = `// A mounting plate, drawn in another tool.
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

let outline = plate.querySelector("#outline").toPathBlock();
outline.drawTo(0, 0);
outline.offset(-3).drawTo(0, 0);

for (hole in plate.querySelectorAll(".hole")) {
  hole.toPathBlock().drawTo(0, 0);
}
`;
// The selector being typed: completion inside the quotes.
const MAIN_TYPING = `// A mounting plate, drawn in another tool.
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

let outline = plate.querySelector("#
`;
// An id the file doesn't have.
const MAIN_TYPO = MAIN_SHOWN.replace('"#outline"', '"#outlne"');
// What the dev API stores: the same plate, drawn by hand, so the preview shows it.
const MAIN_STORED = `// A mounting plate.
define ViewBox(0, 0, 210, 120);

roundRect(10, 10, 190, 100, 8);
roundRect(13, 13, 184, 94, 5);
circle(24, 24, 4);
circle(186, 24, 4);
circle(24, 96, 4);
circle(186, 96, 4);
`;

// ── Icons, in the tree's own wrapper (playground/utils/file-icons.ts) ──
const icon = (body: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
/** An SVG file (proposed): a curve between two points, with a handle. */
const SVG_ICON = icon(
  '<path d="M5 18C5 8 19 16 19 6"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="6" r="1.8"/><path d="M5 18V11" stroke-width="1.4"/>',
);
const COPY_ICON = icon('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>');

// ── The proposals' words (new wordings, for approval) ──
const NO_MATCH =
  'querySelector("#outlne") matched nothing in art/plate.svg, so there\'s no element to read. Did you mean #outline?';
const UPLOAD_ITEMS = [
  'notes.svg isn’t an SVG file: its first element is <html>, not <svg>.',
  'map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.',
];
const HOVER = 'art/plate.svg · viewBox 0 0 210 120 · 7 shapes · ids: cuts, outline, logo, mark, hub';

const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The file's text, coloured as XML, with line numbers. */
function sourceHtml(): string {
  return PLATE_SVG.trimEnd()
    .split('\n')
    .map((line, i) => {
      // One pass over the line's tokens, so no colouring touches another's markup.
      const coloured = line.replace(
        /(<\/?)([A-Za-z?][\w:-]*)|([\w:-]+)(=)("[^"]*")|[<>&]/g,
        (all: string, open?: string, tag?: string, attr?: string, eq?: string, str?: string) => {
          if (tag !== undefined) return `${escapeHtml(open ?? '')}<span class="sv-tag">${tag}</span>`;
          if (attr !== undefined) return `<span class="sv-attr">${attr}</span>${eq}<span class="sv-str">${escapeHtml(str ?? '')}</span>`;
          return escapeHtml(all);
        },
      );
      return `<div class="sv-line"><span class="sv-no">${i + 1}</span><span class="sv-text">${coloured}</span></div>`;
    })
    .join('');
}

const chip = (selector: string, note: string): string =>
  `<button class="sv-chip" type="button" title="Copy ${selector}"><code>${selector}</code><span>${note}</span></button>`;

/** The SVG view (question 4c in note 116): the picture and what to query above the file's text, read-only. */
function svgViewHtml(): string {
  return `
<style>
  .sv { position: absolute; inset: 0; overflow: auto; z-index: 5; background: var(--bg-primary); color: var(--text-primary); font-family: var(--font-sans, system-ui); padding: 20px 24px 26px; display: grid; gap: 16px; align-content: start; }
  .sv-kind { font-size: 12px; color: var(--text-secondary); letter-spacing: .01em; }
  .sv-top { display: grid; grid-template-columns: minmax(0, 280px) minmax(0, 1fr); gap: 20px; align-items: center; }
  .sv-picture { border: 1px solid var(--border-color); border-radius: var(--radius-md, 8px); padding: 12px; background-color: #fff; background-image: linear-gradient(45deg, #f1f1f1 25%, transparent 25%, transparent 75%, #f1f1f1 75%), linear-gradient(45deg, #f1f1f1 25%, transparent 25%, transparent 75%, #f1f1f1 75%); background-size: 16px 16px; background-position: 0 0, 8px 8px; }
  .sv-picture img { display: block; width: 100%; height: auto; }
  .sv-facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 18px; font-size: 13px; margin: 0; }
  .sv-facts dt { color: var(--text-secondary); }
  .sv-facts dd { margin: 0; }
  .sv-use { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 10px; align-items: center; }
  .sv-label { grid-column: 1 / -1; font-size: 12px; font-weight: 600; color: var(--text-secondary); }
  .sv-code { font-family: var(--font-mono, monospace); font-size: 13px; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 6px; padding: 7px 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sv-copy { display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid var(--border-color); border-radius: 6px; background: transparent; color: var(--text-secondary); }
  .sv-copy svg { width: 15px; height: 15px; }
  .sv-find { display: grid; gap: 8px; }
  .sv-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .sv-chip { display: inline-flex; align-items: baseline; gap: 7px; border: 1px solid var(--border-color); border-radius: 999px; background: var(--bg-secondary); color: var(--text-primary); padding: 4px 11px; font: inherit; font-size: 12px; }
  .sv-chip code { font-family: var(--font-mono, monospace); font-size: 12.5px; }
  .sv-chip span { color: var(--text-secondary); }
  .sv-note { font-size: 13px; color: var(--text-secondary); line-height: 1.45; margin: 0; }
  .sv-source { border: 1px solid var(--border-color); border-radius: var(--radius-md, 8px); background: var(--bg-secondary); overflow: auto; padding: 10px 0; font-family: var(--font-mono, monospace); font-size: 12.5px; line-height: 1.55; }
  .sv-line { display: grid; grid-template-columns: 38px max-content; white-space: pre; }
  .sv-text { padding-right: 14px; }
  .sv-no { color: var(--text-secondary); opacity: .7; text-align: right; padding-right: 12px; user-select: none; }
  .sv-tag { color: var(--accent-color); }
  .sv-attr { color: var(--text-secondary); }
</style>
<div class="sv" role="region" aria-label="plate.svg">
  <div class="sv-kind">SVG file · ${PLATE_SIZE} · can’t be edited here</div>
  <div class="sv-top">
    <div class="sv-picture" aria-label="The file, as a picture"><img alt="" src="data:image/svg+xml;base64,${PLATE_B64}"></div>
    <div>
      <dl class="sv-facts">
        <dt>Size</dt><dd>210mm × 120mm</dd>
        <dt>viewBox</dt><dd>0 0 210 120</dd>
        <dt>Shapes</dt><dd>7: 1 rect, 5 circles, 1 path</dd>
      </dl>
    </div>
  </div>
  <div class="sv-use">
    <div class="sv-label">Import it</div>
    <code class="sv-code">import plate from "./art/plate.svg";</code>
    <button class="sv-copy" type="button" title="Copy the import line">${COPY_ICON}</button>
  </div>
  <div class="sv-find">
    <div class="sv-label">Find its elements</div>
    <div class="sv-chips">
      ${chip('#cuts', 'group · 5 shapes')}
      ${chip('#outline', 'rect')}
      ${chip('#logo', 'group · 2 shapes')}
      ${chip('#mark', 'path')}
      ${chip('#hub', 'circle')}
      ${chip('.hole', '4 circles')}
    </div>
    <p class="sv-note">Each is a selector for <code>plate.querySelector("…")</code>. Click one to copy it.</p>
  </div>
  <div class="sv-find">
    <div class="sv-label">The file</div>
    <div class="sv-source" aria-label="The file's text, read-only">${sourceHtml()}</div>
  </div>
</div>`;
}

// ── In the page: find through shadow roots, and the mock's helpers ──
const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const MOCK = `
window.__mock = {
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
  setTabs(items, active, svgIcon) {
    const tabs = __find('editor-tabs');
    tabs.items = items.map((i) => ({ path: i.path, kind: i.kind, name: i.name, hint: null }));
    tabs.active = active;
    for (const i of items) {
      if (!/\\.svg$/.test(i.path)) continue;
      const tab = tabs.shadowRoot.querySelector('.tab[data-path="' + i.path + '"]');
      if (tab) tab.querySelector('.icon').innerHTML = svgIcon;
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
    this.hideView();
    for (const old of this.editorView().dom.querySelectorAll('.mock-tip')) old.remove();
    const pane = __find('code-editor-pane');
    const cm = pane._cmModules;
    const config = { doc: text, extensions: pane._buildExtensions() };
    if (cursor !== undefined) config.selection = { anchor: cursor };
    pane._editor.setState(cm.state.EditorState.create(config));
    pane._updateEditorTheme();
  },
  // The SVG view, in the editor's place.
  showView(html) {
    const pane = __find('code-editor-pane');
    const dom = pane._editor.dom;
    const host = dom.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    dom.style.visibility = 'hidden';
    host.querySelector('.mock-view')?.remove();
    const wrap = document.createElement('div');
    wrap.className = 'mock-view';
    wrap.innerHTML = html;
    host.appendChild(wrap);
  },
  hideView() {
    const pane = __find('code-editor-pane');
    pane._editor.dom.style.visibility = '';
    pane._editor.dom.parentElement.querySelector('.mock-view')?.remove();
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

/** The workspace, loaded and drawn, with the tree shown. */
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
const FILES: TreeFile[] = [
  { path: 'main.pathogen', kind: 'program' },
  { path: 'art/plate.svg', kind: 'data', icon: SVG_ICON },
];

async function showProgram(page: Page, text: string, cursor?: number): Promise<void> {
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.setFiles(f), FILES);
  await page.evaluate(
    (svg: string) =>
      (window as any).__mock.setTabs([{ path: 'main.pathogen', name: 'main', kind: 'program' }], 'main.pathogen', svg),
    SVG_ICON,
  );
  await page.evaluate(() => (window as any).__mock.setCrumb('main.pathogen'));
  await page.evaluate((t: string, c: number | undefined) => (window as any).__mock.setEditor(t, c), text, cursor);
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), FILES);
  await wait(300);
}

async function shot(page: Page, name: string, theme: string): Promise<void> {
  // The tree redraws on its own now and then: its SVG icon goes back on first.
  await page.evaluate((f: TreeFile[]) => (window as any).__mock.patchTree(f), FILES);
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

const completionList = (items: { label: string; detail: string }[]): string =>
  `<ul role="listbox" aria-expanded="true">${items
    .map(
      (c, i) =>
        `<li role="option"${i === 0 ? ' aria-selected="true"' : ''}><div class="cm-completionIcon cm-completionIcon-text" aria-hidden="true"></div><span class="cm-completionLabel">${c.label}</span><span class="cm-completionDetail">${c.detail}</span></li>`,
    )
    .join('')}</ul>`;

const errors: string[] = [];
const shots: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });
let id = '';
try {
  const created = await api('POST', '/workspace', {
    name: 'Mounting plate',
    files: { 'main.pathogen': { text: MAIN_STORED } },
    entryPoints: ['main.pathogen'],
  });
  id = created.id as string;

  for (const theme of ['light', 'dark']) {
    const page = await newPage(theme);
    await openWorkspace(page, id);

    // 1a. The SVG view: art/plate.svg open, in its tab.
    await page.evaluate((f: TreeFile[]) => (window as any).__mock.setFiles(f), FILES);
    await page.evaluate(
      (svg: string) =>
        (window as any).__mock.setTabs(
          [
            { path: 'main.pathogen', name: 'main', kind: 'program' },
            { path: 'art/plate.svg', name: 'plate.svg', kind: 'data' },
          ],
          'art/plate.svg',
          svg,
        ),
      SVG_ICON,
    );
    await page.evaluate(() => (window as any).__mock.setCrumb('art/plate.svg'));
    await page.evaluate((html: string) => (window as any).__mock.showView(html), svgViewHtml());
    await wait(500);
    await shot(page, '1a-svg-view', theme);

    // 2a. Completion inside querySelector("#: the file's ids and classes.
    const cursor = MAIN_TYPING.indexOf('"#') + 2;
    await showProgram(page, MAIN_TYPING, cursor);
    await page.evaluate(() => (window as any).__mock.editorView().focus());
    await page.evaluate(
      (html: string, at: number) =>
        (window as any).__mock.tooltip('cm-tooltip-autocomplete', html, at, { dx: -30 }),
      completionList([
        { label: '#cuts', detail: 'group · 5 shapes' },
        { label: '#outline', detail: 'rect' },
        { label: '#logo', detail: 'group · 2 shapes' },
        { label: '#mark', detail: 'path' },
        { label: '#hub', detail: 'circle' },
      ]),
      cursor,
    );
    await wait(200);
    await shot(page, '2a-selector-completion', theme);

    // 2b. Hover on the imported name.
    await showProgram(page, MAIN_SHOWN);
    const nameAt = MAIN_SHOWN.indexOf('plate.querySelector');
    await page.evaluate(
      (text: string, at: number) =>
        (window as any).__mock.tooltip(
          'cm-tooltip-hover',
          `<div style="padding: 6px 10px; font-size: 13px; max-width: 520px;">${text}</div>`,
          at,
          {},
        ),
      HOVER,
      nameAt,
    );
    await wait(200);
    await shot(page, '2b-hover', theme);

    // 2c. A selector that matches nothing.
    await showProgram(page, MAIN_TYPO);
    await page.evaluate((message: string) => {
      (window as any).__mock.mark([{ line: 6, column: 36, message }]);
      (window as any).__mock.errors('main.pathogen', 6, message);
    }, NO_MATCH);
    await wait(300);
    await shot(page, '2c-no-match', theme);
    await page.evaluate(() => (window as any).__mock.clearErrors());

    // 3a. An upload: one SVG file added, two left out, each saying why.
    await showProgram(page, MAIN_SHOWN);
    await page.evaluate((items: string[]) => {
      (window as any).__mock.toast({
        type: 'success',
        title: 'Added plate.svg to art/',
        message: 'Not added:',
        items,
        action: { label: 'Undo' },
      });
    }, UPLOAD_ITEMS);
    await wait(500);
    await shot(page, '3a-upload-message', theme);
    await closePage(page);
  }
} finally {
  if (id) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
