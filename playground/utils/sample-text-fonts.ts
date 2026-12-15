// A blog sample's font files, for the text in its drawing.
//
// A sample's drawing is an SVG, and an SVG names a font without carrying it
// (docs/workspace-files.md, "Font files"). A workspace's preview sets the text in
// the faces the compile loaded; an embed has no compile, so its text would show in
// whatever font the reader's computer picks. This gives the embed the same faces
// from the sample's own font files, which the blog serves: each one the drawing's
// text names is fetched and written as an @font-face rule for the preview's frame,
// whose policy takes a font as data and nothing from the network
// (utils/preview-iframe.ts).
//
// Only a font the text names is fetched. A sample that draws its letters as paths
// brings its font file for the compile, and the embed never asks for it.

import { splitFamilies } from './text-fonts.js';
import type { SampleFont } from './sample-fonts.js';

const FORMATS: Record<string, { mime: string; format: string }> = {
  ttf: { mime: 'font/ttf', format: 'truetype' },
  otf: { mime: 'font/otf', format: 'opentype' },
  woff: { mime: 'font/woff', format: 'woff' },
  woff2: { mime: 'font/woff2', format: 'woff2' },
};

/**
 * The family a font file gives its styles: the file's name without its extension
 * (docs/path-blocks.md, "Font Loading by Environment"). `fonts/Inter.var.woff2` is
 * `Inter.var`.
 */
export function fontFileFamily(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

/** The sample's font files that a font-family in `svg` names, in the order given. */
export function fontsNamedIn(svg: Element, fonts: readonly SampleFont[]): SampleFont[] {
  if (fonts.length === 0) return [];
  const named = new Set<string>();
  for (const el of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
    for (const value of [el.getAttribute('font-family'), familyInStyle(el.getAttribute('style'))]) {
      if (!value) continue;
      for (const family of splitFamilies(value)) named.add(family.toLowerCase());
    }
  }
  if (named.size === 0) return [];
  return fonts.filter((font) => named.has(fontFileFamily(font.path).toLowerCase()));
}

function familyInStyle(style: string | null): string | null {
  if (!style) return null;
  for (const part of style.split(';')) {
    const colon = part.indexOf(':');
    if (colon > 0 && part.slice(0, colon).trim().toLowerCase() === 'font-family') return part.slice(colon + 1).trim();
  }
  return null;
}

/**
 * One font file as an @font-face rule, its bytes as data. '' when the file can't be
 * fetched or isn't a kind of font file a workspace holds: the text then shows in
 * another font, as it did before, and nothing else about the embed changes.
 *
 * The rule covers every weight (`1 1000`). A font file is a family of its own, so a
 * style's `font-weight` never picks between files, and the browser must not thicken
 * the face to imitate a bold the file doesn't have.
 */
export async function sampleFontFaceRule(font: SampleFont, fetcher: typeof fetch = fetch): Promise<string> {
  const kind = FORMATS[font.path.slice(font.path.lastIndexOf('.') + 1).toLowerCase()];
  if (!kind) return '';
  try {
    const response = await fetcher(font.url);
    if (!response.ok) return '';
    const bytes = new Uint8Array(await response.arrayBuffer());
    return `@font-face {
  font-family: "${escapeFamily(fontFileFamily(font.path))}";
  font-weight: 1 1000;
  font-display: swap;
  src: url("data:${kind.mime};base64,${toBase64(bytes)}") format("${kind.format}");
}`;
  } catch {
    return '';
  }
}

/** Quotes and backslashes escaped; characters that would end the CSS string dropped. */
function escapeFamily(family: string): string {
  return family
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n\0]/g, '');
}

/** Base64 of bytes, a piece at a time: a font is too long for one `String.fromCharCode` call. */
function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const piece = 0x8000;
  for (let i = 0; i < bytes.length; i += piece) {
    binary += String.fromCharCode(...bytes.subarray(i, i + piece));
  }
  return btoa(binary);
}
