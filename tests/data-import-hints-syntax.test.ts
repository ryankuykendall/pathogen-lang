/**
 * Phase 3b, step 1a: the syntax of an import's `with` clause
 * (docs/data-import.md "Hints" and "A format in a module";
 * project-docs/modules/91-phase-3b-build-plan.md, decisions 3 and 4).
 *
 * `with { … }` and `with partsFormat` (or `formats.partsFormat`) parse after
 * an import's path, the AST keeps the clause's place and what it names, the
 * formatter keeps it, and the editors see a format's name as a use of its
 * import, never as a declaration. Reading the hints (readHints) is step 1c;
 * using them is step 2.
 */
import { describe, expect, it } from 'vitest';

import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { formatDocument } from '../src/language-services/formatter';
import { importCompletionContextAt, importSiteAt } from '../src/language-services/module-exports';
import { analyzeScopes } from '../src/language-services/scope-analysis';
import { lezerParser, parse } from '../src/parser';
import { bindingNodesAt } from '../src/parser/reserved-bindings';

import type { ImportDeclaration } from '../src/parser/ast';

function importsOf(source: string): ImportDeclaration[] {
  return parse(source).body.filter((s): s is ImportDeclaration => s.type === 'ImportDeclaration');
}

function formatted(source: string): string {
  const edits = formatDocument(new StringTextDocument(source));
  return edits.length === 0 ? source : edits[0].newText;
}

function diagnosticsOf(source: string): string[] {
  return getDiagnostics(new StringTextDocument(source)).map(
    (d) => `${d.range.start.line + 1}:${d.range.start.character + 1} ${d.message}`,
  );
}

/** Every name the tree declares, as the built-in-name and collision checks count them. */
function declaredNames(source: string): string[] {
  const names: string[] = [];
  const cursor = lezerParser.parse(source).cursor();
  do {
    for (const { node } of bindingNodesAt(cursor)) names.push(source.slice(node.from, node.to));
  } while (cursor.next());
  return names;
}

describe('the AST keeps the clause', () => {
  it('an object: where `with` is, and the object exactly', () => {
    const source = 'import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };';
    const [decl] = importsOf(source);
    expect(decl.defaultImport?.local).toBe('prices');
    expect(decl.hints).toMatchObject({ kind: 'object', loc: { line: 1, column: 40, offset: 39 } });
    if (decl.hints?.kind !== 'object') throw new Error('expected an object clause');
    expect(source.slice(decl.hints.objectFrom, decl.hints.objectTo)).toBe('{ delimiter: ";", decimal: "," }');
  });

  it('an object over several lines, with the column list the docs show', () => {
    const source = [
      'import cities from "./data/cities.csv" with {',
      '  columns: [',
      '    { key: "name", type: String },',
      '    { key: "population", type: Integer }',
      '  ]',
      '};',
    ].join('\n');
    const [decl] = importsOf(source);
    if (decl.hints?.kind !== 'object') throw new Error('expected an object clause');
    expect(source.slice(decl.hints.objectFrom, decl.hints.objectTo)).toBe(source.slice(source.indexOf('{'), -1));
  });

  it("a format's name", () => {
    const [decl] = importsOf('import parts from "./data/parts.csv" with partsFormat;');
    expect(decl.hints).toEqual({
      kind: 'format',
      loc: { line: 1, column: 38, offset: 37 },
      name: 'partsFormat',
      nameLoc: { line: 1, column: 43, offset: 42 },
    });
  });

  it("a format through a namespace import: the namespace's name and the member", () => {
    const [decl] = importsOf('import parts from "./data/parts.csv" with formats.partsFormat;');
    expect(decl.hints).toEqual({
      kind: 'format',
      loc: { line: 1, column: 38, offset: 37 },
      name: 'formats',
      nameLoc: { line: 1, column: 43, offset: 42 },
      member: 'partsFormat',
      memberLoc: { line: 1, column: 51, offset: 50 },
    });
  });

  it('an import without the clause has none', () => {
    expect(importsOf('import cities from "./data/cities.csv";')[0].hints).toBeUndefined();
  });

  it('the clause parses after braces and `* as` too: the loader says a module takes no hints, not the parser', () => {
    const [named, namespace] = importsOf(
      'import { gear } from "./gears.pathogen" with { skip: 1 };\nimport * as g from "./gears.pathogen" with partsFormat;',
    );
    expect(named.hints?.kind).toBe('object');
    expect(namespace.hints).toMatchObject({ kind: 'format', name: 'partsFormat' });
  });

  it('a hint that is not written out still parses: readHints gives its message, not the parser', () => {
    expect(importsOf('import x from "./a.csv" with { delimiter: d };')[0].hints?.kind).toBe('object');
    expect(importsOf('import x from "./a.csv" with { ...partsFormat, skip: 1 };')[0].hints?.kind).toBe('object');
  });

  it('`with` stays an ordinary name and the corner suffix, elsewhere', () => {
    expect(() => parse('let with = 2;\nlog(with);')).not.toThrow();
    expect(() => parse('M 0 0 L 10 0 with fillet(2) L 10 10;')).not.toThrow();
  });
});

describe('the formatter', () => {
  it('keeps an object as written, and tidies the rest of the import', () => {
    const source =
      'import   prices   from \'./data/prices.csv\'   with {delimiter: ";",  decimal: ","} ;\nlog(prices);\n';
    const expected = 'import prices from "./data/prices.csv" with {delimiter: ";",  decimal: ","};\nlog(prices);\n';
    expect(formatted(source)).toBe(expected);
    expect(formatted(expected)).toBe(expected);
  });

  it('keeps a column list one column per line, as the docs lay it out', () => {
    const source = [
      'import cities from "./data/cities.csv" with {',
      '  columns: [',
      '    { key: "name", type: String },',
      '    { key: "x", type: Number }',
      '  ]',
      '};',
      'log(cities);',
      '',
    ].join('\n');
    expect(formatted(source)).toBe(source);
  });

  it('keeps a comment inside the list', () => {
    const source = [
      'import cities from "./data/cities.csv" with {',
      '  columns: [',
      '    { key: "name", type: String }, // the city',
      '    { key: "x", type: Number }',
      '  ]',
      '};',
      'log(cities);',
      '',
    ].join('\n');
    expect(formatted(source)).toBe(source);
  });

  it("adds a missing `;` and keeps the clause (the formatter's lenient path)", () => {
    expect(formatted('import x from "./data/a.csv" with { skip: 1 }\nlog(x);\n')).toBe(
      'import x from "./data/a.csv" with { skip: 1 };\nlog(x);\n',
    );
    expect(formatted('import x from "./data/a.csv" with partsFormat\nlog(x);\n')).toBe(
      'import x from "./data/a.csv" with partsFormat;\nlog(x);\n',
    );
  });

  it("prints a format's name, with its namespace", () => {
    const source = 'import parts  from "./data/parts.csv"   with   formats.partsFormat;\nlog(parts);\n';
    const expected = 'import parts from "./data/parts.csv" with formats.partsFormat;\nlog(parts);\n';
    expect(formatted(source)).toBe(expected);
    expect(formatted('import parts from "./data/parts.csv" with partsFormat;\n')).toBe(
      'import parts from "./data/parts.csv" with partsFormat;\n',
    );
  });
});

describe("a format's name is a use of its import, never a declaration", () => {
  const formatFirst = [
    'import { partsFormat } from "./formats.pathogen";',
    'import parts from "./data/parts.csv" with partsFormat;',
    'log(parts);',
  ].join('\n');
  const formatLast = [
    'import parts from "./data/parts.csv" with partsFormat;',
    'import { partsFormat } from "./formats.pathogen";',
    'log(parts);',
  ].join('\n');

  it('scope analysis resolves it to the import, before or after it among the imports', () => {
    for (const source of [formatFirst, formatLast]) {
      const info = analyzeScopes(new StringTextDocument(source));
      const uses = info.references.filter((r) => r.name === 'partsFormat');
      expect(uses).toHaveLength(1);
      expect(uses[0].declaration?.kind).toBe('import');
      expect(uses[0].declaration?.importFrom).toEqual({ path: './formats.pathogen', name: 'partsFormat' });
    }
  });

  it('through a namespace import, the use is of the namespace', () => {
    const source = [
      'import * as formats from "./formats.pathogen";',
      'import parts from "./data/parts.csv" with formats.partsFormat;',
      'log(parts);',
    ].join('\n');
    const uses = analyzeScopes(new StringTextDocument(source)).references.filter((r) => r.name === 'formats');
    expect(uses).toHaveLength(1);
    expect(uses[0].declaration?.importFrom).toEqual({ path: './formats.pathogen' });
  });

  it('the built-in-name and collision checks count it as no declaration', () => {
    expect(declaredNames(formatFirst)).toEqual(['partsFormat', 'parts']);
  });

  it('no rule calls it imported or declared twice: the only message is the missing project folder', () => {
    for (const source of [formatFirst, formatLast]) {
      const messages = diagnosticsOf(source);
      expect(messages.filter((m) => m.includes('partsFormat'))).toEqual([]);
      expect(messages.every((m) => m.includes('no project folder'))).toBe(true);
    }
  });

  it("a name inside `with { … }` isn't walked as code: no undefined-variable message on top of readHints'", () => {
    const messages = diagnosticsOf('import x from "./data/a.csv" with { delimiter: sep };\nlog(x);');
    expect(messages.filter((m) => m.includes('sep'))).toEqual([]);
  });
});

describe("the import helpers the editors use don't mistake the clause for the import's own parts", () => {
  const at = (
    source: string,
    marker: string,
  ): { tree: ReturnType<typeof lezerParser.parse>; offset: number; text: string } => {
    const offset = source.indexOf(marker);
    const text = source.replace(marker, '');
    return { tree: lezerParser.parse(text), offset, text };
  };

  it('completion offers no path or names inside the clause: in a hint string, after `with`, or in a list over several lines', () => {
    for (const source of [
      'import x from "./data/a.csv" with { delimiter: "|‸" };',
      'import x from "./data/a.csv" with ‸{ skip: 1 };',
      'import x from "./data/a.csv" with {\n  columns: [\n    { key: "na‸me", type: String }\n  ]\n};',
      'import x from "./data/a.csv" with parts‸Format;',
    ]) {
      const { tree, offset, text } = at(source, '‸');
      expect(importCompletionContextAt(tree, text, offset)).toBeNull();
    }
  });

  it('the path is still the path, with the clause after it', () => {
    const { tree, offset, text } = at('import x from "./data/a‸.csv" with { skip: 1 };', '‸');
    expect(importCompletionContextAt(tree, text, offset)).toEqual({
      kind: 'path',
      typed: './data/a',
      from: 15,
      data: true,
    });
  });

  it("a format's name isn't an imported name to the import-site helper: scope analysis answers for it", () => {
    const { tree, offset, text } = at('import p from "./data/p.csv" with parts‸Format;', '‸');
    expect(importSiteAt(tree, text, offset)).toBeNull();
  });
});
