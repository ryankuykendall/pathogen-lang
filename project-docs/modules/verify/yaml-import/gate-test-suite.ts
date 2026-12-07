// YAML import, step 1's gate (note 135): YAML's own test suite through
// Pathogen's reader (src/data/yaml-reader.ts). Every file the suite says
// must be refused is refused; every file it says is valid is read, with the
// suite's value where it gives one, unless one of our own rules refuses it on
// purpose (docs/data-import.md "YAML"): each such refusal is counted under its
// rule, and any other is a failure.
//
//   git clone --depth 1 --branch data https://github.com/yaml/yaml-test-suite tmp/yaml-test-suite
//   npx tsx project-docs/modules/verify/yaml-import/gate-test-suite.ts
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readYaml } from '../../../../src/data/yaml-reader';

const here = dirname(fileURLToPath(import.meta.url));
const SUITE = join(process.cwd(), 'tmp', 'yaml-test-suite');
if (!existsSync(SUITE)) throw new Error(`the suite isn't at ${SUITE}: see the top of this file`);

/** Our rules that refuse valid YAML on purpose, by the start of their message. */
const ON_PURPOSE: [string, RegExp][] = [
  ['a second document', /^a second document starts here/],
  ['a key that is a list or a mapping', /^this key is a (list|mapping)\. In Pathogen keys are strings/],
  ['a key that is an alias', /^this key is the alias \*/],
  ['a tag Pathogen does not read', /^the tag .* isn't one Pathogen reads/],
  ['a tag that cannot read its value', /can't read .* as /],
  ['a key written twice', /is written twice in this mapping/],
  ['a %YAML line for 1.1 or another version', /^%YAML /],
  ['a directive with no document', /^this line needs a document after it/],
];

function casesIn(dir: string, id: string): { id: string; dir: string }[] {
  if (existsSync(join(dir, 'in.yaml'))) return [{ id, dir }];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && statSync(join(dir, name)).isDirectory())
    .sort()
    .flatMap((name) => casesIn(join(dir, name), id ? `${id}/${name}` : name));
}

/** The JSON values of a file of them written one after another; null if it isn't that. */
function jsonValues(text: string): unknown[] | null {
  const values: unknown[] = [];
  let depth = 0;
  let inString = false;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inString = false;
      continue;
    }
    if (/\s/.test(ch)) {
      if (depth === 0 && start >= 0) {
        try {
          values.push(JSON.parse(text.slice(start, i)));
        } catch {
          return null;
        }
        start = -1;
      }
      continue;
    }
    if (start < 0) start = i;
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') depth += 1;
    else if (ch === '}' || ch === ']') depth -= 1;
  }
  if (start >= 0) {
    try {
      values.push(JSON.parse(text.slice(start)));
    } catch {
      return null;
    }
  }
  return values;
}

/** A data value as JSON holds it: objects with their keys, true and false as booleans. */
function plain(value: unknown): unknown {
  if (value && typeof value === 'object') {
    const v = value as { type?: string; elements?: unknown[]; properties?: Map<string, unknown>; value?: number };
    if (v.type === 'ArrayValue') return v.elements!.map(plain);
    if (v.type === 'ObjectValue') return Object.fromEntries([...v.properties!].map(([k, x]) => [k, plain(x)]));
    if (v.type === 'BooleanValue') return v.value === 1;
  }
  return value;
}

/** Equal as JSON values, keys in any order (the suite's JSON is in its writer's order). */
function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return (
      ka.length === kb.length &&
      ka.every((k) => sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
    );
  }
  return Object.is(a, b) || a === b;
}

const cases = casesIn(SUITE, '').filter(({ id }) => /^[0-9A-Z]{4}(\/\d+)?$/.test(id));
const tally = {
  'must be refused: refused': [] as string[],
  'must be refused: READ': [] as string[],
  'valid: read, equal to the suite': [] as string[],
  'valid: read, no value to compare': [] as string[],
  'valid: READ DIFFERENTLY': [] as string[],
  'valid: refused on purpose': {} as Record<string, string[]>,
  'valid: REFUSED, NOT ON PURPOSE': [] as string[],
  THREW: [] as string[],
};
for (const { id, dir } of cases) {
  const text = readFileSync(join(dir, 'in.yaml'), 'utf8');
  const mustFail = existsSync(join(dir, 'error'));
  let result: ReturnType<typeof readYaml>;
  try {
    result = readYaml(text);
  } catch (e) {
    tally.THREW.push(`${id}: ${(e as Error).message.slice(0, 80)}`);
    continue;
  }
  if (mustFail) {
    tally[result.ok ? 'must be refused: READ' : 'must be refused: refused'].push(id);
    continue;
  }
  if (!result.ok) {
    const rule = ON_PURPOSE.find(([, pattern]) => pattern.test(result.message));
    if (rule) (tally['valid: refused on purpose'][rule[0]] ??= []).push(id);
    else tally['valid: REFUSED, NOT ON PURPOSE'].push(`${id}: ${result.message}`);
    continue;
  }
  const expected = existsSync(join(dir, 'in.json')) ? jsonValues(readFileSync(join(dir, 'in.json'), 'utf8')) : null;
  if (!expected) {
    tally['valid: read, no value to compare'].push(id);
    continue;
  }
  // One document read (more is refused); the suite gives none for a file of no document.
  const ours = plain(result.value);
  const theirs = expected.length === 0 ? null : expected[0];
  tally[sameValue(ours, theirs) ? 'valid: read, equal to the suite' : 'valid: READ DIFFERENTLY'].push(
    sameValue(ours, theirs)
      ? id
      : `${id}: ours ${JSON.stringify(ours)?.slice(0, 80)} / suite ${JSON.stringify(theirs)?.slice(0, 80)}`,
  );
}

const title = (id: string): string => {
  const file = join(SUITE, id, '===');
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
};
console.log(`${cases.length} cases`);
for (const [name, list] of Object.entries(tally)) {
  if (Array.isArray(list)) {
    console.log(`  ${name}: ${list.length}`);
    if (/[A-Z]{3}/.test(name)) for (const line of list) console.log(`      ${line}  ${title(line.split(':')[0])}`);
  } else {
    const total = Object.values(list).reduce((n, ids) => n + ids.length, 0);
    console.log(`  ${name}: ${total}`);
    for (const [rule, ids] of Object.entries(list)) console.log(`      ${rule}: ${ids.length} (${ids.join(', ')})`);
  }
}
const failed =
  tally['must be refused: READ'].length +
  tally['valid: READ DIFFERENTLY'].length +
  tally['valid: REFUSED, NOT ON PURPOSE'].length +
  tally.THREW.length;
writeFileSync(
  join(here, 'gate-test-suite-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), cases: cases.length, failed, tally }, null, 2)}\n`,
);
console.log(failed === 0 ? 'GATE PASSES' : `GATE FAILS: ${failed}`);
if (failed > 0) process.exitCode = 1;
