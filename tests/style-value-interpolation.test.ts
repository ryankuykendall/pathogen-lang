import { describe, expect, it } from 'vitest';

import { compile } from '../src';

/**
 * Bare `${expr}` interpolation in style-block VALUES (Broken Lines friction
 * log #1). Contract: `prop: ${expr};` is equivalent to the backtick form
 * `` prop: `${expr}`; `` — evaluate, splice, untrusted, same validation —
 * and fragments mix with raw tokens (lists, function args, unit fusion).
 * `${` inside quoted strings stays literal.
 */

function styleOf(source: string, layerName: string): Record<string, string> {
  const result = compile(source);
  const layer = result.layers.find((l) => l.name === layerName);
  if (!layer) throw new Error(`layer ${layerName} not found`);
  return layer.styles as Record<string, string>;
}

describe('bare ${} interpolation in style values', () => {
  it('whole-value interpolation evaluates and splices', () => {
    const styles = styleOf(
      `
      let capName = 'round';
      let l = PathLayer('a') #{ fill: red; stroke-linecap: ${'${'}capName}; };
      l.apply { M 0 0 h 10 }
      `,
      'a',
    );
    expect(styles['stroke-linecap']).toBe('round');
  });

  it('is equivalent to the backtick form', () => {
    const bare = styleOf(
      `let w = 2.5; let l = PathLayer('a') #{ fill: red; stroke-width: ${'${'}w * 2}; }; l.apply { M 0 0 h 10 }`,
      'a',
    );
    const ticked = styleOf(
      'let w = 2.5; let l = PathLayer(\'a\') #{ fill: red; stroke-width: `${w * 2}`; }; l.apply { M 0 0 h 10 }',
      'a',
    );
    expect(bare['stroke-width']).toBe(ticked['stroke-width']);
    expect(bare['stroke-width']).toBe('5');
  });

  it('list values interpolate token by token', () => {
    const styles = styleOf(
      `
      let cell = 12;
      let l = PathLayer('a') #{ fill: red; stroke-dasharray: ${'${'}cell} ${'${'}cell}; };
      l.apply { M 0 0 h 10 }
      `,
      'a',
    );
    expect(styles['stroke-dasharray']).toBe('12 12');
  });

  it('mixes with raw tokens in a list', () => {
    const styles = styleOf(
      `
      let pitch = 16;
      let l = PathLayer('a') #{ fill: red; stroke-dasharray: 0.01 ${'${'}pitch}; };
      l.apply { M 0 0 h 10 }
      `,
      'a',
    );
    expect(styles['stroke-dasharray']).toBe('0.01 16');
  });

  it('works inside function arguments fused to a unit', () => {
    const styles = styleOf(
      `
      let softness = 1.5;
      let l = PathLayer('a') #{ fill: red; filter: blur(${'${'}softness}px); };
      l.apply { M 0 0 h 10 }
      `,
      'a',
    );
    expect(styles['filter']).toContain('blur(1.5px)');
  });

  it('feeds dash() end-to-end', () => {
    const result = compile(`
      let cell = 20;
      let wave = @{ h 100 };
      let pieces = wave.dash(#{ stroke-dasharray: ${'${'}cell} ${'${'}cell}; });
      log(pieces.length);
      log(pieces[0].path.length);
    `);
    expect(String(result.logs[0].parts[0].value)).toBe('5');
    expect(Number(result.logs[1].parts[0].value)).toBeCloseTo(20, 5);
  });

  it('never splices inside double-quoted strings (quotes are opaque)', () => {
    // The value fails CSS validation with the LITERAL ${x} still present —
    // proving no splice happened inside the quotes (x = 9 would otherwise
    // have been substituted).
    expect(() =>
      compile(
        `
        let x = 9;
        let l = TextLayer('a') #{ font-family: "${'${'}x}"; };
        l.apply { text(20, 20)\`hi\` }
        `,
      ),
    ).toThrow(/\$\{x\}/);
  });

  it('never splices inside single-quoted strings (and they now parse)', () => {
    // Pre-fix this was a PARSE error (the interp's } killed the single-quote
    // token); now it parses and reaches validation with the literal intact.
    expect(() =>
      compile(
        `
        let x = 9;
        let l = TextLayer('a') #{ font-family: '${'${'}x}'; };
        l.apply { text(20, 20)\`hi\` }
        `,
      ),
    ).toThrow(/\$\{x\}/);
  });

  it('supports one nested brace level inside the interpolation', () => {
    const styles = styleOf(
      `
      fn pick(o) { return o.v; }
      let l = PathLayer('a') #{ fill: red; stroke-width: ${'${'} pick({v: 3}) }; };
      l.apply { M 0 0 h 10 }
      `,
      'a',
    );
    expect(styles['stroke-width']).toBe('3');
  });

  it('template-form interps in style values still reject nested braces', () => {
    // Known asymmetry: nesting inside the TEMPLATE-internal interp would
    // overflow the tokenizer tables, so the template arm stays flat. The
    // bare form supports one level (test above) — it is the more capable
    // spelling inside style values.
    expect(() =>
      compile(
        `
        fn pick(o) { return o.v; }
        let l = PathLayer('a') #{ fill: red; stroke-width: \`${'${'} pick({v: 4}) }\`; };
        l.apply { M 0 0 h 10 }
        `,
      ),
    ).toThrow();
  });

  it('values without ${} are untouched', () => {
    const styles = styleOf(
      `let l = PathLayer('a') #{ fill: red; stroke-dasharray: 4 2; }; l.apply { M 0 0 h 10 }`,
      'a',
    );
    expect(styles['stroke-dasharray']).toBe('4 2');
    expect(styles['fill']).toBe('red');
  });

  it('splices template fragments fused to units inside a filter value', () => {
    const src = `let softness = 1.5;
define PathLayer('a') #{ filter: blur(\`${'${'}softness}\`px) brightness(\`${'${'}1.2}\`); }
layer('a').apply { M 0 0 }`;
    const layer = compile(src).layers.find((l) => l.name === 'a')!;
    expect(layer.styles.filter).toBe('blur(1.5px) brightness(1.2)');
  });
});

/**
 * A Color in `${}` is written as the bare form writes it (`stroke: ${pink};`
 * is `stroke: pink;`), never as log() shows it: `Color(#ff3d9a)` passed the
 * style check as CSS's own color() function, so the stroke silently didn't
 * draw.
 */
describe('a Color in ${} is written as the bare form writes it', () => {
  const OPEN = '${';

  /** The `stroke` a layer gets from `stroke: <value>;` after `declarations`. */
  function strokeOf(declarations: string, value: string): string {
    return styleOf(
      `${declarations}\ndefine PathLayer('a') #{ fill: none; stroke: ${value}; }\nlayer('a').apply { M 0 0 h 10 }`,
      'a',
    ).stroke;
  }

  // Each way to make a Color, and the CSS text the bare form writes for it.
  const colorKinds: Array<[label: string, declaration: string, css: string]> = [
    ['a hex literal', 'let pink = #ff3d9a;', '#ff3d9a'],
    ['a function literal', 'let pink = oklch(0.7 0.2 350);', '#f45fb0'],
    ['Color(literal)', 'let pink = Color(#ff3d9a);', '#ff3d9a'],
    ['Color(string)', "let pink = Color('#ff3d9a');", '#ff3d9a'],
    ['Color(L, C, H)', 'let pink = Color(0.7, 0.2, 350deg);', '#f45fb0'],
    ['a method result', 'let pink = #ff3d9a.lighten(0.1);', '#ff63b9'],
    ['a Color with alpha', 'let pink = #ff0000.alpha(0.5);', 'rgba(255, 0, 0, 0.5)'],
    ['Color(CSSVar())', "let pink = Color(CSSVar('--x', #ff0000));", 'var(--x, #ff0000)'],
    [
      'a method result of Color(CSSVar())',
      "let pink = Color(CSSVar('--x', #ff0000)).lighten(0.1);",
      'oklch(from var(--x, #ff0000) calc(l + 0.1) c h)',
    ],
    [
      'Color.mix() of two Color(CSSVar())',
      "let pink = Color.mix(Color(CSSVar('--a', #cc6683)), Color(CSSVar('--b', #457b9d)), 0.5);",
      'color-mix(in oklch, var(--a, #cc6683), var(--b, #457b9d) 50%)',
    ],
    ['Color.lightDark()', 'let pink = Color.lightDark(#ff0000, #00ff00);', 'light-dark(#ff0000, #00ff00)'],
    [
      'Color.lightDark() of Color(CSSVar())',
      "let pink = Color.lightDark(Color(CSSVar('--l', #333333)), #eeeeee);",
      'light-dark(var(--l, #333333), #eeeeee)',
    ],
  ];

  it.each(colorKinds)('%s: the bare ${} form', (_label, declaration, css) => {
    expect(strokeOf(declaration, 'pink')).toBe(css);
    expect(strokeOf(declaration, `${OPEN}pink}`)).toBe(css);
  });

  it.each(colorKinds)('%s: the backtick form', (_label, declaration, css) => {
    expect(strokeOf(declaration, `\`${OPEN}pink}\``)).toBe(css);
  });

  it('an expression in the ${} that makes a Color', () => {
    const declaration = 'let pink = #ff3d9a; let dark = false;';
    expect(strokeOf(declaration, `${OPEN}pink.lighten(0.1)}`)).toBe(strokeOf(declaration, 'pink.lighten(0.1)'));
    expect(strokeOf(declaration, `${OPEN}pink.lighten(0.1)}`)).toBe('#ff63b9');
    expect(strokeOf(declaration, `${OPEN}dark ? #000000 : pink}`)).toBe('#ff3d9a');
  });

  it('inside a longer value: a function argument', () => {
    const filterOf = (declaration: string, value: string): string =>
      styleOf(
        `${declaration}\ndefine PathLayer('a') #{ fill: none; filter: ${value}; }\nlayer('a').apply { M 0 0 h 10 }`,
        'a',
      ).filter;
    const plain = 'let pink = #ff3d9a;';
    expect(filterOf(plain, 'drop-shadow(2px 2px 2px pink)')).toBe('drop-shadow(2px 2px 2px #ff3d9a)');
    expect(filterOf(plain, `drop-shadow(2px 2px 2px ${OPEN}pink})`)).toBe('drop-shadow(2px 2px 2px #ff3d9a)');
    expect(filterOf(plain, `drop-shadow(2px 2px 2px \`${OPEN}pink}\`)`)).toBe('drop-shadow(2px 2px 2px #ff3d9a)');
    expect(filterOf(plain, `\`drop-shadow(2px 2px 2px ${OPEN}pink})\``)).toBe('drop-shadow(2px 2px 2px #ff3d9a)');

    // The var() reference is kept, as the bare form keeps it.
    const themed = "let pink = Color(CSSVar('--x', #ff0000));";
    const expected = 'drop-shadow(2px 2px 2px var(--x, #ff0000))';
    expect(filterOf(themed, 'drop-shadow(2px 2px 2px pink)')).toBe(expected);
    expect(filterOf(themed, `drop-shadow(2px 2px 2px ${OPEN}pink})`)).toBe(expected);
    expect(filterOf(themed, `drop-shadow(2px 2px 2px \`${OPEN}pink}\`)`)).toBe(expected);
    expect(filterOf(themed, `\`drop-shadow(2px 2px 2px ${OPEN}pink})\``)).toBe(expected);

    const lightDark = 'let pink = Color.lightDark(#ff0000, #00ff00);';
    const expectedLightDark = 'drop-shadow(2px 2px 2px light-dark(#ff0000, #00ff00))';
    expect(filterOf(lightDark, 'drop-shadow(2px 2px 2px pink)')).toBe(expectedLightDark);
    expect(filterOf(lightDark, `drop-shadow(2px 2px 2px ${OPEN}pink})`)).toBe(expectedLightDark);
  });

  it('inside a longer value: a token in a list', () => {
    const shadowOf = (declaration: string): string =>
      styleOf(
        `${declaration}\ndefine TextLayer('t') #{ font-size: 12; text-shadow: 1px 1px 2px ${OPEN}pink}; }\nlayer('t').apply { text(10, 10)\`hi\` }`,
        't',
      )['text-shadow'];
    expect(shadowOf('let pink = #ff3d9a;')).toBe('1px 1px 2px #ff3d9a');
    expect(shadowOf("let pink = Color(CSSVar('--x', #ff0000));")).toBe('1px 1px 2px var(--x, #ff0000)');
    // A variable with the CSS variable's name doesn't change the reference.
    expect(shadowOf("let x = 4; let pink = Color(CSSVar('--x', #ff0000));")).toBe('1px 1px 2px var(--x, #ff0000)');
  });

  it('a hand-typed var() beside the Color is still refused', () => {
    expect(() =>
      strokeOf("let pink = Color(CSSVar('--x', #ff0000));", `drop-shadow(1px 1px var(--host) ${OPEN}pink})`),
    ).toThrow(/raw var\(\)/);
  });

  it('in a text layer, a tspan and a style block kept in a variable', () => {
    const textLayer = styleOf(
      `let pink = #ff3d9a;\ndefine TextLayer('t') #{ fill: ${OPEN}pink}; stroke: pink; font-size: 12; }\nlayer('t').apply { text(10, 10)\`hi\` }`,
      't',
    );
    expect(textLayer.fill).toBe('#ff3d9a');
    expect(textLayer.fill).toBe(textLayer.stroke);

    const logs = compile(
      `let pink = Color(CSSVar('--x', #ff0000));\nlet styles = #{ fill: ${OPEN}pink}; stroke: pink; };\nlog(styles.fill);\nlog(styles.stroke);`,
    ).logs.map((entry) => String(entry.parts[0].value));
    expect(logs).toEqual(['var(--x, #ff0000)', 'var(--x, #ff0000)']);

    const tspans = compile(
      `let pink = #ff3d9a;\ndefine TextLayer('t') #{ font-size: 12; }\nlayer('t').apply { text(10, 10) { tspan(0, 0, 0, #{ fill: ${OPEN}pink}; })\`a\` tspan(0, 0, 0, #{ fill: pink; })\`b\` } }`,
    );
    const fills = JSON.stringify(tspans.layers.find((l) => l.name === 't')).match(/"fill":"[^"]*"/g);
    expect(fills).toEqual(['"fill":"#ff3d9a"', '"fill":"#ff3d9a"']);
  });

  it('other values in ${} are written as before', () => {
    const dashOf = (declaration: string, value: string): string =>
      styleOf(
        `${declaration}\ndefine PathLayer('a') #{ fill: none; stroke-dasharray: ${value}; }\nlayer('a').apply { M 0 0 h 10 }`,
        'a',
      )['stroke-dasharray'];
    expect(dashOf('let v = 3;', `${OPEN}v}`)).toBe('3');
    expect(dashOf('let v = 3;', `${OPEN}v} ${OPEN}v * 2}`)).toBe('3 6');
    expect(dashOf('let v = 45deg;', `${OPEN}v}`)).toBe('45deg');
    expect(dashOf("let v = 'round';", `${OPEN}v}`)).toBe('round');
    // A string that holds a color's text is the string, as written.
    expect(strokeOf("let v = '#ff3d9a';", `${OPEN}v}`)).toBe('#ff3d9a');
  });

  it('a template outside a style value still shows a Color as log() does', () => {
    const result = compile('let pink = #ff3d9a; log(`${pink}`);');
    expect(result.logs[0].parts[0].value).toBe('Color(#ff3d9a)');
  });
});
