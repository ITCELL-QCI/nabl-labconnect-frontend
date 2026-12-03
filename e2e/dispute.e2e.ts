import {
  AVAILABLE,
  acceptRequest,
  checkIn,
  findLabAndSelectTest,
  labAndBuyer,
  openSlips,
  pay,
  recordDispatch,
  sendBookingRequest,
  stat,
  uploadAndRelease,
} from './flows';
import { ADMIN, runId, signIn, expect, test, visit } from './support';

/** After release the buyer raises a dispute; the admin closes it with a note. No money moves. */
test('a dispute is raised and closed without moving money', async ({ person }) => {
  const id = runId();
  const admin = await person('admin');
  const labPage = await person('lab');
  const buyerPage = await person('buyer');
  await signIn(admin, ADMIN.email, ADMIN.password);
  const { lab } = await labAndBuyer(admin, labPage, buyerPage, id);

  await findLabAndSelectTest(buyerPage, lab);
  const booking = await sendBookingRequest(buyerPage, lab, id, 1);
  await acceptRequest(labPage, booking);
  await pay(buyerPage, booking);
  const slipRef = await openSlips(buyerPage, booking);
  await recordDispatch(buyerPage, booking, id);
  await checkIn(labPage, booking, slipRef);
  await uploadAndRelease(labPage, booking, `TC8${id}`);

  await visit(labPage, '/lab/payouts');
  await expect.poll(() => stat(labPage, AVAILABLE)).toBeGreaterThan(0);
  const available = await stat(labPage, AVAILABLE);

  await test.step('the buyer raises a dispute', async () => {
    await visit(buyerPage, booking.url);
    await buyerPage.getByRole('button', { name: 'Raise a dispute' }).click();
    const dialog = buyerPage.getByRole('dialog', { name: 'Raise a dispute' });
    await dialog.getByLabel('Reason').selectOption({ index: 1 });
    await dialog.getByLabel('What’s wrong?').fill('The yield strength on page 2 does not match the raw data.');
    await dialog.getByRole('button', { name: 'Raise dispute' }).click();
    await expect(dialog).toBeHidden();
    await expect(buyerPage.getByRole('heading', { name: 'Dispute under review' })).toBeVisible();
  });

  await test.step('the admin closes the dispute with a note', async () => {
    await visit(admin, '/admin/disputes');
    const row = admin.getByRole('row', { name: new RegExp(booking.code) });
    await row.getByRole('button', { name: 'Close with note' }).click();
    const dialog = admin.getByRole('dialog', { name: `Close the dispute on ${booking.code}` });
    await dialog.getByLabel('Decision note').fill('The lab confirmed the values; the report stands.');
    await dialog.getByRole('button', { name: 'Close dispute' }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step('the buyer sees the decision; the lab’s balance has not changed', async () => {
    await visit(buyerPage, booking.url);
    await expect(buyerPage.getByText('The lab confirmed the values; the report stands.').first()).toBeVisible();
    await visit(labPage, '/lab/payouts');
    await expect.poll(() => stat(labPage, AVAILABLE)).toBe(available);
  });
});
