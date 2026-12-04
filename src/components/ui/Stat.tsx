import type { ComponentProps, ReactNode } from 'react';
import { cx } from '@/lib/cx';

export interface StatProps {
  value: ReactNode;
  label: ReactNode;
  /** Colours the value red (a non-zero exception count). */
  tone?: 'default' | 'bad';
  className?: string;
}

export function Stat({ value, label, tone = 'default', className }: StatProps) {
  return (
    <div className={cx('h-full rounded-xl border border-line bg-surface px-4 py-[14px]', className)}>
      <div className={cx('text-[24px] font-semibold tracking-[-.02em]', tone === 'bad' && 'text-bad')}>{value}</div>
      <div className="text-[13px] text-muted">{label}</div>
    </div>
  );
}

/** Lays stats out in as many 150px+ columns as fit. */
export function StatGrid({ className, ...rest }: ComponentProps<'div'>) {
  return (
    <div className={cx('mb-[18px] grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3', className)} {...rest} />
  );
}
