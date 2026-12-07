import type { FieldErrors, Resolver } from 'react-hook-form';
import {
  FORM_FIELD_TYPES,
  REQUEST_FORM_MODES,
  isChoiceField,
  setRequestFormSettingsBodySchema,
  type FormField,
  type FormFieldType,
  type LabProfile,
  type RequestFormMode,
  type SetRequestFormSettingsBody,
} from '@/contract';
import { checkBody, textOrNull } from '@/lib/forms';

export const REQUEST_FORM_MODE_CHOICE: {
  value: RequestFormMode;
  label: string;
}[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'form', label: 'Online form' },
  { value: 'both', label: 'Both' },
];

export const FIELD_TYPE_LABEL: Record<FormFieldType, string> = {
  short_text: 'Short answer',
  long_text: 'Paragraph',
  number: 'Number',
  date: 'Date',
  select: 'Dropdown',
  radio: 'Multiple choice',
  checkboxes: 'Checkboxes',
};

/** One question as the builder edits it. `fieldId` is the stored id (`id` is taken by useFieldArray). */
export interface QuestionValues {
  fieldId: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  help: string;
  /** Choices, one per line. */
  optionsText: string;
}

export interface RequestFormSettingsValues {
  mode: RequestFormMode;
  questions: QuestionValues[];
}

export function toQuestionValues(field: FormField): QuestionValues {
  return {
    fieldId: field.id,
    label: field.label,
    type: field.type,
    required: field.required,
    help: field.help ?? '',
    optionsText: (field.options ?? []).join('\n'),
  };
}

export function requestFormSettingsDefaults(profile: LabProfile): RequestFormSettingsValues {
  return {
    mode: profile.requestFormMode,
    questions: profile.requestFormFields.map(toQuestionValues),
  };
}

/** A new question with an id none of the others has. */
export function newQuestion(existing: readonly QuestionValues[]): QuestionValues {
  const taken = new Set(existing.map((q) => q.fieldId));
  let n = existing.length + 1;
  while (taken.has(`q${n}`)) n += 1;
  return {
    fieldId: `q${n}`,
    label: '',
    type: 'short_text',
    required: false,
    help: '',
    optionsText: '',
  };
}

const optionsOf = (text: string) => [
  ...new Set(
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  ),
];

export function toFormField(q: QuestionValues): FormField {
  return {
    id: q.fieldId,
    label: q.label.trim(),
    type: q.type,
    required: q.required,
    help: textOrNull(q.help) ?? undefined,
    options: isChoiceField(q.type) ? optionsOf(q.optionsText) : undefined,
  };
}

/** `fields: null` keeps (or goes back to) the default questions. */
export function toRequestFormSettingsBody(
  values: RequestFormSettingsValues,
  keepDefault: boolean,
): SetRequestFormSettingsBody {
  return {
    mode: values.mode,
    fields: keepDefault ? null : values.questions.map(toFormField),
  };
}

/**
 * Validates with the contract. A message for `fields.2.options` goes under the third question's
 * options box; anything about the list as a whole goes to the form's root.
 */
export function requestFormSettingsResolver(
  keepDefault: () => boolean,
): Resolver<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody> {
  return (values) => {
    const result = checkBody(setRequestFormSettingsBodySchema, toRequestFormSettingsBody(values, keepDefault()));
    if (result.ok) return { values: result.body, errors: {} };
    const questions: Record<string, { type: string; message: string }>[] = [];
    let root: { type: string; message: string } | undefined;
    for (const issue of result.issues) {
      const match = /^fields\.(\d+)\.(\w+)/.exec(issue.path);
      if (match) {
        const input = match[2] === 'options' ? 'optionsText' : match[2] === 'id' ? 'label' : (match[2] as string);
        (questions[Number(match[1])] ??= {})[input] ??= {
          type: 'validate',
          message: issue.message,
        };
      } else {
        root ??= { type: 'validate', message: issue.message };
      }
    }
    const errors = {
      ...(questions.length ? { questions } : {}),
      ...(root ? { root } : {}),
    };
    return {
      values: {},
      errors: errors as unknown as FieldErrors<RequestFormSettingsValues>,
    };
  };
}

/* ---------- auto-saved draft ---------- */

/** What the builder's draft holds: the form as the lab left it, and whether it still counts as the standard form. */
export function toSettingsDraftData(values: RequestFormSettingsValues, keepDefault: boolean): Record<string, unknown> {
  return { mode: values.mode, questions: values.questions, keepDefault };
}

const isText = (value: unknown): value is string => typeof value === 'string';

function toQuestion(value: unknown): QuestionValues | null {
  if (typeof value !== 'object' || value === null) return null;
  const q = value as Record<string, unknown>;
  if (!isText(q.fieldId) || !isText(q.label) || !isText(q.help) || !isText(q.optionsText)) return null;
  if (!(FORM_FIELD_TYPES as readonly unknown[]).includes(q.type) || typeof q.required !== 'boolean') return null;
  return {
    fieldId: q.fieldId,
    label: q.label,
    type: q.type as FormFieldType,
    required: q.required,
    help: q.help,
    optionsText: q.optionsText,
  };
}

/**
 * The builder's state from a saved draft, or null when the draft is unusable or no different from
 * what is saved for real. Questions that are not well formed are left out.
 */
export function restoreSettingsDraft(
  profile: LabProfile,
  data: unknown,
): { values: RequestFormSettingsValues; keepDefault: boolean } | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const saved = data as Record<string, unknown>;
  if (!(REQUEST_FORM_MODES as readonly unknown[]).includes(saved.mode) || !Array.isArray(saved.questions)) return null;
  const questions = saved.questions.map(toQuestion).filter((q): q is QuestionValues => q !== null);
  const values: RequestFormSettingsValues = { mode: saved.mode as RequestFormMode, questions };
  const keepDefault = saved.keepDefault === true && profile.requestFormIsDefault;
  const current = requestFormSettingsDefaults(profile);
  if (JSON.stringify(values) === JSON.stringify(current)) return null;
  return { values, keepDefault };
}
