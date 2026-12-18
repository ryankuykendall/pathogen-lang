// `// format-ignore` in the playground, on the dev stack: Format Document on a real
// workspace, and the hover on each of the three comments.
//
//   npm run dev:stack                (after npm run build:website:dev)
//   npx tsx project-docs/developer-experience/format-ignore/verify-playground.ts
//
// Makes a throwaway account and a workspace whose one program is written badly on
// purpose, with a kept list and a kept pair of lines in it. Then:
//
//   1. Format Document (the event the workspace menu and the keyboard shortcut send)
//      leaves the editor holding exactly what formatDocument() gives in Node, and that
//      text has the kept lines as typed and the rest formatted;
//   2. a second Format Document changes nothing;
//   3. the drawing is the same before and after;
//   4. the pointer over each comment shows its hover, and over an ordinary comment
//      that only looks like one, shows no such hover.
//
// The workspace and the account are deleted at the end, also when a step throws.

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import { StringTextDocument } from '../../../src/language-services/document';
import { formatDocument } from '../../../src/language-services/formatter';

import type { Page } from 'puppeteer';

const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SCRATCH = join(process.cwd(), 'tmp', 'format-ignore');

const SOURCE = [
  '// A motif, and two rectangles written in columns.',
  'define ViewBox(0, 0, 100, 100);',
  '',
  "let ink = PathLayer('ink') #{ stroke: #333; fill: none; };",
  '',
  '// format-ignore',
  'let heart = [',
  "  '.X.X.',",
  "  'XXXXX',",
  "  '.XXX.',",
  "  '..X..',",
  '];',
  'let other = [',
  "  '.X.X.',",
  "  'XXXXX',",
  '];',
  'let size   = heart.length; // format-ignore',
  '',
  'ink.apply {',
  '      // format-ignore-start',
  '      M 10 10   h 80   v 60   h -80   z',
  '      M 30 30   h 40   v 20   h -40   z',
  '      // format-ignore-end',
  '      M 0 0   h size',
  '}',
  '',
].join('\n');

const edits = formatDocument(new StringTextDocument(SOURCE));
if (edits.length !== 1) throw new Error('the program is already formatted: the check would show nothing');
const EXPECTED = edits[0].newText;
const MUST_HOLD = [
  "// format-ignore\nlet heart = [\n  '.X.X.',\n  'XXXXX',\n  '.XXX.',\n  '..X..',\n];",
  "let other = ['.X.X.', 'XXXXX'];",
  'let size = heart.length; // format-ignore',
  '  // format-ignore-start\n  M 10 10   h 80   v 60   h -80   z\n  M 30 30   h 40   v 20   h -40   z\n  // format-ignore-end\n  M 0 0\n  h size\n}',
];
for (const piece of MUST_HOLD) {
  if (!EXPECTED.includes(piece)) throw new Error(`formatDocument() in Node didn't give:\n${piece}\n\nIt gave:\n${EXPECTED}`);
}

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `fi-${tag}`, token: `fi-${randomUUID()}`, handle: `fi${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__all = (sel, root = document, out = []) => {
    out.push(...root.querySelectorAll(sel));
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) window.__all(sel, el.shadowRoot, out);
    return out;
  };
  window.__pane = () => window.__deep('code-editor-pane');
  window.__cm = () => window.__pane()._editor;
  window.__panel = () => {
    const panel = window.__deep('error-panel');
    if (!panel || !panel.classList.contains('visible')) return '';
    return [...panel.shadowRoot.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.textContent).join(' ').replace(/\\s+/g, ' ').trim() || 'visible';
  };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000, every = 150): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(every);
  }
  throw new Error(`timed out: ${src.slice(0, 160)}`);
}
const store = (key: string): string => `(await import('/state/store.js')).store.get('${key}')`;

const results: { check: string; pass: boolean; detail: string }[] = [];
function record(check: string, pass: boolean, detail: string): void {
  results.push({ check, pass, detail });
  console.log(`${pass ? 'pass' : 'FAIL'}  ${check}${detail ? `: ${detail}` : ''}`);
}

/** The `d` of every layer's path in the preview, in order. */
const drawing = (page: Page): Promise<string> =>
  ev<string>(
    page,
    `const frame = __deep('svg-preview-pane').shadowRoot.querySelector('iframe');
     const doc = frame ? frame.contentDocument : null;
     const root = doc ?? __deep('svg-preview-pane').shadowRoot;
     return [...root.querySelectorAll('path[data-layer-name]')].map((p) => p.getAttribute('d')).join(' | ');`,
  );

/** What the hover over the text at `offset` (the middle of `length` characters) says, or ''. */
async function hoverAt(page: Page, text: string, find: string, nth = 0): Promise<string> {
  let offset = -1;
  for (let i = 0; i <= nth; i++) offset = text.indexOf(find, offset + 1);
  if (offset < 0) throw new Error(`the editor doesn't hold ${find}`);
  const at = offset + Math.floor(find.length / 2);
  // Away first, so a tooltip left from the last hover is gone.
  await page.mouse.move(5, 5);
  await pause(400);
  const point = await ev<{ x: number; y: number } | null>(
    page,
    `const view = __cm(); view.dispatch({ effects: [], selection: { anchor: ${at} }, scrollIntoView: true });
     const c = view.coordsAtPos(${at}); return c ? { x: (c.left + c.right) / 2 + 1, y: (c.top + c.bottom) / 2 } : null;`,
  );
  if (!point) throw new Error(`no place on screen for ${find}`);
  await page.mouse.move(point.x - 3, point.y);
  await page.mouse.move(point.x, point.y, { steps: 4 });
  const start = Date.now();
  while (Date.now() - start < 2500) {
    const said = await ev<string>(page, `return __all('.cm-tooltip-hover, .cm-tooltip').map((t) => t.textContent).join(' ¶ ');`);
    if (said) return said;
    await pause(120);
  }
  return '';
}

mkdirSync(SCRATCH, { recursive: true });
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', '${OWNER.handle}', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);

const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, args: ['--window-size=1280,860'] });
try {
  const created = await api('POST', '/workspace', { name: 'Format ignore', files: { 'main.pathogen': { text: SOURCE } }, folders: [] });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);

  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => console.log(`page error: ${String(e)}`));
  await page.setViewport({ width: 1280, height: 860 });
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  await page.goto(`${APP}/workspace/${created.slug as string}--${id}`, { waitUntil: 'networkidle2', timeout: 45_000 });
  await poll(page, `return __deep('code-editor-pane') && __cm() ? 1 : null;`);
  await poll(page, `return __cm().state.doc.toString() === ${JSON.stringify(SOURCE)} ? 1 : null;`);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(800);
  const before = await drawing(page);
  record('the program draws before formatting', before.includes('M 10 10') || before.length > 20, `${before.length} characters of path data`);

  // 1. Format Document.
  await ev(page, `document.dispatchEvent(new Event('format-document')); return 1;`);
  await pause(600);
  const once = await ev<string>(page, `return __cm().state.doc.toString();`);
  record('Format Document leaves what formatDocument() gives in Node', once === EXPECTED, once === EXPECTED ? `${EXPECTED.split('\n').length} lines` : `the editor holds:\n${once}`);
  for (const piece of MUST_HOLD) record(`the editor holds ${JSON.stringify(piece.split('\n')[0])}…`, once.includes(piece), '');

  // 2. Again.
  await ev(page, `document.dispatchEvent(new Event('format-document')); return 1;`);
  await pause(600);
  const twice = await ev<string>(page, `return __cm().state.doc.toString();`);
  record('a second Format Document changes nothing', twice === once, '');

  // 3. The drawing.
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(1200);
  const after = await drawing(page);
  record('the drawing is the same after formatting', after === before && after.length > 0, `${after.length} characters of path data`);
  const panel = await ev<string>(page, `return __panel();`);
  record('no error is shown', panel === '', panel);

  // 4. Hover.
  const next = await hoverAt(page, once, '// format-ignore\n');
  record('hover on // format-ignore', next.includes('Format Document leaves the next statement'), next.slice(0, 90));
  const start = await hoverAt(page, once, '// format-ignore-start');
  record('hover on // format-ignore-start', start.includes('leaves everything from here to'), start.slice(0, 90));
  const end = await hoverAt(page, once, '// format-ignore-end');
  record('hover on // format-ignore-end', end.includes('Ends the code'), end.slice(0, 90));
  const ordinary = await hoverAt(page, once, '; // format-ignore\n');
  record('no such hover on the comment at the end of a line of code', !ordinary.includes('Format Document'), ordinary.slice(0, 90));

  await page.screenshot({ path: join(SCRATCH, 'playground-after-format.png') });
  await page.close();
} catch (err) {
  let n = 0;
  for (const open of await browser.pages()) {
    if (open.url() === 'about:blank') continue;
    n += 1;
    await open.screenshot({ path: join(SCRATCH, `failed-${n}.png`) }).catch(() => undefined);
  }
  console.log(`failed: ${n} page(s) shot to tmp/format-ignore/failed-*.png`);
  throw err;
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length} of ${results.length} pass`);
if (failed.length > 0) process.exitCode = 1;
