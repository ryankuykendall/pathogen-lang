/**
 * How a style writes a font family's name (docs/workspace-files.md "Font
 * files"; docs/security.md "What's allowed in style { … } blocks"; note 110,
 * the code review's Question 2).
 *
 * Styles name a font file by its file's name, which can have a dot in it or
 * start with a digit (`Inter.var.woff2`, `3D-Font.ttf`). CSS reads such a
 * name only in quotes. One home for the rule, so the compiler, a rename's
 * rewrite, the font-name warning and the playground's lines agree.
 */

/** A name CSS reads without quotes: one identifier (`Raleway-Bold`, `sans-serif`). */
const CSS_IDENT = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;

/**
 * A font file's name without its extension, as the workspace's name rules
 * allow it (src/workspace/files.ts): letters, digits, `.`, `-` and `_`,
 * starting with a letter or a digit. Nothing here can end a CSS string or
 * split a font-family list, so such a name is safe to put in quotes as it is.
 */
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A file's name that CSS reads only in quotes: `Inter.var`, `3D-Font`. */
export function needsFamilyQuotes(name: string): boolean {
  return FILE_NAME.test(name) && !CSS_IDENT.test(name);
}

/** A family name as a style writes it: `'3D-Font'` in quotes, `Raleway-Bold` as it is. */
export function familyNameInStyle(name: string): string {
  return needsFamilyQuotes(name) ? `'${name}'` : name;
}

/** Why a name needs quotes, for a message: `starts with a digit` or `has a dot in it`. */
export function familyQuotesReason(name: string): string {
  return /^[0-9]/.test(name) ? 'starts with a digit' : 'has a dot in it';
}
