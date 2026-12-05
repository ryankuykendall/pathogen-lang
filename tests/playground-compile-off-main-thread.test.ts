// @vitest-environment jsdom
//
// Phase 3b step 6a (project-docs/modules/91-phase-3b-build-plan.md, "Replaced
// the same day"; note 97): the playground's main thread never reads a data
// file. Its walk of a program's imports checks every path, size and hint but
// reads no data file's text as data, and records each answer its host gave.
// The worker runs the loader the CLI runs over those same answers, so every
// load error (and its order), log line and value comes from the CLI's own
// code, and on a failure it places the errors (getDiagnostics) there too.
//
// The worker here is the real one's code (answerCompileRequest) behind a
// structured clone each way, as postMessage does. Every call of the two data
// readers is counted, so a main-thread read can't hide.

import { existsSync, readFileSync } from 'node:fs';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { readCsv } from '../src/data/csv-reader';
import type { readJson } from '../src/data/json-reader';
import type { Diagnostic } from '../src/language-services/types';

const { reads } = vi.hoisted(() => ({ reads: { count: 0 } }));
vi.mock('../src/data/csv-reader', async (importOriginal) => {
  const actual = await importOriginal<{ readCsv: typeof readCsv }>();
  return {
    ...actual,
    readCsv: (...args: Parameters<typeof actual.readCsv>) => {
      reads.count += 1;
      return actual.readCsv(...args);
    },
  };
});
vi.mock('../src/data/json-reader', async (importOriginal) => {
  const actual = await importOriginal<{ readJson: typeof readJson }>();
  return {
    ...actual,
    readJson: (...args: Parameters<typeof actual.readJson>) => {
      reads.count += 1;
      return actual.readJson(...args);
    },
  };
});

const loadEngine = async () => import('../src');
const loadClient = async () => import('../playground/services/compiler-worker.js');
const loadModules = async () => import('../playground/services/workspace-modules.js');
let engine: Awaited<ReturnType<typeof loadEngine>>;
let client: Awaited<ReturnType<typeof loadClient>>;
let workspaceModules: Awaited<ReturnType<typeof loadModules>>;

beforeAll(async () => {
  // tests/setup.ts loaded the library before the mocks above were registered:
  // load it again, so the loader's readers are the counted ones.
  vi.resetModules();
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
  client = await loadClient();
  workspaceModules = await loadModules();
});

/** The real worker's code behind postMessage's structured clone; it answers when told to. */
class EngineWorker {
  static instances: EngineWorker[] = [];

  onmessage: ((event: { data: unknown }) => void) | null = null;

  onerror: ((event: unknown) => void) | null = null;

  posted: { id: number; type: string; source: string; options?: Record<string, unknown> }[] = [];

  terminated = false;

  constructor() {
    EngineWorker.instances.push(this);
  }

  postMessage(message: unknown): void {
    this.posted.push(structuredClone(message) as EngineWorker['posted'][number]);
  }

  /** Answer every request posted so far, as the worker would. */
  async answerAll(): Promise<void> {
    const requests = this.posted.splice(0);
    for (const request of requests) {
      const response = await engine.answerCompileRequest(request as Parameters<typeof engine.answerCompileRequest>[0]);
      if (!this.terminated) this.onmessage?.({ data: structuredClone(response) });
    }
  }

  terminate(): void {
    this.terminated = true;
  }
}

async function until(check: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if (check()) return;
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
  }
  throw new Error(`timed out waiting for: ${what}`);
}

let unique = 0;
/** A CSV no earlier test has read, so the loader's cache can't stand in for a read. */
function freshCities(): string {
  unique += 1;
  return `city,population\nOslo,${700000 + unique}\nBergen,291000\n`;
}

const GEARS = 'module;\nexport fn gear(r) {\n  circle(0, 0, r);\n}\n';
const FORMATS =
  'module;\nexport const semis = { delimiter: ";", decimal: "," };\nexport fn notAFormat() {\n  return 1;\n}\n';
const LABEL = 'Gears';
const FONT_PATH = 'fonts/Raleway/Raleway-Bold.ttf';

type Workspace = Map<string, string>;

function workspaceInput(files: Workspace, entry = 'main.pathogen', folders: string[] = []) {
  return { files, folders, entry, label: LABEL };
}

/** Today's walk, as the CLI makes it: resolveModules over the files. */
async function cliWalk(files: Workspace, folders: string[] = []) {
  const source = files.get('main.pathogen') ?? '';
  const host = engine.createMemoryProjectHost(files, { label: LABEL, folders });
  return engine.resolveModules(source, { host, entry: '/main.pathogen' });
}

describe("the main thread's walk", () => {
  it('reads no data file, records only text or why a file can’t be read, and clones without encoding', async () => {
    const cities = freshCities();
    const files: Workspace = new Map([
      [
        'main.pathogen',
        'import { gear } from "./parts/gears.pathogen";\nimport cities from "./data/cities.csv";\nlog(cities[0].population);\ngear(4);\n',
      ],
      ['parts/gears.pathogen', GEARS],
      ['data/cities.csv', cities],
    ]);
    reads.count = 0;
    const resolved = await client.resolveWorkspaceImports(files.get('main.pathogen')!, workspaceInput(files));
    expect(reads.count).toBe(0);
    expect(resolved.hasErrors).toBe(false);
    // Fonts are loaded from the program and each module it imports, as before.
    expect(resolved.fontFiles).toEqual([
      { source: files.get('main.pathogen'), label: null },
      { source: GEARS, label: 'parts/gears.pathogen' },
    ]);
    const answers = [...resolved.imports!.answers.values()];
    expect(answers).toEqual(
      expect.arrayContaining([
        { ok: true, text: GEARS },
        { ok: true, text: cities },
      ]),
    );
    // A memory host's bytes are a getter that encodes: never part of what's posted.
    for (const answer of answers) expect(Object.keys(answer).sort()).toEqual(['ok', 'text']);
    const encode = vi.spyOn(TextEncoder.prototype, 'encode');
    try {
      expect(structuredClone(resolved.imports)).toEqual(resolved.imports);
      expect(encode).not.toHaveBeenCalled();
    } finally {
      encode.mockRestore();
    }
  });

  it('keeps an empty CSV as a file whose text is empty, not as a file without text', async () => {
    const files: Workspace = new Map([
      ['main.pathogen', 'import rows from "./data/empty.csv";\nlog(rows);\n'],
      ['data/empty.csv', ''],
    ]);
    const resolved = await client.resolveWorkspaceImports(files.get('main.pathogen')!, workspaceInput(files));
    expect([...resolved.imports!.answers.values()]).toEqual([{ ok: true, text: '' }]);
    const response = await engine.answerCompileRequest({
      id: 1,
      type: 'compile',
      source: files.get('main.pathogen')!,
      options: { imports: resolved.imports },
    });
    const { graph } = await cliWalk(files);
    expect(response.success).toBe(true);
    expect((response.result as { logs: unknown }).logs).toEqual(
      engine.compile(files.get('main.pathogen')!, { modules: graph }).logs,
    );
  });
});

/**
 * Workspaces whose imports take every path through the loader: hints with a
 * mistake (the file's text kept for completion), a format imported after the
 * import that uses it, a format that isn't written out, one file read by two
 * imports, a CSV mistake met twice, and paths that differ in letter case,
 * name a folder, or don't exist.
 */
const CASES: { name: string; files: [string, string][]; folders?: string[] }[] = [
  {
    name: 'a hint with a mistake',
    files: [
      ['main.pathogen', 'import c from "./data/c.csv" with { delimitr: ";" };\nlog(c);\n'],
      ['data/c.csv', 'a;b\n1;2\n'],
    ],
  },
  {
    name: 'a format imported after the import that uses it',
    files: [
      [
        'main.pathogen',
        'import p from "./data/p.csv" with semis;\nimport { semis } from "./formats.pathogen";\nlog(p);\n',
      ],
      ['formats.pathogen', FORMATS],
      ['data/p.csv', 'part;price\nbolt;1,5\n'],
    ],
  },
  {
    name: "a format that isn't written out",
    files: [
      [
        'main.pathogen',
        'import p from "./data/p.csv" with notAFormat;\nimport { notAFormat } from "./formats.pathogen";\nlog(p);\n',
      ],
      ['formats.pathogen', FORMATS],
      ['data/p.csv', 'part;price\nbolt;1,5\n'],
    ],
  },
  {
    name: 'one file read by two imports, in the program and a module',
    files: [
      ['main.pathogen', 'import c from "./data/c.csv";\nimport { n } from "./lib.pathogen";\nlog(c, n);\n'],
      ['lib.pathogen', 'module;\nimport c from "./data/c.csv";\nexport const n = c.length;\n'],
      ['data/c.csv', 'a,b\n1,2\n'],
    ],
  },
  {
    name: 'one file read two ways',
    files: [
      [
        'main.pathogen',
        'import all from "./data/c.csv";\nimport some from "./data/c.csv" with { columns: [{ key: "a", type: Integer }] };\nlog(all, some);\n',
      ],
      ['data/c.csv', 'a,b\n1,2\n'],
    ],
  },
  {
    name: 'a CSV mistake met by two imports',
    files: [
      ['main.pathogen', 'import c from "./data/bad.csv";\nimport { n } from "./lib.pathogen";\nlog(c, n);\n'],
      ['lib.pathogen', 'module;\nimport c from "./data/bad.csv";\nexport const n = 1;\n'],
      ['data/bad.csv', 'a,b\n1,2,3\n'],
    ],
  },
  {
    name: 'letter case, a folder, a file that isn’t there',
    files: [
      [
        'main.pathogen',
        'import a from "./data/C.csv";\nimport b from "./data/old.csv";\nimport d from "./data/none.csv";\nlog(a, b, d);\n',
      ],
      ['data/c.csv', 'a\n1\n'],
    ],
    folders: ['data/old.csv'],
  },
  {
    name: 'a missing module, then a CSV mistake',
    files: [
      ['main.pathogen', 'import { x } from "./gone.pathogen";\nimport c from "./data/bad.csv";\nlog(c);\n'],
      ['data/bad.csv', 'a,b\n1,2,3\n'],
    ],
  },
  {
    name: 'a CSV mistake, then a missing module',
    files: [
      ['main.pathogen', 'import c from "./data/bad.csv";\nimport { x } from "./gone.pathogen";\nlog(c);\n'],
      ['data/bad.csv', 'a,b\n1,2,3\n'],
    ],
  },
  {
    name: 'a JSON file',
    files: [
      ['main.pathogen', 'import g from "./data/g.json";\nlog(g[0].x);\n'],
      ['data/g.json', '[{ "x": 1 }]\n'],
    ],
  },
];

describe("the worker's walk is the CLI's", () => {
  it.each(CASES)(
    '$name: the same files asked for, the same errors in order, the same output',
    async ({ files: entries, folders = [] }) => {
      const files: Workspace = new Map(entries);
      const source = files.get('main.pathogen')!;
      const light = await client.resolveWorkspaceImports(source, workspaceInput(files, 'main.pathogen', folders));
      // The CLI's walk, recorded: it asks for exactly what the main thread's walk asked for.
      const recorded = engine.recordingHost(engine.createMemoryProjectHost(files, { label: LABEL, folders }));
      const cli = await engine.resolveModules(source, { host: recorded.host, entry: '/main.pathogen' });
      expect(new Map(light.imports!.answers)).toEqual(new Map(recorded.answers));
      expect(light.hasErrors).toBe(cli.errors.some((e) => e.file !== '/data/bad.csv'));

      const response = await engine.answerCompileRequest(
        structuredClone({ id: 1, type: 'compile' as const, source, options: { imports: light.imports } }),
      );
      if (cli.errors.length > 0) {
        expect(response.success).toBe(false);
        expect(response.loadErrors).toEqual(cli.errors);
        // As the panel words them: today's text, from the worker's list.
        expect(new client.WorkspaceLoadError(response.loadErrors!).message).toBe(
          new client.WorkspaceLoadError(cli.errors).message,
        );
      } else {
        expect(response.success).toBe(true);
        expect(response.result).toEqual(engine.compile(source, { modules: cli.graph }));
      }
    },
  );

  it("a CSV's log lines and values: the same as the CLI's, both readings bound by their own hints", async () => {
    const cities = freshCities();
    const files: Workspace = new Map([
      [
        'main.pathogen',
        'import all from "./data/cities.csv";\nimport some from "./data/cities.csv" with { columns: [{ key: "city", type: String }] };\nlog(all[0], some[0]);\n',
      ],
      ['data/cities.csv', cities],
    ]);
    const source = files.get('main.pathogen')!;
    const light = await client.resolveWorkspaceImports(source, workspaceInput(files));
    const response = await engine.answerCompileRequest({
      id: 1,
      type: 'compileWithContext',
      source,
      options: { imports: light.imports },
    });
    const { graph } = await cliWalk(files);
    const expected = engine.compileWithContext(source, { modules: graph });
    expect((response.result as { logs: unknown }).logs).toEqual(expected.logs);
    // Both log lines: the types read for the first import, the column the second leaves out.
    expect(graph.notes?.map((n) => n.line)).toEqual([1, 2]);
  });

  it('a path the main thread never asked about is an error, never a guess', async () => {
    const response = await engine.answerCompileRequest({
      id: 1,
      type: 'compile',
      source: 'import c from "./data/c.csv";\nlog(c);\n',
      options: { imports: { entry: '/main.pathogen', label: LABEL, answers: new Map() } },
    });
    expect(response.success).toBe(false);
    expect(response.error).toMatch(/\/data\/c\.csv/);
  });
});

describe('placing a failure, in the worker', () => {
  const MODULES: [string, string][] = [
    [
      'parts/gears.pathogen',
      "module;\n\nexport fn gear(center, radius, teeth) {\n  assert(teeth >= 3, 'a gear needs at least 3 teeth');\n  circle(center.x, center.y, radius);\n}\n",
    ],
    [
      'parts/kit.pathogen',
      'module;\n\nimport { gear } from "./gears.pathogen";\n\nexport fn pair(n) {\n  gear(Point(0, 0), 10, n);\n}\n',
    ],
    ['data/bad.csv', 'a,b\n1,2,3\n'],
  ];

  const SOURCES = {
    'a mistake in a data file': 'import c from "./data/bad.csv";\nlog(c);\n',
    'a call that fails in a module': 'import { pair } from "./parts/kit.pathogen";\npair(2);\n',
    "the program's own error": 'define ViewBox(0, 0, 100, 100);\nlet a = 1;\ncircle(a, nope, 3);\n',
  };

  it.each(Object.entries(SOURCES))(
    '%s: the diagnostics the main thread made from its own graph until now',
    async (_name, source) => {
      const files: Workspace = new Map([...MODULES, ['main.pathogen', source]]);
      const light = await client.resolveWorkspaceImports(source, workspaceInput(files));
      const response = await engine.answerCompileRequest({
        id: 1,
        type: 'compileWithContext',
        source,
        options: { imports: light.imports, placeErrors: true },
      });
      const { graph, errors } = await cliWalk(files);
      // What workspace-view's _readFailure computed on the main thread.
      const today = engine.getDiagnostics(new engine.StringTextDocument(source), {
        modules: graph,
        loadErrors: errors,
      });
      expect(response.success).toBe(false);
      expect(response.diagnostics).toEqual(today satisfies Diagnostic[]);
      expect(response.diagnostics!.length).toBeGreaterThan(0);
    },
  );

  it('without placeErrors, nothing is placed: a drawing in the program list needs only the message', async () => {
    const source = SOURCES["the program's own error"];
    const response = await engine.answerCompileRequest({ id: 1, type: 'compile', source, options: {} });
    expect(response.success).toBe(false);
    expect(response.diagnostics).toBeUndefined();
  });
});

describe('the compile client', () => {
  beforeEach(() => {
    EngineWorker.instances = [];
    vi.stubGlobal('Worker', EngineWorker);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the recorded answers, never a graph or a value, having read no data file', async () => {
    const cities = freshCities();
    const files: Workspace = new Map([
      ['main.pathogen', 'import cities from "./data/cities.csv";\nlog(cities[1].city);\n'],
      ['data/cities.csv', cities],
    ]);
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    reads.count = 0;
    const done = compiler.compileWithContext(files.get('main.pathogen')!, 1, undefined, {
      workspace: workspaceInput(files),
    });
    await until(() => EngineWorker.instances[0]?.posted.length === 1, 'the request posted');
    expect(reads.count).toBe(0);
    const options = EngineWorker.instances[0].posted[0].options!;
    expect(Object.keys(options).sort()).toEqual(['imports']);
    await EngineWorker.instances[0].answerAll();
    // The worker read it: the count sees a read, so the zero above is no read at all.
    expect(reads.count).toBe(1);
    const result = (await done) as { logs: { data?: unknown; message?: unknown }[] };
    expect(JSON.stringify(result.logs)).toContain('Bergen');
  });

  it('a load error: the panel’s text from the worker’s list, with the placed diagnostics, and no font notices', async () => {
    const files: Workspace = new Map([
      ['main.pathogen', 'import { x } from "./gone.pathogen";\nimport c from "./data/bad.csv";\nlog(c);\n'],
      ['data/bad.csv', 'a,b\n1,2,3\n'],
    ]);
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    const done = compiler
      .compileWithContext(files.get('main.pathogen')!, 1, undefined, {
        workspace: workspaceInput(files),
        placeErrors: true,
      })
      .catch((e: unknown) => e);
    await until(() => EngineWorker.instances[0]?.posted.length === 1, 'the request posted');
    await EngineWorker.instances[0].answerAll();
    const error = (await done) as InstanceType<typeof client.WorkspaceLoadError> & {
      diagnostics?: unknown[];
      fontNotices?: unknown;
    };
    const { errors } = await cliWalk(files);
    expect(error).toBeInstanceOf(client.WorkspaceLoadError);
    expect(error.message).toBe(new client.WorkspaceLoadError(errors).message);
    expect(error.message.split('\n')).toHaveLength(3);
    expect(error.diagnostics?.length).toBeGreaterThan(0);
    expect(error.fontNotices).toBeUndefined();
  });

  it('a runtime failure carries the placed diagnostics', async () => {
    const files: Workspace = new Map([['main.pathogen', 'let a = 1;\ncircle(a, nope, 3);\n']]);
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    const done = compiler
      .compileWithContext(files.get('main.pathogen')!, 1, undefined, {
        workspace: workspaceInput(files),
        placeErrors: true,
      })
      .catch((e: unknown) => e);
    await until(() => EngineWorker.instances[0]?.posted.length === 1, 'the request posted');
    await EngineWorker.instances[0].answerAll();
    const error = (await done) as Error & { diagnostics?: { message: string }[] };
    expect(error.message).toMatch(/nope/);
    expect(error.diagnostics?.map((d) => d.message)).toEqual([expect.stringMatching(/nope/)]);
  });

  it('a compile that works carries the names its imported files lack, when asked (note 131)', async () => {
    const cities = freshCities();
    const source = 'import cities from "./data/cities.csv";\nlog(cities[0].populaton);\n';
    const files: Workspace = new Map([
      ['main.pathogen', source],
      ['data/cities.csv', cities],
    ]);
    const expected = [
      {
        line: 2,
        column: source.split('\n')[1].indexOf('populaton') + 1,
        endLine: 2,
        endColumn: source.split('\n')[1].indexOf('populaton') + 1 + 'populaton'.length,
        message: 'data/cities.csv has no column populaton. Did you mean population?',
      },
    ];
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    reads.count = 0;
    const done = compiler.compileWithContext(source, 1, undefined, {
      workspace: workspaceInput(files),
      importWarnings: true,
    });
    await until(() => EngineWorker.instances[0]?.posted.length === 1, 'the request posted');
    // Asked of the worker, with the file still unread here.
    expect(EngineWorker.instances[0].posted[0].options!.importWarnings).toBe(true);
    expect(reads.count).toBe(0);
    await EngineWorker.instances[0].answerAll();
    const result = (await done) as { importWarnings?: unknown; logs: unknown[]; fontNotices?: unknown };
    expect(result.importWarnings).toEqual(expected);
    // Beside the result, which is whole: its rows, and what the font step adds.
    expect(JSON.stringify(result.logs)).toContain('populaton');
    expect(result.fontNotices).toEqual([]);

    // Not asked (a drawing in the program list): no list.
    const plain = new client.CompilerWorkerClient({ label: 'test' });
    const quiet = plain.compileWithContext(source, 1, undefined, { workspace: workspaceInput(files) });
    await until(() => EngineWorker.instances[1]?.posted.length === 1, 'the second request posted');
    await EngineWorker.instances[1].answerAll();
    expect('importWarnings' in ((await quiet) as object)).toBe(false);

    // With no worker, the same answer on this thread.
    vi.stubGlobal('Worker', undefined);
    const fallback = new client.CompilerWorkerClient({ label: 'test' });
    const here = (await fallback.compileWithContext(source, 1, undefined, {
      workspace: workspaceInput(files),
      importWarnings: true,
    })) as { importWarnings?: unknown };
    expect(here.importWarnings).toEqual(expected);
  });

  it('with no worker, the same request runs on the main thread: values bound, load errors placed', async () => {
    vi.stubGlobal('Worker', undefined);
    const cities = freshCities();
    const good: Workspace = new Map([
      ['main.pathogen', 'import cities from "./data/cities.csv";\nlog(cities[0].city);\n'],
      ['data/cities.csv', cities],
    ]);
    const compiler = new client.CompilerWorkerClient({ label: 'fallback' });
    const result = (await compiler.compile(good.get('main.pathogen')!, 1, undefined, {
      workspace: workspaceInput(good),
    })) as { logs: unknown[] };
    expect(JSON.stringify(result.logs)).toContain('Oslo');

    const bad: Workspace = new Map([
      ['main.pathogen', 'import c from "./data/bad.csv";\nlog(c);\n'],
      ['data/bad.csv', 'a,b\n1,2,3\n'],
    ]);
    const error = (await compiler
      .compile(bad.get('main.pathogen')!, 1, undefined, { workspace: workspaceInput(bad), placeErrors: true })
      .catch((e: unknown) => e)) as InstanceType<typeof client.WorkspaceLoadError> & { diagnostics?: unknown[] };
    const { errors } = await cliWalk(bad);
    expect(error).toBeInstanceOf(client.WorkspaceLoadError);
    expect(error.message).toBe(new client.WorkspaceLoadError(errors).message);
    expect(error.diagnostics?.length).toBeGreaterThan(0);
  });
});

describe("a program's imports for the program list and Copy Debug Info", () => {
  it('are read without reading a data file; a CSV with a mistake is still one of its files', async () => {
    const files: Workspace = new Map([
      ['main.pathogen', 'import { gear } from "./parts/gears.pathogen";\nimport c from "./data/bad.csv";\nlog(c);\n'],
      ['other.pathogen', 'M 0 0\n'],
      ['parts/gears.pathogen', GEARS],
      ['data/bad.csv', `a,b\n1,2,${freshCities().length}\n`],
    ]);
    const workspace = {
      texts: files,
      folders: [],
      entryPoints: ['main.pathogen'],
      openFile: 'other.pathogen',
    };
    reads.count = 0;
    const imports = await workspaceModules.programImports('main.pathogen', workspace);
    expect(reads.count).toBe(0);
    expect(workspaceModules.filesUsed(imports!).sort()).toEqual(['data/bad.csv', 'parts/gears.pathogen']);
    // Its mistake is the worker's to find: the files the program reads are all known.
    expect(imports!.loadErrors).toEqual([]);
  });

  it("aren't read for the editor's own graph while a data file is open", async () => {
    const files: Workspace = new Map([
      ['main.pathogen', 'import c from "./data/c.csv";\nlog(c);\n'],
      ['data/c.csv', freshCities()],
    ]);
    reads.count = 0;
    await workspaceModules.refreshOpenFileModules({
      texts: files,
      folders: [],
      entryPoints: ['main.pathogen'],
      openFile: 'data/c.csv',
    });
    expect(reads.count).toBe(0);
  });
});

describe("a failure the worker doesn't place", () => {
  it("imports it couldn't read again: placed nowhere, so the panel reads the message", async () => {
    const response = await engine.answerCompileRequest({
      id: 1,
      type: 'compile',
      source: 'import c from "./data/c.csv";\nlog(c);\n',
      options: { imports: { entry: '/main.pathogen', label: LABEL, answers: new Map() }, placeErrors: true },
    });
    expect(response.success).toBe(false);
    // Not the no-project-folder error getDiagnostics gives a program whose imports weren't read.
    expect(response.diagnostics).toEqual([]);
  });

  it.skipIf(!existsSync(FONT_PATH))(
    'one that asks for more Font slices: it is retried with them, so not yet',
    async () => {
      // Only the latin slice is loaded, so the Cyrillic selection is empty and [0] fails (tests/font-namespace.test.ts).
      const bytes = readFileSync(FONT_PATH);
      const fonts = engine.createFontRegistry();
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      engine.addFont(fonts, 'Raleway', 700, 'normal', buffer, [[0, 0x24f]]);
      const source =
        'let styles = #{ font-family: Raleway; font-weight: 700; font-size: 48; };\nlet c = Font.glyphs(styles, "Cyrillic");\nlog(c[0].char);\n';
      const response = await engine.answerCompileRequest({
        id: 1,
        type: 'compile',
        source,
        options: { fonts, placeErrors: true },
      });
      expect(response.success).toBe(false);
      expect(response.fontCoverageRequests).toBeDefined();
      expect(response.diagnostics).toBeUndefined();
    },
  );
});

describe('posting an answer', () => {
  it("a result that won't clone is posted as a failure, so the page hears back", async () => {
    const { postAnswer } = await import('../src/compile-request');
    const posted: unknown[] = [];
    let first = true;
    await postAnswer({ id: 7, type: 'compile', source: 'M 0 0' }, (response) => {
      if (first) {
        first = false;
        throw new Error('could not be cloned');
      }
      posted.push(response);
    });
    expect(posted).toEqual([{ id: 7, type: 'compile', success: false, error: 'could not be cloned' }]);
  });
});
