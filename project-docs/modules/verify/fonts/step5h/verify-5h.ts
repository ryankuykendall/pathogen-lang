// Font files, build step 5h (note 110; your answer to note 109's Q1, (b)):
// Open in Playground with a sample's font, on the dev stack, signed in.
//
// 1. The blog serves each sample's font as bytes, not the app's page (trap 7).
// 2. For each of the four samples (post27 07/08/09 on the-swelling-line,
//    post30 on unified-export): the blog page's sample carries its font
//    (`data-fonts`); its Open in Playground opens the New Workspace page;
//    Create Workspace makes the workspace with fonts/Baumans-Regular.ttf,
//    named by its hash; the workspace compiles the sample with no error,
//    the font loaded from the file (no Google request for it).
// 3. A font the blog doesn't serve: the workspace is made without it, the
//    toast says why, and the program stops at its @font line.
//
//   npm run dev:stack   (then npm run build:website:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step5h/verify-5h.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const SHOTS = 'project-docs/modules/verify/fonts/step5h';
const RESULTS = `${SHOTS}/verify-5h-results.json`;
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
const OWNER = { id: `v5h-${tag}`, token: `v5h-${randomUUID()}`, handle: `v5h${tag}` };
const BAUMANS = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Baumans', 'Baumans-Regular.ttf')));

async function api(method: string, path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, { method, headers: { Cookie: `pathogen_session=${OWNER.token}` } });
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
  window.__deepAll = (sel, root = document, out = []) => {
    out.push(...root.querySelectorAll(sel));
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) window.__deepAll(sel, el.shadowRoot, out);
    return out;
  };`;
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

const SAMPLES = [
  { post: 'the-swelling-line', src: 'post27/07-glyph-spine', folder: 'post27' },
  { post: 'the-swelling-line', src: 'post27/08-glyph-aura', folder: 'post27' },
  { post: 'the-swelling-line', src: 'post27/09-finale-wordmark', folder: 'post27' },
  { post: 'unified-export', src: 'post30/meridian-bloom', folder: 'post30' },
];

const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 5h', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1320,860'] });
try {
  // 1. The font as bytes.
  for (const folder of ['post27', 'post30']) {
    const res = await fetch(`${PAGES_URL}/blog/samples/${folder}/fonts/Baumans-Regular.ttf`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    check(
      `the blog serves samples/${folder}/fonts/Baumans-Regular.ttf as the font's bytes (${res.headers.get('content-type')})`,
      res.status === 200 && sha(bytes) === sha(BAUMANS),
      { status: res.status, type: res.headers.get('content-type'), size: bytes.byteLength },
    );
  }

  // 2. Each sample, through Open in Playground.
  for (const [i, sample] of SAMPLES.entries()) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1320, height: 860 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    await page.goto(`${PAGES_URL}/blog/${sample.post}`, { waitUntil: 'domcontentloaded' });
    const fonts = await until<string>(
      page,
      `const mw = __deepAll('mini-workspace').find((m) => (m.querySelector('img')?.getAttribute('src') ?? m.shadowRoot?.querySelector('img')?.getAttribute('src') ?? '').includes('${sample.src}.svg') || (m.textContent ?? '').includes('${sample.src}'));
       return mw?.getAttribute('data-fonts') ?? null;`,
      30_000,
    );
    check(
      `${sample.src}: the blog page's sample carries its font`,
      fonts ===
        JSON.stringify([
          { path: 'fonts/Baumans-Regular.ttf', url: `/blog/samples/${sample.folder}/fonts/Baumans-Regular.ttf` },
        ]),
      fonts,
    );
    const opened = context.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 15_000 });
    await ev(
      page,
      `const mw = __deepAll('mini-workspace').find((m) => (m.getAttribute('data-fonts') ?? '') && (m.textContent ?? '').length && (m.innerHTML.includes('${sample.src}.svg')));
       mw.shadowRoot.querySelector('.playground-link').click(); return 1;`,
    );
    const target = await opened;
    const next = (await target.page())!;
    await next.setViewport({ width: 1320, height: 860 });
    next.on('pageerror', (e) => errors.push(e.message));
    const google: string[] = [];
    next.on('request', (r) => {
      // The site's own logo asks for Baumans with `text=pathogen.studio`: not the compile.
      if (
        r.url().includes('fonts.googleapis.com') &&
        /Baumans/i.test(r.url()) &&
        !r.url().includes('text=pathogen.studio')
      ) {
        google.push(r.url());
      }
    });
    await until(
      next,
      `return __deep('new-workspace-view')?.shadowRoot?.querySelector('form .primary-btn') ? 1 : null;`,
      30_000,
    );
    await ev(next, `__deep('new-workspace-view').shadowRoot.querySelector('.primary-btn').click(); return 1;`);
    const slugId = await until<string>(
      next,
      `return /^\\/workspace\\/[^/]+$/.test(location.pathname) && location.pathname !== '/workspace/new' ? location.pathname.split('/')[2] : null;`,
      60_000,
    );
    const id = slugId?.split('--').at(-1) ?? '';
    if (id) made.push(id);
    const got = (await api('GET', `/workspace/${id}`)) as { files?: Record<string, { sha256?: string }> };
    check(
      `${sample.src}: Create Workspace makes it with fonts/Baumans-Regular.ttf, named by its hash`,
      got.files?.['fonts/Baumans-Regular.ttf']?.sha256 === sha(BAUMANS) && !!got.files?.['main.pathogen'],
      got.files,
    );
    const drawn = await until<{ error: unknown; paths: number }>(
      next,
      `const { store } = await import('/state/store.js');
       const code = store.get('renderedCode') ?? '';
       if (!code.includes('./fonts/Baumans-Regular.ttf')) return null;
       const doc = __deep('svg-preview-pane')?.shadowRoot.querySelector('iframe')?.contentDocument;
       return { error: store.get('compilationError') ?? null, paths: doc?.querySelectorAll('path').length ?? 0 };`,
      120_000,
    );
    check(
      `${sample.src}: the workspace draws the sample with no error, the font from the file (Google not asked for Baumans)`,
      !!drawn && drawn.error === null && drawn.paths > 0 && google.length === 0,
      { drawn, google },
    );
    if (i === 0) await next.screenshot({ path: `${SHOTS}/glyph-spine-opened-light.png` });
    check(`${sample.src}: no page errors`, errors.length === 0, errors);
    await context.close();
  }

  // 3. A font the blog doesn't serve.
  {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1320, height: 860 });
    await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    await page.goto(`${PAGES_URL}/blog`, { waitUntil: 'domcontentloaded' });
    const code = readFileSync(join(ROOT, 'website/blog/samples/post27/07-glyph-spine.pathogen'), 'utf-8');
    const key = `mw-import-verify-${tag}`;
    await page.evaluate(
      (k: string, state: string) => localStorage.setItem(k, state),
      key,
      JSON.stringify({
        code,
        title: 'Missing font',
        desc: '',
        fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: '/blog/samples/post27/fonts/Nope.ttf' }],
      }),
    );
    await page.evaluateOnNewDocument(
      `window.__toasts = []; document.addEventListener('show-toast', (e) => window.__toasts.push(e.detail));`,
    );
    await page.goto(`${PAGES_URL}/workspace/new?import=${encodeURIComponent(key)}`, { waitUntil: 'domcontentloaded' });
    await until(
      page,
      `return __deep('new-workspace-view')?.shadowRoot?.querySelector('form .primary-btn') ? 1 : null;`,
      30_000,
    );
    await ev(page, `__deep('new-workspace-view').shadowRoot.querySelector('.primary-btn').click(); return 1;`);
    const toast = await until<{ title: string; items: string[] }>(
      page,
      `const t = window.__toasts.find((x) => x.title === 'Opened as your own workspace'); return t ? { title: t.title, message: t.message, items: t.items } : null;`,
      60_000,
    );
    const slugId = await until<string>(
      page,
      `return location.pathname.split('/')[2]?.includes('--') ? location.pathname.split('/')[2] : null;`,
      30_000,
    );
    const id = slugId?.split('--').at(-1) ?? '';
    if (id) made.push(id);
    const stopped = await until<string>(
      page,
      `const { store } = await import('/state/store.js'); return store.get('compilationError') ?? null;`,
      60_000,
    );
    check(
      'a font the blog doesn’t serve: the workspace is made without it, the toast says why, the program stops at its @font line',
      toast?.items?.[0] ===
        'Baumans-Regular.ttf couldn’t be fetched, so it wasn’t added (HTTP 404). Programs that load it stop at their @font line.' &&
        /line 1, col 1: @font file "\.\/fonts\/Baumans-Regular\.ttf" was not found/.test(stopped ?? ''),
      { toast, stopped },
    );
    await pause(500);
    await page.screenshot({ path: `${SHOTS}/font-not-fetched-light.png` });
    await context.close();
  }
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  for (const one of made) await api('DELETE', `/workspace/${one}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(RESULTS, `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`);
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
