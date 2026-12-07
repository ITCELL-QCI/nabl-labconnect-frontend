#!/usr/bin/env node
/**
 * End-to-end run: prepares a separate environment, starts the servers, runs Playwright, stops everything.
 *
 *   pnpm e2e                  prepare, build, start, run every spec, stop
 *   pnpm e2e -- <args>        extra arguments go to `playwright test` (a file, `--grep`, `--headed`)
 *   pnpm e2e:up               prepare, build and start, then wait (Ctrl-C stops); run specs with `pnpm e2e:test`
 *
 * Environment (see e2e/config.mjs): database `labconnect_e2e` on the dev Postgres, Redis database 5,
 * bucket `labconnect-e2e`, API on 3141, worker, web on 3140. The dev database, Redis database, bucket
 * and ports 3100/3101 are never touched. Set E2E_SKIP_BUILD=1 to reuse the last builds.
 *
 * Needs the services of `nabl-labconnect-backend/docker-compose.yml` (Postgres, Redis, S3 storage, Mailpit).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { API_BUILD_DIR, API_DIR, API_URL, E2E, WEB_DIR, WEB_DIST_DIR, WEB_URL, apiEnv } from '../e2e/config.mjs';

const mode = process.argv[2] === 'up' ? 'up' : 'run';
const playwrightArgs = process.argv.slice(mode === 'up' ? 3 : 2).filter((arg) => arg !== '--');
const LOG_DIR = join(WEB_DIR, '.tmp', 'e2e', 'logs');
const children = [];

function log(message) {
  console.log(`[e2e] ${message}`);
}

/** Runs a command to completion; rejects on a non-zero exit. */
function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options, env: { ...process.env, ...options.env } });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(' ')} exited with ${code}`))));
  });
}

/** Starts a long-running server in its own process group, logging to .tmp/e2e/logs/<name>.log. */
function start(name, command, args, options) {
  const out = openSync(join(LOG_DIR, `${name}.log`), 'w');
  const child = spawn(command, args, { ...options, env: { ...process.env, ...options.env }, stdio: ['ignore', out, out], detached: true });
  children.push({ name, child });
  child.on('exit', (code, signal) => {
    if (!stopping) log(`${name} stopped unexpectedly (${signal ?? code}); see .tmp/e2e/logs/${name}.log`);
  });
  return child;
}

let stopping = false;
async function stopAll() {
  if (stopping) return;
  stopping = true;
  for (const { name, child } of children.reverse()) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      continue;
    }
    const exited = await Promise.race([
      new Promise((resolve) => child.once('exit', () => resolve(true))),
      new Promise((resolve) => setTimeout(() => resolve(false), 5000)),
    ]);
    if (!exited) {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
    log(`stopped ${name}`);
  }
}

async function waitFor(url, name, timeoutMs = 120_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return;
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${name} did not answer at ${url} within ${timeoutMs / 1000}s`);
}

async function portFree(port) {
  try {
    await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(1000) });
    return false;
  } catch {
    return true;
  }
}

async function createDatabase() {
  const { Client } = createRequire(join(API_DIR, 'package.json'))('pg');
  const client = new Client({ connectionString: `${E2E.pgUrl}/postgres` });
  await client.connect();
  try {
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [E2E.database]);
    if (found.rowCount === 0) {
      await client.query(`CREATE DATABASE "${E2E.database.replace(/"/g, '')}"`);
      log(`created database ${E2E.database}`);
    }
  } finally {
    await client.end();
  }
}

/**
 * Empties the e2e Redis database so every run starts clean: the API's rate limits (5 sign-in codes
 * per email in 15 minutes) would otherwise carry over, and a second run soon after would be refused.
 */
async function clearRedis() {
  if (E2E.redisDb === '0') throw new Error('The e2e run must not use the dev Redis database 0.');
  const Redis = createRequire(join(API_DIR, 'package.json'))('ioredis');
  const redis = new (Redis.default ?? Redis)(`${E2E.redisUrl}/${E2E.redisDb}`);
  try {
    await redis.flushdb();
  } finally {
    redis.disconnect();
  }
}

async function createBucket() {
  const response = await fetch(`${E2E.s3Endpoint}/${E2E.s3Bucket}`, { method: 'PUT' });
  if (!response.ok && response.status !== 409) throw new Error(`Could not create bucket ${E2E.s3Bucket}: ${response.status}`);
}

async function prepare() {
  mkdirSync(LOG_DIR, { recursive: true });
  for (const port of [E2E.webPort, E2E.apiPort]) {
    if (!(await portFree(port))) throw new Error(`Port ${port} is in use. Stop the earlier e2e servers first.`);
  }
  const env = apiEnv();
  log(`database ${E2E.database}, Redis db ${E2E.redisDb}, bucket ${E2E.s3Bucket}`);
  await createDatabase();
  await clearRedis();
  await createBucket();
  await run('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { cwd: API_DIR, env });
  await run('pnpm', ['exec', 'prisma', 'db', 'seed'], { cwd: API_DIR, env });

  const skipBuild = process.env.E2E_SKIP_BUILD === '1' && existsSync(join(API_BUILD_DIR, 'main.js')) && existsSync(join(WEB_DIR, WEB_DIST_DIR, 'BUILD_ID'));
  if (skipBuild) {
    log('reusing the previous builds (E2E_SKIP_BUILD=1)');
  } else {
    log('building the API into dist-e2e');
    rmSync(API_BUILD_DIR, { recursive: true, force: true });
    await run('pnpm', ['exec', 'tsc', '-p', 'tsconfig.build.json', '--outDir', API_BUILD_DIR, '--tsBuildInfoFile', join(API_BUILD_DIR, 'tsconfig.tsbuildinfo')], { cwd: API_DIR });
    log(`building the web app into ${WEB_DIST_DIR}`);
    // The build points next-env.d.ts at its own folder; put back what the dev setup had.
    const nextEnv = join(WEB_DIR, 'next-env.d.ts');
    const nextEnvBefore = existsSync(nextEnv) ? readFileSync(nextEnv, 'utf8') : null;
    try {
      await run('pnpm', ['exec', 'next', 'build'], { cwd: WEB_DIR, env: { NEXT_DIST_DIR: WEB_DIST_DIR, NEXT_PUBLIC_API_URL: API_URL } });
    } finally {
      if (nextEnvBefore !== null) writeFileSync(nextEnv, nextEnvBefore);
    }
  }

  start('api', 'node', [join(API_BUILD_DIR, 'main.js')], { cwd: API_DIR, env });
  start('worker', 'node', [join(API_BUILD_DIR, 'worker.js')], { cwd: API_DIR, env });
  start('web', 'pnpm', ['exec', 'next', 'start', '--port', String(E2E.webPort)], {
    cwd: WEB_DIR,
    env: { NEXT_DIST_DIR: WEB_DIST_DIR, NEXT_PUBLIC_API_URL: API_URL },
  });
  await waitFor(`${API_URL}/settings/rates`, 'API');
  await waitFor(`${WEB_URL}/login`, 'web');
  log(`API ${API_URL}, web ${WEB_URL}, worker running`);
}

process.on('SIGINT', () => stopAll().then(() => process.exit(130)));
process.on('SIGTERM', () => stopAll().then(() => process.exit(143)));

let exitCode = 0;
try {
  await prepare();
  if (mode === 'up') {
    log('servers are up; run `pnpm e2e:test` in another terminal. Ctrl-C stops them.');
    await new Promise(() => {});
  }
  await run('pnpm', ['exec', 'playwright', 'test', ...playwrightArgs], { cwd: WEB_DIR });
} catch (error) {
  console.error(`[e2e] ${error instanceof Error ? error.message : error}`);
  exitCode = 1;
} finally {
  await stopAll();
}
process.exit(exitCode);
