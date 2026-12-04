/**
 * Where a shape from an SVG file lands (docs/svg-import.md, "Shapes"):
 *
 * > The PathBlock remembers where the shape sat in the file. It starts with an
 * > invisible move from the file's (0, 0) to the shape's first point.
 *
 * So a shape's commands always begin with a move whose `start` is (0, 0), the
 * file's own, whatever transforms the shape and its groups carry. The two
 * functions here keep that true: one after a transform, one when several
 * shapes become one PathBlock.
 */
import { isIdentity } from './matrix';
import { matrixCommands } from '../evaluator/path-transforms';

import type { Matrix } from './matrix';
import type { PathBlockCommand } from '../evaluator/types';

/**
 * A shape's commands under `m`, the product of its own transform and its
 * groups'. `matrixCommands` moves every point, the first move's start among
 * them, so a translate would carry the file's (0, 0) away with the shape and
 * the PathBlock would land where it began. The first move is put back: from
 * (0, 0) to the shape's new first point.
 */
export function transformShape(commands: PathBlockCommand[], m: Matrix): PathBlockCommand[] {
  if (commands.length === 0 || isIdentity(m)) return commands;
  const moved = matrixCommands(commands, m) as PathBlockCommand[];
  const first = moved[0];
  if (first.command !== 'm') throw new Error(`a shape's commands start with a move, not ${first.command}`);
  moved[0] = { ...first, args: [first.end.x, first.end.y], start: { x: 0, y: 0 } };
  return moved;
}

/**
 * Several shapes as one run of commands, in order: what a group's or the
 * document's `toPathBlock()` holds. Each shape arrives starting with a move
 * from (0, 0); every one after the first has that move rewritten to start
 * where the shape before it ended, as a relative move must.
 */
export function joinShapes(shapes: PathBlockCommand[][]): PathBlockCommand[] {
  const out: PathBlockCommand[] = [];
  for (const shape of shapes) {
    if (shape.length === 0) continue;
    const first = shape[0];
    if (first.command !== 'm') throw new Error(`a shape's commands start with a move, not ${first.command}`);
    if (out.length === 0) {
      out.push(...shape);
      continue;
    }
    const from = out[out.length - 1].end;
    out.push({ ...first, args: [first.end.x - from.x, first.end.y - from.y], start: { x: from.x, y: from.y } });
    for (let i = 1; i < shape.length; i++) out.push(shape[i]);
  }
  return out;
}
