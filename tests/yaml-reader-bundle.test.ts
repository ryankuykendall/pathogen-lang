// The YAML reader where the playground's worker runs it (note 135, decision 5):
// bundled as tsup bundles the worker and the browser global (an IIFE, for the
// platform tsup defaults to, with the plugin that picks `yaml`'s browser build),
// then run in a bare context with no Node built-ins: no process, require or
// Buffer. Without the plugin, the library's Node build fails there with
// 'Dynamic require of "process" is not supported' (found 2026-12-07).
import { runInNewContext } from 'node:vm';

import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';

import { yamlBrowserBuild } from '../scripts/lib/yaml-browser-build';

import type { Plugin } from 'esbuild';

describe('the YAML reader in a worker-shaped bundle', () => {
  it('without the plugin it fails as the worker would: the reason the plugin exists', async () => {
    const out = await build({
      stdin: {
        contents: "export { readYaml } from './src/data/yaml-reader';",
        resolveDir: process.cwd(),
        loader: 'ts',
      },
      bundle: true,
      format: 'iife',
      globalName: 'YamlReader',
      platform: 'node',
      write: false,
      logLevel: 'silent',
    });
    expect(() => {
      runInNewContext(out.outputFiles[0].text, {});
    }).toThrow(/process/);
  });

  it('reads, refuses with our words, and never reaches for Node', async () => {
    const out = await build({
      stdin: {
        contents: "export { readYaml } from './src/data/yaml-reader';",
        resolveDir: process.cwd(),
        loader: 'ts',
      },
      bundle: true,
      format: 'iife',
      globalName: 'YamlReader',
      platform: 'node',
      // As tsup.config.ts gives the global and the worker builds.
      plugins: [yamlBrowserBuild],
      write: false,
      logLevel: 'silent',
    });
    const code = out.outputFiles[0].text;
    // A context with only what a worker has of these: no process, require, Buffer or global.
    const context: Record<string, unknown> = { console: { log() {}, warn() {}, error() {} } };
    runInNewContext(`${code}\nthis.readYaml = YamlReader.readYaml;`, context);
    const readYaml = context.readYaml as (text: string) => { ok: boolean; message?: string };
    expect(readYaml('a: 1\nb: [x, {c: true}]\n').ok).toBe(true);
    // Each path that could warn or reach the library's own output: a tag, a directive, a mistake, an alias.
    expect(readYaml('a: !Ref x\n').message).toMatch(/^the tag !Ref isn't one Pathogen reads/);
    expect(readYaml('%FOO bar\n---\na: 1\n').ok).toBe(true);
    expect(readYaml('a: !!binary aGk=\n').ok).toBe(false);
    expect(readYaml('gear:\n\tradius: 4\n').message).toBe('a tab indents this line. YAML indents with spaces.');
    // The merge, through the bundled library: b holds a's key where << is, then its own.
    const merged = readYaml('a: &x {r: 1}\nb: {<<: *x, t: 2}\n') as { value?: { properties: Map<string, unknown> } };
    const b = merged.value?.properties.get('b') as { properties: Map<string, unknown> } | undefined;
    expect([...(b?.properties ?? [])]).toEqual([
      ['r', 1],
      ['t', 2],
    ]);
    expect(readYaml(`${'['.repeat(2000)}${']'.repeat(2000)}\n`).message).toMatch(/^this is nested more than 100 deep/);
  });
});

// The real bundles, as tsup.config.ts makes them (YAML import, step 2): its
// browser global and its worker entries, with their own esbuild plugins, bundled
// here in memory (no build needed, never a stale one) and run with only what a
// worker has. Taking the plugin out of either entry fails this.
interface TsupEntry {
  entry: string[] | Record<string, string>;
  format: string[];
  globalName?: string;
  outExtension?: () => { js: string };
  esbuildPlugins?: Plugin[];
}

async function bundleOf(extension: string): Promise<string> {
  const entries = (await import('../tsup.config')).default as unknown as TsupEntry[];
  const entry = entries.find((e) => e.format.includes('iife') && e.outExtension?.().js === extension);
  if (!entry) throw new Error(`tsup.config.ts has no IIFE build to ${extension}`);
  const out = await build({
    entryPoints: Array.isArray(entry.entry) ? entry.entry : Object.values(entry.entry),
    bundle: true,
    format: 'iife',
    ...(entry.globalName ? { globalName: entry.globalName } : {}),
    platform: 'node',
    plugins: entry.esbuildPlugins ?? [],
    write: false,
    logLevel: 'silent',
  });
  return out.outputFiles[0].text;
}

/** What a worker has that the bundles use, and nothing of Node's: no process, require, Buffer or global. */
function workerContext(): Record<string, unknown> {
  const context: Record<string, unknown> = {
    console: { log() {}, warn() {}, error() {} },
    performance,
    TextEncoder,
    TextDecoder,
    URL,
    queueMicrotask,
    setTimeout,
    clearTimeout,
  };
  context.self = context;
  context.globalThis = context;
  return context;
}

const GEARS = '- name: drive\n  radius: 40\n- name: idler\n  radius: 28\n';
const check = (text: string): Record<string, unknown> => ({
  id: 1,
  type: 'checkData',
  path: '/data/gears.yaml',
  text,
  readings: [],
  imported: false,
});

describe('the YAML reader in the real bundles (tsup.config.ts)', () => {
  it('the browser global reads a YAML file and gives its mistake in our words', async () => {
    const context = workerContext();
    runInNewContext(await bundleOf('.global.js'), context);
    const lib = context.PathogenLang as {
      answerDataCheck: (r: unknown) => { success: boolean; result?: { mistakes: unknown[] } };
    };
    expect(lib.answerDataCheck(check(GEARS))).toMatchObject({ success: true, result: { mistakes: [] } });
    expect(lib.answerDataCheck(check('gear:\n\tradius: 4\n'))).toMatchObject({
      success: true,
      result: { mistakes: [{ line: 2, column: 1, message: 'a tab indents this line. YAML indents with spaces.' }] },
    });
  });

  it('the worker answers a check of a YAML file', async () => {
    const context = workerContext();
    const answers: unknown[] = [];
    context.postMessage = (message: unknown) => answers.push(message);
    runInNewContext(await bundleOf('.worker.js'), context);
    const onmessage = context.onmessage as (event: { data: unknown }) => void;
    onmessage({ data: check(GEARS) });
    onmessage({ data: check('a: [1, 2\n') });
    expect(answers).toMatchObject([
      { id: 1, success: true, result: { mistakes: [] } },
      {
        id: 1,
        success: true,
        result: {
          mistakes: [
            {
              line: 1,
              column: 4,
              message: "the [ on this line isn't closed before the file ends. End the list with ].",
            },
          ],
        },
      },
    ]);
  });
});
