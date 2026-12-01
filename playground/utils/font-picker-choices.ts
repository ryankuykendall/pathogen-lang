// The font pickers' workspace part (font files, note 110; mockups v2 4a and
// 4b; docs/workspace-files.md "Font files"): the workspace's font files,
// each with its path from the file being edited and the name styles use;
// the `@font` lines of that file that load one; and where a text layer's
// pick adds the line when none does. Pure: the editor wires it up
// (cm-textlayer-editor.ts), services/picker-fonts.ts gives it the workspace.

import type { FontDirectiveTarget } from './cm-textlayer-editor.js';
import type { TextEdit } from './style-block-edits.js';
import type { Tree } from '@lezer/common';

/** The engine's path rules this needs (window.PathogenLang, or the source in tests). */
export interface FontPathEngine {
  relativeImportPath: (fromFile: string, toPath: string) => string;
  projectPathStem: (projectPath: string) => string;
  classifyFontSource: (source: string) => { kind: string };
  resolveProjectPath: (written: string, fromFile: string) => { ok: true; path: string } | { ok: false };
}

/** A font file of the workspace, as a picker offers it. */
export interface WorkspaceFontChoice {
  /** Its workspace path: `fonts/Raleway-Bold.ttf`. */
  path: string;
  /** Its path from the file being edited, as `@font` writes it: `./fonts/Raleway-Bold.ttf`, `../fonts/…`. */
  written: string;
  /** Its file name: `Raleway-Bold.ttf`. */
  fileName: string;
  /** The name styles use, the file's name without its extension: `Raleway-Bold`. */
  family: string;
  sha256: string;
}

/**
 * What the pickers read from the workspace: the font files from the file
 * being edited, and each font's own weight, read in the font worker.
 */
export interface PickerFonts {
  /** The engine's path rules; null without the library. */
  engine: () => FontPathEngine | null;
  choices: () => WorkspaceFontChoice[];
  /** The file being edited, for the `@font` lines it holds. */
  openFile: () => string | null;
  /** The weight if it's been read: a number, null when it can't be read, undefined when not read yet. */
  knownWeight: (sha256: string) => number | null | undefined;
  /** The weight the font file gives itself; null when it can't be read. */
  weight: (sha256: string) => Promise<number | null>;
}

/** The workspace's font files, in path order, as written from `openFile`. */
export function workspaceFontChoices(
  fonts: Readonly<Record<string, { sha256: string }>>,
  openFile: string | null,
  engine: FontPathEngine,
): WorkspaceFontChoice[] {
  return Object.entries(fonts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, { sha256 }]) => ({
      path,
      written: engine.relativeImportPath(`/${openFile ?? ''}`, `/${path}`),
      fileName: path.slice(path.lastIndexOf('/') + 1),
      family: engine.projectPathStem(path),
      sha256,
    }));
}

/**
 * The workspace path an `@font` source names, from the file it's written
 * in; null for a family name, a mistake, or a path that leaves the workspace.
 */
export function fontSourcePath(source: string, openFile: string, engine: FontPathEngine): string | null {
  if (engine.classifyFontSource(source).kind !== 'file') return null;
  const resolved = engine.resolveProjectPath(source, `/${openFile}`);
  return resolved.ok ? resolved.path.replace(/^\/+/, '') : null;
}

/**
 * The file's `@font` lines that load a workspace font: its workspace path →
 * the line's weight as written, or null for a line without one (the font
 * loads at 400). The first line for a path counts.
 */
export function fontLinesByPath(
  targets: readonly FontDirectiveTarget[],
  docText: string,
  openFile: string,
  engine: FontPathEngine,
): Map<string, string | null> {
  const lines = new Map<string, string | null>();
  for (const target of targets) {
    const path = fontSourcePath(docText.slice(target.familyFrom, target.familyTo), openFile, engine);
    if (path === null || lines.has(path)) continue;
    const weight =
      target.weightFrom !== null && target.weightTo !== null ? docText.slice(target.weightFrom, target.weightTo) : null;
    lines.set(path, weight);
  }
  return lines;
}

const HEAD = new Set(['ModuleHeader', 'ImportDeclaration', 'FontDirective']);

/**
 * Where a text layer's pick adds `line` (an `@font` line) to the file: after
 * `module;`, the imports and the `@font` lines the file starts with, at the
 * end of the last one's line; with none of those, after a comment that heads
 * the file (a blank line after it), else at the very start. Never before an
 * import: imports come first, only comments before them.
 */
export function fontLineInsertion(tree: Tree, docText: string, line: string): TextEdit {
  let headEnd = -1;
  let leadingCommentEnd = -1;
  for (let node = tree.topNode.firstChild; node; node = node.nextSibling) {
    if (node.name === 'LineComment') {
      if (headEnd < 0) leadingCommentEnd = node.to;
      continue;
    }
    if (!HEAD.has(node.name)) break;
    headEnd = node.to;
  }
  const lineEnd = (offset: number): number => {
    const end = docText.indexOf('\n', offset);
    return end < 0 ? docText.length : end;
  };
  if (headEnd >= 0) {
    const at = lineEnd(headEnd);
    return { from: at, to: at, insert: `\n${line}` };
  }
  if (leadingCommentEnd >= 0) {
    const at = lineEnd(leadingCommentEnd);
    const next = docText.slice(at + 1, lineEnd(at + 1));
    if (at < docText.length && next.trim() === '') return { from: at, to: at, insert: `\n${line}` };
  }
  return { from: 0, to: 0, insert: `${line}\n` };
}
