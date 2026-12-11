// YAML import, step 5: the real playground beside mockups v1
// (project-docs/modules/mockups-yaml-v1/), light and dark. Nothing is mocked:
// the workspace holds data/gears.yaml through the dev API, and every colour,
// hover, mark, panel and dialog is the page's own. It also checks what the
// screens should show, and prints each check.
//
//   npm run dev:stack   (built with build:website:dev)
//   npx tsx project-docs/modules/verify/yaml-import/step5-shoot.ts
//
// Screens, named as the mockups':
//   1a  a YAML file in the editor: its colours, its tab and the braces icon
//   1b  the program, and hover on the imported name
//   2a  a tab in the YAML file: the mark as you type, and the program's error panel
//   3a  New data file…'s list, in the user's order, with .yaml
//   3b  .yaml chosen; 3c  after Create: the new file, empty, open
//   4a  a large YAML file: hover gives its size
//   5a  (no mockup) the snapshot's page: the read-only viewer shows the YAML file in its colours

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const DIR = join(process.cwd(), 'project-docs', 'modules', 'verify', 'yaml-import', 'step5-screens');
mkdirSync(DIR, { recursive: true });
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');
const pause = async (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

// The mockups' files.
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
const MAIN = `// A gear train, from a settings file.
import train from "./data/gears.yaml";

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
function catalogOf(bytes: number): string {
  const parts = ['parts:\n'];
  let size = parts[0].length;
  for (let i = 0; size < bytes; i++) {
    const part = `  - name: part-${i}\n    x: ${10 + ((i * 17) % 180)}\n    y: ${10 + ((i * 7) % 80)}\n    size: ${3 + (i % 6)}\n`;
    parts.push(part);
    size += part.length;
  }
  return parts.join('');
}

const d1 = (sql: string): string =>
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql, '--json'],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  ).toString();
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `yaml5-${tag}`, token: `yaml5-${randomUUID()}`, handle: `yaml5${tag}` };

async function api(method: string, path: string, body?: unknown, signedIn = false): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Connection: 'close',
      ...(signedIn ? { Cookie: `pathogen_session=${OWNER.token}` } : { 'X-User-Id': ownerId }),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;
// The snapshot made, caught as the page posts it.
const CATCH_SNAPSHOT = `window.__made = [];
  const fetch0 = window.fetch;
  window.fetch = async (url, init) => {
    const res = await fetch0(url, init);
    if (String(url).endsWith('/snapshots') && init?.method === 'POST') {
      const one = (await res.clone().json().catch(() => null))?.snapshot?.id;
      if (one) window.__made.push(one);
    }
    return res;
  };`;

const checks: string[] = [];
let failed = 0;
function check(what: string, ok: boolean, detail?: unknown): void {
  if (!ok) failed += 1;
  const line = `${ok ? 'PASS' : 'FAIL'} ${what}${ok || detail === undefined ? '' : ` — ${JSON.stringify(detail).slice(0, 400)}`}`;
  checks.push(line);
  console.log(line);
}

const errors: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });

async function newPage(theme: string, context: { newPage: () => Promise<Page> } = browser): Promise<Page> {
  const page = await context.newPage();
  await page.setViewport({ width: 1320, height: 860, deviceScaleFactor: 1 });
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => {
    if (page.url() !== 'about:blank') errors.push(`${theme}: ${String(e)}`);
  });
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  await page.evaluateOnNewDocument(FIND);
  await page.evaluateOnNewDocument(CATCH_SNAPSHOT);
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
  if (!(await poll(page, `!!window.__find('app-breadcrumb')?.shadowRoot?.querySelector('#files-toggle')`, 300))) {
    await page.screenshot({ path: join(process.cwd(), 'tmp', 'yaml', 'open-debug.png') });
    throw new Error(`the breadcrumb's Files button never showed for ${id}`);
  }
  const open = await page.evaluate(
    `window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').getAttribute('aria-pressed') === 'true'`,
  );
  if (!open) await page.evaluate(`window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').click()`);
  await poll(page, `!!window.__find('file-tree')?.shadowRoot?.querySelector('[data-path="main.pathogen"]')`);
  await poll(page, `!!window.__find('svg-preview-pane')?.shadowRoot?.querySelector('path')`);
  // The breadcrumb redraws as "Ready" fades; the page settles after that.
  await pause(3500);
}

async function openFile(page: Page, path: string): Promise<void> {
  await page.evaluate(
    (p: string) => (window as any).__find('file-tree').shadowRoot.querySelector(`[data-path="${p}"]`).click(),
    path,
  );
  await poll(page, `window.__find('code-editor-pane')?._path === ${JSON.stringify(path)} || window.__find('code-editor-pane')?.getAttribute('data-path') === ${JSON.stringify(path)} || window.__find('code-editor-pane')?._editor?.state.doc.toString().length > 0`, 20);
  await pause(1200);
}

/** Hover the real mouse over `pos` in the editor; resolves to the tooltip's text. */
async function hoverAt(page: Page, pos: number): Promise<string> {
  const at = (await page.evaluate((p: number) => {
    const editor = (window as any).__find('code-editor-pane')._editor;
    const c = editor.coordsAtPos(p);
    return { x: (c.left + c.right) / 2 + 3, y: (c.top + c.bottom) / 2 };
  }, pos)) as { x: number; y: number };
  await page.mouse.move(at.x - 40, at.y + 30);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  await poll(page, `!!window.__find('.cm-tooltip-hover')`, 30);
  await pause(300);
  return (await page.evaluate(`window.__find('.cm-tooltip-hover')?.textContent ?? ''`)) as string;
}

/** The highlighted spans on an editor line: text and colour, as drawn. */
async function lineColours(page: Page, root: string, line: number): Promise<string[]> {
  return (await page.evaluate(
    (r: string, n: number) => {
      const view = eval(r);
      const lines = [...view.querySelectorAll('.cm-line')] as HTMLElement[];
      const el = lines[n - 1];
      if (!el) return [];
      return [...el.querySelectorAll('span')].map((s) => `${s.textContent}=${getComputedStyle(s).color}`);
    },
    root,
    line,
  )) as string[];
}

const shots: string[] = [];
async function shot(page: Page, name: string, theme: string): Promise<void> {
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

const made: string[] = [];
const ownedIds: string[] = [];
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'YAML step 5', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
try {
  const large = await api('POST', '/workspace', {
    name: 'Parts catalogue',
    files: { 'main.pathogen': { text: MAIN_LARGE }, 'data/catalog.yaml': { text: catalogOf(3_300_000) } },
    entryPoints: ['main.pathogen'],
  });
  made.push(large.id as string);

  for (const theme of ['light', 'dark']) {
    // A workspace for each theme: New data file… adds settings.yaml to it.
    const gears = await api('POST', '/workspace', {
      name: 'Gear train',
      files: { 'main.pathogen': { text: MAIN }, 'data/gears.yaml': { text: GEARS_YAML } },
      entryPoints: ['main.pathogen'],
    });
    made.push(gears.id as string);
    const page = await newPage(theme);
    await openWorkspace(page, gears.id as string);
    const limit = await page.evaluate('window.PathogenLang.PAGE_YAML_READ_LIMIT');
    check(`${theme}: the served library's page limit is 200,000 bytes`, limit === 200_000, limit);
    const drawn = (await page.evaluate(
      `window.__find('svg-preview-pane').shadowRoot.querySelectorAll('path').length`,
    )) as number;
    check(`${theme}: the program draws from the YAML file`, drawn >= 1, drawn);

    // 1a.
    await openFile(page, 'data/gears.yaml');
    const text = (await page.evaluate(`window.__find('code-editor-pane')._editor.state.doc.toString()`)) as string;
    check(`${theme}: data/gears.yaml opens in the editor`, text === GEARS_YAML, text.slice(0, 80));
    const EDITOR = `window.__find('code-editor-pane').shadowRoot`;
    // Keys are drawn plain, as the mockup's (and JSON's in the editor): only coloured tokens get a span.
    const line1 = await lineColours(page, EDITOR, 1);
    const line2 = await lineColours(page, EDITOR, 2);
    const line3 = await lineColours(page, EDITOR, 3);
    const line5 = await lineColours(page, EDITOR, 5);
    const line16 = await lineColours(page, EDITOR, 16);
    const colourOf = (spans: string[], text: string): string | undefined =>
      spans.find((span) => span.startsWith(`${text}=`))?.split('=')[1];
    const coloured = [
      colourOf(line1, '# One entry for each gear. Shared sizes first.'),
      colourOf(line3, '28'),
      colourOf(line5, '"#1f2a44"'),
      colourOf(line2, '&defaults'),
    ];
    // The dark theme draws a comment and an anchor (the meta tag) in one grey, as mockups v1 did.
    check(
      `${theme}: YAML's colours — a comment, a number and a string each its own, an anchor apart from values; \`<<\` and an alias as the anchor`,
      coloured.every(Boolean) &&
        new Set(coloured.slice(0, 3)).size === 3 &&
        coloured[3] !== coloured[1] &&
        coloured[3] !== coloured[2] &&
        colourOf(line16, '<<') === coloured[3] &&
        colourOf(line16, '*defaults') === coloured[3],
      { line1, line2, line3, line5, line16 },
    );
    await shot(page, '1a-yaml-file', theme);

    // Enter after `gears:` indents two spaces; Tab indents with spaces.
    const indent = (await page.evaluate(`(() => {
      const editor = window.__find('code-editor-pane')._editor;
      editor.focus();
      return true;
    })()`)) as boolean;
    if (indent) {
      await page.evaluate(`(() => { const e = window.__find('code-editor-pane')._editor; const line = e.state.doc.line(7); e.dispatch({ selection: { anchor: line.to } }); })()`);
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      const after = (await page.evaluate(`window.__find('code-editor-pane')._editor.state.doc.line(8).text`)) as string;
      check(`${theme}: Enter after "gears:" indents two spaces, and Tab adds spaces, never a tab`, after === '    ', JSON.stringify(after));
      await page.keyboard.down('Meta');
      await page.keyboard.press('z');
      await page.keyboard.up('Meta');
      await page.keyboard.down('Meta');
      await page.keyboard.press('z');
      await page.keyboard.up('Meta');
      await pause(400);
      const undone = (await page.evaluate(`window.__find('code-editor-pane')._editor.state.doc.toString()`)) as string;
      check(`${theme}: undone, the file is as it was`, undone === GEARS_YAML);
    }

    // 1b.
    await openFile(page, 'main.pathogen');
    const hover = await hoverAt(page, MAIN.indexOf('train from') + 2);
    check(`${theme}: hover on the imported name`, hover.includes('data/gears.yaml · an object with 2 keys: defaults, gears'), hover);
    await shot(page, '1b-hover', theme);
    await page.mouse.move(5, 5);

    // 2a. A tab before `radius` on line 3.
    await openFile(page, 'data/gears.yaml');
    await page.evaluate(`(() => { const e = window.__find('code-editor-pane')._editor; const line = e.state.doc.line(3); e.dispatch({ changes: { from: line.from, to: line.from + 2, insert: '\\t' } }); })()`);
    // The mark: the line's background (mockup 2a), and the tree's dot on the file.
    const marked = await poll(page, `(() => { const lines = window.__find('code-editor-pane').shadowRoot.querySelectorAll('.cm-line'); const third = lines[2]; return !!third && getComputedStyle(third).backgroundColor !== getComputedStyle(lines[3]).backgroundColor; })()`, 40);
    check(`${theme}: the tab's line is marked as you type`, marked);
    await poll(page, `(window.__find('error-panel')?.shadowRoot?.textContent ?? '').includes('a tab indents this line')`, 40);
    const panel = (await page.evaluate(`window.__find('error-panel')?.shadowRoot?.textContent ?? ''`)) as string;
    check(`${theme}: the error panel gives the reader's message`, panel.includes('a tab indents this line. YAML indents with spaces.'), panel.replace(/\s+/g, ' ').slice(0, 300));
    await pause(400);
    await shot(page, '2a-mistake', theme);
    // Back as it was.
    await page.evaluate(`(() => { const e = window.__find('code-editor-pane')._editor; const line = e.state.doc.line(3); e.dispatch({ changes: { from: line.from, to: line.from + 1, insert: '  ' } }); })()`);
    await pause(2000);

    // 3a.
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
    const listed = (await page.evaluate(`[...window.__find('new-data-file-dialog').shadowRoot.querySelectorAll('[role="option"]')].map((o) => o.dataset.extension)`)) as string[];
    check(`${theme}: the list, in the user's order`, listed.join(' ') === '.json .csv .tsv .yaml .geojson .topojson .fold', listed);
    await shot(page, '3a-new-data-file-list', theme);
    // 3b.
    await page.evaluate(`window.__find('new-data-file-dialog').shadowRoot.querySelector('[data-extension=".yaml"]').click()`);
    await pause(300);
    const hint = (await page.evaluate(`window.__find('new-data-file-dialog').shadowRoot.querySelector('.hint').textContent`)) as string;
    check(`${theme}: .yaml chosen, the line says the file it adds`, hint === 'Adds data/settings.yaml', hint);
    await shot(page, '3b-new-data-file-yaml', theme);
    // 3c. Create.
    await page.evaluate(`window.__find('new-data-file-dialog').shadowRoot.querySelector('.confirm').click()`);
    const created = await poll(page, `!!window.__find('file-tree')?.shadowRoot?.querySelector('[data-path="data/settings.yaml"]')`, 30);
    await pause(1200);
    const newText = (await page.evaluate(`window.__find('code-editor-pane')._editor.state.doc.toString()`)) as string;
    check(`${theme}: Create adds data/settings.yaml, empty, and opens it`, created && newText === '', { created, newText });
    await page.keyboard.type('size: 4');
    await pause(1500);
    await shot(page, '3c-new-yaml-file', theme);

    await page.goto('about:blank');
    await page.close();

    // 4a. A large YAML file.
    const page4 = await newPage(theme);
    await openWorkspace(page4, large.id as string);
    const hoverLarge = await hoverAt(page4, MAIN_LARGE.indexOf('catalog from') + 2);
    check(
      `${theme}: hover on a large YAML file's name gives its size`,
      /data\/catalog\.yaml · 3\.\d MB, too large for the editor to read for hover and completion\. The program reads it as usual\./.test(hoverLarge),
      hoverLarge,
    );
    const drawnLarge = (await page4.evaluate(
      `window.__find('svg-preview-pane').shadowRoot.querySelectorAll('path').length`,
    )) as number;
    check(`${theme}: the program draws from the large file (read in the worker)`, drawnLarge >= 1, drawnLarge);
    await shot(page4, '4a-large-file-hover', theme);
    await page4.goto('about:blank');
    await page4.close();

    // 5a. A snapshot, and the read-only viewer on its page: signed in (a snapshot is an account's),
    // as a throwaway user of the local database, on a workspace of theirs.
    const owned = await api(
      'POST',
      '/workspace',
      {
        name: 'Gear train',
        files: { 'main.pathogen': { text: MAIN }, 'data/gears.yaml': { text: GEARS_YAML } },
        entryPoints: ['main.pathogen'],
      },
      true,
    );
    ownedIds.push(owned.id as string);
    // A browser context of its own: signing in claims the anonymous visitor's workspaces, and the
    // session cookie is the context's, so the other screens' workspaces stay the anonymous owner's.
    const signedIn = await browser.createBrowserContext();
    const page5 = await newPage(theme, signedIn);
    await page5.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    await openWorkspace(page5, `${owned.slug as string}--${owned.id as string}`);
    const SNAP = `window.__find('app-breadcrumb')?.shadowRoot?.querySelector('#snapshot-btn')`;
    await poll(page5, `(() => { const b = ${SNAP}; return !!b && !b.disabled; })()`);
    await page5.evaluate(`${SNAP}.click()`);
    await poll(page5, `!!window.__find('snapshot-popover')?.shadowRoot.querySelector('[data-act=save]')`, 50);
    await page5.evaluate(`window.__find('snapshot-popover').shadowRoot.querySelector('[data-act=save]').click()`);
    const saved = await poll(page5, `window.__made.length > 0`, 60);
    check(`${theme}: a snapshot is saved`, saved);
    await page5.goto(`${PAGES_URL}/workspace/${owned.slug as string}--${owned.id as string}/snapshots/1`, {
      waitUntil: 'domcontentloaded',
    });
    const MW = `window.__find('workspace-snapshots-view')?.shadowRoot.querySelector('mini-workspace')`;
    const SF = `${MW}?.shadowRoot.querySelector('source-files')`;
    await poll(page5, `!!(${SF})`);
    await page5.evaluate(`${MW}.setAttribute('code-open', '')`);
    await poll(page5, `!!${SF}?.shadowRoot.querySelector('.row.file[data-path="data/gears.yaml"]')`);
    await page5.evaluate(`${SF}.shadowRoot.querySelector('.row.file[data-path="data/gears.yaml"]').click()`);
    await poll(page5, `(${SF}.shadowRoot.querySelector('.cm-content')?.textContent ?? '').includes('One entry for each gear')`, 40);
    await pause(600);
    const viewerLine2 = await lineColours(page5, `${SF}.shadowRoot`, 2);
    const viewerLine16 = await lineColours(page5, `${SF}.shadowRoot`, 16);
    check(
      `${theme}: the snapshot's viewer shows gears.yaml in YAML's colours (an anchor, a merge key and an alias)`,
      viewerLine2.some((span) => span.startsWith('&defaults=')) &&
        viewerLine16.some((span) => span.startsWith('<<=')) &&
        viewerLine16.some((span) => span.startsWith('*defaults=')),
      { viewerLine2, viewerLine16 },
    );
    await shot(page5, '5a-snapshot-viewer', theme);
    await page5.goto('about:blank');
    await page5.close();
    await signedIn.close();
  }
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  for (const id of ownedIds) await api('DELETE', `/workspace/${id}`, undefined, true).catch((e) => errors.push(String(e)));
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await browser.close();
}
if (errors.length) console.error(`page errors:\n${errors.join('\n')}`);
console.log(`${shots.length} screenshots; ${checks.length - failed} of ${checks.length} checks pass`);
