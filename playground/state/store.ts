// Observable state store for playground
// Simple pub/sub pattern - no framework needed

import type { RenderedFiles } from '../types/store.js';
import { perfEnabled, perfSpan } from '../utils/perf-marks.js';
import { isNarrow } from '../utils/narrow.js';

type StoreCallback = (value: unknown, key: string) => void;

function createStore<T extends Record<string, unknown>>(initialState: T) {
  const state = { ...initialState };
  const listeners = new Map<string, Set<StoreCallback>>(); // key -> Set of callbacks

  return {
    get(key: string) {
      return state[key];
    },

    getAll() {
      return { ...state };
    },

    set(key: string, value: unknown) {
      if (state[key] !== value) {
        (state as Record<string, unknown>)[key] = value;
        this.notify(key);
      }
    },

    update(updates: Partial<T>) {
      const changedKeys: string[] = [];
      for (const [key, value] of Object.entries(updates)) {
        if (state[key] !== value) {
          (state as Record<string, unknown>)[key] = value;
          changedKeys.push(key);
        }
      }
      changedKeys.forEach((key) => this.notify(key));
    },

    subscribe(keys: string | string[], callback: StoreCallback) {
      const keyArray = Array.isArray(keys) ? keys : [keys];
      keyArray.forEach((key) => {
        if (!listeners.has(key)) {
          listeners.set(key, new Set());
        }
        listeners.get(key)!.add(callback);
      });

      // Return unsubscribe function
      return () => {
        keyArray.forEach((key) => {
          listeners.get(key)?.delete(callback);
        });
      };
    },

    notify(key: string) {
      const subs = listeners.get(key);
      if (!subs) return;
      if (perfEnabled()) {
        subs.forEach((callback) => perfSpan(`notify:${key}`, () => callback(state[key], key)));
      } else {
        subs.forEach((callback) => callback(state[key], key));
      }
    },

    // Batch updates without intermediate notifications
    batch(fn: (state: T) => void) {
      const oldState = { ...state };
      fn(state);
      const changedKeys = Object.keys(state).filter((k) => state[k] !== oldState[k]);
      changedKeys.forEach((key) => this.notify(key));
    },
  };
}

/**
 * The file a page opens on. `openFile` can be null (every tab closed, step 4d),
 * and the store's types come from these defaults: a function's declared return
 * type keeps it `string | null` (a typed const would narrow back to string).
 */
const firstOpenFile = (): string | null => 'main.pathogen';

// Main playground store
export const store = createStore({
  // Routing
  currentRoute: '/',
  currentView: 'landing',
  routeParams: {}, // e.g., { id: 'workspace-123' }
  routeQuery: {}, // e.g., { state: 'base64...' }

  // Workspaces
  workspaces: [], // Array of saved workspace metadata
  workspacesLoading: false,
  workspacesError: null,

  // Current workspace (loaded from API)
  workspaceId: null, // ID of current workspace (null = unsaved)
  workspaceName: null, // Name of current workspace
  workspaceDescription: null, // Description
  workspaceIsPublic: false, // Visibility (true once approved + on public index)
  // Effective publication state from the moderation flow. Drives the
  // Publish/Pending/Published action label in app-breadcrumb. One of:
  // 'unpublished' | 'pending' | 'approved' | 'rejected' | 'flagged'.
  workspacePublicationState: 'unpublished',
  // True for an approved workspace whose live code has drifted from the
  // approval snapshot — the prior version is still visible on Explore
  // but the new code awaits re-review. Set on load and from every save's
  // answer (services/autosave.ts), so it follows edits (2e step 5c).
  workspaceRereviewPending: false,
  workspaceOwnerId: null, // Owner user ID
  workspaceUpdatedAt: null, // Last update timestamp
  workspaceManualThumbnailAt: null, // null = no manual thumbnail; the crop modal uses this to decide whether to show the Clear button

  // Snapshots (docs/snapshots.md). renderedCode is the source of the LAST
  // SUCCESSFUL render — what a snapshot pairs with the preview image, which
  // can differ from `code` while an edit hasn't rendered yet. snapshotCount is
  // the owner's count for the current workspace (null = unknown / not owner).
  // recentSnapshots feeds the fullscreen tray: this visit's captures, newest
  // first, with an object URL for the card image already in memory.
  renderedCode: null as string | null,
  // Every file as that render drew, and which program drew (2e): set and
  // cleared with renderedCode. A snapshot keeps it.
  renderedFiles: null as null | RenderedFiles,
  snapshotCount: null as number | null,
  recentSnapshots: [] as { id: string; n: number; cardUrl: string }[],
  // Breadcrumb data for the /workspace/:slugId/snapshots page (set by
  // workspace-snapshots-view; null elsewhere). currentName = the selected
  // snapshot's name, which also turns on the page's action buttons.
  snapshotsPage: null as null | { workspaceName: string; workspaceSlugId: string; currentName: string | null },

  // Save status for autosave
  saveStatus: 'idle', // 'idle', 'modified', 'saving', 'saved', 'error', 'not-saved'
  saveError: null as string | null, // Error message if save failed
  // A save past a limit, not sent (services/save-limits.ts): the error panel says why until a save fits.
  saveRefusal: null as { file: string; message: string } | null,
  multiTabWarning: false, // True when same workspace is open in another tab
  fontWarnings: [], // Formatted font-weight substitution messages (see font-loader formatFontSubstitutions)

  // User preferences (defaults for new workspaces)
  preferences: {
    background: '#f5f5f5',
    gridEnabled: true,
    gridColor: '#cccccc',
    gridSize: 20,
    toFixed: null,
  },

  // Editor
  code: '',
  isModified: false,

  // The workspace's files: see types/store.d.ts. Empty until a workspace
  // loads; a page without one (a scratch link) is just its `code`.
  workspaceFiles: {},
  workspaceFonts: {},
  workspaceFolders: [] as string[],
  workspaceEntryPoints: [] as string[],
  // Null with every tab closed (step 4d): the editor's zero-state.
  openFile: firstOpenFile(),
  openFiles: ['main.pathogen'] as string[],
  shownProgram: null as string | null,
  // Why the thumbnail waits (step 5a): see types/store.d.ts.
  thumbnailWait: null as string | null,
  // A saved workspace with no program (step 9a): see types/store.d.ts.
  noPrograms: false,
  // The programs' names, with more than one (2g): see types/store.d.ts.
  programNames: null as { shown: string; byPath: Record<string, string> } | null,

  // Compilation results
  pathData: '',
  logs: [],
  warnings: [], // CompileWarning[] from last compilation
  importWarnings: [], // ImportWarning[] from last compilation: the names its imported files lack
  error: null,
  layers: [], // Array of LayerOutput from last compilation
  masks: [], // Array of MaskOutput from last compilation
  clipPaths: [], // Array of ClipPathOutput from last compilation
  gradients: [], // Array of GradientOutput from last compilation
  patterns: [], // Array of PatternOutput from last compilation
  markers: [], // Array of MarkerOutput from last compilation
  filters: [], // Array of FilterOutput from last compilation
  cssProperties: [], // Array of CSSPropertyDeclaration from last compilation
  layerVisibility: {}, // { [layerName]: boolean } — true = visible (default)
  defsVisibility: {}, // { ['mask:id'|'clip-path:id']: boolean } — true = visible (default)
  // UTF-8 byte size of the default-settings Export → SVG file (watermark,
  // grid off, precision off). null until the first successful compute; kept
  // last-good across compile errors. Written by workspace-view (idle-scheduled).
  exportSvgBytes: null,

  // Compilation status (for async worker)
  compilationStatus: 'idle', // 'idle', 'compiling', 'rendering', 'completed', 'error', 'cancelled'
  compilationError: null as string | null,
  compilationId: 0, // Tracks current compilation for staleness detection
  // Whole-second quantized elapsed time of the in-flight compile. Ticked by
  // workspace-view's compile ticker (utils/compile-ticker.ts) during real
  // compiles and reset to 0 at every compile start; storybook stories may seed
  // a static value for a frozen demo chip. Drives "Compiling... MM:SS".
  compilationElapsedMs: 0,
  calledStdlibFunctions: [] as string[], // Stdlib function names invoked during last compilation

  // SVG dimensions — derived from `define ViewBox(...)` in the latest
  // compile result. Not user-editable; the source declares the canvas.
  // Fallback 0/0/200/200 when no `define ViewBox` is present.
  viewBoxOriginX: 0,
  viewBoxOriginY: 0,
  width: 200,
  height: 200,

  // SVG styles (non-dimension)
  background: '#f5f5f5',
  gridEnabled: true,
  gridColor: '#cccccc',
  gridSize: 20,
  toFixed: null,

  // Zoom/pan
  zoomLevel: 1,
  panX: 0,
  panY: 0,

  // Pane visibility
  consoleOpen: false,
  docsOpen: false,
  inspectorOpen: false,
  // The file tree: shown until Files hides it (2d, step 4a; every mockup draws it shown). Below
  // 800 px it's a drawer over the editor, so it starts closed there (step 9b; v7 screen M).
  filesOpen: !isNarrow(),

  // File state
  currentFileName: null,
  currentFileHandle: null,

  // Auth (populated by services/auth.ts on app boot via /api/me)
  currentUser: null as unknown,
  authModalOpen: false,
  authModalReturnTo: null as string | null,
  pendingClaimAnonymousId: null as string | null,
  pendingClaimCount: 0,
});

export { createStore };
