/**
 * Helpers shared by the end-to-end specs: unique data, PDFs to upload, Mailpit, sign-in, and the two
 * honest back doors a browser cannot reach (the e2e database, to move a deadline into the past, and the
 * API's one-shot sweep). Everything else happens in the browser.
 */
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, test as base, type Download, type Locator, type Page } from '@playwright/test';
import { API_BUILD_DIR, API_DIR, DATABASE_URL, E2E, apiEnv } from './config.mjs';

export const ADMIN = { email: 'priya@labconnect.in', password: 'demo123' };
export const PASSWORD = 'e2e-Passw0rd!';

/** A short id unique to this run, so the suite can run again on the same database. */
export function runId(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`.toUpperCase();
}

/** A well-formed GSTIN (the mock verifier accepts any) that differs per run. */
export function gstin(seed: string): string {
  const letters = seed.replace(/[^A-Z]/g, '').padEnd(5, 'Q').slice(0, 5);
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  const last = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 36)];
  return `27${letters}${digits}${'ABCDEFGHJK'[Math.floor(Math.random() * 10)]}1Z${last}`;
}

/** A small, valid one-page PDF with the given line of text. Unique text gives a unique SHA-256. */
export function pdf(name: string, text: string): { name: string; mimeType: string; buffer: Buffer } {
  const stream = `BT /F1 18 Tf 72 720 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(body, 'latin1') };
}

/** A tiny PNG, for the intake photo. */
export function png(name: string): { name: string; mimeType: string; buffer: Buffer } {
  const data = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

interface MailpitSummary {
  ID: string;
  Subject: string;
}

async function searchEmails(to: string): Promise<MailpitSummary[]> {
  const query = encodeURIComponent(`to:"${to}"`);
  const response = await fetch(`${E2E.mailpitUrl}/api/v1/search?query=${query}`);
  return ((await response.json()) as { messages: MailpitSummary[] }).messages;
}

/**
 * Waits for the newest email to `to` whose subject contains `subject`, and returns its text. Emails
 * whose ids are in `ignore` (taken before the action that sends the new one) do not count.
 */
export async function waitForEmail(to: string, subject: string, ignore: ReadonlySet<string> = new Set()): Promise<string> {
  let found: MailpitSummary | undefined;
  await expect
    .poll(
      async () => {
        found = (await searchEmails(to)).find((message) => message.Subject.includes(subject) && !ignore.has(message.ID));
        return Boolean(found);
      },
      { message: `email "${subject}" to ${to}`, timeout: 30_000 },
    )
    .toBe(true);
  const response = await fetch(`${E2E.mailpitUrl}/api/v1/message/${found!.ID}`);
  const message = (await response.json()) as { Text: string };
  return message.Text;
}

/** The set-password link in the invitation email to `to`, as a path on the web app. */
export async function setPasswordPath(to: string): Promise<string> {
  const text = await waitForEmail(to, '');
  const link = text.match(/https?:\/\/\S+\/set-password\?token=[^\s>]+/)?.[0];
  if (!link) throw new Error(`No set-password link in the email to ${to}:\n${text}`);
  const url = new URL(link);
  return `${url.pathname}${url.search}`;
}

/**
 * Opens a page and waits until it has settled. A page with a partly prerendered shell can show a form
 * twice for a moment while it hydrates; acting before that ends would hit the wrong copy.
 */
export async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

/** Signs in through both steps: the password, then the code from the email the API sends to Mailpit. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await visit(page, '/login');
  const earlier = new Set((await searchEmails(email)).map((message) => message.ID));
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const text = await waitForEmail(email, 'login code', earlier);
  const code = text.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error(`No login code in the email to ${email}:\n${text}`);
  await page.getByLabel('Login code').fill(code);
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function signOut(page: Page): Promise<void> {
  await page.context().clearCookies();
}

interface PgClient {
  connect(): Promise<void>;
  query(text: string, values: unknown[]): Promise<{ rows: unknown[] }>;
  end(): Promise<void>;
}

/** One query against the e2e database (never the dev database: see e2e/config.mjs). */
export async function sql<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
  const { Client } = createRequire(join(API_DIR, 'package.json'))('pg') as { Client: new (options: object) => PgClient };
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(text, values)).rows as T[];
  } finally {
    await client.end();
  }
}

/** Runs the API's one-shot jobs (one sweep, one outbox drain) against the e2e environment. */
export async function runSweepOnce(): Promise<string> {
  const { stdout, stderr } = await promisify(execFile)('node', [join(API_BUILD_DIR, 'jobs-once.js')], {
    cwd: API_DIR,
    env: { ...process.env, ...apiEnv() } as NodeJS.ProcessEnv,
  });
  return `${stdout}${stderr}`;
}

/** The nearest element around `text` that also holds a control named `control`: one card or row of a list. */
export function card(page: Page, text: string, control: string) {
  return page
    .getByText(text, { exact: true })
    .first()
    .locator(`xpath=ancestor::*[.//*[self::a or self::button][normalize-space()="${control}"]][1]`);
}

/** A panel (a `section`) by its heading. */
export function panel(page: Page, heading: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { name: heading, exact: true }) });
}

/** Picks a file the way a person does: click the button, answer the file chooser. */
export async function chooseFile(page: Page, button: Locator, file: { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(file);
}

/** A date `days` from today in Asia/Kolkata, as YYYY-MM-DD. */
export function kolkataDate(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/** The index of the first option of a select that has a value and is not disabled. */
export async function firstEnabledOption(select: Locator): Promise<number> {
  return select.evaluate((element) => {
    const options = Array.from((element as HTMLSelectElement).options);
    return options.findIndex((option) => option.value !== '' && !option.disabled);
  });
}

function never<T>(): Promise<T> {
  return new Promise<T>(() => {});
}

/** Clicks something that gives a file (a download, or a new tab on a file link) and returns the file's bytes. */
export async function download(page: Page, trigger: Locator): Promise<Buffer> {
  const context = page.context();
  const fromPage = page.waitForEvent('download').catch(() => never<Download>());
  const fromPopup = context.waitForEvent('page').then(async (popup) => {
    const result = await Promise.race([
      popup.waitForEvent('download').then((d) => ({ download: d, url: null as string | null })),
      // A file served as an attachment aborts the navigation and arrives as a download instead.
      popup.waitForURL(/^https?:/).then(
        () => ({ download: null, url: popup.url() }),
        () => never<{ download: null; url: string }>(),
      ),
    ]);
    return result;
  });
  await trigger.click();
  const first = await Promise.race([fromPage.then((d) => ({ download: d, url: null as string | null })), fromPopup]);
  if (first.download) {
    const path = await first.download.path();
    return readFileSync(path);
  }
  const response = await fetch(first.url!);
  return Buffer.from(await response.arrayBuffer());
}

/**
 * The specs' `test`: adds `person(who)`, a new browser context and page for one person (the lab, the
 * buyer, the admin). When a test fails, every person's page is saved next to its trace (URL, an ARIA
 * snapshot and a screenshot).
 */
export const test = base.extend<{ person: (who: string) => Promise<Page> }>({
  person: async ({ browser }, provide, testInfo) => {
    const pages: { who: string; page: Page }[] = [];
    await provide(async (who: string) => {
      const page = await (await browser.newContext()).newPage();
      pages.push({ who, page });
      return page;
    });
    for (const { who, page } of pages) {
      if (testInfo.status !== testInfo.expectedStatus && !page.isClosed()) {
        const snapshot = await page.locator('body').ariaSnapshot({ timeout: 5000 }).catch((error: Error) => error.message);
        const text = testInfo.outputPath(`${who}-page.txt`);
        writeFileSync(text, `${page.url()}\n\n${snapshot}`);
        await testInfo.attach(`${who}-page.txt`, { path: text, contentType: 'text/plain' });
        const png = testInfo.outputPath(`${who}-page.png`);
        if (await page.screenshot({ path: png }).catch(() => null)) await testInfo.attach(`${who}-page.png`, { path: png, contentType: 'image/png' });
      }
      await page.context().close();
    }
  },
});

export { expect };

const shots = new Map<string, number>();
/** Saves a screenshot of the page next to the test's trace, numbered in the order taken in that test. */
export async function snap(page: Page, name: string): Promise<void> {
  const info = base.info();
  const n = (shots.get(info.testId) ?? 0) + 1;
  shots.set(info.testId, n);
  const path = info.outputPath(`step-${String(n).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path, fullPage: true });
}
