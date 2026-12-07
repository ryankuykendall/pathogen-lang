/**
 * Where an offset in a data file's text is, as the compiler counts it: lines
 * split at \n (a \r before it ends the line, so CRLF files count the same),
 * columns in UTF-16 code units from 1. Every data reader places its mistakes
 * with it, so a JSON file and a YAML file give the same columns.
 */
export function positionAt(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1)) {
    line++;
    lineStart = i + 1;
  }
  return { line, column: offset - lineStart + 1 };
}
