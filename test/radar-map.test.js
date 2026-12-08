'use strict';
// The street map under the radar: the ground is drawn as seen at one height, and nothing is fetched until the layer is turned on.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../lib/radarmap.js');
const L = require('../lib/logic.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b);

test('a point in the sky maps to the ground under it at the reference height', () => {
  const up45 = M.groundOffsetKm(90, 45); // due east, halfway up: as far east as it is high
  near(up45.east, M.REF_KM, 1e-9); near(up45.north, 0, 1e-9);
  const n = M.groundOffsetKm(0, 30, 10); near(n.north, 10 / Math.tan(Math.PI / 6)); near(n.east, 0, 1e-9);
  near(M.groundOffsetKm(200, 89.9).km, 0, 0.1); // straight up is right over you
  assert.equal(M.groundOffsetKm(10, 5), null, 'too near the horizon: the ground is too far away to draw');
  near(M.rangeKm(), 10 / Math.tan(20 * Math.PI / 180));
});

test('pixelToSky undoes the radar projection, turned and mirrored', () => {
  const R = 100, D2R = Math.PI / 180;
  for (const [az, el, rot, sgn] of [[40, 30, 0, 1], [250, 70, 120, 1], [10, 15, 300, -1]]) {
    const r = (90 - el) / 90 * R, th = (az - rot) * D2R, dx = sgn * r * Math.sin(th), dy = -r * Math.cos(th);
    const p = M.pixelToSky(dx, dy, R, rot, sgn);
    near(p.el, el, 1e-6); near(((p.az - az + 540) % 360) - 180, 0, 1e-6);
  }
  assert.equal(M.pixelToSky(101, 0, 100, 0, 1), null, 'outside the radar');
});

test('the world picture and the zoom: the sample place lands on the right tile and one tile covers the range', () => {
  const w = M.worldPx(17.4435, 78.3772, 9);
  assert.equal(Math.floor(w.x / 256), 367); assert.equal(Math.floor(w.y / 256), 230);
  for (const lat of [0, 17.44, 51.5, 64, -33.9]) {
    const z = M.pickZoom(lat);
    assert.ok(M.metresPerPx(lat, z) * 256 >= M.rangeKm() * 1000 * 0.99 || z === 3 || z === 15, 'a tile is at least as wide as the range at ' + lat + ' (z' + z + ')');
  }
  assert.equal(M.pickZoom(17.4435), 10);
});

test('the 5 by 5 tiles round a place, and tile addresses wrap round the world', () => {
  const { tiles } = M.tilesAround(17.4435, 78.3772, 11);
  assert.equal(tiles.length, 25);
  assert.equal(tiles[12].url, 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/11/923/1469');
  assert.equal(M.tilesAround(17.4435, 78.3772, 11, 1).tiles.length, 9);
  assert.equal(M.mapZoom(17.4435), 11, 'one finer than the zoom whose single tile covers the range');
  assert.equal(M.tileUrl(2, -1, 1), 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/2/1/3');
  assert.ok(M.tilesAround(-85, 10, 4).tiles.every((t) => t.y >= 0 && t.y < 16), 'no tile past the poles');
});

test('the map layer is off by default, listed in Settings, and the page only reaches for map pictures when it is on', () => {
  assert.equal(L.defaultLayers().map, false);
  assert.match(L.LAYER_LABELS.map, /Street map/);
  const app = read('app.js'), v = read('viewer.html'), sw = read('sw.js'), s = read('settings.html');
  assert.match(app, /if \(mapH && mapEnsure\(mapH\.km\)\)/);
  assert.match(app, /FarGemsRadarMap\.ATTRIBUTION/, 'the credit is shown with the map');
  assert.ok(v.indexOf('lib/moon.js') < v.indexOf('lib/radarmap.js') && v.indexOf('lib/radarmap.js') < v.indexOf('src="app.js"'));
  assert.match(sw, /'lib\/radarmap\.js'/);
  assert.match(s, /fetches map pictures/);
  assert.match(M.TILE_URL, /^https:\/\//);
  assert.match(v, /img-src [^;]*https:/, 'the page may show pictures from other https hosts');
});

test('the map is drawn at the height of the flight you are looking at, so that flight is right over its place and a low flight gives a closer map', () => {
  const fl = [{ id: 'a', altKm: 11.2, el: 40, range: 14 }, { id: 'b', altKm: 3.1, el: 35, range: 5 }, { id: 'c', altKm: 6, el: 8, range: 2 }, { id: 'd', altKm: 0, el: 60, range: 1 }];
  assert.deepEqual(M.mapHeight(fl, 'a'), { km: 11, id: 'a' }, 'the picked flight');
  assert.deepEqual(M.mapHeight(fl, null), { km: 3, id: 'b' }, 'else the nearest flight that is high enough on the map (not one too near the horizon, not one on the ground)');
  assert.deepEqual(M.mapHeight(fl, 'c'), { km: 3, id: 'b' }, 'a picked flight too near the horizon to be on the map is not used');
  assert.deepEqual(M.mapHeight([], null), { km: M.REF_KM, id: null }, 'no flight: an airliner\'s height');
  assert.equal(M.mapHeight([{ id: 'x', altKm: 40, el: 50, range: 1 }], null).km, 13, 'kept to a sensible height');
  assert.ok(M.mapZoom(17.4435, M.rangeKm(3)) > M.mapZoom(17.4435, M.rangeKm(11)), 'a lower flight gives a more zoomed in map');
});

test('a Map button right under the radar turns the street map on and off, and remembers the choice', () => {
  const v = read('viewer.html'), app = read('app.js');
  assert.match(v, /<button id="mapBtn" class="btn" type="button" aria-pressed="false" aria-label="Street map under the radar"[^>]*>Map<\/button>/);
  assert.ok(v.indexOf('id="arBtn"') < v.indexOf('id="mapBtn"') && v.indexOf('id="mapBtn"') < v.indexOf('id="legendBtn"') && v.indexOf('id="legendBtn"') < v.indexOf('id="status"'), 'in the bar under the radar');
  assert.match(app, /\$\('#mapBtn'\)\.onclick = \(\) => \{ state\.filters = L\.toggleLayer\(state\.filters, 'map'\); lsSet\('fg\.layers', state\.filters\);/);
  assert.match(app, /setAttribute\('aria-pressed'/);
});

test('helicopters are told apart from planes: by the feed category or the type code, with their own type name and icon', () => {
  const L = require('../lib/logic.js'), app = read('app.js');
  assert.equal(L.isHelicopter({ cat: 'A7', type: '' }), true, 'category A7 is rotorcraft');
  assert.equal(L.isHelicopter({ cat: '', type: 'ec35' }), true, 'a helicopter type code');
  assert.equal(L.isHelicopter({ cat: 'A3', type: 'A320' }), false);
  assert.equal(L.isHelicopter(null), false);
  assert.deepEqual(L.typeOf({ kind: 'air', ac: { type: 'R44' } }), { key: 'heli', label: 'Helicopter' });
  assert.deepEqual(L.typeOf({ kind: 'air', ac: { type: 'B738' } }), { key: 'air', label: 'Aircraft' });
  const p = L.parseV2({ ac: [{ hex: 'abc123', lat: 17.4, lon: 78.4, alt_baro: 900, category: 'A7', t: 'B06' }] });
  assert.equal(p[0].cat, 'A7');
  assert.match(app, /isHelicopter\(o\.ac\)\) \{[^}]*drawHeli\(/);
  assert.match(app, /heli: \(\) => '<svg/);
});
