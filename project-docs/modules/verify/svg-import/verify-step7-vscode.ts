/**
 * SVG import, step 7 (note 127): what the built .vsix ships, driven as fonts'
 * step 6 was (verify/fonts/step6/verify-6-vscode.mjs). Requires
 * `npm run build:vscode` first; no network.
 *
 *   A. The extension's own code as shipped (out/): the files an import reads,
 *      the watchers' glob, an open tab's rule, and the preview's message for
 *      a program that imports an SVG file.
 *   B. The real webview page under its CSP, with the bundled library: the
 *      page reads the SVG file's text itself and draws what the CLI draws; an
 *      unsaved edit to the SVG file redraws.
 *   C. The bundled language server over stdio: hover on the import's name;
 *      completion inside querySelector("…") and inside the import's quotes;
 *      the underline on a selector that matches nothing; an unsaved edit to
 *      the SVG file (pathogen/dataFile) and a save on disk recheck the
 *      program; a file that isn't SVG is an error at its import.
 *
 * Run from the repo root: npx tsx project-docs/modules/verify/svg-import/verify-step7-vscode.ts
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
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail: unknown = ''): void => {
  const said = typeof detail === 'string' ? detail : JSON.stringify(detail);
  results.push({ name, ok, detail: ok ? '' : said });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  — ${said}`}`);
};
process.env.PATHOGEN_OFFLINE = '1';

// ── The project: the mockup's plate, a file that isn't SVG, and a program ────
/** The mockup's file (project-docs/modules/mockups-svg-v1/shoot.ts). */
const PLATE = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" fill="none" stroke="#1f2a44" stroke-width="1" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
    <circle class="hole" cx="176" cy="14" r="4"/>
    <circle class="hole" cx="14" cy="86" r="4"/>
    <circle class="hole" cx="176" cy="86" r="4"/>
  </g>
  <g id="logo" transform="translate(105 60)">
    <path id="mark" fill="#e4572e" d="M0-26 7-9 26-9 11 3 17 22 0 11-17 22-11 3-26-9-7-9Z"/>
    <circle id="hub" fill="#fff" r="4"/>
  </g>
</svg>
`;
const MAIN = `import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);
let outline = plate.querySelector("#outline");
outline.toPathBlock().drawTo(0, 0);
for (hole in plate.querySelectorAll(".hole")) {
  hole.toPathBlock().drawTo(0, 0);
}
`;
mkdirSync(join(root, 'tmp'), { recursive: true });
const project = mkdtempSync(join(root, 'tmp', 'step7-vscode-'));
mkdirSync(join(project, 'art'));
writeFileSync(join(project, 'pathogen.json'), '{}\n');
writeFileSync(join(project, 'art', 'plate.svg'), PLATE);
writeFileSync(join(project, 'art', 'notes.svg'), '<html><body>Notes about the plate</body></html>\n');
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

// ── A. The extension's code and the preview's imports, as shipped ────────────
const bundled = createRequire(join(ext, 'server', 'node_modules', '_resolve.js'));
const libs = { lib: bundled('pathogen-lang'), node: bundled('pathogen-lang/node') };
const dataFiles = require(join(ext, 'out', 'data-files.js')) as {
  IMPORTABLE_FILES_GLOB: string;
  isImportedFile: (path: string) => boolean;
  openTabText: (doc: { uri: { fsPath: string }; isDirty: boolean; getText: () => string }) => string | undefined;
};
check(
  'A1 the watchers’ glob takes in SVG files',
  dataFiles.IMPORTABLE_FILES_GLOB === '**/*.{pathogen,json,geojson,topojson,fold,csv,tsv,svg}',
  dataFiles.IMPORTABLE_FILES_GLOB,
);
const tab = (isDirty: boolean) => ({
  uri: { fsPath: join(project, 'art', 'plate.svg') },
  isDirty,
  getText: () => 'edited',
});
check(
  'A2 an SVG file is one an import reads (an .svgz isn’t); its tab counts only with unsaved edits',
  dataFiles.isImportedFile('/p/art/plate.svg') &&
    dataFiles.isImportedFile('C:\\p\\art\\PLATE.SVG') &&
    !dataFiles.isImportedFile('/p/art/plate.svgz') &&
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
  'A3 the preview’s message carries the SVG file as text, and watches it',
  found.errors.length === 0 &&
    JSON.stringify(found.message?.data.map(([key, file]) => [key, file.format, file.text === PLATE])) ===
      JSON.stringify([['/art/plate.svg', 'svg', true]]) &&
    JSON.stringify(found.watched) === JSON.stringify([join(project, 'art', 'plate.svg')]),
  { errors: found.errors, data: found.message?.data.map(([key, file]) => [key, file.format]), watched: found.watched },
);
// The CLI's words for a mistake in an imported file: the file, then the import that reads it (docs/svg-import.md "Errors").
const NOT_SVG = `art/notes.svg isn't an SVG file: its first element is <html>, not <svg>.`;
const refused = await previewModules(libs, mainPath, 'import notes from "./art/notes.svg";\n', () => undefined);
check(
  'A4 a file that isn’t SVG stops the preview, in the CLI’s words: the file, then the import',
  JSON.stringify(refused.errors) === JSON.stringify([`Error: ${NOT_SVG}\n  imported from main.pathogen line 1`]),
  refused.errors,
);
const EDITED = PLATE.replace('width="190"', 'width="90"');
const unsaved = await previewModules(libs, mainPath, MAIN, (p) =>
  p === join(project, 'art', 'plate.svg') ? EDITED : undefined,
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

  // What postMessage carries is JSON: the page reads the SVG file's text itself.
  await post(1, JSON.parse(JSON.stringify(found.message)));
  await view.waitForFunction(`document.getElementById('status').textContent === 'Compiled'`, { timeout: 15000 });
  const dom = await drawnPaths();
  const cli = cliLayers(mainPath);
  check(
    'B1 the preview draws the imported shapes as the CLI draws them',
    cli.length > 0 && JSON.stringify(dom.slice(0, cli.length)) === JSON.stringify(cli),
    { preview: dom.map((d) => d.slice(0, 60)), cli: cli.map((d) => d.slice(0, 60)) },
  );
  check(
    'B2 and they are the plate’s: the outline’s edge of 174, then four holes of radius 4',
    /^M 0 0 m 18 10 l 174 0 a 8 8 0 0 1 8 8 l 0 84 /.test(dom[0] ?? '') && (dom[0].match(/a 4 4 /g) ?? []).length >= 4,
    (dom[0] ?? '').slice(0, 200),
  );
  await view.screenshot({ path: join(here, 'step7-vscode-webview.png') });

  // An unsaved edit to the SVG file's tab: the outline is 90 wide.
  await post(2, JSON.parse(JSON.stringify(unsaved.message)));
  await view.waitForFunction(
    `[...document.querySelectorAll('#preview-content path[d]')].some((el) => el.getAttribute('d').includes('l 74 0'))`,
    { timeout: 15000 },
  );
  const edited = await drawnPaths();
  check(
    'B3 an unsaved edit to the SVG file redraws: the outline’s edge is 74',
    /^M 0 0 m 18 10 l 74 0 a 8 8 0 0 1 8 8 /.test(edited[0] ?? ''),
    (edited[0] ?? '').slice(0, 120),
  );
  const csp = (await view.evaluate('window.__csp')) as string[];
  check('B4 no CSP violations and no page errors', csp.length === 0 && pageErrors.length === 0, { csp, pageErrors });
} catch (e) {
  check('B the webview run', false, String(e instanceof Error ? e.stack : e));
} finally {
  await browser.close();
  server.close();
}

// ── C. The bundled language server over stdio ────────────────────────────────
const proc = spawn(process.execPath, [join(ext, 'server', 'out', 'server.js'), '--stdio'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  env: { ...process.env, PATHOGEN_OFFLINE: '1' },
});
interface Message {
  id?: number;
  method?: string;
  result?: unknown;
  params?: { uri: string; diagnostics: LspDiagnostic[] };
}
interface LspDiagnostic {
  severity: number;
  message: string;
  range: { start: { line: number; character: number }; end: { line: number; character: number } };
}
let lspBuf = Buffer.alloc(0);
const pendingLsp = new Map<number, (msg: Message) => void>();
const published: { uri: string; diagnostics: LspDiagnostic[] }[] = [];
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
    } else if (msg.method === 'textDocument/publishDiagnostics' && msg.params) published.push(msg.params);
  }
});
const lspWrite = (msg: unknown): void => {
  const body = JSON.stringify(msg);
  proc.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
};
let nextId = 1;
const request = async (method: string, params: unknown): Promise<unknown> =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      reject(new Error(`LSP timeout: ${method}; stderr: ${lspStderr.slice(-300)}`));
    }, 20000);
    pendingLsp.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg.result);
    });
    lspWrite({ jsonrpc: '2.0', id, method, params });
  });
const notify = (method: string, params: unknown): void => lspWrite({ jsonrpc: '2.0', method, params });
/** The first diagnostics published for a document after `from` that `want` accepts; null if none comes. */
async function diagnosticsAfter(
  uri: string,
  from: number,
  want: (ds: LspDiagnostic[]) => boolean = () => true,
): Promise<LspDiagnostic[] | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    const hit = published.slice(from).find((p) => p.uri === uri && want(p.diagnostics));
    if (hit) return hit.diagnostics;
    await new Promise((r) => {
      setTimeout(r, 100);
    });
  }
  return (
    published
      .slice(from)
      .filter((p) => p.uri === uri)
      .pop()?.diagnostics ?? null
  );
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
const itemsOf = (
  result: unknown,
): { label: string; detail?: string; sortText?: string; textEdit?: { newText: string } }[] =>
  (Array.isArray(result) ? result : ((result as { items?: unknown[] } | null)?.items ?? [])) as never;

try {
  await request('initialize', { processId: process.pid, rootUri: null, capabilities: {} });
  notify('initialized', {});

  // C1: the program, clean; hover on the import's name.
  const { uri: mainUri, diagnostics: d1 } = await open('main.pathogen', MAIN);
  check('C1 the program that imports the SVG file has no problems', Array.isArray(d1) && d1.length === 0, brief(d1));
  const hover = (await request('textDocument/hover', {
    textDocument: { uri: mainUri },
    position: { line: 0, character: 8 },
  })) as { contents: { value?: string } | string } | null;
  const hoverText = typeof hover?.contents === 'string' ? hover.contents : (hover?.contents.value ?? '');
  check(
    'C2 hover on the import’s name says what the file holds (mockup 2b)',
    hoverText.includes('art/plate.svg · viewBox 0 0 210 120 · 7 shapes · ids: cuts, outline, logo, mark, hub'),
    hoverText,
  );

  // C3: completion inside querySelector("#…"): the ids, in the file's order, each with what it is.
  const typing = MAIN.replace('plate.querySelector("#outline")', 'plate.querySelector("#")');
  notify('textDocument/didChange', {
    textDocument: { uri: mainUri, version: ++version },
    contentChanges: [{ text: typing }],
  });
  const ids = itemsOf(
    await request('textDocument/completion', { textDocument: { uri: mainUri }, position: { line: 3, character: 36 } }),
  );
  const byText = [...ids].sort((a, b) => ((a.sortText ?? '') < (b.sortText ?? '') ? -1 : 1));
  check(
    'C3 completion inside querySelector("#…") lists the file’s ids in its order, each with what it is (mockup 2a)',
    JSON.stringify(byText.map((item) => `${item.label} ${item.detail}`)) ===
      JSON.stringify([
        '#cuts group · 5 shapes',
        '#outline rect',
        '#logo group · 2 shapes',
        '#mark path',
        '#hub circle',
      ]) && byText.every((item) => item.textEdit?.newText === item.label),
    byText.map((item) => [item.label, item.detail, item.sortText, item.textEdit?.newText]),
  );
  const classes = itemsOf(
    await request('textDocument/completion', { textDocument: { uri: mainUri }, position: { line: 5, character: 38 } }),
  );
  check(
    'C4 and after a dot, its classes',
    typing.split('\n')[5].slice(0, 38) === 'for (hole in plate.querySelectorAll(".' &&
      JSON.stringify(classes.map((item) => `${item.label} ${item.detail}`)) === JSON.stringify(['.hole 4 circles']),
    { line: typing.split('\n')[5].slice(0, 38), items: classes.map((item) => [item.label, item.detail]) },
  );

  // C5: completion inside an import's quotes lists the project's SVG files.
  const { uri: pathUri } = await open('paths.pathogen', 'import art from "./";\n');
  let paths: ReturnType<typeof itemsOf> = [];
  for (let i = 0; i < 40 && paths.length === 0; i++) {
    paths = itemsOf(
      await request('textDocument/completion', {
        textDocument: { uri: pathUri },
        position: { line: 0, character: 19 },
      }),
    ).filter((item) => item.label.endsWith('.svg'));
    if (paths.length === 0) {
      await new Promise((r) => {
        setTimeout(r, 150);
      });
    }
  }
  check(
    'C5 completion inside an import’s quotes lists the SVG files, as SVG files',
    JSON.stringify(paths.map((item) => [item.label, item.detail]).sort()) ===
      JSON.stringify([
        ['./art/notes.svg', 'SVG file'],
        ['./art/plate.svg', 'SVG file'],
      ]),
    paths.map((item) => [item.label, item.detail]),
  );

  // C6: a selector that matches nothing is underlined, with the nearest id. The null isn't used, so it's the only problem.
  const NO_MATCH = 'art/plate.svg has no element with the id outlne. Did you mean outline?';
  const TYPO = 'import plate from "./art/plate.svg";\nlet outline = plate.querySelector("#outlne");\n';
  const { uri: typoUri, diagnostics: d6 } = await open('typo.pathogen', TYPO);
  check(
    'C6 a selector that matches nothing is underlined, a warning, with the nearest id',
    JSON.stringify(brief(d6)) === JSON.stringify([[2, 1, 35, NO_MATCH]]),
    brief(d6),
  );

  // C7: an unsaved edit to the SVG file's tab (the extension sends its text): the id is there now, so the underline goes.
  const plateUri = pathToFileURL(join(project, 'art', 'plate.svg')).href;
  let from = published.length;
  notify('pathogen/dataFile', { uri: plateUri, text: PLATE.replace('id="outline"', 'id="outlne"') });
  const d7 = await diagnosticsAfter(typoUri, from, (ds) => ds.length === 0);
  check(
    'C7 an unsaved edit to the SVG file rechecks the program that imports it',
    Array.isArray(d7) && d7.length === 0,
    brief(d7),
  );
  // Saved or closed without saving: the disk counts again, and the underline is back.
  from = published.length;
  notify('pathogen/dataFile', { uri: plateUri, text: null });
  const d7b = await diagnosticsAfter(typoUri, from, (ds) => ds.length === 1);
  check(
    'C8 taken back (saved, or closed), the file on disk counts again',
    JSON.stringify(brief(d7b)) === JSON.stringify([[2, 1, 35, NO_MATCH]]),
    brief(d7b),
  );

  // C9: the file changed on disk (the extension's watcher tells the server).
  from = published.length;
  writeFileSync(join(project, 'art', 'plate.svg'), PLATE.replace('id="outline"', 'id="outlne"'));
  notify('workspace/didChangeWatchedFiles', { changes: [{ uri: plateUri, type: 2 }] });
  const d9 = await diagnosticsAfter(typoUri, from, (ds) => ds.length === 0);
  check('C9 the SVG file saved on disk rechecks the program', Array.isArray(d9) && d9.length === 0, brief(d9));
  writeFileSync(join(project, 'art', 'plate.svg'), PLATE);

  // C10: the missing element, used: the compile's error at that line (mockup 2c).
  const USED = `${TYPO}outline.toPathBlock().drawTo(0, 0);\n`;
  const { diagnostics: d10 } = await open('used.pathogen', USED);
  const usedError = d10?.find((d) => d.severity === 1);
  check(
    'C10 used, the missing element is an error that names the selector and the nearest id (mockup 2c)',
    !!usedError &&
      usedError.range.start.line === 2 &&
      usedError.message.includes(
        `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?`,
      ),
    brief(d10),
  );

  // C11: a file that isn't SVG is an error at its import.
  const { diagnostics: d11 } = await open('notes.pathogen', 'import notes from "./art/notes.svg";\n');
  check(
    'C11 a file that isn’t SVG is an error at its import, in the CLI’s words',
    JSON.stringify(brief(d11)) === JSON.stringify([[1, 0, 18, `${NOT_SVG}\n  imported from notes.pathogen line 1`]]),
    brief(d11),
  );
} catch (e) {
  check('C the language server run', false, String(e instanceof Error ? e.stack : e));
} finally {
  proc.kill();
  rmSync(project, { recursive: true, force: true });
}

const failures = results.filter((r) => !r.ok).length;
writeFileSync(
  join(here, 'verify-step7-vscode-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`,
);
console.log(failures === 0 ? `All ${results.length} checks passed` : `${failures} of ${results.length} failed`);
process.exit(failures === 0 ? 0 : 1);
