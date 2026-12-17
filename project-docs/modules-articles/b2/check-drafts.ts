// "A Weaving Draft Is Three Lists": the draft, the yarn lists and the kit's rule, checked
// by arithmetic.
//
//   npx tsx project-docs/modules-articles/b2/check-drafts.ts
//
// The draft is a textbook structure and written by us, so there is no file to copy it
// from. What can be checked is what the pages we read say such a cloth does, and that the
// kit's rule gives the same cloth as a second copy of the rule written here.
//
// Read 2026-12-16, and named in the post where it leans on them:
//   Gist Yarn, "How to read a weaving draft" (Amanda Rataj)
//     https://www.gistyarn.com/blogs/how-to-weave/how-to-read-a-weaving-draft
//     the threading is "the horizontal grid at the top of the draft", read "from the right
//     to the left"; the tie-up is "the small square at the upper right"; the treadling is
//     "the grid that travels vertically below the tie-up", read "from the top"; the
//     drawdown is "under the threading draft and to the left of the treadling".
//   Gist Yarn, "Basic weave structures: twill" (Amanda Rataj)
//     https://www.gistyarn.com/blogs/how-to-weave/basic-weave-structures-twill
//     "2/2 twills create a balanced cloth, traveling over two and then under two. This
//     tie-up is one of the most common and versatile too, lifting, in sequence, shafts
//     1+2, 2+3, 3+4, and 1+4."
//   Schacht Spindle, "What is a weaving draft and how do I use it"
//     https://schachtspindle.com/blogs/faqs/what-is-a-weaving-draft-and-how-do-i-use-it
//     "A tie-up with Xs indicates sinking sheds, where Os indicate rising sheds".
//   Handwoven, "Refresh your weaving knowledge with this twill glossary" (2022)
//     https://handwovenmagazine.com/refresh-your-weaving-knowledge-with-this-twill-glossary
//     point twill: orders that "progress through the shafts (or treadles) to the last and
//     then reverse and return to the first"; broken twill: orders that "skip one or more
//     shafts and/or one or more treadles at reversing points, breaking the twill
//     diagonals"; a point threading with a straight treadling "produces a horizontal
//     zigzag design"; a point threading with a point treadling: "cross ('x') or diamond
//     motifs are formed".
//   Handwoven, "Tromp as writ" (Madelyn van der Hoogt, 2015)
//     https://handwovenmagazine.com/tromp-as-writ/
//     "'Tromp as writ' means to 'treadle as written'"; "the design will be symmetrical
//     along the diagonal".
//   Wikipedia, "Houndstooth"
//     https://en.wikipedia.org/wiki/Houndstooth
//     "alternating bands of four dark and four light threads in both warp" and weft,
//     "woven in a simple 2:2 twill, two over/two under the warp, advancing one thread each
//     pass."
//   Wikipedia, "Warp and weft": "each warp thread is called a warp end"; "a pick is a
//     single weft thread that crosses the warp thread".
//     https://en.wikipedia.org/wiki/Warp_and_weft
//   Handwoven, "Handweaving.net: from the beginning and into the future" (Sherrie Amada
//     Miller; the magazine's November/December 2022 issue)
//     https://handwovenmagazine.com/handweaving-net-from-the-beginning-and-into-the-future/
//     "Handweaving.net holds over 75,000 weaving drafts."
//   Handwoven, "Ever wonder what WIFs are good for?" (Lynn Rognsvoog, 2024)
//     https://handwovenmagazine.com/ever-wonder-what-wifs-are-good-for/
//     "WIF stands for Weaving Information File."; "It's a non-proprietary file format for
//     weaving drafts that lets you open and work with a file from someone else, even if
//     they used different weaving software than yours."; "you can open a WIF with a plain
//     text editor and read the content".
//   Schacht Spindle (the page above), on the two kinds of loom: a rising shed is "a loom
//     where the shafts go up from the action of a treadle or lever"; a sinking shed is the
//     reverse.
//   Gist Yarn's guide to drafts (the page above): its patterns are "written for rising
//     shed (jack) looms".
//   Wikipedia, "Loom": a shaft is "a heald frame, which is, confusingly, also called a
//     shaft and a harness"; "the weaver controls the shedding with their feet, by treading
//     on treadles."
//     https://en.wikipedia.org/wiki/Loom
//
// Said in the post with no page behind it, and so said as our own: that the cloth's
// picture is worked out square by square from the other three parts (it is the rule
// below), and what the kit does not cover.
//
// It checks:
//   1. twill.yaml is that tie-up, on four shafts, and every list names shafts and treadles
//      the draft has;
//   2. the kit's rule (asked through a small program, compiled by the command line) gives
//      the same cloth as the rule written here, for all four ways of treadling;
//   3. Straight is a 2/2 twill: every thread goes over two and under two, and each pick is
//      the one before moved one thread along; Reversed moves the other way; Point turns
//      back on itself; Broken has no such steady step;
//   4. what the post tells a reader to try: the threading changed to a point, 1 2 3 4 3 2,
//      and treadled the same way, gives a cloth that is the same across its diagonal;
//   5. houndstooth.csv is four dark and four light in the warp and in the weft, and with
//      the straight treadling the cloth's colours repeat every eight threads each way,
//      half of them dark;
//   6. the other samples hold the same lists, the same kit and the same draft file.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post65');
const SAMPLER = join(POST, '03-sampler');
const SCRATCH = join('tmp', 'modules-articles', 'b2', 'check');
const THREADS = 24;

let failed = 0;
const check = (ok: boolean, what: string): void => {
  if (!ok) failed += 1;
  console.log(`${ok ? '  ok  ' : '  FAIL'}  ${what}`);
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const numbers = (list: string): number[] => list.split(',').map((item) => Number(item.trim()));

// The draft file, read here by its lines, not by the compiler.
const yaml = readFileSync(join(SAMPLER, 'data', 'twill.yaml'), 'utf8');
const shafts = Number(/^shafts: (\d+)$/m.exec(yaml)?.[1]);
const threading = numbers(/^threading: \[([^\]]+)\]$/m.exec(yaml)?.[1] ?? '');
const tieUp = [...yaml.matchAll(/^ {2}- \[([^\]]+)\]$/gm)].map((found) => numbers(found[1]));
const treadlings = [...yaml.matchAll(/^ {2}- name: (\w+)\n {4}treadling: \[([^\]]+)\]$/gm)].map((found) => ({
  name: found[1],
  treadles: numbers(found[2]),
}));

/** The rule, a second time: a warp thread shows where its shaft is one the pick's treadle lifts. */
function drawdown(threads: number[], treadles: number[], size = THREADS): boolean[][] {
  return Array.from({ length: size }, (_row, pick) =>
    Array.from({ length: size }, (_cell, end) =>
      tieUp[treadles[pick % treadles.length] - 1].includes(threads[end % threads.length]),
    ),
  );
}
const asText = (rows: boolean[][]): string[] => rows.map((row) => row.map((up) => (up ? '1' : '0')).join(''));
/** The lengths of the runs of equal values along a line that goes round (the cloth repeats). */
function runs(line: boolean[]): number[] {
  const start = line.findIndex((value, index) => value !== line[(index + line.length - 1) % line.length]);
  if (start < 0) return [line.length];
  const lengths: number[] = [];
  let length = 0;
  for (let step = 0; step < line.length; step += 1) {
    const at = (start + step) % line.length;
    if (step > 0 && line[at] !== line[(at + line.length - 1) % line.length]) {
      lengths.push(length);
      length = 0;
    }
    length += 1;
  }
  lengths.push(length);
  return lengths;
}
const column = (rows: boolean[][], end: number): boolean[] => rows.map((row) => row[end]);
/** How far each pick is moved along from the one before, when it is the same pick moved; else null. */
function steps(rows: boolean[][]): (number | null)[] {
  const width = rows[0].length;
  return rows.slice(1).map((row, index) => {
    for (const step of [1, -1]) {
      if (row.every((up, end) => up === rows[index][(end + step + width) % width])) return step;
    }
    return null;
  });
}

// 1. The draft file.
console.log('twill.yaml');
check(shafts === 4 && same(threading, [1, 2, 3, 4]), 'four shafts, threaded 1 2 3 4');
check(same(tieUp, [[1, 2], [2, 3], [3, 4], [1, 4]]), 'the tie-up lifts, in order, shafts 1+2, 2+3, 3+4 and 1+4');
check(
  tieUp.every((lifted) => lifted.length === 2 && new Set(lifted).size === 2),
  'every treadle lifts two of the four shafts: two up, two down',
);
check(same(treadlings.map((way) => way.name), ['Straight', 'Reversed', 'Point', 'Broken']), 'four ways of treadling, in the order the post names them');
check(
  threading.every((shaft) => shaft >= 1 && shaft <= shafts) &&
    tieUp.flat().every((shaft) => shaft >= 1 && shaft <= shafts) &&
    treadlings.every((way) => way.treadles.every((treadle) => treadle >= 1 && treadle <= tieUp.length)),
  'every list names a shaft or a treadle the draft has',
);

// 2. The kit's rule, asked through a program.
rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });
cpSync(SAMPLER, SCRATCH, { recursive: true, filter: (from) => !from.endsWith('.svg') && !from.includes('previews') });
writeFileSync(
  join(SCRATCH, 'probe.pathogen'),
  [
    'import * as kit from "./parts/draft.pathogen";',
    'import twill from "./data/twill.yaml";',
    'import yarns from "./data/houndstooth.csv" with {',
    '  columns: [',
    '    { key: "part", type: String },',
    '    { key: "count", type: Integer },',
    '    { key: "colour", type: String },',
    '    { key: "name", type: String }',
    '  ]',
    '};',
    `let size = { ends: ${THREADS}, picks: ${THREADS} };`,
    'for (way in twill.treadlings) {',
    '  let draft = kit.draftOf(twill, way);',
    '  kit.check(draft);',
    '  for (pick in 0..<size.picks) {',
    "    let row = '';",
    '    for (end in 0..<size.ends) {',
    '      row = `${row}${kit.warpShows(draft, end, pick) ? 1 : 0}`;',
    '    }',
    '    log(`cloth ${way.name} ${row}`);',
    '  }',
    '}',
    'let colours = kit.colours(yarns, size);',
    "let warp = 'warp';",
    'for (colour in colours.warp) {',
    '  warp = `${warp} ${colour}`;',
    '}',
    "let weft = 'weft';",
    'for (colour in colours.weft) {',
    '  weft = `${weft} ${colour}`;',
    '}',
    'log(warp);',
    'log(weft);',
    'for (yarn in kit.palette(yarns)) {',
    '  log(`yarn ${yarn.name} ${yarn.colour}`);',
    '}',
  ].join('\n'),
);
// --json prints one document, the program's log() lines among it. An error in the probe
// stops this script: its checks would mean nothing.
const result = execFileSync('npx', ['tsx', 'src/cli.ts', join(SCRATCH, 'probe.pathogen'), '--json'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
  maxBuffer: 1 << 26,
});
const logs = (JSON.parse(result) as { logs: { parts: { value: string }[] }[] }).logs;
const lines = logs.map((entry) => entry.parts.map((part) => part.value).join(' '));
const kitCloth = (name: string): string[] =>
  lines.filter((line) => line.startsWith(`cloth ${name} `)).map((line) => line.slice(`cloth ${name} `.length));

console.log('the kit’s rule against the rule written here');
const cloths: Record<string, boolean[][]> = {};
for (const way of treadlings) {
  cloths[way.name] = drawdown(threading, way.treadles);
  const fromKit = kitCloth(way.name);
  check(fromKit.length === THREADS && same(fromKit, asText(cloths[way.name])), `${way.name}: the same ${THREADS} by ${THREADS} threads`);
}

// 3. What each way of treadling does.
console.log('the four cloths');
const straight = cloths.Straight;
check(
  straight.every((row) => runs(row).every((length) => length === 2)) &&
    straight[0].every((_up, end) => runs(column(straight, end)).every((length) => length === 2)),
  'Straight: every thread, warp and weft, goes over two and under two',
);
check(steps(straight).every((step) => step === steps(straight)[0] && step !== null), 'Straight: each pick is the one before, moved one thread along');
check(
  steps(cloths.Reversed).every((step) => step !== null && step === -(steps(straight)[0] ?? 0)),
  'Reversed: each pick is moved one thread the other way',
);
const pointSteps = steps(cloths.Point);
check(pointSteps.includes(1) && pointSteps.includes(-1) && !pointSteps.includes(null), 'Point: the cloth steps one way, then turns and steps back');
const point = treadlings.find((way) => way.name === 'Point')?.treadles ?? [];
check(
  cloths.Point.every((row, pick) => same(row, cloths.Point[(point.length - (pick % point.length)) % point.length])),
  'Point: the picks either side of a turn are the same',
);
check(steps(cloths.Broken).includes(null), 'Broken: no steady step from pick to pick, so no diagonal');
check(
  cloths.Broken.every((row) => runs(row).every((length) => length === 2)),
  'Broken: across a pick the weft still goes over two and under two',
);

// 4. The change the post tells a reader to make.
console.log('a point threading, treadled as it is threaded');
const pointThreading = [1, 2, 3, 4, 3, 2];
const diamonds = drawdown(pointThreading, pointThreading);
check(same(point, pointThreading), 'the file’s Point treadling is that same list');
// "Symmetrical along the diagonal": a mirror line that runs corner to corner of a repeat.
// Which line depends on the tie-up, so look for it: the cloth at (pick, end) must equal the
// cloth at (end + k, pick + k) for one k, every thread counted round the repeat of 6.
const mirror = [0, 1, 2, 3, 4, 5].filter((shift) =>
  diamonds.every((row, pick) => row.every((up, end) => up === diamonds[(end + shift) % 6][(pick + shift) % 6])),
);
check(mirror.length > 0, `the cloth is the same either side of a diagonal (the one ${mirror.join(' or ')} threads along)`);
check(
  diamonds.every((row) => row.every((up, end) => up === row[(6 - (end % 6)) % 6])) &&
    diamonds.every((row, pick) => same(row, diamonds[(6 - (pick % 6)) % 6])),
  'and the same either side of each point, across and down: a diamond',
);
console.log(asText(diamonds.slice(0, 12)).map((row) => `        ${row.slice(0, 12).replaceAll('1', '#').replaceAll('0', '.')}`).join('\n'));
// The same threading under the straight treadling: "a horizontal zigzag design". Across a
// pick the cloth turns at each point of the threading, and down the cloth each pick is
// the one before moved along, one way on the climb and the other way after the turn.
const zigzag = drawdown(pointThreading, [1, 2, 3, 4]);
check(
  zigzag.every((row) => row.every((up, end) => up === row[(6 - (end % 6)) % 6])),
  'under the straight treadling, every pick is the same either side of each point: a zigzag across',
);
check(
  !zigzag.every((row, pick) => same(row, zigzag[(4 - (pick % 4)) % 4])),
  'and the picks do not mirror down the cloth, so the zigzag runs across, not as diamonds',
);

// 5. The second yarn list.
console.log('houndstooth.csv');
const DARK = '#27364f';
const LIGHT = '#d9c8a0';
const rowsOf = (file: string): string[][] =>
  readFileSync(join(SAMPLER, 'data', file), 'utf8')
    .trim()
    .split('\n')
    .map((line) => line.split(','));
const houndstooth = rowsOf('houndstooth.csv');
check(same(houndstooth[0], ['part', 'count', 'colour', 'name']), 'its columns are part, count, colour and name');
check(
  same(houndstooth.slice(1), [
    ['warp', '4', DARK, 'indigo'],
    ['warp', '4', LIGHT, 'flax'],
    ['weft', '4', DARK, 'indigo'],
    ['weft', '4', LIGHT, 'flax'],
  ]),
  'four dark and four light, in the warp and in the weft',
);
const order = Array.from({ length: THREADS }, (_thread, index) => (index % 8 < 4 ? DARK : LIGHT));
const colourLine = (part: string): string[] => (lines.find((line) => line.startsWith(`${part} `)) ?? '').split(' ').slice(1);
check(same(colourLine('warp'), order) && same(colourLine('weft'), order), 'the kit gives each thread that colour, and the order repeats');
check(
  same(lines.filter((line) => line.startsWith('yarn ')), [`yarn indigo ${DARK}`, `yarn flax ${LIGHT}`]),
  'the kit finds two colours in the list, each once',
);
const coloured = straight.map((row, pick) => row.map((up, end) => (up ? order[end] : order[pick])));
check(
  coloured.every((row, pick) => row.every((colour, end) => colour === coloured[(pick + 8) % THREADS][end] && colour === coloured[pick][(end + 8) % THREADS])),
  'with the straight treadling, the colours repeat every eight threads each way',
);
const darkInARepeat = coloured.slice(0, 8).flatMap((row) => row.slice(0, 8)).filter((colour) => colour === DARK).length;
check(darkInARepeat === 32, 'half of each repeat, 32 squares of 64, is dark');
// Reversed weaves the same check facing the other way: its coloured cloth is the straight
// one's mirror image, left to right, moved along by some number of threads.
const colouredOf = (rows: boolean[][]): string[][] => rows.map((row, pick) => row.map((up, end) => (up ? order[end] : order[pick])));
const reversedColoured = colouredOf(cloths.Reversed);
// A mirror image may sit anywhere on the repeat of eight, so try each place: the cloth at
// (pick, end) against the straight cloth at (pick moved down, the mirrored end moved along).
const wrap = (value: number): number => ((value % 8) + 8) % 8;
const mirrors: string[] = [];
for (let down = 0; down < 8; down += 1) {
  for (let along = 0; along < 8; along += 1) {
    if (reversedColoured.every((row, pick) => row.every((colour, end) => colour === coloured[wrap(pick + down)][wrap(along - end)]))) {
      mirrors.push('left to right');
    }
    if (reversedColoured.every((row, pick) => row.every((colour, end) => colour === coloured[wrap(down - pick)][wrap(end + along)]))) {
      mirrors.push('top to bottom');
    }
  }
}
check(mirrors.length > 0, `Reversed gives the same check as Straight, mirrored (${[...new Set(mirrors)].join(' and ') || 'no mirror fits'})`);
const sameWayRound = [0, 1, 2, 3, 4, 5, 6, 7].some((down) =>
  [0, 1, 2, 3, 4, 5, 6, 7].some((along) =>
    reversedColoured.every((row, pick) => row.every((colour, end) => colour === coloured[wrap(pick + down)][wrap(end + along)])),
  ),
);
check(!sameWayRound, 'and it is a mirror image, not the same check moved along');
check(
  !same(colouredOf(cloths.Point).slice(0, 8), coloured.slice(0, 8)) && !same(colouredOf(cloths.Broken).slice(0, 8), coloured.slice(0, 8)),
  'Point and Broken give figures of their own',
);
const plain = rowsOf('yarns.csv');
check(
  same(plain.slice(1), [
    ['warp', '1', DARK, 'indigo'],
    ['weft', '1', LIGHT, 'flax'],
  ]),
  'yarns.csv is one dark warp and one light weft, in the same two colours',
);

// 6. The copies.
console.log('the other samples');
const read = (...path: string[]): string => readFileSync(join(POST, ...path), 'utf8');
check(read('02-draft', 'parts', 'draft.pathogen') === read('03-sampler', 'parts', 'draft.pathogen'), '02-draft has the same kit');
check(read('02-draft', 'data', 'twill.yaml') === yaml, '02-draft has the same draft file');
const rule = read('01-rule.pathogen');
const listIn = (text: string, name: string): unknown => {
  const found = new RegExp(`let ${name} = (\\[[\\s\\S]*?\\]);`).exec(text);
  return found ? JSON.parse(found[1].replace(/,(\s*\])/g, '$1')) : undefined;
};
check(same(listIn(rule, 'threading'), threading), '01-rule: its threading is the file’s');
check(same(listIn(rule, 'tieUp'), tieUp), '01-rule: its tie-up is the file’s');
check(same(listIn(rule, 'treadling'), treadlings[0].treadles), '01-rule: its treadling is the file’s Straight');
const main = read('03-sampler', 'main.pathogen');
const other = read('03-sampler', 'houndstooth.pathogen');
const differing = main.split('\n').filter((line, index) => line !== other.split('\n')[index]);
check(
  main.split('\n').length === other.split('\n').length && same(differing, ['import yarns from "./data/yarns.csv" with {']),
  'houndstooth.pathogen is main.pathogen with the line that names the yarn list changed',
);

console.log(failed === 0 ? '\nAll checks pass.' : `\n${failed} check(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
