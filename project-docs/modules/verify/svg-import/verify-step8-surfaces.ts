// SVG import, step 8 (note 118: "Three surfaces: one project with step 0's
// files through the CLI, VS Code and the playground; Download workspace, then
// the CLI. Done when: the same drawing path by path, and the same messages";
// note 128). In the manner of verify-3b-step9-surfaces.ts and fonts' step 7.
// Each surface through the code it ships:
// - CLI: the built `node dist/cli.js main.pathogen` (the package's bin);
// - VS Code: the extension's out/preview-modules.js with its bundled library
//   reads the project from disk, the real webview page (out/webview-html.js,
//   under its real CSP, with the bundled compiler) draws it, and the bundled
//   language server over stdio says what the Problems panel would;
// - playground: the real dev playground (dev:stack), a saved workspace holding
//   the same files; the load leaves art/large.svg deferred (past the 2 MB of
//   files an answer carries), so it's read by hash. Then Download workspace,
//   and the CLI on the unzipped folder.
//
// The project is every file of step 0's set (tests/fixtures/svg-import: 15
// exports from Figma, Illustrator and Inkscape), each drawn whole
// (`toPathBlock()`) and shape by shape in its own paint (`shape.styles`), and
// one large file. The drawings are compared path by path within 1e-9, each
// layer's paint attribute by attribute, and the log lines the CLI prints with
// the console's. Then three mistakes, the same words on every surface: a
// selector that matches nothing, used; a file that isn't SVG; a file with a
// mistake at a place in it.
//
//   npm run build; npm run build:vscode; npm run build:playground:dev (dev:stack running)
//   npx tsx project-docs/modules/verify/svg-import/verify-step8-surfaces.ts

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = process.cwd();
const EXT = join(ROOT, 'packages', 'vscode-pathogen');
const FIXTURES = join(ROOT, 'tests', 'fixtures', 'svg-import');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const WORK = join(ROOT, 'tmp', 'svg', 'step8');
const SHOTS = join(here, 'step8');
const RESULTS = join(here, 'verify-step8-surfaces-results.json');
const MB = 1024 * 1024;
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const sha = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

// ── The project: every file of step 0's set, and one large file ───────────────
interface Art {
  /** Its name in the program: `magneticDip`. */
  name: string;
  /** Its path in the project: `art/figma/Magnetic_Dip.svg`. */
  path: string;
  text: string;
}
const camel = (file: string): string => {
  const words = file
    .replace(/\.svg$/i, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  return words.map((w, i) => (i === 0 ? w[0].toLowerCase() : w[0].toUpperCase()) + w.slice(1)).join('');
};
const arts: Art[] = [];
for (const tool of readdirSync(FIXTURES).sort()) {
  const dir = join(FIXTURES, tool);
  if (!statSync(dir).isDirectory()) continue;
  for (const file of readdirSync(dir).sort()) {
    if (!file.toLowerCase().endsWith('.svg')) continue;
    // As bytes read as UTF-8: three of the files have CRLF line ends, which stay.
    arts.push({ name: camel(file), path: `art/${tool}/${file}`, text: readFileSync(join(dir, file), 'utf8') });
  }
}
/** 2.2 MB: past what one answer carries of a workspace's files, so the playground reads it by its hash. */
const LARGE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">\n<g id="all">\n${Array.from(
  { length: 34_000 },
  (_, i) => `<path id="shape-${i}" class="cut" d="M${i % 600} ${Math.floor(i / 600)}l1 1l-1 1z"/>`,
).join('\n')}\n</g>\n</svg>\n`;
const SHAPES = 'path, rect, circle, ellipse, line, polyline, polygon';
const CELL = 1500;
const cellOf = (i: number): [number, number] => [(i % 5) * CELL, Math.floor(i / 5) * CELL];
const MAIN = [
  "// Every file of step 0's set, each in a cell of its own: whole, then shape by shape in its own paint.",
  ...arts.map((art) => `import ${art.name} from "./${art.path}";`),
  'import large from "./art/large.svg";',
  '',
  `define ViewBox(0, 0, ${5 * CELL}, ${Math.ceil((arts.length + 1) / 5) * CELL});`,
  '',
  ...arts.flatMap((art, i) => {
    const [x, y] = cellOf(i);
    return [
      `${art.name}.toPathBlock().drawTo(${x}, ${y});`,
      `for ([shape, i] in ${art.name}.querySelectorAll("${SHAPES}")) {`,
      `  let part = PathLayer(\`${art.name}-\${i}\`);`,
      '  part << shape.styles;',
      '  part.apply {',
      `    shape.toPathBlock().drawTo(${x}, ${y});`,
      '  }',
      '}',
      '',
    ];
  }),
  '// The large file: one shape of its 34,000.',
  `large.querySelector("#shape-33999").toPathBlock().drawTo(${cellOf(arts.length)[0]}, ${cellOf(arts.length)[1]});`,
  '',
  `log(${arts[0].name}.viewBox.width);`,
  `log(${arts[1].name}.querySelectorAll("path").length);`,
  '',
].join('\n');
const TEXTS: Record<string, string> = {
  'main.pathogen': MAIN,
  ...Object.fromEntries(arts.map((art) => [art.path, art.text])),
  'art/large.svg': LARGE,
};

// The three mistakes, each a project of its own.
const PLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 120">
  <g id="cuts" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
  </g>
</svg>
`;
const MISTAKES: { name: string; texts: Record<string, string> }[] = [
  {
    name: 'a selector that matches nothing, used',
    texts: {
      'main.pathogen':
        'import plate from "./art/plate.svg";\n\ndefine ViewBox(0, 0, 210, 120);\nlet outline = plate.querySelector("#outlne");\noutline.toPathBlock().drawTo(0, 0);\n',
      'art/plate.svg': PLATE,
    },
  },
  {
    name: "a file that isn't SVG",
    texts: {
      'main.pathogen': 'import notes from "./art/notes.svg";\n\nM 0 0\n',
      'art/notes.svg': '<html>\n  <body>Notes about the plate</body>\n</html>\n',
    },
  },
  {
    name: 'a mistake at a place in the file',
    texts: {
      'main.pathogen': 'import broken from "./art/broken.svg";\n\nM 0 0\n',
      'art/broken.svg': '<svg xmlns="http://www.w3.org/2000/svg">\n  <g>\n</svg>\n',
    },
  },
];

function writeProject(dir: string, texts: Record<string, string>): void {
  rmSync(dir, { recursive: true, force: true });
  for (const [path, text] of Object.entries(texts)) {
    mkdirSync(join(dir, ...path.split('/').slice(0, -1)), { recursive: true });
    writeFileSync(join(dir, ...path.split('/')), text);
  }
  writeFileSync(join(dir, 'pathogen.json'), '{\n  "entryPoints": ["main.pathogen"]\n}\n');
}
const PROJECT = join(WORK, 'project');
writeProject(PROJECT, TEXTS);
const mistakeDir = (i: number): string => join(WORK, `mistake-${i + 1}`);
MISTAKES.forEach((m, i) => writeProject(mistakeDir(i), m.texts));
mkdirSync(SHOTS, { recursive: true });

// ── Comparing drawings ────────────────────────────────────────────────────────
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
/** A drawn path: its data, its layer's name, and its paint. */
interface Drawn {
  d: string;
  layer: string | null;
  paint: Record<string, string>;
}
/** What paints a path. An attribute a surface leaves out is compared as left out. */
const PAINT = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'fill-rule',
];
/** Where two drawings first differ, for a failure's detail; null when they're the same. */
function firstDifference(a: Drawn[], b: Drawn[], paint: boolean): unknown {
  if (a.length !== b.length) return { counts: [a.length, b.length] };
  for (let i = 0; i < a.length; i++) {
    if (!sameGeometry(a[i].d, b[i].d))
      return { path: i, layer: a[i].layer, a: a[i].d.slice(0, 200), b: b[i].d.slice(0, 200) };
    if (a[i].layer !== b[i].layer) return { path: i, layers: [a[i].layer, b[i].layer] };
    // The default layer's paint is each surface's own setting, not the program's (the CLI's
    // --stroke, the playground's canvas): compared apart, as colours (sameDefaultPaint).
    if (paint && a[i].layer !== 'default' && JSON.stringify(a[i].paint) !== JSON.stringify(b[i].paint)) {
      return { path: i, layer: a[i].layer, paint: [a[i].paint, b[i].paint] };
    }
  }
  return null;
}
/** A colour written `#000` as `#000000`: the CLI writes its default stroke the short way, the playground the long. */
const longHex = (value: string): string =>
  /^#[0-9a-f]{3}$/i.test(value)
    ? `#${[...value.slice(1)].map((c) => c + c).join('')}`.toLowerCase()
    : value.toLowerCase();
/** The default layer's paint on two surfaces: the same once each colour is written one way. */
function sameDefaultPaint(a: Drawn[], b: Drawn[]): { same: boolean; paint: unknown } {
  const of = (drawn: Drawn[]): Record<string, string>[] =>
    drawn
      .filter((p) => p.layer === 'default')
      .map((p) => Object.fromEntries(Object.entries(p.paint).map(([k, v]) => [k, longHex(v)])));
  return { same: JSON.stringify(of(a)) === JSON.stringify(of(b)) && of(a).length > 0, paint: [of(a), of(b)] };
}
/** The paths of an SVG document's text, in order (the CLI's --output-svg-file). */
function drawnInSvgText(svg: string): Drawn[] {
  const out: Drawn[] = [];
  for (const tag of svg.match(/<path\b[^>]*>/g) ?? []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[m[1]] = m[2];
    if (!attrs.d || attrs.d.trim() === '') continue;
    out.push({
      d: attrs.d,
      layer: attrs['data-layer-name'] ?? null,
      paint: Object.fromEntries(PAINT.filter((p) => attrs[p] !== undefined).map((p) => [p, attrs[p]])),
    });
  }
  return out;
}
/** Page-side: the same reading of path elements under `root` (an expression for an element). */
const DRAWN_IN = (root: string): string => `
  (() => {
    const within = ${root};
    if (!within) return null;
    const PAINT = ${JSON.stringify(PAINT)};
    return [...within.querySelectorAll('path[d]')]
      .filter((el) => (el.getAttribute('d') || '').trim() !== '')
      .map((el) => ({
        d: el.getAttribute('d'),
        layer: el.getAttribute('data-layer-name'),
        paint: Object.fromEntries(PAINT.filter((p) => el.hasAttribute(p)).map((p) => [p, el.getAttribute(p)])),
      }));
  })()`;

// ── 1. The CLI, as built ──────────────────────────────────────────────────────
const CLI = join(ROOT, 'dist', 'cli.js');
const cliRun = (dir: string, ...flags: string[]): { status: number | null; stdout: string; stderr: string } => {
  const run = spawnSync('node', [CLI, join(dir, 'main.pathogen'), ...flags], { encoding: 'utf8', maxBuffer: 256 * MB });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
};
/** The CLI's drawing of a project folder: its SVG file, read back. */
function cliDrawing(dir: string, out: string): { status: number | null; stderr: string; drawn: Drawn[] } {
  const run = cliRun(dir, `--output-svg-file=${out}`);
  return {
    status: run.status,
    stderr: run.stderr,
    drawn: existsSync(out) ? drawnInSvgText(readFileSync(out, 'utf8')) : [],
  };
}
rmSync(join(SHOTS, 'cli.svg'), { force: true });
const cli = cliDrawing(PROJECT, join(SHOTS, 'cli.svg'));
const cliJson = JSON.parse(cliRun(PROJECT, '--json').stdout || '{}') as { layers?: unknown[]; warnings?: unknown[] };
const named = cli.drawn.filter((p) => p.layer !== null && arts.some((art) => p.layer!.startsWith(`${art.name}-`)));
check(
  `CLI: compiles the program with its ${arts.length} real files and the large one, no warnings`,
  cli.status === 0 && cli.drawn.length > 0 && (cliJson.warnings ?? []).length === 0,
  { status: cli.status, stderr: cli.stderr.slice(0, 900), warnings: cliJson.warnings },
);
check(
  'CLI: a layer for every shape of every file, each from its own file, and the whole files besides',
  arts.every((art) => named.some((p) => p.layer!.startsWith(`${art.name}-`))) && cli.drawn.length > named.length,
  {
    paths: cli.drawn.length,
    named: named.length,
    files: arts.map((art) => [art.name, named.filter((p) => p.layer!.startsWith(`${art.name}-`)).length]),
  },
);
const painted = named.filter((p) => Object.keys(p.paint).length > 0).length;
check('CLI: the shapes’ layers carry paint from their files', painted > named.length / 2, {
  painted,
  of: named.length,
});
const cliLogs = cliRun(PROJECT, '--print-logs');
const LOG_LINES = cliLogs.stderr
  .split('\n')
  .map((l) => /^\[(?:(.+) )?line (\d+)\] (.*)$/.exec(l.trim()))
  .filter((m): m is RegExpExecArray => m !== null)
  .map((m) => ({ file: m[1] ?? null, line: Number(m[2]), text: m[3] }));
check(
  'CLI: --print-logs prints the two values read from the files',
  LOG_LINES.length === 2,
  cliLogs.stderr.slice(0, 600),
);
const cliPng = cliRun(PROJECT, `--output-svg-file=${join(SHOTS, 'cli.svg')}`, `--png=${join(SHOTS, 'cli.png')}`);
check('CLI: writes the SVG and its PNG', cliPng.status === 0, cliPng.stderr.slice(0, 600));

// Each mistake, as the CLI says it: its sentence, and the import it names.
interface Said {
  /** The sentence about the mistake, without `Error:` and without the program's own `Line N:`. */
  sentence: string;
  /** `imported from main.pathogen line 1`, or '' for a mistake in the program itself. */
  importedFrom: string;
  /** The program's line the mistake is on, when it's the program's. */
  line: number | null;
}
const cliSaid: Said[] = MISTAKES.map((m, i) => {
  const run = cliRun(mistakeDir(i));
  const lines = run.stderr
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const first = (lines[0] ?? '').replace(/^Error: /, '');
  const own = /^Line (\d+)(?:, col \d+)?: ([\s\S]*)$/.exec(first);
  const said: Said = {
    sentence: own ? own[2] : first,
    importedFrom: lines.find((l) => l.startsWith('imported from')) ?? '',
    line: own ? Number(own[1]) : null,
  };
  check(
    `CLI: ${m.name}: stops, and says where`,
    run.status !== 0 && said.sentence.length > 20,
    run.stderr.slice(0, 600),
  );
  console.log(`      the CLI's words: ${said.sentence}${said.importedFrom ? ` / ${said.importedFrom}` : ''}`);
  return said;
});
check(
  'CLI: the three mistakes read as the docs have them',
  cliSaid[0].sentence ===
    `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?` &&
    cliSaid[0].line === 5 &&
    cliSaid[1].sentence === `art/notes.svg isn't an SVG file: its first element is <html>, not <svg>.` &&
    cliSaid[1].importedFrom === 'imported from main.pathogen line 1' &&
    cliSaid[2].sentence === `art/broken.svg line 3, col 1: </svg> closes a <g> that's still open.` &&
    cliSaid[2].importedFrom === 'imported from main.pathogen line 1',
  cliSaid,
);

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
  data?: [string, { path: string; format: string; text: string }][];
} | null;
check(
  'VS Code host: each SVG file goes to the page as text, as read from disk',
  hostSide.errors.length === 0 &&
    (modules?.data ?? []).length === arts.length + 1 &&
    (modules?.data ?? []).every(([, f]) => f.format === 'svg' && f.text === TEXTS[f.path.replace(/^\//, '')]),
  { errors: hostSide.errors, sent: (modules?.data ?? []).map(([key, f]) => [key, f.format]) },
);
for (const i of [1, 2]) {
  const host = await previewModules(
    libs,
    join(mistakeDir(i), 'main.pathogen'),
    MISTAKES[i].texts['main.pathogen'],
    noUnsaved,
  );
  const text = host.errors.join('\n');
  check(
    `VS Code host: ${MISTAKES[i].name}: the CLI's words`,
    text.includes(cliSaid[i].sentence) && text.includes(cliSaid[i].importedFrom),
    host.errors,
  );
}

// ── 3. VS Code's Problems: the bundled language server over stdio ─────────────
interface LspDiagnostic {
  severity: number;
  message: string;
  range: { start: { line: number; character: number } };
}
async function problemsOf(dir: string, source: string): Promise<LspDiagnostic[] | null> {
  const proc = spawn(process.execPath, [join(EXT, 'server', 'out', 'server.js'), '--stdio'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, PATHOGEN_OFFLINE: '1' },
  });
  let buf = Buffer.alloc(0);
  const pending = new Map<number, () => void>();
  let published: LspDiagnostic[] | null = null;
  const uri = pathToFileURL(join(dir, 'main.pathogen')).href;
  proc.stdout.on('data', (d: Buffer) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      const headerEnd = buf.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      const len = Number(/Content-Length: (\d+)/.exec(buf.subarray(0, headerEnd).toString())![1]);
      if (buf.length < headerEnd + 4 + len) return;
      const msg = JSON.parse(buf.subarray(headerEnd + 4, headerEnd + 4 + len).toString()) as {
        id?: number;
        method?: string;
        params?: { uri: string; diagnostics: LspDiagnostic[] };
      };
      buf = buf.subarray(headerEnd + 4 + len);
      if (msg.id !== undefined && pending.has(msg.id)) pending.get(msg.id)!();
      else if (msg.method === 'textDocument/publishDiagnostics' && msg.params?.uri === uri)
        published = msg.params.diagnostics;
    }
  });
  const write = (msg: unknown): void => {
    const body = JSON.stringify(msg);
    proc.stdin.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  };
  try {
    await new Promise<void>((done, fail) => {
      const timer = setTimeout(() => {
        fail(new Error('the language server did not answer initialize'));
      }, 20_000);
      pending.set(1, () => {
        clearTimeout(timer);
        done();
      });
      write({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { processId: process.pid, rootUri: null, capabilities: {} },
      });
    });
    write({ jsonrpc: '2.0', method: 'initialized', params: {} });
    write({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: { textDocument: { uri, languageId: 'pathogen', version: 1, text: source } },
    });
    for (let i = 0; i < 150 && published === null; i++) await pause(100);
    // The first publish can come before the imports are read: give a second one a moment.
    await pause(600);
    return published;
  } finally {
    proc.kill();
  }
}
const mainProblems = await problemsOf(PROJECT, MAIN);
check('VS Code problems: the program has none', Array.isArray(mainProblems) && mainProblems.length === 0, mainProblems);
for (let i = 0; i < MISTAKES.length; i++) {
  const problems = (await problemsOf(mistakeDir(i), MISTAKES[i].texts['main.pathogen'])) ?? [];
  const errors = problems.filter((p) => p.severity === 1);
  const hit = errors.find((p) => p.message.includes(cliSaid[i].sentence));
  const place = cliSaid[i].line === null ? 0 : cliSaid[i].line! - 1;
  check(
    `VS Code problems: ${MISTAKES[i].name}: an error in the CLI's words, on the line the CLI names`,
    !!hit &&
      hit.range.start.line === place &&
      (cliSaid[i].importedFrom === '' || hit.message.includes(cliSaid[i].importedFrom)),
    problems.map((p) => [p.severity, p.range.start.line, p.message]),
  );
}

// ── 4. The real webview page, real CSP, bundled scripts ───────────────────────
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

// ── The playground's owner and its API ────────────────────────────────────────
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');
async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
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
const PREVIEW_LAYERS = `__deep('svg-preview-pane')?.shadowRoot?.querySelector('#preview-frame')?.contentDocument?.getElementById('preview-layers')`;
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
  // 4a. VS Code's page draws it.
  const tab = await browser.newPage();
  await tab.setViewport({ width: 900, height: 600 });
  const webviewErrors: string[] = [];
  tab.on('pageerror', (e) => webviewErrors.push(String(e instanceof Error ? e.message : e)));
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
  const update = {
    type: 'update',
    seq: 1,
    uri: 'file:///main.pathogen',
    source: MAIN,
    fontIds: [],
    notices: [],
    errors: [],
    modules,
  };
  await tab.evaluate(`window.postMessage(${JSON.stringify(update)}, '*')`);
  await tab.waitForFunction(`(document.getElementById('status') || {}).textContent === 'Compiled'`, {
    timeout: 60_000,
  });
  const vscode = ((await tab.evaluate(DRAWN_IN(`document.getElementById('preview-content')`))) ?? []) as Drawn[];
  check(
    'VS Code page: draws what the CLI draws, path by path (within 1e-9), each layer by its name',
    firstDifference(vscode, cli.drawn, false) === null,
    firstDifference(vscode, cli.drawn, false),
  );
  check(
    'VS Code page: each shape’s paint is what the CLI writes, attribute by attribute',
    firstDifference(vscode, cli.drawn, true) === null,
    firstDifference(vscode, cli.drawn, true),
  );
  check(
    'VS Code page: the default layer (the whole files) is in the same paint as the CLI’s',
    sameDefaultPaint(vscode, cli.drawn).same,
    sameDefaultPaint(vscode, cli.drawn).paint,
  );
  await tab.screenshot({ path: join(SHOTS, 'vscode-preview.png') });
  const csp = (await tab.evaluate('window.__csp')) as string[];
  check('VS Code page: no CSP violations, no page errors', csp.length === 0 && webviewErrors.length === 0, {
    csp,
    webviewErrors,
  });
  await tab.close();

  // 4b. The playground: a saved workspace with the same files.
  const createFrom = async (name: string, texts: Record<string, string>): Promise<string> => {
    const created = await api('POST', '/workspace', {
      name,
      files: Object.fromEntries(Object.entries(texts).map(([p, text]) => [p, { text }])),
      entryPoints: ['main.pathogen'],
    });
    if (typeof created.id !== 'string') throw new Error(`create failed: ${JSON.stringify(created).slice(0, 400)}`);
    made.push(created.id);
    return created.id;
  };
  const NAME = `SVG three surfaces ${ownerId.slice(0, 6)}`;
  const id = await createFrom(NAME, TEXTS);
  const loaded = (await api('GET', `/workspace/${id}`)) as {
    files?: Record<string, { deferred?: boolean; text?: string }>;
  };
  check(
    'playground: the load leaves art/large.svg deferred (past the 2 MB an answer carries), and carries the rest as text',
    loaded.files?.['art/large.svg']?.deferred === true &&
      arts.every((art) => loaded.files?.[art.path]?.text === art.text),
    loaded.files &&
      Object.fromEntries(Object.entries(loaded.files).map(([p, f]) => [p, f.deferred ? 'deferred' : 'text'])),
  );

  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });
  page.on('dialog', (d) => void d.accept());
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e instanceof Error ? e.message : String(e)));
  const downloads = join(WORK, 'downloads');
  rmSync(downloads, { recursive: true, force: true });
  mkdirSync(downloads, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(downloads) });
  await page.evaluateOnNewDocument(
    `window.__name = (f) => f; localStorage.setItem(${JSON.stringify(ANON_KEY)}, ${JSON.stringify(ownerId)}); localStorage.setItem('pathogen-theme', 'light');`,
  );
  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded' });
  const playground =
    (await until<Drawn[]>(
      page,
      `const ds = ${DRAWN_IN(PREVIEW_LAYERS)}; return ds && ds.length === ${cli.drawn.length} ? ds : null;`,
      120_000,
    )) ??
    (await ev<Drawn[] | null>(page, `return ${DRAWN_IN(PREVIEW_LAYERS)};`)) ??
    [];
  check(
    'playground: draws what the CLI draws, path by path (within 1e-9), each layer by its name',
    firstDifference(playground, cli.drawn, false) === null,
    firstDifference(playground, cli.drawn, false),
  );
  check(
    'playground: each shape’s paint is what the CLI writes, attribute by attribute',
    firstDifference(playground, cli.drawn, true) === null,
    firstDifference(playground, cli.drawn, true),
  );
  check(
    'playground: the default layer (the whole files) is in the same paint as the CLI’s, its colour written #000000 for #000',
    sameDefaultPaint(playground, cli.drawn).same,
    sameDefaultPaint(playground, cli.drawn).paint,
  );
  check('playground: no error panel', (await ev<string>(page, PANEL_TEXT)) === '', await ev<string>(page, PANEL_TEXT));
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('#console-toggle').click(); return 1;`);
  const wanted = LOG_LINES.map((l) => `${l.file ? `${l.file} line` : 'Line'} ${l.line}: ${l.text}`);
  const consoleText =
    (await until<string>(
      page,
      `const t = (() => { ${CONSOLE_TEXT} })(); return ${JSON.stringify(wanted)}.every((w) => t.includes(w)) ? t : null;`,
      20_000,
    )) ?? (await ev<string>(page, CONSOLE_TEXT));
  check(
    "playground: the console shows each of the CLI's log lines, at its line, in the same words",
    wanted.length > 0 && wanted.every((w) => consoleText.includes(w)),
    { wanted, console: consoleText.slice(0, 600) },
  );
  await pause(800);
  await page.screenshot({ path: join(SHOTS, 'playground.png') });

  // 4c. Download workspace, then the CLI on the unzipped folder.
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('.menu-btn').click(); return 1;`);
  await pause(300);
  await ev(
    page,
    `__deep('app-breadcrumb').shadowRoot.querySelector('[data-action="download-workspace"]').click(); return 1;`,
  );
  let zipPath = '';
  for (let i = 0; i < 150 && zipPath === ''; i++) {
    const zip = readdirSync(downloads).find((f) => f.endsWith('.zip'));
    if (zip) zipPath = join(downloads, zip);
    else await pause(200);
  }
  const unzipped = join(WORK, 'unzipped');
  rmSync(unzipped, { recursive: true, force: true });
  if (zipPath !== '') execFileSync('unzip', ['-q', '-o', zipPath, '-d', unzipped]);
  const top = existsSync(unzipped) ? readdirSync(unzipped) : [];
  const folder = top.length === 1 ? join(unzipped, top[0]) : unzipped;
  const held = (p: string): string => (existsSync(join(folder, p)) ? sha(readFileSync(join(folder, p))) : 'missing');
  const entryPoints = existsSync(join(folder, 'pathogen.json'))
    ? (JSON.parse(readFileSync(join(folder, 'pathogen.json'), 'utf8')) as { entryPoints?: string[] }).entryPoints
    : null;
  const differing = Object.entries(TEXTS)
    .filter(([p, t]) => held(p) !== sha(t))
    .map(([p]) => p);
  check(
    'Download workspace: the .zip holds every file byte for byte (CRLF line ends too), and pathogen.json names the main',
    zipPath !== '' && differing.length === 0 && JSON.stringify(entryPoints) === JSON.stringify(['main.pathogen']),
    { zip: zipPath, differing, entryPoints },
  );
  const fromZip = existsSync(join(folder, 'main.pathogen')) ? cliDrawing(folder, join(WORK, 'from-zip.svg')) : null;
  check(
    'Download workspace, then the CLI: the same drawing as the CLI on the project, paint and all',
    !!fromZip && fromZip.status === 0 && firstDifference(fromZip.drawn, cli.drawn, true) === null,
    fromZip
      ? {
          status: fromZip.status,
          stderr: fromZip.stderr.slice(0, 400),
          difference: firstDifference(fromZip.drawn, cli.drawn, true),
        }
      : 'no folder',
  );

  // 4d. The three mistakes, each in a workspace: the error panel's words.
  for (let i = 0; i < MISTAKES.length; i++) {
    const mistakeId = await createFrom(`SVG mistake ${i + 1} ${ownerId.slice(0, 6)}`, MISTAKES[i].texts);
    await page.goto(`${PAGES_URL}/workspace/${mistakeId}`, { waitUntil: 'domcontentloaded' });
    // The panel's own layout: a file's name as a heading, then "Line N:" and the words.
    const key = cliSaid[i].sentence
      .slice(cliSaid[i].sentence.indexOf(':') + 1)
      .trim()
      .slice(0, 40);
    const panel =
      (await until<string>(
        page,
        `const t = (() => { ${PANEL_TEXT} })(); return t.includes(${JSON.stringify(key)}) ? t : null;`,
        60_000,
      )) ?? (await ev<string>(page, PANEL_TEXT));
    const flat = panel.replace(/\s+/g, ' ');
    // The words after the file's name and place, which the panel sets out as a heading and a line link.
    const words = cliSaid[i].sentence.replace(/^art\/\S+\.svg (?:line \d+(?:, col \d+)?: )?/, '');
    const fileNamed = /^art\/(\S+\.svg) /.exec(cliSaid[i].sentence)?.[1];
    check(
      `playground: ${MISTAKES[i].name}: the error panel has the CLI's words${fileNamed ? ', under the file’s name' : ''}`,
      flat.includes(words) &&
        (!fileNamed || flat.includes(`art/${fileNamed}`)) &&
        (cliSaid[i].line === null || flat.includes(`Line ${cliSaid[i].line}`)),
      { panel, expected: cliSaid[i] },
    );
    await page.screenshot({ path: join(SHOTS, `playground-mistake-${i + 1}.png`) });
  }
  check('playground: no page errors', pageErrors.length === 0, pageErrors);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
  server.close();
}

writeFileSync(
  RESULTS,
  `${JSON.stringify({ when: new Date().toISOString(), files: arts.map((art) => art.path), paths: cli.drawn.length, results }, null, 2)}\n`,
);
console.log(`\n${results.length - failures}/${results.length} passed`);
process.exit(failures === 0 ? 0 : 1);
