// Times for note 120's hostile-file table, and the damaged-copy counts.
//
//   npx tsx project-docs/modules/verify/svg-import/measure-hostile.ts
import { readdirSync, readFileSync } from 'node:fs';

import { readPathData } from '../../../../src/svg-file/path-data';
import { readSvgXml, SvgFileError } from '../../../../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

function time(name: string, source: string): void {
  let best = Infinity;
  let outcome = '';
  for (let i = 0; i < 5; i++) {
    const began = performance.now();
    try {
      outcome = `read, ${readSvgXml(source).elementCount} elements`;
    } catch (err) {
      if (!(err instanceof SvgFileError)) throw err;
      outcome = `refused: ${err.text.slice(0, 60)}`;
    }
    best = Math.min(best, performance.now() - began);
  }
  console.log(`${name.padEnd(44)} ${best.toFixed(2).padStart(8)} ms  ${outcome}`);
}

const lol = Array.from({ length: 9 }, (_, i) => `<!ENTITY lol${i + 1} "${`&lol${i};`.repeat(10)}">`).join('\n');
time('nesting 10,000 deep', `<svg ${SVG}>${'<g>'.repeat(10_000)}${'</g>'.repeat(10_000)}</svg>`);
time('billion laughs', `<!DOCTYPE svg [\n<!ENTITY lol0 "lol">\n${lol}\n]>\n<svg ${SVG}><title>&lol9;</title></svg>`);
time('a 5 MB attribute', `<svg ${SVG}><path d="M0 0${' l1 1'.repeat(1_000_000)}"/></svg>`);
time('a 5 MB attribute, never closed', `<svg ${SVG}><path d="${'1 '.repeat(2_500_000)}`);
time('200,000 elements', `<svg ${SVG}>${'<path d="M0 0"/>'.repeat(200_000)}</svg>`);
time('100,000 attributes', `<svg ${SVG} ${Array.from({ length: 100_000 }, (_, i) => `a${i}="1"`).join(' ')}/>`);
time('5 MB of &amp;', `<svg ${SVG}><title>${'&amp;'.repeat(1_000_000)}</title></svg>`);
time('5 MB of <', `<svg ${SVG}>${'<'.repeat(5_000_000)}`);
time('5 MB of text', `<svg ${SVG}>${'x'.repeat(5_000_000)}</svg>`);
time('5 MB of comments', `<svg ${SVG}>${'<!-- c -->'.repeat(500_000)}</svg>`);
time('500 deep in a foreignObject', `<svg ${SVG}><foreignObject>${'<div>'.repeat(500)}</foreignObject></svg>`);
time(
  '20,000 prefixes, 50,000 declaring children',
  `<svg ${SVG} ${Array.from({ length: 20_000 }, (_, i) => `xmlns:a${i}="u"`).join(' ')}>${'<g xmlns:q="x"/>'.repeat(50_000)}</svg>`,
);
time('5 MB of empty lines', `<svg ${SVG}>${'\n'.repeat(5_000_000)}</svg>`);

{
  const d = `M0 0${' l1.5 -2.25'.repeat(454_000)}`;
  const began = performance.now();
  const n = readPathData(d).length;
  console.log(`a ${(d.length / 1e6).toFixed(1)} MB d through the path reader: ${(performance.now() - began).toFixed(0)} ms, ${n} commands`);
}

// The same generator and edits as the test.
let seed = 0x5eed1234;
const random = (): number => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const junk = ['<', '>', '"', "'", '&', '/', '=', '<!--', '-->', '<![CDATA[', ']]>', '<?', '<!DOCTYPE', '[', ']', '&#x', ';', ' ', '\n', '</g>', '<g>', '\0'];
const root = 'tests/fixtures/svg-import';
let read = 0;
let refused = 0;
const reasons = new Map<string, number>();
const began = performance.now();
for (const tool of ['inkscape', 'illustrator', 'figma']) {
  for (const name of readdirSync(`${root}/${tool}`).filter((f) => f.endsWith('.svg'))) {
    const source = readFileSync(`${root}/${tool}/${name}`, 'utf8');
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
      try {
        readSvgXml(text);
        read++;
      } catch (err) {
        if (!(err instanceof SvgFileError)) throw err;
        refused++;
        const key = err.text.replace(/<[^>]*>/g, '<…>').replace(/attribute \S+|value of \S+/g, '…').slice(0, 50);
        reasons.set(key, (reasons.get(key) ?? 0) + 1);
      }
    }
  }
}
console.log(`damaged copies: ${read} read, ${refused} refused, ${(performance.now() - began).toFixed(0)} ms`);
for (const [k, v] of [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${String(v).padStart(5)}  ${k}`);
