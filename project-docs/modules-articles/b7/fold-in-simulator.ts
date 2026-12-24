// Opens the origami post's crease pattern in Origami Simulator (origamisimulator.org, by
// Amanda Ghassaei; MIT licence) the way a reader would, and records it folding.
//
//   npx tsx project-docs/modules-articles/b7/fold-in-simulator.ts [--svg <file>] [--no-record]
//
// What it does, with the page's own controls:
//   1. chooses the SVG in the page's file input (File > Import…) and presses "Import SVG"
//      in the dialog that follows;
//   2. opens the Pattern tab, then the Simulation tab;
//   3. drags the Fold Percent slider from Flat to nearly Folded.
// It reads back what the simulator made of the file (how many mountain, valley and border
// edges, any warning it showed) and writes that to fold-in-simulator-results.json: the page
// check compares those counts with the pattern the program drew.
//
// The recording is the page as a visitor sees it: pictures of it taken while the steps run,
// put together at the speed they happened by ffmpeg (which has to be on the PATH, with
// libx264), as an MP4 any browser plays:
//   website/blog/images/a-crease-pattern-that-checks-itself-fold.mp4
//   website/blog/images/a-crease-pattern-that-checks-itself-fold.png   (the still shown before it plays)
//
// The SVG is the one the command line writes for main.pathogen unless --svg names another:
// docs/exporting.md says the playground's "Drawing only" export holds the same layers, and
// b7/verify-post.ts puts the file the playground really exports through this same import.
//
// Nothing of the project is sent anywhere: the simulator reads the file in the page.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command } from 'commander';
import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const PROGRAM = 'website/blog/samples/post70/04-waterbomb/main.pathogen';
const SIMULATOR = 'https://origamisimulator.org/';
const IMAGES = resolve(ROOT, 'website/blog/images');
const NAME = 'a-crease-pattern-that-checks-itself-fold';
const VIEW = { width: 960, height: 640 };
/** Frames a second in the recording. */
const FPS = 20;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** What the simulator holds after an import: its own count of each kind of edge. */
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

async function readImported(page: Page): Promise<Imported> {
  return page.evaluate(() => {
    const g = (window as unknown as { globals: Record<string, any> }).globals;
    const fold = g.pattern.getFoldData(false);
    const kinds: string[] = fold?.edges_assignment ?? [];
    const count = (letter: string) => kinds.filter((kind) => kind === letter).length;
    return {
      warning: ((document.querySelector('#warningMessage') as HTMLElement | null)?.innerText ?? '').trim(),
      dialogs: [...document.querySelectorAll('.modal')].filter((m) => getComputedStyle(m).display !== 'none').map((m) => m.id),
      vertices: fold?.vertices_coords?.length ?? null,
      faces: fold?.faces_vertices?.length ?? null,
      mountains: count('M'),
      valleys: count('V'),
      borders: count('B'),
      facets: count('F'),
      others: kinds.filter((kind) => !'MVBF'.includes(kind)).length,
    };
  });
}

/** Where the bottom slider's track is, and the x for a fold percent on it. */
async function sliderAt(page: Page, percent: number): Promise<{ x: number; y: number }> {
  const track = await page.evaluate(() => {
    const el = document.querySelector('#creasePercentBottom .ui-slider') as HTMLElement;
    const box = el.getBoundingClientRect();
    return { left: box.left, width: box.width, middle: box.top + box.height / 2 };
  });
  return { x: track.left + (track.width * percent) / 100, y: track.middle };
}

const foldPercentShown = (page: Page): Promise<string> =>
  page.evaluate(() => (document.querySelector('#foldPercentSimple') as HTMLElement | null)?.innerText ?? '');

const strainShown = (page: Page): Promise<string> =>
  page.evaluate(() => ((document.querySelector('#globalError') as HTMLElement | null)?.innerText ?? '').trim());

const program = new Command();
program
  .name('fold-in-simulator')
  .description("Open the origami post's crease pattern in Origami Simulator and record it folding.")
  .option('--svg <file>', 'the SVG to open (default: main.pathogen, compiled by the command line)')
  .option('--no-record', 'check the import and the fold, and write no recording')
  .action(async (opts: { svg?: string; record: boolean }) => {
    let svg = opts.svg ? resolve(opts.svg) : '';
    if (!svg) {
      svg = resolve(ROOT, 'tmp/b7/fold-main.svg');
      mkdirSync(dirname(svg), { recursive: true });
      const made = spawnSync('npx', ['tsx', 'src/cli.ts', PROGRAM, `--output-svg-file=${svg}`, '-o', resolve(ROOT, 'tmp/b7/fold-main.path.txt')], {
        cwd: ROOT,
        encoding: 'utf8',
      });
      if (made.status !== 0) throw new Error(`the command line could not compile ${PROGRAM}:\n${made.stderr}`);
    }
    console.log(`the file: ${svg} (${statSync(svg).size} bytes)`);

    const browser = await puppeteer.launch({
      headless: true,
      args: [`--window-size=${VIEW.width},${VIEW.height}`, '--ignore-gpu-blocklist', '--use-angle=metal'],
    });
    const page = await browser.newPage();
    await page.setViewport({ ...VIEW, deviceScaleFactor: 1 });
    // tsx wraps a named function in a helper the page doesn't have.
    await page.evaluateOnNewDocument('window.__name = (fn) => fn');
    const said: string[] = [];
    page.on('pageerror', (error) => said.push(`page error: ${(error as Error).message}`));
    page.on('console', (message) => {
      if (message.type() === 'warn') said.push(`warning: ${message.text()}`);
    });

    await page.goto(SIMULATOR, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => !!(window as unknown as { globals?: { pattern?: unknown } }).globals?.pattern, { timeout: 60000 });
    // The page opens on an example of its own and lets it settle.
    await wait(4000);

    // The recording: a picture of the page as often as the browser gives one, each with the
    // time it was taken, while the steps below go on. (puppeteer's own screencast writes
    // WebM, which this machine's ffmpeg can't.)
    const framesDir = resolve(ROOT, 'tmp/b7/frames');
    rmSync(framesDir, { recursive: true, force: true });
    mkdirSync(framesDir, { recursive: true });
    const taken: { file: string; at: number }[] = [];
    let recording = false;
    const takePictures = async (): Promise<void> => {
      while (recording) {
        const at = Date.now();
        const file = resolve(framesDir, `taken-${String(taken.length).padStart(5, '0')}.jpg`);
        await page.screenshot({ path: file as `${string}.jpg`, type: 'jpeg', quality: 93 });
        taken.push({ file, at });
        await wait(Math.max(0, 1000 / FPS - (Date.now() - at)));
      }
    };

    // 1. Import. The page's own file input, then the dialog's own button. The recording
    // starts once the dialog is up, so it opens on the import and not on the example the
    // simulator shows a visitor first.
    const input = await page.$('#fileSelector');
    if (!input) throw new Error("the page has no #fileSelector: the simulator's markup has changed");
    await (input as unknown as { uploadFile: (path: string) => Promise<void> }).uploadFile(svg);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#importSettingsModal') as Element).display !== 'none', { timeout: 15000 });
    await wait(700);
    recording = opts.record;
    const camera = takePictures();
    await wait(1800);
    const tolerance = await page.evaluate(() => (document.querySelector('#vertTol') as HTMLInputElement | null)?.value ?? '');
    await page.click('#doSVGImport');
    await wait(3000);
    const imported = await readImported(page);
    console.log(`imported: ${imported.mountains} mountain, ${imported.valleys} valley and ${imported.borders} border edges; ${imported.faces} faces`);
    console.log(`  warning: ${imported.warning || '(none)'}; dialogs open: ${imported.dialogs.join(', ') || '(none)'}`);

    // 2. The pattern as the simulator read it, then the simulation.
    await page.click('#navPattern');
    await wait(2600);
    await page.click('#navSimulation');
    await wait(1200);

    // 3. The slider, by its handle: to Flat, then slowly to nearly Folded.
    const stops: { asked: number; shown: string; strain: string }[] = [];
    const handle = await page.evaluate(() => {
      const box = (document.querySelector('#creasePercentBottom .ui-slider-handle') as HTMLElement).getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    const flat = await sliderAt(page, 0);
    await page.mouse.move(flat.x, flat.y, { steps: 12 });
    await wait(1800);
    stops.push({ asked: 0, shown: await foldPercentShown(page), strain: await strainShown(page) });

    const LAST = 96;
    let still: Uint8Array | null = null;
    for (let percent = 1; percent <= LAST; percent++) {
      const at = await sliderAt(page, percent);
      await page.mouse.move(at.x, at.y);
      await wait(95);
      if (percent === 30 || percent === 60 || percent === LAST) {
        // Let the paper settle where the still and the readings are taken.
        await wait(percent === 60 ? 1500 : 700);
        stops.push({ asked: percent, shown: await foldPercentShown(page), strain: await strainShown(page) });
        if (percent === 60) still = await page.screenshot({ type: 'png' });
      }
    }
    await wait(1600);
    await page.mouse.up();
    await wait(400);
    recording = false;
    await camera;
    await browser.close();

    for (const stop of stops) console.log(`  fold ${stop.asked}%: the page shows ${stop.shown}%, strain ${stop.strain}`);
    if (said.length) console.log(`the page said:\n  ${said.join('\n  ')}`);

    const results = {
      simulator: SIMULATOR,
      file: svg.replace(`${ROOT}/`, ''),
      fileBytes: statSync(svg).size,
      mergeTolerance: tolerance,
      imported,
      stops,
      said,
      recording: null as null | { mp4: string; still: string; bytes: number; seconds: number | null },
    };

    if (opts.record) {
      if (!still) throw new Error('no still was taken');
      mkdirSync(IMAGES, { recursive: true });
      const mp4 = resolve(IMAGES, `${NAME}.mp4`);
      const png = resolve(IMAGES, `${NAME}.png`);
      writeFileSync(png, still);
      // One frame for every 1/FPS of a second of what happened: the latest picture taken by
      // then. So the recording runs at the speed the page did, however unevenly the
      // pictures came.
      const first = taken[0].at;
      const last = taken[taken.length - 1].at;
      let from = 0;
      let count = 0;
      for (let at = first; at <= last; at += 1000 / FPS) {
        while (from + 1 < taken.length && taken[from + 1].at <= at) from++;
        copyFileSync(taken[from].file, resolve(framesDir, `frame-${String(count).padStart(5, '0')}.jpg`));
        count++;
      }
      console.log(`${taken.length} pictures over ${((last - first) / 1000).toFixed(1)} s, as ${count} frames at ${FPS} a second`);
      // H.264 in yuv420p plays everywhere; faststart puts the index first, so it starts
      // before it has all arrived; no sound track.
      const made = spawnSync(
        'ffmpeg',
        ['-y', '-framerate', String(FPS), '-i', resolve(framesDir, 'frame-%05d.jpg'), '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4],
        { encoding: 'utf8' },
      );
      if (made.status !== 0) throw new Error(`ffmpeg could not write the MP4:\n${made.stderr.slice(-1500)}`);
      const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], { encoding: 'utf8' });
      const seconds = probe.status === 0 ? Number.parseFloat(probe.stdout) : null;
      results.recording = { mp4: mp4.replace(`${ROOT}/`, ''), still: png.replace(`${ROOT}/`, ''), bytes: statSync(mp4).size, seconds };
      console.log(`recording: ${results.recording.mp4}, ${(results.recording.bytes / 1024).toFixed(0)} KB, ${seconds?.toFixed(1)} s; still ${readFileSync(png).length} bytes`);
    }

    writeFileSync(resolve(HERE, 'fold-in-simulator-results.json'), `${JSON.stringify(results, null, 2)}\n`);

    const clean = imported.warning === '' && imported.dialogs.length === 0 && imported.others === 0 && imported.facets === 0;
    if (!clean) {
      console.log('NOT CLEAN: the simulator warned, left a dialog open, or read an edge as something other than a mountain, a valley or a border');
      process.exit(1);
    }
  });
program.parse();
