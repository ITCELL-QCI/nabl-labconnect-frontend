import type { Page } from '@playwright/test';
import { addLabTest, fillOnlineRequestForm, findLabAndSelectTest, LAB_MATERIAL, labAndBuyer, sendBookingRequest } from './flows';
import { ADMIN, chooseFile, panel, pdf, runId, signIn, expect, test, visit } from './support';

const RESTORED = /We restored your unsaved changes/;
const PIPES = 'PVC pipes';

/** The accordion header of a material's form. */
const formHeader = (page: Page, name: string) =>
  panel(page, 'Test request form').getByRole('button', { name: new RegExp(`^${name}`) });

/**
 * A lab offers its online request form beside the PDF for one material, and only an online form,
 * with questions of its own, for another.
 * The buyer books tests on two materials and answers one form per material, each in its own
 * accordion item; the lab reads the answers on the booking. Both sides auto-save: unsaved work
 * comes back after a reload, except answers to questions the lab has changed since.
 */
test('a buyer answers the lab’s online request form for each material and the lab reads them', async ({ person }) => {
  const id = runId();
  const admin = await person('admin');
  const labPage = await person('lab');
  const buyerPage = await person('buyer');
  await signIn(admin, ADMIN.email);
  const { lab } = await labAndBuyer(admin, labPage, buyerPage, id);
  const pipeTest = `Hydrostatic pressure ${id}`;

  await test.step('the lab offers both forms and adds a question of its own', async () => {
    await visit(labPage, '/lab/profile');
    const form = panel(labPage, 'Test request form');
    await form.getByRole('radio', { name: 'Both' }).check({ force: true });
    await expect(form.getByText('Default questions')).toBeVisible();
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
    await expect(labPage.getByText('Request forms saved')).toBeVisible();
    await labPage.reload();
    await expect(panel(labPage, 'Test request form').getByPlaceholder('e.g. Purchase order number').last()).toHaveValue(
      'Purchase order number',
    );
    await expect(labPage.getByText(RESTORED)).toHaveCount(0);
  });

  await test.step('a test on a second material gets a form of its own, the default one to start', async () => {
    await addLabTest(labPage, pipeTest, PIPES);
    await expect(formHeader(labPage, PIPES)).toContainText('PDF');
    await formHeader(labPage, PIPES).click();
    await expect(formHeader(labPage, LAB_MATERIAL)).toHaveAttribute('aria-expanded', 'false');
    const form = panel(labPage, 'Test request form');
    // The lab makes it online only, with a question of its own.
    await form.getByRole('radio', { name: 'Online form' }).check({ force: true });
    await expect(form.getByText('Default questions')).toBeVisible();
    await form.getByLabel('Question 1', { exact: true }).fill('Pipe diameter (mm)');
    await form.getByRole('button', { name: 'Save form settings' }).click();
    await expect(labPage.getByText('Request forms saved')).toBeVisible();
    await expect(formHeader(labPage, PIPES)).toContainText('Online form');
  });

  await findLabAndSelectTest(buyerPage, lab, [pipeTest]);
  const bookUrl = new URL(buyerPage.url());
  const steelForm = buyerPage.getByRole('button', { name: new RegExp(`^${LAB_MATERIAL}`) });
  const pipesForm = buyerPage.getByRole('button', { name: new RegExp(`^${PIPES}`) });

  await test.step('the buyer gets one request form per material, the first one open', async () => {
    await expect(steelForm).toHaveAttribute('aria-expanded', 'true');
    await expect(pipesForm).toHaveAttribute('aria-expanded', 'false');
    await expect(steelForm).toContainText('To fill in');
  });

  await test.step('the buyer’s half-filled form comes back after a reload, uploaded files included', async () => {
    await buyerPage.getByLabel('Item name').fill('TMT bars, 16 mm');
    await buyerPage.getByLabel('Customer / organisation name').fill(`Apex Auto ${id}`);
    await buyerPage.getByLabel('Remarks').fill('Handle with care');
    // Files are uploaded as soon as they are picked, so the draft can keep them.
    await buyerPage.getByRole('radio', { name: 'Upload filled PDF' }).check({ force: true });
    await chooseFile(buyerPage, buyerPage.getByRole('button', { name: 'Filled request form' }), pdf('filled-steel.pdf', `Filled ${id}`));
    await expect(buyerPage.getByRole('button', { name: 'Open filled-steel.pdf' })).toBeVisible();
    const savedWithFiles = buyerPage.waitForResponse(
      (response) => response.request().method() === 'PUT' && response.url().includes('/drafts/') && response.ok(),
    );
    await chooseFile(buyerPage, buyerPage.getByRole('button', { name: /Other documents/ }), pdf('drawing.pdf', `Drawing ${id}`));
    await expect(buyerPage.getByRole('button', { name: 'Open drawing.pdf' })).toBeVisible();
    await savedWithFiles;

    await buyerPage.reload();
    await expect(buyerPage.getByText(RESTORED)).toBeVisible();
    await expect(buyerPage.getByLabel('Item name')).toHaveValue('TMT bars, 16 mm');
    // With its PDF attached the steel form is done, so the pipes' form opens; the buyer goes back to it.
    await expect(steelForm).toContainText('Done');
    await expect(pipesForm).toHaveAttribute('aria-expanded', 'true');
    await steelForm.click();
    await expect(buyerPage.getByRole('radio', { name: 'Upload filled PDF' })).toBeChecked();
    await expect(buyerPage.getByRole('button', { name: 'Open filled-steel.pdf' })).toBeVisible();
    await expect(buyerPage.getByRole('button', { name: 'Open drawing.pdf' })).toBeVisible();

    // Removing the PDF deletes it; the buyer goes back to the online form, answers kept.
    await buyerPage.getByRole('button', { name: 'Remove filled-steel.pdf' }).click();
    await expect(buyerPage.getByRole('button', { name: 'Open filled-steel.pdf' })).toHaveCount(0);
    await buyerPage.getByRole('radio', { name: 'Fill in online' }).check({ force: true });
    await expect(buyerPage.getByLabel('Customer / organisation name')).toHaveValue(`Apex Auto ${id}`);
    await expect(buyerPage.getByLabel('Remarks')).toHaveValue('Handle with care');
  });

  await test.step('an answer to a question the lab has changed since is not brought back', async () => {
    await visit(labPage, '/lab/profile');
    const form = panel(labPage, 'Test request form');
    await expect(formHeader(labPage, LAB_MATERIAL)).toHaveAttribute('aria-expanded', 'true');
    await form.getByLabel('Question 9', { exact: true }).fill('Special remarks');
    await form.getByRole('button', { name: 'Save form settings' }).click();
    await expect(labPage.getByText('Request forms saved')).toBeVisible();

    await buyerPage.reload();
    await expect(buyerPage.getByText(/has changed 1 question you had answered/)).toBeVisible();
    await expect(buyerPage.getByLabel('Customer / organisation name')).toHaveValue(`Apex Auto ${id}`);
    await expect(buyerPage.getByLabel('Special remarks')).toHaveValue('');
  });

  await test.step('the buyer must answer the required questions of every material', async () => {
    await expect(buyerPage.getByRole('radio', { name: 'Fill in online' })).toBeChecked();
    await buyerPage.getByRole('button', { name: 'Send booking request' }).click();
    await expect(buyerPage.getByText('Answer this question').first()).toBeVisible();
    await expect(steelForm).toContainText('Needs attention');
  });

  await test.step('Done checks a material’s form, closes it and opens the next one', async () => {
    await fillOnlineRequestForm(buyerPage, id);
    await buyerPage.getByRole('button', { name: `Done, next: ${PIPES}` }).click();
    await expect(steelForm).toHaveAttribute('aria-expanded', 'false');
    await expect(steelForm).toContainText('Done');
    await expect(pipesForm).toHaveAttribute('aria-expanded', 'true');

    // The pipes have their own form: online only, with their own first question.
    await expect(buyerPage.getByRole('radio', { name: 'Fill in online' })).toHaveCount(0);
    await buyerPage.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(buyerPage.getByText('Answer this question').first()).toBeVisible();
    await buyerPage.getByLabel('Pipe diameter (mm)').fill('110');
    await fillOnlineRequestForm(buyerPage, id, { skip: ['Customer / organisation name'] });
    await buyerPage.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(pipesForm).toHaveAttribute('aria-expanded', 'false');
    await expect(pipesForm).toContainText('Done');
  });

  const booking = await sendBookingRequest(buyerPage, lab, id, 2, 'filled');

  await test.step('once the booking is sent its draft is gone', async () => {
    await visit(buyerPage, bookUrl.pathname + bookUrl.search);
    await expect(buyerPage.getByRole('heading', { name: 'Book a test' })).toBeVisible();
    await expect(buyerPage.getByLabel('Item name')).toHaveValue('');
    await expect(buyerPage.getByText(RESTORED)).toHaveCount(0);
  });

  await test.step('the lab sees the answers for each material on the booking', async () => {
    await visit(labPage, booking.url);
    const answers = panel(labPage, 'Request forms');
    await expect(answers.getByRole('heading', { name: LAB_MATERIAL })).toBeVisible();
    await expect(answers.getByRole('heading', { name: PIPES })).toBeVisible();
    await expect(answers.getByText(`Apex Auto ${id}`)).toBeVisible();
    await expect(answers.getByText('Pipe diameter (mm)')).toBeVisible();
    await expect(answers.getByText('110', { exact: true })).toBeVisible();
    await expect(answers.getByText('Sealed').first()).toBeVisible();
    await expect(answers.getByText('Purchase order number').first()).toBeVisible();
    await expect(answers.getByText('Not answered').first()).toBeVisible();
    // The drawing uploaded before the reload went with the booking.
    await expect(labPage.getByText('drawing.pdf')).toBeVisible();
  });
});
