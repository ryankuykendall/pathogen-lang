/**
 * Completion inside an import's `with { }` (docs/data-import.md "In the
 * editor"): the hints, with what each does; after `columns: `, the whole list
 * as read from the file, ready to edit; after a column's `type: `, the four
 * types. Words from the docs' Hints table and mockups v2.
 */
import { importFormatOf, takesHints } from '../data/data-extensions';
import { dataFormatOf } from '../data/data-files';
import { HINT_NAMES, hintsFor, readHints } from '../data/import-hints';
import { dataTextOf, readDataForEditors } from '../host/load-modules';
import { resolveProjectPath } from '../host/paths';
import { declarationText, fileLabel } from '../module-messages';

import type { SyntaxNode } from '@lezer/common';

import type { CompletionItem } from './completion';
import type { ImportCompletionContext } from './module-exports';
import type { HintName } from '../data/import-hints';
import type { ModuleGraph } from '../host/load-modules';

/** What each hint does, after docs/data-import.md's Hints table. */
const HINT_DETAILS: Record<HintName, string> = {
  columns: 'the columns your program uses, each { key: "…", type: … }',
  header: 'true: the first line names the columns; false: every line is a row',
  delimiter: 'the character between cells, such as ";"',
  decimal: '"," reads 3,25 as 3.25',
  skip: 'how many lines to skip before the header',
  comment: 'one character: a line that starts with it is skipped',
};

/** The four column types, as mockups v2 describe them. */
const COLUMN_TYPE_DETAILS: readonly [string, string][] = [
  ['String', 'text, as written'],
  ['Number', 'a number'],
  ['Integer', 'a whole number'],
  ['Boolean', 'true or false'],
];

const startsWith = (label: string, typed: string): boolean => label.toLowerCase().startsWith(typed.toLowerCase());

/** Completions for a place in a `with { }` clause. */
export function hintsClauseCompletions(
  context: Extract<ImportCompletionContext, { kind: 'hint' | 'columns' | 'columnType' }>,
  graph: ModuleGraph | undefined,
  source: string,
): CompletionItem[] {
  if (context.kind === 'hint') {
    // Only a CSV or TSV file takes hints: on a JSON, YAML or SVG file or a module the clause is a
    // mistake (its message says to remove it), so none is offered.
    const format = importFormatOf(context.path);
    if (!format || !takesHints(format)) return [];
    return HINT_NAMES.filter((name) => !context.given.has(name) && startsWith(name, context.typed)).map(
      (name, index): CompletionItem => ({
        label: name,
        kind: 'property',
        detail: HINT_DETAILS[name],
        sortText: String(index).padStart(2, '0'),
        insertText: `${name}: `,
      }),
    );
  }
  if (context.kind === 'columnType') {
    return COLUMN_TYPE_DETAILS.filter(([name]) => startsWith(name, context.typed)).map(
      ([name, detail], index): CompletionItem => ({
        label: name,
        kind: 'constant',
        detail,
        sortText: String(index).padStart(2, '0'),
      }),
    );
  }
  const offered = columnsAsRead(context, graph, source);
  return offered ? [offered] : [];
}

/** Where the clause's property `name` is, name to value. */
function propertyRange(object: SyntaxNode, source: string, name: string): { from: number; to: number } | null {
  for (let child = object.firstChild; child; child = child.nextSibling) {
    const id = child.name === 'ObjectProperty' ? child.firstChild : null;
    if (id?.name === 'Identifier' && source.slice(id.from, id.to) === name) return { from: child.from, to: child.to };
  }
  return null;
}

/**
 * The `columns` list as read from the file, with the clause's other hints: a
 * file read with commas, say, gives the wrong columns for one separated by
 * semicolons. The text is any reading's, or the one the loader kept while the
 * clause has a mistake (ModuleGraph.dataTexts).
 */
function columnsAsRead(
  context: Extract<ImportCompletionContext, { kind: 'columns' }>,
  graph: ModuleGraph | undefined,
  source: string,
): CompletionItem | null {
  if (!graph) return null;
  const resolved = resolveProjectPath(context.path, graph.entry);
  if (!resolved.ok) return null;
  const format = dataFormatOf(resolved.path);
  if (format !== 'csv' && format !== 'tsv') return null;
  const text = dataTextOf(graph, resolved.path);
  if (text === undefined) return null;
  const reading = readHints(context.object, source);
  // A hint with a mistake is left out of the reading, so the file would be read
  // without it, perhaps with the wrong delimiter: offer nothing rather than
  // the wrong columns. The mistakes in `columns`, being typed, don't count.
  const columnsAt = propertyRange(context.object, source, 'columns');
  const elsewhere = reading.mistakes.some((m) => !columnsAt || m.from < columnsAt.from || m.from > columnsAt.to);
  if (elsewhere) return null;
  const { columns: _declared, ...others } = reading.hints;
  const filled = hintsFor(others, format);
  if (filled.mistake) return null;
  const read = readDataForEditors(resolved.path, text, {
    format,
    hints: filled.hints,
    fileName: resolved.path.slice(resolved.path.lastIndexOf('/') + 1),
  });
  const columns = read.ok ? read.table?.columns : undefined;
  if (!columns || columns.length === 0) return null;
  const first = declarationText(columns.slice(0, 1)).slice(1, -1);
  return {
    label: columns.length > 1 ? `[${first}, …]` : `[${first}]`,
    kind: 'snippet',
    detail: `${columns.length} ${columns.length === 1 ? 'column' : 'columns'}, as read from ${fileLabel(resolved.path)}`,
    sortText: '00',
    // Plain text: a key may hold a `$`, which a snippet would read as a field.
    insertText: declarationText(columns),
  };
}
