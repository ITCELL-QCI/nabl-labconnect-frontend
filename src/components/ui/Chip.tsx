import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export type ChipTone = 'neutral' | 'info' | 'warn' | 'good' | 'bad' | 'gold' | 'accent';

const TONE: Record<ChipTone, string> = {
  neutral: 'bg-surface-2 text-muted border-line',
  info: 'bg-info-soft text-info border-transparent',
  warn: 'bg-warn-soft text-warn border-transparent',
  good: 'bg-good-soft text-good border-transparent',
  bad: 'bg-bad-soft text-bad border-transparent',
  gold: 'bg-gold-soft text-gold border-transparent',
  accent: 'bg-accent-soft text-accent border-transparent',
};

export interface ChipProps extends ComponentProps<'span'> {
  tone?: ChipTone;
}

export function Chip({ tone = 'neutral', className, ...rest }: ChipProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-[5px] rounded-full border px-[10px] py-[2px] text-[12.5px] font-medium whitespace-nowrap',
        TONE[tone],
        className,
      )}
      {...rest}
    />
  );
}
