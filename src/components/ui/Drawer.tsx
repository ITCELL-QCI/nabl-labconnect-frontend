'use client';

import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './IconButton';
import { useIsClient, useOverlay } from './useOverlay';

export interface DrawerProps {
  open: boolean;
  /** Called on Escape, on a click on the scrim, and by the close button. */
  onClose: () => void;
  title: ReactNode;
  /** Sections; they are spaced 22px apart as in the prototype. */
  children: ReactNode;
}

/** Panel that slides over the right edge of the page. */
export function Drawer({ open, onClose, title, children }: DrawerProps) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const isClient = useIsClient();
  useOverlay(open, onClose, ref);
  if (!open || !isClient) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-scrim" onMouseDown={onClose} />
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed top-0 right-0 bottom-0 z-[60] flex w-[min(380px,100%)] flex-col border-l border-line bg-surface pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] outline-none"
      >
        <div className="flex items-center gap-[10px] border-b border-line px-[18px] py-4">
          <h2 id={titleId} className="flex-1">
            {title}
          </h2>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        <div className="flex flex-col gap-[22px] overflow-auto px-[18px] py-4">{children}</div>
      </aside>
    </>,
    document.body,
  );
}
