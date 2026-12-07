import { describe, expect, it } from 'vitest';
import { DEFAULT_REQUEST_FORM_FIELDS, type LabProfile } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import {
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
    const values: RequestFormSettingsValues = { mode: 'both', questions: [question()] };
    expect((await resolve(requestFormSettingsResolver(() => true), values)).values).toEqual({ mode: 'both', fields: null });
    expect((await resolve(requestFormSettingsResolver(() => false), values)).values).toEqual({
      mode: 'both',
      fields: [{ id: 'q1', label: 'PO number', type: 'short_text', required: true }],
    });
  });

  it('puts each problem under its question, and an empty form on the whole', async () => {
    const resolver = requestFormSettingsResolver(() => false);
    const bad = await resolve(resolver, {
      mode: 'form' as const,
      questions: [question({ label: ' ' }), question({ fieldId: 'q2', type: 'select', optionsText: '' })],
    });
    expect(message(bad.errors, 'questions.0.label')).toBeDefined();
    expect(message(bad.errors, 'questions.1.optionsText')).toBe('Add at least one option');

    const empty = await resolve(resolver, { mode: 'form' as const, questions: [] });
    expect(message(empty.errors, 'root')).toBe('Add at least one question');
  });
});

describe('builder draft', () => {
  const profile = {
    requestFormMode: 'pdf',
    requestFormFields: DEFAULT_REQUEST_FORM_FIELDS,
    requestFormIsDefault: true,
  } as LabProfile;
  const saved = (values: RequestFormSettingsValues, keepDefault: boolean) =>
    JSON.parse(JSON.stringify(toSettingsDraftData(values, keepDefault))) as unknown;

  it('restores the questions and the mode the lab left', () => {
    const values: RequestFormSettingsValues = { mode: 'both', questions: [question(), question({ fieldId: 'q2', type: 'radio', optionsText: 'A\nB' })] };
    expect(restoreSettingsDraft(profile, saved(values, false))).toEqual({ values, keepDefault: false });
  });

  it('ignores a draft that matches the saved settings, or is not a draft at all', () => {
    const same = { mode: 'pdf' as const, questions: DEFAULT_REQUEST_FORM_FIELDS.map(toQuestionValues) };
    expect(restoreSettingsDraft(profile, saved(same, true))).toBeNull();
    for (const junk of [null, [], { mode: 'web', questions: [] }, { mode: 'form' }]) expect(restoreSettingsDraft(profile, junk)).toBeNull();
  });

  it('drops questions that are not well formed', () => {
    const draft = { mode: 'form', questions: [question(), { fieldId: 'x', label: 'X', type: 'slider' }], keepDefault: false };
    expect(restoreSettingsDraft(profile, draft)?.values.questions).toEqual([question()]);
  });
});
