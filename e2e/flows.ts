/**
 * Pieces of the journey, done in the browser the way each person does them. The full-flow spec strings
 * them together; the shorter specs use them to reach the point they test.
 */
import { expect, type Page } from '@playwright/test';
import {
  card,
  chooseFile,
  codeIn,
  emailIdsTo,
  firstEnabledOption,
  gstin,
  kolkataDate,
  panel,
  pdf,
  png,
  signIn,
  snap,
  visit,
  waitForEmail,
} from './support';

export interface Lab {
  name: string;
  cert: string;
  email: string;
  test: string;
}

export interface Buyer {
  org: string;
  email: string;
}

export interface Booking {
  /** `/bookings/<id>` */
  url: string;
  code: string;
  batch: string;
  sampleCount: number;
}

export function newLab(id: string): Lab {
  return {
    name: `E2E Testing Lab ${id}`,
    cert: `TC-E2E-${id}`,
    email: `lab-${id.toLowerCase()}@e2e.labconnect.test`,
    test: `Tensile strength ${id}`,
  };
}

export function newBuyer(id: string): Buyer {
  return { org: `E2E Fasteners ${id}`, email: `buyer-${id.toLowerCase()}@e2e.labconnect.test` };
}

/** The lab's basic details, typed into /join or the admin's Create lab form (same labels). */
export async function fillLabBasics(page: Page, lab: Lab, id: string): Promise<void> {
  await page.getByLabel('Lab name').fill(lab.name);
  await page.getByLabel('NABL certificate number').fill(lab.cert);
  await page.getByLabel('Certificate valid from').fill('2025-06-01');
  await page.getByLabel('Certificate valid till').fill('2028-05-31');
  await page.getByLabel('Address').fill('Plot 12, MIDC Bhosari');
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('PIN code').fill('411026');
  await page.getByLabel('GSTIN').fill(gstin(id));
  await page.getByLabel('Contact person').fill('Anita Kulkarni');
  await page.getByLabel('Phone').fill('9822000111');
  await page.getByLabel('Email').fill(lab.email);
}

/** The admin creates the lab directly on /admin/labs/new (the admin is signed in). */
export async function createLabAsAdmin(admin: Page, lab: Lab, id: string): Promise<void> {
  await visit(admin, '/admin/labs');
  await admin.getByRole('link', { name: 'Create lab' }).click();
  await expect(admin.getByRole('heading', { name: 'Create lab', level: 1 })).toBeVisible();
  await fillLabBasics(admin, lab, id);
  await snap(admin, 'create-lab-form');
  await admin.getByRole('button', { name: 'Create lab and send onboarding email' }).click();
  await expect(admin.getByRole('heading', { name: 'Lab created' })).toBeVisible();
  await expect(admin.getByText(`We emailed ${lab.email} an onboarding email with a link to sign in.`)).toBeVisible();
  await snap(admin, 'create-lab-done');
}

/** The lab follows the sign-in link in its onboarding email and signs in with a one-time code. */
export async function signInFromOnboardingEmail(page: Page, lab: Lab): Promise<void> {
  const text = await waitForEmail(lab.email, 'is now on Lab Connect');
  const link = text.match(/https?:\/\/\S+\/login\b/)?.[0];
  if (!link) throw new Error(`No sign-in link in the onboarding email to ${lab.email}:\n${text}`);
  expect(new URL(link).pathname).toBe('/login');
  await signIn(page, lab.email);
  await expect(page).toHaveURL(/\/lab/);
}

/** The material of the lab's first test. */
export const LAB_MATERIAL = 'Steel bars and rods';

/** On Lab profile: adds a priced test of the given material. */
export async function addLabTest(page: Page, test: string, material: string): Promise<void> {
  await page.getByRole('button', { name: 'Add test' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Test', { exact: true }).fill(test);
  await dialog.getByLabel('Product or material').fill(material);
  await dialog.getByLabel('Discipline').fill('Mechanical');
  await dialog.getByLabel('Method').fill('IS 1608 (Part 1)');
  await dialog.getByLabel('Price per sample (₹)').fill('1500');
  await dialog.getByLabel('Turnaround (days)').fill('5');
  await dialog.getByRole('button', { name: 'Add test' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('cell', { name: test }).first()).toBeVisible();
}

/** On Lab profile: one priced test, the lab's request form, open slots every day, and a bank account. */
export async function setUpLabProfile(page: Page, lab: Lab): Promise<void> {
  await page.getByRole('link', { name: 'Lab profile' }).first().click();
  await expect(page.getByRole('heading', { name: 'Tests and prices' })).toBeVisible();

  await addLabTest(page, lab.test, LAB_MATERIAL);

  await chooseFile(
    page,
    panel(page, 'Test request form').getByRole('button', { name: /PDF for this material/ }),
    pdf('request-form.pdf', `Request form of ${lab.name}`),
  );
  // The material's form is open: the PDF goes up with the settings.
  await page.getByRole('button', { name: 'Save form settings' }).click();
  await expect(page.getByText('Request forms saved')).toBeVisible();
  await expect(panel(page, 'Test request form').getByText('Current form')).toBeVisible();

  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
    for (const slot of ['morning', 'afternoon']) {
      await page.getByLabel(`${day} ${slot}: open`).check();
      const capacity = page.getByLabel(`${day} ${slot}: bookings per day`);
      if (!(await capacity.inputValue())) await capacity.fill('5');
    }
  }
  await page.getByRole('button', { name: 'Save slots' }).click();
  await expect(page.getByRole('button', { name: 'Save slots' })).toBeDisabled();

  await page.getByRole('button', { name: 'Add bank account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Account holder name').fill(lab.name);
  await dialog.getByLabel('Account number').fill('123456789012');
  await dialog.getByLabel('IFSC').fill('HDFC0001234');
  await dialog.getByRole('button', { name: 'Save bank account' }).click();
  await expect(dialog).toBeHidden();
  await expect(panel(page, 'Bank account').getByText('Waiting for verification')).toBeVisible();
}

/** The admin marks the lab's bank account verified on /admin/labs. */
export async function verifyBankAccount(admin: Page, lab: Lab): Promise<void> {
  await visit(admin, '/admin/labs');
  await admin.getByLabel('Search labs').filter({ visible: true }).fill(lab.cert);
  await admin.getByRole('button', { name: `Verify bank account of ${lab.name}` }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Mark verified' }).click();
  await expect(admin.getByRole('row', { name: new RegExp(lab.name) }).getByText('Verified')).toBeVisible();
}

/** A buyer signs up on /signup, verifies the email with the code it is sent, and lands on search. */
export async function signUpBuyer(page: Page, buyer: Buyer, id: string): Promise<void> {
  await visit(page, '/signup');
  await page.getByLabel('Legal name').fill(buyer.org);
  await page.getByLabel('GSTIN').fill(gstin(`B${id}`));
  await page.getByLabel('Your name').fill('Rohit Deshmukh');
  await page.getByLabel('Phone').fill('9811000222');
  await page.getByLabel('Work email').fill(buyer.email);
  await page.getByLabel('Site name').fill('Chakan plant');
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('Address').fill('Gat 45, Chakan MIDC');
  await page.getByLabel('PIN code').fill('410501');
  const earlier = await emailIdsTo(buyer.email);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  const code = codeIn(await waitForEmail(buyer.email, 'verification code', earlier), buyer.email);
  await page.getByLabel('Code', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Verify and create account' }).click();
  await expect(page).toHaveURL(/\/search/);
}

/**
 * The buyer searches for the lab's test, opens the lab, selects the test (and any `others` of the
 * lab's tests) and goes to the booking form.
 */
export async function findLabAndSelectTest(page: Page, lab: Lab, others: string[] = []): Promise<void> {
  await visit(page, '/search');
  await page.getByLabel('What do you need tested?').fill(lab.test);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('1 lab found')).toBeVisible();
  await card(page, lab.name, 'View tests and book').getByRole('link', { name: 'View tests and book' }).click();
  await expect(page.getByRole('heading', { name: lab.name, level: 1 })).toBeVisible();
  for (const test of [lab.test, ...others]) await page.getByLabel(`Select ${test}`).check();
  await page.getByRole('button', { name: 'Continue to booking' }).click();
  await expect(page.getByRole('heading', { name: 'Book a test' })).toBeVisible();
}

/** Answers the default questions of a lab's online request form on the booking form, except those in `skip`. */
export async function fillOnlineRequestForm(page: Page, id: string, options: { skip?: string[] } = {}): Promise<void> {
  if (!options.skip?.includes('Customer / organisation name')) {
    await page.getByLabel('Customer / organisation name').fill(`Apex Auto ${id}`);
  }
  await page.getByLabel('Contact person').fill('Rohit Deshmukh');
  await page.getByLabel('Phone').fill('9811000222');
  await page.getByLabel('Sample description').fill('Two 600 mm pieces, heat number stamped');
  await page.getByLabel('Sample condition').selectOption('Sealed');
  await page.getByRole('radio', { name: 'Compliance' }).check();
  await page.getByRole('radio', { name: 'Return to me' }).check();
}

/**
 * On the booking form: sample details, a date and slot, and the lab's request form (the filled PDF,
 * or the online form answered with `fillOnlineRequestForm`); sends the request.
 */
export async function sendBookingRequest(
  page: Page,
  lab: Lab,
  id: string,
  sampleCount = 2,
  /** `filled`: the request forms were already filled in on the page. */
  requestForm: 'pdf' | 'online' | 'filled' = 'pdf',
): Promise<Booking> {
  const batch = `HT-${id}`;
  await page.getByLabel('Item name').fill('TMT bars, 16 mm');
  await page.getByLabel('Material grade').fill('Fe 550D');
  await page.getByLabel('Batch or lot number').fill(batch);
  await page.getByLabel('Number of samples').fill(String(sampleCount));
  await page.getByLabel('Quantity per sample').fill('3 pieces × 600 mm');
  await page.getByRole('radio', { name: 'My courier' }).check({ force: true });
  await page.getByLabel('Expected arrival at lab').fill(kolkataDate(3));
  const slot = page.getByLabel('Slot');
  await expect(slot.locator('option:not([disabled])').nth(1)).toBeAttached();
  await slot.selectOption({ index: await firstEnabledOption(slot) });
  await expect(page.getByText(/held for you|Holding/i).first()).toBeVisible();
  if (requestForm === 'online') {
    await fillOnlineRequestForm(page, id);
  } else if (requestForm === 'pdf') {
    await chooseFile(page, page.getByRole('button', { name: 'Filled request form' }), pdf('filled-request.pdf', `Filled request ${id}`));
  }
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page).toHaveURL(/\/bookings\/[0-9a-f-]{36}$/);
  const code = (await page.getByText(/LS-\d+/).first().textContent())!.match(/LS-\d+/)![0];
  await expect(page.getByRole('heading', { name: `Waiting for ${lab.name}` })).toBeVisible();
  return { url: new URL(page.url()).pathname, code, batch, sampleCount };
}

/** The lab opens the request from its Requests page. */
export async function openRequest(page: Page, booking: Booking): Promise<void> {
  await visit(page, '/lab/requests');
  await card(page, `${booking.code} · TMT bars, 16 mm`, 'Details').getByRole('link', { name: 'Details' }).click();
  await expect(page).toHaveURL(new RegExp(booking.url));
}

/** The lab accepts the request as it is, from the booking page. */
export async function acceptRequest(page: Page, booking: Booking): Promise<void> {
  await openRequest(page, booking);
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  const confirm = page.getByRole('dialog');
  if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button', { name: /Accept/ }).click();
  await expect(page.getByRole('heading', { name: 'Waiting for payment' })).toBeVisible();
}

/** The buyer pays on the mock checkout; with `failFirst`, one attempt fails before the one that succeeds. */
export async function pay(page: Page, booking: Booking, options: { failFirst?: boolean } = {}): Promise<void> {
  await visit(page, booking.url);
  if (options.failFirst) {
    await page.getByRole('button', { name: 'Pay now' }).click();
    await expect(page).toHaveURL(/\/mock-checkout\?order=/);
    await expect(page.getByText(booking.code).first()).toBeVisible();
    await page.getByRole('button', { name: 'Simulate failed payment' }).click();
    await expect(page).toHaveURL(new RegExp(booking.url));
    await expect(page.getByText('Payment failed: the bank declined it.')).toBeVisible();
  }
  // The checkout asks for exactly the total the booking page shows.
  const title = await page.getByRole('heading', { name: /^Pay ₹[\d,.]+ to confirm$/ }).textContent();
  const total = title!.match(/₹[\d,.]+/)![0];
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page).toHaveURL(/\/mock-checkout\?order=/);
  await expect(page.getByText(booking.code).first()).toBeVisible();
  await page.getByRole('button', { name: `Pay ${total}`, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(booking.url));
  await expect(page.getByRole('heading', { name: 'Print the sample slips and send the sample' })).toBeVisible();
}

/** The buyer opens the sample slips and returns the reference on the first one (`LS-…-S1`). */
export async function openSlips(page: Page, booking: Booking): Promise<string> {
  await page.getByRole('button', { name: 'Print sample slips' }).click();
  const dialog = page.getByRole('dialog', { name: `Sample slips · ${booking.code}` });
  for (let n = 1; n <= booking.sampleCount; n++) await expect(dialog.getByText(`${booking.code}-S${n}`).first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();
  return `${booking.code}-S1`;
}

/** The buyer records a courier dispatch that matches the booking. */
export async function recordDispatch(page: Page, booking: Booking, id: string): Promise<void> {
  await page.getByRole('button', { name: 'Record dispatch' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Number of samples packed').fill(String(booking.sampleCount));
  await dialog.getByLabel('Batch on the slips').fill(booking.batch);
  await dialog.getByRole('radio', { name: 'My courier' }).check({ force: true });
  await dialog.getByLabel('Courier name').fill('Blue Dart');
  await dialog.getByLabel('AWB or docket number').fill(`AWB${id}`);
  await dialog.getByLabel('Expected at lab').fill(kolkataDate(4));
  await dialog.getByRole('button', { name: 'Confirm dispatch' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: 'On its way to the lab' })).toBeVisible();
}

/** The lab finds the booking on Sample intake by a slip reference and fills in what it received. */
export async function findAtIntake(page: Page, booking: Booking, slipRef: string) {
  await visit(page, '/lab/intake');
  await page.getByLabel('Booking ID or sample reference from the slip').fill(slipRef);
  await page.getByRole('button', { name: 'Find booking' }).click();
  const dialog = page.getByRole('dialog', { name: `Check in ${booking.code}` });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Booking ID on the slip').fill(booking.code);
  await dialog.getByLabel('Batch on the slip or container').fill(booking.batch);
  await dialog.getByLabel('Containers received').fill(String(booking.sampleCount));
  for (const box of await dialog.getByRole('checkbox').all()) await box.check();
  await chooseFile(page, dialog.getByRole('button', { name: 'Intake photos' }), png('intake.png'));
  return dialog;
}

/** Everything checks out: the lab checks the sample in. */
export async function checkIn(page: Page, booking: Booking, slipRef: string): Promise<void> {
  const dialog = await findAtIntake(page, booking, slipRef);
  await dialog.getByRole('button', { name: 'Check in', exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** On Testing: the lab uploads one PDF for all samples with its ULR, then releases it to the buyer. */
export async function uploadAndRelease(page: Page, booking: Booking, ulr: string): Promise<void> {
  await visit(page, '/lab/testing');
  await card(page, booking.code, 'Upload report').getByRole('button', { name: 'Upload report' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Booking ID').fill(booking.code);
  await dialog.getByLabel('Batch').fill(booking.batch);
  await dialog.getByLabel('ULR printed on the report').fill(ulr);
  await chooseFile(page, dialog.getByRole('button', { name: 'Signed report PDF' }), pdf('report.pdf', `Test report ${ulr}`));
  await dialog.getByRole('button', { name: 'Upload PDF' }).click();
  await expect(dialog.getByText(ulr).first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Release to buyer' }).click();
  await expect(dialog).toBeHidden();
}

/** The rupee amount of a `Stat` on the page, by its label, in paise. */
export async function stat(page: Page, label: string): Promise<number> {
  const text = (await page.getByText(label, { exact: true }).locator('..').textContent()) ?? '';
  const amount = text.match(/₹\s?([\d,]+(?:\.\d{1,2})?)/)?.[1];
  return amount === undefined ? NaN : Math.round(Number(amount.replace(/,/g, '')) * 100);
}

export const PENDING = 'Pending: held until the report is released';
export const AVAILABLE = 'Available to disburse';
export const PAID_OUT = 'Paid to your bank';

/** A fresh lab created by the admin, set up and verified, and a fresh buyer, both signed in. */
export async function labAndBuyer(admin: Page, labPage: Page, buyerPage: Page, id: string): Promise<{ lab: Lab; buyer: Buyer }> {
  const lab = newLab(id);
  const buyer = newBuyer(id);
  await createLabAsAdmin(admin, lab, id);
  await signInFromOnboardingEmail(labPage, lab);
  await setUpLabProfile(labPage, lab);
  await verifyBankAccount(admin, lab);
  await signUpBuyer(buyerPage, buyer, id);
  return { lab, buyer };
}
