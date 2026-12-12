// Camera picture: a quick start is 720p and steps up to a sharper picture when a picture is taken; "full" starts at the largest size.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../lib/logic.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('the camera picture is quick unless the visitor chose full size', () => {
  assert.equal(L.parseCamRes(null), 'quick');
  assert.equal(L.parseCamRes(undefined), 'quick');
  assert.equal(L.parseCamRes('quick'), 'quick');
  assert.equal(L.parseCamRes('full'), 'full');
  assert.equal(L.parseCamRes('banana'), 'quick', 'an unknown value counts as quick');
});

test('quick asks for 720p, full asks for the largest picture, both as ideals', () => {
  assert.deepEqual(L.cameraSize('quick'), { width: { ideal: 1280 }, height: { ideal: 720 } });
  assert.deepEqual(L.cameraSize('full'), { width: { ideal: 3840 }, height: { ideal: 2160 } });
  assert.deepEqual(L.cameraSize(null), L.CAMERA_QUICK, 'no setting means quick');
});

test('the AR view reads the setting, starts at its size, and steps a quick start up when a picture is taken', () => {
  const ar = read('ar-view.js');
  assert.match(ar, /camRes = o\.getCamRes \? L\.parseCamRes\(o\.getCamRes\(\)\) : 'quick'/);
  assert.match(ar, /function stepUp\(\)/);
  assert.match(ar, /if \(!stream \|\| camRes !== 'quick' \|\| stepped/, 'only a quick start steps up, once');
  assert.match(ar, /t\.applyConstraints\(L\.CAMERA_FULL\)/);
  assert.match(ar, /function snap\(\) \{\n      stepUp\(\);/, 'lining up the sky steps up');
  assert.match(ar, /function capture\(\) \{\n      stepUp\(\);/, 'a picture steps up');
});

test('app.js passes the saved setting to the AR view', () => {
  assert.match(read('app.js'), /getCamRes: \(\) => window\.FarGemsLogic\.parseCamRes\(storedValue\('fg\.camRes'\)\)/);
});

test('settings saves the camera picture, and the choice is in the Display list after the AR switches', () => {
  const js = read('settings.js');
  assert.match(js, /\$\('#camResSelect'\)\.value = L\.parseCamRes\(storage\.getItem\('fg\.camRes'\)\)/);
  assert.match(js, /setItem\('fg\.camRes', L\.parseCamRes\(e\.target\.value\)\)/);
  const html = read('settings.html');
  const order = [...html.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]);
  const at = (t) => order.indexOf(t);
  assert.ok(at('Show virtual objects in the AR view') < at('Camera picture'), 'the camera picture comes after the AR switches');
  assert.ok(at('Camera picture') < at('Distance and speed'), 'and before the units');
  const select = html.match(/<select id="camResSelect"[\s\S]*?<\/select>/)[0];
  assert.match(select, /<option value="quick">/);
  assert.match(select, /<option value="full">/);
});

test('settings page: the most used cards come first, the least used last', () => {
  const html = read('settings.html');
  const cards = [...html.matchAll(/aria-labelledby="([a-zA-Z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(cards, ['layersTitle', 'displayTitle', 'locTitle', 'calTitle', 'compassTitle', 'shareTitle']);
});
