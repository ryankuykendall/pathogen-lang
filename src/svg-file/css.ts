/**
 * The CSS an SVG file carries: a `style="…"` attribute's declarations, and the
 * rules of a `<style>` element (docs/svg-import.md, "Paint").
 *
 * Read for what paint needs and no more. A rule's selector is read by the
 * selector reader `querySelector` uses; a rule whose selector that reader
 * doesn't take (`:hover`) is skipped whole, as CSS itself skips a rule it
 * can't read. `@media`, `@import`, `@font-face` and every other at-rule are
 * skipped: nothing is loaded, and no rule is read from inside one.
 *
 * The text is a file's, so each pass over it is a single walk: no part is
 * gone over twice, however it nests its brackets or leaves them open.
 */
import { parseSelector } from './selectors';

import type { ComplexSelector } from './selectors';

export interface Declaration {
  /** The property's name, lower case. */
  property: string;
  /** Its value as written, trimmed, without `!important`. */
  value: string;
  important: boolean;
}

/** One selector of a rule (a rule with commas is one of these per part) and the rule's declarations. */
export interface StyleRule {
  selector: ComplexSelector;
  /** CSS's weight for the selector: ids, then classes and attributes, then names. Larger wins. */
  specificity: number;
  /** The rule's place in the file, counting from 0. Later wins between equals. */
  order: number;
  declarations: Declaration[];
}

const IMPORTANT = /![ \t\n\r\f]*important[ \t\n\r\f]*$/i;

// CSS's comments (slash-star to star-slash) removed, each replaced by a space, as CSS reads them.
function withoutComments(text: string): string {
  let open = text.indexOf('/*');
  if (open === -1) return text;
  let out = '';
  let from = 0;
  while (open !== -1) {
    out += `${text.slice(from, open)} `;
    const close = text.indexOf('*/', open + 2);
    if (close === -1) return out;
    from = close + 2;
    open = text.indexOf('/*', from);
  }
  return out + text.slice(from);
}

/**
 * Where the piece that starts at `from` ends: at the first of `stops` that
 * isn't inside quotes or round brackets (`url(data:image/png;base64,…)` holds
 * a `;` that ends nothing). Returns the text's length when none is found.
 */
function findEnd(text: string, from: number, stops: string): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const close = text.indexOf(ch, i + 1);
      if (close === -1) return text.length;
      i = close;
    } else if (ch === '\\') {
      i++;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      if (depth > 0) depth--;
    } else if (depth === 0 && stops.includes(ch)) {
      return i;
    }
  }
  return text.length;
}

/** The declarations of a `style="…"` value or a rule's body: `fill: red; stroke: none !important`. */
export function readDeclarations(text: string): Declaration[] {
  const source = withoutComments(text);
  const out: Declaration[] = [];
  let at = 0;
  while (at < source.length) {
    const end = findEnd(source, at, ';');
    // The colon is looked for in this piece alone: looked for to the end of the text, a
    // megabyte of `a;a;a;` with no colon in it would be searched once for every piece.
    const piece = source.slice(at, end);
    const colon = piece.indexOf(':');
    if (colon !== -1) {
      const property = piece.slice(0, colon).trim().toLowerCase();
      let value = piece.slice(colon + 1).trim();
      const important = IMPORTANT.test(value);
      if (important) value = value.replace(IMPORTANT, '').trim();
      // A name is letters, digits and dashes. Anything else (a stray brace, a selector) isn't a declaration.
      if (/^-?[a-z_][a-z0-9_-]*$/.test(property) && value !== '') out.push({ property, value, important });
    }
    at = end + 1;
  }
  return out;
}

function specificityOf(selector: ComplexSelector): number {
  let ids = 0;
  let classes = 0;
  let names = 0;
  for (const part of selector.parts) {
    if (part.id !== null) ids++;
    classes += part.classes.length + part.attributes.length;
    if (part.name !== null) names++;
  }
  // A selector is 4,096 characters at most, so no count reaches 10,000.
  return ids * 1e8 + classes * 1e4 + names;
}

/** The rules of a `<style>` element's text, in order. */
export function readStyleSheet(text: string, firstOrder = 0): StyleRule[] {
  // CSS ignores the `<!--` and `-->` an old page wrapped its styles in.
  const source = withoutComments(text).replaceAll('<!--', ' ').replaceAll('-->', ' ');
  const rules: StyleRule[] = [];
  let order = firstOrder;
  let at = 0;
  while (at < source.length) {
    // To the rule's `{`, or to the `;` that ends an at-rule with no body (@import "x";).
    const open = findEnd(source, at, '{;');
    if (open >= source.length) break;
    const prelude = source.slice(at, open).trim();
    if (source[open] === ';') {
      at = open + 1;
      continue;
    }
    // The body: to the `}` that closes this `{`, counting any inside it (an at-rule holds rules).
    let depth = 1;
    let close = open + 1;
    while (close < source.length && depth > 0) {
      close = findEnd(source, close, '{}');
      if (close >= source.length) break;
      depth += source[close] === '{' ? 1 : -1;
      close++;
    }
    const body = source.slice(open + 1, depth === 0 ? close - 1 : source.length);
    at = close;
    if (prelude === '' || prelude.startsWith('@')) continue;
    let selectors;
    try {
      selectors = parseSelector(prelude);
    } catch {
      // A selector the reader doesn't take: the whole rule is skipped, without a message.
      continue;
    }
    const declarations = readDeclarations(body);
    if (declarations.length === 0) continue;
    for (const selector of selectors) {
      rules.push({ selector, specificity: specificityOf(selector), order, declarations });
    }
    order++;
  }
  return rules;
}
