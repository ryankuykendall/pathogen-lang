/**
 * The words of every import/export error (docs/modules.md "Errors"). One
 * home, shared by the parser's static checks, the AST builder and the
 * evaluator, so the docs, the compiler and the editors can't drift apart;
 * tests/modules-syntax.test.ts pins each one word for word.
 */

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
export function importNotImportableError(written: string): string {
  return `import path "${written}" isn't a file Pathogen can import. Imports read .pathogen modules and JSON files (.json, .geojson, .topojson, .fold).`;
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

/** A data file over the limit on disk (docs/data-import.md and docs/cli.md "Data files"). */
export function dataTooLargeError(written: string, bytes: number, limitBytes: number): string {
  return (
    `import file "${written}" is ${megabytes(bytes)}, more than the ${megabytes(limitBytes)} a data file can be. ` +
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

/** A data file whose bytes aren't UTF-8 (docs/data-import.md "Errors"). */
export function dataNotTextError(written: string): string {
  return `import file "${written}" isn't UTF-8 text, so it can't be read. Save it as UTF-8.`;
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
