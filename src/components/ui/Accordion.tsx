'use client';

import { useId, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './Icon';

export interface AccordionItemProps {
  title: ReactNode;
  /** A line under the title, e.g. what the item covers. */
  sub?: ReactNode;
  /** Shown at the right of the header, e.g. a status chip. */
  aside?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * One section of an accordion: a header button that opens and closes the body below it. The parent
 * keeps which items are open, so it can open the next one when the buyer is done with this one.
 */
export function AccordionItem({ title, sub, aside, open, onToggle, children, className }: AccordionItemProps) {
  const id = useId();
  return (
    <section className={cx('rounded-lg border border-line', className)}>
      <h3 className="m-0">
        <button
          type="button"
          id={`${id}-header`}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-center gap-[10px] rounded-lg px-[14px] py-[12px] text-left hover:bg-surface-2"
        >
          <Icon
            name="back"
            size={16}
            className={cx('shrink-0 text-muted transition-transform', open ? '-rotate-90' : 'rotate-180')}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{title}</span>
            {sub ? <span className="block text-[13px] font-normal text-muted">{sub}</span> : null}
          </span>
          {aside}
        </button>
      </h3>
      {open ? (
        <div id={`${id}-body`} role="region" aria-labelledby={`${id}-header`} className="border-t border-line p-[14px]">
          {children}
        </div>
      ) : null}
    </section>
  );
}
