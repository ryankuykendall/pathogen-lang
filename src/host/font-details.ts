/**
 * What a font file is, read from the file itself (font files, note 110): the
 * playground's font view and its font pickers show it. The loader's check
 * first, so a file the CLI would refuse gives its problem, never details.
 * Runs in the compile worker, so a 20 MB font is never parsed on the page.
 */
import { checkFontFile } from './font-file-check';
import { FONT_TABLES_UNREADABLE } from './font-tables';
import {
  addFontData,
  createFontRegistry,
  ensureOpentype,
  getFontCoverage,
  getFontIdentity,
} from '../evaluator/font-provider';
import { scriptOf } from '../evaluator/unicode-props';

import type { DecodeWoff2 } from './font-file-check';

export interface FontFileDetails {
  /** The file's own kind: a WOFF2 file is 'woff2', though its details come from the font inside. */
  kind: 'ttf' | 'otf' | 'woff' | 'woff2';
  /** The font's own family name (its name table), such as Raleway: not the name styles use. */
  family: string;
  /** Its own style name, such as Bold. */
  style: string;
  /** The weight the font gives itself (OS/2 usWeightClass), 100 to 900. */
  weight: number;
  /** How many characters it maps. */
  characterCount: number;
  /** The scripts its characters belong to, the most first: not Common or Inherited (digits, punctuation, marks). */
  scripts: { name: string; count: number }[];
  /** Its version string, such as 4.026; '' when it gives none. */
  version: string;
  /** Its license's link, or null. */
  licenseUrl: string | null;
}

export type FontDetailsAnswer = { ok: true; details: FontFileDetails } | { ok: false; problem: string };

const SHARED_SCRIPTS = new Set(['Common', 'Inherited', 'Unknown']);

/** The font file's details, or the loader's problem with it (the end of a sentence, as checkFontFile's). */
export async function fontFileDetails(bytes: Uint8Array, decodeWoff2?: DecodeWoff2): Promise<FontDetailsAnswer> {
  const check = await checkFontFile(bytes, decodeWoff2);
  if (!check.ok) return check;
  if (check.decodedKind === 'woff2') {
    return { ok: false, problem: "is a WOFF2 file, and this tool can't decode one to read it." };
  }
  await ensureOpentype();
  const decoded = check.decodedBytes;
  const buffer =
    decoded.byteOffset === 0 && decoded.byteLength === decoded.buffer.byteLength
      ? (decoded.buffer as ArrayBuffer)
      : decoded.slice().buffer;
  const data = { family: 'font', weight: 400, style: 'normal' as const, buffer };
  const registry = createFontRegistry();
  addFontData(registry, data);
  let identity: ReturnType<typeof getFontIdentity>;
  let codePoints: number[];
  try {
    identity = getFontIdentity(data, 16);
    codePoints = getFontCoverage(registry, 'font', 400)?.codePoints ?? [];
  } catch {
    // The `@font` check's words (font-tables.ts), not the reader's own: some
    // are its script errors, which read as ours (`this.font._push is not a
    // function`). Approved for uploads with note 114's answers.
    return { ok: false, problem: FONT_TABLES_UNREADABLE };
  }
  const counts = new Map<string, number>();
  for (const cp of codePoints) {
    const script = scriptOf(cp);
    if (!SHARED_SCRIPTS.has(script)) counts.set(script, (counts.get(script) ?? 0) + 1);
  }
  return {
    ok: true,
    details: {
      kind: check.kind,
      family: identity.family,
      style: identity.style,
      weight: identity.weight,
      characterCount: codePoints.length,
      scripts: [...counts]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count })),
      // `Version 4.026; ttfautohint (v1.8)` → `4.026`
      version: identity.version
        .replace(/^version\s*/i, '')
        .split(';')[0]
        .trim(),
      licenseUrl: identity.licenseUrl,
    },
  };
}
