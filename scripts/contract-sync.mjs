#!/usr/bin/env node
/**
 * Copies the API contract from the API repo into this repo.
 *
 *   pnpm contract:sync    copy ../nabl-labconnect-backend/src/contract/**\/*.ts into src/contract/
 *   pnpm contract:check   exit 1 when src/contract/ differs from the source
 *
 * The API repo location can be overridden with LAB_CONNECT_API_DIR.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = resolve(root, process.env.LAB_CONNECT_API_DIR ?? '../nabl-labconnect-backend');
const sourceDir = join(apiDir, 'src', 'contract');
const targetDir = join(root, 'src', 'contract');
const check = process.argv.includes('--check');

const HEADER =
  '// GENERATED FILE. Do not edit.\n' +
  '// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.\n\n';

/** Every .ts file under dir (not *.spec.ts), as sorted paths relative to dir. */
function listTs(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const full = join(current, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) out.push(relative(dir, full));
    }
  };
  walk(dir);
  return out.sort();
}

function removeEmptyDirs(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      removeEmptyDirs(full);
      if (readdirSync(full).length === 0) rmSync(full, { recursive: true });
    }
  }
}

if (!existsSync(sourceDir)) {
  const where = relative(root, sourceDir).split(sep).join('/');
  if (check) {
    console.log(`contract:check skipped: API repo not found at ${where}. The committed copy in src/contract is used as is.`);
    process.exit(0);
  }
  console.error(`contract:sync failed: API contract not found at ${where}. Clone nabl-labconnect-backend next to this repo or set LAB_CONNECT_API_DIR.`);
  process.exit(1);
}

const sourceFiles = listTs(sourceDir);
const targetFiles = listTs(targetDir);
const expected = new Map(sourceFiles.map((file) => [file, HEADER + readFileSync(join(sourceDir, file), 'utf8')]));

if (check) {
  const problems = [];
  for (const [file, content] of expected) {
    const target = join(targetDir, file);
    if (!existsSync(target)) problems.push(`missing   ${file}`);
    else if (readFileSync(target, 'utf8') !== content) problems.push(`differs   ${file}`);
  }
  for (const file of targetFiles) if (!expected.has(file)) problems.push(`stale     ${file}`);
  if (problems.length) {
    console.error('contract:check failed: src/contract is out of date with the API repo.');
    for (const line of problems) console.error('  ' + line);
    console.error('Run `pnpm contract:sync`.');
    process.exit(1);
  }
  console.log(`contract:check passed: ${expected.size} file(s) match the API repo.`);
  process.exit(0);
}

let written = 0;
let removed = 0;
for (const file of targetFiles) {
  if (!expected.has(file)) {
    rmSync(join(targetDir, file));
    removed += 1;
  }
}
for (const [file, content] of expected) {
  const target = join(targetDir, file);
  mkdirSync(dirname(target), { recursive: true });
  if (!existsSync(target) || readFileSync(target, 'utf8') !== content) {
    writeFileSync(target, content);
    written += 1;
  }
}
removeEmptyDirs(targetDir);
console.log(`contract:sync done: ${expected.size} file(s) in src/contract (${written} written, ${removed} stale removed).`);
