import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export interface EmptyStateProps {
  title: ReactNode;
  /** One sentence saying what will appear here, or what to try. */
  children?: ReactNode;
  /** A button or link under the text. */
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cx('px-5 py-9 text-center text-muted', className)}>
      <b className="mb-1 block font-semibold text-ink">{title}</b>
      {children}
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}
