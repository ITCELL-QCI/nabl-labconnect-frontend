/**
 * Demo content for the component showcase, taken from the prototype's seed data
 * (labs L1, L2, L3, L8 and bookings LS-24801 to LS-24809) and converted to the contract's
 * units: integer paise and ISO timestamps. Labs, people and amounts are fictional.
 */
import { DEFAULT_SETTINGS, computeAmounts, type BookingStatus } from '@/contract';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The prototype's "now": 1 Dec 2026, 10:00 am IST. Fixed so the page renders the same on every load. */
export const NOW = Date.parse('2026-12-01T10:00:00+05:30');
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

export const BUYER_SITE = { lat: 18.76, lng: 73.86, label: 'Chakan plant, Pune' };
export const BUYER_ORG = 'Apex Auto Components Pvt Ltd';

export interface DemoTest {
  id: string;
  discipline: string;
  product: string;
  parameter: string;
  method: string;
  pricePaise: number;
  tatDays: number;
  sampleNeeded: string;
}

export interface DemoLab {
  id: string;
  name: string;
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  certificate: string;
  validTo: string;
  disciplines: string[];
  rating: number;
  reviews: number;
  hours: string;
  status: 'active' | 'suspended';
  tests: DemoTest[];
}

type RawTest = [discipline: string, product: string, parameter: string, method: string, rupees: number, tatDays: number, sample: string];

function lab(base: Omit<DemoLab, 'tests'>, tests: RawTest[]): DemoLab {
  return {
    ...base,
    tests: tests.map(([discipline, product, parameter, method, rupees, tatDays, sampleNeeded], index) => ({
      id: `${base.id}-${index}`,
      discipline,
      product,
      parameter,
      method,
      pricePaise: rupees * 100,
      tatDays,
      sampleNeeded,
    })),
  };
}

export const LABS: DemoLab[] = [
  lab(
    {
      id: 'L1',
      name: 'Sigma Testing Laboratories',
      city: 'Ahmedabad',
      area: 'Naroda GIDC',
      address: 'Plot 214, Phase II, Naroda GIDC, Ahmedabad 382330',
      lat: 23.07,
      lng: 72.66,
      certificate: 'TC-7781',
      validTo: '2027-08-14',
      disciplines: ['Mechanical', 'Chemical'],
      rating: 4.6,
      reviews: 128,
      hours: 'Mon to Sat, 9:30 am to 6 pm',
      status: 'active',
    },
    [
      ['Mechanical', 'TMT steel bars', 'Tensile strength, proof stress, elongation', 'IS 1786:2008', 1800, 3, '3 pieces × 600 mm'],
      ['Mechanical', 'TMT steel bars', 'Bend and rebend test', 'IS 1786:2008', 900, 2, '2 pieces × 500 mm'],
      ['Chemical', 'Carbon and low-alloy steel', 'Chemical composition (C, Mn, S, P, Si)', 'IS 228 (spectrometric)', 2200, 2, '1 piece, 30 mm face'],
      ['Mechanical', 'Metallic materials', 'Rockwell hardness', 'IS 1586 (Part 1)', 600, 1, '1 piece'],
      ['Chemical', 'Paints and coatings', 'Lead content', 'IS 101 (Part 8)', 2500, 4, '100 g'],
      ['Mechanical', 'Coated steel parts', 'Neutral salt spray, 96 h', 'ASTM B117', 4800, 6, '3 panels'],
    ],
  ),
  lab(
    {
      id: 'L2',
      name: 'Deccan Materials Lab',
      city: 'Pune',
      area: 'Bhosari MIDC',
      address: 'J-118, MIDC Bhosari, Pune 411026',
      lat: 18.63,
      lng: 73.85,
      certificate: 'TC-6624',
      validTo: '2027-03-30',
      disciplines: ['Mechanical'],
      rating: 4.4,
      reviews: 86,
      hours: 'Mon to Sat, 9 am to 6 pm',
      status: 'active',
    },
    [
      ['Mechanical', 'TMT steel bars', 'Tensile strength, proof stress, elongation', 'IS 1786:2008', 1600, 2, '3 pieces × 600 mm'],
      ['Mechanical', 'Fasteners', 'Proof load and wedge tensile', 'IS 1367 (Part 3)', 2100, 3, '6 bolts'],
      ['Mechanical', 'Castings', 'Microstructure and nodularity', 'IS 7754', 1900, 3, '1 piece'],
      ['Mechanical', 'Metallic materials', 'Charpy impact at −20 °C', 'IS 1757', 1500, 3, '3 specimens'],
    ],
  ),
  lab(
    {
      id: 'L3',
      name: 'Coromandel Analytical Services',
      city: 'Chennai',
      area: 'Guindy',
      address: '14, SIDCO Industrial Estate, Guindy, Chennai 600032',
      lat: 13.01,
      lng: 80.21,
      certificate: 'TC-5530',
      validTo: '2027-11-02',
      disciplines: ['Chemical', 'Food', 'Environmental'],
      rating: 4.7,
      reviews: 210,
      hours: 'Mon to Fri, 9 am to 5:30 pm',
      status: 'active',
    },
    [
      ['Chemical', 'Carbon and low-alloy steel', 'Chemical composition (C, Mn, S, P, Si)', 'IS 228', 2000, 3, '1 piece'],
      ['Food', 'Packaged food', 'Moisture, ash and protein', 'FSSAI lab manual', 2400, 5, '500 g'],
      ['Environmental', 'Effluent water', 'pH, TSS, COD, BOD', 'IS 3025', 3200, 5, '2 litres'],
      ['Chemical', 'Paints and coatings', 'Lead content', 'IS 101 (Part 8)', 2300, 5, '100 g'],
    ],
  ),
  lab(
    {
      id: 'L6',
      name: 'Western India NDT Services',
      city: 'Thane',
      area: 'Wagle Estate',
      address: 'Unit 7, Road 16, Wagle Estate, Thane 400604',
      lat: 19.2,
      lng: 72.97,
      certificate: 'TC-4417',
      validTo: '2027-01-10',
      disciplines: ['Non-destructive'],
      rating: 4.2,
      reviews: 33,
      hours: 'Mon to Sat, 9 am to 7 pm',
      status: 'active',
    },
    [
      ['Non-destructive', 'Welded joints', 'Radiography', 'ASTM E94', 3500, 3, 'On joint'],
      ['Non-destructive', 'Forgings', 'Ultrasonic testing', 'ASTM A388', 2800, 2, '1 piece'],
      ['Non-destructive', 'Castings', 'Magnetic particle testing', 'ASTM E1444', 1600, 2, '1 piece'],
    ],
  ),
  lab(
    {
      id: 'L8',
      name: 'Shree Calibration and Testing',
      city: 'Ludhiana',
      area: 'Focal Point',
      address: 'C-71, Focal Point Phase VIII, Ludhiana 141010',
      lat: 30.9,
      lng: 75.85,
      certificate: 'TC-2205',
      validTo: '2027-02-01',
      disciplines: ['Mechanical'],
      rating: 4.0,
      reviews: 19,
      hours: 'Mon to Sat, 9 am to 6 pm',
      status: 'suspended',
    },
    [
      ['Mechanical', 'TMT steel bars', 'Tensile strength, proof stress, elongation', 'IS 1786:2008', 1400, 3, '3 pieces × 600 mm'],
      ['Mechanical', 'Fasteners', 'Proof load and wedge tensile', 'IS 1367 (Part 3)', 1800, 3, '6 bolts'],
    ],
  ),
];

export function labById(id: string): DemoLab {
  const found = LABS.find((entry) => entry.id === id);
  if (!found) throw new Error(`Unknown demo lab ${id}`);
  return found;
}

/** Straight-line distance from the buyer's site, in km (as the prototype computes it). */
export function distanceKm(target: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(target.lat - BUYER_SITE.lat);
  const dLng = rad(target.lng - BUYER_SITE.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(BUYER_SITE.lat)) * Math.cos(rad(target.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

export interface DemoEvent {
  id: string;
  at: string;
  actor: string;
  text: string;
}

export interface DemoBooking {
  code: string;
  labId: string;
  testIds: string[];
  item: string;
  grade: string;
  batch: string;
  sampleCount: number;
  quantity: string;
  hazard: string;
  mode: 'courier' | 'in_person';
  expectedArrival: string;
  slot: string;
  status: BookingStatus;
  createdAt: string;
  priceAdjustmentPaise: number;
  labRespondBy?: string;
  payBy?: string;
  counter?: { arrival: string; priceAdjustmentPaise: number; note: string; respondBy: string };
  payment?: { at: string; method: string; reference: string };
  dispatch?: { courier?: string; awb?: string; eta: string; at: string };
  intake?: { at: string; by: string; labSampleIds: string[] };
  report?: { ulr: string; at: string; disputeUntil: string };
  /** When each of the seven stages was reached, for the progress track. */
  stageTimes: (string | null)[];
  events: DemoEvent[];
}

type BookingInput = Omit<DemoBooking, 'hazard' | 'mode' | 'slot' | 'priceAdjustmentPaise' | 'events' | 'stageTimes'> &
  Partial<Pick<DemoBooking, 'hazard' | 'mode' | 'slot' | 'priceAdjustmentPaise'>> & {
    log: [offsetMs: number, actor: string, text: string][];
    accepted?: number;
  };

function booking(input: BookingInput): DemoBooking {
  const { log, accepted, ...rest } = input;
  return {
    hazard: 'None',
    mode: 'courier',
    slot: 'Morning, 10 am to 1 pm',
    priceAdjustmentPaise: 0,
    ...rest,
    stageTimes: [
      rest.createdAt,
      accepted === undefined ? null : iso(accepted),
      rest.payment?.at ?? null,
      rest.dispatch?.at ?? null,
      rest.intake?.at ?? null,
      rest.intake?.at ?? null,
      rest.report?.at ?? null,
    ],
    events: log.map(([offset, actor, text], index) => ({ id: `${rest.code}-${index}`, at: iso(offset), actor, text })),
  };
}

const RAMESH = 'Ramesh Kulkarni';

export const BOOKINGS: DemoBooking[] = [
  booking({
    code: 'LS-24801',
    labId: 'L1',
    testIds: ['L1-0', 'L1-2'],
    item: 'TMT bars, 16 mm',
    grade: 'Fe 550D',
    batch: 'HT-2611-07',
    sampleCount: 2,
    quantity: '3 pieces × 600 mm each',
    expectedArrival: iso(3 * DAY),
    status: 'REQUESTED',
    createdAt: iso(-HOUR),
    labRespondBy: iso(3 * HOUR),
    log: [[-HOUR, RAMESH, 'Booking requested']],
  }),
  booking({
    code: 'LS-24802',
    labId: 'L2',
    testIds: ['L2-1'],
    item: 'Hex bolts M12',
    grade: 'Property class 8.8',
    batch: 'FB-1124-A',
    sampleCount: 1,
    quantity: '6 bolts',
    expectedArrival: iso(4 * DAY),
    status: 'ACCEPTED',
    createdAt: iso(-9 * HOUR),
    payBy: iso(43 * HOUR),
    accepted: -5 * HOUR,
    log: [
      [-9 * HOUR, RAMESH, 'Booking requested'],
      [-5 * HOUR, 'Deccan Materials Lab', 'Accepted; proforma issued, 48 h to pay'],
    ],
  }),
  booking({
    code: 'LS-24803',
    labId: 'L1',
    testIds: ['L1-3'],
    item: 'Gear blanks',
    grade: 'EN8',
    batch: 'GB-1102',
    sampleCount: 3,
    quantity: '1 piece each',
    mode: 'in_person',
    expectedArrival: iso(2 * DAY),
    slot: 'Afternoon, 2 pm to 5 pm',
    status: 'PAID',
    createdAt: iso(-2 * DAY),
    accepted: -44 * HOUR,
    payment: { at: iso(-20 * HOUR), method: 'UPI', reference: 'pay_8f3a21c09d' },
    log: [
      [-2 * DAY, RAMESH, 'Booking requested'],
      [-44 * HOUR, 'Dr. Meera Shah', 'Accepted'],
      [-20 * HOUR, RAMESH, 'Paid ₹2,187.72 by UPI; sample slips issued'],
    ],
  }),
  booking({
    code: 'LS-24804',
    labId: 'L1',
    testIds: ['L1-0'],
    item: 'TMT bars, 12 mm',
    grade: 'Fe 500D',
    batch: 'HT-2611-03',
    sampleCount: 1,
    quantity: '3 pieces × 600 mm',
    expectedArrival: iso(0),
    status: 'SHIPPED',
    createdAt: iso(-4 * DAY),
    accepted: -4 * DAY + 2 * HOUR,
    payment: { at: iso(-3 * DAY), method: 'UPI', reference: 'pay_51c7e0ab42' },
    dispatch: { courier: 'Blue Dart', awb: '81234567890', eta: iso(0), at: iso(-DAY) },
    log: [
      [-4 * DAY, RAMESH, 'Booking requested'],
      [-4 * DAY + 2 * HOUR, 'Dr. Meera Shah', 'Accepted'],
      [-3 * DAY, RAMESH, 'Paid by UPI'],
      [-DAY, RAMESH, 'Sent by Blue Dart, AWB 81234567890, arriving 1 Dec 2026'],
    ],
  }),
  booking({
    code: 'LS-24805',
    labId: 'L1',
    testIds: ['L1-2', 'L1-3'],
    item: 'Crankshaft forging',
    grade: 'EN19',
    batch: 'CF-0911',
    sampleCount: 1,
    quantity: '1 piece, 40 mm slice',
    mode: 'in_person',
    expectedArrival: iso(-DAY),
    status: 'IN_TESTING',
    createdAt: iso(-6 * DAY),
    accepted: -6 * DAY + 3 * HOUR,
    payment: { at: iso(-5 * DAY), method: 'card', reference: 'pay_c20b7d9e15' },
    dispatch: { eta: iso(-DAY), at: iso(-DAY) },
    intake: { at: iso(-DAY + 2 * HOUR), by: 'Anil Verma', labSampleIds: ['SGM/26/0441-1'] },
    log: [
      [-6 * DAY, RAMESH, 'Booking requested'],
      [-5 * DAY, RAMESH, 'Paid by card'],
      [-DAY, RAMESH, 'Dropped at the lab in person'],
      [-DAY + 2 * HOUR, 'Anil Verma', 'Checked in against booking; Lab Sample ID SGM/26/0441-1'],
    ],
  }),
  booking({
    code: 'LS-24807',
    labId: 'L1',
    testIds: ['L1-0', 'L1-1'],
    item: 'TMT bars, 20 mm',
    grade: 'Fe 550D',
    batch: 'HT-2610-11',
    sampleCount: 1,
    quantity: '5 pieces × 600 mm',
    expectedArrival: iso(-7 * DAY),
    status: 'RELEASED',
    createdAt: iso(-10 * DAY),
    accepted: -10 * DAY + 2 * HOUR,
    payment: { at: iso(-9 * DAY), method: 'UPI', reference: 'pay_0a94be77f3' },
    dispatch: { courier: 'Delhivery', awb: '1490022871', eta: iso(-7 * DAY), at: iso(-8 * DAY) },
    intake: { at: iso(-7 * DAY), by: 'Anil Verma', labSampleIds: ['SGM/26/0419-1'] },
    report: { ulr: 'TC778126000041F', at: iso(-2 * DAY), disputeUntil: iso(13 * DAY) },
    log: [
      [-10 * DAY, RAMESH, 'Booking requested'],
      [-7 * DAY, 'Anil Verma', 'Checked in against booking'],
      [-2 * DAY, 'Dr. Meera Shah', 'Report released, ULR TC778126000041F'],
    ],
  }),
  booking({
    code: 'LS-24809',
    labId: 'L3',
    testIds: ['L3-3'],
    item: 'Enamel paint, white',
    grade: 'Synthetic enamel',
    batch: 'EP-771',
    sampleCount: 1,
    quantity: '100 g tin',
    expectedArrival: iso(2 * DAY),
    status: 'COUNTERED',
    createdAt: iso(-6 * HOUR),
    counter: {
      arrival: iso(6 * DAY),
      priceAdjustmentPaise: 40000,
      note: 'Our next free slot for lead analysis is 7 Dec. The extra ₹400 covers digestion for high-pigment paints.',
      respondBy: iso(20 * HOUR),
    },
    log: [
      [-6 * HOUR, RAMESH, 'Booking requested'],
      [-4 * HOUR, 'Coromandel Analytical Services', 'Proposed a new date and price'],
    ],
  }),
];

export function bookingTests(target: DemoBooking): DemoTest[] {
  const tests = labById(target.labId).tests;
  return target.testIds.map((id) => {
    const found = tests.find((test) => test.id === id);
    if (!found) throw new Error(`Unknown demo test ${id}`);
    return found;
  });
}

/** Amounts from the contract's money rules (PLAN A5) with the default rates. */
export function totals(target: DemoBooking) {
  const amounts = computeAmounts({
    linePricesPaise: bookingTests(target).map((test) => test.pricePaise),
    sampleCount: target.sampleCount,
    priceAdjustmentPaise: target.priceAdjustmentPaise,
    rates: {
      gstRateBps: DEFAULT_SETTINGS.gst_rate_bps,
      platformFeeRateBps: DEFAULT_SETTINGS.platform_fee_rate_bps,
      commissionRateBps: DEFAULT_SETTINGS.commission_rate_bps,
    },
  });
  return {
    testsPaise: amounts.testsPaise,
    gstPaise: amounts.gstPaise,
    platformFeePaise: amounts.platformFeePaise,
    platformFeeGstPaise: amounts.platformFeeGstPaise,
    totalPaise: amounts.totalPaise,
    labNetPaise: amounts.labNetPaise,
    platformRevenuePaise: amounts.platformRevenuePaise,
  };
}

export const NOTIFICATIONS = [
  {
    id: 'n1',
    text: 'Coromandel Analytical Services proposed a new date and price for LS-24809.',
    at: iso(-4 * HOUR),
    read: false,
    href: '/dev/components/booking',
    linkLabel: 'Open LS-24809',
  },
  {
    id: 'n2',
    text: 'Deccan Materials Lab accepted LS-24802. Pay within 48 hours to confirm.',
    at: iso(-5 * HOUR),
    read: false,
    href: '/dev/components/booking',
    linkLabel: 'Open LS-24802',
  },
  {
    id: 'n3',
    text: 'Your report for LS-24807 is ready.',
    at: iso(-2 * DAY),
    read: true,
    href: '/dev/components/booking',
    linkLabel: 'Open LS-24807',
  },
];
