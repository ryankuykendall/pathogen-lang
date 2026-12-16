// Proof that rewriting the published programs changed layout and nothing else: each file
// apply.ts wrote is parsed as it is now and as it is in the last commit, and the two
// trees are compared with every position taken out. Where the library can compile the
// file by itself (no imports, no font files), the two drawings are compared as well.
//
//   npx tsx project-docs/developer-experience/formatter-short-lists/same-program.ts
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compile } from '../../../src/index';
import { parse } from '../../../src/parser';

const HERE = join('project-docs', 'developer-experience', 'formatter-short-lists');
type Clean = Record<string, { clean: boolean }>;
const before = JSON.parse(readFileSync(join(HERE, 'before.json'), 'utf8')) as Clean;
const after = JSON.parse(readFileSync(join(HERE, 'after.json'), 'utf8')) as Clean;

const POSITION_KEYS = new Set(['loc', 'line', 'column', 'col', 'start', 'end', 'from', 'to', 'offset', 'range', 'position', 'pos']);
function shape(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(shape);
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      if (POSITION_KEYS.has(key) && (typeof value === 'number' || (value && typeof value === 'object'))) continue;
      // A style declaration keeps where its name and value are: nameStart, nameEnd, valueStart, valueEnd.
      if (/(Start|End)$/.test(key) && typeof value === 'number') continue;
      out[key] = shape(value);
    }
    return out;
  }
  return node;
}

function drawing(source: string): string | null {
  try {
    const result = compile(source);
    return JSON.stringify(result.layers.map((layer) => ({ name: layer.name, data: 'data' in layer ? layer.data : undefined, text: 'textElements' in layer ? layer.textElements : undefined })));
  } catch {
    return null;
  }
}

/** Where two trees first differ, for the message. */
function firstDifference(a: unknown, b: unknown, at = 'program'): string | null {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${at}: ${a.length} items against ${b.length}`;
    for (let index = 0; index < a.length; index++) {
      const found = firstDifference(a[index], b[index], `${at}[${index}]`);
      if (found) return found;
    }
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const found = firstDifference((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${at}.${key}`);
      if (found) return found;
    }
  }
  return `${at}: ${JSON.stringify(a)?.slice(0, 80)} against ${JSON.stringify(b)?.slice(0, 80)}`;
}

let failed = 0;
let compared = 0;
for (const path of Object.keys(after)) {
  if (!before[path]?.clean || after[path].clean) continue;
  let committed: string;
  try {
    committed = execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    console.log(`  new   ${path} (not in the last commit)`);
    continue;
  }
  const now = readFileSync(path, 'utf8');
  const difference = firstDifference(shape(parse(committed)), shape(parse(now)));
  const sameTree = difference === null;
  if (difference) console.log(`        ${difference}`);
  const was = drawing(committed);
  const is = drawing(now);
  const sameDrawing = was === null || is === null ? null : was === is;
  if (sameDrawing !== null) compared += 1;
  const ok = sameTree && sameDrawing !== false;
  if (!ok) failed += 1;
  console.log(`  ${ok ? 'same' : 'DIFF'}  ${path}  tree: ${sameTree ? 'same' : 'DIFFERENT'}; drawing: ${sameDrawing === null ? 'not compiled alone' : sameDrawing ? 'same' : 'DIFFERENT'}`);
}
console.log(failed === 0 ? `\nEvery rewritten program is the same program (${compared} drawings compared).` : `\n${failed} DIFFER.`);
process.exit(failed === 0 ? 0 : 1);
