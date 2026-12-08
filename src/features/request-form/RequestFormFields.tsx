'use client';

import { useId } from 'react';
import type { FormField, RequestFormAnswers } from '@/contract';
import { Checkbox, Field, FieldGrid, Input, Select, Textarea } from '@/components/ui';

/** Questions that take the whole row: paragraphs and option lists. */
const WIDE = new Set<FormField['type']>(['long_text', 'radio', 'checkboxes']);

interface RequestFormFieldsProps {
  fields: readonly FormField[];
  value: RequestFormAnswers;
  onChange: (next: RequestFormAnswers) => void;
  /** Messages by question id. */
  errors?: Readonly<Record<string, string | undefined>>;
  disabled?: boolean;
}

/** A lab's online request form, as the buyer fills it in. The lab's preview shows the same. */
export function RequestFormFields({ fields, value, onChange, errors = {}, disabled }: RequestFormFieldsProps) {
  const set = (id: string, answer: string | string[]) => onChange({ ...value, [id]: answer });
  return (
    <FieldGrid>
      {fields.map((field) => (
        <Field
          key={field.id}
          label={field.label}
          required={field.required}
          hint={field.help || undefined}
          error={errors[field.id]}
          className={WIDE.has(field.type) ? 'col-span-full' : undefined}
        >
          <Answer
            field={field}
            value={value[field.id]}
            onChange={(answer) => set(field.id, answer)}
            disabled={disabled}
          />
        </Field>
      ))}
    </FieldGrid>
  );
}

function Answer({
  field,
  value,
  onChange,
  disabled,
}: {
  field: FormField;
  value: string | string[] | undefined;
  onChange: (answer: string | string[]) => void;
  disabled?: boolean;
}) {
  const name = useId();
  const text = typeof value === 'string' ? value : '';
  const picked = Array.isArray(value) ? value : [];
  switch (field.type) {
    case 'long_text':
      return <Textarea value={text} onChange={(e) => onChange(e.target.value)} disabled={disabled} />;
    case 'number':
      return (
        <Input
          type="text"
          inputMode="decimal"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
        />
      );
    case 'date':
      return <Input type="date" value={text} onChange={(e) => onChange(e.target.value)} disabled={disabled} />;
    case 'select':
      return (
        <Select value={text} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          <option value="">Choose…</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      );
    case 'radio':
      return (
        <div role="radiogroup" aria-label={field.label} aria-required={field.required || undefined} className="grid gap-[8px]">
          {field.options?.map((option) => (
            <label key={option} className="flex cursor-pointer items-center gap-[10px] text-[14px]">
              <input
                type="radio"
                name={name}
                className="h-[18px] w-[18px] flex-none cursor-pointer accent-accent disabled:cursor-not-allowed"
                checked={text === option}
                onChange={() => onChange(option)}
                disabled={disabled}
              />
              {option}
            </label>
          ))}
        </div>
      );
    case 'checkboxes':
      return (
        <div role="group" aria-label={field.label} className="grid gap-[8px]">
          {field.options?.map((option) => (
            <Checkbox
              key={option}
              checked={picked.includes(option)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? field.options!.filter((o) => o === option || picked.includes(o))
                    : picked.filter((o) => o !== option),
                )
              }
              disabled={disabled}
            >
              {option}
            </Checkbox>
          ))}
        </div>
      );
    default:
      return <Input value={text} onChange={(e) => onChange(e.target.value)} disabled={disabled} />;
  }
}
