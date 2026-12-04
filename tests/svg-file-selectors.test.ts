/**
 * SVG import, step 2: selectors (docs/svg-import.md, "Finding elements").
 * What a selector reads as, what it matches, what it refuses and how it names
 * the part; that a file's own nesting can't make matching slow; and that on
 * real files it finds what a browser's `querySelectorAll` finds.
 */
import { readdirSync, readFileSync } from 'node:fs';

import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import {
  matches,
  MAX_SELECTOR_LENGTH,
  namesIn,
  parseSelector,
  selectAll,
  SelectorError,
} from '../src/svg-file/selectors';
import { getAttribute, readSvgXml } from '../src/svg-file/xml';

import type { SvgElement } from '../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

/** The ids of what a selector finds in `source`, in order; an element with no id is its name in brackets. */
function find(source: string, selector: string, scopeId?: string): string[] {
  const tree = readSvgXml(source);
  const scope = scopeId ? tree.ids.get(scopeId)! : tree.root;
  return selectAll(scope, parseSelector(selector)).map((el) => getAttribute(el, 'id') ?? `<${el.name}>`);
}

function refused(selector: string): SelectorError {
  try {
    parseSelector(selector);
  } catch (err) {
    expect(err).toBeInstanceOf(SelectorError);
    return err as SelectorError;
  }
  throw new Error(`read without an error: ${selector}`);
}

// The docs' own file, with a few more elements to tell the selectors apart.
const PLATE = `<svg ${SVG} xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 210 120">
  <rect id="outline" width="190" height="100" rx="8"/>
  <g id="cuts" inkscape:label="Cuts" data-name="Cuts">
    <circle id="hole-a" class="hole" cx="40" cy="40" r="6"/>
    <circle id="hole-b" class="hole big" cx="150" cy="40" r="9"/>
    <g id="slots" class="inner">
      <rect id="slot" class="slot hole" x="80" y="60" width="30" height="6"/>
      <path id="notch" d="M0 0L5 5"/>
    </g>
    <path id="edge" class="big-hole" d="M0 0L9 9"/>
  </g>
  <path id="loose" d="M0 0"/>
</svg>`;

describe('what a selector matches', () => {
  it.each([
    ['path', ['notch', 'edge', 'loose']],
    ['rect', ['outline', 'slot']],
    ['#outline', ['outline']],
    ['.hole', ['hole-a', 'hole-b', 'slot']],
    ['[data-name="Cuts"]', ['cuts']],
    ["[data-name='Cuts']", ['cuts']],
    ['[data-name=Cuts]', ['cuts']],
    ['[data-name]', ['cuts']],
    ['[data-name="cuts"]', []],
    ['g path', ['notch', 'edge']],
    ['g > path', ['notch', 'edge']],
    ['#cuts > path', ['edge']],
    ['svg > path', ['loose']],
    ['rect.hole', ['slot']],
    ['g#cuts .hole', ['hole-a', 'hole-b', 'slot']],
    ['.hole, .slot', ['hole-a', 'hole-b', 'slot']],
    ['.slot, #outline, path', ['outline', 'slot', 'notch', 'edge', 'loose']],
    ['.hole.big', ['hole-b']],
    // A class is a whole word: `big` isn't in `big-hole`, nor `hole` in it.
    ['.big', ['hole-b']],
    ['circle.hole[r="9"]', ['hole-b']],
    ['g g rect', ['slot']],
    ['svg g g > rect', ['slot']],
    ['g > g > path', ['notch']],
    ['svg > g > g > path', ['notch']],
    ['svg > g > path', ['edge']],
    ['[inkscape:label="Cuts"] > circle', ['hole-a', 'hole-b']],
    ['[inkscape:label]', ['cuts']],
    ['g[id]', ['cuts', 'slots']],
    ['  g   >   path  ', ['notch', 'edge']],
    ['g>path', ['notch', 'edge']],
    ['.hole,.slot', ['hole-a', 'hole-b', 'slot']],
    ['circle', ['hole-a', 'hole-b']],
    ['Circle', []],
    ['#Outline', []],
    ['ellipse', []],
  ])('%s', (selector, ids) => {
    expect(find(PLATE, selector)).toEqual(ids);
  });

  it('finds inside an element, never the element itself', () => {
    expect(find(PLATE, 'g', 'cuts')).toEqual(['slots']);
    expect(find(PLATE, '.hole', 'slots')).toEqual(['slot']);
    expect(find(PLATE, '#cuts', 'cuts')).toEqual([]);
  });

  it('reads the whole selector against the whole file, as a browser does', () => {
    // From inside #slots, the `g` of `g path` can be #slots itself or #cuts around it.
    expect(find(PLATE, 'g path', 'slots')).toEqual(['notch']);
    expect(find(PLATE, '#cuts path', 'slots')).toEqual(['notch']);
    expect(find(PLATE, 'svg > g > g > path', 'slots')).toEqual(['notch']);
  });

  it('with `first`, stops at the first in the file', () => {
    const tree = readSvgXml(PLATE);
    const found = selectAll(tree.root, parseSelector('.hole'), true);
    expect(found.map((el) => getAttribute(el, 'id'))).toEqual(['hole-a']);
  });

  it('a name with a character CSS would not take is written with a backslash, or as an attribute', () => {
    const source = `<svg ${SVG}><g id="Frame 1"><path id="a.b"/><path id="1st"/></g></svg>`;
    expect(find(source, '#Frame\\ 1 path')).toEqual(['a.b', '1st']);
    expect(find(source, '[id="Frame 1"] > #a\\.b')).toEqual(['a.b']);
    expect(find(source, '#1st')).toEqual(['1st']);
  });

  it('matches one element against a list', () => {
    const tree = readSvgXml(PLATE);
    expect(matches(tree.ids.get('slot')!, parseSelector('g > g > .slot'))).toBe(true);
    expect(matches(tree.ids.get('slot')!, parseSelector('svg > .slot, circle'))).toBe(false);
  });

  it('says which ids and classes a selector names, for the editor', () => {
    expect(namesIn(parseSelector('g#cuts .hole.big, #outline > .hole, [data-name]'))).toEqual({
      ids: ['cuts', 'outline'],
      classes: ['hole', 'big'],
    });
  });
});

describe('what a selector refuses, naming the part', () => {
  const SUPPORTED = 'Selectors take names, #ids, .classes, [attributes], spaces, > and commas.';

  it("gives the docs' message", () => {
    expect(refused('.hole:first-child').reason).toBe(`:first-child isn't supported. ${SUPPORTED}`);
  });

  it.each([
    // selector, the part named, the whole reason
    ['path:hover', ':hover'],
    ['g :nth-child(2n + 1)', ':nth-child(2n + 1)'],
    ['path::before', '::before'],
    [':root', ':root'],
    [':not(.hole)', ':not(.hole)'],
    ['g + path', '+'],
    ['g ~ path', '~'],
    ['*', '*'],
    ['g > *', '*'],
    ['svg|path', '|'],
    ['[data-name^="Cu"]', '^='],
    ['[data-name$="ts"]', '$='],
    ['[data-name*="ut"]', '*='],
    ['[class~="hole"]', '~='],
    ['[lang|="en"]', '|='],
    ['[data-name="Cuts" i]', 'i'],
    ['path!', '!'],
    ['g % path', '%'],
    ['g && path', '&'],
  ])('%s', (selector, part) => {
    const err = refused(selector);
    expect(err.reason).toBe(`${part} isn't supported. ${SUPPORTED}`);
    // The offsets are the part's own, for an editor's underline.
    expect(selector.slice(err.from, err.to)).toBe(part);
  });

  it.each([
    ['', `the selector is empty. ${SUPPORTED}`],
    ['   ', `the selector is empty. ${SUPPORTED}`],
    ['g,', 'a comma needs a selector on each side of it.'],
    [', g', 'a comma needs a selector on each side of it.'],
    ['g,,path', 'a comma needs a selector on each side of it.'],
    ['> path', '> needs a selector before it, as in g > path.'],
    ['g >', '> needs a selector after it, as in g > path.'],
    ['g > > path', '> needs a selector after it, as in g > path.'],
    ['g >, path', '> needs a selector after it, as in g > path.'],
    ['#', '# needs a name after it, as in #outline.'],
    ['g .', '. needs a name after it, as in .hole.'],
    ['#a#b', '#a#b asks for two ids, and an element has one.'],
    ['[', `[ needs an attribute's name after it, as in [data-name="Cuts"].`],
    ['[=x]', `[ needs an attribute's name after it, as in [data-name="Cuts"].`],
    ['[data-name', '[data-name is never closed with ].'],
    ['g[data-name="Cuts"', '[data-name="Cuts" is never closed with ].'],
    ['[data-name="Cuts]', '[data-name="Cuts] is never closed with ".'],
    ['[data-name=]', '[data-name= needs a value after it, as in [data-name="Cuts"].'],
  ])('%s', (selector, reason) => {
    const err = refused(selector);
    expect(err.reason).toBe(reason);
    expect(err.from).toBeGreaterThanOrEqual(0);
    expect(err.to).toBeLessThanOrEqual(Math.max(selector.length, 1));
    expect(err.to).toBeGreaterThanOrEqual(err.from);
  });

  it('the same id twice is one id', () => {
    expect(find(PLATE, '#outline#outline')).toEqual(['outline']);
  });

  it('names the comma itself, wherever the space around it is', () => {
    for (const selector of ['g,', 'g, ', 'g,    ', 'g ,', 'g , ']) {
      const err = refused(selector);
      expect(err.reason).toBe('a comma needs a selector on each side of it.');
      expect(selector.slice(err.from, err.to), selector).toBe(',');
    }
    // A comma first, or two together: the part named holds the comma that's at fault.
    expect(',g'.slice(refused(',g').from, refused(',g').to)).toBe(',');
    expect('g,,path'.slice(refused('g,,path').from, refused('g,,path').to)).toBe(',,');
  });

  it('names a whole part, to the bracket that closes it, and without the space after it', () => {
    const nested = 'path:not(:is(.a, .b)) g';
    expect(nested.slice(refused(nested).from, refused(nested).to)).toBe(':not(:is(.a, .b))');
    const unclosed = 'path:not(.a';
    expect(unclosed.slice(refused(unclosed).from, refused(unclosed).to)).toBe(':not(.a');
    const flag = '[data-name="Cuts" i  ]';
    expect(flag.slice(refused(flag).from, refused(flag).to)).toBe('i');
  });

  it('a backslash with nothing after it', () => {
    const err = refused('#a\\');
    expect(err.reason).toBe('a \\ needs a character after it, as in #a\\.b.');
    expect('#a\\'.slice(err.from, err.to)).toBe('\\');
  });

  it('a selector longer than 4,096 characters is refused before it is read', () => {
    const long = `${'g '.repeat(MAX_SELECTOR_LENGTH / 2)}path`;
    const err = refused(long);
    expect(err.reason).toBe('a selector can be 4,096 characters long at most, and this one is 4,100.');
    expect({ from: err.from, to: err.to }).toEqual({ from: 0, to: long.length });
    // At the limit, it's read.
    expect(parseSelector(`${'g '.repeat(MAX_SELECTOR_LENGTH / 2 - 2)}path`)[0].parts.length).toBe(2047);
  });

  it('a long message is cut short', () => {
    const err = refused(`[data-name="${'x'.repeat(3000)}`);
    expect(err.reason).toBe(`[data-name="${'x'.repeat(28)}… is never closed with ".`);
  });
});

describe("CSS's backslash and quotes", () => {
  const source = `<svg ${SVG}>
    <g id="123"><path id='say "hi"'/><path id="it's"/><path id="a]b"/><path id="a,b"/><path id="back\\slash"/></g>
    <g id="Frame 1" class="a b"><path id="a.b" class="ab abc   c hole hole"/></g>
  </svg>`;

  it.each([
    // A number for a character: \\31 is "1", and the space after it ends the number.
    ['#\\31 23', ['123']],
    ['#\\000031 23 > path', ['say "hi"', "it's", 'a]b', 'a,b', 'back\\slash']],
    ['#\\31 23', ['123']],
    ['#Frame\\ 1', ['Frame 1']],
    ['#Frame\\20 1', ['Frame 1']],
    ['#a\\.b', ['a.b']],
    ['[id="say \\"hi\\""]', ['say "hi"']],
    ['[id=\'say "hi"\']', ['say "hi"']],
    ["[id='it\\'s']", ["it's"]],
    ['[id="it\'s"]', ["it's"]],
    ['[id="a]b"]', ['a]b']],
    ['[id="a,b"], #a\\.b', ['a,b', 'a.b']],
    ['[id="back\\\\slash"]', ['back\\slash']],
    ['[id="\\31 23"]', ['123']],
    // A class is one word. Written with a space in it, it's no class, though the attribute holds both words.
    ['.a\\ b', []],
    ['.a.b', ['Frame 1']],
  ])('%s', (selector, ids) => {
    expect(find(source, selector)).toEqual(ids);
  });

  it('a class is a whole word, however many spaces sit between words', () => {
    expect(find(source, '.ab')).toEqual(['a.b']);
    expect(find(source, '.abc')).toEqual(['a.b']);
    expect(find(source, '.c')).toEqual(['a.b']);
    expect(find(source, '.hole')).toEqual(['a.b']);
    expect(find(source, '.a')).toEqual(['Frame 1']);
    expect(find(source, '.bc')).toEqual([]);
    expect(find(source, '.hol')).toEqual([]);
  });
});

describe('selectors meant to break the reader', { timeout: 60_000 }, () => {
  it('every one is read or refused, quickly, and with the reader’s own error', () => {
    const n = MAX_SELECTOR_LENGTH;
    const hostile = [
      `${'a,'.repeat(n / 2 - 1)}a`,
      '['.repeat(n),
      '\\'.repeat(n),
      ':'.repeat(n),
      `${' '.repeat(n - 1)}g`,
      '('.repeat(n),
      `:not${'('.repeat(n - 4)}`,
      'g>'.repeat(n / 2),
      '#'.repeat(n),
      '.a'.repeat(n / 2),
      `[a="${'\\"'.repeat(n / 2 - 4)}`,
      `[a="${'\\'.repeat(n - 6)}"]`,
      '\\31 '.repeat(n / 4),
      '[a][b]'.repeat(n / 6),
      'x'.repeat(5_000_000),
    ];
    const began = performance.now();
    for (const selector of hostile) {
      try {
        const list = parseSelector(selector);
        expect(list.length).toBeGreaterThan(0);
      } catch (err) {
        if (!(err instanceof SelectorError)) throw new Error(`${selector.slice(0, 20)}…: ${String(err)}`);
        expect(err.reason.length).toBeLessThan(200);
        expect(err.from).toBeGreaterThanOrEqual(0);
        expect(err.to).toBeLessThanOrEqual(selector.length);
        expect(err.to).toBeGreaterThanOrEqual(err.from);
      }
    }
    expect(performance.now() - began).toBeLessThan(2000);
  });

  it('the longest selector there can be, against 100,000 elements a hundred deep', () => {
    // 2,048 parts can't be placed on at most 99 ancestors: known before any part is tried.
    const chains = Array.from({ length: 1000 }, () => `${'<x>'.repeat(98)}<x/>${'</x>'.repeat(98)}`).join('');
    const tree = readSvgXml(`<svg ${SVG}>${chains}</svg>`);
    expect(tree.elementCount).toBe(99_001);
    const began = performance.now();
    expect(selectAll(tree.root, parseSelector(`${'x '.repeat(MAX_SELECTOR_LENGTH / 2 - 1)}x`)).length).toBe(0);
    // And one that can be placed, on every element deep enough: 60 parts need 59 x's above,
    // which the 60th to the 99th of each chain have.
    expect(selectAll(tree.root, parseSelector(`${'x '.repeat(59)}x`)).length).toBe(1000 * (99 - 59));
    expect(performance.now() - began).toBeLessThan(20_000);
  });
});

describe('spaces and > together', () => {
  // The nearest ancestor that fits a part isn't always the one that lets the rest fit.
  const source = `<svg ${SVG}>
    <a id="a1"><b id="b1"><x id="x1"><b id="b2"><c id="c1"><d id="d1"/></c></b></x></b></a>
    <b id="b3"><a id="a2"><c id="c2"><b id="b4"><d id="d2"/><c id="c3"><d id="d3"/></c></b></c></a></b>
    <d id="d4"/>
  </svg>`;
  const domParser = new new JSDOM('').window.DOMParser();
  const doc = domParser.parseFromString(source, 'image/svg+xml');

  it.each([
    // d1's c sits in b2, whose parent is x; it also sits in b1, whose parent is a. Only b1 fits `a > b`.
    'a > b c > d',
    'a > b d',
    'a b > c > d',
    'a b c d',
    'a > b > c > d',
    'b a c > d',
    'b > a > c > b > d',
    'b > a c b > d',
    'a c > b > c > d',
    'svg > a b d',
    'svg > b d',
    'svg > b > d',
    'x b > c d',
    'x > b c > d, b > d',
    'a > c b c d',
    'c > d',
    'b d',
    'b b d',
    'b b b d',
    'a a d',
    'svg d',
    'svg > d',
    'c c d',
    'c > c d',
    'c b > c > d',
  ])('%s finds what jsdom finds', (selector) => {
    const mine = find(source, selector);
    const theirs: string[] = Array.from(doc.querySelectorAll(selector), (el: Element) => el.id);
    // jsdom's order isn't always the file's; ours is. Compare what was found, then our order.
    const byName = (a: string, b: string): number => a.localeCompare(b);
    expect([...mine].sort(byName)).toEqual([...theirs].sort(byName));
    const inFileOrder = [...source.matchAll(/id="(\w+)"/g)].map((m) => m[1]).filter((id) => mine.includes(id));
    expect(mine).toEqual(inFileOrder);
  });

  it('the set above finds something, and not always everything', () => {
    expect(find(source, 'a > b c > d')).toEqual(['d1']);
    expect(find(source, 'b > a c b > d')).toEqual(['d2']);
    expect(find(source, 'a > b > c > d')).toEqual([]);
    expect(find(source, 'svg > d')).toEqual(['d4']);
  });
});

describe("a file's nesting can't make matching slow", { timeout: 60_000 }, () => {
  it('ten `g`s and an element that is not there, over a hundred nested groups', () => {
    // A file's own <style> rules are read with these selectors. Tried ancestor by ancestor,
    // backing up on each failure, this is some ten million million ways to fail.
    const depth = 98;
    const source = `<svg ${SVG}>${'<g>'.repeat(depth)}<path id="deep"/>${'</g>'.repeat(depth)}</svg>`;
    const tree = readSvgXml(source);
    const began = performance.now();
    expect(selectAll(tree.root, parseSelector(`${'g '.repeat(10)}ellipse`))).toEqual([]);
    expect(selectAll(tree.root, parseSelector(`${'g '.repeat(40)}path`)).length).toBe(1);
    expect(selectAll(tree.root, parseSelector(`${'g '.repeat(98)}path`)).length).toBe(1);
    expect(selectAll(tree.root, parseSelector(`${'g '.repeat(99)}path`)).length).toBe(0);
    expect(selectAll(tree.root, parseSelector(`${'g > '.repeat(98)}path`)).length).toBe(1);
    expect(selectAll(tree.root, parseSelector(`svg ${'g '.repeat(49)}> ${'g '.repeat(49)}> path`)).length).toBe(1);
    // Every group against a selector of mixed joins that can't match: g elements, then a rect that isn't there.
    expect(selectAll(tree.root, parseSelector(`${'g g > '.repeat(20)}rect g`)).length).toBe(0);
    expect(performance.now() - began).toBeLessThan(2000);
  });

  it('a long selector over many elements', () => {
    const source = `<svg ${SVG}>${'<g><g><g><path class="a"/><rect class="a"/></g></g></g>'.repeat(20_000)}</svg>`;
    const tree = readSvgXml(source);
    const began = performance.now();
    expect(selectAll(tree.root, parseSelector('svg > g > g g .a, g g g rect.a')).length).toBe(40_000);
    expect(performance.now() - began).toBeLessThan(5000);
  });
});

describe('on real files, a selector finds what a browser finds', () => {
  const root = 'tests/fixtures/svg-import';
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(`${root}/${tool}`)
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );
  const domParser = new new JSDOM('').window.DOMParser();
  // The two files that declare entities aren't read today (note 119, question 3). They're
  // named, not skipped when reading fails: any other file that stops reading fails its test.
  const DECLARES_ENTITIES = new Set([
    'illustrator/A_rake_and_a_shovel_in_saltire.svg',
    'illustrator/Leitner_system_alternative.svg',
  ]);

  /** Every element under `el`, itself first, in the file's order. */
  const all = (el: SvgElement): SvgElement[] => [el, ...el.children.flatMap(all)];

  it('covers 13 files', () => {
    expect(files.filter((file) => !DECLARES_ENTITIES.has(file)).length).toBe(13);
  });

  it.each(files.filter((file) => !DECLARES_ENTITIES.has(file)))('%s', (file) => {
    const source = readFileSync(`${root}/${file}`, 'utf8');
    const tree = readSvgXml(source);
    const doc = domParser.parseFromString(source, 'image/svg+xml');
    const ours = all(tree.root);

    // Pair each kept element with jsdom's, by walking both trees together: a kept element's
    // children are jsdom's children with the dropped ones left out, in the same order.
    const paired = new Map<Element, number>();
    const index = new Map<SvgElement, number>(ours.map((el, i) => [el, i]));
    const pair = (mine: SvgElement, theirs: Element): void => {
      paired.set(theirs, index.get(mine)!);
      const kept = Array.from(theirs.children).filter(
        (child) =>
          child.namespaceURI === 'http://www.w3.org/2000/svg' &&
          ![
            'script',
            'foreignobject',
            'animate',
            'set',
            'animatemotion',
            'animatetransform',
            'animatecolor',
            'discard',
          ].includes(child.localName.toLowerCase()),
      );
      expect(kept.length).toBe(mine.children.length);
      mine.children.forEach((child, i) => pair(child, kept[i]));
    };
    pair(tree.root, doc.documentElement);
    expect(paired.size).toBe(ours.length);

    // Selectors made from what the file holds, and a fixed set.
    const someId = ours
      .map((el) => getAttribute(el, 'id'))
      .find((id) => id !== undefined && /^[A-Za-z][\w-]*$/.test(id));
    const someClass = ours
      .map((el) => getAttribute(el, 'class')?.split(/\s+/)[0])
      .find((word) => word !== undefined && /^[A-Za-z][\w-]*$/.test(word));
    const selectors = [
      'path',
      'g',
      'rect, circle, ellipse, line, polyline, polygon',
      'g path',
      'g > path',
      'svg > g',
      'svg > g > g path',
      'g g g',
      'g > g > path, svg > path',
      '[d]',
      '[fill]',
      '[fill="none"]',
      '[transform]',
      'g[transform] path',
      'g[id] > [id]',
      'defs path, clipPath path, mask path, marker path, symbol path',
      'linearGradient > stop, radialGradient > stop',
      'text > tspan',
      '[style]',
      'path[style][d]',
      '[data-name]',
      'svg path, svg rect',
      'style',
      ...(someId ? [`#${someId}`, `svg #${someId}`, `#${someId} *`.replace(' *', ' path')] : []),
      ...(someClass ? [`.${someClass}`, `g .${someClass}`, `path.${someClass}, rect.${someClass}`] : []),
    ];

    /**
     * What jsdom finds in the whole document, as the reader's element numbers, in the file's
     * order. jsdom's own order isn't always the file's (it gathers a list's selectors one after
     * another), so the numbers are sorted: the reader's order is the file's by how it walks.
     */
    const theirsFor = (selector: string): number[] =>
      Array.from(doc.querySelectorAll(selector))
        .map((el) => paired.get(el))
        // What jsdom finds inside an element the reader dropped has no pair.
        .filter((i): i is number => i !== undefined)
        .sort((a, b) => a - b);

    let total = 0;
    for (const selector of selectors) {
      const mine = selectAll(tree.root, parseSelector(selector)).map((el) => index.get(el)!);
      // The root is the scope, and a scope is never its own result.
      expect(mine, `${file}: ${selector}`).toEqual(theirsFor(selector).filter((i) => i !== 0));
      // In the file's order, each once.
      expect(mine).toEqual([...new Set(mine)].sort((a, b) => a - b));
      total += mine.length;
    }
    // The set isn't vacuous for this file.
    expect(total).toBeGreaterThan(0);

    // And inside an element. The DOM's rule: a selector is matched against the whole document,
    // and the results are those inside the element. (jsdom's own element.querySelectorAll
    // leaves out a path directly under the group it's asked on, for `g > path`, which a
    // browser finds, checked in Chrome; so the rule is applied here to its document-wide answer.)
    const isInside = (inner: SvgElement, outer: SvgElement): boolean => {
      for (let up = inner.parent; up !== null; up = up.parent) if (up === outer) return true;
      return false;
    };
    const scoped = 'g > path, rect';
    const everywhere = theirsFor(scoped);
    const groups = [...paired].filter(([theirs]) => theirs.localName === 'g').map(([, i]) => i);
    for (const i of groups) {
      const mine = selectAll(ours[i], parseSelector(scoped)).map((el) => index.get(el)!);
      expect(mine, `${file}: inside group ${i}`).toEqual(everywhere.filter((n) => isInside(ours[n], ours[i])));
    }
  });

  it("an attribute with a prefix is matched as it's written", () => {
    // In a file read as XML, a browser knows `inkscape:label` as `label` in Inkscape's
    // namespace, and no CSS selector written with the prefix finds it. The docs' rule is
    // simpler: the name as the file writes it. So this is checked against the text.
    const source = readFileSync(`${root}/inkscape/Tetrahedron_and_edge_midpoints.svg`, 'utf8');
    const tree = readSvgXml(source);
    const layers = selectAll(tree.root, parseSelector('g[inkscape:groupmode="layer"]'));
    expect(layers.length).toBe([...source.matchAll(/inkscape:groupmode="layer"/g)].length);
    expect(layers.length).toBeGreaterThan(0);
    const labelled = selectAll(tree.root, parseSelector('[inkscape:label]'));
    expect(labelled.length).toBe([...source.matchAll(/\sinkscape:label="/g)].length);
    const typed = selectAll(tree.root, parseSelector('path[sodipodi:nodetypes]'));
    expect(typed.length).toBe([...source.matchAll(/\ssodipodi:nodetypes="/g)].length);
  });
});
