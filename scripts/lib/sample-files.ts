// A blog sample with several files (modules-articles notes 02 and 03): a folder
// inside a post's samples folder, `samples/post58/gear-train/`, holding a
// program and what it imports. The folder is the project, as a project folder
// is for the CLI: every file in it that a workspace can hold comes along
// (your answer, note 02, question 4).
//
// The blog build gives the sample's <mini-workspace> its files (a JSON child
// the component reads), so the code panel can show each one and Open in
// Playground can make a workspace holding all of them. Text files travel in
// the page; a font file by its address on the blog, as a one-file sample's
// fonts do (sample-fonts.ts).
//
// Left out, without a word: names that start with a dot, files of a kind a
// workspace doesn't hold (a licence's .txt, a .png), and a program's own
// drawing (`main.svg` beside `main.pathogen`, which compile:samples writes).

import {
  isModuleSource,
  parseProjectFile,
  PROJECT_FILE_NAME,
  WORKSPACE_LIMITS,
  workspaceFileKind,
} from '../../src';

/** A file of the sample that has text: a program, a module, pathogen.json, a data file or an SVG file. */
export interface SampleTextFile {
  /** Its path from the sample's folder: `parts/gears.pathogen`. */
  path: string;
  text: string;
  kind: 'program' | 'library' | 'project' | 'data' | 'svg';
}

/** A font file of the sample: fetched from the blog when a workspace is made. */
export interface SampleFontFile {
  path: string;
  /** Where the blog serves it: `/blog/samples/post58/poster/fonts/Baumans-Regular.ttf`. */
  url: string;
  /** Bytes. */
  size: number;
}

/** A program's drawing, as compile:samples wrote it beside the program. */
export interface SampleDrawing {
  /** The program's path from the sample's folder: `seven-of-diamonds.pathogen`. */
  program: string;
  /** Where the blog serves its drawing: `/blog/samples/post59/01-deck/seven-of-diamonds.svg`. */
  url: string;
}

/** What a sample's <mini-workspace> is given. */
export interface SampleProject {
  /** The program the embed's drawing comes from, as the tag's `src` names it. */
  program: string;
  /** The sample's main: the first of its pathogen.json's entryPoints, else main.pathogen, else its first program. */
  main: string | null;
  files: SampleTextFile[];
  fonts: SampleFontFile[];
  /**
   * Each program's drawing, so the embed can show the program a reader opens in
   * its code panel. A program compile:samples hasn't drawn has none.
   */
  drawings: SampleDrawing[];
}

/** How the build reads a sample's folder. Paths are from the blog's folder, with `/` between names. */
export interface SampleIo {
  /** Every file under `folder`, each as its path from `folder`. */
  list: (folder: string) => Promise<string[]>;
  readText: (path: string) => Promise<string>;
  size: (path: string) => Promise<number>;
}

/**
 * The most text a sample carries into a page: each post's page, and the app's
 * copy of every post, hold it. A table larger than this belongs in a smaller
 * sample, or cut down to the rows the post needs.
 */
export const SAMPLE_LIMITS = { fileBytes: 128 * 1024, textBytes: 256 * 1024 } as const;

/** A sample the build can't use: the message names the sample and what to change. */
export class SampleError extends Error {}

const POST_FOLDER = /^post\d+$/;
const byPath = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const kb = (bytes: number): string => `${Math.ceil(bytes / 1024)} KB`;

/**
 * Where a sample's project starts. `samples/post58/gear-train/main.pathogen`
 * is the program `main.pathogen` of the folder `samples/post58/gear-train`; a
 * file straight in a post's folder (`samples/post58/rings.pathogen`) is a
 * one-file sample: null.
 */
export function sampleRootOf(srcPath: string): { root: string; program: string } | null {
  const segments = srcPath.split('/').filter((s) => s !== '');
  const post = segments.findIndex((s) => POST_FOLDER.test(s));
  if (post < 0 || segments.length - post < 3) return null;
  return { root: segments.slice(0, post + 2).join('/'), program: segments.slice(post + 2).join('/') };
}

/**
 * The files of the sample `srcPath` names (a <mini-workspace>'s `src`, from the
 * blog's folder), or null for a one-file sample. Throws a SampleError for a
 * sample that can't be published as it is.
 */
export async function sampleProject(srcPath: string, io: SampleIo): Promise<SampleProject | null> {
  const where = sampleRootOf(srcPath);
  if (!where) return null;
  const { root, program } = where;
  const fail = (message: string): never => {
    throw new SampleError(`${root}: ${message}`);
  };

  const listed = (await io.list(root))
    .map((path) => path.split('/').filter((s) => s !== ''))
    .filter((segments) => segments.length > 0 && !segments.some((s) => s.startsWith('.')))
    .map((segments) => segments.join('/'))
    .sort(byPath);
  const isProjectFile = (path: string): boolean => path.toLowerCase() === PROJECT_FILE_NAME;
  const held = listed.filter((path) => isProjectFile(path) || workspaceFileKind(path) !== null);

  // The Pathogen files first: which are programs decides which .svg files are drawings.
  const texts = new Map<string, string>();
  const read = async (path: string): Promise<string> => {
    const size = await io.size(`${root}/${path}`);
    if (size > SAMPLE_LIMITS.fileBytes) {
      fail(
        `${path} is ${kb(size)}. A sample's file can be at most ${kb(SAMPLE_LIMITS.fileBytes)}: the post's page carries it.`,
      );
    }
    const text = await io.readText(`${root}/${path}`);
    texts.set(path, text);
    return text;
  };
  const programs = new Set<string>();
  for (const path of held) {
    if (workspaceFileKind(path) !== 'pathogen') continue;
    if (!isModuleSource(await read(path))) programs.add(path);
  }
  /** `main.svg` beside the program `main.pathogen`: its drawing, not a file of the project. */
  const isDrawing = (path: string): boolean =>
    workspaceFileKind(path) === 'svg' && programs.has(path.replace(/\.svg$/i, '.pathogen'));

  const drawings: SampleDrawing[] = held
    .filter(isDrawing)
    .map((path) => ({ program: path.replace(/\.svg$/i, '.pathogen'), url: `/blog/${root}/${path}` }));

  const files: SampleTextFile[] = [];
  const fonts: SampleFontFile[] = [];
  for (const path of held) {
    if (isProjectFile(path)) {
      files.push({ path: PROJECT_FILE_NAME, text: await read(path), kind: 'project' });
      continue;
    }
    const kind = workspaceFileKind(path);
    if (kind === 'font') {
      fonts.push({ path, url: `/blog/${root}/${path}`, size: await io.size(`${root}/${path}`) });
    } else if (kind === 'pathogen') {
      files.push({ path, text: texts.get(path)!, kind: programs.has(path) ? 'program' : 'library' });
    } else if (kind === 'svg') {
      if (!isDrawing(path)) files.push({ path, text: await read(path), kind: 'svg' });
    } else if (kind === 'data') {
      files.push({ path, text: await read(path), kind: 'data' });
    }
  }

  if (!programs.has(program)) {
    fail(
      texts.has(program)
        ? `${program} is a module, which draws nothing. A sample's src names a program.`
        : `${program} isn't in the sample's folder.`,
    );
  }
  // What a workspace holds, counted as it counts: pathogen.json is its own, not one of the 20.
  const count = files.filter((f) => f.kind !== 'project').length + fonts.length;
  if (count > WORKSPACE_LIMITS.files) {
    fail(
      `it holds ${count} files, and a workspace holds at most ${WORKSPACE_LIMITS.files}, so Open in Playground couldn't make one.`,
    );
  }
  const bytes = files.reduce((sum, f) => sum + Buffer.byteLength(f.text, 'utf-8'), 0);
  if (bytes > SAMPLE_LIMITS.textBytes) {
    fail(`its files hold ${kb(bytes)} of text. A sample can hold at most ${kb(SAMPLE_LIMITS.textBytes)}.`);
  }

  // The main, as a workspace made from this folder would have it.
  let main: string | null = programs.has('main.pathogen') ? 'main.pathogen' : ([...programs].sort(byPath)[0] ?? null);
  const projectFile = files.find((f) => f.kind === 'project');
  if (projectFile) {
    const parsed = parseProjectFile(projectFile.text, root);
    if (!parsed.ok) fail(parsed.message);
    else {
      const first = parsed.project.entryPoints?.[0]?.path.replace(/^\//, '');
      if (first !== undefined) {
        if (!programs.has(first)) fail(`${PROJECT_FILE_NAME} lists ${first} first, which isn't a program of the sample.`);
        main = first;
      }
    }
  }
  return { program, main, files, fonts, drawings };
}

/**
 * The sample's files as the child its <mini-workspace> reads: JSON in a script
 * element that no browser runs. Every `<` is written as its JSON escape, so no
 * text in a file can end the element early.
 */
export function sampleFilesHtml(project: SampleProject): string {
  const escapedLessThan = `${String.fromCharCode(92)}u003c`;
  const json = JSON.stringify(project).replaceAll('<', escapedLessThan);
  return `<script type="application/json" data-sample-files>${json}</script>`;
}
