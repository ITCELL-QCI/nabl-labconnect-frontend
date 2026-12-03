import { acceptRequest, findAtIntake, findLabAndSelectTest, labAndBuyer, openSlips, pay, recordDispatch, sendBookingRequest } from './flows';
import { ADMIN, runId, signIn, expect, test, visit } from './support';

/** The lab rejects the sample at intake; the buyer sees the refund; the admin processes it. */
test('sample rejected at intake: refund shown and processed', async ({ person }) => {
  const id = runId();
  const admin = await person('admin');
  const labPage = await person('lab');
  const buyerPage = await person('buyer');
  await signIn(admin, ADMIN.email, ADMIN.password);
  const { lab } = await labAndBuyer(admin, labPage, buyerPage, id);

  await findLabAndSelectTest(buyerPage, lab);
  const booking = await sendBookingRequest(buyerPage, lab, id);
  await acceptRequest(labPage, booking);
  await pay(buyerPage, booking);
  const slipRef = await openSlips(buyerPage, booking);
  await recordDispatch(buyerPage, booking, id);

  await test.step('the lab rejects the sample at intake', async () => {
    const dialog = await findAtIntake(labPage, booking, slipRef);
    await dialog.getByRole('checkbox', { name: 'No damage, leakage or temperature problem' }).uncheck();
    await dialog.getByRole('button', { name: 'Reject sample' }).click();
    await expect(dialog.getByText('Reject this sample?')).toBeVisible();
    await dialog.getByLabel(/Intake note/).fill('Container arrived cracked and leaking.');
    await dialog.getByRole('button', { name: 'Reject and refund buyer' }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step('the buyer sees the booking rejected and the refund pending', async () => {
    await visit(buyerPage, booking.url);
    await expect(buyerPage.getByText(/Refund ₹[\d,]+.*\(pending\)/)).toBeVisible();
  });

  await test.step('the admin processes the refund', async () => {
    await visit(admin, '/admin/refunds');
    const row = admin.getByRole('row', { name: new RegExp(booking.code) });
    await row.getByRole('button', { name: 'Process refund' }).click();
    const dialog = admin.getByRole('dialog', { name: `Process the refund for ${booking.code}?` });
    await dialog.getByRole('button', { name: /^Refund ₹/ }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toHaveCount(0);
    await admin.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Processed' }).click();
    await expect(row.getByText('Processed')).toBeVisible();
  });

  await test.step('the buyer sees the refund processed', async () => {
    await visit(buyerPage, booking.url);
    await expect(buyerPage.getByText(/Refund ₹[\d,]+.*\(processed\)/)).toBeVisible();
  });
});
