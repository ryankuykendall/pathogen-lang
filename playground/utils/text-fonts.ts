// A text layer's fonts in the raster outputs (note 104, decision 12).
//
// The compiled SVG names a font (`<text font-family="Raleway">`) but doesn't
// carry it. The preview sets the text in the faces the compile loaded, from
// its iframe's @font-face rules (svg-preview-pane.ts). PNG export, thumbnails
// and cards draw a copy of the SVG through an <img>, which sees no font the
// page has: so the copy carries, as @font-face data, the faces its text uses.
// What's stored or downloaded as SVG never does (docs/exporting.md, "SVG
// export"): only the copies drawn into a PNG.
//
// A face is used when a <text>, <tspan> or <textPath> names its family, in
// its own font-family or one it inherits (a group layer's styles sit on its
// <g>). Every weight of a named family is kept, since the browser picks the
// nearest one. A slice of a family (a Google Fonts subset) is kept only when
// it covers a character that text holds. The export's legend and watermark
// bring their own fonts (export-fonts.ts), so their text isn't looked at.

import {
  fetchFontSubsetsForChars,
  fontBinaryToCss,
  hasSubsetSlices,
  resolveFontBinaries,
  unicodeRangeValue,
} from '../services/font-loader.js';
import type { FontBinaryEntry } from '../services/font-loader.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TEXT_SELECTOR = 'text, tspan, textPath';
const CHROME_SELECTOR = '#pathogen-legend, #pathogen-watermark';

/**
 * Fonts, or how to read them. A caller that clones the live preview later
 * than it's handed the fonts (a dialog's rebuild, a thumbnail waiting its
 * turn) passes the getter, read when the drawing is: the preview pane's
 * renderedFontBinaries, so a recompile in between can't pair one drawing
 * with another's fonts.
 */
export type TextFontSource = readonly FontBinaryEntry[] | (() => readonly FontBinaryEntry[]);

export function readTextFonts(source: TextFontSource | undefined): readonly FontBinaryEntry[] {
  return typeof source === 'function' ? source() : (source ?? []);
}

/** The faces the text in `svg` uses, in the order `fonts` lists them. */
export function fontsForText(svg: Element, fonts: readonly FontBinaryEntry[]): FontBinaryEntry[] {
  if (fonts.length === 0) return [];
  // Each family named, lower-cased, with the characters of the text that names it.
  const wanted = new Map<string, Set<number>>();
  for (const el of drawingText(svg)) {
    const families = familiesOf(el, svg);
    if (families === 'unknown') return [...fonts];
    if (families.length === 0) continue;
    const chars = codePoints(el.textContent ?? '');
    for (const family of families) {
      const key = family.toLowerCase();
      let set = wanted.get(key);
      if (!set) wanted.set(key, (set = new Set()));
      for (const c of chars) set.add(c);
    }
  }
  return fonts.filter((font) => {
    const chars = wanted.get(font.family.toLowerCase());
    if (!chars) return false;
    if (!font.unicodeRanges?.length) return true;
    for (const c of chars) {
      if (font.unicodeRanges.some(([lo, hi]) => c >= lo && c <= hi)) return true;
    }
    return false;
  });
}

/** The @font-face rules for the faces the text in `svg` uses ('' for none). */
export function textFontCss(svg: Element, fonts: readonly FontBinaryEntry[]): string {
  return fontsForText(svg, fonts).map(fontBinaryToCss).join('\n');
}

/**
 * Put the faces the text uses into `svg` itself, as one <style> in its
 * <defs>, so the copy draws in them through an <img>. For a copy only.
 */
export function embedTextFonts(svg: Element, fonts: readonly FontBinaryEntry[]): void {
  const css = textFontCss(svg, fonts);
  if (!css) return;
  const doc = svg.ownerDocument;
  let defs = Array.from(svg.children).find((c) => c.localName === 'defs') ?? null;
  if (!defs) {
    defs = doc.createElementNS(SVG_NS, 'defs');
    svg.insertBefore(defs, svg.firstChild);
  }
  const style = doc.createElementNS(SVG_NS, 'style');
  style.setAttribute('data-text-fonts', '');
  style.textContent = css;
  defs.appendChild(style);
}

/**
 * embedTextFonts for an SVG held as a string (the review screen's compiles).
 * Returns the string unchanged when its text uses none of `fonts`.
 */
export function embedTextFontsInString(svgString: string, fonts: readonly FontBinaryEntry[]): string {
  if (fonts.length === 0) return svgString;
  const doc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return svgString;
  const svg = doc.documentElement;
  if (fontsForText(svg, fonts).length === 0) return svgString;
  embedTextFonts(svg, fonts);
  return new XMLSerializer().serializeToString(svg);
}

/** The faces a dialog put on the page for its drawing's text (showTextFontsOnPage). */
export interface ShownTextFonts {
  /** Take them off the page again. */
  release: () => void;
  /**
   * Point a copy shown on the page at them: text set in a workspace font
   * file names that face's page name. The real names stay on the copy, for
   * withRealFontNames.
   */
  show: (svg: Element) => void;
}

let pageNames = 0;

/**
 * A dialog that shows the drawing on the page itself (the export dialog, the
 * thumbnail's crop) shows its text in the faces the file will have: they're
 * added to the page's fonts until `release`. A family the page also uses
 * from Google (Inconsolata, say) is the same font. A workspace font file's
 * face goes on the page under a name of its own (`pathogen-file-3`), never
 * its file's name: a file called Inconsolata.ttf would otherwise set the
 * page's own text in it, the editor's included (font files, note 110, trap
 * 4). The copy shown names it through `show`.
 */
export function showTextFontsOnPage(svg: Element, fonts: readonly FontBinaryEntry[]): ShownTextFonts {
  const set = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!set || typeof FontFace === 'undefined') return { release: () => undefined, show: () => undefined };
  const added: FontFace[] = [];
  /** A file's family, lower-cased → its page name. */
  const names = new Map<string, string>();
  for (const font of fontsForText(svg, fonts)) {
    let family = font.family;
    if (font.fromFile) {
      const key = family.toLowerCase();
      family = names.get(key) ?? `pathogen-file-${++pageNames}`;
      names.set(key, family);
    }
    try {
      const face = new FontFace(family, font.buffer, {
        weight: String(font.weight),
        style: font.style,
        ...(font.unicodeRanges?.length ? { unicodeRange: unicodeRangeValue(font.unicodeRanges) } : {}),
      });
      set.add(face);
      added.push(face);
      // A face that can't be read leaves the text in another font, as the preview does.
      face.load().catch(() => set.delete(face));
    } catch {
      // As above: the dialog shows another font, never an error.
    }
  }
  return {
    release: () => {
      for (const face of added) set.delete(face);
    },
    show: (shown) => {
      if (names.size > 0) usePageNames(shown, names);
    },
  };
}

const REAL_FAMILY = 'data-real-font-family';
const REAL_STYLE = 'data-real-style';

/** Each font-family in `svg` that names a renamed family names its page name instead; the real value kept beside it. */
function usePageNames(svg: Element, names: ReadonlyMap<string, string>): void {
  for (const el of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
    const attr = el.getAttribute(REAL_FAMILY) ?? el.getAttribute('font-family');
    const renamed = attr === null ? null : renameFamilies(attr, names);
    if (attr !== null && renamed !== null) {
      el.setAttribute(REAL_FAMILY, attr);
      el.setAttribute('font-family', renamed);
    }
    const style = el.getAttribute(REAL_STYLE) ?? el.getAttribute('style');
    if (style === null) continue;
    let changed = false;
    const parts = style.split(';').map((part) => {
      const colon = part.indexOf(':');
      if (colon <= 0 || part.slice(0, colon).trim().toLowerCase() !== 'font-family') return part;
      const value = renameFamilies(part.slice(colon + 1).trim(), names);
      if (value === null) return part;
      changed = true;
      return `${part.slice(0, colon + 1)} ${value}`;
    });
    if (changed) {
      el.setAttribute(REAL_STYLE, style);
      el.setAttribute('style', parts.join(';'));
    }
  }
}

/** A font-family value with each renamed family's page name, or null when it names none (or is computed by CSS). */
function renameFamilies(value: string, names: ReadonlyMap<string, string>): string | null {
  if (/var\(/i.test(value)) return null;
  const families = splitFamilies(value);
  if (!families.some((family) => names.has(family.toLowerCase()))) return null;
  return families
    .map((family) => names.get(family.toLowerCase()) ?? (/^[A-Za-z_-][\w-]*$/.test(family) ? family : `"${family}"`))
    .join(', ');
}

/**
 * A copy of a shown drawing, for a file (the export's SVG, PNG and PDF):
 * every font-family the dialog pointed at a page name gets its real value
 * back, so a file names the font as the program did.
 */
export function withRealFontNames(svg: Element): void {
  for (const el of [svg, ...Array.from(svg.querySelectorAll(`[${REAL_FAMILY}], [${REAL_STYLE}]`))]) {
    const family = el.getAttribute(REAL_FAMILY);
    if (family !== null) {
      el.setAttribute('font-family', family);
      el.removeAttribute(REAL_FAMILY);
    }
    const style = el.getAttribute(REAL_STYLE);
    if (style !== null) {
      el.setAttribute('style', style);
      el.removeAttribute(REAL_STYLE);
    }
  }
}

/**
 * The faces a stored SVG's text names, fetched from Google Fonts as a compile
 * fetches them: for a drawing with no compile behind it (a snapshot exported
 * from the snapshots page). Each family and weight the text asks for, with
 * the slices that cover its characters. A family Google doesn't serve is left
 * out, so its text draws in another font, as the SVG itself shows it.
 *
 * `fromFiles`: the stored drawing's own font files (loadStoredFontFiles). A
 * family one gives at a weight is never asked of Google at that weight, as a
 * compile never asks (note 109).
 */
export async function fetchTextFonts(
  svg: Element,
  fromFiles: readonly FontBinaryEntry[] = [],
): Promise<FontBinaryEntry[]> {
  const given = new Set(fromFiles.map((font) => `${font.family.toLowerCase()}:${font.weight}`));
  const wanted = new Map<string, { family: string; weight: number; chars: Set<string> }>();
  for (const el of drawingText(svg)) {
    const families = familiesOf(el, svg);
    if (families === 'unknown') continue;
    const weight = weightOf(el, svg);
    for (const family of families) {
      if (GENERIC_FAMILIES.has(family.toLowerCase())) continue;
      const key = `${family.toLowerCase()}:${weight}`;
      if (given.has(key)) continue;
      let ref = wanted.get(key);
      if (!ref) wanted.set(key, (ref = { family, weight, chars: new Set() }));
      for (const ch of el.textContent ?? '') ref.chars.add(ch);
    }
  }
  if (wanted.size === 0) return [];
  const refs = [...wanted.values()];
  const { binaries } = await resolveFontBinaries(refs.map(({ family, weight }) => ({ family, weight })));
  // A slice that can't be fetched leaves its characters in another font; the
  // faces already fetched stay.
  const slices = await Promise.all(
    refs
      .filter((r) => binaries.some((b) => b.family === r.family) && hasSubsetSlices(r.family, r.weight))
      .map(async (r) => {
        try {
          return (await fetchFontSubsetsForChars(r.family, r.weight, [...r.chars])).entries;
        } catch {
          return [];
        }
      }),
  );
  return [...binaries, ...slices.flat()];
}

const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'emoji',
  'math',
  'fangsong',
]);

/** The drawing's <text>, <tspan> and <textPath> elements: not the export's legend or watermark. */
function drawingText(svg: Element): Element[] {
  return Array.from(svg.querySelectorAll(TEXT_SELECTOR)).filter((el) => !el.closest(CHROME_SELECTOR));
}

/**
 * The family names an element's text asks for: from its own font-family, or
 * the nearest one above it inside `root`. 'unknown' when the name is computed
 * by CSS (`var(…)`), so every face is kept.
 */
function familiesOf(el: Element, root: Element): string[] | 'unknown' {
  const value = inherited(el, root, 'font-family');
  if (value === null) return [];
  if (/var\(/i.test(value)) return 'unknown';
  return splitFamilies(value);
}

/** The weight an element's text asks for, as a number (400 when none is set). */
function weightOf(el: Element, root: Element): number {
  const value = inherited(el, root, 'font-weight')?.toLowerCase();
  if (!value || value === 'normal') return 400;
  if (value === 'bold') return 700;
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : 400;
}

/** An inherited property's value for `el`: its own, or the nearest above it inside `root`. */
function inherited(el: Element, root: Element, property: string): string | null {
  for (let node: Element | null = el; node; node = node === root ? null : node.parentElement) {
    const value = declared(node, property);
    if (value === null) continue;
    const keyword = value.toLowerCase();
    if (keyword === 'inherit' || keyword === 'unset') continue;
    if (keyword === 'initial' || keyword === 'revert') return null;
    return value;
  }
  return null;
}

/** A property's value on an element: its style attribute first, then the attribute of that name. */
function declared(el: Element, property: string): string | null {
  const style = el.getAttribute('style');
  if (style) {
    for (const part of style.split(';')) {
      const colon = part.indexOf(':');
      if (colon > 0 && part.slice(0, colon).trim().toLowerCase() === property) {
        const value = part
          .slice(colon + 1)
          .replace(/!important/i, '')
          .trim();
        if (value) return value;
      }
    }
  }
  const attr = el.getAttribute(property);
  return attr?.trim() ? attr.trim() : null;
}

/** `"Noto Sans JP", Raleway, sans-serif` → ['Noto Sans JP', 'Raleway', 'sans-serif']. */
export function splitFamilies(value: string): string[] {
  const out: string[] = [];
  let current = '';
  let quote: string | null = null;
  for (const ch of value) {
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ',') {
      out.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out.map((f) => f.trim().replace(/\s+/g, ' ')).filter(Boolean);
}

function codePoints(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) out.push(ch.codePointAt(0)!);
  return out;
}
