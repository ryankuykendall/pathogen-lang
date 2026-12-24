import type { ColorInputLike } from '../playground/utils/color-input-fixes.js';

/**
 * A stand-in for <color-input> (hdr-color-input 0.4.4) that behaves as the
 * real one was seen to, on the dev site, in the ways the playground's
 * corrections depend on (project-docs/export-and-picker-fixes/):
 *
 * - its sliders are built from the value only when its colour space is set;
 * - setting the colour space rewrites the value's text and sends `change`;
 * - setting the value, by property or attribute, leaves the sliders alone,
 *   and by property sends `change`;
 * - its field applies each colour as it is typed, and Escape there puts back
 *   the colour from before the typing and stops the event;
 * - it says `open` and `close` as its panel shows and hides.
 *
 * jsdom has no popovers, so "open" is what the element last said.
 */
export class FakeColorInput extends HTMLElement implements ColorInputLike {
  static get observedAttributes(): string[] {
    return ['value', 'colorspace'];
  }

  #value = '#f5f5f5';
  #space = 'hex';
  #editStart: string | null = null;
  /** The value the sliders were last built from. */
  slidersShow = '(defaults)';
  /** How many times the sliders were built again. */
  rebuilds = 0;
  closed = 0;
  revertedByItsOwnEscape = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <button class="trigger"></button>
      <div class="panel">
        <div class="controls"><input type="range" class="ch-l"></div>
        <input class="info" type="text">
      </div>`;
    const info = this.field;
    info.addEventListener('focus', () => {
      this.#editStart = this.#value;
    });
    info.addEventListener('input', () => {
      const valid = /^#[0-9a-f]{6}$/.test(info.value);
      info.classList.toggle('invalid', !valid);
      if (!valid) return;
      this.#value = info.value;
      this.#emit();
    });
    info.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.#editStart === null || this.#editStart === this.#value) return;
      e.stopPropagation();
      this.revertedByItsOwnEscape += 1;
      this.#value = this.#editStart;
      info.value = this.#value;
      this.#emit();
    });
  }

  get field(): HTMLInputElement {
    return this.shadowRoot!.querySelector('.info') as HTMLInputElement;
  }

  get slider(): HTMLInputElement {
    return this.shadowRoot!.querySelector('.ch-l') as HTMLInputElement;
  }

  #emit(): void {
    this.dispatchEvent(new CustomEvent('change', { detail: { value: this.#value }, bubbles: true }));
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    if (value === null) return;
    if (name === 'value') {
      this.#value = value;
      this.field.value = value;
    } else if (name === 'colorspace') {
      this.#space = value;
    }
  }

  get value(): string {
    return this.#value;
  }

  set value(v: string) {
    this.#value = v;
    this.field.value = v;
    this.#emit();
  }

  get colorspace(): string {
    return this.#space;
  }

  set colorspace(space: string) {
    this.#space = space;
    this.slidersShow = this.#value;
    this.rebuilds += 1;
    // The real element writes the value again from its sliders' whole numbers.
    this.#value = this.#value.replace(/1$/, '2');
    this.field.value = this.#value;
    this.#emit();
  }

  /** The panel shows (the real element's `show()`, or a click on its button). */
  show(): void {
    this.dispatchEvent(new CustomEvent('open', { bubbles: true }));
  }

  close(): void {
    this.closed += 1;
    this.dispatchEvent(new CustomEvent('close', { bubbles: true }));
  }

  focus(): void {
    (this.shadowRoot!.querySelector('.trigger') as HTMLElement).focus();
  }

  /** Type into the field, as a reader does: the caret goes in, then the text. */
  type(text: string): void {
    this.field.focus();
    this.field.value = text;
    this.field.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

/** A keydown as a key press sends it: it bubbles and crosses shadow roots. */
export function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}
