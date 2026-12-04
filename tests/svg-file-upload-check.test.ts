/**
 * SVG import, step 5: the check a workspace runs on an SVG file as it comes in
 * (docs/workspace-files.md "SVG files": "An SVG file is checked as it comes
 * in. A file that isn't SVG, or one that isn't well formed, declares an entity
 * that isn't plain text or nests its elements over 100 deep, is left out, and
 * the message says why"). The playground calls it in step 6; its words are
 * settled here, and they are the import's own.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { svgFileProblem } from '../src';
import { formatModuleLoadError, resolveModules } from '../src/host/load-modules';

import type { ProjectFileHost } from '../src';

const PAGE = readFileSync(join(__dirname, '..', 'docs', 'workspace-files.md'), 'utf8');
const SVG = 'xmlns="http://www.w3.org/2000/svg"';

/** The sentence an upload shows: the file's name, then the problem. */
const leftOut = (name: string, text: string): string | null => {
  const problem = svgFileProblem(text);
  return problem === null ? null : `${name} ${problem}`;
};

describe('an SVG file that comes into a workspace', () => {
  it("a file that isn't SVG, in the docs' words", () => {
    const message = "notes.svg isn't an SVG file: its first element is <html>, not <svg>.";
    expect(PAGE).toContain(`\`${message}\``);
    expect(leftOut('notes.svg', '<html><body>Notes</body></html>')).toBe(message);
  });

  it.each([
    ['nothing in it', '', "empty.svg isn't an SVG file: it has no elements."],
    [
      'text, no markup',
      'just some notes\n',
      'empty.svg line 1, col 1: there is text before the first element. An SVG file starts with <svg, after an optional <?xml … ?> line.',
    ],
    [
      "not well formed: a tag that's never closed",
      `<svg ${SVG}>\n  <g>\n    <path d="M0 0">\n  </g>\n</svg>\n`,
      "empty.svg line 4, col 3: </g> closes a <path> that's still open.",
    ],
  ])('%s', (_name, text, message) => {
    expect(leftOut('empty.svg', text)).toBe(message);
  });

  it("an entity that isn't plain text, and elements nested over 100 deep, are left out with the reader's reason", () => {
    const entity = `<!DOCTYPE svg [<!ENTITY logo "<g/>">]>\n<svg ${SVG}>&logo;</svg>`;
    const deep = `<svg ${SVG}>${'<g>'.repeat(120)}${'</g>'.repeat(120)}</svg>`;
    expect(svgFileProblem(entity)).toBe(
      'line 1: the entity "logo" in this file\'s DOCTYPE isn\'t plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.',
    );
    expect(svgFileProblem(deep)).toBe("line 1: elements are nested more than 100 deep, which Pathogen doesn't read.");
  });

  it('a file an import would read comes in: what is dropped as it is read is no problem', () => {
    const withScript = `<svg ${SVG}><script>alert(1)</script><rect width="1" height="1" onclick="x()"/></svg>`;
    expect(svgFileProblem(withScript)).toBeNull();
    // A mistake inside a shape isn't the file's: it comes in, and the import says so when the shape is read.
    expect(svgFileProblem(`<svg ${SVG}><path d="M 10 10 L 10"/><rect width="50%" height="1"/></svg>`)).toBeNull();
  });

  it('says what an import of the same file says, after the name', async () => {
    const broken = `<svg ${SVG}>\n  <g>\n    <path d="M0 0">\n  </g>\n</svg>\n`;
    const notSvg = '<html/>';
    for (const [text, problem] of [
      [broken, "line 4, col 3: </g> closes a <path> that's still open."],
      [notSvg, "isn't an SVG file: its first element is <html>, not <svg>."],
    ]) {
      expect(svgFileProblem(text)).toBe(problem);
      const host: ProjectFileHost = {
        projectLabel: '/p',
        readFile: async (path) =>
          path === '/art/plate.svg'
            ? { ok: true, bytes: new TextEncoder().encode(text) }
            : { ok: false, code: 'not-found', osPath: path },
      };
      const { errors } = await resolveModules('import plate from "./art/plate.svg";\n', {
        host,
        entry: '/main.pathogen',
      });
      expect(formatModuleLoadError(errors[0]).split('\n')[0]).toBe(`Error: art/plate.svg ${problem}`);
    }
  });

  it('every real file comes in', () => {
    const root = join(__dirname, 'fixtures', 'svg-import');
    for (const tool of ['inkscape', 'illustrator', 'figma']) {
      for (const name of readdirSync(join(root, tool)).filter((file) => file.endsWith('.svg'))) {
        expect(svgFileProblem(readFileSync(join(root, tool, name), 'utf8')), `${tool}/${name}`).toBeNull();
      }
    }
  });
});

describe('a damaged file gets a reason, never an exception', () => {
  /** The same damage every run: a small seeded generator. */
  function seeded(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const MARKS = [
    '<',
    '>',
    '&',
    '"',
    "'",
    '/',
    '=',
    ';',
    ']]>',
    '<!--',
    '-->',
    '<![CDATA[',
    '&#x0;',
    String.fromCharCode(0),
  ];

  function damage(text: string, random: () => number): string {
    const at = Math.floor(random() * text.length);
    const length = 1 + Math.floor(random() * 40);
    switch (Math.floor(random() * 5)) {
      case 0:
        return text.slice(0, at) + text.slice(at + length); // a piece lost
      case 1:
        return text.slice(0, at) + text.slice(at, at + length) + text.slice(at); // a piece twice
      case 2:
        return text.slice(0, at); // cut short
      case 3:
        return text.slice(0, at) + MARKS[Math.floor(random() * MARKS.length)] + text.slice(at); // a stray mark
      default:
        return (
          text.slice(0, at) +
          text.slice(at + length, at + 2 * length) +
          text.slice(at, at + length) +
          text.slice(at + 2 * length)
        ); // two pieces swapped
    }
  }

  const root = join(__dirname, 'fixtures', 'svg-import');
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(join(root, tool))
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );

  it.each(files)('%s: 60 damaged copies', (file) => {
    const text = readFileSync(join(root, file), 'utf8');
    const random = seeded(file.length * 7919);
    let refused = 0;
    for (let i = 0; i < 60; i++) {
      // One to three pieces of damage each.
      let copy = text;
      for (let n = 1 + Math.floor(random() * 3); n > 0; n--) copy = damage(copy, random);
      const problem = svgFileProblem(copy);
      if (problem !== null) {
        refused++;
        // The reader's own reason, with its place or the whole file's: never the fallback for something it threw.
        expect(problem, `${file} #${i}`).toMatch(/^(line \d+(, col \d+)?: |isn't an SVG file: ).+/);
      }
    }
    // Most damage breaks the markup; some lands in text or an attribute's value and reads on.
    expect(refused).toBeGreaterThan(10);
  });

  it.each([
    ['empty', ''],
    ['a NUL', String.fromCharCode(0)],
    ['only a byte-order mark', String.fromCharCode(0xfeff)],
    ['a style that never closes', `<svg ${SVG}><style>.a { fill: red</svg>`],
    ['a style of only braces', `<svg ${SVG}><style>${'{'.repeat(5000)}</style></svg>`],
    ['an attribute that never closes', `<svg ${SVG}><rect width="1`],
    ['a comment that never closes', `<svg ${SVG}><!-- ${'x'.repeat(1000)}`],
    ['ten thousand unclosed elements', `<svg ${SVG}>${'<g>'.repeat(10_000)}`],
    ['an entity naming itself', `<!DOCTYPE svg [<!ENTITY a "&a;">]><svg ${SVG}>&a;</svg>`],
    ['a lone surrogate', `<svg ${SVG}><title>${String.fromCharCode(0xd800)}</title></svg>`],
  ])('%s: a reason or null', (_name, text) => {
    const problem = svgFileProblem(text);
    expect(problem === null || /^(line \d+(, col \d+)?: |isn't an SVG file: ).+/.test(problem), String(problem)).toBe(
      true,
    );
  });
});
