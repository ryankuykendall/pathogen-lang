# Blog

Guidelines and playbook for blog content authoring, review, and publication.

## Overview

- Blog posts are markdown files with YAML frontmatter (title, slug, date, description — all required except description)
- Compiled by `scripts/build-blog.ts` to: `playground/utils/blog-content.js` (SPA) + `website/blog-static/` (SEO static pages)
- Scaffold new posts: `npx tsx scripts/new-blog-post.ts`
- Build: `npm run build:blog`

## Frontmatter

```yaml
---
title: "Post Title"
slug: post-slug
date: 2026-01-15
description: "Optional description shown in blog index"
# Optional — posts in a multi-part series (see Multi-Part Series below):
# series: "Series Name"
# seriesPart: 1
# seriesDescription: "Shown on the blog index's series section (part 1 only)"
---
```

The `slug` must match the filename (without `.md`).

## Content Guidelines

- Open posts that assume prior material with a `> **Prerequisites:** …` blockquote naming assumed knowledge, with links — per [Voice and Audience](../guidelines/voice-and-audience.md)
- Use proper heading hierarchy (h1 title auto-added, start content at h2)
- Use `<code>` for inline code, fenced code blocks with language tags
- Supported syntax highlighting languages: pathogen, javascript/js, bash/shell, json, yaml/yml, html/xml, toml, text (plain: compiler output, signatures, formulas, CSV). Every language but pathogen comes from one list the docs share, `scripts/lib/fence-languages.ts`; add a language there, never in a build script
- Every untagged or ```pathogen fence must parse — `tests/docs-examples.test.ts` checks the blog as well as `docs/`. Code that isn't Pathogen takes its own tag; Pathogen shown failing on purpose is tagged ```pathogen invalid (it renders exactly like ```pathogen)
- Images/assets go in `website/blog/assets/` and are referenced relatively

## Blog Sample Pipeline (`website/blog/samples/`)

Blog posts embed interactive `<mini-workspace>` demos that display Pathogen source code alongside a rendered SVG preview. The pipeline for creating and integrating samples:

### How It Works

1. **Author** a `.pathogen` source file in `website/blog/samples/postN/`
2. **Compile** the source to SVG using the CLI
3. **Reference** the sample in the blog markdown via `<mini-workspace src="...">`
4. **Build** the blog — `scripts/build-blog.ts` processes the tags

### Step-by-Step

```bash
# 1. Create sample source file
#    Dimensions come from the `define ViewBox(0, 0, W, H);` statement —
#    do NOT add the legacy `// viewBox="..."` line-1 comment (dropped
#    convention; the define is the single source of truth)
vim website/blog/samples/post1/my-sample.pathogen

# 1.5. Format the sources (REQUIRED before review/publication).
#    The mini-workspace code panel soft-wraps long lines badly, so every
#    published sample must be formatter-clean — one style declaration per
#    line, canonical wrapping. validate-samples flags unformatted files.
#    Formatting never changes compiled output; if in doubt, recompile and
#    diff the SVG (it must be byte-identical).
npm run format:samples -- website/blog/samples/post1

# 2. Compile every sample under website/blog/samples/ to SVG.
#    Auto-detects viewBox/width/height from the define ViewBox statement
#    (legacy comment forms still recognized for old samples), picks the GPU or
#    CPU pipeline based on gradient types, and emits the inspector metadata
#    block the mini-workspace inspector needs (Layers / Palette / CSS Vars).
#    Incremental by default; pass --force to rebuild every SVG, or
#    --post=N to scope to a single post directory.
npm run compile:samples
# npm run compile:samples -- --post=1
# npm run compile:samples -- --force

# 3. Reference in blog markdown
#    <mini-workspace src="samples/post1/my-sample.pathogen" caption="..." code-open></mini-workspace>

# 4. Build
npm run build:blog    # processes tags → blog-content.js + blog-static/
npm run build:website # assembles public/ including samples
```

> **Don't bypass `compile:samples`.** Hand-rolled `npx tsx src/cli.ts …` works,
> but historically authors omitted `--include-metadata` (or `--render-gpu` /
> `--scale`) from the manual command and shipped SVGs that rendered correctly
> but produced an empty inspector panel — a silent regression. The script
> centralizes those flags so every sample stays inspector-compatible.

### Samples with several files

A sample can be a project: a program with the modules, data files, SVG files and font files it imports. Give it a folder of its own inside the post's samples folder, and name its program in the tag:

```
website/blog/samples/post58/
├── rings.pathogen              a one-file sample, as always
└── gear-train/                 a sample with several files: this folder is the project
    ├── main.pathogen           the program the tag names
    ├── main.svg                its drawing, written by compile:samples
    ├── parts/gears.pathogen    a module
    ├── data/sizes.csv          a data file
    └── fonts/Baumans-Regular.ttf
```

```html
<mini-workspace src="samples/post58/gear-train/main.pathogen" caption="..." code-open></mini-workspace>
```

- **The folder is the project,** as a project folder is for the CLI: `main.pathogen` finds `./parts/gears.pathogen` from there.
- **Every file in it that a workspace can hold goes with the sample.** The code panel lists them, and **Open in Playground** makes a workspace with all of them. Left out: a program's own drawing (`main.svg` beside `main.pathogen`), files of a kind a workspace doesn't hold (a licence's `.txt`, a `.png`), and names that start with a dot.
- **Don't name an SVG file after a program in the same folder.** `compile:samples` writes `badge.svg` beside `badge.pathogen`, and would write over an imported `badge.svg`.
- **`pathogen.json` only when the sample has several programs.** Without one, `main.pathogen` is the main, and the new workspace writes its own.
- **The text travels in the post's page,** and in the app's copy of every post, so a sample's files are small: at most 128 KB each and 256 KB together. A font file is fetched from the blog when a workspace is made, so it doesn't count. The build stops with a message that names the sample when one is over, when the folder holds more than 20 files, or when `src` names a module or a file that isn't there.
- **`compile:samples`** compiles each program in the folder and none of its modules, and compiles again when any file in the folder changes. **`format:samples`** formats every `.pathogen` file in it. **`validate:samples`** checks the program's drawing and that each of its `.pathogen` files is formatter-clean.
- **With several programs, the preview follows the program a reader opens.** `compile:samples` draws every program in the folder, the build tells the embed where each drawing is, and opening `seven-of-diamonds.pathogen` in the panel shows the seven. Opening a module or a data file leaves the preview on the last program shown, as a workspace's preview stays put when a file is opened. **Open in Playground** is unchanged: the workspace opens on its main.
- **A text layer set in the sample's own font file shows in that font.** A drawing is an SVG, which names a font without carrying it, so the embed gives its preview the sample's font files the drawing's text names (`playground/utils/sample-text-fonts.ts`). Only then is a font fetched: a sample that draws its letters as paths brings its font for the compile, and the embed never asks for it. **A family loaded by name** (`@font "Baumans";`) has no file to give: its text layer shows a fallback font in the embed for a reader who doesn't have the font, so show that case as a listing or draw the letters as paths. `validate:samples`' preview PNGs don't load a sample's fonts either.
- **In a post, the panel shows the open file's name and "4 files".** The name slides the files in as a drawer over the code. Write the program so a reader who never opens the drawer still follows it: say in the post what each file holds.

### JSON in posts and samples

Every piece of JSON a reader sees is written one way: a sample's data files (`.json`, `.geojson`, `.topojson`, `.fold`, and `pathogen.json`), which the code panel shows as they are, and every ` ```json ` fence in a post's body.

- **The way** is `JSON.stringify(data, null, 2)`: two spaces, a key to a line, keys in the order the file has them (not sorted). One difference: **a list that holds only numbers or strings stays on one line,** so a place reads `[-21.94, 64.15]` and a crease `[0, 5]`. A list like that which is too long for a line is packed several to a line when its items are short, and written one to a line when they are long (file names). `scripts/lib/format-json.ts` is the one place that says how.
- **Files:** `npm run format:samples -- website/blog/samples/postN` writes a sample's JSON files this way as it formats its programs. A script that builds a data file writes it with `formatJsonValue`.
- **Posts:** `npx tsx scripts/format-post-json.ts website/blog/<slug>.md` rewrites the post's ` ```json ` fences (`--check` changes nothing).
- **A ` ```json ` fence is whole JSON.** A listing cut short is cut to fewer items and still parses; the sentence before it says so ("with its 453 places cut to three"). A piece that can't stand alone, such as one row with a comma after it, takes ` ```text `.
- **A file over 64 KB is left as its tool wrote it** (`JSON_LEFT_AS_IS_BYTES`). Nobody reads one that size in the panel, and indented it would pass a sample's size limit.
- **The gate** is `tests/blog-json-format.test.ts`, in the full suite: every such file under `samples/` and every ` ```json ` fence in a post.

### Data a sample didn't make up

A sample that draws real things (stars, a coastline, a published crease pattern) draws them from a source, and the post names it:

- **Take the values from the source,** not from memory, and keep a script in the post's `project-docs/` folder that holds what the source printed, works the sample's numbers out from it, and checks the samples and the post against it (`project-docs/modules-articles/a3/star-data.ts`, `a4/build-data.ts`).
- **Name the source in the post's body,** with a link a reader can follow to the same values.
- **A file somebody else published** goes in only when its licence allows copying it, and the licence's notice goes where the copies go: beside the file in the repository, in the post, and as a comment in the sample's program, since a workspace made from the sample holds no `.txt`.

### What `build-blog.ts` Does with `<mini-workspace>`

`processMiniWorkspaceTags()` rewrites each tag:

1. Reads the `.pathogen` source into a `<code>` child, as text. The component reads it from there; CodeMirror highlights it in the browser.
2. Looks for a `.svg` file with the same basename, and if found adds an `<img>` child.
3. A one-file sample that loads a font from its folder (`@font "./fonts/…"`) gets `data-fonts`: each font's path in the new workspace and its address on the blog (`scripts/lib/sample-fonts.ts`).
4. A sample with several files gets its files as a JSON child (`scripts/lib/sample-files.ts`): each text file with its path, text and kind, each font by its path, address and size, and each program's drawing by its address (`drawings`).

The resulting HTML is:
```html
<mini-workspace code-open caption="...">
  <code>the program's source, as text</code>
  <img src="/blog/samples/post58/gear-train/main.svg" alt="..." loading="lazy">
  <script type="application/json" data-sample-files>{"program":"main.pathogen", …}</script>
</mini-workspace>
```

### How `<mini-workspace>` Renders

The web component (`playground/components/blog/mini-workspace.ts`):

1. Shows the `<code>` child's text in its code panel (`<source-files>`, read-only). With a `data-sample-files` child, the panel holds every file of the sample instead (`playground/utils/sample-files.ts` checks them first).
2. Finds the `<img>` child → fetches the SVG URL → feeds it to `<mini-preview>`
3. `<mini-preview>` parses the SVG via `DOMParser('image/svg+xml')` and renders it in a pannable/zoomable viewport
4. **Open in Playground** leaves the code, the fonts and the sample's files for the New Workspace page, which lists a several-file sample's files before it makes the workspace.

**Critical**: Without the `.svg` file, the preview will be blank. The component does NOT compile Pathogen source at runtime — it only displays pre-compiled SVG.

### SVG with CSS Variables / `@property` Declarations

When a sample uses `CSSVar()` / `Color(CSSVar(...))`, the compiled SVG contains `<style>` blocks with `@property` declarations like `syntax: "<color>"`. The `<color>` token breaks XML parsing in `DOMParser` unless the style content is wrapped in `<![CDATA[...]]>`.

The compiler (`src/cli.ts`) automatically wraps `<style>` content in CDATA sections. If you encounter blank previews for reactive-color samples, this is the likely cause — re-generate the SVG from the compiler.

### CSS Variable Color Pickers

The `<mini-workspace>` component auto-detects `@property` declarations with `syntax: "<color>"` in the SVG's `<style>` block and generates interactive color picker controls. This detection happens in `_detectCssVarsFromSvg()`. You can also specify variables explicitly with the `vars` attribute.

### Checklist for New Samples

- [ ] `.pathogen` file with a `define ViewBox(0, 0, W, H);` statement (no legacy `// viewBox="..."` comment — that convention is dropped)
- [ ] Formatter-clean: `npm run format:samples -- website/blog/samples/postN` run after the last source edit (validate-samples warns otherwise). Name the post's folder, never `website/blog/samples`: many older posts' samples predate the current formatter, and a sweep rewrites them all
- [ ] JSON data files and the post's ` ```json ` fences written the blog's way ("JSON in posts and samples")
- [ ] Compiled via `npm run compile:samples` (NOT a hand-rolled `npx tsx src/cli.ts …`)
- [ ] Resulting `.svg` contains `<script id="pathogen-metadata">` — confirms the inspector will populate
- [ ] `<mini-workspace>` tag in blog markdown with `src` pointing to `.pathogen` file
- [ ] A sample with several files: its own folder, `src` naming its program; **Open in Playground** tried on the dev site (the New Workspace page lists every file, and the new workspace draws)
- [ ] `npm run build:blog` succeeds without warnings
- [ ] Visual verify via `npm run dev:website` — open the inspector toggle on each mini-workspace and confirm Layers / Palette / CSS Vars all populate

## Screenshots

A post can show a screenshot of the playground or another tool, written as an image in a paragraph of its own:

```markdown
![The file tree with three files and a folder](images/files-tree.png "An optional caption")
```

The rules are the docs' ([`docs/CLAUDE.md`](../../docs/CLAUDE.md) "Images"), from the blog's own folder:

- **The file** is a PNG in `website/blog/images/` (tracked; folders inside it are fine). Start its name with the post's slug or a short form of it, since every post shares the folder.
- **Alt text is required.** It says what the screenshot shows, for people who can't see it.
- **A paragraph of its own,** with a blank line before and after it. An image in a sentence, a list, a table or a link stops the build, with a message that names the post and the image.
- **A dark version** goes beside it as `files-tree.dark.png`, the same size, and shows in the dark theme. Take both: a light screenshot on a dark page is a white box. Without one, the same image shows in both themes.
- **What `build-blog.ts` does** (`scripts/lib/doc-images.ts`):
  - checks every image;
  - writes a `<figure>` with each version's width and height, so the page doesn't jump as it loads;
  - copies the images posts use to `website/blog-static/images/`, served at `/blog/images/`, and names any file in `website/blog/images/` that no post uses.
- **How it looks:** `playground/utils/doc-image-css.ts`, the string the docs use, in the static page and the SPA's post view.
- **Take them with a script,** one `shoot-<slug>.ts` beside the post's notes in `project-docs/`, on the dev stack, so the set can be taken again. List each screenshot in the post's header comment (an HTML comment under the frontmatter) with what it shows: screenshots of the playground go stale when that part of the UI changes.
- **Older posts** (`unified-export`, `vscode-developer-experience`) hold raw `<img src="/blog/name.png">` tags, with their PNGs in `website/blog-static/` and one theme. They work as they did. Don't write new ones that way.

### Recordings

A post can show a short recording of something that moves (a drawing folding up in another tool), written as an image is, with an `.mp4` for its file:

```markdown
![What the recording shows, start to finish](images/fold.mp4 "An optional caption")
```

- **The file** is an MP4 (H.264, no sound) in `website/blog/images/`, at most 6 MB, with **a still beside it**, `fold.png`, of the same width and height. The page shows the still, at its size, with a player's controls over it.
- **Nothing moves until the reader presses play,** and nothing of the recording is fetched until then (`preload="none"`). It plays without sound, loops, and can be paused. Don't write a recording that has to be watched: say in the text what it shows, since some readers won't play it.
- **Alt text is required** and is the player's name for a screen reader, so it says what happens in the recording. A browser that can't play it shows the alt text as a link to the file.
- **One version.** A recording has no `.dark` file: it shows as it was taken in both themes. Take it on a light page with a border of its own, or of a tool that has one look.
- **Take it with a script** beside the post's notes, as screenshots are, and list it in the post's header comment. `project-docs/modules-articles/b7/fold-in-simulator.ts` is the first: it takes pictures of the page while its steps run and puts them together with `ffmpeg` (`libx264`, `yuv420p`, `+faststart`) at the speed they happened. puppeteer's own `page.screencast` writes WebM, which needs an ffmpeg built with libvpx.
- **A recording of somebody else's tool** names the tool and its author in the caption or the sentence before it, and links it.
- The rules, the messages and the markup are in `scripts/lib/doc-images.ts` with the image rules (`tests/build-docs-images.test.ts`), so the docs can show a recording the same way from `docs/images/`.
- **Checks:** `npm run check-links` checks that every image on a post loads as an image.

## Blogging Playbook

The end-to-end process for creating, reviewing, and publishing blog posts:

### 1. Synopsis

Author and review with the user a ~250-word synopsis for each blog post, including the title. This sets the scope, audience, and goals before any code or prose is written. The default audience and voice come from [Voice and Audience](../guidelines/voice-and-audience.md) — the synopsis may narrow the audience for a given post but must not contradict it.

### 2. Code Examples

Assemble and review code examples that will be incorporated into the post using BBWPs and mini-workspaces. Follow the standards in [`../guidelines/code-example-guidelines.md`](../guidelines/code-example-guidelines.md).

### 3. Draft Blog Post

Author and review a draft blog post that incorporates code examples in mini-workspaces:

- Posts should liberally link to other published blog posts and to the documentation site.
- Posts should be available for review via `npm run dev:website`.

### 3.5 Pre-Review Validation

Before agentic review, format all sample sources (`npm run format:samples --
website/blog/samples/postN` — required; recompile afterwards so SVG mtimes
stay ahead of sources), then run the sample validation script on all sample
directories:

```bash
npm run validate:samples -- website/blog/samples/postN/   # one post
npm run validate:samples                                   # every post
```

This uses Puppeteer to load each compiled SVG (run `npm run compile:samples` first), extract pixel-accurate `getBoundingClientRect()` for every element, and check:

1. **Margin compliance** — all content ≥15px from viewBox edges (`--margin <px>` overrides)
2. **Text-text collisions** — no overlapping text elements
3. **Text-geometry collisions** — no text with ≥15% of its area on the real stroke or fill of path/shape geometry (sampled point by point, not against the element's bounding box, so a label inside a linkage's hull or among dimension lines is judged by what it actually touches); a label that crosses a hairline panel divider is flagged at any overlap, because it has left its column
4. **Geometry-geometry collisions** — no shape covering ≥15% of a code-snippet block's background
5. **GroupLayer usage** — warns if >3 layers but no GroupLayer organization
6. **Dead space** — content must fill at least half the viewBox height
7. **Formatting** — source must be formatter-clean (`npm run format:samples`); unformatted sources soft-wrap badly in the mini-workspace code panel

The script also generates **PNG previews** in `postN/previews/` for use during agentic review. For a single file outside the pipeline, `npx tsx src/cli.ts f.pathogen --output-svg-file=f.svg --png=f.png` does the same; the full authoring method is `project-docs/developer-experience/pathogen-debugging-playbook.md`.

Fix all warnings before proceeding. This is currently a soft gate (warnings only). If visual issues continue to reach agentic review unfixed, escalate to a hard gate by using `--strict`.

### 4. Agentic Review

Draft blog posts go through a structured multi-persona review round table. See the full process in [`../guidelines/agentic-review.md`](../guidelines/agentic-review.md).

When invoking the content-reviewer agent, provide:
- Paths to blog post markdown and sample `.pathogen` files
- Paths to **PNG preview images** (generated in step 3.5) for visual assessment
- Instruct reviewers to Read each PNG and assess against the [schematic checklist](../guidelines/schematic-and-diagram-checklist-plus-antipatterns.md)

### 5. Final Version

Author the final version of the blog post incorporating all feedback compiled from the agentic reviewers.

### 6. Publish and Verify

1. Start local server: `npm run dev:website`
2. Run link checker: `npm run check-links`
3. Fix all broken links.
4. Rebuild the post from its parts.

## Multi-Part Series

When publishing a multi-part blog series:

1. **Different dates** — Posts should be published on different days to correctly preserve their desired order.
2. **Series TOC** — Posts should include a table of contents at the top showing each entry in the series and where the current post is ordered.
3. **Part subtitle** — Posts in a series should include a subtitle worded something like "Part N in our series on [topic or feature area]".
4. **Series frontmatter** — Every post in a series carries `series: "Series Name"` and `seriesPart: N` in its frontmatter; part 1 additionally carries `seriesDescription: "…"`. The blog index uses these keys to group the series into a single labeled section with parts listed in order.

## Shared Content Guidelines

The following shared guidelines apply to blog content:

- [Voice and Audience](../guidelines/voice-and-audience.md) — Audience definition and voice principles for all user-facing writing (applies to new writing only)
- [Code Example Guidelines](../guidelines/code-example-guidelines.md) — Standards for all embedded code examples
- [Example Design System](../guidelines/example-design-system.md) — Token-level design system (colors, typography, spacing, annotation patterns) for every example surface
- [Schematic and Diagram Checklist](../guidelines/schematic-and-diagram-checklist-plus-antipatterns.md) — Review checklist and anti-patterns for diagrams
- [Agentic Review Process](../guidelines/agentic-review.md) — Multi-persona review process for published content
- [Text Collision Debugging](../guidelines/text-collision-debugging.md) — Rules for diagnosing and preventing text-vs-element collisions in diagrams
