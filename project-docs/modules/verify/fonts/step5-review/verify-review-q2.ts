// Font files, step 5's code review, Question 2 (note 110): font files named
// with a dot or a leading digit, on the dev stack, signed in. A workspace holds
// fonts/Inter.var.ttf and fonts/Plain-Bold.ttf (both Raleway Bold's bytes) and
// fonts/3D-Font.ttf (Inconsolata's).
//
// 1. A style that writes `font-family: 'Inter.var';` compiles, and the preview
//    sets its text in the font: as wide as the same text in Plain-Bold, the same
//    bytes under a plain name, and not as wide as a fallback.
// 2. The export dialog sets it in the file's face (its page name, trap 4), and
//    an export names `'Inter.var'`.
// 3. Inter.var.ttf's view: the style to copy is `font-family: 'Inter.var'; …`.
// 4. The text layer picker, choosing 3D-Font: it writes `font-family: '3D-Font'`
//    and its @font line, and the program compiles.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step5-review/verify-review-q2.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const SHOTS = 'project-docs/modules/verify/fonts/step5-review';
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 900)}`}`);
  results.push({ check: label, ok, ...(detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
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
const OWNER = { id: `vq2-${tag}`, token: `vq2-${randomUUID()}`, handle: `vq2${tag}` };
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
  window.__pane = () => __deep('code-editor-pane');
  window.__cm = () => __pane()._editor;
  window.__doc = () => __cm().state.doc.toString();
  window.__popup = () => __cm().dom.querySelector('.cm-textlayer-editor');
  window.__preview = () => __deep('svg-preview-pane')._iframeDoc;
  window.__width = (layer) => __preview()?.querySelector('text[data-layer-name="' + layer + '"]')?.getComputedTextLength() ?? 0;`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(150);
  }
  return null;
}

const BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const MONO = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')));
const MAIN = [
  '@font "./fonts/Inter.var.ttf" 700;',
  '@font "./fonts/Plain-Bold.ttf" 700;',
  '',
  'define ViewBox(0, 0, 240, 120);',
  "define TextLayer('dotted') #{ font-family: 'Inter.var'; font-weight: 700; font-size: 30; }",
  "define TextLayer('plain') #{ font-family: Plain-Bold; font-weight: 700; font-size: 30; }",
  "define TextLayer('pick') #{ font-family: sans-serif; font-size: 20; }",
  '',
  "layer('dotted').apply {",
  '  text(10, 35)`Gear Works`',
  '}',
  "layer('plain').apply {",
  '  text(10, 75)`Gear Works`',
  '}',
  "layer('pick').apply {",
  '  text(10, 110)`EST. 2026`',
  '}',
  '',
].join('\n');
const FONTS: Record<string, Uint8Array> = {
  'fonts/Inter.var.ttf': BOLD,
  'fonts/Plain-Bold.ttf': BOLD,
  'fonts/3D-Font.ttf': MONO,
};

const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify Q2', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const browser = await puppeteer.launch({ headless: 'shell' });
let id = '';
try {
  const created = await api('POST', '/workspace', {
    name: `Dotted fonts ${tag}`,
    files: { 'main.pathogen': { text: MAIN } },
    folders: [],
    entryPoints: ['main.pathogen'],
  });
  id = created.id as string;
  for (const bytes of new Set(Object.values(FONTS))) await api('PUT', `/workspace/${id}/font`, bytes);
  const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  const saved = await api('PUT', `/workspace/${id}`, {
    files: {
      'main.pathogen': { sha256: sha(MAIN) },
      ...Object.fromEntries(Object.entries(FONTS).map(([p, b]) => [p, { sha256: sha(b) }])),
    },
    folders: [],
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  check('the workspace holds main.pathogen and the three fonts', saved.status === 200, saved);

  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  await page.goto(`${PAGES_URL}/workspace/${created.slug as string}--${id}`, { waitUntil: 'domcontentloaded' });

  // 1. The preview.
  const shown = await until<{ dotted: number; plain: number; fallback: number; family: string | null }>(
    page,
    `const doc = __preview(); if (!doc?.querySelector('text[data-layer-name="dotted"]')) return null;
     await doc.fonts.ready; await new Promise((r) => setTimeout(r, 300));
     const dotted = __width('dotted'); const plain = __width('plain');
     if (!dotted || !plain) return null;
     const probe = doc.querySelector('text[data-layer-name="dotted"]').cloneNode(true);
     probe.setAttribute('font-family', 'no-such-family-anywhere'); probe.removeAttribute('id');
     doc.querySelector('text[data-layer-name="dotted"]').parentNode.appendChild(probe);
     const fallback = probe.getComputedTextLength(); probe.remove();
     return { dotted, plain, fallback, family: doc.querySelector('text[data-layer-name="dotted"]').getAttribute('font-family') };`,
    120_000,
  );
  const error = await ev<string | null>(
    page,
    `const { store } = await import('/state/store.js'); return store.get('error');`,
  );
  check(
    "font-family: 'Inter.var' compiles, and the preview sets it in the font: as wide as Plain-Bold (the same bytes), not as a fallback",
    error === null &&
      shown !== null &&
      shown.family === "'Inter.var'" &&
      Math.abs(shown.dotted - shown.plain) < 0.5 &&
      Math.abs(shown.dotted - shown.fallback) > 2,
    { error, shown },
  );
  await page.screenshot({ path: `${SHOTS}/q2-preview-light.png` });

  // 2. The export dialog and an export.
  await ev(
    page,
    `document.dispatchEvent(new CustomEvent('open-export', { bubbles: true, composed: true })); return 1;`,
  );
  const exported = await until<{ shown: string | null; exported: string | null }>(
    page,
    `const modal = __deep('export-modal'); if (!modal?._svg) return null;
     const shown = modal._svg.querySelector('text[data-layer-name="dotted"]')?.getAttribute('font-family') ?? null;
     const clone = modal._prepareExportClone();
     return { shown, exported: clone.querySelector('text[data-layer-name="dotted"]')?.getAttribute('font-family') ?? null };`,
    30_000,
  );
  check(
    "the export dialog sets it in the file's face (its page name); an export names 'Inter.var'",
    /^pathogen-file-\d+$/.test(exported?.shown ?? '') && exported?.exported === "'Inter.var'",
    exported,
  );
  await ev(page, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1;`);
  await pause(500);

  // 3. The font view.
  await ev(
    page,
    `const rows = [...__deep('file-tree').shadowRoot.querySelectorAll('.row.file.font')];
     rows.find((r) => r.textContent.includes('Inter.var')).click(); return 1;`,
  );
  const style = await until<string>(
    page,
    `const v = __pane().shadowRoot.querySelector('font-file-view'); if (!v || v.hidden) return null;
     const codes = v.shadowRoot.querySelectorAll('.copyrow code'); return codes.length === 2 ? codes[1].textContent : null;`,
    30_000,
  );
  check(
    "Inter.var.ttf's view: the style to copy has its name in quotes",
    style === "font-family: 'Inter.var'; font-weight: 700;",
    style,
  );
  await page.screenshot({ path: `${SHOTS}/q2-font-view-light.png` });

  // 4. The text layer picker on 'pick', choosing 3D-Font.
  await ev(
    page,
    `__deep('editor-tabs').shadowRoot.querySelector('.tab[data-path="main.pathogen"]').click(); return 1;`,
  );
  // Five Aa buttons: the two @font lines' and the three text layers'; 'pick' is the last.
  await until(page, `return __cm()?.dom.querySelectorAll('.cm-textlayer-btn').length === 5 ? 1 : null;`, 30_000);
  await ev(
    page,
    `[...__cm().dom.querySelectorAll('.cm-textlayer-btn')].at(-1).click();
     const input = __popup().querySelector('.cm-textlayer-font-input');
     input.value = '3D'; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); return 1;`,
  );
  const row = await until<number>(
    page,
    `return [...__popup().querySelectorAll('.cm-textlayer-font-item')].some((el) => el.querySelector('.cm-textlayer-font-name')?.textContent === '3D-Font') ? 1 : null;`,
    30_000,
  );
  if (row) {
    await ev(
      page,
      `const el = [...__popup().querySelectorAll('.cm-textlayer-font-item')].find((e) => e.querySelector('.cm-textlayer-font-name')?.textContent === '3D-Font');
       el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return 1;`,
    );
  }
  const picked = await until<{ lines: string[]; error: string | null }>(
    page,
    `const doc = __doc(); if (!doc.includes("'3D-Font'")) return null;
     await new Promise((r) => setTimeout(r, 1200));
     const { store } = await import('/state/store.js');
     return { lines: __doc().split('\\n').filter((l) => l.includes('3D-Font')), error: store.get('error') };`,
    30_000,
  );
  check(
    "the text layer picker, choosing 3D-Font: writes font-family: '3D-Font' and its @font line; the program compiles",
    picked !== null &&
      picked.error === null &&
      picked.lines.some((l) => l.startsWith('@font "./fonts/3D-Font.ttf"')) &&
      picked.lines.some((l) => l.startsWith("define TextLayer('pick') #{ font-family: '3D-Font';")),
    { row, picked },
  );
  await page.screenshot({ path: `${SHOTS}/q2-picker-light.png` });
  check('no page errors', errors.length === 0, errors);
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  if (id) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(
    `${SHOTS}/verify-review-q2-results.json`,
    `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`,
  );
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
