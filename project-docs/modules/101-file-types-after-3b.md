# File types after 3b: the order, and no raster images

2026-11-30, after 3b shipped (note 100). The user asked, "What's next in terms of supporting other file types?" I offered four, from note 37's roadmap and the decision log: font files in a workspace, raster images, plain text with string tools, and SVG import.

The user's answer:

> "Let's take raster images off of this list. I am not interested in supporting them in Pathogen. My prioritization would be font files, then .svg, and then .txt."

## The decisions

1. **Pathogen doesn't read raster images** (`.png`, `.jpg` and the like): not as an import, and not as a file in a workspace. This is about input only. Pathogen's own raster output stays as it is: PNG export, the CLI's `--png`, thumbnails.
2. **The order of the next file types:**
   1. **Font files in a workspace** (`.ttf`, `.otf`, `.woff2`);
   2. **SVG import** (`.svg`);
   3. **Text imports** (`.txt`) and the string tools for reading them.

## What this replaces

These records stay as written (the project keeps its trail). Where they plan for images, this note replaces them:
- the domain survey's R4 phase 2, "image sampling (unlocks E4 grid crafts, string-art portraits, mosaic cartoons)" (`domain-survey/04-synthesis/general-language-requirements.md`);
- the decision log: §12 item 12 ("Image sampling next"), §14.3's `.png` `.jpg` row ("size plus pixel sampling"), and §16.4's phase 5 ("images (R4 phase 2)") (`02-decision-log-v1.md`);
- note 37's phase 5: "Globs, sharing libraries between workspaces and people, images".

Checked 2026-11-30: no published page in `docs/` promises image imports, and `backlog.md` has no image entry. So nothing published or planned changes.

## Where each one starts

| In order | Where it stands | What it starts from |
|---|---|---|
| **1. Font files in a workspace** | The CLI and VS Code read `@font "./fonts/Raleway-Bold.ttf";` from the project folder (phase 0b's shared loader). The playground can't hold a font file: an `@font` with a file path gets a warning that suggests a Google Fonts family (docs/workspace-files.md, "Uploading files") | Note 50's limits already list fonts at 20 MB each. A workspace holds only text today, so a font is its first file that isn't text: the API's storage and every carrier (Download workspace, copies, snapshots, public pages, the review screen) meet that for the first time. No language design: `@font` with a path already works |
| **2. SVG import** | Not built. Note 37: "its scope needs another look" | The decision log's §14.3 (a drawing value) and §15.3 (`querySelector`, allow-listed). Note 37's concern: exports from Inkscape, Illustrator or Figma rely on transforms, groups and units, so a first version without them would misplace most real files. The survey never asked for SVG import |
| **3. Text imports** | On hold since 2026-11-24 (note 74, answer 1), with the string methods that went with them; the drafts are in `held-text-imports/`. The reason: reading text formats well needs regular expressions | A design for regular expressions, or for whatever string tools replace them |

Each starts as 3a and 3b did: a design round with mockups and a docs draft for the user's review, before any code. Phase numbers are given when each starts.

## Open

- **YAML.** The user's answer 1 on 2026-11-24 (note 74) listed it among the structured formats to support: "JSON, CSV, TSV, YAML, and SVG". It isn't in today's order. Asked where it goes.

## Your answer, 2026-11-30

> "Let's do YAML before we do .txt. And let's dig into #1 next."

The order is now:
1. **Font files in a workspace:** started 2026-11-30, with its design round (note 102).
2. **SVG import.**
3. **YAML imports** (`.yaml`, `.yml`).
4. **Text imports** (`.txt`) and the string tools for reading them.

## Your answer, 2026-12-11

After YAML import shipped (note 142), asked what comes next:

> "I am not interested in pursuing .txt imports because I feel like users could pretty easily use another programming language in order to convert the .txt files to a more structured format we support. I would like to permanently strike it from the list."

**Text imports (`.txt`) are struck from the list for good,** not held. Don't propose them again. A file Pathogen doesn't read stays an error that lists what it reads, and docs/data-import.md already tells a reader to rename a table saved as `.txt` to `.csv` or `.tsv`.

The list as it ends:
1. **Font files in a workspace:** shipped 2026-12-02 (notes 102 to 115).
2. **SVG import:** shipped 2026-12-05 (notes 116 to 131).
3. **YAML imports:** shipped 2026-12-11 (notes 132 to 142).
4. ~~Text imports~~: struck 2026-12-11.

The string methods drafted with text imports (`held-text-imports/syntax-string-methods-draft.md`) were held only because of them. They stay on the backlog as their own item, without a use case, until you say otherwise.
