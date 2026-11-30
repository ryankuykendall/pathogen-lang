// Phase 3b, step 7 (note 98): the playground's UI for CSV and TSV files, in
// the served playground against the dev API, in both themes, against mockups
// v1 (../mockups-3b-csv-files/) and v2 (../mockups-3b-declared-columns/).
//
// 1. The sheet icon (mockup 1a, approved in note 90) on a CSV's and a TSV's
//    tree row and tab; a JSON file keeps the braces.
// 2. The CSV highlighting, proposal A (mockup 1a): the header bold; each cell
//    coloured as Pathogen reads it on its own, so 0150 is plain among the
//    numbers; text in quotes in the string colour.
// 3. Split with the hints of the import that reads it: prices.csv, read by a
//    module with { delimiter: ";", decimal: "," }, shows 1,5 as a number; a
//    TSV is split at its tabs.
// 4. Format Document is off on a CSV.
// 5. The console's log lines (mockups 5f, 5g): the types read from the cells,
//    the declaration to paste; with declared columns, the column left out.
// 6. A row with a cell too many (mockup 4a): marked, in the panel, dotted.
// 7. New data file… (mockups 2a to 2c): six extensions, .csv chosen, the new
//    file empty and open, with the sheet. (verify-3a-step7.ts's dialog check,
//    out of date since step 2's .csv and .tsv.)
// 8. The read-only viewer (<source-files>, its storybook story): a CSV
//    highlighted as in the editor, with its extension's defaults.
// 9. The storybook's upload toast names a reason an upload has today.
// Screenshots go to project-docs/modules/verify/3b-step7/.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/verify-3b-step7.ts

import { mkdirSync, writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const SHOTS = 'project-docs/modules/verify/3b-step7';
const RESULTS = 'project-docs/modules/verify/verify-3b-step7-results.json';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// The mockups' files (mockups-3b-declared-columns/shoot.ts).
const CITIES = `name,x,y,population,capital,postcode
Oslo,60,30,709000,true,0150
Bergen,25,28,286000,false,5003
Tromsø,75,8,77000,false,9008
"Kristiansand, Agder",40,48,116000,false,4611
`;
// Mockup 4a: 77,000 in line 4 makes seven cells.
const CITIES_RAGGED = CITIES.replace('Tromsø,75,8,77000', 'Tromsø,75,8,77,000');
const GEARS = `[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 150, "y": 50, "radius": 28, "teeth": 8 }
]
`;
const DRAW = `
define ViewBox(0, 0, 100, 50);

for (city in cities) {
  circle(city.x, city.y, sqrt(city.population) / 200);
  if (city.capital) {
    circle(city.x, city.y, 7);
  }
}
`;
const MAIN = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv";
${DRAW}`;
const MAIN_DECLARED = `// Cities, from the table in data/cities.csv.
import cities from "./data/cities.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "x", type: Number },
    { key: "y", type: Number },
    { key: "population", type: Integer },
    { key: "capital", type: Boolean }
  ]
};
${DRAW}`;
// A module reads prices.csv with its hints; no program imports it.
const PRICES_MODULE = `module;
import prices from "../data/prices.csv" with { delimiter: ";", decimal: "," };
export const count = prices.length;
`;
const PRICES = 'part;price;weight\nbolt;1,5;2\nnut;0,25;1\n';
const STATIONS = 'name\tx\ty\nBlindern\t1.5\t2\n';

const TYPES_READ =
  'data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: [{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Number }, { key: "capital", type: Boolean }, { key: "postcode", type: String }] }';
const LEFT_OUT = "data/cities.csv: postcode isn't in columns, so the rows leave it out.";
const UPLOAD_REASON = "cities.csv: isn't UTF-8 text";

mkdirSync(SHOTS, { recursive: true });
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 800)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

async function waitFor<T>(what: string, probe: () => Promise<T | null | false>, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await new Promise((r) => {
      setTimeout(r, 200);
    });
  }
  console.log(`  (timed out waiting for ${what})`);
  return null;
}

const pause = async (ms: number): Promise<void> =>
  new Promise((r) => {
    setTimeout(r, ms);
  });

const FIND = `
  window.__find = (sel) => {
    const walk = (root) => {
      const hit = root.querySelector(sel);
      if (hit) return hit;
      for (const el of root.querySelectorAll('*')) {
        const inner = el.shadowRoot ? walk(el.shadowRoot) : null;
        if (inner) return inner;
      }
      return null;
    };
    return walk(document);
  };
  window.__findAll = (sel) => {
    const out = [];
    const walk = (root) => {
      out.push(...root.querySelectorAll(sel));
      for (const el of root.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot);
    };
    walk(document);
    return out;
  };
  // Every text under a root, through shadow roots.
  window.__deepText = (root) => {
    const parts = [];
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) parts.push(child.textContent);
        else if (child.nodeType === 1 && child.tagName !== 'STYLE') {
          if (child.shadowRoot) walk(child.shadowRoot);
          walk(child);
        }
      }
    };
    if (root.shadowRoot) walk(root.shadowRoot);
    walk(root);
    return parts.join(' ').replace(/\\s+/g, ' ').trim();
  };
  // A line of a CodeMirror view as runs of text with their colour and weight.
  window.__runs = (root, lineIndex) => {
    const line = root.querySelectorAll('.cm-line')[lineIndex];
    if (!line) return null;
    const runs = [];
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const style = getComputedStyle(node.parentElement);
      runs.push({ text: node.textContent, color: style.color, weight: style.fontWeight, styled: node.parentElement !== line });
    }
    return { runs, plain: getComputedStyle(line).color };
  };
`;

const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const TREE = `window.__find('file-tree').shadowRoot`;
const TABS = `window.__find('editor-tabs').shadowRoot`;
const CRUMB = `window.__find('app-breadcrumb').shadowRoot`;

/** The sheet's path, and the braces' (playground/utils/file-icons.ts). */
const SHEET_MARK = 'M3 9h18';
const BRACES_MARK = 'M8 3H7';

async function click(page: Page, root: string, selector: string): Promise<void> {
  const at = (await page.evaluate(`(() => {
    const el = (${root}).querySelector('${selector}');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)) as { x: number; y: number } | null;
  if (!at) throw new Error(`nothing at ${selector}`);
  await page.mouse.click(at.x, at.y);
  await pause(400);
}

async function setText(page: Page, text: string): Promise<void> {
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(text)} } });
  })()`);
}

async function openFile(page: Page, path: string, text: string): Promise<void> {
  await waitFor('the load', async () => page.evaluate(`!${WV}._loadingWorkspace`));
  for (let attempt = 0; attempt < 2; attempt++) {
    await click(page, TREE, `.row.file[data-path="${path}"]`);
    const open = await waitFor(
      `${path} in the editor`,
      async () => page.evaluate(`${PANE}._editor.state.doc.toString() === ${JSON.stringify(text)}`),
      8_000,
    );
    if (open) return;
  }
}

async function shot(page: Page, name: string, theme: string): Promise<void> {
  await pause(500);
  await page.screenshot({ path: `${SHOTS}/${name}-${theme}.png` });
}

/** Open a storybook page and pick a story by its tab's name. */
async function story(page: Page, component: string, name: string): Promise<boolean> {
  await page.goto(`${PAGES_URL}/storybook/${component}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  const picked = await waitFor(`the story "${name}"`, async () =>
    page.evaluate(`(() => {
      const tab = window.__findAll('.story-tab').find((t) => t.textContent.trim() === ${JSON.stringify(name)});
      if (!tab) return false;
      tab.click();
      return true;
    })()`),
  );
  await pause(800);
  return picked === true;
}

interface Run {
  text: string;
  color: string;
  weight: string;
  styled: boolean;
}

/** The editor's line `n` (1-based) as runs. */
async function runsOf(page: Page, root: string, n: number): Promise<{ runs: Run[]; plain: string } | null> {
  return (await page.evaluate(`window.__runs(${root}, ${n - 1})`)) as { runs: Run[]; plain: string } | null;
}

/** The run holding `cell` as a whole cell (between delimiters or the line's ends). */
function runOf(line: { runs: Run[] } | null, cell: string, delimiter = ','): Run | null {
  if (!line) return null;
  for (const run of line.runs) {
    const parts = run.text.split(delimiter).map((p) => p.trim());
    if (run.text === cell || parts.includes(cell)) return run;
  }
  return null;
}

const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
try {
  const created = await api('POST', '/workspace', {
    name: 'Norway cities',
    files: {
      'main.pathogen': { text: MAIN },
      'parts/prices.pathogen': { text: PRICES_MODULE },
      'data/cities.csv': { text: CITIES },
      'data/gears.json': { text: GEARS },
      'data/prices.csv': { text: PRICES },
      'data/stations.tsv': { text: STATIONS },
    },
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  check('the dev API creates the workspace with CSV and TSV files', typeof id === 'string', created);
  made.push(id);

  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage();
    page.on('dialog', (d) => void d.accept());
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.evaluateOnNewDocument(FIND);
    await page.evaluateOnNewDocument(
      (key: string, value: string, chosen: string) => {
        localStorage.setItem(key, value);
        localStorage.setItem('pathogen-theme', chosen);
      },
      ANON_KEY,
      ownerId,
      theme,
    );
    await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitFor('the editor', async () => page.evaluate(`!!${PANE}?._editor`));
    await waitFor('the tree', async () => page.evaluate(`!!${TREE}.querySelector('[data-path="data/cities.csv"]')`));
    const say = (label: string): string => `${label} (${theme})`;

    // 1. The sheet on the CSV's and the TSV's rows; the braces on the JSON's.
    const rowIcons = (await page.evaluate(`(() => {
      const icon = (p) => {
        const row = ${TREE}.querySelector('.row.file[data-path="' + p + '"]');
        return row ? { className: row.className, svg: row.querySelector('.icon').innerHTML } : null;
      };
      return { csv: icon('data/cities.csv'), tsv: icon('data/stations.tsv'), json: icon('data/gears.json') };
    })()`)) as Record<'csv' | 'tsv' | 'json', { className: string; svg: string } | null>;
    check(
      say('the tree: the sheet on cities.csv and stations.tsv, the braces on gears.json; all data rows'),
      !!rowIcons.csv?.svg.includes(SHEET_MARK) &&
        !!rowIcons.tsv?.svg.includes(SHEET_MARK) &&
        !!rowIcons.json?.svg.includes(BRACES_MARK) &&
        [rowIcons.csv, rowIcons.tsv, rowIcons.json].every((r) => r?.className.split(' ').includes('data')),
      rowIcons,
    );

    // 2. cities.csv open: its tab, and highlighting A.
    await openFile(page, 'data/cities.csv', CITIES);
    const tab = (await page.evaluate(`(() => {
      const t = ${TABS}.querySelector('[data-path="data/cities.csv"]');
      return t ? { label: t.querySelector('.label').textContent, className: t.className, lock: !!t.querySelector('.lock'), svg: t.querySelector('.icon').innerHTML } : null;
    })()`)) as { label: string; className: string; lock: boolean; svg: string } | null;
    check(
      say('its tab: cities.csv, the sheet, a data tab, no lock'),
      tab?.label === 'cities.csv' && tab.svg.includes(SHEET_MARK) && tab.className.split(' ').includes('data') && !tab.lock,
      tab,
    );

    const editorRoot = `${PANE}.shadowRoot`;
    const header = await runsOf(page, editorRoot, 1);
    const headerCells = ['name', 'x', 'y', 'population', 'capital', 'postcode'].map((c) => runOf(header, c));
    check(
      say('the header line is bold'),
      headerCells.every((r) => r !== null && Number(r.weight) >= 600),
      header,
    );
    const oslo = await runsOf(page, editorRoot, 2);
    const bergen = await runsOf(page, editorRoot, 3);
    const kristiansand = await runsOf(page, editorRoot, 5);
    const number = runOf(oslo, '60');
    const plain = oslo?.plain ?? '';
    check(
      say('a number cell has the number colour, not the text colour'),
      number !== null && number.styled && number.color !== plain,
      oslo,
    );
    check(
      say('true has a colour of its own'),
      (() => {
        const t = runOf(oslo, 'true');
        return t !== null && t.styled && t.color !== plain && t.color !== number?.color;
      })(),
      oslo,
    );
    check(
      say('0150 is plain among the numbers (a leading zero keeps it text), as Oslo is'),
      runOf(oslo, '0150')?.color === plain && runOf(oslo, 'Oslo')?.color === plain,
      oslo,
    );
    check(say('5003, read on its own, is a number'), runOf(bergen, '5003')?.color === number?.color, bergen);
    check(
      say('text in quotes has the string colour'),
      (() => {
        const q = runOf(kristiansand, '"Kristiansand, Agder"') ?? kristiansand?.runs.find((r) => r.text.includes('Kristiansand')) ?? null;
        return q !== null && q.styled && q.color !== plain && q.color !== number?.color;
      })(),
      kristiansand,
    );
    await shot(page, '1a-csv-cells', theme);

    // 4. Format Document is off on a CSV.
    await click(page, CRUMB, '.menu-btn');
    const format = (await page.evaluate(`(() => {
      const b = ${CRUMB}.querySelector('[data-action="format-document"]');
      return b ? { disabled: b.disabled, text: b.textContent.replace(/\\s+/g, ' ').trim() } : null;
    })()`)) as { disabled: boolean; text: string } | null;
    check(
      say('Format Document is off on a CSV, and says why'),
      format?.disabled === true && format.text.includes('It formats Pathogen code'),
      format,
    );
    await page.keyboard.press('Escape');
    await pause(300);

    // 3. prices.csv, read by a module with semicolons and decimal commas: split as it reads it.
    await openFile(page, 'data/prices.csv', PRICES);
    const prices = await waitFor(
      'prices.csv split at its semicolons',
      async () => {
        const line = await runsOf(page, editorRoot, 2);
        const run = runOf(line, '1,5', ';');
        return run !== null && run.styled && run.color !== line?.plain ? line : null;
      },
      10_000,
    );
    check(
      say('prices.csv, read by a module with { delimiter: ";", decimal: "," }: 1,5 is a number'),
      prices !== null && runOf(prices, '1,5', ';')?.color === number?.color,
      prices ?? (await runsOf(page, editorRoot, 2)),
    );
    const priceMarks = (await page.evaluate(`${editorRoot}.querySelectorAll('.cm-error-line, .cm-error-char').length`)) as number;
    check(say('and has no mark: its module’s hints read it'), priceMarks === 0, priceMarks);
    // The next check answers with the same hints: the file isn't split and coloured again
    // (the compartment hands back the language it holds, and its shape is known).
    await page.evaluate(`window.__language = ${PANE}._csvCompartment.get(${PANE}._editor.state)`);
    await setText(page, `${PRICES}washer;0,1;1\n`);
    await pause(2000);
    const kept = (await page.evaluate(
      `!!window.__language && ${PANE}._csvCompartment.get(${PANE}._editor.state) === window.__language`,
    )) as boolean;
    check(say('a later check with the same hints leaves the highlighting as it is'), kept);
    await setText(page, PRICES);

    await openFile(page, 'data/stations.tsv', STATIONS);
    const station = await runsOf(page, editorRoot, 2);
    check(say('stations.tsv: split at its tabs, 1.5 a number'), runOf(station, '1.5', '\t')?.color === number?.color, station);
    const stationTab = (await page.evaluate(
      `${TABS}.querySelector('[data-path="data/stations.tsv"] .icon')?.innerHTML ?? ''`,
    )) as string;
    check(say('its tab has the sheet'), stationTab.includes(SHEET_MARK), stationTab);

    // 5. The console's log lines (mockups 5f, 5g).
    await openFile(page, 'main.pathogen', MAIN);
    if (!(await page.evaluate(`${CRUMB}.querySelector('#console-toggle')?.classList.contains('active')`))) {
      await click(page, CRUMB, '#console-toggle');
    }
    const CONSOLE = `window.__find('console-pane')`;
    const typesRead = await waitFor('the types-read log line', async () => {
      const text = (await page.evaluate(`window.__deepText(${CONSOLE})`)) as string;
      return text.includes(TYPES_READ) ? text : null;
    });
    check(
      say('the console: "Line 2:" and the types read, the declaration to paste'),
      typesRead !== null && typesRead.includes(`Line 2: ${TYPES_READ}`),
      typesRead ?? (await page.evaluate(`window.__deepText(${CONSOLE})`)),
    );
    await shot(page, '5f-log-types-read', theme);
    await setText(page, MAIN_DECLARED);
    const leftOut = await waitFor('the left-out log line', async () => {
      const text = (await page.evaluate(`window.__deepText(${CONSOLE})`)) as string;
      return text.includes(LEFT_OUT) ? text : null;
    });
    check(
      say('with declared columns: postcode left out, at line 2'),
      leftOut !== null && leftOut.includes(`Line 2: ${LEFT_OUT}`) && !leftOut.includes('were read from its cells'),
      leftOut ?? (await page.evaluate(`window.__deepText(${CONSOLE})`)),
    );
    await shot(page, '5g-log-left-out', theme);
    await setText(page, MAIN);
    await click(page, CRUMB, '#console-toggle');

    // 6. A row with a cell too many (mockup 4a).
    await openFile(page, 'data/cities.csv', CITIES);
    await setText(page, CITIES_RAGGED);
    const ragged = await waitFor('the ragged row marked', async () =>
      page.evaluate(`(() => {
        const lines = [...${editorRoot}.querySelectorAll('.cm-line')];
        const l = ${editorRoot}.querySelector('.cm-error-line');
        return l ? { line: lines.indexOf(l) + 1, title: l.getAttribute('title') } : null;
      })()`),
    );
    check(
      say('77,000 in line 4: the line marked, "7 cells, but the header has 6"'),
      (ragged as { line: number; title: string } | null)?.line === 4 &&
        ((ragged as { title: string }).title ?? '').startsWith('7 cells, but the header has 6'),
      ragged,
    );
    const panel = await waitFor('the panel', async () => {
      const text = (await page.evaluate(`(() => {
        const p = ${WV}.shadowRoot.querySelector('error-panel');
        return p && p.classList.contains('visible') ? window.__deepText(p) : '';
      })()`)) as string;
      return text.includes('data/cities.csv') ? text : null;
    });
    check(
      say('the panel: under data/cities.csv, line 4, imported from main.pathogen line 2'),
      /data\/cities\.csv Line 4\b/.test(panel ?? '') && (panel ?? '').includes('main.pathogen line 2'),
      panel,
    );
    await shot(page, '4a-csv-error', theme);
    await setText(page, CITIES);
    await waitFor('the mark to go', async () => page.evaluate(`!${editorRoot}.querySelector('.cm-error-line')`));

    // 7. New data file… with cities.csv open, so it adds to data/ (mockups 2a to 2c).
    await click(page, TREE, '.add');
    await click(page, TREE, '[data-action="new-data"]');
    const DIALOG = `window.__find('new-data-file-dialog').shadowRoot`;
    await waitFor('the dialog', async () => page.evaluate(`!!window.__find('new-data-file-dialog')`));
    await page.keyboard.type(`stations-${theme}`, { delay: 30 });
    await click(page, DIALOG, '.ext-button');
    const listed = (await page.evaluate(
      `[...${DIALOG}.querySelectorAll('[role="option"]')].map((o) => o.textContent)`,
    )) as string[];
    check(
      say('the list: six extensions, .csv and .tsv last with what each holds'),
      listed.length === 6 &&
        listed[4] === '.csvCSV: a table from a spreadsheet' &&
        listed[5] === '.tsvTSV: a table with tabs between cells',
      listed,
    );
    await shot(page, '2a-extension-list', theme);
    await click(page, DIALOG, '[data-extension=".csv"]');
    const chosen = (await page.evaluate(`(() => ({
      ext: ${DIALOG}.querySelector('.ext-button .ext').textContent,
      hint: ${DIALOG}.querySelector('.hint').textContent,
      create: !${DIALOG}.querySelector('.confirm').disabled,
    }))()`)) as { ext: string; hint: string; create: boolean };
    check(
      say(`.csv chosen: "Adds data/stations-${theme}.csv", Create on`),
      chosen.ext === '.csv' && chosen.hint === `Adds data/stations-${theme}.csv` && chosen.create,
      chosen,
    );
    await shot(page, '2b-csv-chosen', theme);
    await page.evaluate(`${DIALOG}.querySelector('input').focus()`);
    await page.keyboard.press('Enter');
    const newTab = await waitFor('the new CSV in the editor', async () =>
      page.evaluate(`(() => {
        const tab = ${TABS}.querySelector('[data-path="data/stations-${theme}.csv"]');
        return tab && ${PANE}._editor.state.doc.toString() === '' ? tab.querySelector('.icon').innerHTML : null;
      })()`),
    );
    check(
      say('Enter makes it empty, open in its tab with the sheet'),
      typeof newTab === 'string' && newTab.includes(SHEET_MARK),
      newTab,
    );
    await shot(page, '2c-new-csv-empty', theme);

    await pause(1500);
    check(say('no page errors in the workspace'), pageErrors.length === 0, pageErrors);
    await page.close();

    // 8, 9. The storybook: the read-only viewer's CSV, and the upload toast.
    const storyPage = await browser.newPage();
    const storyErrors: string[] = [];
    storyPage.on('pageerror', (err) => storyErrors.push(err.message));
    await storyPage.evaluateOnNewDocument(FIND);
    await storyPage.evaluateOnNewDocument((chosen: string) => {
      localStorage.setItem('pathogen-theme', chosen);
    }, theme);
    check(say('the viewer’s story "A CSV file open"'), await story(storyPage, 'source-files', 'A CSV file open'));
    const VIEWER = `window.__findAll('source-files').find((el) => el.open === 'data/cities.csv')`;
    const viewerLine = await waitFor(
      'the viewer’s CSV highlighted',
      async () => {
        const line = (await storyPage.evaluate(`(() => {
          const el = ${VIEWER};
          return el ? window.__runs(el.shadowRoot, 1) : null;
        })()`)) as { runs: Run[]; plain: string } | null;
        return runOf(line, '60')?.styled ? line : null;
      },
      15_000,
    );
    const viewerHeader = (await storyPage.evaluate(`(() => {
      const el = ${VIEWER};
      return el ? window.__runs(el.shadowRoot, 0) : null;
    })()`)) as { runs: Run[]; plain: string } | null;
    check(
      say('the read-only viewer: the header bold, 60 a number, 0150 plain'),
      viewerLine !== null &&
        runOf(viewerLine, '0150')?.color === viewerLine.plain &&
        runOf(viewerLine, '60')?.color !== viewerLine.plain &&
        Number(runOf(viewerHeader, 'name')?.weight ?? 0) >= 600,
      { viewerLine, viewerHeader },
    );
    const viewerIcon = (await storyPage.evaluate(`(() => {
      const el = ${VIEWER};
      const row = el?.shadowRoot.querySelector('[data-path="data/cities.csv"]');
      return row?.querySelector('.icon')?.innerHTML ?? '';
    })()`)) as string;
    check(say('its list has the sheet on the CSV'), viewerIcon.includes(SHEET_MARK), viewerIcon);
    await storyPage.screenshot({ path: `${SHOTS}/8-viewer-${theme}.png` });

    await story(storyPage, 'app-toast', 'With a list (an upload)');
    const toastText = await waitFor(
      'the upload toast',
      async () => {
        const text = (await storyPage.evaluate(`window.__deepText(document.body)`)) as string;
        return text.includes('Not added') ? text : null;
      },
      15_000,
    );
    check(
      say('the storybook’s upload toast gives a reason uploads have today, not "data files come later"'),
      toastText !== null && toastText.includes(UPLOAD_REASON) && !toastText.includes('data files come later'),
      toastText,
    );
    check(say('no page errors in the storybook'), storyErrors.length === 0, storyErrors);
    await storyPage.close();
  }
} catch (err) {
  check('the run', false, (err as Error).message);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}

writeFileSync(RESULTS, `${JSON.stringify({ date: new Date().toISOString(), results }, null, 2)}\n`);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exitCode = failures ? 1 : 0;
