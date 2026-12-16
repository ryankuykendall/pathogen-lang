// "One Chord Box, Twelve Keys" as a reader meets it, on the dev stack, nothing put into
// the page: what the post quotes and counts against the samples (the tables to the
// letter, the kit's functions, the compiler's messages, the row it tells a reader to
// add), the chords' arithmetic, the static page in light and dark and on a phone, each
// embed's drawing and file count, another program opened in the last embed, the two
// screenshots in the right theme, and Open in Playground on the last sample through to a
// workspace that draws the page.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b1/verify-post.ts

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b1');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post64');
const SLUG = 'one-chord-box-twelve-keys';
const SHOTS = ['files', 'table'];
const FILES = [
  'data/chords.json',
  'data/tunings.yaml',
  'parts/fretboard.pathogen',
  'main.pathogen',
  'minor.pathogen',
  'power.pathogen',
  'ukulele.pathogen',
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

const chords = JSON.parse(read('03-twelve-keys/data/chords.json')) as { open: unknown[]; movable: Record<string, unknown> };
const json = fences('json').map((text) => JSON.parse(text) as unknown);
check('the open chords the post lists are the table’s first two rows', same(json[0], { open: chords.open.slice(0, 2) }), json[0]);
check('the movable row the post lists is the table’s E-shape major', same(json[1], chords.movable.major), json[1]);
check('the row the post tells a reader to add is not in the table already', json.length === 3 && !Object.values(chords.movable).some((row) => same(row, json[2])), json[2]);
check('the tunings the post lists are the YAML file, after its opening comment', read('03-twelve-keys/data/tunings.yaml').endsWith(fences('yaml')[0]), fences('yaml')[0]);

const kit = read('03-twelve-keys/parts/fretboard.pathogen');
const kitListings = fences('pathogen')
  .filter((text) => text.startsWith('// parts/fretboard.pathogen\nmodule;\n\n'))
  .map((text) => text.slice('// parts/fretboard.pathogen\nmodule;\n\n'.length));
const whole = kitListings.filter((text) => !text.includes('// …'));
check('each kit function the post prints whole is in the kit to the letter (chordName, grid, fretPlace)', whole.length === 3 && whole.every((text) => kit.includes(text)), whole);
check(
  'the kit’s line functions take the box’s corner and draw; its lettering functions return a text block; none returns a path block',
  ['grid', 'marks', 'dots', 'neck'].every((name) => new RegExp(`export fn ${name}\\(at, `).test(kit)) &&
    ['fingering', 'neckNotes'].every((name) => new RegExp(`export fn ${name}\\([^)]*\\) \\{\\s*return &\\{`).test(kit)) &&
    !kit.includes('return @{'),
);
check(
  'the kit asks about a string that isn’t played as the post says, in one condition',
  kit.includes('if (isNumber(fret) && fret > 0) {') &&
    post.includes('`if (isNumber(fret) && fret > 0)`') &&
    !kit.includes('!= null'),
);
const programs = ['01-box/main.pathogen', '02-chords/main.pathogen', '03-twelve-keys/main.pathogen'].map(read);
check(
  'every program keeps its layers in variables: none looks a layer up by its name, and none uses define for one',
  programs.every((text) => !/\blayer\(/.test(text) && !/define (Path|Text|Group)Layer/.test(text) && /let lines = PathLayer\('lines'\) << kit\.lineStyle;/.test(text) && /\blines\.apply \{/.test(text)),
);
check('every sample has the same kit', ['01-box', '02-chords'].every((folder) => read(`${folder}/parts/fretboard.pathogen`) === kit));

const main = read('03-twelve-keys/main.pathogen');
const PICK = 'let shape = chords.movable.major;';
check(
  'the lines the post quotes from the programs are in them',
  main.includes(PICK) &&
    main.includes('let instrument = tunings[shape.tuning];') &&
    main.includes("let lines = PathLayer('lines') << kit.lineStyle;") &&
    post.includes("`let lines = PathLayer('lines') << kit.lineStyle;`") &&
    [
      'lines.apply {\n  kit.grid(at, tuning.length);\n  kit.marks(at, chord, barre);\n}\n\nink.apply {\n  kit.dots(at, chord, barre);\n}',
      'small.apply {\n  kit.fingering(chord, barre).drawTo(at.x, at.y);\n}',
    ].every((lines) => read('01-box/main.pathogen').includes(lines) && post.includes(lines)) &&
    post.includes(PICK),
);
check(
  'each of the other three programs is main.pathogen with that one line changed',
  ['minor', 'power', 'ukulele'].every((shape) => read(`03-twelve-keys/${shape}.pathogen`) === main.replace(PICK, `let shape = chords.movable.${shape};`)),
);
const five = read('02-chords/main.pathogen');
check(
  'the five boxes are the 102 apart and the page the 560 wide the post says, and 662 is one box more',
  five.includes('index * 102') &&
    five.includes('define ViewBox(0, 0, 560,') &&
    five.includes('rect(0, 0, 560,') &&
    560 + 102 === 662 &&
    /boxes are 102\s+apart/.test(post) &&
    /662 wide where they are 560/.test(post),
);

const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b1', 'quoted-messages.ts')], { encoding: 'utf8' });
const quoted = fences('text').map((text) => text.trim());
check(
  'the compiler message the post quotes is what the compiler says for the sample, changed as the post says',
  quoted.length === 1 && quoted.every((text) => messages.includes(text)),
  { quoted, messages },
);
check('the page for the row the post tells a reader to add compiles', /== 2\. [^\n]*\n\(compiled with no error\)/.test(messages), messages);

let arithmetic = '';
try {
  arithmetic = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b1', 'check-chords.ts')], { encoding: 'utf8' });
} catch (error) {
  arithmetic = (error as { stdout?: string }).stdout ?? String(error);
}
check('every shape sounds the chord it is named for, and the tunings are the ones the post links', arithmetic.includes('All checks pass.'), arithmetic);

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
    `[${theme}] each embed names its program and counts its files: 2, 3 and 8`,
    same(
      got.map((e) => e.menu),
      ['main.pathogen2 files', 'main.pathogen3 files', 'main.pathogen8 files'],
    ),
    got.map((e) => e.menu),
  );
  check(`[${theme}] the first box is named C by the kit, and the page is headed for the E shape`, got[0]?.heading === 'C' && got[2]?.heading === 'The E-shape major chord in twelve keys', got.map((e) => e.heading));

  // Another program opened in the last embed: its page takes the preview.
  const power = await ev<string>(
    page,
    `const mw = document.querySelectorAll('mini-workspace')[2];
     const frame = ${FRAME};
     const files = mw.shadowRoot.querySelector('source-files').shadowRoot;
     files.querySelector('.menu')?.click();
     await new Promise((r) => setTimeout(r, 300));
     files.querySelector('[data-path="power.pathogen"]')?.click();
     for (let i = 0; i < 60; i++) {
       const heading = (frame(mw)?.querySelector('#preview-content text')?.textContent ?? '').trim();
       if (heading.includes('power chord')) return heading;
       await new Promise((r) => setTimeout(r, 150));
     }
     return (frame(mw)?.querySelector('#preview-content text')?.textContent ?? '').trim();`,
  );
  check(`[${theme}] opening power.pathogen in the last embed shows the power chord's page`, power === 'The one-finger power chord in twelve keys', power);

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

    // Open in Playground on the last sample: the kit, two tables and four programs.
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
      'Open in Playground on the last sample: the card lists the seven files in two folders the post counts (pathogen.json is the workspace’s to write)',
      same(card, {
        what: '7 files in 2 folders',
        rows: ['data', '  chords.json data', '  tunings.yaml data', 'parts', '  fretboard.pathogen module', 'main.pathogen main', 'minor.pathogen', 'power.pathogen', 'ukulele.pathogen'],
      }) && post.includes('lists seven files in two folders'),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(1500);
    await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="data/chords.json"]') ? 1 : null;`, 15_000);
    await pause(1000);
    const state = await ev<{ error: boolean; heading: string; tree: (string | null)[] }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         heading: (frame?.contentDocument?.querySelector('text')?.textContent ?? '').trim(),
         tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')) };`,
    );
    check(
      'its workspace holds all eight files and draws the page with no error',
      !state.error && state.heading === 'The E-shape major chord in twelve keys' && FILES.every((path) => state.tree.includes(path)),
      state,
    );
    await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
    await next.close();

    // Open in Playground on the five chords. Their table has strings that aren't played
    // (null), so the playground's own compiler has to pass the kit's
    // `isNumber(fret) && fret > 0` on a null. This is the check that the browser's bundle
    // has both halves: `isNumber` (new on 2026-12-16; without it the error panel says
    // "Undefined variable: isNumber") and an `&&` that skips its right side (before that
    // day `fret > 0` was worked out on the null, an error).
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const openedFive = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[1].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const five = (await (await openedFive).page())!;
    five.on('pageerror', (e) => errors.push(`five chords: ${String(e)}`));
    await five.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await poll(five, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    await ev(five, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(five, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(five, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(2000);
    const fiveState = await ev<{ error: boolean; errorText: string; names: string[] }>(
      five,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const panel = __deep('error-panel');
       return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 200),
         names: [...(frame?.contentDocument?.querySelectorAll('text') ?? [])].map((el) => el.textContent.trim()).filter((text) => /^[A-G]/.test(text)) };`,
    );
    check(
      'the playground compiles the five chords, null frets and all, and names them C, G, D, Am and E',
      !fiveState.error && same(fiveState.names, ['C', 'G', 'D', 'Am', 'E']),
      fiveState,
    );
    await five.close();
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
