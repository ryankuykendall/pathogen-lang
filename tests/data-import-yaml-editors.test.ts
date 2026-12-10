/**
 * YAML import in the editors (docs/data-import.md "In the editor"; note 135,
 * steps 2 and 3): the graph is built with `resolveModules`, as the language
 * server and the playground build it, and the editors' functions read it.
 * Hover, completion and the underline read a YAML file's value as they read a
 * JSON file's (tests/data-import-editors.test.ts); the page leaves a large one
 * unread (ResolveModulesOptions.readYamlUpTo).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PAGE_YAML_READ_LIMIT } from '../src/data/data-extensions';
import { formatBytes } from '../src/format-bytes';
import { graphForMessage, resolveModules } from '../src/host/load-modules';
import { createMemoryProjectHost } from '../src/host/memory-host';
import { getCompletions } from '../src/language-services/completion';
import { getDiagnostics, getImportedFileWarnings } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { getHoverInfo } from '../src/language-services/hover';
import { DiagnosticSeverity } from '../src/language-services/types';

import type { ModuleGraph, ResolveModulesOptions } from '../src/host/load-modules';
import type { HostReadResult, ProjectFileHost } from '../src/host/types';
import type { Position } from '../src/language-services/types';

const PAGE = readFileSync(join(__dirname, '..', 'docs', 'data-import.md'), 'utf8');
/** The page's YAML examples, in order: `data/gears.yaml`, then `data/shop.yaml`. */
const [GEARS_YAML, SHOP_YAML] = [...PAGE.matchAll(/```yaml\n([\s\S]*?)```/g)].map((m) => m[1]);

/** The same gears as JSON, as tests/data-import-editors.test.ts reads them. */
const GEARS_JSON =
  '[\n  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },\n  { "name": "idler", "x": 150, "y": 50, "radius": 28, "teeth": 8 }\n]\n';

const FILES: Record<string, string> = {
  '/data/gears.yaml': GEARS_YAML,
  '/data/gears.json': GEARS_JSON,
  '/data/shop.yaml': SHOP_YAML,
  '/data/settings.yml': 'size: .inf\ncountry: NO\nzip: 02134\nlabel: "12"\nshown: True\nnote:\n',
};

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/gears',
    readFile: async (path): Promise<HostReadResult> =>
      files[path] === undefined
        ? { ok: false, code: 'not-found', osPath: path }
        : { ok: true, bytes: new TextEncoder().encode(files[path]) },
  };
}

type Options = Partial<Pick<ResolveModulesOptions, 'readYamlUpTo'>>;

async function load(source: string, files = FILES, options: Options = {}): Promise<ModuleGraph> {
  return (await resolveModules(source, { host: memoryHost(files), entry: '/main.pathogen', ...options })).graph;
}

/** The position of the last `|` in `raw`, and the text without it. */
function cursor(raw: string): { source: string; position: Position } {
  const at = raw.lastIndexOf('|');
  const before = raw.slice(0, at).split('\n');
  return {
    source: raw.slice(0, at) + raw.slice(at + 1),
    position: { line: before.length - 1, character: before[before.length - 1].length },
  };
}

async function completeAt(raw: string, files = FILES, options: Options = {}): Promise<string[]> {
  const { source, position } = cursor(raw);
  const modules = await load(source, files, options);
  return getCompletions(new StringTextDocument(source), position, { modules }).map(
    (item) => `${item.label} ${item.detail}${item.insertText === undefined ? '' : ` → ${item.insertText}`}`,
  );
}

async function hoverAt(raw: string, files = FILES, options: Options = {}): Promise<string | null> {
  const { source, position } = cursor(raw);
  const modules = await load(source, files, options);
  return getHoverInfo(new StringTextDocument(source), position, { modules })?.contents ?? null;
}

async function warningsOf(source: string, files = FILES, options: Options = {}): Promise<string[]> {
  const modules = await load(source, files, options);
  return getDiagnostics(new StringTextDocument(source), { modules })
    .filter((d) => d.severity === DiagnosticSeverity.Warning)
    .map((d) => `${d.range.start.line + 1}:${d.range.start.character + 1} ${d.message}`);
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

const IMPORT = 'import gears from "./data/gears.yaml";\n';

describe('the page’s YAML examples, as the tests read them', () => {
  it('are the gears list and the shop with its shared defaults', () => {
    expect(GEARS_YAML.startsWith('# One entry for each gear.\n- name: drive\n')).toBe(true);
    expect(SHOP_YAML.startsWith('defaults: &defaults\n')).toBe(true);
  });
});

describe('hover says what an imported YAML file holds, as a JSON file’s', () => {
  const expected = '**gears** — *imported data*\n\ndata/gears.yaml · an array of 2 objects: name, x, y, radius, teeth';

  it('on a use and on the import, the words the same gears in JSON get', async () => {
    expect(await hoverAt(`${IMPORT}for (gear in g|ears) {\n}`)).toBe(expected);
    expect(await hoverAt('import ge|ars from "./data/gears.yaml";\n')).toBe(expected);
    expect(await hoverAt('import ge|ars from "./data/gears.json";\n')).toBe(expected.replace('.yaml', '.json'));
  });

  it('a .yml file, an object', async () => {
    expect(await hoverAt('import set|tings from "./data/settings.yml";\n')).toBe(
      '**settings** — *imported data*\n\ndata/settings.yml · an object with 6 keys: size, country, zip, label, shown, note',
    );
  });
});

describe('completion offers a YAML file’s keys after a dot', () => {
  const KEYS = ['name String', 'x Number', 'y Number', 'radius Number', 'teeth Number'];

  it('the name of a loop over the array, an item by its index, a .map block’s parameter', async () => {
    expect(await completeAt(`${IMPORT}for (gear in gears) {\n  circle(gear.|\n}`)).toEqual(KEYS);
    expect(await completeAt(`${IMPORT}log(gears[0].|);`)).toEqual(KEYS);
    expect(await completeAt(`${IMPORT}let rs = gears.map {|gear| return gear.|; };`)).toEqual(KEYS);
  });

  it('keys a merge copies, where << is, with the key written beside it (docs: Sharing values)', async () => {
    const SHOP = 'import shop from "./data/shop.yaml";\n';
    expect(await completeAt(`${SHOP}log(shop.|);`)).toEqual(['defaults object', 'gears array']);
    expect(await completeAt(`${SHOP}log(shop.gears[0].|);`)).toEqual(['name String', 'radius Number', 'teeth Number']);
  });

  it('each value named by what YAML 1.2 reads, the traps included (docs: Text without quotes)', async () => {
    expect(await completeAt('import settings from "./data/settings.yml";\nlog(settings.|);')).toEqual([
      'size Number',
      // `NO` is a string in 1.2; `02134` the number 2134; `"12"` a string; `True` true.
      'country String',
      'zip Number',
      'label String',
      'shown Boolean',
      'note null',
    ]);
  });
});

describe('a key no item of a YAML file has is underlined with the nearest one', () => {
  it('a misspelled key, through a loop and through an index', async () => {
    expect(await warningsOf(`${IMPORT}for (gear in gears) {\n  log(gear.radus);\n}`)).toEqual([
      '3:12 data/gears.yaml has no key radus. Did you mean radius?',
    ]);
    expect(await warningsOf(`${IMPORT}log(gears[0]["teth"]);`)).toEqual([
      '2:14 data/gears.yaml has no key teth. Did you mean teeth?',
    ]);
  });
});

describe('inside an import’s quotes', () => {
  it('a name alone is offered YAML files beside JSON files', async () => {
    const { source, position } = cursor('import gears from "./|";');
    const modules = await load(source);
    const offered = getCompletions(new StringTextDocument(source), position, {
      modules,
      projectFiles: ['/data/gears.json', '/data/gears.yaml', '/data/settings.yml', '/main.pathogen'],
    }).map((item) => `${item.label} ${item.detail}`);
    expect(offered).toEqual([
      './data/gears.json data file',
      './data/gears.yaml data file',
      './data/settings.yml data file',
    ]);
  });
});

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

describe('a large YAML file on the page (docs: In the editor; note 135, decision 7)', () => {
  /** A list of parts, `bytes` long in ASCII: lines of `- name: part, size: 4` padded with a comment. */
  function catalogOf(bytes: number): string {
    const line = '- { name: part, size: 4 }\n';
    const lines = line.repeat(Math.floor(bytes / line.length));
    return `${lines}${'#'.padEnd(bytes - lines.length - 1, '-')}\n`;
  }
  const CATALOG = 'import catalog from "./data/catalog.yaml";\n';
  const PAGE_OPTIONS = { readYamlUpTo: PAGE_YAML_READ_LIMIT };
  const big = catalogOf(320_000);
  const files = { ...FILES, '/data/catalog.yaml': big, '/data/catalog.json': `[${'4,'.repeat(160_000)}4]` };

  it('the docs’ figure is the page’s limit', () => {
    expect(PAGE).toContain(`Past about ${formatBytes(PAGE_YAML_READ_LIMIT)}, hover on its name gives only its size`);
    expect(big.length).toBe(320_000);
  });

  it('hover gives its size, in the approved words (mockup 4a)', async () => {
    expect(await hoverAt(`import cat|alog from "./data/catalog.yaml";\n`, files, PAGE_OPTIONS)).toBe(
      '**catalog** — *imported data*\n\ndata/catalog.yaml · 320 KB, too large for the editor to read for hover and completion. The program reads it as usual.',
    );
  });

  /** What a dot after a value of no known kind is offered: here, a file that couldn't be read. */
  const unknownDot = async (): Promise<string[]> =>
    completeAt('import catalog from "./data/missing.yaml";\nlog(catalog[0].|);', files);

  it('completion offers none of its keys, and nothing is underlined on the page', async () => {
    // After the dot, what a value of no known kind gets: none of the file's keys.
    expect(await completeAt(`${CATALOG}log(catalog[0].|);`, files, PAGE_OPTIONS)).toEqual(await unknownDot());
    expect(await unknownDot()).not.toContain('size Number');
    expect(await warningsOf(`${CATALOG}log(catalog[0].sise);`, files, PAGE_OPTIONS)).toEqual([]);
  });

  it('read at any size without the limit (VS Code, the CLI, the worker’s compile), with its key underlined', async () => {
    expect(await completeAt(`${CATALOG}log(catalog[0].|);`, files)).toEqual(['name String', 'size Number']);
    const source = `${CATALOG}log(catalog[0].sise);`;
    const read = await load(source, files);
    expect(getImportedFileWarnings(new StringTextDocument(source), read).map((d) => d.message)).toEqual([
      'data/catalog.yaml has no key sise. Did you mean size?',
    ]);
  });

  it('only a YAML file: a JSON file as large is read on the page', async () => {
    expect(await hoverAt(`import cat|alog from "./data/catalog.json";\n`, files, PAGE_OPTIONS)).toBe(
      '**catalog** — *imported data*\n\ndata/catalog.json · an array of 160,001 numbers',
    );
  });

  it('the limit itself is read; a byte past it is not', async () => {
    const at = { ...FILES, '/data/catalog.yaml': catalogOf(PAGE_YAML_READ_LIMIT) };
    const past = { ...FILES, '/data/catalog.yaml': catalogOf(PAGE_YAML_READ_LIMIT + 1) };
    expect(await completeAt(`${CATALOG}log(catalog[0].|);`, at, PAGE_OPTIONS)).toEqual(['name String', 'size Number']);
    expect(await completeAt(`${CATALOG}log(catalog[0].|);`, past, PAGE_OPTIONS)).toEqual(await unknownDot());
  });

  it('its size is counted in bytes, as the page’s own host hands texts in (not as characters)', async () => {
    // 160,000 characters: under the limit counted as characters, 320 KB as UTF-8.
    const accents = `- ${'é'.repeat(159_996)}\n`;
    expect(accents.length).toBeLessThan(PAGE_YAML_READ_LIMIT);
    const host = createMemoryProjectHost(new Map([['data/catalog.yaml', accents]]), { label: 'gears' });
    const source = 'import catalog from "./data/catalog.yaml";\n';
    const { graph } = await resolveModules(source, { host, entry: '/main.pathogen', ...PAGE_OPTIONS });
    const bytes = new TextEncoder().encode(accents).length;
    expect([...graph.data!.values()][0].notRead).toEqual({ bytes });
    expect(formatBytes(bytes)).toBe('320 KB');
  });

  it('a graph posted to a worker leaves the mark behind, with the value', async () => {
    const graph = await load(CATALOG, files, PAGE_OPTIONS);
    const [posted] = graphForMessage(graph).data!.values();
    expect(Object.keys(posted).sort()).toEqual(['format', 'importedFrom', 'key', 'name', 'path', 'text']);
  });
});
