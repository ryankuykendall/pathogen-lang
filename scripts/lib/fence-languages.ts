/**
 * The colours of a fenced code block that isn't Pathogen, in the docs and in
 * the blog: one list of languages for both builds (build-docs.ts,
 * build-blog.ts), so a ```yaml or ```json block reads the same on a docs page
 * and in a post. Until 2026-12-16 each build kept its own list, and the blog's
 * had no YAML: a post's data file showed with its comments greyed and nothing
 * else coloured.
 *
 * Pathogen fences never come here: they are coloured by the real parser
 * (src/highlight.ts).
 *
 * These are highlight.js's grammars, which go by the look of the text and not
 * by how the language reads the file. One place it shows: a digit inside an
 * unquoted YAML string (`name: A 2/2 twill`) takes the number colour, though
 * the whole value is one string.
 */
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

/** Every name a fence can carry, with the grammar that colours it. */
const FENCE_LANGUAGES = {
  javascript,
  js: javascript,
  bash,
  shell: bash,
  // Data files (docs/data-import.md): what a program imports.
  json,
  yaml,
  yml: yaml,
  // SVG output and markup.
  xml,
  html: xml,
  // Close enough for the few TOML blocks: comments, strings and numbers.
  toml: bash,
  // Compiler output, signatures, formulas, CSV: shown as typed, never guessed
  // at (tests/docs-examples.test.ts skips this tag).
  text: plaintext,
} as const;

for (const [name, grammar] of Object.entries(FENCE_LANGUAGES)) hljs.registerLanguage(name, grammar);

/** The names a fence can carry (for the tests). */
export const FENCE_LANGUAGE_NAMES: readonly string[] = Object.keys(FENCE_LANGUAGES);

/**
 * What a block with no tag, or a tag not in the list, is guessed among. YAML
 * and plain text are left out on purpose: nearly any prose-like block scores
 * as YAML (`word: more words`), so YAML is coloured only when the fence says
 * `yaml`.
 */
export const GUESSED: readonly string[] = ['javascript', 'bash', 'json', 'xml'];

/**
 * The docs' guess list, which has YAML in it as the docs build's own list did.
 * Eleven Pathogen examples with no tag (layers.md, markers.md, stdlib.md,
 * syntax.md, objects.md) are guessed to be YAML and keep the colours they had;
 * without it they would be guessed to be shell, which is no better
 * (project-docs/modules-articles/verify/fence-colours/compare-docs.ts counts them).
 */
export const GUESSED_IN_DOCS: readonly string[] = [...GUESSED, 'yaml'];

/**
 * The highlighted HTML of one fenced block: by its tag when the tag is known,
 * by a guess among `guessed` otherwise.
 */
export function highlightFence(code: string, lang: string | undefined, guessed: readonly string[] = GUESSED): string {
  if (lang && hljs.getLanguage(lang)) {
    return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
  }
  return hljs.highlightAuto(code, [...guessed]).value;
}
