# Font files, build step 2: the API

2026-11-30. Note 104's step 2 (decisions 7 to 9, and your answer 3b), in four commits. Local, not pushed: the API goes out first, minutes before the site, at the end (note 104, decision 1). Until the site's step 5, the playground refuses fonts by its own rule: `canHold` (`playground/services/uploads.ts:155`) admits only `.pathogen` and data files at every way in (uploads, Upload folder, a drop on the tree, a project or `.zip`), so the API learning fonts lets none in early (decision 2).

## The plan

| Commit | What |
|---|---|
| 2a | **Storing a font.** `PUT /workspace/:id/font`: the raw body, read under the 20 MB cap (`readCapped`, which counts as it reads), checked with `checkFontFile` (no WOFF2 decoder on the server: a `.woff2` passes on its header), stored and hashed as sent, with its type (`font/ttf`, `font/otf`, `font/woff`, `font/woff2`). The R2 types gain `httpMetadata`, so a blob's type can be read back; the file routes answer with the stored type instead of always `text/plain`; a copy keeps each blob's type (today it stamps every copy `text/plain`). The API imports `src/host/font-file-check.ts` alone (not the Google catalog), `deploy-api.yml` watches it, and the bundle is measured before and after |
| 2b | **Saving a font's path.** `ALLOWED_KINDS` gains `'font'`, and `KINDS_HELD` the docs' words ("…and font files (.ttf, .otf, .woff and .woff2)"). A save refuses a font path sent as text, and one whose blob isn't a font (its stored type), the current manifest's included, so renaming `a.json` to `a.ttf` can't pass |
| 2c | **Fonts never sent as text** (decision 8): every load, copy, snapshot view and approval source defers a font (`deferred`, with its hash), never `text: ''`. **Visitors never get a font's bytes** (decision 9): the public approval source lists a font by its size only (`withheld`), and `/approval-source/:id/file/:sha256` refuses a font's hash. The two readers of that source (`website/approval-source.ts`, `playground/utils/detail-source-files.ts`) accept the new entry. Admins still read fonts by hash |
| 2d | **Your answer 3b:** a count of the bytes nothing names: an admin route that, for one workspace, lists its blobs and the names in its manifest, snapshots, queue entry and approval; a script sums it over the workspaces. And the four comments that say a sweep exists (it doesn't) are corrected |

## Measured

The API Worker, bundled the same way before and after (esbuild, unminified, `api/src/index.ts`): 194,121 bytes before step 2, 200,233 after 2a (+6.1 KB: the font checks and the route). The Google catalog stays out of it.

## New wordings (for your approval with the CHANGELOG)

- 413: `A font file can be at most 20 MB.`
- 400: `The file is not a font file: …` and the other `checkFontFile` answers, after "The file".
- A font path sent as text: `"fonts/a.ttf" is a font file: add it as its bytes (PUT /workspace/:id/font), then name it by its sha256.` (for a client, not a person: the playground sends fonts as bytes)
- A font path naming a blob that isn't a font: `"fonts/a.ttf" names a file that isn't a font.`
- A `.pathogen` or data path naming a font: `"data/a.json" names a font file, which only a .ttf, .otf, .woff or .woff2 path can hold.`
- What a workspace holds (the docs' words, `KINDS_HELD`): `a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .csv and .tsv) and font files (.ttf, .otf, .woff and .woff2).`
- A visitor asking for a font's bytes: `A workspace's font files stay with its owner.` (403)
