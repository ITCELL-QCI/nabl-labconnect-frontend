import { describe, expect, it } from 'vitest';
import { createBookingBodySchema, type CreateBookingBody, type FormField } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import {
  COUNTER_DEFAULTS,
  bookingDefaults,
  bookingResolver,
  cancelResolver,
  counterResolver,
  rejectResolver,
  requestFormMethodOf,
  restoreBookingDraft,
  signedRupeesToPaise,
  toBookingDraftData,
  toCreateBookingBody,
  type BookingFormValues,
} from './forms';

const LAB = '0b8f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a11';
const TEST = '1c9f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a22';
const SLOT = '2d0f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a33';
const FILE = '3e1f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a44';
const pdf = new File(['%PDF-1.4'], 'request.pdf', { type: 'application/pdf' });

const context = { labSiteId: LAB, scopeLineIds: [TEST], pdfOffered: true, formFields: null, today: '2026-12-01' };
const filled: BookingFormValues = {
  ...bookingDefaults('2026-12-04'),
  itemName: ' TMT bars, 16 mm ',
  grade: '',
  batchNo: 'HT-2611-07',
  sampleCount: '3',
  slotId: SLOT,
  requestForm: pdf,
};

describe('booking form', () => {
  it('builds a body the contract accepts and adds the hold and files afterwards', async () => {
    const { values, errors } = await resolve(bookingResolver(context), filled);
    expect(errors).toEqual({});
    expect(values).toMatchObject({
      labSiteId: LAB,
      scopeLineIds: [TEST],
      itemName: 'TMT bars, 16 mm',
      batchNo: 'HT-2611-07',
      sampleCount: 3,
      hazardClass: 'none',
      dispatchMode: 'courier',
      requestedDate: '2026-12-04',
      slotId: SLOT,
    });
    expect((values as CreateBookingBody).grade).toBeUndefined();
    const body = toCreateBookingBody(values as CreateBookingBody, {
      slotHoldId: 'hold-1',
      testRequestFormFileId: FILE,
      documentFileIds: [FILE],
    });
    expect(createBookingBodySchema.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({ slotHoldId: 'hold-1', testRequestFormFileId: FILE, documentFileIds: [FILE] });
  });

  it('asks for the item, the batch and a slot', async () => {
    const { errors } = await resolve(bookingResolver(context), { ...filled, itemName: '', batchNo: ' ', slotId: '' });
    expect(message(errors, 'itemName')).toBe('Required');
    expect(message(errors, 'batchNo')).toBe('Required');
    expect(message(errors, 'slotId')).toBe('Required');
  });

  it('keeps the sample count between 1 and 20', async () => {
    const resolver = bookingResolver(context);
    expect(message((await resolve(resolver, { ...filled, sampleCount: '0' })).errors, 'sampleCount')).toBe('Must be 1 or more');
    expect(message((await resolve(resolver, { ...filled, sampleCount: '21' })).errors, 'sampleCount')).toBe('Must be 20 or less');
    expect(message((await resolve(resolver, { ...filled, sampleCount: '' })).errors, 'sampleCount')).toBe('Required');
  });

  it('wants an arrival date from tomorrow onwards', async () => {
    const resolver = bookingResolver(context);
    for (const requestedDate of ['2026-12-01', '2026-11-20']) {
      expect(message((await resolve(resolver, { ...filled, requestedDate })).errors, 'requestedDate')).toBe(
        'Pick an arrival date from tomorrow onwards.',
      );
    }
    expect((await resolve(resolver, { ...filled, requestedDate: '2026-12-02' })).errors).toEqual({});
  });

  it('needs the filled request form only when the lab has one', async () => {
    const withoutFile = { ...filled, requestForm: null };
    expect(message((await resolve(bookingResolver(context), withoutFile)).errors, 'requestForm')).toBe(
      'Attach the lab’s request form, filled in',
    );
    expect((await resolve(bookingResolver({ ...context, pdfOffered: false }), withoutFile)).errors).toEqual({});
  });

  describe('online request form', () => {
    const formFields: FormField[] = [
      { id: 'po', label: 'PO number', type: 'short_text', required: true },
      { id: 'finish', label: 'Finish', type: 'checkboxes', required: false, options: ['Painted', 'Galvanised'] },
    ];
    const both = { ...context, formFields };

    it('uses the one form offered, or what the buyer picked when the lab offers both', () => {
      expect(requestFormMethodOf({ pdfOffered: true, formFields: null }, 'form')).toBe('pdf');
      expect(requestFormMethodOf({ pdfOffered: false, formFields }, 'pdf')).toBe('form');
      expect(requestFormMethodOf({ pdfOffered: true, formFields }, 'pdf')).toBe('pdf');
      expect(requestFormMethodOf({ pdfOffered: false, formFields: null }, 'form')).toBeNull();
    });

    it('sends the answers, not the PDF, and checks each one', async () => {
      const online = { ...bookingDefaults('2026-12-04', both), ...filled, requestForm: null, requestFormMethod: 'form' as const };
      const missing = await resolve(bookingResolver(both), { ...online, requestFormAnswers: { po: ' ', finish: [] } });
      expect(message(missing.errors, 'requestFormAnswers.po')).toBe('Answer this question');
      expect(message(missing.errors, 'requestForm')).toBeUndefined();

      const { values, errors } = await resolve(bookingResolver(both), { ...online, requestFormAnswers: { po: 'PO-7', finish: ['Painted'] } });
      expect(errors).toEqual({});
      expect((values as CreateBookingBody).requestFormAnswers).toEqual({ po: 'PO-7', finish: ['Painted'] });
    });

    it('leaves the answers out when the buyer uploads the PDF', async () => {
      const byPdf = { ...filled, requestFormMethod: 'pdf' as const, requestFormAnswers: { po: '' } };
      const { values, errors } = await resolve(bookingResolver(both), byPdf);
      expect(errors).toEqual({});
      expect((values as CreateBookingBody).requestFormAnswers).toBeUndefined();
    });

    it('starts every question empty', () => {
      expect(bookingDefaults('2026-12-04', both).requestFormAnswers).toEqual({ po: '', finish: [] });
    });
  });
});

describe('booking draft', () => {
  const fields: FormField[] = [
    { id: 'po', label: 'PO number', type: 'short_text', required: true },
    { id: 'cond', label: 'Condition', type: 'select', required: true, options: ['Good', 'Sealed'] },
    { id: 'finish', label: 'Finish', type: 'checkboxes', required: false, options: ['Painted', 'Galvanised'] },
  ];
  const offer = { pdfOffered: true, formFields: fields };
  const today = '2026-12-01';
  const defaults = bookingDefaults('2026-12-04', offer);
  const typed = {
    ...defaults,
    itemName: 'TMT bars',
    batchNo: 'HT-1',
    hazardClass: 'flammable' as const,
    requestedDate: '2026-12-05',
    slotId: SLOT,
    requestForm: pdf,
    documents: [pdf],
    requestFormAnswers: { po: 'PO-7', cond: 'Sealed', finish: ['Painted'] },
  };
  const saved = () => JSON.parse(JSON.stringify(toBookingDraftData(typed, fields))) as unknown;

  it('keeps what was typed and answered, never the files or the slot', () => {
    const data = toBookingDraftData(typed, fields);
    expect(data).toMatchObject({ itemName: 'TMT bars', batchNo: 'HT-1', hazardClass: 'flammable', requestedDate: '2026-12-05' });
    expect(data).not.toHaveProperty('slotId');
    expect(data).not.toHaveProperty('requestForm');
    expect(data).not.toHaveProperty('documents');
    expect(Object.keys(data.answers as object)).toEqual(['po', 'cond', 'finish']);
  });

  it('matches questions whatever the order of their keys (the API stores the draft as jsonb)', () => {
    const reordered = JSON.parse(JSON.stringify(saved())) as { answers: Record<string, { question: Record<string, unknown> }> };
    for (const entry of Object.values(reordered.answers)) {
      const { label, type, required, options } = entry.question;
      entry.question = { type, options, required, label };
    }
    expect(restoreBookingDraft(defaults, reordered, offer, today).changedQuestions).toEqual([]);
  });

  it('brings everything back while the lab’s form is unchanged', () => {
    const { values, changedQuestions } = restoreBookingDraft(defaults, saved(), offer, today);
    expect(changedQuestions).toEqual([]);
    expect(values).toMatchObject({ itemName: 'TMT bars', batchNo: 'HT-1', hazardClass: 'flammable', requestedDate: '2026-12-05', slotId: '' });
    expect(values.requestForm).toBeNull();
    expect(values.requestFormAnswers).toEqual({ po: 'PO-7', cond: 'Sealed', finish: ['Painted'] });
  });

  it('leaves out each answer whose question the lab changed or removed since', () => {
    const variants: [string, FormField[]][] = [
      ['label', [{ ...fields[0]!, label: 'Order number' }, fields[1]!, fields[2]!]],
      ['required', [{ ...fields[0]!, required: false }, fields[1]!, fields[2]!]],
      ['type', [{ ...fields[0]!, type: 'long_text' }, fields[1]!, fields[2]!]],
    ];
    for (const [what, changed] of variants) {
      const { values, changedQuestions } = restoreBookingDraft(defaults, saved(), { pdfOffered: true, formFields: changed }, today);
      expect(changedQuestions, what).toHaveLength(1);
      expect(values.requestFormAnswers.po, what).toBe('');
      expect(values.requestFormAnswers.cond, what).toBe('Sealed');
    }

    const options = restoreBookingDraft(defaults, saved(), { pdfOffered: true, formFields: [fields[0]!, { ...fields[1]!, options: ['Good', 'Sealed', 'Wet'] }, fields[2]!] }, today);
    expect(options.changedQuestions).toEqual(['Condition']);
    expect(options.values.requestFormAnswers).toMatchObject({ po: 'PO-7', cond: '' });

    const removed = restoreBookingDraft(defaults, saved(), { pdfOffered: true, formFields: [fields[0]!, fields[1]!] }, today);
    expect(removed.changedQuestions).toEqual(['Finish']);
    expect(removed.values.requestFormAnswers).toEqual({ po: 'PO-7', cond: 'Sealed', finish: [] });
  });

  it('drops an arrival date that has passed and ignores junk', () => {
    expect(restoreBookingDraft(defaults, saved(), offer, '2026-12-05').values.requestedDate).toBe('2026-12-04');
    for (const junk of [null, 'text', [1, 2], { itemName: 5, hazardClass: 'radioactive', answers: { po: 'bare' } }]) {
      const { values } = restoreBookingDraft(defaults, junk, offer, today);
      expect(values.itemName).toBe('');
      expect(values.hazardClass).toBe('none');
    }
  });
});

describe('reject form', () => {
  it('takes a reason with an optional note', async () => {
    const { values, errors } = await resolve(rejectResolver, { reason: 'no_capacity' as const, note: '' });
    expect(errors).toEqual({});
    expect(values).toEqual({ reason: 'no_capacity' });
  });

  it('needs a note for "other"', async () => {
    const { errors } = await resolve(rejectResolver, { reason: 'other' as const, note: '  ' });
    expect(message(errors, 'note')).toBe('Say why');
  });
});

describe('counter form', () => {
  it('reads a signed rupee amount as paise', () => {
    expect(signedRupeesToPaise('')).toBe(0);
    expect(signedRupeesToPaise('500')).toBe(50000);
    expect(signedRupeesToPaise('+1,250.5')).toBe(125050);
    expect(signedRupeesToPaise('-250')).toBe(-25000);
    expect(signedRupeesToPaise('−250')).toBe(-25000);
    expect(signedRupeesToPaise('-0')).toBe(0);
    expect(signedRupeesToPaise('ten')).toBeNaN();
    expect(signedRupeesToPaise('1.234')).toBeNaN();
  });

  it('sends only what the lab changed', async () => {
    const { values, errors } = await resolve(counterResolver, {
      ...COUNTER_DEFAULTS,
      proposedDate: '2026-12-07',
      note: 'Our next free slot is 7 Dec.',
    });
    expect(errors).toEqual({});
    expect(values).toEqual({ proposedDate: '2026-12-07', priceAdjustmentPaise: 0, note: 'Our next free slot is 7 Dec.' });
  });

  it('takes a price change and a quantity', async () => {
    const { values } = await resolve(counterResolver, {
      proposedDate: '',
      priceAdjustmentPaise: '-250',
      proposedQtyPerSample: ' 5 pieces ',
      note: 'Discount for repeat batch',
    });
    expect(values).toMatchObject({ priceAdjustmentPaise: -25000, proposedQtyPerSample: '5 pieces' });
  });

  it('refuses a proposal that changes nothing, as a message for the whole form', async () => {
    const { errors } = await resolve(counterResolver, { ...COUNTER_DEFAULTS, note: 'No change' });
    expect(message(errors, 'root')).toBe('Change the date, the price or the quantity');
  });

  it('needs a message and a readable amount', async () => {
    const { errors } = await resolve(counterResolver, { ...COUNTER_DEFAULTS, priceAdjustmentPaise: 'lots', note: '' });
    expect(message(errors, 'note')).toBe('Required');
    expect(message(errors, 'priceAdjustmentPaise')).toBeDefined();
  });
});

describe('cancel form', () => {
  it('needs a reason', async () => {
    expect(message((await resolve(cancelResolver, { reason: '' })).errors, 'reason')).toBe('Required');
    expect((await resolve(cancelResolver, { reason: 'No longer needed' })).values).toEqual({ reason: 'No longer needed' });
  });
});
