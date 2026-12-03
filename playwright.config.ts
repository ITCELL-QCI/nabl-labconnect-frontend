import { defineConfig } from '@playwright/test';
import { WEB_URL } from './e2e/config.mjs';

/**
 * End-to-end specs in a real browser (the installed Google Chrome) against the servers that
 * `scripts/e2e.mjs` starts: `pnpm e2e` does everything; with `pnpm e2e:up` running, `pnpm e2e:test`
 * only runs the specs. The servers' addresses come from e2e/config.mjs (E2E_WEB_URL, E2E_API_URL, ...).
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: './.tmp/e2e/results',
  // The specs share the admin account and the e2e database: one at a time keeps the run predictable.
  workers: 1,
  fullyParallel: false,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { outputFolder: './.tmp/e2e/report', open: 'never' }]],
  use: {
    baseURL: WEB_URL,
    channel: 'chrome',
    headless: true,
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    viewport: { width: 1280, height: 900 },
    trace: 'on',
    screenshot: 'on',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
});
