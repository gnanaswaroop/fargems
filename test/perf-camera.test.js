// The camera asks for the back camera, at 720p as an ideal (not a must) on a quick start, so a phone starts it sooner.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../lib/logic.js');

test('the AR camera asks for the back camera, sized from the camera picture setting, as an ideal and not a must', () => {
  const ar = fs.readFileSync(path.join(__dirname, '..', 'ar-view.js'), 'utf8');
  assert.match(ar, /getUserMedia\(\{ video: \{ facingMode: \{ ideal: 'environment' \}, \.\.\.L\.cameraSize\(camRes\) \}, audio: false \}\)/);
  assert.doesNotMatch(ar, /width: \{ exact|height: \{ exact/, 'no exact sizes, which a phone may refuse');
  assert.deepEqual(L.CAMERA_QUICK, { width: { ideal: 1280 }, height: { ideal: 720 } }, 'a quick start is 720p');
});
