import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export interface FilterChipProps extends ComponentProps<'button'> {
  /** Selected state. */
  on?: boolean;
}

/** A pill toggle used for list filters, sort order and search suggestions. */
export function FilterChip({ on, className, type = 'button', ...rest }: FilterChipProps) {
  return (
    <button
      type={type}
      aria-pressed={on === undefined ? undefined : on}
      className={cx(
        'rounded-full border px-[13px] py-[5px] text-[13px]',
        on ? 'border-ink bg-ink text-surface' : 'border-line bg-surface text-muted',
        className,
      )}
      {...rest}
    />
  );
}

/** The wrapping row that holds filter chips. */
export function FilterRow({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx('mb-[14px] flex flex-wrap gap-2', className)} {...rest} />;
}
