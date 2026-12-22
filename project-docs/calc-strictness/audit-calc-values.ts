// What does a calc() used as a value actually hand back when programs run?
//   npx tsx project-docs/calc-strictness/audit-calc-values.ts
//
// Needs the temporary line in src/evaluator/index.ts ('CalcExpression' in
// evaluateExpression) that calls globalThis.__calcAudit. Compiles every program in the
// repository's corpus and every stored workspace of the 2026-12-16 export, and counts the
// type of each value a value-position calc() produced. A program that doesn't compile on
// its own (it imports a neighbour, or it is a fragment) still counts for whatever ran
// before it stopped.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { compile } from '../../src/index';
import { collectCorpus, ORIGINS } from '../../scripts/lib/semantics-audit/corpus';

import type { Program } from '../../scripts/lib/semantics-audit/corpus';

const KV = 'tmp/kv-sources/prod';

function typeOf(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') return Number.isFinite(value) ? 'number' : 'number (not finite)';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'boolean') return 'boolean';
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'function') return 'function';
  if (typeof value === 'object') {
    const tagged = value as { type?: unknown; kind?: unknown; radians?: unknown; unit?: unknown };
    if (typeof tagged.radians === 'number' && 'unit' in tagged) return 'angle';
    if (typeof tagged.type === 'string') return `object: ${tagged.type}`;
    if (typeof tagged.kind === 'string') return `object kind: ${tagged.kind}`;
    return 'object';
  }
  return typeof value;
}

interface Seen {
  id: string;
  line: number | null;
  type: string;
}

let current = '';
const seen: Seen[] = [];
(globalThis as { __calcAudit?: (value: unknown, node: unknown) => void }).__calcAudit = (value, node) => {
  const line = (node as { loc?: { line?: number } }).loc?.line ?? null;
  seen.push({ id: current, line, type: typeOf(value) });
};

const repo = await collectCorpus(new Set(ORIGINS));
const stored: Program[] = readdirSync(KV)
  .filter((file) => file.endsWith('.pathogen'))
  .sort()
  .map((file) => ({ id: join(KV, file), origin: 'probes', file: join(KV, file), source: readFileSync(join(KV, file), 'utf-8') }));

const report: Record<string, unknown> = {};
for (const [label, programs] of [
  ['repository', repo],
  ['stored workspaces (prod export, 2026-12-16)', stored],
] as const) {
  seen.length = 0;
  let stopped = 0;
  const quiet = console.warn;
  console.warn = () => {};
  for (const program of programs) {
    current = program.id;
    try {
      compile(program.source);
    } catch {
      stopped++;
    }
  }
  console.warn = quiet;
  const byType = new Map<string, Seen[]>();
  for (const item of seen) byType.set(item.type, [...(byType.get(item.type) ?? []), item]);
  console.log(`\n== ${label}: ${programs.length} programs, ${stopped} stopped with an error (imports, fragments, old syntax) ==`);
  const rows = [...byType.entries()].sort((a, b) => b[1].length - a[1].length);
  for (const [type, items] of rows) {
    const places = new Set(items.map((item) => `${item.id}:${item.line}`));
    const inPrograms = new Set(items.map((item) => item.id)).size;
    console.log(`  ${String(items.length).padStart(8)} values  ${String(places.size).padStart(5)} calc()s  in ${String(inPrograms).padStart(4)} programs  ${type}`);
    if (type !== 'number' && type !== 'angle') {
      for (const place of [...places].slice(0, 40)) console.log(`             ${place}`);
    }
  }
  report[label] = Object.fromEntries(rows.map(([type, items]) => [type, [...new Set(items.map((item) => `${item.id}:${item.line}`))]]));
}
writeFileSync('project-docs/calc-strictness/audit-calc-values.json', JSON.stringify(report, null, 2));
