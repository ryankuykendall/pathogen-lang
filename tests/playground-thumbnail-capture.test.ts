// @vitest-environment jsdom
//
// buildRenderSnapshots: the synchronous capture step of thumbnail generation.
//
// Contract under test: BOTH raster sources (square-crop thumbnail + full-
// aspect hero) are serialized to strings in one synchronous pass from the
// live SVG element. On the workspace-switch path the preview pane's #preview
// node is emptied IN PLACE moments later (svg-preview-pane.clear() — the pane
// is a singleton across switches), so any part of the render read from the
// element after an await would show the next workspace's (or empty) content.
// This bit the hero render historically: it re-cloned the live element after
// the thumbnail-upload await, producing a blank hero that overwrote the old
// workspace's good one. The raster/upload stages are not testable in jsdom
// (SVG image decode is unavailable) — they're covered by scenario 6 of
// scripts/debug-workspace-switch-undo.ts.

import { describe, expect, it, vi } from 'vitest';

import { buildRenderSnapshots } from '../playground/services/thumbnail-service.js';

vi.mock('../playground/services/api.js', () => ({
  thumbnailApi: {},
}));

const SVG_NS = 'http://www.w3.org/2000/svg';

function makePreviewSvg(width: number, height: number): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('id', 'preview');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  // Grid chrome that createSvgSnapshot must strip from captures.
  const defs = document.createElementNS(SVG_NS, 'defs');
  const pattern = document.createElementNS(SVG_NS, 'pattern');
  pattern.setAttribute('id', 'grid-pattern');
  defs.appendChild(pattern);
  svg.appendChild(defs);
  const gridRect = document.createElementNS(SVG_NS, 'rect');
  gridRect.setAttribute('fill', 'url(#grid-pattern)');
  svg.appendChild(gridRect);

  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', String(width / 2));
  circle.setAttribute('cy', String(height / 2));
  circle.setAttribute('r', '40');
  svg.appendChild(circle);
  return svg;
}

describe('buildRenderSnapshots (synchronous thumbnail/hero capture)', () => {
  it('captures both render sources before the source element is cleared', () => {
    const svg = makePreviewSvg(300, 200);
    const { thumbSvgString, heroSvgString } = buildRenderSnapshots(svg, { width: 300, height: 200 });

    // Simulate svg-preview-pane.clear(): the SAME node is emptied in place.
    svg.innerHTML = '';

    expect(thumbSvgString).toContain('<circle');
    expect(heroSvgString).toContain('<circle');
  });

  it('thumbnail is the centered square crop at supersampled size', () => {
    const { thumbSvgString } = buildRenderSnapshots(makePreviewSvg(300, 200), { width: 300, height: 200 });
    // crop = min(300, 200) = 200, centered: x = (300-200)/2 = 50, y = 0.
    expect(thumbSvgString).toContain('viewBox="50 0 200 200"');
    // Raster floor is 1024 (crop of 200 units supersamples up).
    expect(thumbSvgString).toContain('width="1024"');
    expect(thumbSvgString).toContain('height="1024"');
  });

  it('an explicit crop region overrides the auto center-crop', () => {
    const { thumbSvgString } = buildRenderSnapshots(
      makePreviewSvg(300, 200),
      { width: 300, height: 200 },
      { x: 10, y: 20, size: 50 },
    );
    expect(thumbSvgString).toContain('viewBox="10 20 50 50"');
  });

  it('hero is the full uncropped viewBox at source size when under the cap', () => {
    const { heroSvgString, canvasWidth, canvasHeight } = buildRenderSnapshots(makePreviewSvg(300, 200), {
      width: 300,
      height: 200,
    });
    expect(canvasWidth).toBe(300);
    expect(canvasHeight).toBe(200);
    expect(heroSvgString).toContain('viewBox="0 0 300 200"');
    // scale = min(1, 1440/300) = 1 — never upscaled beyond source units.
    expect(heroSvgString).toContain('width="300"');
    expect(heroSvgString).toContain('height="200"');
  });

  it('hero aspect-fits large canvases to the 1440px longest edge', () => {
    const { heroSvgString } = buildRenderSnapshots(makePreviewSvg(2880, 1440), { width: 2880, height: 1440 });
    // scale = 1440/2880 = 0.5 → 1440×720, same aspect ratio, full viewBox.
    expect(heroSvgString).toContain('viewBox="0 0 2880 1440"');
    expect(heroSvgString).toContain('width="1440"');
    expect(heroSvgString).toContain('height="720"');
  });

  // A program's ViewBox needn't start at 0 0: `define ViewBox(-100, -50, 200, 100)`
  // centres its drawing on 0 0. The preview records that corner on its
  // background rectangle; its own viewBox holds the zoom and the fit margin.
  function makeCentredPreviewSvg(): SVGElement {
    const svg = makePreviewSvg(200, 100);
    svg.setAttribute('viewBox', '-112 -62 224 124');
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('id', 'preview-bg');
    bg.setAttribute('x', '-100');
    bg.setAttribute('y', '-50');
    bg.setAttribute('width', '200');
    bg.setAttribute('height', '100');
    svg.insertBefore(bg, svg.querySelector('circle'));
    return svg;
  }

  it('frames a canvas that doesn’t start at 0 0 from its own corner: the hero whole, the thumbnail its centred square', () => {
    const { thumbSvgString, heroSvgString } = buildRenderSnapshots(makeCentredPreviewSvg(), { width: 200, height: 100 });
    expect(heroSvgString).toContain('viewBox="-100 -50 200 100"');
    // The square is the canvas's height, 100, centred across its width: from -100 + (200 - 100) / 2.
    expect(thumbSvgString).toContain('viewBox="-50 -50 100 100"');
  });

  it('takes the corner from a drawing’s own viewBox when it isn’t a copy of the preview', () => {
    const compiled = document.createElementNS(SVG_NS, 'svg');
    compiled.setAttribute('width', '200');
    compiled.setAttribute('height', '100');
    compiled.setAttribute('viewBox', '-100 -50 200 100');
    const { thumbSvgString, heroSvgString } = buildRenderSnapshots(compiled, { width: 200, height: 100 });
    expect(heroSvgString).toContain('viewBox="-100 -50 200 100"');
    expect(thumbSvgString).toContain('viewBox="-50 -50 100 100"');
  });

  it('captures go through createSvgSnapshot (grid chrome stripped)', () => {
    const { thumbSvgString, heroSvgString } = buildRenderSnapshots(makePreviewSvg(300, 200), {
      width: 300,
      height: 200,
    });
    expect(thumbSvgString).not.toContain('grid-pattern');
    expect(heroSvgString).not.toContain('grid-pattern');
  });
});

// 2d, step 5a: the thumbnail is the main's drawing, so the playground refuses
// one asked for while another program is in the preview. When the main is back,
// retryWhenIdle asks again after the next idle stretch, but only if one is due.
describe('retryWhenIdle', () => {
  it('asks again after the idle stretch when a thumbnail is due, and never when none is', async () => {
    vi.useFakeTimers();
    try {
      const { default: thumbnailService } = await import('../playground/services/thumbnail-service.js');
      const asked: string[] = [];
      const listen = (e: Event) => asked.push((e as Event & { detail: { workspaceId: string } }).detail.workspaceId);
      document.addEventListener('thumbnail-auto-generate', listen);
      const idle = 5 * 60 * 1000;

      thumbnailService.startAutoGeneration('ws-1');
      thumbnailService.setThumbnailContentHash('saved');
      // Nothing changed since the thumbnail: nothing is due.
      thumbnailService.retryWhenIdle();
      vi.advanceTimersByTime(idle + 1);
      expect(asked).toEqual([]);

      // An edit: due, asked after the idle stretch (and refused, say: another program was shown).
      thumbnailService.onContentChanged('edited');
      vi.advanceTimersByTime(idle + 1);
      expect(asked).toEqual(['ws-1']);
      // The main back in the preview: asked again after the next idle stretch.
      thumbnailService.retryWhenIdle();
      vi.advanceTimersByTime(idle + 1);
      expect(asked).toEqual(['ws-1', 'ws-1']);

      document.removeEventListener('thumbnail-auto-generate', listen);
      thumbnailService.stopAutoGeneration();
    } finally {
      vi.useRealTimers();
    }
  });
});
