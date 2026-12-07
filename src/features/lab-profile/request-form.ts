import type { FieldErrors, Resolver } from 'react-hook-form';
import {
  DEFAULT_REQUEST_FORM_FIELDS,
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

/** One material's request form in the builder. Every material has one, the default form until the lab changes it. */
export interface MaterialSettingsValues {
  key: string;
  name: string;
  mode: RequestFormMode;
  questions: QuestionValues[];
  /** True while the questions are the default ones: saved so, they follow future updates to the default. */
  keepDefault: boolean;
  /** The id of the material's current PDF, kept when saved; null when it has none or the lab removed it. */
  pdfId: string | null;
  /** A new PDF for the material, uploaded when the lab saves. Never kept in the draft. */
  pdfFile: File | null;
}

export interface RequestFormSettingsValues {
  materials: MaterialSettingsValues[];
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

/** A material's form as saved. */
export function materialSettingsDefaults(material: LabProfile['materials'][number]): MaterialSettingsValues {
  return {
    key: material.key,
    name: material.name,
    mode: material.form.mode,
    questions: material.form.fields.map(toQuestionValues),
    keepDefault: material.form.isDefault,
    pdfId: material.form.requestForm?.id ?? null,
    pdfFile: null,
  };
}

export function requestFormSettingsDefaults(profile: LabProfile): RequestFormSettingsValues {
  return { materials: profile.materials.map(materialSettingsDefaults) };
}

/** The default questions, to start a material's online form over. */
export const defaultQuestions = (): QuestionValues[] => DEFAULT_REQUEST_FORM_FIELDS.map(toQuestionValues);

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

/**
 * Every material's form, in the builder's order. `fields: null` keeps (or goes back to) the default
 * questions. A newly picked PDF is uploaded and its id put in `pdfFileId` when the lab saves
 * (`useSetRequestFormSettings`).
 */
export function toRequestFormSettingsBody(values: RequestFormSettingsValues): SetRequestFormSettingsBody {
  return {
    materials: values.materials.map((material) => ({
      material: material.name,
      mode: material.mode,
      fields: material.keepDefault ? null : material.questions.map(toFormField),
      pdfFileId: material.pdfId,
    })),
  };
}

type Issue = { type: string; message: string };

/** Puts a message for question `index`, input `input` (as the body names it), in `questions`. */
function questionIssue(questions: Record<string, Issue>[], index: number, input: string, message: string) {
  const name = input === 'options' ? 'optionsText' : input === 'id' ? 'label' : input;
  (questions[index] ??= {})[name] ??= { type: 'validate', message };
}

/**
 * Validates with the contract. A message for `materials.1.fields.0.label` goes under that
 * material's first question, any other about a material under its form; anything about the list as
 * a whole goes to the form's root.
 */
export function requestFormSettingsResolver(): Resolver<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody> {
  return (values) => {
    const result = checkBody(setRequestFormSettingsBodySchema, toRequestFormSettingsBody(values));
    if (result.ok) return { values: result.body, errors: {} };
    const materials: { questions?: Record<string, Issue>[]; root?: Issue }[] = [];
    let root: Issue | undefined;
    for (const issue of result.issues) {
      const ofMaterial = /^materials\.(\d+)\.(?:fields\.(\d+)\.(\w+)|(\w+))/.exec(issue.path);
      if (ofMaterial && Number(ofMaterial[1]) < values.materials.length) {
        const entry = (materials[Number(ofMaterial[1])] ??= {});
        if (ofMaterial[2] !== undefined) questionIssue((entry.questions ??= []), Number(ofMaterial[2]), ofMaterial[3]!, issue.message);
        else entry.root ??= { type: 'validate', message: issue.message };
      } else {
        root ??= { type: 'validate', message: issue.message };
      }
    }
    const errors = { ...(materials.length ? { materials } : {}), ...(root ? { root } : {}) };
    return { values: {}, errors: errors as unknown as FieldErrors<RequestFormSettingsValues> };
  };
}

/* ---------- auto-saved draft ---------- */

/** What the builder's draft holds: each material's form as the lab left it, without picked files. */
export function toSettingsDraftData(values: RequestFormSettingsValues): Record<string, unknown> {
  return {
    materials: values.materials.map((material) => ({
      key: material.key,
      mode: material.mode,
      questions: material.questions,
      keepDefault: material.keepDefault,
      pdfId: material.pdfId,
    })),
  };
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isMode = (value: unknown): value is RequestFormMode => (REQUEST_FORM_MODES as readonly unknown[]).includes(value);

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

const toQuestions = (value: unknown): QuestionValues[] | null =>
  Array.isArray(value) ? value.map(toQuestion).filter((q): q is QuestionValues => q !== null) : null;

/** A comparable copy: picked files are never in a draft. */
const comparable = (values: RequestFormSettingsValues) =>
  JSON.stringify(values.materials.map((material) => ({ ...material, pdfFile: null })));

/**
 * The builder's state from a saved draft, or null when the draft is unusable or no different from
 * what is saved for real. Questions that are not well formed are left out. Materials come back by
 * key; one the lab no longer has is dropped, and one that is new starts as saved. A material keeps
 * its PDF as the draft has it only when that is the saved PDF or none.
 */
export function restoreSettingsDraft(profile: LabProfile, data: unknown): RequestFormSettingsValues | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const saved = data as Record<string, unknown>;
  if (!Array.isArray(saved.materials)) return null;
  const current = requestFormSettingsDefaults(profile);
  const drafted = new Map(
    saved.materials.flatMap((entry: unknown) => {
      const m = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
      return isText(m.key) ? [[m.key, m] as const] : [];
    }),
  );
  const values: RequestFormSettingsValues = {
    materials: current.materials.map((material) => {
      const m = drafted.get(material.key);
      const questions = toQuestions(m?.questions);
      if (!m || !isMode(m.mode) || !questions || typeof m.keepDefault !== 'boolean') return material;
      return { ...material, mode: m.mode, questions, keepDefault: m.keepDefault, pdfId: m.pdfId === null ? null : material.pdfId };
    }),
  };
  return comparable(values) === comparable(current) ? null : values;
}
