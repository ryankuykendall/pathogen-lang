// Font files, build step 5c (note 110): opening a font file in the editor, on
// the dev stack, signed in. The workspace (made through the API: the door is
// shut until 5g) holds main.pathogen, which loads fonts/Raleway-Bold.ttf, and
// a 19.5 MiB font (make-test-fonts.ts) for the font view's gate.
//
// 1. The tree lists both fonts with the "Aa"; clicking one opens its tab
//    (the "Aa", its extension kept) and its view in the editor's place, with
//    mockup 1a's details read in the worker and its sample set in the font.
// 2. Opening it starts no compile, leaves the program shown, writes no text at
//    its path; Format Document is off and the tabs' copy icon gone.
// 3. Back to main.pathogen: the editor, with its text.
// 4. The gate: opening the 20 MB font's view, no long task over 100 ms.
// Screenshots in both themes beside mockup v1 1a.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step4f/make-test-fonts.ts
//   npx tsx project-docs/modules/verify/fonts/step5c/verify-5c.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const SHOTS = 'project-docs/modules/verify/fonts/step5c';
const RESULTS = `${SHOTS}/verify-5c-results.json`;
const BIG = join(ROOT, 'tmp', 'fonts', 'step4f', 'fonts', 'Raleway-Big.ttf');
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
const measures: Record<string, unknown> = {};
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 900)}`}`);
  results.push({ check: label, ok, ...(ok || detail === undefined ? {} : { detail }) });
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
const OWNER = { id: `v5c-${tag}`, token: `v5c-${randomUUID()}`, handle: `v5c${tag}` };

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
  window.__view = () => __deep('code-editor-pane')?.shadowRoot.querySelector('font-file-view');`;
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

const BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const MAIN = [
  '@font "./fonts/Raleway-Bold.ttf" 700;',
  'define ViewBox(0, 0, 240, 90);',
  "define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; }",
  "layer('title').apply {",
  '  text(20, 57)`Gear Works`',
  '}',
  '',
].join('\n');

if (!existsSync(BIG)) throw new Error('Run project-docs/modules/verify/fonts/step4f/make-test-fonts.ts first');
const big = new Uint8Array(readFileSync(BIG));
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 5c', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1320,860'] });
try {
  const created = await api('POST', '/workspace', {
    name: `Gear Works badge ${tag}`,
    files: { 'main.pathogen': { text: MAIN } },
    folders: [],
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  made.push(id);
  const fonts: Record<string, Uint8Array> = { 'fonts/Raleway-Bold.ttf': BOLD, 'fonts/Raleway-Big.ttf': big };
  for (const bytes of Object.values(fonts)) await api('PUT', `/workspace/${id}/font`, bytes);
  const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  const saved = await api('PUT', `/workspace/${id}`, {
    files: {
      'main.pathogen': { sha256: sha(MAIN) },
      ...Object.fromEntries(Object.entries(fonts).map(([p, b]) => [p, { sha256: sha(b) }])),
    },
    folders: [],
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  check('the workspace holds main.pathogen and two fonts', saved.status === 200, saved);
  const slugId = `${created.slug as string}--${id}`;

  for (const theme of ['light', 'dark'] as const) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1320, height: 860 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    await page.evaluateOnNewDocument((t: string) => {
      localStorage.setItem('pathogen-theme', t);
      const w = window as unknown as { __longTasks: number[] };
      w.__longTasks = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__longTasks.push(Math.round(e.duration));
      }).observe({ type: 'longtask', buffered: true });
    }, theme);
    await page.goto(`${PAGES_URL}/workspace/${slugId}`, { waitUntil: 'domcontentloaded' });
    await until(
      page,
      `const { store } = await import('/state/store.js'); return (store.get('renderedCode') ?? '').includes('Gear Works') ? 1 : null;`,
      120_000,
    );
    const rows = await until<string[]>(
      page,
      `const t = __deep('file-tree'); const rows = [...(t?.shadowRoot.querySelectorAll('.row.file.font') ?? [])]; return rows.length === 2 ? rows.map((r) => r.dataset.path + '|' + (r.querySelector('.icon path')?.getAttribute('d') ?? '')) : null;`,
    );
    check(
      `${theme}: the tree lists both fonts, each with the "Aa"`,
      !!rows && rows.every((r) => r.endsWith('|M3 19 8.5 5 14 19M5 14h7')),
      rows,
    );
    const before = await ev<{ id: number; shown: string | null }>(
      page,
      `const { store } = await import('/state/store.js'); return { id: store.get('compilationId'), shown: store.get('shownProgram') };`,
    );
    await ev(
      page,
      `__deep('file-tree').shadowRoot.querySelector('.row.file.font[data-path="fonts/Raleway-Bold.ttf"]').click(); return 1;`,
    );
    const view = await until<{ kind: string; rows: string[][]; codes: string[]; sample: boolean }>(
      page,
      `const v = __view(); if (!v || v.hidden) return null;
       const r = v.shadowRoot;
       const rows = [...r.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling.textContent]);
       if (rows.length === 0 || r.querySelector('.sample.reading')) return null;
       return { kind: r.querySelector('.kind').textContent, rows, codes: [...r.querySelectorAll('.copyrow code')].map((c) => c.textContent),
                sample: [...document.fonts].some((f) => f.family.replace(/"/g, '').startsWith('pathogen-font-view-') && f.status === 'loaded') };`,
    );
    check(
      `${theme}: its view: mockup 1a's kind, lines to copy and details, the sample set in the font`,
      !!view &&
        view.kind === 'TrueType font · 139 KB · can’t be edited' &&
        JSON.stringify(view.codes) ===
          JSON.stringify(['@font "./fonts/Raleway-Bold.ttf" 700;', 'font-family: Raleway-Bold; font-weight: 700;']) &&
        JSON.stringify(view.rows) ===
          JSON.stringify([
            ['Family', 'Raleway'],
            ['Style', 'Bold, weight 700'],
            ['Characters', '936: Latin, Cyrillic, Greek'],
            ['Version', '4.026'],
            ['License', 'scripts.sil.org/OFL'],
          ]) &&
        view.sample,
      view,
    );
    const state = await ev<Record<string, unknown>>(
      page,
      `const { store } = await import('/state/store.js');
       const tabs = __deep('editor-tabs').shadowRoot;
       const tab = tabs.querySelector('.tab[data-path="fonts/Raleway-Bold.ttf"]');
       __deep('app-breadcrumb').shadowRoot.querySelector('.menu-btn').click();
       await new Promise((r) => setTimeout(r, 200));
       const format = __deep('app-breadcrumb').shadowRoot.querySelector('[data-action="format-document"]');
       const out = { id: store.get('compilationId'), shown: store.get('shownProgram'), code: store.get('code'),
         textAtFont: Object.hasOwn(store.get('workspaceFiles'), 'fonts/Raleway-Bold.ttf'),
         tab: tab ? [tab.classList.contains('font'), tab.querySelector('.label').textContent] : null,
         copyHidden: tabs.querySelector('.copy-cell').hidden, formatOff: !!format?.disabled };
       __deep('app-breadcrumb').shadowRoot.querySelector('.menu-btn').click();
       return out;`,
    );
    check(
      `${theme}: opening it starts no compile and leaves the program shown; no text at its path; its tab the "Aa" with its extension; copy icon gone, Format Document off`,
      state.id === before.id &&
        state.shown === before.shown &&
        state.code === '' &&
        state.textAtFont === false &&
        JSON.stringify(state.tab) === JSON.stringify([true, 'Raleway-Bold.ttf']) &&
        state.copyHidden === true &&
        state.formatOff === true,
      { before, state },
    );
    await pause(400);
    await page.screenshot({ path: `${SHOTS}/1a-font-view-${theme}.png` });

    await ev(
      page,
      `__deep('editor-tabs').shadowRoot.querySelector('.tab[data-path="main.pathogen"]').click(); return 1;`,
    );
    const back = await until<{ code: string; viewHidden: boolean }>(
      page,
      `const { store } = await import('/state/store.js'); return store.get('openFile') === 'main.pathogen' ? { code: store.get('code'), viewHidden: __view().hidden } : null;`,
    );
    check(`${theme}: back to main.pathogen: the editor with its text`, back?.code === MAIN && back.viewHidden, back);

    if (theme === 'light') {
      // The gate: opening a 20 MB font's view.
      await ev(page, `window.__longTasks.splice(0); return 1;`);
      const t0 = Date.now();
      await ev(
        page,
        `__deep('file-tree').shadowRoot.querySelector('.row.file.font[data-path="fonts/Raleway-Big.ttf"]').click(); return 1;`,
      );
      const shown = await until<string>(
        page,
        `const v = __view(); return v && !v.hidden && v.shadowRoot.querySelectorAll('dt').length > 0 && !v.shadowRoot.querySelector('.sample.reading') ? v.shadowRoot.querySelector('.kind').textContent : null;`,
        120_000,
      );
      const openMs = Date.now() - t0;
      await pause(500);
      const tasks = await ev<number[]>(page, `return window.__longTasks.splice(0);`);
      measures.bigFontView = { openMs, longTasksMs: tasks, kindLine: shown };
      console.log(`MEASURE the 20 MB font's view: ${JSON.stringify(measures.bigFontView)}`);
      check(
        'the gate: opening a 20 MB font’s view, no long task over 100 ms',
        !!shown && tasks.every((ms) => ms <= 100),
        measures.bigFontView,
      );
    }
    check(`${theme}: no page errors`, errors.length === 0, errors);
    await page.close();
  }
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  for (const one of made) await api('DELETE', `/workspace/${one}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(
    RESULTS,
    `${JSON.stringify({ ran: new Date().toISOString(), failures, results, measures }, null, 2)}\n`,
  );
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
