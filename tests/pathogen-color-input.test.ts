// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { FakeColorInput, press } from './fake-color-input.js';

// The wrapper <pathogen-color-input> over a stand-in for the package's
// <color-input> (tests/fake-color-input.ts): what the wrapper does with a
// value, so that the picker's sliders show it and no change is invented.

let made: (attrs: Record<string, string>) => HTMLElement & { value: string };
let inner: (host: HTMLElement) => FakeColorInput;

beforeAll(async () => {
  // Registered before the wrapper is, as the vendor script is on the site.
  customElements.define('color-input', FakeColorInput);
  await import('../playground/components/shared/pathogen-color-input.js');
  made = (attrs) => {
    const host = document.createElement('pathogen-color-input') as HTMLElement & { value: string };
    for (const [name, value] of Object.entries(attrs)) host.setAttribute(name, value);
    document.body.appendChild(host);
    return host;
  };
  inner = (host) => host.shadowRoot!.querySelector('color-input') as FakeColorInput;
});

let host: HTMLElement & { value: string };
let heard: string[];

beforeEach(() => {
  document.body.innerHTML = '';
  host = made({ value: '#cc3311', compact: '' });
  heard = [];
  host.addEventListener('color-change', (e) => heard.push((e as CustomEvent<{ value: string }>).detail.value));
});

describe('<pathogen-color-input> and its picker’s sliders', () => {
  it('as made, the sliders show the value it was given, and the value is as given', () => {
    expect(inner(host).slidersShow).toBe('#cc3311');
    // Not the #cc3312 the picker's own re-read would leave.
    expect(host.value).toBe('#cc3311');
  });

  it('a value given before it joins the page arrives the same way', () => {
    const early = document.createElement('pathogen-color-input') as HTMLElement & { value: string };
    early.value = '#336691';
    document.body.appendChild(early);
    expect(inner(early).slidersShow).toBe('#336691');
    expect(early.value).toBe('#336691');
  });

  it('a new value rebuilds the sliders and is announced once, as given', () => {
    const before = inner(host).rebuilds;
    host.value = '#336691';
    expect(inner(host).slidersShow).toBe('#336691');
    expect(inner(host).rebuilds).toBe(before + 1);
    expect(host.value).toBe('#336691');
    expect(host.getAttribute('value')).toBe('#336691');
    expect(heard).toEqual(['#336691']);
  });

  it('the value it already has is no change: nothing is announced and the sliders aren’t rebuilt', () => {
    // The Canvas section sends each colour back as its owner stores it,
    // while a slider is being dragged.
    inner(host).type('#f4f1ea');
    expect(heard).toEqual(['#f4f1ea']);
    const before = inner(host).rebuilds;

    host.value = '#f4f1ea';

    expect(heard).toEqual(['#f4f1ea']);
    expect(inner(host).rebuilds).toBe(before);
    // The attribute still follows, for whoever reads it.
    expect(host.getAttribute('value')).toBe('#f4f1ea');
  });

  it('a new value attribute rebuilds the sliders, with no announcement', () => {
    const before = inner(host).rebuilds;
    host.setAttribute('value', '#336691');
    expect(inner(host).slidersShow).toBe('#336691');
    expect(inner(host).rebuilds).toBe(before + 1);
    expect(host.value).toBe('#336691');
    expect(heard).toEqual([]);
  });

  it('opening the picker announces nothing', () => {
    inner(host).show();
    expect(heard).toEqual([]);
    expect(host.value).toBe('#cc3311');
  });
});

describe('<pathogen-color-input> and Escape', () => {
  it('a colour typed in the picker’s field is announced, and Escape keeps it', () => {
    inner(host).show();
    inner(host).type('#f4f1ea');
    press(inner(host).field, 'Escape');
    expect(host.value).toBe('#f4f1ea');
    expect(heard).toEqual(['#f4f1ea']);
    expect(inner(host).closed).toBe(1);
    expect(inner(host).revertedByItsOwnEscape).toBe(0);
  });
});
