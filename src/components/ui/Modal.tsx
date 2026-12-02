'use client';

import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/cx';
import { IconButton } from './IconButton';
import { useIsClient, useOverlay } from './useOverlay';

export interface ModalProps {
  open: boolean;
  /** Called on Escape, on a click outside, and by the close button. */
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** Buttons, right-aligned. */
  footer?: ReactNode;
  /** 820px instead of 600px. */
  wide?: boolean;
  /**
   * Wraps header, body and footer in a <form>, so a footer button with type="submit" submits the body's fields.
   */
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
}

/** Centred dialog; a bottom sheet on phones. */
export function Modal({ open, onClose, title, children, footer, wide, onSubmit }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const isClient = useIsClient();
  useOverlay(open, onClose, ref);
  if (!open || !isClient) return null;

  const inner = (
    <>
      <div className="flex items-center gap-[10px] border-b border-line px-[18px] py-4">
        <h2 id={titleId} className="flex-1">
          {title}
        </h2>
        <IconButton icon="x" label="Close" onClick={onClose} />
      </div>
      <div className="overflow-auto p-[18px]">{children}</div>
      {footer ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-[18px] py-[14px]">{footer}</div>
      ) : null}
    </>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 max-[600px]:items-end max-[600px]:p-0"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'flex max-h-[calc(100%-32px)] w-full flex-col rounded-[14px] border border-line bg-surface outline-none',
          'max-[600px]:max-h-[92%] max-[600px]:max-w-none max-[600px]:rounded-b-none max-[600px]:rounded-t-2xl max-[600px]:pb-[env(safe-area-inset-bottom,0px)]',
          wide ? 'max-w-[820px]' : 'max-w-[600px]',
        )}
      >
        {onSubmit ? (
          <form onSubmit={onSubmit} noValidate className="contents">
            {inner}
          </form>
        ) : (
          inner
        )}
      </div>
    </div>,
    document.body,
  );
}
