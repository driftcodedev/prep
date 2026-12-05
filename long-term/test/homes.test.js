// Every home: data/homes.json (the state's 911 address points), js/homes.js, the row in the Houses
// drawer and the dot's Style options.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOME_GROUPS, HOME_PX, homePx, unpackHomes, tilePoints, homesCountText, drawShape } from "../js/homes.js";
import { makeShoreDistance } from "../js/geo.js";
import { STYLE_DEFAULTS, HOME_ICONS, cleanStyle, setStyle, markOutlineSvg, SIZES } from "../js/style.js";
import { renderMap, renderHomesRow } from "../app.js";
import { HOMES, PAGE } from "../data/plan.js";
import { MAP_VIEW } from "../data/places.js";
import { HOUSES } from "../data/houses.js";
import { SOLD } from "../data/sold.js";
import { readRaw, unpackRaw } from "../tools/build_homes.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const data = JSON.parse(read("../data/homes.json"));
const geo = JSON.parse(read("../data/geo.json"));
const shore = makeShoreDistance(geo.bay);
const groups = unpackHomes(data);

test("homes.json has the two groups, and its counts match the words on the page", () => {
  assert.deepEqual(data.groups.map((g) => g.id), HOME_GROUPS.map(([id]) => id));
  assert.deepEqual(data.groups.map((g) => g.label), HOME_GROUPS.map(([, label]) => label));
  for (const g of data.groups) {
    assert.equal(g.pts.length, g.n * 2, `${g.id}: two numbers for each point`);
    assert.ok(g.pts.every(Number.isInteger), `${g.id}: whole numbers only`);
    assert.equal(HOMES[g.id], g.n, `the page's count for ${g.id}`);
    assert.equal(HOMES.groups[g.id], g.label);
  }
  assert.equal(HOMES.total, data.groups.reduce((s, g) => s + g.n, 0));
  assert.match(data.read, /^\d{4}-\d\d-\d\d$/);
  assert.match(data.edited, /^\d{4}-\d\d-\d\d$/);
});

test("only positions are kept: no house numbers, road names or people's names", () => {
  assert.deepEqual(Object.keys(data).sort(), ["area", "edited", "groups", "kept", "note", "origin", "read", "source", "unit", "url"]);
  for (const g of data.groups) assert.deepEqual(Object.keys(g).sort(), ["id", "label", "n", "pts"]);
});

test("every dot is within 10 miles of the bay's shore, on the map, and counted once", () => {
  const [[s, w], [n, e]] = MAP_VIEW.bounds;
  const seen = new Set();
  for (const g of groups) {
    for (let i = 0; i < g.n; i++) {
      const lat = g.lat[i], lon = g.lon[i];
      assert.ok(lat > s && lat < n && lon > w && lon < e, `${g.id} ${i} is on the map`);
      assert.ok(shore(lat, lon) <= 10, `${g.id} ${i} is within 10 miles`);
      const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
      assert.ok(!seen.has(key), `${key} is there once`);
      seen.add(key);
      if (i) assert.ok(lat >= g.lat[i - 1], `${g.id} runs south to north`);
    }
  }
});

test("homes.json is what the build makes from the points carried back from the browser", () => {
  const raw = readRaw(read("../tools/source/homes-raw.txt"));
  for (const g of groups) {
    const near = unpackRaw(raw[g.id]).filter(([lat, lon]) => shore(lat, lon) <= 10);
    assert.equal(near.length, g.n, g.id);
    near.forEach(([lat, lon], i) => {
      assert.ok(Math.abs(lat - g.lat[i]) < 1e-6 && Math.abs(lon - g.lon[i]) < 1e-6, `${g.id} ${i}`);
    });
  }
  assert.throws(() => readRaw("# home\nABCD:zzz\n"), /checksum/);
});

test("most for-sale and sold pins sit on one of the dots, since both come from the same list", () => {
  const exact = [...HOUSES, ...SOLD].filter((h) => !h.approx && !h.lonRounded);
  const k = Math.cos(44.9 * Math.PI / 180);
  let onDot = 0;
  for (const h of exact) {
    let hit = false;
    for (const g of groups) {
      for (let i = 0; i < g.n && !hit; i++) {
        if (Math.abs(g.lat[i] - h.lat) < 2e-5 && Math.abs(g.lon[i] - h.lon) * k < 2e-5) hit = true;
      }
    }
    if (hit) onDot++;
  }
  assert.ok(onDot / exact.length > 0.6, `${onDot} of ${exact.length} pins are on a dot`);
});

test("dots get bigger with each size and smaller when the map is zoomed out", () => {
  for (const [id] of SIZES) assert.ok(HOME_PX[id] > 0, `a dot size for ${id}`);
  assert.ok(SIZES.every(([id], i) => i === 0 || HOME_PX[id] > HOME_PX[SIZES[i - 1][0]]));
  assert.equal(homePx("s", 16), HOME_PX.s);
  assert.equal(homePx("s", 14), HOME_PX.s);
  assert.ok(homePx("s", 12) < homePx("s", 14) && homePx("s", 10) < homePx("s", 12));
  assert.ok(homePx("s", 9) >= 2.5, "still visible with the whole area on screen");
  assert.equal(homePx("nonsense", 15), HOME_PX.s);
});

test("each point lands on one map tile, and a dot on a tile's edge is drawn on both", () => {
  const g = groups[0];
  // Decoding: the first number pair is degrees north of 44 and east of -68.
  assert.ok(Math.abs(g.lat[0] - (data.origin[0] + data.groups[0].pts[0] * data.unit)) < 1e-9);
  assert.ok(Math.abs(g.lon[0] - (data.origin[1] + data.groups[0].pts[1] * data.unit)) < 1e-9);
  assert.ok(g.x[0] > 0.31 && g.x[0] < 0.32 && g.y[0] > 0.35 && g.y[0] < 0.37, "about where Maine is on a world map");

  const z = 11, scale = 2 ** z;
  let total = 0, withMargin = 0;
  for (let tx = Math.floor(0.31 * scale); tx <= Math.ceil(0.32 * scale); tx++) {
    for (let ty = Math.floor(0.35 * scale); ty <= Math.ceil(0.37 * scale); ty++) {
      const pts = tilePoints(g, z, tx, ty, 0);
      for (let i = 0; i < pts.length; i += 2) assert.ok(pts[i] >= 0 && pts[i] <= 256 && pts[i + 1] >= 0 && pts[i + 1] <= 256);
      total += pts.length / 2;
      withMargin += tilePoints(g, z, tx, ty, 8).length / 2;
    }
  }
  assert.equal(total, g.n, "every point is on exactly one tile");
  assert.ok(withMargin > total, "points near an edge are drawn on the next tile too");
});

test("the count line and the dot shapes", () => {
  assert.equal(homesCountText(groups, new Set(["home", "open"])), `${HOMES.total.toLocaleString("en-US")} dots showing`);
  assert.equal(homesCountText(groups, new Set(["home"])), `${HOMES.home.toLocaleString("en-US")} dots showing`);
  assert.equal(homesCountText(groups, new Set()), "0 dots showing");

  // A stand-in for a canvas that notes what was drawn.
  const fake = () => { const calls = []; const g = { calls }; for (const m of ["beginPath", "arc", "rect", "moveTo", "lineTo", "closePath", "fill", "stroke"]) g[m] = (...a) => calls.push([m, ...a]); return g; };
  let g = fake();
  drawShape(g, "dot", 10, 20, 6, "#123456", false);
  assert.deepEqual(g.calls.find(([m]) => m === "arc").slice(1, 4), [10, 20, 3]);
  assert.equal(g.fillStyle, "#123456", "a listed home is filled with its color");
  g = fake();
  drawShape(g, "square", 10, 20, 6, "#123456", true);
  assert.deepEqual(g.calls.find(([m]) => m === "rect").slice(1), [7, 17, 6, 6]);
  assert.equal(g.strokeStyle, "#123456", "an address of no listed kind is hollow: its edge has the color");
  assert.notEqual(g.fillStyle, "#123456");
  for (const [icon] of HOME_ICONS) { g = fake(); drawShape(g, icon, 0, 0, 5, "#000000", false); assert.ok(g.calls.some(([m]) => m === "fill"), icon); }
});

test("the Houses drawer has an Every home switch, with the two groups under it", () => {
  const row = renderHomesRow();
  assert.match(row, /Every home/);
  assert.match(row, /<input type="checkbox" data-homes>/);
  assert.ok(row.includes(`A dot on every home (${HOMES.total.toLocaleString("en-US")})`));
  assert.match(row, /data-home-groups hidden/);
  assert.match(row, /data-home-group="home" checked/);
  assert.match(row, /data-home-group="open" checked/);
  assert.ok(row.includes(`Listed as a home (${HOMES.home.toLocaleString("en-US")})`));
  assert.ok(row.includes(`Kind not listed (${HOMES.open.toLocaleString("en-US")})`));
  assert.match(row, /data-homes-status/);
  assert.match(HOMES.hint, /No names or addresses are kept/);
  assert.match(HOMES.hint, /Campobello and Deer Island aren't in the list/);

  const html = renderMap(PAGE, { inMaine: false });
  const housesPane = html.slice(html.indexOf('data-pane="houses"'), html.indexOf('data-pane="currents"'));
  assert.ok(housesPane.includes("data-homes>"), "the switch is in the Houses drawer");
  assert.ok(!/data-homes[^-]*checked/.test(housesPane), "and starts off");
});

test("the dot's shape, color and size can be changed in Style, and it starts small", () => {
  assert.deepEqual({ ...STYLE_DEFAULTS.home }, { icon: "dot", color: "#20262b", size: "s" });
  assert.deepEqual(HOME_ICONS.map(([id]) => id), ["dot", "square", "diamond", "triangle"]);
  assert.deepEqual(cleanStyle({ home: { icon: "star", color: "#FF0000", size: "l" } }).home, { icon: "dot", color: "#ff0000", size: "l" }, "a star isn't one of the dot's shapes");
  assert.equal(setStyle(null, "home.icon", "triangle").home.icon, "triangle");
  assert.deepEqual(cleanStyle({ sale: { size: "l" } }).home, { ...STYLE_DEFAULTS.home }, "a style kept before this existed still loads");
  const hollow = markOutlineSvg("square", "#123456", 11);
  assert.match(hollow, /fill="#fff" stroke="#123456"/);
  assert.match(hollow, /<rect/);
});
