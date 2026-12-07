// YAML import, step 1's gate (note 135): hostile files. None may hang the
// reader or throw anything but a message (a result with `ok: false`); the
// heap each one takes is recorded (measure-memory.ts judges what a value keeps). Plus randomly damaged copies of
// the YAML test suite's valid files, each of which must read or give a
// message, never throw.
//
//   git clone --depth 1 --branch data https://github.com/yaml/yaml-test-suite tmp/yaml-test-suite
//   node --expose-gc --import tsx project-docs/modules/verify/yaml-import/gate-hostile.ts
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readJson } from '../../../../src/data/json-reader';
import { readYaml } from '../../../../src/data/yaml-reader';

const here = dirname(fileURLToPath(import.meta.url));
const gc = (globalThis as { gc?: () => void }).gc;

const laughs = (levels: number): string => {
  const lines = ['a: &a ["x","x","x","x","x","x","x","x","x","x"]'];
  for (let i = 0; i < levels; i++) {
    const prev = String.fromCharCode(97 + i);
    const next = String.fromCharCode(98 + i);
    lines.push(`${next}: &${next} [${Array.from({ length: 10 }, () => `*${prev}`).join(',')}]`);
  }
  return `${lines.join('\n')}\n`;
};
const MB5 = 5 * 1024 * 1024;

const HOSTILE: [string, () => string, number][] = [
  // name, the file, the longest it may take (ms)
  ['aliases that multiply, 8 levels of ten (314 bytes, 123 million values)', () => laughs(7), 1000],
  ['aliases that multiply, 24 levels of ten', () => laughs(23), 1000],
  ['an alias inside its own value', () => 'a: &a [1, *a]\n', 1000],
  ['a merge of itself', () => 'a: &a\n  <<: *a\n  b: 1\n', 1000],
  ['nesting 100,000 deep (flow)', () => `${'['.repeat(100_000)}${']'.repeat(100_000)}\n`, 5000],
  [
    'nesting 3,000 deep (block mappings)',
    () => `${Array.from({ length: 3000 }, (_, i) => `${' '.repeat(i)}a:`).join('\n')} 1\n`,
    5000,
  ],
  ['a 5 MB line of text', () => `a: ${'x'.repeat(MB5)}\n`, 5000],
  ['a 5 MB quoted string', () => `a: "${'x'.repeat(MB5)}"\n`, 5000],
  [
    'a 5 MB file of short lines (one list)',
    () => Array.from({ length: Math.floor(MB5 / 12) }, (_, i) => `- item${i}`).join('\n'),
    10000,
  ],
  ['one mapping of 200,000 keys', () => Array.from({ length: 200_000 }, (_, i) => `key${i}: ${i}`).join('\n'), 10000],
  [
    '20,000 merges of one anchor',
    () =>
      `base: &base { r: 4, teeth: 8 }\ngears:\n${Array.from({ length: 20_000 }, (_, i) => `  - { <<: *base, x: ${i} }`).join('\n')}\n`,
    10000,
  ],
  [
    '100,000 anchors and aliases',
    () => Array.from({ length: 100_000 }, (_, i) => `a${i}: &x${i} ${i}\nb${i}: *x${i}`).join('\n'),
    10000,
  ],
  ['an unclosed [ at the top of 1 MB', () => `[${'1, '.repeat(300_000)}\n`, 5000],
  ['an unclosed quote at the top of 1 MB', () => `a: "${'x\n'.repeat(500_000)}`, 5000],
  [
    '5,000 tags Pathogen does not read',
    () => Array.from({ length: 5000 }, (_, i) => `k${i}: !Ref v${i}`).join('\n'),
    5000,
  ],
];

interface Row {
  name: string;
  bytes: number;
  ms: number;
  result: string;
  /** The heap while the file is read, garbage included, as a multiple of the file. */
  peak?: number;
  /** What the read value keeps once the garbage is collected, in MB. */
  keptMb?: number;
  jsonKeptMb?: number;
  ok: boolean;
}
/** A data value as JSON holds it. */
function plain(value: unknown): unknown {
  if (value && typeof value === 'object') {
    const v = value as { type?: string; elements?: unknown[]; properties?: Map<string, unknown>; value?: number };
    if (v.type === 'ArrayValue') return v.elements!.map(plain);
    if (v.type === 'ObjectValue') return Object.fromEntries([...v.properties!].map(([k, x]) => [k, plain(x)]));
    if (v.type === 'BooleanValue') return v.value === 1;
  }
  return value;
}

const rows: Row[] = [];
for (const [name, make, limit] of HOSTILE) {
  const text = make();
  gc?.();
  const before = process.memoryUsage().heapUsed;
  const started = performance.now();
  let result = '';
  let ok = true;
  let kept: unknown = null;
  try {
    const read = readYaml(text);
    kept = read;
    result = read.ok ? 'read' : `${read.line}:${read.column} ${read.message.slice(0, 90)}`;
  } catch (e) {
    ok = false;
    result = `THREW ${(e as Error).name}: ${(e as Error).message.slice(0, 80)}`;
  }
  const ms = Math.round(performance.now() - started);
  const peak = (process.memoryUsage().heapUsed - before) / text.length;
  gc?.();
  const keptMb = (process.memoryUsage().heapUsed - before) / 1e6;
  void kept;
  if (ms > limit) ok = false;
  // What the value keeps, beside what the JSON reader keeps for the same value written as JSON:
  // objects cost what they cost, but the YAML reader mustn't keep more than that.
  let jsonKeptMb = 0;
  if (gc && kept && (kept as { ok: boolean }).ok) {
    const asJson = JSON.stringify(plain((kept as { value: unknown }).value));
    kept = null;
    gc();
    const jsonBefore = process.memoryUsage().heapUsed;
    let again: unknown = readJson(asJson);
    gc();
    jsonKeptMb = (process.memoryUsage().heapUsed - jsonBefore) / 1e6;
    void again;
    again = null;
  }
  // Memory is recorded here, not judged: process.memoryUsage() counts garbage a collection hasn't
  // freed, and gave 38 MB for a value a heap snapshot shows is 4.6 MB. measure-memory.ts judges it.
  rows.push({
    name,
    bytes: text.length,
    ms,
    result,
    ...(gc
      ? {
          peak: Math.round(peak * 10) / 10,
          keptMb: Math.round(keptMb * 10) / 10,
          jsonKeptMb: Math.round(jsonKeptMb * 10) / 10,
        }
      : {}),
    ok,
  });
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name}: ${ms} ms${gc ? `, peak ${peak.toFixed(0)}× the file, heap after about ${keptMb.toFixed(1)} MB` : ''} → ${result}`,
  );
}

// Damaged copies of the suite's valid files.
const SUITE = join(process.cwd(), 'tmp', 'yaml-test-suite');
let damaged = 0;
let threw = 0;
let refused = 0;
if (existsSync(SUITE)) {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (name === 'in.yaml' && !existsSync(join(dir, 'error'))) files.push(readFileSync(path, 'utf8'));
      else if (!name.startsWith('.') && statSync(path).isDirectory() && /^[0-9A-Z]{4}$|^\d+$/.test(name)) walk(path);
    }
  };
  walk(SUITE);
  // A seeded random, so a failure can be found again.
  let seed = 20261206;
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const DAMAGE = [
    '',
    ' ',
    '\t',
    '\n',
    '"',
    "'",
    '[',
    ']',
    '{',
    '}',
    ':',
    '-',
    '#',
    '&',
    '*',
    '!',
    '|',
    '>',
    '%',
    ',',
    '?',
    '@',
    '`',
  ];
  for (const text of files) {
    for (let copy = 0; copy < 10; copy++) {
      let damagedText = text;
      const edits = 1 + Math.floor(random() * 3);
      for (let e = 0; e < edits; e++) {
        const at = Math.floor(random() * (damagedText.length + 1));
        const cut = random() < 0.5 ? 1 : 0;
        damagedText =
          damagedText.slice(0, at) + DAMAGE[Math.floor(random() * DAMAGE.length)] + damagedText.slice(at + cut);
      }
      damaged++;
      try {
        if (!readYaml(damagedText).ok) refused++;
      } catch (e) {
        threw++;
        if (threw <= 5)
          console.log(
            `THREW on a damaged copy: ${(e as Error).message.slice(0, 100)}\n${JSON.stringify(damagedText).slice(0, 200)}`,
          );
      }
    }
  }
  console.log(
    `${damaged} damaged copies: ${refused} refused with a message, ${damaged - refused - threw} read, ${threw} threw`,
  );
}

const failed = rows.filter((r) => !r.ok).length + threw;
writeFileSync(
  join(here, 'gate-hostile-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), node: process.version, rows, damaged: { copies: damaged, refused, threw } }, null, 2)}\n`,
);
console.log(failed === 0 ? 'GATE PASSES' : `GATE FAILS: ${failed}`);
if (failed > 0) process.exitCode = 1;
