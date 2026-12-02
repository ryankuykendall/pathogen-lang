import { describe, expect, it } from 'vitest';

import { buildSvgTree, compile, compileWithContext, toSvgString } from '../src';
import { compilePath } from './helpers';

describe('Multi-Layer Support', () => {
  describe('layer definitions', () => {
    it('defines a single PathLayer', () => {
      const result = compile(`
        define PathLayer('main') #{}
        layer('main').apply { M 10 20 }
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].type).toBe('path');
      expect(result.layers[0].data).toBe('M 10 20');
    });

    it('defines a default PathLayer', () => {
      const result = compile(`
        define default PathLayer('main') #{ stroke: #cc0000; }
        M 10 20
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].isDefault).toBe(true);
      expect(result.layers[0].data).toBe('M 10 20');
    });

    it('defines multiple layers', () => {
      const result = compile(`
        define default PathLayer('main') #{ stroke: #cc0000; stroke-width: 4; }
        define PathLayer('overlay') #{ stroke: #0000cc; }
        M 10 10 h 20 v 20 z
        layer('overlay').apply { M 30 30 v 20 h 20 z }
      `);
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].data).toBe('M 10 10 h 20 v 20 z');
      expect(result.layers[0].isDefault).toBe(true);
      expect(result.layers[1].name).toBe('overlay');
      expect(result.layers[1].data).toBe('M 30 30 v 20 h 20 z');
    });

    it('layers appear in definition order', () => {
      const result = compile(`
        define PathLayer('alpha') #{}
        define PathLayer('beta') #{}
        define PathLayer('gamma') #{}
        layer('beta').apply { M 1 0 }
        layer('gamma').apply { M 2 0 }
        layer('alpha').apply { M 0 0 }
      `);
      expect(result.layers.map((l) => l.name)).toEqual(['alpha', 'beta', 'gamma']);
    });
  });

  describe('style properties', () => {
    it('parses stroke style', () => {
      const result = compile(`
        define PathLayer('main') #{ stroke: #cc0000; }
        layer('main').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({ stroke: '#cc0000' });
    });

    it('parses multiple styles', () => {
      const result = compile(`
        define PathLayer('main') #{
          stroke: #cc0000;
          stroke-width: 4;
          fill: none;
          stroke-dasharray: 4 1 2 3;
        }
        layer('main').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({
        stroke: '#cc0000',
        'stroke-width': '4',
        fill: 'none',
        'stroke-dasharray': '4 1 2 3',
      });
    });

    it('ignores comments in style blocks', () => {
      const result = compile(`
        define PathLayer('main') #{
          // This is a comment
          stroke: red;
          // Another comment
          fill: blue;
        }
        layer('main').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({ stroke: 'red', fill: 'blue' });
    });

    it('handles empty style block', () => {
      const result = compile(`
        define PathLayer('main') #{}
        layer('main').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({});
    });
  });

  describe('layer apply blocks', () => {
    it('routes commands to the specified layer', () => {
      const result = compile(`
        define PathLayer('a') #{}
        define PathLayer('b') #{}
        layer('a').apply { M 1 1 L 2 2 }
        layer('b').apply { M 3 3 L 4 4 }
      `);
      expect(result.layers[0].data).toBe('M 1 1 L 2 2');
      expect(result.layers[1].data).toBe('M 3 3 L 4 4');
    });

    it('supports loops inside apply blocks', () => {
      const result = compile(`
        define PathLayer('dots') #{}
        layer('dots').apply {
          for (i in 0..3) {
            M calc(i * 10) 0
          }
        }
      `);
      expect(result.layers[0].data).toBe('M 0 0 M 10 0 M 20 0 M 30 0');
    });

    it('supports conditionals inside apply blocks', () => {
      const result = compile(`
        define PathLayer('main') #{}
        layer('main').apply {
          if (1) { M 10 10 } else { M 20 20 }
        }
      `);
      expect(result.layers[0].data).toBe('M 10 10');
    });

    it('supports function calls inside apply blocks', () => {
      const result = compile(`
        define PathLayer('main') #{}
        fn box(x, y) { M x y h 10 v 10 h -10 z }
        layer('main').apply { box(5, 5); }
      `);
      expect(result.layers[0].data).toBe('M 5 5 h 10 v 10 h -10 z');
    });

    it('supports variable-based apply blocks', () => {
      const result = compile(`
        let p = PathLayer('main') #{};
        p.apply { M 10 20 L 30 40 }
      `);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].data).toBe('M 10 20 L 30 40');
    });

    it('supports comments inside apply blocks', () => {
      const result = compile(`
        define PathLayer('main') #{}
        layer('main').apply {
          // first command
          M 0 0
          // second command
          L 10 10
        }
      `);
      expect(result.layers[0].data).toBe('M 0 0 L 10 10');
    });
  });

  describe('default layer routing', () => {
    it('routes bare commands to default layer', () => {
      const result = compile(`
        define default PathLayer('bg') #{ stroke: gray; }
        define PathLayer('fg') #{ stroke: black; }
        M 10 10 L 20 20
        layer('fg').apply { M 30 30 L 40 40 }
      `);
      expect(result.layers[0].name).toBe('bg');
      expect(result.layers[0].data).toBe('M 10 10 L 20 20');
      expect(result.layers[1].name).toBe('fg');
      expect(result.layers[1].data).toBe('M 30 30 L 40 40');
    });

    it('bare commands without default layer create implicit default', () => {
      const result = compile(`
        define PathLayer('overlay') #{}
        M 10 10
        layer('overlay').apply { M 20 20 }
      `);
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].name).toBe('default');
      expect(result.layers[0].data).toBe('M 10 10');
      expect(result.layers[0].isDefault).toBe(true);
      expect(result.layers[1].name).toBe('overlay');
      expect(result.layers[1].data).toBe('M 20 20');
    });

    it('no layers defined gives single default layer', () => {
      const result = compile('M 10 20 L 30 40');
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('default');
      expect(result.layers[0].data).toBe('M 10 20 L 30 40');
      expect(result.layers[0].isDefault).toBe(true);
      expect(result.layers[0].styles).toEqual({});
    });
  });

  describe('context isolation', () => {
    it('each layer has its own path context', () => {
      const result = compileWithContext(`
        define PathLayer('a') #{}
        define PathLayer('b') #{}
        layer('a').apply { M 100 100 L 200 200 }
        layer('b').apply { M 0 0 L 50 50 }
      `);
      // Main context should be at origin (no bare commands)
      expect(result.context.position).toEqual({ x: 0, y: 0 });
    });

    it('layer().ctx returns layer-specific context', () => {
      const result = compileWithContext(`
        define PathLayer('main') #{}
        layer('main').apply { M 100 100 L 200 200 }
        log(layer('main').ctx.position.x);
        log(layer('main').ctx.position.y);
      `);
      expect(result.logs).toHaveLength(2);
      expect(result.logs[0].parts[0].value).toBe('200');
      expect(result.logs[1].parts[0].value).toBe('200');
    });

    it('ctx updates within apply block reflect the layer context', () => {
      const result = compileWithContext(`
        define PathLayer('main') #{}
        layer('main').apply {
          M 50 50
          L calc(ctx.position.x + 10) calc(ctx.position.y + 10)
        }
      `);
      expect(result.layers[0].data).toBe('M 50 50 L 60 60');
    });
  });

  describe('layer() function', () => {
    it('returns a LayerReference', () => {
      const result = compileWithContext(`
        define PathLayer('test') #{}
        layer('test').apply { M 10 10 }
        log(layer('test').name);
      `);
      expect(result.logs[0].parts[0].value).toBe('test');
    });

    it('layer().ctx works', () => {
      const result = compileWithContext(`
        define PathLayer('test') #{}
        layer('test').apply { M 42 99 }
        log(layer('test').ctx.position.x);
      `);
      expect(result.logs[0].parts[0].value).toBe('42');
    });
  });

  describe('compileWithContext with layers', () => {
    it('returns layers in result', () => {
      const result = compileWithContext(`
        define default PathLayer('main') #{ stroke: red; }
        define PathLayer('outline') #{ stroke: black; stroke-width: 2; }
        M 10 10 L 20 20
        layer('outline').apply { M 0 0 L 100 100 }
      `);
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].styles.stroke).toBe('red');
      expect(result.layers[1].name).toBe('outline');
      expect(result.layers[1].styles.stroke).toBe('black');
      expect(result.layers[1].styles['stroke-width']).toBe('2');
    });

    it('path property returns first layer data', () => {
      const result = compileWithContext(`
        define default PathLayer('main') #{}
        M 10 20
      `);
      expect(result.path).toBe('M 10 20');
    });
  });

  describe('layer name from expression', () => {
    it('supports variable as layer name', () => {
      const result = compile(`
        let name = 'myLayer';
        define PathLayer(name) #{}
        layer(name).apply { M 10 10 }
      `);
      expect(result.layers[0].name).toBe('myLayer');
      expect(result.layers[0].data).toBe('M 10 10');
    });
  });

  describe('error cases', () => {
    it('throws on duplicate layer name', () => {
      expect(() =>
        compile(`
        define PathLayer('main') #{}
        define PathLayer('main') #{}
      `),
      ).toThrow("Duplicate layer name: 'main'");
    });

    it('throws on multiple default layers', () => {
      expect(() =>
        compile(`
        define default PathLayer('a') #{}
        define default PathLayer('b') #{}
      `),
      ).toThrow("Cannot define multiple default layers. 'a' is already the default");
    });

    it('throws on nested apply blocks', () => {
      expect(() =>
        compile(`
        define PathLayer('a') #{}
        define PathLayer('b') #{}
        layer('a').apply {
          layer('b').apply { M 0 0 }
        }
      `),
      ).toThrow("Cannot nest layer apply blocks. Already inside layer 'a'");
    });

    it('throws on undefined layer in apply', () => {
      expect(() =>
        compile(`
        layer('nonexistent').apply { M 0 0 }
      `),
      ).toThrow("Undefined layer: 'nonexistent'");
    });

    it('throws on undefined layer in expression', () => {
      expect(() =>
        compileWithContext(`
        log(layer('nonexistent').ctx);
      `),
      ).toThrow("Undefined layer: 'nonexistent'");
    });

    it('throws on non-string layer name in define', () => {
      expect(() =>
        compile(`
        define PathLayer(42) #{}
      `),
      ).toThrow('Layer name must be a string');
    });

    it('throws on non-string layer name in apply', () => {
      expect(() =>
        compile(`
        define PathLayer('test') #{}
        layer(42).apply { M 0 0 }
      `),
      ).toThrow('layer apply target must be a string or layer reference');
    });

    it('allows TextLayer definitions', () => {
      const result = compile(`
        define TextLayer('labels') #{}
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].type).toBe('text');
      expect(result.layers[0].name).toBe('labels');
    });

    it('throws when path commands target a TextLayer apply block', () => {
      expect(() =>
        compile(`
        define TextLayer('labels') #{}
        layer('labels').apply { M 10 20 }
      `),
      ).toThrow('Path commands cannot be used inside a TextLayer apply block');
    });

    it('throws when bare path commands route to default TextLayer', () => {
      expect(() =>
        compile(`
        define default TextLayer('labels') #{}
        M 10 20
      `),
      ).toThrow('Path commands cannot be routed to a TextLayer');
    });

    it('throws when text() is used outside a TextLayer apply block', () => {
      expect(() =>
        compile(`
        text(10, 20)\`hello\`
      `),
      ).toThrow('text() can only be used inside a TextLayer apply block');
    });

    it('throws when text() is used inside a PathLayer apply block', () => {
      expect(() =>
        compile(`
        define PathLayer('main') #{}
        layer('main').apply { text(10, 20)\`hello\` }
      `),
      ).toThrow('text() can only be used inside a TextLayer apply block');
    });
  });

  describe('TextLayer', () => {
    it('creates a TextLayer with inline text', () => {
      const result = compile(`
        define TextLayer('labels') #{ font-size: 14; }
        layer('labels').apply {
          text(10, 20)\`Hello\`
        }
      `);
      expect(result.layers).toHaveLength(1);
      const layer = result.layers[0];
      expect(layer.type).toBe('text');
      expect(layer.name).toBe('labels');
      expect(layer.styles['font-size']).toBe('14');
      expect(layer.textElements).toHaveLength(1);
      expect(layer.textElements![0]).toEqual({
        x: 10,
        y: 20,
        rotation: undefined,
        children: [{ type: 'run', text: 'Hello' }],
      });
    });

    it('creates text with rotation in degrees', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(50, 45, 30deg)\`Rotated\`
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.x).toBe(50);
      expect(te.y).toBe(45);
      expect(te.rotation).toBeCloseTo((30 * Math.PI) / 180);
    });

    it('creates text with rotation in radians (default)', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(50, 45, 0.5pi)\`Rotated\`
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.rotation).toBeCloseTo(Math.PI / 2);
    });

    it('creates text with template literal interpolation', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        let name = "World";
        layer('labels').apply {
          text(10, 20)\`Hello \${name}!\`
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children[0]).toEqual({ type: 'run', text: 'Hello World!' });
    });

    it('creates text with block form and tspans', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            \`Hello \`
            tspan(0, 0, 30deg)\`world\`
            \` end\`
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(3);
      expect(te.children[0]).toEqual({ type: 'run', text: 'Hello ' });
      expect(te.children[1]).toMatchObject({ type: 'tspan', text: 'world', dx: 0, dy: 0 });
      expect((te.children[1] as any).rotation).toBeCloseTo((30 * Math.PI) / 180);
      expect(te.children[2]).toEqual({ type: 'run', text: ' end' });
    });

    it('creates tspan with only dx/dy', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            tspan()\`first\`
            tspan(0, 16)\`second\`
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toEqual([
        { type: 'tspan', text: 'first' },
        { type: 'tspan', text: 'second', dx: 0, dy: 16 },
      ]);
    });

    it('data field contains concatenated plain text', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20)\`Hello\`
          text(50, 60)\`World\`
        }
      `);
      expect(result.layers[0].data).toBe('Hello World');
    });

    it('accepts optional trailing semicolon on text statements', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20)\`Hello\`;
          text(50, 60)\`World\`;
        }
      `);
      expect(result.layers[0].textElements).toHaveLength(2);
      expect(result.layers[0].textElements![0].x).toBe(10);
      expect(result.layers[0].textElements![1].x).toBe(50);
    });

    it('mixes PathLayer and TextLayer', () => {
      const result = compile(`
        define default PathLayer('shape') #{ stroke: #333; fill: none; }
        define TextLayer('labels') #{ font-size: 14; fill: #333; }
        M 50 50 L 150 80
        layer('labels').apply {
          text(50, 45)\`Start\`
          text(150, 75)\`End\`
        }
      `);
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].type).toBe('path');
      expect(result.layers[0].data).toBe('M 50 50 L 150 80');
      expect(result.layers[1].type).toBe('text');
      expect(result.layers[1].textElements).toHaveLength(2);
    });

    it('TextLayer can be the default layer', () => {
      const result = compile(`
        define default TextLayer('labels') #{}
        define PathLayer('lines') #{}
        layer('lines').apply { M 10 20 }
        layer('labels').apply { text(10, 20)\`hello\` }
      `);
      expect(result.layers[0].type).toBe('text');
      expect(result.layers[0].isDefault).toBe(true);
      expect(result.layers[1].type).toBe('path');
    });

    it('uses variables and expressions in text position', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        let x = 10;
        let y = 20;
        layer('labels').apply {
          text(calc(x + 5), calc(y * 2))\`pos\`
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.x).toBe(15);
      expect(te.y).toBe(40);
    });

    it('uses for loop inside TextLayer apply block', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          for (i in 0..2) {
            text(calc(i * 50), 20)\`item \${i}\`
          }
        }
      `);
      expect(result.layers[0].textElements).toHaveLength(3);
      expect(result.layers[0].textElements![0].x).toBe(0);
      expect(result.layers[0].textElements![1].x).toBe(50);
      expect(result.layers[0].textElements![2].x).toBe(100);
    });

    it('supports member expression args in text() inside for loop', () => {
      const result = compile(`
        let points = [{ x: 10, y: 20 }, { x: 30, y: 40 }];
        define TextLayer('labels') #{}
        layer('labels').apply {
          for ([p, idx] in points) {
            text(p.x, p.y)\`pt\${idx}\`
          }
        }
      `);
      expect(result.layers[0].textElements).toHaveLength(2);
      expect(result.layers[0].textElements![0].x).toBe(10);
      expect(result.layers[0].textElements![0].y).toBe(20);
      expect(result.layers[0].textElements![1].x).toBe(30);
      expect(result.layers[0].textElements![1].y).toBe(40);
    });
  });

  describe('for/if/let inside text blocks', () => {
    it('supports for loop inside text block to generate tspans', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(100, 100) {
            for (i in 0..2) {
              tspan(20, 0)\`item \${i}\`
            }
          }
        }
      `);
      expect(result.layers[0].textElements).toHaveLength(1);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(3);
      expect(te.children[0]).toEqual({ type: 'tspan', text: 'item 0', dx: 20, dy: 0, rotation: undefined });
      expect(te.children[1]).toEqual({ type: 'tspan', text: 'item 1', dx: 20, dy: 0, rotation: undefined });
      expect(te.children[2]).toEqual({ type: 'tspan', text: 'item 2', dx: 20, dy: 0, rotation: undefined });
    });

    it('supports if statement inside text block', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            if (1) {
              tspan(0, 16)\`visible\`
            } else {
              tspan(0, 16)\`hidden\`
            }
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(1);
      expect(te.children[0]).toEqual({ type: 'tspan', text: 'visible', dx: 0, dy: 16, rotation: undefined });
    });

    it('supports if-else inside text block (false branch)', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            if (0) {
              tspan(0, 16)\`visible\`
            } else {
              tspan(0, 16)\`fallback\`
            }
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(1);
      expect(te.children[0]).toMatchObject({ type: 'tspan', text: 'fallback' });
    });

    it('supports let declaration inside text block', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            let prefix = "item";
            tspan(0, 16)\`\${prefix} A\`
            tspan(0, 16)\`\${prefix} B\`
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(2);
      expect(te.children[0]).toMatchObject({ type: 'tspan', text: 'item A' });
      expect(te.children[1]).toMatchObject({ type: 'tspan', text: 'item B' });
    });

    it('supports nested for loop inside text block', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            for (row in 0..1) {
              for (col in 0..1) {
                tspan(0, 16)\`r\${row}c\${col}\`
              }
            }
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(4);
      expect(te.children[0]).toMatchObject({ type: 'tspan', text: 'r0c0' });
      expect(te.children[1]).toMatchObject({ type: 'tspan', text: 'r0c1' });
      expect(te.children[2]).toMatchObject({ type: 'tspan', text: 'r1c0' });
      expect(te.children[3]).toMatchObject({ type: 'tspan', text: 'r1c1' });
    });

    it('supports mixed content with for loops in text block', () => {
      const result = compile(`
        define TextLayer('labels') #{}
        layer('labels').apply {
          text(10, 20) {
            \`Header\`
            for (i in 0..1) {
              tspan(0, 16)\`line \${i}\`
            }
            \`Footer\`
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children).toHaveLength(4);
      expect(te.children[0]).toEqual({ type: 'run', text: 'Header' });
      expect(te.children[1]).toMatchObject({ type: 'tspan', text: 'line 0' });
      expect(te.children[2]).toMatchObject({ type: 'tspan', text: 'line 1' });
      expect(te.children[3]).toEqual({ type: 'run', text: 'Footer' });
    });
  });

  describe('style block integration', () => {
    it('layer with style variable', () => {
      const result = compile(`
        let styles = #{ stroke: #cc0000; stroke-width: 3; fill: none; };
        define PathLayer('outline') styles
        layer('outline').apply { M 10 10 L 90 90 }
      `);
      expect(result.layers[0].styles).toEqual({
        stroke: '#cc0000',
        'stroke-width': '3',
        fill: 'none',
      });
      expect(result.layers[0].data).toBe('M 10 10 L 90 90');
    });

    it('layer with merged style expression', () => {
      const result = compile(`
        let base = #{ stroke: black; stroke-width: 1; };
        define PathLayer('custom') base << #{ stroke-width: 4; fill: none; }
        layer('custom').apply { M 0 0 H 100 }
      `);
      expect(result.layers[0].styles).toEqual({
        stroke: 'black',
        'stroke-width': '4',
        fill: 'none',
      });
    });

    it('text element with per-element styles', () => {
      const result = compile(`
        define TextLayer('labels') #{ font-size: 14; }
        let bold = #{ font-weight: bold; };
        layer('labels').apply {
          text(10, 20, 0, bold)\`Hello\`
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.styles).toEqual({ 'font-weight': 'bold' });
    });

    it('tspan with per-element styles', () => {
      const result = compile(`
        define TextLayer('labels') #{ font-size: 14; }
        layer('labels').apply {
          text(10, 20) {
            tspan(0, 0, 0, #{ fill: red; })\`colored\`
          }
        }
      `);
      const te = result.layers[0].textElements![0];
      expect(te.children[0]).toMatchObject({
        type: 'tspan',
        text: 'colored',
        styles: { fill: 'red' },
      });
    });

    it('empty style block in layer definition', () => {
      const result = compile(`
        define PathLayer('bare') #{}
        layer('bare').apply { M 0 0 L 10 10 }
      `);
      expect(result.layers[0].styles).toEqual({});
      expect(result.layers[0].data).toBe('M 0 0 L 10 10');
    });

    it('style block property access returns string values', () => {
      const result = compile(`
        let s = #{ stroke-width: 5; fill: none; };
        log(s.strokeWidth);
        log(s.fill);
        define default PathLayer('d') #{ stroke: black; }
        M 0 0
      `);
      expect(result.logs[0].parts[0].value).toBe('5');
      expect(result.logs[1].parts[0].value).toBe('none');
    });
  });

  describe('Layer Transforms', () => {
    describe('translate', () => {
      it('sets translate transform on a layer', () => {
        const result = compile(`
          define PathLayer('main') #{ stroke: red; }
          layer('main').ctx.transform.translate.set(50, 50);
          layer('main').apply { M 0 0 L 100 0 }
        `);
        expect(result.layers[0].transform).toBe('translate(50, 50)');
      });

      it('reads translate values', () => {
        const result = compileWithContext(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.translate.set(30, 40);
          log(layer('main').ctx.transform.translate.x);
          log(layer('main').ctx.transform.translate.y);
        `);
        expect(result.logs[0].parts[0].value).toBe('30');
        expect(result.logs[1].parts[0].value).toBe('40');
      });

      it('returns 0 for unset translate', () => {
        const result = compileWithContext(`
          define PathLayer('main') #{}
          log(layer('main').ctx.transform.translate.x);
          log(layer('main').ctx.transform.translate.y);
        `);
        expect(result.logs[0].parts[0].value).toBe('0');
        expect(result.logs[1].parts[0].value).toBe('0');
      });

      it('resets translate', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.translate.set(50, 50);
          layer('main').ctx.transform.translate.reset();
          layer('main').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBeUndefined();
      });
    });

    describe('rotate', () => {
      it('sets rotate transform (angle only)', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.rotate.set(calc(PI() / 4));
          layer('main').apply { M 0 0 L 100 0 }
        `);
        expect(result.layers[0].transform).toBe('rotate(45)');
      });

      it('sets rotate with origin', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.rotate.set(calc(PI() / 2), 50, 50);
          layer('main').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBe('rotate(90, 50, 50)');
      });

      it('reads rotate values', () => {
        const result = compileWithContext(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.rotate.set(calc(PI() / 4), 10, 20);
          log(layer('main').ctx.transform.rotate.angle);
          log(layer('main').ctx.transform.rotate.cx);
          log(layer('main').ctx.transform.rotate.cy);
        `);
        expect(Number(result.logs[0].parts[0].value)).toBeCloseTo(Math.PI / 4);
        expect(result.logs[1].parts[0].value).toBe('10');
        expect(result.logs[2].parts[0].value).toBe('20');
      });

      it('returns 0 for unset rotate angle', () => {
        const result = compileWithContext(`
          define PathLayer('main') #{}
          log(layer('main').ctx.transform.rotate.angle);
        `);
        expect(result.logs[0].parts[0].value).toBe('0');
      });
    });

    describe('scale', () => {
      it('sets scale transform', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.scale.set(2, 3);
          layer('main').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBe('scale(2, 3)');
      });

      it('sets scale with origin', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.scale.set(2, 2, 50, 50);
          layer('main').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBe('translate(50, 50) scale(2, 2) translate(-50, -50)');
      });

      it('reads scale values', () => {
        const result = compileWithContext(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.scale.set(2, 3);
          log(layer('main').ctx.transform.scale.x);
          log(layer('main').ctx.transform.scale.y);
        `);
        expect(result.logs[0].parts[0].value).toBe('2');
        expect(result.logs[1].parts[0].value).toBe('3');
      });

      it('returns 1 for unset scale', () => {
        const result = compileWithContext(`
          define PathLayer('main') #{}
          log(layer('main').ctx.transform.scale.x);
          log(layer('main').ctx.transform.scale.y);
        `);
        expect(result.logs[0].parts[0].value).toBe('1');
        expect(result.logs[1].parts[0].value).toBe('1');
      });
    });

    describe('combined transforms', () => {
      it('applies translate + rotate + scale in SVG order', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.translate.set(10, 20);
          layer('main').ctx.transform.rotate.set(calc(PI() / 2));
          layer('main').ctx.transform.scale.set(2, 2);
          layer('main').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBe('translate(10, 20) rotate(90) scale(2, 2)');
      });
    });

    describe('reset all transforms', () => {
      it('clears all transforms with transform.reset()', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.translate.set(50, 50);
          layer('main').ctx.transform.rotate.set(1rad);
          layer('main').ctx.transform.scale.set(2, 2);
          layer('main').ctx.transform.reset();
          layer('main').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBeUndefined();
      });
    });

    describe('default context (no layers)', () => {
      it('sets transform on implicit default layer via ctx', () => {
        const result = compile(`
          ctx.transform.translate.set(25, 25);
          M 0 0 L 100 0
        `);
        expect(result.layers[0].transform).toBe('translate(25, 25)');
      });

      it('reads transform from ctx without layers', () => {
        const result = compileWithContext(`
          ctx.transform.scale.set(3, 4);
          log(ctx.transform.scale.x);
          log(ctx.transform.scale.y);
        `);
        expect(result.logs[0].parts[0].value).toBe('3');
        expect(result.logs[1].parts[0].value).toBe('4');
      });
    });

    describe('inside apply block', () => {
      it('ctx.transform inside apply block sets that layer transform', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').apply {
            ctx.transform.translate.set(10, 20);
            M 0 0 L 50 50
          }
        `);
        expect(result.layers[0].transform).toBe('translate(10, 20)');
      });
    });

    describe('per-layer isolation', () => {
      it('each layer has independent transforms', () => {
        const result = compile(`
          define PathLayer('a') #{}
          define PathLayer('b') #{}
          layer('a').ctx.transform.translate.set(10, 10);
          layer('b').ctx.transform.scale.set(2, 2);
          layer('a').apply { M 0 0 }
          layer('b').apply { M 0 0 }
        `);
        expect(result.layers[0].transform).toBe('translate(10, 10)');
        expect(result.layers[1].transform).toBe('scale(2, 2)');
      });
    });

    describe('no transform set', () => {
      it('transform is undefined when not set', () => {
        const result = compile(`
          define PathLayer('main') #{}
          layer('main').apply { M 0 0 L 100 0 }
        `);
        expect(result.layers[0].transform).toBeUndefined();
      });

      it('no transform on implicit default layer', () => {
        const result = compile('M 0 0 L 100 0');
        expect(result.layers[0].transform).toBeUndefined();
      });
    });

    describe('error cases', () => {
      it('throws on wrong number of translate.set args', () => {
        expect(() =>
          compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.translate.set(50);
        `),
        ).toThrow('translate.set() expects 2 arguments');
      });

      it('throws on wrong number of rotate.set args', () => {
        expect(() =>
          compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.rotate.set(1rad, 2);
        `),
        ).toThrow('rotate.set() expects 1 or 3 arguments');
      });

      it('throws on wrong number of scale.set args', () => {
        expect(() =>
          compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.scale.set(2);
        `),
        ).toThrow('scale.set() expects 2 or 4 arguments');
      });

      it('throws on non-numeric transform arguments', () => {
        expect(() =>
          compile(`
          define PathLayer('main') #{}
          layer('main').ctx.transform.translate.set("a", "b");
        `),
        ).toThrow('arguments must be numbers');
      });

      it('throws on invalid transform property', () => {
        expect(() =>
          compileWithContext(`
          define PathLayer('main') #{}
          log(layer('main').ctx.transform.skew);
        `),
        ).toThrow('does not exist on transform');
      });
    });
  });

  describe('SVGDocumentFragment', () => {
    it('creates a fragment from a template literal', () => {
      const result = compile(`
        let fragment = SVGDocumentFragment(\`<rect width="100" height="100" fill="red"/>\`);
        fragment.insert();
      `);
      expect(result.layers.some((l) => l.type === 'fragment')).toBe(true);
    });

    it('separates defs from visual content', () => {
      const result = compile(`
        let fragment = SVGDocumentFragment(\`
          <defs>
            <filter id="blur"><feGaussianBlur stdDeviation="5"/></filter>
          </defs>
          <rect width="100" height="100" fill="red"/>
        \`);
        fragment.insert();
      `);
      const frag = result.layers.find((l) => l.type === 'fragment')!;
      expect(frag.fragmentDefs).toContain('filter');
      expect(frag.fragmentDefs).toContain('feGaussianBlur');
      expect(frag.fragmentVisuals).toContain('rect');
      expect(frag.fragmentVisuals).not.toContain('filter');
    });

    it('rejects <script> tags', () => {
      expect(() =>
        compile(`
        SVGDocumentFragment(\`<script>alert(1)</script>\`);
      `),
      ).toThrow('<script> elements are not allowed');
    });

    it('rejects on* event handlers', () => {
      expect(() =>
        compile(`
        SVGDocumentFragment(\`<rect onclick="alert(1)" width="10" height="10"/>\`);
      `),
      ).toThrow('on* event handler attributes are not allowed');
    });

    it('rejects malformed SVG (mismatched tags)', () => {
      expect(() =>
        compile(`
        SVGDocumentFragment(\`<g><rect/></text>\`);
      `),
      ).toThrow('malformed SVG');
    });

    it('respects layer ordering', () => {
      const result = compile(`
        define PathLayer('bg') #{}
        let frag = SVGDocumentFragment(\`<rect width="100" height="100"/>\`);
        frag.insert();
        define PathLayer('fg') #{}
        layer('bg').apply { M 0 0 }
        layer('fg').apply { M 10 10 }
      `);
      expect(result.layers.map((l) => l.type)).toEqual(['path', 'fragment', 'path']);
      expect(result.layers[0].name).toBe('bg');
      expect(result.layers[1].type).toBe('fragment');
      expect(result.layers[2].name).toBe('fg');
    });

    it('supports multiple fragment insertions', () => {
      const result = compile(`
        let f1 = SVGDocumentFragment(\`<rect width="50" height="50"/>\`);
        let f2 = SVGDocumentFragment(\`<circle cx="50" cy="50" r="25"/>\`);
        f1.insert();
        f2.insert();
      `);
      const frags = result.layers.filter((l) => l.type === 'fragment');
      expect(frags).toHaveLength(2);
      expect(frags[0].fragmentVisuals).toContain('rect');
      expect(frags[1].fragmentVisuals).toContain('circle');
    });

    it('supports expression interpolation in template literal', () => {
      const result = compile(`
        let r = 25;
        let frag = SVGDocumentFragment(\`<circle cx="50" cy="50" r="\${r}"/>\`);
        frag.insert();
      `);
      const frag = result.layers.find((l) => l.type === 'fragment')!;
      expect(frag.fragmentVisuals).toContain('r="25"');
    });

    it('rejects non-string argument', () => {
      expect(() =>
        compile(`
        SVGDocumentFragment(42);
      `),
      ).toThrow('argument must be a string');
    });

    it('rejects wrong argument count', () => {
      expect(() =>
        compile(`
        SVGDocumentFragment(\`a\`, \`b\`);
      `),
      ).toThrow('expects 1 argument');
    });
  });

  describe('Mask and ClipPath', () => {
    it('creates a Mask and returns raw id via .id', () => {
      const result = compile(`
        let m = Mask('my-mask');
        log(m.id);
      `);
      expect(result.logs[0].parts[0].value).toBe('my-mask');
      expect(result.masks).toHaveLength(1);
      expect(result.masks[0].id).toBe('my-mask');
      expect(result.masks[0].elements).toHaveLength(0);
    });

    it('creates a ClipPath and returns raw id via .id', () => {
      const result = compile(`
        let c = ClipPath('my-clip');
        log(c.id);
      `);
      expect(result.logs[0].parts[0].value).toBe('my-clip');
      expect(result.clipPaths).toHaveLength(1);
      expect(result.clipPaths[0].id).toBe('my-clip');
      expect(result.clipPaths[0].elements).toHaveLength(0);
    });

    it('style auto-wrapping: mask property gets url(#...) wrapper', () => {
      const result = compile(`
        let m = Mask('alpha-mask');
        define PathLayer('art') #{ mask: m.id; }
        layer('art').apply { M 0 0 L 10 10 }
      `);
      expect(result.layers.find((l) => l.name === 'art')!.styles.mask).toBe('url(#alpha-mask)');
    });

    it('style auto-wrapping: clip-path property gets url(#...) wrapper', () => {
      const result = compile(`
        let c = ClipPath('clip-id');
        define PathLayer('scene') #{ clip-path: c.id; }
        layer('scene').apply { M 0 0 L 10 10 }
      `);
      expect(result.layers.find((l) => l.name === 'scene')!.styles['clip-path']).toBe('url(#clip-id)');
    });

    it('does not double-wrap values that already start with url(', () => {
      const result = compile(`
        define PathLayer('art') #{ mask: url(#existing); }
        layer('art').apply { M 0 0 L 10 10 }
      `);
      expect(result.layers.find((l) => l.name === 'art')!.styles.mask).toBe('url(#existing)');
    });

    it('Mask.append() with PathBlockValue auto-projects at origin', () => {
      const result = compile(`
        let p = @{ m 0 0 l 50 50 };
        let m = Mask('test');
        m.append(p, #{ fill: white; });
      `);
      expect(result.masks).toHaveLength(1);
      expect(result.masks[0].elements).toHaveLength(1);
      expect(result.masks[0].elements[0].pathData).toBe('M 0 0 L 50 50');
      expect(result.masks[0].elements[0].styles).toEqual({ fill: 'white' });
    });

    it('Mask.append() with ProjectedPathValue', () => {
      const result = compile(`
        let p = @{ m 0 0 l 50 50 };
        let proj = p.project(10, 20);
        let m = Mask('proj-mask');
        m.append(proj, #{ fill: black; });
      `);
      expect(result.masks[0].elements).toHaveLength(1);
      expect(result.masks[0].elements[0].pathData).toBe('M 10 20 L 60 70');
      expect(result.masks[0].elements[0].styles).toEqual({ fill: 'black' });
    });

    it('multiple appends produce multiple elements', () => {
      const result = compile(`
        let p1 = @{ m 0 0 l 100 0 l 0 100 z };
        let p2 = @{ m 50 50 l 20 0 l 0 20 z };
        let m = Mask('multi');
        m.append(p1, #{ fill: white; });
        m.append(p2, #{ fill: black; });
      `);
      expect(result.masks[0].elements).toHaveLength(2);
      expect(result.masks[0].elements[0].styles.fill).toBe('white');
      expect(result.masks[0].elements[1].styles.fill).toBe('black');
    });

    it('ClipPath.append() accepts path without styles', () => {
      const result = compile(`
        let p = @{ m 0 0 l 100 0 l 0 100 z };
        let c = ClipPath('clip');
        c.append(p);
      `);
      expect(result.clipPaths[0].elements).toHaveLength(1);
      expect(result.clipPaths[0].elements[0].pathData).toBe('M 0 0 L 100 0 L 100 100 Z');
    });

    it('Mask.append() without styles uses empty styles', () => {
      const result = compile(`
        let p = @{ m 0 0 l 50 50 };
        let m = Mask('no-style');
        m.append(p);
      `);
      expect(result.masks[0].elements).toHaveLength(1);
      expect(result.masks[0].elements[0].styles).toEqual({});
    });

    it('duplicate Mask ID throws error', () => {
      expect(() =>
        compile(`
        let m1 = Mask('dup');
        let m2 = Mask('dup');
      `),
      ).toThrow("Duplicate defs ID 'dup'");
    });

    it('duplicate ID across Mask and ClipPath throws error', () => {
      expect(() =>
        compile(`
        let m = Mask('shared');
        let c = ClipPath('shared');
      `),
      ).toThrow("Duplicate defs ID 'shared'");
    });

    it('Mask() rejects non-string argument', () => {
      expect(() =>
        compile(`
        Mask(42);
      `),
      ).toThrow('argument must be a string');
    });

    it('ClipPath() rejects wrong argument count', () => {
      expect(() =>
        compile(`
        ClipPath();
      `),
      ).toThrow('expects 1 argument');
    });

    it('Mask.append() rejects non-path argument', () => {
      expect(() =>
        compile(`
        let m = Mask('bad');
        m.append(42);
      `),
      ).toThrow('must be a PathBlock or ProjectedPath');
    });

    it('ClipPath.append() rejects non-path argument', () => {
      expect(() =>
        compile(`
        let c = ClipPath('bad');
        c.append("not a path");
      `),
      ).toThrow('must be a PathBlock or ProjectedPath');
    });

    it('Mask.append() rejects non-style-block second argument', () => {
      expect(() =>
        compile(`
        let p = @{ m 0 0 l 10 10 };
        let m = Mask('bad-style');
        m.append(p, 42);
      `),
      ).toThrow('second argument must be a style block');
    });

    it('empty mask produces empty elements array', () => {
      const result = compile(`
        let m = Mask('empty');
      `);
      expect(result.masks[0].elements).toHaveLength(0);
    });

    it('using mask in layer styles with full pipeline', () => {
      const result = compile(`
        let maskShape = @{ m 0 0 l 200 0 l 0 200 l -200 0 z };
        let cutout = @{ m 50 50 l 100 0 l 0 100 l -100 0 z };
        let m = Mask('reveal');
        m.append(maskShape, #{ fill: white; });
        m.append(cutout, #{ fill: black; });

        define PathLayer('art') #{ mask: m.id; }
        layer('art').apply { M 10 10 L 190 190 }
      `);
      expect(result.masks).toHaveLength(1);
      expect(result.masks[0].id).toBe('reveal');
      expect(result.masks[0].elements).toHaveLength(2);
      const artLayer = result.layers.find((l) => l.name === 'art')!;
      expect(artLayer.styles.mask).toBe('url(#reveal)');
    });

    it('formatValueForDisplay shows Mask and ClipPath', () => {
      const result = compile(`
        let m = Mask('disp');
        let c = ClipPath('disp2');
        let p = @{ m 0 0 l 10 10 };
        m.append(p);
        log(m);
        log(c);
      `);
      expect(result.logs[0].parts[0].value).toBe('Mask(disp, 1 paths)');
      expect(result.logs[1].parts[0].value).toBe('ClipPath(disp2, 0 paths)');
    });

    it('auto-wrapping applies to filter, marker, marker-start, marker-mid, marker-end', () => {
      const result = compile(`
        define PathLayer('f') #{ filter: blur-filter; }
        define PathLayer('mk') #{ marker: arrowhead; }
        define PathLayer('ms') #{ marker-start: arrow; }
        define PathLayer('mm') #{ marker-mid: dot; }
        define PathLayer('me') #{ marker-end: arrowhead; }
        layer('f').apply { M 0 0 }
        layer('mk').apply { M 0 0 }
        layer('ms').apply { M 0 0 }
        layer('mm').apply { M 0 0 }
        layer('me').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'f')!.styles.filter).toBe('url(#blur-filter)');
      // the shorthand is stored as its three longhands (ISSUE-031)
      expect(result.layers.find((l) => l.name === 'mk')!.styles['marker']).toBeUndefined();
      expect(result.layers.find((l) => l.name === 'mk')!.styles['marker-start']).toBe('url(#arrowhead)');
      expect(result.layers.find((l) => l.name === 'mk')!.styles['marker-mid']).toBe('url(#arrowhead)');
      expect(result.layers.find((l) => l.name === 'mk')!.styles['marker-end']).toBe('url(#arrowhead)');
      expect(result.layers.find((l) => l.name === 'ms')!.styles['marker-start']).toBe('url(#arrow)');
      expect(result.layers.find((l) => l.name === 'mm')!.styles['marker-mid']).toBe('url(#dot)');
      expect(result.layers.find((l) => l.name === 'me')!.styles['marker-end']).toBe('url(#arrowhead)');
    });

    it('does not auto-wrap CSS function values in filter', () => {
      const result = compile(`
        define PathLayer('a') #{ filter: blur(10px); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(10px)');
    });

    it('does not auto-wrap CSS function values in clip-path', () => {
      const result = compile(`
        define PathLayer('a') #{ clip-path: circle(50%); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles['clip-path']).toBe('circle(50%)');
    });

    it('does not auto-wrap chained CSS filter functions', () => {
      const result = compile(`
        define PathLayer('a') #{ filter: blur(5px) brightness(1.2); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(5px) brightness(1.2)');
    });

    it('does not auto-wrap drop-shadow CSS function', () => {
      const result = compile(`
        define PathLayer('a') #{ filter: drop-shadow(2px 2px 4px black); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('drop-shadow(2px 2px 4px black)');
    });

    it('resolves ColorLiteral inside drop-shadow', () => {
      const result = compile(`
        define PathLayer('a') #{ filter: drop-shadow(2px 2px 4px #ff0000); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('drop-shadow(2px 2px 4px #ff0000)');
    });

    it('resolves Color variable inside drop-shadow', () => {
      const result = compile(`
        let c = oklch(0.63 0.26 29);
        define PathLayer('a') #{ filter: drop-shadow(4px 4px 8px c); }
        layer('a').apply { M 0 0 }
      `);
      const filter = result.layers.find((l) => l.name === 'a')!.styles.filter;
      expect(filter).toMatch(/^drop-shadow\(4px 4px 8px #[0-9a-f]{6}\)$/);
    });

    it('resolves CSSVar inside drop-shadow', () => {
      const result = compile(`
        let v = CSSVar('--shadow-color', #000);
        define PathLayer('a') #{ filter: drop-shadow(2px 2px 4px v); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe(
        'drop-shadow(2px 2px 4px var(--shadow-color, #000000))',
      );
    });

    describe('dynamic values in style-value functions (coverage matrix)', () => {
      it('splices a template fragment with the unit outside', () => {
        const result = compile(`
          let softness = 1.5;
          define PathLayer('a') #{ filter: blur(\`\${softness}\`px); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(1.5px)');
      });

      it('splices a template fragment with the unit inside', () => {
        const result = compile(`
          let softness = 1.5;
          define PathLayer('a') #{ filter: blur(\`\${softness}px\`); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(1.5px)');
      });

      it('splices a fragment containing a function call (user repro shape)', () => {
        const result = compile(`
          define PathLayer('a') #{ filter: blur(\`\${randomRange(1.1, 2.2)}\`px); }
          layer('a').apply { M 0 0 }
        `);
        const filter = result.layers.find((l) => l.name === 'a')!.styles.filter!;
        const amount = parseFloat(/^blur\(([\d.]+)px\)$/.exec(filter)![1]);
        expect(amount).toBeGreaterThanOrEqual(1.1);
        expect(amount).toBeLessThanOrEqual(2.2);
      });

      it('splices multiple fragments in a chained value', () => {
        const result = compile(`
          let a = 2;
          let b = 1.2;
          define PathLayer('a') #{ filter: blur(\`\${a}\`px) brightness(\`\${b}\`); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(2px) brightness(1.2)');
      });

      it('evaluates expressions inside fragments', () => {
        const result = compile(`
          let base = 2;
          define PathLayer('a') #{ filter: blur(\`\${base * 2}\`px); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(4px)');
      });

      it('whole-value template still works (degenerate case)', () => {
        const result = compile(`
          let softness = 1.5;
          define PathLayer('a') #{ filter: \`blur(\${softness}px)\`; }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(1.5px)');
      });

      it('substitutes a numeric variable as a function argument', () => {
        const result = compile(`
          let level = 1.4;
          define PathLayer('a') #{ filter: brightness(level); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('brightness(1.4)');
      });

      it('substitutes numeric variables alongside color variables', () => {
        const result = compile(`
          let level = 0.8;
          let c = CSSVar('--shadow', #000);
          define PathLayer('a') #{ filter: opacity(level) drop-shadow(2px 2px 4px c); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe(
          'opacity(0.8) drop-shadow(2px 2px 4px var(--shadow, #000000))',
        );
      });

      it('rejects a fragment result that violates the allow-list', () => {
        expect(() =>
          compile(`
            let bad = "url(http://evil.example)";
            define PathLayer('a') #{ filter: blur(2px) \`\${bad}\`; }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/url\(\)|disallowed/);
      });

      it('rejects a fragment result smuggling a forbidden token', () => {
        expect(() =>
          compile(`
            let bad = "javascript:alert(1)";
            define PathLayer('a') #{ filter: \`\${bad}\`; }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow();
      });

      it('still rejects calc() in style values with the fix-it message', () => {
        expect(() =>
          compile(`
            define PathLayer('a') #{ filter: blur(calc(1 + 1)px); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/calc/);
      });

      it('errors clearly when a fragment expression fails to evaluate', () => {
        expect(() =>
          compile(`
            define PathLayer('a') #{ filter: blur(\`\${nonexistent}\`px); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/nonexistent/);
      });

      it('rejects a var()-shaped string smuggled via fragment beside a legit substitution', () => {
        // The numeric substitution in brightness() must NOT extend var()
        // permission to the attacker-controlled spliced segment.
        expect(() =>
          compile(`
            let level = 1.5;
            let payload = "var(--evil-hack, 1)";
            define PathLayer('a') #{ filter: \`\${payload}\` brightness(level); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/var\(\)|disallowed/);
      });

      it('rejects a hand-typed var() beside a legit CSSVar in the same function', () => {
        expect(() =>
          compile(`
            let c = CSSVar('--shadow', #000);
            define PathLayer('a') #{ filter: drop-shadow(2px 2px var(--evil,1) c); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/var\(\)|disallowed/);
      });

      it('rejects a hand-typed var() beside a legit CSSVar in a value taken whole as one quoted string (font files, step 6d)', () => {
        // font-family and content take a value that starts and ends with a
        // quote whole, so the per-token check never sees the var() inside it.
        for (const property of ['font-family', 'content']) {
          expect(() =>
            compile(`
              let v = CSSVar('--c', #000);
              define TextLayer('t') #{ ${property}: 'a' drop-shadow(2px 2px 4px v) var(--host) 'b'; }
              layer('t').apply { text(10, 40)\`Hi\` }
            `),
          ).toThrow(
            `Style value for "${property}" contains a raw var(): use the Pathogen CSSVar() constructor instead.`,
          );
        }
        // In any letter case.
        expect(() =>
          compile(`
            let v = CSSVar('--c', #000);
            define TextLayer('t') #{ font-family: 'a' drop-shadow(2px 2px 4px v) VAR(--host) 'b'; }
            layer('t').apply { text(10, 40)\`Hi\` }
          `),
        ).toThrow('contains a raw var()');
        // The compiler's own var() in the same shape still passes, and so do two of them.
        const result = compile(`
          let v = CSSVar('--c', #000);
          let w = CSSVar('--d', #fff);
          define TextLayer('t') #{ font-family: 'a' drop-shadow(2px 2px 4px v) 'b'; }
          define TextLayer('u') #{ font-family: 'a' drop-shadow(2px 2px 4px v) drop-shadow(1px 1px 2px w) 'b'; }
          layer('t').apply { text(10, 40)\`Hi\` }
          layer('u').apply { text(10, 40)\`Hi\` }
        `);
        expect(result.layers.find((l) => l.name === 't')!.styles['font-family']).toBe(
          "'a' drop-shadow(2px 2px 4px var(--c, #000000)) 'b'",
        );
        expect(result.layers.find((l) => l.name === 'u')!.styles['font-family']).toBe(
          "'a' drop-shadow(2px 2px 4px var(--c, #000000)) drop-shadow(1px 1px 2px var(--d, #ffffff)) 'b'",
        );
      });

      describe('a variable anywhere in a CSS function’s arguments (note 112)', () => {
        const PRELUDE = "let v = CSSVar('--c', #000);\nlet c = Color(#ff0000);\nlet alpha = 0.4;\n";
        const fillOf = (value: string): string => {
          const result = compile(
            `${PRELUDE}define PathLayer('p') #{ fill: ${value}; }\nlayer('p').apply { M 0 0 L 10 10 }`,
          );
          return result.layers.find((l) => l.name === 'p')!.styles.fill;
        };

        it('resolves before a comma too, with or without spaces, and keeps the commas where they were', () => {
          const rows: [string, string][] = [
            ['color-mix(in oklch, v, red)', 'color-mix(in oklch, var(--c, #000000), red)'],
            ['color-mix(in oklch, c, white)', 'color-mix(in oklch, #ff0000, white)'],
            ['color-mix(in oklch,v,red)', 'color-mix(in oklch,var(--c, #000000),red)'],
            ['color-mix(in oklch, red 30%, c)', 'color-mix(in oklch, red 30%, #ff0000)'],
          ];
          expect(rows.map(([value]) => [value, fillOf(value)])).toEqual(rows);
        });

        it('resolves inside a color written as a literal, which went into the SVG with its name', () => {
          expect(fillOf('oklch(0.5 0.1 alpha)')).toBe('oklch(0.5 0.1 0.4)');
          expect(fillOf('rgba(255, alpha, 0, 1)')).toBe('rgba(255, 0.4, 0, 1)');
        });

        it('leaves a relative color’s channel names, and `none`, as written, though variables share them', () => {
          const withNames = (value: string): string => {
            const result = compile(
              `let l = 1;\nlet c = Color(#ff0000);\nlet h = 200;\nlet none = 5;\nlet alpha = 0.4;\n` +
                `define PathLayer('p') #{ fill: ${value}; }\nlayer('p').apply { M 0 0 L 10 10 }`,
            );
            return result.layers.find((l) => l.name === 'p')!.styles.fill;
          };
          expect(withNames('oklch(from red l c h)')).toBe('oklch(from red l c h)');
          expect(withNames('rgb(from red r g b / alpha)')).toBe('rgb(from red r g b / alpha)');
          // `none` stays a keyword; the other name is filled in.
          expect(withNames('oklch(none 0.1 alpha)')).toBe('oklch(none 0.1 0.4)');
        });

        it('checks a color filled in like any value: what isn’t allowed is still refused', () => {
          expect(() => fillOf('rgb(alpha 0 0 <x)')).toThrow('contains forbidden angle bracket');
        });

        it('checks a color literal with nothing to fill in too: escapes, comments and the rest are refused, as anywhere', () => {
          const refused: [string, string][] = [
            ['rgb(0 0 0 \\75\\72\\6c)', 'CSS escape sequence'],
            ['rgb(0 0 0 /* x */)', 'CSS comment'],
            ['rgb(0 0 0 <x)', 'angle bracket'],
            ['rgb(@import x)', '@import'],
            // eslint-disable-next-line no-script-url -- the value under test, never run
            ['rgb(javascript:x)', 'javascript:'],
            ['rgb(0 0 0 ; stroke: red)', 'disallowed token'],
          ];
          for (const [value, why] of refused) expect(() => fillOf(value), value).toThrow(why);
          // Colors as people write them are stored as written, never converted.
          const kept = [
            'oklch(0.5 0.1 120 / 50%)',
            'rgb(255 0 0)',
            'hsl(120deg 50% 50%)',
            'oklch(70% 0.1 120)',
            'rgb(none 0 0)',
            'rgba(0,0,0,.5)',
            '#ff0000',
          ];
          expect(kept.map(fillOf)).toEqual(kept);
        });

        it('keeps functions with commas and no spaces, quoted lists, and nested colors as they were', () => {
          const result = compile(
            `${PRELUDE}define PathLayer('p') #{ transition-timing-function: cubic-bezier(.1,.2,.3,.4); filter: drop-shadow(2px 2px 4px rgba(0, 0, 0, .5)) blur(1px); clip-path: polygon(50% 0, 100% 100%, 0 100%); }\n` +
              `define TextLayer('t') #{ font-family: Arial, 'Inter-Regular', serif; }\n` +
              "layer('p').apply { M 0 0 L 10 10 }\nlayer('t').apply { text(1, 2)`Hi` }",
          );
          const p = result.layers.find((l) => l.name === 'p')!.styles;
          expect([p['transition-timing-function'], p.filter, p['clip-path']]).toEqual([
            'cubic-bezier(.1,.2,.3,.4)',
            'drop-shadow(2px 2px 4px rgba(0, 0, 0, .5)) blur(1px)',
            'polygon(50% 0, 100% 100%, 0 100%)',
          ]);
          expect(result.layers.find((l) => l.name === 't')!.styles['font-family']).toBe(
            "Arial, 'Inter-Regular', serif",
          );
        });

        it('leaves every value without a name as it was written', () => {
          const values = [
            'oklch(0.7 0.15 240)',
            'rgb(255 0 0 / 50%)',
            'rgba(20, 21, 31, 0.4)',
            '#ff0000',
            'color-mix(in oklch, red, blue)',
          ];
          expect(values.map(fillOf)).toEqual(values);
        });

        it('still refuses a hand-typed var() beside the compiler’s own', () => {
          expect(() => fillOf('color-mix(in oklch, v, var(--host))')).toThrow('contains a raw var()');
        });

        it('a quoted name with a comma split by spaces is refused, not a stack overflow', () => {
          // A property that isn't string-valued splits on spaces through quotes,
          // which leaves `'Raleway,` with its quote open (font-family keeps it
          // whole since note 114; the list tests below).
          expect(() =>
            compile("define PathLayer('p') #{ stroke: 'Raleway, Bold' red; }\nlayer('p').apply { M 0 0 L 10 10 }"),
          ).toThrow('contains a disallowed token');
        });

        it('every color function the grammar takes passes on every color property, kept as written', () => {
          const colors = [
            'rgb(255 0 0)',
            'rgba(255, 0, 0, .5)',
            'hsl(120deg 50% 50%)',
            'hsla(120, 50%, 50%, 0.5)',
            'hwb(120 10% 20%)',
            'lab(50% 40 59.5)',
            'lch(50% 30 120deg / .5)',
            'oklab(0.6 0.1 -0.1)',
            'oklch(0.7 0.15 240 / 50%)',
            'oklch(from red l c h)',
            'rgb(none 0 0)',
          ];
          const props = ['fill', 'stroke', 'color', 'stop-color', 'flood-color', 'lighting-color'];
          const rows = props.flatMap((prop) => colors.map((color) => [prop, color]));
          const kept = rows.map(([prop, color]) => {
            const result = compile(`define PathLayer('p') #{ ${prop}: ${color}; }\nlayer('p').apply { M 0 0 L 10 10 }`);
            return [prop, result.layers.find((l) => l.name === 'p')!.styles[prop]];
          });
          expect(kept).toEqual(rows);
        });
      });

      describe('a quoted name in a font-family list (note 114)', () => {
        const familyOf = (value: string): string =>
          compile(
            `define TextLayer('t') #{ font-family: ${value}; }\nlayer('t').apply { text(1, 2)\`Hi\` }`,
          ).layers.find((l) => l.name === 't')!.styles['font-family'];

        it('takes CSS’s own list form, a quoted name with spaces among the others, as written', () => {
          const values = [
            'Arial, "Times New Roman", serif',
            '"Times New Roman", serif',
            "'Noto Sans JP', Raleway, sans-serif",
            "'Raleway, Bold', serif",
            'Arial, "Times (New) Roman", serif',
            "Arial, 'Inter.var', serif",
          ];
          expect(values.map(familyOf)).toEqual(values);
        });

        it('goes into the SVG with its quotes escaped, as any value', () => {
          const svg = toSvgString(
            buildSvgTree(
              compile(
                `define TextLayer('t') #{ font-family: Arial, "Times New Roman", serif; }\nlayer('t').apply { text(1, 2)\`Hi\` }`,
              ),
            ),
          );
          expect(svg).toContain('font-family="Arial, &quot;Times New Roman&quot;, serif"');
        });

        it('refuses the forbidden forms inside a quoted name, as in a whole-value string', () => {
          const refused: [string, string][] = [
            ['Arial, "x <b>", serif', 'angle bracket'],
            ['Arial, "x /* y */", serif', 'CSS comment'],
            ['Arial, "url(x)", serif', 'url()'],
            ['Arial, "var(--x)", serif', 'raw var()'],
            ['Arial, "\\41 rial", serif', 'CSS escape sequence'],
          ];
          for (const [value, why] of refused) expect(() => familyOf(value), value).toThrow(why);
        });

        it('refuses text glued to a quoted name, which no CSS reads', () => {
          expect(() => familyOf('Arial, "a"b, serif')).toThrow('contains a disallowed token');
        });
      });

      it('keeps the bare-identifier CSSVar path working (compiler-emitted var passes)', () => {
        // The emitted var() is allow-listed by exact string, so the legitimate
        // substitution path must still succeed after the smuggling fix.
        const result = compile(`
          let v = CSSVar('--shadow', #000);
          define PathLayer('a') #{ filter: drop-shadow(2px 2px 4px v); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe(
          'drop-shadow(2px 2px 4px var(--shadow, #000000))',
        );
      });

      it('rejects a CSSVar interpolated into a fragment (stringifies, not CSS)', () => {
        // A template stringifies a CSSVar as "CSSVar(...)" — not valid CSS.
        // Use the bare identifier form instead; the error must be loud.
        expect(() =>
          compile(`
            let v = CSSVar('--shadow', #000);
            define PathLayer('a') #{ filter: drop-shadow(2px 2px 4px \`\${v}\`); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/disallowed token/);
      });

      it('preserves negated unit literals during numeric substitution', () => {
        const result = compile(`
          let level = 1.4;
          define PathLayer('a') #{ filter: hue-rotate(-90deg) brightness(level); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe(
          'hue-rotate(-90deg) brightness(1.4)',
        );
      });

      it('does not re-splice a fragment result containing a backtick', () => {
        // A backtick in the RESULT must reach the validator verbatim (and be
        // rejected) — never trigger a second evaluation pass.
        expect(() =>
          compile(`
            let tick = "a\\\`b";
            define PathLayer('a') #{ filter: blur(\`\${tick}\`px); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/disallowed/);
      });

      it('whole-value template gets identifier substitution like fragments do', () => {
        const result = compile(`
          let softness = 1.5;
          let level = 1.4;
          define PathLayer('a') #{ filter: \`blur(\${softness}px) brightness(level)\`; }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe(
          'blur(1.5px) brightness(1.4)',
        );
      });
    });

    it('preserves CSS color names in drop-shadow without resolving', () => {
      const result = compile(`
        define PathLayer('a') #{ filter: drop-shadow(2px 2px 4px blue); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('drop-shadow(2px 2px 4px blue)');
    });

    describe('comma-form filter functions are a positioned compile error', () => {
      it('rejects comma-separated drop-shadow args with a fix-it message', () => {
        expect(() =>
          compile(`
            define PathLayer('a') #{ filter: drop-shadow(4px, 4px, 4px, #c00); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/Line 2, col \d+: drop-shadow\(\) uses space-separated CSS syntax.*remove the commas/s);
      });

      it('rejects comma-separated drop-shadow even when a variable resolves', () => {
        expect(() =>
          compile(`
            let shadowColor = oklch(0.65 0.26 357);
            define PathLayer('a') #{ filter: drop-shadow(4px, 4px, 4px, shadowColor); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/drop-shadow\(\) uses space-separated CSS syntax/);
      });

      it('rejects commas in single-argument filter functions', () => {
        expect(() =>
          compile(`
            define PathLayer('a') #{ filter: blur(2px, 3px); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/blur\(\) takes a single value — commas are not allowed/);
      });

      it('rejects comma-chained filter functions', () => {
        expect(() =>
          compile(`
            define PathLayer('a') #{ filter: blur(2px), brightness(1.2); }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/filter chains are space-separated: blur\(2px\) brightness\(1\.2\)/);
      });

      it('positions the error at the declaration value', () => {
        try {
          compile(`define PathLayer('a') #{ filter: drop-shadow(1px, 1px, black); }\nlayer('a').apply { M 0 0 }`);
          expect.unreachable('expected comma-form drop-shadow to throw');
        } catch (e) {
          // Value starts at 1-based column 34 of line 1: `drop-shadow(...)`
          expect((e as Error).message).toMatch(/^Line 1, col 34:/);
        }
      });

      it('keeps nested commas in genuinely comma-separated functions legal', () => {
        const result = compile(`
          define PathLayer('a') #{ filter: drop-shadow(4px 4px 8px rgba(0, 0, 0, 0.5)); }
          layer('a').apply { M 0 0 }
        `);
        expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe(
          'drop-shadow(4px 4px 8px rgba(0, 0, 0, 0.5))',
        );
      });

      it('does not affect comma-taking functions on other properties', () => {
        const result = compile(`
          define PathLayer('a') #{
            fill: color-mix(in oklch, red, blue);
            transform: translate(10px, 20px);
            transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
            clip-path: polygon(0 0, 100% 0, 50% 100%);
          }
          layer('a').apply { M 0 0 }
        `);
        const layer = result.layers.find((l) => l.name === 'a')!;
        expect(layer.styles.fill).toBe('color-mix(in oklch, red, blue)');
        // transform is promoted to a first-class layer field, not a style
        expect((layer as any).transform).toBe('translate(10px, 20px)');
        expect(layer.styles['transition-timing-function']).toBe('cubic-bezier(0.4, 0, 0.2, 1)');
        expect(layer.styles['clip-path']).toBe('polygon(0 0, 100% 0, 50% 100%)');
      });

    describe('CSS function argument units', () => {
      const styled = (decl: string): string | undefined => {
        const result = compile(`
          define PathLayer('a') #{ ${decl} }
          layer('a').apply { M 0 0 }
        `);
        const layer = result.layers.find((l) => l.name === 'a')!;
        const prop = decl.slice(0, decl.indexOf(':')).trim();
        return prop === 'transform' ? (layer as any).transform : layer.styles[prop];
      };

      describe('length-taking functions require a unit', () => {
        it('rejects a unitless blur length', () => {
          expect(() => styled('filter: blur(4);')).toThrow(/blur\(\) takes a length.*needs a unit/s);
        });

        it('rejects a percentage where a length is required', () => {
          expect(() => styled('filter: blur(50%);')).toThrow(/blur\(\) takes a length/);
        });

        it('rejects a unitless drop-shadow offset', () => {
          expect(() => styled('filter: drop-shadow(4 4 8px black);')).toThrow(/drop-shadow\(\) takes a length/);
        });

        it('accepts lengths with units', () => {
          expect(styled('filter: blur(4px);')).toBe('blur(4px)');
          expect(styled('filter: drop-shadow(4px 4px 8px black);')).toBe('drop-shadow(4px 4px 8px black)');
        });

        it('accepts unitless zero as a length', () => {
          expect(styled('filter: blur(0);')).toBe('blur(0)');
          expect(styled('filter: drop-shadow(0 0 4px red);')).toBe('drop-shadow(0 0 4px red)');
        });
      });

      describe('angle-taking functions require a unit', () => {
        it('rejects a unitless hue-rotate angle', () => {
          expect(() => styled('filter: hue-rotate(90);')).toThrow(/hue-rotate\(\) takes an angle.*needs a unit/s);
        });

        it('accepts angles with units and unitless zero', () => {
          expect(styled('filter: hue-rotate(90deg);')).toBe('hue-rotate(90deg)');
          expect(styled('filter: hue-rotate(-0.5rad);')).toBe('hue-rotate(-0.5rad)');
          expect(styled('filter: hue-rotate(0);')).toBe('hue-rotate(0)');
        });
      });

      describe('number-taking functions reject units', () => {
        it('rejects a unit on a filter amount', () => {
          expect(() => styled('filter: brightness(2px);')).toThrow(/brightness\(\).*must not have a unit/);
        });

        it('rejects a unit on scale', () => {
          expect(() => styled('transform: scale(2px);')).toThrow(/scale\(\).*must not have a unit/);
        });

        it('rejects a percentage on scale (SVG transform grammar takes numbers)', () => {
          expect(() => styled('transform: scale(50%);')).toThrow(/scale\(\) takes plain numbers/);
        });

        it('rejects a unit in cubic-bezier', () => {
          expect(() => styled('transition-timing-function: cubic-bezier(0.4px, 0, 0.2, 1);')).toThrow(
            /cubic-bezier\(\).*must not have a unit/,
          );
        });

        it('rejects a percentage in cubic-bezier (numbers only)', () => {
          expect(() => styled('transition-timing-function: cubic-bezier(40%, 0, 0.2, 1);')).toThrow(
            /cubic-bezier\(\).*must not have a unit/,
          );
        });

        it('accepts plain numbers, and percentages where the spec allows them', () => {
          expect(styled('filter: brightness(1.4);')).toBe('brightness(1.4)');
          expect(styled('filter: opacity(50%);')).toBe('opacity(50%)');
          expect(styled('transform: scale(2, 2);')).toBe('scale(2, 2)');
          expect(styled('transform: scale(0.5);')).toBe('scale(0.5)');
        });
      });

      describe('shape functions require a length or percentage', () => {
        it('rejects a unitless circle radius', () => {
          expect(() => styled('clip-path: circle(50);')).toThrow(/circle\(\) takes a length or percentage/);
        });

        it('accepts percentages, lengths, and zero', () => {
          expect(styled('clip-path: circle(50%);')).toBe('circle(50%)');
          expect(styled('clip-path: inset(10px 20px);')).toBe('inset(10px 20px)');
          expect(styled('clip-path: polygon(0 0, 100% 0, 50% 100%);')).toBe('polygon(0 0, 100% 0, 50% 100%)');
        });
      });

      describe('unchecked groups', () => {
        it('leaves transform functions unitless-valid (SVG attribute grammar)', () => {
          expect(styled('transform: rotate(45);')).toBe('rotate(45)');
          expect(styled('transform: translate(100, 200);')).toBe('translate(100, 200)');
          expect(styled('transform: translate(10px, 20px);')).toBe('translate(10px, 20px)');
        });

        it('leaves color function channels alone', () => {
          expect(styled('fill: oklch(0.7 0.15 240);')).toBe('oklch(0.7 0.15 240)');
          expect(styled('fill: rgb(255 0 0);')).toBe('rgb(255 0 0)');
        });

        it('checks only the outermost function against nesting', () => {
          expect(styled('filter: drop-shadow(4px 4px 8px oklch(0.65 0.26 357));')).toBe(
            'drop-shadow(4px 4px 8px oklch(0.65 0.26 357))',
          );
        });

        // A nested legacy comma-syntax color function must survive as ONE
        // token — splitting on its internal commas would validate the channel
        // values (21, 31, 50%) against the OUTER function's length rule.
        it('does not tear apart a nested comma-syntax rgba()', () => {
          expect(styled('filter: drop-shadow(0 6px 12px rgba(20, 21, 31, 0.4));')).toBe(
            'drop-shadow(0 6px 12px rgba(20, 21, 31, 0.4))',
          );
        });

        it('does not tear apart a nested comma-syntax hsla() with percentage channels', () => {
          expect(styled('filter: drop-shadow(2px 2px 4px hsla(200, 50%, 40%, 0.6));')).toBe(
            'drop-shadow(2px 2px 4px hsla(200, 50%, 40%, 0.6))',
          );
        });

        it('still catches a unitless value mid comma-separated list', () => {
          // Guards the opposite failure: dropping comma separation entirely
          // would let this through as an unparseable "50," token.
          expect(() => styled('clip-path: polygon(0 0, 50 0, 50% 100%);')).toThrow(
            /polygon\(\) takes a length or percentage/,
          );
        });
      });

      describe('the check runs after substitution', () => {
        it('rejects a substituted unitless variable', () => {
          expect(() =>
            compile(`
              let amount = 4;
              define PathLayer('a') #{ filter: blur(amount); }
              layer('a').apply { M 0 0 }
            `),
          ).toThrow(/blur\(\) takes a length/);
        });

        it('rejects an interpolated unitless fragment', () => {
          expect(() =>
            compile(`
              let amount = 4;
              define PathLayer('a') #{ filter: blur(\`\${amount}\`); }
              layer('a').apply { M 0 0 }
            `),
          ).toThrow(/blur\(\) takes a length/);
        });

        it('accepts the same variable with a spliced unit', () => {
          const result = compile(`
            let amount = 4;
            define PathLayer('a') #{ filter: blur(\`\${amount}\`px); }
            layer('a').apply { M 0 0 }
          `);
          expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(4px)');
        });
      });

      describe('functions must match the property', () => {
        it('rejects a transform function on fill', () => {
          expect(() => styled('fill: rotate(45);')).toThrow(/rotate\(\) is not valid on "fill"/);
        });

        it('rejects a filter function on clip-path', () => {
          expect(() => styled('clip-path: blur(4px);')).toThrow(/blur\(\) is not valid on "clip-path"/);
        });

        it('accepts each mapped property with its own group', () => {
          expect(styled('filter: blur(4px);')).toBe('blur(4px)');
          expect(styled('clip-path: circle(50%);')).toBe('circle(50%)');
          expect(styled('transform: rotate(45);')).toBe('rotate(45)');
          expect(styled('fill: oklch(0.7 0.15 240);')).toBe('oklch(0.7 0.15 240)');
          expect(styled('transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);')).toBe(
            'cubic-bezier(0.4, 0, 0.2, 1)',
          );
        });

        it('leaves unmapped properties unconstrained', () => {
          expect(styled('stroke-dasharray: steps(4, end);')).toBe('steps(4, end)');
        });
      });

      it('reports the error with a source position', () => {
        expect(() =>
          compile(`
            define PathLayer('a') #{
              filter: blur(4);
            }
            layer('a').apply { M 0 0 }
          `),
        ).toThrow(/Line 3, col \d+/);
      });
    });

      it('keeps font-family fallback lists legal', () => {
        const result = compile(`
          define TextLayer('t') #{ font-family: "Inter", serif; }
          layer('t').apply { text(0, 0) \`hi\`; }
        `);
        expect(result.layers.find((l) => l.name === 't')!.styles['font-family']).toBe('"Inter", serif');
      });
    });

    it('resolves Color in clip-path CSS function args', () => {
      // Not a typical use case, but verifies generality
      const result = compile(`
        define PathLayer('a') #{ filter: blur(10px); }
        layer('a').apply { M 0 0 }
      `);
      expect(result.layers.find((l) => l.name === 'a')!.styles.filter).toBe('blur(10px)');
    });

    it('resolves color expression in PathLayer constructor style block', () => {
      const result = compile(`
        let routeLayer = PathLayer('route-layer') #{
          stroke: (rgba(0, 0, 200, 1).lighten(20%));
          stroke-width: 16;
          stroke-linecap: round;
          stroke-linejoin: round;
        };
        layer('route-layer').apply { M 0 0 L 10 10 }
      `);
      const layer = result.layers.find((l) => l.name === 'route-layer')!;
      expect(layer.styles.stroke).toMatch(/^#[0-9a-f]{6}$/);
      expect(layer.styles.stroke).not.toContain('.lighten');
      expect(layer.styles['stroke-width']).toBe('16');
      expect(layer.styles['stroke-linecap']).toBe('round');
    });

    it('parens and no-parens color expressions produce same result', () => {
      const withoutParens = compile(`
        define PathLayer('a') #{ stroke: rgba(0, 0, 200, 1).lighten(20%); }
        layer('a').apply { M 0 0 }
      `);
      const withParens = compile(`
        define PathLayer('b') #{ stroke: (rgba(0, 0, 200, 1).lighten(20%)); }
        layer('b').apply { M 0 0 }
      `);
      expect(withParens.layers[0].styles.stroke).toBe(withoutParens.layers[0].styles.stroke);
    });
  });

  describe('dynamic layer constructors', () => {
    it('creates a PathLayer with style block via constructor', () => {
      const result = compile(`
        let l = PathLayer('x') #{ stroke: red; fill: none; };
        layer('x').apply { M 0 0 L 10 10 }
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('x');
      expect(result.layers[0].type).toBe('path');
      expect(result.layers[0].data).toBe('M 0 0 L 10 10');
      expect(result.layers[0].styles).toEqual({ stroke: 'red', fill: 'none' });
      expect(result.layers[0].isDefault).toBe(false);
    });

    it('creates a PathLayer without style block', () => {
      const result = compile(`
        let l = PathLayer('x');
        layer('x').apply { M 0 0 }
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('x');
      expect(result.layers[0].styles).toEqual({});
      expect(result.layers[0].data).toBe('M 0 0');
    });

    it('applies styles via << mutation', () => {
      const result = compile(`
        let l = PathLayer('x');
        l << #{ stroke: red; };
        layer('x').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({ stroke: 'red' });
    });

    it('chains << mutations', () => {
      const result = compile(`
        let l = PathLayer('x');
        l << #{ stroke: red; } << #{ fill: blue; };
        layer('x').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({ stroke: 'red', fill: 'blue' });
    });

    it('supports .styles assignment with merge', () => {
      const result = compile(`
        let l = PathLayer('x') #{ stroke: red; };
        l.styles = l.styles << #{ fill: blue; };
        layer('x').apply { M 0 0 }
      `);
      expect(result.layers[0].styles).toEqual({ stroke: 'red', fill: 'blue' });
    });

    it('reads .styles as StyleBlockValue copy', () => {
      const result = compile(`
        let l = PathLayer('x') #{ stroke: red; };
        let s = l.styles;
        log(s.stroke);
      `);
      expect(result.logs[0].parts[0].value).toBe('red');
    });

    it('creates a TextLayer via constructor', () => {
      const result = compile(`
        let t = TextLayer('labels') #{ font-size: 14; font-family: monospace; };
        layer('labels').apply { text(0, 0)\`hi\` }
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('labels');
      expect(result.layers[0].type).toBe('text');
      expect(result.layers[0].styles).toEqual({ 'font-size': '14', 'font-family': 'monospace' });
    });

    it('resolves a bare identifier in a font-family style value', () => {
      const result = compile(`
        let f = "Noto Sans";
        let t = TextLayer('labels') #{ font-family: f; font-weight: 900; };
        layer('labels').apply { text(0, 0)\`hi\` }
      `);
      expect(result.layers[0].styles).toEqual({ 'font-family': 'Noto Sans', 'font-weight': '900' });
    });

    it('resolves a template-literal font-family style value', () => {
      const result = compile(`
        let f = "Noto Sans";
        let t = TextLayer('labels') #{ font-family: \`\${f}\`; font-size: 16; };
        layer('labels').apply { text(0, 0)\`hi\` }
      `);
      expect(result.layers[0].styles).toEqual({ 'font-family': 'Noto Sans', 'font-size': '16' });
    });

    it('keeps a double-quoted font-family value literal (no interpolation)', () => {
      const result = compile(`
        let f = "Noto Sans";
        let t = TextLayer('labels') #{ font-family: "f"; };
        layer('labels').apply { text(0, 0)\`hi\` }
      `);
      expect(result.layers[0].styles).toEqual({ 'font-family': 'f' });
    });

    it('rejects a remote url() on a single-line style block with a clean positioned error', () => {
      // `https://` contains `//` — must not be treated as a comment that
      // swallows the closing brace; the sanitizer must see the full value.
      expect(() => compile('let s = #{ mask: url(https://evil.example/track); };')).toThrow(
        /contains url\(\)/,
      );
    });

    it('rejects interpolation syntax inside a double-quoted style value', () => {
      expect(() =>
        compile(`
          let f = "Noto Sans";
          let t = TextLayer('labels') #{ font-family: "\${f}"; };
          layer('labels').apply { text(0, 0)\`hi\` }
        `),
      ).toThrow(/disallowed token/);
    });

    it('preserves definition order for multiple dynamic layers', () => {
      const result = compile(`
        let pa = PathLayer('a') #{ stroke: red; };
        let pb = PathLayer('b') #{ stroke: blue; };
        layer('a').apply { M 0 0 }
        layer('b').apply { M 10 10 }
      `);
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].name).toBe('a');
      expect(result.layers[1].name).toBe('b');
    });

    it('coexists with define layers', () => {
      const result = compile(`
        define PathLayer('defined') #{ stroke: green; }
        let dyn = PathLayer('dynamic') #{ stroke: red; };
        layer('defined').apply { M 0 0 }
        layer('dynamic').apply { M 10 10 }
      `);
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].name).toBe('defined');
      expect(result.layers[1].name).toBe('dynamic');
    });

    it('layer() function works for dynamically-created layers', () => {
      const result = compile(`
        let l = PathLayer('x') #{ stroke: red; };
        layer('x').apply { M 0 0 L 10 10 }
      `);
      expect(result.layers[0].data).toBe('M 0 0 L 10 10');
    });

    it('layer().apply works for dynamically-created layers', () => {
      const result = compile(`
        let l = PathLayer('myLayer') #{ stroke: blue; };
        layer('myLayer').apply { M 5 5 }
      `);
      expect(result.layers[0].name).toBe('myLayer');
      expect(result.layers[0].data).toBe('M 5 5');
    });

    it('supports .name property on dynamic layer', () => {
      const result = compile(`
        let l = PathLayer('test') #{};
        log(l.name);
      `);
      expect(result.logs[0].parts[0].value).toBe('test');
    });

    it('supports .ctx property on dynamic PathLayer', () => {
      const result = compile(`
        let l = PathLayer('test') #{};
        layer('test').apply { M 50 60 }
        log(l.ctx.position.x, l.ctx.position.y);
      `);
      expect(result.logs[0].parts[0].value).toBe('50');
      expect(result.logs[0].parts[1].value).toBe('60');
    });

    describe('errors', () => {
      it('rejects duplicate layer names (dynamic + dynamic)', () => {
        expect(() =>
          compile(`
          let a = PathLayer('x') #{};
          let b = PathLayer('x') #{};
        `),
        ).toThrow(/Duplicate layer name: 'x'/);
      });

      it('rejects duplicate layer names (dynamic + define)', () => {
        expect(() =>
          compile(`
          define PathLayer('x') #{ stroke: red; }
          let b = PathLayer('x') #{};
        `),
        ).toThrow(/Duplicate layer name: 'x'/);
      });

      it('rejects PathLayer without name argument', () => {
        expect(() =>
          compile(`
          let l = PathLayer();
        `),
        ).toThrow();
      });

      it('rejects non-string layer name', () => {
        expect(() =>
          compile(`
          let l = PathLayer(123);
        `),
        ).toThrow(/Layer name must be a string/);
      });

      it('rejects .apply on a non-layer variable', () => {
        expect(() =>
          compile(`
          let x = 42;
          x.apply { M 0 0 }
        `),
        ).toThrow();
      });

      it('rejects << with non-StyleBlockValue right side on LayerReference', () => {
        expect(() =>
          compile(`
          let l = PathLayer('x') #{};
          l << 42;
        `),
        ).toThrow();
      });

      it('rejects .styles = non-style-block', () => {
        expect(() =>
          compile(`
          let l = PathLayer('x') #{};
          l.styles = 42;
        `),
        ).toThrow(/Layer styles must be a style block/);
      });

      it('rejects nested .apply blocks', () => {
        expect(() =>
          compile(`
          let pa = PathLayer('a') #{};
          let pb = PathLayer('b') #{};
          layer('a').apply {
            layer('b').apply { M 0 0 }
          }
        `),
        ).toThrow(/Cannot nest layer apply blocks/);
      });
    });
  });

  describe('GroupLayer', () => {
    it('defines GroupLayer with style block via define', () => {
      const result = compile(`
        define GroupLayer('panel') #{ opacity: 0.8; }
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('panel');
      expect(result.layers[0].type).toBe('group');
      expect(result.layers[0].styles).toEqual({ opacity: '0.8' });
      expect(result.layers[0].children).toEqual([]);
    });

    it('creates GroupLayer via constructor expression', () => {
      const result = compile(`
        let g = GroupLayer('g') #{ opacity: 0.5; };
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].type).toBe('group');
      expect(result.layers[0].styles).toEqual({ opacity: '0.5' });
    });

    it('rejects define default GroupLayer', () => {
      expect(() =>
        compile(`
        define default GroupLayer('g') #{}
      `),
      ).toThrow(/GroupLayer cannot be the default layer/);
    });

    it('appends a PathLayer child', () => {
      const result = compile(`
        let g = GroupLayer('panel') #{};
        let bg = PathLayer('bg') #{ fill: #eee; };
        layer('bg').apply { M 0 0 L 100 0 }
        g.append(bg);
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].type).toBe('group');
      expect(result.layers[0].children).toHaveLength(1);
      expect(result.layers[0].children![0].name).toBe('bg');
      expect(result.layers[0].children![0].type).toBe('path');
      expect(result.layers[0].children![0].data).toBe('M 0 0 L 100 0');
    });

    it('appends multiple children in order', () => {
      const result = compile(`
        let g = GroupLayer('g') #{};
        let a = PathLayer('a') #{};
        let b = PathLayer('b') #{};
        g.append(a, b);
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].children).toHaveLength(2);
      expect(result.layers[0].children![0].name).toBe('a');
      expect(result.layers[0].children![1].name).toBe('b');
    });

    it('appends a TextLayer child', () => {
      const result = compile(`
        let g = GroupLayer('g') #{};
        let t = TextLayer('label') #{ font-size: 14; fill: #333; };
        layer('label').apply { text(10, 20)\`Hello\` }
        g.append(t);
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].children).toHaveLength(1);
      expect(result.layers[0].children![0].type).toBe('text');
      expect(result.layers[0].children![0].name).toBe('label');
    });

    it('nests groups: outer.append(inner)', () => {
      const result = compile(`
        let inner = GroupLayer('inner') #{};
        let child = PathLayer('child') #{};
        layer('child').apply { M 5 5 }
        inner.append(child);
        let outer = GroupLayer('outer') #{};
        outer.append(inner);
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('outer');
      expect(result.layers[0].children).toHaveLength(1);
      expect(result.layers[0].children![0].name).toBe('inner');
      expect(result.layers[0].children![0].children).toHaveLength(1);
      expect(result.layers[0].children![0].children![0].name).toBe('child');
    });

    it('throws on max nesting depth', () => {
      // Build 11 levels of nesting
      let code = '';
      for (let i = 0; i < 12; i++) {
        code += `let g${i} = GroupLayer('g${i}') #{};\n`;
      }
      for (let i = 11; i > 0; i--) {
        code += `g${i - 1}.append(g${i});\n`;
      }
      expect(() => compile(code)).toThrow(/nesting exceeds maximum depth of 10/);
    });

    it('removes appended layers from top-level result', () => {
      const result = compile(`
        let g = GroupLayer('g') #{};
        let a = PathLayer('a') #{};
        let b = PathLayer('b') #{};
        g.append(a);
      `);
      // Top level: g and b (a is inside g)
      expect(result.layers).toHaveLength(2);
      expect(result.layers[0].name).toBe('g');
      expect(result.layers[1].name).toBe('b');
    });

    it('applies style block transform', () => {
      const result = compile(`
        let g = GroupLayer('panel') #{ transform: translate(100, 200); };
      `);
      expect(result.layers[0].transform).toBe('translate(100, 200)');
      expect(result.layers[0].styles).not.toHaveProperty('transform');
    });

    it('applies imperative transform via ctx', () => {
      const result = compile(`
        let g = GroupLayer('panel') #{};
        g.ctx.transform.translate.set(50, 75);
      `);
      expect(result.layers[0].transform).toBe('translate(50, 75)');
    });

    it('style block transform takes precedence over imperative', () => {
      const result = compile(`
        let g = GroupLayer('panel') #{ transform: scale(2, 2); };
        g.ctx.transform.translate.set(50, 75);
      `);
      expect(result.layers[0].transform).toBe('scale(2, 2)');
    });

    it('throws on .append() on non-GroupLayer', () => {
      expect(() =>
        compile(`
        let p = PathLayer('p') #{};
        let q = PathLayer('q') #{};
        p.append(q);
      `),
      ).toThrow(/\.append\(\) is only available on GroupLayer/);
    });

    it('throws on .append() with non-layer argument', () => {
      expect(() =>
        compile(`
        let g = GroupLayer('g') #{};
        g.append(42);
      `),
      ).toThrow(/\.append\(\) arguments must be layer references/);
    });

    it('moves layer from one group to another with warning log', () => {
      const result = compile(`
        let g1 = GroupLayer('g1') #{};
        let g2 = GroupLayer('g2') #{};
        let child = PathLayer('child') #{};
        g1.append(child);
        g2.append(child);
      `);
      // child should be in g2, not g1
      expect(result.layers[0].children).toHaveLength(0); // g1
      expect(result.layers[1].children).toHaveLength(1); // g2
      expect(result.layers[1].children![0].name).toBe('child');
      // Check for warning log
      const logMessages = result.logs.map((l) => l.parts.map((p) => p.value).join(''));
      expect(logMessages.some((m) => m.includes("Layer 'child' was moved from group 'g1' to group 'g2'"))).toBe(true);
    });

    it('throws on appending a group to itself', () => {
      expect(() =>
        compile(`
        let g = GroupLayer('g') #{};
        g.append(g);
      `),
      ).toThrow(/Cannot append group 'g' to itself/);
    });

    it('duplicate append to same group is a no-op', () => {
      const result = compile(`
        let g = GroupLayer('g') #{};
        let child = PathLayer('child') #{};
        g.append(child);
        g.append(child);
      `);
      expect(result.layers[0].children).toHaveLength(1);
    });

    it('rejects apply blocks on GroupLayer', () => {
      expect(() =>
        compile(`
        let g = GroupLayer('g') #{};
        layer('g').apply { M 0 0 }
      `),
      ).toThrow(/GroupLayer does not support apply blocks/);
    });

    it('ctx.transform.rotate.set works on GroupLayer', () => {
      const result = compile(`
        let g = GroupLayer('g') #{};
        g.ctx.transform.rotate.set(0.785rad);
      `);
      expect(result.layers[0].transform).toContain('rotate(');
    });

    it('ctx.transform.scale.set works on GroupLayer', () => {
      const result = compile(`
        let g = GroupLayer('g') #{};
        g.ctx.transform.scale.set(2, 3);
      `);
      expect(result.layers[0].transform).toBe('scale(2, 3)');
    });
  });

  describe('transform convenience properties', () => {
    it('translate-x and translate-y on PathLayer', () => {
      const result = compile(`
        define PathLayer('p') #{ translate-x: 50; translate-y: 100; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('translate(50, 100)');
      expect(result.layers[0].styles).not.toHaveProperty('translate-x');
      expect(result.layers[0].styles).not.toHaveProperty('translate-y');
    });

    it('translate shorthand on PathLayer', () => {
      const result = compile(`
        define PathLayer('p') #{ translate: 50, 100; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('translate(50, 100)');
      expect(result.layers[0].styles).not.toHaveProperty('translate');
    });

    it('scale-x and scale-y on PathLayer', () => {
      const result = compile(`
        define PathLayer('p') #{ scale-x: 2; scale-y: 3; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('scale(2, 3)');
      expect(result.layers[0].styles).not.toHaveProperty('scale-x');
      expect(result.layers[0].styles).not.toHaveProperty('scale-y');
    });

    it('scale shorthand on PathLayer', () => {
      const result = compile(`
        define PathLayer('p') #{ scale: 2, 3; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('scale(2, 3)');
    });

    it('scale shorthand with single value uses it for both axes', () => {
      const result = compile(`
        define PathLayer('p') #{ scale: 2; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('scale(2, 2)');
    });

    it('rotate on PathLayer (value is expression in radians)', () => {
      const result = compile(`
        let a = 0.25pi;
        define PathLayer('p') #{ rotate: a; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('rotate(45)');
    });

    it('all convenience properties together', () => {
      const result = compile(`
        define PathLayer('p') #{ translate-x: 50; translate-y: 100; rotate: 0.5pi; scale-x: 2; scale-y: 3; }
        layer('p').apply { M 0 0 }
      `);
      // Order: translate, rotate, scale
      expect(result.layers[0].transform).toBe('translate(50, 100) rotate(90) scale(2, 3)');
    });

    it('convenience properties on GroupLayer', () => {
      const result = compile(`
        let g = GroupLayer('g') #{ translate-x: 10; translate-y: 20; scale: 2; };
      `);
      expect(result.layers[0].transform).toBe('translate(10, 20) scale(2, 2)');
    });

    it('convenience properties on TextLayer', () => {
      const result = compile(`
        define TextLayer('t') #{ translate-x: 5; translate-y: 10; }
        layer('t').apply { text(0, 0)\`Hi\` }
      `);
      expect(result.layers[0].transform).toBe('translate(5, 10)');
    });

    it('explicit transform property takes precedence over convenience', () => {
      const result = compile(`
        define PathLayer('p') #{ transform: rotate(45); translate-x: 50; }
        layer('p').apply { M 0 0 }
      `);
      // transform property wins, convenience properties are still consumed
      expect(result.layers[0].transform).toBe('rotate(45)');
      expect(result.layers[0].styles).not.toHaveProperty('translate-x');
    });

    it('translate-x only defaults y to 0', () => {
      const result = compile(`
        define PathLayer('p') #{ translate-x: 50; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('translate(50, 0)');
    });

    it('scale-x only defaults y to 1', () => {
      const result = compile(`
        define PathLayer('p') #{ scale-x: 2; }
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('scale(2, 1)');
    });

    it('convenience properties with let constructor', () => {
      const result = compile(`
        let p = PathLayer('p') #{ translate: 10, 20; rotate: 0.25pi; };
        layer('p').apply { M 0 0 }
      `);
      expect(result.layers[0].transform).toBe('translate(10, 20) rotate(45)');
    });
  });

  describe('default layer is the single implicit layer (no global/default split)', () => {
    // `define default PathLayer` configures the one implicit default layer rather
    // than forking a second one. Bare top-level commands, the pen context, and the
    // layer transform all belong to that single layer.

    it('routes bare commands written BEFORE the define into the default layer', () => {
      // Previously these pre-define commands were silently dropped (they landed in
      // the orphaned global accum, which buildCompileResult discarded once a named
      // default layer existed).
      const result = compile(`
        M 0 0 L 10 10
        define default PathLayer('main') #{ stroke: red; };
        M 20 20 L 30 30
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].isDefault).toBe(true);
      expect(result.layers[0].data).toBe('M 0 0 L 10 10 M 20 20 L 30 30');
    });

    it('applies a top-level ctx.transform to the default layer', () => {
      // Previously the transform mutated the orphaned global transformState while the
      // default layer carried its own (untouched) transformState, so it never emitted.
      const result = compile(`
        define default PathLayer('main') #{ fill: none; };
        ctx.transform.translate.set(25, 25);
        M 0 0 L 100 0
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].transform).toBe('translate(25, 25)');
    });

    it('bare commands and the default layer share one pen context (no drift)', () => {
      // Context-aware functions read the same context the bare M/m commands update,
      // so an absolute M reset each iteration is honored. (Mirrors the context.test.ts
      // regression, asserted here at the layer-output boundary.)
      const result = compile(`
        define default PathLayer('main') #{ fill: none; };
        for (i in 0..2) { M 100 100 m 10 10 polarLine(0, 5); }
      `);
      expect(result.layers[0].data).toBe(
        'M 100 100 m 10 10 L 115 110 M 100 100 m 10 10 L 115 110 M 100 100 m 10 10 L 115 110',
      );
    });

    it('merges bare commands with the default layer\'s own apply block', () => {
      // Targeting the default layer by name via apply must flow into the same
      // accumulator as bare top-level commands (the apply swap is a no-op since the
      // layer's context already IS evalState.pathContext).
      const result = compile(`
        define default PathLayer('main') #{ fill: none; }
        M 10 10
        layer('main').apply { L 50 50 }
        M 90 90
      `);
      expect(result.layers).toHaveLength(1);
      expect(result.layers[0].name).toBe('main');
      expect(result.layers[0].data).toBe('M 10 10 L 50 50 M 90 90');
    });

    it('default layer adopts the root accumulator regardless of where the define runs', () => {
      // A `define default PathLayer` evaluated inside a function body (where the
      // threaded accum is a throwaway) must still capture top-level bare commands —
      // it adopts evalState.rootAccum, not the local accum. Previously these were
      // silently dropped.
      const fromFn = compile(`
        fn setup() { define default PathLayer('main') #{ fill: none; }; return 0; }
        let _ = setup();
        M 0 0 L 10 10
      `);
      expect(fromFn.layers).toHaveLength(1);
      expect(fromFn.layers[0].name).toBe('main');
      expect(fromFn.layers[0].data).toBe('M 0 0 L 10 10');

      // Same when the define runs inside another layer's apply block: the default
      // layer must NOT alias that layer's accumulator.
      const fromApply = compile(`
        define PathLayer('other') #{}
        layer('other').apply { define default PathLayer('main') #{ fill: none; }; }
        M 0 0 L 10 10
      `);
      const other = fromApply.layers.find((l) => l.name === 'other');
      const main = fromApply.layers.find((l) => l.name === 'main');
      expect(other?.data).toBe('');
      expect(main?.data).toBe('M 0 0 L 10 10');
    });
  });
});

describe('apply block scoping', () => {
  // The apply body used to create a fresh scope per STATEMENT, so nothing
  // declared in the block was visible to the statements after it.
  const textOf = (source: string, name: string): string[] => {
    const layer = compile(source).layers.find((l) => l.name === name);
    return (layer?.textElements ?? []).map((el) => el.children.map((c) => c.text).join(''));
  };
  const textLayer = "define TextLayer('t') #{ font-size: 12; }";

  it('a let in a TextLayer apply block reaches a later text() argument, body, and interpolation', () => {
    expect(textOf(`${textLayer}\nlayer('t').apply {\n  let level = 4;\n  text(10, level) { if (level > 3) { \`hi\` } }\n  text(10, 30)\`L${'$'}{level}\`\n}`, 't')).toEqual(['hi', 'L4']);
  });

  it('a fn, a for bound, and an &{ } block in a TextLayer apply block see earlier bindings', () => {
    expect(textOf(`${textLayer}\nlayer('t').apply {\n  fn lbl() { return "z"; }\n  let count = 2;\n  for (i in 0..<count) { text(10, i)\`${'$'}{lbl()}${'$'}{i}\` }\n  let blk = &{ text(0, count)\`b\` };\n  blk.drawTo(0, 0);\n}`, 't')).toEqual(['z0', 'z1', 'b']);
  });

  it('a let in a PathLayer apply block is visible to later path commands', () => {
    expect(compilePath("define PathLayer('p') #{ stroke: red; }\nlayer('p').apply {\n  let sz = 4;\n  M sz sz L 10 10\n}")).toBe('M 4 4 L 10 10');
  });

  it('still rejects path commands inside a TextLayer apply block', () => {
    expect(() => compile(`${textLayer}\nlayer('t').apply { let sz = 1; M sz sz }`)).toThrow('Path commands cannot be used inside a TextLayer apply block');
  });
});

/**
 * There is ONE transform store. Layer transform shorthand (`translate-x`,
 * `scale`, `rotate`, …) is absorbed into the layer's TransformState at creation
 * rather than resolved to an attribute string at emit time.
 *
 * Before that, the shorthand rendered but was invisible to the program: a layer
 * written `#{ translate-x: 100; }` read back `ctx.transform.translate` as 0,0,
 * and mixing the two spellings silently dropped one, because the shorthand won
 * the emit-time precedence ladder outright.
 *
 * Audit: project-docs/placement-audit/D2-layer-transform-queries.md.
 */
describe('layer transform: one store, readable and composable', () => {
  function transformOf(src: string, name: string): string | undefined {
    const layer = compile(src).layers.find((l) => l.name === name);
    if (!layer) throw new Error(`no layer ${name}`);
    return layer.transform;
  }

  function logged(src: string): string {
    const out = compile(src);
    return out.logs[0].parts.map((p) => String(p.value)).join(' ');
  }

  it('reads back shorthand set in the style block', () => {
    expect(
      logged(`
        let v = PathLayer('v') #{ fill: none; translate-x: 100; translate-y: 50; };
        v.apply { M 10 10; L 60 10; }
        let out = \`\${layer('v').ctx.transform.translate.x},\${layer('v').ctx.transform.translate.y}\`;
        log(out);
        M 0 0;
      `),
    ).toBe('100,50');
  });

  it('reads back scale and rotate shorthand', () => {
    expect(
      logged(`
        let v = PathLayer('v') #{ fill: none; scale-x: 2; scale-y: 3; rotate: 0.25pi; };
        v.apply { M 10 10; L 60 10; }
        let out = \`\${layer('v').ctx.transform.scale.x},\${layer('v').ctx.transform.scale.y}\`;
        log(out);
        M 0 0;
      `),
    ).toBe('2,3');
  });

  it('emits the same attribute as before for each shorthand spelling', () => {
    const base = "let v = PathLayer('v') #{ fill: none;";
    const tail = " };\nv.apply { M 10 10; L 60 10; }\nM 0 0;";
    expect(transformOf(`${base} translate-x: 100; translate-y: 50;${tail}`, 'v')).toBe('translate(100, 50)');
    expect(transformOf(`${base} translate: 100, 50;${tail}`, 'v')).toBe('translate(100, 50)');
    expect(transformOf(`${base} scale: 2, 3;${tail}`, 'v')).toBe('scale(2, 3)');
    expect(transformOf(`${base} scale: 2;${tail}`, 'v')).toBe('scale(2, 2)');
  });

  it('composes the two spellings instead of silently dropping one', () => {
    // A style translate plus a later imperative scale used to emit only the
    // translate — the shorthand string won the ladder and the imperative state
    // was never consulted.
    const t = transformOf(
      `
      let both = PathLayer('both') #{ fill: none; translate-x: 100; };
      both.apply { M 10 10; L 60 10; }
      layer('both').ctx.transform.scale.set(2, 2);
      M 0 0;
    `,
      'both',
    );
    expect(t).toBe('translate(100, 0) scale(2, 2)');
  });

  it('an explicit transform string still wins', () => {
    const t = transformOf(
      `
      let v = PathLayer('v') #{ fill: none; transform: rotate(30); translate-x: 100; };
      v.apply { M 10 10; L 60 10; }
      M 0 0;
    `,
      'v',
    );
    expect(t).toBe('rotate(30)');
  });

  it('leaves a non-numeric value on the legacy path, verbatim', () => {
    // All-or-nothing: absorbing half a transform would be worse than leaving it.
    const t = transformOf(
      `
      let v = PathLayer('v') #{ fill: none; translate-x: 10px; translate-y: 10; };
      v.apply { M 10 10; L 60 10; }
      M 0 0;
    `,
      'v',
    );
    expect(t).toBe('translate(10px, 10)');
  });
});
