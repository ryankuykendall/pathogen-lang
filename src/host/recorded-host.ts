/**
 * A host's answers, recorded on one thread and given again on another (phase
 * 3b step 6, note 97). The playground's main thread walks a program's imports
 * without reading a data file's text as data (resolveModulesWithoutReadingData)
 * through recordingHost; its compile worker then runs resolveModules over
 * replayHost, which gives the same answers. So every load error and its order,
 * every log line and every value comes from the loader the CLI runs, and only
 * the worker reads a data file, however large.
 *
 * An answer holds a file's text, or its bytes from a host that has no text,
 * or why it can't be read: never a getter, so posting the answers never
 * encodes a text (createMemoryProjectHost's `bytes` is one).
 */
import type { HostReadResult, ProjectFileHost, ReadOptions } from './types';

/** One read's answer, as a message carries it. */
export type RecordedAnswer =
  { ok: true; text: string } | { ok: true; bytes: Uint8Array } | Exclude<HostReadResult, { ok: true }>;

/** A walk's answers, by path and the limit it was read with (answerKey). */
export type RecordedAnswers = Map<string, RecordedAnswer>;

/** What a compile on another thread needs to read the imports again: the program's path, the project's name, the answers. */
export interface RecordedImports {
  /** Project path of the compiled file: `/main.pathogen`. */
  entry: string;
  /** How messages name the project. */
  label: string;
  answers: RecordedAnswers;
}

/** An answer's key: the path, and the limit it was read with, since a host can answer the two differently. */
function answerKey(path: string, options: ReadOptions | undefined): string {
  return `${path}\0${options?.maxBytes ?? ''}`;
}

/** `host`, with every answer it gives kept in `answers`. */
export function recordingHost(host: ProjectFileHost): { host: ProjectFileHost; answers: RecordedAnswers } {
  const answers: RecordedAnswers = new Map();
  return {
    answers,
    host: {
      projectLabel: host.projectLabel,
      readFile: async (path, options) => {
        const read = await host.readFile(path, options);
        const key = answerKey(path, options);
        if (!answers.has(key)) {
          // `read.text` first: a memory host's `bytes` is a getter that encodes the text.
          if (!read.ok) answers.set(key, read);
          else if (read.text !== undefined) answers.set(key, { ok: true, text: read.text });
          else answers.set(key, { ok: true, bytes: read.bytes });
        }
        return read;
      },
    },
  };
}

/**
 * A host that gives the recorded answers. A read it has no answer for is a
 * mistake in the walk that recorded them, so it throws rather than guess.
 */
export function replayHost(recorded: Pick<RecordedImports, 'label' | 'answers'>): ProjectFileHost {
  const encoder = new TextEncoder();
  return {
    projectLabel: recorded.label,
    readFile: async (path, options): Promise<HostReadResult> => {
      const answer = recorded.answers.get(answerKey(path, options));
      if (answer === undefined) {
        throw new Error(`The imports were read again with a file the first reading never asked for: ${path}.`);
      }
      if (!answer.ok || 'bytes' in answer) return answer;
      const { text } = answer;
      return {
        ok: true,
        text,
        get bytes(): Uint8Array {
          return encoder.encode(text);
        },
      };
    },
  };
}
