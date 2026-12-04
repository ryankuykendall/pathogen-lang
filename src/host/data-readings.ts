/**
 * How the imports in a project read one data file (docs/workspace-files.md
 * "Data files": "A CSV file is checked with the hints of the imports that
 * read it"; phase 3b step 6, note 97). The playground checks an open data
 * file once for each way its imports read it, with the message each import
 * would give.
 *
 * Each importing file's imports are walked as its own compile would walk them
 * (resolveModulesWithoutReadingData: no data file read), so a format comes
 * from the module that file imports it from, and an import whose hints have a
 * mistake reads nothing: that mistake shows at the import.
 */
import { planImports, resolveModulesWithoutReadingData } from './load-modules';
import { resolveProjectPath } from './paths';

import type { ProjectFileHost } from './types';
import type { DataFormat } from '../data/data-files';
import type { FullHints } from '../data/import-hints';

/** One way the imports read a data file, and every import that reads it so. */
export interface DataFileReading {
  /** The data key: the file's path, or read with hints, its path and their key. */
  key: string;
  format: DataFormat;
  /** A CSV or TSV file's hints, its defaults filled in. */
  hints?: FullHints;
  /** When the hints come from a format in a module: its name and module, which a mistake's advice names. */
  where?: { format: string; module: string };
  /** Each import that reads it this way: its file (a project path) and the line of its path. */
  imports: { file: string; line: number }[];
}

export interface DataFileReadings {
  /** Whether any file imports it. */
  imported: boolean;
  /** Each way it's read, in the order of the files (by path) and lines that import it; the first import's `where` for each. */
  readings: DataFileReading[];
}

/**
 * How the project's files read the data file at `path` (a project path).
 * `sources` is every Pathogen file, by project path. A file with no import of
 * it isn't walked.
 */
export async function dataFileReadings(
  host: ProjectFileHost,
  sources: ReadonlyMap<string, string>,
  path: string,
): Promise<DataFileReadings> {
  const readings = new Map<string, DataFileReading>();
  let imported = false;
  const files = [...sources].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [file, source] of files) {
    const mine = planImports(source).filter((planned) => {
      if (planned.form !== 'default') return false;
      const resolved = resolveProjectPath(planned.written, file);
      return resolved.ok && resolved.path === path;
    });
    if (mine.length === 0) continue;
    imported = true;
    const { graph } = await resolveModulesWithoutReadingData(source, { host, entry: file });
    const keys = graph.dataKeys?.get(file);
    for (const planned of mine) {
      const key = keys?.get(planned.statementFrom);
      const found = key === undefined ? undefined : graph.data.get(key);
      // No reading: its hints have a mistake, or its format does. An SVG file isn't
      // a data file and is read one way only, so it has no readings to tell apart.
      if (key === undefined || !found || found.format === 'svg') continue;
      const known = readings.get(key);
      if (known) {
        known.imports.push({ file, line: planned.line });
        continue;
      }
      readings.set(key, {
        key,
        format: found.format,
        ...(found.hints ? { hints: found.hints } : {}),
        ...(found.where ? { where: found.where } : {}),
        imports: [{ file, line: planned.line }],
      });
    }
  }
  return { imported, readings: [...readings.values()] };
}
