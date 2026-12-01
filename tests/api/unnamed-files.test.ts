// The count of stored bytes nothing names (font files, note 104, your answer
// 3b; note 107, step 2d). Read-only: GET /admin/workspace/:id/unnamed-files
// counts one workspace's blobs that its record, approval, review-queue entries
// and snapshots don't name; GET /admin/workspace-ids pages through the ids;
// scripts/lib/count-unnamed.ts sums them.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ADMIN_TOKEN, approve, call, makeHarness, send } from './publishing-harness';
import { countUnnamed } from '../../scripts/lib/count-unnamed';
import { handleApiRequest } from '../../website/api/router';
import { sha256Hex } from '../../website/api/workspace-files';

import type { Harness } from './publishing-harness';

const TTF = new Uint8Array(readFileSync(join(__dirname, '..', 'fixtures', 'fonts', 'Inter-Regular.ttf')));
const WOFF2 = new Uint8Array(readFileSync(join(__dirname, '..', '..', 'fonts', 'Raleway', 'Raleway-Bold.woff')));
const MAIN = 'M 0 0\n';

async function workspace(h: Harness): Promise<string> {
  const created = await call(h, 'POST', '/workspace', {
    name: 'Gear Works',
    files: { 'main.pathogen': { text: MAIN } },
    entryPoints: ['main.pathogen'],
  });
  return created.data.id as string;
}

async function addFont(h: Harness, id: string, bytes: Uint8Array): Promise<string> {
  const res = await send(h, 'PUT', `/workspace/${id}/font`, 'owner', bytes, 'application/octet-stream');
  expect(res.status).toBe(201);
  return ((await res.json()) as { sha256: string }).sha256;
}

const saveFont = async (h: Harness, id: string, sha256: string) =>
  call(h, 'PUT', `/workspace/${id}`, {
    files: { 'main.pathogen': { text: MAIN }, 'fonts/Title.ttf': { sha256 } },
    folders: ['fonts'],
    entryPoints: ['main.pathogen'],
  });

const count = async (h: Harness, id: string) =>
  (await call(h, 'GET', `/admin/workspace/${id}/unnamed-files`, undefined, 'admin-token')).data;

describe('GET /admin/workspace/:id/unnamed-files', () => {
  it('a font replaced by another leaves the old one stored and unnamed; everything named is not counted', async () => {
    const h = await makeHarness();
    const id = await workspace(h);
    const first = await addFont(h, id, TTF);
    expect((await saveFont(h, id, first)).status).toBe(200);
    const second = await addFont(h, id, WOFF2);
    expect((await saveFont(h, id, second)).status).toBe(200);
    expect(await count(h, id)).toEqual({
      workspaceId: id,
      stored: 3,
      storedBytes: MAIN.length + TTF.byteLength + WOFF2.byteLength,
      unnamed: [{ sha256: first, size: TTF.byteLength }],
      unnamedBytes: TTF.byteLength,
    });
  });

  it('a blob an approval, a queue entry or a snapshot still names is in use', async () => {
    const h = await makeHarness();
    const id = await workspace(h);
    const first = await addFont(h, id, TTF);
    expect((await saveFont(h, id, first)).status).toBe(200);
    expect((await call(h, 'POST', `/workspace/${id}/submit-for-review`)).status).toBe(200);
    await approve(h, id); // the approval names the first font
    const second = await addFont(h, id, WOFF2);
    expect((await saveFont(h, id, second)).status).toBe(200);
    expect((await count(h, id)).unnamed).toEqual([]);

    // A snapshot's manifest names a text the workspace no longer does.
    const old = 'M 9 9\n';
    const oldSha = await sha256Hex(old);
    await h.r2.put(`files/${id}/${oldSha}`, old);
    await h.r2.put(
      `snapshots/${id}/snap1/manifest.json`,
      JSON.stringify({ files: { 'main.pathogen': { sha256: oldSha, size: old.length } } }),
    );
    expect((await count(h, id)).unnamed).toEqual([]);
  });

  it('only an admin may ask', async () => {
    const h = await makeHarness();
    const id = await workspace(h);
    expect((await send(h, 'GET', `/admin/workspace/${id}/unnamed-files`, 'owner')).status).toBe(401);
    expect((await send(h, 'GET', '/admin/workspace-ids', 'visitor')).status).toBe(401);
  });
});

describe('countUnnamed: the sum over every workspace (scripts/count-unnamed-files.ts)', () => {
  it('pages the ids, counts each, and lists the largest', async () => {
    const h = await makeHarness();
    const quiet = await workspace(h);
    const busy = await workspace(h);
    const first = await addFont(h, busy, TTF);
    await saveFont(h, busy, first);
    await saveFont(h, busy, await addFont(h, busy, WOFF2));
    const fetchImpl = (async (url: string | URL | Request) => {
      const u = new URL(String(url));
      return handleApiRequest(new Request(u), h.env, u.pathname);
    }) as typeof fetch;
    const total = await countUnnamed(fetchImpl, 'https://api.pathogen.studio', ADMIN_TOKEN);
    expect(total).toEqual({
      workspaces: 2,
      storedBytes: 2 * MAIN.length + TTF.byteLength + WOFF2.byteLength,
      unnamedBytes: TTF.byteLength,
      unnamedFiles: 1,
      largest: [{ workspaceId: busy, unnamedBytes: TTF.byteLength, unnamedFiles: 1 }],
      failed: [],
    });
    expect(quiet).not.toBe(busy);
  });
});
