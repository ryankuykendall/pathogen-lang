// What does Chrome do, for the two places the tests say jsdom differs from a browser?
//
//   npx tsx project-docs/modules/verify/svg-import/probe-chrome-selectors.ts
import puppeteer from 'puppeteer';

const SOURCE = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape">
  <g id="outer" inkscape:label="Cuts"><path id="direct"/><g id="inner"><path id="deep"/><rect id="r"/></g></g>
  <path id="loose"/>
</svg>`;

async function main(): Promise<void> {
  const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    // As text: a function compiled by tsx carries a helper the page doesn't have.
    const result = (await page.evaluate(`(function (source) {
      var doc = new DOMParser().parseFromString(source, 'image/svg+xml');
      function ids(list) { return Array.from(list).map(function (el) { return el.id; }); }
      var outer = doc.getElementById('outer');
      var html = document.createElement('div');
      html.innerHTML = source;
      return {
        'XML: outer.querySelectorAll("g > path")': ids(outer.querySelectorAll('g > path')),
        'XML: doc.querySelectorAll("g > path, rect") order': ids(doc.querySelectorAll('g > path, rect')),
        'XML: [inkscape\\\\:label]': ids(doc.querySelectorAll('[inkscape\\\\:label]')),
        'XML: [label]': ids(doc.querySelectorAll('[label]')),
        'XML: [*|label]': ids(doc.querySelectorAll('[*|label]')),
        'HTML inline: [inkscape\\\\:label]': ids(html.querySelectorAll('[inkscape\\\\:label]')),
      };
    })(${JSON.stringify(SOURCE)})`)) as Record<string, string[]>;
    for (const [k, v] of Object.entries(result)) console.log(`${k.padEnd(52)} ${JSON.stringify(v)}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
