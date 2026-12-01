import {afterEach, describe, expect, it, vi} from 'vitest';

const resizeMock = vi.hoisted(() => {
  const callbacks = new Map<Element, Array<(entry: ResizeObserverEntry) => void>>();
  return {
    callbacks,
    observeResize: vi.fn((el: Element, cb: (entry: ResizeObserverEntry) => void) => {
      const list = callbacks.get(el) ?? [];
      list.push(cb);
      callbacks.set(el, list);
      return () => {
        const idx = list.indexOf(cb);
        if(idx >= 0) list.splice(idx, 1);
      };
    })
  };
});

vi.mock('@components/resizeObserver', () => ({
  observeResize: resizeMock.observeResize,
  unobserveResize: vi.fn()
}));

vi.mock('@components/inputField', () => ({
  InputState: {Neutral: 0, Error: 1, Valid: 2},
  default: class InputField {
    container = document.createElement('div');
    input = document.createElement('input');
    value = '';
    setState() {}
    setValueSilently(value: string) {
      this.value = value;
      this.input.value = value;
    }
  }
}));

import ColorPicker from '@components/colorPicker';
import {
  applyCurrentPalette,
  resolvePaletteTintSource,
  tintPaletteSurface,
  THEME_PALETTE_SURFACES
} from '@stores/exterayondThemePalette';
import {setExterayondSetting, resetExterayondSettings} from '@stores/exterayondSettings';

describe('Accent Color ColorPicker & palette tinting', () => {
  afterEach(() => {
    document.documentElement.classList.remove('night');
    resetExterayondSettings();
    resizeMock.callbacks.clear();
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('setColor positions boxDragger in percentages without NaN when mounted at 0x0', () => {
    const picker = new ColorPicker();
    document.body.append(picker.container);
    const box = picker.container.querySelector('.color-picker-box') as SVGSVGElement;
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
      toJSON: () => ({})
    } as DOMRect);

    const dragger = picker.container.querySelector('.color-picker-box-dragger') as SVGSVGElement;
    for(const hex of ['#ff0000', '#8774e1', '#000000', '#ffffff', '#123456']) {
      picker.setColor(hex);
      const x = dragger.getAttribute('x') ?? '';
      const y = dragger.getAttribute('y') ?? '';
      expect(x).not.toContain('NaN');
      expect(y).not.toContain('NaN');
      expect(x).toMatch(/%$/);
      expect(y).toMatch(/%$/);
    }
  });

  it('adjustSize ignores 0-width resize entries so hidden details do not squash SVG to 0x0', () => {
    const picker = new ColorPicker();
    document.body.append(picker.container);
    const box = picker.container.querySelector('.color-picker-box') as SVGSVGElement;
    const adjustSpy = vi.spyOn(picker, 'adjustSize');

    const dispose = picker.attachAutoResize();
    const list = resizeMock.callbacks.get(picker.container) ?? [];
    expect(list.length).toBe(1);

    list[0]({contentRect: {width: 0, height: 0}} as ResizeObserverEntry);
    expect(adjustSpy).not.toHaveBeenCalled();
    expect(box.style.width).toBe('380px');

    list[0]({contentRect: {width: 300, height: 200}} as ResizeObserverEntry);
    expect(adjustSpy).toHaveBeenCalledTimes(1);
    expect(box.style.width).toBe('300px');
    dispose();
  });

  it('resolvePaletteTintSource masks signed negative MTProto accent ints to 24-bit RGB hex', () => {
    // -1 in 32-bit signed int -> 0xffffff
    expect(resolvePaletteTintSource(undefined, -1, undefined, true)).toBe('#ffffff');
    // -7900000 -> 0xff8774a0 -> 0x8774a0
    expect(resolvePaletteTintSource(undefined, -7900000, undefined, true)).toBe('#8774a0');
  });

  it('applyCurrentPalette accepts an overrideTintHex for live accent drag previews', () => {
    document.documentElement.classList.add('night');
    setExterayondSetting('OEAppearanceThemePalette', true);

    applyCurrentPalette('#ff3300');
    expect(document.documentElement.style.getPropertyValue('--surface-color')).toBe(
      tintPaletteSurface(THEME_PALETTE_SURFACES['surface-color'], '#ff3300')
    );

    applyCurrentPalette('#0066ff');
    expect(document.documentElement.style.getPropertyValue('--surface-color')).toBe(
      tintPaletteSurface(THEME_PALETTE_SURFACES['surface-color'], '#0066ff')
    );
  });
});
