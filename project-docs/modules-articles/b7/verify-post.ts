// "A Crease Pattern That Checks Itself" as a reader meets it, on the dev stack, nothing put
// into the page: what the post quotes and counts against the samples (the table to the
// letter, every listing a piece of a sample file, the one changed line, the compiler's
// messages), each number against b7/facts.json, b7/check-creases-results.json,
// b7/fold-in-simulator-results.json or worked out here from the samples, what it says other
// pages say against b7/sources.md, the static page in light and dark and on a phone with
// nothing failing to load, its title, subtitle and series list (and the other six parts'
// lists, and the blog's index), each of its four embeds' drawing and files, the second
// program's drawing when check.pathogen is opened in the fourth, the colour behind every
// text and every line of the embeds in both themes, the two screenshots in the right
// theme, the recording (its player's markup, nothing of it fetched before play, that it
// plays; on the static page and in the app's own view of the post, at a desk's width and a
// phone's, in both themes), every link, and Open in Playground on the fourth embed through
// to a workspace named Waterbomb: its file tree, its program chip, what its Export dialog
// writes with Drawing only on, the two mistakes the post describes typed into
// parts/waterbomb.pathogen (the error panel, the rings, the three red dots), and the
// exported file opened in Origami Simulator by b7/fold-in-simulator.ts. The workspace is
// made signed out, as a reader without an account makes it, and is deleted at the end.
//
// A check that fails is a finding. None is written to pass.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b7/verify-post.ts
//
// It opens https://origamisimulator.org/ once (through fold-in-simulator.ts --no-record,
// which rewrites fold-in-simulator-results.json: this script puts that file back, byte for
// byte). No other outside page is fetched: the post's outside links are compared with
// sources.md by their addresses alone.

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b7');
const BLOG = join(ROOT, 'website', 'blog');
const SAMPLES = join(BLOG, 'samples', 'post70');
const SCRATCH = join(ROOT, 'tmp', 'b7', 'verify');
const SLUG = 'a-crease-pattern-that-checks-itself';
const SHOTS = ['files', 'check'];
const FOLDER = '04-waterbomb';
const MAIN = 'main.pathogen';
const CHECK = 'check.pathogen';
const KIT = 'parts/creases.pathogen';
const UNIT = 'parts/waterbomb.pathogen';
const TABLE = 'data/sheets.yaml';
const PROJECT = 'pathogen.json';
// The finished sample's files, in the order a file tree lists them: folders, then files,
// then the project file.
const FILES = [TABLE, KIT, UNIT, CHECK, MAIN];
const TREE = ['data', TABLE, 'parts', KIT, UNIT, CHECK, MAIN, PROJECT];
// The post's four embeds, in its order: the program each opens on, and its drawing.
const EMBEDS = [
  { name: '01-unit', program: '01-unit.pathogen', drawing: '01-unit.svg', folder: null, opensOn: null },
  { name: '02-bricks', program: '02-bricks.pathogen', drawing: '02-bricks.svg', folder: null, opensOn: null },
  { name: '03-rules', program: '03-rules.pathogen', drawing: '03-rules.svg', folder: null, opensOn: null },
  { name: `${FOLDER}/main`, program: `${FOLDER}/${MAIN}`, drawing: `${FOLDER}/main.svg`, folder: FOLDER, opensOn: MAIN },
];
// The finished sheet's embed (the last).
const SHEET = EMBEDS.findIndex((embed) => embed.opensOn === MAIN);
const ONE_FILE = EMBEDS.filter((embed) => !embed.folder).length;
// What main.pathogen draws, and the name the post gives its reader's workspace.
const LAYERS = ['paper', 'valley', 'mountain'];
const NAME = 'Waterbomb';
const DESKTOP = { width: 1320, height: 1000, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2 };
// The same width as PHONE at one pixel to a pixel, for the recording's checks.
const NARROW = { width: 390, height: 844, deviceScaleFactor: 1 };

mkdirSync(SCRATCH, { recursive: true });

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const notes: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1800)}`}`);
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
// The post without its front matter and its header comment: what a reader is told.
const body = post.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '');
const told = body.replace(/\s+/g, ' ');
// Every fence of a tag in a text, with the indent of a fence inside a list item taken off
// its lines.
const fencesIn = (text: string, tag: string): string[] => {
  const out: string[] = [];
  const lines = text.split('\n');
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
const fences = (tag: string): string[] => fencesIn(post, tag);
/** A section of the post, from its heading to the next heading of its level or higher. */
const sectionOf = (heading: string): string => {
  const level = /^#+/.exec(heading)?.[0].length ?? 2;
  const from = body.indexOf(`\n${heading}\n`);
  if (from < 0) return '';
  const rest = body.slice(from + heading.length + 2);
  const next = new RegExp(`\\n#{1,${level}} `).exec(rest);
  return next ? rest.slice(0, next.index) : rest;
};

// Every file of the samples a workspace can hold, by its path under samples/post70.
const sampleFiles: Record<string, string> = {};
const walk = (folder: string): void => {
  for (const name of readdirSync(join(SAMPLES, folder)).sort()) {
    const path = folder === '' ? name : `${folder}/${name}`;
    if (name.startsWith('.') || name === 'previews') continue;
    if (statSync(join(SAMPLES, path)).isDirectory()) walk(path);
    else if (/\.(pathogen|yaml|json)$/.test(name)) sampleFiles[path] = read(path);
  }
};
walk('');
const holds = (folder: string): string[] =>
  Object.keys(sampleFiles)
    .filter((path) => path.startsWith(`${folder}/`))
    .map((path) => path.slice(folder.length + 1));

const table = read(`${FOLDER}/${TABLE}`);
const project = read(`${FOLDER}/${PROJECT}`);
const kit = read(`${FOLDER}/${KIT}`);
const unitModule = read(`${FOLDER}/${UNIT}`);
const mainProgram = read(`${FOLDER}/${MAIN}`);
const checkProgram = read(`${FOLDER}/${CHECK}`);
const mainDrawing = read(`${FOLDER}/main.svg`);
const checkDrawing = read(`${FOLDER}/check.svg`);
const unit1 = read('01-unit.pathogen');
const bricks2 = read('02-bricks.pathogen');
const rules3 = read('03-rules.pathogen');
const unitDrawing = read('01-unit.svg');
const bricksDrawing = read('02-bricks.svg');
const rulesDrawing = read('03-rules.svg');
const PROGRAMS = (JSON.parse(project) as { entryPoints: string[] }).entryPoints;

const yaml = fences('yaml');
check(`the table the post shows is ${TABLE}, whole and to the letter`, same(yaml, [table]), yaml);
check(
  `the finished sample is the files the post names (${[...FILES, PROJECT].join(', ')}), and its project file lists two programs, ${MAIN} first, then ${CHECK}`,
  same(holds(FOLDER).sort(), [...FILES, PROJECT].sort()) &&
    same(PROGRAMS, [MAIN, CHECK]) &&
    says('`parts/creases.pathogen` is the kit').test(told) &&
    says('`parts/waterbomb.pathogen` is the unit').test(told) &&
    says('`data/sheets.yaml` is the table').test(told) &&
    says('`main.pathogen` draws a sheet').test(told) &&
    says('`check.pathogen` is a check you can look at').test(told) &&
    says("`pathogen.json` lists the workspace's programs").test(told),
  { holds: holds(FOLDER), PROGRAMS },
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
// The one listing that is no excerpt: the changed line under "Break the other rule".
const changeIt = sectionOf('## Change it');
const changedListings = fencesIn(changeIt, 'pathogen');
const changedLine = (changedListings[0] ?? '').replace(/\n$/, '');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
const kitStrays = kitListings.filter((listing) => !excerptOf(listing, kit));
check(
  `each piece of the kit the post prints under "// ${KIT}" and "module;" is in ${KIT} to the letter (${kitListings.length} listings: check, mustPass and the mountain style)`,
  kitListings.length === 3 && kitStrays.length === 0 && ['export fn check(', 'export fn mustPass(', 'export const mountainStyle = '].every((first) => kitListings.some((listing) => listing.startsWith(first))),
  kitStrays.map((listing) => ({ listing: listing.split('\n')[0], ...nearest(listing, { [`${FOLDER}/${KIT}`]: kit }) })),
);
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD) && !changedListings.includes(listing));
const programStrays = programListings.filter((listing) => !Object.values(sampleFiles).some((file) => excerptOf(listing, file)));
check(
  `every other listing of code in the post, but the one changed line, is a run of whole lines of a file under samples/post70, to the letter (${programListings.length} listings)`,
  programListings.length > 0 && programStrays.length === 0 && pathogen.length === kitListings.length + programListings.length + 1,
  programStrays.map((listing) => ({ listing: listing.split('\n')[0], lines: listing.split('\n').length - 1, ...nearest(listing, sampleFiles) })),
);
const foundIn = (listing: string): string[] => Object.keys(sampleFiles).filter((path) => excerptOf(listing, sampleFiles[path]));
note(
  'where each listing of code is found',
  pathogen.map((listing) => {
    const excerpt = listing.startsWith(KIT_HEAD) ? listing.slice(KIT_HEAD.length) : listing;
    return `${excerpt.split('\n')[0].trim()} (${excerpt.split('\n').length - 1} lines): ${foundIn(excerpt).join(', ') || 'NOWHERE as a run of lines'}`;
  }),
);
// Each listing is in the sample the post's words round it place it in.
const PLACED: [string, string[]][] = [
  ['fn crease(start, end, kind) {', ['01-unit.pathogen']],
  ['fn unit(centre) {', ['01-unit.pathogen']],
  ['fn lines(creases, kind) {', ['01-unit.pathogen']],
  ['fn bricks(across, down) {', ['02-bricks.pathogen']],
  ['fn join(units) {', ['02-bricks.pathogen']],
  ['// format-ignore', ['03-rules.pathogen']],
  ['fn arrive(points, point, other, kind) {', [`${FOLDER}/${KIT}`]],
  ['fn alternateAngles(directions) {', [`${FOLDER}/${KIT}`]],
  ['import { crease } from "./creases.pathogen";', [`${FOLDER}/${UNIT}`]],
  ['import * as kit from "./parts/creases.pathogen";', [`${FOLDER}/${MAIN}`]],
  ['// The paper first, so the folds are drawn on it. Its black', [`${FOLDER}/${MAIN}`]],
  ['let checked = kit.check(pattern, sheet);', [`${FOLDER}/${CHECK}`]],
];
const placed = PLACED.map(([first, files]) => {
  const listing = programListings.find((one) => one.startsWith(`${first}\n`));
  return { first, wanted: files, foundIn: listing ? foundIn(listing) : ['(the post has no listing that starts so)'] };
});
check(
  'each of those listings is in the sample the post places it in: crease, unit and lines in the first, bricks and join in the second, the table of creases in the third, arrive and alternateAngles in the kit, the import in the unit’s module, two pieces of main.pathogen and one of check.pathogen',
  placed.length === programListings.length && placed.every((one) => one.wanted.every((file) => one.foundIn.includes(file))),
  placed.filter((one) => !one.wanted.every((file) => one.foundIn.includes(file))),
);
// "with `unit` and `bricks` as they are above": the two listings, with `export` before
// each, are in the unit's module to the letter.
const asAbove = ['fn unit(centre) {', 'fn bricks(across, down) {'].map((first) => {
  const listing = programListings.find((one) => one.startsWith(`${first}\n`)) ?? '(no such listing)\n';
  return { first, inTheModule: excerptOf(`export ${listing}`, unitModule) };
});
check(
  `the unit’s module, ${UNIT}, holds unit and bricks "as they are above": each listing with export before it is in the module to the letter`,
  asAbove.every((one) => one.inTheModule) && /with `unit` and `bricks` as they are above/.test(told),
  asAbove,
);

// The compiler's messages. quoted-messages.ts prints each case as "== n. what ==", the
// change it made, and what the command line said.
const messagesRun = spawnSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b7', 'quoted-messages.ts')], { encoding: 'utf8' });
const messages = messagesRun.stdout ?? '';
const summary = /\n(all \d+ cases went as expected[^\n]*|\d+ of \d+ cases did not go as expected)\s*$/.exec(messages)?.[1] ?? '(no last line)';
const cases = [...messages.replace(/\n(all \d+ cases|\d+ of \d+ cases)[^\n]*\s*$/, '\n').matchAll(/== (\d+)\. ([^\n]*) ==\nchange: ([^\n]*)\n([\s\S]*?)(?=\n== \d+\. |\s*$)/g)].map((found) => ({
  n: Number(found[1]),
  what: found[2],
  change: found[3],
  said: found[4].trim(),
}));
const COMPILED = '(compiled with no error)';
const caseOf = (which: RegExp): { n: number; what: string; change: string; said: string } => cases.find((one) => which.test(one.what)) ?? { n: 0, what: `(quoted-messages.ts has no case like ${String(which)})`, change: '', said: '' };
check(
  'b7/quoted-messages.ts runs, and every one of its cases stops or compiles as its label says',
  messagesRun.status === 0 && /^all \d+ cases went as expected/.test(summary) && cases.length > 15,
  { status: messagesRun.status, summary, cases: cases.length, stderr: (messagesRun.stderr ?? '').slice(-600) },
);

// facts.json (b7/check-creases.ts writes it): the numbers the post states. It is read now,
// not copied.
const facts = JSON.parse(readFileSync(join(HERE, 'facts.json'), 'utf8')) as Record<string, unknown>;
/** An entry of facts.json, by its keys. The script stops if facts.json no longer has it. */
const raw = (...keys: string[]): unknown => {
  let at: unknown = facts;
  for (const key of keys) at = (at as Record<string, unknown> | undefined)?.[key];
  if (at === undefined) throw new Error(`facts.json no longer has ${keys.join(' > ')}`);
  return at;
};
const fact = (...keys: string[]): string => {
  const at = raw(...keys);
  if (at === null || typeof at === 'object') throw new Error(`facts.json: ${keys.join(' > ')} is not one value`);
  return String(at);
};
const BROKEN = 'the broken sheets (sampler row)';
const SPINE_CASE = 'the spine a valley fold';
const STACKED_CASE = 'the units stacked in columns';
const SIDE_CASE = 'one valley fold aimed at the middle of a side';
const MISTYPED = 'what main.pathogen stops with when the table is mistyped (sampler row)';
const STOPS_WITH = 'main.pathogen stops with';

// The message the post prints as what the error panel says, in the panel's own three lines:
// the file, "Line n: the message", and "called from …". The command line says the same in
// two lines ("Error: file line n, col c: the message", then "  called from …"), which is
// what quoted-messages.ts prints and facts.json holds.
const text = fences('text');
const panelListing = (text[0] ?? '').replace(/\n$/, '');
const spineCase = caseOf(/spine made a valley fold \(main\.pathogen\)/);
const quotedParts = /^(\S+)\nLine (\d+): (.*)\ncalled from (\S+) line (\d+)$/.exec(panelListing);
const commandLineParts = /^Error: (\S+) line (\d+), col (\d+): (.*)\n {2}called from (\S+) line (\d+)$/.exec(spineCase.said);
const QUOTED = quotedParts ? { file: quotedParts[1], line: Number(quotedParts[2]), message: quotedParts[3], caller: quotedParts[4], callerLine: Number(quotedParts[5]) } : null;
check(
  'the one message the post prints as a listing is what the compiler says for the sample with the unit’s spine made a valley fold: the same file, line, message and "called from" line as the command line’s message (quoted-messages.ts), which is the message facts.json holds',
  text.length === 1 &&
    QUOTED !== null &&
    commandLineParts !== null &&
    same([QUOTED.file, String(QUOTED.line), QUOTED.message, QUOTED.caller, String(QUOTED.callerLine)], [commandLineParts[1], commandLineParts[2], commandLineParts[4], commandLineParts[5], commandLineParts[6]]) &&
    fact(BROKEN, SPINE_CASE, STOPS_WITH) === spineCase.said,
  { inThePost: panelListing.split('\n'), quotedMessagesSays: spineCase.said, factsJson: fact(BROKEN, SPINE_CASE, STOPS_WITH) },
);
const lineOf = (file: string, has: string): number => file.split('\n').findIndex((line) => line.includes(has)) + 1;
check(
  'that message’s places are the sample’s: the assert it names is on that line of the kit (at the column the command line gives), and main.pathogen calls mustPass on the line it gives',
  QUOTED !== null &&
    commandLineParts !== null &&
    QUOTED.file === KIT &&
    lineOf(kit, 'assert(here.byCount,') === QUOTED.line &&
    kit.split('\n')[QUOTED.line - 1].indexOf('assert(') + 1 === Number(commandLineParts[3]) &&
    QUOTED.caller === MAIN &&
    lineOf(mainProgram, 'kit.mustPass(') === QUOTED.callerLine,
  { QUOTED, column: commandLineParts?.[3], assertOnLine: lineOf(kit, 'assert(here.byCount,'), mustPassOnLine: lineOf(mainProgram, 'kit.mustPass(') },
);

// The three changes the post tells a reader to make to the unit's module.
const SPINE = "    creases.push(crease(centre, middle, 'mountain'));";
const SPINE_CHANGED = SPINE.replace('mountain', 'valley');
const MOVED = '    let moved = row % 2;';
const MOVED_CHANGED = '    let moved = 0;';
const cornerLines = unitModule.split('\n').filter((line) => line.trim().startsWith('let corner = '));
const sideCase = caseOf(/one valley fold aimed at the middle of a side.*\(main\.pathogen\)/);
check(
  'the one-line listing under "Break the other rule" is a changed line, not an excerpt: the line it replaces, the one that makes `corner`, is in the unit’s module exactly once; quoted-messages.ts makes this very change, and facts.json names it',
  changedListings.length === 1 &&
    changedLine.split('\n').length === 1 &&
    foundIn(`${changedLine}\n`).length === 0 &&
    !unitModule.includes(changedLine) &&
    cornerLines.length === 1 &&
    unitModule.split(cornerLines[0]).length === 2 &&
    sideCase.change.includes(`\`${cornerLines[0].trim()}\` becomes \`${changedLine}\``) &&
    fact(BROKEN, SIDE_CASE, 'change').includes(`\`${changedLine}\``) &&
    /In `unit`, change the line that makes `corner` so that one of the four valley folds ends at the middle of a side/.test(told),
  { changedLine, linesThatMakeCorner: cornerLines, quotedMessagesChange: sideCase.change, factsJsonChange: fact(BROKEN, SIDE_CASE, 'change') },
);
check(
  'with that line changed the program stops at 1, 1 on the angles, with the words the post quotes in italics; two mountain and four valley folds still meet there (quoted-messages.ts and facts.json)',
  sideCase.said.includes("the point 1, 1 can't fold flat: every other angle round it adds up to 135 degrees, and it has to be 180") &&
    fact(BROKEN, SIDE_CASE, STOPS_WITH) === sideCase.said &&
    fact(BROKEN, SIDE_CASE, "the first point that fails, in the kit's order") === '1, 1' &&
    fact(BROKEN, SIDE_CASE, 'mountain folds there') === '2' &&
    fact(BROKEN, SIDE_CASE, 'valley folds there') === '4' &&
    fact(BROKEN, SIDE_CASE, 'every other angle adds up to') === '135' &&
    fact(BROKEN, SIDE_CASE, 'which rule it breaks').startsWith("Kawasaki's") &&
    says('The program stops at 1, 1, where two mountain folds and four valley folds still meet, and *every other angle round it adds up to 135 degrees, and it has to be 180*.').test(told),
  { quotedMessagesSays: sideCase.said, factsJson: raw(BROKEN, SIDE_CASE) },
);
const firstMountain = unitModule.split('\n').findIndex((line) => line.includes("'mountain'"));
const stackedCase = caseOf(/the units stacked in columns \(main\.pathogen\)/);
check(
  'the two mistakes of the post’s walk are the changes quoted-messages.ts makes: the first `\'mountain\'` of the unit’s module is the fold through the centre, and `let moved = row % 2;` is in bricks exactly once; main.pathogen stops on each',
  unitModule.split('\n')[firstMountain] === SPINE &&
    unitModule.split(SPINE).length === 2 &&
    unitModule.split(MOVED).length === 2 &&
    spineCase.change.includes(`\`${SPINE.trim()}\` becomes \`${SPINE_CHANGED.trim()}\``) &&
    stackedCase.change.includes(`\`${MOVED.trim()}\` becomes \`${MOVED_CHANGED.trim()}\``) &&
    stackedCase.said === fact(BROKEN, STACKED_CASE, STOPS_WITH) &&
    says("in `unit`, change the mountain fold through the centre to a valley fold: the first `'mountain'` becomes `'valley'`").test(told) &&
    says('change `let moved = row % 2;` to `let moved = 0;`, so that the units are stacked in columns').test(told),
  { firstMountainLine: unitModule.split('\n')[firstMountain], spineChange: spineCase.change, stackedChange: stackedCase.change, stackedSaid: stackedCase.said },
);
const checkCases = cases.filter((one) => /the same change: check\.pathogen compiles/.test(one.what));
check(
  'with each of the three mistakes check.pathogen still compiles, with no warning, as the post says of it ("nothing stops it")',
  checkCases.length === 3 && checkCases.every((one) => one.said === COMPILED) && /calls `kit\.check` without `kit\.mustPass`, so nothing stops it/.test(told),
  checkCases,
);
// The table's messages, which the post quotes in italics, and the changes it says compile.
const half = caseOf(/half a unit: across: 4\.5/);
const noDown = caseOf(/a value left out: the sampler row has no down/);
const noSuch = caseOf(/a sheet the table doesn't have: postcard/);
const tableNames = [...table.matchAll(/^ {2}- name: (.*)$/gm)].map((found) => found[1]);
check(
  'the table’s messages the post quotes in italics are the compiler’s: across: 4.5, a row with no down, and a name the table doesn’t have, whose message lists the names it does have (quoted-messages.ts and facts.json)',
  half.said.includes('assertion failed: sampler: across is 4.5. Write a whole number above 0, digits alone and no quotes, as in across: 4\n') &&
    fact(MISTYPED, 'across: 4.5') === half.said &&
    noDown.said.includes('assertion failed: sampler: the row has no down\n') &&
    fact(MISTYPED, 'a row with no down') === noDown.said &&
    noSuch.said.includes(`it has [${tableNames.join(', ')}]`) &&
    fact(MISTYPED, "a name the table doesn't have: postcard") === noSuch.said &&
    says('`across: 4.5` stops the program with *sampler: across is 4.5. Write a whole number above 0, digits alone and no quotes, as in across: 4*.').test(told) &&
    says('A row with no `down` gets *sampler: the row has no down*, and a name the table doesn\'t have gets a message that lists the names it does have.').test(told),
  { half: half.said, noDown: noDown.said, noSuch: noSuch.said },
);
const disagree = caseOf(/two units that disagree about the side they share/);
const band = caseOf(/the other row, band, named in main\.pathogen: compiles/);
check(
  'the other sheet compiles when `\'sampler\'` becomes `\'band\'`, and two units that disagree about a crease get the message the post promises',
  band.said === COMPILED &&
    says("To draw the other sheet, change `'sampler'` to `'band'`.").test(told) &&
    /assertion failed: two units disagree about the crease /.test(disagree.said) &&
    /or a message that two units disagree about a crease/.test(told) &&
    kit.includes('`two units disagree about the crease ${name}: one makes it a ${seen[name]} fold and the other a ${fold.kind} fold`'),
  { band: band.said, disagree: disagree.said },
);
const compiles = cases.filter((one) => one.what.endsWith('compiles'));
check('every case of quoted-messages.ts that should compile does, with no warning', compiles.length > 0 && compiles.every((one) => one.said === COMPILED), compiles.filter((one) => one.said !== COMPILED));

// A change the post invites that quoted-messages.ts doesn't make: it is made here, in a
// copy of the sample under tmp/, and the command line run on it.
function compileChanged(label: string, program: string, change: (folder: string) => void): { status: number | null; said: string; drawing: string } {
  const folder = join(SCRATCH, 'changed', label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(SAMPLES, FOLDER), folder, { recursive: true, filter: (from) => !from.includes('previews') && !from.endsWith('.svg') });
  change(folder);
  const out = join(folder, 'out.svg');
  const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, program), '--print-logs', `--output-svg-file=${out}`], { encoding: 'utf8' });
  return { status: result.status, said: (result.stderr ?? '').trim(), drawing: existsSync(out) ? readFileSync(out, 'utf8') : '' };
}
const textsOf = (svg: string): string[] => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((found) => found[1]);
const swapKinds = (folder: string): void => {
  const path = join(folder, UNIT);
  const swapped = readFileSync(path, 'utf8').replace(/'(mountain|valley)'/g, (_, kind: string) => (kind === 'mountain' ? "'valley'" : "'mountain'"));
  writeFileSync(path, swapped);
};
const otherSideMain = compileChanged('other-side-main', MAIN, swapKinds);
const otherSideCheck = compileChanged('other-side-check', CHECK, swapKinds);
check(
  '"The other side": with `\'mountain\'` and `\'valley\'` swapped everywhere in `unit`, main.pathogen compiles with no error and check.pathogen finds no point that breaks a rule ("Every point still passes"); worked out here, since quoted-messages.ts has no such case',
  otherSideMain.status === 0 &&
    otherSideMain.said === '' &&
    otherSideCheck.status === 0 &&
    same(textsOf(otherSideCheck.drawing), textsOf(checkDrawing)) &&
    /In `unit`, swap `'mountain'` and `'valley'` everywhere\. Every point still passes/.test(told),
  { main: { status: otherSideMain.status, said: otherSideMain.said }, check: { status: otherSideCheck.status, said: otherSideCheck.said, words: textsOf(otherSideCheck.drawing) } },
);

// The drawings compile:samples wrote.
const elementsOf = (svg: string): string[] => {
  const out: string[] = [];
  for (const found of svg.matchAll(/<(\w+) data-layer-name="([^"]*)"/g)) {
    const one = `${found[1]} ${found[2]}`;
    if (out[out.length - 1] !== one) out.push(one);
  }
  return out;
};
const attrOf = (svg: string, layer: string, attr: string): string => new RegExp(`data-layer-name="${layer}"[^>]*? ${attr}="([^"]*)"`).exec(svg)?.[1] ?? '';
/** The strokes of a path made of moves and lines: each as its two ends. */
const strokesOf = (d: string): number[][] => [...d.matchAll(/M (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+)/g)].map((found) => found.slice(1, 5).map(Number));
/** How many pieces a path holds: each starts with a move. */
const piecesOf = (d: string): number => (d.match(/M /g) ?? []).length;
const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const hue = (hex: string): string => {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return `(not a colour: ${hex})`;
  const [r, g, b] = rgb(hex);
  const most = Math.max(r, g, b);
  if (most - Math.min(r, g, b) < 24) return most < 60 ? 'black' : most > 235 ? 'white' : 'grey';
  if (b > r && b > g) return 'blue';
  if (g > r && g > b) return 'green';
  if (r >= g && g >= b) return g / r > 0.8 ? 'yellow' : g / r > 0.25 ? 'orange' : 'red';
  return 'another colour';
};
// The kit's styles, read from the kit.
const styleOf = (file: string, opener: string, property: string): string => new RegExp(`${plain(opener)}[^}]*?\\b${property}: ([^;]+);`).exec(file)?.[1] ?? `(no ${property})`;
const KIT_LOOK = {
  mountain: { stroke: styleOf(kit, 'export const mountainStyle = #{', 'stroke'), dashes: styleOf(kit, 'export const mountainStyle = #{', 'stroke-dasharray').split(' ').map(Number) },
  valley: { stroke: styleOf(kit, 'export const valleyStyle = #{', 'stroke'), dashes: styleOf(kit, 'export const valleyStyle = #{', 'stroke-dasharray').split(' ').map(Number) },
  paper: { stroke: styleOf(kit, 'export const paperStyle = #{', 'stroke'), fill: styleOf(kit, 'export const paperStyle = #{', 'fill') },
};
const STROKES = { paper: '#000000', valley: '#0000ff', mountain: '#ff0000' };
const sources = readFileSync(join(HERE, 'sources.md'), 'utf8');
/** A dash, a gap, a dot, a gap, a dot, a gap: a dash and two dots. */
const dashAndTwoDots = (dashes: number[]): boolean => dashes.length === 6 && dashes[0] >= dashes[2] * 3 && dashes[2] === dashes[4] && dashes[2] <= 3;
check(
  `the kit’s three colours are the three Origami Simulator reads (sources.md, from its source): mountain ${STROKES.mountain}, valley ${STROKES.valley}, the paper’s edge ${STROKES.paper}; valleys are dashes and mountains a dash and two dots, both with round ends, and the paper’s fill is pale, as the post says`,
  same({ paper: KIT_LOOK.paper.stroke, valley: KIT_LOOK.valley.stroke, mountain: KIT_LOOK.mountain.stroke }, STROKES) &&
    /border `#000000`.*mountain `#ff0000`.*valley `#0000ff`/.test(sources) &&
    KIT_LOOK.valley.dashes.length === 2 &&
    dashAndTwoDots(KIT_LOOK.mountain.dashes) &&
    hue(KIT_LOOK.paper.fill) === 'white' &&
    /This post draws valleys as blue dashes and mountains as red lines of a dash and two dots/.test(told) &&
    /pure red is a mountain fold, pure blue is a valley fold, and black is the paper's edge/.test(told) &&
    ['export const mountainStyle = #{', 'export const valleyStyle = #{'].every((opener) => styleOf(kit, opener, 'stroke-linecap') === 'round') &&
    /The dashes and their round ends are for a person, and so is the pale fill in the paper's own style/.test(told),
  KIT_LOOK,
);
const kitExports = [...kit.matchAll(/^export (?:fn|const) (\w+)/gm)].map((found) => found[1]);
const firstFn = kit.search(/^export fn /m);
check(
  'the kit is what "The kit" says: it exports crease, join, onSheet and lines, check and mustPass, three styles (all above its first function) and a few small functions; its join stops on a disagreement and its lines is told where the sheet goes and how long a step is; check rounds its sum of angles to a whole degree',
  ['crease', 'join', 'onSheet', 'lines', 'check', 'mustPass', 'sheetNamed', 'outline', 'place', 'mountainStyle', 'valleyStyle', 'paperStyle'].every((name) => kitExports.includes(name)) &&
    ['mountainStyle', 'valleyStyle', 'paperStyle'].every((name) => kit.indexOf(`export const ${name}`) < firstFn) &&
    kit.includes('export fn lines(creases, kind, at, step) {') &&
    kit.includes('here.alternate = round(alternateAngles(here.directions));') &&
    // The kit counts with a write to a named value, and the post says how that line reads.
    kit.includes('here.mountains = here.mountains + 1;') &&
    /works out the right side first, then \[stores the result under the same name\]\(\/docs#objects-writing-properties\), so the point's count of mountain folds goes up by one/.test(told) &&
    kit.includes('  rect(at.x, at.y, sheet.width, sheet.height);') &&
    !bricks2.includes('assert(') &&
    /`join` stops the program if two units give the same crease different kinds, and `lines` is told where the sheet goes and how long a step is/.test(told) &&
    /The three styles are at the top of the kit/.test(told) &&
    /`check` rounds its sum of angles to a whole degree/.test(told) &&
    /`kit\.outline` draws the sheet as one rectangle/.test(told),
  kitExports,
);
const sharedLines = ["let sheet = kit.sheetNamed(table.sheets, 'sampler');", 'let units = waterbomb.bricks(sheet.across, sheet.down);', 'let pattern = kit.onSheet(kit.join(units), sheet);', 'import * as kit from "./parts/creases.pathogen";', 'import * as waterbomb from "./parts/waterbomb.pathogen";', 'import table from "./data/sheets.yaml";'];
const modules = Object.keys(sampleFiles).filter((path) => path.startsWith(`${FOLDER}/`) && /^module;$/m.test(sampleFiles[path]));
check(
  'the project is two modules, a YAML file and two programs; check.pathogen imports the same kit and table and builds the same sheet as main.pathogen, and calls kit.check without kit.mustPass',
  modules.length === 2 &&
    holds(FOLDER).filter((path) => path.endsWith('.yaml')).length === 1 &&
    PROGRAMS.length === 2 &&
    sharedLines.every((line) => mainProgram.includes(`${line}\n`) && checkProgram.includes(`${line}\n`)) &&
    mainProgram.includes('kit.mustPass(kit.check(pattern, sheet));') &&
    checkProgram.includes('let checked = kit.check(pattern, sheet);') &&
    !checkProgram.includes('mustPass') &&
    /two modules, a YAML file and two programs/.test(told) &&
    /It imports the same kit and the same table as `main\.pathogen`/.test(told),
  { modules, programs: PROGRAMS },
);

// The first sample's drawing: one unit.
const unitValleys = strokesOf(attrOf(unitDrawing, 'valley', 'd'));
const unitMountains = strokesOf(attrOf(unitDrawing, 'mountain', 'd'));
const STEP1 = Number(/let step = (\d+);/.exec(unit1)?.[1]);
const AT1 = /let at = Point\((\d+), (\d+)\);/.exec(unit1)?.slice(1, 3).map(Number) ?? [NaN, NaN];
/** A point of the first drawing, in steps of its grid. */
const inSteps = (x: number, y: number): string => `${(x - AT1[0]) / STEP1}, ${(y - AT1[1]) / STEP1}`;
const unitValleyEnds = unitValleys.map(([x1, y1, x2, y2]) => `${inSteps(x1, y1)} to ${inSteps(x2, y2)}`);
const unitMountainEnds = unitMountains.map(([x1, y1, x2, y2]) => `${inSteps(x1, y1)} to ${inSteps(x2, y2)}`);
check(
  'the first sample draws what its caption and the post say: four valley folds from the centre, at 1, 1, to the four corners; a mountain fold up and down through the centre, in two halves, each followed by the two pieces of the side it ends on; then the left and right sides, each in two pieces; every piece of a side one step long, and a unit two steps wide and two tall',
  unit1.includes('let creases = unit(Point(1, 1));') &&
    same([...unitValleyEnds].sort(), ['1, 1 to 0, 0', '1, 1 to 0, 2', '1, 1 to 2, 0', '1, 1 to 2, 2']) &&
    same(unitMountainEnds, ['1, 1 to 1, 0', '1, 0 to 0, 0', '1, 0 to 2, 0', '1, 1 to 1, 2', '1, 2 to 0, 2', '1, 2 to 2, 2', '0, 1 to 0, 0', '0, 1 to 0, 2', '2, 1 to 2, 0', '2, 1 to 2, 2']) &&
    same(textsOf(unitDrawing).filter((words) => /^\d, \d$/.test(words)).sort(), ['0, 0', '0, 2', '1, 0', '1, 2', '2, 0', '2, 2']) &&
    says("One unit. Four valley folds run from the centre to the corners. A mountain fold runs up and down through the centre, and the four sides are mountain folds too. The numbers are the grid's: the centre is at 1, 1.").test(told) &&
    /The first pair of loops makes the four valley folds\. The second makes the mountain fold through the centre, in two halves, and with each half the two pieces of the side it ends on\. The third makes the left and right sides, each in two pieces\./.test(told) &&
    /A unit is two steps wide and two tall/.test(told),
  { unitValleyEnds, unitMountainEnds, texts: textsOf(unitDrawing) },
);

// The second sample's drawing: seven units on a sheet.
const bricksCall = /let units = bricks\((\d+), (\d+)\);/.exec(bricks2)?.slice(1, 3).map(Number) ?? [NaN, NaN];
const bricksCounts = Object.fromEntries(['off', 'edge', 'valley', 'mountain'].map((layer) => [layer, strokesOf(attrOf(bricksDrawing, layer, 'd')).length]));

// The third sample: the two kinds of point, as its tables have them.
interface Meeting {
  name: string;
  creases: { toward: number; kind: string }[];
}
const meetingOf = (which: string): Meeting => {
  const found = new RegExp(`let ${which} = \\{\\n {2}name: '([^']*)',[\\s\\S]*?creases: \\[\\n([\\s\\S]*?)\\n {2}\\],`).exec(rules3);
  if (!found) throw new Error(`03-rules.pathogen no longer has the table ${which}`);
  return { name: found[1], creases: [...found[2].matchAll(/\{ toward: (\d+), kind: '(\w+)' \}/g)].map((one) => ({ toward: Number(one[1]), kind: one[2] })) };
};
const anglesOf = (here: Meeting): number[] => here.creases.map((crease, index) => (index + 1 === here.creases.length ? here.creases[0].toward + 360 : here.creases[index + 1].toward) - crease.toward);
const countOf = (here: Meeting, kind: string): number => here.creases.filter((crease) => crease.kind === kind).length;
const centre = meetingOf('centre');
const corner = meetingOf('corner');
const KINDS = 'the kinds of point on the sampler sheet, by the creases that leave one (degrees, 0 right and 90 down the page), and how many of each';
const kindKey = (here: Meeting, turned = 0): string =>
  here.creases
    .map((crease) => ({ toward: (crease.toward + turned) % 360, kind: crease.kind }))
    .sort((a, b) => a.toward - b.toward)
    .map((crease) => `${crease.toward} ${crease.kind}`)
    .join(', ');
const kinds = raw('one-file drawings', '03-rules', KINDS) as Record<string, number>;

// The sheets, as facts.json has them, and the table's rows read here.
const rowsOfTable = [...table.matchAll(/- name: (\w+)\n\s+across: (\S+)\n\s+down: (\S+)\n\s+width: (\S+)/g)].map((found) => ({ name: found[1], across: Number(found[2]), down: Number(found[3]), width: Number(found[4]) }));
const sampler = (key: string): string => fact('sheets', 'sampler', key);
const samplerPieces = (key: string): number => Number(fact('sheets', 'sampler', 'pieces', key));
const namedInMain = /kit\.sheetNamed\(table\.sheets, '(\w+)'\)/.exec(mainProgram)?.[1] ?? '';
const BORDER = Number(/let border = (\d+);/.exec(mainProgram)?.[1]);

// What Origami Simulator made of the command line's file, and the recording.
const RESULTS = join(HERE, 'fold-in-simulator-results.json');
interface Imported {
  warning: string;
  dialogs: string[];
  vertices: number | null;
  faces: number | null;
  mountains: number;
  valleys: number;
  borders: number;
  facets: number;
  others: number;
}
interface Simulated {
  simulator: string;
  file: string;
  imported: Imported;
  stops: { asked: number; shown: string; strain: string }[];
  said: string[];
  recording: { mp4: string; still: string; bytes: number; seconds: number | null } | null;
}
const simulated = JSON.parse(readFileSync(RESULTS, 'utf8')) as Simulated;
const lastStop = simulated.stops[simulated.stops.length - 1];
const redundant = Number(/(\d+) redundant vertices found/.exec(simulated.said.join(' '))?.[1]);

// check-creases-results.json: every sheet from one unit by one to eight by eight.
const worked = (JSON.parse(readFileSync(join(HERE, 'check-creases-results.json'), 'utf8')) as { checks: { name: string; ok: boolean }[] }).checks;
const gridKeys = Object.keys(raw('the grid') as Record<string, string>);
const everySize: string[] = [];
for (let across = 1; across <= 8; across++) for (let down = 1; down <= 8; down++) everySize.push(`${across} by ${down}`);
const sizesNotWorked = everySize.filter((size) => {
  const own = worked.filter((one) => one.name.startsWith(`${size} units, `));
  return ![/all \d+ meeting points inside the sheet pass Maekawa's rule and Kawasaki's, in whole numbers/, /the valley layer holds exactly the description's \d+ valley pieces/, /the mountain layer holds exactly the description's \d+ mountain pieces/].every((what) => own.some((one) => what.test(one.name) && one.ok));
});

// The other posts this one speaks of.
const frontMatter = (file: string, key: string): string => new RegExp(`^${key}: "?(.*?)"?$`, 'm').exec(file)?.[1] ?? '';
const postOf = (slug: string): string => (existsSync(join(BLOG, `${slug}.md`)) ? readFileSync(join(BLOG, `${slug}.md`), 'utf8') : '');
const TITLE = frontMatter(post, 'title');
const SERIES = frontMatter(post, 'series');
const PART = Number(frontMatter(post, 'seriesPart'));
const DATE = frontMatter(post, 'date');
const DESCRIPTION = frontMatter(post, 'description');
// The series so far: every post that names the series in its front matter, by its part.
const seriesPosts = readdirSync(BLOG)
  .filter((name) => name.endsWith('.md'))
  .map((name) => readFileSync(join(BLOG, name), 'utf8'))
  .filter((file) => frontMatter(file, 'series') === SERIES)
  .map((file) => ({ part: Number(frontMatter(file, 'seriesPart')), title: frontMatter(file, 'title'), slug: frontMatter(file, 'slug') }))
  .sort((a, b) => a.part - b.part);
const lastTwo = seriesPosts.filter((one) => one.part === PART - 1 || one.part === PART - 2).map((one) => ({ slug: one.slug, says: /\*\*One unit is a millimetre,\*\* by agreement/.test(postOf(one.slug)) }));
const foldPost = postOf('files-other-tools-write');

// The numbers. Values come from facts.json, the results files or are worked out here from
// the samples; each row has the words of the post that state it. A row with a third entry
// is also checked against something else, named in its first words.
const WORDS: Record<number, string> = { 0: 'none', 2: 'two', 3: 'three', 4: 'four', 6: 'six', 7: 'seven', 8: 'eight', 10: 'ten', 14: 'fourteen', 16: 'sixteen' };
const word = (n: number | string): string => WORDS[Number(n)] ?? String(n);
const capital = (words: string): string => words[0].toUpperCase() + words.slice(1);
const one = (key: string): string => fact('one-file drawings', '01-unit', key);
const two = (key: string): string => fact('one-file drawings', '02-bricks', key);
const three = (which: string, key: string): string => fact('one-file drawings', '03-rules', which, key);
const broken = (which: string, key: string): string => fact(BROKEN, which, key);
const stackedWords = raw(BROKEN, STACKED_CASE, 'check.pathogen says') as string[];
const soundWords = (raw("check.pathogen's words, by row") as Record<string, string[]>).sampler;
const movedLine = unitModule.split('\n').indexOf(MOVED) + 1;
const alt2 = /^!\[(.*)\]\(images\/\S+?-check\.png/m.exec(post)?.[1] ?? '';
const namesInAlt = [...(/The file tree lists (.*?) with a lock beside it/.exec(told)?.[1] ?? '').matchAll(/\b(data|parts|[\w-]+\.(?:yaml|pathogen|json))\b/g)].map((found) => found[1]);
const handOff = /So the hand-off is three steps:\n\n((?:\d+\. [\s\S]*?\n)+)\n!\[/.exec(body)?.[1] ?? '';

const STATED: [string, RegExp, boolean?][] = [
  [
    `facts.json, the first sample: a unit is ${one('creases in a unit')} creases, ${one('valley creases in a unit')} valley and ${one('mountain creases in a unit')} mountain; its drawing says so and holds as many strokes`,
    says(`The program counts each piece as a crease, so that is ${word(one('creases in a unit'))}, and the drawing says so: ${word(one('valley creases in a unit'))} valley and ${word(one('mountain creases in a unit'))} mountain.`),
    textsOf(unitDrawing).includes(`valley fold: ${one('valley creases in a unit')} creases`) &&
      textsOf(unitDrawing).includes(`mountain fold: ${one('mountain creases in a unit')} creases`) &&
      unitValleys.length === Number(one('valley creases in a unit')) &&
      unitMountains.length === Number(one('mountain creases in a unit')) &&
      unitValleys.length + unitMountains.length === Number(one('creases in a unit')),
  ],
  [`the first sample’s step is ${STEP1}, and its grid’s 0, 0 is at ${AT1.join(', ')} of the drawing`, says(`\`step\` is how long a step of the grid is in the drawing, ${STEP1} here, and \`at\` is where the grid's 0, 0 goes`), STEP1 === 80 && unit1.split("\n  lines(creases, '").length === 3 && /The program calls `lines` once in each \[layer\]/.test(told) && unit1.indexOf('fn ofKind(') < unit1.indexOf('fn lines(')],
  [
    `facts.json, the second sample: ${two('units')} units on a sheet ${bricksCall[0]} units wide and ${bricksCall[1]} rows tall (the sample calls bricks(${bricksCall.join(', ')}) on a sheet ${/wide: (\d+),/.exec(bricks2)?.[1]} steps by ${/high: (\d+),/.exec(bricks2)?.[1]})`,
    says(`${capital(word(two('units')))} units on a sheet ${word(bricksCall[0])} units wide and ${word(bricksCall[1])} rows tall.`),
    Number(/wide: (\d+),/.exec(bricks2)?.[1]) === bricksCall[0] * 2 && Number(/high: (\d+),/.exec(bricks2)?.[1]) === bricksCall[1] * 2 && Number(two('units')) === bricksCall[0] * bricksCall[1] + Math.floor(bricksCall[1] / 2),
  ],
  [
    `facts.json, the second sample: ${two('units')} units bring ${two('creases the units bring')} creases, ${two('creases left when joined')} are left, ${two('of them, hanging off the sheet')} hang off and ${two('of them, the edge')} are the edge; the drawing’s two lines of text say so and its layers hold as many strokes`,
    says(`${word(two('units'))} units bring ${two('creases the units bring')} creases, ${two('creases left when joined')} are left when they are joined, ${two('of them, hanging off the sheet')} of those hang off the sheet and ${two('of them, the edge')} are its edge`),
    same(textsOf(bricksDrawing), [`${two('units')} units bring ${two('creases the units bring')} creases. Joined, ${two('creases left when joined')} are left.`, `${two('of them, hanging off the sheet')} hang off the sheet, and ${two('of them, the edge')} are its edge.`]) &&
      same(bricksCounts, { off: Number(two('of them, hanging off the sheet')), edge: Number(two('of them, the edge')), valley: Number(two('of them, valley folds on the sheet')), mountain: Number(two('of them, mountain folds on the sheet')) }) &&
      Object.values(bricksCounts).reduce((sum, n) => sum + n, 0) === Number(two('creases left when joined')) &&
      Number(two('units')) * Number(one('creases in a unit')) === Number(two('creases the units bring')) &&
      Number(two('creases the units bring')) - Number(two('pieces two units both bring')) === Number(two('creases left when joined')),
  ],
  [
    `the second sample’s dropped creases are dotted and grey (${attrOf(bricksDrawing, 'off', 'stroke')}, dashes ${attrOf(bricksDrawing, 'off', 'stroke-dasharray')}) and its edge black (${attrOf(bricksDrawing, 'edge', 'stroke')})`,
    says("those creases are dotted grey, and are dropped. A side that lies along the paper's border becomes its edge, in black."),
    hue(attrOf(bricksDrawing, 'off', 'stroke')) === 'grey' && Number(attrOf(bricksDrawing, 'off', 'stroke-dasharray').split(' ')[0]) <= 2 && attrOf(bricksDrawing, 'edge', 'stroke') === '#000000' && bricks2.includes("kept.push(crease(start, end, 'off'));") && !kit.includes("'off'") && /In this sample the dropped ones are kept, as the kind `'off'`/.test(told),
  ],
  [
    'bricks: a row’s number divided by two leaves 0, 1, 0, and a moved row starts one step to the left and holds one more unit (the sample’s own arithmetic)',
    /0 for the first row, 1 for the second, 0 again for the third\. A moved row starts one step to the left and holds one more unit/,
    same([0 % 2, 1 % 2, 2 % 2], [0, 1, 0]) && bricks2.includes('    for (column in 0..across - 1 + moved) {') && bricks2.includes('      units.push(unit(Point(column * 2 + 1 - moved, row * 2 + 1)));'),
  ],
  [
    `facts.json, the third sample: at a unit’s centre ${three('its centre', 'mountains')} mountain and ${three('its centre', 'valleys')} valley folds meet, at a corner ${three('its corner', 'mountains')} and ${three('its corner', 'valleys')}; the sample’s two tables and its drawing’s words say the same`,
    says(`At a unit's centre, ${word(three('its centre', 'mountains'))} mountain folds and ${word(three('its centre', 'valleys'))} valley folds meet. At a corner, where units meet, ${word(three('its corner', 'mountains'))} mountain folds and ${word(three('its corner', 'valleys'))} valley folds. Either way the two kinds are two apart`),
    same([countOf(centre, 'mountain'), countOf(centre, 'valley'), countOf(corner, 'mountain'), countOf(corner, 'valley')].map(String), [three('its centre', 'mountains'), three('its centre', 'valleys'), three('its corner', 'mountains'), three('its corner', 'valleys')]) &&
      textsOf(rulesDrawing).includes(`${countOf(centre, 'mountain')} mountain, ${countOf(centre, 'valley')} valley: 2 apart`) &&
      textsOf(rulesDrawing).includes(`${countOf(corner, 'mountain')} mountain, ${countOf(corner, 'valley')} valley: 2 apart`),
  ],
  [
    `facts.json: round a unit’s centre the angles go ${three('its centre', 'the angles round it')}, and every other one is ${three('its centre', 'every other one')}`,
    says(`At a unit's centre the angles go ${three('its centre', 'the angles round it')}, and every other one is ${three('its centre', 'every other one').split(' = ')[0]}.`),
    anglesOf(centre).join(', ') === three('its centre', 'the angles round it') && textsOf(rulesDrawing).includes(three('its centre', 'every other one')),
  ],
  [
    `facts.json: round a corner the angles go ${three('its corner', 'the angles round it')}, and every other one is ${three('its corner', 'every other one')}`,
    says(`The angles go ${three('its corner', 'the angles round it')}, and every other one is ${three('its corner', 'every other one').split(' = ')[0]}.`),
    anglesOf(corner).join(', ') === three('its corner', 'the angles round it') && textsOf(rulesDrawing).includes(three('its corner', 'every other one')),
  ],
  [
    `facts.json: at both points every other angle adds up to 180 and so do the ones between; the sample shades the one set yellow (${attrOf(rulesDrawing, 'odd', 'fill')}) and the other blue (${attrOf(rulesDrawing, 'even', 'fill')})`,
    /the yellow angles add up to 180 degrees, as the blue ones do/,
    ['its centre', 'its corner'].every((which) => three(which, 'every other one').endsWith('= 180') && three(which, 'the ones between').endsWith('= 180')) && hue(attrOf(rulesDrawing, 'odd', 'fill')) === 'yellow' && hue(attrOf(rulesDrawing, 'even', 'fill')) === 'blue',
  ],
  [
    `facts.json: the sampler’s points are of three sorts by their creases’ directions: the centre (${kinds[kindKey(centre)]}), the corner drawn (${kinds[kindKey(corner)]}) and the same corner turned half round (${kinds[kindKey(corner, 180)]})`,
    /A waterbomb sheet has only these two kinds of point\./,
    Object.keys(kinds).length === 3 &&
      [kindKey(centre), kindKey(corner), kindKey(corner, 180)].every((key) => key in kinds) &&
      String(kinds[kindKey(centre)]) === fact('one-file drawings', '03-rules', 'points like its centre on the sampler sheet') &&
      String(kinds[kindKey(corner)]) === fact('one-file drawings', '03-rules', 'points like its corner on the sampler sheet') &&
      Object.values(kinds).reduce((sum, n) => sum + n, 0) === Number(sampler('points checked')),
  ],
  [
    `the corner drawn has valley folds toward 225 and 315 (up the page: two units above it) and a mountain fold toward 90 (down: one unit below, whose fold through the centre comes up to it); ${kinds[kindKey(corner)]} of the sampler’s ${kinds[kindKey(corner)] + kinds[kindKey(corner, 180)]} corners are this one and ${kinds[kindKey(corner, 180)]} are it upside down`,
    /At a corner three units meet\. The one drawn here has two above it, side by side, and one below, whose mountain fold comes straight up to it; about half the corners of a sheet are this one upside down\./,
    same(corner.creases.filter((crease) => crease.kind === 'valley').map((crease) => crease.toward), [225, 315]) && corner.creases.some((crease) => crease.toward === 90 && crease.kind === 'mountain') && Math.abs(kinds[kindKey(corner)] - kinds[kindKey(corner, 180)]) <= 2,
  ],
  [
    `facts.json: the sampler is ${sampler('steps wide')} steps of ${sampler('step')}, on paper ${sampler('width')} by ${sampler('height')}; the table’s rows are facts.json’s`,
    says(`For \`sampler\` that is ${sampler('steps wide')} steps of ${sampler('step')}, on paper ${sampler('width')} square.`),
    sampler('width') === sampler('height') && same(rowsOfTable, raw('the table')) && Number(sampler('steps wide')) === Number(sampler('across')) * 2 && Number(sampler('step')) * Number(sampler('steps wide')) === Number(sampler('width')),
  ],
  [
    `the fourth embed’s caption: the sampler is ${sampler('across')} units across and ${sampler('down')} rows, on paper ${sampler('width')} square; main.pathogen names ${namedInMain}, and check.pathogen is the second program`,
    says(`The sampler: ${word(sampler('across'))} units across and ${word(sampler('down'))} rows, on paper ${sampler('width')} square. The files are in the panel's menu, and check.pathogen is the second program`),
    namedInMain === 'sampler' && PROGRAMS[1] === CHECK,
  ],
  [
    `main.pathogen’s border is ${BORDER}: the sheet’s corner is ${BORDER} in from the page’s, and the page is ${fact('sheets', 'sampler', 'page')} (facts.json)`,
    says(`\`at\` is the sheet's top left corner, ${BORDER} in from the page's.`),
    attrOf(mainDrawing, 'paper', 'd').startsWith(`M ${BORDER} ${BORDER} `) && mainDrawing.includes(`viewBox="0 0 ${fact('sheets', 'sampler', 'page').split(' by ').join(' ')}"`),
  ],
  [
    `the drawing main.pathogen compiles to is three layers, paper, valley and mountain, each a path in its kit colour, with ${samplerPieces('valley')} valley and ${samplerPieces('mountain')} mountain strokes (facts.json’s pieces)`,
    /Then it draws: the paper first, then a layer for each kind of fold, each given its look by the kit\./,
    same(elementsOf(mainDrawing), ['path paper', 'path valley', 'path mountain']) &&
      same(Object.fromEntries(LAYERS.map((layer) => [layer, attrOf(mainDrawing, layer, 'stroke')])), STROKES) &&
      strokesOf(attrOf(mainDrawing, 'valley', 'd')).length === samplerPieces('valley') &&
      strokesOf(attrOf(mainDrawing, 'mountain', 'd')).length === samplerPieces('mountain'),
  ],
  [
    `"a sheet four units by four": the sampler is ${sampler('across')} across by ${sampler('down')} down (the kit lays 18 units to cover it, two rows with one hanging half off at each end), and its folds are ${samplerPieces('valley') + samplerPieces('mountain')} pieces`,
    /A sheet four units by four is well over a hundred creases/,
    Number(sampler('across')) * Number(sampler('down')) === 16 && samplerPieces('valley') + samplerPieces('mountain') > 100,
  ],
  [
    `facts.json: with the kit as it is ${sampler('points checked')} points are checked on the sampler and none fails; check.pathogen’s drawing holds ${piecesOf(attrOf(checkDrawing, 'passes', 'd'))} dots, in green, and no ring, and its words are facts.json’s`,
    says(`With the kit as it is, the sheet is ${sampler('points checked')} green dots.`),
    piecesOf(attrOf(checkDrawing, 'passes', 'd')) === Number(sampler('points checked')) &&
      attrOf(checkDrawing, 'fails', 'd') === '' &&
      hue(attrOf(checkDrawing, 'passes', 'fill')) === 'green' &&
      hue(attrOf(checkDrawing, 'fails', 'stroke')) === 'orange' &&
      /a green dot where both rules pass, an orange ring where one\s+doesn't/.test(told) &&
      same(textsOf(checkDrawing), soundWords) &&
      same(textsOf(checkDrawing), [`${sampler('points checked')} points inside the sheet.`, '0 of them break a rule.']),
  ],
  [
    `facts.json, the spine a valley fold: the first point that fails is ${broken(SPINE_CASE, "the first point that fails, in the kit's order")}, with ${broken(SPINE_CASE, 'mountain folds there')} mountain and ${broken(SPINE_CASE, 'valley folds there')} valley folds, every other angle still ${broken(SPINE_CASE, 'every other angle adds up to')}; bricks lays its first unit at 1, 1`,
    says(`The point ${broken(SPINE_CASE, "the first point that fails, in the kit's order")} is the first unit's centre, where ${word(broken(SPINE_CASE, 'valley folds there'))} valley folds now meet. ${capital(word(broken(SPINE_CASE, 'valley folds there')))} and ${word(broken(SPINE_CASE, 'mountain folds there'))} are ${word(Number(broken(SPINE_CASE, 'valley folds there')) - Number(broken(SPINE_CASE, 'mountain folds there')))} apart, so Maekawa's rule is broken. The angles haven't changed, and Kawasaki's still holds there.`),
    broken(SPINE_CASE, 'which rule it breaks').startsWith("Maekawa's") && broken(SPINE_CASE, 'every other angle adds up to') === '180' && broken(SPINE_CASE, 'of them, on the angles only') === '0' && broken(SPINE_CASE, 'of them, on both') === '0' && QUOTED !== null && QUOTED.message.includes(`the point ${broken(SPINE_CASE, "the first point that fails, in the kit's order")} can't fold flat: ${broken(SPINE_CASE, 'mountain folds there')} mountain and ${broken(SPINE_CASE, 'valley folds there')} valley folds meet there`),
  ],
  [
    `facts.json, the units stacked in columns: at ${broken(STACKED_CASE, "the first point that fails, in the kit's order")}, ${broken(STACKED_CASE, 'mountain folds there')} mountain and ${broken(STACKED_CASE, 'valley folds there')} valley folds`,
    says(`At ${broken(STACKED_CASE, "the first point that fails, in the kit's order")} four units' corners meet, with ${word(broken(STACKED_CASE, 'mountain folds there'))} mountain folds and ${word(broken(STACKED_CASE, 'valley folds there'))} valley folds, which are ${word(Math.abs(Number(broken(STACKED_CASE, 'mountain folds there')) - Number(broken(STACKED_CASE, 'valley folds there'))))} apart.`),
    broken(STACKED_CASE, 'which rule it breaks').startsWith("Maekawa's"),
  ],
  [
    `facts.json, stacked: check.pathogen’s four lines of text (${stackedWords.join(' ')}), which the second screenshot’s alt text quotes; ${broken(STACKED_CASE, 'points checked')} points, ${broken(STACKED_CASE, 'points that fail')} failing`,
    says(`"${broken(STACKED_CASE, 'points checked')} points inside the sheet. ${broken(STACKED_CASE, 'points that fail')} of them break a rule. At ${broken(STACKED_CASE, "the first point that fails, in the kit's order")}: ${broken(STACKED_CASE, 'mountain folds there')} mountain and ${broken(STACKED_CASE, 'valley folds there')} valley folds; every other angle adds up to ${broken(STACKED_CASE, 'every other angle adds up to')}°."`),
    alt2.includes(`"${stackedWords.join(' ')}"`),
  ],
  [
    `stacked: ${Number(broken(STACKED_CASE, 'points checked')) - Number(broken(STACKED_CASE, 'points that fail'))} points pass, one for each of the ${Number(sampler('across')) * Number(sampler('down'))} units; the ${broken(STACKED_CASE, 'points that fail')} that fail are ${Number(sampler('down')) - 1} lines between rows of ${Number(sampler('steps wide')) - 1} points`,
    /A small green dot sits on each of the sixteen units' centres\. An orange ring sits on every point along the three lines between rows, seven to a line\./,
    Number(broken(STACKED_CASE, 'points checked')) - Number(broken(STACKED_CASE, 'points that fail')) === Number(sampler('across')) * Number(sampler('down')) &&
      Number(broken(STACKED_CASE, 'points that fail')) === (Number(sampler('down')) - 1) * (Number(sampler('steps wide')) - 1) &&
      Number(sampler('down')) - 1 === 3 &&
      Number(sampler('steps wide')) - 1 === 7 &&
      /Every unit is right: each centre has its dot\. Every point between two rows has a ring\./.test(told),
  ],
  [`the line \`${MOVED.trim()}\` is line ${movedLine} of ${UNIT}, and stays so when it is changed`, says(`its line ${movedLine}, "let moved = 0;", highlighted in the bricks function`)],
  [
    `the file tree in the first screenshot’s alt text lists the sample’s files as a tree orders them: ${TREE.join(', ')}`,
    /The file tree lists a data folder with sheets\.yaml, a parts folder with creases\.pathogen and waterbomb\.pathogen, then check\.pathogen, main\.pathogen and last pathogen\.json with a lock beside it\./,
    same(namesInAlt, TREE.map((path) => path.split('/').pop())),
  ],
  [
    `facts.json: both mistakes of the walk break Maekawa’s rule alone (spine: ${broken(SPINE_CASE, 'of them, on the count only')} of ${broken(SPINE_CASE, 'points that fail')} on the count only; stacked: ${broken(STACKED_CASE, 'of them, on the count only')} of ${broken(STACKED_CASE, 'points that fail')})`,
    /Both mistakes above break Maekawa's rule and leave the angles alone\./,
    [SPINE_CASE, STACKED_CASE].every((which) => broken(which, 'of them, on the count only') === broken(which, 'points that fail') && broken(which, 'every other angle adds up to') === '180'),
  ],
  [
    'the table’s other row, band: 8 across, 4 down, 240 wide',
    /`across: 8` and `down: 4` on paper 240 wide is the `band` row/,
    same(rowsOfTable.find((row) => row.name === 'band'), { name: 'band', across: 8, down: 4, width: 240 }),
  ],
  [
    `fold-in-simulator-results.json: the simulator read ${simulated.imported.valleys} valley folds, as many as the program drew (facts.json: ${samplerPieces('valley')}), and ${simulated.imported.mountains} mountain folds for the program’s ${samplerPieces('mountain')}; it reported ${redundant} redundant vertices, which is the difference`,
    says(`It read all ${simulated.imported.valleys} valley folds. It counts fewer mountain folds than the program drew, ${simulated.imported.mountains} for ${samplerPieces('mountain')}, because it joins pieces that run straight on.`),
    simulated.imported.valleys === samplerPieces('valley') && samplerPieces('mountain') - simulated.imported.mountains === redundant && simulated.imported.warning === '' && simulated.imported.others === 0 && /the simulator joins pieces that run straight on/.test(sources.replace(/\s+/g, ' ')),
  ],
  [
    `fold-in-simulator-results.json: the slider’s last stop was ${lastStop.asked} percent, and the page showed ${lastStop.shown}`,
    says(`here as far as ${lastStop.asked} percent`),
    lastStop.shown === String(lastStop.asked) && says(`at ${lastStop.asked} percent lies gathered almost flat`).test(told),
  ],
  [
    `check-creases-results.json: for each of the 64 sheets from 1 by 1 to 8 by 8 units, the compiled layers hold exactly the pieces worked out the second way and every meeting point passes both rules in whole numbers; all ${worked.length} of its checks pass; facts.json’s grid has the same 64 sheets`,
    /for every sheet from one unit by one to eight by eight, the pattern the kit builds is the pattern worked out a second way, and every point passes both rules by whole-number arithmetic/,
    sizesNotWorked.length === 0 && worked.every((entry) => entry.ok) && same([...gridKeys].sort(), [...everySize].sort()),
  ],
  [`the two posts before this one (${lastTwo.map((entry) => entry.slug).join(', ')}) each say one unit is a millimetre, by agreement`, /A length of 1 in a drawing is a millimetre,\*\* by agreement, as in the last two posts/, lastTwo.length === 2 && lastTwo.every((entry) => entry.says)],
  [
    `files-other-tools-write is part ${frontMatter(foldPost, 'seriesPart')} of "${frontMatter(foldPost, 'series')}", another series, and reads a .fold file`,
    /\[Part 4 of the first series\]\(\/blog\/files-other-tools-write\) read one/,
    frontMatter(foldPost, 'seriesPart') === '4' && frontMatter(foldPost, 'series') !== SERIES && /\.fold\b/.test(foldPost),
  ],
  ['the hand-off is three numbered steps', /So the hand-off is three steps:/, handOff.split('\n').filter((line) => /^\d+\. /.test(line)).length === 3],
];
/** Where the post has a value, with the words around it: for a row that fails. */
const around = (value: string): string[] => [...told.matchAll(new RegExp(`.{0,40}(?<![\\d.])${plain(value)}(?![\\d]|\\.\\d).{0,40}`, 'g'))].map((found) => found[0]).slice(0, 6);
for (const [what, words, also] of STATED) {
  check(`${what}; the post says so (${String(words)})`, words.test(told) && also !== false, {
    postMustMatch: String(words),
    inThePost: words.test(told),
    theOtherCheck: also ?? '(none)',
    whereThePostHasItsFirstNumber: around(/\d+(?:\.\d+)?/.exec(String(words).replace(/\\\./g, '.'))?.[0] ?? '(no number)'),
  });
}

// What the post says other pages say: b7/sources.md is the record of what each page said
// when it was read. This doesn't open the pages again.
const FROM_PAGES: [string, RegExp, RegExp][] = [
  ['a tessellation is given as its crease pattern (Verrill)', /it is \[given as its crease pattern\]\(/, /origami tessellations are typically defined by a crease pattern/],
  ['a valley fold (Wikipedia)', /the paper is \[folded in front of itself\]\(/, /The paper is folded in front of itself\./],
  ['a mountain fold (Wikipedia)', /At a \*\*mountain fold\*\* it is folded behind itself/, /The paper is folded behind itself/],
  ['ORIPA', /is a drawing program made for crease patterns, and works out the folded shape from one/, /ORIPA is a drawing software dedicated to designing the crease patterns of origami.*calculation of the folded shape from the pattern/],
  ['Tess', /makes crease patterns for tessellations/, /Tess is a computer program that can make crease patterns for origami tessellations/],
  ['Rabbit Ear', /is a JavaScript library for modelling origami/, /This is a Javascript library for modeling origami/],
  ['Origami Simulator: open source, by Amanda Ghassaei', /it is open source, and Amanda Ghassaei wrote it/, /built by Amanda Ghassaei; MIT licence/],
  ['Origami Simulator folds every crease at once', /simulates how any crease pattern will fold, by trying to fold every crease at once/, /simulate how any origami crease pattern will fold.*fold every crease simultaneously/],
  ['Origami Simulator reads a pattern from an SVG file', /It reads a crease pattern from an SVG file/, /Upload your own crease patterns in SVG or FOLD formats/],
  ['Origami Simulator ignores dashes', /The simulator tells the kinds apart by colour and ignores the dashes/, /Dashes are set to none on import/],
  ['Origami Simulator’s page mentions no check of the rules', /The simulator's page mentions no check of the two rules/, /No mention of Maekawa, Kawasaki or any flat-foldability check/],
  ['Origami Simulator can save FOLD', /the simulator's File menu can save it as FOLD from there/, /Save Simulation as FOLD/],
  ['the pattern is a corrugation (Verrill)', /calls this pattern a \*\*corrugation\*\*/, /The waterbomb tessellation is a corrugation/],
  ['ubiquitous, and credited to Resch (Verrill)', /calls ubiquitous and credits to R\. D\. Resch/, /The ubiquitous waterbomb tessellation, Figure 1, conceived by Resch/],
  ['the paper draws the other side of the sheet', /The unit below is that paper's first figure, seen from the other side of the sheet/, /Her mountains are our valleys/],
  ['valley folds down both diagonals (Wikipedia)', /\[valley folds down both diagonals\]\(/, /two perpendicular valley folds down the diagonals of the square/],
  ['the lines of the Yoshizawa–Randlett system', /Dashes for a valley, and dashes with dots for a mountain, are the lines of \[the Yoshizawa–Randlett system\]/, /A dashed line shows a valley fold\..*A dashed and dotted line shows a mountain fold\./],
  ['the system origami diagrams are drawn in', /the system origami diagrams are drawn in/, /diagramming system used to describe the folds of origami models/],
  ['Maekawa’s theorem', /the mountain folds and the valley folds at the point differ in number by two/, /the numbers of valley and mountain folds always differ by two/],
  ['Maekawa: an even number of creases', /the number of creases at a point is even/, /the total number of folds at each vertex must be an even number/],
  ['named for Jun Maekawa', /It is named for Jun Maekawa/, /named after Jun Maekawa/],
  ['Kawasaki’s theorem', /go round the point and add up every other angle between creases, and you get 180 degrees/, /the sum of the angles in either of the two subsets is exactly 180 degrees/],
  ['Kawasaki’s names', /It is named for Toshikazu Kawasaki, and also called the Kawasaki–Justin theorem/, /named for Toshikazu Kawasaki.*Kawasaki–Justin theorem/],
  ['Maekawa’s rule doesn’t settle one point', /Maekawa's rule \[doesn't settle that by itself\]\(/, /does not completely characterize/],
  ['deciding a whole pattern is hard', /\[deciding that for a whole pattern\]\([^)]*\) is one of the problems computer scientists class as hard/, /NP-complete/],
  ['necessary, and not enough', /The rules are necessary, and not enough/, /necessary rather than sufficient/],
  ['FOLD is a file format for origami models', /is a file format for origami models/, /is a file format \(with extension \.fold\) for describing origami models/],
  ['FOLD’s three keys', /the coordinates of each point, the two points of each crease, and a letter for each crease's kind/, /`vertices_coords`.*`edges_vertices`.*`edges_assignment`/],
];
const fromPages = FROM_PAGES.map(([what, inPost, inSources]) => ({ what, inThePost: inPost.test(told), inSourcesMd: inSources.test(sources) }));
check(`each thing the post says another page says is in b7/sources.md as that page’s (${FROM_PAGES.length} of them)`, fromPages.every((entry) => entry.inThePost && entry.inSourcesMd), fromPages.filter((entry) => !entry.inThePost || !entry.inSourcesMd));

// Every number in the post's prose and captions that is in none of these: facts.json, the
// results files, a sample's file, what quoted-messages.ts prints, or a row above. A number
// is looked for by its digits, so a small one can be found by chance.
const prose = body
  .replace(/^ *```[\s\S]*?^ *```$/gm, '')
  // An embed's caption and an image's alt text are prose; an address is not.
  .replace(/<mini-workspace src="[^"]*"/g, '<mini-workspace')
  .replace(/\]\([^)]*\)/g, ']')
  .replace(/^> \d+\. /gm, '> ')
  .replace(/^ *\d+\. /gm, '')
  .replace(/\s+/g, ' ');
const NUMBER = /(?<![\w#.]|[a-z]-)\d+(?:\.\d+)?(?![\w]|\.\d)/g;
const digits = (words: string): string[] => [...words.matchAll(NUMBER)].map((found) => found[0]);
const known = new Set([...digits(JSON.stringify(facts)), ...digits(JSON.stringify(simulated)), ...digits(Object.values(sampleFiles).join('\n')), ...digits(messages), ...STATED.flatMap(([what]) => digits(what))]);
const strangers = [...prose.matchAll(NUMBER)]
  .filter((found) => !known.has(found[0]))
  .map((found) => `${found[0]}: "…${prose.slice(Math.max(0, found.index - 45), found.index + found[0].length + 30).trim()}…"`);
note('numbers in the post’s prose that are in neither facts.json, the simulator’s results, a sample, quoted-messages.ts’ output nor the rows above', strangers);

// The screenshots and the recording, as files.
const IMAGES = join(BLOG, 'images');
const sizeOf = (path: string): string => {
  if (!existsSync(path)) return '(no such file)';
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
const pictures = [...post.matchAll(/^!\[(.*)\]\(images\/(\S+?\.png)(?: "([^"]*)")?\)$/gm)].map((found) => ({ alt: found[1], file: found[2], caption: found[3] ?? '' }));
const recordings = [...post.matchAll(/^!\[(.*)\]\(images\/(\S+?\.mp4)(?: "([^"]*)")?\)$/gm)].map((found) => ({ alt: found[1], file: found[2], caption: found[3] ?? '' }));
const RECORDING = recordings[0] ?? { alt: '(the post has no recording)', file: `${SLUG}-fold.mp4`, caption: '' };
const STILL = RECORDING.file.replace(/\.mp4$/, '.png');
const shotSizes = SHOTS.map((name) => ({ name, light: sizeOf(join(IMAGES, `${SLUG}-${name}.png`)), dark: sizeOf(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check(
  `the post shows two screenshots (${SHOTS.join(', ')}), each with alt text and a caption, and each has a dark version beside it of the same pixel size`,
  same(
    pictures.map((picture) => picture.file),
    SHOTS.map((name) => `${SLUG}-${name}.png`),
  ) &&
    pictures.every((picture) => picture.alt.trim().length > 40 && picture.caption.length > 20) &&
    shotSizes.every((shot) => /^\d+x\d+$/.test(shot.light) && shot.light === shot.dark),
  { pictures: pictures.map((picture) => picture.file), shotSizes },
);
// A light screenshot in the dark file's place shows as a white box on a dark page: each
// dark version is the darker of its pair, by the mean of every pixel's brightness.
const brightness = (path: string): number => {
  if (!existsSync(path)) return -1;
  const png = PNG.sync.read(readFileSync(path));
  let sum = 0;
  for (let at = 0; at < png.data.length; at += 4) sum += 0.2126 * png.data[at] + 0.7152 * png.data[at + 1] + 0.0722 * png.data[at + 2];
  return Math.round(sum / (png.data.length / 4));
};
const shades = SHOTS.map((name) => ({ name, light: brightness(join(IMAGES, `${SLUG}-${name}.png`)), dark: brightness(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check('each screenshot’s light version is a light picture and its dark version a dark one (mean brightness, of 255)', shades.every((shade) => shade.light > 170 && shade.dark >= 0 && shade.dark < 90), shades);
const mp4Path = join(IMAGES, RECORDING.file);
const mp4 = existsSync(mp4Path) ? readFileSync(mp4Path) : Buffer.alloc(0);
const STILL_SIZE = sizeOf(join(IMAGES, STILL));
check(
  `the post shows one recording, ${RECORDING.file}, with alt text and a caption that names the tool and its author; the file is an MP4 of at most 6 MB with a still beside it, ${STILL} (${STILL_SIZE}), and is the recording fold-in-simulator-results.json describes (${simulated.recording?.bytes} bytes, ${simulated.recording?.seconds} s)`,
  recordings.length === 1 &&
    RECORDING.alt.length > 100 &&
    /Origami Simulator, by Amanda Ghassaei/.test(RECORDING.caption) &&
    mp4.length > 12 &&
    mp4.subarray(4, 8).toString('latin1') === 'ftyp' &&
    mp4.length <= 6 * 1024 * 1024 &&
    /^\d+x\d+$/.test(STILL_SIZE) &&
    simulated.recording !== null &&
    simulated.recording.mp4 === `website/blog/images/${RECORDING.file}` &&
    simulated.recording.still === `website/blog/images/${STILL}` &&
    simulated.recording.bytes === mp4.length &&
    !existsSync(join(IMAGES, RECORDING.file.replace(/\.mp4$/, '.dark.png'))),
  { recordings: recordings.map((entry) => entry.file), bytes: mp4.length, STILL_SIZE, inTheResults: simulated.recording },
);
// The site serves the images as they are in website/blog/images now, byte for byte: a set
// taken again after the site was built shows here as stale until the site is rebuilt.
const SERVED = [...SHOTS.flatMap((name) => [`${SLUG}-${name}.png`, `${SLUG}-${name}.dark.png`]), RECORDING.file, STILL];
const servedShots = await Promise.all(
  SERVED.map(async (name) => {
    const onDisk = existsSync(join(IMAGES, name)) ? readFileSync(join(IMAGES, name)) : Buffer.alloc(0);
    try {
      const res = await fetch(`${APP}/blog/images/${name}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      return { name, status: res.status, type: res.headers.get('content-type'), served: bytes.length, onDisk: onDisk.length, same: res.status === 200 && onDisk.length > 0 && bytes.equals(onDisk) };
    } catch (error) {
      return { name, status: String(error), type: null, served: 0, onDisk: onDisk.length, same: false };
    }
  }),
);
check(
  'the site serves each of the four screenshot files, the recording and its still as they are in website/blog/images, byte for byte, the recording as video/mp4 (a failure here alone means the site was built before they were last taken)',
  servedShots.every((shot) => shot.same) && servedShots.find((shot) => shot.name === RECORDING.file)?.type === 'video/mp4',
  servedShots.filter((shot) => !shot.same || shot.name === RECORDING.file),
);

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();
  // A shadow root's words, without its style sheet.
  window.__words = (root) => root ? [...root.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.textContent).join(' ').replace(/\\s+/g, ' ').trim() : '';
  window.__box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };`;
// Everything run in a page is passed as text: tsx wraps a named function in a helper the
// page doesn't have.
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
    `const el = ${src}; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
    ms,
  );
  if (!rect) return false;
  await page.mouse.click(rect.x, rect.y);
  return true;
}

/**
 * The whole page as one PNG. This post is taller than the browser draws in one screenshot
 * (16,384 pixels, past which a full-page screenshot is blank), so it is shot in pieces from
 * the top down and the pieces are put together.
 */
async function shootWhole(page: Page, path: string): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await pause(400);
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight, scale: window.devicePixelRatio }));
  const step = Math.floor(8000 / size.scale);
  const whole = new PNG({ width: Math.round(size.width * size.scale), height: Math.round(size.height * size.scale) });
  for (let top = 0; top < size.height; top += step) {
    // The page is brought to each piece before it is shot: a picture far out of sight is
    // otherwise shot as an empty box (the phone's first screenshot was).
    for (let at = top; at < Math.min(top + step, size.height); at += 700) {
      await page.evaluate(`window.scrollTo(0, ${at})`);
      await pause(120);
    }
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
  codeOpen: boolean;
  /** The file the embed's code panel holds open as the page comes. */
  open: string | null;
  files: string[];
  layers: string[];
  paths: string;
  pathsOnDisk: string;
  /** Whether the code panel's text can be typed into, as the page says of it. */
  editable: string | null;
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
         codeOpen: mw.hasAttribute('code-open'),
         open: viewer?.open ?? null,
         files: files.map((f) => f.path),
         layers: shown ? [...new Set(JSON.parse(shown).layers)] : [], paths: lengths(shown), pathsOnDisk: lengths(onDisk),
         editable: __deep('.cm-content', viewer?.shadowRoot ?? mw.shadowRoot)?.getAttribute('contenteditable') ?? null });
       sources.push(files.map((f) => ({ path: f.path, text: f.text ?? '' })));
       at++;
     }
     return { seen, sources };`,
  );

interface Picked {
  error?: string;
  open: string | null;
  asOnDisk: boolean;
  texts: string[];
  /** The panel's label: the file shown, and how many files. */
  label: string;
  count: string;
  rows: string[];
}
/**
 * A file opened in an embed's file list, as a reader does it: the file's name clicked for
 * the list, the file clicked. Then whether the embed's preview holds a drawing on disk.
 */
const pick = (page: Page, nth: number, path: string, disk: string): Promise<Picked> =>
  ev(
    page,
    `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
     const frame = ${FRAME};
     const print = ${PRINT};
     const mw = document.querySelectorAll('mini-workspace')[${nth}];
     const none = { open: null, asOnDisk: false, texts: [], label: '', count: '', rows: [] };
     if (!mw) return { ...none, error: 'the page has no such embed' };
     mw.scrollIntoView({ block: 'center' });
     const root = mw.shadowRoot;
     if (!mw.hasAttribute('code-open')) return { ...none, error: 'the embed came with its code shut' };
     const files = root.querySelector('source-files');
     const sr = files.shadowRoot;
     // The panel's label, read before anything in it is clicked: the file shown and the count.
     const menu = sr.querySelector('.menu');
     const label = menu ? __flat(menu.querySelector('.p')) : '(no label: ' + (sr.querySelector('.root')?.className ?? 'no panel') + ')';
     const count = menu ? __flat(menu.querySelector('.count')) : '';
     if (sr.querySelector('.root') && !sr.querySelector('.root').classList.contains('open')) sr.querySelector('.menu')?.click();
     await sleep(350);
     const rows = [...sr.querySelectorAll('[data-path]')].map((r) => r.getAttribute('data-path'));
     const row = sr.querySelector('[data-path="${path}"]');
     if (!row) return { ...none, label, count, rows, error: 'the file list has no ${path}' };
     row.click();
     await sleep(700);
     const want = print(new DOMParser().parseFromString(${JSON.stringify(disk)}, 'image/svg+xml').documentElement);
     let shown = '';
     let asOnDisk = false;
     for (let i = 0; i < 40 && !asOnDisk; i++) {
       const content = frame(mw)?.querySelector('#preview-content');
       shown = content ? print(content) : '';
       asOnDisk = shown !== '' && shown === want;
       if (!asOnDisk) await sleep(150);
     }
     return { open: files.open, asOnDisk, texts: shown ? [...new Set(JSON.parse(shown).texts)] : [], label, count, rows };`,
  );

// The colour behind what an embed draws, measured on a picture of the page: for a text,
// the commonest colour in its box; for a stroked line, the colour just off the line on
// either side, at points along it. A sample drawn straight onto the page has the page's
// colour there, which in the dark theme is dark.
interface Behind {
  /** The embed's own background, taken in its preview's corner, off the drawing. */
  background: number[];
  texts: { words: string; behind: number[]; pale: boolean }[];
  lines: { layer: string; stroke: string; points: number; withPaper: number; onThePage: number; besideThePage: number; ok: boolean }[];
}
interface Geometry {
  frame: number[];
  texts: { words: string; box: number[] }[];
  lines: { layer: string; stroke: string; points: { left: number[]; right: number[] }[] }[];
}
const luminance = (c: number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const PALE = 180;
const POINTS = 24;
async function behind(page: Page, nth: number): Promise<Behind> {
  await ev(page, `document.querySelectorAll('mini-workspace')[${nth}].shadowRoot.querySelector('mini-preview').scrollIntoView({ block: 'center' }); return 1;`);
  await page.mouse.move(4, 4);
  await pause(900);
  const geometry = await ev<Geometry>(
    page,
    `const mw = document.querySelectorAll('mini-workspace')[${nth}];
     const frame = mw.shadowRoot.querySelector('mini-preview').shadowRoot.querySelector('iframe');
     const f = frame.getBoundingClientRect();
     const doc = frame.contentDocument;
     const out = { frame: [f.left, f.top, f.width, f.height], texts: [], lines: [] };
     for (const t of doc.querySelectorAll('#preview-content text')) { const r = t.getBoundingClientRect(); out.texts.push({ words: t.textContent.trim(), box: [f.left + r.left, f.top + r.top, r.width, r.height] }); }
     for (const p of doc.querySelectorAll('#preview-content path')) {
       const style = doc.defaultView.getComputedStyle(p);
       const total = p.getTotalLength();
       if (style.stroke === 'none' || !total) continue;
       const m = p.getScreenCTM(); const width = parseFloat(style.strokeWidth) * m.a;
       const points = [];
       for (let i = 0; i < ${POINTS}; i++) {
         const at = (total * (i + 0.5)) / ${POINTS}; const a = p.getPointAtLength(at); const b = p.getPointAtLength(Math.min(total, at + 0.5));
         const ax = a.x * m.a + m.e, ay = a.y * m.d + m.f, bx = b.x * m.a + m.e, by = b.y * m.d + m.f;
         const len = Math.hypot(bx - ax, by - ay) || 1; const nx = -(by - ay) / len, ny = (bx - ax) / len; const off = width / 2 + 2.5;
         points.push({ left: [f.left + ax + nx * off, f.top + ay + ny * off], right: [f.left + ax - nx * off, f.top + ay - ny * off] });
       }
       out.lines.push({ layer: p.getAttribute('data-layer-name'), stroke: style.stroke, points });
     }
     return out;`,
  );
  const png = PNG.sync.read(Buffer.from(await page.screenshot()));
  const pixel = (x: number, y: number): number[] => {
    const at = (Math.min(png.height - 1, Math.max(0, Math.round(y))) * png.width + Math.min(png.width - 1, Math.max(0, Math.round(x)))) * 4;
    return [png.data[at], png.data[at + 1], png.data[at + 2]];
  };
  const background = pixel(geometry.frame[0] + 4, geometry.frame[1] + 4);
  const dark = luminance(background) < 80;
  const isPage = (c: number[]): boolean => dark && c.every((channel, at) => Math.abs(channel - background[at]) <= 10);
  const paper = (c: number[]): boolean => luminance(c) >= PALE && !isPage(c);
  const texts = geometry.texts.map((one) => {
    const counts = new Map<string, number>();
    for (let x = one.box[0]; x < one.box[0] + one.box[2]; x++) for (let y = one.box[1]; y < one.box[1] + one.box[3]; y++) counts.set(pixel(x, y).join(','), (counts.get(pixel(x, y).join(',')) ?? 0) + 1);
    const commonest = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0].split(',').map(Number) ?? [0, 0, 0];
    return { words: one.words, behind: commonest, pale: paper(commonest) };
  });
  const lines = geometry.lines.map((one) => {
    const sides = one.points.map((point) => [pixel(point.left[0], point.left[1]), pixel(point.right[0], point.right[1])]);
    const withPaper = sides.filter(([left, right]) => paper(left) || paper(right)).length;
    const onThePage = sides.filter(([left, right]) => isPage(left) && isPage(right)).length;
    const besideThePage = sides.filter(([left, right]) => isPage(left) !== isPage(right)).length;
    // Where lines cross, both of a point's sides can fall on other lines' ink, which is
    // neither paper nor page (a third of the finished sheet's valley folds' points do): a
    // line is on paper when no point of it has the page on both sides and at least half
    // have paper beside them.
    return { layer: one.layer, stroke: one.stroke, points: sides.length, withPaper, onThePage, besideThePage, ok: onThePage === 0 && withPaper >= sides.length / 2 };
  });
  return { background, texts, lines };
}
const readable = (seen: Behind): boolean => seen.lines.length > 0 && seen.texts.every((one) => one.pale) && seen.lines.every((one) => one.ok);

// Each text of an embed's drawing that lies under the preview's own zoom controls, as the
// page comes: the controls sit over the foot of the preview.
interface Covered {
  embed: string;
  words: string;
  text: number[];
  controls: number[];
  opacity: string;
}
const covered = (page: Page): Promise<Covered[]> =>
  ev(
    page,
    `const out = []; const names = ${JSON.stringify(EMBEDS.map((embed) => embed.name))}; let at = 0;
     for (const mw of document.querySelectorAll('mini-workspace')) {
       const preview = mw.shadowRoot.querySelector('mini-preview'); preview.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500));
       const pill = preview.shadowRoot.querySelector('pathogen-zoom-pill'); const frame = preview.shadowRoot.querySelector('iframe');
       const f = frame.getBoundingClientRect(); const p = pill.getBoundingClientRect(); const style = getComputedStyle(pill);
       if (p.width > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05) {
         for (const t of frame.contentDocument.querySelectorAll('#preview-content text')) {
           const r = t.getBoundingClientRect(); const box = [f.left + r.left, f.top + r.top, f.left + r.right, f.top + r.bottom];
           const wide = Math.min(box[2], p.right) - Math.max(box[0], p.left); const tall = Math.min(box[3], p.bottom) - Math.max(box[1], p.top);
           if (wide > 2 && tall > 2) out.push({ embed: names[at] ?? String(at + 1), words: t.textContent.trim(), text: box.map(Math.round), controls: __box(pill), opacity: style.opacity });
         }
         // A layer whose stroked lines reach under the controls is listed too, as "(the lines of …)": it is told apart below.
         for (const path of frame.contentDocument.querySelectorAll('#preview-content path')) {
           if (frame.contentDocument.defaultView.getComputedStyle(path).stroke === 'none' || !path.getTotalLength()) continue;
           const r = path.getBoundingClientRect(); const box = [f.left + r.left, f.top + r.top, f.left + r.right, f.top + r.bottom];
           const wide = Math.min(box[2], p.right) - Math.max(box[0], p.left); const tall = Math.min(box[3], p.bottom) - Math.max(box[1], p.top);
           if (wide > 2 && tall > 2) out.push({ embed: names[at] ?? String(at + 1), words: '(the lines of ' + path.getAttribute('data-layer-name') + ', for ' + Math.round(tall) + ' px of their height)', text: box.map(Math.round), controls: __box(pill), opacity: style.opacity });
         }
       }
       at++;
     }
     return out;`,
  );

const figures = (page: Page): Promise<{ src: string; loaded: boolean; alt: string; width: number; height: number; siblings: string[] }[]> =>
  ev(
    page,
    `const out = [];
     for (const img of document.querySelectorAll('figure.doc-figure img')) {
       if (getComputedStyle(img).display === 'none') continue;
       img.scrollIntoView({ block: 'center' });
       for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
       out.push({ src: new URL(img.src).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0, alt: img.getAttribute('alt') ?? '', width: img.naturalWidth, height: img.naturalHeight,
         siblings: [...img.closest('figure').querySelectorAll('img')].map((i) => new URL(i.src).pathname.split('/').pop() + ' ' + i.getAttribute('width') + 'x' + i.getAttribute('height')) });
     }
     return out;`,
  );
interface Head {
  h1: string;
  tab: string;
  part: string;
  heading: string;
  items: { title: string; href: string | null; bold: boolean; own: boolean }[];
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
         return { title: text(link ?? bold), href: link?.getAttribute('href') ?? null, bold: !!bold, own: /\\(this post\\)/.test(text(li)) };
       }),
     };`,
  );

const answer = async (url: string): Promise<number | string> => {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25_000) });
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
async function visit(theme: string, viewport: typeof DESKTOP, label: string, slug = SLUG): Promise<Visit> {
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
  await page.goto(`${APP}/blog/${slug}`, { waitUntil: 'networkidle2' });
  return {
    page,
    problems,
    stop: () => {
      listening = false;
    },
  };
}

// The recording. `where` is the static page or the app's own view of the post, whose HTML
// comes from playground/utils/blog-content.js: the app is opened on its workspaces page and
// sent to the post by its own router.
const VIDEO = `__deep('video')`;
const recordingSeconds = simulated.recording?.seconds ?? NaN;
async function recording(where: 'the static page' | 'the app’s view', theme: string, viewport: typeof DESKTOP, size: string, frames = false): Promise<void> {
  const tag = `[the recording, ${where}, ${theme}, ${size}]`;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  // What the browser asks for of the recording and its still, in order.
  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith(RECORDING.file) || r.url().endsWith(STILL)) asked.push(`asks for ${r.url().split('/').pop()}`);
  });
  page.on('response', (r) => {
    if (r.url().endsWith(RECORDING.file) || r.url().endsWith(STILL)) asked.push(`${r.status()} ${r.url().split('/').pop()} ${r.headers()['content-type'] ?? ''}`.trim());
  });
  page.on('pageerror', (e) => errors.push(`${tag}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport(viewport);
  try {
    if (where === 'the static page') await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    else {
      await page.goto(`${APP}/workspaces`, { waitUntil: 'networkidle2' });
      await poll(page, `return __deep('app-shell') ? 1 : null;`);
      await ev(page, `const { navigateTo } = await import('/utils/router.js'); navigateTo('/blog/:slug', { params: { slug: ${JSON.stringify(SLUG)} } }); return 1;`);
    }
    await poll(page, `return ${VIDEO} ? 1 : null;`, 30_000);
    await ev(page, `${VIDEO}.scrollIntoView({ block: 'center' }); return 1;`);
    await pause(2500);
    interface Player {
      inTheApp: boolean;
      theme: string | null;
      attributes: Record<string, string>;
      sources: { src: string; type: string | null }[];
      link: { href: string | null; words: string } | null;
      caption: string;
      figure: string;
      paused: boolean;
      time: number;
      readyState: number;
      box: number[];
      column: number[];
      overflow: number;
      still: number[];
    }
    const player = await ev<Player>(
      page,
      `const v = ${VIDEO}; const figure = v.closest('figure'); const holder = figure.parentElement; const cs = getComputedStyle(holder); const h = holder.getBoundingClientRect(); const r = v.getBoundingClientRect();
       const view = __deep('blog-post-view');
       const img = new Image(); img.src = v.poster; await img.decode().catch(() => undefined);
       return {
         inTheApp: !!view && view.shadowRoot.contains(v),
         theme: document.documentElement.getAttribute('data-theme'),
         attributes: Object.fromEntries([...v.attributes].map((a) => [a.name, a.value])),
         sources: [...v.querySelectorAll('source')].map((s) => ({ src: s.getAttribute('src'), type: s.getAttribute('type') })),
         link: v.querySelector('a') ? { href: v.querySelector('a').getAttribute('href'), words: v.querySelector('a').textContent } : null,
         caption: figure.querySelector('figcaption')?.textContent ?? '',
         figure: figure.className,
         paused: v.paused, time: v.currentTime, readyState: v.readyState,
         box: [r.left, r.right, r.width, r.height],
         column: [h.left + parseFloat(cs.paddingLeft), h.right - parseFloat(cs.paddingRight)],
         overflow: view ? view.scrollWidth - view.clientWidth : document.documentElement.scrollWidth - document.documentElement.clientWidth,
         still: [img.naturalWidth, img.naturalHeight],
       };`,
    );
    const a = player.attributes;
    const url = `/blog/images/${RECORDING.file}`;
    check(
      `${tag} the figure holds a video with controls, muted, loop, playsinline and preload="none", no autoplay, the still as its poster, the still’s width and height, the post’s alt text as its aria-label, one MP4 source, a link for a browser that can’t play it, and the post’s caption`,
      player.inTheApp === (where !== 'the static page') &&
        player.theme === theme &&
        /\bdoc-figure\b/.test(player.figure) &&
        ['controls', 'muted', 'loop', 'playsinline'].every((name) => name in a) &&
        a.preload === 'none' &&
        !('autoplay' in a) &&
        a.poster === `/blog/images/${STILL}` &&
        `${a.width}x${a.height}` === STILL_SIZE &&
        a['aria-label'] === RECORDING.alt &&
        same(player.sources, [{ src: url, type: 'video/mp4' }]) &&
        same(player.link, { href: url, words: RECORDING.alt }) &&
        player.caption === RECORDING.caption,
      { ...player, attributes: { ...a, 'aria-label': `${(a['aria-label'] ?? '').slice(0, 60)}…` } },
    );
    const before = [...asked];
    check(
      `${tag} before it is played the browser has fetched the still, as an image, and nothing of the recording; the still is the size the video is given (${STILL_SIZE}); the player is paused at its start, no wider than the column it is in, in the still’s proportions, and the page doesn’t scroll sideways`,
      before.includes(`asks for ${STILL}`) &&
        before.some((line) => line.startsWith(`200 ${STILL} image/png`)) &&
        !before.some((line) => line.includes(RECORDING.file)) &&
        player.still.join('x') === STILL_SIZE &&
        player.paused &&
        player.time === 0 &&
        player.readyState === 0 &&
        player.box[2] > 100 &&
        player.box[0] >= player.column[0] - 0.5 &&
        player.box[1] <= player.column[1] + 0.5 &&
        player.box[1] <= viewport.width &&
        Math.abs(player.box[2] / player.box[3] - player.still[0] / player.still[1]) < 0.01 &&
        player.overflow <= 0,
      { asked: before, still: player.still, paused: player.paused, time: player.time, readyState: player.readyState, box: player.box, column: player.column, overflow: player.overflow },
    );
    // A clip is measured from the document's corner, which is the window's unless the document has scrolled.
    const figureBox = await ev<{ x: number; y: number; width: number; height: number }>(page, `const r = ${VIDEO}.closest('figure').getBoundingClientRect(); return { x: Math.max(0, r.left) + scrollX, y: Math.max(0, r.top) + scrollY, width: r.width, height: Math.min(r.height, innerHeight - Math.max(0, r.top)) };`);
    await page.screenshot({ path: join(SCRATCH, `recording-${where === 'the static page' ? 'static' : 'app'}-${theme}-${size.replace(/\W+/g, '-')}.png`), clip: figureBox });
    interface Played {
      error?: string;
      first: number;
      later: number;
      paused: boolean;
      duration: number;
      size: number[];
      videoBytes: number;
      soundBytes: number;
      failed: string | null;
    }
    const played = await ev<Played>(
      page,
      `const v = ${VIDEO};
       try { await v.play(); } catch (e) { return { error: String(e), first: 0, later: 0, paused: v.paused, duration: v.duration, size: [v.videoWidth, v.videoHeight], videoBytes: 0, soundBytes: 0, failed: v.error ? v.error.message : null }; }
       for (let i = 0; i < 100 && v.currentTime < 0.3; i++) await new Promise((r) => setTimeout(r, 150));
       const first = v.currentTime;
       await new Promise((r) => setTimeout(r, 1500));
       return { first, later: v.currentTime, paused: v.paused, duration: v.duration, size: [v.videoWidth, v.videoHeight], videoBytes: v.webkitVideoDecodedByteCount ?? -1, soundBytes: v.webkitAudioDecodedByteCount ?? -1, failed: v.error ? v.error.message : null };`,
    );
    check(
      `${tag} played, it plays: its time moves on with no error, the browser fetched the MP4 only then, it is ${recordingSeconds} s long (fold-in-simulator-results.json, to half a second), its own size is the still’s, and it has pictures and no sound`,
      !played.error &&
        played.failed === null &&
        !played.paused &&
        played.first >= 0.3 &&
        played.later > played.first + 0.8 &&
        Math.abs(played.duration - recordingSeconds) <= 0.5 &&
        played.size.join('x') === STILL_SIZE &&
        played.videoBytes > 0 &&
        played.soundBytes === 0 &&
        asked.slice(before.length).includes(`asks for ${RECORDING.file}`) &&
        asked.slice(before.length).some((line) => new RegExp(`^20[06] ${plain(RECORDING.file)} video/mp4`).test(line)),
      { played, askedOnceItPlayed: asked.slice(before.length) },
    );
    if (frames) {
      // Pictures of the recording at a few of its moments, for whoever reads this check's
      // report: what the alt text says happens can't be told by a script.
      // They are taken as it plays, in the order its moments come: it is some seconds in by
      // now, and it loops, so its first seconds come last.
      const box = await ev<{ x: number; y: number; width: number; height: number }>(page, `const r = ${VIDEO}.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };`);
      for (const at of [5, 7, 9, 12, 15, 18, 21, 24, 27, 0.2, 1.2, 2.4, 3.6]) {
        const start = Date.now();
        let now = -1;
        while (Date.now() - start < 45_000) {
          now = await ev<number>(page, `return ${VIDEO}.currentTime;`);
          if (now >= at && now < at + 0.9) break;
          await pause(50);
        }
        await page.screenshot({ path: join(SCRATCH, `recording-at-${at.toFixed(1).padStart(4, '0')}s.png`), clip: box });
      }
      // The player's time bar: a reader who drags it moves the recording's time. The
      // browser can only do that when the site answers a request for part of the file with
      // that part (206), which it asks for with a Range header.
      const sought = await ev<{ asked: number; at: number; canMoveWithin: number[] }>(
        page,
        `const v = ${VIDEO}; v.pause(); v.currentTime = 10;
         for (let i = 0; i < 60 && v.seeking; i++) await new Promise((r) => setTimeout(r, 100));
         await new Promise((r) => setTimeout(r, 300));
         return { asked: 10, at: v.currentTime, canMoveWithin: v.seekable.length ? [v.seekable.start(0), v.seekable.end(v.seekable.length - 1)] : [] };`,
      );
      const part = await fetch(`${APP}${url}`, { headers: { Range: 'bytes=0-99' } }).then(
        async (res) => ({ status: res.status, bytes: (await res.arrayBuffer()).byteLength, acceptRanges: res.headers.get('accept-ranges'), contentRange: res.headers.get('content-range') }),
        (error) => ({ status: String(error), bytes: 0, acceptRanges: null, contentRange: null }),
      );
      // The dev site (wrangler's Pages server) answers a Range request with 200 and the
      // whole file, so there the time bar can't move and this can't be checked. The live
      // site answers 206 for a static file by the same route: asked on 2026-12-21 of a
      // published image (tmp/b7/probe-range.ts; note 37). So on a site that answers with
      // the whole file this is a note, and verify/prod-check.ts asks the live site for the
      // recording's first bytes after the push that publishes it.
      const what = `${tag} the player’s time bar works: moved to 10 s, the recording is at 10 s; and the site answers a request for the file’s first hundred bytes with those bytes (206), which a player needs to move about in a file, and Safari needs to play one at all`;
      const seen = { sought, theSiteAnsweredARequestForBytes0To99With: part, bytesInTheFile: mp4.length };
      if (part.status === 200 && part.bytes === mp4.length) note(`NOT CHECKED HERE, the site answers with the whole file: ${what}`, seen);
      else check(what, Math.abs(sought.at - sought.asked) < 0.5 && part.status === 206 && part.bytes === 100, seen);
    }
    await ev(page, `${VIDEO}.pause(); return 1;`);
  } catch (error) {
    check(`${tag} the recording’s steps ran to their end`, false, String((error as Error).stack ?? error).slice(0, 900));
  } finally {
    await context.close().catch(() => undefined);
  }
}

// Where the downloaded file is kept for the simulator, once the workspace has written it.
let exported: { path: string; name: string } | null = null;

for (const theme of ['light', 'dark']) {
  const { page, problems, stop } = await visit(theme, DESKTOP, theme);

  const top = await head(page);
  const others = seriesPosts.filter((entry) => entry.part !== PART);
  const linked = await Promise.all(top.items.filter((item) => item.href).map(async (item) => ({ href: item.href, status: await answer(`${APP}${item.href as string}`) })));
  check(
    `[${theme}] the page is headed "${TITLE}", with the "Part ${PART} of ${SERIES}" subtitle`,
    top.h1 === TITLE && top.tab.includes(TITLE) && top.part.startsWith(`Part ${PART} of ${SERIES}`),
    { h1: top.h1, tab: top.tab, part: top.part },
  );
  check(
    `[${theme}] the series list has the series’ ${word(seriesPosts.length)} titles in order, this post’s in bold, marked "(this post)" and not a link, the other ${word(others.length)} as links that answer 200`,
    top.heading === `Series: ${SERIES}` &&
      seriesPosts.length === PART &&
      same(
        top.items,
        seriesPosts.map((entry) => (entry.part === PART ? { title: entry.title, href: null, bold: true, own: true } : { title: entry.title, href: `/blog/${entry.slug}`, bold: false, own: false })),
      ) &&
      linked.length === others.length &&
      linked.every((link) => link.status === 200),
    { heading: top.heading, items: top.items, linked, seriesPosts },
  );

  const { seen: got, sources: shownSources } = await embeds(page);
  check(`[${theme}] ${word(EMBEDS.length)} embeds, each with a drawing`, got.length === EMBEDS.length && got.every((e) => e.drawn), got);
  // The order is told by the programs: each embed opens on its sample's program, to the letter.
  check(
    `[${theme}] the embeds are ${EMBEDS.map((embed) => embed.name).join(', ')}, in that order: each holds its sample’s program as it is in the samples folder, and its code panel shows it`,
    same(
      shownSources.map((files, at) => files.find((file) => file.path === (EMBEDS[at]?.opensOn ?? file.path))?.text === read(EMBEDS[at]?.program ?? EMBEDS[0].program)),
      EMBEDS.map(() => true),
    ) && got[SHEET]?.open === MAIN,
    shownSources.map((files) => files.map((file) => `${file.path}: ${file.text.split('\n')[0]}`)),
  );
  check(
    `[${theme}] each embed shows the drawing compile:samples wrote for it: the same layers, each on the same element in the same colour, and the same paths and text`,
    got.length === EMBEDS.length && got.every((e) => e.asOnDisk),
    got,
  );
  check(
    `[${theme}] the fourth embed draws the paper in ${STROKES.paper}, the valley folds in ${STROKES.valley} and the mountain folds in ${STROKES.mountain}, three layers and no more`,
    same(got[SHEET]?.layers, LAYERS.map((layer) => `${layer} path ${STROKES[layer as keyof typeof STROKES]}`)),
    got[SHEET]?.layers,
  );
  check(
    `[${theme}] the first three embeds are one file each, with no file label, and the fourth lists the sample’s ${word(holds(FOLDER).length)} files (${holds(FOLDER).join(', ')}), each as it is in the samples folder`,
    same(
      got.slice(0, ONE_FILE).map((e) => e.menu),
      EMBEDS.slice(0, ONE_FILE).map(() => '(one file)'),
    ) &&
      ONE_FILE === 3 &&
      holds(FOLDER).length === 6 &&
      EMBEDS.every((embed, at) => {
        const files = shownSources[at] ?? [];
        if (!embed.folder) return files.length === 1;
        return same(files.map((file) => file.path).sort(), holds(embed.folder).sort()) && files.every((file) => file.text === read(`${embed.folder}/${file.path}`));
      }),
    { menus: got.map((e) => e.menu), files: shownSources.map((files) => files.map((file) => file.path)) },
  );
  check(
    `[${theme}] every embed opens with its code showing, as the post’s tags say`,
    same(
      got.map((e) => e.codeOpen),
      [...body.matchAll(/<mini-workspace [^>]*?(code-open)?><\/mini-workspace>/g)].map((found) => found[1] !== undefined),
    ) && got.every((e) => e.codeOpen),
    got.map((e) => e.codeOpen),
  );
  if (theme === 'light') {
    // "The embeds on this page show a sample and can't be edited": a click in the first
    // one's code, three letters and a Backspace.
    const CODE = `__deep('.cm-content', document.querySelectorAll('mini-workspace')[0].shadowRoot)`;
    const spot = await ev<{ x: number; y: number }>(page, `document.querySelectorAll('mini-workspace')[0].scrollIntoView({ block: 'center' }); const r = ${CODE}.querySelector('.cm-line').getBoundingClientRect(); return { x: r.left + 60, y: r.top + r.height / 2 };`);
    // What the panel's editor holds (the page draws only the lines in sight, so its words on the page are not the whole of it).
    const HELD = `document.querySelectorAll('mini-workspace')[0].shadowRoot.querySelector('source-files')._view`;
    const codeBefore = await ev<string>(page, `return ${HELD}.state.doc.toString();`);
    await page.mouse.click(spot.x, spot.y);
    const focused = await ev<boolean>(page, `return ${HELD}.hasFocus;`);
    await page.keyboard.type('xyz');
    await page.keyboard.press('Backspace');
    await pause(300);
    const codeAfter = await ev<string>(page, `return ${HELD}.state.doc.toString();`);
    check(
      '[light] an embed’s code can’t be edited, as the post says: a click in the first one’s code, three letters and a Backspace, and it still holds the sample’s program to the letter',
      focused && codeBefore === unit1 && codeAfter === unit1 && /The embeds on this page show a sample and can't be edited\./.test(told),
      { focused, charactersBefore: codeBefore.length, charactersAfter: codeAfter.length, inTheSample: unit1.length, contenteditable: got.map((e) => e.editable) },
    );
  }

  // The colour behind every text and every line of the four drawings, as they come.
  const paper: Behind[] = [];
  for (let at = 0; at < EMBEDS.length; at++) paper.push(await behind(page, at));
  const pageIsRight = paper.every((seen) => (theme === 'dark' ? luminance(seen.background) < 80 : luminance(seen.background) >= PALE));
  check(
    `[${theme}] in each of the four embeds every text and every stroked line has pale paper behind it: the commonest colour in each text’s box is pale, and no line is drawn onto the embed’s own background (which is ${theme === 'dark' ? 'dark' : 'light'} here: rgb(${paper[0]?.background.join(', ')}))`,
    pageIsRight && paper.every(readable),
    paper.map((seen, at) => ({ embed: EMBEDS[at].name, background: seen.background, textsNotOnPaper: seen.texts.filter((entry) => !entry.pale), linesNotOnPaper: seen.lines.filter((entry) => !entry.ok), texts: seen.texts.length, lines: seen.lines.length })),
  );
  note(
    `[${theme}] the colour behind each embed’s texts and lines, and any line with the embed’s background on one side of it (in ${POINTS} points along it)`,
    paper.map((seen, at) => ({
      embed: EMBEDS[at].name,
      background: `rgb(${seen.background.join(', ')})`,
      behindTheTexts: [...new Set(seen.texts.map((entry) => `rgb(${entry.behind.join(', ')})`))],
      lines: seen.lines.map((entry) => `${entry.layer}: paper beside ${entry.withPaper} of ${entry.points} points${entry.besideThePage ? `, THE PAGE on one side at ${entry.besideThePage}` : ''}${entry.onThePage ? `, THE PAGE on both sides at ${entry.onThePage}` : ''}`),
    })),
  );

  const under = await covered(page);
  check(`[${theme}] no text of an embed’s drawing lies under the preview’s zoom controls`, under.filter((entry) => !entry.words.startsWith('(the lines of ')).length === 0, under);
  if (under.length) note(`[${theme}] what of the embeds’ drawings lies under their zoom controls`, under);

  // The second program: the caption says check.pathogen is the second program, "open it
  // there and the preview follows".
  const count = holds(FOLDER).length;
  const checked = await pick(page, SHEET, CHECK, checkDrawing);
  check(
    `[${theme}] the fourth embed’s panel names its program and counts its files: "${MAIN}" and "${count} files"`,
    checked.label === MAIN && checked.count === `${count} files` && same([...checked.rows].sort(), holds(FOLDER).sort()),
    { label: checked.label, count: checked.count, rows: checked.rows },
  );
  check(
    `[${theme}] opening ${CHECK} in the fourth embed’s file list moves the preview to check’s drawing: it is the drawing compile:samples wrote for ${CHECK}, ${sampler('points checked')} dots, and reads "0 of them break a rule."`,
    !checked.error &&
      checked.open === CHECK &&
      checked.asOnDisk &&
      same(checked.texts, [`${sampler('points checked')} points inside the sheet.`, '0 of them break a rule.']) &&
      piecesOf(attrOf(checkDrawing, 'passes', 'd')) === 35 &&
      /check\.pathogen is the second program: open it there and the preview follows/.test(told),
    checked,
  );
  const checkPaper = await behind(page, SHEET);
  check(
    `[${theme}] check’s drawing in the embed has pale paper behind its two lines of text and behind every line too`,
    checkPaper.texts.length === 2 && readable(checkPaper),
    { background: checkPaper.background, texts: checkPaper.texts, lines: checkPaper.lines },
  );
  const kitOpened = await pick(page, SHEET, KIT, checkDrawing);
  check(`[${theme}] opening the kit there shows its code and leaves check’s drawing in the preview`, !kitOpened.error && kitOpened.open === KIT && kitOpened.asOnDisk, kitOpened);
  const backToMain = await pick(page, SHEET, MAIN, mainDrawing);
  check(`[${theme}] opening ${MAIN} again draws the sheet, as it was`, !backToMain.error && backToMain.open === MAIN && backToMain.asOnDisk, backToMain);

  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] the two screenshots show in their ${theme} version, loaded at their files’ size, each with the alt text the post gives it; each figure holds a light and a dark image of one size`,
    same(
      shots.map((shot) => ({ src: shot.src, loaded: shot.loaded, alt: shot.alt })),
      SHOTS.map((name, at) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true, alt: pictures[at]?.alt ?? '(the post has no such picture)' })),
    ) &&
      shots.every((shot, at) => `${shot.width}x${shot.height}` === shotSizes[at].light && same(shot.siblings, [`${SLUG}-${SHOTS[at]}.png ${shotSizes[at].light}`, `${SLUG}-${SHOTS[at]}.dark.png ${shotSizes[at].dark}`])),
    shots.map((shot) => ({ ...shot, alt: `${shot.alt.slice(0, 60)}…` })),
  );
  const captions = await ev<string[]>(page, `return [...document.querySelectorAll('figure.doc-figure figcaption')].map((c) => c.textContent);`);
  check(`[${theme}] the three figures carry the post’s three captions`, same(captions, [...pictures.map((picture) => picture.caption), RECORDING.caption]), captions);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);

  if (theme === 'light') {
    // Every link in the post's body. One in the site answers 200, and a link into the
    // docs names a heading the docs page has. One to another site is not fetched: its
    // address is one b7/sources.md lists, or the simulator's own.
    const links = await ev<{ href: string; words: string }[]>(page, `return [...document.querySelectorAll('.blog-content a[href]')].filter((a) => !a.closest('video')).map((a) => ({ href: a.getAttribute('href'), words: a.textContent.replace(/\\s+/g, ' ').trim() }));`);
    const hrefs = [...new Set(links.map((link) => link.href))];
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
    const anchors = inside.filter((href) => href.startsWith('/docs#'));
    check(
      `every link in the post’s body to a page of the site answers 200, and each link into the docs names a heading the docs page has (${inside.length} links, ${anchors.length} of them into the docs)`,
      inside.length > 0 && hrefs.length === inside.length + outside.length && insideAnswers.every((link) => link.status === 200 && link.heading !== false),
      { broken: insideAnswers.filter((link) => link.status !== 200 || link.heading === false), other: hrefs.filter((href) => !inside.includes(href) && !outside.includes(href)) },
    );
    const written = [...new Set([...body.matchAll(/\]\((\/[^)\s]*|https?:[^)\s]*)\)/g)].map((found) => found[1]))];
    check('the links on the page are the links the post’s file has', same([...hrefs].sort(), [...written].sort()), { onlyOnThePage: hrefs.filter((href) => !written.includes(href)), onlyInTheFile: written.filter((href) => !hrefs.includes(href)) });
    const unlisted = outside.filter((href) => !sources.includes(href) && href !== simulated.simulator);
    check(
      `each of the post’s links to another site goes to an address b7/sources.md lists, or to the simulator’s own site (${outside.length} addresses; none is fetched here)`,
      outside.length > 0 && unlisted.length === 0,
      { unlisted, outside },
    );
    // The prerequisites: each post is linked by its title, or the title's part before a
    // colon; each docs link by its heading's words.
    const needs = await ev<{ href: string; words: string }[]>(page, `const quote = [...document.querySelectorAll('.blog-content blockquote')].find((q) => /Prerequisites:/.test(q.textContent)); return [...(quote?.querySelectorAll('a') ?? [])].map((a) => ({ href: a.getAttribute('href'), words: a.textContent.replace(/\\s+/g, ' ').trim() }));`);
    const headingOf = (anchor: string): string => (new RegExp(`id="${plain(anchor)}"[^>]*>([\\s\\S]*?)</h`).exec(docs)?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const needsRight = needs.map((link) => {
      if (link.href.startsWith('/blog/')) {
        const title = frontMatter(postOf(link.href.slice('/blog/'.length)), 'title');
        return { ...link, target: title, right: title !== '' && (title === link.words || title.startsWith(`${link.words}:`)) };
      }
      const heading = headingOf(link.href.split('#')[1] ?? '');
      return { ...link, target: heading, right: heading.toLowerCase() === link.words.toLowerCase() };
    });
    check(
      'the prerequisites link the four posts they name, each by its title, and the two docs pages by their headings',
      same(needs.map((link) => link.href), ['/blog/move-a-function-into-a-module', '/blog/the-table-says-where', '/blog/one-workspace-several-files', '/blog/files-other-tools-write', '/docs#modules-modules', '/docs#data-import-data-imports']) && needsRight.every((link) => link.right),
      needsRight,
    );
    note('the counts', {
      listingsOfCode: pathogen.length,
      ofTheKitUnderItsHeading: kitListings.length,
      theChangedLine: changedListings.length,
      otherFences: { yaml: yaml.length, text: text.length },
      linksToTheSite: inside.length,
      ofThemPostsOfTheBlog: inside.filter((href) => href.startsWith('/blog/')).length,
      ofThemDocsAnchors: anchors.length,
      docsAnchors: anchors,
      linksToOtherSites: outside,
    });
  }

  await shootWhole(page, join(HERE, `post-${theme}.png`));
  check(`[${theme}] the page loads with no console error and no request that fails (a favicon let off)`, problems.length === 0, problems);
  stop();
  await page.close();

  if (theme === 'light') {
    const small = await visit(theme, PHONE, 'phone');
    const phoneTop = await head(small.page);
    const { seen: phone } = await embeds(small.page);
    const phoneShots = await figures(small.page);
    check(
      '[phone] the two screenshots load, and each is drawn no wider than the phone',
      same(phoneShots.map((shot) => ({ src: shot.src, loaded: shot.loaded })), SHOTS.map((name) => ({ src: `${SLUG}-${name}.png`, loaded: true }))),
      phoneShots.map((shot) => ({ src: shot.src, loaded: shot.loaded, width: shot.width })),
    );
    const phoneUnder = await covered(small.page);
    check('[phone] no text of an embed’s drawing lies under the preview’s zoom controls', phoneUnder.filter((entry) => !entry.words.startsWith('(the lines of ')).length === 0, phoneUnder);
    if (phoneUnder.length) note('[phone] the lines of the embeds’ drawings that reach under their zoom controls (which are part see-through: their opacity is given)', phoneUnder);
    // How far each drawing's lowest text is above the top of the controls, in px of the phone's screen.
    const gaps = await ev<{ embed: string; lowestText: string; itsFoot: number; topOfTheControls: number; gap: number }[]>(
      small.page,
      `const out = []; const names = ${JSON.stringify(EMBEDS.map((embed) => embed.name))}; let at = 0;
       for (const mw of document.querySelectorAll('mini-workspace')) {
         const preview = mw.shadowRoot.querySelector('mini-preview'); preview.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400));
         const frame = preview.shadowRoot.querySelector('iframe'); const f = frame.getBoundingClientRect(); const p = preview.shadowRoot.querySelector('pathogen-zoom-pill').getBoundingClientRect();
         const texts = [...frame.contentDocument.querySelectorAll('#preview-content text')].map((t) => ({ words: t.textContent.trim(), foot: f.top + t.getBoundingClientRect().bottom })).sort((a, b) => b.foot - a.foot);
         if (texts.length) out.push({ embed: names[at] ?? String(at + 1), lowestText: texts[0].words, itsFoot: Math.round(texts[0].foot * 10) / 10, topOfTheControls: Math.round(p.top * 10) / 10, gap: Math.round((p.top - texts[0].foot) * 10) / 10 });
         at++;
       }
       return out;`,
    );
    note('[phone] the gap between each drawing’s lowest text and the top of its zoom controls, in px (below 0, the controls cover it)', gaps);
    // The fourth embed's second program, opened in its panel on the phone: whether the
    // controls cover check's lines of text. A finding to read, not a check.
    const phoneChecked = await pick(small.page, SHEET, CHECK, checkDrawing);
    const phoneCheckUnder = (await covered(small.page)).filter((entry) => entry.embed === EMBEDS[SHEET].name);
    const phoneCheckGap = await ev<{ words: string; gap: number }[]>(
      small.page,
      `const preview = document.querySelectorAll('mini-workspace')[${SHEET}].shadowRoot.querySelector('mini-preview'); const frame = preview.shadowRoot.querySelector('iframe'); const f = frame.getBoundingClientRect(); const p = preview.shadowRoot.querySelector('pathogen-zoom-pill').getBoundingClientRect();
       return [...frame.contentDocument.querySelectorAll('#preview-content text')].map((t) => ({ words: t.textContent.trim(), gap: Math.round((p.top - (f.top + t.getBoundingClientRect().bottom)) * 10) / 10 }));`,
    );
    note('[phone] check.pathogen opened in the fourth embed’s panel: whether its drawing came, each line of its text with its gap above the top of the zoom controls (below 0, the controls reach over it), and what lies under them', {
      opened: phoneChecked.open,
      drawn: phoneChecked.asOnDisk,
      error: phoneChecked.error ?? null,
      texts: phoneCheckGap,
      under: phoneCheckUnder,
    });
    await small.page.screenshot({ path: join(SCRATCH, 'phone-check-in-the-fourth-embed.png') });
    await pick(small.page, SHEET, MAIN, mainDrawing);
    const phoneOverflow = await small.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`[phone] the page is headed, the ${word(EMBEDS.length)} embeds draw and the page doesn’t scroll sideways`, phoneTop.h1 === TITLE && phone.length === EMBEDS.length && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      h1: phoneTop.h1,
      phone,
      phoneOverflow,
    });
    await shootWhole(small.page, join(HERE, 'post-phone.png'));
    check('[phone] the page loads with no console error and no request that fails (a favicon let off)', small.problems.length === 0, small.problems);
    small.stop();
    await small.page.close();

    // The other six parts each list this one, by its title, as a link; and the blog's index.
    const lister = await browser.newPage();
    await lister.setViewport(DESKTOP);
    const listed: { part: number; slug: string; right: boolean; items: Head['items'] }[] = [];
    for (const other of others) {
      await lister.goto(`${APP}/blog/${other.slug}`, { waitUntil: 'domcontentloaded' });
      const theirs = await head(lister);
      listed.push({
        part: other.part,
        slug: other.slug,
        items: theirs.items,
        right: same(
          theirs.items.map((item) => ({ title: item.title, href: item.href, bold: item.bold })),
          seriesPosts.map((entry) => (entry.part === other.part ? { title: entry.title, href: null, bold: true } : { title: entry.title, href: `/blog/${entry.slug}`, bold: false })),
        ),
      });
    }
    check(
      `parts 1 to ${PART - 1} each list part ${PART} by its title, "${TITLE}", as a link to this post, in a list of all ${word(seriesPosts.length)} with their own in bold`,
      listed.length === PART - 1 && listed.every((entry) => entry.right && same(entry.items[PART - 1] && { title: entry.items[PART - 1].title, href: entry.items[PART - 1].href }, { title: TITLE, href: `/blog/${SLUG}` })),
      listed.filter((entry) => !entry.right).map((entry) => ({ part: entry.part, slug: entry.slug, items: entry.items.map((item) => `${item.title} → ${item.href ?? '(no link)'}`) })),
    );
    await lister.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
    const index = await ev<{ eyebrow: string; heading: string; cards: { href: string | null; title: string; date: string | null; part: string; words: string }[] }>(
      lister,
      `const link = document.querySelector('article.blog-card a[href="/blog/${SLUG}"]'); const section = link?.closest('section.blog-series');
       return { eyebrow: __flat(section?.querySelector('.blog-series-eyebrow')), heading: __flat(section?.querySelector('h2')),
         cards: [...(section?.querySelectorAll('article.blog-card') ?? [])].map((card) => ({ href: card.querySelector('a')?.getAttribute('href') ?? null, title: __flat(card.querySelector('h3')), date: card.querySelector('time')?.getAttribute('datetime') ?? null, part: __flat(card.querySelector('.blog-card-part')), words: __flat(card.querySelector('p')) })) };`,
    );
    const ownCard = index.cards.find((card) => card.href === `/blog/${SLUG}`);
    check(
      `the blog’s index shows the post in the series’ section, "${SERIES}", "Series · ${seriesPosts.length} parts": a card with its title, its date ${DATE}, "Part ${PART}" and its description, last of the ${word(seriesPosts.length)} in order`,
      index.heading === SERIES &&
        index.eyebrow === `Series · ${seriesPosts.length} parts` &&
        same(index.cards.map((card) => card.href), seriesPosts.map((entry) => `/blog/${entry.slug}`)) &&
        same(ownCard && { title: ownCard.title, date: ownCard.date, part: ownCard.part.replace(/^·\s*/, ''), words: ownCard.words }, { title: TITLE, date: DATE, part: `Part ${PART}`, words: DESCRIPTION }),
      { eyebrow: index.eyebrow, heading: index.heading, cards: index.cards.map((card) => `${card.part} ${card.title} ${card.href}`), ownCard },
    );
    await lister.close();

    // Open in Playground on the fourth embed: the kit, the unit, the table and the two programs.
    const from = await visit(theme, DESKTOP, 'open in playground');
    await embeds(from.page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(from.page, `document.querySelectorAll('mini-workspace')[${SHEET}].shadowRoot.querySelector('.playground-link').click(); return 1;`);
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
    interface Card {
      name: string;
      what: string;
      rows: string[];
    }
    const view = `__deep('new-workspace-view')?.shadowRoot`;
    try {
      // The New Workspace page's card for the sample, once it has read the sample.
      await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
      const card = await ev<Card>(
        next,
        `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
         return { name: root.querySelector('#name')?.value ?? '(no name field)',
           what: text(root.querySelector('.project-head .what')),
           rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
      );
      note('what the New Workspace page lists for the fourth embed', card);
      const cardRow = (name: string): string => card.rows.find((row) => row.trim().split(' ')[0] === name) ?? `(no row for ${name})`;
      // The card may or may not give pathogen.json a row: the workspace writes that file
      // from the sample's list of programs. What the card shows is in the note above.
      check(
        'Open in Playground on the fourth embed: the card lists the sample’s two programs, two modules and table in their two folders, the modules as modules, the table as data, main.pathogen as the main and check.pathogen as a program beside it',
        same(card.rows.map((row) => row.trim().split(' ')[0]).filter((name) => name !== PROJECT), ['data', 'sheets.yaml', 'parts', 'creases.pathogen', 'waterbomb.pathogen', 'check.pathogen', 'main.pathogen']) &&
          /\bdata\b/.test(cardRow('sheets.yaml')) &&
          /\bmodule\b/.test(cardRow('creases.pathogen')) &&
          /\bmodule\b/.test(cardRow('waterbomb.pathogen')) &&
          /\bmain\b/.test(cardRow('main.pathogen').replace('main.pathogen', '')) &&
          !/\b(module|main|data)\b/.test(cardRow('check.pathogen')) &&
          /in 2 folders/.test(card.what),
        card,
      );
      await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
      // The workspace is named as the post names its reader's: Waterbomb, typed into the
      // page's own name field.
      const field = await ev<{ x: number; y: number }>(next, `const r = ${view}.querySelector('#name').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
      await next.mouse.click(field.x, field.y);
      await next.keyboard.press('End');
      for (let i = 0; i < card.name.length; i++) await next.keyboard.press('Backspace');
      await next.keyboard.type(NAME);
      const typedName = await ev<string>(next, `return ${view}.querySelector('#name').value;`);
      await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
      await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
      await poll(next, `return ${store}.get('renderedFiles') ? 1 : null;`, 90_000);
      made = await ev<{ id: string; reader: string } | null>(next, `const id = ${store}.get('workspaceId'); return id ? { id, reader: (await import('/services/user-id.js')).getUserId() } : null;`);
      await pause(2500);
      await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
      await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="${TABLE}"]') ? 1 : null;`, 15_000);
      await pause(1000);
      const slugNow = /^\/workspace\/([^/]+?)--/.exec(new URL(next.url()).pathname)?.[1] ?? null;
      const PREVIEW = `__deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
      interface Drawn {
        same: boolean;
        layers: string[];
        paths: string;
        pathsOnDisk: string;
        texts: string[];
        /** Each layer's path data as the preview holds it. */
        data: Record<string, string>;
      }
      /** The workspace's preview against a drawing: the same paths and the same text. */
      const previewIs = (disk: string): Promise<Drawn> =>
        ev(
          next,
          `const print = ${PRINT};
           const want = JSON.parse(print(new DOMParser().parseFromString(${JSON.stringify(disk)}, 'image/svg+xml').documentElement));
           let got = { layers: [], paths: [], texts: [] };
           let same = false;
           let data = {};
           for (let i = 0; i < 40 && !same; i++) {
             const layers = ${PREVIEW}?.getElementById('preview-layers');
             got = layers ? JSON.parse(print(layers)) : got;
             data = layers ? Object.fromEntries([...layers.querySelectorAll('path[data-layer-name]')].map((p) => [p.getAttribute('data-layer-name'), p.getAttribute('d') ?? ''])) : {};
             same = JSON.stringify(got.paths) === JSON.stringify(want.paths) && JSON.stringify(got.texts) === JSON.stringify(want.texts);
             if (!same) await new Promise((r) => setTimeout(r, 200));
           }
           return { same, layers: [...new Set(got.layers)], paths: got.paths.map((d) => d.length).join(','), pathsOnDisk: want.paths.map((d) => d.length).join(','), texts: got.texts, data };`,
        );
      // Everything on the page that says a program has failed, and what the preview holds.
      interface Signs {
        status: string;
        program: string | null;
        warnings: string[];
        panel: { who: string; error: string; steps: string[]; words: string } | null;
        stale: boolean;
        staleWords: string;
        chip: string;
        chipDot: { words: string; colour: string } | null;
        treeDots: { path: string; words: string; colour: string }[];
        tabs: string;
      }
      const signs = (): Promise<Signs> =>
        ev(
          next,
          `const s = ${store}; const panel = __deep('error-panel'); const shown = !!panel?.classList.contains('visible'); const root = panel?.shadowRoot;
           const chip = __deep('program-chip')?.shadowRoot; const pick = chip?.querySelector('.pick'); const dot = pick?.querySelector('.pick-err');
           const tree = __deep('file-tree').shadowRoot; const failing = [...tree.querySelectorAll('[role="treeitem"].has-error')];
           const pane = __deep('svg-preview-pane').shadowRoot; const container = pane.querySelector('#preview-container'); const badge = pane.querySelector('#stale-badge');
           const own = (el) => [...el.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains('step'))).map((n) => n.textContent).join('').replace(/\\s+/g, ' ').trim();
           return { status: s.get('compilationStatus'), program: s.get('renderedFiles')?.program ?? null,
             warnings: (s.get('warnings') ?? []).map((w) => w.message ?? String(w)),
             panel: shown ? { who: __flat(root.querySelector('.who')), error: root.querySelector('.error') ? own(root.querySelector('.error')) : '', steps: [...root.querySelectorAll('.step')].map(__flat), words: __flat(root.querySelector('.content')) } : null,
             stale: !!container?.classList.contains('stale'), staleWords: container?.classList.contains('stale') ? __flat(badge) : '',
             chip: __flat(pick?.querySelector('.name')),
             chipDot: dot ? { words: dot.title || dot.getAttribute('aria-label') || '', colour: getComputedStyle(dot).backgroundColor } : null,
             treeDots: failing.map((r) => ({ path: r.dataset.path, words: r.querySelector('.icon')?.title ?? '', colour: getComputedStyle(r.querySelector('.icon'), '::after').backgroundColor })),
             tabs: [...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].map((t) => __flat(t.querySelector('.label')) + (t.getAttribute('aria-selected') === 'true' ? ' (open)' : '')).join(', ') };`,
        );
      const red = (colour: string): boolean => {
        const [r, g, b] = (colour.match(/\d+/g) ?? []).map(Number);
        return r > 180 && g < 110 && b < 110;
      };
      const state = await ev<{ tree: { path: string | null; lock: boolean; badge: string }[]; texts: Record<string, string>; stored: string[]; entryPoints: unknown; name: string }>(
        next,
        `const kept = ${made ? `await ${workspaces}.get(${JSON.stringify(made.id)}).catch((e) => ({ files: { ['(the API said: ' + String(e) + ')']: {} } }))` : '{}'};
         return { tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => ({ path: el.getAttribute('data-path'), lock: !!el.querySelector('.lock'), badge: __flat(el.querySelector('.badge-main')) })),
           texts: ${store}.get('workspaceFiles') ?? {},
           stored: Object.keys(kept.files ?? {}),
           entryPoints: kept.entryPoints ?? null,
           name: __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav.breadcrumb')) };`,
      );
      const asOpened = await signs();
      const drawn = await previewIs(mainDrawing);
      check(
        `its workspace, named ${NAME} in the page’s own name field, opens with no error panel, no warning and no red dot, on main.pathogen, and its preview draws the three layers, each line in its colour`,
        typedName === NAME &&
          slugNow === NAME.toLowerCase() &&
          state.name.includes(NAME) &&
          asOpened.panel === null &&
          !asOpened.stale &&
          asOpened.warnings.length === 0 &&
          asOpened.chipDot === null &&
          asOpened.treeDots.length === 0 &&
          asOpened.program === MAIN &&
          same(drawn.layers, LAYERS.map((layer) => `${layer} path ${STROKES[layer as keyof typeof STROKES]}`)),
        { typedName, slugNow, breadcrumb: state.name, asOpened, layers: drawn.layers },
      );
      // The playground compiles the program itself: the same paths as the command line wrote.
      check('the workspace’s preview is the drawing compile:samples wrote for main.pathogen, path for path', drawn.same, { ...drawn, data: undefined });
      const projectText = state.texts[PROJECT] ?? '';
      const projectPrograms = ((): unknown => {
        try {
          return (JSON.parse(projectText) as { entryPoints?: unknown }).entryPoints ?? null;
        } catch {
          return '(not JSON)';
        }
      })();
      check(
        `the workspace’s files are the sample’s two programs, two modules and table, each to the letter, with its two programs ${PROGRAMS.join(', then ')}, and nothing else`,
        FILES.every((path) => state.texts[path] === read(`${FOLDER}/${path}`)) &&
          same(Object.keys(state.texts).filter((path) => path !== PROJECT).sort(), [...FILES].sort()) &&
          same(state.entryPoints ?? projectPrograms, PROGRAMS) &&
          (projectText === '' || same(projectPrograms, PROGRAMS)),
        { inTheEditor: Object.keys(state.texts), stored: state.stored, entryPoints: state.entryPoints, projectPrograms, differ: FILES.filter((path) => state.texts[path] !== read(`${FOLDER}/${path}`)) },
      );
      check(
        `the file tree lists what the post’s first screenshot is said to show, in that order: ${TREE.join(', ')}, with a lock beside ${PROJECT} alone`,
        same(
          state.tree.map((row) => row.path),
          TREE,
        ) && same(state.tree.filter((row) => row.lock).map((row) => row.path), [PROJECT]),
        state.tree,
      );
      await next.screenshot({ path: join(SCRATCH, 'workspace-opened.png') });

      // The program chip, beside the zoom controls, and its list.
      const CHIP = `__deep('program-chip')?.shadowRoot`;
      const rest = async (): Promise<void> => {
        // The pointer over the preview: its controls fade when the pointer is elsewhere.
        const at = await ev<number[]>(next, `return __box(__deep('svg-preview-pane'));`);
        await next.mouse.move((at[0] + at[2]) / 2, (at[1] + at[3]) / 2);
        await pause(500);
      };
      const chipNow = (): Promise<{ shown: boolean; name: string; box: number[]; pill: number[] }> =>
        ev(
          next,
          `const host = __deep('program-chip'); const pickEl = host?.shadowRoot?.querySelector('.pick');
           const pill = __deep('svg-preview-pane').shadowRoot.querySelector('pathogen-zoom-pill');
           return { shown: !!pickEl && !host.hidden && pickEl.getBoundingClientRect().width > 0, name: __flat(pickEl?.querySelector('.name')), box: pickEl ? __box(pickEl) : [], pill: pill ? __box(pill) : [] };`,
        );
      interface ListRow {
        path: string;
        name: string;
        under: string;
        check: boolean;
      }
      const openList = async (): Promise<{ head: string; rows: ListRow[] }> => {
        await rest();
        await click(next, `${CHIP}.querySelector('.pick')`);
        await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelectorAll('.prow').length > 0 ? 1 : null;`, 8000);
        return ev(
          next,
          `const root = ${CHIP};
           return { head: __flat(root.querySelector('.head')), rows: [...root.querySelectorAll('.prow')].map((r) => ({ path: r.dataset.path, name: __flat(r.querySelector('.nm')), under: __flat(r.querySelector('.p') ?? r.querySelector('.e')), check: !!r.querySelector('.chk') })) };`,
        );
      };
      /** A program chosen in the chip's list; then the preview at rest. */
      const choose = async (program: string): Promise<void> => {
        await rest();
        await click(next, `${CHIP}.querySelector('.pick')`);
        await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelector('.prow[data-path="${program}"] .show') ? 1 : null;`, 8000);
        await click(next, `${CHIP}.querySelector('.prow[data-path="${program}"] .show')`);
        await poll(next, `return ${store}.get('renderedFiles')?.program === ${JSON.stringify(program)} ? 1 : null;`, 60_000);
        await poll(next, `const status = ${store}.get('compilationStatus'); return status === 'idle' || status === 'error' ? 1 : null;`, 60_000);
        // Choosing a row shuts the list; if it's still open, it's shut from the keyboard.
        if (await ev<boolean>(next, `const list = ${CHIP}.querySelector('.list'); return !!list && !list.hidden;`)) await next.keyboard.press('Escape');
        await pause(800);
      };
      await rest();
      const chip = await chipNow();
      const beside = chip.box.length === 4 && chip.pill.length === 4 && Math.min(chip.box[3], chip.pill[3]) > Math.max(chip.box[1], chip.pill[1]) && Math.min(Math.abs(chip.box[0] - chip.pill[2]), Math.abs(chip.pill[0] - chip.box[2])) <= 40;
      const listed = await openList();
      await next.keyboard.press('Escape');
      await pause(300);
      check(
        'with two programs the workspace shows a chip beside the preview’s zoom controls, as the post says, reading "main"; its list is headed "Programs 2" and has a row for main and one for check, the check mark on main',
        chip.shown &&
          chip.name === 'main' &&
          beside &&
          listed.head.replace(/\s+/g, '') === `Programs${PROGRAMS.length}` &&
          same(listed.rows, PROGRAMS.map((path) => ({ path, name: path.replace(/\.pathogen$/, ''), under: path, check: path === MAIN }))) &&
          /the chip beside the preview's zoom controls chooses which of the two is drawn/.test(told),
        { chip, listed },
      );

      // The Export dialog. The save dialog is the operating system's, which a headless
      // browser can't answer, so window.showSaveFilePicker is replaced with one that keeps
      // what the Download button writes. Everything before it is the dialog's own code.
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
      const M = `${modal}.shadowRoot`;
      const advanced = `${M}.querySelector('details.advanced-settings')`;
      const only = `${M}.querySelector('#svg-drawing-only')`;
      /** The breadcrumb's "More actions" menu, then Export; the event the menu sends if the menu isn't there. */
      const openExport = async (): Promise<{ by: string; button: string; item: string }> => {
        const button = await ev<string>(next, `const b = ${crumb}.querySelector('.menu-btn'); return b ? (__flat(b) || '(a picture)') + ' / title "' + b.title + '"' : '(no such button)';`);
        const pressed = await click(next, `${crumb}.querySelector('.menu-btn')`, 8000);
        const item = pressed ? ((await poll<string>(next, `const i = ${crumb}.querySelector('.menu-dropdown [data-action="export"]'); return i ? __flat(i) : null;`, 8000)) ?? '') : '';
        const byMenu = pressed && (await click(next, `${crumb}.querySelector('.menu-dropdown [data-action="export"]')`, 8000));
        if (!byMenu) await ev(next, `document.dispatchEvent(new Event('open-export')); return 1;`);
        await poll(next, `return ${modal}?.classList.contains('open') && ${M}.querySelector('.preview-area svg') ? 1 : null;`);
        await pause(600);
        return { by: byMenu ? 'the breadcrumb’s "More actions" menu, then Export' : 'the open-export event', button, item };
      };
      const closeExport = async (): Promise<void> => {
        await click(next, `${M}.querySelector('.cancel-btn')`);
        await poll(next, `return !${modal}.classList.contains('open') ? 1 : null;`, 8000);
        await pause(300);
      };
      interface Dialog {
        title: string;
        format: string;
        formats: string[];
        advancedOpen: boolean;
        advancedSummary: string;
        drawingOnly: boolean;
        drawingOnlyLabel: string;
        drawingOnlyInAdvanced: boolean;
        download: string;
      }
      const dialogNow = (): Promise<Dialog> =>
        ev(
          next,
          `const root = ${M}; const box = ${only}; const adv = ${advanced};
           return { title: __flat(root.querySelector('.form-header h2')),
             format: [...root.querySelectorAll('.format-toggle button')].filter((b) => b.classList.contains('active')).map(__flat).join(' | '),
             formats: [...root.querySelectorAll('.format-toggle button')].map(__flat),
             advancedOpen: !!adv?.open,
             advancedSummary: __flat(adv?.querySelector('summary')),
             drawingOnly: !!box?.checked,
             drawingOnlyLabel: __flat(root.querySelector('label[for="svg-drawing-only"]')),
             drawingOnlyInAdvanced: !!box && !!adv && adv.contains(box),
             download: __flat(root.querySelector('.download-btn')) };`,
        );
      /** Drawing only turned on or off with its own checkbox, the section opened first. */
      const setDrawingOnly = async (want: boolean): Promise<void> => {
        if (!(await ev<boolean>(next, `return !!${advanced}?.open;`))) await click(next, `${advanced}.querySelector('summary')`);
        await poll(next, `return ${advanced}?.open ? 1 : null;`, 8000);
        await pause(300);
        if ((await ev<boolean>(next, `return !!${only}?.checked;`)) !== want) await click(next, only);
        await poll(next, `return ${only}?.checked === ${want} ? 1 : null;`, 8000);
        await pause(400);
      };
      interface Exported {
        name: string;
        characters: number;
        text: string;
        broken: boolean;
        svg: Record<string, string>;
        /** Every element with a layer's name, as "tag name", a text layer's lines once. */
        layers: string[];
        /** The children of the <svg>, as "tag name" or tag#id. */
        children: string[];
        paths: Record<string, string>;
        /** Each layer's path, attribute by attribute, its data left out. */
        attributes: Record<string, Record<string, string>>;
        /** Every element under the <svg> that isn't a layer's, as tag#id. */
        others: string[];
        /** Every element that draws: paths, shapes, text, images. */
        drawing: string[];
        status: string;
      }
      const NOTHING: Exported = { name: '(nothing was written)', characters: 0, text: '', broken: true, svg: {}, layers: [], children: [], paths: {}, attributes: {}, others: [], drawing: [], status: '' };
      /** The Download button, pressed; the file it wrote, read. */
      const download = async (): Promise<Exported> => {
        const before = await ev<number>(next, `return (window.__saved ?? []).length;`);
        await click(next, `${M}.querySelector('.download-btn')`);
        await poll(next, `return (window.__saved ?? []).length > ${before} ? 1 : null;`, 60_000);
        await pause(300);
        const file =
          (await ev<Exported | null>(
            next,
            `const saved = (window.__saved ?? [])[${before}];
             const status = __flat(${M}.querySelector('.export-status'));
             if (!saved) return null;
             const doc = new DOMParser().parseFromString(saved.text, 'image/svg+xml');
             const attrs = (el) => Object.fromEntries([...el.attributes].filter((a) => a.name !== 'd').map((a) => [a.name, a.value]));
             const named = [...doc.querySelectorAll('[data-layer-name]')];
             const layers = []; for (const el of named) { const one = el.tagName + ' ' + el.getAttribute('data-layer-name'); if (layers[layers.length - 1] !== one) layers.push(one); }
             return { name: saved.name, characters: saved.text.length, text: saved.text, broken: !!doc.querySelector('parsererror'), status,
               svg: attrs(doc.documentElement),
               layers,
               children: [...doc.documentElement.children].map((el) => el.hasAttribute('data-layer-name') ? el.tagName + ' ' + el.getAttribute('data-layer-name') : el.tagName + (el.id ? '#' + el.id : '')),
               paths: Object.fromEntries(named.filter((el) => el.tagName === 'path').map((el) => [el.getAttribute('data-layer-name'), el.getAttribute('d') ?? ''])),
               attributes: Object.fromEntries(named.filter((el) => el.tagName === 'path').map((el) => [el.getAttribute('data-layer-name'), attrs(el)])),
               others: [...doc.documentElement.querySelectorAll('*')].filter((el) => !el.hasAttribute('data-layer-name')).map((el) => el.tagName + (el.id ? '#' + el.id : '')),
               drawing: [...doc.documentElement.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, text, image, use')].map((el) => el.tagName + ' ' + (el.getAttribute('data-layer-name') ?? '(no layer)')) };`,
          )) ?? { ...NOTHING, status: await ev<string>(next, `return __flat(${M}.querySelector('.export-status'));`).catch(() => '') };
        return file;
      };
      const brief = (file: Exported): Record<string, unknown> => ({ name: file.name, characters: file.characters, svg: file.svg, children: file.children, layers: file.layers, attributes: file.attributes, others: file.others, drawing: file.drawing, status: file.status });

      // 1. The hand-off's first step, with main shown: Export, SVG, Drawing only, Download.
      const openedBy = await openExport();
      const dialog = await dialogNow();
      await setDrawingOnly(true);
      const withOnly = await dialogNow();
      check(
        'the hand-off’s first step is there to follow: Export is in the workspace’s menu, its dialog opens with SVG as the format, "Drawing only" is a checkbox under "Advanced Export Settings", and the button reads Download',
        openedBy.by.startsWith('the breadcrumb') &&
          openedBy.item.startsWith('Export') &&
          dialog.format.startsWith('SVG') &&
          withOnly.drawingOnlyLabel === 'Drawing only' &&
          withOnly.advancedSummary.toLowerCase() === 'advanced export settings' &&
          withOnly.drawingOnlyInAdvanced &&
          withOnly.drawingOnly &&
          withOnly.download.startsWith('Download') &&
          /Open the `⋮` menu and choose \*\*Export\*\*, with \*\*SVG\*\* as the format\. Open \*\*Advanced Export Settings\*\*, turn on \[\*\*Drawing only\*\*\]/.test(told),
        { openedBy, dialog, withOnly },
      );
      note('the workspace’s menu button, as the page has it (the post writes it "⋮")', openedBy);
      const file = await download();
      if (file.text) {
        exported = { path: join(SCRATCH, file.name.replace(/[^\w.-]/g, '_')), name: file.name };
        writeFileSync(exported.path, file.text);
      }
      check(
        `the file is named for the workspace and the program, as the post says: in a workspace named ${NAME} it is \`${NAME.toLowerCase()}--main.svg\``,
        slugNow !== null && file.name === `${slugNow}--main.svg` && file.name === `${NAME.toLowerCase()}--main.svg` && says(`In a workspace named ${NAME} the file is \`${NAME.toLowerCase()}--main.svg\`.`).test(told),
        { slug: slugNow, name: file.name },
      );
      check(
        'the file holds the three layers and nothing else: three paths, paper, valley and mountain, in that order, the only things in it that draw; no background, no line of text, no group, no definitions',
        !file.broken &&
          same(file.children, ['path paper', 'path valley', 'path mountain']) &&
          same(file.layers, ['path paper', 'path valley', 'path mountain']) &&
          same(file.drawing, ['path paper', 'path valley', 'path mountain']) &&
          file.others.length === 0 &&
          !file.text.includes('pathogen.studio') &&
          /so that the file\s+holds the three layers and nothing else/.test(told),
        brief(file),
      );
      const everyStroke = [...file.text.matchAll(/\bstroke="([^"]*)"/g)].map((found) => found[1]);
      const commands = [...new Set(Object.values(file.paths).flatMap((d) => d.match(/[A-Za-z]/g) ?? []))].sort();
      check(
        `in that file every stroke is exactly ${STROKES.paper}, ${STROKES.mountain} or ${STROKES.valley} (the paper’s edge, the mountain folds, the valley folds), no path has a curve in it (moves, lines and a close only), and none carries an opacity, which the simulator would read as a fold’s angle`,
        same(Object.fromEntries(LAYERS.map((layer) => [layer, file.attributes[layer]?.stroke])), STROKES) &&
          everyStroke.length === 3 &&
          everyStroke.every((stroke) => Object.values(STROKES).includes(stroke)) &&
          commands.length > 0 &&
          commands.every((letter) => 'MLHVZmlhvz'.includes(letter)) &&
          !/opacity/.test(file.text),
        { everyStroke, commands, attributes: file.attributes },
      );
      check(
        `the file’s paths are the path data compile:samples wrote for main.pathogen, to the letter, and it gives its size in plain numbers, ${fact('sheets', 'sampler', 'page')}, as "Still missing" says`,
        LAYERS.every((layer) => file.paths[layer] === attrOf(mainDrawing, layer, 'd')) &&
          file.svg.viewBox === `0 0 ${fact('sheets', 'sampler', 'page').split(' by ').join(' ')}` &&
          `${file.svg.width} by ${file.svg.height}` === fact('sheets', 'sampler', 'page') &&
          /a file exported with Drawing only gives its size in plain numbers/.test(told),
        { svg: file.svg, paths: Object.fromEntries(LAYERS.map((layer) => [layer, `${file.paths[layer]?.length} characters, ${attrOf(mainDrawing, layer, 'd').length} on disk`])) },
      );
      await closeExport();
      note('the Export dialog and the file it wrote', { openedBy, asItOpens: dialog, withDrawingOnly: withOnly, file: { ...brief(file), keptAt: exported ? exported.path.replace(`${ROOT}/`, '') : '(nothing was written)' } });

      // 2. The first mistake, typed into parts/waterbomb.pathogen with main shown.
      const treeRow = (path: string): string => `__deep('file-tree').shadowRoot.querySelector('[role="treeitem"][data-path="${path}"]')`;
      const EDITOR = `__deep('code-editor-pane')`;
      const CM = `${EDITOR}._editor`;
      await click(next, treeRow(UNIT));
      await poll(next, `return ${EDITOR}?.activePath === ${JSON.stringify(UNIT)} ? 1 : null;`, 10_000);
      await pause(600);
      /**
       * A change typed as a person types it: a click just after `taken` on the one line that
       * reads `line`, that many Backspaces, and `typed`. What the editor holds afterwards.
       */
      const retype = async (line: string, taken: string, typed: string): Promise<string> => {
        const doc = await ev<string>(next, `return ${CM}.state.doc.toString();`);
        if (doc.split(line).length !== 2) return `(the editor doesn't hold the line "${line.trim()}" exactly once)`;
        const at = doc.indexOf(line) + line.indexOf(taken) + taken.length;
        await ev(next, `const view = ${CM}; view.scrollDOM.scrollTop = Math.max(0, view.lineBlockAt(${at}).top - 200); return 1;`);
        await pause(400);
        const spot = await ev<{ x: number; y: number }>(next, `const c = ${CM}.coordsAtPos(${at}); return { x: c.left, y: (c.top + c.bottom) / 2 };`);
        await next.mouse.click(spot.x, spot.y);
        const caret = await ev<number>(next, `return ${CM}.state.selection.main.head;`);
        if (caret !== at) return `(the click put the caret at ${caret}, not ${at})`;
        for (let i = 0; i < taken.length; i++) await next.keyboard.press('Backspace');
        await next.keyboard.type(typed);
        await pause(300);
        if (await ev<boolean>(next, `return !!${CM}.dom.querySelector('.cm-tooltip-autocomplete');`)) await next.keyboard.press('Escape');
        return ev<string>(next, `return ${CM}.state.doc.toString();`);
      };
      const atRest = async (): Promise<void> => {
        await pause(1200);
        await poll(next, `const status = ${store}.get('compilationStatus'); return status === 'idle' || status === 'error' ? 1 : null;`, 60_000);
        await pause(1500);
      };
      const spineTyped = await retype(SPINE, 'mountain', 'valley');
      await poll(next, `return ${store}.get('compilationStatus') === 'error' ? 1 : null;`, 30_000);
      await atRest();
      const spine = await signs();
      const lastDrawing = await previewIs(mainDrawing);
      const faded = await ev<{ opacity: string; filter: string }>(next, `const frame = __deep('svg-preview-pane').shadowRoot.querySelector('#preview-frame'); const style = getComputedStyle(frame); return { opacity: style.opacity, filter: style.filter };`);
      await next.screenshot({ path: join(SCRATCH, 'workspace-spine-a-valley.png') });
      check(
        'the first mistake, typed into the unit’s module with main shown (the first `\'mountain\'` made `\'valley\'`): the error panel shows, and its own words are the post’s listing ("the error panel says:"), line for line and to the letter: the file, "Line 231:" and the message, and the "called from" line',
        spineTyped === unitModule.replace(SPINE, SPINE_CHANGED) &&
          QUOTED !== null &&
          spine.status === 'error' &&
          spine.panel !== null &&
          spine.panel.who === QUOTED.file &&
          spine.panel.error === `Line ${QUOTED.line}: ${QUOTED.message}` &&
          same(spine.panel.steps, [`called from ${QUOTED.caller} line ${QUOTED.callerLine}`]) &&
          [spine.panel.who, spine.panel.error, ...spine.panel.steps].join('\n') === panelListing,
        { typedAsWanted: spineTyped === unitModule.replace(SPINE, SPINE_CHANGED), thePanelSays: spine.panel ? [spine.panel.who, spine.panel.error, ...spine.panel.steps] : null, thePostsListing: panelListing.split('\n'), status: spine.status },
      );
      check(
        'and the preview is as the post says: it keeps the last drawing (the sheet, path for path), faded, under the words "Stale preview"',
        spine.stale && lastDrawing.same && Number(faded.opacity) < 0.8 && spine.staleWords.includes('Stale preview') && /The preview keeps the last drawing, faded, under the words "Stale preview", and the error panel says:/.test(told),
        { markedStale: spine.stale, itsLabel: spine.staleWords, faded, theLastDrawingIsTheSheet: lastDrawing.same },
      );
      note('the first mistake, main shown: the red dots (none is on the chip, since the program shown is the one that fails) and the tabs', { chipDot: spine.chipDot, treeDots: spine.treeDots, tabs: spine.tabs });
      const spineBack = await retype(SPINE_CHANGED, 'valley', 'mountain');
      await atRest();
      const mended = await signs();
      check(
        'put right again ("Put the unit right again"), main draws as before: no error panel, no stale mark, no red dot, and the preview is the sheet',
        spineBack === unitModule && mended.status === 'idle' && mended.panel === null && !mended.stale && mended.chipDot === null && mended.treeDots.length === 0 && (await previewIs(mainDrawing)).same,
        { typedBack: spineBack === unitModule, mended },
      );

      // 3. The second program, chosen on the chip; then the second mistake.
      await choose(CHECK);
      const sound = await previewIs(checkDrawing);
      const chipCheck = await chipNow();
      check(
        `check chosen on the chip: the preview is the drawing compile:samples wrote for check.pathogen, ${sampler('points checked')} dots and no ring, "0 of them break a rule.", and the chip reads "check"`,
        sound.same && chipCheck.name === 'check' && piecesOf(sound.data.passes ?? '') === Number(sampler('points checked')) && (sound.data.fails ?? '') === '' && same(sound.texts, textsOf(checkDrawing)),
        { ...sound, data: undefined, chip: chipCheck.name, dots: piecesOf(sound.data.passes ?? '') },
      );
      const movedTyped = await retype(MOVED, 'row % 2', '0');
      await poll(next, `const doc = ${PREVIEW}; return doc && [...doc.querySelectorAll('#preview-layers text')].some((t) => __flat(t).startsWith('${broken(STACKED_CASE, 'points checked')} points')) ? 1 : null;`, 60_000);
      await atRest();
      // The dots wait on main's own compile, which comes after check's.
      await poll(next, `return ${CHIP}?.querySelector('.pick .pick-err') && __deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"].has-error').length >= 2 ? 1 : null;`, 20_000);
      await rest();
      const stacked = await signs();
      const rings = await ev<{ texts: string[]; dots: number[][]; rings: number[][]; line: number; lineText: string; activeLine: string }>(
        next,
        `const doc = ${PREVIEW}; const centres = (d) => [...(d ?? '').matchAll(/M (-?[\\d.]+) (-?[\\d.]+) a (-?[\\d.]+) /g)].map((m) => [Number(m[1]) + Number(m[3]), Number(m[2])]);
         const view = ${CM}; const head = view.state.selection.main.head; const line = view.state.doc.lineAt(head);
         return { texts: [...doc.querySelectorAll('#preview-layers text')].map((t) => __flat(t)),
           dots: centres(doc.querySelector('#preview-layers [data-layer-name="passes"]')?.getAttribute('d')), rings: centres(doc.querySelector('#preview-layers [data-layer-name="fails"]')?.getAttribute('d')),
           line: line.number, lineText: line.text, activeLine: view.dom.querySelector('.cm-activeLine')?.textContent ?? '' };`,
      );
      await next.screenshot({ path: join(HERE, 'post-workspace-check.png') });
      // Where the marks are, in steps of the sheet's grid.
      const stepNow = Number(sampler('step'));
      const gridOf = (points: number[][]): string[] => points.map(([x, y]) => `${(x - BORDER) / stepNow}, ${(y - BORDER) / stepNow}`);
      const ringRows = [...new Set(gridOf(rings.rings).map((point) => point.split(', ')[1]))].sort();
      const ringsToARow = ringRows.map((row) => gridOf(rings.rings).filter((point) => point.endsWith(`, ${row}`)).length);
      const dotsAtCentres = gridOf(rings.dots).every((point) => point.split(', ').every((n) => Number(n) % 2 === 1));
      check(
        `the second mistake, typed with check shown (\`${MOVED.trim()}\` made \`${MOVED_CHANGED.trim()}\`): check draws ${broken(STACKED_CASE, 'points checked')} points, ${broken(STACKED_CASE, 'points that fail')} of them failing, with the four lines of text the second screenshot’s alt text quotes (and facts.json holds)`,
        movedTyped === unitModule.replace(MOVED, MOVED_CHANGED) &&
          stacked.program === CHECK &&
          stacked.status === 'idle' &&
          stacked.panel === null &&
          alt2.includes(`"${rings.texts.join(' ')}"`) &&
          same(rings.texts, stackedWords) &&
          rings.dots.length + rings.rings.length === Number(broken(STACKED_CASE, 'points checked')) &&
          rings.rings.length === Number(broken(STACKED_CASE, 'points that fail')),
        { typedAsWanted: movedTyped === unitModule.replace(MOVED, MOVED_CHANGED), texts: rings.texts, factsJson: stackedWords, dots: rings.dots.length, rings: rings.rings.length, status: stacked.status, panel: stacked.panel },
      );
      check(
        'the picture is the one the alt text and the post describe: a green dot on each of the sixteen units’ centres, and an orange ring on every point of the three lines between rows, seven to a line ("At 2, 2" among them)',
        rings.dots.length === 16 && dotsAtCentres && new Set(gridOf(rings.dots)).size === 16 && same(ringRows, ['2', '4', '6']) && same(ringsToARow, [7, 7, 7]) && gridOf(rings.rings).includes('2, 2'),
        { dots: gridOf(rings.dots), rings: gridOf(rings.rings) },
      );
      check(
        `the changed line is line ${movedLine} of the file in the editor, and it is the editor’s highlighted line; the unit’s module is open in a second tab, beside main`,
        rings.line === movedLine && rings.lineText === MOVED_CHANGED && rings.activeLine === MOVED_CHANGED && stacked.tabs === 'main, waterbomb (open)' && says(`its line ${movedLine}, "let moved = 0;", highlighted`).test(told) && /open in a second tab of the editor/.test(told),
        { line: rings.line, lineText: rings.lineText, activeLine: rings.activeLine, tabs: stacked.tabs },
      );
      check(
        'three red dots show for the other program’s error, as the post says: one on the chip, one on main.pathogen in the tree and one on the kit file, parts/creases.pathogen, and nowhere else; no error panel shows while check is the program shown',
        stacked.chipDot !== null &&
          red(stacked.chipDot.colour) &&
          same(stacked.treeDots.map((dot) => dot.path).sort(), [KIT, MAIN].sort()) &&
          stacked.treeDots.every((dot) => red(dot.colour)) &&
          stacked.panel === null &&
          !stacked.stale &&
          /The three red dots in the picture are the workspace reporting on the other program/.test(told) &&
          /The dots in the tree say where: on `main\.pathogen`, and on the kit file whose `assert` stopped it/.test(told),
        { chipDot: stacked.chipDot, treeDots: stacked.treeDots, panel: stacked.panel },
      );
      note('the three red dots’ words, as hovering each shows them (each is its element’s title)', {
        onTheChip: stacked.chipDot?.words ?? '(no dot)',
        ...Object.fromEntries(stacked.treeDots.map((dot) => [`on ${dot.path} in the tree`, dot.words])),
      });
      check(
        'the dots’ words say what the post says they mean: the chip’s, that another program has an error; main.pathogen’s, that its error is in the kit file, at the line of the assert; the kit file’s, that main.pathogen fails there',
        stacked.chipDot?.words === 'Another program has an error' &&
          stacked.treeDots.find((dot) => dot.path === MAIN)?.words === `Error in ${KIT} line ${lineOf(kit, 'assert(here.byCount,')}` &&
          stacked.treeDots.find((dot) => dot.path === KIT)?.words === `${MAIN} fails here, line ${lineOf(kit, 'assert(here.byCount,')}` &&
          /the dot on the chip says a program you aren't looking at has an error/.test(told),
        { chipDot: stacked.chipDot?.words, treeDots: stacked.treeDots.map((dot) => `${dot.path}: ${dot.words}`) },
      );

      // 4. Bricks put back, as the hand-off's first step says.
      const movedBack = await retype(MOVED_CHANGED, '0', 'row % 2');
      await poll(next, `const doc = ${PREVIEW}; return doc && [...doc.querySelectorAll('#preview-layers text')].some((t) => __flat(t).startsWith('${sampler('points checked')} points')) ? 1 : null;`, 60_000);
      await atRest();
      await poll(next, `return !${CHIP}?.querySelector('.pick .pick-err') && __deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"].has-error').length === 0 ? 1 : null;`, 20_000);
      const restored = await signs();
      const soundAgain = await previewIs(checkDrawing);
      check(
        'with bricks put back as it was, check draws its 35 dots again and the three red dots are gone',
        movedBack === unitModule && soundAgain.same && restored.chipDot === null && restored.treeDots.length === 0 && restored.panel === null && restored.status === 'idle',
        { typedBack: movedBack === unitModule, restored, drawing: { ...soundAgain, data: undefined } },
      );
      // "Export takes the program the preview shows": with check shown, the file is check's.
      await openExport();
      const forCheck = await dialogNow();
      const second = await download();
      await closeExport();
      check(
        '"Export takes the program the preview shows": with check chosen, the file is named for check and holds check’s layers, not the sheet’s',
        !second.broken && second.name === `${slugNow}--check.svg` && second.layers.includes('path passes') && !second.layers.includes('path valley') && /Export takes the program the preview shows/.test(told),
        { dialog: forCheck, file: brief(second) },
      );
      await choose(MAIN);
      const mainAgain = await previewIs(mainDrawing);
      check('main chosen on the chip again, the preview is the sheet, as the hand-off’s first step leaves it', mainAgain.same && (await chipNow()).name === 'main', { ...mainAgain, data: undefined });
    } catch (error) {
      check('the workspace’s steps ran to their end', false, String((error as Error).stack ?? error).slice(0, 1200));
      await next.screenshot({ path: join(SCRATCH, 'workspace-failed.png') }).catch(() => undefined);
    } finally {
      if (heard.length) note('what the New Workspace page and the workspace said while this ran (console errors, answers of 400 or more)', heard);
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
        check('the workspace this check made is deleted again', false, 'no workspace was made, or its id was never read: look for one named Waterbomb');
      }
      await next.close().catch(() => undefined);
    }
    from.stop();
    await from.page.close();
  }
}

// The recording, each way the post is served, at a desk's width and a phone's, in both themes.
for (const where of ['the static page', 'the app’s view'] as const) {
  for (const theme of ['light', 'dark']) {
    await recording(where, theme, DESKTOP, 'a desk’s width', where === 'the static page' && theme === 'light');
    await recording(where, theme, NARROW, 'a phone’s width');
  }
}

await browser.close();

// The file the playground exported, in Origami Simulator, by b7/fold-in-simulator.ts. With
// --no-record that script writes its results file again with no recording in it, so the
// file is read just before and put back just after, byte for byte.
if (!exported) {
  check('Origami Simulator reads the file the playground exported', false, 'no file was exported: the workspace’s steps didn’t reach the download');
} else {
  const kept = readFileSync(RESULTS);
  const keptImported = (JSON.parse(kept.toString('utf8')) as Simulated).imported;
  const ours = exported.path.replace(`${ROOT}/`, '');
  const ran = spawnSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b7', 'fold-in-simulator.ts'), '--svg', exported.path, '--no-record'], { encoding: 'utf8', timeout: 300_000 });
  const written = existsSync(RESULTS) ? readFileSync(RESULTS, 'utf8') : '';
  const read2 = ((): Simulated | null => {
    try {
      return JSON.parse(written) as Simulated;
    } catch {
      return null;
    }
  })();
  // Only a file this run wrote is put back: if another run of that script wrote it
  // meanwhile, it is left alone.
  const wroteOurs = read2 !== null && read2.file === ours;
  if (wroteOurs) writeFileSync(RESULTS, kept);
  const back = readFileSync(RESULTS).equals(kept);
  check(
    `Origami Simulator reads the file the playground exported (${exported.name}) with no warning and no dialog left open: ${keptImported.valleys} valley, ${keptImported.mountains} mountain and ${keptImported.borders} border edges and ${keptImported.faces} faces, none read as anything else, the same as it made of the command line’s file (fold-in-simulator-results.json); the valley folds are all the program drew and the faces all the creases cut the sheet into (facts.json)`,
    ran.status === 0 &&
      wroteOurs &&
      read2 !== null &&
      same(read2.imported, keptImported) &&
      read2.imported.warning === '' &&
      read2.imported.dialogs.length === 0 &&
      read2.imported.valleys === 64 &&
      read2.imported.mountains === 66 &&
      read2.imported.borders === 28 &&
      read2.imported.faces === 96 &&
      read2.imported.valleys === samplerPieces('valley') &&
      String(read2.imported.faces) === sampler('faces the creases cut the sheet into') &&
      (ran.stdout ?? '').includes(`imported: ${keptImported.mountains} mountain, ${keptImported.valleys} valley and ${keptImported.borders} border edges; ${keptImported.faces} faces`),
    { status: ran.status, stdout: (ran.stdout ?? '').slice(-900), stderr: (ran.stderr ?? '').slice(-400), fromTheExportedFile: read2?.imported ?? null, fromTheCommandLinesFile: keptImported },
  );
  check('fold-in-simulator-results.json is put back as it was before that run, byte for byte, its recording’s entry with it', back, { wroteOurs, bytesBefore: kept.length, bytesNow: readFileSync(RESULTS).length });
  note('what Origami Simulator made of the exported file', { file: ours, said: (ran.stdout ?? '').trim().split('\n'), imported: read2?.imported ?? null, stops: read2?.stops ?? null, itsConsole: read2?.said ?? null });
}

check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify([...results, ...notes], null, 2)}\n`);
console.log(`\n${results.length - failures} of ${results.length} checks pass`);
if (failures > 0) process.exitCode = 1;
