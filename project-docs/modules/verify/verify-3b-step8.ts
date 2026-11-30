// Phase 3b, step 8 (note 99; note 91's row: "Upload, project import, Download
// workspace, snapshots, Copy Workspace, public pages and the review viewer,
// Copy Debug Info. Done when each one round-trips a workspace with
// data/cities.csv"). 3a's round trip (verify-3a-step8e.ts) with CSV and TSV
// files, on the dev stack, signed in. Each copy is compared file by file, by
// sha256, with the original.
//
// The workspace: main.pathogen imports data/cities.csv (1.5 MB, with ø and a
// postcode 0150), data/stations.tsv (1 MB: past the 2 MB of data an answer
// carries, so it loads by its hash), data/prices.csv (semicolons, read with a
// format kept in parts/formats.pathogen) and data/empty.csv (empty, as a new
// CSV starts); and an empty folder. The carriers:
// 1. Download workspace: the .zip holds every file whole; the CLI compiles
//    the unzipped folder, reading the CSV and TSV files;
// 2. the .zip imported as a new workspace;
// 3. Copy Workspace;
// 4. a snapshot, then Start new workspace from it; the snapshot's page shows
//    the CSV with the sheet, highlighted as a table;
// 5. Upload files… of the unzipped data files, the empty one included;
// 6. Copy Debug Info: each data file the main reaches, fenced by its format;
// 7. submitted: the review screen, as the seed admin, draws the card from the
//    CSV and the TSV (read by its hash) with Approve on; Approve keeps that
//    drawing; the admin backfill script regenerates it in Node;
// 8. approved: the public page's View source, signed out, shows the CSV and
//    the TSV (read by its hash) with the sheet, highlighted as tables, from
//    the small highlight bundle; then Open as new workspace.
// Screenshots go to project-docs/modules/verify/3b-step8/.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/verify-3b-step8.ts

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const WORK = join(ROOT, 'tmp', 'phase3', 'step8');
const DOWNLOADS = join(WORK, 'downloads');
const SHOTS = 'project-docs/modules/verify/3b-step8';
const RESULTS = 'project-docs/modules/verify/verify-3b-step8-results.json';
const ADMIN_TOKEN = (readFileSync('api/.dev.vars', 'utf8').match(/^ADMIN_TOKEN=(.*)$/m)?.[1] ?? '').trim();
const MB = 1024 * 1024;
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 900)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

const d1 = (sql: string): string =>
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql, '--json'],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  ).toString();

const tag = randomUUID().slice(0, 8);
const OWNER = { id: `v3b8-${tag}`, token: `v3b8-${randomUUID()}`, handle: `v3b8${tag}` };
const NAME = `CSV round trip ${tag}`;
// The review screen, as the seed admin (in the dev ADMIN_EMAILS), with a throwaway session.
const SEED_ADMIN_EMAIL = 'admin@seed.pathogen.studio';
const ADMIN_SESSION = `v3b8-admin-${randomUUID()}`;
/** Whether path data draws a circle of radius r (absolute or relative arcs). */
const hasRadius = (d: string, r: number): boolean => new RegExp(`[Aa] ?${r} ${r} `).test(d.replace(/,/g, ' '));

async function api(
  who: 'owner' | 'admin-token',
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Record<string, unknown>> {
  const url = who === 'admin-token' ? `${DEV_API}${path}?token=${encodeURIComponent(ADMIN_TOKEN)}` : `${DEV_API}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      ...(who === 'owner' ? { Cookie: `pathogen_session=${OWNER.token}` } : {}),
      'Content-Type': 'application/json',
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}

/** Rows after a header and its first rows, to about `bytes`. */
function table(head: string[], bytes: number, row: (i: number) => string): string {
  const lines = [...head];
  let size = lines.join('\n').length + 1;
  for (let i = 0; ; i++) {
    const line = row(i);
    if (size + line.length + 1 > bytes) break;
    lines.push(line);
    size += line.length + 1;
  }
  return `${lines.join('\n')}\n`;
}

const MAIN = [
  'import cities from "./data/cities.csv";',
  'import stations from "./data/stations.tsv";',
  'import prices from "./data/prices.csv" with semis;',
  'import none from "./data/empty.csv";',
  'import { semis } from "./parts/formats.pathogen";',
  'define ViewBox(0, 0, 200, 100);',
  'circle(40, 50, cities[0].r);',
  'circle(130, 50, stations[0].r);',
  'log(prices.length, none.length);',
  '',
].join('\n');
const FORMATS = 'module;\nexport const semis = { delimiter: ";", decimal: "," };\n';
const CITIES = table(
  ['name,r,population,postcode', 'Tromsø,10,77000,0150', 'Bergen,6,286000,5003'],
  Math.floor(1.5 * MB),
  (i) => `City${i},5,${1000 + i},${1000 + (i % 9000)}`,
);
const STATIONS = table(['name\tr\tdepth', 'Blindern\t25\t94'], 1 * MB, (i) => `S${i}\t3\t${i % 500}`);
const PRICES = 'part;price\nbolt;1,5\nnut;0,25\n';
const TEXTS: Record<string, string> = {
  'main.pathogen': MAIN,
  'parts/formats.pathogen': FORMATS,
  'data/cities.csv': CITIES,
  'data/stations.tsv': STATIONS,
  'data/prices.csv': PRICES,
  'data/empty.csv': '',
};
const DATA = ['data/cities.csv', 'data/stations.tsv', 'data/prices.csv', 'data/empty.csv'];
/** A text's sha256 (as UTF-8), or a file's bytes' as they are. */
const sha = (content: string | Buffer): string => createHash('sha256').update(content).digest('hex');
const EXPECTED = Object.fromEntries(Object.entries(TEXTS).map(([p, t]) => [p, sha(t)]));
const sorted = (o: Record<string, string>): string => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));

/** A workspace's files as the server holds them, by path: each one's sha256. */
async function shasOf(id: string): Promise<Record<string, string>> {
  const got = (await api('owner', 'GET', `/workspace/${id}`)) as { files?: Record<string, { sha256: string }> };
  return Object.fromEntries(Object.entries(got.files ?? {}).map(([p, f]) => [p, f.sha256]));
}
const sameFiles = async (id: string): Promise<{ ok: boolean; got: Record<string, string> }> => {
  const got = await shasOf(id);
  return { ok: sorted(got) === sorted(EXPECTED), got };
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
  // A line of a CodeMirror view as runs of text with their colour and weight.
  window.__runs = (root, lineIndex) => {
    const line = root.querySelectorAll('.cm-line')[lineIndex];
    if (!line) return null;
    const runs = [];
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const style = getComputedStyle(node.parentElement);
      runs.push({ text: node.textContent, color: style.color, weight: style.fontWeight, styled: node.parentElement !== line });
    }
    return { runs, plain: getComputedStyle(line).color };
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
/** After Create Workspace: the new workspace's id from the address. */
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

interface Run {
  text: string;
  color: string;
  weight: string;
  styled: boolean;
}
type Line = { runs: Run[]; plain: string } | null;
/** The run holding `cell` as a whole cell. */
const runOf = (line: Line, cell: string, delimiter = ','): Run | null =>
  line?.runs.find((r) => r.text === cell || r.text.split(delimiter).map((p) => p.trim()).includes(cell)) ?? null;

/**
 * A <source-files> showing `path` as a table: the sheet on its row, the header
 * bold, `number` a number, `plainCell` plain. `sf` finds the element.
 */
async function viewerShowsTable(
  page: Page,
  sf: string,
  path: string,
  cells: { number: string; plainCell?: string; delimiter: string },
): Promise<{ ok: boolean; detail: unknown }> {
  await ev(page, `${sf}.shadowRoot.querySelector('.row.file[data-path="${path}"]')?.click(); return 1;`);
  const shown = await until<{ header: Line; row: Line; sheet: boolean; length: number }>(
    page,
    `const sf = ${sf}; if (!sf || sf.open !== ${JSON.stringify(path)} || !sf.shadowRoot.querySelector('.cm-line')) return null;
     const row = window.__runs(sf.shadowRoot, 1);
     if (!row || !row.runs.some((r) => r.styled)) return null;
     return {
       header: window.__runs(sf.shadowRoot, 0),
       row,
       sheet: (sf.shadowRoot.querySelector('.row.file[data-path="${path}"] .icon')?.innerHTML ?? '').includes('M3 9h18'),
       length: sf.shownText.length,
     };`,
    30_000,
  );
  if (!shown) return { ok: false, detail: 'not shown as a table' };
  const number = runOf(shown.row, cells.number, cells.delimiter);
  const headerCell = shown.header?.runs.find((r) => r.text.trim() !== '' && r.text !== cells.delimiter);
  const ok =
    shown.sheet &&
    shown.length === TEXTS[path].length &&
    number !== null &&
    number.color !== shown.row?.plain &&
    Number(headerCell?.weight ?? 0) >= 600 &&
    (cells.plainCell === undefined || runOf(shown.row, cells.plainCell, cells.delimiter)?.color === shown.row?.plain);
  return { ok, detail: shown };
}

if (!ADMIN_TOKEN) throw new Error('api/.dev.vars has no ADMIN_TOKEN');
rmSync(WORK, { recursive: true, force: true });
mkdirSync(DOWNLOADS, { recursive: true });
mkdirSync(SHOTS, { recursive: true });
const now = Date.now();
const seedAdmin = (
  JSON.parse(d1(`SELECT id FROM users WHERE email_lower = '${SEED_ADMIN_EMAIL}'`)) as { results: { id: string }[] }[]
)[0].results[0];
const adminId = seedAdmin?.id ?? `v3b8-admin-${tag}`;
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify 3b 8', ${now}, ${now}); ` +
    (seedAdmin
      ? ''
      : `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${adminId}', '${SEED_ADMIN_EMAIL}', '${SEED_ADMIN_EMAIL}', 'v3b8admin${tag}', 'Admin', ${now}, ${now}); `) +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${ADMIN_SESSION}', '${adminId}', ${now}, ${now + 3_600_000});`,
);

const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1400,1000'] });
try {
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
  const original = await sameFiles(id);
  check('the original holds its six files, the empty CSV among them', original.ok, original.got);

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  page.on('dialog', (d) => void d.accept());
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(DOWNLOADS) });
  // The clipboard's write is caught on the page (headless Chrome's needs a permission), and each snapshot made.
  await page.evaluateOnNewDocument(() => {
    const w = window as unknown as { __copied: string[]; __made: string[] };
    w.__copied = [];
    w.__made = [];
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

  // ---- 1. Download workspace, and the CLI ----
  await openWorkspace(page, slugId);
  // The preview draws in an iframe of its own.
  const drawn = await until<number>(
    page,
    `const p = [];
     const walk = (root) => {
       for (const x of root.querySelectorAll('path')) p.push(x.getAttribute('d') || '');
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot);
         if (el.tagName === 'IFRAME') { try { if (el.contentDocument) walk(el.contentDocument); } catch (e) {} }
       }
     };
     walk(document);
     return p.some((d) => / a 10 10 /.test(d)) && p.some((d) => / a 25 25 /.test(d)) ? 1 : null;`,
  );
  check('the workspace draws from its CSV and its TSV (read by its hash)', drawn === 1);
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
    // The bytes as unzipped, not decoded: a mark or line ends added would change them.
    Object.keys(TEXTS).map((p) => [p, existsSync(join(folder, p)) ? sha(readFileSync(join(folder, p))) : 'missing']),
  );
  check(
    'the .zip holds every file whole (the empty CSV too), the empty folder and pathogen.json',
    sorted(inZip) === sorted(EXPECTED) && existsSync(join(folder, 'drafts')) && existsSync(join(folder, 'pathogen.json')),
    inZip,
  );
  const cli = spawnSync('npx', ['tsx', join(ROOT, 'src', 'cli.ts'), folder, '--print-logs'], {
    encoding: 'utf-8',
    env: { ...process.env, PATHOGEN_OFFLINE: '1' },
  });
  check(
    'the CLI compiles the unzipped folder, reading the CSV, the TSV, the format’s CSV and the empty one',
    cli.status === 0 &&
      /[Aa] 10 10 /.test(cli.stdout) &&
      /[Aa] 25 25 /.test(cli.stdout) &&
      cli.stderr.includes('[line 9] prices.length = 2 none.length = 0'),
    { status: cli.status, stdout: cli.stdout.slice(0, 200), stderr: cli.stderr.slice(-300) },
  );

  // ---- 6. Copy Debug Info (the main shown) ----
  await openMenu(page);
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('[data-action="copy-debug-info"]').click(); return 1;`);
  const report = await until<string>(page, `return window.__copied.find((t) => t.includes('## Files')) ?? null;`, 15_000);
  const files = report ? report.slice(report.indexOf('## Files')) : '';
  /** A data file's section: its heading, and the start of its fenced lines. */
  const section = (path: string): string => {
    const at = files.indexOf(`### ${path} (`);
    return at === -1 ? '' : files.slice(at, files.indexOf('\n### ', at + 1) === -1 ? undefined : files.indexOf('\n### ', at + 1));
  };
  const cities = section('data/cities.csv');
  check(
    'Copy Debug Info: cities.csv, fenced as csv, its first 20 lines, then how many more',
    cities.startsWith('### data/cities.csv (data file, ') &&
      cities.includes('```csv\nname,r,population,postcode\nTromsø,10,77000,0150\n') &&
      /…[\d,]+ more lines/.test(cities),
    cities.slice(0, 300) || files.slice(0, 600),
  );
  const stations = section('data/stations.tsv');
  check(
    'Copy Debug Info: stations.tsv (loaded by its hash), fenced as tsv',
    stations.includes('```tsv\nname\tr\tdepth\nBlindern\t25\t94\n'),
    stations.slice(0, 300) || files.slice(0, 600),
  );
  check(
    'Copy Debug Info: prices.csv, read through the module’s format, fenced as csv',
    section('data/prices.csv').includes('```csv\npart;price\nbolt;1,5\n'),
    section('data/prices.csv').slice(0, 300),
  );
  check(
    'Copy Debug Info: the empty CSV, listed as 0 B',
    section('data/empty.csv').startsWith('### data/empty.csv (data file, 0 B'),
    section('data/empty.csv').slice(0, 200) || files.slice(-600),
  );

  // ---- 2. The .zip imported as a new workspace ----
  await page.goto(`${PAGES_URL}/workspace/new`, { waitUntil: 'domcontentloaded' });
  await until(page, `return ${VIEW}?.querySelector('.import-section') ? 1 : null;`);
  const [chooser] = await Promise.all([
    page.waitForFileChooser({ timeout: 5000 }),
    ev(page, `${VIEW}.querySelector('[data-project="zip"]').click(); return 1;`),
  ]);
  await chooser.accept([zipPath]);
  await until(page, `const w = ${VIEW}?.querySelector('.project-head .what')?.textContent; return w && w !== 'Reading…' ? 1 : null;`);
  const card = await ev<{ path: string; sheet: boolean }[]>(
    page,
    `return [...${VIEW}.querySelectorAll('li.data')].map((li) => ({ path: li.querySelector('.p').firstChild?.textContent ?? li.textContent, sheet: li.innerHTML.includes('M3 9h18') }));`,
  );
  check(
    'the import’s card lists the data files, the CSV and TSV ones with the sheet',
    card.length === 4 && card.every((c) => c.sheet),
    card,
  );
  await page.screenshot({ path: `${SHOTS}/import-card-light.png` });
  await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
  const imported = await newId(page);
  if (imported) made.push(imported);
  const importedFiles = imported ? await sameFiles(imported) : null;
  check('the .zip imported: the same files', !!importedFiles?.ok, importedFiles?.got ?? imported);

  // ---- 3. Copy Workspace ----
  await page.goto(`${PAGES_URL}/workspace/new?copyFrom=${id}`, { waitUntil: 'domcontentloaded' });
  await until(page, `const n = ${VIEW}?.querySelector('[name="name"]'); return n && n.value.endsWith('(Copy)') ? 1 : null;`);
  await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
  const copied = await newId(page);
  if (copied) made.push(copied);
  const copiedFiles = copied ? await sameFiles(copied) : null;
  check('Copy Workspace: the same files', !!copiedFiles?.ok, copiedFiles?.got ?? copied);

  // ---- 4. A snapshot, its page, then Start new workspace from it ----
  await openWorkspace(page, slugId);
  await until(page, `const b = __deep('#snapshot-btn'); return b && !b.disabled ? 1 : null;`);
  await ev(page, `__deep('#snapshot-btn').click(); return 1;`);
  await until(page, `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('[data-act=save]') ? 1 : null;`);
  await ev(page, `document.querySelector('snapshot-popover').shadowRoot.querySelector('[data-act=save]').click(); return 1;`);
  const snapId = await until<string>(page, `return window.__made?.[0] ?? null;`);
  check('a snapshot is saved', !!snapId);
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((t: string) => localStorage.setItem('pathogen-theme', t), theme);
    await page.goto(`${PAGES_URL}/workspace/${slugId}/snapshots/1`, { waitUntil: 'domcontentloaded' });
    const MW = `__deep('workspace-snapshots-view')?.shadowRoot.querySelector('mini-workspace')`;
    const SF = `${MW}?.shadowRoot.querySelector('source-files')`;
    await until(page, `return ${SF} ? 1 : null;`);
    // The code panel opens on its button; as 3a's check did, open it directly.
    await ev(page, `${MW}.setAttribute('code-open', ''); return 1;`);
    await until(page, `return ${SF}?.shadowRoot.querySelector('.row.file[data-path="data/cities.csv"]') ? 1 : null;`);
    const snapTable = await viewerShowsTable(page, SF, 'data/stations.tsv', { number: '25', delimiter: '\t' });
    check(`${theme}: the snapshot’s page shows stations.tsv (by its hash) whole, with the sheet, as a table`, snapTable.ok, snapTable.detail);
    await pause(400);
    await page.screenshot({ path: `${SHOTS}/snapshot-page-${theme}.png` });
  }
  await page.evaluate(() => localStorage.setItem('pathogen-theme', 'light'));
  const started = snapId ? await api('owner', 'POST', `/snapshot/${snapId}/workspace`, undefined, { 'X-Pathogen-Snapshot': '1' }) : {};
  const fromSnapshot = started.id as string | undefined;
  if (fromSnapshot) made.push(fromSnapshot);
  const snapFiles = fromSnapshot ? await sameFiles(fromSnapshot) : null;
  check('Start new workspace from the snapshot: the same files', !!snapFiles?.ok, snapFiles?.got ?? started);

  // ---- 5. Upload files… of the unzipped data files ----
  const target = await api('owner', 'POST', '/workspace', {
    name: `Uploads ${tag}`,
    files: { 'main.pathogen': { text: 'circle(50, 50, 20);\n' } },
    entryPoints: ['main.pathogen'],
  });
  const targetId = target.id as string;
  made.push(targetId);
  await openWorkspace(page, `${target.slug as string}--${targetId}`);
  const tree = `__deep('file-tree').shadowRoot`;
  const rect = async (sel: string): Promise<{ x: number; y: number }> =>
    ev(page, `const r = ${tree}.querySelector('${sel}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
  const add = await rect('.add');
  await page.mouse.click(add.x, add.y);
  await pause(300);
  const item = await rect('[data-action="upload-files"]');
  const [uploadChooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), page.mouse.click(item.x, item.y)]);
  await uploadChooser.accept(DATA.map((p) => join(folder, p)));
  let uploaded: Record<string, string> = {};
  // Autosave: 5 s after the change, 30 s at least between saves.
  for (let i = 0; i < 90; i++) {
    uploaded = await shasOf(targetId);
    if (DATA.every((p) => uploaded[p.slice('data/'.length)])) break;
    await pause(500);
  }
  check(
    'Upload files…: the CSV, TSV and empty CSV arrive whole',
    DATA.every((p) => uploaded[p.slice('data/'.length)] === EXPECTED[p]),
    uploaded,
  );

  // ---- 7. The review screen, as the admin: the card draws from the CSV and the TSV; Approve ----
  await api('owner', 'POST', `/workspace/${id}/submit-for-review`);
  const reviewer = await browser.createBrowserContext();
  const admin = await reviewer.newPage();
  await admin.setViewport({ width: 1440, height: 900 });
  const adminErrors: string[] = [];
  admin.on('pageerror', (e) => adminErrors.push(e.message));
  await admin.setCookie({ name: 'pathogen_session', value: ADMIN_SESSION, domain: 'localhost', path: '/' });
  await admin.goto(`${PAGES_URL}/admin/moderation`, { waitUntil: 'domcontentloaded' });
  const reviewCard = await until<{ ds: string[]; approveOff: boolean; why: string | null }>(
    admin,
    `const c = __card('${id}'); if (!c) return null;
     const ds = [...c.querySelectorAll('.thumb svg path')].map((p) => p.getAttribute('d') ?? '');
     const why = c.querySelector('.why')?.textContent ?? null;
     if (ds.length === 0 && !why) return null;
     return { ds, approveOff: c.querySelector('[data-action="approve"]').disabled, why };`,
  );
  const reviewDs = reviewCard?.ds.join(' ') ?? '';
  check(
    'the review card draws from the CSV and the TSV (read by its hash), and Approve is on',
    !!reviewCard && hasRadius(reviewDs, 10) && hasRadius(reviewDs, 25) && !reviewCard.approveOff && reviewCard.why === null,
    reviewCard && { ...reviewCard, ds: reviewCard.ds.map((d) => d.slice(0, 120)) },
  );
  await admin.screenshot({ path: `${SHOTS}/review-card-light.png` });
  await ev(admin, `__card('${id}').querySelector('[data-action="approve"]').click(); return 1;`);
  await until(admin, `return __card('${id}') ? null : 1;`);
  const approvedSvg = await fetch(`${DEV_API}/approval-svg/${id}`).then(async (r) => (r.ok ? r.text() : ''));
  check('Approve: the approved drawing has both circles', hasRadius(approvedSvg, 10) && hasRadius(approvedSvg, 25), approvedSvg.slice(0, 300));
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
  const regenerated = await fetch(`${DEV_API}/approval-svg/${id}`).then(async (r) => (r.ok ? r.text() : ''));
  check(
    'the admin backfill script regenerates it in Node, reading the TSV by its hash',
    /✓/.test(backfill) && !/✗/.test(backfill) && hasRadius(regenerated, 10) && hasRadius(regenerated, 25),
    backfill.split('\n').slice(-8),
  );

  // ---- 8. Approved: the public page, signed out, then Open as new workspace ----
  const sourceJson = (await (await fetch(`${PAGES_URL}/u/${OWNER.handle}/${slug}/source.json`)).json()) as {
    files: Record<string, { deferred?: boolean; text?: string }>;
  };
  check(
    'source.json carries cities.csv and the empty CSV, and leaves stations.tsv to load by its hash',
    typeof sourceJson.files['data/cities.csv']?.text === 'string' &&
      sourceJson.files['data/empty.csv']?.text === '' &&
      sourceJson.files['data/stations.tsv']?.deferred === true,
    Object.fromEntries(Object.entries(sourceJson.files ?? {}).map(([p, f]) => [p, f.deferred ? 'deferred' : typeof f.text])),
  );
  for (const theme of ['light', 'dark'] as const) {
    // A context of its own: no owner's cookie, so the visitor is signed out.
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
    const library = await ev<boolean>(visitor, `return !!window.PathogenLang;`);
    const cities = await viewerShowsTable(visitor, SF, 'data/cities.csv', { number: '10', plainCell: '0150', delimiter: ',' });
    check(
      `${theme}: View source (the highlight bundle${library ? ', and the library' : ''}): cities.csv with the sheet, the header bold, 0150 plain`,
      cities.ok,
      cities.detail,
    );
    await ev(visitor, `document.querySelector('details.detail-source-disclosure').scrollIntoView({ block: 'start' }); return 1;`);
    await pause(600);
    await visitor.screenshot({ path: `${SHOTS}/view-source-${theme}.png` });
    const stations = await viewerShowsTable(visitor, SF, 'data/stations.tsv', { number: '25', delimiter: '\t' });
    check(`${theme}: View source: stations.tsv, read by its hash, whole, as a table`, stations.ok, stations.detail);
    // The account menu offers Sign in only to a visitor who isn't signed in.
    const signedOut = (await until<boolean>(visitor, `return __deep('account-menu')?.shadowRoot?.querySelector('.signin-btn') ? true : null;`, 10_000)) === true;
    check(`${theme}: no page errors on the public page, signed out`, visitorErrors.length === 0 && signedOut, {
      visitorErrors,
      signedOut,
    });
    await outside.close();
  }
  await page.goto(`${PAGES_URL}/workspace/new?fromHandle=${OWNER.handle}&fromSlug=${slug}`, { waitUntil: 'domcontentloaded' });
  const named = await until(page, `const n = ${VIEW}?.querySelector('[name="name"]'); return n && n.value.endsWith('(Copy)') ? 1 : null;`);
  await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
  const forked = await newId(page);
  if (forked) made.push(forked);
  const forkedFiles = forked ? await sameFiles(forked) : null;
  if (!forkedFiles?.ok) await page.screenshot({ path: join(WORK, 'open-as-new-failed.png') });
  // Whether the owner's session cookie is still there (note 99: /me used to drop it on a database error).
  const cookies = (await cdp.send('Network.getCookies', { urls: [PAGES_URL, DEV_API] })) as {
    cookies: { name: string }[];
  };
  check('Open as new workspace: the same files', !!forkedFiles?.ok, {
    named,
    sessionCookie: cookies.cookies.some((c) => c.name === 'pathogen_session'),
    got: forkedFiles?.got ?? forked,
    page: await ev(page, `return location.pathname + ' | ' + (${VIEW}?.textContent ?? '').replace(/\\s+/g, ' ').slice(0, 300);`).catch(() => null),
  });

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
