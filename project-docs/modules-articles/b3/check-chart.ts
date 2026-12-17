// The facts and the arithmetic of "A Sampler from a Thread List" (website/blog, post66).
//
//   npx tsx project-docs/modules-articles/b3/check-chart.ts
//
// Needs the samples compiled (npm run compile:samples -- --post=66). Exits 1 on a failure.
//
// WHAT THE POST SAYS ABOUT CROSS-STITCH CHARTS, AND WHERE EACH PART WAS READ
// (each page opened and read on 2026-12-16; the words quoted are the pages' own)
//
// 1. DMC, "How to Read a Cross Stitch Chart", https://dmc.com/technique-cross-stitch-read-chart
//    - a square of the chart is a square of the fabric, and a stitch has a symbol:
//      "The squares on the design chart correspond to the squares on the fabric."
//      "Every square on the design chart that requires a stitch will contain a symbol."
//    - the key: "A thread color key shows the symbols that correspond to each color."
//    - heavier lines to count by (this page gives no number): "The pattern will usually be
//      broken up with larger grid lines to make it easier for you to count blocks of stitches."
//    - the centre: "Patterns usually indicate this center, in this example follow the four
//      arrows on the design" ... "where they all intersect is the center point."; and why:
//      "To avoid counting errors and make sure that the design is perfectly centered" ...
//      "it's a good idea to start stitching at the center of the pattern."
//    - what the kit does NOT draw: "Backstitches are generally used as outlining or lettering."
//      "When a square contains a straight line or dotted line that joins two corners, a
//      backstitch is required."
//      "Less common stitches are half stitches, quarter stitches and three-quarter stitches"
//      ... "also referred to as fractional stitches."
//
// 2. LoveCrafts, "How to read a cross stitch pattern",
//    https://www.lovecrafts.com/en-us/c/article/how-to-read-a-cross-stitch-pattern
//    - one square, one stitch: "with each square representing a square of aida (one stitch)."
//    - the key: "Every pattern will have a key explaining the colors and symbols on the chart."
//    - every ten squares: "Darker lines mark out 10 x 10 square sections"
//    - the centre: "The arrows on the outside align to the center point of your pattern."
//
// 3. Omni Calculator, "Cross-stitch Calculator", https://www.omnicalculator.com/everyday-life/cross-stitch
//    - a fabric's count: "16-count Aida fabric means 16 stitches per inch"
//    - the size of a finished piece: "Divide each by your fabric count. For example: 140
//      stitches wide / 14-count aida = 10 inches wide."
//
// NOT FROM A SOURCE, AND SAID SO IN THE POST
// - The six threads (codes K1 to K6, their names and colours) are invented. Thread makers
//   don't publish screen colours for their codes; a designer puts a maker's codes in the list.
// - The motifs (the heart, the alphabet's letters, the border's rule) are drawn by us.
// - The symbols are the kit's own seven.
//
// WHAT THIS SCRIPT PROVES
//   1. the thread list is what the post prints, with distinct codes and symbols the kit draws;
//   2. the motifs are the shapes the post says (sizes, the alphabet whole, the heart the
//      same in all three samples);
//   3. the sampler's drawing has exactly the stitches the motifs put there, worked out here
//      a second time and not by the kit; no square holds two; nothing is off the chart;
//   4. the key's numbers are those counts, the total is their sum, and the size line is the
//      stitch count divided by the fabric's count;
//   5. the heavier lines fall every ten squares and the four arrows point at the centre;
//   6. the same for the one-heart chart of sample 2.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post66');
const read = (...path: string[]): string => readFileSync(join(POST, ...path), 'utf8');

let failed = 0;
let count = 0;
const check = (ok: boolean, what: string, detail?: unknown): void => {
  count++;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || detail === undefined ? '' : `  ${JSON.stringify(detail)}`}`);
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

// ── 1. The thread list ───────────────────────────────────────────────────────
const csv = read('03-sampler', 'data', 'threads.csv').trim().split('\n');
const threads = csv.slice(1).map((row) => {
  const [code, name, symbol, colour] = row.split(',');
  return { code, name, symbol, colour };
});
const kit = read('03-sampler', 'parts', 'chart.pathogen');
const drawn = [...(/const drawn = \[([^\]]+)\];/.exec(kit)?.[1] ?? '').matchAll(/'([^'])'/g)].map((found) => found[1]);

check(csv[0] === 'code,name,symbol,colour', 'the thread list has the four columns the post names');
check(threads.length === 6, 'six threads');
check(new Set(threads.map((thread) => thread.code)).size === 6, 'six different codes');
check(new Set(threads.map((thread) => thread.symbol)).size === 6, 'six different symbols');
check(drawn.length === 7, 'the kit draws seven symbols', drawn);
check(threads.every((thread) => drawn.includes(thread.symbol)), 'every thread’s symbol is one the kit draws');
check(threads.every((thread) => /^#[0-9a-f]{6}$/.test(thread.colour)), 'every colour is a six-digit hex colour');
check(
  drawn.every((symbol) => kit.includes(`case '${symbol}' {`)),
  'the kit has a shape for each of its seven symbols',
);
check(read('02-chart', 'data', 'threads.csv') === read('03-sampler', 'data', 'threads.csv'), 'sample 2 has the same thread list');
check(read('02-chart', 'parts', 'chart.pathogen') === kit, 'sample 2 has the same kit');

// ── 2. The motifs ────────────────────────────────────────────────────────────
const motifs = read('03-sampler', 'parts', 'motifs.pathogen');
const strings = (text: string): string[] => [...text.matchAll(/'([^']*)'/g)].map((found) => found[1]);
const alphabet: Record<string, string[]> = {};
for (const found of motifs.matchAll(/^ {2}([A-Z]): \[([\s\S]*?)\],$/gm)) alphabet[found[1]] = strings(found[2]);
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
check(same(Object.keys(alphabet), letters), 'the alphabet has the 26 capitals, in order');
check(
  letters.every((letter) => alphabet[letter]?.length === 7 && alphabet[letter].every((row) => /^[X.]{5}$/.test(row))),
  'every letter is seven rows of five squares, written in X and full stops',
);
check(new Set(letters.map((letter) => alphabet[letter].join('/'))).size === 26, 'no two letters are the same shape');
check(
  letters.every((letter) => alphabet[letter].some((row) => row[0] === 'X') && alphabet[letter].some((row) => row[4] === 'X')),
  'every letter reaches both sides of its five squares, so the one-square gap between letters is the same',
);

const heart = strings(/const heartShape = \[([\s\S]*?)\];/.exec(motifs)?.[1] ?? '');
check(heart.length === 9 && heart.every((row) => /^[X.]{11}$/.test(row)), 'the heart is nine rows of eleven squares');
check(heart.every((row) => row === row.split('').reverse().join('')), 'the heart is the same left to right');
const heartStitches = heart.join('').split('X').length - 1;
check(heartStitches === 59, 'the heart has 59 stitches', heartStitches);

const first = read('01-motif.pathogen');
check(same(strings(/let heart = \[([\s\S]*?)\];/.exec(first)?.[1] ?? ''), heart), 'sample 1’s heart is the same nine rows');
const second = read('02-chart', 'main.pathogen');
const secondHeart = strings(/let heart = \[([\s\S]*?)\];/.exec(second)?.[1] ?? '');
check(same(secondHeart, heart.map((row) => row.replaceAll('X', '^'))), 'sample 2’s heart is the same shape, written in ^');
check(threads.find((thread) => thread.symbol === '^')?.name === 'Rose' && threads.find((thread) => thread.symbol === 'o')?.name === 'Straw', '^ is Rose and o is Straw, as sample 2’s comment says');

// ── 3. The sampler's stitches, worked out a second time ──────────────────────
const COLUMNS = 53;
const ROWS = 25;
const main = read('03-sampler', 'main.pathogen');
check(main.includes(`kit.chartOf(${COLUMNS}, ${ROWS})`), 'the sampler is 53 stitches by 25');
const initials = /motifs\.word\('([A-Z]+)'/.exec(main)?.[1] ?? '';
check(initials === 'EMH', 'the initials are EMH');

type Square = string; // "column,row"
const expected: Record<string, Set<Square>> = { K1: new Set(), K2: new Set(), K3: new Set(), K4: new Set(), K5: new Set() };
const put = (code: string, column: number, row: number): void => {
  expected[code].add(`${column},${row}`);
};
// The border's rule, as the post states it: the outside ring alternates two threads; two
// squares in, every fourth square is a stitch in the first.
for (let row = 0; row < ROWS; row++) {
  for (let column = 0; column < COLUMNS; column++) {
    const ring = Math.min(column, row, COLUMNS - 1 - column, ROWS - 1 - row);
    if (ring === 0) put((column + row) % 2 === 0 ? 'K1' : 'K2', column, row);
    else if (ring === 2 && (column + row) % 4 === 0) put('K1', column, row);
  }
}
// The initials in the middle: letters five wide with one empty column between.
const wordWidth = initials.length * 5 + (initials.length - 1);
const left = (COLUMNS - wordWidth) / 2;
const top = (ROWS - 7) / 2;
initials.split('').forEach((letter, index) => {
  alphabet[letter].forEach((row, down) => {
    row.split('').forEach((mark, along) => {
      if (mark === 'X') put('K3', left + index * 6 + along, top + down);
    });
  });
});
// A dotted line three squares over the initials and three under: every other square.
for (let along = 0; along < wordWidth; along += 2) {
  put('K4', left + along, top - 3);
  put('K4', left + along, top + 7 + 2);
}
// A heart each side, two squares clear, level with the initials' middle.
const level = (ROWS - 9) / 2;
for (const heartLeft of [left - 11 - 2, left + wordWidth + 2]) {
  heart.forEach((row, down) => {
    row.split('').forEach((mark, along) => {
      if (mark === 'X') put('K5', heartLeft + along, level + down);
    });
  });
}
check(Number.isInteger(left) && Number.isInteger(top) && Number.isInteger(level), 'the initials and the hearts land on whole squares', { left, top, level });

// What the drawing has: each thread's layer is a square for each stitch, then one for the key.
function layer(svg: string, name: string): string {
  return new RegExp(`<path data-layer-name="${name}"[^>]* d="([^"]*)"`).exec(svg)?.[1] ?? '';
}
function squaresOf(svg: string, name: string, origin: { x: number; y: number }, cell: number): { onChart: Square[]; others: number } {
  const onChart: Square[] = [];
  let others = 0;
  for (const found of layer(svg, name).matchAll(/M ([\d.]+) ([\d.]+) l (\d+) 0 l 0 (\d+) l -\d+ 0 z/g)) {
    const column = (Number(found[1]) - origin.x) / cell;
    const row = (Number(found[2]) - origin.y) / cell;
    if (Number(found[3]) !== cell || Number(found[4]) !== cell) others++;
    else if (Number.isInteger(column) && Number.isInteger(row) && column >= 0 && row >= 0) onChart.push(`${column},${row}`);
    else others++;
  }
  return { onChart, others };
}
const svg = read('03-sampler', 'main.svg');
const ORIGIN = { x: (500 - COLUMNS * 8) / 2, y: 68 };
const drawnSquares: Record<string, Square[]> = {};
for (const code of Object.keys(expected)) {
  const got = squaresOf(svg, `thread-${code}`, ORIGIN, 8);
  // The key's square is below the chart: on the grid's columns, but past the last row.
  const chart = got.onChart.filter((square) => Number(square.split(',')[1]) < ROWS);
  drawnSquares[code] = chart;
  check(
    same([...chart].sort(), [...expected[code]].sort()),
    `thread ${code}: the drawing has exactly the ${expected[code].size} squares worked out here`,
    { drawn: chart.length },
  );
  check(got.onChart.length - chart.length + got.others === 1, `thread ${code}: and one more square, the key’s`);
}
check(!svg.includes('data-layer-name="thread-K6"'), 'K6, which has no stitches, has no layer');
const all = Object.values(drawnSquares).flat();
check(new Set(all).size === all.length, 'no square holds two stitches', all.length);
check(
  all.every((square) => {
    const [column, row] = square.split(',').map(Number);
    return column < COLUMNS && row < ROWS;
  }),
  'no stitch is off the chart',
);

// ── 4. The key and the size line ─────────────────────────────────────────────
const texts = (source: string, name: string): string[] =>
  [...source.matchAll(new RegExp(`<text data-layer-name="${name}"[^>]*>([^<]*)</text>`, 'g'))].map((found) => found[1]);
const names = texts(svg, 'names');
const used = threads.filter((thread) => expected[thread.code]?.size);
check(
  same(
    names,
    used.flatMap((thread) => [`${thread.code}  ${thread.name}`, `${expected[thread.code].size} stitches`]),
  ),
  'the key lists the five threads that have stitches, in the list’s order, each with its count',
  names,
);
check(
  same(
    used.map((thread) => expected[thread.code].size),
    [110, 76, 53, 18, 118],
  ),
  'the counts are 110, 76, 53, 18 and 118',
);
const total = all.length;
const oneDecimal = (value: number): number => Math.round(value * 10) / 10;
const small = texts(svg, 'small')[0] ?? '';
check(total === 375, 'the stitches come to 375', total);
check(
  small === `${total} stitches in all. On 14-count fabric: ${oneDecimal(COLUMNS / 14)} by ${oneDecimal(ROWS / 14)} inches`,
  'the size line is the total, and 53 and 25 divided by 14 to one decimal place: 3.8 by 1.8 inches',
  small,
);
check(texts(svg, 'title')[0] === 'A sampler, 53 stitches by 25', 'the title gives the chart’s size');

// ── 5. The lines to count by, and the centre ─────────────────────────────────
const tens = layer(svg, 'tens');
const uprights = [...tens.matchAll(/M ([\d.]+) 68 v 200/g)].map((found) => (Number(found[1]) - ORIGIN.x) / 8);
const levels = [...tens.matchAll(/M 38 ([\d.]+) h 424/g)].map((found) => (Number(found[1]) - ORIGIN.y) / 8);
check(same(uprights, [10, 20, 30, 40, 50]) && same(levels, [10, 20]), 'a heavier line after every tenth square, across and down', { uprights, levels });
check(same(texts(svg, 'numbers'), ['10', '20', '30', '40', '50', '10', '20']), 'and a number at each of them');
const grid = layer(svg, 'grid');
check((grid.match(/ v 200/g) ?? []).length === COLUMNS + 1 && (grid.match(/ h 424/g) ?? []).length === ROWS + 1, 'a thin line at every square’s edge');
const arrows = [...layer(svg, 'arrows').matchAll(/M ([\d.]+) ([\d.]+) l/g)].map((found) => [Number(found[1]), Number(found[2])]);
const centre = { x: ORIGIN.x + (COLUMNS * 8) / 2, y: ORIGIN.y + (ROWS * 8) / 2 };
check(
  arrows.length === 4 && arrows.filter(([x]) => x === centre.x).length === 2 && arrows.filter(([, y]) => y === centre.y).length === 2,
  'four arrows, two on the chart’s middle column and two on its middle row',
  { arrows, centre },
);
// Symmetry, which the border's rule promises on a chart of 4n + 1 squares each way.
const mirrored = (squares: Square[], flip: (column: number, row: number) => Square): boolean => {
  const set = new Set(squares);
  return squares.every((square) => {
    const [column, row] = square.split(',').map(Number);
    return set.has(flip(column, row));
  });
};
for (const code of ['K1', 'K2', 'K4', 'K5']) {
  check(mirrored(drawnSquares[code], (column, row) => `${COLUMNS - 1 - column},${row}`), `thread ${code} is the same left to right`);
}
for (const code of ['K1', 'K2', 'K4']) {
  check(mirrored(drawnSquares[code], (column, row) => `${column},${ROWS - 1 - row}`), `thread ${code} is the same top to bottom`);
}
check((COLUMNS - 1) % 4 === 0 && (ROWS - 1) % 4 === 0, '53 and 25 are each one more than a multiple of four, as the border asks');

// ── 6. Sample 2: one heart and a dotted rule ─────────────────────────────────
const chartSvg = read('02-chart', 'main.svg');
check(second.includes('kit.chartOf(19, 15)') && second.includes('kit.stamp(chart, heart, 4, 2);') && second.includes('kit.stamp(chart, rule, 3, 12);'), 'sample 2 is 19 by 15, the heart at column 4, row 2 and the rule at column 3, row 12');
const origin2 = { x: 74, y: 34 };
const rose = squaresOf(chartSvg, 'thread-K5', origin2, 8).onChart.filter((square) => Number(square.split(',')[1]) < 15);
const straw = squaresOf(chartSvg, 'thread-K4', origin2, 8).onChart.filter((square) => Number(square.split(',')[1]) < 15);
const heartAt = heart.flatMap((row, down) => row.split('').flatMap((mark, along) => (mark === 'X' ? [`${4 + along},${2 + down}`] : [])));
check(same([...rose].sort(), [...heartAt].sort()), 'sample 2’s Rose squares are the heart, at column 4, row 2');
check(same(straw, [3, 5, 7, 9, 11, 13, 15].map((column) => `${column},12`)), 'and its Straw squares are seven stitches along row 12');
check(same(texts(chartSvg, 'names'), ['K4  Straw', '7 stitches', 'K5  Rose', '59 stitches']), 'its key: Straw 7 and Rose 59, in the list’s order', texts(chartSvg, 'names'));
check((19 - 11) / 2 === 4, 'the heart is centred on 19 columns');

console.log(`\n${count} checks, ${failed === 0 ? 'all pass' : `${failed} FAILED`}.`);
process.exit(failed === 0 ? 0 : 1);
