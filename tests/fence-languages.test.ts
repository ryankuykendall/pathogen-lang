/**
 * The colours of a fenced block that isn't Pathogen, in the docs and the blog
 * (scripts/lib/fence-languages.ts): one list for both builds. Until 2026-12-16
 * the blog's own list had no YAML, so a post's data file showed uncoloured.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FENCE_LANGUAGE_NAMES, GUESSED, GUESSED_IN_DOCS, highlightFence } from '../scripts/lib/fence-languages';

/** The classes the highlighter gave, in order, with the text each one wraps. */
function tokens(html: string): [kind: string, text: string][] {
  return [...html.matchAll(/<span class="hljs-([a-z]+)">([^<]*)<\/span>/g)].map((m) => [m[1], m[2]]);
}

describe('a yaml fence', () => {
  const html = highlightFence(
    ['# One list for each treadle.', 'name: twill', 'shafts: 4', 'tieUp:', '  - [1, 2]', "colour: '#27364f'", 'open: true'].join('\n'),
    'yaml',
  );

  it('colours keys, numbers, strings, comments, list marks and true/false', () => {
    expect(tokens(html)).toEqual([
      ['comment', '# One list for each treadle.'],
      ['attr', 'name:'],
      ['string', 'twill'],
      ['attr', 'shafts:'],
      ['number', '4'],
      ['attr', 'tieUp:'],
      ['bullet', '-'],
      ['number', '1'],
      ['number', '2'],
      ['attr', 'colour:'],
      ['string', '&#x27;#27364f&#x27;'],
      ['attr', 'open:'],
      ['literal', 'true'],
    ]);
  });

  it('is the same under the tag yml', () => {
    expect(highlightFence('shafts: 4', 'yml')).toBe(highlightFence('shafts: 4', 'yaml'));
  });
});

describe('a json fence', () => {
  it('colours keys, strings, numbers and null', () => {
    const html = highlightFence('{ "tuning": "guitar", "frets": [null, 3] }', 'json');
    expect(tokens(html).filter(([kind]) => kind !== 'punctuation')).toEqual([
      ['attr', '&quot;tuning&quot;'],
      ['string', '&quot;guitar&quot;'],
      ['attr', '&quot;frets&quot;'],
      ['keyword', 'null'],
      ['number', '3'],
    ]);
  });
});

describe('a fence with no tag, or a tag the list lacks', () => {
  it('is never guessed to be YAML: prose with a colon stays as typed', () => {
    const prose = 'Line 3, col 1: assertion failed: label is 131.2 wide';
    expect(highlightFence(prose, undefined)).not.toContain('hljs-attr');
    expect(highlightFence(prose, 'csv')).not.toContain('hljs-attr');
  });

  it('the docs keep YAML among their guesses, as their own list had it, and the blog never guesses it', () => {
    // Eleven untagged Pathogen examples in the docs are guessed to be YAML and keep
    // their colours (project-docs/modules-articles/verify/fence-colours/compare-docs.ts).
    const untagged = 'shafts: 4\nname: twill';
    expect(GUESSED).not.toContain('yaml');
    expect(GUESSED_IN_DOCS).toEqual([...GUESSED, 'yaml']);
    expect(highlightFence(untagged, undefined, GUESSED_IN_DOCS)).toBe(highlightFence(untagged, 'yaml'));
    expect(highlightFence(untagged, undefined)).not.toContain('hljs-attr');
  });

  it('a text fence is shown as typed', () => {
    expect(highlightFence('name: twill <b>', 'text')).toBe('name: twill &lt;b&gt;');
  });
});

describe('the two builds', () => {
  it('both colour fences through the shared list, and neither keeps a list of its own', () => {
    for (const script of ['build-docs.ts', 'build-blog.ts']) {
      const source = readFileSync(join(__dirname, '..', 'scripts', script), 'utf-8');
      expect(source, script).toContain("from './lib/fence-languages'");
      expect(source, script).not.toContain('registerLanguage');
    }
  });

  it('the list has the data formats a program imports and the tags the pages use', () => {
    expect(FENCE_LANGUAGE_NAMES).toEqual(expect.arrayContaining(['json', 'yaml', 'yml', 'xml', 'html', 'bash', 'shell', 'javascript', 'js', 'toml', 'text']));
  });
});
