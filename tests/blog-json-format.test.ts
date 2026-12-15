import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  formatJsonFences,
  formatJsonFileText,
  formatJsonText,
  formatJsonValue,
  JSON_FILE_KINDS,
  JSON_LEFT_AS_IS_BYTES,
} from '../scripts/lib/format-json';

describe('how the blog writes JSON', () => {
  it('is JSON.stringify with two spaces for objects and lists of objects', () => {
    const rows = [
      { name: 'Rigel', mag: 0.12, bright: true },
      { name: 'Saiph', mag: 2.06, bright: false, note: null },
    ];
    expect(formatJsonValue(rows)).toBe(JSON.stringify(rows, null, 2));
  });

  it('keeps the keys in the order the file has them', () => {
    expect(formatJsonText('{"type":"Feature","geometry":null,"a":1}')).toBe(
      ['{', '  "type": "Feature",', '  "geometry": null,', '  "a": 1', '}', ''].join('\n'),
    );
  });

  it('keeps a list of numbers or strings on one line', () => {
    expect(formatJsonValue({ type: 'Point', coordinates: [-21.94, 64.15] })).toBe(
      ['{', '  "type": "Point",', '  "coordinates": [-21.94, 64.15]', '}'].join('\n'),
    );
    expect(formatJsonValue({ entryPoints: ['main.pathogen', 'iceland.pathogen'] })).toBe(
      ['{', '  "entryPoints": ["main.pathogen", "iceland.pathogen"]', '}'].join('\n'),
    );
  });

  it('gives each inner list of a list of lists its own line', () => {
    expect(
      formatJsonValue({
        ring: [
          [0, 0],
          [400, 0],
          [400, 400],
        ],
      }),
    ).toBe(['{', '  "ring": [', '    [0, 0],', '    [400, 0],', '    [400, 400]', '  ]', '}'].join('\n'));
  });

  it('packs a long list of short items several to a line, each line within 80 characters', () => {
    const letters = Array.from({ length: 34 }, (_, i) => 'BMVF'[i % 4]);
    const text = formatJsonValue({ edges_assignment: letters });
    const lines = text.split('\n');
    expect(lines[1]).toBe('  "edges_assignment": [');
    expect(lines.at(-2)).toBe('  ]');
    expect(lines.length).toBeLessThan(10);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(80);
    expect(JSON.parse(text)).toEqual({ edges_assignment: letters });
  });

  it('writes a long list of long items one to a line, as JSON.stringify does', () => {
    const programs = ['ace-of-spades.pathogen', 'seven-of-diamonds.pathogen', 'ten-of-clubs.pathogen'];
    expect(formatJsonValue({ entryPoints: programs })).toBe(JSON.stringify({ entryPoints: programs }, null, 2));
  });

  it('counts what is already on the line when it asks whether a list fits', () => {
    // 80 characters with the key and the comma that may follow: one line. One more: not.
    const key = 'k'.repeat(20);
    const fits = { [key]: ['a'.repeat(23), 'b'.repeat(22)] };
    const tooLong = { [key]: ['a'.repeat(23), 'b'.repeat(23)] };
    expect(formatJsonValue(fits).split('\n')[1]).toHaveLength(79);
    expect(formatJsonValue(fits).split('\n')).toHaveLength(3);
    expect(formatJsonValue(tooLong).split('\n')).toHaveLength(6);
  });

  it('writes an empty list and an empty object closed', () => {
    expect(formatJsonValue({ files: [], settings: {} })).toBe(['{', '  "files": [],', '  "settings": {}', '}'].join('\n'));
  });

  it('writes a value alone, and a mixed list one item to a line', () => {
    expect(formatJsonValue(3)).toBe('3');
    expect(formatJsonValue('a "quoted" word')).toBe('"a \\"quoted\\" word"');
    expect(formatJsonValue([1, [2, 3], { a: 1 }])).toBe(['[', '  1,', '  [2, 3],', '  {', '    "a": 1', '  }', ']'].join('\n'));
  });

  it('gives back the same text when run on its own result', () => {
    const value = { a: [1, 2, 3], b: [{ c: ['x', 'y'], d: [[1, 2], [3, 4]] }], e: Array.from({ length: 60 }, (_, i) => i * 1.5) };
    const once = formatJsonText(JSON.stringify(value));
    expect(formatJsonText(once)).toBe(once);
    expect(JSON.parse(once)).toEqual(value);
  });

  it('says so when the text is not JSON', () => {
    expect(() => formatJsonText('{ name: Rigel }')).toThrow();
  });
});

const BLOG = join(__dirname, '..', 'website', 'blog');

function jsonFiles(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) jsonFiles(path, found);
    else if (JSON_FILE_KINDS.includes(extname(name))) found.push(path);
  }
  return found;
}

describe('the JSON the blog publishes', () => {
  const files = jsonFiles(join(BLOG, 'samples'));

  it('finds the samples’ JSON files', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((path) => [path.slice(BLOG.length + 1), path]))('%s is written as the blog writes JSON', (_name, path) => {
    const text = readFileSync(path, 'utf-8');
    // A file this large stays as its tool wrote it; it still has to be JSON.
    if (Buffer.byteLength(text, 'utf-8') > JSON_LEFT_AS_IS_BYTES) {
      expect(() => JSON.parse(text)).not.toThrow();
      return;
    }
    // Run `npm run format:samples -- website/blog/samples/postN` if this fails.
    expect(text).toBe(formatJsonText(text));
  });

  const posts = readdirSync(BLOG).filter((n) => n.endsWith('.md') && n !== 'CLAUDE.md');
  const withJson = posts.filter((name) => /^[\s>]*```json\s*$/m.test(readFileSync(join(BLOG, name), 'utf-8')));

  it('finds the posts that list JSON', () => {
    expect(withJson.length).toBeGreaterThan(2);
  });

  // A ```json fence is whole JSON, written the same way. A piece that can't stand
  // alone (one row with a comma after it, a listing with an ellipsis) takes ```text.
  // Run `npx tsx scripts/format-post-json.ts website/blog/<post>.md` if this fails.
  it.each(withJson)('every JSON listing in %s is whole JSON, written as the blog writes it', (name) => {
    const result = formatJsonFences(readFileSync(join(BLOG, name), 'utf-8'));
    expect({ changed: result.changed, bad: result.bad }).toEqual({ changed: 0, bad: [] });
  });
});

describe('only the layout may change', () => {
  it('refuses text whose keys JSON.parse would reorder: a program reads them in the file’s order', () => {
    expect(() => formatJsonText('{"b":1,"2":2,"1":3}')).toThrow(/more than its layout/);
  });

  it('refuses a number it would spell another way, and a key written twice', () => {
    for (const text of ['{"a":1.0}', '[12345678901234567890]', '[-0]', '[1e400]', '{"a":1,"a":2}', '["\\u00e9"]']) {
      expect(() => formatJsonText(text), text).toThrow(/more than its layout/);
    }
  });

  it('takes any layout of the same tokens, spaces inside a string kept', () => {
    expect(formatJsonText('{ "a b" :\t[1 ,2],\r\n"c":"x  y \\" z" }')).toBe(
      ['{', '  "a b": [1, 2],', '  "c": "x  y \\" z"', '}', ''].join('\n'),
    );
  });
});

describe('what format:samples does with a JSON file', () => {
  it('formats one that isn’t yet, and leaves one that is', () => {
    expect(formatJsonFileText('{"a":[1,2]}')).toEqual({ kind: 'formatted', text: '{\n  "a": [1, 2]\n}\n' });
    expect(formatJsonFileText('{\n  "a": [1, 2]\n}\n')).toEqual({ kind: 'unchanged' });
  });

  it('refuses text that isn’t JSON, or that it would change, and says why', () => {
    expect(formatJsonFileText('{ name: Rigel }').kind).toBe('refused');
    expect(formatJsonFileText('{"2":1,"1":2}')).toMatchObject({ kind: 'refused', why: expect.stringContaining('layout') });
  });

  it('leaves a file over the limit as its tool wrote it, and still takes one already written this way', () => {
    const big = JSON.stringify({ arcs: Array.from({ length: JSON_LEFT_AS_IS_BYTES / 4 }, (_, i) => [i, i]) });
    expect(big.length).toBeGreaterThan(JSON_LEFT_AS_IS_BYTES);
    expect(formatJsonFileText(big)).toMatchObject({ kind: 'leftAsIs', why: expect.stringContaining('KB') });
    expect(formatJsonFileText(formatJsonText(big))).toEqual({ kind: 'unchanged' });
  });
});

describe('a post’s JSON fences', () => {
  const md = (lines: string[]): string => lines.join('\n');

  it('rewrites a fence and nothing else, the final newline kept', () => {
    const result = formatJsonFences(md(['Text.', '', '```json', '{"a":[1,2]}', '```', '', '```text', '{"a":[1,2]}', '```', '']));
    expect(result).toEqual({
      text: md(['Text.', '', '```json', '{', '  "a": [1, 2]', '}', '```', '', '```text', '{"a":[1,2]}', '```', '']),
      changed: 1,
      bad: [],
    });
  });

  it('counts nothing and gives the same text when every fence is already written this way', () => {
    const text = md(['```json', '{', '  "a": [1, 2]', '}', '```', '']);
    expect(formatJsonFences(text)).toEqual({ text, changed: 0, bad: [] });
  });

  it('keeps what stands before the fence on each line: a list item’s indentation, a quotation’s mark', () => {
    const result = formatJsonFences(md(['- item', '', '  ```json', '  {"a":1}', '  ```', '', '> ```json', '> [1,2]', '> ```']));
    expect(result.text).toBe(md(['- item', '', '  ```json', '  {', '    "a": 1', '  }', '  ```', '', '> ```json', '> [1, 2]', '> ```']));
    expect([result.changed, result.bad]).toEqual([2, []]);
    // And such a fence, once written, counts as done.
    expect(formatJsonFences(result.text).changed).toBe(0);
  });

  it('keeps a post’s line endings', () => {
    const result = formatJsonFences(['```json', '{"a":1}', '```', ''].join('\r\n'));
    expect(result.text).toBe(['```json', '{', '  "a": 1', '}', '```', ''].join('\r\n'));
    expect(formatJsonFences(result.text).changed).toBe(0);
  });

  it('leaves a fence shown inside another fence alone', () => {
    const text = md(['````markdown', '```json', '{"a":1}', '```', '````', '']);
    expect(formatJsonFences(text)).toEqual({ text, changed: 0, bad: [] });
  });

  it('reports a fence that isn’t whole JSON, one it would change, and one never closed; and rewrites none of them', () => {
    const text = md(['```json', '{ "a": 1, …', '```', '', '```json', '{"2":1,"1":2}', '```', '', '```json', '[1,2]']);
    const result = formatJsonFences(text);
    expect(result.text).toBe(text);
    expect(result.changed).toBe(0);
    expect(result.bad.map((line) => line.split(':')[0])).toEqual(['line 1', 'line 5', 'line 9']);
    expect(result.bad[1]).toContain('more than its layout');
    expect(result.bad[2]).toContain('never closed');
  });
});
