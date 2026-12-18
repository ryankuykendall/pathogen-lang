// "A Weaving Draft Is Three Lists" as a reader meets it, on the dev stack, nothing put
// into the page: what the post quotes and counts against the samples (the draft file and
// the yarn lists to the letter, the kit's functions, the programs' lines, the compiler's
// messages, the changes it tells a reader to make), the drafts' arithmetic, the static
// page in light and dark and on a phone, each embed's drawing and file count, the second
// program opened in the last embed, the two screenshots in the right theme, and Open in
// Playground on two samples through to workspaces that draw.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b2/verify-post.ts

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b2');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post65');
const SLUG = 'a-weaving-draft-is-three-lists';
const SHOTS = ['files', 'yarns'];
const HEADING = 'A 2/2 twill, treadled four ways';
const FILES = [
  'data/houndstooth.csv',
  'data/twill.yaml',
  'data/yarns.csv',
  'parts/draft.pathogen',
  'houndstooth.pathogen',
  'main.pathogen',
  'pathogen.json',
];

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
const fences = (tag: string): string[] => {
  const out: string[] = [];
  const open = '```' + tag + '\n';
  let at = post.indexOf(open);
  while (at >= 0) {
    const end = post.indexOf('\n```', at);
    out.push(post.slice(at + open.length, end + 1));
    at = post.indexOf(open, end);
  }
  return out;
};

const twill = read('03-sampler/data/twill.yaml');
const yaml = fences('yaml');
check('the draft file the post lists is twill.yaml, whole', yaml[0] === twill, yaml[0]);
check(
  'the one line the post tells a reader to change is the file’s threading, made a point',
  yaml.length === 2 && yaml[1] === 'threading: [1, 2, 3, 4, 3, 2]\n' && twill.includes('\nthreading: [1, 2, 3, 4]\n'),
  yaml[1],
);
const text = fences('text');
const tables = text.filter((listing) => listing.startsWith('part,count,colour,name\n'));
check(
  'the two yarn lists the post shows are yarns.csv and houndstooth.csv, whole',
  same(tables, [read('03-sampler/data/yarns.csv'), read('03-sampler/data/houndstooth.csv')]),
  tables,
);
check(
  'the four treadlings in the post’s table are the file’s, in its order',
  ['| Straight | `[1, 2, 3, 4]` |', '| Reversed | `[4, 3, 2, 1]` |', '| Point | `[1, 2, 3, 4, 3, 2]` |', '| Broken | `[1, 2, 4, 3]` |'].every((row) => post.includes(row)) &&
    [...twill.matchAll(/name: (\w+)\n {4}treadling: (\[[^\]]+\])/g)].map((found) => `${found[1]} ${found[2]}`).join('; ') ===
      'Straight [1, 2, 3, 4]; Reversed [4, 3, 2, 1]; Point [1, 2, 3, 4, 3, 2]; Broken [1, 2, 4, 3]',
);

const kit = read('03-sampler/parts/draft.pathogen');
const KIT_HEAD = '// parts/draft.pathogen\nmodule;\n\n';
const pathogen = fences('pathogen');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
check('each kit function the post prints is in the kit to the letter (warpShows, isShaft)', kitListings.length === 2 && kitListings.every((listing) => kit.includes(listing)), kitListings);
check(
  'the kit’s drawing functions take the draft’s corner and draw; its two lettering functions return a text block; none returns a path block',
  ['grids', 'marks', 'rings', 'cloth'].every((name) => new RegExp(`export fn ${name}\\(at, draft, `).test(kit)) &&
    ['numbers', 'partNames'].every((name) => new RegExp(`export fn ${name}\\(draft, size\\) \\{[^}]*?return &\\{`).test(kit)) &&
    !kit.includes('return @{'),
);
check(
  'the kit’s measures are the ones the post states: a square of 6, parts 8 apart',
  kit.includes('export const cell = 6;') && kit.includes('export const space = 8;') && flat.includes("a thread's square is 6 wide") && flat.includes('the parts sit 8 apart'),
);
check(
  'no program works out where a square or a label goes: the one draft’s program holds no number but its sizes and its corner',
  !/\b(48|116)\b/.test(read('02-draft/main.pathogen')) && read('02-draft/main.pathogen').includes('kit.partNames(draft, size).drawTo(at.x, at.y);'),
);
check('both samples that use the kit have the same kit and the same draft file', read('02-draft/parts/draft.pathogen') === kit && read('02-draft/data/twill.yaml') === twill);

const rule = read('01-rule.pathogen');
const one = read('02-draft/main.pathogen');
const main = read('03-sampler/main.pathogen');
const other = read('03-sampler/houndstooth.pathogen');
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD));
check(
  'every line of a program the post quotes is in a program, to the letter',
  programListings.length === 6 && programListings.every((listing) => [one, main, other].some((program) => program.includes(listing))),
  programListings.filter((listing) => ![one, main, other].some((program) => program.includes(listing))),
);
// Added 2026-12-17 with the `// format-ignore` comment: the one draft's two yarns are
// written as two rows, kept as typed, and the post shows them whole and says why.
const YARN_ROWS =
  "// format-ignore\nlet yarns = [\n  { part: 'warp', count: 1, colour: '#27364f', name: 'indigo' },\n  { part: 'weft', count: 1, colour: '#d9c8a0', name: 'flax' },\n];\n";
check(
  'the one draft’s yarns are two rows kept as typed, the post prints them whole, names the comment and links its docs',
  one.includes(YARN_ROWS) &&
    programListings.includes(YARN_ROWS) &&
    flat.includes('The comment `// format-ignore` is there for **Format Document**') &&
    post.includes('(/docs#syntax-keeping-code-as-you-wrote-it-format-ignore)'),
);
check(
  'the one line the post says differs between the two programs is the line that differs',
  flat.includes('`"./data/yarns.csv"` has become `"./data/houndstooth.csv"`') &&
    main.includes('import yarns from "./data/yarns.csv" with {') &&
    other.includes('import yarns from "./data/houndstooth.csv" with {'),
);
check(
  'every program keeps its layers in variables: none looks a layer up by its name, and none uses define for one',
  [rule, one, main].every((program) => !/\blayer\(/.test(program) && !/define (Path|Text|Group)Layer/.test(program) && /\bpaper\.apply \{/.test(program)) &&
    [one, main].every((program) => program.includes("let lines = PathLayer('lines') << kit.lineStyle;")),
);
const YARNS = 'import yarns from "./data/yarns.csv" with {';
check(
  'houndstooth.pathogen is main.pathogen with the line that names the yarn list changed',
  other === main.replace(YARNS, 'import yarns from "./data/houndstooth.csv" with {') && other !== main,
);
check(
  'the numbers the post gives for the samples are the samples’: sixteen threads each way, two drafts to a row, seven files',
  rule.includes('let threads = 16;') && flat.includes('Sixteen threads each way') && main.includes('across: 2,') && flat.includes('two to a row') && flat.includes('one workspace, seven files'),
);

const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b2', 'quoted-messages.ts')], { encoding: 'utf8' });
const quoted = text.filter((listing) => listing.startsWith('Error: ')).map((listing) => listing.trim());
check(
  'each compiler message the post quotes is what the compiler says for the sample, changed as the post says',
  quoted.length === 3 && quoted.every((message) => messages.includes(message)),
  { quoted, messages },
);
check(
  'the message the post quotes in a sentence, for a fifth treadle, is the kit’s',
  flat.includes('`Broken presses treadle 5, and the tie-up has treadles 1 to 4`') && messages.includes('assertion failed: Broken presses treadle 5, and the tie-up has treadles 1 to 4'),
);
check(
  'with the columns undeclared, a word in the weft’s row is still blamed on indigo, the first row, as the post says',
  /== 8\. [^\n]*\n[^\n]*the yarn list needs a whole number of threads for indigo/.test(messages) && flat.includes('it names indigo only because indigo is the first row'),
  messages,
);
check(
  'the three changes the post tells a reader to try compile: a point threading, plain weave, a yarn list of twos',
  [5, 6, 7].every((n) => new RegExp(`== ${n}\\. [^\\n]*\\n\\(compiled with no error\\)`).test(messages)),
  messages,
);

let arithmetic = '';
try {
  arithmetic = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b2', 'check-drafts.ts')], { encoding: 'utf8' });
} catch (error) {
  arithmetic = (error as { stdout?: string }).stdout ?? String(error);
}
check('the kit’s cloth is the rule’s, and each cloth does what the post says of it', arithmetic.includes('All checks pass.'), arithmetic);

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
  heading: string;
}
const FRAME = `(mw) => mw.shadowRoot?.querySelector('mini-preview')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
// A drawing's fingerprint: the length of each of its paths, in order.
const PRINT = `(doc) => [...doc.querySelectorAll('path')].map((path) => (path.getAttribute('d') ?? '').length).join(',')`;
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
         heading: (frame(mw)?.querySelector('#preview-content text')?.textContent ?? '').trim() });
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
    `[${theme}] the first embed is one file, and the others name their program and count their files: 3 and 7`,
    same(
      got.map((e) => e.menu),
      ['(one file)', 'main.pathogen3 files', 'main.pathogen7 files'],
    ),
    got.map((e) => e.menu),
  );
  check(`[${theme}] the one draft is labelled, and the sampler is headed by the draft file’s name`, got[1]?.heading === 'threading' && got[2]?.heading === HEADING, got.map((e) => e.heading));

  // The second program opened in the last embed: its sheet takes the preview. Both sheets
  // have the same heading, so the drawing is told by its paths: it must stop being main's
  // and be the drawing compile:samples wrote for houndstooth.pathogen.
  const swap = await ev<{ before: boolean; after: boolean; changed: boolean }>(
    page,
    `const mw = document.querySelectorAll('mini-workspace')[2];
     const frame = ${FRAME};
     const print = ${PRINT};
     const onDisk = async (name) => print(new DOMParser().parseFromString(await (await fetch('/blog/samples/post65/03-sampler/' + name + '.svg')).text(), 'image/svg+xml'));
     const shown = () => print(frame(mw).querySelector('#preview-content'));
     const mainPrint = await onDisk('main');
     const otherPrint = await onDisk('houndstooth');
     const before = shown() === mainPrint;
     const files = mw.shadowRoot.querySelector('source-files').shadowRoot;
     files.querySelector('.menu')?.click();
     await new Promise((r) => setTimeout(r, 300));
     files.querySelector('[data-path="houndstooth.pathogen"]')?.click();
     for (let i = 0; i < 60 && shown() !== otherPrint; i++) await new Promise((r) => setTimeout(r, 150));
     return { before, after: shown() === otherPrint, changed: mainPrint !== otherPrint };`,
  );
  check(`[${theme}] opening houndstooth.pathogen in the last embed shows its sheet, a different drawing from main’s`, swap.before && swap.after && swap.changed, swap);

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

    // Open in Playground on the last sample: the kit, the draft, two yarn lists, two programs.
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
      'Open in Playground on the last sample: the card lists the six files in two folders the post counts (pathogen.json is the workspace’s to write)',
      same(card, {
        what: '6 files in 2 folders',
        rows: ['data', '  houndstooth.csv data', '  twill.yaml data', '  yarns.csv data', 'parts', '  draft.pathogen module', 'houndstooth.pathogen', 'main.pathogen main'],
      }) && flat.includes('lists six files in two folders'),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(1500);
    await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="data/twill.yaml"]') ? 1 : null;`, 15_000);
    await pause(1000);
    const state = await ev<{ error: boolean; errorText: string; names: string[]; tree: (string | null)[] }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
         names: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()),
         tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')) };`,
    );
    // The playground's own compiler has to know isInteger (new on 2026-12-16), read the
    // CSV with its declared columns, and pass the kit's checks: any of those missing shows
    // in the error panel here.
    check(
      'its workspace holds all seven files and draws the four drafts, named, with no error',
      !state.error && same(state.names.slice(0, 5), [HEADING, 'Straight', 'Reversed', 'Point', 'Broken']) && FILES.every((path) => state.tree.includes(path)),
      state,
    );
    await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
    await next.close();

    // Open in Playground on the one draft, the sample with the kit's lettering.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const openedOne = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[1].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const draft = (await (await openedOne).page())!;
    draft.on('pageerror', (e) => errors.push(`one draft: ${String(e)}`));
    await draft.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await poll(draft, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    await ev(draft, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(draft, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(draft, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(2000);
    const draftState = await ev<{ error: boolean; errorText: string; names: string[] }>(
      draft,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
         names: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()) };`,
    );
    check(
      'the playground draws the one draft: its four parts named, the shafts and the treadles numbered',
      !draftState.error && same(draftState.names, ['threading', 'tie-up', 'drawdown', 'treadling', '1', '2', '3', '4', '1', '2', '3', '4']),
      draftState,
    );
    await draft.close();
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
