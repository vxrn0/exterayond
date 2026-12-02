import {render} from 'solid-js/web';
import RangeSelector from '@components/rangeSelectorTsx';

function dispatchMouse(target: EventTarget, type: string, x: number, y = 10) {
  const event = new MouseEvent(type, {bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y});
  Object.defineProperty(event, 'pageX', {value: x});
  Object.defineProperty(event, 'pageY', {value: y});
  target.dispatchEvent(event);
}

describe('RangeSelector (TSX) smooth dragging and M3 progress variable', () => {
  let dispose: () => void;

  afterEach(() => {
    dispose?.();
    document.body.replaceChildren();
  });

  it('tracks pointer continuously during drag, syncs --oe-slider-progress, ignores native input mid-drag, and snaps on release', () => {
    const onScrub = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);

    dispose = render(() => (
      <RangeSelector min={0} max={10} step={2} value={4} onScrub={onScrub} />
    ), host);

    const container = host.querySelector<HTMLElement>('.progress-line')!;
    const filled = host.querySelector<HTMLElement>('.progress-line__filled')!;
    const input = host.querySelector<HTMLInputElement>('.progress-line__seek')!;

    expect(container.style.getPropertyValue('--oe-slider-progress')).toBe('40%');
    expect(filled.style.width).toBe('40%');

    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 20,
      width: 100,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({})
    });

    // Drag to 47% (between step 4 and step 6 -> snaps value to 4, visual stays smooth at 47%)
    dispatchMouse(container, 'mousedown', 47);
    expect(container.style.getPropertyValue('--oe-slider-progress')).toBe('47%');
    expect(filled.style.width).toBe('47%');
    expect(onScrub).not.toHaveBeenCalled();

    // Native <input> firing during drag must not fight grab math
    input.value = '10';
    input.dispatchEvent(new Event('input', {bubbles: true}));
    expect(onScrub).not.toHaveBeenCalled();
    expect(filled.style.width).toBe('47%');

    // Drag to 53% -> crosses midpoint to step 6; visual stays smooth at 53%
    dispatchMouse(document, 'mousemove', 53);
    expect(container.style.getPropertyValue('--oe-slider-progress')).toBe('53%');
    expect(filled.style.width).toBe('53%');
    expect(onScrub).toHaveBeenCalledTimes(1);
    expect(onScrub).toHaveBeenLastCalledWith(6);

    // Moving 1px further within the same step does not spam onScrub
    dispatchMouse(document, 'mousemove', 54);
    expect(filled.style.width).toBe('54%');
    expect(onScrub).toHaveBeenCalledTimes(1);

    // Releasing snaps the visual bar to the final stepped value (6 -> 60%)
    dispatchMouse(document, 'mouseup', 54);
    expect(container.style.getPropertyValue('--oe-slider-progress')).toBe('60%');
    expect(filled.style.width).toBe('60%');
  });
});
