/* FarGems radar map: the maths for laying a street map under the radar. Browser: window.FarGemsRadarMap. Node: require('../lib/radarmap.js').
 *
 * The radar is a view of the sky (straight up in the middle, the horizon at the edge), the map is the ground. To line them up the
 * ground is drawn as it would look projected onto the sky at one height (an airliner's cruising height): a plane at that height
 * sits right over the place on the map it is really above, and a plane lower or higher is a little off. Near the horizon the
 * ground is very far away, so the map stops at MIN_EL degrees up. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FarGemsRadarMap = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const D2R = Math.PI / 180;
  const REF_KM = 10, MIN_EL = 20, EARTH_M = 40075016.686, TILE = 256;
  // Esri World Imagery (satellite pictures, no names), drawn faded over the dark radar. It needs no key. Esri's terms and credit line apply, and a
  // production site should confirm them (or use its own tiles or a keyed service) by changing TILE_URL and ATTRIBUTION. Tiles are fetched by the page only when the Map layer is on.
  const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', TILE_SCALE = 1, RING = 2; // RING 2: the 5 by 5 tiles round you, at the zoom after the one that just covers the range, so the ground right above you is sharp
  const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics';

  // How far from you, on the ground, the sky direction (azimuth, elevation) is when seen at height hKm: east and north in km.
  // Null at or below minEl, where the ground is too far away to draw.
  function groundOffsetKm(az, el, hKm = REF_KM, minEl = MIN_EL) {
    if (!(el >= minEl)) return null;
    const d = hKm / Math.tan(el * D2R);
    return { east: d * Math.sin(az * D2R), north: d * Math.cos(az * D2R), km: d };
  }

  // The height the map is drawn at: that of the flight being looked at (the picked one, else the nearest that is high enough to be on the map),
  // so that flight sits right over the place it is really above and the map is as close in as that flight needs. Without one, an airliner's height.
  // flights: { id, altKm, el, range }. Rounded to a whole km, so the map is not redrawn for every small change.
  function mapHeight(flights, selId, minEl = MIN_EL) {
    const ok = (f) => f && f.altKm > 0.3 && f.el >= minEl;
    const pick = flights.find((f) => f.id === selId && ok(f)) || flights.filter(ok).sort((a, b) => a.range - b.range)[0];
    return pick ? { km: Math.max(1, Math.min(13, Math.round(pick.altKm))), id: pick.id } : { km: REF_KM, id: null };
  }

  // The ground distance at the edge of the map (where elevation is minEl).
  function rangeKm(hKm = REF_KM, minEl = MIN_EL) { return hKm / Math.tan(minEl * D2R); }

  // The sky direction of a point on the radar, dx and dy pixels from its centre (y down), for a radar of radius R turned by rot degrees,
  // with sgn 1 when east is on the right. The inverse of the radar's own projection.
  function pixelToSky(dx, dy, R, rot, sgn) {
    const r = Math.hypot(dx, dy);
    if (r > R) return null;
    const th = Math.atan2(sgn * dx, -dy);
    return { az: ((th / D2R + rot) % 360 + 360) % 360, el: 90 - r / R * 90 };
  }

  // Web Mercator: the world as one big picture TILE * 2^z pixels wide.
  function worldPx(lat, lon, z) {
    const n = TILE * Math.pow(2, z), s = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * D2R);
    return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
  }

  // Metres on the ground for one pixel of the world picture at this latitude.
  function metresPerPx(lat, z) { return EARTH_M * Math.cos(lat * D2R) / (TILE * Math.pow(2, z)); }

  // The zoom at which one tile is at least as wide as the range, so the tiles round you cover it whichever way you stand in the middle one.
  function pickZoom(lat, range = rangeKm()) {
    const z = Math.floor(Math.log2(EARTH_M * Math.max(0.05, Math.cos(lat * D2R)) / (range * 1000)));
    return Math.max(3, Math.min(15, z));
  }

  // The zoom to draw at: one finer than the one whose single tile covers the range, for a 5 by 5 block of tiles.
  function mapZoom(lat, range = rangeKm()) { return Math.min(16, pickZoom(lat, range) + 1); }

  function tileUrl(z, x, y, tpl = TILE_URL) {
    const n = Math.pow(2, z);
    return tpl.replace('{z}', z).replace('{x}', ((x % n) + n) % n).replace('{y}', y);
  }

  // The block of tiles round a place (ring 2 is 5 by 5), each with where its top left corner lies in the world picture.
  function tilesAround(lat, lon, z, ring = RING) {
    const w = worldPx(lat, lon, z), tx = Math.floor(w.x / TILE), ty = Math.floor(w.y / TILE), n = Math.pow(2, z), out = [];
    for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i++) {
      const y = ty + j; if (y < 0 || y >= n) continue;
      out.push({ z, x: tx + i, y, left: (tx + i) * TILE, top: y * TILE, url: tileUrl(z, tx + i, y) });
    }
    return { tiles: out, centre: w };
  }

  return { REF_KM, MIN_EL, TILE, TILE_SCALE, RING, TILE_URL, mapZoom, mapHeight, ATTRIBUTION, groundOffsetKm, rangeKm, pixelToSky, worldPx, metresPerPx, pickZoom, tileUrl, tilesAround };
});
