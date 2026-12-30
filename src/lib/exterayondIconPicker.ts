import Icons from '@/icons';

/**
 * Interactive on-screen icon picker (`ICONS-11`).
 *
 * Highlights every `.tgico[data-oe-icon]` under the pointer, intercepts the
 * next click in the capture phase, reports the verified `Icon` name, and
 * tears down cleanly on selection or `Escape`.
 */

const BANNER_CLASS = 'oe-icon-picker-banner';
const HIGHLIGHT_CLASS = 'oe-icon-picker-highlight';
const BODY_CLASS = 'oe-icon-picker-active';

let activeCleanup: (() => void) | null = null;

const isVerifiedIcon = (name: string | undefined): name is Icon =>
  !!name && Object.prototype.hasOwnProperty.call(Icons, name);

export const stopIconPickerMode = (): void => {
  if(activeCleanup) {
    const cleanup = activeCleanup;
    activeCleanup = null;
    cleanup();
  }
};

export const isIconPickerActive = (): boolean => activeCleanup !== null;

export const startIconPickerMode = (onPicked: (icon: Icon) => void): (() => void) => {
  stopIconPickerMode();
  if(typeof document === 'undefined') {
    return () => {};
  }

  const banner = document.createElement('div');
  banner.className = BANNER_CLASS;
  banner.setAttribute('role', 'status');
  banner.textContent = 'Click any icon to replace it • Press Esc to cancel';
  document.body?.append(banner);
  document.body?.classList.add(BODY_CLASS);

  let highlightedEl: HTMLElement | null = null;

  const clearHighlight = () => {
    if(highlightedEl) {
      highlightedEl.classList.remove(HIGHLIGHT_CLASS);
      highlightedEl = null;
    }
  };

  const findIconTarget = (eventTarget: EventTarget | null): HTMLElement | null => {
    if(!(eventTarget instanceof Element)) return null;
    if(banner.contains(eventTarget)) return null;
    const direct = eventTarget.closest('.tgico[data-oe-icon]');
    if(direct instanceof HTMLElement && isVerifiedIcon(direct.dataset.oeIcon)) {
      return direct;
    }
    // Check inside clicked button/row wrapper if the pointer landed on padding
    const wrapper = eventTarget.closest('button, a, .row, .btn-icon, .btn-menu-item');
    if(wrapper) {
      const nested = wrapper.querySelector('.tgico[data-oe-icon]');
      if(nested instanceof HTMLElement && isVerifiedIcon(nested.dataset.oeIcon)) {
        return nested;
      }
    }
    return null;
  };

  const onPointerMove = (e: PointerEvent) => {
    const target = findIconTarget(e.target);
    if(target === highlightedEl) return;
    clearHighlight();
    if(target) {
      highlightedEl = target;
      highlightedEl.classList.add(HIGHLIGHT_CLASS);
    }
  };

  const onClick = (e: MouseEvent) => {
    const target = findIconTarget(e.target);
    if(!target) {
      if(banner.contains(e.target as Node)) {
        e.preventDefault();
        e.stopPropagation();
        stopIconPickerMode();
      }
      return;
    }
    const iconName = target.dataset.oeIcon;
    if(!isVerifiedIcon(iconName)) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    stopIconPickerMode();
    onPicked(iconName);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if(e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      stopIconPickerMode();
    }
  };

  document.addEventListener('pointermove', onPointerMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);

  const cleanup = () => {
    clearHighlight();
    document.removeEventListener('pointermove', onPointerMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
    banner.remove();
    document.body?.classList.remove(BODY_CLASS);
    if(activeCleanup === cleanup) {
      activeCleanup = null;
    }
  };

  activeCleanup = cleanup;
  return cleanup;
};
