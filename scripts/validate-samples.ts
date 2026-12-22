import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';
import puppeteer from 'puppeteer';

import { isModuleSource } from '../src';
import { StringTextDocument } from '../src/language-services/document';
import { formatDocument } from '../src/language-services/formatter';

// Margin requirement (px in SVG coordinate space); overridable with --margin
const MARGIN_PX = 15;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ElementInfo {
  tagName: string;
  id: string;
  className: string;
  textContent: string;
  snippetGroup: string; // empty if not in a snippet, otherwise a unique group ID
  bbox: { x: number; y: number; width: number; height: number   /** Position in the extracted element list (pairs `hits` with geometry). */
  index: number;
  /** Text only: fraction of this text's area that lands on a geometry element's real stroke or fill, keyed by that element's index. */
  hits?: Record<number, number>;
  /**
   * Text only: the geometry elements this text sits wholly inside the fill of,
   * with none of it on their stroke. That is a label on a filled shape (a name
   * on a panel, a number on a card), not a collision.
   */
  backdrops?: Record<number, boolean>;
};
}

interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Warning {
  type:
    | 'margin'
    | 'text-text-collision'
    | 'text-geometry-collision'
    | 'geometry-geometry-collision'
    | 'dead-space'
    | 'grouplayer'
    | 'formatting';
  message: string;
}

interface FileResult {
  file: string;
  warnings: Warning[];
  previewPath: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/** Compute the overlap area between two rects. Returns 0 if no overlap. */
function overlapArea(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): number {
  const overlapX = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const overlapY = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return overlapX * overlapY;
}

/** Minimum overlap as fraction of the smaller element's area to report a collision. */
const OVERLAP_THRESHOLD = 0.15;

function isTextElement(el: ElementInfo): boolean {
  return el.tagName === 'text' || el.tagName === 'tspan';
}

function isGeometryElement(el: ElementInfo): boolean {
  return ['path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'].includes(el.tagName);
}

/** Skip structural elements that span the full canvas (backgrounds, grids). */
function isBackgroundElement(el: ElementInfo, viewBox: ViewBox): boolean {
  const b = el.bbox;
  // Element covers >90% of the viewBox in both dimensions → likely bg/grid
  return (
    b.width > viewBox.width * 0.9 &&
    b.height > viewBox.height * 0.9
  );
}

function truncate(s: string, max = 30): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 3) + '...';
}

// ---------------------------------------------------------------------------
// Core validation
// ---------------------------------------------------------------------------

function runChecks(
  elements: ElementInfo[],
  viewBox: ViewBox,
  sourceHasGroupLayer: boolean,
  sourceLayerCount: number,

  marginPx: number = MARGIN_PX,
  /** --labels: filled with each text the label rule passes that the area test would have flagged. */
  labels: string[] | null = null,
): Warning[] {
  const warnings: Warning[] = [];

  // Filter out background/grid elements for collision and margin checks
  const contentElements = elements.filter((el) => !isBackgroundElement(el, viewBox));
  const textElements = contentElements.filter(isTextElement);
  const geometryElements = contentElements.filter(isGeometryElement);

  // 1. Margin check — all content elements must have 15px clearance from viewBox edges
  for (const el of contentElements) {
    const b = el.bbox;
    if (b.width === 0 && b.height === 0) continue; // invisible

    const top = b.y - viewBox.y;
    const left = b.x - viewBox.x;
    const right = (viewBox.x + viewBox.width) - (b.x + b.width);
    const bottom = (viewBox.y + viewBox.height) - (b.y + b.height);

    const violations: string[] = [];
    if (top < marginPx) violations.push(`top: ${top.toFixed(1)}px`);
    if (left < marginPx) violations.push(`left: ${left.toFixed(1)}px`);
    if (right < marginPx) violations.push(`right: ${right.toFixed(1)}px`);
    if (bottom < marginPx) violations.push(`bottom: ${bottom.toFixed(1)}px`);

    if (violations.length > 0) {
      const label = el.textContent
        ? `<${el.tagName}> "${truncate(el.textContent)}"`
        : `<${el.tagName}>${el.id ? '#' + el.id : ''}`;
      warnings.push({
        type: 'margin',
        message: `${label} violates ${marginPx}px margin — ${violations.join(', ')}`,
      });
    }
  }

  // Helper: should we skip collision between two elements?
  // Only skip if BOTH are in the SAME snippet group (intra-group).
  // Cross-group collisions must still be reported.
  function sameSnippet(a: ElementInfo, b: ElementInfo): boolean {
    return a.snippetGroup !== '' && a.snippetGroup === b.snippetGroup;
  }

  // 2. Text-text collision
  for (let i = 0; i < textElements.length; i++) {
    for (let j = i + 1; j < textElements.length; j++) {
      const a = textElements[i];
      const b = textElements[j];
      if (a.bbox.width === 0 || b.bbox.width === 0) continue;
      if (sameSnippet(a, b)) continue;
      if (rectsOverlap(a.bbox, b.bbox)) {
        warnings.push({
          type: 'text-text-collision',
          message: `Text overlap: "${truncate(a.textContent)}" ↔ "${truncate(b.textContent)}"`,
        });
      }
    }
  }

  // 3. Text-geometry collision (with overlap threshold to reduce false positives)
  for (const text of textElements) {
    if (text.bbox.width === 0) continue;
    const textArea = text.bbox.width * text.bbox.height;
    if (textArea === 0) continue;
    for (const geo of geometryElements) {
      if (geo.bbox.width === 0) continue;
      if (sameSnippet(text, geo)) continue;
      // A label that lies wholly inside a shape's fill, clear of its stroke,
      // is written on that shape. Text that straddles the shape's edge, or
      // touches its stroke, is still measured below.
      if (text.backdrops?.[geo.index]) {
        // --labels: say what the area test alone would have made of this one,
        // so the rule can be audited over samples written before it.
        if (labels) {
          const sampled = text.hits?.[geo.index];
          const share = sampled !== undefined ? sampled : overlapArea(text.bbox, geo.bbox) / textArea;
          if (share >= OVERLAP_THRESHOLD) {
            const shape = geo.id ? `<${geo.tagName}>#${geo.id}` : `<${geo.tagName}>`;
            labels.push(`"${truncate(text.textContent)}" lies wholly inside the fill of ${shape}`);
          }
        }
        continue;
      }
      // The measured fraction (text area on the element's real stroke or fill)
      // wins; the bounding-box overlap is the fallback when nothing was sampled.
      const measured = text.hits?.[geo.index];
      const fraction = measured !== undefined ? measured : overlapArea(text.bbox, geo.bbox) / textArea;
      if (fraction >= OVERLAP_THRESHOLD) {
        const geoLabel = geo.id ? `<${geo.tagName}>#${geo.id}` : `<${geo.tagName}>`;
        const pct = (fraction * 100).toFixed(0);
        const how = measured !== undefined ? 'of text area on its stroke/fill' : 'of text area, by bounding box';
        warnings.push({
          type: 'text-geometry-collision',
          message: `Text "${truncate(text.textContent)}" overlaps ${geoLabel} (${pct}% ${how})`,
        });
      }
    }
  }

  // 3a. Text crossing a divider. A hairline that spans most of the canvas is a
  // panel divider, and a label that strays across it has left its column; the
  // area test above cannot see that (a 0.5-wide stroke is ~1% of any label).
  for (const geo of geometryElements) {
    const vertical = geo.bbox.width <= 1.5 && geo.bbox.height >= viewBox.height * 0.5;
    const horizontal = geo.bbox.height <= 1.5 && geo.bbox.width >= viewBox.width * 0.5;
    if (!vertical && !horizontal) continue;
    for (const text of textElements) {
      if (text.bbox.width === 0) continue;
      if (sameSnippet(text, geo)) continue;
      if (rectsOverlap(text.bbox, geo.bbox)) {
        const geoLabel = geo.id ? `<${geo.tagName}>#${geo.id}` : `<${geo.tagName}>`;
        warnings.push({
          type: 'text-geometry-collision',
          message: `Text "${truncate(text.textContent)}" crosses the divider ${geoLabel}`,
        });
      }
    }
  }

  // 3b. Geometry-geometry collision — only between snippet bg paths and non-snippet paths.
  // Anatomy diagrams have many legitimately overlapping paths (curves, tangent lines, arcs).
  // We only want to catch shapes that visually intrude into code block regions.
  const snippetGeo = geometryElements.filter((el) => el.snippetGroup !== '');
  const nonSnippetGeo = geometryElements.filter((el) => el.snippetGroup === '');
  for (const shape of nonSnippetGeo) {
    if (shape.bbox.width === 0) continue;
    for (const snippetBg of snippetGeo) {
      if (snippetBg.bbox.width === 0) continue;
      const snippetArea = snippetBg.bbox.width * snippetBg.bbox.height;
      if (snippetArea === 0) continue;
      const overlap = overlapArea(shape.bbox, snippetBg.bbox);
      if (overlap / snippetArea >= OVERLAP_THRESHOLD) {
        warnings.push({
          type: 'geometry-geometry-collision',
          message: `Shape <${shape.tagName}> intrudes into code block (${((overlap / snippetArea) * 100).toFixed(0)}% of block area)`,
        });
      }
    }
  }

  // 4. GroupLayer check — warn if source has >3 named layers but no GroupLayer
  if (!sourceHasGroupLayer && sourceLayerCount > 3) {
    warnings.push({
      type: 'grouplayer',
      message: `Source defines ${sourceLayerCount} layers but uses no GroupLayer for organization`,
    });
  }

  // 5. Dead space check — warn if content uses less than 50% of viewBox height
  if (contentElements.length > 0) {
    let minY = Infinity, maxY = -Infinity;
    for (const el of contentElements) {
      if (el.bbox.width === 0 && el.bbox.height === 0) continue;
      if (el.bbox.y < minY) minY = el.bbox.y;
      if (el.bbox.y + el.bbox.height > maxY) maxY = el.bbox.y + el.bbox.height;
    }
    const contentHeight = maxY - minY;
    const usageRatio = contentHeight / viewBox.height;
    if (usageRatio < 0.5) {
      warnings.push({
        type: 'dead-space',
        message: `Content uses only ${(usageRatio * 100).toFixed(0)}% of viewBox height (${contentHeight.toFixed(0)}px of ${viewBox.height}px) — consider reducing viewBox height`,
      });
    }
  }

  return warnings;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const program = new Command();
program
  .name('validate-samples')
  .description(
    'Validate blog sample SVGs: margins, text collisions, GroupLayer usage. ' +
    'Generates PNG previews for agentic review. ' +
    'Currently a soft gate (warnings only). Add --strict to exit non-zero on any warning.',
  )
  .argument('[dir]', 'Directory of compiled samples, or a parent of per-post directories', 'website/blog/samples')
  .option('--strict', 'Exit with code 1 if any warnings are found')
  .option('--margin <px>', 'Margin requirement in px', String(MARGIN_PX))
  .option(
    '--labels',
    'Also list each text that passes as a label on a filled shape (wholly inside its fill, off its stroke) and that the area test alone would have flagged: an audit of that rule',
  )
  .option('--no-previews', 'Write no preview PNGs: check only, and change no file')
  .action(async (dir: string, opts: { strict?: boolean; margin?: string; labels?: boolean; previews?: boolean }) => {
    const margin = parseInt(opts.margin || String(MARGIN_PX), 10);
    const sampleDir = resolve(dir);

    if (!existsSync(sampleDir)) {
      console.error(`Directory not found: ${sampleDir}`);
      process.exit(1);
    }

    // A directory of compiled samples, or a parent whose subdirectories are
    // (npm run validate:samples with no argument sweeps every post). A post's
    // directory can be both: its one-file samples, and a folder for each sample
    // with several files (website/blog/CLAUDE.md "Samples with several files").
    //
    // Inside such a folder, an .svg is a sample's drawing only beside the program
    // that drew it (main.svg beside main.pathogen): any other is a file the
    // project imports, and isn't held to a drawing's margins.
    //
    // "Inside such a folder" is read from the path's own names, from its last
    // `samples` folder on (samples/post58/gear-train/…), never from where the
    // repository happens to sit: a checkout under a folder named post1 changes nothing.
    const names = sampleDir.split(/[\\/]/);
    const samplesAt = names.lastIndexOf('samples');
    const inSampleFolder =
      samplesAt >= 0 && /^post\d+$/.test(names[samplesAt + 1] ?? '') && names.length > samplesAt + 2;
    /** The sample's own folder (samples/post58/gear-train), not a folder inside it. */
    const isSampleRoot = inSampleFolder && names.length === samplesAt + 3;
    const drewIt = (svg: string): boolean => {
      const program = join(sampleDir, svg.replace(/\.svg$/, '.pathogen'));
      // A module draws nothing: an .svg beside one is a file the project imports.
      return existsSync(program) && !isModuleSource(readFileSync(program, 'utf-8'));
    };
    const svgFiles = readdirSync(sampleDir)
      .filter((f) => f.endsWith('.svg'))
      .filter((f) => !inSampleFolder || drewIt(f))
      .sort();
    const holdsSvg = (folder: string): boolean =>
      readdirSync(folder).some((g) =>
        statSync(join(folder, g)).isDirectory() ? g !== 'previews' && holdsSvg(join(folder, g)) : g.endsWith('.svg'),
      );
    const subDirs = readdirSync(sampleDir)
      .filter((f) => f !== 'previews' && statSync(join(sampleDir, f)).isDirectory() && holdsSvg(join(sampleDir, f)))
      .sort();
    if (svgFiles.length === 0 && subDirs.length === 0) {
      // A folder of a sample's imported files (art/, data/) has no drawing of its own.
      if (inSampleFolder) return;
      console.error(`No .svg files found in ${sampleDir} (run npm run compile:samples first)`);
      process.exit(1);
    }
    let failedSubDirs = 0;
    for (const sub of subDirs) {
      const run = spawnSync(
        'npx',
        [
          'tsx',
          fileURLToPath(import.meta.url),
          join(sampleDir, sub),
          '--margin',
          String(margin),
          ...(opts.strict ? ['--strict'] : []),
          ...(opts.labels ? ['--labels'] : []),
          ...(opts.previews === false ? ['--no-previews'] : []),
        ],
        {
          stdio: 'inherit',
        },
      );
      if (run.status !== 0) failedSubDirs++;
    }
    if (svgFiles.length === 0) {
      if (failedSubDirs > 0) process.exit(1);
      return;
    }

    // A sample with several files shows each one in its code panel, so its modules
    // are held to the formatter too, as each program is with its own drawing. They're
    // checked once, from the sample's own folder, and named on its first drawing.
    let modulesChecked = false;
    const unformattedModules = (): string[] => {
      if (!isSampleRoot || modulesChecked) return [];
      modulesChecked = true;
      const found: string[] = [];
      const walk = (folder: string): void => {
        for (const entry of readdirSync(folder).sort()) {
          const path = join(folder, entry);
          if (statSync(path).isDirectory()) {
            if (entry !== 'previews') walk(path);
          } else if (entry.endsWith('.pathogen')) {
            try {
              const source = readFileSync(path, 'utf-8');
              if (!isModuleSource(source)) continue;
              const edits = formatDocument(new StringTextDocument(source));
              if (edits.length > 0 && edits[0].newText !== source) found.push(path.slice(sampleDir.length + 1));
            } catch {
              // Unparseable source surfaces as a compile failure elsewhere.
            }
          }
        }
      };
      walk(sampleDir);
      return found;
    };

    // Create previews directory
    const previewDir = join(sampleDir, 'previews');
    const writePreviews = opts.previews !== false;
    if (writePreviews && !existsSync(previewDir)) {
      mkdirSync(previewDir, { recursive: true });
    }
    let totalLabels = 0;

    console.log(`Validating ${svgFiles.length} samples in ${dir}`);
    console.log(`  Margin requirement: ${margin}px`);
    console.log();

    // Launch Puppeteer
    // chrome-headless-shell: see renderPng in src/cli.ts — the new headless
    // mode's screenshots can stall on a sleeping display.
    const browser = await puppeteer.launch({ headless: 'shell' });
    const page = await browser.newPage();

    const results: FileResult[] = [];
    let totalWarnings = 0;

    for (const svgFile of svgFiles) {
      const svgPath = join(sampleDir, svgFile);
      const name = basename(svgFile, '.svg');
      const pathogenPath = join(sampleDir, `${name}.pathogen`);
      const previewPath = join(previewDir, `${name}.png`);

      // Read source for GroupLayer and formatting checks
      let sourceHasGroupLayer = false;
      let sourceLayerCount = 0;
      let needsFormatting = false;
      if (existsSync(pathogenPath)) {
        const source = readFileSync(pathogenPath, 'utf-8');
        sourceHasGroupLayer = /GroupLayer/.test(source);
        // Count distinct named layer definitions
        const layerDefs = source.match(/(?:define\s+)?(?:PathLayer|TextLayer)\s*\(/g);
        sourceLayerCount = layerDefs ? layerDefs.length : 0;
        // Published samples must be formatter-clean — long one-line style
        // blocks soft-wrap badly in the mini-workspace code panel.
        try {
          const edits = formatDocument(new StringTextDocument(source));
          needsFormatting = edits.length > 0 && edits[0].newText !== source;
        } catch {
          // Unparseable source surfaces as a compile failure elsewhere.
        }
      }

      // Load SVG in Puppeteer
      const svgContent = readFileSync(svgPath, 'utf-8');

      // Parse viewBox from SVG
      const vbMatch = svgContent.match(/viewBox="([^"]+)"/);
      const vbParts = vbMatch ? vbMatch[1].split(/\s+/).map(Number) : [0, 0, 200, 200];
      const viewBox: ViewBox = {
        x: vbParts[0],
        y: vbParts[1],
        width: vbParts[2],
        height: vbParts[3],
      };

      // Set viewport to match SVG dimensions
      // A ViewBox a program works out needn't be a whole number, and the
      // browser takes only whole pixels for its window.
      await page.setViewport({ width: Math.ceil(viewBox.width), height: Math.ceil(viewBox.height), deviceScaleFactor: 2 });

      // Load SVG as data URI
      const dataUri = `data:image/svg+xml;base64,${Buffer.from(svgContent).toString('base64')}`;
      const html = `<!DOCTYPE html>
<html><head><style>
  * { margin: 0; padding: 0; }
  body { background: #0f172a; }
  img { display: block; width: ${viewBox.width}px; height: ${viewBox.height}px; }
</style></head>
<body><img src="${dataUri}"></body></html>`;

      // For element extraction, load the SVG inline
      const inlineHtml = `<!DOCTYPE html>
<html><head><style>
  * { margin: 0; padding: 0; }
  body { background: #0f172a; }
  svg { display: block; }
</style></head>
<body>${svgContent}</body></html>`;

      // Extract element bounding rects from inline SVG
      await page.setContent(inlineHtml, { waitUntil: 'domcontentloaded' });

      const elements: ElementInfo[] = await page.evaluate(() => {
        const svg = document.querySelector('svg');
        if (!svg) return [];

        const results: ElementInfo[] = [];
        const svgRect = svg.getBoundingClientRect();
        const svgVB = svg.viewBox.baseVal;
        const scaleX = svgVB.width / svgRect.width;
        const scaleY = svgVB.height / svgRect.height;

        // Find code snippet groups — .toCodeSnippetBlock() output.
        // Structure: a <g> whose first <path> child has fill="#1e293b" (snippet bg),
        // plus <text> children with monospace font. The bg path is a roundRect.
        const snippetGroupIds = new Map<Element, string>();
        let snippetIdx = 0;
        for (const g of svg.querySelectorAll('g')) {
          const firstPath = g.querySelector(':scope > path');
          if (!firstPath) continue;
          const fill = firstPath.getAttribute('fill');
          if (fill !== '#1e293b') continue;
          const hasText = g.querySelector(':scope > text') !== null;
          if (hasText) {
            snippetGroupIds.set(g, `snippet-${snippetIdx++}`);
          }
        }

        // Collect text elements (not tspans) and geometry elements
        const textEls = svg.querySelectorAll('text');
        const geoEls = svg.querySelectorAll('path, circle, ellipse, line, polyline, polygon, rect');

        const nodes: Element[] = [];
        const rects: DOMRect[] = [];
        for (const el of [...textEls, ...geoEls]) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) continue;
          nodes.push(el);
          rects.push(rect);

          // Find which snippet group this element belongs to (if any)
          let snippetGroup = '';
          let parent = el.parentElement;
          while (parent && parent !== svg) {
            const gid = snippetGroupIds.get(parent);
            if (gid) { snippetGroup = gid; break; }
            parent = parent.parentElement;
          }

          results.push({
            index: results.length,
            tagName: el.tagName.toLowerCase(),
            id: el.id || '',
            className: el.getAttribute('class') || '',
            textContent: el.tagName.toLowerCase() === 'text'
              ? (el.textContent?.trim() || '')
              : '',
            snippetGroup,
            bbox: {
              x: svgVB.x + (rect.x - svgRect.x) * scaleX,
              y: svgVB.y + (rect.y - svgRect.y) * scaleY,
              width: rect.width * scaleX,
              height: rect.height * scaleY,
            },
          });
        }

        // A bounding box says where a path *could* be; a linkage's hull or a
        // sheet of dimension lines boxes every label inside it. Measure the
        // text against the geometry's real stroke and fill instead: sample a
        // grid over the text's rect and ask the element whether each point
        // is on its stroke (at its stroke width) or inside its fill.
        for (let i = 0; i < results.length; i++) {
          if (results[i].tagName !== 'text') continue;
          const tr = rects[i];
          const hits: Record<number, number> = {};
          const backdrops: Record<number, boolean> = {};
          for (let j = 0; j < results.length; j++) {
            if (results[j].tagName === 'text') continue;
            const gr = rects[j];
            if (gr.right <= tr.left || gr.left >= tr.right || gr.bottom <= tr.top || gr.top >= tr.bottom) continue;
            const el = nodes[j] as SVGGeometryElement;
            if (typeof el.isPointInStroke !== 'function' || typeof el.getScreenCTM !== 'function') continue;
            const cs = getComputedStyle(el);
            const testStroke = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0;
            const testFill = cs.fill !== 'none';
            if (!testStroke && !testFill) continue;
            const ctm = el.getScreenCTM();
            if (!ctm) continue;
            const inv = ctm.inverse();
            const cols = Math.max(4, Math.min(32, Math.round(tr.width / 2)));
            const rows = Math.max(3, Math.min(12, Math.round(tr.height / 2)));
            let samples = 0;
            let hit = 0;
            let onStroke = 0;
            let inFill = 0;
            for (let r = 0; r < rows; r++) {
              for (let c = 0; c < cols; c++) {
                const sx = tr.left + ((c + 0.5) / cols) * tr.width;
                const sy = tr.top + ((r + 0.5) / rows) * tr.height;
                const pt = new DOMPoint(sx, sy).matrixTransform(inv);
                samples++;
                const stroke = testStroke && el.isPointInStroke(pt);
                const fill = testFill && el.isPointInFill(pt);
                if (stroke) onStroke++;
                if (fill) inFill++;
                if (stroke || fill) hit++;
              }
            }
            hits[j] = samples > 0 ? hit / samples : 0;
            // Every sampled point inside the fill and none on the stroke: the
            // text is written on this shape.
            backdrops[j] = samples > 0 && inFill === samples && onStroke === 0;
          }
          results[i].hits = hits;
          results[i].backdrops = backdrops;
        }

        return results;
      });

      // Run validation checks
      const labels: string[] | null = opts.labels ? [] : null;
      const warnings = runChecks(elements, viewBox, sourceHasGroupLayer, sourceLayerCount, margin, labels);

      // 6. Formatting check — required before review/publication
      if (needsFormatting) {
        warnings.push({
          type: 'formatting',
          message: `Source is not formatter-clean — run: npm run format:samples -- ${sampleDir}`,
        });
      }
      for (const other of unformattedModules()) {
        warnings.push({
          type: 'formatting',
          message: `${other} is not formatter-clean — run: npm run format:samples -- ${sampleDir}`,
        });
      }

      // Screenshot (use the img-based HTML for cleaner rendering)
      if (writePreviews) {
        await page.setContent(html, { waitUntil: 'domcontentloaded' });
        await page.screenshot({ path: previewPath, fullPage: true });
      }

      // Report
      const status = warnings.length === 0 ? '✓' : '⚠';
      console.log(`  ${status} ${name} (${viewBox.width}×${viewBox.height}) — ${warnings.length} warning(s)`);
      for (const w of warnings) {
        console.log(`      [${w.type}] ${w.message}`);
      }
      for (const label of labels ?? []) {
        console.log(`      [label-on-shape, passed] ${label}`);
      }
      totalLabels += labels?.length ?? 0;

      results.push({ file: svgFile, warnings, previewPath });
      totalWarnings += warnings.length;
    }

    await browser.close();

    // Summary
    console.log();
    console.log(`Summary: ${svgFiles.length} files, ${totalWarnings} warning(s)`);
    if (opts.labels) console.log(`Labels passed that the area test would have flagged: ${totalLabels}`);
    if (writePreviews) console.log(`PNG previews: ${previewDir}/`);

    if (totalWarnings > 0 && !opts.strict) {
      console.log();
      console.log(
        'NOTE: This is a soft gate. Fix warnings before agentic review. ' +
        'To enforce as a hard gate, use --strict.',
      );
    }

    if ((totalWarnings > 0 && opts.strict) || failedSubDirs > 0) {
      process.exit(1);
    }
  });

program.parse();
