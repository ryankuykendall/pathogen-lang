// SVG import, step 4: what the editors' work costs on a large file and a large program.
//
//   npx tsx project-docs/modules/verify/svg-import/measure-editors.ts
//
// An editor asks on every keystroke, so each of these has to stay far under a
// frame's worth of typing delay once the file is read.
import { getCompletions, getDiagnostics, getHoverInfo, resolveModules, StringTextDocument } from '../../../../src';
import { svgSelectorDiagnostics } from '../../../../src/language-services/svg-files';
import { parser } from '../../../../src/parser/pathogen.generated';
import { SvgDocument } from '../../../../src/svg-file/document';
import { summarizeSvg } from '../../../../src/svg-file/summary';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

function time<T>(run: () => T): [T, number] {
  const start = performance.now();
  const result = run();
  return [result, performance.now() - start];
}

// A file about as large as a workspace holds (5 MB): 60,000 shapes, each with an id and two classes.
const shapes = Array.from(
  { length: 60_000 },
  (_, i) => `<path id="shape-${i}" class="cut layer-${i % 40}" d="M${i} 0L${i + 1} 1L${i} 2Z"/>`,
);
const big = `<svg ${SVG} viewBox="0 0 60000 2"><g id="all">${shapes.join('\n')}</g></svg>`;
console.log(`file: ${(big.length / 1e6).toFixed(1)} MB, ${shapes.length.toLocaleString('en-US')} shapes`);

const [document, readMs] = time(() => new SvgDocument(big));
const [summary, summaryMs] = time(() => summarizeSvg(document));
console.log(`read the file:            ${readMs.toFixed(0)} ms (once per text; the loader keeps it)`);
console.log(
  `summarize it:             ${summaryMs.toFixed(1)} ms (once per document) → ${summary.ids.length.toLocaleString('en-US')} ids, ${summary.classes.length} classes, ${summary.shapes.toLocaleString('en-US')} shapes`,
);

const files: Record<string, string> = { '/art/big.svg': big };
const host = {
  projectLabel: '/measure',
  readFile: async (path: string) =>
    files[path] === undefined
      ? ({ ok: false, code: 'not-found', osPath: path } as const)
      : ({ ok: true, bytes: new TextEncoder().encode(files[path]) } as const),
};

// A program with 2,000 queries, half of them misspelled.
const lines = Array.from({ length: 2000 }, (_, i) =>
  i % 2 === 0
    ? `let e${i} = art.querySelector("#shape-${i} , .layer-${i % 40}");`
    : `let e${i} = art.querySelector("#shap-${i} > .layr-${i % 40}");`,
);
const source = `import art from "./art/big.svg";\n${lines.join('\n')}\nlet last = art.querySelector("#");\n`;
const { graph, errors } = await resolveModules(source, { host, entry: '/main.pathogen' });
if (errors.length > 0) throw new Error(errors[0].message);
const doc = new StringTextDocument(source);
const end = doc.positionAt(source.length - 4);

const [hover, hoverMs] = time(() => getHoverInfo(doc, { line: 0, character: 8 }, { modules: graph }));
const [hoverAgain, hoverAgainMs] = time(() => getHoverInfo(doc, { line: 0, character: 8 }, { modules: graph }));
console.log(`hover, first time:        ${hoverMs.toFixed(1)} ms (summarizes the file)`);
console.log(
  `hover, again:             ${hoverAgainMs.toFixed(1)} ms  ${hoverAgain?.contents.split('\n')[2].slice(0, 60)}…`,
);
if (hover?.contents !== hoverAgain?.contents) throw new Error('hover changed');

const [items, completeMs] = time(() => getCompletions(doc, end, { modules: graph }));
console.log(`completion inside "#":    ${completeMs.toFixed(1)} ms → ${items.length.toLocaleString('en-US')} items`);

// The underlines alone, then everything an editor asks for at once (which also runs the program).
const tree = parser.parse(source);
const [ours, underlineMs] = time(() => svgSelectorDiagnostics(tree, source, doc, graph));
console.log(
  `underlines, 2,000 queries: ${underlineMs.toFixed(0)} ms → ${ours.length.toLocaleString('en-US')} warnings (expected 2,000: an id and a class on each odd line)`,
);
const [all, allMs] = time(() => getDiagnostics(doc, { modules: graph }));
console.log(
  `all diagnostics:          ${allMs.toFixed(0)} ms → ${all.length.toLocaleString('en-US')} (parse, the underlines, and a run of the program)`,
);
