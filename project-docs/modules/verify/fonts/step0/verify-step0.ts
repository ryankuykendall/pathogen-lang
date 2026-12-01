// Font files, build step 0 (note 104, decision 12): do PNG export,
// thumbnails and the snapshot card set a text layer's text in its font?
// Runs on the dev playground's scratch page, with the playground's own
// modules: the export dialog's _downloadPng, the thumbnail service's
// buildRenderSnapshots, and the snapshot card (captureSnapshot and
// renderSnapshotCard), each rasterized as the app does, through an <img>.
// Nothing is uploaded. The fonts passed are the preview pane's
// renderedFontBinaries, so run "before" and "after" with the same script.
//
//   npm run dev:stack   (served with build:website:dev)
//   npx tsx project-docs/modules/verify/fonts/step0/verify-step0.ts before
//
// Then the snapshots page's Export (a stored snapshot SVG, its fonts fetched
// by name with fetchTextFonts, the same dialog's PNG), and the crop dialog;
// pageFaces counts the page's fonts as each dialog opens and closes.
//
// Writes <label>-<sample>-{png-export,thumbnail,hero,snapshot-card,
// snapshot-page-png-export,export-dialog}.png and <label>-timings.json
// beside this script.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const label = process.argv[2] ?? 'run';
const DIR = join(process.cwd(), 'project-docs', 'modules', 'verify', 'fonts', 'step0');
const PAGES_URL = 'http://localhost:3000';
const SAMPLES = ['two-fonts', 'whole-family'];

function stateUrl(code: string): string {
  const state = { code, w: 400, h: 220, s: '#000000', bg: '#ffffff', sw: 2 };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(state))).toString('base64');
  return `${PAGES_URL}/workspace/scratch?state=${encodeURIComponent(encoded)}`;
}

async function waitFor<T>(what: string, probe: () => Promise<T | null | false>, ms = 60_000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`timed out waiting for ${what}`);
}

function savePng(name: string, dataUrl: string): void {
  writeFileSync(join(DIR, name), Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}

async function runSample(page: Page, sample: string): Promise<Record<string, unknown>> {
  const code = readFileSync(join(DIR, `${sample}.pathogen`), 'utf8');
  await page.goto(stateUrl(code), { waitUntil: 'domcontentloaded', timeout: 60_000 });

  // The preview has drawn both texts, with the Japanese family's faces in its font CSS.
  await waitFor('the preview to draw both texts with their fonts', async () =>
    page.evaluate(() => {
      const find = (root: Document | ShadowRoot, sel: string): Element | null => {
        const hit = root.querySelector(sel);
        if (hit) return hit;
        for (const el of Array.from(root.querySelectorAll('*'))) {
          const inner = el.shadowRoot ? find(el.shadowRoot, sel) : null;
          if (inner) return inner;
        }
        return null;
      };
      const pane = find(document, 'svg-preview-pane') as (Element & { preview?: SVGSVGElement }) | null;
      const svg = pane?.preview;
      if (!svg || !svg.innerHTML.includes('Gear Works') || !svg.innerHTML.includes('歯車')) return false;
      const css = svg.ownerDocument.getElementById('pathogen-fonts')?.textContent ?? '';
      return css.includes('Noto Sans JP') && css.includes('Raleway');
    }),
  );
  await new Promise((r) => setTimeout(r, 1500));

  const out = (await page.evaluate(async () => {
    const find = (root: Document | ShadowRoot, sel: string): Element | null => {
      const hit = root.querySelector(sel);
      if (hit) return hit;
      for (const el of Array.from(root.querySelectorAll('*'))) {
        const inner = el.shadowRoot ? find(el.shadowRoot, sel) : null;
        if (inner) return inner;
      }
      return null;
    };
    const toDataUrl = (blob: Blob): Promise<string> =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

    const pane = find(document, 'svg-preview-pane') as Element & {
      preview: SVGSVGElement;
      renderedFontBinaries?: unknown[];
    };
    const svg = pane.preview;
    const fonts = pane.renderedFontBinaries;
    const fontCss = svg.ownerDocument.getElementById('pathogen-fonts')?.textContent ?? '';
    const { store } = await import('/state/store.js');
    const state = store.getAll() as Record<string, unknown>;

    // 1. PNG export, through the dialog (opened as the menu does).
    (window as unknown as { __facesBeforeOpen: number }).__facesBeforeOpen = document.fonts.size;
    document.dispatchEvent(new CustomEvent('open-export', { bubbles: true, composed: true }));
    const modal = find(document, 'export-modal') as Element & {
      _exportSettings: Record<string, unknown>;
      _downloadPng: () => Promise<Blob>;
    };
    modal._exportSettings.pngScale = 2;
    await modal._downloadPng(); // warm-up: the legend's fonts are fetched once
    const exportTimes: number[] = [];
    let png: Blob | null = null;
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      png = await modal._downloadPng();
      exportTimes.push(performance.now() - t0);
    }

    // 2. The thumbnail and hero, as generateThumbnail builds and rasterizes them.
    const thumbs = await import('/services/thumbnail-service.js');
    const raster = await import('/utils/svg-raster.js');
    const thumbTimes: number[] = [];
    let thumb: Blob | null = null;
    let hero: Blob | null = null;
    let snaps: { thumbSvgString: string; heroSvgString: string } | null = null;
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      snaps = thumbs.buildRenderSnapshots(svg, state, undefined, fonts);
      thumb = await raster.rasterizeSvgString(snaps!.thumbSvgString, 1024, 1024);
      thumbTimes.push(performance.now() - t0);
    }
    const heroDims = raster.aspectFit(400, 220, 1440);
    hero = await raster.rasterizeSvgString(snaps!.heroSvgString, heroDims.width, heroDims.height);

    // 3. The snapshot card.
    const capture = await import('/services/snapshot-capture.js');
    const cap = capture.captureSnapshot(svg, {
      renderedCode: 'x',
      width: 400,
      height: 220,
      background: '#ffffff',
      fonts,
    });
    const card = await capture.renderSnapshotCard(cap);
    // For the second pass, after the dialog's screenshot.
    (window as unknown as { __storedSvg: string }).__storedSvg = cap.svg;

    return {
      fontsInPreview: (fontCss.match(/@font-face/g) ?? []).length,
      previewFontCssKB: Math.round(fontCss.length / 1024),
      thumbSvgKB: Math.round(snaps!.thumbSvgString.length / 1024),
      cardSvgKB: Math.round(cap.cardSvg.length / 1024),
      storedSnapshotSvgHasFontFace: cap.svg.includes('@font-face'),
      exportMs: exportTimes.map(Math.round),
      exportMedianMs: Math.round(median(exportTimes)),
      thumbMs: thumbTimes.map(Math.round),
      thumbMedianMs: Math.round(median(thumbTimes)),
      png: await toDataUrl(png!),
      thumb: await toDataUrl(thumb!),
      hero: await toDataUrl(hero!),
      card: await toDataUrl(card),
    };
  })) as Record<string, unknown>;

  // The export dialog itself, still open: its preview against the file.
  await page.screenshot({ path: join(DIR, `${label}-${sample}-export-dialog.png`) });

  const second = (await page.evaluate(async (source: string) => {
    const find = (root: Document | ShadowRoot, sel: string): Element | null => {
      const hit = root.querySelector(sel);
      if (hit) return hit;
      for (const el of Array.from(root.querySelectorAll('*'))) {
        const inner = el.shadowRoot ? find(el.shadowRoot, sel) : null;
        if (inner) return inner;
      }
      return null;
    };
    const toDataUrl = (blob: Blob): Promise<string> =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    const pane = find(document, 'svg-preview-pane') as Element & {
      preview: SVGSVGElement;
      renderedFontBinaries?: unknown[];
    };
    const svg = pane.preview;
    const fonts = pane.renderedFontBinaries;
    const { store } = await import('/state/store.js');
    const state = store.getAll() as Record<string, unknown>;
    const modal = find(document, 'export-modal') as Element & {
      _exportSettings: Record<string, unknown>;
      _downloadPng: () => Promise<Blob>;
    };
    const facesNone = (window as unknown as { __facesBeforeOpen?: number }).__facesBeforeOpen ?? null;

    // 3b. A setting that rebuilds the dialog's preview (the grid) keeps the
    // same faces on the page: nothing is swapped, so nothing flashes.
    const facesBeforeRebuild = [...document.fonts];
    const rebuilding = modal as unknown as { _exportOverrides: Record<string, unknown>; _rebuildPreview: () => void };
    rebuilding._exportOverrides.gridEnabled = true;
    rebuilding._rebuildPreview();
    const facesAfterRebuild = [...document.fonts];
    const rebuildKeptFaces =
      facesBeforeRebuild.length === facesAfterRebuild.length &&
      facesBeforeRebuild.every((face, i) => face === facesAfterRebuild[i]);
    rebuilding._exportOverrides.gridEnabled = false;
    rebuilding._rebuildPreview();

    // 4. The snapshots page's Export: the stored SVG (no fonts in it), its
    // fonts fetched by name (fetchTextFonts), then the same dialog's PNG.
    const facesBefore = document.fonts.size;
    (modal as unknown as { close: () => void }).close();
    const facesAfterClose = document.fonts.size;
    const sanitize = await import('/utils/sanitize-svg-dom.js');
    const textFonts = await import('/utils/text-fonts.js');
    const stored = sanitize.parseSnapshotSvg((window as unknown as { __storedSvg: string }).__storedSvg);
    const t0 = performance.now();
    const fetched = await textFonts.fetchTextFonts(stored);
    const fetchMs = performance.now() - t0;
    (modal as unknown as { open: (s: SVGSVGElement, st: unknown, f: unknown) => void }).open(
      stored,
      { ...state, width: 400, height: 220, code: 'x' },
      fetched,
    );
    const facesWhileOpen = document.fonts.size;
    modal._exportSettings.pngScale = 2;
    const snapshotPagePng = await modal._downloadPng();
    (modal as unknown as { close: () => void }).close();

    // 5. The crop dialog (Set thumbnail) shows the faces while open, and takes them off on close.
    const crop = find(document, 'thumbnail-crop-modal') as Element & {
      open: (s: SVGSVGElement, st: unknown, o: unknown) => void;
      close: () => void;
      _updatePreviews: () => void;
    };
    crop.open(svg, state, { fonts: () => pane.renderedFontBinaries ?? [] });
    const facesWhileCropOpen = document.fonts.size;
    // Its size previews are redrawn as the crop moves, each with the faces embedded.
    const longTasks: number[] = [];
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) longTasks.push(Math.round(entry.duration));
    });
    observer.observe({ type: 'longtask', buffered: false });
    const cropPreviewMs: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t = performance.now();
      crop._updatePreviews();
      cropPreviewMs.push(Math.round(performance.now() - t));
      await new Promise((r) => setTimeout(r, 200));
    }
    await new Promise((r) => setTimeout(r, 300));
    observer.disconnect();
    crop.close();
    const facesAfterCropClose = document.fonts.size;

    // 6. The review screen's Regenerate: a compile, generateSvg's string, the
    // compile's fonts embedded into a copy of it (the stored drawing stays bare).
    const compiler = (await import('/services/compiler-worker.js')).default;
    const result = (await compiler.compileWithContext(source, 9001, undefined, {})) as {
      fontBinaries?: unknown[];
    };
    const lib = (window as unknown as { PathogenLang: { generateSvg: (r: unknown, o: unknown) => string } })
      .PathogenLang;
    const reviewSvg = lib.generateSvg(result, { viewBox: '0 0 400 220', width: '400', height: '220' });
    const reviewCopy = textFonts.embedTextFontsInString(reviewSvg, (result.fontBinaries ?? []) as never);
    const raster = await import('/utils/svg-raster.js');
    const reviewHero = await raster.rasterizeSvgString(reviewCopy, 800, 440);

    return {
      pageFaces: {
        beforeExportDialog: facesNone,
        exportDialogOpen: facesBefore,
        afterClose: facesAfterClose,
        snapshotPageDialogOpen: facesWhileOpen,
        cropDialogOpen: facesWhileCropOpen,
        afterCropClose: facesAfterCropClose,
      },
      rebuildKeptFaces,
      cropPreviewMs,
      cropPreviewLongTasksMs: longTasks,
      snapshotPageFetchedFaces: fetched.length,
      snapshotPageFetchMs: Math.round(fetchMs),
      snapshotPagePng: await toDataUrl(snapshotPagePng),
      reviewSvgHasFontFace: reviewSvg.includes('@font-face'),
      reviewCopyFaces: (reviewCopy.match(/@font-face/g) ?? []).length,
      reviewHeroPng: await toDataUrl(reviewHero),
    };
  }, code)) as Record<string, unknown>;

  savePng(`${label}-${sample}-png-export.png`, out.png as string);
  savePng(`${label}-${sample}-thumbnail.png`, out.thumb as string);
  savePng(`${label}-${sample}-hero.png`, out.hero as string);
  savePng(`${label}-${sample}-snapshot-card.png`, out.card as string);
  savePng(`${label}-${sample}-snapshot-page-png-export.png`, second.snapshotPagePng as string);
  savePng(`${label}-${sample}-review-hero.png`, second.reviewHeroPng as string);
  delete second.snapshotPagePng;
  delete second.reviewHeroPng;
  Object.assign(out, second);
  delete out.png;
  delete out.thumb;
  delete out.hero;
  delete out.card;
  return out;
}

const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1400, height: 1000 } });
const timings: Record<string, unknown> = {};
try {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  // tsx names functions with a helper the page doesn't have.
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  for (const sample of SAMPLES) {
    timings[sample] = await runSample(page, sample);
    console.log(sample, JSON.stringify(timings[sample]));
  }
  if (pageErrors.length > 0) console.log('page errors:', pageErrors);
  timings.pageErrors = pageErrors;
} finally {
  await browser.close();
}
writeFileSync(join(DIR, `${label}-timings.json`), `${JSON.stringify(timings, null, 2)}\n`);
console.log(`wrote ${label}-* to ${DIR}`);
