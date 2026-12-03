import { findLabAndSelectTest, labAndBuyer, sendBookingRequest } from './flows';
import { ADMIN, runId, runSweepOnce, signIn, sql, expect, test, visit } from './support';

/**
 * A request the lab never answers expires through the sweep. The reply deadline is moved into the past
 * in the e2e database, then the API's own one-shot sweep (the worker's job, run once) expires it.
 */
test('a request the lab does not answer expires through the sweep', async ({ person }) => {
  const id = runId();
  const admin = await person('admin');
  const labPage = await person('lab');
  const buyerPage = await person('buyer');
  await signIn(admin, ADMIN.email, ADMIN.password);
  const { lab } = await labAndBuyer(admin, labPage, buyerPage, id);

  await findLabAndSelectTest(buyerPage, lab);
  const booking = await sendBookingRequest(buyerPage, lab, id);

  await test.step('the reply deadline passes and the sweep runs', async () => {
    const moved = await sql(
      `UPDATE bookings SET lab_respond_by = now() - interval '1 minute' WHERE code = $1 AND status = 'REQUESTED' RETURNING id`,
      [booking.code],
    );
    expect(moved).toHaveLength(1);
    const output = await runSweepOnce();
    expect(output).toMatch(/Sweep:/);
  });

  await test.step('the buyer sees the request expired', async () => {
    await visit(buyerPage, booking.url);
    await expect(buyerPage.getByText(/Expired/).first()).toBeVisible();
    await expect(buyerPage.getByRole('button', { name: 'Withdraw request' })).toHaveCount(0);
  });

  await test.step('the lab no longer has it among its requests', async () => {
    await visit(labPage, '/lab/requests');
    await expect(labPage.getByRole('heading', { name: 'Booking requests' })).toBeVisible();
    await expect(labPage.getByText(booking.code)).toHaveCount(0);
  });
});
