// A blog sample with several files, as the blog build reads it
// (scripts/lib/sample-files.ts; modules-articles notes 02 and 03): a folder
// inside a post's samples folder is a project, and every file in it that a
// workspace can hold goes with the sample's <mini-workspace>, for its code
// panel and for Open in Playground.

import { describe, expect, it } from 'vitest';

import {
  SAMPLE_LIMITS,
  SampleError,
  sampleFilesHtml,
  sampleProject,
  sampleRootOf,
} from '../scripts/lib/sample-files';

import type { SampleIo } from '../scripts/lib/sample-files';

const MAIN = 'import { gear } from "./parts/gears.pathogen";\nimport sizes from "./data/sizes.csv";\ngear(4);\n';
const GEARS = 'module;\n\nexport fn gear(r) {\n  circle(0, 0, r);\n}\n';
const SIZES = 'name,radius\ndrive,40\n';
const ROOT = 'samples/post58/gear-train';

/** A blog folder held in memory: each file by its path from the blog's folder; a number is a size with no text read. */
function io(files: Record<string, string | number>): SampleIo {
  return {
    list: async (folder) =>
      Object.keys(files)
        .filter((path) => path.startsWith(`${folder}/`))
        .map((path) => path.slice(folder.length + 1)),
    readText: async (path) => {
      const file = files[path];
      if (typeof file !== 'string') throw new Error(`${path} was read as text`);
      return file;
    },
    size: async (path) => {
      const file = files[path];
      return typeof file === 'number' ? file : Buffer.byteLength(file, 'utf-8');
    },
  };
}

const inRoot = (files: Record<string, string | number>): Record<string, string | number> =>
  Object.fromEntries(Object.entries(files).map(([path, file]) => [`${ROOT}/${path}`, file]));

describe('where a sample’s project starts', () => {
  it('a file straight in a post’s folder is a one-file sample; a folder inside it is a project', () => {
    expect(sampleRootOf('samples/post58/rings.pathogen')).toBeNull();
    expect(sampleRootOf('samples/post58/gear-train/main.pathogen')).toEqual({ root: ROOT, program: 'main.pathogen' });
    expect(sampleRootOf('samples/post58/gear-train/demos/train.pathogen')).toEqual({
      root: ROOT,
      program: 'demos/train.pathogen',
    });
    expect(sampleRootOf('elsewhere/rings.pathogen')).toBeNull();
  });

  it('a one-file sample has no project: nothing of its folder is read', async () => {
    const never: SampleIo = {
      list: async () => {
        throw new Error('listed');
      },
      readText: async () => '',
      size: async () => 0,
    };
    expect(await sampleProject('samples/post58/rings.pathogen', never)).toBeNull();
  });
});

describe('a sample’s files', () => {
  it('each file a workspace holds, with its kind: a program, a module, a data file, an SVG file, a font by its address', async () => {
    const project = await sampleProject(
      `${ROOT}/main.pathogen`,
      io(
        inRoot({
          'main.pathogen': MAIN,
          'parts/gears.pathogen': GEARS,
          'data/sizes.csv': SIZES,
          'art/ornament.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
          'fonts/Baumans-Regular.ttf': 40_000,
        }),
      ),
    );
    expect(project).toEqual({
      program: 'main.pathogen',
      main: 'main.pathogen',
      files: [
        { path: 'art/ornament.svg', text: '<svg xmlns="http://www.w3.org/2000/svg"/>', kind: 'svg' },
        { path: 'data/sizes.csv', text: SIZES, kind: 'data' },
        { path: 'main.pathogen', text: MAIN, kind: 'program' },
        { path: 'parts/gears.pathogen', text: GEARS, kind: 'library' },
      ],
      fonts: [
        {
          path: 'fonts/Baumans-Regular.ttf',
          url: `/blog/${ROOT}/fonts/Baumans-Regular.ttf`,
          size: 40_000,
        },
      ],
      // Nothing has drawn main.pathogen yet: no main.svg beside it.
      drawings: [],
    });
  });

  it('each program’s drawing, by its address: the embed shows the program a reader opens', async () => {
    const project = await sampleProject(
      `${ROOT}/main.pathogen`,
      io(
        inRoot({
          'main.pathogen': MAIN,
          'main.svg': '<svg/>',
          'demos/train.pathogen': 'circle(0, 0, 4);\n',
          'demos/train.svg': '<svg/>',
          // Not drawn yet: it has no drawing to show.
          'try.pathogen': 'circle(0, 0, 2);\n',
          'parts/gears.pathogen': GEARS,
          // Beside a module: a file of the project, not a drawing.
          'parts/gears.svg': '<svg id="art"/>',
        }),
      ),
    );
    expect(project?.drawings).toEqual([
      { program: 'demos/train.pathogen', url: `/blog/${ROOT}/demos/train.svg` },
      { program: 'main.pathogen', url: `/blog/${ROOT}/main.svg` },
    ]);
    // The drawings themselves stay out of the project's files.
    expect(project?.files.map((f) => f.path)).toEqual([
      'demos/train.pathogen',
      'main.pathogen',
      'parts/gears.pathogen',
      'parts/gears.svg',
      'try.pathogen',
    ]);
  });

  it('left out: a program’s own drawing, a kind a workspace doesn’t hold, and names that start with a dot', async () => {
    const project = await sampleProject(
      `${ROOT}/main.pathogen`,
      io(
        inRoot({
          'main.pathogen': MAIN,
          'main.svg': '<svg/>',
          'parts/gears.pathogen': GEARS,
          // Beside a module, not a program: an SVG file of the project, so it stays.
          'parts/gears.svg': '<svg id="art"/>',
          'fonts/OFL.txt': 'licence',
          'previews/main.png': 2000,
          '.DS_Store': 'x',
          '.cache/data.json': '{}',
        }),
      ),
    );
    expect(project?.files.map((f) => f.path)).toEqual(['main.pathogen', 'parts/gears.pathogen', 'parts/gears.svg']);
    expect(project?.fonts).toEqual([]);
  });

  it('the main: pathogen.json’s first program; without one, main.pathogen, else the first program by path', async () => {
    const two = { 'demos/train.pathogen': 'circle(0, 0, 4);\n', 'try.pathogen': 'circle(0, 0, 2);\n' };
    const listed = await sampleProject(
      `${ROOT}/demos/train.pathogen`,
      io(inRoot({ ...two, 'pathogen.json': '{ "entryPoints": ["try.pathogen", "demos/train.pathogen"] }' })),
    );
    expect([listed?.program, listed?.main, listed?.files.find((f) => f.kind === 'project')?.path]).toEqual([
      'demos/train.pathogen',
      'try.pathogen',
      'pathogen.json',
    ]);
    const unlisted = await sampleProject(`${ROOT}/try.pathogen`, io(inRoot(two)));
    expect(unlisted?.main).toBe('demos/train.pathogen');
    const conventional = await sampleProject(`${ROOT}/try.pathogen`, io(inRoot({ ...two, 'main.pathogen': MAIN })));
    expect(conventional?.main).toBe('main.pathogen');
  });
});

describe('a sample the build can’t publish stops it, naming the sample', () => {
  const failure = async (src: string, files: Record<string, string | number>): Promise<string> => {
    try {
      await sampleProject(src, io(inRoot(files)));
    } catch (err) {
      expect(err).toBeInstanceOf(SampleError);
      return (err as Error).message;
    }
    return 'no error';
  };

  it('a src that names a module, or a file that isn’t there', async () => {
    expect(await failure(`${ROOT}/parts/gears.pathogen`, { 'main.pathogen': MAIN, 'parts/gears.pathogen': GEARS })).toBe(
      `${ROOT}: parts/gears.pathogen is a module, which draws nothing. A sample's src names a program.`,
    );
    expect(await failure(`${ROOT}/mian.pathogen`, { 'main.pathogen': MAIN })).toBe(
      `${ROOT}: mian.pathogen isn't in the sample's folder.`,
    );
  });

  it('more files than a workspace holds: pathogen.json isn’t counted, fonts are', async () => {
    const files: Record<string, string | number> = { 'main.pathogen': MAIN, 'pathogen.json': '{}' };
    for (let i = 0; i < 18; i++) files[`data/t${i}.json`] = '[]';
    files['fonts/A.ttf'] = 10;
    // 20 of the workspace's own: the main, 18 tables and a font. pathogen.json is beside them.
    const atLimit = (await sampleProject(`${ROOT}/main.pathogen`, io(inRoot(files))))!;
    expect([atLimit.files.filter((f) => f.kind !== 'project').length, atLimit.fonts.length]).toEqual([19, 1]);
    files['fonts/B.ttf'] = 10;
    expect(await failure(`${ROOT}/main.pathogen`, files)).toBe(
      `${ROOT}: it holds 21 files, and a workspace holds at most 20, so Open in Playground couldn't make one.`,
    );
  });

  it('a file, or the sample’s text in all, larger than a page should carry', async () => {
    const big = 'x'.repeat(SAMPLE_LIMITS.fileBytes + 1);
    expect(await failure(`${ROOT}/main.pathogen`, { 'main.pathogen': MAIN, 'data/big.csv': big })).toBe(
      `${ROOT}: data/big.csv is 129 KB. A sample's file can be at most 128 KB: the post's page carries it.`,
    );
    const each = 'x'.repeat(SAMPLE_LIMITS.fileBytes);
    const message = await failure(`${ROOT}/main.pathogen`, {
      'main.pathogen': MAIN,
      'data/a.csv': each,
      'data/b.csv': each,
    });
    expect(message).toBe(`${ROOT}: its files hold 257 KB of text. A sample can hold at most 256 KB.`);
  });

  it('a pathogen.json that can’t be read, or whose first program isn’t one of the sample’s', async () => {
    expect(await failure(`${ROOT}/main.pathogen`, { 'main.pathogen': MAIN, 'pathogen.json': '{ nope' })).toMatch(
      new RegExp(`^${ROOT}: pathogen\\.json \\(${ROOT}\\)`),
    );
    expect(
      await failure(`${ROOT}/main.pathogen`, {
        'main.pathogen': MAIN,
        'parts/gears.pathogen': GEARS,
        'pathogen.json': '{ "entryPoints": ["parts/gears.pathogen"] }',
      }),
    ).toBe(`${ROOT}: pathogen.json lists parts/gears.pathogen first, which isn't a program of the sample.`);
  });
});

describe('the files as the embed’s child', () => {
  it('JSON in a script element nothing runs, which no text in a file can end early', async () => {
    const tricky = '// </script><script>alert(1)</script> a < b && c > d, $& and $$\ncircle(0, 0, 4);\n';
    const project = (await sampleProject(`${ROOT}/main.pathogen`, io(inRoot({ 'main.pathogen': tricky }))))!;
    const html = sampleFilesHtml(project);
    const open = '<script type="application/json" data-sample-files>';
    expect([html.startsWith(open), html.endsWith('</script>')]).toEqual([true, true]);
    const json = html.slice(open.length, -'</script>'.length);
    // Not one `<` inside: the element ends where the build ends it.
    expect(json.includes('<')).toBe(false);
    expect(JSON.parse(json)).toEqual(project);
    expect((JSON.parse(json) as typeof project).files[0].text).toBe(tricky);
  });
});

describe('the mockup’s sample, read from the repository', () => {
  it('the gear train: a program, a module and a table; its drawing and picture stay behind', async () => {
    const { promises: fs } = await import('node:fs');
    const { join } = await import('node:path');
    const top = join(__dirname, '..', 'project-docs', 'modules-articles', 'mockups-blog-samples-v1');
    // Read as if the folder sat in a post's samples: samples/post1/project/…
    const real: SampleIo = {
      list: async () =>
        (await fs.readdir(join(top, 'project'), { recursive: true, withFileTypes: true }))
          .filter((entry) => entry.isFile())
          .map((entry) => join(entry.parentPath, entry.name).slice(join(top, 'project').length + 1)),
      readText: async (path) => fs.readFile(join(top, path.replace('samples/post1/', '')), 'utf-8'),
      size: async (path) => (await fs.stat(join(top, path.replace('samples/post1/', '')))).size,
    };
    const project = await sampleProject('samples/post1/project/main.pathogen', real);
    expect(project?.files.map((f) => [f.path, f.kind])).toEqual([
      ['data/sizes.csv', 'data'],
      ['main.pathogen', 'program'],
      ['parts/gears.pathogen', 'library'],
    ]);
    expect([project?.main, project?.fonts]).toEqual(['main.pathogen', []]);
  });
});
