// YAML import: the two limits our own code must keep (note 134), before the
// docs state their numbers.
//
// 1. Aliases. The library's own `maxAliasCount` (100 by default) refuses an
//    honest file of 500 merges, and turned off it lets 313 bytes expand into
//    100 million values (note 133). So the count is ours: the number of values
//    the file would hold written out in full, worked out on the parsed
//    document before any value is built, each anchored node counted once.
// 2. Depth. The library stops deep nesting by catching its own stack
//    overflow (RESOURCE_EXHAUSTION), so where it stops depends on the stack:
//    Node, a worker and the language server would disagree. Ours is a depth
//    counted on the parsed document; this finds where the library's overflow
//    begins here, to show the limit sits well under it.
//
//   npx tsx project-docs/modules/verify/yaml-import/probe-limits.ts
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isAlias, isMap, isPair, isScalar, isSeq, parseDocument } from 'yaml';

import type { Node } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const OPTIONS = { version: '1.2', merge: true, stringKeys: true, uniqueKeys: true } as const;

/** A node's children in document order: a pair's key then its value, a list's items. */
function childrenOf(node: Node): Node[] {
  const out: Node[] = [];
  if (isMap(node) || isSeq(node)) {
    for (const item of node.items) {
      if (isPair(item)) {
        if (item.key && typeof item.key === 'object') out.push(item.key as Node);
        if (item.value && typeof item.value === 'object') out.push(item.value as Node);
      } else out.push(item as Node);
    }
  }
  return out;
}

/**
 * How many values the document holds written out in full, and how deep it nests, from the parsed
 * nodes. One pass in document order finds each alias's anchor (the nearest one before it, as YAML
 * reads it; the library's own lookup walks the whole document for each alias). A second, post-order
 * pass sizes each node once, an alias as its anchor's whole value, so the count is quick however
 * large the answer. Explicit stacks: no recursion. An alias inside the value it names is a cycle.
 */
function measure(root: Node | null): { values: number; written: number; depth: number; cycle: boolean; unknownAlias: string | null } {
  if (!root) return { values: 0, written: 0, depth: 0, cycle: false, unknownAlias: null };
  const targetOf = new Map<Node, Node>();
  const anchors = new Map<string, Node>();
  let unknownAlias: string | null = null;
  // The values written in the file itself: what aliases add is the rest.
  let written = 0;
  const walk: Node[] = [root];
  while (walk.length > 0) {
    const node = walk.pop()!;
    if (isAlias(node)) {
      const target = anchors.get(node.source);
      if (target) targetOf.set(node, target);
      else unknownAlias ??= node.source;
      continue;
    }
    written += 1;
    const anchor = (node as { anchor?: string }).anchor;
    if (anchor) anchors.set(anchor, node);
    const kids = childrenOf(node);
    for (let i = kids.length - 1; i >= 0; i--) walk.push(kids[i]);
  }

  const size = new Map<Node, number>();
  const open = new Set<Node>();
  let depth = 0;
  let cycle = false;
  const stack: { node: Node; level: number }[] = [{ node: root, level: 1 }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const { node } = top;
    if (size.has(node)) {
      stack.pop();
      continue;
    }
    const target = isAlias(node) ? targetOf.get(node) : undefined;
    const children = isAlias(node) ? (target ? [target] : []) : childrenOf(node);
    if (!open.has(node)) {
      open.add(node);
      depth = Math.max(depth, top.level);
      // An alias's value sits at the depth it was written at: only containers go deeper.
      const next = isAlias(node) ? top.level : top.level + 1;
      for (const child of children) {
        if (open.has(child)) cycle = true;
        else if (!size.has(child)) stack.push({ node: child, level: next });
      }
      if (cycle) break;
      continue;
    }
    stack.pop();
    open.delete(node);
    let total = isAlias(node) ? 0 : 1;
    for (const child of children) total += size.get(child) ?? 0;
    size.set(node, Math.min(total, Number.MAX_SAFE_INTEGER));
  }
  return { values: size.get(root) ?? 0, written, depth, cycle, unknownAlias };
}

function probe(name: string, text: string): Record<string, unknown> {
  const t = performance.now();
  let row: Record<string, unknown>;
  try {
    const doc = parseDocument(text, OPTIONS);
    const parsedMs = performance.now() - t;
    const errors = doc.errors.map((e) => e.code);
    const m = measure(doc.contents as Node | null);
    row = {
      case: name,
      bytes: text.length,
      errors,
      valuesInTheFile: m.written,
      valuesWrittenOut: m.values,
      aliasesAdd: m.values - m.written,
      depth: m.depth,
      ...(m.cycle ? { cycle: true } : {}),
      ...(m.unknownAlias ? { unknownAlias: m.unknownAlias } : {}),
      parseMs: Math.round(parsedMs * 10) / 10,
      measureMs: Math.round((performance.now() - t - parsedMs) * 10) / 10,
    };
  } catch (e) {
    row = { case: name, thrown: `${(e as Error).name}: ${(e as Error).message.slice(0, 80)}` };
  }
  console.log(JSON.stringify(row));
  return row;
}

const rows: Record<string, unknown>[] = [];

// Aliases.
const laughs = (levels: number): string => {
  const lines = ['a: &a ["x","x","x","x","x","x","x","x","x","x"]'];
  for (let i = 0; i < levels; i++) {
    const prev = String.fromCharCode(97 + i);
    const next = String.fromCharCode(98 + i);
    lines.push(`${next}: &${next} [${Array.from({ length: 10 }, () => `*${prev}`).join(',')}]`);
  }
  return `${lines.join('\n')}\n`;
};
for (const levels of [3, 4, 5, 7]) rows.push(probe(`aliases that multiply, ${levels + 1} levels of ten`, laughs(levels)));
const merges = (n: number): string =>
  `base: &base { r: 4, teeth: 8, note: shared }\ngears:\n${Array.from({ length: n }, (_, i) => `  - { <<: *base, x: ${i} }`).join('\n')}\n`;
for (const n of [500, 20_000]) rows.push(probe(`${n} merges of one anchor`, merges(n)));
// A real-sized config with shared defaults: a CI file's shape.
const ci = `defaults: &defaults\n  runs-on: ubuntu\n  timeout: 30\n  env: { NODE: 22, CI: true }\njobs:\n${Array.from({ length: 200 }, (_, i) => `  job${i}:\n    <<: *defaults\n    steps: [checkout, install, test${i}]`).join('\n')}\n`;
rows.push(probe('200 jobs that merge one set of defaults', ci));
rows.push(probe('an alias inside the value it names', 'a: &a [1, *a]\n'));
rows.push(probe('an alias before its anchor', 'b: *a\na: &a 1\n'));
rows.push(probe('an anchor defined twice: each alias takes the one before it', 'x: &a 1\ny: *a\nz: &a [1, 2, 3]\nw: *a\n'));

// Depth: where does the library's own overflow begin, for each way of nesting?
const flow = (n: number): string => `${'['.repeat(n)}${']'.repeat(n)}\n`;
const block = (n: number): string => `${Array.from({ length: n }, (_, i) => `${'  '.repeat(i)}a:`).join('\n')} 1\n`;
const blockSeq = (n: number): string => `${Array.from({ length: n }, (_, i) => `${'  '.repeat(i)}-`).join('\n')} 1\n`;
for (const [name, make] of [
  ['flow lists', flow],
  ['block mappings', block],
  ['block lists', blockSeq],
] as const) {
  for (const n of [50, 100, 101, 200, 400, 800]) rows.push(probe(`${n} nested ${name}`, make(n)));
}

writeFileSync(join(here, 'probe-limits-results.json'), `${JSON.stringify({ ran: new Date().toISOString(), node: process.version, rows }, null, 2)}\n`);
