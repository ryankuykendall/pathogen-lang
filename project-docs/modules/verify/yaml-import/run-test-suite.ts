// YAML import, the reader's measurement (note 133): YAML's own test suite
// (github.com/yaml/yaml-test-suite, its `data` branch) through the `yaml`
// library and through js-yaml. For each case: a file that must be refused is
// refused; a file that must be read is read, and where the suite gives the
// expected value as JSON, the value equals it.
//
// The suite isn't kept in the repository. Fetch it first:
//   git clone --depth 1 --branch data https://github.com/yaml/yaml-test-suite tmp/yaml-test-suite
//   npx tsx project-docs/modules/verify/yaml-import/run-test-suite.ts
//
// Each library is run as the specification reads YAML, not as an import will
// (an import refuses more: a key written twice, a list as a key, a second
// document). So a key written twice is let through here, and js-yaml uses its
// YAML 1.2 "core" schema, which is what the suite's JSON expects.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import jsyaml from 'js-yaml';
import { parseAllDocuments } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const SUITE = join(process.cwd(), 'tmp', 'yaml-test-suite');
if (!existsSync(SUITE)) throw new Error(`the suite isn't at ${SUITE}: see the top of this file`);

/** Every case: a folder holding in.yaml (some ids hold numbered cases). */
function casesIn(dir: string, id: string): { id: string; dir: string }[] {
  if (existsSync(join(dir, 'in.yaml'))) return [{ id, dir }];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && statSync(join(dir, name)).isDirectory())
    .sort()
    .flatMap((name) => casesIn(join(dir, name), id ? `${id}/${name}` : name));
}

/** The values of a file of JSON values written one after another (a case with several documents). Null if it isn't that. */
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
      // The end of a bare value (a number, true, null) at the top.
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

/** A value as JSON can hold it, for comparing with the suite's. */
const plain = (value: unknown): unknown => (value === undefined ? null : JSON.parse(JSON.stringify(value)));
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

type Outcome = 'refused, as it must be' | 'READ, though it must be refused' | 'read, and equal' | 'read, not compared' | 'READ DIFFERENTLY' | 'REFUSED, though it is valid';

function withYaml(text: string): { values: unknown[] } | { error: string } {
  try {
    // `logLevel`: its warning that a list used as a key is written out as text goes to the console otherwise.
    const docs = [...parseAllDocuments(text, { uniqueKeys: false, logLevel: 'silent' })];
    const errors = docs.flatMap((doc) => doc.errors);
    if (errors.length > 0) return { error: errors[0].code };
    return { values: docs.map((doc) => plain(doc.toJS())) };
  } catch (e) {
    return { error: `thrown: ${(e as Error).message.slice(0, 60)}` };
  }
}

function withJsYaml(text: string): { values: unknown[] } | { error: string } {
  try {
    return { values: jsyaml.loadAll(text, undefined, { schema: jsyaml.CORE_SCHEMA, json: true }).map(plain) };
  } catch (e) {
    return { error: ((e as { reason?: string }).reason ?? (e as Error).message).slice(0, 60) };
  }
}

const readers = { yaml: withYaml, 'js-yaml': withJsYaml } as const;
const tally: Record<string, Record<Outcome, string[]>> = {};
for (const name of Object.keys(readers)) {
  tally[name] = {
    'refused, as it must be': [],
    'READ, though it must be refused': [],
    'read, and equal': [],
    'read, not compared': [],
    'READ DIFFERENTLY': [],
    'REFUSED, though it is valid': [],
  };
}

// The suite's own cases, by their four-character ids. Its `name/` and `tags/` folders hold the same cases again.
const cases = casesIn(SUITE, '').filter(({ id }) => /^[0-9A-Z]{4}(\/\d+)?$/.test(id));
for (const { id, dir } of cases) {
  const text = readFileSync(join(dir, 'in.yaml'), 'utf8');
  const mustFail = existsSync(join(dir, 'error'));
  const expected = existsSync(join(dir, 'in.json')) ? jsonValues(readFileSync(join(dir, 'in.json'), 'utf8')) : null;
  for (const [name, read] of Object.entries(readers)) {
    const result = read(text);
    let outcome: Outcome;
    if (mustFail) outcome = 'error' in result ? 'refused, as it must be' : 'READ, though it must be refused';
    else if ('error' in result) outcome = 'REFUSED, though it is valid';
    else if (!expected) outcome = 'read, not compared';
    else outcome = same(result.values, expected) ? 'read, and equal' : 'READ DIFFERENTLY';
    tally[name][outcome].push(id);
  }
}

const title = (id: string): string => {
  const file = join(SUITE, id, '===');
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
};
console.log(`${cases.length} cases\n`);
const summary: Record<string, Record<string, number>> = {};
for (const [name, outcomes] of Object.entries(tally)) {
  summary[name] = Object.fromEntries(Object.entries(outcomes).map(([outcome, ids]) => [outcome, ids.length]));
  console.log(`== ${name} ==`);
  for (const [outcome, ids] of Object.entries(outcomes)) console.log(`  ${outcome}: ${ids.length}`);
  for (const outcome of ['READ, though it must be refused', 'READ DIFFERENTLY', 'REFUSED, though it is valid'] as const) {
    const ids = outcomes[outcome];
    if (ids.length === 0) continue;
    console.log(`  -- ${outcome}:`);
    for (const id of ids.slice(0, 8)) console.log(`     ${id}  ${title(id)}`);
    if (ids.length > 8) console.log(`     … and ${ids.length - 8} more`);
  }
  console.log('');
}
writeFileSync(
  join(here, 'run-test-suite-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), cases: cases.length, summary, tally }, null, 2)}\n`,
);
