// "Drawing only" for the SVG export (docs/exporting.md "Drawing only"): the
// file holds the program's layers and nothing the preview or the export adds,
// for software that takes every shape in a file as something to cut or draw.
// What is left is the kind of file the command line's --output-svg-file writes:
// the <svg>, the definitions the layers use, and one element for each layer.
//
// It works on the export's clone of the preview, so a snapshot's captured
// drawing goes through it the same way, with no compile.

/** What the preview and the export add: none of it is the program's. */
const ADDED = ['#preview-bg', '#preview-grid', '#crop-overlay', '#pathogen-watermark', '#pathogen-legend'];

/** The grid's pattern: the preview's own, and the export's renamed copy (utils/svg-snapshot.ts). */
const GRID_PATTERNS = ['#grid-pattern', '#snapshot-grid'];

/**
 * Attributes the preview keeps for its own use, which the command line's file
 * doesn't have: on a layer's element (src/render/build-layers.ts), on a mask
 * or clip path switched off in the inspector (svg-preview-pane.ts), and on the
 * definitions (src/render/build-defs.ts, with `emitPlaygroundDataAttrs`).
 */
const PREVIEW_ATTRIBUTES = [
  'data-has-layer-stroke',
  'data-has-layer-stroke-width',
  'data-orig-mask',
  'data-orig-clip-path',
  'data-mask-def',
  'data-clippath-def',
  'data-gradient-def',
  'data-pattern-def',
  'data-marker-def',
  'data-filter-def',
  'data-fragment-layer',
  'data-css-properties',
];

/**
 * The layer a program draws on when it names none. The command line gives its
 * element no id (build-layers.ts: `!layer.isDefault`), and neither does this.
 */
const UNNAMED_LAYER = 'default';

/** True for an element the inspector has hidden (svg-preview-pane.ts `applyLayerVisibility`). */
function isHidden(el: Element): boolean {
  return /(^|;)\s*display\s*:\s*none\b/i.test(el.getAttribute('style') ?? '');
}

/**
 * Strip an export's clone to the drawing, in place.
 *
 * - The background rectangle, the grid, the branding line and the legend go.
 * - A layer hidden in the inspector goes: the file holds what the preview shows.
 * - The preview's group around the layers goes, so each layer's element is a
 *   child of the <svg>, as in the command line's file.
 * - Each layer's first element gets the layer's name as its `id`, as the
 *   command line gives it, unless something in the file has that id already.
 */
export function stripToDrawing(svg: SVGSVGElement): void {
  for (const selector of [...ADDED, ...GRID_PATTERNS]) {
    svg.querySelectorAll(selector).forEach((el) => el.remove());
  }

  svg.querySelectorAll('[data-layer-name]').forEach((el) => {
    if (isHidden(el)) el.remove();
  });

  // The path a program without layers once drew on. With layers it is empty.
  const lonePath = svg.querySelector('#preview-path');
  if (lonePath) {
    if ((lonePath.getAttribute('d') ?? '').trim() === '') lonePath.remove();
    else lonePath.removeAttribute('id');
  }

  const layersGroup = svg.querySelector('#preview-layers');
  if (layersGroup) {
    if (layersGroup.attributes.length === 1) {
      layersGroup.replaceWith(...Array.from(layersGroup.childNodes));
    } else {
      // It carries something that changes the drawing: keep it, without the preview's name.
      layersGroup.removeAttribute('id');
    }
  }

  svg.querySelectorAll('*').forEach((el) => {
    for (const attribute of PREVIEW_ATTRIBUTES) el.removeAttribute(attribute);
  });

  const taken = new Set(Array.from(svg.querySelectorAll('[id]'), (el) => el.getAttribute('id')));
  const named = new Set<string>();
  svg.querySelectorAll('[data-layer-name]').forEach((el) => {
    if (el.getAttribute('style') === '') el.removeAttribute('style');
    const name = el.getAttribute('data-layer-name');
    if (!name || name === UNNAMED_LAYER || named.has(name)) return;
    named.add(name);
    if (el.hasAttribute('id') || taken.has(name)) return;
    // Straight after the name, where the command line writes it: the file is
    // one people open to see what a machine is being sent.
    const rest = Array.from(el.attributes).filter((attribute) => attribute.name !== 'data-layer-name');
    for (const attribute of rest) el.removeAttributeNode(attribute);
    el.setAttribute('id', name);
    for (const attribute of rest) el.setAttributeNode(attribute);
  });

  svg.querySelectorAll('defs').forEach((defs) => {
    if (defs.children.length === 0) defs.remove();
  });
}
