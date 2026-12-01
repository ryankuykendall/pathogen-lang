// Font files in a workspace, through the API (docs/workspace-files.md "Font
// files"; project-docs/modules/104-font-files-build-plan.md, decisions 7 to 9;
// note 107). A font file is sent by itself, as its bytes, to PUT
// /workspace/:id/font: read under the 20 MB a font file can be, checked with
// the loader's own checks (checkFontFile), and stored and hashed as sent,
// with its type (font/ttf, font/woff2…). Copies keep each blob's type.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { MemoryR2 } from './memory-r2';
import { approve, call as harnessCall, makeHarness, send } from './publishing-harness';
import { copyFiles, fileKey, putText } from '../../website/api/file-store';
import { handleApiRequest } from '../../website/api/router';
import { sha256Hex } from '../../website/api/workspace-files';
import { filesToShow, filesWithText } from '../../website/api/workspace-store';
import { readApprovalSource } from '../../website/approval-source';
import { MemoryKV } from '../auth/helpers';
import { minimalSfnt } from '../host/font-bytes';

import type { Env } from '../../website/api/types';

const ROOT = join(__dirname, '..', '..');
const TTF = new Uint8Array(readFileSync(join(ROOT, 'tests', 'fixtures', 'fonts', 'Inter-Regular.ttf')));
// fonts/Raleway/*.woff hold WOFF2 data (tests/host/font-bytes.ts).
const WOFF2 = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.woff')));
const MB = 1024 * 1024;
const MAIN = 'M 0 0\n';

function makeEnv(): Env & { THUMBNAILS: MemoryR2 } {
  return {
    WORKSPACES: new MemoryKV(),
    THUMBNAILS: new MemoryR2(),
    USERS_DB: undefined as unknown as Env['USERS_DB'],
    ADMIN_TOKEN: 'admin-secret',
  };
}

async function call(env: Env, method: string, path: string, body?: unknown, userId = 'u1') {
  const res = await handleApiRequest(
    new Request(`https://api.pathogen.studio${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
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
  return { status: res.status, data, text, type: res.headers.get('Content-Type') };
}

async function create(env: Env): Promise<string> {
  const res = await call(env, 'POST', '/workspace', {
    name: 'Gear Works',
    files: { 'main.pathogen': { text: MAIN } },
    entryPoints: ['main.pathogen'],
  });
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  return res.data.id as string;
}

/** PUT /workspace/:id/font with the bytes as the body, as the playground sends one font file. */
async function putFont(env: Env, id: string, body: Uint8Array, userId = 'u1') {
  const res = await handleApiRequest(
    new Request(`https://api.pathogen.studio/workspace/${id}/font`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream', 'X-User-Id': userId },
      body,
    }),
    env,
    `/workspace/${id}/font`,
  );
  return { status: res.status, data: (await res.json()) as Record<string, unknown> };
}

describe('PUT /workspace/:id/font: a font file stored by itself', () => {
  it('stores the bytes as sent, hashed as sent, with the type its bytes are', async () => {
    const env = makeEnv();
    const id = await create(env);
    const ttf = await putFont(env, id, TTF);
    const woff2 = await putFont(env, id, WOFF2);
    expect([ttf, woff2]).toEqual([
      { status: 201, data: { sha256: await sha256Hex(TTF), size: TTF.byteLength } },
      { status: 201, data: { sha256: await sha256Hex(WOFF2), size: WOFF2.byteLength } },
    ]);
    const key = (sha: unknown) => fileKey(id, sha as string);
    expect(env.THUMBNAILS.bytes(key(ttf.data.sha256))).toEqual(TTF);
    expect(env.THUMBNAILS.contentType(key(ttf.data.sha256))).toBe('font/ttf');
    expect(env.THUMBNAILS.contentType(key(woff2.data.sha256))).toBe('font/woff2');
  });

  it('refuses what the loader refuses, with the end of its message', async () => {
    const env = makeEnv();
    const id = await create(env);
    const refused = await Promise.all(
      [
        new TextEncoder().encode('hello'),
        new TextEncoder().encode('ttcf....'),
        TTF.subarray(0, Math.floor(TTF.length / 2)),
        WOFF2.subarray(0, WOFF2.length - 1),
      ].map(async (bytes) => putFont(env, id, bytes)),
    );
    expect(refused.map((r) => [r.status, r.data.error])).toEqual([
      [400, 'The file is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.'],
      [400, "The file is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file."],
      [400, 'The file is damaged or incomplete: its tables run past the end of the file.'],
      [400, 'The file is damaged or incomplete: its tables run past the end of the file.'],
    ]);
    expect(env.THUMBNAILS.keys(`files/${id}/`)).toHaveLength(1); // main.pathogen only
  });

  it('a font file of 20 MB is stored; one byte more is refused before it is checked', async () => {
    const env = makeEnv();
    const id = await create(env);
    const whole = minimalSfnt('x'.repeat(20 * MB - 28)); // a header, one table record, and its data
    expect(whole.byteLength).toBe(20 * MB);
    expect((await putFont(env, id, whole)).status).toBe(201);
    const over = minimalSfnt('x'.repeat(20 * MB - 27));
    const refused = await putFont(env, id, over);
    expect([refused.status, refused.data.error]).toEqual([413, 'A font file can be at most 20 MB.']);
  });

  it('only the owner may add one', async () => {
    const env = makeEnv();
    const id = await create(env);
    expect((await putFont(env, id, TTF, 'u2')).status).toBe(403);
    expect((await putFont(env, 'nope', TTF)).status).toBe(404);
  });
});

describe('a save names a font file by its hash (step 2b)', () => {
  async function withFont(env: Env & { THUMBNAILS: MemoryR2 }) {
    const id = await create(env);
    const sha256 = (await putFont(env, id, TTF)).data.sha256 as string;
    return { id, sha256 };
  }
  const save = async (env: Env, id: string, files: Record<string, unknown>) =>
    call(env, 'PUT', `/workspace/${id}`, { files, entryPoints: ['main.pathogen'] });

  it('saved under a font path, and read back by its hash as a font', async () => {
    const env = makeEnv();
    const { id, sha256 } = await withFont(env);
    const saved = await save(env, id, { 'main.pathogen': { text: MAIN }, 'fonts/Inter-Regular.ttf': { sha256 } });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    const res = await handleApiRequest(
      new Request(`https://api.pathogen.studio/workspace/${id}/file/${sha256}`, { headers: { 'X-User-Id': 'u1' } }),
      env,
      `/workspace/${id}/file/${sha256}`,
    );
    expect([res.status, res.headers.get('Content-Type')]).toEqual([200, 'font/ttf']);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(TTF);
  });

  it('a save that keeps the font where it is costs no call', async () => {
    const env = makeEnv();
    const { id, sha256 } = await withFont(env);
    await save(env, id, { 'main.pathogen': { text: MAIN }, 'fonts/Inter-Regular.ttf': { sha256 } });
    env.THUMBNAILS.resetCalls();
    const again = await save(env, id, {
      'main.pathogen': { text: `${MAIN}M 1 1\n` },
      'fonts/Inter-Regular.ttf': { sha256 },
    });
    expect(again.status).toBe(200);
    expect(env.THUMBNAILS.calls.head).toBe(0);
  });

  it('a font path sent as text, or naming a text, is refused; a text path naming a font too', async () => {
    const env = makeEnv();
    const { id, sha256 } = await withFont(env);
    const mainSha = await sha256Hex(MAIN);
    const asText = await save(env, id, { 'main.pathogen': { text: MAIN }, 'fonts/a.ttf': { text: 'hello' } });
    const namesText = await save(env, id, { 'main.pathogen': { text: MAIN }, 'fonts/a.ttf': { sha256: mainSha } });
    const dataNamesFont = await save(env, id, { 'main.pathogen': { text: MAIN }, 'data/a.json': { sha256 } });
    expect([asText, namesText, dataNamesFont].map((r) => [r.status, r.data.error])).toEqual([
      [400, '"fonts/a.ttf" is a font file: add it as its bytes (PUT /workspace/:id/font), then name it by its sha256.'],
      [400, '"fonts/a.ttf" names a file that isn\'t a font.'],
      [400, '"data/a.json" names a font file, which only a .ttf, .otf, .woff or .woff2 path can hold.'],
    ]);
  });

  it('renaming a saved data file to a font name, the same bytes, is refused', async () => {
    const env = makeEnv();
    const id = await create(env);
    const gears = '[1, 2]';
    const first = await save(env, id, { 'main.pathogen': { text: MAIN }, 'data/gears.json': { text: gears } });
    expect(first.status).toBe(200);
    const renamed = await save(env, id, {
      'main.pathogen': { text: MAIN },
      'fonts/gears.ttf': { sha256: await sha256Hex(gears) },
    });
    expect([renamed.status, renamed.data.error]).toEqual([400, '"fonts/gears.ttf" names a file that isn\'t a font.']);
  });
});

describe('a font file is never sent as text (decision 8; step 2c)', () => {
  const FONT_PATH = 'fonts/Inter-Regular.ttf';

  async function workspaceWithFont(env: Env & { THUMBNAILS: MemoryR2 }) {
    const id = await create(env);
    const sha256 = (await putFont(env, id, TTF)).data.sha256 as string;
    const saved = await call(env, 'PUT', `/workspace/${id}`, {
      files: { 'main.pathogen': { text: MAIN }, [FONT_PATH]: { sha256 } },
      folders: ['fonts'],
      entryPoints: ['main.pathogen'],
    });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    return { id, sha256 };
  }

  it('a load sends it by its hash, deferred, and never reads its bytes', async () => {
    const env = makeEnv();
    const { id, sha256 } = await workspaceWithFont(env);
    env.THUMBNAILS.resetCalls();
    const loaded = await call(env, 'GET', `/workspace/${id}`);
    const files = loaded.data.files as Record<string, Record<string, unknown>>;
    expect(files[FONT_PATH]).toEqual({ sha256, size: TTF.byteLength, deferred: true });
    expect(env.THUMBNAILS.calls.get).toBe(1); // main.pathogen only
  });

  it('a copy sends it deferred, and its blob keeps a font’s type', async () => {
    const env = makeEnv();
    const { id, sha256 } = await workspaceWithFont(env);
    const copied = await call(env, 'POST', `/workspace/${id}/copy`, { name: 'Copy' });
    expect(copied.status, JSON.stringify(copied.data)).toBe(201);
    const files = copied.data.files as Record<string, Record<string, unknown>>;
    expect(files[FONT_PATH]).toEqual({ sha256, size: TTF.byteLength, deferred: true });
    expect(env.THUMBNAILS.contentType(fileKey(copied.data.id as string, sha256))).toBe('font/ttf');
  });

  it('a viewer (a snapshot, an admin) gets it deferred; a visitor its size only', async () => {
    const env = makeEnv();
    const { id, sha256 } = await workspaceWithFont(env);
    const manifest = {
      files: {
        'main.pathogen': { sha256: await sha256Hex(MAIN), size: MAIN.length },
        [FONT_PATH]: { sha256, size: TTF.byteLength },
      },
      folders: ['fonts'],
      entryPoints: ['main.pathogen'],
    };
    const stored = { manifest, hash: 'h' };
    const loaded = await filesWithText(env, id, stored);
    const owner = await filesToShow(env, id, stored);
    const visitor = await filesToShow(env, id, stored, { visitors: true });
    expect([loaded.files[FONT_PATH], owner.files[FONT_PATH], visitor.files[FONT_PATH]]).toEqual([
      { sha256, size: TTF.byteLength, deferred: true },
      { sha256, size: TTF.byteLength, deferred: true },
      { size: TTF.byteLength, withheld: true },
    ]);
  });
});

describe('a font file stays with its owner on a public page (decision 9; step 2c)', () => {
  it('source.json lists it by its size only, the file route refuses its hash, and the page takes the source', async () => {
    const h = await makeHarness();
    const created = await harnessCall(h, 'POST', '/workspace', {
      name: 'Gear Works',
      files: { 'main.pathogen': { text: MAIN } },
      entryPoints: ['main.pathogen'],
    });
    const id = created.data.id as string;
    const stored = await send(h, 'PUT', `/workspace/${id}/font`, 'owner', TTF, 'application/octet-stream');
    const { sha256 } = (await stored.json()) as { sha256: string };
    const saved = await harnessCall(h, 'PUT', `/workspace/${id}`, {
      files: { 'main.pathogen': { text: MAIN }, 'fonts/Inter-Regular.ttf': { sha256 } },
      folders: ['fonts'],
      entryPoints: ['main.pathogen'],
    });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    expect((await harnessCall(h, 'POST', `/workspace/${id}/submit-for-review`)).status).toBe(200);
    await approve(h, id);

    const source = await harnessCall(h, 'GET', `/approval-source/${id}`, undefined, 'signed-out');
    const files = source.data.files as Record<string, Record<string, unknown>>;
    expect(files['fonts/Inter-Regular.ttf']).toEqual({ size: TTF.byteLength, withheld: true });
    expect(JSON.stringify(source.data)).not.toContain(sha256);

    // Refused as a hash the approval doesn't name is: the answer is the same,
    // so it tells a visitor nothing about which fonts the workspace holds.
    const read = await send(h, 'GET', `/approval-source/${id}/file/${sha256}`, 'signed-out');
    const unnamed = await send(h, 'GET', `/approval-source/${id}/file/${'0'.repeat(64)}`, 'signed-out');
    expect([read.status, await read.text()]).toEqual([unnamed.status, await unnamed.text()]);
    expect(read.status).toBe(404);
    // The owner and an admin still read it by its hash.
    expect((await send(h, 'GET', `/workspace/${id}/file/${sha256}`, 'owner')).status).toBe(200);

    const page = await readApprovalSource(
      { workspaceId: id },
      'http://api.test',
      async () => new Response(JSON.stringify(source.data), { status: 200 }),
    );
    // The playground's reader takes it too (tests/playground-detail-source-files.test.ts).
    expect(page?.files['fonts/Inter-Regular.ttf']).toEqual({ size: TTF.byteLength, withheld: true });
  });
});

describe('copies hold one large blob at a time', () => {
  it('blobs over 5 MB (fonts) are copied one by one; the rest still six at a time', async () => {
    const env = makeEnv();
    const big = await Promise.all(
      [1, 2, 3].map(async (i) => {
        const bytes = minimalSfnt(`${i}${'x'.repeat(6 * MB)}`);
        const sha256 = await sha256Hex(bytes);
        await env.THUMBNAILS.put(fileKey('from', sha256), bytes.slice().buffer, {
          httpMetadata: { contentType: 'font/ttf' },
        });
        return [sha256, bytes.byteLength] as const;
      }),
    );
    const small = await Promise.all([1, 2, 3, 4].map(async (i) => (await putText(env, 'from', `M ${i} 0\n`)).sha256));
    // Held from its read until its write: how many big ones at once.
    const bigKeys = new Set(big.map(([sha]) => fileKey('from', sha)));
    let holding = 0;
    let most = 0;
    const bucket = env.THUMBNAILS;
    const get = bucket.get.bind(bucket);
    const put = bucket.put.bind(bucket);
    bucket.get = async (key) => {
      if (bigKeys.has(key)) most = Math.max(most, ++holding);
      return get(key);
    };
    bucket.put = async (key, value, options) => {
      await put(key, value, options);
      if (bigKeys.has(key.replace('files/to/', 'files/from/'))) holding--;
    };
    await copyFiles(env, 'from', 'to', [...big.map(([sha]) => sha), ...small], new Map(big));
    expect(most).toBe(1);
    expect(bucket.keys('files/to/')).toHaveLength(7);
  });
});

describe('copies keep each blob’s type', () => {
  it('a font stays a font, a text a text', async () => {
    const env = makeEnv();
    const fontSha = await sha256Hex(TTF);
    await env.THUMBNAILS.put(fileKey('from', fontSha), TTF.slice().buffer, {
      httpMetadata: { contentType: 'font/ttf' },
    });
    const text = await putText(env, 'from', MAIN);
    await copyFiles(env, 'from', 'to', [fontSha, text.sha256]);
    expect(env.THUMBNAILS.contentType(fileKey('to', fontSha))).toBe('font/ttf');
    expect(env.THUMBNAILS.bytes(fileKey('to', fontSha))).toEqual(TTF);
    expect(env.THUMBNAILS.contentType(fileKey('to', text.sha256))).toBe('text/plain; charset=utf-8');
  });

  it('a text read by its hash still comes back as text', async () => {
    const env = makeEnv();
    const id = await create(env);
    const loaded = await call(env, 'GET', `/workspace/${id}`);
    const main = (loaded.data.files as Record<string, { sha256: string }>)['main.pathogen'];
    const read = await call(env, 'GET', `/workspace/${id}/file/${main.sha256}`);
    expect([read.text, read.type]).toEqual([MAIN, 'text/plain; charset=utf-8']);
  });
});
