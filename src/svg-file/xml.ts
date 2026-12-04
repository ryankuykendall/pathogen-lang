/**
 * The XML reader under SVG import (docs/svg-import.md; build plan decisions 3
 * and 4 in project-docs/modules/118-svg-import-build-plan.md).
 *
 * Our own, with no DOM and no dependency, so the CLI, the compile worker and
 * the language server read a file the same way and say the same thing about a
 * broken one. It is written for files from somewhere else:
 *
 * - **It drops as it reads.** `<script>`, `<foreignObject>`, elements that
 *   aren't SVG's (another tool's, or another language's), event attributes and
 *   links out of the file never reach the tree, so no later code can hand
 *   them on.
 * - **Nothing in a file can make it recurse or loop.** One pass with an
 *   explicit stack; nesting is refused past `MAX_DEPTH`; every search for an
 *   end (`-->`, a closing quote) is one `indexOf`.
 * - **It expands nothing.** The five entities XML defines and numbered
 *   characters are read; a DOCTYPE that declares entities of its own is
 *   refused, which rules out entities that grow as they're expanded.
 * - **Its only error is `SvgFileError`,** with the line and column.
 */

export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** Elements nested deeper than this are refused (docs/svg-import.md, Errors). */
export const MAX_DEPTH = 100;

/**
 * SVG's own elements that are dropped with everything inside them, by their
 * names in lower case. XML tells `<SCRIPT>` from `<script>`, and only the
 * second is a script; but a name that would be one to an HTML reader is
 * dropped all the same, whatever its capitals.
 *
 * Animation is here too. The docs say it isn't read, and its attributes
 * (`to="javascript:…"` on a `<set>` that targets `href`) are links the check
 * on `href` itself never sees.
 */
const DROPPED_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'animate',
  'set',
  'animatemotion',
  'animatetransform',
  'animatecolor',
  'discard',
]);

export interface SvgElement {
  /** The element's name without a prefix: `path` for `<path>` and for `<svg:path>`. */
  name: string;
  /**
   * Attributes as written, names with their prefixes (`inkscape:label`), in the
   * file's order, as a flat list: name, value, name, value. Read them with
   * `getAttribute`. (A list, not a Map: a file of 250,000 small elements holds
   * a quarter of the memory this way, and an element has a handful.)
   */
  attributes: readonly string[];
  children: readonly SvgElement[];
  parent: SvgElement | null;
  /** The text directly inside the element (a `<style>`'s rules, a `<tspan>`'s words); `''` when there's none. */
  text: string;
  /** Where the element's `<` is: both count from 1. */
  line: number;
  column: number;
}

/** The value of the attribute `name` as written, or `undefined` when the element doesn't have it. */
export function getAttribute(element: SvgElement, name: string): string | undefined {
  const list = element.attributes;
  for (let i = 0; i < list.length; i += 2) if (list[i] === name) return list[i + 1];
  return undefined;
}

/** The element's attribute names, in the file's order. */
export function attributeNames(element: SvgElement): string[] {
  const names: string[] = [];
  for (let i = 0; i < element.attributes.length; i += 2) names.push(element.attributes[i]);
  return names;
}

export interface SvgTree {
  root: SvgElement;
  /** Every kept element by its `id`; the first in the file wins when two share one. */
  ids: Map<string, SvgElement>;
  /** How many elements were kept. */
  elementCount: number;
}

/**
 * Something in the file that can't be read. `text` is the message without the
 * file's name; `describe(path)` gives the whole line as the docs have it:
 * `art/plate.svg line 14, col 9: </g> closes a <path> that's still open.`
 */
export class SvgFileError extends Error {
  constructor(
    readonly text: string,
    readonly line?: number,
    readonly column?: number,
  ) {
    super(SvgFileError.compose(undefined, text, line, column));
    this.name = 'SvgFileError';
  }

  describe(path: string): string {
    return SvgFileError.compose(path, this.text, this.line, this.column);
  }

  private static compose(path: string | undefined, text: string, line?: number, column?: number): string {
    const file = path ?? 'the file';
    if (line === undefined) return `${file} ${text}`;
    return `${file} line ${line}${column === undefined ? '' : `, col ${column}`}: ${text}`;
  }
}

// A name: anything up to a character that ends one in a tag. XML allows far
// fewer characters; the ones it adds to this are letters of other scripts,
// which a negative class takes without listing them.
const NAME = /[^\s<>/="'&;!?,()[\]{}]+/y;
// XML's own white space: these four and no others. A no-break space between two
// attributes is a mistake here, as it is in a browser.
const SPACE = /[ \t\r\n]*/y;
const NOT_SPACE = /[^ \t\r\n]/;
const NAME_START_OK = /^[^\d.-]/;
const ATTRIBUTE_WHITESPACE = /\r\n|[\t\n\r]/g;
const EVENT_ATTRIBUTE = /^on/i;
const HREF = /^(?:.*:)?href$/i;

/**
 * Does a link's value point inside the file: is its first character, after
 * spaces and control characters, a `#`? Only what a browser strips from the
 * front of an address is skipped. A no-break space is part of the address to a
 * browser, so one written before the `#` makes the link point out of the file;
 * trimming it here, as `trimStart()` does, would keep such a link.
 */
function pointsInside(value: string): boolean {
  let i = 0;
  while (i < value.length && value.charCodeAt(i) <= 0x20) i++;
  return value[i] === '#';
}

/** A character for a message: in quotes when it can be seen, by its number when it can't (a no-break space). */
function showCharacter(ch: string): string {
  const code = ch.codePointAt(0) ?? 0;
  if (code > 0x20 && code < 0x7f) return `"${ch}"`;
  return `the character U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

/** Every element with no children shares this one list; a list of its own is made for its first child. */
const NO_CHILDREN: readonly SvgElement[] = Object.freeze([]);
const NO_ATTRIBUTES: readonly string[] = Object.freeze([]);

const PREDEFINED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

interface Frame {
  /** The name as written, prefix and all, for matching the closing tag and for messages. */
  written: string;
  /** The kept element, or `null` when this element and all inside it are dropped. */
  element: SvgElement | null;
  /**
   * The namespaces this element itself declares, prefix → namespace with `''`
   * for the default; `null` when it declares none. What's in force is found by
   * walking up the open elements, at most `MAX_DEPTH` of them. (Not a copy of
   * the parent's with this element's added: a root with 20,000 prefixes and
   * 50,000 children that each declare one more would copy a thousand million
   * entries.)
   */
  declared: Map<string, string> | null;
  offset: number;
}

/** Read `source` as an SVG file's tree, or throw `SvgFileError`. */
export function readSvgXml(source: string): SvgTree {
  const len = source.length;
  // A byte order mark isn't part of the file's text: line 1's first column is the character after it.
  const origin = source.charCodeAt(0) === 0xfeff ? 1 : 0;
  let pos = origin;

  // One walk over the text, made a stretch at a time as places are asked for. It counts
  // lines (a line ends with \n, with \r\n, or with \r alone) and refuses the control
  // characters XML doesn't allow. No list of line starts is kept: a 50 MB file of empty
  // lines would make one of 400 MB.
  const walk = { at: origin, line: 1, lineStart: origin };
  const walkTo = (to: number): void => {
    let { at, line, lineStart } = walk;
    while (at < to) {
      const code = source.charCodeAt(at);
      if (code < 0x20) {
        if (code === 0x0a || (code === 0x0d && source.charCodeAt(at + 1) !== 0x0a)) {
          line++;
          lineStart = at + 1;
        } else if (code !== 0x09 && code !== 0x0d) {
          throw new SvgFileError(
            `a character XML doesn't allow (U+${code.toString(16).toUpperCase().padStart(4, '0')}).`,
            line,
            at - lineStart + 1,
          );
        }
      }
      at++;
    }
    walk.at = at;
    walk.line = line;
    walk.lineStart = lineStart;
  };
  const place = (offset: number): { line: number; column: number } => {
    if (offset >= walk.at) {
      walkTo(offset);
      return { line: walk.line, column: offset - walk.lineStart + 1 };
    }
    // Behind the walk: only a mistake's message asks, and only once. Count again from the start.
    let line = 1;
    let lineStart = origin;
    for (let at = origin; at < offset; at++) {
      const code = source.charCodeAt(at);
      if (code === 0x0a || (code === 0x0d && source.charCodeAt(at + 1) !== 0x0a)) {
        line++;
        lineStart = at + 1;
      }
    }
    return { line, column: offset - lineStart + 1 };
  };
  const fail = (offset: number, text: string): never => {
    const { line, column } = place(Math.min(offset, len));
    throw new SvgFileError(text, line, column);
  };
  /** As `fail`, with the line alone: for a mistake that is a whole construct's, not one character's. */
  const failLine = (offset: number, text: string): never => {
    throw new SvgFileError(text, place(Math.min(offset, len)).line);
  };

  const skipSpace = (): void => {
    SPACE.lastIndex = pos;
    SPACE.exec(source);
    pos = SPACE.lastIndex;
  };
  // One string per distinct name, however often it's written: a file has a few dozen names.
  const interned = new Map<string, string>();
  const readName = (): string => {
    NAME.lastIndex = pos;
    const match = NAME.exec(source);
    if (!match) return '';
    pos = NAME.lastIndex;
    const name = match[0];
    const known = interned.get(name);
    if (known !== undefined) return known;
    // A hostile file could make every name different; past a bound, stop remembering them.
    if (interned.size < 4096) interned.set(name, name);
    return name;
  };

  // The entities the file's DOCTYPE declares: plain text only (`skipDoctype`). Illustrator
  // declares a handful, as short names for namespace addresses.
  const entities = new Map<string, string>();
  // Plain text can't grow by holding other entities, but a long one used often still can:
  // 400,000 uses of a 2 MB entity fit in 5 MB. So what the file's own entities come to, in
  // all, is held to the file's length (or 64,000 characters, for a small file).
  const budget = { used: 0, most: Math.max(64_000, len) };

  /**
   * `&lt;` and `&#x41;` as characters. `offset` is where `raw` starts in the file, for a
   * mistake's place. `counted` is false for a second pass over the same text.
   */
  const decode = (raw: string, offset: number, counted = true): string => {
    let amp = raw.indexOf('&');
    if (amp === -1) return raw;
    let out = '';
    let from = 0;
    while (amp !== -1) {
      out += raw.slice(from, amp);
      const semi = raw.indexOf(';', amp + 1);
      const name = semi === -1 || semi - amp > 32 ? '' : raw.slice(amp + 1, semi);
      if (name === '' || /[\s&<]/.test(name)) {
        return fail(offset + amp, "an & that doesn't start an entity. For the character itself, write &amp;.");
      }
      if (name.startsWith('#')) {
        const hex = name[1] === 'x';
        const digits = name.slice(hex ? 2 : 1);
        // Any number of digits (zeros in front are allowed); one too large fails the range below.
        const code = (hex ? /^[0-9A-Fa-f]+$/ : /^[0-9]+$/).test(digits) ? parseInt(digits, hex ? 16 : 10) : -1;
        const valid =
          (code >= 0x20 && code <= 0xd7ff) ||
          (code >= 0xe000 && code <= 0x10ffff && code !== 0xfffe && code !== 0xffff);
        if (!valid && code !== 0x9 && code !== 0xa && code !== 0xd) {
          return fail(offset + amp, `&${name}; isn't a character.`);
        }
        out += String.fromCodePoint(code);
      } else if (Object.hasOwn(PREDEFINED, name)) {
        out += PREDEFINED[name];
      } else if (entities.has(name)) {
        const value = entities.get(name)!;
        if (counted) {
          budget.used += value.length;
          if (budget.used > budget.most) {
            return fail(
              offset + amp,
              "this file's entities come to more text than the file itself, which Pathogen doesn't read. Save the file again as plain SVG.",
            );
          }
        }
        out += value;
      } else {
        return fail(
          offset + amp,
          `&${name}; isn't an entity XML has. It has &lt; &gt; &amp; &quot; and &apos;; for any other character, write the character itself.`,
        );
      }
      from = semi + 1;
      amp = raw.indexOf('&', from);
    }
    return out + raw.slice(from);
  };

  const stack: Frame[] = [];
  const ids = new Map<string, SvgElement>();
  // Held in an object because the functions below set them: TypeScript doesn't follow
  // a plain variable into a closure, and would take `root` for null to the end.
  const state: { root: SvgElement | null; rootClosed: boolean; sawDoctype: boolean; elementCount: number } = {
    root: null,
    rootClosed: false,
    sawDoctype: false,
    elementCount: 0,
  };

  /** Text between tags: kept on the open element when it's kept, refused outside the root. */
  const takeText = (raw: string, offset: number, isCData: boolean): void => {
    if (stack.length === 0) {
      const at = raw.search(NOT_SPACE);
      if (at === -1 && !isCData) return;
      const where = offset + Math.max(at, 0);
      if (state.rootClosed) fail(where, 'there is text after the closing </svg>.');
      fail(
        where,
        'there is text before the first element. An SVG file starts with <svg, after an optional <?xml … ?> line.',
      );
    }
    const element = stack[stack.length - 1].element;
    if (!isCData) {
      const stray = raw.indexOf(']]>');
      if (stray !== -1) {
        fail(offset + stray, 'a ]]> with no <![CDATA[ before it. For the characters themselves, write ]]&gt;.');
      }
    }
    // Entities are checked even in text that's dropped: the file is well formed or it isn't.
    // CDATA is text as written, with nothing in it read as an entity.
    const text = isCData ? raw : decode(raw, offset);
    if (!element) return;
    // Space between two elements isn't text, so an indented file doesn't fill every group
    // with its own indentation. Space after text has begun is part of it (`a<!-- --> b`).
    if (element.text === '' && !isCData && !NOT_SPACE.test(text)) return;
    element.text += text.includes('\r') ? text.replace(/\r\n?/g, '\n') : text;
  };

  /**
   * An `<!ENTITY …>` declaration at `pos`. One whose value is plain text is kept;
   * any other kind is refused, by name:
   *
   * - a value that holds `&` or `%`, which is how one entity uses another: the way a
   *   few lines grow to gigabytes;
   * - a value that holds `<`: markup, which this reader takes from the file's own
   *   text and nowhere else;
   * - `SYSTEM` or `PUBLIC`: text from another file or address;
   * - `<!ENTITY % …>`: an entity for the DOCTYPE's own use.
   */
  const readEntity = (): void => {
    const at = pos;
    const refuse = (name: string): never =>
      failLine(
        at,
        `the entity "${name}" in this file's DOCTYPE isn't plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.`,
      );
    pos += 8;
    if (pos >= len || NOT_SPACE.test(source[pos])) return refuse('');
    skipSpace();
    if (source[pos] === '%') {
      pos++;
      skipSpace();
      return refuse(`% ${readName()}`);
    }
    const name = readName();
    skipSpace();
    const quote = source[pos];
    if (name === '' || (quote !== '"' && quote !== "'")) return refuse(name);
    const end = source.indexOf(quote, pos + 1);
    if (end === -1) return refuse(name);
    const value = source.slice(pos + 1, end);
    if (/[&%<]/.test(value)) return refuse(name);
    pos = end + 1;
    skipSpace();
    if (source[pos] !== '>') return refuse(name);
    pos++;
    // The first declaration of a name is the one that counts, and XML's own five can't be changed.
    if (!entities.has(name) && !Object.hasOwn(PREDEFINED, name)) {
      entities.set(name, value.includes('\r') ? value.replace(/\r\n?/g, '\n') : value);
    }
  };

  /** Skip a DOCTYPE, reading the entities it declares. `pos` is just past `<!DOCTYPE`. */
  const skipDoctype = (start: number): void => {
    let inSubset = false;
    while (pos < len) {
      const ch = source[pos];
      if (ch === '"' || ch === "'") {
        const end = source.indexOf(ch, pos + 1);
        if (end === -1) break;
        pos = end + 1;
      } else if (source.startsWith('<!--', pos)) {
        const end = source.indexOf('-->', pos + 4);
        if (end === -1) break;
        pos = end + 3;
      } else if (source.startsWith('<?', pos)) {
        // An instruction's text is its own: a quote in it doesn't open a quoted string.
        const end = source.indexOf('?>', pos + 2);
        if (end === -1) break;
        pos = end + 2;
      } else if (inSubset && source.startsWith('<!ENTITY', pos)) {
        readEntity();
      } else if (ch === '[' && !inSubset) {
        inSubset = true;
        pos++;
      } else if (ch === ']' && inSubset) {
        inSubset = false;
        pos++;
      } else if (ch === '>' && !inSubset) {
        pos++;
        return;
      } else {
        pos++;
      }
    }
    fail(start, 'the DOCTYPE that starts here is never closed.');
  };

  const openElement = (start: number): void => {
    const written = readName();
    if (written === '' || !NAME_START_OK.test(written)) {
      fail(start, "a < that doesn't start a tag. For the character itself, write &lt;.");
    }
    if (state.rootClosed) {
      fail(start, `a second element, <${written}>, after the closing </svg>. An SVG file has one <svg>.`);
    }
    if (stack.length >= MAX_DEPTH) {
      failLine(start, `elements are nested more than ${MAX_DEPTH} deep, which Pathogen doesn't read.`);
    }

    // Attributes, as written: name, value, name, value.
    const raw: string[] = [];
    // A name seen twice is a mistake. A handful are compared one by one; past that a
    // Set, so 100,000 attributes on one element can't cost 100,000 squared.
    let seen: Set<string> | null = null;
    const isRepeat = (name: string): boolean => {
      if (seen) return seen.has(name);
      for (let i = 0; i < raw.length; i += 2) if (raw[i] === name) return true;
      return false;
    };
    let selfClosing = false;
    for (;;) {
      const before = pos;
      skipSpace();
      if (pos >= len) fail(start, `the tag <${written}> that starts here is never finished with >.`);
      if (source[pos] === '>') {
        pos++;
        break;
      }
      if (source[pos] === '/') {
        if (source[pos + 1] !== '>') fail(pos, `in <${written}>, a / that isn't followed by >.`);
        pos += 2;
        selfClosing = true;
        break;
      }
      const nameAt = pos;
      const name = readName();
      if (name === '' || !NAME_START_OK.test(name)) {
        fail(nameAt, `in <${written}>, ${showCharacter(source[nameAt])} where an attribute's name or > should be.`);
      }
      if (before === nameAt) fail(nameAt, `in <${written}>, the attribute ${name} needs a space before it.`);
      skipSpace();
      if (source[pos] !== '=') fail(nameAt, `in <${written}>, the attribute ${name} has no value. Write ${name}="…".`);
      pos++;
      skipSpace();
      const quote = source[pos];
      if (quote !== '"' && quote !== "'") {
        fail(pos, `in <${written}>, the value of ${name} isn't in quotes. Write ${name}="…".`);
      }
      const valueAt = pos + 1;
      const end = source.indexOf(quote, valueAt);
      if (end === -1)
        fail(pos, `in <${written}>, the value of ${name} that starts here is never closed with ${quote}.`);
      pos = end + 1;
      if (isRepeat(name)) fail(nameAt, `<${written}> has the attribute ${name} twice.`);
      let value = source.slice(valueAt, end);
      const lt = value.indexOf('<');
      if (lt !== -1) {
        fail(valueAt + lt, `in <${written}>, the value of ${name} holds a <. Inside a value, write &lt;.`);
      }
      // XML's rule: a line break or a tab written inside a value reads as a space, and one
      // written as a number (`&#10;`) stays what it is. So the spaces first, then the entities.
      ATTRIBUTE_WHITESPACE.lastIndex = 0;
      if (ATTRIBUTE_WHITESPACE.test(value)) {
        // Replacing \r\n by one space moves what follows it; a mistake's place is the raw text's.
        if (value.includes('&')) decode(value, valueAt, false);
        ATTRIBUTE_WHITESPACE.lastIndex = 0;
        value = decode(value.replace(ATTRIBUTE_WHITESPACE, ' '), valueAt);
      } else {
        value = decode(value, valueAt);
      }
      raw.push(name, value);
      if (seen) seen.add(name);
      else if (raw.length === 32) {
        seen = new Set();
        for (let i = 0; i < raw.length; i += 2) seen.add(raw[i]);
      }
    }

    // The namespaces this element declares. `xmlns:` with nothing after the colon declares nothing.
    const parentFrame = stack[stack.length - 1] as Frame | undefined;
    let declared: Map<string, string> | null = null;
    for (let i = 0; i < raw.length; i += 2) {
      const name = raw[i];
      if (name !== 'xmlns' && !name.startsWith('xmlns:')) continue;
      if (name.length === 6) continue;
      declared ??= new Map();
      declared.set(name === 'xmlns' ? '' : name.slice(6), raw[i + 1]);
    }
    /** The namespace a prefix stands for here: this element's own declaration, or the nearest one above. */
    const namespaceOf = (prefix: string): string | undefined => {
      const own = declared?.get(prefix);
      if (own !== undefined) return own;
      for (let i = stack.length - 1; i >= 0; i--) {
        const above = stack[i].declared?.get(prefix);
        if (above !== undefined) return above;
      }
      return undefined;
    };

    // Is it one of SVG's elements? In SVG's namespace, or with no prefix where no
    // default namespace is declared (a hand-written file that leaves xmlns out).
    // A name with two colons isn't a name with a prefix, and isn't SVG's.
    const colon = written.indexOf(':');
    const prefix = colon === -1 ? '' : written.slice(0, colon);
    const local = colon === -1 ? written : written.slice(colon + 1);
    const namespace = namespaceOf(prefix);
    const isSvg = !local.includes(':') && (namespace === SVG_NAMESPACE || (namespace === undefined && prefix === ''));

    if (!parentFrame && (!isSvg || local !== 'svg')) {
      throw new SvgFileError(`isn't an SVG file: its first element is <${written}>, not <svg>.`);
    }

    const parentDropped = parentFrame?.element === null;
    let element: SvgElement | null = null;
    if (!parentDropped && isSvg && !DROPPED_ELEMENTS.has(local.toLowerCase())) {
      let attributes: string[] = raw;
      let id: string | undefined;
      for (let i = 0; i < raw.length; i += 2) {
        const name = raw[i];
        const value = raw[i + 1];
        const dropped =
          name === 'xmlns' ||
          name.startsWith('xmlns:') ||
          // An event attribute: onload, onclick and the rest.
          EVENT_ATTRIBUTE.test(name) ||
          // A link out of the file, under any prefix and in any capitals. One inside it
          // (`#fade`) is kept: a <use> and a gradient need it.
          (HREF.test(name) && !pointsInside(value));
        if (dropped) {
          // The first one dropped: copy what was kept so far, and keep by hand from here.
          if (attributes === raw) attributes = raw.slice(0, i);
          continue;
        }
        if (attributes !== raw) attributes.push(name, value);
        if (name === 'id') id = value;
      }
      const { line, column } = place(start);
      const parent = parentFrame ? parentFrame.element : null;
      // A list built by push keeps room to grow, some 130 bytes of it. A copy is cut to
      // size, which over 250,000 small elements is half of what the tree holds.
      const kept = attributes.length === 0 ? NO_ATTRIBUTES : attributes.slice();
      element = { name: local, attributes: kept, children: NO_CHILDREN, parent, text: '', line, column };
      if (parent) {
        if (parent.children === NO_CHILDREN) parent.children = [element];
        else (parent.children as SvgElement[]).push(element);
      } else {
        state.root = element;
      }
      state.elementCount++;
      if (id !== undefined && id !== '' && !ids.has(id)) ids.set(id, element);
    }

    if (selfClosing) {
      if (!parentFrame) state.rootClosed = true;
      return;
    }
    stack.push({ written, element, declared, offset: start });
  };

  const closeElement = (start: number): void => {
    pos = start + 2;
    const written = readName();
    skipSpace();
    if (written === '' || source[pos] !== '>') fail(start, 'a closing tag that starts here is never finished with >.');
    pos++;
    const open = stack[stack.length - 1] as Frame | undefined;
    if (!open) return fail(start, `</${written}> has nothing to close: no element is open here.`);
    if (open.written !== written) fail(start, `</${written}> closes a <${open.written}> that's still open.`);
    stack.pop();
    if (stack.length === 0) state.rootClosed = true;
  };

  while (pos < len) {
    const lt = source.indexOf('<', pos);
    if (lt === -1) {
      takeText(source.slice(pos), pos, false);
      pos = len;
      break;
    }
    if (lt > pos) takeText(source.slice(pos, lt), pos, false);
    pos = lt;

    if (source.startsWith('<!--', pos)) {
      const end = source.indexOf('-->', pos + 4);
      if (end === -1) fail(pos, 'the comment that starts here is never closed with -->.');
      // XML keeps -- for a comment's end: one before that is a mistake (and so is --->).
      const dashes = source.indexOf('--', pos + 4);
      if (dashes < end) fail(dashes, 'a -- inside a comment. XML keeps -- for the end of one: -->.');
      pos = end + 3;
    } else if (source.startsWith('<![CDATA[', pos)) {
      const end = source.indexOf(']]>', pos + 9);
      if (end === -1) fail(pos, 'the <![CDATA[ that starts here is never closed with ]]>.');
      takeText(source.slice(pos + 9, end), pos, true);
      pos = end + 3;
    } else if (source.startsWith('<?', pos)) {
      const end = source.indexOf('?>', pos + 2);
      if (end === -1) fail(pos, 'the <? that starts here is never closed with ?>.');
      pos = end + 2;
    } else if (source.startsWith('<!DOCTYPE', pos) && (pos + 9 >= len || !NOT_SPACE.test(source[pos + 9]))) {
      if (state.root || stack.length > 0) fail(pos, 'a DOCTYPE comes before the first element, not here.');
      if (state.sawDoctype) fail(pos, 'a second DOCTYPE. A file has one.');
      state.sawDoctype = true;
      const start = pos;
      pos += 9;
      skipDoctype(start);
    } else if (source[pos + 1] === '/') {
      closeElement(pos);
    } else {
      const start = pos;
      pos++;
      openElement(start);
    }
  }

  if (stack.length > 0) {
    const open = stack[stack.length - 1];
    const { line } = place(open.offset);
    fail(len, `the file ends with <${open.written}> (line ${line}) still open.`);
  }
  if (!state.root) throw new SvgFileError("isn't an SVG file: it has no elements.");
  // Finish the walk: a character XML doesn't allow, anywhere after the last element, is still refused.
  walkTo(len);
  return { root: state.root, ids, elementCount: state.elementCount };
}
