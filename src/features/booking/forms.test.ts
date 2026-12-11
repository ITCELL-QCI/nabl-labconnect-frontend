import { describe, expect, it } from 'vitest';
import { createBookingBodySchema, type CreateBookingBody, type FormField, type PublicTest } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import {
  COUNTER_DEFAULTS,
  bookingDefaults,
  bookingResolver,
  cancelResolver,
  draftFileIds,
  counterResolver,
  materialOffers,
  rejectResolver,
  requestFormMethodOf,
  restoreBookingDraft,
  signedRupeesToPaise,
  toBookingDraftData,
  toCreateBookingBody,
  type BookingFormValues,
  type MaterialOffer,
} from './forms';

const LAB = '0b8f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a11';
const TEST = '1c9f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a22';
const SLOT = '2d0f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a33';
const FILE = '3e1f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a44';
const FILLED = '4f2f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a55';
const DOC = '5a3f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a66';
/** The buyer's filled request form and a drawing, uploaded when picked. */
const pdf = { id: FILLED, kind: 'test_request_form' as const, name: 'request.pdf', sizeBytes: 8, contentType: 'application/pdf' };
const doc = { id: DOC, kind: 'booking_doc' as const, name: 'drawing.png', sizeBytes: 9, contentType: 'image/png' };
const labPdf = { id: FILE, kind: 'request_form_template' as const, name: 'trf.pdf', sizeBytes: 10, contentType: 'application/pdf' };

const formFields: FormField[] = [
  { id: 'po', label: 'PO number', type: 'short_text', required: true },
  { id: 'finish', label: 'Finish', type: 'checkboxes', required: false, options: ['Painted', 'Galvanised'] },
];
const material = (over: Partial<MaterialOffer> = {}): MaterialOffer => ({
  key: 'tmt bars',
  name: 'TMT bars',
  tests: ['Tensile strength'],
  pdf: labPdf,
  formFields: null,
  ...over,
});
const pdfOnly = [material()];
const context = { labSiteId: LAB, scopeLineIds: [TEST], offers: pdfOnly, today: '2026-12-01' };
const filled: BookingFormValues = {
  ...bookingDefaults('2026-12-04', pdfOnly),
  itemName: ' TMT bars, 16 mm ',
  grade: '',
  batchNo: 'HT-2611-07',
  sampleCount: '3',
  slotId: SLOT,
  requestForms: [{ key: 'tmt bars', method: 'form', file: pdf, answers: {} }],
  documents: [doc],
};

describe('booking form', () => {
  it('builds a body the contract accepts, with the uploaded files by id, and adds the hold afterwards', async () => {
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
    const body = toCreateBookingBody(values as CreateBookingBody, { slotHoldId: 'hold-1' });
    expect(createBookingBodySchema.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({ slotHoldId: 'hold-1', requestForms: [{ material: 'TMT bars', fileId: FILLED }], documentFileIds: [DOC] });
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
    const withoutFile = { ...filled, requestForms: [{ ...filled.requestForms[0]!, file: null }] };
    expect(message((await resolve(bookingResolver(context), withoutFile)).errors, 'requestForms.0.file')).toBe(
      'Attach the lab’s request form, filled in',
    );
    expect((await resolve(bookingResolver({ ...context, offers: [material({ pdf: null })] }), withoutFile)).errors).toEqual({});
  });

  describe('online request form', () => {
    const both = { ...context, offers: [material({ formFields })] };

    it('uses the one form offered, or what the buyer picked when the lab offers both', () => {
      expect(requestFormMethodOf(material(), 'form')).toBe('pdf');
      expect(requestFormMethodOf(material({ pdf: null, formFields }), 'pdf')).toBe('form');
      expect(requestFormMethodOf(material({ formFields }), 'pdf')).toBe('pdf');
      expect(requestFormMethodOf(material({ pdf: null }), 'form')).toBeNull();
      expect(requestFormMethodOf(undefined, 'form')).toBeNull();
    });

    it('sends the answers, not the PDF, and checks each one', async () => {
      const online = (answers: Record<string, string | string[]>) => ({
        ...filled,
        requestForms: [{ key: 'tmt bars', method: 'form' as const, file: null, answers }],
      });
      const missing = await resolve(bookingResolver(both), online({ po: ' ', finish: [] }));
      expect(message(missing.errors, 'requestForms.0.answers.po')).toBe('Answer this question');
      expect(message(missing.errors, 'requestForms.0.file')).toBeUndefined();

      const { values, errors } = await resolve(bookingResolver(both), online({ po: 'PO-7', finish: ['Painted'] }));
      expect(errors).toEqual({});
      expect((values as CreateBookingBody).requestForms).toEqual([{ material: 'TMT bars', answers: { po: 'PO-7', finish: ['Painted'] } }]);
    });

    it('sends the PDF, not the answers, when the buyer uploads it', async () => {
      const byPdf = { ...filled, requestForms: [{ key: 'tmt bars', method: 'pdf' as const, file: pdf, answers: { po: '' } }] };
      const { values, errors } = await resolve(bookingResolver(both), byPdf);
      expect(errors).toEqual({});
      expect((values as CreateBookingBody).requestForms).toEqual([{ material: 'TMT bars', fileId: FILLED }]);
    });

    it('starts every question empty', () => {
      expect(bookingDefaults('2026-12-04', both.offers).requestForms).toEqual([
        { key: 'tmt bars', method: 'form', file: null, answers: { po: '', finish: [] } },
      ]);
    });
  });

  describe('one request form per material', () => {
    const test = (id: string, product: string, parameter: string): PublicTest => ({
      id,
      product,
      parameter,
      discipline: 'Mechanical',
      method: 'IS 1786',
      range: null,
      pricePaise: 100,
      tatDays: 3,
      minQty: null,
      sampleConditions: null,
      isAccredited: true,
    });
    const lab = {
      materialForms: [
        { key: 'tmt bars', material: 'TMT bars', requestForm: labPdf, onlineForm: null },
        { key: 'pvc pipes', material: 'PVC pipes', requestForm: null, onlineForm: { fields: formFields } },
      ],
    };

    it('groups the chosen tests by material, with the form the lab set for each', () => {
      const offers = materialOffers(lab, [test('a', 'TMT bars', 'Tensile'), test('b', 'PVC Pipes', 'Burst'), test('c', 'tmt  bars', 'Bend')]);
      expect(offers).toEqual([
        { key: 'tmt bars', name: 'TMT bars', tests: ['Tensile', 'Bend'], pdf: labPdf, formFields: null },
        { key: 'pvc pipes', name: 'PVC pipes', tests: ['Burst'], pdf: null, formFields },
      ]);
    });

    it('checks every material and sends one entry for each, in order', async () => {
      const offers = materialOffers(lab, [test('a', 'TMT bars', 'Tensile'), test('b', 'PVC pipes', 'Burst')]);
      const resolver = bookingResolver({ ...context, offers });
      const blank = { ...filled, requestForms: bookingDefaults('2026-12-04', offers).requestForms };
      const { errors } = await resolve(resolver, blank);
      expect(message(errors, 'requestForms.0.file')).toBe('Attach the lab’s request form, filled in');
      expect(message(errors, 'requestForms.1.answers.po')).toBe('Answer this question');

      const done = {
        ...blank,
        requestForms: [
          { ...blank.requestForms[0]!, file: pdf },
          { ...blank.requestForms[1]!, answers: { po: 'PO-1', finish: [] } },
        ],
      };
      const result = await resolve(resolver, done);
      expect(result.errors).toEqual({});
      expect((result.values as CreateBookingBody).requestForms).toEqual([
        { material: 'TMT bars', fileId: FILLED },
        { material: 'PVC pipes', answers: { po: 'PO-1', finish: [] } },
      ]);
    });
  });
});

describe('booking draft', () => {
  const fields: FormField[] = [
    { id: 'po', label: 'PO number', type: 'short_text', required: true },
    { id: 'cond', label: 'Condition', type: 'select', required: true, options: ['Good', 'Sealed'] },
    { id: 'finish', label: 'Finish', type: 'checkboxes', required: false, options: ['Painted', 'Galvanised'] },
  ];
  const offers = [material({ formFields: fields })];
  const today = '2026-12-01';
  const defaults = bookingDefaults('2026-12-04', offers);
  const typed: BookingFormValues = {
    ...defaults,
    itemName: 'TMT bars',
    batchNo: 'HT-1',
    hazardClass: 'flammable' as const,
    requestedDate: '2026-12-05',
    slotId: SLOT,
    documents: [doc],
    requestForms: [{ key: 'tmt bars', method: 'pdf', file: pdf, answers: { po: 'PO-7', cond: 'Sealed', finish: ['Painted'] } }],
  };
  const usable = new Set([FILLED, DOC]);
  const saved = () => JSON.parse(JSON.stringify(toBookingDraftData(typed, offers))) as unknown;
  const withFields = (formFields: FormField[]) => [material({ formFields })];

  it('keeps what was typed and answered and the uploaded files by reference, never the slot', () => {
    const data = toBookingDraftData(typed, offers);
    expect(data).toMatchObject({ itemName: 'TMT bars', batchNo: 'HT-1', hazardClass: 'flammable', requestedDate: '2026-12-05' });
    expect(data).not.toHaveProperty('slotId');
    expect(data.documents).toEqual([doc]);
    const forms = data.requestForms as Record<string, { method: string; answers: object; file?: unknown }>;
    expect(Object.keys(forms)).toEqual(['tmt bars']);
    expect(forms['tmt bars']!.method).toBe('pdf');
    expect(forms['tmt bars']!.file).toEqual(pdf);
    expect(Object.keys(forms['tmt bars']!.answers)).toEqual(['po', 'cond', 'finish']);
    expect(draftFileIds(saved())).toEqual([FILLED, DOC]);
  });

  it('brings back only the files that can still be used, and names the others', () => {
    const lost = restoreBookingDraft(defaults, saved(), offers, today, new Set([DOC]));
    expect(lost.values.requestForms[0]!.file).toBeNull();
    expect(lost.values.documents).toEqual([doc]);
    expect(lost.lostFiles).toEqual(['request.pdf']);
    // A reference of the wrong kind is not a file of this form.
    const wrongKind = saved() as { documents: { kind: string }[] };
    wrongKind.documents[0]!.kind = 'report_pdf';
    expect(draftFileIds(wrongKind)).toEqual([FILLED]);
    expect(restoreBookingDraft(defaults, wrongKind, offers, today, usable).values.documents).toEqual([]);
  });

  it('matches questions whatever the order of their keys (the API stores the draft as jsonb)', () => {
    const reordered = saved() as { requestForms: Record<string, { answers: Record<string, { question: Record<string, unknown> }> }> };
    for (const entry of Object.values(reordered.requestForms['tmt bars']!.answers)) {
      const { label, type, required, options } = entry.question;
      entry.question = { type, options, required, label };
    }
    expect(restoreBookingDraft(defaults, reordered, offers, today).changedQuestions).toEqual([]);
  });

  it('brings everything back while the lab’s form is unchanged', () => {
    const { values, changedQuestions, lostFiles } = restoreBookingDraft(defaults, saved(), offers, today, usable);
    expect([changedQuestions, lostFiles]).toEqual([[], []]);
    expect(values).toMatchObject({ itemName: 'TMT bars', batchNo: 'HT-1', hazardClass: 'flammable', requestedDate: '2026-12-05', slotId: '' });
    expect(values.documents).toEqual([doc]);
    expect(values.requestForms).toEqual([
      { key: 'tmt bars', method: 'pdf', file: pdf, answers: { po: 'PO-7', cond: 'Sealed', finish: ['Painted'] } },
    ]);
  });

  it('leaves out each answer whose question the lab changed or removed since', () => {
    const variants: [string, FormField[]][] = [
      ['label', [{ ...fields[0]!, label: 'Order number' }, fields[1]!, fields[2]!]],
      ['required', [{ ...fields[0]!, required: false }, fields[1]!, fields[2]!]],
      ['type', [{ ...fields[0]!, type: 'long_text' }, fields[1]!, fields[2]!]],
    ];
    for (const [what, changed] of variants) {
      const { values, changedQuestions } = restoreBookingDraft(bookingDefaults('2026-12-04', withFields(changed)), saved(), withFields(changed), today);
      expect(changedQuestions, what).toHaveLength(1);
      expect(values.requestForms[0]!.answers.po, what).toBe('');
      expect(values.requestForms[0]!.answers.cond, what).toBe('Sealed');
    }

    const moreOptions = withFields([fields[0]!, { ...fields[1]!, options: ['Good', 'Sealed', 'Wet'] }, fields[2]!]);
    const options = restoreBookingDraft(bookingDefaults('2026-12-04', moreOptions), saved(), moreOptions, today);
    expect(options.changedQuestions).toEqual(['Condition']);
    expect(options.values.requestForms[0]!.answers).toMatchObject({ po: 'PO-7', cond: '' });

    const fewer = withFields([fields[0]!, fields[1]!]);
    const removed = restoreBookingDraft(bookingDefaults('2026-12-04', fewer), saved(), fewer, today);
    expect(removed.changedQuestions).toEqual(['Finish']);
    expect(removed.values.requestForms[0]!.answers).toEqual({ po: 'PO-7', cond: 'Sealed' });
  });

  it('keeps each material’s answers apart and names the material of a changed question', () => {
    const two = [material({ formFields: fields }), material({ key: 'pvc pipes', name: 'PVC pipes', formFields: fields })];
    const values: BookingFormValues = {
      ...bookingDefaults('2026-12-04', two),
      requestForms: [
        { key: 'tmt bars', method: 'form', file: null, answers: { po: 'PO-TMT', cond: '', finish: [] } },
        { key: 'pvc pipes', method: 'form', file: null, answers: { po: 'PO-PVC', cond: '', finish: [] } },
      ],
    };
    const data = JSON.parse(JSON.stringify(toBookingDraftData(values, two))) as unknown;
    const changed = [two[0]!, { ...two[1]!, formFields: [{ ...fields[0]!, label: 'Order no.' }, fields[1]!, fields[2]!] }];
    const restored = restoreBookingDraft(bookingDefaults('2026-12-04', changed), data, changed, today);
    expect(restored.values.requestForms.map((form) => form.answers.po)).toEqual(['PO-TMT', '']);
    expect(restored.changedQuestions).toEqual(['Order no. (PVC pipes)']);
  });

  it('drops an arrival date that has passed and ignores junk', () => {
    expect(restoreBookingDraft(defaults, saved(), offers, '2026-12-05').values.requestedDate).toBe('2026-12-04');
    for (const junk of [null, 'text', [1, 2], { itemName: 5, hazardClass: 'radioactive', requestForms: { 'tmt bars': 'bare' } }]) {
      const { values } = restoreBookingDraft(defaults, junk, offers, today);
      expect(values.itemName).toBe('');
      expect(values.hazardClass).toBe('none');
      expect(values.requestForms).toEqual(defaults.requestForms);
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
