import { findLabAndSelectTest, labAndBuyer, sendBookingRequest } from './flows';
import { ADMIN, panel, runId, signIn, expect, test, visit } from './support';

const RESTORED = /We restored your unsaved changes/;

/**
 * A lab offers its online request form beside the PDF. The buyer answers it while booking, and the
 * lab reads the answers on the booking. Both forms auto-save: unsaved work comes back after a reload,
 * except answers to questions the lab has changed since.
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
    await expect(form.getByText(/Draft saved/)).toBeVisible();
  });

  await test.step('the unsaved question comes back after a reload, and the draft ends with Save', async () => {
    await labPage.reload();
    const form = panel(labPage, 'Test request form');
    await expect(form.getByText(RESTORED)).toBeVisible();
    await expect(form.getByRole('radio', { name: 'Both' })).toBeChecked();
    await expect(form.getByPlaceholder('e.g. Purchase order number').last()).toHaveValue('Purchase order number');
    await form.getByRole('button', { name: 'Save form settings' }).click();
    await expect(labPage.getByText('Request form settings saved')).toBeVisible();
    await labPage.reload();
    await expect(panel(labPage, 'Test request form').getByPlaceholder('e.g. Purchase order number').last()).toHaveValue(
      'Purchase order number',
    );
    await expect(labPage.getByText(RESTORED)).toHaveCount(0);
  });

  await findLabAndSelectTest(buyerPage, lab);
  const bookUrl = new URL(buyerPage.url());

  await test.step('the buyer’s half-filled form comes back after a reload', async () => {
    await buyerPage.getByLabel('Item name').fill('TMT bars, 16 mm');
    await buyerPage.getByLabel('Customer / organisation name').fill(`Apex Auto ${id}`);
    await buyerPage.getByLabel('Remarks').fill('Handle with care');
    await expect(buyerPage.getByText(/Draft saved/)).toBeVisible();
    await buyerPage.reload();
    await expect(buyerPage.getByText(RESTORED)).toBeVisible();
    await expect(buyerPage.getByLabel('Item name')).toHaveValue('TMT bars, 16 mm');
    await expect(buyerPage.getByLabel('Customer / organisation name')).toHaveValue(`Apex Auto ${id}`);
    await expect(buyerPage.getByLabel('Remarks')).toHaveValue('Handle with care');
  });

  await test.step('an answer to a question the lab has changed since is not brought back', async () => {
    await visit(labPage, '/lab/profile');
    const form = panel(labPage, 'Test request form');
    await form.getByLabel('Question 9', { exact: true }).fill('Special remarks');
    await form.getByRole('button', { name: 'Save form settings' }).click();
    await expect(labPage.getByText('Request form settings saved')).toBeVisible();

    await buyerPage.reload();
    await expect(buyerPage.getByText(/has changed 1 question you had answered/)).toBeVisible();
    await expect(buyerPage.getByLabel('Customer / organisation name')).toHaveValue(`Apex Auto ${id}`);
    await expect(buyerPage.getByLabel('Special remarks')).toHaveValue('');
  });

  await test.step('the buyer must answer the required questions', async () => {
    await expect(buyerPage.getByRole('radio', { name: 'Fill in online' })).toBeChecked();
    await buyerPage.getByRole('button', { name: 'Send booking request' }).click();
    await expect(buyerPage.getByText('Answer this question').first()).toBeVisible();
  });

  const booking = await sendBookingRequest(buyerPage, lab, id, 2, 'online');

  await test.step('once the booking is sent its draft is gone', async () => {
    await visit(buyerPage, bookUrl.pathname + bookUrl.search);
    await expect(buyerPage.getByRole('heading', { name: 'Book a test' })).toBeVisible();
    await expect(buyerPage.getByLabel('Item name')).toHaveValue('');
    await expect(buyerPage.getByText(RESTORED)).toHaveCount(0);
  });

  await test.step('the lab sees the answers on the booking', async () => {
    await visit(labPage, booking.url);
    const answers = panel(labPage, 'Request form');
    await expect(answers.getByText(`Apex Auto ${id}`)).toBeVisible();
    await expect(answers.getByText('Sealed')).toBeVisible();
    await expect(answers.getByText('Purchase order number')).toBeVisible();
    await expect(answers.getByText('Not answered').first()).toBeVisible();
  });
});
