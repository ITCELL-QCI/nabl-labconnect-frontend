import { describe, expect, it } from 'vitest';
import type { SampleSlips } from '@/contract';
import { messageAt, resolve } from '@/lib/form-testing';
import {
  dispatchDefaults,
  dispatchResolver,
  toUpdateDispatchBody,
  updateDispatchDefaults,
  updateDispatchResolver,
  type DispatchFormValues,
} from './forms';
import { packingInstructions, slipProps } from './slips';

const booking = { dispatchMode: 'courier' as const, requestedDate: '2026-12-08' };

describe('record dispatch form', () => {
  it('starts with the booked mode and the booked date', () => {
    expect(dispatchDefaults(booking, '2026-12-03')).toEqual({
      mode: 'courier',
      courierName: '',
      awbNo: '',
      expectedArrival: '2026-12-08',
    });
    expect(dispatchDefaults(booking, '2026-12-10').expectedArrival).toBe('2026-12-10');
  });

  const courier: DispatchFormValues = {
    ...dispatchDefaults(booking, '2026-12-03'),
    courierName: 'Blue Dart',
    awbNo: '81234567890',
  };

  it('builds the courier body', async () => {
    const { values, errors } = await resolve(dispatchResolver, courier);
    expect(errors).toEqual({});
    expect(values).toEqual({
      mode: 'courier',
      courierName: 'Blue Dart',
      awbNo: '81234567890',
      expectedArrival: '2026-12-08',
    });
  });

  it('needs courier name and AWB for a courier, and drops them in person', async () => {
    const missing = await resolve(dispatchResolver, { ...courier, courierName: '', awbNo: ' ' });
    expect(messageAt(missing.errors, 'courierName')).toBe('Needed for a courier');
    expect(messageAt(missing.errors, 'awbNo')).toBe('Needed for a courier');
    const inPerson = await resolve(dispatchResolver, { ...courier, mode: 'in_person' as const });
    expect(inPerson.errors).toEqual({});
    expect((inPerson.values as { courierName?: string }).courierName).toBeUndefined();
  });

  it('asks for the arrival date', async () => {
    const { errors } = await resolve(dispatchResolver, { ...courier, expectedArrival: '' });
    expect(messageAt(errors, 'expectedArrival')).toBeTruthy();
  });
});

describe('update dispatch form', () => {
  const current = { courierName: 'Blue Dart', awbNo: '81234567890', expectedArrival: '2026-12-08' };

  it('sends only what changed', async () => {
    const values = { ...updateDispatchDefaults(current), awbNo: '81234567899' };
    expect(toUpdateDispatchBody(values, current)).toEqual({ awbNo: '81234567899' });
    const { values: body, errors } = await resolve(updateDispatchResolver(current), values);
    expect(errors).toEqual({});
    expect(body).toEqual({ awbNo: '81234567899' });
  });

  it('refuses an unchanged form', async () => {
    const { errors } = await resolve(updateDispatchResolver(current), updateDispatchDefaults(current));
    expect(JSON.stringify(errors)).toContain('Send at least one field');
  });

  it('refuses a cleared AWB', async () => {
    const { errors } = await resolve(updateDispatchResolver(current), { ...updateDispatchDefaults(current), awbNo: '' });
    expect(messageAt(errors, 'awbNo')).toBe('Required');
  });
});

describe('sample slips', () => {
  const data: SampleSlips = {
    bookingId: '00000000-0000-4000-8000-000000000001',
    bookingCode: 'LS-24811',
    hazardClass: 'none',
    deliverTo: { labName: 'Sigma Labs', address: 'Plot 4, Pune', receivingHours: 'Mon to Sat, 10 am to 6 pm' },
    slips: [
      {
        sampleId: '00000000-0000-4000-8000-000000000003',
        seq: 2,
        sampleRef: 'LS-24811-S2',
        name: 'MS plate, 10 mm',
        grade: null,
        quantity: null,
        tests: ['Chemical composition'],
      },
      {
        sampleId: '00000000-0000-4000-8000-000000000002',
        seq: 1,
        sampleRef: 'LS-24811-S1',
        name: 'TMT bars, 16 mm',
        grade: 'Fe 500D',
        quantity: '3 pieces × 600 mm',
        tests: ['Tensile strength', 'Bend test'],
      },
    ],
  };

  it('makes one slip per sample in order, with what the slip prints', () => {
    const slips = slipProps(data);
    expect(slips.map((slip) => slip.sampleRef)).toEqual(['LS-24811-S1', 'LS-24811-S2']);
    expect(slips[0]).toEqual({
      bookingCode: 'LS-24811',
      sampleRef: 'LS-24811-S1',
      index: 1,
      count: 2,
      item: 'TMT bars, 16 mm, Fe 500D',
      quantity: '3 pieces × 600 mm',
      tests: ['Tensile strength', 'Bend test'],
      deliverTo: { name: 'Sigma Labs', address: 'Plot 4, Pune', hours: 'Mon to Sat, 10 am to 6 pm' },
      hazard: 'None',
    });
    expect(slips[1]).toMatchObject({ item: 'MS plate, 10 mm', quantity: null, tests: ['Chemical composition'] });
  });

  it('adds a hazard line to the packing instructions only for a hazardous sample', () => {
    expect(packingInstructions(data).some((line) => line.startsWith('Hazard'))).toBe(false);
    const hazardous = packingInstructions({ ...data, hazardClass: 'corrosive' });
    expect(hazardous[hazardous.length - 1]).toMatch(/^Hazard: corrosive\./);
    expect(packingInstructions(data)[0]).toBe('Pack each of the 2 samples in its own container and seal it.');
  });
});
