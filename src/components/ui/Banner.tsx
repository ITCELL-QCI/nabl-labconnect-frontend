import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export type BannerTone = 'info' | 'warn' | 'bad' | 'good';

const TONE: Record<BannerTone, string> = {
  info: 'bg-info-soft text-info',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  good: 'bg-good-soft text-good',
};

export interface BannerProps {
  tone?: BannerTone;
  /** Bold lead-in, followed by the children on the same line. */
  title?: ReactNode;
  children?: ReactNode;
  /** Drops the 16px bottom margin (when the banner is the last thing in a panel). */
  flush?: boolean;
  className?: string;
}

export function Banner({ tone = 'info', title, children, flush, className }: BannerProps) {
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      className={cx('rounded-[10px] px-[14px] py-3 text-[14px]', TONE[tone], !flush && 'mb-4', className)}
    >
      {title ? <b>{title}</b> : null}
      {title && children ? ' ' : null}
      {children}
    </div>
  );
}
