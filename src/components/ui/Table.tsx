import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

/**
 * A table that scrolls sideways on narrow screens. Use native <thead>, <tbody> and <tr> inside,
 * with <Th> and <Td> for cells.
 */
export function Table({ className, ...rest }: ComponentProps<'table'>) {
  return (
    // `relative` keeps absolutely positioned content (screen-reader-only labels) inside the scroll area.
    <div className="relative overflow-x-auto">
      <table
        className={cx('w-full border-collapse text-[14px] [&_tbody_tr:last-child_td]:border-b-0', className)}
        {...rest}
      />
    </div>
  );
}

interface CellProps {
  /** Right-aligned, for amounts and counts. */
  num?: boolean;
}

export function Th({ num, className, ...rest }: ComponentProps<'th'> & CellProps) {
  return (
    <th
      scope="col"
      className={cx(
        'border-b border-line px-3 py-[10px] text-[13px] font-medium whitespace-nowrap text-muted',
        num ? 'text-right' : 'text-left',
        className,
      )}
      {...rest}
    />
  );
}

export function Td({ num, className, ...rest }: ComponentProps<'td'> & CellProps) {
  return (
    <td className={cx('border-b border-line px-3 py-[11px] align-top', num && 'text-right', className)} {...rest} />
  );
}
