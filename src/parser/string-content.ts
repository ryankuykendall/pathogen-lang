/**
 * A string literal's text: its quotes off and its escapes read, as every
 * string in a program is (the AST builder) and as an import's hints are
 * (src/data/import-hints.ts), so a column's key reads the same as the string
 * a program looks it up with. `\n \t \r \\ \" \'` are escapes; any other
 * backslash stays.
 */
export function parseStringContent(raw: string): string {
  const inner = raw.slice(1, -1);
  return inner
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\\\/g, '\\')
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'");
}
