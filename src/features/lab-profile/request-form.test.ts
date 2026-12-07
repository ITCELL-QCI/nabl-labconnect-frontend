import { describe, expect, it } from 'vitest';
import { DEFAULT_REQUEST_FORM_FIELDS, type LabProfile } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import {
  materialSettingsDefaults,
  newQuestion,
  requestFormSettingsResolver,
  restoreSettingsDraft,
  toSettingsDraftData,
  toFormField,
  toQuestionValues,
  type QuestionValues,
  type RequestFormSettingsValues,
} from './request-form';

const question = (over: Partial<QuestionValues> = {}): QuestionValues => ({
  fieldId: 'q1',
  label: 'PO number',
  type: 'short_text',
  required: true,
  help: '',
  optionsText: '',
  ...over,
});

describe('request form builder', () => {
  it('round-trips the default questions', () => {
    expect(DEFAULT_REQUEST_FORM_FIELDS.map(toQuestionValues).map(toFormField)).toEqual(DEFAULT_REQUEST_FORM_FIELDS);
  });

  it('reads options one per line, trimmed and once each, only for choice questions', () => {
    expect(toFormField(question({ type: 'radio', optionsText: ' Yes \n\nNo\nYes' })).options).toEqual(['Yes', 'No']);
    expect(toFormField(question({ optionsText: 'left over' })).options).toBeUndefined();
  });

  it('gives a new question an unused id', () => {
    expect(newQuestion([question({ fieldId: 'q2' }), question({ fieldId: 'q3' })]).fieldId).toBe('q4');
    expect(newQuestion([question({ fieldId: 'q2' })]).fieldId).toBe('q3');
  });

  it('sends null while the lab keeps the standard form', async () => {
    const values: RequestFormSettingsValues = { mode: 'both', questions: [question()], materials: [] };
    expect((await resolve(requestFormSettingsResolver(() => true), values)).values).toEqual({ mode: 'both', fields: null, materials: [] });
    expect((await resolve(requestFormSettingsResolver(() => false), values)).values).toEqual({
      mode: 'both',
      fields: [{ id: 'q1', label: 'PO number', type: 'short_text', required: true }],
      materials: [],
    });
  });

  it('puts each problem under its question, and an empty form on the whole', async () => {
    const resolver = requestFormSettingsResolver(() => false);
    const bad = await resolve(resolver, {
      mode: 'form' as const,
      questions: [question({ label: ' ' }), question({ fieldId: 'q2', type: 'select', optionsText: '' })],
      materials: [],
    });
    expect(message(bad.errors, 'questions.0.label')).toBeDefined();
    expect(message(bad.errors, 'questions.1.optionsText')).toBe('Add at least one option');

    const empty = await resolve(resolver, { mode: 'form' as const, questions: [], materials: [] });
    expect(message(empty.errors, 'root')).toBe('Add at least one question');
  });
});

describe('builder draft', () => {
  const profile = {
    requestFormMode: 'pdf',
    requestFormFields: DEFAULT_REQUEST_FORM_FIELDS,
    requestFormIsDefault: true,
    materials: [],
  } as unknown as LabProfile;
  const saved = (values: RequestFormSettingsValues, keepDefault: boolean) =>
    JSON.parse(JSON.stringify(toSettingsDraftData(values, keepDefault))) as unknown;

  it('restores the questions and the mode the lab left', () => {
    const values: RequestFormSettingsValues = {
      mode: 'both',
      questions: [question(), question({ fieldId: 'q2', type: 'radio', optionsText: 'A\nB' })],
      materials: [],
    };
    expect(restoreSettingsDraft(profile, saved(values, false))).toEqual({ values, keepDefault: false });
  });

  it('ignores a draft that matches the saved settings, or is not a draft at all', () => {
    const same = { mode: 'pdf' as const, questions: DEFAULT_REQUEST_FORM_FIELDS.map(toQuestionValues), materials: [] };
    expect(restoreSettingsDraft(profile, saved(same, true))).toBeNull();
    for (const junk of [null, [], { mode: 'web', questions: [] }, { mode: 'form' }]) expect(restoreSettingsDraft(profile, junk)).toBeNull();
  });

  it('drops questions that are not well formed', () => {
    const draft = { mode: 'form', questions: [question(), { fieldId: 'x', label: 'X', type: 'slider' }], keepDefault: false };
    expect(restoreSettingsDraft(profile, draft)?.values.questions).toEqual([question()]);
  });
});

describe('a form per material', () => {
  const own = { mode: 'form' as const, fields: [{ id: 'po', label: 'PO', type: 'short_text' as const, required: true }], requestForm: null };
  const pdf = { id: '3e1f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a44', kind: 'request_form_template' as const, name: 'pipes.pdf', sizeBytes: 9, contentType: 'application/pdf' };
  const profile = {
    requestFormMode: 'pdf',
    requestFormFields: DEFAULT_REQUEST_FORM_FIELDS,
    requestFormIsDefault: true,
    materials: [
      { key: 'tmt bars', name: 'TMT bars', testCount: 2, custom: null },
      { key: 'pvc pipes', name: 'PVC pipes', testCount: 1, custom: { ...own, requestForm: pdf } },
    ],
  } as unknown as LabProfile;
  const defaults = () => {
    const [tmt, pipes] = profile.materials.map((m) => materialSettingsDefaults(profile, m));
    return { mode: 'pdf' as const, questions: DEFAULT_REQUEST_FORM_FIELDS.map(toQuestionValues), materials: [tmt!, pipes!] };
  };

  it('starts a material on the standard form, or on its own form as saved', () => {
    const [tmt, pipes] = defaults().materials;
    expect(tmt).toMatchObject({ custom: false, mode: 'pdf', pdfId: null });
    expect(tmt!.questions).toHaveLength(DEFAULT_REQUEST_FORM_FIELDS.length);
    expect(pipes).toMatchObject({ custom: true, mode: 'form', pdfId: pdf.id, pdfFile: null, questions: [toQuestionValues(own.fields[0]!)] });
  });

  it('sends only the materials with a form of their own, with the PDF to keep', async () => {
    const { values, errors } = await resolve(requestFormSettingsResolver(() => true), defaults());
    expect(errors).toEqual({});
    expect(values).toEqual({ mode: 'pdf', fields: null, materials: [{ material: 'PVC pipes', mode: 'form', fields: own.fields, pdfFileId: pdf.id }] });
  });

  it('puts a material’s problems under that material', async () => {
    const values = defaults();
    values.materials[0] = { ...values.materials[0]!, custom: true, mode: 'form', questions: [question({ label: ' ' })] };
    values.materials[1] = { ...values.materials[1]!, questions: [] };
    const { errors } = await resolve(requestFormSettingsResolver(() => true), values);
    expect(message(errors, 'materials.0.questions.0.label')).toBeDefined();
    expect(message(errors, 'materials.1.root')).toBe('Add at least one question');
    expect(message(errors, 'root')).toBeUndefined();
  });

  it('restores each material by key from the draft, never a picked file, and only a PDF it still has', () => {
    const values = defaults();
    values.materials[0] = { ...values.materials[0]!, custom: true, mode: 'both' };
    values.materials[1] = { ...values.materials[1]!, pdfId: null, pdfFile: new File(['x'], 'new.pdf') };
    const data = JSON.parse(JSON.stringify(toSettingsDraftData(values, true))) as { materials: { pdfFile?: unknown }[] };
    expect(data.materials[1]).not.toHaveProperty('pdfFile');
    const restored = restoreSettingsDraft(profile, data)!;
    expect(restored.values.materials.map((m) => [m.key, m.custom, m.mode, m.pdfId, m.pdfFile])).toEqual([
      ['tmt bars', true, 'both', null, null],
      ['pvc pipes', true, 'form', null, null],
    ]);

    // A PDF id the lab does not have any more is not brought back.
    const stale = JSON.parse(JSON.stringify(toSettingsDraftData(defaults(), true))) as { materials: { pdfId: string | null }[] };
    stale.materials[1]!.pdfId = 'gone';
    expect(restoreSettingsDraft(profile, stale)).toBeNull();
  });
});
