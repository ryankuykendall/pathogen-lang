/**
 * An SVG file as a program meets it (docs/svg-import.md): the tree, its
 * `viewBox`, and for any element its shape as a PathBlock's commands, placed
 * where the file has it.
 *
 * What the docs' "Shapes" and "What isn't read" tables say is decided here:
 * which elements are shapes, which are groups, which the file doesn't draw
 * (`<defs>`, a hidden layer, a `<switch>`'s other children), what a `<use>`
 * points to, and which transforms apply.
 */
import { FIXED_UNITS_LIST, readLength, readNumber, readTransform } from './lengths';
import { IDENTITY, multiply, translate } from './matrix';
import { describeElement, Paint } from './paint';
import { PathDataError, readPathData } from './path-data';
import { joinShapes, transformShape } from './place';
import { ellipseCommands, lineCommands, polyCommands, readPoints, rectCommands } from './shapes';
import { getAttribute, readSvgXml } from './xml';
import { computeBoundingBox } from '../evaluator/path-transforms';

import type { Matrix } from './matrix';
import type { SvgElement, SvgTree } from './xml';
import type { PathBlockCommand } from '../evaluator/types';

/** The elements that are shapes (docs/svg-import.md "Shapes"). */
export const SHAPE_NAMES: ReadonlySet<string> = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);
const SHAPES = SHAPE_NAMES;

/** Elements that draw what's inside them. `<svg>` is one only as the file's root. */
const GROUPS = new Set(['g', 'a', 'switch']);

/** Elements whose shapes the file keeps for later use, and doesn't draw where they stand. */
const KEPT_ASIDE = new Set(['defs', 'symbol', 'clipPath', 'mask', 'pattern', 'marker']);

const TEXT = new Set(['text', 'tspan', 'textPath', 'tref']);

const CONDITIONS = ['systemLanguage', 'requiredExtensions', 'requiredFeatures'];

/**
 * The most elements one `toPathBlock()` may go through. A file has 250,000 at
 * most, and reads each once. `<use>` can ask for the same elements again and
 * again, and a few lines of nested `<use>` can ask for millions: this stops
 * that file.
 */
export const MAX_SHAPES_VISITED = 1_000_000;

/** How many `<use>` elements can point one to the next. A drawing tool nests a handful. */
export const MAX_USE_DEPTH = 100;

/** Could a browser draw this element? What a `<switch>` chooses among: not a `<title>`, a `<desc>` or `<metadata>`. */
const isDrawable = (name: string): boolean =>
  SHAPES.has(name) || GROUPS.has(name) || TEXT.has(name) || name === 'use' || name === 'image' || name === 'svg';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A mistake in the file that stops a shape being read. `describe(file)` gives
 * the docs' wording, which puts the file's name in different places for
 * different mistakes.
 */
export class SvgShapeError extends Error {
  constructor(
    readonly code:
      | 'no-outline'
      | 'path-data'
      | 'length'
      | 'points'
      | 'transform'
      | 'use-missing'
      | 'use-loop'
      | 'use-symbol-viewbox'
      | 'inner-svg'
      | 'too-many',
    readonly element: SvgElement,
    private readonly compose: (file: string) => string,
  ) {
    super(compose('the file'));
    this.name = 'SvgShapeError';
  }

  describe(file: string): string {
    return this.compose(file);
  }
}

/** `<rect id="outline"> at art/plate.svg line 4`: an element and where it is. */
const placeOf = (element: SvgElement, file: string): string =>
  `${describeElement(element)} at ${file} line ${element.line}`;

/** One shape the file draws: the element it came from, its commands in place, and all that transformed it. */
export interface DrawnShape {
  element: SvgElement;
  commands: PathBlockCommand[];
  matrix: Matrix;
}

/** An element inside an `<svg>` that is itself inside the file's `<svg>`: its box and scale aren't read. */
const innerSvg = (element: SvgElement): SvgShapeError =>
  new SvgShapeError(
    'inner-svg',
    element,
    (file) => `${placeOf(element, file)} is inside a second <svg>, which Pathogen doesn't read.`,
  );

/** How far a gathering of shapes has gone. Exported only because the document's members name it. */
export interface Walk {
  visited: number;
  /** The elements `<use>` is in the middle of drawing: one that comes round again is a loop. */
  using: SvgElement[];
}

/**
 * No member here is `private` (nor in `Paint`): a document is part of an
 * imported file's value, so this class is inside the `Value` type, which the
 * library's two type bundles (`pathogen-lang` and `pathogen-lang/node`) each
 * declare. A private member makes two declarations of one class unrelated
 * types, and the language server, which hands a graph from one bundle to the
 * other, then doesn't compile (found building the .vsix, SVG import step 7;
 * tests/language-server-typecheck.test.ts). Members marked internal are for
 * this file alone.
 */
export class SvgDocument {
  readonly tree: SvgTree;

  readonly paint: Paint;

  /** @internal */
  readonly transforms = new WeakMap<SvgElement, Matrix>();

  constructor(source: string) {
    this.tree = readSvgXml(source);
    this.paint = new Paint(this.tree);
  }

  get root(): SvgElement {
    return this.tree.root;
  }

  /** The root's `width` or `height` as written, or `null`. */
  size(which: 'width' | 'height'): string | null {
    return getAttribute(this.root, which) ?? null;
  }

  /**
   * The file's `viewBox`; without one, a box from its `width` and `height`
   * when both have a fixed size; without those, `null`.
   */
  viewBox(): Box | null {
    const written = getAttribute(this.root, 'viewBox');
    if (written !== undefined) {
      const numbers = written
        .trim()
        .split(/[ \t\n\r\f,]+/)
        .map(readNumber);
      const [x, y, width, height] = numbers;
      if (numbers.length === 4 && x !== null && y !== null && width !== null && height !== null) {
        if (width >= 0 && height >= 0) return { x, y, width, height };
      }
    }
    const width = readLength(this.size('width') ?? '');
    const height = readLength(this.size('height') ?? '');
    if (width.ok && height.ok && width.value >= 0 && height.value >= 0) {
      return { x: 0, y: 0, width: width.value, height: height.value };
    }
    return null;
  }

  /** An element's own `transform`, as a matrix. @internal */
  ownTransform(element: SvgElement): Matrix {
    const known = this.transforms.get(element);
    if (known) return known;
    const written = getAttribute(element, 'transform');
    let matrix: Matrix = IDENTITY;
    if (written !== undefined) {
      const read = readTransform(written);
      if (read === null) {
        throw new SvgShapeError(
          'transform',
          element,
          (file) => `${placeOf(element, file)} has transform="${shorten(written)}", which Pathogen can't read.`,
        );
      }
      matrix = read;
    }
    this.transforms.set(element, matrix);
    return matrix;
  }

  /** The transforms of everything around an element, outermost first, as one matrix. Its own isn't in it. @internal */
  matrixAround(element: SvgElement): Matrix {
    const chain: SvgElement[] = [];
    for (let at = element.parent; at !== null; at = at.parent) chain.push(at);
    let matrix: Matrix = IDENTITY;
    for (let i = chain.length - 1; i >= 0; i--) {
      const around = chain[i];
      // An <svg> inside the <svg> has a box and a scale of its own, which aren't read.
      if (around.name === 'svg' && around !== this.root) throw innerSvg(element);
      matrix = multiply(matrix, this.ownTransform(around));
    }
    return matrix;
  }

  /** Everything that transforms an element's shape: the groups around it, then its own. For its stroke's width. */
  matrixOf(element: SvgElement): Matrix {
    return this.under(this.matrixAround(element), element);
  }

  /**
   * `el.toPathBlock()`: the element's shape, or for a group every shape the
   * file draws inside it, as one run of commands that starts with a move from
   * the file's (0, 0).
   */
  commands(element: SvgElement): PathBlockCommand[] {
    return joinShapes(this.drawnShapes(element).map((shape) => shape.commands));
  }

  /**
   * The shapes behind `commands`, one by one in the file's order: for a count
   * of what a file draws, and for drawing each in its own paint.
   */
  drawnShapes(element: SvgElement): DrawnShape[] {
    if (TEXT.has(element.name)) {
      throw new SvgShapeError(
        'no-outline',
        element,
        (file) =>
          `${describeElement(element)} has no outline. In the tool that made ${file}, convert the text to paths.`,
      );
    }
    const asked =
      SHAPES.has(element.name) ||
      GROUPS.has(element.name) ||
      KEPT_ASIDE.has(element.name) ||
      element.name === 'use' ||
      element === this.root;
    if (element.name === 'svg' && element !== this.root) throw innerSvg(element);
    if (!asked) {
      throw new SvgShapeError('no-outline', element, () => `${describeElement(element)} has no outline.`);
    }
    const shapes: DrawnShape[] = [];
    this.collect(element, this.matrixAround(element), shapes, { visited: 0, using: [] }, true);
    return shapes;
  }

  /** `el.boundingBox()`: the box around what the element draws, or `null` when it draws nothing. */
  boundingBox(element: SvgElement): Box | null {
    const commands = this.commands(element);
    if (commands.length === 0) return null;
    // Without the first move from the file's (0, 0), which isn't part of the shape.
    const first = commands[0];
    return computeBoundingBox([{ ...first, start: first.end, args: [0, 0] }, ...commands.slice(1)]);
  }

  /**
   * Gather the shapes `element` draws, each under `base` and its own
   * transform. `asked` is true for the element a program named: it's entered
   * whatever it is. Inside it, only what the file draws is.
   * @internal
   */
  collect(element: SvgElement, base: Matrix, out: DrawnShape[], walk: Walk, asked: boolean): void {
    if (++walk.visited > MAX_SHAPES_VISITED) {
      throw new SvgShapeError(
        'too-many',
        element,
        (file) =>
          `${file} asks for more shapes at once than Pathogen reads: its <use> elements draw each other over and over.`,
      );
    }
    const name = element.name;
    // `display: none` takes out an element and all inside it. `visibility: hidden` doesn't:
    // a shape inside a hidden group can be visible again, so that is asked of each shape.
    if (!asked && this.paint.isDisplayNone(element)) return;

    if (SHAPES.has(name)) {
      if (!asked && this.paint.isInvisible(element)) return;
      const commands = shapeOf(element);
      const matrix = this.under(base, element);
      if (commands.length > 0) out.push({ element, commands: transformShape(commands, matrix), matrix });
      return;
    }
    if (name === 'use') {
      if (!asked && this.paint.isInvisible(element)) return;
      this.collectUse(element, this.under(base, element), out, walk);
      return;
    }
    const isGroup = GROUPS.has(name) || element === this.root || (asked && KEPT_ASIDE.has(name));
    if (!isGroup) return;

    const matrix = this.under(base, element);
    if (name === 'switch') {
      // The first child with no condition on it: the one a browser falls back on. Only a
      // child that could be drawn is a candidate; a <title> or a <desc> is passed over.
      const chosen = element.children.find(
        (child) => isDrawable(child.name) && CONDITIONS.every((c) => getAttribute(child, c) === undefined),
      );
      if (chosen) this.collect(chosen, matrix, out, walk, false);
      return;
    }
    for (const child of element.children) this.collect(child, matrix, out, walk, false);
  }

  /** `base` with the element's own transform after it. Refused when the two come to more than a number holds. @internal */
  under(base: Matrix, element: SvgElement): Matrix {
    const matrix = multiply(base, this.ownTransform(element));
    if (!matrix.every(Number.isFinite)) {
      throw new SvgShapeError(
        'transform',
        element,
        (file) => `${placeOf(element, file)} is under transforms too large for a number to hold.`,
      );
    }
    return matrix;
  }

  /** A `<use>`: the element it points to, drawn again under the `<use>`'s transform and its `x` and `y`. @internal */
  collectUse(use: SvgElement, base: Matrix, out: DrawnShape[], walk: Walk): void {
    let href = getAttribute(use, 'href');
    if (href === undefined) {
      for (let i = 0; i < use.attributes.length; i += 2) {
        if (use.attributes[i].endsWith(':href')) href = use.attributes[i + 1];
      }
    }
    // A <use> that names nothing draws nothing, as in a browser. (A link out of the file was dropped as it was read.)
    const hash = href === undefined ? -1 : href.indexOf('#');
    if (href === undefined || hash === -1) return;
    const id = href.slice(hash + 1);
    const target = this.tree.ids.get(id);
    if (!target) {
      throw new SvgShapeError(
        'use-missing',
        use,
        (file) => `<use> at ${file} line ${use.line} points to #${shorten(id)}, which the file doesn't have.`,
      );
    }
    if (walk.using.includes(target) || target === use) {
      throw new SvgShapeError(
        'use-loop',
        use,
        (file) => `<use> at ${file} line ${use.line} points to #${shorten(id)}, which leads back to this <use>.`,
      );
    }
    // One <use> pointing to the next, and that to the next: each step is a step deeper for
    // this code too, and a chain of twenty thousand would run it out of room.
    if (walk.using.length >= MAX_USE_DEPTH) {
      throw new SvgShapeError(
        'too-many',
        use,
        (file) =>
          `<use> at ${file} line ${use.line} is more than ${MAX_USE_DEPTH} steps along a chain of <use> elements, each pointing to the next, which Pathogen doesn't read.`,
      );
    }
    if (target.name === 'svg') throw innerSvg(target);
    if (target.name === 'symbol' && getAttribute(target, 'viewBox') !== undefined) {
      throw new SvgShapeError(
        'use-symbol-viewbox',
        use,
        (file) =>
          `<use> at ${file} line ${use.line} points to the symbol #${shorten(id)}, which has its own viewBox. Pathogen doesn't read that yet: in the tool that made the file, expand the symbol.`,
      );
    }
    const matrix = multiply(base, translate(lengthOf(use, 'x', 0), lengthOf(use, 'y', 0)));
    walk.using.push(target);
    // The target is drawn where the <use> stands: its own transform applies, the groups around it don't.
    // A <symbol> or anything else kept aside is entered here, which is what a <use> is for.
    this.collect(target, matrix, out, walk, KEPT_ASIDE.has(target.name));
    walk.using.pop();
  }
}

/** A length attribute, converted; `otherwise` when the element doesn't have it. */
function lengthOf(element: SvgElement, attribute: string, otherwise: number): number {
  const written = getAttribute(element, attribute);
  if (written === undefined) return otherwise;
  const read = readLength(written);
  if (read.ok) return read.value;
  throw new SvgShapeError(
    'length',
    element,
    (file) =>
      `${placeOf(element, file)} has ${attribute}="${shorten(written)}". Pathogen reads a length with a fixed size: a plain number, or one in ${FIXED_UNITS_LIST}.`,
  );
}

/** A radius that can be `auto` (SVG 2): `undefined` when it's missing or `auto`. */
function radiusOf(element: SvgElement, attribute: string): number | undefined {
  const written = getAttribute(element, attribute);
  if (written === undefined || written.trim().toLowerCase() === 'auto') return undefined;
  return lengthOf(element, attribute, 0);
}

/** One shape element's own commands, before any transform. */
function shapeOf(element: SvgElement): PathBlockCommand[] {
  switch (element.name) {
    case 'path': {
      const d = getAttribute(element, 'd');
      if (d === undefined) return [];
      try {
        return readPathData(d);
      } catch (err) {
        if (!(err instanceof PathDataError)) throw err;
        const reason = err.message;
        throw new SvgShapeError(
          'path-data',
          element,
          (file) => `${file} line ${element.line}: the path data of ${describeElement(element)} ${reason}`,
        );
      }
    }
    case 'rect':
      return rectCommands({
        x: lengthOf(element, 'x', 0),
        y: lengthOf(element, 'y', 0),
        width: lengthOf(element, 'width', 0),
        height: lengthOf(element, 'height', 0),
        rx: radiusOf(element, 'rx'),
        ry: radiusOf(element, 'ry'),
      });
    case 'circle': {
      const r = lengthOf(element, 'r', 0);
      return ellipseCommands(lengthOf(element, 'cx', 0), lengthOf(element, 'cy', 0), r, r);
    }
    case 'ellipse': {
      const rx = radiusOf(element, 'rx');
      const ry = radiusOf(element, 'ry');
      return ellipseCommands(lengthOf(element, 'cx', 0), lengthOf(element, 'cy', 0), rx ?? ry ?? 0, ry ?? rx ?? 0);
    }
    case 'line':
      return lineCommands(
        lengthOf(element, 'x1', 0),
        lengthOf(element, 'y1', 0),
        lengthOf(element, 'x2', 0),
        lengthOf(element, 'y2', 0),
      );
    default: {
      // polyline, polygon
      const written = getAttribute(element, 'points');
      if (written === undefined) return [];
      const numbers = readPoints(written);
      if (numbers === null) {
        throw new SvgShapeError(
          'points',
          element,
          (file) => `${placeOf(element, file)} has points="${shorten(written)}", which Pathogen can't read.`,
        );
      }
      return polyCommands(numbers, element.name === 'polygon');
    }
  }
}

/** A value for a message: its first characters when it's long. */
function shorten(value: string): string {
  return value.length > 40 ? `${value.slice(0, 40)}…` : value;
}
