// Font files, step 7 (note 104: "one project with font files through the CLI,
// VS Code and the playground; Download workspace, then the CLI". Done when:
// "The same drawing path by path, and the same messages"; note 113).
// Each surface through the code it ships:
// - CLI: the built `node dist/cli.js` (--json, --print-logs, --output-svg-file
//   with --png), offline;
// - VS Code: the extension's out/preview-modules.js and out/font-session.js
//   with the bundled library (the imported file's @font included), the real
//   webview page under its CSP, and the bundled language server over stdio;
// - playground: the dev playground, signed in, a saved workspace holding the
//   same files, its fonts stored by hash; its PNG export; Download workspace,
//   then the CLI on the unzipped folder.
//
// The project: Baumans-Regular.ttf, and Inter.var.ttf (Inconsolata's bytes
// under a name with a dot); a module that loads Baumans with its own @font and
// draws glyphs; a program that draws glyphs from 'Inter.var', logs what
// Font.info reads, sets a text layer in each font, and names the font inside
// Inter.var.ttf by its own name (the font-name warning). A copy whose @font
// names a missing file, for an error's words.
//
//   npm run build:vscode; npm run build:playground:dev (dev:stack running)
//   npx tsx project-docs/modules/verify/fonts/step7/verify-7-surfaces.ts

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const EXT = join(ROOT, 'packages', 'vscode-pathogen');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const WORK = join(ROOT, 'tmp', 'fonts', 'step7');
const SHOTS = 'project-docs/modules/verify/fonts/step7';
const RESULTS = `${SHOTS}/verify-7-surfaces-results.json`;
const MB = 1024 * 1024;
process.env.PATHOGEN_OFFLINE = '1';
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const sha = (b: string | Uint8Array): string => createHash('sha256').update(b).digest('hex');

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
const measures: Record<string, unknown> = {};
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

// ── The project ───────────────────────────────────────────────────────────────
const MAIN = [
  'import { label } from "./parts/labels.pathogen";',
  '@font "./fonts/Inter.var.ttf";',
  '',
  'define ViewBox(0, 0, 400, 240);',
  '',
  '// Glyphs from a font file named with a dot (Inter.var.ttf holds Inconsolata).',
  "let mono = #{ font-family: 'Inter.var'; font-size: 56; };",
  'let word = PathBlock.fromGlyph("Gear", mono);',
  'M 20 70',
  'word[0].draw()',
  'M 60 70',
  'word[1].draw()',
  'log(`${Font.info(mono).family}: ${word.length} glyphs`);',
  '',
  '// The module draws in its own font file.',
  'label(200, 70);',
  '',
  '// A text layer in each font file; the first in a list in CSS form, a quoted name with spaces in it (note 114).',
  // A failed load would fall to Times New Roman, which is what the fallback probe draws in.
  "define TextLayer('mono') #{ font-family: 'Inter.var', \"Times New Roman\", serif; font-size: 26; fill: #333; }",
  "define TextLayer('display') #{ font-family: Baumans-Regular; font-size: 26; fill: #333; }",
  "layer('mono').apply { text(20, 160)`Gear Works` }",
  "layer('display').apply { text(20, 210)`Gear Works` }",
  '',
  '// The font inside Inter.var.ttf named by its own name: a font-name warning.',
  'let own = #{ font-family: Inconsolata; font-size: 12; };',
  '',
].join('\n');
const LABELS = [
  'module;',
  '@font "../fonts/Baumans-Regular.ttf";',
  '',
  'export fn label(x, y) {',
  '  let glyphs = PathBlock.fromGlyph("Ab", #{ font-family: Baumans-Regular; font-size: 48; });',
  '  M x y',
  '  glyphs[0].draw()',
  '}',
  '',
].join('\n');
// Line 3: a font file that isn't there.
const BROKEN_MAIN = MAIN.replace(
  '@font "./fonts/Inter.var.ttf";\n',
  '@font "./fonts/Inter.var.ttf";\n@font "./fonts/Missing.ttf";\n',
);
const BAUMANS = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Baumans', 'Baumans-Regular.ttf')));
const INCONSOLATA = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')));
const TEXTS = { 'main.pathogen': MAIN, 'parts/labels.pathogen': LABELS };
const FONTS = { 'fonts/Baumans-Regular.ttf': BAUMANS, 'fonts/Inter.var.ttf': INCONSOLATA };

function writeProject(dir: string, texts: Record<string, string>): void {
  rmSync(dir, { recursive: true, force: true });
  for (const [path, body] of [...Object.entries(texts), ...Object.entries(FONTS)]) {
    mkdirSync(join(dir, ...path.split('/').slice(0, -1)), { recursive: true });
    writeFileSync(join(dir, ...path.split('/')), body);
  }
  writeFileSync(join(dir, 'pathogen.json'), '{\n  "entryPoints": ["main.pathogen"]\n}\n');
}
const PROJECT = join(WORK, 'project');
const BROKEN = join(WORK, 'broken');
writeProject(PROJECT, TEXTS);
writeProject(BROKEN, { ...TEXTS, 'main.pathogen': BROKEN_MAIN });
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
function firstDifference(a: string[], b: string[]): unknown {
  if (a.length !== b.length) return { counts: [a.length, b.length] };
  const i = a.findIndex((d, k) => !sameGeometry(d, b[k]));
  return i < 0 ? null : { path: i, a: a[i].slice(0, 300), b: b[i].slice(0, 300) };
}

// ── 1. The CLI, as built ──────────────────────────────────────────────────────
const cliOn = (dir: string, ...extra: string[]): ReturnType<typeof spawnSync> =>
  spawnSync('node', [join(ROOT, 'dist', 'cli.js'), join(dir, 'main.pathogen'), ...extra], {
    encoding: 'utf8',
    maxBuffer: 64 * MB,
    env: { ...process.env, PATHOGEN_OFFLINE: '1' },
  });
interface CliJson {
  layers?: { type?: string; d?: string }[];
  warnings?: { code?: string; message: string; line?: number; column?: number }[];
}
const cliJsonOf = (dir: string): { status: number | null; json: CliJson; stderr: string } => {
  const run = cliOn(dir, '--json');
  return { status: run.status, json: JSON.parse(String(run.stdout) || '{}') as CliJson, stderr: String(run.stderr) };
};
const pathsOf = (json: CliJson): string[] =>
  (json.layers ?? []).filter((l) => l.type === 'path' && l.d).map((l) => l.d!);
const cliRun = cliJsonOf(PROJECT);
const cli = pathsOf(cliRun.json);
const warnings = cliRun.json.warnings ?? [];
const WARNING = warnings.find((w) => w.code === 'font-name');
check(
  'CLI: compiles the program, its module and both font files; one warning, font-name',
  cliRun.status === 0 && cli.length > 0 && warnings.length === 1 && WARNING !== undefined,
  { status: cliRun.status, stderr: cliRun.stderr.slice(0, 600), warnings },
);
const W = WARNING?.message ?? '';
check(
  "CLI: the warning's words, its fix in quotes",
  W ===
    "font-family: Inconsolata names the font inside ./fonts/Inter.var.ttf, which styles call Inter.var. Write font-family: 'Inter.var' to use the file.",
  WARNING,
);
const logRun = cliOn(PROJECT, '--print-logs');
const LOG_LINES = String(logRun.stderr)
  .split('\n')
  .map((l) => /^\[(?:(.+) )?line (\d+)\] (.*)$/.exec(l.trim()))
  .filter((m): m is RegExpExecArray => m !== null)
  .map((m) => ({ file: m[1] ?? null, line: Number(m[2]), text: m[3] }));
check(
  'CLI: --print-logs prints what Font.info reads from the file, and the glyph count',
  // log() prints the expression, then its value.
  LOG_LINES.some((l) => l.text.endsWith('= Inconsolata: 4 glyphs')),
  LOG_LINES,
);
const svgRun = cliOn(PROJECT, `--output-svg-file=${join(SHOTS, 'cli.svg')}`, `--png=${join(SHOTS, 'cli.png')}`);
check('CLI: writes the SVG and its PNG', svgRun.status === 0, String(svgRun.stderr).slice(0, 600));
const cliSvgText = existsSync(join(SHOTS, 'cli.svg')) ? readFileSync(join(SHOTS, 'cli.svg'), 'utf8') : '';
check(
  'CLI: the font-family list in CSS form reaches the SVG as written, its quotes escaped (note 114)',
  cliSvgText.includes(`font-family="'Inter.var', &quot;Times New Roman&quot;, serif"`),
  /font-family="[^"]*"/.exec(cliSvgText)?.[0] ?? '(none)',
);
const brokenRun = cliOn(BROKEN);
const missingLine =
  String(brokenRun.stderr)
    .split('\n')
    .find((l) => l.includes('Missing.ttf')) ?? '';
const MISSING = '@font file "./fonts/Missing.ttf" was not found';
check(
  'CLI: the missing font file, at its line (3)',
  brokenRun.status !== 0 && missingLine.includes(`main.pathogen:3:1: error: ${MISSING}`),
  brokenRun.stderr,
);
measures.cliMissing = missingLine;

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
  ) => Promise<{ message?: unknown; graph?: unknown; errors: string[]; notices: string[] }>;
};
interface Payload {
  id: string;
  family: string;
  weight: number;
  style: string;
  kind: string;
  buffer: ArrayBuffer;
}
const { FontSession } = extRequire(join(EXT, 'out', 'font-session.js')) as {
  FontSession: new (deps: unknown) => {
    load: (
      source: string,
      file: string,
      graph?: unknown,
    ) => Promise<{ fontIds: string[]; notices: string[]; errors: string[] }>;
    undelivered: (ids: string[]) => Payload[];
  };
};
const noUnsaved = (): undefined => undefined;
const mainPath = join(PROJECT, 'main.pathogen');
const hostModules = await previewModules(libs, mainPath, MAIN, noUnsaved);
const session = new FontSession(libs);
const hostFonts = await session.load(MAIN, mainPath, hostModules.graph);
const payloads = session.undelivered(hostFonts.fontIds);
check(
  "VS Code host: the module's @font loads with the program's: both files, byte for byte",
  hostModules.errors.length === 0 &&
    hostFonts.errors.length === 0 &&
    payloads
      .map((p) => p.family)
      .sort()
      .join() === 'Baumans-Regular,Inter.var' &&
    payloads.every((p) => sha(new Uint8Array(p.buffer)) === sha(p.family === 'Inter.var' ? INCONSOLATA : BAUMANS)),
  { errors: [...hostModules.errors, ...hostFonts.errors], families: payloads.map((p) => p.family) },
);
const brokenPath = join(BROKEN, 'main.pathogen');
const brokenModules = await previewModules(libs, brokenPath, BROKEN_MAIN, noUnsaved);
const brokenFonts = await new FontSession(libs).load(BROKEN_MAIN, brokenPath, brokenModules.graph);
check(
  "VS Code host: the missing font file, at its line, in the CLI's words",
  brokenFonts.errors.some((e) => e.startsWith(`Line 3, col 1: ${MISSING}`)),
  brokenFonts.errors,
);
measures.vscodeMissing = brokenFonts.errors;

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
webviewHtml = getWebviewContent(
  `${base}/compiler/index.global.js`,
  `${base}/compiler/pan-zoom.global.js`,
  base,
  'verifynonce',
);

/** In a page: each text layer's width, and the same text in a family nothing has. */
const TEXT_WIDTHS = (rootExpr: string): string => `
  const root = ${rootExpr};
  if (!root) return null;
  const doc = root.ownerDocument || root;
  await doc.fonts.ready;
  await Promise.all([...doc.fonts].map((f) => f.load().catch(() => null)));
  const text = (layer) => root.querySelector('text[data-layer-name="' + layer + '"]');
  if (!text('mono') || !text('display')) return null;
  const probe = text('mono').cloneNode(true);
  probe.setAttribute('font-family', 'no-such-family-anywhere');
  probe.removeAttribute('id');
  text('mono').parentNode.appendChild(probe);
  const out = { mono: text('mono').getComputedTextLength(), display: text('display').getComputedTextLength(), fallback: probe.getComputedTextLength() };
  probe.remove();
  return out;`;
type Widths = { mono: number; display: number; fallback: number };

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
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `v7-${tag}`, token: `v7-${randomUUID()}`, handle: `v7${tag}` };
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
const FIND = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__dataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });`;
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
const PREVIEW_DOC = `__deep('svg-preview-pane')?.shadowRoot?.querySelector('#preview-frame')?.contentDocument`;
const PREVIEW_PATHS = `
  const layers = ${PREVIEW_DOC}?.getElementById('preview-layers');
  if (!layers) return null;
  return [...layers.querySelectorAll('path[d]')].map((p) => p.getAttribute('d')).filter((d) => d.trim() !== '');`;
const PANEL_TEXT = `
  const view = __deep('workspace-view');
  const panel = view?.shadowRoot?.querySelector('error-panel');
  if (!panel || !panel.classList.contains('visible')) return '';
  return [...panel.shadowRoot.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.innerText || n.textContent).join('\\n').replace(/[ \\t]+/g, ' ').trim();`;
const CONSOLE_TEXT = `
  const pane = __deep('console-pane');
  if (!pane) return '';
  const parts = [];
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) parts.push(child.textContent);
      else if (child.nodeType === 1 && child.tagName !== 'STYLE') { if (child.shadowRoot) walk(child.shadowRoot); walk(child); }
    }
  };
  walk(pane.shadowRoot);
  return parts.join(' ').replace(/\\s+/g, ' ').trim();`;

const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1400,900'] });
let vscodeWidths: Widths | null = null;
let playgroundPng = '';
try {
  // 3a. VS Code's page draws it.
  const tab = await browser.newPage();
  await tab.setViewport({ width: 900, height: 600 });
  const webviewErrors: string[] = [];
  tab.on('pageerror', (e) => webviewErrors.push(String(e.message)));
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
  const fontsMessage = {
    type: 'fonts',
    fonts: payloads.map((p) => ({
      id: p.id,
      family: p.family,
      weight: p.weight,
      style: p.style,
      kind: p.kind,
      b64: Buffer.from(p.buffer).toString('base64'),
    })),
  };
  await tab.evaluate(
    `(() => { const m = ${JSON.stringify(fontsMessage)}; m.fonts = m.fonts.map((f) => ({ ...f, buffer: Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)).buffer, b64: undefined })); window.postMessage(m, '*'); })()`,
  );
  const modulesMessage = JSON.parse(JSON.stringify(hostModules.message ?? null)) as unknown;
  const update = {
    type: 'update',
    seq: 1,
    uri: pathToFileURL(mainPath).href,
    source: MAIN,
    fontIds: hostFonts.fontIds,
    notices: hostFonts.notices,
    errors: [],
    modules: modulesMessage,
  };
  await tab.evaluate(`window.postMessage(${JSON.stringify(update)}, '*')`);
  await tab.waitForFunction(`(document.getElementById('status') || {}).textContent === 'Compiled'`, {
    timeout: 20_000,
  });
  const vscode = (await tab.evaluate(
    `[...document.querySelectorAll('#preview-content path[d]')].map(function (el) { return el.getAttribute('d') || ''; }).filter(function (d) { return d.trim() !== ''; })`,
  )) as string[];
  check(
    'VS Code page: draws what the CLI draws, path by path (within 1e-9)',
    vscode.length === cli.length && vscode.every((d, i) => sameGeometry(d, cli[i])),
    firstDifference(vscode, cli),
  );
  vscodeWidths = (await tab.evaluate(
    `(async () => { ${TEXT_WIDTHS(`document.getElementById('preview-content')`)} })()`,
  )) as Widths | null;
  measures.vscodeWidths = vscodeWidths;
  check(
    'VS Code page: each text layer is set in its font file, not a fallback',
    !!vscodeWidths &&
      Math.abs(vscodeWidths.mono - vscodeWidths.fallback) > 2 &&
      Math.abs(vscodeWidths.display - vscodeWidths.fallback) > 2,
    vscodeWidths,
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
    `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 7', ${now}, ${now}); ` +
      `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
  );
  const createFrom = async (
    name: string,
    texts: Record<string, string>,
    fonts: Record<string, Uint8Array>,
  ): Promise<string> => {
    const created = await api('POST', '/workspace', {
      name,
      files: Object.fromEntries(Object.entries(texts).map(([p, text]) => [p, { text }])),
      folders: [],
      entryPoints: ['main.pathogen'],
    });
    if (typeof created.id !== 'string') throw new Error(`create failed: ${JSON.stringify(created).slice(0, 400)}`);
    const id = created.id;
    made.push(id);
    for (const bytes of new Set(Object.values(fonts))) await api('PUT', `/workspace/${id}/font`, bytes);
    const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
    const saved = await api('PUT', `/workspace/${id}`, {
      files: {
        ...Object.fromEntries(Object.entries(texts).map(([p, text]) => [p, { sha256: sha(text) }])),
        ...Object.fromEntries(Object.entries(fonts).map(([p, b]) => [p, { sha256: sha(b) }])),
      },
      folders: [],
      entryPoints: ['main.pathogen'],
      baseRev: rev,
    });
    if (saved.status !== 200) throw new Error(`save failed: ${JSON.stringify(saved).slice(0, 400)}`);
    return `${created.slug as string}--${id}`;
  };
  const NAME = `Fonts three surfaces ${tag}`;
  const slugId = await createFrom(NAME, TEXTS, FONTS);

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });
  page.on('dialog', (d) => void d.accept());
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  const downloads = join(WORK, 'downloads');
  rmSync(downloads, { recursive: true, force: true });
  mkdirSync(downloads, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(downloads) });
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
  const playgroundWidths = await until<Widths>(page, TEXT_WIDTHS(`${PREVIEW_DOC}?.getElementById('preview')`), 30_000);
  measures.playgroundWidths = playgroundWidths;
  check(
    'playground: each text layer is set in its font file, as wide as in VS Code, not a fallback',
    !!playgroundWidths &&
      !!vscodeWidths &&
      Math.abs(playgroundWidths.mono - vscodeWidths.mono) < 0.5 &&
      Math.abs(playgroundWidths.display - vscodeWidths.display) < 0.5 &&
      Math.abs(playgroundWidths.mono - playgroundWidths.fallback) > 2,
    { playgroundWidths, vscodeWidths },
  );
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('#console-toggle').click(); return 1;`);
  const consoleText =
    (await until<string>(
      page,
      `const t = (() => { ${CONSOLE_TEXT} })(); return t.includes('glyphs') ? t : null;`,
      20_000,
    )) ?? '';
  const missingLogs = LOG_LINES.filter(
    (l) => !consoleText.includes(`${l.file ? `${l.file} line` : 'Line'} ${l.line}: ${l.text}`),
  );
  check(
    "playground: the console shows the CLI's log line, at its line, and the font-name warning in the CLI's words",
    LOG_LINES.length > 0 && missingLogs.length === 0 && consoleText.includes(W),
    { missingLogs, console: consoleText.slice(0, 900) },
  );
  await pause(600);
  await page.screenshot({ path: `${SHOTS}/playground.png` });

  // The PNG export.
  playgroundPng =
    (await ev<string>(
      page,
      `document.dispatchEvent(new CustomEvent('open-export', { bubbles: true, composed: true }));
       await new Promise((r) => setTimeout(r, 800));
       const modal = __deep('export-modal');
       modal._exportSettings.pngScale = 2;
       modal._exportSettings.includeLegend = false;
       const png = await __dataUrl(await modal._downloadPng());
       modal.close();
       return png;`,
    )) ?? '';
  writeFileSync(
    join(SHOTS, 'playground-export.png'),
    Buffer.from(playgroundPng.replace(/^data:image\/png;base64,/, ''), 'base64'),
  );

  // Download workspace, then the CLI.
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('.menu-btn').click(); return 1;`);
  await pause(300);
  await ev(
    page,
    `__deep('app-breadcrumb').shadowRoot.querySelector('[data-action="download-workspace"]').click(); return 1;`,
  );
  const zipName = `${NAME.replace(/ /g, '-')}.zip`;
  const zipPath = join(downloads, zipName);
  for (let i = 0; i < 100 && !existsSync(zipPath); i++) await pause(200);
  const unzipped = join(WORK, 'unzipped');
  rmSync(unzipped, { recursive: true, force: true });
  if (existsSync(zipPath)) execFileSync('unzip', ['-q', '-o', zipPath, '-d', unzipped]);
  const folder = join(unzipped, zipName.replace(/\.zip$/, ''));
  const held = (p: string): string => (existsSync(join(folder, p)) ? sha(readFileSync(join(folder, p))) : 'missing');
  const entryPoints = existsSync(join(folder, 'pathogen.json'))
    ? (JSON.parse(readFileSync(join(folder, 'pathogen.json'), 'utf8')) as { entryPoints?: string[] }).entryPoints
    : null;
  check(
    'Download workspace: the .zip holds the texts and each font byte for byte, and pathogen.json names the main',
    existsSync(zipPath) &&
      Object.entries(TEXTS).every(([p, t]) => held(p) === sha(t)) &&
      Object.entries(FONTS).every(([p, b]) => held(p) === sha(b)) &&
      JSON.stringify(entryPoints) === JSON.stringify(['main.pathogen']),
    {
      zip: existsSync(zipPath),
      files: [...Object.keys(TEXTS), ...Object.keys(FONTS)].map((p) => [p, held(p)]),
      entryPoints,
    },
  );
  const fromZip = existsSync(folder) ? cliJsonOf(folder) : null;
  check(
    'Download workspace, then the CLI: the same paths and the same warning as the CLI on the project',
    !!fromZip &&
      fromZip.status === 0 &&
      JSON.stringify(pathsOf(fromZip.json)) === JSON.stringify(cli) &&
      JSON.stringify((fromZip.json.warnings ?? []).map((w) => w.message)) === JSON.stringify([W]),
    fromZip
      ? { status: fromZip.status, stderr: fromZip.stderr.slice(0, 400), warnings: fromZip.json.warnings }
      : 'no folder',
  );

  // The missing font file in a workspace: the error panel.
  const brokenSlug = await createFrom(
    `Fonts three surfaces broken ${tag}`,
    { ...TEXTS, 'main.pathogen': BROKEN_MAIN },
    FONTS,
  );
  await page.goto(`${PAGES_URL}/workspace/${brokenSlug}`, { waitUntil: 'domcontentloaded' });
  const panel =
    (await until<string>(
      page,
      `const t = (() => { ${PANEL_TEXT} })(); return t.includes('Missing.ttf') ? t : null;`,
      90_000,
    )) ?? '';
  measures.playgroundMissing = panel;
  check(
    "playground: the missing font file in the error panel, at its line, in the CLI's words",
    panel.includes(MISSING) && /line 3/i.test(panel),
    panel,
  );
  await page.screenshot({ path: `${SHOTS}/playground-missing.png` });

  // A damaged font put in a workspace through the API, past the playground's door (note 111):
  // a MEASURE at first; a check since the font worker reads its tables (note 114).
  const bad = INCONSOLATA.slice();
  {
    const view = new DataView(bad.buffer);
    for (let i = 0; i < view.getUint16(4); i++) {
      const record = 12 + i * 16;
      if (String.fromCharCode(...bad.subarray(record, record + 4)) === 'maxp') {
        bad.fill(0, view.getUint32(record + 8), view.getUint32(record + 8) + view.getUint32(record + 12));
      }
    }
  }
  const BAD_MAIN =
    '@font "./fonts/Bad.ttf";\ndefine ViewBox(0, 0, 200, 80);\nlet g = PathBlock.fromGlyph("A", #{ font-family: Bad; font-size: 40; });\nM 10 60\ng[0].draw()\n';
  // The CLI on the same files: its words for the font.
  const DAMAGED = join(WORK, 'damaged');
  rmSync(DAMAGED, { recursive: true, force: true });
  mkdirSync(join(DAMAGED, 'fonts'), { recursive: true });
  writeFileSync(join(DAMAGED, 'main.pathogen'), BAD_MAIN);
  writeFileSync(join(DAMAGED, 'fonts', 'Bad.ttf'), bad);
  const damagedRun = cliOn(DAMAGED);
  const damagedLine =
    String(damagedRun.stderr)
      .split('\n')
      .find((l) => l.includes('Bad.ttf')) ?? '';
  measures.cliDamaged = damagedLine;
  const DAMAGED_MESSAGE = /error: (.*)$/.exec(damagedLine)?.[1] ?? '(none)';
  check(
    'CLI: a damaged font file, at its line (1): its tables can’t be read',
    damagedRun.status !== 0 &&
      damagedLine.includes('main.pathogen:1:1: error: @font file "./fonts/Bad.ttf" can\'t be used'),
    damagedRun.stderr,
  );
  const badSlug = await createFrom(`Fonts damaged ${tag}`, { 'main.pathogen': BAD_MAIN }, { 'fonts/Bad.ttf': bad });
  await page.goto(`${PAGES_URL}/workspace/${badSlug}`, { waitUntil: 'domcontentloaded' });
  measures.playgroundDamaged =
    (await until<string>(page, `const t = (() => { ${PANEL_TEXT} })(); return t !== '' ? t : null;`, 60_000)) ??
    '(no error panel)';
  check(
    "playground: a damaged font stored through the API, in the error panel at its line, in the CLI's words",
    String(measures.playgroundDamaged).includes(DAMAGED_MESSAGE) &&
      /line 1/i.test(String(measures.playgroundDamaged)) &&
      !String(measures.playgroundDamaged).includes('_push'),
    measures.playgroundDamaged,
  );
  await page.screenshot({ path: `${SHOTS}/playground-damaged.png` });
  check('playground: no page errors', pageErrors.length === 0, pageErrors);
  await page.close();

  // 4. The PNGs: the CLI's and the playground's text band, by its ink, against the
  //    CLI's own SVG drawn with no fonts (what "not in the font" looks like).
  const scratch = await browser.newPage();
  const cliPng = `data:image/png;base64,${readFileSync(join(SHOTS, 'cli.png')).toString('base64')}`;
  const cliSvg = `data:image/svg+xml;base64,${readFileSync(join(SHOTS, 'cli.svg')).toString('base64')}`;
  const inks = (await scratch.evaluate(`(async () => {
    const W = 800, H = 480, TOP = 250, BOTTOM = 460;
    const ink = async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.drawImage(img, 0, 0, W, H);
      const data = g.getImageData(0, TOP, W, BOTTOM - TOP).data;
      const mask = new Uint8Array(data.length / 4);
      for (let i = 0; i < mask.length; i++) {
        const l = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
        mask[i] = l < 128 ? 1 : 0;
      }
      return { mask, size: [img.naturalWidth, img.naturalHeight] };
    };
    const differ = (a, b) => {
      let x = 0, u = 0;
      for (let i = 0; i < a.length; i++) { if (a[i] || b[i]) u++; if (a[i] !== b[i]) x++; }
      return u === 0 ? 0 : x / u;
    };
    const cli = await ink(${JSON.stringify(cliPng)});
    const playground = await ink(${JSON.stringify(playgroundPng)});
    const fallback = await ink(${JSON.stringify(cliSvg)});
    return {
      sizes: { cli: cli.size, playground: playground.size },
      playgroundVsCli: differ(playground.mask, cli.mask),
      fallbackVsCli: differ(fallback.mask, cli.mask),
    };
  })()`)) as { sizes: unknown; playgroundVsCli: number; fallbackVsCli: number };
  measures.pngInk = inks;
  console.log(`MEASURE the text band's ink: ${JSON.stringify(inks)}`);
  check(
    "PNGs: the playground's PNG export sets the text as the CLI's PNG does, far closer than the same SVG with no fonts",
    inks.fallbackVsCli > 0.2 && inks.playgroundVsCli < inks.fallbackVsCli / 3,
    inks,
  );
  await scratch.close();
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  server.close();
}

// ── 5. The bundled language server: the warning and the error, in the CLI's words ──
const proc = spawn(process.execPath, [join(EXT, 'server', 'out', 'server.js'), '--stdio'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  env: { ...process.env, PATHOGEN_OFFLINE: '1' },
});
let lspBuf = Buffer.alloc(0);
const pendingLsp = new Map<number, (msg: { result?: unknown }) => void>();
const notifications: {
  method: string;
  params: { uri: string; diagnostics: { severity: number; range: { start: { line: number } }; message: string }[] };
}[] = [];
proc.stdout.on('data', (d: Buffer) => {
  lspBuf = Buffer.concat([lspBuf, d]);
  for (;;) {
    const headerEnd = lspBuf.indexOf('\r\n\r\n');
    if (headerEnd === -1) return;
    const len = Number(/Content-Length: (\d+)/.exec(lspBuf.subarray(0, headerEnd).toString())![1]);
    if (lspBuf.length < headerEnd + 4 + len) return;
    const msg = JSON.parse(lspBuf.subarray(headerEnd + 4, headerEnd + 4 + len).toString()) as {
      id?: number;
      method?: string;
      params?: unknown;
      result?: unknown;
    };
    lspBuf = lspBuf.subarray(headerEnd + 4 + len);
    if (msg.id !== undefined && pendingLsp.has(msg.id)) {
      pendingLsp.get(msg.id)!(msg);
      pendingLsp.delete(msg.id);
    } else if (msg.method) notifications.push(msg as (typeof notifications)[number]);
  }
});
const lspWrite = (msg: unknown): void => {
  const body = JSON.stringify(msg);
  proc.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
const request = async (method: string, params: unknown): Promise<unknown> =>
  new Promise((ok, fail) => {
    const id = pendingLsp.size + 1000;
    const timer = setTimeout(() => fail(new Error(`LSP timeout: ${method}`)), 20_000);
    pendingLsp.set(id, (msg) => {
      clearTimeout(timer);
      ok(msg.result);
    });
    lspWrite({ jsonrpc: '2.0', id, method, params });
  });
const diagnosticsFor = async (uri: string, wanted: (ds: { message: string }[]) => boolean) => {
  const start = Date.now();
  while (Date.now() - start < 20_000) {
    const hit = notifications
      .filter((n) => n.method === 'textDocument/publishDiagnostics' && n.params.uri === uri)
      .pop();
    if (hit && wanted(hit.params.diagnostics)) return hit.params.diagnostics;
    await pause(150);
  }
  return (
    notifications.filter((n) => n.method === 'textDocument/publishDiagnostics' && n.params.uri === uri).pop()?.params
      .diagnostics ?? null
  );
};
try {
  await request('initialize', { processId: process.pid, rootUri: null, capabilities: {} });
  lspWrite({ jsonrpc: '2.0', method: 'initialized', params: {} });
  const mainUri = pathToFileURL(mainPath).href;
  lspWrite({
    jsonrpc: '2.0',
    method: 'textDocument/didOpen',
    params: { textDocument: { uri: mainUri, languageId: 'pathogen', version: 1, text: MAIN } },
  });
  const mainDiags = await diagnosticsFor(mainUri, (ds) => ds.some((d) => d.message === W));
  check(
    "VS Code language server: the font-name warning, at its line, in the CLI's words, and nothing else",
    !!mainDiags &&
      mainDiags.length === 1 &&
      mainDiags[0].message === W &&
      mainDiags[0].severity === 2 &&
      mainDiags[0].range.start.line === (WARNING?.line ?? 0) - 1,
    mainDiags,
  );
  const brokenUri = pathToFileURL(brokenPath).href;
  lspWrite({
    jsonrpc: '2.0',
    method: 'textDocument/didOpen',
    params: { textDocument: { uri: brokenUri, languageId: 'pathogen', version: 1, text: BROKEN_MAIN } },
  });
  const brokenDiags = await diagnosticsFor(brokenUri, (ds) => ds.some((d) => d.message.includes('Missing.ttf')));
  const missingDiag = brokenDiags?.find((d) => d.message.includes('Missing.ttf'));
  measures.lspMissing = missingDiag?.message;
  check(
    "VS Code language server: the missing font file, at its line, in the CLI's words",
    !!missingDiag &&
      missingDiag.message.startsWith(MISSING) &&
      missingDiag.severity === 1 &&
      missingDiag.range.start.line === 2,
    brokenDiags,
  );
} catch (err) {
  check('the language server run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  proc.kill();
}

writeFileSync(RESULTS, `${JSON.stringify({ ran: new Date().toISOString(), failures, results, measures }, null, 2)}\n`);
console.log(`\n${results.length - failures}/${results.length} passed`);
process.exit(failures === 0 ? 0 : 1);
