// Normalize an SVG viewBox to a (0,0) origin.
//
// Written when the thumbnail crop modal assumed the artwork's viewBox started
// at the origin: `define ViewBox(-100, -100, 200, 200)` is legal Pathogen, so
// the review screen, which feeds the modal a compiled SVG, shifts the content
// so the origin lands on (0,0). Since 2026-12-18 the modal and everything else
// that copies a drawing follow the drawing's own corner (`canvasOrigin` in
// utils/svg-snapshot.ts), so this shift is no longer needed for the modal's
// sake. The review screen keeps it: its drawing then has a corner of 0 0,
// which is still right.
//
// Pure string math so it can be unit-tested in the node-only vitest env.

export interface OriginNormalization {
  width: number;
  height: number;
  /** `translate(-vx -vy)` when the origin is non-zero, else null. */
  translate: string | null;
}

export function computeOriginNormalization(viewBox: string): OriginNormalization {
  const parts = String(viewBox ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const [vx, vy, vw, vh] = parts;
  if (parts.length !== 4 || !parts.every((n) => Number.isFinite(n)) || vw <= 0 || vh <= 0) {
    return { width: 200, height: 200, translate: null };
  }
  const translate = vx === 0 && vy === 0 ? null : `translate(${-vx} ${-vy})`;
  return { width: vw, height: vh, translate };
}
