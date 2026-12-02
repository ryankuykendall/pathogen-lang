/**
 * Whether the font reader can read a font file's tables (FontHost
 * checkFontTables; font files, step 6a, note 111).
 *
 * The loader's own check (font-file-check.ts) reads a font's table directory
 * and finds each table inside the file. A table can still hold what the font
 * reader refuses: a GDEF of an unknown version, a zeroed maxp. Fonts are read
 * on first use, mid-compile, so such a font used to stop the compile with the
 * reader's words and no line (`Unsupported GDEF table version.`,
 * `this.font._push is not a function`). Read here, it's an error at its
 * `@font` line instead, like the loader's other font errors. The reader's
 * words are left out: some are its own script errors, which read as ours.
 */
import { ensureOpentype, parseFontTables } from '../evaluator/font-provider';

/**
 * The end of an `@font` error: `@font file "./fonts/Bad.ttf" can't be used: …`.
 * Not "is damaged": a table of a version the reader doesn't know (a newer
 * GDEF) can be a sound font (the step 6 docs review).
 */
export const FONT_TABLES_UNREADABLE =
  "can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.";

/** FONT_TABLES_UNREADABLE when the font reader can't read the font's tables, else null. */
export async function fontTablesProblem(bytes: Uint8Array): Promise<string | null> {
  await ensureOpentype();
  const buffer =
    bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? (bytes.buffer as ArrayBuffer)
      : bytes.slice().buffer;
  try {
    parseFontTables(buffer);
    return null;
  } catch {
    return FONT_TABLES_UNREADABLE;
  }
}
