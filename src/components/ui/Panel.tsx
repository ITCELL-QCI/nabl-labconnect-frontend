import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

/** A bordered surface. Two panels in a row get the prototype's 16px gap automatically. */
export function Panel({ className, ...rest }: ComponentProps<'section'>) {
  return (
    <section
      data-panel=""
      className={cx('rounded-xl border border-line bg-surface [[data-panel]+&]:mt-4', className)}
      {...rest}
    />
  );
}

/** Panel title row: put an <h2> first, then chips or actions. */
export function PanelHeader({ className, ...rest }: ComponentProps<'div'>) {
  return (
    <div
      className={cx('flex flex-wrap items-center gap-[10px] border-b border-line px-[18px] py-[14px]', className)}
      {...rest}
    />
  );
}

export function PanelBody({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx('px-[18px] py-4', className)} {...rest} />;
}

/** Bottom row with a summary on the left and an action on the right. */
export function PanelFooter({ className, ...rest }: ComponentProps<'div'>) {
  return (
    <div
      className={cx(
        'flex flex-wrap items-center justify-between gap-[10px] border-t border-line px-[18px] py-[14px]',
        className,
      )}
      {...rest}
    />
  );
}
