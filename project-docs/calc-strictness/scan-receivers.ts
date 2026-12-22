// Which programs hold an expression the formatter used to print without the parentheses
// it needs: an operator expression that `.name`, `[i]` or `.method()` reads from, or a
// ternary used as another ternary's test? Those are the only shapes the formatter fix
// prints differently, so this is both "what Format Document would have changed the
// meaning of" and "what the fix touches".
//   npx tsx project-docs/calc-strictness/scan-receivers.ts
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { StringTextDocument } from '../../src/language-services/document';
import { formatDocument } from '../../src/language-services/formatter';
import { parseLezer } from '../../src/parser';
import { collectCorpus, ORIGINS } from '../../scripts/lib/semantics-audit/corpus';

import type { Program } from '../../scripts/lib/semantics-audit/corpus';

const KV = 'tmp/kv-sources/prod';
const OPERATORS = new Set(['BinaryExpression', 'TernaryExpression', 'UnaryExpression']);

function shapesIn(node: unknown, found: string[], seen = new Set<object>()): void {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  const typed = node as { type?: string; object?: { type?: string }; condition?: { type?: string }; loc?: { line?: number } };
  if ((typed.type === 'MemberExpression' || typed.type === 'IndexExpression' || typed.type === 'MethodCallExpression' || typed.type === 'MemberAssignment' || typed.type === 'IndexAssignment') && typed.object?.type && OPERATORS.has(typed.object.type)) {
    found.push(`${typed.type} of a ${typed.object.type}, line ${typed.loc?.line ?? '?'}`);
  }
  if (typed.type === 'TernaryExpression' && typed.condition?.type === 'TernaryExpression') found.push(`ternary as a ternary's test, line ${typed.loc?.line ?? '?'}`);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) for (const item of value) shapesIn(item, found, seen);
    else shapesIn(value, found, seen);
  }
}

const repo = await collectCorpus(new Set(ORIGINS));
const stored: Program[] = readdirSync(KV)
  .filter((file) => file.endsWith('.pathogen'))
  .sort()
  .map((file) => ({ id: join(KV, file), origin: 'probes', file: join(KV, file), source: readFileSync(join(KV, file), 'utf-8') }));

for (const [label, programs] of [
  ['repository', repo],
  ['stored workspaces (prod export, 2026-12-16)', stored],
] as const) {
  let unreadable = 0;
  let withShape = 0;
  const lines: string[] = [];
  for (const program of programs) {
    let found: string[] = [];
    try {
      shapesIn(parseLezer(program.source).ast, found);
    } catch {
      unreadable++;
      continue;
    }
    found = [...new Set(found)];
    if (found.length === 0) continue;
    withShape++;
    // Is it formatter-clean now, with the fix?
    let clean = 'format failed';
    try {
      const edits = formatDocument(new StringTextDocument(program.source));
      clean = edits.length === 0 || edits[0].newText === program.source ? 'clean under the fixed formatter' : 'not clean (it never was: the old formatter would have changed its meaning)';
    } catch {
      /* keep */
    }
    lines.push(`  ${program.id} [${program.origin}]  ${found.join('; ')}  → ${clean}`);
  }
  console.log(`\n== ${label}: ${programs.length} programs, ${unreadable} not readable, ${withShape} with such a shape ==`);
  for (const line of lines) console.log(line);
}
