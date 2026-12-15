import { TreeFragment } from '@lezer/common';
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight';
import { describe, expect, it } from 'vitest';

import { editorParser, highlightPathogen, highlightPathogenTokens, lezerParser } from '../src/highlight';
import { COLOURED_FUNCTION_NAMES, FUNCTION_NAME_TAG, functionNameKind, METHOD_NAME_TAG } from '../src/parser/highlight';

import type { HighlightToken } from '../src/highlight';
import type { Tree } from '@lezer/common';

function roundTrip(lines: HighlightToken[][]): string {
  return lines.map((ts) => ts.map((t) => t.text).join('')).join('\n');
}

function classesOf(lines: HighlightToken[][]): Map<string, string | null> {
  const map = new Map<string, string | null>();
  for (const line of lines) {
    for (const tok of line) {
      if (!map.has(tok.text)) map.set(tok.text, tok.cls);
    }
  }
  return map;
}

describe('highlightPathogenTokens', () => {
  it('round-trips the exact source text', () => {
    const source = [
      'define ViewBox(0, 0, 800, 1000);',
      '',
      'let rings = 5;',
      'let center = Point(400, 500);',
      '',
      'for i in 1..rings {',
      '  circle(center, 60 + i * 70).draw();',
      '}',
      '',
      '// the sun',
      'circle(center, 26).draw();',
    ].join('\n');
    expect(roundTrip(highlightPathogenTokens(source))).toBe(source);
  });

  it('returns one token array per source line', () => {
    const source = 'let a = 1;\nlet b = 2;\n\nlet c = 3;';
    const lines = highlightPathogenTokens(source);
    expect(lines).toHaveLength(4);
    expect(lines[2]).toEqual([]);
  });

  it('classifies keywords, numbers, and identifiers', () => {
    const lines = highlightPathogenTokens('let x = 10 + 2;');
    const classes = classesOf(lines);
    expect(classes.get('let')).toBe('kw');
    expect(classes.get('x')).toBe('id');
    expect(classes.get('10')).toBe('num');
    expect(classes.get('2')).toBe('num');
    // Anonymous literal tokens (=, +, ;) never appear as Lezer tree
    // nodes — they land in un-classed gap text, matching the shipped
    // highlightPathogen behavior.
    expect(classes.get('=')).toBeNull();
  });

  it('classifies comments and strings', () => {
    const lines = highlightPathogenTokens('// note\nlet s = "hi";');
    const classes = classesOf(lines);
    expect(classes.get('// note')).toBe('cm');
    expect(classes.get('"hi"')).toBe('str');
  });

  it('classifies the range operator and loop keywords', () => {
    const lines = highlightPathogenTokens('for i in 1..5 {\n}');
    const classes = classesOf(lines);
    expect(classes.get('for')).toBe('kw');
    expect(classes.get('in')).toBe('kw');
    expect(classes.get('..')).toBe('op');
  });

  it('classifies switch, case, where, default as keywords and ..< as an operator', () => {
    const source = 'switch (kind) {\n  case 0..<10 where kind > 1 { M 1 1 }\n  case "a", 20..30 { M 2 2 }\n  default { M 3 3 }\n}';
    const lines = highlightPathogenTokens(source);
    const classes = classesOf(lines);
    expect(classes.get('switch')).toBe('kw');
    expect(classes.get('case')).toBe('kw');
    expect(classes.get('where')).toBe('kw');
    expect(classes.get('default')).toBe('kw');
    expect(classes.get('..<')).toBe('op');
    expect(classes.get('..')).toBe('op');
    expect(classes.get('kind')).toBe('id');
    expect(classes.get('"a"')).toBe('str');
    expect(roundTrip(lines)).toBe(source);
  });

  it('classifies switch and case inside a text body', () => {
    const source = 'text(10, 30) {\n  switch (level) {\n    case 1, 2 { `Low` }\n    default { `High` }\n  }\n}';
    const lines = highlightPathogenTokens(source);
    const classes = classesOf(lines);
    expect(classes.get('switch')).toBe('kw');
    expect(classes.get('case')).toBe('kw');
    expect(classes.get('default')).toBe('kw');
    expect(classes.get('text')).toBe('kw');
    expect(roundTrip(lines)).toBe(source);
  });

  it('splits multi-line tokens across lines, keeping the class', () => {
    // A gap token containing a newline must not leak a '\n' into any
    // token's text.
    const source = 'let a = 1;\n\n\nlet b = 2;';
    const lines = highlightPathogenTokens(source);
    expect(lines).toHaveLength(4);
    for (const line of lines) {
      for (const tok of line) {
        expect(tok.text).not.toContain('\n');
      }
    }
    expect(roundTrip(lines)).toBe(source);
  });

  it('handles empty source', () => {
    expect(highlightPathogenTokens('')).toEqual([[]]);
    expect(roundTrip(highlightPathogenTokens(''))).toBe('');
  });

  it('round-trips syntactically invalid source', () => {
    const source = 'let = ;;; @@@ unclosed(';
    expect(roundTrip(highlightPathogenTokens(source))).toBe(source);
  });

  it('agrees with highlightPathogen HTML output', () => {
    const source = 'let x = 1;\n// c\ncircle(Point(0, 0), 5).draw();';
    const fromTokens = highlightPathogenTokens(source)
      .map((line) =>
        line
          .map((t) => {
            const esc = t.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            return t.cls ? `<span class="${t.cls}">${esc}</span>` : esc;
          })
          .join(''),
      )
      .join('\n');
    // Same text and classes; the flat form may merge adjacent
    // un-classed runs, so compare after stripping tags pairs down to
    // a canonical form: remove empty spans and compare rendered text +
    // class sequence.
    const stripText = (html: string): string => html.replace(/<[^>]+>/g, '');
    const classSeq = (html: string): string[] => [...html.matchAll(/<span class="(\w+)">/g)].map((m) => m[1]);
    const direct = highlightPathogen(source);
    expect(stripText(fromTokens)).toBe(stripText(direct));
    // Token-form may split one multi-line span into several; compare
    // deduplicated adjacent runs.
    const dedupe = (seq: string[]): string[] => seq.filter((c, i) => i === 0 || seq[i - 1] !== c);
    expect(dedupe(classSeq(fromTokens))).toEqual(dedupe(classSeq(direct)));
  });
});

// Function names (project-docs/modules-articles/verify/function-colour).
// One program holds every kind of name the colouring has to tell apart.
const NAMES = [
  'fn gear(teeth, size) {',
  '  let step = calc(360 / teeth);',
  '  return circle(size, step).offset(2).drawTo(teeth, size.width);',
  '}',
  'let pick = gear;',
  'let big = pick(12, 40);',
  'let centre = Point(1, 2);',
  "let ring = PathLayer('ring');",
  'let reach = (0..pick(3));',
  "layer('ring').apply {",
  '  M 0 0',
  '}',
].join('\n');

/** The offset of `token` inside the first `snippet` of NAMES. */
function offsetOf(snippet: string, token: string): number {
  const at = NAMES.indexOf(snippet);
  if (at < 0 || !snippet.includes(token)) throw new Error(`no ${token} in ${snippet}`);
  return at + snippet.indexOf(token);
}

/** The class highlightPathogenTokens gives the token at `offset` of NAMES. */
function listingClassAt(offset: number): string | null | undefined {
  let pos = 0;
  for (const line of highlightPathogenTokens(NAMES)) {
    for (const tok of line) {
      if (offset >= pos && offset < pos + tok.text.length) return tok.cls;
      pos += tok.text.length;
    }
    pos += 1; // the newline
  }
  return undefined;
}

// Each kind of name with what it is: [what, snippet, token, its colour, its class without one].
// The colour is 'fn' (a function's name), 'mt' (a method's name), or null (none of its own).
const NAME_CASES: [string, string, string, 'fn' | 'mt' | null, string][] = [
  ["an fn definition's name", 'fn gear(', 'gear', 'fn', 'id'],
  ['a parameter', 'fn gear(teeth', 'teeth', null, 'id'],
  ['a call of a built-in', 'circle(size', 'circle', 'fn', 'id'],
  ['a call through a variable', 'pick(12', 'pick', 'fn', 'id'],
  ['a constructor call', 'Point(1', 'Point', 'fn', 'id'],
  ["a call after a range's two dots", '..pick(3)', 'pick', 'fn', 'id'],
  ['a method call after a dot', '.offset(2)', 'offset', 'mt', 'id'],
  ['a second method call in the chain', '.drawTo(teeth', 'drawTo', 'mt', 'id'],
  ['a function read, not called', 'pick = gear;', 'gear', null, 'id'],
  ['an argument', 'circle(size', 'size', null, 'id'],
  ['a property read after a dot', 'size.width', 'width', null, 'id'],
  ['a variable declared by let', 'let step', 'step', null, 'id'],
  ['calc, a keyword', 'calc(360', 'calc', null, 'kw'],
  ['layer, a keyword', "layer('ring')", 'layer', null, 'kw'],
  ['a layer type', "PathLayer('ring')", 'PathLayer', null, 'tp'],
];

describe('function names in a listing (highlightPathogenTokens)', () => {
  it.each(NAME_CASES)('%s', (_what, snippet, token, colour, otherwise) => {
    expect(listingClassAt(offsetOf(snippet, token))).toBe(colour ?? otherwise);
  });

  it('wraps a called name in the fn class in the HTML', () => {
    expect(highlightPathogen('circle(4);')).toBe('<span class="fn">circle</span>(<span class="num">4</span>);');
    expect(highlightPathogen('let pick = circle;')).toContain('<span class="id">circle</span>');
  });
});

describe('function names in the editor (editorParser)', () => {
  // The tags the cases need, each under the listing's class for it. Keyed on the
  // library's own tag objects, as a host's highlight style has to be.
  const highlighter = tagHighlighter([
    { tag: FUNCTION_NAME_TAG, class: 'fn' },
    { tag: METHOD_NAME_TAG, class: 'mt' },
    { tag: tags.variableName, class: 'id' },
    { tag: tags.keyword, class: 'kw' },
    { tag: tags.typeName, class: 'tp' },
  ]);

  it('gives a function name and a method name the tags that say so', () => {
    expect(FUNCTION_NAME_TAG).toBe(tags.function(tags.variableName));
    expect(METHOD_NAME_TAG).toBe(tags.function(tags.propertyName));
  });

  function editorClassAt(tree: Tree, offset: number): string | null {
    let found: string | null = null;
    highlightTree(tree, highlighter, (from, to, classes) => {
      if (offset >= from && offset < to) found = classes;
    });
    return found;
  }

  it.each(NAME_CASES)('%s', (_what, snippet, token, colour, otherwise) => {
    const tree = editorParser.parse(NAMES);
    expect(editorClassAt(tree, offsetOf(snippet, token))).toBe(colour ?? otherwise);
  });

  /**
   * Every span of the tree with a function's or a method's colour, as `class:text`.
   * The spaces inside an fn definition are left out: FunctionDefinition's own tag
   * (function(definition(variableName)), older than this) reaches them, and a
   * colour on a space shows nothing.
   */
  function colouredSpans(tree: Tree, source: string): string[] {
    const spans: string[] = [];
    highlightTree(tree, highlighter, (from, to, classes) => {
      const text = source.slice(from, to);
      if ((classes === 'fn' || classes === 'mt') && text.trim() !== '') spans.push(`${classes}:${text}`);
    });
    return spans;
  }

  it('colours the whole name and nothing beside it', () => {
    expect(colouredSpans(editorParser.parse(NAMES), NAMES)).toEqual(['fn:gear', 'fn:circle', 'mt:offset', 'mt:drawTo', 'fn:pick', 'fn:Point', 'fn:pick']);
  });

  it('leaves the tree as it was for everything that walks it', () => {
    // The colour comes from an overlay: a walk still meets Identifier at a
    // called name, and never the overlay's own nodes.
    const names = new Set<string>();
    let calledName = '';
    editorParser.parse(NAMES).iterate({
      enter: (node) => {
        names.add(node.name);
        if (node.from === offsetOf('circle(size', 'circle')) calledName = node.name;
      },
    });
    expect(calledName).toBe('Identifier');
    expect(names.has('FunctionName')).toBe(false);
    expect(names.has('FunctionNames')).toBe(false);
  });

  it('keeps each name coloured after an edit, parsed again from the old tree', () => {
    const before = editorParser.parse(NAMES);
    // Type a line above everything, as an editor would: the old tree is reused.
    const added = 'let extra = star(5);\n';
    const after = added + NAMES;
    const fragments = TreeFragment.applyChanges(TreeFragment.addTree(before), [
      { fromA: 0, toA: 0, fromB: 0, toB: added.length },
    ]);
    const tree = editorParser.parse(after, fragments);
    expect(colouredSpans(tree, after)).toEqual(['fn:star', 'fn:gear', 'fn:circle', 'mt:offset', 'mt:drawTo', 'fn:pick', 'fn:Point', 'fn:pick']);
  });

  it('colours nothing in a program with no function names', () => {
    const source = 'let a = 1;\nlet b = a;';
    expect(colouredSpans(editorParser.parse(source), source)).toEqual([]);
  });

  it.each([
    ['an empty document', ''],
    ['a document of comments only', '// nothing here\n// yet\n'],
    ['a document that is one unfinished call', 'gear('],
  ])('parses %s without a name to lay over', (_label, source) => {
    expect(() => editorParser.parse(source)).not.toThrow();
    expect(colouredSpans(editorParser.parse(source), source).filter((span) => !span.endsWith(':gear'))).toEqual([]);
  });

  it.each([
    ['a method on a call’s result', 'let a = make().size();', ['fn:make', 'mt:size']],
    ['a method on an indexed element', 'let b = parts[0].offset(2);', ['mt:offset']],
    ['a method called with a block and no parentheses', 'let out = items.filter {|item| return keep(item); };', ['mt:filter', 'fn:keep']],
    ['calls inside a template', 'let t = `n ${count(3)} of ${list.size()}`;', ['fn:count', 'mt:size']],
    ['a lambda called, and passed without being called', 'let twice = (v) => v * 2;\nlet r = twice(4);\nlet m = items.map(twice);', ['fn:twice', 'mt:map']],
    // A path command's arguments are one token to the editor's grammar (the
    // path-args tokenizer reads them), so a call inside them takes no colour.
    ['a call in a path command’s arguments, which the grammar doesn’t look inside', 'M calc(x) polar(2)', []],
  ])('in the editor: %s', (_label, source, expected) => {
    expect(colouredSpans(editorParser.parse(source), source)).toEqual(expected);
  });

  it('still mounts the style grammar over every style block: in a layer, inside a function, and in a value', () => {
    // The overlay is mounted on the top node; the style grammar is mounted over
    // each StyleBody below it. One must not stop the other.
    const source = [
      'define PathLayer("ink") #{',
      '  stroke: #112233;',
      '}',
      'fn badge(size) {',
      '  let ring = #{',
      '    stroke-width: 2;',
      '    fill: none;',
      '  };',
      '  circle(0, 0, size);',
      '  return ring;',
      '}',
      'layer("ink").apply {',
      '  badge(12).translate(4, 4);',
      '}',
    ].join('\n');
    const tree = editorParser.parse(source);
    const properties: string[] = [];
    tree.iterate({
      enter: (node) => {
        if (node.name === 'PropertyName') properties.push(source.slice(node.from, node.to));
      },
    });
    expect(properties).toEqual(['stroke', 'stroke-width', 'fill']);
    expect(colouredSpans(tree, source)).toEqual(['fn:badge', 'fn:circle', 'fn:badge', 'mt:translate']);

    // And after an edit, parsed again from the old tree's fragments.
    const edited = source.replace('circle(0, 0, size);', 'circle(0, 0, size);\n  rect(0, 0, size, size);');
    const at = source.indexOf('circle(0, 0, size);') + 'circle(0, 0, size);'.length;
    const fragments = TreeFragment.applyChanges(TreeFragment.addTree(tree), [
      { fromA: at, toA: at, fromB: at, toB: at + (edited.length - source.length) },
    ]);
    const again = editorParser.parse(edited, fragments);
    const propertiesAgain: string[] = [];
    again.iterate({
      enter: (node) => {
        if (node.name === 'PropertyName') propertiesAgain.push(edited.slice(node.from, node.to));
      },
    });
    expect(propertiesAgain).toEqual(['stroke', 'stroke-width', 'fill']);
    expect(colouredSpans(again, edited)).toEqual(['fn:badge', 'fn:circle', 'fn:rect', 'fn:badge', 'mt:translate']);
  });
});

describe('functionNameKind', () => {
  function kindAt(snippet: string, token: string): string | null {
    const offset = offsetOf(snippet, token);
    let kind: string | null = null;
    lezerParser.parse(NAMES).iterate({
      enter: (node) => {
        if (node.name === 'Identifier' && node.from === offset) kind = functionNameKind(node.node);
      },
    });
    return kind;
  }

  it('tells a definition, a call and a method call apart', () => {
    expect(kindAt('fn gear(', 'gear')).toBe('definition');
    expect(kindAt('circle(size', 'circle')).toBe('call');
    expect(kindAt('Point(1', 'Point')).toBe('call');
    expect(kindAt('.offset(2)', 'offset')).toBe('method');
    expect(kindAt('.drawTo(teeth', 'drawTo')).toBe('method');
  });

  it('is null for a name that is only read, declared or passed', () => {
    expect(kindAt('fn gear(teeth', 'teeth')).toBeNull();
    expect(kindAt('pick = gear;', 'gear')).toBeNull();
    expect(kindAt('size.width', 'width')).toBeNull();
    expect(kindAt('let step', 'step')).toBeNull();
  });

  it('colours definitions, calls and method calls', () => {
    expect([...COLOURED_FUNCTION_NAMES].sort()).toEqual(['call', 'definition', 'method']);
  });
});

describe('switch expressions', () => {
  it('classifies the keywords of a switch expression on the right of let', () => {
    const lines = highlightPathogenTokens('let r = switch (k) {\n  case 1, 2 { 5 }\n  case 3..<7 { 8 }\n  default { 12 }\n};');
    const classes = classesOf(lines);
    expect(classes.get('switch')).toBe('kw');
    expect(classes.get('case')).toBe('kw');
    expect(classes.get('default')).toBe('kw');
    expect(classes.get('..<')).toBe('op');
    expect(roundTrip(lines)).toBe('let r = switch (k) {\n  case 1, 2 { 5 }\n  case 3..<7 { 8 }\n  default { 12 }\n};');
  });
});
