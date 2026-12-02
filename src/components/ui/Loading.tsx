import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Button } from './Button';

/** Placeholder while a page or panel waits for its data. */
export function Loading({ children = 'Loading…', className }: { children?: ReactNode; className?: string }) {
  return (
    <div role="status" className={cx('px-5 py-9 text-center text-[14px] text-muted', className)}>
      {children}
    </div>
  );
}

export interface ErrorStateProps {
  /** What could not be done, e.g. "Could not load your tests". */
  title?: ReactNode;
  /** The reason, usually the API's message. */
  children?: ReactNode;
  /** Shows a "Try again" button. */
  onRetry?: () => void;
  className?: string;
}

/** Shown in place of content that failed to load. */
export function ErrorState({ title = 'Something went wrong', children, onRetry, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cx('px-5 py-9 text-center text-muted', className)}>
      <b className="mb-1 block font-semibold text-bad">{title}</b>
      {children}
      {onRetry ? (
        <div className="mt-3 flex justify-center">
          <Button size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}
