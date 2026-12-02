'use client';

import { useState, type ReactNode } from 'react';
import {
  NextActionBox,
  PriceBreakdown,
  ProgressTrack,
  SampleSlip,
  SampleSlipSheet,
  StatusChip,
  Timeline,
  type NextActionTone,
} from '@/components/booking';
import {
  Button,
  ButtonLink,
  Chip,
  FilterChip,
  FilterRow,
  Icon,
  KeyValue,
  Modal,
  Panel,
  PanelBody,
  PanelHeader,
  Table,
  Td,
  Th,
  TwoColumn,
  useToast,
} from '@/components/ui';
import { formatDate, formatDateTime, formatINR, plural, timeLeft } from '@/lib/format';
import { BOOKINGS, BUYER_ORG, NOW, bookingTests, labById, totals, type DemoBooking } from './seed';

const DAY = 86_400_000;

interface NextAction {
  title: ReactNode;
  text?: ReactNode;
  actions?: ReactNode;
  tone?: NextActionTone;
}

/** The buyer's next-action box per status, with the prototype's wording adjusted to PLAN section 1. */
function buyerNextAction(booking: DemoBooking, act: (what: string) => void, showSlips: () => void): NextAction {
  const lab = labById(booking.labId);
  const total = formatINR(totals(booking).totalPaise);
  switch (booking.status) {
    case 'REQUESTED':
      return {
        tone: 'calm',
        title: `Waiting for ${lab.name}`,
        text: `The lab replies within ${timeLeft(booking.labRespondBy, NOW)}. If it doesn’t, the request expires and we suggest other labs.`,
        actions: <Button onClick={() => act('Withdraw request')}>Withdraw request</Button>,
      };
    case 'COUNTERED':
      return {
        title: 'The lab proposed changes',
        text: booking.counter ? (
          <>
            New arrival date: <b>{formatDate(booking.counter.arrival)}</b> · price change:{' '}
            <b>{formatINR(booking.counter.priceAdjustmentPaise, { signed: true })}</b>
            <br />“{booking.counter.note}”
            <br />
            Reply within {timeLeft(booking.counter.respondBy, NOW)}.
          </>
        ) : null,
        actions: (
          <>
            <Button variant="primary" onClick={() => act('Accept changes')}>
              Accept changes
            </Button>
            <Button onClick={() => act('Decline')}>Decline</Button>
          </>
        ),
      };
    case 'ACCEPTED':
      return {
        title: `Pay ${total} to confirm`,
        text: `${lab.name} accepted. Pay by ${formatDateTime(booking.payBy)} (${timeLeft(booking.payBy, NOW)}) or the slot is released. Your money is held until the report is released.`,
        actions: (
          <>
            <Button variant="primary" onClick={() => act('Pay now')}>
              Pay now
            </Button>
            <Button onClick={() => act('Cancel booking')}>Cancel booking</Button>
          </>
        ),
      };
    case 'PAID':
      return {
        title: 'Print the sample slips and send the sample',
        text: `Attach one slip to each of the ${plural(booking.sampleCount, 'container')}, then record how you sent it. Due at the lab on ${formatDate(booking.expectedArrival)}.`,
        actions: (
          <>
            <Button onClick={showSlips}>
              <Icon name="print" size={16} /> Print sample slips
            </Button>
            <Button variant="primary" onClick={() => act('Record dispatch')}>
              <Icon name="truck" size={16} /> Record dispatch
            </Button>
            <Button variant="danger" onClick={() => act('Cancel booking')}>
              Cancel booking
            </Button>
          </>
        ),
      };
    case 'SHIPPED':
    case 'AWAITING_DROP':
      return {
        tone: 'calm',
        title: booking.status === 'SHIPPED' ? 'On its way to the lab' : 'Drop the sample at the lab',
        text: `The lab checks it in against this booking when it arrives (${formatDate(booking.dispatch?.eta)}).`,
        actions: <Button onClick={showSlips}>View sample slips</Button>,
      };
    case 'IN_TESTING': {
      const longest = Math.max(...bookingTests(booking).map((test) => test.tatDays));
      const due = booking.intake ? Date.parse(booking.intake.at) + longest * DAY : null;
      return { tone: 'calm', title: 'Testing in progress', text: `Report expected by ${formatDate(due)}.` };
    }
    case 'RELEASED':
      return {
        title: 'Your report is ready',
        text: `Released on ${formatDate(booking.report?.at)}, ULR ${booking.report?.ulr}. Raise a dispute until ${formatDate(booking.report?.disputeUntil)} if something looks wrong.`,
        actions: (
          <>
            <Button variant="primary" onClick={() => act('Download report')}>
              Download report
            </Button>
            <Button onClick={() => act('Create share link')}>Create share link</Button>
            <Button onClick={() => act('Raise a dispute')}>Raise a dispute</Button>
          </>
        ),
      };
    default:
      return { tone: 'calm', title: booking.status };
  }
}

/** A full booking page for the buyer, built only from shared components and demo data. */
export function BookingDetailDemo({ backHref = '/dev/components' }: { backHref?: string }) {
  const [code, setCode] = useState('LS-24802');
  const [slipsOpen, setSlipsOpen] = useState(false);
  const { toast } = useToast();
  const booking = BOOKINGS.find((entry) => entry.code === code) ?? BOOKINGS[0];
  const lab = labById(booking.labId);
  const tests = bookingTests(booking);
  const amounts = totals(booking);
  const next = buyerNextAction(
    booking,
    (what) => toast(`${what}: demo only, nothing was sent.`),
    () => setSlipsOpen(true),
  );

  return (
    <>
      <FilterRow role="group" aria-label="Demo booking">
        {BOOKINGS.map((entry) => (
          <FilterChip key={entry.code} on={entry.code === booking.code} onClick={() => setCode(entry.code)}>
            {entry.code} · {entry.status}
          </FilterChip>
        ))}
      </FilterRow>

      <ButtonLink href={backHref} variant="link">
        <Icon name="back" size={16} /> Back
      </ButtonLink>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-[10px]">
        <h1>{booking.code}</h1>
        <StatusChip status={booking.status} viewer="buyer" />
      </div>
      <p className="mt-1 text-muted">
        {booking.item} · batch {booking.batch} · {BUYER_ORG} → {lab.name}
      </p>

      <Panel className="mt-4">
        <PanelBody>
          <ProgressTrack status={booking.status} times={booking.stageTimes} />
        </PanelBody>
      </Panel>

      <NextActionBox key={booking.code} title={next.title} actions={next.actions} tone={next.tone}>
        {next.text}
      </NextActionBox>

      <TwoColumn>
        <div>
          <Panel>
            <PanelHeader>
              <h2>Tests</h2>
            </PanelHeader>
            <Table>
              <thead>
                <tr>
                  <Th>Test</Th>
                  <Th>Method</Th>
                  <Th num>Per sample</Th>
                  <Th num>TAT</Th>
                </tr>
              </thead>
              <tbody>
                {tests.map((test) => (
                  <tr key={test.id}>
                    <Td>
                      {test.parameter}
                      <div className="text-[13px] text-muted">{test.product}</div>
                    </Td>
                    <Td className="text-[13px]">{test.method}</Td>
                    <Td num>{formatINR(test.pricePaise)}</Td>
                    <Td num>{test.tatDays} d</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Panel>
          <Panel>
            <PanelHeader>
              <h2>Sample</h2>
            </PanelHeader>
            <PanelBody>
              <KeyValue
                items={[
                  { label: 'Item', value: `${booking.item}, ${booking.grade}` },
                  { label: 'Batch', value: booking.batch },
                  { label: 'Samples', value: `${booking.sampleCount} × ${booking.quantity}` },
                  { label: 'Hazard class', value: booking.hazard },
                  { label: 'Sent by', value: booking.mode === 'in_person' ? 'Buyer, in person' : 'Buyer’s own courier' },
                  { label: 'Expected at lab', value: `${formatDate(booking.expectedArrival)}, ${booking.slot}` },
                  booking.dispatch && {
                    label: 'Dispatch',
                    value: `${booking.dispatch.courier ? `${booking.dispatch.courier}, AWB ${booking.dispatch.awb}` : 'In person'}; due ${formatDate(booking.dispatch.eta)}`,
                  },
                  booking.intake && {
                    label: 'Intake',
                    value: (
                      <>
                        Accepted by {booking.intake.by}, {formatDateTime(booking.intake.at)}
                        <br />
                        Lab Sample ID: {booking.intake.labSampleIds.join(', ')}
                      </>
                    ),
                  },
                ]}
              />
            </PanelBody>
          </Panel>
        </div>
        <div>
          <Panel>
            <PanelHeader>
              <h2>Payment</h2>
              {booking.payment ? <Chip tone="good">Paid</Chip> : null}
            </PanelHeader>
            <PanelBody>
              <PriceBreakdown
                {...amounts}
                priceAdjustmentPaise={booking.priceAdjustmentPaise}
                labNetPaise={undefined}
                platformRevenuePaise={undefined}
              />
              {booking.payment ? (
                <p className="mt-[10px] text-[13px] text-muted">
                  Paid {formatDateTime(booking.payment.at)} by {booking.payment.method} · {booking.payment.reference}. Held
                  until the report is released.
                </p>
              ) : null}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader>
              <h2>Activity</h2>
            </PanelHeader>
            <PanelBody>
              <Timeline events={[...booking.events].reverse()} />
            </PanelBody>
          </Panel>
        </div>
      </TwoColumn>

      <Modal
        open={slipsOpen}
        onClose={() => setSlipsOpen(false)}
        title="Sample slips"
        footer={
          <>
            <Button onClick={() => window.print()}>
              <Icon name="print" size={16} /> Print
            </Button>
            <Button variant="primary" onClick={() => setSlipsOpen(false)}>
              Done
            </Button>
          </>
        }
      >
        <p className="mb-3 text-[13px] text-muted">
          Print and attach one slip to each container. If you can’t print, write the sample reference and batch clearly
          on the container.
        </p>
        <SampleSlipSheet>
          {Array.from({ length: booking.sampleCount }, (_, index) => (
            <SampleSlip
              key={index}
              bookingCode={booking.code}
              index={index + 1}
              count={booking.sampleCount}
              batch={booking.batch}
              item={booking.item}
              tests={tests.map((test) => test.parameter)}
              deliverTo={{ name: lab.name, address: lab.address, hours: lab.hours }}
              hazard={booking.hazard}
            />
          ))}
        </SampleSlipSheet>
      </Modal>
    </>
  );
}
