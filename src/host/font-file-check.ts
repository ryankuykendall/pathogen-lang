/**
 * Is this a font file Pathogen can load? The loader's own checks on a font
 * file's bytes, in one place with no other imports, so every tool asks the
 * same questions and gives the same answers: the CLI and VS Code when an
 * `@font` line names a file (load-fonts.ts), and, for a workspace, the
 * playground and the API when a font file is added (note 104, decision 7).
 */

export type FontFileKind = 'ttf' | 'otf' | 'woff' | 'woff2' | 'collection';

/** Recognize a font file by its first four bytes; null when it isn't one. */
export function fontFileKind(bytes: Uint8Array): FontFileKind | null {
  if (bytes.length < 4) return null;
  const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) return 'ttf';
  if (tag === 'true') return 'ttf';
  if (tag === 'OTTO') return 'otf';
  if (tag === 'wOFF') return 'woff';
  if (tag === 'wOF2') return 'woff2';
  if (tag === 'ttcf') return 'collection';
  return null;
}

/**
 * A TrueType or OpenType file whose table directory fits inside it: catches a
 * truncated download or cache entry, or a damaged file, before a glyph call
 * fails on it with an opaque parse error. Reads only the directory.
 */
export function sfntLooksComplete(bytes: Uint8Array): boolean {
  const kind = fontFileKind(bytes);
  if ((kind !== 'ttf' && kind !== 'otf') || bytes.length < 12) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const numTables = view.getUint16(4);
  if (numTables === 0 || 12 + numTables * 16 > bytes.length) return false;
  for (let i = 0; i < numTables; i++) {
    const record = 12 + i * 16;
    const offset = view.getUint32(record + 8);
    const length = view.getUint32(record + 12);
    if (offset + length > bytes.length) return false;
  }
  return true;
}

/**
 * The same check for a WOFF (1.0) file: its header states the file's length,
 * and every compressed table must lie inside it. (A damaged WOFF2 file is
 * caught by its decoder.)
 */
export function woffLooksComplete(bytes: Uint8Array): boolean {
  if (fontFileKind(bytes) !== 'woff' || bytes.length < 44) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== bytes.length) return false;
  const numTables = view.getUint16(12);
  if (numTables === 0 || 44 + numTables * 20 > bytes.length) return false;
  for (let i = 0; i < numTables; i++) {
    const entry = 44 + i * 20;
    const offset = view.getUint32(entry + 4);
    const compressedLength = view.getUint32(entry + 8);
    if (offset + compressedLength > bytes.length) return false;
  }
  return true;
}

/**
 * A WOFF2 file whose header states its own length: a file cut short fails it.
 * Its tables are compressed as one stream, so only the decoder can say more.
 */
export function woff2HeaderLooksComplete(bytes: Uint8Array): boolean {
  if (fontFileKind(bytes) !== 'woff2' || bytes.length < 48) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return view.getUint32(8) === bytes.length && view.getUint16(12) > 0;
}

export type FontFileCheck =
  | {
      ok: true;
      /** The file as given: 'woff2' only when no decoder was given. */
      kind: 'ttf' | 'otf' | 'woff' | 'woff2';
      /**
       * What a loader reads: the file itself, or a WOFF2 file decoded to the
       * TrueType or OpenType font inside it. Store and hash the bytes given,
       * never these.
       */
      decodedBytes: Uint8Array;
      /** The kind of decodedBytes. */
      decodedKind: 'ttf' | 'otf' | 'woff' | 'woff2';
    }
  | {
      ok: false;
      /**
       * Why not, as the end of a sentence whose subject the caller writes:
       * `@font file "./fonts/a.ttf" ` in the loader, `a.ttf ` for a file
       * being added. Such as `is damaged or incomplete: its tables run past
       * the end of the file.`
       */
      problem: string;
    };

export type DecodeWoff2 = (bytes: Uint8Array) => Promise<Uint8Array>;

/**
 * Why a font collection isn't loaded: the end of a sentence, as `problem` is.
 * The playground gives it for a `.ttc` file by its name, before reading it
 * (docs/workspace-files.md "Uploading files").
 */
export const FONT_COLLECTION_PROBLEM =
  "is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file.";

/**
 * The loader's checks on a font file: that it's a TrueType, OpenType, WOFF or
 * WOFF2 font, not a collection, and whole. With `decodeWoff2`, a WOFF2 file
 * is decoded and the font inside it checked; without one (a server that only
 * stores the file), its header is checked and it passes as 'woff2'.
 */
export async function checkFontFile(bytes: Uint8Array, decodeWoff2?: DecodeWoff2): Promise<FontFileCheck> {
  const kind = fontFileKind(bytes);
  if (kind === null) {
    return { ok: false, problem: 'is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.' };
  }
  if (kind === 'collection') return { ok: false, problem: FONT_COLLECTION_PROBLEM };
  if (kind === 'woff2') {
    if (!decodeWoff2) {
      return woff2HeaderLooksComplete(bytes)
        ? { ok: true, kind, decodedBytes: bytes, decodedKind: kind }
        : { ok: false, problem: INCOMPLETE };
    }
    let decoded: Uint8Array;
    try {
      decoded = await decodeWoff2(bytes);
    } catch (err) {
      return { ok: false, problem: `is a damaged WOFF2 file: ${err instanceof Error ? err.message : String(err)}` };
    }
    const inner = fontFileKind(decoded);
    if (inner !== 'ttf' && inner !== 'otf') {
      return { ok: false, problem: "is a damaged WOFF2 file: it didn't decode to a TrueType or OpenType font." };
    }
    if (!sfntLooksComplete(decoded)) return { ok: false, problem: INCOMPLETE };
    return { ok: true, kind, decodedBytes: decoded, decodedKind: inner };
  }
  const complete = kind === 'woff' ? woffLooksComplete(bytes) : sfntLooksComplete(bytes);
  if (!complete) return { ok: false, problem: INCOMPLETE };
  return { ok: true, kind, decodedBytes: bytes, decodedKind: kind };
}

const INCOMPLETE = 'is damaged or incomplete: its tables run past the end of the file.';
