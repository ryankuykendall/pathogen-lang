// Probes for the review of the paint and shape code (reviews/svg-import-paint-shapes-code-review.md).
//
//   npx tsx project-docs/modules/verify/svg-import/probe-review-document.ts
import { SvgDocument, SvgShapeError } from '../../../../src/svg-file/document';
import { PaintError } from '../../../../src/svg-file/paint';
import { SvgFileError } from '../../../../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

function run(name: string, source: string, ask: (doc: SvgDocument) => string): void {
  const began = performance.now();
  let outcome: string;
  try {
    outcome = ask(new SvgDocument(source));
  } catch (err) {
    if (err instanceof SvgShapeError || err instanceof SvgFileError || err instanceof PaintError) {
      outcome = `refused: ${err.describe('a.svg').slice(0, 110)}`;
    } else {
      outcome = `THREW ${String(err).slice(0, 80)}`;
    }
  }
  console.log(`${name.padEnd(46)} ${(performance.now() - began).toFixed(0).padStart(6)} ms  ${outcome}`);
}

const id = (doc: SvgDocument, name: string) => doc.tree.ids.get(name)!;
const paint = (doc: SvgDocument, name: string): string =>
  JSON.stringify(Object.fromEntries(doc.paint.drawn(id(doc, name), doc.matrixOf(id(doc, name)))));

// 1. A chain of <use>, each pointing to the next.
for (const n of [50, 150, 20_000, 250_000]) {
  const chain = Array.from({ length: n }, (_, i) => `<use id="u${i}" href="#u${i + 1}"/>`).join('');
  run(`1. a chain of ${n} <use>`, `<svg ${SVG}>${chain}<path id="u${n}" d="M0 0L1 1"/></svg>`, (doc) =>
    `${doc.drawnShapes(id(doc, 'u0')).length} shape(s)`,
  );
}

// 2. Paint through <use>.
run(
  '2. <use fill="red" opacity=".5"> of a bare path',
  `<svg ${SVG}><defs><path id="p" d="M0 0L1 1"/></defs><use id="u" href="#p" fill="red" opacity=".5"/></svg>`,
  (doc) => `use.styles ${paint(doc, 'u')} | target.styles ${paint(doc, 'p')}`,
);

// 3. <switch> with a <title> first.
run(
  '3. <switch><title/><g>…',
  `<svg ${SVG}><switch id="s"><title>t</title><desc>d</desc><g><path d="M0 0L1 1"/></g></switch></svg>`,
  (doc) => `${doc.drawnShapes(id(doc, 's')).length} shape(s)`,
);

// 4. A visible child of a hidden group.
run(
  '4. <g visibility=hidden><path visibility=visible>',
  `<svg ${SVG}><g visibility="hidden"><path visibility="visible" d="M0 0L1 1"/><path d="M0 0L2 2"/></g></svg>`,
  (doc) => `${doc.drawnShapes(doc.root).length} shape(s) (a browser draws 1)`,
);

// Smaller ones.
run('   stroke-dasharray="4, 2em"', `<svg ${SVG}><path id="p" stroke-dasharray="4, 2em"/></svg>`, (doc) => paint(doc, 'p'));
run('   stroke-dasharray="5,"', `<svg ${SVG}><path id="p" stroke-dasharray="5,"/></svg>`, (doc) => paint(doc, 'p'));
run('   opacity: inherit', `<svg ${SVG}><g opacity="0.5"><path id="p" opacity="inherit"/></g></svg>`, (doc) => paint(doc, 'p'));
run('   a stroke scaled past what a number holds', `<svg ${SVG}><g transform="scale(1e200)"><g transform="scale(1e200)"><path id="p" stroke-width="2"/></g></g></svg>`, (doc) => paint(doc, 'p'));
