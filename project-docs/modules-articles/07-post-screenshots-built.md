# 07: screenshots in a post, with a dark version (step 0b), built

2026-12-12. The plan's step 0b: "Confirm how the build serves them, then reuse the
docs' image handling so a post's screenshot has a dark version. If that proves
more than a small change, light only." It was small. Not committed.

Gallery page: `website/bbwp/2026-12-12-11:00:00--modules--post-screenshots-with-dark-version-built.bbwp.html`

## What was there

Two posts hold screenshots (`unified-export`, `vscode-developer-experience`), as
raw `<img src="/blog/name.png">` tags. Their PNGs were put by hand into
`website/blog-static/`, the build's output folder, which `build-website` copies
to `/blog/`. One theme each, no size in the tag, nothing checked by the build.

## Before and after

| | Before | Now |
|---|---|---|
| In the post | a raw `<img>` tag | `![What it shows](images/name.png "Caption")`, a paragraph of its own |
| The file | by hand in `website/blog-static/` | `website/blog/images/`, copied by the build to `/blog/images/` |
| Dark theme | the light screenshot | `name.dark.png` beside it, if there is one |
| Checked by the build | nothing | alt text, a PNG that exists, where it's written |
| Size in the tag | none: the page jumps as it loads | each version's width and height |

The two older posts are untouched and show as they did.

## What changed

- `scripts/lib/doc-images.ts`: the docs' image code takes a place (`ImagePlace`:
  the folder, the address, the guide its messages name). `DOCS_IMAGES` is the
  default, so the docs build is unchanged; `BLOG_IMAGES` is the blog's.
- `scripts/build-blog.ts`: each post is rendered by its own Marked instance with
  the image renderer; problems stop the build before anything is written; the
  images posts use are copied to `website/blog-static/images/`, and files in
  `website/blog/images/` that no post uses are named. The figure's CSS
  (`playground/utils/doc-image-css.ts`) is in the static page.
- `playground/components/views/blog-post-view.ts`: the same CSS, for the SPA.
- `.gitignore`: `website/blog-static/images/` (a copy; the source is tracked).
- `website/blog/CLAUDE.md`: a "Screenshots" section. `scripts/CLAUDE.md`: the row.
- Tests: three in `tests/build-docs-images.test.ts` ("a post's image").

## Checked

- **Published posts:** the SPA's content (`blog-content.js`) is byte for byte what
  it was. Every static page differs by one thing, the figure's CSS block, the
  same in all 55. Compared with `tmp/modules-articles/compare-diffs.ts`
  over the saved diffs, before and after, and again after the temporary post was
  removed.
- **`verify/0b/verify-0b.ts`** on the dev site against a temporary post
  (`verify/0b/setup.ts` puts it in place and takes it away): 27 checks, all pass.
  - the static page and the SPA's post view, light and dark: which version
    shows, that it loaded, its size, that it fits the column, its caption;
  - a screenshot with no dark version shows in both themes;
  - the theme changed with the post open: the other version shows, no reload;
  - a phone: scaled to the column, no sideways scroll;
  - `unified-export`: its four raw `<img>` screenshots still show.
- The image tests: 25 pass.

## To know

- **A light screenshot on a dark page is a white box** (gallery, screen 4). Each
  post's shoot script takes both themes.
- **Every static page changes** when this is committed, by the CSS block. The
  commit's diff of `website/blog-static/` is large for that reason alone.
- **The older posts' PNGs stay in `website/blog-static/`.** Moving them to
  `website/blog/images/` with dark versions would mean retaking them; not done.
- `npm run check-links` wasn't run for this step: no published post has an image
  written the new way yet. It runs with the first post that does.
