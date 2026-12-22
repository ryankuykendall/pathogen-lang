// What is written inside calc( … ) in value position, across the repository's programs
// and the stored workspaces exported on 2026-12-16?
//   npx tsx project-docs/calc-strictness/scan-calc.ts
//   npx tsx project-docs/calc-strictness/scan-calc.ts --list concat
//
// A calc() in a path command's argument is read by the path-argument tokenizer and is not
// a CalcExpression node in the tree, so every node counted here is a calc() used as a
// value: in a let, a return, an argument, a condition, a style value's expression.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { lezerParser } from '../../src/parser';
import { collectCorpus, ORIGINS } from '../../scripts/lib/semantics-audit/corpus';

import type { Program } from '../../scripts/lib/semantics-audit/corpus';
import type { SyntaxNode } from '@lezer/common';

const KV = 'tmp/kv-sources/prod';
const ARITHMETIC = new Set(['+', '-', '*', '/', '%']);
const COMPARE = new Set(['<', '>', '<=', '>=', '==', '!=', '&&', '||']);

interface Found {
  id: string;
  origin: string;
  line: number;
  kind: string;
  text: string;
}

/** The operator of a BinaryExpression node: the one child that isn't an expression. */
function operatorOf(node: SyntaxNode, source: string): string {
  for (let child = node.firstChild; child; child = child.nextSibling) {
    const text = source.slice(child.from, child.to);
    if (ARITHMETIC.has(text) || COMPARE.has(text) || text === '<<') return text;
  }
  return '?';
}

/** Does a `<<` sit in this expression outside every bracket: (…), […], {…}, a call's arguments? */
function bareConcat(node: SyntaxNode, source: string): boolean {
  if (node.name === 'BinaryExpression') {
    if (operatorOf(node, source) === '<<') return true;
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name === 'BinaryExpression' && bareConcat(child, source)) return true;
    }
  }
  return false;
}

function hasConcatAnywhere(node: SyntaxNode, source: string): boolean {
  const cursor = node.cursor();
  do {
    if (cursor.from >= node.to) break;
    if (cursor.name === 'BinaryExpression' && operatorOf(cursor.node, source) === '<<') return true;
  } while (cursor.next() && cursor.from < node.to);
  return false;
}

function kindOf(inner: SyntaxNode, source: string): string {
  if (inner.name === 'BinaryExpression') {
    if (bareConcat(inner, source)) return 'concat';
    const op = operatorOf(inner, source);
    if (COMPARE.has(op)) return 'comparison';
    return 'arithmetic';
  }
  return inner.name;
}

function scan(program: Program): Found[] {
  const out: Found[] = [];
  const cursor = lezerParser.parse(program.source).cursor();
  do {
    if (cursor.name !== 'CalcExpression') continue;
    const node = cursor.node;
    let inner: SyntaxNode | null = null;
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name === 'calc' || child.name === '(' || child.name === ')' || child.name === 'LineComment') continue;
      inner = child;
      break;
    }
    if (!inner) continue;
    let kind = kindOf(inner, program.source);
    if (kind !== 'concat' && hasConcatAnywhere(inner, program.source)) kind = `${kind} (a << inside brackets)`;
    // Postfix: calc(x)(…), .name, [i] following the inner expression inside the calc.
    const rest = program.source.slice(inner.to, node.to - 1).trim();
    if (rest !== '') kind = `${kind} + postfix`;
    const line = program.source.slice(0, node.from).split('\n').length;
    out.push({ id: program.id, origin: program.origin, line, kind, text: program.source.slice(node.from, node.to).replace(/\s+/g, ' ').slice(0, 110) });
  } while (cursor.next());
  return out;
}

const list = process.argv.includes('--list') ? process.argv[process.argv.indexOf('--list') + 1] : null;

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
  const found = programs.flatMap(scan);
  const byKind = new Map<string, Found[]>();
  for (const item of found) byKind.set(item.kind, [...(byKind.get(item.kind) ?? []), item]);
  const withCalc = new Set(found.map((item) => item.id)).size;
  console.log(`\n== ${label}: ${programs.length} programs, ${withCalc} with a calc() used as a value, ${found.length} such calc()s ==`);
  const rows = [...byKind.entries()].sort((a, b) => b[1].length - a[1].length);
  for (const [kind, items] of rows) {
    const inPrograms = new Set(items.map((item) => item.id)).size;
    console.log(`  ${String(items.length).padStart(5)}  in ${String(inPrograms).padStart(4)} programs  ${kind}`);
  }
  report[label] = Object.fromEntries(rows.map(([kind, items]) => [kind, items]));
  if (list) {
    for (const [kind, items] of rows) {
      if (!kind.includes(list)) continue;
      console.log(`\n  -- ${kind} --`);
      for (const item of items) console.log(`  ${item.id}:${item.line}  [${item.origin}]  ${item.text}`);
    }
  }
}
writeFileSync('project-docs/calc-strictness/scan-calc.json', JSON.stringify(report, null, 2));
console.log('\nEvery one, by kind: project-docs/calc-strictness/scan-calc.json');
