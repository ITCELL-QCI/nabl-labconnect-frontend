import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

/** Wide column and narrow column side by side; stacked below 980px (the prototype's `.grid2`). */
export function TwoColumn({ className, ...rest }: ComponentProps<'div'>) {
  return (
    <div
      className={cx(
        'grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-4 max-[980px]:grid-cols-[minmax(0,1fr)] [&>[data-panel]]:mt-0!',
        className,
      )}
      {...rest}
    />
  );
}

/** Items in a wrapping row with the prototype's 10px gap (its `.row`). */
export function Row({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx('flex flex-wrap items-center gap-[10px]', className)} {...rest} />;
}
