// Our XML reader against the same reader built on saxes (note 121).
//
//   node --expose-gc --import tsx project-docs/modules/verify/svg-import/saxes-eval/evaluate.ts [section…]
//
// Sections: agree, hostile, speed, messages, size. With none named, all run.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';

import { readSvgXml, SvgFileError } from '../../../../../src/svg-file/xml';

import { readSvgXmlWithSaxes, SaxesFileError } from './read-with-saxes';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const HERE = 'project-docs/modules/verify/svg-import/saxes-eval';
const sections = new Set(process.argv.slice(2));
const wants = (name: string): boolean => sections.size === 0 || sections.has(name);

interface AnyElement {
  name: string;
  attributes: readonly string[];
  children: readonly AnyElement[];
  text: string;
  line: number;
  column: number;
}
interface Plain {
  name: string;
  attributes: string[];
  text: string;
  children: Plain[];
}
const plain = (el: AnyElement): Plain => ({
  name: el.name,
  attributes: [...el.attributes],
  text: el.text,
  children: el.children.map(plain),
});

type Outcome = { tree: AnyElement; count: number } | { refused: string; line?: number; column?: number };

function ours(source: string): Outcome {
  try {
    const tree = readSvgXml(source);
    return { tree: tree.root, count: tree.elementCount };
  } catch (err) {
    if (!(err instanceof SvgFileError)) throw err;
    return { refused: err.text, line: err.line, column: err.column };
  }
}
function theirs(source: string): Outcome {
  try {
    const tree = readSvgXmlWithSaxes(source);
    return { tree: tree.root, count: tree.elementCount };
  } catch (err) {
    if (!(err instanceof SaxesFileError)) throw err;
    return { refused: err.text, line: err.line, column: err.column };
  }
}

const fixtures = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
  readdirSync(`tests/fixtures/svg-import/${tool}`)
    .filter((f) => f.endsWith('.svg'))
    .map((f) => `tests/fixtures/svg-import/${tool}/${f}`),
);

// ── agree ──────────────────────────────────────────────────────────────
if (wants('agree')) {
  console.log('\n===== agree: the two readers on the real files and on damaged copies =====');
  let seed = 0x5eed1234;
  const random = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const junk = ['<', '>', '"', "'", '&', '/', '=', '<!--', '-->', '<![CDATA[', ']]>', '<?', '<!DOCTYPE', '[', ']', '&#x', ';', ' ', '\n', '</g>', '<g>', '\0'];
  const tally = { sameTree: 0, sameTreeDifferentPlace: 0, differentTree: 0, bothRefuse: 0, onlyOursRefuses: 0, onlySaxesRefuses: 0 };
  const why = new Map<string, number>();
  const note = (key: string): void => {
    why.set(key, (why.get(key) ?? 0) + 1);
  };
  const places = (el: AnyElement): string => `${el.line}:${el.column} ${el.children.map(places).join(' ')}`;
  for (const file of fixtures) {
    const source = readFileSync(file, 'utf8');
    for (let round = -1; round < 300; round++) {
      let text = source;
      if (round >= 0) {
        const edits = 1 + Math.floor(random() * 4);
        for (let e = 0; e < edits; e++) {
          const at = Math.floor(random() * text.length);
          const kind = random();
          if (kind < 0.3) text = text.slice(0, at) + text.slice(at + 1 + Math.floor(random() * 20));
          else if (kind < 0.7) text = text.slice(0, at) + junk[Math.floor(random() * junk.length)] + text.slice(at);
          else if (kind < 0.85) text = text.slice(0, at);
          else text = text.slice(0, at) + text.slice(Math.floor(random() * text.length));
        }
      }
      const a = ours(text);
      const b = theirs(text);
      if ('tree' in a && 'tree' in b) {
        if (JSON.stringify(plain(a.tree)) !== JSON.stringify(plain(b.tree))) {
          tally.differentTree++;
          const x = JSON.stringify(plain(a.tree));
          const y = JSON.stringify(plain(b.tree));
          let i = 0;
          while (i < x.length && x[i] === y[i]) i++;
          if (tally.differentTree <= 5) console.log(`  different tree, ${file} round ${round}:\n    ours  …${x.slice(Math.max(0, i - 50), i + 70)}\n    saxes …${y.slice(Math.max(0, i - 50), i + 70)}`);
        } else if (places(a.tree) !== places(b.tree)) tally.sameTreeDifferentPlace++;
        else tally.sameTree++;
      } else if ('refused' in a && 'refused' in b) tally.bothRefuse++;
      else if ('refused' in a) {
        tally.onlyOursRefuses++;
        note(`only ours refuses: ${a.refused.replace(/<[^>]*>/g, '<…>').slice(0, 70)}`);
      } else if ('refused' in b) {
        tally.onlySaxesRefuses++;
        note(`only saxes refuses: ${b.refused.replace(/"[^"]*"/g, '"…"').slice(0, 70)}`);
      }
    }
  }
  console.log(tally);
  for (const [k, v] of [...why].sort((p, q) => q[1] - p[1])) console.log(`  ${String(v).padStart(5)}  ${k}`);
}

// ── hostile ────────────────────────────────────────────────────────────
function time(run: () => void, repeats = 3): number {
  let best = Infinity;
  for (let i = 0; i < repeats; i++) {
    const began = performance.now();
    run();
    best = Math.min(best, performance.now() - began);
    if (best > 20_000) break;
  }
  return best;
}
const describe = (o: Outcome): string => ('tree' in o ? `read (${o.count})` : `refused: ${o.refused.slice(0, 44)}`);

if (wants('hostile')) {
  console.log('\n===== hostile: files meant to break a reader (best of 3, ms) =====');
  const lol = Array.from({ length: 9 }, (_, i) => `<!ENTITY lol${i + 1} "${`&lol${i};`.repeat(10)}">`).join('\n');
  const cases: [string, string][] = [
    ['nesting 10,000 deep', `<svg ${SVG}>${'<g>'.repeat(10_000)}${'</g>'.repeat(10_000)}</svg>`],
    ['billion laughs', `<!DOCTYPE svg [\n<!ENTITY lol0 "lol">\n${lol}\n]>\n<svg ${SVG}><title>&lol9;</title></svg>`],
    ['a 5 MB attribute', `<svg ${SVG}><path d="M0 0${' l1 1'.repeat(1_000_000)}"/></svg>`],
    ['a 5 MB attribute, never closed', `<svg ${SVG}><path d="${'1 '.repeat(2_500_000)}`],
    ['200,000 elements', `<svg ${SVG}>${'<path d="M0 0"/>'.repeat(200_000)}</svg>`],
    ['100,000 attributes on one element', `<svg ${SVG} ${Array.from({ length: 100_000 }, (_, i) => `a${i}="1"`).join(' ')}/>`],
    [
      '20,000 prefixes, 50,000 declaring children',
      `<svg ${SVG} ${Array.from({ length: 20_000 }, (_, i) => `xmlns:a${i}="u"`).join(' ')}>${'<g xmlns:q="x"/>'.repeat(50_000)}</svg>`,
    ],
    ['5 MB of &amp;', `<svg ${SVG}><title>${'&amp;'.repeat(1_000_000)}</title></svg>`],
    ['5 MB of <', `<svg ${SVG}>${'<'.repeat(5_000_000)}`],
    ['5 MB of text', `<svg ${SVG}>${'x'.repeat(5_000_000)}</svg>`],
    ['5 MB of comments', `<svg ${SVG}>${'<!-- c -->'.repeat(500_000)}</svg>`],
    ['5 MB of empty lines', `<svg ${SVG}>${'\n'.repeat(5_000_000)}</svg>`],
    ['500 deep in a foreignObject', `<svg ${SVG}><foreignObject>${'<div>'.repeat(500)}</foreignObject></svg>`],
    ['5 MB comment, never closed', `<svg ${SVG}><!-- ${'x'.repeat(5_000_000)}`],
    ['1,000,000 unclosed <a ', `<svg ${SVG}>${'<a '.repeat(1_000_000)}`],
    ['a name of 5 MB', `<svg ${SVG}><${'a'.repeat(5_000_000)}/></svg>`],
    ['5 MB of ]]>', `<svg ${SVG}><![CDATA[${']]'.repeat(2_500_000)}]]></svg>`],
    ['5 MB DOCTYPE', `<!DOCTYPE svg [${'<!ELEMENT a ANY>'.repeat(300_000)}]><svg ${SVG}/>`],
  ];
  console.log(`${'file'.padEnd(44)}${'ours'.padStart(9)}  ${'saxes'.padStart(9)}   what each does`);
  for (const [name, source] of cases) {
    let a: Outcome = { refused: '' };
    let b: Outcome = { refused: '' };
    const ta = time(() => {
      a = ours(source);
    });
    const tb = time(() => {
      b = theirs(source);
    });
    console.log(`${name.padEnd(44)}${ta.toFixed(1).padStart(9)}  ${tb.toFixed(1).padStart(9)}   ours ${describe(a)} | saxes ${describe(b)}`);
  }
}

// ── speed ──────────────────────────────────────────────────────────────
if (wants('speed')) {
  console.log('\n===== speed and memory on 5 MB (best of 5) =====');
  const inner = (file: string): string => {
    const text = readFileSync(file, 'utf8');
    return text.slice(text.indexOf('>', text.indexOf('<svg')) + 1, text.lastIndexOf('</svg>'));
  };
  const inkscape = inner('tests/fixtures/svg-import/inkscape/Tetrahedron_and_edge_midpoints.svg');
  const figma = inner('tests/fixtures/svg-import/figma/Traffic_Signal_Components_United_States_.svg');
  const NS = `${SVG} xmlns:inkscape="i" xmlns:sodipodi="s" xmlns:rdf="r" xmlns:cc="c" xmlns:dc="d"`;
  const cases: [string, string][] = [
    ['an Inkscape drawing, repeated', `<svg ${NS}>${inkscape.repeat(Math.ceil(5e6 / inkscape.length))}</svg>`],
    ['a Figma drawing, repeated', `<svg ${SVG}>${figma.repeat(Math.ceil(5e6 / figma.length))}</svg>`],
    ['elements with 9 attributes', `<svg ${SVG}>${'<rect x="1" y="2" width="3" height="4" rx="5" fill="#abc" stroke="#def" stroke-width="2" id="r"/>'.repeat(52_000)}</svg>`],
    ['the smallest elements', `<svg ${SVG}>${'<path d="M0 0L1 1"/>'.repeat(250_000)}</svg>`],
  ];
  const held = (read: (s: string) => unknown, source: string): number => {
    globalThis.gc?.();
    const before = process.memoryUsage().heapUsed;
    const tree = read(source);
    globalThis.gc?.();
    const after = process.memoryUsage().heapUsed;
    if (!tree) throw new Error('nothing read');
    return after - before;
  };
  for (const [name, source] of cases) {
    readSvgXml(source);
    readSvgXmlWithSaxes(source);
    const ta = time(() => readSvgXml(source), 5);
    const tb = time(() => readSvgXmlWithSaxes(source), 5);
    const ma = held(readSvgXml, source);
    const mb = held(readSvgXmlWithSaxes, source);
    console.log(
      `${name.padEnd(32)} ours ${ta.toFixed(0).padStart(5)} ms, holds ${(ma / 1e6).toFixed(1).padStart(5)} MB | saxes ${tb.toFixed(0).padStart(5)} ms, holds ${(mb / 1e6).toFixed(1).padStart(5)} MB`,
    );
  }
}

// ── messages ───────────────────────────────────────────────────────────
if (wants('messages')) {
  console.log('\n===== messages: what each says about the same mistake (@@ is where ours points) =====');
  const cases = [
    `<svg ${SVG}>\n  <g>\n    <path d="M0 0">\n  </g>\n</svg>`,
    '<html><body/></html>',
    `<svg ${SVG}><g></svg>`,
    `<svg ${SVG}>\n<g>\n<path/>`,
    `<svg ${SVG}/></g>`,
    `<svg ${SVG}/>\n<g/>`,
    `<svg ${SVG}/>\nmore`,
    `hello <svg ${SVG}/>`,
    `<svg ${SVG}><path d=M0/></svg>`,
    `<svg ${SVG}><path d/></svg>`,
    `<svg ${SVG}><path d="M0"d="M1"/></svg>`,
    `<svg ${SVG}><path d="M0" d="M1"/></svg>`,
    `<svg ${SVG}><path d="M0 0/><g id="a"/></svg>`,
    `<svg ${SVG}><path d="M0 0`,
    `<svg ${SVG}><path d="M0 0" `,
    `<svg ${SVG}>a < b</svg>`,
    `<svg ${SVG}></svg`,
    `<svg ${SVG}><!-- oops</svg>`,
    `<svg ${SVG}><![CDATA[ oops</svg>`,
    `<svg ${SVG}><title>a&nbsp;b</title></svg>`,
    `<svg ${SVG}><title>AT&T</title></svg>`,
    `<svg ${SVG} a="&#0;"/>`,
    `<svg ${SVG}><title>a${String.fromCodePoint(0)}b</title></svg>`,
    `<svg ${SVG}><g inkscape:label="x"/></svg>`,
    `<svg ${SVG}><sodipodi:namedview/></svg>`,
    '<svg><path d="M0 0"/></svg>',
    `<svg ${SVG}><style>a ]]> b</style></svg>`,
    `${String.fromCodePoint(0xfeff)}<svg ${SVG}><g/></svg>`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<svg ${SVG}><g/></svg>`,
    `<?xml version="1.0" standalone="maybe"?><svg ${SVG}/>`,
    `<svg ${SVG}><!-- a -- b --></svg>`,
    `<svg ${SVG}>\r<g>\r  <path/>\r</g>\r</svg>`,
  ];
  for (const source of cases) {
    const a = ours(source);
    const b = theirs(source);
    const show = (o: Outcome): string =>
      'tree' in o ? `reads it (${o.count} elements)` : `${o.line === undefined ? '' : `${o.line}:${o.column ?? '-'} `}${o.refused}`;
    console.log(`\n  ${JSON.stringify(source.replace(SVG, 'xmlns="…"')).slice(0, 96)}`);
    console.log(`    ours : ${show(a)}`);
    console.log(`    saxes: ${show(b)}`);
  }
  // Where an element is said to be: line and column of each, on a real file.
  const real = readFileSync('tests/fixtures/svg-import/illustrator/Dipole_in_uniform_H_field.svg', 'utf8');
  const a = ours(real);
  const b = theirs(real);
  if ('tree' in a && 'tree' in b) {
    const flat = (el: AnyElement): AnyElement[] => [el, ...el.children.flatMap(flat)];
    const fa = flat(a.tree);
    const fb = flat(b.tree);
    let same = 0;
    const off: string[] = [];
    fa.forEach((el, i) => {
      if (el.line === fb[i].line && el.column === fb[i].column) same++;
      else if (off.length < 4) off.push(`<${el.name}> ours ${el.line}:${el.column}, saxes ${fb[i].line}:${fb[i].column}`);
    });
    console.log(`\n  element places on a real file with CRLF line endings: ${same} of ${fa.length} the same${off.length ? `; e.g. ${off.join(' | ')}` : ''}`);
  }
}

// ── size ───────────────────────────────────────────────────────────────
if (wants('size')) {
  console.log('\n===== size: each reader bundled alone, minified =====');
  const measure = async (entry: string): Promise<{ bytes: number; gzip: number }> => {
    const result = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', write: false, platform: 'browser', logLevel: 'silent' });
    const bytes = result.outputFiles[0].contents;
    return { bytes: bytes.length, gzip: gzipSync(bytes).length };
  };
  const a = await measure('src/svg-file/xml.ts');
  const b = await measure(`${HERE}/read-with-saxes.ts`);
  const count = (file: string): number => readFileSync(file, 'utf8').split('\n').length;
  console.log(`ours : ${a.bytes} bytes minified, ${a.gzip} gzipped; ${count('src/svg-file/xml.ts')} lines of ours`);
  console.log(`saxes: ${b.bytes} bytes minified, ${b.gzip} gzipped; ${count(`${HERE}/read-with-saxes.ts`)} lines of ours on top of the library`);
}
