// The YAML reader (src/data/yaml-reader.ts; docs/data-import.md "YAML";
// yaml-import-drafts/messages.md, approved 2026-12-06). Every value the docs
// promise, every message word for word at its place, the limits, and the
// library's own converter as a second opinion on the values.
import { describe, expect, it } from 'vitest';
import { parseDocument } from 'yaml';

import { readYaml, YAML_MAX_ALIAS_VALUES, YAML_MAX_DEPTH } from '../src/data/yaml-reader';

/** A data value as plain JavaScript: objects with their keys in order, true and false as booleans. */
function plain(data: unknown): unknown {
  if (data && typeof data === 'object') {
    const v = data as { type?: string; elements?: unknown[]; properties?: Map<string, unknown>; value?: number };
    if (v.type === 'ArrayValue') return v.elements!.map(plain);
    if (v.type === 'ObjectValue') return Object.fromEntries([...v.properties!].map(([k, x]) => [k, plain(x)]));
    if (v.type === 'BooleanValue') return v.value === 1;
  }
  return data;
}

function value(text: string): unknown {
  const result = readYaml(text);
  if (!result.ok) throw new Error(`expected a value, got ${result.line}:${result.column} ${result.message}`);
  return plain(result.value);
}

function mistake(text: string): { at: string; message: string; wholeFile?: boolean } {
  const result = readYaml(text);
  if (result.ok) throw new Error(`expected a mistake, got ${JSON.stringify(plain(result.value))}`);
  return {
    at: `${result.line}:${result.column}`,
    message: result.message,
    ...(result.wholeFile ? { wholeFile: true } : {}),
  };
}

/** The keys of an object value, in order, as the value holds them (a plain object would put "2" first). */
function keysOf(text: string, ...path: (string | number)[]): string[] {
  const result = readYaml(text);
  if (!result.ok) throw new Error(result.message);
  let v = result.value as unknown as { elements?: unknown[]; properties?: Map<string, unknown> };
  for (const step of path) v = (typeof step === 'number' ? v.elements![step] : v.properties!.get(step)) as typeof v;
  return [...v.properties!.keys()];
}

describe('the docs\u2019 YAML section, word for word', () => {
  it('the gears example gives the array gears.json gives', () => {
    const gears = `# One entry for each gear.
- name: drive
  x: 55
  y: 50
  radius: 40
  teeth: 12
- name: idler
  x: 150
  y: 50
  radius: 28
  teeth: 8
`;
    expect(value(gears)).toEqual([
      { name: 'drive', x: 55, y: 50, radius: 40, teeth: 12 },
      { name: 'idler', x: 150, y: 50, radius: 28, teeth: 8 },
    ]);
  });

  it('the table: mappings in file order, sequences, numbers, infinities, booleans, nulls, strings', () => {
    expect(keysOf('b: 1\na: 2\n"2": 3\n')).toEqual(['b', 'a', '2']);
    expect(value('[1, two]\n')).toEqual([1, 'two']);
    expect(value('a: 12\nb: -3\nc: +12\nd: 1.5\ne: 6.02e23\nf: 0x1F\ng: 0o17\n')).toEqual({
      a: 12,
      b: -3,
      c: 12,
      d: 1.5,
      e: 6.02e23,
      f: 31,
      g: 15,
    });
    expect(value('a: .inf\nb: -.inf\nc: .nan\n')).toEqual({ a: Infinity, b: -Infinity, c: NaN });
    expect(value('a: true\nb: True\nc: TRUE\nd: false\ne: False\nf: FALSE\ng: tRUE\n')).toEqual({
      a: true,
      b: true,
      c: true,
      d: false,
      e: false,
      f: false,
      g: 'tRUE',
    });
    expect(value('a: null\nb: Null\nc: NULL\nd: ~\ne:\nf: nULL\n')).toEqual({
      a: null,
      b: null,
      c: null,
      d: null,
      e: null,
      f: 'nULL',
    });
    expect(value('a: "12"\nb: plain text\nc: \'single\'\n')).toEqual({ a: '12', b: 'plain text', c: 'single' });
  });

  it('a | block keeps line breaks, a > block joins lines with spaces', () => {
    expect(value('a: |\n  one\n  two\nb: >\n  one\n  two\n')).toEqual({ a: 'one\ntwo\n', b: 'one two\n' });
  });

  it('comments: # at a line\u2019s start or after a space; with no space before it, # is text', () => {
    expect(value('# a comment\ncolour: red#comment\nwidth: 2 # two\n')).toEqual({ colour: 'red#comment', width: 2 });
  });

  it('indentation: a list may start at its key\u2019s column; any number of spaces, lined up', () => {
    expect(value('items:\n- a\n- b\n')).toEqual({ items: ['a', 'b'] });
    expect(value('a:\n    b: 1\n    c: 2\n')).toEqual({ a: { b: 1, c: 2 } });
  });

  it('the traps of text without quotes, as the docs list them', () => {
    expect(value('stroke: #1f2a44\nfill: "#1f2a44"\n')).toEqual({ stroke: null, fill: '#1f2a44' });
    expect(value('title: Gear #2\n')).toEqual({ title: 'Gear' });
    expect(value('zip: 02134\ntime: 0930\nquoted: "02134"\n')).toEqual({ zip: 2134, time: 930, quoted: '02134' });
    expect(value('n: "12"\n')).toEqual({ n: '12' });
    expect(value('version: 1.10\nquoted: "1.10"\n')).toEqual({ version: 1.1, quoted: '1.10' });
    expect(value('sizes:\n  -1\n  -2\nitems:\n  - -1\n')).toEqual({ sizes: '-1 -2', items: [-1] });
    expect(value('handle: &gears\nquoted: "&gears"\n')).toEqual({ handle: null, quoted: '&gears' });
    expect(value('day: 2026-12-05\n')).toEqual({ day: '2026-12-05' });
  });

  it('YAML 1.2: yes, no, on and off are strings, and 0755 is 755', () => {
    expect(value('country: NO\na: yes\nb: on\nc: off\nmode: 0755\noctal: 0o755\n')).toEqual({
      country: 'NO',
      a: 'yes',
      b: 'on',
      c: 'off',
      mode: 755,
      octal: 493,
    });
  });

  it('keys are strings, read as written', () => {
    expect(value('1: one\ntrue: x\nnull: y\n')).toEqual({ '1': 'one', true: 'x', null: 'y' });
  });

  it('sharing values: the shop example, merged keys where << is', () => {
    const shop = `defaults: &defaults
  radius: 20
  teeth: 10
gears:
  - name: drive
    <<: *defaults
    teeth: 12
  - name: idler
    <<: *defaults
`;
    expect(value(shop)).toEqual({
      defaults: { radius: 20, teeth: 10 },
      gears: [
        { name: 'drive', radius: 20, teeth: 12 },
        { name: 'idler', radius: 20, teeth: 10 },
      ],
    });
    expect(keysOf(shop, 'gears', 0)).toEqual(['name', 'radius', 'teeth']);
  });

  it('a key beside << wins, before or after it, and keeps the copied key\u2019s place, as the library orders it', () => {
    expect(value('x:\n  <<: {a: 1, b: 2}\n  a: 9\n')).toEqual({ x: { a: 9, b: 2 } });
    expect(keysOf('x:\n  <<: {a: 1, b: 2}\n  a: 9\n', 'x')).toEqual(['a', 'b']);
    expect(value('x:\n  a: 9\n  <<: {a: 1, b: 2}\n')).toEqual({ x: { a: 9, b: 2 } });
  });

  it('<< with a list: the first listed wins', () => {
    expect(value('a: &a { r: 1, t: 1 }\nb: &b { r: 2, x: 2 }\nc:\n  <<: [*a, *b]\n').c).toEqual({ r: 1, t: 1, x: 2 });
  });

  it('a quoted "<<" is a key like any other', () => {
    expect(value('"<<": 1\n')).toEqual({ '<<': 1 });
  });

  it('one value: a --- at the top is fine; empty, comments only and --- only are null', () => {
    expect(value('---\na: 1\n')).toEqual({ a: 1 });
    expect(value('')).toBeNull();
    expect(value('# only a comment\n')).toBeNull();
    expect(value('---\n')).toBeNull();
    expect(value('%YAML 1.2\n---\na: yes\n')).toEqual({ a: 'yes' });
  });

  it('the seven tags read a value as they say', () => {
    expect(
      value('a: !!str 12\nb: !!int "12"\nc: !!float 1.5\nd: !!bool true\ne: !!null ~\nf: !!seq [1]\ng: !!map {k: 1}\n'),
    ).toEqual({
      a: '12',
      b: 12,
      c: 1.5,
      d: true,
      e: null,
      f: [1],
      g: { k: 1 },
    });
  });

  it('!!float reads any number YAML 1.2 writes as one, whole numbers too (the library alone wants a . or an e)', () => {
    expect(
      value(
        'a: !!float 3\nb: !!float "2"\nc: !!float -7\nd: !!float +4.\ne: !!float .5\nf: !!float 1e3\ng: !!float .inf\n',
      ),
    ).toEqual({ a: 3, b: 2, c: -7, d: 4, e: 0.5, f: 1000, g: Infinity });
    // Not numbers by YAML 1.2's rule: hex, a leading point with nothing after it, text.
    expect(mistake('d: !!float 0x10\n')).toMatchObject({ message: "!!float can't read 0x10 as a number." });
    expect(mistake('d: !!float .\n')).toMatchObject({ message: "!!float can't read . as a number." });
  });

  it('a !!float read as a number is the same number through an alias and a merge; on a key it is a mistake, as !!int is', () => {
    expect(value('a: &x !!float 3\nb: *x\nc: [*x]\nm: &m {k: !!float 4}\nn: {<<: *m}\n')).toEqual({
      a: 3,
      b: 3,
      c: [3],
      m: { k: 4 },
      n: { k: 4 },
    });
    expect(mistake('!!float 3: v\n').message).toBe(mistake('!!int 1: one\n').message);
  });

  it('a !!float too large to hold is the same mistake as an untagged one', () => {
    const tooLarge = mistake('a: 1e999\n').message;
    expect(tooLarge).toMatch(/too large/);
    expect(mistake('a: !!float 1e999\n').message).toBe(tooLarge);
    expect(mistake(`a: !!float 1${'0'.repeat(400)}\n`).message).toMatch(/too large/);
  });

  it('!!str on an empty value is the empty string; a tag on a key is one of the seven, and the key is still a string', () => {
    expect(value('a: !!str\nb: !!null\n')).toEqual({ a: '', b: null });
    expect(value('!!str 1: one\n!!null : two\n')).toEqual({ '1': 'one', '': 'two' });
    expect(mistake('!!int 1: one\n')).toEqual({
      at: '1:1',
      message: "this key's tag makes it something other than a string. In Pathogen keys are strings: remove the tag.",
    });
    expect(mistake('!Ref k: v\n').message).toMatch(/^the tag !Ref isn't one Pathogen reads/);
  });

  it('an unknown directive is ignored, as YAML says; a byte order mark and CRLF lines read as any file\u2019s', () => {
    expect(value('%FOO bar\n---\na: 1\n')).toEqual({ a: 1 });
    expect(value(`${String.fromCharCode(0xfeff)}a: 1\n`)).toEqual({ a: 1 });
    expect(value('a: 1\r\nb: [2, 3]\r\n')).toEqual({ a: 1, b: [2, 3] });
  });

  it('a number too long to hold exactly reads as the nearest, as in a JSON file', () => {
    expect(value('a: 9007199254740993\n')).toEqual({ a: 9007199254740992 });
  });
});

describe('a value reached through two aliases is built once', () => {
  it('the same object, not a copy', () => {
    const result = readYaml('base: &b {r: 1}\none: *b\ntwo: *b\n');
    expect(result.ok).toBe(true);
    const props = (result as { value: { properties: Map<string, unknown> } }).value.properties;
    expect(props.get('one')).toBe(props.get('base'));
    expect(props.get('two')).toBe(props.get('base'));
  });

  it('an anchor defined twice: each alias takes the one before it', () => {
    expect(value('x: &a 1\ny: *a\nz: &a [1, 2]\nw: *a\n')).toEqual({ x: 1, y: 1, z: [1, 2], w: [1, 2] });
  });
});

describe('the messages, word for word, at their places', () => {
  // One case for each sentence the reader tells apart: a library update that rewords one fails here.
  const cases: [string, string, string, string][] = [
    ['a tab for indentation', 'gear:\n\tradius: 4\n', '2:1', 'a tab indents this line. YAML indents with spaces.'],
    [
      'a key out of line',
      'gear:\n  radius: 4\n teeth: 8\n',
      '3:1',
      "this key isn't lined up with the keys above it. The keys of one mapping start in the same column.",
    ],
    [
      'a [ never closed',
      'sizes: [1, 2, 3\nwidth: 2\n',
      '2:1',
      "the [ on line 1 isn't closed. End the list with ] before this line.",
    ],
    [
      'a { never closed',
      'gear: { radius: 4, teeth: 8\nwidth: 2\n',
      '2:1',
      "the { on line 1 isn't closed. End the mapping with } before this line.",
    ],
    [
      '": " inside a value',
      'title: Gears: a study\n',
      '1:8',
      '": " here would start a key inside a value. If it\'s part of the text, put the text in quotes: "Gears: a study". If it\'s a key, start it on a line of its own.',
    ],
    [
      'no space after a colon',
      'gear:\n  radius:4\n  teeth: 8\n',
      '2:3',
      "YAML can't read a key on this line. A key is followed by a colon and a space, such as radius: 4, on one line.",
    ],
    [
      'a key written twice',
      'radius: 4\nteeth: 8\nradius: 5\n',
      '3:1',
      'radius is written twice in this mapping; the first is on line 1. Remove one of them.',
    ],
    [
      'a " never closed',
      'title: "Gears\nwidth: 2\n',
      '1:8',
      'the " on this line isn\'t closed before the file ends. Close it, or if the " is part of the text, put the text in single quotes.',
    ],
    [
      "a ' never closed",
      "title: 'Gears\nwidth: 2\n",
      '1:8',
      "the ' on this line isn't closed before the file ends. Close it, or if the ' is part of the text, put the text in double quotes.",
    ],
    [
      'text after a closing quote',
      'title: "Gears" and more\n',
      '1:16',
      "there's text after the closing quote. Put all of the value in the quotes.",
    ],
    ['a ] too many', 'sizes: [1, 2]]\n', '1:14', 'this ] has nothing to close. Remove it.'],
    ['a } too many', 'gear: {a: 1}}\n', '1:13', 'this } has nothing to close. Remove it.'],
    [
      'an escape that isn\u2019t one',
      'path: "C:\\data"\n',
      '1:10',
      "\\d isn't an escape in double quotes. For a backslash write \\\\, or use single quotes: 'C:\\data'.",
    ],
    [
      'a value starting with @',
      'handle: @gears\n',
      '1:9',
      'text can\'t start with @ in YAML. Put it in quotes: "@gears".',
    ],
    ['a value starting with `', 'cmd: `run`\n', '1:6', 'text can\'t start with ` in YAML. Put it in quotes: "`run`".'],
    ['a key over 1,024 characters', `${'k'.repeat(1100)}: 1\n`, '1:1', 'a key can be at most 1,024 characters.'],
    ['a list as a key', '? [1, 2]\n: pair\n', '1:3', 'this key is a list. In Pathogen keys are strings.'],
    ['a mapping as a key', '{ a: 1 }: pair\n', '1:1', 'this key is a mapping. In Pathogen keys are strings.'],
    ['two anchors', 'a: &x &y 1\n', '1:7', 'this value has two anchors. Give it one.'],
    ['an alias with an anchor', 'a: &x 1\nb: &y *x\n', '2:7', "an alias can't have an anchor or a tag of its own."],
    [
      'a tag Pathogen doesn\u2019t read',
      'a: !Ref thing\n',
      '1:4',
      "the tag !Ref isn't one Pathogen reads. Remove it, or use !!str, !!int, !!float, !!bool, !!null, !!seq or !!map.",
    ],
    [
      '!!binary, which the library reads under 1.2',
      'a: !!binary aGk=\n',
      '1:4',
      "the tag !!binary isn't one Pathogen reads. Remove it, or use !!str, !!int, !!float, !!bool, !!null, !!seq or !!map.",
    ],
    [
      'a tag behind an anchor',
      'a: &x !!set { y }\n',
      '1:7',
      "the tag !!set isn't one Pathogen reads. Remove it, or use !!str, !!int, !!float, !!bool, !!null, !!seq or !!map.",
    ],
    ['!!float that can\u2019t read its value', 'd: !!float abc\n', '1:4', "!!float can't read abc as a number."],
    ['!!int that can\u2019t read its value', 'd: !!int abc\n', '1:4', "!!int can't read abc as a whole number."],
    // Inside a list item the library reports these three with other codes (found running the docs'
    // Errors rows through the CLI, step 2): the same words as elsewhere.
    [
      'a tab indenting a list item’s key',
      '- name: drive\n  x: 55\n\tradius: 40\n',
      '3:1',
      'a tab indents this line. YAML indents with spaces.',
    ],
    [
      'a list item’s key out of line',
      '- name: drive\n  x: 55\n radius: 40\n',
      '3:2',
      "this key isn't lined up with the keys above it. The keys of one mapping start in the same column.",
    ],
    [
      'no space after a list item’s key',
      '- name: drive\n  radius:4\n',
      '2:3',
      "YAML can't read a key on this line. A key is followed by a colon and a space, such as radius: 4, on one line.",
    ],
    ['!!seq on text', 'a: !!seq gears\n', '1:4', "!!seq can't read gears as a list."],
    ['!!map on a list', 'a: !!map [1, 2]\n', '1:4', "!!map can't read a list as a mapping."],
    ['!!str on a list', 'a: !!str [1]\n', '1:4', "!!str can't read a list as text."],
    [
      '<< given nothing',
      'gear:\n  <<:\n  r: 1\n',
      '2:3',
      '<< copies the keys of a mapping, and this is null. Give it a mapping, an alias to one, or a list of them.',
    ],
    ['!!bool that can\u2019t read its value', 'd: !!bool yes\n', '1:4', "!!bool can't read yes as true or false."],
    ['!!seq on a scalar', 'd: !!seq x\n', '1:4', "!!seq can't read x as a list."],
    [
      '%YAML 1.1',
      '%YAML 1.1\n---\nflag: yes\n',
      '1:1',
      "%YAML 1.1 asks for YAML 1.1. Pathogen reads YAML 1.2: remove this line, and check the file's yes, no, on and off, numbers with a leading 0, and times such as 1:30.",
    ],
    [
      '%YAML written twice',
      '%YAML 1.2\n%YAML 1.2\n---\na: 1\n',
      '2:1',
      '%YAML is written twice; the first is on line 1. Remove one of them.',
    ],
    [
      'an empty key written twice',
      ': a\n: b\n',
      '2:1',
      'an empty key is written twice in this mapping; the first is on line 1. Remove one of them.',
    ],
    [
      '%YAML 1.3',
      '%YAML 1.3\n---\na: 1\n',
      '1:1',
      "%YAML 1.3 isn't a version Pathogen reads. It reads YAML 1.2: remove this line.",
    ],
    ['a directive with no document', '%YAML 1.2\n', '1:1', 'this line needs a document after it, started by ---.'],
    [
      'a second document',
      'a: 1\n---\nb: 2\n',
      '2:1',
      'a second document starts here. An import reads one: split the file in two.',
    ],
    [
      'a second, empty document',
      'a: 1\n---\n',
      '2:1',
      'a second document starts here. An import reads one: split the file in two.',
    ],
    [
      'a second document after ...',
      'a: 1\n...\nb: 2\n',
      '3:1',
      'a second document starts here. An import reads one: split the file in two.',
    ],
    [
      'an alias with no anchor',
      'b: *defaults\n',
      '1:4',
      '*defaults names no anchor above this line. Set &defaults on a value before it.',
    ],
    [
      'an alias with a near anchor',
      'base: &defaults {r: 1}\nb: *defualts\n',
      '2:4',
      '*defualts names no anchor above this line. Did you mean *defaults?',
    ],
    [
      'an alias before its anchor',
      'b: *a\na: &a 1\n',
      '1:4',
      '*a names no anchor above this line. Set &a on a value before it.',
    ],
    [
      'an alias inside the value it names',
      'a: &a [1, *a]\n',
      '1:11',
      '*a is inside the value &a names, so it would never end. Write out the values it needs instead.',
    ],
    ['a number too large', 'a: 1e400\n', '1:4', 'the number 1e400 is too large. For infinity, write .inf.'],
    [
      'nested 101 deep',
      `${'['.repeat(101)}${']'.repeat(101)}\n`,
      '1:101',
      'this is nested more than 100 deep. Flatten the data, or split it into files.',
    ],
    [
      '<< given a number',
      'a:\n  <<: 1\n',
      '2:3',
      '<< copies the keys of a mapping, and this is a number. Give it a mapping, an alias to one, or a list of them.',
    ],
    [
      '<< given an alias to text',
      'x: &x five\na:\n  <<: *x\n',
      '3:3',
      '<< copies the keys of a mapping, and this is text. Give it a mapping, an alias to one, or a list of them.',
    ],
    [
      '<< given a list that holds a number',
      'a: &a {r: 1}\nb:\n  <<: [*a, 2]\n',
      '3:3',
      '<< copies the keys of a mapping, and this is a number. Give it a mapping, an alias to one, or a list of them.',
    ],
    [
      '<< given an alias to an anchor in the same mapping (its keys are checked after its values)',
      'base: &b 5\n<<: *b\n',
      '2:1',
      '<< copies the keys of a mapping, and this is a number. Give it a mapping, an alias to one, or a list of them.',
    ],
    [
      'an alias as a key',
      '&k a: 1\n*k : 2\n',
      '2:1',
      'this key is the alias *k. In Pathogen keys are strings: write the key itself.',
    ],
    [
      'a [ open at the end of the file, after text on its line',
      'sizes: [1, 2, 3',
      '1:8',
      "the [ on this line isn't closed before the file ends. End the list with ].",
    ],
    [
      'a { open at the end of the file, with a line end',
      'a: 1\ngear: {r: 4\n',
      '2:7',
      "the { on this line isn't closed before the file ends. End the mapping with }.",
    ],
  ];
  it.each(cases)('%s', (_name, text, at, message) => {
    expect(mistake(text)).toEqual({ at, message });
  });

  it('a message names text from the file cut at 30 characters', () => {
    const long = 'a_very_long_anchor_name_of_forty_chars_x';
    expect(mistake(`b: *${long}\n`).message).toBe(
      `*${long.slice(0, 30)}… names no anchor above this line. Set &${long.slice(0, 30)}… on a value before it.`,
    );
  });

  it('the earliest of our own mistakes is the one given, though a mapping\u2019s keys are checked before its values', () => {
    expect(mistake('a: !Ref x\nb: 1\nb: 2\n').at).toBe('1:4');
    expect(mistake('b: 1\nb: 2\nc: !Ref x\n').at).toBe('2:1');
  });

  it('an alias inside its own value is one of our mistakes: the earliest is given', () => {
    expect(mistake('x: 1\na: &a [1, *a]\nb: 2\nd: !Ref q\n').at).toBe('2:11');
    expect(mistake('d: !Ref q\na: &a [1, *a]\n').at).toBe('1:4');
    // Two of them: the first in the file.
    expect(mistake('a: &a [1, *a]\nb: &b [1, *b]\n').at).toBe('1:11');
  });

  it('the library\u2019s mistakes come before ours: a file it can\u2019t read isn\u2019t checked further', () => {
    expect(mistake('a: 1\na: 2\n\tb: 3\n')).toEqual({
      at: '3:1',
      message: 'a tab indents this line. YAML indents with spaces.',
    });
  });

  it('columns count as a JSON file\u2019s: CRLF lines, from 1', () => {
    expect(mistake('a: 1\r\nb:\r\n\t- 1\r\n')).toEqual({
      at: '3:1',
      message: 'a tab indents this line. YAML indents with spaces.',
    });
  });
});

describe('the limits', () => {
  const laughs = (levels: number): string => {
    const lines = ['a: &a ["x","x","x","x","x","x","x","x","x","x"]'];
    for (let i = 0; i < levels; i++) {
      const prev = String.fromCharCode(97 + i);
      const next = String.fromCharCode(98 + i);
      lines.push(`${next}: &${next} [${Array.from({ length: 10 }, () => `*${prev}`).join(',')}]`);
    }
    return `${lines.join('\n')}\n`;
  };

  it(`aliases that add more than ${YAML_MAX_ALIAS_VALUES.toLocaleString('en-US')} values: the whole file, at once`, () => {
    const started = performance.now();
    expect(mistake(laughs(7))).toEqual({
      at: '1:1',
      message: 'its aliases add more than 1,000,000 values. Write the repeated values out, or split the file.',
      wholeFile: true,
    });
    expect(performance.now() - started).toBeLessThan(1000);
    // Five levels add 123,440: read.
    expect(readYaml(laughs(4)).ok).toBe(true);
  });

  it('an honest file of 2,000 merges of one anchor reads', () => {
    const merges = `base: &base { r: 4, teeth: 8 }\ngears:\n${Array.from({ length: 2000 }, (_, i) => `  - { <<: *base, x: ${i} }`).join('\n')}\n`;
    const gears = (value(merges) as { gears: { r: number; x: number }[] }).gears;
    expect(gears).toHaveLength(2000);
    expect(gears[1999]).toEqual({ r: 4, teeth: 8, x: 1999 });
  });

  it(`nesting: ${YAML_MAX_DEPTH} deep reads, deeper is a mistake, thousands deep never throws`, () => {
    expect(readYaml(`${'['.repeat(YAML_MAX_DEPTH)}${']'.repeat(YAML_MAX_DEPTH)}\n`).ok).toBe(true);
    const blocks = (n: number): string =>
      `${Array.from({ length: n }, (_, i) => `${'  '.repeat(i)}a:`).join('\n')} 1\n`;
    expect(readYaml(blocks(YAML_MAX_DEPTH)).ok).toBe(true);
    expect(mistake(blocks(YAML_MAX_DEPTH + 1)).message).toMatch(/^this is nested more than 100 deep\./);
    for (const deep of [`${'['.repeat(5000)}${']'.repeat(5000)}\n`, blocks(3000)]) {
      expect(mistake(deep).message).toBe(
        'this is nested more than 100 deep. Flatten the data, or split it into files.',
      );
    }
  });

  it('many mistakes of one kind are found in linear time: aliases with no anchor, brackets never closed', () => {
    // Each alias with no anchor used to be compared with every anchor (5,000 of each took 5.6 s),
    // and each bracket placed by a walk of the whole file (5,000 took 4.4 s).
    const n = 20_000;
    const aliases = `${Array.from({ length: n }, (_, i) => `- &a${i} 1`).join('\n')}\n${Array.from({ length: n }, (_, i) => `- *b${i}`).join('\n')}\n`;
    let started = performance.now();
    expect(mistake(aliases)).toEqual({
      at: `${n + 1}:3`,
      message: '*b0 names no anchor above this line. Did you mean *a0?',
    });
    expect(performance.now() - started).toBeLessThan(3000);
    const brackets = Array.from({ length: 5000 }, (_, i) => `k${i}: [1, 2\n`).join('');
    started = performance.now();
    expect(mistake(brackets)).toEqual({
      at: '2:1',
      message: "the [ on line 1 isn't closed. End the list with ] before this line.",
    });
    expect(performance.now() - started).toBeLessThan(3000);
  });

  it('one mapping of 40,000 keys reads in linear time (the library\u2019s own duplicate check took 29 s for 50,000)', () => {
    const text = `${Array.from({ length: 40_000 }, (_, i) => `key${i}: ${i}`).join('\n')}\n`;
    const started = performance.now();
    const result = readYaml(text);
    expect(result.ok).toBe(true);
    expect(performance.now() - started).toBeLessThan(5000);
    expect(mistake(`${text}key7: 8\n`).message).toBe(
      'key7 is written twice in this mapping; the first is on line 8. Remove one of them.',
    );
  });
});

describe('the library\u2019s own converter agrees on every value it reads', () => {
  // The reader builds values itself; for files it reads, they must be the converter's.
  const files = [
    'a: 1\nb: [1, 2, {c: d}]\n',
    'defaults: &d {r: 20, t: 10}\ngears:\n  - name: x\n    <<: *d\n    t: 12\n',
    'a: &a { r: 1, t: 1 }\nb: &b { r: 2, x: 2 }\nc:\n  <<: [*a, *b]\n',
    'x:\n  <<: {a: 1, b: 2}\n  a: 9\n',
    'x:\n  a: 9\n  <<: {a: 1, b: 2}\n',
    'text: |\n  one\n  two\nfolded: >-\n  one\n  two\n',
    "q: 'it''s'\nd: \"tab\\tx\"\n",
    '- 1\n- -2.5\n- 0x10\n- 0o7\n- .5\n- 1e3\n- ~\n- true\n- "x"\n',
    'k: !!str 12\nl: !!int "7"\n',
    'nested:\n  - - a\n    - b\n  - {c: [1, {d: 2}]}\n',
    'base: &b {r: 1}\none: *b\ntwo: *b\n',
  ];
  it.each(files)('%#', (text) => {
    const theirs = parseDocument(text, { version: '1.2', merge: true }).toJS({ mapAsMap: true });
    const asPlain = (v: unknown): unknown => {
      if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [String(k), asPlain(x)]));
      return Array.isArray(v) ? v.map(asPlain) : v;
    };
    expect(value(text)).toEqual(asPlain(theirs));
    // And in the same key order.
    expect(JSON.stringify(value(text))).toBe(JSON.stringify(asPlain(theirs)));
  });
});
