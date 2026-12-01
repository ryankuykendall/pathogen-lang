/**
 * The `font-name` warning (docs/path-blocks.md "Naming a font file by the
 * font's own name"; note 104, decision 4). A font loaded from a file is named
 * by the file's name: after `@font "./fonts/Raleway-Bold.ttf" 700;` a style
 * that says `font-family: Raleway` doesn't use the file.
 *
 * It looks at the `@font` lines, not at the loaded fonts: the playground and
 * the VS Code preview load a curated family that only a style names, so
 * Raleway is in their registry anyway, and a check of the registry would
 * never fire there. The rule: the family a style uses (the first in its
 * list) is a loaded font file's own name, no `@font` line loads that family
 * by name (in any file of the compile), and no font file is named after it.
 *
 * Each `font-family` is noted once per place it's written and value it has
 * there, however often its style runs (a loop, a fn), and the warnings are
 * made at the end of the compile. The loaded font files are parsed for their
 * names once a style names a family that isn't loaded by name, a font file's
 * name, a generic family or a CSS keyword. Only a style block's font-family
 * is looked at.
 */
import { getFontOwnFamilies } from './font-provider';
import { classifyFontSource, GENERIC_FONT_FAMILIES, projectPathStem } from '../host/paths';
import { fontNameWarning } from '../module-messages';
import { resolveFontDirectives } from '../parser/font-directives';

import type { FontRegistry } from './types';
import type { Program } from '../parser/ast';

interface FileFont {
  /** The path as its `@font` line writes it. */
  written: string;
  /** The family it's loaded as: the file's name without its extension. */
  stem: string;
  weight: number;
}

/** What a compile's `@font` lines load, from every file in it. */
export interface FontNameContext {
  /** Families loaded by name, lower-cased. */
  byName: Set<string>;
  files: FileFont[];
}

/** A `font-family` as a style wrote it, with where. */
export interface FontFamilyRef {
  value: string;
  weight: number;
  line?: number;
  column?: number;
  /** The imported file it's in, for the warning (absent for the compiled file). */
  file?: string;
}

const CSS_KEYWORDS = new Set(['inherit', 'initial', 'unset', 'revert']);

export function createFontNameContext(): FontNameContext {
  return { byName: new Set(), files: [] };
}

/** Note a program's `@font` lines (the compiled file's, or an imported file's). */
export function noteFontDirectives(context: FontNameContext, program: Program): void {
  for (const directive of resolveFontDirectives(program).resolved) {
    const source = classifyFontSource(directive.family);
    if (source.kind === 'family') context.byName.add(source.family.toLowerCase());
    else if (source.kind === 'file') {
      context.files.push({ written: source.path, stem: projectPathStem(source.path), weight: directive.weight ?? 400 });
    }
  }
}

/** A style's font-weight as a number: 400 when it has none or one that isn't a number. */
export function styleWeight(value: string | undefined): number {
  if (!value || value === 'normal') return 400;
  if (value === 'bold') return 700;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 400;
}

/** The family a style's font-family uses: the first in its list, unquoted. */
export function firstFamily(value: string): string {
  const first = value.split(',')[0].trim();
  return first.replace(/^(['"])(.*)\1$/, '$2').trim();
}

/** A warning to make: what the evaluator's warn() needs. */
export interface FontNameWarning {
  message: string;
  ref: FontFamilyRef;
}

/** The `font-name` warnings for the noted styles, in the order they were written. */
export function fontNameWarnings(
  context: FontNameContext,
  refs: Iterable<FontFamilyRef>,
  registry: FontRegistry | undefined,
): FontNameWarning[] {
  if (context.files.length === 0 || !registry) return [];
  const stems = new Set(context.files.map((f) => f.stem.toLowerCase()));
  let owners: Map<string, FileFont[]> | null = null;
  const out: FontNameWarning[] = [];
  for (const ref of refs) {
    const family = firstFamily(ref.value);
    const key = family.toLowerCase();
    // A generic family or a CSS keyword is no font's own name: no font is parsed for it.
    if (!key || GENERIC_FONT_FAMILIES.has(key) || CSS_KEYWORDS.has(key)) continue;
    if (context.byName.has(key) || stems.has(key)) continue;
    owners ??= ownNames(context, registry);
    const matches = owners.get(key);
    if (!matches) continue;
    const nearest = matches.reduce((best, f) =>
      Math.abs(f.weight - ref.weight) < Math.abs(best.weight - ref.weight) ? f : best,
    );
    out.push({ message: fontNameWarning(family, nearest.written, nearest.stem), ref });
  }
  return out;
}

/** Each loaded font file by its own family names (lower-cased), in `@font` order. */
function ownNames(context: FontNameContext, registry: FontRegistry): Map<string, FileFont[]> {
  const byName = new Map<string, FileFont[]>();
  for (const file of context.files) {
    const variants = registry.fonts.get(file.stem);
    const font = variants?.find((v) => v.weight === file.weight) ?? variants?.[0];
    if (!font) continue;
    let names: string[];
    try {
      names = getFontOwnFamilies(font);
    } catch {
      continue; // A font that can't be parsed has no names to compare.
    }
    for (const name of new Set(names.map((n) => n.toLowerCase()))) {
      const list = byName.get(name) ?? [];
      list.push(file);
      byName.set(name, list);
    }
  }
  return byName;
}
