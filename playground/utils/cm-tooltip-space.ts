// Where the editor's boxes may sit (note 131): the hover box, the completion
// list and signature help. CodeMirror keeps a box inside a rectangle it's
// given, the window by default, so a box on a name near the editor's right
// edge was drawn over the pane beside it (the Console, with the same words in
// its row). Here the rectangle is the window's height and the editor's own
// width: a box that would pass the editor's right edge is moved left instead.
// Up and down are as they were: a list near the bottom still opens above.

export interface TooltipSpace {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * The rectangle for an editor at `editor` (its left and right edges on the
 * screen) in a window of `width` by `height`. An editor that isn't laid out
 * (no width) leaves the whole window, as before.
 */
export function editorTooltipSpace(
  editor: { left: number; right: number },
  width: number,
  height: number,
): TooltipSpace {
  const left = Math.max(0, editor.left);
  const right = Math.min(width, editor.right);
  if (!(right > left)) return { top: 0, bottom: height, left: 0, right: width };
  return { top: 0, bottom: height, left, right };
}
