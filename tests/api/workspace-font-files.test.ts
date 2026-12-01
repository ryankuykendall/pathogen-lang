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
import { copyFiles, fileKey, putText } from '../../website/api/file-store';
import { handleApiRequest } from '../../website/api/router';
import { sha256Hex } from '../../website/api/workspace-files';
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
