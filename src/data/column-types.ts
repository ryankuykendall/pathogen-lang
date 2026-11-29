/**
 * The column types a CSV import declares (docs/data-import.md "Declaring the
 * columns"): `{ key: "population", type: Integer }`. Each is a built-in value
 * (project-docs/modules/89-phase-3b-declared-columns.md, answer A), so a
 * format in a module, an ordinary object that runs, can hold one too.
 *
 * The one list: the evaluator resolves these names to a column type, and the
 * built-in-name table (src/builtin-names.ts) reads it, so they can't be
 * declared. Lowercase `string` and `number` stay ordinary names.
 */
export const COLUMN_TYPES = ['String', 'Number', 'Integer', 'Boolean'] as const;

export type ColumnTypeName = (typeof COLUMN_TYPES)[number];

const NAMES: ReadonlySet<string> = new Set(COLUMN_TYPES);

/** Whether `name` is one of the four column types. */
export function isColumnTypeName(name: string): name is ColumnTypeName {
  return NAMES.has(name);
}
