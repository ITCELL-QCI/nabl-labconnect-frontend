import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export type NextActionTone = 'action' | 'bad' | 'calm';

const TONE: Record<NextActionTone, string> = {
  /** The viewer has something to do. */
  action: 'border-accent bg-accent-soft',
  /** Something went wrong or the booking ended early. */
  bad: 'border-bad bg-bad-soft',
  /** Nothing to do; waiting on someone else. */
  calm: 'border-line bg-surface',
};

export interface NextActionBoxProps {
  title: ReactNode;
  /** One or two sentences of explanation. */
  children?: ReactNode;
  /** Buttons, primary first. */
  actions?: ReactNode;
  tone?: NextActionTone;
  className?: string;
}

/** The box under the progress track that says what happens next and offers the buttons for it. */
export function NextActionBox({ title, children, actions, tone = 'action', className }: NextActionBoxProps) {
  return (
    <section className={cx('my-[18px] rounded-xl border px-[18px] py-4 motion-safe:animate-rise', TONE[tone], className)}>
      <h3 className="mb-1">{title}</h3>
      {children ? <div className="text-[13px]">{children}</div> : null}
      {actions ? <div className="mt-3 flex flex-wrap items-center gap-[10px]">{actions}</div> : null}
    </section>
  );
}
