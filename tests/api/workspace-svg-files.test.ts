// SVG import, step 5: SVG files in a workspace, through the API
// (docs/workspace-files.md "SVG files", "Limits", "What travels"; note 118,
// decision 2). An SVG file is a kind of its own, `svg`: 5 MB, never a program,
// stored and carried as text the way a data file is. So a load sends its text
// while the data budget lasts (DATA_INLINE_BYTES, shared with data files) and
// defers the rest by hash, and every way a workspace's files travel (a copy, a
// snapshot, the review screen, a public page's source) hands on its text or
// its hash. Never an empty text for a file that has one: a client would take
// it for the file.
//
// The API doesn't read the file as SVG: the playground checks an upload with
// the reader before it sends it (step 6), and a file that isn't SVG fails at
// its import. The text is served as text/plain, never as an image.

import { describe, expect, it } from 'vitest';

import { MemoryR2 } from './memory-r2';
import { approve, call as harnessCall, makeHarness, send } from './publishing-harness';
import { handleApiRequest } from '../../website/api/router';
import { entryForText } from '../../website/api/workspace-files';
import { DATA_INLINE_BYTES } from '../../website/api/workspace-store';
import { mainSourceText, readApprovalSource } from '../../website/approval-source';
import { MemoryKV } from '../auth/helpers';

import type { Env } from '../../website/api/types';

function makeEnv(): Env {
  return {
    WORKSPACES: new MemoryKV(),
    THUMBNAILS: new MemoryR2(),
    USERS_DB: undefined as unknown as Env['USERS_DB'],
    ADMIN_TOKEN: 'admin-secret',
  };
}

interface Answer {
  status: number;
  data: Record<string, unknown>;
  text: string;
  headers: Headers;
}

async function call(env: Env, method: string, path: string, body?: unknown): Promise<Answer> {
  const res = await handleApiRequest(
    new Request(`https://api.pathogen.studio${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-User-Id': 'u1' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
    env,
    path.split('?')[0],
  );
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { status: res.status, data, text, headers: res.headers };
}

const MB = 1024 * 1024;
const MAIN = 'import plate from "./art/plate.svg";\nplate.toPathBlock().drawTo(0, 0);\n';
const PLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 120">
  <g id="cuts" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="20" cy="20" r="4"/>
  </g>
</svg>
`;

/** An SVG file of about `bytes`: real paths, each with its own number so two files differ. */
function svgOf(bytes: number, mark = 0): string {
  const path = (i: number): string => `<path id="p${mark}-${i}" d="M${i} 0L${i + 1} 1"/>\n`;
  const count = Math.ceil(bytes / path(100000).length);
  return `<svg xmlns="http://www.w3.org/2000/svg">\n${Array.from({ length: count }, (_, i) => path(i)).join('')}</svg>\n`;
}

interface LoadedFile {
  sha256: string;
  size: number;
  text?: string;
  deferred?: true;
  withheld?: true;
  unreadable?: true;
}

async function create(env: Env, files: Record<string, { text: string }>): Promise<string> {
  const res = await call(env, 'POST', '/workspace', { name: 'Plate', files, entryPoints: ['main.pathogen'] });
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  return res.data.id as string;
}

const filesOf = (answer: Answer): Record<string, LoadedFile> => answer.data.files as Record<string, LoadedFile>;

/** How each file came: its text's length, or `deferred`. Never anything else for a file that has text. */
const how = (files: Record<string, LoadedFile>): [string, number | string][] =>
  Object.entries(files).map(([path, f]) => [path, f.deferred === true ? 'deferred' : (f.text?.length ?? 'no text')]);

describe('a workspace holds SVG files', () => {
  it('created with one, a load sends its text; saved again by its hash, it is the same file', async () => {
    const env = makeEnv();
    const id = await create(env, { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: PLATE } });
    const loaded = filesOf(await call(env, 'GET', `/workspace/${id}`));
    const entry = await entryForText(PLATE);
    expect(loaded['art/plate.svg']).toEqual({ ...entry, text: PLATE });
    expect(loaded['main.pathogen'].text).toBe(MAIN);

    // An autosave names an unchanged file by the hash the load gave it.
    const saved = await call(env, 'PUT', `/workspace/${id}`, {
      files: { 'main.pathogen': { text: `${MAIN}// edited\n` }, 'art/plate.svg': { sha256: entry.sha256 } },
      entryPoints: ['main.pathogen'],
    });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    expect(filesOf(await call(env, 'GET', `/workspace/${id}`))['art/plate.svg']).toEqual({ ...entry, text: PLATE });
  });

  it('`.SVG` too; `.svgz` and an SVG inside another extension are not held', async () => {
    const env = makeEnv();
    const ok = await call(env, 'POST', '/workspace', {
      name: 'Kinds',
      files: { 'main.pathogen': { text: 'M 0 0' }, 'art/LOGO.SVG': { text: PLATE } },
      entryPoints: ['main.pathogen'],
    });
    expect(ok.status, JSON.stringify(ok.data)).toBe(201);
    const refused = await call(env, 'POST', '/workspace', {
      name: 'Packed',
      files: { 'main.pathogen': { text: 'M 0 0' }, 'art/logo.svgz': { text: PLATE } },
      entryPoints: ['main.pathogen'],
    });
    expect([refused.status, refused.data.error]).toEqual([
      400,
      '"art/logo.svgz": a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .yaml, .yml, .csv and .tsv), SVG files (.svg) and font files (.ttf, .otf, .woff and .woff2).',
    ]);
  });

  it('an SVG file is at most 5 MB, in UTF-8 bytes', async () => {
    const env = makeEnv();
    const id = await create(env, { 'main.pathogen': { text: MAIN } });
    const open = '<svg xmlns="http://www.w3.org/2000/svg"><title>';
    const close = '</title></svg>';
    const exactly = `${open}${'x'.repeat(5 * MB - open.length - close.length)}${close}`;
    expect(new TextEncoder().encode(exactly).length).toBe(5 * MB);
    const save = async (text: string): Promise<Answer> =>
      call(env, 'PUT', `/workspace/${id}`, {
        files: { 'main.pathogen': { text: MAIN }, 'art/map.svg': { text } },
        entryPoints: ['main.pathogen'],
      });
    const saved = await save(exactly);
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    const over = await save(exactly.replace('<title>', '<title>x'));
    expect([over.status, over.data.error]).toEqual([
      400,
      '"art/map.svg" is larger than 5 MB, the most a file of its kind can be.',
    ]);
  });

  it('an SVG file is never a program', async () => {
    const env = makeEnv();
    const res = await call(env, 'POST', '/workspace', {
      name: 'Plate',
      files: { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: PLATE } },
      entryPoints: ['art/plate.svg'],
    });
    expect([res.status, res.data.error]).toEqual([
      400,
      '"entryPoints" lists "art/plate.svg", which isn\'t a .pathogen file.',
    ]);
  });

  it("isn't read as SVG by the API: text that isn't SVG is stored as sent (the playground checks an upload)", async () => {
    const env = makeEnv();
    const notSvg = '<html><body onload="alert(1)"><script>alert(2)</script></body></html>';
    const id = await create(env, { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: notSvg } });
    const loaded = filesOf(await call(env, 'GET', `/workspace/${id}`));
    expect(loaded['art/plate.svg'].text).toBe(notSvg);
  });

  it('its text is served as plain text, never as an image or a page a browser would run', async () => {
    const env = makeEnv();
    const withScript = PLATE.replace('</svg>', '<script>alert(1)</script></svg>');
    const id = await create(env, { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: withScript } });
    const { sha256 } = await entryForText(withScript);
    const read = await call(env, 'GET', `/workspace/${id}/file/${sha256}`);
    expect([read.status, read.text]).toEqual([200, withScript]);
    expect(read.headers.get('Content-Type')).toMatch(/^text\/plain/);
    expect(read.headers.get('Content-Type')).not.toMatch(/svg|html|xml/);
    expect(read.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('a font path can never name an SVG file, nor an SVG path a font', async () => {
    const env = makeEnv();
    const id = await create(env, { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: PLATE } });
    const { sha256 } = await entryForText(PLATE);
    const asFont = await call(env, 'PUT', `/workspace/${id}`, {
      files: { 'main.pathogen': { text: MAIN }, 'fonts/plate.ttf': { sha256 } },
      entryPoints: ['main.pathogen'],
    });
    expect([asFont.status, asFont.data.error]).toEqual([400, '"fonts/plate.ttf" names a file that isn\'t a font.']);
  });
});

describe('a load sends SVG texts within the data budget, and the rest by hash', () => {
  it(`data files and SVG files share the ${DATA_INLINE_BYTES / MB} MB, in path order`, async () => {
    const env = makeEnv();
    const big = svgOf(1.2 * MB, 1);
    const more = svgOf(1.2 * MB, 2);
    const id = await create(env, {
      'main.pathogen': { text: MAIN },
      'art/big.svg': { text: big },
      'art/more.svg': { text: more },
      'art/plate.svg': { text: PLATE },
      'data/sizes.json': { text: '[1, 2, 3]' },
    });
    const loaded = filesOf(await call(env, 'GET', `/workspace/${id}`));
    // big.svg fits; more.svg would pass 2 MB, so it's deferred; the two small ones still fit.
    expect(how(loaded)).toEqual([
      ['art/big.svg', big.length],
      ['art/more.svg', 'deferred'],
      ['art/plate.svg', PLATE.length],
      ['data/sizes.json', 9],
      ['main.pathogen', MAIN.length],
    ]);
    expect(loaded['art/more.svg']).toEqual({ ...(await entryForText(more)), deferred: true });
    const read = await call(env, 'GET', `/workspace/${id}/file/${loaded['art/more.svg'].sha256}`);
    expect([read.status, read.text]).toEqual([200, more]);
  });

  it('a data file ahead of it in path order can use the budget up: the SVG file is deferred, not sent empty', async () => {
    const env = makeEnv();
    const data = `[${'1,'.repeat(0.95 * MB)}1]`; // 1.9 MB
    const id = await create(env, {
      'main.pathogen': { text: MAIN },
      'a-data.json': { text: data },
      'b-art.svg': { text: svgOf(0.3 * MB) },
    });
    const loaded = filesOf(await call(env, 'GET', `/workspace/${id}`));
    expect(how(loaded)).toEqual([
      ['a-data.json', data.length],
      ['b-art.svg', 'deferred'],
      ['main.pathogen', MAIN.length],
    ]);
  });

  it('no answer ever carries an empty text for an SVG file: each has its text or `deferred`', async () => {
    const env = makeEnv();
    const files: Record<string, { text: string }> = { 'main.pathogen': { text: MAIN } };
    for (let i = 0; i < 6; i++) files[`art/f${i}.svg`] = { text: svgOf(0.6 * MB, i) };
    const id = await create(env, files);
    const loaded = filesOf(await call(env, 'GET', `/workspace/${id}`));
    for (const [path, file] of Object.entries(loaded)) {
      if (file.deferred) expect(file.text, path).toBeUndefined();
      else expect(file.text, path).toBe(files[path].text);
    }
    // Three of 0.6 MB fit 2 MB; the other three are deferred.
    expect(how(loaded).map(([, sent]) => (sent === 'deferred' ? 'deferred' : 'text'))).toEqual([
      'text',
      'text',
      'text',
      'deferred',
      'deferred',
      'deferred',
      'text',
    ]);
  });
});

describe('a copy carries SVG files', () => {
  it('a small one with its text, a large one by its hash, both readable in the copy', async () => {
    const env = makeEnv();
    const big = svgOf(2.5 * MB);
    const id = await create(env, {
      'main.pathogen': { text: MAIN },
      'art/big.svg': { text: big },
      'art/plate.svg': { text: PLATE },
    });
    const copied = await call(env, 'POST', `/workspace/${id}/copy`, {});
    expect(copied.status, JSON.stringify(copied.data).slice(0, 300)).toBe(201);
    const copyId = copied.data.id as string;
    const bigEntry = await entryForText(big);
    // The copy's own answer, and a load of the copy, say the same.
    for (const files of [filesOf(copied), filesOf(await call(env, 'GET', `/workspace/${copyId}`))]) {
      expect(files['art/plate.svg']).toEqual({ ...(await entryForText(PLATE)), text: PLATE });
      expect(files['art/big.svg']).toEqual({ ...bigEntry, deferred: true });
    }
    // The large file's bytes went with it, and stay text.
    const read = await call(env, 'GET', `/workspace/${copyId}/file/${bigEntry.sha256}`);
    expect([read.status, read.text === big]).toEqual([200, true]);
    expect(read.headers.get('Content-Type')).toMatch(/^text\/plain/);
    // Deleting the first workspace doesn't take the copy's files with it.
    expect((await call(env, 'DELETE', `/workspace/${id}`)).status).toBeLessThan(300);
    expect((await call(env, 'GET', `/workspace/${copyId}/file/${bigEntry.sha256}`)).text === big).toBe(true);
  });
});

describe('a text stored by itself, then saved under an .svg path', () => {
  it('a 5 MB SVG file goes up alone and is saved by its hash; one byte more is refused', async () => {
    const env = makeEnv();
    const id = await create(env, { 'main.pathogen': { text: MAIN } });
    const put = async (body: string): Promise<{ status: number; data: Record<string, unknown> }> => {
      const res = await handleApiRequest(
        new Request(`https://api.pathogen.studio/workspace/${id}/file`, {
          method: 'PUT',
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-User-Id': 'u1' },
          body,
        }),
        env,
        `/workspace/${id}/file`,
      );
      return { status: res.status, data: (await res.json()) as Record<string, unknown> };
    };
    const open = '<svg xmlns="http://www.w3.org/2000/svg"><title>';
    const close = '</title></svg>';
    const exactly = `${open}${'x'.repeat(5 * MB - open.length - close.length)}${close}`;
    const stored = await put(exactly);
    expect([stored.status, stored.data.size]).toEqual([201, 5 * MB]);
    const saved = await call(env, 'PUT', `/workspace/${id}`, {
      files: { 'main.pathogen': { text: MAIN }, 'art/map.svg': { sha256: stored.data.sha256 } },
      entryPoints: ['main.pathogen'],
    });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    const over = await put(`${exactly} `);
    expect([over.status, over.data.error]).toEqual([413, 'A file can be at most 5 MB.']);
  });
});

describe('a published workspace with SVG files', () => {
  const FILES = { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: PLATE } };

  it('the reviewer gets every file: the SVG file with its text, a large one by its hash', async () => {
    const h = await makeHarness();
    const big = svgOf(2.5 * MB);
    const created = await harnessCall(h, 'POST', '/workspace', {
      name: 'Plate',
      files: { ...FILES, 'art/big.svg': { text: big } },
      folders: [],
      entryPoints: ['main.pathogen'],
    });
    const id = created.data.id as string;
    expect((await harnessCall(h, 'POST', `/workspace/${id}/submit-for-review`)).status).toBe(200);
    const source = await harnessCall(h, 'GET', `/admin/review/${id}/source?queue=review`, undefined, 'admin-token');
    expect(source.status, JSON.stringify(source.data).slice(0, 300)).toBe(200);
    const files = source.data.files as Record<string, LoadedFile>;
    expect(files['art/plate.svg']).toEqual({ ...(await entryForText(PLATE)), text: PLATE });
    expect(files['art/big.svg']).toEqual({ ...(await entryForText(big)), deferred: true });
  });

  it("a visitor's source has the SVG file's text, reads a large one by its hash, and gets it as plain text", async () => {
    const h = await makeHarness();
    const big = svgOf(2.5 * MB);
    const created = await harnessCall(h, 'POST', '/workspace', {
      name: 'Plate',
      files: { ...FILES, 'art/big.svg': { text: big } },
      folders: [],
      entryPoints: ['main.pathogen'],
    });
    const id = created.data.id as string;
    expect((await harnessCall(h, 'POST', `/workspace/${id}/submit-for-review`)).status).toBe(200);
    await approve(h, id);

    const source = await harnessCall(h, 'GET', `/approval-source/${id}`, undefined, 'signed-out');
    const files = source.data.files as Record<string, LoadedFile>;
    // An SVG file travels as a data file does (note 116, answer 5): not withheld, as a font is.
    expect(files['art/plate.svg']).toEqual({ ...(await entryForText(PLATE)), text: PLATE });
    const bigEntry = await entryForText(big);
    expect(files['art/big.svg']).toEqual({ ...bigEntry, deferred: true });

    const read = await send(h, 'GET', `/approval-source/${id}/file/${bigEntry.sha256}`, 'signed-out');
    expect([read.status, (await read.text()) === big]).toEqual([200, true]);
    expect(read.headers.get('Content-Type')).toMatch(/^text\/plain/);
    expect(read.headers.get('X-Content-Type-Options')).toBe('nosniff');

    // The Pages worker's reader takes the source as it is, and the main's text still shows.
    const page = await readApprovalSource(
      { workspaceId: id },
      'http://api.test',
      async () => new Response(JSON.stringify(source.data), { status: 200 }),
    );
    expect(page?.files['art/plate.svg']).toEqual(files['art/plate.svg']);
    expect(page?.files['art/big.svg']).toEqual(files['art/big.svg']);
    expect(mainSourceText(page!)).toBe(MAIN);
  });
});
