// YAML import, step 1 (note 136): what a value read from a YAML file keeps in
// memory, beside the JSON reader's for the same value. RECORDED, NOT JUDGED:
// the ways of measuring it in Node disagree, and no outcome changed the reader
// (note 136, "Memory"). Two readings, each in its own process, after full
// collections:
//   - one value held: the heap's growth while it's held. For 20,000 small
//     objects YAML's is 39 MB (JSON's 5.2), and dropping the value frees it;
//   - ten values held, per value: the growth divided by ten. For the same
//     file 4.7 MB (JSON's 5.1), as a heap snapshot's sum of live objects
//     gives (4.6 MB).
// So about 30 MB comes with the first value and doesn't grow with more. The
// likeliest reading: the value's objects sit among the library's garbage, so
// it pins heap pages that later reads fill in. With a warm-up read first, the
// one-value reading went negative (-34 MB): leftovers of the warm-up counted
// after five collections, freed during the next read. Not to be trusted.
//
//   npx tsx project-docs/modules/verify/yaml-import/measure-memory.ts
//   (one measurement: node --expose-gc --import tsx …/measure-memory.ts <file> <yaml|json>)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readJson } from '../../../../src/data/json-reader';
import { readYaml } from '../../../../src/data/yaml-reader';

const here = dirname(fileURLToPath(import.meta.url));
const N = 20_000;
const FILES: Record<string, () => { yaml: string; json: string }> = {
  'objects of numbers': () => ({
    yaml: `gears:\n${Array.from({ length: N }, (_, i) => `  - r: 4\n    teeth: 8\n    x: ${i}`).join('\n')}\n`,
    json: JSON.stringify({ gears: Array.from({ length: N }, (_, i) => ({ r: 4, teeth: 8, x: i })) }),
  }),
  'objects of strings': () => ({
    yaml: Array.from({ length: N }, (_, i) => `- name: gear number ${i}\n  note: a note about gear ${i}`).join('\n'),
    json: JSON.stringify(
      Array.from({ length: N }, (_, i) => ({ name: `gear number ${i}`, note: `a note about gear ${i}` })),
    ),
  }),
  'merges of one anchor': () => ({
    yaml: `base: &base { r: 4, teeth: 8 }\ngears:\n${Array.from({ length: N }, (_, i) => `  - { <<: *base, x: ${i} }`).join('\n')}\n`,
    json: JSON.stringify({
      base: { r: 4, teeth: 8 },
      gears: Array.from({ length: N }, (_, i) => ({ r: 4, teeth: 8, x: i })),
    }),
  }),
  'a 5 MB quoted string': () => ({
    yaml: `a: "${'x'.repeat(5 * 1024 * 1024)}"\n`,
    json: JSON.stringify({ a: 'x'.repeat(5 * 1024 * 1024) }),
  }),
};
const COPIES = 10;

const [name, reader] = process.argv.slice(2);
if (name) {
  // One measurement, in this process: bytes a value.
  const gc = (globalThis as { gc?: () => void }).gc;
  if (!gc) throw new Error('run with node --expose-gc');
  const { yaml, json } = FILES[name]();
  const read = (): unknown => (reader === 'json' ? readJson(json) : readYaml(yaml));
  const heap = (): number => {
    for (let k = 0; k < 5; k++) gc();
    return process.memoryUsage().heapUsed;
  };
  const before = heap();
  const held: unknown[] = [read()];
  const one = heap() - before;
  while (held.length < COPIES) held.push(read());
  console.log(`${one} ${(heap() - before) / held.length}`);
} else {
  const rows: Record<string, unknown>[] = [];
  const run = (file: string, r: string): { one: number; each: number } => {
    const [one, each] = execFileSync(
      'node',
      ['--expose-gc', '--import', 'tsx', fileURLToPath(import.meta.url), file, r],
      {
        encoding: 'utf8',
      },
    )
      .trim()
      .split('\n')
      .pop()!
      .split(' ')
      .map((n) => Math.round(Number(n) / 1e5) / 10);
    return { one, each };
  };
  for (const file of Object.keys(FILES)) {
    const yaml = run(file, 'yaml');
    const json = run(file, 'json');
    const fileMb = Math.round(FILES[file]().yaml.length / 1e5) / 10;
    rows.push({ file, fileMb, yaml, json });
    console.log(
      `${file} (${fileMb} MB): one value held, YAML ${yaml.one} MB, JSON ${json.one} MB; ten held, a value, YAML ${yaml.each} MB, JSON ${json.each} MB`,
    );
  }
  writeFileSync(
    join(here, 'measure-memory-results.json'),
    `${JSON.stringify({ ran: new Date().toISOString(), node: process.version, copies: COPIES, rows }, null, 2)}\n`,
  );
}
