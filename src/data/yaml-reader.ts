/**
 * The YAML reader (docs/data-import.md "YAML"; notes 132 to 135). The `yaml`
 * library parses the text into a document of nodes, each with its place in
 * the text; everything after that is ours:
 *
 * - **Our checks,** on the nodes before any value is built: one document; the
 *   `%YAML` line (note 134, answer 1: 1.1 is a mistake); the seven tags; a
 *   number too large; a key written twice (the library's own check is
 *   quadratic: one mapping of 100,000 keys took two minutes); a key that's a
 *   list or a mapping; what `<<` is given; an alias before its anchor or inside
 *   the value it names; what aliases add (at most 1,000,000 values); nesting
 *   (at most 100 deep).
 * - **The values,** built from the nodes by our own walk, as the JSON reader
 *   builds them: objects as Maps in the file's order, keys as strings, a merge
 *   key's copied keys where `<<` is (a key written beside it gives the value,
 *   as the library's own converter does), and a value reached through two
 *   aliases built once. The library's converter isn't used: it walks the whole
 *   file for each alias, and it reads `!!binary` and `!!set` under 1.2.
 * - **Every message is ours,** keyed by the library's code
 *   (yaml-import-drafts/messages.md, approved 2026-12-06), at the place the
 *   docs give. A mistake we haven't worded keeps the library's sentence after
 *   `YAML can't read this: `.
 *
 * Read by YAML 1.2. Nothing here recurses: deep nesting can't overflow the
 * stack (what a program then does with the value may recurse).
 */

import { isAlias, isMap, isPair, isScalar, isSeq, parseAllDocuments } from 'yaml';

import { positionAt } from './text-position';
import { levenshtein } from '../language-services/edit-distance';

import type { Alias, Document, Node, Scalar, YAMLError, YAMLMap } from 'yaml';

import type { DataValue } from './json-reader';
import type { ArrayValue, ObjectValue, Value } from '../evaluator/types';

export type YamlReadResult =
  | { ok: true; value: DataValue }
  | {
      ok: false;
      message: string;
      line: number;
      column: number;
      offset: number;
      /** About the whole file (what its aliases add): no line named. */
      wholeFile?: boolean;
    };

/** How deep lists and mappings can be nested. */
export const YAML_MAX_DEPTH = 100;

/** How many values aliases can add to a file, counted as if each were written out. */
export const YAML_MAX_ALIAS_VALUES = 1_000_000;

/**
 * How the library reads: YAML 1.2; `<<` as a merge key (applied by our walk);
 * keys as strings, so a key that's a list or a mapping is a mistake; no
 * duplicate check of its own (ours is linear); its mistakes as plain
 * sentences, and nothing written to the console.
 */
const PARSE_OPTIONS = {
  version: '1.2',
  merge: true,
  stringKeys: true,
  uniqueKeys: false,
  prettyErrors: false,
  logLevel: 'silent',
} as const;

const TAG = 'tag:yaml.org,2002:';
/** The tags Pathogen reads, and what each one's value must be. */
const TAGS: Record<string, { want: string; ok: (node: Node) => boolean }> = {
  // An empty value is the empty string: `b: !!str`.
  [`${TAG}str`]: { want: 'as text', ok: (n) => isScalar(n) && (typeof n.value === 'string' || n.value === null) },
  [`${TAG}int`]: {
    want: 'as a whole number',
    ok: (n) => isScalar(n) && typeof n.value === 'number' && Number.isInteger(n.value),
  },
  [`${TAG}float`]: { want: 'as a number', ok: (n) => isScalar(n) && typeof n.value === 'number' },
  [`${TAG}bool`]: { want: 'as true or false', ok: (n) => isScalar(n) && typeof n.value === 'boolean' },
  [`${TAG}null`]: { want: 'as null', ok: (n) => isScalar(n) && n.value === null },
  [`${TAG}seq`]: { want: 'as a list', ok: (n) => isSeq(n) },
  [`${TAG}map`]: { want: 'as a mapping', ok: (n) => isMap(n) },
};
const TAGS_READ = '!!str, !!int, !!float, !!bool, !!null, !!seq or !!map';
/** A number as YAML 1.2's core schema writes a float (its `!!float` pattern): `3`, `-7`, `4.`, `.5`, `1e3`. */
const YAML_12_FLOAT = /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?$/;
/** `.inf`, `-.inf` and `+.inf` in the case forms YAML 1.2 reads: an infinity written on purpose. */
const WRITTEN_INFINITY = /^[-+]?\.(?:inf|Inf|INF)$/;

/** A mistake found by our checks: its message and where it goes. */
class YamlMistake {
  constructor(
    readonly offset: number,
    readonly message: string,
    readonly wholeFile = false,
  ) {}
}

/** Text from the file for a message, cut short so a long run can't fill it. */
function shown(text: string): string {
  return text.length > 30 ? `${text.slice(0, 30)}…` : text;
}

/** A tag as the file writes it: `!!str` for YAML's own, the rest as they are (`!Ref`). */
function tagName(tag: string): string {
  return tag.startsWith(TAG) ? `!!${tag.slice(TAG.length)}` : tag;
}

/** Where a node's tag is written: a node's range starts after its tag and anchor, in either order. */
function tagOffset(text: string, node: Node): number {
  let end = node.range?.[0] ?? 0;
  for (let token = 0; token < 2; token++) {
    let start = end;
    while (start > 0 && /[ \t]/.test(text[start - 1])) start--;
    const tokenEnd = start;
    while (start > 0 && !/[\s,[\]{}]/.test(text[start - 1])) start--;
    if (start === tokenEnd) break;
    if (text[start] === '!') return start;
    if (text[start] !== '&') break;
    end = start;
  }
  return node.range?.[0] ?? 0;
}

/** A node's children in the file's order: each pair's key then value, a list's items. */
function childrenOf(node: Node): Node[] {
  const out: Node[] = [];
  if (isMap(node) || isSeq(node)) {
    for (const item of node.items) {
      if (isPair(item)) {
        if (item.key && typeof item.key === 'object') out.push(item.key as Node);
        if (item.value && typeof item.value === 'object') out.push(item.value as Node);
      } else if (item && typeof item === 'object') out.push(item as Node);
    }
  }
  return out;
}

/** A plain `<<` key: a merge. A quoted one is the key "<<". */
function isMergeKey(key: unknown): boolean {
  return isScalar(key) && key.type === 'PLAIN' && key.value === '<<';
}

/** What a value is, in a few words, for a message. */
function kindOf(node: Node | null): string {
  if (!node) return 'nothing';
  if (isSeq(node)) return 'a list';
  if (isMap(node)) return 'a mapping';
  if (isScalar(node)) {
    if (typeof node.value === 'number') return 'a number';
    if (typeof node.value === 'boolean') return 'true or false';
    if (node.value === null) return 'null';
  }
  return 'text';
}

/** The text a value is written as on its line: from `offset` to the line's end or a comment, trimmed. */
function writtenFrom(text: string, offset: number): string {
  let end = text.indexOf('\n', offset);
  if (end === -1) end = text.length;
  const line = text.slice(offset, end);
  const comment = line.search(/\s#/);
  return (comment === -1 ? line : line.slice(0, comment)).trim();
}

/** A short example for a message, when the text fits on a line and holds no quote of the kind it goes in. */
function example(value: string, quote: string): string | null {
  return value.length > 0 && value.length <= 40 && !value.includes(quote) && !value.includes('\n') ? value : null;
}

/** Every node of a document, in the file's order (for finding the one a library error is about). */
function allNodes(root: Node | null): Node[] {
  const out: Node[] = [];
  const stack: Node[] = root ? [root] : [];
  while (stack.length > 0) {
    const node = stack.pop()!;
    out.push(node);
    const kids = childrenOf(node);
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  return out;
}

/** Where a document's flow lists, flow mappings and quoted values start, by their opening character, in order. */
type Openers = Map<string, number[]>;
const openersOf = new WeakMap<Document, Openers>();
function openers(text: string, doc: Document | null): Openers {
  if (!doc) return new Map();
  let found = openersOf.get(doc);
  if (!found) {
    const byChar: Openers = new Map();
    for (const node of allNodes(doc.contents)) {
      const start = node.range?.[0];
      if (start === undefined) continue;
      const ch = text[start];
      const opens =
        ((isSeq(node) || isMap(node)) && node.flow && (ch === '[' || ch === '{')) ||
        (isScalar(node) && (ch === '"' || ch === "'"));
      if (!opens) continue;
      const list = byChar.get(ch) ?? [];
      list.push(start);
      byChar.set(ch, list);
    }
    for (const list of byChar.values()) list.sort((a, b) => a - b);
    openersOf.set(doc, byChar);
    found = byChar;
  }
  return found;
}

/** The last place an `open` character starts a node before `pos`. A library error is placed by it, so each is found in log n, not by a walk of the file. */
function openerBefore(text: string, doc: Document | null, open: string, pos: number): number | undefined {
  const starts = openers(text, doc).get(open) ?? [];
  let low = 0;
  let high = starts.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (starts[mid] < pos) low = mid + 1;
    else high = mid;
  }
  return low > 0 ? starts[low - 1] : undefined;
}

/** The library's mistake, in our words, at our place. */
function libraryMistake(text: string, doc: Document | null, error: YAMLError): YamlMistake {
  const pos = error.pos[0];
  const sentence = error.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, '');
  // A [ or { still open when the file ends, whatever the code the library gives it.
  const unclosed = /^Flow (sequence|map) must end with a/.exec(sentence);
  if (unclosed) {
    const list = unclosed[1] === 'sequence';
    const open = list ? '[' : '{';
    const at = openerBefore(text, doc, open, Infinity) ?? pos;
    return new YamlMistake(
      at,
      `the ${open} on this line isn't closed before the file ends. End the ${list ? 'list' : 'mapping'} with ${list ? ']' : '}'}.`,
    );
  }
  // A tab in the indentation of the line the library stopped on is the mistake, whatever it
  // reports: inside a list item it gives "Unexpected scalar at node end" for one.
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
  const indent = /^[ \t]*/.exec(text.slice(lineStart, lineStart + 1024))![0];
  const tab = indent.indexOf('\t');
  if (tab !== -1 && pos >= lineStart + tab && !sentence.includes('Flow')) {
    return new YamlMistake(lineStart + tab, 'a tab indents this line. YAML indents with spaces.');
  }
  switch (error.code) {
    case 'TAB_AS_INDENT':
      return new YamlMistake(pos, 'a tab indents this line. YAML indents with spaces.');
    case 'BAD_INDENT': {
      const flow = /Flow (sequence|map)/.exec(sentence);
      if (flow) {
        const list = flow[1] === 'sequence';
        const open = list ? '[' : '{';
        // The collection that isn't closed: the last flow one that starts before here.
        const opener = openerBefore(text, doc, open, pos);
        // Nothing after it but space: the file ends with it open, and "before this line" would point at its own line.
        if (opener !== undefined && text.slice(pos).trim() === '') {
          return new YamlMistake(
            opener,
            `the ${open} on this line isn't closed before the file ends. End the ${list ? 'list' : 'mapping'} with ${list ? ']' : '}'}.`,
          );
        }
        const where = opener !== undefined ? ` on line ${positionAt(text, opener).line}` : '';
        return new YamlMistake(
          pos,
          `the ${open}${where} isn't closed. End the ${list ? 'list' : 'mapping'} with ${list ? ']' : '}'} before this line.`,
        );
      }
      return new YamlMistake(
        pos,
        "this key isn't lined up with the keys above it. The keys of one mapping start in the same column.",
      );
    }
    case 'BLOCK_AS_IMPLICIT_KEY': {
      const value = example(writtenFrom(text, pos), '"');
      const quoted = value ? `: "${value}"` : '';
      return new YamlMistake(
        pos,
        `": " here would start a key inside a value. If it's part of the text, put the text in quotes${quoted}. If it's a key, start it on a line of its own.`,
      );
    }
    case 'MULTILINE_IMPLICIT_KEY':
      return new YamlMistake(
        pos,
        "YAML can't read a key on this line. A key is followed by a colon and a space, such as radius: 4, on one line.",
      );
    case 'MISSING_CHAR': {
      const quote = /closing (["'])quote/.exec(sentence)?.[1];
      if (quote) {
        // The quoted value that runs to the end: its own place is the opening quote.
        const other = quote === '"' ? 'single' : 'double';
        return new YamlMistake(
          openerBefore(text, doc, quote, pos) ?? pos,
          `the ${quote} on this line isn't closed before the file ends. Close it, or if the ${quote} is part of the text, put the text in ${other} quotes.`,
        );
      }
      // In a list item, `radius:4`: what MULTILINE_IMPLICIT_KEY is elsewhere.
      if (sentence.startsWith('Implicit map keys need to be followed by map values')) {
        return new YamlMistake(
          pos,
          "YAML can't read a key on this line. A key is followed by a colon and a space, such as radius: 4, on one line.",
        );
      }
      // In a list item, a key out of line with the keys above it: what BAD_INDENT is elsewhere.
      if (sentence.startsWith('Sequence item without - indicator')) {
        const content = text.slice(lineStart + indent.length, lineStart + indent.length + 1024).split('\n')[0];
        if (!content.startsWith('-') && /^[^#\s][^#]*?:(\s|$)/.test(content)) {
          return new YamlMistake(
            lineStart + indent.length,
            "this key isn't lined up with the keys above it. The keys of one mapping start in the same column.",
          );
        }
      }
      break;
    }
    case 'UNEXPECTED_TOKEN': {
      if (sentence.includes('flow-seq-end')) return new YamlMistake(pos, 'this ] has nothing to close. Remove it.');
      if (sentence.includes('flow-map-end')) return new YamlMistake(pos, 'this } has nothing to close. Remove it.');
      // Text after a closing quote; the same report for other mistakes has no quote before it.
      if (sentence.includes('Unexpected scalar at node end') && /["']\s*$/.test(text.slice(lineStart, pos))) {
        return new YamlMistake(pos, "there's text after the closing quote. Put all of the value in the quotes.");
      }
      break;
    }
    case 'BAD_DQ_ESCAPE': {
      const escape = text.slice(pos, pos + 2);
      const open = text.lastIndexOf('"', pos);
      const close = text.indexOf('"', pos);
      const inner = open !== -1 && close !== -1 ? example(text.slice(open + 1, close), "'") : null;
      const instead = inner ? `use single quotes: '${inner}'` : 'put the text in single quotes';
      return new YamlMistake(
        pos,
        `${escape} isn't an escape in double quotes. For a backslash write \\\\, or ${instead}.`,
      );
    }
    case 'BAD_SCALAR_START': {
      const value = example(writtenFrom(text, pos), '"');
      return new YamlMistake(
        pos,
        `text can't start with ${text[pos]} in YAML. Put it in quotes${value ? `: "${value}"` : ''}.`,
      );
    }
    case 'KEY_OVER_1024_CHARS':
      return new YamlMistake(pos, 'a key can be at most 1,024 characters.');
    case 'NON_STRING_KEY': {
      // What the key is, past its tag and anchor: a list, a mapping, or a value its tag makes something else.
      const content = /^(?:[!&]\S*\s+)*(\S)/.exec(text.slice(pos))?.[1] ?? '';
      const tag = /^(?:&\S*\s+)*(!\S*)/.exec(text.slice(pos))?.[1] ?? null;
      const tagged = tag !== null;
      if (tag && !(tag.startsWith('!!') && `${TAG}${tag.slice(2)}` in TAGS)) {
        return new YamlMistake(
          pos + text.slice(pos).indexOf(tag),
          `the tag ${shown(tag)} isn't one Pathogen reads. Remove it, or use ${TAGS_READ}.`,
        );
      }
      if (content === '*') {
        const alias = /^(?:[!&]\S*\s+)*\*(\S+)/.exec(text.slice(pos))?.[1] ?? '';
        return new YamlMistake(
          pos,
          `this key is the alias *${shown(alias)}. In Pathogen keys are strings: write the key itself.`,
        );
      }
      if (content === '{') return new YamlMistake(pos, 'this key is a mapping. In Pathogen keys are strings.');
      if (content === '[' || content === '-' || !tagged)
        return new YamlMistake(pos, 'this key is a list. In Pathogen keys are strings.');
      return new YamlMistake(
        pos,
        "this key's tag makes it something other than a string. In Pathogen keys are strings: remove the tag.",
      );
    }
    case 'MULTIPLE_ANCHORS':
      return new YamlMistake(pos, 'this value has two anchors. Give it one.');
    case 'ALIAS_PROPS':
      return new YamlMistake(pos, "an alias can't have an anchor or a tag of its own.");
    case 'RESOURCE_EXHAUSTION':
      return depthMistake(pos);
    default:
      break;
  }
  return new YamlMistake(pos, `YAML can't read this: ${sentence.replace(/\.?$/, '.')}`);
}

function depthMistake(offset: number): YamlMistake {
  return new YamlMistake(
    offset,
    `this is nested more than ${YAML_MAX_DEPTH} deep. Flatten the data, or split it into files.`,
  );
}

/**
 * The `%YAML` lines at the top of the file, before its first document: 1.2 is
 * fine; 1.1 (note 134, answer 1) and any other version are mistakes. Also
 * whether there was one, for a file of directives with no document after.
 */
function directiveMistake(text: string): { mistake: YamlMistake | null; firstDirective: number | null } {
  let firstDirective: number | null = null;
  let yamlLine: number | null = null;
  let offset = 0;
  while (offset < text.length) {
    let end = text.indexOf('\n', offset);
    if (end === -1) end = text.length;
    const line = text.slice(offset, end).replace(/\r$/, '');
    if (line.startsWith('%')) {
      firstDirective ??= offset;
      const yaml = /^%YAML[ \t]+(\S+)/.exec(line);
      if (yaml && yamlLine !== null) {
        return {
          mistake: new YamlMistake(
            offset,
            `%YAML is written twice; the first is on line ${positionAt(text, yamlLine).line}. Remove one of them.`,
          ),
          firstDirective,
        };
      }
      if (yaml) yamlLine = offset;
      if (yaml?.[1] === '1.1') {
        return {
          mistake: new YamlMistake(
            offset,
            "%YAML 1.1 asks for YAML 1.1. Pathogen reads YAML 1.2: remove this line, and check the file's yes, no, on and off, numbers with a leading 0, and times such as 1:30.",
          ),
          firstDirective,
        };
      }
      if (yaml && yaml[1] !== '1.2') {
        return {
          mistake: new YamlMistake(
            offset,
            `%YAML ${shown(yaml[1])} isn't a version Pathogen reads. It reads YAML 1.2: remove this line.`,
          ),
          firstDirective,
        };
      }
    } else if (line.trim() !== '' && !line.trimStart().startsWith('#')) {
      break;
    }
    offset = end + 1;
  }
  return { mistake: null, firstDirective };
}

/**
 * Our checks on a parsed document, and each alias's anchor. Every mistake
 * found goes into `found`, so the earliest in the file can be given: a mapping's
 * keys are checked as it's reached, before the values inside it.
 */
function check(text: string, root: Node, found: YamlMistake[]): Map<Alias, Node> {
  const targetOf = new Map<Alias, Node>();
  const anchors = new Map<string, Node>();
  // Keys are read as strings, so a tag on one names a type its value no longer has: only that it's one of the seven is checked.
  const keys = new Set<unknown>();
  let aliasMissing = false;
  // Pre-order, in the file's order, with each container's depth. A mapping's keys are checked once
  // its values have been visited (`keysOf`), so an alias among them to an anchor inside it is known.
  const stack: { node: Node; depth: number; keysOf?: YAMLMap }[] = [
    { node: root, depth: isMap(root) || isSeq(root) ? 1 : 0 },
  ];
  while (stack.length > 0) {
    const { node, depth, keysOf } = stack.pop()!;
    if (keysOf) {
      checkKeys(text, keysOf, targetOf, found);
      continue;
    }
    if (isAlias(node)) {
      const target = anchors.get(node.source);
      if (!target) {
        // Pre-order is the file's order: a later one is never the earliest mistake, and a near
        // name for each would compare every alias with every anchor.
        if (aliasMissing) continue;
        aliasMissing = true;
        const near = [...anchors.keys()]
          .map((name) => ({ name, distance: levenshtein(name, node.source) }))
          .filter((c) => c.distance <= Math.max(1, Math.floor(node.source.length / 3)))
          .sort((a, b) => a.distance - b.distance)[0];
        const name = shown(node.source);
        found.push(
          new YamlMistake(
            node.range?.[0] ?? 0,
            near
              ? `*${name} names no anchor above this line. Did you mean *${shown(near.name)}?`
              : `*${name} names no anchor above this line. Set &${name} on a value before it.`,
          ),
        );
        continue;
      }
      targetOf.set(node, target);
      continue;
    }
    if ((isMap(node) || isSeq(node)) && depth > YAML_MAX_DEPTH) {
      // Its own place, not each level below it.
      found.push(depthMistake(node.range?.[0] ?? 0));
      continue;
    }
    if (node.tag === `${TAG}float` && isScalar(node) && !keys.has(node) && typeof node.value === 'string') {
      // YAML 1.2's !!float reads `3` and `"2"` (its core schema's pattern), but the library's
      // float tags want a `.` or an `e`, and leave a whole number as text: read it here.
      const written = node.value;
      if (YAML_12_FLOAT.test(written)) node.value = Number(written);
    }
    if (node.tag) {
      const rule = TAGS[node.tag];
      if (!rule) {
        found.push(
          new YamlMistake(
            tagOffset(text, node),
            `the tag ${shown(tagName(node.tag))} isn't one Pathogen reads. Remove it, or use ${TAGS_READ}.`,
          ),
        );
      } else if (!keys.has(node) && !rule.ok(node)) {
        const written = isScalar(node) ? shown(String(node.source ?? node.value)) : kindOf(node);
        found.push(new YamlMistake(tagOffset(text, node), `${tagName(node.tag)} can't read ${written} ${rule.want}.`));
      }
    }
    if (isScalar(node) && typeof node.value === 'number' && !Number.isFinite(node.value)) {
      const source = String(node.source ?? '');
      if (!Number.isNaN(node.value) && !WRITTEN_INFINITY.test(source)) {
        found.push(
          new YamlMistake(node.range?.[0] ?? 0, `the number ${shown(source)} is too large. For infinity, write .inf.`),
        );
      }
    }
    const anchor = (node as { anchor?: string }).anchor;
    if (anchor) anchors.set(anchor, node);
    if (isMap(node)) {
      for (const pair of node.items) keys.add(pair.key);
      stack.push({ node, depth, keysOf: node });
    }
    const kids = childrenOf(node);
    const next = depth + 1;
    for (let i = kids.length - 1; i >= 0; i--) {
      const kid = kids[i];
      stack.push({ node: kid, depth: isMap(kid) || isSeq(kid) ? next : depth });
    }
  }
  return targetOf;
}

/** A mapping's keys: each written once, and what each `<<` is given (a mapping, or a list of them). */
function checkKeys(text: string, map: YAMLMap, targetOf: Map<Alias, Node>, found: YamlMistake[]): void {
  const seen = new Map<string, number>();
  const resolve = (node: unknown): Node | null => {
    if (isAlias(node)) return targetOf.get(node) ?? null;
    return (node as Node | null) ?? null;
  };
  for (const pair of map.items) {
    if (isMergeKey(pair.key)) {
      const value = resolve(pair.value);
      const sources = isSeq(value) ? value.items.map(resolve) : [value];
      // An alias with no anchor is the alias check's to name, at its own place.
      const bad = sources.find((s) => s !== null && !isMap(s));
      const unresolved = (isSeq(value) ? value.items : [pair.value]).some((s) => isAlias(s) && !resolve(s));
      if (!unresolved && (bad !== undefined || value === null)) {
        found.push(
          new YamlMistake(
            (pair.key as Scalar).range?.[0] ?? 0,
            `<< copies the keys of a mapping, and this is ${kindOf(bad ?? null)}. Give it a mapping, an alias to one, or a list of them.`,
          ),
        );
      }
      continue;
    }
    const key = pair.key as Node | null;
    const name = isScalar(key)
      ? String(key.value ?? '')
      : isAlias(key)
        ? String((resolve(key) as Scalar | null)?.value ?? '')
        : '';
    const at = key?.range?.[0] ?? 0;
    const first = seen.get(name);
    if (first !== undefined) {
      found.push(
        new YamlMistake(
          at,
          `${name === '' ? 'an empty key' : shown(name)} is written twice in this mapping; the first is on line ${positionAt(text, first).line}. Remove one of them.`,
        ),
      );
      continue;
    }
    seen.set(name, at);
  }
}

/**
 * How many values aliases add, counted as if each were written out, and an
 * alias inside the value it names. Post-order, each node sized once.
 */
function checkAliases(root: Node, targetOf: Map<Alias, Node>): YamlMistake | null {
  const size = new Map<Node, number>();
  const open = new Set<Node>();
  let written = 0;
  const stack: Node[] = [root];
  while (stack.length > 0) {
    const node = stack[stack.length - 1];
    if (size.has(node)) {
      stack.pop();
      continue;
    }
    const target = isAlias(node) ? targetOf.get(node) : undefined;
    const children = isAlias(node) ? (target ? [target] : []) : childrenOf(node);
    if (!open.has(node)) {
      open.add(node);
      for (const child of children) {
        if (open.has(child)) {
          const alias = node as Alias;
          const name = shown(alias.source);
          return new YamlMistake(
            alias.range?.[0] ?? 0,
            `*${name} is inside the value &${name} names, so it would never end. Write out the values it needs instead.`,
          );
        }
      }
      // Last pushed is first walked: in reverse, so the first cycle found is the file's first.
      for (let i = children.length - 1; i >= 0; i--) if (!size.has(children[i])) stack.push(children[i]);
      continue;
    }
    stack.pop();
    open.delete(node);
    if (!isAlias(node)) written += 1;
    let total = isAlias(node) ? 0 : 1;
    for (const child of children) total += size.get(child) ?? 0;
    size.set(node, Math.min(total, Number.MAX_SAFE_INTEGER));
  }
  const added = (size.get(root) ?? 0) - written;
  if (added > YAML_MAX_ALIAS_VALUES) {
    return new YamlMistake(
      0,
      `its aliases add more than ${YAML_MAX_ALIAS_VALUES.toLocaleString('en-US')} values. Write the repeated values out, or split the file.`,
      true,
    );
  }
  return null;
}

/** A scalar's value as Pathogen holds it. */
function scalarValue(node: Scalar, intern: (text: string) => string): DataValue {
  const { value } = node;
  if (node.tag === `${TAG}str` && (value === null || value === undefined)) return '';
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return { type: 'BooleanValue', value: value ? 1 : 0 };
  if (typeof value === 'string') {
    // The library builds a string a piece at a time, which the engine keeps as a chain of pieces:
    // 20,000 short strings kept 30 MB where the JSON reader's kept 7, and a 5 MB string 168 MB.
    // A string up to 4 KB is copied once per file (shared where the file repeats it); reading one
    // character of a longer one makes the engine flatten it in place.
    if (value.length <= 4096) return intern(value);
    void value.charCodeAt(value.length - 1);
    return value;
  }
  if (typeof value === 'number') return value;
  // A tag outside the seven was refused before this: anything else is text as written.
  return String(node.source ?? '');
}

/**
 * The values, built from the checked nodes after their children (post-order),
 * each node once: an alias gives its anchor's value, so a value reached
 * through two aliases is one value.
 */
function build(root: Node, targetOf: Map<Alias, Node>): DataValue {
  const built = new Map<Node, DataValue>();
  // Each key and short string once, as a flat string of our own (scalarValue says why): a file
  // repeats its keys, and often its values.
  const interned = new Map<string, string>();
  const intern = (text: string): string => {
    let own = interned.get(text);
    if (own === undefined) {
      own = JSON.parse(JSON.stringify(text)) as string;
      interned.set(own, own);
    }
    return own;
  };
  const valueOf = (node: unknown): DataValue => {
    if (!node || typeof node !== 'object') return null;
    if (isAlias(node)) return built.get(targetOf.get(node)!) ?? null;
    return built.get(node as Node) ?? null;
  };
  const stack: { node: Node; ready: boolean }[] = [{ node: root, ready: false }];
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const { node } = top;
    if (built.has(node) || isAlias(node)) {
      stack.pop();
      continue;
    }
    if (!top.ready) {
      top.ready = true;
      const kids = childrenOf(node);
      for (let i = kids.length - 1; i >= 0; i--) if (!built.has(kids[i])) stack.push({ node: kids[i], ready: false });
      continue;
    }
    stack.pop();
    if (isScalar(node)) built.set(node, scalarValue(node, intern));
    else if (isSeq(node)) {
      const elements = node.items.map((item) => valueOf(item) as Value);
      built.set(node, { type: 'ArrayValue', elements } satisfies ArrayValue);
    } else if (isMap(node)) built.set(node, mapValue(node, valueOf, intern));
    else built.set(node, null);
  }
  return valueOf(root);
}

/**
 * A mapping's object. A merge's copied keys go where `<<` is, in the order of
 * its mappings, the first listed winning; a key written beside `<<` (before
 * or after it) gives its value. As the library's own converter orders them.
 */
function mapValue(map: YAMLMap, valueOf: (node: unknown) => DataValue, intern: (key: string) => string): ObjectValue {
  const own = new Map<string, DataValue>();
  for (const pair of map.items) {
    if (!isMergeKey(pair.key)) own.set(intern(keyOf(pair.key, valueOf)), valueOf(pair.value));
  }
  const properties = new Map<string, Value>();
  for (const pair of map.items) {
    if (isMergeKey(pair.key)) {
      const merged = valueOf(pair.value);
      const sources =
        merged && typeof merged === 'object' && merged.type === 'ArrayValue'
          ? (merged.elements as DataValue[])
          : [merged];
      for (const source of sources) {
        if (!source || typeof source !== 'object' || source.type !== 'ObjectValue') continue;
        for (const [key, value] of source.properties) {
          if (properties.has(key)) continue;
          properties.set(key, (own.has(key) ? own.get(key) : value) as Value);
        }
      }
      continue;
    }
    const key = intern(keyOf(pair.key, valueOf));
    if (!properties.has(key)) properties.set(key, own.get(key) as Value);
  }
  return { type: 'ObjectValue', properties };
}

/** A key as a string: as written (keys are strings in Pathogen). */
function keyOf(key: unknown, valueOf: (node: unknown) => DataValue): string {
  if (isScalar(key)) return String(key.value ?? '');
  if (isAlias(key)) {
    const value = valueOf(key);
    return value === null ? '' : typeof value === 'object' ? '' : String(value);
  }
  return '';
}

/** Read a YAML file's text: its value, or the first mistake in it. */
export function readYaml(text: string): YamlReadResult {
  try {
    return { ok: true, value: readValue(text) };
  } catch (caught) {
    if (!(caught instanceof YamlMistake)) throw caught;
    const { line, column } = positionAt(text, caught.offset);
    return {
      ok: false,
      message: caught.message,
      line,
      column,
      offset: caught.offset,
      ...(caught.wholeFile ? { wholeFile: true } : {}),
    };
  }
}

function readValue(text: string): DataValue {
  const { mistake: directive, firstDirective } = directiveMistake(text);
  const stream = parseAllDocuments(text, PARSE_OPTIONS) as unknown as Document[] & { errors?: YAMLError[] };
  const docs = [...stream];
  // The earliest of: the library's mistakes, a directive's, and a second document.
  const found: YamlMistake[] = [];
  for (const error of stream.errors ?? []) found.push(libraryMistake(text, null, error));
  for (const doc of docs) for (const error of doc.errors) found.push(libraryMistake(text, doc, error));
  if (directive) found.push(directive);
  const second = docs[1];
  if (second) {
    found.push(
      new YamlMistake(
        second.range?.[0] ?? 0,
        'a second document starts here. An import reads one: split the file in two.',
      ),
    );
  }
  if (found.length > 0) throw found.sort((a, b) => a.offset - b.offset)[0];
  if (docs.length === 0) {
    // A directive with no document after it: YAML's rule, and the test suite's.
    if (firstDirective !== null) {
      throw new YamlMistake(firstDirective, 'this line needs a document after it, started by ---.');
    }
    return null;
  }
  const root = docs[0].contents;
  if (!root) return null;
  const mistakes: YamlMistake[] = [];
  const targetOf = check(text, root, mistakes);
  const aliases = checkAliases(root, targetOf);
  if (aliases && !aliases.wholeFile) mistakes.push(aliases);
  if (mistakes.length > 0) throw mistakes.sort((a, b) => a.offset - b.offset)[0];
  if (aliases) throw aliases;
  return build(root, targetOf);
}
