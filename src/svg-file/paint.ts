/**
 * An element's paint (docs/svg-import.md, "Paint"), in the two forms the docs
 * give it:
 *
 * - **as the file writes it** (`el.computedStyles`): each property as text,
 *   gathered from everywhere the file keeps it and worked out as a browser
 *   works it out, with nothing converted;
 * - **as the file draws it** (`el.styles`): the same, with a stroke's width
 *   and dashes scaled by the transforms around the shape, lengths with units
 *   converted, group opacity multiplied in, `currentColor` resolved, and a
 *   gradient or pattern read as `none`.
 *
 * Where paint is kept, weakest first: an attribute (`fill="red"`), a `<style>`
 * rule, `style="…"`. `!important` lifts a rule over `style="…"`, and an
 * important `style="…"` over everything. Between two rules the heavier
 * selector wins, then the later rule.
 */
import { readDeclarations, readStyleSheet } from './css';
import { FIXED_UNITS_LIST, readLength, readNumber } from './lengths';
import { strokeScale } from './matrix';
import { matches } from './selectors';
import { getAttribute, SvgFileError } from './xml';

import type { StyleRule } from './css';
import type { Matrix } from './matrix';
import type { SvgElement, SvgTree } from './xml';

/** The properties `el.styles` and `el.computedStyles` hold, in the docs' order. */
export const PAINT_PROPERTIES = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'fill-rule',
  'fill-opacity',
  'stroke-opacity',
  'opacity',
] as const;

/** A gradient's `<stop>` has two more in `computedStyles`. */
export const STOP_PROPERTIES = ['stop-color', 'stop-opacity'] as const;

/** Read for what they decide (is it drawn? what is `currentColor`?), not handed to a program. */
const OTHER_PROPERTIES = ['color', 'display', 'visibility', 'vector-effect'] as const;

const KNOWN = new Set<string>([...PAINT_PROPERTIES, ...STOP_PROPERTIES, ...OTHER_PROPERTIES]);

/** The properties a group hands down to what's inside it. `opacity`, `display` and the stop's two aren't. */
const INHERITED = new Set<string>([
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'fill-rule',
  'fill-opacity',
  'stroke-opacity',
  'color',
  'visibility',
]);

/** SVG's own values where the file sets none. A property not here has none: it reads as `null`. */
const DEFAULTS: Record<string, string> = { fill: 'black', stroke: 'none', 'stroke-width': '1' };

/**
 * The most rule-against-element tries one file's paint may cost. Rules are
 * sorted by the id, class or name they end in, so an honest file tries a
 * handful per element. A file can still be built so that every rule ends in
 * the class every element has: 100,000 rules over 250,000 elements. Past this
 * the file is refused, which a file from a drawing tool never comes near.
 */
export const MAX_RULE_TRIES = 5_000_000;

interface Winner {
  value: string;
  /** 0 attribute, 1 rule, 2 style="…", 3 important rule, 4 important style="…". */
  level: number;
  specificity: number;
  order: number;
}

/** `<circle id="ring">` for a message: the element's name, and its id when it has one. */
export function describeElement(element: SvgElement): string {
  const id = getAttribute(element, 'id');
  return id === undefined || id === '' ? `<${element.name}>` : `<${element.name} id="${id}">`;
}

/**
 * A value `el.styles` can't carry. `describe(file)` gives the docs' wording:
 * `<circle id="ring"> at art/logo.svg line 10 has stroke-width: 2em. A style reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in. el.computedStyles has it as written.`
 */
export class PaintError extends Error {
  constructor(
    readonly element: SvgElement,
    readonly property: string,
    readonly value: string,
    readonly kind: 'length',
  ) {
    super(PaintError.compose('the file', element, property, value));
    this.name = 'PaintError';
  }

  describe(file: string): string {
    return PaintError.compose(file, this.element, this.property, this.value);
  }

  private static compose(file: string, element: SvgElement, property: string, value: string): string {
    return `${describeElement(element)} at ${file} line ${element.line} has ${property}: ${value}. A style reads a length with a fixed size: a plain number, or one in ${FIXED_UNITS_LIST}. el.computedStyles has it as written.`;
  }
}

/**
 * A file's paint: its `<style>` rules, read once, and each element's values, worked out when first asked.
 *
 * No member is `private`, for the reason at `SvgDocument` (document.ts): a
 * document holds its paint, and a document is inside the `Value` type.
 */
export class Paint {
  /** @internal */
  readonly byId = new Map<string, StyleRule[]>();

  /** @internal */
  readonly byClass = new Map<string, StyleRule[]>();

  /** @internal */
  readonly byName = new Map<string, StyleRule[]>();

  /** @internal */
  readonly others: StyleRule[] = [];

  /** @internal */
  readonly specified = new WeakMap<SvgElement, Map<string, string>>();

  /** @internal */
  tries = 0;

  /** How many rules were read, for the editor's summary and the tests. */
  readonly ruleCount: number;

  constructor(tree: SvgTree) {
    let order = 0;
    let count = 0;
    // Every <style> in the file, in order, wherever it sits.
    const pending: SvgElement[] = [tree.root];
    while (pending.length > 0) {
      const element = pending.pop()!;
      if (element.name === 'style') {
        const type = getAttribute(element, 'type');
        if (type === undefined || type.trim() === '' || type.trim().toLowerCase() === 'text/css') {
          const rules = readStyleSheet(element.text, order);
          for (const rule of rules) {
            this.file(rule);
            order = Math.max(order, rule.order + 1);
          }
          count += rules.length;
        }
      }
      for (let i = element.children.length - 1; i >= 0; i--) pending.push(element.children[i]);
    }
    this.ruleCount = count;
  }

  /** Sort a rule by what its last part asks for, so only rules that could match an element are tried on it. @internal */
  file(rule: StyleRule): void {
    const last = rule.selector.parts[rule.selector.parts.length - 1];
    const add = (map: Map<string, StyleRule[]>, key: string): void => {
      const list = map.get(key);
      if (list) list.push(rule);
      else map.set(key, [rule]);
    };
    if (last.id !== null) add(this.byId, last.id);
    else if (last.classes.length > 0) add(this.byClass, last.classes[0]);
    else if (last.name !== null) add(this.byName, last.name);
    else this.others.push(rule);
  }

  /** The value each known property is given on this element itself, by attribute, rule or `style="…"`. @internal */
  specifiedOn(element: SvgElement): Map<string, string> {
    const known = this.specified.get(element);
    if (known) return known;

    const winners = new Map<string, Winner>();
    const offer = (property: string, value: string, level: number, specificity: number, order: number): void => {
      if (!KNOWN.has(property)) return;
      const held = winners.get(property);
      if (
        !held ||
        level > held.level ||
        (level === held.level &&
          (specificity > held.specificity || (specificity === held.specificity && order >= held.order)))
      ) {
        winners.set(property, { value, level, specificity, order });
      }
    };

    // Attributes: the weakest.
    const list = element.attributes;
    for (let i = 0; i < list.length; i += 2) {
      if (KNOWN.has(list[i]) && list[i + 1].trim() !== '') offer(list[i], list[i + 1].trim(), 0, 0, 0);
    }

    // Rules that could match, by the element's id, classes and name.
    const tryRules = (rules: StyleRule[] | undefined): void => {
      if (!rules) return;
      this.tries += rules.length;
      if (this.tries > MAX_RULE_TRIES) {
        throw new SvgFileError('has more <style> rules, matching more elements, than Pathogen reads.');
      }
      for (const rule of rules) {
        if (!matches(element, [rule.selector])) continue;
        for (const declaration of rule.declarations) {
          offer(declaration.property, declaration.value, declaration.important ? 3 : 1, rule.specificity, rule.order);
        }
      }
    };
    if (this.ruleCount > 0) {
      const id = getAttribute(element, 'id');
      if (id !== undefined) tryRules(this.byId.get(id));
      const classes = getAttribute(element, 'class');
      if (classes !== undefined) {
        for (const word of new Set(classes.split(/[ \t\n\r\f]+/))) if (word !== '') tryRules(this.byClass.get(word));
      }
      tryRules(this.byName.get(element.name));
      tryRules(this.others);
    }

    // style="…": over every rule that isn't important.
    const inline = getAttribute(element, 'style');
    if (inline !== undefined) {
      for (const declaration of readDeclarations(inline)) {
        offer(declaration.property, declaration.value, declaration.important ? 4 : 2, 0, 0);
      }
    }

    const out = new Map<string, string>();
    for (const [property, winner] of winners) out.set(property, winner.value);
    this.specified.set(element, out);
    return out;
  }

  /**
   * A property's value on an element as the file works it out: its own, or for
   * a property a group hands down (and for `inherit`) the nearest one above,
   * or SVG's default, or `null`.
   */
  valueOf(element: SvgElement, property: string): string | null {
    for (let at: SvgElement | null = element; at !== null; at = at.parent) {
      const own = this.specifiedOn(at).get(property);
      if (own !== undefined && own.toLowerCase() !== 'inherit') return own;
      if (own === undefined && !INHERITED.has(property)) break;
    }
    return Object.hasOwn(DEFAULTS, property) ? DEFAULTS[property] : null;
  }

  /** `el.computedStyles`: each property as text, `null` where the file sets none. */
  written(element: SvgElement): [property: string, value: string | null][] {
    const properties: readonly string[] =
      element.name === 'stop' ? [...PAINT_PROPERTIES, ...STOP_PROPERTIES] : PAINT_PROPERTIES;
    return properties.map((property) => [property, this.valueOf(element, property)]);
  }

  /**
   * `display: none` on this element itself, which takes it and everything
   * inside it out of the drawing. For a walk down from a group, which never
   * goes into what it has found this on, so the groups above needn't be asked.
   */
  isDisplayNone(element: SvgElement): boolean {
    return this.specifiedOn(element).get('display')?.toLowerCase() === 'none';
  }

  /**
   * `visibility: hidden`, as it works out for this element. Unlike
   * `display: none` it's handed down and can be undone: a shape that says
   * `visible` inside a hidden group is drawn. So it's asked of a shape, never
   * used to skip a group.
   */
  isInvisible(element: SvgElement): boolean {
    const visibility = this.valueOf(element, 'visibility')?.toLowerCase();
    return visibility === 'hidden' || visibility === 'collapse';
  }

  /** Does the file draw this element? Not under `display: none` (its own or a group's), nor when hidden. */
  isDrawn(element: SvgElement): boolean {
    for (let at: SvgElement | null = element; at !== null; at = at.parent) {
      if (this.isDisplayNone(at)) return false;
    }
    return !this.isInvisible(element);
  }

  /**
   * `el.styles`: the paint as the file draws it, as declarations for a style.
   * `matrix` is everything that transforms the shape: its own `transform` and
   * its groups'. Throws `PaintError` for a length with no fixed size.
   */
  drawn(element: SvgElement, matrix: Matrix): [property: string, value: string][] {
    const out: [string, string][] = [];
    const scaling =
      this.valueOf(element, 'vector-effect')?.toLowerCase() === 'non-scaling-stroke' ? 1 : strokeScale(matrix);
    // `whole` is the property's value as the file has it, for the message: one length of a
    // dash pattern is read at a time, and the message shows the pattern.
    const length = (property: string, part: string, whole: string): number => {
      const read = readLength(part);
      if (!read.ok) throw new PaintError(element, property, whole, 'length');
      return read.value * scaling;
    };

    for (const property of PAINT_PROPERTIES) {
      const value = this.valueOf(element, property);
      if (property === 'opacity') {
        const product = this.opacityThrough(element);
        if (product !== null) out.push([property, product]);
      } else if (value !== null) {
        if (property === 'fill' || property === 'stroke') {
          out.push([property, this.colour(element, value)]);
        } else if (property === 'stroke-width' || property === 'stroke-dashoffset') {
          out.push([property, format(length(property, value, value))]);
        } else if (property === 'stroke-dasharray') {
          // Lengths between spaces and commas; a comma with nothing after it adds nothing.
          const parts = value.split(/[ \t\n\r\f,]+/).filter((part) => part !== '');
          const none = value.trim().toLowerCase() === 'none' || parts.length === 0;
          out.push([property, none ? 'none' : parts.map((part) => format(length(property, part, value))).join(' ')]);
        } else {
          out.push([property, value]);
        }
      }
    }
    return out;
  }

  /** A fill or stroke as drawn: a gradient or pattern is `none`, and `currentColor` is the colour it stands for. @internal */
  colour(element: SvgElement, value: string): string {
    const lower = value.trim().toLowerCase();
    if (lower.startsWith('url(')) return 'none';
    if (lower !== 'currentcolor') return value;
    const colour = this.valueOf(element, 'color');
    return colour === null || colour.trim().toLowerCase() === 'currentcolor' ? 'black' : colour;
  }

  /**
   * An element's opacity with its groups' multiplied in, or `null` when none of
   * them sets one. When one is written in a way that can't be multiplied, the
   * element's own is given as written, for the style's checks to judge.
   * @internal
   */
  opacityThrough(element: SvgElement): string | null {
    let product = 1;
    let any = false;
    for (let at: SvgElement | null = element; at !== null; at = at.parent) {
      if (this.specifiedOn(at).has('opacity')) {
        // `valueOf`, for `opacity: inherit`: that element's opacity is its group's, once more.
        const own = this.valueOf(at, 'opacity');
        if (own !== null) {
          const number = readOpacity(own);
          if (number === null) return this.valueOf(element, 'opacity');
          product *= number;
          any = true;
        }
      }
    }
    return any ? format(product) : null;
  }
}

/** An opacity as a number from 0 to 1: `0.5`, or CSS's `50%`. `null` when it's neither. */
function readOpacity(text: string): number | null {
  const trimmed = text.trim();
  const number = trimmed.endsWith('%') ? readNumber(trimmed.slice(0, -1)) : readNumber(trimmed);
  if (number === null) return null;
  return Math.min(1, Math.max(0, trimmed.endsWith('%') ? number / 100 : number));
}

/** A number for a style: at most six decimals, and no `-0`. */
function format(value: number): string {
  const rounded = Number(value.toFixed(6));
  return String(rounded === 0 ? 0 : rounded);
}
