import { findLabAndSelectTest, labAndBuyer, sendBookingRequest } from './flows';
import { ADMIN, panel, runId, signIn, expect, test, visit } from './support';

/**
 * A lab offers its online request form beside the PDF. The buyer answers it while booking, and the
 * lab reads the answers on the booking.
 */
test('a buyer answers the lab’s online request form and the lab reads it', async ({ person }) => {
  const id = runId();
  const admin = await person('admin');
  const labPage = await person('lab');
  const buyerPage = await person('buyer');
  await signIn(admin, ADMIN.email);
  const { lab } = await labAndBuyer(admin, labPage, buyerPage, id);

  await test.step('the lab offers both forms and adds a question of its own', async () => {
    await visit(labPage, '/lab/profile');
    const form = panel(labPage, 'Test request form');
    await form.getByRole('radio', { name: 'Both' }).check({ force: true });
    await expect(form.getByText('Standard form')).toBeVisible();
    await form.getByRole('button', { name: 'Add question' }).click();
    await form.getByPlaceholder('e.g. Purchase order number').last().fill('Purchase order number');
    await form.getByRole('button', { name: 'Save form settings' }).click();
    await expect(labPage.getByText('Request form settings saved')).toBeVisible();
  });

  await findLabAndSelectTest(buyerPage, lab);

  await test.step('the buyer must answer the required questions', async () => {
    await expect(buyerPage.getByRole('radio', { name: 'Fill in online' })).toBeChecked();
    await buyerPage.getByRole('button', { name: 'Send booking request' }).click();
    await expect(buyerPage.getByText('Answer this question').first()).toBeVisible();
  });

  const booking = await sendBookingRequest(buyerPage, lab, id, 2, 'online');

  await test.step('the lab sees the answers on the booking', async () => {
    await visit(labPage, booking.url);
    const answers = panel(labPage, 'Request form');
    await expect(answers.getByText(`Apex Auto ${id}`)).toBeVisible();
    await expect(answers.getByText('Sealed')).toBeVisible();
    await expect(answers.getByText('Purchase order number')).toBeVisible();
    await expect(answers.getByText('Not answered').first()).toBeVisible();
  });
});
