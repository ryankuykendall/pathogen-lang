// "A Sampler from a Thread List" as a reader meets it, on the dev stack, nothing put into
// the page: what the post quotes and counts against the samples (the thread list to the
// letter, the kit's and the motifs' functions, the programs' lines, the compiler's
// messages, the changes it tells a reader to make), the chart's arithmetic, the static
// page in light and dark and on a phone, each embed's drawing and file count, the two
// screenshots in the right theme, and Open in Playground on two samples through to
// workspaces that draw.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b3/verify-post.ts

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import { StringTextDocument } from '../../../src/language-services/document';
import { formatDocument } from '../../../src/language-services/formatter';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b3');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post66');
const SLUG = 'a-sampler-from-a-thread-list';
const SHOTS = ['files', 'threads'];
const HEADING = 'A sampler, 53 stitches by 25';
const FILES = ['data/threads.csv', 'parts/chart.pathogen', 'parts/motifs.pathogen', 'main.pathogen'];
const KEY = ['K1  Brick', '110 stitches', 'K2  Moss', '76 stitches', 'K3  Ink', '53 stitches', 'K4  Straw', '18 stitches', 'K5  Rose', '118 stitches'];

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');

// What the post quotes and counts, against the samples.
const post = readFileSync(join(ROOT, 'website', 'blog', `${SLUG}.md`), 'utf8');
const flat = post.replace(/\s+/g, ' ');
// Every fence of a tag, with the indent of a fence inside a list item taken off its lines.
const fences = (tag: string): string[] => {
  const out: string[] = [];
  const lines = post.split('\n');
  for (let at = 0; at < lines.length; at++) {
    const open = /^( *)```(\w+)$/.exec(lines[at]);
    if (!open || open[2] !== tag) continue;
    const indent = open[1];
    const body: string[] = [];
    for (at++; at < lines.length && lines[at] !== `${indent}\`\`\``; at++) body.push(lines[at].slice(indent.length));
    out.push(`${body.join('\n')}\n`);
  }
  return out;
};

const threads = read('03-sampler/data/threads.csv');
const text = fences('text');
const tables = text.filter((listing) => listing.startsWith('code,name,symbol,colour\n'));
check('the thread list the post shows is threads.csv, whole', same(tables, [threads]), tables);
check('both samples that use the kit have the same kit and the same thread list', read('02-chart/parts/chart.pathogen') === read('03-sampler/parts/chart.pathogen') && read('02-chart/data/threads.csv') === threads);

const kit = read('03-sampler/parts/chart.pathogen');
const motifs = read('03-sampler/parts/motifs.pathogen');
const KIT_HEAD = '// parts/chart.pathogen\nmodule;\n\n';
const MOTIFS_HEAD = '// parts/motifs.pathogen\nmodule;\n\n';
const pathogen = fences('pathogen');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
const motifListings = pathogen.filter((listing) => listing.startsWith(MOTIFS_HEAD)).map((listing) => listing.slice(MOTIFS_HEAD.length));
check('each kit function the post prints is in the kit to the letter (stamp, keyOf)', kitListings.length === 2 && kitListings.every((listing) => kit.includes(listing)), kitListings);
// Two listings of the motifs module since 2026-12-17: the alphabet cut to its first
// letter (added with the `// format-ignore` comment), then the border.
check('the border the post prints is in the motifs module to the letter', motifListings.length === 2 && motifs.includes(motifListings[1]), motifListings);
const letterA = motifListings[0] ?? '';
check(
  'the alphabet the post prints is the module’s, cut to the letter A: its comment, its first letter to the letter, and its closing brace',
  letterA.startsWith('// format-ignore\nconst alphabet = {\n  A: [\n') && letterA.endsWith('  ],\n};\n') && motifs.includes(letterA.slice(0, -'};\n'.length)) && flat.includes('Here is the alphabet, cut to its first letter:'),
  letterA,
);
const letterBlocks = [...motifs.matchAll(/^ {2}[A-Z]: \[\n(?: {4}'[.X]{5}',\n){7} {2}\],$/gm)];
check('in the module all 26 letters are seven rows to seven lines, under one // format-ignore', letterBlocks.length === 26 && motifs.split('// format-ignore\nconst alphabet = {').length === 2 && flat.includes('each of the 26 letters keeps its seven rows on seven lines'), letterBlocks.length);
// The comment is only where it does something (the review's finding): the hearts' rows
// are 13 characters as written, which the formatter leaves one to a line without it.
const comments = (source: string): number => source.split('// format-ignore\n').length - 1;
check(
  'the comment is on the alphabet and nowhere else in the post’s samples; the post explains it there, says why the heart needs none, and links its docs',
  comments(motifs) === 1 &&
    comments(read('01-motif.pathogen')) === 0 &&
    comments(read('02-chart/main.pathogen')) === 0 &&
    comments(read('03-sampler/main.pathogen')) === 0 &&
    flat.includes('The comment `// format-ignore` is there for **Format Document**') &&
    flat.includes("The heart's rows are just long enough to be left alone.") &&
    post.split('(/docs#syntax-keeping-code-as-you-wrote-it-format-ignore)').length === 2,
  { motifs: comments(motifs) },
);
// What the post says the formatter would do, asked of the formatter: without the comment
// a letter comes back four rows to a line and three, and the hearts come back as they are.
const formatted = (source: string): string => formatDocument(new StringTextDocument(source))[0]?.newText ?? source;
const withoutComment = formatted(motifs.replace('// format-ignore\n', ''));
check(
  'without the comment Format Document packs a letter four rows and three, and leaves the module’s heart one row to a line',
  withoutComment.includes("  A: [\n    '.XXX.', 'X...X', 'X...X', 'XXXXX',\n    'X...X', 'X...X', 'X...X',\n  ],") &&
    withoutComment.includes("const heartShape = [\n  '..XX...XX..',\n  '.XXXX.XXXX.',") &&
    formatted(motifs) === motifs &&
    formatted(read('01-motif.pathogen')) === read('01-motif.pathogen'),
);
check(
  'the kit’s drawing functions take a corner and draw; its two lettering functions return a text block; none returns a path block',
  ['grid', 'tens', 'arrows', 'symbols'].every((name) => new RegExp(`export fn ${name}\\(at, chart\\)`).test(kit)) &&
    ['squares', 'keySquare'].every((name) => new RegExp(`export fn ${name}\\(at, \\w+, symbol\\)`).test(kit)) &&
    ['keySymbols', 'keyOutlines'].every((name) => new RegExp(`export fn ${name}\\(at, key\\)`).test(kit)) &&
    /export fn numbers\(chart\) \{\s*return &\{/.test(kit) &&
    /export fn keyNames\(key\) \{\s*return &\{/.test(kit) &&
    !kit.includes('return @{'),
);
check(
  'the motifs module has the four functions in the post’s table, with those parameters',
  ['heart(symbol)', 'word(letters, symbol)', 'dotted(length, symbol)', 'border(columns, rows, first, second)'].every(
    (signature) => motifs.includes(`export fn ${signature} {`) && post.includes(`| \`${signature}\` |`),
  ),
);
check(
  'the symbols the post says the kit draws for x, o, # and ^ are in the kit, and the colour is laid on at 45%',
  ["case 'x' {", "case 'o' {", "case '#' {", "case '^' {"].every((shape) => kit.includes(shape)) && flat.includes('at 45%') && read('03-sampler/main.pathogen').includes('fill-opacity: 0.45;'),
);

const first = read('01-motif.pathogen');
const second = read('02-chart/main.pathogen');
const main = read('03-sampler/main.pathogen');
const programs = [first, second, main];
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD) && !listing.startsWith(MOTIFS_HEAD));
const strays = programListings.flatMap((listing) =>
  listing
    .split('\n')
    .filter((line) => line.trim() !== '')
    .filter((line) => !programs.some((program) => program.split('\n').includes(line))),
);
check('every line of a program the post quotes is a line of a program, to the letter', programListings.length === 8 && strays.length === 0, { count: programListings.length, strays });
check(
  'the listings that are one block in a program are quoted whole: the first sample’s loops, the second’s motifs and its three chart lines, the initials’ four lines, the size’s three',
  first.includes(programListings[0]) && second.includes(programListings[1]) && second.includes(programListings[2]) && main.includes(programListings[6]) && main.includes(programListings[7]),
  programListings.map((listing) => listing.split('\n')[0]),
);
check(
  'every program keeps its layers in variables: none looks a layer up by its name, and none uses define for one',
  programs.every((program) => !/\blayer\(/.test(program) && !/define (Path|Text|Group)Layer/.test(program)) &&
    [second, main].every((program) => program.includes("let grid = PathLayer('grid') << kit.gridStyle;") && /\bpaper\.apply \{/.test(program)),
);
check(
  'no call in a program has more than four arguments or an object written in it (the formatter breaks those badly)',
  [second, main].every((program) => !/kit\.stamp\(chart,\n/.test(program) && !/\(\s*\{/.test(program.replace(/with \{[\s\S]*?\};/, ''))),
);
check(
  'the numbers the post gives are the samples’: a heart of eleven by nine, a chart of 19 by 15 with a key of two, a sampler of 53 by 25, five files',
  flat.includes('eleven squares wide and nine tall') &&
    second.includes('kit.chartOf(19, 15)') &&
    flat.includes('19 stitches across and 15 down') &&
    flat.includes('its key has two') &&
    main.includes('kit.chartOf(53, 25)') &&
    flat.includes('A sampler, 53 stitches by 25') &&
    flat.includes('one workspace, five files'),
);

const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b3', 'quoted-messages.ts')], { encoding: 'utf8' });
const quoted = text.filter((listing) => listing.startsWith('Error: ')).map((listing) => listing.trim());
check(
  'each compiler message the post quotes is what the compiler says for the sample, changed as the post says',
  quoted.length === 4 && quoted.every((message) => messages.includes(message)),
  { quoted, messages },
);
check(
  'the message the post quotes in a sentence, for a small letter, is the module’s',
  flat.includes('`the alphabet has no m: its letters are the capitals A to Z`') && messages.includes('assertion failed: the alphabet has no m: its letters are the capitals A to Z'),
);
check(
  'the changes the post tells a reader to try compile: a symbol changed in the list (sample 3), two initials, a colour, four initials on a chart of 57, Slate for the dotted lines',
  [4, 6, 10, 12, 13].every((n) => new RegExp(`== ${n}\\. [^\\n]*\\n\\(compiled with no error\\)`).test(messages)),
  messages,
);

let arithmetic = '';
try {
  arithmetic = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b3', 'check-chart.ts')], { encoding: 'utf8' });
} catch (error) {
  arithmetic = (error as { stdout?: string }).stdout ?? String(error);
}
check('every stitch of the sampler is where the post’s rules put it, and the key and the size line are its counts', arithmetic.includes('checks, all pass.'), arithmetic);
check(
  'the counts and sizes the post states are the drawing’s: 375 stitches, 3.8 and 1.8 inches, Slate with none, 18 for the dotted lines',
  flat.includes('375 in all') && flat.includes('is 3.8 inches, and 25 is 1.8') && flat.includes('Slate, K6, is in the list and has no stitches') && flat.includes('joins the key with 18 stitches'),
);

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src).catch(() => null);
    if (value) return value;
    await pause(200);
  }
  return null;
}

interface Embed {
  drawn: boolean;
  menu: string;
  texts: string[];
}
const FRAME = `(mw) => mw.shadowRoot?.querySelector('mini-preview')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
const embeds = (page: Page): Promise<Embed[]> =>
  ev(
    page,
    `const out = [];
     const frame = ${FRAME};
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
         drawn = !!frame(mw)?.querySelector('#preview-content path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       const menu = mw.shadowRoot?.querySelector('source-files')?.shadowRoot?.querySelector('.menu');
       out.push({ drawn, menu: menu ? menu.textContent.replace(/\\s+/g, ' ').trim() : '(one file)',
         texts: [...(frame(mw)?.querySelectorAll('#preview-content text') ?? [])].map((el) => el.textContent.trim()) });
     }
     return out;`,
  );
const figures = (page: Page): Promise<{ src: string; loaded: boolean }[]> =>
  ev(
    page,
    `const out = [];
     for (const img of document.querySelectorAll('figure.doc-figure img')) {
       if (getComputedStyle(img).display === 'none') continue;
       img.scrollIntoView({ block: 'center' });
       for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
       out.push({ src: new URL(img.src).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0 });
     }
     return out;`,
  );

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });

  const got = await embeds(page);
  check(`[${theme}] three embeds, each with a drawing`, got.length === 3 && got.every((e) => e.drawn), got);
  check(
    `[${theme}] the first embed is one file, and the others name their program and count their files: 3 and 4`,
    same(
      got.map((e) => e.menu),
      ['(one file)', 'main.pathogen3 files', 'main.pathogen4 files'],
    ),
    got.map((e) => e.menu),
  );
  check(
    `[${theme}] the one-heart chart has its two numbers and a key of two threads; the sampler has its heading and a key of five`,
    same(got[1]?.texts, ['10', '10', 'K4  Straw', '7 stitches', 'K5  Rose', '59 stitches']) && got[2]?.texts[0] === HEADING && KEY.every((line) => got[2]?.texts.includes(line)),
    got.map((e) => e.texts),
  );

  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] two screenshots show in their ${theme} version, loaded`,
    same(
      shots,
      SHOTS.map((name) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true })),
    ),
    shots,
  );
  const colours = await page.evaluate(() => [...document.querySelectorAll('pre code.language-text, pre code.language-pathogen')].length);
  check(`[${theme}] the post’s code blocks are on the page`, colours >= 14, colours);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);
  await page.evaluate(() => window.scrollTo(0, 0));
  await pause(400);
  await page.screenshot({ path: join(HERE, `post-${theme}.png`), fullPage: true });

  if (theme === 'light') {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    const phone = await embeds(page);
    const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('[phone] the three embeds draw and the page doesn’t scroll sideways', phone.length === 3 && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      phone,
      phoneOverflow,
    });
    await page.screenshot({ path: join(HERE, 'post-phone.png'), fullPage: true });
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    // Open in Playground on the last sample: the kit, the motifs, the thread list, the program.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[2].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const next = (await (await opened).page())!;
    next.on('pageerror', (e) => errors.push(`new workspace: ${String(e)}`));
    await next.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    const view = `__deep('new-workspace-view')?.shadowRoot`;
    await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    const card = await ev<{ what: string; rows: string[] }>(
      next,
      `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
       return { what: text(root.querySelector('.project-head .what')),
         rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
    );
    check(
      'Open in Playground on the last sample: the card lists the four files in two folders, and pathogen.json as new, the one the post says the workspace writes',
      same(card, {
        what: '4 files in 2 folders',
        rows: ['data', '  threads.csv data', 'parts', '  chart.pathogen module', '  motifs.pathogen module', 'main.pathogen main', 'pathogen.json new'],
      }) && flat.includes("**`pathogen.json` lists the workspace's programs.** The workspace writes it"),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(1500);
    await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="data/threads.csv"]') ? 1 : null;`, 15_000);
    await pause(1000);
    const state = await ev<{ error: boolean; errorText: string; names: string[]; tree: (string | null)[] }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
         names: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()),
         tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')) };`,
    );
    // The playground's own compiler reads the CSV with its declared columns and passes the
    // kit's checks: any of those failing shows in the error panel here.
    check(
      'its workspace holds the four files and draws the sampler, headed, with its key of five, with no error',
      !state.error && state.names[0] === HEADING && KEY.every((line) => state.names.includes(line)) && FILES.every((path) => state.tree.includes(path)),
      state,
    );
    await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
    await next.close();

    // Open in Playground on the one-heart chart.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const openedOne = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[1].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const chart = (await (await openedOne).page())!;
    chart.on('pageerror', (e) => errors.push(`one chart: ${String(e)}`));
    await chart.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await poll(chart, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    await ev(chart, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(chart, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(chart, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(2000);
    const chartState = await ev<{ error: boolean; errorText: string; names: string[] }>(
      chart,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
         names: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()) };`,
    );
    check(
      'the playground draws the one-heart chart: its two numbers and its key, Straw 7 and Rose 59',
      !chartState.error && same(chartState.names, ['10', '10', 'K4  Straw', '7 stitches', 'K5  Rose', '59 stitches']),
      chartState,
    );
    await chart.close();
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
