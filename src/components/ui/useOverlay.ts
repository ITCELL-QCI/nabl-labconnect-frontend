'use client';

import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0,
  );
}

let locks = 0;

/**
 * Behaviour shared by Modal and Drawer while open:
 * - moves focus inside (first field if there is one, else the dialog itself)
 * - keeps Tab and Shift+Tab inside the dialog
 * - closes on Escape
 * - stops the page behind from scrolling
 * - gives focus back to the element that had it when the dialog closes
 */
export function useOverlay(open: boolean, onClose: () => void, ref: RefObject<HTMLElement | null>) {
  // Kept in a ref so a new onClose function on every render does not restart the effect (and steal focus).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const firstField = dialog.querySelector<HTMLElement>('[data-autofocus], input:not([type="hidden"]), select, textarea');
    (firstField ?? dialog).focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable(dialog);
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);

    locks += 1;
    const root = document.documentElement;
    if (locks === 1) root.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      locks -= 1;
      if (locks === 0) root.style.overflow = '';
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open, ref]);
}

const noop = () => () => {};

/** False during server rendering and hydration, true afterwards. Lets portals render safely. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
