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

/** What the tokenizer carries from one line to the next. */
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
}

export function startYamlState(): YamlTokenState {
  return { blockPast: null, opensBlockPast: null, flow: 0, nodeColumn: 0, lastIndent: 0, opensMapping: false };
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

/**
 * The token at `pos` in a line: where it ends, and its highlight tag (null
 * for spaces). `state` carries what spans lines, and is updated in place.
 * The first call on a line has `pos` 0.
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
      if (blank || indent > state.blockPast) return { end: text.length, style: blank ? null : 'string' };
      state.blockPast = null;
    }
    state.nodeColumn = indent;
  }
  const rest = text.slice(pos);
  const space = /^\s+/.exec(rest);
  if (space) return { end: pos + space[0].length, style: null };
  const before = text.slice(0, pos);
  const end = (length: number, style: string | null): { end: number; style: string | null } => {
    const at = pos + length;
    // The line's last token before any comment: Enter after `key:` indents the next line.
    const content = text.replace(/(^|\s)#.*$/, '').trimEnd();
    if (style !== null && at >= content.length) {
      state.lastIndent = /^ */.exec(text)![0].length;
      state.opensMapping = style === 'punctuation' && content.endsWith(':') && state.flow === 0;
    }
    return { end: at, style };
  };

  // A comment starts with # at a line's start or after a space.
  if (rest.startsWith('#') && (pos === 0 || /\s$/.test(before))) return { end: text.length, style: 'comment' };
  // %YAML and other directives; --- and ... mark a document's start and end.
  if (pos === 0 && rest.startsWith('%')) return end(text.length, 'meta');
  if (pos === 0 && /^(?:---|\.\.\.)(?=\s|$)/.test(rest)) return end(3, 'meta');
  // A list item's dash.
  if (state.flow === 0 && /^\s*(?:-\s+)*$/.test(before) && /^-(?=\s|$)/.test(rest)) {
    state.nodeColumn = pos;
    return end(1, 'punctuation');
  }
  // A key: at a line's start (after any dashes), or after { or , inside braces.
  const keyPlace = state.flow === 0 ? /^\s*(?:-\s+)*$/.test(before) : /[{,[]\s*$/.test(before) || /^\s*$/.test(before);
  if (keyPlace) {
    const quoted = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*')(?=\s*:(?:\s|$|[,\]}]))/.exec(rest);
    const plain = /^[^\s#'"[\]{},:&*!|>%@`][^#]*?(?=\s*:(?:\s|$|[,\]}]))/.exec(rest);
    const key = quoted ?? plain;
    if (key) {
      state.nodeColumn = pos;
      // A merge key, `<<`, copies another mapping's keys: coloured as an alias is.
      return end(key[0].length, key[0] === '<<' ? 'meta' : 'propertyName');
    }
  }
  if (rest.startsWith(':') && /^:(?=\s|$|[,\]}])/.test(rest)) return end(1, 'punctuation');
  // Anchors (&name), aliases (*name) and tags (!!str, !name).
  const mark = /^[&*!][^\s,[\]{}]*/.exec(rest);
  if (mark) return end(mark[0].length, 'meta');
  // A | or > block: its lines, from the next, are text.
  const block = /^[|>][-+0-9]*(?=\s*(?:#.*)?$)/.exec(rest);
  if (block && state.flow === 0) {
    state.opensBlockPast = state.nodeColumn;
    return end(block[0].length, 'punctuation');
  }
  if (rest.startsWith('{') || rest.startsWith('[')) {
    state.flow += 1;
    return end(1, rest.startsWith('{') ? 'brace' : 'squareBracket');
  }
  if (rest.startsWith('}') || rest.startsWith(']')) {
    state.flow = Math.max(0, state.flow - 1);
    return end(1, rest.startsWith('}') ? 'brace' : 'squareBracket');
  }
  if (rest.startsWith(',') && state.flow > 0) return end(1, 'punctuation');
  // A quoted string, to its closing quote or the end of the line.
  const quoted = /^(?:"(?:[^"\\]|\\.)*(?:"|$)|'(?:[^']|'')*(?:'|$))/.exec(rest);
  if (quoted) return end(quoted[0].length, 'string');
  // A plain value, whole: to a comment, the line's end, or inside braces a , ] or }.
  const plain = (state.flow > 0 ? /^[^,[\]{}]*?(?=\s+#|\s*[,\]}]|\s*$)/ : /^.*?(?=\s+#|\s*$)/).exec(rest);
  const length = plain && plain[0].length > 0 ? plain[0].length : 1;
  return end(length, plainStyle(rest.slice(0, length)));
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
