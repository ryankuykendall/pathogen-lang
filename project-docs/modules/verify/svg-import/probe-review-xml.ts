// Probes for the XML reader's review findings.
//
//   npx tsx project-docs/modules/verify/svg-import/probe-review-xml.ts
import { attributeNames, getAttribute, readSvgXml, SvgFileError } from '../../../../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

function run(name: string, source: string, show: (tree: ReturnType<typeof readSvgXml>) => string = () => ''): void {
  const began = performance.now();
  let outcome: string;
  try {
    const tree = readSvgXml(source);
    outcome = `read, ${tree.elementCount} elements ${show(tree)}`;
  } catch (err) {
    outcome = err instanceof SvgFileError ? `refused: ${err.message.slice(0, 90)}` : `THREW ${String(err)}`;
  }
  console.log(`${name.padEnd(46)} ${(performance.now() - began).toFixed(0).padStart(6)} ms  ${outcome}`);
}

// 1. Many prefixes on the root, then many children that each declare one more.
for (const [prefixes, children] of [
  [2_000, 20_000],
  [20_000, 50_000],
] as const) {
  const decls = Array.from({ length: prefixes }, (_, i) => `xmlns:a${i}="u"`).join(' ');
  run(`${prefixes} prefixes, ${children} declaring children`, `<svg ${SVG} ${decls}>${'<g xmlns:q="x"/>'.repeat(children)}</svg>`);
}

const nbsp = String.fromCodePoint(0xa0);
const first = (tree: ReturnType<typeof readSvgXml>): string => {
  const el = tree.root.children[0];
  return el ? `<${el.name} ${attributeNames(el).map((n) => `${n}=${JSON.stringify(getAttribute(el, n))}`).join(' ')}>` : '(no child)';
};
run('2. NBSP before #', `<svg ${SVG}><use href="${nbsp}#a"/></svg>`, first);
run('   HREF in capitals', `<svg ${SVG}><use HREF="https://example.com/"/></svg>`, first);
run('3. <SCRIPT>', `<svg ${SVG}><SCRIPT>alert(1)</SCRIPT></svg>`, first);
run('4. <set to="javascript:">', `<svg ${SVG}><a><set attributeName="href" to="javascript:alert(1)"/></a></svg>`, (t) => first({ ...t, root: t.root.children[0] }));
run('5. xmlns:="…"', `<svg xmlns:="http://www.w3.org/2000/svg"><g/></svg>`, first);
run('   a:b:script', `<svg ${SVG} xmlns:a="http://www.w3.org/2000/svg"><a:b:script/></svg>`, first);
run('6. NBSP between attributes', `<svg ${SVG}><g${nbsp}id="a"/></svg>`, first);
run('   a NUL in text', `<svg ${SVG}><title>a${String.fromCodePoint(0)}b</title></svg>`, first);
run('7. BOM, then an element on line 1', `${String.fromCodePoint(0xfeff)}<svg ${SVG}><g/></svg>`, (t) => `root at line ${t.root.line}, col ${t.root.column}`);
run('   lone CR line endings', `<svg ${SVG}>\r<g>\r<path/>\r</g>\r</svg>`, (t) => `path at line ${t.root.children[0].children[0].line}`);
run('8. &#x0000041;', `<svg ${SVG} a="&#x0000041;"/>`, (t) => JSON.stringify(getAttribute(t.root, 'a')));
run('9. &#10; in a value', `<svg ${SVG} a="x&#10;y"/>`, (t) => JSON.stringify(getAttribute(t.root, 'a')));
run('10. text around comments', `<svg ${SVG}><title>a<!-- -->  <!-- -->b</title></svg>`, (t) => JSON.stringify(t.root.children[0].text));
run("11. a quote in a PI in the DOCTYPE", `<!DOCTYPE svg [ <?x '?> <!ENTITY e "v"> ]><svg ${SVG}><title>it's</title></svg>`, first);
run('    <!DOCTYPEfoo', `<!DOCTYPEfoo><svg ${SVG}/>`);
