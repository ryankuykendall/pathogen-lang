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
