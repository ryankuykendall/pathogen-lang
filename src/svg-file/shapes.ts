/**
 * SVG's basic shapes as a PathBlock's commands (docs/svg-import.md, "Shapes"):
 * lowercase, relative, starting with a move from (0, 0). Each follows the path
 * SVG itself gives for the shape, so it starts where a browser's starts and
 * runs the same way round. Numbers come in already read; an attribute with a
 * unit is the reader's to refuse.
 *
 * A shape SVG doesn't draw (a rect with no width, a circle with no radius, a
 * polyline of one point) is no commands.
 */
import type { PathBlockCommand } from '../evaluator/types';

class Pen {
  readonly commands: PathBlockCommand[] = [];

  private x = 0;

  private y = 0;

  private startX = 0;

  private startY = 0;

  private push(command: string, args: number[], x: number, y: number): void {
    this.commands.push({ command, args, start: { x: this.x, y: this.y }, end: { x, y } });
    this.x = x;
    this.y = y;
  }

  moveTo(x: number, y: number): this {
    this.push('m', [x - this.x, y - this.y], x, y);
    this.startX = x;
    this.startY = y;
    return this;
  }

  lineTo(x: number, y: number): this {
    this.push('l', [x - this.x, y - this.y], x, y);
    return this;
  }

  horizontalTo(x: number): this {
    this.push('h', [x - this.x], x, this.y);
    return this;
  }

  verticalTo(y: number): this {
    this.push('v', [y - this.y], this.x, y);
    return this;
  }

  /** A clockwise arc (as the screen shows it, y down) of less than half a turn. */
  arcTo(rx: number, ry: number, x: number, y: number): this {
    this.push('a', [rx, ry, 0, 0, 1, x - this.x, y - this.y], x, y);
    return this;
  }

  close(): this {
    this.push('z', [], this.startX, this.startY);
    return this;
  }
}

export interface RectShape {
  x: number;
  y: number;
  width: number;
  height: number;
  /** `undefined` when the file doesn't set it: it then takes the other's value (SVG's `auto`). */
  rx?: number;
  ry?: number;
}

/**
 * A `<rect>`, clockwise from its top left corner (past the corner's arc, when
 * it's rounded). Plain: three lines and the close, which is the fourth side.
 * Rounded: four lines and four arcs, then the close.
 */
export function rectCommands(shape: RectShape): PathBlockCommand[] {
  const { x, y, width, height } = shape;
  if (!(width > 0) || !(height > 0)) return [];
  // A radius below 0 isn't a radius: SVG 2 reads it as not set, so it takes the other's value.
  const set = (r: number | undefined): number | undefined => (r !== undefined && r >= 0 ? r : undefined);
  const rx = Math.min(set(shape.rx) ?? set(shape.ry) ?? 0, width / 2);
  const ry = Math.min(set(shape.ry) ?? set(shape.rx) ?? 0, height / 2);
  const pen = new Pen();
  if (rx === 0 || ry === 0) {
    return pen
      .moveTo(x, y)
      .horizontalTo(x + width)
      .verticalTo(y + height)
      .horizontalTo(x)
      .close().commands;
  }
  // A corner as wide as half the rect (a pill, a circle) leaves a side with no length.
  // SVG's own path has it as a line from a point to itself; it's left out here, since a
  // line of no length has no direction, which `offset` and the fillets need.
  const flat = width > 2 * rx;
  const tall = height > 2 * ry;
  pen.moveTo(x + rx, y);
  if (flat) pen.horizontalTo(x + width - rx);
  pen.arcTo(rx, ry, x + width, y + ry);
  if (tall) pen.verticalTo(y + height - ry);
  pen.arcTo(rx, ry, x + width - rx, y + height);
  if (flat) pen.horizontalTo(x + rx);
  pen.arcTo(rx, ry, x, y + height - ry);
  if (tall) pen.verticalTo(y + ry);
  pen.arcTo(rx, ry, x + rx, y);
  return pen.close().commands;
}

/** An `<ellipse>` (or a `<circle>`, with `rx === ry`): two arcs clockwise from its rightmost point, closed. */
export function ellipseCommands(cx: number, cy: number, rx: number, ry: number): PathBlockCommand[] {
  if (!(rx > 0) || !(ry > 0)) return [];
  return new Pen()
    .moveTo(cx + rx, cy)
    .arcTo(rx, ry, cx - rx, cy)
    .arcTo(rx, ry, cx + rx, cy)
    .close().commands;
}

export function lineCommands(x1: number, y1: number, x2: number, y2: number): PathBlockCommand[] {
  return new Pen().moveTo(x1, y1).lineTo(x2, y2).commands;
}

/** A `<polyline>`, or with `closed` a `<polygon>`, from its numbers in pairs. An odd last number is left out, as SVG does. */
export function polyCommands(numbers: number[], closed: boolean): PathBlockCommand[] {
  const points = Math.floor(numbers.length / 2);
  if (points < 2) return [];
  const pen = new Pen().moveTo(numbers[0], numbers[1]);
  for (let i = 1; i < points; i++) pen.lineTo(numbers[2 * i], numbers[2 * i + 1]);
  if (closed) pen.close();
  return pen.commands;
}

/**
 * The numbers of a `points="…"` attribute, by the same rules as path data's
 * numbers: separated by spaces, by one comma, or by the sign or dot that
 * starts the next. `null` when something in it isn't a number, a comma has no
 * number after it, or a number is too large to hold.
 */
export function readPoints(text: string): number[] | null {
  const numbers: number[] = [];
  const number = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
  const space = /\s*/y;
  const skipSpace = (from: number): number => {
    space.lastIndex = from;
    space.exec(text);
    return space.lastIndex;
  };
  let at = skipSpace(0);
  while (at < text.length) {
    number.lastIndex = at;
    const match = number.exec(text);
    if (!match) return null;
    const value = Number(match[0]);
    if (!Number.isFinite(value)) return null;
    numbers.push(value);
    at = skipSpace(number.lastIndex);
    if (text[at] === ',') {
      at = skipSpace(at + 1);
      if (at >= text.length) return null;
    }
  }
  return numbers;
}
