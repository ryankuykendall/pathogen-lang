/**
 * SVG import, step 1 (project-docs/modules/118-svg-import-build-plan.md):
 * the geometry under the importer. A matrix applied to commands with arcs kept
 * as arcs, SVG's basic shapes as commands, and the strict path-data reader.
 */
import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { matrixCommands } from '../src/evaluator/path-transforms';
import { arcEndpointToCenter, arcPointFromCenter } from '../src/evaluator/sampling';
import { applyToPoint, multiply, rotate, scale, skewX, skewY, strokeScale, translate } from '../src/svg-file/matrix';
import { PathDataError, readPathData } from '../src/svg-file/path-data';
import { joinShapes, transformShape } from '../src/svg-file/place';
import { ellipseCommands, lineCommands, polyCommands, readPoints, rectCommands } from '../src/svg-file/shapes';

import type { PathBlockCommand } from '../src/evaluator/types';
import type { Matrix } from '../src/svg-file/matrix';

const letters = (commands: PathBlockCommand[]): string => commands.map((c) => c.command).join('');

/**
 * Points along an `a` command, by SVG's own endpoint-to-centre rule (spec F.6.5 and F.6.6).
 *
 * Radii too short for the chord are grown until they reach, and the centre is
 * then the chord's middle exactly. `arcEndpointToCenter` computes that centre
 * through a square root of a number that rounding leaves near 0, not at it,
 * which moves it by about 1e-6 on such arcs. So the growing is done here, with
 * a hair to spare, and the comparison below measures the transform alone.
 */
function sampleArc(cmd: PathBlockCommand, steps = 32): { x: number; y: number }[] {
  expect(cmd.command).toBe('a');
  const [, , rotation, large, sweep] = cmd.args;
  let [rx, ry] = cmd.args;
  const phi = (rotation * Math.PI) / 180;
  const hx = (cmd.start.x - cmd.end.x) / 2;
  const hy = (cmd.start.y - cmd.end.y) / 2;
  const x1p = Math.cos(phi) * hx + Math.sin(phi) * hy;
  const y1p = -Math.sin(phi) * hx + Math.cos(phi) * hy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  let centre: ReturnType<typeof arcEndpointToCenter>;
  if (lambda >= 1 - 1e-9) {
    // Half an ellipse about the chord's middle.
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
    const startAngle = Math.atan2(y1p / ry, x1p / rx);
    centre = {
      cx: (cmd.start.x + cmd.end.x) / 2,
      cy: (cmd.start.y + cmd.end.y) / 2,
      rx,
      ry,
      phi,
      startAngle,
      deltaAngle: sweep ? Math.PI : -Math.PI,
    };
  } else {
    centre = arcEndpointToCenter(cmd.start.x, cmd.start.y, rx, ry, phi, large, sweep, cmd.end.x, cmd.end.y);
  }
  expect(centre).not.toBeNull();
  return Array.from({ length: steps + 1 }, (_, i) => arcPointFromCenter(centre!, i / steps));
}

/** The centre of the ellipse an `a` command draws on, with its radii grown to reach when they're short. */
function arcCentre(cmd: PathBlockCommand): { x: number; y: number } {
  const [rx, ry, rotation, large, sweep] = cmd.args;
  const phi = (rotation * Math.PI) / 180;
  const hx = (cmd.start.x - cmd.end.x) / 2;
  const hy = (cmd.start.y - cmd.end.y) / 2;
  const x1p = Math.cos(phi) * hx + Math.sin(phi) * hy;
  const y1p = -Math.sin(phi) * hx + Math.cos(phi) * hy;
  if ((x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry) >= 1 - 1e-9) {
    return { x: (cmd.start.x + cmd.end.x) / 2, y: (cmd.start.y + cmd.end.y) / 2 };
  }
  const centre = arcEndpointToCenter(cmd.start.x, cmd.start.y, rx, ry, phi, large, sweep, cmd.end.x, cmd.end.y)!;
  return { x: centre.cx, y: centre.cy };
}

describe('a matrix applied to commands', () => {
  const MATRICES: [string, Matrix][] = [
    ['translate', translate(12, -7)],
    ['a turn', rotate(37)],
    ['a turn about a point', rotate(-110, 30, 40)],
    ['an even scale', scale(2.5)],
    ['an uneven scale', scale(2, 1)],
    ['a mirror', scale(-1, 1)],
    ['a mirror and uneven scale', scale(1.5, -0.4)],
    ['skewX', skewX(30)],
    ['skewY', skewY(-20)],
    ['matrix(…)', [0.8, 0.3, -0.5, 1.2, 10, -4]],
    ['a mirroring matrix', [0.2, 1.1, 0.9, -0.3, -5, 8]],
    ['a product', multiply(translate(40, 10), multiply(rotate(25), multiply(skewX(15), scale(3, 0.5))))],
    ['a product with a mirror', multiply(rotate(200), multiply(scale(1, -2), skewY(35)))],
  ];
  // d → what it tests
  const ARCS: [string, string][] = [
    ['M 10 20 A 30 30 0 0 1 40 50', 'a quarter of a circle'],
    ['M 10 20 A 30 30 0 1 0 40 50', 'the long way, the other way round'],
    ['M 0 0 A 40 15 0 0 1 50 20', 'an ellipse'],
    ['M 0 0 A 40 15 30 1 1 50 20', 'a turned ellipse, long way'],
    ['M 5 5 A 40 15 -65 0 0 -20 30', 'a turned ellipse, anticlockwise'],
    ['M 0 0 A 10 5 20 0 1 100 0', 'radii too short for the chord'],
    ['M 0 0 A 25 25 0 1 1 50 0', 'exactly half a circle'],
    ['M 3 4 a 12 7 80 1 0 -9 14', 'relative'],
  ];

  for (const [matrixName, m] of MATRICES) {
    for (const [d, arcName] of ARCS) {
      it(`${matrixName}: ${arcName} is the same arc, moved`, () => {
        const source = readPathData(d);
        const moved = matrixCommands(source, m) as PathBlockCommand[];
        expect(letters(moved)).toBe('ma');
        const before = sampleArc(source[1]).map((p) => applyToPoint(m, p));
        const after = sampleArc(moved[1]);
        let worst = 0;
        before.forEach((p, i) => {
          worst = Math.max(worst, Math.hypot(p.x - after[i].x, p.y - after[i].y));
        });
        expect(worst).toBeLessThan(1e-6);

        // A second check that doesn't lean on how either arc is walked: every moved point of
        // the original lies on the ellipse the new command names, about the moved centre.
        const centre = applyToPoint(m, arcCentre(source[1]));
        const [rx, ry, turn] = moved[1].args;
        const cos = Math.cos((turn * Math.PI) / 180);
        const sin = Math.sin((turn * Math.PI) / 180);
        for (const p of before) {
          const u = cos * (p.x - centre.x) + sin * (p.y - centre.y);
          const v = -sin * (p.x - centre.x) + cos * (p.y - centre.y);
          expect((u * u) / (rx * rx) + (v * v) / (ry * ry)).toBeCloseTo(1, 7);
        }

        // The large-arc flag never changes; the sweep flips exactly when the matrix mirrors.
        expect(moved[1].args[3]).toBe(source[1].args[3]);
        const mirrors = m[0] * m[3] - m[1] * m[2] < 0;
        expect(moved[1].args[4]).toBe(mirrors ? 1 - source[1].args[4] : source[1].args[4]);
      });
    }
  }

  it('moves lines and curves point by point, and writes h and v as l', () => {
    const m: Matrix = [0.8, 0.3, -0.5, 1.2, 10, -4];
    const source = readPathData('M 10 10 H 30 V 20 L 5 5 C 10 0 20 0 30 10 Q 40 20 50 10 Z');
    const moved = matrixCommands(source, m) as PathBlockCommand[];
    expect(letters(moved)).toBe('mlllcqz');
    source.forEach((cmd, i) => {
      const end = applyToPoint(m, cmd.end);
      expect(moved[i].end.x).toBeCloseTo(end.x, 9);
      expect(moved[i].end.y).toBeCloseTo(end.y, 9);
    });
    // A curve's control points are relative to its start, before and after.
    const curve = source[4];
    const control = applyToPoint(m, { x: curve.start.x + curve.args[0], y: curve.start.y + curve.args[1] });
    expect(moved[4].start.x + moved[4].args[0]).toBeCloseTo(control.x, 9);
    expect(moved[4].start.y + moved[4].args[1]).toBeCloseTo(control.y, 9);
  });

  it('a circle under an even scale and a turn stays a circle', () => {
    const moved = matrixCommands(readPathData('M 0 0 A 10 10 0 0 1 10 10'), multiply(rotate(33), scale(3)));
    expect(moved[1].args[0]).toBeCloseTo(30, 9);
    expect(moved[1].args[1]).toBeCloseTo(30, 9);
    expect(moved[1].args[2]).toBe(0);
  });

  describe('exactly half an ellipse keeps its centre, read the way SVG says to (spec F.6.5)', () => {
    /** The centre as a browser works it out: no allowance for radii that only just reach. */
    function centreBySpec(cmd: PathBlockCommand): { x: number; y: number } {
      let [rx, ry] = cmd.args;
      const [, , rotation, large, sweep] = cmd.args;
      const phi = (rotation * Math.PI) / 180;
      const x1p = (Math.cos(phi) * (cmd.start.x - cmd.end.x) + Math.sin(phi) * (cmd.start.y - cmd.end.y)) / 2;
      const y1p = (-Math.sin(phi) * (cmd.start.x - cmd.end.x) + Math.cos(phi) * (cmd.start.y - cmd.end.y)) / 2;
      const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
      if (lambda > 1) {
        rx *= Math.sqrt(lambda);
        ry *= Math.sqrt(lambda);
      }
      const under = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
      // Radii grown to reach put the centre at the chord's middle (F.6.6): the term is 0 then,
      // not whatever rounding leaves of two equal numbers' difference.
      const over = lambda > 1 ? 0 : Math.max(0, rx * rx * ry * ry - under);
      const size = Math.sqrt(over / under) * (large === sweep ? -1 : 1);
      const cxp = (size * rx * y1p) / ry;
      const cyp = (-size * ry * x1p) / rx;
      return {
        x: Math.cos(phi) * cxp - Math.sin(phi) * cyp + (cmd.start.x + cmd.end.x) / 2,
        y: Math.sin(phi) * cxp + Math.cos(phi) * cyp + (cmd.start.y + cmd.end.y) / 2,
      };
    }

    const HALVES: [string, string][] = [
      ['M 3 7 a 4 4 0 0 1 8 0', 'a circle'],
      ['M 0 0 A 25 25 0 1 1 50 0', 'a circle, the long way'],
      ['M 10 10 a 20 8 0 0 0 40 0', 'an ellipse along its long side'],
      ['M 1 2 a 0.3 0.3 0 0 1 0 0.6', 'a small circle'],
    ];
    const TURNS: [string, Matrix][] = [
      ['a move', translate(12.5, -7.25)],
      ['a turn of 30°', rotate(30)],
      ['a turn of 37° about a point', rotate(37, 30, 40)],
      ['a turn and an even scale', multiply(rotate(-110), scale(2.5))],
      ['a mirror and a turn', multiply(rotate(71), scale(-1, 1))],
      ['an uneven scale', scale(2, 0.7)],
      ['a skew', multiply(rotate(25), skewX(15))],
    ];
    for (const [d, arcName] of HALVES) {
      for (const [matrixName, m] of TURNS) {
        it(`${arcName} under ${matrixName}`, () => {
          const source = readPathData(d);
          const moved = matrixCommands(source, m) as PathBlockCommand[];
          const middle = { x: (source[1].start.x + source[1].end.x) / 2, y: (source[1].start.y + source[1].end.y) / 2 };
          const want = applyToPoint(m, middle);
          const got = centreBySpec(moved[1]);
          // Radii a hair long would put the centre off by the square root of the hair: about 1e-7 here.
          expect(Math.hypot(got.x - want.x, got.y - want.y)).toBeLessThan(
            1e-11 * Math.max(1, Math.abs(m[0]) + Math.abs(m[1])),
          );
        });
      }
    }

    it("a moved half-circle's radii are the file's own, to the last digit", () => {
      const moved = matrixCommands(readPathData('M 3 7 a 4 4 0 0 1 8 0 a 4 4 0 0 1 -8 0'), translate(10, 10));
      expect(moved.slice(1).map((cmd) => cmd.args.slice(0, 3))).toEqual([
        [4, 4, 0],
        [4, 4, 0],
      ]);
    });
  });

  it('a matrix that flattens the plane leaves a line where an arc was', () => {
    const moved = matrixCommands(readPathData('M 0 0 A 10 10 0 0 1 10 10'), scale(1, 0));
    expect(letters(moved as PathBlockCommand[])).toBe('ml');
    expect(moved[1].end).toEqual({ x: 10, y: 0 });
  });

  it('a matrix that flattens the plane still moves lines and curves point by point', () => {
    const m = scale(1, 0);
    const source = readPathData('M 2 3 L 10 10 C 10 20 20 20 20 10 Z');
    const moved = matrixCommands(source, m) as PathBlockCommand[];
    expect(letters(moved)).toBe('mlcz');
    expect(moved.map((c) => c.end)).toEqual([
      { x: 2, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 2, y: 0 },
    ]);
  });

  it('moves an arc in the middle of a longer path, and leaves its neighbours joined to it', () => {
    const m = multiply(translate(7, -3), multiply(rotate(50), skewX(20)));
    const source = readPathData('M 10 10 L 30 10 A 20 12 15 0 1 60 30 L 60 50 a 9 9 0 1 0 -18 0 Z');
    const moved = matrixCommands(source, m) as PathBlockCommand[];
    expect(letters(moved)).toBe('mlalaz');
    // Each command starts where the one before it ended.
    for (let i = 1; i < moved.length; i++) expect(moved[i].start).toEqual(moved[i - 1].end);
    // Relative numbers: a command's last pair is its end less its start.
    for (const cmd of moved.slice(0, -1)) {
      const [dx, dy] = cmd.args.slice(-2);
      expect(cmd.start.x + dx).toBeCloseTo(cmd.end.x, 9);
      expect(cmd.start.y + dy).toBeCloseTo(cmd.end.y, 9);
    }
    for (const index of [2, 4]) {
      const before = sampleArc(source[index]).map((p) => applyToPoint(m, p));
      const after = sampleArc(moved[index]);
      before.forEach((p, i) => expect(Math.hypot(p.x - after[i].x, p.y - after[i].y)).toBeLessThan(1e-6));
    }
  });

  it('moves the first move with everything else: its start is the moved (0, 0)', () => {
    // What matrixCommands does alone. A shape from a file needs its first move to stay
    // at the file's (0, 0); transformShape (below) puts it back.
    const moved = matrixCommands(readPathData('M 10 10 l 5 0'), translate(100, 200));
    expect(moved[0]).toEqual({ command: 'm', args: [10, 10], start: { x: 100, y: 200 }, end: { x: 110, y: 210 } });
  });

  it('multiply applies the inner matrix first', () => {
    const m = multiply(translate(100, 0), scale(2));
    expect(applyToPoint(m, { x: 5, y: 5 })).toEqual({ x: 110, y: 10 });
  });

  it('a stroke grows by the square root of the area', () => {
    expect(strokeScale(scale(2))).toBeCloseTo(2, 12);
    expect(strokeScale(scale(2, 1))).toBeCloseTo(Math.SQRT2, 12);
    expect(strokeScale(multiply(rotate(40), scale(3)))).toBeCloseTo(3, 12);
    expect(strokeScale(scale(-2, 2))).toBeCloseTo(2, 12);
    expect(strokeScale(skewX(45))).toBeCloseTo(1, 12);
  });
});

describe('where a shape lands', () => {
  it('a transformed shape still starts with a move from (0, 0), to its new first point', () => {
    const shape = rectCommands({ x: 10, y: 20, width: 30, height: 40 });
    const moved = transformShape(shape, translate(100, 200));
    expect(moved[0]).toEqual({ command: 'm', args: [110, 220], start: { x: 0, y: 0 }, end: { x: 110, y: 220 } });
    expect(moved.map((c) => c.end)).toEqual([
      { x: 110, y: 220 },
      { x: 140, y: 220 },
      { x: 140, y: 260 },
      { x: 110, y: 260 },
      { x: 110, y: 220 },
    ]);
    // Every later command starts where the one before it ended.
    for (let i = 1; i < moved.length; i++) expect(moved[i].start).toEqual(moved[i - 1].end);
  });

  it('the same under a matrix with a turn in it', () => {
    const m = multiply(translate(50, 0), rotate(90));
    const moved = transformShape(lineCommands(10, 0, 20, 0), m);
    expect(moved[0].start).toEqual({ x: 0, y: 0 });
    expect(moved[0].args[0]).toBeCloseTo(50, 9);
    expect(moved[0].args[1]).toBeCloseTo(10, 9);
    expect(moved[1].end.x).toBeCloseTo(50, 9);
    expect(moved[1].end.y).toBeCloseTo(20, 9);
  });

  it('no transform, or no commands, gives the commands back', () => {
    const shape = lineCommands(1, 2, 3, 4);
    expect(transformShape(shape, [1, 0, 0, 1, 0, 0])).toBe(shape);
    expect(transformShape([], translate(5, 5))).toEqual([]);
  });

  it('joins shapes into one run: each later shape moves from where the last one ended', () => {
    const first = lineCommands(10, 10, 20, 10);
    const second = rectCommands({ x: 100, y: 100, width: 10, height: 10 });
    const third = transformShape(lineCommands(0, 0, 5, 5), translate(-50, 0));
    const joined = joinShapes([first, [], second, third]);
    expect(letters(joined)).toBe('mlmhvhzml');
    expect(joined[0]).toEqual(first[0]);
    // The rect's move: from the line's end (20, 10) to (100, 100).
    expect(joined[2]).toEqual({ command: 'm', args: [80, 90], start: { x: 20, y: 10 }, end: { x: 100, y: 100 } });
    // The third shape's move: from where the rect closed, (100, 100), to (-50, 0).
    expect(joined[7]).toEqual({ command: 'm', args: [-150, -100], start: { x: 100, y: 100 }, end: { x: -50, y: 0 } });
    for (let i = 1; i < joined.length; i++) expect(joined[i].start).toEqual(joined[i - 1].end);
    // The shapes handed in are left as they were.
    expect(second[0].start).toEqual({ x: 0, y: 0 });
  });

  it('joining nothing is no commands', () => {
    expect(joinShapes([])).toEqual([]);
    expect(joinShapes([[], []])).toEqual([]);
  });
});

describe('the strict path-data reader', () => {
  it('reads relative commands starting with a move from (0, 0)', () => {
    const commands = readPathData('M10 20L30 40');
    expect(commands).toEqual([
      { command: 'm', args: [10, 20], start: { x: 0, y: 0 }, end: { x: 10, y: 20 } },
      { command: 'l', args: [20, 20], start: { x: 10, y: 20 }, end: { x: 30, y: 40 } },
    ]);
  });

  it('an empty d is no commands', () => {
    expect(readPathData('')).toEqual([]);
    expect(readPathData('  \n ')).toEqual([]);
  });

  it("reads SVG's packed forms", () => {
    // Numbers after a move's first pair are lines; a sign or a dot starts a new number.
    expect(letters(readPathData('M0 0 10 10 20 0'))).toBe('mll');
    expect(readPathData('m1.5.5-2-3')[0].args).toEqual([1.5, 0.5]);
    expect(readPathData('m1.5.5-2-3')[1].args).toEqual([-2, -3]);
    expect(readPathData('M0,0L1e1,2E-1')[1].args).toEqual([10, 0.2]);
    // An arc's flags are one character each.
    const arc = readPathData('M0 0a5 5 0 1110 0')[1];
    expect(arc.args).toEqual([5, 5, 0, 1, 1, 10, 0]);
    expect(letters(readPathData('M0 0h5v5H0V0z'))).toBe('mhvhvz');
  });

  it('writes S and T in full', () => {
    const commands = readPathData('M0 0 C 0 10 10 10 10 0 S 20 -10 20 0 Q 25 5 30 0 T 40 0');
    expect(letters(commands)).toBe('mccqq');
    // The reflected control point of the S: the mirror of (10, 10) about (10, 0), relative to (10, 0).
    expect(commands[2].args.slice(0, 2)).toEqual([0, -10]);
    expect(commands[4].args.slice(0, 2)).toEqual([5, -5]);
  });

  it("applies SVG's two rules for arcs that aren't arcs", () => {
    expect(letters(readPathData('M0 0 A 0 5 0 0 1 10 10'))).toBe('ml');
    expect(letters(readPathData('M5 5 A 5 5 0 0 1 5 5 L 9 9'))).toBe('ml');
    expect(readPathData('M0 0 A -5 -5 0 0 1 10 0')[1].args.slice(0, 2)).toEqual([5, 5]);
  });

  const stops = (d: string): PathDataError => {
    try {
      readPathData(d);
    } catch (err) {
      expect(err).toBeInstanceOf(PathDataError);
      return err as PathDataError;
    }
    throw new Error(`read without an error: ${d}`);
  };

  it("gives the docs' message", () => {
    const d = `M 10 10 ${'h 1 '.repeat(8)}L 10`;
    expect(d.indexOf('L')).toBe(40);
    expect(stops(d).message).toBe('stops making sense at character 41 ("L 10"): L needs 2 numbers.');
  });

  it.each([
    ['L 10 10', 1, 'L', 'path data starts with M or m.'],
    ['M 10', 1, 'M 10', 'M needs 2 numbers.'],
    ['M 0 0 H', 7, 'H', 'H needs 1 number.'],
    ['M 0 0 L 1 2 3', 7, 'L 1 2 3', 'L takes its numbers 2 at a time, and 1 is left over.'],
    ['M 0 0 C 1 2 3 4 5 6 7 8', 7, 'C 1 2 3 4 5 6 7 8', 'C takes its numbers 6 at a time, and 2 are left over.'],
    ['M 0 0 Z 5', 7, 'Z 5', 'Z takes no numbers.'],
    ['M 0 0 X 5', 7, 'X', '"X" isn\'t part of path data.'],
    ['M 0 0 L 5 NaN', 11, 'N', '"N" isn\'t part of path data.'],
    ['M 0 0 L 5 - 3', 7, 'L 5 -', '"-" isn\'t a number.'],
    ['M 0 0 L 5,,3', 7, 'L 5,', 'a comma needs a number after it.'],
    ['M 0 0 L 5 3,', 7, 'L 5 3,', 'a comma needs a number after it.'],
    ['M 0 0 A 5 5 0 2 1 10 0', 7, 'A 5 5 0 2', "an arc's two flags are 0 or 1."],
    ['M 0 0 L 1e999 0', 7, 'L 1e999', '1e999 is too large a number.'],
    ['M 0 0 L 1e 0', 10, 'e', '"e" isn\'t part of path data.'],
    ['M 0 0 , L 1 1', 1, 'M 0 0 ,', 'a comma needs a number after it.'],
    ['M 0 0 L 5 5 # L 1 1', 13, '#', '"#" isn\'t part of path data.'],
  ])('%s', (d, character, near, reason) => {
    const err = stops(d);
    expect({ character: err.character, near: err.near, reason: err.reason }).toEqual({ character, near, reason });
  });

  it('shortens a long command in the message', () => {
    const err = stops(`M 0 0 L ${'1 '.repeat(40)}1`);
    expect(err.near).toBe('L 1 1 1 1 1 1 1 1 1 …');
  });

  it("a number as long as the file doesn't make a message as long as the file", () => {
    const err = stops(`M 0 0 L ${'9'.repeat(100_000)} 0`);
    expect(err.reason).toBe(`${'9'.repeat(20)}… is too large a number.`);
    expect(err.message.length).toBeLessThan(120);
  });

  it('reads what a zero-length z, a second move and a command after a close come to', () => {
    // A command after z without a new move starts from the subpath's start, as SVG says.
    const commands = readPathData('M 10 10 L 20 10 Z L 0 0 m 5 5 z');
    expect(letters(commands)).toBe('mlzlmz');
    expect(commands[3].start).toEqual({ x: 10, y: 10 });
    expect(commands[3].args).toEqual([-10, -10]);
    expect(commands[4].end).toEqual({ x: 5, y: 5 });
    expect(commands[5].end).toEqual({ x: 5, y: 5 });
  });

  it('reads a long d in a time that grows with its length', () => {
    const d = `M 0 0 ${'l 1.5 -2.25 '.repeat(200_000)}`;
    const began = performance.now();
    expect(readPathData(d).length).toBe(200_001);
    expect(performance.now() - began).toBeLessThan(5000);
  });
});

describe('path data in real files', () => {
  // tests/fixtures/svg-import/SOURCES.md says where each came from. Until the XML reader
  // exists (step 2), attributes are found by matching text; the reader's tests replace this.
  const root = 'tests/fixtures/svg-import';
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(`${root}/${tool}`)
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );

  it('the set holds files from each tool', () => {
    expect(files.length).toBe(15);
  });

  it.each(files)('%s: every d and every points reads', (file) => {
    const text = readFileSync(`${root}/${file}`, 'utf8');
    const paths = [...text.matchAll(/\sd="([^"]*)"/g)].map((m) => m[1]);
    const points = [...text.matchAll(/\spoints="([^"]*)"/g)].map((m) => m[1]);
    expect(paths.length + points.length).toBeGreaterThan(0);
    for (const d of paths) {
      const commands = readPathData(d);
      expect(commands[0]?.command ?? 'm').toBe('m');
      for (const cmd of commands) expect(cmd.args.every(Number.isFinite)).toBe(true);
    }
    for (const p of points) {
      const numbers = readPoints(p);
      expect(numbers).not.toBeNull();
      expect(numbers!.length % 2).toBe(0);
    }
  });
});

describe("SVG's basic shapes", () => {
  it('a rect is three lines and the close, clockwise from its top left', () => {
    const commands = rectCommands({ x: 10, y: 20, width: 30, height: 40 });
    expect(letters(commands)).toBe('mhvhz');
    expect(commands[0]).toEqual({ command: 'm', args: [10, 20], start: { x: 0, y: 0 }, end: { x: 10, y: 20 } });
    expect(commands.map((c) => c.end)).toEqual([
      { x: 10, y: 20 },
      { x: 40, y: 20 },
      { x: 40, y: 60 },
      { x: 10, y: 60 },
      { x: 10, y: 20 },
    ]);
  });

  it('a rounded rect is four lines and four arcs', () => {
    const commands = rectCommands({ x: 0, y: 0, width: 190, height: 100, rx: 8 });
    expect(letters(commands)).toBe('mhavahavaz');
    expect(commands[0].end).toEqual({ x: 8, y: 0 });
    expect(commands[2].args).toEqual([8, 8, 0, 0, 1, 8, 8]);
    expect(commands[9].end).toEqual({ x: 8, y: 0 });
  });

  it("a rect's rx and ry follow SVG: one stands for both, and neither passes half a side", () => {
    expect(rectCommands({ x: 0, y: 0, width: 20, height: 10, ry: 3 })[2].args.slice(0, 2)).toEqual([3, 3]);
    expect(rectCommands({ x: 0, y: 0, width: 20, height: 10, rx: 50, ry: 50 })[2].args.slice(0, 2)).toEqual([10, 5]);
    expect(letters(rectCommands({ x: 0, y: 0, width: 20, height: 10, rx: 4, ry: 0 }))).toBe('mhvhz');
    // A radius below 0 reads as not set, so it takes the other's value.
    expect(rectCommands({ x: 0, y: 0, width: 20, height: 10, rx: -1, ry: 3 })[2].args.slice(0, 2)).toEqual([3, 3]);
    expect(letters(rectCommands({ x: 0, y: 0, width: 20, height: 10, rx: -1, ry: -1 }))).toBe('mhvhz');
  });

  it("a shape SVG doesn't draw is no commands", () => {
    expect(rectCommands({ x: 0, y: 0, width: 0, height: 10 })).toEqual([]);
    expect(rectCommands({ x: 0, y: 0, width: 10, height: -1 })).toEqual([]);
    expect(ellipseCommands(0, 0, 0, 5)).toEqual([]);
    expect(polyCommands([1, 2], false)).toEqual([]);
  });

  it('a circle is two arcs clockwise from its rightmost point, closed', () => {
    const commands = ellipseCommands(50, 50, 20, 20);
    expect(letters(commands)).toBe('maaz');
    expect(commands.map((c) => c.end)).toEqual([
      { x: 70, y: 50 },
      { x: 30, y: 50 },
      { x: 70, y: 50 },
      { x: 70, y: 50 },
    ]);
    // Clockwise on the screen: the first arc passes below the centre (y grows downwards).
    const mid = sampleArc(commands[1], 2)[1];
    expect(mid.x).toBeCloseTo(50, 9);
    expect(mid.y).toBeCloseTo(70, 9);
  });

  it('a line, a polyline and a polygon', () => {
    expect(letters(lineCommands(1, 2, 3, 4))).toBe('ml');
    expect(letters(polyCommands([0, 0, 10, 0, 10, 10], false))).toBe('mll');
    expect(letters(polyCommands([0, 0, 10, 0, 10, 10], true))).toBe('mllz');
    // An odd last number is left out.
    expect(letters(polyCommands([0, 0, 10, 0, 10], false))).toBe('ml');
  });

  it('reads a points attribute', () => {
    expect(readPoints('0,0 10,0 10,10')).toEqual([0, 0, 10, 0, 10, 10]);
    expect(readPoints(' 1.5-2,3e1\n.5 ')).toEqual([1.5, -2, 30, 0.5]);
    expect(readPoints('')).toEqual([]);
    expect(readPoints(' 0 , 0\t10 ,0 ')).toEqual([0, 0, 10, 0]);
    expect(readPoints('0,0 10px,0')).toBeNull();
    expect(readPoints('0,0 a')).toBeNull();
    // A comma joins two numbers, as in path data: none first, none last, never two.
    expect(readPoints(',0 0')).toBeNull();
    expect(readPoints('0,,0')).toBeNull();
    expect(readPoints('0,0,')).toBeNull();
    expect(readPoints('0 1e999')).toBeNull();
  });

  it('reads a long points attribute in a time that grows with its length', () => {
    const began = performance.now();
    expect(readPoints('1.5,-2.25 '.repeat(300_000))!.length).toBe(600_000);
    expect(readPoints(`${'1'.repeat(2_000_000)}x`)).toBeNull();
    expect(readPoints('.'.repeat(2_000_000))).toBeNull();
    expect(performance.now() - began).toBeLessThan(5000);
  });
});
