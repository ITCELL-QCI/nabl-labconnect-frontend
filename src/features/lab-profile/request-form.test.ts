import { describe, expect, it } from 'vitest';
import { DEFAULT_REQUEST_FORM_FIELDS, type LabProfile } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import {
  defaultQuestions,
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

});

describe('a form per material', () => {
  const own = [{ id: 'po', label: 'PO', type: 'short_text' as const, required: true }];
  const pdf = { id: '3e1f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a44', kind: 'request_form_template' as const, name: 'pipes.pdf', sizeBytes: 9, contentType: 'application/pdf' };
  const profile = {
    materials: [
      { key: 'tmt bars', name: 'TMT bars', testCount: 2, form: { mode: 'pdf', fields: DEFAULT_REQUEST_FORM_FIELDS, isDefault: true, requestForm: null } },
      { key: 'pvc pipes', name: 'PVC pipes', testCount: 1, form: { mode: 'form', fields: own, isDefault: false, requestForm: pdf } },
    ],
  } as unknown as LabProfile;
  const defaults = (): RequestFormSettingsValues => ({ materials: profile.materials.map(materialSettingsDefaults) });
  const saved = (values: RequestFormSettingsValues) => JSON.parse(JSON.stringify(toSettingsDraftData(values))) as unknown;

  it('starts each material on its form as saved: the default one until the lab changes it', () => {
    const [tmt, pipes] = defaults().materials;
    expect(tmt).toMatchObject({ mode: 'pdf', keepDefault: true, pdfId: null, questions: defaultQuestions() });
    expect(pipes).toMatchObject({ mode: 'form', keepDefault: false, pdfId: pdf.id, pdfFile: null, questions: [toQuestionValues(own[0]!)] });
  });

  it('sends every material, with null questions while they are the default ones and the PDF to keep', async () => {
    const { values, errors } = await resolve(requestFormSettingsResolver(), defaults());
    expect(errors).toEqual({});
    expect(values).toEqual({
      materials: [
        { material: 'TMT bars', mode: 'pdf', fields: null, pdfFileId: null },
        { material: 'PVC pipes', mode: 'form', fields: own, pdfFileId: pdf.id },
      ],
    });
  });

  it('puts a material’s problems under that material', async () => {
    const values = defaults();
    values.materials[0] = { ...values.materials[0]!, keepDefault: false, mode: 'form', questions: [question({ label: ' ' }), question({ fieldId: 'q2', type: 'select' })] };
    values.materials[1] = { ...values.materials[1]!, questions: [] };
    const { errors } = await resolve(requestFormSettingsResolver(), values);
    expect(message(errors, 'materials.0.questions.0.label')).toBeDefined();
    expect(message(errors, 'materials.0.questions.1.optionsText')).toBe('Add at least one option');
    expect(message(errors, 'materials.1.root')).toBe('Add at least one question');
    expect(message(errors, 'root')).toBeUndefined();
  });

  it('restores each material by key from the draft, never a picked file, and only a PDF it still has', () => {
    const values = defaults();
    values.materials[0] = { ...values.materials[0]!, keepDefault: false, mode: 'both', questions: [question()] };
    values.materials[1] = { ...values.materials[1]!, pdfId: null, pdfFile: new File(['x'], 'new.pdf') };
    const data = saved(values) as { materials: { pdfFile?: unknown }[] };
    expect(data.materials[1]).not.toHaveProperty('pdfFile');
    const restored = restoreSettingsDraft(profile, data)!;
    expect(restored.materials.map((m) => [m.key, m.keepDefault, m.mode, m.questions.length, m.pdfId, m.pdfFile])).toEqual([
      ['tmt bars', false, 'both', 1, null, null],
      ['pvc pipes', false, 'form', 1, null, null],
    ]);

    // A PDF id the lab does not have any more is not brought back.
    const stale = saved(defaults()) as { materials: { pdfId: string | null }[] };
    stale.materials[1]!.pdfId = 'gone';
    expect(restoreSettingsDraft(profile, stale)).toBeNull();
  });

  it('ignores a draft that matches the saved settings, or is not a draft at all, and drops bad questions', () => {
    expect(restoreSettingsDraft(profile, saved(defaults()))).toBeNull();
    for (const junk of [null, [], { materials: 'x' }, { mode: 'form' }]) expect(restoreSettingsDraft(profile, junk)).toBeNull();
    const draft = { materials: [{ key: 'tmt bars', mode: 'form', keepDefault: false, pdfId: null, questions: [question(), { fieldId: 'x', label: 'X', type: 'slider' }] }] };
    expect(restoreSettingsDraft(profile, draft)?.materials[0]?.questions).toEqual([question()]);
  });
});
