import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export interface PageHeaderProps {
  title: ReactNode;
  /** One or two muted sentences under the title. */
  sub?: ReactNode;
  /** Buttons, pushed to the right. */
  actions?: ReactNode;
  /** Chips or other content under the sub line. */
  children?: ReactNode;
  className?: string;
}

/** Page title block (the prototype's `.pagehead`). */
export function PageHeader({ title, sub, actions, children, className }: PageHeaderProps) {
  return (
    <div className={cx('mb-5 flex flex-wrap items-end gap-x-5 gap-y-3', className)}>
      <div>
        <h1>{title}</h1>
        {sub ? <p className="mt-1 max-w-[62ch] text-muted">{sub}</p> : null}
        {children}
      </div>
      {actions ? <div className="ml-auto flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
