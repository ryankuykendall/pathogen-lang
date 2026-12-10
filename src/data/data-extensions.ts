/**
 * Which files are data files (docs/data-import.md "File types"), with no
 * imports, so the API Worker's bundle can share the rule (src/workspace/
 * files.ts) without the language around it. src/data/data-files.ts
 * re-exports it with the names a message suggests.
 */

/** How a data file is read. A .tsv file is a CSV file with tabs between its cells (phase 3b). */
export type DataFormat = 'json' | 'yaml' | 'csv' | 'tsv';

/** The formats read with hints, `with { }`: a CSV or TSV file. */
export type TableFormat = 'csv' | 'tsv';

/** docs/data-import.md "File types": GeoJSON, TopoJSON and FOLD are JSON. */
const FORMAT_BY_EXTENSION: Readonly<Record<string, DataFormat>> = {
  '.json': 'json',
  '.geojson': 'json',
  '.topojson': 'json',
  '.fold': 'json',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.csv': 'csv',
  '.tsv': 'tsv',
};

/**
 * Extensions the language reads that a workspace doesn't hold yet: YAML, held
 * by the API from YAML import's step 4 and by the playground from its step 5
 * (note 135), when this set goes.
 */
const NOT_YET_IN_WORKSPACES: ReadonlySet<string> = new Set(['.yaml', '.yml']);

/** The data extensions a workspace holds, in the order the docs and messages list them. */
export const DATA_EXTENSIONS: readonly string[] = Object.keys(FORMAT_BY_EXTENSION).filter(
  (extension) => !NOT_YET_IN_WORKSPACES.has(extension),
);

/** Does a file of this format take hints (`with { }`)? Only a CSV or TSV file does. */
export function takesHints(format: ImportFormat): format is TableFormat {
  return format === 'csv' || format === 'tsv';
}

/**
 * The data extensions by how they're read, as a message lists them: JSON
 * files (.json, …), YAML files (.yaml, .yml) and CSV files (.csv, .tsv), a
 * TSV file being a CSV file with tabs.
 */
export function dataExtensionGroups(): { label: string; extensions: string[] }[] {
  const groups: { label: string; extensions: string[] }[] = [];
  for (const [extension, format] of Object.entries(FORMAT_BY_EXTENSION)) {
    const label = format === 'json' ? 'JSON' : format === 'yaml' ? 'YAML' : 'CSV';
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
 * so by taking an `ImportFormat`. (`DATA_EXTENSIONS` also leaves YAML out for
 * now, which `dataFormatOf` reads: see NOT_YET_IN_WORKSPACES.)
 */
export type ImportFormat = DataFormat | 'svg';

/**
 * The largest YAML file the playground's page reads for hover and completion
 * (docs/data-import.md "In the editor": "past about 250 KB"; note 135,
 * decision 7). Past it, reading would hold up typing: the page's graph keeps
 * the file unread (ResolveModulesOptions.readYamlUpTo), and the compile in the
 * worker reads it at any size. Measured in the real page at step 5, which sets
 * it and the docs' figure together.
 */
export const PAGE_YAML_READ_LIMIT = 250_000;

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
