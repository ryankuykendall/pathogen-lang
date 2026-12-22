// "A Box That Fits Its Plywood" as a reader meets it, on the dev stack, nothing put into
// the page: what the post quotes and counts against the samples (the table to the letter,
// every listing an excerpt of a sample file, the compiler's messages, the changes it tells
// a reader to make), each number against b5/facts.json or worked out here from the
// samples, the static page in light and dark and on a phone with nothing failing to load,
// its title, subtitle and series list, each embed's drawing and files, the three
// screenshots in the right theme, every link, and Open in Playground on the finished box
// through to a workspace that draws, whose Export dialog writes the SVG file the post
// describes. The workspace is made signed out, as a reader without an account makes it,
// and is deleted at the end.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b5/verify-post.ts

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b5');
const BLOG = join(ROOT, 'website', 'blog');
const SAMPLES = join(BLOG, 'samples', 'post68');
const SCRATCH = join(ROOT, 'tmp', 'b5');
const SLUG = 'a-box-that-fits-its-plywood';
const SHOTS = ['files', 'materials', 'layers'];
const MAIN = 'main.pathogen';
const KIT = 'parts/joints.pathogen';
const TABLE = 'data/materials.csv';
// A sample with several files holds these, in the order a file tree lists them.
const FILES = [TABLE, MAIN, KIT];
const PROJECT = 'pathogen.json';
// The post's four embeds, in its order: the program each opens on, and its drawing.
const EMBEDS = [
  { name: '01-fingers', program: '01-fingers.pathogen', drawing: '01-fingers.svg', folder: null },
  { name: '02-sheets', program: `02-sheets/${MAIN}`, drawing: '02-sheets/main.svg', folder: '02-sheets' },
  { name: '03-kerf', program: `03-kerf/${MAIN}`, drawing: '03-kerf/main.svg', folder: '03-kerf' },
  { name: '04-box', program: `04-box/${MAIN}`, drawing: '04-box/main.svg', folder: '04-box' },
];
const FOLDERS = ['02-sheets', '03-kerf', '04-box'];
const LAYERS = ['cut', 'etch'];
const DESKTOP = { width: 1320, height: 1000, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2 };

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const notes: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
// Something to read, which is neither right nor wrong: it isn't counted among the checks.
const note = (label: string, detail: unknown): void => {
  console.log(`NOTE: ${label} ${JSON.stringify(detail)?.slice(0, 3000)}`);
  notes.push({ label: `NOTE: ${label}`, ok: true, detail });
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');
const plain = (words: string): string => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A regular expression for words as they are written. */
const says = (words: string): RegExp => new RegExp(plain(words));

// What the post quotes and counts, against the samples.
const post = readFileSync(join(BLOG, `${SLUG}.md`), 'utf8');
const flat = post.replace(/\s+/g, ' ');
// The post without its front matter and its header comment: what a reader is told.
const body = post.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '');
const told = body.replace(/\s+/g, ' ');
// Every fence of a tag, with the indent of a fence inside a list item taken off its lines.
const fences = (tag: string): string[] => {
  const out: string[] = [];
  const lines = post.split('\n');
  for (let at = 0; at < lines.length; at++) {
    const open = /^( *)```(\w+)$/.exec(lines[at]);
    if (!open || open[2] !== tag) continue;
    const indent = open[1];
    const listing: string[] = [];
    for (at++; at < lines.length && lines[at] !== `${indent}\`\`\``; at++) listing.push(lines[at].slice(indent.length));
    out.push(`${listing.join('\n')}\n`);
  }
  return out;
};

// Every file of the samples a workspace can hold, by its path under samples/post68.
const sampleFiles: Record<string, string> = {};
const walk = (folder: string): void => {
  for (const name of readdirSync(join(SAMPLES, folder)).sort()) {
    const path = folder === '' ? name : `${folder}/${name}`;
    if (name.startsWith('.') || name === 'previews') continue;
    if (statSync(join(SAMPLES, path)).isDirectory()) walk(path);
    else if (/\.(pathogen|csv|json)$/.test(name)) sampleFiles[path] = read(path);
  }
};
walk('');
const holds = (folder: string): string[] =>
  Object.keys(sampleFiles)
    .filter((path) => path.startsWith(`${folder}/`))
    .map((path) => path.slice(folder.length + 1));

const table = read(`04-box/${TABLE}`);
const text = fences('text');
const tables = text.filter((listing) => listing.startsWith('name,thickness,kerf\n'));
check('the table the post shows is data/materials.csv, whole', same(tables, [table]), tables);

const kit = read(`04-box/${KIT}`);
check(
  'the three samples that use the kit have the same kit and the same table, byte for byte',
  FOLDERS.every((folder) => read(`${folder}/${KIT}`) === kit && read(`${folder}/${TABLE}`) === table),
  FOLDERS.map((folder) => ({ folder, kit: read(`${folder}/${KIT}`) === kit, table: read(`${folder}/${TABLE}`) === table })),
);
check(
  'each of those samples is the three files the post names (the program, the kit and the table), and none has a pathogen.json of its own',
  FOLDERS.every((folder) => same(holds(folder), FILES)) && says('has three files: the program, the kit and the table').test(told),
  FOLDERS.map((folder) => ({ folder, holds: holds(folder) })),
);

// A listing is an excerpt when its lines are a run of whole lines of a file, indent and all.
const excerptOf = (listing: string, file: string): boolean => `\n${file}`.includes(`\n${listing}`);
/** Where a listing that is no excerpt comes nearest to one: the first line that differs. */
function nearest(listing: string, among: Record<string, string>): Record<string, unknown> {
  const want = listing.replace(/\n$/, '').split('\n');
  let best: Record<string, unknown> | null = null;
  let most = -1;
  for (const [name, file] of Object.entries(among)) {
    const have = file.split('\n');
    for (let start = 0; start < have.length; start++) {
      if (have[start].trim() !== want[0].trim()) continue;
      let n = 0;
      while (n < want.length && have[start + n] === want[n]) n++;
      if (n > most) {
        most = n;
        best = { nearest: name, line: start + n + 1, postHas: want[n] ?? '(the listing ends)', fileHas: have[start + n] ?? '(the file ends)' };
      }
    }
  }
  return best ?? { nearest: '(no file has the listing’s first line)', postHas: want[0] };
}

// A kit listing is headed with the file's name and `module;`, which are not at that place
// in the file: the rest is the excerpt.
const KIT_HEAD = `// ${KIT}\nmodule;\n\n`;
const pathogen = fences('pathogen');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
const kitStrays = kitListings.filter((listing) => !excerptOf(listing, kit));
check(
  `each piece of the kit the post prints is in ${KIT} to the letter (${kitListings.length} listings)`,
  kitListings.length > 0 && kitStrays.length === 0,
  kitStrays.map((listing) => ({ listing: listing.split('\n')[0], ...nearest(listing, { [`04-box/${KIT}`]: kit }) })),
);
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD));
const programStrays = programListings.filter((listing) => !Object.values(sampleFiles).some((file) => excerptOf(listing, file)));
check(
  `every other listing of code in the post is a run of whole lines of a file under samples/post68, to the letter (${programListings.length} listings)`,
  programListings.length > 0 && programStrays.length === 0,
  programStrays.map((listing) => ({ listing: listing.split('\n')[0], ...nearest(listing, sampleFiles) })),
);
note(
  'where each listing of code is found',
  pathogen.map((listing) => {
    const kitOwn = listing.startsWith(KIT_HEAD);
    const excerpt = kitOwn ? listing.slice(KIT_HEAD.length) : listing;
    const found = Object.keys(sampleFiles).filter((path) => excerptOf(excerpt, sampleFiles[path]));
    return `${excerpt.split('\n')[0].trim()} (${excerpt.split('\n').length - 1} lines): ${found.join(', ') || 'NOWHERE'}`;
  }),
);

const first = read('01-fingers.pathogen');
const programs = [first, ...FOLDERS.map((folder) => read(`${folder}/${MAIN}`))];
const countListing = programListings.find((listing) => listing.startsWith('fn count(')) ?? '(the post prints no fn count)';
check('the count function the post prints is the first sample’s, whole, and the kit’s is the same function exported', excerptOf(countListing, first) && excerptOf(`export ${countListing}`, kit), countListing);
check(
  'every program keeps its layers in variables: none looks a layer up by its name, and none uses define for one',
  programs.every((program) => !/\blayer\(/.test(program) && !/define (Path|Text|Group)Layer/.test(program)) &&
    read(`04-box/${MAIN}`).includes("let cut = PathLayer('cut') << kit.cutStyle;") &&
    read(`04-box/${MAIN}`).includes("let etch = PathLayer('etch') << kit.etchStyle;"),
);
check(
  'no call in a program is broken over lines by the formatter',
  programs.every((program) => !/\(\s*\n\s+[a-z]/.test(program.replace(/with \{[\s\S]*?\};/, '')) && !/,\n {4,}[a-z0-9.]+,\n/.test(program.replace(/with \{[\s\S]*?\};/, ''))),
);

// The kit's two colours, read from the kit: the post, the drawings and the export follow them.
const strokeOf = (style: string): string => new RegExp(`export const ${style} = #\\{[^}]*?stroke: (#[0-9a-fA-F]{3,8});`).exec(kit)?.[1] ?? `(no stroke in ${style})`;
const COLOURS: Record<string, string> = { cut: strokeOf('cutStyle'), etch: strokeOf('etchStyle') };
const attributes = (element: string): Record<string, string> => Object.fromEntries([...element.matchAll(/([\w-]+)="([^"]*)"/g)].map((found) => [found[1], found[2]]));
// The post's one xml listing is the whole Drawing only file: the <svg> tag, a line for
// each layer, and the closing tag.
const shownFile = fences('xml').flatMap((listing) => listing.trim().split('\n').map((line) => line.trim()));
const xml = shownFile.filter((line) => line.startsWith('<path '));
const PROLOG = '<?xml version="1.0" encoding="UTF-8"?>';
const shownSvg = attributes(shownFile[1] ?? '');
const shownElements = xml.map(attributes);
check(
  `the file the post shows is an <svg> holding two elements, the cut layer in the kit’s ${COLOURS.cut} and the etch layer in its ${COLOURS.etch}, and the post’s words name the same two colours`,
  same(
    shownElements.map((el) => [el['data-layer-name'], el.id, el.stroke]),
    LAYERS.map((name) => [name, name, COLOURS[name]]),
  ) &&
    shownFile.length === 5 &&
    shownFile[0] === PROLOG &&
    shownFile[1].startsWith('<svg ') &&
    shownFile[4] === '</svg>' &&
    told.includes(`${COLOURS.cut} and ${COLOURS.etch}`),
  { shownFile, COLOURS },
);

const facts = JSON.parse(readFileSync(join(HERE, 'facts.json'), 'utf8')) as Record<string, number | string>;
const boxDrawing = read('04-box/main.svg');
const drawnLayers = [...boxDrawing.matchAll(/<(\w+) data-layer-name="([^"]*)"[^>]*? stroke="([^"]*)"/g)].map((found) => [found[1], found[2], found[3]]);
check(
  'the drawing the finished box compiles to is two path elements, cut and etch, each in its colour, on a page the size facts.json gives',
  same(
    drawnLayers,
    LAYERS.map((name) => ['path', name, COLOURS[name]]),
  ) && boxDrawing.includes(`viewBox="0 0 ${facts['box, birch-3: page width']} ${facts['box, birch-3: page height']}"`),
  { drawnLayers, svg: /<svg[^>]*>/.exec(boxDrawing)?.[0] },
);

// The compiler's messages, and the changes the post tells a reader to make.
const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b5', 'quoted-messages.ts')], { encoding: 'utf8' });
const quoted = text.filter((listing) => listing.startsWith('Error: ')).map((listing) => listing.trim());
const unsaid = quoted.filter((message) => !messages.includes(message));
check(
  `each compiler message the post quotes is what the compiler says for the sample, changed as the post says, its "called from" or "imported from" line with it (${quoted.length} messages)`,
  quoted.length > 0 && unsaid.length === 0,
  { unsaid, messages },
);
// quoted-messages.ts prints each case as "== n. what ==" and what the command line said.
const cases = [...messages.matchAll(/== (\d+)\. ([^\n]*) ==\n([\s\S]*?)(?=\n== \d+\. |\s*$)/g)].map((found) => ({ n: Number(found[1]), what: found[2], said: found[3].trim() }));
const CHANGES: [RegExp, RegExp][] = [
  [/mdf-6 \(sample 4/, /Change `'birch-3'` to `'mdf-6'`/],
  [/a new row for a sheet of your own/, /A sheet of your own\*\* is a row in the table/],
  [/200 by 140 by 90/, /Make it 200 by 140 by 90/],
  [/a kerf of 0/, /set the row's `kerf` to 0/],
  [/a wider slot: 16/, /Make it 16 wide/],
  [/40 by 40 by 30/, /40 by 40 by 30/],
  [/thin changed from 3 to 4/, /Change `thin` from 3 to 4/],
];
const tried = CHANGES.map(([which, words]) => {
  const found = cases.find((one) => which.test(one.what));
  return { change: String(which), inThePost: words.test(told), said: found?.said ?? '(quoted-messages.ts has no such case)' };
});
check(
  'the changes the post tells a reader to try compile: another sheet, a sheet of your own, a bigger box, a kerf of 0, a wider slot, a small box, a thinner first joint',
  tried.every((one) => one.inThePost && one.said === '(compiled with no error)'),
  tried,
);
const uncovered = cases.filter((one) => one.what.endsWith(': compiles') && !CHANGES.some(([which]) => which.test(one.what)));
if (uncovered.length) note('cases of quoted-messages.ts this script matches to no sentence of the post', uncovered);

// The numbers. Each entry of facts.json (b5/check-box.ts writes it), the value it has as
// this was written, and the words of the post that state it.
const FACTS: [string, number | string, RegExp][] = [
  ['sheets in the table', 4, /four rows/],
  ['pulled-apart joint, sheet 3: parts', 13, /sheet 3 thick gives 13 parts/],
  ['pulled-apart joint, sheet 6: parts', 7, /sheet 6 thick gives 7\b/],
  ['pulled-apart joint, sheet 4: parts', 11, /with 11 parts/],
  ['wall 120 by 45, birch-3: parts along the foot', 13, /13 parts along its foot/],
  ['wall 120 by 45, birch-3: parts up a side', 5, /5 up each side/],
  ['wall 120 by 45, mdf-6: parts along the foot', 7, /in the thicker, 7 and 3/],
  ['wall 120 by 45, mdf-6: parts up a side', 3, /in the thicker, 7 and 3/],
  ['box, birch-3: parts along the width', 13, /13 parts along its width/],
  ['box, birch-3: parts along the depth', 9, /9 along its depth/],
  ['box, birch-3: parts up the height', 5, /5 up its height/],
  ['box, birch-3: a part along the width, as drawn', '9.23', /part along the width is 9\.23/],
  ['box, birch-3: a finger along the width, as cut', '9.38', /finger is cut 9\.38/],
  ['box, birch-3: a notch along the width, as cut', '9.08', /notch 9\.08/],
  ['box, mdf-6: parts along the width', 7, /7, 5 and 3/],
  ['box, mdf-6: parts along the depth', 5, /7, 5 and 3/],
  ['box, mdf-6: parts up the height', 3, /7, 5 and 3/],
  ['box, birch-3: inside, width by depth by height', '113.6 by 73.6 by 46.8', /113\.6 by 73\.6 by 46\.8/],
  ['box, birch-3: page width', 328, /328 by 170/],
  ['box, birch-3: page height', 170, /328 by 170/],
  ['slot, birch-3: cut width', '9.85', /cut 9\.85 wide/],
];
/** Where the post has a value, with the words around it: for a row that fails. */
const around = (value: string): string[] => [...told.matchAll(new RegExp(`.{0,40}(?<![\\d.])${plain(value)}(?![\\d]|\\.\\d).{0,40}`, 'g'))].map((found) => found[0]).slice(0, 6);
for (const [key, value, words] of FACTS) {
  check(`facts.json has "${key}" as ${JSON.stringify(value)}, and the post says so (${String(words)})`, facts[key] === value && words.test(told), {
    factsJson: facts[key] ?? '(no such entry)',
    expected: value,
    postMustMatch: String(words),
    whereThePostHasTheValue: around(String(value).split(' ')[0]),
  });
}
const unlisted = Object.keys(facts).filter((key) => !FACTS.some(([listed]) => listed === key));
check('every entry of facts.json has a row in this script’s table', unlisted.length === 0, unlisted);

// The numbers facts.json doesn't hold, worked out here from the samples' own values.
const num = (file: string, pattern: RegExp): number => {
  const found = pattern.exec(file);
  if (!found) throw new Error(`a sample no longer has ${String(pattern)}`);
  return Number(found[1]);
};
const round = (value: number, places = 3): string => String(Number(value.toFixed(places)));
const sheets = Object.fromEntries(
  table
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.split(','))
    .map(([name, thickness, kerf]) => [name, { thickness: Number(thickness), kerf: Number(kerf) }]),
);
const birch = sheets['birch-3'];
const mdf = sheets['mdf-6'];
// The kit's own rule for how many parts an edge has.
const parts = (length: number, thickness: number): number => {
  const fit = Math.round(length / (thickness * 3));
  return Math.max(3, fit % 2 === 0 ? fit + 1 : fit);
};
const boxMain = read(`04-box/${MAIN}`);
const wallMain = read(`02-sheets/${MAIN}`);
const kerfMain = read(`03-kerf/${MAIN}`);
const box = { width: num(boxMain, /let box = \{\n {2}width: (\d+),/), depth: num(boxMain, /\n {2}depth: (\d+),\n {2}height/), height: num(boxMain, /depth: \d+,\n {2}height: (\d+),/) };
const wall = { width: num(wallMain, /let wall = \{\n {2}width: (\d+),/), height: num(wallMain, /let wall = \{\n {2}width: \d+,\n {2}height: (\d+),/) };
const slot = { width: num(boxMain, /let slot = \{\n {2}width: (\d+),/), depth: num(boxMain, /let slot = \{\n {2}width: \d+,\n {2}depth: (\d+),/), over: num(boxMain, /\n {2}over: (\d+),/) };
const gap = num(boxMain, /let gap = (\d+);/);
const border = num(boxMain, /let border = (\d+);/);
const rays = { margin: num(boxMain, /rays\(spots\.front, face, (\d+), \d+\);/), number: num(boxMain, /rays\(spots\.front, face, \d+, (\d+)\);/) };
const piece = { width: num(kerfMain, /let piece = \{\n {2}width: (\d+),/), times: num(kerfMain, /let times = (\d+);/) };
const joint = { thin: num(first, /let thin = (\d+);/), thick: num(first, /let thick = (\d+);/), length: num(first, /let length = (\d+);/) };
const notch = piece.width / parts(piece.width, birch.thickness);
const part = box.width / parts(box.width, birch.thickness);
const sheetPage = { width: Number(facts['box, birch-3: page width']), height: Number(facts['box, birch-3: page height']) };
// The size of the last outline of the compiled drawing's cut layer, the base: its lines
// are all relative, so its width and height are the reach of their running sums.
const baseOutline = ((): string => {
  const d = /data-layer-name="cut"[^>]*? d="([^"]*)"/.exec(boxDrawing)?.[1] ?? '';
  const last = d.split(/(?=M )/).pop() ?? '';
  let x = 0;
  let y = 0;
  const xs = [0];
  const ys = [0];
  for (const found of last.matchAll(/l (-?[\d.e-]+) (-?[\d.e-]+)/g)) {
    x += Number(found[1]);
    y += Number(found[2]);
    xs.push(x);
    ys.push(y);
  }
  return `${round(Math.max(...xs) - Math.min(...xs))} by ${round(Math.max(...ys) - Math.min(...ys))}`;
})();
const etchStrokes = (/data-layer-name="etch"[^>]*? d="([^"]*)"/.exec(boxDrawing)?.[1].match(/M /g) ?? []).length;
const NUMBER_WORDS: Record<number, string> = { 15: 'fifteen' };
// What is worked out, and the words of the post that state it. A row with `true` after it
// is also checked against something else here, named in its first words.
const WORKED: [string, RegExp, boolean?][] = [
  [`a box drawn for a sheet 3 thick, cut from birch-3 (${birch.thickness}): each notch ${round(birch.thickness - 3)} too shallow`, says(`${round(birch.thickness - 3)} too shallow`)],
  [`the first sample: an edge ${joint.length} long, in sheets ${joint.thin} and ${joint.thick} thick`, says(`edge ${joint.length} long in the sample, a sheet ${joint.thin} thick`), joint.thin === 3 && joint.thick === 6],
  [`the wall of the second sample: ${wall.width} by ${wall.height}`, says(`One wall, ${wall.width} by ${wall.height}`)],
  [`the two sheets of the second sample: ${birch.thickness} and ${mdf.thickness} thick`, says(`is ${birch.thickness} for one wall here and ${mdf.thickness} for the other`)],
  [`a short wall's plain top: ${box.depth} less a thickness at each end`, says(`${box.depth} − ${birch.thickness} − ${birch.thickness} = ${round(box.depth - birch.thickness * 2)}`)],
  ['mdf-6 is the thickest sheet in the table, and the message is for a box 15 tall', /15 tall and cut it from `mdf-6`, the thickest sheet/, Object.values(sheets).every((sheet) => sheet.thickness <= mdf.thickness) && /an edge 15 long is too short for a joint in a sheet 6\.1 thick/.test(messages)],
  [`the row named birch-3: thickness ${birch.thickness}, kerf ${birch.kerf}`, says(`\`sheet.thickness\` is then ${birch.thickness} and \`sheet.kerf\` is ${birch.kerf}`)],
  [`a piece ${piece.width} wide cut along its own line, kerf ${birch.kerf}: it comes out ${round(piece.width - birch.kerf)}`, says(`with a kerf of ${birch.kerf}, and the piece comes out ${round(piece.width - birch.kerf)}`)],
  [`the third sample: a piece ${piece.width} wide, a notch ${round(notch)} wide (one of ${parts(piece.width, birch.thickness)} parts), ${piece.times} times its size`, says(`A piece ${piece.width} wide with a notch ${round(notch)} wide, drawn ${piece.times} times its size`)],
  [`the burnt band: ${birch.kerf} wide`, says(`what it burns: ${birch.kerf} wide`)],
  [`the piece's outline is cut ${round(piece.width + birch.kerf)} wide and its notch ${round(notch - birch.kerf)}`, says(`cut ${round(piece.width + birch.kerf)} wide and its notch ${round(notch - birch.kerf)} wide`)],
  [`what is left after the burn: ${piece.width} and ${round(notch)}`, says(`is ${piece.width} and ${round(notch)}.`)],
  [`Boxes.py's burn is half the kerf: ${birch.kerf} here, ${round(birch.kerf / 2)} there`, says(`${birch.kerf} here and ${round(birch.kerf / 2)} there`)],
  [`the box, outside to outside: ${box.width} by ${box.depth} by ${box.height}`, says(`The box, ${box.width} by ${box.depth} by ${box.height}`)],
  [`a part along the width: ${box.width} / ${parts(box.width, birch.thickness)} = ${round(part, 2)}; cut wider and narrower by the kerf, both are ${round(part, 2)} again`, says(`both are ${round(part, 2)} once the beam has passed`), round(part + birch.kerf, 2) === facts['box, birch-3: a finger along the width, as cut'] && round(part - birch.kerf, 2) === facts['box, birch-3: a notch along the width, as cut']],
  [`a finger and its notch, as drawn: both ${round(part, 2)}`, says(`finger ${round(part, 2)} wide for a notch ${round(part, 2)} wide`)],
  [`the slot: ${slot.width} wide, ${slot.depth} deep`, says(`${slot.width} wide, ${slot.depth} deep`)],
  [`the slot's shape starts ${slot.over} above the panel's top edge`, says(`starts ${slot.over} above the panel's top edge`)],
  [`the slot drawn ${slot.width} wide is cut ${round(slot.width - birch.kerf)} wide (facts.json's value, worked out again)`, says(`drawn ${slot.width} wide is cut ${round(slot.width - birch.kerf)} wide`), round(slot.width - birch.kerf) === facts['slot, birch-3: cut width']],
  [`the kit's lines are 0.5 wide: half a unit`, /half a unit/, /stroke-width: 0\.5;/.test(kit)],
  [`the rays: ${rays.number} of them (the compiled etch layer has ${etchStrokes} strokes), kept ${rays.margin} inside the panel`, says(`${NUMBER_WORDS[rays.number] ?? rays.number} lines fanned`), etchStrokes === rays.number && says(`kept ${rays.margin} inside`).test(told)],
  [`the layout: ${gap} between panels and ${border} around the edge`, says(`${gap} between panels and ${border} around the edge`)],
  [`the page is as wide as the wider row: ${border * 2 + Math.max(box.width * 2 + gap, box.depth * 2 + box.width + gap * 2)} by ${border * 2 + gap + box.height + Math.max(box.height, box.depth)} (facts.json's page, worked out again)`, says(`${sheetPage.width} by ${sheetPage.height}`), border * 2 + Math.max(box.width * 2 + gap, box.depth * 2 + box.width + gap * 2) === sheetPage.width && border * 2 + gap + box.height + Math.max(box.height, box.depth) === sheetPage.height],
  [`with mdf-6 every finger is ${mdf.thickness} long`, says(`every finger is ${mdf.thickness} long`)],
  [`with mdf-6 every cut line moves out by ${round(mdf.kerf / 2)} where it was ${round(birch.kerf / 2)}`, says(`moves out by ${round(mdf.kerf / 2)} where it was ${round(birch.kerf / 2)}`)],
  [`the base's outline in the compiled drawing measures ${baseOutline}: ${box.width} by ${box.depth} and a kerf`, says(`${round(box.width + birch.kerf)} by ${round(box.depth + birch.kerf)}, which is ${box.width} by ${box.depth} and a kerf`), baseOutline === `${round(box.width + birch.kerf)} by ${round(box.depth + birch.kerf)}`],
  [`the PDF's real size: ${sheetPage.width / 10} centimetres wide makes it ${sheetPage.height / 10} tall, a unit a millimetre`, says(`a width of ${sheetPage.width / 10} centimetres makes the height ${sheetPage.height / 10}`)],
];
for (const [what, words, also] of WORKED) {
  check(`worked out from the samples: ${what}; the post says so (${String(words)})`, words.test(told) && also !== false, { postMustMatch: String(words), inThePost: words.test(told), theOtherCheck: also ?? '(none)' });
}

// Every number in the post's prose and captions that is in none of these: facts.json, a
// sample's file, what quoted-messages.ts prints, or a value worked out above. A number is
// looked for by its digits, so a small one can be found by chance.
const prose = body
  .replace(/^ *```[\s\S]*?^ *```$/gm, '')
  .replace(/^!\[.*$/gm, '')
  // An embed's caption is prose; the address of its sample is not.
  .replace(/<mini-workspace src="[^"]*"/g, '<mini-workspace')
  .replace(/\]\([^)]*\)/g, ']')
  .replace(/^> \d+\. /gm, '> ')
  .replace(/\s+/g, ' ');
const digits = (words: string): string[] => [...words.matchAll(/(?<![\w#.]|[a-z]-)\d+(?:\.\d+)?(?![\w]|\.\d)/g)].map((found) => found[0]);
const known = new Set([
  ...digits(Object.values(facts).join(' ')),
  ...digits(Object.values(sampleFiles).join('\n')),
  ...digits(messages),
  ...WORKED.flatMap(([what]) => digits(what)),
]);
const strangers = [...prose.matchAll(/(?<![\w#.]|[a-z]-)\d+(?:\.\d+)?(?![\w]|\.\d)/g)]
  .filter((found) => !known.has(found[0]))
  .map((found) => `${found[0]}: "…${prose.slice(Math.max(0, found.index - 45), found.index + found[0].length + 30).trim()}…"`);
note('numbers in the post’s prose that are in neither facts.json, a sample, quoted-messages.ts’ output nor the sums above', strangers);

// The screenshots, as files: each has a dark version of the same size, and its alt text.
const IMAGES = join(BLOG, 'images');
const sizeOf = (path: string): string => {
  if (!existsSync(path)) return '(no such file)';
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
const pictures = [...post.matchAll(/^!\[(.*)\]\(images\/(\S+?\.png)(?: "([^"]*)")?\)$/gm)].map((found) => ({ alt: found[1], file: found[2] }));
const shotSizes = SHOTS.map((name) => ({ name, light: sizeOf(join(IMAGES, `${SLUG}-${name}.png`)), dark: sizeOf(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check(
  'the post shows three screenshots (files, materials, layers), each with alt text, and each has a dark version beside it of the same pixel size',
  same(
    pictures.map((picture) => picture.file),
    SHOTS.map((name) => `${SLUG}-${name}.png`),
  ) &&
    pictures.every((picture) => picture.alt.trim().length > 40) &&
    shotSizes.every((shot) => /^\d+x\d+$/.test(shot.light) && shot.light === shot.dark),
  { pictures: pictures.map((picture) => picture.file), shotSizes },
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
/** A real click at the middle of an element; false when it never showed. */
async function click(page: Page, src: string, ms = 15_000): Promise<boolean> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
    ms,
  );
  if (!rect) return false;
  await page.mouse.click(rect.x, rect.y);
  return true;
}

/**
 * The whole page as one PNG. This post is taller than the browser draws in one screenshot
 * (16,384 pixels, past which a full-page screenshot is blank; a phone's is 44,000), so it is
 * shot in pieces from the top down and the pieces are put together.
 */
async function shootWhole(page: Page, path: string): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await pause(400);
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight, scale: window.devicePixelRatio }));
  const step = Math.floor(8000 / size.scale);
  const whole = new PNG({ width: Math.round(size.width * size.scale), height: Math.round(size.height * size.scale) });
  for (let top = 0; top < size.height; top += step) {
    const piece = PNG.sync.read(Buffer.from(await page.screenshot({ clip: { x: 0, y: top, width: size.width, height: Math.min(step, size.height - top) }, captureBeyondViewport: true })));
    const at = Math.round(top * size.scale);
    PNG.bitblt(piece, whole, 0, 0, Math.min(piece.width, whole.width), Math.min(piece.height, whole.height - at), 0, at);
  }
  writeFileSync(path, PNG.sync.write(whole));
}

interface Embed {
  drawn: boolean;
  asOnDisk: boolean;
  menu: string;
  shown: string;
  count: string;
  files: string[];
  layers: string[];
  paths: string;
  pathsOnDisk: string;
}
interface Source {
  path: string;
  text: string;
}
const FRAME = `(mw) => mw.shadowRoot?.querySelector('mini-preview')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
// A drawing's fingerprint: each layer's name, element and stroke, every path's data and
// every text, in order.
const PRINT = `(root) => JSON.stringify({
  layers: [...root.querySelectorAll('[data-layer-name]')].map((el) => el.getAttribute('data-layer-name') + ' ' + el.tagName.toLowerCase() + ' ' + (el.getAttribute('stroke') ?? '')),
  paths: [...root.querySelectorAll('path')].map((path) => path.getAttribute('d') ?? ''),
  texts: [...root.querySelectorAll('text')].map((el) => el.textContent.trim()),
})`;
// Each embed's drawing is compared with the one compile:samples wrote, read from the
// samples folder here (not from the site).
const ON_DISK = EMBEDS.map((embed) => read(embed.drawing));
const embeds = (page: Page): Promise<{ seen: Embed[]; sources: Source[][] }> =>
  ev(
    page,
    `const seen = [];
     const sources = [];
     const frame = ${FRAME};
     const print = ${PRINT};
     const disk = ${JSON.stringify(ON_DISK)};
     const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
     const lengths = (printed) => printed ? JSON.parse(printed).paths.map((d) => d.length).join(',') : '';
     let at = 0;
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
         drawn = !!frame(mw)?.querySelector('#preview-content path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       const onDisk = at < disk.length ? print(new DOMParser().parseFromString(disk[at], 'image/svg+xml').documentElement) : '';
       let shown = '';
       let asOnDisk = false;
       for (let i = 0; i < 40 && !asOnDisk; i++) {
         const content = frame(mw)?.querySelector('#preview-content');
         shown = content ? print(content) : '';
         asOnDisk = shown !== '' && shown === onDisk;
         if (!asOnDisk) await new Promise((r) => setTimeout(r, 150));
       }
       const viewer = mw.shadowRoot?.querySelector('source-files');
       const menu = viewer?.shadowRoot?.querySelector('.menu');
       const files = viewer?.files ?? [];
       seen.push({ drawn, asOnDisk, menu: menu ? text(menu) : '(one file)',
         shown: menu ? text(menu.querySelector('.p')) : '', count: menu ? text(menu.querySelector('.count')) : '',
         files: files.map((f) => f.path),
         layers: shown ? JSON.parse(shown).layers : [], paths: lengths(shown), pathsOnDisk: lengths(onDisk) });
       sources.push(files.map((f) => ({ path: f.path, text: f.text ?? '' })));
       at++;
     }
     return { seen, sources };`,
  );
const figures = (page: Page): Promise<{ src: string; loaded: boolean; alt: string; width: number }[]> =>
  ev(
    page,
    `const out = [];
     for (const img of document.querySelectorAll('figure.doc-figure img')) {
       if (getComputedStyle(img).display === 'none') continue;
       img.scrollIntoView({ block: 'center' });
       for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
       out.push({ src: new URL(img.src).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0, alt: img.getAttribute('alt') ?? '', width: img.naturalWidth });
     }
     return out;`,
  );
interface Head {
  h1: string;
  tab: string;
  part: string;
  heading: string;
  items: { title: string; href: string | null; bold: boolean }[];
}
const head = (page: Page): Promise<Head> =>
  ev(
    page,
    `const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
     const series = document.querySelector('.blog-content blockquote');
     return {
       h1: text(document.querySelector('.post-header h1')),
       tab: document.title,
       part: text(document.querySelector('.blog-content > p > em')),
       heading: text(series?.querySelector('p > strong')),
       items: [...(series?.querySelectorAll('ol > li') ?? [])].map((li) => {
         const link = li.querySelector('a');
         const bold = li.querySelector('strong');
         return { title: text(link ?? bold), href: link?.getAttribute('href') ?? null, bold: !!bold };
       }),
     };`,
  );

const frontMatter = (file: string, key: string): string => new RegExp(`^${key}: "?(.*?)"?$`, 'm').exec(file)?.[1] ?? '';
const TITLE = frontMatter(post, 'title');
const SERIES = frontMatter(post, 'series');
const PART = Number(frontMatter(post, 'seriesPart'));
// The series so far: every post that names the series in its front matter, by its part.
const seriesPosts = readdirSync(BLOG)
  .filter((name) => name.endsWith('.md'))
  .map((name) => readFileSync(join(BLOG, name), 'utf8'))
  .filter((file) => frontMatter(file, 'series') === SERIES)
  .map((file) => ({ part: Number(frontMatter(file, 'seriesPart')), title: frontMatter(file, 'title'), slug: frontMatter(file, 'slug') }))
  .sort((a, b) => a.part - b.part);

const answer = async (url: string): Promise<number | string> => {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25_000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check)' } });
    await res.arrayBuffer().catch(() => undefined);
    return res.status;
  } catch (error) {
    return `no answer: ${String((error as { cause?: { code?: string } }).cause?.code ?? error)}`;
  }
};

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];
const favicon = (url: string): boolean => /favicon/.test(url);

interface Visit {
  page: Page;
  problems: string[];
  stop: () => void;
}
/** The post, opened in a theme at a size. What fails as it loads and runs is kept: a console
 *  error, a request that fails, an answer of 400 or more. A favicon is let off. */
async function visit(theme: string, viewport: typeof DESKTOP, label: string): Promise<Visit> {
  const page = await browser.newPage();
  const problems: string[] = [];
  let listening = true;
  page.on('pageerror', (e) => {
    errors.push(`${label}: ${String(e)}`);
    problems.push(`page error: ${String(e)}`);
  });
  page.on('console', (m) => {
    if (listening && m.type() === 'error' && !favicon(m.location()?.url ?? '')) problems.push(`console error: ${m.text().slice(0, 300)} (${m.location()?.url ?? 'no address'})`);
  });
  page.on('requestfailed', (r) => {
    if (listening && !favicon(r.url())) problems.push(`request failed: ${r.url()} ${r.failure()?.errorText ?? ''}`);
  });
  page.on('response', (r) => {
    if (listening && r.status() >= 400 && !favicon(r.url())) problems.push(`answered ${r.status()}: ${r.url()}`);
  });
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport(viewport);
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
  return {
    page,
    problems,
    stop: () => {
      listening = false;
    },
  };
}

for (const theme of ['light', 'dark']) {
  const { page, problems, stop } = await visit(theme, DESKTOP, theme);

  const top = await head(page);
  const others = seriesPosts.filter((one) => one.part !== PART);
  const linked = await Promise.all(top.items.filter((item) => item.href).map(async (item) => ({ href: item.href, status: await answer(`${APP}${item.href as string}`) })));
  check(
    `[${theme}] the page is headed "${TITLE}", with the "Part ${PART} of ${SERIES}" subtitle`,
    top.h1 === TITLE && top.tab.includes(TITLE) && top.part.startsWith(`Part ${PART} of ${SERIES}`),
    { h1: top.h1, tab: top.tab, part: top.part },
  );
  check(
    // Every part written so far: five when this post was published, six with the carton.
    `[${theme}] the series list has the series’ ${seriesPosts.length} titles in order, this post’s in bold and not a link, the others as links that answer 200`,
    top.heading === `Series: ${SERIES}` &&
      seriesPosts.length >= PART &&
      same(
        top.items,
        seriesPosts.map((one) => (one.part === PART ? { title: one.title, href: null, bold: true } : { title: one.title, href: `/blog/${one.slug}`, bold: false })),
      ) &&
      linked.length === others.length &&
      linked.every((link) => link.status === 200),
    { heading: top.heading, items: top.items, linked, seriesPosts },
  );

  const { seen: got, sources } = await embeds(page);
  check(`[${theme}] four embeds, each with a drawing`, got.length === 4 && got.every((e) => e.drawn), got);
  // The order is told by the programs: each embed opens on its sample's program, to the letter.
  check(
    `[${theme}] the embeds are 01-fingers, 02-sheets, 03-kerf and 04-box, in that order: each holds its sample’s program as it is in the samples folder`,
    same(
      sources.map((files, at) => files.find((file) => file.path === (EMBEDS[at]?.folder ? MAIN : file.path))?.text === read(EMBEDS[at]?.program ?? '01-fingers.pathogen')),
      EMBEDS.map(() => true),
    ),
    sources.map((files) => files.map((file) => `${file.path}: ${file.text.split('\n')[0]}`)),
  );
  check(
    `[${theme}] each embed shows the drawing compile:samples wrote for it: the same layers, each on the same element in the same colour, and the same paths and text`,
    got.length === 4 && got.every((e) => e.asOnDisk),
    got,
  );
  check(
    `[${theme}] the finished box’s embed draws two layers, cut in ${COLOURS.cut} and etch in ${COLOURS.etch}`,
    same(
      got[3]?.layers,
      LAYERS.map((name) => `${name} path ${COLOURS[name]}`),
    ),
    got[3]?.layers,
  );
  check(
    `[${theme}] the first embed is one file, and the others name their program and count their files: "main.pathogen" and "3 files"`,
    same(
      got.map((e) => e.menu),
      // The embed counts what the sample's folder holds for a workspace: the program, the
      // kit and the table. A one-program sample has no pathogen.json to count.
      ['(one file)', 'main.pathogen3 files', 'main.pathogen3 files', 'main.pathogen3 files'],
    ),
    got.map((e) => e.menu),
  );
  check(
    `[${theme}] each embed with several files lists main.pathogen, parts/joints.pathogen and data/materials.csv, each as it is in the samples folder`,
    EMBEDS.every((embed, at) => {
      if (!embed.folder) return (sources[at] ?? []).length === 1;
      const files = sources[at] ?? [];
      return same(files.map((file) => file.path).sort(), [...FILES].sort()) && files.every((file) => file.text === read(`${embed.folder}/${file.path}`));
    }),
    sources.map((files) => files.map((file) => file.path)),
  );
  if (theme === 'light') note('what each embed’s file label reads (the file shown, and the count)', got.map((e, at) => `${EMBEDS[at]?.name}: ${e.menu === '(one file)' ? 'one file, no label' : `"${e.shown}" and "${e.count}"`}`));

  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] three screenshots show in their ${theme} version, loaded, each with the alt text the post gives it`,
    same(
      shots.map((shot) => ({ src: shot.src, loaded: shot.loaded, alt: shot.alt })),
      SHOTS.map((name, at) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true, alt: pictures[at]?.alt ?? '(the post has no such picture)' })),
    ) && shots.every((shot, at) => `${shot.width}` === shotSizes[at].light.split('x')[0]),
    shots.map((shot) => ({ ...shot, alt: `${shot.alt.slice(0, 60)}…` })),
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);

  if (theme === 'light') {
    // Every link in the post's body. One in the site answers 200, and a link into the
    // docs names a heading the docs page has. One to another site is listed with what it
    // answered, and is no check: some sites refuse a request that isn't a person's.
    const hrefs = await ev<string[]>(page, `return [...new Set([...document.querySelectorAll('.blog-content a[href]')].map((a) => a.getAttribute('href')))];`);
    const inside = hrefs.filter((href) => href.startsWith('/'));
    const outside = hrefs.filter((href) => /^https?:/.test(href));
    const docs = await (await fetch(`${APP}/docs`)).text();
    const insideAnswers = await Promise.all(
      inside.map(async (href) => {
        const [path, anchor] = href.split('#');
        const status = await answer(`${APP}${path}`);
        const heading = anchor === undefined ? null : path === '/docs' ? docs.includes(`id="${anchor}"`) : (await (await fetch(`${APP}${path}`)).text()).includes(`id="${anchor}"`);
        return { href, status, ...(heading === null ? {} : { heading }) };
      }),
    );
    check(
      `every link in the post’s body to a page of the site answers 200, and each link into the docs names a heading the docs page has (${inside.length} links)`,
      inside.length > 0 && hrefs.length === inside.length + outside.length && insideAnswers.every((link) => link.status === 200 && link.heading !== false),
      { broken: insideAnswers.filter((link) => link.status !== 200 || link.heading === false), other: hrefs.filter((href) => !inside.includes(href) && !outside.includes(href)) },
    );
    const written = [...new Set([...body.matchAll(/\]\((\/[^)\s]*|https?:[^)\s]*)\)/g)].map((found) => found[1]))];
    check('the links on the page are the links the post’s file has', same([...hrefs].sort(), [...written].sort()), { onlyOnThePage: hrefs.filter((href) => !written.includes(href)), onlyInTheFile: written.filter((href) => !hrefs.includes(href)) });
    const outsideAnswers = await Promise.all(outside.map(async (href) => `${await answer(href)}  ${href}`));
    note('the post’s links to other sites, each with what it answered a request from this script', outsideAnswers);
  }

  await shootWhole(page, join(HERE, `post-${theme}.png`));
  check(`[${theme}] the page loads with no console error and no request that fails (a favicon let off)`, problems.length === 0, problems);
  stop();
  await page.close();

  if (theme === 'light') {
    const small = await visit(theme, PHONE, 'phone');
    const phoneTop = await head(small.page);
    const { seen: phone } = await embeds(small.page);
    const phoneOverflow = await small.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('[phone] the page is headed, the four embeds draw and the page doesn’t scroll sideways', phoneTop.h1 === TITLE && phone.length === 4 && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      h1: phoneTop.h1,
      phone,
      phoneOverflow,
    });
    await shootWhole(small.page, join(HERE, 'post-phone.png'));
    check('[phone] the page loads with no console error and no request that fails (a favicon let off)', small.problems.length === 0, small.problems);
    small.stop();
    await small.page.close();

    // Open in Playground on the last sample: the kit, the table and the program.
    const from = await visit(theme, DESKTOP, 'open in playground');
    await embeds(from.page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(from.page, `document.querySelectorAll('mini-workspace')[3].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const next = (await (await opened).page())!;
    const heard: string[] = [];
    next.on('pageerror', (e) => errors.push(`new workspace: ${String(e)}`));
    next.on('console', (m) => {
      if (m.type() === 'error' && !favicon(m.location()?.url ?? '')) heard.push(`console error: ${m.text().slice(0, 300)} (${m.location()?.url ?? 'no address'})`);
    });
    next.on('response', (r) => {
      if (r.status() >= 400 && !favicon(r.url())) heard.push(`answered ${r.status()}: ${r.request().method()} ${r.url()}`);
    });
    next.on('dialog', (d) => void d.accept());
    await next.setViewport(DESKTOP);
    const store = `(await import('/state/store.js')).store`;
    const workspaces = `(await import('/services/api.js')).workspaceApi`;
    // The workspace made here, and whose it is: a reader with no account is known by an id
    // the browser keeps. Both are needed to delete it if the page is lost.
    let made: { id: string; reader: string } | null = null;
    try {
      const view = `__deep('new-workspace-view')?.shadowRoot`;
      await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
      const card = await ev<{ what: string; rows: string[] }>(
        next,
        `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
         return { what: text(root.querySelector('.project-head .what')),
           rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
      );
      note('what the New Workspace page lists for the finished box', card);
      check(
        'Open in Playground on the finished box: the card lists its three files in two folders, the kit as a module, the table as data and the program as the main, and the pathogen.json the workspace will write',
        same(card, {
          // The card counts the sample's three files, as the embed does. Its last row is
          // the project file the new workspace writes for itself, marked "new": the sample
          // has one program and brings none.
          what: '3 files in 2 folders',
          rows: ['data', '  materials.csv data', 'parts', '  joints.pathogen module', 'main.pathogen main', 'pathogen.json new'],
        }),
        card,
      );
      await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
      await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
      await poll(next, `return ${store}.get('renderedFiles') ? 1 : null;`, 90_000);
      made = await ev<{ id: string; reader: string } | null>(next, `const id = ${store}.get('workspaceId'); return id ? { id, reader: (await import('/services/user-id.js')).getUserId() } : null;`);
      await pause(2500);
      await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
      await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="${TABLE}"]') ? 1 : null;`, 15_000);
      await pause(1000);
      const state = await ev<{ error: boolean; errorText: string; tree: (string | null)[]; drawn: string; texts: Record<string, string>; stored: string[] }>(
        next,
        `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
         const panel = __deep('error-panel');
         const print = ${PRINT};
         const layers = frame?.contentDocument?.getElementById('preview-layers');
         const kept = ${made ? `await ${workspaces}.get(${JSON.stringify(made.id)}).catch((e) => ({ files: { ['(the API said: ' + String(e) + ')']: {} } }))` : '{}'};
         return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
           tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')),
           drawn: layers ? print(layers) : '',
           texts: ${store}.get('workspaceFiles') ?? {},
           stored: Object.keys(kept.files ?? {}) };`,
      );
      const drawn = JSON.parse(state.drawn || '{"layers":[],"paths":[]}') as { layers: string[]; paths: string[] };
      const compiled = [...boxDrawing.matchAll(/data-layer-name="[^"]*"[^>]*? d="([^"]*)"/g)].map((found) => found[1]);
      check(
        'its workspace opens with no error panel, and its preview draws the two layers, cut and etch, each in its colour',
        !state.error &&
          same(
            drawn.layers,
            LAYERS.map((name) => `${name} path ${COLOURS[name]}`),
          ),
        { error: state.error, errorText: state.errorText, layers: drawn.layers },
      );
      // The playground compiles the program itself: the same paths as the command line wrote.
      check('the workspace’s preview is the drawing compile:samples wrote, path for path', same(drawn.paths, compiled), { preview: drawn.paths.map((d) => `${d.length}: ${d.slice(0, 80)}`), compiled: compiled.map((d) => `${d.length}: ${d.slice(0, 80)}`) });
      check(
        'the workspace’s files are the sample’s three, each to the letter, with the pathogen.json the workspace writes itself and nothing else',
        FILES.every((path) => state.texts[path] === read(`04-box/${path}`)) &&
          same(Object.keys(state.texts).filter((path) => path !== PROJECT).sort(), [...FILES].sort()) &&
          [...FILES, PROJECT].every((path) => state.tree.includes(path)) &&
          same(
            state.tree.filter((path) => path !== null && !['data', 'parts'].includes(path)).sort(),
            [...FILES, PROJECT].sort(),
          ),
        { tree: state.tree, inTheEditor: Object.keys(state.texts), stored: state.stored, differ: FILES.filter((path) => state.texts[path] !== read(`04-box/${path}`)) },
      );
      note('the new workspace: its tree’s rows, and the files the API holds for it', { tree: state.tree, stored: state.stored });
      await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });

      // The SVG file the Export dialog writes as it opens, the way b5/shoot-box.ts --export
      // reads it: the save dialog is the operating system's, which a headless browser can't
      // answer, so window.showSaveFilePicker is replaced with one that keeps what the
      // Download button writes. Everything before it is the dialog's own code.
      await ev(
        next,
        `window.__saved = [];
         window.showSaveFilePicker = async (opts) => ({
           createWritable: async () => ({
             write: async (blob) => { window.__saved.push({ name: opts.suggestedName, type: blob.type, text: await blob.text() }); },
             close: async () => {},
           }),
         });
         return 1;`,
      );
      const crumb = `__deep('app-breadcrumb').shadowRoot`;
      const modal = `__deep('export-modal')`;
      // The breadcrumb's "More actions" menu, then Export; the event the menu sends if the menu isn't there.
      const byMenu = (await click(next, `${crumb}.querySelector('.menu-btn')`, 8000)) && (await click(next, `${crumb}.querySelector('.menu-dropdown [data-action="export"]')`, 8000));
      if (!byMenu) await ev(next, `document.dispatchEvent(new Event('open-export')); return 1;`);
      await poll(next, `return ${modal}?.classList.contains('open') && ${modal}.shadowRoot.querySelector('.preview-area svg') ? 1 : null;`);
      await pause(600);
      const dialog = await ev<{ title: string; format: string; legend: string | null; button: string }>(
        next,
        `const root = ${modal}.shadowRoot; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
         return { title: text(root.querySelector('.form-header h2')),
           format: [...root.querySelectorAll('.format-toggle button')].filter((b) => b.classList.contains('active')).map(text).join(' | '),
           legend: root.querySelector('#include-legend')?.getAttribute('aria-checked') ?? null,
           button: text(root.querySelector('.download-btn')) };`,
      );
      await click(next, `${modal}.shadowRoot.querySelector('.download-btn')`);
      await poll(next, `return (window.__saved ?? []).length >= 1 ? 1 : null;`, 60_000);
      interface Exported {
        name: string;
        characters: number;
        text: string;
        broken: boolean;
        svg: Record<string, string>;
        layers: (Record<string, string> & { tag: string })[];
        rects: (Record<string, string> & { inLayer: string })[];
        texts: { words: string; inLayer: boolean }[];
        /** Every element under the <svg> that isn't a layer's, as tag#id. */
        others: string[];
        status: string;
      }
      const NOTHING: Exported = { name: '(the page was lost)', characters: 0, text: '', broken: true, svg: {}, layers: [], rects: [], texts: [], others: [], status: '' };
      const readSaved = async (at: number): Promise<Exported> =>
        (await ev<Exported | null>(
          next,
          `const saved = (window.__saved ?? [])[${at}];
         const status = (${modal}.shadowRoot.querySelector('.export-status')?.textContent ?? '').trim();
         if (!saved) return { name: '(nothing was written)', characters: 0, text: '', broken: true, svg: {}, layers: [], rects: [], texts: [], others: [], status };
         const doc = new DOMParser().parseFromString(saved.text, 'image/svg+xml');
         const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value.length > 90 ? a.value.slice(0, 90) : a.value]));
         return { name: saved.name, characters: saved.text.length, text: saved.text, broken: !!doc.querySelector('parsererror'), status,
           svg: attrs(doc.documentElement),
           layers: [...doc.querySelectorAll('[data-layer-name]')].map((el) => ({ tag: el.tagName, ...attrs(el) })),
           rects: [...doc.querySelectorAll('rect')].map((el) => ({ ...attrs(el), inLayer: String(!!el.closest('[data-layer-name]')) })),
           texts: [...doc.querySelectorAll('text')].map((el) => ({ words: [...el.querySelectorAll('tspan')].map((span) => span.textContent.trim()).join(' ') || el.textContent.trim(), inLayer: !!el.closest('[data-layer-name]') })),
           others: [...doc.documentElement.querySelectorAll('*')].filter((el) => !el.hasAttribute('data-layer-name')).map((el) => el.tagName + (el.id ? '#' + el.id : '')) };`,
        )) ?? NOTHING;
      // The ordinary export first: the post says what it adds.
      const ordinary = await readSaved(0);
      mkdirSync(SCRATCH, { recursive: true });
      if (ordinary.text) writeFileSync(join(SCRATCH, 'verify-export.svg'), ordinary.text);
      check(
        'the Export dialog opens on SVG with the legend off, and its Download button writes an SVG file that parses',
        dialog.format.startsWith('SVG') && dialog.legend === 'false' && !ordinary.broken && ordinary.name.endsWith('.svg'),
        { openedBy: byMenu ? 'the breadcrumb’s menu' : 'the open-export event', dialog, name: ordinary.name, characters: ordinary.characters, status: ordinary.status },
      );
      const background = ordinary.rects.filter((rect) => rect.width === String(sheetPage.width) && rect.height === String(sheetPage.height) && !!rect.fill && rect.inLayer === 'false');
      const branding = ordinary.texts.filter((line) => line.words === 'Created in pathogen.studio' && !line.inLayer);
      check(
        'an ordinary export also holds a background rectangle the size of the page and the line "Created in pathogen.studio", neither of them in a layer, as the post says',
        background.length === 1 && branding.length === 1 && told.includes('reads "Created in pathogen.studio"'),
        { rects: ordinary.rects, texts: ordinary.texts },
      );
      // Then the file the post shows: Drawing only turned on, as the post tells a reader to.
      const box = `${modal}.shadowRoot.querySelector('#svg-drawing-only')`;
      const label = await ev<string>(next, `const l = ${modal}.shadowRoot.querySelector('label[for="svg-drawing-only"]'); return (l?.textContent ?? '(no such checkbox)').trim();`);
      // It is under "Advanced Export Settings", as the post says: open that first.
      const advanced = `${modal}.shadowRoot.querySelector('details.advanced-settings')`;
      const advancedSummary = await ev<string>(next, `return (${advanced}?.querySelector('summary')?.textContent ?? '(no such section)').trim();`);
      await click(next, `${advanced}.querySelector('summary')`);
      await poll(next, `return ${advanced}?.open ? 1 : null;`, 8000).catch(() => null);
      await ev(next, `${box}?.scrollIntoView({ block: 'center' }); return 1;`);
      await pause(200);
      await click(next, box);
      await poll(next, `return ${box}?.checked ? 1 : null;`, 8000).catch(() => null);
      await pause(300);
      await click(next, `${modal}.shadowRoot.querySelector('.download-btn')`);
      await poll(next, `return (window.__saved ?? []).length >= 2 ? 1 : null;`, 60_000).catch(() => null);
      const file = await readSaved(1);
      if (file.text) writeFileSync(join(SCRATCH, 'verify-export-drawing-only.svg'), file.text);
      check(
        'the Export dialog has a checkbox named "Drawing only" under "Advanced Export Settings" while SVG is chosen, as the post says, and with it on the Download button writes an SVG file that parses',
        label === 'Drawing only' &&
          advancedSummary.toLowerCase() === 'advanced export settings' &&
          told.includes('open "Advanced Export Settings" and turn on **Drawing only**') &&
          !file.broken &&
          file.name.endsWith('.svg'),
        { label, advancedSummary, name: file.name, characters: file.characters, status: file.status },
      );
      check(
        'with Drawing only on, the file is the two layers and nothing else: no rectangle, no text, no other element',
        file.layers.length === 2 && file.others.length === 0 && file.rects.length === 0 && file.texts.length === 0 && !file.text.includes('pathogen.studio') && told.includes('then the two layers and nothing else'),
        { layers: file.layers.map((el) => el['data-layer-name']), others: file.others, characters: file.characters, ordinaryCharacters: ordinary.characters },
      );
      check(
        `in that file each layer is one path element that carries its name and its colour: cut in ${COLOURS.cut}, etch in ${COLOURS.etch}`,
        same(
          file.layers.map((el) => [el.tag, el['data-layer-name'], el.id, el.stroke]),
          LAYERS.map((name) => ['path', name, name, COLOURS[name]]),
        ) && /each layer is one `path`\s+element that carries its name and its colour/.test(told),
        file.layers,
      );
      const svgFaults = Object.entries(shownSvg)
        .filter(([name, value]) => file.svg[name] !== value)
        .map(([name, value]) => `the post shows <svg ${name}="${value}">, the file has ${name}="${file.svg[name] ?? '(no such attribute)'}"`);
      check(
        'the first line and the <svg> tag the post shows are the file’s: the same first line, the same attributes, and the file’s tag has no other',
        file.text.startsWith(`${PROLOG}\n<svg `) && svgFaults.length === 0 && same(Object.keys(file.svg).sort(), Object.keys(shownSvg).sort()),
        { svgFaults, file: file.svg, shown: shownSvg, firstLine: file.text.split('\n')[0] },
      );
      // The post's two lines of the file, against the file: every attribute a line shows
      // is on the element with that value, and the path data it shows, cut short and its
      // numbers shortened, is how the element's begins.
      const shortened = (shown: string, real: string): boolean => {
        const want = shown.replace(/\s*…$/, '').split(' ');
        const have = real.split(' ');
        return want.every((token, at) => (/^-?[\d.]+$/.test(token) ? Number(have[at]).toFixed((token.split('.')[1] ?? '').length) === token : have[at] === token));
      };
      const lineFaults = shownElements.flatMap((shown) => {
        const real = file.layers.find((el) => el['data-layer-name'] === shown['data-layer-name']);
        if (!real) return [`the file has no element named ${shown['data-layer-name']}`];
        return Object.entries(shown)
          .filter(([name, value]) => (name === 'd' ? !shortened(value, real.d ?? '') : real[name] !== value))
          .map(([name, value]) => `${shown['data-layer-name']}: the post shows ${name}="${value}", the file has ${name}="${real[name] ?? '(no such attribute)'}"`);
      });
      check('the two elements the post shows are the file’s: each attribute shown has the file’s value, and the path data begins as shown', shownElements.length === 2 && lineFaults.length === 0, lineFaults);
      const unshown = file.layers.map((el) => `${el['data-layer-name']}: ${Object.keys(el).filter((name) => name !== 'tag' && !(name in (shownElements.find((shown) => shown['data-layer-name'] === el['data-layer-name']) ?? {}))).join(', ') || '(none)'}`);
      check('the post says the listing is all of the file: the file’s two elements carry no attribute the listing leaves out', unshown.every((line) => line.endsWith(': (none)')) && told.includes('This is all of it'), unshown);
      check(
        `the exported file’s <svg> gives its size as plain numbers with no unit: width="${sheetPage.width}" height="${sheetPage.height}"`,
        file.svg.width === String(sheetPage.width) && file.svg.height === String(sheetPage.height) && says(`${sheetPage.width} by ${sheetPage.height}, with no unit`).test(told),
        file.svg,
      );
      note('the two exported files', {
        openedBy: byMenu ? 'the breadcrumb’s "More actions" menu, then Export' : 'the open-export event',
        dialog,
        ordinary: { name: ordinary.name, characters: ordinary.characters, svg: ordinary.svg, rects: ordinary.rects, texts: ordinary.texts, keptAt: 'tmp/b5/verify-export.svg' },
        drawingOnly: { name: file.name, characters: file.characters, svg: file.svg, keptAt: 'tmp/b5/verify-export-drawing-only.svg' },
      });
      if (heard.length) note('what the New Workspace page and the workspace said while this ran (console errors, answers of 400 or more)', heard);
    } finally {
      // The workspace made here is deleted: by the page, as its reader; if the page is
      // lost, by the API with the reader's id.
      if (made) {
        const id = made.id;
        let gone = await ev<string>(next, `await ${workspaces}.delete(${JSON.stringify(id)}); return await ${workspaces}.get(${JSON.stringify(id)}).then(() => 'still there', (e) => 'gone (' + (e.status ?? String(e)) + ')');`).catch((e) => `the page couldn't: ${String(e)}`);
        if (!gone.startsWith('gone')) {
          const res = await fetch(`${API}/workspace/${id}`, { method: 'DELETE', headers: { 'X-User-Id': made.reader } });
          const after = await fetch(`${API}/workspace/${id}`, { headers: { 'X-User-Id': made.reader } });
          gone = after.status === 404 ? `gone (deleted through the API, which answered ${res.status})` : `still there (the API answered ${res.status} to the delete and ${after.status} after it)`;
        }
        check('the workspace this check made is deleted again', gone.startsWith('gone'), { id, gone });
      } else {
        check('the workspace this check made is deleted again', false, 'no workspace was made, or its id was never read: look for one named after the post');
      }
      await next.close().catch(() => undefined);
    }
    from.stop();
    await from.page.close();
  }
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify([...results, ...notes], null, 2)}\n`);
console.log(`\n${results.length - failures} of ${results.length} checks pass`);
if (failures > 0) process.exitCode = 1;
