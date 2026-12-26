#!/usr/bin/env node
// Verification helper for notion-blog (Next.js blog backed by a Notion database).
//
//   node .cursor/skills/verify-notion-blog/scripts/verify.mjs launch
//   node .cursor/skills/verify-notion-blog/scripts/verify.mjs doctor
//   node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive <list|article|not-found|checks>
//   node .cursor/skills/verify-notion-blog/scripts/verify.mjs cleanup
//
// Starts the mock Notion API (scripts/mock-notion.mjs) on 127.0.0.1:4431, builds with
// NOTION_API_BASE_URL pointed at it, serves with `next start` on 127.0.0.1:4430, drives headless Chrome (Playwright).
// If NOTION_TOKEN and NOTION_DATABASE_ID are set in the environment and REAL_NOTION=1, the real Notion API is used instead.
// Env: PORT (default 4430), MOCK_PORT (default 4431), PLAYWRIGHT (path to playwright index.mjs).
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const RUN = '/tmp/verify-notion-blog-run';
const EV = '/tmp/verify-notion-blog-evidence';
const PORT = Number(process.env.PORT || 4430);
const MOCK_PORT = Number(process.env.MOCK_PORT || 4431);
const BASE = 'http://127.0.0.1:' + PORT;
const REAL = process.env.REAL_NOTION === '1' && process.env.NOTION_TOKEN && process.env.NOTION_DATABASE_ID;
const [cmd, arg] = process.argv.slice(2);
const log = (...a) => console.log(...a);
const fail = (m) => { console.error('FAIL:', m); process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portOpen = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1'); s.on('connect', () => { s.destroy(); res(true); }); s.on('error', () => res(false)); });

async function loadChromium() {
  const tries = [process.env.PLAYWRIGHT, 'playwright', '/workspace/verify-tools/node_modules/playwright/index.mjs'].filter(Boolean);
  for (const t of tries) {
    try {
      let spec = t;
      if (!t.startsWith('/') && !t.startsWith('file:')) { try { spec = createRequire(path.join(ROOT, 'package.json')).resolve(t); } catch {} }
      const m = await import(spec.startsWith('/') ? pathToFileURL(spec).href : spec);
      const c = m.chromium || m.default?.chromium;
      if (c) return c;
    } catch {}
  }
  throw new Error('Playwright not found; set PLAYWRIGHT=/path/to/playwright/index.mjs');
}

function startDetached(cmdline, args, logFile, env) {
  const fd = fs.openSync(path.join(RUN, logFile), 'w');
  const p = spawn(cmdline, args, { cwd: ROOT, detached: true, stdio: ['ignore', fd, fd], env: { ...process.env, ...env } });
  p.unref();
  return p.pid;
}

async function launch() {
  fs.mkdirSync(RUN, { recursive: true });
  fs.mkdirSync(EV, { recursive: true });
  if (await portOpen(PORT)) throw new Error('port ' + PORT + ' busy; run cleanup or set PORT');
  const env = {};
  if (REAL) {
    log('using the real Notion API from NOTION_TOKEN / NOTION_DATABASE_ID');
  } else {
    if (await portOpen(MOCK_PORT)) throw new Error('mock port ' + MOCK_PORT + ' busy; run cleanup or set MOCK_PORT');
    const mp = startDetached(process.execPath, [path.join(HERE, 'mock-notion.mjs')], 'mock.log', { MOCK_PORT: String(MOCK_PORT) });
    fs.writeFileSync(path.join(RUN, 'mock.pid'), String(mp));
    for (let i = 0; i < 40 && !(await portOpen(MOCK_PORT)); i++) await sleep(250);
    Object.assign(env, { NOTION_TOKEN: 'mock-token', NOTION_DATABASE_ID: 'mock-database', NOTION_API_BASE_URL: 'http://127.0.0.1:' + MOCK_PORT });
    log('mock Notion API pid ' + mp + ' on http://127.0.0.1:' + MOCK_PORT);
  }
  fs.writeFileSync(path.join(RUN, 'mode'), REAL ? 'real' : 'mock');
  const b = spawnSync('npx', ['next', 'build'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env } });
  fs.writeFileSync(path.join(RUN, 'build.log'), b.stdout + b.stderr);
  if (b.status !== 0) throw new Error('next build failed; see ' + path.join(RUN, 'build.log'));
  log('next build OK');
  const sp = startDetached('npx', ['next', 'start', '-H', '127.0.0.1', '-p', String(PORT)], 'server.log', env);
  fs.writeFileSync(path.join(RUN, 'server.pid'), String(sp));
  for (let i = 0; i < 80; i++) { try { const r = await fetch(BASE + '/'); if (r.status < 500) break; } catch {} await sleep(250); }
  log('next start pid ' + sp + ' on ' + BASE + '/');
}

async function withPage(fn) {
  const chromium = await loadChromium();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const rec = { consoleErrors: [], failed: [] };
  page.on('console', (m) => { if (m.type() === 'error') rec.consoleErrors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => rec.consoleErrors.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) rec.failed.push(r.status() + ' ' + r.url()); });
  try { return await fn(page, rec); } finally { await browser.close(); }
}
const shot = (page, name) => page.screenshot({ path: path.join(EV, name + '.png'), fullPage: true });
const save = (name, data) => fs.writeFileSync(path.join(EV, name + '.json'), JSON.stringify(data, null, 2));
const clean = (a) => a.map((t) => t.replace(/s+/g, ' ').trim());
const mode = () => (fs.existsSync(path.join(RUN, 'mode')) ? fs.readFileSync(path.join(RUN, 'mode'), 'utf8') : 'unknown');
async function listPosts(page) {
  await page.goto(BASE + '/');
  await page.getByRole('heading', { name: 'All Posts' }).waitFor({ timeout: 20000 });
  const items = page.locator('ol li');
  const n = await items.count();
  const posts = [];
  for (let i = 0; i < n; i++) {
    const li = items.nth(i);
    posts.push({ title: (await li.locator('h3').innerText()).trim(), href: await li.locator('h3 a').getAttribute('href'), date: (await li.locator('p').innerText()).trim() });
  }
  return posts;
}

async function doctor() {
  if (!(await portOpen(PORT))) return fail('nothing on ' + PORT + '; run launch');
  const r = await fetch(BASE + '/');
  log('GET / -> ' + r.status + '; mode=' + mode() + (mode() === 'mock' ? '; mock health=' + JSON.stringify(await (await fetch('http://127.0.0.1:' + MOCK_PORT + '/__health')).json()) : ''));
  if (r.status !== 200) fail('home page not 200');
  await withPage(async (page, rec) => {
    const posts = await listPosts(page);
    log('posts: ' + JSON.stringify(posts));
    if (!posts.length) fail('no posts listed');
    if (posts.some((p) => !p.href || /undefined|null/.test(p.href))) fail('a post link has no slug');
    if (rec.failed.length) log('failed requests:', rec.failed.join('; '));
    if (rec.consoleErrors.length) log('console errors:', rec.consoleErrors.join(' | '));
    save('doctor', { mode: mode(), posts, failed: rec.failed, consoleErrors: rec.consoleErrors });
    await shot(page, 'doctor-home');
  });
  if (!process.exitCode) log('doctor OK');
}

const drives = {
  async list(page, rec) {
    const posts = await listPosts(page);
    const heading = (await page.locator('h2').first().innerText()).trim();
    await shot(page, 'list');
    const out = { mode: mode(), heading, posts, failed: rec.failed, consoleErrors: rec.consoleErrors };
    save('list', out); log(JSON.stringify(out));
    if (heading.toLowerCase() !== 'all posts' || !posts.length) fail('post list missing');
  },
  async article(page, rec) {
    const posts = await listPosts(page);
    const target = posts.find((p) => p.href === '/article/cars') || posts[0];
    await shot(page, 'article-list-before');
    await page.locator('ol li h3 a', { hasText: target.title }).first().click();
    await page.waitForURL('**/article/**', { timeout: 20000 });
    await page.locator('article h1').waitFor({ timeout: 20000 });
    const viaTitle = { url: new URL(page.url()).pathname, h1: (await page.locator('article h1').innerText()).trim(), blocks: clean(await page.locator('article section > *:not(a)').allInnerTexts()) };
    await shot(page, 'article-' + target.title.toLowerCase().replace(/W+/g, '-'));
    await page.getByRole('link', { name: '← Go home' }).click();
    await page.getByRole('heading', { name: 'All Posts' }).waitFor({ timeout: 20000 });
    const backUrl = new URL(page.url()).pathname;
    // second entry point: the "Read post →" link
    const li = page.locator('ol li').nth(posts.length - 1);
    const secondTitle = (await li.locator('h3').innerText()).trim();
    await li.getByRole('link', { name: 'Read post →' }).click();
    await page.locator('article h1').waitFor({ timeout: 20000 });
    const viaRead = { url: new URL(page.url()).pathname, h1: (await page.locator('article h1').innerText()).trim(), blocks: clean(await page.locator('article section > *:not(a)').allInnerTexts()) };
    await shot(page, 'article-read-link');
    const out = { mode: mode(), viaTitle, backUrl, secondTitle, viaRead, failed: rec.failed, consoleErrors: rec.consoleErrors };
    save('article', out); log(JSON.stringify(out));
    if (viaTitle.h1 !== target.title) fail('article title does not match the list title');
    if (!viaTitle.blocks.length) fail('article rendered no blocks');
    if (backUrl !== '/') fail('"← Go home" did not return to the list');
    if (viaRead.h1 !== secondTitle) fail('"Read post →" opened the wrong article');
  },
  async 'not-found'(page, rec) {
    const resp = await page.goto(BASE + '/article/does-not-exist');
    await page.waitForTimeout(1000);
    const body = (await page.locator('body').innerText()).replace(/s+/g, ' ').trim();
    await shot(page, 'not-found');
    const out = { mode: mode(), status: resp.status(), body: body.slice(0, 300), failed: rec.failed, consoleErrors: rec.consoleErrors };
    save('not-found', out); log(JSON.stringify(out));
  },
  async checks() {
    const out = {};
    for (const [name, c] of [['npx next lint', ['npx', ['next', 'lint']]], ['node scripts/check-repo.mjs', ['node', ['scripts/check-repo.mjs']]]]) {
      const r = spawnSync(c[0], c[1], { cwd: ROOT, encoding: 'utf8' });
      out[name] = { exit: r.status, tail: (r.stdout + r.stderr).trim().split("\n").slice(-6) };
      log(name + ': exit ' + r.status);
      if (r.status !== 0) fail(name + ' failed');
    }
    save('checks', out);
  },
};

async function cleanup() {
  for (const f of ['server.pid', 'mock.pid']) {
    const p = path.join(RUN, f);
    if (fs.existsSync(p)) { const pid = Number(fs.readFileSync(p, 'utf8')); try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch {} } }
  }
  await sleep(1200);
  const buildLog = path.join(RUN, 'build.log');
  if (fs.existsSync(buildLog)) { fs.mkdirSync(EV, { recursive: true }); fs.copyFileSync(buildLog, path.join(EV, 'build.log')); }
  fs.rmSync(RUN, { recursive: true, force: true });
  log('cleanup: port ' + PORT + ' open=' + (await portOpen(PORT)) + '; mock port ' + MOCK_PORT + ' open=' + (await portOpen(MOCK_PORT)) + '; evidence kept: ' + (fs.existsSync(EV) ? fs.readdirSync(EV).join(', ') : '(none)'));
}

try {
  if (cmd === 'launch') await launch();
  else if (cmd === 'doctor') await doctor();
  else if (cmd === 'cleanup') await cleanup();
  else if (cmd === 'drive' && drives[arg]) {
    if (arg === 'checks') await drives.checks();
    else await withPage((p, rec) => drives[arg](p, rec));
    if (!process.exitCode) log('drive ' + arg + ' OK');
  } else { console.error('usage: verify.mjs launch | doctor | drive <list|article|not-found|checks> | cleanup'); process.exitCode = 2; }
} catch (e) { fail(e.stack || e.message); }
