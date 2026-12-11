/**
 * Recording the dispatch and correcting it afterwards. Every sample goes in one shipment. After
 * dispatch only the courier name, the AWB and the expected arrival can change.
 */
import type { Path } from 'react-hook-form';
import {
  recordDispatchBodySchema,
  updateDispatchBodySchema,
  type Dispatch,
  type DispatchMode,
  type UpdateDispatchBody,
} from '@/contract';
import { contractResolver, textOrNull } from '@/lib/forms';

export interface DispatchFormValues {
  mode: DispatchMode;
  courierName: string;
  awbNo: string;
  expectedArrival: string;
}

export const DISPATCH_FIELDS = ['mode', 'courierName', 'awbNo', 'expectedArrival'] as const satisfies readonly Path<DispatchFormValues>[];

/** The mode is the one chosen at booking time, and the arrival the booked date (or today, if that has passed). */
export function dispatchDefaults(booking: { dispatchMode: DispatchMode; requestedDate: string }, today: string): DispatchFormValues {
  return {
    mode: booking.dispatchMode,
    courierName: '',
    awbNo: '',
    expectedArrival: booking.requestedDate > today ? booking.requestedDate : today,
  };
}

export function toDispatchBody(values: DispatchFormValues) {
  const courier = values.mode === 'courier';
  return {
    mode: values.mode,
    courierName: courier ? (textOrNull(values.courierName) ?? undefined) : undefined,
    awbNo: courier ? (textOrNull(values.awbNo) ?? undefined) : undefined,
    expectedArrival: values.expectedArrival,
  };
}

export const dispatchResolver = contractResolver(recordDispatchBodySchema, toDispatchBody);

/* ---------- correcting the dispatch ---------- */

export interface UpdateDispatchFormValues {
  courierName: string;
  awbNo: string;
  expectedArrival: string;
}

export const UPDATE_DISPATCH_FIELDS = ['courierName', 'awbNo', 'expectedArrival'] as const satisfies readonly Path<UpdateDispatchFormValues>[];

export function updateDispatchDefaults(dispatch: Pick<Dispatch, 'courierName' | 'awbNo' | 'expectedArrival'>): UpdateDispatchFormValues {
  return { courierName: dispatch.courierName ?? '', awbNo: dispatch.awbNo ?? '', expectedArrival: dispatch.expectedArrival };
}

/**
 * Only what changed is sent. An unchanged form becomes an empty body, which the contract refuses
 * with "Send at least one field". A cleared courier name or AWB is sent as typed, so the schema
 * says it is required.
 */
export function toUpdateDispatchBody(
  values: UpdateDispatchFormValues,
  current: Pick<Dispatch, 'courierName' | 'awbNo' | 'expectedArrival'>,
): Partial<UpdateDispatchBody> {
  const body: Partial<UpdateDispatchBody> = {};
  if (values.courierName.trim() !== (current.courierName ?? '')) body.courierName = values.courierName;
  if (values.awbNo.trim() !== (current.awbNo ?? '')) body.awbNo = values.awbNo;
  if (values.expectedArrival !== current.expectedArrival) body.expectedArrival = values.expectedArrival;
  return body;
}

export function updateDispatchResolver(current: Pick<Dispatch, 'courierName' | 'awbNo' | 'expectedArrival'>) {
  return contractResolver(updateDispatchBodySchema, (values: UpdateDispatchFormValues) => toUpdateDispatchBody(values, current));
}
