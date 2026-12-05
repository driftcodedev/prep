// Sold houses (data/sold.js), the wood stove filter (js/geo.js) and the For sale or sold choice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOUSES } from "../data/houses.js";
import { SOLD, SOLD_SINCE, SOLD_CHECKED } from "../data/sold.js";
import { MAP_VIEW, DENNYSVILLE } from "../data/places.js";
import * as POWER from "../data/power.js";
import {
  makeShoreDistance, ringOf, milesBetween, filterHouses, sortHouses, hasWoodStove, burnsWood, isSold, soldDate, soldText, priceOf, STATUS_LABEL,
  POWER_LABEL,
} from "../js/geo.js";
import { popupHtml, cardHtml, listedText, heatHtml } from "../js/popup.js";
import { renderMap, houseCounts } from "../app.js";

const geo = JSON.parse(readFileSync(new URL("../data/geo.json", import.meta.url), "utf8"));
const shore = makeShoreDistance(geo.bay);
const ALL = [...HOUSES, ...SOLD];
const info = new Map(ALL.map((h) => {
  const s = shore(h.lat, h.lon);
  return [h.id, { shore: s, ring: ringOf(s), dennysville: milesBetween(h, DENNYSVILLE) }];
}));
const picks = { power: "all", statuses: new Set(["active", "offer", "expired"]), picked: [1, 5, 10] };

test("every sold house has what the map needs, and is within 10 miles of the bay", () => {
  const ids = new Set(HOUSES.map((h) => h.id));
  const [[s, w], [n, e]] = MAP_VIEW.bounds;
  assert.ok(SOLD.length >= 60);
  for (const h of SOLD) {
    assert.ok(!ids.has(h.id), `${h.id} is listed twice`); ids.add(h.id);
    assert.equal(h.status, "sold", h.id);
    assert.ok(h.address && h.town && h.mls && h.office, h.id);
    assert.ok(h.soldPrice > 10000 && h.price > 10000, `${h.id} prices`);
    assert.ok(h.sold ? /^\d{4}-\d{2}-\d{2}$/.test(h.sold) : h.soldBetween?.length === 2 && h.soldBetween[0] < h.soldBetween[1], `${h.id} sale date`);
    assert.ok(soldDate(h) >= SOLD_SINCE && soldDate(h) <= SOLD_CHECKED, `${h.id} sold outside the list's dates`);
    assert.ok(["offgrid-solar", "solar", "backup", "none"].includes(h.power), h.id);
    assert.equal(typeof h.heat, "string", `${h.id} heat`);
    assert.ok(h.lat > s && h.lat < n && h.lon > w && h.lon < e, `${h.id} is off the map`);
    assert.ok(info.get(h.id).shore <= 10, `${h.id} is ${info.get(h.id).shore.toFixed(1)} mi from the bay`);
    assert.match(h.listing, /^https:\/\//, h.id);
    if (h.power === "offgrid-solar") assert.ok(h.solar, `${h.id} solar details`);
  }
  // newest sale first
  for (let i = 1; i < SOLD.length; i++) assert.ok(soldDate(SOLD[i - 1]) >= soldDate(SOLD[i]), SOLD[i].id);
});

test("every house for sale says how it is heated, or that the listing doesn't", () => {
  for (const h of HOUSES) assert.equal(typeof h.heat, "string", `${h.id} heat`);
  assert.ok(HOUSES.filter((h) => h.heat).length > 85);
  for (const h of HOUSES) if (h.fireplaces !== undefined) assert.ok(h.fireplaces === true || h.fireplaces > 0, h.id);
});

test("a wood stove counts only when the listing names one", () => {
  assert.ok(hasWoodStove({ heat: "Oil, wood stove" }) && hasWoodStove({ heat: "Propane, woodstove" }));
  assert.ok(hasWoodStove({ heat: "Hot water, wood stove (in the listing's description)" }));
  assert.ok(!hasWoodStove({ heat: "Oil, wood" }) && burnsWood({ heat: "Oil, wood" }));
  assert.ok(!hasWoodStove({ heat: "Oil, pellet stove" }) && !burnsWood({ heat: "Oil, pellet stove" }));
  assert.ok(!hasWoodStove({}) && !burnsWood({ heat: "" }));
  const stoves = filterHouses(HOUSES, { ...picks, power: "stove" }, info);
  assert.ok(stoves.length >= 10 && stoves.every(hasWoodStove));
  const wider = filterHouses(HOUSES, { ...picks, power: "stove", woodFuel: true }, info);
  assert.ok(wider.length > stoves.length && wider.every(burnsWood));
  const n = houseCounts(HOUSES);
  assert.deepEqual([n.all, n.stove, n.wood], [HOUSES.length, stoves.length, wider.length - stoves.length]);
});

test("For sale, Sold and Both pick which houses show; sold houses keep both filters", () => {
  assert.deepEqual(filterHouses(ALL, picks, info).map((h) => h.id), HOUSES.map((h) => h.id));          // for sale is the default
  assert.deepEqual(filterHouses(ALL, { ...picks, market: "sale" }, info).length, HOUSES.length);
  const sold = filterHouses(ALL, { ...picks, market: "sold" }, info);
  assert.ok(sold.length === SOLD.length && sold.every(isSold));
  assert.equal(filterHouses(ALL, { ...picks, market: "both" }, info).length, ALL.length);
  // the listing-status picks are about houses for sale: they don't hide sold ones
  assert.equal(filterHouses(ALL, { ...picks, market: "sold", statuses: new Set(["active"]) }, info).length, SOLD.length);
  const soldSolar = filterHouses(ALL, { ...picks, market: "sold", power: "solar" }, info);
  assert.ok(soldSolar.length >= 1 && soldSolar.every((h) => h.power === "offgrid-solar" && isSold(h)));
  const soldStove = filterHouses(ALL, { ...picks, market: "sold", power: "stove" }, info);
  assert.ok(soldStove.length >= 8 && soldStove.every((h) => hasWoodStove(h) && isSold(h)));
  // the price filter goes by what a sold house sold for
  assert.ok(filterHouses(ALL, { ...picks, market: "sold", maxPrice: 150000 }, info).every((h) => h.soldPrice <= 150000));
  assert.equal(priceOf({ status: "sold", price: 200000, soldPrice: 180000 }), 180000);
  const newest = sortHouses(sold, "newest", info);
  assert.equal(newest[0].id, SOLD[0].id);
});

test("a sold house's popup and card say what it sold for and when", () => {
  const ctx = { tileUrl: "https://tiles.test/{z}/{x}/{y}", today: SOLD_CHECKED, power: POWER };
  const h = SOLD.find((x) => x.sold && x.price !== x.soldPrice && hasWoodStove(x));
  const pop = popupHtml(h, info.get(h.id), ctx);
  for (const want of ["Sold", "asked $", "Wood stove", "As listed when it sold", "Heat:"]) assert.ok(pop.includes(want), want);
  assert.ok(!pop.includes("ltm-badge-new") && !/backup power/i.test(pop));
  assert.match(listedText(h, SOLD_CHECKED), /^Sold [A-Z][a-z]{2} \d+, 2026/);
  const card = cardHtml(h, info.get(h.id), SOLD_CHECKED);
  assert.ok(card.includes("ltm-card-sold") && card.includes(STATUS_LABEL.sold));
  const loose = SOLD.find((x) => x.soldBetween);
  assert.match(soldText(loose), /^Sold between [A-Z][a-z]{2} \d+, 2026 and [A-Z][a-z]{2} \d+, 2026$/);
  assert.match(popupHtml(loose, info.get(loose.id), ctx), /Sold between/);
  // a house for sale with no special feature gets no power badge now
  const plain = HOUSES.find((x) => x.power === "backup" && !hasWoodStove(x));
  const plainPop = popupHtml(plain, info.get(plain.id), ctx);
  assert.ok(!plainPop.includes("ltm-badge-backup") && !plainPop.includes("Backup power"));
  assert.match(heatHtml({ heat: "Oil, wood", fireplaces: 2 }), /names wood as a fuel but no stove.*Fireplaces:<\/strong> 2/s);
  assert.equal(heatHtml({ heat: "" }), "");
});

test("the Houses drawer has the For sale or sold choice and the wood stove filter", () => {
  const html = renderMap();
  for (const v of ["sale", "sold", "both"]) assert.ok(html.includes(`name="ltm-market" value="${v}"`), v);
  assert.match(html, /name="ltm-market" value="sale" checked/);
  assert.ok(html.includes(`Sold <b>${SOLD.length}</b>`));
  assert.ok(html.includes('name="ltm-power" value="stove"') && !html.includes('value="backup"'));
  assert.match(html, /data-wood-fuel-row hidden/);
  assert.match(html, /data-status-row/);
});

test("Solar, off-grid unknown is its own choice, apart from off-grid solar", () => {
  // A made-up pair: one house the listing calls off grid, one with panels and nothing said about the grid.
  const offgrid = { ...HOUSES.find((h) => h.power === "offgrid-solar"), id: "t-offgrid" };
  const panels = { ...HOUSES.find((h) => h.power === "none"), id: "t-panels", power: "solar", status: "active" };
  const plain = { ...panels, id: "t-plain", power: "none" };
  const list = [offgrid, panels, plain].map((h) => ({ ...h, status: "active" }));
  const info = new Map(list.map((h) => [h.id, { shore: 1, ring: 1, dennysville: 1 }]));
  const pick = (power) => filterHouses(list, { market: "sale", power }, info).map((h) => h.id);
  assert.deepEqual(pick("panels"), ["t-panels"]);
  assert.deepEqual(pick("solar"), ["t-offgrid"]);
  assert.equal(pick("all").length, 3);
  assert.deepEqual(houseCounts(list), { all: 3, solar: 1, panels: 1, stove: houseCounts(list).stove, wood: houseCounts(list).wood });
  assert.equal(POWER_LABEL.solar, "Solar, off-grid unknown");
  assert.deepEqual(sortHouses([plain, panels, offgrid], "power", info).map((h) => h.id), ["t-offgrid", "t-panels", "t-plain"]);
  assert.match(cardHtml(panels, { shore: 1, dennysville: 1 }, "2026-12-05"), /ltm-badge-solar">Solar, off-grid unknown/);
  assert.ok(!cardHtml(plain, { shore: 1, dennysville: 1 }, "2026-12-05").includes("ltm-badge-solar"));

  const html = renderMap();
  const order = [...html.matchAll(/name="ltm-power" value="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ["all", "solar", "panels", "stove"]);
  assert.match(html, /Solar, off-grid unknown <b data-power-n="panels">\d+<\/b>/);
  assert.match(html, /class="ltm-seg ltm-seg-quad"/);
  // A solar water heater or a claim the MLS record contradicts is not counted as solar power.
  for (const h of [...HOUSES, ...SOLD]) {
    if (h.power === "solar") assert.ok((h.facts || []).some((f) => /solar/i.test(f)), `${h.id} says where the solar is listed`);
  }
});
