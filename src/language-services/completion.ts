import {
  BLOCK_START_SNIPPETS,
  DECLARATION_SNIPPETS,
  INTERPOLATION_SNIPPET,
  KEYWORD_COMPLETIONS,
  STYLE_BLOCK_SNIPPET,
  STYLE_PROPERTY_COMPLETIONS,
  STYLE_PROPERTY_VALUES,
} from './completion-data-static';
import {
  CONSTRUCTOR_RETURN_TYPES,
  ENUM_COMPLETIONS,
  STDLIB_COMPLETIONS,
  TYPE_MEMBERS,
} from './completion-data.generated';
import { dataOfExpression, isDotKey, keysOfReach, reachIsObjects, receiverBeforeDot } from './data-shapes';
import { StringTextDocument } from './document';
import { displayTypeName } from './hover';
import { hintsClauseCompletions } from './import-hints-completion';
import { inferObjectProperties, regexNameResolver, resolveMemberAccess } from './member-resolution';
import {
  declarationSignature,
  exportsOf,
  fontPathCompletionContextAt,
  importCompletionContextAt,
  importedFile,
  namespaceReceiverAt,
  relativeImportPath,
  resolveExport,
  syntaxTreeOf,
} from './module-exports';
import { analyzeScopes } from './scope-analysis';
import { svgSelectorCompletions } from './svg-files';
import { inferRhsType } from './type-inference';
import { findDeclaration, inferDeclType, inferExprElementType } from './type-inference-ast';
import { importFormatOf, isSvgPath } from '../data/data-extensions';
import { FILTER_CONSTRUCTORS } from '../evaluator/constructor-registry';
import { formatBytes } from '../format-bytes';
import { fileLabel } from '../module-messages';
import { fileKind } from '../workspace/files';

import type { CompletionEntry } from './completion-data-static';
import type { TextDocument } from './document';
import type { ImportCompletionContext, LanguageServiceOptions } from './module-exports';
import type { Declaration, ScopeInfo } from './scope-analysis';
import type { Position, Range } from './types';
import type { ModuleFile, ModuleGraph } from '../host/load-modules';

export interface CompletionItem {
  label: string;
  kind: 'function' | 'variable' | 'keyword' | 'property' | 'constant' | 'snippet' | 'file';
  detail: string;
  sortText: string;
  insertText?: string;
  isSnippet?: boolean;
  /**
   * The text the item replaces, when it isn't the word before the cursor:
   * an import's path (`./parts/ge`) has slashes and dots in it, and a data
   * key in brackets replaces the dot before it.
   */
  range?: Range;
  /** What an editor matches the typed text against, when `range` takes in more than the label: `.length`. */
  filterText?: string;
}

/**
 * Get completion items at a position in a document. With `options.modules`,
 * imports complete across files: the exports inside `import { }`, a
 * namespace's members after its dot, and (with `options.projectFiles`) the
 * project's modules inside an import's quotes (docs/modules.md "In each tool").
 */
export function getCompletions(
  document: TextDocument,
  position: Position,
  options: LanguageServiceOptions = {},
): CompletionItem[] {
  const source = document.getText();
  const offset = document.offsetAt(position);
  const textBefore = source.slice(0, offset);

  // Scope analysis is lazily computed once and shared between the member-access
  // resolver and the user-declaration collection below.
  let cachedScopeInfo: ScopeInfo | null = null;
  const getScopeInfo = () => {
    cachedScopeInfo ??= analyzeScopes(document);
    return cachedScopeInfo;
  };

  // Inside an import: neither expression nor statement territory, so nothing
  // else applies. Without the files there is nothing to offer.
  if (source.includes('import')) {
    const context = importCompletionContextAt(syntaxTreeOf(getScopeInfo(), source), source, offset);
    if (context) return importCompletions(context, options, document, position);
  }

  // Inside an `@font` line's quotes, a path: the project's font files.
  if (source.includes('@font')) {
    const context = fontPathCompletionContextAt(syntaxTreeOf(getScopeInfo(), source), source, offset);
    const items = context ? fontPathCompletions(context, options, document, position) : null;
    if (items) return items;
  }

  // Inside `querySelector("…")` on an SVG file or its elements: the file's ids and classes.
  if (textBefore.includes('querySelector')) {
    const names = svgSelectorCompletions(textBefore, position, document, options.modules, getScopeInfo);
    if (names) return names;
  }

  // `gears.` where gears is `* as gears`: the exports of its file.
  const namespaceMembers = (): CompletionItem[] | null => {
    const graph = options.modules;
    if (!graph) return null;
    const prefix = /[A-Za-z0-9_]*$/.exec(textBefore)?.[0] ?? '';
    const receiver = namespaceReceiverAt(getScopeInfo(), source, offset - prefix.length, position);
    const file = receiver ? importedFile(graph, graph.entry, receiver.path) : undefined;
    return file ? filterByPrefix(exportItems(graph, file, new Set()), prefix) : null;
  };

  // AST-first name typing (regex-audit Phase 5b): resolve the declaration
  // through the scope tree and type it from its AST context; fall back to the
  // legacy regex chain when the tree yields nothing.
  const resolveName = (name: string): string | null => {
    const decl = findDeclaration(getScopeInfo(), name, position);
    return (decl ? inferDeclType(decl) : null) ?? regexNameResolver(name, source);
  };

  // Element type of an array-valued name — types the receiver in `points[0].`
  const resolveElementType = (name: string): string | null => {
    const decl = findDeclaration(getScopeInfo(), name, position);
    return decl?.typeContext?.kind === 'init' ? inferExprElementType(decl.typeContext.expr, decl.scope) : null;
  };

  // Inside a backtick template literal: offer the ${expr} interpolation
  // snippet plus normal scope-aware expression completions. Must run BEFORE
  // the style-block branch — otherwise an unmatched `${` inside a backtick
  // string is misclassified as a style block and we'd surface CSS property
  // completions where they don't belong.
  if (isInsideBacktickString(textBefore)) {
    const templateNamespace = namespaceMembers();
    if (templateNamespace) return templateNamespace;
    // Member access resolves inside `${...}` interpolations the same way it
    // does anywhere else — the resolver works on the raw textBefore slice.
    const templateMember = resolveMemberAccess(textBefore, source, resolveName, resolveElementType);
    if (templateMember) {
      return filterByPrefix(
        [...templateMember.members.properties, ...templateMember.members.methods].map(toCompletionItem),
        templateMember.memberPrefix,
      );
    }
    const items: CompletionItem[] = [toCompletionItem(INTERPOLATION_SNIPPET)];
    items.push(...STDLIB_COMPLETIONS.map(toCompletionItem));
    items.push(...ENUM_COMPLETIONS.map(toCompletionItem));
    items.push(...collectScopeDeclarations(document, position));
    const prefixMatch = /[a-zA-Z_$]\w*$|\$\{?$/.exec(textBefore);
    const prefix = prefixMatch ? prefixMatch[0] : '';
    return filterByPrefix(items, prefix);
  }

  // Inside an object-destructuring pattern: `let { | } = rhs;` — offer the
  // RHS type's data properties as pattern keys. The `{` must directly follow
  // `let`, so object literals (`let x = {`), apply/fn/for blocks, and `${ }`
  // style blocks are all structurally excluded. The character class cannot
  // cross `}` `=` `;` `(` `)`, keeping the match inside one pattern; the RHS
  // sits AFTER the cursor, so it is read with a forward scan of the source.
  // The (^|[^\w$]) prefix keeps identifiers that merely END in "let"
  // (outlet, violet, …) from triggering the pattern context.
  const patternMatch = /(^|[^\w$])(?:let|const)\s*\{([^}=;()]{0,300})$/.exec(textBefore);
  if (patternMatch) {
    const ahead = /^([^}=;()]{0,300})\}\s*=\s*([^;\n]{1,200})/.exec(source.slice(offset));
    if (!ahead) return [];
    const rhs = ahead[2];
    const rhsType = inferRhsType(rhs, source);

    let candidates: CompletionEntry[] = [];
    if (rhsType && TYPE_MEMBERS[rhsType]) {
      // Data properties only — methods are not destructurable (mirrors the
      // runtime struct-properties registry, which exposes data props only).
      candidates = TYPE_MEMBERS[rhsType].properties;
    } else {
      const rhsIdent = /^\s*([a-zA-Z_]\w*)\s*$/.exec(rhs);
      const literalProps = rhsIdent ? inferObjectProperties(rhsIdent[1], source) : null;
      if (literalProps) candidates = literalProps.properties;
    }
    if (candidates.length === 0) return [];

    // Exclude keys already used in the pattern (the KEY side of `key: alias`
    // entries), minus the partial word at the cursor.
    const prefixMatch = /[a-zA-Z_]\w*$/.exec(textBefore);
    const prefix = prefixMatch ? prefixMatch[0] : '';
    const patternText = patternMatch[2].slice(0, patternMatch[2].length - prefix.length) + ahead[1];
    const usedKeys = new Set(
      patternText
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e !== '' && !e.startsWith('...'))
        .map((e) => e.split(':')[0].trim()),
    );
    const available = candidates.filter((c) => !usedKeys.has(c.label));
    return filterByPrefix(available.map(toCompletionItem), prefix);
  }

  // Leading `@` or `&` — surface block-start snippets. Two valid contexts:
  //   • Statement start  → @font directive, @{ } PathBlock, &{ } TextBlock
  //   • Expression value → @{ } PathBlock, &{ } TextBlock (e.g. `let x = @{`)
  // `@font` is a top-level directive and is filtered out of expression
  // contexts where it would not parse.
  const blockStartMatch = /[@&]\w*$/.exec(textBefore);
  if (blockStartMatch) {
    const before = textBefore.slice(0, textBefore.length - blockStartMatch[0].length);
    const stmtStart = isAtStatementStart(before);
    const exprPos = isInExpressionPosition(before);
    if (stmtStart || exprPos) {
      const snippets = stmtStart ? BLOCK_START_SNIPPETS : BLOCK_START_SNIPPETS.filter((s) => s.label !== '@font');
      return filterByPrefix(snippets.map(toCompletionItem), blockStartMatch[0]);
    }
  }

  // Trailing `#` outside a style block. Two routings:
  //   • At statement start  → declaration snippets (let, PathLayer, TextLayer)
  //   • In expression value → style-block snippet (`#{ … }`)
  // The expression case covers `let foo = #` where the user is reaching for
  // an inline style block — we surface the balanced-brace snippet so they
  // don't have to remember the exact `#{ }` syntax. Inside a style block a
  // `#` is the start of a hex color, so nothing is offered there.
  if (textBefore.endsWith('#')) {
    const before = textBefore.slice(0, -1);
    if (!isInsideStyleBlock(blankBalancedInterps(before))) {
      if (isAtStatementStart(before)) {
        return DECLARATION_SNIPPETS.map(toCompletionItem);
      }
      if (isInExpressionPosition(before) || isAfterLayerConstructor(before)) {
        return [toCompletionItem(STYLE_BLOCK_SNIPPET)];
      }
    }
  }

  // Trailing `$` inside a style VALUE starts an interpolation — offer the
  // ${expr} snippet. (Backtick templates are handled by their own branch.)
  if (textBefore.endsWith('$')) {
    const blankedBefore = blankBalancedInterps(textBefore.slice(0, -1));
    if (isInsideStyleBlock(blankedBefore) && !isStylePropertyNameContext(blankedBefore)) {
      return [toCompletionItem(INTERPOLATION_SNIPPET)];
    }
  }

  // Check if we're inside a style block #{ ... }. Style blocks have two
  // completion contexts:
  //   1. Property-name position (before `:`)  → offer CSS property names
  //   2. Value position (after `:`, before `;` or `}`)  → offer user-defined
  //      variables (color, number, string), stdlib functions, and common
  //      CSS value keywords
  // For the value position, we fall through to the general completion
  // logic below so the user gets scope-aware variable completions
  // (e.g. `Color` variables in scope), then append style value keywords.
  // Inside an UNCLOSED bare `${...}` interpolation in a style value:
  // ordinary expression territory. Member access first (the resolver works
  // on the raw textBefore slice — same as hover), then stdlib + enums +
  // in-scope declarations. Never CSS property/value items here.
  if (isInsideOpenInterp(textBefore)) {
    const interpNamespace = namespaceMembers();
    if (interpNamespace) return interpNamespace;
    const interpMember = resolveMemberAccess(textBefore, source, resolveName, resolveElementType);
    if (interpMember) {
      return filterByPrefix(
        [...interpMember.members.properties, ...interpMember.members.methods].map(toCompletionItem),
        interpMember.memberPrefix,
      );
    }
    const items: CompletionItem[] = [];
    items.push(...STDLIB_COMPLETIONS.map(toCompletionItem));
    items.push(...ENUM_COMPLETIONS.map(toCompletionItem));
    items.push(...collectScopeDeclarations(document, position));
    const interpPrefix = /[a-zA-Z_]\w*$/.exec(textBefore)?.[0] ?? '';
    return filterByPrefix(items, interpPrefix);
  }

  // Balanced interps earlier in the block are expression islands — blank
  // them so the style-context scanners below don't mistake their braces
  // for block/entry boundaries.
  const styleScanText = blankBalancedInterps(textBefore);
  if (isInsideStyleBlock(styleScanText)) {
    if (isStylePropertyNameContext(styleScanText)) {
      // Property names are hyphenated (`stroke-width`) — match the typed
      // prefix with a hyphen-aware pattern so filtering narrows correctly.
      const propPrefix = /[-\w]*$/.exec(textBefore)?.[0] ?? '';
      // Entries carry a `name: $0;` template so accepting lands the cursor in
      // value position. When a `:` already follows the cursor (retyping a
      // property name over an existing declaration), insert just the name —
      // otherwise the colon and semicolon would double up.
      const colonAhead = /^[ \t]*:/.test(source.slice(offset));
      const items = STYLE_PROPERTY_COMPLETIONS.map((entry) =>
        colonAhead
          ? toCompletionItem({ ...entry, insertText: undefined, isSnippet: undefined })
          : toCompletionItem(entry),
      );
      return filterByPrefix(items, propPrefix);
    }
    // Value context: fall through to collect user variables + stdlib +
    // keywords via the normal path, then append style-value keywords below.
  }

  // Member access (dot completions, call chains, deep property access) —
  // shared with hover via member-resolution.ts. A namespace's members first,
  // then an imported data file's keys.
  const namespace = namespaceMembers();
  if (namespace) return namespace;
  const keys = dataKeyCompletions(textBefore, offset, position, document, options, () => getScopeInfo());
  if (keys) return keys;
  const memberAccess = resolveMemberAccess(textBefore, source, resolveName, resolveElementType);
  if (memberAccess) {
    return filterByPrefix(
      [...memberAccess.members.properties, ...memberAccess.members.methods].map(toCompletionItem),
      memberAccess.memberPrefix,
    );
  }

  // Get the word prefix at cursor
  const prefixMatch = /[a-zA-Z_]\w*$/.exec(textBefore);
  let prefix = prefixMatch ? prefixMatch[0] : '';

  // Collect all completions
  const items: CompletionItem[] = [];
  const insideStyleValue =
    isInsideStyleBlock(blankBalancedInterps(textBefore)) &&
    !isStylePropertyNameContext(blankBalancedInterps(textBefore));
  let styleValueProp: string | null = null;

  if (insideStyleValue) {
    // Inside a style value position — rank the current property's enumerated
    // values first, then user variables, generic CSS value keywords, and
    // stdlib. Top-level keywords (let/for/fn/etc.) are never valid here.
    const propMatch = /([-\w]+)\s*:\s*[^;{}]*$/.exec(textBefore);
    styleValueProp = propMatch ? propMatch[1] : null;
    const propertyValues = propMatch ? STYLE_PROPERTY_VALUES[propMatch[1]] : undefined;
    if (propertyValues) {
      items.push(...propertyValues.map(toCompletionItem));
      const covered = new Set(propertyValues.map((v) => v.label));
      items.push(...STYLE_VALUE_KEYWORDS.filter((k) => !covered.has(k.label)).map(toCompletionItem));
    } else {
      items.push(...STYLE_VALUE_KEYWORDS.map(toCompletionItem));
    }
    // Constructor snippets with binding blocks (`NoiseFilter() {|f| ...}`) are
    // declaration-shaped and invalid in value position — offer those entries
    // as plain names instead so `filter: N` can still complete the reference.
    // hasBindingBlock comes from the generated constructor table (single
    // source of truth) rather than sniffing the snippet text.
    items.push(
      ...STDLIB_COMPLETIONS.map((entry) =>
        CONSTRUCTOR_RETURN_TYPES[entry.label]?.hasBindingBlock
          ? toCompletionItem({ ...entry, insertText: undefined, isSnippet: undefined })
          : toCompletionItem(entry),
      ),
    );
    items.push(...ENUM_COMPLETIONS.map(toCompletionItem));
    // Value keywords are hyphenated (`line-through`, `text-top`) — filter by
    // the full keyword run so the popup narrows correctly across the hyphen.
    const valueRun = getStyleValueKeywordRun(source, offset);
    if (valueRun) prefix = valueRun;
  } else {
    // Normal completion context — keywords, stdlib, enums.
    items.push(...KEYWORD_COMPLETIONS.map(toCompletionItem));
    items.push(...STDLIB_COMPLETIONS.map(toCompletionItem));
    items.push(...ENUM_COMPLETIONS.map(toCompletionItem));
  }

  // Scope-aware user definitions. When inside a style value position we
  // boost user variables so they rank above stdlib items — the user is
  // almost always trying to reference a defined color/number variable.
  const scopeInfo = getScopeInfo();
  const seen = new Set<string>();
  const userDeclBoost = insideStyleValue ? 90 : 20;

  // Declarations whose inferred type matches the current style property's
  // reference type (e.g. a NoiseFilter variable after `filter:`) rank above
  // everything else — referencing a defs-producing variable is the idiom.
  const expectedRefTypes = insideStyleValue && styleValueProp ? STYLE_VALUE_REF_TYPES[styleValueProp] : undefined;

  for (const decl of scopeInfo.declarations) {
    if (seen.has(decl.name)) continue;
    seen.add(decl.name);

    // Check if declaration is visible at the cursor position
    // (simple heuristic: declaration line is before cursor line)
    if (decl.range.start.line <= position.line) {
      const declType = expectedRefTypes ? inferDeclType(decl) : null;
      const isRefTyped = declType !== null && expectedRefTypes!.has(declType);
      items.push({
        label: decl.name,
        kind: decl.kind === 'function' ? 'function' : 'variable',
        detail: isRefTyped
          ? `${declType} — renders as url(#id)`
          : decl.kind === 'function'
            ? `fn ${decl.name}(...)`
            : `${decl.kind}: ${decl.name}`,
        sortText: sortKey(isRefTyped ? 95 : userDeclBoost, decl.name),
      });
    }
  }

  return filterByPrefix(items, prefix);
}

/**
 * Completions inside an import: the exports of its file inside `{ }`, none
 * after `as` (a new name), and the project's modules inside its quotes.
 */
function importCompletions(
  context: ImportCompletionContext,
  options: LanguageServiceOptions,
  document: TextDocument,
  position: Position,
): CompletionItem[] {
  const graph = options.modules;
  // Inside `with { }`: the hints and the four types need no files; `columns:` reads one.
  if (context.kind === 'hint' || context.kind === 'columnType' || context.kind === 'columns') {
    return hintsClauseCompletions(context, graph, document.getText());
  }
  if (!graph || context.kind === 'alias') return [];
  if (context.kind === 'names') {
    const file = context.path === undefined ? undefined : importedFile(graph, graph.entry, context.path);
    return file ? filterByPrefix(exportItems(graph, file, context.listed), context.prefix) : [];
  }
  if (!options.projectFiles) return [];
  const range = { start: document.positionAt(context.from), end: position };
  const fromRoot = context.typed.startsWith('/');
  // A name alone reads a data file or an SVG file; braces and `* as`, a module (docs/data-import.md, docs/svg-import.md).
  const fits = (path: string): boolean => (context.data ? importFormatOf(path) !== null : path.endsWith('.pathogen'));
  const items = options.projectFiles
    .filter((path) => path !== graph.entry && fits(path))
    .map((path): CompletionItem => {
      const label = fromRoot ? path : relativeImportPath(graph.entry, path);
      return {
        label,
        kind: 'file',
        detail: !context.data ? 'module' : isSvgPath(path) ? 'SVG file' : 'data file',
        sortText: sortKey(50, label),
        range,
      };
    });
  return filterByPrefix(items, context.typed);
}

/**
 * The project's font files inside an `@font` line's quotes, written from the
 * document's own folder (`../fonts/…` from a folder), or from the project
 * folder after a `/`. Only for a path: what's typed is empty or starts with
 * `./`, `../` or `/`. A family name being typed (`@font "Ral`) is left to the
 * other completions, as before, and so is an empty one with no font files.
 */
function fontPathCompletions(
  context: { typed: string; from: number },
  options: LanguageServiceOptions,
  document: TextDocument,
  position: Position,
): CompletionItem[] | null {
  const { typed } = context;
  const pathLike = typed === '' || typed.startsWith('.') || typed.startsWith('/');
  const graph = options.modules;
  if (!pathLike || !graph || !options.projectFiles) return null;
  const range = { start: document.positionAt(context.from), end: position };
  const fromRoot = typed.startsWith('/');
  const items = options.projectFiles
    .filter((path) => fileKind(path) === 'font')
    .map((path): CompletionItem => {
      const label = fromRoot ? path : relativeImportPath(graph.entry, path);
      // Its size when the editor knows it (mockup v1 1b): `font file · 139 KB`.
      const size = options.projectFileSizes?.[path];
      const detail = size === undefined ? 'font file' : `font file · ${formatBytes(size)}`;
      return { label, kind: 'file', detail, sortText: sortKey(50, label), range };
    });
  if (typed === '' && items.length === 0) return null;
  return filterByPrefix(items, typed);
}

/**
 * A file's exports as completions, each with what it is and where it is
 * defined: `fn gear(center, radius, teeth) — parts/gears.pathogen`. A name
 * another file passes on shows what it passes on.
 */
function exportItems(graph: ModuleGraph, file: ModuleFile, leaveOut: Set<string>): CompletionItem[] {
  const items: CompletionItem[] = [];
  for (const name of exportsOf(file).keys()) {
    if (leaveOut.has(name)) continue;
    const target = resolveExport(graph, file, name);
    if (target.kind !== 'export') continue;
    const { decl } = target;
    const type = decl.kind === 'variable' ? inferDeclType(decl) : null;
    const what = declarationSignature(decl) ?? `const ${decl.name}${type ? `: ${displayTypeName(type)}` : ''}`;
    items.push({
      label: name,
      kind: decl.kind === 'function' ? 'function' : 'variable',
      detail: `${what} — ${fileLabel(target.file.path)}`,
      sortText: sortKey(60, name),
    });
  }
  return items;
}

/**
 * Style properties that reference defs-producing values by variable, mapped
 * to the inferred type names that qualify (constructor return types from
 * CONSTRUCTOR_RETURN_TYPES — names match the constructors).
 */
const STYLE_VALUE_REF_TYPES: Record<string, Set<string>> = {
  filter: new Set(FILTER_CONSTRUCTORS),
  mask: new Set(['Mask']),
  'clip-path': new Set(['ClipPath']),
};

/**
 * CSS value keywords valid inside a style block value position. Includes
 * the universal keywords (`none`, `transparent`, etc.) that apply to most
 * properties as well as `currentColor` for color-valued properties.
 */
const STYLE_VALUE_KEYWORDS: CompletionEntry[] = [
  { label: 'none', kind: 'constant', detail: 'CSS keyword — no value', boost: 10 },
  { label: 'transparent', kind: 'constant', detail: 'CSS keyword — fully transparent color', boost: 10 },
  { label: 'currentColor', kind: 'constant', detail: 'CSS keyword — inherit color property', boost: 10 },
  { label: 'inherit', kind: 'constant', detail: 'CSS keyword — inherit from parent', boost: 10 },
  { label: 'initial', kind: 'constant', detail: 'CSS keyword — initial value', boost: 9 },
  { label: 'unset', kind: 'constant', detail: 'CSS keyword — unset value', boost: 9 },
];

// --- Helpers ---

/**
 * Blank out balanced `${...}` interpolation spans so the backward context
 * scanners below don't mistake an interp's braces for block/entry
 * boundaries. An UNCLOSED trailing `${` is left in place — callers treat
 * that as expression context and suppress style completions. (`${` is only
 * ever an interpolation now; the style-block opener is `#{`.)
 */
function blankBalancedInterps(textBefore: string): string {
  if (!textBefore.includes('${')) return textBefore;
  let out = '';
  let i = 0;
  while (i < textBefore.length) {
    if (textBefore[i] === '$' && textBefore[i + 1] === '{') {
      // Interp start. Find a balanced close on one nesting level.
      let j = i + 2;
      let depth = 1;
      while (j < textBefore.length && depth > 0) {
        if (textBefore[j] === '{') depth++;
        else if (textBefore[j] === '}') depth--;
        j++;
      }
      if (depth === 0) {
        out += ' '.repeat(j - i);
        i = j;
        continue;
      }
    }
    out += textBefore[i];
    i++;
  }
  return out;
}

/** True when the text ends inside an UNCLOSED bare `${...}` interpolation
 *  in style-value position (an interp opener after the block opener, after
 *  a `:`, with no closing `}` yet). */
function isInsideOpenInterp(textBefore: string): boolean {
  const blanked = blankBalancedInterps(textBefore);
  const lastOpen = blanked.lastIndexOf('${');
  if (lastOpen < 0) return false;
  // An interp opener must have a `:` between the enclosing block's `#{` and
  // it, with no `;`/`}` after.
  const between = blanked.slice(lastOpen + 2);
  if (between.includes('}')) return false;
  const before = blanked.slice(0, lastOpen);
  const blockOpen = before.lastIndexOf('#{');
  if (blockOpen < 0) return false;
  const decl = before.slice(blockOpen + 2);
  const lastColon = Math.max(decl.lastIndexOf(':'));
  if (lastColon < 0) return false;
  const afterColon = decl.slice(lastColon + 1);
  return !afterColon.includes(';');
}

function isInsideStyleBlock(textBefore: string): boolean {
  // Find the last #{ and check if there's a matching } after it
  let depth = 0;
  for (let i = textBefore.length - 1; i >= 0; i--) {
    if (textBefore[i] === '}') depth++;
    if (textBefore[i] === '{' && i > 0 && textBefore[i - 1] === '#') {
      if (depth === 0) return true;
      depth--;
    }
  }
  return false;
}

/**
 * Given that we're inside a style block, determine whether the cursor is
 * in a property-name position (before `:`) vs a value position (after `:`,
 * before `;` or the closing `}`). Walks backward from the cursor to the
 * nearest statement boundary (`;`, `#{`, or end of current style entry).
 * If a `:` is encountered first, we're in a value position; otherwise a
 * property-name position.
 */
function isStylePropertyNameContext(textBefore: string): boolean {
  for (let i = textBefore.length - 1; i >= 0; i--) {
    const ch = textBefore[i];
    // Entry terminators and style-block opener both reset to property context.
    if (ch === ';' || ch === '}') return true;
    if (ch === '{' && i > 0 && textBefore[i - 1] === '#') return true;
    // A colon before any terminator means we're in the value position.
    if (ch === ':') return false;
  }
  return true;
}

/**
 * True when the cursor sits in style-block property-name position
 * (`#{ stroke-w… }` before the `:`). Editor integrations use this to widen
 * their word/replacement range to include hyphens — CSS property names are
 * hyphenated, but general identifier patterns treat `-` as a boundary, which
 * makes accepting `stroke-width` after typing `stroke-w` double the prefix.
 */
export function isStylePropertyNamePosition(source: string, offset: number): boolean {
  const raw = source.slice(0, offset);
  if (isInsideOpenInterp(raw)) return false; // inside `${...` — expression context
  const textBefore = blankBalancedInterps(raw);
  return (
    !isInsideBacktickString(textBefore) && isInsideStyleBlock(textBefore) && isStylePropertyNameContext(textBefore)
  );
}

/**
 * When the cursor sits in style-block VALUE position typing an enumerated
 * keyword (`text-decoration: line-t…`), returns the letters-and-hyphens run
 * between the `:` and the cursor ('' right after the colon). Returns null
 * outside that context — including when the value is expression-like
 * (`4 2`, `#ff0`, `w - 2`), so editors keep normal word handling there.
 * Editor integrations use this to widen their word/replacement range across
 * hyphens, mirroring isStylePropertyNamePosition for property names.
 */
export function getStyleValueKeywordRun(source: string, offset: number): string | null {
  const raw = source.slice(0, offset);
  if (isInsideBacktickString(raw)) return null;
  if (isInsideOpenInterp(raw)) return null; // inside `${...` — expression context
  const textBefore = blankBalancedInterps(raw);
  if (!isInsideStyleBlock(textBefore) || isStylePropertyNameContext(textBefore)) return null;
  const m = /:\s*([-a-zA-Z]*)$/.exec(textBefore);
  return m ? m[1] : null;
}

function toCompletionItem(entry: CompletionEntry): CompletionItem {
  return {
    label: entry.label,
    kind: entry.kind,
    detail: entry.detail,
    sortText: sortKey(entry.boost, entry.label),
    insertText: entry.insertText,
    isSnippet: entry.isSnippet,
  };
}

/**
 * After a dot on imported data (docs/data-import.md "In the editor"): the
 * keys of the objects there, in the order each first appears, with the type
 * of its value. `gear.` in a loop over `gears`, `gears[0].`, `first.` for
 * `let first = gears[0]`. A key that isn't a name, is a keyword, or is
 * `length` (on an object, `.length` counts its keys) comes in its bracket
 * form, which replaces the dot. Null when the dot isn't after data.
 */
function dataKeyCompletions(
  textBefore: string,
  offset: number,
  position: Position,
  document: TextDocument,
  options: LanguageServiceOptions,
  getScopeInfo: () => ScopeInfo,
): CompletionItem[] | null {
  const graph = options.modules;
  if (!graph?.data?.size) return null;
  const prefix = /[A-Za-z0-9_]*$/.exec(textBefore)?.[0] ?? '';
  const afterDot = offset - prefix.length;
  const receiver = receiverBeforeDot(textBefore.slice(0, afterDot));
  if (!receiver) return null;
  // A half-typed `gear.` inside a block (`.map {|gear| return gear.; }`) can
  // stop the block from parsing, and its parameter with it: then the names
  // are read again from the text with a placeholder key after the dot.
  // Only for a name written as a block's parameter (`{|gear|`): any other
  // name without a declaration (`ctx.`, an enum's) isn't worth a second analysis.
  let patched: ScopeInfo | null = null;
  const lookup = (name: string): Declaration | null => {
    const found = findDeclaration(getScopeInfo(), name, position);
    if (found) return found;
    if (!new RegExp(`\\{\\|[^|]*\\b${name}\\b[^|]*\\|`).test(textBefore)) return null;
    const source = document.getText();
    patched ??= analyzeScopes(new StringTextDocument(`${source.slice(0, offset)}x${source.slice(offset)}`));
    return findDeclaration(patched, name, position);
  };
  const reach = dataOfExpression(receiver, lookup, graph);
  if (!reach || !reachIsObjects(reach)) return null;
  const dotRange: Range = { start: document.positionAt(afterDot - 1), end: position };
  const items = [...keysOfReach(reach)].map(([key, type], index): CompletionItem => {
    const sortText = `${String(index).padStart(5, '0')}${key}`;
    if (isDotKey(key)) return { label: key, kind: 'property', detail: type, sortText };
    return {
      label: key,
      kind: 'property',
      detail: type,
      sortText,
      insertText: `[${JSON.stringify(key)}]`,
      range: dotRange,
      filterText: `.${key}`,
    };
  });
  return filterByPrefix(items, prefix);
}

function sortKey(boost: number, label: string): string {
  // Lower sortText = higher priority. Pad boost inverted to 2 digits.
  return String(99 - boost).padStart(2, '0') + label;
}

function filterByPrefix(items: CompletionItem[], prefix: string): CompletionItem[] {
  if (!prefix) return items;
  const lower = prefix.toLowerCase();
  return items.filter((item) => item.label.toLowerCase().startsWith(lower));
}

/**
 * Walk forward through `textBefore` toggling on unescaped backticks while
 * respecting `'…'` and `"…"` quote states. Returns true if the cursor is
 * currently inside a backtick template literal (no closing backtick seen
 * before the end of textBefore).
 */
function isInsideBacktickString(textBefore: string): boolean {
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  for (let i = 0; i < textBefore.length; i++) {
    const ch = textBefore[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (inBacktick) {
      if (ch === '`') inBacktick = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === '`') inBacktick = true;
    else if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
  }
  return inBacktick;
}

/**
 * Returns true if `textBefore` ends in a position where a new statement may
 * begin: at the start of the file, or after `;`, `{`, or `}` (with optional
 * whitespace and newlines in between).
 */
function isAtStatementStart(textBefore: string): boolean {
  let i = textBefore.length - 1;
  while (i >= 0 && /\s/.test(textBefore[i])) i--;
  if (i < 0) return true;
  const ch = textBefore[i];
  return ch === ';' || ch === '{' || ch === '}';
}

/**
 * Returns true if `textBefore` ends in a position where a new expression
 * value may begin: after `=`, `(`, `,`, `[`, `+`, `-`, `*`, `/`, or `:`
 * (with optional whitespace). Used to surface the `#{ … }` style-block
 * snippet on `#` keystroke in expression context.
 */
function isInExpressionPosition(textBefore: string): boolean {
  let i = textBefore.length - 1;
  while (i >= 0 && /\s/.test(textBefore[i])) i--;
  if (i < 0) return false;
  const ch = textBefore[i];
  return (
    ch === '=' ||
    ch === '(' ||
    ch === ',' ||
    ch === '[' ||
    ch === '+' ||
    ch === '-' ||
    ch === '*' ||
    ch === '/' ||
    ch === ':'
  );
}

/**
 * `PathLayer('a') #` — the constructor form takes its style block right after
 * the closing paren, which isInExpressionPosition does not cover.
 */
function isAfterLayerConstructor(textBefore: string): boolean {
  return /\b(PathLayer|TextLayer|GroupLayer)\s*\([^()]*\)\s*$/.test(textBefore);
}

/**
 * Collect scope-aware user declarations (let bindings, fn definitions) as
 * CompletionItems. Used by branches that need scope-aware completions
 * without falling through to the main path.
 */
function collectScopeDeclarations(document: TextDocument, position: Position): CompletionItem[] {
  const scopeInfo = analyzeScopes(document);
  const seen = new Set<string>();
  const items: CompletionItem[] = [];
  for (const decl of scopeInfo.declarations) {
    if (seen.has(decl.name)) continue;
    seen.add(decl.name);
    if (decl.range.start.line <= position.line) {
      items.push({
        label: decl.name,
        kind: decl.kind === 'function' ? 'function' : 'variable',
        detail: decl.kind === 'function' ? `fn ${decl.name}(...)` : `${decl.kind}: ${decl.name}`,
        sortText: sortKey(20, decl.name),
      });
    }
  }
  return items;
}
