// Two corrections to <color-input> (hdr-color-input 0.4.4), made from outside
// the element, for every picker the playground shows: the wrapper
// <pathogen-color-input> and the editor's colour chips (cm-color-picker.ts).
//
// 1. Its sliders don't follow its value. The channel sliders and the 2D area
//    are built once, when the element joins the page, and after that only
//    its own controls move them. A value that arrives any other way (the
//    `value` attribute or property) leaves them where they were: at the
//    defaults L 75, C 75, H 180 when the value came after the element was
//    connected. The first touch of a slider then replaced the colour with
//    `oklch(76% 75% 180)`. The element rebuilds its controls from its value
//    when its colour space is set, so `syncColorInputControls` sets the space
//    it already has, then puts back the value's text, which that rewrites
//    (`#cc3311` came back as `#cc3312`, `rgb(51 102 153)` as percentages).
//    The package's main branch has this fix (`#syncPanel`), not yet released:
//    when a release has it, this half can go.
//
// 2. Escape in its text field takes back a colour that is already in use.
//    The field applies a colour as it is typed (a `change` for each one that
//    parses), and Escape there puts back the colour from before the typing
//    and leaves the picker open: the package's design. In the playground a
//    typed colour is on the canvas and saved by then, so Escape now keeps it
//    and shuts the picker, as Escape does anywhere else in it.
//
// The record, with what was seen and how: project-docs/export-and-picker-fixes/.

/** The parts of <color-input> these corrections use. */
export interface ColorInputLike extends HTMLElement {
  value: string;
  colorspace: string;
  close(): void;
}

/** Elements whose `change` events are our own re-read of the value, not a change. */
const rereading = new WeakSet<HTMLElement>();
const corrected = new WeakSet<HTMLElement>();
/** Pickers that said `open` and haven't said `close`: for a page that can't be asked (see pickerIsOpen). */
const saidOpen = new WeakSet<HTMLElement>();

/**
 * Make the picker's sliders and area show its value. Sends no `change`: the
 * value is the same before and after.
 */
export function syncColorInputControls(el: ColorInputLike): void {
  // Before the element has built its panel there is nothing to rebuild, and
  // it will build from its value when it does.
  if (!el.shadowRoot?.querySelector('.controls')) return;
  const value = el.value;
  if (!value) return;
  rereading.add(el);
  try {
    el.colorspace = el.colorspace;
    if (el.value !== value) el.value = value;
  } finally {
    rereading.delete(el);
  }
}

/** Is this picker's panel showing? */
function pickerIsOpen(el: HTMLElement): boolean {
  const panel = el.shadowRoot?.querySelector<HTMLElement>('.panel');
  if (!panel) return false;
  // A page with no popovers (the tests' jsdom) can't be asked: go by what the picker said.
  if (typeof panel.showPopover !== 'function') return saidOpen.has(el);
  try {
    return panel.matches(':popover-open');
  } catch {
    return saidOpen.has(el);
  }
}

/** The picker's text field, if that is where a key was pressed. */
function fieldOf(event: Event): HTMLInputElement | null {
  const origin = event.composedPath()[0];
  return origin instanceof HTMLInputElement && origin.classList.contains('info') ? origin : null;
}

/** Shut the picker, keeping the colour it has. The key goes no further. */
function keepAndShut(el: ColorInputLike, event: KeyboardEvent): void {
  event.stopPropagation();
  event.preventDefault();
  const field = fieldOf(event);
  if (field) {
    // Text that isn't a colour was never applied: the field goes back to the
    // colour in use, and the element's own `input` handler clears its
    // "not a colour" mark. That handler sends a `change` for the same value.
    if (field.value !== el.value) {
      field.value = el.value;
      rereading.add(el);
      try {
        field.dispatchEvent(new Event('input', { bubbles: true }));
      } finally {
        rereading.delete(el);
      }
    }
    field.blur();
  }
  el.close();
  el.shadowRoot?.querySelector<HTMLElement>('.trigger')?.focus();
}

/** Escape, and not the one that ends an input method's composition. */
function isEscape(event: KeyboardEvent): boolean {
  return event.key === 'Escape' && !event.isComposing;
}

/**
 * For an owner that shuts itself on Escape from a listener of its own (the
 * Export dialog, the text-layer popups, both on `document` in the capture
 * phase, so ahead of the picker): when the key was pressed in a picker that
 * is open, the picker shuts, keeping its colour, and this answers true. The
 * owner then leaves the key alone, and stays open.
 */
export function takeEscapeForPicker(event: KeyboardEvent): boolean {
  if (!isEscape(event)) return false;
  const picker = event
    .composedPath()
    .find((node): node is ColorInputLike => node instanceof HTMLElement && corrected.has(node) && pickerIsOpen(node));
  if (!picker) return false;
  keepAndShut(picker, event);
  return true;
}

/**
 * Apply both corrections to one <color-input>. Call it before any `change`
 * listener is added, so the re-read's events never reach one. A second call
 * for the same element does nothing.
 */
export function correctColorInput(el: ColorInputLike): void {
  // Not yet a <color-input> (its script hasn't run): nothing to listen on. Call again when it is.
  if (!el.shadowRoot || corrected.has(el)) return;
  corrected.add(el);

  el.addEventListener(
    'change',
    (e) => {
      if (rereading.has(el)) e.stopImmediatePropagation();
    },
    true,
  );

  // Whatever set the value while the picker was shut, it opens showing it.
  el.addEventListener('open', () => {
    saidOpen.add(el);
    syncColorInputControls(el);
  });
  el.addEventListener('close', () => saidOpen.delete(el));

  // Capture, on the shadow root: ahead of the field's own keydown listener,
  // which would put the old colour back. Escape anywhere else in the picker
  // is left to the picker, which shuts.
  el.shadowRoot.addEventListener(
    'keydown',
    (e) => {
      const event = e as KeyboardEvent;
      if (isEscape(event) && fieldOf(event)) keepAndShut(el, event);
    },
    true,
  );
}
