import type { Role } from '@/contract';

export const DEMO_PASSWORD = 'demo123';

/** The seeded users of a development database, one per role. Listed on the login page outside production builds. */
export const DEMO_ACCOUNTS: readonly { role: Role; name: string; email: string; initials: string; blurb: string }[] = [
  {
    role: 'buyer',
    name: 'Ramesh Kulkarni',
    email: 'ramesh@apexauto.in',
    initials: 'RK',
    blurb: 'Search, book, pay, send samples, download reports',
  },
  {
    role: 'lab',
    name: 'Dr. Meera Shah',
    email: 'meera@sigmalabs.in',
    initials: 'MS',
    blurb: 'Accept or reject requests, check samples in, upload reports, get paid',
  },
  {
    role: 'admin',
    name: 'Priya Nair',
    email: 'priya@labconnect.in',
    initials: 'PN',
    blurb: 'Monitor bookings, approve labs, close disputes, process refunds',
  },
];
