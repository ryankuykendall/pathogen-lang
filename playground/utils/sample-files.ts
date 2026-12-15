// A blog sample with several files (modules-articles notes 02 and 03). The blog
// build gives the sample's <mini-workspace> its files as a JSON child
// (scripts/lib/sample-files.ts): each text file with its path, text and kind,
// and each font file by its path and the blog's address for it. The embed shows
// them in its code panel, and Open in Playground hands them to the New
// Workspace page, which plans them as it plans a project folder
// (services/project-import.ts, pickFromSample).
//
// What's read here is checked before it's used, wherever it came from: the
// page's own child, or the note Open in Playground leaves for the next page.
// One entry that doesn't fit and the sample isn't one: half a project would
// open with imports that fail.

import { FONT_NOTE } from './snapshot-viewer-files.js';
import { PLAIN_PATH, sampleFontsOf } from './sample-fonts.js';

import type { SourceFile } from '../components/shared/source-files.js';
import type { SampleFont } from './sample-fonts.js';

/** A file of the sample that has text. */
export interface SampleTextFile {
  /** Its path from the sample's folder, which is its path in the new workspace. */
  path: string;
  text: string;
  kind: 'program' | 'library' | 'project' | 'data' | 'svg';
}

/** A font file of the sample: its path, the blog's address for it, and its size in bytes. */
export interface SampleFontFile extends SampleFont {
  size: number;
}

/** A program's drawing on the blog: the embed shows it when the reader opens that program. */
export interface SampleDrawing {
  program: string;
  /** The blog's address for it, an `.svg` beside the program. */
  url: string;
}

export interface SampleProject {
  /** The program the embed's drawing comes from. */
  program: string;
  /** The sample's main, as a workspace made from it has it. */
  main: string | null;
  files: SampleTextFile[];
  fonts: SampleFontFile[];
  /** Each program's drawing; empty when the sample came without any (a note from before they were sent). */
  drawings: SampleDrawing[];
}

const TEXT_KINDS: readonly string[] = ['program', 'library', 'project', 'data', 'svg'];
/** More entries than any sample has: the list isn't walked past this. The workspace's own limit is the planner's. */
const MOST_ENTRIES = 100;

function textFileOf(value: unknown): SampleTextFile | null {
  if (typeof value !== 'object' || value === null) return null;
  const { path, text, kind } = value as Partial<SampleTextFile>;
  if (typeof path !== 'string' || !PLAIN_PATH.test(path)) return null;
  if (typeof text !== 'string' || typeof kind !== 'string' || !TEXT_KINDS.includes(kind)) return null;
  return { path, text, kind };
}

/** A sample's files, each entry checked; null for anything that isn't a whole sample. */
export function sampleProjectOf(value: unknown): SampleProject | null {
  if (typeof value !== 'object' || value === null) return null;
  const { program, main, files, fonts } = value as { [key: string]: unknown };
  if (typeof program !== 'string' || (main !== null && typeof main !== 'string')) return null;
  if (!Array.isArray(files) || !Array.isArray(fonts)) return null;
  if (files.length + fonts.length > MOST_ENTRIES) return null;

  const texts: SampleTextFile[] = [];
  const seen = new Set<string>();
  for (const entry of files) {
    const file = textFileOf(entry);
    // Two entries at one path (in any letter case) aren't a folder's files.
    if (!file || seen.has(file.path.toLowerCase())) return null;
    seen.add(file.path.toLowerCase());
    texts.push(file);
  }
  const checkedFonts = sampleFontsOf(fonts);
  if (checkedFonts.length !== fonts.length) return null;
  const fontFiles: SampleFontFile[] = [];
  for (const font of checkedFonts) {
    const size = (font as Partial<SampleFontFile>).size;
    if (typeof size !== 'number' || !Number.isFinite(size) || size < 0 || seen.has(font.path.toLowerCase())) return null;
    seen.add(font.path.toLowerCase());
    fontFiles.push({ path: font.path, url: font.url, size });
  }
  const isProgram = (path: string): boolean => texts.some((f) => f.path === path && f.kind === 'program');
  if (!isProgram(program) || (main !== null && !isProgram(main))) return null;

  // Each drawing is one of the sample's programs, at an address on the blog, once.
  const { drawings } = value as { drawings?: unknown };
  if (drawings !== undefined && !Array.isArray(drawings)) return null;
  const checkedDrawings: SampleDrawing[] = [];
  for (const entry of drawings ?? []) {
    if (typeof entry !== 'object' || entry === null) return null;
    const { program: of, url } = entry as Partial<SampleDrawing>;
    if (typeof of !== 'string' || !isProgram(of) || checkedDrawings.some((d) => d.program === of)) return null;
    if (typeof url !== 'string' || !isBlogDrawing(url)) return null;
    checkedDrawings.push({ program: of, url });
  }
  return { program, main, files: texts, fonts: fontFiles, drawings: checkedDrawings };
}

/** An `.svg` the blog serves: a plain path under `/blog/`, as a font's address is. */
function isBlogDrawing(url: string): boolean {
  return url.startsWith('/blog/') && PLAIN_PATH.test(url.slice('/blog/'.length)) && /\.svg$/i.test(url);
}

/** The JSON child as the blog build writes it, checked; null when there's none, or it isn't a sample. */
export function sampleProjectOfText(text: string | null | undefined): SampleProject | null {
  if (!text) return null;
  try {
    return sampleProjectOf(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * The sample as the code panel takes it: every file, a font by its name and size
 * (it has no text), opening on the program that drew the picture.
 */
export function sampleViewerFiles(project: SampleProject): {
  files: SourceFile[];
  folders: string[];
  main: string | null;
  open: string | null;
} {
  return {
    files: [
      ...project.files.map((f) => ({ path: f.path, text: f.text, kind: f.kind })),
      ...project.fonts.map((f) => ({ path: f.path, text: '', kind: 'font' as const, size: f.size, note: FONT_NOTE })),
    ],
    folders: [],
    main: project.main,
    open: project.program,
  };
}
