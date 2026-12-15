// New Workspace View - Form for creating new workspaces
// Route: /workspace/new
//
// In blank mode (from + New Workspace), "Or import a project" makes the new
// workspace from a project folder or a .zip (2g; docs/workspace-files.md "A
// workspace from a project"; mockups-2g-project and -v2): Choose folder…,
// Choose .zip…, or a drop on its area. The page lists what comes in before
// Create Workspace (services/project-import.ts plans it), and a drop anywhere
// else on the page is stopped, so the browser doesn't open the file and leave.

import { workspaceApi } from '../../services/api.js';
import { autosave } from '../../services/autosave.js';
import { dataChecker, fontWorker } from '../../services/compiler-worker.js';
import {
  droppedSentence,
  pickFromDrop,
  pickFromFolderInput,
  pickFromSample,
  pickFromZip,
  planImport,
} from '../../services/project-import.js';
import { captureDrop, linesHeading } from '../../services/uploads.js';
import type { LeftOut } from '../../services/uploads.js';
import { createWorkspace } from '../../services/workspace-create.js';
import { readApprovalFiles } from '../../utils/deferred-files.js';
import { sampleProjectOf } from '../../utils/sample-files.js';
import { readSampleFonts, sampleFontsLeftOutToast, sampleFontsOf } from '../../utils/sample-fonts.js';
import type { SampleProject } from '../../utils/sample-files.js';
import type { SampleFont } from '../../utils/sample-fonts.js';
import type { ImportPlan, ImportRefusal, PickRefusal, ProjectPick } from '../../services/project-import.js';
import type { ToastDetail } from '../shared/app-toast.js';
import { FILE_ICONS, fileIcon, MAIN_BADGE_TITLE } from '../../utils/file-icons.js';
import { treeRows } from '../../utils/file-tree-rows.js';
import type { TreeFile } from '../../utils/file-tree-rows.js';
import { materialIcon } from '../../utils/material-icons.js';
import { isTouch } from '../../utils/narrow.js';
// Visibility is no longer chosen during workspace creation, so the
// Publishing-feature gate that used to live here is gone. The
// currentUser subscription below stays — other parts of the form
// (e.g. the future preferences view) may still need it.
import { store } from '../../state/store.js';
import { emptyBoilerplate, examples } from '../../utils/examples.js';
import { buildWorkspaceSlugId, navigateTo } from '../../utils/router.js';
import styles from './new-workspace-view.css';

interface FormData {
  [key: string]: unknown;
  name: string;
  description: string;
  template: string;
  isPublic: boolean;
}

interface FormErrors {
  [key: string]: string | undefined;
  name?: string;
  description?: string;
  submit?: string;
}

interface SourceWorkspace {
  name: string;
  description?: string;
  isPublic?: boolean;
  preferences?: Record<string, unknown>;
}

// Set by the playground build (scripts/build-playground.ts); read only where it's used, as a test may not define it.
declare const __PATHOGEN_API_BASE__: string;

/** An approved workspace's files, as Open as new workspace sends them: each as text. */
export interface ForkFiles {
  files: Record<string, { text: string }>;
  folders: string[];
  entryPoints: string[];
  /**
   * The font files left out (note 108; docs "Snapshots, copies and publishing"): a public
   * page doesn't hand them out. The copy's message names them.
   */
  fontsLeftOut: string[];
}

/**
 * The files of a source.json answer (the Pages worker's /u/:handle/:slug/source.json,
 * the approved version), each reduced to its text, the font files (`withheld`, their
 * size only) left out; null when it doesn't carry them.
 */
export function forkFilesOf(data: Record<string, unknown>): ForkFiles | null {
  const { files, folders, entryPoints } = data;
  if (typeof files !== 'object' || files === null || Array.isArray(files)) return null;
  const allText = (list: unknown): list is string[] =>
    Array.isArray(list) && list.every((item) => typeof item === 'string');
  if (!allText(folders) || !allText(entryPoints)) return null;
  const texts: Record<string, { text: string }> = {};
  const fontsLeftOut: string[] = [];
  for (const [path, file] of Object.entries(files as Record<string, unknown>)) {
    const entry = file as { text?: unknown; withheld?: unknown } | null;
    if (entry?.withheld === true) {
      fontsLeftOut.push(path);
      continue;
    }
    if (typeof entry?.text !== 'string') return null;
    texts[path] = { text: entry.text };
  }
  if (Object.keys(texts).length === 0) return null;
  return { files: texts, folders, entryPoints, fontsLeftOut: fontsLeftOut.sort() };
}

/**
 * The copy's message when it left font files out (mockup v1 3b; note 103, question 5):
 * shown once the new workspace opens. Null when it left none out.
 */
export function fontsLeftOutToast(paths: readonly string[]): ToastDetail | null {
  if (paths.length === 0) return null;
  return {
    type: 'success',
    title: 'Opened as your own workspace',
    message:
      paths.length === 1
        ? 'Font files stay with their owner, so this one wasn’t copied:'
        : 'Font files stay with their owner, so these weren’t copied:',
    items: [...paths],
  };
}

interface ImportState {
  code?: string;
  title?: string;
  desc?: string;
  /** A blog sample's font files (Open in Playground; note 110, 5h). */
  fonts?: unknown;
  /** A blog sample with several files: all of them (utils/sample-files.ts; modules-articles note 02). */
  project?: unknown;
}

/** The card's title for a sample whose program starts with no comment line. */
const SAMPLE_TITLE = 'Blog sample';
const SAMPLE_UNREADABLE = 'This sample couldn’t be read, so nothing was added. Go back to the post and open it again.';
/** A sample that couldn't be read at all, as the card shows a project that adds nothing. */
const sampleRefusal = (title: string): { kind: 'refused'; refusal: ImportRefusal } => ({
  kind: 'refused',
  refusal: {
    ok: false,
    from: 'sample',
    title,
    name: title,
    what: 'Not read',
    message: SAMPLE_UNREADABLE,
    said: null,
    leftOut: [],
  },
});

/** A project picked to make the workspace from (2g): being read, what comes in, or why nothing does. */
type ProjectState =
  | { kind: 'reading'; label: string }
  | { kind: 'plan'; plan: ImportPlan }
  | { kind: 'refused'; refusal: ImportRefusal }
  /** Nothing could be picked (two things dropped, a .zip that isn't one): the section stays as it was, with the reason. */
  | { kind: 'pick-error'; message: string };

const esc = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const codeHtml = (text: string): string => `<code>${esc(text)}</code>`;
/** A left-out file's line: `name: reason`, or, for a reason that goes on from the name as one sentence, `name reason`. */
const leftOutHtml = (l: LeftOut): string =>
  l.sentence ? `${codeHtml(l.name)} ${esc(l.reason)}` : `${codeHtml(l.name)}: ${esc(l.reason)}`;
const PROJECT_FILE = 'pathogen.json';
const MAIN = 'main.pathogen';

/**
 * The card's rows: what comes in, as a tree in the order the workspace's Files
 * panel will show it (modules-articles note 05, mockup A; utils/file-tree-rows.ts
 * is that order's one source). A file shows its name under its folder's row,
 * with the main's badge or its kind's word; an empty folder says so. The list
 * doesn't fold. pathogen.json has a row only when the workspace writes it.
 */
function projectRowsHtml(plan: ImportPlan): string[] {
  const files: TreeFile[] = [
    ...plan.entryPoints.map((path) => ({ path, kind: 'program' as const })),
    ...plan.modules.map((path) => ({ path, kind: 'library' as const })),
    ...plan.dataFiles.map((path) => ({ path, kind: 'data' as const })),
    ...plan.svgFiles.map((path) => ({ path, kind: 'svg' as const })),
    ...plan.fontFiles.map((path) => ({ path, kind: 'font' as const })),
  ];
  const main = plan.entryPoints[0] ?? null;
  const kindWord = (word: string): string => `<span class="kind">${word}</span>`;
  // A list's item can say its level (ARIA 1.2), so the tree reads as one without being a widget.
  const li = (cls: string, row: { path: string; level: number }, icon: string, inner: string, after = ''): string =>
    `<li class="${cls}" style="--level: ${row.level}" aria-level="${row.level}" title="${esc(row.path)}">${icon}<span class="p">${inner}</span>${after}</li>`;
  const out: string[] = [];
  for (const row of treeRows(files, plan.folders, { collapsed: new Set(), main })) {
    const name = codeHtml(row.name);
    if (row.type === 'folder') {
      out.push(li('folder', row, FILE_ICONS.folder, `${name}${row.empty ? kindWord('empty') : ''}`));
    } else if (row.type === 'project') {
      if (plan.generated !== null) out.push(li('json', row, FILE_ICONS.json, `${name}<span class="new">new</span>`));
    } else if (row.type === 'file') {
      if (row.kind === 'program') {
        const badge =
          row.path === main ? `<span class="badge-main" title="${esc(MAIN_BADGE_TITLE)}">main</span>` : '';
        const note = plan.unlisted.includes(row.path)
          ? `<span class="note">Not in ${esc(PROJECT_FILE)}’s list: it joins the end.</span>`
          : '';
        out.push(li('program', row, FILE_ICONS.program, `${name}${badge}`, note));
      } else if (row.kind === 'library') {
        out.push(li('module', row, FILE_ICONS.library, `${name}${kindWord('module')}`));
      } else if (row.kind === 'data') {
        // The braces, or the sheet for a CSV or TSV file.
        out.push(li('data', row, fileIcon('data', row.path), `${name}${kindWord('data')}`));
      } else if (row.kind === 'svg') {
        out.push(li('svg', row, FILE_ICONS.svg, `${name}${kindWord('SVG')}`));
      } else {
        out.push(li('font', row, FILE_ICONS.font, `${name}${kindWord('font')}`));
      }
    }
    // An empty folder's "Empty" line isn't drawn: its row says it.
  }
  return out;
}

/**
 * What the card's foot says about the program list: from the project's
 * pathogen.json, or the one the workspace writes (shown), or why its list
 * couldn't be used.
 */
function projectFootHtml(plan: ImportPlan): string {
  const what = plan.from === 'zip' ? '.zip' : plan.from;
  const main = plan.entryPoints[0] ?? null;
  const others = plan.entryPoints.length > 1;
  const setMain = 'Use Set as main in the workspace to choose another main.';
  const mainLine =
    main === null
      ? 'With no program here, the workspace has no main until you add one'
      : main === MAIN
        ? `${codeHtml(MAIN)} is the main${others ? ', and the other programs follow in order of their paths' : ''}`
        : `With no ${codeHtml(MAIN)}, ${codeHtml(main)}, the first program in order of their paths, is the main${others ? ', and the others follow' : ''}`;
  if (plan.list === 'listed') {
    return `The main and the program list come from its ${codeHtml(PROJECT_FILE)}. Imports between its files work as they did in the ${plan.from === 'sample' ? 'post' : 'folder'}.`;
  }
  if (plan.list === 'unusable') {
    return `Its ${codeHtml(PROJECT_FILE)} lists no program the workspace can use, so ${mainLine.charAt(0).toLowerCase()}${mainLine.slice(1)}.${main !== null ? ` ${setMain}` : ''}`;
  }
  return `This ${what} has no ${codeHtml(PROJECT_FILE)}, so the workspace writes one. ${mainLine}:
      <pre>${esc((plan.generated ?? '').trimEnd())}</pre>
      ${main !== null ? setMain : ''}`;
}

class NewWorkspaceView extends HTMLElement {
  private _unsubscribe: (() => void) | null = null;
  private _unsubscribeUser: (() => void) | null = null;
  private _isSubmitting: boolean = false;
  private formData: FormData;
  private errors: FormErrors = {};
  private _copyFromId: string | null = null;
  // Track the (handle, slug) pair for an approval-source copy. Distinct
  // from _copyFromId (which is a workspace ID under the current user's
  // ownership) because the source here is owned by another user — we
  // can't call workspaceApi.get(id), we hit the public source.json
  // endpoint instead.
  private _fromApproval: { handle: string; slug: string } | null = null;
  private _loadingSource: boolean = false;
  private _sourceWorkspace: SourceWorkspace | null = null;

  // The approved files of the workspace Open as new workspace copies (2e step 4).
  private _forkFiles: ForkFiles | null = null;

  // Counts loads of a source workspace: a load that ends after a newer one began (or
  // after the form was left) leaves the form alone.
  private _loadSeq = 0;

  private _stateCode: string | null = null;

  /** The font files a blog sample brings with its code (note 110, 5h): fetched and checked on Create. */
  private _stateFonts: SampleFont[] = [];

  private _importKey: string | null = null;
  private _beforeUnloadHandler: (() => void) | null = null;

  // A project to make the workspace from (2g). Each pick counts, so a slow read
  // that ends after a newer pick (or after the page was left) changes nothing.
  private _project: ProjectState | null = null;
  private _projectSeq = 0;
  /** The name the last pick filled in: the next pick replaces it, unless it was typed over. */
  private _projectName: string | null = null;
  /**
   * The project is a blog sample's files, brought by Open in Playground
   * (modules-articles note 02): the page words its card for a sample, and
   * offers no other pick in its place.
   */
  private _fromSample = false;

  /**
   * A file dropped anywhere on this page but the import's drop area is
   * stopped: the browser would open it and leave the page. The workspace
   * view guards its own page the same way.
   */
  private readonly _onStrayDrop = (e: DragEvent): void => {
    if (store.get('currentView') !== 'new-workspace') return;
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
    if (e.composedPath().some((node) => node instanceof HTMLElement && node.classList.contains('drop-zone'))) return;
    e.preventDefault();
    if (e.type === 'dragover') e.dataTransfer.dropEffect = 'none';
  };

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    // Form state
    this.formData = {
      name: '',
      description: '',
      template: '',
      isPublic: false,
    };
  }

  connectedCallback(): void {
    document.addEventListener('dragover', this._onStrayDrop, true);
    document.addEventListener('drop', this._onStrayDrop, true);
    this.loadPreferences();

    // Check for copy mode or state mode
    const query = (store.get('routeQuery') as Record<string, string> | undefined) || {};
    if (query.copyFrom) {
      this._copyFromId = query.copyFrom;
      this.loadSourceWorkspace(query.copyFrom);
    } else if (query.fromHandle && query.fromSlug) {
      this._fromApproval = { handle: query.fromHandle, slug: query.fromSlug };
      this.loadApprovalSource(query.fromHandle, query.fromSlug);
    } else if (query.import) {
      this._applyImportKey(query.import);
      this.render();
    } else if (query.state) {
      this._applyStateParam(query.state);
      this.render();
    } else {
      this.render();
    }

    this.setupEventListeners();

    // Re-render (no form reset) when /me resolves mid-load so the
    // Visibility section appears once the user's features are known.
    this._unsubscribeUser = store.subscribe(['currentUser'], () => {
      if (store.get('currentView') === 'new-workspace') this.render();
    });

    // Subscribe to route changes to reset form when navigating back.
    // Important: this is also the entry point for cold-loaded copy /
    // fork modes — app-shell's render() inserts <new-workspace-view>
    // BEFORE initRouter() populates store.routeQuery, so the
    // connectedCallback() reads above start with an empty query and
    // miss the initial fromHandle/fromSlug/copyFrom. The first store
    // update from initRouter then fires this subscriber, and the
    // branches below pick up the params.
    this._unsubscribe = store.subscribe(['currentView', 'routeQuery'], () => {
      if (store.get('currentView') === 'new-workspace') {
        // Once import data is applied, don't let route-driven resets overwrite it
        if (this._importKey) return;

        const newQuery = (store.get('routeQuery') as Record<string, string> | undefined) || {};
        const newCopyFromId = newQuery.copyFrom || null;
        const newFromHandle = newQuery.fromHandle || null;
        const newFromSlug = newQuery.fromSlug || null;
        const fromApprovalKey = newFromHandle && newFromSlug ? `${newFromHandle}/${newFromSlug}` : null;
        const currentApprovalKey = this._fromApproval
          ? `${this._fromApproval.handle}/${this._fromApproval.slug}`
          : null;

        // Approval-fork mode (visitor opening someone else's workspace
        // as a new workspace). Handled before copyFrom so the two
        // modes don't fight if both params somehow land together.
        if (fromApprovalKey !== currentApprovalKey) {
          this._fromApproval = newFromHandle && newFromSlug
            ? { handle: newFromHandle, slug: newFromSlug }
            : null;
          this._sourceWorkspace = null;
          this._forkFiles = null;

          if (newFromHandle && newFromSlug) {
            this.loadApprovalSource(newFromHandle, newFromSlug);
            return;
          }
        }
        // The same fork link: nothing to do. (The store notifies once per key, so a
        // route change that sets the view and the query comes twice; the second
        // mustn't reset the form, or cancel its load, as if it were a blank one.)
        if (this._fromApproval) return;

        // Check if we're entering copy mode or the copyFrom ID changed
        if (newCopyFromId !== this._copyFromId) {
          this._copyFromId = newCopyFromId;
          this._sourceWorkspace = null;

          if (newCopyFromId) {
            this.loadSourceWorkspace(newCopyFromId);
          } else {
            this.loadPreferences();
            this.resetForm();
          }
        } else if (newQuery.import) {
          if (!this._importKey) {
            this._dropLoad();
            this._stateCode = null;
            this._stateFonts = [];
            this.loadPreferences();
            this._applyImportKey(newQuery.import);
            this.render();
          }
        } else if (newQuery.state) {
          this._dropLoad();
          this._stateCode = null;
          this._stateFonts = [];
          this.loadPreferences();
          this._applyStateParam(newQuery.state);
          this.render();
        } else if (!newCopyFromId) {
          this._stateCode = null;
          this._stateFonts = [];
          this.loadPreferences();
          this.resetForm();
        }
      }
    });
  }

  disconnectedCallback(): void {
    document.removeEventListener('dragover', this._onStrayDrop, true);
    document.removeEventListener('drop', this._onStrayDrop, true);
    this._dropLoad();
    this._cleanupImport();
    // A pick still being read is dropped with the page: added back, it starts blank.
    this._projectSeq++;
    this._project = null;
    this._projectName = null;
    if (this._unsubscribe) {
      this._unsubscribe();
    }
    if (this._unsubscribeUser) {
      this._unsubscribeUser();
      this._unsubscribeUser = null;
    }
    if (this._beforeUnloadHandler) {
      window.removeEventListener('beforeunload', this._beforeUnloadHandler);
      this._beforeUnloadHandler = null;
    }
  }

  loadPreferences(): void {
    // Canvas dimensions now live in source via `define ViewBox(...)`;
    // user preferences only carry non-dimensional defaults.
  }

  _applyImportKey(key: string): void {
    // Only a note Open in Playground left (mini-workspace.ts): the key is read, and later
    // removed, so a link can't name another of the site's keys.
    if (!key.startsWith('mw-import-')) return;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      this._importKey = key; // track for cleanup
      const state = JSON.parse(raw) as ImportState;
      // The note is read from localStorage, which any script of this site can write: only text is taken as text.
      const title = typeof state.title === 'string' ? state.title : '';
      if (title) this.formData.name = title;
      if (typeof state.desc === 'string' && state.desc) this.formData.description = state.desc;
      if (state.project !== undefined) {
        // A sample with several files is planned as a project is (2g), and shown before Create.
        // One that isn't whole adds nothing, and says so: its program alone would open with
        // imports that fail, and no word of where the other files went.
        const sample = sampleProjectOf(state.project);
        if (sample) this._takeSample(title || SAMPLE_TITLE, sample);
        else this._refuseSample(title || SAMPLE_TITLE);
      } else {
        if (typeof state.code === 'string' && state.code) this._stateCode = state.code;
        this._stateFonts = this._stateCode ? sampleFontsOf(state.fonts) : [];
      }

      // Clean up localStorage if user closes the tab
      if (!this._beforeUnloadHandler) {
        this._beforeUnloadHandler = () => this._cleanupImport();
        window.addEventListener('beforeunload', this._beforeUnloadHandler);
      }
    } catch {
      // Invalid import data, ignore
    }
  }

  _cleanupImport(): void {
    if (this._importKey) {
      try {
        localStorage.removeItem(this._importKey);
      } catch {}
      this._importKey = null;
    }
  }

  _applyStateParam(encoded: string): void {
    try {
      const json = decodeURIComponent(atob(encoded));
      const state = JSON.parse(json) as ImportState;
      if (state.code) this._stateCode = state.code;
      if (state.title) this.formData.name = state.title;
      if (state.desc) this.formData.description = state.desc;
    } catch {
      // Invalid state param, ignore
    }
  }

  // Fetch a public approval's source via the SSR worker's
  // /u/:handle/:slug/source.json endpoint. Used when a visitor (or
  // signed-out user) follows the "Open as new workspace" CTA from the
  // read-only detail page — they can't call workspaceApi.get() against
  // another user's workspace, but the SSR endpoint is publicly
  // readable for any approved workspace.
  //
  // On success the form reads as the owner's Copy Workspace does (name
  // prefilled with "<Name> (Copy)", description preserved), and submitting
  // creates a workspace from the approved files: every file as text, its
  // folders and its programs' list, so the copy opens on the same main (2e
  // step 4). The live files aren't read: they can hold edits waiting for review.
  async loadApprovalSource(handle: string, slug: string): Promise<void> {
    const seq = this._startLoad();
    let source: SourceWorkspace | null = null;
    let files: ForkFiles | null = null;
    let error: string | null = null;
    try {
      const resp = await fetch(`/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}/source.json`);
      if (!resp.ok) {
        throw new Error(`Source unavailable (status ${resp.status})`);
      }
      const data = (await resp.json()) as Record<string, unknown> & {
        name?: string;
        description?: string;
        workspaceId?: string;
        files?: Record<string, unknown>;
      };
      // A data file past the 2 MB of data source.json carries is read from the API first
      // (phase 3a): the copy holds every file whole, or isn't made.
      if (data.files && typeof data.files === 'object') {
        const apiBase = typeof __PATHOGEN_API_BASE__ === 'string' ? __PATHOGEN_API_BASE__ : '';
        const read = await readApprovalFiles({ workspaceId: data.workspaceId, files: data.files }, apiBase);
        if ('failed' in read) throw new Error(read.failed);
        data.files = read.files;
      }
      files = forkFilesOf(data);
      if (!files) throw new Error('its files could not be read');
      source = { name: data.name || 'Untitled', description: data.description, isPublic: false };
    } catch (err: unknown) {
      console.error('Failed to load approval source:', err);
      error = `Failed to load workspace: ${(err as Error).message}`;
    }
    // A newer load began, or the form was left, while this one waited.
    if (seq !== this._loadSeq) return;
    this._forkFiles = error ? null : files;
    this._sourceWorkspace = error ? null : source;
    if (error) this.errors.submit = error;
    if (source && !error) {
      // Pre-populate form. Append "(Copy)" to the original name so
      // forks don't collide visually with the original in the user's
      // workspace list.
      this.formData.name = `${source.name} (Copy)`;
      this.formData.description = source.description || '';
      this.formData.template = '';
    }
    this._loadingSource = false;
    this.render();
  }

  async loadSourceWorkspace(id: string): Promise<void> {
    const seq = this._startLoad();
    let workspace: SourceWorkspace | null = null;
    let error: string | null = null;
    try {
      // Wait for any in-progress autosave flush to complete before fetching
      // (prevents race condition when user copies immediately after editing)
      await autosave.awaitPendingFlush();
      workspace = (await workspaceApi.get(id)) as SourceWorkspace;
    } catch (err: unknown) {
      console.error('Failed to load source workspace:', err);
      error = `Failed to load workspace: ${(err as Error).message}`;
    }
    // A newer load began, or the form was left, while this one waited.
    if (seq !== this._loadSeq) return;
    this._sourceWorkspace = error ? null : workspace;
    if (error) this.errors.submit = error;
    if (workspace && !error) {
      // Pre-populate form with source workspace data
      this.formData.name = `${workspace.name} (Copy)`;
      this.formData.description = workspace.description || '';
      this.formData.isPublic = workspace.isPublic || false;
      // Clear template since we're copying from the source
      this.formData.template = '';
    }
    this._loadingSource = false;
    this.render();
  }

  /** A load begins: it supersedes any under way, and clears the last one's error. */
  private _startLoad(): number {
    this._loadingSource = true;
    delete this.errors.submit;
    this.render();
    return ++this._loadSeq;
  }

  /** No load is wanted any more: one still under way leaves the form alone. */
  private _dropLoad(): void {
    this._loadSeq++;
    this._loadingSource = false;
  }

  resetForm(): void {
    // If in copy mode, reload source workspace instead of clearing
    if (this._copyFromId) {
      this.loadSourceWorkspace(this._copyFromId);
      return;
    }

    this._dropLoad();
    this.formData = {
      name: '',
      description: '',
      template: '',
      isPublic: false,
    };
    this.errors = {};
    this._sourceWorkspace = null;
    this._forkFiles = null;
    this._stateCode = null;
    this._stateFonts = [];
    this._projectSeq++;
    this._project = null;
    this._projectName = null;
    this._fromSample = false;
    this.render();
  }

  /**
   * Read a picked project and plan what comes in (2g). The name is filled in
   * from the folder or the .zip, unless one was typed.
   */
  private async _takeProject(
    label: string,
    pick: () => Promise<ProjectPick | PickRefusal> | ProjectPick | PickRefusal,
    /** The pick is a blog sample's files (_takeSample): every other pick says it isn't, so the card is never worded for the last one. */
    fromSample = false,
  ): Promise<void> {
    const seq = ++this._projectSeq;
    this._fromSample = fromSample;
    this._project = { kind: 'reading', label };
    delete this.errors.submit;
    this.render();
    let next: ProjectState;
    try {
      const picked = await pick();
      if ('ok' in picked) {
        next = { kind: 'pick-error', message: picked.message };
      } else {
        // A font file is checked as the CLI checks it (note 108), and read, in the font
        // worker (note 110, 5f): a 20 MB WOFF2 file is never decoded on the page.
        const result = await planImport(picked, {
          look: async (bytes) => fontWorker.fontDetails(bytes),
          // An SVG file is checked by the reader, in a worker: never read on the page.
          lookSvg: async (text) => dataChecker.svgDetails(text),
        });
        next = result.ok ? { kind: 'plan', plan: result } : { kind: 'refused', refusal: result };
      }
    } catch (err: unknown) {
      console.error('Failed to read the project:', err);
      // A sample can't be chosen again here, and Create mustn't quietly make an empty workspace in its place.
      next = fromSample
        ? sampleRefusal(label)
        : { kind: 'pick-error', message: 'The project couldn’t be read, so nothing was added. Choose it again.' };
    }
    // A newer pick while this one read.
    if (seq !== this._projectSeq) return;
    // The page left while it read. A project picked here is dropped: coming back resets the
    // form. A sample's isn't: its note keeps the form as it is (the route's reset stands
    // aside for it), so a plan dropped here would leave "Reading…" for good, with Create off.
    if (!fromSample && store.get('currentView') !== 'new-workspace') return;
    this._project = next;
    if (next.kind === 'plan' || next.kind === 'refused') {
      const name = next.kind === 'plan' ? next.plan.name : next.refusal.name;
      const typed = this.formData.name.trim();
      if (typed === '' || typed === this._projectName) {
        this.formData.name = name;
        this._projectName = name;
        delete this.errors.name;
      }
    }
    this.render();
  }

  /**
   * Plan a blog sample's files, as Open in Playground brought them: the card lists
   * them, and Create Workspace makes the workspace with every one.
   */
  private _takeSample(title: string, sample: SampleProject): void {
    this._takeProject(title, () => pickFromSample(sample, title), true).catch((err: unknown) =>
      console.error('Failed to read the sample:', err),
    );
  }

  /** A sample's note that isn't a whole sample: nothing is added, and the card says so. Create is off. */
  private _refuseSample(title: string): void {
    this._projectSeq++;
    this._fromSample = true;
    this._project = sampleRefusal(title);
  }

  /**
   * The project picked, while the page is the blank one that offers the
   * import: copying a workspace, forking one or opening code from a link never
   * uses a project picked before (the page is one element, kept between visits).
   */
  private _projectInPlay(): ProjectState | null {
    return this._copyFromId || this._fromApproval || this._stateCode ? null : this._project;
  }

  /** Choose another…: back to the section's buttons; a name the pick filled in goes too. */
  private _clearProject(): void {
    this._projectSeq++;
    this._project = null;
    this._fromSample = false;
    if (this._projectName !== null && this.formData.name.trim() === this._projectName) this.formData.name = '';
    this._projectName = null;
    this.render();
  }

  validate(): boolean {
    this.errors = {};

    if (!this.formData.name.trim()) {
      this.errors.name = 'Workspace name is required';
    } else if (this.formData.name.trim().length > 100) {
      this.errors.name = 'Name must be 100 characters or less';
    }

    if (this.formData.description.length > 500) {
      this.errors.description = 'Description must be 500 characters or less';
    }

    return Object.keys(this.errors).length === 0;
  }

  async handleSubmit(e: Event): Promise<void> {
    e.preventDefault();

    if (this._isSubmitting || this._loadingSource) return;
    // A project still being read, or one that adds nothing: Create is off.
    const project = this._projectInPlay();
    if (project?.kind === 'reading' || project?.kind === 'refused') return;
    if (!this.validate()) {
      this.render();
      return;
    }

    this._isSubmitting = true;
    this.render();

    try {
      const name = this.formData.name.trim();
      const description = this.formData.description.trim();
      let workspace: { slug?: string; id: string };
      // Open as new workspace's message, once the copy opens, when it left font files out.
      let leftOutToast: ToastDetail | null = null;
      if (this._copyFromId) {
        // Copy Workspace and Duplicate, the owner's: the server copies every saved
        // file, the folders, the main and the canvas settings (2e step 4). Leaving
        // the workspace started saving its last edits: the copy waits for that.
        if (!this._sourceWorkspace) throw new Error('The workspace to copy could not be loaded.');
        await autosave.awaitPendingFlush();
        workspace = (await workspaceApi.copy(this._copyFromId, { name, description })) as typeof workspace;
      } else if (this._fromApproval) {
        // Open as new workspace: the approved files, each as text; past what a
        // create can send, the largest data files follow it (phase 3a).
        if (!this._forkFiles) throw new Error('The workspace to copy could not be loaded.');
        const { fontsLeftOut, ...fork } = this._forkFiles;
        workspace = await createWorkspace({
          name,
          description,
          ...fork,
          isPublic: false,
          preferences: this._newPreferences(),
        });
        leftOutToast = fontsLeftOutToast(fontsLeftOut);
      } else if (project?.kind === 'plan') {
        // A project folder or a .zip (2g): its files, empty folders and program list, as the page listed them.
        // Its font files (note 108) are stored after the create and named by hash.
        const { files, fonts, folders, entryPoints } = project.plan;
        workspace = await createWorkspace({
          name,
          description,
          files,
          fonts,
          folders,
          entryPoints,
          isPublic: false,
          preferences: this._newPreferences(),
        });
      } else {
        // From a state param, a picked template, or the empty boilerplate (just
        // `define ViewBox` and the canonical default PathLayer, no demo content).
        let code: string;
        if (this._stateCode) {
          code = this._stateCode;
        } else if (this.formData.template) {
          code = (examples as Record<string, string>)[this.formData.template] || emptyBoilerplate;
        } else {
          code = emptyBoilerplate;
        }
        // A blog sample's font files (Open in Playground; note 110, 5h): fetched from
        // the blog, checked as an upload is, in the font worker; the ones that can go in
        // are stored after the create and named by hash, as a project's are.
        const sample =
          this._stateCode && this._stateFonts.length > 0
            ? await readSampleFonts(this._stateFonts, async (bytes) => fontWorker.fontDetails(bytes))
            : null;
        if (sample && Object.keys(sample.fonts).length > 0) {
          workspace = await createWorkspace({
            name,
            description,
            files: { [MAIN]: { text: code } },
            fonts: sample.fonts,
            entryPoints: [MAIN],
            isPublic: false,
            preferences: this._newPreferences(),
          });
        } else {
          workspace = (await workspaceApi.create({
            name,
            description,
            code,
            // Always start private. Publishing happens via the overflow
            // menu (Make public) after the workspace exists.
            isPublic: false,
            preferences: this._newPreferences(),
          })) as typeof workspace;
        }
        leftOutToast = sampleFontsLeftOutToast(sample?.leftOut ?? []);
      }

      // Clean up import data before navigating away
      this._cleanupImport();

      // Navigate to the new workspace (with slug--id format)
      const slugId = buildWorkspaceSlugId(workspace.slug ?? null, workspace.id);
      navigateTo('/workspace/:slugId', { params: { slugId } });
      // The toast is the page's own (app-shell's), so it stays as the workspace opens.
      if (leftOutToast) document.dispatchEvent(new CustomEvent('show-toast', { detail: leftOutToast }));
    } catch (err: unknown) {
      console.error('Failed to create workspace:', err);
      this.errors.submit = (err as Error).message || 'Failed to create workspace';
      this.render();
    } finally {
      this._isSubmitting = false;
    }
  }

  /** A new workspace's canvas settings: the user's preferences, else the defaults. */
  private _newPreferences(): Record<string, unknown> {
    const prefs = (store.get('preferences') as Record<string, unknown> | undefined) || {};
    return {
      stroke: prefs.stroke || '#000000',
      strokeWidth: prefs.strokeWidth ?? 2,
      fillEnabled: prefs.fillEnabled ?? false,
      fill: prefs.fill || '#3498db',
      background: prefs.background || '#f5f5f5',
      gridEnabled: prefs.gridEnabled ?? true,
      gridColor: prefs.gridColor || '#cccccc',
      gridSize: prefs.gridSize ?? 20,
      toFixed: prefs.toFixed ?? null,
    };
  }

  handleCancel(): void {
    this._cleanupImport();
    navigateTo('/workspaces');
  }

  setupEventListeners(): void {
    const form = this.shadowRoot!.querySelector('form');
    if (!form) return;

    // Form submission
    form.addEventListener('submit', (e: Event) => this.handleSubmit(e));

    // Input changes
    form.addEventListener('input', (e: Event) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const { name, value, type } = target;
      // The import's file pickers have no name: they aren't form fields.
      if (!name) return;

      if (type === 'checkbox') {
        (this.formData as Record<string, unknown>)[name] = (target as HTMLInputElement).checked;
      } else if (type === 'number') {
        (this.formData as Record<string, unknown>)[name] = parseInt(value, 10) || 0;
      } else {
        (this.formData as Record<string, unknown>)[name] = value;
      }

      // Clear error on change
      if (this.errors[name]) {
        delete this.errors[name];
        this.updateFieldError(name);
      }

      // Update template preview
      if (name === 'template') {
        this.updateTemplatePreview();
      }
    });

    // Cancel button (the actions' own: the import's buttons are secondary buttons too)
    this.shadowRoot!.querySelector('.actions .secondary-btn')?.addEventListener('click', () => {
      this.handleCancel();
    });

    this._setupProjectListeners();
  }

  /** Or import a project (2g): the two pickers, the drop area, and Choose another…. */
  private _setupProjectListeners(): void {
    const root = this.shadowRoot!;
    const folderInput = root.querySelector<HTMLInputElement>('.pick-folder');
    const zipInput = root.querySelector<HTMLInputElement>('.pick-zip');
    // _takeProject reports its own failures on the page; this only keeps a bug from passing silently.
    const take = (label: string, pick: () => Promise<ProjectPick | PickRefusal> | ProjectPick | PickRefusal): void => {
      this._takeProject(label, pick).catch((err: unknown) => console.error('Failed to import the project:', err));
    };
    root.querySelector('[data-project="folder"]')?.addEventListener('click', () => folderInput?.click());
    root.querySelector('[data-project="zip"]')?.addEventListener('click', () => zipInput?.click());
    root.querySelector('[data-project="again"]')?.addEventListener('click', () => this._clearProject());
    folderInput?.addEventListener('change', () => {
      const files = Array.from(folderInput.files ?? []);
      folderInput.value = '';
      if (files.length === 0) return;
      const top = (files[0].webkitRelativePath || files[0].name).split('/')[0];
      take(top, () => pickFromFolderInput(files));
    });
    zipInput?.addEventListener('change', () => {
      const file = zipInput.files?.[0] ?? null;
      zipInput.value = '';
      if (!file) return;
      take(file.name, async () => pickFromZip(file));
    });

    const zone = root.querySelector<HTMLElement>('.drop-zone');
    if (!zone) return;
    const carriesFiles = (e: DragEvent): boolean =>
      !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const over = (e: DragEvent): void => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
      zone.classList.add('dragging');
    };
    zone.addEventListener('dragenter', over);
    zone.addEventListener('dragover', over);
    zone.addEventListener('dragleave', (e: DragEvent) => {
      if (!zone.contains(e.relatedTarget as Node | null)) zone.classList.remove('dragging');
    });
    zone.addEventListener('drop', (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      e.preventDefault();
      zone.classList.remove('dragging');
      // Taken while the drop lasts: after it, the browser empties what it carried.
      const drop = captureDrop(e.dataTransfer!);
      const first = drop.entries[0]?.name ?? drop.files[0]?.name ?? 'the project';
      take(first, async () => pickFromDrop(drop));
    });
  }

  /** The import section, idle: its lead, the two pickers (one on a touch screen) and the drop area. */
  private _importIdleHtml(): string {
    const touch = isTouch();
    const lead = touch
      ? 'A .zip made by Download workspace, or of a project folder from the CLI or VS Code.'
      : 'A project folder from the CLI or VS Code, or a .zip made by Download workspace.';
    const error = this._project?.kind === 'pick-error' ? this._project.message : null;
    return `
          <div class="form-section import-section">
            <h2>Or import a project</h2>
            <p class="import-lead">${lead} Its files, folders and program list come in as they are.</p>
            ${
              touch
                ? '<button type="button" class="secondary-btn" data-project="zip">Choose .zip…</button>'
                : `<div class="drop-zone">
              <div class="drop-buttons">
                <button type="button" class="secondary-btn" data-project="folder">Choose folder…</button>
                <button type="button" class="secondary-btn" data-project="zip">Choose .zip…</button>
              </div>
              <span class="hint">or drop a folder or a .zip here</span>
              <span class="drop-now">Drop to import this project</span>
            </div>`
            }
            ${touch ? '' : '<input class="pick-folder" type="file" webkitdirectory hidden tabindex="-1">'}
            <input class="pick-zip" type="file" accept=".zip,application/zip" hidden tabindex="-1">
            ${error ? `<div class="refused" role="alert"><p>${esc(error)}</p></div>` : ''}
          </div>`;
  }

  /** The import section with a project picked: being read, what comes in, or why nothing does. */
  private _importPickedHtml(project: Exclude<ProjectState, { kind: 'pick-error' }>): string {
    // A blog sample's files (Open in Playground): the same card, worded for a sample.
    const sample = this._fromSample;
    const heading = sample ? 'From the blog' : 'Import a project';
    // Choose another… in every state, reading included: a slow read is never a dead end.
    // A sample has no other to choose: its reader goes back to the post.
    const head = (title: string, what: string): string => {
      const icon =
        sample || title.endsWith('/') ? FILE_ICONS.folder : materialIcon('folder-zip', { size: 18, className: 'zip' });
      const again = sample
        ? ''
        : '<button type="button" class="linkish" data-project="again">Choose another…</button>';
      return `<div class="project-head">${icon}<span><b>${esc(title)}</b><span class="what">${esc(what)}</span></span>${again}</div>`;
    };
    if (project.kind === 'reading') {
      return `
          <div class="form-section import-section">
            <h2>${heading}</h2>
            <div class="project-card">${head(project.label, 'Reading…')}</div>
          </div>`;
    }
    if (project.kind === 'refused') {
      const { refusal } = project;
      return `
          <div class="form-section import-section">
            <h2>${heading}</h2>
            <div class="project-card">${head(refusal.title, refusal.what)}</div>
            <div class="refused" role="alert">
              <p>${esc(refusal.message).replace(PROJECT_FILE, codeHtml(PROJECT_FILE))}</p>
              ${refusal.said ? `<p class="said">${esc(refusal.said)}</p>` : ''}
            </div>
            ${this._notAddedHtml([], refusal.leftOut.map(leftOutHtml))}
          </div>`;
    }
    const { plan } = project;
    const rows = projectRowsHtml(plan);
    const renamed = plan.renamed.map((r) => `${codeHtml(r.from)} → ${codeHtml(r.to)}`);
    const notAdded = [
      ...plan.leftOut.map(leftOutHtml),
      ...plan.dropped.map((d) => droppedSentence(d, codeHtml)),
    ];
    return `
          <div class="form-section import-section">
            <h2>${heading}</h2>
            <div class="project-card">
              ${head(plan.title, plan.what)}
              <ul class="project-files">${rows.join('')}</ul>
              <div class="project-foot">${projectFootHtml(plan)}</div>
            </div>
            ${this._notAddedHtml(renamed, notAdded)}
          </div>`;
  }

  /** The names changed to fit, then what isn't added and why, under the upload's own heading. */
  private _notAddedHtml(renamed: string[], notAdded: string[]): string {
    const heading = linesHeading(renamed.length, notAdded.length);
    if (heading === null) return '';
    return `<div class="left-out"><div class="head">${esc(heading)}</div><ul>${[...renamed, ...notAdded]
      .map((line) => `<li>${line}</li>`)
      .join('')}</ul></div>`;
  }

  updateFieldError(fieldName: string): void {
    const input = this.shadowRoot!.querySelector(`[name="${fieldName}"]`) as HTMLElement | null;
    const errorEl = this.shadowRoot!.querySelector(`#${fieldName}-error`) as HTMLElement | null;

    if (input) {
      input.classList.toggle('error', !!this.errors[fieldName]);
    }
    if (errorEl) {
      errorEl.textContent = this.errors[fieldName] || '';
    }
  }

  updateTemplatePreview(): void {
    const preview = this.shadowRoot!.querySelector('.template-preview') as HTMLElement | null;
    if (!preview) return;

    if (this.formData.template && (examples as Record<string, string>)[this.formData.template]) {
      preview.textContent = (examples as Record<string, string>)[this.formData.template];
      preview.classList.remove('hidden');
    } else {
      preview.classList.add('hidden');
    }
  }

  render(): void {
    // Copy Workspace and Open as new workspace read alike: both copy a workspace.
    const isCopyMode = !!this._copyFromId || !!this._fromApproval;
    const isStateMode = !!this._stateCode;
    const isLoading = this._loadingSource;

    // Show loading state while fetching source workspace
    if (isLoading) {
      this.shadowRoot!.innerHTML = `
        <style>${styles}</style>
        <div class="form-container">
          <h1>Copy Workspace</h1>
          <p class="subtitle">Loading workspace data...</p>
          <div style="text-align: center; padding: 2rem; color: var(--text-secondary, #666);">
            Loading...
          </div>
        </div>
      `;
      return;
    }

    const templateOptions = Object.keys(examples as Record<string, string>)
      .map((key) => {
        const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
        return `<option value="${key}" ${this.formData.template === key ? 'selected' : ''}>${label}</option>`;
      })
      .join('');

    // Or import a project (2g): offered as + New Workspace reaches the page, not when it copies or opens code.
    const offersProject = !isCopyMode && !isStateMode;
    const project = offersProject ? this._projectInPlay() : null;
    const picked = project && project.kind !== 'pick-error' ? project : null;
    const projectBlocks = picked?.kind === 'reading' || picked?.kind === 'refused';

    const title = isCopyMode ? 'Copy Workspace' : 'New Workspace';
    const subtitle =
      isCopyMode && this._sourceWorkspace
        ? `Creating a copy of "${this.escapeHtml(this._sourceWorkspace.name)}"`
        : isStateMode
          ? 'Create a workspace from imported code'
          : picked
            ? this._fromSample
              ? 'Create a workspace from a blog sample'
              : 'Create a workspace from a project'
            : 'Create a new workspace to start building SVG paths';
    const submitText = this._isSubmitting
      ? isCopyMode
        ? 'Creating Copy...'
        : 'Creating...'
      : isCopyMode
        ? 'Create Copy'
        : 'Create Workspace';

    this.shadowRoot!.innerHTML = `
      <style>${styles}</style>

      <div class="form-container">
        <h1>${title}</h1>
        <p class="subtitle">${subtitle}</p>

        <form>
          <div class="form-section">
            <h2>Details</h2>

            <div class="form-group">
              <label for="name">Name *</label>
              <input
                type="text"
                id="name"
                name="name"
                value="${this.escapeHtml(this.formData.name)}"
                placeholder="My Awesome Pattern"
                class="${this.errors.name ? 'error' : ''}"
                autofocus
              >
              <span id="name-error" class="error-message">${this.errors.name || ''}</span>
            </div>

            <div class="form-group">
              <label for="description">Description</label>
              <textarea
                id="description"
                name="description"
                placeholder="Optional description of your workspace"
                class="${this.errors.description ? 'error' : ''}"
              >${this.escapeHtml(this.formData.description)}</textarea>
              <span id="description-error" class="error-message">${this.errors.description || ''}</span>
              <span class="hint">Brief description of what this workspace contains</span>
            </div>
          </div>

          ${
            offersProject && !picked
              ? `
          <div class="form-section">
            <h2>Starting Template</h2>

            <div class="form-group">
              <label for="template">Start from example</label>
              <select id="template" name="template">
                <option value="">Empty workspace</option>
                ${templateOptions}
              </select>
              <span class="hint">Choose an example to start with, or begin with an empty workspace</span>
            </div>

            <div class="template-preview ${this.formData.template ? '' : 'hidden'}">
              ${this.formData.template ? this.escapeHtml((examples as Record<string, string>)[this.formData.template] || '') : ''}
            </div>
          </div>
          `
              : ''
          }

          ${offersProject ? (picked ? this._importPickedHtml(picked) : this._importIdleHtml()) : ''}

          ${
            // Visibility is no longer set during workspace creation —
            // every new workspace starts private. Users publish later
            // via the overflow menu on the Workspaces page or in the
            // workspace breadcrumb (Make public / Make private). This
            // keeps the create form short and means the publishing
            // decision happens on a workspace that already has code,
            // not as a checkbox in the create dialog.
            ''
          }

          ${
            this.errors.submit
              ? `
            <div class="error-message" style="margin-bottom: 1rem;">
              ${this.escapeHtml(this.errors.submit)}
            </div>
          `
              : ''
          }

          <div class="actions">
            <button type="submit" class="primary-btn" ${this._isSubmitting || projectBlocks ? 'disabled' : ''}>
              ${submitText}
            </button>
            <button type="button" class="secondary-btn">Cancel</button>
          </div>
        </form>
      </div>
    `;

    this.setupEventListeners();
  }

  /**
   * Text for the page's markup, quotes included: the name goes into an
   * attribute (`value="…"`), and it can come from a picked folder or .zip, or
   * from someone's public workspace, so a `"` in it must not end the attribute.
   */
  escapeHtml(text: string | undefined): string {
    if (!text) return '';
    return esc(text);
  }
}

customElements.define('new-workspace-view', NewWorkspaceView);

export default NewWorkspaceView;
