// The service worker keeps one saved copy of each build-addressed file (?v=<build>), serves it first, and drops copies of older builds.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('the service worker serves build-addressed files from its saved copy first, and clears older copies of the same file', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.match(sw, /const VERSION = 'fargems-v4';/, 'a new cache name, so the old one is cleared on activate');
  assert.match(sw, /url\.origin === self\.location\.origin && url\.searchParams\.has\('v'\)/, 'build-addressed files are handled first');
  assert.match(sw, /const hit = await cache\.match\(req\);\s*if \(hit\) return hit;/, 'a saved copy is used without asking the server');
  assert.match(sw, /u\.pathname === url\.pathname && u\.search !== url\.search\) await cache\.delete\(old\)/, 'older copies of the same file are dropped');
  assert.match(sw, /version\.json'\)\) return;/, 'the build check is never saved or served from the cache');
});
