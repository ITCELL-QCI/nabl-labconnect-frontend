/** What each printed sample slip says, from `GET /bookings/:id/slips`, plus the packing instructions. */
import type { SampleSlips } from '@/contract';
import type { SampleSlipProps } from '@/components/booking';
import { HAZARD_LABEL } from '@/features/booking/labels';

/** Props for one `SampleSlip` per sample, in sample order. */
export function slipProps(data: SampleSlips): Omit<SampleSlipProps, 'className'>[] {
  const count = data.slips.length;
  const item = data.grade ? `${data.itemName}, ${data.grade}` : data.itemName;
  return [...data.slips]
    .sort((a, b) => a.seq - b.seq)
    .map((slip) => ({
      bookingCode: data.bookingCode,
      sampleRef: slip.sampleRef,
      index: slip.seq,
      count,
      batch: data.batchNo,
      item,
      tests: data.tests,
      deliverTo: { name: data.deliverTo.labName, address: data.deliverTo.address, hours: data.deliverTo.receivingHours },
      hazard: HAZARD_LABEL[data.hazardClass],
    }));
}

/** Packing instructions printed under the slips; a hazardous sample gets one more line. */
export function packingInstructions(data: Pick<SampleSlips, 'hazardClass' | 'deliverTo' | 'slips'>): string[] {
  const lines = [
    `Pack ${data.slips.length === 1 ? 'the sample in its own container' : `each of the ${data.slips.length} samples in its own container`} and seal it.`,
    'Attach one slip to each container, on the container itself, not only on the outer box.',
    'If you can’t print, write the sample reference and the batch clearly on each container.',
    'Pack the containers so they cannot leak, break or move about in transit.',
    `Deliver to ${data.deliverTo.labName} during receiving hours: ${data.deliverTo.receivingHours}.`,
  ];
  if (data.hazardClass !== 'none') {
    lines.push(
      `Hazard: ${HAZARD_LABEL[data.hazardClass].toLowerCase()}. Label the outer package with the hazard and include the safety data sheet.`,
    );
  }
  return lines;
}
