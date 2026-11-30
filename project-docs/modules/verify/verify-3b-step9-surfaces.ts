// Phase 3b, step 9 (note 91: "One program through the CLI, VS Code and the
// playground, outputs compared"; note 100). 3a's check (verify-3a-step9-
// surfaces.ts) with a project of CSV and TSV files. Each surface through the
// code it ships:
// - CLI: the built `node dist/cli.js main.pathogen --json` (the package's bin);
// - VS Code: the extension's out/preview-modules.js with its bundled library
//   reads the project from disk, and the real webview page (out/webview-html.js,
//   under its real CSP, with the bundled compiler) draws it;
// - playground: the real dev playground (dev:stack), signed in, a saved
//   workspace holding the same files; the owner's load leaves data/pad.csv
//   deferred (past the 2 MB of data an answer carries), so it's read by hash.
//
// The program touches each rule of docs/data-import.md "CSV and TSV": types
// read from the cells (a postcode kept as text by its leading zero, true and
// false); a quoted cell with the delimiter, with "" for a quote, and with a
// line break; one file imported two ways (read, and with declared columns that
// leave one out); semicolons and decimal commas through a format kept in a
// module; skip and comment; header: false; a TSV read by a module; an empty
// CSV; two large files. The drawings are compared path by path within 1e-9,
// and the log lines the CLI prints with the console's. Then one CSV mistake,
// the same words on every surface.
//
//   npm run build; npm run build:vscode; npm run build:playground:dev (dev:stack running)
//   npx tsx project-docs/modules/verify/verify-3b-step9-surfaces.ts

import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const EXT = join(ROOT, 'packages', 'vscode-pathogen');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const WORK = join(ROOT, 'tmp', 'phase3', 'step9');
const SHOTS = 'project-docs/modules/verify/3b-step9';
const RESULTS = 'project-docs/modules/verify/verify-3b-step9-surfaces-results.json';
const MB = 1024 * 1024;
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

// ── The project ───────────────────────────────────────────────────────────────
const MAIN = [
  '// main.pathogen',
  'import { drawStations, semis } from "./parts/stations.pathogen";',
  'import cities from "./data/cities.csv";',
  'import declared from "./data/cities.csv" with {',
  '  columns: [',
  '    { key: "name", type: String },',
  '    { key: "x", type: Number },',
  '    { key: "y", type: Number },',
  '    { key: "population", type: Integer },',
  '    { key: "capital", type: Boolean }',
  '  ]',
  '};',
  'import notes from "./data/notes.csv";',
  'import prices from "./data/prices.csv" with semis;',
  'import survey from "./data/survey.csv" with { skip: 2, comment: "#" };',
  'import raw from "./data/raw.csv" with { header: false };',
  'import none from "./data/empty.csv";',
  'import big from "./data/big.csv";',
  'import pad from "./data/pad.csv";',
  '',
  'define ViewBox(0, 0, 240, 160);',
  '',
  '// A module reads the TSV and draws from it.',
  'drawStations();',
  '',
  '// Types read from the cells: numbers, and true or false.',
  'for (city in cities) {',
  '  circle(city.x, city.y, sqrt(city.population) / 200);',
  '  if (city.capital) {',
  '    circle(city.x, city.y, 7);',
  '  }',
  '}',
  '// postcode stays text (0150 starts with a zero): four characters.',
  'rect(10, 10, cities[0].postcode.length, 4);',
  '',
  '// The same file with declared columns: another value; postcode left out.',
  'rect(20, 10, declared.length * 2, 4);',
  'if (declared[0].postcode == null) {',
  '  circle(34, 12, 2);',
  '}',
  '',
  '// Quoted cells: "" is one quote, and a line break stays in the cell.',
  'rect(10, 20, notes[0].note.length, 3);',
  'rect(10, 26, notes[1].note.length, 3);',
  '',
  '// Semicolons and decimal commas, read with the format kept in the module.',
  'let px = 40;',
  'for (row in prices) {',
  '  rect(px, 140, row.price * 10, 4);',
  '  px = px + 20;',
  '}',
  '',
  '// skip passes over the title lines; # lines are comments.',
  'for (row in survey) {',
  '  circle(row.depth, 100, 2);',
  '}',
  '',
  '// Without a header, each row is a list of its cells.',
  'for (row in raw) {',
  '  circle(row[0], row[1], 1);',
  '}',
  '',
  '// An empty CSV is an empty list.',
  'if (none.length == 0) {',
  '  circle(230, 150, 3);',
  '}',
  '',
  '// Two large files: in the playground, one of them comes by its hash.',
  'circle(225, 15, big[0].r);',
  'circle(225, 40, pad[0].r);',
  '',
].join('\n');
const STATIONS_MODULE = [
  '// parts/stations.pathogen',
  'module;',
  '',
  'import depths from "../data/depths.tsv";',
  '',
  'export const semis = { delimiter: ";", decimal: "," };',
  '',
  'export fn drawStations() {',
  '  for (station in depths) {',
  '    star(station.x, station.y, 8, 4, 5);',
  '  }',
  '}',
  '',
].join('\n');
const CITIES = `name,x,y,population,capital,postcode
Oslo,60,30,709000,true,0150
Bergen,25,28,286000,false,5003
Tromsø,75,8,77000,false,9008
"Kristiansand, Agder",40,48,116000,false,4611
`;
// Mockup 4a's mistake: 77,000 makes seven cells.
const CITIES_BROKEN = CITIES.replace('Tromsø,75,8,77000', 'Tromsø,75,8,77,000');
const NOTES = 'name,note\nOslo,"the ""old"" town"\nBergen,"two\nlines"\n';
const PRICES = 'part;price\nbolt;1,5\nnut;0,25\n';
const SURVEY = 'Survey of the fjord, 2026\nDepths in metres\ndepth,site\n# measured at low tide\n40,A\n60,B\n';
const RAW = '100,120\n110,125\n';
const DEPTHS = 'name\tx\ty\nBlindern\t150\t60\nSkøyen\t180\t90\n';
const large = (r: number, bytes: number): string => {
  const line = `${r},${'x'.repeat(92)}\n`;
  return `r,pad\n${line.repeat(Math.floor((bytes - 6) / line.length))}`;
};
const TEXTS: Record<string, string> = {
  'main.pathogen': MAIN,
  'parts/stations.pathogen': STATIONS_MODULE,
  'data/cities.csv': CITIES,
  'data/notes.csv': NOTES,
  'data/prices.csv': PRICES,
  'data/survey.csv': SURVEY,
  'data/raw.csv': RAW,
  'data/depths.tsv': DEPTHS,
  'data/empty.csv': '',
  'data/big.csv': large(8, Math.floor(1.5 * MB)),
  'data/pad.csv': large(5, 1 * MB),
};
const DATA_FILES = Object.keys(TEXTS).filter((p) => p.startsWith('data/'));

function writeProject(dir: string, texts: Record<string, string>): void {
  rmSync(dir, { recursive: true, force: true });
  for (const [path, text] of Object.entries(texts)) {
    mkdirSync(join(dir, ...path.split('/').slice(0, -1)), { recursive: true });
    writeFileSync(join(dir, ...path.split('/')), text);
  }
  writeFileSync(join(dir, 'pathogen.json'), '{\n  "entryPoints": ["main.pathogen"]\n}\n');
}
const PROJECT = join(WORK, 'project');
const BROKEN = join(WORK, 'broken');
writeProject(PROJECT, TEXTS);
writeProject(BROKEN, { ...TEXTS, 'data/cities.csv': CITIES_BROKEN });
mkdirSync(SHOTS, { recursive: true });

const NUM = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;
function sameGeometry(a: string, b: string): boolean {
  if (a.replace(NUM, '#').replace(/\s+/g, ' ').trim() !== b.replace(NUM, '#').replace(/\s+/g, ' ').trim()) return false;
  const na = a.match(NUM) ?? [];
  const nb = b.match(NUM) ?? [];
  return (
    na.length === nb.length &&
    na.every((v, i) => Math.abs(Number(v) - Number(nb[i])) <= 1e-9 * Math.max(1, Math.abs(Number(v))))
  );
}
/** Where two lists of paths first differ, for a failure's detail. */
function firstDifference(a: string[], b: string[]): unknown {
  if (a.length !== b.length) return { counts: [a.length, b.length] };
  const i = a.findIndex((d, k) => !sameGeometry(d, b[k]));
  return i < 0 ? null : { path: i, a: a[i].slice(0, 300), b: b[i].slice(0, 300) };
}

// ── 1. The CLI, as built ──────────────────────────────────────────────────────
const cliRun = spawnSync('node', [join(ROOT, 'dist', 'cli.js'), join(PROJECT, 'main.pathogen'), '--json'], {
  encoding: 'utf8',
  maxBuffer: 64 * MB,
});
const cliJson = JSON.parse(cliRun.stdout || '{}') as { layers?: { type?: string; d?: string }[]; warnings?: unknown[] };
const cli = (cliJson.layers ?? []).filter((l) => l.type === 'path' && l.d).map((l) => l.d!);
check(
  'CLI: compiles the program with its module and nine data files, no warnings',
  cliRun.status === 0 && cli.length > 0 && (cliJson.warnings ?? []).length === 0,
  { status: cliRun.status, stderr: cliRun.stderr.slice(0, 900), warnings: cliJson.warnings },
);
const all = cli.join(' ');
// rect(x, y, w, h) is `M x y l w 0 l 0 h l -w 0 z`: the widths say what was read.
const rectWidth = (x: number, y: number): number | null => {
  const m = new RegExp(`M ${x} ${y} l ([\\d.]+) 0 l 0`).exec(all);
  return m ? Number(m[1]) : null;
};
check(
  'CLI: 0150 stays text (4 characters); declared columns are another value (4 rows); "" is one quote (14); a line break stays (9); 1,5 and 0,25 read as 1.5 and 0.25',
  rectWidth(10, 10) === 4 &&
    rectWidth(20, 10) === 8 &&
    rectWidth(10, 20) === 14 &&
    rectWidth(10, 26) === 9 &&
    rectWidth(40, 140) === 15 &&
    rectWidth(60, 140) === 2.5,
  {
    postcode: rectWidth(10, 10),
    declared: rectWidth(20, 10),
    quoted: rectWidth(10, 20),
    lines: rectWidth(10, 26),
    prices: [rectWidth(40, 140), rectWidth(60, 140)],
  },
);
const cliLogs = spawnSync('node', [join(ROOT, 'dist', 'cli.js'), join(PROJECT, 'main.pathogen'), '--print-logs'], {
  encoding: 'utf8',
  maxBuffer: 64 * MB,
});
/** The CLI's log lines, as `line N: text` (a module's carry its file). */
const LOG_LINES = cliLogs.stderr
  .split('\n')
  .map((l) => /^\[(?:(.+) )?line (\d+)\] (.*)$/.exec(l.trim()))
  .filter((m): m is RegExpExecArray => m !== null)
  .map((m) => ({ file: m[1] ?? null, line: Number(m[2]), text: m[3] }));
check(
  'CLI: --print-logs prints the types read (each CSV without columns) and the column left out',
  LOG_LINES.some((l) => l.text.startsWith('data/cities.csv: the column types were read from its cells')) &&
    LOG_LINES.some((l) => l.text === "data/cities.csv: postcode isn't in columns, so the rows leave it out."),
  LOG_LINES,
);
const cliSvg = spawnSync(
  'node',
  [
    join(ROOT, 'dist', 'cli.js'),
    join(PROJECT, 'main.pathogen'),
    `--output-svg-file=${join(SHOTS, 'cli.svg')}`,
    `--png=${join(SHOTS, 'cli.png')}`,
  ],
  { encoding: 'utf8', maxBuffer: 64 * MB },
);
check('CLI: writes the SVG and its PNG', cliSvg.status === 0, cliSvg.stderr.slice(0, 600));

const cliBroken = spawnSync('node', [join(ROOT, 'dist', 'cli.js'), join(BROKEN, 'main.pathogen')], {
  encoding: 'utf8',
  maxBuffer: 64 * MB,
});
const brokenLines = cliBroken.stderr
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean);
const CSV_MISTAKE = brokenLines.find((l) => l.includes('data/cities.csv line')) ?? '';
const IMPORTED_FROM = brokenLines.find((l) => l.startsWith('imported from')) ?? '';
check(
  'CLI: a row with a cell too many names the file, its line, and the import that read it',
  cliBroken.status !== 0 && CSV_MISTAKE.includes('7 cells, but the header has 6') && IMPORTED_FROM.startsWith('imported from main.pathogen line'),
  cliBroken.stderr,
);
// The words the other surfaces must use: from "data/cities.csv line …" on.
const MISTAKE_WORDS = CSV_MISTAKE.slice(CSV_MISTAKE.indexOf('data/cities.csv line'));
console.log(`      the CLI's words: ${MISTAKE_WORDS} / ${IMPORTED_FROM}`);

// ── 2. VS Code: the extension host's side, as shipped ─────────────────────────
const bundled = createRequire(join(EXT, 'server', 'node_modules', '_resolve.js'));
const libs = { lib: bundled('pathogen-lang'), node: bundled('pathogen-lang/node') };
const extRequire = createRequire(join(EXT, 'out', '_resolve.js'));
const { previewModules } = extRequire(join(EXT, 'out', 'preview-modules.js')) as {
  previewModules: (
    libs: unknown,
    file: string,
    source: string,
    unsaved: (path: string) => string | undefined,
  ) => Promise<{ message?: unknown; errors: string[]; watched: string[] }>;
};
const noUnsaved = (): undefined => undefined;
const hostSide = await previewModules(libs, join(PROJECT, 'main.pathogen'), MAIN, noUnsaved);
const modules = JSON.parse(JSON.stringify(hostSide.message ?? null)) as {
  data?: [string, { path: string; text: string }][];
} | null;
const sentPaths = [...new Set((modules?.data ?? []).map(([, f]) => f.path.replace(/^\//, '')))].sort();
check(
  'VS Code host: each data file goes to the page as text, as read from disk, one entry for each way it is read',
  hostSide.errors.length === 0 &&
    JSON.stringify(sentPaths) === JSON.stringify([...DATA_FILES].sort()) &&
    (modules?.data ?? []).every(([, f]) => f.text === TEXTS[f.path.replace(/^\//, '')]) &&
    (modules?.data ?? []).filter(([, f]) => f.path.endsWith('cities.csv')).length === 2,
  { errors: hostSide.errors, sent: (modules?.data ?? []).map(([key]) => key) },
);
const hostBroken = await previewModules(libs, join(BROKEN, 'main.pathogen'), MAIN, noUnsaved);
const vscodeError = hostBroken.errors.join('\n');
check(
  "VS Code host: the CSV mistake, in the CLI's words",
  vscodeError.includes(MISTAKE_WORDS) && vscodeError.includes(IMPORTED_FROM),
  hostBroken.errors,
);

// ── 3. The real webview page, real CSP, bundled scripts ───────────────────────
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.html': 'text/html' };
const { getWebviewContent } = extRequire(join(EXT, 'out', 'webview-html.js')) as {
  getWebviewContent: (compiler: string, panZoom: string, base: string, nonce: string) => string;
};
let webviewHtml = '';
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(webviewHtml);
    return;
  }
  try {
    const body = readFileSync(join(EXT, url.pathname));
    res.writeHead(200, { 'content-type': TYPES[extname(url.pathname)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise<void>((r) => {
  server.listen(0, '127.0.0.1', r);
});
const address = server.address();
const base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
webviewHtml = getWebviewContent(`${base}/compiler/index.global.js`, `${base}/compiler/pan-zoom.global.js`, base, 'verifynonce');

const d1 = (sql: string): string =>
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql, '--json'],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  ).toString();
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `v3b9-${tag}`, token: `v3b9-${randomUUID()}`, handle: `v3b9${tag}` };
async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}

const FIND = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${FIND} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(250);
  }
  return null;
}
const PREVIEW_PATHS = `
  const pane = __deep('svg-preview-pane');
  const doc = pane?.shadowRoot?.querySelector('#preview-frame')?.contentDocument;
  const layers = doc?.getElementById('preview-layers');
  if (!layers) return null;
  return [...layers.querySelectorAll('path[d]')].map((p) => p.getAttribute('d')).filter((d) => d.trim() !== '');`;
const PANEL_TEXT = `
  const view = __deep('workspace-view');
  const panel = view?.shadowRoot?.querySelector('error-panel');
  if (!panel || !panel.classList.contains('visible')) return '';
  return [...panel.shadowRoot.children]
    .filter((n) => n.tagName !== 'STYLE')
    .map((n) => n.innerText || n.textContent)
    .join('\\n')
    .replace(/[ \\t]+/g, ' ')
    .trim();`;
const CONSOLE_TEXT = `
  const pane = __deep('console-pane');
  if (!pane) return '';
  const parts = [];
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) parts.push(child.textContent);
      else if (child.nodeType === 1 && child.tagName !== 'STYLE') {
        if (child.shadowRoot) walk(child.shadowRoot);
        walk(child);
      }
    }
  };
  walk(pane.shadowRoot);
  return parts.join(' ').replace(/\\s+/g, ' ').trim();`;

const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1400,900'] });
try {
  // 3a. VS Code's page draws it.
  const tab = await browser.newPage();
  await tab.setViewport({ width: 900, height: 600 });
  const webviewErrors: string[] = [];
  tab.on('pageerror', (e) => webviewErrors.push(String(e.message)));
  // Page-side code as strings: tsx would add its own helpers to a function passed to the page.
  await tab.evaluateOnNewDocument(`
    window.__posted = [];
    window.__csp = [];
    window.acquireVsCodeApi = function () {
      return { postMessage: function (m) { window.__posted.push(m); }, getState: function () {}, setState: function () {} };
    };
    document.addEventListener('securitypolicyviolation', function (e) { window.__csp.push(e.violatedDirective + ' ' + e.blockedURI); });
  `);
  await tab.goto(base, { waitUntil: 'load' });
  await tab.waitForFunction(`window.__posted.some(function (m) { return m.type === 'ready'; })`, { timeout: 10_000 });
  const update = { type: 'update', seq: 1, uri: 'file:///main.pathogen', source: MAIN, fontIds: [], notices: [], errors: [], modules };
  await tab.evaluate(`window.postMessage(${JSON.stringify(update)}, '*')`);
  await tab.waitForFunction(`(document.getElementById('status') || {}).textContent === 'Compiled'`, { timeout: 20_000 });
  const vscode = (await tab.evaluate(
    `[...document.querySelectorAll('#preview-content path[d]')].map(function (el) { return el.getAttribute('d') || ''; }).filter(function (d) { return d.trim() !== ''; })`,
  )) as string[];
  check(
    'VS Code page: draws what the CLI draws, path by path (within 1e-9)',
    vscode.length === cli.length && vscode.every((d, i) => sameGeometry(d, cli[i])),
    firstDifference(vscode, cli),
  );
  await tab.screenshot({ path: `${SHOTS}/vscode-preview.png` });
  const csp = (await tab.evaluate('window.__csp')) as string[];
  check('VS Code page: no CSP violations, no page errors', csp.length === 0 && webviewErrors.length === 0, {
    csp,
    webviewErrors,
  });
  await tab.close();

  // 3b. The playground, signed in, a saved workspace with the same files.
  const now = Date.now();
  d1(
    `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify 3b 9', ${now}, ${now}); ` +
      `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
  );
  const createFrom = async (name: string, texts: Record<string, string>): Promise<string> => {
    const created = await api('POST', '/workspace', {
      name,
      files: Object.fromEntries(Object.entries(texts).map(([p, text]) => [p, { text }])),
      entryPoints: ['main.pathogen'],
    });
    if (typeof created.id !== 'string') throw new Error(`create failed: ${JSON.stringify(created).slice(0, 400)}`);
    made.push(created.id);
    return `${created.slug as string}--${created.id}`;
  };
  const slugId = await createFrom(`Three surfaces ${tag}`, TEXTS);
  const loaded = (await api('GET', `/workspace/${slugId.split('--').pop()}`)) as {
    files?: Record<string, { deferred?: boolean }>;
  };
  check(
    "playground: the owner's load leaves data/pad.csv deferred (past the answer's 2 MB of data)",
    loaded.files?.['data/pad.csv']?.deferred === true,
    loaded.files && Object.fromEntries(Object.entries(loaded.files).map(([p, f]) => [p, f.deferred ? 'deferred' : 'text'])),
  );

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });
  page.on('dialog', (d) => void d.accept());
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  await page.evaluateOnNewDocument(`localStorage.setItem('pathogen-theme', 'light');`);
  await page.goto(`${PAGES_URL}/workspace/${slugId}`, { waitUntil: 'domcontentloaded' });
  const playground =
    (await until<string[]>(
      page,
      `const ds = (() => { ${PREVIEW_PATHS} })(); return ds && ds.length === ${cli.length} ? ds : null;`,
      90_000,
    )) ??
    (await ev<string[] | null>(page, PREVIEW_PATHS)) ??
    [];
  check(
    'playground: draws what the CLI draws, path by path (within 1e-9)',
    playground.length === cli.length && playground.every((d, i) => sameGeometry(d, cli[i])),
    firstDifference(playground, cli),
  );
  check('playground: no error panel', (await ev<string>(page, PANEL_TEXT)) === '', await ev<string>(page, PANEL_TEXT));
  // The console: every log line the CLI printed, at its line, in the same words.
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('#console-toggle').click(); return 1;`);
  const consoleText =
    (await until<string>(
      page,
      `const t = (() => { ${CONSOLE_TEXT} })(); return t.includes('were read from its cells') ? t : null;`,
      20_000,
    )) ?? '';
  const missing = LOG_LINES.filter(
    (l) => !consoleText.includes(`${l.file ? `${l.file} line` : 'Line'} ${l.line}: ${l.text}`),
  );
  check(
    "playground: the console shows each of the CLI's log lines, at its line, in the same words",
    LOG_LINES.length > 0 && missing.length === 0,
    { missing, console: consoleText.slice(0, 600) },
  );
  await pause(800);
  await page.screenshot({ path: `${SHOTS}/playground.png` });

  // 3c. The same CSV mistake in a workspace: the error panel's words.
  const brokenSlug = await createFrom(`Three surfaces broken ${tag}`, { ...TEXTS, 'data/cities.csv': CITIES_BROKEN });
  await page.goto(`${PAGES_URL}/workspace/${brokenSlug}`, { waitUntil: 'domcontentloaded' });
  const panel =
    (await until<string>(
      page,
      `const t = (() => { ${PANEL_TEXT} })(); return t.includes('cities.csv') ? t : null;`,
      90_000,
    )) ?? '';
  const mistakeSentence = MISTAKE_WORDS.slice(MISTAKE_WORDS.indexOf(':') + 1).trim();
  check(
    "playground: the CSV mistake in the error panel, in the CLI's words",
    panel.includes(mistakeSentence) && /line \d+/i.test(panel) && panel.includes(IMPORTED_FROM.replace('imported from ', '')),
    { panel, expected: [MISTAKE_WORDS, IMPORTED_FROM] },
  );
  await page.screenshot({ path: `${SHOTS}/playground-csv-mistake.png` });
  check('playground: no page errors', pageErrors.length === 0, pageErrors);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await browser.close();
  server.close();
}

writeFileSync(RESULTS, `${JSON.stringify({ when: new Date().toISOString(), results }, null, 2)}\n`);
console.log(`\n${results.length - failures}/${results.length} passed`);
process.exit(failures === 0 ? 0 : 1);
