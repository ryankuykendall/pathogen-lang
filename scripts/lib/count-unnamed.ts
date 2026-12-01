// The sum behind scripts/count-unnamed-files.ts: every workspace's bytes that
// nothing names, through the API's two admin routes (GET /admin/workspace-ids,
// GET /admin/workspace/:id/unnamed-files). Read-only.

export interface UnnamedTotal {
  workspaces: number;
  storedBytes: number;
  unnamedBytes: number;
  unnamedFiles: number;
  /** The workspaces with the most unnamed bytes, largest first. */
  largest: { workspaceId: string; unnamedBytes: number; unnamedFiles: number }[];
  /** Workspaces whose count failed, with the API's answer. */
  failed: { workspaceId: string; status: number }[];
}

interface WorkspaceCount {
  workspaceId: string;
  storedBytes: number;
  unnamed: { sha256: string; size: number }[];
  unnamedBytes: number;
}

export async function countUnnamed(
  fetchImpl: typeof fetch,
  apiBase: string,
  token: string,
  { top = 10 }: { top?: number } = {},
): Promise<UnnamedTotal> {
  const get = async (path: string): Promise<Response> =>
    fetchImpl(`${apiBase}${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`);
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const res = await get(`/admin/workspace-ids${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
    if (!res.ok) throw new Error(`GET /admin/workspace-ids answered ${res.status}`);
    const page = (await res.json()) as { ids: string[]; cursor: string | null };
    ids.push(...page.ids);
    cursor = page.cursor;
  } while (cursor);

  const total: UnnamedTotal = {
    workspaces: 0,
    storedBytes: 0,
    unnamedBytes: 0,
    unnamedFiles: 0,
    largest: [],
    failed: [],
  };
  for (const id of ids) {
    const res = await get(`/admin/workspace/${encodeURIComponent(id)}/unnamed-files`);
    if (!res.ok) {
      total.failed.push({ workspaceId: id, status: res.status });
      continue;
    }
    const count = (await res.json()) as WorkspaceCount;
    total.workspaces++;
    total.storedBytes += count.storedBytes;
    total.unnamedBytes += count.unnamedBytes;
    total.unnamedFiles += count.unnamed.length;
    if (count.unnamedBytes > 0) {
      total.largest.push({ workspaceId: id, unnamedBytes: count.unnamedBytes, unnamedFiles: count.unnamed.length });
    }
  }
  total.largest.sort((a, b) => b.unnamedBytes - a.unnamedBytes);
  total.largest = total.largest.slice(0, top);
  return total;
}
