// Checks the origami post's samples by working the crease pattern out a second way.
//
//   npx tsx project-docs/modules-articles/b7/check-creases.ts
//   npx tsx project-docs/modules-articles/b7/check-creases.ts --all
//
// No paper was folded. What can be checked without folding is the pattern and
// the arithmetic of the two rules, and that is what this does:
//
//   1. THE FINISHED PATTERN, FROM ITS DESCRIPTION. The kit builds a sheet out of
//      units: it lays 2 by 2 squares like bricks, joins them and drops what
//      hangs off. This script never builds a unit. It draws the finished sheet
//      from what the sources say of it (Verrill, Bridges 2021, figure 1:
//      "Horizontal and vertical grid lines are mountain folds", "Diagonal lines
//      are valley folds"): on a sheet 2 x across steps wide and 2 x down high,
//      every upright line inside the sheet is a mountain fold for its full
//      height; every level line two steps apart is a mountain fold for its full
//      width; the border is the paper's edge; and a valley fold runs one step
//      diagonally from each unit's centre to each of its corners. Everything is
//      cut into pieces one step long so two patterns compare piece by piece.
//   2. THE DRAWING, READ BACK. main.pathogen is compiled by the command line and
//      each layer's path data read as pieces, the step and the border divided
//      out. The three sets (valley, mountain, edge) have to be the description's
//      three sets exactly. Any piece in one and not the other is named. The
//      programs draw the paper as one rectangle and not the pattern's 'edge'
//      creases, so the drawn edge is that rectangle's outline cut into steps,
//      and the kit's own 'edge' creases are read from log() lines (see 3).
//   3. THE TWO RULES, IN WHOLE NUMBERS. Every direction in this pattern is one
//      of eight, so an angle is a count of 45s and no floating point is used.
//      At each point inside the described sheet: Maekawa's rule (mountains and
//      valleys differ by two) and Kawasaki's (every other angle adds up to 180).
//      A point one crease runs straight through is no meeting point. The points
//      and each one's count of mountains and valleys have to be what the kit's
//      own check() reports, which is read from log() lines of a small program
//      held in this script and compiled with the project's files.
//   4. TWO THINGS THE KIT DOES NOT CHECK, checked here: that the drawn pieces
//      cut the sheet into faces without crossing (Euler's formula, and every
//      face a triangle, and the faces' areas adding up to the sheet's), and the
//      rule that goes with a point's smallest angles (Kawasaki and Justin's:
//      the creases on either side of a smallest angle are of different kinds).
//   5. THE ONE-FILE SAMPLES, each number in their lettering worked out here.
//   6. THE BROKEN SHEETS the post shows: the unit's spine made a valley fold,
//      the units stacked in columns, and one valley fold aimed at the middle
//      of a side (the one that breaks Kawasaki's rule and not Maekawa's at the
//      point the program stops on). Each is described here the same direct
//      way, and what fails, where, on which rule and with what numbers is
//      compared with what the kit says: its byCount and byAngle one by one,
//      and the message main.pathogen stops with.
//   7. THE TABLE, MISTYPED seven ways: what main.pathogen stops with.
//   8. HOW LONG A LARGE SHEET TAKES. Not a check, and counted in no total.
//
// Cases: the two programs as published, every row of the table, and every sheet
// from 1 by 1 to 8 by 8 units (the table swapped for one row in a scratch copy,
// widths chosen so that some steps are not whole numbers).
//
// How a program is compiled: as b6/check-carton.ts does it. The command line
// (src/cli.ts) is run on the file; a changed table or a changed module is
// written to a copy of the project under tmp/b7/check/, never to the sample.
//
// The numbers the post states are written to facts.json, beside this file.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const post = join(root, 'website', 'blog', 'samples', 'post70');
const published = join(post, '04-waterbomb');
// --project points the check at a changed copy of the kit, to see it fail.
let project = published;
let scratch = join(root, 'tmp', 'b7', 'check');

type Kind = 'mountain' | 'valley' | 'edge' | 'off';
type Point = [number, number];
/** A pattern: each piece by its name, and its kind. */
type Pieces = Map<string, Kind>;

let passed = 0;
let failed = 0;
let everyLine = false;
const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passed++;
  else failed++;
  results.push({ name, ok, detail });
  // A failure is always printed; a pass only with --all, since there are hundreds.
  if (!ok || everyLine) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}
/** A part of the run that can't be carried out is a failure, not a crash. */
function attempt<T>(name: string, run: () => T): T | null {
  try {
    return run();
  } catch (error) {
    check(`${name}: could be carried out`, false, error instanceof Error ? error.message : String(error));
    return null;
  }
}

const near = (a: number, b: number, by = 1e-6): boolean => Math.abs(a - b) <= by;
/** A number as the post would print it: nothing after six decimal places. */
const tidy = (value: number): number => Number(value.toFixed(6));

// ─── Pieces ─────────────────────────────────────────────────────────────────

/** A piece's name, the same whichever end is given first: the higher end first, then the one further left. */
function nameOf(a: Point, b: Point): string {
  const aFirst = a[1] < b[1] || (a[1] === b[1] && a[0] <= b[0]);
  const [first, second] = aFirst ? [a, b] : [b, a];
  return `${first[0]},${first[1]} ${second[0]},${second[1]}`;
}
const endsOf = (name: string): [Point, Point] => name.split(' ').map((end) => end.split(',').map(Number) as Point) as [Point, Point];
const namesOfKind = (pieces: Pieces, kind: Kind): Set<string> => new Set([...pieces].filter(([, each]) => each === kind).map(([name]) => name));
const countOfKind = (pieces: Pieces, kind: Kind): number => namesOfKind(pieces, kind).size;

/** What is in one set and not the other, named, a few of each. */
function difference(described: Set<string>, drawn: Set<string>): string {
  const missing = [...described].filter((name) => !drawn.has(name));
  const extra = [...drawn].filter((name) => !described.has(name));
  const some = (names: string[]): string => `${names.slice(0, 4).join('; ')}${names.length > 4 ? '; ...' : ''}`;
  const parts: string[] = [];
  if (missing.length > 0) parts.push(`${missing.length} described and not drawn: ${some(missing)}`);
  if (extra.length > 0) parts.push(`${extra.length} drawn and not described: ${some(extra)}`);
  return parts.join(' | ');
}

// ─── 1. The finished pattern, from its description ──────────────────────────

/** A broken sheet the post shows. As published, neither is on. */
interface Changes {
  /** The upright through a unit's centre, as far as its top and its foot, is a valley fold. */
  spineIsValley: boolean;
  /** No row is moved along: every unit stands under the one above. */
  stacked: boolean;
  /** The valley fold toward a unit's upper right corner ends at the middle of its right side instead: a level step, not a diagonal one. */
  valleyToSide: boolean;
}
const AS_PUBLISHED: Changes = { spineIsValley: false, stacked: false, valleyToSide: false };

/** Is a row's unit centred on the odd uprights (1, 3, 5...) or the even ones (0, 2, 4...)? */
const centredOnOdd = (row: number, changes: Changes): boolean => changes.stacked || row % 2 === 0;

/** Where the units' centres are. A row centred on the even uprights starts and ends with a centre on the border. */
function centresOf(across: number, down: number, changes: Changes): Point[] {
  const out: Point[] = [];
  for (let row = 0; row < down; row++) {
    if (centredOnOdd(row, changes)) for (let column = 0; column < across; column++) out.push([2 * column + 1, 2 * row + 1]);
    else for (let column = 0; column <= across; column++) out.push([2 * column, 2 * row + 1]);
  }
  return out;
}

/** The finished sheet, straight from the description: whole lines, cut into pieces a step long. */
function described(across: number, down: number, changes: Changes = AS_PUBLISHED): Pieces {
  const wide = across * 2;
  const high = down * 2;
  const pieces: Pieces = new Map();
  const put = (a: Point, b: Point, kind: Kind): void => {
    const name = nameOf(a, b);
    if (pieces.has(name)) throw new Error(`the description draws the piece ${name} twice`);
    pieces.set(name, kind);
  };
  // The border is the paper's edge.
  for (let x = 0; x < wide; x++) {
    put([x, 0], [x + 1, 0], 'edge');
    put([x, high], [x + 1, high], 'edge');
  }
  for (let y = 0; y < high; y++) {
    put([0, y], [0, y + 1], 'edge');
    put([wide, y], [wide, y + 1], 'edge');
  }
  // Every upright line inside the sheet, for its full height.
  for (let x = 1; x < wide; x++) {
    for (let y = 0; y < high; y++) {
      const throughACentre = (x % 2 === 1) === centredOnOdd(Math.floor(y / 2), changes);
      put([x, y], [x, y + 1], changes.spineIsValley && throughACentre ? 'valley' : 'mountain');
    }
  }
  // Every level line two steps apart, for its full width.
  for (let y = 2; y <= high - 2; y += 2) {
    for (let x = 0; x < wide; x++) put([x, y], [x + 1, y], 'mountain');
  }
  // A diagonal step from each centre to each corner that is on the sheet.
  for (const [x, y] of centresOf(across, down, changes)) {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const aside = changes.valleyToSide && side === 1 && end === -1;
        if (x + side >= 0 && x + side <= wide) put([x, y], [x + side, aside ? y : y + end], 'valley');
      }
    }
  }
  return pieces;
}

/**
 * What hangs off the sheet before it is trimmed: the outer half of each unit
 * centred on the border. Two diagonals, the outer halves of its top and its
 * foot, and its outer side in two pieces.
 */
function hangingOff(across: number, down: number): Set<string> {
  const wide = across * 2;
  const out = new Set<string>();
  for (const [x, y] of centresOf(across, down, AS_PUBLISHED)) {
    if (x !== 0 && x !== wide) continue;
    const outer = x === 0 ? -1 : wide + 1;
    for (const end of [-1, 1]) {
      out.add(nameOf([x, y], [outer, y + end]));
      out.add(nameOf([x, y + end], [outer, y + end]));
      out.add(nameOf([outer, y], [outer, y + end]));
    }
  }
  return out;
}

/** The counts the description gives without drawing anything: a third way, by formula. */
function countedByFormula(across: number, down: number): { edge: number; mountain: number; valley: number; points: number; centres: number; corners: number } {
  const wide = across * 2;
  const high = down * 2;
  const oddRows = Math.floor(down / 2);
  const evenRows = down - oddRows;
  const centres = evenRows * across + oddRows * (across - 1);
  const corners = (wide - 1) * (down - 1);
  return {
    edge: 2 * wide + 2 * high,
    mountain: (wide - 1) * high + (down - 1) * wide,
    valley: 4 * across * down,
    points: centres + corners,
    centres,
    corners,
  };
}

// ─── 3. The two rules, in whole numbers ─────────────────────────────────────

// The eight directions, each 45 degrees on from the last: 0 points right and 90 down the page.
const DIRECTIONS: Point[] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

interface Meeting {
  at: Point;
  /** Each crease that leaves the point: its direction as a count of 45s, and its kind. */
  leaving: { toward: number; kind: Kind }[];
  mountains: number;
  valleys: number;
  /**
   * Every other angle added up, in degrees, starting from the first crease and from the second. Null with an odd
   * number of creases: "every other" then has no meaning, and the point fails Kawasaki's rule, as it does in the
   * kit, whose byAngle asks for an even number of creases before it looks at the sum.
   */
  everyOther: [number, number] | null;
  maekawa: boolean;
  kawasaki: boolean;
  /** The rule of the smallest angles, which the kit does not check. */
  smallestAngles: boolean;
  folds: boolean;
}

/**
 * Among the creases round a run of equal angles that is smaller than the angle
 * on each side of it, mountains and valleys are equal in number when the run has
 * an odd number of angles, and differ by one when it has an even number.
 */
function smallestAnglesHold(leaving: { toward: number; kind: Kind }[]): boolean {
  const n = leaving.length;
  if (n < 2) return true;
  const gaps = leaving.map((crease, i) => (leaving[(i + 1) % n].toward - crease.toward + 8) % 8 || 8);
  if (gaps.every((gap) => gap === gaps[0])) return true;
  for (let start = 0; start < n; start++) {
    // A run starts after a larger angle.
    if (gaps[(start - 1 + n) % n] <= gaps[start]) continue;
    let length = 1;
    while (gaps[(start + length) % n] === gaps[start]) length++;
    if (gaps[(start + length) % n] < gaps[start]) continue;
    let mountains = 0;
    let valleys = 0;
    for (let i = 0; i <= length; i++) {
      const kind = leaving[(start + i) % n].kind;
      if (kind === 'mountain') mountains++;
      if (kind === 'valley') valleys++;
    }
    if (Math.abs(mountains - valleys) !== (length % 2 === 1 ? 0 : 1)) return false;
  }
  return true;
}

/** Every point inside the sheet where creases meet, held to the rules. */
function meetingsOf(pieces: Pieces, wide: number, high: number): Meeting[] {
  const out: Meeting[] = [];
  for (let y = 1; y < high; y++) {
    for (let x = 1; x < wide; x++) {
      const leaving: { toward: number; kind: Kind }[] = [];
      DIRECTIONS.forEach(([dx, dy], toward) => {
        const kind = pieces.get(nameOf([x, y], [x + dx, y + dy]));
        if (kind) leaving.push({ toward, kind });
      });
      if (leaving.length === 0) continue;
      // Two pieces of one kind in opposite directions are one crease running through.
      if (leaving.length === 2 && leaving[0].kind === leaving[1].kind && leaving[1].toward - leaving[0].toward === 4) continue;
      const mountains = leaving.filter((crease) => crease.kind === 'mountain').length;
      const valleys = leaving.filter((crease) => crease.kind === 'valley').length;
      const n = leaving.length;
      const gaps = leaving.map((crease, i) => (leaving[(i + 1) % n].toward - crease.toward + 8) % 8 || 8);
      const sum = (first: number): number => gaps.filter((_, i) => i % 2 === first).reduce((total, gap) => total + gap, 0) * 45;
      const everyOther: [number, number] | null = n % 2 === 0 ? [sum(0), sum(1)] : null;
      const maekawa = Math.abs(mountains - valleys) === 2;
      const kawasaki = everyOther !== null && everyOther[0] === 180 && everyOther[1] === 180;
      out.push({ at: [x, y], leaving, mountains, valleys, everyOther, maekawa, kawasaki, smallestAngles: smallestAnglesHold(leaving), folds: maekawa && kawasaki });
    }
  }
  return out;
}

/**
 * The points inside the sheet that one crease runs straight through: two pieces of one kind in opposite directions
 * and nothing else. A reader that takes the drawing as lines and not as pieces a step long (Origami Simulator, say)
 * counts the two pieces as one fold, so it counts this many fewer folds of that kind.
 */
function runThroughs(pieces: Pieces, wide: number, high: number): { mountain: number; valley: number } {
  const out = { mountain: 0, valley: 0 };
  for (let y = 1; y < high; y++) {
    for (let x = 1; x < wide; x++) {
      const leaving = DIRECTIONS.flatMap(([dx, dy], toward) => {
        const kind = pieces.get(nameOf([x, y], [x + dx, y + dy]));
        return kind ? [{ toward, kind }] : [];
      });
      if (leaving.length === 2 && leaving[0].kind === leaving[1].kind && leaving[1].toward - leaving[0].toward === 4 && (leaving[0].kind === 'mountain' || leaving[0].kind === 'valley')) out[leaving[0].kind]++;
    }
  }
  return out;
}

/** A point by the creases that leave it, as 03-rules.pathogen writes one: "45 valley, 90 mountain, ...". */
const signatureOf = (meeting: Meeting): string => meeting.leaving.map((crease) => `${crease.toward * 45} ${crease.kind}`).join(', ');

// ─── The order the kit comes to the points in ───────────────────────────────

/**
 * Which point fails FIRST is a fact about the kit's order, not about the
 * pattern, so the description above can't give it. This replays the order alone,
 * as the sources of unit() and bricks() list their creases (rows from the top,
 * units from the left; in a unit the four diagonals, then each half of the spine
 * with the two pieces of the side it ends on, then the left side and the right),
 * and notes each point the first time a piece that is on the sheet touches it.
 * Which pieces are on the sheet, and every kind, still come from the description.
 */
function kitOrder(across: number, down: number, changes: Changes, onSheet: Pieces): string[] {
  const order: string[] = [];
  const seen = new Set<string>();
  const touch = (a: Point, b: Point): void => {
    if (!onSheet.has(nameOf(a, b))) return;
    for (const [x, y] of [a, b]) {
      const name = `${x},${y}`;
      if (!seen.has(name)) {
        seen.add(name);
        order.push(name);
      }
    }
  };
  for (let row = 0; row < down; row++) {
    const moved = changes.stacked ? 0 : row % 2;
    for (let column = 0; column <= across - 1 + moved; column++) {
      const x = column * 2 + 1 - moved;
      const y = row * 2 + 1;
      for (const side of [-1, 1]) for (const end of [-1, 1]) touch([x, y], [x + side, changes.valleyToSide && side === 1 && end === -1 ? y : y + end]);
      for (const end of [-1, 1]) {
        touch([x, y], [x, y + end]);
        for (const side of [-1, 1]) touch([x, y + end], [x + side, y + end]);
      }
      for (const side of [-1, 1]) for (const end of [-1, 1]) touch([x + side, y], [x + side, y + end]);
    }
  }
  return order;
}

// ─── 2. Reading a drawing back ──────────────────────────────────────────────

const NUMBER = '-?\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?';

function layerData(svg: string, layer: string): string {
  const found = svg.match(new RegExp(`<path data-layer-name="${layer}"[^>]* d="([^"]*)"`));
  if (!found) throw new Error(`the drawing has no path layer named ${layer}`);
  return found[1];
}

/** Every `M x y L x y` of a layer, and whatever else the layer holds. */
function strokesOf(d: string): { strokes: [Point, Point][]; rest: string } {
  const one = new RegExp(`M (${NUMBER}) (${NUMBER}) L (${NUMBER}) (${NUMBER})`, 'g');
  const strokes: [Point, Point][] = [...d.matchAll(one)].map((found) => [
    [Number(found[1]), Number(found[2])],
    [Number(found[3]), Number(found[4])],
  ]);
  return { strokes, rest: d.replace(one, '').replace(/\s+/g, ' ').trim() };
}

interface Placing {
  x: number;
  y: number;
  step: number;
}
interface Read {
  names: Set<string>;
  /** Anything a reader of pieces can't accept: a stroke off the grid, longer than a step, drawn twice, or not a stroke. */
  problems: string[];
}
/** A layer's strokes as pieces of the grid, the step and the corner divided out. */
function piecesOf(d: string, placing: Placing, allowedRest = ''): Read {
  const { strokes, rest } = strokesOf(d);
  const names = new Set<string>();
  const problems: string[] = [];
  if (rest !== allowedRest) problems.push(`the layer holds more than strokes: ${rest.slice(0, 60)}`);
  for (const [from, to] of strokes) {
    const ends = [from, to].map(([x, y]) => [(x - placing.x) / placing.step, (y - placing.y) / placing.step]);
    if (ends.some(([x, y]) => !near(x, Math.round(x)) || !near(y, Math.round(y)))) {
      problems.push(`a stroke ends off the grid: ${from.join(' ')} to ${to.join(' ')}`);
      continue;
    }
    const [a, b] = ends.map(([x, y]) => [Math.round(x), Math.round(y)] as Point);
    const dx = Math.abs(a[0] - b[0]);
    const dy = Math.abs(a[1] - b[1]);
    if (dx > 1 || dy > 1 || dx + dy === 0) {
      problems.push(`a stroke is not one step long: ${a.join(',')} to ${b.join(',')}`);
      continue;
    }
    const name = nameOf(a, b);
    if (names.has(name)) problems.push(`the piece ${name} is drawn twice`);
    names.add(name);
  }
  return { names, problems };
}

/** A layer that is one rectangle, as rect() writes it, or null. */
function rectOf(d: string): { x: number; y: number; width: number; height: number } | null {
  const found = d.match(new RegExp(`^M (${NUMBER}) (${NUMBER}) l (${NUMBER}) 0 l 0 (${NUMBER}) l (${NUMBER}) 0 z$`));
  if (!found || Number(found[5]) !== -Number(found[3])) return null;
  return { x: Number(found[1]), y: Number(found[2]), width: Number(found[3]), height: Number(found[4]) };
}

/**
 * The paper's edge. The programs draw the paper as one rectangle and never draw
 * the pattern's 'edge' creases, so the edge is read off the rectangle's outline,
 * cut into pieces of the grid a step long.
 */
function outlineOf(svg: string, placing: Placing): Read {
  const d = layerData(svg, 'paper');
  const rect = rectOf(d);
  if (!rect) return { names: new Set(), problems: [`the paper is not one rectangle: ${d.slice(0, 60)}`] };
  const corners = [(rect.x - placing.x) / placing.step, (rect.y - placing.y) / placing.step, (rect.x + rect.width - placing.x) / placing.step, (rect.y + rect.height - placing.y) / placing.step];
  if (corners.some((value) => !near(value, Math.round(value))) || rect.width <= 0 || rect.height <= 0) return { names: new Set(), problems: [`the paper's corners are off the grid: ${d}`] };
  const [left, top, right, foot] = corners.map(Math.round);
  const names = new Set<string>();
  for (let x = left; x < right; x++) {
    names.add(nameOf([x, top], [x + 1, top]));
    names.add(nameOf([x, foot], [x + 1, foot]));
  }
  for (let y = top; y < foot; y++) {
    names.add(nameOf([left, y], [left, y + 1]));
    names.add(nameOf([right, y], [right, y + 1]));
  }
  return { names, problems: [] };
}

/** Every circle of a layer: where its centre is and how large it is. */
function circlesOf(d: string): { circles: { x: number; y: number; r: number }[]; rest: string } {
  const one = new RegExp(`M (${NUMBER}) (${NUMBER}) a (${NUMBER}) (${NUMBER}) 0 1 1 (${NUMBER}) 0 a (${NUMBER}) (${NUMBER}) 0 1 1 (${NUMBER}) 0`, 'g');
  const circles = [...d.matchAll(one)].map((found) => ({ x: Number(found[1]) + Number(found[3]), y: Number(found[2]), r: Number(found[3]) }));
  return { circles, rest: d.replace(one, '').replace(/\s+/g, ' ').trim() };
}

interface Lettering {
  layer: string;
  x: number;
  y: number;
  text: string;
}
function letteringOf(svg: string): Lettering[] {
  const plain = (text: string): string => text.replaceAll('&apos;', "'").replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  const out: Lettering[] = [];
  for (const found of svg.matchAll(/<text data-layer-name="([^"]+)"[^>]* x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)) {
    out.push({ layer: found[1], x: Number(found[2]), y: Number(found[3]), text: plain(found[4]) });
  }
  return out;
}
const wordsOf = (svg: string, layer = 'words'): string[] => letteringOf(svg).filter((each) => each.layer === layer).map((each) => each.text);

function pageOf(svg: string): { x: number; y: number; width: number; height: number } | null {
  const found = svg.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/);
  return found ? { x: Number(found[1]), y: Number(found[2]), width: Number(found[3]), height: Number(found[4]) } : null;
}

/** What a reader of the drawing would compare: every path's data and every piece of lettering. */
function drawn(svg: string): string {
  const paths = [...svg.matchAll(/<path data-layer-name="([^"]+)"[^>]* d="([^"]*)"/g)].map((found) => `${found[1]}: ${found[2]}`);
  const words = letteringOf(svg).map((each) => `${each.layer} at ${each.x} ${each.y}: ${each.text}`);
  const page = svg.match(/viewBox="([^"]+)"/);
  return [`viewBox ${page ? page[1] : 'none'}`, ...paths, ...words].join('\n');
}

// ─── 4. The faces the drawn pieces cut the sheet into ───────────────────────

interface Faces {
  points: number;
  pieces: number;
  faces: number;
  /** V - E + F, which is 1 for a sheet cut into faces, its outside not counted. */
  euler: number;
  triangles: number;
  area: number;
  outsides: number;
}
/**
 * Walks round every face of the drawn pieces: from each piece, at its far end,
 * the next piece round the point. Pieces that crossed without a point at the
 * crossing, or a piece joined to nothing, would break the count.
 */
function facesOf(names: Set<string>): Faces {
  const leaving = new Map<string, number[]>();
  const add = (from: Point, to: Point): void => {
    const toward = DIRECTIONS.findIndex(([dx, dy]) => dx === to[0] - from[0] && dy === to[1] - from[1]);
    const key = `${from[0]},${from[1]}`;
    leaving.set(key, [...(leaving.get(key) ?? []), toward]);
  };
  for (const name of names) {
    const [a, b] = endsOf(name);
    add(a, b);
    add(b, a);
  }
  for (const list of leaving.values()) list.sort((a, b) => a - b);
  const walked = new Set<string>();
  let faces = 0;
  let triangles = 0;
  let outsides = 0;
  let area = 0;
  for (const [start, list] of leaving) {
    for (const first of list) {
      if (walked.has(`${start} ${first}`)) continue;
      let at = start.split(',').map(Number) as Point;
      let toward = first;
      let twice = 0;
      let corners = 0;
      do {
        walked.add(`${at[0]},${at[1]} ${toward}`);
        const next: Point = [at[0] + DIRECTIONS[toward][0], at[1] + DIRECTIONS[toward][1]];
        twice += at[0] * next[1] - next[0] * at[1];
        const there = leaving.get(`${next[0]},${next[1]}`) ?? [];
        const back = (toward + 4) % 8;
        const onward = there[(there.indexOf(back) + 1) % there.length];
        if (onward !== toward) corners++;
        at = next;
        toward = onward;
      } while (!(at[0] === Number(start.split(',')[0]) && at[1] === Number(start.split(',')[1]) && toward === first));
      // Walked this way, a face of the sheet comes out with its area negative and the outside positive.
      if (twice < 0) {
        faces++;
        area += -twice / 2;
        if (corners === 3) triangles++;
      } else {
        outsides++;
      }
    }
  }
  return { points: leaving.size, pieces: names.size, faces, euler: leaving.size - names.size + faces, triangles, area, outsides };
}

// ─── The table, read here ───────────────────────────────────────────────────

interface Row {
  name: string;
  across: number;
  down: number;
  width: number;
}

/** sheets.yaml is a list of rows of four values. Anything else stops the check. */
function readTable(file: string): Row[] {
  const rows: Record<string, string>[] = [];
  let inSheets = false;
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').replace(/^#.*$/, '');
    if (line.trim() === '') continue;
    if (line === 'sheets:') {
      inSheets = true;
      continue;
    }
    const first = line.match(/^ {2}- (\w+): (.+)$/);
    const more = line.match(/^ {4}(\w+): (.+)$/);
    if (!inSheets || (!first && !more)) throw new Error(`sheets.yaml has a line this check can't read: ${raw}`);
    if (first) rows.push({ [first[1]]: first[2].trim() });
    else if (more && rows.length > 0) rows[rows.length - 1][more[1]] = more[2].trim();
    else throw new Error(`sheets.yaml has a value before any row: ${raw}`);
  }
  return rows.map((row) => {
    const made: Row = { name: row.name, across: Number(row.across), down: Number(row.down), width: Number(row.width) };
    if (row.name === undefined || [made.across, made.down, made.width].some((value) => Number.isNaN(value))) throw new Error(`a row of the table has no name or a number this check can't read: ${JSON.stringify(row)}`);
    return made;
  });
}
const tableOf = (rows: Row[]): string => `sheets:\n${rows.map((row) => `  - name: ${row.name}\n    across: ${row.across}\n    down: ${row.down}\n    width: ${row.width}\n`).join('\n')}`;

// ─── Compiling ──────────────────────────────────────────────────────────────

function cli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync('npx', ['tsx', 'src/cli.ts', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

function compiled(file: string, svg: string): string {
  if (existsSync(svg)) rmSync(svg);
  const run = cli([file, `--output-svg-file=${svg}`]);
  if (run.status !== 0 || !existsSync(svg)) throw new Error(`${file} did not compile: ${run.stderr.trim()}`);
  return readFileSync(svg, 'utf8');
}

/** What the command line says when it stops, or null when it doesn't stop. */
function refusal(file: string, svg: string): string | null {
  if (existsSync(svg)) rmSync(svg);
  const run = cli([file, `--output-svg-file=${svg}`]);
  return run.status === 0 ? null : run.stderr.trim().replaceAll(`${dirname(file)}/`, '');
}

interface Edit {
  file: string;
  from: string;
  to: string;
}
/** A copy of the project under tmp/, with files changed or added. The sample on disk is never written. */
function copyOf(label: string, options: { edits?: Edit[]; files?: Record<string, string> } = {}): string {
  const folder = join(scratch, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(project, folder, { recursive: true, filter: (from) => !from.includes('previews') && !from.endsWith('.svg') });
  for (const { file, from, to } of options.edits ?? []) {
    const path = join(folder, file);
    const text = readFileSync(path, 'utf8');
    if (text.split(from).length !== 2) throw new Error(`${file}: expected ${JSON.stringify(from)} once, found it ${text.split(from).length - 1} times`);
    writeFileSync(path, text.replace(from, to));
  }
  for (const [file, text] of Object.entries(options.files ?? {})) writeFileSync(join(folder, file), text);
  return folder;
}

const NAMED = "kit.sheetNamed(table.sheets, 'sampler')";
const SPINE: Edit = { file: 'parts/waterbomb.pathogen', from: "creases.push(crease(centre, middle, 'mountain'));", to: "creases.push(crease(centre, middle, 'valley'));" };
const STACKED: Edit = { file: 'parts/waterbomb.pathogen', from: 'let moved = row % 2;', to: 'let moved = 0;' };
const TO_SIDE: Edit = { file: 'parts/waterbomb.pathogen', from: 'let corner = Point(centre.x + stepX, centre.y + stepY);', to: 'let corner = Point(centre.x + stepX, stepX == 1 && stepY == -1 ? centre.y : centre.y + stepY);' };

// What the kit's own check() says, for every row of the table and every sheet
// from 1 by 1 to 8 by 8, as log() lines. Compiled beside the project's files.
const GRID = 8;
const REPORT = `import * as kit from "./parts/creases.pathogen";
import * as waterbomb from "./parts/waterbomb.pathogen";
import table from "./data/sheets.yaml";

fn tell(label, sheet) {
  let pattern = kit.onSheet(kit.join(waterbomb.bricks(sheet.across, sheet.down)), sheet);
  log(\`sheet \${sheet.across} \${sheet.down} \${pattern.length} \${label}\`);
  for (fold in pattern) {
    if (fold.kind == 'edge') {
      log(\`edge \${fold.start.x} \${fold.start.y} \${fold.end.x} \${fold.end.y}\`);
    }
  }
  for (here in kit.check(pattern, sheet)) {
    log(\`point \${here.at.x} \${here.at.y} \${here.mountains} \${here.valleys} \${here.alternate} \${here.passes} \${here.byCount} \${here.byAngle}\`);
  }
}

for (row in table.sheets) {
  tell(\`row \${row.name}\`, kit.sheetNamed(table.sheets, row.name));
}

for (across in 1..${GRID}) {
  for (down in 1..${GRID}) {
    let sheet = {
      across: across,
      down: down,
      wide: across * 2,
      high: down * 2,
    };
    tell('grid', sheet);
  }
}
`;

interface KitPoint {
  at: string;
  mountains: number;
  valleys: number;
  alternate: number;
  folds: boolean;
  /** The kit's verdict on each rule by itself: Maekawa's, then Kawasaki's. */
  byCount: boolean;
  byAngle: boolean;
}
interface KitSheet {
  across: number;
  down: number;
  pieces: number;
  /** The pieces the kit's pattern holds as 'edge'. The programs no longer draw them, so they are read here. */
  edges: string[];
  points: KitPoint[];
}
/** The kit's reports, by `row <name>` and by `grid <across> <down>`. */
function kitReports(folder: string): Map<string, KitSheet> {
  const run = cli([join(folder, 'report.pathogen'), '--json']);
  if (run.status !== 0) throw new Error(`the report program did not compile: ${run.stderr.trim()}`);
  const logs = (JSON.parse(run.stdout) as { logs: { parts: { value: string }[] }[] }).logs;
  const out = new Map<string, KitSheet>();
  let current: KitSheet | null = null;
  for (const entry of logs) {
    const words = entry.parts[0].value.split(' ');
    if (words[0] === 'sheet') {
      current = { across: Number(words[1]), down: Number(words[2]), pieces: Number(words[3]), edges: [], points: [] };
      const label = words.slice(4).join(' ');
      out.set(label === 'grid' ? `grid ${words[1]} ${words[2]}` : label, current);
    } else if (words[0] === 'edge' && current && words.length === 5) {
      current.edges.push(nameOf([Number(words[1]), Number(words[2])], [Number(words[3]), Number(words[4])]));
    } else if (words[0] === 'point' && current && words.length === 9 && words.slice(6).every((word) => word === 'true' || word === 'false')) {
      current.points.push({ at: `${words[1]},${words[2]}`, mountains: Number(words[3]), valleys: Number(words[4]), alternate: Number(words[5]), folds: words[6] === 'true', byCount: words[7] === 'true', byAngle: words[8] === 'true' });
    } else {
      throw new Error(`the report program logged a line this check can't read: ${entry.parts[0].value}`);
    }
  }
  return out;
}

// ─── One sheet, every way ───────────────────────────────────────────────────

interface SheetFacts {
  across: number;
  down: number;
  'steps wide': number;
  'steps high': number;
  width: number;
  height: number;
  step: number;
  page: string;
  pieces: { valley: number; mountain: number; edge: number; 'in all': number };
  'points checked': number;
  'of them, centres of units (2 mountain and 4 valley folds)': number;
  'of them, corners where units meet (4 mountain and 2 valley folds)': number;
  'faces the creases cut the sheet into': number;
  'points one mountain fold runs straight through (no meeting point, and not checked)': number;
  'mountain folds when the two pieces at such a point count as one, as a reader of lines counts them': number;
  'valley folds counted the same way': number;
}

/** The description's points against the kit's report of the same sheet. */
function checkAgainstKit(label: string, meetings: Meeting[], pieces: Pieces, kit: KitSheet | undefined, across: number, down: number, changes: Changes): void {
  if (!kit) {
    check(`${label}: the kit reported on this sheet`, false);
    return;
  }
  const onSheet = [...pieces.values()].filter((kind) => kind !== 'off').length;
  check(`${label}: the kit's pattern has as many pieces as the description, ${onSheet}`, kit.pieces === onSheet, `the kit has ${kit.pieces}`);
  const edgeGap = difference(namesOfKind(pieces, 'edge'), new Set(kit.edges));
  check(`${label}: the pieces the kit's pattern holds as the paper's edge are the description's ${countOfKind(pieces, 'edge')}, each once`, edgeGap === '' && new Set(kit.edges).size === kit.edges.length, edgeGap);
  check(`${label}: the kit checks as many points as the description has meeting points, ${meetings.length}`, kit.points.length === meetings.length, `the kit checks ${kit.points.length}`);
  const mine = new Map(meetings.map((meeting) => [`${meeting.at[0]},${meeting.at[1]}`, meeting]));
  const wrong: string[] = [];
  for (const point of kit.points) {
    const meeting = mine.get(point.at);
    if (!meeting) wrong.push(`${point.at} is checked by the kit and is no meeting point here`);
    else if (meeting.mountains !== point.mountains || meeting.valleys !== point.valleys) wrong.push(`${point.at}: ${meeting.mountains} mountain and ${meeting.valleys} valley here, ${point.mountains} and ${point.valleys} in the kit`);
    else if (meeting.everyOther !== null && !meeting.everyOther.includes(point.alternate)) wrong.push(`${point.at}: every other angle is ${meeting.everyOther.join(' or ')} here, ${point.alternate} in the kit`);
    else if (meeting.folds !== point.folds) wrong.push(`${point.at}: ${meeting.folds ? 'passes' : 'fails'} here, ${point.folds ? 'passes' : 'fails'} in the kit`);
  }
  const kitHas = new Set(kit.points.map((point) => point.at));
  for (const name of mine.keys()) if (!kitHas.has(name)) wrong.push(`${name} is a meeting point here and the kit does not check it`);
  check(`${label}: at every point the kit counts the mountains and valleys, adds the angles and gives the verdict this script does`, wrong.length === 0, wrong.slice(0, 4).join(' | '));
  // Each rule by itself: a point that passes one and fails the other has to do so in both places.
  const says = (rule: boolean): string => (rule ? 'passes' : 'fails');
  const apart: string[] = [];
  for (const point of kit.points) {
    const meeting = mine.get(point.at);
    if (!meeting) continue;
    if (meeting.maekawa !== point.byCount) apart.push(`${point.at}: the count ${says(meeting.maekawa)} here, ${says(point.byCount)} in the kit`);
    if (meeting.kawasaki !== point.byAngle) apart.push(`${point.at}: the angles ${says(meeting.kawasaki)} here, ${says(point.byAngle)} in the kit`);
    if (point.folds !== (point.byCount && point.byAngle)) apart.push(`${point.at}: the kit's passes is not its byCount and byAngle together`);
  }
  check(`${label}: on each rule by itself, the kit's verdict (byCount, byAngle) is this script's (Maekawa's, Kawasaki's) at every point`, apart.length === 0, apart.slice(0, 4).join(' | '));
  const order = kitOrder(across, down, changes, pieces).filter((name) => mine.has(name));
  check(`${label}: the kit comes to the points in the order its units list their creases`, order.join(' ') === kit.points.map((point) => point.at).join(' '), `here ${order.slice(0, 6).join(' ')}..., the kit ${kit.points.slice(0, 6).map((point) => point.at).join(' ')}...`);
}

/** main.pathogen's drawing of one sheet against the description of that sheet. */
function checkSheet(label: string, svg: string, row: Row, border: number, kit: KitSheet | undefined): SheetFacts | null {
  const { across, down, width } = row;
  const wide = across * 2;
  const high = down * 2;
  const page = pageOf(svg);
  if (!page) {
    check(`${label}: the drawing has a viewBox`, false);
    return null;
  }
  // The step, worked back from the page as the program works it forward.
  const sheetWidth = page.width - border * 2;
  const step = sheetWidth / wide;
  check(`${label}: the page is the sheet and a border of ${border} all round`, page.x === 0 && page.y === 0 && near(sheetWidth, width) && near(page.height - border * 2, high * step), `viewBox ${page.x} ${page.y} ${page.width} ${page.height}; the sheet is ${width} by ${tidy(high * step)}`);

  const pieces = described(across, down);
  const placing = { x: border, y: border, step };
  const read = { valley: piecesOf(layerData(svg, 'valley'), placing), mountain: piecesOf(layerData(svg, 'mountain'), placing), edge: outlineOf(svg, placing) };
  const problems = [...read.valley.problems, ...read.mountain.problems, ...read.edge.problems];
  check(`${label}: every stroke drawn is a piece one step long on the grid, drawn once, and the paper is one rectangle on the grid`, problems.length === 0, problems.slice(0, 3).join(' | '));
  for (const kind of ['valley', 'mountain', 'edge'] as const) {
    const want = namesOfKind(pieces, kind);
    const gap = difference(want, read[kind].names);
    check(kind === 'edge' ? `${label}: the paper's outline runs along exactly the description's ${want.size} pieces of edge` : `${label}: the ${kind} layer holds exactly the description's ${want.size} ${kind} pieces`, gap === '', gap);
  }
  const all = [...read.valley.names, ...read.mountain.names, ...read.edge.names];
  check(`${label}: no piece is in two layers`, new Set(all).size === all.length);

  const formula = countedByFormula(across, down);
  check(
    `${label}: the pieces count as the formulas say (edge 2w + 2h, mountain (w - 1)h + (down - 1)w, valley 4 x across x down)`,
    countOfKind(pieces, 'edge') === formula.edge && countOfKind(pieces, 'mountain') === formula.mountain && countOfKind(pieces, 'valley') === formula.valley,
    `${countOfKind(pieces, 'edge')}, ${countOfKind(pieces, 'mountain')}, ${countOfKind(pieces, 'valley')} against ${formula.edge}, ${formula.mountain}, ${formula.valley}`,
  );

  // The two rules, at every point of the description.
  const meetings = meetingsOf(pieces, wide, high);
  const breaking = meetings.filter((meeting) => !meeting.folds);
  check(`${label}: all ${meetings.length} meeting points inside the sheet pass Maekawa's rule and Kawasaki's, in whole numbers`, breaking.length === 0, breaking.slice(0, 3).map((meeting) => `${meeting.at.join(',')}: ${meeting.mountains} mountain, ${meeting.valleys} valley, ${meeting.everyOther?.join(' and ') ?? 'an odd number of creases'}`).join(' | '));
  const centres = meetings.filter((meeting) => meeting.mountains === 2 && meeting.valleys === 4).length;
  const corners = meetings.filter((meeting) => meeting.mountains === 4 && meeting.valleys === 2).length;
  check(`${label}: the points are ${formula.centres} centres (2 mountain, 4 valley) and ${formula.corners} corners (4 mountain, 2 valley), as the formulas say`, centres === formula.centres && corners === formula.corners && meetings.length === formula.points, `${centres} and ${corners} of ${meetings.length}`);
  check(`${label}: every point also passes the rule of the smallest angles, which the kit does not check`, meetings.every((meeting) => meeting.smallestAngles));
  checkAgainstKit(label, meetings, pieces, kit, across, down, AS_PUBLISHED);

  // The points a crease runs straight through: every point inside the sheet is one of these or a meeting point.
  const through = runThroughs(pieces, wide, high);
  check(
    `${label}: the ${(wide - 1) * (high - 1)} points inside the sheet are the ${meetings.length} meeting points and ${through.mountain} that one mountain fold runs straight through; no valley fold runs through a point`,
    through.valley === 0 && meetings.length + through.mountain === (wide - 1) * (high - 1),
    `${meetings.length} + ${through.mountain} + ${through.valley}`,
  );

  // The faces, walked round on the pieces the program drew.
  const faces = facesOf(new Set(all));
  check(`${label}: the drawn pieces cut the sheet into faces without crossing: points - pieces + faces = 1`, faces.euler === 1 && faces.outsides === 1, `${faces.points} - ${faces.pieces} + ${faces.faces} = ${faces.euler}; ${faces.outsides} outsides`);
  check(`${label}: there are ${3 * wide * down} faces, every one a triangle, and their areas add up to the sheet's ${wide * high} square steps`, faces.faces === 3 * wide * down && faces.triangles === faces.faces && faces.area === wide * high, `${faces.faces} faces, ${faces.triangles} triangles, area ${faces.area}`);

  return {
    across,
    down,
    'steps wide': wide,
    'steps high': high,
    width,
    height: tidy(high * step),
    step: tidy(step),
    page: `${page.width} by ${page.height}`,
    pieces: { valley: read.valley.names.size, mountain: read.mountain.names.size, edge: read.edge.names.size, 'in all': all.length },
    'points checked': meetings.length,
    'of them, centres of units (2 mountain and 4 valley folds)': centres,
    'of them, corners where units meet (4 mountain and 2 valley folds)': corners,
    'faces the creases cut the sheet into': faces.faces,
    'points one mountain fold runs straight through (no meeting point, and not checked)': through.mountain,
    'mountain folds when the two pieces at such a point count as one, as a reader of lines counts them': read.mountain.names.size - through.mountain,
    'valley folds counted the same way': read.valley.names.size - through.valley,
  };
}

/** A drawing's `page` layer: one rectangle over the whole viewBox, drawn before every other layer. */
function checkGround(label: string, svg: string): void {
  const page = pageOf(svg);
  const d = svg.match(/<path data-layer-name="page"[^>]* d="([^"]*)"/)?.[1];
  const ground = d === undefined ? null : rectOf(d);
  const first = svg.match(/<(?:path|text|g) data-layer-name="([^"]+)"/)?.[1];
  check(
    `${label}: its page layer is one rectangle over the whole viewBox, drawn first`,
    page !== null && ground !== null && near(ground.x, page.x) && near(ground.y, page.y) && near(ground.width, page.width) && near(ground.height, page.height) && first === 'page',
    d === undefined ? 'the drawing has no layer named page' : `${d}; the first layer is ${first}`,
  );
}

/** check.pathogen's drawing of one sheet: its lines, its dots and rings, and its words. */
function checkTheCheck(label: string, svg: string, row: Row, border: number, changes: Changes): { checked: number; failing: number; first: Meeting | null; words: string[] } {
  const { across, down, width } = row;
  const wide = across * 2;
  const high = down * 2;
  const step = width / wide;
  const pieces = described(across, down, changes);
  const meetings = meetingsOf(pieces, wide, high);
  const byName = new Map(meetings.map((meeting) => [`${meeting.at[0]},${meeting.at[1]}`, meeting]));
  const ordered = kitOrder(across, down, changes, pieces).flatMap((name) => byName.get(name) ?? []);
  const failing = ordered.filter((meeting) => !meeting.folds);
  const first = failing[0] ?? null;

  const page = pageOf(svg);
  check(`${label}: the page is the sheet, a border of ${border} and 72 for the words`, page !== null && near(page.width, width + border * 2) && near(page.height, border + high * step + 72), page ? `${page.width} by ${page.height}` : 'no viewBox');
  checkGround(label, svg);
  const placing = { x: border, y: border, step };
  const creases = piecesOf(layerData(svg, 'creases'), placing);
  const edge = outlineOf(svg, placing);
  const folds = new Set([...namesOfKind(pieces, 'valley'), ...namesOfKind(pieces, 'mountain')]);
  const gaps = [difference(folds, creases.names), difference(namesOfKind(pieces, 'edge'), edge.names), ...creases.problems, ...edge.problems].filter((gap) => gap !== '');
  check(`${label}: its grey lines are the description's ${folds.size} folds and its paper's outline runs along the ${countOfKind(pieces, 'edge')} pieces of edge`, gaps.length === 0, gaps.slice(0, 2).join(' | '));

  const spots = (layer: string, radius: number): { names: Set<string>; fine: boolean } => {
    const { circles, rest } = circlesOf(layerData(svg, layer));
    const names = new Set(circles.map((circle) => `${Math.round((circle.x - border) / step)},${Math.round((circle.y - border) / step)}`));
    const onGrid = circles.every((circle) => near((circle.x - border) / step, Math.round((circle.x - border) / step)) && near((circle.y - border) / step, Math.round((circle.y - border) / step)));
    return { names, fine: rest === '' && onGrid && names.size === circles.length && circles.every((circle) => circle.r === radius) };
  };
  const dots = spots('passes', 2.5);
  const rings = spots('fails', 6);
  const passing = new Set(meetings.filter((meeting) => meeting.folds).map((meeting) => `${meeting.at[0]},${meeting.at[1]}`));
  const breaking = new Set(failing.map((meeting) => `${meeting.at[0]},${meeting.at[1]}`));
  check(`${label}: a green dot is on each of the ${passing.size} points that pass here, and nowhere else`, dots.fine && difference(passing, dots.names) === '', difference(passing, dots.names));
  check(`${label}: an orange ring is on each of the ${breaking.size} points that fail here, and nowhere else`, rings.fine && difference(breaking, rings.names) === '', difference(breaking, rings.names));

  const want = [`${meetings.length} points inside the sheet.`, `${failing.length} of them break a rule.`];
  if (first) {
    // The kit starts its angles from the crease furthest round to the left; either sum is the point's.
    // With an odd number of creases there is no "every other", and whatever the kit says is taken.
    const sums: number[] | null = first.everyOther;
    const said = wordsOf(svg)[3]?.match(/^every other angle adds up to (\d+)°\.$/);
    want.push(`At ${first.at[0]}, ${first.at[1]}: ${first.mountains} mountain and ${first.valleys} valley folds;`);
    want.push(`every other angle adds up to ${said && (sums === null || sums.includes(Number(said[1]))) ? said[1] : (sums?.[0] ?? 'a number')}°.`);
  }
  const words = wordsOf(svg);
  check(`${label}: its words are: ${want.join(' ')}`, words.join('\n') === want.join('\n'), words.join(' / '));
  return { checked: meetings.length, failing: failing.length, first, words };
}

// ─── 5. The one-file samples ────────────────────────────────────────────────

/** The one match of a pattern in a source, or a loud stop. */
function only(source: string, pattern: RegExp, file: string): RegExpMatchArray {
  const all = [...source.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))];
  if (all.length !== 1) throw new Error(`${file}: expected ${pattern} once, found it ${all.length} times`);
  return all[0];
}

function sameAsCommitted(label: string, file: string, committed: string): string {
  const again = compiled(file, join(scratch, 'one-file', `${label}.svg`));
  check(`${label}: the drawing beside the program holds what the program draws now`, drawn(again) === drawn(committed));
  checkGround(label, again);
  return again;
}

/** One unit, described directly: a square two steps wide, its sides and its spine mountain folds, four diagonals from its centre. */
function oneUnit(): Pieces {
  const pieces: Pieces = new Map();
  for (const at of [0, 1]) {
    for (const line of [0, 2]) {
      pieces.set(nameOf([at, line], [at + 1, line]), 'mountain');
      pieces.set(nameOf([line, at], [line, at + 1]), 'mountain');
    }
    pieces.set(nameOf([1, at], [1, at + 1]), 'mountain');
  }
  for (const corner of [[0, 0], [2, 0], [0, 2], [2, 2]] as Point[]) pieces.set(nameOf([1, 1], corner), 'valley');
  return pieces;
}

function checkUnit(): Record<string, number> {
  const label = '01-unit';
  const file = join(post, '01-unit.pathogen');
  const source = readFileSync(file, 'utf8');
  const svg = sameAsCommitted(label, file, readFileSync(join(post, '01-unit.svg'), 'utf8'));
  const step = Number(only(source, /let step = ([\d.]+);/, file)[1]);
  const at = only(source, /let at = Point\(([\d.]+), ([\d.]+)\);/, file);
  only(source, /let creases = unit\(Point\(1, 1\)\);/, file);
  const placing = { x: Number(at[1]), y: Number(at[2]), step };
  const pieces = oneUnit();
  // Each layer also draws one stroke of its legend.
  const valley = piecesOf(layerData(svg, 'valley'), placing, 'M 80 250 h 44');
  const mountain = piecesOf(layerData(svg, 'mountain'), placing, 'M 80 274 h 44');
  const gaps = [difference(namesOfKind(pieces, 'valley'), valley.names), difference(namesOfKind(pieces, 'mountain'), mountain.names), ...valley.problems, ...mountain.problems].filter((gap) => gap !== '');
  check(`${label}: it draws a square two steps wide with its spine as mountain folds and four diagonals from its centre as valley folds, and one legend stroke a layer`, gaps.length === 0, gaps.join(' | '));
  const valleys = countOfKind(pieces, 'valley');
  const mountains = countOfKind(pieces, 'mountain');
  check(`${label}: a unit has 4 valley pieces and 10 mountain pieces (2 of spine, 8 of sides), worked out here`, valleys === 4 && mountains === 10, `${valleys} and ${mountains}`);
  const words = wordsOf(svg);
  check(`${label}: its words are "valley fold: ${valleys} creases" and "mountain fold: ${mountains} creases"`, words.join('\n') === `valley fold: ${valleys} creases\nmountain fold: ${mountains} creases`, words.join(' / '));
  const corners = wordsOf(svg, 'points');
  check(`${label}: the six points it names are the top and the foot of the unit, 0 to 2`, corners.join(' / ') === '0, 0 / 0, 2 / 1, 0 / 1, 2 / 2, 0 / 2, 2', corners.join(' / '));
  // The unit is the description's 1 by 1 sheet with its border folded, not cut.
  const sheet = described(1, 1);
  check(`${label}: the unit is the description's one-unit sheet, with mountain folds where that sheet has its edge`, [...sheet].every(([name, kind]) => pieces.get(name) === (kind === 'edge' ? 'mountain' : kind)) && sheet.size === pieces.size);
  return { 'valley creases in a unit': valleys, 'mountain creases in a unit': mountains, 'creases in a unit': valleys + mountains };
}

function checkBricks(): Record<string, number> {
  const label = '02-bricks';
  const file = join(post, '02-bricks.pathogen');
  const source = readFileSync(file, 'utf8');
  const svg = sameAsCommitted(label, file, readFileSync(join(post, '02-bricks.svg'), 'utf8'));
  const laid = only(source, /let units = bricks\((\d+), (\d+)\);/, file);
  const across = Number(laid[1]);
  const down = Number(laid[2]);
  const wide = Number(only(source, /wide: (\d+),/, file)[1]);
  const high = Number(only(source, /high: (\d+),/, file)[1]);
  check(`${label}: its sheet is as large as its units: ${across} across and ${down} down is ${across * 2} steps by ${down * 2}`, wide === across * 2 && high === down * 2, `${wide} by ${high}`);
  const step = Number(only(source, /let step = ([\d.]+);/, file)[1]);
  const at = only(source, /let at = Point\(([\d.]+), ([\d.]+)\);/, file);
  const placing = { x: Number(at[1]), y: Number(at[2]), step };

  const pieces = described(across, down);
  const off = hangingOff(across, down);
  const read = { off: piecesOf(layerData(svg, 'off'), placing), valley: piecesOf(layerData(svg, 'valley'), placing), mountain: piecesOf(layerData(svg, 'mountain'), placing), edge: piecesOf(layerData(svg, 'edge'), placing) };
  const gaps = [
    difference(off, read.off.names),
    difference(namesOfKind(pieces, 'valley'), read.valley.names),
    difference(namesOfKind(pieces, 'mountain'), read.mountain.names),
    difference(namesOfKind(pieces, 'edge'), read.edge.names),
    ...Object.values(read).flatMap((each) => each.problems),
  ].filter((gap) => gap !== '');
  check(`${label}: its four layers hold exactly the description's valley, mountain and edge pieces, and the outer halves of the units centred on the border`, gaps.length === 0, gaps.slice(0, 3).join(' | '));

  // Its four numbers. Units: a row centred on the odd uprights has `across`, the other kind one more.
  const units = centresOf(across, down, AS_PUBLISHED).length;
  const brought = units * oneUnit().size;
  const joined = pieces.size + off.size;
  // The pieces two units both bring: the side between two units of a row, and every piece of a line between two rows.
  let shared = 0;
  for (let row = 0; row < down; row++) shared += ((row % 2 === 0 ? across : across + 1) - 1) * 2;
  shared += (down - 1) * wide;
  check(`${label}: no piece is brought by three units, so what joining drops is what two units share: ${brought} - ${shared} = ${joined}`, brought - shared === joined, `${brought - shared}`);
  const edge = countOfKind(pieces, 'edge');
  const want = [`${units} units bring ${brought} creases. Joined, ${joined} are left.`, `${off.size} hang off the sheet, and ${edge} are its edge.`];
  const words = wordsOf(svg);
  check(`${label}: its words are: ${want.join(' ')}`, words.join('\n') === want.join('\n'), words.join(' / '));
  check(`${label}: the post's four numbers are 7 units and 98 creases, 82 joined, 12 off and 20 of edge`, units === 7 && brought === 98 && joined === 82 && off.size === 12 && edge === 20, `${units}, ${brought}, ${joined}, ${off.size}, ${edge}`);
  return { units, 'creases the units bring': brought, 'creases left when joined': joined, 'of them, hanging off the sheet': off.size, 'of them, the edge': edge, 'of them, valley folds on the sheet': countOfKind(pieces, 'valley'), 'of them, mountain folds on the sheet': countOfKind(pieces, 'mountain'), 'pieces two units both bring': shared };
}

function checkRules(sampler: Row): Record<string, unknown> {
  const label = '03-rules';
  const file = join(post, '03-rules.pathogen');
  const source = readFileSync(file, 'utf8');
  const svg = sameAsCommitted(label, file, readFileSync(join(post, '03-rules.svg'), 'utf8'));
  const meetings = meetingsOf(described(sampler.across, sampler.down), sampler.across * 2, sampler.down * 2);
  const kinds = new Map<string, number>();
  for (const meeting of meetings) kinds.set(signatureOf(meeting), (kinds.get(signatureOf(meeting)) ?? 0) + 1);

  const facts: Record<string, unknown> = { 'the kinds of point on the sampler sheet, by the creases that leave one (degrees, 0 right and 90 down the page), and how many of each': Object.fromEntries(kinds) };
  const wantWords: string[] = [];
  const wantStrokes = { valley: new Set<string>(), mountain: new Set<string>() };
  for (const name of ['centre', 'corner']) {
    const block = only(source, new RegExp(`let ${name} = \\{\\n {2}name: '([^']+)',\\n {2}at: Point\\((\\d+), (\\d+)\\),\\n {2}creases: \\[\\n([\\s\\S]*?)\\n {2}\\],\\n\\};`), file);
    const creases = [...block[4].matchAll(/\{ toward: (\d+), kind: '(\w+)' \}/g)].map((found) => ({ toward: Number(found[1]), kind: found[2] }));
    check(`${label}: the ${name}'s creases are written in order round the point, each a whole number of 45s`, creases.length > 0 && creases.every((crease, i) => crease.toward % 45 === 0 && crease.toward < 360 && (i === 0 || crease.toward > creases[i - 1].toward)));
    const signature = creases.map((crease) => `${crease.toward} ${crease.kind}`).join(', ');
    const found = kinds.get(signature) ?? 0;
    check(`${label}: the ${name} it draws (${signature}) is a point the description's sampler sheet has`, found > 0, `${found} such points`);
    facts[`points like its ${name} on the sampler sheet`] = found;
    const mountains = creases.filter((crease) => crease.kind === 'mountain').length;
    const valleys = creases.filter((crease) => crease.kind === 'valley').length;
    const gaps = creases.map((crease, i) => (i + 1 === creases.length ? creases[0].toward + 360 : creases[i + 1].toward) - crease.toward);
    const odd = gaps.filter((_, i) => i % 2 === 0);
    const even = gaps.filter((_, i) => i % 2 === 1);
    const total = (list: number[]): number => list.reduce((sum, gap) => sum + gap, 0);
    check(`${label}: at the ${name}, ${mountains} mountain and ${valleys} valley folds are 2 apart, and every other angle adds up to 180 both ways (${odd.join(' + ')} and ${even.join(' + ')})`, Math.abs(mountains - valleys) === 2 && total(odd) === 180 && total(even) === 180);
    wantWords.push(block[1], `${mountains} mountain, ${valleys} valley: ${Math.abs(mountains - valleys)} apart`, `${odd.join(' + ')} = ${total(odd)}`);
    facts[`its ${name}`] = { mountains, valleys, 'the angles round it': gaps.join(', '), 'every other one': `${odd.join(' + ')} = ${total(odd)}`, 'the ones between': `${even.join(' + ')} = ${total(even)}` };
    for (const crease of creases) (crease.kind === 'valley' ? wantStrokes.valley : wantStrokes.mountain).add(`${block[2]},${block[3]} ${crease.toward}`);
  }
  const words = wordsOf(svg);
  check(`${label}: its words are: ${wantWords.join(' / ')}`, words.join('\n') === wantWords.join('\n'), words.join(' / '));
  check(`${label}: the post's lines are "2 mountain, 4 valley: 2 apart", "45 + 90 + 45 = 180", "4 mountain, 2 valley: 2 apart", "90 + 45 + 45 = 180"`, ['2 mountain, 4 valley: 2 apart', '45 + 90 + 45 = 180', '4 mountain, 2 valley: 2 apart', '90 + 45 + 45 = 180'].every((line) => wantWords.includes(line)));
  // Each crease is drawn 80 long from its point, in its direction.
  for (const kind of ['valley', 'mountain'] as const) {
    const { strokes, rest } = strokesOf(layerData(svg, kind));
    const got = new Set(
      strokes.map(([from, to]) => {
        const turn = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
        const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
        return near(long, 80) && near(turn, Math.round(turn)) ? `${from[0]},${from[1]} ${(Math.round(turn) + 360) % 360}` : `a stroke ${tidy(long)} long toward ${tidy(turn)}`;
      }),
    );
    check(`${label}: each ${kind} fold is drawn 80 long from its point in the direction written`, rest === '' && got.size === strokes.length && difference(wantStrokes[kind], got) === '', difference(wantStrokes[kind], got));
  }
  for (const layer of ['odd', 'even']) {
    const wedges = (layerData(svg, layer).match(/z/g) ?? []).length;
    check(`${label}: the ${layer} layer shades three angles at each point`, wedges === 6, `${wedges} wedges`);
  }
  return facts;
}

// ─── 6. The broken sheets ───────────────────────────────────────────────────

interface BrokenFacts {
  change: string;
  'points checked': number;
  'points that fail': number;
  'of them, on the count only': number;
  'of them, on the angles only': number;
  'of them, on both': number;
  'the first point that fails, in the kit\'s order': string;
  'mountain folds there': number;
  'valley folds there': number;
  'every other angle adds up to': number | string;
  'which rule it breaks': string;
  'the failing points by what meets there': Record<string, number>;
  'main.pathogen stops with': string;
  'check.pathogen says': string[];
}

function checkBroken(label: string, change: string, edit: Edit, changes: Changes, sampler: Row, border: number): BrokenFacts | null {
  const folder = copyOf(label, { edits: [edit], files: { 'report.pathogen': REPORT } });
  const wide = sampler.across * 2;
  const high = sampler.down * 2;

  // Every sheet from 1 by 1 to 8 by 8, broken the same way: the description against the kit, point by point.
  const reports = kitReports(folder);
  for (let across = 1; across <= GRID; across++) {
    for (let down = 1; down <= GRID; down++) {
      const pieces = described(across, down, changes);
      checkAgainstKit(`${label}, ${across} by ${down}`, meetingsOf(pieces, across * 2, down * 2), pieces, reports.get(`grid ${across} ${down}`), across, down, changes);
    }
  }
  const pieces = described(sampler.across, sampler.down, changes);
  const meetings = meetingsOf(pieces, wide, high);
  checkAgainstKit(`${label}, the sampler row`, meetings, pieces, reports.get('row sampler'), sampler.across, sampler.down, changes);

  // check.pathogen draws the broken sheet; main.pathogen refuses to.
  const svg = compiled(join(folder, 'check.pathogen'), join(folder, 'check.svg'));
  const seen = checkTheCheck(`${label}, check.pathogen`, svg, sampler, border, changes);
  const first = seen.first;
  const said = refusal(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
  check(`${label}: main.pathogen stops`, said !== null && first !== null, said ?? 'it compiled');
  if (said === null || first === null) return null;
  // The kit starts its angles from the crease furthest round to the left, so its sum is one of this script's two.
  const kitFirst = reports.get('row sampler')?.points.find((point) => !point.folds);
  const sum = kitFirst && first.everyOther?.includes(kitFirst.alternate) ? kitFirst.alternate : (first.everyOther?.[0] ?? 'an odd number of creases');
  // mustPass asks the count first, so a point that breaks both rules is named for its count.
  const point = `the point ${first.at[0]}, ${first.at[1]} can't fold flat`;
  const message = first.maekawa ? `${point}: every other angle round it adds up to ${sum} degrees, and it has to be 180` : `${point}: ${first.mountains} mountain and ${first.valleys} valley folds meet there, and the two numbers have to be 2 apart`;
  check(`${label}: it stops at the point this script works out, on the rule this script works out, with its numbers: "${message}"`, said.includes(`assertion failed: ${message}\n`), said);
  check(`${label}: the message says where the assert is and where it was called from`, /^Error: parts\/creases\.pathogen line \d+, col \d+: assertion failed: /.test(said) && /\n {2}called from main\.pathogen line \d+$/.test(said), said);
  const failing = meetings.filter((each) => !each.folds);
  const byKind: Record<string, number> = {};
  for (const meeting of failing) {
    const key = `${meeting.mountains} mountain and ${meeting.valleys} valley, every other angle ${meeting.everyOther ? meeting.everyOther.join(' or ') : 'not defined (an odd number of creases)'}`;
    byKind[key] = (byKind[key] ?? 0) + 1;
  }
  return {
    change,
    'points checked': seen.checked,
    'points that fail': seen.failing,
    'of them, on the count only': failing.filter((each) => !each.maekawa && each.kawasaki).length,
    'of them, on the angles only': failing.filter((each) => each.maekawa && !each.kawasaki).length,
    'of them, on both': failing.filter((each) => !each.maekawa && !each.kawasaki).length,
    "the first point that fails, in the kit's order": `${first.at[0]}, ${first.at[1]}`,
    'mountain folds there': first.mountains,
    'valley folds there': first.valleys,
    'every other angle adds up to': sum,
    'which rule it breaks': [first.maekawa ? '' : "Maekawa's (mountains and valleys are not 2 apart)", first.kawasaki ? '' : "Kawasaki's (every other angle is not 180)"].filter((rule) => rule !== '').join(' and '),
    'the failing points by what meets there': byKind,
    'main.pathogen stops with': said,
    'check.pathogen says': seen.words,
  };
}

// ─── 7. What the kit says of a mistyped table ───────────────────────────────

/** Each mistyped table, the message this script expects from the kit's wording, and what the command line said. */
function checkTable(sampler: Row): Record<string, string> {
  const own = `    across: ${sampler.across}\n    down: ${sampler.down}\n    width: ${sampler.width}\n`;
  const typed = (across: string | null, down: string | null, width: string | null): Edit => ({
    file: 'data/sheets.yaml',
    from: own,
    to: [across === null ? '' : `    across: ${across}\n`, down === null ? '' : `    down: ${down}\n`, width === null ? '' : `    width: ${width}\n`].join(''),
  });
  const a = String(sampler.across);
  const d = String(sampler.down);
  const w = String(sampler.width);
  const whole = 'Write a whole number above 0, digits alone and no quotes, as in';
  const cases: [label: string, edit: Edit, message: string][] = [
    ['across: 4.5', typed('4.5', d, w), `${sampler.name}: across is 4.5. ${whole} across: 4`],
    ['across: "4", in quotes', typed('"4"', d, w), `${sampler.name}: across is 4. ${whole} across: 4`],
    ['a row with no down', typed(a, null, w), `${sampler.name}: the row has no down`],
    ['down: 0', typed(a, '0', w), `${sampler.name}: down is 0. ${whole} down: 4`],
    ['width: 160mm', typed(a, d, '160mm'), `${sampler.name}: width is 160mm. Write a number above 0, digits alone and no quotes, as in width: 160`],
    ['width: -160', typed(a, d, '-160'), `${sampler.name}: width is -160. Write a number above 0, digits alone and no quotes, as in width: 160`],
    ["a name the table doesn't have: postcard", { file: 'main.pathogen', from: NAMED, to: NAMED.replace('sampler', 'postcard') }, 'the table has no sheet named postcard: it has [sampler, band]'],
  ];
  const out: Record<string, string> = {};
  cases.forEach(([label, edit, message], index) => {
    const folder = copyOf(`table-${index + 1}`, { edits: [edit] });
    const said = refusal(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
    check(`the table, ${label}: main.pathogen stops with "${message}", from sheetNamed's call in main.pathogen`, said !== null && said.includes(`assertion failed: ${message}\n`) && /\n {2}called from main\.pathogen line \d+$/.test(said), said ?? 'it compiled');
    out[label] = said ?? '(compiled)';
  });
  return out;
}

// ─── 8. How long a large sheet takes ────────────────────────────────────────

/** Not a check: nothing here is counted as a pass or a failure. */
interface Timing {
  sheet: string;
  'width, mm': number;
  /** Wall clock for one run of the command line, its start-up included. */
  seconds: number;
  outcome: 'compiles' | 'stops';
  message?: string;
  valley?: number;
  mountain?: number;
  edge?: number;
  'creases in all'?: number;
  'points checked'?: number;
  "the drawing is the description's, piece for piece"?: boolean;
}
function timed(name: string, across: number, down: number, border: number): Timing {
  const row: Row = { name, across, down, width: across * 20 };
  const folder = copyOf(`size-${across}-${down}`, { files: { 'data/sheets.yaml': tableOf([row]) } });
  const file = join(folder, 'main.svg');
  const started = Date.now();
  const run = cli([join(folder, 'main.pathogen'), `--output-svg-file=${file}`]);
  const seconds = Number(((Date.now() - started) / 1000).toFixed(2));
  const sheet = `${across} by ${down} units`;
  if (run.status !== 0 || !existsSync(file)) return { sheet, 'width, mm': row.width, seconds, outcome: 'stops', message: run.stderr.trim().replaceAll(`${folder}/`, '') };
  const svg = readFileSync(file, 'utf8');
  const placing = { x: border, y: border, step: row.width / (across * 2) };
  const pieces = described(across, down);
  const read = { valley: piecesOf(layerData(svg, 'valley'), placing), mountain: piecesOf(layerData(svg, 'mountain'), placing), edge: outlineOf(svg, placing) };
  const same =(['valley', 'mountain', 'edge'] as const).every((kind) => read[kind].problems.length === 0 && difference(namesOfKind(pieces, kind), read[kind].names) === '');
  return {
    sheet,
    'width, mm': row.width,
    seconds,
    outcome: 'compiles',
    valley: read.valley.names.size,
    mountain: read.mountain.names.size,
    edge: read.edge.names.size,
    'creases in all': read.valley.names.size + read.mountain.names.size + read.edge.names.size,
    'points checked': meetingsOf(pieces, across * 2, down * 2).length,
    "the drawing is the description's, piece for piece": same,
  };
}

// ─── The run ────────────────────────────────────────────────────────────────

const program = new Command();
program
  .name('check-creases')
  .description("Check the origami post's samples by working the crease pattern out a second way.")
  .option('--all', 'print every check, not only the ones that fail')
  .option('--project <folder>', 'check a changed copy of 04-waterbomb instead of the published one; nothing is written beside this script')
  .option('--no-timing', 'leave out the timing of large sheets, which is not a check; facts.json is then left as it is')
  .action((options: { all?: boolean; project?: string; timing?: boolean }) => {
    everyLine = options.all === true;
    if (options.project) project = join(root, options.project);
    const asPublished = project === published;
    // A changed copy gets scratch folders of its own, so two runs can go at once.
    if (!asPublished) scratch = join(scratch, 'runs', basename(project));
    mkdirSync(join(scratch, 'one-file'), { recursive: true });

    const rows = readTable(join(project, 'data', 'sheets.yaml'));
    check('the table: every across and down is a whole number above zero and every width a number above zero', rows.every((row) => Number.isInteger(row.across) && row.across > 0 && Number.isInteger(row.down) && row.down > 0 && row.width > 0), JSON.stringify(rows));
    check('the table: no two rows share a name', new Set(rows.map((row) => row.name)).size === rows.length);
    const mainSource = readFileSync(join(project, 'main.pathogen'), 'utf8');
    const border = Number(only(mainSource, /let border = ([\d.]+);/, 'main.pathogen')[1]);
    only(mainSource, /let at = Point\(border, border\);/, 'main.pathogen');
    only(mainSource, /define ViewBox\(0, 0, sheet\.width \+ border \* 2, sheet\.height \+ border \* 2\);/, 'main.pathogen');
    const namedInMain = only(mainSource, /kit\.sheetNamed\(table\.sheets, '([^']+)'\)/, 'main.pathogen')[1];
    const sampler = rows.find((row) => row.name === namedInMain);
    check(`the table: it has the row main.pathogen names, ${namedInMain}`, sampler !== undefined);
    if (!sampler) throw new Error(`sheets.yaml has no row named ${namedInMain}`);

    // What the kit's check() reports, for every row and the whole grid, from one compile.
    const reports = attempt('the report program', () => kitReports(copyOf('report', { files: { 'report.pathogen': REPORT } }))) ?? new Map<string, KitSheet>();

    // The two programs as published, then every row of the table.
    const sheets: Record<string, SheetFacts | null> = {};
    const checks: Record<string, string[]> = {};
    for (const row of rows) {
      attempt(`the row ${row.name}`, () => {
        const asNamed = row.name === namedInMain;
        const folder = asNamed ? project : copyOf(`row-${row.name}`, { edits: ['main.pathogen', 'check.pathogen'].map((file) => ({ file, from: NAMED, to: NAMED.replace(namedInMain, row.name) })) });
        const label = asNamed ? `main (${row.name}, as published)` : `main with '${row.name}' in place of '${namedInMain}'`;
        const svg = compiled(join(folder, 'main.pathogen'), join(scratch, `main-${row.name}.svg`));
        const checkSvg = compiled(join(folder, 'check.pathogen'), join(scratch, `check-${row.name}.svg`));
        if (asNamed) {
          check('main: the drawing beside the program holds what the program draws now', drawn(svg) === drawn(readFileSync(join(project, 'main.svg'), 'utf8')));
          check('check: the drawing beside the program holds what the program draws now', drawn(checkSvg) === drawn(readFileSync(join(project, 'check.svg'), 'utf8')));
        }
        sheets[row.name] = checkSheet(label, svg, row, border, reports.get(`row ${row.name}`));
        checks[row.name] = checkTheCheck(asNamed ? `check (${row.name}, as published)` : `check with '${row.name}' in place of '${namedInMain}'`, checkSvg, row, border, AS_PUBLISHED).words;
      });
    }
    const forRows = passed + failed;
    console.log(`the two programs as published and every row of the table (${rows.map((row) => row.name).join(', ')}): ${passed} of ${forRows} checks pass`);

    // Every sheet from 1 by 1 to 8 by 8, the table swapped for one row. Some widths give a step that is not a whole number.
    const widths = [160, 210, 100];
    const grid: Record<string, string> = {};
    for (let across = 1; across <= GRID; across++) {
      for (let down = 1; down <= GRID; down++) {
        attempt(`${across} by ${down}`, () => {
          const row: Row = { name: namedInMain, across, down, width: widths[(across + down) % widths.length] };
          const folder = copyOf(`grid-${across}-${down}`, { files: { 'data/sheets.yaml': tableOf([row]) } });
          const svg = compiled(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
          const found = checkSheet(`${across} by ${down} units, ${row.width} wide`, svg, row, border, reports.get(`grid ${across} ${down}`));
          if (found) grid[`${across} by ${down}`] = `${found.pieces.valley} valley, ${found.pieces.mountain} mountain, ${found.pieces.edge} edge; ${found['points checked']} points`;
        });
      }
    }
    const forGrid = passed + failed;
    console.log(`the grid, 1 by 1 to ${GRID} by ${GRID} units: ${forGrid - forRows} more checks, ${failed} failures so far`);

    const oneFile = {
      '01-unit': attempt('01-unit', checkUnit),
      '02-bricks': attempt('02-bricks', checkBricks),
      '03-rules': attempt('03-rules', () => checkRules(sampler)),
    };
    const forOneFile = passed + failed;
    console.log(`the three one-file samples: ${forOneFile - forGrid} more checks, ${failed} failures so far`);

    const broken = {
      'the spine a valley fold': attempt('spine-valley', () => checkBroken('spine-valley', "in parts/waterbomb.pathogen, the unit's spine is pushed as 'valley' in place of 'mountain'", SPINE, { ...AS_PUBLISHED, spineIsValley: true }, sampler, border)),
      'the units stacked in columns': attempt('stacked', () => checkBroken('stacked', 'in parts/waterbomb.pathogen, bricks() has `let moved = 0;` in place of `let moved = row % 2;`', STACKED, { ...AS_PUBLISHED, stacked: true }, sampler, border)),
      'one valley fold aimed at the middle of a side': attempt('valley-to-side', () => checkBroken('valley-to-side', `in parts/waterbomb.pathogen, unit() has \`${TO_SIDE.to}\` in place of \`${TO_SIDE.from}\``, TO_SIDE, { ...AS_PUBLISHED, valleyToSide: true }, sampler, border)),
    };
    const forBroken = passed + failed;
    console.log(`the three broken sheets, each on the sampler row and on the grid: ${forBroken - forOneFile} more checks, ${failed} failures so far`);

    const mistyped = attempt('the mistyped tables', () => checkTable(sampler));
    console.log(`the table, mistyped seven ways: ${passed + failed - forBroken} more checks, ${failed} failures so far`);

    // How long a large sheet takes. Counted in no total: a time is not a pass or a failure.
    const timing: Timing[] = [];
    if (options.timing !== false) {
      const sizes: [number, number][] = [[sampler.across, sampler.down], [8, 8], [16, 16], [24, 24], [32, 32], [48, 48], [64, 64], [96, 96], [128, 128], [32001, 1]];
      for (const [across, down] of sizes) timing.push(timed(namedInMain, across, down, border));
    }

    const found = {
      'how these were worked out': 'By check-creases.ts: the pattern drawn straight from its description (uprights and levels mountain, diagonals valley), never from units, and compared piece by piece with the compiled drawings; the two rules in whole numbers. Sizes are millimetres; points are counted in steps of the grid. No value keeps more than six decimal places.',
      'the table': rows,
      sheets,
      "check.pathogen's words, by row": checks,
      'the grid': grid,
      'one-file drawings': oneFile,
      'the broken sheets (sampler row)': broken,
      'what main.pathogen stops with when the table is mistyped (sampler row)': mistyped,
      'how long main.pathogen takes, by the size of its sheet (seconds for one run of the command line on this machine, start-up included; 20 mm to a unit)': timing,
      'the limit a sheet can reach': 'A for loop over a range runs at most 32,000 times. bricks() has one over the rows and one over the units of a row, so a sheet stops at 32,001 rows or 32,001 units across; no size timed above is near it. Time and the size of the drawing are what a large sheet costs.',
    };
    // A run without the timing would write the two files with an empty table, so it writes nothing.
    const writes = asPublished && options.timing !== false;
    if (writes) {
      writeFileSync(join(here, 'facts.json'), `${JSON.stringify(found, null, 2)}\n`);
      writeFileSync(join(here, 'check-creases-results.json'), `${JSON.stringify({ checks: results, 'how long main.pathogen takes, by the size of its sheet (not counted as checks)': timing }, null, 2)}\n`);
    }
    console.log(writes ? '\nThe numbers the post states (written to facts.json):' : asPublished ? '\nThe numbers the post states (run without the timing: nothing was written):' : `\nA changed copy was checked (${options.project}): nothing was written.`);
    for (const [name, facts] of Object.entries(sheets)) {
      console.log(`  ${name}:`);
      for (const [key, value] of Object.entries(facts ?? {})) console.log(`    ${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`);
    }
    console.log(`  02-bricks: ${JSON.stringify(oneFile['02-bricks'])}`);
    for (const [name, facts] of Object.entries(broken)) {
      console.log(`  ${name}:`);
      for (const [key, value] of Object.entries(facts ?? {})) console.log(`    ${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value).split('\n').join('\n      ')}`);
    }
    console.log('  the table, mistyped:');
    for (const [name, said] of Object.entries(mistyped ?? {})) console.log(`    ${name}:\n      ${said.split('\n').join('\n      ')}`);
    if (timing.length > 0) {
      console.log('\nHow long main.pathogen takes (not checks; seconds for one run of the command line, start-up included):');
      for (const each of timing) {
        console.log(each.outcome === 'compiles' ? `  ${each.sheet}: ${each.seconds} s; ${each.valley} valley, ${each.mountain} mountain, ${each.edge} edge (${each['creases in all']}); ${each['points checked']} points${each["the drawing is the description's, piece for piece"] ? '' : '; THE DRAWING IS NOT THE DESCRIPTION'}` : `  ${each.sheet}: stops after ${each.seconds} s\n      ${(each.message ?? '').split('\n').join('\n      ')}`);
      }
    }
    console.log(`\n${passed} of ${passed + failed} checks pass`);
    if (failed > 0) process.exitCode = 1;
  });
program.parse();
