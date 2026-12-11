import { describe, expect, it } from 'vitest';
import { createBookingBodySchema, type FormField, type PublicTest } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import {
  blankSample,
  bookingDefaults,
  bookingResolver,
  cancelResolver,
  draftFileIds,
  formPathOf,
  initialSamples,
  materialOffers,
  rejectResolver,
  requestFormMethodOf,
  restoreBookingDraft,
  samplePrices,
  toBookingDraftData,
  type BookingFormContext,
  type BookingFormValues,
  type MaterialOffer,
} from './forms';

const LAB = '0b8f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a11';
const TENSILE = '1c9f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a22';
const BEND = '1c9f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a23';
const SETTING = '1c9f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a24';
const FILE = '3e1f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a44';
const FILLED = '4f2f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a55';
const DOC = '5a3f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a66';
const TODAY = '2026-06-15';
/** The buyer's filled request form and a drawing, uploaded when picked. */
const pdf = { id: FILLED, kind: 'test_request_form' as const, name: 'request.pdf', sizeBytes: 8, contentType: 'application/pdf' };
const doc = { id: DOC, kind: 'booking_doc' as const, name: 'drawing.png', sizeBytes: 9, contentType: 'image/png' };
const labPdf = { id: FILE, kind: 'request_form_template' as const, name: 'trf.pdf', sizeBytes: 10, contentType: 'application/pdf' };

const formFields: FormField[] = [
  { id: 'po', label: 'PO number', type: 'short_text', required: true },
  { id: 'finish', label: 'Finish', type: 'checkboxes', required: false, options: ['Painted', 'Galvanised'] },
];

const test = (id: string, product: string, parameter: string, pricePaise: number | null = 180_000): PublicTest => ({
  id,
  product,
  parameter,
  discipline: 'Mechanical',
  method: 'IS 1786',
  range: null,
  pricePaise,
  tatDays: 3,
  minQty: null,
  sampleConditions: null,
  isAccredited: true,
});
const tests = [test(TENSILE, 'TMT bars', 'Tensile strength'), test(BEND, 'TMT bars', 'Bend test', null), test(SETTING, 'Cement', 'Setting time', 90_000)];

/** TMT bars: PDF or online form; cement: no request form. */
const offers: MaterialOffer[] = materialOffers({
  tests,
  materialForms: [{ key: 'tmt bars', material: 'TMT bars', requestForm: labPdf, onlineForm: { fields: formFields } }],
});

const context = (over: Partial<BookingFormContext> = {}): BookingFormContext => ({
  labSiteId: LAB,
  offers,
  sampleFieldRules: { grade: 'optional', quantity: 'optional' },
  holidays: ['2026-06-20'],
  today: TODAY,
  ...over,
});

const tmt = (over: Partial<ReturnType<typeof blankSample>> = {}) => ({
  ...blankSample(offers[0], [TENSILE]),
  name: 'TMT bars, 16 mm',
  grade: 'Fe 550D',
  requestForm: { method: 'pdf' as const, files: [pdf], answers: {} },
  ...over,
});
const cement = () => ({ ...blankSample(offers[1], [SETTING]), name: 'OPC 53' });
const values = (over: Partial<BookingFormValues> = {}): BookingFormValues => ({
  ...bookingDefaults('2026-06-18', [tmt(), cement()]),
  documents: [doc],
  ...over,
});

describe('booking form', () => {
  it('builds a body the contract accepts: one entry per sample, files by id, answers only for an online form', async () => {
    const { values: body, errors } = await resolve(bookingResolver(context()), values());
    expect(errors).toEqual({});
    expect(createBookingBodySchema.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({
      labSiteId: LAB,
      requestedDate: '2026-06-18',
      documentFileIds: [DOC],
      samples: [
        { name: 'TMT bars, 16 mm', grade: 'Fe 550D', scopeLineIds: [TENSILE], requestForm: { fileIds: [FILLED] } },
        { name: 'OPC 53', scopeLineIds: [SETTING], requestForm: { fileIds: [] } },
      ],
    });
    expect((body as { samples: { requestForm: { answers?: unknown } }[] }).samples[0]!.requestForm.answers).toBeUndefined();
  });

  it('wants a name and at least one test for every sample', async () => {
    const { errors } = await resolve(bookingResolver(context()), values({ samples: [tmt({ name: ' ', testIds: [] })] }));
    expect(message(errors, 'samples.0.name')).toBe('Name the sample');
    expect(message(errors, 'samples.0.testIds')).toBe('Choose at least one test');
  });

  it('asks for grade and quantity only when the lab requires them', async () => {
    const strict = context({ sampleFieldRules: { grade: 'required', quantity: 'required' } });
    const { errors } = await resolve(bookingResolver(strict), values({ samples: [tmt({ grade: '' })] }));
    expect(message(errors, 'samples.0.grade')).toBe('This lab needs it');
    expect(message(errors, 'samples.0.quantity')).toBe('This lab needs it');
    expect((await resolve(bookingResolver(context()), values({ samples: [tmt({ grade: '' })] }))).errors).toEqual({});
  });

  it('wants an arrival date from tomorrow onwards that is not a lab holiday', async () => {
    expect(message((await resolve(bookingResolver(context()), values({ requestedDate: TODAY }))).errors, 'requestedDate')).toBe(
      'Pick an arrival date from tomorrow onwards.',
    );
    expect(message((await resolve(bookingResolver(context()), values({ requestedDate: '2026-06-20' }))).errors, 'requestedDate')).toBe(
      'The lab is closed that day. Pick another date.',
    );
  });

  it('needs the filled request form, or the answers, only where the lab has a form', async () => {
    const noPdf = await resolve(bookingResolver(context()), values({ samples: [tmt({ requestForm: { method: 'pdf', files: [], answers: {} } }), cement()] }));
    expect(message(noPdf.errors, 'samples.0.requestForm.files')).toBe('Attach the lab’s request form, filled in');
    expect(message(noPdf.errors, 'samples.1')).toBeUndefined();
    const online = tmt({ requestForm: { method: 'form', files: [], answers: { po: '', finish: [] } } });
    const missing = await resolve(bookingResolver(context()), values({ samples: [online] }));
    expect(message(missing.errors, 'samples.0.requestForm.answers.po')).toBeDefined();
    const answered = tmt({ requestForm: { method: 'form', files: [pdf], answers: { po: 'PO-1', finish: [] } } });
    const sent = await resolve(bookingResolver(context()), values({ samples: [answered] }));
    expect(sent.errors).toEqual({});
    // The PDF picked before switching to the online form is not sent.
    expect((sent.values as { samples: { requestForm: unknown }[] }).samples[0]!.requestForm).toEqual({ fileIds: [], answers: { po: 'PO-1', finish: [] } });
  });

  it('uses the one form offered, or what the buyer picked when the lab offers both', () => {
    expect(requestFormMethodOf(offers[0], 'pdf')).toBe('pdf');
    expect(requestFormMethodOf(offers[0], 'form')).toBe('form');
    expect(requestFormMethodOf(offers[1], 'form')).toBeNull();
    expect(requestFormMethodOf({ ...offers[0]!, formFields: null }, 'form')).toBe('pdf');
  });

  it('opens with one sample per product of the tests picked on the lab page', () => {
    const samples = initialSamples(offers, [TENSILE, SETTING, BEND]);
    expect(samples.map((sample) => [sample.material, sample.testIds])).toEqual([
      ['tmt bars', [TENSILE, BEND]],
      ['cement', [SETTING]],
    ]);
    expect(samples[0]!.requestForm.answers).toEqual({ po: '', finish: [] });
    expect(initialSamples(offers, [])).toHaveLength(1);
  });

  it('prices each sample from the lab’s tests, a price on request as null', () => {
    expect(samplePrices({ samples: [tmt({ testIds: [TENSILE, BEND] }), cement()] }, tests)).toEqual([[180_000, null], [90_000]]);
  });

  it('maps the API’s field names to the form’s', () => {
    expect(formPathOf('samples.1.scopeLineIds')).toBe('samples.1.testIds');
    expect(formPathOf('samples.0.requestForm.fileIds')).toBe('samples.0.requestForm.files');
    expect(formPathOf('requestedDate')).toBe('requestedDate');
  });
});

describe('booking draft', () => {
  const usable = new Set([FILLED, DOC]);
  const fresh = () => bookingDefaults('2026-06-18', [blankSample()]);

  it('keeps every sample with its uploads by reference, and brings it all back', () => {
    const data = JSON.parse(JSON.stringify(toBookingDraftData(values(), offers)));
    expect(draftFileIds(data).sort()).toEqual([FILLED, DOC].sort());
    const { values: back, changedQuestions, lostFiles } = restoreBookingDraft(fresh(), data, offers, TODAY, usable);
    expect(changedQuestions).toEqual([]);
    expect(lostFiles).toEqual([]);
    expect(back.samples.map((sample) => [sample.name, sample.material, sample.testIds, sample.requestForm.files])).toEqual([
      ['TMT bars, 16 mm', 'tmt bars', [TENSILE], [pdf]],
      ['OPC 53', 'cement', [SETTING], []],
    ]);
    expect(back.documents).toEqual([doc]);
    expect(back.requestedDate).toBe('2026-06-18');
  });

  it('names the files that can no longer be used and leaves them out', () => {
    const data = JSON.parse(JSON.stringify(toBookingDraftData(values(), offers)));
    const { values: back, lostFiles } = restoreBookingDraft(fresh(), data, offers, TODAY, new Set([DOC]));
    expect(lostFiles).toEqual(['request.pdf']);
    expect(back.samples[0]!.requestForm.files).toEqual([]);
  });

  it('leaves out answers to questions the lab changed since, and tests it no longer offers', () => {
    const answered = tmt({ testIds: [TENSILE], requestForm: { method: 'form', files: [], answers: { po: 'PO-7', finish: ['Painted'] } } });
    const data = JSON.parse(JSON.stringify(toBookingDraftData(values({ samples: [answered] }), offers)));
    data.samples[0].testIds.push('9e9f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a99');
    const changed = materialOffers({
      tests,
      materialForms: [
        {
          key: 'tmt bars',
          material: 'TMT bars',
          requestForm: null,
          onlineForm: { fields: [formFields[0]!, { ...formFields[1]!, options: ['Painted', 'Oiled'] }] },
        },
      ],
    });
    const { values: back, changedQuestions } = restoreBookingDraft(fresh(), data, changed, TODAY, usable);
    expect(back.samples[0]!.testIds).toEqual([TENSILE]);
    expect(back.samples[0]!.requestForm.answers).toEqual({ po: 'PO-7', finish: [] });
    expect(changedQuestions).toEqual(['Finish (TMT bars)']);
  });

  it('drops an arrival date that has passed and ignores junk', () => {
    const { values: back } = restoreBookingDraft(fresh(), { requestedDate: TODAY, hazardClass: 'radioactive', samples: 'x' }, offers, TODAY, usable);
    expect(back.requestedDate).toBe('2026-06-18');
    expect(back.hazardClass).toBe('none');
    expect(back.samples).toHaveLength(1);
    expect(restoreBookingDraft(fresh(), null, offers, TODAY).values.samples).toHaveLength(1);
  });
});

describe('reject form', () => {
  it('takes a reason with an optional note', async () => {
    const { values: body, errors } = await resolve(rejectResolver, { reason: 'no_capacity' as const, note: '' });
    expect(errors).toEqual({});
    expect(body).toEqual({ reason: 'no_capacity' });
  });

  it('needs a note for "other"', async () => {
    const { errors } = await resolve(rejectResolver, { reason: 'other' as const, note: '  ' });
    expect(message(errors, 'note')).toBe('Say why');
  });
});

describe('cancel form', () => {
  it('needs a reason', async () => {
    expect(message((await resolve(cancelResolver, { reason: '' })).errors, 'reason')).toBe('Required');
    expect((await resolve(cancelResolver, { reason: 'No longer needed' })).values).toEqual({ reason: 'No longer needed' });
  });
});
