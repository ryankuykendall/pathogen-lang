/**
 * SVG import, step 2 (project-docs/modules/118-svg-import-build-plan.md): the
 * XML reader. What it keeps, what it drops as it reads, what it refuses and
 * where, and that no file can hang it or make it throw anything but its own
 * error (the plan's hostile-file gate).
 */
import { readdirSync, readFileSync } from 'node:fs';

import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import { readPathData } from '../src/svg-file/path-data';
import { attributeNames, getAttribute, MAX_DEPTH, readSvgXml, SvgFileError } from '../src/svg-file/xml';

import type { SvgElement } from '../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

/** An element's attributes as a Map in the file's order, for the assertions below. */
const attrs = (el: SvgElement): Map<string, string> =>
  new Map(attributeNames(el).map((name) => [name, getAttribute(el, name)!]));

/** Every kept element under `el`, itself first, in the file's order. */
function all(el: SvgElement): SvgElement[] {
  return [el, ...el.children.flatMap(all)];
}

const names = (el: SvgElement): string =>
  all(el)
    .map((e) => e.name)
    .join(' ');

// ── A second opinion ────────────────────────────────────────────────────
//
// jsdom's XML reader (the project's test DOM) reads the same text, and the same
// things are dropped from its tree by rules written out again here, in DOM terms.
// What's left is compared with the reader's tree. A test that only asks "did it
// read or refuse?" can't tell a right tree from a wrong one; this one can.

interface Plain {
  name: string;
  attributes: [string, string][];
  children: Plain[];
}

const DROPPED_BY_NAME = new Set([
  'script',
  'foreignobject',
  'animate',
  'set',
  'animatemotion',
  'animatetransform',
  'animatecolor',
  'discard',
]);

function plainOfOurs(el: SvgElement): Plain {
  return { name: el.name, attributes: [...attrs(el)], children: el.children.map(plainOfOurs) };
}

function plainOfDom(el: Element): Plain | null {
  // SVG's elements: in its namespace, or in none at all (a file that leaves xmlns out).
  const isSvg = el.namespaceURI === 'http://www.w3.org/2000/svg' || (el.namespaceURI === null && el.prefix === null);
  if (!isSvg || DROPPED_BY_NAME.has(el.localName.toLowerCase())) return null;
  // A link inside the file: a # after nothing but spaces and control characters.
  const pointsInside = (value: string): boolean => /^[\0- ]*#/.test(value);
  const attributes = Array.from(el.attributes)
    .filter(
      (attr) =>
        attr.name !== 'xmlns' &&
        !attr.name.startsWith('xmlns:') &&
        !/^on/i.test(attr.name) &&
        (!/^(?:.*:)?href$/i.test(attr.name) || pointsInside(attr.value)),
    )
    .map((attr): [string, string] => [attr.name, attr.value]);
  const children: Plain[] = [];
  for (const child of Array.from(el.children)) {
    const plain = plainOfDom(child);
    if (plain) children.push(plain);
  }
  return { name: el.localName, attributes, children };
}

// One window for every parse: a window per file runs a long loop out of memory.
const domParser = new new JSDOM('').window.DOMParser();

/** The tree jsdom reads, or its reason for refusing the text. */
function plainOfJsdom(source: string): Plain | string {
  const doc = domParser.parseFromString(source, 'image/svg+xml');
  const error = doc.getElementsByTagName('parsererror')[0] as Element | undefined;
  if (error) return `refused: ${error.textContent ?? ''}`;
  return plainOfDom(doc.documentElement) ?? 'refused: not an SVG root';
}

function refused(source: string): SvgFileError {
  try {
    readSvgXml(source);
  } catch (err) {
    expect(err).toBeInstanceOf(SvgFileError);
    return err as SvgFileError;
  }
  throw new Error('read without an error');
}

describe('what the reader keeps', () => {
  it('reads elements, attributes in order, parents and children', () => {
    const { root, elementCount } = readSvgXml(
      `<svg ${SVG} viewBox="0 0 10 10"><g id="a" class="x y"><path d="M0 0"/><rect width="1" height="2"/></g><circle r="3"/></svg>`,
    );
    expect(root.name).toBe('svg');
    expect(root.parent).toBeNull();
    expect([...attrs(root)]).toEqual([['viewBox', '0 0 10 10']]);
    expect(names(root)).toBe('svg g path rect circle');
    expect(elementCount).toBe(5);
    const g = root.children[0];
    expect([...attrs(g)]).toEqual([
      ['id', 'a'],
      ['class', 'x y'],
    ]);
    expect(g.children.map((c) => c.parent)).toEqual([g, g]);
    expect(attrs(root.children[1]).get('r')).toBe('3');
  });

  it('reads the prolog: an XML line, comments, a DOCTYPE without entities, and a BOM', () => {
    const bom = String.fromCodePoint(0xfeff);
    const { root } = readSvgXml(
      `${bom}<?xml version="1.0" encoding="UTF-8"?>\n<!-- made by hand -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg ${SVG}/>\n<!-- the end -->\n`,
    );
    expect(root.name).toBe('svg');
    expect(root.line).toBe(4);
    expect(root.column).toBe(1);
  });

  it("a DOCTYPE's own brackets, quotes and comments don't end it early", () => {
    const { root } = readSvgXml(
      `<!DOCTYPE svg [\n <!-- a > and a ] and a ' in a comment -->\n <!ELEMENT svg ANY>\n <!ATTLIST svg note CDATA "a ] > here">\n]>\n<svg ${SVG}><g/></svg>`,
    );
    expect(names(root)).toBe('svg g');
  });

  it("reads XML's five entities and numbered characters, in values and in text", () => {
    const { root } = readSvgXml(
      `<svg ${SVG} a="&lt;&gt;&amp;&quot;&apos;" b="&#65;&#x42;&#x1F600;"><title>Fish &amp; chips &#169;</title></svg>`,
    );
    expect(attrs(root).get('a')).toBe('<>&"\'');
    expect(attrs(root).get('b')).toBe(`AB${String.fromCodePoint(0x1f600)}`);
    expect(root.children[0].text).toBe(`Fish & chips ${String.fromCodePoint(169)}`);
  });

  it('takes either quote, and the other one inside it', () => {
    const { root } = readSvgXml(`<svg ${SVG} a='say "hi"' b="it's"/>`);
    expect(attrs(root).get('a')).toBe('say "hi"');
    expect(attrs(root).get('b')).toBe("it's");
  });

  it('a line break or a tab inside a value reads as a space', () => {
    const { root } = readSvgXml(`<svg ${SVG}><path d="M0 0\r\n\tL1 1\n L2 2"/></svg>`);
    expect(attrs(root.children[0]).get('d')).toBe('M0 0  L1 1  L2 2');
  });

  it("keeps the text directly inside an element: a style's rules, CDATA as written", () => {
    const { root } = readSvgXml(
      `<svg ${SVG}>\n  <style>.a { fill: red }</style>\n  <style><![CDATA[.b > .c { fill: <blue> & }]]></style>\n  <text>one <tspan>two</tspan> three</text>\n</svg>`,
    );
    const [first, second, text] = root.children;
    expect(first.text).toBe('.a { fill: red }');
    expect(second.text).toBe('.b > .c { fill: <blue> & }');
    expect(text.text).toBe('one  three');
    expect(text.children[0].text).toBe('two');
    // Space between elements isn't text.
    expect(root.text).toBe('');
  });

  it('gives each element its line and column, with either line ending', () => {
    for (const eol of ['\n', '\r\n']) {
      const { root } = readSvgXml([`<svg ${SVG}>`, '  <g>', '    <path d="M0 0"/>', '  </g>', '</svg>'].join(eol));
      const path = root.children[0].children[0];
      expect({ line: root.line, column: root.column }).toEqual({ line: 1, column: 1 });
      expect({ line: path.line, column: path.column }).toEqual({ line: 3, column: 5 });
    }
  });

  it('counts a line for \\r alone, and starts line 1 after a BOM', () => {
    const old = readSvgXml(`<svg ${SVG}>\r<g>\r  <path/>\r</g>\r</svg>`);
    const path = old.root.children[0].children[0];
    expect({ line: path.line, column: path.column }).toEqual({ line: 3, column: 3 });
    const bom = readSvgXml(`${String.fromCodePoint(0xfeff)}<svg ${SVG}><g/></svg>`);
    expect({ line: bom.root.line, column: bom.root.column }).toEqual({ line: 1, column: 1 });
    expect(bom.root.children[0].column).toBe(41);
  });

  it('a numbered character can have zeros in front, and stays what it is inside a value', () => {
    const { root } = readSvgXml(`<svg ${SVG} a="&#x0000041;&#0000066;" b="x&#10;y&#9;z" c="x\ny\tz"/>`);
    expect(attrs(root).get('a')).toBe('AB');
    // Written as a number, a line break stays one; written as itself, it reads as a space.
    expect(attrs(root).get('b')).toBe('x\ny\tz');
    expect(attrs(root).get('c')).toBe('x y z');
  });

  it('keeps the space between two pieces of text, and reads \\r\\n as one line break in CDATA too', () => {
    const { root } = readSvgXml(
      `<svg ${SVG}><title>a<!-- -->  <!-- -->b</title><style>\r\n  <![CDATA[.a {\r\n fill: red }]]>\r\n</style></svg>`,
    );
    expect(root.children[0].text).toBe('a  b');
    expect(root.children[1].text).toBe('.a {\n fill: red }\n');
  });

  it("a quote inside an instruction in the DOCTYPE doesn't hide what follows it", () => {
    // Read as the start of a quoted string, the ' would have run on past the ENTITY to the one in "it's".
    const err = refused(`<!DOCTYPE svg [ <?x '?> <!ENTITY e "&f;"> ]><svg ${SVG}><title>it's</title></svg>`);
    expect(err.text).toMatch(/^the entity "e" in this file's DOCTYPE isn't plain text/);
    const { root } = readSvgXml(`<!DOCTYPE svg [ <?x '?> ]><svg ${SVG}><title>it's</title></svg>`);
    expect(root.children[0].text).toBe("it's");
  });

  it('indexes elements by id; the first of two wins', () => {
    const { root, ids } = readSvgXml(`<svg ${SVG}><g id="a"/><path id="b"/><rect id="a"/><circle id=""/></svg>`);
    expect([...ids.keys()]).toEqual(['a', 'b']);
    expect(ids.get('a')).toBe(root.children[0]);
  });

  it('a file with no xmlns reads as SVG', () => {
    expect(names(readSvgXml('<svg><g><path d="M0 0"/></g></svg>').root)).toBe('svg g path');
  });

  it("reads SVG's elements written with a prefix", () => {
    const { root } = readSvgXml(
      `<svg:svg xmlns:svg="http://www.w3.org/2000/svg"><svg:g><svg:path d="M0 0"/></svg:g></svg:svg>`,
    );
    expect(names(root)).toBe('svg g path');
  });
});

describe('what the reader drops as it reads', () => {
  it('scripts and foreignObject, with everything inside them', () => {
    const { root, ids, elementCount } = readSvgXml(
      `<svg ${SVG}><script id="s">alert(1)</script><g><foreignObject><div xmlns="http://www.w3.org/1999/xhtml" id="d"><svg ${SVG}><path id="deep"/></svg></div></foreignObject><path id="kept"/></g><script><![CDATA[ if (a < b) {} ]]></script></svg>`,
    );
    expect(names(root)).toBe('svg g path');
    expect([...ids.keys()]).toEqual(['kept']);
    expect(elementCount).toBe(3);
  });

  it("other tools' elements, and other languages', but not their attributes on SVG's elements", () => {
    const { root } = readSvgXml(
      `<svg ${SVG} xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
        `<sodipodi:namedview id="view"><inkscape:grid/></sodipodi:namedview>` +
        `<metadata><rdf:RDF><path id="not-svg-parent"/></rdf:RDF></metadata>` +
        `<g inkscape:label="Cuts" inkscape:groupmode="layer" data-name="cuts"><path sodipodi:nodetypes="cc" d="M0 0"/></g>` +
        `<unknown:thing/></svg>`,
    );
    expect(names(root)).toBe('svg metadata g path');
    const g = root.children[1];
    expect(attrs(g).get('inkscape:label')).toBe('Cuts');
    expect(attrs(g).get('inkscape:groupmode')).toBe('layer');
    expect(attrs(g).get('data-name')).toBe('cuts');
    expect(attrs(g.children[0]).get('sodipodi:nodetypes')).toBe('cc');
  });

  it('an element in another default namespace, and all inside it', () => {
    const { root } = readSvgXml(`<svg ${SVG}><div xmlns="http://www.w3.org/1999/xhtml"><p>hi</p></div><g/></svg>`);
    expect(names(root)).toBe('svg g');
  });

  it('event attributes, whatever their case', () => {
    const { root } = readSvgXml(`<svg ${SVG} onload="x()" ONCLICK="y()" onBegin="z()" opacity="1" order="2"/>`);
    // `order` starts with "o", not with "on": it stays.
    expect([...attrs(root).keys()]).toEqual(['opacity', 'order']);
  });

  it('links out of the file; one inside it is kept', () => {
    const { root } = readSvgXml(
      `<svg ${SVG} xmlns:xlink="http://www.w3.org/1999/xlink">` +
        `<a href="https://example.com/"><path d="M0 0"/></a>` +
        `<image xlink:href="data:image/png;base64,AAAA" href=" javascript:alert(1)"/>` +
        `<use href="#a"/><use xlink:href=" #b"/><use href="other.svg#c"/>` +
        `</svg>`,
    );
    const [a, image, useA, useB, useC] = root.children;
    expect(attrs(a).has('href')).toBe(false);
    // The <a> itself stays: it's a group, and it draws what's inside it.
    expect(a.children[0].name).toBe('path');
    expect(image.attributes).toEqual([]);
    expect(getAttribute(useA, 'href')).toBe('#a');
    expect(getAttribute(useB, 'xlink:href')).toBe(' #b');
    expect(getAttribute(useC, 'href')).toBeUndefined();
  });

  it('a link is inside the file only if a browser would read it so', () => {
    const nbsp = String.fromCodePoint(0xa0);
    const { root } = readSvgXml(
      `<svg ${SVG} xmlns:x="http://www.w3.org/1999/xlink">` +
        // A no-break space is part of the address to a browser: this one points out of the file.
        `<use href="${nbsp}#a"/>` +
        // Capitals, and a prefix other than xlink.
        `<use HREF="https://example.com/"/><use x:href="https://example.com/"/><use X:Href="//example.com"/>` +
        // Spaces, a tab and a line break before the # are stripped by a browser too.
        `<use href="\t\n #b"/><use x:href="#c"/>` +
        `</svg>`,
    );
    expect(root.children.map((use) => [...attrs(use)])).toEqual([
      [],
      [],
      [],
      [],
      [['href', '   #b']],
      [['x:href', '#c']],
    ]);
  });

  it('elements that would be scripts to an HTML reader, whatever their capitals', () => {
    const { root } = readSvgXml(
      `<svg ${SVG} xmlns:s="http://www.w3.org/2000/svg"><SCRIPT>alert(1)</SCRIPT><Script/><ForeignObject><p/></ForeignObject><s:script/><s:SCRIPT/><g/></svg>`,
    );
    expect(names(root)).toBe('svg g');
  });

  it('animation, whose attributes can hold a link the check on href never sees', () => {
    const { root, elementCount } = readSvgXml(
      `<svg ${SVG}><a><set attributeName="href" to="javascript:alert(1)"/><rect width="1" height="1"><animate attributeName="x" values="0;10"/><animateTransform attributeName="transform" type="rotate"/><animateMotion><mpath href="#p"/></animateMotion></rect></a><discard/><animateColor/></svg>`,
    );
    expect(names(root)).toBe('svg a rect');
    expect(elementCount).toBe(3);
  });

  it("a name with two colons isn't SVG's, and xmlns: with no prefix declares nothing", () => {
    const { root } = readSvgXml(
      `<svg ${SVG} xmlns:a="http://www.w3.org/2000/svg" xmlns:="http://example.com/other"><a:b:script/><a:g/><g/></svg>`,
    );
    // The default namespace is still SVG's: `xmlns:=` didn't replace it.
    expect(names(root)).toBe('svg g g');
    expect([...attrs(root)]).toEqual([]);
  });

  it('namespace declarations are not attributes', () => {
    const { root } = readSvgXml(`<svg ${SVG} xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1"/>`);
    expect([...attrs(root).keys()]).toEqual(['version']);
  });
});

describe('what the reader refuses, and where', () => {
  it('writes a mistake as the docs do: the file, the line and column, the reason', () => {
    const source = [`<svg ${SVG}>`, '  <g>', '    <path d="M0 0">', '  </g>', '</svg>'].join('\n');
    const err = refused(source);
    expect(err.describe('art/plate.svg')).toBe("art/plate.svg line 4, col 3: </g> closes a <path> that's still open.");
    expect({ line: err.line, column: err.column }).toEqual({ line: 4, column: 3 });
  });

  it("a file that isn't SVG", () => {
    const err = refused('<html><body/></html>');
    expect(err.describe('art/plate.svg')).toBe(
      "art/plate.svg isn't an SVG file: its first element is <html>, not <svg>.",
    );
    expect(err.line).toBeUndefined();
    expect(refused(`<g ${SVG}/>`).text).toBe("isn't an SVG file: its first element is <g>, not <svg>.");
    // An <svg> in some other namespace isn't SVG's.
    expect(refused('<x:svg xmlns:x="http://example.com/other"/>').text).toBe(
      "isn't an SVG file: its first element is <x:svg>, not <svg>.",
    );
    expect(refused('').text).toBe("isn't an SVG file: it has no elements.");
    expect(refused('  \n<!-- nothing -->\n').text).toBe("isn't an SVG file: it has no elements.");
  });

  it('an entity that is plain text is read, as Illustrator declares them', () => {
    // What Illustrator 14 to 16 writes: short names for namespace addresses, used in the root's tag.
    const source = [
      '<?xml version="1.0"?>',
      '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [',
      '  <!ENTITY ns_svg "http://www.w3.org/2000/svg">',
      "  <!ENTITY ns_xlink 'http://www.w3.org/1999/xlink'>",
      '  <!ENTITY maker "Fish &#38; chips">',
      ']>',
      '<svg xmlns="&ns_svg;" xmlns:xlink="&ns_xlink;" data-a="[&ns_xlink;]"><title>by &ns_svg;!</title></svg>',
    ].join('\n');
    // `maker` holds an &, so it isn't plain text: the whole file is refused, on the entity's own line.
    expect(refused(source).describe('art/plate.svg')).toBe(
      'art/plate.svg line 5: the entity "maker" in this file\'s DOCTYPE isn\'t plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.',
    );
    const { root } = readSvgXml(source.replace('  <!ENTITY maker "Fish &#38; chips">\n', ''));
    // The entity gave the root its namespace: it's read as SVG's.
    expect(root.name).toBe('svg');
    expect(attrs(root).get('data-a')).toBe('[http://www.w3.org/1999/xlink]');
    expect(root.children[0].text).toBe('by http://www.w3.org/2000/svg!');
  });

  it.each([
    ['<!ENTITY a "&b;">', 'a'],
    ['<!ENTITY a "x &#60; y">', 'a'],
    ['<!ENTITY a "<g/>">', 'a'],
    ['<!ENTITY a "100%">', 'a'],
    ['<!ENTITY a SYSTEM "file:///etc/passwd">', 'a'],
    ['<!ENTITY a PUBLIC "-//X//Y" "http://example.com/a">', 'a'],
    ['<!ENTITY % p "x">', '% p'],
    ['<!ENTITY % p SYSTEM "http://example.com/p.dtd">', '% p'],
    ['<!ENTITY a "x" NDATA gif>', 'a'],
    ['<!ENTITY a "never closed>', 'a'],
    ['<!ENTITY "x">', ''],
    ['<!ENTITYa "x">', ''],
  ])('%s is refused by name', (declaration, name) => {
    const err = refused(`<!DOCTYPE svg [\n${declaration}\n]>\n<svg ${SVG}/>`);
    expect(err.text).toBe(
      `the entity "${name}" in this file's DOCTYPE isn't plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.`,
    );
    expect({ line: err.line, column: err.column }).toEqual({ line: 2, column: undefined });
  });

  it("the first declaration of a name counts, and XML's own five can't be changed", () => {
    const { root } = readSvgXml(
      `<!DOCTYPE svg [ <!ENTITY a "one"> <!ENTITY a "two"> <!ENTITY lt "less"> <!ENTITY amp "and"> ]><svg ${SVG} a="&a;" b="&lt;&amp;"/>`,
    );
    expect(attrs(root).get('a')).toBe('one');
    expect(attrs(root).get('b')).toBe('<&');
  });

  it('entities that grow as they are expanded are never expanded', () => {
    const lol = Array.from({ length: 9 }, (_, i) => `<!ENTITY lol${i + 1} "${`&lol${i};`.repeat(10)}">`).join('\n');
    const source = `<!DOCTYPE svg [\n<!ENTITY lol0 "lol">\n${lol}\n]>\n<svg ${SVG}><title>&lol9;</title></svg>`;
    const began = performance.now();
    // lol0 is plain text; lol1 is ten uses of it, which is where the growing starts.
    expect(refused(source).text).toMatch(/^the entity "lol1" in this file's DOCTYPE isn't plain text/);
    // Expanded, it would be 3 GB. The limit is loose: a slow machine, not a slow reader.
    expect(performance.now() - began).toBeLessThan(1000);
  });

  it('a long entity used often is refused once it comes to more than the file', () => {
    // No entity inside another, so the check above passes. But 50,000 characters, used a
    // thousand times, is 50 MB from a file of 60,000.
    const big = 'x'.repeat(50_000);
    const source = `<!DOCTYPE svg [<!ENTITY big "${big}">]><svg ${SVG}><title>${'&big;'.repeat(1000)}</title></svg>`;
    const began = performance.now();
    const err = refused(source);
    expect(err.text).toBe(
      "this file's entities come to more text than the file itself, which Pathogen doesn't read. Save the file again as plain SVG.",
    );
    expect(performance.now() - began).toBeLessThan(1000);
    // Used once, it's read.
    const once = readSvgXml(`<!DOCTYPE svg [<!ENTITY big "${big}">]><svg ${SVG}><title>&big;</title></svg>`);
    expect(once.root.children[0].text.length).toBe(50_000);
    // And a value with line breaks, used in a value: counted once, though the value is gone over twice.
    const twice = readSvgXml(`<!DOCTYPE svg [<!ENTITY big "${big}">]><svg ${SVG} a="&big;\n"/>`);
    expect(attrs(twice.root).get('a')!.length).toBe(50_001);
  });

  it('a -- inside a comment', () => {
    const marked = `<svg ${SVG}><!-- a @@-- b --></svg>`;
    const at = marked.indexOf('@@');
    const err = refused(marked.replace('@@', ''));
    expect(err.text).toBe('a -- inside a comment. XML keeps -- for the end of one: -->.');
    expect(err.column).toBe(at + 1);
    expect(refused(`<svg ${SVG}><!-- a ---></svg>`).text).toBe(err.text);
    // One dash, and a comment with nothing in it, are fine.
    expect(readSvgXml(`<svg ${SVG}><!-- a - b --><!----><g/></svg>`).elementCount).toBe(2);
  });

  it('an entity the file never declared is refused where it is used', () => {
    // No DOCTYPE to refuse: this is the check on the reference itself.
    expect(refused(`<svg ${SVG}><title>&lol9;</title></svg>`).text).toMatch(/^&lol9; isn't an entity XML has\./);
    expect(refused(`<svg ${SVG} a="&constructor;"/>`).text).toMatch(/^&constructor; isn't an entity XML has\./);
  });

  it('elements nested more than 100 deep, with the line', () => {
    const open = Array.from({ length: MAX_DEPTH }, () => '<g>').join('\n');
    const close = '</g>'.repeat(MAX_DEPTH);
    // The root and 99 groups: 100 deep, read.
    const fits = `<svg ${SVG}>\n${Array.from({ length: MAX_DEPTH - 1 }, () => '<g>').join('\n')}${'</g>'.repeat(MAX_DEPTH - 1)}</svg>`;
    expect(readSvgXml(fits).elementCount).toBe(MAX_DEPTH);
    // One more group is 101.
    const err = refused(`<svg ${SVG}>\n${open}${close}</svg>`);
    expect(err.describe('art/plate.svg')).toBe(
      `art/plate.svg line ${MAX_DEPTH + 1}: elements are nested more than 100 deep, which Pathogen doesn't read.`,
    );
  });

  it.each([
    // `@@` marks the place the message should name; it's taken out before the file is read.
    [`<svg ${SVG}><g>@@</svg>`, "</svg> closes a <g> that's still open."],
    [`<svg ${SVG}>\n<g>\n<path/>@@`, 'the file ends with <g> (line 2) still open.'],
    [`<svg ${SVG}/>@@</g>`, '</g> has nothing to close: no element is open here.'],
    [`<svg ${SVG}/>\n@@<g/>`, 'a second element, <g>, after the closing </svg>. An SVG file has one <svg>.'],
    [`<svg ${SVG}/>\n@@more`, 'there is text after the closing </svg>.'],
    [
      `@@hello <svg ${SVG}/>`,
      'there is text before the first element. An SVG file starts with <svg, after an optional <?xml … ?> line.',
    ],
    [`<svg ${SVG}><path d=@@M0/></svg>`, 'in <path>, the value of d isn\'t in quotes. Write d="…".'],
    [`<svg ${SVG}><path @@d/></svg>`, 'in <path>, the attribute d has no value. Write d="…".'],
    [`<svg ${SVG}><path d="M0"@@d="M1"/></svg>`, 'in <path>, the attribute d needs a space before it.'],
    [`<svg ${SVG}><path d="M0" @@d="M1"/></svg>`, '<path> has the attribute d twice.'],
    [
      `<svg ${SVG}><path d="M0 0/>@@<g id="a"/></svg>`,
      'in <path>, the value of d holds a <. Inside a value, write &lt;.',
    ],
    [`<svg ${SVG}><path d=@@"M0 0`, 'in <path>, the value of d that starts here is never closed with ".'],
    [`<svg ${SVG}>@@<path d="M0 0" `, 'the tag <path> that starts here is never finished with >.'],
    [`<svg ${SVG}><path @@/ ></svg>`, "in <path>, a / that isn't followed by >."],
    [`<svg ${SVG}><path @@=""/></svg>`, 'in <path>, "=" where an attribute\'s name or > should be.'],
    [`<svg ${SVG}>a @@< b</svg>`, "a < that doesn't start a tag. For the character itself, write &lt;."],
    [`<svg ${SVG}>@@<1/></svg>`, "a < that doesn't start a tag. For the character itself, write &lt;."],
    [`<svg ${SVG}>@@</svg`, 'a closing tag that starts here is never finished with >.'],
    [`<svg ${SVG}>@@<!-- oops</svg>`, 'the comment that starts here is never closed with -->.'],
    [`<svg ${SVG}>@@<![CDATA[ oops</svg>`, 'the <![CDATA[ that starts here is never closed with ]]>.'],
    [`<svg ${SVG}>@@<?php oops</svg>`, 'the <? that starts here is never closed with ?>.'],
    [`@@<!DOCTYPE svg [ <!ELEMENT svg ANY>`, 'the DOCTYPE that starts here is never closed.'],
    [`<svg ${SVG}>@@<!DOCTYPE svg></svg>`, 'a DOCTYPE comes before the first element, not here.'],
    [`<!DOCTYPE svg>@@<!DOCTYPE svg><svg ${SVG}/>`, 'a second DOCTYPE. A file has one.'],
    [
      `<svg ${SVG}><title>a@@&nbsp;b</title></svg>`,
      "&nbsp; isn't an entity XML has. It has &lt; &gt; &amp; &quot; and &apos;; for any other character, write the character itself.",
    ],
    [
      `<svg ${SVG}><title>AT@@&T</title></svg>`,
      "an & that doesn't start an entity. For the character itself, write &amp;.",
    ],
    [`<svg ${SVG}\n  a="x @@&amp y"/>`, "an & that doesn't start an entity. For the character itself, write &amp;."],
    [`<svg ${SVG} a="@@&#0;"/>`, "&#0; isn't a character."],
    [`<svg ${SVG} a="@@&#xD800;"/>`, "&#xD800; isn't a character."],
    [`<svg ${SVG} a="@@&#x110000;"/>`, "&#x110000; isn't a character."],
    [`<svg ${SVG} a="@@&#xZZ;"/>`, "&#xZZ; isn't a character."],
    [`<svg ${SVG}>\r\n  <g>\r\n    @@</path>\r\n</svg>`, "</path> closes a <g> that's still open."],
    [
      `<svg ${SVG}><g@@${String.fromCodePoint(0xa0)}id="a"/></svg>`,
      "in <g>, the character U+00A0 where an attribute's name or > should be.",
    ],
    [`<svg ${SVG}><title>a@@${String.fromCodePoint(0)}b</title></svg>`, "a character XML doesn't allow (U+0000)."],
    [`<svg ${SVG}/>\n<!-- @@${String.fromCodePoint(1)} -->`, "a character XML doesn't allow (U+0001)."],
    [`@@<!DOCTYPEfoo><svg ${SVG}/>`, "a < that doesn't start a tag. For the character itself, write &lt;."],
    [
      `<svg ${SVG}><style>.a { fill: red } @@]]></style></svg>`,
      'a ]]> with no <![CDATA[ before it. For the characters themselves, write ]]&gt;.',
    ],
  ])('%s', (marked, text) => {
    const at = marked.indexOf('@@');
    expect(at).toBeGreaterThanOrEqual(0);
    const before = marked.slice(0, at);
    const line = before.split('\n').length;
    const column = before.length - before.lastIndexOf('\n');
    const err = refused(before + marked.slice(at + 2));
    expect({ text: err.text, line: err.line, column: err.column }).toEqual({ text, line, column });
  });
});

// Each test's own limit (`within`) is what it asserts; the longer one here only keeps the
// test runner's default of 5 s from failing a 5 MB case on a busy machine.
describe('files meant to break a reader', { timeout: 60_000 }, () => {
  const within = (ms: number, run: () => void): void => {
    const began = performance.now();
    run();
    expect(performance.now() - began).toBeLessThan(ms);
  };

  it('nesting 10,000 deep is refused at 101, at once', () => {
    within(1000, () => {
      const err = refused(`<svg ${SVG}>${'<g>'.repeat(10_000)}${'</g>'.repeat(10_000)}</svg>`);
      expect(err.text).toBe("elements are nested more than 100 deep, which Pathogen doesn't read.");
    });
  });

  it('a 5 MB attribute reads in a time that grows with its length', () => {
    const d = `M0 0${' l1 1'.repeat(1_000_000)}`;
    expect(d.length).toBeGreaterThan(5_000_000);
    within(3000, () => {
      const { root } = readSvgXml(`<svg ${SVG}><path d="${d}"/></svg>`);
      expect(attrs(root.children[0]).get('d')!.length).toBe(d.length);
    });
  });

  it('a 5 MB attribute that is never closed is refused, not searched again and again', () => {
    within(1000, () => {
      const err = refused(`<svg ${SVG}><path d="${'1 '.repeat(2_500_000)}`);
      expect(err.text).toBe('in <path>, the value of d that starts here is never closed with ".');
    });
  });

  it('200,000 elements side by side', () => {
    within(5000, () => {
      const { elementCount } = readSvgXml(`<svg ${SVG}>${'<path d="M0 0"/>'.repeat(200_000)}</svg>`);
      expect(elementCount).toBe(200_001);
    });
  });

  it('100,000 attributes on one element', () => {
    const many = Array.from({ length: 100_000 }, (_, i) => `a${i}="1"`).join(' ');
    within(5000, () => {
      const { root } = readSvgXml(`<svg ${SVG} ${many}/>`);
      expect(root.attributes.length).toBe(200_000);
      // And the same again with the last name written twice: found, not searched for 100,000 times over.
      expect(refused(`<svg ${SVG} ${many} a99999="2"/>`).text).toBe('<svg> has the attribute a99999 twice.');
    });
  });

  it('5 MB of entities, of < signs, of text, of comments', () => {
    within(5000, () => {
      expect(
        readSvgXml(`<svg ${SVG}><title>${'&amp;'.repeat(1_000_000)}</title></svg>`).root.children[0].text.length,
      ).toBe(1_000_000);
      expect(refused(`<svg ${SVG}>${'<'.repeat(5_000_000)}`).text).toMatch(/^a < that doesn't start a tag/);
      expect(readSvgXml(`<svg ${SVG}>${'x'.repeat(5_000_000)}</svg>`).root.text.length).toBe(5_000_000);
      expect(readSvgXml(`<svg ${SVG}>${'<!-- c -->'.repeat(500_000)}</svg>`).elementCount).toBe(1);
    });
  });

  it('20,000 namespace prefixes, and 50,000 elements that each declare one more', () => {
    // Found in review: a copy of every prefix in force, made for each element that
    // declares one, took 62 seconds on this file of about 1 MB.
    const prefixes = Array.from({ length: 20_000 }, (_, i) => `xmlns:a${i}="u"`).join(' ');
    within(5000, () => {
      const { elementCount } = readSvgXml(`<svg ${SVG} ${prefixes}>${'<g xmlns:q="x"/>'.repeat(50_000)}</svg>`);
      expect(elementCount).toBe(50_001);
    });
  });

  it('a prefix is still found from 99 elements up, and the nearest declaration wins', () => {
    const svgNs = 'http://www.w3.org/2000/svg';
    const deep = `${'<g>'.repeat(97)}<s:path id="far"/><g xmlns:s="http://example.com/other"><s:path id="near"/></g>${'</g>'.repeat(97)}`;
    const { ids } = readSvgXml(`<svg ${SVG} xmlns:s="${svgNs}">${deep}</svg>`);
    // `s:` is SVG's from the root, so the first path is kept; redeclared nearer, the second isn't SVG's.
    expect([...ids.keys()]).toEqual(['far']);
  });

  it('a 5 MB file of empty lines, and a place on its last line', () => {
    within(5000, () => {
      const err = refused(`<svg ${SVG}>${'\n'.repeat(5_000_000)}</g>`);
      expect({ line: err.line, column: err.column }).toEqual({ line: 5_000_001, column: 1 });
    });
  });

  it('a deep run of dropped elements is still counted, and still refused', () => {
    const err = refused(`<svg ${SVG}><foreignObject>${'<div>'.repeat(500)}</foreignObject></svg>`);
    expect(err.text).toBe("elements are nested more than 100 deep, which Pathogen doesn't read.");
  });
});

describe('real files', () => {
  const root = 'tests/fixtures/svg-import';
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(`${root}/${tool}`)
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );
  // Illustrator up to about version 16 declares entities: plain text, which is read
  // (note 119, question 3). These two were refused before that answer.
  const DECLARES_ENTITIES = [
    'illustrator/A_rake_and_a_shovel_in_saltire.svg',
    'illustrator/Leitner_system_alternative.svg',
  ];

  it('the set is the 15 files, and the two that declare entities are among them', () => {
    expect(files.length).toBe(15);
    for (const file of DECLARES_ENTITIES) {
      expect(files).toContain(file);
      expect(readFileSync(`${root}/${file}`, 'utf8')).toContain('<!ENTITY');
    }
  });

  it.each(files)('%s reads, and so does every path in it', (file) => {
    const source = readFileSync(`${root}/${file}`, 'utf8');
    const tree = readSvgXml(source);
    const elements = all(tree.root);
    expect(elements.length).toBe(tree.elementCount);
    expect(tree.root.name).toBe('svg');
    // Nothing that should have been dropped is in the tree.
    for (const el of elements) {
      expect(el.name).not.toMatch(/:|^script$|^foreignObject$/);
      for (const [name, value] of attrs(el)) {
        expect(name).not.toMatch(/^on|^xmlns/i);
        if (name === 'href' || name.endsWith(':href')) expect(value.trimStart()[0]).toBe('#');
      }
    }
    // Every path's data, now found by the reader, reads strictly.
    const paths = elements.filter((el) => el.name === 'path' && getAttribute(el, 'd') !== undefined);
    expect(paths.length).toBe([...source.matchAll(/<(?:svg:)?path\b[^>]*?\sd="/g)].length);
    for (const path of paths) expect(() => readPathData(getAttribute(path, 'd')!)).not.toThrow();
  });

  // 2,250 copies through two readers: 2.5 s alone, several times that beside the whole suite.
  it('a damaged copy of a real file is read or refused, and read as jsdom reads it', { timeout: 120_000 }, () => {
    // A small seeded generator, so a failure can be run again.
    let seed = 0x5eed1234;
    const random = (): number => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const junk = [
      '<',
      '>',
      '"',
      "'",
      '&',
      '/',
      '=',
      '<!--',
      '-->',
      '<![CDATA[',
      ']]>',
      '<?',
      '<!DOCTYPE',
      '[',
      ']',
      '&#x',
      ';',
      ' ',
      '\n',
      '</g>',
      '<g>',
      '\0',
    ];
    let read = 0;
    let turnedDown = 0;
    let agreed = 0;
    const began = performance.now();
    for (const file of files) {
      const source = readFileSync(`${root}/${file}`, 'utf8');
      for (let round = 0; round < 150; round++) {
        let text = source;
        const edits = 1 + Math.floor(random() * 4);
        for (let e = 0; e < edits; e++) {
          const at = Math.floor(random() * text.length);
          const kind = random();
          if (kind < 0.3) text = text.slice(0, at) + text.slice(at + 1 + Math.floor(random() * 20));
          else if (kind < 0.7) text = text.slice(0, at) + junk[Math.floor(random() * junk.length)] + text.slice(at);
          else if (kind < 0.85) text = text.slice(0, at);
          else text = text.slice(0, at) + text.slice(Math.floor(random() * text.length));
        }
        const where = `${file}, round ${round}`;
        let ours: Plain | null = null;
        let reason = '';
        try {
          const tree = readSvgXml(text);
          expect(tree.root.name).toBe('svg');
          ours = plainOfOurs(tree.root);
          read++;
        } catch (err) {
          if (!(err instanceof SvgFileError)) throw new Error(`${where}: ${String(err)}`);
          expect(err.text.length).toBeGreaterThan(0);
          reason = err.text;
          turnedDown++;
        }

        // The same copy through jsdom's XML reader, with the same things dropped.
        const theirs = plainOfJsdom(text);
        if (ours && typeof theirs !== 'string') {
          // Both read it: then they read the same tree, name for name and value for value.
          expect(ours, where).toEqual(theirs);
          agreed++;
        } else if (ours && typeof theirs === 'string') {
          // Only we read it. These are the places the reader is easier than XML asks, each
          // harmless: it doesn't read the <?xml … ?> line, and a prefix nobody declared
          // makes an element one it drops, or an attribute it keeps as written.
          expect(theirs, where).toMatch(
            /unbound namespace prefix|malformed name|XML declaration|expected one of encoding|encoding value/,
          );
        } else if (typeof theirs !== 'string') {
          // Only jsdom read it: the one thing the reader refuses that XML allows.
          expect(reason, where).toMatch(/isn't plain text|entities come to more text/);
        }
      }
    }
    // Both happen: damage inside a value still reads; damage to a tag doesn't.
    expect(read).toBeGreaterThan(100);
    expect(turnedDown).toBeGreaterThan(100);
    expect(agreed).toBeGreaterThan(100);
    expect(performance.now() - began).toBeLessThan(60_000);
  });

  it.each(files)('%s reads as jsdom reads it', (file) => {
    const source = readFileSync(`${root}/${file}`, 'utf8');
    const theirs = plainOfJsdom(source);
    expect(typeof theirs).toBe('object');
    expect(plainOfOurs(readSvgXml(source).root)).toEqual(theirs);
  });
});
