/**
 * Selectors for an imported SVG file (docs/svg-import.md, "Finding elements").
 *
 * The part of CSS's selectors the docs name, and nothing else:
 *
 *     path   #outline   .hole   [data-name="Cuts"]   [data-name]
 *     g path   g > path   rect.hole   g#cuts .hole   .hole, .slot
 *
 * Anything else CSS allows (`:hover`, `:nth-child(2)`, `+`, `~`, `*`) is an
 * error that names the part, so a selector never quietly matches less than it
 * says. Names are matched exactly, capitals and all, as XML has them
 * (`linearGradient`). An attribute's name can hold a colon, taken as written:
 * `[inkscape:label="Cuts"]`.
 *
 * The same reader serves the file's own `<style>` rules, which are read with
 * the selectors `querySelector` reads (build plan, decision 6).
 */
import { getAttribute } from './xml';

import type { SvgElement } from './xml';

/** One element's worth of a selector: `rect.hole[data-name]`. */
export interface CompoundSelector {
  /** The element's name, or `null` when the selector doesn't give one. */
  name: string | null;
  id: string | null;
  classes: string[];
  /** `value` is `null` for `[name]`, which matches any value. */
  attributes: { name: string; value: string | null }[];
}

/** Compounds joined by spaces and `>`: `g#cuts > .hole`. `joins[i]` sits between `parts[i]` and `parts[i + 1]`. */
export interface ComplexSelector {
  parts: CompoundSelector[];
  joins: ('inside' | 'directly-inside')[];
}

/** A selector as written, with commas: `.hole, .slot`. */
export type SelectorList = ComplexSelector[];

const SUPPORTED = 'Selectors take names, #ids, .classes, [attributes], spaces, > and commas.';

/**
 * A selector that can't be read. `reason` is the whole sentence after
 * `querySelector("…"): `, as the docs have it:
 * `:first-child isn't supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.`
 */
export class SelectorError extends Error {
  constructor(
    readonly reason: string,
    /** The part of the selector the reason names, for an editor's underline: offsets into the selector's text. */
    readonly from: number,
    readonly to: number,
  ) {
    super(reason);
    this.name = 'SelectorError';
  }
}

/**
 * The longest selector that's read. One a person writes is a few dozen
 * characters. A file's own `<style>` rules are read with this too, and a file
 * can hold a selector of megabytes: the limit bounds what such a one can cost,
 * to read and then to match against every element.
 */
export const MAX_SELECTOR_LENGTH = 4096;

const isSpace = (ch: string | undefined): boolean =>
  ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';

const HAS_SPACE = /[ \t\n\r\f]/;

const isHexDigit = (ch: string): boolean =>
  (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');

/** A piece of the selector for a message: its first characters when it's long. */
const shorten = (piece: string): string => (piece.length > 40 ? `${piece.slice(0, 40)}…` : piece);

/** A character a name can hold: letters, digits, `-`, `_`, and anything outside ASCII. */
function isNameChar(ch: string | undefined): boolean {
  if (ch === undefined) return false;
  return (
    (ch >= 'a' && ch <= 'z') ||
    (ch >= 'A' && ch <= 'Z') ||
    (ch >= '0' && ch <= '9') ||
    ch === '-' ||
    ch === '_' ||
    ch.charCodeAt(0) > 127
  );
}

/** Read a selector, or throw `SelectorError`. */
export function parseSelector(text: string): SelectorList {
  const len = text.length;
  let pos = 0;

  const unsupported = (from: number, to: number): never => {
    throw new SelectorError(`${shorten(text.slice(from, to))} isn't supported. ${SUPPORTED}`, from, to);
  };
  const skipSpace = (): boolean => {
    const start = pos;
    while (pos < len && isSpace(text[pos])) pos++;
    return pos > start;
  };
  /**
   * CSS's backslash, at `pos`: the character after it taken as itself
   * (`#Frame\ 1`, `#a\.b`), or up to six hex digits as a character's number
   * (`#\31 23` is the id `123`), with one space after the digits to end them.
   */
  const readEscape = (): string => {
    const at = pos;
    pos++;
    if (pos >= len) throw new SelectorError('a \\ needs a character after it, as in #a\\.b.', at, len);
    let hex = '';
    while (hex.length < 6 && pos < len && isHexDigit(text[pos])) hex += text[pos++];
    if (hex === '') {
      const ch = String.fromCodePoint(text.codePointAt(pos) ?? 0);
      pos += ch.length;
      return ch;
    }
    if (pos < len && isSpace(text[pos])) pos++;
    const code = parseInt(hex, 16);
    // CSS's rule for a number that isn't a character: the replacement character.
    if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return String.fromCodePoint(0xfffd);
    return String.fromCodePoint(code);
  };

  /** A name. `colon` lets an attribute's name hold one. */
  const readName = (colon: boolean): string => {
    let out = '';
    while (pos < len) {
      const ch = text[pos];
      if (ch === '\\') {
        out += readEscape();
      } else if (isNameChar(ch) || (colon && ch === ':')) {
        out += ch;
        pos++;
      } else {
        break;
      }
    }
    return out;
  };

  const readAttribute = (): { name: string; value: string | null } => {
    const open = pos;
    pos++;
    skipSpace();
    const name = readName(true);
    if (name === '') {
      throw new SelectorError(`[ needs an attribute's name after it, as in [data-name="Cuts"].`, open, open + 1);
    }
    skipSpace();
    if (text[pos] === ']') {
      pos++;
      return { name, value: null };
    }
    if (pos >= len) {
      throw new SelectorError(`${shorten(text.slice(open))} is never closed with ].`, open, len);
    }
    if (text[pos] !== '=') {
      // ^= $= *= ~= |= and anything else: name the operator.
      const from = pos;
      while (pos < len && text[pos] !== '=' && text[pos] !== ']' && !isSpace(text[pos]) && pos - from < 2) pos++;
      if (text[pos] === '=') pos++;
      unsupported(from, Math.max(pos, from + 1));
    }
    pos++;
    skipSpace();
    let value: string;
    const quote = text[pos];
    if (quote === '"' || quote === "'") {
      // A quoted value, with CSS's backslash inside it: `\"` is a quote, not the end.
      pos++;
      value = '';
      let from = pos;
      for (;;) {
        if (pos >= len) {
          throw new SelectorError(`${shorten(text.slice(open))} is never closed with ${quote}.`, open, len);
        }
        const ch = text[pos];
        if (ch === quote) {
          value += text.slice(from, pos);
          pos++;
          break;
        }
        if (ch === '\\') {
          value += text.slice(from, pos);
          // A backslash before a line break carries the value on to the next line.
          if (text[pos + 1] === '\n') pos += 2;
          else value += readEscape();
          from = pos;
        } else {
          pos++;
        }
      }
    } else {
      value = readName(false);
      if (value === '') {
        throw new SelectorError(
          `[${name}= needs a value after it, as in [${name}="Cuts"].`,
          open,
          Math.min(len, pos + 1),
        );
      }
    }
    skipSpace();
    if (text[pos] !== ']') {
      if (pos >= len) throw new SelectorError(`${shorten(text.slice(open))} is never closed with ].`, open, len);
      // A flag after the value (`i`, `s`) or anything else: name it, without the space after it.
      const from = pos;
      while (pos < len && text[pos] !== ']') pos++;
      let to = pos;
      while (to > from + 1 && isSpace(text[to - 1])) to--;
      unsupported(from, to);
    }
    pos++;
    return { name, value };
  };

  const readCompound = (): CompoundSelector | null => {
    const compound: CompoundSelector = { name: null, id: null, classes: [], attributes: [] };
    const start = pos;
    const name = readName(false);
    if (name !== '') compound.name = name;
    for (;;) {
      const ch = text[pos];
      if (ch === '#' || ch === '.') {
        const at = pos;
        pos++;
        const word = readName(false);
        if (word === '') {
          throw new SelectorError(
            `${ch} needs a name after it, as in ${ch === '#' ? '#outline' : '.hole'}.`,
            at,
            at + 1,
          );
        }
        if (ch === '.') compound.classes.push(word);
        else if (compound.id === null) compound.id = word;
        else if (compound.id !== word) {
          throw new SelectorError(`#${compound.id}#${word} asks for two ids, and an element has one.`, start, pos);
        }
      } else if (ch === '[') {
        compound.attributes.push(readAttribute());
      } else {
        break;
      }
    }
    return pos === start ? null : compound;
  };

  /** What isn't a selector at `pos`: name it, as far as it runs. */
  const refuseHere = (): never => {
    const from = pos;
    const ch = text[pos];
    if (ch === ':') {
      // :hover, ::before, :nth-child(2n + 1), :not(:is(a, b)): to the bracket that closes the first.
      while (text[pos] === ':') pos++;
      while (pos < len && isNameChar(text[pos])) pos++;
      if (text[pos] === '(') {
        let depth = 0;
        while (pos < len) {
          if (text[pos] === '(') depth++;
          else if (text[pos] === ')' && --depth === 0) {
            pos++;
            break;
          }
          pos++;
        }
      }
      return unsupported(from, pos);
    }
    return unsupported(from, from + 1);
  };

  const list: SelectorList = [];
  if (len > MAX_SELECTOR_LENGTH) {
    throw new SelectorError(
      `a selector can be ${MAX_SELECTOR_LENGTH.toLocaleString('en-US')} characters long at most, and this one is ${len.toLocaleString('en-US')}.`,
      0,
      len,
    );
  }
  skipSpace();
  if (pos >= len) throw new SelectorError(`the selector is empty. ${SUPPORTED}`, 0, len);

  for (;;) {
    const complex: ComplexSelector = { parts: [], joins: [] };
    skipSpace();
    const first = readCompound();
    if (!first) {
      if (pos >= len || text[pos] === ',') {
        throw new SelectorError(
          'a comma needs a selector on each side of it.',
          Math.max(0, pos - 1),
          Math.min(len, pos + 1),
        );
      }
      if (text[pos] === '>') throw new SelectorError('> needs a selector before it, as in g > path.', pos, pos + 1);
      return refuseHere();
    }
    complex.parts.push(first);

    for (;;) {
      const hadSpace = skipSpace();
      if (pos >= len || text[pos] === ',') break;
      let join: 'inside' | 'directly-inside' = 'inside';
      if (text[pos] === '>') {
        const at = pos;
        join = 'directly-inside';
        pos++;
        skipSpace();
        if (pos >= len || text[pos] === ',' || text[pos] === '>') {
          throw new SelectorError('> needs a selector after it, as in g > path.', at, at + 1);
        }
      } else if (!hadSpace) {
        // Something written straight after a compound that isn't part of one.
        return refuseHere();
      }
      const next = readCompound();
      if (!next) return refuseHere();
      complex.parts.push(next);
      complex.joins.push(join);
    }

    list.push(complex);
    if (pos >= len) break;
    const comma = pos;
    pos++;
    skipSpace();
    if (pos >= len) {
      throw new SelectorError('a comma needs a selector on each side of it.', comma, comma + 1);
    }
  }
  return list;
}

/**
 * Does `value`, a `class="…"`, hold the class `word`? Classes are separated by
 * space, so a word with a space in it (written `.a\ b`) is no class at all.
 */
function hasClass(value: string, word: string): boolean {
  if (HAS_SPACE.test(word)) return false;
  let at = value.indexOf(word);
  while (at !== -1) {
    const end = at + word.length;
    if ((at === 0 || isSpace(value[at - 1])) && (end === value.length || isSpace(value[end]))) return true;
    at = value.indexOf(word, at + 1);
  }
  return false;
}

function matchesCompound(element: SvgElement, compound: CompoundSelector): boolean {
  if (compound.name !== null && element.name !== compound.name) return false;
  if (compound.id !== null && getAttribute(element, 'id') !== compound.id) return false;
  if (compound.classes.length > 0) {
    const value = getAttribute(element, 'class');
    if (value === undefined) return false;
    for (const word of compound.classes) if (!hasClass(value, word)) return false;
  }
  for (const attribute of compound.attributes) {
    const value = getAttribute(element, attribute.name);
    if (value === undefined) return false;
    if (attribute.value !== null && value !== attribute.value) return false;
  }
  return true;
}

/**
 * Does `element` match `complex`? The last compound is the element's own, and
 * the ones before it are looked for among its ancestors.
 *
 * Not by trying each ancestor and backing up when the rest fails: a file's own
 * `<style>` rules are read with this, and `g g g g g g g g g g x` over a
 * hundred nested groups would then try some ten million million ways. Instead
 * one row per compound, left to right: which ancestors can that compound sit
 * on, with everything before it placed above? Each row is filled from the row
 * before in one pass, so the cost is compounds times ancestors, and an element
 * has at most `MAX_DEPTH` of those.
 */
function matchesComplex(element: SvgElement, complex: ComplexSelector): boolean {
  const { parts, joins } = complex;
  const last = parts.length - 1;
  if (!matchesCompound(element, parts[last])) return false;
  if (last === 0) return true;

  // The ancestors, nearest first.
  const chain: SvgElement[] = [];
  for (let ancestor = element.parent; ancestor !== null; ancestor = ancestor.parent) chain.push(ancestor);
  const count = chain.length;
  // Each part before the last needs an ancestor of its own: more parts than ancestors can't be placed.
  if (last > count) return false;

  // reach[i]: parts[0..k] can be placed with parts[k] on chain[i].
  let reach: boolean[] = chain.map((ancestor) => matchesCompound(ancestor, parts[0]));
  for (let k = 1; k < last; k++) {
    const next: boolean[] = new Array<boolean>(count).fill(false);
    if (joins[k - 1] === 'directly-inside') {
      for (let i = 0; i + 1 < count; i++) next[i] = reach[i + 1] && matchesCompound(chain[i], parts[k]);
    } else {
      // Anywhere above: is there a placement on any ancestor further out than chain[i]?
      let above = false;
      for (let i = count - 1; i >= 0; i--) {
        next[i] = above && matchesCompound(chain[i], parts[k]);
        above = above || reach[i];
      }
    }
    // Nowhere to place this part: the parts after it have nothing to sit under.
    if (!next.includes(true)) return false;
    reach = next;
  }

  // The element itself sits just inside chain[0].
  if (joins[last - 1] === 'directly-inside') return reach[0];
  return reach.includes(true);
}

/** Does `element` match any of the list's selectors? */
export function matches(element: SvgElement, list: SelectorList): boolean {
  for (const complex of list) if (matchesComplex(element, complex)) return true;
  return false;
}

/**
 * Every element inside `scope` that matches, in the file's order; with `first`,
 * the search stops at the first. `scope` itself is never a result, as in a
 * browser. A selector is matched against the whole file, so in
 * `cuts.querySelectorAll("g path")` the `g` can be `cuts` or a group around it.
 */
export function selectAll(scope: SvgElement, list: SelectorList, first = false): SvgElement[] {
  const found: SvgElement[] = [];
  // Depth first, by a list of what's still to visit: children are pushed in reverse so they pop in order.
  const pending: SvgElement[] = [];
  for (let i = scope.children.length - 1; i >= 0; i--) pending.push(scope.children[i]);
  while (pending.length > 0) {
    const element = pending.pop()!;
    if (matches(element, list)) {
      found.push(element);
      if (first) break;
    }
    for (let i = element.children.length - 1; i >= 0; i--) pending.push(element.children[i]);
  }
  return found;
}

/** The ids and classes a selector names, for an editor's check against the file's own. */
export function namesIn(list: SelectorList): { ids: string[]; classes: string[] } {
  const ids = new Set<string>();
  const classes = new Set<string>();
  for (const complex of list) {
    for (const part of complex.parts) {
      if (part.id !== null) ids.add(part.id);
      for (const word of part.classes) classes.add(word);
    }
  }
  return { ids: [...ids], classes: [...classes] };
}
