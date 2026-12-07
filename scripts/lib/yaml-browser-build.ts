// The `yaml` library's browser build, for the bundles that run in a browser
// (the library's global and the compile worker; YAML import, note 135).
//
// tsup bundles for Node unless told otherwise, and `yaml`'s package exports
// give Node its Node build, which reaches for `process`: in a worker that
// fails as "Dynamic require of process is not supported". The browser build
// isn't exported under a name of its own (only the package's "browser" field
// points at it), so this plugin resolves the bare `yaml` import to it, and
// leaves every other package's resolution as it was.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import type { Plugin } from 'esbuild';

const require = createRequire(import.meta.url);

/** Where the library's browser build is. */
export function yamlBrowserEntry(): string {
  return join(dirname(require.resolve('yaml/package.json')), 'browser', 'index.js');
}

export const yamlBrowserBuild: Plugin = {
  name: 'yaml-browser-build',
  setup(build) {
    build.onResolve({ filter: /^yaml$/ }, () => ({ path: yamlBrowserEntry() }));
  },
};
