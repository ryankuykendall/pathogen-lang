// The arithmetic of "One Guest List, Every Place Card" (website/blog, post67).
//
//   npx tsx project-docs/modules-articles/b4/check-cards.ts
//
// Needs the samples compiled (npm run compile:samples -- --post=67). Exits 1 on a failure.
//
// WHAT IN THE POST IS NOT OURS, AND WHERE IT IS FROM
// - The font is Baumans Regular, by Cyreal, under the SIL Open Font License, Version 1.1.
//   Its file and the licence's text (OFL.txt) are the ones the font post's sample carries
//   (website/blog/samples/post62/04-sign/fonts/), copied by b4/copy-kit.ts. The licence's
//   first lines, read in that file: "Copyright (c) 2011, Cyreal (www.cyreal.org), with
//   Reserved Font Name "Baumans"." and "This Font Software is licensed under the SIL Open
//   Font License, Version 1.1."
//
// WHAT IS OURS, AND SAID SO IN THE POST
// - The eleven guests are invented.
// - The ornament (art/ornament.svg, a sprig) was drawn for the post.
// - The three edges and their measures are the kit's own. The post makes no claim about
//   what a cutting machine or a print shop wants beyond "a cut line apart from the printing".
//
// WHAT THIS SCRIPT PROVES
//   1. the guest list is what the post prints: eleven rows, three columns, tables 1 to 3;
//   2. every edge is the outline its rule gives, worked out here a second time: whole
//      scallops and whole waves that end at the corners, inside the card's size;
//   3. the sheet is two programs over one shared module: cut.pathogen's drawing has a cut
//      line for every guest and nothing else, in rows of three, centred on the page;
//      print.pathogen's has the printing and no cut line; both have the same page;
//   4. every line of lettering stays in the room its card gives it, and the two long names
//      are the only lines made smaller;
//   5. the ornament is drawn twice on every card, once mirrored, in the file's own paint;
//   6. the font's licence travels with the font in both samples, and the font has every
//      letter the guest list uses (the compiler gives no warning).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples');
const POST = join(SAMPLES, 'post67');
const read = (...path: string[]): string => readFileSync(join(POST, ...path), 'utf8');

let failed = 0;
let count = 0;
const check = (ok: boolean, what: string, detail?: unknown): void => {
  count++;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || detail === undefined ? '' : `  ${JSON.stringify(detail)?.slice(0, 600)}`}`);
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

// ── A path as commands, to compare two outlines number by number ─────────────
type Command = [letter: string, ...numbers: number[]];
function commands(d: string): Command[] {
  return [...d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)].map((found) => [found[1], ...found[2].trim().split(/[\s,]+/).filter(Boolean).map(Number)]);
}
function alike(a: Command[], b: Command[]): boolean {
  return a.length === b.length && a.every((command, at) => command[0] === b[at][0] && command.length === b[at].length && command.slice(1).every((n, i) => Math.abs((n as number) - (b[at][i + 1] as number)) < 1e-6));
}
function layer(svg: string, name: string): string {
  return new RegExp(`<path data-layer-name="${name}"[^>]* d="([^"]*)"`).exec(svg)?.[1] ?? '';
}
// A layer's outlines: one for each M.
const outlines = (d: string): Command[][] => {
  const out: Command[][] = [];
  for (const command of commands(d)) {
    if (command[0] === 'M') out.push([]);
    out[out.length - 1]?.push(command);
  }
  return out;
};

// ── The edges' rules, written a second time ──────────────────────────────────
interface Size {
  width: number;
  height: number;
}
function scallop(x: number, y: number, size: Size, bite: number): Command[] {
  const n = Math.max(1, Math.round(size.width / bite));
  const step = size.width / n;
  const r = step / 2;
  const out: Command[] = [['M', x, y + r]];
  for (let i = 0; i < n; i++) out.push(['a', r, r, 0, 0, 1, step, 0]);
  out.push(['v', size.height - step]);
  for (let i = 0; i < n; i++) out.push(['a', r, r, 0, 0, 1, -step, 0]);
  out.push(['z']);
  return out;
}
function wave(x: number, y: number, size: Size, length: number): Command[] {
  const n = Math.max(1, Math.round(size.width / length));
  const step = size.width / n;
  const depth = step / 4;
  const out: Command[] = [['M', x, y + depth / 2]];
  for (let i = 0; i < n; i++) out.push(['q', step / 4, -depth, step / 2, 0], ['t', step / 2, 0]);
  out.push(['v', size.height - depth]);
  for (let i = 0; i < n; i++) out.push(['q', -step / 4, depth, -step / 2, 0], ['t', -step / 2, 0]);
  out.push(['z']);
  return out;
}
function ticket(x: number, y: number, size: Size, r: number): Command[] {
  return [
    ['M', x + r, y],
    ['h', size.width - r * 2],
    ['a', r, r, 0, 0, 0, r, r],
    ['v', size.height - r * 2],
    ['a', r, r, 0, 0, 0, -r, r],
    ['h', r * 2 - size.width],
    ['a', r, r, 0, 0, 0, -r, -r],
    ['v', r * 2 - size.height],
    ['a', r, r, 0, 0, 0, r, -r],
    ['z'],
  ];
}
// How far an outline reaches, by walking it. An arc here is a half or a quarter circle
// whose bulge is known from its sweep, so its far point is added by hand.
function reach(outline: Command[]): { left: number; right: number; top: number; bottom: number } {
  let x = 0;
  let y = 0;
  const xs: number[] = [];
  const ys: number[] = [];
  const note = (px: number, py: number): void => {
    xs.push(px);
    ys.push(py);
  };
  let control = [0, 0];
  for (const [letter, ...n] of outline) {
    if (letter === 'M') [x, y] = [n[0], n[1]];
    else if (letter === 'h') x += n[0];
    else if (letter === 'v') y += n[0];
    else if (letter === 'a') {
      const [r, , , , sweep, dx, dy] = n;
      // A half circle along an edge: its top is r from the chord, on the side the sweep says.
      if (dy === 0) note(x + dx / 2, y + (dx > 0 === (sweep === 1) ? -r : r));
      x += dx;
      y += dy;
    } else if (letter === 'q') {
      // A quadratic's peak is half way to its control point.
      note(x + n[0], y + n[1] / 2);
      // What the next smooth curve takes as its control point, measured from where this ends.
      control = [n[2] - n[0], n[3] - n[1]];
      x += n[2];
      y += n[3];
    } else if (letter === 't') {
      // The smooth continuation mirrors the last control point: the same peak, the other way.
      note(x + control[0], y + control[1] / 2);
      x += n[0];
      y += n[1];
    }
    note(x, y);
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

// ── 1. The guest list ────────────────────────────────────────────────────────
const csv = read('03-sheet', 'data', 'guests.csv').trim().split('\n');
const guests = csv.slice(1).map((row) => {
  const [name, table, meal] = row.split(',');
  return { name, table: Number(table), meal };
});
check(csv[0] === 'name,table,meal', 'the guest list has the three columns the post names');
check(guests.length === 11, 'eleven guests, one fewer than the sheet holds', guests.length);
check(new Set(guests.map((guest) => guest.name)).size === 11, 'eleven different names');
check(
  guests.every((guest) => Number.isInteger(guest.table) && guest.table >= 1 && guest.table <= 3),
  'every table is 1, 2 or 3',
);
check(same([1, 2, 3].map((table) => guests.filter((guest) => guest.table === table).length), [4, 4, 3]), 'four guests at tables 1 and 2, and three at table 3');
check(
  guests.every((guest) => ['fish', 'beef', 'vegetable'].includes(guest.meal)),
  'every meal is fish, beef or vegetable',
);

// ── 2. The edges ─────────────────────────────────────────────────────────────
const CARD: Size = { width: 150, height: 90 };
const kit = read('03-sheet', 'parts', 'edges.pathogen');
check(read('02-card', 'parts', 'edges.pathogen') === kit, 'sample 2 has the same kit');
check(read('02-card', 'art', 'ornament.svg') === read('03-sheet', 'art', 'ornament.svg'), 'sample 2 has the same ornament');
check(
  kit.includes('scallop(at, size, 10);') && kit.includes('wave(at, size, 25);') && kit.includes('ticket(at, size, 9);'),
  'the kit’s own measures: scallops about 10 wide, waves about 25 long, a corner bitten by 9',
);

// Sample 1: one function, three widths.
const first = read('01-edge.pathogen');
const firstCut = outlines(layer(read('01-edge.svg'), 'cut'));
const widths = [90, 130, 165];
const lefts = [20, 125, 270];
check(
  widths.every((width) => first.includes(`width: ${width},`)) && first.includes('scallop(Point(20, 35), narrow, 14);'),
  'sample 1 draws three cards 90, 130 and 165 wide, asking for scallops about 14 wide',
);
check(
  firstCut.length === 3 && widths.every((width, i) => alike(firstCut[i], scallop(lefts[i], 35, { width, height: 80 }, 14))),
  'each is the outline the rule gives',
);
check(
  same(
    firstCut.map((outline) => outline.filter((command) => command[0] === 'a').length / 2),
    [6, 9, 12],
  ) && same(widths.map((width) => Math.round((width / 14) * 10) / 10), [6.4, 9.3, 11.8]),
  'with 6, 9 and 12 scallops along an edge, the whole numbers nearest 6.4, 9.3 and 11.8',
);
check(
  firstCut.every((outline, i) => {
    const box = reach(outline);
    return Math.abs(box.left - lefts[i]) < 1e-6 && Math.abs(box.right - (lefts[i] + widths[i])) < 1e-6 && Math.abs(box.top - 35) < 1e-6 && Math.abs(box.bottom - 115) < 1e-6;
  }),
  'and each reaches exactly the four sides of its card’s size: the scallops stay inside it',
);

// Sample 2: the three edges on one size of card.
const second = read('02-card', 'main.pathogen');
const secondCut = outlines(layer(read('02-card', 'main.svg'), 'cut'));
const rowLeft = (520 - (3 * CARD.width + 2 * 10)) / 2;
const secondLefts = [0, 1, 2].map((i) => rowLeft + i * (CARD.width + 10));
check(second.includes("let edges = ['scallop', 'wave', 'ticket'];"), 'sample 2 shows scallop, wave and ticket, in that order');
check(
  secondCut.length === 3 &&
    alike(secondCut[0], scallop(secondLefts[0], 30, CARD, 10)) &&
    alike(secondCut[1], wave(secondLefts[1], 30, CARD, 25)) &&
    alike(secondCut[2], ticket(secondLefts[2], 30, CARD, 9)),
  'each is the outline its rule gives, on a card 150 by 90',
  secondCut.map((outline) => outline.length),
);
check(
  secondCut[0].filter((command) => command[0] === 'a').length === 30 && secondCut[1].filter((command) => command[0] === 'q').length === 12 && secondCut[2].filter((command) => command[0] === 'a').length === 4,
  '15 scallops and 6 waves along an edge, and 4 bitten corners',
);
check(
  secondCut.every((outline, i) => {
    const box = reach(outline);
    return box.left >= secondLefts[i] - 1e-6 && box.right <= secondLefts[i] + CARD.width + 1e-6 && box.top >= 30 - 1e-6 && box.bottom <= 30 + CARD.height + 1e-6;
  }),
  'no edge goes outside its card’s size',
);

// ── 3. The sheet ─────────────────────────────────────────────────────────────
// Two programs draw the sheet: print.pathogen the lettering and the ornament, and
// cut.pathogen the cut lines. What they share is a module, parts/sheet.pathogen.
const sheet = read('03-sheet', 'parts', 'sheet.pathogen');
const print = read('03-sheet', 'print.pathogen');
const cutProgram = read('03-sheet', 'cut.pathogen');
const svg = read('03-sheet', 'print.svg');
const cutSvg = read('03-sheet', 'cut.svg');
check(same(JSON.parse(read('03-sheet', 'pathogen.json')), { entryPoints: ['print.pathogen', 'cut.pathogen'] }), 'the sample’s programs are print.pathogen, its main, and cut.pathogen');
check(
  sheet.includes('export const across = 3;') && sheet.includes('export const down = 4;') && sheet.includes("export const edge = 'scallop';"),
  'the sheet is three cards across and four down, scalloped: said once, in the module the two programs share',
);
const SHARED = 'import * as sheet from "./parts/sheet.pathogen";';
const PAGE = 'define ViewBox(0, 0, sheet.page.width, sheet.page.height);';
check([print, cutProgram].every((program) => program.includes(SHARED) && program.includes(PAGE)), 'both programs import that module and take their ViewBox from its page');
check(!/\d/.test(cutProgram.replace(PAGE, '')), 'cut.pathogen writes no number of its own: every size and place is the module’s');
const corners = guests.map((_guest, index) => ({ x: rowLeft + (index % 3) * (CARD.width + 10), y: 62 + Math.floor(index / 3) * (CARD.height + 10) }));
const cut = outlines(layer(cutSvg, 'cut'));
check(cut.length === 11, 'a cut line for each of the eleven guests', cut.length);
const layersOf = (drawing: string): string[] => [...new Set([...drawing.matchAll(/data-layer-name="([^"]*)"/g)].map((found) => found[1]))];
check(same(layersOf(cutSvg), ['cut']) && !/<text|<rect|<g /.test(cutSvg), 'cut.pathogen’s drawing holds the cut layer and nothing else: no paper, no heading, no lettering', layersOf(cutSvg));
check(
  same(layersOf(svg), ['paper', 'ink', 'sprigs', 'leaves', 'stems', 'title', 'small']),
  'print.pathogen’s drawing holds the paper, the lettering, the two layers of the ornament in a group, and the heading: no cut line',
  layersOf(svg),
);
check(
  cut.every((outline, index) => alike(outline, scallop(corners[index].x, corners[index].y, CARD, 10))),
  'each a scalloped card at its place: rows of three, 10 apart, the rows centred on a page 520 wide',
);
const farRight = Math.max(...corners.map((corner) => corner.x + CARD.width));
const foot = Math.max(...corners.map((corner) => corner.y + CARD.height));
check(
  rowLeft === 25 && farRight === 495 && foot === 452 && [svg, cutSvg].every((drawing) => /viewBox="0 0 520 480"/.test(drawing)),
  'the cards run from 25 to 495 across and end 452 down, on a page the module works out as 520 by 480: 25 each side, 62 over and 28 under. Both drawings have that page',
  { rowLeft, farRight, foot },
);
check(
  sheet.includes('  width: kit.rowWidth(across, card) + 50,') && sheet.includes('  height: top + kit.rowsHeight(down, card) + 28,'),
  'the page is worked out from the cards, so a wider card or another row makes the page larger',
);
// The thirteenth card of a list too long for the sheet, if nothing stopped it.
check(62 + 4 * (CARD.height + 10) === 462 && 480 - 462 === 18, 'a thirteenth card would start 462 down a page 480 tall: its top 18 units and no more');
const texts = (name: string): string[] => [...svg.matchAll(new RegExp(`<text data-layer-name="${name}"[^>]*>([^<]*)</text>`, 'g'))].map((found) => found[1]);
check(texts('small')[0] === '11 guests on a sheet that holds 12', 'the line under the heading counts the guests and the sheet’s places', texts('small'));
// Sample 2 still shows one card with both: there the printing is a group and the cut a layer outside it.
check(
  /<g data-layer-name="print"[^>]*>\s*<path data-layer-name="ink"[\s\S]*?<path data-layer-name="leaves"[\s\S]*?<path data-layer-name="stems"[\s\S]*?<\/g>\s*<path data-layer-name="cut"/.test(read('02-card', 'main.svg')),
  'in sample 2, one drawing, the printing is one group of three layers and the cut line is a layer outside it',
);

// ── 4. The lettering ─────────────────────────────────────────────────────────
// Every glyph starts with an M at its place on the baseline, so the M's of the ink layer
// say where each line of lettering runs.
const ROOM = CARD.width - 26;
const ink = commands(layer(svg, 'ink')).filter((command) => command[0] === 'M');
const letters = (words: string): number => words.replaceAll(' ', '').length;
const expectedGlyphs = guests.reduce((sum, guest) => sum + letters(`Table ${guest.table}`) + letters(guest.name) + letters(guest.meal), 0);
check(ink.length === expectedGlyphs, 'the ink layer has one outline for every letter of every table, name and meal', { drawn: ink.length, expected: expectedGlyphs });
const baselines = (corner: { x: number; y: number }): number[] => [0.3, 0.55, 0.9].map((part) => corner.y + CARD.height * part);
const lines = corners.map((corner) => baselines(corner).map((baseline) => ink.filter((command) => Math.abs((command[2] as number) - baseline) < 1e-6 && (command[1] as number) >= corner.x && (command[1] as number) <= corner.x + CARD.width)));
check(
  lines.every((card, index) => same(card.map((line) => line.length), [letters(`Table ${guests[index].table}`), letters(guests[index].name), letters(guests[index].meal)])),
  'each card has its guest’s three lines, on baselines 0.3, 0.55 and 0.9 of the way down',
);
check(
  lines.every((card, index) => card.every((line) => line.every((command) => (command[1] as number) >= corners[index].x + 13 - 1e-6 && (command[1] as number) <= corners[index].x + CARD.width - 13 + 1e-6))),
  `every letter starts inside its card’s room, ${ROOM} wide in the middle of the card`,
);
// The widths themselves, asked of the compiler through a small program.
const probe = spawnSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b4', 'widths-probe.ts')], { encoding: 'utf8' });
const measured = new Map<string, number>();
for (const line of (probe.stdout ?? '').split('\n')) {
  const found = /^(.*)\t([\d.]+)$/.exec(line);
  if (found) measured.set(found[1], Number(found[2]));
}
check(print.includes('  font-size: 15;') && measured.size === 11, 'the compiler measured the eleven names at the name’s size, 15', (probe.stderr ?? '').slice(0, 300));
const shrunk = guests.filter((guest) => (measured.get(guest.name) ?? 0) > ROOM).map((guest) => guest.name);
check(same(shrunk, ['Gideon Abernathy-Solís', 'Katharina Oberholzer-Brandt']), 'two names are wider than the room and are made smaller: Gideon Abernathy-Solís and Katharina Oberholzer-Brandt', shrunk);
// Sample 2 shows the fitting inside a card's edge: its third card has the longest name.
check(
  second.includes("let names = ['Ada Okafor', 'Bram Visser', 'Katharina Oberholzer-Brandt'];") &&
    (measured.get('Ada Okafor') ?? Infinity) <= ROOM &&
    (measured.get('Bram Visser') ?? Infinity) <= ROOM &&
    (measured.get('Katharina Oberholzer-Brandt') ?? 0) > ROOM,
  'sample 2 letters its three cards for three guests: two names fit at their size, and the third is wider than the room and is made smaller',
);
// The post's "another size of card": 170 wide gives a room of 144.
const widerRoom = 170 - 26;
check(
  same(
    guests.filter((guest) => (measured.get(guest.name) ?? 0) > widerRoom).map((guest) => guest.name),
    shrunk,
  ) && shrunk.every((name) => widerRoom / (measured.get(name) ?? 1) > ROOM / (measured.get(name) ?? 1)),
  'on a card 170 wide the same two names are still wider than the room, and are made less small',
);
check(
  guests.every((guest, index) => {
    const width = measured.get(guest.name) ?? 0;
    const fit = Math.min(1, ROOM / width);
    const start = lines[index][1][0][1] as number;
    return Math.abs(start - (corners[index].x + CARD.width / 2 - (width * fit) / 2)) < 0.01;
  }),
  'every name starts where a line of its measured width, fitted to the room, is centred on its card',
);

// ── 5. The ornament ──────────────────────────────────────────────────────────
const ornament = read('03-sheet', 'art', 'ornament.svg');
check(/id="stem"/.test(ornament) && /id="leaves"/.test(ornament) && /viewBox="0 0 64 28"/.test(ornament), 'the drawing has a stem and leaves, in a box 64 by 28');
const leavesInFile = (/id="leaves" d="([^"]*)"/.exec(ornament)?.[1].match(/Z/g) ?? []).length;
const leaves = commands(layer(svg, 'leaves'));
const stems = commands(layer(svg, 'stems'));
check(leavesInFile === 5, 'the sprig has five leaves', leavesInFile);
check(leaves.filter((command) => command[0].toLowerCase() === 'z').length === 11 * 2 * leavesInFile, 'every card has the sprig’s leaves twice: 110 leaves on the sheet');
check(stems.filter((command) => command[0] === 'c').length === 22, 'and its stem twice: 22 stems');
const stemStarts = stems.filter((command) => command[0] === 'm').map((command) => command[1]);
check(stemStarts.length === 22 && stemStarts.every((dx, i) => dx === (i % 2 === 0 ? 1 : -1)), 'each second one is the mirror image: it starts as far to the left of the middle as the first does to the right');
check(/data-layer-name="leaves"[^>]*fill="#5d7a3a"/.test(svg) && /data-layer-name="stems"[^>]*stroke="#5d7a3a"[^>]*stroke-width="0.7"/.test(svg), 'the layers are painted as the file paints its parts, the stem’s line made 0.7 wide');
check(/id="stem"[^>]*stroke="#5d7a3a"/.test(ornament) && /id="leaves"[^>]*fill="#5d7a3a"/.test(ornament), 'which is the green the file gives them');

// ── 6. The font ──────────────────────────────────────────────────────────────
const bytes = (...path: string[]): string => readFileSync(join(...path)).toString('base64');
const SOURCE = join(SAMPLES, 'post62', '04-sign', 'fonts');
for (const sample of ['02-card', '03-sheet']) {
  check(
    bytes(POST, sample, 'fonts', 'Baumans-Regular.ttf') === bytes(SOURCE, 'Baumans-Regular.ttf') && bytes(POST, sample, 'fonts', 'OFL.txt') === bytes(SOURCE, 'OFL.txt'),
    `${sample} carries the font post’s font file and its licence, byte for byte`,
  );
}
const licence = readFileSync(join(SOURCE, 'OFL.txt'), 'utf8');
check(licence.includes('Copyright (c) 2011, Cyreal (www.cyreal.org)') && licence.includes('SIL Open Font License, Version 1.1'), 'the licence names Cyreal and the SIL Open Font License, Version 1.1');
check([print, second].every((program) => program.includes('// The font is Baumans, Copyright (c) 2011, Cyreal') && program.includes('@font "./fonts/Baumans-Regular.ttf";')), 'both programs that letter name the font’s maker and licence over their @font line');
check(!cutProgram.includes('@font'), 'cut.pathogen loads no font: it draws no letters');
for (const program of ['print.pathogen', 'cut.pathogen']) {
  const compiled = spawnSync('npx', ['tsx', 'src/cli.ts', join(POST, '03-sheet', program)], { encoding: 'utf8' });
  check(compiled.status === 0 && !(compiled.stderr ?? '').includes('warning'), `${program} compiles with no warning${program === 'print.pathogen' ? ': the font has every letter the guest list uses' : ''}`, (compiled.stderr ?? '').slice(0, 300));
}

console.log(`\n${count} checks, ${failed === 0 ? 'all pass' : `${failed} FAILED`}.`);
process.exit(failed === 0 ? 0 : 1);
