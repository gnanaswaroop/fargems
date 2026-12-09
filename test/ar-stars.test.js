// The camera view draws the stars the radar draws (when the Stars layer is on), so a star you can see on the radar is in the camera view too.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('the camera view draws stars when the Stars layer is on, and names only the one that is picked', () => {
  const ar = fs.readFileSync(path.join(__dirname, '..', 'ar-view.js'), 'utf8');
  assert.match(ar, /star = ob\.kind === 'star'/, 'stars are read from the sky list');
  assert.match(ar, /&& !\(star && F\.star\)\) continue;/, 'skipped only when the Stars layer is off');
  assert.match(ar, /\} else if \(star\) \{[\s\S]*?ctx\.arc\(0, 0, isSel \? 4\.5 : 3/, 'a small dot, as on the radar');
  assert.match(ar, /\(F\.labels && !star\) \|\| isSel/, 'stars get a name only when picked');
});
