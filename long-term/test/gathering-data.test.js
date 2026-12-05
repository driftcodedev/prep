// The gathering research folder (data/gathering/): copies of what the netting research found that
// bears on gathering by hand. Not used by the site; these checks keep the copies whole and the
// pointer to the shore-depth data alive.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const at = (p) => new URL(`../data/gathering/${p}`, import.meta.url);
const json = (p) => JSON.parse(readFileSync(at(p), "utf8"));

test("gathering data: every copied file says where it came from", () => {
  for (const f of ["tides.json", "weather-and-water.json", "harvest-and-people.json", "places.json", "bottom-key.json"]) {
    const d = json(f);
    assert.ok(d.what && /not used by the site/i.test(d.what), `${f} says what it is`);
    assert.match(d.copied, /^\d{4}-\d\d-\d\d$/);
    assert.ok(d.from.length && d.from.every((s) => s.startsWith("data/netting/")), `${f} names its sources`);
  }
});

test("gathering data: tides, places, harvest and the bottom key hold what the guide says", () => {
  const tides = json("tides.json");
  assert.deepEqual(tides.stations.map((s) => s.name), ["Eastport", "Garnet Point, Pennamaquan River", "Coffins Point", "Birch Islands", "Gravelly Point, Whiting Bay"]);
  assert.equal(tides.datum.springLowDropFt, 3.5);
  const bare = Object.fromEntries(tides.bareGroundByTide.rows.map((r) => [r.tideFt, r.bareAcres]));
  assert.equal(bare[0], 7931.9);
  assert.equal(bare[-3.5], 9864);
  const places = json("places.json");
  assert.equal(places.publicLaunches.length, 11);
  assert.equal(places.sealLedges.ledges.length, 33);
  assert.equal(places.fishFarms.leases.length, 18);
  const harvest = json("harvest-and-people.json");
  assert.equal(harvest.shellfishAreas2010.acresByTown.softShellClam.total, 10168);
  assert.equal(harvest.shellfishAreas2010.acresByTown.blueMussel.total, 3574);
  assert.ok(harvest.softClamLandingsByTown.Lubec);
  const key = json("bottom-key.json");
  assert.equal(key.shoreMap.units.F[0], "mud flat");
  assert.equal(key.shoreMap.units.M[0], "ledge");
  assert.deepEqual(Object.keys(key.whichGroundForWhich_ourReading).filter((k) => k !== "note"), ["clams", "mussels", "periwinkles", "urchins"]);
  const layers = json("layers-to-pull.json").layers;
  assert.equal(layers.length, 6);
  for (const l of layers) assert.ok(l.name && l.layer.startsWith("https://") && l.has && l.keptSoFar && l.wantedFor, l.name);
});

test("gathering data: the bottom at the net spots, with each spot's shore band", () => {
  const lines = readFileSync(at("bottom-at-net-spots.csv"), "utf8").trim().split("\n");
  const head = lines[0].split(",");
  assert.deepEqual(head.slice(0, 7), ["kind", "id", "lat", "lon", "bottom", "betweenTheTideLinesOnShoreMap", "seafloor"]);
  assert.deepEqual(head.slice(-3), ["shoreBand", "shoreBandMeasuredBy", "shoreBandPointM"]);
  const rows = lines.slice(1).map((l) => l.split(","));
  assert.equal(rows.length, 237);
  assert.ok(rows.every((r) => r.length === head.length), "no stray commas");
  const band = head.indexOf("shoreBand");
  const bands = new Set(["", "dries 0-3", "dries 3-6", "dries 6-10", "dries 10-15", "dries 15+", "0-1", "1-2", "2-3"]);
  assert.ok(rows.every((r) => bands.has(r[band])));
  assert.equal(rows.filter((r) => r[band]).length, 135);
  assert.equal(new Set(rows.map((r) => r[1])).size, 237, "ids are unique");
});

test("gathering data: the guide names the three, the ground, and the shore-depth data it leans on", () => {
  const readme = readFileSync(at("README.md"), "utf8");
  assert.match(readme, /clams and mussels, periwinkles, and green sea urchins/);
  assert.match(readme, /water up to 3 ft deep at low tide/);
  assert.match(readme, /## Still missing/);
  assert.match(readme, /data\/netting\/shore-depth\//);
  for (const f of ["README.md", "blocks.csv", "grid.csv", "shore-depth.json"]) {
    assert.ok(existsSync(new URL(`../data/netting/shore-depth/${f}`, import.meta.url)), `shore-depth/${f} is still there`);
  }
});
