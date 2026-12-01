// A style block's declarations with where each one is, as the compiler reads
// them (ast-builder.ts parseStyleDeclarations): for an editor that changes one
// value and leaves the rest of the block as written (the playground's text
// layer picker).

import { parseStyleDeclarations } from './ast-builder';

/** A style declaration where it is in the source. */
export interface StyleDeclarationSpan {
  name: string;
  /** The value as written, trimmed. */
  value: string;
  /** Where its name starts. */
  from: number;
  /** The trimmed value's span. */
  valueFrom: number;
  valueTo: number;
  /** Just past its `;`. */
  to: number;
}

/**
 * The declarations of a style block whose content is `source.slice(from,
 * to)`, between `#{` and `}`. `complete` is false when a declaration can't be
 * read (a missing `;` or `:`): the declarations before it are still listed,
 * but an editor shouldn't rewrite a block it can't read to the end.
 */
export function styleDeclarationsIn(
  source: string,
  from: number,
  to: number,
): { declarations: StyleDeclarationSpan[]; complete: boolean } {
  const parsed = parseStyleDeclarations(source.slice(from, to), from, source);
  const declarations = parsed.properties.map((property) => {
    const valueTo = property.valueEnd ?? from;
    return {
      name: property.name,
      value: property.value,
      from: property.loc?.offset ?? from,
      valueFrom: property.valueLoc?.offset ?? valueTo,
      valueTo,
      // Only whitespace lies between a value and its `;` (the value is trimmed).
      to: source.indexOf(';', valueTo) + 1,
    };
  });
  return { declarations, complete: !parsed.incomplete };
}
