// Net spots: the built data, the filters, the chips and the popup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { NET_COLORS, RATINGS, defaultNetState, spotShows, visibleSpots, netCounts, netChipsHtml, spotPopupHtml, netKeyHtml, netLines, shoreText } from "../js/net-spots.js";
import { renderNetSpotControls, renderMap } from "../app.js";
import { NET_SPOTS } from "../data/plan.js";
import { TOWNS } from "../data/places.js";
import { milesBetween, nearestPlace } from "../js/geo.js";

const feet = (a, b) => milesBetween({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }) * 5280;

const here = (p) => new URL(p, import.meta.url);
const data = JSON.parse(readFileSync(here("../data/net-spots.json"), "utf8"));
const spots = data.spots;
const byId = Object.fromEntries(spots.map((s) => [s.id, s]));

test("net spots: every spot has a place, a color and a line or a point inside the map", () => {
  assert.ok(spots.length > 150);
  assert.equal(new Set(spots.map((s) => s.id)).size, spots.length);
  const colors = new Set(NET_COLORS.map((c) => c.id));
  for (const s of spots) {
    assert.ok(colors.has(s.color), s.id);
    assert.ok(s.lat > 44.74 && s.lat < 45.04 && s.lon > -67.32 && s.lon < -66.92, s.id);
    if (s.line) for (const [la, lo] of s.line) assert.ok(Math.abs(la - s.lat) < 0.015 && Math.abs(lo - s.lon) < 0.015, s.id);
    assert.ok(s.name && typeof s.shows === "boolean", s.id);
  }
});

test("net spots: rated spots carry what the popup has to show, by Brett's rules", () => {
  for (const s of spots.filter((x) => x.kind !== "past")) {
    assert.ok(s.line, s.id);
    assert.ok(["green", "yellow", "red"].includes(s.color), s.id);
    assert.ok(s.why.length >= 2, s.id);
    assert.ok(s.widthFt > 0 && s.netSharePct > 0 && s.netSharePct <= 100, s.id);
    assert.ok(s.shoreMi >= 0 && s.shoreMi <= 0.5, `${s.id} is ${s.shoreMi} mi from shore`);
    assert.ok(s.town && s.townMi >= 0, s.id);
    assert.ok(RATINGS.includes(s.spotted) && s.spottedWhy.length >= 2, s.id);
    assert.ok(s.photo || s.photoUrl.startsWith("https://gis.maine.gov/"), s.id);
    if (s.photo) assert.ok(existsSync(here(`../data/${s.photo}`)), s.photo);
    // solid lines are the ones where the net stays under water at low tide
    assert.equal(s.shows, !/^(always|all but)/.test(s.hidden), s.id);
    if (s.shows) assert.ok(s.warn.length >= 1, s.id);
  }
});

test("net spots: color follows the catch score, and ranks run from the best down", () => {
  const rated = spots.filter((x) => x.kind !== "past").sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < rated.length; i++) assert.ok(rated[i - 1].score >= rated[i].score);
  const order = { green: 0, yellow: 1, red: 2 };
  for (let i = 1; i < rated.length; i++) assert.ok(order[rated[i - 1].color] <= order[rated[i].color]);
  assert.ok(byId["dennys-river-3100"].color === "green" && byId["dennys-river-3100"].shows);
});

test("net spots: Brett's two calls. The laser decides hidden, and the eight deep spots are back", () => {
  for (const id of ["B058", "B060", "B061", "B099"]) assert.ok(byId[id] && !byId[id].shows, id);
  const also = new Set(spots.map((s) => s.also).filter(Boolean));
  for (const id of ["B050", "B083", "B095", "B104"]) assert.ok(also.has(id), `${id} is drawn as its narrow place`);
  const left = Object.fromEntries(data.leftOut.map((l) => [l.id, l.why]));
  assert.match(left.S008, /white water/);
  assert.match(left.B004, /same island|passes all round/);
});

test("net spots: past netting spots are purple and say who, what and where from", () => {
  const past = spots.filter((s) => s.kind === "past");
  assert.ok(past.length >= 10);
  for (const s of past) {
    assert.equal(s.color, "purple");
    assert.ok(s.whereNote && s.gear && s.kcal, s.id);
    assert.ok(s.sources.every((x) => /^https?:\/\//.test(x.url)), s.id);
  }
  assert.match(byId["pennamaquan-harvest"].kcal, /796,000 calories a day/);
  // fish a day: worked out where a source gives enough, and the survey's own report is linked
  assert.match(byId["survey-youngs"].fishDay, /94 fish in 25 sets/);
  assert.ok(byId["survey-youngs"].sources.some((x) => x.url.includes("noaa_36331")));
  assert.ok(past.every((s) => s.fishDay));
  assert.ok(spotPopupHtml(byId["survey-youngs"]).includes("Fish a day"));
});

test("net spots: by default only spots that stay hidden show, plus the purple ones", () => {
  const state = defaultNetState();
  const shown = visibleSpots(spots, state);
  assert.ok(shown.length > 50);
  assert.ok(shown.every((s) => !s.shows || s.color === "purple"));
  const all = visibleSpots(spots, { ...state, dashed: true });
  assert.equal(all.length, spots.length);
  const onlyGreen = visibleSpots(spots, { ...state, dashed: true, colors: new Set(["green"]) });
  assert.ok(onlyGreen.length > 0 && onlyGreen.every((s) => s.color === "green"));
  const fives = visibleSpots(spots, { ...state, ratings: new Set([5]) });
  assert.ok(fives.every((s) => s.spotted === 5 || s.spotted == null));
  assert.equal(spotShows({ color: "purple", shows: true, spotted: null }, { ...state, ratings: new Set() }), true);
});

test("net spots: chips count what each pick would show", () => {
  const state = defaultNetState();
  const n = netCounts(spots, state);
  assert.equal(n.colors.green, 0);              // no spot that stays hidden rates green
  assert.ok(n.colors.yellow > 0 && n.colors.red > 0 && n.colors.purple > 0);
  assert.ok(netCounts(spots, { ...state, dashed: true }).colors.green > 0);
  const html = netChipsHtml(spots, state);
  assert.equal((html.colors.match(/data-net-color=/g) || []).length, 4);
  assert.equal((html.ratings.match(/data-net-rating=/g) || []).length, 5);
  assert.match(html.colors, /aria-pressed="true"/);
  assert.equal(html.dashed, spots.filter((s) => s.shows && s.color !== "purple").length);
});

test("net spots: the line on the map is as long as the popup says, so the ruler agrees", () => {
  for (const s of spots.filter((x) => x.kind !== "past")) {
    // the thin line is the crossing at high tide; the map's ruler measures the same way as this
    assert.ok(Math.abs(feet(...s.line) - s.lineFt) <= 2, `${s.id}: line ${feet(...s.line)} ft against ${s.lineFt}`);
    if (!s.bankOpen) assert.equal(s.widthFt, s.lineFt, s.id);
    else assert.ok(s.widthFt >= s.lineFt, s.id);                 // one bank not found: the width is "at least"
    assert.equal(s.netSharePct, Math.min(100, Math.round(100 * 38 / s.widthFt)), s.id);
    if (s.low) {
      assert.ok(Math.abs(feet(...s.low) - s.lowFt) <= 2, s.id);
      assert.ok(s.lowFt <= s.lineFt + 2, `${s.id}: the low-tide water is inside the line`);
      // both ends of the thick line sit on the thin line
      for (const p of s.low) assert.ok(feet(s.line[0], p) + feet(p, s.line[1]) - s.lineFt < 3, s.id);
    } else assert.equal(s.lowFt, null, s.id);
  }
  // the two Brett measured: 836 ft on the popup, and the one the ruler read as 576 ft
  assert.ok(Math.abs(byId.B094.lineFt - 837) <= 1 && byId.S095.lineFt > 700 && Math.abs(byId.S095.lowFt - 576) <= 3);
});

test("net spots: the net is 38 ft on its line, with a shore end and an outer end", () => {
  let placed = 0;
  for (const s of spots.filter((x) => x.kind !== "past")) {
    const n = s.net;
    if (!n) continue;
    placed++;
    const len = feet(n.shore, n.outer);
    if (n.whole) assert.ok(len <= 43 && len >= s.lineFt - 3, `${s.id}: bank to bank, ${len} ft`);
    else assert.ok(Math.abs(len - 38) < 1.5, `${s.id}: net is ${len} ft`);
    for (const p of [n.shore, n.outer]) assert.ok(feet(s.line[0], p) + feet(p, s.line[1]) - s.lineFt < 3, `${s.id}: an end is off the line`);
    // the dot is the middle of the net
    assert.ok(feet(s.at, n.shore) < len / 2 + 2 && feet(s.at, n.outer) < len / 2 + 2, s.id);
    // the shore end is the end nearer a bank, and "from the shore" is measured from it
    if (n.bankFt != null) {
      if (s.shoreFt != null) assert.equal(s.shoreFt, n.bankFt, s.id);
      else assert.ok(s.bankOpen && s.shoreMi < n.bankFt / 5280, s.id);      // the bay's outline has shore nearer than the one bank found
      const toEnd = Math.min(feet(s.line[0], n.shore), feet(s.line[1], n.shore));
      const outerToEnd = Math.min(feet(s.line[0], n.outer), feet(s.line[1], n.outer));
      if (!s.bankOpen && !n.whole) assert.ok(toEnd <= outerToEnd + 2, `${s.id}: the shore end is not the nearer end`);
    }
    // a net that stays hidden sits in the low-tide water
    if (!s.shows && n.minFt != null) assert.ok(n.maxFt > 0, s.id);
  }
  assert.ok(placed > 150);
  const lines = netLines(byId.S038.net).join(" ");
  assert.match(lines, /shore end is 94 ft out from the high-tide bank/);
  assert.match(lines, /Water over the net's place at low tide/);
  assert.match(netLines(byId.S050.net).join(" "), /no bank on the other side/);
  assert.equal(shoreText(byId.S038), "0.02 mile (94 ft)");
});

test("net spots: no net is put where the tide runs 2 knots or more", () => {
  for (const s of spots.filter((x) => x.kind !== "past")) {
    assert.ok(s.knots == null || s.knots < 2, `${s.id} runs ${s.knots} knots`);
    if (s.knots >= 1) assert.ok(s.why.some((w) => /strong for a net with wings/.test(w)), s.id);
  }
  const left = Object.fromEntries(data.leftOut.map((l) => [l.id, l.why]));
  for (const id of ["B084", "S049", "S075", "B048", "B072", "B080", "B088"]) assert.match(left[id], /knots .* will not hold/, id);
  assert.match(left.S070, /under 1%/);
  assert.match([].concat(data.method.current).join(" "), /2 knots/);
});

test("net spots: the nearest town is the nearest one on the map, with a nearer village named", () => {
  const towns = TOWNS.filter((t) => t.kind === "town");
  for (const s of spots.filter((x) => x.town)) {
    const near = nearestPlace(s.lat, s.lon, towns);
    assert.equal(s.town, near.place.name, s.id);
    assert.ok(Math.abs(s.townMi - near.miles) < 0.06, s.id);
    if (s.village) assert.ok(s.villageMi < s.townMi, s.id);
  }
  assert.ok(new Set(spots.map((s) => s.town)).size >= 6);
});

test("net spots: the popup gives the reasons, the net's two ends, the line and the rating", () => {
  const html = spotPopupHtml(byId.S038, "https://example.test/data/");
  for (const want of ["Why this color", "Where the net goes", "Shore end", "Outer end", "44.90445, -67.17156", "44° 54.267′ N, 67° 10.293′ W",
    "Bank to bank at high tide (the thin line)", "Water at low tide (the thick line)", "Net's share at high tide", "Deepest at low tide", "Strongest current",
    "From the shore", "0.02 mile (94 ft)", "Nearest town", "Ends of the line", "How likely to be seen: 5 of 5", "https://example.test/data/netting/spot-data/photos/S038.jpg"]) {
    assert.ok(html.includes(want), want);
  }
  assert.ok(!/class="ltn-/.test(html), "the popup keeps its own class names, apart from the Netting view's");
  const open = spotPopupHtml(byId.S050);
  assert.ok(open.includes("Width at high tide") && open.includes("or more") && open.includes("stops short"));
  const past = spotPopupHtml(byId["pennamaquan-harvest"]);
  for (const want of ["Calories a day", "Season", "Sources", "manomet.org", "Marked at"]) assert.ok(past.includes(want), want);
  const odd = spotPopupHtml({ id: "x", kind: "bay", color: "red", name: "<b>x</b>", why: ["a & b"], warn: ["<i>"], spotted: 3, spottedWhy: [], lat: 44.9, lon: -67.1, photoUrl: "" });
  assert.ok(!odd.includes("<b>x</b>") && odd.includes("&lt;b&gt;") && odd.includes("a &amp; b"));
});

test("net spots: the key says what the thin line, the thick line and the dot are", () => {
  const key = netKeyHtml(defaultNetState());
  for (const want of ["bank to bank at high tide", "water at low tide", "the net", "green, best", "purple, used before"]) assert.ok(key.includes(want), want);
  assert.ok(!key.includes("dashed"));
  assert.ok(netKeyHtml({ ...defaultNetState(), dashed: true }).includes("dashed"));
});

test("net spots: the control is in its own tab on the map view, off until switched on", () => {
  const html = renderNetSpotControls();
  assert.match(html, /<input type="checkbox" data-nets>/);
  assert.match(html, /data-nets-body hidden/);
  assert.match(html, /data-net-dashed>/);
  assert.ok(html.includes(NET_SPOTS.label));
  const map = renderMap();
  assert.ok(map.includes("data-nets-status") && map.includes('data-pane="nets"') && map.includes('data-tab="nets"'));
  assert.match(NET_SPOTS.dashedLabel(3), /3 spots/);
});
