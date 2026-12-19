/**
 * Create a clean SVG snapshot by cloning the live preview SVG.
 *
 * Strips grid elements, UI chrome (crop overlay), inline styles, and ID
 * collisions. Resets viewBox to full canvas (removing zoom/pan state): the
 * canvas's own frame, which starts where the program's ViewBox does.
 */

interface SnapshotOptions {
  includeGrid?: boolean;
  gridColor?: string;
  width?: number;
  height?: number;
  viewBox?: string;
  background?: string;
}

/**
 * Where the canvas starts: the first two numbers of the program's
 * `define ViewBox(x, y, width, height)`, which needn't be 0 0. The preview
 * records them on its background rectangle (svg-preview-pane.ts), and every
 * copy of the preview keeps that rectangle, a stored snapshot's too, so the
 * drawing itself says where its frame starts. A copy framed from 0 0 cuts a
 * drawing that is centred on 0 0.
 *
 * A drawing that isn't a copy of the preview has no such rectangle (the review
 * screen's, compiled to a complete SVG): its own `viewBox` is its frame. The
 * preview's `viewBox` is never read, since it holds the zoom and the pan.
 */
export function canvasOrigin(svgElement: Element | null | undefined): { x: number; y: number } {
  const number = (text: string | null | undefined): number => {
    const value = parseFloat(text ?? '');
    return Number.isFinite(value) ? value : 0;
  };
  const bg = svgElement?.querySelector('#preview-bg');
  if (bg) return { x: number(bg.getAttribute('x')), y: number(bg.getAttribute('y')) };
  const [x, y] = (svgElement?.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/);
  return { x: number(x), y: number(y) };
}

export function createSvgSnapshot(svgElement: SVGElement, options: SnapshotOptions = {}): SVGElement {
  const clone = svgElement.cloneNode(true) as SVGElement;

  // Strip grid elements — or make them visible if includeGrid
  if (options.includeGrid) {
    const gridRect = clone.querySelector('#preview-grid') as SVGElement | null;
    if (gridRect) gridRect.style.display = 'block';

    // Rename grid pattern ID to avoid collision with live SVG across shadow DOMs
    // (Chrome resolves url(#id) at document level, not per shadow root)
    const gridPattern = clone.querySelector('#grid-pattern');
    if (gridPattern) {
      gridPattern.setAttribute('id', 'snapshot-grid');
      if (gridRect) gridRect.setAttribute('fill', 'url(#snapshot-grid)');
    }

    if (options.gridColor) {
      const gridPath = clone.querySelector('#grid-path');
      if (gridPath) gridPath.setAttribute('stroke', options.gridColor);
    }
  } else {
    // Remove grid pattern from defs
    const defs = clone.querySelector('defs');
    if (defs) {
      const gridPattern = defs.querySelector('pattern[id*="grid"]');
      if (gridPattern) gridPattern.remove();
      if (defs.children.length === 0) defs.remove();
    }
    // Remove grid rect
    clone.querySelectorAll('rect[fill^="url(#"]').forEach((rect) => {
      const fill = rect.getAttribute('fill');
      if (fill && fill.includes('grid')) rect.remove();
    });
  }

  // Strip UI chrome
  const cropOverlay = clone.querySelector('#crop-overlay');
  if (cropOverlay) cropOverlay.remove();

  // Strip inline positioning styles from DOM placement
  clone.removeAttribute('style');

  // Prevent ID collision with live SVG
  clone.removeAttribute('id');

  // Derive canvas dimensions from the SVG's own attributes
  const canvasWidth = parseInt(clone.getAttribute('width') || '') || 200;
  const canvasHeight = parseInt(clone.getAttribute('height') || '') || 200;

  // Reset viewBox to the canvas's own frame (removes zoom/pan state), or use override
  const origin = canvasOrigin(clone);
  clone.setAttribute('viewBox', options.viewBox || `${origin.x} ${origin.y} ${canvasWidth} ${canvasHeight}`);

  // Apply dimension overrides
  if (options.width != null) clone.setAttribute('width', String(options.width));
  if (options.height != null) clone.setAttribute('height', String(options.height));

  // Apply background override
  if (options.background != null) {
    const bg = clone.querySelector('#preview-bg');
    if (bg) bg.setAttribute('fill', options.background);
  }

  return clone;
}
