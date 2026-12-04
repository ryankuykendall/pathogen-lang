/**
 * Path data from an SVG file (docs/svg-import.md, "Shapes").
 *
 * The evaluator's own tokenizer (`tokenizePathData`) reads text the evaluator
 * wrote: it skips what it doesn't know and doesn't count a command's numbers.
 * That's wrong for a file from somewhere else, where a skipped character moves
 * every number after it into the wrong place and the shape is quietly a
 * different one. This reader takes SVG's grammar as written and stops at the
 * first thing outside it, saying where.
 *
 * What comes out is what a PathBlock holds: lowercase commands with relative
 * numbers, one group of numbers per command, `S` and `T` written in full as
 * `c` and `q`, starting with a move from (0, 0).
 */
import { COMMAND_ARITY, normalizeToRelativeArgs, trackExpandedCommands } from '../evaluator/path-data';

import type { RawPathCommand } from '../evaluator/path-data';
import type { PathBlockCommand } from '../evaluator/types';

/** Where path data stopped making sense. `character` counts from 1. */
export class PathDataError extends Error {
  constructor(
    readonly character: number,
    readonly near: string,
    readonly reason: string,
  ) {
    super(`stops making sense at character ${character} ("${near}"): ${reason}`);
    this.name = 'PathDataError';
  }
}

const NEAR_LENGTH = 20;

const isDigit = (ch: string | undefined): boolean => ch !== undefined && ch >= '0' && ch <= '9';
const isSpace = (ch: string | undefined): boolean =>
  ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
const startsNumber = (ch: string | undefined): boolean => isDigit(ch) || ch === '-' || ch === '+' || ch === '.';

function plural(n: number, word: string): string {
  return n === 1 ? `${n} ${word}` : `${n} ${word}s`;
}

/** The single-group raw commands of `d`, or a PathDataError. */
export function tokenizePathDataStrict(d: string): RawPathCommand[] {
  const out: RawPathCommand[] = [];
  const len = d.length;
  let i = 0;

  const skipSpace = (): void => {
    while (i < len && isSpace(d[i])) i++;
  };
  /** The text of the command that starts at `from`, as far as `to`, shortened. */
  const near = (from: number, to: number): string => {
    const text = d
      .slice(from, Math.min(Math.max(to, from + 1), from + 4 * NEAR_LENGTH))
      .trim()
      .replace(/\s+/g, ' ');
    return text.length > NEAR_LENGTH ? `${text.slice(0, NEAR_LENGTH)}…` : text;
  };

  skipSpace();
  while (i < len) {
    const letterAt = i;
    const letter = d[i];
    const upper = letter.toUpperCase();
    const arity = COMMAND_ARITY[upper];
    if (arity === undefined) {
      throw new PathDataError(i + 1, near(i, i + 1), `"${letter}" isn't part of path data.`);
    }
    if (out.length === 0 && upper !== 'M') {
      throw new PathDataError(i + 1, near(i, i + 1), 'path data starts with M or m.');
    }
    i++;
    skipSpace();

    const args: number[] = [];
    const isArc = upper === 'A';
    while (i < len && startsNumber(d[i])) {
      const slot = args.length % 7;
      if (isArc && (slot === 3 || slot === 4)) {
        // An arc's two flags are one character each, which is how `1110` reads as 1, 1, 10.
        if (d[i] !== '0' && d[i] !== '1') {
          throw new PathDataError(letterAt + 1, near(letterAt, i + 1), "an arc's two flags are 0 or 1.");
        }
        args.push(d[i] === '1' ? 1 : 0);
        i++;
      } else {
        const start = i;
        if (d[i] === '-' || d[i] === '+') i++;
        let sawDigit = false;
        while (isDigit(d[i])) {
          sawDigit = true;
          i++;
        }
        if (d[i] === '.') {
          i++;
          while (isDigit(d[i])) {
            sawDigit = true;
            i++;
          }
        }
        if (!sawDigit) {
          throw new PathDataError(letterAt + 1, near(letterAt, i), `"${d.slice(start, i)}" isn't a number.`);
        }
        // An exponent counts only with digits after it; otherwise the `e` is left for the next read to refuse.
        if (d[i] === 'e' || d[i] === 'E') {
          let j = i + 1;
          if (d[j] === '-' || d[j] === '+') j++;
          if (isDigit(d[j])) {
            while (isDigit(d[j])) j++;
            i = j;
          }
        }
        const value = Number(d.slice(start, i));
        if (!Number.isFinite(value)) {
          // The number can be as long as the file; the message holds its first characters.
          throw new PathDataError(letterAt + 1, near(letterAt, i), `${near(start, i)} is too large a number.`);
        }
        args.push(value);
      }
      skipSpace();
      if (d[i] === ',') {
        i++;
        skipSpace();
        if (!startsNumber(d[i])) {
          throw new PathDataError(letterAt + 1, near(letterAt, i), 'a comma needs a number after it.');
        }
      }
    }

    // Something that's neither a number nor a command is the mistake to name, before any count.
    if (i < len && COMMAND_ARITY[d[i].toUpperCase()] === undefined) {
      throw new PathDataError(i + 1, near(i, i + 1), `"${d[i]}" isn't part of path data.`);
    }

    if (arity === 0) {
      if (args.length > 0) throw new PathDataError(letterAt + 1, near(letterAt, i), `${letter} takes no numbers.`);
      out.push({ command: letter, args });
    } else {
      const left = args.length % arity;
      if (args.length === 0 || (left !== 0 && args.length < arity)) {
        throw new PathDataError(letterAt + 1, near(letterAt, i), `${letter} needs ${plural(arity, 'number')}.`);
      }
      if (left !== 0) {
        throw new PathDataError(
          letterAt + 1,
          near(letterAt, i),
          `${letter} takes its numbers ${arity} at a time, and ${left} ${left === 1 ? 'is' : 'are'} left over.`,
        );
      }
      for (let k = 0; k < args.length; k += arity) {
        // Groups after a move's first are lines (SVG's rule).
        const command = upper === 'M' && k > 0 ? (letter === 'M' ? 'L' : 'l') : letter;
        out.push({ command, args: args.slice(k, k + arity) });
      }
    }
  }
  return out;
}

/**
 * Read `d` as a PathBlock's commands. An empty `d` is no commands.
 *
 * Two of SVG's own rules for arcs are applied here, so nothing later needs
 * them: an arc with a radius of 0 is a line, and an arc that ends where it
 * starts isn't drawn.
 */
export function readPathData(d: string): PathBlockCommand[] {
  const raw = tokenizePathDataStrict(d).map((cmd): RawPathCommand => {
    if (cmd.command !== 'A' && cmd.command !== 'a') return cmd;
    const [rx, ry, rotation, large, sweep, x, y] = cmd.args;
    if (rx === 0 || ry === 0) return { command: cmd.command === 'A' ? 'L' : 'l', args: [x, y] };
    return { command: cmd.command, args: [Math.abs(rx), Math.abs(ry), rotation, large, sweep, x, y] };
  });
  const out: PathBlockCommand[] = [];
  for (const cmd of trackExpandedCommands(raw)) {
    const lower = cmd.command.toLowerCase();
    if (lower === 'a' && cmd.start.x === cmd.end.x && cmd.start.y === cmd.end.y) continue;
    out.push({
      command: lower,
      args: normalizeToRelativeArgs(cmd.command, cmd.args, cmd.start),
      start: cmd.start,
      end: cmd.end,
    });
  }
  return out;
}
