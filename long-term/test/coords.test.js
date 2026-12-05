// Coordinates (js/coords.js), the nearest town (js/geo.js) and the tabs above the map (app.js).
// The grid, the readout and the tab clicks are browser-only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { degText, degMinText, gridStep, gridValues, gridLabel } from "../js/coords.js";
import { nearestPlace, milesBetween } from "../js/geo.js";
import { TOWNS, DENNYSVILLE } from "../data/places.js";
import { renderMap } from "../app.js";

test("a position reads as decimal degrees and as degrees and minutes", () => {
  assert.equal(degText(44.902384, -67.163091), "44.90238, -67.16309");
  assert.equal(degMinText(44.902384, -67.163091), "44° 54.143′ N, 67° 09.785′ W");
  assert.equal(degMinText(-0.5, 10.25), "0° 30.000′ S, 10° 15.000′ E");
  // minutes never read 60: they carry into the degree
  assert.equal(degMinText(44.99999999, -67), "45° 00.000′ N, 67° 00.000′ W");
});

test("the coordinate grid keeps 3 or more lines in view, on round values", () => {
  assert.equal(gridStep(0.36), 0.1);
  assert.equal(gridStep(0.012), 0.002);
  assert.equal(gridStep(0.00001), 0.0001);
  for (const span of [2, 0.36, 0.05, 0.012, 0.004]) {
    const n = span / gridStep(span);
    assert.ok(n >= 3 && n <= 8, `${span}° gives ${n} lines`);
  }
  assert.deepEqual(gridValues(44.83, 45.02, 0.05), [44.85, 44.9, 44.95, 45]);
  assert.deepEqual(gridValues(-67.21, -67.19, 0.01), [-67.21, -67.2, -67.19]);
  assert.equal(gridLabel(44.9, 0.05, "lat"), "44.90° N");
  assert.equal(gridLabel(-67.2, 0.1, "lon"), "67.2° W");
  assert.equal(gridLabel(-67.2015, 0.0005, "lon"), "67.2015° W");
});

test("the nearest town is found by distance, not always Dennysville", () => {
  const towns = TOWNS.filter((t) => t.kind === "town");
  const pembroke = towns.find((t) => t.name === "Pembroke");
  const near = nearestPlace(pembroke.lat + 0.004, pembroke.lon, towns);
  assert.equal(near.place.name, "Pembroke");
  assert.ok(near.miles > 0.2 && near.miles < 0.4);
  assert.ok(milesBetween({ lat: pembroke.lat + 0.004, lon: pembroke.lon }, DENNYSVILLE) > near.miles);
  assert.equal(nearestPlace(DENNYSVILLE.lat, DENNYSVILLE.lon, towns).place.name, "Dennysville");
  assert.equal(nearestPlace(0, 0, []), null);
});

test("the filters are a bar of tabs with one drawer each, and the key sits above the map", () => {
  const html = renderMap();
  const tabs = [...html.matchAll(/data-tab="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ["houses", "currents", "depth", "nets", "gather", "labels", "style"]);
  for (const t of tabs) {
    assert.ok(html.includes(`aria-controls="ltm-pane-${t}"`) && html.includes(`id="ltm-pane-${t}" data-pane="${t}"`), t);
    assert.ok(html.includes(`data-tab-state="${t}"`), t);
  }
  // one drawer open to start with
  assert.equal((html.match(/aria-expanded="true"/g) || []).length, 1);
  assert.equal((html.match(/data-pane="\w+"[^>]*\shidden/g) || []).length, 6);
  // Gathering spots (Brett, Dec 5, 2026): between Net spots and Labels, nothing marked yet.
  assert.match(html, /data-tab="gather"[^>]*><span class="ltm-tab-name">Gathering spots<\/span><span class="ltm-tab-state" data-tab-state="gather">None yet<\/span>/);
  assert.match(html, /id="ltm-pane-gather" data-pane="gather" role="region" aria-label="Gathering spots" hidden>[\s\S]*?None marked yet\./);
  assert.ok(html.indexOf('data-pane="nets"') < html.indexOf('data-pane="gather"') && html.indexOf('data-pane="gather"') < html.indexOf('data-pane="labels"'));
  assert.match(html, /data-key-toggle aria-pressed="true"/);
  // the key is inside the stage and above the map, so full screen keeps it
  const stage = html.indexOf("data-stage"), legend = html.indexOf("data-legend"), map = html.indexOf("data-mapwrap");
  assert.ok(stage > -1 && stage < legend && legend < map);
  // every control the map script listens for is still there
  for (const want of ['name="ltm-power"', "data-status=", "data-price", "data-hide-approx", "data-inside", "data-layer=", "data-coords", "data-depth", "data-nets", "data-net-dashed", "data-flats", 'name="ltm-cur"']) {
    assert.ok(html.includes(want), want);
  }
  assert.ok(!/ltm-panel|ltm-more|ltm-fieldset|ltm-group/.test(html), "the old cards are gone");
});
