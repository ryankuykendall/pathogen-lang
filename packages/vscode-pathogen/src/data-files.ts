/**
 * Which files are data files (docs/data-import.md "File types"), for the
 * extension's watchers and its open tabs. A copy of src/data/data-files.ts's
 * list (the extension's build can't import src/), pinned to it by
 * tests/vscode-preview-parity.test.ts.
 */
export const DATA_EXTENSIONS: readonly string[] = ['.json', '.geojson', '.topojson', '.fold', '.csv', '.tsv'];

/** The project file every folder may hold: it is JSON, but never data. */
const PROJECT_FILE = 'pathogen.json';

/** Whether a file path names a data file a program can import. */
export function isDataFile(filePath: string): boolean {
  const name = filePath.slice(Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 && name !== PROJECT_FILE && DATA_EXTENSIONS.includes(name.slice(dot).toLowerCase());
}

/**
 * The text an open tab gives the file it shows, for the files that import it,
 * or undefined when the file on disk counts (docs/data-import.md "In each
 * tool": "Data files work as in the CLI").
 * - A data file's tab counts only with unsaved edits. VS Code shows a file
 *   that isn't UTF-8 anyway, with a replacement character for each byte it
 *   can't read or in an encoding it guessed, where the CLI refuses the file
 *   (phase 3b step 5, note 96). With nothing unsaved, the file is read from
 *   disk, as the CLI reads it.
 * - A .pathogen tab always counts, as the language server reads it.
 */
export function openTabText(doc: {
  uri: { fsPath: string };
  isDirty: boolean;
  getText: () => string;
}): string | undefined {
  if (isDataFile(doc.uri.fsPath) && !doc.isDirty) return undefined;
  return doc.getText();
}

/** A file watcher's glob for every file an import may read, and the project files. */
export const IMPORTABLE_FILES_GLOB = `**/*.{pathogen,${DATA_EXTENSIONS.map((e) => e.slice(1)).join(',')}}`;
