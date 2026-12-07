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
