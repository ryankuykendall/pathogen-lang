// YAML import, design round (note 132): what js-yaml does with the cases a
// YAML import has to decide, and what it weighs. js-yaml 4.3.2 is in the
// project only as a dependency of ESLint's; nothing ships it. Read-only:
// prints a table (kept in design-round-probe-results.md).
//
//   npx tsx project-docs/modules/verify/yaml-import/probe-js-yaml.ts
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';
import yaml from 'js-yaml';

const show = (value: unknown): string =>
  JSON.stringify(value, (_k, v) => {
    if (typeof v === 'number' && !Number.isFinite(v)) return `<${String(v)}>`;
    if (typeof v === 'bigint') return `<bigint ${v}>`;
    if (v instanceof Date) return `<Date ${v.toISOString()}>`;
    if (v instanceof Uint8Array) return `<bytes ${v.length}>`;
    return v;
  });

export const CASES: [string, string][] = [
  ['yes / no / on / off', 'a: yes\nb: no\nc: on\nd: off\ne: NO\nf: True\ng: TRUE\n'],
  ['a key named on', 'on: push\n'],
  ['octal and hex', 'a: 0755\nb: 010\nc: 0o17\nd: 0x1F\n'],
  ['sexagesimal', 'a: 1:30\nb: 190:20:30\n'],
  ['dates', 'a: 2001-12-14\nb: 2001-12-14T21:59:43Z\n'],
  ['version-like numbers', 'a: 1.10\nb: 3.10\nc: 1.2.3\n'],
  ['inf and nan', 'a: .inf\nb: -.inf\nc: .nan\n'],
  ['null forms', 'a: ~\nb: null\nc:\nd: Null\n'],
  ['a colour without quotes', 'stroke: #1f2a44\nfill: "#e4572e"\n'],
  ['duplicate keys', 'a: 1\na: 2\n'],
  ['anchor and alias', 'base: &b { r: 4, teeth: 8 }\ngear: *b\n'],
  ['merge key', 'base: &b { r: 4, teeth: 8 }\ngear:\n  <<: *b\n  teeth: 12\n'],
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
];

for (const [name, text] of CASES) {
  try {
    const value = yaml.load(text);
    console.log(`${name}: ${show(value)}`);
  } catch (e) {
    const err = e as { name?: string; reason?: string; mark?: { line: number; column: number }; message: string };
    const at = err.mark ? ` @ line ${err.mark.line + 1}, col ${err.mark.column + 1}` : '';
    console.log(`${name}: ERROR ${err.name ?? ''}: ${err.reason ?? err.message.split('\n')[0]}${at}`);
  }
}

// The core schema (YAML 1.2's), for the cases where the default differs.
console.log('\n-- with CORE_SCHEMA');
for (const [name, text] of CASES.filter(([n]) => /dates|merge|binary|set|sexagesimal|octal/.test(n))) {
  try {
    console.log(`${name}: ${show(yaml.load(text, { schema: yaml.CORE_SCHEMA }))}`);
  } catch (e) {
    console.log(`${name}: ERROR ${(e as Error).message.split('\n')[0]}`);
  }
}

// Aliases that multiply: how big does the value get, and how long does it take?
const laughs = ['a: &a ["x","x","x","x","x","x","x","x","x","x"]'];
for (let i = 0; i < 7; i++) {
  const prev = String.fromCharCode(97 + i);
  const next = String.fromCharCode(98 + i);
  laughs.push(`${next}: &${next} [${Array.from({ length: 10 }, () => `*${prev}`).join(',')}]`);
}
const started = performance.now();
const bomb = yaml.load(laughs.join('\n')) as Record<string, unknown>;
const count = (v: unknown): number => (Array.isArray(v) ? v.reduce((n: number, x) => n + count(x), 0) : 1);
console.log(
  `\naliases that multiply (${laughs.join('\n').length} bytes): read in ${(performance.now() - started).toFixed(1)} ms; leaves if walked: ${count(bomb.h)}; shared objects: ${(bomb.h as unknown[])[0] === (bomb.h as unknown[])[1]}`,
);

// Speed on a file of the size a workspace holds.
const rows: string[] = [];
for (let i = 0; i < 60_000; i++) {
  rows.push(`- name: gear ${i}\n  x: ${i % 500}\n  y: ${i / 500}\n  radius: ${1 + (i % 7)}\n  note: a note about this gear`);
}
const big = `${rows.join('\n')}\n`;
const t = performance.now();
const read = yaml.load(big) as unknown[];
console.log(`\na ${(big.length / 1e6).toFixed(1)} MB file of ${read.length} items: ${(performance.now() - t).toFixed(0)} ms`);

// What it weighs in a bundle.
const out = await build({
  stdin: { contents: "export { load, CORE_SCHEMA, YAMLException } from 'js-yaml';", resolveDir: process.cwd() },
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
  platform: 'browser',
  logLevel: 'silent',
});
const bytes = out.outputFiles[0].contents;
console.log(
  `\njs-yaml, load only, bundled and minified: ${(bytes.length / 1024).toFixed(1)} KB, ${(gzipSync(bytes).length / 1024).toFixed(1)} KB gzipped`,
);
