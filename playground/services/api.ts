// API client for workspace persistence
// Communicates with CloudFlare Worker endpoints. The base URL is
// substituted at build time (scripts/build-playground.ts) so dev/prod
// can target different origins without code changes.

import { getUserId } from './user-id.js';

// Injected by esbuild's `define` option. Default during dual-running:
// "/pathogen/api" (current Pages worker). Override with PATHOGEN_API_BASE
// env var at build time.
declare const __PATHOGEN_API_BASE__: string;
const API_BASE = __PATHOGEN_API_BASE__;

interface ApiError extends Error {
  kind: 'network' | 'http';
  status?: number;
  data?: unknown;
  apiBase?: string;
  url?: string;
}

function isLocalApiBase(base: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\b/i.test(base);
}

function networkErrorMessage(base: string): string {
  if (isLocalApiBase(base)) {
    return `Could not reach the API at ${base}. Is the dev API Worker running? Try \`npm run dev:api\` or \`npm run dev:stack\` to start both Pages and API together.`;
  }
  return `Could not reach the API at ${base}. Check your network connection and the browser DevTools Network tab for details.`;
}

// Fetch from the API with the user ID header; a request that never lands is
// an ApiError of kind 'network'.
async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const userId = getUserId();
  const url = `${API_BASE}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      // Cross-origin auth (when API_BASE points at api.pathogen.studio) needs
      // explicit credentials mode for the session cookie to ride along. Same
      // flag is harmless for same-origin calls.
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': userId,
        ...options.headers,
      },
    });
  } catch (cause) {
    // `fetch()` throws TypeError before producing a Response when the request
    // never lands (connection refused, CORS preflight rejected, DNS, etc.).
    // Tag the error so the UI can render a useful message instead of the
    // raw "Failed to fetch" string.
    const error: ApiError = Object.assign(new Error(networkErrorMessage(API_BASE)), {
      kind: 'network' as const,
      apiBase: API_BASE,
      url,
      cause,
    });
    throw error;
  }
  return response;
}

// Make API request with user ID header
async function apiRequest(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await apiFetch(path, options);

  // Parse response
  const data = await response.json();

  // Check for errors
  if (!response.ok) {
    const error: ApiError = Object.assign(new Error(data.error || 'API request failed'), {
      kind: 'http' as const,
      status: response.status,
      data,
    });
    throw error;
  }

  return data;
}

// Workspace API
export const workspaceApi = {
  // List all user workspaces
  async list(): Promise<unknown> {
    return apiRequest('/workspaces');
  },

  // Get a single workspace by ID. Pass adminToken to access any workspace.
  async get(id: string, { adminToken }: { adminToken?: string } = {}): Promise<unknown> {
    const tokenParam = adminToken ? `?token=${encodeURIComponent(adminToken)}` : '';
    return apiRequest(`/workspace/${id}${tokenParam}`);
  },

  // Create a new workspace
  async create(workspace: Record<string, unknown>): Promise<unknown> {
    return apiRequest('/workspace', {
      method: 'POST',
      body: JSON.stringify(workspace),
    });
  },

  // Update a workspace (for autosave). Pass keepalive:true on the leave-the-page
  // flush so the browser still delivers the request after the document starts
  // tearing down — a plain fetch issued during unload is otherwise cancelled,
  // which silently drops the final save.
  async update(
    id: string,
    data: Record<string, unknown>,
    { keepalive = false }: { keepalive?: boolean } = {},
  ): Promise<unknown> {
    return apiRequest(`/workspace/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
      keepalive,
    });
  },

  // Delete a workspace
  async delete(id: string): Promise<unknown> {
    return apiRequest(`/workspace/${id}`, {
      method: 'DELETE',
    });
  },

  // Copy a workspace on the server: every saved file, the folders, the main and the
  // canvas settings, with a new name and description (each the original's if left out).
  async copy(id: string, { name, description }: { name?: string; description?: string } = {}): Promise<unknown> {
    return apiRequest(`/workspace/${id}/copy`, {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  },

  // One file's text by its hash: a data file a load left for the client to
  // read (`deferred`, docs/data-import.md). The browser may keep it, since a
  // hash's bytes never change.
  async fileText(id: string, sha256: string): Promise<string> {
    const response = await apiFetch(`/workspace/${id}/file/${sha256}`);
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw Object.assign(new Error(data.error || 'Could not read the file'), {
        kind: 'http' as const,
        status: response.status,
        data,
      });
    }
    return response.text();
  },

  // Store one file's text, for a save to name by its hash: a large data file
  // goes this way, one per request, rather than in a save's body.
  async storeFile(id: string, text: string): Promise<{ sha256: string; size: number }> {
    return apiRequest(`/workspace/${id}/file`, {
      method: 'PUT',
      body: text,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    }) as Promise<{ sha256: string; size: number }>;
  },

  // Store a font file's bytes (font files, note 108), for a save to name by
  // its hash: a font is never sent as text. The server checks it as the CLI
  // would load it, and refuses one it couldn't.
  async storeFont(id: string, bytes: Uint8Array): Promise<{ sha256: string; size: number }> {
    return apiRequest(`/workspace/${id}/font`, {
      method: 'PUT',
      // A Blob, not the array: fetch copies an array body on the page, 0.17 s
      // for a 20 MB font (a long task; font files, note 110, 5g).
      body: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }),
      headers: { 'Content-Type': 'application/octet-stream' },
    }) as Promise<{ sha256: string; size: number }>;
  },

  // One file's bytes by its hash: a font file, read where it's used. The
  // browser may keep it, since a hash's bytes never change.
  async fileBytes(id: string, sha256: string): Promise<Uint8Array> {
    const response = await apiFetch(`/workspace/${id}/file/${sha256}`);
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw Object.assign(new Error(data.error || 'Could not read the file'), {
        kind: 'http' as const,
        status: response.status,
        data,
      });
    }
    return new Uint8Array(await response.arrayBuffer());
  },
};

// Preferences API
export const preferencesApi = {
  // Get user preferences
  async get(): Promise<unknown> {
    return apiRequest('/preferences');
  },

  // Save user preferences
  async save(preferences: Record<string, unknown>): Promise<unknown> {
    return apiRequest('/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences),
    });
  },
};

// Square card-thumbnail layers. The uncropped detail-page hero (kind=hero) is a
// separate path via uploadHero(), deliberately not part of this union.
// 'approval' is the approval's card (website/api/approval-card.ts), an admin's:
// the review screen's Regenerate and Set thumbnail, which draw the approved files.
export type ThumbnailKind = 'manual' | 'auto' | 'approval';
export type ThumbnailDeleteKind = 'manual' | 'auto' | 'all';

// Thumbnail API
export const thumbnailApi = {
  // Upload thumbnail blobs (3 sizes). kind=manual (default) stores to the manual
  // layer that takes precedence on read; kind=auto stores to the legacy/auto layer
  // that the idle timer + beforeunload generator write to. Pass adminToken to
  // bypass ownership check.
  async upload(
    workspaceId: string,
    blobs: Record<string, Blob>,
    { adminToken, kind = 'manual' }: { adminToken?: string; kind?: ThumbnailKind } = {},
  ): Promise<unknown> {
    const userId = getUserId();
    const formData = new FormData();
    formData.append('1024', blobs['1024'], '1024.png');
    formData.append('512', blobs['512'], '512.png');
    formData.append('256', blobs['256'], '256.png');

    const params = new URLSearchParams();
    if (adminToken) params.set('token', adminToken);
    params.set('kind', kind);
    const response = await fetch(`${API_BASE}/workspace/${workspaceId}/thumbnail?${params}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'X-User-Id': userId },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      const error: ApiError = Object.assign(new Error(data.error || 'Thumbnail upload failed'), {
        kind: 'http' as const,
        status: response.status,
        data,
      });
      throw error;
    }
    return data;
  },

  // Upload a single uncropped, source-aspect-ratio hero image (kind=hero). Stored at
  // ${id}/hero.png and served by GET /thumbnail/:id/hero, which the workspace detail
  // page uses so non-square artwork isn't clipped the way the square card thumbnails
  // are. Generated alongside the square thumbnails by thumbnail-service.
  // forApproval writes the approval's card hero instead (kind=approval-hero).
  async uploadHero(
    workspaceId: string,
    blob: Blob,
    { adminToken, forApproval = false }: { adminToken?: string; forApproval?: boolean } = {},
  ): Promise<unknown> {
    const userId = getUserId();
    const formData = new FormData();
    formData.append('hero', blob, 'hero.png');

    const params = new URLSearchParams();
    if (adminToken) params.set('token', adminToken);
    params.set('kind', forApproval ? 'approval-hero' : 'hero');
    const response = await fetch(`${API_BASE}/workspace/${workspaceId}/thumbnail?${params}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'X-User-Id': userId },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      const error: ApiError = Object.assign(new Error(data.error || 'Hero upload failed'), {
        kind: 'http' as const,
        status: response.status,
        data,
      });
      throw error;
    }
    return data;
  },

  // Get thumbnail URL for a workspace. The server picks manual over auto.
  url(workspaceId: string, size: number = 256): string {
    return `${API_BASE}/thumbnail/${workspaceId}/${size}`;
  },

  // The approval's card image, versioned by its `cardAt` so a new card is fetched.
  cardUrl(workspaceId: string, cardAt: string, size: 256 | 512 | 1024 = 256): string {
    return `${API_BASE}/approval-card/${encodeURIComponent(workspaceId)}/${size}?v=${encodeURIComponent(cardAt)}`;
  },

  // Delete thumbnails. kind=manual (default) clears just the manual layer,
  // revealing the auto layer if one exists. kind=auto or kind=all delete more.
  async delete(workspaceId: string, { kind = 'manual' }: { kind?: ThumbnailDeleteKind } = {}): Promise<unknown> {
    return apiRequest(`/workspace/${workspaceId}/thumbnail?kind=${kind}`, {
      method: 'DELETE',
    });
  },
};

// Snapshots API (docs/snapshots.md; server: website/api/snapshots.ts).
// Every route is owner-only behind the session cookie. Both POSTs carry the
// X-Pathogen-Snapshot header — the server requires it so the request is
// CORS-preflighted.

export interface SnapshotRecord {
  id: string;
  workspaceId: string;
  n: number;
  name: string;
  note: string;
  width: number | null;
  height: number | null;
  background: string | null;
  svgBytes: number;
  codeBytes: number;
  seed: string | null;
  createdAt: string;
}

export type SnapshotFileKind = 'svg' | 'code' | 'card';

/** GET /snapshot/:sid/files (website/api/snapshots.ts getFiles). */
export interface SnapshotFiles {
  /**
   * Each file with its text, or marked `unreadable` when its bytes couldn't be read
   * (2e step 5d), or `deferred`: a data file past the 2 MB of data an answer carries,
   * read by its hash (phase 3a; utils/deferred-files.ts), and every font file (note
   * 108). On a public page's source, a font file is `withheld`: its size only.
   */
  files: Record<
    string,
    | { sha256: string; size: number; text: string; unreadable?: undefined; deferred?: undefined; withheld?: undefined }
    | { sha256: string; size: number; text?: undefined; unreadable: true; deferred?: undefined; withheld?: undefined }
    | { sha256: string; size: number; text?: undefined; unreadable?: undefined; deferred: true; withheld?: undefined }
    | {
        sha256?: undefined;
        size: number;
        text?: undefined;
        unreadable?: undefined;
        deferred?: undefined;
        withheld: true;
      }
  >;
  folders: string[];
  entryPoints: string[];
  contentHash: string;
  /** The path of the program that drew the image; null only for files with no program. */
  program: string | null;
  /** Its one program's text, for a snapshot that is just main.pathogen. */
  code?: string;
}

const SNAPSHOT_HEADER = { 'X-Pathogen-Snapshot': '1' };

async function snapshotError(response: Response, fallback: string): Promise<ApiError> {
  let data: { error?: string } | null = null;
  try {
    data = await response.json();
  } catch {
    /* non-JSON error body */
  }
  return Object.assign(new Error(data?.error || fallback), {
    kind: 'http' as const,
    status: response.status,
    data,
  });
}

async function snapshotFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, credentials: 'include' });
  } catch (cause) {
    throw Object.assign(new Error(networkErrorMessage(API_BASE)), {
      kind: 'network' as const,
      apiBase: API_BASE,
      url,
      cause,
    }) as ApiError;
  }
}

export const snapshotApi = {
  async create(
    workspaceId: string,
    payload: {
      svg: string;
      card: Blob;
      meta: { name?: string; note?: string; width?: number; height?: number; background?: string };
    } & (
      | { code: string; files?: undefined }
      /** 2e: the files field as built and measured at capture (snapshotFilesField). */
      | { files: string; code?: undefined }
    ),
  ): Promise<{ snapshot: SnapshotRecord; count: number }> {
    const form = new FormData();
    form.append('svg', new Blob([payload.svg], { type: 'image/svg+xml' }), 'image.svg');
    if (payload.files !== undefined) form.append('files', payload.files);
    else form.append('code', new Blob([payload.code], { type: 'text/plain' }), 'code.pathogen');
    form.append('card', payload.card, 'card.png');
    form.append('meta', JSON.stringify(payload.meta));
    const response = await snapshotFetch(`${API_BASE}/workspace/${workspaceId}/snapshots`, {
      method: 'POST',
      headers: SNAPSHOT_HEADER,
      body: form,
    });
    if (!response.ok) throw await snapshotError(response, 'Snapshot upload failed');
    return response.json();
  },

  async list(workspaceId: string): Promise<{ snapshots: SnapshotRecord[]; count: number }> {
    return apiRequest(`/workspace/${workspaceId}/snapshots`) as Promise<{
      snapshots: SnapshotRecord[];
      count: number;
    }>;
  },

  async update(id: string, data: { name?: string; note?: string }): Promise<SnapshotRecord> {
    return apiRequest(`/snapshot/${id}`, { method: 'PUT', body: JSON.stringify(data) }) as Promise<SnapshotRecord>;
  },

  async remove(id: string): Promise<{ success: boolean; count: number }> {
    return apiRequest(`/snapshot/${id}`, { method: 'DELETE' }) as Promise<{ success: boolean; count: number }>;
  },

  async startWorkspace(id: string): Promise<{ id: string; slug: string; name: string }> {
    return apiRequest(`/snapshot/${id}/workspace`, { method: 'POST', headers: SNAPSHOT_HEADER }) as Promise<{
      id: string;
      slug: string;
      name: string;
    }>;
  },

  /**
   * A snapshot's code (2e): every file with its text, the folders, the program
   * list, and `program`, the path of the program that drew its image. Works
   * for every snapshot, one saved before phase 2 included.
   */
  async files(id: string): Promise<SnapshotFiles> {
    const response = await snapshotFetch(`${API_BASE}/snapshot/${id}/files`, { method: 'GET' });
    if (!response.ok) throw await snapshotError(response, "Could not load the snapshot's code");
    return response.json() as Promise<SnapshotFiles>;
  },

  /** One of the snapshot's files by its hash: a data file /files sent `deferred` (phase 3a). */
  async fileText(id: string, sha256: string): Promise<string> {
    const response = await snapshotFetch(`${API_BASE}/snapshot/${id}/file/${sha256}`, { method: 'GET' });
    if (!response.ok) throw await snapshotError(response, 'Could not read the file');
    return response.text();
  },

  /** A font file of the snapshot's by its hash, as bytes (its Export, note 109). */
  async fileBytes(id: string, sha256: string): Promise<Uint8Array> {
    const response = await snapshotFetch(`${API_BASE}/snapshot/${id}/file/${sha256}`, { method: 'GET' });
    if (!response.ok) throw await snapshotError(response, 'Could not read the file');
    return new Uint8Array(await response.arrayBuffer());
  },

  /** Fetch one stored file with the session cookie. */
  async file(id: string, kind: SnapshotFileKind): Promise<Blob> {
    const response = await snapshotFetch(`${API_BASE}/snapshot/${id}/${kind}`, { method: 'GET' });
    if (!response.ok) throw await snapshotError(response, `Could not load the snapshot ${kind}`);
    return response.blob();
  },
};

export default {
  workspaceApi,
  preferencesApi,
  thumbnailApi,
  snapshotApi,
};
