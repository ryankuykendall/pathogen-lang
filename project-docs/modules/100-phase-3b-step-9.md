# Phase 3b, step 9: three surfaces, the CHANGELOG, the push (build record)

Note 91's step 9: "One program through the CLI, VS Code and the playground, outputs compared; the CHANGELOG (for your approval); the push, API first." Done when: your go-ahead.

2026-11-30. The user, after step 8: "Let's fix the auth bug then move onto step 9". The auth fixes are in note 99 (three commits: 5b505d45, 8bfc1d84, d1b41719).

## The three surfaces

`verify/verify-3b-step9-surfaces.ts`, 15/15 (`verify-3b-step9-surfaces-results.json`; screenshots in `verify/3b-step9/`). It's 3a's check (note 86) with a project of CSV and TSV files. Each surface runs through the code it ships:
- **CLI:** the built `dist/cli.js`, `--json`, `--print-logs`, and `--output-svg-file` with `--png` (`3b-step9/cli.svg`, `cli.png`).
- **VS Code:** the extension's `out/preview-modules.js` with its bundled library reads the project from disk. The real webview page draws it, under its CSP, with the bundled compiler (`3b-step9/vscode-preview.png`). The `.vsix` was rebuilt for this (`npm run build:vscode`); it's packaged locally, not published.
- **The playground:** the real dev playground, signed in, a saved workspace holding the same files. The owner's load leaves `data/pad.csv` deferred, so it's read by its hash (`3b-step9/playground.png`).

The program touches each rule of docs/data-import.md "CSV and TSV":
- types read from the cells;
- a postcode kept as text by its leading zero;
- true and false;
- a quoted cell with the delimiter, with `""`, and with a line break;
- one file imported two ways (read, and with declared columns that leave `postcode` out);
- semicolons and decimal commas through a format kept in a module;
- `skip` and `comment`;
- `header: false`;
- a TSV read by a module;
- an empty CSV;
- two large files.

**Result:**
- The three drawings are the same, path by path, within 1e-9.
- The widths the program draws show what was read: `0150` as four characters, the declared import as another value of four rows, `""` as one quote, a line break kept, `1,5` and `0,25` as 1.5 and 0.25.
- The playground's console shows each of the nine log lines the CLI prints with `--print-logs`, at its line, in the same words:
  - the types read, for eight imports, in each of the note's forms: after the path; inside `with { }`; in the format, in its module; with `…` keys for a file without a header;
  - the module's line labelled with its file;
  - and the column the declared import leaves out.
- Then one CSV mistake, `77,000` in a row: the CLI's `data/cities.csv line 4: 7 cells, but the header has 6` / `imported from main.pathogen line 3`, in the same words in VS Code's preview errors and in the playground's error panel.

No code changed for step 9. The first run stopped at the playground: the dev API had stopped (below).

## The dev stack, twice

- **My dry run stopped the dev API.** A `wrangler deploy --dry-run --config api/wrangler.toml`, to check the API bundles after the auth fix, wrote into `api/.wrangler/tmp`, which the running dev API uses. Its next reload couldn't find its own entry (`Could not resolve …/middleware-loader.entry.ts`), and it stopped answering. The dev stack was restarted. Don't run the dry run while `dev:stack` runs.
- **wrangler's local proxy crashed once more** during step 8's round trip, after the auth fix: `Error inside ProxyWorker: Network connection lost.` The copy's create never reached the Worker. 3a met the same proxy failing on large request bodies (note 84). It's wrangler dev's own, not the Worker's, and production has no such proxy. In that run the owner's session cookie was still there (the check now records it), as the fix intends. The dev stack was restarted again.

## The CHANGELOG

The draft is `tmp/phase3/changelog-3b-draft.md`. It covers every commit since the last entry (92e0c7b0, 2026-11-27): notes 87 to 100, steps 0 to 9, and the auth fixes. It names the four new built-in names. Its content review, two passes, is `reviews/phase-3b-changelog-review.md`: five must-fix findings, all taken, and the rest taken too. It goes into CHANGELOG.md only with your approval. The test count is step 9's tree's, 10,347 (`tmp/phase3/3b-step9-tree.log`).

## The push

Note 91 says "API first", as 3a's push was (note 84). In 3b that can't be clean. `.csv` and `.tsv` join one list, `DATA_EXTENSIONS`, which the API and the playground both read. Every commit that teaches the API CSV also teaches the playground. And Pages deploys every push to main.

What's unpushed that redeploys the API: steps 0 to 5a (the API's watch list, the data extensions, the messages), and the three auth fixes.

1. **Two pushes, API first** (as 3a):
   - `git push origin 2815c09b:main` sends steps 0 to 5a. The API learns CSV. The site deploys at the same commit, with CSV files but without steps 6 and 7: the editor checks a CSV as JSON, and it's highlighted as JSON, for the minutes until the second push.
   - Wait for "Deploy pathogen-api" to succeed. It cancels a run in progress on a new push, so nothing else goes until it's done.
   - `git push origin main` sends the rest and the CHANGELOG. The auth fixes deploy the API a second time.
2. **One push.** The site and the API deploy together, a minute or two apart. Until the API's deploy finishes, a save of a CSV file is refused by the old API. Autosave retries on its interval, so it heals once the API is up. An upload or a copy made in those minutes fails once and is retried by hand.

Either way, push only on your go-ahead.

## Your answers, 2026-11-30

"1. approved; 2. approved; 3. keep it; 4. let's do two pushes; Go ahead and begin your pushes."

1. **The CHANGELOG entry is approved** as reviewed. It's in CHANGELOG.md word for word, dated 2026-11-30.
2. **The 503's wording is approved:** `Couldn't check who you are just now. Try again in a moment.`
3. **The security fix stays** (8bfc1d84, and the production line in d1b41719).
4. **Two pushes, API first:** `git push origin 2815c09b:main`, wait for "Deploy pathogen-api", then `git push origin main`.

## Pushed, 2026-11-30

1. `git push origin 2815c09b:main` (92e0c7b0..2815c09b): steps 0 to 5a. "Deploy pathogen-api" (run 46512020657) succeeded.
2. `git push origin main` (2815c09b..61d7d21a): steps 5b to 9, the auth fixes and the CHANGELOG. The auth fixes deployed the API again (run 46512698197), which succeeded.

Read-only checks of production after the second push (`tmp/phase3/prod-3b-probe.ts`, GET requests only):
- step 7's `utils/cm-csv-language.js` is served, 142 s after the push;
- the highlight bundle exports `csvCellKind` and `defaultHintsOf`, and the library holds `answerDataCheck`;
- the docs page has the approved line ("A CSV file that no program or module imports is checked without hints") and the CSV section;
- the homepage and Explore answer 200;
- the API's `/me` answers a visitor `200 {"currentUser":null}`.

Not checked live: making a CSV file in a signed-in workspace, which would write to production.

3b is shipped to pathogen.studio. The npm package and the VS Code extension stay on the backlog ("Waiting a while").
