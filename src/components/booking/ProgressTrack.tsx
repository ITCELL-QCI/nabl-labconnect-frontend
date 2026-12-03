import type { BookingStatus } from '@/contract';
import { cx } from '@/lib/cx';
import { formatDate, type DateInput } from '@/lib/format';
import { BOOKING_STATUS_META, LAST_STAGE, STAGES, isExitStatus, stageOf } from './status';

type StageState = 'done' | 'current' | 'exit' | 'todo';

function stageStates(status: BookingStatus, exitedFrom: BookingStatus | null | undefined, step?: number): StageState[] {
  const current = step ?? stageOf(status, exitedFrom);
  const exit = isExitStatus(status);
  return STAGES.map((_, index) => {
    if (exit) return index < current ? 'done' : index === current ? 'exit' : 'todo';
    if (status === 'RELEASED' || status === 'CLOSED') return index < LAST_STAGE ? 'done' : 'current';
    return index < current ? 'done' : index === current ? 'current' : 'todo';
  });
}

export interface ProgressTrackProps {
  status: BookingStatus;
  /** For an exit status: the status the booking held just before it ended. */
  exitedFrom?: BookingStatus | null;
  /** The stage index the API sent (`progress.step`). Wins over `exitedFrom`. */
  step?: number;
  /** When each stage was reached, in STAGES order. Shown under completed stages. */
  times?: readonly DateInput[];
  className?: string;
}

/** The seven-stage rail on the booking page. */
export function ProgressTrack({ status, exitedFrom, step, times = [], className }: ProgressTrackProps) {
  const states = stageStates(status, exitedFrom, step);
  return (
    <ol aria-label="Booking progress" className={cx('m-0 mt-[6px] mb-[2px] grid list-none grid-cols-7 p-0', className)}>
      {STAGES.map((stage, index) => {
        const state = states[index];
        const reached = state === 'done' || state === 'current';
        const emphasised = state === 'current' || state === 'exit';
        const under =
          state === 'exit' ? BOOKING_STATUS_META[status].label : state === 'done' && times[index] ? formatDate(times[index]) : '';
        return (
          <li
            key={stage}
            aria-current={state === 'current' ? 'step' : undefined}
            className={cx(
              'relative min-w-0 pt-[26px] text-center text-[12.5px]',
              "before:absolute before:top-[10px] before:-left-1/2 before:h-[3px] before:w-full before:content-[''] first:before:hidden",
              reached ? 'before:bg-accent' : 'before:bg-line',
              state === 'current' && 'font-semibold text-ink',
              state === 'exit' && 'font-semibold text-bad',
              !emphasised && 'text-muted',
            )}
          >
            <span
              className={cx(
                'absolute top-[3px] left-1/2 z-[1] h-[17px] w-[17px] -translate-x-1/2 rounded-full border-[3px]',
                state === 'done' && 'border-accent bg-accent',
                state === 'current' && 'border-accent bg-surface shadow-[0_0_0_5px_var(--accent-soft)]',
                state === 'exit' && 'border-bad bg-bad',
                state === 'todo' && 'border-line bg-surface',
              )}
            />
            <span className={cx('max-[560px]:whitespace-nowrap', !emphasised && 'max-[560px]:invisible')}>
              {stage}
              {state === 'done' ? <span className="sr-only"> (done)</span> : null}
            </span>
            <span
              className={cx(
                'block truncate text-[11px] font-normal text-muted',
                !emphasised && 'max-[560px]:invisible',
              )}
            >
              {under}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export interface MiniTrackProps {
  status: BookingStatus;
  exitedFrom?: BookingStatus | null;
  /** The stage index the API sent (`progress.step`). Wins over `exitedFrom`. */
  step?: number;
  className?: string;
}

/** Seven small bars for list rows. Decorative: the status chip next to it carries the meaning. */
export function MiniTrack({ status, exitedFrom, step, className }: MiniTrackProps) {
  const current = step ?? stageOf(status, exitedFrom);
  const exit = isExitStatus(status);
  const complete = status === 'RELEASED' || status === 'CLOSED' || status === 'DISPUTED';
  return (
    <span aria-hidden="true" className={cx('flex w-[112px] gap-[3px]', className)}>
      {STAGES.map((stage, index) => (
        <i
          key={stage}
          className={cx(
            'h-[5px] flex-1 rounded-[3px]',
            exit && index === current
              ? 'bg-bad'
              : index < current || (index === current && !exit) || complete
                ? 'bg-accent'
                : 'bg-line',
          )}
        />
      ))}
    </span>
  );
}
