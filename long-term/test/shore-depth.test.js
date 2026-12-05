// The shore depth data in data/netting/shore-depth/ (built by tools/build_shore_depth.py): the ground
// that dries at low tide and the water 0 to 3 ft deep, from the same merged surveys as the map's depth
// layer. The site doesn't load it; another chat reads it, so these checks guard against a bad rebuild
// and against the folder drifting away from the map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const dir = new URL("../data/netting/shore-depth/", import.meta.url);
const meta = JSON.parse(readFileSync(new URL("shore-depth.json", dir), "utf8"));
const depth = JSON.parse(readFileSync(new URL("../data/depth.json", import.meta.url), "utf8"));

function readCsv(name, base = dir) {
  const [head, ...lines] = readFileSync(new URL(name, base), "utf8").trim().split(/\r?\n/);
  const cols = head.split(",");
  return { cols, rows: lines.map((l) => { const v = l.split(","); return Object.fromEntries(cols.map((c, i) => [c, v[i]])); }) };
}
const grid = readCsv("grid.csv");
const blocks = readCsv("blocks.csv");

const DRY = ["dries 0-3", "dries 3-6", "dries 6-10", "dries 10-15", "dries 15+"];
const WET = ["0-1", "1-2", "2-3"];
const sum = (rows, key) => rows.reduce((s, r) => s + Number(r[key]), 0);

test("it is the rebuilt depth map's data: same day, same datum, same surveys, same areas", () => {
  assert.equal(meta.checked, depth.checked);
  assert.equal(meta.datum.name, "MLLW");
  assert.equal(meta.datum.navd88AboveMllwM, depth.datum.navd88AboveMllwM);
  assert.equal(meta.datum.mhwFt, depth.datum.mhwFt);
  assert.equal(meta.datum.mhhwFt, depth.datum.mhhwFt);
  assert.deepEqual(meta.files.blueTopo, depth.files);
  assert.equal(meta.files.laser.length, depth.laserFiles);
  assert.ok(meta.files.laser.every((f) => /^2022_\d+e_\d+n_dem\.tif$/.test(f)));
  // The map's own tally of the two bands, to its one decimal.
  assert.equal(Math.round(meta.howMeasured.dries.km2 * 10) / 10, depth.sourceShare.dries.km2);
  assert.equal(Math.round(meta.howMeasured["0-3"].km2 * 10) / 10, depth.sourceShare["0-3"].km2);
  assert.equal(meta.howMeasured.dries.laserPct, depth.sourceShare.dries.laser1mPct);
  assert.equal(meta.howMeasured["0-3"].laserPct, depth.sourceShare["0-3"].laser1mPct);
  assert.equal(meta.howMeasured.dries.oldPct, depth.sourceShare.dries.oldSoundingsPct);
  assert.equal(meta.howMeasured.dries.nonePct, depth.sourceShare.dries.noSurveyPct);
});

test("the bands: five heights of drying ground and three feet of water, with areas that add up", () => {
  assert.deepEqual(meta.bands.map((b) => b.band), [...DRY, ...WET]);
  meta.bands.forEach((b) => assert.ok(b.acres > 0, b.band));
  const dry = meta.bands.filter((b) => b.band.startsWith("dries")).reduce((s, b) => s + b.acres, 0);
  const wet = meta.bands.filter((b) => !b.band.startsWith("dries")).reduce((s, b) => s + b.acres, 0);
  assert.ok(Math.abs(dry - meta.howMeasured.dries.acres) < 0.5, "drying ground adds up");
  assert.ok(Math.abs(wet - meta.howMeasured["0-3"].acres) < 0.5, "0 to 3 ft adds up");
  // Almost all of it is measured, and the shares add to 100.
  for (const k of ["dries", "0-3"]) {
    const h = meta.howMeasured[k];
    assert.ok(Math.abs(h.laserPct + h.sonarPct + h.blendedPct + h.oldPct + h.nonePct - 100) < 0.3, `${k} shares`);
    assert.ok(h.laserPct > 90, `${k} is mostly the laser survey`);
  }
});

test("bare ground by tide runs from a big spring low to the highest tides and only shrinks", () => {
  const rows = meta.bareGroundByTide.rows;
  assert.equal(rows[0].tideFt, -3.5);
  assert.equal(rows.at(-1).tideFt, 19);
  for (let i = 1; i < rows.length; i++) {
    assert.equal(Math.round((rows[i].tideFt - rows[i - 1].tideFt) * 10), 5, "every half foot");
    assert.ok(rows[i].bareAcres <= rows[i - 1].bareAcres, "less ground shows as the tide rises");
  }
  // At an average low tide the bare ground is the drying ground.
  assert.equal(rows.find((r) => r.tideFt === 0).bareAcres, meta.howMeasured.dries.acres);
});

test("grid.csv: every point's number sits inside its band, and says how it was measured", () => {
  assert.deepEqual(grid.cols, ["lat", "lon", "springLowFt", "lowTideFt", "highTideFt", "band", "measuredBy", "shoreMi", "toHighWaterFt"]);
  assert.equal(grid.rows.length, meta.gridRows);
  assert.ok(grid.rows.length > 20000);
  const [[s, w], [n, e]] = meta.bounds;
  const by = Object.keys(meta.measuredBy);
  assert.deepEqual(by, ["laser", "sonar", "blended", "old", "none"]);
  for (const r of grid.rows) {
    const d = Number(r.lowTideFt), lat = Number(r.lat), lon = Number(r.lon);
    assert.ok(lat >= s && lat <= n && lon >= w && lon <= e, "inside the depth map");
    assert.ok(by.includes(r.measuredBy), r.measuredBy);
    if (r.band.startsWith("dries")) {
      const [lo, hi] = r.band === "dries 15+" ? [15, 19.4] : r.band.slice(6).split("-").map(Number);
      assert.ok(d < 0, "drying ground reads below zero");
      assert.ok(-d > lo && -d <= hi + 0.1001, `${r.band}: ${d}`);
    } else {
      assert.ok(WET.includes(r.band), r.band);
      const [lo, hi] = r.band.split("-").map(Number);
      assert.ok(d >= lo && d < hi, `${r.band}: ${d}`);
    }
    assert.ok(Math.abs(Number(r.springLowFt) - (d - meta.datum.springLowDropFt)) < 0.051);
    assert.ok(Math.abs(Number(r.highTideFt) - (d + meta.datum.mhwFt)) < 0.051);
    assert.ok(Number(r.toHighWaterFt) >= 0 && Number(r.shoreMi) >= 0);
  }
  // The sample stands for the whole: its share of drying ground is the exact share, within a point.
  const dryShare = grid.rows.filter((r) => r.band.startsWith("dries")).length / grid.rows.length;
  const exact = meta.howMeasured.dries.acres / (meta.howMeasured.dries.acres + meta.howMeasured["0-3"].acres);
  assert.ok(Math.abs(dryShare - exact) < 0.01, `${dryShare} against ${exact}`);
});

test("blocks.csv counts every cell: its columns add up to the bands", () => {
  assert.deepEqual(blocks.cols, ["row", "col", "south", "west", "north", "east", "driesAcres", "dries0to3Acres", "dries3to6Acres",
    "dries6to10Acres", "dries10to15Acres", "dries15upAcres", "water0to1Acres", "water1to2Acres", "water2to3Acres", "guessPct"]);
  assert.equal(blocks.rows.length, meta.blocks.rows);
  assert.ok(Math.abs(sum(blocks.rows, "driesAcres") - meta.howMeasured.dries.acres) < 5);
  const parts = ["dries0to3Acres", "dries3to6Acres", "dries6to10Acres", "dries10to15Acres", "dries15upAcres"];
  parts.forEach((key, i) => assert.ok(Math.abs(sum(blocks.rows, key) - meta.bands[i].acres) < 5, key));
  ["water0to1Acres", "water1to2Acres", "water2to3Acres"].forEach((key, i) => assert.ok(Math.abs(sum(blocks.rows, key) - meta.bands[5 + i].acres) < 5, key));
  const seen = new Set();
  for (const b of blocks.rows) {
    assert.ok(Math.abs(parts.reduce((t, k) => t + Number(b[k]), 0) - Number(b.driesAcres)) < 0.06, "heights add up to the block's drying ground");
    assert.ok(Number(b.north) > Number(b.south) && Number(b.east) > Number(b.west));
    assert.ok(Number(b.guessPct) >= 0 && Number(b.guessPct) <= 100);
    assert.ok(!seen.has(`${b.row},${b.col}`), "one row a block");
    seen.add(`${b.row},${b.col}`);
  }
});

test("its blocks are the same blocks as spot-data/depth-map-trust.csv", () => {
  const old = readCsv("depth-map-trust.csv", new URL("../data/netting/spot-data/", import.meta.url));
  const at = new Map(old.rows.map((r) => [`${r.row},${r.col}`, r]));
  let shared = 0;
  for (const b of blocks.rows) {
    const o = at.get(`${b.row},${b.col}`);
    if (!o) continue;
    shared++;
    for (const k of ["south", "west", "north", "east"]) assert.ok(Math.abs(Number(o[k]) - Number(b[k])) < 2.1e-5, `block ${b.row},${b.col} ${k}`);
  }
  assert.ok(shared > 1500, `${shared} blocks in both`);
});

test("the polygon files are there, with the heights and bands they claim", () => {
  const dries = JSON.parse(readFileSync(new URL("bands/dries.geojson", dir), "utf8"));
  assert.equal(dries.type, "FeatureCollection");
  assert.deepEqual([...new Set(dries.features.map((f) => f.properties.height))].sort(), ["high", "low", "mid"]);
  for (const f of dries.features) {
    assert.equal(f.properties.band, "dries");
    assert.ok(["Polygon", "MultiPolygon"].includes(f.geometry.type));
  }
  for (const b of WET) {
    const fc = JSON.parse(readFileSync(new URL(`bands/${b}ft.geojson`, dir), "utf8"));
    assert.ok(fc.features.length > 0, `${b} ft has polygons`);
    assert.ok(fc.features.every((f) => f.properties.band === b));
  }
  assert.deepEqual(meta.polygons.files.map((f) => f.file), ["bands/dries.geojson", "bands/dries.geojson", "bands/dries.geojson", "bands/0-1ft.geojson", "bands/1-2ft.geojson", "bands/2-3ft.geojson"]);
});

test("what changed from the old depth map is on record, and the notes point the reader the right way", () => {
  const ch = meta.changedFromOldDepthMap;
  for (const k of ["dries", "0-3", "3-10"]) {
    const total = Object.values(ch[k].onTheOldDepthMapKm2).reduce((s, v) => s + v, 0);
    assert.ok(Math.abs(total - ch[k].km2) < 0.05, `${k}: the old map's classes cover it`);
    assert.ok(ch[k].sameOnBothPct > 50 && ch[k].sameOnBothPct < 100);
  }
  assert.ok(ch.threeToTenFt.inBothKm2 < ch.threeToTenFt.oldKm2 && ch.threeToTenFt.inBothKm2 < ch.threeToTenFt.newKm2);
  const readme = readFileSync(new URL("README.md", dir), "utf8");
  assert.match(readme, /Negative means dry ground/);
  assert.match(readme, /`old` and\s+`none` are guesses/);
  assert.match(readme, /`data\/net-depth\/` \(3 to 10 ft\) has not been rebuilt/);
  // The folders around it say which of their depths are old.
  const front = readFileSync(new URL("../data/netting/README.md", import.meta.url), "utf8");
  assert.match(front, /Depths: read this first \(Dec 5, 2026\)/);
  assert.match(front, /use `shore-depth\/`/);
  const spots = readFileSync(new URL("../data/netting/spot-data/README.md", import.meta.url), "utf8");
  assert.match(spots, /the depth map was rebuilt, and these tables were not/);
  for (const col of ["wetAtLowTideFt", "bedFtAboveLowTide", "depthMapBedFt", "depthMapDeepestFt", "depthMapLowTideFt"]) assert.ok(spots.includes(`\`${col}\``), col);
  assert.ok(existsSync(new URL("../data/net-depth/README.md", import.meta.url)));
  assert.match(readFileSync(new URL("../data/net-depth/README.md", import.meta.url), "utf8"), /still the old depth data/);
});
