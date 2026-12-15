// Workspace View - Code editor, preview, and compilation
// Route: /workspace/:id

import { store } from '../state/store.js';
import { defaultCode, examples } from '../utils/examples.js';

// Import all sub-components
import './code-editor-pane.js';
import './console-pane.js';
import './docs-panel.js';
import './editor-tabs.js';
import './file-tree.js';
import './inspector-panel.js';
import './export-modal.js';
import './playground-main.js';
import './svg-preview-pane.js';
import './thumbnail-crop-modal.js';
import './edit-workspace-metadata-modal.js';
import gpuGradientService from '../gpu/gradient-service.js';
import { workspaceApi } from '../services/api.js';
import { autosave, SaveStatus } from '../services/autosave.js';
import compilerWorker, {
  dataChecker,
  editorCompiler,
  fontWorker,
  programsCompiler,
} from '../services/compiler-worker.js';
import type { SvgDetailsAnswer } from '../services/compiler-worker.js';
import { dataCheckWait } from '../services/data-check.js';
import { ProgramDrawings } from '../services/program-drawings.js';
import {
  leftOutLines,
  linesHeading,
  MAX_PICKED,
  pickedFromDrop,
  readFontFile,
  sortUpload,
  svgProblem,
  textOf,
} from '../services/uploads.js';
import type { CapturedDrop, FontFileRead, LeftOut, PickedFile, Renamed } from '../services/uploads.js';
import type { ClashChoice } from './clash-prompt.js';
import { formatFontSubstitutions } from '../services/font-loader.js';
import type { FontBinaryEntry } from '../services/font-loader.js';
import { fontFileBytes, storeFontFiles, workspaceFontInput } from '../services/font-files.js';
import { fontDetailsFor } from '../services/font-details.js';
import { forgetSvgDetails, keepSvgDetails, svgDetailsFor, svgDetailsNow } from '../services/svg-details.js';
import type { FontFileViewModel } from './font-file-view.js';
import type { SvgFileViewModel } from './svg-file-view.js';
import type { TextFontSource } from '../utils/text-fonts.js';
import thumbnailService from '../services/thumbnail-service.js';
import { SnapshotController } from '../services/snapshot-controller.js';
import type { CaptureSnapshotDetail } from '../services/snapshot-controller.js';
import tabCoordinator from '../services/tab-coordinator.js';
import { getUserId } from '../services/user-id.js';
import { closeFile, lastTabStays, openFile, tabItems } from '../services/open-files.js';
import {
  filesWithoutText,
  isJustMainWorkspace,
  holdsWorkspace,
  isDataFile,
  isFontFile,
  isImportedFile,
  isSvgFile,
  isWorkspaceFile,
  MAIN_FILE,
  mainOf,
  openFileNow,
  programToShow,
  withDeferredTexts,
  withOpenFileText,
  workspaceFromAnswer,
  workspaceNow,
} from '../services/workspace-files.js';
import {
  chipAlert,
  programItems,
  programListChange,
  programNamesOf,
  programsOf,
  treeErrorDots,
} from '../services/program-list.js';
import type { FontEntry, WorkspaceAnswer, WorkspaceTexts } from '../services/workspace-files.js';
import {
  currentOpenFileModules,
  filesUsed,
  programImports,
  programModules,
  resetOpenFileModules,
  watchOpenFileModules,
} from '../services/workspace-modules.js';
import type { OpenFileModules } from '../services/workspace-modules.js';
import type { CanvasChangeDetail, CanvasSettings } from './canvas-panel.js';
import type { EditorTabs } from './editor-tabs.js';
import type { EntryCheck, FileTree } from './file-tree.js';
import type { ZeroStateAction } from './editor-zero-state.js';
// <program-chip> comes with the pan-zoom bundle, shared with VS Code's preview (src/ui/program-chip.ts).
import type { ProgramChipElement as ProgramChip } from '../../dist/pan-zoom';
import { MAIN_BADGE_TITLE } from '../utils/file-icons.js';
import { applyToWorkspace, workspaceState } from '../services/workspace-apply.js';
import {
  allPaths,
  dataFileNameParts,
  deleteSummary,
  isFolder,
  keepBothName,
  moveHint,
  moveLabel,
  pathAfterChange,
  planDelete,
  planDuplicate,
  planMove,
  planNewDataFile,
  planNewFile,
  planNewFolder,
  planRename,
  planSetMain,
  planUpload,
  renameHint,
  uploadedPaths,
} from '../services/workspace-edits.js';
import type { Change, FileContent, Planned, UploadEntry } from '../services/workspace-edits.js';
import './shared/confirm-dialog.js';
import type { ConfirmDialog } from './shared/confirm-dialog.js';
import './shared/new-data-file-dialog.js';
import type { NewDataFileDialog } from './shared/new-data-file-dialog.js';
import { deleteQuestion } from '../utils/delete-question.js';
import type { NewEntryKind } from '../utils/file-tree-rows.js';
import { parseWorkspaceSlugId } from '../utils/router.js';
import { applyURLState, loadFromURL } from '../utils/url-state.js';
import { createCompileTicker } from '../utils/compile-ticker.js';
import { collectLayerNames, pruneVisibility } from '../utils/layer-visibility.js';
import { installPerfObservers, perfSpan, perfSpanAsync } from '../utils/perf-marks.js';
import { drawingSvgMarkup } from '../utils/preview-fit.js';
import { NO_PROGRAM_EXPORT } from '../utils/no-programs.js';
import { focusFilesToggle, isNarrow } from '../utils/narrow.js';
import type { FitCanvas } from '../utils/preview-fit.js';
import { computeDefaultExportSvgBytes } from '../utils/svg-export-size.js';
import { ensureChromeFontRules, getChromeFontRulesIfReady } from '../utils/export-fonts.js';
import { updateWorkspaceSlugUrl } from '../utils/workspace-slug-url.js';
import { importWarningRows, NO_WARNINGS, warningMarks } from '../utils/warning-marks.js';
import type { CompileWarnings } from '../utils/warning-marks.js';
import type { ErrorPosition } from '../utils/cm-error-highlight.js';
import './shared/error-panel.js';
import type { ErrorPanel, ErrorPanelSection } from './shared/error-panel.js';
import type { SaveRefusal } from '../services/save-limits.js';
import { errorMarks, errorText, readDiagnostics, readMessage } from '../services/error-place.js';
import type { DiagnosticLike, ErrorReading } from '../services/error-place.js';
import type { CaptureContext } from '../utils/debug-capture.js';
import type { ToastDetail } from './shared/app-toast.js';
import type { CompileResult } from '../types/compiler.js';
import type { RenderedFiles } from '../types/store.js';

/** How long a toast with Undo stays: long enough to read the files it names and reach for Undo. */
const UNDO_TOAST_MS = 9000;

export class WorkspaceView extends HTMLElement {
  private _debounceTimer: ReturnType<typeof setTimeout> | null = null;

  // How long the last compile took to come back, worked or failed: the wait after a data edit follows it.
  private _lastCompileMs = 0;

  // Once-a-second clock behind the "Compiling... MM:SS" chip. Started at each
  // compile start, stopped when status leaves 'compiling'.
  private _compileTicker = createCompileTicker();

  private _fileHandle: FileSystemFileHandle | null = null;

  private _initialized = false;

  // Monotonic stamp for initialize() calls — see the generation check there.
  private _initGeneration = 0;

  private _routeUnsubscribe: (() => void) | null = null;
  private _unwatchModules: (() => void) | null = null;

  // The editor's tabs: the store subscription that redraws them, the
  // debounce for the open file's icon while typing, and each file's last
  // `module;` reading by its text (isModuleSource parses the whole file).
  private _tabsUnsubscribe: (() => void) | null = null;

  private _fontViewUnsubscribe: (() => void) | null = null;

  /** The font view's file (path and hash), and what it shows: bytes and details are added as they come. */
  private _fontViewKey: string | null = null;

  private _fontViewModel: FontFileViewModel | null = null;

  private _svgViewUnsubscribe: (() => void) | null = null;

  /** The SVG view's file (its path and text): its details are added as the worker answers. */
  private _svgViewFor: SvgFileViewModel | null = null;

  // The file tree's store subscription (2d, step 4a). The debounce below
  // redraws the tree with the tabs, so its icon follows `module;` too.
  private _treeUnsubscribe: (() => void) | null = null;

  private _tabsTimer: ReturnType<typeof setTimeout> | null = null;

  private _libraryReadings = new Map<string, { text: string; library: boolean }>();

  // Feeds the inspector's Canvas section (Background, Grid, Precision) from the store.
  private _canvasUnsubscribe: (() => void) | null = null;

  // A question the workspace asked (Delete…), withdrawn if the view goes while it's open.
  private _openDialog: ConfirmDialog | NewDataFileDialog | null = null;

  // Each file's hash for the thumbnail's change check, by its text (_contentHash).
  private _fileHashes = new Map<string, { text: string; hash: string }>();

  // Counts the changes to the workspace's files and folders (add, delete,
  // rename, move; not typing), so a toast's Undo knows whether its change is
  // still the last one.
  private _structureVersion = 0;

  // Withdraws the toast whose Undo is on offer: the next change to the files
  // and folders, another workspace, or the view going.
  private _undoToast: AbortController | null = null;

  // The program chip (2d, step 5a): its store subscription; the files typed
  // in since pathogen.json's list was last checked for `module;`; and the
  // program whose drawing the preview holds, since the thumbnail is the main's.
  private _programsUnsubscribe: (() => void) | null = null;

  private _editedSinceList = new Set<string>();

  private _renderedProgram: string | null = null;

  /**
   * The shown program's last failure, read (2d, step 7): the error panel
   * shows it, and each file the editor opens gets its own marks from it.
   * Null after a compile that worked.
   */
  private _failure: { program: string; readings: ErrorReading[] } | null = null;

  /** A plain message in the panel (a workspace that didn't load), until a compile replaces it. */
  private _panelMessage: string | null = null;

  /** Keeps the error panel over the editor as the editor's size changes (step 7). */
  private _panelPlacer: ResizeObserver | null = null;

  // Every program in the chip's list, drawn small (2d, step 5b): the programs
  // not shown compile in the background on their own worker; the program
  // shown takes its row from the editor's compile (updatePreview).
  // _programsToDraw's list, kept between keystrokes; null to read it again.
  private _programsToDrawCache: string[] | null = null;

  private readonly _drawings = new ProgramDrawings({
    workspace: () => workspaceNow(),
    programs: () => this._programsToDraw(),
    shown: () => programToShow(workspaceNow(), store.get('shownProgram') as string | null),
    busy: () => store.get('compilationStatus') === 'compiling',
    listOpen: () => this.programChip?.isOpen ?? false,
    background: () => (store.get('background') as string | null) || '#f5f5f5',
    graph: async (program, workspace) => {
      // Walked without reading a data file (phase 3b step 6): a mistake inside
      // one is the compile's, and the file is among those used either way.
      const graph = await programImports(program, workspace);
      if (!graph) return null;
      // Data files too (docs/data-import.md): editing one redraws its programs.
      return { files: filesUsed(graph), complete: graph.loadErrors.length === 0 };
    },
    compile: async (program, workspace) =>
      (await programsCompiler.compile(workspace.texts.get(program) ?? '', 0, undefined, {
        workspace: {
          files: workspace.texts,
          folders: workspace.folders,
          entry: program,
          label: (store.get('workspaceName') as string | null) ?? 'this workspace',
          // The workspace's font files (note 109): the program list draws with them too.
          ...workspaceFontInput(store.get('workspaceId') as string | null, workspace.fonts),
        },
      })) as CompileResult,
    cancel: () => {
      programsCompiler.cancelInFlight('superseded');
    },
    generate: (drawing) =>
      window.PathogenLang.generateSvg(drawing as unknown as Parameters<Window['PathogenLang']['generateSvg']>[0]),
    url: (svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })),
    revoke: (url) => URL.revokeObjectURL(url),
    changed: () => this._refreshPrograms(),
  });

  // What the last compile left to mark in the editor, so a file shown after
  // it gets its marks without a recompile (only the chip changes what the
  // preview shows). Null before the first compile of a workspace.
  // `program` is the program that compile was of: the chip may show another
  // by the time a file is opened, whose own compile hasn't come back.
  private _lastOutcome:
    { ok: true; warnings: CompileWarnings; program: string } | { ok: false; message: string } | null = null;

  private _loadingWorkspace = false;

  private _currentWorkspaceId: string | null | undefined = undefined;

  // Document-level event handlers (stored for cleanup)
  private _handleCopyCode: (() => void) | null = null;

  private _handleCopySvg: (() => void) | null = null;

  private _handleFormatDocument: (() => void) | null = null;

  private _handleToggleConsole: (() => void) | null = null;

  private _handleToggleInspector: (() => void) | null = null;

  private _handleKeydown: ((e: KeyboardEvent) => void) | null = null;

  private _handleOpenExport: (() => void) | null = null;

  private _handleRefreshPreview: (() => void) | null = null;

  private _handleCancelCompile: (() => void) | null = null;

  private _handleSetThumbnail: (() => void) | null = null;

  private _handleRenameWorkspace: (() => void) | null = null;

  private _handleCopyDebugInfo: (() => Promise<void>) | null = null;

  private _handleThumbnailAutoGenerate: ((e: Event) => void) | null = null;

  private _handleBeforeUnload: ((e: BeforeUnloadEvent) => void) | null = null;

  private _handleVisibilityChange: (() => void) | null = null;

  private _handleEditorBlur: (() => void) | null = null;

  private _handleWorkspaceConflict: ((e: Event) => void) | null = null;

  private _handleFullscreenChange: ((e: Event) => void) | null = null;

  // Snapshots (docs/snapshots.md): capture popover + flow, and the two
  // document events the Snapshot buttons dispatch.
  private _snapshots = new SnapshotController({
    getPreview: () => this.previewPane?.preview ?? null,
    getPreviewFonts: () => this.previewPane?.renderedFontBinaries ?? [],
    exitFullscreen: () => (this.previewPane as unknown as { exitFullscreen?: () => void })?.exitFullscreen?.(),
    openExport: () => this._handleOpenExport?.(),
  });

  private _handleCaptureSnapshot: ((e: Event) => void) | null = null;

  private _handleOpenSnapshots: (() => void) | null = null;

  private _multiTabUnsubscribe: (() => void) | null = null;
  private _fontWarningsUnsubscribe: (() => void) | null = null;

  private _saveRefusalUnsubscribe: (() => void) | null = null;
  private _dismissedFontWarnings = '';

  private _inspectorDataUnsubscribe: (() => void) | null = null;
  private _inspectorOpenUnsubscribe: (() => void) | null = null;

  private _inspectorSyncScheduled = false;

  private _handleLayerVisibilityChange: ((e: Event) => void) | null = null;

  private _handleDefsVisibilityChange: ((e: Event) => void) | null = null;

  private _isPreviewFullscreen = false;

  // Export-size estimate (breadcrumb): pending idle-callback bookkeeping
  private _sizeIdleId: number | null = null;

  private _sizeUsesTimeout = false;

  private _sizeRetryCount = 0;

  private _sizeTriggerUnsubscribe: (() => void) | null = null;

  // False until the current workspace's first successful render. Guards the
  // async continuations (idle callback, font-fetch .then) against computing a
  // size from a half-torn-down preview right after a workspace switch —
  // previewPane.clear() empties the SVG but keeps the element truthy, so the
  // !preview guard alone can't catch it.
  private _sizeArmed = false;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    this.render();
    this.setupEventListeners();
    installPerfObservers();

    // Initialize WebGPU gradient service (async, non-blocking)
    gpuGradientService.init();

    // Subscribe to route changes to initialize when becoming active
    this._routeUnsubscribe = store.subscribe(['currentView', 'routeParams'], () => {
      this.handleRouteChange();
    });

    // The open file's import graph for the language services and for
    // placing errors, kept current as the workspace changes.
    this._unwatchModules = watchOpenFileModules();

    // Files dragged from the computer go to the tree only (step 6a). Anywhere
    // else, the browser would open the file in place of the playground, and
    // the editor would paste its text.
    document.addEventListener('dragover', this._onStrayDrop, true);
    document.addEventListener('drop', this._onStrayDrop, true);

    // The error panel sits over the editor, not the file tree (mockup v6
    // screen E), wherever the editor is: Files on or off, the window resized,
    // the divider moved (2d, step 7).
    if (typeof ResizeObserver !== 'undefined') {
      this._panelPlacer?.disconnect();
      this._panelPlacer = new ResizeObserver(() => this._placeErrorPanel());
      this._panelPlacer.observe(this.editorPane);
      // The editor can move without changing size: the file tree takes its width a
      // moment after a workspace loads, and the preview gives up the room. A panel
      // shown before that stayed where the editor had been, over the tree
      // (modules-articles friction log, entry 12).
      const tree = this.shadowRoot!.querySelector('file-tree');
      if (tree) this._panelPlacer.observe(tree);
    }

    // Check if we should initialize immediately (if already on workspace route)
    this.handleRouteChange();
  }

  /**
   * Put the error panel over the editor's foot: 12 px in from its sides and
   * its bottom, wherever the editor is (below 800 px the panes stack, and the
   * editor isn't at the bottom). Again each time the panel shows.
   */
  private _placeErrorPanel(): void {
    const panel = this.errorPanel;
    const editor = this.editorPane;
    if (!panel || !editor) return;
    const at = editor.getBoundingClientRect();
    const within = (panel.offsetParent ?? this).getBoundingClientRect();
    if (at.width === 0) {
      panel.style.left = '';
      panel.style.width = '';
      panel.style.bottom = '';
      return;
    }
    panel.style.left = `${at.left - within.left + 12}px`;
    panel.style.width = `${Math.max(240, at.width - 24)}px`;
    panel.style.bottom = `${within.bottom - at.bottom + 12}px`;
  }

  /** A file dragged or dropped anywhere but the file tree: nothing happens (see connectedCallback). Only while a workspace shows. */
  private readonly _onStrayDrop = (e: DragEvent): void => {
    if (store.get('currentView') !== 'workspace') return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
    if (e.composedPath().some((node) => node instanceof HTMLElement && node.localName === 'file-tree')) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragover') e.dataTransfer.dropEffect = 'none';
  };

  disconnectedCallback(): void {
    document.removeEventListener('dragover', this._onStrayDrop, true);
    document.removeEventListener('drop', this._onStrayDrop, true);
    this._panelPlacer?.disconnect();
    this._panelPlacer = null;
    if (this._routeUnsubscribe) {
      this._routeUnsubscribe();
    }
    this._unwatchModules?.();
    this._unwatchModules = null;
    // Flush pending saves before leaving
    autosave.flush();
    // Close tab coordinator
    tabCoordinator.close();
    // Clean up event listeners
    this.cleanupEventListeners();
    // Stop the compile clock, then terminate both compiler workers (the
    // editor's own and the shared one other views use)
    this._compileTicker.stop();
    this._drawings.reset();
    editorCompiler.terminate();
    programsCompiler.terminate();
    compilerWorker.terminateWorker();
    // Release GPU texture cache
    gpuGradientService.clearCache();
  }

  handleRouteChange(): void {
    const currentView = store.get('currentView') as string;
    const routeParams = (store.get('routeParams') || {}) as Record<string, string>;
    const isActive = currentView === 'workspace';

    // Parse workspace ID from slugId (format: slug--id or just id)
    const { id: workspaceId } = parseWorkspaceSlugId(routeParams.slugId);

    if (isActive) {
      // Check if we need to load a different workspace
      if (!this._initialized || this._currentWorkspaceId !== workspaceId) {
        const isSwitch = this._initialized && this._currentWorkspaceId !== workspaceId;
        // The old workspace's id is overwritten on the next line — capture it
        // for the thumbnail refresh below.
        const previousWorkspaceId = this._currentWorkspaceId;
        this._currentWorkspaceId = workspaceId;
        if (isSwitch) {
          // In-app workspace→workspace switch: persist the previous
          // workspace's pending edits NOW, while autosave is still bound to
          // it. flush() captures the workspace id and pending code
          // synchronously before its first await, so firing-and-forgetting
          // ahead of initialize() is safe — initialize() awaits the flush
          // before touching autosave state. (If the flush's network save
          // fails, the pending edit is dropped — same preexisting behavior
          // as leaving the workspace view.) A `module;` typed in the last
          // moment changes pathogen.json's list first, so the flush sends it.
          this._followProgramList();
          autosave.flush();
          // Refresh the outgoing workspace's thumbnail if its content
          // changed this visit. Must be called synchronously here:
          // generateIfDirty serializes BOTH raster sources (square crop +
          // hero) before its first await, so the capture happens while the
          // preview still shows the old workspace — initialize() empties the
          // singleton preview node in place shortly after.
          this._generateThumbnailFor(previousWorkspaceId);
          // loadWorkspace() only re-arms auto-generation when the incoming
          // workspace is owned — clear the outgoing workspace's idle timer
          // and tracking explicitly so no stale state lingers otherwise.
          thumbnailService.stopAutoGeneration();
        }
        // This element is a reused singleton — clear the previous workspace's
        // font warnings and dismissal memory so a stale banner can't show for
        // (or stay suppressed in) the newly opened workspace.
        this._dismissedFontWarnings = '';
        store.set('fontWarnings', []);
        this.waitForLibrary();
      }
    } else {
      // Flush pending saves when leaving workspace view
      if (this._initialized) {
        // Capture BEFORE flush(): its async teardown clears this state. Only
        // a visit that actually armed autosave needs a forced re-initialize
        // on return (see below) — `?state=` scratch visits and non-owned
        // workspaces never arm it, and re-initializing those on return would
        // discard the user's in-memory edits (the `?state=` branch re-decodes
        // the URL's original code).
        const hadArmedAutosave = autosave.isEnabled && autosave.workspaceId === this._currentWorkspaceId;
        this._followProgramList();
        autosave.flush();
        tabCoordinator.close();
        store.set('multiTabWarning', false);
        store.set('fontWarnings', []);

        // Generate thumbnail if content changed since last thumbnail
        this._generateThumbnailFor(this._currentWorkspaceId);
        thumbnailService.stopAutoGeneration();

        // Leaving tears down per-visit services (autosave stopped by the
        // flush, tab coordinator closed, thumbnail auto-gen stopped), so a
        // return — even to the SAME workspace — must run initialize() again
        // to re-arm them. Without this, coming back skipped initialize()
        // via the same-id guard above and autosave stayed disarmed for the
        // rest of the session: every edit after returning was silently
        // never saved. Re-initializing also re-fetches the workspace, so a
        // return picks up changes saved from another tab at a fresh rev.
        if (hadArmedAutosave) {
          this._initialized = false;
        }
      }
    }
  }

  /**
   * Regenerate a workspace's thumbnail if its content changed this visit,
   * and notify listeners (landing-view cards) on success. Owned workspaces
   * only: for non-owned workspaces, `?state=` scratch docs, and the 404
   * fallback the upload would just 403/404 and surface a spurious
   * "Thumbnail not updated" error toast. At every call site the store still
   * holds the target workspace's `workspaceOwnerId` (initialize() resets it
   * later), so the guard reads current state.
   */
  private _generateThumbnailFor(wsId: string | null | undefined): void {
    if (!wsId) return;
    if (store.get('workspaceOwnerId') !== getUserId()) return;
    // The thumbnail is the main's drawing (note 38). With another program in
    // the preview, or no program to draw, it waits. In this visit, the main
    // back in the preview asks again (updatePreview: retryWhenIdle). Leaving
    // the workspace while it waits drops it: the next edit with the main
    // shown makes it due again.
    const { main, mainIsLibrary } = this._mainNow();
    if (this._thumbnailWait(main, mainIsLibrary) !== null) return;
    thumbnailService
      .generateIfDirty(
        wsId,
        () => this.previewPane?.preview ?? null,
        store.getAll(),
        () => this.previewPane?.renderedFontBinaries ?? [],
      )
      .then((result: unknown) => {
        if (result) {
          document.dispatchEvent(
            new CustomEvent('thumbnail-updated', {
              bubbles: true,
              composed: true,
              detail: { workspaceId: wsId },
            }),
          );
        }
      });
  }

  get editorPane(): HTMLElement & {
    code: string;
    revealPosition: (line: number, column?: number) => void;
    resetFiles: (path: string | null, text: string) => void;
    showFile: (path: string, text: string) => void;
    showNone: () => void;
    showFont: (path: string) => void;
    fontView: FontFileViewModel | null;
    svgView: SvgFileViewModel | null;
    zeroState: { main: string | null; noFiles: boolean; onlyLibraries: boolean; filesHidden: boolean };
    forgetFiles: (paths: string[]) => void;
    refreshShown: (text: string) => void;
    renameFiles: (moves: { from: string; to: string }[]) => void;
    replaceFiles: (files: { path: string; text: string }[]) => void;
    editFile: (
      path: string,
      edits: { from: number; to: number; insert: string }[],
      before: string,
      after: string,
    ) => void;
    focusEditor: () => void;
    replaceDocument: (text: string) => void;
    highlightError: (line: number, col: number) => void;
    highlightErrors: (errors: { line: number; column: number }[]) => void;
    highlightWarnings: (warnings: ErrorPosition[]) => void;
    clearError: () => void;
  } {
    return this.shadowRoot!.querySelector('code-editor-pane') as any;
  }

  get editorTabs(): EditorTabs | null {
    return this.shadowRoot!.querySelector<EditorTabs>('editor-tabs');
  }

  get fileTree(): FileTree | null {
    return this.shadowRoot!.querySelector<FileTree>('file-tree');
  }

  get programChip(): ProgramChip | null {
    return this.shadowRoot!.querySelector<ProgramChip>('program-chip');
  }

  get previewPane(): HTMLElement & {
    clear: () => void;
    showLoading: () => void;
    hideLoading: () => void;
    setStale: (stale: boolean) => void;
    updateSvgStyles: () => void;
    setLayersWithTiming: (layers: unknown[], options: unknown) => number;
    setPathDataWithTiming: (path: string) => number;
    preview: SVGSVGElement | null;
    renderedFontBinaries: readonly FontBinaryEntry[];
    drawingCanvas: () => FitCanvas;
  } {
    return this.shadowRoot!.querySelector('svg-preview-pane') as any;
  }

  get consolePane(): HTMLElement & {
    open: () => void;
    toggle: () => void;
    logs: unknown[];
    program: string | null;
  } {
    return this.shadowRoot!.querySelector('console-pane') as any;
  }

  get docsPanel(): HTMLElement & { open: () => void; close: () => void } {
    return this.shadowRoot!.querySelector('docs-panel') as any;
  }

  get inspectorPanel(): HTMLElement & {
    setData: (data: Record<string, unknown>) => void;
    open: boolean;
    canvasSettings: CanvasSettings;
  } {
    return this.shadowRoot!.querySelector('inspector-panel') as HTMLElement & {
      setData: (data: Record<string, unknown>) => void;
      open: boolean;
      canvasSettings: CanvasSettings;
    };
  }

  /** The workspace's Background, Grid and Precision: what the Canvas section shows and the preferences save. */
  private _canvasSettings(): CanvasSettings {
    return {
      background: store.get('background') as string,
      gridEnabled: store.get('gridEnabled') as boolean,
      gridColor: store.get('gridColor') as string,
      gridSize: store.get('gridSize') as number,
      toFixed: store.get('toFixed') as number | null,
    };
  }

  get errorPanel(): ErrorPanel {
    return this.shadowRoot!.querySelector('error-panel') as ErrorPanel;
  }

  get exportModal(): HTMLElement & {
    open: (svgElement: SVGElement, state: unknown, fonts?: TextFontSource) => void;
  } {
    return this.shadowRoot!.querySelector('export-modal') as any;
  }

  get thumbnailCropModal(): HTMLElement & {
    open: (svgElement: SVGElement, state: unknown, opts?: { fonts?: TextFontSource }) => void;
  } {
    return this.shadowRoot!.querySelector('thumbnail-crop-modal') as any;
  }

  get editMetadataModal(): HTMLElement & { open: (opts: { name: string | null; description: string | null }) => void } {
    return this.shadowRoot!.querySelector('edit-workspace-metadata-modal') as any;
  }

  waitForLibrary(maxWait = 5000): void {
    const start = Date.now();
    const check = (): void => {
      if ((window as any).PathogenLang) {
        this.initialize();
      } else if (Date.now() - start < maxWait) {
        setTimeout(check, 50);
      } else {
        this.showMessage('Failed to load pathogen-lang library');
      }
    };
    check();
  }

  async initialize(): Promise<void> {
    this._initialized = true;
    // Generation stamp: distinguishes THIS call from any initialize() that
    // starts while we're suspended below — including one for the SAME
    // workspace id (leave/return oscillation), which the route-identity
    // check alone can't tell apart.
    const generation = ++this._initGeneration;
    // Capture the route identity BEFORE any await: if another navigation
    // lands while we wait on the flush below, this call is superseded and
    // must bail rather than resume against the newer route's params.
    const routeParams = (store.get('routeParams') || {}) as Record<string, string>;
    const routeQuery = (store.get('routeQuery') || {}) as Record<string, string>;
    // Parse workspace ID from slugId (format: slug--id or just id)
    const { id: workspaceId } = parseWorkspaceSlugId(routeParams.slugId);

    // Let any in-flight flush of the PREVIOUS workspace finish before its
    // autosave state is torn down (stop() during a flush would drop the
    // pending save), then disarm autosave unconditionally. The stop() is the
    // backstop for every branch below that never calls autosave.init() —
    // `?state=` links, non-owned workspaces, and the 404/defaultCode
    // fallback — so no stale debounce/keepalive save can ever write this
    // route's code into the previous workspace.
    await autosave.awaitPendingFlush();
    autosave.stop();

    // A newer initialize() started while we awaited (rapid switching or a
    // leave/return oscillation): it owns the store from here — resuming
    // would reset it underneath the winner.
    if (generation !== this._initGeneration) {
      return;
    }
    // The user left the workspace view (or the route moved on) while we
    // awaited, and no newer initialize() has run. Mark the view
    // uninitialized so the next return re-runs the full path instead of
    // resuming a half-loaded visit with autosave disarmed.
    if ((store.get('currentView') as string) !== 'workspace' || this._currentWorkspaceId !== workspaceId) {
      this._initialized = false;
      return;
    }

    this.previewPane.clear();
    this.previewPane.showLoading();
    this._snapshots.resetForWorkspace();
    // The preview holds no program's drawing now, and the chip's list is the last workspace's.
    this._renderedProgram = null;
    this._editedSinceList.clear();
    this.programChip?.close();
    // Its programs' drawings too: a compile in flight is stopped, and the miniatures released.
    // (An upload waiting on the reset's session, or on its question, adds nothing.)
    this._programsToDrawCache = null;
    this._drawings.reset();
    this.fileTree?.cancelAsk();
    // The last workspace's errors and messages are its own (step 7), its red dots too.
    this._failure = null;
    this._panelMessage = null;
    this.errorPanel?.hide();
    if (this.fileTree) this.fileTree.errors = new Map();

    // With no file open, the editor shows the previous workspace's zero-state.
    const wasNone = openFileNow() === null;
    // Reset workspace state
    store.update({
      workspaceId: null,
      workspaceName: null,
      workspaceDescription: null,
      workspaceIsPublic: false,
      workspacePublicationState: 'unpublished',
      workspaceRereviewPending: false,
      workspaceOwnerId: null,
      workspaceUpdatedAt: null,
      workspaceManualThumbnailAt: null,
      saveStatus: SaveStatus.IDLE,
      saveError: null,
      // The size belongs to the previous workspace's compile output
      exportSvgBytes: null,
      // Snapshot state belongs to the previous workspace too.
      renderedCode: null,
      renderedFiles: null,
      snapshotCount: null,
      recentSnapshots: [],
      // So do its files: a scratch link or a new workspace is just its `code`
      // (services/workspace-files.ts), and a loaded workspace sets its own.
      workspaceFiles: {},
      workspaceFonts: {},
      workspaceFolders: [],
      workspaceEntryPoints: [],
      openFile: MAIN_FILE,
      openFiles: [MAIN_FILE],
      shownProgram: null,
      // "No programs" was the last workspace's (step 9a): this one says its own after its first compile.
      noPrograms: false,
      ...(store.get('compilationStatus') === 'no-programs' ? { compilationStatus: 'idle' } : {}),
    });
    // The pane follows the store's main.pathogen while the load is out, as it
    // does with a file open: not the old zero-state, whose Open button would
    // name a main this workspace hasn't got (2d, step 4d).
    if (wasNone) this.editorPane.resetFiles(MAIN_FILE, '');
    this._lastOutcome = null;
    this._libraryReadings.clear();
    this._fileHashes.clear();
    this._withdrawUndo();
    resetOpenFileModules();
    // Another workspace's SVG files: its paths are its own.
    forgetSvgDetails();
    // The last workspace's compiles don't set this one's pace.
    this._lastCompileMs = 0;
    // Disarm pending size computes until this workspace's first successful
    // compile — see _sizeArmed.
    this._sizeArmed = false;

    // Check for URL state (backward compatibility for shareable links)
    if (routeQuery.state) {
      const urlState = loadFromURL();
      const initialCode = applyURLState(urlState, store) || defaultCode;
      this.editorPane.resetFiles(MAIN_FILE, initialCode);
      store.set('code', initialCode);
      this.offerLegacyStyleOpenerMigration(initialCode);
      // Don't initialize autosave for URL-state workspaces (they're not persisted)
    }
    // Load workspace from API if ID is provided and not 'new'
    else if (workspaceId && workspaceId !== 'new') {
      await this.loadWorkspace(workspaceId);
    }
    // New workspace
    else {
      // Use default code for new workspaces
      const preferences = store.get('preferences') as {
        background: string;
        gridEnabled: boolean;
        gridColor: string;
        gridSize: number;
        toFixed: number | null;
      } | null;
      this.editorPane.resetFiles(MAIN_FILE, defaultCode);
      store.update({
        code: defaultCode,
        currentFileName: null,
      });
      // Apply user preferences to SVG styles (width/height now come from compile result)
      if (preferences) {
        (store as any).update({
          background: preferences.background,
          gridEnabled: preferences.gridEnabled,
          gridColor: preferences.gridColor,
          gridSize: preferences.gridSize,
          toFixed: preferences.toFixed ?? null,
        });
      }
    }

    // Initialize panes based on store state
    if (store.get('consoleOpen') as boolean) {
      this.consolePane.open();
    }

    // Initial compilation
    this.updatePreview();
  }

  updateUrlWithSlug(id: string, slug: string | null): void {
    updateWorkspaceSlugUrl(id, slug);
  }

  async loadWorkspace(id: string): Promise<void> {
    if (this._loadingWorkspace) return;
    this._loadingWorkspace = true;

    try {
      // Data files past the load's budget come by hash (docs/data-import.md):
      // read before anything opens, so a save never drops one.
      const answer = (await workspaceApi.get(id)) as WorkspaceAnswer;
      const workspace = (await withDeferredTexts(answer, async (sha256) => workspaceApi.fileText(id, sha256))) as any;
      const userId = getUserId();
      // Every file's text (or, from a server before phase 2, the one `code`),
      // and the file the editor opens: the main.
      const files = workspaceFromAnswer(workspace);
      // A workspace with no files opens on the editor's zero-state (step 4d).
      const openCode = files.openFile === null ? '' : (files.workspaceFiles[files.openFile] ?? '');
      // The files are replaced whole (a switch, or a reload of this one): no Undo applies to them.
      this._structureVersion += 1;
      this._withdrawUndo();

      // Update store with workspace data
      store.update({
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        workspaceDescription: workspace.description,
        workspaceIsPublic: workspace.isPublic,
        workspacePublicationState: workspace.publicationState || 'unpublished',
        workspaceRereviewPending: Boolean(workspace.rereviewPending),
        workspaceOwnerId: workspace.userId,
        workspaceUpdatedAt: workspace.updatedAt,
        workspaceManualThumbnailAt: workspace.manualThumbnailAt ?? null,
        // Present for the owner only (null when unknown / D1 unavailable).
        snapshotCount: typeof workspace.snapshotCount === 'number' ? workspace.snapshotCount : null,
        code: openCode,
        ...files,
        // A refused save was the last workspace's.
        saveRefusal: null,
        openFiles: files.openFile === null ? [] : [files.openFile],
        shownProgram: null,
        currentFileName: workspace.name,
      });

      // Apply workspace preferences to SVG styles (width/height come from compile result)
      if (workspace.preferences) {
        const prefs = workspace.preferences;
        store.update({
          background: prefs.background ?? (store.get('background') as string),
          gridEnabled: prefs.gridEnabled ?? (store.get('gridEnabled') as boolean),
          gridColor: prefs.gridColor ?? (store.get('gridColor') as string),
          gridSize: prefs.gridSize ?? (store.get('gridSize') as number),
          toFixed: prefs.toFixed ?? (store.get('toFixed') as number | null),
        });
      }

      // The editor starts over with the file it opens on: no other file's
      // state, and no undo history, from the workspace before.
      this.editorPane.resetFiles(files.openFile, openCode);
      // Pathogen's old `${` opener only; a data file's or an SVG file's text is never read as Pathogen.
      if (files.openFile === null || !isImportedFile(files.openFile)) this.offerLegacyStyleOpenerMigration(openCode);

      // Update URL with slug if not already present
      this.updateUrlWithSlug(workspace.id, workspace.slug);

      // A file this playground can't hold (neither a text nor a font file by
      // its hash, see filesWithoutText) would be left out of every save, so
      // the workspace isn't saved at all, and says why.
      const withoutText = filesWithoutText(workspace);
      if (withoutText.length > 0) {
        this.showMessage(
          `This workspace holds files this version of Pathogen Studio can't edit (${withoutText.join(', ')}), ` +
            'so changes here aren’t saved. Reload the page to get the latest version.',
        );
      }

      // Initialize autosave if user owns this workspace
      if (workspace.userId === userId && withoutText.length === 0) {
        // What the server holds: each text's hash and text, so a save sends
        // unchanged files by hash, and whether it's just main.pathogen (a
        // font file makes it more). Font files always go by hash, from the
        // workspace's own fonts.
        const shas: Record<string, string> = {};
        for (const [path, file] of Object.entries((workspace.files ?? {}) as Record<string, { sha256?: string }>)) {
          if (typeof file.sha256 === 'string' && path in files.workspaceFiles) shas[path] = file.sha256;
        }
        const justMain = isJustMainWorkspace({
          texts: new Map(Object.entries(files.workspaceFiles)),
          fonts: new Map(Object.entries(files.workspaceFonts)),
          folders: files.workspaceFolders,
          entryPoints: files.workspaceEntryPoints,
        });
        autosave.init(workspace.id, workspace.contentHash, workspace.rev ?? 0, {
          shas,
          texts: files.workspaceFiles,
          justMain,
        });

        // Start thumbnail auto-generation tracking
        thumbnailService.startAutoGeneration(workspace.id);
        thumbnailService.setThumbnailContentHash(workspace.thumbnailContentHash || null);

        // Store initial preferences state for change detection
        autosave.setInitialPreferences({
          background: store.get('background') as string,
          gridEnabled: store.get('gridEnabled') as boolean,
          gridColor: store.get('gridColor') as string,
          gridSize: store.get('gridSize') as number,
          toFixed: store.get('toFixed') as number | null,
        });

        // Detect same workspace open in another tab
        tabCoordinator.open(workspace.id);
      }
    } catch (err: any) {
      console.error('Failed to load workspace:', err);
      if (err.status === 404) {
        this.showMessage('Workspace not found');
      } else if (err.status === 403) {
        this.showMessage('You do not have access to this workspace');
      } else {
        this.showMessage(`Failed to load workspace: ${err.message}`);
      }

      // Fall back to default code
      this.editorPane.resetFiles(MAIN_FILE, defaultCode);
      store.set('code', defaultCode);
    } finally {
      this._loadingWorkspace = false;
    }
  }

  setupEventListeners(): void {
    // Dismiss multi-tab warning
    this.shadowRoot!.querySelector('#dismiss-multi-tab')?.addEventListener('click', () => {
      store.set('multiTabWarning', false);
    });

    // Dismiss font-substitution warning — remembered per message set, so the
    // banner stays hidden across keystroke recompiles but re-appears when the
    // substitutions change.
    this.shadowRoot!.querySelector('#dismiss-font-warning')?.addEventListener('click', () => {
      this._dismissedFontWarnings = (store.get('fontWarnings') as string[]).join('\n');
      this._updateFontWarningBanner();
    });

    // The editor has loaded: the last failure's marks, in the file it shows.
    this.shadowRoot!.addEventListener('editor-ready', () => this._markOpenFile());

    // Code changes from editor. The editor has written the open file's text
    // to the store (`code`) before it fires this.
    this.shadowRoot!.addEventListener('code-change', () => {
      this.debouncedUpdate();

      // Trigger autosave: the workspace as it now stands, every file in it.
      const workspace = workspaceNow();
      autosave.onChange(workspace);

      // Track content change for thumbnail auto-generation
      thumbnailService.onContentChanged(this._contentHash(workspace));

      // The open file's icon follows `module;` as it's typed, and so does
      // pathogen.json's list of programs (step 5a).
      const open = openFileNow();
      if (isWorkspaceFile(open)) this._editedSinceList.add(open);
      this._scheduleTabsRefresh();
      // The programs that use the file spin now, and redraw once the typing stops (step 5b).
      this._drawings.edited();
    });

    // The editor's tabs (services/open-files.ts). Only the program chip
    // changes what the preview shows (docs/workspace-files.md), so showing
    // another file doesn't recompile: its marks come from the last compile.
    this.shadowRoot!.addEventListener('tab-select', (e: Event) => {
      const { path, focusEditor } = (e as CustomEvent<{ path: string; focusEditor?: boolean }>).detail;
      this.openFileInEditor(path);
      if (focusEditor) this.editorPane.focusEditor();
    });
    this.shadowRoot!.addEventListener('tab-close', (e: Event) => {
      const { path, fromKeyboard } = (e as CustomEvent<{ path: string; fromKeyboard?: boolean }>).detail;
      const before = openFileNow();
      closeFile(this.editorPane, path);
      if (openFileNow() !== before) this._afterFileShown();
      // The last tab closed from the keyboard (Delete): the keyboard goes to the zero-state.
      if (fromKeyboard && openFileNow() === null) this.editorPane.focusEditor();
    });
    // The editor's zero-state (2d, step 4d; mockup v11): open the main, start a
    // program in the tree, or show the tree.
    this.shadowRoot!.addEventListener('zero-state-action', (e: Event) => {
      const { action } = (e as CustomEvent<{ action: ZeroStateAction }>).detail;
      if (action === 'open-main') {
        const main = this._zeroStateView().main;
        if (main === null) return;
        this.openFileInEditor(main);
        if (openFileNow() === main) this.editorPane.focusEditor();
      } else {
        // New program and Show files need the tree: shown first (synchronously, so it can take the keyboard).
        if (!(store.get('filesOpen') as boolean)) store.set('filesOpen', true);
        if (action === 'new-program') this.fileTree?.startNewProgram();
        // An empty tree has no row to take the keyboard: it stays on the zero-state (New program).
        else if (!this.fileTree?.focusTabStop()) this.editorPane.focusEditor();
      }
    });
    // Open a file of the workspace in a tab, or switch to it: the one way in
    // for the file tree, the program list, the error panel, the console and
    // Cmd-click (2d, steps 4, 5 and 7). `focusEditor` hands the keyboard to the
    // editor (Enter in the tree); `line` and `column` put the cursor there,
    // the line in the middle. A file gone since opens nothing.
    this.shadowRoot!.addEventListener('open-file', (e: Event) => {
      const { path, focusEditor, line, column } = (
        e as CustomEvent<{ path: string; focusEditor?: boolean; line?: number; column?: number }>
      ).detail;
      if (openFileNow() !== path) this.openFileInEditor(path);
      if (openFileNow() !== path) {
        // A link to a file renamed or deleted since it was shown says so, rather than doing nothing.
        const now = workspaceNow();
        if (holdsWorkspace() && !now.texts.has(path) && !now.fonts.has(path)) {
          this._toastError('Couldn’t open it', `${path} isn’t in the workspace now.`);
        }
        return;
      }
      if (line !== undefined) this.editorPane.revealPosition(line, column ?? 1);
      if (focusEditor) this.editorPane.focusEditor();
    });
    // Below 800 px the tree is a drawer: a file chosen in it, its ×, or Esc closes it (step 9b).
    // Dismissed (the × or Esc), the keyboard goes back to Files, rather than to nowhere.
    this.shadowRoot!.addEventListener('close-files', (e: Event) => {
      store.set('filesOpen', false);
      if ((e as CustomEvent<{ dismissed?: boolean }>).detail?.dismissed) focusFilesToggle();
    });
    // The error panel's note: "set another program as main" (step 7).
    this.shadowRoot!.addEventListener('error-panel-action', (e: Event) => {
      if ((e as CustomEvent<{ action: string }>).detail.action === 'set-main') this._offerSetMain();
    });
    this.shadowRoot!.addEventListener('toggle-docs', () => {
      const docs = this.docsPanel as unknown as { toggle: () => void };
      docs.toggle();
    });
    const markDocs = (open: boolean): void => {
      const tabs = this.editorTabs;
      if (tabs) tabs.docsOpen = open;
    };
    this.docsPanel.addEventListener('open', () => markDocs(true));
    this.docsPanel.addEventListener('close', () => markDocs(false));
    this._tabsUnsubscribe = store.subscribe(['openFiles', 'openFile', 'workspaceFiles', 'workspaceFonts'], () =>
      this._refreshTabs(),
    );
    // A font file open: its view, kept current (a rename, a replace), its bytes and details as they come.
    this._fontViewUnsubscribe = store.subscribe(['openFile', 'workspaceFonts', 'workspaceId'], () =>
      this._refreshFontView(),
    );
    // An SVG file open: its view, kept current (a rename, a Replace), its details as the worker answers.
    this._svgViewUnsubscribe = store.subscribe(['openFile', 'workspaceFiles'], () => this._refreshSvgView());
    // The SVG view's Try again, after the worker couldn't answer: asked as if the file were opened afresh.
    this.shadowRoot!.addEventListener('svg-details-retry', () => {
      this._svgViewFor = null;
      this._refreshSvgView();
    });
    this._refreshTabs();
    this._refreshFontView();
    this._refreshSvgView();
    // Synchronous, unlike the inspector's: the tree's Rename… and Move to… check, as
    // their event returns, whether the change was made (file-tree _dispatchMove), and
    // put the row's folding and the keyboard back if it wasn't.
    this._treeUnsubscribe = store.subscribe(
      ['workspaceFiles', 'workspaceFonts', 'workspaceFolders', 'workspaceEntryPoints', 'openFile', 'filesOpen'],
      () => {
        this._refreshTree();
        this._refreshZeroState();
      },
    );
    this._refreshTree();
    this._refreshZeroState();
    // The program chip (2d, step 5a; mockup v6 screen G): the one way to change
    // what the preview shows. Its Open in the editor is an `open-file`, above.
    this.shadowRoot!.addEventListener('show-program', (e: Event) => {
      const { path } = (e as CustomEvent<{ path: string }>).detail;
      if (path === programToShow(workspaceNow(), store.get('shownProgram') as string | null)) return;
      store.set('shownProgram', path);
      // The last program's errors aren't this one's: the panel (through the store's subscription
      // below) and the marks drop them now, not when this compile comes back (step 7).
      this.editorPane.clearError();
      this.updatePreview();
    });
    this._programsUnsubscribe = store.subscribe(
      // workspaceFonts: a font file added, replaced or removed redraws the programs (note 109).
      ['workspaceId', 'workspaceFiles', 'workspaceFonts', 'workspaceEntryPoints', 'shownProgram', 'openFile'],
      () => {
        // The files, the list, the workspace, or the file open changed: which files are programs may have too.
        this._programsToDrawCache = null;
        this._drawings.edited();
        this._refreshPrograms();
      },
    );
    this._refreshPrograms();
    // The miniatures are drawn only while the list is open (step 5b).
    this.shadowRoot!.addEventListener('program-list-open', () => this._drawings.listOpened());
    // The + in the tree (2d, step 4b): whether a typed name can be used, by the
    // workspace's own rules (the plans of services/workspace-edits.ts), and
    // making the new file or folder.
    const tree = this.fileTree;
    if (tree) tree.checkName = (kind, folder, name) => this._newEntryPlan(kind, folder, name).message ?? null;
    this.shadowRoot!.addEventListener('create-entry', (e: Event) => {
      const { kind, folder, name, focusEditor } = (
        e as CustomEvent<{ kind: NewEntryKind; folder: string; name: string; focusEditor: boolean }>
      ).detail;
      const plan = this._newEntryPlan(kind, folder, name);
      if (plan.change) {
        // A new file opens in a tab; below 800 px the drawer closes, as choosing a file does (step 9b).
        // A new folder leaves it open, to add to.
        const made = this._applyWorkspaceChange(plan.change, { focusEditor });
        if (made && kind !== 'folder' && isNarrow()) store.set('filesOpen', false);
      } else this._toastError('Couldn’t add it', plan.message ?? 'The workspace changed.');
    });
    // New data file… (phase 3a, mockups v3): its dialog asks for the name and the
    // extension, by the same rules; the file starts as {} and opens.
    this.shadowRoot!.addEventListener('new-data-file', (e: Event) => {
      this._newDataFile((e as CustomEvent<{ folder: string }>).detail.folder).catch((err: unknown) =>
        this._toastError('Couldn’t add it', err instanceof Error ? err.message : String(err)),
      );
    });
    // Rename… and Move to… (2d, step 4c-2): what a name or a folder would do, by the
    // plans; making it, with Undo in its toast.
    if (tree) {
      tree.checkRename = (path, name) =>
        this._entryCheck(
          () => planRename(workspaceState(), path, name),
          (change) => ({ hint: renameHint(change, this._isFolderPath(path)) }),
        );
      // Move to…'s last line (hint), and the label by the pointer while dragging (step 6b).
      tree.checkMove = (path, folder) =>
        this._entryCheck(
          () => planMove(workspaceState(), path, folder),
          (change) => ({
            hint: moveHint(change, path, folder, this._isFolderPath(path)),
            label: moveLabel(change, folder, path),
          }),
        );
    }
    this.shadowRoot!.addEventListener('rename-entry', (e: Event) => {
      const { path, name } = (e as CustomEvent<{ path: string; name: string }>).detail;
      this._planAndApply('Couldn’t rename it', () => planRename(workspaceState(), path, name), { offerUndo: true });
    });
    this.shadowRoot!.addEventListener('move-entry', (e: Event) => {
      const { path, folder } = (e as CustomEvent<{ path: string; folder: string }>).detail;
      this._planAndApply('Couldn’t move it', () => planMove(workspaceState(), path, folder), { offerUndo: true });
    });
    // A row's own menu (2d, step 4c): Set as main, Duplicate, Delete….
    this.shadowRoot!.addEventListener('file-action', (e: Event) => {
      const { action, path } = (e as CustomEvent<{ action: string; path: string }>).detail;
      if (action === 'delete') {
        this._deleteEntry(path).catch((err: unknown) => console.warn('Delete failed:', err));
      } else if (action === 'set-main') {
        this._planAndApply('Couldn’t set the main', () => planSetMain(workspaceState(), path));
      } else if (action === 'duplicate') {
        const made = this._planAndApply('Couldn’t duplicate it', () => planDuplicate(workspaceState(), path));
        // The copy doesn't open; the keyboard goes to it in the tree, so you see where it went.
        const copy = made?.steps.find((step) => step.kind === 'add');
        if (copy?.kind === 'add') this.fileTree?.focusRow(copy.path);
      }
    });
    // Uploads (2d, step 6a; mockup v6 screen U): Upload files…, Upload folder…, or files dropped on the tree.
    // Each upload belongs to the workspace it was made in: the session is taken now, before any reading.
    this.shadowRoot!.addEventListener('upload-files', (e: Event) => {
      const { folder, picked, truncated } = (
        e as CustomEvent<{ folder: string; picked: PickedFile[]; truncated?: boolean }>
      ).detail;
      const session = this._drawings.session;
      // (A picked folder's empty folders never reach the page: the browser lists only files.)
      this._upload(folder, picked, [], truncated ?? false, session).catch((err: unknown) => this._uploadFailed(err));
    });
    this.shadowRoot!.addEventListener('upload-drop', (e: Event) => {
      const { folder, drop } = (e as CustomEvent<{ folder: string; drop: CapturedDrop }>).detail;
      const session = this._drawings.session;
      pickedFromDrop(drop)
        .then(async ({ picked, folders, truncated }) => this._upload(folder, picked, folders, truncated, session))
        .catch((err: unknown) => this._uploadFailed(err));
    });

    // Background, Grid and Precision, from the inspector's Canvas section. The
    // preview restyles itself when background or grid change in the store;
    // Precision needs a recompile. Each change saves the workspace's
    // preferences (width/height live in the source, via define ViewBox).
    this.shadowRoot!.addEventListener('canvas-change', (e: Event) => {
      const { setting, value } = (e as CustomEvent<CanvasChangeDetail>).detail;
      store.set(setting, value);
      if (setting === 'toFixed') this.updatePreview();
      autosave.onPreferencesChange(this._canvasSettings());
    });
    this._canvasUnsubscribe = store.subscribe(['background', 'gridEnabled', 'gridColor', 'gridSize', 'toFixed'], () => {
      this.inspectorPanel.canvasSettings = this._canvasSettings();
    });
    this.inspectorPanel.canvasSettings = this._canvasSettings();

    // CSS variable overrides from inspector panel -> apply to SVG preview.
    // Phase 3 moved compiled SVG into a sandboxed iframe; setCssVar / removeCssVar
    // forward the override into the iframe document where the SVG lives.
    this.shadowRoot!.addEventListener('cssvar-override', (e: Event) => {
      const pane = this.previewPane as
        | (HTMLElement & {
            setCssVar?: (n: string, v: string) => void;
            removeCssVar?: (n: string) => void;
          })
        | null;
      if (!pane) return;
      const { varName, value } = (e as CustomEvent<{ varName: string; value: string }>).detail;
      if (value && pane.setCssVar) {
        pane.setCssVar(varName, value);
      } else if (pane.removeCssVar) {
        pane.removeCssVar(varName);
      }
    });

    // Listen for events from app-header and app-breadcrumb (bubble up through DOM)
    // These listeners are on document to catch events from outside shadow DOM
    this._handleFormatDocument = (): void => {
      if (store.get('currentView') !== 'workspace') return;
      const pane = this.editorPane as unknown as { formatDocument?: () => void };
      if (pane && typeof pane.formatDocument === 'function') {
        pane.formatDocument();
      }
    };
    document.addEventListener('format-document', this._handleFormatDocument);

    // From the tabs' copy icon (2e, step 3d).
    this._handleCopyCode = (): void => {
      if (store.get('currentView') === 'workspace') {
        this.copyCode().catch(() => undefined);
      }
    };
    document.addEventListener('copy-code', this._handleCopyCode);

    this._handleCopySvg = (): void => {
      if (store.get('currentView') === 'workspace') {
        this.copySvg();
      }
    };
    document.addEventListener('copy-svg', this._handleCopySvg);

    this._handleToggleConsole = (): void => {
      if (store.get('currentView') === 'workspace') {
        this.consolePane.toggle();
      }
    };
    document.addEventListener('toggle-console', this._handleToggleConsole);

    this._handleToggleInspector = (): void => {
      if ((store.get('currentView') as string) === 'workspace') {
        const isOpen = !(store.get('inspectorOpen') as boolean);
        store.set('inspectorOpen', isOpen);
        this.inspectorPanel.classList.toggle('open', isOpen);
        this.updateInspectorOverlay();
      }
    };
    document.addEventListener('toggle-inspector', this._handleToggleInspector);

    // Fullscreen change — track preview fullscreen state for inspector overlay
    this._handleFullscreenChange = (e: Event): void => {
      const detail = (e as CustomEvent).detail;
      this._isPreviewFullscreen = detail.fullscreen;
      this.updateInspectorOverlay();
      // The chip's list was sized for the preview as it was.
      this.programChip?.close();
    };
    document.addEventListener('fullscreen-change', this._handleFullscreenChange);

    // Keyboard shortcuts (capture phase so ESC can intercept before fullscreen-toggle)
    this._handleKeydown = (e: KeyboardEvent): void => {
      if (store.get('currentView') !== 'workspace') return;

      if (e.key === 'Escape') {
        // The program chip's open list takes Escape for itself (it closes, nothing else does).
        if (this.programChip?.isOpen) return;
        // Close inspector overlay first when both fullscreen + inspector are active
        if (this._isPreviewFullscreen && (store.get('inspectorOpen') as boolean)) {
          e.stopPropagation();
          store.set('inspectorOpen', false);
          this.inspectorPanel.classList.remove('open');
          this.updateInspectorOverlay();
          return;
        }
        if (this.docsPanel.classList.contains('open')) {
          this.docsPanel.close();
          // This Esc was the docs': the drawer below 800 px (step 9b), which skips a used Esc, stays.
          e.preventDefault();
        }
      }
      // Ctrl/Cmd+S saves immediately
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        autosave.saveNow();
      }
      // Ctrl/Cmd+Shift+E opens the export modal
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        this._handleOpenExport?.();
      }
    };
    document.addEventListener('keydown', this._handleKeydown, true);

    // Open the export modal (SVG / PNG / PDF, optional legend)
    this._handleOpenExport = (): void => {
      // Every way in (the menu, the preview's button, Ctrl/Cmd+Shift+E) waits for a program (step 9a).
      if (store.get('currentView') === 'workspace' && (store.get('noPrograms') as boolean)) {
        this._toastError('Export waits for a program', NO_PROGRAM_EXPORT);
        return;
      }
      if (store.get('currentView') === 'workspace') {
        const svgElement = this.previewPane.preview;
        if (svgElement) {
          // The live preview: the dialog reads its fonts again whenever it clones it.
          this.exportModal.open(svgElement, store.getAll(), () => this.previewPane.renderedFontBinaries);
        }
      }
    };
    document.addEventListener('open-export', this._handleOpenExport);

    // Refresh preview (for random functions)
    this._handleRefreshPreview = (): void => {
      if (store.get('currentView') === 'workspace') {
        this.updatePreview();
      }
    };
    document.addEventListener('refresh-preview', this._handleRefreshPreview);

    // Snapshot button (breadcrumb split button / fullscreen chrome) and the
    // count half / tray "All →" link.
    this._handleCaptureSnapshot = (e: Event): void => {
      if (store.get('currentView') !== 'workspace') return;
      this._snapshots.handleCapture((e as CustomEvent<CaptureSnapshotDetail>).detail);
    };
    document.addEventListener('capture-snapshot', this._handleCaptureSnapshot);
    this._handleOpenSnapshots = (): void => {
      if (store.get('currentView') !== 'workspace') return;
      this._snapshots.openSnapshotsPage();
    };
    document.addEventListener('open-snapshots', this._handleOpenSnapshots);

    // Cancel the running compile (the Cancel control beside the
    // "Compiling..." chip, in the breadcrumb and the fullscreen chrome).
    this._handleCancelCompile = (): void => {
      if (store.get('currentView') === 'workspace') {
        this.cancelCompile();
      }
    };
    document.addEventListener('cancel-compile', this._handleCancelCompile);

    // Set thumbnail (crop modal)
    this._handleSetThumbnail = (): void => {
      // The menu item is off while the preview doesn't hold the main's drawing; this is its backstop.
      const { main, mainIsLibrary } = this._mainNow();
      if (this._thumbnailWait(main, mainIsLibrary) !== null) return;
      if (store.get('currentView') === 'workspace') {
        const svgElement = this.previewPane.preview;
        if (svgElement) {
          this.thumbnailCropModal.open(svgElement, store.getAll(), {
            fonts: () => this.previewPane.renderedFontBinaries,
          });
        }
      }
    };
    document.addEventListener('set-thumbnail', this._handleSetThumbnail);

    // Rename workspace (edit name + description)
    this._handleRenameWorkspace = (): void => {
      if (store.get('currentView') !== 'workspace') return;
      const modal = this.editMetadataModal;
      if (!modal) return;
      modal.open({
        name: store.get('workspaceName') as string | null,
        description: store.get('workspaceDescription') as string | null,
      });
    };
    document.addEventListener('rename-workspace', this._handleRenameWorkspace);

    // Copy debug info
    this._handleCopyDebugInfo = async (): Promise<void> => {
      if (store.get('currentView') === 'workspace') {
        try {
          const { buildDebugCapture } = await import('../utils/debug-capture.js');
          const markdown = buildDebugCapture(await this._captureContext());
          await navigator.clipboard.writeText(markdown);
          // Show feedback on error panel if visible, otherwise on header
          if (this.errorPanel.classList.contains('visible')) {
            this.errorPanel.showFeedback('Copied!');
          }
        } catch (err) {
          console.error('Failed to copy debug info:', err);
        }
      }
    };
    document.addEventListener('copy-debug-info', this._handleCopyDebugInfo);

    // Auto-generate thumbnail (fired by thumbnail service idle timer)
    this._handleThumbnailAutoGenerate = (e: Event): void => {
      if (store.get('currentView') !== 'workspace') return;
      const { workspaceId } = (e as CustomEvent<{ workspaceId: string }>).detail;
      if (workspaceId !== this._currentWorkspaceId) return;
      this._generateThumbnailFor(workspaceId);
    };
    document.addEventListener('thumbnail-auto-generate', this._handleThumbnailAutoGenerate);

    // beforeunload: flush the pending save with keepalive so it survives page
    // teardown (a plain fetch issued here is cancelled), and warn the user when
    // there are still-unsaved changes so they can't silently lose work.
    this._handleBeforeUnload = (e: BeforeUnloadEvent): void => {
      if (store.get('currentView') === 'workspace' && this._currentWorkspaceId) {
        this._followProgramList();
        const unsaved = autosave.hasUnsavedChanges();
        autosave.saveNow({ keepalive: true });
        this._generateThumbnailFor(this._currentWorkspaceId);
        if (unsaved) {
          // Native "Leave site? Changes you made may not be saved." prompt.
          e.preventDefault();
          e.returnValue = '';
        }
      }
    };
    window.addEventListener('beforeunload', this._handleBeforeUnload);

    // visibilitychange → hidden is the reliable backgrounding/mobile signal
    // (beforeunload is unreliable on mobile). Flush with keepalive so a save is
    // delivered before the OS may discard the tab, shrinking the unsaved window.
    this._handleVisibilityChange = (): void => {
      if (
        document.visibilityState === 'hidden' &&
        store.get('currentView') === 'workspace' &&
        this._currentWorkspaceId
      ) {
        autosave.saveNow({ keepalive: true });
      }
    };
    document.addEventListener('visibilitychange', this._handleVisibilityChange);

    // Flush the pending save when focus leaves the editor. The page is still
    // alive here, so a normal (non-keepalive) save is fine.
    this._handleEditorBlur = (): void => {
      if (store.get('currentView') === 'workspace' && this._currentWorkspaceId) {
        autosave.saveNow();
      }
    };
    this.shadowRoot!.addEventListener('editor-blur', this._handleEditorBlur);

    // Multi-tab conflict warning
    this._handleWorkspaceConflict = (): void => {
      if (store.get('currentView') === 'workspace') {
        store.set('multiTabWarning', true);
        this._updateWarningBanner();
      }
    };
    document.addEventListener('workspace-conflict', this._handleWorkspaceConflict);

    // Subscribe to multiTabWarning changes for banner updates
    this._multiTabUnsubscribe = store.subscribe(['multiTabWarning'], () => {
      this._updateWarningBanner();
    });

    // Subscribe to font-weight substitution warnings
    this._fontWarningsUnsubscribe = store.subscribe(['fontWarnings'], () => {
      this._updateFontWarningBanner();
    });

    // A save past a limit, or one that fits again: the error panel's section comes and goes (phase 3a).
    this._saveRefusalUnsubscribe = store.subscribe(['saveRefusal'], () => this._renderErrors());

    // Feed inspector panel data from store. The post-compile store.set
    // cluster in updatePreview() notifies most of these keys back-to-back;
    // coalesce to a single setData per microtask so the inspector re-renders
    // once per compile instead of once per changed key.
    // __PATHOGEN_NO_INSPECTOR__ is the perf-audit kill switch (A/B lever for
    // scripts/perf-typing-audit.ts): perf spans can't see the style/layout
    // cost of a huge inspector DOM, so the honest measurement is long-task
    // deltas with this subscription on vs off.
    if (!(window as unknown as { __PATHOGEN_NO_INSPECTOR__?: boolean }).__PATHOGEN_NO_INSPECTOR__) {
      this._inspectorDataUnsubscribe = store.subscribe(
        ['layers', 'masks', 'clipPaths', 'gradients', 'cssProperties', 'layerVisibility', 'defsVisibility'],
        () => {
          if (this._inspectorSyncScheduled) return;
          this._inspectorSyncScheduled = true;
          queueMicrotask(() => {
            this._inspectorSyncScheduled = false;
            this.inspectorPanel?.setData({
              layers: store.get('layers') as any[],
              masks: store.get('masks') as any[],
              clipPaths: store.get('clipPaths') as any[],
              gradients: store.get('gradients') as any[],
              cssProperties: store.get('cssProperties') as any[],
              layerVisibility: store.get('layerVisibility') as Record<string, boolean>,
              defsVisibility: store.get('defsVisibility') as Record<string, boolean>,
            });
          });
        },
      );

      // Gate the panel's rendering on the open flag: while closed it defers
      // setData (a closed inspector used to pay a full row build per compile
      // for zero visible pixels) and renders the latest data on open.
      this._inspectorOpenUnsubscribe = store.subscribe(['inspectorOpen'], () => {
        const panel = this.inspectorPanel;
        if (panel) panel.open = store.get('inspectorOpen') as boolean;
      });
      this.inspectorPanel.open = store.get('inspectorOpen') as boolean;
    }

    // Non-compile changes that move the exported bytes: background recolors
    // the snapshot's #preview-bg; visibility toggles set inline display:none
    // that the export clone captures. Grid keys are irrelevant (export forces
    // the grid off) and zoom/pan is reset by the snapshot's viewBox override.
    this._sizeTriggerUnsubscribe = store.subscribe(['background', 'layerVisibility', 'defsVisibility'], () => {
      this._scheduleExportSizeUpdate();
    });

    // Layer visibility changes from inspector — write back to store
    this._handleLayerVisibilityChange = (e: Event): void => {
      const { name, visible } = (e as CustomEvent).detail;
      const visibility = { ...(store.get('layerVisibility') as Record<string, boolean>) };
      visibility[name] = visible;
      store.set('layerVisibility', visibility);
    };
    document.addEventListener('layer-visibility-change', this._handleLayerVisibilityChange);

    this._handleDefsVisibilityChange = (e: Event): void => {
      const { key, visible } = (e as CustomEvent).detail;
      const visibility = { ...(store.get('defsVisibility') as Record<string, boolean>) };
      visibility[key] = visible;
      store.set('defsVisibility', visibility);
    };
    document.addEventListener('defs-visibility-change', this._handleDefsVisibilityChange);
  }

  private updateInspectorOverlay(): void {
    this.inspectorPanel.classList.toggle('fullscreen-overlay', this._isPreviewFullscreen);
    // The export modal (z-index --z-modal, 300) must also outrank the
    // fullscreen preview pane (9999) so the pane's export button can open it.
    this.exportModal.classList.toggle('fullscreen-overlay', this._isPreviewFullscreen);
  }

  cleanupEventListeners(): void {
    this._tabsUnsubscribe?.();
    this._tabsUnsubscribe = null;
    this._fontViewUnsubscribe?.();
    this._fontViewUnsubscribe = null;
    this._svgViewUnsubscribe?.();
    this._svgViewUnsubscribe = null;
    this._treeUnsubscribe?.();
    this._treeUnsubscribe = null;
    this._programsUnsubscribe?.();
    this._programsUnsubscribe = null;
    this.programChip?.close();
    this._canvasUnsubscribe?.();
    this._canvasUnsubscribe = null;
    // A question still open when the view goes is withdrawn: it says no, and nothing is deleted.
    this._openDialog?.cancel();
    this._openDialog = null;
    this._withdrawUndo();
    if (this._tabsTimer) clearTimeout(this._tabsTimer);
    this._tabsTimer = null;
    if (this._handleFormatDocument) document.removeEventListener('format-document', this._handleFormatDocument);
    if (this._handleCopyCode) document.removeEventListener('copy-code', this._handleCopyCode);
    if (this._handleCopySvg) document.removeEventListener('copy-svg', this._handleCopySvg);
    if (this._handleToggleConsole) document.removeEventListener('toggle-console', this._handleToggleConsole);
    if (this._handleToggleInspector) document.removeEventListener('toggle-inspector', this._handleToggleInspector);
    if (this._handleFullscreenChange) document.removeEventListener('fullscreen-change', this._handleFullscreenChange);
    if (this._handleKeydown) document.removeEventListener('keydown', this._handleKeydown, true);
    if (this._handleOpenExport) document.removeEventListener('open-export', this._handleOpenExport);
    if (this._handleRefreshPreview) document.removeEventListener('refresh-preview', this._handleRefreshPreview);
    if (this._handleCaptureSnapshot) document.removeEventListener('capture-snapshot', this._handleCaptureSnapshot);
    if (this._handleOpenSnapshots) document.removeEventListener('open-snapshots', this._handleOpenSnapshots);
    this._snapshots.destroy();
    if (this._handleCancelCompile) document.removeEventListener('cancel-compile', this._handleCancelCompile);
    if (this._handleCopyDebugInfo) document.removeEventListener('copy-debug-info', this._handleCopyDebugInfo);
    if (this._handleSetThumbnail) document.removeEventListener('set-thumbnail', this._handleSetThumbnail);
    if (this._handleRenameWorkspace) document.removeEventListener('rename-workspace', this._handleRenameWorkspace);
    if (this._handleThumbnailAutoGenerate)
      document.removeEventListener('thumbnail-auto-generate', this._handleThumbnailAutoGenerate);
    if (this._handleBeforeUnload) window.removeEventListener('beforeunload', this._handleBeforeUnload);
    if (this._handleVisibilityChange) document.removeEventListener('visibilitychange', this._handleVisibilityChange);
    if (this._handleEditorBlur) this.shadowRoot!.removeEventListener('editor-blur', this._handleEditorBlur);
    if (this._handleWorkspaceConflict)
      document.removeEventListener('workspace-conflict', this._handleWorkspaceConflict);
    if (this._handleLayerVisibilityChange)
      document.removeEventListener('layer-visibility-change', this._handleLayerVisibilityChange);
    if (this._handleDefsVisibilityChange)
      document.removeEventListener('defs-visibility-change', this._handleDefsVisibilityChange);
    if (this._multiTabUnsubscribe) this._multiTabUnsubscribe();
    if (this._fontWarningsUnsubscribe) this._fontWarningsUnsubscribe();
    this._saveRefusalUnsubscribe?.();
    this._saveRefusalUnsubscribe = null;
    if (this._inspectorDataUnsubscribe) this._inspectorDataUnsubscribe();
    if (this._inspectorOpenUnsubscribe) this._inspectorOpenUnsubscribe();
    if (this._sizeTriggerUnsubscribe) this._sizeTriggerUnsubscribe();
    if (this._sizeIdleId != null) {
      if (this._sizeUsesTimeout) clearTimeout(this._sizeIdleId);
      else cancelIdleCallback(this._sizeIdleId);
      this._sizeIdleId = null;
    }
  }

  // --- Export size estimate (breadcrumb) ---

  /**
   * Schedule a recompute of the default Export → SVG byte size shown in the
   * breadcrumb. Runs at idle so it never lands in the compile/render path;
   * coalesced so back-to-back compiles do a single compute.
   */
  _scheduleExportSizeUpdate(): void {
    if (this._sizeIdleId != null) {
      if (this._sizeUsesTimeout) clearTimeout(this._sizeIdleId);
      else cancelIdleCallback(this._sizeIdleId);
    }
    const run = (): void => {
      this._sizeIdleId = null;
      this._computeExportSize();
    };
    if (typeof requestIdleCallback === 'function') {
      this._sizeUsesTimeout = false;
      this._sizeIdleId = requestIdleCallback(run, { timeout: 2000 });
    } else {
      this._sizeUsesTimeout = true;
      this._sizeIdleId = window.setTimeout(run, 250);
    }
  }

  _computeExportSize(): void {
    if (!this._sizeArmed) return;
    if (store.get('currentView') !== 'workspace') return;
    const preview = this.previewPane?.preview;
    if (!preview) {
      // Iframe still parsing srcdoc — bounded retry; the next compile
      // reschedules anyway.
      if (this._sizeRetryCount++ < 5) this._scheduleExportSizeUpdate();
      return;
    }
    this._sizeRetryCount = 0;

    const rules = getChromeFontRulesIfReady();
    if (rules == null) {
      // Kick off the session's single background fetch of the chrome font
      // rules; recompute with the font bytes included once it settles.
      ensureChromeFontRules().then(() => this._scheduleExportSizeUpdate());
    }

    try {
      const bytes = perfSpan('export-size', () =>
        computeDefaultExportSvgBytes(preview, {
          width: store.get('width') as number,
          height: store.get('height') as number,
          background: store.get('background') as string,
          fontRules: rules ?? [],
        }),
      );
      store.set('exportSvgBytes', bytes);
    } catch (err) {
      console.warn('Export size estimate failed:', err);
    }
  }

  /**
   * Open a file of the workspace in the editor (a tab), or switch to its
   * tab. The preview stays on the program it shows.
   */
  openFileInEditor(path: string): void {
    const before = openFileNow();
    if (!openFile(this.editorPane, path)) {
      console.warn(`[open-files] "${path}" isn't a file of this workspace.`);
      return;
    }
    if (openFileNow() !== before) this._afterFileShown();
  }

  /** The editor now shows another file: give it the last compile's marks. (None to give with no file open, or a font's.) */
  private _afterFileShown(): void {
    const outcome = this._lastOutcome;
    const open = openFileNow();
    if (!outcome || open === null || workspaceNow().fonts.has(open)) return;
    if (outcome.ok) {
      this._markWarnings(outcome.warnings, outcome.program);
      return;
    }
    // The failure was read once (step 7): the new file's own marks come from it.
    this._markOpenFile();
  }

  /** The import graph of a program, for placing its errors; null if it can't be built. */
  private async _modulesFor(
    program: string,
    workspace: WorkspaceTexts = workspaceNow(),
  ): Promise<OpenFileModules | null> {
    try {
      return await programModules(program, workspace);
    } catch (graphErr) {
      console.warn('[workspace-modules] import graph not built:', graphErr);
      return null;
    }
  }

  /**
   * Mark the last compile's warnings in the file the editor shows: the
   * program's own (no `file`) when it's the program shown, and those from an
   * imported file when that's the file open. Its own warnings, and the names
   * its imported files lack (note 131), each with its words for the hover box
   * (utils/warning-marks.ts). `program` is the program the warnings are of:
   * the compile's, not the chip's, which may already show another.
   */
  private _markWarnings(warnings: CompileWarnings, program: string): void {
    try {
      const family = (window.PathogenLang as Partial<Window['PathogenLang']> | undefined)?.warningFamily;
      this.editorPane.highlightWarnings(warningMarks(warnings, workspaceNow().openFile, program, family));
    } catch (highlightErr) {
      // The squiggle is cosmetic. A decoration failure must never surface
      // as a compile error or stop the layers/defs from reaching the store.
      console.warn('Warning highlight failed:', highlightErr);
    }
  }

  /** The tabs, from the store's open files, each with its icon. */
  private _refreshTabs(): void {
    const tabs = this.editorTabs;
    if (!tabs) return;
    const { texts, fonts } = workspaceNow();
    tabs.items = tabItems(
      store.get('openFiles') as string[],
      (path) => texts.get(path),
      (path, text) => this._isLibrary(path, text),
      (path) => fonts.has(path),
    );
    tabs.active = openFileNow();
    tabs.lastTabStays = lastTabStays();
  }

  /**
   * What the editor's zero-state says (2d, step 4d; mockup v11): the main to
   * open, or, with no program, why nothing draws; and whether the tree is
   * hidden. Kept current while it shows (a rename, Set as main, a delete, Files).
   */
  private _zeroStateView(): { main: string | null; noFiles: boolean; onlyLibraries: boolean; filesHidden: boolean } {
    const files = store.get('workspaceFiles') as Record<string, string>;
    const entryPoints = store.get('workspaceEntryPoints') as string[];
    const paths = Object.keys(files);
    const hasFonts = Object.keys(store.get('workspaceFonts') as Record<string, unknown>).length > 0;
    return {
      main: mainOf(files, entryPoints),
      // A workspace of font files only isn't empty: "no program yet" is the line that's true.
      noFiles: paths.length === 0 && !hasFonts,
      // With data, SVG or font files too, "no main yet" is the line that's true.
      onlyLibraries:
        !hasFonts && paths.length > 0 && paths.every((p) => !isImportedFile(p) && this._isLibrary(p, files[p])),
      filesHidden: !(store.get('filesOpen') as boolean),
    };
  }

  private _refreshZeroState(): void {
    if (openFileNow() !== null) return;
    this.editorPane.zeroState = this._zeroStateView();
  }

  /**
   * The font view, while a font file is open (font files, note 110): the file
   * at once, then its bytes (the sample) and its details (read in the font
   * worker) as they come. A rename or a replace shows the new file; an answer
   * that comes after the file changed is dropped.
   */
  private _refreshFontView(): void {
    const open = openFileNow();
    const font = open === null ? undefined : (store.get('workspaceFonts') as Record<string, FontEntry>)[open];
    if (open === null || !font) {
      this._fontViewKey = null;
      this._fontViewModel = null;
      return;
    }
    // The workspace's id is in the key: a font tab restored before the id is known
    // reads its bytes once the id comes (the code review, step 5).
    const id = store.get('workspaceId') as string | null;
    const key = `${id}\n${open}\n${font.sha256}`;
    if (key === this._fontViewKey) return;
    this._fontViewKey = key;
    const set = (patch: Partial<FontFileViewModel>): void => {
      if (this._fontViewKey !== key || !this._fontViewModel) return;
      this._fontViewModel = { ...this._fontViewModel, ...patch };
      this.editorPane.fontView = this._fontViewModel;
    };
    this._fontViewModel = {
      path: open,
      size: font.size,
      sha256: font.sha256,
      details: null,
      readError: null,
      bytes: null,
    };
    this.editorPane.fontView = this._fontViewModel;
    if (id === null) return;
    fontFileBytes(id, font.sha256)
      .then(async (bytes) => {
        set({ bytes });
        set({ details: await fontDetailsFor(font.sha256, async () => bytes) });
      })
      .catch((err: unknown) => set({ readError: err instanceof Error ? err.message : String(err) }));
  }

  /**
   * The SVG view, while an SVG file is open (SVG import, note 118): the file
   * at once, then its details as the worker answers (services/svg-details.ts;
   * the page never reads the file). A Replace or a rename shows the new file;
   * an answer that comes after the file changed is dropped.
   */
  private _refreshSvgView(): void {
    const open = openFileNow();
    const text =
      open !== null && isSvgFile(open) ? (store.get('workspaceFiles') as Record<string, string>)[open] : undefined;
    if (open === null || text === undefined) {
      this._svgViewFor = null;
      return;
    }
    const before = this._svgViewFor;
    if (before?.path === open && before.text === text) return;
    // Read already (the editors' graph asks for every SVG file a program imports): the view is
    // written once, with its details. Otherwise it says it's reading, and is written again at the answer.
    const known = svgDetailsNow(open, text);
    const model: SvgFileViewModel = { path: open, text, details: known ?? null, readError: null };
    this._svgViewFor = model;
    const set = (patch: Partial<SvgFileViewModel>): void => {
      if (this._svgViewFor !== model) return;
      Object.assign(model, patch);
      // A new object, so the view sees a change.
      this.editorPane.svgView = { ...model };
    };
    this.editorPane.svgView = { ...model };
    if (known) return;
    svgDetailsFor(open, text).then(
      (details) => set({ details }),
      (err: unknown) => set({ readError: err instanceof Error ? err.message : String(err) }),
    );
  }

  /**
   * The file tree (2d, step 4a): the workspace's files, each with its kind,
   * its folders, the main and the file in the editor. Shown while Files is on,
   * for a saved workspace only (a scratch link has no tree), even one whose
   * every file was deleted: its + is how files come back.
   */
  private _refreshTree(): void {
    const tree = this.fileTree;
    if (!tree) return;
    const open = holdsWorkspace() && (store.get('filesOpen') as boolean);
    tree.classList.toggle('open', open);
    if (!open) return;
    const workspace = workspaceNow();
    // A data file has its own kind: the braces, and no Set as main; an SVG file its curve; a font file the "Aa".
    tree.files = [
      ...[...workspace.texts].map(([path, text]) => ({
        path,
        kind: isSvgFile(path)
          ? ('svg' as const)
          : isDataFile(path)
            ? ('data' as const)
            : this._isProgram(path, text)
              ? ('program' as const)
              : ('library' as const),
      })),
      ...[...workspace.fonts.keys()].map((path) => ({ path, kind: 'font' as const })),
    ];
    tree.folders = workspace.folders;
    tree.main = workspace.entryPoints[0] ?? null;
    tree.active = workspace.openFile;
    this._refreshTreeDots();
  }

  /**
   * The tree's red dots (2d, step 7c): each program whose compile failed (the
   * one shown, and step 5b's in the background) and the file it failed in, and
   * a main that's a module, as the chip's list reads it (_mainNow: one reading
   * per text, kept).
   */
  private _refreshTreeDots(
    rows = this._drawings.rows(),
    mainNow: { main: string | null; mainIsLibrary: boolean } = this._mainNow(),
  ): void {
    const tree = this.fileTree;
    if (!tree) return;
    // The same reading of the main the chip's list takes (_refreshPrograms passes it).
    tree.errors = holdsWorkspace() ? treeErrorDots(rows, mainNow) : new Map();
  }

  /**
   * New data file…: the dialog (components/shared/new-data-file-dialog.ts),
   * checking each name against the workspace as it stands; Create makes the
   * file and opens it. The keyboard goes back to the tree on Cancel.
   */
  private async _newDataFile(folder: string): Promise<void> {
    const plan = (typed: string, extension: string) => {
      try {
        return planNewDataFile(workspaceState(), folder, typed, extension);
      } catch (err) {
        return { ok: false as const, message: err instanceof Error ? err.message : String(err) };
      }
    };
    const dialog = document.createElement('new-data-file-dialog');
    document.body.append(dialog);
    this._openDialog = dialog;
    const answer = await dialog.ask({
      read: (typed) => dataFileNameParts(typed),
      check: (typed, extension) => {
        const planned = plan(typed, extension);
        return planned.ok ? { path: planned.change.open ?? '' } : { problem: planned.message };
      },
    });
    if (this._openDialog === dialog) this._openDialog = null;
    if (answer === null) {
      this.fileTree?.focusTabStop();
      return;
    }
    const planned = plan(answer.typed, answer.extension);
    if (!planned.ok) {
      this._toastError('Couldn’t add it', planned.message);
      return;
    }
    const made = this._applyWorkspaceChange(planned.change, { focusEditor: true });
    if (made && isNarrow()) store.set('filesOpen', false);
  }

  /** New program, New module or New folder, planned on the workspace as it stands: the change, or why not. */
  private _newEntryPlan(kind: NewEntryKind, folder: string, name: string): { change?: Change; message?: string } {
    try {
      const state = workspaceState();
      const plan = kind === 'folder' ? planNewFolder(state, folder, name) : planNewFile(state, folder, name, kind);
      return plan.ok ? { change: plan.change } : { message: plan.message };
    } catch (err) {
      return { message: err instanceof Error ? err.message : String(err) };
    }
  }

  /**
   * Make a planned change to the workspace (services/workspace-apply.ts), then
   * what follows it: the file it names opens, with the keyboard in the editor
   * unless `focusEditor` is false; the workspace saves; and the preview
   * redraws when the change shows a program, takes a file away, or moves one
   * (an import's path changes). Its message is a toast, with Undo when `undo`
   * is given. False, with a message (titled `failTitle`), when the workspace
   * changed since the plan.
   */
  private _applyWorkspaceChange(
    change: Change,
    options: {
      focusEditor?: boolean;
      undo?: Change;
      failTitle?: string;
      /** What the Undo's own toast says (an upload's isn't about names and imports). */
      undoMessage?: string;
      /** More for the toast: a line under the title and a list (an upload's files left out). */
      toastMessage?: string;
      toastItems?: string[];
    } = {},
  ): boolean {
    const shownBefore = openFileNow();
    const result = applyToWorkspace(change, this.editorPane);
    if (!result.ok) {
      this._toastError(options.failTitle ?? 'Couldn’t make that change', result.message);
      return false;
    }
    this._structureVersion += 1;
    this._withdrawUndo();
    // The program whose drawing the preview holds, and the files typed in since
    // pathogen.json's list was checked, by their paths after the change.
    if (this._renderedProgram !== null) this._renderedProgram = pathAfterChange(this._renderedProgram, change);
    this._editedSinceList = new Set([...this._editedSinceList].map((path) => pathAfterChange(path, change)));
    // And the programs' drawings, before a renamed one's row would be forgotten (a microtask later).
    this._programsToDrawCache = null;
    this._drawings.follow(change);
    // The readings of a file deleted or moved go with its old path.
    for (const cache of [this._libraryReadings, this._fileHashes]) {
      for (const path of cache.keys()) if (!(path in result.state.files)) cache.delete(path);
    }
    // The rows have followed the change: the chip's list and the tree's red dots too (step 7c),
    // not only once the next compile is back.
    this._refreshPrograms();
    // The editor shows another file now (the one shown was deleted or renamed): give it its marks.
    if (openFileNow() !== shownBefore) this._afterFileShown();
    if (change.open !== undefined) {
      this.openFileInEditor(change.open);
      if (options.focusEditor !== false) this.editorPane.focusEditor();
    }
    autosave.onChange(workspaceNow());
    const moved = change.steps.some((step) => step.kind === 'move' || step.kind === 'imports');
    // A file added or replaced (an upload) may be one the program shown imports, or was missing.
    const added = change.steps.some((step) => step.kind === 'add');
    if (change.show !== undefined || result.removed.length > 0 || moved || added) this.updatePreview();
    if (change.message) {
      const detail: ToastDetail = { type: 'success', title: change.message };
      if (options.toastMessage) detail.message = options.toastMessage;
      if (options.toastItems && options.toastItems.length > 0) detail.items = options.toastItems;
      if (options.undo) {
        const undo = options.undo;
        const version = this._structureVersion;
        const workspaceId = store.get('workspaceId');
        const undoMessage = options.undoMessage;
        detail.action = {
          label: 'Undo',
          onSelect: () => this._undoChange(undo, version, workspaceId, undoMessage),
        };
        detail.duration = UNDO_TOAST_MS;
        this._undoToast = new AbortController();
        detail.signal = this._undoToast.signal;
      }
      document.dispatchEvent(new CustomEvent('show-toast', { detail }));
    }
    return true;
  }

  /** Take back the Undo on offer (its toast goes). */
  private _withdrawUndo(): void {
    this._undoToast?.abort();
    this._undoToast = null;
  }

  /**
   * A toast's Undo (mockup v7 screen F, "After renaming"): the names, the
   * imports and the tabs back together, as one change. Only while its change
   * is the last one to the files and folders (a later one withdraws the
   * toast; this check is the backstop); typing since doesn't count. An import
   * retyped since can't be put back, and nothing changes.
   */
  private _undoChange(undo: Change, version: number, workspaceId: unknown, undoMessage?: string): void {
    if (!this.isConnected || this._structureVersion !== version || store.get('workspaceId') !== workspaceId) {
      this._toastError(
        'Nothing was undone',
        'Files were added, deleted, renamed or moved since. Undo puts back only the last change.',
      );
      return;
    }
    const message = undoMessage ?? 'Undone. The names and the imports are as they were.';
    this._applyWorkspaceChange({ ...undo, message }, { focusEditor: false, failTitle: 'Nothing was undone' });
  }

  /** Plan a change on the workspace as it stands and make it, or say why it can't be made. The change made, or null. */
  private _planAndApply(failTitle: string, plan: () => Planned, options: { offerUndo?: boolean } = {}): Change | null {
    let planned: Planned;
    try {
      planned = plan();
    } catch (err) {
      planned = { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
    if (!planned.ok) {
      this._toastError(failTitle, planned.message);
      return null;
    }
    // Nothing to do (the same name, the folder it's in): nothing changes, and nothing is said.
    if (planned.change.steps.length === 0) return null;
    const undo = options.offerUndo ? planned.undo : undefined;
    return this._applyWorkspaceChange(planned.change, { focusEditor: false, undo }) ? planned.change : null;
  }

  /** What a rename or a move would do, for the tree: the plan's refusal, or the line that says what changes. */
  private _entryCheck(plan: () => Planned, describe: (change: Change) => EntryCheck): EntryCheck {
    try {
      const planned = plan();
      if (!planned.ok) return { message: planned.message };
      return planned.change.steps.length === 0 ? {} : describe(planned.change);
    } catch (err) {
      return { message: err instanceof Error ? err.message : String(err) };
    }
  }

  /** Whether a path is one of the workspace's folders. */
  private _isFolderPath(path: string): boolean {
    return isFolder(workspaceState(), path);
  }

  /**
   * Delete… on a file or folder: ask first, naming the files that go and the
   * files that import them (mockup v7 screen F); then delete, and put the
   * keyboard on the row after it in the tree.
   */
  private async _deleteEntry(path: string): Promise<void> {
    const state = workspaceState();
    const isFolder = !(path in state.files);
    const workspaceId = store.get('workspaceId');
    let summary;
    try {
      summary = deleteSummary(state, path);
    } catch (err) {
      this._toastError('Couldn’t delete it', err instanceof Error ? err.message : String(err));
      return;
    }
    const tree = this.fileTree;
    const next = tree?.rowAfterRemoval(path) ?? null;
    const dialog = document.createElement('confirm-dialog');
    document.body.append(dialog);
    this._openDialog = dialog;
    const yes = await dialog.ask(deleteQuestion(path, isFolder, summary));
    this._openDialog = null;
    if (!yes) {
      if (this.isConnected && !tree?.focusRow(path)) tree?.focusTabStop();
      return;
    }
    // The page stayed open while the question was: delete only what it named. Another
    // workspace now, or other files going or importing them, and nothing is deleted.
    const now = store.get('workspaceId') === workspaceId ? deleteSummary(workspaceState(), path) : null;
    if (!this.isConnected || JSON.stringify(now) !== JSON.stringify(summary)) {
      this._toastError(
        'Nothing was deleted',
        'The workspace changed while the question was open. Choose Delete… again to see what goes now.',
      );
      return;
    }
    this._planAndApply('Couldn’t delete it', () => planDelete(workspaceState(), path));
    if (next === null || !tree?.focusRow(next)) tree?.focusTabStop();
  }

  private _toastError(title: string, message: string, items?: string[]): void {
    const detail: ToastDetail = { type: 'error', title, message };
    if (items && items.length > 0) detail.items = items;
    document.dispatchEvent(new CustomEvent('show-toast', { detail }));
  }

  /**
   * Upload files (2d, step 6a; docs/workspace-files.md "Uploading files"):
   * sort them (where each goes, what clashes, what's left out and why), read
   * them, ask about each taken name beside its row, then plan the upload on
   * the workspace as it stands by then and make it as one change, with Undo.
   * Another workspace meanwhile drops it. Nothing is added when nothing can
   * be, or when the upload would pass the file limit.
   */
  private async _upload(
    folder: string,
    picked: PickedFile[],
    emptyFolders: string[],
    truncated: boolean,
    session: number,
  ): Promise<void> {
    // Another workspace since the files were picked or dropped (a folder's walk takes a while): it gets nothing.
    const stale = (): boolean => this._drawings.session !== session || !this.isConnected;
    if (stale()) return;
    if (!holdsWorkspace()) {
      this._toastError('Nothing was added', 'Files can be added once the workspace has loaded.');
      return;
    }
    const sorted = sortUpload(workspaceState(), folder, picked, emptyFolders);
    const leftOut: LeftOut[] = [...sorted.leftOut];
    if (truncated) {
      leftOut.unshift({
        name: 'The folder',
        reason: `holds more than ${MAX_PICKED} files: only the first were read.`,
      });
    }
    // More files than the limit, whatever the answers about taken names: refused before reading any.
    const limit = window.PathogenLang.WORKSPACE_LIMITS.files;
    const count = allPaths(workspaceState()).length;
    const adding = sorted.candidates.filter((c) => c.clashesWith === null).length;
    if (count + adding > limit) {
      this._toastError(
        'Nothing was added',
        `A workspace can hold at most ${limit} files: this one has ${count}, and the upload would make ${count + adding}.`,
        leftOutLines(leftOut),
      );
      return;
    }
    const ready: {
      path: string;
      content: FileContent;
      /** A font file's bytes, stored once the upload is planned (note 108). */
      font: FontFileRead | null;
      clashesWith: string | null;
      renamedFrom: string | null;
    }[] = [];
    for (const candidate of sorted.candidates) {
      const placed = { path: candidate.path, clashesWith: candidate.clashesWith, renamedFrom: candidate.renamedFrom };
      // A font file: its bytes, checked as the CLI checks a font it loads; never text.
      if (isFontFile(candidate.path)) {
        let read: FontFileRead | { problem: string };
        try {
          // Read in the font worker (note 110, 5f): a 20 MB WOFF2 file is never decoded on the page.
          read = await readFontFile(new Uint8Array(await candidate.file.read()), async (bytes) =>
            fontWorker.fontDetails(bytes),
          );
        } catch {
          read = { problem: "couldn't be read." };
        }
        if ('problem' in read) leftOut.push({ name: candidate.file.path, reason: read.problem, sentence: true });
        else ready.push({ ...placed, content: { font: read.font }, font: read });
        continue;
      }
      let read: ReturnType<typeof textOf>;
      try {
        read = textOf(await candidate.file.read(), candidate.path);
      } catch {
        read = { problem: "couldn't be read." };
      }
      if ('problem' in read) {
        leftOut.push({ name: candidate.file.path, reason: read.problem });
        continue;
      }
      // An SVG file is checked as it comes in (docs/workspace-files.md "SVG files"), by the reader, in
      // the worker: a 5 MB file is never read on the page. One that isn't SVG, or is broken, is left out.
      if (isSvgFile(candidate.path)) {
        const { text } = read;
        let answer: SvgDetailsAnswer | null = null;
        const problem = await svgProblem(text, async (t) => {
          answer = await dataChecker.svgDetails(t);
          return answer;
        });
        if (problem !== null) {
          leftOut.push({ name: candidate.file.path, reason: problem, sentence: true });
          continue;
        }
        // Kept for the path it's read for: its view, and the editors, have it at once.
        if (answer !== null) keepSvgDetails(candidate.path, text, answer);
      }
      ready.push({ ...placed, content: { text: read.text }, font: null });
    }
    if (stale()) return;
    // Each taken name, in turn, beside its row (or all at once: "Do the same for the others").
    const choices = new Map<string, ClashChoice>();
    const clashes = ready.filter((r) => r.clashesWith !== null);
    let forAll: ClashChoice | null = null;
    for (const [i, clash] of clashes.entries()) {
      if (forAll !== null) {
        choices.set(clash.path, forAll);
        continue;
      }
      const tree = this.fileTree;
      const existing = clash.clashesWith!;
      if (!tree) return;
      const at = existing.includes('/') ? existing.slice(0, existing.lastIndexOf('/')) : '';
      const answer = await tree.askClash(existing, {
        name: existing.slice(existing.lastIndexOf('/') + 1),
        where: at ? `${at}/` : 'the top of the workspace',
        // Numbered from the new file's own name, as planUpload numbers it.
        keepBothName: keepBothName(workspaceState(), at, clash.path.slice(clash.path.lastIndexOf('/') + 1)),
        others: clashes.length - i - 1,
      });
      // Another workspace, or the workspace view gone: nothing is added.
      if (stale()) return;
      // Withdrawn by another upload's question: this one is set aside, and says so.
      if (answer === null) {
        this._toastError('Nothing was added', 'Another upload began before this one’s question was answered.');
        return;
      }
      choices.set(clash.path, answer.choice);
      if (answer.forAll) forAll = answer.choice;
    }
    const going = ready.filter((r) => choices.get(r.path) !== 'skip');
    const entries: UploadEntry[] = going.map((r) => ({
      path: r.path,
      ...r.content,
      whenTaken: choices.get(r.path) === 'replace' ? 'replace' : 'keep-both',
    }));
    const folders = sorted.folders.map((f) => f.path);
    if (entries.length === 0 && folders.length === 0) {
      const lines = leftOutLines(leftOut);
      if (lines.length > 0) this._toastError('Nothing was added', 'Not added:', lines);
      this.fileTree?.focusTabStop();
      return;
    }
    const planned = planUpload(workspaceState(), entries, folder, folders);
    if (!planned.ok) {
      this._toastError('Nothing was added', planned.message, leftOutLines(leftOut));
      return;
    }
    // Font files are stored by themselves before the save that names them by hash: only once
    // the upload is planned, so a refused one stores nothing. A store that fails adds nothing.
    // A font stored before a later one fails, or before another workspace opens or the change
    // turns out stale, stays stored and unnamed: harmless (the next upload of it names the same
    // hash), and the count of unnamed bytes sees it (scripts/count-unnamed-files.ts; note 107).
    const fonts = going.flatMap((r) => (r.font !== null ? [r.font] : []));
    if (fonts.length > 0) {
      try {
        await storeFontFiles(store.get('workspaceId') as string, fonts);
      } catch (err) {
        if (!stale()) this._toastError('Nothing was added', err instanceof Error ? err.message : String(err));
        return;
      }
      if (stale()) return;
    }
    // The names changed to fit the rules (your answer, 2026-11-13), each to where it went (Keep both may have numbered it).
    const arrived = uploadedPaths(planned.change);
    // Named as they were picked: from the folder they were dropped or picked into.
    const inFolder = (p: string): string => (folder && p.startsWith(`${folder}/`) ? p.slice(folder.length + 1) : p);
    const renamed: Renamed[] = [
      ...going.flatMap((r, i) => (r.renamedFrom !== null ? [{ from: r.renamedFrom, to: inFolder(arrived[i]) }] : [])),
      ...sorted.folders.flatMap((f) =>
        f.renamedFrom !== null ? [{ from: f.renamedFrom, to: `${inFolder(f.path)}/` }] : [],
      ),
    ];
    const lines = leftOutLines(leftOut, renamed);
    const heading = linesHeading(renamed.length, leftOut.length);
    const made = this._applyWorkspaceChange(planned.change, {
      undo: planned.undo,
      focusEditor: false,
      failTitle: 'Nothing was added',
      undoMessage: 'Undone. The files are as they were before the upload.',
      ...(heading !== null ? { toastMessage: heading, toastItems: lines } : {}),
    });
    if (!made) return;
    this.fileTree?.flash([...arrived, ...folders]);
  }

  private _uploadFailed(err: unknown): void {
    console.warn('Upload failed:', err);
    this._toastError('Nothing was added', err instanceof Error ? err.message : String(err));
  }

  /**
   * While typing, the open file's icon follows `module;` a moment later, in
   * the tabs and the tree, and so do pathogen.json's list and the program chip.
   */
  private _scheduleTabsRefresh(): void {
    if (this._tabsTimer) clearTimeout(this._tabsTimer);
    this._tabsTimer = setTimeout(() => {
      this._tabsTimer = null;
      // `module;` typed or taken out changes which files are programs: read again now.
      this._programsToDrawCache = null;
      this._refreshTabs();
      this._refreshTree();
      this._followProgramList();
      this._refreshPrograms();
    }, 300);
  }

  /**
   * pathogen.json's list after typing (docs/workspace-files.md "pathogen.json"
   * and "When the main is gone or can't draw", mockup v6 screen E): a program
   * that gained `module;` leaves it, one that lost it goes back at the end, and
   * the main stays. Made as a change, so
   * autosave sends the list, an open pathogen.json follows, and the toast's
   * Undo, planned on the old list, is withdrawn. The program shown, once it's a
   * library, hands the preview back to the main (note 52, step 5a; agreed
   * 2026-11-13).
   */
  private _followProgramList(): void {
    const edited = [...this._editedSinceList];
    this._editedSinceList.clear();
    if (edited.length === 0 || !holdsWorkspace()) return;
    const change = programListChange(workspaceState(), edited);
    if (change === null) return;
    const shown = store.get('shownProgram') as string | null;
    if (!this._applyWorkspaceChange(change, { focusEditor: false })) return;
    const listed = store.get('workspaceEntryPoints') as string[];
    const text = shown === null ? undefined : workspaceNow().texts.get(shown);
    if (shown !== null && text !== undefined && !listed.includes(shown) && !this._isProgram(shown, text)) {
      store.set('shownProgram', null);
      this.updatePreview();
    }
  }

  /**
   * The program chip (2d, step 5a; mockup v6 screen G): in a saved workspace
   * with two programs or more, the programs in the list's order, each with
   * its drawing (step 5b), the one shown, and its red dot. And whether the
   * thumbnail can be taken now, which Set Thumbnail shows.
   */
  private _refreshPrograms(): void {
    const workspace = workspaceNow();
    const { main, mainIsLibrary } = this._mainNow(workspace);
    store.update({
      thumbnailWait: this._thumbnailWait(main, mainIsLibrary),
      noPrograms: this._hasNoPrograms(workspace, main),
    });
    // The error panel's note about a main that's a module follows the main (step 7).
    this._renderErrors();
    // Each program's failure, as the tree's red dots (step 7c): with one program too.
    const rows = this._drawings.rows();
    this._refreshTreeDots(rows, { main, mainIsLibrary });
    const programs = this._programsOf(workspace);
    const shown = programToShow(workspace, store.get('shownProgram') as string | null);
    // The names Export, Copy SVG and Snapshot give the program they take (2g); set only when they change.
    const names = programNamesOf(programs, shown);
    if (JSON.stringify(names) !== JSON.stringify(store.get('programNames'))) store.set('programNames', names);
    const chip = this.programChip;
    if (!chip) return;
    if (programs.length < 2) {
      chip.close();
      chip.hidden = true;
      return;
    }
    const items = programItems(programs, { main, mainIsLibrary }, { rows, editing: workspace.openFile, shown });
    chip.badgeTitle = MAIN_BADGE_TITLE;
    chip.items = items;
    chip.shown = shown;
    chip.editing = workspace.openFile;
    chip.alert = chipAlert(items, shown);
    chip.hidden = false;
  }

  /** The chip's programs: in a saved workspace, pathogen.json's order, the main first even as a module. */
  private _programsOf(workspace: WorkspaceTexts): string[] {
    if (!holdsWorkspace()) return [];
    return programsOf(workspace.texts, workspace.entryPoints, (path, text) => !this._isProgram(path, text));
  }

  /**
   * The programs to draw small: the chip's, but a main that's a module, which
   * draws nothing, left out. Kept between keystrokes: reading `module;` parses
   * a whole file (1 to 2.5 ms for a 550-line program), and only a debounced
   * path can change which files are programs (the tabs' refresh after typing,
   * a change to the files or the list, another workspace), which drop it.
   */
  private _programsToDraw(): string[] {
    if (this._programsToDrawCache === null) {
      const workspace = workspaceNow();
      const { main, mainIsLibrary } = this._mainNow(workspace);
      const programs = this._programsOf(workspace);
      this._programsToDrawCache = mainIsLibrary ? programs.filter((p) => p !== main) : programs;
    }
    return this._programsToDrawCache;
  }

  /**
   * A saved workspace with no program at all (2d, step 9a): nothing to draw.
   * Not a main that became a module, which is still the main (step 7 says
   * why it's empty). `main` is checked first, so a workspace with a main reads
   * no other file. A scratch link always holds its one program.
   *
   * pathogen.json's list names every program: each new program, duplicate,
   * upload, delete, and edit that adds or takes out `module;` keeps it so, and
   * the server refuses a list that names a missing file. So "no main" is the
   * server's empty list (the Workspaces page's "No programs"). The scan of the
   * files covers only the moment between an edit and the list catching up.
   */
  private _hasNoPrograms(workspace: WorkspaceTexts, main: string | null): boolean {
    return holdsWorkspace() && main === null && this._programsOf(workspace).length === 0;
  }

  /**
   * Nothing draws (2d, step 9a; mockup v11, state 6): no compile, a blank
   * preview, and the status "No programs". It supersedes a compile still
   * running, so a program deleted mid-compile can't paint its drawing
   * afterwards, and it clears what the last program left: its drawing, its
   * errors, its logs and warnings, and the code a snapshot would pair.
   */
  private _showNoPrograms(): void {
    store.set('compilationId', (store.get('compilationId') as number) + 1);
    if (editorCompiler.cancelInFlight('superseded')) {
      console.log('[compiler-worker] cancelled superseded compile');
    }
    this._compileTicker.stop();
    this.previewPane.hideLoading();
    this.previewPane.setStale(false);
    this.previewPane.clear();
    this.consolePane.logs = [];
    this._lastOutcome = null;
    this._renderedProgram = null;
    this.hideError();
    this._markWarnings(NO_WARNINGS, '');
    // The export size was the last drawing's, and a pending estimate would measure the empty pane.
    this._sizeArmed = false;
    store.update({
      noPrograms: true,
      compilationStatus: 'no-programs',
      exportSvgBytes: null,
      compilationError: null,
      compilationElapsedMs: 0,
      logs: [],
      warnings: [],
      importWarnings: [],
      fontWarnings: [],
      layers: [],
      masks: [],
      clipPaths: [],
      gradients: [],
      patterns: [],
      markers: [],
      filters: [],
      cssProperties: [],
      calledStdlibFunctions: [],
      renderedCode: null,
      renderedFiles: null,
    });
  }

  /** The workspace's main (its first program still there), and whether `module;` has made it a library. */
  private _mainNow(workspace: WorkspaceTexts = workspaceNow()): { main: string | null; mainIsLibrary: boolean } {
    const main = workspace.entryPoints.find((p) => workspace.texts.has(p)) ?? null;
    return { main, mainIsLibrary: main !== null && !this._isProgram(main, workspace.texts.get(main) ?? '') };
  }

  /**
   * Why the thumbnail can't be taken now, as Set Thumbnail says it, or null
   * when it can. It's always the main's drawing (note 38), taken from the
   * preview, so the preview must hold the main's drawing. The wording was
   * agreed 2026-11-13 (note 52). The backlog's render queue would let the
   * thumbnail be drawn without the preview, and the last reason go.
   */
  private _thumbnailWait(main: string | null, mainIsLibrary: boolean): string | null {
    if (main === null) return 'Add a program first';
    if (mainIsLibrary) return 'The main is a module now';
    if (this._renderedProgram !== main) return 'Show the main first';
    return null;
  }

  /**
   * Whether a file is a program: a .pathogen file without `module;`. A data
   * file or an SVG file never is, whatever its text (phase 3a; SVG import):
   * it isn't listed, drawn, made the main or offered Set as main, and its text
   * is never read as Pathogen to tell.
   */
  private _isProgram(path: string, text: string): boolean {
    return !isImportedFile(path) && !this._isLibrary(path, text);
  }

  /** Whether a file is a library (starts with `module;`), read once per text. */
  private _isLibrary(path: string, text: string): boolean {
    const read = this._libraryReadings.get(path);
    if (read?.text === text) return read.library;
    const isModuleSource = window.PathogenLang?.isModuleSource;
    const library = typeof isModuleSource === 'function' ? isModuleSource(text) : false;
    this._libraryReadings.set(path, { text, library });
    return library;
  }

  /**
   * A hash of the workspace's content, for the thumbnail's "changed since"
   * check. A workspace that is just main.pathogen hashes its text as before,
   * so the hashes thumbnails were stored with still match. A font file counts
   * by its hash: replacing one changes the drawing.
   */
  _contentHash(workspace: WorkspaceTexts): string {
    if (workspace.texts.size === 1 && workspace.texts.has(MAIN_FILE) && workspace.fonts.size === 0) {
      return this._simpleHash(workspace.texts.get(MAIN_FILE) ?? '');
    }
    // Each file's hash is kept by its text, so a keystroke rehashes only the
    // file being typed in, not all twenty.
    const parts: string[] = [];
    for (const [path, text] of [...workspace.texts].sort(([a], [b]) => (a < b ? -1 : 1))) {
      let kept = this._fileHashes.get(path);
      if (kept?.text !== text) {
        kept = { text, hash: this._simpleHash(text) };
        this._fileHashes.set(path, kept);
      }
      parts.push(`${path}:${kept.hash}`);
    }
    for (const [path, font] of [...workspace.fonts].sort(([a], [b]) => (a < b ? -1 : 1))) {
      parts.push(`${path}:font:${font.sha256}`);
    }
    return this._simpleHash(parts.join('\n'));
  }

  /** Copy the file in the editor; the tabs' icon says so once the clipboard has answered. */
  async copyCode(): Promise<void> {
    // With no file open there's no code to copy (the icon isn't there then either).
    const path = openFileNow();
    if (path === null) return;
    // An SVG file isn't in the editor (its view is in the editor's place): its text is the workspace's.
    const code = isSvgFile(path)
      ? ((store.get('workspaceFiles') as Record<string, string>)[path] ?? '')
      : this.editorPane.code;
    let ok = true;
    try {
      await navigator.clipboard.writeText(code);
    } catch (err) {
      ok = false;
      console.error('Failed to copy code:', err);
    }
    // Named for the file copied: the tabs say nothing if another is open by now.
    this.editorTabs?.copied(ok, path);
  }

  copySvg(): void {
    const svgElement = this.previewPane.preview;
    if (svgElement) {
      // The drawing's own viewBox, as Export uses: not the fit margin or the zoom.
      const svgString = drawingSvgMarkup(svgElement, this.previewPane.drawingCanvas());
      navigator.clipboard.writeText(svgString).catch((err: Error) => {
        console.error('Failed to copy SVG:', err);
      });
    }
  }

  debouncedUpdate(): void {
    if (this._debounceTimer) clearTimeout(this._debounceTimer);

    // Use a longer debounce when the user is actively typing inside an
    // incomplete expression (member access, function call, style block open)
    // so completion/signature-help popups have time to appear before the
    // error panel covers them. Trigger set matches the LSP server's
    // mid-expression predicate in packages/pathogen-language-server/src/server.ts.
    // A data file has no popups to wait for: its edits redraw after about twice
    // the last redraw's time, 150 ms to a second (note 91), so a large file
    // doesn't queue compiles it would throw away.
    const open = openFileNow();
    const data = open !== null && isDataFile(open);
    const code = data ? '' : this.editorPane?.code || '';
    const trimmed = code.trimEnd();
    const lastChar = trimmed.slice(-1);
    const cursorMidExpression = lastChar === '.' || lastChar === '(' || lastChar === ',' || lastChar === '{';
    const delay = data ? dataCheckWait(this._lastCompileMs) : cursorMidExpression ? 600 : 150;

    // Hide error panel immediately when user is mid-expression — stale errors
    // are confusing and would cover the completion / signature-help popup.
    if (cursorMidExpression) {
      this.errorPanel.hide();
      this.editorPane.clearError();
    }

    this._debounceTimer = setTimeout(() => {
      this.updatePreview();
    }, delay);
  }

  async updatePreview(): Promise<void> {
    // The program the preview shows (the main, or the one chosen in the
    // program chip), with every file it imports, from the workspace as it stands.
    const workspace = withOpenFileText(workspaceNow(), (store.get('code') as string) || this.editorPane.code);
    // A saved workspace with no program draws nothing, and nothing compiles (step 9a).
    if (this._hasNoPrograms(workspace, this._mainNow(workspace).main)) {
      this._showNoPrograms();
      return;
    }
    // A program again: what waited comes back now, whatever this compile does. Taking `module;`
    // out of the only module makes it one before the list catches up, and before it compiles.
    if (store.get('noPrograms') as boolean) store.set('noPrograms', false);
    const shown = programToShow(workspace, store.get('shownProgram') as string | null);
    const code = workspace.texts.get(shown) ?? '';
    // Every file as this compile reads it, and the program: what a snapshot of
    // its drawing keeps (2e, step 3). A copy now, so nothing later reaches it.
    const drawnFiles: RenderedFiles = {
      texts: new Map(workspace.texts),
      fonts: new Map(workspace.fonts),
      folders: [...workspace.folders],
      entryPoints: [...workspace.entryPoints],
      program: shown,
    };
    // The program list's drawings take this compile only if no other workspace has loaded since.
    const drawingsSession = this._drawings.session;

    // Increment compilation ID for staleness detection
    const compilationId = (store.get('compilationId') as number) + 1;
    store.update({
      compilationId,
      compilationStatus: 'compiling',
      compilationError: null,
      // Reset in the same update as the status change so the breadcrumb's
      // status-triggered re-render paints 00:00, not the previous compile's
      // residue.
      compilationElapsedMs: 0,
    });
    this._compileTicker.start();

    // This compile supersedes whatever the editor worker is still chewing on.
    // Terminate it now rather than letting it finish, clone its result to the
    // main thread, and only then be discarded as stale (ISSUE-016). The
    // superseded updatePreview() sees a CompileCancelled rejection and
    // returns without touching the UI (see the catch below).
    if (editorCompiler.cancelInFlight('superseded')) {
      console.log('[compiler-worker] cancelled superseded compile');
    }

    // Check if this compilation is stale (newer one started)
    const isStale = (id: number): boolean => store.get('compilationId') !== id;

    const compileStart = performance.now();
    try {
      const toFixed = store.get('toFixed') as number | null;
      const compileOptions = {
        ...(toFixed != null ? { toFixed } : {}),
        // A failure comes back placed (getDiagnostics, in the worker): the
        // program runs again beside the data it reads, not on this thread.
        placeErrors: true,
        // A compile that works comes back with the names the program reads
        // that its imported files don't have (note 131), found there too.
        importWarnings: true,
        workspace: {
          files: workspace.texts,
          folders: workspace.folders,
          entry: shown,
          label: (store.get('workspaceName') as string | null) ?? 'this workspace',
          // The workspace's font files (note 109); none for a program with no saved workspace.
          ...workspaceFontInput(store.get('workspaceId') as string | null, workspace.fonts),
        },
      };
      const result = (await perfSpanAsync('compile-roundtrip', async () =>
        editorCompiler.compileWithContext(code, compilationId, isStale, compileOptions),
      )) as any;
      const compileTime = performance.now() - compileStart;
      console.log(`Compile time: ${compileTime.toFixed(2)}ms`);

      // Don't update if stale
      if (isStale(compilationId)) return;
      this._lastCompileMs = compileTime;

      // Pull viewBox from the compile result (falls back to 200x200 when the
      // source has no `define ViewBox`).
      const compiledViewBox = (result.viewBox as
        { originX: number; originY: number; width: number; height: number } | undefined) ?? {
        originX: 0,
        originY: 0,
        width: 200,
        height: 200,
      };
      store.update({
        viewBoxOriginX: compiledViewBox.originX,
        viewBoxOriginY: compiledViewBox.originY,
        width: compiledViewBox.width,
        height: compiledViewBox.height,
      });

      // Pre-render GPU-rendered gradients (conic, freeform, mesh)
      const gpuGradientUrls = new Map<string, string>();
      if (
        result.gradients?.some(
          (g: any) => g.type === 'conic' || g.type === 'freeform' || g.type === 'mesh' || g.type === 'topo',
        )
      ) {
        const svgW = compiledViewBox.width;
        const svgH = compiledViewBox.height;
        const [conicUrls, freeformUrls, meshUrls, topoUrls] = await perfSpanAsync('gpu-gradient-prerender', async () =>
          Promise.all([
            gpuGradientService.renderConicGradients(result.gradients, svgW, svgH, 2, {
              x: compiledViewBox.originX,
              y: compiledViewBox.originY,
            }),
            gpuGradientService.renderFreeformGradients(result.gradients, svgW, svgH),
            gpuGradientService.renderMeshGradients(result.gradients, svgW, svgH),
            gpuGradientService.renderTopoGradients(result.gradients, svgW, svgH),
          ]),
        );
        for (const [id, url] of conicUrls) gpuGradientUrls.set(id, url);
        for (const [id, url] of freeformUrls) gpuGradientUrls.set(id, url);
        for (const [id, url] of meshUrls) gpuGradientUrls.set(id, url);
        for (const [id, url] of topoUrls) gpuGradientUrls.set(id, url);
        if (isStale(compilationId)) return; // Re-check after async GPU work
      }

      // Set rendering state before updating the SVG
      this._compileTicker.stop();
      store.set('compilationStatus', 'rendering');

      // Use timing method to measure rendering — pass layers if available
      const renderTime = result.layers
        ? this.previewPane.setLayersWithTiming(result.layers, {
            masks: result.masks || [],
            clipPaths: result.clipPaths || [],
            gradients: result.gradients || [],
            patterns: result.patterns || [],
            markers: result.markers || [],
            filters: result.filters || [],
            cssProperties: result.cssProperties || [],
            fontBinaries: result.fontBinaries || [],
            gpuGradientUrls,
          })
        : this.previewPane.setPathDataWithTiming(result.path);
      console.log(`Render time: ${renderTime.toFixed(2)}ms`);

      this.previewPane.hideLoading();
      this.previewPane.setStale(false);
      // The names the program reads that its imported files don't have (note
      // 131): a warn row each, before the program's own rows. Then gradient
      // rasterization notices (Canvas 2D fallback, failed renders) join the
      // compiler's own log entries, so all of it shows in the console pane.
      const warnings: CompileWarnings = { compile: result.warnings || [], imports: result.importWarnings || [] };
      const logs = [
        ...importWarningRows(warnings.imports),
        ...(result.logs || []),
        ...gpuGradientService.takeNotices(),
      ];
      // In a workspace, each entry's place opens its file there (step 7): one
      // without a file is the shown program's.
      this.consolePane.program = holdsWorkspace() ? shown : null;
      this.consolePane.logs = logs;
      store.set('logs', logs);
      store.set('warnings', result.warnings || []);
      // The editor's warnings aren't among the compile's: Copy Debug Info lists them from here.
      store.set('importWarnings', [...warnings.imports]);
      this.hideError();
      this._lastOutcome = { ok: true, warnings, program: shown };
      this._markWarnings(warnings, shown);
      perfSpan('store-updates', () => {
        store.set('fontWarnings', [
          ...formatFontSubstitutions(result.fontSubstitutions || []),
          ...(result.fontNotices || []),
        ]);

        // Store layers and defs for layers panel
        const resultLayers = result.layers || [];
        store.set('layers', resultLayers);
        store.set('masks', result.masks || []);
        store.set('clipPaths', result.clipPaths || []);
        store.set('gradients', result.gradients || []);
        store.set('patterns', result.patterns || []);
        store.set('markers', result.markers || []);
        store.set('filters', result.filters || []);
        store.set('cssProperties', result.cssProperties || []);

        // Clean up stale visibility entries. pruneVisibility returns the
        // same reference when nothing is stale, so the store's identity
        // guard skips the notify (and the inspector's differential cache
        // isn't defeated by a fresh object every compile). Group children
        // count as live names — pruning them reset their eye state.
        const currentVisibility = store.get('layerVisibility') as Record<string, boolean>;
        store.set('layerVisibility', pruneVisibility(currentVisibility, collectLayerNames(resultLayers)));

        store.update({
          compilationStatus: 'completed',
          compilationError: null,
          calledStdlibFunctions: result.calledStdlibFunctions || [],
          // The code that drew what's now on screen — a snapshot pairs the
          // image with this, not with later unrendered edits.
          renderedCode: code,
          renderedFiles: drawnFiles,
        });
      });
      // And the program it is: the thumbnail is taken only from the main's
      // drawing. The main back after another program: a thumbnail refused
      // meanwhile is asked for again, after the next idle stretch.
      const before = this._renderedProgram;
      this._renderedProgram = shown;
      if (before !== null && before !== shown && shown === this._mainNow().main) thumbnailService.retryWhenIdle();
      // Its row in the chip's list takes this drawing; the programs not shown may draw now (step 5b).
      this._drawings.shownDrawn(shown, workspace, { result: result as CompileResult }, drawingsSession);
      this._refreshPrograms();

      // Refresh the breadcrumb's export-size estimate (runs at idle, after
      // the preview iframe has the new content).
      this._sizeArmed = true;
      this._scheduleExportSizeUpdate();

      // Auto-hide completion status after a brief moment
      setTimeout(() => {
        if (store.get('compilationStatus') === 'completed') {
          store.set('compilationStatus', 'idle');
        }
      }, 1500);
    } catch (e: any) {
      // A cancelled compile (superseded by a newer one, cancelled by the
      // user, or torn down with the worker) is not an error: whoever
      // cancelled it already put the UI in the right state. Never route it
      // through showError — that re-parses the document on the main thread
      // and paints squiggles for a failure that didn't happen.
      if (e?.name === 'CompileCancelled') return;
      // Don't update if stale (unless it's not a stale error)
      if (e.message === 'Stale result') return;
      if (isStale(compilationId)) return;

      // After the stale guards: a superseded compile's failure must not stop
      // the newest compile's clock.
      this._compileTicker.stop();
      this._lastCompileMs = performance.now() - compileStart;
      this.previewPane.hideLoading();
      // The pane keeps the last good render (and its injected fonts) for
      // context — mark it stale so it can't be mistaken for current output.
      this.previewPane.setStale(true);
      // Where the failure is: the worker placed it (placeErrors), with the
      // program's graph and data. A failure before the worker ran (a font that
      // won't load) is placed here, from the failed program's graph; if that
      // can't be built, showError falls back to the compile's message.
      const placed = Array.isArray(e?.diagnostics) ? (e.diagnostics as DiagnosticLike[]) : undefined;
      const modules = placed ? null : await this._modulesFor(shown);
      if (isStale(compilationId)) return;
      this._lastOutcome = { ok: false, message: e.message };
      const displayError = this.showError(e.message, modules, placed);
      this.consolePane.logs = [];
      // A failed compile invalidates any older font warning — don't stack a
      // stale banner on top of an unrelated error — but THIS compile's font
      // notices stay (compiler-worker attaches them): a file path the
      // playground skipped explains "no fonts were loaded".
      const fontInfo = e as {
        fontNotices?: string[];
        fontSubstitutions?: Parameters<typeof formatFontSubstitutions>[0];
      };
      store.set('fontWarnings', [
        ...formatFontSubstitutions(fontInfo.fontSubstitutions || []),
        ...(fontInfo.fontNotices || []),
      ]);
      store.set('layers', []);
      // As the console: a failed compile hands back no logs or warnings, so Copy Debug Info
      // mustn't carry the last good run's as this one's (step 8).
      store.update({ logs: [], warnings: [], importWarnings: [] });
      store.update({
        compilationStatus: 'error',
        compilationError: displayError,
      });
      // Its row in the chip's list says where it failed (step 5b).
      this._drawings.shownDrawn(shown, workspace, { message: String(e?.message ?? e) }, drawingsSession);
    }
  }

  /**
   * User-initiated cancel of the running compile (the Cancel control beside
   * the "Compiling..." chip). Terminates the editor worker, so the rejected
   * updatePreview() returns early via the CompileCancelled check in its
   * catch. compilationId is bumped as well so a compile parked on a
   * non-worker await (font fetch, glyph-subset refetch, GPU pre-render) is
   * stale at its next check and can't resurface after the cancel. The last
   * good render stays on screen, marked stale; the elapsed clock keeps its
   * final value under the "Cancelled" chip.
   */
  cancelCompile(): void {
    if (store.get('compilationStatus') !== 'compiling') return;

    editorCompiler.cancelInFlight('user');
    this._compileTicker.stop();
    store.update({
      compilationId: (store.get('compilationId') as number) + 1,
      compilationStatus: 'cancelled',
    });
    this.previewPane.hideLoading();
    this.previewPane.setStale(true);
    // The programs not shown wait while the editor compiles; with no result coming, they go on (step 5b).
    this._drawings.resume();

    // Auto-hide the cancelled status after a brief moment, like 'completed'
    setTimeout(() => {
      if (store.get('compilationStatus') === 'cancelled') {
        store.set('compilationStatus', 'idle');
      }
    }, 1500);
  }

  /**
   * Code that still opens style blocks with the pre-2026-09 `${` (an old
   * share link, an import, a workspace the KV migration has not reached)
   * gets a persistent toast with a one-click convert. Nothing is rewritten
   * silently: the user applies it, so autosave never writes an edit they
   * did not make. Openers are found by the parser (iterated to a fixpoint),
   * never by a text scan, so interpolations are untouched.
   */
  offerLegacyStyleOpenerMigration(code: string): void {
    const find = window.PathogenLang?.findLegacyStyleOpeners;
    if (typeof find !== 'function') return;
    const count = find(code).length;
    if (count === 0) return;
    document.dispatchEvent(
      new CustomEvent('show-toast', {
        detail: {
          type: 'error',
          title: 'This code uses the old ${ style-block syntax',
          message: `${count} style block${count === 1 ? '' : 's'} open with \${ — style blocks now open with #{. Interpolations are unaffected.`,
          duration: 0,
          action: {
            label: 'Convert all',
            onSelect: () => {
              const current = this.editorPane.code;
              const offsets = find(current);
              if (offsets.length === 0) return;
              let text = current;
              for (const o of [...offsets].sort((a, b) => b - a)) text = `${text.slice(0, o)}#${text.slice(o + 1)}`;
              // One undoable transaction; the editor's update listener then
              // fires `code-change`, which drives the store, autosave, and
              // the recompile exactly as a typed edit would.
              this.editorPane.replaceDocument(text);
            },
          },
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /**
   * Show a compile error: in the error panel, and as marks in the file the
   * editor shows. The error is the program's the preview shows, which may
   * not be the file in the editor (a library, or another program, open in a
   * tab). Its diagnostics are read from that program with its graph; the
   * editor marks only lines of its own file: the program's, when it's the
   * one shown, or the open file's, when the error happened in its code.
   * `modules` is the program's graph (_modulesFor); left out, the open
   * file's kept graph is used when it's the program, if it still matches.
   * `placed` is the failure's diagnostics as the worker made them
   * (placeErrors): with them, no graph is needed.
   */
  showError(message: string, modules?: OpenFileModules | null, placed?: readonly DiagnosticLike[]): string {
    const workspace = workspaceNow();
    const shown = programToShow(workspace, store.get('shownProgram') as string | null);
    let readings = this._readFailure(message, shown, workspace, modules, placed);
    if (readings.length === 0) {
      readings = [
        { file: shown, line: null, column: null, text: 'The program failed to compile.', steps: [], site: null },
      ];
    }
    this._failure = { program: shown, readings };
    this._panelMessage = null;
    this._renderErrors();
    this._markOpenFile();
    return errorText(this._failure.readings);
  }

  /**
   * Read the shown program's failure (services/error-place.ts): from its
   * diagnostics when they can be had, which also say where the program reaches
   * an error in another file; else from the compile's own message. A program
   * with imports needs its graph (services/workspace-modules.ts): without it,
   * getDiagnostics would report the no-project-folder error instead of the
   * real one. `modules` is the program's graph (_modulesFor); left out, the
   * open file's kept graph is used when it's the program. `placed`, the
   * diagnostics the worker made with the program's graph (phase 3b step 6),
   * stands for all of that: they are what this would make, without running
   * the program again here, beside data files this thread never reads.
   */
  private _readFailure(
    message: string,
    shown: string,
    workspace: WorkspaceTexts,
    modules: OpenFileModules | null | undefined,
    placed?: readonly DiagnosticLike[],
  ): ErrorReading[] {
    if (placed) {
      // Warnings aren't read, so only warnings fall back to the compile's own message.
      const readings = readDiagnostics(placed, shown);
      return readings.length > 0 ? readings : readMessage(message, shown);
    }
    const { StringTextDocument, getDiagnostics, planImports } = (window.PathogenLang ?? {}) as Partial<
      Window['PathogenLang']
    >;
    const code = workspace.texts.get(shown) ?? '';
    let graph = modules ?? null;
    if (modules === undefined && shown === workspace.openFile) graph = currentOpenFileModules(workspace);
    const needsGraph = typeof planImports === 'function' && planImports(code).length > 0;
    // The page never reads an SVG file (services/svg-details.ts), nor a YAML file past its limit
    // (workspace-modules.ts, `readYamlUpTo`), so a program that imports one can't be run again
    // here: it would only say the file wasn't loaded. The compile's own message stands.
    const importsUnread = [...(graph?.modules.data?.values() ?? [])].some(
      (file) => file.format === 'svg' || file.notRead !== undefined,
    );
    if (getDiagnostics && StringTextDocument && (graph || !needsGraph) && !importsUnread) {
      try {
        const diagnostics = perfSpan('get-diagnostics', () => {
          const doc = new StringTextDocument(code);
          return getDiagnostics(doc, graph ? { modules: graph.modules, loadErrors: graph.loadErrors } : {});
        }) as DiagnosticLike[];
        // Warnings aren't read, so only warnings fall back to the compile's own message.
        const readings = readDiagnostics(diagnostics, shown);
        if (readings.length > 0) return readings;
      } catch {
        // The compile's own message, below.
      }
    }
    return readMessage(message, shown);
  }

  /**
   * The error panel (2d, step 7; mockup v6 screen E, state 4): the shown
   * program's failure, each error under the name of the file where it
   * happened, then the playground's own note about a main that's a module.
   * A plain message stays until a compile replaces it.
   */
  private _renderErrors(): void {
    const panel = this.errorPanel;
    if (!panel) return;
    const failure = this._shownFailure();
    const sections: ErrorPanelSection[] = [];
    // A scratch link is one file: its errors need no file's name.
    const named = holdsWorkspace();
    for (const r of failure?.readings ?? []) {
      let section = sections.find((s) => s.file === r.file);
      if (!section) {
        section = { heading: named ? r.file : '', file: r.file, errors: [] };
        sections.push(section);
      }
      section.errors.push({ line: r.line, column: r.column, text: r.text, steps: r.steps });
    }
    // A save past a limit (phase 3a; docs/workspace-files.md "Limits"): under its
    // file's name, with any other errors, until a save fits. Its heading opens the file.
    const refusal = named ? (store.get('saveRefusal') as SaveRefusal | null) : null;
    // (A refused file deleted or renamed since is the next save's to say again.)
    if (refusal && workspaceNow().texts.has(refusal.file)) {
      const error = { line: null, column: null, text: refusal.message, steps: [] };
      const section = sections.find((s) => s.file === refusal.file);
      if (section) section.errors.push(error);
      else sections.push({ heading: refusal.file, file: refusal.file, errors: [error] });
    }
    const note = this._mainNote();
    if (note) sections.push(note);
    // With nothing else to show, a plain message (a workspace that didn't load) shows until another loads.
    if (sections.length === 0 && this._panelMessage !== null) {
      if (panel.message !== this._panelMessage) panel.show(this._panelMessage);
    } else {
      panel.showSections(sections, failure?.readings.length ?? 0);
    }
    if (panel.classList.contains('visible')) this._placeErrorPanel();
  }

  /**
   * The last failure, while it's the failure of the program the preview shows:
   * the chip may have shown another since, whose compile hasn't come back yet.
   */
  private _shownFailure(): { program: string; readings: ErrorReading[] } | null {
    const failure = this._failure;
    if (!failure) return null;
    return failure.program === programToShow(workspaceNow(), store.get('shownProgram') as string | null)
      ? failure
      : null;
  }

  /**
   * The playground's own note while the preview shows a main that's a module
   * (step 7; v6 screen E, state 4, in the row's words: "can't draw as the
   * main"). Read from the programs-to-draw list, which leaves such a main out
   * and is kept between keystrokes, so no file is parsed for it.
   */
  private _mainNote(): ErrorPanelSection | null {
    if (!holdsWorkspace()) return null;
    const workspace = workspaceNow();
    const main = workspace.entryPoints.find((p) => workspace.texts.has(p)) ?? null;
    if (main === null || this._programsToDraw().includes(main)) return null;
    if (programToShow(workspace, store.get('shownProgram') as string | null) !== main) return null;
    const others = this._programsToDraw().length > 0;
    return {
      heading: 'The main',
      file: null,
      errors: [],
      note: others
        ? [
            "A module can't draw as the main. Take out module;, or ",
            { text: 'set another program as main', action: 'set-main' },
            '.',
          ]
        : ["A module can't draw as the main. Take out module; so it draws, or add a program."],
    };
  }

  /**
   * What Copy Debug Info carries that only this view holds (2d, step 8;
   * docs/workspace-files.md "Copy Debug Info"): the shown program's failure as
   * read (7a), the other programs' places (7c), the files its imports reach
   * (its graph), which files are modules, and the note about a main that's one.
   */
  private async _captureContext(): Promise<CaptureContext> {
    const workspace = workspaceNow();
    const shown = programToShow(workspace, store.get('shownProgram') as string | null);
    // Walked without reading a data file: only the files it reaches are wanted.
    const graph = holdsWorkspace()
      ? await programImports(shown, workspace).catch((graphErr: unknown) => {
          console.warn('[workspace-modules] import graph not built:', graphErr);
          return null;
        })
      : null;
    // Its modules and data files (docs/workspace-files.md "Copy Debug Info").
    const reach = graph ? filesUsed(graph).filter((path) => path !== shown) : null;
    const others = [...this._drawings.rows()].flatMap(([program, row]) =>
      program !== shown && row.place ? [{ program, place: row.place }] : [],
    );
    const note = this._mainNote();
    // A refused save is in the report, as it is in the panel (phase 3a).
    const refusal = holdsWorkspace() ? (store.get('saveRefusal') as SaveRefusal | null) : null;
    const refused: ErrorReading[] = refusal
      ? [{ file: refusal.file, line: null, column: null, text: refusal.message, steps: [], site: null }]
      : [];
    return {
      readings: [...(this._shownFailure()?.readings ?? []), ...refused],
      others,
      reach,
      kindOf: (path, text) =>
        isSvgFile(path) ? 'svg' : isDataFile(path) ? 'data' : this._isLibrary(path, text) ? 'module' : 'program',
      notes: note
        ? [
            `The main, ${workspace.entryPoints.find((p) => workspace.texts.has(p))}, is a module: a module can't draw as the main.`,
          ]
        : [],
    };
  }

  /** The note's link: Files shown, and the next program's menu open on Set as main. */
  private _offerSetMain(): void {
    const next = this._programsToDraw()[0];
    if (next === undefined) return;
    store.set('filesOpen', true);
    this.fileTree?.openMenu(next);
  }

  /** The file open in the editor gets the marks the last failure leaves in it (none when it worked). */
  private _markOpenFile(): void {
    const open = openFileNow();
    const failure = this._shownFailure();
    if (open === null || !failure) return;
    const marks = errorMarks(failure.readings, open, failure.program);
    if (marks.length > 0) this.editorPane.highlightErrors(marks);
    else this.editorPane.clearError();
  }

  /**
   * A plain message (a workspace that didn't load, one that can't be saved):
   * no file, no marks. It stays until another workspace loads, behind a
   * compile's errors while there are some.
   */
  showMessage(message: string): void {
    this._failure = null;
    this._panelMessage = message;
    this._renderErrors();
    this.editorPane.clearError();
  }

  /** The compile worked: its errors go (a plain message, or the main's note, may stay). */
  hideError(): void {
    this._failure = null;
    this._renderErrors();
    this.editorPane.clearError();
  }

  // Simple string hash for content change tracking (not cryptographic)
  _simpleHash(str: string): string {
    if (!str) return '0';
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      hash = (hash << 5) - hash + ch;
      hash |= 0;
    }
    return hash.toString(36);
  }

  _updateWarningBanner(): void {
    const banner = this.shadowRoot?.querySelector('#multi-tab-warning');
    if (banner) {
      banner.classList.toggle('visible', store.get('multiTabWarning') as boolean);
    }
  }

  _updateFontWarningBanner(): void {
    const banner = this.shadowRoot?.querySelector('#font-warning');
    const text = this.shadowRoot?.querySelector('#font-warning-text');
    if (!banner || !text) return;
    const joined = (store.get('fontWarnings') as string[]).join('\n');
    // Idempotent under keystroke recompiles — only touch the DOM on change.
    if (text.textContent !== joined) text.textContent = joined;
    banner.classList.toggle('visible', joined !== '' && joined !== this._dismissedFontWarnings);
  }

  render(): void {
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
          overflow: hidden;
          position: relative;
          font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
          background: var(--bg-secondary, #f5f5f5);
          color: var(--text-primary, #1a1a1a);
        }

        /* Hide when not active */
        :host(:not(.active)) {
          display: none;
        }

        playground-main {
          flex: 1;
          min-height: 0;
        }

        .warning-banner {
          display: none;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          background: var(--warning-bg, #fef3c7);
          border-bottom: 1px solid var(--warning-border, #f59e0b);
          color: var(--warning-text, #92400e);
          font-size: 12px;
          line-height: 1.4;
        }

        .warning-banner.visible {
          display: flex;
        }

        .warning-banner .banner-text {
          white-space: pre-line;
        }

        .warning-banner .dismiss-btn {
          margin-left: auto;
          background: none;
          border: none;
          color: inherit;
          cursor: pointer;
          padding: 2px 6px;
          border-radius: var(--radius-sm, 4px);
          font-size: 11px;
          opacity: 0.7;
        }

        .warning-banner .dismiss-btn:hover {
          opacity: 1;
          background: rgba(0, 0, 0, 0.08);
        }
      </style>

      <div class="warning-banner" id="multi-tab-warning">
        <span>This workspace is open in another tab. Changes may conflict.</span>
        <button class="dismiss-btn" id="dismiss-multi-tab">Dismiss</button>
      </div>

      <div class="warning-banner" id="font-warning">
        <span class="banner-text" id="font-warning-text"></span>
        <button class="dismiss-btn" id="dismiss-font-warning">Dismiss</button>
      </div>

      <playground-main>
        <file-tree></file-tree>
        <code-editor-pane><editor-tabs slot="tabs"></editor-tabs></code-editor-pane>
        <console-pane></console-pane>
        <svg-preview-pane><program-chip slot="program-chip" hidden></program-chip></svg-preview-pane>
        <inspector-panel canvas></inspector-panel>
      </playground-main>

      <error-panel></error-panel>

      <docs-panel></docs-panel>

      <export-modal></export-modal>

      <thumbnail-crop-modal></thumbnail-crop-modal>

      <edit-workspace-metadata-modal></edit-workspace-metadata-modal>
    `;
  }
}

customElements.define('workspace-view', WorkspaceView);
