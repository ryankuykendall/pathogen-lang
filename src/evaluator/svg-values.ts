/**
 * The members of an imported SVG file and of its elements
 * (docs/svg-import.md "The document", "An element"), over the reading in
 * src/svg-file/.
 *
 * Every function here throws a plain `Error` with the message as the docs
 * word it; the evaluator adds the line. Nothing from the file is handed on as
 * markup: what comes out is numbers (a PathBlock), text (an attribute, a
 * property as written), and a style whose every value has passed the same
 * check a style a person writes passes.
 */
import { markData } from './module-runtime';
import { validateCSSValue } from './sanitize';
import { levenshtein } from '../language-services/edit-distance';
import { SvgShapeError } from '../svg-file/document';
import { describeElement, PaintError } from '../svg-file/paint';
import { matches, namesIn, parseSelector, selectAll, SelectorError } from '../svg-file/selectors';
import { elementValue, isSvgDocumentValue } from '../svg-file/value';
import { getAttribute, SvgFileError } from '../svg-file/xml';

import type { ArrayValue, ObjectValue, PathBlockCommand, PathBlockValue, StyleBlockValue, Value } from './types';
import type { SelectorList } from '../svg-file/selectors';
import type { SvgDocumentValue, SvgValue } from '../svg-file/value';
import type { SvgElement } from '../svg-file/xml';

const DOCUMENT_PROPERTIES = ['viewBox', 'width', 'height'];
const DOCUMENT_METHODS = ['querySelector', 'querySelectorAll', 'toPathBlock', 'boundingBox'];
const ELEMENT_PROPERTIES = ['tagName', 'id', 'classes', 'styles', 'computedStyles'];
const ELEMENT_METHODS = ['getAttribute', 'toPathBlock', 'boundingBox', 'querySelector', 'querySelectorAll'];

/** `a, b and c`. */
function wordsAnd(words: readonly string[]): string {
  return words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** The document a value belongs to, and the element it stands for (the root, for the document). */
function parts(value: SvgValue): { owner: SvgDocumentValue; element: SvgElement } {
  return isSvgDocumentValue(value)
    ? { owner: value, element: value.document.root }
    : { owner: value.owner, element: value.element };
}

/** What a message calls the value: `an SVG file`, `an SVG element`. */
function kindOf(value: SvgValue): string {
  return isSvgDocumentValue(value) ? 'an SVG file' : 'an SVG element';
}

/** How a value prints in a log or in text: the file's name, or the element as the file writes its tag. */
export function describeSvgValue(value: SvgValue): string {
  return isSvgDocumentValue(value) ? `SVG file ${value.label}` : describeElement(value.element);
}

/** Run a reading, with the reader's own errors turned into messages that name the file. */
function reading<T>(owner: SvgDocumentValue, run: () => T): T {
  try {
    return run();
  } catch (err) {
    if (err instanceof SvgShapeError || err instanceof PaintError || err instanceof SvgFileError) {
      throw new Error(err.describe(owner.label));
    }
    throw err;
  }
}

function objectOf(entries: [string, Value][]): ObjectValue {
  return { type: 'ObjectValue', properties: new Map(entries) };
}

const boxValue = (box: { x: number; y: number; width: number; height: number }): ObjectValue =>
  objectOf([
    ['x', box.x],
    ['y', box.y],
    ['width', box.width],
    ['height', box.height],
  ]);

/**
 * A value read from the file, fixed as the file's data is (docs/svg-import.md
 * "What you import is fixed"): changing it is the docs' error, where an
 * unmarked copy would take the change and quietly lose it at the next read.
 */
function fixed<T extends ArrayValue | ObjectValue>(value: T, owner: SvgDocumentValue): T {
  markData(value, owner.path);
  return value;
}

/** `value.property`. */
export function svgMember(value: SvgValue, property: string): Value {
  const { owner, element } = parts(value);
  const document = owner.document;

  if (isSvgDocumentValue(value)) {
    switch (property) {
      case 'viewBox': {
        const box = document.viewBox();
        return box === null ? null : fixed(boxValue(box), owner);
      }
      case 'width':
      case 'height':
        return document.size(property);
      default:
        break;
    }
  } else {
    switch (property) {
      case 'tagName':
        return element.name;
      case 'id':
        return getAttribute(element, 'id') ?? null;
      case 'classes': {
        const written = getAttribute(element, 'class') ?? '';
        const words = written.split(/[ \t\n\r\f]+/).filter((word) => word !== '');
        return fixed({ type: 'ArrayValue', elements: words }, owner);
      }
      case 'styles':
        return stylesOf(owner, element);
      case 'computedStyles':
        return fixed(objectOf(reading(owner, () => document.paint.written(element))), owner);
      default:
        break;
    }
  }

  const properties = isSvgDocumentValue(value) ? DOCUMENT_PROPERTIES : ELEMENT_PROPERTIES;
  const methods = isSvgDocumentValue(value) ? DOCUMENT_METHODS : ELEMENT_METHODS;
  if (methods.includes(property)) {
    throw new Error(`${property} is a method of ${kindOf(value)}: call it, as ${property}(…).`);
  }
  throw new Error(
    `Property '${property}' does not exist on ${kindOf(value)}. It has ${wordsAnd(properties)}, and the methods ${wordsAnd(methods)}.`,
  );
}

/**
 * `el.styles`: the element's paint as the file draws it, as a style. Each
 * value goes through the check a written style's values go through
 * (docs/security.md "What's allowed in style blocks"), so nothing a style
 * can't hold leaves the file.
 */
function stylesOf(owner: SvgDocumentValue, element: SvgElement): StyleBlockValue {
  const document = owner.document;
  const drawn = reading(owner, () => document.paint.drawn(element, document.matrixOf(element)));
  const properties: Record<string, string> = {};
  for (const [property, value] of drawn) {
    try {
      properties[property] = validateCSSValue(value, property);
    } catch {
      throw new Error(
        `${describeElement(element)} at ${owner.label} line ${element.line} has ${property}: ${value}, which a style can't hold. el.computedStyles has it as written.`,
      );
    }
  }
  return { type: 'StyleBlockValue', properties };
}

// Selectors a program has written, read once each. A program writes a handful.
const selectors = new Map<string, SelectorList>();

function selectorOf(call: string, argument: Value | undefined): { text: string; list: SelectorList } {
  if (typeof argument !== 'string') {
    throw new Error(`${call}() takes a selector as text, as ${call}("#outline").`);
  }
  let list = selectors.get(argument);
  if (!list) {
    try {
      list = parseSelector(argument);
    } catch (err) {
      if (!(err instanceof SelectorError)) throw err;
      throw new Error(`${call}(${JSON.stringify(argument)}): ${err.reason}`);
    }
    if (selectors.size >= 500) selectors.clear();
    selectors.set(argument, list);
  }
  return { text: argument, list };
}

/**
 * The elements a selector finds from `value`. From the document, the root
 * `<svg>` can be one of them, as in a browser; from an element, only what's
 * inside it.
 */
function find(value: SvgValue, list: SelectorList, first: boolean): SvgElement[] {
  const { element } = parts(value);
  if (isSvgDocumentValue(value) && matches(element, list)) {
    return first ? [element] : [element, ...selectAll(element, list)];
  }
  return selectAll(element, list, first);
}

/** The nearest name within a third of its length, ignoring case, or null: the reach of every "Did you mean". */
function nearest(name: string, names: Iterable<string>): string | null {
  const reach = Math.max(1, Math.floor(name.length / 3));
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const candidate of names) {
    const distance = levenshtein(name.toLowerCase(), candidate.toLowerCase());
    if (distance <= reach && distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

// Each document's class names, gathered the first time a selector misses.
const classesOf = new WeakMap<SvgDocumentValue, Set<string>>();

function documentClasses(owner: SvgDocumentValue): Set<string> {
  let names = classesOf.get(owner);
  if (!names) {
    names = new Set();
    const pending: SvgElement[] = [owner.document.root];
    while (pending.length > 0) {
      const element = pending.pop()!;
      const written = getAttribute(element, 'class');
      if (written !== undefined) for (const word of written.split(/[ \t\n\r\f]+/)) if (word !== '') names.add(word);
      for (const child of element.children) pending.push(child);
    }
    classesOf.set(owner, names);
  }
  return names;
}

/**
 * What to say when something is asked of the `null` a `querySelector` gave
 * back (docs/svg-import.md "Errors"):
 * `querySelector("#outlne") matched nothing in art/plate.svg, so there's no element to read. Did you mean #outline?`
 */
export function missedSelectorMessage(value: SvgValue, selector: string): string {
  const { owner } = parts(value);
  let meant = '';
  try {
    const named = namesIn(parseSelector(selector));
    const ids = owner.document.tree.ids;
    for (const id of named.ids) {
      if (ids.has(id)) continue;
      const near = nearest(id, ids.keys());
      if (near !== null) meant = ` Did you mean #${near}?`;
      break;
    }
    if (meant === '') {
      const classes = documentClasses(owner);
      for (const word of named.classes) {
        if (classes.has(word)) continue;
        const near = nearest(word, classes);
        if (near !== null) meant = ` Did you mean .${near}?`;
        break;
      }
    }
  } catch {
    // The selector read when it was run; nothing to suggest if it somehow doesn't now.
  }
  return `querySelector(${JSON.stringify(selector)}) matched nothing in ${owner.label}, so there's no element to read.${meant}`;
}

export interface SvgMethodResult {
  value: Value;
  /** Set when `querySelector` found nothing: the selector, for the message if the `null` is then used. */
  missed?: string;
}

/**
 * `value.method(args)`. `pathBlock` builds a PathBlock that keeps its frame,
 * as a glyph's does: the evaluator's own builder, handed in.
 */
export function svgMethod(
  value: SvgValue,
  method: string,
  args: Value[],
  pathBlock: (commands: PathBlockCommand[]) => PathBlockValue,
): SvgMethodResult {
  const { owner, element } = parts(value);
  const document = owner.document;
  const none = (): void => {
    if (args.length !== 0) throw new Error(`${method}() takes no arguments.`);
  };

  switch (method) {
    case 'querySelector': {
      if (args.length !== 1) throw new Error('querySelector() takes one selector, as querySelector("#outline").');
      const { text, list } = selectorOf('querySelector', args[0]);
      const found = find(value, list, true);
      if (found.length === 0) return { value: null, missed: text };
      return { value: elementValue(owner, found[0]) };
    }
    case 'querySelectorAll': {
      if (args.length !== 1) throw new Error('querySelectorAll() takes one selector, as querySelectorAll(".hole").');
      const { list } = selectorOf('querySelectorAll', args[0]);
      // The program's own list: it can sort it or add to it. The elements in it are the file's.
      return { value: { type: 'ArrayValue', elements: find(value, list, false).map((el) => elementValue(owner, el)) } };
    }
    case 'toPathBlock':
      none();
      return { value: pathBlock(reading(owner, () => document.commands(element))) };
    case 'boundingBox': {
      none();
      const box = reading(owner, () => document.boundingBox(element));
      return { value: boxValue(box ?? { x: 0, y: 0, width: 0, height: 0 }) };
    }
    case 'getAttribute': {
      if (isSvgDocumentValue(value)) break;
      if (args.length !== 1 || typeof args[0] !== 'string') {
        throw new Error('getAttribute() takes an attribute\'s name as text, as getAttribute("data-name").');
      }
      return { value: getAttribute(element, args[0]) ?? null };
    }
    default:
      break;
  }

  const properties = isSvgDocumentValue(value) ? DOCUMENT_PROPERTIES : ELEMENT_PROPERTIES;
  const methods = isSvgDocumentValue(value) ? DOCUMENT_METHODS : ELEMENT_METHODS;
  if (properties.includes(method)) {
    throw new Error(`${method} is a property of ${kindOf(value)}: read it without brackets, as ${method}.`);
  }
  throw new Error(
    `Unknown method '${method}' on ${kindOf(value)}. It has ${wordsAnd(methods)}, and the properties ${wordsAnd(properties)}.`,
  );
}
