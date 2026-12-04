/**
 * An evaluation, not shipped code: the reader of src/svg-file/xml.ts built on
 * the `saxes` library instead of our own tokenizer (note 121).
 *
 * saxes does the XML: characters, tags, attributes, entities, namespaces,
 * well-formedness. What is left to write is here: the tree, what's dropped as
 * the file is read, the depth limit, the DOCTYPE's entities, the id index, and
 * turning its errors into ours.
 *
 * Self-contained on purpose (its own types and error class), so a bundle of
 * this file measures what the library route would add.
 */
import { SaxesParser } from 'saxes';

import type { SaxesTagNS } from 'saxes';

export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
export const MAX_DEPTH = 100;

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
const EVENT_ATTRIBUTE = /^on/i;
const HREF = /^(?:.*:)?href$/i;
const NOT_SPACE = /[^ \t\r\n]/;

export interface SaxesElement {
  name: string;
  attributes: readonly string[];
  children: readonly SaxesElement[];
  parent: SaxesElement | null;
  text: string;
  line: number;
  column: number;
}

export interface SaxesTree {
  root: SaxesElement;
  ids: Map<string, SaxesElement>;
  elementCount: number;
}

export class SaxesFileError extends Error {
  constructor(
    readonly text: string,
    readonly line?: number,
    readonly column?: number,
  ) {
    super(line === undefined ? text : `line ${line}${column === undefined ? '' : `, col ${column}`}: ${text}`);
    this.name = 'SaxesFileError';
  }
}

function pointsInside(value: string): boolean {
  let i = 0;
  while (i < value.length && value.charCodeAt(i) <= 0x20) i++;
  return value[i] === '#';
}

const NO_CHILDREN: readonly SaxesElement[] = Object.freeze([]);
const NO_ATTRIBUTES: readonly string[] = Object.freeze([]);

interface Frame {
  element: SaxesElement | null;
}

export function readSvgXmlWithSaxes(source: string): SaxesTree {
  const parser = new SaxesParser({ xmlns: true, position: true });
  const stack: Frame[] = [];
  const ids = new Map<string, SaxesElement>();
  const state: { root: SaxesElement | null; elementCount: number; startLine: number; startColumn: number } = {
    root: null,
    elementCount: 0,
    startLine: 1,
    startColumn: 1,
  };

  // saxes reports a mistake and reads on. The first one is the file's; stop there.
  parser.on('error', (err) => {
    // Its message is "line:column: text" (with a file name in front when one is given).
    const match = /^(?:[^:]*:)?(\d+):(\d+): ([\s\S]*)$/.exec(err.message);
    if (match) throw new SaxesFileError(match[3], Number(match[1]), Number(match[2]) + 1);
    throw new SaxesFileError(err.message);
  });

  parser.on('doctype', (doctype) => {
    if (doctype.includes('<!ENTITY')) {
      throw new SaxesFileError(
        "this file declares entities in its DOCTYPE, which Pathogen doesn't read. Save it again as plain SVG.",
        parser.line,
      );
    }
  });

  // The tag's name is known here, before its attributes: the nearest thing to where its < is.
  parser.on('opentagstart', (tag) => {
    state.startLine = parser.line;
    // saxes has read the name and the character after it by now.
    state.startColumn = parser.column - tag.name.length - 1;
    if (stack.length >= MAX_DEPTH) {
      throw new SaxesFileError(
        `elements are nested more than ${MAX_DEPTH} deep, which Pathogen doesn't read.`,
        parser.line,
      );
    }
  });

  parser.on('opentag', (tag: SaxesTagNS) => {
    const parentFrame = stack[stack.length - 1] as Frame | undefined;
    const isSvg = tag.uri === SVG_NAMESPACE || (tag.uri === '' && tag.prefix === '');
    if (!parentFrame && (!isSvg || tag.local !== 'svg')) {
      throw new SaxesFileError(`isn't an SVG file: its first element is <${tag.name}>, not <svg>.`);
    }
    let element: SaxesElement | null = null;
    if (parentFrame?.element !== null && isSvg && !DROPPED_ELEMENTS.has(tag.local.toLowerCase())) {
      const attributes: string[] = [];
      let id: string | undefined;
      for (const name in tag.attributes) {
        const value = tag.attributes[name].value;
        const dropped =
          name === 'xmlns' ||
          name.startsWith('xmlns:') ||
          EVENT_ATTRIBUTE.test(name) ||
          (HREF.test(name) && !pointsInside(value));
        if (!dropped) {
          attributes.push(name, value);
          if (name === 'id') id = value;
        }
      }
      const parent = parentFrame ? parentFrame.element : null;
      element = {
        name: tag.local,
        attributes: attributes.length === 0 ? NO_ATTRIBUTES : attributes.slice(),
        children: NO_CHILDREN,
        parent,
        text: '',
        line: state.startLine,
        column: state.startColumn,
      };
      if (parent) {
        if (parent.children === NO_CHILDREN) parent.children = [element];
        else (parent.children as SaxesElement[]).push(element);
      } else {
        state.root = element;
      }
      state.elementCount++;
      if (id !== undefined && id !== '' && !ids.has(id)) ids.set(id, element);
    }
    // saxes sends closetag for a self-closing tag too, so every opentag is pushed.
    stack.push({ element });
  });

  parser.on('closetag', () => {
    stack.pop();
  });

  const takeText = (text: string, isCData: boolean): void => {
    const element = stack[stack.length - 1]?.element;
    if (!element) return;
    if (element.text === '' && !isCData && !NOT_SPACE.test(text)) return;
    element.text += text;
  };
  parser.on('text', (text) => takeText(text, false));
  parser.on('cdata', (text) => takeText(text, true));

  parser.write(source).close();
  if (!state.root) throw new SaxesFileError("isn't an SVG file: it has no elements.");
  return { root: state.root, ids, elementCount: state.elementCount };
}
