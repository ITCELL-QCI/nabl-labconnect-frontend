'use client';

import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react';
import { cx, withOverrides } from '@/lib/cx';

interface FieldContextValue {
  id: string;
  /** The label's own id, for a control that is a group (`aria-labelledby`) rather than one input. */
  labelId: string;
  describedBy?: string;
  invalid: boolean;
  required?: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

/** The id of the surrounding <Field>'s label, or undefined outside a Field. */
export function useFieldLabelId(): string | undefined {
  return useContext(FieldContext)?.labelId;
}

/** Props a control inside <Field> should spread to be labelled and described correctly. */
export function useFieldControl(props: { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: unknown }) {
  const field = useContext(FieldContext);
  return {
    id: props.id ?? field?.id,
    'aria-describedby': props['aria-describedby'] ?? field?.describedBy,
    'aria-invalid': (props['aria-invalid'] as boolean | undefined) ?? (field?.invalid ? true : undefined),
    'aria-required': field?.required ? true : undefined,
  };
}

export interface FieldProps {
  label: ReactNode;
  /**
   * Lighter text under the control. It goes below, not between the label and the control, so the
   * controls of fields side by side in a grid line up whether or not each has a hint.
   */
  hint?: ReactNode;
  /** Validation message; also marks the control as invalid. */
  error?: ReactNode;
  /** Adds "(optional)" after the label. */
  optional?: boolean;
  /** Adds a red asterisk after the label. */
  required?: boolean;
  className?: string;
  /** One control: Input, Select, Textarea, SegmentedControl or FileUpload. */
  children: ReactNode;
}

/** Label, the control, an optional hint, and its error message. */
export function Field({ label, hint, error, optional, required, className, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const labelId = `${id}-label`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cx('flex min-w-0 flex-col gap-[5px]', className)}>
      <label id={labelId} htmlFor={id} className="text-[13px] font-medium text-muted">
        {label}
        {optional ? <span className="font-normal"> (optional)</span> : null}
        {required ? (
          <span aria-hidden="true" className="text-bad">
            {' '}
            *
          </span>
        ) : null}
      </label>
      <FieldContext.Provider value={{ id, labelId, describedBy, invalid: Boolean(error), required }}>{children}</FieldContext.Provider>
      {hint ? (
        <span id={hintId} className="text-[13px] text-muted">
          {hint}
        </span>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-px text-[13px] text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Standalone error line for a whole form (the prototype's `.err`). */
export function FormError({ children, className }: { children?: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={cx('mt-1.5 text-[13px] text-bad', className)}>
      {children}
    </p>
  );
}

const CONTROL =
  'w-full min-w-0 rounded-lg border border-line bg-surface px-[11px] text-[13px] font-medium text-ink focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-accent aria-invalid:border-bad disabled:opacity-60 disabled:cursor-not-allowed';

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  const control = useFieldControl(rest);
  return <input className={withOverrides(`${CONTROL} h-10`, className)} {...rest} {...control} />;
}

export function Select({ className, ...rest }: ComponentProps<'select'>) {
  const control = useFieldControl(rest);
  return <select className={withOverrides(`${CONTROL} h-10`, className)} {...rest} {...control} />;
}

export function Textarea({ className, rows = 3, ...rest }: ComponentProps<'textarea'>) {
  const control = useFieldControl(rest);
  return (
    <textarea
      rows={rows}
      className={withOverrides(`${CONTROL} min-h-[72px] resize-y py-[9px]`, className)}
      {...rest}
      {...control}
    />
  );
}

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type' | 'children'> {
  /** Text next to the box. Omit only when `aria-label` is given (a checkbox in a table row). */
  children?: ReactNode;
}

export function Checkbox({ children, className, ...rest }: CheckboxProps) {
  const box = <input type="checkbox" className="mt-[2px] h-[18px] w-[18px] flex-none cursor-pointer accent-accent disabled:cursor-not-allowed" {...rest} />;
  if (!children) return box;
  return (
    <label className={cx('flex cursor-pointer items-start gap-[10px] text-[14px]', className)}>
      {box}
      <span>{children}</span>
    </label>
  );
}

/** The prototype's two-column form grid; one column on phones. Give a child `col-span-full` to span both. */
export function FieldGrid({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx('grid grid-cols-2 gap-[14px] max-[600px]:grid-cols-1', className)} {...rest} />;
}
