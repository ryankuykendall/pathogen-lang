/**
 * Phase 3b step 5: a CSV that isn't UTF-8, in what ships (note 96). Requires
 * `npm run build` and `npm run build:vscode` first.
 *   A. the built CLI (the package's bin): the import's message with the Excel
 *      advice, and exit 1;
 *   B. the browser bundle the playground loads: `notUtf8Advice`, which its
 *      uploads call, is there and gives the docs' words;
 *   C. the built extension's rule (out/data-files.js): a data file's tab
 *      counts only with unsaved edits;
 *   D. the bundled language server over stdio: the program that imports the
 *      file is underlined with the advice; a tab's unsaved text, sent as the
 *      extension sends it, is read instead; taken back, the disk counts again.
 *
 * Run from the repo root: node project-docs/modules/verify/verify-3b-step5.mjs
 * Writes verify-3b-step5-results.json beside this script; exits 1 on a failure.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const ext = join(root, 'packages', 'vscode-pathogen');
const require = createRequire(import.meta.url);
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  — ${detail}`}`);
};

// ── A project: Excel's plain "CSV" of Tromsø (Windows-1252: ø is 0xF8) ────────
mkdirSync(join(root, 'tmp'), { recursive: true });
const project = mkdtempSync(join(root, 'tmp', 'verify-3b-step5-'));
mkdirSync(join(project, 'data'));
const MAIN = '// main.pathogen\nimport cities from "./data/cities.csv";\nfor (city in cities) {\n  circle(city.x, 50, 5);\n}\n';
writeFileSync(join(project, 'pathogen.json'), '{}\n');
writeFileSync(join(project, 'main.pathogen'), MAIN);
const encode = (text) => new TextEncoder().encode(text);
writeFileSync(join(project, 'data', 'cities.csv'), new Uint8Array([...encode('name,x\nTroms'), 0xf8, ...encode(',75\n')]));
const ADVICE = 'In Excel, save it as "CSV UTF-8".';
const MESSAGE = `import file "./data/cities.csv" isn't UTF-8 text, so it can't be read. Save it as UTF-8. ${ADVICE}`;

// ── A. The built CLI ──────────────────────────────────────────────────────────
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const cli = join(root, pkg.bin['pathogen-lang']);
const run = spawnSync(process.execPath, [cli, 'main.pathogen'], { cwd: project, encoding: 'utf8' });
check(
  'A1 the built CLI prints the message with its advice, and exits 1',
  run.status === 1 && run.stderr.trim() === `main.pathogen:2:20: error: ${MESSAGE}`,
  JSON.stringify([run.status, run.stderr]),
);

// ── B. The browser bundle the playground loads ────────────────────────────────
const sandbox = { window: {}, self: {}, console };
sandbox.globalThis = sandbox;
runInNewContext(readFileSync(join(root, 'dist', 'index.global.js'), 'utf8'), sandbox);
const lang = sandbox.PathogenLang ?? sandbox.window.PathogenLang ?? sandbox.self.PathogenLang;
const advice = lang ? ['csv', 'tsv', 'json'].map((f) => lang.notUtf8Advice(lang.dataFormatOf(`data/x.${f}`))) : null;
check(
  "B1 the browser bundle's notUtf8Advice gives the docs' words for .csv and .tsv, and none for .json",
  JSON.stringify(advice) ===
    JSON.stringify([ADVICE, 'In Excel, save it as "CSV UTF-8" and import the .csv file.', '']),
  JSON.stringify(advice),
);

// ── C. The built extension's rule ─────────────────────────────────────────────
const { openTabText } = require(join(ext, 'out', 'data-files.js'));
const tab = (file, isDirty, text = 'shown') => ({ uri: { fsPath: file }, isDirty, getText: () => text });
const rule = [
  openTabText(tab(join(project, 'data', 'cities.csv'), false)),
  openTabText(tab(join(project, 'data', 'cities.csv'), true)),
  openTabText(tab(join(project, 'main.pathogen'), false)),
];
check(
  "C1 the built extension: a data file's clean tab gives way to the disk; an edited one counts; a .pathogen tab counts",
  rule[0] === undefined && rule[1] === 'shown' && rule[2] === 'shown',
  rule.map(String).join(', '),
);

// ── D. The bundled language server over stdio ─────────────────────────────────
const child = spawn(process.execPath, [join(ext, 'server', 'out', 'server.js'), '--stdio'], {
  stdio: ['pipe', 'pipe', 'inherit'],
});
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
const mainUri = pathToFileURL(join(project, 'main.pathogen')).href;
const csvUri = pathToFileURL(join(project, 'data', 'cities.csv')).href;
const messages = () => (diagnostics.get(mainUri) ?? []).map((d) => `${d.range.start.line + 1}:${d.range.start.character + 1} ${d.message}`);

try {
  await request('initialize', {
    processId: process.pid,
    rootUri: pathToFileURL(project).href,
    capabilities: {},
    initializationOptions: { maxDataSize: null },
  });
  notify('initialized', {});
  notify('textDocument/didOpen', { textDocument: { uri: mainUri, languageId: 'pathogen', version: 1, text: MAIN } });
  check(
    'D1 the program that imports it is underlined at the path, with the advice',
    await diagnosticsWhere(() => messages().includes(`2:20 ${MESSAGE}`)),
    JSON.stringify(messages()),
  );
  // The tab edited: the extension sends its unsaved text (sendDataFiles).
  notify('pathogen/dataFile', { uri: csvUri, text: 'name,x\nTromso,75\n' });
  check(
    "D2 an edited tab's unsaved text is read instead: no error",
    await diagnosticsWhere(() => diagnostics.has(mainUri) && messages().length === 0),
    JSON.stringify(messages()),
  );
  // Saved or closed: taken back, and the disk counts again.
  notify('pathogen/dataFile', { uri: csvUri, text: null });
  check(
    'D3 taken back, the file on disk counts again: the error and its advice',
    await diagnosticsWhere(() => messages().includes(`2:20 ${MESSAGE}`)),
    JSON.stringify(messages()),
  );
} finally {
  child.kill();
  rmSync(project, { recursive: true, force: true });
}

writeFileSync(join(here, 'verify-3b-step5-results.json'), `${JSON.stringify(results, null, 2)}\n`);
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length > 0 ? 1 : 0);
