/**
 * SVG's 2D transform matrix, as `matrix(a b c d e f)` writes it:
 *
 *     x' = a·x + c·y + e
 *     y' = b·x + d·y + f
 */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `outer` applied after `inner`: what a group's transform (outer) and its child's (inner) come to. */
export function multiply(outer: Matrix, inner: Matrix): Matrix {
  const [a1, b1, c1, d1, e1, f1] = outer;
  const [a2, b2, c2, d2, e2, f2] = inner;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function applyToPoint(m: Matrix, p: { x: number; y: number }): { x: number; y: number } {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

export function isIdentity(m: Matrix): boolean {
  return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0;
}

export const translate = (tx: number, ty = 0): Matrix => [1, 0, 0, 1, tx, ty];
export const scale = (sx: number, sy = sx): Matrix => [sx, 0, 0, sy, 0, 0];

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** A turn by `degrees`, about (cx, cy) when given. */
export function rotate(degrees: number, cx = 0, cy = 0): Matrix {
  const cos = Math.cos(rad(degrees));
  const sin = Math.sin(rad(degrees));
  return [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
}

export const skewX = (degrees: number): Matrix => [1, 0, Math.tan(rad(degrees)), 1, 0, 0];
export const skewY = (degrees: number): Matrix => [1, Math.tan(rad(degrees)), 0, 1, 0, 0];

/**
 * How much a stroke's width grows under `m`: the square root of the area's
 * growth. Equal to the scale for an even one, and one rule for every other
 * transform (docs/svg-import.md, "As a style").
 */
export function strokeScale(m: Matrix): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}
