/**
 * Which files an import reads beside .pathogen files (docs/data-import.md
 * "File types"; docs/svg-import.md), for the extension's watchers and its
 * open tabs. Copies of src/data/data-extensions.ts's lists (the extension's
 * build can't import src/), pinned to them by tests/data-import-vscode.test.ts
 * and tests/svg-import-vscode.test.ts.
 */
export const DATA_EXTENSIONS: readonly string[] = [
  '.json',
  '.geojson',
  '.topojson',
  '.fold',
  // YAML import, step 6 (note 141): a CI file (`.github/workflows/*.yml`) is watched too, and
  // changes nothing unless a program reads it (the server's and the preview's filters).
  '.yaml',
  '.yml',
  '.csv',
  '.tsv',
];

/** Data files and SVG files: an SVG file is imported by a name as a data file is, but isn't one. */
export const IMPORTED_EXTENSIONS: readonly string[] = [...DATA_EXTENSIONS, '.svg'];

/** The project file every folder may hold: it is JSON, but never data. */
const PROJECT_FILE = 'pathogen.json';

/**
 * Whether a file path names a file an import reads that isn't a .pathogen
 * file: a data file or an SVG file. Nothing in the extension treats the two
 * differently: each is watched, and each one's open tab follows openTabText.
 */
export function isImportedFile(filePath: string): boolean {
  const name = filePath.slice(Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 && name !== PROJECT_FILE && IMPORTED_EXTENSIONS.includes(name.slice(dot).toLowerCase());
}

/**
 * The text an open tab gives the file it shows, for the files that import it,
 * or undefined when the file on disk counts (docs/data-import.md "In each
 * tool": "Data files work as in the CLI"; docs/svg-import.md "In each tool").
 * - A data file's or an SVG file's tab counts only with unsaved edits. VS Code
 *   shows a file that isn't UTF-8 anyway, with a replacement character for
 *   each byte it can't read or in an encoding it guessed, where the CLI
 *   refuses the file (phase 3b step 5, note 96). With nothing unsaved, the
 *   file is read from disk, as the CLI reads it.
 * - A .pathogen tab always counts, as the language server reads it.
 */
export function openTabText(doc: {
  uri: { fsPath: string };
  isDirty: boolean;
  getText: () => string;
}): string | undefined {
  if (isImportedFile(doc.uri.fsPath) && !doc.isDirty) return undefined;
  return doc.getText();
}

/** A file watcher's glob for every file an import may read, and the project files. */
export const IMPORTABLE_FILES_GLOB = `**/*.{pathogen,${IMPORTED_EXTENSIONS.map((e) => e.slice(1)).join(',')}}`;
