/**
 * Which files are data files (docs/data-import.md "File types"), with no
 * imports, so the API Worker's bundle can share the rule (src/workspace/
 * files.ts) without the language around it. src/data/data-files.ts
 * re-exports it with the names a message suggests.
 */

/** How a data file is read. A .tsv file is a CSV file with tabs between its cells (phase 3b). */
export type DataFormat = 'json' | 'csv' | 'tsv';

/** docs/data-import.md "File types": GeoJSON, TopoJSON and FOLD are JSON. */
const FORMAT_BY_EXTENSION: Readonly<Record<string, DataFormat>> = {
  '.json': 'json',
  '.geojson': 'json',
  '.topojson': 'json',
  '.fold': 'json',
  '.csv': 'csv',
  '.tsv': 'tsv',
};

/** The data extensions, in the order the docs and messages list them. */
export const DATA_EXTENSIONS: readonly string[] = Object.keys(FORMAT_BY_EXTENSION);

/**
 * The data extensions by how they're read, as a message lists them: JSON
 * files (.json, …) and CSV files (.csv, .tsv), a TSV file being a CSV file
 * with tabs.
 */
export function dataExtensionGroups(): { label: string; extensions: string[] }[] {
  const groups: { label: string; extensions: string[] }[] = [];
  for (const [extension, format] of Object.entries(FORMAT_BY_EXTENSION)) {
    const label = format === 'json' ? 'JSON' : 'CSV';
    const group = groups.find((g) => g.label === label);
    if (group) group.extensions.push(extension);
    else groups.push({ label, extensions: [extension] });
  }
  return groups;
}

/**
 * How an imported file that isn't a module is read: a data file's format, or
 * `svg` (docs/svg-import.md). An SVG file is imported by a name as a data file
 * is, and travels the same way, but it is not a data file: `DataFormat`,
 * `DATA_EXTENSIONS` and `dataFormatOf` leave it out on purpose. A workspace
 * holds it as a kind of its own, and code that asks "is this JSON? then it's a
 * table" must never be handed one. A place that takes any imported file says
 * so by taking an `ImportFormat`.
 */
export type ImportFormat = DataFormat | 'svg';

/** The extension of an SVG file. */
export const SVG_EXTENSION = '.svg';

/** Is this path an SVG file's, by its extension (any letter case)? */
export function isSvgPath(path: string): boolean {
  return extensionOf(path) === SVG_EXTENSION;
}

/** How a path is read when imported by a name, or null when it's neither a data file nor an SVG file. */
export function importFormatOf(path: string): ImportFormat | null {
  return isSvgPath(path) ? 'svg' : dataFormatOf(path);
}

/** The files an import by a name reads, as a message lists them: the data groups, then SVG files. */
export function importableExtensionGroups(): { label: string; extensions: string[] }[] {
  return [...dataExtensionGroups(), { label: 'SVG', extensions: [SVG_EXTENSION] }];
}

/** A file name's extension, from its last dot, in lowercase; '' when it has none. */
export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

/** How a path is read as data, by its extension (any letter case), or null when it isn't a data file. */
export function dataFormatOf(path: string): DataFormat | null {
  return FORMAT_BY_EXTENSION[extensionOf(path)] ?? null;
}
