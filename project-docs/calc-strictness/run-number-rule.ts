// Which programs does the second rule stop? (calc() works out a number or an angle.)
//   npx tsx project-docs/calc-strictness/run-number-rule.ts
//
// What reading settles is in scan-calc-shapes.ts. This runs the rest: every program, in
// the repository's corpus and in the stored workspaces exported on 2026-12-16, that holds
// a calc() whose value can't be told by reading (a name, a member, a call, a parenthesis),
// as a value or in a path argument. Each is compiled by the command line in a process of
// its own with a time limit, so one slow program can't hold up the run, and only an error
// that carries the rule's words counts: a program that stops for another reason stopped
// before the rule could be asked.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseLezer } from '../../src/parser';
import { collectCorpus, ORIGINS } from '../../scripts/lib/semantics-audit/corpus';

import type { Program } from '../../scripts/lib/semantics-audit/corpus';

const KV = 'tmp/kv-sources/prod';
const SCRATCH = join('tmp', 'calc-run');
const RULE = 'calc() works out a number or an angle';
const LIMIT_MS = 120_000;
const ARITHMETIC = new Set(['+', '-', '*', '/', '%']);

type Node = { type?: string; operator?: string; [key: string]: unknown };

/** Can this calc()'s value be told by reading? Arithmetic and literals can. */
function settledByReading(expr: Node): boolean {
  switch (expr.type) {
    case 'NumberLiteral':
    case 'AngleLiteral':
      return true;
    case 'BinaryExpression':
      return true; // arithmetic gives a number or stops; anything else the builder refuses
    case 'UnaryExpression':
      return true;
    case 'TernaryExpression':
      return settledByReading(expr.consequent as Node) && settledByReading(expr.alternate as Node);
    case 'CalcExpression':
      return settledByReading(expr.expression as Node);
    default:
      return false;
  }
}
void ARITHMETIC;

function needsRunning(node: unknown, seen = new Set<object>()): boolean {
  if (!node || typeof node !== 'object' || seen.has(node)) return false;
  seen.add(node);
  const typed = node as Node;
  if (typed.type === 'CalcExpression' && !settledByReading(typed.expression as Node)) return true;
  for (const value of Object.values(node)) {
    if (Array.isArray(value) ? value.some((item) => needsRunning(item, seen)) : needsRunning(value, seen)) return true;
  }
  return false;
}

const repo = await collectCorpus(new Set(ORIGINS));
const stored: Program[] = readdirSync(KV)
  .filter((file) => file.endsWith('.pathogen'))
  .sort()
  .map((file) => ({ id: join(KV, file), origin: 'probes', file: join(KV, file), source: readFileSync(join(KV, file), 'utf-8') }));

rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });

const report: Record<string, unknown> = {};
let n = 0;
for (const [label, programs] of [
  ['repository', repo],
  ['stored workspaces (prod export, 2026-12-16)', stored],
] as const) {
  const candidates = programs.filter((program) => {
    try {
      return needsRunning(parseLezer(program.source).ast);
    } catch {
      return false;
    }
  });
  const stopped: { id: string; said: string }[] = [];
  const otherError: string[] = [];
  const tooSlow: string[] = [];
  let drew = 0;
  for (const program of candidates) {
    n++;
    // A file is compiled where it is, so its imports resolve; a fence is written out.
    let path = program.file;
    if (!path) {
      path = join(SCRATCH, `fence-${n}.pathogen`);
      writeFileSync(path, program.source);
    }
    const result = spawnSync('npx', ['tsx', 'src/cli.ts', path, '-o', join(SCRATCH, `out-${n}.txt`)], { encoding: 'utf8', timeout: LIMIT_MS });
    const said = `${result.stderr ?? ''}`.trim();
    if (result.error || result.signal) tooSlow.push(program.id);
    else if (result.status === 0) drew++;
    else if (said.includes(RULE)) stopped.push({ id: program.id, said: said.split('\n')[0].slice(0, 300) });
    else otherError.push(program.id);
  }
  console.log(`\n== ${label}: ${programs.length} programs, ${candidates.length} with a calc() only running can settle ==`);
  console.log(`  compile as before: ${drew}`);
  console.log(`  stopped by the rule: ${stopped.length}`);
  for (const one of stopped) console.log(`    ${one.id}\n      ${one.said}`);
  console.log(`  stop for another reason (a fragment, an import it can't reach, older syntax): ${otherError.length}`);
  console.log(`  over ${LIMIT_MS / 1000} s, not finished: ${tooSlow.length}${tooSlow.length ? `\n    ${tooSlow.join('\n    ')}` : ''}`);
  report[label] = { candidates: candidates.length, drew, stopped, otherError, tooSlow };
}
writeFileSync('project-docs/calc-strictness/run-number-rule.json', JSON.stringify(report, null, 2));
