/**
 * YAML import in the editors (docs/data-import.md "In the editor"; note 135,
 * steps 2 and 3): the graph is built with `resolveModules`, as the language
 * server and the playground build it, and the editors' functions read it.
 */
import { describe, expect, it } from 'vitest';

import { resolveModules } from '../src/host/load-modules';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { DiagnosticSeverity } from '../src/language-services/types';

import type { HostReadResult, ProjectFileHost } from '../src/host/types';

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/gears',
    readFile: async (path): Promise<HostReadResult> =>
      files[path] === undefined
        ? { ok: false, code: 'not-found', osPath: path }
        : { ok: true, bytes: new TextEncoder().encode(files[path]) },
  };
}

async function errorsOf(source: string, files: Record<string, string>): Promise<string[]> {
  const { graph, errors } = await resolveModules(source, { host: memoryHost(files), entry: '/main.pathogen' });
  return getDiagnostics(new StringTextDocument(source), { modules: graph, loadErrors: errors })
    .filter((d) => d.severity === DiagnosticSeverity.Error)
    .map((d) => `${d.range.start.line + 1}:${d.range.start.character + 1} ${d.message}`);
}

/** Aliases that multiply, eight levels of ten: far past 1,000,000 values. */
const LAUGHS = [
  'a: &a [x, x, x, x, x, x, x, x, x, x]',
  ...Array.from({ length: 7 }, (_, i) => {
    const name = String.fromCharCode(98 + i);
    return `${name}: &${name} [${Array<string>(10)
      .fill(`*${String.fromCharCode(97 + i)}`)
      .join(', ')}]`;
  }),
].join('\n');

describe('a YAML file’s mistake, at the import that reads it', () => {
  it('a mistake at its place names the file, line and column', async () => {
    const source = 'import gears from "./data/gears.yaml";\nM 0 0\n';
    expect(await errorsOf(source, { '/data/gears.yaml': 'gear:\n\tradius: 4\n' })).toEqual([
      '1:19 data/gears.yaml line 2, col 1: a tab indents this line. YAML indents with spaces.\n  imported from main.pathogen line 1',
    ]);
  });

  it('the whole file’s mistake follows the name and a colon, as in the CLI (step 2 code review)', async () => {
    const source = 'import gears from "./data/gears.yaml";\nM 0 0\n';
    expect(await errorsOf(source, { '/data/gears.yaml': `${LAUGHS}\n` })).toEqual([
      '1:19 data/gears.yaml: its aliases add more than 1,000,000 values. Write the repeated values out, or split the file.\n  imported from main.pathogen line 1',
    ]);
  });
});
