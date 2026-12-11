/**
 * YAML import, step 6 (note 141): what the built .vsix ships, driven as SVG
 * import's step 7 was (verify/svg-import/verify-step7-vscode.ts). Requires
 * `npm run build:vscode` first; no network.
 *
 *   A. The package: the .vsix holds the yaml library its server and preview
 *      need (decision 5), and the extension's own code (out/): the watchers'
 *      glob, a YAML file is one an import reads, an open tab's rule, the
 *      preview's message, a YAML mistake in the CLI's words.
 *   B. The real webview page under its CSP, with the bundled library: it
 *      reads the YAML file's text itself and draws what the CLI draws; an
 *      unsaved edit redraws.
 *   C. The bundled language server over stdio: hover, completion of keys and
 *      of paths, a mistake at its import in the CLI's words, an unsaved edit
 *      (pathogen/dataFile) and a save on disk recheck.
 *   D. The gates: a project full of CI files (a burst of watcher events, and
 *      path completion over them), and the server while a 5 MB YAML tab is
 *      edited.
 *
 * Run from the repo root: npx tsx project-docs/modules/verify/yaml-import/verify-step6-vscode.ts
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const ext = join(root, 'packages', 'vscode-pathogen');
const vsix = join(root, 'dist-vsix', 'vscode-pathogen.vsix');
const require = createRequire(import.meta.url);
const results: { name: string; ok: boolean; detail: string }[] = [];
const measures: Record<string, unknown> = {};
const check = (name: string, ok: boolean, detail: unknown = ''): void => {
  const said = typeof detail === 'string' ? detail : JSON.stringify(detail);
  results.push({ name, ok, detail: ok ? '' : said });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  — ${said.slice(0, 600)}`}`);
};
const pause = async (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
process.env.PATHOGEN_OFFLINE = '1';

// ── The project: mockups v1's gears, and CI files beside them ────────────────
const GEARS = `# One entry for each gear. Shared sizes first.
defaults: &defaults
  radius: 28
  teeth: 8
  colour: "#1f2a44"

gears:
  - name: drive
    x: 55
    y: 50
    radius: 40
    teeth: 12
  - name: idler
    x: 150
    y: 50
    <<: *defaults
`;
const MAIN = `import train from "./data/gears.yaml";

define ViewBox(0, 0, 200, 100);

for (gear in train.gears) {
  star(gear.x, gear.y, gear.radius, gear.radius - 6, gear.teeth);
  circle(gear.x, gear.y, gear.radius * 0.3);
}
`;
const TABBED = GEARS.replace('  radius: 28', '\tradius: 28');
const WORKFLOW = (i: number): string =>
  `name: job ${i}\non:\n  push:\n    branches: [main]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm test\n`;

mkdirSync(join(root, 'tmp'), { recursive: true });
const project = mkdtempSync(join(root, 'tmp', 'yaml-step6-vscode-'));
mkdirSync(join(project, 'data'));
mkdirSync(join(project, '.github', 'workflows'), { recursive: true });
mkdirSync(join(project, 'deploy'));
writeFileSync(join(project, 'pathogen.json'), '{}\n');
writeFileSync(join(project, 'data', 'gears.yaml'), GEARS);
writeFileSync(join(project, 'data', 'tabbed.yml'), TABBED);
writeFileSync(join(project, 'docker-compose.yml'), 'services:\n  web:\n    image: nginx\n');
const mainPath = join(project, 'main.pathogen');
writeFileSync(mainPath, MAIN);

/** The CLI's path layers for a file. */
function cliLayers(file: string): string[] {
  const out = execFileSync('npx', ['tsx', 'src/cli.ts', file, '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return (JSON.parse(out) as { layers: { type: string; d?: string }[] }).layers
    .filter((l) => l.type === 'path' && l.d)
    .map((l) => l.d!);
}
/**
 * Two drawings' path data, the same commands with numbers within 1e-9: the
 * page's V8 and Node's differ in the last bit of a sine (star()'s points), so
 * the gap is recorded, not required to be zero.
 */
function sameDrawing(a: string[], b: string[]): { same: boolean; largestGap: number } {
  const tokens = (d: string): string[] => d.match(/[a-zA-Z]|-?[\d.]+(?:e-?\d+)?/g) ?? [];
  if (a.length !== b.length) return { same: false, largestGap: Infinity };
  let largestGap = 0;
  for (let i = 0; i < a.length; i++) {
    const [x, y] = [tokens(a[i]), tokens(b[i])];
    if (x.length !== y.length) return { same: false, largestGap: Infinity };
    for (let j = 0; j < x.length; j++) {
      const [m, n] = [Number(x[j]), Number(y[j])];
      if (Number.isNaN(m) || Number.isNaN(n)) {
        if (x[j] !== y[j]) return { same: false, largestGap: Infinity };
      } else largestGap = Math.max(largestGap, Math.abs(m - n));
    }
  }
  return { same: largestGap < 1e-9, largestGap };
}
/** The CLI's error for a file, as it prints it. */
function cliError(file: string): string {
  const run = spawnSync('npx', ['tsx', join(root, 'src', 'cli.ts'), file], { encoding: 'utf8', cwd: project });
  return run.stderr.trim();
}

// ── A. The package and the extension's code, as shipped ──────────────────────
const listing = execFileSync('unzip', ['-l', vsix], { encoding: 'utf8' });
const yamlPackage = join(ext, 'server', 'node_modules', 'yaml', 'package.json');
const yamlVersion = existsSync(yamlPackage)
  ? (JSON.parse(readFileSync(yamlPackage, 'utf8')) as { version: string }).version
  : null;
check(
  'A1 the .vsix holds the yaml library, 2.9.1, beside the server (decision 5)',
  listing.includes('extension/server/node_modules/yaml/package.json') && yamlVersion === '2.9.1',
  { yamlVersion, inListing: listing.includes('server/node_modules/yaml/') },
);
const bundled = createRequire(join(ext, 'server', 'node_modules', '_resolve.js'));
const libs = { lib: bundled('pathogen-lang'), node: bundled('pathogen-lang/node') };
const dataFiles = require(join(ext, 'out', 'data-files.js')) as {
  IMPORTABLE_FILES_GLOB: string;
  isImportedFile: (path: string) => boolean;
  openTabText: (doc: { uri: { fsPath: string }; isDirty: boolean; getText: () => string }) => string | undefined;
};
check(
  'A2 the watchers’ glob takes in .yaml and .yml',
  dataFiles.IMPORTABLE_FILES_GLOB === '**/*.{pathogen,json,geojson,topojson,fold,yaml,yml,csv,tsv,svg}',
  dataFiles.IMPORTABLE_FILES_GLOB,
);
const tab = (isDirty: boolean) => ({
  uri: { fsPath: join(project, 'data', 'gears.yaml') },
  isDirty,
  getText: () => 'edited',
});
check(
  'A3 a YAML file is one an import reads, in either spelling and any case (a .yamlx isn’t); its tab counts only with unsaved edits',
  dataFiles.isImportedFile('/p/data/gears.yaml') &&
    dataFiles.isImportedFile('C:\\p\\.github\\workflows\\CI.YML') &&
    !dataFiles.isImportedFile('/p/data/gears.yamlx') &&
    dataFiles.openTabText(tab(false)) === undefined &&
    dataFiles.openTabText(tab(true)) === 'edited',
);
const { previewModules } = require(join(ext, 'out', 'preview-modules.js')) as {
  previewModules: (
    libs: unknown,
    file: string,
    source: string,
    openText: (path: string) => string | undefined,
  ) => Promise<{
    message?: { data: [string, { format: string; text: string }][] };
    errors: string[];
    watched: string[];
  }>;
};
const found = await previewModules(libs, mainPath, MAIN, () => undefined);
check(
  'A4 the preview’s message carries the YAML file as text, and watches it',
  found.errors.length === 0 &&
    JSON.stringify(found.message?.data.map(([key, file]) => [key, file.format, file.text === GEARS])) ===
      JSON.stringify([['/data/gears.yaml', 'yaml', true]]) &&
    JSON.stringify(found.watched) === JSON.stringify([join(project, 'data', 'gears.yaml')]),
  { errors: found.errors, data: found.message?.data.map(([key, file]) => [key, file.format]), watched: found.watched },
);
const BAD_MAIN = 'import train from "./data/tabbed.yml";\nlog(train);\n';
writeFileSync(join(project, 'bad.pathogen'), BAD_MAIN);
const refused = await previewModules(libs, join(project, 'bad.pathogen'), BAD_MAIN, () => undefined);
const cliSays = cliError(join(project, 'bad.pathogen'));
check(
  'A5 a YAML mistake stops the preview in the CLI’s words: the file, line and column, then the import',
  refused.errors.length === 1 &&
    refused.errors[0] === cliSays &&
    cliSays ===
      'Error: data/tabbed.yml line 3, col 1: a tab indents this line. YAML indents with spaces.\n  imported from bad.pathogen line 1',
  { preview: refused.errors, cli: cliSays },
);
const EDITED = GEARS.replace('radius: 40', 'radius: 30');
const unsaved = await previewModules(libs, mainPath, MAIN, (p) =>
  p === join(project, 'data', 'gears.yaml') ? EDITED : undefined,
);

// ── B. The real webview page, real CSP, bundled scripts ──────────────────────
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.html': 'text/html' };
let page = '';
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(page);
    return;
  }
  try {
    const body = readFileSync(join(ext, url.pathname));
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
const { getWebviewContent } = require(join(ext, 'out', 'webview-html.js')) as {
  getWebviewContent: (compiler: string, panZoom: string, csp: string, nonce: string) => string;
};
page = getWebviewContent(
  `${base}/compiler/index.global.js`,
  `${base}/compiler/pan-zoom.global.js`,
  base,
  'verifynonce',
);

const browser = await puppeteer.launch({ headless: 'shell' });
try {
  const view = await browser.newPage();
  await view.setViewport({ width: 900, height: 560 });
  const pageErrors: string[] = [];
  view.on('pageerror', (e) => pageErrors.push(String(e instanceof Error ? e.message : e)));
  await view.evaluateOnNewDocument(`
    window.__name = (f) => f;
    window.__posted = [];
    window.__csp = [];
    window.acquireVsCodeApi = () => ({ postMessage: (m) => window.__posted.push(m), getState() {}, setState() {} });
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  `);
  await view.goto(base, { waitUntil: 'load' });
  await view.waitForFunction(`window.__posted.some((m) => m.type === 'ready')`, { timeout: 10000 });
  const post = async (seq: number, modules: unknown): Promise<void> => {
    await view.evaluate(
      `window.postMessage(${JSON.stringify({
        type: 'update',
        seq,
        uri: pathToFileURL(mainPath).href,
        source: MAIN,
        fontIds: [],
        notices: [],
        errors: [],
        modules,
      })}, '*')`,
    );
  };
  const drawnPaths = async (): Promise<string[]> =>
    (await view.evaluate(
      `[...document.querySelectorAll('#preview-content path[d]')].map((el) => el.getAttribute('d'))`,
    )) as string[];

  await post(1, JSON.parse(JSON.stringify(found.message)));
  await view.waitForFunction(`document.getElementById('status').textContent === 'Compiled'`, { timeout: 15000 });
  const dom = await drawnPaths();
  const cli = cliLayers(mainPath);
  check(
    'B1 the preview reads the YAML file itself and draws what the CLI draws (numbers within 1e-9)',
    cli.length > 0 && sameDrawing(dom.slice(0, cli.length), cli).same,
    (() => {
      const at = cli.findIndex((d, i) => d !== dom[i]);
      const a = dom[at] ?? '';
      const b = cli[at] ?? '';
      let c = 0;
      while (c < a.length && a[c] === b[c]) c++;
      return {
        counts: [dom.length, cli.length],
        path: at,
        char: c,
        preview: a.slice(Math.max(0, c - 40), c + 80),
        cli: b.slice(Math.max(0, c - 40), c + 80),
      };
    })(),
  );
  measures.previewVsCli = sameDrawing(dom.slice(0, cli.length), cli);
  await view.screenshot({ path: join(here, 'step6-vscode-webview.png') });

  await post(2, JSON.parse(JSON.stringify(unsaved.message)));
  await view.waitForFunction(
    `[...document.querySelectorAll('#preview-content path[d]')].map((el) => el.getAttribute('d')).join(' ') !== ${JSON.stringify(dom.join(' '))}`,
    { timeout: 15000 },
  );
  const edited = await drawnPaths();
  writeFileSync(join(project, 'data', 'gears.yaml'), EDITED);
  const cliEdited = cliLayers(mainPath);
  writeFileSync(join(project, 'data', 'gears.yaml'), GEARS);
  check(
    'B2 an unsaved edit to the YAML file redraws: the drive gear’s radius 30, as the CLI draws the edited file',
    sameDrawing(edited.slice(0, cliEdited.length), cliEdited).same && !sameDrawing(cliEdited, cli).same,
    { preview: edited.map((d) => d.slice(0, 60)), cli: cliEdited.map((d) => d.slice(0, 60)) },
  );
  const csp = (await view.evaluate('window.__csp')) as string[];
  check('B3 no CSP violations and no page errors', csp.length === 0 && pageErrors.length === 0, { csp, pageErrors });
} catch (e) {
  check('B the webview run', false, String(e instanceof Error ? e.stack : e));
} finally {
  await browser.close();
  server.close();
}

// ── C and D. The bundled language server over stdio ──────────────────────────
const proc = spawn(process.execPath, [join(ext, 'server', 'out', 'server.js'), '--stdio'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  env: { ...process.env, PATHOGEN_OFFLINE: '1' },
});
interface LspDiagnostic {
  severity: number;
  message: string;
  range: { start: { line: number; character: number }; end: { line: number; character: number } };
}
interface Message {
  id?: number;
  method?: string;
  result?: unknown;
  params?: { uri: string; diagnostics: LspDiagnostic[] };
}
let lspBuf = Buffer.alloc(0);
const pendingLsp = new Map<number, (msg: Message) => void>();
const published: { uri: string; diagnostics: LspDiagnostic[]; at: number }[] = [];
let lspStderr = '';
proc.stderr.on('data', (d: Buffer) => {
  lspStderr += d.toString();
});
proc.stdout.on('data', (d: Buffer) => {
  lspBuf = Buffer.concat([lspBuf, d]);
  for (;;) {
    const headerEnd = lspBuf.indexOf('\r\n\r\n');
    if (headerEnd === -1) return;
    const len = Number(/Content-Length: (\d+)/.exec(lspBuf.subarray(0, headerEnd).toString())![1]);
    if (lspBuf.length < headerEnd + 4 + len) return;
    const msg = JSON.parse(lspBuf.subarray(headerEnd + 4, headerEnd + 4 + len).toString()) as Message;
    lspBuf = lspBuf.subarray(headerEnd + 4 + len);
    if (msg.id !== undefined && pendingLsp.has(msg.id)) {
      pendingLsp.get(msg.id)!(msg);
      pendingLsp.delete(msg.id);
    } else if (msg.method === 'textDocument/publishDiagnostics' && msg.params) {
      published.push({ ...msg.params, at: performance.now() });
    }
  }
});
const lspWrite = (msg: unknown): void => {
  const body = JSON.stringify(msg);
  proc.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
let nextId = 1;
const request = async (method: string, params: unknown, ms = 20000): Promise<unknown> =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      reject(new Error(`LSP timeout: ${method}; stderr: ${lspStderr.slice(-300)}`));
    }, ms);
    pendingLsp.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg.result);
    });
    lspWrite({ jsonrpc: '2.0', id, method, params });
  });
const notify = (method: string, params: unknown): void => lspWrite({ jsonrpc: '2.0', method, params });
async function diagnosticsAfter(
  uri: string,
  from: number,
  want: (ds: LspDiagnostic[]) => boolean = () => true,
  ms = 15000,
): Promise<LspDiagnostic[] | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const hit = published.slice(from).find((p) => p.uri === uri && want(p.diagnostics));
    if (hit) return hit.diagnostics;
    await pause(50);
  }
  return null;
}
let version = 0;
const open = async (name: string, text: string): Promise<{ uri: string; diagnostics: LspDiagnostic[] | null }> => {
  const uri = pathToFileURL(join(project, name)).href;
  writeFileSync(join(project, name), text);
  const from = published.length;
  notify('textDocument/didOpen', { textDocument: { uri, languageId: 'pathogen', version: ++version, text } });
  return { uri, diagnostics: await diagnosticsAfter(uri, from) };
};
const brief = (ds: LspDiagnostic[] | null): unknown =>
  ds?.map((d) => [d.severity, d.range.start.line, d.range.start.character, d.message]);
const itemsOf = (result: unknown): { label: string; detail?: string }[] =>
  (Array.isArray(result) ? result : ((result as { items?: unknown[] } | null)?.items ?? [])) as never;
const hoverAt = async (uri: string, line: number, character: number): Promise<string> => {
  const hover = (await request('textDocument/hover', { textDocument: { uri }, position: { line, character } })) as {
    contents: { value?: string } | string;
  } | null;
  return typeof hover?.contents === 'string' ? hover.contents : (hover?.contents.value ?? '');
};

try {
  await request('initialize', { processId: process.pid, rootUri: null, capabilities: {} });
  notify('initialized', {});

  // C1–C2: the program, clean; hover on the import's name.
  const { uri: mainUri, diagnostics: d1 } = await open('main.pathogen', MAIN);
  check('C1 the program that imports the YAML file has no problems', Array.isArray(d1) && d1.length === 0, brief(d1));
  const hoverText = await hoverAt(mainUri, 0, 8);
  check(
    'C2 hover on the import’s name says what the file holds, as in the playground (mockup 1b)',
    hoverText.includes('data/gears.yaml · an object with 2 keys: defaults, gears'),
    hoverText,
  );

  // C3: completion after `train.`: the file's keys.
  const KEYS = `${MAIN}let first = train.;\n`;
  notify('textDocument/didChange', {
    textDocument: { uri: mainUri, version: ++version },
    contentChanges: [{ text: KEYS }],
  });
  const keyItems = itemsOf(
    await request('textDocument/completion', {
      textDocument: { uri: mainUri },
      position: { line: KEYS.split('\n').length - 2, character: 18 },
    }),
  );
  check(
    'C3 completion after `train.` offers the YAML file’s keys',
    ['defaults', 'gears'].every((key) => keyItems.some((item) => item.label === key)),
    keyItems.slice(0, 12).map((item) => [item.label, item.detail]),
  );
  notify('textDocument/didChange', {
    textDocument: { uri: mainUri, version: ++version },
    contentChanges: [{ text: MAIN }],
  });

  // C4: a YAML mistake is an error at the import, in the CLI's words.
  const { uri: badUri, diagnostics: d4 } = await open('bad.pathogen', BAD_MAIN);
  const badError = d4?.find((d) => d.severity === 1);
  check(
    'C4 a YAML mistake is an error at its import, in the CLI’s words',
    !!badError && badError.range.start.line === 0 && `Error: ${badError.message}` === cliSays,
    { lsp: brief(d4), cli: cliSays },
  );

  // C5: an unsaved edit to the YAML file's tab (the extension sends its text) fixes it; taken back, it's there again.
  const tabbedUri = pathToFileURL(join(project, 'data', 'tabbed.yml')).href;
  let from = published.length;
  notify('pathogen/dataFile', { uri: tabbedUri, text: GEARS });
  const d5 = await diagnosticsAfter(badUri, from, (ds) => ds.length === 0);
  from = published.length;
  notify('pathogen/dataFile', { uri: tabbedUri, text: null });
  const d5b = await diagnosticsAfter(badUri, from, (ds) => ds.some((d) => d.severity === 1));
  check(
    'C5 an unsaved edit to the YAML file rechecks the program; taken back, the file on disk counts again',
    Array.isArray(d5) && d5.length === 0 && Array.isArray(d5b),
    { d5: brief(d5), d5b: brief(d5b) },
  );

  // C6: saved on disk (the extension's watcher tells the server).
  from = published.length;
  writeFileSync(join(project, 'data', 'tabbed.yml'), GEARS);
  notify('workspace/didChangeWatchedFiles', { changes: [{ uri: tabbedUri, type: 2 }] });
  const d6 = await diagnosticsAfter(badUri, from, (ds) => ds.length === 0);
  check('C6 the YAML file saved on disk rechecks the program', Array.isArray(d6) && d6.length === 0, brief(d6));
  writeFileSync(join(project, 'data', 'tabbed.yml'), TABBED);

  // ── D. A project full of CI files ──
  // 300 workflows in .github/workflows (a dot folder), 1,500 manifests in deploy/: 1,800 YAML files no program reads.
  const ciFiles: string[] = [];
  for (let i = 0; i < 300; i++) {
    const file = join(project, '.github', 'workflows', `job-${i}.yml`);
    writeFileSync(file, WORKFLOW(i));
    ciFiles.push(file);
  }
  for (let i = 0; i < 1500; i++) {
    const file = join(project, 'deploy', `service-${String(i).padStart(4, '0')}.yaml`);
    writeFileSync(file, `apiVersion: v1\nkind: Service\nmetadata:\n  name: service-${i}\n`);
    ciFiles.push(file);
  }
  const ciUris = ciFiles.map((file) => pathToFileURL(file).href);
  const openUris = [mainUri, badUri];

  // D1: changed in place (a branch switched over files no program reads): nothing to check.
  await pause(800);
  from = published.length;
  notify('workspace/didChangeWatchedFiles', { changes: ciUris.map((uri) => ({ uri, type: 2 })) });
  await pause(1500);
  const afterChanged = published.slice(from).filter((p) => openUris.includes(p.uri)).length;
  check('D1 1,800 CI files changed in place recheck nothing', afterChanged === 0, afterChanged);

  // D2: created (a branch with them checked out): each open document is checked once, not once a file.
  from = published.length;
  const sentAt = performance.now();
  notify('workspace/didChangeWatchedFiles', { changes: ciUris.map((uri) => ({ uri, type: 1 })) });
  await pause(2500);
  const burst = published.slice(from).filter((p) => openUris.includes(p.uri));
  const perDocument = openUris.map((uri) => burst.filter((p) => p.uri === uri).length);
  const lastAt = burst.length > 0 ? Math.round(burst.at(-1)!.at - sentAt) : null;
  measures.createdBurst = { files: ciUris.length, perDocument, lastPublishMs: lastAt };
  check(
    'D2 1,800 CI files created check each open document once',
    perDocument.every((n) => n === 1),
    measures.createdBurst,
  );

  // D3: path completion in that project: the data files are listed, the workflows (a dot folder) aren't.
  const { uri: pathUri } = await open('paths.pathogen', 'import thing from "./";\n');
  let paths: { label: string; detail?: string }[] = [];
  const listStarted = performance.now();
  for (let i = 0; i < 80 && paths.length === 0; i++) {
    paths = itemsOf(
      await request('textDocument/completion', {
        textDocument: { uri: pathUri },
        position: { line: 0, character: 20 },
      }),
    ).filter((item) => /\.ya?ml$/.test(item.label));
    if (paths.length === 0) await pause(100);
  }
  const labels = paths.map((item) => item.label);
  measures.pathCompletion = {
    ms: Math.round(performance.now() - listStarted),
    yamlListed: labels.length,
    deployListed: labels.filter((label) => label.startsWith('./deploy/')).length,
    workflowsListed: labels.filter((label) => label.includes('.github')).length,
  };
  check(
    'D3 path completion lists the project’s YAML files, gears.yaml among them, and none from .github',
    labels.includes('./data/gears.yaml') &&
      labels.includes('./docker-compose.yml') &&
      !labels.some((label) => label.includes('.github')),
    measures.pathCompletion,
  );

  // D4: a 5 MB YAML tab edited (the same value as JSON beside it, for a baseline): how long the server is held, and a request on another file meanwhile.
  const BIG = Array.from(
    { length: 112_000 },
    (_, i) => `- name: part-${i}\n  x: ${i % 200}\n  y: ${(i * 7) % 100}\n  size: ${3 + (i % 6)}\n`,
  ).join('');
  writeFileSync(join(project, 'data', 'big.yaml'), BIG);
  const { uri: bigUri, diagnostics: dBig } = await open(
    'big.pathogen',
    'import parts from "./data/big.yaml";\nfor (part in parts.slice(0, 3)) {\n  circle(part.x, part.y, part.size);\n}\n',
  );
  const bigBytes = Buffer.byteLength(BIG);
  const bigFileUri = pathToFileURL(join(project, 'data', 'big.yaml')).href;
  from = published.length;
  const editAt = performance.now();
  notify('pathogen/dataFile', { uri: bigFileUri, text: BIG.replace('size: 3\n', 'size: 9\n') });
  const rechecked = await diagnosticsAfter(bigUri, from, () => true, 30000);
  const recheckMs = Math.round(performance.now() - editAt);
  // A hover on another file asked while the server reads the edited text (after its 200 ms wait).
  from = published.length;
  notify('pathogen/dataFile', { uri: bigFileUri, text: BIG.replace('size: 4\n', 'size: 8\n') });
  await pause(300);
  const hoverAsked = performance.now();
  await hoverAt(mainUri, 0, 8);
  const hoverMs = Math.round(performance.now() - hoverAsked);
  await diagnosticsAfter(bigUri, from, () => true, 30000);
  // Typing in the program beside it: the value is kept by its text, so a recheck doesn't read it again.
  const bigProgram =
    'import parts from "./data/big.yaml";\nfor (part in parts.slice(0, 4)) {\n  circle(part.x, part.y, part.size);\n}\n';
  from = published.length;
  const typedAt = performance.now();
  notify('textDocument/didChange', {
    textDocument: { uri: bigUri, version: ++version },
    contentChanges: [{ text: bigProgram }],
  });
  await diagnosticsAfter(bigUri, from, () => true, 30000);
  const typingRecheckMs = Math.round(performance.now() - typedAt);
  // The same value as JSON: what an edit to its tab costs the server.
  const BIG_JSON = JSON.stringify(
    Array.from({ length: 112_000 }, (_, i) => ({ name: `part-${i}`, x: i % 200, y: (i * 7) % 100, size: 3 + (i % 6) })),
  );
  writeFileSync(join(project, 'data', 'big.json'), BIG_JSON);
  const { uri: bigJsonProgram } = await open(
    'big-json.pathogen',
    'import parts from "./data/big.json";\nfor (part in parts.slice(0, 3)) {\n  circle(part.x, part.y, part.size);\n}\n',
  );
  const bigJsonUri = pathToFileURL(join(project, 'data', 'big.json')).href;
  from = published.length;
  const jsonEditAt = performance.now();
  notify('pathogen/dataFile', { uri: bigJsonUri, text: BIG_JSON.replace('"size":3}', '"size":9}') });
  await diagnosticsAfter(bigJsonProgram, from, () => true, 30000);
  const jsonRecheckMs = Math.round(performance.now() - jsonEditAt);
  from = published.length;
  notify('pathogen/dataFile', { uri: bigJsonUri, text: BIG_JSON.replace('"size":4}', '"size":8}') });
  await pause(300);
  const jsonHoverAsked = performance.now();
  await hoverAt(mainUri, 0, 8);
  const jsonHoverMs = Math.round(performance.now() - jsonHoverAsked);
  await diagnosticsAfter(bigJsonProgram, from, () => true, 30000);
  measures.bigJsonBaseline = {
    bytes: Buffer.byteLength(BIG_JSON),
    recheckAfterTabEditMs: jsonRecheckMs,
    hoverWhileReadingMs: jsonHoverMs,
  };
  measures.bigYaml = {
    bytes: bigBytes,
    firstCheckClean: Array.isArray(dBig) && dBig.length === 0,
    recheckAfterTabEditMs: recheckMs,
    hoverWhileReadingMs: hoverMs,
    recheckAfterTypingInProgramMs: typingRecheckMs,
  };
  check(
    'D4 a 5 MB YAML file: read, an edit to its tab rechecks the program, and typing in the program doesn’t read it again',
    Array.isArray(dBig) && dBig.length === 0 && Array.isArray(rechecked) && typingRecheckMs < 1000,
    measures.bigYaml,
  );
} catch (e) {
  check('C the language server run', false, String(e instanceof Error ? e.stack : e));
} finally {
  proc.kill();
  rmSync(project, { recursive: true, force: true });
}

const failures = results.filter((r) => !r.ok).length;
writeFileSync(
  join(here, 'verify-step6-vscode-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), failures, results, measures }, null, 2)}\n`,
);
console.log(JSON.stringify(measures, null, 2));
console.log(failures === 0 ? `All ${results.length} checks passed` : `${failures} of ${results.length} failed`);
process.exit(failures === 0 ? 0 : 1);
