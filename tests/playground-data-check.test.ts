// @vitest-environment jsdom
//
// Phase 3b step 6b (note 97; docs/workspace-files.md "Data files"): the
// editor checks an open data file in a worker, once for each way the
// workspace's imports read it, with the message each import gives:
// "A CSV file is checked with the hints of the imports that read it, so a
// prices.csv imported with { delimiter: ";", decimal: "," } isn't underlined
// as rows with too many cells. A CSV file that no program or module imports
// is checked without hints, so it's read with commas between cells (tabs in a
// .tsv file). When two imports read it with different hints, it's checked
// with each, and an underline names the import whose hints it's for."

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const loadEngine = async () => import('../src');
const loadClient = async () => import('../playground/services/compiler-worker.js');
const loadCheck = async () => import('../playground/services/data-check.js');
let engine: Awaited<ReturnType<typeof loadEngine>>;
let client: Awaited<ReturnType<typeof loadClient>>;
let check: Awaited<ReturnType<typeof loadCheck>>;

beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
  client = await loadClient();
  check = await loadCheck();
});

const FORMATS = 'module;\nexport const semis = { delimiter: ";", decimal: "," };\n';
const PRICES = 'part;price\nbolt;1,5\nnut;0,25\n';

function workspaceOf(files: [string, string][], openFile: string) {
  return { texts: new Map(files), folders: [], entryPoints: ['main.pathogen'], openFile };
}

/** dataFileReadings over a workspace, as the playground calls it. */
async function readingsOf(files: [string, string][], path: string) {
  const texts = new Map(files);
  const host = engine.createMemoryProjectHost(texts, { label: 'test' });
  const sources = new Map([...texts].filter(([p]) => p.endsWith('.pathogen')).map(([p, t]) => [`/${p}`, t]));
  return engine.dataFileReadings(host, sources, path);
}

describe('how the imports read a data file', () => {
  it('no import: not imported, no reading', async () => {
    expect(
      await readingsOf(
        [
          ['main.pathogen', 'M 0 0\n'],
          ['data/prices.csv', PRICES],
        ],
        '/data/prices.csv',
      ),
    ).toEqual({
      imported: false,
      readings: [],
    });
  });

  it('one import: one reading, with its file and line', async () => {
    const { imported, readings } = await readingsOf(
      [
        ['main.pathogen', 'define ViewBox(0, 0, 10, 10);\nimport prices from "./data/prices.csv";\nlog(prices);\n'],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(imported).toBe(true);
    expect(readings.map((r) => [r.key, r.format, r.imports])).toEqual([
      ['/data/prices.csv', 'csv', [{ file: '/main.pathogen', line: 2 }]],
    ]);
  });

  it('the same hints in two files are one reading, with both imports; other hints are another', async () => {
    const { readings } = await readingsOf(
      [
        [
          'main.pathogen',
          'import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };\nlog(prices);\n',
        ],
        [
          'parts/kit.pathogen',
          'module;\nimport prices from "../data/prices.csv" with { decimal: ",", delimiter: ";" };\nimport raw from "../data/prices.csv";\nexport const n = prices.length + raw.length;\n',
        ],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(readings.map((r) => [r.hints?.delimiter, r.imports])).toEqual([
      [
        ';',
        [
          { file: '/main.pathogen', line: 1 },
          { file: '/parts/kit.pathogen', line: 2 },
        ],
      ],
      [',', [{ file: '/parts/kit.pathogen', line: 3 }]],
    ]);
  });

  it('a format from a module: its hints, and its name and module for the advice', async () => {
    const { readings } = await readingsOf(
      [
        [
          'main.pathogen',
          'import prices from "./data/prices.csv" with semis;\nimport { semis } from "./formats.pathogen";\n',
        ],
        ['formats.pathogen', FORMATS],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(readings.map((r) => [r.hints?.delimiter, r.hints?.decimal, r.where])).toEqual([
      [';', ',', { format: 'semis', module: 'formats.pathogen' }],
    ]);
  });

  it('imported only with hints that have a mistake: imported, but no reading (the mistake shows at the import)', async () => {
    for (const main of [
      'import prices from "./data/prices.csv" with { delimitr: ";" };\n',
      'import prices from "./data/prices.csv" with nothing;\n',
    ]) {
      expect(
        await readingsOf(
          [
            ['main.pathogen', main],
            ['data/prices.csv', PRICES],
          ],
          '/data/prices.csv',
        ),
      ).toEqual({
        imported: true,
        readings: [],
      });
    }
  });

  it('one file importing it twice, the same hints in another order: one reading, both imports', async () => {
    const { readings } = await readingsOf(
      [
        [
          'main.pathogen',
          'import a from "./data/prices.csv" with { delimiter: ";", decimal: "," };\nimport b from "./data/prices.csv" with { decimal: ",", delimiter: ";" };\n',
        ],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(readings.map((r) => r.imports)).toEqual([
      [
        { file: '/main.pathogen', line: 1 },
        { file: '/main.pathogen', line: 2 },
      ],
    ]);
  });

  it('an import whose path differs in letter case reads another path: not an import of this file', async () => {
    const result = await readingsOf(
      [
        ['main.pathogen', 'import prices from "./data/Prices.csv";\n'],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(result).toEqual({ imported: false, readings: [] });
  });
});

describe('the check, in the worker', () => {
  const request = (text: string, readings: Awaited<ReturnType<typeof readingsOf>>, path = '/data/prices.csv') => ({
    id: 1,
    type: 'checkData' as const,
    path,
    text,
    ...readings,
  });
  /** The check's result; a failed check fails the test. */
  const checked = (req: ReturnType<typeof request>) => {
    const response = engine.answerDataCheck(req);
    if (!response.success) throw new Error(response.error);
    return response.result;
  };

  it('no import: read with its format’s defaults, so semicolons are a mistake with the advice', async () => {
    const readings = await readingsOf([['data/prices.csv', PRICES]], '/data/prices.csv');
    const result = checked(request(PRICES, readings));
    expect(result.mistakes).toHaveLength(1);
    expect(result.mistakes[0]).toMatchObject({ line: 2, imports: [] });
    expect(result.mistakes[0].message).toContain('import it with { delimiter: ";", decimal: "," }');
    expect(result.readMs).toBeGreaterThanOrEqual(0);
  });

  it('imported with { delimiter: ";", decimal: "," }: no mistake', async () => {
    const readings = await readingsOf(
      [
        ['main.pathogen', 'import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };\n'],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(checked(request(PRICES, readings)).mistakes).toEqual([]);
  });

  it("two readings: a mistake one of them finds names that one's import, in the words the compile gives", async () => {
    const files: [string, string][] = [
      [
        'main.pathogen',
        'import good from "./data/prices.csv" with semis;\nimport { semis } from "./formats.pathogen";\nimport raw from "./data/prices.csv";\nlog(good, raw);\n',
      ],
      ['formats.pathogen', FORMATS],
      ['data/prices.csv', PRICES],
    ];
    const readings = await readingsOf(files, '/data/prices.csv');
    const { mistakes } = checked(request(PRICES, readings));
    expect(mistakes.map((m) => m.imports)).toEqual([[{ file: '/main.pathogen', line: 3 }]]);
    // The compile's own error for that import, word for word.
    const texts = new Map(files);
    const { errors } = await engine.resolveModules(texts.get('main.pathogen')!, {
      host: engine.createMemoryProjectHost(texts, { label: 'test' }),
      entry: '/main.pathogen',
    });
    expect(errors.map((e) => [e.file, e.line, e.message])).toEqual([
      ['/data/prices.csv', mistakes[0].line, mistakes[0].message],
    ]);
  });

  it('one mistake both readings find: listed once, with both imports', async () => {
    const broken = 'part;price\n"bolt;1,5\n';
    const readings = await readingsOf(
      [
        [
          'main.pathogen',
          'import a from "./data/prices.csv" with { delimiter: ";", decimal: "," };\nimport b from "./data/prices.csv";\n',
        ],
        ['data/prices.csv', broken],
      ],
      '/data/prices.csv',
    );
    const { mistakes } = checked(request(broken, readings));
    expect(mistakes).toHaveLength(1);
    expect(mistakes[0].imports).toEqual([
      { file: '/main.pathogen', line: 1 },
      { file: '/main.pathogen', line: 2 },
    ]);
  });

  it('imported, but every import’s hints have a mistake: not read, nothing marked', async () => {
    const readings = await readingsOf(
      [
        ['main.pathogen', 'import p from "./data/prices.csv" with { delimitr: ";" };\n'],
        ['data/prices.csv', PRICES],
      ],
      '/data/prices.csv',
    );
    expect(checked(request(PRICES, readings)).mistakes).toEqual([]);
  });

  it('a JSON file: its JSON mistake, as before', async () => {
    const json = '[\n  { "x": 1 }\n  { "x": 2 }\n]';
    const readings = await readingsOf([['data/gears.json', json]], '/data/gears.json');
    const { mistakes } = checked(request(json, readings, '/data/gears.json'));
    expect(mistakes).toEqual([{ line: 3, column: 3, message: 'expected , or ] after an array item', imports: [] }]);
  });

  it('a JSON file reads one way whatever its imports say: imported only with hints (a mistake), still checked', async () => {
    const json = '[\n  { "x": 1 }\n  { "x": 2 }\n]';
    const readings = await readingsOf(
      [
        ['main.pathogen', 'import gears from "./data/gears.json" with { delimiter: ";" };\n'],
        ['data/gears.json', json],
      ],
      '/data/gears.json',
    );
    expect(readings).toEqual({ imported: true, readings: [] });
    expect(checked(request(json, readings, '/data/gears.json')).mistakes.map((m) => m.line)).toEqual([3]);
  });

  it('an empty CSV (a new one starts empty) is a file with no rows: nothing marked, imported or not', async () => {
    for (const main of [null, 'import rows from "./data/new.csv";\nlog(rows);\n']) {
      const files: [string, string][] = [
        ['data/new.csv', ''],
        ...(main ? [['main.pathogen', main] as [string, string]] : []),
      ];
      const readings = await readingsOf(files, '/data/new.csv');
      expect(readings.imported).toBe(main !== null);
      expect(checked(request('', readings, '/data/new.csv')).mistakes).toEqual([]);
    }
  });

  it('a check that fails answers why, so the page hears back', () => {
    const response = engine.answerDataCheck({
      id: 4,
      type: 'checkData',
      path: '/data/prices.csv',
      text: null as unknown as string,
      imported: false,
      readings: [],
    });
    expect(response).toMatchObject({ id: 4, type: 'checkData', success: false });
  });
});

describe("the editor's marks", () => {
  const one = { line: 2, column: 1, wholeLine: true, message: '3 cells, but the header has 2.' };

  it('one reading: the message alone, as a JSON mistake was', () => {
    const marks = check.dataMistakeMarks([{ ...one, imports: [{ file: '/main.pathogen', line: 1 }] }], 1);
    expect(marks).toEqual({
      positions: [{ line: 2, column: 1, message: '3 cells, but the header has 2.' }],
      status: 'Line 2: 3 cells, but the header has 2.',
    });
  });

  it('two readings: each mistake names the imports whose hints find it', () => {
    const marks = check.dataMistakeMarks(
      [
        { ...one, imports: [{ file: '/main.pathogen', line: 3 }] },
        {
          line: 4,
          column: 7,
          message: 'a quote is never closed.',
          imports: [{ file: '/parts/kit.pathogen', line: 2 }],
        },
      ],
      2,
    );
    expect(marks).toEqual({
      positions: [
        { line: 2, column: 1, message: '3 cells, but the header has 2.\nimported from main.pathogen line 3' },
        { line: 4, column: 7, message: 'a quote is never closed.\nimported from parts/kit.pathogen line 2' },
      ],
      // Each a sentence, so a screen reader pauses between them.
      status:
        'Line 2: 3 cells, but the header has 2. (imported from main.pathogen line 3). Line 4: a quote is never closed. (imported from parts/kit.pathogen line 2).',
    });
  });

  it('two mistakes at one place, from two readings: one mark holding both', () => {
    const marks = check.dataMistakeMarks(
      [
        { ...one, imports: [{ file: '/main.pathogen', line: 1 }] },
        { ...one, message: 'the header has no column price.', imports: [{ file: '/main.pathogen', line: 2 }] },
      ],
      2,
    );
    expect(marks.positions).toEqual([
      {
        line: 2,
        column: 1,
        message:
          '3 cells, but the header has 2.\nimported from main.pathogen line 1\nthe header has no column price.\nimported from main.pathogen line 2',
      },
    ]);
  });

  it('no mistake: no marks, no status', () => {
    expect(check.dataMistakeMarks([], 2)).toEqual({ positions: [], status: '' });
  });
});

describe('the wait after an edit follows the last read', () => {
  it('150 ms at least; about twice the last read; a second at most', () => {
    expect([0, 40, 100, 300, 499, 800].map((ms) => check.dataCheckWait(ms))).toEqual([150, 150, 200, 600, 998, 1000]);
  });
});

describe('checkDataFile', () => {
  const files: [string, string][] = [
    ['main.pathogen', 'import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };\nlog(prices);\n'],
    ['data/prices.csv', PRICES],
  ];

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    // No worker here: the check runs on this thread, as the worker's code.
    vi.stubGlobal('Worker', undefined);
  });

  it('checks with the readings, and works them out again only when a Pathogen file or a path changes', async () => {
    // The library's namespace can't be spied on in place: the page gets a copy holding the spy.
    const readings = vi.fn(engine.dataFileReadings);
    const page = window as unknown as { PathogenLang: unknown };
    page.PathogenLang = { ...engine, dataFileReadings: readings };
    try {
      const first = await check.checkDataFile('data/prices.csv', PRICES, workspaceOf(files, 'data/prices.csv'));
      expect(first?.mistakes).toEqual([]);
      expect(first?.ways).toBe(1);
      // Typing in the CSV: the same readings.
      const typed = `${PRICES}washer;0,1;9\n`;
      const second = await check.checkDataFile(
        'data/prices.csv',
        typed,
        workspaceOf([files[0], ['data/prices.csv', typed]], 'data/prices.csv'),
      );
      expect(second?.mistakes.map((m: { line: number }) => m.line)).toEqual([4]);
      expect(readings).toHaveBeenCalledTimes(1);
      // The program's import changes: worked out again.
      const plain: [string, string] = ['main.pathogen', 'import prices from "./data/prices.csv";\n'];
      const third = await check.checkDataFile(
        'data/prices.csv',
        PRICES,
        workspaceOf([plain, files[1]], 'data/prices.csv'),
      );
      expect(readings).toHaveBeenCalledTimes(2);
      expect(third?.mistakes).toHaveLength(1);
    } finally {
      page.PathogenLang = engine;
    }
  });
});

describe('the data checker', () => {
  class EngineWorker {
    static instances: EngineWorker[] = [];

    onmessage: ((event: { data: unknown }) => void) | null = null;

    onerror: ((event: unknown) => void) | null = null;

    constructor() {
      EngineWorker.instances.push(this);
    }

    postMessage(message: unknown): void {
      const request = structuredClone(message) as Parameters<typeof engine.answerDataCheck>[0];
      expect(request.type).toBe('checkData');
      queueMicrotask(() => this.onmessage?.({ data: structuredClone(engine.answerDataCheck(request)) }));
    }

    terminated = false;

    terminate(): void {
      this.terminated = true;
    }
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the text and the readings to its own worker, and hears back the mistakes', async () => {
    EngineWorker.instances = [];
    vi.stubGlobal('Worker', EngineWorker);
    const checker = new client.CompilerWorkerClient({ label: 'data' });
    const result = await checker.checkData({ path: '/data/prices.csv', text: PRICES, imported: false, readings: [] });
    expect(EngineWorker.instances).toHaveLength(1);
    expect(result.mistakes).toHaveLength(1);
  });
});
