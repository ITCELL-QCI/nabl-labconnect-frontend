import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { formatDateTime, type DateInput } from '@/lib/format';

export interface TimelineEvent {
  /** Stable key; the event id once events come from the API. */
  id: string;
  text: ReactNode;
  at: DateInput;
  actor: string;
}

export interface TimelineProps {
  /** Events in the order to show them (newest first on the booking page). */
  events: readonly TimelineEvent[];
  /** 13px text, for narrow places. */
  small?: boolean;
  className?: string;
}

/** Activity list with a dot and connecting line per event. */
export function Timeline({ events, small, className }: TimelineProps) {
  return (
    <ul className={cx('m-0 list-none p-0', className)}>
      {events.map((event) => (
        <li
          key={event.id}
          className={cx(
            'relative pb-[14px] pl-[22px] text-[14px]',
            "before:absolute before:top-[7px] before:left-[5px] before:h-2 before:w-2 before:rounded-full before:bg-accent before:content-['']",
            "after:absolute after:top-[18px] after:bottom-0 after:left-2 after:w-[2px] after:bg-line after:content-[''] last:after:hidden",
          )}
        >
          <div className={cx(small && 'text-[13px]')}>{event.text}</div>
          <div className="text-[12px] text-muted">
            {formatDateTime(event.at)} · {event.actor}
          </div>
        </li>
      ))}
    </ul>
  );
}
