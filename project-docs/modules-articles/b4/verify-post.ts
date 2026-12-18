// "One Guest List, Every Place Card" as a reader meets it, on the dev stack, nothing put
// into the page: what the post quotes and counts against the samples (the guest list to
// the letter, the kit's functions, the programs' lines, the compiler's messages, the
// changes it tells a reader to make), the cards' arithmetic, the static page in light and
// dark and on a phone, each embed's drawing and file count, the three screenshots in the
// right theme, and Open in Playground on two samples through to workspaces that draw
// their lettering from the font file. In the sheet's workspace the second program is
// chosen with the program chip, and the Export dialog is opened to read its title.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b4/verify-post.ts

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b4');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post67');
const SLUG = 'one-guest-list-every-place-card';
const SHOTS = ['files', 'guests', 'cut'];
const TEXTS = ['Place cards', '11 guests on a sheet that holds 12'];
const FILES = ['art/ornament.svg', 'data/guests.csv', 'fonts/Baumans-Regular.ttf', 'parts/edges.pathogen', 'parts/sheet.pathogen', 'print.pathogen', 'cut.pathogen'];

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

const guests = read('03-sheet/data/guests.csv');
const text = fences('text');
const tables = text.filter((listing) => listing.startsWith('name,table,meal\n'));
check('the guest list the post shows is guests.csv, whole', same(tables, [guests]), tables);

const kit = read('03-sheet/parts/edges.pathogen');
const KIT_HEAD = '// parts/edges.pathogen\nmodule;\n\n';
const pathogen = fences('pathogen');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
check('each kit function the post prints is in the kit to the letter (lettering, pair, layout)', kitListings.length === 3 && kitListings.every((listing) => kit.includes(listing)), kitListings);
check('both samples that use the kit have the same kit and the same ornament', read('02-card/parts/edges.pathogen') === kit && read('02-card/art/ornament.svg') === read('03-sheet/art/ornament.svg'));
check(
  'the kit’s edges take a corner and a size and draw; none returns a path block; the kit loads no font of its own',
  ['plain(at, size)', 'scallop(at, size, bite)', 'wave(at, size, length)', 'ticket(at, size, radius)', 'edge(name, at, size)'].every((signature) => kit.includes(`export fn ${signature} {`)) &&
    !kit.includes('return @{') &&
    !kit.includes('@font'),
);
check(
  'the kit’s measures are the ones the post states: scallops about 10 wide, waves about 25 long, a corner bitten by 9, and room 26 less than the card',
  kit.includes('scallop(at, size, 10);') &&
    kit.includes('wave(at, size, 25);') &&
    kit.includes('ticket(at, size, 9);') &&
    flat.includes('scallops about 10 wide, waves about 25 long, corners bitten out by a circle of radius 9') &&
    kit.includes('room: size.width - 26,'),
);

// The module the sheet's two programs share: each piece the post prints, line for line.
const shared = read('03-sheet/parts/sheet.pathogen');
const SHEET_HEAD = '// parts/sheet.pathogen\nmodule;\n\n';
const sharedListings = pathogen.filter((listing) => listing.startsWith(SHEET_HEAD)).map((listing) => listing.slice(SHEET_HEAD.length));
const sharedStrays = sharedListings.flatMap((listing) => listing.split('\n').filter((line) => line.trim() !== '' && !shared.split('\n').includes(line)));
check('every line the post prints of the shared module is a line of parts/sheet.pathogen, to the letter (five listings)', sharedListings.length === 5 && sharedStrays.length === 0, { count: sharedListings.length, sharedStrays });

const first = read('01-edge.pathogen');
const second = read('02-card/main.pathogen');
const print = read('03-sheet/print.pathogen');
const cutProgram = read('03-sheet/cut.pathogen');
const programs = [first, second, print, cutProgram];
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD) && !listing.startsWith(SHEET_HEAD));
const strays = programListings.flatMap((listing) =>
  listing
    .split('\n')
    .filter((line) => line.trim() !== '')
    .filter((line) => !programs.some((program) => program.split('\n').includes(line))),
);
check('every line of a program the post quotes is a line of a program, to the letter', programListings.length === 14 && strays.length === 0, { count: programListings.length, strays });
// The post says its listing of cut.pathogen is the whole program but its comment.
const cutListing = programListings.find((listing) => listing.includes("let cut = PathLayer('cut') << kit.cutStyle;") && listing.includes('sheet.corners')) ?? '';
check(
  'the post’s listing of cut.pathogen is the whole program but its comment',
  cutListing ===
    cutProgram
      .split('\n')
      .filter((line) => !line.startsWith('//'))
      .join('\n'),
  cutListing,
);
check('the scallop function the post prints is the first sample’s, whole, and the kit’s is the same function exported', first.includes(programListings[0]) && kit.includes(`export ${programListings[0]}`), programListings[0]);
check(
  'every program keeps its layers in variables: none looks a layer up by its name, and none uses define for one',
  programs.every((program) => !/\blayer\(/.test(program) && !/define (Path|Text|Group)Layer/.test(program)) &&
    [first, second, print].every((program) => /\bpaper\.apply \{/.test(program)) &&
    [second, cutProgram].every((program) => program.includes("let cut = PathLayer('cut') << kit.cutStyle;")) &&
    second.includes('print.append(ink, leaves, stems);') &&
    print.includes('sprigs.append(leaves, stems);'),
);
check(
  'the sheet’s two programs keep to their halves: print.pathogen has no cut layer and draws no edge, cut.pathogen has one layer and neither a font nor the ornament',
  !print.includes("PathLayer('cut')") &&
    !print.includes('kit.edge(') &&
    (cutProgram.match(/Layer\('/g) ?? []).length === 1 &&
    !cutProgram.includes('@font') &&
    !cutProgram.includes('ornament'),
);
check(
  'no call in a program is broken over lines by the formatter',
  programs.every((program) => !/\(\s*\n\s+[a-z]/.test(program.replace(/with \{[\s\S]*?\};/, '')) && !/,\n {4,}[a-z0-9.]+,\n/.test(program.replace(/with \{[\s\S]*?\};/, ''))),
);
const oneCard = read('02-card/main.svg');
check(
  'in the drawing the one card compiles to, the printing is a group named print and the cut line an element named cut, as the post says',
  /<g data-layer-name="print" id="print"/.test(oneCard) && /<path data-layer-name="cut" id="cut"/.test(oneCard) && flat.includes('each is an element with its name on it, `data-layer-name="print"` and `data-layer-name="cut"`'),
);
const printed = read('03-sheet/print.svg');
const cutLines = read('03-sheet/cut.svg');
check(
  'of the sheet’s two drawings, the one to print has no cut layer, and the cut lines’ has no other: no paper, no heading, no lettering',
  !/data-layer-name="cut"/.test(printed) && same([...new Set([...cutLines.matchAll(/data-layer-name="([^"]*)"/g)].map((found) => found[1]))], ['cut']) && !/<text|<rect/.test(cutLines),
);
check(
  'the numbers the post gives are the samples’: 6, 9 and 12 scallops; a card 150 by 90; three across and four down; eleven guests on a sheet of twelve; nine names that fit; a thirteenth card 18 units from the foot',
  flat.includes('6, 9 and 12') &&
    shared.includes('  width: 150,\n  height: 90,') &&
    flat.includes('150 units wide and 90 tall') &&
    shared.includes('export const across = 3;') &&
    shared.includes('export const down = 4;') &&
    guests.trim().split('\n').length === 12 &&
    flat.includes('The eleven guests are made up') &&
    flat.includes('The list has eleven guests and the sheet twelve places') &&
    flat.includes('Nine of the eleven names fit') &&
    flat.includes('would start 18 units above the foot of the page'),
);
check(
  'the page is worked out from the cards in the shared module, and both programs take it as their ViewBox: both drawings are 520 by 480',
  [print, cutProgram].every((program) => program.includes('define ViewBox(0, 0, sheet.page.width, sheet.page.height);')) && [printed, cutLines].every((drawing) => /viewBox="0 0 520 480"/.test(drawing)),
);
check(
  'the files the post lists are the sample’s: eight with pathogen.json, whose programs are print.pathogen then cut.pathogen',
  same(JSON.parse(read('03-sheet/pathogen.json')), { entryPoints: ['print.pathogen', 'cut.pathogen'] }) && flat.includes('Both embeds hold the same files, eight with `pathogen.json`'),
);
check(
  'what the post says of the font’s licence is in the licence’s text beside the font: the copyright line, the reserved name, the licence’s name and version',
  ['Copyright (c) 2011, Cyreal (www.cyreal.org)', 'Reserved Font Name "Baumans"', 'SIL Open Font License, Version 1.1'].every((words) => read('03-sheet/fonts/OFL.txt').includes(words)) &&
    flat.includes('Baumans is © 2011 Cyreal') &&
    flat.includes('with Reserved Font Name "Baumans"'),
);

const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b4', 'quoted-messages.ts')], { encoding: 'utf8' });
const quoted = text.filter((listing) => listing.startsWith('Error: ')).map((listing) => listing.trim());
check(
  'each compiler message the post quotes is what the compiler says for the sample, changed as the post says',
  quoted.length === 3 && quoted.every((message) => messages.includes(message)),
  { quoted, messages },
);
const warning = text.filter((listing) => listing.startsWith('print.pathogen: warning: ')).map((listing) => listing.trim());
check(
  'the warning the post quotes, for a letter the font lacks, is the compiler’s for the program that letters, and both programs still compile',
  warning.length === 1 && messages.includes(`-- print.pathogen --\n(compiled) ${warning[0]}\n-- cut.pathogen --\n(compiled with no error)`),
  { warning, messages },
);
check(
  'the list too long for the sheet stops both programs with the one message, as the post says',
  /== 1\. [^\n]*\n-- print\.pathogen --\nError: parts\/sheet\.pathogen line 41, col 1: assertion failed: the sheet holds 12 cards, and the list has 13 guests\n {2}imported from print\.pathogen line 5\n-- cut\.pathogen --\nError: parts\/sheet\.pathogen line 41, col 1: assertion failed: the sheet holds 12 cards, and the list has 13 guests\n/.test(
    messages,
  ),
  messages.slice(0, 700),
);
check(
  'the message the post quotes in a sentence, for a part the drawing doesn’t have, is the compiler’s',
  flat.includes('`querySelector("#stalk") matched nothing in art/ornament.svg, so there\'s no element to read.`') && messages.includes('querySelector("#stalk") matched nothing in art/ornament.svg, so there\'s no element to read.'),
);
check(
  'the changes the post tells a reader to try compile, in both programs: a twelfth guest, thirteen with a fifth row, the wave edge, the ticket edge, a card 170 wide',
  [2, 4, 5, 9, 12].every((n) => new RegExp(`== ${n}\\. [^\\n]*\\n-- print\\.pathogen --\\n\\(compiled with no error\\)\\n-- cut\\.pathogen --\\n\\(compiled with no error\\)`).test(messages)),
  messages,
);

let arithmetic = '';
try {
  arithmetic = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b4', 'check-cards.ts')], { encoding: 'utf8' });
} catch (error) {
  arithmetic = (error as { stdout?: string }).stdout ?? String(error);
}
check('every edge is its rule’s outline, every line of lettering is in its room, and two names are made smaller', arithmetic.includes('checks, all pass.'), arithmetic);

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
  asOnDisk: boolean;
}
const FRAME = `(mw) => mw.shadowRoot?.querySelector('mini-preview')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
// A drawing's fingerprint: the length of each of its paths, in order.
const PRINT = `(doc) => [...doc.querySelectorAll('path')].map((path) => (path.getAttribute('d') ?? '').length).join(',')`;
const DRAWINGS = ['01-edge', '02-card/main', '03-sheet/print', '03-sheet/cut'];
const embeds = (page: Page): Promise<Embed[]> =>
  ev(
    page,
    `const out = [];
     const frame = ${FRAME};
     const print = ${PRINT};
     const names = ${JSON.stringify(DRAWINGS)};
     let at = 0;
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
         drawn = !!frame(mw)?.querySelector('#preview-content path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       const onDisk = print(new DOMParser().parseFromString(await (await fetch('/blog/samples/post67/' + names[at] + '.svg')).text(), 'image/svg+xml'));
       let asOnDisk = false;
       for (let i = 0; i < 40 && !asOnDisk; i++) {
         asOnDisk = print(frame(mw).querySelector('#preview-content')) === onDisk;
         if (!asOnDisk) await new Promise((r) => setTimeout(r, 150));
       }
       const menu = mw.shadowRoot?.querySelector('source-files')?.shadowRoot?.querySelector('.menu');
       out.push({ drawn, asOnDisk, menu: menu ? menu.textContent.replace(/\\s+/g, ' ').trim() : '(one file)',
         texts: [...(frame(mw)?.querySelectorAll('#preview-content text') ?? [])].map((el) => el.textContent.trim()) });
       at++;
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
  check(`[${theme}] four embeds, each with a drawing`, got.length === 4 && got.every((e) => e.drawn), got);
  // The lettering is outlines from the font file: an embed whose font didn't load would
  // draw without it, and its paths would not be the ones compile:samples wrote.
  check(`[${theme}] each embed shows the drawing compile:samples wrote for it, lettering and all`, got.every((e) => e.asOnDisk), got);
  check(
    `[${theme}] the first embed is one file, and the others name their program and count their files`,
    same(
      got.map((e) => e.menu),
      // The licence's text (fonts/OFL.txt) is in each sample's folder and is not one of
      // these: a workspace holds no .txt file.
      // The sheet's two embeds are one sample: each opens on its own program.
      ['(one file)', 'main.pathogen4 files', 'print.pathogen8 files', 'cut.pathogen8 files'],
    ),
    got.map((e) => e.menu),
  );
  check(`[${theme}] the sheet to print is headed, and counts its guests and its places; the cut lines have no text`, same(got[2]?.texts, TEXTS) && same(got[3]?.texts, []), [got[2]?.texts, got[3]?.texts]);

  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] three screenshots show in their ${theme} version, loaded`,
    same(
      shots,
      SHOTS.map((name) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true })),
    ),
    shots,
  );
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
    check('[phone] the four embeds draw and the page doesn’t scroll sideways', phone.length === 4 && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      phone,
      phoneOverflow,
    });
    await page.screenshot({ path: join(HERE, 'post-phone.png'), fullPage: true });
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    // Open in Playground on the last sample: the kit, the guest list, the font, the drawing.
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
      'Open in Playground on the sheet to print: the card lists its files in four folders, the font and both programs among them',
      same(card, {
        // The embed counts eight, with the sample's pathogen.json; this card counts the
        // seven the workspace will hold beside its own project file (a known difference,
        // in the friction log since the first series).
        what: '7 files in 4 folders',
        rows: ['art', '  ornament.svg SVG', 'data', '  guests.csv data', 'fonts', '  Baumans-Regular.ttf font', 'parts', '  edges.pathogen module', '  sheet.pathogen module', 'cut.pathogen', 'print.pathogen main'],
      }),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(2500);
    await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="data/guests.csv"]') ? 1 : null;`, 15_000);
    await pause(1000);
    const state = await ev<{ error: boolean; errorText: string; names: string[]; tree: (string | null)[]; ink: number }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       const paths = [...(frame?.contentDocument?.querySelectorAll('path') ?? [])].map((path) => (path.getAttribute('d') ?? '').length);
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
         names: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()),
         tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')),
         ink: Math.max(0, ...paths) };`,
    );
    // The playground's own compiler has to load the font file from the workspace, read the
    // CSV with its declared columns and the SVG's paint: any of those failing shows in the
    // error panel, and lettering with no font would leave no long path of outlines.
    check(
      'its workspace holds the seven files and draws the sheet to print, headed and counted, its lettering as outlines, with no error',
      !state.error && same(state.names, TEXTS) && FILES.every((path) => state.tree.includes(path)) && state.ink > 50_000,
      state,
    );
    await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });

    // The second program, chosen with the chip beside the zoom controls: the cut lines alone.
    const chip = `__deep('program-chip').shadowRoot`;
    const store = `(await import('/state/store.js')).store`;
    await ev(next, `${chip}.querySelector('.pick').click(); return 1;`);
    await poll(next, `return ${chip}.querySelector('.prow[data-path="cut.pathogen"] .show') ? 1 : null;`);
    const listed = await ev<string[]>(next, `return [...${chip}.querySelectorAll('.prow')].map((r) => r.dataset.path + (r.querySelector('.badge') ? ' main' : ''));`);
    await ev(next, `${chip}.querySelector('.prow[data-path="cut.pathogen"] .show').click(); return 1;`);
    await poll(next, `return ${store}.get('renderedFiles')?.program === 'cut.pathogen' ? 1 : null;`, 60_000);
    await pause(1500);
    const cutState = await ev<{ error: boolean; chip: string; layers: (string | null)[]; texts: number; outlines: number }>(
      next,
      `const doc = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe')?.contentDocument;
       const named = [...(doc?.querySelectorAll('[data-layer-name]') ?? [])];
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         chip: ${chip}.querySelector('.pick .name').textContent.trim(),
         layers: [...new Set(named.map((el) => el.getAttribute('data-layer-name')))],
         texts: doc?.querySelectorAll('text').length ?? -1,
         outlines: named.filter((el) => el.tagName.toLowerCase() === 'path').reduce((sum, path) => sum + ((path.getAttribute('d') ?? '').match(/M/g) ?? []).length, 0) };`,
    );
    check(
      'the program list holds print.pathogen, the main, and cut.pathogen; with cut chosen the chip reads "cut" and the preview is one layer of eleven outlines and no text',
      same(listed, ['print.pathogen main', 'cut.pathogen']) && same(cutState, { error: false, chip: 'cut', layers: ['cut'], texts: 0, outlines: 11 }),
      { listed, cutState },
    );
    // Export takes the program shown and says which.
    await ev(next, `document.dispatchEvent(new Event('open-export')); return 1;`);
    const exportTitle = await poll<string>(next, `const title = __deep('export-modal')?.shadowRoot?.querySelector('h2')?.textContent?.trim(); return title && title !== 'Export' ? title : null;`, 15_000);
    check('with cut.pathogen shown, the Export dialog’s title is "Export cut", as the post says', exportTitle === 'Export cut' && flat.includes('the dialog\'s title is "Export cut"'), exportTitle);
    await next.screenshot({ path: join(HERE, 'post-export-cut.png') });
    await next.close();

    // Open in Playground on the one card, three ways.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const openedOne = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[1].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const one = (await (await openedOne).page())!;
    one.on('pageerror', (e) => errors.push(`one card: ${String(e)}`));
    await one.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await poll(one, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    await ev(one, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(one, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(one, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(2500);
    const oneState = await ev<{ error: boolean; errorText: string; paths: number; ink: number }>(
      one,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       const paths = [...(frame?.contentDocument?.querySelectorAll('path') ?? [])].map((path) => (path.getAttribute('d') ?? '').length);
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300), paths: paths.length, ink: Math.max(0, ...paths) };`,
    );
    check('the playground draws the one card three ways, its lettering as outlines, with no error', !oneState.error && oneState.paths >= 5 && oneState.ink > 10_000, oneState);
    await one.close();

    // Open in Playground on the cut lines' embed: the same workspace, which opens on its main.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const openedCut = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[3].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const fromCut = (await (await openedCut).page())!;
    fromCut.on('pageerror', (e) => errors.push(`from the cut embed: ${String(e)}`));
    await fromCut.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await poll(fromCut, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    const cutCard = await ev<string[]>(
      fromCut,
      `const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
       return [...${view}.querySelectorAll('.project-files li')].map((li) => [...li.querySelectorAll('code, .badge-main')].map(text).join(' '));`,
    );
    await ev(fromCut, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(fromCut, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(fromCut, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(2500);
    const cutOpened = await ev<{ error: boolean; program: string; texts: string[] }>(
      fromCut,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         program: (await import('/state/store.js')).store.get('renderedFiles')?.program,
         texts: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()) };`,
    );
    check(
      'Open in Playground on the cut lines’ embed makes the same workspace: print.pathogen is its main, and the preview opens on the sheet to print',
      cutCard.includes('print.pathogen main') && cutCard.includes('cut.pathogen') && same(cutOpened, { error: false, program: 'print.pathogen', texts: TEXTS }),
      { cutCard, cutOpened },
    );
    await fromCut.close();
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
