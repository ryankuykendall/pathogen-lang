/**
 * One compile as the playground's worker runs it (src/worker.ts), and as its
 * no-worker fallback does: the imports read, the program compiled, and on a
 * failure, when asked, its errors placed for the editor.
 *
 * The imports are read by resolveModules, the CLI's loader, from the answers
 * the main thread's walk recorded (phase 3b step 6, note 97): only this
 * thread reads a data file. Placing a failure runs the program again, so it
 * happens here too, beside the data.
 */
import { evaluate, evaluateWithContext } from './evaluator';
import { addFont, createFontRegistry } from './evaluator/font-provider';
import { formatModuleLoadError, graphFromMessage, resolveModules } from './host/load-modules';
import { replayHost } from './host/recorded-host';
import { getDiagnostics } from './language-services/diagnostics';
import { StringTextDocument } from './language-services/document';
import { parse } from './parser';

import type { CompileOptions, CompileWithContextOptions } from '.';
import type { FontRegistry } from './evaluator/types';
import type { ModuleGraph, ModuleGraphMessage, ModuleLoadError } from './host/load-modules';
import type { RecordedImports } from './host/recorded-host';
import type { Diagnostic } from './language-services/types';

export interface FontBuffer {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  buffer: ArrayBuffer;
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
}

function registryOf(buffers: readonly FontBuffer[]): FontRegistry {
  const registry = createFontRegistry();
  for (const fb of buffers) {
    addFont(registry, fb.family, fb.weight, fb.style, fb.buffer, fb.unicodeRanges, fb.partial);
  }
  return registry;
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

/** Answer one compile request: its imports read, the program compiled, or why not. */
export async function answerCompileRequest(request: WorkerRequest): Promise<WorkerResponse> {
  const { id, type, source, options = {}, fontBuffers } = request;
  const { imports, modules: posted, placeErrors = false, ...rest } = options;
  let modules: ModuleGraph | undefined;
  try {
    const fonts = fontBuffers && fontBuffers.length > 0 ? registryOf(fontBuffers) : rest.fonts;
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
    return { id, type, success: true, result };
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
