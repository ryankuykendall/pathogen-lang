/**
 * The playground's check of an open data file, in its worker (phase 3b step
 * 6b, note 97; docs/workspace-files.md "Data files"): the file read once for
 * each way its imports read it (dataFileReadings), or with its format's
 * defaults when no file imports it. Each mistake has the message its import
 * gives, and the imports whose reading finds it.
 */
import { takesHints } from './data/data-extensions';
import { dataFormatOf } from './data/data-files';
import { readDataFile } from './host/load-modules';

import type { DataFileReading } from './host/data-readings';

export interface DataCheckRequest {
  id: number;
  type: 'checkData';
  /** The file's project path: `/data/cities.csv`. */
  path: string;
  text: string;
  /** Each way its imports read it (dataFileReadings). */
  readings: DataFileReading[];
  /**
   * Whether any file imports it. A CSV or TSV file imported, but with no
   * reading, isn't read: its imports' hints have mistakes, which say how to
   * read it. A JSON or YAML file reads one way whatever its imports say.
   */
  imported: boolean;
}

/** A mistake in the file, and the imports whose reading finds it (none when no file imports it). */
export interface DataMistake {
  line: number;
  column: number;
  /** About the whole line (a CSV row with too many cells): no column named. */
  wholeLine?: boolean;
  message: string;
  imports: { file: string; line: number }[];
}

export interface DataCheckResult {
  mistakes: DataMistake[];
  /** How long the reads took, in milliseconds: the editor waits about twice this after the next edit. */
  readMs: number;
}

export type DataCheckResponse =
  | { id: number; type: 'checkData'; success: true; result: DataCheckResult }
  | { id: number; type: 'checkData'; success: false; error: string };

/**
 * Read the file each way its imports read it; one mistake found by several
 * readings is listed once, with all of their imports. Never throws: a check
 * that fails answers why, so the page waiting for it hears back.
 */
export function answerDataCheck(request: DataCheckRequest): DataCheckResponse {
  try {
    return { id: request.id, type: 'checkData', success: true, result: check(request) };
  } catch (e) {
    return { id: request.id, type: 'checkData', success: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function check(request: DataCheckRequest): DataCheckResult {
  const { path, text, readings, imported } = request;
  const format = dataFormatOf(path) ?? 'json';
  let ways: Pick<DataFileReading, 'format' | 'hints' | 'where' | 'imports'>[] = readings;
  if (readings.length === 0 && (!imported || !takesHints(format))) ways = [{ format, imports: [] }];
  const fileName = path.slice(path.lastIndexOf('/') + 1);
  const mistakes: DataMistake[] = [];
  const start = performance.now();
  for (const way of ways) {
    const read = readDataFile(text, {
      format: way.format,
      ...(way.hints ? { hints: way.hints } : {}),
      fileName,
      ...(way.where ? { where: way.where } : {}),
    });
    if (read.ok) continue;
    const same = mistakes.find((m) => m.line === read.line && m.column === read.column && m.message === read.message);
    if (same) {
      same.imports.push(...way.imports);
      continue;
    }
    mistakes.push({
      line: read.line,
      column: read.column,
      ...(read.wholeLine ? { wholeLine: true } : {}),
      message: read.message,
      imports: [...way.imports],
    });
  }
  return { mistakes, readMs: performance.now() - start };
}
