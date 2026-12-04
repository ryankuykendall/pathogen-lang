// SVG import, step 5: an SVG file's round trip through the running dev API
// (`npm run dev:stack`, the API on :8787), each copy compared by its hash.
//
//   npx tsx project-docs/modules/verify/svg-import/api-round-trip.ts
//
// It makes two throwaway workspaces as a throwaway visitor and deletes both.
// It only ever talks to localhost. Writes step5-api-round-trip.md beside it.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

const here = dirname(fileURLToPath(import.meta.url));
const sha = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');
const MB = 1024 * 1024;

interface FileAnswer {
  sha256: string;
  size: number;
  text?: string;
  deferred?: true;
}

new Command()
  .name('api-round-trip')
  .description("An SVG file's round trip through the local dev API, compared by hash")
  .option('--api-base <url>', 'the API to talk to (localhost only)', 'http://localhost:8787')
  .action(async (opts: { apiBase: string }) => {
    const base = opts.apiBase.replace(/\/$/, '');
    if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base))
      throw new Error('This check only talks to localhost.');
    const userId = `svg-round-trip-${randomUUID()}`;
    const call = async (method: string, path: string, body?: unknown): Promise<Response> =>
      fetch(`${base}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    const json = async (res: Response): Promise<Record<string, unknown>> =>
      (await res.json()) as Record<string, unknown>;

    // A real export, the docs' plate, and a file past the load's text budget (2.5 MB).
    const fixture = readFileSync(
      join(here, '../../../../tests/fixtures/svg-import/inkscape/Supporting_hyperplane3_-_ray.svg'),
      'utf8',
    );
    const page = readFileSync(join(here, '../../../../docs/svg-import.md'), 'utf8');
    const plate = /```xml\n([\s\S]*?)```/.exec(page)![1];
    const big = `<svg xmlns="http://www.w3.org/2000/svg">\n${Array.from({ length: 60_000 }, (_, i) => `<path id="p${i}" d="M${i} 0L${i + 1} 1"/>`).join('\n')}\n</svg>\n`;
    const main = 'import plate from "./art/plate.svg";\nplate.toPathBlock().drawTo(0, 0);\n';
    const sent: Record<string, string> = {
      'main.pathogen': main,
      'art/plate.svg': plate,
      'art/real-export.svg': fixture,
      'art/big.svg': big,
      'data/sizes.json': '[4, 8]',
    };

    const rows: string[] = [];
    const failures: string[] = [];
    const check = (what: string, ok: boolean, detail: string): void => {
      rows.push(`| ${what} | ${ok ? 'yes' : '**NO**'} | ${detail} |`);
      if (!ok) failures.push(what);
    };

    const ids: string[] = [];
    try {
      const created = await call('POST', '/workspace', {
        name: 'SVG round trip (throwaway)',
        files: Object.fromEntries(Object.entries(sent).map(([path, text]) => [path, { text }])),
        entryPoints: ['main.pathogen'],
      });
      const createdBody = await json(created);
      check('A workspace with three SVG files is created', created.status === 201, `status ${created.status}`);
      if (created.status !== 201) throw new Error(JSON.stringify(createdBody).slice(0, 300));
      const id = createdBody.id as string;
      ids.push(id);

      // Every file of an answer: its text, sent or read by its hash, against what was sent.
      const compare = async (label: string, workspaceId: string, files: Record<string, FileAnswer>): Promise<void> => {
        for (const [path, text] of Object.entries(sent)) {
          const file = files[path];
          if (!file) {
            check(`${label}: ${path}`, false, 'missing');
            continue;
          }
          let got: string;
          let how: string;
          if (file.deferred) {
            const res = await call('GET', `/workspace/${workspaceId}/file/${file.sha256}`);
            got = await res.text();
            how = `by hash, ${res.headers.get('Content-Type')}`;
            if (!/^text\/plain/.test(res.headers.get('Content-Type') ?? '')) failures.push(`${label}: ${path} type`);
          } else {
            got = file.text ?? '';
            how = 'with the answer';
          }
          const same = sha(got) === sha(text) && file.sha256 === sha(text) && file.size === Buffer.byteLength(text);
          check(
            `${label}: \`${path}\``,
            same,
            `${(Buffer.byteLength(text) / MB).toFixed(2)} MB, ${how}, sha256 ${file.sha256.slice(0, 12)}…`,
          );
        }
      };

      const loaded = await json(await call('GET', `/workspace/${id}`));
      await compare('Load', id, loaded.files as Record<string, FileAnswer>);
      const bigAnswer = (loaded.files as Record<string, FileAnswer>)['art/big.svg'];
      check(
        'The large SVG file is deferred, not sent empty',
        bigAnswer.deferred === true && bigAnswer.text === undefined,
        '',
      );

      // A save that names every file by the hash the load gave, as autosave does.
      const byHash = Object.fromEntries(
        Object.entries(loaded.files as Record<string, FileAnswer>).map(([path, f]) => [path, { sha256: f.sha256 }]),
      );
      const saved = await call('PUT', `/workspace/${id}`, { files: byHash, entryPoints: ['main.pathogen'] });
      check('A save naming each file by its hash', saved.status === 200, `status ${saved.status}`);
      await compare(
        'After the save',
        id,
        (await json(await call('GET', `/workspace/${id}`))).files as Record<string, FileAnswer>,
      );

      const copied = await call('POST', `/workspace/${id}/copy`, {});
      const copiedBody = await json(copied);
      check('A copy', copied.status === 201, `status ${copied.status}`);
      const copyId = copiedBody.id as string;
      ids.push(copyId);
      await compare("The copy's own answer", copyId, copiedBody.files as Record<string, FileAnswer>);
      await compare(
        'A load of the copy',
        copyId,
        (await json(await call('GET', `/workspace/${copyId}`))).files as Record<string, FileAnswer>,
      );

      const refused = await call('PUT', `/workspace/${id}`, {
        files: {
          ...byHash,
          'art/over.svg': {
            text: `<svg xmlns="http://www.w3.org/2000/svg"><title>${'x'.repeat(5 * MB)}</title></svg>`,
          },
        },
        entryPoints: ['main.pathogen'],
      });
      const refusedBody = await json(refused);
      check('An SVG file over 5 MB is refused', refused.status === 400, `"${String(refusedBody.error)}"`);
    } finally {
      for (const id of ids) await call('DELETE', `/workspace/${id}`).catch(() => undefined);
    }

    const report = [
      '# SVG files through the dev API: a round trip',
      '',
      `${new Date().toISOString().slice(0, 10)}, against \`${base}\` (the dev stack). Made by \`api-round-trip.ts\`; both workspaces were deleted afterwards.`,
      '',
      'Each file is compared with what was sent by the SHA-256 of its text, its stored hash and its size.',
      '',
      '| Check | Same | |',
      '|---|---|---|',
      ...rows,
      '',
      failures.length === 0 ? 'Every check passed.' : `**Failed:** ${failures.join('; ')}`,
      '',
    ].join('\n');
    writeFileSync(join(here, 'step5-api-round-trip.md'), report);
    console.log(report);
    if (failures.length > 0) process.exitCode = 1;
  })
  .parse();
