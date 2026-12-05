// YAML import, the reader's measurement (note 133): the `yaml` library 2.9.1
// beside js-yaml 4.3.2, on the counts note 132 named: what each reads, how it
// reports a mistake, its limits, its speed, and what it weighs in a bundle.
// `yaml` is set up as an import would use it: YAML 1.2, merge keys on, keys
// as text, unique keys, one document. Read-only: prints, and writes
// evaluate-readers-results.json beside this file.
//
//   npx tsx project-docs/modules/verify/yaml-import/evaluate-readers.ts
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';
import jsyaml from 'js-yaml';
import { LineCounter, parse, parseAllDocuments, parseDocument } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));

const show = (value: unknown): string =>
  JSON.stringify(value, (_k, v) => {
    if (typeof v === 'number' && !Number.isFinite(v)) return `<${String(v)}>`;
    if (typeof v === 'bigint') return `<bigint ${v}>`;
    if (v instanceof Date) return `<Date ${v.toISOString()}>`;
    if (v instanceof Uint8Array) return `<bytes ${v.length}>`;
    if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [`${typeof k}:${String(k)}`, x]));
    return v;
  }) ?? 'undefined';

const CASES: [string, string][] = [
  ['yes / no / on / off', 'a: yes\nb: no\nc: on\nd: off\ne: NO\nf: True\ng: TRUE\n'],
  ['a key named on', 'on: push\n'],
  ['octal and hex', 'a: 0755\nb: 010\nc: 0o17\nd: 0x1F\n'],
  ['sexagesimal', 'a: 1:30\nb: 190:20:30\n'],
  ['dates', 'a: 2001-12-14\nb: 2001-12-14T21:59:43Z\n'],
  ['version-like numbers', 'a: 1.10\nb: 3.10\nc: 1.2.3\n'],
  ['inf and nan', 'a: .inf\nb: -.inf\nc: .nan\n'],
  ['null forms', 'a: ~\nb: null\nc:\nd: Null\n'],
  ['a colour without quotes', 'stroke: #1f2a44\nfill: "#e4572e"\n'],
  ['duplicate keys', 'a: 1\nb: 2\na: 3\n'],
  ['anchor and alias', 'base: &b { r: 4, teeth: 8 }\ngear: *b\n'],
  ['merge key', 'base: &b { r: 4, teeth: 8 }\ngear:\n  <<: *b\n  teeth: 12\n'],
  ['merge of a list of aliases', 'a: &a { r: 4 }\nb: &b { teeth: 8 }\ngear:\n  <<: [*a, *b]\n'],
  ['several documents', 'a: 1\n---\nb: 2\n'],
  ['a leading document mark', '---\na: 1\n'],
  ['tag: !!str', 'a: !!str 12\n'],
  ['tag: !!binary', 'a: !!binary aGVsbG8=\n'],
  ['tag: !!set', 'a: !!set { x, y }\n'],
  ['tag: custom', 'a: !Ref thing\n'],
  ['numeric, boolean and null keys', '1: one\ntrue: yes-key\nnull: null-key\n1.5: float-key\n'],
  ['a complex key', '? [1, 2]\n: pair\n'],
  ['a key named __proto__', '__proto__: { polluted: true }\nb: 1\n'],
  ['a big integer', 'a: 9007199254740993\nb: 123456789012345678901234567890\n'],
  ['a tab for indentation', 'a:\n\tb: 1\n'],
  ['bad indentation', 'a:\n  b: 1\n c: 2\n'],
  ['an unclosed quote', 'a: "abc\nb: 2\n'],
  ['an unclosed flow list', 'a: [1, 2\nb: 2\n'],
  ['an unknown alias', 'a: *nope\n'],
  ['a block scalar', 'text: |\n  line one\n  line two\n'],
  ['a top-level scalar', '42\n'],
  ['an empty file', ''],
  ['only comments', '# nothing here\n'],
  ['a colon in plain text', 'title: Gears: a study\n'],
  ['a value that starts with a quote', 'title: "Gears" and more\n'],
];

/** The options an import would read a YAML file with. */
const AS_AN_IMPORT = { version: '1.2', merge: true, stringKeys: true, uniqueKeys: true, prettyErrors: false } as const;

interface Reading {
  ok: boolean;
  said: string;
}

/** `yaml`, as an import would use it: one document, every error with its code and its place. */
function readWithYaml(text: string, maxAliasCount = 100): Reading {
  const lineCounter = new LineCounter();
  const docs = parseAllDocuments(text, { ...AS_AN_IMPORT, lineCounter });
  // An empty stream comes back as an EmptyStream, an array with no documents.
  const list = [...docs];
  const said: string[] = [];
  for (const doc of list) {
    for (const e of [...doc.errors, ...doc.warnings]) {
      const at = lineCounter.linePos(e.pos[0]);
      const end = lineCounter.linePos(e.pos[1]);
      const kind = e.name === 'YAMLWarning' ? 'WARNING' : 'ERROR';
      said.push(`${kind} ${e.code} @ ${at.line}:${at.col}–${end.line}:${end.col}: ${e.message.split('\n')[0]}`);
    }
  }
  if (said.length > 0) return { ok: false, said: said.join(' | ') };
  if (list.length === 0) return { ok: true, said: '(no document)' };
  if (list.length > 1) {
    const second = lineCounter.linePos(list[1].range[0]);
    return { ok: false, said: `${list.length} documents; the second starts at ${second.line}:${second.col}` };
  }
  try {
    return { ok: true, said: show(list[0].toJS({ mapAsMap: true, maxAliasCount })) };
  } catch (e) {
    return { ok: false, said: `ERROR at toJS: ${(e as Error).name}: ${(e as Error).message.split('\n')[0]}` };
  }
}

function readWithJsYaml(text: string): Reading {
  try {
    return { ok: true, said: show(jsyaml.load(text)) };
  } catch (e) {
    const err = e as { reason?: string; mark?: { line: number; column: number }; message: string };
    const at = err.mark ? ` @ ${err.mark.line + 1}:${err.mark.column + 1}` : '';
    return { ok: false, said: `ERROR${at}: ${err.reason ?? err.message.split('\n')[0]}` };
  }
}

const results: Record<string, unknown> = { node: process.version, yaml: '2.9.1', jsYaml: '4.3.2' };

console.log('== 1. What each reads, and how it reports a mistake ==\n');
const cases: Record<string, { yaml: string; jsYaml: string }> = {};
for (const [name, text] of CASES) {
  const a = readWithYaml(text);
  const b = readWithJsYaml(text);
  cases[name] = { yaml: a.said, jsYaml: b.said };
  console.log(`${name}\n    yaml:    ${a.said}\n    js-yaml: ${b.said}`);
}
results.cases = cases;

console.log('\n== 2. Limits ==\n');
// Aliases that multiply: ten of the one before, eight times over.
const laughs = ['a: &a ["x","x","x","x","x","x","x","x","x","x"]'];
for (let i = 0; i < 7; i++) {
  const prev = String.fromCharCode(97 + i);
  const next = String.fromCharCode(98 + i);
  laughs.push(`${next}: &${next} [${Array.from({ length: 10 }, () => `*${prev}`).join(',')}]`);
}
const bomb = laughs.join('\n');
const limits: Record<string, string> = {};
for (const max of [100, 1000, -1]) {
  const t = performance.now();
  const reading = readWithYaml(bomb, max);
  const said = reading.ok ? `read (${reading.said.length} characters when written out)` : reading.said;
  limits[`aliases that multiply, maxAliasCount ${max}`] = `${said} in ${(performance.now() - t).toFixed(1)} ms`;
}
// An honest file with many aliases: 500 gears that each merge one base.
const honest = `base: &base { r: 4, teeth: 8 }\ngears:\n${Array.from({ length: 500 }, (_, i) => `  - { <<: *base, x: ${i} }`).join('\n')}\n`;
for (const max of [100, 1000]) {
  const reading = readWithYaml(honest, max);
  limits[`500 merges of one anchor, maxAliasCount ${max}`] = reading.ok ? 'read' : reading.said;
}
// Nesting: does a deep file overflow the stack, or come back as a mistake?
const deep = (n: number): string => `${'['.repeat(n)}${']'.repeat(n)}\n`;
const deepBlock = (n: number): string => Array.from({ length: n }, (_, i) => `${' '.repeat(i)}a:`).join('\n');
for (const [name, text] of [
  ['1,000 nested flow lists', deep(1000)],
  ['10,000 nested flow lists', deep(10_000)],
  ['100,000 nested flow lists', deep(100_000)],
  ['2,000 nested block mappings', deepBlock(2000)],
] as const) {
  for (const [reader, read] of [
    ['yaml', (t: string) => readWithYaml(t)],
    ['js-yaml', (t: string) => readWithJsYaml(t)],
  ] as const) {
    const t = performance.now();
    let said: string;
    try {
      const reading = read(text);
      said = reading.ok ? 'read' : reading.said.slice(0, 110);
    } catch (e) {
      said = `THROWN ${(e as Error).name}: ${(e as Error).message.slice(0, 60)}`;
    }
    limits[`${name}, ${reader}`] = `${said} in ${(performance.now() - t).toFixed(0)} ms`;
  }
}
for (const [name, said] of Object.entries(limits)) console.log(`${name}: ${said}`);
results.limits = limits;

console.log('\n== 3. Speed ==\n');
const rows: string[] = [];
for (let i = 0; i < 60_000; i++) {
  rows.push(`- name: gear ${i}\n  x: ${i % 500}\n  y: ${i / 500}\n  radius: ${1 + (i % 7)}\n  note: a note about this gear`);
}
const big = `${rows.join('\n')}\n`;
const small = `${rows.slice(0, 200).join('\n')}\n`;

/** A Pathogen value from what toJS gives with mapAsMap: objects as Maps in file order, as the JSON reader builds them. */
function toDataValue(value: unknown): unknown {
  if (value instanceof Map) {
    const properties = new Map<string, unknown>();
    for (const [key, item] of value) properties.set(String(key), toDataValue(item));
    return { type: 'ObjectValue', properties };
  }
  if (Array.isArray(value)) return { type: 'ArrayValue', elements: value.map(toDataValue) };
  if (typeof value === 'boolean') return { type: 'BooleanValue', value: value ? 1 : 0 };
  return value;
}

const median = (times: number[]): number => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)];
const timed = (run: () => void, runs = 5): number => {
  run();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    run();
    times.push(performance.now() - t);
  }
  return Math.round(median(times) * 10) / 10;
};
const speed: Record<string, number> = {};
for (const [label, text] of [
  [`${(big.length / 1e6).toFixed(1)} MB, 60,000 items`, big],
  [`${(small.length / 1e3).toFixed(0)} KB, 200 items`, small],
] as const) {
  speed[`${label}: yaml, parse()`] = timed(() => void parse(text, AS_AN_IMPORT));
  speed[`${label}: yaml, as an import would (document, line counter, Maps, Pathogen values)`] = timed(() => {
    const lineCounter = new LineCounter();
    const doc = parseDocument(text, { ...AS_AN_IMPORT, lineCounter });
    toDataValue(doc.toJS({ mapAsMap: true, maxAliasCount: 1000 }));
  });
  speed[`${label}: js-yaml, load()`] = timed(() => void jsyaml.load(text));
  speed[`${label}: js-yaml, load() then Pathogen values`] = timed(() => {
    const walk = (v: unknown): unknown =>
      Array.isArray(v)
        ? { type: 'ArrayValue', elements: v.map(walk) }
        : v && typeof v === 'object'
          ? { type: 'ObjectValue', properties: new Map(Object.entries(v).map(([k, x]) => [k, walk(x)])) }
          : v;
    walk(jsyaml.load(text));
  });
}
for (const [name, ms] of Object.entries(speed)) console.log(`${name}: ${ms} ms`);
results.speedMs = speed;

console.log('\n== 4. In a bundle ==\n');
async function weigh(contents: string): Promise<{ kb: number; gzipKb: number }> {
  const out = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    platform: 'browser',
    logLevel: 'silent',
  });
  const bytes = out.outputFiles[0].contents;
  return { kb: Math.round(bytes.length / 102.4) / 10, gzipKb: Math.round(gzipSync(bytes).length / 102.4) / 10 };
}
const sizes = {
  'yaml: parseAllDocuments + LineCounter (what an import uses)': await weigh(
    "export { parseAllDocuments, LineCounter } from 'yaml';",
  ),
  'yaml: the whole library': await weigh("export * from 'yaml';"),
  'js-yaml: load': await weigh("export { load } from 'js-yaml';"),
};
for (const [name, size] of Object.entries(sizes)) console.log(`${name}: ${size.kb} KB, ${size.gzipKb} KB gzipped`);
results.sizes = sizes;

writeFileSync(join(here, 'evaluate-readers-results.json'), `${JSON.stringify({ ran: new Date().toISOString(), ...results }, null, 2)}\n`);
