// Export Modal - Full-screen overlay: the single export workflow for a
// workspace (SVG / PNG / PDF, optional legend, brand watermark).
// Opens via custom event, not routed. Component-local state (not persisted in store).

import { canvasOrigin, createSvgSnapshot } from '../utils/svg-snapshot.js';
import {
  PAGE_PRESETS,
  PT_PER_CM,
  PT_PER_IN,
  computePdfLayout,
  convertUnit,
  CROP_MARK_WIDTH_PT,
} from '../utils/pdf-page-layout.js';
import type { PdfLayout, PdfLayoutInput, Unit } from '../utils/pdf-page-layout.js';
import { filePageSentence, pageFillNote } from '../utils/pdf-page-fill.js';
import { takeEscapeForPicker } from '../utils/color-input-fixes.js';
import {
  coverManifestEntries,
  coverNotes,
  coverPageSize,
  coverTechnicalLine,
  previewFitRect,
} from '../utils/pdf-cover-sheet.js';
import type { CoverManifestEntry, CoverPageSize } from '../utils/pdf-cover-sheet.js';
import { normalizeSvgPaintColors, resolveCssColorToHex } from '../utils/svg-pdf-colors.js';
import { drawingFontLoader, outlineSvgText } from '../utils/svg-text-outliner.js';
import { CODE_PRINT_COLORS, CODE_PRINT_DEFAULT } from '../utils/code-print-palette.js';
import { layoutCodeLines } from '../utils/legend-code-tokens.js';
import type { CodeToken } from '../utils/legend-code-tokens.js';
import {
  buildWatermarkGroup,
  CHAR_WIDTH_FACTOR,
  computeExportScaleFactor,
  createBrandText,
} from '../utils/export-chrome.js';
import { stripToDrawing } from '../utils/export-drawing-only.js';
import { exportFileName, slugInAddress } from '../utils/export-file-name.js';
import { fetchChromeFontRules, injectFontRules } from '../utils/export-fonts.js';
import { embedTextFonts, readTextFonts, showTextFontsOnPage, withRealFontNames } from '../utils/text-fonts.js';
import type { ShownTextFonts, TextFontSource } from '../utils/text-fonts.js';
import type { FontBinaryEntry } from '../services/font-loader.js';
import {
  bandHasInk,
  bandHasNonOpaque,
  buildSampleGrid,
  buildSizeLadder,
  buildTileGrid,
  classifyRasterSamples,
  hexToRgb,
} from '../utils/raster-verify.js';
import type { PanZoomController, ZoomPillElement } from '../../dist/pan-zoom';
import styles from './export-modal.css';
import './shared/pathogen-color-input.js';

// Accent color used for legend border and resize handle (matches app theme)
const ACCENT = '#c0518e';
const ACCENT_LIGHT = 'rgba(192, 81, 142, 0.35)';

const round2 = (n: number): number => Math.round(n * 100) / 100;

// Chain-link icons for the aspect-ratio lock (linked shown when locked).
const ASPECT_LOCK_ICONS = `
  <svg class="linked-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
  <svg class="unlinked-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.84 12.25l1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M5.17 11.75l-1.72 1.71a5 5 0 0 0 7.07 7.07l1.72-1.71"/><line x1="8" y1="2" x2="8" y2="5"/><line x1="2" y1="8" x2="5" y2="8"/><line x1="16" y1="19" x2="16" y2="22"/><line x1="19" y1="16" x2="22" y2="16"/></svg>`;

/** Raster fallback resolution for mask/filter artwork in PDF exports. */
const RASTER_DPI = 300;
const RASTER_MAX_SIDE_PX = 8192;

/** Hard cap for PNG export dimensions (canvas element limit). */
const PNG_MAX_SIDE_PX = 16384;

/**
 * Verified-rasterization retry limits. Very complex artwork (thousands of
 * filtered layers) can make the browser silently wipe or no-op a print-
 * resolution canvas draw; when that is detected the export retries tiled at
 * full size, then down a ×1/√2 size ladder to these floors (long side, px).
 */
const RASTER_MIN_SIDE_PX = 2048;
const PREVIEW_MIN_SIDE_PX = 600;
const RASTER_TILE_PX = 2048;

/**
 * Above this area, skip the single full-canvas draw and go straight to the
 * tiled path: field data (M2 Max, 2026-08-19) shows Chrome silently no-ops
 * single draws somewhere between 19 MP (worked) and 39 MP (blank), so a
 * full-size attempt on a large target is a slow guaranteed failure.
 */
const RASTER_SINGLE_DRAW_MAX_PX = 32_000_000;

/**
 * Verification strategy switch. At or below this area (one readback band),
 * precise pixel scans are cheap. Above it on a GPU-backed canvas, banded
 * getImageData forces repeated full pipeline syncs — a 77 MP scan locked the
 * UI for ~a minute in the field — so large GPU canvases are verified via a
 * single downscale probe instead.
 */
const VERIFY_SCAN_MAX_PX = 4_194_304;
const VERIFY_PROBE_MAX_SIDE = 1024;

/** Outcome of one verified draw attempt (see _verifyCanvasDraw). */
type DrawVerdict = 'ok' | 'wiped' | 'uniform';

interface RasterResult {
  blob: Blob;
  width: number;
  height: number;
}

interface LegendFormData {
  name: string;
  description: string;
  date: string;
  creator: string;
  code: string;
}

interface ExportOverrides {
  gridEnabled: boolean | null;
  gridColor: string | null;
}

interface ExportSettings {
  format: 'svg' | 'png' | 'pdf';
  /**
   * Embed the legend card (title/creator/date/description/code). Reset to
   * false on every open() — the legend is opt-in per export.
   */
  includeLegend: boolean;
  /**
   * SVG only (docs/exporting.md "Drawing only"): the file holds the program's
   * layers and nothing the export adds: no background, branding line, legend
   * or grid. For a machine's software. Kept for the session, like the PNG's
   * transparent background; it has no effect while another format is chosen.
   */
  drawingOnly: boolean;
  /** Color the legend's code listing with the print palette. */
  highlightCode: boolean;
  /** PNG output scale relative to the viewBox, or 'custom' (pixel width). */
  pngScale: number | 'custom';
  pngCustomWidth: number;
  /** Omit the workspace background from the PNG. */
  pngTransparent: boolean;
  /** 'match' | 'custom' | a PAGE_PRESETS id */
  sizing: string;
  orientation: 'portrait' | 'landscape';
  /** Match mode: printed artwork size, in `unit`. */
  artW: number;
  artH: number;
  /** Custom mode: page (trim) size, in `unit`. */
  pageW: number;
  pageH: number;
  /** Custom mode: keep page at the artwork's aspect ratio. */
  ratioLocked: boolean;
  /** Single unit for all dimensions (sizes + margins). */
  unit: Unit;
  margin: number;
  /** Bleed + crop marks. */
  printPrep: boolean;
  /**
   * How the artwork is written into the PDF. 'vector' is exact but PDF viewers
   * choke on very complex artwork (hundreds of thousands of path ops render
   * for minutes or blank) — such artwork defaults to 'raster' (print-resolution
   * image; text + legend stay vector either way).
   */
  artworkMode: 'vector' | 'raster';
  /**
   * Per-export coordinate decimals for artwork paths (SVG + PDF); null =
   * match workspace (no post-processing). Reset to null on every open().
   */
  exportPrecision: number | null;
  /**
   * PDF vector-mode decimation: cull segments below a fraction of a printed
   * dot at the chosen print size. Defaults to 'standard' for complex artwork.
   */
  detail: 'full' | 'fine' | 'standard';
  /**
   * Include the page-1 job-ticket cover (fast preview + spec manifest).
   * Defaults ON for complex artwork, where a heavy vector page 2 makes the
   * file look broken in Finder/Preview.
   */
  coverSheet: boolean;
}

/** The dialog's settings as a workspace first meets them. */
const DEFAULT_EXPORT_SETTINGS: Readonly<ExportSettings> = {
  format: 'svg',
  includeLegend: false,
  drawingOnly: false,
  highlightCode: true,
  pngScale: 2,
  pngCustomWidth: 1600,
  pngTransparent: false,
  sizing: 'match',
  orientation: 'portrait',
  artW: 24,
  artH: 18,
  pageW: 18,
  pageH: 24,
  ratioLocked: true,
  unit: 'in',
  margin: 0.5,
  printPrep: true,
  artworkMode: 'vector',
  exportPrecision: null,
  detail: 'full',
  coverSheet: false,
};

/** Artwork above either threshold defaults the PDF export to raster mode. */
const COMPLEXITY_D_LENGTH = 1_500_000;
const COMPLEXITY_NODE_COUNT = 20_000;

interface WorkspaceState {
  width: number;
  height: number;
  background?: string;
  toFixed?: number | null;
  gridEnabled?: boolean;
  gridColor?: string;
  gridSize?: number;
  workspaceName?: string;
  workspaceDescription?: string;
  code?: string;
  /** The code that drew the preview being exported (the program shown). */
  renderedCode?: string | null;
  /** The files that drew, with the program that drew them (store `renderedFiles`). */
  renderedFiles?: { program: string } | null;
  /** The programs' names, with more than one (store `programNames`, 2g). */
  programNames?: { shown: string; byPath: Record<string, string> } | null;
  [key: string]: unknown;
}

/**
 * The dialog's title: with more than one program, it names the one exported,
 * the program that drew the preview (2g; docs/exporting.md): `Export try-sizes`.
 */
export function exportTitle(state: Pick<WorkspaceState, 'renderedFiles' | 'programNames'>): string {
  const names = state.programNames;
  if (!names) return 'Export';
  const drew = state.renderedFiles?.program;
  return `Export ${(drew !== undefined && names.byPath[drew]) || names.shown}`;
}

interface TextCreateOptions {
  fontSize?: number;
  fontWeight?: string;
  fontFamily?: string;
  cls?: string;
  color?: string;
  anchor?: string;
  /** Explicit line gap for wrapped text (bypasses the legend _scaleFactor). */
  lineGap?: number;
}

interface WrappedTextResult {
  el: SVGTextElement;
  height: number;
}

/** Minimal structural typing for the lazily-imported jsPDF instance. */
interface JsPdfDoc {
  setFillColor: (color: string) => void;
  setDrawColor: (r: number, g: number, b: number) => void;
  setLineWidth: (width: number) => void;
  rect: (x: number, y: number, w: number, h: number, style: string) => void;
  line: (x1: number, y1: number, x2: number, y2: number) => void;
  addImage: (data: Uint8Array, format: string, x: number, y: number, w: number, h: number) => void;
  addPage: (format: [number, number], orientation: 'portrait' | 'landscape') => void;
  output: (type: 'blob') => Blob;
}

class ExportModal extends HTMLElement {
  // Shared pan/zoom controller (transform-during-gesture → bake-on-idle).
  // Destroyed + reconstructed whenever the preview SVG is rebuilt — the
  // controller holds a reference to a specific <svg> element.
  private _panZoom: PanZoomController | null = null;

  // Legend drag state
  private _isDragging = false;

  private _dragStartX = 0;

  private _dragStartY = 0;

  private _legendX = 0;

  private _legendY = 0;

  // Legend resize state
  private _isResizing = false;

  private _resizeStartX = 0;

  private _resizeStartWidth = 0;

  private _legendWidth = 560;

  // SVG canvas dimensions (from store)
  private _canvasWidth = 200;

  private _canvasHeight = 200;

  /** Where the canvas starts: the first two numbers of the program's ViewBox. */
  private _origin = { x: 0, y: 0 };

  // Scale factor: all legend dimensions are multiplied by this
  private _scaleFactor = 1;

  // Snap-to-grid
  private _snapEnabled = true;

  private _snapSize = 10;

  // Form data
  private _formData: LegendFormData = {
    name: '',
    description: '',
    date: '',
    creator: '',
    code: '',
  };

  // Snapshot of workspace state at modal open time
  private _workspaceState: WorkspaceState | null = null;

  // Memoized highlight tokens for the (readonly) code field — the legend
  // rebuilds on every form keystroke; don't re-parse the source each time.
  private _tokenCache: { source: string; lines: CodeToken[][] } | null = null;

  // Export format + PDF print settings. Sizing/unit/margin choices are sticky
  // for the session; artworkMode, detail, and exportPrecision are re-seeded on
  // every open() (complexity heuristic / match-workspace defaults).
  private _exportSettings: ExportSettings = { ...DEFAULT_EXPORT_SETTINGS };

  // The workspace these settings were chosen in. They stay from one export to
  // the next of the same workspace, and start again in another (open()).
  private _settingsWorkspace: string | null = null;

  // Export overrides (non-null values override workspace state in preview)
  private _exportOverrides: ExportOverrides = { gridEnabled: null, gridColor: null };

  /** Counts the dialog's openings, so an export knows whether the dialog that started it is still the one showing. */
  private _opening = 0;

  // Debounce handle for preview rebuilds
  private _rebuildRafId: number | null = null;

  // SVG references
  private _svg: SVGSVGElement | null = null;

  private _svgElement: SVGSVGElement | null = null;

  // Where the drawing's text fonts come from (open()'s `fonts`), the ones read
  // with the preview's last clone, for the PNG, and the function that takes
  // them off the page again. Faces go on the page only while the dialog is open.
  private _textFontSource: TextFontSource = [];

  private _textFonts: readonly FontBinaryEntry[] = [];

  private _shownTextFonts: ShownTextFonts | null = null;

  private _showingTextFonts = false;

  // Measured legend heights
  private _legendBoxHeight = 0;

  private _legendTotalHeight = 0;

  // Base dimensions (at scale factor 1.0, fits 80 monospace chars)
  private readonly BASE_WIDTH = 560;

  // Base (unscaled) typography & spacing
  private readonly BASE_PADDING = 16;

  private readonly BASE_LINE_HEIGHT = 18;

  private readonly BASE_FONT_SIZE = 13;

  private readonly BASE_TITLE_FONT_SIZE = 16;

  private readonly BASE_SMALL_FONT_SIZE = 11;

  private readonly BASE_BRAND_FONT_SIZE = 9;

  private readonly BASE_BORDER_RADIUS = 8;

  private readonly BASE_STROKE_WIDTH = 1;

  private readonly BASE_HANDLE_SIZE = 14;

  private readonly BASE_SEPARATOR_GAP = 10;

  private readonly BASE_BRAND_GAP = 5;

  // Document-level event handlers
  private _handleMouseMove: ((e: MouseEvent) => void) | null = null;

  private _handleMouseUp: (() => void) | null = null;

  private _handleKeydown: ((e: KeyboardEvent) => void) | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.render();
    this._setupEventListeners();
  }

  disconnectedCallback(): void {
    this._removeDocumentListeners();
    this._showingTextFonts = false;
    this._shownTextFonts?.release();
    this._shownTextFonts = null;
  }

  // --- Scaled dimension helpers ---

  _s(baseValue: number): number {
    return baseValue * this._scaleFactor;
  }

  /**
   * Snap a legend coordinate to the grid. The legend's coordinates count from
   * the canvas's corner (`_legendTransform`) and the grid's lines from the
   * drawing's 0 0, so the corner is added before rounding and taken off after:
   * a snapped legend sits on the grid's lines wherever the ViewBox starts.
   */
  _snap(value: number, corner = 0): number {
    if (!this._snapEnabled || this._snapSize <= 0) return value;
    return Math.round((value + corner) / this._snapSize) * this._snapSize - corner;
  }

  _updateLegendPosition(): void {
    const legendG = this._svg?.querySelector('#pathogen-legend');
    if (legendG) {
      legendG.setAttribute('transform', this._legendTransform());
    }
  }

  /**
   * Where the legend sits in the drawing. `_legendX` and `_legendY` count from
   * the canvas's top left corner, which is where the program's ViewBox starts
   * and needn't be 0 0, so the corner is added here and nowhere else.
   */
  _legendTransform(): string {
    return `translate(${this._legendX + this._origin.x}, ${this._legendY + this._origin.y})`;
  }

  // --- Public API ---

  /**
   * `fonts`: the faces the drawing's text was set in, or a getter for them
   * when `svgElement` is the live preview (read again at each rebuild). The
   * PNG carries the ones its text uses, and the dialog's preview shows them;
   * the SVG only names them (docs/exporting.md, "SVG export").
   */
  open(svgElement: SVGSVGElement, storeState: WorkspaceState, fonts: TextFontSource = []): void {
    // Store SVG reference for rebuilds
    this._svgElement = svgElement;
    this._textFontSource = fonts;
    this._showingTextFonts = true;

    // Snapshot workspace state for override merging. The grid defaults OFF
    // for exports regardless of the workspace setting (an explicit false
    // override, not null/inherit) — a printed piece rarely wants the grid.
    this._workspaceState = { ...storeState };
    this._exportOverrides = { gridEnabled: false, gridColor: null };

    // The format, Drawing only, the PNG and PDF settings and the snap stay
    // while you export the same workspace again, and start from their defaults
    // in another: a choice made for one drawing isn't carried to the next.
    // In place: the listeners hold this object. A workspace that isn't saved
    // yet has no id, and gets one at its first save: going from none to an id
    // is not counted as another workspace, so a first save doesn't undo the
    // choices made a moment before it.
    const workspace = typeof storeState.workspaceId === 'string' ? storeState.workspaceId : null;
    if (this._settingsWorkspace !== null && workspace !== this._settingsWorkspace) {
      Object.assign(this._exportSettings, DEFAULT_EXPORT_SETTINGS);
      this._snapEnabled = true;
      // The advanced section closes too: it is part of how the form was left.
      (this.shadowRoot!.querySelector('.advanced-settings') as HTMLDetailsElement).open = false;
    }
    this._settingsWorkspace = workspace;

    this._canvasWidth = storeState.width;
    this._canvasHeight = storeState.height;
    // Read from the drawing being exported, so a snapshot's stored drawing
    // gives its own (utils/svg-snapshot.ts).
    this._origin = canvasOrigin(svgElement);

    // Pre-populate form
    this._formData = {
      name: storeState.workspaceName || '',
      description: storeState.workspaceDescription || '',
      date: new Date().toISOString().slice(0, 10),
      creator: '',
      // The legend's code is the program that drew this picture, which
      // needn't be the file open in the editor (a library in a tab).
      code: storeState.renderedCode ?? storeState.code ?? '',
    };

    // Default snap size to match workspace grid
    this._snapSize = storeState.gridSize || 10;

    // Compute scale factor from canvas dimensions
    this._scaleFactor = computeExportScaleFactor(this._canvasWidth, this._canvasHeight);
    this._legendWidth = this._computeBaseWidth() * this._scaleFactor;

    // Re-derive ratio-locked dimensions from this workspace's canvas
    const ratio = this._canvasWidth / this._canvasHeight;
    this._exportSettings.artH = round2(this._exportSettings.artW / ratio);
    if (this._exportSettings.ratioLocked) {
      this._exportSettings.pageH = round2(this._exportSettings.pageW / ratio);
    }

    // Very complex artwork defaults to raster — pure-vector PDFs of it are
    // valid but render for minutes (or blank) in Preview/Acrobat. The same
    // heuristic defaults vector-mode Detail decimation to 'standard'.
    const complex = this._isArtworkComplex(svgElement);
    this._exportSettings.artworkMode = complex ? 'raster' : 'vector';
    this._exportSettings.detail = complex ? 'standard' : 'full';
    this._exportSettings.coverSheet = complex;
    this._exportSettings.exportPrecision = null;

    // The legend is opt-in per export; the highlight tokens belong to the
    // previous workspace's source.
    this._exportSettings.includeLegend = false;
    this._tokenCache = null;

    // Reflect the workspace's compile-time precision in the Match option label.
    const matchOption = this.shadowRoot!.querySelector('#export-precision option[value="match"]');
    if (matchOption) {
      const ws = this._workspaceState?.toFixed;
      matchOption.textContent = `Match workspace (${ws != null ? ws : 'off'})`;
    }

    // Build the preview SVG (fresh controller at zoom 1 — see _buildPreviewSvg)
    this._panZoom?.destroy();
    this._panZoom = null;
    this._buildPreviewSvg(svgElement, this._getEffectiveState());
    this._populateForm();
    this._updatePdfUi();
    // The last export's messages belong to the last time the dialog was open,
    // and so does anything an export still running has yet to say.
    this._opening += 1;
    this._setExportStatus('');
    this._setExportDone('');
    // Drawing only kept from the last export of this workspace: open the
    // section that holds it, so the reason the branding line and the legend
    // are gone is on the screen.
    if (this._drawingOnly()) {
      (this.shadowRoot!.querySelector('.advanced-settings') as HTMLDetailsElement).open = true;
    }
    const title = this.shadowRoot!.querySelector('.form-header h2');
    if (title) title.textContent = exportTitle(storeState);

    this.classList.add('open');
    this._addDocumentListeners();
  }

  close(): void {
    this.classList.remove('open');
    this._removeDocumentListeners();
    this._showingTextFonts = false;
    this._shownTextFonts?.release();
    this._shownTextFonts = null;
    // Listener hygiene: the controller binds wheel/pointer handlers on the
    // preview area; rebuilt on next open().
    this._panZoom?.destroy();
    this._panZoom = null;
  }

  _getEffectiveState(): WorkspaceState {
    const s = { ...this._workspaceState! };
    for (const [key, val] of Object.entries(this._exportOverrides)) {
      if (val !== null) (s as Record<string, unknown>)[key] = val;
    }
    // A drawing-only file has no grid, so the preview shows none.
    if (this._drawingOnly()) s.gridEnabled = false;
    return s;
  }

  /** True while the file being made is an SVG of the drawing alone. */
  _drawingOnly(): boolean {
    return this._exportSettings.format === 'svg' && this._exportSettings.drawingOnly;
  }

  /** True while the file being made carries the legend. */
  _showsLegend(): boolean {
    return this._exportSettings.includeLegend && !this._drawingOnly();
  }

  _scheduleRebuild(): void {
    if (this._rebuildRafId) cancelAnimationFrame(this._rebuildRafId);
    this._rebuildRafId = requestAnimationFrame(() => {
      this._rebuildRafId = null;
      this._rebuildPreview();
    });
  }

  _rebuildPreview(): void {
    // Save legend position (zoom/pan survive via the controller-view seed
    // inside _buildPreviewSvg)
    const savedX = this._legendX;
    const savedY = this._legendY;
    const savedWidth = this._legendWidth;
    const savedScale = this._scaleFactor;

    // Rebuild with effective state
    this._legendWidth = savedWidth;
    this._scaleFactor = savedScale;
    this._buildPreviewSvg(this._svgElement!, this._getEffectiveState());

    // Restore legend position
    this._legendX = savedX;
    this._legendY = savedY;
    this._updateLegendPosition();
  }

  // --- SVG building ---

  _buildPreviewSvg(sourceSvg: SVGSVGElement, state: WorkspaceState): void {
    const previewArea = this.shadowRoot!.querySelector('.preview-area') as HTMLElement;

    // The controller is bound to a specific <svg>; carry its view across the
    // rebuild (undefined on first build / after open() → fresh 1/0/0).
    const savedView = this._panZoom?.getView();
    this._panZoom?.destroy();
    this._panZoom = null;

    const oldSvg = previewArea.querySelector('svg');
    if (oldSvg) oldSvg.remove();

    const svg = createSvgSnapshot(sourceSvg || this._svgElement, {
      includeGrid: state.gridEnabled,
      gridColor: state.gridColor,
      background: state.background,
    }) as SVGSVGElement;
    // The fonts that drawing was set in, read with it: the PNG is drawn from this
    // clone. The page's faces change only with them (a FontFace loads
    // asynchronously, so swapping the same ones on a settings rebuild would flash).
    const fonts = readTextFonts(this._textFontSource);
    if (fonts !== this._textFonts || (this._showingTextFonts && !this._shownTextFonts)) {
      this._shownTextFonts?.release();
      this._shownTextFonts = this._showingTextFonts ? showTextFontsOnPage(svg, fonts) : null;
    }
    this._textFonts = fonts;
    // Each clone shown names a workspace font file's face by its page name
    // (note 110, trap 4); _prepareExportClone gives the files the real names.
    this._shownTextFonts?.show(svg);

    if (this._showsLegend()) {
      this._appendLegendPositioned(svg);
    } else if (!this._drawingOnly()) {
      svg.appendChild(this._buildWatermarkGroup());
    }

    previewArea.appendChild(svg);
    this._svg = svg;

    const pill = this._zoomPill;
    this._panZoom = new window.PathogenPanZoom.PanZoomController({
      svg,
      eventTarget: previewArea,
      mode: 'transform',
      canvas: this._pzCanvas(),
      view: savedView,
      onChange: (v) => {
        if (pill) pill.zoom = v.zoom;
      },
      // Legend drag + resize must win over panning: the controller stands
      // down (no capture, no preventDefault) so this modal's own mousedown
      // and document-level handlers run untouched.
      shouldStartPan: (e) => {
        const t = e.target as Element | null;
        return !(t?.classList?.contains('resize-handle') || t?.closest?.('.legend-group'));
      },
      // Plain wheel: the modal preview is the only scrollable thing on
      // screen, so there's no scroll trap to guard against. Zoom range/step
      // come from the shared DEFAULTS (10%–2000%).
      options: { wheelDampening: 0.002 },
    });
    if (pill) {
      pill.controller = this._panZoom;
      pill.fadeTarget = this.shadowRoot!.querySelector('.preview-panel');
      pill.zoom = this._panZoom.getView().zoom;
    }
  }

  get _zoomPill(): ZoomPillElement | null {
    return this.shadowRoot!.querySelector('pathogen-zoom-pill');
  }

  /** Build the legend and place it bottom-right (default position). */
  _appendLegendPositioned(svg: SVGSVGElement): void {
    const margin = this._s(10);
    this._legendX = 0;
    this._legendY = 0;
    this._legendWidth = this._computeBaseWidth() * this._scaleFactor;
    const legendG = this._buildLegendGroup();

    // Now position at bottom-right using measured height, snapped to grid
    this._legendX = this._snap(this._canvasWidth - this._legendWidth - margin, this._origin.x);
    this._legendY = this._snap(this._canvasHeight - this._legendTotalHeight - margin, this._origin.y);
    this._clampLegendPos();
    legendG.setAttribute('transform', this._legendTransform());
    svg.appendChild(legendG);
  }

  /**
   * Keep the legend card inside the canvas. The exported clone's viewBox is
   * always reset to the full canvas, so anything positioned outside would be
   * silently cut off in the downloaded file — the preview must not allow it.
   * When the card is larger than the canvas the range inverts; clamp to the
   * maximal-overlap range instead (some cropping is then unavoidable).
   */
  _clampLegendPos(): void {
    const maxX = this._canvasWidth - this._legendWidth;
    const maxY = this._canvasHeight - this._legendTotalHeight;
    this._legendX = Math.max(Math.min(0, maxX), Math.min(this._legendX, Math.max(0, maxX)));
    this._legendY = Math.max(Math.min(0, maxY), Math.min(this._legendY, Math.max(0, maxY)));
  }

  /**
   * Brand watermark for legend-less exports — shown in the preview so the
   * download never surprises. Shared with the breadcrumb size estimate via
   * utils/export-chrome.ts.
   */
  _buildWatermarkGroup(): SVGGElement {
    return buildWatermarkGroup(this._canvasWidth, this._canvasHeight, this._scaleFactor, this._origin);
  }

  /**
   * "Created in pathogen.studio" as one <text> with two tspans (Inter +
   * Baumans). Shared by the legend footer and the watermark; the PDF cover
   * sheet keeps its own pt-coordinate copy.
   */
  _createBrandText(
    x: number,
    y: number,
    brandFontSize: number,
    pathogenFontSize: number,
    anchor?: string,
  ): SVGTextElement {
    return createBrandText(x, y, brandFontSize, pathogenFontSize, anchor);
  }

  _buildLegendGroup(): SVGGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('id', 'pathogen-legend');
    g.classList.add('legend-group');

    const pad = this._s(this.BASE_PADDING);
    const innerWidth = this._legendWidth - pad * 2;
    const titleFontSize = this._s(this.BASE_TITLE_FONT_SIZE);
    const fontSize = this._s(this.BASE_FONT_SIZE);
    const smallFontSize = this._s(this.BASE_SMALL_FONT_SIZE);
    const brandFontSize = this._s(this.BASE_BRAND_FONT_SIZE);
    const lineHeight = this._s(this.BASE_LINE_HEIGHT);
    const separatorGap = this._s(this.BASE_SEPARATOR_GAP);
    const brandGap = this._s(this.BASE_BRAND_GAP);
    const borderRadius = this._s(this.BASE_BORDER_RADIUS);
    const strokeWidth = this._s(this.BASE_STROKE_WIDTH);
    const handleSize = this._s(this.BASE_HANDLE_SIZE);

    let y = pad;
    const elements: SVGElement[] = [];

    // Title
    if (this._formData.name) {
      const title = this._createText(this._formData.name, pad, y, {
        fontSize: titleFontSize,
        fontWeight: '600',
        cls: 'legend-title',
      });
      elements.push(title);
      y += titleFontSize + this._s(6);
    }

    // Creator (left) + Date (right) on single line below title
    if (this._formData.creator || this._formData.date) {
      if (this._formData.creator) {
        const creatorEl = this._createText(this._formData.creator, pad, y, {
          fontSize: smallFontSize,
          cls: 'legend-creator',
          color: '#64748b',
        });
        elements.push(creatorEl);
      }
      if (this._formData.date) {
        const dateX = this._formData.creator ? this._legendWidth - pad : pad;
        const dateAnchor = this._formData.creator ? 'end' : undefined;
        const dateEl = this._createText(this._formData.date, dateX, y, {
          fontSize: smallFontSize,
          cls: 'legend-date',
          color: '#64748b',
          anchor: dateAnchor,
        });
        elements.push(dateEl);
      }
      y += lineHeight;
    }

    // Description (word-wrapped)
    if (this._formData.description) {
      const descEl = this._createWrappedText(this._formData.description, pad, y, innerWidth, {
        fontSize,
        cls: 'legend-description',
        color: '#475569',
      });
      elements.push(descEl.el);
      y += descEl.height + this._s(4);
    }

    // Separator line
    if (this._formData.name || this._formData.description || this._formData.creator || this._formData.date) {
      const sep = document.createElementNS(ns, 'line');
      sep.setAttribute('x1', String(pad));
      sep.setAttribute('y1', String(y));
      sep.setAttribute('x2', String(this._legendWidth - pad));
      sep.setAttribute('y2', String(y));
      sep.setAttribute('stroke', '#e2e8f0');
      sep.setAttribute('stroke-width', String(strokeWidth));
      sep.classList.add('legend-separator');
      elements.push(sep);
      y += separatorGap;
    }

    // Code block
    if (this._formData.code) {
      const codeEl = this._createCodeBlock(this._formData.code, pad, y, innerWidth, {
        fontSize: smallFontSize,
        cls: 'legend-code',
        color: '#64748b',
      });
      elements.push(codeEl.el);
      y += codeEl.height + this._s(2);
    }

    const boxHeight = y + pad;

    // Background rect with neutral border
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('rx', String(borderRadius));
    rect.setAttribute('ry', String(borderRadius));
    rect.setAttribute('width', String(this._legendWidth));
    rect.setAttribute('height', String(boxHeight));
    rect.setAttribute('fill', 'white');
    rect.setAttribute('fill-opacity', '0.92');
    rect.setAttribute('stroke', '#e2e8f0');
    rect.setAttribute('stroke-width', String(strokeWidth));
    rect.classList.add('legend-bg');
    g.appendChild(rect);

    // Accent border overlay (visible in preview, stripped on download)
    const accentRect = document.createElementNS(ns, 'rect');
    accentRect.setAttribute('rx', String(borderRadius));
    accentRect.setAttribute('ry', String(borderRadius));
    accentRect.setAttribute('width', String(this._legendWidth));
    accentRect.setAttribute('height', String(boxHeight));
    accentRect.setAttribute('fill', 'none');
    accentRect.setAttribute('stroke', ACCENT);
    accentRect.setAttribute('stroke-width', String(strokeWidth * 1.5));
    accentRect.setAttribute('data-interactive', 'true');
    g.appendChild(accentRect);

    // Append text elements on top of rect
    elements.forEach((el) => g.appendChild(el));

    // Branding below box — same pattern as the legend-less watermark
    const brandY = boxHeight + brandGap;
    const pathogenFontSize = smallFontSize * 1.2;
    const brandText = this._createBrandText(pad, brandY + pathogenFontSize, brandFontSize, pathogenFontSize);
    brandText.classList.add('legend-brand');
    g.appendChild(brandText);

    // Resize handle (bottom-right corner)
    const handle = document.createElementNS(ns, 'rect');
    handle.setAttribute('x', String(this._legendWidth - handleSize));
    handle.setAttribute('y', String(boxHeight - handleSize));
    handle.setAttribute('width', String(handleSize));
    handle.setAttribute('height', String(handleSize));
    handle.setAttribute('fill', ACCENT_LIGHT);
    handle.setAttribute('stroke', ACCENT);
    handle.setAttribute('stroke-width', String(strokeWidth));
    handle.setAttribute('rx', String(this._s(2)));
    handle.setAttribute('data-interactive', 'true');
    handle.classList.add('resize-handle');
    g.appendChild(handle);

    // Store box height for initial positioning
    this._legendBoxHeight = boxHeight;
    this._legendTotalHeight = boxHeight + brandGap + pathogenFontSize + this._s(4);
    g.setAttribute('transform', this._legendTransform());

    return g;
  }

  _createText(content: string, x: number, y: number, opts: TextCreateOptions = {}): SVGTextElement {
    const ns = 'http://www.w3.org/2000/svg';
    const text = document.createElementNS(ns, 'text');
    text.setAttribute('x', String(x));
    text.setAttribute('y', String(y));
    text.setAttribute('font-size', String(opts.fontSize || this._s(this.BASE_FONT_SIZE)));
    text.setAttribute('font-family', opts.fontFamily || "'Inter', -apple-system, BlinkMacSystemFont, sans-serif");
    text.setAttribute('dominant-baseline', 'hanging');
    if (opts.fontWeight) text.setAttribute('font-weight', opts.fontWeight);
    if (opts.anchor) text.setAttribute('text-anchor', opts.anchor);
    if (opts.color) text.setAttribute('fill', opts.color);
    if (opts.cls) text.classList.add(opts.cls);
    text.textContent = content;
    return text;
  }

  _createWrappedText(
    content: string,
    x: number,
    y: number,
    maxWidth: number,
    opts: TextCreateOptions = {},
  ): WrappedTextResult {
    const ns = 'http://www.w3.org/2000/svg';
    const fSize = opts.fontSize || this._s(this.BASE_FONT_SIZE);
    const charWidth = fSize * CHAR_WIDTH_FACTOR;
    const charsPerLine = Math.max(10, Math.floor(maxWidth / charWidth));
    const lines = this._wrapText(content, charsPerLine);
    const lineGap = opts.lineGap ?? fSize + this._s(3);

    const text = document.createElementNS(ns, 'text');
    text.setAttribute('x', String(x));
    text.setAttribute('y', String(y));
    text.setAttribute('font-size', String(fSize));
    text.setAttribute('font-family', opts.fontFamily || "'Inter', -apple-system, BlinkMacSystemFont, sans-serif");
    text.setAttribute('dominant-baseline', 'hanging');
    if (opts.color) text.setAttribute('fill', opts.color);
    if (opts.cls) text.classList.add(opts.cls);

    lines.forEach((line, i) => {
      const tspan = document.createElementNS(ns, 'tspan');
      tspan.setAttribute('x', String(x));
      if (i > 0) tspan.setAttribute('dy', String(lineGap));
      tspan.textContent = line;
      text.appendChild(tspan);
    });

    const totalHeight = lines.length > 0 ? fSize + (lines.length - 1) * lineGap : 0;
    return { el: text, height: totalHeight };
  }

  /**
   * Highlight tokens for the (readonly) source, memoized per source string.
   * Returns null when the library bundle predates highlightPathogenTokens or
   * tokenization throws — the code block falls back to monochrome.
   */
  _tokensFor(source: string): CodeToken[][] | null {
    if (this._tokenCache?.source === source) return this._tokenCache.lines;
    const tokenize = window.PathogenLang?.highlightPathogenTokens;
    if (typeof tokenize !== 'function') return null;
    try {
      const lines = tokenize(source);
      this._tokenCache = { source, lines };
      return lines;
    } catch (err) {
      console.warn('Syntax highlighting unavailable for this export:', err);
      return null;
    }
  }

  _createCodeBlock(
    code: string,
    x: number,
    y: number,
    maxWidth: number,
    opts: TextCreateOptions = {},
  ): WrappedTextResult {
    const ns = 'http://www.w3.org/2000/svg';
    const fSize = opts.fontSize || this._s(this.BASE_SMALL_FONT_SIZE);
    const monoCharWidth = fSize * CHAR_WIDTH_FACTOR;
    const charsPerLine = Math.max(10, Math.floor(maxWidth / monoCharWidth));
    const maxLines = 128;
    const lineGap = fSize + this._s(2);

    const highlight = this._exportSettings.highlightCode;
    const lines = layoutCodeLines(code, {
      maxLines,
      charsPerLine,
      tokenLines: highlight ? this._tokensFor(code) : null,
    });

    const text = document.createElementNS(ns, 'text');
    text.setAttribute('x', String(x));
    text.setAttribute('y', String(y));
    text.setAttribute('font-size', String(fSize));
    text.setAttribute('font-family', "'Inconsolata', 'Consolas', 'Monaco', monospace");
    text.setAttribute('dominant-baseline', 'hanging');
    text.style.whiteSpace = 'pre';
    const baseFill = highlight ? CODE_PRINT_DEFAULT : opts.color;
    if (baseFill) text.setAttribute('fill', baseFill);
    if (opts.cls) text.classList.add(opts.cls);

    // One tspan per token. Only each line's FIRST tspan carries x/dy;
    // followers continue the pen — the layout browsers, svg2pdf, and the
    // text outliner all agree on. Fills are literal attributes (never CSS
    // classes/vars) so they survive serialization, rasterization, and
    // outlining. No italics: the outliner renders upright glyphs.
    lines.forEach((tokens, i) => {
      tokens.forEach((tok, j) => {
        const tspan = document.createElementNS(ns, 'tspan');
        if (j === 0) {
          tspan.setAttribute('x', String(x));
          if (i > 0) tspan.setAttribute('dy', String(lineGap));
        }
        if (highlight && tok.cls && CODE_PRINT_COLORS[tok.cls]) {
          tspan.setAttribute('fill', CODE_PRINT_COLORS[tok.cls]);
        }
        tspan.textContent = tok.text;
        text.appendChild(tspan);
      });
    });

    const totalHeight = lines.length > 0 ? fSize + (lines.length - 1) * lineGap : 0;
    return { el: text, height: totalHeight };
  }

  _wrapText(text: string, charsPerLine: number): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
      if (!current) {
        current = word;
      } else if (`${current} ${word}`.length <= charsPerLine) {
        current += ` ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // --- Content-driven width ---

  _computeBaseWidth(): number {
    const titleChars = Math.min((this._formData.name || '').length, 60);
    const titleWidth = titleChars * this.BASE_TITLE_FONT_SIZE * CHAR_WIDTH_FACTOR + 2 * this.BASE_PADDING;

    let maxCodeLineLen = 0;
    if (this._formData.code) {
      for (const line of this._formData.code.split('\n')) {
        if (line.length > maxCodeLineLen) maxCodeLineLen = line.length;
      }
    }
    const codeChars = Math.min(maxCodeLineLen, 80);
    const codeWidth = codeChars * this.BASE_SMALL_FONT_SIZE * CHAR_WIDTH_FACTOR + 2 * this.BASE_PADDING;

    const MIN_BASE_WIDTH = 200;
    return Math.max(MIN_BASE_WIDTH, titleWidth, codeWidth);
  }

  // --- Legend updates from form ---

  _updateLegendFromForm(): void {
    if (!this._svg) return;
    this._svg.querySelector('#pathogen-legend')?.remove();
    if (!this._showsLegend()) return;

    this._legendWidth = this._computeBaseWidth() * this._scaleFactor;
    const legendG = this._buildLegendGroup();
    this._svg.appendChild(legendG);
    // Content edits and resizes change the card's size — re-clamp so growth
    // never pushes it past the canvas (and the export's crop line).
    this._clampLegendPos();
    this._updateLegendPosition();
  }

  /** Swap between legend (default-positioned) and watermark in the preview. */
  _applyIncludeLegend(): void {
    if (!this._svg) return;
    this._svg.querySelector('#pathogen-legend')?.remove();
    this._svg.querySelector('#pathogen-watermark')?.remove();
    if (this._showsLegend()) {
      this._appendLegendPositioned(this._svg);
    } else if (!this._drawingOnly()) {
      this._svg.appendChild(this._buildWatermarkGroup());
    }
  }

  /**
   * After Drawing only or the format changes: show what the file will now
   * hold. A legend that comes back keeps the place it was dragged to, and the
   * grid needs the whole preview rebuilt, since the snapshot strips it.
   */
  _applyDrawingOnly(): void {
    if (!this._svg) return;
    if (this._exportOverrides.gridEnabled) {
      this._rebuildPreview();
      return;
    }
    this._svg.querySelector('#pathogen-watermark')?.remove();
    const hasLegend = !!this._svg.querySelector('#pathogen-legend');
    if (this._showsLegend()) {
      if (!hasLegend) this._updateLegendFromForm();
    } else {
      this._svg.querySelector('#pathogen-legend')?.remove();
      if (!this._drawingOnly()) this._svg.appendChild(this._buildWatermarkGroup());
    }
  }

  // --- Populate form ---

  _populateForm(): void {
    const root = this.shadowRoot!;
    (root.querySelector('#legend-name') as HTMLInputElement).value = this._formData.name;
    (root.querySelector('#legend-description') as HTMLTextAreaElement).value = this._formData.description;
    (root.querySelector('#legend-date') as HTMLInputElement).value = this._formData.date;
    (root.querySelector('#legend-creator') as HTMLInputElement).value = this._formData.creator;
    (root.querySelector('#legend-code') as HTMLTextAreaElement).value = this._formData.code;
    const snapInput = root.querySelector('#legend-snap') as HTMLInputElement | null;
    const snapToggle = root.querySelector('#snap-toggle') as HTMLButtonElement | null;
    if (snapInput) {
      snapInput.value = String(this._snapSize);
      snapInput.disabled = !this._snapEnabled;
    }
    if (snapToggle) {
      snapToggle.classList.toggle('active', this._snapEnabled);
      snapToggle.setAttribute('aria-checked', String(this._snapEnabled));
    }
    // Populate advanced export settings. Grid follows the export override
    // (defaults OFF); color still seeds from the workspace.
    if (this._workspaceState) {
      (root.querySelector('#export-grid-enabled') as HTMLInputElement).checked =
        this._exportOverrides.gridEnabled ?? false;
      (root.querySelector('#export-grid-color') as HTMLElement & { value: string }).value =
        (this._workspaceState.gridColor as string) || '#cccccc';
    }
  }

  // --- Zoom / Pan ---

  /** The canvas's frame for the shared pan/zoom math: it starts where the program's ViewBox does. */
  _pzCanvas(): { originX: number; originY: number; width: number; height: number } {
    return { originX: this._origin.x, originY: this._origin.y, width: this._canvasWidth, height: this._canvasHeight };
  }

  // Zoom in/out/fit, the % input, wheel zoom, and panning are all owned by
  // the shared PanZoomController + <pathogen-zoom-pill> (see _buildPreviewSvg).

  // --- Screen to SVG coordinate conversion ---

  _screenToSvg(clientX: number, clientY: number): SVGPoint {
    const pt = this._svg!.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    return pt.matrixTransform(this._svg!.getScreenCTM()!.inverse());
  }

  // --- Font embedding ---

  // Fetch/cache logic lives in utils/export-fonts.ts, shared with the
  // breadcrumb size estimate so both resolve identical rules from one cache.
  async _embedFonts(svgClone: SVGSVGElement): Promise<void> {
    injectFontRules(svgClone, await fetchChromeFontRules());
  }

  // --- Export / Download ---

  async _download(): Promise<void> {
    const downloadBtn = this.shadowRoot!.querySelector('.download-btn') as HTMLButtonElement;
    const originalText = downloadBtn.innerHTML;
    downloadBtn.disabled = true;
    // The last export's messages go: an error from a first try mustn't sit
    // over the second try's "Saved as …".
    this._setExportStatus('');
    this._setExportDone('');
    // An export can outlast the dialog: shut, and opened again for another
    // drawing, the dialog isn't told what became of this one.
    const opening = this._opening;
    const stillThisOpening = (): boolean => opening === this._opening;

    try {
      const format = this._exportSettings.format;
      // Surface cheap geometry errors before opening the save dialog.
      if (format === 'pdf') computePdfLayout(this._layoutInput());
      if (format === 'png') this._pngDims();

      const suggestedName = this._suggestedName(format);
      // Acquire the save target FIRST, while the click's transient user
      // activation is still valid — the export pipeline (font fetches,
      // rasterization, svg2pdf) can easily outlive Chrome's ~5s activation
      // window, after which showSaveFilePicker throws SecurityError.
      const target = await this._acquireSaveTarget(suggestedName, format);
      if (target === 'cancelled') return;

      downloadBtn.textContent = 'Preparing...';
      const blob =
        format === 'pdf'
          ? await this._downloadPdf(downloadBtn)
          : format === 'png'
            ? await this._downloadPng()
            : await this._downloadSvg();
      await this._writeBlob(blob, suggestedName, target);
      // The dialog stays open after a download, and nothing else on the page
      // changes: say the file is written, by the name it was written under.
      if (stillThisOpening()) this._setExportDone(target ? `Saved as ${target.name}.` : `Downloaded ${suggestedName}.`);
    } catch (err: unknown) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Export failed:', err);
        if (stillThisOpening()) this._setExportStatus((err as Error).message || 'Export failed', true);
      }
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.innerHTML = originalText;
    }
  }

  /** Clone the preview SVG and strip editor-only chrome for export. */
  _prepareExportClone(): SVGSVGElement {
    // Force-bake any in-flight pan/zoom: cloneNode(true) copies the
    // controller's inline transform/transform-origin/will-change from a
    // mid-gesture element, which would scale/translate every exported
    // SVG/PNG/PDF. All three formats funnel through this method.
    this._panZoom?.endGesture();
    const clone = this._svg!.cloneNode(true) as SVGSVGElement;
    // The whole canvas, from where the program's ViewBox starts: a frame
    // counted from 0 0 cut every drawing whose ViewBox began anywhere else.
    clone.setAttribute('viewBox', `${this._origin.x} ${this._origin.y} ${this._canvasWidth} ${this._canvasHeight}`);
    for (const prop of ['transform', 'transform-origin', 'will-change', 'touch-action']) {
      clone.style.removeProperty(prop);
    }
    if (clone.getAttribute('style') === '') clone.removeAttribute('style');
    clone.querySelectorAll('[data-interactive="true"]').forEach((el) => el.remove());
    // The text names its fonts as the program did, not by the faces' page names.
    withRealFontNames(clone);
    return clone;
  }

  /**
   * The name the file is offered under: the workspace, the folder of the
   * program exported (the one that drew the preview) when it is in one, and
   * the program's file name (utils/export-file-name.ts; docs/exporting.md
   * "The file's name"). From the workspace's own name, never the legend's
   * Name field: that is the legend's title, and editing it changes the card,
   * not the file. A snapshot's dialog has no program, and its file is named
   * after the snapshot.
   */
  _suggestedName(format: string): string {
    const state = this._workspaceState;
    const program = state?.renderedFiles?.program ?? null;
    return exportFileName({
      workspaceName: state?.workspaceName || '',
      // A snapshot's page is at the workspace's address too: its file takes the snapshot's name alone.
      slug: program === null ? null : slugInAddress(window.location.pathname),
      program,
      format,
    });
  }

  /**
   * Open the save dialog while the user gesture is still live. Returns the
   * file handle, 'cancelled' (user dismissed — skip the export entirely), or
   * null (API unavailable or refused → anchor-download fallback at write time).
   */
  async _acquireSaveTarget(
    suggestedName: string,
    format: 'svg' | 'png' | 'pdf',
  ): Promise<FileSystemFileHandle | 'cancelled' | null> {
    if (!('showSaveFilePicker' in window)) return null;
    const fileTypes = {
      svg: { description: 'SVG Files', accept: { 'image/svg+xml': ['.svg'] } },
      png: { description: 'PNG Files', accept: { 'image/png': ['.png'] } },
      pdf: { description: 'PDF Files', accept: { 'application/pdf': ['.pdf'] } },
    } as const;
    try {
      return await (
        window as unknown as { showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle> }
      ).showSaveFilePicker({
        suggestedName,
        types: [fileTypes[format]],
      });
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
      console.warn('showSaveFilePicker unavailable, falling back to anchor download:', err);
      return null;
    }
  }

  async _writeBlob(blob: Blob, suggestedName: string, target: FileSystemFileHandle | null): Promise<void> {
    if (target) {
      const writable = await target.createWritable();
      await writable.write(blob);
      await writable.close();
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = suggestedName;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  /**
   * Apply the export optimization passes (Detail decimation when epsilon is
   * given, then Precision trimming) to artwork paths — everything outside
   * #pathogen-legend. Both passes re-emit absolute commands so rounding never
   * accumulates. A malformed d leaves that path untouched.
   */
  _optimizeArtworkPaths(clone: SVGSVGElement, epsilon: number | null): { removed: number; total: number } | null {
    const precision = this._exportSettings.exportPrecision;
    if (epsilon == null && precision == null) return null;
    const lib = window.PathogenLang;
    let removed = 0;
    let total = 0;
    for (const el of Array.from(clone.querySelectorAll('path[d]'))) {
      // Legend/watermark geometry is never touched, and defs-scoped paths
      // (markers, clip paths, patterns) live in their own local coordinate
      // systems — the artwork-derived epsilon/precision have no meaning there.
      if (el.closest('#pathogen-legend, #pathogen-watermark, defs, marker, clipPath, pattern')) continue;
      try {
        let d = el.getAttribute('d')!;
        let pathRemoved = 0;
        let pathTotal = 0;
        if (epsilon != null) {
          const result = lib.decimatePathData(d, epsilon);
          pathRemoved = result.removed;
          pathTotal = result.removed + result.kept;
          d = result.d;
        }
        if (precision != null) {
          d = lib.trimPathDataPrecision(d, precision);
        }
        el.setAttribute('d', d);
        // Count only after the write succeeded so the reported reduction
        // always matches what's actually in the exported file.
        removed += pathRemoved;
        total += pathTotal;
      } catch (err) {
        console.warn('Path optimization skipped for one path:', err);
      }
    }
    return epsilon != null ? { removed, total } : null;
  }

  async _downloadSvg(): Promise<Blob> {
    const clone = this._prepareExportClone();
    this._optimizeArtworkPaths(clone, null);

    if (this._drawingOnly()) {
      // The layers and nothing else. The embedded fonts are the legend's and
      // the branding line's, so a file without those two carries none.
      stripToDrawing(clone);
    } else {
      // Embed fonts for self-contained SVG
      await this._embedFonts(clone);
    }

    const serializer = new XMLSerializer();
    const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
    return new Blob([svgString], { type: 'image/svg+xml' });
  }

  /** PNG output dimensions from the scale settings. Throws on invalid sizes. */
  _pngDims(): { w: number; h: number } {
    const s = this._exportSettings;
    const w = s.pngScale === 'custom' ? Math.round(s.pngCustomWidth) : Math.round(this._canvasWidth * s.pngScale);
    if (!Number.isFinite(w) || w < 1) {
      throw new Error('Enter a PNG width of at least 1 px.');
    }
    const h = Math.max(1, Math.round(w * (this._canvasHeight / this._canvasWidth)));
    if (Math.max(w, h) > PNG_MAX_SIDE_PX) {
      throw new Error(
        `PNG too large — ${w.toLocaleString()} × ${h.toLocaleString()} px exceeds the ${PNG_MAX_SIDE_PX.toLocaleString()} px per-side limit. Reduce the scale or width.`,
      );
    }
    return { w, h };
  }

  async _downloadPng(): Promise<Blob> {
    this._setExportStatus('');
    const dims = this._pngDims();
    const clone = this._prepareExportClone();
    const textFonts = this._textFonts;
    this._optimizeArtworkPaths(clone, null);

    // Transparent export: drop the workspace background rect entirely so
    // the canvas's own transparency shows through.
    if (this._exportSettings.pngTransparent) {
      clone.querySelector('#preview-bg')?.remove();
    }

    // Fonts must be embedded BEFORE rasterizing — the SVG renders inside an
    // isolated <img> document where external fetches never happen; data-URI
    // @font-face is the only way the legend/watermark text gets real fonts,
    // and the artwork's text the faces the preview set it in.
    await this._embedFonts(clone);
    embedTextFonts(clone, textFonts);

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(this._canvasWidth));
    clone.setAttribute('height', String(this._canvasHeight));
    // Artwork that genuinely paints nothing must not trip the blank-canvas
    // verification (transparent PNGs have no background fill to compare to).
    const expectInk = !!clone.querySelector('path, circle, rect, ellipse, line, polyline, polygon, use, image, text');
    const { blob, width, height } = await this._rasterizeSvg(clone, dims.w, dims.h, {
      type: 'image/png',
      expectInk,
      label: 'PNG',
      onProgress: (message) => this._setExportStatus(message),
    });
    if (width < dims.w) {
      this._setExportStatus(
        `Your browser limits how much it can rasterize at once — the PNG was rendered at ${width.toLocaleString()} × ${height.toLocaleString()} px instead of ${dims.w.toLocaleString()} × ${dims.h.toLocaleString()} px. A smaller export size or fewer filtered layers may allow full resolution.`,
      );
    } else {
      this._setExportStatus('');
    }
    return blob;
  }

  async _downloadPdf(downloadBtn: HTMLButtonElement): Promise<Blob> {
    this._setExportStatus('');
    // Snapshot all mutable modal state up front — the user can close and
    // reopen the modal for a different workspace while awaits below resolve.
    const layout = computePdfLayout(this._layoutInput());
    const clone = this._prepareExportClone();
    // The page-level background fill below covers the whole bleed box, so the
    // clone's own background rect is redundant — and for a semi-transparent
    // background it would composite the raw color a second time on top of the
    // already-flattened fill, printing a deeper tint inside the artwork than
    // in the margins. The page fill is the single source of background paint.
    clone.querySelector('#preview-bg')?.remove();
    const background = this._getEffectiveState().background;
    const canvasWidth = this._canvasWidth;
    const canvasHeight = this._canvasHeight;
    const wantRaster = this._exportSettings.artworkMode === 'raster';
    const forcedRaster = !!clone.querySelector('mask, filter, [mask], [filter]');
    const detail = this._exportSettings.detail;
    const coverEnabled = this._exportSettings.coverSheet;
    const cover = coverPageSize(this._exportSettings.unit);
    const coverManifestBase = {
      unit: this._exportSettings.unit,
      margin: this._exportSettings.margin,
      printPrep: this._exportSettings.printPrep,
      exportPrecision: this._exportSettings.exportPrecision,
      workspaceToFixed: this._workspaceState?.toFixed,
      date: this._formData.date,
      creator: this._formData.creator,
    };
    const coverTitle = this._formData.name || 'Untitled';
    const coverDescription = this._formData.description;
    const notices: string[] = [];

    // Detail decimation (vector artwork only) + per-export precision trimming.
    // Epsilon = the chosen fraction of one printed dot at 300 DPI, converted
    // from points into SVG user units via the layout's scale.
    let epsilon: number | null = null;
    if (!wantRaster && !forcedRaster && detail !== 'full') {
      const DOT_PT = PT_PER_IN / 300;
      epsilon = ((detail === 'fine' ? 0.5 : 1) * DOT_PT) / layout.scale;
    }
    const reduction = this._optimizeArtworkPaths(clone, epsilon);
    if (reduction && reduction.removed > 0) {
      notices.push(
        `Detail: removed ${reduction.removed.toLocaleString()} of ${reduction.total.toLocaleString()} path segments (below print resolution).`,
      );
    }

    // Outline every piece of text so the PDF carries zero font dependencies:
    // a workspace font from its own file, the rest from Google (note 109).
    const outline = await outlineSvgText(clone, {
      loadFont: drawingFontLoader(readTextFonts(this._textFontSource)),
    });
    notices.push(...outline.warnings);

    // The zero-font-dependency guarantee is the whole point of the PDF export:
    // if any text could not be outlined (font fetch failed), refuse to produce
    // a PDF that would silently depend on fonts the print shop doesn't have.
    if (clone.querySelector('text')) {
      throw new Error(
        'Some text could not be converted to outlines (font download failed), so the PDF was not generated — it would not print with the correct fonts. Check your connection and try again.',
      );
    }

    // Cover preview: captured from a COPY of the fully optimized + outlined
    // clone (artwork + legend), before the raster branch strips the artwork.
    let previewBytes: Uint8Array | null = null;
    if (coverEnabled) {
      const previewSvg = clone.cloneNode(true) as SVGSVGElement;
      previewSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      previewSvg.setAttribute('width', String(canvasWidth));
      previewSvg.setAttribute('height', String(canvasHeight));
      const previewScale = 1200 / Math.max(canvasWidth, canvasHeight);
      const pw = Math.max(1, Math.round(canvasWidth * previewScale));
      const ph = Math.max(1, Math.round(canvasHeight * previewScale));
      const preview = await this._rasterizeSvgToJpeg(
        previewSvg,
        pw,
        ph,
        background,
        0.85,
        PREVIEW_MIN_SIDE_PX,
        'cover preview',
      );
      previewBytes = preview.bytes;
      if (preview.width < pw) {
        notices.push('Cover preview rendered at reduced resolution (browser rasterization limit).');
      }
    }

    // Raster the artwork when the user chose it (default for very complex
    // artwork) or when it uses masks/filters, which svg2pdf.js cannot render.
    // Text outlines and the legend stay vector in every case. The raster is
    // handed to jsPDF as raw JPEG bytes and NEVER goes through svg2pdf: its
    // data-URL handling runs a regex over the whole string, which overflows
    // the call stack on print-resolution images.
    let rasterBytes: Uint8Array | null = null;
    if (wantRaster || forcedRaster) {
      const raster = await this._rasterizeArtwork(clone, layout, canvasWidth, canvasHeight, background);
      rasterBytes = raster.bytes;
      notices.push(
        forcedRaster && !wantRaster
          ? 'Artwork uses a mask or filter — it was embedded as a 300 DPI raster image; the legend stays vector.'
          : 'Artwork embedded as a print-resolution raster image; the legend stays vector.',
      );
      if (raster.width < raster.requestedW) {
        // Compare against the DPI actually requested — RASTER_MAX_SIDE_PX may
        // already have capped very large pages below the nominal 300.
        const contentIn = layout.content.w / PT_PER_IN;
        const achievedDpi = Math.max(1, Math.round(raster.width / contentIn));
        const requestedDpi = Math.max(1, Math.round(raster.requestedW / contentIn));
        notices.push(
          `Your browser limits how much it can rasterize at once — the artwork was rendered at ~${achievedDpi} DPI instead of ${requestedDpi} DPI. A smaller print size or fewer filtered layers may allow full resolution.`,
        );
      }
    }

    // Cover sheet SVG — built after optimization so the manifest can report
    // the actual reduction, then outlined under the same zero-font guarantee.
    let coverSvg: SVGSVGElement | null = null;
    let coverPreviewRect: { x: number; y: number; w: number; h: number } | null = null;
    if (coverEnabled) {
      const manifestInput = {
        ...coverManifestBase,
        layout,
        artworkVector: !wantRaster && !forcedRaster,
        detail,
        reduction,
      };
      const built = this._buildCoverSvg({
        page: cover,
        title: coverTitle,
        description: coverDescription,
        creator: coverManifestBase.creator,
        date: coverManifestBase.date,
        entries: coverManifestEntries(manifestInput),
        technicalLine: coverTechnicalLine(manifestInput),
        notes: coverNotes(manifestInput.artworkVector),
        artworkAspect: canvasWidth / canvasHeight,
      });
      coverSvg = built.svg;
      coverPreviewRect = built.previewRect;
      await outlineSvgText(coverSvg);
      if (coverSvg.querySelector('text')) {
        throw new Error(
          'Some text could not be converted to outlines (font download failed), so the PDF was not generated — it would not print with the correct fonts. Check your connection and try again.',
        );
      }
    }

    downloadBtn.textContent = 'Rendering PDF...';

    // Variable specifier + @vite-ignore: the vendor bundle only exists in the
    // build output, so static import analysis must not try to resolve it.
    const vendorPath = '../vendor/pdf-export.js';
    const { jsPDF, svg2pdf } = (await import(/* @vite-ignore */ vendorPath)) as {
      jsPDF: new (opts: object) => JsPdfDoc;
      svg2pdf: (el: SVGElement, doc: JsPdfDoc, opts: object) => Promise<unknown>;
    };

    // jsPDF normalizes `format` to the given orientation (portrait puts the
    // smaller side first) — pass the real orientation so wide pages stay wide.
    // floatPrecision 5 = 0.00001 pt resolution — kills the 17-digit float
    // artifacts svg2pdf otherwise writes verbatim ('smart' would keep full
    // precision for sub-1 values, defeating the point).
    // With the cover enabled, page 1 takes the cover format and the artwork
    // page is added after; each jsPDF page carries its own MediaBox.
    const artworkOrientation: 'landscape' | 'portrait' = layout.pageW >= layout.pageH ? 'landscape' : 'portrait';
    // eslint-disable-next-line new-cap -- jsPDF's exported constructor name
    const doc = new jsPDF({
      orientation: coverEnabled ? 'portrait' : artworkOrientation,
      unit: 'pt',
      format: coverEnabled ? [cover.w, cover.h] : [layout.pageW, layout.pageH],
      compress: true,
      floatPrecision: 5,
    });

    if (coverEnabled && coverSvg && coverPreviewRect) {
      const coverHolder = document.createElement('div');
      coverHolder.style.cssText = 'position:fixed;left:-99999px;top:0;opacity:0;pointer-events:none;';
      coverHolder.appendChild(coverSvg);
      document.body.appendChild(coverHolder);
      try {
        normalizeSvgPaintColors(coverSvg);
        await svg2pdf(coverSvg, doc, { x: 0, y: 0, width: cover.w, height: cover.h });
      } finally {
        coverHolder.remove();
      }
      if (previewBytes) {
        doc.addImage(
          previewBytes,
          'JPEG',
          coverPreviewRect.x + 2,
          coverPreviewRect.y + 2,
          coverPreviewRect.w - 4,
          coverPreviewRect.h - 4,
        );
      }
      doc.addPage([layout.pageW, layout.pageH], artworkOrientation);
      notices.push('Cover sheet added as page 1 — print or send page 2 only.');
    }

    // Background fills to the bleed edge so trimmed posters are edge-to-edge.
    // resolveCssColorToHex handles oklch()/lab()/var-free modern colors too.
    const bgHex = resolveCssColorToHex(background);
    if (bgHex) {
      doc.setFillColor(bgHex);
      doc.rect(layout.bleed.x, layout.bleed.y, layout.bleed.w, layout.bleed.h, 'F');
    }

    // Rasterized artwork goes straight into the page as JPEG bytes; the clone
    // now carries only the legend, which svg2pdf draws as vector on top.
    if (rasterBytes) {
      doc.addImage(rasterBytes, 'JPEG', layout.content.x, layout.content.y, layout.content.w, layout.content.h);
    }

    // svg2pdf reads computed styles; the clone must be attached to a document.
    // Color normalization also runs attached so var(...) paints can resolve.
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-99999px;top:0;opacity:0;pointer-events:none;';
    holder.appendChild(clone);
    document.body.appendChild(holder);
    try {
      // svg2pdf can't parse oklch()/lab()/color() paints (they'd fall back to
      // black) — rewrite every paint to sRGB hex first.
      normalizeSvgPaintColors(clone);
      await svg2pdf(clone, doc, {
        x: layout.content.x,
        y: layout.content.y,
        width: layout.content.w,
        height: layout.content.h,
      });
    } finally {
      holder.remove();
    }

    if (layout.cropMarks.length > 0) {
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(CROP_MARK_WIDTH_PT);
      for (const m of layout.cropMarks) {
        doc.line(m.x1, m.y1, m.x2, m.y2);
      }
    }

    // Unconditional: an empty string clears any lingering rasterization
    // progress message from the status line.
    this._setExportStatus(notices.join(' '));

    return doc.output('blob');
  }

  /**
   * Rasterize the artwork (everything except the legend) to print-resolution
   * JPEG bytes and strip it from the clone, leaving only the legend for the
   * vector pass. Returns the image for direct embedding via jsPDF addImage —
   * as raw bytes, never a data URL (multi-MB data-URL strings overflow the
   * regex stack in both svg2pdf's and jsPDF's string-based image paths), and
   * as flattened JPEG rather than PNG (jsPDF's RGBA-PNG path decodes and
   * splits channels in JS, which is prohibitive at print resolution).
   */
  async _rasterizeArtwork(
    clone: SVGSVGElement,
    layout: PdfLayout,
    canvasWidth: number,
    canvasHeight: number,
    background: string | undefined,
  ): Promise<{ bytes: Uint8Array; width: number; height: number; requestedW: number; requestedH: number }> {
    const ns = 'http://www.w3.org/2000/svg';
    const legend = clone.querySelector('#pathogen-legend');
    const watermark = clone.querySelector('#pathogen-watermark');

    const artOnly = clone.cloneNode(true) as SVGSVGElement;
    artOnly.querySelector('#pathogen-legend')?.remove();
    artOnly.querySelector('#pathogen-watermark')?.remove();
    artOnly.setAttribute('xmlns', ns);
    artOnly.setAttribute('width', String(canvasWidth));
    artOnly.setAttribute('height', String(canvasHeight));

    let pxW = Math.ceil((layout.content.w / PT_PER_IN) * RASTER_DPI);
    let pxH = Math.ceil((layout.content.h / PT_PER_IN) * RASTER_DPI);
    const cap = Math.min(1, RASTER_MAX_SIDE_PX / Math.max(pxW, pxH));
    pxW = Math.max(1, Math.round(pxW * cap));
    pxH = Math.max(1, Math.round(pxH * cap));

    const { bytes, width, height } = await this._rasterizeSvgToJpeg(
      artOnly,
      pxW,
      pxH,
      background,
      0.95,
      RASTER_MIN_SIDE_PX,
      'artwork',
    );

    // Only the legend/watermark overlays remain for the vector pass — the
    // brand line stays crisp vector even when the artwork is a raster.
    while (clone.firstChild) clone.removeChild(clone.firstChild);
    if (legend) clone.appendChild(legend);
    if (watermark) clone.appendChild(watermark);

    return { bytes, width, height, requestedW: pxW, requestedH: pxH };
  }

  /**
   * Serialize an SVG element and rasterize it to an image Blob, VERIFYING
   * that the draw actually landed. At print resolution (tens of megapixels)
   * with heavily filtered artwork, the browser can lose the canvas context
   * (buffer resets to transparent black → JPEG encodes solid black, PNG comes
   * out blank) or silently no-op the drawImage. Both shipped undetected once
   * (all-black PDF page 2 / blank 4× PNG, 2026-08-18). Strategy:
   *   A. single full-size draw + verification (the fast path)
   *   B. tiled full-resolution draw (smaller per-operation GPU load)
   *   C. ×1/√2 size ladder down to floorMaxSide, verified at each step
   * and a thrown error if everything fails — never a black/blank image.
   * Returns the achieved size so callers can tell the user when it was
   * reduced.
   */
  async _rasterizeSvg(
    svg: SVGSVGElement,
    pxW: number,
    pxH: number,
    opts: {
      type: 'image/jpeg' | 'image/png';
      quality?: number;
      background?: string;
      floorMaxSide?: number;
      expectInk?: boolean;
      /** Human label for progress messages, e.g. 'artwork', 'cover preview'. */
      label?: string;
      /** Live progress reporter (rasterization can run tens of seconds on complex artwork). */
      onProgress?: (message: string) => void;
    },
  ): Promise<RasterResult> {
    const svgString = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Artwork rasterization failed'));
        img.src = url;
      });

      // Flatten JPEG onto the page background (white paper fallback) — JPEG
      // has no alpha, and the artwork sits on the printed page anyway. PNG
      // keeps the canvas transparent; any background rect is in the SVG.
      const mode: 'opaque' | 'transparent' = opts.type === 'image/jpeg' ? 'opaque' : 'transparent';
      const drawOpts = {
        mode,
        fillHex: opts.type === 'image/jpeg' ? (resolveCssColorToHex(opts.background) ?? '#ffffff') : null,
        expectInk: opts.expectInk ?? true,
      };
      const floor = Math.min(opts.floorMaxSide ?? RASTER_MIN_SIDE_PX, Math.max(pxW, pxH));

      // A 'uniform' verdict (buffer intact but ink-free) can mean a silent
      // draw no-op OR artwork that genuinely paints nothing over the
      // background. Kept as a fallback: it is only shipped when the LAST
      // attempt (the smallest ladder rung, or the tiled draw when the
      // requested size is already at the floor) is also uniform — strong
      // evidence the artwork really is uniform, not a masked draw failure.
      // The first uniform result wins the fallback slot, so the full-size
      // render is what ships. Failed canvases are released eagerly (dims
      // zeroed) so retries don't stack multi-hundred-MB buffers while the
      // browser is already under the memory pressure being recovered from.
      let uniformFallback: RasterResult | null = null;
      const settle = async (a: {
        canvas: HTMLCanvasElement | null;
        verdict: DrawVerdict;
      }): Promise<RasterResult | null> => {
        let result: RasterResult | null = null;
        if (a.canvas && a.verdict === 'ok') {
          result = await this._encodeCanvas(a.canvas, opts);
        } else if (a.canvas && a.verdict === 'uniform' && !uniformFallback) {
          uniformFallback = await this._encodeCanvas(a.canvas, opts);
        }
        this._releaseCanvas(a.canvas);
        return result;
      };
      const label = opts.label ?? 'artwork';
      const report = opts.onProgress ?? ((): void => {});
      const fmt = (n: number): string => n.toLocaleString();
      const onTile = (done: number, total: number): void =>
        report(`Rendering the ${label} in tiles — ${done}/${total}…`);
      // Size-aware attempt: single draws silently no-op above
      // RASTER_SINGLE_DRAW_MAX_PX on real hardware, so large sizes go
      // straight to the tiled path (including ladder rungs).
      const attemptAt = async (
        w: number,
        h: number,
      ): Promise<{ canvas: HTMLCanvasElement | null; verdict: DrawVerdict }> => {
        await this._afterPaint();
        if (w * h <= RASTER_SINGLE_DRAW_MAX_PX) return this._attemptRasterDraw(img, w, h, drawOpts);
        return this._attemptTiledRasterDraw(img, w, h, drawOpts, onTile);
      };
      const bigTarget = pxW * pxH > RASTER_SINGLE_DRAW_MAX_PX;

      // Attempt A: single full-size draw (skipped for large targets — a
      // full-size single draw there is a slow guaranteed failure).
      let attempt: { canvas: HTMLCanvasElement | null; verdict: DrawVerdict } = {
        canvas: null,
        verdict: 'wiped',
      };
      let settled: RasterResult | null = null;
      if (!bigTarget) {
        report(`Rendering the ${label} at ${fmt(pxW)} × ${fmt(pxH)} px…`);
        await this._afterPaint();
        attempt = this._attemptRasterDraw(img, pxW, pxH, drawOpts);
        settled = await settle(attempt);
        if (settled) return settled;
        console.warn(
          `Export raster: full-size draw failed verification at ${pxW}×${pxH} (${attempt.verdict}) — retrying tiled.`,
        );
      }

      // Attempt B: tiled full-resolution draw (the primary path for large targets).
      report(
        bigTarget
          ? `Rendering the ${label} at ${fmt(pxW)} × ${fmt(pxH)} px in tiles…`
          : `Browser limit hit — rendering the ${label} in tiles at full resolution…`,
      );
      await this._afterPaint();
      attempt = await this._attemptTiledRasterDraw(img, pxW, pxH, drawOpts, onTile);
      settled = await settle(attempt);
      if (settled) return settled;

      // Attempt C: reduced-resolution ladder (index 0 is the full size,
      // already tried above).
      for (const step of buildSizeLadder(pxW, pxH, floor).slice(1)) {
        console.warn(`Export raster: retrying at ${step.w}×${step.h}.`);
        report(`Retrying the ${label} at a reduced ${fmt(step.w)} × ${fmt(step.h)} px…`);
        attempt = await attemptAt(step.w, step.h);
        settled = await settle(attempt);
        if (settled) return settled;
      }

      if (uniformFallback && attempt.verdict === 'uniform') return uniformFallback;

      throw new Error(
        'This artwork exceeds what your browser can rasterize, even at reduced resolution. ' +
          'Reduce the export size, or simplify the artwork — for example fewer layers with filters — and try again.',
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Zero a canvas's dimensions so its (potentially multi-hundred-MB) backing store is released immediately, not at GC time. */
  _releaseCanvas(canvas: HTMLCanvasElement | null): void {
    if (!canvas) return;
    canvas.width = 0;
    canvas.height = 0;
  }

  /** One verified single-pass draw at w×h. Fresh canvas per attempt — a lost context is never reused. */
  _attemptRasterDraw(
    img: HTMLImageElement,
    w: number,
    h: number,
    opts: { mode: 'opaque' | 'transparent'; fillHex: string | null; expectInk: boolean },
  ): { canvas: HTMLCanvasElement | null; verdict: DrawVerdict } {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const fail = (): { canvas: null; verdict: DrawVerdict } => {
      this._releaseCanvas(canvas);
      return { canvas: null, verdict: 'wiped' };
    };
    const ctx = canvas.getContext('2d');
    if (!ctx) return fail();
    let fill: { r: number; g: number; b: number } | undefined;
    if (opts.fillHex) {
      ctx.fillStyle = opts.fillHex;
      ctx.fillRect(0, 0, w, h);
      fill = hexToRgb(opts.fillHex);
      // No pre-fill sample snapshot here: this canvas stays GPU-backed (see
      // _attemptTiledRasterDraw for why), and every readback on it is a
      // pipeline sync that Chrome flags with the willReadFrequently warning.
      // Verification goes through the downscale probe, which compares the
      // whole image against the fill color instead of 25 sample points.
    }
    try {
      ctx.drawImage(img, 0, 0, w, h);
    } catch {
      return fail();
    }
    const verdict = this._verifyCanvasDraw(ctx, w, h, { mode: opts.mode, fill, expectInk: opts.expectInk });
    return { canvas, verdict };
  }

  /**
   * One verified full-size draw assembled from ≤RASTER_TILE_PX tiles: the SVG
   * image is drawn tile-by-tile into a small scratch canvas and composited,
   * keeping each rasterization operation's GPU footprint bounded.
   */
  async _attemptTiledRasterDraw(
    img: HTMLImageElement,
    w: number,
    h: number,
    opts: { mode: 'opaque' | 'transparent'; fillHex: string | null; expectInk: boolean },
    onTile?: (done: number, total: number) => void,
  ): Promise<{ canvas: HTMLCanvasElement | null; verdict: DrawVerdict }> {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const scratch = document.createElement('canvas');
    const fail = (): { canvas: null; verdict: DrawVerdict } => {
      this._releaseCanvas(canvas);
      this._releaseCanvas(scratch);
      return { canvas: null, verdict: 'wiped' };
    };
    // CPU-backed destination: a print-resolution accelerated canvas is a
    // single giant GPU allocation — the very thing observed failing on real
    // hardware (an 8800² surface refused even on an M2 Max; Chrome's
    // per-context budgets don't scale with the machine). willReadFrequently
    // keeps the big surface in system RAM; the filter-heavy SVG still
    // rasterizes hardware-accelerated on the small scratch canvas per tile.
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fail();
    let fill: { r: number; g: number; b: number } | undefined;
    let preFill: Uint8ClampedArray[] | undefined;
    if (opts.fillHex) {
      ctx.fillStyle = opts.fillHex;
      ctx.fillRect(0, 0, w, h);
      fill = hexToRgb(opts.fillHex);
      preFill = this._readSamples(ctx, w, h) ?? undefined;
      if (!preFill) return fail();
    }
    scratch.width = Math.min(RASTER_TILE_PX, w);
    scratch.height = Math.min(RASTER_TILE_PX, h);
    const sctx = scratch.getContext('2d');
    if (!sctx) return fail();
    try {
      const tiles = buildTileGrid(w, h, RASTER_TILE_PX);
      for (const [i, t] of tiles.entries()) {
        sctx.clearRect(0, 0, scratch.width, scratch.height);
        // Full image scaled to w×h, offset so this tile's region lands at
        // the scratch origin — the browser only rasterizes the clipped area.
        sctx.drawImage(img, -t.x, -t.y, w, h);
        if (this._isContextLost(sctx) || this._isContextLost(ctx)) return fail();
        ctx.drawImage(scratch, 0, 0, t.w, t.h, t.x, t.y, t.w, t.h);
        onTile?.(i + 1, tiles.length);
        // Paint-flushing yield so the tile progress message actually renders.
        await this._afterPaint();
      }
    } catch {
      return fail();
    }
    this._releaseCanvas(scratch);
    const verdict = this._verifyCanvasDraw(ctx, w, h, {
      mode: opts.mode,
      fill,
      preFill,
      expectInk: opts.expectInk,
      // The destination is willReadFrequently (CPU-backed): direct pixel
      // scans are cheap here and avoid a pointless CPU→GPU probe upload.
      cpuBacked: true,
    });
    return { canvas, verdict };
  }

  /**
   * Resolve after the browser has painted pending DOM changes: a bare
   * setTimeout(0) macrotask usually fires BEFORE the next frame, so a status
   * message written just before heavy synchronous canvas work would never
   * render (field report: no progress visible during a ~1 min rasterization).
   * rAF fires just before paint; the timeout then lands just after it.
   */
  async _afterPaint(): Promise<void> {
    return new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    });
  }

  /**
   * Post-draw verification: context loss, then pixel-content classification.
   * A discrete method so failures can be injected by stubbing it.
   *
   * CPU-backed canvases (the tiled path, created with willReadFrequently) get
   * the precise path: sparse sample grid, banded full scan on suspicion.
   * GPU-backed canvases are always verified via a single downscale probe:
   * every getImageData on an accelerated canvas forces a GPU pipeline sync
   * (banded scans were observed locking the UI ~1 min on a 77 MP canvas, and
   * Chrome flags even the 25-sample grid with its willReadFrequently
   * warning), while one GPU-side downscale plus one readback from a
   * CPU-backed probe costs milliseconds.
   */
  _verifyCanvasDraw(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    opts: {
      mode: 'opaque' | 'transparent';
      fill?: { r: number; g: number; b: number };
      preFill?: Uint8ClampedArray[];
      expectInk: boolean;
      cpuBacked?: boolean;
    },
  ): DrawVerdict {
    if (this._isContextLost(ctx)) return 'wiped';
    if (!opts.cpuBacked) return this._probeVerifyCanvas(ctx, w, h, opts);
    const samples = this._readSamples(ctx, w, h);
    if (!samples) return 'wiped';
    const verdict = classifyRasterSamples(samples, opts.mode, opts.preFill);
    if (verdict === 'ok') return 'ok';
    if (verdict === 'wiped') return 'wiped';
    // Suspect (samples saw no ink): sparse grids can legitimately miss sparse
    // artwork — full scan in bands of ≤~4M px before concluding anything.
    if (!opts.expectInk) return 'ok';
    const rowsPerBand = Math.max(1, Math.floor(VERIFY_SCAN_MAX_PX / w));
    try {
      for (let y = 0; y < h; y += rowsPerBand) {
        const band = ctx.getImageData(0, y, w, Math.min(rowsPerBand, h - y)).data;
        if (opts.mode === 'opaque' && bandHasNonOpaque(band)) return 'wiped';
        if (bandHasInk(band, opts.mode, opts.fill)) return 'ok';
      }
    } catch {
      return 'wiped';
    }
    return 'uniform';
  }

  /**
   * Downscale-probe verification for large GPU canvases: draw the canvas
   * into a ≤VERIFY_PROBE_MAX_SIDE probe (GPU-side scale), read it back once.
   * Sub-pixel-thin ink can theoretically vanish in the downscale and read as
   * 'uniform' — safe by construction: a false 'uniform' only causes retries,
   * and the uniform fallback that ultimately ships is the REAL full canvas
   * (encoded before release), so the missed ink is still in the output.
   */
  _probeVerifyCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    opts: { mode: 'opaque' | 'transparent'; fill?: { r: number; g: number; b: number }; expectInk: boolean },
  ): DrawVerdict {
    const scale = Math.min(1, VERIFY_PROBE_MAX_SIDE / Math.max(w, h));
    const pw = Math.max(1, Math.round(w * scale));
    const ph = Math.max(1, Math.round(h * scale));
    const probe = document.createElement('canvas');
    probe.width = pw;
    probe.height = ph;
    // The probe exists to be read back, so keep it in system memory.
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return 'wiped';
    let data: Uint8ClampedArray;
    try {
      pctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, pw, ph);
      data = pctx.getImageData(0, 0, pw, ph).data;
    } catch {
      this._releaseCanvas(probe);
      return 'wiped';
    }
    this._releaseCanvas(probe);
    if (opts.mode === 'opaque') {
      if (bandHasNonOpaque(data)) return 'wiped';
      if (opts.fill && bandHasInk(data, 'opaque', opts.fill)) return 'ok';
      return opts.expectInk ? 'uniform' : 'ok';
    }
    if (bandHasInk(data, 'transparent')) return 'ok';
    return opts.expectInk ? 'uniform' : 'ok';
  }

  _isContextLost(ctx: CanvasRenderingContext2D): boolean {
    const maybe = ctx as CanvasRenderingContext2D & { isContextLost?: () => boolean };
    return typeof maybe.isContextLost === 'function' && maybe.isContextLost();
  }

  /** Sparse sample-grid readback; null when getImageData itself fails (lost context). */
  _readSamples(ctx: CanvasRenderingContext2D, w: number, h: number): Uint8ClampedArray[] | null {
    try {
      return buildSampleGrid(w, h).map((p) => ctx.getImageData(p.x, p.y, 1, 1).data);
    } catch {
      return null;
    }
  }

  async _encodeCanvas(
    canvas: HTMLCanvasElement,
    opts: { type: 'image/jpeg' | 'image/png'; quality?: number },
  ): Promise<RasterResult> {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Artwork rasterization produced no image'))),
        opts.type,
        opts.quality,
      );
    });
    return { blob, width: canvas.width, height: canvas.height };
  }

  /** Rasterize to flattened JPEG bytes (PDF pipeline: raw bytes, never data URLs). */
  async _rasterizeSvgToJpeg(
    svg: SVGSVGElement,
    pxW: number,
    pxH: number,
    background: string | undefined,
    quality = 0.95,
    floorMaxSide?: number,
    label?: string,
  ): Promise<{ bytes: Uint8Array; width: number; height: number }> {
    const { blob, width, height } = await this._rasterizeSvg(svg, pxW, pxH, {
      type: 'image/jpeg',
      quality,
      background,
      floorMaxSide,
      label,
      onProgress: (message) => this._setExportStatus(message),
    });
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
  }

  /**
   * Build the page-1 cover sheet as a detached SVG in pt coordinates
   * (approved layout: title/meta/description, framed preview area, manifest
   * rows, technical line, notes, Baumans footer). The preview JPEG is NOT in
   * the SVG — the caller draws it via doc.addImage into `previewRect`.
   */
  _buildCoverSvg(opts: {
    page: CoverPageSize;
    title: string;
    description: string;
    creator: string;
    date: string;
    entries: CoverManifestEntry[];
    technicalLine: string;
    notes: string[];
    artworkAspect: number;
  }): { svg: SVGSVGElement; previewRect: { x: number; y: number; w: number; h: number } } {
    const ns = 'http://www.w3.org/2000/svg';
    const { page } = opts;
    const M = 54;
    const contentW = page.w - 2 * M;

    // The cover is a FIXED-size page (unlike the auto-sizing legend box), so
    // every text field needs a width bound or long input silently clips at
    // the page edge. Char budgets use the same width heuristic as _wrapText.
    const fitChars = (widthPt: number, fontSize: number): number =>
      Math.max(8, Math.floor(widthPt / (fontSize * CHAR_WIDTH_FACTOR)));
    const fitLine = (text: string, maxChars: number): string =>
      text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
    // _wrapText breaks on word boundaries only — hard-split any single token
    // longer than a line (URLs, hyphenated runs) before wrapping.
    const breakLongWords = (text: string, maxChars: number): string =>
      text
        .split(/\s+/)
        .map((w) => (w.length > maxChars ? (w.match(new RegExp(`.{1,${maxChars}}`, 'g')) ?? [w]).join(' ') : w))
        .join(' ');

    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('xmlns', ns);
    svg.setAttribute('viewBox', `0 0 ${page.w} ${page.h}`);

    const paper = document.createElementNS(ns, 'rect');
    paper.setAttribute('width', String(page.w));
    paper.setAttribute('height', String(page.h));
    paper.setAttribute('fill', '#ffffff');
    svg.appendChild(paper);

    let y = M;

    // Title (single line, truncated to the actual content width — ~35 chars
    // on Letter, ~33 on A4 at 24pt; a hardcoded count would overflow A4)
    const title = fitLine(opts.title || 'Untitled', fitChars(contentW, 24));
    svg.appendChild(this._createText(title, M, y, { fontSize: 24, fontWeight: '600', color: '#111827' }));
    y += 34;

    // Meta: creator · date (single line, truncated to the content width)
    const meta = [opts.creator.trim(), opts.date.trim()].filter((s) => s.length > 0).join(' · ');
    if (meta) {
      svg.appendChild(
        this._createText(fitLine(meta, fitChars(contentW, 10)), M, y, { fontSize: 10, color: '#64748b' }),
      );
      y += 18;
    }

    // Description (max 3 wrapped lines; overlong tokens hard-broken)
    if (opts.description.trim()) {
      const charsPerLine = fitChars(contentW, 11);
      let lines = this._wrapText(breakLongWords(opts.description.trim(), charsPerLine), charsPerLine);
      if (lines.length > 3) {
        lines = lines.slice(0, 3);
        lines[2] = `${lines[2].replace(/\s*\S*$/, '')}…`;
      }
      for (const line of lines) {
        svg.appendChild(this._createText(line, M, y, { fontSize: 11, color: '#475569' }));
        y += 15;
      }
    }
    y += 14;

    // Divider
    const divider = document.createElementNS(ns, 'line');
    divider.setAttribute('x1', String(M));
    divider.setAttribute('y1', String(y));
    divider.setAttribute('x2', String(M + contentW));
    divider.setAttribute('y2', String(y));
    divider.setAttribute('stroke', '#e2e8f0');
    divider.setAttribute('stroke-width', '1');
    svg.appendChild(divider);
    y += 12;

    // Preview frame — artwork aspect-fitted and centered in a fixed-height box
    const previewBox = { x: M, y, w: contentW, h: 290 };
    const previewRect = previewFitRect(opts.artworkAspect, 1, previewBox);
    const frame = document.createElementNS(ns, 'rect');
    frame.setAttribute('x', String(previewRect.x));
    frame.setAttribute('y', String(previewRect.y));
    frame.setAttribute('width', String(previewRect.w));
    frame.setAttribute('height', String(previewRect.h));
    frame.setAttribute('fill', '#f8fafc');
    frame.setAttribute('stroke', '#e2e8f0');
    frame.setAttribute('stroke-width', '1');
    svg.appendChild(frame);
    y += previewBox.h + 22;

    // Manifest rows (values truncated to the value column's width)
    const valueChars = fitChars(page.w - M - (M + 146), 10.5);
    for (const entry of opts.entries) {
      svg.appendChild(
        this._createText(entry.label.toUpperCase(), M, y, { fontSize: 8.5, fontWeight: '600', color: '#94a3b8' }),
      );
      svg.appendChild(
        this._createText(fitLine(entry.value, valueChars), M + 146, y, { fontSize: 10.5, color: '#111827' }),
      );
      y += 17;
    }
    y += 14;

    // Technical line
    svg.appendChild(
      this._createText(fitLine(opts.technicalLine, fitChars(contentW, 9.5)), M, y, { fontSize: 9.5, color: '#64748b' }),
    );
    y += 18;

    // Notes (bullet + wrapped lines)
    const noteChars = fitChars(contentW - 10, 9.5);
    for (const note of opts.notes) {
      const bullet = document.createElementNS(ns, 'circle');
      bullet.setAttribute('cx', String(M + 2.5));
      bullet.setAttribute('cy', String(y + 4.5));
      bullet.setAttribute('r', '2.5');
      bullet.setAttribute('fill', '#94a3b8');
      svg.appendChild(bullet);
      const lines = this._wrapText(note, noteChars);
      for (const line of lines) {
        svg.appendChild(this._createText(line, M + 10, y, { fontSize: 9.5, color: '#475569' }));
        y += 13;
      }
      y += 8;
    }

    // Footer — same brand pattern as the legend
    const footer = document.createElementNS(ns, 'text');
    footer.setAttribute('x', String(M));
    footer.setAttribute('y', String(page.h - 40));
    footer.setAttribute('dominant-baseline', 'auto');
    footer.setAttribute('fill', '#94a3b8');
    const created = document.createElementNS(ns, 'tspan');
    created.setAttribute('font-size', '8');
    created.setAttribute('font-family', "'Inter', -apple-system, BlinkMacSystemFont, sans-serif");
    created.textContent = 'Created in';
    const brand = document.createElementNS(ns, 'tspan');
    brand.setAttribute('font-size', '12');
    brand.setAttribute('font-weight', '400');
    brand.setAttribute('font-family', "'Baumans', cursive");
    brand.setAttribute('dx', '4');
    brand.textContent = 'pathogen.studio';
    footer.appendChild(created);
    footer.appendChild(brand);
    svg.appendChild(footer);

    return { svg, previewRect };
  }

  // --- PDF settings state + UI sync ---

  get _artworkRatio(): number {
    return this._canvasWidth / this._canvasHeight;
  }

  /** True when the artwork is heavy enough that vector PDF viewers struggle. */
  _isArtworkComplex(svg: SVGSVGElement): boolean {
    const geometry = svg.querySelectorAll('path, circle, ellipse, rect, polygon, polyline, line');
    if (geometry.length > COMPLEXITY_NODE_COUNT) return true;
    let dLength = 0;
    for (const p of Array.from(svg.querySelectorAll('path'))) {
      dLength += p.getAttribute('d')?.length ?? 0;
      if (dLength > COMPLEXITY_D_LENGTH) return true;
    }
    return false;
  }

  _layoutInput(): PdfLayoutInput {
    const s = this._exportSettings;
    const mode = s.sizing === 'match' ? 'match' : s.sizing === 'custom' ? 'custom' : 'preset';
    return {
      mode,
      presetId: mode === 'preset' ? s.sizing : undefined,
      orientation: s.orientation,
      width: mode === 'match' ? s.artW : s.pageW,
      height: mode === 'match' ? s.artH : s.pageH,
      unit: s.unit,
      margin: s.margin,
      printPrep: s.printPrep,
      svgWidth: this._canvasWidth,
      svgHeight: this._canvasHeight,
    };
  }

  _setExportStatus(message: string, isError = false): void {
    const status = this.shadowRoot!.querySelector('.export-status');
    if (status) {
      status.textContent = message;
      status.classList.toggle('error', isError && message.length > 0);
    }
  }

  /** The line that says a file was written; '' takes it away. */
  _setExportDone(message: string): void {
    const done = this.shadowRoot!.querySelector('.export-done');
    if (!done) return;
    done.textContent = message;
    // It is the last thing in a form that scrolls: bring it into sight.
    if (message) done.scrollIntoView?.({ block: 'nearest' });
  }

  /** Sync every export control (visibility, values, unit suffixes) from _exportSettings. */
  _updatePdfUi(): void {
    const root = this.shadowRoot!;
    const s = this._exportSettings;

    root.querySelectorAll('.format-toggle button').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.format === s.format);
    });
    (root.querySelector('.pdf-settings') as HTMLElement).hidden = s.format !== 'pdf';
    (root.querySelector('.png-settings') as HTMLElement).hidden = s.format !== 'png';
    const downloadBtn = root.querySelector('.download-btn') as HTMLButtonElement;
    downloadBtn.innerHTML = `Download ${s.format.toUpperCase()} &#x2193;`;

    // Legend on/off: the fields, the switch, and the snap controls (which
    // only matter while a legend can be dragged).
    const drawingOnly = this._drawingOnly();
    const showsLegend = this._showsLegend();
    (root.querySelector('.legend-settings') as HTMLElement).hidden = !showsLegend;
    const legendSwitch = root.querySelector('#include-legend') as HTMLButtonElement;
    legendSwitch.classList.toggle('active', s.includeLegend);
    legendSwitch.setAttribute('aria-checked', String(s.includeLegend));
    (root.querySelector('.snap-chip') as HTMLElement).hidden = !showsLegend;
    (root.querySelector('#legend-highlight') as HTMLInputElement).checked = s.highlightCode;

    // Drawing only (SVG): a row of the advanced settings while SVG is chosen,
    // and no legend or grid to choose while it is on.
    (root.querySelector('#svg-drawing-only-row') as HTMLElement).hidden = s.format !== 'svg';
    (root.querySelector('#svg-drawing-only-note') as HTMLElement).hidden = s.format !== 'svg';
    (root.querySelector('#svg-drawing-only') as HTMLInputElement).checked = s.drawingOnly;
    (root.querySelector('.legend-toggle-row') as HTMLElement).hidden = drawingOnly;
    (root.querySelector('#legend-note') as HTMLElement).hidden = drawingOnly;
    const gridCheckbox = root.querySelector('#export-grid-enabled') as HTMLInputElement;
    gridCheckbox.disabled = drawingOnly;
    gridCheckbox.checked = !drawingOnly && (this._exportOverrides.gridEnabled ?? false);
    (root.querySelector('#export-grid-note') as HTMLElement).hidden = !drawingOnly;
    // The note describes the checkbox only while it shows: a hidden element
    // named by aria-describedby is still read out.
    if (drawingOnly) gridCheckbox.setAttribute('aria-describedby', 'export-grid-note');
    else gridCheckbox.removeAttribute('aria-describedby');

    // PNG controls
    (root.querySelector('#png-scale') as HTMLSelectElement).value = String(s.pngScale);
    (root.querySelector('#png-width-row') as HTMLElement).hidden = s.pngScale !== 'custom';
    (root.querySelector('#png-width') as HTMLInputElement).value = String(s.pngCustomWidth);
    (root.querySelector('#png-transparent') as HTMLInputElement).checked = s.pngTransparent;
    this._updatePngSummary();

    (root.querySelector('#pdf-page-size') as HTMLSelectElement).value = s.sizing;
    (root.querySelector('#pdf-unit') as HTMLSelectElement).value = s.unit;

    const isPreset = s.sizing !== 'match' && s.sizing !== 'custom';
    (root.querySelector('#pdf-orient-row') as HTMLElement).hidden = !isPreset;
    (root.querySelector('#pdf-artwork-row') as HTMLElement).hidden = s.sizing !== 'match';
    (root.querySelector('#pdf-custom-row') as HTMLElement).hidden = s.sizing !== 'custom';

    root.querySelectorAll('.orient-toggle:not(.artwork-toggle) button').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.orient === s.orientation);
    });
    root.querySelectorAll('.artwork-toggle button').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.artwork === s.artworkMode);
    });
    const vectorMode = s.artworkMode === 'vector';
    (root.querySelector('#pdf-detail-row') as HTMLElement).hidden = !vectorMode;
    (root.querySelector('#pdf-detail-note') as HTMLElement).hidden = !vectorMode;
    (root.querySelector('#pdf-detail') as HTMLSelectElement).value = s.detail;
    (root.querySelector('#pdf-cover-sheet') as HTMLInputElement).checked = s.coverSheet;
    (root.querySelector('#export-precision') as HTMLSelectElement).value =
      s.exportPrecision == null ? 'match' : String(s.exportPrecision);

    (root.querySelector('#pdf-art-w') as HTMLInputElement).value = String(s.artW);
    (root.querySelector('#pdf-art-h') as HTMLInputElement).value = String(s.artH);
    (root.querySelector('#pdf-page-w') as HTMLInputElement).value = String(s.pageW);
    (root.querySelector('#pdf-page-h') as HTMLInputElement).value = String(s.pageH);
    (root.querySelector('#pdf-margin') as HTMLInputElement).value = String(s.margin);
    (root.querySelector('#pdf-custom-lock') as HTMLElement).classList.toggle('locked', s.ratioLocked);

    root.querySelectorAll('.unit-suffix').forEach((el) => {
      el.textContent = s.unit;
    });

    this._updatePdfSummary();
  }

  _updatePngSummary(): void {
    const summary = this.shadowRoot!.querySelector('#png-summary');
    if (!summary) return;
    if (this._exportSettings.format !== 'png') return;
    try {
      const { w, h } = this._pngDims();
      summary.textContent = `Artwork ${this._canvasWidth} × ${this._canvasHeight} units — exports at ${w.toLocaleString()} × ${h.toLocaleString()} px.`;
      summary.classList.remove('error');
    } catch (err: unknown) {
      summary.textContent = (err as Error).message;
      summary.classList.add('error');
    }
  }

  _updatePdfSummary(): void {
    const summary = this.shadowRoot!.querySelector('#pdf-summary');
    if (!summary) return;
    const s = this._exportSettings;
    if (s.format !== 'pdf') return;

    const ptPerUnit = s.unit === 'in' ? PT_PER_IN : PT_PER_CM;
    let text: string;
    try {
      const layout = computePdfLayout(this._layoutInput());
      const contentW = round2(layout.content.w / ptPerUnit);
      const contentH = round2(layout.content.h / ptPerUnit);
      const trimW = round2(layout.trim.w / ptPerUnit);
      const trimH = round2(layout.trim.h / ptPerUnit);
      if (s.sizing === 'match') {
        text = `Artwork ${this._canvasWidth} × ${this._canvasHeight} units prints at ${contentW} × ${contentH} ${s.unit} — page ${trimW} × ${trimH} ${s.unit} with margins.`;
      } else {
        text = `Page ${trimW} × ${trimH} ${s.unit} — artwork scales to ${contentW} × ${contentH} ${s.unit}, centered.`;
      }
      // The file's page is larger than the trimmed one: say so, since a PDF
      // viewer reports the file's.
      text += filePageSentence(layout, ptPerUnit, s.unit);
      summary.classList.remove('error');
      this._showPageFillNote(layout);
    } catch (err: unknown) {
      text = (err as Error).message;
      summary.classList.add('error');
      this._showPageFillNote(null);
    }
    summary.textContent = text;
  }

  /**
   * Under "Bleed + crop marks": the color that fills the page outside the
   * artwork. It is the workspace's Background, which a drawing that paints
   * its own paper doesn't change (utils/pdf-page-fill.ts).
   */
  _showPageFillNote(layout: PdfLayout | null): void {
    const note = this.shadowRoot!.querySelector('#pdf-page-fill-note') as HTMLElement | null;
    if (!note) return;
    const background = this._workspaceState ? this._getEffectiveState().background : undefined;
    const said = layout ? pageFillNote(layout, background, resolveCssColorToHex(background) !== null) : null;
    note.hidden = said === null;
    if (!said) return;
    (note.querySelector('.fill-before') as HTMLElement).textContent = said.before;
    const color = note.querySelector('.fill-color') as HTMLElement;
    color.hidden = said.color === null;
    (color.querySelector('.fill-swatch') as HTMLElement).style.background = said.color ?? '';
    (color.querySelector('.fill-value') as HTMLElement).textContent = said.color ?? '';
    (note.querySelector('.fill-after') as HTMLElement).textContent = said.after;
  }

  // --- Event handling ---

  _setupEventListeners(): void {
    const root = this.shadowRoot!;

    // Close button
    root.querySelector('.close-btn')!.addEventListener('click', () => this.close());

    // Cancel button
    root.querySelector('.cancel-btn')!.addEventListener('click', () => this.close());

    // Download
    root.querySelector('.download-btn')!.addEventListener('click', async () => this._download());

    // Zoom controls live in <pathogen-zoom-pill>, wired in _buildPreviewSvg.

    // Form inputs -> live update legend
    const formInputs = ['#legend-name', '#legend-description', '#legend-date', '#legend-creator'];
    formInputs.forEach((sel) => {
      root.querySelector(sel)!.addEventListener('input', (e: Event) => {
        const field = sel.replace('#legend-', '') as keyof LegendFormData;
        this._formData[field] = (e.target as HTMLInputElement).value;
        this._updateLegendFromForm();
      });
    });

    // Snap toggle + size input
    const snapToggle = root.querySelector('#snap-toggle') as HTMLButtonElement;
    const snapInput = root.querySelector('#legend-snap') as HTMLInputElement;
    const snapLabel = root.querySelector('#snap-label') as HTMLElement;

    const updateSnapToggleUI = (): void => {
      snapToggle.classList.toggle('active', this._snapEnabled);
      snapToggle.setAttribute('aria-checked', String(this._snapEnabled));
      snapInput.disabled = !this._snapEnabled;
    };

    snapToggle.addEventListener('click', () => {
      this._snapEnabled = !this._snapEnabled;
      updateSnapToggleUI();
    });

    snapLabel.addEventListener('click', () => {
      this._snapEnabled = !this._snapEnabled;
      updateSnapToggleUI();
    });

    snapInput.addEventListener('input', (e: Event) => {
      this._snapSize = Math.max(1, parseInt((e.target as HTMLInputElement).value) || 1);
    });

    // Format + PDF print settings
    this._setupPdfListeners();

    // Advanced export settings
    (root.querySelector('#export-grid-enabled') as HTMLInputElement).addEventListener('change', (e: Event) => {
      this._exportOverrides.gridEnabled = (e.target as HTMLInputElement).checked;
      this._scheduleRebuild();
    });
    root.querySelector('#export-grid-color')!.addEventListener('color-change', (e: Event) => {
      this._exportOverrides.gridColor = (e as CustomEvent<{ value: string }>).detail.value;
      this._scheduleRebuild();
    });

    // Preview area mouse events (legend drag + resize; panning + wheel zoom
    // belong to the PanZoomController, which stands down on these targets
    // via its shouldStartPan predicate)
    const previewArea = root.querySelector('.preview-area') as HTMLElement;

    previewArea.addEventListener('mousedown', (e: MouseEvent) => {
      if (!this._svg) return;

      const target = e.target as Element;

      // Resize handle
      if (target.classList.contains('resize-handle')) {
        e.preventDefault();
        e.stopPropagation();
        // Bake any in-flight pan/zoom transform so getScreenCTM (and the
        // resize math's zoom read) reflect settled geometry.
        this._panZoom?.endGesture();
        this._isResizing = true;
        this._resizeStartX = e.clientX;
        this._resizeStartWidth = this._legendWidth;
        return;
      }

      // Legend drag
      if (target.closest('.legend-group')) {
        e.preventDefault();
        e.stopPropagation();
        this._panZoom?.endGesture();
        this._isDragging = true;
        const svgPt = this._screenToSvg(e.clientX, e.clientY);
        this._dragStartX = svgPt.x - this._legendX;
        this._dragStartY = svgPt.y - this._legendY;
        const legendG = this._svg.querySelector('#pathogen-legend');
        if (legendG) legendG.classList.add('dragging');
      }
    });
  }

  _setupPdfListeners(): void {
    const root = this.shadowRoot!;
    const s = this._exportSettings;

    root.querySelectorAll('.format-toggle button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wasDrawingOnly = this._drawingOnly();
        s.format = (btn as HTMLElement).dataset.format as 'svg' | 'png' | 'pdf';
        this._setExportStatus('');
        this._setExportDone('');
        // Drawing only is the SVG's: leaving or reaching SVG changes what the file holds.
        if (this._drawingOnly() !== wasDrawingOnly) this._applyDrawingOnly();
        this._updatePdfUi();
      });
    });

    // Drawing only: the preview drops (or regains) the branding line, legend and grid.
    (root.querySelector('#svg-drawing-only') as HTMLInputElement).addEventListener('change', (e: Event) => {
      s.drawingOnly = (e.target as HTMLInputElement).checked;
      this._applyDrawingOnly();
      this._updatePdfUi();
    });

    // Include legend: swap the preview overlay and reveal/hide the fields.
    (root.querySelector('#include-legend') as HTMLButtonElement).addEventListener('click', () => {
      s.includeLegend = !s.includeLegend;
      this._applyIncludeLegend();
      this._updatePdfUi();
    });

    (root.querySelector('#legend-highlight') as HTMLInputElement).addEventListener('change', (e: Event) => {
      s.highlightCode = (e.target as HTMLInputElement).checked;
      this._updateLegendFromForm();
    });

    // PNG settings
    (root.querySelector('#png-scale') as HTMLSelectElement).addEventListener('change', (e: Event) => {
      const value = (e.target as HTMLSelectElement).value;
      s.pngScale = value === 'custom' ? 'custom' : Number(value);
      this._updatePdfUi();
    });

    (root.querySelector('#png-width') as HTMLInputElement).addEventListener('input', (e: Event) => {
      const v = parseInt((e.target as HTMLInputElement).value, 10);
      if (Number.isFinite(v) && v > 0) s.pngCustomWidth = v;
      this._updatePngSummary();
    });

    (root.querySelector('#png-transparent') as HTMLInputElement).addEventListener('change', (e: Event) => {
      s.pngTransparent = (e.target as HTMLInputElement).checked;
    });

    (root.querySelector('#pdf-page-size') as HTMLSelectElement).addEventListener('change', (e: Event) => {
      s.sizing = (e.target as HTMLSelectElement).value;
      if (s.sizing === 'custom' && s.ratioLocked) {
        s.pageH = round2(s.pageW / this._artworkRatio);
      }
      this._updatePdfUi();
    });

    (root.querySelector('#pdf-unit') as HTMLSelectElement).addEventListener('change', (e: Event) => {
      const next = (e.target as HTMLSelectElement).value as Unit;
      if (next === s.unit) return;
      s.artW = round2(convertUnit(s.artW, s.unit, next));
      s.artH = round2(convertUnit(s.artH, s.unit, next));
      s.pageW = round2(convertUnit(s.pageW, s.unit, next));
      s.pageH = round2(convertUnit(s.pageH, s.unit, next));
      s.margin = round2(convertUnit(s.margin, s.unit, next));
      s.unit = next;
      this._updatePdfUi();
    });

    root.querySelectorAll('.orient-toggle:not(.artwork-toggle) button').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.orientation = (btn as HTMLElement).dataset.orient as 'portrait' | 'landscape';
        this._updatePdfUi();
      });
    });

    // Match-artwork size: ratio is always locked — editing one dim recomputes the other.
    const artW = root.querySelector('#pdf-art-w') as HTMLInputElement;
    const artH = root.querySelector('#pdf-art-h') as HTMLInputElement;
    artW.addEventListener('input', () => {
      const v = parseFloat(artW.value);
      if (v > 0) {
        s.artW = v;
        s.artH = round2(v / this._artworkRatio);
        artH.value = String(s.artH);
      }
      this._updatePdfSummary();
    });
    artH.addEventListener('input', () => {
      const v = parseFloat(artH.value);
      if (v > 0) {
        s.artH = v;
        s.artW = round2(v * this._artworkRatio);
        artW.value = String(s.artW);
      }
      this._updatePdfSummary();
    });

    // Custom page size: aspect lock is toggleable.
    const pageW = root.querySelector('#pdf-page-w') as HTMLInputElement;
    const pageH = root.querySelector('#pdf-page-h') as HTMLInputElement;
    const customLock = root.querySelector('#pdf-custom-lock') as HTMLButtonElement;
    customLock.addEventListener('click', () => {
      s.ratioLocked = !s.ratioLocked;
      customLock.classList.toggle('locked', s.ratioLocked);
      customLock.setAttribute('aria-checked', String(s.ratioLocked));
      if (s.ratioLocked) {
        s.pageH = round2(s.pageW / this._artworkRatio);
        pageH.value = String(s.pageH);
      }
      this._updatePdfSummary();
    });
    pageW.addEventListener('input', () => {
      const v = parseFloat(pageW.value);
      if (v > 0) {
        s.pageW = v;
        if (s.ratioLocked) {
          s.pageH = round2(v / this._artworkRatio);
          pageH.value = String(s.pageH);
        }
      }
      this._updatePdfSummary();
    });
    pageH.addEventListener('input', () => {
      const v = parseFloat(pageH.value);
      if (v > 0) {
        s.pageH = v;
        if (s.ratioLocked) {
          s.pageW = round2(v * this._artworkRatio);
          pageW.value = String(s.pageW);
        }
      }
      this._updatePdfSummary();
    });

    (root.querySelector('#pdf-margin') as HTMLInputElement).addEventListener('input', (e: Event) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      // Ignore invalid/partial input, keeping the previous margin (same as the size fields).
      if (Number.isFinite(v) && v >= 0) s.margin = v;
      this._updatePdfSummary();
    });

    (root.querySelector('#pdf-print-prep') as HTMLInputElement).addEventListener('change', (e: Event) => {
      s.printPrep = (e.target as HTMLInputElement).checked;
      this._updatePdfSummary();
    });

    root.querySelectorAll('.artwork-toggle button').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.artworkMode = (btn as HTMLElement).dataset.artwork as 'vector' | 'raster';
        this._updatePdfUi();
      });
    });

    (root.querySelector('#export-precision') as HTMLSelectElement).addEventListener('change', (e: Event) => {
      const value = (e.target as HTMLSelectElement).value;
      s.exportPrecision = value === 'match' ? null : parseInt(value, 10);
    });

    (root.querySelector('#pdf-detail') as HTMLSelectElement).addEventListener('change', (e: Event) => {
      s.detail = (e.target as HTMLSelectElement).value as 'full' | 'fine' | 'standard';
    });

    (root.querySelector('#pdf-cover-sheet') as HTMLInputElement).addEventListener('change', (e: Event) => {
      s.coverSheet = (e.target as HTMLInputElement).checked;
    });
  }

  _addDocumentListeners(): void {
    // Re-entrancy guard: open() can fire while the modal is already open
    // (Ctrl+Shift+E pressed twice). Overwriting the handler fields without
    // removing the old listeners would orphan them on `document` forever —
    // and the arrow-key nudge handler is relative, so duplicates compound.
    this._removeDocumentListeners();
    this._handleMouseMove = (e: MouseEvent): void => {
      // Legend resize
      if (this._isResizing) {
        const dx = e.clientX - this._resizeStartX;
        const rect = this._svg!.getBoundingClientRect();
        const zoom = this._panZoom?.getView().zoom ?? 1;
        const vw = this._canvasWidth / zoom;
        const scale = vw / rect.width;
        const svgDx = dx * scale;
        const baseWidth = this._computeBaseWidth();
        const minWidth = baseWidth * 0.15;
        const newWidth = Math.max(minWidth, this._resizeStartWidth + svgDx);
        this._scaleFactor = newWidth / baseWidth;
        this._updateLegendFromForm();
        return;
      }

      // Legend drag (panning is the PanZoomController's job)
      if (this._isDragging) {
        const svgPt = this._screenToSvg(e.clientX, e.clientY);
        this._legendX = this._snap(svgPt.x - this._dragStartX, this._origin.x);
        this._legendY = this._snap(svgPt.y - this._dragStartY, this._origin.y);
        this._clampLegendPos();
        this._updateLegendPosition();
      }
    };

    this._handleMouseUp = (): void => {
      if (this._isDragging) {
        this._isDragging = false;
        const legendG = this._svg?.querySelector('#pathogen-legend');
        if (legendG) legendG.classList.remove('dragging');
      }
      if (this._isResizing) {
        this._isResizing = false;
      }
      // A pan released outside the preview area must still bake cleanly.
      this._panZoom?.endGesture();
    };

    this._handleKeydown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        // In the grid's colour picker, Escape shuts the picker and the dialog stays.
        if (takeEscapeForPicker(e)) return;
        e.stopPropagation();
        this.close();
        return;
      }

      // Arrow keys move legend (skip when focus is in a text field)
      const origin = e.composedPath()[0] as HTMLElement | undefined;
      const tag = origin?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const arrowMap: Record<string, [number, number]> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      const dir = arrowMap[e.key];
      if (dir && this._svg && this._showsLegend()) {
        e.preventDefault();
        const multiplier = e.shiftKey ? 10 : 1;
        const base = this._snapEnabled && this._snapSize > 0 ? this._snapSize : 1;
        const step = base * multiplier;
        this._legendX += dir[0] * step;
        this._legendY += dir[1] * step;
        this._clampLegendPos();
        this._updateLegendPosition();
      }
    };

    document.addEventListener('mousemove', this._handleMouseMove);
    document.addEventListener('mouseup', this._handleMouseUp);
    document.addEventListener('keydown', this._handleKeydown, true);
  }

  _removeDocumentListeners(): void {
    if (this._handleMouseMove) document.removeEventListener('mousemove', this._handleMouseMove);
    if (this._handleMouseUp) document.removeEventListener('mouseup', this._handleMouseUp);
    if (this._handleKeydown) document.removeEventListener('keydown', this._handleKeydown, true);
  }

  render(): void {
    this.shadowRoot!.innerHTML = `
      <style>${styles}</style>

      <div class="backdrop"></div>

      <div class="content">
        <div class="form-panel">
          <div class="form-header">
            <h2>Export</h2>
            <button class="close-btn" title="Close">&times;</button>
          </div>
          <div class="form-scroll">
          <div class="form-group">
            <label id="format-label">Format</label>
            <div class="format-toggle" role="group" aria-labelledby="format-label">
              <button type="button" class="active" data-format="svg">SVG<span class="fmt-sub">vector file</span></button>
              <button type="button" data-format="png">PNG<span class="fmt-sub">image</span></button>
              <button type="button" data-format="pdf">PDF<span class="fmt-sub">print-ready</span></button>
            </div>
          </div>
          <div class="png-settings" hidden>
            <div class="pdf-row">
              <label for="png-scale">Scale</label>
              <select id="png-scale">
                <option value="1">1&times; &mdash; artwork size</option>
                <option value="2" selected>2&times;</option>
                <option value="4">4&times;</option>
                <option value="custom">Custom width&hellip;</option>
              </select>
            </div>
            <div class="pdf-row" id="png-width-row" hidden>
              <label for="png-width">Width</label>
              <span class="unit-input"><input type="number" id="png-width" min="1" step="1"><span class="px-suffix">px</span></span>
            </div>
            <p class="size-summary" id="png-summary"></p>
            <div class="pdf-row check-row">
              <input type="checkbox" id="png-transparent">
              <label for="png-transparent">Transparent background</label>
            </div>
            <p class="pdf-note">Omits the workspace background color &mdash; for compositing over other designs.</p>
          </div>
          <div class="legend-toggle-row">
            <label for="include-legend">Include legend</label>
            <button type="button" class="switch" id="include-legend" role="switch" aria-checked="false"></button>
          </div>
          <p class="row-note" id="legend-note">Adds a title card with your name, notes, and source code. Without it, a small <em>Created in pathogen.studio</em> line marks the corner of the artwork.</p>
          <div class="legend-settings" hidden>
          <div class="form-group">
            <label for="legend-name">Name</label>
            <input type="text" id="legend-name" placeholder="Workspace name">
          </div>
          <div class="form-group">
            <label for="legend-description">Description</label>
            <textarea id="legend-description" rows="3" placeholder="Optional description"></textarea>
          </div>
          <div class="form-group">
            <label for="legend-date">Export Date</label>
            <input type="date" id="legend-date">
          </div>
          <div class="form-group">
            <label for="legend-creator">Creator</label>
            <input type="text" id="legend-creator" placeholder="Your name">
          </div>
          <div class="pdf-row check-row">
            <input type="checkbox" id="legend-highlight" checked>
            <label for="legend-highlight">Syntax highlighting</label>
          </div>
          <p class="row-note">Colors the source listing with Pathogen&rsquo;s print palette &mdash; baked into the file, so it survives PDF outlining and PNG rendering.</p>
          <div class="form-group">
            <label for="legend-code">Source Code</label>
            <textarea id="legend-code" rows="6" class="code-input" readonly></textarea>
          </div>
          </div>
          <div class="pdf-settings" hidden>
            <div class="pdf-row stacked-row">
              <label for="pdf-page-size">Page size</label>
              <select id="pdf-page-size" class="page-size-select">
                <option value="match">Match artwork &mdash; exact print size</option>
                <optgroup label="US">
                  ${PAGE_PRESETS.filter((p) => p.unit === 'in')
                    .map((p) => `<option value="${p.id}">${p.label}</option>`)
                    .join('')}
                </optgroup>
                <optgroup label="ISO">
                  ${PAGE_PRESETS.filter((p) => p.unit === 'mm')
                    .map((p) => `<option value="${p.id}">${p.label}</option>`)
                    .join('')}
                </optgroup>
                <option value="custom">Custom page&hellip;</option>
              </select>
            </div>
            <div class="pdf-row">
              <label for="pdf-unit">Units</label>
              <select id="pdf-unit" class="unit-select-wide">
                <option value="in">inches</option>
                <option value="cm">centimeters</option>
              </select>
            </div>
            <div class="pdf-row" id="pdf-orient-row" hidden>
              <label id="orient-label">Orientation</label>
              <div class="orient-toggle" role="group" aria-labelledby="orient-label">
                <button type="button" class="active" data-orient="portrait"><span class="page-icon portrait"></span>Portrait</button>
                <button type="button" data-orient="landscape"><span class="page-icon landscape"></span>Landscape</button>
              </div>
            </div>
            <div class="pdf-row size-row" id="pdf-artwork-row">
              <label id="artwork-size-label">Artwork size</label>
              <div class="size-grid">
                <span class="unit-input"><span class="dim-prefix">w</span><input type="number" id="pdf-art-w" min="0" step="0.25" aria-labelledby="artwork-size-label" aria-label="Width"><span class="unit-suffix">in</span></span>
                <button type="button" class="aspect-lock locked" id="pdf-art-lock" disabled title="Aspect ratio locked to the artwork's viewBox">${ASPECT_LOCK_ICONS}</button>
                <span class="unit-input"><span class="dim-prefix">h</span><input type="number" id="pdf-art-h" min="0" step="0.25" aria-labelledby="artwork-size-label" aria-label="Height"><span class="unit-suffix">in</span></span>
              </div>
            </div>
            <div class="pdf-row size-row" id="pdf-custom-row" hidden>
              <label id="custom-size-label">Page size</label>
              <div class="size-grid">
                <span class="unit-input"><span class="dim-prefix">w</span><input type="number" id="pdf-page-w" min="0" step="0.25" aria-labelledby="custom-size-label" aria-label="Width"><span class="unit-suffix">in</span></span>
                <button type="button" class="aspect-lock locked" id="pdf-custom-lock" role="switch" aria-checked="true" title="Keep the artwork's aspect ratio">${ASPECT_LOCK_ICONS}</button>
                <span class="unit-input"><span class="dim-prefix">h</span><input type="number" id="pdf-page-h" min="0" step="0.25" aria-labelledby="custom-size-label" aria-label="Height"><span class="unit-suffix">in</span></span>
              </div>
            </div>
            <div class="pdf-row">
              <label for="pdf-margin">Margins</label>
              <span class="unit-input"><input type="number" id="pdf-margin" min="0" step="0.125"><span class="unit-suffix">in</span></span>
            </div>
            <p class="size-summary" id="pdf-summary"></p>
            <div class="pdf-row check-row">
              <input type="checkbox" id="pdf-print-prep" checked>
              <label for="pdf-print-prep">Bleed + crop marks (0.125&Prime; / 3&nbsp;mm)</label>
            </div>
            <p class="row-note page-fill-note" id="pdf-page-fill-note" hidden><span class="fill-before"></span><span class="fill-color"><span class="fill-swatch" aria-hidden="true"></span><span class="fill-value"></span></span><span class="fill-after"></span></p>
            <div class="pdf-row">
              <label id="artwork-mode-label">Artwork</label>
              <div class="orient-toggle artwork-toggle" role="group" aria-labelledby="artwork-mode-label">
                <button type="button" data-artwork="vector" title="Exact vector geometry — best for simple artwork">Vector</button>
                <button type="button" data-artwork="raster" title="Print-resolution image — very complex artwork previews and prints reliably">Raster</button>
              </div>
            </div>
            <div class="pdf-row" id="pdf-detail-row">
              <label for="pdf-detail">Detail</label>
              <select id="pdf-detail" class="detail-select">
                <option value="full">Full &mdash; every segment</option>
                <option value="fine">Fine &mdash; below &frac12; printed dot</option>
                <option value="standard">Standard &mdash; below 1 printed dot</option>
              </select>
            </div>
            <p class="row-note" id="pdf-detail-note">Removes segments smaller than a printed dot (300 DPI) at your chosen print size. Complex artwork defaults to Standard.</p>
            <div class="pdf-row check-row">
              <input type="checkbox" id="pdf-cover-sheet">
              <label for="pdf-cover-sheet">Cover sheet &mdash; preview + print specs</label>
            </div>
            <p class="row-note">Adds a letter/A4 job-ticket page with a fast preview &mdash; page 2 is the artwork. Turn off for automated upload portals that require single-page files.</p>
            <p class="pdf-note">Text is converted to vector outlines &mdash; fonts print exactly as shown, at any print shop.</p>
          </div>
          <details class="advanced-settings">
            <summary>Advanced Export Settings</summary>
            <div class="advanced-body">
              <div class="advanced-row" id="svg-drawing-only-row">
                <label for="svg-drawing-only">Drawing only</label>
                <input type="checkbox" id="svg-drawing-only" aria-describedby="svg-drawing-only-note">
              </div>
              <p class="row-note" id="svg-drawing-only-note">For a laser cutter, a plotter or a cutting machine. With this on, the file holds the layers the preview shows and nothing else: no background, no <em>Created in pathogen.studio</em> line, no legend.</p>
              <div class="advanced-row">
                <label for="export-grid-enabled">Show Grid</label>
                <input type="checkbox" id="export-grid-enabled">
              </div>
              <p class="row-note" id="export-grid-note" hidden>Off while <strong>Drawing only</strong> is on: the grid isn&rsquo;t part of the drawing.</p>
              <div class="advanced-row">
                <label for="export-grid-color">Grid Color</label>
                <pathogen-color-input id="export-grid-color" compact no-alpha></pathogen-color-input>
              </div>
              <div class="advanced-row">
                <label for="export-precision">Precision</label>
                <select id="export-precision">
                  <option value="match" selected>Match workspace</option>
                  <option value="0">0 decimals</option>
                  <option value="1">1 decimal</option>
                  <option value="2">2 decimals</option>
                  <option value="3">3 decimals</option>
                  <option value="4">4 decimals</option>
                </select>
              </div>
              <p class="row-note">Trims coordinate decimals in this export only &mdash; smaller files, unchanged appearance. Never adds precision beyond the workspace setting.</p>
            </div>
          </details>
          <p class="export-status"></p>
          <p class="export-done" role="status"></p>
          </div>
          <div class="form-actions">
            <button class="btn cancel-btn">Cancel</button>
            <button class="btn primary download-btn">Download &#x2193;</button>
          </div>
        </div>

        <div class="preview-panel">
          <div class="preview-area"></div>
          <div class="floating-controls">
            <pathogen-zoom-pill></pathogen-zoom-pill>
            <div class="snap-chip" hidden>
              <span class="snap-label" id="snap-label">Snap</span>
              <button class="snap-toggle active" id="snap-toggle" role="switch" aria-checked="true" aria-labelledby="snap-label" title="Toggle snap to grid"></button>
              <input type="number" class="snap-size" id="legend-snap" min="1" step="1" value="10" title="Snap grid size">
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

customElements.define('export-modal', ExportModal);

export default ExportModal;
