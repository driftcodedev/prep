// Net spots: the built data, the filters, the chips and the popup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { NET_COLORS, RATINGS, defaultNetState, spotShows, visibleSpots, netCounts, netChipsHtml, spotPopupHtml } from "../js/net-spots.js";
import { renderNetSpotControls, renderMap } from "../app.js";
import { NET_SPOTS } from "../data/plan.js";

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
    if (s.line) for (const [la, lo] of s.line) assert.ok(Math.abs(la - s.lat) < 0.01 && Math.abs(lo - s.lon) < 0.01, s.id);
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

test("net spots: the popup gives the reasons, the distances, the width, the share and the rating", () => {
  const html = spotPopupHtml(byId.S038, "https://example.test/data/");
  for (const want of ["Why this color", "Width at high tide", "Net&#39;s share of it".replace("&#39;", "'"), "From the shore", "Nearest town", "How likely to be seen: 5 of 5", "0.28 mile", "https://example.test/data/netting/spot-data/photos/S038.jpg"]) {
    assert.ok(html.includes(want), want);
  }
  const past = spotPopupHtml(byId["pennamaquan-harvest"]);
  for (const want of ["Calories a day", "Season", "Sources", "manomet.org"]) assert.ok(past.includes(want), want);
  const odd = spotPopupHtml({ id: "x", kind: "bay", color: "red", name: "<b>x</b>", why: ["a & b"], warn: ["<i>"], spotted: 3, spottedWhy: [], lat: 44.9, lon: -67.1, photoUrl: "" });
  assert.ok(!odd.includes("<b>x</b>") && odd.includes("&lt;b&gt;") && odd.includes("a &amp; b"));
});

test("net spots: the control is on the map view, off until ticked", () => {
  const html = renderNetSpotControls();
  assert.match(html, /data-nets>/);
  assert.match(html, /data-nets-body hidden/);
  assert.ok(html.includes(NET_SPOTS.label));
  assert.ok(renderMap().includes('data-nets-status'));
  assert.match(NET_SPOTS.dashedLabel(3), /3 spots/);
});
