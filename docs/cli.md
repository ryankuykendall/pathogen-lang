# CLI Reference

The pathogen-lang CLI compiles extended SVG path syntax into standard SVG path strings or complete SVG files.

## Installation

```bash
npm install -g pathogen-lang
```

Or use with npx:

```bash
npx pathogen-lang [options]
```

## Basic Usage

### Compile a File

```bash
pathogen-lang input.pathogen
```

Or with the explicit flag:

```bash
pathogen-lang --src=input.pathogen
```

### Compile a Folder

```bash
pathogen-lang my-gears
```

Compiles the project's main: the first entry in `my-gears/pathogen.json`'s `entryPoints`, or `my-gears/main.pathogen` when there's no list. See [Projects and Files](#projects-pathogenjson).

### Compile Inline Code

```bash
pathogen-lang -e 'circle(100, 100, 50)'
```

### Read from Stdin

```bash
echo 'let x = 50; circle(x, x, 25)' | pathogen-lang -
```

```bash
cat myfile.pathogen | pathogen-lang -
```

## Fonts and Files

The CLI reads the files a program names — fonts in `@font`, other `.pathogen` files in [`import`](#modules-importing), and [data files](#cli-data-files) — from inside the program's [project folder](#projects-the-project-folder): the nearest folder with a `pathogen.json`, from the file's own folder upward, stopping before your home folder. If none has one, it's the file's own folder. Paths in `@font` and `import` start with `./`, `../` or `/`, and a leading `/` now means the project folder rather than your computer's root — see [What changed](#projects-projects-and-files).

```bash
pathogen-lang --root=. poster/main.pathogen   # use the current folder as the project folder
```

Code passed with `-e` or on standard input uses the current folder as its project folder, and its `./` paths, in `@font` and `import` alike, start there too. With `--root` naming a folder the current folder isn't in, they start at that folder instead, and so does the search for a family's `fonts/` folder:

```bash
cat poster/main.pathogen | pathogen-lang --root=poster -   # ./fonts/… means poster/fonts/…, and families look in poster/fonts/
```

**Fonts named by family** (`@font "Raleway" 700;`) are looked up on your computer first — the folders in `PATHOGEN_FONT_DIRS`, then the nearest `fonts/` folder (in the program's folder or up to seven folders above it), then the system font folders — and otherwise downloaded once from Google Fonts. The CLI downloads the complete font file, so a family has all its characters, and keeps it in a cache folder for next time. When neither has the weight you asked for, the nearest weight is used, with a `font-weight` warning: Google Fonts' nearest weight, or the nearest one on your computer when Google Fonts doesn't have the family or can't be reached. [Font Loading by Environment](#path-blocks-font-loading-by-environment) has the details, including which file names are found and how weights are matched.

```bash
pathogen-lang --offline poster.pathogen          # never download
PATHOGEN_OFFLINE=1 pathogen-lang poster.pathogen # the same, for a whole shell or CI job
PATHOGEN_CACHE_DIR=./.font-cache pathogen-lang poster.pathogen
```

A font that can't be loaded stops the compile with an error at its `@font` line. With downloads off, a family that isn't on your computer or in the cache is a `font-load` warning instead, and only the calls that need it fail; add `--strict=font-load` to make it an error. If downloads fail on your network (a proxy, for example), unzip the family's Google Fonts download into the `fonts/` folder nearest your program (create one beside the program if there's none) — for example, to `fonts/Raleway/`. The CLI finds each weight there, `static/` folder included.

| Option or variable | Effect |
|--------------------|--------|
| `--root=<folder>` | Use this folder as the project folder |
| `--offline` | Never download fonts |
| `PATHOGEN_OFFLINE=1` | Same as `--offline` |
| `PATHOGEN_FONT_DIRS` | Extra font folders, separated by `:` (`;` on Windows), searched first |
| `PATHOGEN_CACHE_DIR` | Where downloaded fonts are kept (default: your system's cache folder) |
| `--max-data-size=<MB>` | Read data files up to this many megabytes (default: 50) |

### Data files

A program's [data imports](#data-import-data-imports), such as `import gears from "./data/gears.json";`, `import settings from "./data/settings.yaml";` or `import cities from "./data/cities.csv";`, are read from the project folder by the same path rules as modules.

A data file can be up to 50 MB, about half a million short JSON records, or two million short CSV rows. The same limit covers an imported SVG file ([SVG Import](#svg-import-svg-import)). Read into Pathogen values, a file takes more memory than its size on disk, and when Node.js runs out of the memory it's allowed, the compile crashes with an error that names no file. The limit makes an oversized file stop first, with a message that names it, at its import line:

```text
import file "./data/trips.json" is 82 MB, more than the 50 MB a data file can be. To read it anyway, pass --max-data-size=100 (in VS Code, the pathogen.maxDataSize setting).
```

To read a larger file, raise the limit, in megabytes:

```bash
pathogen-lang --max-data-size=200 map.pathogen
```

The value must follow `=` and be a whole number from 1 up. If you raise the limit and then see `JavaScript heap out of memory`, give Node.js more room too: `NODE_OPTIONS=--max-old-space-size=8192 pathogen-lang …`.

The playground has its own, smaller limits: a data file or an SVG file up to 5 MB, and a workspace up to 50 MB and 20 files, data files included ([Limits](#workspace-files-limits)). So a data file or an SVG file over 5 MB is left out when the project comes into a workspace, and a project over 50 MB or 20 files doesn't come in at all.

## Output Options

### Output Path Data to File

```bash
pathogen-lang --src=input.pathogen -o output.txt
pathogen-lang --src=input.pathogen --output output.txt
```

### Output as Complete SVG File

Generate a complete SVG file with the path embedded:

```bash
pathogen-lang --src=input.pathogen --output-svg-file=output.svg
```

This creates a ready-to-use SVG file that can be opened in any browser or image viewer.

### Output as PNG

```bash
pathogen-lang --src=input.pathogen --output-svg-file=out.svg --png=out.png
pathogen-lang --src=input.pathogen --png=out.png --scale=2
```

Rasterizes the compiled SVG in a headless browser at the program's viewBox size, multiplied by `--scale` (1–4, default 2). Requires the `puppeteer` dev dependency; the CLI exits with an error naming it if it is missing. Composes with `--render-gpu` for programs that use GPU-rasterized gradients.

`--render-gpu` opens the playground's gradient renderer in that same headless browser. Set `PATHOGEN_GPU=off` in the environment to route it through the Canvas 2D fallback instead of WebGPU — the same switch as `?gpu=off` in the playground — when you want to see what a browser without WebGPU will draw.

Text from a [text layer](#layers-textlayer) is set in the fonts the program's [`@font`](#path-blocks-font-directive) lines load, font files and family names alike, the way the playground's [PNG export](#exporting-png-export) does. A family no `@font` line loads is found the way headless Chrome finds it: a font of that name installed on your computer, then the next name in the style's `font-family` list, then Chrome's default font, usually a serif such as Times. A font in your project's `fonts/` folder or in `PATHOGEN_FONT_DIRS` is used only through an `@font` line. Only the PNG carries the fonts: the SVG from `--output-svg-file` only names them.

### Output as JSON

```bash
pathogen-lang --src=input.pathogen --json
pathogen-lang --src=input.pathogen --json -o result.json
```

Prints one JSON document with every layer's path data, styles, and per-fragment source records, the defs, CSS properties, logs, warnings, the stdlib functions the program called, any missing glyphs, and the full command trace. See [Structured Output](#debug-structured-output). `--json` cannot be combined with `--output-svg-file`, `--render-gpu`, or `--png`.

### Round the numbers

```bash
pathogen-lang --src=input.pathogen --to-fixed=2
```

Rounds every coordinate to that many decimal places, from 0 to 20. It's the playground's **Precision** setting ([Optimizing output](#exporting-optimizing-output)), which offers 0 to 4. Without it, numbers keep their full precision. The value must follow `=`: `--to-fixed 2` is an unknown option.

## Log Output

Pathogen programs can use `log()` to produce diagnostic output. By default, the CLI discards log entries. Two flags expose them:

### Print to stderr

```bash
pathogen-lang -e 'let x = 42; log(x); M x 0' --print-logs
```

Output on stderr:
```text
[line 1] x = 42
```

A log from an [imported file](#modules-an-imported-file-runs-on-its-own) names that file: `[parts/gears.pathogen line 12] toothDepth = 6`.

The path data still goes to stdout, so logs don't interfere with piping:

```bash
pathogen-lang -e 'log("hello"); circle(50, 50, 25)' --print-logs > output.txt
```

### Write structured JSON

```bash
pathogen-lang --src=input.pathogen --log-file=logs.json
```

This writes the full `LogEntry[]` array with line numbers and typed parts:

```json
[
  {
    "line": 3,
    "parts": [
      { "type": "value", "label": "x", "value": "42" }
    ]
  },
  {
    "line": 12,
    "file": "parts/gears.pathogen",
    "parts": [
      { "type": "value", "label": "toothDepth", "value": "6" }
    ]
  }
]
```

An entry from an [imported file](#modules-an-imported-file-runs-on-its-own) has a `file` field naming it, as its path from the project folder. A warning from an imported file has the same field in `--json` output.

Both flags can be combined:

```bash
pathogen-lang --src=debug.pathogen --print-logs --log-file=logs.json --output-svg-file=out.svg
```

## Warnings and strict mode

Warnings (see [Debug & Console](#debug-warnings)) go to stderr and leave the exit code at 0. To fail a build on them instead:

```bash
pathogen-lang input.pathogen --strict               # any warning stops the build
pathogen-lang input.pathogen --strict=non-finite    # only the named codes
pathogen-lang input.pathogen --strict=non-finite,gradient
```

The first matching warning becomes an error, positioned when the warning has a position, and the exit code is 1. The codes are the ones listed under [Warnings](#debug-warnings). An unknown code is itself an error and lists the valid ones; so is `--strict=` with nothing after it — use `--strict` alone for every code. See [Strict mode](#debug-strict-mode) for when to use it.

## SVG Styling Options

When using `--output-svg-file`, you can customize the appearance:

| Option | Default | Description |
|--------|---------|-------------|
| `--stroke=<color>` | `#000` | Stroke color |
| `--fill=<color>` | `none` | Fill color |
| `--stroke-width=<n>` | `2` | Stroke width |
| `--viewBox=<box>` | `0 0 200 200` | SVG viewBox |
| `--width=<w>` | `200` | SVG width |
| `--height=<h>` | `200` | SVG height |

**ViewBox precedence:** if the source program contains a [`define ViewBox`](#viewbox-viewbox) statement, the source value wins and the `--viewBox`/`--width`/`--height` flags are ignored. The flags apply only when the source has no `define ViewBox`.

### Styling Examples

Red circle with no fill:

```bash
pathogen-lang -e 'circle(100, 100, 50)' \
  --output-svg-file=circle.svg \
  --stroke=red \
  --stroke-width=3
```

Blue filled polygon:

```bash
pathogen-lang -e 'polygon(100, 100, 80, 6)' \
  --output-svg-file=hexagon.svg \
  --stroke=navy \
  --fill=lightblue \
  --stroke-width=2
```

Large canvas with custom viewBox:

```bash
pathogen-lang --src=complex.pathogen \
  --output-svg-file=output.svg \
  --viewBox="0 0 800 600" \
  --width=800 \
  --height=600
```

## Help and Version

```bash
pathogen-lang --help
pathogen-lang -h

pathogen-lang --version
pathogen-lang -v
```

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Error (parse error, failed assertion, file not found, a font that can't be loaded — unless downloads are off, which makes it a warning — a path outside the project folder, unknown option, `--png` without puppeteer, a warning under `--strict`, etc.) |

Warnings (see [Debug & Console](#debug-warnings)) are printed to stderr as `file:line:col: warning: message`, where `file` is the compiled file's path as you typed it, or, for a warning from an [imported file](#modules-an-imported-file-runs-on-its-own), that file's path from the project folder (`parts/gears.pathogen:12:5: warning: …`); when the same warning repeats from one site with only its numbers changing, the first instance is followed by `  … N more like this`. Warnings do not change the exit code unless [`--strict`](#cli-warnings-and-strict-mode) is set, and `--json` lists every instance.

## File Extensions

The file you compile can have any extension, though `.pathogen` is the convention. Files you import can't: a module's path ends in `.pathogen`, and a data file's extension decides how it's read ([File types](#data-import-file-types)).

## Examples

### Generate a Spiral

```bash
pathogen-lang -e '
M 100 100
for (i in 1..50) {
  L calc(100 + cos(i * 0.3) * i * 1.5) calc(100 + sin(i * 0.3) * i * 1.5)
}
' --output-svg-file=spiral.svg --stroke=teal --stroke-width=2
```

### Process Multiple Files

```bash
for file in examples/*.pathogen; do
  pathogen-lang --src="$file" --output-svg-file="${file%.pathogen}.svg"
done
```

### Use in a Build Script

```json
{
  "scripts": {
    "build:icons": "pathogen-lang --src=src/icons.pathogen --output-svg-file=dist/icons.svg"
  }
}
```
