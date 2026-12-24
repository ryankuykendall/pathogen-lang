// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { correctColorInput, syncColorInputControls, takeEscapeForPicker } from '../playground/utils/color-input-fixes.js';

import { FakeColorInput, press } from './fake-color-input.js';

beforeAll(() => {
  customElements.define('fake-color-input', FakeColorInput);
});

let el: FakeColorInput;
let heard: string[];

beforeEach(() => {
  document.body.innerHTML = '';
  el = document.createElement('fake-color-input') as FakeColorInput;
  // As its users do: the corrections first, then their own listener.
  correctColorInput(el);
  heard = [];
  el.addEventListener('change', (e) => heard.push((e as CustomEvent<{ value: string }>).detail.value));
  document.body.appendChild(el);
});

/** Listeners on `document`, as an owner of the picker has them: taken off after each test. */
const onDocument: Array<() => void> = [];
function listen(phase: 'capture' | 'bubble', listener: (e: KeyboardEvent) => void): void {
  const handler = listener as EventListener;
  document.addEventListener('keydown', handler, phase === 'capture');
  onDocument.push(() => document.removeEventListener('keydown', handler, phase === 'capture'));
}
afterEach(() => {
  while (onDocument.length) onDocument.pop()!();
});

describe('the picker’s sliders follow its value', () => {
  it('rebuilds the sliders from the value, keeps the value’s text, and sends no change', () => {
    el.value = '#cc3311';
    expect(el.slidersShow).toBe('(defaults)');
    expect(heard).toEqual(['#cc3311']);

    syncColorInputControls(el);

    expect(el.slidersShow).toBe('#cc3311');
    // The colour space's own rewrite (#cc3312) is undone.
    expect(el.value).toBe('#cc3311');
    expect(heard).toEqual(['#cc3311']);
  });

  it('re-reads the value when the picker opens', () => {
    el.value = '#336699';
    el.show();
    expect(el.slidersShow).toBe('#336699');
    expect(el.value).toBe('#336699');
    expect(heard).toEqual(['#336699']);
  });

  it('does nothing before the picker has built its panel', () => {
    el.shadowRoot!.querySelector('.controls')!.remove();
    el.value = '#336699';
    syncColorInputControls(el);
    expect(el.rebuilds).toBe(0);
    expect(heard).toEqual(['#336699']);
  });

  it('lets a real change through after a re-read', () => {
    syncColorInputControls(el);
    el.type('#f4f1ea');
    expect(heard).toEqual(['#f4f1ea']);
  });
});

describe('Escape in the picker’s field keeps a typed colour', () => {
  it('keeps the colour, shuts the picker and puts the keyboard on its button', () => {
    el.type('#f4f1ea');
    expect(heard).toEqual(['#f4f1ea']);

    const event = press(el.field, 'Escape');

    expect(el.value).toBe('#f4f1ea');
    expect(el.revertedByItsOwnEscape).toBe(0);
    expect(el.closed).toBe(1);
    expect(heard).toEqual(['#f4f1ea']);
    expect(el.shadowRoot!.activeElement).toBe(el.shadowRoot!.querySelector('.trigger'));
    expect(event.defaultPrevented).toBe(true);
  });

  it('stops the key there: a listener further out, in the bubble phase, doesn’t hear it', () => {
    const reached: string[] = [];
    listen('bubble', (e) => reached.push(e.key));
    el.type('#f4f1ea');
    press(el.field, 'Escape');
    expect(reached).toEqual([]);
  });

  it('puts the field back to the colour in use when its text isn’t a colour', () => {
    el.type('#f4f1ea');
    el.type('#f4f1e');
    expect(el.field.classList.contains('invalid')).toBe(true);

    press(el.field, 'Escape');

    expect(el.value).toBe('#f4f1ea');
    expect(el.field.value).toBe('#f4f1ea');
    expect(el.field.classList.contains('invalid')).toBe(false);
    // Typed once; putting the text back is not another change.
    expect(heard).toEqual(['#f4f1ea']);
    expect(el.closed).toBe(1);
  });

  it('leaves Escape alone anywhere else in the picker', () => {
    const reached: string[] = [];
    listen('bubble', (e) => reached.push(e.key));
    press(el.slider, 'Escape');
    expect(el.closed).toBe(0);
    expect(reached).toEqual(['Escape']);
  });

  it('leaves the other keys alone in the field', () => {
    el.type('#f4f1ea');
    press(el.field, 'Enter');
    expect(el.closed).toBe(0);
    expect(el.value).toBe('#f4f1ea');
  });

  it('leaves the Escape that ends an input method’s composition to the input method', () => {
    el.type('#f4f1ea');
    const event = press(el.field, 'Escape', { isComposing: true });
    expect(el.closed).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('an owner that shuts itself on Escape asks the picker first', () => {
  // The Export dialog and the text-layer popups listen on `document` in the
  // capture phase, so they hear Escape before the picker does.
  let ownerShut: number;
  beforeEach(() => {
    ownerShut = 0;
    listen('capture', (e) => {
      if (e.key !== 'Escape') return;
      if (takeEscapeForPicker(e)) return;
      e.stopPropagation();
      ownerShut += 1;
    });
  });

  it('with the picker open and a colour typed: the picker shuts with the colour kept, and the owner stays', () => {
    el.show();
    el.type('#f4f1ea');
    press(el.field, 'Escape');
    expect(ownerShut).toBe(0);
    expect(el.closed).toBe(1);
    expect(el.value).toBe('#f4f1ea');
    expect(el.revertedByItsOwnEscape).toBe(0);
    expect(heard).toEqual(['#f4f1ea']);
  });

  it('with the picker open and the keyboard on a slider: the picker shuts, and the owner stays', () => {
    el.show();
    press(el.slider, 'Escape');
    expect(ownerShut).toBe(0);
    expect(el.closed).toBe(1);
  });

  it('once the picker is shut, the next Escape is the owner’s', () => {
    el.show();
    press(el.slider, 'Escape');
    // The keyboard is on the picker's button now, inside the picker's element.
    press(el.shadowRoot!.querySelector('.trigger') as HTMLElement, 'Escape');
    expect(ownerShut).toBe(1);
    expect(el.closed).toBe(1);
  });

  it('with the picker shut, Escape on its button is the owner’s', () => {
    press(el.shadowRoot!.querySelector('.trigger') as HTMLElement, 'Escape');
    expect(ownerShut).toBe(1);
    expect(el.closed).toBe(0);
  });

  it('Escape anywhere else is the owner’s', () => {
    el.show();
    press(document.body, 'Escape');
    expect(ownerShut).toBe(1);
    expect(el.closed).toBe(0);
  });

  it('answers false for any other key', () => {
    el.show();
    const event = press(el.slider, 'ArrowRight');
    expect(takeEscapeForPicker(event)).toBe(false);
    expect(el.closed).toBe(0);
  });
});

describe('correcting a picker', () => {
  it('twice adds its listeners once', () => {
    correctColorInput(el);
    el.type('#f4f1ea');
    press(el.field, 'Escape');
    expect(el.closed).toBe(1);
  });

  it('before it is a <color-input> does nothing, and works when called again', () => {
    // A tag whose script hasn't run yet: no shadow root to listen on.
    const early = document.createElement('div') as unknown as FakeColorInput;
    expect(() => correctColorInput(early)).not.toThrow();

    const late = document.createElement('fake-color-input') as FakeColorInput;
    correctColorInput(late);
    document.body.appendChild(late);
    late.type('#f4f1ea');
    press(late.field, 'Escape');
    expect(late.closed).toBe(1);
    expect(late.value).toBe('#f4f1ea');
  });
});
