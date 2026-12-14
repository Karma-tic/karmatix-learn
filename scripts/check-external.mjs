// Checks every external link in the curated data. Runs weekly in CI and on demand.
// Some sites block bots (403/429); those are reported as warnings, not failures.
// Timeouts and server errors (5xx) are retried once, more slowly. If they still fail they
// are warnings too: they are usually a slow or briefly down site, not a dead link.
// Only real dead ends fail the run: 404, 410, other 4xx, and DNS or connection errors.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data');
const read = (n) => JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8'));
const urls = [...new Set([
  ...read('resources').map((r) => r.url),
  ...read('certifications').map((c) => c.url),
  ...read('courses').map((c) => c.url).filter(Boolean),
])];

const UA = 'Mozilla/5.0 (compatible; KarmatixLearnLinkCheck/1.0; +https://learn.karmatix.in)';
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const flaky = (r) => !r.ok && (r.status === 'timeout' || (typeof r.status === 'number' && r.status >= 500));

async function check(url, slow = false) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, {
        method, redirect: 'follow',
        headers: { 'user-agent': slow ? BROWSER_UA : UA, accept: 'text/html,*/*' },
        signal: AbortSignal.timeout(slow ? 45000 : 20000),
      });
      if (res.ok) return { url, status: res.status, ok: true };
      if (method === 'GET') return { url, status: res.status, ok: false };
    } catch (e) {
      if (method === 'GET') return { url, status: e.name === 'TimeoutError' ? 'timeout' : 'error', ok: false };
    }
  }
}

const results = [];
const queue = [...urls];
await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) results.push(await check(queue.shift())); }));

// Second, slower try for timeouts and server errors
const retry = results.filter(flaky);
if (retry.length) {
  await new Promise((r) => setTimeout(r, 5000));
  for (const r of retry) Object.assign(r, await check(r.url, true));
}

const blocked = results.filter((r) => !r.ok && [401, 403, 405, 406, 429, 999].includes(r.status));
const unreachable = results.filter((r) => flaky(r) && !blocked.includes(r));
const broken = results.filter((r) => !r.ok && !blocked.includes(r) && !unreachable.includes(r));
blocked.forEach((r) => console.warn(`[warn] ${r.status} ${r.url} (site may block bots; check by hand)`));
unreachable.forEach((r) => console.warn(`[warn] ${r.status} ${r.url} (slow or down twice; check by hand)`));
broken.forEach((r) => console.error(`[broken] ${r.status} ${r.url}`));
console.log(`[External] ${results.length} links: ${results.length - blocked.length - unreachable.length - broken.length} ok, ${blocked.length} blocked, ${unreachable.length} unreachable, ${broken.length} broken.`);
if (broken.length) process.exit(1);
