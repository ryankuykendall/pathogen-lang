/**
 * Phase 3b step 4: CSV imports in VS Code, as shipped (docs/data-import.md
 * "In each tool" and "In the editor"). Requires `npm run build:vscode` first.
 *   A. the extension host's side (out/preview-modules.js) with the bundled
 *      library: each reading of a CSV file goes to the page as text, with its
 *      hints, and which reading each import is;
 *   B. the real webview page (out/webview-html.js) under its real CSP, with
 *      the bundled scripts: it reads each reading again and draws what the
 *      CLI draws; an unsaved edit to the CSV file redraws;
 *   C. the bundled language server over stdio: hover on a CSV import, a row's
 *      columns after a dot, the hints inside `with { }`, the whole list after
 *      `columns: ` (plain text), the "has no column" warning, an unsaved CSV
 *      edit rechecking its importer, a format's mistake on its name after
 *      `with` and at its line in the module, and a half-typed clause's message.
 *
 * Run from the repo root: node project-docs/modules/verify/verify-3b-step4.mjs
 * Writes verify-3b-step4-results.json beside this script; exits 1 on a failure.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const ext = join(root, 'packages', 'vscode-pathogen');
const require = createRequire(import.meta.url);
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  — ${detail}`}`);
};

// ── A project: a CSV file read two ways, a format in a module ─────────────────
mkdirSync(join(root, 'tmp'), { recursive: true });
const project = mkdtempSync(join(root, 'tmp', 'verify-3b-step4-'));
const write = (path, text) => {
  mkdirSync(join(project, ...path.split('/').slice(0, -1)), { recursive: true });
  writeFileSync(join(project, ...path.split('/')), text);
};
const CITIES = '# Norway\nname;x;y\nOslo;60;30\nBergen;25;28\nTromsø;75;8\n';
const FORMATS =
  'module;\n\nexport const citiesFormat = {\n  delimiter: ";",\n  comment: "#",\n  columns: [{ key: "x", type: Number }, { key: "y", type: Number }]\n};\n';
const MAIN = [
  '// main.pathogen',
  'import { citiesFormat } from "./formats.pathogen";',
  'import cities from "./data/cities.csv" with { delimiter: ";", comment: "#" };',
  'import points from "./data/cities.csv" with citiesFormat;',
  '',
  'define ViewBox(0, 0, 100, 50);',
  '',
  'for (city in cities) {',
  '  circle(city.x, city.y, 4);',
  '}',
  'for (point in points) {',
  '  circle(point.x, point.y, 2);',
  '}',
  'log(cities[0].nme);',
  '',
].join('\n');
write('pathogen.json', '{}\n');
write('data/cities.csv', CITIES);
write('formats.pathogen', FORMATS);
write('formats-bad.pathogen', 'module;\n\nexport const badFormat = {\n  delimeter: ";"\n};\n');
write('main.pathogen', MAIN);

function sameGeometry(a, b) {
  const NUM = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;
  if (a.replace(NUM, '#') !== b.replace(NUM, '#')) return false;
  const na = a.match(NUM) ?? [];
  const nb = b.match(NUM) ?? [];
  return (
    na.length === nb.length &&
    na.every((v, i) => Math.abs(Number(v) - Number(nb[i])) <= 1e-9 * Math.max(1, Math.abs(Number(v))))
  );
}

function cliPaths(file) {
  const out = execFileSync('npx', ['tsx', 'src/cli.ts', file, '--json'], { encoding: 'utf8' });
  return JSON.parse(out)
    .layers.filter((l) => l.type === 'path' && l.d)
    .map((l) => l.d);
}

// ── A. The extension host's side, as shipped ──────────────────────────────────
const bundled = createRequire(join(ext, 'server', 'node_modules', '_resolve.js'));
const libs = { lib: bundled('pathogen-lang'), node: bundled('pathogen-lang/node') };
const { previewModules } = require(join(ext, 'out', 'preview-modules.js'));
const noBuffers = () => undefined;

const imports = await previewModules(libs, join(project, 'main.pathogen'), MAIN, noBuffers);
const message = JSON.parse(JSON.stringify(imports.message ?? null));
const readings = (message?.data ?? []).map(([key, file]) => [key.split('\0')[0], file.format, file.hints?.delimiter]);
check(
  'A1 each reading of the CSV goes as text with its hints, and each import is placed on one',
  imports.errors.length === 0 &&
    readings.length === 2 &&
    readings.every(
      ([path, format, delimiter]) => path === '/data/cities.csv' && format === 'csv' && delimiter === ';',
    ) &&
    message.data.every(([, file]) => file.text === CITIES) &&
    message.dataKeys?.[0]?.[1]?.length === 2,
  JSON.stringify({ errors: imports.errors, readings, dataKeys: message?.dataKeys }),
);
check(
  'A2 it watches the CSV file and the module that holds the format',
  JSON.stringify([...imports.watched].sort()) ===
    JSON.stringify([join(project, 'data', 'cities.csv'), join(project, 'formats.pathogen')].sort()),
  JSON.stringify(imports.watched),
);

// ── B. The real webview page, real CSP, bundled scripts ───────────────────────
const TYPES = { '.js': 'text/javascript', '.html': 'text/html' };
const { getWebviewContent } = require(join(ext, 'out', 'webview-html.js'));
let page = '';
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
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
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
page = getWebviewContent(
  `${base}/compiler/index.global.js`,
  `${base}/compiler/pan-zoom.global.js`,
  base,
  'verifynonce',
);

const browser = await puppeteer.launch({ headless: 'shell' });
try {
  const tab = await browser.newPage();
  await tab.setViewport({ width: 900, height: 420 });
  const pageErrors = [];
  tab.on('pageerror', (e) => pageErrors.push(String(e && e.message)));
  await tab.evaluateOnNewDocument(() => {
    window.__posted = [];
    window.__csp = [];
    window.acquireVsCodeApi = () => ({ postMessage: (m) => window.__posted.push(m), getState() {}, setState() {} });
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await tab.goto(base, { waitUntil: 'load' });
  await tab.waitForFunction(() => window.__posted.some((m) => m.type === 'ready'), { timeout: 10000 });
  const send = (msg) => tab.evaluate((m) => window.postMessage(m, '*'), msg);
  const previewPaths = () =>
    tab.$$eval('#preview-content path[d]', (els) =>
      els.map((el) => el.getAttribute('d')).filter((d) => d.trim() !== ''),
    );
  const waitStatus = (text) =>
    tab.waitForFunction((t) => document.getElementById('status').textContent === t, { timeout: 15000 }, text);
  const update = (seq, modules) =>
    send({
      type: 'update',
      seq,
      uri: 'file:///main.pathogen',
      source: MAIN,
      fontIds: [],
      notices: [],
      errors: [],
      modules,
    });

  await update(1, message);
  await waitStatus('Compiled');
  const drawn = await previewPaths();
  const cli = cliPaths(join(project, 'main.pathogen'));
  check(
    'B1 a program reading one CSV two ways (hints, and a format) draws what the CLI draws (within 1e-9)',
    drawn.length > 0 && drawn.length === cli.length && drawn.every((d, i) => sameGeometry(d, cli[i])),
    JSON.stringify({ drawn, cli }),
  );
  const circles = drawn.join(' ').match(/M/g)?.length ?? 0;
  check('B2 …three cities and three points', circles === 6, `M count ${circles}`);

  // An unsaved edit to the CSV file: one city left.
  const edited = '# Norway\nname;x;y\nOslo;60;30\n';
  const editedImports = await previewModules(libs, join(project, 'main.pathogen'), MAIN, (p) =>
    p === join(project, 'data', 'cities.csv') ? edited : undefined,
  );
  await update(2, JSON.parse(JSON.stringify(editedImports.message)));
  await waitStatus('Compiled');
  const redrawn = (await previewPaths()).join(' ').match(/M/g)?.length ?? 0;
  check(
    'B3 an unsaved edit to the CSV file redraws with its text (one city, one point)',
    redrawn === 2,
    `M count ${redrawn}`,
  );

  const csp = await tab.evaluate(() => window.__csp);
  check(
    'B4 no CSP violations, no page errors',
    csp.length === 0 && pageErrors.length === 0,
    JSON.stringify({ csp, pageErrors }),
  );
} finally {
  await browser.close();
  server.close();
}

// ── C. The bundled language server over stdio ─────────────────────────────────
const serverScript = join(ext, 'server', 'out', 'server.js');
const child = spawn(process.execPath, [serverScript, '--stdio'], { stdio: ['pipe', 'pipe', 'inherit'] });
let buffer = Buffer.alloc(0);
let nextId = 1;
const pending = new Map();
const diagnostics = new Map();
const waiters = [];
child.stdout.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd < 0) return;
    const length = Number(/Content-Length: (\d+)/i.exec(buffer.slice(0, headerEnd).toString())[1]);
    if (buffer.length < headerEnd + 4 + length) return;
    const msg = JSON.parse(buffer.slice(headerEnd + 4, headerEnd + 4 + length).toString());
    buffer = buffer.slice(headerEnd + 4 + length);
    if (msg.id !== undefined && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method === 'textDocument/publishDiagnostics') {
      diagnostics.set(msg.params.uri, msg.params.diagnostics);
      for (const w of [...waiters]) w();
    } else if (msg.id !== undefined && msg.method) {
      sendRpc({ jsonrpc: '2.0', id: msg.id, result: null });
    }
  }
});
function sendRpc(m) {
  const body = Buffer.from(JSON.stringify(m));
  child.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
  child.stdin.write(body);
}
const request = (method, params) =>
  new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    sendRpc({ jsonrpc: '2.0', id, method, params });
  });
const notify = (method, params) => sendRpc({ jsonrpc: '2.0', method, params });
const diagnosticsWhere = (ok, ms = 8000) =>
  new Promise((resolve) => {
    const done = () => {
      if (ok()) {
        waiters.splice(waiters.indexOf(done), 1);
        clearTimeout(timer);
        resolve(true);
      }
    };
    const timer = setTimeout(() => {
      waiters.splice(waiters.indexOf(done), 1);
      resolve(false);
    }, ms);
    waiters.push(done);
    done();
  });
const uri = (path) => pathToFileURL(join(project, ...path.split('/'))).href;
const mainUri = uri('main.pathogen');
const messagesOf = (u = mainUri) => (diagnostics.get(u) ?? []).map((d) => d.message);
/** Open a document, wait for its first check, and complete at the end of `text`. */
async function completeAtEnd(name, text) {
  const docUri = uri(name);
  notify('textDocument/didOpen', { textDocument: { uri: docUri, languageId: 'pathogen', version: 1, text } });
  await diagnosticsWhere(() => diagnostics.has(docUri));
  const lines = text.split('\n');
  const reply = await request('textDocument/completion', {
    textDocument: { uri: docUri },
    position: { line: lines.length - 1, character: lines[lines.length - 1].length },
    context: { triggerKind: 1 },
  });
  return reply.result ?? [];
}

try {
  await request('initialize', {
    processId: process.pid,
    rootUri: pathToFileURL(project).href,
    capabilities: { textDocument: { completion: { completionItem: { snippetSupport: true } } } },
    initializationOptions: { maxDataSize: null },
  });
  notify('initialized', {});
  notify('textDocument/didOpen', { textDocument: { uri: mainUri, languageId: 'pathogen', version: 1, text: MAIN } });
  check(
    'C1 a misspelled column is a warning with the column it means',
    await diagnosticsWhere(() => messagesOf().includes('data/cities.csv has no column nme. Did you mean name?')),
    JSON.stringify(diagnostics.get(mainUri)),
  );

  const hover = await request('textDocument/hover', {
    textDocument: { uri: mainUri },
    position: { line: 2, character: 9 },
  });
  check(
    'C2 hover on a CSV import read with hints: its rows and typed columns',
    hover.result?.contents?.value ===
      '**cities** — *imported data*\n\ndata/cities.csv · 3 rows: name (String), x (Number), y (Number)',
    JSON.stringify(hover.result),
  );

  // `city.` on line 8, `  circle(city.x, …`: complete after the dot (character 14).
  const columns = await request('textDocument/completion', {
    textDocument: { uri: mainUri },
    position: { line: 8, character: 14 },
    context: { triggerKind: 2, triggerCharacter: '.' },
  });
  const columnLabels = (columns.result ?? []).map((i) => `${i.label} ${i.detail}`);
  check(
    "C3 completion after a row's dot: its columns and their types",
    JSON.stringify(columnLabels) === JSON.stringify(['name String', 'x Number', 'y Number']),
    JSON.stringify(columnLabels),
  );

  const hints = (
    await completeAtEnd('hints.pathogen', 'import cities from "./data/cities.csv" with { comment: "#", ')
  ).map((i) => i.label);
  check(
    'C4 inside with { }: the hints not given yet',
    JSON.stringify(hints) === JSON.stringify(['columns', 'header', 'delimiter', 'decimal', 'skip']),
    JSON.stringify(hints),
  );

  const list = await completeAtEnd(
    'columns.pathogen',
    'import cities from "./data/cities.csv" with { delimiter: ";", comment: "#", columns: ',
  );
  check(
    "C5 after columns: the whole list as read with the clause's other hints, inserted as plain text",
    list.length === 1 &&
      list[0].label === '[{ key: "name", type: String }, …]' &&
      list[0].detail === '3 columns, as read from data/cities.csv' &&
      list[0].insertText ===
        '[{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }]' &&
      list[0].insertTextFormat === 1,
    JSON.stringify(list),
  );

  // An unsaved CSV edit that adds a column nme: the warning goes; closed, it's back.
  notify('pathogen/dataFile', { uri: uri('data/cities.csv'), text: CITIES.replace('name;x;y', 'name;x;y;nme') });
  check(
    'C6 an unsaved CSV edit rechecks the file that imports it (the column now exists)',
    await diagnosticsWhere(() => !messagesOf().some((m) => m.includes('nme'))),
    JSON.stringify(messagesOf()),
  );
  notify('pathogen/dataFile', { uri: uri('data/cities.csv'), text: null });
  check(
    'C7 closing it reads the file on disk again (the warning is back)',
    await diagnosticsWhere(() => messagesOf().some((m) => m.includes('nme'))),
    JSON.stringify(messagesOf()),
  );

  // A format with a mistake: on its name after `with`, and at its line in the module when that's open.
  const badUri = uri('bad.pathogen');
  const moduleUri = uri('formats-bad.pathogen');
  notify('textDocument/didOpen', {
    textDocument: {
      uri: moduleUri,
      languageId: 'pathogen',
      version: 1,
      text: readFileSync(join(project, 'formats-bad.pathogen'), 'utf8'),
    },
  });
  notify('textDocument/didOpen', {
    textDocument: {
      uri: badUri,
      languageId: 'pathogen',
      version: 1,
      text: 'import { badFormat } from "./formats-bad.pathogen";\nimport parts from "./data/cities.csv" with badFormat;\n',
    },
  });
  const onName = () =>
    (diagnostics.get(badUri) ?? []).find(
      (d) =>
        d.message.startsWith("formats-bad.pathogen line 4, col 3: delimeter isn't a hint.") && d.range.start.line === 1,
    );
  check(
    "C8 a format's mistake is underlined on its name after with",
    (await diagnosticsWhere(() => onName() !== undefined)) &&
      // `badFormat` in `import parts from "./data/cities.csv" with badFormat;`
      onName().range.start.character === 43 &&
      onName().range.end.character === 52,
    JSON.stringify(diagnostics.get(badUri)),
  );
  check(
    '…and at its line in the module',
    await diagnosticsWhere(() =>
      (diagnostics.get(moduleUri) ?? []).some(
        (d) => d.message.startsWith("delimeter isn't a hint.") && d.range.start.line === 3,
      ),
    ),
    JSON.stringify(diagnostics.get(moduleUri)),
  );

  const halfUri = uri('half.pathogen');
  notify('textDocument/didOpen', {
    textDocument: {
      uri: halfUri,
      languageId: 'pathogen',
      version: 1,
      text: 'import c from "./data/cities.csv" with;\n',
    },
  });
  check(
    "C9 a half-typed clause: its own message, not Missing ';'",
    await diagnosticsWhere(() =>
      messagesOf(halfUri).includes(
        'with needs its hints after it: with { delimiter: ";" }, or the name of a format imported from a module.',
      ),
    ),
    JSON.stringify(messagesOf(halfUri)),
  );
} finally {
  child.kill();
  rmSync(project, { recursive: true, force: true });
}

writeFileSync(join(here, 'verify-3b-step4-results.json'), `${JSON.stringify(results, null, 2)}\n`);
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
