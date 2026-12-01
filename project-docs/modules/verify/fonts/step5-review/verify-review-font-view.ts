// Font files, step 5's code review (note 110, findings 1 and 2): the font
// view on the dev stack, signed in. A workspace holds main.pathogen and
// fonts/Raleway-Bold.ttf, its font tab open.
//
// 1. Back to main: the view's face leaves the page. Back to the font: its
//    view with its details and sample, the face back.
// 2. To the Workspaces page and back into the workspace (it reopens on its
//    main, not the font: recorded), then the font: its view again, never
//    blank or stuck reading.
// 3. A reload, then the font: its view, read once the workspace is known.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step5-review/verify-review-font-view.ts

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
const OWNER = { id: `vrv-${tag}`, token: `vrv-${randomUUID()}`, handle: `vrv${tag}` };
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
  window.__view = () => __deep('code-editor-pane')?.shadowRoot.querySelector('font-file-view');
  window.__faces = () => [...document.fonts].filter((f) => f.family.replace(/"/g, '').startsWith('pathogen-font-view-')).map((f) => f.status);`;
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
/** The font's view when it shows its details and its sample is set: its family row and the faces on the page. */
const VIEW_READY = `const v = __view(); if (!v || v.hidden) return null; const r = v.shadowRoot;
  const dd = r.querySelector('dd'); if (!dd || r.querySelector('.sample.reading')) return null;
  return { family: dd.textContent, faces: __faces() };`;

const BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const MAIN = '@font "./fonts/Raleway-Bold.ttf" 700;\ndefine ViewBox(0, 0, 240, 90);\nM 10 10 L 100 10\n';
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify review', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const browser = await puppeteer.launch({ headless: 'shell' });
let id = '';
try {
  const created = await api('POST', '/workspace', {
    name: `Font view ${tag}`,
    files: { 'main.pathogen': { text: MAIN } },
    folders: [],
    entryPoints: ['main.pathogen'],
  });
  id = created.id as string;
  await api('PUT', `/workspace/${id}/font`, BOLD);
  const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  await api('PUT', `/workspace/${id}`, {
    files: { 'main.pathogen': { sha256: sha(MAIN) }, 'fonts/Raleway-Bold.ttf': { sha256: sha(BOLD) } },
    folders: [],
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  const url = `${PAGES_URL}/workspace/${created.slug as string}--${id}`;
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await until(page, `return __deep('file-tree')?.shadowRoot.querySelector('.row.file.font') ? 1 : null;`, 120_000);
  await ev(page, `__deep('file-tree').shadowRoot.querySelector('.row.file.font').click(); return 1;`);
  const first = await until<{ family: string; faces: string[] }>(page, VIEW_READY);
  check(
    'the font opens: its details, its face on the page',
    first?.family === 'Raleway' && first.faces.join() === 'loaded',
    first,
  );

  // 1. Back to main, then the font again.
  await ev(
    page,
    `__deep('editor-tabs').shadowRoot.querySelector('.tab[data-path="main.pathogen"]').click(); return 1;`,
  );
  const away = await until<string[]>(
    page,
    `const { store } = await import('/state/store.js'); return store.get('openFile') === 'main.pathogen' ? __faces() : null;`,
  );
  check('back to main: the font view’s face leaves the page', away !== null && away.length === 0, away);
  await ev(
    page,
    `__deep('editor-tabs').shadowRoot.querySelector('.tab[data-path="fonts/Raleway-Bold.ttf"]').click(); return 1;`,
  );
  const back = await until<{ family: string; faces: string[] }>(page, VIEW_READY, 15_000);
  check(
    'the font again: its view and its face back',
    back?.family === 'Raleway' && back.faces.join() === 'loaded',
    back,
  );

  // 2. To the Workspaces page and back into the workspace (in the app, no reload).
  await ev(page, `const { navigateTo } = await import('/utils/router.js'); navigateTo('/workspaces'); return 1;`);
  await until(page, `return location.pathname === '/workspaces' ? 1 : null;`);
  await pause(800);
  await ev(
    page,
    `const { navigateTo } = await import('/utils/router.js'); navigateTo('/workspace/:slugId', { params: { slugId: ${JSON.stringify(`${created.slug as string}--${id}`)} } }); return 1;`,
  );
  /** The file the workspace opened on, then the font opened from the tree: its view. */
  const reopen = async (): Promise<{ openedOn: string | null; view: { family: string; faces: string[] } | null }> => {
    const openedOn = await until<string>(
      page,
      `const { store } = await import('/state/store.js'); return __deep('file-tree')?.shadowRoot.querySelector('.row.file.font') ? store.get('openFile') : null;`,
      60_000,
    );
    await ev(page, `__deep('file-tree').shadowRoot.querySelector('.row.file.font').click(); return 1;`);
    return { openedOn, view: await until(page, VIEW_READY, 30_000) };
  };
  const returned = await reopen();
  check(
    `to the Workspaces page and back (it opens on ${returned.openedOn}), the font opened again: its view, never blank or stuck reading`,
    returned.view?.family === 'Raleway' && returned.view.faces.join() === 'loaded',
    returned,
  );

  // 3. A reload, then the font.
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reloaded = await reopen();
  check(
    `a reload (it opens on ${reloaded.openedOn}), the font opened: its view, read once the workspace is known`,
    reloaded.view?.family === 'Raleway' && reloaded.view.faces.join() === 'loaded',
    reloaded,
  );
  await page.screenshot({ path: `${SHOTS}/font-view-after-reload-light.png` });
  check('no page errors', errors.length === 0, errors);
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  if (id) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(
    `${SHOTS}/verify-review-font-view-results.json`,
    `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`,
  );
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
