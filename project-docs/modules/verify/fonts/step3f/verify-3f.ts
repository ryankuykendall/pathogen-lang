// Font files, build step 3f (note 108): a workspace with font files through
// every carrier on the dev stack, signed in, each copy compared file by file by
// sha256 with the original (as 3b's step 8, verify-3b-step8.ts).
//
// The workspace: main.pathogen loads fonts/Raleway-Bold.ttf and imports
// parts/badge.pathogen, which loads fonts/Raleway-Regular.woff (WOFF2 data);
// and an empty folder. The fonts are stored with PUT /workspace/:id/font and
// saved by their hashes, as the playground does. The carriers:
// 1. the playground loads it, autosave arms, and an edit's save still names
//    both fonts by hash (3a's first test, end to end);
// 2. Download workspace: the .zip holds each font's bytes; the CLI compiles the
//    unzipped folder, loading both fonts from it;
// 3. Copy Debug Info: each font file with its size;
// 4. Copy Workspace: the same files;
// 5. a snapshot (from the preview's files, fonts by hash), its page (the font
//    with its short note), then Start new workspace from it;
// 6. the .zip imported, and Upload files…: the door is shut (HOLDS_FONT_FILES),
//    so the fonts are left out with today's message; step 5 runs these again open;
// 7. submitted: the review card draws with Approve on (a font isn't unread);
//    Approve; the admin backfill script regenerates the drawing in Node;
// 8. approved: source.json lists each font by its size only, no hash; its hash
//    on the public file route is a plain 404; View source, signed out, shows the
//    font with the note that it stays with its owner; Open as new workspace
//    copies the texts, not the fonts, and its message names them.
// Also trap 7: the WOFF2 check's time in the browser.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step3f/verify-3f.ts

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const WORK = join(ROOT, 'tmp', 'fonts', 'step3f');
const DOWNLOADS = join(WORK, 'downloads');
const SHOTS = 'project-docs/modules/verify/fonts/step3f';
const RESULTS = 'project-docs/modules/verify/fonts/step3f/verify-3f-results.json';
const ADMIN_TOKEN = (readFileSync('api/.dev.vars', 'utf8').match(/^ADMIN_TOKEN=(.*)$/m)?.[1] ?? '').trim();
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 900)}`}`);
  results.push({ check: label, ok, ...(ok || detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};

const d1 = (sql: string): string =>
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql, '--json'],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  ).toString();

const tag = randomUUID().slice(0, 8);
const OWNER = { id: `v3f-${tag}`, token: `v3f-${randomUUID()}`, handle: `v3f${tag}` };
const NAME = `Font round trip ${tag}`;
const SEED_ADMIN_EMAIL = 'admin@seed.pathogen.studio';
const ADMIN_SESSION = `v3f-admin-${randomUUID()}`;

async function api(
  who: 'owner' | 'admin-token' | 'nobody',
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Record<string, unknown>> {
  const url = who === 'admin-token' ? `${DEV_API}${path}?token=${encodeURIComponent(ADMIN_TOKEN)}` : `${DEV_API}${path}`;
  const raw = body instanceof Uint8Array;
  const res = await fetch(url, {
    method,
    headers: {
      ...(who === 'owner' ? { Cookie: `pathogen_session=${OWNER.token}` } : {}),
      'Content-Type': raw ? 'application/octet-stream' : 'application/json',
      ...headers,
    },
    ...(body !== undefined ? { body: raw ? body : JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}

const BOLD_PATH = 'fonts/Raleway-Bold.ttf';
const WOFF2_PATH = 'fonts/Raleway-Regular.woff';
const BOLD = readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf'));
const WOFF2 = readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Regular.woff'));
const MAIN = [
  'import { badge } from "./parts/badge.pathogen";',
  '@font "./fonts/Raleway-Bold.ttf" 700;',
  'define ViewBox(0, 0, 240, 90);',
  "define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; text-anchor: middle; }",
  'rect(10, 10, 220, 70);',
  "layer('title').apply {",
  '  text(120, 57)`Gear Works`',
  '}',
  'log(badge);',
  '',
].join('\n');
const BADGE = 'module;\n@font "../fonts/Raleway-Regular.woff" 400;\nexport const badge = 7;\n';
const TEXTS: Record<string, string> = { 'main.pathogen': MAIN, 'parts/badge.pathogen': BADGE };
const FONTS: Record<string, Buffer> = { [BOLD_PATH]: BOLD, [WOFF2_PATH]: WOFF2 };
const sha = (content: string | Buffer): string => createHash('sha256').update(content).digest('hex');
const EXPECTED: Record<string, string> = {
  ...Object.fromEntries(Object.entries(TEXTS).map(([p, t]) => [p, sha(t)])),
  ...Object.fromEntries(Object.entries(FONTS).map(([p, b]) => [p, sha(b)])),
};
const TEXTS_ONLY = Object.fromEntries(Object.entries(TEXTS).map(([p, t]) => [p, sha(t)]));
const sorted = (o: Record<string, string>): string => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));

async function shasOf(id: string): Promise<Record<string, string>> {
  const got = (await api('owner', 'GET', `/workspace/${id}`)) as { files?: Record<string, { sha256: string }> };
  return Object.fromEntries(Object.entries(got.files ?? {}).map(([p, f]) => [p, f.sha256]));
}
const sameFiles = async (
  id: string,
  expected: Record<string, string> = EXPECTED,
): Promise<{ ok: boolean; got: Record<string, string> }> => {
  const got = await shasOf(id);
  return { ok: sorted(got) === sorted(expected), got };
};

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__q = (sel) => __deep('admin-moderation-view')?.shadowRoot.querySelector(sel);
  window.__card = (id) => __q('[data-action="approve"][data-id="' + id + '"]')?.closest('.card')
    ?? __q('[data-action="reject-start"][data-id="' + id + '"]')?.closest('.card');`;
const ev = async <T>(page: Page, src: string): Promise<T> => (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(250);
  }
  return null;
}
const VIEW = `__deep('new-workspace-view')?.shadowRoot`;
const newId = async (page: Page): Promise<string | null> =>
  until<string>(
    page,
    `const m = location.pathname.match(/^\\/workspace\\/(?:.*--)?([^/]+)$/); return m && m[1] !== 'new' ? m[1] : null;`,
    120_000,
  );
async function openWorkspace(page: Page, slugId: string): Promise<void> {
  await page.goto(`${PAGES_URL}/workspace/${slugId}`, { waitUntil: 'domcontentloaded' });
  await until(page, `return __deep('workspace-view') && !__deep('workspace-view')._loadingWorkspace && __deep('#snapshot-btn') ? 1 : null;`);
  await pause(800);
}
async function openMenu(page: Page): Promise<void> {
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('.menu-btn').click(); return 1;`);
  await pause(300);
}
/** A <source-files>'s font row and its place, once shown. */
async function fontShown(page: Page, sf: string, path: string): Promise<{ icon: boolean; info: string; copyOff: boolean } | null> {
  await ev(page, `${sf}?.shadowRoot.querySelector('.row.file[data-path="${path}"]')?.click(); return 1;`);
  return until(
    page,
    `const sf = ${sf}; if (!sf || sf.open !== ${JSON.stringify(path)}) return null;
     const r = sf.shadowRoot;
     const row = r.querySelector('.row.file[data-path="${path}"]');
     if (!r.querySelector('.code.font')) return null;
     return {
       icon: row?.querySelector('.icon path')?.getAttribute('d') === 'M3 19 8.5 5 14 19M5 14h7',
       info: (r.querySelector('.fontinfo')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
       copyOff: !!r.querySelector('.path .cp')?.disabled,
     };`,
    30_000,
  );
}

if (!ADMIN_TOKEN) throw new Error('api/.dev.vars has no ADMIN_TOKEN');
rmSync(WORK, { recursive: true, force: true });
mkdirSync(DOWNLOADS, { recursive: true });
mkdirSync(SHOTS, { recursive: true });
const now = Date.now();
const seedAdmin = (
  JSON.parse(d1(`SELECT id FROM users WHERE email_lower = '${SEED_ADMIN_EMAIL}'`)) as { results: { id: string }[] }[]
)[0].results[0];
const adminId = seedAdmin?.id ?? `v3f-admin-${tag}`;
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 3f', ${now}, ${now}); ` +
    (seedAdmin
      ? ''
      : `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${adminId}', '${SEED_ADMIN_EMAIL}', '${SEED_ADMIN_EMAIL}', 'v3fadmin${tag}', 'Admin', ${now}, ${now}); `) +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${ADMIN_SESSION}', '${adminId}', ${now}, ${now + 3_600_000});`,
);

const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1400,1000'] });
try {
  // ---- The original: texts created, fonts stored by themselves, then saved by hash ----
  const created = await api('owner', 'POST', '/workspace', {
    name: NAME,
    files: Object.fromEntries(Object.entries(TEXTS).map(([p, text]) => [p, { text }])),
    folders: ['drafts'],
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  const slug = created.slug as string;
  const slugId = `${slug}--${id}`;
  made.push(id);
  const stored: Record<string, unknown> = {};
  for (const [path, bytes] of Object.entries(FONTS)) {
    stored[path] = await api('owner', 'PUT', `/workspace/${id}/font`, new Uint8Array(bytes));
  }
  check(
    'each font is stored by itself, under the hash its bytes have',
    Object.entries(FONTS).every(([p, b]) => (stored[p] as { sha256?: string }).sha256 === sha(b)),
    stored,
  );
  const rev = ((await api('owner', 'GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  const saved = await api('owner', 'PUT', `/workspace/${id}`, {
    files: {
      ...Object.fromEntries(Object.keys(TEXTS).map((p) => [p, { sha256: EXPECTED[p] }])),
      ...Object.fromEntries(Object.keys(FONTS).map((p) => [p, { sha256: EXPECTED[p] }])),
    },
    folders: ['drafts'],
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  check('a save names the fonts by hash', saved.status === 200, saved);
  const original = await sameFiles(id);
  check('the original holds its two texts and two fonts', original.ok, original.got);

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  page.on('dialog', (d) => void d.accept());
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(DOWNLOADS) });
  await page.evaluateOnNewDocument(() => {
    const w = window as unknown as { __copied: string[]; __made: string[]; __toasts: unknown[] };
    w.__copied = [];
    w.__made = [];
    w.__toasts = [];
    document.addEventListener('show-toast', (e) => w.__toasts.push((e as CustomEvent).detail));
    if (navigator.clipboard) {
      navigator.clipboard.writeText = async (text: string) => {
        w.__copied.push(text);
      };
    }
    const realFetch = window.fetch.bind(window);
    window.fetch = async (url, init) => {
      const res = await realFetch(url, init);
      if (String(url).endsWith('/snapshots') && init?.method === 'POST') {
        const one = ((await res.clone().json().catch(() => null)) as { snapshot?: { id?: string } } | null)?.snapshot?.id;
        if (one) w.__made.push(one);
      }
      return res;
    };
  });

  // ---- 1. The playground loads it; an edit's save keeps the fonts ----
  await openWorkspace(page, slugId);
  const armed = await ev<{ enabled: boolean; message: string | null }>(
    page,
    `const v = __deep('workspace-view');
     return { enabled: !!(await import('/services/autosave.js')).autosave.isEnabled,
              message: v.shadowRoot.querySelector('.message, .workspace-message')?.textContent ?? null };`,
  );
  check('the playground loads the workspace with its fonts, and autosave arms', armed.enabled, armed);
  const loaded = await ev<{ fonts: Record<string, { sha256: string }>; texts: string[] }>(
    page,
    `const { store } = await import('/state/store.js');
     return { fonts: store.get('workspaceFonts'), texts: Object.keys(store.get('workspaceFiles')).sort() };`,
  );
  check(
    'the store holds each font by its hash, apart from the texts',
    loaded.fonts[BOLD_PATH]?.sha256 === EXPECTED[BOLD_PATH] &&
      loaded.fonts[WOFF2_PATH]?.sha256 === EXPECTED[WOFF2_PATH] &&
      sorted(Object.fromEntries(loaded.texts.map((t) => [t, '']))) === sorted({ 'main.pathogen': '', 'parts/badge.pathogen': '' }),
    loaded,
  );
  const EDITED = `${MAIN}// edited in the playground\n`;
  await ev(
    page,
    `const view = __deep('code-editor-pane')._editor; view.dispatch({ changes: { from: view.state.doc.length, insert: '// edited in the playground\\n' } }); return 1;`,
  );
  let afterEdit: Record<string, string> = {};
  // Autosave: 5 s after the change, 30 s at least after the load.
  for (let i = 0; i < 100; i++) {
    afterEdit = await shasOf(id);
    if (afterEdit['main.pathogen'] === sha(EDITED)) break;
    await pause(500);
  }
  check(
    'an edit saves, and the save still names both fonts by hash',
    afterEdit['main.pathogen'] === sha(EDITED) &&
      afterEdit[BOLD_PATH] === EXPECTED[BOLD_PATH] &&
      afterEdit[WOFF2_PATH] === EXPECTED[WOFF2_PATH],
    afterEdit,
  );
  // Back as it was, so every copy compares with EXPECTED.
  const back = ((await api('owner', 'GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  await api('owner', 'PUT', `/workspace/${id}`, {
    files: Object.fromEntries(Object.keys(EXPECTED).map((p) => [p, { sha256: EXPECTED[p] }])),
    folders: ['drafts'],
    entryPoints: ['main.pathogen'],
    baseRev: back,
  });
  // The reverted text is stored again only if a save named it; send it as text when it isn't.
  if (!(await sameFiles(id)).ok) {
    const rev2 = ((await api('owner', 'GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
    await api('owner', 'PUT', `/workspace/${id}`, {
      files: {
        ...Object.fromEntries(Object.entries(TEXTS).map(([p, text]) => [p, { text }])),
        ...Object.fromEntries(Object.keys(FONTS).map((p) => [p, { sha256: EXPECTED[p] }])),
      },
      folders: ['drafts'],
      entryPoints: ['main.pathogen'],
      baseRev: rev2,
    });
  }
  check('the original is back as it was', (await sameFiles(id)).ok, await shasOf(id));

  // Trap 7: the WOFF2 check in the browser (the playground's decoder), and the plain TrueType one.
  await openWorkspace(page, slugId);
  const timing = await ev<{ woff2: number[]; ttf: number[]; ok: boolean }>(
    page,
    `const { decodeWoff2 } = await import('/services/font-loader.js');
     const read = async (p) => new Uint8Array(await (await fetch('${DEV_API}/workspace/${id}/file/' + p, { credentials: 'include' })).arrayBuffer());
     const woff2 = await read('${EXPECTED[WOFF2_PATH]}');
     const ttf = await read('${EXPECTED[BOLD_PATH]}');
     const time = async (bytes, decode) => { const t = performance.now(); const c = await PathogenLang.checkFontFile(bytes, decode); return [performance.now() - t, c.ok]; };
     const w = [], t = []; let ok = true;
     for (let i = 0; i < 5; i++) { const [ms, good] = await time(woff2, decodeWoff2); w.push(Math.round(ms * 10) / 10); ok = ok && good; }
     for (let i = 0; i < 5; i++) { const [ms, good] = await time(ttf); t.push(Math.round(ms * 10) / 10); ok = ok && good; }
     return { woff2: w, ttf: t, ok };`,
  );
  check(`the WOFF2 check passes in the browser (${WOFF2.length} bytes): ${JSON.stringify(timing)}`, timing.ok, timing);

  // ---- 2. Download workspace, and the CLI ----
  await openMenu(page);
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('[data-action="download-workspace"]').click(); return 1;`);
  const zipName = `${NAME.replace(/ /g, '-')}.zip`;
  const zipPath = join(DOWNLOADS, zipName);
  for (let i = 0; i < 100 && !existsSync(zipPath); i++) await pause(200);
  check('Download workspace saves the .zip', existsSync(zipPath), zipName);
  const unzipped = join(WORK, 'unzipped');
  execFileSync('unzip', ['-q', '-o', zipPath, '-d', unzipped]);
  const folder = join(unzipped, zipName.replace(/\.zip$/, ''));
  const inZip = Object.fromEntries(
    Object.keys(EXPECTED).map((p) => [p, existsSync(join(folder, p)) ? sha(readFileSync(join(folder, p))) : 'missing']),
  );
  check(
    'the .zip holds every file, each font byte for byte, the empty folder and pathogen.json',
    sorted(inZip) === sorted(EXPECTED) && existsSync(join(folder, 'drafts')) && existsSync(join(folder, 'pathogen.json')),
    inZip,
  );
  const cli = spawnSync('npx', ['tsx', join(ROOT, 'src', 'cli.ts'), folder, '--print-logs', '--offline'], {
    encoding: 'utf-8',
  });
  check(
    'the CLI compiles the unzipped folder, loading both fonts from it',
    cli.status === 0 && cli.stderr.includes('badge = 7') && !cli.stderr.includes('was not found'),
    { status: cli.status, stdout: cli.stdout.slice(0, 200), stderr: cli.stderr.slice(-400) },
  );

  // ---- 3. Copy Debug Info ----
  await openMenu(page);
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('[data-action="copy-debug-info"]').click(); return 1;`);
  const report = await until<string>(page, `return window.__copied.find((t) => t.includes('## Files')) ?? null;`, 15_000);
  const fontLines = (report ?? '').split('\n').filter((l) => l.includes('font file,'));
  check(
    'Copy Debug Info lists each font file with its size, never its contents',
    fontLines.length === 2 &&
      fontLines.some((l) => l.startsWith(`- ${BOLD_PATH}: font file, `)) &&
      fontLines.some((l) => l.startsWith(`- ${WOFF2_PATH}: font file, `)),
    fontLines.length > 0 ? fontLines : (report ?? '').slice(0, 800),
  );

  // ---- 4. Copy Workspace ----
  await page.goto(`${PAGES_URL}/workspace/new?copyFrom=${id}`, { waitUntil: 'domcontentloaded' });
  await until(page, `const n = ${VIEW}?.querySelector('[name="name"]'); return n && n.value.endsWith('(Copy)') ? 1 : null;`);
  await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
  const copied = await newId(page);
  if (copied) made.push(copied);
  const copiedFiles = copied ? await sameFiles(copied) : null;
  check('Copy Workspace: the same files, the fonts too', !!copiedFiles?.ok, copiedFiles?.got ?? copied);

  // ---- 5. A snapshot, its page, then Start new workspace from it ----
  await openWorkspace(page, slugId);
  await until(page, `const b = __deep('#snapshot-btn'); return b && !b.disabled ? 1 : null;`);
  await ev(page, `__deep('#snapshot-btn').click(); return 1;`);
  await until(page, `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('[data-act=save]') ? 1 : null;`);
  await ev(page, `document.querySelector('snapshot-popover').shadowRoot.querySelector('[data-act=save]').click(); return 1;`);
  const snapId = await until<string>(page, `return window.__made?.[0] ?? null;`);
  check('a snapshot is saved', !!snapId);
  const snapManifest = snapId
    ? ((await api('owner', 'GET', `/snapshot/${snapId}/files`)) as { files?: Record<string, { sha256?: string; deferred?: boolean }> })
    : {};
  check(
    'the snapshot keeps each font by its hash',
    snapManifest.files?.[BOLD_PATH]?.sha256 === EXPECTED[BOLD_PATH] && snapManifest.files?.[WOFF2_PATH]?.sha256 === EXPECTED[WOFF2_PATH],
    snapManifest.files,
  );
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((t: string) => localStorage.setItem('pathogen-theme', t), theme);
    await page.goto(`${PAGES_URL}/workspace/${slugId}/snapshots/1`, { waitUntil: 'domcontentloaded' });
    const MW = `__deep('workspace-snapshots-view')?.shadowRoot.querySelector('mini-workspace')`;
    const SF = `${MW}?.shadowRoot.querySelector('source-files')`;
    await until(page, `return ${SF} ? 1 : null;`);
    await ev(page, `${MW}.setAttribute('code-open', ''); return 1;`);
    await until(page, `return ${SF}?.shadowRoot.querySelector('.row.file[data-path="${BOLD_PATH}"]') ? 1 : null;`);
    const shown = await fontShown(page, SF, BOLD_PATH);
    check(
      `${theme}: the snapshot's page shows the font by name and size, with its short note, never "couldn't be read"`,
      !!shown && shown.icon && shown.copyOff && /^Raleway-Bold\.ttf · \d+ KB A font file: it has no text to show here\.$/.test(shown.info),
      shown,
    );
    await pause(400);
    await page.screenshot({ path: `${SHOTS}/snapshot-page-${theme}.png` });
  }
  await page.evaluate(() => localStorage.setItem('pathogen-theme', 'light'));
  const started = snapId ? await api('owner', 'POST', `/snapshot/${snapId}/workspace`, undefined, { 'X-Pathogen-Snapshot': '1' }) : {};
  const fromSnapshot = started.id as string | undefined;
  if (fromSnapshot) made.push(fromSnapshot);
  const snapFiles = fromSnapshot ? await sameFiles(fromSnapshot) : null;
  check('Start new workspace from the snapshot: the same files, the fonts too', !!snapFiles?.ok, snapFiles?.got ?? started);

  // ---- 6. The door is shut: the .zip's import and an upload leave the fonts out, as today ----
  await page.goto(`${PAGES_URL}/workspace/new`, { waitUntil: 'domcontentloaded' });
  await until(page, `return ${VIEW}?.querySelector('.import-section') ? 1 : null;`);
  const [chooser] = await Promise.all([
    page.waitForFileChooser({ timeout: 5000 }),
    ev(page, `${VIEW}.querySelector('[data-project="zip"]').click(); return 1;`),
  ]);
  await chooser.accept([zipPath]);
  await until(page, `const w = ${VIEW}?.querySelector('.project-head .what')?.textContent; return w && w !== 'Reading…' ? 1 : null;`);
  const importText = await ev<string>(page, `return (${VIEW}.textContent ?? '').replace(/\\s+/g, ' ');`);
  check(
    'the .zip import leaves the fonts out with today’s message (the door shut until step 5)',
    importText.includes(`${BOLD_PATH}: the playground can't load font files yet`) &&
      importText.includes(`${WOFF2_PATH}: the playground can't load font files yet`),
    importText.slice(0, 900),
  );
  await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
  const imported = await newId(page);
  if (imported) made.push(imported);
  const importedFiles = imported ? await sameFiles(imported, TEXTS_ONLY) : null;
  check('the .zip imported: its texts, whole', !!importedFiles?.ok, importedFiles?.got ?? imported);

  // ---- 7. The review screen, as the admin; Approve; the backfill script ----
  await api('owner', 'POST', `/workspace/${id}/submit-for-review`);
  const reviewer = await browser.createBrowserContext();
  const admin = await reviewer.newPage();
  await admin.setViewport({ width: 1440, height: 900 });
  const adminErrors: string[] = [];
  admin.on('pageerror', (e) => adminErrors.push(e.message));
  await admin.setCookie({ name: 'pathogen_session', value: ADMIN_SESSION, domain: 'localhost', path: '/' });
  await admin.goto(`${PAGES_URL}/admin/moderation`, { waitUntil: 'domcontentloaded' });
  const reviewCard = await until<{ paths: number; approveOff: boolean; why: string | null }>(
    admin,
    `const c = __card('${id}'); if (!c) return null;
     const paths = c.querySelectorAll('.thumb svg path').length;
     const why = c.querySelector('.why')?.textContent ?? null;
     if (paths === 0 && !why) return null;
     return { paths, approveOff: c.querySelector('[data-action="approve"]').disabled, why };`,
  );
  check(
    'the review card draws, and Approve is on: a font isn’t a file nobody has seen',
    !!reviewCard && reviewCard.paths > 0 && !reviewCard.approveOff && reviewCard.why === null,
    reviewCard,
  );
  await admin.screenshot({ path: `${SHOTS}/review-card-light.png` });
  await ev(admin, `__card('${id}').querySelector('[data-action="approve"]').click(); return 1;`);
  await until(admin, `return __card('${id}') ? null : 1;`);
  check('no page errors on the review screen', adminErrors.length === 0, adminErrors);
  await reviewer.close();
  let backfill = '';
  try {
    backfill = execFileSync('npx', ['tsx', 'scripts/backfill-approval-svgs.ts', '--only', id], {
      env: { ...process.env, ADMIN_TOKEN },
      stdio: ['pipe', 'pipe', 'pipe'],
    }).toString();
  } catch (err) {
    backfill = `${(err as { stdout?: Buffer }).stdout?.toString() ?? ''}${(err as Error).message}`;
  }
  check('the admin backfill script regenerates the drawing in Node, leaving the fonts unread', /✓/.test(backfill) && !/✗/.test(backfill), backfill.split('\n').slice(-8));

  // ---- 8. Approved: source.json, the font route, View source signed out, Open as new workspace ----
  // What the Pages worker reads source.json from: the API's own answer, file by file.
  const apiSource = (await (await fetch(`${DEV_API}/approval-source/${id}`)).json().catch(() => ({}))) as {
    files?: Record<string, Record<string, unknown>>;
  };
  check(
    'the API’s approval source sends each font by its size only, withheld',
    Object.keys(FONTS).every((p) => apiSource.files?.[p]?.withheld === true),
    apiSource.files ?? apiSource,
  );
  const sourceResponse = await fetch(`${PAGES_URL}/u/${OWNER.handle}/${slug}/source.json`);
  const sourceJson = (await sourceResponse.json().catch(() => ({}))) as {
    files?: Record<string, Record<string, unknown>>;
  };
  const raw = JSON.stringify(sourceJson);
  const sourceFiles = sourceJson.files ?? {};
  check(
    'source.json lists each font by its size only: withheld, and its hash nowhere',
    Object.keys(FONTS).every((p) => sourceFiles[p]?.withheld === true && sourceFiles[p]?.size === FONTS[p].length) &&
      Object.keys(FONTS).every((p) => !raw.includes(EXPECTED[p])),
    sourceJson.files ? Object.fromEntries(Object.keys(FONTS).map((p) => [p, sourceFiles[p]])) : { status: sourceResponse.status, raw: raw.slice(0, 400) },
  );
  const fontRoute = await fetch(`${DEV_API}/approval-source/${id}/file/${EXPECTED[BOLD_PATH]}`);
  const unnamedRoute = await fetch(`${DEV_API}/approval-source/${id}/file/${'0'.repeat(64)}`);
  const [fontBody, unnamedBody] = [await fontRoute.text(), await unnamedRoute.text()];
  check(
    'asking the public route for a font’s hash answers as for a hash it doesn’t name',
    fontRoute.status === 404 && fontBody === unnamedBody,
    { status: fontRoute.status, fontBody, unnamedBody },
  );
  for (const theme of ['light', 'dark'] as const) {
    const outside = await browser.createBrowserContext();
    const visitor = await outside.newPage();
    await visitor.setViewport({ width: 1440, height: 1000 });
    const visitorErrors: string[] = [];
    visitor.on('pageerror', (e) => visitorErrors.push(e.message));
    await visitor.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
    await visitor.goto(`${PAGES_URL}/u/${OWNER.handle}/${slug}`, { waitUntil: 'domcontentloaded' });
    await ev(visitor, `const d = document.querySelector('details.detail-source-disclosure'); d.open = true; d.dispatchEvent(new Event('toggle')); return 1;`);
    const SF = `document.querySelector('source-files')`;
    await until(visitor, `const sf = ${SF}; return sf && !sf.files.some((f) => f.pending) ? 1 : null;`);
    const shown = await fontShown(visitor, SF, BOLD_PATH);
    check(
      `${theme}: View source, signed out: the font by name and size, with the note that it stays with its owner`,
      !!shown && shown.icon && shown.copyOff && /^Raleway-Bold\.ttf · \d+ KB Font files stay with the workspace’s owner: /.test(shown.info),
      shown,
    );
    await ev(visitor, `document.querySelector('details.detail-source-disclosure').scrollIntoView({ block: 'start' }); return 1;`);
    await pause(600);
    await visitor.screenshot({ path: `${SHOTS}/view-source-${theme}.png` });
    check(`${theme}: no page errors on the public page, signed out`, visitorErrors.length === 0, visitorErrors);
    await outside.close();
  }
  await page.goto(`${PAGES_URL}/workspace/new?fromHandle=${OWNER.handle}&fromSlug=${slug}`, { waitUntil: 'domcontentloaded' });
  await until(page, `const n = ${VIEW}?.querySelector('[name="name"]'); return n && n.value.endsWith('(Copy)') ? 1 : null;`);
  await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
  const forked = await newId(page);
  if (forked) made.push(forked);
  const forkedFiles = forked ? await sameFiles(forked, TEXTS_ONLY) : null;
  if (!forkedFiles?.ok) await page.screenshot({ path: join(WORK, 'open-as-new-failed.png') });
  check('Open as new workspace: the texts, not the fonts', !!forkedFiles?.ok, {
    got: forkedFiles?.got ?? forked,
    page: await ev(page, `return location.pathname + ' | ' + (${VIEW}?.textContent ?? '').replace(/\\s+/g, ' ').slice(0, 400);`).catch(
      () => null,
    ),
  });
  const toast = await until<{ title: string; message: string; items: string[] }>(
    page,
    `return window.__toasts.find((t) => t.title === 'Opened as your own workspace') ?? null;`,
    15_000,
  );
  check(
    'its message names the fonts left out',
    toast?.message === 'Font files stay with their owner, so these weren’t copied:' &&
      JSON.stringify(toast.items) === JSON.stringify([BOLD_PATH, WOFF2_PATH]),
    toast,
  );
  await pause(800);
  await page.screenshot({ path: `${SHOTS}/open-as-new-light.png` });

  check('no page errors in the workspace pages', errors.length === 0, errors);
} catch (err) {
  check('the run', false, (err as Error).message);
} finally {
  for (const one of made) await api('owner', 'DELETE', `/workspace/${one}`);
  d1(
    `DELETE FROM sessions WHERE token IN ('${OWNER.token}', '${ADMIN_SESSION}'); DELETE FROM users WHERE id = '${OWNER.id}';` +
      (seedAdmin ? '' : ` DELETE FROM users WHERE id = '${adminId}';`),
  );
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(RESULTS, `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`);
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
