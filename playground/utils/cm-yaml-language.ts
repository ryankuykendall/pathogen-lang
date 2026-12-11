// YAML's colours (YAML import, note 135, decision 8; mockups v1 1a): keys,
// strings, numbers, true/false, null, comments, anchors and aliases, as
// JSON's tokenizer colours a JSON file (cm-json-language.ts), with its tag
// names, so the editor's theme colours both alike. A small tokenizer behind
// CodeMirror's StreamLanguage, used by the editor, the read-only viewer and a
// published page's View source (<source-files>). It colours; it never reads
// the file: mistakes are the reader's (src/data/yaml-reader.ts), in the
// data checker's worker.
//
// A value is coloured by what it reads as under YAML 1.2, whole: `12` is a
// number, `12 apples` a string, `NO` a string (docs/data-import.md "YAML").

/**
 * Whether `path` is a YAML file (`.yaml`, `.yml`), by the engine's own table:
 * the playground's library, or the highlight bundle a published page loads.
 */
export function isYamlPath(
  path: string,
  engine: { dataFormatOf?: (path: string) => string | null } | undefined = (
    globalThis as { PathogenLang?: { dataFormatOf?: (path: string) => string | null } }
  ).PathogenLang,
): boolean {
  return engine?.dataFormatOf?.(path) === 'yaml';
}

/** What the tokenizer carries from one line to the next, and along a line. */
export interface YamlTokenState {
  /** Inside a `|` or `>` block: the column its lines must start past. Null outside one. */
  blockPast: number | null;
  /** A `|` or `>` on this line opens a block from the next line, past this column. */
  opensBlockPast: number | null;
  /** How deep inside `[ ]` and `{ }` the text is: inside, a `,` ends a value. */
  flow: number;
  /** Where the current line's key or `- ` item starts: a block it opens takes lines past it. */
  nodeColumn: number;
  /** The indentation of the last line with text, and whether it ends in a key with no value, for Enter. */
  lastIndent: number;
  opensMapping: boolean;
  // Along the current line, so no token reads back over the text before it (a long line stays linear):
  /** Only spaces and list dashes so far: a key may start here. */
  lineStart: boolean;
  /** The last character of the last token, spaces aside: after `{`, `[` or `,` a key may start. */
  lastChar: string;
  /** Where the line's text ends, before a comment and trailing spaces; and whether it ends in `:`. */
  contentEnd: number;
  endsInColon: boolean;
}

export function startYamlState(): YamlTokenState {
  return {
    blockPast: null,
    opensBlockPast: null,
    flow: 0,
    nodeColumn: 0,
    lastIndent: 0,
    opensMapping: false,
    lineStart: true,
    lastChar: '',
    contentEnd: 0,
    endsInColon: false,
  };
}

export function copyYamlState(state: YamlTokenState): YamlTokenState {
  return { ...state };
}

const NUMBER =
  /^(?:[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?|0x[0-9a-fA-F]+|0o[0-7]+|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/;
const BOOL = /^(?:true|True|TRUE|false|False|FALSE)$/;
const NULL = /^(?:null|Null|NULL|~)$/;

/** A plain value's colour, by what YAML 1.2 reads it as. */
function plainStyle(scalar: string): string {
  if (NUMBER.test(scalar)) return 'number';
  if (BOOL.test(scalar)) return 'bool';
  if (NULL.test(scalar)) return 'null';
  return 'string';
}

// Each pattern is sticky (`y`): it matches at `pos` and reads only forward.
const SPACE = /\s+/y;
const DOCUMENT_MARK = /(?:---|\.\.\.)(?=\s|$)/y;
const DASH = /-(?=\s|$)/y;
const QUOTED_KEY = /(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*')(?=[ \t]*:(?:\s|$|[,\]}]))/y;
// A plain key: `#` belongs to it unless a space comes before it (`a#b: 1`); spaces inside it are kept.
const BLOCK_KEY = /[^\s#'"[\]{},:&*!|>%@`](?:[^\s]|[ \t]+(?![\s#]))*?(?=[ \t]*:(?:\s|$))/y;
// Inside braces or brackets, a key also stops at , [ ] { and }.
const FLOW_KEY = /[^\s#'"[\]{},:&*!|>%@`](?:[^\s,[\]{}]|[ \t]+(?![\s#,[\]{}]))*?(?=[ \t]*:(?:\s|$|[,\]}]))/y;
const COLON = /:(?=\s|$|[,\]}])/y;
const MARK = /[&*!][^\s,[\]{}]*/y;
const BLOCK_OPENER = /[|>][-+0-9]*(?=[ \t]*(?:#.*)?$)/y;
const QUOTED = /"(?:[^"\\]|\\.)*(?:"|$)|'(?:[^']|'')*(?:'|$)/y;
const BLOCK_VALUE = /.*?(?=[ \t]+#|[ \t]*$)/y;
const FLOW_VALUE = /[^,[\]{}]*?(?=[ \t]+#|[ \t]*[,\]}]|[ \t]*$)/y;

/** What `pattern` matches at `pos`, or null. */
function matchAt(pattern: RegExp, text: string, pos: number): string | null {
  pattern.lastIndex = pos;
  const found = pattern.exec(text);
  return found ? found[0] : null;
}

/**
 * The token at `pos` in a line: where it ends, and its highlight tag (null
 * for spaces). `state` carries what spans lines, and what came before on the
 * line, and is updated in place. The first call on a line has `pos` 0.
 */
export function nextYamlToken(text: string, pos: number, state: YamlTokenState): { end: number; style: string | null } {
  if (pos === 0) {
    const indent = /^ */.exec(text)![0].length;
    const blank = /^\s*$/.test(text);
    if (state.opensBlockPast !== null) {
      state.blockPast = state.opensBlockPast;
      state.opensBlockPast = null;
    }
    // A block's lines, blank ones too, are text: it ends at the first line with text not past its column.
    if (state.blockPast !== null) {
      if (blank || indent > state.blockPast) return { end: Math.max(text.length, 1), style: blank ? null : 'string' };
      state.blockPast = null;
    }
    // A line of spaces changes nothing, Enter's indentation included.
    if (blank) return { end: Math.max(text.length, 1), style: null };
    state.nodeColumn = indent;
    state.lineStart = true;
    state.lastChar = '';
    const content = text.replace(/(^|\s)#.*$/, '').trimEnd();
    state.contentEnd = content.length;
    state.endsInColon = content.endsWith(':');
  }
  const space = matchAt(SPACE, text, pos);
  if (space !== null) return { end: pos + space.length, style: null };
  const end = (length: number, style: string, keepsLineStart = false): { end: number; style: string | null } => {
    const at = pos + length;
    state.lastChar = text[at - 1];
    if (!keepsLineStart) state.lineStart = false;
    // The line's last token before any comment: Enter after `key:` indents the next line.
    if (at >= state.contentEnd) {
      state.lastIndent = /^ */.exec(text)![0].length;
      state.opensMapping = style === 'punctuation' && state.endsInColon && state.flow === 0;
    }
    return { end: at, style };
  };
  const char = text[pos];

  // A comment starts with # at a line's start or after a space.
  if (char === '#' && (pos === 0 || /\s/.test(text[pos - 1]))) return { end: text.length, style: 'comment' };
  // %YAML and other directives; --- and ... mark a document's start and end, and close any open braces.
  if (pos === 0 && char === '%') return end(text.length, 'meta');
  if (pos === 0 && matchAt(DOCUMENT_MARK, text, 0) !== null) {
    state.flow = 0;
    return end(3, 'meta');
  }
  // A list item's dash.
  if (state.flow === 0 && state.lineStart && matchAt(DASH, text, pos) !== null) {
    state.nodeColumn = pos;
    return end(1, 'punctuation', true);
  }
  // A key: at a line's start (after any dashes), or after {, [ or , inside braces.
  const keyPlace = state.flow === 0 ? state.lineStart : state.lineStart || '{[,'.includes(state.lastChar);
  if (keyPlace) {
    const key = matchAt(QUOTED_KEY, text, pos) ?? matchAt(state.flow === 0 ? BLOCK_KEY : FLOW_KEY, text, pos);
    if (key !== null) {
      state.nodeColumn = pos;
      // A merge key, `<<`, copies another mapping's keys: coloured as an alias is.
      return end(key.length, key === '<<' ? 'meta' : 'propertyName');
    }
  }
  if (char === ':' && matchAt(COLON, text, pos) !== null) return end(1, 'punctuation');
  // Anchors (&name), aliases (*name) and tags (!!str, !name).
  const mark = matchAt(MARK, text, pos);
  if (mark !== null) return end(mark.length, 'meta');
  // A | or > block: its lines, from the next, are text.
  if (state.flow === 0) {
    const opener = matchAt(BLOCK_OPENER, text, pos);
    if (opener !== null) {
      state.opensBlockPast = state.nodeColumn;
      return end(opener.length, 'punctuation');
    }
  }
  if (char === '{' || char === '[') {
    state.flow += 1;
    return end(1, char === '{' ? 'brace' : 'squareBracket');
  }
  if (char === '}' || char === ']') {
    state.flow = Math.max(0, state.flow - 1);
    return end(1, char === '}' ? 'brace' : 'squareBracket');
  }
  if (char === ',' && state.flow > 0) return end(1, 'punctuation');
  // A quoted string, to its closing quote or the end of the line.
  const quoted = matchAt(QUOTED, text, pos);
  if (quoted !== null) return end(quoted.length, 'string');
  // A plain value, whole: to a comment, the line's end, or inside braces a , ] or }.
  const plain = matchAt(state.flow > 0 ? FLOW_VALUE : BLOCK_VALUE, text, pos);
  const length = plain !== null && plain.length > 0 ? plain.length : 1;
  return end(length, plainStyle(text.slice(pos, pos + length)));
}

/** The slice of CodeMirror's StringStream the tokenizer reads and moves. */
interface StringStreamLike {
  string: string;
  pos: number;
}

/** The parts of @codemirror/language this needs. */
export interface YamlStreamLanguageModule {
  StreamLanguage: {
    define: (spec: {
      name: string;
      startState: () => YamlTokenState;
      copyState: (state: YamlTokenState) => YamlTokenState;
      token: (stream: StringStreamLike, state: YamlTokenState) => string | null;
      indent: (state: YamlTokenState) => number | null;
      languageData: Record<string, unknown>;
    }) => unknown;
  };
}

/** The indentation Enter gives the next line: the last line's, two more after a key with no value. */
export function yamlIndent(state: YamlTokenState): number {
  return state.lastIndent + (state.opensMapping ? 2 : 0);
}

/** A CodeMirror language for YAML, from the editor's own @codemirror/language. */
export function yamlLanguage(language: YamlStreamLanguageModule): unknown {
  return language.StreamLanguage.define({
    name: 'yaml',
    startState: startYamlState,
    copyState: copyYamlState,
    token(stream, state) {
      const { end, style } = nextYamlToken(stream.string, stream.pos, state);
      stream.pos = end;
      return style;
    },
    indent: yamlIndent,
    // Toggle comment writes `# `; a quote typed after a letter isn't paired (it's, don't).
    languageData: { commentTokens: { line: '#' } },
  });
}
