import { checkRequestFormAnswers, type FormField, type RequestFormAnswers, type RequestFormResponse } from '@/contract';

/** Empty answers for every question: text questions get `''`, checkboxes `[]`. */
export function blankAnswers(fields: readonly FormField[]): RequestFormAnswers {
  return Object.fromEntries(fields.map((f) => [f.id, f.type === 'checkboxes' ? [] : '']));
}

/** The contract's check of the answers, as one message per question id. */
export function answerErrors(fields: readonly FormField[], answers: RequestFormAnswers): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of checkRequestFormAnswers([...fields], answers)) errors[issue.fieldId] ??= issue.message;
  return errors;
}

/** One stored answer as text for the booking page; `null` when left empty. */
export function responseText(response: RequestFormResponse): string | null {
  const text = Array.isArray(response.answer) ? response.answer.join(', ') : response.answer;
  return text.trim() === '' ? null : text;
}
