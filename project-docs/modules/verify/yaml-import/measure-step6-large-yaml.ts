/**
 * YAML import, step 6 (note 141): what a large YAML file's edit costs in VS
 * Code, in each of the three places that read it, against the same value as
 * JSON. Each edit is new text, so nothing is cached.
 *
 *   host:    the extension host's previewModules (out/, the bundled library),
 *            which reads the imported file for the preview's message. It runs
 *            on the host's main thread, which every extension shares.
 *   webview: the preview page reading the file itself (the real page, under
 *            its CSP), from the update message to "Compiled".
 *   server:  the bundled language server, from pathogen/dataFile to the
 *            program's diagnostics (less the server's 200 ms wait).
 *
 * Requires `npm run build:vscode`. Run from the repo root:
 *   npx tsx project-docs/modules/verify/yaml-import/measure-step6-large-yaml.ts
 */
import { spawn } from 'node:child_process';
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
process.env.PATHOGEN_OFFLINE = '1';
const pause = async (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const SIZES_MB = [1, 5, 10];
const ROW_BYTES = 45; // a YAML row below is about 45 bytes
const yamlOf = (rows: number, size = 3): string =>
  Array.from(
    { length: rows },
    (_, i) => `- name: part-${i}\n  x: ${i % 200}\n  y: ${(i * 7) % 100}\n  size: ${i === 0 ? size : 3 + (i % 6)}\n`,
  ).join('');
const jsonOf = (rows: number, size = 3): string =>
  JSON.stringify(
    Array.from({ length: rows }, (_, i) => ({
      name: `part-${i}`,
      x: i % 200,
      y: (i * 7) % 100,
      size: i === 0 ? size : 3 + (i % 6),
    })),
  );
const program = (file: string): string =>
  `import parts from "./data/${file}";\nfor (part in parts.slice(0, 3)) {\n  circle(part.x, part.y, part.size);\n}\n`;

mkdirSync(join(root, 'tmp'), { recursive: true });
const project = mkdtempSync(join(root, 'tmp', 'yaml-step6-large-'));
mkdirSync(join(project, 'data'));
writeFileSync(join(project, 'pathogen.json'), '{}\n');

interface Row {
  format: 'yaml' | 'json';
  mb: number;
  bytes: number;
  hostMs: number;
  webviewMs: number;
  serverMs: number;
}
const rows: Row[] = [];
const cases: { format: 'yaml' | 'json'; mb: number; file: string; text: string; edited: string }[] = [];
for (const mb of SIZES_MB) {
  const n = Math.round((mb * 1_000_000) / ROW_BYTES);
  cases.push({ format: 'yaml', mb, file: `big-${mb}.yaml`, text: yamlOf(n), edited: yamlOf(n, 9) });
  cases.push({ format: 'json', mb, file: `big-${mb}.json`, text: jsonOf(n), edited: jsonOf(n, 9) });
}
for (const c of cases) {
  writeFileSync(join(project, 'data', c.file), c.text);
  writeFileSync(join(project, `${c.file}.pathogen`), program(c.file));
}

// ── host ──
const bundled = createRequire(join(ext, 'server', 'node_modules', '_resolve.js'));
const libs = { lib: bundled('pathogen-lang'), node: bundled('pathogen-lang/node') };
const { previewModules } = require(join(ext, 'out', 'preview-modules.js')) as {
  previewModules: (
    libs: unknown,
    file: string,
    source: string,
    openText: (path: string) => string | undefined,
  ) => Promise<{ message?: unknown; errors: string[] }>;
};
const messages = new Map<string, unknown>();
const hostMs = new Map<string, number>();
for (const c of cases) {
  const main = join(project, `${c.file}.pathogen`);
  await previewModules(libs, main, program(c.file), () => undefined); // the file as it was: cached
  const t0 = performance.now();
  const found = await previewModules(libs, main, program(c.file), (p) =>
    p === join(project, 'data', c.file) ? c.edited : undefined,
  );
  hostMs.set(c.file, Math.round(performance.now() - t0));
  if (found.errors.length > 0) throw new Error(`${c.file}: ${found.errors.join('; ')}`);
  messages.set(c.file, JSON.parse(JSON.stringify(found.message)));
}

// ── webview ──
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
const webviewMs = new Map<string, number>();
const browser = await puppeteer.launch({ headless: 'shell' });
try {
  for (const c of cases) {
    const view = await browser.newPage();
    await view.evaluateOnNewDocument(`
      window.__name = (f) => f;
      window.__posted = [];
      window.acquireVsCodeApi = () => ({ postMessage: (m) => window.__posted.push(m), getState() {}, setState() {} });
    `);
    await view.goto(base, { waitUntil: 'load' });
    await view.waitForFunction(`window.__posted.some((m) => m.type === 'ready')`, { timeout: 10000 });
    const main = join(project, `${c.file}.pathogen`);
    const update = JSON.stringify({
      type: 'update',
      seq: 1,
      uri: pathToFileURL(main).href,
      source: program(c.file),
      fontIds: [],
      notices: [],
      errors: [],
      modules: messages.get(c.file),
    });
    const ms = (await view.evaluate(`new Promise((resolve) => {
      const status = document.getElementById('status');
      const t0 = performance.now();
      const seen = () => status.textContent === 'Compiled' ? resolve(Math.round(performance.now() - t0)) : setTimeout(seen, 5);
      window.postMessage(${update}, '*');
      setTimeout(seen, 0);
    })`)) as number;
    webviewMs.set(c.file, ms);
    await view.close();
  }
} finally {
  await browser.close();
  server.close();
}

// ── server ──
const proc = spawn(process.execPath, [join(ext, 'server', 'out', 'server.js'), '--stdio'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  env: { ...process.env, PATHOGEN_OFFLINE: '1' },
});
let buf = Buffer.alloc(0);
const pending = new Map<number, () => void>();
const published: { uri: string; at: number }[] = [];
proc.stdout.on('data', (d: Buffer) => {
  buf = Buffer.concat([buf, d]);
  for (;;) {
    const end = buf.indexOf('\r\n\r\n');
    if (end === -1) return;
    const len = Number(/Content-Length: (\d+)/.exec(buf.subarray(0, end).toString())![1]);
    if (buf.length < end + 4 + len) return;
    const msg = JSON.parse(buf.subarray(end + 4, end + 4 + len).toString()) as {
      id?: number;
      method?: string;
      params?: { uri: string };
    };
    buf = buf.subarray(end + 4 + len);
    if (msg.id !== undefined && pending.has(msg.id)) {
      pending.get(msg.id)!();
      pending.delete(msg.id);
    } else if (msg.method === 'textDocument/publishDiagnostics' && msg.params) {
      published.push({ uri: msg.params.uri, at: performance.now() });
    }
  }
});
const write = (msg: unknown): void => {
  const body = JSON.stringify(msg);
  proc.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
await new Promise<void>((resolve) => {
  pending.set(1, resolve);
  write({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { processId: process.pid, rootUri: null, capabilities: {} },
  });
});
write({ jsonrpc: '2.0', method: 'initialized', params: {} });
const publishedFor = async (uri: string, from: number): Promise<number> => {
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const hit = published.slice(from).find((p) => p.uri === uri);
    if (hit) return hit.at;
    await pause(10);
  }
  throw new Error(`no diagnostics for ${uri}`);
};
const serverMs = new Map<string, number>();
try {
  for (const c of cases) {
    const uri = pathToFileURL(join(project, `${c.file}.pathogen`)).href;
    let from = published.length;
    write({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: { textDocument: { uri, languageId: 'pathogen', version: 1, text: program(c.file) } },
    });
    await publishedFor(uri, from);
    from = published.length;
    const sent = performance.now();
    write({
      jsonrpc: '2.0',
      method: 'pathogen/dataFile',
      params: { uri: pathToFileURL(join(project, 'data', c.file)).href, text: c.edited },
    });
    // The server waits 200 ms before it checks; that wait isn't the read's.
    serverMs.set(c.file, Math.round((await publishedFor(uri, from)) - sent - 200));
    write({ jsonrpc: '2.0', method: 'textDocument/didClose', params: { textDocument: { uri } } });
  }
} finally {
  proc.kill();
  rmSync(project, { recursive: true, force: true });
}

for (const c of cases) {
  rows.push({
    format: c.format,
    mb: c.mb,
    bytes: Buffer.byteLength(c.text),
    hostMs: hostMs.get(c.file)!,
    webviewMs: webviewMs.get(c.file)!,
    serverMs: serverMs.get(c.file)!,
  });
}
console.table(rows);
writeFileSync(
  join(here, 'measure-step6-large-yaml.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), note: 'one cold read of an edit, in ms; the server less its 200 ms wait', rows }, null, 2)}\n`,
);
