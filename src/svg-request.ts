/**
 * The playground's question about an SVG file, answered in its worker (SVG
 * import, note 118, decisions 5 to 7; docs/workspace-files.md "SVG files"):
 * the file's details from its text. The page never reads an SVG file: its SVG
 * view shows these, its editors read the summary inside them, and an upload
 * leaves out a file whose answer is a problem.
 */
import { readSvgDetails } from './svg-file/summary';

import type { SvgDetailsAnswer } from './svg-file/summary';

export interface SvgDetailsRequest {
  id: number;
  type: 'svgDetails';
  /** The file's text. */
  text: string;
}

export type SvgDetailsResponse =
  | { id: number; type: 'svgDetails'; success: true; answer: SvgDetailsAnswer }
  | { id: number; type: 'svgDetails'; success: false; error: string };

/**
 * Read the file and answer its details, or why it can't be read. Never
 * throws: a request that fails answers why, so the page waiting for it hears
 * back. The last few texts are kept, so a file asked about again isn't read again.
 */
export function answerSvgDetails(request: SvgDetailsRequest): SvgDetailsResponse {
  try {
    return { id: request.id, type: 'svgDetails', success: true, answer: readSvgDetails(request.text) };
  } catch (e) {
    return { id: request.id, type: 'svgDetails', success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
