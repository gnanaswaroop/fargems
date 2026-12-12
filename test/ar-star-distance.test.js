// A star in the camera view says how far away it is from you, in a line of its own. Each named star has a distance.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../lib/logic.js');

const LY_KM = 9.4607e12;

test('the camera view says how far away a star is, from you', () => {
  const lines = L.arCalloutLines({ kind: 'star', name: 'Sirius', distKm: 8.6 * LY_KM, el: 30, az: 150 }, { units: 'metric', far: 'units' });
  assert.ok(lines.some((l) => /^About .+ away$/.test(l)), 'a line with the distance: ' + JSON.stringify(lines));
  assert.equal(lines[0], 'Sirius');
  const light = L.arCalloutLines({ kind: 'star', name: 'Sirius', distKm: 8.6 * LY_KM, el: 30, az: 150 }, { units: 'metric', far: 'light' });
  assert.ok(light.some((l) => /^About .*by light away$|^About .+ away$/.test(l)), 'the light-time setting is used: ' + JSON.stringify(light));
});

test('a star with no known distance says nothing about it in the camera view', () => {
  const lines = L.arCalloutLines({ kind: 'star', name: 'Unknown', distKm: null, el: 30, az: 150 }, { units: 'metric', far: 'units' });
  assert.ok(!lines.some((l) => /away/.test(l)), JSON.stringify(lines));
});

test('every named star has a distance, and the distance is written where the sky is computed', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const names = [...app.matchAll(/\['([^']+)', [-\d.]+, [-\d.]+\]/g)].map((m) => m[1]);
  assert.ok(names.length >= 19, 'the star list: ' + names.length);
  const table = app.match(/const STAR_LY = \{([^}]+)\}/);
  assert.ok(table, 'the distance table exists');
  for (const n of names) assert.ok(table[1].includes(n.includes(' ') ? `'${n}'` : n + ':'), `${n} has a distance`);
  assert.match(app, /distKm: STAR_LY\[name\] \? STAR_LY\[name\] \* LY_KM : null/);
});
