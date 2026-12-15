/**
 * How the blog writes JSON: in a sample's data files and in a post's ```json fences.
 *
 * It is `JSON.stringify(value, null, 2)` (two spaces, keys in the order the file has
 * them) with one difference: a list that holds only numbers, strings, booleans and
 * nulls stays on one line, so a place reads `[-21.94, 64.15]` and not as four lines.
 * A list like that which is too long for a line is packed several to a line when its
 * items are short (a row of letters, a run of numbers), and written one to a line, as
 * `JSON.stringify` writes it, when they are long (file names).
 *
 * website/blog/CLAUDE.md "JSON in posts and samples" is the rule in words;
 * `npm run format:samples` applies it to files, and tests/blog-json-format.test.ts
 * holds the samples and the posts to it.
 */

/** The file extensions that hold JSON, as docs/data-import.md lists them. */
export const JSON_FILE_KINDS: readonly string[] = ['.json', '.geojson', '.topojson', '.fold'];

/**
 * A file larger than this is left as the tool that wrote it left it. Nobody reads a
 * file that size in a post's code panel, and written out it would pass the size a
 * sample's files may have (the world's countries: 108 KB as published, 433 KB indented).
 */
export const JSON_LEFT_AS_IS_BYTES = 64 * 1024;

/** The longest line a packed list may make. */
const LINE_WIDTH = 80;
/** A list too long for one line is packed when every item is at most this long. */
const SHORT_ITEM = 12;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const isPlain = (value: Json): boolean => value === null || typeof value !== 'object';

/** `lead` is how many characters are already on the line the value starts on. */
function write(value: Json, indent: string, lead: number): string {
  if (isPlain(value)) return JSON.stringify(value);
  const inner = indent + '  ';

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    if (value.every(isPlain)) {
      const items = value.map((item) => JSON.stringify(item));
      const oneLine = `[${items.join(', ')}]`;
      // One more for the comma that may follow.
      if (lead + oneLine.length + 1 <= LINE_WIDTH) return oneLine;
      if (items.every((item) => item.length <= SHORT_ITEM)) {
        const lines: string[] = [];
        let line = '';
        for (const item of items) {
          const next = line === '' ? item : `${line}, ${item}`;
          if (line !== '' && inner.length + next.length + 1 > LINE_WIDTH) {
            lines.push(line);
            line = item;
          } else {
            line = next;
          }
        }
        lines.push(line);
        return `[\n${lines.map((l) => inner + l).join(',\n')}\n${indent}]`;
      }
    }
    return `[\n${value.map((item) => inner + write(item, inner, inner.length)).join(',\n')}\n${indent}]`;
  }

  const keys = Object.keys(value);
  if (keys.length === 0) return '{}';
  const rows = keys.map((key) => {
    const name = `${JSON.stringify(key)}: `;
    return inner + name + write(value[key], inner, inner.length + name.length);
  });
  return `{\n${rows.join(',\n')}\n${indent}}`;
}

/** A value as the blog writes it. No newline at the end. */
export function formatJsonValue(value: unknown): string {
  return write(value as Json, '', 0);
}

/** JSON text with the spaces and line breaks between its tokens taken out; what is inside a string stays. */
function withoutLayout(text: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (ch === '\\') out += text[++i] ?? '';
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch !== ' ' && ch !== '\n' && ch !== '\r' && ch !== '\t') {
      out += ch;
    }
  }
  return out;
}

/**
 * JSON text as the blog writes it, ending in a newline, as a file does.
 * Throws what `JSON.parse` throws when the text isn't JSON.
 *
 * Only the layout may change. Going through `JSON.parse` can change more: keys that
 * look like whole numbers move to the front (a program reads keys in the file's
 * order, src/data/json-reader.ts), `1.0` becomes `1`, a long integer loses digits,
 * the first of two equal keys is dropped. So the result is compared with the text it
 * came from, token for token, and a difference throws: the text is left to its
 * author.
 */
export function formatJsonText(text: string): string {
  const formatted = formatJsonValue(JSON.parse(text)) + '\n';
  if (withoutLayout(formatted) !== withoutLayout(text)) {
    throw new Error(
      'writing it this way would change more than its layout (the order of its keys, how a number is spelt, or a key written twice)',
    );
  }
  return formatted;
}

/** What `format:samples` does with one JSON file's text. */
export type JsonFileOutcome =
  | { kind: 'unchanged' }
  | { kind: 'formatted'; text: string }
  | { kind: 'leftAsIs'; why: string }
  | { kind: 'refused'; why: string };

export function formatJsonFileText(source: string): JsonFileOutcome {
  let formatted: string;
  try {
    formatted = formatJsonText(source);
  } catch (error) {
    return { kind: 'refused', why: (error as Error).message };
  }
  if (formatted === source) return { kind: 'unchanged' };
  const bytes = new TextEncoder().encode(source).length;
  if (bytes > JSON_LEFT_AS_IS_BYTES) {
    return { kind: 'leftAsIs', why: `${Math.round(bytes / 1024)} KB: a file this large stays as its tool wrote it` };
  }
  return { kind: 'formatted', text: formatted };
}

/** A post's text with every ```json fence written as the blog writes JSON. */
export interface FormattedFences {
  text: string;
  /** How many fences would change. */
  changed: number;
  /** Each fence that can't be written this way, as `line N: why`. */
  bad: string[];
}

/**
 * Every ```json fence of a Markdown text. A fence keeps what stands before its
 * opening line (the indentation of a list item, the `>` of a quotation) on each of
 * its lines, and the text keeps its line endings. A fence shown inside another fence
 * (a post about Markdown) is left alone. One that isn't whole JSON, or whose lines
 * don't all start as its opening line does, is reported and not rewritten.
 */
export function formatJsonFences(markdown: string): FormattedFences {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const out: string[] = [];
  const bad: string[] = [];
  let changed = 0;
  /** The marker of a fence that is open and isn't one of ours: its lines are skipped. */
  let other: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (other !== null) {
      out.push(line);
      const close = /^[\s>]*(`{3,}|~{3,})\s*$/.exec(line);
      if (close && close[1][0] === other[0] && close[1].length >= other.length) other = null;
      continue;
    }
    const open = /^([\s>]*)```json\s*$/.exec(line);
    if (!open) {
      out.push(line);
      const any = /^[\s>]*(`{3,}|~{3,})/.exec(line);
      if (any) other = any[1];
      continue;
    }

    const prefix = open[1];
    const start = i + 1;
    const body: string[] = [];
    let closeLine: string | null = null;
    for (i++; i < lines.length; i++) {
      if (/^[\s>]*```\s*$/.test(lines[i])) {
        closeLine = lines[i];
        break;
      }
      body.push(lines[i]);
    }
    const keep = (): void => {
      out.push(line, ...body);
      if (closeLine !== null) out.push(closeLine);
    };
    if (closeLine === null) {
      bad.push(`line ${start}: the fence is never closed`);
      keep();
      continue;
    }
    if (!body.every((bodyLine) => bodyLine.startsWith(prefix) || bodyLine.trim() === '')) {
      bad.push(`line ${start}: its lines don't all start as its opening line does`);
      keep();
      continue;
    }
    const text = body.map((bodyLine) => bodyLine.slice(prefix.length)).join('\n');
    let formatted: string[];
    try {
      formatted = formatJsonText(text)
        .trimEnd()
        .split('\n')
        .map((formattedLine) => prefix + formattedLine);
    } catch (error) {
      bad.push(`line ${start}: ${(error as Error).message}`);
      keep();
      continue;
    }
    if (formatted.join('\n') !== body.join('\n')) changed++;
    out.push(line, ...formatted, closeLine);
  }
  return { text: out.join(eol), changed, bad };
}
