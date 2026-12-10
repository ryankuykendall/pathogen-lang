/**
 * The words of every import/export error (docs/modules.md "Errors"). One
 * home, shared by the parser's static checks, the AST builder and the
 * evaluator, so the docs, the compiler and the editors can't drift apart;
 * tests/modules-syntax.test.ts pins each one word for word.
 */
import { familyNameInStyle } from './font-family-names';

/**
 * How an error names the file an import points at: the path as written in the
 * import, without a leading `./`, so `"./parts/gears.pathogen"` reads
 * `parts/gears.pathogen`.
 */
export function importedFromLabel(written: string): string {
  return written.replace(/^\.\//, '');
}

export function notTopLevelError(keyword: 'import' | 'export'): string {
  return `${keyword} must be at the top level of the file, not inside a function or block.`;
}

export const IMPORTS_FIRST_MESSAGE =
  "import must come before the file's other statements, @font and define included. Only comments and the module; line may come before it.";

export const EXPORT_PLACEMENT_MESSAGE = 'export goes in front of a const, fn or enum declaration.';

// --- Modules are libraries (docs/modules.md "Exporting") ---

/** `module;` after another statement, or below the top level. */
export const MODULE_FIRST_MESSAGE = "module; must be the file's first statement. Only comments may come before it.";

/** `export` in a file that doesn't start with `module;`. */
export const EXPORT_NEEDS_MODULE_MESSAGE =
  "export only works in a module. Remove export, or add module; at the top of the file to make it a module, which can't draw at its top level.";

/**
 * A module drawing while it loads: a path command, a drawing call (also
 * through a fn it calls), a layer, `apply`, text or `.subscribe(…)`.
 */
export const MODULE_DRAWS_MESSAGE =
  "A module can't draw while it loads. Draw in an exported fn, and call it from the file that imports this one.";

/** `define ViewBox` in a module. */
export const MODULE_VIEWBOX_MESSAGE =
  "A module has no drawing, so it can't define a ViewBox. The program that imports it sets the ViewBox.";

/** Reading `ctx` or `viewbox` while a module loads. */
export function moduleDrawingReadError(name: 'ctx' | 'viewbox'): string {
  return `A module has no drawing while it loads, so ${name} can't be read. Read it in an exported fn that the importing file calls; there it describes that file's drawing.`;
}

/**
 * A function that works from the pen (the contextAwareFunctions set:
 * polarPoint, polarLine, heading, …) while a module loads. polarPoint, the one
 * used to compute a point, names the way to measure from a chosen spot.
 */
export function modulePenError(name: string): string {
  const tip =
    name === 'polarPoint'
      ? ' For a point at an angle and distance from a spot you choose, use Point(x, y).polarTranslate(angle, distance).'
      : '';
  return `A module has no pen while it loads, so ${name} can't be called here. Call it inside a path block (@{ … }), which has its own pen, or in an exported fn, which uses the pen of the place that calls it.${tip}`;
}

/** Importing a file that doesn't start with `module;`. */
export function notAModuleError(written: string): string {
  return `Cannot import "${written}": it isn't a module. To make it one, add module; at the top of that file and move its drawing into exported fns.`;
}

// --- Renaming (docs/modules.md "In each tool": F2 can't rename across files yet) ---

/** F2 on an imported name: its uses in the other file would keep the old name. */
export function renameImportedError(name: string, written: string): string {
  return `${name} is imported from ${importedFromLabel(written)}. Renaming across files isn't supported yet: rename it in each file.`;
}

/** F2 on an exported name: the files that import it would keep the old name. */
export function renameExportedError(name: string): string {
  return `${name} is exported, so other files may use it. Renaming across files isn't supported yet: rename it in each file.`;
}

/**
 * An import in a file VS Code hasn't saved yet: its paths have no folder to
 * start from (docs/modules.md "In each tool" and "Errors").
 */
export function unsavedFileImportError(written: string): string {
  return `Cannot import "${written}" until this file is saved: import paths start at the file's folder.`;
}

/** An import that doesn't have its path yet — what the editor sees while one is being typed. */
export const INCOMPLETE_IMPORT_MESSAGE =
  'Incomplete import — write it as import { name } from "./file.pathogen"; or import * as name from "./file.pathogen";';

/** The same for a data import, whose name is already typed (`import gears`). */
export function incompleteDataImportError(name: string): string {
  return `Incomplete import — write it as import ${name} from "./data/${name}.json";`;
}

export const EXPORT_LET_MESSAGE =
  "export let isn't allowed: an imported file's variables are fixed once it has loaded. Use export const.";

export function defaultImportError(name: string, path: string): string {
  return (
    `import ${name} from "${path}" isn't supported: Pathogen has no default export. ` +
    `Import its names: import { … } from "${path}"; or import * as ${name} from "${path}";`
  );
}

/** The ways an import names what it brings in: braces, `* as`, or a name alone (a data file). */
export type ImportForm = 'named' | 'namespace' | 'default';

/** A local name that an earlier import in the same file already brought in. */
export function importAgainError(name: string, firstLine: number, form: ImportForm): string {
  const how = form === 'namespace' ? '* as …' : form === 'default' ? 'import … from' : `{ ${name} as … }`;
  return `Cannot import ${name} again — it is already imported on line ${firstLine}. Import one of them under another name: ${how}`;
}

/** A top-level declaration reusing a name an import brought in. */
export function declareImportedAgainError(name: string, importLine: number): string {
  return `Cannot declare ${name} again — it is imported on line ${importLine}. Use another name`;
}

export function assignImportedError(name: string, written: string): string {
  return `Cannot assign to ${name} — it is imported from ${importedFromLabel(written)}. Declare your own with let if it needs to change`;
}

// --- Values fixed once their file has loaded (docs/modules.md "What you import is fixed") ---

/** The kind of value a change hits, which picks the advice at the end of the message. */
export type FixedValueKind = 'array' | 'object' | 'cycler' | 'other';

/**
 * A change to a value that a file held when it finished loading. `own` is
 * true when the code making the change is in that same file (an exported fn
 * changing its file's values): the value "belongs to" the file. Otherwise it
 * "comes from" a file the running code imported.
 */
export function fixedValueError(
  name: string,
  file: string,
  kind: FixedValueKind,
  own: boolean,
  verb: 'change' | 'pick from' = 'change',
): string {
  if (own) {
    const advice =
      kind === 'array'
        ? 'Return a new array instead'
        : kind === 'object'
          ? 'Return a new object instead'
          : kind === 'cycler'
            ? 'Pass a Cycler in as a parameter instead'
            : 'Make a new one inside the fn, or pass one in as a parameter';
    return `Cannot ${verb} ${name} — it belongs to ${file}, whose values are fixed once it has loaded. ${advice}`;
  }
  // A fn's name can't have a dot: `kit.palette` suggests `export fn palette()`.
  const fnName = name.slice(name.lastIndexOf('.') + 1);
  const advice =
    kind === 'array'
      ? `Copy it first: [...${name}]`
      : kind === 'object'
        ? `Copy it first: { ...${name} }`
        : kind === 'cycler'
          ? `Export a fn that makes one instead: export fn ${fnName}() { return Cycler([…]); }`
          : 'Make your own, or export a fn that makes one';
  return `Cannot ${verb} ${name} — it comes from ${file}, and imported values are fixed. ${advice}`;
}

/**
 * A change to an object or array inside an imported value (docs/data-import.md
 * and docs/modules.md "What you import is fixed"): copying is one level deep,
 * so a copied array's items are still the file's. `name` is the imported
 * name the value sits in; `item` names one of its items in the example
 * (`gear` for `gears`); `written` is how the code names the array changed.
 */
export function fixedInsideError(
  kind: 'object' | 'array',
  name: string,
  file: string,
  item: string,
  written: string | undefined,
): string {
  const clause = `it comes from ${file}, and imported values are fixed.`;
  if (kind === 'object') {
    return `Cannot change an object inside ${name} — ${clause} Make new objects: ${name}.map {|${item}| return { ...${item} }; }`;
  }
  const advice =
    written === undefined ? 'Copy it into a new array first, with [...]' : `Copy it first: [...${written}]`;
  return `Cannot change an array inside ${name} — ${clause} ${advice}`;
}

/**
 * Setting a property of an imported SVG file or of one of its elements
 * (docs/svg-import.md "Errors"). There is nothing to copy first: a file's
 * shapes and paint are taken out as PathBlocks and styles, which are yours.
 */
export function fixedSvgError(name: string, file: string): string {
  return `Cannot change ${name} — it comes from ${file}, and imported values are fixed.`;
}

/** An exported fn giving one of its file's variables a new value after the file has loaded (decision 29). */
export function fixedVariableError(name: string, file: string): string {
  return `Cannot assign to ${name} — it belongs to ${file}, whose variables are fixed once it has loaded. Return the new value instead, or pass it in as a parameter`;
}

/** `kit.extra = 1` or `kit["extra"] = 1` on a `* as kit` namespace. */
export function fixedNamespaceError(name: string, file: string): string {
  return `Cannot change ${name} — it is imported from ${file}, and imported values are fixed. Declare a variable of your own with let, under another name`;
}

/**
 * The words every fixed-value message above carries after the file's name,
 * and the start of the module drawing messages (MODULE_DRAWS_MESSAGE and the
 * ones after it).
 */
const IMPORTED_VALUE_CLAUSE =
  /(?:, whose (?:values|variables) are fixed once it has loaded\. |, and imported values are fixed\. |A module can't draw while it loads\.|A module has no (?:drawing|pen))/;

/**
 * Whether `e` is one of the errors above: a change to a fixed value, or a
 * module drawing while it loads. A style value keeps its raw text when
 * evaluating it fails, so it lets these through, as it does a lexical-scope
 * miss: otherwise the raw text is rejected with a message about a disallowed
 * token. The test reads the words, so it still holds once the error has been
 * traced through other files.
 */
export function isImportedValueError(e: unknown): e is Error {
  return e instanceof Error && IMPORTED_VALUE_CLAUSE.test(e.message);
}

// --- Ids from other files (docs/modules.md "Ids from other files") ---

/** Two files whose paths give the same id prefix (`parts-gears.pathogen`, `parts/gears.pathogen`). */
export function idPrefixClashError(firstLabel: string, secondLabel: string, prefix: string): string {
  return `${firstLabel} and ${secondLabel} would both give their ids the prefix ${prefix}. Rename one of the files.`;
}

/** One of the compiled file's ids is an imported def's full id, and both reach the SVG. */
export function importedIdClashError(
  id: string,
  entryLabel: string,
  ownLine: number | undefined,
  written: string,
  fileLabelText: string,
  line: number | undefined,
): string {
  const at = (n: number | undefined): string => (n === undefined ? '' : ` line ${n}`);
  return `Duplicate defs ID '${id}': made in ${entryLabel}${at(ownLine)}, and as '${written}' in ${fileLabelText}${at(line)}. Rename one of them.`;
}

/** Two imported files whose prefix and id add up to the same full id (`a.pathogen`'s `b--x`, `a--b.pathogen`'s `x`). */
export function crossFileIdClashError(
  id: string,
  firstWritten: string,
  firstLabel: string,
  firstLine: number | undefined,
  written: string,
  label: string,
): string {
  const at = firstLine === undefined ? '' : ` line ${firstLine}`;
  return `Duplicate defs ID '${id}': made as '${firstWritten}' in ${firstLabel}${at}, and as '${written}' in ${label}. Rename one of them.`;
}

/** A raw `url(#…)` in the compiled file that matches only an imported def's id as written (a warning). */
export function importedRawRefWarning(written: string, fileLabelText: string, fullId: string): string {
  return `url(#${written}) matches no id in this file. The ${written} made in ${fileLabelText} is ${fullId} in your SVG; use the imported value instead.`;
}

// --- Fonts in imported files (docs/modules.md "Fonts in imported files") ---

/** Two files loading different font files as one family and weight. */
export function fontClashError(
  family: string,
  weight: number,
  firstWritten: string,
  firstLabel: string,
  secondWritten: string,
  secondLabel: string,
): string {
  return `Two files load different fonts as "${family}" ${weight}: ${firstWritten} (${firstLabel}) and ${secondWritten} (${secondLabel}). Use the same font in both files.`;
}

// --- Font files in a workspace (docs/workspace-files.md "Font files"; note 103) ---

/**
 * What a workspace's not-found message for an `@font` file adds (FontHost
 * missingFileHint): `@font file "./fonts/Raleway-Bold.ttf" was not found
 * (looked for fonts/Raleway-Bold.ttf). Add the font file with Upload files…,
 * or drag it onto the tree.`
 */
export const WORKSPACE_FONT_FILE_HINT = 'Add the font file with Upload files…, or drag it onto the tree.';

/**
 * The `font-name` warning (docs/path-blocks.md "Naming a font file by the
 * font's own name"): a style names a font file by the font's own name.
 */
export function fontNameWarning(written: string, path: string, stem: string): string {
  return `font-family: ${written} names the font inside ${path}, which styles call ${stem}. Write font-family: ${familyNameInStyle(stem)} to use the file.`;
}

// --- Loading files (src/host/load-modules.ts; docs/modules.md "Errors") ---

/** A path as a file label in messages: the project path without its leading `/`. */
export function fileLabel(projectPath: string): string {
  return projectPath.replace(/^\//, '');
}

export function importNotAPathError(written: string): string {
  return `import "${written}" isn't a path. Paths start with ./, ../ or / — did you mean "./${written}"?`;
}

export function importNotAFileError(written: string): string {
  return `import "${written}": only files in the project folder can be imported. Paths start with ./, ../ or /.`;
}

export function importComputerPathError(written: string): string {
  return `import path "${written}" is a path on your computer. Write paths relative to the file (./ or ../) or the project folder (/).`;
}

export function importBackslashError(written: string, fixed: string): string {
  return `import path "${written}" uses a backslash. Write paths with forward slashes on every system: "${fixed}".`;
}

export function importNoExtensionError(written: string): string {
  return `import path "${written}" has no .pathogen extension. Write the file's full name: "${written}.pathogen".`;
}

/** A data import (a name, no braces) whose path has no extension (docs/data-import.md "Errors"). */
export function importDataNoExtensionError(written: string): string {
  return `import path "${written}" has no extension. Write the file's full name, such as "${written}.json".`;
}

/** A path whose extension is neither `.pathogen` nor a data file's (docs/modules.md and data-import.md "Errors"). */
/** A spreadsheet's own files: saved as CSV, they import. */
const SPREADSHEET_EXTENSIONS = /\.(xlsx|xls|ods|numbers)$/i;
/** Text files that may hold a table under another name. */
const TABLE_TEXT_EXTENSIONS = /\.(txt|dat)$/i;

/**
 * A kind of file Pathogen doesn't import (docs/data-import.md and
 * docs/modules.md "Errors"). `dataGroups` lists the data extensions by how
 * they're read (src/data/data-extensions.ts dataExtensionGroups; this file
 * imports nothing, since the API bundles it).
 */
export function importNotImportableError(
  written: string,
  dataGroups: readonly { label: string; extensions: readonly string[] }[],
): string {
  const kinds = ['.pathogen modules', ...dataGroups.map((g) => `${g.label} files (${g.extensions.join(', ')})`)];
  const advice = SPREADSHEET_EXTENSIONS.test(written)
    ? ' Save the sheet as CSV.'
    : TABLE_TEXT_EXTENSIONS.test(written)
      ? " If it's a table, rename it to .csv or .tsv."
      : '';
  return `import path "${written}" isn't a file Pathogen can import. Imports read ${wordsAnd(kinds)}.${advice}`;
}

/** Braces or `* as` on a data file; `name` is the one to import it by (docs/data-import.md "Errors"). */
export function dataNeedsNameError(written: string, name: string): string {
  return `"${written}" is a data file: import it by a name, as import ${name} from "${written}";`;
}

/**
 * A file size as messages give it, in megabytes (1 MB = 1,048,576 bytes),
 * rounded up to one decimal and without a trailing .0: `82 MB`, `5.4 MB`.
 * Rounded up, so a file just over a limit never reads as the limit itself.
 */
export function megabytes(bytes: number): string {
  const tenths = Math.ceil((bytes * 10) / (1024 * 1024));
  return `${tenths % 10 === 0 ? tenths / 10 : (tenths / 10).toFixed(1)} MB`;
}

/** The `--max-data-size` a message suggests for a file this large: the next 50 MB up. */
export function suggestedMaxDataSize(bytes: number): number {
  return Math.max(50, Math.ceil(bytes / (1024 * 1024) / 50) * 50);
}

/** Braces or `* as` on an SVG file; `name` is the one to import it by (docs/svg-import.md "Errors"). */
export function svgNeedsNameError(written: string, name: string): string {
  return `"${written}" is an SVG file: import it by a name, as import ${name} from "${written}";`;
}

/**
 * A data file over the limit on disk (docs/data-import.md and docs/cli.md
 * "Data files"). `what` names the kind of file: an SVG file shares the limit,
 * and its message says "an SVG file" (docs/svg-import.md "Errors").
 */
export function dataTooLargeError(
  written: string,
  bytes: number,
  limitBytes: number,
  what: 'a data file' | 'an SVG file' = 'a data file',
): string {
  return (
    `import file "${written}" is ${megabytes(bytes)}, more than the ${megabytes(limitBytes)} ${what} can be. ` +
    `To read it anyway, pass --max-data-size=${suggestedMaxDataSize(bytes)} (in VS Code, the pathogen.maxDataSize setting).`
  );
}

/**
 * A key no item in a data file has (docs/data-import.md "In the editor"):
 * an editor's warning, since reading it gives null rather than an error.
 */
export function dataNoKeyWarning(file: string, key: string, meant: string | null): string {
  return `${file} has no key ${key}.${meant === null ? '' : ` Did you mean ${meant}?`}`;
}

/**
 * A selector that names an id or a class an SVG file doesn't have
 * (docs/svg-import.md "In the editor"): an editor's warning, since
 * `querySelector` gives null for it rather than an error.
 */
export function svgNoNameWarning(file: string, kind: 'id' | 'class', name: string, meant: string | null): string {
  return `${file} has no element with the ${kind} ${name}.${meant === null ? '' : ` Did you mean ${meant}?`}`;
}

/**
 * A CSV row's column no row has (docs/data-import.md "In the editor"): with
 * the nearest column, or for a header of one column, the delimiter advice
 * (csvDelimiterAdvice) in its place.
 */
export function csvNoColumnWarning(file: string, key: string, meant: string | null, advice: string | null): string {
  const after = advice !== null ? ` ${advice}` : meant !== null ? ` Did you mean ${meant}?` : '';
  return `${file} has no column ${key}.${after}`;
}

/** A column the file has, but the import's `columns` leaves out of the rows. */
export function csvLeftOutWarning(file: string, key: string): string {
  return `${file} has a column ${key}, but this import's columns leave it out. Add it to columns.`;
}

/**
 * What a CSV or TSV file that isn't UTF-8 adds to its message, an import's
 * and an upload's (docs/data-import.md "Errors", docs/workspace-files.md
 * "Uploading files"): Excel's plain "CSV" isn't UTF-8, and Excel saves UTF-8
 * only as CSV. '' for any other file. `format` is how the file is read
 * (src/data/data-extensions.ts dataFormatOf).
 */
export function notUtf8Advice(format: string | null): string {
  if (format === 'csv') return 'In Excel, save it as "CSV UTF-8".';
  if (format === 'tsv') return 'In Excel, save it as "CSV UTF-8" and import the .csv file.';
  return '';
}

/** A data file whose bytes aren't UTF-8 (docs/data-import.md "Errors"), with a CSV or TSV file's advice. */
export function dataNotTextError(written: string, format: string | null): string {
  const advice = notUtf8Advice(format);
  return `import file "${written}" isn't UTF-8 text, so it can't be read. Save it as UTF-8.${advice === '' ? '' : ` ${advice}`}`;
}

// --- An import's hints (src/data/import-hints.ts; docs/data-import.md "Hints", "Errors") ---
// The lists a message names (the hints, the column types) come from their own
// modules: this file imports nothing, since the API bundles it (deploy-api.yml).

/** `a, b, c and d`. */
function wordsAnd(words: readonly string[]): string {
  return words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

export function hintUnknownError(name: string, near: string | null, hints: readonly string[]): string {
  const list = `The hints are ${wordsAnd(hints)}.`;
  if (near) return `${name} isn't a hint. Did you mean ${near}? ${list}`;
  if (name === 'type') return `type isn't a hint. A file is read by its extension. ${list}`;
  return `${name} isn't a hint. ${list}`;
}

const HINT_KINDS: Record<string, string> = {
  columns: 'a list of columns, such as [{ key: "name", type: String }]',
  header: 'true or false',
  delimiter: 'one character, such as ";"',
  decimal: '"." or ","',
  skip: 'a whole number of lines, such as 2',
  comment: 'one character, such as "#"',
};

const HINT_EXAMPLES: Record<string, string> = {
  columns: '[{ key: "name", type: String }]',
  header: 'false',
  delimiter: '";"',
  decimal: '","',
  skip: '2',
  comment: '"#"',
};

export function hintKindError(hint: string): string {
  return `${hint} is ${HINT_KINDS[hint]}`;
}

// --- A with clause half typed (a parse error; the CLI and the editors) ---

/** `with` and nothing after it. */
export const HINTS_MISSING_MESSAGE =
  'with needs its hints after it: with { delimiter: ";" }, or the name of a format imported from a module.';

/** `with {` with no `}`. */
export const HINTS_NOT_CLOSED_MESSAGE = "with { … } isn't closed: end its hints with }.";

/**
 * A hint, or a column's key or type, with nothing after its colon. A name that
 * isn't one (a typo) gets readHints' own message once it has a value.
 */
export function hintValueMissingError(name: string): string {
  if (name === 'type') return 'type needs a value: String, Number, Integer or Boolean.';
  if (name === 'key') return 'key needs a value, such as key: "population".';
  const example = HINT_EXAMPLES[name];
  return example === undefined ? `${name} needs a value.` : `${name} needs a value, such as ${name}: ${example}.`;
}

export function hintNotWrittenOutError(hint: string): string {
  return `${hint} needs its value written out, such as ${hint}: ${HINT_EXAMPLES[hint]}. The file is read before the program runs.`;
}

export function hintGivenTwiceError(hint: string): string {
  return `${hint} is given twice`;
}

/** `...partsFormat` inside `with { … }`: the spread as written. */
export function hintSpreadError(spread: string): string {
  return `with { … } takes hints written out, not ${spread}. For a file that needs other hints, export a second format with every hint written out.`;
}

/** A delimiter or comment character that can't be one. */
export function hintCharacterError(
  hint: 'delimiter' | 'comment',
  what: 'space' | 'double quote' | 'line break' | 'delimiter',
): string {
  switch (what) {
    case 'space':
      return `${hint} can't be a space: spaces around cells are dropped. Put commas, semicolons or tabs between the cells.`;
    case 'double quote':
      return `${hint} can't be a double quote: quotes hold a cell's text.`;
    case 'line break':
      return `${hint} can't be a line break: each line is a row.`;
    case 'delimiter':
      return `${hint} can't be the delimiter.`;
  }
}

export function decimalIsDelimiterError(char: string): string {
  const fix =
    char === ','
      ? ' A file with commas in its numbers is usually separated by semicolons: import it with { delimiter: ";", decimal: "," }.'
      : '';
  return `decimal and delimiter are both "${char}".${fix}`;
}

export function columnKeyTwiceError(key: string): string {
  return `columns lists ${key} twice. Remove one of them.`;
}

/** A column that isn't `{ key: "…", type: … }`; `missing` names what it lacks. */
export function columnShapeError(missing: 'key' | 'type' | 'key or type' | null): string {
  return missing
    ? `Each column is { key: "…", type: … }: this one has no ${missing}.`
    : 'Each column is { key: "…", type: … }.';
}

/** Something in a column other than its key and type. */
export function columnPartError(name: string, near: string | null): string {
  // `name` is a key's name in other formats (Frictionless writes it so).
  const meant = name === 'name' ? 'key' : near;
  return meant
    ? `${name} isn't part of a column. Did you mean ${meant}?`
    : `${name} isn't part of a column. Each column is { key: "…", type: … }.`;
}

export function columnKeyTextError(): string {
  return 'A column\'s key is its name in quotes, such as key: "population".';
}

export function columnTypeUnknownError(written: string, near: string | null, types: readonly string[]): string {
  const list = `The types are ${wordsAnd(types)}.`;
  return near
    ? `${written} isn't a column type. Did you mean ${near}? ${list}`
    : `${written} isn't a column type. ${list}`;
}

export function columnTypeQuotedError(type: string): string {
  return `type is written without quotes: type: ${type}.`;
}

/** A format exported from a module, but not written out where it's exported. */
export function formatNotWrittenOutError(name: string): string {
  return `${name} must be written out, so it can be read before the program runs. Write its hints and columns here, without names or calls.`;
}

// --- A CSV import's log lines (docs/data-import.md "How cells are read", "Declaring the columns") ---
// Logs, never warnings: --strict doesn't fail on them. `file` is the data file's label.

/**
 * A Pathogen string in double quotes (src/parser/string-content.ts reads it
 * back): a backslash, a quote and the line breaks and tab escaped, every other
 * character as it is. Not JSON.stringify, whose `\u0001` Pathogen doesn't read.
 */
function pathogenString(text: string): string {
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/\r/g, '\\r');
  return `"${escaped}"`;
}

/**
 * A declaration to paste: `[{ key: "name", type: String }, …]`; `"…"` for a
 * key to fill in (no header). The log line and the completion after
 * `columns: ` both write it, so they can't differ.
 */
export function declarationText(columns: readonly { key: string; type: string }[]): string {
  const column = (c: { key: string; type: string }): string =>
    `{ key: ${c.key === '' ? '"…"' : pathogenString(c.key)}, type: ${c.type} }`;
  return `[${columns.map(column).join(', ')}]`;
}

/**
 * The types an import without `columns` read from the cells, as the
 * declaration to paste: after the path when it has no hints, inside its
 * `with { }` when it has some, in the format when they come from one.
 */
export function csvTypesReadNote(
  file: string,
  columns: readonly { key: string; type: string }[],
  where: 'after-path' | 'inside-with' | { format: string; module: string },
): string {
  const declaration = declarationText(columns);
  const add =
    where === 'after-path'
      ? `add this after the path: with { columns: ${declaration} }`
      : where === 'inside-with'
        ? `add this inside its with { }: columns: ${declaration}`
        : `add this to ${where.format}, in ${where.module}: columns: ${declaration}`;
  return `${file}: the column types were read from its cells. To declare them, ${add}`;
}

/** The header's columns a declaration leaves out of the rows; `format` names the format they come from. */
export function csvLeftOutNote(file: string, names: readonly string[], format?: string): string {
  const whose = format ? `${format}'s columns` : 'columns';
  return names.length === 1
    ? `${file}: ${names[0]} isn't in ${whose}, so the rows leave it out.`
    : `${file}: ${wordsAnd(names)} aren't in ${whose}, so the rows leave them out.`;
}

/** `with` on a JSON file; `format` is the format's name when it names one. */
export function hintsOnJsonError(format?: string): string {
  return `A JSON file takes no hints. Remove with ${format ?? '{ … }'} from this import.`;
}

/** `with` on a YAML file's import (docs/data-import.md "Errors"); `format` is the format's name when it names one. */
export function hintsOnYamlError(format?: string): string {
  return `A YAML file takes no hints. Remove with ${format ?? '{ … }'} from this import.`;
}

/** `with` on an SVG file's import (docs/svg-import.md "Errors"); `format` is the format's name when it names one. */
export function hintsOnSvgError(format?: string): string {
  return `An SVG file takes no hints. Remove with ${format ?? '{ … }'} from this import.`;
}

/** `with` on a module's import; `format` is the format's name when it names one. */
export function hintsOnModuleError(format?: string): string {
  return `A module takes no hints. Remove with ${format ?? '{ … }'} from this import.`;
}

/** The name after `with` isn't brought in by an import of a module; `member` for `formats.partsFormat`. */
export function formatNotImportedError(name: string, member?: string): string {
  if (member) {
    return `${name}.${member} isn't imported from a module. Import its module as ${name}, as import * as ${name} from "./formats.pathogen";, or write the hints out: with { … }.`;
  }
  return `${name} isn't imported from a module. Import it from the module that exports it, as import { ${name} } from "./formats.pathogen";, or write the hints out: with { … }.`;
}

// --- Reading a CSV or TSV file (src/data/csv-reader.ts; docs/data-import.md "CSV and TSV", "Errors") ---
// The loader puts the file's name and the line in front of each: `data/cities.csv line 14, col 9: `.
// `where` is set when the hints come from a format in a module, so advice that
// points at the import names the format instead.

/** Text from the file in a message: its first line, cut short so a long cell can't fill the message. */
function csvShown(text: string): string {
  const lineEnd = text.search(/[\r\n]/);
  const line = lineEnd < 0 ? text : text.slice(0, lineEnd);
  const points = Array.from(line.slice(0, 122));
  return points.length > 60 || lineEnd >= 0 || line.length > 122 ? `${points.slice(0, 60).join('')}…` : line;
}

/** ` in partsFormat's columns, in formats.pathogen` for a format in a module; nothing for the import's own hints. */
function csvFormatColumns(where: { format: string; module: string } | undefined): string {
  return where ? ` in ${where.format}'s columns, in ${where.module}` : '';
}

function csvCells(count: number): string {
  return count === 1 ? '1 cell' : `${count} cells`;
}

const CSV_SEPARATOR_WORDS: Record<string, string> = {
  ';': 'semicolons',
  '|': 'vertical bars',
  '\t': 'tabs',
  ',': 'commas',
};

export function csvQuoteNotClosedError(): string {
  return 'the quote that opens here isn\'t closed before the file ends. Close it, or if the " is part of the text, put the whole cell in quotes and write each " inside it as "".';
}

export function csvTextAfterQuoteError(): string {
  return 'there\'s text after this cell\'s closing quote. Put the whole cell in quotes, and write each " inside it as "".';
}

/** A row with more or fewer cells than the header's columns; `advice` is csvDelimiterAdvice's, or null. */
export function csvCellsHeaderError(cells: number, header: number, advice: string | null): string {
  const counted = `${csvCells(cells)}, but the header has ${header}`;
  return advice ? `${counted}. ${advice}` : counted;
}

/** With `header: false` and no columns: a row with more or fewer cells than the first row, on `line`. */
export function csvCellsFirstRowError(cells: number, line: number, firstRow: number): string {
  return `${csvCells(cells)}, but line ${line} has ${firstRow}`;
}

/** With `header: false` and columns: a row with more or fewer cells than columns lists. */
export function csvCellsColumnsError(cells: number, columns: number, advice: string | null): string {
  const counted = `${csvCells(cells)}, but columns lists ${columns}.`;
  return advice ? `${counted} ${advice}` : counted;
}

/**
 * A header of one column, or a line of one cell, holding another delimiter:
 * the delimiter that would read it. `separator` is `;`, `|`, a tab or a
 * comma; `fix` is a file name to rename to, or whether to name `decimal: ","`.
 */
export function csvDelimiterAdvice(
  subject: 'header' | 'line',
  text: string,
  separator: string,
  fix: { rename: string } | { decimal: boolean },
): string {
  const what =
    subject === 'header' ? `The header is one column, ${csvShown(text)}` : `The line is one cell, ${csvShown(text)}`;
  const written = separator === '\t' ? '\\t' : separator;
  const action =
    'rename' in fix
      ? `rename it to ${fix.rename}`
      : `import it with { delimiter: "${written}"${fix.decimal ? ', decimal: ","' : ''} }`;
  return `${what}: if the file is separated by ${CSV_SEPARATOR_WORDS[separator]}, ${action}.`;
}

export function csvColumnNoNameError(column: number): string {
  return `column ${column} has no name. Name it in the header, or delete the column.`;
}

export function csvColumnsSameNameError(first: number, second: number, name: string): string {
  return `columns ${first} and ${second} are both named ${name}. Rename one of them.`;
}

/**
 * A key in `columns` the header doesn't have. `names` are the header's names,
 * each once; `near` the one it most likely means; `advice` csvDelimiterAdvice's
 * when the header is one column holding another delimiter, which says all.
 */
export function csvHeaderNoColumnError(
  key: string,
  names: readonly string[],
  near: string | null,
  advice: string | null,
  where?: { format: string; module: string },
): string {
  const missing = `the header has no column ${key}.`;
  if (advice) return `${missing} ${advice}`;
  const help = near
    ? ` Did you mean ${near}?`
    : names.length > 0
      ? ` Its columns are ${wordsAnd(names.map(csvShown))}.`
      : '';
  const columns = where ? `${where.format}'s columns, in ${where.module}` : 'columns';
  return `${missing}${help} Rename the column in the file, or change its key in ${columns}.`;
}

const CSV_NOT_A: Record<'Number' | 'Integer' | 'Boolean', string> = {
  Number: "isn't a number",
  Integer: "isn't a whole number",
  Boolean: "isn't true or false",
};

/**
 * A cell that doesn't fit its declared type. `advice` names what would read
 * it: `decimal: ","` (a number with a comma), a Number column (a Boolean
 * column's 0 or 1, an Integer column's decimal); null to fix the cell.
 */
export function csvCellTypeError(
  cell: string,
  key: string,
  type: 'Number' | 'Integer' | 'Boolean',
  advice: 'decimal-comma' | 'zero-one' | 'decimals' | null,
  where?: { format: string; module: string },
): string {
  let fix: string;
  switch (advice) {
    case 'decimal-comma':
      fix = `If the file's numbers use commas, add decimal: "," to ${where ? `${where.format}, in ${where.module}` : 'the import'}.`;
      break;
    case 'zero-one':
      fix = `For a column of 0 and 1, declare it as a Number${csvFormatColumns(where)}.`;
      break;
    case 'decimals':
      fix = `For a column with decimals, declare it as a Number${csvFormatColumns(where)}.`;
      break;
    default:
      fix = 'Fix the cell, or empty it.';
  }
  return `${csvShown(cell)} in ${key} ${CSV_NOT_A[type]}. ${fix}`;
}

/** A whole number of more than 15 digits in a Number or Integer column. */
export function csvCellTooLongError(cell: string, key: string, where?: { format: string; module: string }): string {
  return `${csvShown(cell)} in ${key} is too long to hold exactly. Declare ${key} as a String${csvFormatColumns(where)}.`;
}

export function importLeavesProjectError(written: string, projectLabel: string): string {
  return `import path "${written}" leaves the project folder (${projectLabel}). Move the file into the project folder, or move the project's pathogen.json (or add one) to a folder that contains both files, other than your home folder itself.`;
}

export function importCaseMismatchError(written: string, respelled: string): string {
  return `import file "${written}" differs from the file on disk only in letter case: "${respelled}". Paths are case-sensitive on every system.`;
}

export function importNotFoundError(written: string, osPath: string): string {
  const rootHint = written.startsWith('/') ? " A leading / means the project folder, not your computer's root." : '';
  return `import file "${written}" was not found (looked for ${osPath}).${rootHint}`;
}

export function importFolderError(written: string): string {
  return `import path "${written}" is a folder, not a file.`;
}

export function importUnreadableError(written: string, reason: string): string {
  return `import file "${written}" could not be read: ${reason}`;
}

/** `cycle` is project paths in import order, ending where it started. */
export function importCycleError(cycle: readonly string[]): string {
  return `Import cycle: ${cycle.map(fileLabel).join(' → ')}. Move what both files need into a third file that both import.`;
}

// --- Binding imports at run time (src/evaluator; docs/modules.md "Errors") ---

/**
 * Export names for a message: alphabetical, ignoring case (`gear, Teeth,
 * toothDepth`). The editors list a namespace's exports the same way.
 */
export function exportList(names: Iterable<string>): string {
  const sorted = [...names].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()) || a.localeCompare(b));
  return sorted.length > 0 ? sorted.join(', ') : 'nothing';
}

export function noExportError(fileLabelText: string, name: string, exports: Iterable<string>): string {
  return `${fileLabelText} has no export named ${name}. It exports: ${exportList(exports)}.`;
}

export function declaredNotExportedError(fileLabelText: string, name: string): string {
  return `${fileLabelText} declares ${name} but doesn't export it. Put export in front of its declaration in ${fileLabelText}.`;
}

export function namespaceNoExportError(
  namespace: string,
  fileLabelText: string,
  name: string,
  exports: Iterable<string>,
): string {
  return `${namespace} has no export named ${name}. ${fileLabelText} exports: ${exportList(exports)}.`;
}

/** An import whose file the host didn't load (its own error is reported by the loader). */
export function moduleNotLoadedError(path: string): string {
  return `Cannot import "${path}": the file was not loaded.`;
}

/**
 * An import in a program that has no files around it: an unsaved scratch buffer in
 * the playground, an API caller that passed no modules. docs/modules.md "In each tool"
 * and "Errors" (a saved workspace holds files since phase 2).
 */
export function noProjectFolderError(path: string): string {
  return (
    `Cannot import "${path}": this program has no project folder to read files from. ` +
    'Imports work in a saved playground workspace, the CLI and VS Code.'
  );
}
