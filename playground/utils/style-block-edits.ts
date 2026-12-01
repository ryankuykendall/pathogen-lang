// The text layer picker's writes (cm-textlayer-editor.ts): each declaration it
// sets, and nothing else in the block. A value it didn't touch, an
// interpolation (`fill: ${color};`), a comment and the block's layout stay as
// written; a declaration it adds goes after the last one, on that line for a
// one-line block, on a line of its own for a block of several lines.

/** One change to the program's text, in positions before any change. */
export interface TextEdit {
  from: number;
  to: number;
  insert: string;
}

/** A declaration where it is (the engine's styleDeclarationsIn). */
export interface StyleDeclaration {
  name: string;
  value: string;
  from: number;
  valueFrom: number;
  valueTo: number;
  /** Just past its `;`. */
  to: number;
}

/**
 * The edits that give each of `wanted`'s properties its value in the block
 * whose content is `source.slice(blockFrom, blockTo)`: a property that's
 * there gets its value replaced (the last of that name, the one that counts),
 * one that isn't is added. A property whose value is already that, or whose
 * value is empty (a field being typed in), gets no edit. Sorted by position.
 */
export function styleBlockEdits(
  source: string,
  blockFrom: number,
  blockTo: number,
  declarations: readonly StyleDeclaration[],
  wanted: readonly (readonly [string, string])[],
): TextEdit[] {
  const edits: TextEdit[] = [];
  const additions: [string, string][] = [];
  for (const [name, value] of new Map(wanted)) {
    if (value === '') continue;
    const there = declarations.filter((d) => d.name === name).at(-1);
    if (!there) additions.push([name, value]);
    else if (there.value !== value) edits.push({ from: there.valueFrom, to: there.valueTo, insert: value });
  }
  if (additions.length > 0) edits.push(addition(source, blockFrom, blockTo, declarations, additions));
  return edits.sort((a, b) => a.from - b.from);
}

/** Where and how the new declarations go. */
function addition(
  source: string,
  blockFrom: number,
  blockTo: number,
  declarations: readonly StyleDeclaration[],
  additions: readonly (readonly [string, string])[],
): TextEdit {
  const severalLines = source.slice(blockFrom, blockTo).includes('\n');
  const last = declarations.at(-1);
  if (!last) {
    // An empty block: `#{ }` becomes `#{ font-weight: 700; }`; `#{⏎}` gets a line.
    if (severalLines) {
      return { from: blockFrom, to: blockFrom, insert: additions.map(([n, v]) => `\n  ${n}: ${v};`).join('') };
    }
    return { from: blockFrom, to: blockTo, insert: ` ${additions.map(([n, v]) => `${n}: ${v};`).join(' ')} ` };
  }
  if (!severalLines) {
    return { from: last.to, to: last.to, insert: additions.map(([n, v]) => ` ${n}: ${v};`).join('') };
  }
  // A line of its own, indented as the last declaration, after anything that
  // ends its line (a comment), unless the block's `}` is on that line.
  const lineStart = source.lastIndexOf('\n', last.from - 1) + 1;
  const lead = source.slice(lineStart, last.from);
  const indent = /^[ \t]*$/.test(lead) ? lead : '  ';
  const lineEnd = source.indexOf('\n', last.to);
  const at = lineEnd >= 0 && lineEnd <= blockTo ? lineEnd : last.to;
  return { from: at, to: at, insert: additions.map(([n, v]) => `\n${indent}${n}: ${v};`).join('') };
}

/** `source` with `edits` made: what the editor shows after them (tests, and the picker's checks). */
export function withEdits(source: string, edits: readonly TextEdit[]): string {
  let out = source;
  for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
    out = out.slice(0, edit.from) + edit.insert + out.slice(edit.to);
  }
  return out;
}
