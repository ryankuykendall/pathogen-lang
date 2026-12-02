/**
 * Font files, step 6e (note 111): what the built .vsix ships, driven as
 * verify-vscode-fonts.mjs drives it. Requires `npm run build:vscode` first;
 * no network (PATHOGEN_OFFLINE=1).
 *
 *   A. The extension host's font session (out/font-session.js, the library
 *      from the bundled server/node_modules): a damaged font is an error at
 *      its @font line; a font file named with a dot loads.
 *   B. The real webview page under its CSP: text in 'Inter.var' (a font file
 *      named with a dot) is set in its font, as wide as the same bytes under
 *      a plain name and not as a fallback; its glyphs draw as the CLI draws
 *      them.
 *   C. The bundled language server over stdio: completion inside @font "…"
 *      with each file's size; the font-name warning's fix in quotes; the
 *      damaged font at its line; a bare dotted name's fix; the quoted name
 *      clean.
 *
 * Run from the repo root: node project-docs/modules/verify/fonts/step6/verify-6-vscode.mjs
 */
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer';

const root = process.cwd();
const ext = join(root, 'packages', 'vscode-pathogen');
const SHOTS = join(root, 'project-docs', 'modules', 'verify', 'fonts', 'step6');
const require = createRequire(import.meta.url);
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  — ${detail}`}`);
};
process.env.PATHOGEN_OFFLINE = '1';

// ── The project: Baumans as itself and as Inter.var.ttf, and a damaged copy ──
mkdirSync(join(root, 'tmp'), { recursive: true });
const project = mkdtempSync(join(root, 'tmp', 'step6-vscode-'));
mkdirSync(join(project, 'fonts'));
writeFileSync(join(project, 'pathogen.json'), '{}\n');
const BAUMANS = join(root, 'fonts', 'Baumans', 'Baumans-Regular.ttf');
copyFileSync(BAUMANS, join(project, 'fonts', 'Baumans-Regular.ttf'));
copyFileSync(BAUMANS, join(project, 'fonts', 'Inter.var.ttf'));
/** A copy with one table zeroed: its directory sound, so only reading its tables finds it (tests/host/font-bytes.ts). */
function withTableZeroed(bytes, tag) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < view.getUint16(4); i++) {
    const record = 12 + i * 16;
    if (Buffer.from(bytes.subarray(record, record + 4)).toString('latin1') === tag) {
      const out = Uint8Array.from(bytes);
      const offset = view.getUint32(record + 8);
      out.fill(0, offset, offset + view.getUint32(record + 12));
      return out;
    }
  }
  throw new Error(`no ${tag}`);
}
writeFileSync(join(project, 'fonts', 'Bad.ttf'), withTableZeroed(new Uint8Array(readFileSync(BAUMANS)), 'maxp'));
const DAMAGED = `@font file "./fonts/Bad.ttf" can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.`;

const DOTTED_PROGRAM = [
  '@font "./fonts/Inter.var.ttf";',
  '@font "./fonts/Baumans-Regular.ttf";',
  'define ViewBox(0, 0, 400, 200);',
  'let word = PathBlock.fromGlyph("Ab", #{ font-family: \'Inter.var\'; font-size: 72; });',
  'M 20 80',
  'word[0].draw()',
  "define TextLayer('dotted') #{ font-family: 'Inter.var'; font-size: 40; fill: #333; }",
  "define TextLayer('plain') #{ font-family: Baumans-Regular; font-size: 40; fill: #333; }",
  "layer('dotted').apply { text(20, 140)`Gear Works` }",
  "layer('plain').apply { text(20, 190)`Gear Works` }",
].join('\n');
const dottedPath = join(project, 'dotted.pathogen');
writeFileSync(dottedPath, DOTTED_PROGRAM);

/** The CLI's path layers for a file. */
function cliLayers(file) {
  const out = execFileSync('npx', ['tsx', 'src/cli.ts', file, '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out)
    .layers.filter((l) => l.type === 'path' && l.d)
    .map((l) => l.d);
}

// ── A. The extension host's font session, as shipped ─────────────────────────
const bundled = createRequire(join(ext, 'server', 'node_modules', '_resolve.js'));
const libs = { lib: bundled('pathogen-lang'), node: bundled('pathogen-lang/node') };
const { FontSession } = require(join(ext, 'out', 'font-session.js'));
const session = new FontSession(libs);

const damaged = await session.load('M 0 0\n@font "./fonts/Bad.ttf";', join(project, 'bad.pathogen'));
check(
  'A1 a damaged font is an error at its @font line, for the preview',
  JSON.stringify(damaged.errors) === JSON.stringify([`Line 2, col 1: ${DAMAGED}`]) && damaged.fontIds.length === 0,
  JSON.stringify(damaged.errors),
);
const dotted = await session.load(DOTTED_PROGRAM, dottedPath);
const dottedPayloads = session.undelivered(dotted.fontIds);
check(
  'A2 a font file named with a dot loads under its name',
  dotted.errors.length === 0 &&
    dottedPayloads
      .map((f) => f.family)
      .sort()
      .join() === 'Baumans-Regular,Inter.var',
  JSON.stringify({ errors: dotted.errors, families: dottedPayloads.map((f) => f.family) }),
);

// ── B. The real webview page, real CSP, bundled scripts ──────────────────────
const TYPES = { '.js': 'text/javascript', '.html': 'text/html' };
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
const { getWebviewContent } = require(join(ext, 'out', 'webview-html.js'));
page = getWebviewContent(
  `${base}/compiler/index.global.js`,
  `${base}/compiler/pan-zoom.global.js`,
  base,
  'verifynonce',
);

const browser = await puppeteer.launch({ headless: 'shell' });
try {
  const tab = await browser.newPage();
  await tab.setViewport({ width: 900, height: 480 });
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
  await tab.evaluate(
    (list) =>
      window.postMessage(
        {
          type: 'fonts',
          fonts: list.map((f) => ({
            ...f,
            buffer: Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)).buffer,
            b64: undefined,
          })),
        },
        '*',
      ),
    dottedPayloads.map((f) => ({
      id: f.id,
      family: f.family,
      weight: f.weight,
      style: f.style,
      kind: f.kind,
      b64: Buffer.from(f.buffer).toString('base64'),
    })),
  );
  await tab.evaluate((msg) => window.postMessage(msg, '*'), {
    type: 'update',
    seq: 1,
    uri: pathToFileURL(dottedPath).href,
    source: DOTTED_PROGRAM,
    fontIds: dotted.fontIds,
    notices: [],
    errors: [],
  });
  await tab.waitForFunction(() => document.getElementById('status').textContent === 'Compiled', { timeout: 15000 });
  const widths = await tab.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
    const text = (layer) => document.querySelector(`#preview-content text[data-layer-name="${layer}"]`);
    const probe = text('dotted').cloneNode(true);
    probe.setAttribute('font-family', 'no-such-family-anywhere');
    text('dotted').parentNode.appendChild(probe);
    const out = {
      family: text('dotted').getAttribute('font-family'),
      dotted: text('dotted').getComputedTextLength(),
      plain: text('plain').getComputedTextLength(),
      fallback: probe.getComputedTextLength(),
    };
    probe.remove();
    return out;
  });
  check(
    "B1 text in 'Inter.var' is set in its font: as wide as the same bytes under a plain name, not as a fallback",
    widths.family === "'Inter.var'" &&
      Math.abs(widths.dotted - widths.plain) < 0.5 &&
      Math.abs(widths.dotted - widths.fallback) > 2,
    JSON.stringify(widths),
  );
  const faces = await tab.$eval('#pathogen-font-faces', (el) => el.textContent);
  check(
    'B2 the face is named for the file, in quotes',
    faces.includes('font-family: "Inter.var"'),
    faces.slice(0, 200),
  );
  const dom = await tab.$$eval('#preview-content path[d]', (els) => els.map((el) => el.getAttribute('d')));
  const cli = cliLayers(dottedPath);
  check(
    "B3 glyphs from 'Inter.var' draw as the CLI draws them",
    cli.length > 0 && JSON.stringify(dom.slice(0, cli.length)) === JSON.stringify(cli),
    `${dom.length} preview paths, ${cli.length} CLI layers`,
  );
  await tab.screenshot({ path: join(SHOTS, 'vscode-webview-dotted.png') });
  const csp = await tab.evaluate(() => window.__csp);
  check(
    'B4 no CSP violations and no page errors',
    csp.length === 0 && pageErrors.length === 0,
    JSON.stringify({ csp, pageErrors }),
  );
} catch (e) {
  check('B the webview run', false, String(e && e.stack));
} finally {
  await browser.close();
  server.close();
}

// ── C. The bundled language server over stdio ────────────────────────────────
const proc = spawn(process.execPath, [join(ext, 'server', 'out', 'server.js'), '--stdio'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  env: { ...process.env, PATHOGEN_OFFLINE: '1' },
});
let lspBuf = Buffer.alloc(0);
const pendingLsp = new Map();
const notifications = [];
let lspStderr = '';
proc.stderr.on('data', (d) => {
  lspStderr += d;
});
proc.stdout.on('data', (d) => {
  lspBuf = Buffer.concat([lspBuf, d]);
  for (;;) {
    const headerEnd = lspBuf.indexOf('\r\n\r\n');
    if (headerEnd === -1) return;
    const len = Number(/Content-Length: (\d+)/.exec(lspBuf.slice(0, headerEnd).toString())[1]);
    if (lspBuf.length < headerEnd + 4 + len) return;
    const msg = JSON.parse(lspBuf.slice(headerEnd + 4, headerEnd + 4 + len).toString());
    lspBuf = lspBuf.slice(headerEnd + 4 + len);
    if (msg.id !== undefined && pendingLsp.has(msg.id)) {
      pendingLsp.get(msg.id)(msg);
      pendingLsp.delete(msg.id);
    } else if (msg.method) notifications.push(msg);
  }
});
const lspWrite = (msg) => {
  const body = JSON.stringify(msg);
  proc.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
let nextId = 1;
const request = (method, params) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(
      () => reject(new Error(`LSP timeout: ${method}; stderr: ${lspStderr.slice(-300)}`)),
      20000,
    );
    pendingLsp.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg.result);
    });
    lspWrite({ jsonrpc: '2.0', id, method, params });
  });
const notify = (method, params) => lspWrite({ jsonrpc: '2.0', method, params });
const diagnosticsFor = async (uri) => {
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    const hit = notifications
      .filter((n) => n.method === 'textDocument/publishDiagnostics' && n.params.uri === uri)
      .pop();
    if (hit) return hit.params.diagnostics;
    await new Promise((r) => setTimeout(r, 150));
  }
  return null;
};
let opened = 0;
const open = async (name, text) => {
  const uri = pathToFileURL(join(project, name)).href;
  writeFileSync(join(project, name), text);
  notify('textDocument/didOpen', { textDocument: { uri, languageId: 'pathogen', version: ++opened, text } });
  return { uri, diagnostics: await diagnosticsFor(uri) };
};
const brief = (ds) =>
  JSON.stringify(ds?.map((d) => [d.severity, d.range.start.line, d.range.start.character, d.message]));
try {
  await request('initialize', { processId: process.pid, rootUri: null, capabilities: {} });
  notify('initialized', {});

  // C1: completion inside @font "./" — the listing comes after the first check, so ask until it's there.
  const { uri: completeUri } = await open('complete.pathogen', '@font "./";\nM 0 0\n');
  let items = [];
  for (let i = 0; i < 40 && items.length === 0; i++) {
    const result = await request('textDocument/completion', {
      textDocument: { uri: completeUri },
      position: { line: 0, character: 9 },
    });
    items = (Array.isArray(result) ? result : (result?.items ?? [])).filter((item) =>
      item.label.startsWith('./fonts/'),
    );
    if (items.length === 0) await new Promise((r) => setTimeout(r, 150));
  }
  const kb = (file) => libs.lib.formatBytes(statSync(join(project, 'fonts', file)).size);
  const got = items.map((item) => [item.label, item.detail]).sort((a, b) => a[0].localeCompare(b[0]));
  const want = ['Bad.ttf', 'Baumans-Regular.ttf', 'Inter.var.ttf'].map((file) => [
    `./fonts/${file}`,
    `font file · ${kb(file)}`,
  ]);
  check(
    'C1 completion inside @font "…" lists the font files, each with its size, as the playground does',
    JSON.stringify(got) === JSON.stringify(want) && want[1][1] === 'font file · 49 KB',
    JSON.stringify({ got, want }),
  );

  // C2: the font-name warning's fix writes the dotted name in quotes. (No glyph call:
  // it would stop the compile before the warnings, which come at its end.)
  const { diagnostics: d2 } = await open(
    'font-name.pathogen',
    '@font "./fonts/Inter.var.ttf";\nlet s = #{ font-family: Baumans; font-size: 20; };\nM 0 0\n',
  );
  const nameWarning =
    "font-family: Baumans names the font inside ./fonts/Inter.var.ttf, which styles call Inter.var. Write font-family: 'Inter.var' to use the file.";
  check(
    'C2 the font-name warning’s fix writes the file’s name in quotes',
    !!d2 && d2.some((d) => d.message === nameWarning),
    brief(d2),
  );

  // C3: the damaged font at its @font line.
  const { diagnostics: d3 } = await open('damaged.pathogen', 'M 0 0\n@font "./fonts/Bad.ttf";\n');
  check(
    'C3 a damaged font is an error at its @font line',
    !!d3 && d3.length === 1 && d3[0].severity === 1 && d3[0].range.start.line === 1 && d3[0].message === DAMAGED,
    brief(d3),
  );

  // C4: a bare dotted name, and its fix; C5: the quoted name, clean.
  const { diagnostics: d4 } = await open(
    'bare.pathogen',
    '@font "./fonts/Inter.var.ttf";\nlet s = #{ font-family: Inter.var; };\n',
  );
  const bare = `Style value for "font-family": Inter.var has a dot in it, so it goes in quotes. Write font-family: 'Inter.var';`;
  check(
    'C4 a bare dotted name is an error that says how to write it',
    !!d4 && d4.some((d) => d.message.endsWith(bare)),
    brief(d4),
  );
  const { diagnostics: d5 } = await open('quoted.pathogen', DOTTED_PROGRAM);
  check("C5 the program in 'Inter.var' has no problems", Array.isArray(d5) && d5.length === 0, brief(d5));
} catch (e) {
  check('C the language server run', false, String(e && e.stack));
} finally {
  proc.kill();
  rmSync(project, { recursive: true, force: true });
}

const failures = results.filter((r) => !r.ok).length;
writeFileSync(
  join(SHOTS, 'verify-6-vscode-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`,
);
console.log(failures === 0 ? `All ${results.length} checks passed` : `${failures} of ${results.length} failed`);
process.exit(failures === 0 ? 0 : 1);
