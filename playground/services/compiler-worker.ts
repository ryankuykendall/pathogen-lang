// Compiler Worker Manager
// Manages Web Workers for async compilation with fallback to sync.
//
// Two independent clients live here (see `sharedCompiler` / `editorCompiler`
// at the bottom): the editor's per-keystroke compiles run on their own
// worker so that superseding or cancelling them never rejects a compile
// another caller (publish precheck, admin views) is waiting on.

import {
  decodeWoff2,
  extractFontReferences,
  extractFontReferencesFromCompileResult,
  extractUnknownFontDirectiveFamilies,
  fetchFontSubsetsForChars,
  fetchFontSubsetsForRanges,
  fileFontNotice,
  fontIdOf,
  hasSubsetSlices,
  getFetchedSubsetEntries,
  planFontDirectivesViaLibrary,
  resolveFontBinaries,
} from './font-loader.js';
import type {
  FontBinaryEntry,
  FontResolutionFailure,
  FontResolutionResult,
  FontWeightSubstitution,
} from './font-loader.js';
import { loadWorkspaceFontFiles } from './workspace-font-load.js';
import { isKnownGoogleFont } from '../utils/google-fonts.js';

import type { FontEntry } from './workspace-files.js';

declare const window: Window & { PathogenLang?: Record<string, Function> };

type CompilationType = 'compile' | 'compileWithContext';

type Lib = Window['PathogenLang'];
/** A compile's answer from the worker (src/compile-request.ts). */
type CompileResponse = Awaited<ReturnType<Lib['answerCompileRequest']>>;
/** A walk's recorded answers (src/host/recorded-host.ts), posted with the compile: the worker reads the imports again from them. */
type RecordedImports = NonNullable<NonNullable<Parameters<Lib['answerCompileRequest']>[0]['options']>['imports']>;
/** The editor's check of a data file (src/data-check.ts). */
type DataCheckRequest = Parameters<Lib['answerDataCheck']>[0];
/** A font request's answer (src/font-request.ts). */
type FontResponse = Awaited<ReturnType<Lib['answerFontRequest']>>;
type FontRequestType = FontResponse['type'];
export type FontDetailsAnswer = Extract<FontResponse, { type: 'fontDetails'; success: true }>['answer'];
/** An SVG file's details, or why it can't be read (src/svg-request.ts). */
type SvgDetailsResponse = ReturnType<Lib['answerSvgDetails']>;
export type SvgDetailsAnswer = Extract<SvgDetailsResponse, { success: true }>['answer'];
export type SvgFileDetails = Extract<SvgDetailsAnswer, { ok: true }>['details'];

/**
 * The WOFF2 decoder the worker loads with importScripts: the IIFE build of the
 * page's own (scripts/build-vendor.ts), beside it in /vendor/.
 */
const WOFF2_DECODER_URL = new URL('../vendor/woff2-decompress.iife.js', import.meta.url).href;
export type DataCheckResult = Extract<ReturnType<Lib['answerDataCheck']>, { success: true }>['result'];

/**
 * Rejection value for a request that was cancelled before the worker
 * answered: superseded by a newer compile, cancelled by the user, or torn
 * down with the worker. Callers test `error.name === 'CompileCancelled'`
 * rather than `instanceof` — the name survives bundling and clone boundaries.
 */
export class CompileCancelledError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(`Compile cancelled (${reason})`);
    this.name = 'CompileCancelled';
    this.reason = reason;
  }
}

interface PendingRequest {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  compilationId: number;
}

/**
 * A compile of one program in a workspace (project-docs/modules/
 * 51-phase-2c-plan.md, piece 4), passed as `options.workspace`. The main
 * thread walks its imports without reading a data file, and the worker reads
 * them again from that walk's answers (resolveWorkspaceImports).
 */
export interface WorkspaceCompileInput {
  /** Workspace path (no leading slash) → text, the compiled program's included. */
  files: ReadonlyMap<string, string>;
  folders?: readonly string[];
  /** The program compiled: a workspace path. */
  entry: string;
  /** How messages name the workspace. */
  label: string;
  /**
   * The workspace's font files by path (font files, note 109): an `@font`
   * line naming a file loads it through the CLI's loader. Absent for a
   * program with no workspace (a scratch link): such a line is skipped, with
   * its notice, as before.
   */
  fonts?: ReadonlyMap<string, FontEntry>;
  /** Reads a font file's bytes by its hash: this compile's own reader (the owner's, an admin's, a script's). */
  readFont?: (sha256: string) => Promise<Uint8Array>;
  /** What a font file's "not found" adds (the owner's editor: where to add it). */
  missingFontHint?: string;
}

/** One import that can't load (src/host/load-modules.ts ModuleLoadError). */
interface LoadError {
  message: string;
  file: string;
  line: number;
  column: number;
  /** About the whole line (a CSV row with too many cells): no column named. */
  wholeLine?: boolean;
  importedFrom: { file: string; line: number; column: number }[];
}

/**
 * Imports that can't load. The compile doesn't run, as in the CLI. The message
 * puts an error in the compiled program at its line (`Line 2, col 22: …`), so
 * the editor marks it, and one in another file under that file's name, then
 * the imports that led there (docs/modules.md "Errors in other files").
 */
export class WorkspaceLoadError extends Error {
  readonly loadErrors: readonly LoadError[];

  constructor(loadErrors: readonly LoadError[]) {
    super(loadErrors.map(describeLoadError).join('\n'));
    this.name = 'WorkspaceLoadError';
    this.loadErrors = loadErrors;
  }
}

/**
 * A failed compile's error, from the worker's answer: a WorkspaceLoadError
 * for imports that can't load, else the compile's own message. Either carries
 * the failure's placed diagnostics when the compile asked for them
 * (placeErrors), and the Font slices it needed (see recoverFontCoverage).
 */
function failureOf(
  response: Pick<CompileResponse, 'error' | 'loadErrors' | 'diagnostics' | 'fontCoverageRequests' | 'missingFontIds'>,
): Error {
  const { loadErrors, diagnostics, fontCoverageRequests, missingFontIds } = response;
  const error = loadErrors && loadErrors.length > 0 ? new WorkspaceLoadError(loadErrors) : new Error(response.error);
  return Object.assign(
    error,
    fontCoverageRequests ? { fontCoverageRequests } : {},
    diagnostics ? { diagnostics } : {},
    // Fonts the worker doesn't hold: sendRequest sends their bytes again.
    missingFontIds ? { missingFontIds } : {},
  );
}

/**
 * A compile's result, from the worker's answer. When the compile asked which
 * names its imported files lack (`importWarnings`: note 131), the answer's
 * list rides on the result, as its fonts' notices do.
 */
function resultOf(response: Pick<CompileResponse, 'result' | 'importWarnings'>): unknown {
  const { result, importWarnings } = response;
  return importWarnings && result && typeof result === 'object' ? Object.assign(result, { importWarnings }) : result;
}

function describeLoadError(error: LoadError): string {
  if (error.importedFrom.length === 0) return `Line ${error.line}, col ${error.column}: ${error.message}`;
  const label = (path: string): string => path.replace(/^\/+/, '');
  const column = error.wholeLine ? '' : `, col ${error.column}`;
  return [
    `${label(error.file)} line ${error.line}${column}: ${error.message}`,
    ...error.importedFrom.map((site) => `  imported from ${label(site.file)} line ${site.line}`),
  ].join('\n');
}

/** How a compile's family names are loaded beside its font files (note 109). */
export interface FontFamilyOptions {
  /** The workspace's font files were loaded (loadWorkspaceFontFiles): their lines get no "can't load" notice. */
  filesLoaded?: boolean;
  /** `family:weight` keys a font file provides: never asked of Google. */
  skip?: ReadonlySet<string>;
}

/** A file whose `@font` directives the compile loads: the program, then each file it imports. */
export interface FontSourceFile {
  source: string;
  /** The file's workspace path; null for the program compiled. */
  label: string | null;
}

/**
 * Walk the program's imports on the main thread, through an in-memory host
 * over the workspace's files that records every answer it gives
 * (window.PathogenLang.recordingHost + resolveModulesWithoutReadingData). No
 * data file is read as data here (phase 3b step 6: a 5 MB CSV takes about
 * 120 ms to read): the worker reads the imports again from these answers with
 * the CLI's loader, and says what can't load.
 *
 * The walk gives the files whose `@font` directives load: the program and
 * every module it imports. When it already finds an import that can't load,
 * no font is loaded: the worker's answer is that error, with any mistake
 * inside a data file. Without the library (a sync fallback before it loads)
 * the compile runs as one file.
 */
export async function resolveWorkspaceImports(
  source: string,
  workspace: WorkspaceCompileInput,
): Promise<{ imports?: RecordedImports; fontFiles: FontSourceFile[]; hasErrors: boolean }> {
  const lib = (window as { PathogenLang?: Partial<Lib> }).PathogenLang;
  if (!lib?.createMemoryProjectHost || !lib.recordingHost || !lib.resolveModulesWithoutReadingData) {
    return { fontFiles: [{ source, label: null }], hasErrors: false };
  }
  const entry = `/${workspace.entry}`;
  const recorded = lib.recordingHost(
    lib.createMemoryProjectHost(workspace.files, { label: workspace.label, folders: workspace.folders }),
  );
  const { graph, errors } = await lib.resolveModulesWithoutReadingData(source, { host: recorded.host, entry });
  return {
    imports: { entry, label: workspace.label, answers: recorded.answers },
    fontFiles: [
      { source, label: null },
      ...graph.order.map((path) => ({ source: graph.files.get(path)!.source, label: path.replace(/^\/+/, '') })),
    ],
    hasErrors: errors.length > 0,
  };
}

/**
 * One compiler worker plus its request bookkeeping. The worker is spawned
 * lazily on the first request and respawned after `cancelInFlight()` /
 * `terminate()`. Each font's bytes go to a worker once (note 109, decision
 * 5): later requests name it by id, and the worker keeps it parsed. A new
 * worker holds nothing, so the list of what was sent starts again with it.
 */
export class CompilerWorkerClient {
  readonly label: string;

  private worker: Worker | null = null;

  /**
   * Font ids sent with their bytes to the worker now running. A request still
   * out counts: the worker reads its messages in order. A worker that let a
   * font go answers `missingFontIds`, and the request goes again with bytes.
   */
  private delivered = new Set<string>();

  // Monotonic across respawns so a reply from any worker generation can be
  // matched unambiguously (and never collides with a newer request's id).
  private requestId = 0;

  private readonly pendingRequests = new Map<number, PendingRequest>();

  constructor(options: { label: string }) {
    this.label = options.label;
  }

  /** Number of requests posted to the worker and not yet answered. */
  get pendingCount(): number {
    return this.pendingRequests.size;
  }

  /**
   * Initialize the worker lazily
   */
  private initWorker(): Worker | null {
    if (this.worker) return this.worker;

    try {
      // Worker path is relative to the document's base URL
      // The <base href="/pathogen-lang/"> tag in production makes this work correctly
      // In dev (playground/index.html), we need the ../ prefix
      // In production build, the base tag handles the path
      const isDevPlayground = window.location.pathname.includes('/playground/');
      const workerPath = isDevPlayground ? '../dist/worker.worker.js' : 'dist/worker.worker.js';

      const w = new Worker(workerPath);
      this.worker = w;
      // A new worker holds no font (after a cancel, a crash or a terminate).
      this.delivered = new Set();

      w.onmessage = (event: MessageEvent<CompileResponse | FontResponse | SvgDetailsResponse>) => {
        const response = event.data;
        const pending = this.pendingRequests.get(response.id);

        if (pending) {
          this.pendingRequests.delete(response.id);
          // An SVG file's details: the answer says whether the file reads; a failure here is the request's own.
          if (response.type === 'svgDetails') {
            if (response.success) pending.resolve(response.answer);
            else pending.reject(new Error(response.error));
            return;
          }
          // A font request's answer is the response itself (fontRequest unpacks it).
          if (
            response.type === 'fontDetails' ||
            response.type === 'decodeWoff2' ||
            response.type === 'checkFontTables'
          ) {
            if (response.success) pending.resolve(response);
            else pending.reject(new Error(response.error));
            return;
          }
          // A failure keeps the Font slices it needed, so compileAs can fetch
          // them and retry (see recoverFontCoverage), and its placed diagnostics.
          if (response.success) pending.resolve(resultOf(response));
          else pending.reject(failureOf(response));
        }
      };

      w.onerror = (event: ErrorEvent) => {
        console.error(`[compiler-worker:${this.label}] Worker error:`, event);
        // A crashed worker is a failure, not a cancellation: reject with a
        // plain Error so callers surface it instead of swallowing it the way
        // they do a CompileCancelledError.
        const detail = event?.message ? `: ${event.message}` : '';
        this.rejectAllPending(new Error(`Worker error${detail}`));
        // Drop the worker so the next request spawns a fresh one.
        this.terminate();
      };

      return w;
    } catch (e) {
      console.warn(`[compiler-worker:${this.label}] Failed to initialize worker:`, e);
      return null;
    }
  }

  private rejectAllPending(error: Error): void {
    // Snapshot + clear before rejecting: a rejection handler may issue a new
    // request synchronously, and it must not be swept up in this pass.
    const pending = [...this.pendingRequests.values()];
    this.pendingRequests.clear();
    for (const p of pending) p.reject(error);
  }

  /**
   * Terminate the worker and clean up. Pending requests reject with
   * `CompileCancelledError('terminated')`.
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.rejectAllPending(new CompileCancelledError('terminated'));
  }

  /**
   * Abort whatever the worker is computing right now. A Web Worker runs its
   * messages serially and cannot be interrupted, so the only way to stop a
   * compile is to terminate the worker; the next request respawns it.
   *
   * Returns true when something was actually cancelled. With nothing pending
   * this is a no-op — no terminate, no respawn — so calling it before every
   * compile is free in the common case.
   */
  cancelInFlight(reason: string): boolean {
    if (this.pendingRequests.size === 0) return false;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.rejectAllPending(new CompileCancelledError(reason));
    return true;
  }

  /**
   * Send a compilation request to the worker, with its fonts: the bytes of
   * each the worker hasn't been sent (a copy, transferred), the rest by id.
   */
  private async sendRequest(
    type: CompilationType,
    source: string,
    compilationId: number,
    isStale: ((id: number) => boolean) | undefined,
    options?: Record<string, unknown>,
    fontBuffers?: FontBinaryEntry[],
  ): Promise<unknown> {
    // A request that is already stale (a newer compile started while the
    // caller awaited font fetches or a recompile pass) would only queue
    // wasted work behind the fresh one: refuse it before it reaches the worker.
    if (isStale?.(compilationId)) {
      throw new Error('Stale result');
    }

    const w = this.initWorker();

    // Fall back to sync if worker unavailable. Font buffers must be threaded
    // through the fallback too — silently dropping them here was the cause of
    // a misleading "PathBlock.fromGlyph() requires font data" error when the
    // worker failed to init (e.g. sandboxed-iframe context, CSP block).
    if (!w) {
      return fallbackSync(type, source, options, fontBuffers);
    }

    try {
      return await this.post(w, type, source, compilationId, isStale, options, fontBuffers, false);
    } catch (err) {
      if (!(err as { missingFontIds?: string[] }).missingFontIds?.length) throw err;
      // A newer compile started meanwhile: no 20 MB sent again for a result thrown away.
      if (isStale?.(compilationId)) throw new Error('Stale result');
      // The worker let a font go (or never got it): the request again, every font with its bytes.
      const again = this.initWorker();
      if (!again) return fallbackSync(type, source, options, fontBuffers);
      return this.post(again, type, source, compilationId, isStale, options, fontBuffers, true);
    }
  }

  private async post(
    w: Worker,
    type: CompilationType,
    source: string,
    compilationId: number,
    isStale: ((id: number) => boolean) | undefined,
    options: Record<string, unknown> | undefined,
    fontBuffers: FontBinaryEntry[] | undefined,
    allBytes: boolean,
  ): Promise<unknown> {
    const id = ++this.requestId;

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, {
        resolve: (result: unknown) => {
          // Check staleness before resolving
          if (isStale?.(compilationId)) {
            reject(new Error('Stale result'));
          } else {
            resolve(result);
          }
        },
        reject,
        compilationId,
      });

      const message: Record<string, unknown> = { id, type, source, options };
      const sent: string[] = [];
      try {
        if (fontBuffers && fontBuffers.length > 0) {
          const transfer: ArrayBuffer[] = [];
          message.fontBuffers = fontBuffers.map((fb) => {
            const fontId = fontIdOf(fb);
            if (!allBytes && this.delivered.has(fontId)) {
              return { family: fb.family, weight: fb.weight, style: fb.style, id: fontId };
            }
            sent.push(fontId);
            // A copy is transferred: the page keeps its bytes (the font-loader
            // cache, a workspace's fonts) for the preview, the PNG and the next
            // worker. Transferring the original would detach it.
            const buffer = fb.buffer.slice(0);
            transfer.push(buffer);
            return { ...fb, id: fontId, buffer };
          });
          w.postMessage(message, transfer);
        } else {
          w.postMessage(message);
        }
        // Sent: the worker reads its messages in order, so the next request may name these by id.
        for (const fontId of sent) this.delivered.add(fontId);
      } catch (err) {
        // Not sent (a copy or the message failed): nothing is out, and nothing was delivered.
        this.pendingRequests.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  /**
   * Compile source code to SVG path
   * @param source - The source code
   * @param compilationId - Current compilation ID
   * @param isStale - Function to check staleness
   * @param options - Compilation options (e.g. { toFixed: 2 })
   * @returns Promise resolving to compilation result
   */
  async compile(
    source: string,
    compilationId: number,
    isStale: ((id: number) => boolean) | undefined,
    options?: Record<string, unknown>,
  ): Promise<unknown> {
    return this.compileAs('compile', source, compilationId, isStale, options);
  }

  /**
   * Compile source code with context tracking
   * @param source - The source code
   * @param compilationId - Current compilation ID
   * @param isStale - Function to check staleness
   * @param options - Compilation options (e.g. { toFixed: 2 })
   * @returns Promise resolving to context compilation result
   */
  async compileWithContext(
    source: string,
    compilationId: number,
    isStale: ((id: number) => boolean) | undefined,
    options?: Record<string, unknown>,
  ): Promise<unknown> {
    return this.compileAs('compileWithContext', source, compilationId, isStale, options);
  }

  private async compileAs(
    type: CompilationType,
    source: string,
    compilationId: number,
    isStale: ((id: number) => boolean) | undefined,
    options?: Record<string, unknown>,
  ): Promise<unknown> {
    // A workspace's program: its imports are walked here, on the main thread,
    // without reading a data file, and posted as the walk's answers
    // (`imports`); the worker reads them again and compiles, or answers with
    // what can't load. Without a workspace, nothing changes.
    let compileOptions = options;
    let fontFiles: FontSourceFile[] = [{ source, label: null }];
    const workspace = options?.workspace as WorkspaceCompileInput | undefined;
    if (workspace) {
      const rest: Record<string, unknown> = { ...options };
      delete rest.workspace;
      const resolved = await resolveWorkspaceImports(source, workspace);
      compileOptions = resolved.imports ? { ...rest, imports: resolved.imports } : rest;
      // Imports that can't load stop the compile before it runs: no font is loaded for it.
      fontFiles = resolved.hasErrors ? [] : resolved.fontFiles;
    }
    // A workspace's font files load through the CLI's loader (note 109); a scratch program's are skipped.
    const fileLoad =
      workspace?.fonts && workspace.readFont
        ? await loadWorkspaceFontFiles(
            fontFiles,
            {
              fonts: workspace.fonts,
              readFont: workspace.readFont,
              ...(workspace.missingFontHint ? { missingFontHint: workspace.missingFontHint } : {}),
              texts: workspace.files,
              ...(workspace.folders ? { folders: workspace.folders } : {}),
              entry: workspace.entry,
              label: workspace.label,
            },
            // In the font worker, never on the page (note 109's gate; note 110).
            async (bytes) => fontWorker.decodeWoff2(bytes),
            // A font the reader refuses is an error at its @font line, as in the CLI (note 114).
            async (bytes) => fontWorker.checkFontTables(bytes),
          )
        : null;
    // Families a font file provides, at their weights: never looked up on Google.
    const fromFiles = new Set((fileLoad?.binaries ?? []).map((b) => `${b.family}:${b.weight}`));
    const families = await resolveFontsForFiles(fontFiles, { filesLoaded: fileLoad !== null, skip: fromFiles });
    const { failures, substitutions, sourceError } = families;
    const binaries = [...(fileLoad?.binaries ?? []), ...families.binaries];
    const notices = [...(fileLoad?.notices ?? []), ...families.notices];
    // A failed compile keeps this compile's font notices (a skipped file
    // path, a substituted weight): they explain errors such as "no fonts were
    // loaded", and the workspace shows them instead of clearing the banner.
    const withFontNotices = (err: unknown): unknown =>
      err && typeof err === 'object'
        ? Object.assign(err, { fontNotices: notices, fontSubstitutions: substitutions })
        : err;
    if (sourceError) {
      throw withFontNotices(new Error(sourceError));
    }
    // A font file the CLI couldn't load stops the compile, as in the CLI (note 102, answer 2a).
    if (fileLoad?.error) {
      throw withFontNotices(new Error(fileLoad.error));
    }
    if (failures.length > 0) {
      throw withFontNotices(new Error(formatFontFailures(failures)));
    }
    const withSubsets = appendCachedSubsetEntries(binaries);
    const recompile = async (bins: FontBinaryEntry[]) =>
      this.sendRequest(type, source, compilationId, isStale, compileOptions, bins);
    try {
      const {
        first,
        binaries: startBinaries,
        notices: retryNotices,
      } = await recoverFontCoverage(recompile, withSubsets);
      const glyphPass = await resolveMissingGlyphSubsets(first, recompile, startBinaries);
      const post = await resolvePostCompileFonts(glyphPass.result, glyphPass.binaries);
      return attachFontDiagnostics(
        glyphPass.result,
        post.binaries,
        [...substitutions, ...post.substitutions],
        [...notices, ...retryNotices, ...glyphPass.notices],
      );
    } catch (err) {
      // Imports that can't load are what's wrong: no font notice goes with them.
      throw err instanceof WorkspaceLoadError ? err : withFontNotices(err);
    }
  }

  /**
   * Check a data file in this client's worker (src/data-check.ts): its text
   * read once for each way the workspace's imports read it. Never cancelled
   * or stale-checked here: the editor drops an answer for a text it no longer
   * shows. With no worker, it runs on this thread, as the worker's code.
   */
  async checkData(request: Omit<DataCheckRequest, 'id' | 'type'>): Promise<DataCheckResult> {
    const w = this.initWorker();
    if (!w) {
      // No worker (a page that can't start one): the page reads the file, as its compile does then.
      const lib = window.PathogenLang as unknown as Lib;
      const response = lib.answerDataCheck({ ...request, id: 0, type: 'checkData' });
      if (!response.success) throw new Error(response.error);
      return response.result;
    }
    const id = ++this.requestId;
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, {
        resolve: (result) => resolve(result as DataCheckResult),
        reject,
        compilationId: 0,
      });
      w.postMessage({ ...request, id, type: 'checkData' });
    });
  }

  /**
   * An SVG file's details, read in this client's worker (src/svg-request.ts;
   * SVG import, note 118 decisions 5 to 7): what its view shows and its
   * editors read, or why the file can't be read. The page never reads an SVG
   * file, so a 5 MB one never holds it. With no worker, it runs on this thread,
   * as the worker's code, as a compile does then.
   */
  async svgDetails(text: string): Promise<SvgDetailsAnswer> {
    const w = this.initWorker();
    if (!w) {
      const lib = window.PathogenLang as unknown as Lib;
      const response = lib.answerSvgDetails({ id: 0, type: 'svgDetails', text });
      if (!response.success) throw new Error(response.error);
      return response.answer;
    }
    const id = ++this.requestId;
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, {
        resolve: (result) => resolve(result as SvgDetailsAnswer),
        reject,
        compilationId: 0,
      });
      w.postMessage({ id, type: 'svgDetails', text });
    });
  }

  /**
   * A font file's details, read in the worker (font files, note 110): its own
   * name, style, weight, characters and license, or the loader's problem with
   * it. A 20 MB font is never parsed on the page.
   */
  async fontDetails(bytes: Uint8Array): Promise<FontDetailsAnswer> {
    const response = await this.fontRequest('fontDetails', bytes);
    if (response.type !== 'fontDetails') throw new Error('a font request answered as another');
    return response.answer;
  }

  /** A WOFF2 file decoded in the worker, to the TrueType or OpenType font inside it. */
  async decodeWoff2(bytes: Uint8Array): Promise<Uint8Array> {
    const response = await this.fontRequest('decodeWoff2', bytes);
    if (response.type !== 'decodeWoff2') throw new Error('a font request answered as another');
    return response.bytes;
  }

  /**
   * Whether the font reader can read a font's tables, asked in the worker
   * (the loader's checkFontTables, note 114): null, or the end of the `@font`
   * line's error, as the CLI gives it. A font of 20 MB takes the reader
   * about 0.2 s, never on the page. The loader keeps each font's answer.
   */
  async checkFontTables(bytes: Uint8Array): Promise<string | null> {
    const response = await this.fontRequest('checkFontTables', bytes);
    if (response.type !== 'checkFontTables') throw new Error('a font request answered as another');
    return response.problem;
  }

  private async fontRequest(
    type: FontRequestType,
    bytes: Uint8Array,
  ): Promise<Extract<FontResponse, { success: true }>> {
    const w = this.initWorker();
    if (!w) {
      // No worker: the page answers, with its own decoder.
      const lib = window.PathogenLang as unknown as Lib;
      const response = await lib.answerFontRequest({ id: 0, type, bytes }, () => decodeWoff2);
      if (!response.success) throw new Error(response.error);
      return response;
    }
    const id = ++this.requestId;
    // A copy goes: the page keeps its own bytes (fontFileBytes's, which decodes are kept by).
    const copy = bytes.slice();
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, {
        resolve: (result) => resolve(result as Extract<FontResponse, { success: true }>),
        reject,
        compilationId: 0,
      });
      w.postMessage({ id, type, bytes: copy, decoderUrl: WOFF2_DECODER_URL }, [copy.buffer]);
    });
  }

  /**
   * Check if the worker is available
   * @returns Whether a worker is available
   */
  isWorkerAvailable(): boolean {
    return this.worker !== null || typeof Worker !== 'undefined';
  }
}

/**
 * The compiler every non-editor caller uses (publish precheck, admin
 * moderation + thumbnails). Never cancelled by editor activity.
 */
export const sharedCompiler = new CompilerWorkerClient({ label: 'shared' });

/**
 * The editor's compiler. Only `workspace-view.updatePreview` sends to it, so
 * cancelling its in-flight work (a superseding keystroke, the Cancel button)
 * can never reject a request another caller is awaiting.
 */
export const editorCompiler = new CompilerWorkerClient({ label: 'editor' });

/**
 * The compiler for the programs the preview doesn't show, drawn small in the
 * program chip's list (2d, step 5b; services/program-drawings.ts). Its own
 * worker, so stopping a compile there (an edit to that program) never rejects
 * the editor's compile or the publish precheck. It starts with the first such
 * compile, so only a workspace with two programs or more has one.
 */
export const programsCompiler = new CompilerWorkerClient({ label: 'programs' });

/**
 * The editor's check of an open data file (phase 3b step 6b), on a worker of
 * its own: a compile cancelled by a keystroke never takes a check with it,
 * and reading a large file never waits behind a compile. It starts with the
 * first data file opened.
 */
export const dataChecker = new CompilerWorkerClient({ label: 'data' });

/**
 * Font files' details and WOFF2 decodes (font files, note 110), on a worker of
 * their own: never cancelled by a keystroke's compile, and a 20 MB font's
 * parse or decode never holds the page or a compile. It starts with the first
 * font that needs it.
 */
export const fontWorker = new CompilerWorkerClient({ label: 'fonts' });

/** @see CompilerWorkerClient.compile — on the shared instance. */
export async function compile(
  source: string,
  compilationId: number,
  isStale: ((id: number) => boolean) | undefined,
  options?: Record<string, unknown>,
): Promise<unknown> {
  return sharedCompiler.compile(source, compilationId, isStale, options);
}

/** @see CompilerWorkerClient.compileWithContext — on the shared instance. */
export async function compileWithContext(
  source: string,
  compilationId: number,
  isStale: ((id: number) => boolean) | undefined,
  options?: Record<string, unknown>,
): Promise<unknown> {
  return sharedCompiler.compileWithContext(source, compilationId, isStale, options);
}

/** Terminate the shared worker and clean up. */
export function terminateWorker(): void {
  sharedCompiler.terminate();
}

/** Whether the shared worker is available. */
export function isWorkerAvailable(): boolean {
  return sharedCompiler.isWorkerAvailable();
}

let _fallbackWarned = false;

/**
 * Fallback to synchronous compilation using the global library.
 *
 * Builds a FontRegistry from any provided fontBuffers and passes it as
 * `options.fonts` so the evaluator can resolve `PathBlock.fromGlyph()`
 * against the same fonts the worker would have used. Without this,
 * sandboxed-iframe / CSP-restricted environments where the Worker fails
 * to init silently dropped fonts, surfacing as "requires font data".
 *
 * Exported for unit tests.
 */
export async function fallbackSync(
  type: CompilationType,
  source: string,
  options?: Record<string, unknown>,
  fontBuffers?: FontBinaryEntry[],
): Promise<unknown> {
  const lib = window.PathogenLang;
  if (!lib) {
    throw new Error('PathogenLang library not loaded');
  }

  if (!_fallbackWarned) {
    console.warn(
      '[compiler-worker] Web Worker unavailable; using main-thread sync fallback. ' +
        'Compiles will block the UI thread.',
    );
    _fallbackWarned = true;
  }

  let compileOptions = options;
  if (fontBuffers && fontBuffers.length > 0) {
    if (typeof lib.createFontRegistry !== 'function' || typeof lib.addFont !== 'function') {
      throw new Error(
        'PathogenLang global is missing font registry helpers; rebuild with `npm run build`.',
      );
    }
    if (typeof lib.ensureOpentype === 'function') {
      // opentype.js is lazy-loaded by the evaluator; the worker normally
      // takes care of this. In the main-thread fallback we await it once
      // so the synchronous getOpentype() call inside the evaluator
      // doesn't throw "opentype.js not loaded".
      await lib.ensureOpentype();
    }
    const registry = lib.createFontRegistry();
    for (const fb of fontBuffers) {
      // `partial` as the worker passes it (src/worker.ts): without it, Font.*
      // on a family served in slices would see only the slices loaded so far.
      lib.addFont(registry, fb.family, fb.weight, fb.style, fb.buffer, fb.unicodeRanges, fb.partial);
    }
    compileOptions = { ...(options ?? {}), fonts: registry };
  }

  // A page served with a library older than the worker's own answer compiles as it did.
  if (typeof lib.answerCompileRequest !== 'function') {
    return type === 'compile' ? lib.compile(source, compileOptions) : lib.compileWithContext(source, compileOptions);
  }
  // The worker's own answer (src/compile-request.ts), so a workspace's imports
  // are read the same way here: from the walk's answers, data files included.
  const response = await lib.answerCompileRequest({ id: 0, type, source, options: compileOptions });
  if (response.success) return resultOf(response);
  throw failureOf(response);
}

/**
 * Resolve font binaries from source code before compilation.
 * Only fetches fonts that aren't already cached. Per-font failures are
 * collected in `failures` (not thrown) so the caller can decide how to
 * surface them — see `compile` / `compileWithContext` below, which
 * promote them to a compilation error.
 *
 * Failure and notice modes detected here:
 *
 * 1. **Unresolvable identifier**: `@font someVar;` where the variable isn't
 *    a top-level string literal. Detected without hitting the network.
 * 2. **Malformed directive**: source mentions `@font` but neither
 *    `extractFontReferences` nor `extractUnknownFontDirectiveFamilies`
 *    matched (hidden NBSP / zero-width chars, missing quotes, etc.).
 *    Surfaced as the legacy "not recognized" failure, no network.
 * 3. **Fetch failure**: any well-formed family that fails to resolve at the
 *    CDN — handled inside `resolveFontBinaries`. For families outside the
 *    curated list the fetch IS the existence probe (css2 serves any
 *    published Google Font); its failure message is rewritten here because
 *    css2 errors are CORS-opaque and can't distinguish "no such font" from
 *    a network failure.
 * 4. **Uncurated success** (notice, non-fatal): a family outside the curated
 *    picker list that Google Fonts served anyway — reported so the user
 *    knows they've left the curated set.
 *
 * With the library loaded, the shared plan (`planFontDirectives`, the same
 * function the CLI and VS Code run) comes first:
 *
 * 5. **Source mistakes** (`sourceError`): `@font "serif"`, a bare file name,
 *    a web address, `@font` inside a block, an unresolvable identifier — the
 *    CLI's message at the directive's line, thrown as the compile error.
 * 6. **File paths** (notice, non-fatal): the playground can't read files
 *    yet, so the directive is skipped with a warning that suggests a family.
 *
 * Exported for unit tests.
 */
export async function resolveFontsForSource(
  source: string,
  /** The file's workspace path, for a file the compiled program imports; its mistakes are named by it. */
  label: string | null = null,
  options: FontFamilyOptions = {},
): Promise<FontResolutionResult & { notices: string[]; sourceError?: string }> {
  const plan = planFontDirectivesViaLibrary(source);
  if (plan && plan.errors.length > 0) {
    // Every mistake, one per line, as the CLI and the VS Code preview list
    // them; the first leads with its position so the editor marks its line.
    // One in an imported file says which file instead, so no line in the
    // open file is marked for it.
    const at = label === null ? 'Line' : `${label} line`;
    const sourceError = plan.errors
      .map((e) =>
        e.line !== undefined
          ? `${at} ${e.line}${e.column !== undefined ? `, col ${e.column}` : ''}: ${e.message}`
          : label === null
            ? e.message
            : `${label}: ${e.message}`,
      )
      .join('\n');
    return { binaries: [], failures: [], substitutions: [], notices: [], sourceError };
  }
  // A workspace's font files loaded (loadWorkspaceFontFiles): no "outside a workspace" notice.
  const fileNotices =
    plan && !options.filesLoaded
      ? plan.directives.filter((d) => d.kind === 'file').map((d) => fileFontNotice(d.source))
      : [];
  const withFileNotices = (
    result: FontResolutionResult & { notices: string[] },
  ): FontResolutionResult & { notices: string[] } =>
    fileNotices.length > 0 ? { ...result, notices: [...fileNotices, ...result.notices] } : result;

  // A family a font file provides, at that weight, isn't asked of Google.
  const refs = extractFontReferences(source, plan).filter((r) => !options.skip?.has(`${r.family}:${r.weight ?? 400}`));
  const unknownDirectives = extractUnknownFontDirectiveFamilies(source, plan);

  const unknownFailures = unknownDirectives
    .filter((u) => u.kind === 'unresolved-identifier')
    .map((u) => ({
      family: u.family,
      weight: u.weight ?? 0,
      reason:
        `@font references variable '${u.family}', which is not a top-level string variable. ` +
        `Declare it at the top level: const ${u.family} = "Family Name";`,
    }));

  // Resolved-but-uncurated families are probed via the normal fetch path
  // (they're already in `refs`); success downgrades to a notice below.
  const uncuratedFamilies = new Set(
    unknownDirectives.filter((u) => u.kind === undefined).map((u) => u.family),
  );

  if (refs.length === 0 && unknownFailures.length === 0) {
    // A well-formed directive that produced neither a ref nor a failure was
    // deliberately skipped (file path, or an identifier resolved to a file
    // path) — only fire the "not recognized" fallback when no directive
    // form matched at all.
    const wellFormed =
      /@font\s+["'][^"']+["']/.test(source) || /@font\s+[A-Za-z_]\w*(?:\s+\d+)?\s*;?/.test(source);
    // With the shared plan the parser has already read every directive, so
    // this guess (for sources that don't parse yet) isn't needed.
    if (!plan && !wellFormed && /@font\b/.test(source)) {
      const sample = (source.match(/@font[^\n]{0,80}/) ?? [''])[0].trim();
      return {
        binaries: [],
        failures: [
          {
            family: '(unrecognized @font)',
            weight: 0,
            reason:
              `Source contains an @font directive but it was not recognized. ` +
              `Expected: @font "Family Name" 400; — got: ${sample}. ` +
              `Check for hidden characters (NBSP, zero-width space) or missing quotes around the family name.`,
          },
        ],
        substitutions: [],
        notices: [],
      };
    }
    return withFileNotices({ binaries: [], failures: [], substitutions: [], notices: [] });
  }

  if (refs.length === 0) {
    return withFileNotices({ binaries: [], failures: unknownFailures, substitutions: [], notices: [] });
  }

  const resolved = await resolveFontBinaries(refs);
  const { notices, failures } = annotateUncuratedResolution(resolved, uncuratedFamilies);

  return withFileNotices({
    binaries: resolved.binaries,
    failures: [...unknownFailures, ...failures],
    substitutions: resolved.substitutions,
    notices,
  });
}

/**
 * The `@font` directives of every file a compile reads: the program, then the
 * files it imports (a library may load a font for its fns). Each file is
 * planned and fetched as `resolveFontsForSource` does one, and the results
 * merge: the same family, weight and style loaded by two files is one binary.
 * The first file with a mistake in its directives stops the compile, named by
 * that file. One file compiles exactly as before.
 *
 * Exported for unit tests.
 */
export async function resolveFontsForFiles(
  files: readonly FontSourceFile[],
  options: FontFamilyOptions = {},
): Promise<FontResolutionResult & { notices: string[]; sourceError?: string }> {
  if (files.length === 1) return resolveFontsForSource(files[0].source, files[0].label, options);
  const results = await Promise.all(files.map(async (f) => resolveFontsForSource(f.source, f.label, options)));
  const withError = results.find((r) => r.sourceError !== undefined);
  if (withError) return { binaries: [], failures: [], substitutions: [], notices: [], sourceError: withError.sourceError };
  const unique = <T>(items: T[], key: (item: T) => string): T[] => {
    const seen = new Set<string>();
    return items.filter((item) => {
      const k = key(item);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  return {
    binaries: unique(
      results.flatMap((r) => r.binaries),
      (b) => `${b.family}|${b.weight}|${b.style}|${b.subsetUrl ?? ''}`,
    ),
    failures: unique(
      results.flatMap((r) => r.failures),
      (f) => `${f.family}|${f.weight}|${f.reason}`,
    ),
    substitutions: unique(
      results.flatMap((r) => r.substitutions),
      (s) => `${s.family}|${s.requested}|${s.used}`,
    ),
    notices: unique(
      results.flatMap((r) => r.notices),
      (n) => n,
    ),
  };
}

/**
 * Classify the outcome of probing families outside the curated list.
 * Exported for unit tests — this is where the user-facing message text lives.
 *
 * - A loaded uncurated family becomes a non-fatal notice.
 * - An uncurated fetch failure gets its reason rewritten: css2 failures are
 *   CORS-opaque ("Failed to fetch"), so for a family we have no catalog
 *   entry for, a failure means either the font doesn't exist or the network
 *   is down — say so instead of leaking the raw reason. Generic-family
 *   rejections (code: 'generic-family') already carry a precise message.
 */
export function annotateUncuratedResolution(
  resolved: Pick<FontResolutionResult, 'binaries' | 'failures'>,
  uncuratedFamilies: Set<string>,
): { notices: string[]; failures: FontResolutionFailure[] } {
  const notices: string[] = [];
  for (const family of uncuratedFamilies) {
    if (resolved.binaries.some((b) => b.family === family)) {
      notices.push(`"${family}" is not in the curated font list; loaded directly from Google Fonts.`);
    }
  }

  const failures = resolved.failures.map((f) =>
    isKnownGoogleFont(f.family) || f.code === 'generic-family'
      ? f
      : {
          ...f,
          reason:
            `Could not load "${f.family}" from Google Fonts — the font was not found, ` +
            `or the network request failed. Check the spelling against fonts.google.com, ` +
            `or open the font picker for the curated list. (${f.reason})`,
        },
  );

  return { notices, failures };
}

/**
 * Format a list of font-resolution failures as a multi-line error message
 * suitable for the playground error panel.
 *
 * Policy: any failure aborts the compile rather than rendering a partial
 * SVG with missing glyphs. A program declaring `@font "X"` has explicitly
 * asked for X; silently dropping X (the previous behavior) produced a
 * misleading downstream "PathBlock.fromGlyph() requires font data" error
 * far from the actual cause. Fail at the resolution boundary instead.
 */
function formatFontFailures(failures: FontResolutionResult['failures']): string {
  const lines = failures.map((f) => `  - ${f.family} ${f.weight}: ${f.reason}`).join('\n');
  return `Failed to load fonts referenced by @font directive:\n${lines}`;
}

/**
 * Include any previously fetched subset slices alongside the primary
 * binaries so steady-state compiles of a CJK program carry full coverage up
 * front and skip the missing-glyph recompile below.
 */
function appendCachedSubsetEntries(input: FontBinaryEntry[]): FontBinaryEntry[] {
  // A family Google serves in slices is marked partial on its primary entry,
  // so the Font namespace knows to ask for the slices it needs. A font file is
  // whole, whatever a Google family of its name does (note 109).
  const binaries = input.map((b) =>
    !b.subsetUrl && !b.fromFile && hasSubsetSlices(b.family, b.weight) ? { ...b, partial: true } : b,
  );
  const extras: FontBinaryEntry[] = [];
  for (const b of binaries) {
    if (b.subsetUrl || b.fromFile) continue; // already a subset slice, or a whole font file
    for (const entry of getFetchedSubsetEntries(b.family, b.weight)) {
      const seen = [...binaries, ...extras].some(
        (x) => x.family === entry.family && x.weight === entry.weight && x.subsetUrl === entry.subsetUrl,
      );
      if (!seen) extras.push(entry);
    }
  }
  return extras.length > 0 ? [...binaries, ...extras] : binaries;
}

/** Entries of `fetched` not already in `current` (or earlier in `fetched`), by slice identity. */
function newBinaryEntries(current: FontBinaryEntry[], fetched: FontBinaryEntry[]): FontBinaryEntry[] {
  const out: FontBinaryEntry[] = [];
  for (const entry of fetched) {
    const seen = [...current, ...out].some(
      (b) => b.family === entry.family && b.weight === entry.weight && b.subsetUrl === entry.subsetUrl,
    );
    if (!seen) out.push(entry);
  }
  return out;
}

/**
 * Missing-glyph and font-coverage resolution. The initial load fetches only
 * the primary (latin) slice of a Google Fonts family, but which characters a
 * program needs is only known at eval time:
 *   - `missingGlyphs`: fromGlyph / toPathBlock text no loaded buffer covers →
 *     fetch the slices covering those characters;
 *   - `fontCoverageRequests`: Font.info / Font.characters / Font.glyphs read a
 *     sliced family (docs/fonts.md) → fetch the slices overlapping the
 *     requested ranges, or all of them for a null range.
 * Then recompile with the augmented set. Capped at 2 passes and gated on
 * progress (new entries fetched), so a font that genuinely lacks the
 * characters terminates immediately — its result keeps the evaluator's
 * [warn] logs. `notices` feed the warning banner (whole-font loads, slices
 * that failed).
 *
 * Exported for unit tests.
 */
export async function resolveMissingGlyphSubsets(
  result: unknown,
  recompile: (binaries: FontBinaryEntry[]) => Promise<unknown>,
  binaries: FontBinaryEntry[],
): Promise<{ result: unknown; binaries: FontBinaryEntry[]; notices: string[] }> {
  let currentResult = result;
  let currentBinaries = binaries;
  const notices: string[] = [];

  for (let pass = 0; pass < 2; pass++) {
    if (!currentResult || typeof currentResult !== 'object') break;
    const fetched = await fetchForFontReports(currentResult, currentBinaries);
    notices.push(...fetched.notices);
    if (fetched.newEntries.length === 0) break; // nothing fetchable — warnings stand
    currentBinaries = [...currentBinaries, ...fetched.newEntries];
    currentResult = await recompile(currentBinaries);
  }

  return { result: currentResult, binaries: currentBinaries, notices };
}

type FontReports = {
  missingGlyphs?: { family: string; weight: number; chars: string[] }[];
  fontCoverageRequests?: { family: string; weight: number; ranges: [number, number][] | null }[];
};

/**
 * Fetch the slices a compile result (or a failed compile's error) asked for:
 * its missing glyphs and its Font-namespace coverage requests. Returns the
 * entries not already in `current`, plus warning-banner notices.
 */
async function fetchForFontReports(
  source: unknown,
  current: FontBinaryEntry[],
): Promise<{ newEntries: FontBinaryEntry[]; notices: string[] }> {
  const r = source as FontReports;
  // A font file's family, at its weight, is never Google's to fill in: its missing glyphs stay missing (note 109).
  const fromFile = new Set(current.filter((b) => b.fromFile).map((b) => `${b.family}:${b.weight}`));
  const ownedByGoogle = (q: { family: string; weight: number }): boolean => !fromFile.has(`${q.family}:${q.weight}`);
  const reports = (Array.isArray(r.missingGlyphs) ? r.missingGlyphs : []).filter(ownedByGoogle);
  const requests = (Array.isArray(r.fontCoverageRequests) ? r.fontCoverageRequests : []).filter(ownedByGoogle);
  const fetched: FontBinaryEntry[] = [];
  const notices: string[] = [];
  for (const report of reports) {
    fetched.push(...(await fetchFontSubsetsForChars(report.family, report.weight, report.chars)).entries);
  }
  for (const request of requests) {
    const got = await fetchFontSubsetsForRanges(request.family, request.weight, request.ranges);
    fetched.push(...got.entries);
    if (request.ranges === null && got.newlyFetched > 0) {
      notices.push(
        `Loaded all ${got.sliceCount} slices of "${request.family}" from Google Fonts ` +
          `(${(got.newBytes / (1024 * 1024)).toFixed(1)} MB) for a Font call that needs the whole font.`,
      );
    }
    if (got.failed > 0) {
      notices.push(
        `${got.failed} of ${got.sliceCount} slices of "${request.family}" could not be loaded; Font results may be incomplete.`,
      );
    }
  }
  return { newEntries: newBinaryEntries(current, fetched), notices };
}

/**
 * First compile, with recovery: a program can fail *because* a Font call
 * ran before the slices it needs were loaded — e.g. it indexes
 * `Font.glyphs(styles, "Cyrillic")[0]`, which is empty while only the latin
 * slice is present. The evaluator attaches the call's slice requests to the
 * error; fetch them and compile again (up to twice, for a later call that
 * depends on the first). When nothing new can be fetched, the program's own
 * error stands.
 *
 * Exported for unit tests.
 */
export async function recoverFontCoverage(
  recompile: (binaries: FontBinaryEntry[]) => Promise<unknown>,
  binaries: FontBinaryEntry[],
): Promise<{ first: unknown; binaries: FontBinaryEntry[]; notices: string[] }> {
  let current = binaries;
  const notices: string[] = [];
  for (let attempt = 0; ; attempt++) {
    try {
      return { first: await recompile(current), binaries: current, notices };
    } catch (err) {
      const requests = (err as FontReports).fontCoverageRequests;
      if (attempt >= 2 || !Array.isArray(requests) || requests.length === 0) throw err;
      const fetched = await fetchForFontReports({ fontCoverageRequests: requests }, current);
      notices.push(...fetched.notices);
      if (fetched.newEntries.length === 0) throw err;
      current = [...current, ...fetched.newEntries];
    }
  }
}

/**
 * Tier-2 font resolution: after a successful compile, extract the *resolved*
 * font-family/font-weight values from the result's layers and fetch any
 * binaries the pre-compile source scan missed (variable- or expression-valued
 * font-family). Per-family failures are silently dropped — these are
 * style-derived references, subject to the same per-keystroke policy as the
 * raw-source style-block scan. No recompile is needed: compile-time font
 * consumers (fromGlyph/toPathBlock) throw when their family is missing, so a
 * compile that succeeded only needs these binaries for iframe @font-face
 * injection.
 */
async function resolvePostCompileFonts(
  result: unknown,
  binaries: FontBinaryEntry[],
): Promise<{ binaries: FontBinaryEntry[]; substitutions: FontWeightSubstitution[] }> {
  if (!result || typeof result !== 'object') return { binaries, substitutions: [] };
  const postRefs = extractFontReferencesFromCompileResult(
    result as { layers?: { styles?: Record<string, string> }[] },
  );
  // A font file's family at its weight is among `binaries`, so it's never asked of Google (note 109).
  const missing = postRefs.filter(
    (r) => !binaries.some((b) => b.family === r.family && b.weight === (r.weight ?? 400)),
  );
  if (missing.length === 0) return { binaries, substitutions: [] };
  const extra = await resolveFontBinaries(missing);
  if (extra.failures.length > 0) {
    console.debug('[pathogen] post-compile font fetches failed:', extra.failures);
  }
  return { binaries: [...binaries, ...extra.binaries], substitutions: extra.substitutions };
}

/**
 * Attach the host-side font binaries, weight substitutions, and notices to
 * the compile result: binaries feed the preview iframe's `@font-face` data
 * URIs (see playground/components/svg-preview-pane.ts); substitutions and
 * notices (e.g. "not in the curated font list") feed the non-fatal warning
 * banner in workspace-view.
 *
 * The binaries here are the cached references (not the transferred copies);
 * the host always keeps the originals, so reading them post-compile is safe.
 */
function attachFontDiagnostics(
  result: unknown,
  binaries: FontBinaryEntry[],
  substitutions: FontWeightSubstitution[],
  notices: string[] = [],
): unknown {
  if (result && typeof result === 'object') {
    const r = result as {
      fontBinaries?: FontBinaryEntry[];
      fontSubstitutions?: FontWeightSubstitution[];
      fontNotices?: string[];
    };
    r.fontBinaries = binaries;
    r.fontSubstitutions = substitutions;
    r.fontNotices = notices;
  }
  return result;
}

export default {
  compile,
  compileWithContext,
  terminateWorker,
  isWorkerAvailable,
};
