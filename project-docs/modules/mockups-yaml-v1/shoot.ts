// YAML import, mockups v1 (note 134; the answers on notes 132 and 133; the
// docs draft in yaml-import-drafts/). As the SVG mockups did, the script opens
// a workspace on the dev playground and puts the proposals into the real page.
// Each state is shot light and dark.
//
//   npm run dev:stack   (the dev server and the dev API, built with build:website:dev)
//   npx tsx project-docs/modules/mockups-yaml-v1/shoot.ts
//
// What's real: the workspace (main.pathogen and data/gears.json, which the dev
// API stores), the compile and its drawing, the tree, tabs, editor, error
// panel and dialog components, the editor's theme and its error marks. What's
// made up: the .yaml file (the dev API can't hold one yet), YAML's colours (a
// small tokenizer of the kind JSON's is), the dialog's .yaml row, the hover
// boxes, and every message (new wordings, for approval).

import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const DIR = join(process.cwd(), 'project-docs', 'modules', 'mockups-yaml-v1');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// ── The files ──
const GEARS_YAML = `# One entry for each gear. Shared sizes first.
defaults: &defaults
  radius: 28
  teeth: 8
  colour: "#1f2a44"

gears:
  - name: drive
    x: 55
    y: 50
    radius: 40
    teeth: 12
  - name: idler
    x: 150
    y: 50
    <<: *defaults
`;
// The same, with a tab before `radius` on line 3.
const GEARS_TAB = GEARS_YAML.replace('  radius: 28', '\tradius: 28');
const GEARS_JSON = `{
  "defaults": { "radius": 28, "teeth": 8, "colour": "#1f2a44" },
  "gears": [
    { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
    { "name": "idler", "x": 150, "y": 50, "radius": 28, "teeth": 8, "colour": "#1f2a44" }
  ]
}
`;
const MAIN = (from: string): string => `// A gear train, from a settings file.
import train from "./data/gears.${from}";

define ViewBox(0, 0, 200, 100);

for (gear in train.gears) {
  star(gear.x, gear.y, gear.radius, gear.radius - 6, gear.teeth);
  circle(gear.x, gear.y, gear.radius * 0.3);
}
`;
const MAIN_LARGE = `// Parts, from a large catalogue.
import catalog from "./data/catalog.yaml";

define ViewBox(0, 0, 200, 100);

for (part in catalog.parts.slice(0, 12)) {
  circle(part.x, part.y, part.size);
}
`;

// ── The proposals' words (new wordings, for approval) ──
const TAB_MESSAGE = 'a tab indents this line. YAML indents with spaces.';
const HOVER_YAML = 'data/gears.yaml · an object with 2 keys: defaults, gears';
const HOVER_LARGE =
  'data/catalog.yaml · 3.2 MB, too large for the editor to read for hover and completion. The program reads it as usual.';

const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

// YAML's colours: a tokenizer of the kind cm-json-language.ts is, with JSON's tag names.
const YAML_LANGUAGE = `
window.__yamlLanguage = (language) => language.StreamLanguage.define({
  name: 'yaml',
  token(stream) {
    if (stream.eatSpace()) return null;
    const before = stream.string.slice(0, stream.pos);
    if (stream.peek() === '#' && (stream.pos === 0 || /\\s$/.test(before))) { stream.skipToEnd(); return 'comment'; }
    if (/^\\s*$/.test(before) && stream.match(/^-(?=\\s|$)/)) return 'punctuation';
    const lineStart = /^\\s*(-\\s+)*$/.test(before);
    if (lineStart && stream.match(/^<<(?=:)/)) return 'meta';
    if (lineStart && stream.match(/^[^\\s:#'"][^:#]*?(?=:(\\s|$))/)) return 'propertyName';
    if (stream.match(/^:(?=\\s|$)/)) return 'punctuation';
    if (stream.match(/^"(?:[^"\\\\]|\\\\.)*"?/) || stream.match(/^'(?:[^']|'')*'?/)) return 'string';
    if (stream.match(/^[&*][^\\s,\\[\\]{}]+/)) return 'meta';
    if (stream.match(/^[\\[\\]{},]/)) return 'punctuation';
    if (stream.match(/^-?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][-+]?\\d+)?(?=\\s|$|[,\\]}])/)) return 'number';
    if (stream.match(/^(?:true|false|True|False|TRUE|FALSE)(?=\\s|$|[,\\]}])/)) return 'bool';
    if (stream.match(/^(?:null|Null|NULL|~)(?=\\s|$|[,\\]}])/)) return 'null';
    stream.match(/^[^#,\\[\\]{}]*?(?=\\s#|$|[,\\]}])/) || stream.next();
    return 'string';
  },
});
`;

const MOCK = `
window.__mock = {
  pane() { return __find('code-editor-pane'); },
  setFiles(files) {
    const tree = __find('file-tree');
    tree.files = files.map((f) => ({ path: f.path, kind: f.kind }));
  },
  setTabs(items, active) {
    const tabs = __find('editor-tabs');
    tabs.items = items.map((i) => ({ path: i.path, kind: i.kind, name: i.name, hint: null }));
    tabs.active = active;
    __find('file-tree').active = active;
  },
  setCrumb(path) {
    const crumb = __find('app-breadcrumb').shadowRoot.querySelector('.breadcrumb-file');
    if (!crumb) return;
    const slash = path.lastIndexOf('/');
    crumb.title = path;
    crumb.innerHTML = (slash >= 0 ? '<span class="dir">' + path.slice(0, slash + 1) + '</span>' : '') + path.slice(slash + 1);
  },
  // A YAML file in the editor, as a data file is shown: line numbers, the theme, YAML's colours, the marks.
  showYaml(text) {
    const pane = this.pane();
    const { state, view, language } = pane._cmModules;
    this.clearTips();
    const extensions = [
      view.lineNumbers(),
      view.highlightActiveLineGutter(),
      view.highlightSpecialChars(),
      view.drawSelection(),
      view.highlightActiveLine(),
      pane._themeCompartment.of(pane._getThemeExtensions()),
      window.__yamlLanguage(language),
      ...pane._errorHighlight.extension,
      view.EditorView.lineWrapping,
    ];
    pane._editor.setState(state.EditorState.create({ doc: text, extensions }));
    pane._updateEditorTheme();
  },
  // A program in the editor, with the pane's own extensions.
  showProgram(text) {
    const pane = this.pane();
    const cm = pane._cmModules;
    this.clearTips();
    pane._editor.setState(cm.state.EditorState.create({ doc: text, extensions: pane._buildExtensions() }));
    pane._updateEditorTheme();
  },
  mark(marks) {
    const pane = this.pane();
    pane._errorHighlight.setErrors(pane._editor, marks);
  },
  clearTips() {
    for (const old of this.pane()._editor.dom.querySelectorAll('.mock-tip')) old.remove();
  },
  // The editor's hover box, above a place in the text, kept inside the editor.
  hover(pos, text) {
    const view = this.pane()._editor;
    this.clearTips();
    const at = view.coordsAtPos(pos);
    const tip = document.createElement('div');
    tip.className = 'cm-tooltip cm-tooltip-hover cm-tooltip-above mock-tip';
    tip.style.position = 'fixed';
    const inner = document.createElement('div');
    inner.className = 'cm-hover-tooltip';
    inner.textContent = text;
    tip.appendChild(inner);
    view.dom.appendChild(tip);
    const box = tip.getBoundingClientRect();
    const edge = view.dom.getBoundingClientRect().right - 8;
    tip.style.left = Math.min(at.left, edge - box.width) + 'px';
    tip.style.top = (at.top - box.height - 4) + 'px';
  },
  errors(file, line, text, from) {
    __find('error-panel').showSections([{ heading: file, file, errors: [{ line, column: 1, text, steps: [{ kind: 'imported from', file: from, line: 2 }] }] }], 1);
    __find('workspace-view')._placeErrorPanel();
    __find('file-tree').errors = new Map([[file, 'Line ' + line + ': ' + text]]);
  },
  clearErrors() {
    __find('error-panel').showSections([], 0);
    __find('file-tree').errors = new Map();
  },
};
`;

const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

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

const errors: string[] = [];
const shots: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });

async function newPage(theme: string): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860, deviceScaleFactor: 1 });
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => {
    if (page.url() !== 'about:blank') errors.push(`${theme}: ${String(e)}`);
  });
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  await page.evaluateOnNewDocument(FIND);
  await page.evaluateOnNewDocument(YAML_LANGUAGE);
  await page.evaluateOnNewDocument(MOCK);
  await page.evaluateOnNewDocument(
    `try { localStorage.setItem('pathogen-lang:userId', ${JSON.stringify(ownerId)}); localStorage.setItem('pathogen-theme', ${JSON.stringify(theme)}); } catch (e) {}`,
  );
  return page;
}

async function poll(page: Page, expr: string, tries = 150): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (await page.evaluate(expr).catch(() => false)) return true;
    await pause(200);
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
  await poll(page, `!!window.__find('file-tree')?.shadowRoot?.querySelector('[data-path="main.pathogen"]')`);
  // The breadcrumb redraws as "Ready" fades; the page settles after that.
  await pause(3500);
}

async function closePage(page: Page): Promise<void> {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => {});
  await page.goto('about:blank').catch(() => {});
  await page.close();
}

async function shot(page: Page, name: string, theme: string): Promise<void> {
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

const FILES = [
  { path: 'main.pathogen', kind: 'program' },
  { path: 'data/gears.yaml', kind: 'data' },
];

async function asYamlWorkspace(page: Page, active: string): Promise<void> {
  await page.evaluate((files) => (window as any).__mock.setFiles(files), FILES);
  await page.evaluate(
    (a: string) =>
      (window as any).__mock.setTabs(
        [
          { path: 'main.pathogen', name: 'main', kind: 'program' },
          { path: 'data/gears.yaml', name: 'gears.yaml', kind: 'data' },
        ],
        a,
      ),
    active,
  );
  await page.evaluate((a: string) => (window as any).__mock.setCrumb(a), active);
}

const made: string[] = [];
try {
  const gears = await api('POST', '/workspace', {
    name: 'Gear train',
    files: { 'main.pathogen': { text: MAIN('json') }, 'data/gears.json': { text: GEARS_JSON } },
    entryPoints: ['main.pathogen'],
  });
  made.push(gears.id as string);

  for (const theme of ['light', 'dark']) {
    const page = await newPage(theme);
    await openWorkspace(page, gears.id as string);

    // 1a. A YAML file open in the editor: its colours, its tab, the braces icon.
    await asYamlWorkspace(page, 'data/gears.yaml');
    await page.evaluate((t: string) => (window as any).__mock.showYaml(t), GEARS_YAML);
    await pause(400);
    await shot(page, '1a-yaml-file', theme);

    // 1b. The program, and hover on the imported name.
    await asYamlWorkspace(page, 'main.pathogen');
    const program = MAIN('yaml');
    await page.evaluate((t: string) => (window as any).__mock.showProgram(t), program);
    await page.evaluate(
      (pos: number, text: string) => (window as any).__mock.hover(pos, text),
      program.indexOf('train from'),
      HOVER_YAML,
    );
    await pause(300);
    await shot(page, '1b-hover', theme);

    // 2a. A mistake in the YAML file: marked as you type, and the program's error panel.
    await asYamlWorkspace(page, 'data/gears.yaml');
    await page.evaluate((t: string) => (window as any).__mock.showYaml(t), GEARS_TAB);
    await page.evaluate(
      (message: string) => {
        (window as any).__mock.mark([{ line: 3, column: 1, severity: 'error', message }]);
        (window as any).__mock.errors('data/gears.yaml', 3, message, 'main.pathogen');
      },
      TAB_MESSAGE,
    );
    await pause(400);
    await shot(page, '2a-mistake', theme);
    await page.evaluate(() => (window as any).__mock.clearErrors());

    // 3a. New data file…, the extension list with .yaml.
    await page.evaluate(async () => {
      const mod = await import('/components/shared/new-data-file-dialog.js');
      const types = mod.DATA_FILE_TYPES as { extension: string; holds: string }[];
      if (!types.some((t) => t.extension === '.yaml')) {
        types.splice(4, 0, { extension: '.yaml', holds: 'YAML: settings and lists, written for people' });
      }
    });
    await page.evaluate(() =>
      (window as any).__find('workspace-view').shadowRoot.dispatchEvent(
        new CustomEvent('new-data-file', { detail: { folder: 'data' }, bubbles: true, composed: true }),
      ),
    );
    await poll(page, `!!window.__find('new-data-file-dialog')?.shadowRoot?.querySelector('input')`);
    await page.evaluate(() => {
      const dialog = (window as any).__find('new-data-file-dialog');
      const input = dialog.shadowRoot.querySelector('input');
      input.value = 'settings';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      dialog.shadowRoot.querySelector('.ext-button').click();
    });
    await pause(400);
    await shot(page, '3a-new-data-file-list', theme);
    // 3b. .yaml chosen.
    await page.evaluate(() => {
      const dialog = (window as any).__find('new-data-file-dialog');
      const root = dialog.shadowRoot;
      (root.querySelector('[data-extension=".yaml"]') as HTMLElement).click();
      // The check would refuse .yaml until it's built: its line, as it will read.
      const hint = root.querySelector('.hint') as HTMLElement;
      hint.textContent = 'Adds data/settings.yaml';
      hint.classList.remove('problem');
      root.querySelector('.compound')?.classList.remove('problem');
      (root.querySelector('.confirm') as HTMLButtonElement).disabled = false;
    });
    await pause(300);
    await shot(page, '3b-new-data-file-yaml', theme);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await pause(300);

    // 4a. A large YAML file: hover says the editor doesn't read it.
    await page.evaluate(
      (files) => (window as any).__mock.setFiles(files),
      [
        { path: 'main.pathogen', kind: 'program' },
        { path: 'data/catalog.yaml', kind: 'data' },
      ],
    );
    await page.evaluate(() =>
      (window as any).__mock.setTabs([{ path: 'main.pathogen', name: 'main', kind: 'program' }], 'main.pathogen'),
    );
    await page.evaluate(() => (window as any).__mock.setCrumb('main.pathogen'));
    await page.evaluate((t: string) => (window as any).__mock.showProgram(t), MAIN_LARGE);
    await page.evaluate(() => (window as any).__mock.pane()._editor.focus());
    await page.evaluate(
      (pos: number, text: string) => (window as any).__mock.hover(pos, text),
      MAIN_LARGE.indexOf('catalog from'),
      HOVER_LARGE,
    );
    await pause(300);
    await shot(page, '4a-large-file-hover', theme);
    await closePage(page);
  }
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
