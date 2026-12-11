// YAML's colours (YAML import, step 5; note 135, decision 8; mockups v1 1a):
// the tokenizer behind a CodeMirror StreamLanguage
// (playground/utils/cm-yaml-language.ts). Names are highlight tags, JSON's.
// A value is coloured by what YAML 1.2 reads it as (docs/data-import.md "YAML").

import { describe, expect, it } from 'vitest';

import { nextYamlToken, startYamlState, yamlIndent, yamlLanguage } from '../playground/utils/cm-yaml-language.js';

import type { YamlTokenState } from '../playground/utils/cm-yaml-language.js';

/** Each line's coloured tokens, `text:style`, spaces left out. */
function colours(text: string): string[][] {
  const state = startYamlState();
  return text.split('\n').map((line) => {
    const tokens: string[] = [];
    for (let pos = 0; pos < line.length;) {
      const { end, style } = nextYamlToken(line, pos, state);
      expect(end).toBeGreaterThan(pos);
      if (style !== null) tokens.push(`${line.slice(pos, end)}:${style}`);
      pos = end;
    }
    // A blank line is a call too, as CodeMirror's blankLine is: it can't move a block's state.
    if (line.length === 0) nextYamlToken(line, 0, state);
    return tokens;
  });
}

/** The state after `text`, for Enter's indentation. */
function stateAfter(text: string): YamlTokenState {
  const state = startYamlState();
  for (const line of text.split('\n')) {
    for (let pos = 0; pos < line.length;) pos = nextYamlToken(line, pos, state).end;
  }
  return state;
}

describe('YAML’s colours', () => {
  it('the mockup’s file (1a): comments, keys, numbers, strings, an anchor, list items, a merge and an alias', () => {
    const file =
      '# One entry for each gear. Shared sizes first.\ndefaults: &defaults\n  radius: 28\n  colour: "#1f2a44"\ngears:\n  - name: drive\n    x: 55\n  - name: idler\n    <<: *defaults\n';
    expect(colours(file)).toEqual([
      ['# One entry for each gear. Shared sizes first.:comment'],
      ['defaults:propertyName', '::punctuation', '&defaults:meta'],
      ['radius:propertyName', '::punctuation', '28:number'],
      ['colour:propertyName', '::punctuation', '"#1f2a44":string'],
      ['gears:propertyName', '::punctuation'],
      ['-:punctuation', 'name:propertyName', '::punctuation', 'drive:string'],
      ['x:propertyName', '::punctuation', '55:number'],
      ['-:punctuation', 'name:propertyName', '::punctuation', 'idler:string'],
      ['<<:meta', '::punctuation', '*defaults:meta'],
      [],
    ]);
  });

  it('a value whole, as YAML 1.2 reads it: the docs’ traps show in their colours', () => {
    const values = [
      ['12 apples', 'string'],
      ['NO', 'string'],
      ['yes', 'string'],
      ['02134', 'number'],
      ['1.10', 'number'],
      ['0x1F', 'number'],
      ['0o17', 'number'],
      ['+12', 'number'],
      ['6.02e23', 'number'],
      ['.inf', 'number'],
      ['-.inf', 'number'],
      ['.nan', 'number'],
      ['True', 'bool'],
      ['FALSE', 'bool'],
      ['tRUE', 'string'],
      ['~', 'null'],
      ['Null', 'null'],
      ['2026-12-05', 'string'],
      ['http://example.com/a:b', 'string'],
      ['red#comment', 'string'],
    ];
    for (const [value, style] of values) {
      expect(colours(`v: ${value}`)[0], value).toEqual(['v:propertyName', '::punctuation', `${value}:${style}`]);
    }
  });

  it('# after a space is a comment: an unquoted colour reads as one, and shows as one', () => {
    expect(colours('stroke: #1f2a44')[0]).toEqual(['stroke:propertyName', '::punctuation', '#1f2a44:comment']);
    expect(colours('title: Gear #2')[0]).toEqual(['title:propertyName', '::punctuation', 'Gear:string', '#2:comment']);
  });

  it('keys with spaces, quotes, or a key word; a quoted value', () => {
    expect(colours('Population (2020): 522250')[0]).toEqual([
      'Population (2020):propertyName',
      '::punctuation',
      '522250:number',
    ]);
    expect(colours("\"a b\": 'it''s'")[0]).toEqual(['"a b":propertyName', '::punctuation', "'it''s':string"]);
  });

  it('braces and brackets: keys after { and ,; each value to its , ] or }', () => {
    expect(colours('- { name: part, size: 4 }')[0]).toEqual([
      '-:punctuation',
      '{:brace',
      'name:propertyName',
      '::punctuation',
      'part:string',
      ',:punctuation',
      'size:propertyName',
      '::punctuation',
      '4:number',
      '}:brace',
    ]);
    expect(colours('sizes: [1, two, ~]')[0]).toEqual([
      'sizes:propertyName',
      '::punctuation',
      '[:squareBracket',
      '1:number',
      ',:punctuation',
      'two:string',
      ',:punctuation',
      '~:null',
      ']:squareBracket',
    ]);
  });

  it('a | or > block’s lines are text, blank ones too, to the first line not indented past its key', () => {
    const file = 'note: |\n  line one: not a key\n\n  # not a comment\nnext: 1';
    expect(colours(file)).toEqual([
      ['note:propertyName', '::punctuation', '|:punctuation'],
      ['  line one: not a key:string'],
      [],
      ['  # not a comment:string'],
      ['next:propertyName', '::punctuation', '1:number'],
    ]);
  });

  it('a block in a list item ends at the item’s next key, which is in line with its own', () => {
    const file = '- name: x\n  note: >-\n    folded\n  size: 4\n- |\n  text\n- b';
    expect(colours(file)).toEqual([
      ['-:punctuation', 'name:propertyName', '::punctuation', 'x:string'],
      ['note:propertyName', '::punctuation', '>-:punctuation'],
      ['    folded:string'],
      ['size:propertyName', '::punctuation', '4:number'],
      ['-:punctuation', '|:punctuation'],
      ['  text:string'],
      ['-:punctuation', 'b:string'],
    ]);
  });

  it('a %YAML line, --- and a tag are marks', () => {
    expect(colours('%YAML 1.1\n---\nsize: !!str 4')).toEqual([
      ['%YAML 1.1:meta'],
      ['---:meta'],
      ['size:propertyName', '::punctuation', '!!str:meta', '4:number'],
    ]);
  });
});

describe('YAML’s colours: the code review’s cases (note 140)', () => {
  it('a key inside braces stops at , [ ] { and }: nesting closes, and the lines after are block style again', () => {
    expect(colours('x: {a: [1, 2], b: 3}\n- item\nnote: |\n  text')).toEqual([
      [
        'x:propertyName',
        '::punctuation',
        '{:brace',
        'a:propertyName',
        '::punctuation',
        '[:squareBracket',
        '1:number',
        ',:punctuation',
        '2:number',
        ']:squareBracket',
        ',:punctuation',
        'b:propertyName',
        '::punctuation',
        '3:number',
        '}:brace',
      ],
      ['-:punctuation', 'item:string'],
      ['note:propertyName', '::punctuation', '|:punctuation'],
      ['  text:string'],
    ]);
    expect(colours('[x, {k: v}, y: z]')[0]).toEqual([
      '[:squareBracket',
      'x:string',
      ',:punctuation',
      '{:brace',
      'k:propertyName',
      '::punctuation',
      'v:string',
      '}:brace',
      ',:punctuation',
      'y:propertyName',
      '::punctuation',
      'z:string',
      ']:squareBracket',
    ]);
  });

  it('a # with no space before it belongs to the key; a key keeps its spaces', () => {
    expect(colours('a#b: 1')[0]).toEqual(['a#b:propertyName', '::punctuation', '1:number']);
    expect(colours('part a: 1 # note')[0]).toEqual([
      'part a:propertyName',
      '::punctuation',
      '1:number',
      '# note:comment',
    ]);
  });

  it('--- closes braces left open, so one unclosed { doesn’t colour the next document', () => {
    expect(colours('a: {b: 1\n---\n- c')).toEqual([
      ['a:propertyName', '::punctuation', '{:brace', 'b:propertyName', '::punctuation', '1:number'],
      ['---:meta'],
      ['-:punctuation', 'c:string'],
    ]);
  });

  it('reads a line once: a flow list near 20,000 characters costs about what a short one does, per character', () => {
    const tokensOf = (line: string): number => {
      const state = startYamlState();
      let count = 0;
      for (let pos = 0; pos < line.length; count++) pos = nextYamlToken(line, pos, state).end;
      return count;
    };
    const list = (n: number): string => `v: [${Array.from({ length: n }, (_, i) => `a${i}`).join(', ')}]`;
    const time = (line: string): number => {
      const start = performance.now();
      for (let i = 0; i < 5; i++) tokensOf(line);
      return (performance.now() - start) / 5;
    };
    const short = list(200);
    const long = list(3_000);
    // Just under the longest line that's highlighted at all (LONG_DATA_LINE, 20,000).
    expect(long.length).toBeGreaterThan(19_000);
    expect(long.length).toBeLessThanOrEqual(20_000);
    time(short);
    // Linear: 15× the text in well under 15² the time. (Each token read back over the line before: 836 ms.)
    expect(time(long)).toBeLessThan(Math.max(time(short), 0.5) * 15 * 8);
  });
});

describe('Enter in a YAML file', () => {
  it('keeps the last line’s indentation, and indents two more after a key with no value', () => {
    expect(yamlIndent(stateAfter('gears:'))).toBe(2);
    expect(yamlIndent(stateAfter('gears:  # every one'))).toBe(2);
    expect(yamlIndent(stateAfter('gears:\n  - name: drive'))).toBe(2);
    expect(yamlIndent(stateAfter('gears:\n  - name: drive\n    x: 55'))).toBe(4);
    expect(yamlIndent(stateAfter('size: 4'))).toBe(0);
  });
});

describe('the CodeMirror language', () => {
  it('is a StreamLanguage named yaml that moves the stream, with # for Toggle comment', () => {
    let spec: Parameters<Parameters<typeof yamlLanguage>[0]['StreamLanguage']['define']>[0] | null = null;
    yamlLanguage({
      StreamLanguage: {
        define: (s) => {
          spec = s;
          return {};
        },
      },
    });
    expect(spec!.name).toBe('yaml');
    expect(spec!.languageData).toEqual({ commentTokens: { line: '#' } });
    const state = spec!.startState();
    const stream = { string: 'radius: 28', pos: 0 };
    expect(spec!.token(stream, state)).toBe('propertyName');
    expect(stream.pos).toBe(6);
    const copy = spec!.copyState(state);
    expect(copy).toEqual(state);
    expect(copy).not.toBe(state);
  });
});
