#!/usr/bin/env node
// Repo check for notion-blog. Fails when:
//  1. a real env file (.env, .env.local, .env.*.local, ...) is tracked by git (.env.example is allowed);
//  2. source files hardcode a Notion secret (strings like "secret_..." or "ntn_...");
//  3. package-lock.json is tracked next to yarn.lock (the repo is installed with yarn; a second lockfile drifts).
// Usage: node scripts/check-repo.mjs
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
const errors = [];

for (const f of tracked) {
  const base = f.split('/').pop();
  if (/^\.env($|\.)/.test(base) && base !== '.env.example') errors.push(f + ': env file is tracked; keep secrets out of git and use .env.local');
}

for (const f of tracked.filter((f) => /\.(js|jsx|ts|tsx|mjs|json|md)$/.test(f) && !f.endsWith('package-lock.json'))) {
  const s = fs.readFileSync(f, 'utf8');
  if (/\b(secret_[A-Za-z0-9]{20,}|ntn_[A-Za-z0-9]{20,})/.test(s)) errors.push(f + ': looks like it contains a Notion API secret');
}

if (tracked.includes('package-lock.json') && tracked.includes('yarn.lock')) {
  errors.push('package-lock.json is tracked alongside yarn.lock; install with yarn and do not commit package-lock.json');
}

if (errors.length) {
  console.error('check-repo: ' + errors.length + ' problem(s)');
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('check-repo OK: no tracked env files, no hardcoded Notion secrets, single lockfile');
