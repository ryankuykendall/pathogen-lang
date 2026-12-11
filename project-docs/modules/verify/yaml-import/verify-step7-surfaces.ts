// YAML import, step 7 (note 135: "Three surfaces: one project with YAML files
// through the CLI, VS Code and the playground; Download workspace, then the
// CLI. Done when: the same drawing, and the same messages"; note 142). Built on
// SVG import's step 8 (verify/svg-import/verify-step8-surfaces.ts), each
// surface through the code it ships:
// - CLI: the built `node dist/cli.js main.pathogen` (the package's bin);
// - VS Code: the extension's out/preview-modules.js with its bundled library
//   reads the project from disk, the real webview page (out/webview-html.js,
//   under its real CSP, with the bundled compiler) draws it, and the bundled
//   language server over stdio says what the Problems panel would;
// - playground: the real dev playground (dev:stack), a saved workspace holding
//   the same files; data/parts.yaml (2.2 MB) is past the 2 MB of files an
//   answer carries, so it's read by hash, and past the page's 200 KB, so the
//   page doesn't read it for the editors. Then Download workspace, and the
//   CLI on the unzipped folder.
//
// The project: mockup v1's gears (anchors, a merge key, a merge of two), a
// .yml palette (a `---` start, a flow mapping, quoted colours, a tag, a
// comment that cuts a title short, | and > blocks) read by the program and by
// a module, a track (flow lists, 0x and 0o numbers, a quoted key), and the
// large file. Drawings are compared path by path within 1e-9 (the rule for
// every surface: the page's sine and Node's differ in the last bit), each
// layer's paint attribute by attribute, and the CLI's log lines with the
// playground console's. Then five mistakes: four in a YAML file, in the CLI's
// words on every surface; and a key no item has, a warning only the editors
// give, in the same words in VS Code and the playground.
//
//   npm run build; npm run build:vscode; npm run build:playground:dev (dev:stack running)
//   npx tsx project-docs/modules/verify/yaml-import/verify-step7-surfaces.ts

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = process.cwd();
const EXT = join(ROOT, 'packages', 'vscode-pathogen');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const WORK = join(ROOT, 'tmp', 'yaml', 'step7');
const SHOTS = join(here, 'step7');
const RESULTS = join(here, 'verify-step7-surfaces-results.json');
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

// ── The project ───────────────────────────────────────────────────────────────
const GEARS = `# The gear train: one entry for each gear. Shared sizes first.
defaults: &defaults
  radius: 28
  teeth: 8
  hub: 0.3
small: &small
  radius: 18
  teeth: 6

gears:
  - name: drive
    x: 60
    y: 70
    <<: *defaults
    radius: 44
    teeth: 14
  - name: idler
    x: 150
    y: 60
    <<: *defaults
  - name: pinion
    x: 205
    y: 100
    <<: [*small, *defaults]
`;
const PALETTE = `---
# Colours need quotes: a # after a space starts a comment.
colours: { drive: "#e4572e", idler: "#1f2a44", pinion: '#2a9d8f' }
stroke: !!float 2
title: Gear train #3
notes: |
  Drive turns clockwise.
  Idler carries it over.
caption: >
  Three gears,
  one shaft each.
`;
const TRACK = `# The track under the gears: points as [x, y].
points:
  - [10, 160]
  - [80.5, 150]
  - [160, 170]
  - [250, 145]
closed: false
spacing: 1e1
offsets: [0x0A, 0o12, -3, +4]
"1": the first key, a string
`;
const PAINT_MODULE = `module;
import palette from "../data/palette.yml";

export const colours = palette.colours;
export const strokeWidth = palette.stroke;
`;
/** 2.2 MB: past what one answer carries of a workspace's files, and past the page's 200 KB. */
const PARTS = Array.from(
  { length: 50_000 },
  (_, i) => `- name: part-${i}\n  x: ${i % 290}\n  y: ${(i * 7) % 190}\n  size: ${2 + (i % 5)}\n`,
).join('');
const MAIN = `import train from "./data/gears.yaml";
import track from "./data/track.yaml";
import palette from "./data/palette.yml";
import parts from "./data/parts.yaml";
import { colours, strokeWidth } from "./parts/paint.pathogen";

define ViewBox(0, 0, 300, 200);

for (gear in train.gears) {
  let wheel = PathLayer(gear.name);
  wheel << #{ stroke: \${colours[gear.name]}; stroke-width: \${strokeWidth}; fill: none; };
  wheel.apply {
    star(gear.x, gear.y, gear.radius, gear.radius - 6, gear.teeth);
    circle(gear.x, gear.y, gear.radius * gear.hub);
  }
}

let rail = PathLayer("track");
rail.apply {
  M track.points[0][0] track.points[0][1]
  for (point in track.points.slice(1)) {
    L point[0] point[1]
  }
}

// The large file: its last part, on the default layer.
let last = parts[parts.length - 1];
rect(last.x, last.y, last.size, last.size);

log(palette.title);
log(palette.notes);
log(palette.caption);
log(track.offsets);
log(track["1"]);
log(parts.length);
`;
const TEXTS: Record<string, string> = {
  'main.pathogen': MAIN,
  'parts/paint.pathogen': PAINT_MODULE,
  'data/gears.yaml': GEARS,
  'data/palette.yml': PALETTE,
  'data/track.yaml': TRACK,
  'data/parts.yaml': PARTS,
};
const YAML_FILES = ['data/gears.yaml', 'data/palette.yml', 'data/track.yaml', 'data/parts.yaml'];

// The five mistakes, each a project of its own. The first four stop the program; the fifth is a warning.
const LAUGHS = ['a: &a [x, x, x, x, x, x, x, x, x, x]']
  .concat(
    ['b', 'c', 'd', 'e', 'f'].map((k, i) => {
      const prev = 'abcde'[i];
      return `${k}: &${k} [${Array.from({ length: 10 }, () => `*${prev}`).join(', ')}]`;
    }),
  )
  .join('\n');
const MISTAKES: { name: string; texts: Record<string, string>; warning?: boolean }[] = [
  {
    name: 'a tab for indentation',
    texts: {
      'main.pathogen': 'import train from "./data/gears.yaml";\n\nM 0 0\n',
      'data/gears.yaml': 'gears:\n  - name: drive\n\tradius: 44\n',
    },
  },
  {
    name: 'a key written twice',
    texts: {
      'main.pathogen': 'import train from "./data/gears.yaml";\n\nM 0 0\n',
      'data/gears.yaml': 'defaults:\n  radius: 28\n  teeth: 8\n  radius: 30\n',
    },
  },
  {
    name: 'aliases that add too much (a message about the whole file)',
    texts: {
      'main.pathogen': 'import laughs from "./data/laughs.yml";\n\nM 0 0\n',
      'data/laughs.yml': `${LAUGHS}\n`,
    },
  },
  {
    name: 'a second document',
    texts: {
      'main.pathogen': 'import train from "./data/gears.yaml";\n\nM 0 0\n',
      'data/gears.yaml': 'radius: 28\n---\nradius: 30\n',
    },
  },
  {
    name: 'a key no item has (a warning in the editors)',
    warning: true,
    texts: {
      'main.pathogen': 'import train from "./data/gears.yaml";\n\nlet size = train.gears[0].radus;\nM 0 0\n',
      'data/gears.yaml': 'gears:\n  - name: drive\n    radius: 44\n',
    },
  },
];
const WARNING_WORDS = 'data/gears.yaml has no key radus. Did you mean radius?';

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
let largestGap = 0;
function sameGeometry(a: string, b: string): boolean {
  if (a.replace(NUM, '#').replace(/\s+/g, ' ').trim() !== b.replace(NUM, '#').replace(/\s+/g, ' ').trim()) return false;
  const na = a.match(NUM) ?? [];
  const nb = b.match(NUM) ?? [];
  if (na.length !== nb.length) return false;
  return na.every((v, i) => {
    const gap = Math.abs(Number(v) - Number(nb[i]));
    largestGap = Math.max(largestGap, gap);
    return gap <= 1e-9 * Math.max(1, Math.abs(Number(v)));
  });
}
/** A drawn path: its data, its layer's name, and its paint. */
interface Drawn {
  d: string;
  layer: string | null;
  paint: Record<string, string>;
}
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
    // The default layer's paint is each surface's own setting (the CLI's --stroke, the
    // playground's canvas): compared apart (sameDefaultPaint). A layer the program didn't
    // style (the track) takes that setting too, so colours are compared as colours: #000 is #000000.
    if (
      paint &&
      a[i].layer !== 'default' &&
      JSON.stringify(asColours(a[i].paint)) !== JSON.stringify(asColours(b[i].paint))
    ) {
      return { path: i, layer: a[i].layer, paint: [a[i].paint, b[i].paint] };
    }
  }
  return null;
}
const longHex = (value: string): string =>
  /^#[0-9a-f]{3}$/i.test(value)
    ? `#${[...value.slice(1)].map((c) => c + c).join('')}`.toLowerCase()
    : value.toLowerCase();
const asColours = (paint: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(paint).map(([k, v]) => [k, k === 'fill' || k === 'stroke' ? longHex(v) : v]));
function sameDefaultPaint(a: Drawn[], b: Drawn[]): { same: boolean; paint: unknown } {
  const of = (drawn: Drawn[]): Record<string, string>[] =>
    drawn
      .filter((p) => p.layer === 'default')
      .map((p) => Object.fromEntries(Object.entries(p.paint).map(([k, v]) => [k, longHex(v)])));
  return { same: JSON.stringify(of(a)) === JSON.stringify(of(b)) && of(a).length > 0, paint: [of(a), of(b)] };
}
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
const cliJson = JSON.parse(cliRun(PROJECT, '--json').stdout || '{}') as { warnings?: unknown[] };
check(
  'CLI: compiles the program with its four YAML files and the module, no warnings',
  cli.status === 0 && cli.drawn.length > 0 && (cliJson.warnings ?? []).length === 0,
  { status: cli.status, stderr: cli.stderr.slice(0, 900), warnings: cliJson.warnings },
);
const byLayer = (name: string): Drawn | undefined => cli.drawn.find((p) => p.layer === name);
check(
  'CLI: a layer for each gear in its palette colour and stroke (through the module), the track, and the default layer',
  JSON.stringify(cli.drawn.map((p) => p.layer)) === JSON.stringify(['default', 'drive', 'idler', 'pinion', 'track']) &&
    byLayer('drive')?.paint.stroke === '#e4572e' &&
    byLayer('idler')?.paint.stroke === '#1f2a44' &&
    byLayer('pinion')?.paint.stroke === '#2a9d8f' &&
    byLayer('pinion')?.paint['stroke-width'] === '2',
  cli.drawn.map((p) => [p.layer, p.paint, p.d.slice(0, 40)]),
);
check(
  'CLI: the gears read as the file says: the drive radius 44, the idler 28 (from defaults), the pinion 18 (the first of two merges)',
  /^M 60 26 /.test(byLayer('drive')?.d ?? '') &&
    /^M 150 32 /.test(byLayer('idler')?.d ?? '') &&
    /^M 205 82 /.test(byLayer('pinion')?.d ?? '') &&
    byLayer('track')?.d === 'M 10 160 L 80.5 150 L 160 170 L 250 145',
  cli.drawn.map((p) => [p.layer, p.d.slice(0, 40)]),
);
const cliLogs = cliRun(PROJECT, '--print-logs');
// Each log entry whole: a | block's value runs on over the lines below its first.
const LOG_LINES: { file: string | null; line: number; text: string }[] = [];
for (const raw of cliLogs.stderr.split('\n')) {
  const head = /^\[(?:(.+) )?line (\d+)\] (.*)$/.exec(raw.trim());
  if (head) LOG_LINES.push({ file: head[1] ?? null, line: Number(head[2]), text: head[3] });
  else if (raw.trim() !== '' && LOG_LINES.length > 0) LOG_LINES[LOG_LINES.length - 1].text += ` ${raw.trim()}`;
}
check(
  'CLI: --print-logs prints the six values: the title cut at its comment, the | block, the > block, the numbers, the quoted key, the large file’s length',
  JSON.stringify(LOG_LINES.map((l) => l.text)) ===
    JSON.stringify([
      'palette.title = Gear train',
      'palette.notes = Drive turns clockwise. Idler carries it over.',
      'palette.caption = Three gears, one shaft each.',
      'track.offsets = [10, 10, -3, 4]',
      'track["1"] = the first key, a string',
      'parts.length = 50000',
    ]),
  LOG_LINES,
);
const cliPng = cliRun(PROJECT, `--output-svg-file=${join(SHOTS, 'cli.svg')}`, `--png=${join(SHOTS, 'cli.png')}`);
check('CLI: writes the SVG and its PNG', cliPng.status === 0, cliPng.stderr.slice(0, 600));

interface Said {
  sentence: string;
  importedFrom: string;
}
const ERRORS = MISTAKES.map((m, i) => ({ m, i })).filter(({ m }) => !m.warning);
const cliSaid: Said[] = ERRORS.map(({ m, i }) => {
  const run = cliRun(mistakeDir(i));
  const lines = run.stderr
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const said: Said = {
    sentence: (lines[0] ?? '').replace(/^Error: /, ''),
    importedFrom: lines.find((l) => l.startsWith('imported from')) ?? '',
  };
  check(
    `CLI: ${m.name}: stops, and says where`,
    run.status !== 0 && said.sentence.length > 20,
    run.stderr.slice(0, 600),
  );
  console.log(`      the CLI's words: ${said.sentence} / ${said.importedFrom}`);
  return said;
});
check(
  'CLI: the four mistakes read as the docs have them, each then its import',
  JSON.stringify(cliSaid.map((s) => s.sentence)) ===
    JSON.stringify([
      'data/gears.yaml line 3, col 1: a tab indents this line. YAML indents with spaces.',
      'data/gears.yaml line 4, col 3: radius is written twice in this mapping; the first is on line 2. Remove one of them.',
      'data/laughs.yml: its aliases add more than 1,000,000 values. Write the repeated values out, or split the file.',
      'data/gears.yaml line 2, col 1: a second document starts here. An import reads one: split the file in two.',
    ]) && cliSaid.every((s) => s.importedFrom === 'imported from main.pathogen line 1'),
  cliSaid,
);
const warningRun = cliRun(mistakeDir(4), '--json');
check(
  'CLI: a key no item has is no warning there (the editors check it, docs "In the editor")',
  warningRun.status === 0 &&
    ((JSON.parse(warningRun.stdout || '{}') as { warnings?: unknown[] }).warnings ?? []).length === 0,
  warningRun.stdout.slice(0, 400),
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
  files?: [string, unknown][];
} | null;
const sentPaths = (modules?.data ?? []).map(([, f]) => f.path.replace(/^\//, '')).sort();
check(
  'VS Code host: each YAML file goes to the page as text, as read from disk; the module beside them',
  hostSide.errors.length === 0 &&
    JSON.stringify(sentPaths) === JSON.stringify([...YAML_FILES].sort()) &&
    (modules?.data ?? []).every(([, f]) => f.format === 'yaml' && f.text === TEXTS[f.path.replace(/^\//, '')]) &&
    (modules?.files ?? []).length === 1,
  { errors: hostSide.errors, sent: (modules?.data ?? []).map(([key, f]) => [key, f.format]) },
);
for (const [n, { m, i }] of ERRORS.entries()) {
  const host = await previewModules(libs, join(mistakeDir(i), 'main.pathogen'), m.texts['main.pathogen'], noUnsaved);
  check(
    `VS Code host: ${m.name}: the CLI's words`,
    JSON.stringify(host.errors) === JSON.stringify([`Error: ${cliSaid[n].sentence}\n  ${cliSaid[n].importedFrom}`]),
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
  let lastAt = Date.now();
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
      else if (msg.method === 'textDocument/publishDiagnostics' && msg.params?.uri === uri) {
        published = msg.params.diagnostics;
        lastAt = Date.now();
      }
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
    // The first publish can come before the imports are read (a 2.2 MB YAML file takes a second):
    // wait until nothing new has come for 2 s, at most 30 s.
    const started = Date.now();
    while (Date.now() - lastAt < 2000 && Date.now() - started < 30_000) await pause(100);
    return published;
  } finally {
    proc.kill();
  }
}
const mainProblems = await problemsOf(PROJECT, MAIN);
check('VS Code problems: the program has none', Array.isArray(mainProblems) && mainProblems.length === 0, mainProblems);
for (const [n, { m, i }] of ERRORS.entries()) {
  const problems = (await problemsOf(mistakeDir(i), m.texts['main.pathogen'])) ?? [];
  const errors = problems.filter((p) => p.severity === 1);
  check(
    `VS Code problems: ${m.name}: one error at the import, in the CLI's words`,
    errors.length === 1 &&
      errors[0].range.start.line === 0 &&
      errors[0].message === `${cliSaid[n].sentence}\n  ${cliSaid[n].importedFrom}`,
    problems.map((p) => [p.severity, p.range.start.line, p.message]),
  );
}
const warned = (await problemsOf(mistakeDir(4), MISTAKES[4].texts['main.pathogen'])) ?? [];
check(
  'VS Code problems: a key no item has: a warning on its line, naming the nearest key',
  JSON.stringify(warned.map((p) => [p.severity, p.range.start.line, p.message])) ===
    JSON.stringify([[2, 2, WARNING_WORDS]]),
  warned.map((p) => [p.severity, p.range.start.line, p.message]),
);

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
    uri: pathToFileURL(join(PROJECT, 'main.pathogen')).href,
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
    'VS Code page: each layer’s paint is what the CLI writes, attribute by attribute',
    firstDifference(vscode, cli.drawn, true) === null,
    firstDifference(vscode, cli.drawn, true),
  );
  check(
    'VS Code page: the default layer (the large file’s part) is in the same paint as the CLI’s',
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
  const NAME = `YAML three surfaces ${ownerId.slice(0, 6)}`;
  const id = await createFrom(NAME, TEXTS);
  const loaded = (await api('GET', `/workspace/${id}`)) as {
    files?: Record<string, { deferred?: boolean; text?: string }>;
  };
  check(
    'playground: the load leaves data/parts.yaml deferred (past the 2 MB an answer carries), and carries the rest as text',
    loaded.files?.['data/parts.yaml']?.deferred === true &&
      Object.entries(TEXTS)
        .filter(([p]) => p !== 'data/parts.yaml')
        .every(([p, t]) => loaded.files?.[p]?.text === t),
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
    'playground: each layer’s paint is what the CLI writes, attribute by attribute',
    firstDifference(playground, cli.drawn, true) === null,
    firstDifference(playground, cli.drawn, true),
  );
  check(
    'playground: the default layer is in the same paint as the CLI’s, its colour written #000000 for #000',
    sameDefaultPaint(playground, cli.drawn).same,
    sameDefaultPaint(playground, cli.drawn).paint,
  );
  check('playground: no error panel', (await ev<string>(page, PANEL_TEXT)) === '', await ev<string>(page, PANEL_TEXT));
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('#console-toggle').click(); return 1;`);
  // The console shows a list as a tree, `▶ Array(4) 0: 10 1: 10 …`, where the CLI prints [10, 10, …].
  const asConsole = (text: string): string => {
    const list = /^(.* = )\[(.*)\]$/.exec(text);
    if (!list) return text;
    const items = list[2].split(', ');
    return `${list[1]}▶ Array(${items.length}) ${items.map((v, k) => `${k}: ${v}`).join(' ')}`;
  };
  const wanted = LOG_LINES.map((l) => `${l.file ? `${l.file} line` : 'Line'} ${l.line}: ${asConsole(l.text)}`);
  const consoleText =
    (await until<string>(
      page,
      `const t = (() => { ${CONSOLE_TEXT} })(); return ${JSON.stringify(wanted)}.every((w) => t.includes(w)) ? t : null;`,
      20_000,
    )) ?? (await ev<string>(page, CONSOLE_TEXT));
  check(
    "playground: the console shows each of the CLI's log lines, at its line, in the same words",
    // Each row whole: what follows it is the next row's `Line N:`, or the end.
    wanted.length === 6 &&
      wanted.every((w) => new RegExp(`${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: Line \\d+:|$)`).test(consoleText)),
    { wanted, console: consoleText.slice(0, 800) },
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
    'Download workspace: the .zip holds every file byte for byte, the large YAML file too, and pathogen.json names the main',
    zipPath !== '' && differing.length === 0 && JSON.stringify(entryPoints) === JSON.stringify(['main.pathogen']),
    { zip: zipPath, differing, entryPoints },
  );
  const fromZip = existsSync(join(folder, 'main.pathogen')) ? cliDrawing(folder, join(WORK, 'from-zip.svg')) : null;
  check(
    'Download workspace, then the CLI: the same drawing as the CLI on the project, paint and all',
    !!fromZip &&
      fromZip.status === 0 &&
      firstDifference(fromZip.drawn, cli.drawn, true) === null &&
      sameDefaultPaint(fromZip.drawn, cli.drawn).same,
    fromZip
      ? {
          status: fromZip.status,
          stderr: fromZip.stderr.slice(0, 400),
          difference: firstDifference(fromZip.drawn, cli.drawn, true),
        }
      : 'no folder',
  );

  // 4d. The four mistakes, each in a workspace: the error panel's words.
  for (const [n, { m, i }] of ERRORS.entries()) {
    const mistakeId = await createFrom(`YAML mistake ${i + 1} ${ownerId.slice(0, 6)}`, m.texts);
    await page.goto(`${PAGES_URL}/workspace/${mistakeId}`, { waitUntil: 'domcontentloaded' });
    // The panel's own layout: the file's name as a heading, then its place, and the words.
    const words = cliSaid[n].sentence.replace(/^data\/\S+\.ya?ml(?: line \d+, col \d+)?: /, '');
    const fileNamed = /^(data\/\S+\.ya?ml)/.exec(cliSaid[n].sentence)?.[1] ?? '';
    const panel =
      (await until<string>(
        page,
        `const t = (() => { ${PANEL_TEXT} })(); return t.replace(/\\s+/g, ' ').includes(${JSON.stringify(words.slice(0, 40))}) ? t : null;`,
        60_000,
      )) ?? (await ev<string>(page, PANEL_TEXT));
    const flat = panel.replace(/\s+/g, ' ');
    check(
      `playground: ${m.name}: the error panel has the CLI's words, under the file's name`,
      flat.includes(words) && flat.includes(fileNamed),
      { panel, expected: cliSaid[n] },
    );
    await page.screenshot({ path: join(SHOTS, `playground-mistake-${i + 1}.png`) });
  }

  // 4e. The warning: the console's warn row, in VS Code's words.
  const warnId = await createFrom(`YAML warning ${ownerId.slice(0, 6)}`, MISTAKES[4].texts);
  await page.goto(`${PAGES_URL}/workspace/${warnId}`, { waitUntil: 'domcontentloaded' });
  await until<boolean>(
    page,
    `return !!__deep('app-breadcrumb')?.shadowRoot?.querySelector('#console-toggle');`,
    30_000,
  );
  await ev(page, `__deep('app-breadcrumb').shadowRoot.querySelector('#console-toggle').click(); return 1;`);
  const warnConsole =
    (await until<string>(
      page,
      `const t = (() => { ${CONSOLE_TEXT} })(); return t.includes(${JSON.stringify(WARNING_WORDS)}) ? t : null;`,
      30_000,
    )) ?? (await ev<string>(page, CONSOLE_TEXT));
  check(
    'playground: a key no item has: a warn row in the console, at line 3, in VS Code’s words',
    warnConsole.includes(WARNING_WORDS) && /Line 3\b/.test(warnConsole),
    warnConsole.slice(0, 600),
  );
  await page.screenshot({ path: join(SHOTS, 'playground-warning.png') });
  check('playground: no page errors', pageErrors.length === 0, pageErrors);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
  server.close();
}

console.log(`largest gap between two surfaces' numbers: ${largestGap}`);
writeFileSync(
  RESULTS,
  `${JSON.stringify({ when: new Date().toISOString(), paths: cli.drawn.length, largestGap, results }, null, 2)}\n`,
);
console.log(`\n${results.length - failures}/${results.length} passed`);
process.exit(failures === 0 ? 0 : 1);
