// Font files, step 8 (note 115): the two changes made with your answers, on
// the dev stack, signed in, before the push.
//
// 1. The upload message: a font whose tables the font reader refuses, added
//    with Upload files…, is left out in the @font check's words, never the
//    reader's (`this.font._push is not a function`).
// 2. The snapshots page's Export decodes a snapshot's WOFF2 font in the font
//    worker, as the editor's compiles do: the page never loads its own WOFF2
//    decoder (/vendor/woff2-decompress.js), and the export's text is set in
//    the file's font.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step8/verify-8-last-changes.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const SHOTS = 'project-docs/modules/verify/fonts/step8';
const RESULTS = `${SHOTS}/verify-8-last-changes-results.json`;
const UPLOADS = join(ROOT, 'tmp', 'fonts', 'step8', 'upload');
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push({ check: label, ok, ...(detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};
const d1 = (sql: string): string =>
  execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'svg-path-extended-users',
      '--local',
      '--persist-to=../.wrangler/state',
      '--command',
      sql,
      '--json',
    ],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  ).toString();
const sha = (c: string | Uint8Array): string => createHash('sha256').update(c).digest('hex');
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `v8-${tag}`, token: `v8-${randomUUID()}`, handle: `v8${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const raw = body instanceof Uint8Array;
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: {
      Cookie: `pathogen_session=${OWNER.token}`,
      'Content-Type': raw ? 'application/octet-stream' : 'application/json',
    },
    ...(body !== undefined ? { body: raw ? body : JSON.stringify(body) } : {}),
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
  window.__tree = () => __deep('file-tree').shadowRoot;
  window.__dataUrl = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(blob);
  });`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(100);
  }
  return null;
}

async function rectIn(
  page: Page,
  selector: string,
): Promise<{ left: number; top: number; width: number; height: number }> {
  const rect = await ev<{ left: number; top: number; width: number; height: number } | null>(
    page,
    `const el = __tree().querySelector(${JSON.stringify(selector)}); if (!el) return null;
     const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height };`,
  );
  if (!rect) throw new Error(`nothing at ${selector}`);
  return rect;
}
async function clickIn(page: Page, selector: string): Promise<void> {
  const rect = await rectIn(page, selector);
  await page.mouse.click(rect.left + rect.width / 2, rect.top + rect.height / 2);
  await pause(250);
}
async function rowMenu(page: Page, path: string): Promise<void> {
  const row = await rectIn(page, `[role="treeitem"][data-path="${path}"]`);
  await page.mouse.move(row.left + 20, row.top + row.height / 2);
  await pause(100);
  await clickIn(page, `[role="treeitem"][data-path="${path}"] .row-menu`);
}

/** A font file with one table zeroed: its directory sound, the table one the font reader refuses. */
function withTableZeroed(ttf: Uint8Array, tableTag: string): Uint8Array {
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const out = ttf.slice();
  for (let i = 0; i < view.getUint16(4); i++) {
    const record = 12 + i * 16;
    if (String.fromCharCode(...ttf.subarray(record, record + 4)) === tableTag) {
      out.fill(0, view.getUint32(record + 8), view.getUint32(record + 8) + view.getUint32(record + 12));
    }
  }
  return out;
}

const BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const MONO = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')));
/** WOFF2 data holding Raleway's Thin cut, though its name ends in .woff (tests/host/font-bytes.ts). */
const THIN_WOFF2 = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Regular.woff')));

const badgeOf = (path: string, family: string, weight: number): string =>
  [
    `@font "./${path}" ${weight};`,
    '',
    'define ViewBox(0, 0, 240, 90);',
    `define TextLayer('title') #{ font-family: ${family}; font-weight: ${weight}; font-size: 34; fill: #1f2a44; }`,
    '',
    "layer('title').apply {",
    '  text(12, 57)`Gear Works`',
    '}',
    '',
  ].join('\n');

async function makeWorkspace(
  name: string,
  texts: Record<string, string>,
  fonts: Record<string, Uint8Array>,
): Promise<{ id: string; slugId: string }> {
  const folders = [...new Set(Object.keys(fonts).map((p) => p.slice(0, p.lastIndexOf('/'))))];
  const created = await api('POST', '/workspace', {
    name,
    files: Object.fromEntries(Object.entries(texts).map(([p, text]) => [p, { text }])),
    folders,
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  for (const bytes of Object.values(fonts)) await api('PUT', `/workspace/${id}/font`, bytes);
  const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  const saved = await api('PUT', `/workspace/${id}`, {
    files: {
      ...Object.fromEntries(Object.entries(texts).map(([p, t]) => [p, { sha256: sha(t) }])),
      ...Object.fromEntries(Object.entries(fonts).map(([p, b]) => [p, { sha256: sha(b) }])),
    },
    folders,
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  if (saved.status !== 200) throw new Error(`the workspace wasn't saved: ${JSON.stringify(saved)}`);
  return { id, slugId: `${created.slug as string}--${id}` };
}

/** A signed-in page: its requests, its errors, the toasts it heard and the snapshots it saved. */
async function openPage(browser: Browser, url: string): Promise<{ page: Page; urls: string[]; errors: string[] }> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860 });
  const errors: string[] = [];
  const urls: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => urls.push(r.url()));
  page.on('dialog', (d) => void d.accept());
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('pathogen-theme', 'light');
    const w = window as unknown as { __toasts: unknown[]; __made: string[] };
    w.__toasts = [];
    w.__made = [];
    document.addEventListener('show-toast', (e) => w.__toasts.push((e as CustomEvent).detail));
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const res = await realFetch(input, init);
      if (String(input).endsWith('/snapshots') && init?.method === 'POST') {
        const made = (
          (await res
            .clone()
            .json()
            .catch(() => null)) as { snapshot?: { id?: string } } | null
        )?.snapshot?.id;
        if (made) w.__made.push(made);
      }
      return res;
    };
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return { page, urls, errors };
}
const drawn = async (page: Page): Promise<unknown> =>
  until(
    page,
    `const { store } = await import('/state/store.js'); return (store.get('renderedCode') ?? '').includes('Gear Works') && __tree()?.querySelector('[data-path="fonts"]') ? 1 : null;`,
    120_000,
  );

mkdirSync(SHOTS, { recursive: true });
mkdirSync(UPLOADS, { recursive: true });
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 8', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1320,860'] });
try {
  // ---- 1. The upload message ----
  {
    const ws = await makeWorkspace(
      `Upload message ${tag}`,
      { 'main.pathogen': badgeOf('fonts/Raleway-Bold.ttf', 'Raleway-Bold', 700) },
      { 'fonts/Raleway-Bold.ttf': BOLD },
    );
    made.push(ws.id);
    const { page, errors } = await openPage(browser, `${PAGES_URL}/workspace/${ws.slugId}`);
    await drawn(page);
    const files: [string, Uint8Array][] = [
      ['Inconsolata-Regular.ttf', MONO],
      ['Bad.ttf', withTableZeroed(BOLD, 'maxp')],
    ];
    const paths = files.map(([name, bytes]) => {
      const path = join(UPLOADS, name);
      writeFileSync(path, bytes);
      return path;
    });
    await rowMenu(page, 'fonts');
    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 5000 }),
      clickIn(page, '[role="menuitem"][data-action="upload-files"]'),
    ]);
    await chooser.accept(paths);
    const toast = await until<{ title: string; items: string[] }>(
      page,
      `const t = window.__toasts.find((x) => (x.title ?? '').startsWith('Added')); return t ? { title: t.title, items: t.items ?? [] } : null;`,
      60_000,
    );
    const expected =
      "Bad.ttf can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.";
    check(
      "upload: a font the reader refuses is left out in the @font check's words, never the reader's",
      !!toast &&
        toast.title.startsWith('Added Inconsolata-Regular.ttf to fonts/') &&
        JSON.stringify(toast.items) === JSON.stringify([expected]),
      toast,
    );
    await pause(600);
    await page.screenshot({ path: `${SHOTS}/upload-damaged-light.png` });
    check('upload: no page errors', errors.length === 0, errors);
    await page.close();
  }

  // ---- 2. A snapshot's WOFF2 font, decoded in the worker for Export ----
  {
    const ws = await makeWorkspace(
      `Snapshot WOFF2 ${tag}`,
      { 'main.pathogen': badgeOf('fonts/Raleway-Thin.woff2', 'Raleway-Thin', 100) },
      { 'fonts/Raleway-Thin.woff2': THIN_WOFF2 },
    );
    made.push(ws.id);
    const editor = await openPage(browser, `${PAGES_URL}/workspace/${ws.slugId}`);
    await drawn(editor.page);
    await until(editor.page, `const b = __deep('#snapshot-btn'); return b && !b.disabled ? 1 : null;`);
    await ev(editor.page, `__deep('#snapshot-btn').click(); return 1;`);
    await until(
      editor.page,
      `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('[data-act=save]') ? 1 : null;`,
    );
    await ev(
      editor.page,
      `document.querySelector('snapshot-popover').shadowRoot.querySelector('[data-act=save]').click(); return 1;`,
    );
    const snapId = await until<string>(editor.page, `return window.__made?.[0] ?? null;`);
    check('snapshot: saved, with the WOFF2 font', !!snapId);
    await editor.page.close();

    // A fresh page: its own modules, so nothing the editor loaded counts.
    const snaps = await openPage(browser, `${PAGES_URL}/workspace/${ws.slugId}/snapshots/1`);
    await until(
      snaps.page,
      `return __deep('workspace-snapshots-view')?.shadowRoot.querySelector('mini-workspace') ? 1 : null;`,
    );
    await pause(800);
    await ev(
      snaps.page,
      `document.dispatchEvent(new CustomEvent('snapshot-action', { detail: { action: 'export' } })); return 1;`,
    );
    const exported = await until<{ fromFile: string[]; png: string }>(
      snaps.page,
      `const modal = __deep('workspace-snapshots-view').shadowRoot.querySelector('export-modal');
       const fonts = typeof modal._textFontSource === 'function' ? modal._textFontSource() : modal._textFontSource;
       if (!fonts || fonts.length === 0) return null;
       modal._exportSettings.pngScale = 2;
       const png = await __dataUrl(await modal._downloadPng());
       return { fromFile: fonts.filter((f) => f.fromFile).map((f) => f.family + ':' + f.weight), png };`,
      60_000,
    );
    if (exported) {
      writeFileSync(
        join(SHOTS, 'snapshot-export-woff2.png'),
        Buffer.from(exported.png.replace(/^data:image\/png;base64,/, ''), 'base64'),
      );
    }
    check(
      "snapshot Export: the text is set in the snapshot's own WOFF2 font",
      JSON.stringify(exported?.fromFile) === '["Raleway-Thin:100"]',
      exported?.fromFile ?? exported,
    );
    const pageDecoder = snaps.urls.filter((u) => /\/vendor\/woff2-decompress\.js(\?|$)/.test(u));
    check(
      'snapshot Export: the page never loaded its own WOFF2 decoder (the font worker decoded it)',
      !!exported && pageDecoder.length === 0,
      { pageDecoder, vendor: snaps.urls.filter((u) => u.includes('/vendor/')) },
    );
    check('snapshot page: no page errors', snaps.errors.length === 0, snaps.errors);
    await snaps.page.close();
  }
} catch (err) {
  check('the check ran', false, (err as Error).stack ?? String(err));
} finally {
  await browser.close();
  for (const one of made) await api('DELETE', `/workspace/${one}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
}

writeFileSync(RESULTS, `${JSON.stringify({ ranAt: new Date().toISOString(), results }, null, 2)}\n`);
console.log(`\n${results.length - failures}/${results.length} passed`);
process.exitCode = failures > 0 ? 1 : 0;
