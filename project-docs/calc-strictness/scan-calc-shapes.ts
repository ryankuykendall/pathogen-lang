// For the second rule (calc() must work out a number or an angle): every calc() in the
// AST, in a path command's argument or anywhere else, whose value could be told NOT to be
// a number just by reading it: a comparison, a logical operator, `!`, text, a list, an
// object, a block, true, false or null, as its whole value or as a ternary's or a switch's
// choice.
//   npx tsx project-docs/calc-strictness/scan-calc-shapes.ts
//
// It also lists the programs that hold a calc() whose value can't be told by reading (a
// name, a member, a call, a parenthesis), which are the ones to run under the new rule.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseLezer } from '../../src/parser';
import { collectCorpus, ORIGINS } from '../../scripts/lib/semantics-audit/corpus';

import type { Program } from '../../scripts/lib/semantics-audit/corpus';

const KV = 'tmp/kv-sources/prod';
const BOOLEAN_OPS = new Set(['<', '>', '<=', '>=', '==', '!=', '&&', '||']);
const NOT_NUMBERS = new Set(['StringLiteral', 'TemplateLiteral', 'BooleanLiteral', 'NullLiteral', 'ArrayLiteral', 'ObjectLiteral', 'RangeExpression', 'StyleBlockLiteral', 'PathBlockExpression', 'TextBlockExpression', 'LambdaExpression', 'ColorLiteral']);
const ARITHMETIC = new Set(['+', '-', '*', '/', '%']);

type Node = { type?: string; operator?: string; [key: string]: unknown };

/** What a calc()'s expression is, read as its value: 'number' (arithmetic), a reason it isn't, or 'unknown'. */
function verdict(expr: Node): string {
  switch (expr.type) {
    case 'NumberLiteral':
    case 'AngleLiteral':
      return 'number';
    case 'BinaryExpression':
      if (ARITHMETIC.has(String(expr.operator))) return 'number';
      if (BOOLEAN_OPS.has(String(expr.operator))) return `not a number: ${expr.operator}`;
      return `not a number: ${expr.operator}`;
    case 'UnaryExpression':
      return expr.operator === '!' ? 'not a number: !' : 'number';
    case 'TernaryExpression': {
      const sides = [verdict(expr.consequent as Node), verdict(expr.alternate as Node)];
      return sides.find((side) => side.startsWith('not a number')) ?? (sides.every((side) => side === 'number') ? 'number' : 'unknown');
    }
    case 'CalcExpression':
      return verdict(expr.expression as Node);
    default:
      return NOT_NUMBERS.has(String(expr.type)) ? `not a number: ${expr.type}` : 'unknown';
  }
}

interface Found {
  id: string;
  line: number | null;
  where: 'path argument' | 'value';
  verdict: string;
}

function calcsIn(node: unknown, inPathArgs: boolean, id: string, found: Found[], seen = new Set<object>()): void {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  const typed = node as Node & { loc?: { line?: number } };
  if (typed.type === 'CalcExpression') {
    found.push({ id, line: typed.loc?.line ?? null, where: inPathArgs ? 'path argument' : 'value', verdict: verdict(typed.expression as Node) });
    calcsIn(typed.expression, false, id, found, seen);
    return;
  }
  const isCommand = typed.type === 'PathCommand';
  for (const [key, value] of Object.entries(node)) {
    // A path command's own arguments are path arguments; what is inside a call among them is not.
    const pathArgs = isCommand && key === 'args';
    if (Array.isArray(value)) for (const item of value) calcsIn(item, pathArgs, id, found, seen);
    else calcsIn(value, false, id, found, seen);
  }
}

const repo = await collectCorpus(new Set(ORIGINS));
const stored: Program[] = readdirSync(KV)
  .filter((file) => file.endsWith('.pathogen'))
  .sort()
  .map((file) => ({ id: join(KV, file), origin: 'probes', file: join(KV, file), source: readFileSync(join(KV, file), 'utf-8') }));

const toRun: Record<string, string[]> = {};
for (const [label, programs] of [
  ['repository', repo],
  ['stored workspaces (prod export, 2026-12-16)', stored],
] as const) {
  const found: Found[] = [];
  let unreadable = 0;
  for (const program of programs) {
    try {
      calcsIn(parseLezer(program.source).ast, false, program.id, found);
    } catch {
      unreadable++;
    }
  }
  console.log(`\n== ${label}: ${programs.length} programs (${unreadable} not readable), ${found.length} calc()s ==`);
  for (const where of ['value', 'path argument'] as const) {
    const here = found.filter((one) => one.where === where);
    const counts = new Map<string, number>();
    for (const one of here) counts.set(one.verdict, (counts.get(one.verdict) ?? 0) + 1);
    console.log(`  as a ${where}: ${here.length}`);
    for (const [verdictText, count] of [...counts.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${String(count).padStart(6)}  ${verdictText}`);
    for (const one of here.filter((item) => item.verdict.startsWith('not a number'))) console.log(`      ${one.id}:${one.line}  ${one.verdict}`);
  }
  // Programs with a value-position calc() that reading can't settle.
  toRun[label] = [...new Set(found.filter((one) => one.where === 'value' && one.verdict === 'unknown').map((one) => one.id))];
  console.log(`  programs with a value calc() that only running can settle: ${toRun[label].length}`);
}
writeFileSync('project-docs/calc-strictness/scan-calc-shapes.json', JSON.stringify(toRun, null, 2));
