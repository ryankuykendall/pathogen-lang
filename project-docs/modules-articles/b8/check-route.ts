// Checks the route post's samples by working every number out a second way.
//
//   npx tsx project-docs/modules-articles/b8/check-route.ts
//
// build-data.ts made the data files and wrote facts.json. Nothing here is imported
// from it: each number is worked out again, by another method wherever there is one,
// and compared. Nothing was printed on paper and nobody walked the route. What can
// be checked from a desk is the arithmetic, and that is what this does:
//
//   1. THE JOIN. build-data.ts finds the route with a shortest-path search over
//      every node. This script never searches by distance: it takes the saved ways
//      in the order they are listed and chains them by the node ids two neighbours
//      share (a way is walked from the node it shares with the way before to the
//      node it shares with the way after), trying every choice where two ways share
//      more than one node and keeping the chains that visit no node twice. Where
//      the list alone allows more than one such walk (two ways that run side by
//      side between two shared nodes), the one that holds every place of the
//      sample's file is taken, and there has to be exactly one of those. Its
//      length is worked out three ways: haversine, the angle between two vectors,
//      and (for the record, not a check) the WGS84 ellipsoid. Each way's name is
//      read, and a way walked twice or a way with no name is reported.
//   2. THE CUT. Every place of the sample's file is a place of the joined line, in
//      order, and every place of the joined line lies within 5 m of the cut line,
//      measured on a flat map of each segment's own neighbourhood.
//   3. THE COPIES. The four copies of the walk, the two kits, the two fonts; every
//      JSON file as formatJsonValue writes it.
//   4. THE LENGTHS. Haversine, the kit's flat formula ported to TypeScript, and the
//      kit itself: a small program compiled by the command line beside the sample's
//      files logs kit.miles() and every step.
//   5. THE FOREST SERVICE'S FILE, rebuilt from the three trails as sent, and its
//      mileages set beside the ones the Forest Service publishes with each trail.
//   6. THE HEIGHTS. Each kept place's third number against the Survey's saved
//      answer for that place, found by where the place is in the joined line.
//      feet() ported and held to the kit and to what each height should read.
//      The walk's high and low points found NOT by the kit's loop, which goes
//      along once and remembers: here each place is judged by itself, looking
//      both ways from it (the walk is `least` below it before it is above it,
//      going on and going back). The two are held to each other on the walk at
//      six sizes of turn and on 24 lists of heights made up here. One thing is
//      the kit's and is copied, not judged: at the start, a dip or a bump of any
//      size counts as a turn when a large move the other way follows it. The
//      labels are worked out from the file's Points (the nearest kept place by
//      the haversine formula, the rule of 400 m) and compared with the kit's.
//   7. THE DRAWINGS. Each program is compiled again and compared with the drawing
//      beside it. Where things go on a page is read from the kit's layout(); what
//      is done with a place (fit, the profile) is ported, and every point of
//      every route and every profile compared; the words drawn are the numbers
//      worked out here.
//   8. THE MESSAGES the post quotes, produced again from changed copies: each is
//      raised on the line of its assert and called from the line of its call, and
//      each one the post quotes is the whole message, word for word. The names of
//      the table's values (which one names the paper, which are colours) are read
//      from the kit and from main.pathogen, so a renamed value is followed.
//   9. EVERY NUMBER THE POST STATES, as a table: what the post says, what was
//      worked out here, and whether the wording is true of it. A sentence is found
//      by a pattern and its numbers read out of the post, so a number the post
//      changes is followed and still held to what was worked out; a sentence that
//      is reworded past its pattern fails as "the post no longer says this", and
//      its row wants a look.
//
// A changed copy of the sample goes under tmp/b8/check/, never in the sample.
// Writes check-route-results.json beside this file. Exit code 1 when a check fails.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { formatJsonValue } from '../../../scripts/lib/format-json.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const samples = join(root, 'website', 'blog', 'samples', 'post71');
const prints = join(samples, '05-prints');
const poster = join(samples, '04-poster');
const scratch = join(root, 'tmp', 'b8', 'check');
const postFile = join(root, 'website', 'blog', 'a-route-on-the-wall.md');

type Place = [number, number];

let passed = 0;
let failed = 0;
const results: { part: string; name: string; ok: boolean; detail: string }[] = [];
let part = '';
function section(name: string): void {
  part = name;
  console.log(`\n── ${name} ──`);
}
function check(name: string, ok: boolean, detail = ''): boolean {
  if (ok) passed++;
  else failed++;
  results.push({ part, name, ok, detail });
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `\n        ${detail}` : ''}`);
  return ok;
}
/** A line for the reader that is no check. */
const note = (text: string): void => console.log(`      ${text}`);
/** A part of the run that can't be carried out is a failure, not a crash. */
function attempt<T>(name: string, run: () => T): T | null {
  try {
    return run();
  } catch (error) {
    check(`${name}: could be carried out`, false, error instanceof Error ? error.message : String(error));
    return null;
  }
}

const read = (file: string): string => readFileSync(file, 'utf8');
const lineOf = (text: string, fragment: string, file: string): number => {
  const lines = text.split('\n');
  const found = lines.flatMap((line, index) => (line.includes(fragment) ? [index + 1] : []));
  if (found.length !== 1) throw new Error(`${file}: expected ${JSON.stringify(fragment)} on one line, found it on ${found.length}`);
  return found[0];
};

// ─── Distances ──────────────────────────────────────────────────────────────

const RADIUS = 6371008.8;
const MILE = 1609.344;
const RAD = Math.PI / 180;

/** The haversine formula. */
function haversine(a: Place, b: Place): number {
  const half = (x: number): number => Math.sin(x / 2) ** 2;
  const h = half((b[1] - a[1]) * RAD) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * half((b[0] - a[0]) * RAD);
  return 2 * RADIUS * Math.asin(Math.sqrt(h));
}

/** Another formula for the same sphere: each place as a vector from the centre, and the angle between the two. */
function byVectors(a: Place, b: Place): number {
  const unit = (p: Place): [number, number, number] => [Math.cos(p[1] * RAD) * Math.cos(p[0] * RAD), Math.cos(p[1] * RAD) * Math.sin(p[0] * RAD), Math.sin(p[1] * RAD)];
  const [ax, ay, az] = unit(a);
  const [bx, by, bz] = unit(b);
  const cross = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
  return RADIUS * Math.atan2(cross, ax * bx + ay * by + az * bz);
}

/** Not a sphere: the WGS84 ellipsoid, by its two radii of curvature at the middle of a short step. */
function onEllipsoid(a: Place, b: Place): number {
  const A = 6378137;
  const E2 = 0.00669437999014;
  const lat = ((a[1] + b[1]) / 2) * RAD;
  const w = Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
  const northSouth = (A * (1 - E2)) / w ** 3;
  const eastWest = A / w;
  return Math.hypot((b[1] - a[1]) * RAD * northSouth, (b[0] - a[0]) * RAD * eastWest * Math.cos(lat));
}

// The kit's own formula, ported from parts/poster.pathogen. The two constants are read from the kit below.
let kitMetresPerDegree = 111195;
let kitMetresPerMile = 1609.344;
function kitMetres(hereAt: Place, there: Place): number {
  const north = (there[1] - hereAt[1]) * kitMetresPerDegree;
  const east = (there[0] - hereAt[0]) * kitMetresPerDegree * Math.cos(hereAt[1] * RAD);
  return Math.sqrt(north * north + east * east);
}

const stepsOf = (line: Place[], between: (a: Place, b: Place) => number): number[] => line.slice(1).map((place, i) => between(line[i], place));
const sum = (list: number[]): number => list.reduce((total, each) => total + each, 0);
const lengthOf = (line: Place[], between: (a: Place, b: Place) => number): number => sum(stepsOf(line, between));
const miles = (metres: number): number => metres / MILE;

/** How far a place is from a segment, in metres, on a flat map of the segment's own neighbourhood. */
function offSegment(p: Place, a: Place, b: Place): number {
  const scale = Math.cos(((a[1] + b[1]) / 2) * RAD);
  const flat = (q: Place): [number, number] => [(q[0] - a[0]) * RAD * scale * RADIUS, (q[1] - a[1]) * RAD * RADIUS];
  const [px, py] = flat(p);
  const [bx, by] = flat(b);
  const span = bx * bx + by * by;
  const along = span === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / span));
  return Math.hypot(px - along * bx, py - along * by);
}

/** Half a unit of the fifth decimal place, in degrees: how far rounding moves a coordinate at most. */
const HALF_UNIT = 0.000005;
const sameTo5 = (a: Place, b: Place): boolean => Math.abs(a[0] - b[0]) <= HALF_UNIT + 1e-11 && Math.abs(a[1] - b[1]) <= HALF_UNIT + 1e-11;

/**
 * Is `cut` made of places of `whole`, in order? Returns where each one is in `whole`, or how far it got.
 * Taking the earliest place that matches is enough: if any choice works, the earliest does.
 */
function placesOf(cut: Place[], whole: Place[]): { at: number[]; stoppedAt: number } {
  const at: number[] = [];
  let from = 0;
  for (let i = 0; i < cut.length; i++) {
    let found = -1;
    for (let k = from; k < whole.length; k++) {
      if (sameTo5(cut[i], whole[k])) {
        found = k;
        break;
      }
    }
    if (found < 0) return { at, stoppedAt: i };
    at.push(found);
    from = found + 1;
  }
  return { at, stoppedAt: -1 };
}

/** The furthest any place of `whole` lies from the stretch of `cut` that replaced it, and from the nearest stretch of all. */
function furthestOff(cut: Place[], whole: Place[], at: number[]): { fromItsOwn: number; fromTheNearest: number; where: number } {
  let fromItsOwn = 0;
  let fromTheNearest = 0;
  let where = -1;
  for (let j = 0; j + 1 < at.length; j++) {
    for (let k = at[j] + 1; k < at[j + 1]; k++) {
      const own = offSegment(whole[k], cut[j], cut[j + 1]);
      if (own > fromItsOwn) {
        fromItsOwn = own;
        where = k;
      }
      // The nearest of all: only the neighbours can be nearer than its own, so a window of them is searched.
      let nearest = own;
      for (let s = Math.max(0, j - 40); s < Math.min(cut.length - 1, j + 40); s++) nearest = Math.min(nearest, offSegment(whole[k], cut[s], cut[s + 1]));
      fromTheNearest = Math.max(fromTheNearest, nearest);
    }
  }
  return { fromItsOwn, fromTheNearest, where };
}

// ─── 1. The join ────────────────────────────────────────────────────────────

interface Way {
  id: number;
  nodes: number[];
  geometry: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}
interface Chain {
  nodes: number[];
  /** For each way in the list: the first and last index of its nodes that the walk uses. */
  parts: [number, number][];
}

/**
 * Every way of walking the listed ways one after another: enter the first at one of its ends, leave each way at a
 * node it shares with the next, end at an end of the last, and never stand on a node twice.
 */
function chainsOf(ways: Way[]): Chain[] {
  const found: Chain[] = [];
  const walk = (index: number, entry: number, nodes: number[], seen: Set<number>, parts: [number, number][]): void => {
    if (found.length >= 20) return;
    const way = ways[index];
    const last = index + 1 === ways.length;
    const exits = last ? [way.nodes[0], way.nodes[way.nodes.length - 1]] : [...new Set(way.nodes.filter((id) => ways[index + 1].nodes.includes(id)))];
    const from = way.nodes.indexOf(entry);
    for (const exit of exits) {
      if (exit === entry) continue;
      const to = way.nodes.indexOf(exit);
      const step = to > from ? 1 : -1;
      const more: number[] = [];
      let fine = true;
      for (let k = from + step; k !== to + step; k += step) {
        if (seen.has(way.nodes[k])) {
          fine = false;
          break;
        }
        more.push(way.nodes[k]);
      }
      if (!fine) continue;
      const next = { nodes: [...nodes, ...more], parts: [...parts, [from, to] as [number, number]] };
      if (last) found.push(next);
      else walk(index + 1, exit, next.nodes, new Set([...seen, ...more]), next.parts);
    }
  };
  for (const start of new Set([ways[0].nodes[0], ways[0].nodes[ways[0].nodes.length - 1]])) walk(0, start, [start], new Set([start]), []);
  return found;
}

// ─── The kit's page, ported ─────────────────────────────────────────────────

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Page {
  width: number;
  height: number;
}
const A3_PAGE: Page = { width: 297, height: 420 };
interface Layout {
  unit: number;
  room: number;
  frame: Frame;
  strip: Frame;
  labelsFoot: number;
  labelsRoom: number;
  /** How far down the page the title's baseline is, and the baseline of the last line of lettering. */
  titleY: number;
  lastLineY: number;
  credit: { x: number; y: number };
}
/**
 * layout() of parts/poster.pathogen, read from the kit's own lines. Where things go is the kit's to choose and it
 * has moved more than once, so the shares are not written here a second time: each `name: sum,` of the function is
 * worked out for the page it is asked about. What is done with a place afterwards (fit, the profile) is ported.
 */
function layout(page: Page): Layout {
  const body = read(join(prints, 'parts', 'poster.pathogen')).match(/export fn layout\(page\) \{\n([\s\S]*?)\n\}\n/)?.[1];
  if (!body) throw new Error('the kit has no layout(page)');
  const known: Record<string, unknown> = { page };
  const worth = (sum: string): number => {
    if (!/^[\w\s.*/+\-()]+$/.test(sum)) throw new Error(`layout() has a sum this check can't work out: ${sum}`);
    const value = new Function(...Object.keys(known), `return (${sum});`)(...Object.values(known));
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`layout()'s ${sum} is not a number for a page of ${page.width} by ${page.height}`);
    return value;
  };
  for (const found of body.matchAll(/^\s*let (\w+) = (.+);$/gm)) known[found[1]] = worth(found[2]);
  const one = (name: string): string => {
    const found = body.match(new RegExp(`^\\s*${name}: (.+),$`, 'm'));
    if (!found) throw new Error(`layout() has no ${name}`);
    return found[1];
  };
  const box = (name: string): Frame => {
    const inside = body.match(new RegExp(`^\\s*${name}: \\{\\n([\\s\\S]*?)\\n\\s*\\},$`, 'm'))?.[1];
    if (!inside) throw new Error(`layout() has no ${name}`);
    const side = (key: string): number => worth(inside.match(new RegExp(`^\\s*${key}: (.+),$`, 'm'))?.[1] ?? `no ${key}`);
    return { x: side('x'), y: side('y'), width: side('width'), height: side('height') };
  };
  /** A `Point(across, down)`. */
  const point = (name: string): { x: number; y: number } => {
    const found = one(name).match(/^Point\((.+), (.+)\)$/);
    if (!found) throw new Error(`layout()'s ${name} is not a Point`);
    return { x: worth(found[1]), y: worth(found[2]) };
  };
  // The last line of lettering: the Point furthest down the page, the credit left out.
  const points = [...body.matchAll(/^\s*(\w+): Point\(/gm)].map((found) => found[1]).filter((name) => name !== 'credit');
  return {
    unit: worth(one('unit')),
    room: worth(one('room')),
    frame: box('frame'),
    strip: box('strip'),
    labelsFoot: worth(one('labelsFoot')),
    labelsRoom: worth(one('labelsRoom')),
    titleY: point('title').y,
    lastLineY: Math.max(...points.map((name) => point(name).y)),
    credit: point('credit'),
  };
}
// ─── Heights, ported and worked out another way ─────────────────────────────

/** feet() of the kit: a height in feet with a comma after the thousands. */
function feetWords(metres: number): string {
  const whole = Math.round(metres / 0.3048);
  if (whole < 1000) return `${whole}`;
  return `${Math.floor(whole / 1000)},${String(whole % 1000).padStart(3, '0')}`;
}

/**
 * The walk's turns, not by the kit's loop. The kit walks the list once and remembers the highest and lowest place
 * since the last turn. This asks of each place by itself, looking both ways from it:
 *
 *   a place is a HIGH turn when, going on from it, the walk is `least` below it before it is above it, and, going
 *   back from it, the walk is `least` below it before it is as high as it (or the start is reached first, with
 *   nothing as high). A LOW turn is the same thing upside down. The two ends are always turns.
 *
 * "Before it is as high" going back and "before it is above" going on: of several places of one height the first
 * is the turn, as in the kit, which moves its mark only for a place that is higher.
 */
/**
 * How the kit treats the start of a walk. Until 2026-12-22 a dip or a bump of ANY size beside the start was a
 * turn when a move of `least` the other way followed it (a walk that starts at 418 m, dips to 400 and then
 * climbs had a low point at 400), and this was true to match. The kit now pushes nothing before its first large
 * move, so a place has to stand `least` over the walk on both sides, at the start as at the finish.
 */
const AT_THE_START_ANY_SIZE = false;
function turnsBySides(heights: number[], least: number): number[] {
  const last = heights.length - 1;
  const found = [0];
  for (let k = 1; k < last; k++) {
    for (const sign of [1, -1]) {
      // With sign -1 the list is read upside down, and a high turn of that is a low turn of the walk.
      const at = (index: number): number => heights[index] * sign;
      let onward = false;
      for (let j = k + 1; j <= last; j++) {
        if (at(j) > at(k)) break;
        if (at(k) - at(j) >= least) {
          onward = true;
          break;
        }
      }
      if (!onward) continue;
      // Going back: 'stands' when the walk was `least` below it, 'tops' when a place as high comes first, and
      // 'open' when the start is reached with neither.
      let back: 'stands' | 'tops' | 'open' = 'open';
      for (let j = k - 1; j >= 0; j--) {
        if (at(j) >= at(k)) {
          back = 'tops';
          break;
        }
        if (at(k) - at(j) >= least) {
          back = 'stands';
          break;
        }
      }
      if (back === 'stands' || (back === 'open' && AT_THE_START_ANY_SIZE)) found.push(k);
    }
  }
  if (found[found.length - 1] !== last) found.push(last);
  return found;
}
/** fit() of parts/poster.pathogen, which is also what 01-line and 02-length do in their own lines. */
function fit(places: Place[], frame: Frame): { points: [number, number][]; narrow: number; perDegree: number; fills: 'width' | 'height'; across: number; down: number } {
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (const [lon, lat] of places) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  const narrow = Math.cos(((south + north) / 2) * RAD);
  const across = (east - west) * narrow;
  const down = north - south;
  const byWidth = frame.width / across;
  const byHeight = frame.height / down;
  const perDegree = Math.min(byWidth, byHeight);
  const leftEdge = frame.x + (frame.width - across * perDegree) / 2;
  const topEdge = frame.y + (frame.height - down * perDegree) / 2;
  return {
    points: places.map(([lon, lat]) => [leftEdge + (lon - west) * narrow * perDegree, topEdge + (north - lat) * perDegree]),
    narrow,
    perDegree,
    fills: byWidth <= byHeight ? 'width' : 'height',
    across,
    down,
  };
}
/** coordinates() of the kit. Pathogen's toFixed is JavaScript's. */
const coordinates = ([lon, lat]: Place): string => `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(4)}° ${lon < 0 ? 'W' : 'E'}`;

// ─── Reading a drawing ──────────────────────────────────────────────────────

const NUMBER = '-?\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?';

function pathOf(svg: string, layer: string): string {
  const found = svg.match(new RegExp(`<path data-layer-name="${layer}"[^>]* d="([^"]*)"`));
  if (!found) throw new Error(`the drawing has no path layer named ${layer}`);
  return found[1];
}
/** A route as routeLine() writes it: one M and then an L for every point. */
function routeOf(d: string): { start: [number, number]; points: [number, number][]; rest: string } {
  const first = d.match(new RegExp(`^M (${NUMBER}) (${NUMBER})`));
  if (!first) throw new Error(`the route does not start with M: ${d.slice(0, 40)}`);
  const one = new RegExp(` L (${NUMBER}) (${NUMBER})`, 'g');
  const tail = d.slice(first[0].length);
  const points = [...tail.matchAll(one)].map((found) => [Number(found[1]), Number(found[2])] as [number, number]);
  return { start: [Number(first[1]), Number(first[2])], points, rest: tail.replace(one, '').trim() };
}
/** Every circle of a layer, as circle() writes one. */
function circlesOf(d: string): { circles: { x: number; y: number; r: number }[]; rest: string } {
  const one = new RegExp(`M (${NUMBER}) (${NUMBER}) a (${NUMBER}) (${NUMBER}) 0 1 1 (${NUMBER}) 0 a (${NUMBER}) (${NUMBER}) 0 1 1 (${NUMBER}) 0`, 'g');
  const circles = [...d.matchAll(one)].map((found) => ({ x: Number(found[1]) + Number(found[3]), y: Number(found[2]), r: Number(found[3]) }));
  return { circles, rest: d.replace(one, '').replace(/\s+/g, ' ').trim() };
}
function wordsOf(svg: string, layer: string): { x: number; y: number; text: string }[] {
  const plain = (text: string): string => text.replaceAll('&apos;', "'").replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&#176;', '°').replaceAll('&#183;', '·').replaceAll('&amp;', '&');
  return [...svg.matchAll(/<text data-layer-name="([^"]+)"[^>]* x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)].filter((found) => found[1] === layer).map((found) => ({ x: Number(found[2]), y: Number(found[3]), text: plain(found[4]) }));
}
function viewBoxOf(svg: string): string {
  return svg.match(/viewBox="([^"]+)"/)?.[1] ?? 'none';
}
/** What a reader of the drawing would compare: its viewBox, every path's data and every piece of text. */
function drawn(svg: string): string {
  const paths = [...svg.matchAll(/<path data-layer-name="([^"]+)"[^>]* d="([^"]*)"/g)].map((found) => `${found[1]}: ${found[2]}`);
  const words = [...svg.matchAll(/<text data-layer-name="([^"]+)"[^>]* x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)].map((found) => `${found[1]} at ${found[2]} ${found[3]}: ${found[4]}`);
  return [`viewBox ${viewBoxOf(svg)}`, ...paths, ...words].join('\n');
}
/** The furthest any point of one list is from the same point of another. */
function furthestApart(a: [number, number][], b: [number, number][]): number {
  if (a.length !== b.length) return Infinity;
  return a.reduce((worst, point, i) => Math.max(worst, Math.hypot(point[0] - b[i][0], point[1] - b[i][1])), 0);
}

// ─── Compiling ──────────────────────────────────────────────────────────────

function cli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync('npx', ['tsx', 'src/cli.ts', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}
function compiled(file: string, svg: string): string {
  if (existsSync(svg)) rmSync(svg);
  const run = cli([file, `--output-svg-file=${svg}`]);
  if (run.status !== 0 || !existsSync(svg)) throw new Error(`${file} did not compile: ${run.stderr.trim()}`);
  return read(svg);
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
/** A copy of a sample under tmp/, with files changed or added. The sample on disk is never written. */
function copyOf(label: string, options: { from?: string; edits?: Edit[]; files?: Record<string, string> } = {}): string {
  const folder = join(scratch, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(options.from ?? prints, folder, { recursive: true, filter: (from) => !from.includes('previews') && !from.endsWith('.svg') });
  for (const { file, from, to } of options.edits ?? []) {
    const path = join(folder, file);
    const text = read(path);
    if (text.split(from).length !== 2) throw new Error(`${file}: expected ${JSON.stringify(from)} once, found it ${text.split(from).length - 1} times`);
    writeFileSync(path, text.replace(from, to));
  }
  for (const [file, text] of Object.entries(options.files ?? {})) writeFileSync(join(folder, file), text);
  return folder;
}

const OSM_IMPORT = 'import track from "./data/enchantments.geojson";';
const USFS_IMPORT = 'import track from "./data/forest-service.geojson";';
const NAMED = "kit.orderNamed(table.orders, 'first light')";

/** The first order's row of orders.yaml with one of its lines given another value, or taken out. */
function firstOrderWith(field: string, value: string | null): Edit {
  const table = read(join(prints, 'data', 'orders.yaml'));
  const block = table.match(/ {2}- name: first light\n(?: {4}.+\n)+/)?.[0];
  const line = block?.match(new RegExp(`^ {4}${field}: .*\\n`, 'm'))?.[0];
  if (!block || !line) throw new Error(`orders.yaml: the order first light has no line for ${field}`);
  return { file: 'data/orders.yaml', from: block, to: block.replace(line, value === null ? '' : `    ${field}: ${value}\n`) };
}

// What the kit itself says, as log() lines of a small program compiled beside the sample's files.
// `paperField` is the name of the order's value that names its paper, read from main.pathogen.
const reportProgram = (paperField: string, turnsName: string): string => `import * as kit from "./parts/poster.pathogen";
import table from "./data/orders.yaml";
import osm from "./data/enchantments.geojson";
import usfs from "./data/forest-service.geojson";
import made from "./data/made.json";

@font "./fonts/BebasNeue-Regular.ttf";

let face = #{
  font-family: BebasNeue-Regular;
  font-size: 100;
};

fn tell(label, places, order) {
  log(\`miles \${label} \${kit.miles(places)}\`);
  log(\`apart \${label} \${kit.apart(places, order)}\`);
  for ([length, index] in kit.steps(places)) {
    log(\`step \${label} \${index} \${length}\`);
  }
}

let first = kit.orderNamed(table.orders, 'first light');
tell('osm', osm.features[0].geometry.coordinates, first);
tell('usfs', usfs.features[0].geometry.coordinates, first);
log(\`allowed \${kit.allowed}\`);

fn widthOf(words) {
  let glyphs = PathBlock.fromGlyph(words, face);
  let width = 0;
  for (glyph in glyphs) {
    width = width + glyph.advanceWidth;
  }
  return width;
}

for (row in table.orders) {
  let order = kit.orderNamed(table.orders, row.name);
  let page = kit.paperNamed(table.papers, order.${paperField});
  log(\`title \${widthOf(order.title)} \${page.width} \${page.height} \${row.name}\`);
}

// The heights.
let walked = kit.placesOf(osm.features[0]);
log(\`heights \${kit.hasHeights(walked)} \${kit.hasHeights(kit.placesOf(usfs.features[0]))}\`);
for (metres in [${FEET_TRIED.join(', ')}]) {
  log(\`feet \${metres} \${kit.feet(metres)}\`);
}
for (least in [${TURNS_TRIED.join(', ')}]) {
  log(\`turns walk \${least} \${kit.${turnsName}(walked, least)}\`);
}
for ([each, index] in made.lists) {
  log(\`turns made\${index} \${each.least} \${kit.${turnsName}(each.places, each.least)}\`);
}
let along = kit.milesAlong(walked);
log(\`along \${along.length} \${along.last}\`);
log(\`named \${kit.namedPlaces(osm).length}\`);
for (label in kit.labelled(walked, kit.namedPlaces(osm))) {
  log(\`label \${label.index} \${label.name}\`);
}
let profile = kit.profileOf(osm, walked, kit.paperNamed(table.papers, 'A3'));
for (label in profile.labels) {
  log(\`words \${label.index} \${label.words}\`);
}
`;

/** Heights in metres whose feet try each shape feet() writes: under a thousand, the thousand itself, a nought to fill in, five figures, and the walk's own. */
const FEET_TRIED = [0, 30.48, 304.4952, 304.6, 304.8, 306.324, 400, 418, 1036, 2387, 3048, 3048.3048, 3078.48, 3762.756, 8848.86];
const TURNS_TRIED = [10, 20, 30, 60, 100, 150];
/** Lists of heights made up here, with many small rises, falls and places of one height, to hold this script's turns to the kit's on more than one walk. */
function madeUpWalks(): { least: number; places: number[][] }[] {
  let seed = 20261222;
  const next = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const lists: { least: number; places: number[][] }[] = [];
  for (let list = 0; list < 24; list++) {
    const heights = [Math.round(next() * 40)];
    const count = 20 + Math.round(next() * 50);
    for (let i = 1; i < count; i++) heights.push(heights[i - 1] + Math.round((next() - 0.5 + (list % 3 === 0 ? 0.08 : list % 3 === 1 ? -0.08 : 0)) * (4 + (list % 5) * 4)));
    lists.push({ least: 3 + (list % 6) * 3, places: heights.map((height) => [0, 0, height]) });
  }
  return lists;
}

interface KitSays {
  miles: Record<string, number>;
  apart: Record<string, number>;
  steps: Record<string, number[]>;
  allowed: number;
  titles: { name: string; width: number; page: Page }[];
  hasHeights: string[];
  feet: Record<string, string>;
  turns: Record<string, number[]>;
  alongCount: number;
  alongLast: number;
  named: number;
  labels: { index: number; name: string }[];
  words: { index: number; words: string }[];
}
function kitSays(paperField: string, turnsName: string): KitSays {
  const folder = copyOf('report', { files: { 'report.pathogen': reportProgram(paperField, turnsName),'data/made.json': `${JSON.stringify({ lists: madeUpWalks() })}\n` } });
  const run = cli([join(folder, 'report.pathogen'), '--json']);
  if (run.status !== 0) throw new Error(`the report program did not compile: ${run.stderr.trim()}`);
  const logs = (JSON.parse(run.stdout) as { logs: { parts: { value: string }[] }[] }).logs;
  const out: KitSays = { miles: {}, apart: {}, steps: {}, allowed: NaN, titles: [], hasHeights: [], feet: {}, turns: {}, alongCount: 0, alongLast: NaN, named: -1, labels: [], words: [] };
  const list = (text: string): number[] => (text.replace(/[[\]\s]/g, '') === '' ? [] : text.replace(/[[\]\s]/g, '').split(',').map(Number));
  for (const entry of logs) {
    const whole = entry.parts[0].value;
    const words = whole.split(' ');
    if (words[0] === 'heights') out.hasHeights = words.slice(1);
    else if (words[0] === 'feet') out.feet[words[1]] = words[2];
    else if (words[0] === 'turns') out.turns[`${words[1]} ${words[2]}`] = list(words.slice(3).join(' '));
    else if (words[0] === 'along') [out.alongCount, out.alongLast] = [Number(words[1]), Number(words[2])];
    else if (words[0] === 'named') out.named = Number(words[1]);
    else if (words[0] === 'label') out.labels.push({ index: Number(words[1]), name: whole.slice(`label ${words[1]} `.length) });
    else if (words[0] === 'words') out.words.push({ index: Number(words[1]), words: whole.slice(`words ${words[1]} `.length) });
    else if (words[0] === 'miles') out.miles[words[1]] = Number(words[2]);
    else if (words[0] === 'apart') out.apart[words[1]] = Number(words[2]);
    else if (words[0] === 'step') (out.steps[words[1]] ??= [])[Number(words[2])] = Number(words[3]);
    else if (words[0] === 'allowed') out.allowed = Number(words[1]);
    else if (words[0] === 'title') out.titles.push({ width: Number(words[1]), page: { width: Number(words[2]), height: Number(words[3]) }, name: words.slice(4).join(' ') });
    else throw new Error(`the report program logged a line this check can't read: ${entry.parts[0].value}`);
  }
  return out;
}

// ─── The post ───────────────────────────────────────────────────────────────

const post = read(postFile);
/** The post as one line of prose: no line breaks, so a phrase is found wherever its sentence was wrapped. */
const prose = post.replace(/\s+/g, ' ');
const fencesOf = (language: string): string[] => [...post.matchAll(new RegExp('```' + language + '\\n([\\s\\S]*?)\\n```', 'g'))].map((found) => found[1]);
function sectionOf(heading: string): string {
  const start = post.indexOf(`\n## ${heading}\n`);
  if (start < 0) throw new Error(`the post has no section headed ${heading}`);
  const end = post.indexOf('\n## ', start + 4);
  return post.slice(start, end < 0 ? undefined : end);
}

/** A number or a measured claim the post states: what it says, what was worked out here, and whether the wording holds. */
interface Claim {
  says: string;
  worked: string;
  holds: boolean;
  remark: string;
}
const claims: Claim[] = [];
/** `phrase` has to be in the post as written, so a sentence that is reworded is noticed here. */
function claim(phrase: string, worked: string, holds: boolean, remark = ''): void {
  const there = prose.includes(phrase);
  claims.push({ says: phrase, worked, holds: there && holds, remark: there ? remark : `THE POST NO LONGER SAYS THIS (reworded?). ${remark}` });
}
/**
 * The same for a sentence found by a pattern, its numbers read out of the post: a number the post changes is
 * followed, and still held to what was worked out here.
 */
function claimBy(pattern: RegExp, worked: (found: RegExpMatchArray) => string, holds: (found: RegExpMatchArray) => boolean, remark = ''): void {
  const found = prose.match(pattern);
  if (!found) {
    claims.push({ says: `(a sentence like ${pattern.source})`, worked: '', holds: false, remark: `THE POST NO LONGER SAYS THIS (reworded?). ${remark}` });
    return;
  }
  try {
    claims.push({ says: found[0], worked: worked(found), holds: holds(found), remark });
  } catch (error) {
    claims.push({ says: found[0], worked: `could not be worked out: ${error instanceof Error ? error.message : String(error)}`, holds: false, remark });
  }
}

// ─── The run ────────────────────────────────────────────────────────────────

mkdirSync(scratch, { recursive: true });
const facts = JSON.parse(read(join(here, 'facts.json')));
const kitSource = read(join(prints, 'parts', 'poster.pathogen'));
const mainSource = read(join(prints, 'main.pathogen'));
const proofSource = read(join(prints, 'proof.pathogen'));
const ordersText = read(join(prints, 'data', 'orders.yaml'));
const near = (a: number, b: number, by: number): boolean => Math.abs(a - b) <= by;
const to = (value: number, places: number): string => value.toFixed(places);
// The names the table's values go by, read from the files and not written here, so that a renamed value is followed.
/** The order's value that names its paper: what main.pathogen hands to paperNamed. */
const paperField = mainSource.match(/kit\.paperNamed\(table\.papers, order\.(\w+)\)/)?.[1] ?? 'paper';
/** The order's colours, as orderNamed lists them. The first is the paper's own colour. */
const colourFields = [...(kitSource.match(/for \(colour in \[([^\]]+)\]\)/)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((found) => found[1]);
/** The order's values titleBlock letters as they are: the title and the line under it. */
const letteredFields = [...kitSource.matchAll(/lettering\(order\.(\w+), face/g)].map((found) => found[1]);
/** The kit's function that finds a walk's high and low points, by whatever name it goes, and what labelled() asks of it and of a named place: so many metres. */
const turnsCall = kitSource.match(/for \(index in (\w+)\(places, (\d+)\)\) \{/);
const turnsName = turnsCall?.[1] ?? 'turns';
const turnsLeast = Number(turnsCall?.[2]);
const nameWithin = Number(kitSource.match(/if \(apart < (\d+) && nearest\.name == ''\) \{/)?.[1]);
/** How far off the walk a named place may be and still get a label of its own, in metres. */
const offTheWalkAtMost = Number(kitSource.match(/if \(apart >= \d+ && offTheWalk <= (\d+)\) \{/)?.[1]);
/** The font size titleBlock asks for the title, in units. */
const titleUnits = Number(kitSource.match(/lettering\(order\.title, face, spots\.title, \{\n\s*\w+: unit \* ([\d.]+),/)?.[1]);

// ── 1 ──
section('1. The join: the ways chained by the nodes they share');
const saved = JSON.parse(read(join(here, 'source', 'osm-route-ways.json'))) as { timestamp_osm_base: string; elements: Way[] };
const ways = saved.elements;
const where = new Map<number, Place>();
let nodesInTwoPlaces = 0;
for (const way of ways) {
  way.nodes.forEach((id, i) => {
    const place: Place = [way.geometry[i].lon, way.geometry[i].lat];
    const had = where.get(id);
    if (had && (had[0] !== place[0] || had[1] !== place[1])) nodesInTwoPlaces++;
    where.set(id, place);
  });
}
check('every saved way has a place for each of its nodes, no node twice in one way, and a node two ways share is in one place', ways.every((way) => way.nodes.length === way.geometry.length && new Set(way.nodes).size === way.nodes.length) && nodesInTwoPlaces === 0);
const chains = chainsOf(ways);
check('the listed ways can be walked in order, each from a node it shares with the way before to one it shares with the way after, without standing on a node twice', chains.length >= 1 && chains.length < 20, `${chains.length} such walks`);
if (chains.length === 0) throw new Error('the saved ways do not chain: nothing after this can be checked');
// Where two neighbours share more than one node, the list of ways alone does not say at which the walk changes from
// one to the other. The sample's file does: its places have to be places of the walk, in order. No distance is compared.
const routeFile: Place[] = JSON.parse(read(join(prints, 'data', 'enchantments.geojson'))).features[0].geometry.coordinates;
const lineOfChain = (each: Chain): Place[] => each.nodes.map((id) => where.get(id)!);
const holding = chains.filter((each) => placesOf(routeFile, lineOfChain(each)).stoppedAt < 0);
check(`of those ${chains.length}, exactly one holds every place of the sample's file, in order`, holding.length === 1, `${holding.length} do`);
const chain = holding[0] ?? chains[0];
const joined: Place[] = lineOfChain(chain);
for (const other of chains.filter((each) => each !== chain)) {
  const line = lineOfChain(other);
  const differs = chain.parts.flatMap(([from, upTo], i) => (other.parts[i][0] !== from || other.parts[i][1] !== upTo ? [ways[i].id] : []));
  note(`another walk of the same list: ${line.length} places, ${(lengthOf(line, haversine) - lengthOf(joined, haversine)).toFixed(1)} m longer; it changes between ways ${differs.join(' and ')} at the other of the two nodes they share`);
}
const joinedMetres = lengthOf(joined, haversine);
const joinedByVectors = lengthOf(joined, byVectors);
const joinedOnEllipsoid = lengthOf(joined, onEllipsoid);
check(`the joined line has ${facts.osm.pointsAsSent} places, as facts.json says`, joined.length === facts.osm.pointsAsSent, `${joined.length} here`);
check(`it is ${to(facts.osm.milesAsSent, 3)} miles long by the haversine formula (mean radius 6,371,008.8 m)`, to(miles(joinedMetres), 3) === to(facts.osm.milesAsSent, 3), `${miles(joinedMetres).toFixed(6)} here`);
check('the angle between two vectors gives the same length to a millimetre', near(joinedMetres, joinedByVectors, 0.001), `${joinedMetres.toFixed(4)} m and ${joinedByVectors.toFixed(4)} m`);
note(`for the record, on the WGS84 ellipsoid the same line is ${miles(joinedOnEllipsoid).toFixed(3)} miles: ${(((joinedOnEllipsoid - joinedMetres) / joinedMetres) * 100).toFixed(2)}% more than on the sphere`);
check(`the saved list holds ${facts.osm.ways} ways, as facts.json says`, ways.length === facts.osm.ways, `${ways.length}`);

// Which ways, and by what names.
const differentWays = new Set(ways.map((way) => way.id)).size;
const twice = [...new Set(ways.map((way) => way.id).filter((id, i, all) => all.indexOf(id) !== i))];
const namesInOrder = ways.map((way) => way.tags?.name ?? '(no name)').filter((name, i, all) => i === 0 || all[i - 1] !== name);
const unnamed = ways.flatMap((way, i) => (way.tags?.name ? [] : [i]));
const namedWays = [...new Set(ways.map((way) => way.tags?.name).filter((name): name is string => Boolean(name)))];
check('the names of the ways, in the order first met, are the four facts.json lists', JSON.stringify(namedWays) === JSON.stringify(facts.osm.wayNames), namedWays.join(', '));
const wholeWays = chain.parts.filter(([from, upTo], i) => Math.abs(upTo - from) === ways[i].nodes.length - 1).length;
note(`${wholeWays} of the ${ways.length} are walked from end to end and ${ways.length - wholeWays} in part`);
note(`the names as the walk meets them: ${namesInOrder.join(' > ')}`);
// Where the walk leaves a named trail for ways with no name: how long the way round is, and what the trail itself would be.
interface Detour {
  ways: number[];
  metres: number;
  /** The same two nodes joined along the named way the walk left, when it comes back to that way. */
  alongTheTrail: number | null;
  trail: string;
}
const detours: Detour[] = [];
{
  let offset = 0;
  const startOf: number[] = [];
  chain.parts.forEach(([from, upTo], i) => {
    startOf[i] = offset;
    offset += Math.abs(upTo - from);
  });
  for (let i = 0; i < ways.length; i++) {
    if (ways[i].tags?.name) continue;
    let end = i;
    while (end + 1 < ways.length && !ways[end + 1].tags?.name) end++;
    const firstNode = startOf[i];
    const lastNode = startOf[end] + Math.abs(chain.parts[end][1] - chain.parts[end][0]);
    const before = ways[i - 1];
    const after = ways[end + 1];
    let alongTheTrail: number | null = null;
    if (before && after && before.id === after.id) {
      const a = before.nodes.indexOf(chain.nodes[firstNode]);
      const b = before.nodes.indexOf(chain.nodes[lastNode]);
      const stretch = before.nodes.slice(Math.min(a, b), Math.max(a, b) + 1).map((id) => where.get(id)!);
      alongTheTrail = lengthOf(stretch, haversine);
    }
    detours.push({ ways: ways.slice(i, end + 1).map((way) => way.id), metres: lengthOf(joined.slice(firstNode, lastNode + 1), haversine), alongTheTrail, trail: before?.tags?.name ?? '?' });
    i = end;
  }
}
for (const detour of detours) note(`ways with no name (${detour.ways.join(', ')}; tagged informal=yes): ${detour.metres.toFixed(0)} m, where the ${detour.trail} itself takes ${detour.alongTheTrail === null ? 'another way' : `${detour.alongTheTrail.toFixed(0)} m`} between the same two nodes`);
// What the post says of these (36 pieces, four names) is held to them in part 8.
note(twice.length === 0 && unnamed.length === 0 ? `${differentWays} different ways, none walked twice, every one with a name` : `${differentWays} different ways: ${twice.length} are listed twice (${twice.join(', ')}), because the walk leaves each and comes back to it; ${unnamed.length} have no name`);
const shortcutSaves = sum(detours.map((detour) => (detour.alongTheTrail ?? detour.metres) - detour.metres));
if (unnamed.length > 0) note(`the ways with no name make the line ${shortcutSaves.toFixed(0)} m (${miles(shortcutSaves).toFixed(3)} miles) shorter than the named trails alone would`);

// ── 2 ──
section(`2. The cut: ${joined.length} places to ${routeFile.length}`);
const osmFile = join(prints, 'data', 'enchantments.geojson');
const osmData = JSON.parse(read(osmFile));
const route: Place[] = osmData.features[0].geometry.coordinates;
check(`the sample's file has ${facts.osm.points} places, each a longitude and a latitude with at most 5 decimals and a height in whole metres`, route.length === facts.osm.points && route.every((place: number[]) => place.length === 3 && Number(place[0].toFixed(5)) === place[0] && Number(place[1].toFixed(5)) === place[1] && Number.isInteger(place[2])), `${route.length}`);
const pointFeatures: { properties: { name: string; kind: string }; geometry: { type: string; coordinates: Place } }[] = osmData.features.slice(1);
check(`its first feature is the walk, a LineString, and the ${pointFeatures.length} after it are Points, each with a name`, osmData.features[0].geometry.type === 'LineString' && pointFeatures.every((feature) => feature.geometry.type === 'Point' && typeof feature.properties.name === 'string' && feature.geometry.coordinates.length === 2), pointFeatures.map((feature) => feature.properties.name).join(', '));
const inJoined = placesOf(route, joined);
check('every one of its places is a place of the joined line (to 5 decimals), in order', inJoined.stoppedAt < 0, inJoined.stoppedAt < 0 ? '' : `place ${inJoined.stoppedAt} (${route[inJoined.stoppedAt]}) is not on the joined line after the one before it`);
check("its first and last places are the joined line's first and last", sameTo5(route[0], joined[0]) && sameTo5(route[route.length - 1], joined[joined.length - 1]) && inJoined.at[0] === 0 && inJoined.at[inJoined.at.length - 1] === joined.length - 1, `${joined[0]} and ${joined[joined.length - 1]} joined; ${route[0]} and ${route[route.length - 1]} in the file`);
// Rounding to 5 decimals moves a kept place by at most half a unit each way: 0.556 m north-south and, at this latitude, 0.376 m east-west.
const roundingMargin = Math.hypot(HALF_UNIT * RAD * RADIUS, HALF_UNIT * RAD * RADIUS * Math.cos(47.51 * RAD));
const TOLERANCE = 5;
if (inJoined.stoppedAt < 0) {
  // First with the kept places where OpenStreetMap has them, before any rounding: the 5 m itself, with a millimetre for the two flat maps.
  const exact = furthestOff(inJoined.at.map((index) => joined[index]), joined, inJoined.at);
  check(`before the kept places are rounded, every dropped place lies within ${TOLERANCE} m of the stretch that replaced it`, exact.fromItsOwn <= TOLERANCE + 0.001, `the furthest is ${exact.fromItsOwn.toFixed(3)} m (place ${exact.where} of the joined line)`);
  const off = furthestOff(route, joined, inJoined.at);
  check(
    `every place of the joined line lies within ${TOLERANCE} m of the stretch that replaced it, with ${roundingMargin.toFixed(2)} m allowed for the rounding`,
    off.fromItsOwn <= TOLERANCE + roundingMargin,
    `the furthest is ${off.fromItsOwn.toFixed(3)} m (place ${off.where} of the joined line); from the nearest stretch of all, ${off.fromTheNearest.toFixed(3)} m`,
  );
}
const routeMetres = lengthOf(route, haversine);
const routeSteps = stepsOf(route, haversine);
check(`the file is ${to(facts.osm.miles, 3)} miles and ${to(facts.osm.kilometres, 3)} km by the haversine formula`, to(miles(routeMetres), 3) === to(facts.osm.miles, 3) && to(routeMetres / 1000, 3) === to(facts.osm.kilometres, 3), `${miles(routeMetres).toFixed(6)} miles, ${(routeMetres / 1000).toFixed(6)} km`);
check(`its longest step is ${facts.osm.longestStepMetres} m`, to(Math.max(...routeSteps), 1) === to(facts.osm.longestStepMetres, 1), `${Math.max(...routeSteps).toFixed(3)} m`);
check('no place is written twice running', routeSteps.every((step) => step > 0), `${routeSteps.filter((step) => step === 0).length} steps of no length`);
const box = { west: Math.min(...route.map((p) => p[0])), east: Math.max(...route.map((p) => p[0])), south: Math.min(...route.map((p) => p[1])), north: Math.max(...route.map((p) => p[1])) };
check('its first place, its last place and its box of longitude and latitude are the ones in facts.json', JSON.stringify([route[0].slice(0, 2), route[route.length - 1].slice(0, 2), box.west, box.east, box.south, box.north]) === JSON.stringify([facts.osm.start, facts.osm.finish, facts.osm.west, facts.osm.east, facts.osm.south, facts.osm.north]));
const changes = `${ways.length} ways joined into one line and cut from ${joined.length} points to ${route.length}. Taken ${saved.timestamp_osm_base.slice(0, 10)}.`;
check(`the file's own "changes" says what was done: "${changes}"`, osmData.features[0].properties.changes === changes, osmData.features[0].properties.changes);
check('the file carries its credit, its terms and its licence', osmData.features[0].properties.credit === 'Map data from OpenStreetMap' && osmData.features[0].properties.terms === 'openstreetmap.org/copyright' && /ODbL/.test(osmData.features[0].properties.licence));

// ── 3 ──
section('3. The copies');
const folders = ['01-line', '02-length', '03-heights', '04-poster', '05-prints'];
const walkBytes = folders.map((folder) => readFileSync(join(samples, folder, 'data', 'enchantments.geojson')));
check('the five enchantments.geojson files are byte for byte the same', walkBytes.every((bytes) => bytes.equals(walkBytes[0])));
check('the two kits are byte for byte the same', readFileSync(join(samples, '04-poster', 'parts', 'poster.pathogen')).equals(readFileSync(join(prints, 'parts', 'poster.pathogen'))));
check('the two font files are byte for byte the same, and each has its licence beside it', readFileSync(join(samples, '04-poster', 'fonts', 'BebasNeue-Regular.ttf')).equals(readFileSync(join(prints, 'fonts', 'BebasNeue-Regular.ttf'))) && existsSync(join(samples, '04-poster', 'fonts', 'OFL.txt')) && existsSync(join(prints, 'fonts', 'OFL.txt')));
const jsonFiles: string[] = [];
const sweep = (folder: string): void => {
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) sweep(path);
    else if (/\.(json|geojson)$/.test(name)) jsonFiles.push(path);
  }
};
sweep(samples);
const unformatted = jsonFiles.filter((file) => read(file) !== `${formatJsonValue(JSON.parse(read(file)))}\n`);
check(`all ${jsonFiles.length} JSON files of the samples are written as formatJsonValue writes them`, jsonFiles.length === 7 && unformatted.length === 0, unformatted.join(', '));
check('each data file is as many bytes as facts.json says', walkBytes[0].length === facts.osm.bytes && readFileSync(join(prints, 'data', 'forest-service.geojson')).length === facts.forestService.bytes, `${walkBytes[0].length} and ${readFileSync(join(prints, 'data', 'forest-service.geojson')).length}`);
const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;
note(`sizes: enchantments.geojson ${kb(walkBytes[0].length)}, forest-service.geojson ${kb(facts.forestService.bytes)} (a sample's file may be 128 KB)`);

// ── 4 ──
section('4. The lengths: haversine, the kit ported, and the kit itself');
kitMetresPerDegree = Number(kitSource.match(/const metresPerDegree = ([\d.]+);/)?.[1]);
kitMetresPerMile = Number(kitSource.match(/const metresPerMile = ([\d.]+);/)?.[1]);
const kitAllowed = Number(kitSource.match(/export const allowed = ([\d.]+);/)?.[1]);
check('the kit holds 111195 metres to a degree, 1609.344 to a mile, and allows 0.05', kitMetresPerDegree === 111195 && kitMetresPerMile === 1609.344 && kitAllowed === 0.05, `${kitMetresPerDegree}, ${kitMetresPerMile}, ${kitAllowed}`);
check(
  "metresBetween is the formula ported here: north and east by metresPerDegree, east narrowed by the cosine of the first place's latitude",
  kitSource.includes('let north = (there[1] - here[1]) * metresPerDegree;') && kitSource.includes('let east = (there[0] - here[0]) * metresPerDegree * cos(rad(here[1]));') && kitSource.includes('return sqrt(north * north + east * east);'),
);
const lengthSource = read(join(samples, '02-length', 'main.pathogen'));
check('02-length holds the same three lines, the same 111195 and the same 1609.344', lengthSource.includes('let north = (there[1] - here[1]) * metresPerDegree;') && lengthSource.includes('let east = (there[0] - here[0]) * metresPerDegree * cos(rad(here[1]));') && lengthSource.includes('return sqrt(north * north + east * east);') && lengthSource.includes('let metresPerDegree = 111195;') && lengthSource.includes('let miles = metres / 1609.344;'));
const usfsFile = join(prints, 'data', 'forest-service.geojson');
const usfsData = JSON.parse(read(usfsFile));
const short: Place[] = usfsData.features[0].geometry.coordinates;
const said = attempt('the report program', () => kitSays(paperField, turnsName));
const sameFigures = (a: number, b: number): number => (a === b ? 17 : Math.max(0, Math.floor(-Math.log10(Math.abs(a - b) / Math.abs(a)))));
const lengths: Record<string, { haversine: number; kitPorted: number; kitItself: number | null; ellipsoid: number }> = {};
for (const [name, line] of [['osm', route], ['usfs', short]] as [string, Place[]][]) {
  const file = name === 'osm' ? 'enchantments.geojson' : 'forest-service.geojson';
  const sphere = miles(lengthOf(line, haversine));
  const ported = lengthOf(line, kitMetres) / kitMetresPerMile;
  const itself = said?.miles[name] ?? null;
  lengths[name] = { haversine: sphere, kitPorted: ported, kitItself: itself, ellipsoid: miles(lengthOf(line, onEllipsoid)) };
  check(`${file}: the kit's flat formula and the haversine formula agree to a thousandth of a mile`, Math.abs(sphere - ported) < 0.001, `haversine ${sphere.toFixed(7)} miles, the kit's formula ${ported.toFixed(7)}: ${(Math.abs(sphere - ported) * MILE).toFixed(3)} m apart over the whole line, 1 part in ${Math.round(sphere / Math.abs(sphere - ported)).toLocaleString('en-US')}, the same to ${sameFigures(sphere, ported)} figures`);
  check(`${file}: kit.miles(), compiled by the command line, gives what the port gives`, itself !== null && near(itself, ported, 1e-9), `${itself} from Pathogen, ${ported} here`);
  const itsSteps = said?.steps[name] ?? [];
  const mySteps = stepsOf(line, kitMetres);
  check(`${file}: kit.steps() gives ${mySteps.length} steps, each the port's to a thousandth of a millimetre`, itsSteps.length === mySteps.length && mySteps.every((step, i) => near(step, itsSteps[i], 1e-6)));
  note(`${file}: on the WGS84 ellipsoid it would be ${lengths[name].ellipsoid.toFixed(3)} miles`);
}
const routeMiles = lengths.osm.kitPorted;
const shortMiles = lengths.usfs.kitPorted;
const routeApart = Math.abs(routeMiles - 18) / 18;
const shortApart = Math.abs(shortMiles - 18) / 18;
check('kit.apart() for an order of 18 miles is the share worked out here, for both files', said !== null && near(said.apart.osm, routeApart, 1e-12) && near(said.apart.usfs, shortApart, 1e-12), `${said?.apart.osm} and ${said?.apart.usfs} from Pathogen; ${routeApart} and ${shortApart} here`);
check('kit.allowed is 0.05, and 0.05 * 100 prints as 5', said?.allowed === 0.05 && String(0.05 * 100) === '5');
const kitLongest = Math.max(...stepsOf(route, kitMetres));

// ── 5 ──
section("5. The Forest Service's file, rebuilt from the three trails as sent");
const trails = JSON.parse(read(join(here, 'source', 'usfs-trails-enchantments.geojson'))) as { features: { properties: Record<string, number | string>; geometry: { type: string; coordinates: number[][] } }[] };
const trail = (name: string): { line: Place[]; properties: Record<string, number | string> } => {
  const found = trails.features.filter((feature) => feature.properties.trail_name === name);
  if (found.length !== 1 || found[0].geometry.type !== 'LineString') throw new Error(`the saved answer has ${found.length} lines named ${name}`);
  return { line: found[0].geometry.coordinates.map((c) => [c[0], c[1]] as Place), properties: found[0].properties };
};
const stuart = trail('STUART LAKE');
const colchuck = trail('COLCHUCK LAKE');
const snow = trail('SNOW LAKES');
// Where the Colchuck Lake Trail leaves the Stuart Lake Trail: the vertex of the one that the other starts on.
const forkAt = stuart.line.reduce((best, place, i) => (offSegment(place, colchuck.line[0], colchuck.line[0]) < offSegment(stuart.line[best], colchuck.line[0], colchuck.line[0]) ? i : best), 0);
const forkGap = haversine(stuart.line[forkAt], colchuck.line[0]);
check('the Colchuck Lake Trail starts on a vertex of the Stuart Lake Trail (within a metre)', forkGap < 1, `${forkGap.toFixed(3)} m from vertex ${forkAt} of ${stuart.line.length}`);
check('the Stuart Lake Trail is published from the trailhead and the Snow Lakes Trail from its trailhead end, so the second is turned round', haversine(stuart.line[0], joined[0]) < 50 && haversine(snow.line[0], joined[joined.length - 1]) < haversine(snow.line[snow.line.length - 1], joined[joined.length - 1]), `the Stuart Lake Trail starts ${haversine(stuart.line[0], joined[0]).toFixed(0)} m from OpenStreetMap's start`);
const rebuilt: Place[][] = [stuart.line.slice(0, forkAt + 1), colchuck.line, [...snow.line].reverse()];
const rebuiltMiles = rebuilt.map((line) => miles(lengthOf(line, haversine)));
facts.forestService.pieces.forEach((piece: { name: string; points: number; miles: number }, i: number) => {
  check(`${piece.name}: ${piece.points} places and ${to(piece.miles, 3)} miles as sent`, rebuilt[i].length === piece.points && to(rebuiltMiles[i], 3) === to(piece.miles, 3), `${rebuilt[i].length} places, ${rebuiltMiles[i].toFixed(6)} miles`);
});
check(`the three come to ${to(facts.forestService.milesOfTrail, 3)} miles`, to(sum(rebuiltMiles), 3) === to(facts.forestService.milesOfTrail, 3), sum(rebuiltMiles).toFixed(6));
// The Forest Service's own mileages, published with each line. Not used by build-data.ts, so an outside check.
const published = { colchuck: Number(colchuck.properties.segment_length), snow: Number(snow.properties.segment_length), stuart: Number(stuart.properties.segment_length) };
check("the Colchuck Lake Trail and the Snow Lakes Trail are within 1% of the Forest Service's own segment_length for each", near(rebuiltMiles[1], published.colchuck, published.colchuck * 0.01) && near(rebuiltMiles[2], published.snow, published.snow * 0.01), `${rebuiltMiles[1].toFixed(3)} against ${published.colchuck.toFixed(3)}, and ${rebuiltMiles[2].toFixed(3)} against ${published.snow.toFixed(3)} (its gis_miles: ${colchuck.properties.gis_miles} and ${snow.properties.gis_miles})`);
check('the Snow Lakes Trail is published from its mile 1 (bmp 1), as the file\'s "to" says', snow.properties.bmp === 1 && usfsData.features[0].properties.to === 'Snow Lakes Trail, mile 1', `bmp ${snow.properties.bmp}, emp ${snow.properties.emp}`);
check(`the sample's file has ${facts.forestService.points} places`, short.length === facts.forestService.points, `${short.length}`);
// The file's places are the pieces' places: each piece's first and last, and places between them in order.
const whole = rebuilt.flat();
const inPieces = placesOf(short, whole);
check('every one of its places is a place of the three pieces put end to end (to 5 decimals), in order', inPieces.stoppedAt < 0, inPieces.stoppedAt < 0 ? '' : `place ${inPieces.stoppedAt} is not`);
if (inPieces.stoppedAt < 0) {
  const ends = [0, rebuilt[0].length - 1, rebuilt[0].length, rebuilt[0].length + rebuilt[1].length - 1, rebuilt[0].length + rebuilt[1].length, whole.length - 1];
  check("each piece's first and last place is in the file", ends.every((index) => inPieces.at.includes(index) || short.some((place) => sameTo5(place, whole[index]))));
  // Within each piece, every place sent lies within 5 m of the file's line. The jump from one piece to the next is no stretch of trail.
  let worst = 0;
  let start = 0;
  for (const piece of rebuilt) {
    const mine = inPieces.at.flatMap((index, j) => (index >= start && index < start + piece.length ? [j] : []));
    const off = furthestOff(mine.map((j) => short[j]), piece, mine.map((j) => inPieces.at[j] - start));
    worst = Math.max(worst, off.fromItsOwn);
    start += piece.length;
  }
  check(`every place the Forest Service sent, of the pieces used, lies within ${TOLERANCE} m of the file's line (and ${roundingMargin.toFixed(2)} m for the rounding)`, worst <= TOLERANCE + roundingMargin, `the furthest is ${worst.toFixed(3)} m`);
}
const shortSteps = stepsOf(short, haversine);
const ordered = [...shortSteps].sort((a, b) => b - a);
const jumpAt = shortSteps.indexOf(ordered[0]);
const jump = haversine(rebuilt[1][rebuilt[1].length - 1], rebuilt[2][0]);
check(`its longest step is ${facts.forestService.longestStepMetres} m and the next longest ${facts.forestService.nextLongestStepMetres} m`, to(ordered[0], 1) === to(facts.forestService.longestStepMetres, 1) && to(ordered[1], 1) === to(facts.forestService.nextLongestStepMetres, 1), `${ordered[0].toFixed(3)} and ${ordered[1].toFixed(3)}`);
check(`the long step is the jump from the end of the Colchuck Lake Trail to the top of the Snow Lakes Trail: ${facts.forestService.jumpMetres} m, ${to(facts.forestService.jumpMiles, 3)} miles`, sameTo5(short[jumpAt], rebuilt[1][rebuilt[1].length - 1]) && sameTo5(short[jumpAt + 1], rebuilt[2][0]) && to(jump, 1) === to(facts.forestService.jumpMetres, 1) && to(miles(jump), 3) === to(facts.forestService.jumpMiles, 3), `step ${jumpAt}: ${short[jumpAt]} to ${short[jumpAt + 1]}; ${jump.toFixed(3)} m as sent, ${ordered[0].toFixed(3)} m in the file`);
// (facts.json's two numbers for OpenStreetMap's line beside these pieces are checked below, where they are worked out.)
check(`with the jump, the file's places add up to ${to(facts.forestService.milesWithTheJump, 3)} miles`, to(lengths.usfs.haversine, 3) === to(facts.forestService.milesWithTheJump, 3), lengths.usfs.haversine.toFixed(6));
check("its first and last places are facts.json's", JSON.stringify([short[0], short[short.length - 1]]) === JSON.stringify([facts.forestService.start, facts.forestService.finish]));
// Not a check, since nobody has said this file may not repeat a place; it is in the reply.
const noLength = shortSteps.flatMap((step, i) => (step === 0 ? [i] : []));
note(noLength.length === 0 ? 'no place is written twice running' : `${noLength.length} place is written twice running: places ${noLength.map((i) => `${i} and ${i + 1}`).join(', ')} are both ${noLength.map((i) => JSON.stringify(short[i])).join(' ')}, where the Stuart Lake piece ends and the Colchuck Lake piece begins. So the file's ${short.length} places are ${short.length - noLength.length} different ones`);
const shortTrailMiles = lengths.usfs.haversine - miles(ordered[0]);
note(`the file's own trail, the jump left out, adds up to ${shortTrailMiles.toFixed(3)} miles: cutting places took ${(sum(rebuiltMiles) - shortTrailMiles).toFixed(3)} miles off the ${sum(rebuiltMiles).toFixed(3)} as sent`);
// The same stretches on OpenStreetMap's line: the place of the joined line nearest each end of the Forest Service's pieces.
const nearestOnJoined = (place: Place): { index: number; metres: number } => joined.reduce((best, each, index) => (haversine(each, place) < best.metres ? { index, metres: haversine(each, place) } : best), { index: -1, metres: Infinity });
const gapFrom = nearestOnJoined(rebuilt[1][rebuilt[1].length - 1]);
const gapTo = nearestOnJoined(rebuilt[2][0]);
const stopsAt = nearestOnJoined(rebuilt[2][rebuilt[2].length - 1]);
const osmOverTheGap = miles(lengthOf(joined.slice(gapFrom.index, gapTo.index + 1), haversine));
const osmLastStretch = miles(lengthOf(joined.slice(stopsAt.index), haversine));
const osmBeforeGap = miles(lengthOf(joined.slice(0, gapFrom.index + 1), haversine));
const osmSnow = miles(lengthOf(joined.slice(gapTo.index, stopsAt.index + 1), haversine));
if (facts.forestService.milesOpenStreetMapHasAcrossTheJump !== undefined) {
  check(`OpenStreetMap's line has ${facts.forestService.milesOpenStreetMapHasAcrossTheJump} miles between the places nearest the two ends of the jump, and ${facts.forestService.milesShortOfTheSnowLakesTrailhead} from the place nearest the Forest Service's last to the trailhead, as facts.json says`, to(osmOverTheGap, 3) === to(facts.forestService.milesOpenStreetMapHasAcrossTheJump, 3) && to(osmLastStretch, 3) === to(facts.forestService.milesShortOfTheSnowLakesTrailhead, 3), `${osmOverTheGap.toFixed(4)} and ${osmLastStretch.toFixed(4)} here`);
}
note(`OpenStreetMap's line, cut at the places nearest the Forest Service's ends (${gapFrom.metres.toFixed(0)} m, ${gapTo.metres.toFixed(0)} m and ${stopsAt.metres.toFixed(0)} m away):`);
note(`  trailhead to the end of the Colchuck Lake Trail ${osmBeforeGap.toFixed(3)} miles (Forest Service ${(rebuiltMiles[0] + rebuiltMiles[1]).toFixed(3)})`);
note(`  across the gap ${osmOverTheGap.toFixed(3)} miles (Forest Service: nothing; the straight jump is ${miles(jump).toFixed(3)})`);
note(`  the Snow Lakes Trail down to where the Forest Service's line stops ${osmSnow.toFixed(3)} miles (Forest Service ${rebuiltMiles[2].toFixed(3)})`);
note(`  from there to the Snow Lakes trailhead ${osmLastStretch.toFixed(3)} miles (Forest Service: nothing)`);

// ── 6 ──
section('6. The heights');
const lineSaved = JSON.parse(read(join(here, 'source', 'osm-route-line.json'))) as { places: Place[] };
const heightsSaved = (JSON.parse(read(join(here, 'source', 'usgs-heights.json'))) as { heights: Record<string, { metres: number; resolution: number }> }).heights;
check(
  `osm-route-line.json, the places the heights were asked for, is the joined line of part 1 with each place rounded to 5 decimals: ${joined.length} places, in order`,
  lineSaved.places.length === joined.length && lineSaved.places.every((place, i) => sameTo5(place, joined[i]) && Number(place[0].toFixed(5)) === place[0] && Number(place[1].toFixed(5)) === place[1]),
  `${lineSaved.places.length} places`,
);
/** The Survey's answer for a place of the joined line, by where the place is in the line. */
const answerAt = (index: number): number => heightsSaved[`${lineSaved.places[index]?.[0]},${lineSaved.places[index]?.[1]}`]?.metres ?? NaN;
const answers = lineSaved.places.map((_, index) => answerAt(index));
check("the Survey's saved answers hold a height for every one of them, each from a grid of 1 m", answers.every((metres) => Number.isFinite(metres)) && Object.values(heightsSaved).every((answer) => answer.resolution === 1), `${Object.keys(heightsSaved).length} answers for ${answers.length} places`);
const heights: number[] = route.map((place: number[]) => place[2]);
// A kept place is a place of the joined line (part 2 found which): its answer is looked up by that, not by its own coordinates.
const offItsAnswer = heights.map((height, j) => Math.abs(height - answerAt(inJoined.at[j] ?? -1)));
check("every kept place's third number is the Survey's answer for that place, rounded to a whole metre", inJoined.stoppedAt < 0 && offItsAnswer.every((off) => off <= 0.5), `the furthest from its answer is ${Math.max(...offItsAnswer).toFixed(3)} m`);
const lowestAt = heights.indexOf(Math.min(...heights));
const highestAt = heights.indexOf(Math.max(...heights));
const inFeet = (metres: number): number => Math.round(metres / 0.3048);
const told = facts.heights;
check(
  `the lowest place is ${told.lowestMetres} m (${told.lowestFeet} ft), the highest ${told.highestMetres} m (${told.highestFeet} ft), the start ${told.startMetres} m (${told.startFeet} ft) and the finish ${told.finishMetres} m (${told.finishFeet} ft), a foot being 0.3048 m`,
  JSON.stringify([heights[lowestAt], inFeet(heights[lowestAt]), heights[highestAt], inFeet(heights[highestAt]), heights[0], inFeet(heights[0]), heights[heights.length - 1], inFeet(heights[heights.length - 1])]) ===
    JSON.stringify([told.lowestMetres, told.lowestFeet, told.highestMetres, told.highestFeet, told.startMetres, told.startFeet, told.finishMetres, told.finishFeet]),
  `lowest ${heights[lowestAt]} m at place ${lowestAt}, highest ${heights[highestAt]} m at place ${highestAt}, start ${heights[0]} m, finish ${heights[heights.length - 1]} m`,
);
check(`from the start to the highest place is ${told.startToHighestFeet} ft, and that is also the two heights in feet, one taken from the other`, inFeet(heights[highestAt] - heights[0]) === told.startToHighestFeet && inFeet(heights[highestAt]) - inFeet(heights[0]) === told.startToHighestFeet, `${heights[highestAt] - heights[0]} m is ${((heights[highestAt] - heights[0]) / 0.3048).toFixed(2)} ft`);
const risesAndFalls = (list: number[]): [number, number] => list.slice(1).reduce(([up, down], height, i) => (height > list[i] ? [up + height - list[i], down] : [up, down + list[i] - height]), [0, 0] as [number, number]);
const [rise, fall] = risesAndFalls(heights);
check(`every rise from one kept place to the next adds up to ${told.everyRiseAddedUpFeet} ft and every fall to ${told.everyFallAddedUpFeet} ft, as facts.json says`, inFeet(rise) === told.everyRiseAddedUpFeet && inFeet(fall) === told.everyFallAddedUpFeet && rise - fall === heights[heights.length - 1] - heights[0], `${rise} m up and ${fall} m down`);
// For the record, not checks: what cutting the line to 638 places did to its heights. The cut looked at the map only.
{
  const [allRise, allFall] = risesAndFalls(answers);
  note(`over all ${answers.length} places the Survey's answers run from ${Math.min(...answers).toFixed(1)} m to ${Math.max(...answers).toFixed(1)} m (${inFeet(Math.min(...answers))} to ${inFeet(Math.max(...answers))} ft), and every rise adds up to ${inFeet(allRise)} ft, every fall to ${inFeet(allFall)} ft`);
  // How far the profile, a straight line from one kept place to the next, is from the ground at the places between.
  const alongJoined = [0];
  for (let i = 1; i < joined.length; i++) alongJoined.push(alongJoined[i - 1] + haversine(joined[i - 1], joined[i]));
  let worst = 0;
  let worstAt = -1;
  for (let j = 0; j + 1 < inJoined.at.length; j++) {
    const [a, b] = [inJoined.at[j], inJoined.at[j + 1]];
    for (let k = a + 1; k < b; k++) {
      const share = (alongJoined[k] - alongJoined[a]) / (alongJoined[b] - alongJoined[a]);
      const drawnAt = heights[j] + share * (heights[j + 1] - heights[j]);
      if (Math.abs(drawnAt - answers[k]) > worst) {
        worst = Math.abs(drawnAt - answers[k]);
        worstAt = k;
      }
    }
  }
  note(`between two kept places the profile is a straight line; the ground at a dropped place is at most ${worst.toFixed(1)} m (${inFeet(worst)} ft) off it (place ${worstAt} of the joined line)`);
  const sloped = sum(route.slice(1).map((place, i) => Math.hypot(kitMetres(route[i], place), heights[i + 1] - heights[i])));
  note(`the walk's length with its heights counted, each step the long side of a triangle with its rise, is ${(sloped / kitMetresPerMile).toFixed(3)} miles: ${(((sloped / kitMetresPerMile - routeMiles) / routeMiles) * 100).toFixed(2)}% more than the ${routeMiles.toFixed(3)} the kit adds up on the flat`);
}
// The climb in the length: each step the long side of a triangle with its rise.
const slopedMiles = sum(route.slice(1).map((place, i) => Math.hypot(kitMetres(route[i], place), heights[i + 1] - heights[i]))) / kitMetresPerMile;
const percentLonger = ((slopedMiles - routeMiles) / routeMiles) * 100;
if (told.milesWithTheClimbCounted !== undefined) {
  check(`with the climb counted the walk is ${told.milesWithTheClimbCounted} miles, ${told.percentLongerThanOnTheMap}% longer than on the map, as facts.json says`, to(slopedMiles, 3) === to(told.milesWithTheClimbCounted, 3) && to(percentLonger, 2) === to(told.percentLongerThanOnTheMap, 2), `${slopedMiles.toFixed(4)} miles, ${percentLonger.toFixed(3)}% here`);
}
// feet(): the port against the kit itself, and against what each should read.
const FEET_WANTED: Record<string, string> = { '0': '0', '30.48': '100', '304.4952': '999', '304.6': '999', '304.8': '1,000', '306.324': '1,005', '400': '1,312', '418': '1,371', '1036': '3,399', '2387': '7,831', '3048': '10,000', '3048.3048': '10,001', '3078.48': '10,100', '3762.756': '12,345', '8848.86': '29,032' };
const feetWrong = FEET_TRIED.filter((metres) => feetWords(metres) !== FEET_WANTED[String(metres)] || said?.feet[String(metres)] !== FEET_WANTED[String(metres)]);
check(`kit.feet(), compiled by the command line, writes ${FEET_TRIED.length} heights as the port does and as they should read: ${Object.values(FEET_WANTED).join('; ')}`, said !== null && feetWrong.length === 0, feetWrong.map((metres) => `${metres} m: ${said?.feet[String(metres)]} from Pathogen, ${feetWords(metres)} here, ${FEET_WANTED[String(metres)]} wanted`).join(' | '));
check('kit.hasHeights() is true of the walk and false of the Forest Service\'s file, which has none', said?.hasHeights.join(' ') === 'true false' && short.every((place: number[]) => place.length === 2), said?.hasHeights.join(' '));
// The turns, by this script's own rule (each place judged by looking both ways from it) against the kit's loop.
const turnsWrong = TURNS_TRIED.filter((least) => JSON.stringify(said?.turns[`walk ${least}`]) !== JSON.stringify(turnsBySides(heights, least)));
check(`kit.turns() finds the turns this script finds another way, at ${TURNS_TRIED.join(', ')} m`, said !== null && turnsWrong.length === 0, TURNS_TRIED.map((least) => `${least} m: ${turnsBySides(heights, least).join(' ')}${turnsWrong.includes(least) ? ` here, ${said?.turns[`walk ${least}`]?.join(' ')} in the kit` : ''}`).join(' | '));
const madeUp = madeUpWalks();
const madeWrong = madeUp.flatMap((each, index) => (JSON.stringify(said?.turns[`made${index} ${each.least}`]) === JSON.stringify(turnsBySides(each.places.map((place) => place[2]), each.least)) ? [] : [index]));
check(
  `and on ${madeUp.length} lists of heights made up here, with many small rises and falls and places of one height: ${sum(madeUp.map((each) => turnsBySides(each.places.map((place) => place[2]), each.least).length))} turns in all, the same in both`,
  said !== null && madeWrong.length === 0,
  madeWrong.slice(0, 3).map((index) => `list ${index} (${madeUp[index].least} m; heights ${madeUp[index].places.map((place) => place[2]).join(' ')}): ${turnsBySides(madeUp[index].places.map((place) => place[2]), madeUp[index].least).join(' ')} here, ${said?.turns[`made${index} ${madeUp[index].least}`]?.join(' ')} in the kit`).join(' | '),
);
const turnsAt60 = turnsBySides(heights, 60);
check(`at 60 m the walk's turns are places ${told.turnsBy['60'].map((turn: { place: number }) => turn.place).join(', ')}: the start, the highest place and the finish`, JSON.stringify(turnsAt60) === JSON.stringify(told.turnsBy['60'].map((turn: { place: number }) => turn.place)) && JSON.stringify(turnsAt60) === JSON.stringify([0, highestAt, heights.length - 1]), turnsAt60.join(', '));
{
  let least = 60;
  while (least > 1 && turnsBySides(heights, least - 1).length === turnsAt60.length) least--;
  note(`the three stay three down to turns of ${least} m; at ${least - 1} m there are ${turnsBySides(heights, least - 1).length} (places ${turnsBySides(heights, least - 1).join(', ')}). Over all ${answers.length} places, at 60 m: ${turnsBySides(answers, 60).length} turns`);
}
// The labels, from the file: each named Point at the kept place nearest it, and the rule of 400 m.
const landmarksSaved = (JSON.parse(read(join(here, 'source', 'osm-landmarks.json'))) as { elements: { type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> }[] }).elements;
const namedPoints = pointFeatures.map((feature) => ({ name: feature.properties.name, at: feature.geometry.coordinates }));
const middleOf = (name: string): { at: Place; height: number; count: number } => {
  const found = landmarksSaved.filter((element) => element.tags.name === name);
  const one = found[0];
  return { at: one ? [one.lon ?? one.center!.lon, one.lat ?? one.center!.lat] : [NaN, NaN], height: Number(one?.tags.ele), count: found.length };
};
check(
  `the ${namedPoints.length} named places are OpenStreetMap's, each at the middle it gives (to 5 decimals), and each name is one place there`,
  namedPoints.length === told.landmarks.length && namedPoints.every((point) => middleOf(point.name).count === 1 && sameTo5(point.at, middleOf(point.name).at)),
  namedPoints.map((point) => `${point.name}: ${middleOf(point.name).count} in the saved answer`).join('; '),
);
const nearestPlace = (at: Place): number => route.reduce((best, place, index) => (haversine(place, at) < haversine(route[best], at) ? index : best), 0);
check(
  'the kept place nearest each, and how far off the walk it is, are what facts.json says',
  namedPoints.every((point, i) => nearestPlace(point.at) === told.landmarks[i].nearestPlace && Math.round(haversine(route[nearestPlace(point.at)], point.at)) === told.landmarks[i].metresFromTheWalk && point.name === told.landmarks[i].name),
  namedPoints.map((point) => `${point.name}: place ${nearestPlace(point.at)}, ${haversine(route[nearestPlace(point.at)], point.at).toFixed(0)} m`).join('; '),
);
if (told.landmarks.every((landmark: { walkMetresThere?: number }) => landmark.walkMetresThere !== undefined)) {
  check(
    "and the walk's height at each, in metres and in feet, is what facts.json says",
    namedPoints.every((point, i) => heights[nearestPlace(point.at)] === told.landmarks[i].walkMetresThere && inFeet(heights[nearestPlace(point.at)]) === told.landmarks[i].walkFeetThere),
    namedPoints.map((point) => `${point.name}: ${heights[nearestPlace(point.at)]} m, ${inFeet(heights[nearestPlace(point.at)])} ft`).join('; '),
  );
}
interface Label {
  index: number;
  name: string;
}
/**
 * The kit's rule for a named place, with the haversine formula where the kit uses its flat one: find where the
 * walk passes nearest it, and the label already nearest to that. Within `withinMetres` (walk to walk), that label
 * takes the name if it has none, and the place gets no label of its own. Otherwise it gets one, unless it is more
 * than `offAtMost` metres off the walk.
 */
function labelsOf(least: number, withinMetres: number, offAtMost: number): Label[] {
  const labels: Label[] = turnsBySides(heights, least).map((index) => ({ index, name: index === 0 ? 'Start' : index === heights.length - 1 ? 'Finish' : '' }));
  for (const point of namedPoints) {
    const index = nearestPlace(point.at);
    const nearest = labels.reduce((best, label) => (haversine(route[label.index], route[index]) < haversine(route[best.index], route[index]) ? label : best), labels[0]);
    const apart = haversine(route[nearest.index], route[index]);
    if (apart < withinMetres && nearest.name === '') nearest.name = point.name;
    if (apart >= withinMetres && haversine(route[index], point.at) <= offAtMost) labels.push({ index, name: point.name });
  }
  return labels.map((label, order) => ({ label, order })).sort((a, b) => a.label.index - b.label.index || a.order - b.order).map(({ label }) => label);
}
check(`the kit's labelled() asks ${turnsName}() for turns of 60 m, gives a turn a name within 400 m and leaves out a place more than 1,000 m off the walk`, turnsLeast === 60 && nameWithin === 400 && offTheWalkAtMost === 1000, `${turnsLeast} m, ${nameWithin} m and ${offTheWalkAtMost} m`);
const myLabels = labelsOf(60, 400, 1000);
const labelWords = (label: Label): string => `${feetWords(heights[label.index])} ft  ${label.name}`;
check(
  `the print carries seven labels, in walking order: ${myLabels.map((label) => `${label.name} (place ${label.index}, ${feetWords(heights[label.index])} ft)`).join('; ')}`,
  myLabels.length === 7 && myLabels.map((label) => label.name).join(', ') === 'Start, Colchuck Lake, Aasgard Pass, Lake Viviane, Snow Lakes, Nada Lake, Finish' && myLabels.every((label, i) => i === 0 || label.index > myLabels[i - 1].index),
);
check('kit.labelled(), compiled by the command line, gives the same seven places and names, and kit.namedPlaces() the same five', said !== null && said.named === namedPoints.length && JSON.stringify(said.labels) === JSON.stringify(myLabels), JSON.stringify(said?.labels));
check(`kit.profileOf() words them as worked out here: ${myLabels.map(labelWords).join(' / ')}`, said !== null && JSON.stringify(said.words) === JSON.stringify(myLabels.map((label) => ({ index: label.index, words: labelWords(label) }))), JSON.stringify(said?.words));
{
  const pass = myLabels.find((label) => label.name === 'Aasgard Pass');
  const passPoint = namedPoints.find((point) => point.name === 'Aasgard Pass');
  check('"Aasgard Pass" is the walk\'s highest place, which took the name: the place nearest the pass is within 400 m of it', pass?.index === highestAt && passPoint !== undefined && haversine(route[highestAt], route[nearestPlace(passPoint.at)]) < 400, passPoint ? `the highest place is ${haversine(route[highestAt], route[nearestPlace(passPoint.at)]).toFixed(0)} m from the place nearest the pass, and ${haversine(route[highestAt], passPoint.at).toFixed(0)} m from the pass itself` : '');
  // What a label's height is the height of: the walk where it passes, not the named place. OpenStreetMap gives each place a height of its own.
  note(`a label's feet are the walk's, where it passes nearest. Beside OpenStreetMap's own height for each place: ${myLabels.filter((label) => namedPoints.some((point) => point.name === label.name)).map((label) => `${label.name} ${feetWords(heights[label.index])} ft on the print, ${feetWords(middleOf(label.name).height)} ft in OpenStreetMap (${inFeet(heights[label.index]) - inFeet(middleOf(label.name).height) >= 0 ? '+' : ''}${inFeet(heights[label.index]) - inFeet(middleOf(label.name).height)})`).join('; ')}`);
}

// ── 7 ──
section('7. The drawings');
interface Drawing {
  svg: string;
  route: [number, number][];
  fitted: ReturnType<typeof fit>;
}
const drawings: Record<string, Drawing> = {};
const PROGRAMS: { name: string; file: string; layer: string; frame: (source: string) => Frame; page: string }[] = [
  { name: '01-line', file: join(samples, '01-line', 'main.pathogen'), layer: 'route', frame: frameIn, page: '0 0 360 270' },
  { name: '02-length', file: join(samples, '02-length', 'main.pathogen'), layer: 'route', frame: frameIn, page: '0 0 360 310' },
  { name: '04-poster', file: join(samples, '04-poster', 'main.pathogen'), layer: 'route', frame: () => layout({ width: 210, height: 297 }).frame, page: '0 0 210 297' },
  { name: '05-prints main', file: join(prints, 'main.pathogen'), layer: 'route', frame: () => layout({ width: 297, height: 420 }).frame, page: '0 0 297 420' },
  { name: '05-prints proof', file: join(prints, 'proof.pathogen'), layer: 'trail', frame: frameIn, page: '0 0 360 330' },
];
/** The frame a program writes out as an object. */
function frameIn(source: string): Frame {
  const found = source.match(/let frame = \{\n\s*x: ([\d.]+),\n\s*y: ([\d.]+),\n\s*width: ([\d.]+),\n\s*height: ([\d.]+),\n\};/);
  if (!found) throw new Error('the program has no frame written as an object');
  return { x: Number(found[1]), y: Number(found[2]), width: Number(found[3]), height: Number(found[4]) };
}
attempt("the kit's layout", () => {
  const spots = layout(A3_PAGE);
  const share = (value: number): string => (value / A3_PAGE.height).toFixed(3);
  check("the kit's layout() can be read, and on A3 a unit is a hundredth of the width and the walk's frame, the labels, the profile's strip and the lettering come one under the other", near(spots.unit, 2.97, 1e-9) && spots.frame.y + spots.frame.height <= spots.labelsFoot - spots.labelsRoom && spots.labelsFoot <= spots.strip.y && spots.strip.y + spots.strip.height < spots.titleY && spots.titleY < spots.lastLineY && spots.lastLineY < spots.credit.y);
  note(`down an A3 page, as shares of its height: the walk's frame ${share(spots.frame.y)} to ${share(spots.frame.y + spots.frame.height)}; labels ${share(spots.labelsFoot - spots.labelsRoom)} to ${share(spots.labelsFoot)}; the profile's strip ${share(spots.strip.y)} to ${share(spots.strip.y + spots.strip.height)}; the title's foot ${share(spots.titleY)}; the last line of lettering ${share(spots.lastLineY)}; the credit ${share(spots.credit.y)}`);
});
mkdirSync(join(scratch, 'drawings'), { recursive: true });
for (const program of PROGRAMS) {
  attempt(program.name, () => {
    const source = read(program.file);
    const beside = read(program.file.replace(/\.pathogen$/, '.svg'));
    const again = compiled(program.file, join(scratch, 'drawings', `${program.name.replace(' ', '-')}.svg`));
    check(`${program.name}: the drawing beside the program holds what the program draws now`, drawn(again) === drawn(beside));
    // A program that writes its ViewBox as four numbers is held to those; a print's is its paper.
    const written = source.match(/define ViewBox\(([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\);/)?.slice(1, 5).join(' ');
    check(`${program.name}: its viewBox is ${written ?? program.page}${written ? ', as the program defines it' : ', its paper'}`, viewBoxOf(beside) === (written ?? program.page), viewBoxOf(beside));
    const line = routeOf(pathOf(beside, program.layer));
    const fitted = fit(route, program.frame(source));
    drawings[program.name] = { svg: beside, route: line.points, fitted };
    check(`${program.name}: the walk is one M and ${route.length} L, and nothing else`, line.points.length === route.length && line.rest === '' && line.start[0] === line.points[0][0] && line.start[1] === line.points[0][1], `${line.points.length} L; ${line.rest.slice(0, 40)}`);
    const off = furthestApart(line.points, fitted.points);
    const [first, last] = [fitted.points[0], fitted.points[fitted.points.length - 1]];
    check(`${program.name}: every point is where the port of fit() puts it; the first at ${first.map((v) => v.toFixed(3)).join(', ')} and the last at ${last.map((v) => v.toFixed(3)).join(', ')}`, off < 1e-9, `the furthest is ${off} from its place`);
    // The line keeps its shape: two distances on the page, one mostly east-west and one mostly north-south, against the ground.
    const index = (pick: (a: Place, b: Place) => boolean): number => route.reduce((best, place, i) => (pick(place, route[best]) ? i : best), 0);
    const [w, e, s, n] = [index((a, b) => a[0] < b[0]), index((a, b) => a[0] > b[0]), index((a, b) => a[1] < b[1]), index((a, b) => a[1] > b[1])];
    const onPage = (a: number, b: number): number => Math.hypot(line.points[a][0] - line.points[b][0], line.points[a][1] - line.points[b][1]);
    const pageRatio = onPage(w, e) / onPage(s, n);
    const groundRatio = haversine(route[w], route[e]) / haversine(route[s], route[n]);
    check(`${program.name}: the line keeps its shape: from its westmost place to its eastmost, over its southmost to its northmost, is the same ratio on the page as on the ground to 0.25%`, Math.abs(pageRatio / groundRatio - 1) < 0.0025, `${pageRatio.toFixed(5)} on the page, ${groundRatio.toFixed(5)} on the ground: ${((pageRatio / groundRatio - 1) * 100).toFixed(3)}% apart`);
    const frame = program.frame(source);
    const xs = line.points.map((point) => point[0]);
    const ys = line.points.map((point) => point[1]);
    check(`${program.name}: the walk stays inside its frame and touches two facing sides of it`, Math.min(...xs) >= frame.x - 1e-9 && Math.max(...xs) <= frame.x + frame.width + 1e-9 && Math.min(...ys) >= frame.y - 1e-9 && Math.max(...ys) <= frame.y + frame.height + 1e-9 && (fitted.fills === 'width' ? near(Math.max(...xs) - Math.min(...xs), frame.width, 1e-9) : near(Math.max(...ys) - Math.min(...ys), frame.height, 1e-9)));
    note(`${program.name}: the walk's ${fitted.fills} fills the frame (${frame.width} by ${frame.height}); one unit of the page is ${(kitMetresPerDegree / fitted.perDegree).toFixed(1)} m of ground`);
  });
}
const narrowHere = drawings['05-prints main']?.fitted.narrow ?? NaN;
// The words.
attempt('the words of 02-length', () => {
  const words = wordsOf(drawings['02-length'].svg, 'words').map((each) => each.text);
  const want = [`${route.length} places, ${routeMiles.toFixed(1)} miles`, `from ${coordinates(route[0])}`, `to ${coordinates(route[route.length - 1])}`];
  check(`02-length: its words are: ${want.join(' / ')}`, words.join('\n') === want.join('\n'), words.join(' / '));
  const rings = circlesOf(pathOf(drawings['02-length'].svg, 'marks'));
  const pts = drawings['02-length'].fitted.points;
  check('02-length: a ring of radius 4 is on its first place and one on its last', rings.rest === '' && rings.circles.length === 2 && rings.circles.every((ring, i) => ring.r === 4 && Math.hypot(ring.x - pts[i === 0 ? 0 : pts.length - 1][0], ring.y - pts[i === 0 ? 0 : pts.length - 1][1]) < 1e-9));
});
const proofWords = (count: number, worked: number, apart: number, longest: number, jumps: number): string[] => [`${count} places add up to ${worked.toFixed(1)} miles.`, `The order prints 18 miles: ${(apart * 100).toFixed(1)}% apart, and 5% is allowed.`, `The longest step is ${longest.toFixed(0)} m.`, `Steps longer than 500 m: ${jumps}.`];
attempt('the words of proof', () => {
  const svg = drawings['05-prints proof'].svg;
  const words = wordsOf(svg, 'words').map((each) => each.text);
  const want = proofWords(route.length, routeMiles, routeApart, kitLongest, stepsOf(route, kitMetres).filter((step) => step > 500).length);
  check(`proof: its words are: ${want.join(' ')}`, words.join('\n') === want.join('\n'), words.join(' / '));
  const dots = circlesOf(pathOf(svg, 'dots'));
  check(`proof: a dot of radius 0.9 is on each of the ${route.length} places and no line is orange`, dots.rest === '' && dots.circles.length === route.length && furthestApart(dots.circles.map((dot) => [dot.x, dot.y]), drawings['05-prints proof'].fitted.points) < 1e-9 && pathOf(svg, 'gaps') === '');
  check('proof: `far` is 500, as the post says', /let far = 500;/.test(proofSource));
});
let usfsProofWords: string[] = [];
attempt("proof on the Forest Service's file", () => {
  const folder = copyOf('proof-usfs', { edits: [{ file: 'proof.pathogen', from: OSM_IMPORT, to: USFS_IMPORT }] });
  const svg = compiled(join(folder, 'proof.pathogen'), join(folder, 'proof.svg'));
  const mySteps = stepsOf(short, kitMetres);
  const want = proofWords(short.length, shortMiles, shortApart, Math.max(...mySteps), mySteps.filter((step) => step > 500).length);
  const words = wordsOf(svg, 'words').map((each) => each.text);
  usfsProofWords = words;
  check(`proof on the Forest Service's file: its words are: ${want.join(' ')}`, words.join('\n') === want.join('\n'), words.join(' / '));
  const fitted = fit(short, frameIn(proofSource));
  const gaps = pathOf(svg, 'gaps');
  const rings = circlesOf(gaps);
  const stroke = rings.rest.match(new RegExp(`^M (${NUMBER}) (${NUMBER}) L (${NUMBER}) (${NUMBER})$`));
  const [before, after] = [fitted.points[jumpAt], fitted.points[jumpAt + 1]];
  check('there, one orange line is drawn, from the last place of the Colchuck Lake Trail to the first of the Snow Lakes Trail, with a ring at each end', stroke !== null && Math.hypot(Number(stroke[1]) - before[0], Number(stroke[2]) - before[1]) < 1e-9 && Math.hypot(Number(stroke[3]) - after[0], Number(stroke[4]) - after[1]) < 1e-9 && rings.circles.length === 2 && rings.circles.every((ring) => ring.r === 4), rings.rest.slice(0, 80));
  check("there, the kit's formula gives the jump as the haversine formula does, to a metre", near(Math.max(...mySteps), ordered[0], 1), `${Math.max(...mySteps).toFixed(2)} m and ${ordered[0].toFixed(2)} m`);
});
// The prints.
const creditWanted = [osmData.features[0].properties.credit, osmData.features[0].properties.terms, osmData.features[0].properties.heights].filter((each) => typeof each === 'string').join(' · ');
/** A profile's filled shape, as profileShape() and 03-heights write it: M to the foot, an L for every place, an L back to the foot, Z. */
function shapeOf(d: string): { points: [number, number][]; closed: boolean } {
  const points = [...d.matchAll(new RegExp(`[ML] (${NUMBER}) (${NUMBER})`, 'g'))].map((found) => [Number(found[1]), Number(found[2])] as [number, number]);
  return { points, closed: /[Zz]\s*$/.test(d) && d.replace(new RegExp(`[ML] ${NUMBER} ${NUMBER}`, 'g'), '').replace(/[Zz\s]/g, '') === '' };
}
/** profileOf() of the kit, and the same sum 03-heights does in its own lines: where each place sits in a strip. */
function profileIn(strip: Frame): { points: [number, number][]; along: number[]; foot: number } {
  const along = [0];
  for (const step of stepsOf(route, kitMetres)) along.push(along[along.length - 1] + step / kitMetresPerMile);
  const total = along[along.length - 1];
  const lowest = Math.min(...heights);
  // The kit's guard for a flat walk: a range of at least a metre.
  const highest = Math.max(Math.max(...heights), lowest + 1);
  const base = lowest - (highest - lowest) / 4;
  const foot = strip.y + strip.height;
  return { points: heights.map((height, i) => [strip.x + (along[i] / total) * strip.width, foot - ((height - base) / (highest - base)) * strip.height]), along, foot };
}
const spot = (point: [number, number]): string => point.map((value) => value.toFixed(3)).join(', ');
let labelGaps: number[] = [];
for (const [name, page] of [['04-poster', { width: 210, height: 297 }], ['05-prints main', { width: 297, height: 420 }]] as [string, Page][]) {
  attempt(`the marks, the profile and the credit of ${name}`, () => {
    const { svg, fitted } = drawings[name];
    const spots = layout(page);
    const rings = circlesOf(pathOf(svg, 'marks')).circles;
    const [first, last] = [fitted.points[0], fitted.points[fitted.points.length - 1]];
    const on = (ring: { x: number; y: number }, point: [number, number]): boolean => Math.hypot(ring.x - point[0], ring.y - point[1]) < 1e-9;
    check(`${name}: a ring of 1.1 units is on the first place, and a ring with a dot of 0.2 units in it on the last`, rings.length === 3 && on(rings[0], first) && on(rings[1], last) && on(rings[2], last) && near(rings[0].r, spots.unit * 1.1, 1e-9) && near(rings[1].r, spots.unit * 1.1, 1e-9) && near(rings[2].r, spots.unit * 0.2, 1e-9));
    const credit = wordsOf(svg, 'small');
    check(`${name}: the credit is "${creditWanted}", in the middle, 8 units from the foot`, credit.length === 1 && credit[0].text === creditWanted && near(credit[0].x, spots.credit.x, 1e-9) && near(credit[0].y, spots.credit.y, 1e-9), JSON.stringify(credit));
    // The profile.
    const want = profileIn(spots.strip);
    const shape = shapeOf(pathOf(svg, 'heights'));
    const drawnPoints = shape.points.slice(1, -1);
    check(`${name}: the profile is one closed shape: from the strip's foot, through ${route.length} points, back to the foot`, shape.closed && shape.points.length === route.length + 2 && Math.hypot(shape.points[0][0] - spots.strip.x, shape.points[0][1] - want.foot) < 1e-9 && Math.hypot(shape.points[shape.points.length - 1][0] - (spots.strip.x + spots.strip.width), shape.points[shape.points.length - 1][1] - want.foot) < 1e-9, `${shape.points.length} points`);
    check(
      `${name}: every point of the profile is where the port of profileOf() puts it; the first at ${spot(want.points[0])}, the highest (place ${highestAt}) at ${spot(want.points[highestAt])}, the last at ${spot(want.points[want.points.length - 1])}`,
      furthestApart(drawnPoints, want.points) < 1e-9,
      `the furthest is ${furthestApart(drawnPoints, want.points)} from its place`,
    );
    check(`${name}: the highest place sits at the strip's top, the lowest a fifth of the way up, and the profile runs the strip's whole width`, near(want.points[highestAt][1], spots.strip.y, 1e-9) && near((want.foot - want.points[lowestAt][1]) / spots.strip.height, 0.2, 1e-9) && near(want.points[0][0], spots.strip.x, 1e-9) && near(want.points[want.points.length - 1][0], spots.strip.x + spots.strip.width, 1e-9));
    // The leaders: a line from each labelled point up to where the labels start.
    const leaders = [...pathOf(svg, 'leaders').matchAll(new RegExp(`M (${NUMBER}) (${NUMBER}) L (${NUMBER}) (${NUMBER})`, 'g'))].map((found) => found.slice(1, 5).map(Number));
    check(
      `${name}: ${myLabels.length} leaders, one from each labelled place of the profile (${myLabels.map((label) => label.index).join(', ')}) straight up to ${spots.labelsFoot.toFixed(2)}`,
      leaders.length === myLabels.length && leaders.every(([x, y, x2, y2], i) => near(x, want.points[myLabels[i].index][0], 1e-9) && near(y, want.points[myLabels[i].index][1], 1e-9) && near(x2, x, 1e-9) && near(y2, spots.labelsFoot, 1e-9)),
      `${leaders.length} leaders`,
    );
    if (name === '05-prints main') labelGaps = myLabels.slice(1).map((label, i) => (want.points[label.index][0] - want.points[myLabels[i].index][0]) / spots.unit);
  });
}
// 03-heights: the profile by itself.
attempt('03-heights', () => {
  const file = join(samples, '03-heights', 'main.pathogen');
  const source = read(file);
  const beside = read(file.replace(/\.pathogen$/, '.svg'));
  const again = compiled(file, join(scratch, 'drawings', '03-heights.svg'));
  check('03-heights: the drawing beside the program holds what the program draws now', drawn(again) === drawn(beside));
  const written = source.match(/define ViewBox\(([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\);/)?.slice(1, 5).join(' ');
  check(`03-heights: its viewBox is ${written}, as the program defines it`, written !== undefined && viewBoxOf(beside) === written, viewBoxOf(beside));
  const found = source.match(/let strip = \{\n\s*x: ([\d.]+),\n\s*y: ([\d.]+),\n\s*width: ([\d.]+),\n\s*height: ([\d.]+),\n\};/);
  if (!found) throw new Error('03-heights has no strip written as an object');
  const strip = { x: Number(found[1]), y: Number(found[2]), width: Number(found[3]), height: Number(found[4]) };
  const want = profileIn(strip);
  const shape = shapeOf(pathOf(beside, 'heights'));
  check(`03-heights: its profile is the same shape in its own strip, ${route.length} points, each where the port puts it; the highest at ${spot(want.points[highestAt])}`, shape.closed && shape.points.length === route.length + 2 && furthestApart(shape.points.slice(1, -1), want.points) < 1e-9);
  const ring = circlesOf(pathOf(beside, 'marks'));
  check('03-heights: one ring of radius 4, on its highest place', ring.rest === '' && ring.circles.length === 1 && ring.circles[0].r === 4 && Math.hypot(ring.circles[0].x - want.points[highestAt][0], ring.circles[0].y - want.points[highestAt][1]) < 1e-9);
  const total = want.along[want.along.length - 1];
  const wantWords = [`Start: ${feetWords(heights[0])} ft`, `Highest: ${feetWords(heights[highestAt])} ft, ${want.along[highestAt].toFixed(1)} miles along`, `Lowest: ${feetWords(heights[lowestAt])} ft, ${want.along[lowestAt].toFixed(1)} miles along`, `Finish: ${feetWords(heights[heights.length - 1])} ft, ${total.toFixed(1)} miles along`];
  const words = wordsOf(beside, 'words').map((each) => each.text);
  check(`03-heights: its four lines are: ${wantWords.join(' / ')}`, words.join('\n') === wantWords.join('\n'), words.join(' / '));
  const body = (text: string, name: string): string => text.match(new RegExp(`fn ${name}\\([^)]*\\) \\{\\n([\\s\\S]*?)\\n\\}`))?.[1].replace(/^\s+/gm, '') ?? `no ${name}`;
  check("03-heights: its own feet and metresBetween are the kit's, line for line", body(source, 'feet') === body(kitSource, 'feet') && body(source, 'metresBetween') === body(kitSource, 'metresBetween'));
  check("the kit's milesAlong gives a number for every place, and its last is kit.miles()", said !== null && said.alongCount === route.length && near(said.alongLast, total, 1e-9) && near(total, routeMiles, 1e-9), `${said?.alongCount} numbers, the last ${said?.alongLast}`);
});
// The title: is it drawn at the size the kit asks for, or made smaller to fit?
const titles: Record<string, { 'width at a size of 100': number; 'the scale asked for': number; 'the scale that fits the room': number; 'made smaller': boolean; 'drawn at, in units': number }> = {};
for (const title of said?.titles ?? []) {
  const spots = layout(title.page);
  const asked = (spots.unit * titleUnits) / 100;
  const fits = spots.room / title.width;
  titles[title.name] = { 'width at a size of 100': title.width, 'the scale asked for': asked, 'the scale that fits the room': fits, 'made smaller': fits < asked, 'drawn at, in units': (Math.min(asked, fits) * 100) / spots.unit };
  note(`the title of '${title.name}': ${title.width.toFixed(1)} wide at a size of 100; ${fits < asked ? `too wide for a size of ${titleUnits} units, so it is drawn at ${titles[title.name]['drawn at, in units'].toFixed(2)} units` : `drawn at the ${titleUnits} units asked for`}`);
}
const smaller = Object.entries(titles).filter(([, title]) => title['made smaller']).map(([name]) => name);
check('of the three orders, only the third, "for the desk", has a title the kit makes smaller to fit', smaller.join(', ') === 'for the desk', `made smaller: ${smaller.join(', ') || 'none'}; the title is asked for at ${titleUnits} units`);
const everyTitleFitted = Object.values(titles).length > 0 && Object.values(titles).every((title) => title['made smaller']);
// How tall a letter is: the first outline of the ink layer is the title's first letter, a capital T.
let capitalShare = NaN;
attempt('the height of a capital', () => {
  const d = pathOf(drawings['05-prints main'].svg, 'ink');
  const tokens = d.slice(0, d.indexOf('z')).trim().split(/\s+/);
  let y = 0;
  let top = Infinity;
  let foot = -Infinity;
  for (let i = 0; i < tokens.length; ) {
    const command = tokens[i];
    if (command === 'M') y = Number(tokens[i + 2]);
    else if (command === 'm' || command === 'l') y += Number(tokens[i + 2]);
    else throw new Error(`the first letter's outline has a command this check can't follow: ${command}`);
    i += 3;
    top = Math.min(top, y);
    foot = Math.max(foot, y);
  }
  const first = titles['first light'];
  const size = first['drawn at, in units'] * layout(A3_PAGE).unit;
  capitalShare = (foot - top) / size;
  check('a capital letter is 0.7 of the font size its line is set at', near(capitalShare, 0.7, 0.005), `the T of the title is ${(foot - top).toFixed(3)} tall at a size of ${size.toFixed(3)}: ${capitalShare.toFixed(3)} of it`);
});
// Where the layout stops working: places down the page are shares of its height, and sizes are shares of its width.
let widestPaper = NaN;
{
  const labelUnits = Number(kitSource.match(/size: profile\.unit \* ([\d.]+),/)?.[1]);
  const labelLift = Number(kitSource.match(/profile\.labelsFoot - profile\.unit \* ([\d.]+)\)/)?.[1]);
  check('the kit says how large a label is set and how far over the foot of the labels it starts, each in units', labelUnits > 0 && labelLift >= 0, `${labelUnits} and ${labelLift}`);
  const collides = (page: Page): string[] => {
    const spots = layout(page);
    const out: string[] = [];
    // The tallest a title is drawn is the size asked for. A capital is 0.7 of that.
    if (spots.titleY - 0.7 * titleUnits * spots.unit < spots.strip.y + spots.strip.height) out.push("the title reaches up into the profile's strip");
    // A label as long as its room allows.
    if (spots.labelsFoot - spots.unit * labelLift - spots.labelsRoom < spots.frame.y + spots.frame.height) out.push("a label as long as its room reaches up into the frame of the walk");
    if (spots.credit.y < spots.lastLineY) out.push('the credit is drawn above the last line of lettering');
    return out;
  };
  const tablePapers = [...ordersText.matchAll(/- name: (.+)\n\s+width: ([\d.]+)\n\s+height: ([\d.]+)/g)].map((found) => ({ name: found[1], width: Number(found[2]), height: Number(found[3]) }));
  check("on each of the table's papers the title stays below the profile, the labels below the walk's frame and the credit below the lettering", tablePapers.length === 3 && tablePapers.every((paper) => collides(paper).length === 0), tablePapers.map((paper) => `${paper.name}: ${collides(paper).join('; ') || 'fine'}`).join(' | '));
  widestPaper = 0.2;
  while (widestPaper < 5 && collides({ width: widestPaper + 0.001, height: 1 }).length === 0) widestPaper += 0.001;
  note(`the layout holds for a paper up to ${widestPaper.toFixed(2)} times as wide as tall; the kit refuses a paper only when it is as wide as tall or wider. Between the two (${collides({ width: 0.97, height: 1 }).join('; ') || 'nothing'} at 0.97)`);
  if (labelGaps.length > 0) {
    const narrowest = Math.min(...labelGaps);
    const stripUnits = layout(A3_PAGE).strip.width / layout(A3_PAGE).unit;
    note(`the print's ${myLabels.length} labels stand ${labelGaps.map((gap) => gap.toFixed(1)).join(', ')} units apart; a label is ${(0.7 * labelUnits).toFixed(2)} units wide (a capital's height at ${labelUnits} units), so the nearest two (${narrowest.toFixed(1)} units) have ${(narrowest - 0.7 * labelUnits).toFixed(1)} units of air. On this walk a unit of the strip is ${((routeMiles / stripUnits) * kitMetresPerMile).toFixed(0)} m, so labels nearer than about ${((0.7 * labelUnits * routeMiles) / stripUnits).toFixed(2)} miles along the walk would touch`);
  }
}

// ── 8 ──
section('8. The messages');
const KIT = 'parts/poster.pathogen';
/** All that main.pathogen said, by case, and what it said after "assertion failed: ". */
const messages: Record<string, string> = {};
const asserted: Record<string, string> = {};
interface Case {
  label: string;
  /** Worked out when the case is run, so that a table this script can't change is one failure and not a crash. */
  edits: () => Edit[];
  /** A piece of the assert's line in the kit, and of the call's line in main.pathogen. */
  raisedBy: string;
  calledBy: string;
  /** The whole message, where it is made of numbers worked out here. Otherwise how it has to begin: its words are the kit's to choose, and the post's quotation is held to them below. */
  message?: string;
  begins?: string;
}
const paperColour = colourFields[0] ?? 'paper';
const A3_ROW = '  - name: A3\n    width: 297\n    height: 420\n';
const orderNames = [...(ordersText.split('\norders:\n')[1] ?? '').matchAll(/- name: (.+)\n/g)].map((found) => found[1]);
const cases: Case[] = [
  {
    label: "the Forest Service's file in main.pathogen",
    edits: () => [{ file: 'main.pathogen', from: OSM_IMPORT, to: USFS_IMPORT }],
    raisedBy: 'Is the file the whole walk?',
    calledBy: 'kit.mustAgree(',
    message: `the order prints 18 miles, and the file's ${short.length} places add up to ${shortMiles.toFixed(1)}: more than 5% apart. Is the file the whole walk?`,
  },
  {
    label: 'miles: "18"',
    edits: () => [firstOrderWith('miles', '"18"')],
    raisedBy: 'needs miles as a number',
    calledBy: 'kit.orderNamed(',
    begins: 'the order first light needs miles as a number with no quotes and no unit, such as 18.',
  },
  {
    label: `${paperColour}: #f4f1ea`,
    edits: () => [firstOrderWith(paperColour, '#f4f1ea')],
    raisedBy: 'needs a colour for',
    calledBy: 'kit.orderNamed(',
    begins: `the order first light needs a colour for ${paperColour}:`,
  },
  {
    label: `${paperColour}: A3, a paper's name where a colour goes`,
    edits: () => [firstOrderWith(paperColour, 'A3')],
    raisedBy: 'needs a colour for',
    calledBy: 'kit.orderNamed(',
    begins: `the order first light needs a colour for ${paperColour}:`,
  },
  {
    label: 'date: 2026, a year alone',
    edits: () => [firstOrderWith('date', '2026')],
    raisedBy: 'written as words',
    calledBy: 'kit.orderNamed(',
    begins: 'the order first light needs a date, written as words: put a number alone, such as a year, in quotes.',
  },
  {
    label: "an order the table doesn't have, 'first lite'",
    edits: () => [{ file: 'main.pathogen', from: NAMED, to: NAMED.replace('first light', 'first lite') }],
    raisedBy: 'is named ${name}',
    calledBy: 'kit.orderNamed(',
    message: `no order is named first lite: the table has [${orderNames.join(', ')}]`,
  },
  {
    label: 'a paper wider than it is tall: A3 as 420 by 297',
    edits: () => [{ file: 'data/orders.yaml', from: A3_ROW, to: '  - name: A3\n    width: 420\n    height: 297\n' }],
    raisedBy: 'The kit lays out an upright page',
    calledBy: 'kit.paperNamed(',
    begins: 'the paper A3 is 420 wide and 297 tall.',
  },
  {
    label: 'two orders named first light',
    edits: () => [{ file: 'data/orders.yaml', from: '  - name: after dark\n', to: '  - name: first light\n' }],
    raisedBy: 'rows are named',
    calledBy: 'kit.orderNamed(',
    message: '2 rows are named first light, and a name is for one order',
  },
  {
    label: 'an order with no date',
    edits: () => [firstOrderWith('date', null)],
    raisedBy: 'written as words',
    calledBy: 'kit.orderNamed(',
    begins: 'the order first light needs a date',
  },
];
cases.forEach((each, index) => {
  attempt(each.label, () => {
    const folder = copyOf(`message-${index + 1}`, { edits: each.edits() });
    const saidHere = refusal(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
    const kitLine = lineOf(kitSource, each.raisedBy, KIT);
    const mainLine = lineOf(mainSource, each.calledBy, 'main.pathogen');
    messages[each.label] = saidHere ?? '(compiled)';
    const shape = saidHere?.match(/^Error: (\S+) line (\d+), col \d+: assertion failed: ([\s\S]*)\n {2}called from (\S+) line (\d+)$/);
    if (shape) asserted[each.label] = shape[3];
    if (each.message !== undefined) check(`${each.label}: main.pathogen stops with "${each.message}"`, shape != null && shape[3] === each.message, saidHere ?? 'it compiled');
    else check(`${each.label}: main.pathogen stops with a message that begins "${each.begins}"`, shape != null && shape[3].startsWith(each.begins ?? ''), saidHere ?? 'it compiled');
    check(`${each.label}: raised on line ${kitLine} of ${KIT}, the line of that assert, and called from line ${mainLine} of main.pathogen, the line of ${each.calledBy.replace('(', '')}`, shape != null && shape[1] === KIT && Number(shape[2]) === kitLine && shape[4] === 'main.pathogen' && Number(shape[5]) === mainLine, saidHere ?? 'it compiled');
  });
});
// What the post quotes.
attempt("the post's quoted messages", () => {
  const fence = fencesOf('text').filter((text) => text.includes('assertion failed'));
  const first = cases[0];
  const want = [KIT, `Line ${lineOf(kitSource, first.raisedBy, KIT)}: assertion failed: ${first.message}`, `called from main.pathogen line ${lineOf(mainSource, first.calledBy, 'main.pathogen')}`];
  check("the post's ```text fence is that message as the error panel lays it out: the file, `Line N: assertion failed: ...`, `called from main.pathogen line N`", fence.length === 1 && fence[0] === want.join('\n'), fence.join('\n---\n'));
  const table = sectionOf('The table').replace(/\s+/g, ' ');
  const italics = [...table.matchAll(/\*([^*]+)\*/g)].map((found) => found[1]).filter((text) => /^(the order|the paper|no order|no paper) /.test(text));
  check(`"The table" quotes messages in italics (${italics.length} of them) and describes the one that lists the names`, italics.length >= 2 && table.includes('gets a message that lists the names it does have'), italics.join(' | '));
  const stoppedWith = Object.values(asserted);
  italics.forEach((quoted) => {
    const begun = stoppedWith.find((message) => message.startsWith(quoted));
    check(
      `the post's *${quoted}* is a whole message main.pathogen stops with, word for word`,
      stoppedWith.includes(quoted),
      stoppedWith.includes(quoted) ? '' : begun !== undefined ? `the post stops early. The compiler goes on: "${begun.slice(quoted.length)}"` : `none of the ${stoppedWith.length} cases run here stops with it`,
    );
  });
  check(`the post types the colour mistake as the table would have it: \`${paperColour}: #f4f1ea\``, table.includes(`\`${paperColour}: #f4f1ea\``));
  check(`the message for a name the table lacks lists the names it has: ${orderNames.join(', ')}`, orderNames.length === 3 && orderNames.every((name) => (asserted["an order the table doesn't have, 'first lite'"] ?? '').includes(name)));
});
// "A file with none gets no line": the walk's file with its credit taken out.
let noCreditNoLine = false;
attempt('a file that names no credit', () => {
  const folder = copyOf('no-credit');
  const file = join(folder, 'data', 'enchantments.geojson');
  const data = JSON.parse(read(file));
  delete data.features[0].properties.credit;
  delete data.features[0].properties.terms;
  writeFileSync(file, `${formatJsonValue(data)}\n`);
  const svg = compiled(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
  noCreditNoLine = wordsOf(svg, 'small').length === 0 && pathOf(svg, 'route') === pathOf(drawings['05-prints main'].svg, 'route');
  check('a walk whose file names no credit is drawn as before, with no line of small print', noCreditNoLine, `${wordsOf(svg, 'small').length} lines of small print`);
});

// The kit says of orderNamed: "a value that is missing or mistyped stops here, with a message that names it".
// What happens when each value the kit letters or looks up is left out of the first order. Held to the post in part 8.
const leftOut: Record<string, { outcome: string; named: boolean; byOrderNamed: boolean }> = {};
attempt('values left out of an order', () => {
  const orderLine = lineOf(mainSource, 'kit.orderNamed(', 'main.pathogen');
  for (const field of [...letteredFields, 'date', paperField]) {
    const folder = copyOf(`left-out-${field}`, { edits: [firstOrderWith(field, null)] });
    const saidHere = refusal(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
    let outcome = saidHere === null ? 'compiles' : `stops with: ${saidHere.replace(/\n\s*/g, ' / ')}`;
    if (saidHere === null && field === 'date') {
      // The lettering is outlines, so what it says is found by drawing the same order with the word typed in.
      const typed = copyOf('date-typed-null', { edits: [firstOrderWith('date', '"null"')] });
      const same = pathOf(read(join(folder, 'main.svg')), 'ink') === pathOf(compiled(join(typed, 'main.pathogen'), join(typed, 'main.svg')), 'ink');
      outcome = same ? 'compiles, and the print reads "18 miles · null" (the same outlines as an order with date: "null")' : 'compiles';
    }
    // "Names it": the program stops on an assert of the kit's, and the message has the value's name in it.
    leftOut[field] = { outcome, named: saidHere !== null && saidHere.includes('assertion failed') && saidHere.includes(field), byOrderNamed: saidHere !== null && saidHere.endsWith(`called from main.pathogen line ${orderLine}`) };
    note(`an order with no ${field}: ${outcome}`);
  }
});

// ── 9 ──
section('9. What the post shows of the files');
attempt("the post's listings", () => {
  const sources = [kitSource, mainSource, proofSource, read(join(samples, '01-line', 'main.pathogen')), lengthSource, read(join(samples, '03-heights', 'main.pathogen')), read(join(poster, 'main.pathogen'))];
  const lines = new Set(sources.flatMap((source) => source.split('\n').map((line) => line.trim())));
  const strays: string[] = [];
  for (const fence of fencesOf('pathogen')) {
    for (const line of fence.split('\n').map((each) => each.trim())) {
      if (line === '' || line === '// parts/poster.pathogen' || line === USFS_IMPORT) continue;
      if (!lines.has(line)) strays.push(line);
    }
  }
  check(`every line of the post's ${fencesOf('pathogen').length} Pathogen listings is a line of a sample (but the one import the post tells the reader to type)`, strays.length === 0, strays.slice(0, 5).join(' | '));
  const json = fencesOf('json');
  const shown = json.length === 1 ? JSON.parse(json[0]) : null;
  check(
    "the post's GeoJSON listing is the file with its places cut to the first three and its named places to one: the same properties word for word, the same three places with their heights, and one of the file's own Points",
    shown !== null &&
      shown.features.length === 2 &&
      JSON.stringify(shown.features[0].properties) === JSON.stringify(osmData.features[0].properties) &&
      JSON.stringify(shown.features[0].geometry.coordinates) === JSON.stringify(route.slice(0, 3)) &&
      shown.features[0].geometry.type === 'LineString' &&
      osmData.features.slice(1).some((feature: unknown) => JSON.stringify(feature) === JSON.stringify(shown.features[1])),
  );
  const yaml = fencesOf('yaml');
  check("the post's YAML listing is orders.yaml down to the end of its first order, line for line", yaml.length === 1 && ordersText.startsWith(`${yaml[0]}\n`) && ordersText.slice(yaml[0].length + 1).startsWith('\n  - name: after dark'));
  check('each sample the post embeds is there with its drawing', [...post.matchAll(/<mini-workspace src="([^"]+)"/g)].every((found) => existsSync(join(root, 'website', 'blog', found[1])) && existsSync(join(root, 'website', 'blog', found[1].replace(/\.pathogen$/, '.svg')))));
});

section('9. Every number the post states');
const A4 = { width: 210, height: 297 };
const A3 = { width: 297, height: 420 };
const POSTER = { width: 18 * 25.4, height: 24 * 25.4 };
const papers = [...ordersText.matchAll(/- name: (.+)\n\s+width: ([\d.]+)\n\s+height: ([\d.]+)/g)].map((found) => ({ name: found[1], width: Number(found[2]), height: Number(found[3]) }));
const degree = (2 * Math.PI * 6371000) / 360;
const pct = (share: number, places = 1): string => `${(share * 100).toFixed(places)}%`;
const cutShare = (joinedMetres - routeMetres) / joinedMetres;
const styles = [...(kitSource.match(/export fn look[\s\S]*?\n}\n/)?.[0] ?? '').matchAll(/^ {4}(\w+): #\{$/gm)].length;
const letterings = (kitSource.match(/export fn titleBlock[\s\S]*?\n}\n/)?.[0] ?? '').split('lettering(').length - 1;
const orderCount = (ordersText.split('\norders:\n')[1] ?? '').split('- name:').length - 1;

const kitLineOfMustAgree = lineOf(kitSource, 'Is the file the whole walk?', KIT);
const mainLineOfMustAgree = lineOf(mainSource, 'kit.mustAgree(', 'main.pathogen');
const num = (text: string): number => Number(text.replaceAll(',', ''));
/** A count the post writes as a word. */
const count = (word: string): number => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].indexOf(word.toLowerCase());
const orderBlock = (name: string): string => ordersText.match(new RegExp(`- name: ${name}\\n(?: {4}.+\\n)+`))?.[0] ?? '';
const fills = (name: string): string => drawings[name]?.fitted.fills ?? '?';

// The file.
claimBy(/With its (\d+) places cut to three/, () => `${route.length} places in the file`, (m) => num(m[1]) === route.length);
claimBy(/this walk is (\d+)\s+separate pieces of path/, () => `${ways.length} entries in the saved list, ${differentWays} different ways (${twice.length} are listed twice)`, (m) => num(m[1]) === differentWays, twice.length > 0 ? `The walk leaves ${twice.length} ways and comes back to each, so each is in the list twice.` : '');
claimBy(/separate pieces of path, ([^.]*)\./, () => `${differentWays - unnamed.length} ways have one of the four names; ${unnamed.length} have no name`, (m) => unnamed.length === 0 || /no name|unnamed|informal|all but|most|nearly/.test(m[1]), unnamed.length > 0 ? `The line follows ${unnamed.length} paths with no name (${sum(detours.map((detour) => detour.metres)).toFixed(0)} m in all, tagged informal=yes), where the shortest-path search found them ${shortcutSaves.toFixed(0)} m shorter than the named trail.` : '');
claim('dropped every place that lay within about 5 metres of the line drawn without it', 'the furthest dropped place is 5.00 m from the stretch that replaced it before the kept places are rounded, and 5.35 m after (part 2)', results.some((each) => each.part.startsWith('2.') && each.name.startsWith('before the kept places are rounded') && each.ok));
claimBy(/That left (\d+) of ([\d,]+)\./, () => `${route.length} of ${joined.length}`, (m) => num(m[1]) === route.length && num(m[2]) === joined.length);
claimBy(/"changes": "(\d+) ways joined into one line and cut from (\d+) points to (\d+)\. Taken ([\d-]+)\."/, () => `the file's own: "${osmData.features[0].properties.changes}"; ${differentWays} different ways, ${joined.length} places, ${route.length} kept, taken ${saved.timestamp_osm_base}`, (m) => m[0] === `"changes": "${osmData.features[0].properties.changes}"` && num(m[1]) === differentWays && num(m[2]) === joined.length && num(m[3]) === route.length && m[4] === saved.timestamp_osm_base.slice(0, 10), 'The listing has to be the file, word for word, and its count of ways the number of different ways. The date is the day in UTC.');

// The page.
claim('At 47.5 degrees north, `narrow` is 0.68.', `cos 47.5° = ${Math.cos(47.5 * RAD).toFixed(4)}; this walk's narrow = ${narrowHere.toFixed(4)} (the middle of its box is ${((box.south + box.north) / 2).toFixed(3)}° north)`, Math.cos(47.5 * RAD).toFixed(2) === '0.68' && narrowHere.toFixed(2) === '0.68');
claimBy(/In this frame the walk's (height|width) is what fills it, so the program centres it from (left to right|top to bottom)/, () => `01-line: the ${fills('01-line')} fills its frame (the walk is ${(drawings['01-line']?.fitted.across / drawings['01-line']?.fitted.down).toFixed(3)} times as wide as tall, the frame ${(300 / 210).toFixed(3)} times)`, (m) => m[1] === fills('01-line') && (m[1] === 'height') === (m[2] === 'left to right'));
claimBy(/In a narrower frame its (width|height) would, and the same lines would centre it (up and down|from left to right)/, () => `a frame less than ${(drawings['01-line']?.fitted.across / drawings['01-line']?.fitted.down).toFixed(3)} times as wide as tall would be filled by the walk's width (the port of fit(), in a frame of 100 by 100: ${fit(route, { x: 0, y: 0, width: 100, height: 100 }).fills})`, (m) => m[1] === 'width' && m[2] === 'up and down' && fit(route, { x: 0, y: 0, width: 100, height: 100 }).fills === 'width', `No drawing of the post has such a frame: in all five the height fills (01-line ${fills('01-line')}, 02-length ${fills('02-length')}, 04-poster ${fills('04-poster')}, 05-prints main ${fills('05-prints main')}, proof ${fills('05-prints proof')}).`);
claim('mean radius, 6,371 km', 'the kit works from it', true, 'This script and build-data.ts use 6,371,008.8 m for the haversine length: 1.4 parts in a million more.');
claim('times two pi, over 360, which is 111,195 metres', `2π × 6,371,000 / 360 = ${degree.toFixed(1)}`, Math.round(degree) === 111195 && kitMetresPerDegree === 111195);
claim('let miles = metres / 1609.344;', 'a mile is 1,609.344 m exactly', kitMetresPerMile === 1609.344);

// The length.
claimBy(/The answer is ([\d.]+) miles/, () => `${routeMiles.toFixed(4)} by the kit's formula`, (m) => m[1] === routeMiles.toFixed(1));
claim('gives as 18.0 miles one way', 'sources.md quotes the page: "18.0 miles, one-way"', /18\.0 miles, one-way/.test(read(join(here, 'sources.md'))), 'Not checked against the page here: nothing is fetched.');
claimBy(/\| OpenStreetMap's line, all ([\d,]+) places \| ([\d.]+) \|/, () => `${joined.length} places, ${miles(joinedMetres).toFixed(4)} miles (haversine)`, (m) => num(m[1]) === joined.length && m[2] === miles(joinedMetres).toFixed(2), `On the WGS84 ellipsoid: ${miles(joinedOnEllipsoid).toFixed(2)}. The second decimal depends on taking the Earth as a sphere.`);
claimBy(/\| The file in this post, (\d+) places \| ([\d.]+) \|/, () => `${route.length} places, ${miles(routeMetres).toFixed(4)} (haversine), ${routeMiles.toFixed(4)} (the kit)`, (m) => num(m[1]) === route.length && m[2] === miles(routeMetres).toFixed(2) && m[2] === routeMiles.toFixed(2), `On the WGS84 ellipsoid: ${lengths.osm.ellipsoid.toFixed(2)}.`);
claimBy(/the file is (\d+) percent shorter than\s+the line it was cut from/, () => pct(cutShare, 2), (m) => m[1] === (cutShare * 100).toFixed(0));
claim("`toFixed(miles, 1)` is `'17.6'`", `'${routeMiles.toFixed(1)}'`, routeMiles.toFixed(1) === '17.6');
claim('`[-120.82077, 47.52779]` reads *47.5278° N, 120.8208° W*', `the file's first place is ${JSON.stringify(route[0])}, and reads ${coordinates(route[0])}`, JSON.stringify(route[0].slice(0, 2)) === '[-120.82077,47.52779]' && coordinates(route[0]) === '47.5278° N, 120.8208° W');
claim('Four decimals of a degree is about eleven metres', `${(degree / 10000).toFixed(2)} m of latitude; ${((degree / 10000) * narrowHere).toFixed(2)} m of longitude here`, Math.round(degree / 10000) === 11);

// The heights.
const sourcesText = read(join(here, 'sources.md'));
const lakesLabelled = myLabels.filter((label) => pointFeatures.some((feature) => feature.properties.name === label.name && feature.properties.kind === 'water')).length;
claimBy(/With its (\d+) places cut to three, and its (\w+) named places cut to one/, () => `${route.length} places and ${namedPoints.length} named Points in the file`, (m) => num(m[1]) === route.length && count(m[2]) === namedPoints.length);
claimBy(/This walk starts at ([\d,]*\d) feet, tops out at ([\d,]*\d) and ends at ([\d,]*\d)/, () => `${heights[0]} m, ${heights[highestAt]} m and ${heights[heights.length - 1]} m: ${feetWords(heights[0])}, ${feetWords(heights[highestAt])} and ${feetWords(heights[heights.length - 1])} ft`, (m) => m[1] === feetWords(heights[0]) && m[2] === feetWords(heights[highestAt]) && m[3] === feetWords(heights[heights.length - 1]), `Its lowest place is not its end: ${feetWords(heights[lowestAt])} ft at place ${lowestAt}, ${heights.length - 1 - lowestAt} places before the finish, where the walk comes up ${heights[heights.length - 1] - heights[lowestAt]} m.`);
claim('A foot is 0.3048 of a metre', "exact, and what the kit's feet() divides by", kitSource.includes('let whole = round(metres / 0.3048);'));
claim('so that the lowest place sits a fifth of the way up the strip', 'base is a quarter of the range under the lowest place, so the lowest is 1/4 over 5/4 of the way up: 0.2 (held to each drawing in part 7)', kitSource.includes('let base = lowest - (highest - lowest) / 4;'));
claimBy(/gives the hike's highest point as ([\d,]*\d) feet/, () => 'sources.md quotes the page: highest point 7,800 feet', (m) => sourcesText.includes(`highest point ${m[1]} feet`), 'Not checked against the page here: nothing is fetched.');
claimBy(/The file's highest place is at ([\d,]*\d)\./, () => `${heights[highestAt]} m, ${feetWords(heights[highestAt])} ft, at place ${highestAt}`, (m) => m[1] === feetWords(heights[highestAt]), `Over all ${answers.length} places the Survey's highest answer is ${Math.max(...answers).toFixed(1)} m, ${feetWords(Math.max(...answers))} ft.`);
claimBy(/Once the walk is (\d+) metres below that place/, () => `labelled() asks ${turnsName}() for ${turnsLeast} m`, (m) => num(m[1]) === turnsLeast);
claimBy(/Here the top is at ([\d,]*\d) metres, and when the walk is down to ([\d,]*\d) the kit knows/, () => `the highest place is ${heights[highestAt]} m; ${turnsLeast} m under it is ${heights[highestAt] - turnsLeast}`, (m) => num(m[1]) === heights[highestAt] && num(m[2]) === heights[highestAt] - turnsLeast);
claimBy(/For this walk the list is (\w+) places: the start, one high point and the finish/, () => `at ${turnsLeast} m: places ${turnsBySides(heights, turnsLeast).join(', ')}`, (m) => count(m[1]) === turnsBySides(heights, turnsLeast).length && JSON.stringify(turnsBySides(heights, turnsLeast)) === JSON.stringify([0, highestAt, heights.length - 1]));
{
  const pass = namedPoints.find((point) => point.name === 'Aasgard Pass');
  const byThePass = pass ? nearestPlace(pass.at) : -1;
  claimBy(/The high point is about a hundred metres from the pass, and the walk's place nearest the pass itself is (\d+) metres lower/, () => (pass ? `the highest place is ${haversine(route[highestAt], pass.at).toFixed(0)} m from the pass; place ${byThePass}, nearest the pass, is ${heights[byThePass]} m, ${heights[highestAt] - heights[byThePass]} m lower` : 'the file has no Aasgard Pass'), (m) => pass !== undefined && Math.abs(haversine(route[highestAt], pass.at) - 100) < 25 && num(m[1]) === heights[highestAt] - heights[byThePass]);
}
{
  const lakes = myLabels.filter((label) => pointFeatures.some((feature) => feature.properties.name === label.name && feature.properties.kind === 'water'));
  claim(
    "A lake's label gives the height of the path where it passes nearest, which is above the water",
    lakes.map((label) => `${label.name}: the walk ${heights[label.index]} m, the water ${middleOf(label.name).height} m in OpenStreetMap (${inFeet(heights[label.index]) - inFeet(middleOf(label.name).height)} ft over)`).join('; '),
    lakes.length === 4 && lakes.every((label) => heights[label.index] > middleOf(label.name).height),
    'By 7 to 10 ft at three of them, and by more than a hundred at Lake Viviane.',
  );
}
claimBy(/so a figure in feet can be a foot or two out/, () => `half a metre is ${(0.5 / 0.3048).toFixed(2)} ft`, () => offItsAnswer.every((off) => off <= 0.5));
{
  const spots = layout(A3_PAGE);
  const labelUnits = Number(kitSource.match(/size: profile\.unit \* ([\d.]+),/)?.[1]);
  const touchWithin = ((0.7 * labelUnits * spots.unit) / spots.strip.width) * routeMiles;
  claimBy(/here, labels less than a third of a mile apart along the walk would overlap/, () => `a label is ${(0.7 * labelUnits).toFixed(2)} units wide and the strip ${(spots.strip.width / spots.unit).toFixed(0)}: two labels touch when nearer than ${touchWithin.toFixed(2)} miles along this walk`, () => touchWithin > 0.25 && touchWithin < 0.36, `That is ${((0.7 * labelUnits * spots.unit * 100) / spots.strip.width).toFixed(1)}% of a walk's length whatever the length: a third of a mile is this walk's number, and a walk of 100 miles would need ${(((0.7 * labelUnits * spots.unit) / spots.strip.width) * 100).toFixed(1)}.`);
  const wanted = myLabels.map((label) => `"${feetWords(heights[label.index])} FT ${label.name.toUpperCase()}"`);
  claimBy(/seven small labels standing upright over it, each on a thin dashed line: ([^\]]*?) Under the profile/, () => wanted.join(', '), (m) => wanted.every((each) => m[1].includes(each)) && (m[1].match(/"/g) ?? []).length === wanted.length * 2, "In the first screenshot's description.");
  claimBy(/rises to one peak a third of the way along/, () => `the highest place is ${(100 * (profileIn(spots.strip).along[highestAt] / routeMiles)).toFixed(0)}% of the way along`, () => Math.abs(profileIn(spots.strip).along[highestAt] / routeMiles - 1 / 3) < 0.05);
}
claimBy(/A high or low point within (\d+) metres of that place takes the name/, () => `the kit: \`apart < ${nameWithin} && nearest.name == ''\`, measured from the turn to the walk's place nearest the named place`, (m) => num(m[1]) === nameWithin);
claimBy(/and so is one more than a kilometre from the walk/, () => `the kit: \`offTheWalk <= ${offTheWalkAtMost}\``, () => offTheWalkAtMost === 1000);
claimBy(/a dip or a bump of less than (\d+) metres beside either end isn't/, () => `the kit pushes nothing before its first move of ${turnsLeast} m, and this script's rule with the same asked of both ends agrees with it on the walk and on the made-up lists (part 6)`, (m) => num(m[1]) === turnsLeast && !AT_THE_START_ANY_SIZE && results.some((each) => each.name.startsWith('and on') && each.name.includes('lists of heights made up here') && each.ok));
claimBy(/The kit keeps two labels (\d+) metres apart on the ground/, () => `a named place gets a label of its own only when the label nearest it is ${nameWithin} m off or more, walk to walk`, (m) => num(m[1]) === nameWithin, 'True of a named place against every label before it. Two high or low points are not held apart from each other.');
claimBy(/a walk that climbs is longer on the ground than on the map: this one by ([\d.]+) percent/, () => `${slopedMiles.toFixed(3)} miles with each step's rise counted, ${percentLonger.toFixed(2)}% more than ${routeMiles.toFixed(3)}`, (m) => m[1] === percentLonger.toFixed(1));
claim('two rows with one name are refused', messages['two orders named first light'] ?? 'not run', (asserted['two orders named first light'] ?? '').startsWith('2 rows are named first light'));
claimBy(/(\w+) are in this file, and a file with none gets (\w+) labels and no names but Start and Finish/, () => `${namedPoints.length} named Points; with none, ${turnsAt60.length} labels: Start, one with no name, Finish`, (m) => count(m[1]) === namedPoints.length && count(m[2]) === turnsAt60.length);
claimBy(/with (\w+) labels: its two ends, its high point, and (\w+) lakes it passes/, () => `${myLabels.length} labels: ${myLabels.map((label) => label.name).join(', ')}; ${lakesLabelled} of them waters`, (m) => count(m[1]) === myLabels.length && count(m[2]) === lakesLabelled && myLabels.length === 3 + lakesLabelled);

// The kit.
claim('The same layout is right on A4 and on a poster more than four times its area', `18 by 24 in is ${((POSTER.width * POSTER.height) / (A4.width * A4.height)).toFixed(2)} times A4's area`, (POSTER.width * POSTER.height) / (A4.width * A4.height) > 4);
claim("`unit` is a hundredth of the page's width", 'let unit = page.width / 100;', kitSource.includes('let unit = page.width / 100;'));
claimBy(/The listing shows two of the (\w+) styles/, () => `${styles} styles in look()`, (m) => count(m[1]) === styles);
claim('`titleBlock` calls `lettering` four times', `${letterings} calls`, letterings === 4);
claim('In this font the capital letters come out shorter than that number', `a capital is ${capitalShare.toFixed(2)} of the font size (measured on the title's T)`, capitalShare < 0.99);
claim('with a title long enough that the kit makes it smaller to fit', Object.entries(titles).map(([name, title]) => `${name}: drawn at ${title['drawn at, in units'].toFixed(2)} units of the ${titleUnits} asked for`).join('; '), titles['for the desk']?.['made smaller'] === true, everyTitleFitted ? `True, and true of the other two orders as well: "The Enchantments" is made smaller to fit on every paper, so no print shows a title at the ${titleUnits} units titleBlock asks for.` : '');

// The table.
claim('This is the file with one of its three orders', `${orderCount} orders in orders.yaml`, orderCount === 3);
claim('[A3 is 297 by 420 mm]', JSON.stringify(papers.find((paper) => paper.name === 'A3')), papers.some((paper) => paper.name === 'A3' && paper.width === A3.width && paper.height === A3.height) && papers.some((paper) => paper.name === 'A4' && paper.width === A4.width && paper.height === A4.height));
claim('by 24 inches is 457.2 by 609.6', `18 × 25.4 = ${POSTER.width.toFixed(1)}, 24 × 25.4 = ${POSTER.height.toFixed(1)}`, papers.some((paper) => paper.name === '18 x 24 in' && near(paper.width, POSTER.width, 1e-9) && near(paper.height, POSTER.height, 1e-9)));
const elsewhere = Object.entries(leftOut).filter(([, each]) => each.named && !each.byOrderNamed).map(([field]) => field);
claimBy(
  /The kit's `orderNamed` finds a row by its name and checks (?:every value the kit works from|what the kit works from)/,
  () => Object.entries(leftOut).map(([field, each]) => `no ${field}: ${each.outcome}`).join(' | '),
  () => Object.keys(leftOut).length === 4 && Object.values(leftOut).every((each) => each.named),
  `Each of ${Object.keys(leftOut).join(', ')} was left out of the first order in turn; miles and the colours are in part 7.${elsewhere.length > 0 ? ` An order with no ${elsewhere.join(' or ')} is stopped a line later, by paperNamed and not by orderNamed, with "no paper is named null".` : ''}`,
);
claimBy(/a paper wider than it is tall(?: is refused)?/, () => messages['a paper wider than it is tall: A3 as 420 by 297'] ?? 'not run', () => (messages['a paper wider than it is tall: A3 as 420 by 297'] ?? '').includes('The kit lays out an upright page') && prose.includes('refused'), `A square is refused too. The layout itself holds up to ${widestPaper.toFixed(2)} times as wide as tall, so every paper the kit accepts is inside it.`);
claimBy(/name it in an order's `(\w+)`/, () => `the order's value that names its paper is \`${paperField}\``, (m) => m[1] === paperField);
claim('`for the desk` is a third: A4, black on white', orderBlock('for the desk').replace(/\s+/g, ' '), /: A4\n/.test(orderBlock('for the desk')) && orderBlock('for the desk').includes('"#ffffff"') && orderBlock('for the desk').includes('ink: "#111827"'), 'The ink is #111827, a blue-black.');
claim('the same walk in white on dark blue, on 18 by 24 inches', orderBlock('after dark').replace(/\s+/g, ' '), /: 18 x 24 in\n/.test(orderBlock('after dark')) && orderBlock('after dark').includes('"#14213d"') && orderBlock('after dark').includes('ink: "#f1f5f9"'));
claim('a file with none gets no line', 'the walk compiled from a copy of its file with no credit and no terms: no line of small print', noCreditNoLine);

// The print and the check.
claim('so the drawing is 297 wide and 420 tall', `viewBox ${viewBoxOf(drawings['05-prints main']?.svg ?? '')}`, viewBoxOf(drawings['05-prints main']?.svg ?? '') === '0 0 297 420');
claimBy(/The file's places add up to ([\d.]+), which is ([\d.]+) percent less, and the kit allows (\d+)\./, () => `${routeMiles.toFixed(3)} is ${pct(routeApart, 2)} less than 18; allowed ${pct(kitAllowed, 0)}`, (m) => m[1] === routeMiles.toFixed(2) && m[2] === (routeApart * 100).toFixed(1) && num(m[3]) === kitAllowed * 100);
claimBy(/Line (\d+): assertion failed: the order prints 18 miles, and the file's (\d+) places add up to ([\d.]+): more than (\d+)% apart\./, () => `line ${kitLineOfMustAgree}; ${short.length} places; ${shortMiles.toFixed(3)} miles, ${pct(shortApart)} from 18`, (m) => num(m[1]) === kitLineOfMustAgree && num(m[2]) === short.length && m[3] === shortMiles.toFixed(1) && num(m[4]) === kitAllowed * 100 && shortApart > kitAllowed);
claimBy(/called from main\.pathogen line (\d+)/, () => `kit.mustAgree is on line ${mainLineOfMustAgree}`, (m) => num(m[1]) === mainLineOfMustAgree);
claimBy(/an orange line for every step longer than (\d+) metres/, () => proofSource.match(/let far = \d+;/)?.[0] ?? 'no `far`', (m) => proofSource.includes(`let far = ${m[1]};`));
claimBy(/the longest step is (\d+)\s+metres and no line is orange/, () => `${kitLongest.toFixed(1)} m by the kit, ${Math.max(...routeSteps).toFixed(1)} m by haversine`, (m) => m[1] === kitLongest.toFixed(0) && kitLongest < 500);
claimBy(/"(\d+ places add up to [\d.]+ miles\. The order prints 18 miles: [\d.]+% apart, and \d+% is allowed\. The longest step is \d+ m\. Steps longer than \d+ m: \d+\.)"/, () => usfsProofWords.join(' '), (m) => m[1] === usfsProofWords.join(' '), "In the second screenshot's description: the words proof.pathogen draws for the Forest Service's file.");
claimBy(/one step of ([\d,]+) metres/, () => `${ordered[0].toFixed(1)} m (haversine), ${Math.max(...stepsOf(short, kitMetres)).toFixed(1)} m (the kit)`, (m) => num(m[1]) === Math.round(ordered[0]) && num(m[1]) === Math.round(Math.max(...stepsOf(short, kitMetres))));
claimBy(/OpenStreetMap has it as ([\d.]+) miles\s+of path/, () => `${osmOverTheGap.toFixed(3)} miles of the joined line between the places nearest the two ends of the jump (facts.json: ${facts.forestService.milesOpenStreetMapHasAcrossTheJump})`, (m) => m[1] === osmOverTheGap.toFixed(1));
claim("The Forest Service's line also stops about a mile short of the Snow Lakes trailhead", `${osmLastStretch.toFixed(3)} miles of OpenStreetMap's line from the place nearest the Forest Service's last to the trailhead (facts.json: ${facts.forestService.milesShortOfTheSnowLakesTrailhead}); the Forest Service publishes the trail from its mile ${snow.properties.bmp}`, osmLastStretch > 0.75 && osmLastStretch < 1.25);
claimBy(/The file's ([\d.]+) miles counts that straight step, which is about ([\d.]+)\s+miles long/, () => `${shortMiles.toFixed(3)} miles in all; the step is ${miles(ordered[0]).toFixed(3)} miles`, (m) => m[1] === shortMiles.toFixed(1) && m[2] === miles(ordered[0]).toFixed(1));
claimBy(/The three trails by themselves, before any place was cut,\s+come to ([\d.]+)\./, () => `${sum(rebuiltMiles).toFixed(3)} as the Forest Service sent them (${shortTrailMiles.toFixed(3)} in the file, cut to ${short.length} places)`, (m) => m[1] === sum(rebuiltMiles).toFixed(1));

// The PDF.
const pdfFile = join(here, 'enchantments--main.pdf');
const pdfBox = (name: string): number[] | null => {
  if (!existsSync(pdfFile)) return null;
  const found = readFileSync(pdfFile, 'latin1').match(new RegExp(`/${name}\\s*\\[\\s*([-\\d.\\s]+)\\]`));
  return found ? found[1].trim().split(/\s+/).map((value) => (Number(value) * 25.4) / 72) : null;
};
const mediaBox = pdfBox('MediaBox');
const pdfPage = mediaBox ? [mediaBox[2] - mediaBox[0], mediaBox[3] - mediaBox[1]] : null;
claimBy(
  /Unticked, the PDF's page is (\d+) by (\d+) mm\s+exactly\. Ticked, it is ([\d.]+) by ([\d.]+) mm: the print, and about (\d+) mm on\s+every side/,
  (m) => `the saved enchantments--main.pdf has a page of ${pdfPage ? pdfPage.map((value) => value.toFixed(2)).join(' by ') : '?'} mm (its MediaBox); ${m[3]} − ${m[1]} and ${m[4]} − ${m[2]} are each twice ${((num(m[3]) - num(m[1])) / 2).toFixed(2)}`,
  (m) => num(m[1]) === A3.width && num(m[2]) === A3.height && near(num(m[3]) - num(m[1]), num(m[4]) - num(m[2]), 0.05) && Math.round((num(m[3]) - num(m[1])) / 2) === num(m[5]) && pdfPage !== null && ((near(pdfPage[0], num(m[1]), 0.05) && near(pdfPage[1], num(m[2]), 0.05)) || (near(pdfPage[0], num(m[3]), 0.05) && near(pdfPage[1], num(m[4]), 0.05))),
  'Only the one saved PDF is measured here, by its MediaBox: whichever of the two it is, the other is taken on trust.',
);
claimBy(/([\d.]+) in the field\s+marked \*\*w\*\*\. The height follows, ([\d.]+),/, () => `${A3.width / 10} and ${A3.height / 10} cm`, (m) => num(m[1]) === A3.width / 10 && num(m[2]) === A3.height / 10);
claim('Artwork 297 × 420 units prints at 29.7 × 42 cm', 'A3 in millimetres and in centimetres', A3.width === 297 && A3.height === 420);
claimBy(/For the order on 18 by 24 inches,\s+set Units to inches and type (\d+)/, () => `457.2 mm is ${(POSTER.width / 25.4).toFixed(1)} inches`, (m) => num(m[1]) === POSTER.width / 25.4);

// The rest.
claim('The kit divides metres by 1,609.344 for miles and by 0.3048 for feet', 'return total / metresPerMile; and round(metres / 0.3048)', kitSource.includes('return total / metresPerMile;') && kitMetresPerMile === 1609.344 && kitSource.includes('round(metres / 0.3048)'));
claim('A length of 1 in a drawing is a millimetre,** by agreement, as in the last three posts', 'parts 5, 6 and 7 each say millimetre', ['a-box-that-fits-its-plywood', 'a-carton-from-three-numbers', 'a-crease-pattern-that-checks-itself'].every((slug) => /millimetre/i.test(read(join(root, 'website', 'blog', `${slug}.md`)))));
claim('That is the eighth craft', `${[...post.matchAll(/^> \d\. /gm)].length} posts in the series list; seriesPart ${post.match(/seriesPart: (\d+)/)?.[1]}`, [...post.matchAll(/^> \d\. /gm)].length === 8 && post.match(/seriesPart: (\d+)/)?.[1] === '8');
claim('a table, two files of the same walk, a font and two programs', readFileSync(join(prints, 'pathogen.json'), 'utf8').replace(/\s+/g, ' '), JSON.stringify(JSON.parse(read(join(prints, 'pathogen.json'))).entryPoints) === '["main.pathogen","proof.pathogen"]');

const wide = (text: string, width: number): string => (text.length > width ? `${text.slice(0, width - 1)}…` : text.padEnd(width));
for (const each of claims) {
  check(`the post: "${each.says}"`, each.holds, `${each.worked}${each.remark ? `. ${each.remark}` : ''}`);
}
console.log('\nThe table (what the post says | worked out here | true?):');
for (const each of claims) console.log(`  ${wide(each.says, 70)} | ${wide(each.worked, 90)} | ${each.holds ? 'yes' : 'NO'}`);

// ── The end ──
const worked = {
  'how these were worked out': 'By check-route.ts, which imports nothing from build-data.ts: the ways chained by shared nodes, lengths by the haversine formula (mean radius 6,371,008.8 m), by the angle between vectors, by the kit\'s flat formula ported to TypeScript and by the kit itself compiled by the command line.',
  osm: {
    'entries in the saved list': ways.length,
    'different ways': differentWays,
    'ways listed twice': twice,
    'ways with no name': unnamed.map((i) => ways[i].id),
    'the stretches on ways with no name': detours,
    'metres the ways with no name save': Number(shortcutSaves.toFixed(1)),
    'places as sent': joined.length,
    'miles as sent, haversine': miles(joinedMetres),
    'miles as sent, on the WGS84 ellipsoid': miles(joinedOnEllipsoid),
    'places in the file': route.length,
    'miles of the file': lengths.osm,
    'share lost to the cut': cutShare,
    'share apart from 18 miles': routeApart,
    'longest step, metres, by the kit': kitLongest,
    narrow: narrowHere,
  },
  forestService: {
    'miles as sent, by piece': rebuiltMiles,
    "the Forest Service's own segment_length, Stuart Lake (whole), Colchuck Lake, Snow Lakes": [published.stuart, published.colchuck, published.snow],
    'places in the file': short.length,
    'miles of the file, with the jump': lengths.usfs,
    'miles of the file, the jump left out': shortTrailMiles,
    'the jump, metres': ordered[0],
    'the next longest step, metres': ordered[1],
    'share apart from 18 miles': shortApart,
    "miles of OpenStreetMap's line across the gap": osmOverTheGap,
    "miles of OpenStreetMap's line from where the Forest Service's stops to the trailhead": osmLastStretch,
  },
  'which side of its frame the walk fills, by drawing': Object.fromEntries(Object.entries(drawings).map(([name, drawing]) => [name, drawing.fitted.fills])),
  titles,
  'what main.pathogen stops with': messages,
};
writeFileSync(join(here, 'check-route-results.json'), `${JSON.stringify({ passed, failed, checks: results, 'every number the post states': claims, worked }, null, 2)}\n`);
console.log(`\n${passed} of ${passed + failed} checks pass`);
if (failed > 0) {
  console.log('\nThe checks that fail:');
  for (const each of results.filter((result) => !result.ok)) console.log(`  [${each.part}] ${each.name}\n      ${each.detail}`);
  process.exitCode = 1;
}
