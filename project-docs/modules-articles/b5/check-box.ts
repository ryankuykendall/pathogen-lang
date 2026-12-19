// Checks the box post's samples by working each thing out a second way.
//
//   npx tsx project-docs/modules-articles/b5/check-box.ts
//
// Nothing here was cut on a machine. What can be checked without one is the
// arithmetic, and that is what this does:
//
//   1. THE CUT LINE. For each sheet in the table and several box sizes, the
//      finished program is compiled and its cut layer read back. Each cut line
//      is moved in by half a kerf (what the beam leaves), and the piece that
//      remains is compared with the piece worked out here, a second way: the
//      kit walks along each edge and steps in and out; this script starts from
//      a rectangle and takes the notches out of it as rectangles.
//   2. THE BOX. The five pieces are stood up in three dimensions as solids one
//      sheet thick. No two may share any volume, and together they must fill
//      the box's shell exactly: outside W by D by H, less the space inside.
//      That is the whole of "the joints fit": every finger has a notch, no
//      corner is claimed twice, none is left empty.
//   3. THE SLOT. The back panel is the front panel with a slot in its top
//      edge: as wide as the program says less a kerf, and round at its foot.
//   4. THE SMALLER SAMPLES. The pulled-apart joint closes with nothing over and
//      nothing short; the wall for two sheets is the wall worked out here; the
//      magnified piece's cut line is half a kerf outside it all the way round.
//   5. THE POST'S NUMBERS. Every count and measurement the post states is
//      printed at the end, and verify-post.ts holds the post to them.
//
// Sources for what the post says about the craft are in sources.md, beside
// this file: each was opened and read on 2026-12-18.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const post = join(root, 'website', 'blog', 'samples', 'post68');
const scratch = join(root, 'tmp', 'b5', 'check');

type Point = [number, number];
interface Ring {
  points: Point[];
  arcs: { from: Point; to: Point; radius: number; sweep: number }[];
}
type Kind = 'plain' | 'finger' | 'notch';
interface Sides {
  top: Kind;
  right: Kind;
  bottom: Kind;
  left: Kind;
}

let passed = 0;
let failed = 0;
let everyLine = false;
const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passed++;
  else failed++;
  results.push({ name, ok, detail });
  // A failure is always printed; a pass only with --all, since there are over 150.
  if (!ok || everyLine) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

// ─── Reading a drawing back ─────────────────────────────────────────────────

/** Every ring of one layer's path data, in page coordinates. */
function ringsOf(d: string): Ring[] {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const arity: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, a: 7, z: 0 };
  const rings: Ring[] = [];
  let ring: Ring | null = null;
  let x = 0;
  let y = 0;
  let i = 0;
  while (i < tokens.length) {
    const command = tokens[i++];
    const lower = command.toLowerCase();
    if (!(lower in arity)) throw new Error(`path command ${command} is not one this check reads`);
    const args = tokens.slice(i, i + arity[lower]).map(Number);
    i += arity[lower];
    const relative = command === lower;
    if (lower === 'm') {
      // "M x y m dx dy" is one start: the second move only shifts it.
      x = relative ? x + args[0] : args[0];
      y = relative ? y + args[1] : args[1];
      if (ring && ring.points.length > 1) rings.push(ring);
      ring = { points: [[x, y]], arcs: [] };
    } else if (lower === 'z') {
      if (ring) rings.push(ring);
      ring = null;
    } else {
      if (!ring) ring = { points: [[x, y]], arcs: [] };
      const from: Point = [x, y];
      if (lower === 'l') {
        x = relative ? x + args[0] : args[0];
        y = relative ? y + args[1] : args[1];
      } else if (lower === 'h') {
        x = relative ? x + args[0] : args[0];
      } else if (lower === 'v') {
        y = relative ? y + args[0] : args[0];
      } else {
        x = relative ? x + args[5] : args[5];
        y = relative ? y + args[6] : args[6];
        ring.arcs.push({ from, to: [x, y], radius: args[0], sweep: args[4] });
      }
      ring.points.push([x, y]);
    }
  }
  if (ring && ring.points.length > 1) rings.push(ring);
  return rings;
}

function layerData(svg: string, layer: string): string {
  const found = svg.match(new RegExp(`<path data-layer-name="${layer}"[^>]* d="([^"]+)"`));
  if (!found) throw new Error(`the drawing has no path layer named ${layer}`);
  return found[1];
}

const near = (a: number, b: number, by = 1e-6): boolean => Math.abs(a - b) <= by;

/** A ring's corners: points that repeat or lie on a straight run are dropped. */
function corners(points: Point[]): Point[] {
  let kept = points.filter((p, i) => i === 0 || !(near(p[0], points[i - 1][0]) && near(p[1], points[i - 1][1])));
  if (kept.length > 1 && near(kept[0][0], kept[kept.length - 1][0]) && near(kept[0][1], kept[kept.length - 1][1])) kept = kept.slice(0, -1);
  return kept.filter((p, i) => {
    const before = kept[(i + kept.length - 1) % kept.length];
    const after = kept[(i + 1) % kept.length];
    const cross = (p[0] - before[0]) * (after[1] - p[1]) - (p[1] - before[1]) * (after[0] - p[0]);
    return Math.abs(cross) > 1e-9;
  });
}

/**
 * A ring of straight, upright and level sides moved out by `by` all the way
 * round (in, for a negative `by`). The ring runs clockwise on the screen.
 */
function grown(points: Point[], by: number): Point[] {
  const ring = corners(points);
  return ring.map((p, i) => {
    const before = ring[(i + ring.length - 1) % ring.length];
    const after = ring[(i + 1) % ring.length];
    let dx = 0;
    let dy = 0;
    for (const [from, to] of [[before, p], [p, after]] as [Point, Point][]) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      // Outward of a clockwise side, y pointing down: its direction turned a quarter turn left.
      dx += ((to[1] - from[1]) / length) * by;
      dy += (-(to[0] - from[0]) / length) * by;
    }
    return [p[0] + dx, p[1] + dy] as Point;
  });
}

function inside(points: Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) hit = !hit;
  }
  return hit;
}

const area = (points: Point[]): number => Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0) / 2);

// ─── Working a piece out a second way ───────────────────────────────────────

/** How many fingers and notches an edge has: the kit's rule, written again. */
function parts(length: number, thickness: number): number {
  // Math.round rounds a half up, as Pathogen's round does.
  let fit = Math.round(length / (thickness * 3));
  if (fit % 2 === 0) fit += 1;
  return Math.max(3, fit);
}

type Rect = [x0: number, y0: number, x1: number, y1: number];

/** The notches of a panel, as rectangles to take out of its rectangle. */
function notches(width: number, height: number, thickness: number, sides: Sides): Rect[] {
  const out: Rect[] = [];
  const along = (kind: Kind, length: number, place: (from: number, to: number) => Rect): void => {
    if (kind === 'plain') return;
    const count = parts(length, thickness);
    const step = length / count;
    for (let index = 0; index < count; index++) {
      // An edge that starts with a finger has its notches at 1, 3, 5…; its mate at 0, 2, 4….
      if (index % 2 === (kind === 'finger' ? 1 : 0)) out.push(place(index * step, (index + 1) * step));
    }
  };
  along(sides.top, width, (from, to) => [from, 0, to, thickness]);
  along(sides.bottom, width, (from, to) => [from, height - thickness, to, height]);
  along(sides.left, height, (from, to) => [0, from, thickness, to]);
  along(sides.right, height, (from, to) => [width - thickness, from, width, to]);
  return out;
}

/** Is a point of a panel's rectangle wood? */
function isWood(x: number, y: number, width: number, height: number, cut: Rect[]): boolean {
  if (x < 0 || y < 0 || x > width || y > height) return false;
  return !cut.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
}

/** The middles of every cell of the grid that these coordinates rule. */
function cells(xs: number[], ys: number[]): { x: number; y: number; w: number; h: number }[] {
  const tidy = (values: number[]): number[] => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.filter((v, i) => i === 0 || v - sorted[i - 1] > 1e-7);
  };
  const out: { x: number; y: number; w: number; h: number }[] = [];
  const cx = tidy(xs);
  const cy = tidy(ys);
  for (let i = 0; i + 1 < cx.length; i++) {
    for (let j = 0; j + 1 < cy.length; j++) {
      out.push({ x: (cx[i] + cx[i + 1]) / 2, y: (cy[j] + cy[j + 1]) / 2, w: cx[i + 1] - cx[i], h: cy[j + 1] - cy[j] });
    }
  }
  return out;
}

/**
 * How much of a panel differs between the piece a ring encloses and the
 * piece worked out here, as an area. `ring` is in the panel's own
 * coordinates, its rectangle's corner at (0, 0).
 */
function differs(ring: Point[], width: number, height: number, thickness: number, sides: Sides): number {
  const cut = notches(width, height, thickness, sides);
  const xs = [0, width, ...cut.flatMap((r) => [r[0], r[2]]), ...ring.map((p) => p[0])];
  const ys = [0, height, ...cut.flatMap((r) => [r[1], r[3]]), ...ring.map((p) => p[1])];
  let wrong = 0;
  for (const cell of cells(xs, ys)) {
    if (inside(ring, cell.x, cell.y) !== isWood(cell.x, cell.y, width, height, cut)) wrong += cell.w * cell.h;
  }
  return wrong;
}

// ─── The finished box ───────────────────────────────────────────────────────

interface Box {
  width: number;
  depth: number;
  height: number;
}
interface Sheet {
  name: string;
  thickness: number;
  kerf: number;
}

const LONG: Sides = { top: 'plain', right: 'finger', bottom: 'notch', left: 'finger' };
const SHORT: Sides = { top: 'plain', right: 'notch', bottom: 'notch', left: 'notch' };
const BASE: Sides = { top: 'finger', right: 'finger', bottom: 'finger', left: 'finger' };

function readTable(): Sheet[] {
  const [, ...rows] = readFileSync(join(post, '04-box', 'data', 'materials.csv'), 'utf8').trim().split('\n');
  return rows.map((row) => {
    const [name, thickness, kerf] = row.split(',');
    return { name, thickness: Number(thickness), kerf: Number(kerf) };
  });
}

/** The finished program's drawing for another sheet and another box. */
function compileBox(sheet: string, box: Box, label: string): string {
  const folder = join(scratch, label);
  mkdirSync(folder, { recursive: true });
  cpSync(join(post, '04-box', 'parts'), join(folder, 'parts'), { recursive: true });
  cpSync(join(post, '04-box', 'data'), join(folder, 'data'), { recursive: true });
  let source = readFileSync(join(post, '04-box', 'main.pathogen'), 'utf8');
  const swap = (pattern: RegExp, to: string): void => {
    if (!pattern.test(source)) throw new Error(`main.pathogen no longer has ${pattern}`);
    source = source.replace(pattern, to);
  };
  swap(/kit\.sheetNamed\(materials, '[^']+'\)/, `kit.sheetNamed(materials, '${sheet}')`);
  swap(/width: 120,\n {2}depth: 80,\n {2}height: 50,/, `width: ${box.width},\n  depth: ${box.depth},\n  height: ${box.height},`);
  writeFileSync(join(folder, 'main.pathogen'), source);
  const svg = join(folder, 'main.svg');
  const run = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, 'main.pathogen'), `--output-svg-file=${svg}`], { cwd: root, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`${label} did not compile: ${run.stderr}`);
  return readFileSync(svg, 'utf8');
}

type Solid = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];

/** A panel as solids: its wood, cell by cell, stood where `place` puts it. */
function solids(width: number, height: number, thickness: number, sides: Sides, place: (u0: number, v0: number, u1: number, v1: number) => Solid): Solid[] {
  const cut = notches(width, height, thickness, sides);
  const xs = [0, width, ...cut.flatMap((r) => [r[0], r[2]])];
  const ys = [0, height, ...cut.flatMap((r) => [r[1], r[3]])];
  return cells(xs, ys)
    .filter((cell) => isWood(cell.x, cell.y, width, height, cut))
    .map((cell) => place(cell.x - cell.w / 2, cell.y - cell.h / 2, cell.x + cell.w / 2, cell.y + cell.h / 2));
}

function shared(a: Solid, b: Solid): number {
  const x = Math.min(a[3], b[3]) - Math.max(a[0], b[0]);
  const y = Math.min(a[4], b[4]) - Math.max(a[1], b[1]);
  const z = Math.min(a[5], b[5]) - Math.max(a[2], b[2]);
  return x > 1e-9 && y > 1e-9 && z > 1e-9 ? x * y * z : 0;
}

function checkBox(sheet: Sheet, box: Box): void {
  const label = `${sheet.name}, ${box.width} by ${box.depth} by ${box.height}`;
  const svg = compileBox(sheet.name, box, `${sheet.name}-${box.width}-${box.depth}-${box.height}`);
  const rings = ringsOf(layerData(svg, 'cut'));
  check(`${label}: five cut lines`, rings.length === 5, `${rings.length}`);
  if (rings.length !== 5) return;

  // 0. Every cut line is on the page, 15 or more from its edge.
  const page = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const points = rings.flatMap((ring) => ring.points);
  const onPage = page !== null && points.every(([x, y]) => x >= 15 && y >= 15 && x <= Number(page[1]) - 15 && y <= Number(page[2]) - 15);
  check(`${label}: every panel is on the page, clear of its edge`, onPage, page ? `page ${page[1]} by ${page[2]}` : 'no viewBox');

  // Where the program puts each panel's corner, read from its own numbers.
  const gap = 8;
  const edge = 16;
  const lower = edge + box.height + gap;
  const t = sheet.thickness;
  const panels: { name: string; at: Point; width: number; height: number; sides: Sides }[] = [
    { name: 'front', at: [edge, edge], width: box.width, height: box.height, sides: LONG },
    { name: 'back', at: [edge + box.width + gap, edge], width: box.width, height: box.height, sides: LONG },
    { name: 'left', at: [edge, lower], width: box.depth, height: box.height, sides: SHORT },
    { name: 'right', at: [edge + box.depth + gap, lower], width: box.depth, height: box.height, sides: SHORT },
    { name: 'base', at: [edge + (box.depth + gap) * 2, lower], width: box.width, height: box.depth, sides: BASE },
  ];

  // 1. Each cut line, moved in by half a kerf, is the piece worked out here.
  let worst = 0;
  panels.forEach((panel, index) => {
    if (panel.name === 'back') return;
    const piece = grown(rings[index].points, -sheet.kerf / 2).map(([x, y]) => [x - panel.at[0], y - panel.at[1]] as Point);
    worst = Math.max(worst, differs(piece, panel.width, panel.height, t, panel.sides));
  });
  check(`${label}: each cut line is half a kerf outside the piece worked out a second way`, worst < 1e-6, `largest difference ${worst.toExponential(1)} square units`);

  // 2. The five pieces, stood up, fill the box's shell and share nothing.
  const { width: W, depth: D, height: H } = box;
  const stood: Record<string, Solid[]> = {
    base: solids(W, D, t, BASE, (u0, v0, u1, v1) => [u0, v0, 0, u1, v1, t]),
    front: solids(W, H, t, LONG, (u0, v0, u1, v1) => [u0, 0, H - v1, u1, t, H - v0]),
    back: solids(W, H, t, LONG, (u0, v0, u1, v1) => [u0, D - t, H - v1, u1, D, H - v0]),
    left: solids(D, H, t, SHORT, (u0, v0, u1, v1) => [0, u0, H - v1, t, u1, H - v0]),
    right: solids(D, H, t, SHORT, (u0, v0, u1, v1) => [W - t, u0, H - v1, W, u1, H - v0]),
  };
  let overlap = 0;
  const names = Object.keys(stood);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      for (const a of stood[names[i]]) for (const b of stood[names[j]]) overlap += shared(a, b);
    }
  }
  const volume = names.reduce((sum, name) => sum + stood[name].reduce((s, b) => s + (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]), 0), 0);
  const shell = W * D * H - (W - 2 * t) * (D - 2 * t) * (H - t);
  check(`${label}: no two pieces share any wood`, overlap < 1e-9, `${overlap.toExponential(1)} cubic units shared`);
  check(`${label}: together the pieces fill the shell`, near(volume, shell, 1e-6), `${volume.toFixed(3)} of ${shell.toFixed(3)} cubic units`);

  // 3. The back panel is the front panel with a slot.
  const front = corners(rings[0].points).map(([x, y]) => [x - panels[0].at[0], y - panels[0].at[1]] as Point);
  const back = rings[1];
  const slot = { width: 10, depth: 18 };
  const k = sheet.kerf;
  check(`${label}: the back panel's slot has one arc`, back.arcs.length === 1, `${back.arcs.length}`);
  if (back.arcs.length === 1) {
    const arc = back.arcs[0];
    const left = Math.min(arc.from[0], arc.to[0]) - panels[1].at[0];
    const right = Math.max(arc.from[0], arc.to[0]) - panels[1].at[0];
    const foot = arc.from[1] - panels[1].at[1] + arc.radius;
    check(`${label}: the slot is cut ${(slot.width - k).toFixed(2)} wide, a kerf less than drawn`, near(right - left, slot.width - k) && near(arc.radius, (slot.width - k) / 2), `${(right - left).toFixed(4)}`);
    check(`${label}: the slot is in the middle of the panel`, near((left + right) / 2, W / 2), `${((left + right) / 2).toFixed(4)}`);
    check(`${label}: the slot's foot is cut ${(slot.depth - k / 2).toFixed(3)} down, half a kerf short of its depth`, near(foot, slot.depth - k / 2), `${foot.toFixed(4)}`);
    const frontSet = new Set(front.map(([x, y]) => `${x.toFixed(5)},${y.toFixed(5)}`));
    const backOnly = corners(back.points)
      .map(([x, y]) => [x - panels[1].at[0], y - panels[1].at[1]] as Point)
      .filter(([x, y]) => !frontSet.has(`${x.toFixed(5)},${y.toFixed(5)}`));
    check(`${label}: but for the slot, the back panel is the front panel`, backOnly.every(([x]) => x > left - 1e-6 && x < right + 1e-6), `${backOnly.length} corners of its own`);
  }
}

// ─── The smaller samples ────────────────────────────────────────────────────

function checkFingers(): void {
  const svg = readFileSync(join(post, '01-fingers.svg'), 'utf8');
  const rings = ringsOf(layerData(svg, 'boards')).map((ring) => corners(ring.points));
  check('the pulled-apart joint: four boards', rings.length === 4, `${rings.length}`);
  if (rings.length !== 4) return;
  const tall = 24;
  const apart = 10;
  [3, 6].forEach((thickness, pair) => {
    const upper = rings[pair * 2];
    // Push the lower board up by what the sample pulled it down, and the joint closes.
    const lower = rings[pair * 2 + 1].map(([x, y]) => [x, y - apart] as Point);
    const xs = [...upper, ...lower].map((p) => p[0]);
    const ys = [...upper, ...lower].map((p) => p[1]);
    let twice = 0;
    let empty = 0;
    for (const cell of cells(xs, ys)) {
      const count = Number(inside(upper, cell.x, cell.y)) + Number(inside(lower, cell.x, cell.y));
      if (count === 2) twice += cell.w * cell.h;
      if (count === 0) empty += cell.w * cell.h;
    }
    const whole = 120 * (tall * 2 - thickness);
    check(`the pulled-apart joint, sheet ${thickness}: pushed together, no wood is in two boards and no gap is left`, twice < 1e-9 && empty < 1e-9 && near(area(upper) + area(lower), whole), `${twice} shared, ${empty} empty, ${area(upper) + area(lower)} of ${whole}`);
    const fingers = upper.filter(([, y]) => near(y, Math.max(...upper.map((p) => p[1])))).length / 2 + lower.filter(([, y]) => near(y, Math.min(...lower.map((p) => p[1])))).length / 2;
    check(`the pulled-apart joint, sheet ${thickness}: ${parts(120, thickness)} fingers and notches along it`, fingers === parts(120, thickness), `${fingers}`);
  });
}

function checkSheets(table: Sheet[]): void {
  const svg = readFileSync(join(post, '02-sheets', 'main.svg'), 'utf8');
  const rings = ringsOf(layerData(svg, 'parts'));
  check('the wall for two sheets: two walls', rings.length === 2, `${rings.length}`);
  ['birch-3', 'mdf-6'].forEach((name, index) => {
    const sheet = table.find((row) => row.name === name);
    if (!sheet || !rings[index]) return check(`the wall for ${name}`, false, 'no such row or wall');
    const at: Point = [index === 0 ? 20 : 160, 20];
    const piece = corners(rings[index].points).map(([x, y]) => [x - at[0], y - at[1]] as Point);
    const wrong = differs(piece, 120, 45, sheet.thickness, LONG);
    check(`the wall for ${name} is the wall worked out a second way`, wrong < 1e-6, `difference ${wrong.toExponential(1)} square units`);
  });
}

function checkKerf(table: Sheet[]): void {
  const svg = readFileSync(join(post, '03-kerf', 'main.svg'), 'utf8');
  const sheet = table.find((row) => row.name === 'birch-3');
  if (!sheet) return check('the magnified piece', false, 'no birch-3 row');
  const times = 20;
  const piece = corners(ringsOf(layerData(svg, 'parts'))[0].points);
  const line = corners(ringsOf(layerData(svg, 'cut'))[0].points);
  const expected = grown(piece, (sheet.kerf * times) / 2);
  const same = expected.length === line.length && expected.every((p) => line.some((q) => near(p[0], q[0]) && near(p[1], q[1])));
  check('the magnified piece: its cut line is half a kerf outside it all the way round', same, `${line.length} corners`);
  const burnt = svg.match(/data-layer-name="burnt"[^>]*stroke-width="([^"]+)"/);
  check('the magnified piece: the burnt band is one kerf wide', burnt !== null && near(Number(burnt[1]), sheet.kerf * times), burnt ? burnt[1] : 'no stroke-width');
  const xs = piece.map((p) => p[0]);
  const notchLine = line.filter(([, y]) => y > Math.min(...line.map((p) => p[1])) + 1 && y < Math.max(...line.map((p) => p[1])) - 1).map((p) => p[0]);
  const notchPiece = piece.filter(([, y]) => y > Math.min(...piece.map((p) => p[1])) + 1 && y < Math.max(...piece.map((p) => p[1])) - 1).map((p) => p[0]);
  const drawn = (Math.max(...notchPiece) - Math.min(...notchPiece)) / times;
  const cut = (Math.max(...notchLine) - Math.min(...notchLine)) / times;
  check('the magnified piece: the notch is 4 wide and is cut 3.85 wide', near(drawn, 4) && near(cut, 4 - sheet.kerf), `${drawn} and ${cut}`);
  const whole = (Math.max(...xs) - Math.min(...xs)) / times;
  const wholeCut = (Math.max(...line.map((p) => p[0])) - Math.min(...line.map((p) => p[0]))) / times;
  check('the magnified piece: the piece is 12 wide and is cut 12.15 wide', near(whole, 12) && near(wholeCut, 12 + sheet.kerf), `${whole} and ${wholeCut}`);
}

// ─── The post's numbers ─────────────────────────────────────────────────────

function facts(table: Sheet[]): Record<string, string | number> {
  const birch = table.find((row) => row.name === 'birch-3') as Sheet;
  const mdf = table.find((row) => row.name === 'mdf-6') as Sheet;
  const box = { width: 120, depth: 80, height: 50 };
  const step = (length: number, sheet: Sheet): number => length / parts(length, sheet.thickness);
  return {
    'sheets in the table': table.length,
    'pulled-apart joint, sheet 3: parts': parts(120, 3),
    'pulled-apart joint, sheet 6: parts': parts(120, 6),
    'wall 120 by 45, birch-3: parts along the foot': parts(120, birch.thickness),
    'wall 120 by 45, birch-3: parts up a side': parts(45, birch.thickness),
    'wall 120 by 45, mdf-6: parts along the foot': parts(120, mdf.thickness),
    'wall 120 by 45, mdf-6: parts up a side': parts(45, mdf.thickness),
    'box, birch-3: parts along the width': parts(box.width, birch.thickness),
    'box, birch-3: parts along the depth': parts(box.depth, birch.thickness),
    'box, birch-3: parts up the height': parts(box.height, birch.thickness),
    'box, birch-3: a part along the width, as drawn': step(box.width, birch).toFixed(2),
    'box, birch-3: a finger along the width, as cut': (step(box.width, birch) + birch.kerf).toFixed(2),
    'box, birch-3: a notch along the width, as cut': (step(box.width, birch) - birch.kerf).toFixed(2),
    'box, mdf-6: parts along the width': parts(box.width, mdf.thickness),
    'box, mdf-6: parts along the depth': parts(box.depth, mdf.thickness),
    'box, mdf-6: parts up the height': parts(box.height, mdf.thickness),
    'box, birch-3: inside, width by depth by height': `${(box.width - 2 * birch.thickness).toFixed(1)} by ${(box.depth - 2 * birch.thickness).toFixed(1)} by ${(box.height - birch.thickness).toFixed(1)}`,
    'pulled-apart joint, sheet 4: parts': parts(120, 4),
    'box, birch-3: page width': 16 * 2 + box.depth * 2 + box.width + 8 * 2,
    'box, birch-3: page height': 16 + box.height + 8 + box.depth + 16,
    'slot, birch-3: cut width': (10 - birch.kerf).toFixed(2),
  };
}

const program = new Command();
program
  .name('check-box')
  .description("Check the box post's samples by working each piece out a second way.")
  .option('--all', 'print every check, not only the ones that fail')
  .action((options: { all?: boolean }) => {
    everyLine = options.all === true;
    const table = readTable();
    const sizes: Box[] = [
      { width: 120, depth: 80, height: 50 },
      { width: 200, depth: 140, height: 90 },
      { width: 60, depth: 60, height: 40 },
      { width: 155, depth: 95, height: 33 },
      // Taller than it is deep, and wider than its two short walls and its base together:
      // the two cases where the page has to follow the other row.
      { width: 60, depth: 40, height: 90 },
      { width: 200, depth: 60, height: 40 },
    ];
    for (const sheet of table) {
      for (const box of sizes) checkBox(sheet, box);
    }
    console.log(`the finished box, ${table.length} sheets by ${sizes.length} sizes: ${passed} of ${passed + failed} checks pass`);
    checkFingers();
    checkSheets(table);
    checkKerf(table);
    const found = facts(table);
    writeFileSync(join(here, 'facts.json'), `${JSON.stringify(found, null, 2)}\n`);
    writeFileSync(join(here, 'check-box-results.json'), `${JSON.stringify(results, null, 2)}\n`);
    console.log('\nThe numbers the post states (written to facts.json):');
    for (const [name, value] of Object.entries(found)) console.log(`  ${name}: ${value}`);
    console.log(`\n${passed} of ${passed + failed} checks pass`);
    if (failed > 0) process.exitCode = 1;
  });
program.parse();
