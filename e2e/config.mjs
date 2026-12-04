/**
 * Settings of the end-to-end run, shared by `scripts/e2e.mjs` (which starts the servers) and the
 * Playwright specs (which talk to them). Everything is separate from the dev setup: its own database,
 * Redis database, storage bucket and ports, so a run never touches what `pnpm dev` uses.
 * Every value can be overridden with the environment variable of the same name.
 */
import { resolve } from 'node:path';

const env = (name, fallback) => process.env[name] || fallback;

/** The web repo. The pnpm scripts run from it; Playwright loads this file as CommonJS, so no import.meta. */
export const WEB_DIR = resolve(env('E2E_WEB_DIR', process.cwd()));
export const API_DIR = resolve(WEB_DIR, env('LAB_CONNECT_API_DIR', '../nabl-labconnect-backend'));

export const E2E = {
  webPort: Number(env('E2E_WEB_PORT', '3140')),
  apiPort: Number(env('E2E_API_PORT', '3141')),
  /** The e2e database, on the dev Postgres. Never the dev database `labconnect`. */
  database: env('E2E_DATABASE', 'labconnect_e2e'),
  pgUrl: env('E2E_PG_URL', 'postgresql://labconnect:labconnect@localhost:5440'),
  /** Redis database number used by the run (dev uses 0). */
  redisDb: env('E2E_REDIS_DB', '5'),
  redisUrl: env('E2E_REDIS_URL', 'redis://localhost:6390'),
  s3Endpoint: env('E2E_S3_ENDPOINT', 'http://localhost:9100'),
  s3Bucket: env('E2E_S3_BUCKET', 'labconnect-e2e'),
  mailpitUrl: env('E2E_MAILPIT_URL', 'http://localhost:8026'),
  smtpPort: env('E2E_SMTP_PORT', '1026'),
};

if (E2E.database === 'labconnect') throw new Error('The e2e run must not use the dev database "labconnect".');

export const WEB_URL = env('E2E_WEB_URL', `http://localhost:${E2E.webPort}`);
export const API_URL = env('E2E_API_URL', `http://localhost:${E2E.apiPort}/v1`);
export const DATABASE_URL = `${E2E.pgUrl}/${E2E.database}?schema=public`;

/** The environment of the e2e API, worker, seed and one-shot jobs. */
export function apiEnv() {
  return {
    NODE_ENV: 'development',
    API_PORT: String(E2E.apiPort),
    WEB_ORIGIN: WEB_URL,
    DATABASE_URL,
    REDIS_URL: `${E2E.redisUrl}/${E2E.redisDb}`,
    SESSION_SECRET: 'e2e-session-secret',
    SESSION_TTL_HOURS: '168',
    S3_ENDPOINT: E2E.s3Endpoint,
    S3_REGION: 'us-east-1',
    S3_BUCKET: E2E.s3Bucket,
    S3_ACCESS_KEY: 'local',
    S3_SECRET_KEY: 'local',
    SMTP_HOST: 'localhost',
    SMTP_PORT: E2E.smtpPort,
    // Blank, so a developer's real SMTP login in the API's .env does not apply: e2e reads Mailpit.
    SMTP_USER: '',
    SMTP_PASS: '',
    MAIL_FROM: 'no-reply@labconnect.local',
    PAYMENT_GATEWAY: 'mock',
    PAYMENT_WEBHOOK_SECRET: 'e2e-webhook-secret',
    PAYOUT_PROVIDER: 'mock',
    GSTIN_VERIFIER: 'mock',
    MESSAGE_SENDER: 'log',
    SWEEP_INTERVAL_MINUTES: '5',
  };
}

/** The compiled API used by the run (`scripts/e2e.mjs` builds it), apart from the dev watcher's `dist`. */
export const API_BUILD_DIR = resolve(API_DIR, 'dist-e2e');
/** The web build used by the run, apart from the dev server's `.next`. */
export const WEB_DIST_DIR = '.next-e2e';
