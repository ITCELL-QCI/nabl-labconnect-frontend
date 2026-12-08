'use client';

import { useId, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { useFieldControl, useFieldLabelId } from './Field';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Radio group name; generated when omitted. */
  name?: string;
  /** Accessible name when the control is not inside a <Field>. */
  'aria-label'?: string;
  className?: string;
}

/** A row of joined radio buttons (the prototype's `.seg`). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  name,
  className,
  ...rest
}: SegmentedControlProps<T>) {
  const generated = useId();
  const field = useFieldControl({});
  const labelId = useFieldLabelId();
  return (
    // Inside a <Field> its label names the group; each radio is named by its own text only.
    <div
      role="radiogroup"
      aria-label={rest['aria-label']}
      aria-labelledby={rest['aria-label'] ? undefined : labelId}
      aria-describedby={field['aria-describedby']}
      className={cx('flex overflow-hidden rounded-[9px] border border-line', className)}
    >
      {options.map((option) => (
        <label key={option.value} className="relative flex flex-1">
          <input
            type="radio"
            className="peer pointer-events-none absolute opacity-0"
            name={name ?? generated}
            value={option.value}
            checked={option.value === value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span className="flex-1 cursor-pointer px-[10px] py-[9px] text-center text-[14px] font-medium text-muted peer-checked:bg-accent-soft peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-accent peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}
