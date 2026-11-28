// The generated 3-10 ft net-depth dataset in data/net-depth/ (built by tools/build_net_depth.py).
// It isn't used by the site; these checks guard against a bad rebuild.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const dir = new URL("../data/net-depth/", import.meta.url);
const meta = JSON.parse(readFileSync(new URL("net-depth.json", dir), "utf8"));
const LABELS = ["3-4", "4-5", "5-6", "6-7", "7-8", "8-9", "9-10"];

test("the metadata covers 3-10 ft in 1-ft bands", () => {
  assert.deepEqual(meta.depthRangeFt, [3, 10]);
  assert.deepEqual(meta.bandEdgesFt, [3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(meta.bands.map((b) => `${b.loFt}-${b.hiFt}`), LABELS);
  meta.bands.forEach((b) => assert.ok(b.acres > 0 && b.hiFt === b.loFt + 1, `${b.loFt}-${b.hiFt} ft`));
  assert.ok(Math.abs(meta.totalAcres3to10 - meta.bands.reduce((s, b) => s + b.acres, 0)) < 0.2);
});

test("each 1-ft band has its own polygon file with matching properties", () => {
  for (const b of meta.bands) {
    const fc = JSON.parse(readFileSync(new URL(`bands/${b.loFt}-${b.hiFt}ft.geojson`, dir), "utf8"));
    assert.equal(fc.type, "FeatureCollection");
    assert.equal(fc.band.loFt, b.loFt);
    assert.ok(fc.features.length > 0, `${b.loFt}-${b.hiFt} ft has polygons`);
    for (const f of fc.features) {
      assert.equal(f.properties.loFt, b.loFt);
      assert.ok(["Polygon", "MultiPolygon"].includes(f.geometry.type));
    }
  }
});

test("per-place areas are sorted and use only real band labels", () => {
  for (let i = 1; i < meta.places.length; i++) {
    assert.ok(meta.places[i - 1].acres3to10 >= meta.places[i].acres3to10, "sorted by area, most first");
  }
  for (const p of meta.places) {
    for (const key of Object.keys(p.bandsAcres)) assert.ok(LABELS.includes(key), `${p.name}: band ${key}`);
  }
});

test("grid.csv rows sit in their band, with spring-low, high-tide and shore columns", () => {
  const mhw = meta.datum.mhwFt;
  const drop = meta.springLowDropFt;
  assert.ok(drop > 0, "a spring-low drop is set");
  const lines = readFileSync(new URL("grid.csv", dir), "utf8").trim().split(/\r?\n/);
  assert.equal(lines[0], "lat,lon,springLowFt,lowTideFt,highTideFt,shoreMi,bandFt");
  assert.equal(lines.length - 1, meta.gridRows);
  for (const line of lines.slice(1)) {
    const [lat, lon, springLow, low, high, shore, band] = line.split(",");
    const lo = Number(low);
    assert.ok(lo >= 3 && lo <= 10, `depth ${low} in range`);
    assert.ok(Math.abs(Number(springLow) - (lo - drop)) < 0.11, `spring low = low - ${drop}`);
    assert.ok(Math.abs(Number(high) - (lo + mhw)) < 0.11, `high tide = low + ${mhw}`);
    assert.ok(Number(shore) >= 0, "shore distance is not negative");
    assert.ok(LABELS.includes(band), `band ${band} is real`);
    const [blo, bhi] = band.split("-").map(Number);
    assert.ok(lo >= blo - 0.05 && lo <= bhi + 0.05, `depth ${low} matches band ${band}`);
    assert.ok(Number(lat) > 44 && Number(lat) < 45 && Number(lon) < -66 && Number(lon) > -68, "in the bay");
  }
});

test("the folder has a README", () => {
  assert.ok(existsSync(new URL("README.md", dir)));
});
