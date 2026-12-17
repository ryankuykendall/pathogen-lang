/**
 * Which programs use a built-in function's bare name as a condition: `if (PI)`,
 * `PI ? a : b`, `case 3 where PI`, `assert(PI)`, and the operands of `!`, `&&`, `||`.
 *
 * Run before making those an error (2026-12-16), so that the change is known
 * to break no program that exists:
 *
 *   npx tsx project-docs/modules-articles/verify/builtin-as-condition/check-corpus.ts
 *   npx tsx project-docs/modules-articles/verify/builtin-as-condition/check-corpus.ts --kv-dir tmp/kv-sources/prod
 *
 * The corpus is the collision check's (scripts/check-builtin-collisions.ts):
 * the repository's programs, and with --kv-dir a read-only export of stored
 * workspaces (scripts/export-workspace-sources.ts). A program that doesn't
 * parse is counted and skipped: it draws nothing today either.
 *
 * Exits 1 when any program has one.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Command } from 'commander';

import { collectCorpus, ORIGINS } from '../../../../scripts/lib/semantics-audit/corpus';
import { parse } from '../../../../src/parser';
import { stdlib } from '../../../../src/stdlib';

import type { Program } from '../../../../scripts/lib/semantics-audit/corpus';

interface Found {
  id: string;
  where: string;
  name: string;
  line: number | undefined;
}

type Node = { type?: string; [key: string]: unknown };

function isBuiltinName(node: unknown): node is Node & { name: string } {
  const n = node as Node | null;
  return !!n && n.type === 'Identifier' && typeof n.name === 'string' && Object.hasOwn(stdlib, n.name);
}

function lineOf(node: Node): number | undefined {
  const loc = node.loc as { line?: number; start?: { line?: number } } | undefined;
  return loc?.line ?? loc?.start?.line;
}

function walk(node: unknown, id: string, out: Found[]): void {
  if (Array.isArray(node)) {
    for (const item of node) walk(item, id, out);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const n = node as Node;
  const note = (where: string, operand: unknown): void => {
    if (isBuiltinName(operand)) out.push({ id, where, name: operand.name, line: lineOf(operand) ?? lineOf(n) });
  };
  if (n.type === 'IfStatement') note('if', n.condition);
  if (n.type === 'TernaryExpression') note('? :', n.condition);
  // A switch clause or a switch expression's arm: `case 3 where PI`.
  if ('guard' in n && 'patterns' in n) note('where', n.guard);
  if (n.type === 'FunctionCall' && n.name === 'assert' && Array.isArray(n.args)) note('assert', n.args[0]);
  if (n.type === 'UnaryExpression' && n.operator === '!') note('!', n.argument);
  if (n.type === 'BinaryExpression' && (n.operator === '&&' || n.operator === '||')) {
    note(String(n.operator), n.left);
    note(String(n.operator), n.right);
  }
  for (const key of Object.keys(n)) {
    if (key === 'loc') continue;
    walk(n[key], id, out);
  }
}

const program = new Command();
program
  .name('check-corpus')
  .description("List programs that use a built-in function's bare name as a condition.")
  .option('--kv-dir <dir>', 'also check an exported KV folder (scripts/export-workspace-sources.ts)')
  .option('--no-repo', 'skip the repository corpus')
  .option('--verbose', "print why each skipped program doesn't parse")
  .action(async (opts: { kvDir?: string; repo: boolean; verbose?: boolean }) => {
    const programs: Program[] = opts.repo ? await collectCorpus(new Set(ORIGINS)) : [];
    if (opts.kvDir) {
      for (const f of readdirSync(opts.kvDir)
        .filter((f) => f.endsWith('.pathogen'))
        .sort()) {
        const file = join(opts.kvDir, f);
        programs.push({ id: file, origin: 'probes', file, source: readFileSync(file, 'utf-8') });
      }
    }

    const found: Found[] = [];
    let unparsed = 0;
    for (const p of programs) {
      let ast: unknown;
      try {
        ast = parse(p.source);
      } catch (error) {
        unparsed++;
        if (opts.verbose) console.log(`${p.id}: ${(error as Error).message.split('\n')[0]}`);
        continue;
      }
      walk(ast, p.id, found);
    }

    console.log(`${programs.length} programs read, ${unparsed} of them don't parse and were skipped.`);
    if (found.length === 0) {
      console.log('No program uses a built-in function name as a condition.');
      return;
    }
    console.log(`${found.length} use(s):`);
    for (const f of found) console.log(`${f.id}${f.line ? `:${f.line}` : ''}  ${f.where}  ${f.name}`);
    process.exitCode = 1;
  });
program.parse();
