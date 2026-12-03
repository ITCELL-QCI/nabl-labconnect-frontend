import {
  AVAILABLE,
  PAID_OUT,
  PENDING,
  acceptInvitation,
  checkIn,
  fillLabBasics,
  findLabAndSelectTest,
  newBuyer,
  newLab,
  openRequest,
  openSlips,
  pay,
  recordDispatch,
  sendBookingRequest,
  setUpLabProfile,
  signUpBuyer,
  stat,
  uploadAndRelease,
  verifyBankAccount,
} from './flows';
import { ADMIN, card, chooseFile, download, expect, kolkataDate, panel, pdf, runId, signIn, snap, test, visit } from './support';

/**
 * The whole journey in a real browser, from a lab's application to the lab's payout. Three people take
 * part, each in their own browser context: the lab, the buyer and the admin.
 */
test('full flow: lab onboarding to disbursement', async ({ person }) => {
  const id = runId();
  const lab = newLab(id);
  const buyer = newBuyer(id);
  const ulr = `TC9${id}`;

  const labPage = await person('lab');
  const adminPage = await person('admin');
  const buyerPage = await person('buyer');

  await test.step('the lab applies on /join with the application PDF', async () => {
    await visit(labPage, '/join');
    await fillLabBasics(labPage, lab, id);
    await chooseFile(labPage, labPage.getByRole('button', { name: 'Filled application form' }), pdf('application.pdf', `Application ${id}`));
    await labPage.getByRole('button', { name: 'Submit application' }).click();
    await expect(labPage.getByRole('heading', { name: 'Application received' })).toBeVisible();
    await snap(labPage, 'application-received');
  });

  await test.step('the admin approves the application', async () => {
    const page = adminPage;
    await signIn(page, ADMIN.email, ADMIN.password);
    await visit(page, '/admin/applications');
    await card(page, lab.name, 'Review').getByRole('link', { name: 'Review' }).click();
    await expect(page).toHaveURL(/\/admin\/applications\/[0-9a-f-]{36}/);
    await expect(page.getByRole('heading', { name: lab.name })).toBeVisible();
    await expect(page.getByText('application.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Approve/ }).click();
    await expect(page.getByText('Approved').first()).toBeVisible();
    await snap(page, 'application-approved');
  });

  await test.step('the lab sets its password from the invitation email and signs in', async () => {
    await acceptInvitation(labPage, lab);
  });

  await test.step('the lab adds a priced test, its request form, slots and a bank account', async () => {
    await setUpLabProfile(labPage, lab);
    await snap(labPage, 'lab-profile');
  });

  await test.step('the admin verifies the bank account', async () => {
    await verifyBankAccount(adminPage, lab);
    await snap(adminPage, 'bank-verified');
  });

  await test.step('a buyer signs up, searches, opens the lab and selects the test', async () => {
    await signUpBuyer(buyerPage, buyer, id);
    await findLabAndSelectTest(buyerPage, lab);
    await snap(buyerPage, 'booking-form');
  });

  const booking = await test.step('the buyer books with an uploaded request form', () =>
    sendBookingRequest(buyerPage, lab, id),
  );

  await test.step('the lab proposes changes (counter)', async () => {
    const page = labPage;
    await openRequest(page, booking);
    await page.getByRole('button', { name: 'Propose changes' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Price change for the booking (₹)').fill('-200');
    await dialog.getByLabel('New arrival date').fill(kolkataDate(5));
    await dialog.getByLabel('Quantity per sample').fill('4 pieces × 600 mm');
    await dialog.getByLabel('Message to buyer').fill('We can take it with a small discount.');
    await dialog.getByRole('button', { name: 'Send proposal' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Waiting for the buyer' })).toBeVisible();
    await snap(page, 'counter-sent');
  });

  await test.step('the buyer accepts the counter', async () => {
    const page = buyerPage;
    await visit(page, booking.url);
    await expect(page.getByRole('heading', { name: 'The lab proposed changes' })).toBeVisible();
    await expect(page.getByText('We can take it with a small discount.').first()).toBeVisible();
    await expect(page.getByText('4 pieces × 600 mm').first()).toBeVisible();
    await page.getByRole('button', { name: 'Accept changes' }).click();
    const confirm = page.getByRole('dialog');
    if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button', { name: /Accept/ }).click();
    await expect(page.getByRole('button', { name: 'Pay now' })).toBeVisible();
    await snap(page, 'counter-accepted');
  });

  await test.step('the buyer pays through the mock checkout, after one failed attempt', async () => {
    await pay(buyerPage, booking, { failFirst: true });
    await snap(buyerPage, 'paid');
  });

  const labShare = await test.step('the lab’s share is pending until the report is released', async () => {
    const page = labPage;
    await visit(page, '/lab/payouts');
    await expect.poll(() => stat(page, PENDING)).toBeGreaterThan(0);
    expect(await stat(page, AVAILABLE)).toBe(0);
    return stat(page, PENDING);
  });

  const slipRef = await test.step('the buyer opens the sample slips and records a courier dispatch', async () => {
    const ref = await openSlips(buyerPage, booking);
    await recordDispatch(buyerPage, booking, id);
    await snap(buyerPage, 'dispatched');
    return ref;
  });

  await test.step('the lab finds the booking at intake by slip reference and checks it in', async () => {
    await checkIn(labPage, booking, slipRef);
    await snap(labPage, 'checked-in');
  });

  await test.step('the lab uploads the report PDF with its ULR and releases it', async () => {
    await uploadAndRelease(labPage, booking, ulr);
    await snap(labPage, 'released');
  });

  await test.step('the buyer downloads the report, verifies it by ULR and by file, and rates the lab', async () => {
    const page = buyerPage;
    await visit(page, booking.url);
    await expect(page.getByRole('heading', { name: 'Your report is ready' })).toBeVisible();
    const report = await download(page, page.getByRole('button', { name: 'Download report' }).first());
    expect(report.subarray(0, 5).toString()).toBe('%PDF-');

    await visit(page, '/verify');
    await page.getByLabel('ULR').fill(ulr);
    await page.getByRole('button', { name: 'Check report' }).click();
    await expect(page.getByText('Authentic, current version')).toBeVisible();
    await expect(page.getByText(lab.name).first()).toBeVisible();
    await chooseFile(page, panel(page, 'Check a PDF').getByRole('button', { name: /Choose file/i }).last(), {
      name: 'report.pdf',
      mimeType: 'application/pdf',
      buffer: report,
    });
    await page.getByRole('button', { name: 'Check this PDF' }).click();
    await expect(page.getByText('Genuine and current.')).toBeVisible();
    await snap(page, 'verified');

    await visit(page, booking.url);
    await page.getByRole('group', { name: 'Rate the lab' }).getByRole('button', { name: '5 stars' }).click();
    await expect(page.getByText('You rated 5 of 5')).toBeVisible();
    await snap(page, 'rated');
  });

  await test.step('the lab’s available balance has increased and the lab disburses it', async () => {
    const page = labPage;
    await visit(page, '/lab/payouts');
    await expect.poll(() => stat(page, AVAILABLE)).toBe(labShare);
    expect(await stat(page, PENDING)).toBe(0);
    await page.getByRole('button', { name: /^Disburse ₹/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Disburse' }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => stat(page, PAID_OUT)).toBe(labShare);
    expect(await stat(page, AVAILABLE)).toBe(0);
    await snap(page, 'disbursed');
  });

  await test.step('the admin sees the payout in the ledger', async () => {
    const page = adminPage;
    await visit(page, '/admin/ledger');
    await expect(page.getByRole('row', { name: new RegExp(lab.name) }).filter({ hasText: /payout/i }).first()).toBeVisible();
    await snap(page, 'admin-ledger');
  });
});
