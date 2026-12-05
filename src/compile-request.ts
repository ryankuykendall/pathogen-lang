/**
 * One compile as the playground's worker runs it (src/worker.ts), and as its
 * no-worker fallback does: the imports read, the program compiled, and on a
 * failure, when asked, its errors placed for the editor.
 *
 * The imports are read by resolveModules, the CLI's loader, from the answers
 * the main thread's walk recorded (phase 3b step 6, note 97): only this
 * thread reads a data file. Placing a failure runs the program again, so it
 * happens here too, beside the data. So does what the editor says about a
 * compile that worked: the names the program reads that its imported files
 * don't have (`importWarnings`).
 */
import { evaluate, evaluateWithContext } from './evaluator';
import { addFont, addFontData, createFontRegistry } from './evaluator/font-provider';
import { formatModuleLoadError, graphFromMessage, resolveModules } from './host/load-modules';
import { replayHost } from './host/recorded-host';
import { getDiagnostics, getImportedFileWarnings } from './language-services/diagnostics';
import { StringTextDocument } from './language-services/document';
import { fileLabel } from './module-messages';
import { parse } from './parser';

import type { CompileOptions, CompileWithContextOptions } from '.';
import type { FontData, FontRegistry } from './evaluator/types';
import type { ModuleGraph, ModuleGraphMessage, ModuleLoadError } from './host/load-modules';
import type { RecordedImports } from './host/recorded-host';
import type { Diagnostic } from './language-services/types';

export interface FontBuffer {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  /**
   * The font's bytes. Left out when `id` names a font this thread already
   * holds (font files, note 109): a font crosses to the worker once.
   */
  buffer?: ArrayBuffer;
  /**
   * Names the font across requests: one sent with its bytes is kept by it,
   * parsed once, and a later request may send the id alone.
   */
  id?: string;
  // Codepoint coverage claim of a Google Fonts subset slice (see FontData.unicodeRanges)
  unicodeRanges?: [number, number][];
  // More slices of this family exist than were sent (see FontData.partial)
  partial?: boolean;
}

/** A compile's options, as a message carries them. */
export interface CompileRequestOptions
  extends Omit<CompileOptions, 'modules'>, Pick<CompileWithContextOptions, 'trackHistory'> {
  /** The program's imports, as the main thread's walk recorded them: read here. */
  imports?: RecordedImports;
  /** A graph posted with its data files as text (graphForMessage): read again here. */
  modules?: ModuleGraphMessage;
  /** On a failure, place its errors as the editor shows them (`diagnostics`). */
  placeErrors?: boolean;
  /**
   * With a compile that worked, say which names the program and its modules
   * read that their imported files don't have (`importWarnings`).
   */
  importWarnings?: boolean;
}

/**
 * A name a file reads that the file it imports doesn't have: a data file's
 * key or column, an SVG file's id or class (getImportedFileWarnings). Reading
 * it gives null, so the program compiled. Lines and columns count from 1; the
 * end is the column after the name's last character.
 */
export interface ImportWarning {
  /** The module it's written in, as a compile's warnings name a file (`parts/gears.pathogen`). Absent in the program compiled. */
  file?: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  message: string;
}

export interface WorkerRequest {
  id: number;
  type: 'compile' | 'compileWithContext';
  source: string;
  options?: CompileRequestOptions;
  fontBuffers?: FontBuffer[];
}

export interface WorkerResponse {
  id: number;
  type: 'compile' | 'compileWithContext';
  success: boolean;
  result?: unknown;
  error?: string;
  /** Font slices a failed compile needed (see FontData.partial); the host fetches them and retries. */
  fontCoverageRequests?: unknown;
  /** The imports that couldn't load: the compile didn't run, as in the CLI. */
  loadErrors?: ModuleLoadError[];
  /** With placeErrors, the failure's diagnostics: getDiagnostics with the program's graph. */
  diagnostics?: Diagnostic[];
  /** With importWarnings, on a compile that worked: the program's, then each module's in the order they run. */
  importWarnings?: ImportWarning[];
  /**
   * Fonts the request named by id alone that this thread doesn't hold (never
   * sent, or let go): nothing was compiled. Send the request again with their
   * bytes.
   */
  missingFontIds?: string[];
}

/** At most this many bytes of fonts are kept by id: past it, the longest unused go. */
const HELD_FONT_BYTES = 160 * 1024 * 1024;

/**
 * Fonts kept by id across requests, each as one FontData object, so its
 * parse (`_parsed`) is kept too: a 20 MB font is parsed once, not on every
 * keystroke's compile. Most recently used last.
 */
const heldFonts = new Map<string, FontData>();
let heldBytes = 0;

function hold(id: string, data: FontData): void {
  heldFonts.delete(id);
  heldFonts.set(id, data);
  heldBytes = [...heldFonts.values()].reduce((n, d) => n + d.buffer.byteLength, 0);
  for (const [old, oldData] of heldFonts) {
    if (heldBytes <= HELD_FONT_BYTES || old === id) break;
    heldFonts.delete(old);
    heldBytes -= oldData.buffer.byteLength;
  }
}

/** The fonts held by id now (tests). */
export const heldFontIds = (): string[] => [...heldFonts.keys()];

/** Let every held font go (tests; a fresh worker starts empty anyway). */
export function releaseHeldFonts(): void {
  heldFonts.clear();
  heldBytes = 0;
}

/**
 * A registry of the request's fonts, or the ids it named alone that aren't
 * held. A font sent with its bytes and an id is kept by the id; one named by
 * its id alone is the one kept, parse and all.
 */
function registryOf(buffers: readonly FontBuffer[]): { registry: FontRegistry } | { missing: string[] } {
  const registry = createFontRegistry();
  const missing: string[] = [];
  const used: [string, FontData][] = [];
  for (const fb of buffers) {
    if (fb.id !== undefined) {
      const held = fb.buffer ? undefined : heldFonts.get(fb.id);
      const data: FontData | undefined =
        held ??
        (fb.buffer
          ? {
              family: fb.family,
              weight: fb.weight,
              style: fb.style,
              buffer: fb.buffer,
              ...(fb.unicodeRanges ? { unicodeRanges: fb.unicodeRanges } : {}),
              ...(fb.partial ? { partial: true } : {}),
            }
          : undefined);
      if (!data) {
        missing.push(fb.id);
        continue;
      }
      used.push([fb.id, data]);
      addFontData(registry, data);
      continue;
    }
    if (!fb.buffer) continue;
    addFont(registry, fb.family, fb.weight, fb.style, fb.buffer, fb.unicodeRanges, fb.partial);
  }
  if (missing.length > 0) return { missing };
  for (const [id, data] of used) hold(id, data);
  return { registry };
}

/**
 * The failure's diagnostics, as the playground's main thread made them until
 * now (workspace-view's _readFailure). Empty if they can't be had: the panel
 * then reads the compile's own message, as it did when this threw there.
 */
function placed(
  source: string,
  options: { modules?: ModuleGraph; loadErrors?: readonly ModuleLoadError[] },
): Diagnostic[] {
  try {
    return getDiagnostics(new StringTextDocument(source), options);
  } catch {
    return [];
  }
}

/**
 * What the program, and each module it imports, reads from an imported file
 * that the file doesn't have. Each file is checked as the editors check an
 * open one: against the graph, with itself as the file whose imports are
 * read. Empty if it can't be had: the warnings are an aid, never the
 * compile's result.
 */
function importWarningsOf(source: string, graph: ModuleGraph): ImportWarning[] {
  if (!graph.data?.size) return [];
  const found: ImportWarning[] = [];
  const check = (text: string, file: string | undefined): void => {
    try {
      const rooted = file === undefined ? graph : { ...graph, entry: file };
      for (const { range, message } of getImportedFileWarnings(new StringTextDocument(text), rooted)) {
        found.push({
          ...(file === undefined ? {} : { file: fileLabel(file) }),
          line: range.start.line + 1,
          column: range.start.character + 1,
          endLine: range.end.line + 1,
          endColumn: range.end.character + 1,
          message,
        });
      }
    } catch {
      // This file's are left out.
    }
  };
  check(source, undefined);
  for (const path of graph.order) {
    const module = graph.files.get(path);
    if (module) check(module.source, path);
  }
  return found;
}

/** Answer one compile request: its imports read, the program compiled, or why not. */
export async function answerCompileRequest(request: WorkerRequest): Promise<WorkerResponse> {
  const { id, type, source, options = {}, fontBuffers } = request;
  const { imports, modules: posted, placeErrors = false, importWarnings = false, ...rest } = options;
  let modules: ModuleGraph | undefined;
  try {
    let fonts = rest.fonts;
    if (fontBuffers && fontBuffers.length > 0) {
      const held = registryOf(fontBuffers);
      // A font named by id alone that isn't held: nothing compiled; the page sends its bytes again.
      if ('missing' in held) {
        return { id, type, success: false, error: 'Fonts to send again.', missingFontIds: held.missing };
      }
      fonts = held.registry;
    }
    if (imports) {
      const { graph, errors } = await resolveModules(source, { host: replayHost(imports), entry: imports.entry });
      if (errors.length > 0) {
        const typedEntry = imports.entry.replace(/^\/+/, '');
        return {
          id,
          type,
          success: false,
          error: errors.map((e) => formatModuleLoadError(e, typedEntry)).join('\n'),
          loadErrors: errors,
          ...(placeErrors ? { diagnostics: placed(source, { modules: graph, loadErrors: errors }) } : {}),
        };
      }
      modules = graph;
    } else if (posted) {
      // Data files came as text (graphForMessage); read them again, once per text.
      modules = graphFromMessage(posted, 'worker');
    }
    const compileOptions = { ...rest, ...(fonts ? { fonts } : {}), ...(modules ? { modules } : {}) };
    let result: unknown;
    if (type === 'compile') result = evaluate(parse(source), compileOptions);
    else if (type === 'compileWithContext') result = evaluateWithContext(parse(source), compileOptions);
    else throw new Error(`Unknown compilation type: ${String(type)}`);
    return {
      id,
      type,
      success: true,
      result,
      ...(importWarnings && modules ? { importWarnings: importWarningsOf(source, modules) } : {}),
    };
  } catch (e) {
    const failure: WorkerResponse = { id, type, success: false, error: e instanceof Error ? e.message : String(e) };
    // A failure that asks for more Font slices is retried with them: placed only if it's the last.
    if (e instanceof Error && 'fontCoverageRequests' in e)
      return { ...failure, fontCoverageRequests: e.fontCoverageRequests };
    if (!placeErrors) return failure;
    // Imports that weren't read can't be placed (getDiagnostics would say the
    // program has no project folder): the panel reads the message.
    if (imports && !modules) return { ...failure, diagnostics: [] };
    return { ...failure, diagnostics: placed(source, modules ? { modules } : {}) };
  }
}

/**
 * Answer a request and post the answer. A result that can't be posted (it
 * won't clone) is posted as a failure, so the page waiting for it hears back.
 */
export async function postAnswer(request: WorkerRequest, post: (response: WorkerResponse) => void): Promise<void> {
  const response = await answerCompileRequest(request);
  try {
    post(response);
  } catch (e) {
    post({ id: response.id, type: response.type, success: false, error: e instanceof Error ? e.message : String(e) });
  }
}
