// Checks the carton post's samples by working each thing out a second way.
//
//   npx tsx project-docs/modules-articles/b6/check-carton.ts
//   npx tsx project-docs/modules-articles/b6/check-carton.ts --all
//
// No board was cut or folded. What can be checked without a box plant is the
// arithmetic, and that is what this does:
//
//   1. THE TABLE is read here, by a small reader of this script's own, not by
//      the kit: each board's caliper and its two allowances, the joint, the slot.
//   2. THE BLANK AS A REGION. The kit walks round the outline, stepping into
//      each slot. This script never walks: it lays the blank out as rectangles
//      (the body, eight flaps) and one trapezoid (the glue flap), from running
//      sums of its own, and asks the compiled cut line to be the outline of
//      exactly that region: the same corners, the same area, the same bounding
//      box, and no cell of a grid in one and not the other.
//   3. THE CREASES are read back as segments: four upright, eight level, each
//      where the running sums put it, each end on the cut line or on another
//      crease, none overlapping a cut, none outside the board.
//   4. THE BOX FOLDED UP, by arithmetic: walls one caliper thick, each crease
//      on the middle of the board. What the room inside comes out as.
//   5. THE PAGE and 6. THE LETTERING, against the same arithmetic.
//
//   7. THE SECTION, the project's third program: a top corner of the closed box
//      drawn large. Its board, its creases and its dotted line are each worked
//      out here from the table's row and the program's own constants, and the
//      dotted line's corner is measured against the board's faces.
//
// Cases: the two programs as published, and every board in the table against
// six insides. Then the three one-file drawings, each against the constants at
// the top of its own file. Then the section as published, and again with each
// other row of the table named in a scratch copy. Then two things the kit
// refuses.
//
// The numbers the post states are written to facts.json, beside this file.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const post = join(root, 'website', 'blog', 'samples', 'post69');
const published = join(post, '04-carton');
// --project points the check at a changed copy of the kit, to see it fail.
let project = published;
let scratch = join(root, 'tmp', 'b6', 'check');

type Point = [number, number];
type Rect = [x0: number, y0: number, x1: number, y1: number];
interface Sub {
  points: Point[];
  closed: boolean;
}
type Segment = [Point, Point];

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

const near = (a: number, b: number, by = 1e-6): boolean => Math.abs(a - b) <= by;
const samePoint = (p: Point, q: Point, by = 1e-6): boolean => near(p[0], q[0], by) && near(p[1], q[1], by);
/** A number as the post would print it: nothing after six decimal places. */
const tidy = (value: number): number => Number(value.toFixed(6));
const show = (value: number): string => String(tidy(value));
const showPoint = (p: Point): string => `(${show(p[0])}, ${show(p[1])})`;

// ─── Reading a drawing back ─────────────────────────────────────────────────

/** Every subpath of one layer's path data, as absolute points. */
function subpathsOf(d: string): Sub[] {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const arity: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, z: 0 };
  const subs: Sub[] = [];
  let sub: Sub | null = null;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let i = 0;
  while (i < tokens.length) {
    const command = tokens[i++];
    const lower = command.toLowerCase();
    if (!(lower in arity)) throw new Error(`path command ${command} is not one this check reads`);
    const args = tokens.slice(i, i + arity[lower]).map(Number);
    if (args.length !== arity[lower] || args.some((value) => Number.isNaN(value))) throw new Error(`path command ${command} is short of numbers`);
    i += arity[lower];
    const relative = command === lower;
    if (lower === 'm') {
      if (sub) subs.push(sub);
      x = relative ? x + args[0] : args[0];
      y = relative ? y + args[1] : args[1];
      startX = x;
      startY = y;
      sub = { points: [[x, y]], closed: false };
    } else if (lower === 'z') {
      if (sub) {
        sub.closed = true;
        subs.push(sub);
      }
      sub = null;
      x = startX;
      y = startY;
    } else {
      if (!sub) sub = { points: [[x, y]], closed: false };
      if (lower === 'l') {
        x = relative ? x + args[0] : args[0];
        y = relative ? y + args[1] : args[1];
      } else if (lower === 'h') {
        x = relative ? x + args[0] : args[0];
      } else {
        y = relative ? y + args[0] : args[0];
      }
      sub.points.push([x, y]);
    }
  }
  if (sub) subs.push(sub);
  return subs;
}

function segmentsOf(sub: Sub): Segment[] {
  const out: Segment[] = [];
  for (let i = 0; i + 1 < sub.points.length; i++) out.push([sub.points[i], sub.points[i + 1]]);
  if (sub.closed && sub.points.length > 1) out.push([sub.points[sub.points.length - 1], sub.points[0]]);
  return out;
}

function layerData(svg: string, layer: string): string {
  const found = svg.match(new RegExp(`<path data-layer-name="${layer}"[^>]* d="([^"]+)"`));
  if (!found) throw new Error(`the drawing has no path layer named ${layer}`);
  return found[1];
}

interface Lettering {
  layer: string;
  x: number;
  y: number;
  text: string;
}
function letteringOf(svg: string): Lettering[] {
  const out: Lettering[] = [];
  for (const found of svg.matchAll(/<text data-layer-name="([^"]+)"[^>]* x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)) {
    out.push({ layer: found[1], x: Number(found[2]), y: Number(found[3]), text: found[4] });
  }
  return out;
}

function pageOf(svg: string): { x: number; y: number; width: number; height: number } | null {
  const found = svg.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/);
  return found ? { x: Number(found[1]), y: Number(found[2]), width: Number(found[3]), height: Number(found[4]) } : null;
}

/** What a reader of the drawing would compare: every path's data and every piece of lettering. */
function drawn(svg: string): string {
  const paths = [...svg.matchAll(/<path data-layer-name="([^"]+)"[^>]* d="([^"]+)"/g)].map((found) => `${found[1]}: ${found[2]}`);
  const words = [...svg.matchAll(/<text data-layer-name="([^"]+)"[^>]* x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)].map((found) => `${found[1]} at ${found[2]} ${found[3]}: ${found[4]}`);
  const page = svg.match(/viewBox="([^"]+)"/);
  return [`viewBox ${page ? page[1] : 'none'}`, ...paths, ...words].join('\n');
}

/**
 * Numbers that carry floating-point residue: a long tail of digits on a value
 * that is a short decimal but for the last bit (303.20000000000005). A third
 * (11.666666666666666) is long because it is, and is not counted.
 */
function residue(text: string): string[] {
  const out = new Set<string>();
  for (const token of text.match(/-?\d+\.\d{9,}/g) ?? []) {
    const value = Number(token);
    if (Math.abs(value - Number(value.toFixed(6))) < 1e-9) out.add(token);
  }
  return [...out];
}

/** A drawing without its inspector block, which repeats numbers as JSON. */
const withoutMetadata = (svg: string): string => svg.replace(/<script type="application\/json" id="pathogen-metadata">[\s\S]*?<\/script>/, '');

const shoelace = (points: Point[]): number => Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0) / 2);

function distanceToSegment(p: Point, [a, b]: Segment): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

const onAny = (p: Point, segments: Segment[], by = 1e-6): boolean => segments.some((segment) => distanceToSegment(p, segment) <= by);

function insideRing(points: Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) hit = !hit;
  }
  return hit;
}

/** How long a stretch two segments share, when they lie along one line. */
function sharedLength([a, b]: Segment, [c, d]: Segment): number {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length === 0) return 0;
  const ux = (b[0] - a[0]) / length;
  const uy = (b[1] - a[1]) / length;
  const off = (p: Point): number => Math.abs((p[0] - a[0]) * uy - (p[1] - a[1]) * ux);
  if (off(c) > 1e-6 || off(d) > 1e-6) return 0;
  const along = (p: Point): number => (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
  const from = Math.max(0, Math.min(along(c), along(d)));
  const to = Math.min(length, Math.max(along(c), along(d)));
  return Math.max(0, to - from);
}

// ─── 1. The table, read here ────────────────────────────────────────────────

interface Row {
  name: string;
  caliper: number;
  panel?: number;
  height?: number;
}
interface Table {
  boards: Row[];
  joint: number;
  slot: number;
}
interface Board {
  name: string;
  caliper: number;
  panel: number;
  height: number;
  ownNumbers: boolean;
}

/** board.yaml is a list of rows and two numbers. Anything else stops the check. */
function readTable(file: string): Table {
  const rows: Row[] = [];
  const top: Record<string, number> = {};
  let inBoards = false;
  let row: Record<string, string> | null = null;
  const close = (): void => {
    if (!row) return;
    if (row.name === undefined || row.caliper === undefined) throw new Error(`a row of the table has no name or no caliper: ${JSON.stringify(row)}`);
    const made: Row = { name: row.name, caliper: Number(row.caliper) };
    if (row.panel !== undefined) made.panel = Number(row.panel);
    if (row.height !== undefined) made.height = Number(row.height);
    if ([made.caliper, made.panel ?? 0, made.height ?? 0].some((value) => Number.isNaN(value))) throw new Error(`a row of the table has a number this check can't read: ${JSON.stringify(row)}`);
    rows.push(made);
    row = null;
  };
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').replace(/\s+$/, '');
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    const item = line.match(/^ {2}- (\w+): (.+)$/);
    const more = line.match(/^ {4}(\w+): (.+)$/);
    const level = line.match(/^(\w+):(?: (.+))?$/);
    if (item && inBoards) {
      close();
      row = { [item[1]]: item[2] };
    } else if (more && inBoards && row) {
      row[more[1]] = more[2];
    } else if (level) {
      close();
      inBoards = level[1] === 'boards' && level[2] === undefined;
      if (!inBoards) {
        if (level[2] === undefined || Number.isNaN(Number(level[2]))) throw new Error(`board.yaml: this check can't read "${raw}"`);
        top[level[1]] = Number(level[2]);
      }
    } else {
      throw new Error(`board.yaml: this check can't read "${raw}"`);
    }
  }
  close();
  if (top.joint === undefined || top.slot === undefined) throw new Error('board.yaml has no joint or no slot');
  return { boards: rows, joint: top.joint, slot: top.slot };
}

/** A row with its allowances: its own, or the rule (one caliper, two calipers). */
function withAllowances(row: Row): Board {
  return {
    name: row.name,
    caliper: row.caliper,
    panel: row.panel ?? row.caliper,
    height: row.height ?? row.caliper * 2,
    ownNumbers: row.panel !== undefined || row.height !== undefined,
  };
}

// ─── 2. The blank, laid out as a region ─────────────────────────────────────

interface Inside {
  long: number;
  wide: number;
  high: number;
}

interface Layout {
  /** Crease to crease, in the order they wrap: length, width, length, width. */
  panels: number[];
  body: number;
  flap: number;
  width: number;
  height: number;
  /** Where each upright fold is, left to right: four creases, then the right edge. */
  folds: number[];
  left: number;
  top: number;
  bodyTop: number;
  bodyFoot: number;
  foot: number;
  bodyRect: Rect;
  flapRects: { panel: number; where: 'top' | 'bottom'; rect: Rect }[];
}

function layOut(inside: Inside, board: Board, table: Table, border: number): Layout {
  const lengthPanel = inside.long + board.panel;
  const widthPanel = inside.wide + board.panel;
  const panels = [lengthPanel, widthPanel, lengthPanel, widthPanel];
  const body = inside.high + board.height;
  const flap = widthPanel / 2;
  const left = border;
  const top = border;
  const folds = [left + table.joint];
  for (const panel of panels) folds.push(folds[folds.length - 1] + panel);
  const bodyTop = top + flap;
  const bodyFoot = bodyTop + body;
  const foot = bodyFoot + flap;
  const flapRects: Layout['flapRects'] = [];
  panels.forEach((_, index) => {
    // A flap gives up half a slot on each side where another flap stands beside it.
    const from = folds[index] + (index > 0 ? table.slot / 2 : 0);
    const to = folds[index + 1] - (index < panels.length - 1 ? table.slot / 2 : 0);
    flapRects.push({ panel: index, where: 'top', rect: [from, top, to, bodyTop] });
    flapRects.push({ panel: index, where: 'bottom', rect: [from, bodyFoot, to, foot] });
  });
  return {
    panels,
    body,
    flap,
    width: table.joint + (inside.long + inside.wide) * 2 + board.panel * 4,
    height: inside.high + board.height + inside.wide + board.panel,
    folds,
    left,
    top,
    bodyTop,
    bodyFoot,
    foot,
    bodyRect: [folds[0], bodyTop, folds[4], bodyFoot],
    flapRects,
  };
}

interface Region {
  rects: Rect[];
  /** The glue flap: a convex four-sided piece. */
  trapezoid: Point[];
}

function inConvex(points: Point[], x: number, y: number, by: number): boolean {
  const turn = Math.sign(points.reduce((sum, [px, py], i) => sum + px * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * py, 0));
  return points.every(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length];
    const length = Math.hypot(x1 - x0, y1 - y0);
    return (turn * ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0))) / length >= -by;
  });
}

function inRegion(region: Region, x: number, y: number, by = 1e-9): boolean {
  if (region.rects.some(([x0, y0, x1, y1]) => x >= x0 - by && x <= x1 + by && y >= y0 - by && y <= y1 + by)) return true;
  return inConvex(region.trapezoid, x, y, by);
}

/**
 * The corners of a region's outline. Every corner of every piece is a
 * candidate; it is a corner of the whole when a small circle round it is
 * neither all board, all air, nor half and half (a point on a straight side).
 */
function cornersOf(region: Region): Point[] {
  const candidates: Point[] = [...region.trapezoid];
  for (const [x0, y0, x1, y1] of region.rects) candidates.push([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  const unique = candidates.filter((p, i) => candidates.findIndex((q) => samePoint(p, q, 1e-9)) === i);
  const steps = 720;
  const radius = 1e-3;
  return unique.filter(([x, y]) => {
    const around: boolean[] = [];
    for (let k = 0; k < steps; k++) {
      const angle = ((k + 0.5) / steps) * Math.PI * 2;
      around.push(inRegion(region, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius));
    }
    const changes = around.filter((value, k) => value !== around[(k + 1) % steps]).length;
    if (changes === 0) return false;
    if (changes > 2) return true;
    return Math.abs(around.filter(Boolean).length / steps - 0.5) > 2 / steps;
  });
}

/** The area that is in the region or in the ring but not in both, cell by cell. */
function differs(region: Region, ring: Point[], strip: [number, number]): number {
  const sorted = (values: number[]): number[] => {
    const all = [...values].sort((a, b) => a - b);
    return all.filter((value, i) => i === 0 || value - all[i - 1] > 1e-7);
  };
  const xs = [...region.rects.flatMap((r) => [r[0], r[2]]), ...region.trapezoid.map((p) => p[0]), ...ring.map((p) => p[0])];
  // The glue flap's ends slant, so its strip is ruled finely.
  for (let k = 1; k < 16; k++) xs.push(strip[0] + ((strip[1] - strip[0]) * k) / 16);
  const ys = [...region.rects.flatMap((r) => [r[1], r[3]]), ...region.trapezoid.map((p) => p[1]), ...ring.map((p) => p[1])];
  const cx = sorted(xs);
  const cy = sorted(ys);
  let wrong = 0;
  for (let i = 0; i + 1 < cx.length; i++) {
    for (let j = 0; j + 1 < cy.length; j++) {
      const x = (cx[i] + cx[i + 1]) / 2;
      const y = (cy[j] + cy[j + 1]) / 2;
      if (inRegion(region, x, y) !== insideRing(ring, x, y)) wrong += (cx[i + 1] - cx[i]) * (cy[j + 1] - cy[j]);
    }
  }
  return wrong;
}

// ─── One carton ─────────────────────────────────────────────────────────────

interface CartonFacts {
  inside: Inside;
  board: { name: string; caliper: number; 'panel allowance': number; 'height allowance': number; 'has numbers of its own': boolean };
  'length panel, crease to crease': number;
  'width panel, crease to crease': number;
  'body height, crease to crease': number;
  'flap length, crease to cut edge': number;
  'glue flap width': number;
  'glue flap slant at each end': number;
  'slot width': number;
  'girth, the four panels together': number;
  'blank width': number;
  'blank height': number;
  'page width': number;
  'page height': number;
  'room inside, length (length panel less one caliper)': number;
  'room inside, width (width panel less one caliper)': number;
  'room inside, height (body less two calipers: an inner flap inside the crease at each end)': number;
  'room inside, height if only half a caliper is taken at each end (body less one caliper)': number;
  'gap the inner flaps leave open': number;
  'blank area, square millimetres': number;
  'blank area, square metres': string;
  'corners on the cut line': number;
}

function checkCarton(label: string, svg: string, inside: Inside, board: Board, table: Table, border: number): CartonFacts | null {
  const want = layOut(inside, board, table, border);
  const cutSubs = subpathsOf(layerData(svg, 'cut'));

  // ── 2. The cut line is the outline of the region laid out here.
  check(`${label}: the cut line is one closed line`, cutSubs.length === 1 && cutSubs[0].closed, `${cutSubs.length} subpaths${cutSubs[0] ? `, ${cutSubs[0].closed ? 'closed' : 'open'}` : ''}`);
  if (cutSubs.length !== 1 || !cutSubs[0].closed) return null;
  let ring = cutSubs[0].points;
  if (ring.length > 1 && samePoint(ring[0], ring[ring.length - 1])) ring = ring.slice(0, -1);
  const cutEdges = segmentsOf({ points: ring, closed: true });

  check(`${label}: the sheet layer is the same outline as the cut line`, layerData(svg, 'sheet') === layerData(svg, 'cut'));

  // The glue flap's slant is read from the drawing: the two points on the blank's left edge.
  const leftmost = ring.filter((p) => near(p[0], want.left)).sort((a, b) => a[1] - b[1]);
  check(`${label}: the glue flap's outer edge has two corners, at the blank's left edge`, leftmost.length === 2, `${leftmost.length} points at x ${show(want.left)}`);
  if (leftmost.length !== 2) return null;
  const slantTop = leftmost[0][1] - want.bodyTop;
  const slantFoot = want.bodyFoot - leftmost[1][1];
  check(`${label}: the glue flap's two ends slant by the same amount`, near(slantTop, slantFoot) && slantTop > 0 && slantTop * 2 < want.body, `${show(slantTop)} at the top, ${show(slantFoot)} at the foot, body ${show(want.body)}`);
  const longSide: Point[] = [
    [want.folds[0], want.bodyTop],
    [want.folds[0], want.bodyFoot],
  ];
  const at = (p: Point): number => ring.findIndex((q) => samePoint(p, q));
  const beside = (a: number, b: number): boolean => a >= 0 && b >= 0 && (Math.abs(a - b) === 1 || Math.abs(a - b) === ring.length - 1);
  check(
    `${label}: the glue flap's long side is the body's full height, and each slant runs from its end to the outer edge`,
    beside(at(longSide[0]), at(leftmost[0])) && beside(at(longSide[1]), at(leftmost[1])) && beside(at(leftmost[0]), at(leftmost[1])),
    `long side ${showPoint(longSide[0])} to ${showPoint(longSide[1])}, outer edge ${showPoint(leftmost[0])} to ${showPoint(leftmost[1])}`,
  );
  const slant = slantTop;
  const region: Region = {
    rects: [want.bodyRect, ...want.flapRects.map((flap) => flap.rect)],
    trapezoid: [longSide[0], [want.left, want.bodyTop + slant], [want.left, want.bodyFoot - slant], longSide[1]],
  };

  const corners = cornersOf(region);
  const missing = corners.filter((p) => !ring.some((q) => samePoint(p, q)));
  const extra = ring.filter((p) => !corners.some((q) => samePoint(p, q)));
  check(
    `${label}: the cut line's points are exactly the corners of the region laid out here`,
    missing.length === 0 && extra.length === 0 && ring.length === corners.length,
    `${ring.length} on the cut line, ${corners.length} worked out${missing.length ? `; not on the cut line: ${missing.map(showPoint).join(' ')}` : ''}${extra.length ? `; on the cut line only: ${extra.map(showPoint).join(' ')}` : ''}`,
  );

  const rectArea = region.rects.reduce((sum, [x0, y0, x1, y1]) => sum + (x1 - x0) * (y1 - y0), 0);
  const trapezoidArea = (table.joint * (want.body + (want.body - slant * 2))) / 2;
  const area = shoelace(ring);
  check(`${label}: the cut line encloses the rectangles' area and the glue flap's`, near(area, rectArea + trapezoidArea, 1e-6), `${area.toFixed(6)} enclosed, ${(rectArea + trapezoidArea).toFixed(6)} worked out`);
  const wrong = differs(region, ring, [want.left, want.folds[0]]);
  check(`${label}: no part of the board is on one side of the cut line here and the other there`, wrong < 1e-6, `${wrong.toExponential(1)} square units differ`);

  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  check(
    `${label}: the blank is ${show(want.width)} by ${show(want.height)}, with its corner at the program's point`,
    near(box.x, border) && near(box.y, border) && near(box.width, want.width) && near(box.height, want.height),
    `${show(box.width)} by ${show(box.height)} at ${showPoint([box.x, box.y])}`,
  );

  // ── 3. The creases.
  const creaseSubs = subpathsOf(layerData(svg, 'crease'));
  const creases = creaseSubs.flatMap(segmentsOf);
  const upright = creases.filter(([a, b]) => near(a[0], b[0], 1e-9) && !near(a[1], b[1], 1e-9)).sort((p, q) => p[0][0] - q[0][0]);
  const level = creases.filter(([a, b]) => near(a[1], b[1], 1e-9) && !near(a[0], b[0], 1e-9));
  check(`${label}: every crease is a straight line, upright or level, drawn once`, creaseSubs.every((sub) => !sub.closed && sub.points.length === 2) && upright.length + level.length === creases.length, `${creaseSubs.length} lines, ${upright.length} upright, ${level.length} level`);

  check(`${label}: four upright creases`, upright.length === 4, `${upright.length}`);
  const span = (segment: Segment, axis: 0 | 1): [number, number] => [Math.min(segment[0][axis], segment[1][axis]), Math.max(segment[0][axis], segment[1][axis])];
  if (upright.length === 4) {
    check(
      `${label}: the upright creases are at the joint's width and then after each of the first three panels`,
      upright.every((segment, index) => near(segment[0][0], want.folds[index])),
      `at ${upright.map((segment) => show(segment[0][0])).join(', ')}; worked out ${want.folds.slice(0, 4).map(show).join(', ')}`,
    );
    check(
      `${label}: each upright crease is as tall as the body, from the top flaps' crease to the bottom flaps'`,
      upright.every((segment) => near(span(segment, 1)[0], want.bodyTop) && near(span(segment, 1)[1], want.bodyFoot) && near(span(segment, 1)[1] - span(segment, 1)[0], want.body)),
      upright.map((segment) => `${show(span(segment, 1)[0])} to ${show(span(segment, 1)[1])}`).join('; '),
    );
  }

  check(`${label}: eight level creases`, level.length === 8, `${level.length}`);
  want.flapRects.forEach(({ panel, where, rect }) => {
    const y = where === 'top' ? want.bodyTop : want.bodyFoot;
    const here = level.filter((segment) => near(segment[0][1], y) && (span(segment, 0)[0] + span(segment, 0)[1]) / 2 > want.folds[panel] && (span(segment, 0)[0] + span(segment, 0)[1]) / 2 < want.folds[panel + 1]);
    const one = here.length === 1 ? span(here[0], 0) : null;
    check(`${label}: panel ${panel + 1} has one crease under its ${where} flap, lying between its slot edges`, one !== null && one[0] >= rect[0] - 1e-6 && one[1] <= rect[2] + 1e-6, one ? `${show(one[0])} to ${show(one[1])}, slot edges ${show(rect[0])} and ${show(rect[2])}` : `${here.length} creases`);
    check(`${label}: that crease (panel ${panel + 1}, ${where}) reaches both edges of its flap`, one !== null && near(one[0], rect[0]) && near(one[1], rect[2]), one ? `${show(one[0])} to ${show(one[1])}, flap ${show(rect[0])} to ${show(rect[2])}` : `${here.length} creases`);
  });

  const loose: string[] = [];
  creases.forEach((segment, index) => {
    const others = creases.filter((_, other) => other !== index);
    const uprightOthers = others.filter(([a, b]) => near(a[0], b[0], 1e-9));
    for (const end of segment) {
      if (!onAny(end, cutEdges) && !onAny(end, uprightOthers)) loose.push(showPoint(end));
    }
  });
  check(`${label}: every crease ends on the cut line or on an upright crease`, loose.length === 0, loose.length ? `loose ends at ${loose.join(' ')}` : `${creases.length * 2} ends`);

  const outside: string[] = [];
  const breaks = [...region.rects.flatMap((r) => [r[0], r[1], r[2], r[3]]), ...region.trapezoid.flatMap((p) => [p[0], p[1]])];
  for (const [a, b] of creases) {
    const axis: 0 | 1 = near(a[0], b[0], 1e-9) ? 1 : 0;
    const from = Math.min(a[axis], b[axis]);
    const to = Math.max(a[axis], b[axis]);
    const stops = [from, to, ...breaks.filter((value) => value > from && value < to)].sort((p, q) => p - q);
    const places = [...stops];
    for (let i = 0; i + 1 < stops.length; i++) places.push((stops[i] + stops[i + 1]) / 2);
    for (const place of places) {
      const p: Point = axis === 0 ? [place, a[1]] : [a[0], place];
      const inMine = inRegion(region, p[0], p[1], 1e-6);
      const inDrawn = insideRing(ring, p[0], p[1]) || onAny(p, cutEdges);
      if (!inMine || !inDrawn) outside.push(showPoint(p));
    }
  }
  check(`${label}: no part of a crease lies outside the board`, outside.length === 0, outside.length ? `outside at ${outside.join(' ')}` : '');

  let overCut = 0;
  let overCrease = 0;
  creases.forEach((crease, index) => {
    for (const edge of cutEdges) overCut += sharedLength(crease, edge);
    creases.forEach((other, otherIndex) => {
      if (otherIndex > index) overCrease += sharedLength(crease, other);
    });
  });
  check(`${label}: no crease runs along a cut line`, overCut < 1e-6, `${show(overCut)} shared`);
  check(`${label}: no crease runs along another crease`, overCrease < 1e-6, `${show(overCrease)} shared`);

  // ── 4. The box folded up. The sizes are read off the drawing, not taken from the layout above.
  const rightEdge = Math.max(...xs);
  if (upright.length === 4 && level.length === 8) {
    const foldsDrawn = [...upright.map((segment) => segment[0][0]), rightEdge];
    const panelsDrawn = [0, 1, 2, 3].map((index) => foldsDrawn[index + 1] - foldsDrawn[index]);
    const levels = [...new Set(level.map((segment) => tidy(segment[0][1])))].sort((a, b) => a - b);
    const bodyDrawn = levels[levels.length - 1] - levels[0];
    const flapTop = levels[0] - Math.min(...ys);
    const flapFoot = Math.max(...ys) - levels[levels.length - 1];
    const jointDrawn = foldsDrawn[0] - Math.min(...xs);
    const c = board.caliper;
    check(`${label}: the two length panels are the same size, and the two width panels`, near(panelsDrawn[0], panelsDrawn[2]) && near(panelsDrawn[1], panelsDrawn[3]), panelsDrawn.map(show).join(', '));
    check(
      `${label}: a panel is longer than the inside by the board's panel allowance, ${show(board.panel)}`,
      near(panelsDrawn[0], inside.long + board.panel) && near(panelsDrawn[1], inside.wide + board.panel),
      `${show(panelsDrawn[0])} and ${show(panelsDrawn[1])} for ${inside.long} and ${inside.wide}`,
    );
    check(`${label}: the body is taller than the inside by the board's height allowance, ${show(board.height)}`, near(bodyDrawn, inside.high + board.height), `${show(bodyDrawn)} for ${inside.high}`);
    if (!board.ownNumbers) {
      check(`${label}: folded up, the room between the walls is the inside asked for, ${inside.long} by ${inside.wide}`, near(panelsDrawn[0] - c, inside.long) && near(panelsDrawn[1] - c, inside.wide), `${show(panelsDrawn[0] - c)} by ${show(panelsDrawn[1] - c)}`);
      check(`${label}: with an inner flap inside the crease at each end, the room is as high as asked for, ${inside.high}`, near(bodyDrawn - c * 2, inside.high), `${show(bodyDrawn - c * 2)}`);
    } else {
      check(
        `${label}: with numbers of its own, the room is no smaller than the inside asked for`,
        panelsDrawn[0] - c >= inside.long - 1e-9 && panelsDrawn[1] - c >= inside.wide - 1e-9 && bodyDrawn - c * 2 >= inside.high - 1e-9,
        `${show(panelsDrawn[0] - c)} by ${show(panelsDrawn[1] - c)} by ${show(bodyDrawn - c * 2)}`,
      );
    }
    const girth = panelsDrawn.reduce((sum, panel) => sum + panel, 0);
    check(`${label}: the four panels together are the tube's girth, twice (length + width) and four panel allowances`, near(girth, (inside.long + inside.wide) * 2 + board.panel * 4), `${show(girth)}`);
    check(`${label}: the top flaps and the bottom flaps are the same length`, near(flapTop, flapFoot), `${show(flapTop)} and ${show(flapFoot)}`);
    check(`${label}: the two flaps on a length panel's ends meet: twice a flap is the width panel`, near(flapTop * 2, panelsDrawn[1]), `twice ${show(flapTop)} against ${show(panelsDrawn[1])}`);
    check(
      `${label}: the flaps on the width panels leave open the inside length less the inside width, ${inside.long - inside.wide}`,
      near(panelsDrawn[0] - flapTop * 2, inside.long - inside.wide) && panelsDrawn[0] - flapTop * 2 >= -1e-9,
      `${show(panelsDrawn[0] - flapTop * 2)}`,
    );
    check(`${label}: the glue flap is the table's joint, and narrower than the panel it is glued to`, near(jointDrawn, table.joint) && jointDrawn < panelsDrawn[3], `${show(jointDrawn)} against ${show(panelsDrawn[3])}`);
    const slots = cutEdges.filter(([a, b]) => near(a[1], b[1]) && (near(a[1], levels[0]) || near(a[1], levels[levels.length - 1])));
    check(
      `${label}: six slots, each as wide as the table says, each with its foot on the flaps' crease and an upright crease at its middle`,
      slots.length === 6 && slots.every((slot) => near(Math.abs(slot[0][0] - slot[1][0]), table.slot) && foldsDrawn.slice(1, 4).some((fold) => near((slot[0][0] + slot[1][0]) / 2, fold))),
      `${slots.length} slot feet, widths ${[...new Set(slots.map((slot) => show(Math.abs(slot[0][0] - slot[1][0]))))].join(', ')}`,
    );
  }

  // ── 5. The page.
  const page = pageOf(svg);
  check(
    `${label}: the page is the blank and a border of ${border} on every side`,
    page !== null && page.x === 0 && page.y === 0 && near(page.width, want.width + border * 2) && near(page.height, want.height + border * 2),
    page ? `${page.width} by ${page.height}; worked out ${show(want.width + border * 2)} by ${show(want.height + border * 2)}` : 'no viewBox',
  );
  check(`${label}: every point of the cut line is 15 or more inside the page`, page !== null && ring.every(([x, y]) => x >= 15 && y >= 15 && x <= page.width - 15 && y <= page.height - 15));

  // ── 6. The lettering.
  const words = letteringOf(svg);
  const panelAt = (x: number): number => [0, 1, 2, 3].find((index) => x > want.folds[index] && x < want.folds[index + 1]) ?? -1;
  const sizes = words.filter((word) => / by /.test(word.text));
  check(`${label}: four size labels, one on each panel`, sizes.length === 4 && [0, 1, 2, 3].every((index) => sizes.filter((word) => panelAt(word.x) === index).length === 1), `${sizes.length}`);
  for (const word of sizes) {
    const index = panelAt(word.x);
    const found = word.text.match(/^(\S+) by (\S+)$/);
    const good = found !== null && index >= 0 && near(Number(found[1]), want.panels[index], 1e-9) && near(Number(found[2]), want.body, 1e-9);
    check(`${label}: "${word.text}" is panel ${index + 1}'s width from crease to crease and the body's height`, good, index >= 0 ? `worked out ${show(want.panels[index])} by ${show(want.body)}` : 'not over a panel');
    check(`${label}: "${word.text}" is set in the middle of its panel, on the body`, index >= 0 && near(word.x, (want.folds[index] + want.folds[index + 1]) / 2) && word.y > want.bodyTop && word.y < want.bodyFoot, `at ${showPoint([word.x, word.y])}`);
  }
  const sides = words.filter((word) => word.text === 'length' || word.text === 'width');
  check(`${label}: "length" is on the first and third panels and "width" on the second and fourth`, sides.length === 4 && sides.every((word) => panelAt(word.x) >= 0 && (panelAt(word.x) % 2 === 0 ? 'length' : 'width') === word.text && word.y > want.bodyTop && word.y < want.bodyFoot), sides.map((word) => `${word.text} on panel ${panelAt(word.x) + 1}`).join(', '));
  const flapWords = words.filter((word) => /flap$/.test(word.text));
  const flapsRight = want.flapRects.every(({ panel, rect }) => {
    const inIt = flapWords.filter((word) => word.x > rect[0] && word.x < rect[2] && word.y > rect[1] && word.y < rect[3]);
    return inIt.length === 1 && inIt[0].text === (panel % 2 === 0 ? 'outer flap' : 'inner flap');
  });
  check(`${label}: "outer flap" is on each length panel's two flaps and "inner flap" on each width panel's`, flapWords.length === 8 && flapsRight, `${flapWords.length} flap labels`);
  check(`${label}: nothing else is lettered`, words.length === 16, `${words.length} pieces of lettering`);
  const frayed = words.filter((word) => residue(word.text).length > 0 || /\d\.\d{7,}/.test(word.text));
  check(`${label}: no lettering shows a number with floating-point residue`, frayed.length === 0, frayed.map((word) => `"${word.text}"`).join(', '));

  const c = board.caliper;
  return {
    inside,
    board: { name: board.name, caliper: c, 'panel allowance': tidy(board.panel), 'height allowance': tidy(board.height), 'has numbers of its own': board.ownNumbers },
    'length panel, crease to crease': tidy(want.panels[0]),
    'width panel, crease to crease': tidy(want.panels[1]),
    'body height, crease to crease': tidy(want.body),
    'flap length, crease to cut edge': tidy(want.flap),
    'glue flap width': table.joint,
    'glue flap slant at each end': tidy(slant),
    'slot width': table.slot,
    'girth, the four panels together': tidy((inside.long + inside.wide) * 2 + board.panel * 4),
    'blank width': tidy(want.width),
    'blank height': tidy(want.height),
    'page width': tidy(want.width + border * 2),
    'page height': tidy(want.height + border * 2),
    'room inside, length (length panel less one caliper)': tidy(want.panels[0] - c),
    'room inside, width (width panel less one caliper)': tidy(want.panels[1] - c),
    'room inside, height (body less two calipers: an inner flap inside the crease at each end)': tidy(want.body - c * 2),
    'room inside, height if only half a caliper is taken at each end (body less one caliper)': tidy(want.body - c),
    'gap the inner flaps leave open': tidy(want.panels[0] - want.flap * 2),
    'blank area, square millimetres': tidy(rectArea + trapezoidArea),
    'blank area, square metres': ((rectArea + trapezoidArea) / 1e6).toFixed(3),
    'corners on the cut line': ring.length,
  };
}

// ─── Compiling ──────────────────────────────────────────────────────────────

function compile(file: string, svg: string): { status: number | null; stdout: string; stderr: string } {
  if (existsSync(svg)) rmSync(svg);
  const run = spawnSync('npx', ['tsx', 'src/cli.ts', file, `--output-svg-file=${svg}`], { cwd: root, encoding: 'utf8' });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

function compiled(file: string, svg: string): string {
  const run = compile(file, svg);
  if (run.status !== 0 || !existsSync(svg)) throw new Error(`${file} did not compile: ${run.stderr}`);
  return readFileSync(svg, 'utf8');
}

/** The one match of a pattern in a source, or a loud stop. */
function only(source: string, pattern: RegExp, file: string): RegExpMatchArray {
  const all = [...source.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))];
  if (all.length !== 1) throw new Error(`${file}: expected ${pattern} once, found it ${all.length} times`);
  return all[0];
}
const numberIn = (source: string, pattern: RegExp, file: string): number => Number(only(source, pattern, file)[1]);

const INSIDE = /long: ([\d.]+),\n {2}wide: ([\d.]+),\n {2}high: ([\d.]+),/;
const BOARD = /kit\.boardNamed\(table\.boards, '([^']+)'\)/;

/** What a carton program asks for, read from its own source. */
function asked(file: string): { inside: Inside; boardName: string; border: number } {
  const source = readFileSync(file, 'utf8');
  const size = only(source, INSIDE, file);
  only(source, /let at = Point\(border, border\);/, file);
  only(source, /define ViewBox\(0, 0, blank\.width \+ border \* 2, blank\.height \+ border \* 2\);/, file);
  return {
    inside: { long: Number(size[1]), wide: Number(size[2]), high: Number(size[3]) },
    boardName: only(source, BOARD, file)[1],
    border: numberIn(source, /let border = ([\d.]+);/, file),
  };
}

/** A copy of the project whose main asks for another inside and another board. */
function changedCopy(label: string, inside: Inside, boardName: string): string {
  const folder = join(scratch, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(project, 'parts'), join(folder, 'parts'), { recursive: true });
  cpSync(join(project, 'data'), join(folder, 'data'), { recursive: true });
  const file = join(project, 'main.pathogen');
  let source = readFileSync(file, 'utf8');
  only(source, INSIDE, file);
  only(source, BOARD, file);
  source = source.replace(INSIDE, `long: ${inside.long},\n  wide: ${inside.wide},\n  high: ${inside.high},`);
  source = source.replace(BOARD, `kit.boardNamed(table.boards, '${boardName}')`);
  writeFileSync(join(folder, 'main.pathogen'), source);
  return folder;
}

// ─── The three one-file drawings ────────────────────────────────────────────

/** A closed four-point subpath as a rectangle, or null when it isn't one. */
function asRect(sub: Sub): Rect | null {
  let points = sub.points;
  if (points.length > 1 && samePoint(points[0], points[points.length - 1])) points = points.slice(0, -1);
  if (!sub.closed || points.length !== 4) return null;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const rect: Rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const cornersHit = points.every(([x, y]) => (near(x, rect[0]) || near(x, rect[2])) && (near(y, rect[1]) || near(y, rect[3])));
  return cornersHit && near(shoelace(points), (rect[2] - rect[0]) * (rect[3] - rect[1])) ? rect : null;
}
const sameRect = (a: Rect | null, b: Rect): boolean => a !== null && a.every((value, i) => near(value, b[i]));
const showRect = (r: Rect | null): string => (r ? `${show(r[0])},${show(r[1])} to ${show(r[2])},${show(r[3])}` : 'not a rectangle');
const rectsOf = (svg: string, layer: string): (Rect | null)[] => subpathsOf(layerData(svg, layer)).map(asRect);

function sameAsCommitted(label: string, file: string, committed: string): void {
  const again = compiled(file, join(scratch, 'one-file', `${label}.svg`));
  check(`${label}: the drawing beside the program holds what the program draws now`, drawn(again) === drawn(committed));
}

function checkBody(): Record<string, number | string> {
  const label = '01-body';
  const file = join(post, '01-body.pathogen');
  const source = readFileSync(file, 'utf8');
  const svg = readFileSync(join(post, '01-body.svg'), 'utf8');
  const long = numberIn(source, /long: ([\d.]+),/, file);
  const wide = numberIn(source, /wide: ([\d.]+),/, file);
  const high = numberIn(source, /high: ([\d.]+),/, file);
  const joint = numberIn(source, /let joint = ([\d.]+);/, file);
  const border = numberIn(source, /let border = ([\d.]+);/, file);
  const width = joint + (long + wide) * 2;
  const strip: Rect = [border, border, border + width, border + high];

  const cut = rectsOf(svg, 'cut');
  check(`${label}: the cut line is one rectangle, the joint and twice (long + wide) by high, at the border`, cut.length === 1 && sameRect(cut[0], strip), `${cut.map(showRect).join('; ')}; worked out ${showRect(strip)}`);
  check(`${label}: the board is the same rectangle`, layerData(svg, 'board') === layerData(svg, 'cut'));

  const creases = subpathsOf(layerData(svg, 'crease')).flatMap(segmentsOf).sort((a, b) => a[0][0] - b[0][0]);
  const folds = [border + joint];
  for (const panel of [long, wide, long]) folds.push(folds[folds.length - 1] + panel);
  check(`${label}: four creases, at the joint and after each of the first three panels`, creases.length === 4 && creases.every(([a, b], i) => near(a[0], folds[i]) && near(b[0], folds[i])), `at ${creases.map(([a]) => show(a[0])).join(', ')}; worked out ${folds.map(show).join(', ')}`);
  check(`${label}: each crease runs the strip's whole height, edge to edge`, creases.every(([a, b]) => near(Math.min(a[1], b[1]), border) && near(Math.max(a[1], b[1]), border + high)));
  check(`${label}: the fourth panel ends at the strip's right edge`, near(folds[3] + wide, strip[2]), `${show(folds[3] + wide)} against ${show(strip[2])}`);

  const words = letteringOf(svg);
  const panels = [long, wide, long, wide];
  const all = [...folds, folds[3] + wide];
  panels.forEach((panel, index) => {
    const middle = (all[index] + all[index + 1]) / 2;
    const here = words.filter((word) => near(word.x, middle));
    const size = here.find((word) => / by /.test(word.text));
    const name = here.find((word) => !/ by /.test(word.text));
    check(`${label}: panel ${index + 1} is lettered "${index % 2 === 0 ? 'length' : 'width'}" and "${panel} by ${high}"`, here.length === 2 && size?.text === `${panel} by ${high}` && name?.text === (index % 2 === 0 ? 'length' : 'width'), here.map((word) => `"${word.text}"`).join(', '));
  });
  check(`${label}: eight pieces of lettering`, words.length === 8, `${words.length}`);

  const page = pageOf(svg);
  check(`${label}: the page is the strip and the border on every side`, page !== null && near(page.width, width + border * 2) && near(page.height, high + border * 2), page ? `${page.width} by ${page.height}` : 'no viewBox');
  sameAsCommitted(label, file, svg);
  return { 'strip width': width, 'strip height': high, 'page width': width + border * 2, 'page height': high + border * 2, 'creases at': folds.join(', ') };
}

function checkFlaps(): Record<string, number | string> {
  const label = '02-flaps';
  const file = join(post, '02-flaps.pathogen');
  const source = readFileSync(file, 'utf8');
  const svg = readFileSync(join(post, '02-flaps.svg'), 'utf8');
  const long = numberIn(source, /long: ([\d.]+),/, file);
  const wide = numberIn(source, /wide: ([\d.]+),/, file);
  const border = numberIn(source, /let border = ([\d.]+);/, file);
  const gap = numberIn(source, /let gap = ([\d.]+);/, file);
  const under = numberIn(source, /height: border \* 2 \+ inside\.wide \+ ([\d.]+),/, file);
  const half = wide / 2;
  const first: Rect = [border, border, border + long, border + wide];
  const second: Rect = [border + long + gap, border, border + long * 2 + gap, border + wide];

  const openings = rectsOf(svg, 'opening');
  check(`${label}: two openings, each long by wide, the second a gap to the right of the first`, openings.length === 2 && sameRect(openings[0], first) && sameRect(openings[1], second), openings.map(showRect).join('; '));

  const flaps = rectsOf(svg, 'board');
  const expected: Rect[] = [
    [first[0], first[1], first[0] + half, first[3]],
    [first[2] - half, first[1], first[2], first[3]],
    [second[0], second[1], second[2], second[1] + half],
    [second[0], second[1] + half, second[2], second[3]],
  ];
  check(`${label}: four flaps, each half the width long`, flaps.length === 4 && expected.every((rect) => flaps.some((flap) => sameRect(flap, rect))), `${flaps.map(showRect).join('; ')}; worked out ${expected.map(showRect).join('; ')}`);
  const open = long - half * 2;
  if (flaps.length === 4 && flaps.every((flap) => flap !== null)) {
    const [a, b, c, d] = flaps as Rect[];
    check(`${label}: the inner flaps leave ${open} open between them`, near(b[0] - a[2], open), `${show(b[0] - a[2])}`);
    check(`${label}: the outer flaps meet in the middle and cover the whole opening`, near(c[3], d[1]) && near(c[3], (second[1] + second[3]) / 2) && near((c[2] - c[0]) * (c[3] - c[1]) + (d[2] - d[0]) * (d[3] - d[1]), long * wide), `they meet at y ${show(c[3])}`);
  }

  const words = letteringOf(svg).map((word) => word.text);
  // On the right the inner flaps lie underneath: their two free edges, dashed, each as far
  // in from its end as an inner flap is long, from the top of the opening to its foot.
  const hidden = subpathsOf(layerData(svg, 'under'))
    .flatMap(segmentsOf)
    .map(([a, b]) => ({ x: a[0], upright: near(a[0], b[0]), from: Math.min(a[1], b[1]), to: Math.max(a[1], b[1]) }));
  check(
    `${label}: the flaps underneath show as two dashed upright lines on the right, ${half} in from each end`,
    hidden.length === 2 &&
      hidden.every((line) => line.upright && near(line.from, second[1]) && near(line.to, second[3])) &&
      hidden.some((line) => near(line.x, second[0] + half)) &&
      hidden.some((line) => near(line.x, second[2] - half)) &&
      /data-layer-name="under"[^>]*stroke-dasharray="[^"]+"/.test(svg),
    hidden.map((line) => `x ${show(line.x)}, y ${show(line.from)} to ${show(line.to)}`).join('; '),
  );

  const lines = [`${open} open`, `Inner flaps: ${half} in from each end`, `Outer flaps: ${half} each, meeting`];
  for (const line of lines) check(`${label}: lettered "${line}"`, words.includes(line), words.map((word) => `"${word}"`).join(', '));
  check(`${label}: three pieces of lettering`, words.length === 3, `${words.length}`);

  const page = pageOf(svg);
  check(`${label}: the page holds both openings, the gap, the border and ${under} for the captions`, page !== null && near(page.width, border * 2 + long * 2 + gap) && near(page.height, border * 2 + wide + under), page ? `${page.width} by ${page.height}` : 'no viewBox');
  sameAsCommitted(label, file, svg);
  return { 'flap length': half, 'left open between the inner flaps': open, 'page width': border * 2 + long * 2 + gap, 'page height': border * 2 + wide + under };
}

function checkThickness(): Record<string, number | string> {
  const label = '03-thickness';
  const file = join(post, '03-thickness.pathogen');
  const source = readFileSync(file, 'utf8');
  const svg = readFileSync(join(post, '03-thickness.svg'), 'utf8');
  const long = numberIn(source, /long: ([\d.]+),/, file);
  const wide = numberIn(source, /wide: ([\d.]+),/, file);
  const caliper = numberIn(source, /let caliper = ([\d.]+);/, file);
  const border = numberIn(source, /let border = ([\d.]+);/, file);
  const corner = only(source, /let at = Point\(border \+ ([\d.]+), border \+ ([\d.]+)\);/, file);
  const acrossMore = numberIn(source, /width: inside\.long \+ caliper \* 2 \+ border \* 2 \+ ([\d.]+),/, file);
  const downMore = numberIn(source, /height: inside\.wide \+ caliper \* 2 \+ border \* 2 \+ ([\d.]+),/, file);
  const x = border + Number(corner[1]);
  const y = border + Number(corner[2]);
  // Worked from the room outwards: the room, then a wall one caliper thick all round it.
  const room: Rect = [x + caliper, y + caliper, x + caliper + long, y + caliper + wide];
  const outer: Rect = [room[0] - caliper, room[1] - caliper, room[2] + caliper, room[3] + caliper];
  const middle: Rect = [room[0] - caliper / 2, room[1] - caliper / 2, room[2] + caliper / 2, room[3] + caliper / 2];

  const walls = rectsOf(svg, 'board');
  check(`${label}: the walls' outside is the room and a caliper all round it, at the program's corner`, walls.length === 2 && sameRect(walls[0], outer) && near(outer[0], x) && near(outer[1], y), `${showRect(walls[0] ?? null)}; worked out ${showRect(outer)}`);
  check(`${label}: the walls' inside is the room, ${long} by ${wide}`, walls.length === 2 && sameRect(walls[1], room), `${showRect(walls[1] ?? null)}; worked out ${showRect(room)}`);
  check(`${label}: the board's fill leaves the room empty (fill-rule evenodd)`, /data-layer-name="board"[^>]*fill-rule="evenodd"/.test(svg));

  const dashed = rectsOf(svg, 'crease');
  check(`${label}: the dashed line is half a caliper in from the outside, all the way round`, dashed.length === 1 && sameRect(dashed[0], middle), `${showRect(dashed[0] ?? null)}; worked out ${showRect(middle)}`);
  if (dashed.length === 1 && dashed[0] && walls.length === 2 && walls[0] && walls[1]) {
    const d = dashed[0];
    const insets = [d[0] - walls[0][0], d[1] - walls[0][1], walls[0][2] - d[2], walls[0][3] - d[3], walls[1][0] - d[0], walls[1][1] - d[1], d[2] - walls[1][2], d[3] - walls[1][3]];
    check(`${label}: it is as far from the walls' inner face as from their outer face, on all four sides`, insets.every((inset) => near(inset, caliper / 2)), insets.map(show).join(', '));
    check(`${label}: from crease to crease is ${long + caliper} by ${wide + caliper}`, near(d[2] - d[0], long + caliper) && near(d[3] - d[1], wide + caliper), `${show(d[2] - d[0])} by ${show(d[3] - d[1])}`);
  }
  check(`${label}: the crease line is dashed`, /data-layer-name="crease"[^>]*stroke-dasharray="[^"]+"/.test(svg));

  // The size above the walls is in `sizes`, with a tick at each end; the size between
  // the walls is in `room`, with arrowheads (slanted, so not counted as measuring lines).
  const measures = [...subpathsOf(layerData(svg, 'sizes')), ...subpathsOf(layerData(svg, 'room'))]
    .flatMap(segmentsOf)
    .filter(([a, b]) => near(a[1], b[1]))
    .map(([a, b]) => [Math.min(a[0], b[0]), Math.max(a[0], b[0])]);
  check(`${label}: one measuring line spans the creases and one the room`, measures.length === 2 && measures.some(([from, to]) => near(from, middle[0]) && near(to, middle[2])) && measures.some(([from, to]) => near(from, room[0]) && near(to, room[2])), measures.map(([from, to]) => `${show(from)} to ${show(to)}`).join('; '));

  const words = letteringOf(svg).map((word) => word.text);
  const lines = [`${long + caliper} from crease to crease`, `${long} inside`, `Board drawn ${caliper} thick: a crease is ${caliper / 2} in from each face.`];
  for (const line of lines) check(`${label}: lettered "${line}"`, words.includes(line), words.map((word) => `"${word}"`).join(', '));
  check(`${label}: three pieces of lettering`, words.length === 3, `${words.length}`);

  const page = pageOf(svg);
  const pageWidth = long + caliper * 2 + border * 2 + acrossMore;
  const pageHeight = wide + caliper * 2 + border * 2 + downMore;
  check(`${label}: the page is the walls, the border, and ${acrossMore} across and ${downMore} down for the notes`, page !== null && near(page.width, pageWidth) && near(page.height, pageHeight), page ? `${page.width} by ${page.height}` : 'no viewBox');
  sameAsCommitted(label, file, svg);
  return { 'room, long': long, 'room, wide': wide, 'board drawn thick': caliper, 'crease to crease, long': long + caliper, 'crease to crease, wide': wide + caliper, 'a crease in from each face': caliper / 2, 'page width': pageWidth, 'page height': pageHeight };
}

// ─── 7. The section ─────────────────────────────────────────────────────────

interface SectionAsked {
  boardName: string;
  zoom: number;
  corner: Point;
  across: number;
  down: number;
  /** How far each crease is drawn past the board. */
  past: number;
  /** What the page adds to the picture's right edge and to its foot. */
  pageRight: number;
  pageFoot: number;
}

/** What section.pathogen asks for, read from its own source. */
function sectionAsked(file: string): SectionAsked {
  const source = readFileSync(file, 'utf8');
  // The sums the drawing is checked against are this script's own; these lines say the program means the same things.
  only(source, /let thick = board\.caliper \* zoom;/, file);
  only(source, /let right = corner\.x \+ reach\.across;/, file);
  only(source, /let foot = corner\.y \+ reach\.down;/, file);
  only(source, /let room = Point\(corner\.x \+ board\.panel \/ 2 \* zoom, corner\.y \+ board\.height \/ 2 \* zoom\);/, file);
  const corner = only(source, /let corner = Point\(([\d.]+), ([\d.]+)\);/, file);
  const reach = only(source, /let reach = \{\n {2}across: ([\d.]+),\n {2}down: ([\d.]+),\n\};/, file);
  const page = only(source, /define ViewBox\(0, 0, right \+ ([\d.]+), foot \+ ([\d.]+)\);/, file);
  const pastUp = numberIn(source, /M corner\.x calc\(corner\.y - thick - ([\d.]+)\)/, file);
  const pastLeft = numberIn(source, /M calc\(corner\.x - thick \/ 2 - ([\d.]+)\) corner\.y/, file);
  if (pastUp !== pastLeft) throw new Error(`${file}: the two creases run past the board by ${pastUp} and ${pastLeft}; this check reads one distance`);
  return {
    boardName: only(source, BOARD, file)[1],
    zoom: numberIn(source, /let zoom = ([\d.]+);/, file),
    corner: [Number(corner[1]), Number(corner[2])],
    across: Number(reach[1]),
    down: Number(reach[2]),
    past: pastUp,
    pageRight: Number(page[1]),
    pageFoot: Number(page[2]),
  };
}

/** A copy of the project whose section names another row of the table. */
function sectionCopy(label: string, boardName: string): string {
  const folder = join(scratch, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(project, 'parts'), join(folder, 'parts'), { recursive: true });
  cpSync(join(project, 'data'), join(folder, 'data'), { recursive: true });
  const file = join(project, 'section.pathogen');
  const source = readFileSync(file, 'utf8');
  only(source, BOARD, file);
  writeFileSync(join(folder, 'section.pathogen'), source.replace(BOARD, `kit.boardNamed(table.boards, '${boardName}')`));
  return folder;
}

interface SectionFacts {
  board: { name: string; caliper: number; 'panel allowance': number; 'height allowance': number; 'has numbers of its own': boolean };
  'drawn at this many times its size': number;
  'where the two creases cross, in the drawing': string;
  'the board, drawn thick': number;
  "the wall's inner face, in the drawing (x)": number;
  "the inner flap's lower face, in the drawing (y)": number;
  'the corner of the room asked for, in the drawing': string;
  "the room asked for starts this far from the wall's crease (half the panel allowance)": number;
  "the room asked for starts this far from the closed end's crease (half the height allowance)": number;
  "the dots lie this far inside the wall's inner face": number;
  "the dots lie this far inside the inner flap's lower face": number;
  'so the box is longer and wider than asked by (twice the first)': number;
  'and higher than asked by (twice the second)': number;
  'the dots lie exactly on both faces': boolean;
  'page width': number;
  'page height': number;
  lettering: string[];
}

/**
 * The section, against sums made here. The board is worked from the corner outwards: a wall
 * one caliper wide with the upright crease down its middle, the outer flap one caliper thick
 * above the level crease, the inner flap one caliper thick below it. The dotted line is
 * worked from the row's two allowances, and then measured against the board as drawn.
 */
function checkSection(label: string, svg: string, want: SectionAsked, board: Board): SectionFacts {
  const [cx, cy] = want.corner;
  const zoom = want.zoom;
  const thick = board.caliper * zoom;
  const right = cx + want.across;
  const foot = cy + want.down;
  const innerFace = cx + thick / 2;
  const outerFace = cx - thick / 2;
  const flapTop = cy - thick;
  const flapFoot = cy + thick;

  check(`${label}: the picture is drawn larger than life, and the board shows in it`, zoom > 1 && thick > 0 && want.across > thick && want.down > thick, `${zoom} times, the board ${show(thick)} thick in a picture ${want.across} by ${want.down}`);

  // ── The wall and the outer flap: one piece of board, an L.
  const wallSubs = subpathsOf(layerData(svg, 'wall'));
  check(`${label}: the wall layer is one closed outline`, wallSubs.length === 1 && wallSubs[0].closed, `${wallSubs.length} subpaths${wallSubs[0] ? `, ${wallSubs[0].closed ? 'closed' : 'open'}` : ''}`);
  let ring: Point[] = wallSubs[0]?.points ?? [];
  if (ring.length > 1 && samePoint(ring[0], ring[ring.length - 1])) ring = ring.slice(0, -1);
  const ell: Point[] = [
    [outerFace, flapTop],
    [right, flapTop],
    [right, cy],
    [innerFace, cy],
    [innerFace, foot],
    [outerFace, foot],
  ];
  const missing = ell.filter((p) => !ring.some((q) => samePoint(p, q)));
  const extra = ring.filter((p) => !ell.some((q) => samePoint(p, q)));
  check(
    `${label}: its corners are the six of an L: a wall ${show(thick)} wide from the top of the flap to the picture's foot, and a flap ${show(thick)} thick from the wall's outer face to the picture's right edge`,
    ring.length === 6 && missing.length === 0 && extra.length === 0,
    `${ring.map(showPoint).join(' ')}; worked out ${ell.map(showPoint).join(' ')}`,
  );
  const sides = segmentsOf({ points: ring, closed: true });
  check(`${label}: every side of it is upright or level`, sides.length === 6 && sides.every(([a, b]) => near(a[0], b[0]) !== near(a[1], b[1])), `${sides.length} sides`);
  const ellArea = thick * (foot - flapTop) + thick * (right - innerFace);
  check(`${label}: it encloses the wall's area and the flap's, counted once where they join`, near(shoelace(ring), ellArea), `${show(shoelace(ring))} enclosed, ${show(ellArea)} worked out`);

  // ── The creases.
  const creaseSubs = subpathsOf(layerData(svg, 'crease'));
  const creases = creaseSubs.flatMap(segmentsOf);
  const upright = creases.filter(([a, b]) => near(a[0], b[0]) && !near(a[1], b[1]));
  const level = creases.filter(([a, b]) => near(a[1], b[1]) && !near(a[0], b[0]));
  check(`${label}: two creases, one upright and one level, each a straight line drawn once`, creaseSubs.length === 2 && creaseSubs.every((sub) => !sub.closed && sub.points.length === 2) && upright.length === 1 && level.length === 1, `${creaseSubs.length} lines, ${upright.length} upright, ${level.length} level`);
  check(`${label}: both are dashed`, /data-layer-name="crease"[^>]*stroke-dasharray="[^"]+"/.test(svg));
  const creaseX = upright.length === 1 ? upright[0][0][0] : Number.NaN;
  const creaseY = level.length === 1 ? level[0][0][1] : Number.NaN;
  check(`${label}: the two creases cross at the program's corner, ${showPoint(want.corner)}`, near(creaseX, cx) && near(creaseY, cy), `they cross at ${showPoint([creaseX, creaseY])}`);
  if (upright.length === 1 && level.length === 1) {
    const ys = [upright[0][0][1], upright[0][1][1]].sort((a, b) => a - b);
    const xs = [level[0][0][0], level[0][1][0]].sort((a, b) => a - b);
    check(`${label}: the upright crease runs from ${want.past} above the board to the picture's foot`, near(ys[0], flapTop - want.past) && near(ys[1], foot), `${show(ys[0])} to ${show(ys[1])}; worked out ${show(flapTop - want.past)} to ${show(foot)}`);
    check(`${label}: the level crease runs from ${want.past} left of the board to the picture's right edge`, near(xs[0], outerFace - want.past) && near(xs[1], right), `${show(xs[0])} to ${show(xs[1])}; worked out ${show(outerFace - want.past)} to ${show(right)}`);
    check(`${label}: each crease crosses the other, neither stopping at it`, ys[0] < creaseY && creaseY < ys[1] && xs[0] < creaseX && creaseX < xs[1]);
  }

  // ── The board against the creases, read off the drawing.
  const atFoot = ring.filter((p) => near(p[1], foot)).map((p) => p[0]).sort((a, b) => a - b);
  const atRight = ring.filter((p) => near(p[0], right)).map((p) => p[1]).sort((a, b) => a - b);
  const faces = atFoot.length === 2 && atRight.length === 2;
  check(
    `${label}: the wall is one caliper wide at this scale, ${show(thick)}, and the upright crease runs down its middle`,
    faces && near(atFoot[1] - atFoot[0], thick) && near((atFoot[0] + atFoot[1]) / 2, creaseX),
    faces ? `faces at x ${show(atFoot[0])} and ${show(atFoot[1])}, crease at x ${show(creaseX)}` : `${atFoot.length} corners at the picture's foot`,
  );
  check(
    `${label}: the outer flap is one caliper thick at this scale, and its lower face lies along the level crease`,
    faces && near(atRight[1] - atRight[0], thick) && near(atRight[1], creaseY),
    faces ? `faces at y ${show(atRight[0])} and ${show(atRight[1])}, crease at y ${show(creaseY)}` : `${atRight.length} corners at the picture's right edge`,
  );
  check(`${label}: drawn ${zoom} times its size, the board measures its caliper, ${show(board.caliper)}`, faces && near((atFoot[1] - atFoot[0]) / zoom, board.caliper) && near((atRight[1] - atRight[0]) / zoom, board.caliper), faces ? `${show((atFoot[1] - atFoot[0]) / zoom)} and ${show((atRight[1] - atRight[0]) / zoom)}` : '');

  // ── The inner flap.
  const under = rectsOf(svg, 'under');
  const innerFlap: Rect = [innerFace, cy, right, flapFoot];
  check(`${label}: the under layer is one rectangle, the inner flap: one caliper thick, directly below the level crease, from the wall's inner face to the picture's right edge`, under.length === 1 && sameRect(under[0], innerFlap), `${under.map(showRect).join('; ')}; worked out ${showRect(innerFlap)}`);
  const flap = under.length === 1 ? under[0] : null;
  if (flap && faces) {
    check(`${label}: as drawn, the inner flap's upper face is the level crease and its end is the wall's inner face`, near(flap[1], creaseY) && near(flap[0], atFoot[1]) && near(flap[3] - flap[1], atRight[1] - atRight[0]) && near(flap[2], right), `the flap ${showRect(flap)}`);
    const shared = sides.reduce((sum, side) => sum + sharedLength(side, [[flap[0], flap[1]], [flap[2], flap[1]]]) + sharedLength(side, [[flap[0], flap[1]], [flap[0], flap[3]]]), 0);
    check(`${label}: the inner flap touches the board above it along its whole length, and the wall beside it along its whole thickness, without overlapping either`, near(shared, flap[2] - flap[0] + (flap[3] - flap[1])) && !insideRing(ring, (flap[0] + flap[2]) / 2, (flap[1] + flap[3]) / 2), `${show(shared)} shared of ${show(flap[2] - flap[0] + (flap[3] - flap[1]))}`);
  }
  check(`${label}: the wall and the inner flap are in one group, boards`, /<g data-layer-name="boards"[^>]*>\s*<path data-layer-name="wall"[^>]*\/>\s*<path data-layer-name="under"[^>]*\/>\s*<\/g>/.test(svg));

  // ── The room asked for: half of each allowance in from the creases.
  const room: Point = [cx + (board.panel / 2) * zoom, cy + (board.height / 2) * zoom];
  const askedSubs = subpathsOf(layerData(svg, 'asked'));
  const dots = askedSubs.length === 1 ? askedSubs[0] : null;
  check(`${label}: the asked layer is one line with one corner, drawn open`, dots !== null && !dots.closed && dots.points.length === 3, dots ? `${dots.points.length} points, ${dots.closed ? 'closed' : 'open'}` : `${askedSubs.length} subpaths`);
  check(`${label}: it is dotted`, /data-layer-name="asked"[^>]*stroke-dasharray="[^"]+"/.test(svg));
  const drawnRoom: Point = dots && dots.points.length === 3 ? dots.points[1] : [Number.NaN, Number.NaN];
  check(
    `${label}: its corner is the crossing of the creases plus half the panel allowance across and half the height allowance down, each ${zoom} times: ${showPoint(room)}`,
    samePoint(drawnRoom, room),
    `drawn at ${showPoint(drawnRoom)}; the allowances ${show(board.panel)} and ${show(board.height)}`,
  );
  if (dots && dots.points.length === 3) {
    check(`${label}: from its corner the dotted line runs straight down to the picture's foot and straight across to its right edge`, [dots.points[0], dots.points[2]].some((p) => samePoint(p, [room[0], foot])) && [dots.points[0], dots.points[2]].some((p) => samePoint(p, [right, room[1]])), dots.points.map(showPoint).join(' '));
  }
  // Measured on the drawing: from the wall's inner face as drawn, and the inner flap's lower face as drawn.
  const inFromWall = faces ? drawnRoom[0] - atFoot[1] : Number.NaN;
  const inFromFlap = flap ? drawnRoom[1] - flap[3] : Number.NaN;
  const wantFromWall = ((board.panel - board.caliper) / 2) * zoom;
  const wantFromFlap = ((board.height - board.caliper * 2) / 2) * zoom;
  check(
    `${label}: measured on the drawing, the dots are half of (panel allowance less one caliper) inside the wall's inner face and half of (height allowance less two calipers) inside the inner flap's lower face`,
    near(inFromWall, wantFromWall) && near(inFromFlap, wantFromFlap),
    `${show(inFromWall)} and ${show(inFromFlap)} in the drawing, ${show(inFromWall / zoom)} and ${show(inFromFlap / zoom)} at life size; worked out ${show(wantFromWall / zoom)} and ${show(wantFromFlap / zoom)}`,
  );
  const onFaces = near(inFromWall, 0) && near(inFromFlap, 0);
  if (!board.ownNumbers) {
    check(`${label}: for a row on the kit's rule the dots lie exactly on the board's faces: the corner of the room asked for is the corner of the room the board leaves`, onFaces, `${show(inFromWall)} and ${show(inFromFlap)} off them`);
    check(`${label}: on the rule the room starts half a caliper from the wall's crease and a whole caliper from the closed end's`, near(board.panel / 2, board.caliper / 2) && near(board.height / 2, board.caliper), `${show(board.panel / 2)} and ${show(board.height / 2)} for a caliper of ${show(board.caliper)}`);
  } else {
    check(`${label}: with numbers of its own, the dots are in the room and not in the board`, inFromWall >= -1e-9 && inFromFlap >= -1e-9, `${show(inFromWall)} and ${show(inFromFlap)}`);
  }

  // ── The lettering.
  const words = letteringOf(svg);
  const one = (text: string): Lettering | null => {
    const found = words.filter((word) => word.text === text);
    return found.length === 1 ? found[0] : null;
  };
  const within = (word: Lettering | null, rect: Rect): boolean => word !== null && word.x > rect[0] && word.x < rect[2] && word.y > rect[1] && word.y < rect[3];
  check(`${label}: "outer flap" is lettered on the outer flap`, within(one('outer flap'), [innerFace, flapTop, right, cy]));
  check(`${label}: "inner flap" is lettered on the inner flap`, within(one('inner flap'), innerFlap));
  check(`${label}: "the room inside" is lettered in the room, below the inner flap and inside the dotted line`, within(one('the room inside'), [Math.max(innerFace, room[0]), Math.max(flapFoot, room[1]), right, foot]));
  const sideWall = one('side wall');
  check(`${label}: "side wall" is lettered beside the wall, outside the box and below the flaps`, sideWall !== null && sideWall.x > 0 && sideWall.x < outerFace && sideWall.y > cy && sideWall.y < foot, sideWall ? `at ${showPoint([sideWall.x, sideWall.y])}` : 'not once');
  const sentences = [`Side wall: the room starts ${show(board.panel / 2)} from the crease.`, `Closed end: ${show(board.height / 2)}. The board is ${show(board.caliper)} thick.`];
  for (const sentence of sentences) {
    const found = one(sentence);
    check(`${label}: lettered "${sentence}", below the picture`, found !== null && found.y > foot, words.map((word) => `"${word.text}"`).join(', '));
  }
  check(`${label}: six pieces of lettering`, words.length === 6, `${words.length}`);
  const frayed = words.filter((word) => residue(word.text).length > 0 || /\d\.\d{7,}/.test(word.text));
  check(`${label}: no lettering shows a number with floating-point residue`, frayed.length === 0, frayed.map((word) => `"${word.text}"`).join(', '));

  // ── The page.
  const page = pageOf(svg);
  const pageWidth = right + want.pageRight;
  const pageHeight = foot + want.pageFoot;
  check(`${label}: the page is the ViewBox the program works out: the picture's right edge and ${want.pageRight}, its foot and ${want.pageFoot}`, page !== null && page.x === 0 && page.y === 0 && near(page.width, pageWidth) && near(page.height, pageHeight), page ? `${page.width} by ${page.height}; worked out ${show(pageWidth)} by ${show(pageHeight)}` : 'no viewBox');
  const paper = rectsOf(svg, 'paper');
  check(`${label}: the paper is the whole page`, paper.length === 1 && sameRect(paper[0], [0, 0, pageWidth, pageHeight]), paper.map(showRect).join('; '));
  const everything = [...ring, ...creases.flat(), ...(dots?.points ?? [])];
  check(`${label}: every point of the board, the creases and the dotted line is on the page`, everything.length > 0 && everything.every(([x, y]) => x >= 0 && y >= 0 && x <= pageWidth && y <= pageHeight));

  return {
    board: { name: board.name, caliper: board.caliper, 'panel allowance': tidy(board.panel), 'height allowance': tidy(board.height), 'has numbers of its own': board.ownNumbers },
    'drawn at this many times its size': zoom,
    'where the two creases cross, in the drawing': `${show(cx)}, ${show(cy)}`,
    'the board, drawn thick': tidy(thick),
    "the wall's inner face, in the drawing (x)": tidy(innerFace),
    "the inner flap's lower face, in the drawing (y)": tidy(flapFoot),
    'the corner of the room asked for, in the drawing': `${show(room[0])}, ${show(room[1])}`,
    "the room asked for starts this far from the wall's crease (half the panel allowance)": tidy(board.panel / 2),
    "the room asked for starts this far from the closed end's crease (half the height allowance)": tidy(board.height / 2),
    "the dots lie this far inside the wall's inner face": tidy(inFromWall / zoom),
    "the dots lie this far inside the inner flap's lower face": tidy(inFromFlap / zoom),
    'so the box is longer and wider than asked by (twice the first)': tidy((inFromWall / zoom) * 2),
    'and higher than asked by (twice the second)': tidy((inFromFlap / zoom) * 2),
    'the dots lie exactly on both faces': onFaces,
    'page width': tidy(pageWidth),
    'page height': tidy(pageHeight),
    lettering: words.map((word) => word.text),
  };
}

// ─── What the kit refuses ───────────────────────────────────────────────────

function refusal(label: string, inside: Inside, boardName: string, mentions: string[]): string {
  const folder = changedCopy(label, inside, boardName);
  const svg = join(folder, 'main.svg');
  const run = compile(join(folder, 'main.pathogen'), svg);
  const said = run.stderr.trim();
  check(`${label}: the compile stops, and writes no drawing`, run.status !== 0 && !existsSync(svg), `exit ${run.status}`);
  check(`${label}: the message names ${mentions.map((word) => `"${word}"`).join(', ')}`, mentions.every((word) => said.includes(word)), said);
  return said;
}

// ─── The run ────────────────────────────────────────────────────────────────

const program = new Command();
program
  .name('check-carton')
  .description("Check the carton post's samples by working each thing out a second way.")
  .option('--all', 'print every check, not only the ones that fail')
  .option('--project <folder>', 'check a changed copy of 04-carton instead of the published one; nothing is written beside this script')
  .action((options: { all?: boolean; project?: string }) => {
    everyLine = options.all === true;
    if (options.project) project = join(root, options.project);
    const asPublished = project === published;
    // A changed copy gets scratch folders of its own, so two runs can go at once.
    if (!asPublished) scratch = join(scratch, 'runs', basename(project));
    mkdirSync(join(scratch, 'one-file'), { recursive: true });
    const table = readTable(join(project, 'data', 'board.yaml'));
    const boards = table.boards.map(withAllowances);
    const boardNamed = (name: string): Board => {
      const found = boards.find((board) => board.name === name);
      if (!found) throw new Error(`board.yaml has no row named ${name}`);
      return found;
    };
    check('the table: every caliper, allowance, the joint and the slot is a number above zero', boards.every((board) => board.caliper > 0 && board.panel > 0 && board.height > 0) && table.joint > 0 && table.slot > 0, JSON.stringify(table));
    check('the table: no two rows share a name', new Set(boards.map((board) => board.name)).size === boards.length);
    check('the table: a row with numbers of its own has both, each no smaller than the rule gives', table.boards.every((row) => (row.panel === undefined) === (row.height === undefined) && (row.panel === undefined || row.panel >= row.caliper) && (row.height === undefined || row.height >= row.caliper * 2)));

    // The two programs as published.
    const programs: Record<string, CartonFacts | null> = {};
    const frayed: Record<string, string[]> = {};
    for (const name of ['main', 'large']) {
      const file = join(project, `${name}.pathogen`);
      const want = asked(file);
      const svg = compiled(file, join(scratch, `${name}.svg`));
      const committed = readFileSync(join(project, `${name}.svg`), 'utf8');
      check(`${name}: the drawing beside the program holds what the program draws now`, drawn(svg) === drawn(committed));
      programs[name] = checkCarton(`${name} (${want.inside.long} by ${want.inside.wide} by ${want.inside.high}, ${want.boardName})`, svg, want.inside, boardNamed(want.boardName), table, want.border);
      frayed[`${name}.svg`] = residue(withoutMetadata(committed));
    }
    const twoPrograms = passed + failed;
    console.log(`the two programs as published: ${passed} of ${twoPrograms} checks pass`);

    // Every board against six insides.
    const insides: Inside[] = [
      { long: 300, wide: 200, high: 150 },
      { long: 400, wide: 300, high: 250 },
      { long: 200, wide: 200, high: 100 },
      { long: 600, wide: 200, high: 80 },
      { long: 250, wide: 180, high: 300 },
      { long: 120, wide: 90, high: 60 },
    ];
    const border = asked(join(project, 'main.pathogen')).border;
    const grid: Record<string, { blank: string; room: string; area: string }> = {};
    let gridFrayed = 0;
    for (const board of boards) {
      for (const inside of insides) {
        const label = `${board.name.replace(/\s+/g, '-')}-${inside.long}-${inside.wide}-${inside.high}`;
        const folder = changedCopy(label, inside, board.name);
        const svg = compiled(join(folder, 'main.pathogen'), join(folder, 'main.svg'));
        const found = checkCarton(`${board.name}, ${inside.long} by ${inside.wide} by ${inside.high}`, svg, inside, board, table, border);
        gridFrayed += residue(svg).length;
        if (found) {
          grid[`${board.name}, ${inside.long} by ${inside.wide} by ${inside.high}`] = {
            blank: `${found['blank width']} by ${found['blank height']}`,
            room: `${found['room inside, length (length panel less one caliper)']} by ${found['room inside, width (width panel less one caliper)']} by ${found['room inside, height (body less two calipers: an inner flap inside the crease at each end)']}`,
            area: found['blank area, square metres'],
          };
        }
      }
    }
    console.log(`the grid, ${boards.length} boards by ${insides.length} insides: ${passed + failed - twoPrograms} more checks, ${failed} failures so far`);

    const oneFile = { '01-body': checkBody(), '02-flaps': checkFlaps(), '03-thickness': checkThickness() };

    // The section: as published, then with each other row of the table named in a scratch copy.
    const beforeSection = passed + failed;
    const sectionFile = join(project, 'section.pathogen');
    const sectionWant = sectionAsked(sectionFile);
    const sectionCommitted = readFileSync(join(project, 'section.svg'), 'utf8');
    sameAsCommitted('section', sectionFile, sectionCommitted);
    frayed['section.svg'] = residue(withoutMetadata(sectionCommitted));
    const sectionBoard = boardNamed(sectionWant.boardName);
    check(`section: the board it names, ${sectionWant.boardName}, is a row on the kit's rule, so its picture is the rule's`, !sectionBoard.ownNumbers);
    const sectionPublished = checkSection(`section (${sectionWant.boardName}, ${sectionWant.zoom} times its size)`, sectionCommitted, sectionWant, sectionBoard);
    const sectionOthers: Record<string, SectionFacts> = {};
    for (const board of boards.filter((other) => other.name !== sectionWant.boardName)) {
      const folder = sectionCopy(`section-${board.name.replace(/\s+/g, '-')}`, board.name);
      const svg = compiled(join(folder, 'section.pathogen'), join(folder, 'section.svg'));
      sectionOthers[board.name] = checkSection(`section with '${board.name}' in place of '${sectionWant.boardName}'`, svg, { ...sectionWant, boardName: board.name }, board);
    }
    // Each carton as published, folded up by arithmetic above, has the room the section's dots promise for its board.
    const sections: Record<string, SectionFacts> = { [sectionWant.boardName]: sectionPublished, ...sectionOthers };
    for (const name of ['main', 'large']) {
      const carton = programs[name];
      const section = carton ? sections[carton.board.name] : undefined;
      if (!carton || !section) continue;
      const over = [
        carton['room inside, length (length panel less one caliper)'] - carton.inside.long,
        carton['room inside, width (width panel less one caliper)'] - carton.inside.wide,
        carton['room inside, height (body less two calipers: an inner flap inside the crease at each end)'] - carton.inside.high,
      ];
      check(
        `section: ${name}.pathogen's box (${carton.board.name}), folded up by arithmetic, is larger than asked by twice what the section's dots stand off its board`,
        near(over[0], section['so the box is longer and wider than asked by (twice the first)']) && near(over[1], section['so the box is longer and wider than asked by (twice the first)']) && near(over[2], section['and higher than asked by (twice the second)']),
        `${over.map(show).join(', ')} over; the dots give ${section['so the box is longer and wider than asked by (twice the first)']}, ${section['so the box is longer and wider than asked by (twice the first)']}, ${section['and higher than asked by (twice the second)']}`,
      );
    }
    // The two distances the post states for the C flute row, and the two it doubles them to.
    const cFlute = sections['C flute'];
    check(
      "section with 'C flute': the dots are 0.4 from the wall and 0.75 from the flap (4 and 7.5 in the drawing), and the box 0.8 longer and wider and 1.5 higher",
      cFlute !== undefined &&
        near(cFlute["the dots lie this far inside the wall's inner face"], 0.4) &&
        near(cFlute["the dots lie this far inside the inner flap's lower face"], 0.75) &&
        near(cFlute["the dots lie this far inside the wall's inner face"] * cFlute['drawn at this many times its size'], 4) &&
        near(cFlute["the dots lie this far inside the inner flap's lower face"] * cFlute['drawn at this many times its size'], 7.5) &&
        near(cFlute['so the box is longer and wider than asked by (twice the first)'], 0.8) &&
        near(cFlute['and higher than asked by (twice the second)'], 1.5),
      cFlute ? `${cFlute["the dots lie this far inside the wall's inner face"]} and ${cFlute["the dots lie this far inside the inner flap's lower face"]}; ${cFlute['so the box is longer and wider than asked by (twice the first)']} and ${cFlute['and higher than asked by (twice the second)']}` : 'the table has no row named C flute',
    );
    console.log(`the section, as published and with ${Object.keys(sectionOthers).length} other rows named: ${passed + failed - beforeSection} more checks, ${failed} failures so far`);

    const messages = {
      "a board the table doesn't have ('A flute')": refusal('refused-A-flute', { long: 300, wide: 200, high: 150 }, 'A flute', ['A flute', ...boards.map((board) => board.name)]),
      'an inside wider than it is long (long 200, wide 300, high 100)': refusal('refused-wider-than-long', { long: 200, wide: 300, high: 100 }, 'B flute', ['200', '300']),
    };

    const found = {
      'how these were worked out': 'By check-carton.ts, from board.yaml and the insides asked for, and confirmed against the compiled drawings. Units are millimetres. No value keeps more than six decimal places.',
      table: { joint: table.joint, slot: table.slot, boards: boards.map((board) => ({ name: board.name, caliper: board.caliper, 'panel allowance': tidy(board.panel), 'height allowance': tidy(board.height), 'has numbers of its own': board.ownNumbers })) },
      main: programs.main,
      large: programs.large,
      section: { 'as published': sectionPublished, 'with another row of the table named in its place': sectionOthers },
      'the grid': grid,
      'one-file drawings': oneFile,
      'numbers with floating-point residue in the published drawings (attributes and path data; none is in the lettering)': frayed,
      'numbers with floating-point residue across the grid drawings': gridFrayed,
      messages,
    };
    if (asPublished) {
      writeFileSync(join(here, 'facts.json'), `${JSON.stringify(found, null, 2)}\n`);
      writeFileSync(join(here, 'check-carton-results.json'), `${JSON.stringify(results, null, 2)}\n`);
    }
    console.log(asPublished ? '\nThe numbers the post states (written to facts.json):' : `\nA changed copy was checked (${options.project}): nothing was written.`);
    for (const name of ['main', 'large']) {
      console.log(`  ${name}:`);
      for (const [key, value] of Object.entries(programs[name] ?? {})) console.log(`    ${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`);
    }
    for (const [name, section] of Object.entries(sections)) {
      console.log(`  section, ${name}${name === sectionWant.boardName ? ' (as published)' : ''}:`);
      for (const [key, value] of Object.entries(section)) console.log(`    ${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`);
    }
    console.log('  messages:');
    for (const [key, value] of Object.entries(messages)) console.log(`    ${key}:\n      ${value.split('\n').join('\n      ')}`);
    console.log(`\n${passed} of ${passed + failed} checks pass`);
    if (failed > 0) process.exitCode = 1;
  });
program.parse();
