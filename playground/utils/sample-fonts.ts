// A blog sample's font files, brought along by Open in Playground (font files,
// note 110, step 5h; your answer to note 109's Q1, (b)). The blog build lists
// them on the sample's <mini-workspace> (`data-fonts`, scripts/lib/sample-fonts.ts):
// each one's path in the new workspace and where the blog serves it. The New
// Workspace page fetches each, checks it as an upload is checked (in the font
// worker), and makes the workspace with it; one it can't add is said in the
// left-out toast, and the programs that load it stop at their @font line.

import { readFontFile } from '../services/uploads.js';

import type { ToastDetail } from '../components/shared/app-toast.js';
import type { FontFileRead, FontLook } from '../services/uploads.js';

/** A font file a blog sample brings along. */
export interface SampleFont {
  /** Its path in the new workspace: `fonts/Baumans-Regular.ttf`. */
  path: string;
  /** Where the blog serves it: `/blog/samples/post27/fonts/Baumans-Regular.ttf`. */
  url: string;
}

/** Folders and a name of the characters a workspace's names use, none of them `.` or `..`. */
export const PLAIN_PATH =/^(?!.*(?:^|\/)\.{1,2}(?:\/|$))[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;
const FONT_FILE = /\.(?:ttf|otf|woff2?)$/i;

/**
 * A sample's font list, each entry checked: a font file's plain path inside
 * the new workspace, and the blog's own address for it, nothing that climbs
 * out with `..` (the code review, step 5). [] for none, or for a list that isn't one.
 */
export function sampleFontsOf(value: unknown): SampleFont[] {
  if (!Array.isArray(value)) return [];
  return value.filter((font): font is SampleFont => {
    if (typeof font !== 'object' || font === null) return false;
    const { path, url } = font as Partial<SampleFont>;
    return (
      typeof path === 'string' &&
      typeof url === 'string' &&
      PLAIN_PATH.test(path) &&
      FONT_FILE.test(path) &&
      url.startsWith('/blog/') &&
      PLAIN_PATH.test(url.slice('/blog/'.length))
    );
  });
}

/** `data-fonts` as the blog build writes it (JSON), checked. */
export function sampleFontsOfAttribute(attr: string | null): SampleFont[] {
  if (!attr) return [];
  try {
    return sampleFontsOf(JSON.parse(attr));
  } catch {
    return [];
  }
}

/**
 * Each font fetched from the blog and checked as an upload is: the fonts that
 * can go in, by their path, and a sentence for each that can't.
 */
export async function readSampleFonts(
  fonts: readonly SampleFont[],
  look: FontLook,
  fetchFile: (url: string) => Promise<Response> = async (url) => fetch(url),
): Promise<{ fonts: Record<string, FontFileRead>; leftOut: string[] }> {
  const read: Record<string, FontFileRead> = {};
  const leftOut: string[] = [];
  for (const font of fonts) {
    const name = font.path.slice(font.path.lastIndexOf('/') + 1);
    const notFetched = (why: string): string =>
      `${name} couldn’t be fetched, so it wasn’t added${why}. Programs that load it stop at their @font line.`;
    let response: Response;
    try {
      response = await fetchFile(font.url);
    } catch {
      leftOut.push(notFetched(''));
      continue;
    }
    if (!response.ok) {
      leftOut.push(notFetched(` (HTTP ${response.status})`));
      continue;
    }
    let result: FontFileRead | { problem: string };
    try {
      result = await readFontFile(new Uint8Array(await response.arrayBuffer()), look);
    } catch {
      result = { problem: 'couldn’t be read.' };
    }
    if ('problem' in result) leftOut.push(`${name} ${result.problem}`);
    else read[font.path] = result;
  }
  return { fonts: read, leftOut };
}

/** The new workspace's message when a sample's font couldn't be added; null when every one was. */
export function sampleFontsLeftOutToast(leftOut: readonly string[]): ToastDetail | null {
  if (leftOut.length === 0) return null;
  return { type: 'success', title: 'Opened as your own workspace', message: 'Not added:', items: [...leftOut] };
}
