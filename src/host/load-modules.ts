/**
 * The pre-compile import step (docs/modules.md; phase 1a, step 2), shared by
 * every tool that has files: find each file's top-level imports, read the
 * files they name through the host, and hand the compile all of it, so the
 * evaluator never reads a file. It is the same split as fonts
 * (load-fonts.ts), and the path rules are docs/projects.md's, worded for
 * `import`.
 *
 * Nothing here touches a file system: a host reads project paths, so the
 * same code runs in Node (CLI, VS Code, the language server) and, later, in
 * the playground with a workspace's files.
 */
import { resolveProjectPath, respell } from './paths';
import { readCsv } from '../data/csv-reader';
import { importableExtensionGroups, importFormatOf, takesHints } from '../data/data-extensions';
import { isReadingOf, suggestedDataName } from '../data/data-files';
import { formatObjectOf, hintsFor, hintsKeyOf, readHints } from '../data/import-hints';
import { readJson } from '../data/json-reader';
import { readYaml } from '../data/yaml-reader';
import { utf8Length } from '../format-bytes';
import {
  csvLeftOutNote,
  csvTypesReadNote,
  dataNeedsNameError,
  dataNotTextError,
  dataTooLargeError,
  defaultImportError,
  fileLabel,
  formatNotImportedError,
  formatNotWrittenOutError,
  hintsOnJsonError,
  hintsOnModuleError,
  hintsOnSvgError,
  hintsOnYamlError,
  importBackslashError,
  importCaseMismatchError,
  importComputerPathError,
  importCycleError,
  importDataNoExtensionError,
  importFolderError,
  importLeavesProjectError,
  importNoExtensionError,
  importNotAFileError,
  importNotAPathError,
  importNotFoundError,
  importNotImportableError,
  importUnreadableError,
  megabytes,
  noExportError,
  notAModuleError,
  svgNeedsNameError,
  unsavedFileImportError,
} from '../module-messages';
import { isModuleSource } from '../parser/module-source';
import { parser as lezerParser } from '../parser/pathogen.generated';
import { readSvgFile } from '../svg-file/value';

import type { SyntaxNode, Tree } from '@lezer/common';

import type { HostReadResult, ProjectFileHost } from './types';
import type { CsvReadResult } from '../data/csv-reader';
import type { ImportFormat } from '../data/data-extensions';
import type { FullHints, Hints, HintsReading } from '../data/import-hints';
import type { DataValue } from '../data/json-reader';
import type { ImportForm } from '../module-messages';
import type { SvgFileSummary } from '../svg-file/summary';
import type { SvgDocumentValue } from '../svg-file/value';

export type { ImportForm };

/** One import as written: the path and where its string is. */
export interface PlannedImport {
  /** The path exactly as written between the quotes. */
  written: string;
  /** 1-based position of the path string (its opening quote). */
  line: number;
  column: number;
  /** Document offsets of the path string, quotes included. */
  from: number;
  to: number;
  /**
   * Where the import statement starts (its `import`). The text from here to
   * `from` is what it imports (`import { gear } from `), which tells two imports
   * of one path apart.
   */
  statementFrom: number;
  /** How it names what it imports: braces, `* as`, or a name alone (a data file). */
  form: ImportForm;
  /** The name a `* as` or a data import binds; absent for braces. */
  name?: string;
  /** Braces: each name the other file exports and the name it has here (a format may be one). */
  specifiers?: { imported: string; local: string }[];
  /** Its `with` clause (docs/data-import.md "Hints"), read already: plain data, so a graph can be posted. */
  hints?: PlannedHints;
}

/**
 * An import's `with` clause: where `with` is, and either the hints written
 * out (read by readHints, mistakes as offsets in this file) or the name of a
 * format in a module, which the loader reads from that module.
 */
export type PlannedHints = { withFrom: number; line: number; column: number } & (
  | { kind: 'object'; reading: HintsReading }
  | { kind: 'format'; name: string; member?: string; nameFrom: number; nameTo: number }
);

/** The form of an import declaration in the parse tree, and the name it binds for `* as` and a data import. */
function importFormOf(
  node: SyntaxNode,
  source: string,
): { form: ImportForm; name?: string; specifiers?: { imported: string; local: string }[] } {
  const named = (child: SyntaxNode | null | undefined): string | undefined =>
    child ? source.slice(child.from, child.to) : undefined;
  const namespace = node.getChild('NamespaceImport');
  if (namespace) return { form: 'namespace', name: named(namespace.getChild('VariableName')) };
  const data = node.getChild('DefaultImport');
  if (data) return { form: 'default', name: named(data.getChild('VariableName')) };
  const specifiers: { imported: string; local: string }[] = [];
  for (const spec of node.getChild('ImportSpecifiers')?.getChildren('ImportSpecifier') ?? []) {
    const imported = named(spec.getChild('Identifier'));
    if (imported) specifiers.push({ imported, local: named(spec.getChild('VariableName')) ?? imported });
  }
  return { form: 'named', specifiers };
}

/** A 1-based line and column (UTF-16 units) for an offset, as the compiler counts them. */
function lineColumnOf(source: string, offset: number): { line: number; column: number } {
  const before = source.slice(0, offset).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

/** An import's `with` clause, read: the hints written out, or a format's name. */
function plannedHintsOf(node: SyntaxNode, source: string): PlannedHints | undefined {
  const clause = node.getChild('ImportHints');
  if (!clause) return undefined;
  const at = { withFrom: clause.from, ...lineColumnOf(source, clause.from) };
  const object = clause.getChild('ObjectLiteral');
  if (object) return { ...at, kind: 'object', reading: readHints(object, source) };
  const names = clause.getChild('FormatName')?.getChildren('Identifier') ?? [];
  if (names.length === 0) return undefined;
  const [first, second] = names;
  return {
    ...at,
    kind: 'format',
    name: source.slice(first.from, first.to),
    ...(second ? { member: source.slice(second.from, second.to) } : {}),
    nameFrom: first.from,
    nameTo: (second ?? first).to,
  };
}

/**
 * The file's top-level imports, in source order. Read from the parse tree
 * alone, so a file with other mistakes still yields its imports; an import
 * inside a function, or one with no path yet, is the parser's to report.
 */
export function planImports(source: string): PlannedImport[] {
  const imports: PlannedImport[] = [];
  const tree = lezerParser.parse(source);
  for (let node = tree.topNode.firstChild; node; node = node.nextSibling) {
    if (node.name !== 'ImportDeclaration') continue;
    const path = node.getChild('String');
    if (!path) continue;
    const hints = plannedHintsOf(node, source);
    imports.push({
      // Raw text between the quotes, as in the AST: an import path processes no escapes.
      written: source.slice(path.from + 1, path.to - 1),
      ...lineColumnOf(source, path.from),
      from: path.from,
      to: path.to,
      statementFrom: node.from,
      ...importFormOf(node, source),
      ...(hints ? { hints } : {}),
    });
  }
  return imports;
}

// Whether a file says it is a module: one home, which the highlight bundle shares.
export { isModuleSource };

const WEB_ADDRESS = /^[a-z][a-z0-9+.-]*:/i;
const DRIVE_PATH = /^[A-Za-z]:[\\/]/;

/**
 * A written path that can't be an import in this form, with the message that
 * says how to fix it, or null when it is well formed (the file may still not
 * exist): a `.pathogen` path for braces or `* as`, a data file's path for a
 * name alone (docs/modules.md and docs/data-import.md "Errors", the path
 * rows). `name` is what a `* as` or data import binds, which the messages
 * reuse.
 */
export function importPathMistake(written: string, form: ImportForm = 'named', name?: string): string | null {
  if (DRIVE_PATH.test(written) || written.startsWith('~')) return importComputerPathError(written);
  if (written.includes('\\')) {
    const fixed = written.replace(/\\/g, '/');
    return importBackslashError(written, /^\.{0,2}\//.test(fixed) ? fixed : `./${fixed}`);
  }
  // `.`, `..`, `./`, `./parts/`, `../..`: a folder, however it is spelled.
  const fileName = written.slice(written.lastIndexOf('/') + 1);
  if (fileName === '' || fileName === '.' || fileName === '..') return importFolderError(written);
  if (!written.startsWith('./') && !written.startsWith('../') && !written.startsWith('/')) {
    // A file name written without ./ gets the fix; a package name, a scheme
    // (`std:…`) or a web address is something only later releases may mean.
    const looksLikeFile = !written.startsWith('@') && !WEB_ADDRESS.test(written) && /[./]/.test(written);
    return looksLikeFile ? importNotAPathError(written) : importNotAFileError(written);
  }
  const isModulePath = fileName.endsWith('.pathogen');
  // A data file or an SVG file: both are imported by a name alone.
  const format = importFormatOf(fileName);
  if (form === 'default') {
    if (isModulePath) return defaultImportError(name ?? 'name', written);
    if (format !== null) return null;
    return fileName.includes('.')
      ? importNotImportableError(written, importableExtensionGroups())
      : importDataNoExtensionError(written);
  }
  if (isModulePath) return null;
  if (format !== null) {
    const suggested = form === 'namespace' && name ? name : suggestedDataName(written);
    return format === 'svg' ? svgNeedsNameError(written, suggested) : dataNeedsNameError(written, suggested);
  }
  return fileName.includes('.')
    ? importNotImportableError(written, importableExtensionGroups())
    : importNoExtensionError(written);
}

/** An imported file, read and ready to compile. */
export interface ModuleFile {
  /** Project path: `/parts/gears.pathogen`. */
  path: string;
  source: string;
  /** Its imports, each with the project path it names. */
  imports: (PlannedImport & { path: string })[];
  /**
   * The imports by which the compile first reached this file, nearest first,
   * ending in the compiled file: an error in its own code is reported with
   * these `imported from` lines.
   */
  importedFrom: ImportSite[];
}

/** One step of the chain that led to a file: the import that names it. */
export interface ImportSite {
  /** Project path of the file the import is written in. */
  file: string;
  line: number;
  column: number;
}

export interface ModuleLoadError {
  message: string;
  /** Where the mistake is: the file and the position of the import's path. */
  file: string;
  line: number;
  column: number;
  /**
   * The message is about the whole line, so it names no column (a CSV row
   * with too many cells, a header's mistake): `data/cities.csv line 14: …`.
   * `column` is 1 then, for an editor to place it.
   */
  wholeLine?: boolean;
  /**
   * The message is about the whole file, so it names no place in it, and reads
   * on from the file's name: `art/plate.svg isn't an SVG file: …`. `line` and
   * `column` are 1 then, for an editor to place it.
   */
  wholeFile?: boolean;
  /**
   * A whole file's message that doesn't read on from its name, so a colon comes
   * between: `data/gears.yaml: its aliases add more than 1,000,000 values. …`.
   */
  standsAlone?: boolean;
  /**
   * The imports that led to `file`, nearest first and ending in the compiled
   * file. Empty when the mistake is in the compiled file itself.
   */
  importedFrom: ImportSite[];
  /**
   * A mistake in a format kept in a module: each `with <name>` that uses the
   * format, by file and offsets, and the name as written (`partsFormat`,
   * `formats.partsFormat`), so an editor holding a newer text can tell the
   * offsets no longer point at it. The editors underline the name there too
   * (docs/data-import.md "In the editor"); the CLI prints the error once.
   */
  formatUses?: { file: string; from: number; to: number; text: string }[];
}

/** A data file the program imports (docs/data-import.md), read and ready. */
export interface DataFile {
  /** Project path: `/data/gears.json`. */
  path: string;
  /**
   * The key the graph keeps it under: its path, or read with hints, its path
   * and their key (hintsFor), since other hints make a value of its own.
   */
  key: string;
  /** How it's read: by its extension. An SVG file travels here too (docs/svg-import.md), as `svg`. */
  format: ImportFormat;
  /** A CSV or TSV file's hints, its defaults filled in: how it was read, so a posted graph reads it the same way. */
  hints?: FullHints;
  /** When the hints come from a format in a module: its name and module, for a mistake's advice. */
  where?: { format: string; module: string };
  /** A CSV or TSV file's columns as read: declared or read from the cells, those left out, and why a column is text. */
  table?: CsvTable;
  /** Its text, byte-order mark dropped. */
  text: string;
  /**
   * Its value as Pathogen values, read once. Fixed: the compile makes every
   * change to it an error, so one value can serve every compile that reads
   * the same text (docs/data-import.md "What you import is fixed"). An SVG
   * file's is its document, which has nothing a program can change.
   */
  value: DataValue | SvgDocumentValue;
  /**
   * An SVG file's summary for the editors (src/svg-file/summary.ts), when a
   * host hands one in: a page whose worker read the file has the summary and
   * not the document. Absent where the document is here: the editors work it
   * out from that (`svgSummaryOf`).
   */
  svg?: SvgFileSummary;
  /** The imports by which the compile first reached it, nearest first, ending in the compiled file. */
  importedFrom: ImportSite[];
  /** The name the first import gave it, which messages about changing it use. */
  name: string;
  /**
   * A YAML file this thread left unread, past `readYamlUpTo`: its size in
   * bytes, which hover gives. It has no value; the editors offer none of its
   * keys, and a compile elsewhere reads it.
   */
  notRead?: { bytes: number };
}

export interface ModuleGraph {
  /** Project path of the compiled file (`/main.pathogen`; `/<inline>` for -e). */
  entry: string;
  /** Every module the program imports, directly or not, by project path. Not the entry, not data files. */
  files: Map<string, ModuleFile>;
  /** The imported modules in the order they run: each after everything it imports. */
  order: string[];
  /**
   * Every data file the program imports, directly or through modules, by data
   * key (DataFile.key: its path, unless hints make it a reading of its own).
   * Kept apart from `files`: they hold no Pathogen. Absent in a graph built
   * before data imports, which is one with none.
   */
  data?: Map<string, DataFile>;
  /**
   * Which data key each data import reads, by the file it's written in, then
   * by where its statement starts (PlannedImport.statementFrom, the AST's
   * `loc.offset`). The evaluator looks an import up here; without an entry
   * an import's key is its path.
   */
  dataKeys?: Map<string, Map<number, string>>;
  /**
   * Log lines the loader writes for the imports it read (docs/data-import.md):
   * a CSV file's types read from its cells, as a declaration to paste, and
   * the columns a declaration leaves out. Every compile adds them to its logs
   * at the import's line; they're never warnings.
   */
  notes?: LoadNote[];
  /**
   * For the editors: the text of a data file whose import's hints have a
   * mistake, so it has no reading in `data`, by path. Completion after
   * `columns: ` in a clause still being typed reads its columns from it. Never
   * posted to the playground's worker (graphForMessage).
   */
  dataTexts?: Map<string, string>;
}

/** A log line the loader writes: the file and line of the import it's about. */
export interface LoadNote {
  file: string;
  line: number;
  text: string;
}

/** A CSV or TSV file's columns, as readCsv found them (src/data/csv-reader.ts). */
export type CsvTable = Pick<
  Extract<CsvReadResult, { ok: true }>,
  'columns' | 'declared' | 'leftOut' | 'keptAsText' | 'advice'
>;

export interface ResolveModulesResult {
  graph: ModuleGraph;
  /** Every path, read and cycle mistake found, in the order they were met. */
  errors: ModuleLoadError[];
  /**
   * The project paths of the files it tried to read and couldn't (missing,
   * not text, not a module, too large, a JSON mistake): a change to one of
   * them may fix the program, so an editor checks it again then.
   */
  unread: string[];
}

export interface ResolveModulesOptions {
  host: ProjectFileHost;
  /** Project path of the compiled file. Its `./` paths start in its folder. */
  entry: string;
  /**
   * The largest data file to read, in bytes (DEFAULT_MAX_DATA_BYTES unless
   * raised: `--max-data-size`, VS Code's `pathogen.maxDataSize`).
   */
  maxDataBytes?: number;
  /**
   * With this, an SVG file isn't read on this thread: its entry holds its
   * text and the summary this gives for it (none while it isn't known yet),
   * never a document. For a page whose worker reads the file (the playground:
   * note 118, decisions 6 and 7): the editors there read the summary, and a
   * mistake inside the file is the worker's compile's to find. Every check
   * that needs no reading (the path, the size, UTF-8, no hints) still runs.
   */
  svgSummaryOf?: (path: string, text: string) => SvgFileSummary | undefined;
  /**
   * With this, a YAML file larger than this many bytes isn't read: its entry
   * holds its text and `notRead`, never a value. For the playground's page,
   * whose editors would stall reading a large one (docs/data-import.md "In the
   * editor"; PAGE_YAML_READ_LIMIT); its compile reads the file in the worker.
   * Every check before the reading still runs (the path, the size, UTF-8,
   * hints); a mistake inside the file is the compile's to find, which places
   * it on the import.
   */
  readYamlUpTo?: number;
}

/** A data file can be up to 50 MB on disk unless raised (docs/data-import.md, docs/cli.md "Data files"). */
export const DEFAULT_MAX_DATA_BYTES = 50 * 1024 * 1024;

/**
 * Data files read recently, by project and path, with the text each was read
 * from: an editor resolves imports on every keystroke, and a data file that
 * hasn't changed is the same text (note 76, decision 7). A hit hands back the
 * same value, which is safe because data values are fixed.
 *
 * Kept to about DATA_CACHE_HEAP bytes of values, the least recently used
 * going first; the file just read always stays. A value takes about six times
 * its text in memory (note 77: 57 MB of records took 360 MB), more for many
 * tiny objects, so the budget counts VALUE_PER_CHAR bytes for each character.
 */
const dataCache = new Map<string, { text: string; result: DataReadResult; perChar: number }>();
const DATA_CACHE_HEAP = 512 * 1024 * 1024;
// A CSV row is a Map per short line: 3b's memory gate (note 93) measured 12.6
// bytes a character for 2.3 million 23-byte rows with types read from the
// cells (8.0 with declared columns), so the budget counts 16.
// An SVG file's tree holds 1.2 times its text for a drawing and 6.5 times at
// the worst (note 120); the budget counts 8, as for JSON. A YAML file's value
// keeps what the same value read from JSON keeps (note 136): 8.
const VALUE_PER_CHAR: Readonly<Record<ImportFormat, number>> = { json: 8, yaml: 8, csv: 16, tsv: 16, svg: 8 };

/** A data file read: its value (and a CSV or TSV file's columns), or its one mistake. */
export type DataReadResult =
  | { ok: true; value: DataValue | SvgDocumentValue; table?: CsvTable }
  | {
      ok: false;
      message: string;
      line: number;
      column: number;
      offset: number;
      wholeLine?: boolean;
      /** The mistake is the whole file's and names no place (ModuleLoadError.wholeFile). */
      wholeFile?: boolean;
      /** A whole file's message written after its name and a colon (ModuleLoadError.standsAlone). */
      standsAlone?: boolean;
    };

/** How to read a data file: its format, and for a CSV or TSV file its hints and the names its advice uses. */
export interface DataReadHow {
  format: ImportFormat;
  hints?: FullHints;
  fileName?: string;
  where?: { format: string; module: string };
  /** An SVG file's project path, which its values and messages carry. */
  path?: string;
}

/** Read a data file's text as its format says (docs/data-import.md "File types"), or an SVG file's (docs/svg-import.md). */
export function readDataFile(text: string, how: DataReadHow): DataReadResult {
  if (how.format === 'json') return readJson(text);
  if (how.format === 'yaml') {
    // YAML's one whole-file message, `its aliases add …`, follows the file's name and a colon.
    const read = readYaml(text);
    return read.ok || !read.wholeFile ? read : { ...read, standsAlone: true };
  }
  if (how.format === 'svg') {
    const read = readSvgFile(text, how.path ?? `/${how.fileName ?? 'file.svg'}`);
    if (read.ok) return read;
    // A mistake with a line and no column is the line's; one with neither is the file's.
    return {
      ok: false,
      message: read.message,
      line: read.line ?? 1,
      column: read.column ?? 1,
      offset: 0,
      ...(read.line !== undefined && read.column === undefined ? { wholeLine: true } : {}),
      ...(read.line === undefined ? { wholeFile: true } : {}),
    };
  }
  const read = readCsv(text, how.hints ?? hintsFor({}, how.format).hints, {
    fileName: how.fileName ?? `data.${how.format}`,
    format: how.format,
    ...(how.where ? { where: how.where } : {}),
  });
  if (!read.ok) return read;
  const { value, columns, declared, leftOut, keptAsText, advice } = read;
  return { ok: true, value, table: { columns, declared, leftOut, keptAsText, advice } };
}

/**
 * Read a data file through the cache. `key` names the project, the path and,
 * for a CSV or TSV file, how it's read (format and hints), so one file read
 * with two sets of hints is two entries.
 */
function readDataText(key: string, text: string, how: DataReadHow): DataReadResult {
  const hit = dataCache.get(key);
  dataCache.delete(key);
  if (hit?.text === text) {
    dataCache.set(key, hit);
    return hit.result;
  }
  const result = readDataFile(text, how);
  const perChar = VALUE_PER_CHAR[how.format];
  dataCache.set(key, { text, result, perChar });
  let total = 0;
  for (const entry of dataCache.values()) total += entry.text.length * entry.perChar;
  for (const [older, entry] of dataCache) {
    if (total <= DATA_CACHE_HEAP || older === key) break;
    dataCache.delete(older);
    total -= entry.text.length * entry.perChar;
  }
  return result;
}

/**
 * The cache's key for a data file read one way: project, path, format and
 * hints, and a format's name and module, which a mistake's advice names.
 */
function dataCacheKey(
  projectLabel: string,
  path: string,
  format: ImportFormat,
  hintsKey: string,
  where?: { format: string; module: string },
): string {
  // A JSON, YAML or SVG file is read one way only.
  if (!takesHints(format)) return `${projectLabel}\0${path}`;
  const named = where ? `\0${where.format}\0${where.module}` : '';
  return `${projectLabel}\0${path}\0${format}\0${hintsKey}${named}`;
}

/** Why a data file couldn't be read: the host's answer, too large, or not UTF-8. */
type DataReadFailure = Exclude<HostReadResult, { ok: true }> | 'not-text' | { tooLarge: number };

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/** A file's text: the host's own when it holds one (a workspace in memory), else its bytes decoded; null when they aren't UTF-8. */
function textOf(read: { bytes: Uint8Array; text?: string }): string | null {
  if (read.text === undefined) return decodeText(read.bytes);
  return read.text.startsWith(BYTE_ORDER_MARK) ? read.text.slice(1) : read.text;
}

/**
 * A file's size to compare with `max`. A text the host holds counts only when
 * it could pass `max` (UTF-8 takes at most 3 bytes a UTF-16 unit); short of
 * that its length is enough to know it doesn't.
 */
function sizeAgainst(read: { bytes: Uint8Array; text?: string }, max: number): number {
  if (read.text !== undefined && read.text.length * 3 <= max) return read.text.length;
  return read.bytes.length;
}

/** Decode a file's bytes as UTF-8 text, or null when they aren't. */
function decodeText(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return text.startsWith('﻿') ? text.slice(1) : text;
  } catch {
    return null;
  }
}

/**
 * Read every file the program imports, following imports in imported files,
 * and report each mistake at the import that makes it. A file is read once
 * however many files import it; a file that can't be read is an error at
 * every import that names it, so each importing file shows its own. A cycle
 * is reported once, at the import that closes it, naming every file on the
 * way round.
 */
export async function resolveModules(
  entrySource: string,
  options: ResolveModulesOptions,
): Promise<ResolveModulesResult> {
  const { graph, errors, unread } = await walkImports(entrySource, options, true);
  // Read, every data file holds its value. (An SVG file left to a worker, `svgSummaryOf`, holds
  // none: the editors read its summary, and a compile on this thread says it wasn't loaded.)
  return { graph: { ...graph, data: graph.data as Map<string, DataFile> }, errors, unread };
}

/** resolveModules' result without the data files read: each one's text and how it would be read, as a message carries it. */
export interface ResolveModulesWithoutReadingDataResult {
  graph: ModuleGraphMessage & { data: Map<string, DataFileMessage> };
  /** Every mistake resolveModules finds but one inside a data file (its JSON, a CSV row). */
  errors: ModuleLoadError[];
  unread: string[];
}

/**
 * resolveModules, with every path, size, UTF-8 and hint check, but no data
 * file read as data: each is kept as its text and how it would be read, the
 * shape graphForMessage posts. For a thread that mustn't stall on a large
 * data file (the playground's main thread, phase 3b step 6): its graph names
 * every file the program reads, for fonts and for what a drawing depends on,
 * and its errors are all but a mistake inside a data file. It writes no log
 * lines, which need the file read.
 */
export async function resolveModulesWithoutReadingData(
  entrySource: string,
  options: ResolveModulesOptions,
): Promise<ResolveModulesWithoutReadingDataResult> {
  const { graph, errors, unread } = await walkImports(entrySource, options, false);
  return { graph: { ...graph, data: graph.data as Map<string, DataFileMessage> }, errors, unread };
}

/** The walk behind both: with `readData`, each data file is read once per way of reading it. */
async function walkImports(
  entrySource: string,
  options: ResolveModulesOptions,
  readData: boolean,
): Promise<{ graph: ModuleGraphMessage; errors: ModuleLoadError[]; unread: string[] }> {
  const { host, entry } = options;
  const files = new Map<string, ModuleFile>();
  const order: string[] = [];
  const errors: ModuleLoadError[] = [];
  // Why a path couldn't be read, kept so every import of it gets its own
  // message (worded as that import writes the path) without reading it again.
  const failed = new Map<string, Exclude<HostReadResult, { ok: true }> | 'not-text' | 'not-module'>();
  // Each cycle once. Keyed by the files in it, so two cycles through the same
  // files in different orders count as one: fixing either breaks both.
  const reportedCycles = new Set<string>();

  const readFailure = (
    written: string,
    why: Exclude<HostReadResult, { ok: true }> | 'not-text' | 'not-module',
  ): string => {
    if (why === 'not-text') return importUnreadableError(written, 'it is not UTF-8 text');
    if (why === 'not-module') return notAModuleError(written);
    if (why.code === 'escapes-root') return importLeavesProjectError(written, host.projectLabel);
    if (why.code === 'case-mismatch') return importCaseMismatchError(written, respell(written, why.actual));
    if (why.code === 'not-found') return importNotFoundError(written, why.osPath);
    if (why.code === 'folder') return importFolderError(written);
    // Only a data file's read has a size limit; kept for completeness.
    if (why.code === 'too-large') return importUnreadableError(written, `it is ${megabytes(why.size)}`);
    return importUnreadableError(written, why.detail);
  };

  const maxDataBytes = options.maxDataBytes ?? DEFAULT_MAX_DATA_BYTES;
  // Without readData, each entry is a DataFileMessage: no value, no table.
  const data = new Map<string, DataFile | DataFileMessage>();
  const dataKeys = new Map<string, Map<number, string>>();
  // Why a data file couldn't be read, by path, as `failed` is for modules.
  const failedData = new Map<string, DataReadFailure>();
  // A mistake in a file as read one way (a JSON mistake; a CSV mistake with
  // these hints): an error in the file itself, so once is enough. By data
  // key, with its path: other hints may read the same file without one.
  const failedParse = new Map<string, string>();
  // A format in a module, read once however many imports use it (by module
  // path and export name): its hints, or null when its mistakes were reported.
  const formats = new Map<string, ResolvedHints | null>();
  // A format's mistakes, reported once at their line in its module (by format,
  // and for a mistake only a file's defaults reveal, by format and extension):
  // each import that uses the format is added to them, for the editors.
  const formatErrors = new Map<string, ModuleLoadError[]>();
  const usedBy = (
    reported: readonly ModuleLoadError[],
    from: string,
    hints: { nameFrom: number; nameTo: number; name: string; member?: string },
  ): void => {
    const text = hints.member ? `${hints.name}.${hints.member}` : hints.name;
    for (const error of reported) {
      error.formatUses ??= [];
      if (!error.formatUses.some((use) => use.file === from && use.from === hints.nameFrom)) {
        error.formatUses.push({ file: from, from: hints.nameFrom, to: hints.nameTo, text });
      }
    }
  };
  // The text of a file whose import's hints don't read yet, for the editors'
  // completion after `columns: ` (ModuleGraph.dataTexts). Read quietly: the
  // import's own mistake is what's reported.
  const dataTexts = new Map<string, string>();
  const keepText = async (path: string): Promise<void> => {
    if (dataTexts.has(path) || failedData.has(path)) return;
    const read = await host.readFile(path, { maxBytes: maxDataBytes });
    if (!read.ok || sizeAgainst(read, maxDataBytes) > maxDataBytes) return;
    const text = textOf(read);
    if (text !== null) dataTexts.set(path, text);
  };
  // The log lines the imports write (LoadNote), one per import.
  const notes: LoadNote[] = [];
  const dataFailure = (written: string, why: DataReadFailure, format: ImportFormat): string => {
    const what = format === 'svg' ? 'an SVG file' : 'a data file';
    if (why === 'not-text') return dataNotTextError(written, format);
    if ('tooLarge' in why) return dataTooLargeError(written, why.tooLarge, maxDataBytes, what);
    if (why.code === 'too-large') return dataTooLargeError(written, why.size, maxDataBytes, what);
    return readFailure(written, why);
  };

  const errorAt = (
    message: string,
    file: string,
    at: { line: number; column: number },
    importedFrom: ImportSite[],
  ): void => {
    errors.push({ message, file, line: at.line, column: at.column, importedFrom });
  };

  /** A mistake at an offset in a file whose text we have, traced through `chain`. */
  const errorAtOffset = (
    message: string,
    file: string,
    source: string,
    offset: number,
    importedFrom: ImportSite[],
  ): void => {
    errors.push({ message, file, ...lineColumnOf(source, offset), importedFrom });
  };

  /**
   * The hints a format in a module holds (docs/data-import.md "A format in a
   * module"), read from the module's syntax tree, never run. The name after
   * `with` is one an import in the same file brings in: with braces (under
   * its own name or another) or through `* as`. A mistake in the format is
   * reported once, at its line in the module, however many imports use it.
   */
  const resolveFormat = (
    from: string,
    fromSource: string,
    hints: Extract<PlannedHints, { kind: 'format' }>,
    siblings: readonly PlannedImport[],
    chain: ImportSite[],
  ): ResolvedHints | null => {
    const written = hints.member ? `${hints.name}.${hints.member}` : hints.name;
    const binding = siblings.find((s) =>
      hints.member
        ? s.form === 'namespace' && s.name === hints.name
        : s.form === 'named' && s.specifiers?.some((spec) => spec.local === hints.name),
    );
    if (!binding) {
      errorAtOffset(formatNotImportedError(hints.name, hints.member), from, fromSource, hints.nameFrom, chain);
      return null;
    }
    const exportName = hints.member ?? binding.specifiers?.find((spec) => spec.local === hints.name)?.imported ?? '';
    const resolvedPath = resolveProjectPath(binding.written, from);
    const module = resolvedPath.ok ? files.get(resolvedPath.path) : undefined;
    // The module's own import reported why it couldn't load.
    if (!module) return null;
    const formatKey = `${module.path}\0${exportName}`;
    // Read once; its advice names it as this import does (`partsFormat`, `formats.partsFormat`).
    const where = { format: written, module: fileLabel(module.path) };
    const known = formats.get(formatKey);
    if (known !== undefined) {
      if (known === null) usedBy(formatErrors.get(formatKey) ?? [], from, hints);
      return known && { ...known, where };
    }
    const before = errors.length;
    const fail = (): null => {
      formats.set(formatKey, null);
      // Its mistakes in the module, which each import using it shows on its name.
      const inModule = errors.slice(before).filter((error) => error.file === module.path);
      formatErrors.set(formatKey, inModule);
      usedBy(inModule, from, hints);
      return null;
    };
    const tree = lezerParser.parse(module.source);
    const found = formatObjectOf(tree, module.source, exportName);
    if (!found) {
      const exports = exportNamesOf(tree, module.source);
      if (exports.includes(exportName)) {
        // A fn or an enum: not an object of hints.
        const at = exportStatementOf(tree, module.source, exportName) ?? 0;
        errorAtOffset(formatNotWrittenOutError(exportName), module.path, module.source, at, module.importedFrom);
      } else {
        errorAtOffset(
          noExportError(fileLabel(module.path), exportName, exports),
          from,
          fromSource,
          hints.nameFrom,
          chain,
        );
      }
      return fail();
    }
    if ('mistake' in found) {
      errorAtOffset(found.mistake.message, module.path, module.source, found.mistake.from, module.importedFrom);
      return fail();
    }
    const reading = readHints(found.object, module.source);
    if (reading.mistakes.length > 0) {
      for (const m of reading.mistakes) {
        errorAtOffset(m.message, module.path, module.source, m.from, module.importedFrom);
      }
      return fail();
    }
    const resolved: ResolvedHints = {
      hints: reading.hints,
      valueRanges: reading.valueRanges,
      file: module.path,
      source: module.source,
      chain: module.importedFrom,
      formatKey,
      where,
    };
    formats.set(formatKey, resolved);
    return resolved;
  };

  /**
   * Read a data file at the project path an import names (docs/data-import.md),
   * once for each way it's read: a JSON file one way, a CSV or TSV file once
   * for each set of hints. Reading can fail at the import (its hints, too
   * large, not UTF-8, the path's own mistakes) or in the file (a mistake at
   * its line, traced back through the imports that led there). Records which
   * data key the import reads, for the evaluator.
   */
  const visitData = async (
    from: string,
    fromSource: string,
    planned: PlannedImport,
    path: string,
    chain: ImportSite[],
    siblings: readonly PlannedImport[],
  ): Promise<string | null> => {
    const format = importFormatOf(path) ?? 'json';
    let full: FullHints | undefined;
    let hintsKey = '';
    let where: { format: string; module: string } | undefined;
    if (!takesHints(format)) {
      // None takes hints: there is one way to read each.
      if (planned.hints) {
        const name = formatNameOf(planned.hints);
        const message =
          format === 'svg'
            ? hintsOnSvgError(name)
            : format === 'yaml'
              ? hintsOnYamlError(name)
              : hintsOnJsonError(name);
        errorAtOffset(message, from, fromSource, planned.hints.withFrom, chain);
        return null;
      }
    } else {
      let resolved: ResolvedHints | null = { hints: {}, valueRanges: {}, file: from, source: fromSource, chain };
      if (planned.hints?.kind === 'object') {
        const { reading } = planned.hints;
        for (const m of reading.mistakes) errorAtOffset(m.message, from, fromSource, m.from, chain);
        if (reading.mistakes.length > 0) {
          await keepText(path);
          return null;
        }
        resolved = { hints: reading.hints, valueRanges: reading.valueRanges, file: from, source: fromSource, chain };
      } else if (planned.hints?.kind === 'format') {
        resolved = resolveFormat(from, fromSource, planned.hints, siblings, chain);
      }
      if (!resolved) return null;
      const filled = hintsFor(resolved.hints, format);
      if (filled.mistake) {
        // Only the file's defaults make it a mistake (decimal "," in a .csv): at
        // the hint, where it's written; a format's once, for each extension.
        const once = resolved.formatKey ? `${resolved.formatKey}\0${format}` : undefined;
        const range = filled.mistakeAt ? resolved.valueRanges[filled.mistakeAt] : undefined;
        if (!once || !formatErrors.has(once)) {
          const before = errors.length;
          errorAtOffset(filled.mistake, resolved.file, resolved.source, range?.from ?? 0, resolved.chain);
          if (once) formatErrors.set(once, errors.slice(before));
        }
        if (once && planned.hints?.kind === 'format') usedBy(formatErrors.get(once) ?? [], from, planned.hints);
        if (!once) await keepText(path);
        return null;
      }
      full = filled.hints;
      hintsKey = filled.key;
      where = resolved.where;
    }
    const key = hintsKey ? `${path}\0${hintsKey}` : path;
    let keys = dataKeys.get(from);
    if (!keys) dataKeys.set(from, (keys = new Map()));
    keys.set(planned.statementFrom, key);

    // A CSV import's log lines (docs/data-import.md), for each import, however
    // many share the reading: the types read from its cells, as a declaration
    // to paste where this import's hints are, or the columns it leaves out.
    const noteFor = (file: DataFile | DataFileMessage): void => {
      // A file not read (readData off) has no table: its notes are the reading thread's.
      if (!('table' in file) || !file.table) return;
      const table = file.table;
      const label = fileLabel(path);
      let text: string | null = null;
      if (table.declared) {
        if (table.leftOut.length > 0) text = csvLeftOutNote(label, table.leftOut, where?.format);
      } else if (
        typeof file.value === 'object' &&
        file.value !== null &&
        file.value.type === 'ArrayValue' &&
        file.value.elements.length > 0
      ) {
        // No rows (an empty file, or only a header): no types were read. Hints
        // from a format always have `where` (resolveFormat sets it).
        const at = planned.hints?.kind === 'format' && where ? where : planned.hints ? 'inside-with' : 'after-path';
        text = csvTypesReadNote(label, table.columns, at);
      }
      if (text !== null) notes.push({ file: from, line: planned.line, text });
    };

    const known = data.get(key);
    if (known) {
      noteFor(known);
      return key;
    }
    if (failedParse.has(key)) return null;
    const earlier = failedData.get(path);
    if (earlier !== undefined) {
      errorAt(dataFailure(planned.written, earlier, format), from, planned, chain);
      return null;
    }
    const fail = (why: DataReadFailure): null => {
      failedData.set(path, why);
      errorAt(dataFailure(planned.written, why, format), from, planned, chain);
      return null;
    };
    const read = await host.readFile(path, { maxBytes: maxDataBytes });
    if (!read.ok) return fail(read);
    const size = sizeAgainst(read, maxDataBytes);
    if (size > maxDataBytes) return fail({ tooLarge: size });
    const text = textOf(read);
    if (text === null) return fail('not-text');
    const importedFrom: ImportSite[] = [{ file: from, line: planned.line, column: planned.column }, ...chain];
    const name = planned.name ?? suggestedDataName(planned.written);
    // Not read here: no data file (the walk without data), an SVG file a worker reads, or a
    // YAML file too large for this thread (its size counted only near the limit).
    const svgElsewhere = format === 'svg' && options.svgSummaryOf !== undefined;
    const yamlLimit = format === 'yaml' && readData ? options.readYamlUpTo : undefined;
    const yamlBytes =
      yamlLimit === undefined || text.length * 3 <= yamlLimit
        ? 0
        : read.text === undefined
          ? read.bytes.length
          : utf8Length(text);
    const notRead = yamlLimit !== undefined && yamlBytes > yamlLimit ? { bytes: yamlBytes } : undefined;
    if (!readData || svgElsewhere || notRead) {
      const svg = svgElsewhere ? options.svgSummaryOf!(path, text) : undefined;
      data.set(key, {
        path,
        key,
        format,
        ...(full ? { hints: full } : {}),
        ...(where ? { where } : {}),
        text,
        ...(svg ? { svg } : {}),
        importedFrom,
        name,
        ...(notRead ? { notRead } : {}),
      });
      return key;
    }
    // By project too: one language server can hold several projects with the same paths.
    const how: DataReadHow = {
      format,
      ...(full ? { hints: full } : {}),
      fileName: path.slice(path.lastIndexOf('/') + 1),
      ...(where ? { where } : {}),
      ...(format === 'svg' ? { path } : {}),
    };
    const parsed = readDataText(dataCacheKey(host.projectLabel, path, format, hintsKey, where), text, how);
    if (!parsed.ok) {
      failedParse.set(key, path);
      errors.push({
        message: parsed.message,
        file: path,
        line: parsed.line,
        column: parsed.column,
        ...(parsed.wholeLine ? { wholeLine: true } : {}),
        ...(parsed.wholeFile ? { wholeFile: true } : {}),
        ...(parsed.standsAlone ? { standsAlone: true } : {}),
        importedFrom,
      });
      return null;
    }
    const file: DataFile = {
      path,
      key,
      format,
      ...(full ? { hints: full } : {}),
      ...(where ? { where } : {}),
      ...(parsed.table ? { table: parsed.table } : {}),
      text,
      value: parsed.value,
      importedFrom,
      name,
    };
    data.set(key, file);
    noteFor(file);
    return key;
  };

  /**
   * Read one import's file (once) and everything it imports. `stack` is the
   * chain of files being read, entry first, to catch cycles; `chain` is the
   * import sites that led to `from`, nearest first, for messages.
   */
  const visit = async (
    from: string,
    fromSource: string,
    planned: PlannedImport,
    siblings: readonly PlannedImport[],
    stack: string[],
    chain: ImportSite[],
  ): Promise<string | null> => {
    const mistake = importPathMistake(planned.written, planned.form, planned.name);
    if (mistake) {
      errorAt(mistake, from, planned, chain);
      return null;
    }
    const resolved = resolveProjectPath(planned.written, from);
    if (!resolved.ok) {
      errorAt(importLeavesProjectError(planned.written, host.projectLabel), from, planned, chain);
      return null;
    }
    const path = resolved.path;
    // A data file imports nothing, so it can't be part of a cycle.
    if (planned.form === 'default') return visitData(from, fromSource, planned, path, chain, siblings);
    // Hints are a data file's: the module still loads, so its own mistakes show too.
    if (planned.hints) {
      errorAtOffset(hintsOnModuleError(formatNameOf(planned.hints)), from, fromSource, planned.hints.withFrom, chain);
    }
    const cycleAt = stack.indexOf(path);
    if (cycleAt !== -1) {
      const cycle = [...stack.slice(cycleAt), path];
      const key = cycle.slice(0, -1).sort().join('\n');
      if (!reportedCycles.has(key)) {
        reportedCycles.add(key);
        errorAt(importCycleError(cycle), from, planned, chain);
      }
      return null;
    }
    if (files.has(path)) return path;
    const earlier = failed.get(path);
    if (earlier) {
      errorAt(readFailure(planned.written, earlier), from, planned, chain);
      return null;
    }

    const read = await host.readFile(path);
    if (!read.ok) {
      failed.set(path, read);
      errorAt(readFailure(planned.written, read), from, planned, chain);
      return null;
    }
    const source = textOf(read);
    if (source === null) {
      failed.set(path, 'not-text');
      errorAt(readFailure(planned.written, 'not-text'), from, planned, chain);
      return null;
    }
    // Only a module can be imported: a program's drawing has nowhere to go.
    if (!isModuleSource(source)) {
      failed.set(path, 'not-module');
      errorAt(readFailure(planned.written, 'not-module'), from, planned, chain);
      return null;
    }

    const site: ImportSite = { file: from, line: planned.line, column: planned.column };
    const file: ModuleFile = { path, source, imports: [], importedFrom: [site, ...chain] };
    files.set(path, file);
    for (const [inner, innerPath] of await visitAll(path, source, [...stack, path], file.importedFrom)) {
      if (innerPath) file.imports.push({ ...inner, path: innerPath });
    }
    order.push(path);
    return path;
  };

  /**
   * Every import of one file, in order, except that a data import naming a
   * format waits for the file's other imports: the module the format comes
   * from may be imported after it (docs/data-import.md "A format in a
   * module": "Its import can be anywhere among the imports").
   */
  const visitAll = async (
    from: string,
    source: string,
    stack: string[],
    chain: ImportSite[],
  ): Promise<[PlannedImport, string | null][]> => {
    const planned = planImports(source);
    const results = new Map<PlannedImport, string | null>();
    const usesFormat = (p: PlannedImport): boolean => p.form === 'default' && p.hints?.kind === 'format';
    for (const p of planned) if (!usesFormat(p)) results.set(p, await visit(from, source, p, planned, stack, chain));
    for (const p of planned) if (usesFormat(p)) results.set(p, await visit(from, source, p, planned, stack, chain));
    return planned.map((p) => [p, results.get(p) ?? null]);
  };

  await visitAll(entry, entrySource, [entry], []);
  // In each file's line order (an import using a format is read last), files
  // in the order their first note was written.
  const fileOrder = new Map<string, number>();
  for (const note of notes) if (!fileOrder.has(note.file)) fileOrder.set(note.file, fileOrder.size);
  notes.sort((a, b) => (fileOrder.get(a.file) ?? 0) - (fileOrder.get(b.file) ?? 0) || a.line - b.line);
  return {
    graph: {
      entry,
      files,
      order,
      data,
      dataKeys,
      ...(notes.length > 0 ? { notes } : {}),
      ...(dataTexts.size > 0 ? { dataTexts } : {}),
    },
    errors,
    unread: [...new Set([...failed.keys(), ...failedData.keys(), ...failedParse.values()])],
  };
}

/** Hints as the loader found them: where they're written, and from a format, which one. */
interface ResolvedHints {
  hints: Hints;
  valueRanges: HintsReading['valueRanges'];
  /** The file the hints are written in, its text, and the imports that led to it. */
  file: string;
  source: string;
  chain: ImportSite[];
  /** A format's module path and export name; absent for hints written in the import. */
  formatKey?: string;
  where?: { format: string; module: string };
}

/** The format's name in a message: `partsFormat`, or `formats.partsFormat`; absent for `with { … }`. */
function formatNameOf(hints: PlannedHints): string | undefined {
  if (hints.kind !== 'format') return undefined;
  return hints.member ? `${hints.name}.${hints.member}` : hints.name;
}

/** The names a module exports, from its syntax tree: `export const`, `fn` and `enum`. */
function exportNamesOf(tree: Tree, source: string): string[] {
  const names: string[] = [];
  for (let statement = tree.topNode.firstChild; statement; statement = statement.nextSibling) {
    if (statement.name !== 'ExportDeclaration') continue;
    const declaration = statement.firstChild?.nextSibling;
    const name = declaration?.getChild('VariableName');
    if (name) names.push(source.slice(name.from, name.to));
  }
  return names;
}

/** Where `export … <name>` starts in a module, for a mistake about it. */
function exportStatementOf(tree: Tree, source: string, name: string): number | null {
  for (let statement = tree.topNode.firstChild; statement; statement = statement.nextSibling) {
    if (statement.name !== 'ExportDeclaration') continue;
    const declared = statement.firstChild?.nextSibling?.getChild('VariableName');
    if (declared && source.slice(declared.from, declared.to) === name) return declared.from;
  }
  return null;
}

/**
 * The data file an import reads (docs/data-import.md "Hints"), for the
 * editors: by the file it's written in and where its statement starts
 * (`dataKeys`). Where that finds no reading of the path (a graph built from
 * an earlier text of the file), the path's only reading; a file read two ways
 * isn't guessed at. The evaluator applies the same rule from its own maps
 * (EvaluationState.dataOnlyKey).
 */
export function dataFileOf(
  graph: Pick<ModuleGraph, 'data' | 'dataKeys'>,
  file: string,
  statementFrom: number | undefined,
  path: string,
): DataFile | undefined {
  // A graph made before 3b: an import's key is its path.
  if (!graph.dataKeys) return graph.data?.get(path);
  const placed = statementFrom === undefined ? undefined : graph.dataKeys.get(file)?.get(statementFrom);
  if (placed !== undefined && isReadingOf(placed, path)) return graph.data?.get(placed);
  let only: DataFile | undefined;
  for (const reading of graph.data?.values() ?? []) {
    if (reading.path !== path) continue;
    if (only) return undefined;
    only = reading;
  }
  return only;
}

/** A data file as a message carries it: its text and how it's read, not its value. */
export type DataFileMessage = Omit<DataFile, 'value' | 'table'>;

/** A ModuleGraph as a message carries it (graphForMessage). */
export interface ModuleGraphMessage extends Omit<ModuleGraph, 'data'> {
  data?: Map<string, DataFileMessage | DataFile>;
}

/**
 * A graph for postMessage: data files as text only (phase 3a step 6). A
 * structured clone would copy each data value, several times its file's
 * size, on every compile; the text is one string, and graphFromMessage reads
 * it again once per text.
 */
export function graphForMessage(graph: ModuleGraph): ModuleGraphMessage {
  // The editors' texts stay behind: a compile never reads them.
  const { dataTexts: _dataTexts, ...posted } = graph;
  if (!posted.data || posted.data.size === 0) return posted;
  const data = new Map<string, DataFileMessage>();
  for (const [key, file] of posted.data) {
    // An SVG file's summary stays behind too: the reader makes its own from the text.
    const { value: _value, table: _table, svg: _svg, notRead: _notRead, ...asText } = file;
    data.set(key, asText);
  }
  return { ...posted, data };
}

/**
 * A data file's text, for the editors: any reading's, or when its import's
 * hints have a mistake, the text the loader kept for it (dataTexts).
 */
export function dataTextOf(graph: ModuleGraph, path: string): string | undefined {
  for (const file of graph.data?.values() ?? []) if (file.path === path) return file.text;
  return graph.dataTexts?.get(path);
}

/**
 * A data file read for the editors, through the loader's cache: completion
 * after `columns: ` reads it with the clause's other hints, once a text.
 */
export function readDataForEditors(path: string, text: string, how: DataReadHow): DataReadResult {
  const hintsKey = how.hints && takesHints(how.format) ? hintsKeyOf(how.hints, how.format) : '';
  return readDataText(dataCacheKey('editors', path, how.format, hintsKey), text, how);
}

/**
 * A graph a message carried, ready to compile: each data file's text read
 * again, through the loader's cache under `cacheLabel` (the reader's own
 * name for the project), so a text already read gives the same value. A data
 * file whose text doesn't read is left out: the sender's load error says why.
 */
export function graphFromMessage(message: ModuleGraphMessage, cacheLabel: string): ModuleGraph {
  if (!message.data || message.data.size === 0) return message as ModuleGraph;
  const data = new Map<string, DataFile>();
  for (const [key, file] of message.data) {
    if ('value' in file) {
      data.set(key, file);
      continue;
    }
    // Read as the sender read it: its format, and a CSV or TSV file's hints.
    const format = file.format ?? importFormatOf(file.path) ?? 'json';
    const hintsKey = file.hints && takesHints(format) ? hintsKeyOf(file.hints, format) : '';
    const how: DataReadHow = {
      format,
      ...(file.hints ? { hints: file.hints } : {}),
      fileName: file.path.slice(file.path.lastIndexOf('/') + 1),
      ...(file.where ? { where: file.where } : {}),
      ...(format === 'svg' ? { path: file.path } : {}),
    };
    const read = readDataText(dataCacheKey(cacheLabel, file.path, format, hintsKey, file.where), file.text, how);
    if (read.ok) data.set(key, { ...file, format, value: read.value, ...(read.table ? { table: read.table } : {}) });
  }
  return { ...message, data };
}

/**
 * A host whose files read as their open editor buffers, so the language
 * server and the preview see unsaved edits (docs/modules.md "In each tool").
 * The disk read still runs first and decides everything about the path —
 * letter case, links that leave the project, a folder — so a buffer can only
 * stand in for a file that is really there.
 */
export function withOpenDocuments(
  host: ProjectFileHost,
  openText: (path: string) => string | undefined,
): ProjectFileHost {
  return {
    projectLabel: host.projectLabel,
    readFile: async (path, options) => {
      const read = await host.readFile(path, options);
      // A file too large on disk is still a file there: its open buffer, which
      // the loader measures in turn, stands in for it.
      const text = read.ok || read.code === 'too-large' ? openText(path) : undefined;
      return text === undefined ? read : { ok: true, bytes: new TextEncoder().encode(text) };
    },
  };
}

/**
 * A load error as the CLI prints it (docs/modules.md "Errors in other
 * files"): the file and position, then one `imported from` line per import
 * that led there, every file named by its path from the project folder, as
 * run-time errors name them. In the compiled file itself it reads like an
 * `@font` error, `<typed>:line:col: error: …`, with the path as typed.
 */
export function formatModuleLoadError(error: ModuleLoadError, typedEntry: string): string {
  if (error.importedFrom.length === 0) return `${typedEntry}:${error.line}:${error.column}: error: ${error.message}`;
  // A whole line's mistake names no column: `data/cities.csv line 14: …`. A whole
  // file's names no place at all: `art/plate.svg isn't an SVG file: …`.
  const at = error.wholeFile
    ? { wholeFile: true as const, ...(error.standsAlone ? { standsAlone: true } : {}) }
    : { line: error.line, ...(error.wholeLine ? {} : { column: error.column }) };
  return `Error: ${describeInImportedFile(error.file, at, error.message, error.importedFrom)}`;
}

/**
 * A message from an imported file, as the editors and the CLI show it: the
 * file and position, then one `imported from` line per import that led
 * there (docs/modules.md "Errors in other files").
 */
export function describeInImportedFile(
  file: string,
  at: { line?: number; column?: number; wholeFile?: boolean; standsAlone?: boolean },
  message: string,
  importedFrom: readonly ImportSite[],
): string {
  const column = at.column === undefined ? '' : `, col ${at.column}`;
  const position = at.line === undefined ? '' : ` line ${at.line}${column}`;
  const trail = importedFrom.map((site) => `  imported from ${fileLabel(site.file)} line ${site.line}`);
  // A message about the whole file reads on from its name, with no colon between, unless it stands alone.
  const head = at.wholeFile
    ? `${fileLabel(file)}${at.standsAlone ? ':' : ''} ${message}`
    : `${fileLabel(file)}${position}: ${message}`;
  return [head, ...trail].join('\n');
}

/**
 * The imports of a file that isn't saved yet, each as a load error at its
 * path: with no folder to start from, none of them can be read (docs/modules.md
 * "In each tool"). The editors show them as for any import that can't load.
 */
export function unsavedImportErrors(source: string): ModuleLoadError[] {
  return planImports(source).map((planned) => ({
    message: unsavedFileImportError(planned.written),
    file: '/<unsaved>',
    line: planned.line,
    column: planned.column,
    importedFrom: [],
  }));
}
