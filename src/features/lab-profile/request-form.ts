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

/** One material in the builder. With `custom` off it uses the standard form, and the rest is kept but not sent. */
export interface MaterialSettingsValues {
  key: string;
  name: string;
  custom: boolean;
  mode: RequestFormMode;
  questions: QuestionValues[];
  /** The id of the material's current PDF, kept when saved; null when it has none or the lab removed it. */
  pdfId: string | null;
  /** A new PDF for the material, uploaded when the lab saves. Never kept in the draft. */
  pdfFile: File | null;
}

export interface RequestFormSettingsValues {
  /** The standard form: used for every material without a form of its own. */
  mode: RequestFormMode;
  questions: QuestionValues[];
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

/** A material as saved: its own form, or (switched off) a copy of the standard one to start from. */
export function materialSettingsDefaults(profile: LabProfile, material: LabProfile['materials'][number]): MaterialSettingsValues {
  const own = material.custom;
  return {
    key: material.key,
    name: material.name,
    custom: own !== null,
    mode: own?.mode ?? profile.requestFormMode,
    questions: (own?.fields ?? profile.requestFormFields).map(toQuestionValues),
    pdfId: own?.requestForm?.id ?? null,
    pdfFile: null,
  };
}

export function requestFormSettingsDefaults(profile: LabProfile): RequestFormSettingsValues {
  return {
    mode: profile.requestFormMode,
    questions: profile.requestFormFields.map(toQuestionValues),
    materials: profile.materials.map((material) => materialSettingsDefaults(profile, material)),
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

/**
 * `fields: null` keeps (or goes back to) the default questions. Every material with a form of its
 * own is sent; the others go back to the standard form. A newly picked PDF is uploaded and its id
 * put in `pdfFileId` when the lab saves (`useSetRequestFormSettings`).
 */
export function toRequestFormSettingsBody(
  values: RequestFormSettingsValues,
  keepDefault: boolean,
): SetRequestFormSettingsBody {
  return {
    mode: values.mode,
    fields: keepDefault ? null : values.questions.map(toFormField),
    materials: values.materials
      .filter((material) => material.custom)
      .map((material) => ({
        material: material.name,
        mode: material.mode,
        fields: material.questions.map(toFormField),
        pdfFileId: material.pdfId,
      })),
  };
}

/** Indexes in `values.materials` of the materials the body sends, in the body's order. */
const customIndexes = (values: RequestFormSettingsValues) =>
  values.materials.flatMap((material, i) => (material.custom ? [i] : []));

type Issue = { type: string; message: string };

/** Puts a message for question `index`, input `input` (as the body names it), in `questions`. */
function questionIssue(questions: Record<string, Issue>[], index: number, input: string, message: string) {
  const name = input === 'options' ? 'optionsText' : input === 'id' ? 'label' : input;
  (questions[index] ??= {})[name] ??= { type: 'validate', message };
}

/**
 * Validates with the contract. A message for `fields.2.options` goes under the third question's
 * options box, one for `materials.1.fields.0.label` under that material's first question; anything
 * about a list as a whole goes to the form's root.
 */
export function requestFormSettingsResolver(
  keepDefault: () => boolean,
): Resolver<RequestFormSettingsValues, unknown, SetRequestFormSettingsBody> {
  return (values) => {
    const result = checkBody(setRequestFormSettingsBodySchema, toRequestFormSettingsBody(values, keepDefault()));
    if (result.ok) return { values: result.body, errors: {} };
    const indexes = customIndexes(values);
    const questions: Record<string, Issue>[] = [];
    const materials: { questions?: Record<string, Issue>[]; root?: Issue }[] = [];
    let root: Issue | undefined;
    for (const issue of result.issues) {
      const standard = /^fields\.(\d+)\.(\w+)/.exec(issue.path);
      const ofMaterial = /^materials\.(\d+)\.(?:fields\.(\d+)\.(\w+)|(\w+))/.exec(issue.path);
      if (standard) {
        questionIssue(questions, Number(standard[1]), standard[2]!, issue.message);
      } else if (ofMaterial && indexes[Number(ofMaterial[1])] !== undefined) {
        const entry = (materials[indexes[Number(ofMaterial[1])]!] ??= {});
        if (ofMaterial[2] !== undefined) questionIssue((entry.questions ??= []), Number(ofMaterial[2]), ofMaterial[3]!, issue.message);
        else entry.root ??= { type: 'validate', message: issue.message };
      } else {
        root ??= { type: 'validate', message: issue.message };
      }
    }
    const errors = {
      ...(questions.length ? { questions } : {}),
      ...(materials.length ? { materials } : {}),
      ...(root ? { root } : {}),
    };
    return {
      values: {},
      errors: errors as unknown as FieldErrors<RequestFormSettingsValues>,
    };
  };
}

/* ---------- auto-saved draft ---------- */

/** What the builder's draft holds: the forms as the lab left them (without picked files), and whether the standard one is still the default. */
export function toSettingsDraftData(values: RequestFormSettingsValues, keepDefault: boolean): Record<string, unknown> {
  return {
    mode: values.mode,
    questions: values.questions,
    keepDefault,
    materials: values.materials.map((material) => ({
      key: material.key,
      custom: material.custom,
      mode: material.mode,
      questions: material.questions,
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
  JSON.stringify({ ...values, materials: values.materials.map((material) => ({ ...material, pdfFile: null })) });

/**
 * The builder's state from a saved draft, or null when the draft is unusable or no different from
 * what is saved for real. Questions that are not well formed are left out. Materials come back by
 * key; one the lab no longer has is dropped, and one that is new starts as saved. A material keeps
 * its PDF as the draft has it only when that is the saved PDF or none.
 */
export function restoreSettingsDraft(
  profile: LabProfile,
  data: unknown,
): { values: RequestFormSettingsValues; keepDefault: boolean } | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const saved = data as Record<string, unknown>;
  const questions = toQuestions(saved.questions);
  if (!isMode(saved.mode) || !questions) return null;
  const current = requestFormSettingsDefaults(profile);
  const drafted = new Map(
    (Array.isArray(saved.materials) ? saved.materials : []).flatMap((entry: unknown) => {
      const m = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
      return isText(m.key) ? [[m.key, m] as const] : [];
    }),
  );
  const materials = current.materials.map((material) => {
    const m = drafted.get(material.key);
    const ownQuestions = toQuestions(m?.questions);
    if (!m || typeof m.custom !== 'boolean' || !isMode(m.mode) || !ownQuestions) return material;
    return {
      ...material,
      custom: m.custom,
      mode: m.mode,
      questions: ownQuestions,
      pdfId: m.pdfId === null ? null : material.pdfId,
    };
  });
  const values: RequestFormSettingsValues = { mode: saved.mode, questions, materials };
  const keepDefault = saved.keepDefault === true && profile.requestFormIsDefault;
  if (comparable(values) === comparable(current)) return null;
  return { values, keepDefault };
}
