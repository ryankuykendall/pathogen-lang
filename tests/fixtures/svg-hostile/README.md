# A hostile SVG file

`everything.svg` is written by hand, for note 118's "nothing passes through" gate. It holds every way an SVG file can run code or reach out of itself: `<script>` (inline and from an address), event attributes (`onload`, `onclick`, `onerror`, `onbegin`), a `javascript:` link, `<foreignObject>` with a page inside it, `<image>` and `<use>` pointing outside, a `<style>` with `@import`, `url(…)` and `@font-face`, paint that names an outside address, animation, and an attribute whose text is markup.

Every address in it is under `attacker.example`, a name that never resolves, and every script sets `window.top.__svgScriptRan`. So a check can ask two things of anything that touches the file: did the browser try to reach `attacker.example`, and is `__svgScriptRan` set?

Two things read it:

- `tests/security/svg-import-nothing-passes.test.ts`: a program that uses every member of the import, and what its compiled SVG holds.
- `scripts/security-browser-audit.ts` (`npm run security:browser-audit`): the file's markup put straight into the playground's preview, and the file shown as the SVG view's picture.

It isn't one of step 0's real files (`tests/fixtures/svg-import/`), which are exports from drawing tools, kept as downloaded.
