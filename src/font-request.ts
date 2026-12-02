/**
 * The compile worker's font requests (font files, note 110): a font file's
 * details for the playground's font view and pickers, a WOFF2 file decoded,
 * and whether the font reader can read a font's tables (the loader's
 * checkFontTables, note 114), so none parses or decodes a 20 MB font on the
 * page.
 *
 * The worker decodes WOFF2 with the playground's own decoder, loaded by its
 * address (the page gives it: `/vendor/woff2-decompress.iife.js`). Without a
 * worker, the page answers these itself with its decoder.
 */
import { fontFileDetails } from './host/font-details';
import { fontTablesProblem } from './host/font-tables';

import type { FontDetailsAnswer } from './host/font-details';
import type { DecodeWoff2 } from './host/font-file-check';

export type FontRequestType = 'fontDetails' | 'decodeWoff2' | 'checkFontTables';

export type FontRequest =
  | {
      id: number;
      type: 'fontDetails';
      /** The file's bytes: a copy, transferred; the page keeps its own. */
      bytes: Uint8Array;
      /** Where the worker loads its WOFF2 decoder from, for a WOFF2 file. */
      decoderUrl?: string;
    }
  | { id: number; type: 'decodeWoff2'; bytes: Uint8Array; decoderUrl?: string }
  /** A TrueType or OpenType font's bytes (a WOFF2 file's, decoded). */
  | { id: number; type: 'checkFontTables'; bytes: Uint8Array; decoderUrl?: string };

export type FontResponse =
  | { id: number; type: 'fontDetails'; success: true; answer: FontDetailsAnswer }
  | { id: number; type: 'decodeWoff2'; success: true; bytes: Uint8Array }
  /** null: the reader reads every table. Otherwise the end of the `@font` line's error. */
  | { id: number; type: 'checkFontTables'; success: true; problem: string | null }
  | { id: number; type: FontRequestType; success: false; error: string };

export const isFontRequest = (request: { type?: unknown }): request is FontRequest =>
  request.type === 'fontDetails' || request.type === 'decodeWoff2' || request.type === 'checkFontTables';

/**
 * Answer a font request. `decoderFor` gives the WOFF2 decoder (the worker
 * loads it from the request's address; the page passes its own).
 */
export async function answerFontRequest(
  request: FontRequest,
  decoderFor: (url: string | undefined) => DecodeWoff2 | undefined,
): Promise<FontResponse> {
  try {
    if (request.type === 'checkFontTables') {
      return {
        id: request.id,
        type: 'checkFontTables',
        success: true,
        problem: await fontTablesProblem(request.bytes),
      };
    }
    const decode = decoderFor(request.decoderUrl);
    if (request.type === 'fontDetails') {
      return {
        id: request.id,
        type: 'fontDetails',
        success: true,
        answer: await fontFileDetails(request.bytes, decode),
      };
    }
    if (!decode) throw new Error('no WOFF2 decoder');
    return { id: request.id, type: 'decodeWoff2', success: true, bytes: await decode(request.bytes) };
  } catch (err) {
    return {
      id: request.id,
      type: request.type,
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * A classic worker's WOFF2 decoder: the IIFE build loaded once with
 * importScripts from `url`, its global `PathogenWoff2.default`.
 */
export function importScriptsDecoder(scope: {
  importScripts: (url: string) => void;
  PathogenWoff2?: { default?: DecodeWoff2 };
}): (url: string | undefined) => DecodeWoff2 | undefined {
  return (url) => {
    if (!scope.PathogenWoff2?.default && url) scope.importScripts(url);
    return scope.PathogenWoff2?.default;
  };
}
