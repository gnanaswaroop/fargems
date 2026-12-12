// The camera asks for a 720p picture as an ideal (so a phone starts it sooner), and still asks for the back camera.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('the AR camera asks for the back camera at 720p as an ideal, not as a must', () => {
  const ar = fs.readFileSync(path.join(__dirname, '..', 'ar-view.js'), 'utf8');
  assert.match(ar, /getUserMedia\(\{ video: \{ facingMode: \{ ideal: 'environment' \}, width: \{ ideal: 1280 \}, height: \{ ideal: 720 \} \}, audio: false \}\)/);
  assert.doesNotMatch(ar, /width: \{ exact|height: \{ exact|width: 1280[,\s]|facingMode: 'environment'[^}]/, 'no exact sizes, which a phone may refuse');
});
