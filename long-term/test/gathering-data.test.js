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

// ---------- the second pass: the ground at every shore point, and where the three could be ----------
const csvRows = (p) => {
  const lines = readFileSync(at(p), "utf8").trim().split("\n");
  const head = lines[0].split(",");
  return { head, rows: lines.slice(1).map((l) => l.split(",")) };
};

test("gathering data: the raw pulls are whole", () => {
  const raw = csvRows("raw/state-layers-at-shore-points.csv");
  assert.deepEqual(raw.head, ["lat", "lon", "shoreUnit", "seafloor", "clam2010", "mussel2010", "scallop2010", "razorClam2010", "pollutionArea", "eelgrass2010", "eelgrass1997", "rockweedSector", "wormFlat", "town", "chartLedge"]);
  assert.equal(raw.rows.filter((r) => r[14] === "1").length, 8235);
  assert.equal(raw.rows.length, 33973);
  // the same points, in the same order, as the shore-depth grid
  const grid = readFileSync(new URL("../data/netting/shore-depth/grid.csv", import.meta.url), "utf8").trim().split("\n");
  assert.equal(grid.length - 1, raw.rows.length);
  for (const i of [1, 2, 5000, 20000, 33973]) assert.equal(grid[i].split(",").slice(0, 2).join(","), raw.rows[i - 1].slice(0, 2).join(","));
  assert.equal(raw.rows.filter((r) => r[2] === "F").length, 6518);
  assert.equal(raw.rows.filter((r) => r[4] === "1").length, 3150 + 4364 + 3373 + 3141 + 1881 + 434 + 545 + 545 + 852 + 549 + 2 + 11 + 9 + 5 + 19 + 5 + 7 + 9 + 7 + 1 + 2 + 7 + 9);
  assert.equal(csvRows("raw/shellfish-areas-2010.csv").rows.length, 88);
  assert.equal(csvRows("raw/pollution-areas-2025.csv").rows.length, 16);
  assert.equal(csvRows("raw/water-quality-stations-2025.csv").rows.length, 35);
  const sites = csvRows("raw/urchin-dive-survey-sites.csv").rows;
  assert.equal(sites.length, 252);
  assert.equal(sites.reduce((n, r) => n + Number(r[3]), 0), 360);
  assert.equal(csvRows("raw/urchin-dive-survey-region9-counts.csv").rows.length, 23);
  assert.equal(csvRows("raw/daylight-low-tides-eastport.csv").rows.length, 13);
  assert.equal(csvRows("raw/daylight-lows-below-minus-1ft.csv").rows.length, 43);
  assert.ok(existsSync(at("raw/README.md")));
  // the second look
  assert.equal(csvRows("raw/inaturalist-sightings.csv").rows.length, 389);
  assert.equal(csvRows("raw/roads-and-chart-rocks-by-block.csv").rows.length, 2154);
  assert.equal(csvRows("raw/noaa-chart-bottom-notes.csv").rows.length, 82);
  const weed = csvRows("raw/rockweed-harvestable-by-sector-2022.csv").rows;
  assert.equal(weed.length, 21);
  assert.equal(weed.reduce((n, r) => n + Number(r[2]), 0), 17980);
  assert.equal(csvRows("raw/birch-island-samples-2007-2008.csv").rows.reduce((n, r) => n + Number(r[4]), 0), 43 + 15 + 52 + 15);
  const tw = JSON.parse(readFileSync(at("raw/tide-windows-eastport-2027.json"), "utf8"));
  assert.equal(tw.rows.length, 25);
  assert.deepEqual(tw.rows.find((r) => r[0] === 0), [0, 0.73, 0.39, 174, 1.6, 2.6]);
});

test("gathering data: every shore point has its ground and an A or B for each food", () => {
  const { head, rows } = csvRows("ground-at-shore-points.csv");
  assert.deepEqual(head, ["lat", "lon", "band", "lowTideFt", "measuredBy", "ground", "groundCode", "seafloor", "clamArea2010", "musselBed2010", "scallopGround2010", "waterClass", "closedArea", "eelgrass1997", "eelgrass2010", "wormFlat", "town", "area", "rockweedSector", "clams", "mussels", "periwinkles", "urchins", "chartLedge", "fromHighWaterFt", "photoLook", "roughnessFt", "streamSqMi", "streamName", "wetlandsMap", "look2026", "icedFeb2026"]);
  assert.equal(rows.length, 33973);
  const col = (name) => head.indexOf(name);
  const classes = new Set(rows.map((r) => r[col("waterClass")]));
  assert.deepEqual([...classes].sort(), ["approved", "conditionally approved", "not classed", "prohibited", "restricted"]);
  for (const food of ["clams", "mussels", "periwinkles", "urchins"]) {
    assert.deepEqual([...new Set(rows.map((r) => r[col(food)]))].sort(), ["", "A", "B"], food);
  }
  // the rules hold: clams only on ground that dries, urchins A only under water, periwinkles on rock or coarse ground
  for (const r of rows) {
    const band = r[col("band")];
    if (r[col("clams")]) assert.ok(band.startsWith("dries"));
    if (r[col("urchins")] === "A") assert.ok(!band.startsWith("dries"));
    if (r[col("urchins")] === "B") assert.equal(band, "dries 0-3");
    if (r[col("periwinkles")] === "A") assert.ok(["ledge", "boulder ramp", "boulder beach"].includes(r[col("ground")]));
    if (r[col("mussels")] === "A") assert.ok(["dries 0-3", "0-1", "1-2", "2-3"].includes(band));
    if (r[col("waterClass")] === "approved" || r[col("waterClass")] === "not classed") assert.equal(r[col("closedArea")], "");
    else assert.ok(r[col("closedArea")]);
  }
});

test("gathering data: the blocks and the bay-wide summary add up", () => {
  const blocks = csvRows("ground-by-block.csv");
  assert.equal(blocks.rows.length, 2154);
  const sum = (name) => blocks.rows.reduce((n, r) => n + Number(r[blocks.head.indexOf(name)]), 0);
  const s = json("ground-summary.json");
  assert.match(s.what, /not used by the site/i);
  assert.equal(s.points, 33973);
  for (const [food, a] of [["clams", 2777.6], ["mussels", 674.8], ["periwinkles", 1231.1], ["urchins", 331]]) {
    assert.equal(s.foods[food].aAcres, a);
    assert.ok(Math.abs(sum(`${food}AAcres`) - a) < 12, `${food}: blocks and summary agree`);
    assert.ok(s.rules[food].A && s.rules[food].B);
    assert.ok(s.foods[food].leadingBlocks.length >= 20);
  }
  // counted acres stay within about 2% of the shore-depth band totals
  const dries = Object.entries(s.bandAcres).filter(([k]) => k.startsWith("dries")).reduce((n, [, v]) => n + v, 0);
  assert.ok(Math.abs(dries - 7932) / 7932 < 0.02);
  assert.ok(Math.abs(s.bandAcres["water 0 to 3 ft"] - 1686) / 1686 < 0.02);
  assert.equal(s.softFlatsThatDry.insideClamArea2010, s.foods.clams.aAcres);
});

test("gathering data: closures, the urchin survey and daylight low tides", () => {
  const c = json("closures.json");
  assert.equal(c.pollutionAreas.areas.length, 16);
  const shut = c.pollutionAreas.areas.filter((a) => a.class !== "Approved");
  assert.equal(shut.length, 13);
  assert.ok(shut.every((a) => a.name && a.box.length === 4));
  assert.equal(c.waterTests2025.stations.length, 35);
  assert.deepEqual(c.waterTests2025.overApprovedLimit, ["ET008.00", "ET060.00", "ET063.00"]);
  assert.ok(c.redTide.yearlyNotice.includes("mussels") && c.hotline.includes("1-800-232-4733"));

  const u = json("urchin-survey.json");
  assert.equal(u.countsByPeriodAndDepth.length, 15);
  const first = u.countsByPeriodAndDepth[0];
  assert.deepEqual([first.years, first.depthM, first.urchinsCounted, first.perSqM_ourArithmetic], ["2001-2005", "0-5", 70118, 43.8]);
  assert.deepEqual(u.shareInShallowestBandPct, { "2001-2005": 41, "2006-2010": 49, "2011-2015": 52, "2016-2020": 69, "2021-2025": 72 });
  assert.equal(u.sites.count, 210);
  assert.equal(u.sites.list.filter((s) => s[2] === "sentinel").length, 21);
  assert.ok(u.urchinGroundNearDiveSites.blocks > 100);

  const t = json("low-tides-daylight.json");
  assert.equal(t.byMonth.length, 13);
  assert.deepEqual(t.year2027, { daylightLowsAtOrBelow0ft: 88, daylightLowsAtOrBelowMinus1ft: 43, daylightLowsAtOrBelowMinus2ft: 10 });
  assert.deepEqual(t.daylightLowsAtOrBelowMinus1ft.find((r) => r[0] === "2027-08-04"), ["2027-08-04", "06:56", -2.445]);
});

test("gathering data: the write-up names its sources, and the site does not load this folder", () => {
  const f = readFileSync(at("findings.md"), "utf8");
  for (const h of ["## 1. The short version", "## 3. Clams and mussels", "## 4. Periwinkles", "## 5. Urchins", "## 7. More to go on", "## 9. What does not exist", "## Sources"]) assert.ok(f.includes(h), h);
  assert.ok((f.match(/\]\(https:\/\//g) || []).length >= 40);
  assert.ok(!/[—]/.test(f), "no long dashes");
  const readme = readFileSync(at("README.md"), "utf8");
  assert.ok(readme.includes("findings.md") && readme.includes("Nothing here is"));
  for (const p of ["../app.js", "../js/fishing.js", "../js/topic.js", "../data/fishing-notes.js"]) {
    assert.ok(!readFileSync(new URL(p, import.meta.url), "utf8").includes("data/gathering/ground"), p);
  }
});

test("gathering data: the second look: sightings, rockweed, tide windows, roads, currents and houses", () => {
  const sightings = csvRows("sightings.csv");
  assert.equal(sightings.rows.length, 389);
  assert.deepEqual(sightings.head.slice(0, 5), ["species", "name", "lat", "lon", "date"]);
  const sj = json("sightings.json");
  assert.match(sj.what, /not used by the site/i);
  assert.equal(sj.iNaturalist.bySpecies["Strongylocentrotus droebachiensis"].sightings, 65);
  assert.equal(sj.iNaturalist.bySpecies["Littorina littorea"].sightings, 55);
  assert.ok(!JSON.stringify(sj).includes("observer\":"), "no observers kept");
  assert.equal(sj.birchIsland2007and2008.rows.length, csvRows("raw/birch-island-samples-2007-2008.csv").rows.length);

  const weed = json("rockweed-by-sector.json");
  assert.equal(weed.total.sectorsWithFigures, 21);
  assert.equal(weed.total.harvestableShortTons, 17980);
  assert.equal(weed.sectors.length, 37);
  const a20 = weed.sectors.find((x) => x.sector === "A-20");
  assert.deepEqual([a20.area, a20.harvestableShortTons, a20.lastSurvey], ["East Bay", 2528, 2019]);
  assert.ok(a20.tonsPerRockAcre_ourArithmetic > 40);

  const tw = json("tide-windows.json");
  assert.equal(tw.byHeight.length, 25);
  assert.equal(tw.bands.rows.length, 4);
  assert.deepEqual(tw.wading.rows.map((r) => r.lowTidesAYear), [560, 378, 174]);
  assert.deepEqual(tw.theTideComingBack.minutesToRiseFromLowWater.rows[2], [3, 102, 90]);

  const blocks = csvRows("ground-by-block.csv");
  for (const c of ["chartLedgeDriesAcres", "chartRocks", "nearestRoadFt", "nearestPublicRoadFt", "farthestFromHighWaterFt", "peakCurrentKnots", "rockweedTonsPerRockAcre", "urchinSightings"]) assert.ok(blocks.head.includes(c), c);
  const col = (name) => blocks.head.indexOf(name);
  assert.ok(blocks.rows.every((r) => Number(r[col("nearestPublicRoadFt")]) >= Number(r[col("nearestRoadFt")])));
  assert.ok(blocks.rows.every((r) => Number(r[col("peakCurrentKnots")]) >= 0 && Number(r[col("peakCurrentKnots")]) < 8));
  assert.equal(blocks.rows.reduce((n, r) => n + Number(r[col("chartRocks")]), 0), 402);

  const s = json("ground-summary.json");
  assert.deepEqual(s.gettingThere.pctOfAAcresWithin2000ftOfARoad, { clams: 89, mussels: 70, periwinkles: 79, urchins: 71 });
  assert.equal(s.twoMapsOfLedge.bothAcres, 1023.1);
  assert.equal(s.clamLandingsPerAcre_ourArithmetic.rows[0].town, "Lubec");
  assert.ok(s.currents.fastestBlocksWithUrchinAGround[0].peakKnots > 3);

  const houses = csvRows("houses-to-gathering.csv");
  assert.equal(houses.rows.length, 97);
  assert.deepEqual(houses.head.slice(0, 8), ["id", "address", "town", "price", "status", "lat", "lon", "nearestShoreMi"]);
  assert.equal(houses.head.length, 8 + 4 * 3);

  const c = json("closures.json");
  assert.ok(c.townConservationClosures.lubec.includes("Lawrence Factory") && c.redTide.before.notes.length === 4);
});

test("gathering data: the fourth pass: water salt and temperature, conserved land, open water, leading blocks", () => {
  const stations = csvRows("raw/water-salt-by-station-2021-2026.csv").rows;
  assert.equal(stations.length, 57);
  assert.equal(stations.reduce((n, r) => n + Number(r[4]), 0), 1974);
  assert.equal(csvRows("raw/water-temperature-by-month-2021-2026.csv").rows.length, 12);
  assert.equal(csvRows("raw/conserved-land-by-block.csv").rows.length, 2154);
  assert.equal(csvRows("raw/conserved-land-on-the-shore.csv").rows.length, 45);
  assert.equal(csvRows("raw/clam-counts-by-flat-2022-2024.csv").rows.length, 13);

  const w = json("water-salt-and-temperature.json");
  assert.match(w.what, /not used by the site/i);
  assert.equal(w.salt.stations.length, 57);
  assert.equal(w.salt.goFreshAtTimes[0].station, "ET060.00");
  assert.equal(w.temperatureF.byMonth.length, 12);
  const acres = Object.values(w.salt.urchinsAAcresByNearestStation).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(acres - json("ground-summary.json").foods.urchins.aAcres) < 5);

  const land = json("conserved-land.json");
  assert.equal(land.holdings.length, 45);
  assert.equal(land.holdings[0][0], "Moosehorn National Wildlife Refuge");
  assert.equal(land.holdings.filter((h) => /family name left out/.test(h[0])).length, 3);
  assert.deepEqual(Object.keys(land.pctOfAAcresWithin500ftOfConservedLand), ["clams", "mussels", "periwinkles", "urchins"]);

  const blocks = csvRows("ground-by-block.csv");
  const col = (name) => blocks.head.indexOf(name);
  for (const c of ["nearestConservedLandFt", "nearestConservedLandOpenToAllFt", "saltStation", "saltMean", "saltLowTenth", "longestOpenWaterMi", "openWaterFrom", "steepnessFtPer100Ft"]) assert.ok(col(c) > 0, c);
  assert.ok(blocks.rows.every((r) => Number(r[col("nearestConservedLandOpenToAllFt")]) >= Number(r[col("nearestConservedLandFt")])));
  assert.ok(blocks.rows.filter((r) => r[col("longestOpenWaterMi")] !== "").length > 2100);
  assert.ok(blocks.rows.every((r) => ["", "N", "NE", "E", "SE", "S", "SW", "W", "NW"].includes(r[col("openWaterFrom")])));

  const lead = csvRows("leading-blocks.csv");
  assert.equal(lead.rows.length, 100);
  assert.deepEqual([...new Set(lead.rows.map((r) => r[0]))], ["clams", "mussels", "periwinkles", "urchins"]);
  assert.ok(lead.rows.every((r) => r[lead.head.indexOf("airPhoto2009")].startsWith("https://gis.maine.gov/image/rest/services/Coastal/")));

  const s = json("ground-summary.json");
  assert.equal(s.clamCountsOnFlats.rows.length, 13);
  assert.ok(s.openWaterAndSteepness.aAcresByLongestOpenWater.clams["a quarter to 1 mile"] > 1000);
});

test("gathering data: the fifth pass: counts next door, bacteria, sewage and homes, ways onto the shore, landings, cold, museum records", () => {
  const sum = (rows, i) => rows.reduce((n, r) => n + Number(r[i]), 0);
  const st = csvRows("raw/water-bacteria-by-station-2021-2026.csv").rows;
  assert.equal(st.length, 57);
  assert.equal(sum(st, 1), 1974);
  assert.equal(sum(csvRows("raw/water-bacteria-by-month-2021-2026.csv").rows, 1), 1974);
  assert.deepEqual(csvRows("raw/water-bacteria-rain-and-dry-2021-2026.csv").rows.map((r) => Number(r[1])), [1974, 547, 1427]);
  const sites = csvRows("raw/public-shore-access-sites-2026.csv");
  assert.equal(sites.rows.length, 38);
  assert.ok(!/Heidi/.test(JSON.stringify(sites.rows)));  // staff notes naming people are left out
  assert.equal(csvRows("raw/wildlife-area-access-points.csv").rows.length, 8);
  assert.equal(csvRows("raw/sewage-plants.csv").rows.length, 4);
  assert.equal(sum(csvRows("raw/museum-records-gbif.csv").rows, 8), 172);
  assert.equal(csvRows("raw/periwinkle-landings-maine-1950-2025.csv").rows.length, 76);
  assert.equal(csvRows("raw/soft-clam-landings-by-town-2007-2025.csv").rows.length, 77);
  assert.equal(csvRows("raw/air-and-water-temperature-eastport-2023-2025.csv").rows.length, 24);
  assert.equal(csvRows("raw/next-door-counts-new-brunswick.csv").rows.length, 18);
  assert.equal(csvRows("raw/urchin-biomass-next-door-1992-1994.csv").rows.length, 4);
  assert.equal(csvRows("raw/pollution-sources-named-by-the-state.csv").rows.length, 12);

  const foods = json("ground-summary.json").foods;
  const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

  const b = json("water-bacteria.json");
  assert.match(b.what, /not used by the site/i);
  assert.equal(b.stations.rows.length, 57);
  assert.deepEqual(b.bayWide.rows.map((r) => r[1]), [1974, 547, 1427]);
  assert.ok(b.bayWide.rows[1][5] > b.bayWide.rows[2][5]);  // more high tests after rain than in dry weather
  assert.equal(b.byMonth.rows.length, 12);
  assert.equal(b.mostOftenHigh[0].station, "ET060.00");
  for (const f of ["clams", "mussels"]) assert.ok(Math.abs(total(b.aAcresByNearestStation[f]) - foods[f].aAcres) < 5, f);

  const sh = json("sewage-and-homes.json");
  assert.equal(sh.sewagePlants.rows.length, 4);
  assert.match(sh.overboardDischarges, /^None/);
  assert.equal(sh.sourcesTheStateNames.rows.length, 12);
  for (const f of ["clams", "mussels", "periwinkles", "urchins"]) {
    assert.ok(Math.abs(total(sh.homes.aAcresByHomesNear[f]) - foods[f].aAcres) < 5, f);
  }

  const acc = json("shore-access.json");
  assert.equal(acc.sites.rows.length, 38);
  assert.equal(acc.wildlifeAreaAccessPoints.rows.length, 8);
  for (const f of ["clams", "mussels", "periwinkles", "urchins"]) {
    assert.ok(acc.pctOfAAcresWithinAQuarterMile[f] <= acc.pctOfAAcresWithinHalfAMile[f]);
    assert.ok(acc.pctOfAAcresWithinHalfAMile[f] <= acc.pctOfAAcresWithin1Mile[f]);
  }

  const nd = json("counts-next-door.json");
  assert.equal(nd.facts.rows.length, 18);
  assert.deepEqual(nd.periwinkles_ourArithmetic.perSquareFoot, [1.4, 3.3]);
  assert.deepEqual(nd.urchinsByDepth.rows.map((r) => r[6]), [79, 73, 84, 72]);
  assert.match(nd.periwinkles_ourArithmetic.note, /not a count of Cobscook/);

  const lh = json("landings-history.json");
  assert.equal(lh.softShellClamsByTown.rows.length, 19);
  assert.deepEqual(lh.softShellClamsByTown.rows.at(-1).slice(0, 2), [2025, 403088]);
  assert.equal(lh.periwinklesAllMaine.rows.length, 76);

  const tw = json("air-and-water-temperature.json");
  assert.equal(tw.air.rows.length, 12);
  assert.ok(tw.water.rows.length === 12 && tw.water.rows.every((r) => r[2] > 35 && r[2] < 60));

  const mus = csvRows("museum-records.csv");
  assert.equal(mus.rows.length, 117);
  assert.equal(sum(mus.rows, mus.head.indexOf("records")), 172);

  const blocks = csvRows("ground-by-block.csv");
  const col = (name) => blocks.head.indexOf(name);
  for (const c of ["homesWithin1000ft", "otherAddressesWithin1000ft", "nearestWayOntoShoreFt", "nearestWayOntoShore", "nearestSewagePlantMi", "bacteriaGeomean", "bacteriaPctOver31", "bacteriaAfterRainPctOver31"]) assert.ok(col(c) > 0, c);
  assert.equal(blocks.rows.filter((r) => r[col("homesWithin1000ft")] === "0").length, sh.homes.blocksWithNoHomeWithin1000ft);
  assert.ok(blocks.rows.every((r) => Number(r[col("nearestWayOntoShoreFt")]) >= 0 && r[col("nearestWayOntoShore")] !== ""));

  const lead = csvRows("leading-blocks.csv");
  for (const c of ["homesWithin1000ft", "nearestWayOntoShoreFt", "bacteriaPctOver31"]) assert.ok(lead.head.includes(c), c);
  assert.equal(lead.head.at(-1), "airPhoto2009");

  const findings = readFileSync(at("findings.md"), "utf8");
  for (const h of ["### Counts from the shores next door", "### How clean the water is", "### Sewage and houses", "### Ways onto the shore", "### Landings over the years", "### Cold", "### Museum records"]) assert.ok(findings.includes(h), h);
});

test("gathering data: the sixth pass: low-tide photos, the wetlands map, streams, roughness, old lead mines", () => {
  const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const foods = json("ground-summary.json").foods;
  assert.equal(csvRows("raw/air-photo-2009-at-shore-points.csv").rows.length, 33973);
  assert.equal(csvRows("raw/wetlands-map-at-shore-points.csv").rows.length, 33973);
  assert.equal(csvRows("raw/photo-look-at-leading-blocks.csv").rows.length, 96);
  assert.equal(csvRows("raw/stream-lines-nhdplus.csv").rows.length, 826);
  assert.equal(csvRows("raw/old-lead-mines.csv").rows.length, 2);

  const pts = csvRows("ground-at-shore-points.csv");
  const pc = (n) => pts.head.indexOf(n);
  for (const n of ["photoLook", "roughnessFt", "streamSqMi", "streamName", "wetlandsMap"]) assert.ok(pc(n) > 0, n);
  assert.deepEqual([...new Set(pts.rows.map((r) => r[pc("photoLook")]))].sort(), ["dark or rough", "in between", "pale and smooth", "under water"]);
  assert.ok(pts.rows.every((r) => r[pc("wetlandsMap")] !== ""));

  const photo = json("photo-check.json");
  assert.match(photo.what, /A and B are unchanged/);
  assert.deepEqual(photo.byEye.counts.periwinkles, { fits: 24 });
  assert.equal(photo.byEye.counts.mussels.doubtful, 9);
  assert.equal(photo.byEye.counts.urchins.doubtful, 11);
  for (const f of ["clams", "mussels", "periwinkles", "urchins"]) assert.ok(Math.abs(total(photo.aAcresByLook[f]) - foods[f].aAcres) < 1, f);
  const check = photo.byEye.machineAgainstEye;  // the machine's "bare" should agree with the eye
  assert.ok(check["mussels, by eye doubtful"].usualSharePaleAndSmoothPct > 2 * check["mussels, by eye possible"].usualSharePaleAndSmoothPct);
  assert.ok(check["urchins, by eye doubtful"].usualSharePaleAndSmoothPct > 2 * check["urchins, by eye fits"].usualSharePaleAndSmoothPct);
  for (const f of ["mussels", "urchins", "periwinkles"]) assert.equal(photo.leadersAfterThePhoto[f].length, 15);

  const wet = json("wetlands-map.json");
  assert.ok(Math.abs(total(wet.shoreAcresByKind) - 33973 * 0.2834) < 3);
  assert.ok(Object.keys(wet.seaweedBed.acresByRockweedSector).length >= 36);
  assert.ok(wet.seaweedBed.onPeriwinkleAGroundAcres > foods.periwinkles.aAcres / 2);

  const st = json("streams.json");
  assert.equal(st.streamEndsAtTheShore.count, 86);
  assert.ok(st.aAcresInAStreamsPath.clams < foods.clams.aAcres / 4);
  assert.ok(st.namedStreamsThroughTheShoreGround.rows.some((r) => r[0] === "Mays Brook"));

  assert.equal(json("sewage-and-homes.json").oldLeadMines.rows.length, 2);

  const blocks = csvRows("ground-by-block.csv");
  const col = (name) => blocks.head.indexOf(name);
  for (const c of ["photoUnderWaterPct", "photoPaleSmoothPct", "photoDarkOrRoughPct", "musselsALooksBareAcres", "periwinklesALooksBareAcres",
    "urchinsALooksBareAcres", "roughnessFt", "streamSqMi", "streamName", "pctOfPointsInAStreamsPath", "nearestOldLeadMineMi", "seaweedBedAcres",
    "periwinklesAOnSeaweedBedAcres", "seaweedBedOutsidePeriwinkleGroundAcres", "clamsAOnSeaweedBedAcres"]) assert.ok(col(c) > 0, c);
  for (const f of ["mussels", "periwinkles", "urchins"]) {
    assert.ok(blocks.rows.every((r) => Number(r[col(`${f}ALooksBareAcres`)]) <= Number(r[col(`${f}AAcres`)]) + 1e-9), f);
  }

  const lead = csvRows("leading-blocks.csv");
  const eye = lead.rows.map((r) => r[lead.head.indexOf("photoByEye")]);
  assert.equal(eye.filter((v) => v === "not looked at").length, 4);
  assert.ok(eye.every((v) => ["fits", "possible", "doubtful", "cannot tell", "not looked at"].includes(v)));
  assert.equal(lead.head.at(-1), "airPhoto2009");

  const findings = readFileSync(at("findings.md"), "utf8");
  for (const h of ["### What the low-tide photos show", "### A third map of the ground", "### Streams", "### Old lead mines"]) assert.ok(findings.includes(h), h);
});

test("gathering data: the seventh pass: the flats the towns name, the 1943 mussel survey, rough bottom for urchins", () => {
  const foods = json("ground-summary.json").foods;
  assert.equal(csvRows("raw/clam-flats-the-towns-name.csv").rows.length, 20);
  assert.equal(csvRows("raw/mussel-beds-1943-survey.csv").rows.length, 7);

  const flats = json("clam-flats-the-towns-name.json");
  assert.match(flats.what, /not as rules/);
  assert.match(flats.what, /A and B are unchanged/);
  assert.equal(flats.flats.length, 20);
  assert.equal(flats.placed + flats.notPlaced, 20);
  assert.equal(flats.notPlaced, 6);
  const flat = Object.fromEntries(flats.flats.map((r) => [r[0], Object.fromEntries(flats.columns.map((c, i) => [c, r[i]]))]));
  assert.ok(flat["Carrying Place Cove"].clamAAcresWithinHalfMile > 200);
  assert.equal(flat["Broad Cove"].clamAAcresWithinHalfMile, 0);     // worked hard, yet outside the 2010 clam areas
  assert.ok(flat["Broad Cove"].clamBAcresWithinHalfMile > 20);
  assert.equal(flat["Harris Cove"].clamAAcresWithinHalfMile, null);  // outside the shore data
  assert.ok(flat["Williams Island"].fall2024ClamsPerSqFt < 1);
  assert.equal(flats.flatsByTag["main digging ground"], 4);
  assert.equal(flats.flatsByTag["thick with seed"], 5);

  const beds = json("mussel-beds-1943.json");
  assert.equal(beds.places.length, 7);
  assert.equal(beds.survey.acresOfMusselFlatInTheSection, "under 26");
  const bed = Object.fromEntries(beds.places.map((r) => [r[0], r]));
  assert.ok(bed["Scrub Island"][6] > 100 && bed["Long Island"][6] > 40);  // inside the 2010 South Bay mussel area
  assert.ok(bed["Spectacle Island"][6] < 1 && bed["Jim Island"][6] < 1);  // the 2010 map has no bed off Eastport
  assert.equal(beds.ourMusselGround.aAcres, foods.mussels.aAcres);
  assert.ok(beds.ourMusselGround.aAcresWithinHalfMileOfA1943Bed < foods.mussels.aAcres / 3);

  const rough = json("urchin-rough-ground.json");
  assert.equal(rough.urchinAAcres, foods.urchins.aAcres);
  assert.ok(rough.roughAcres > foods.urchins.aAcres / 2 && rough.roughAcres < foods.urchins.aAcres * 0.65);
  assert.ok(rough.againstTheEye.fits.usualShareRoughPct > 3 * rough.againstTheEye.doubtful.usualShareRoughPct);
  assert.equal(rough.leadersByRoughGround.rows.length, 20);
  const stretch = Object.fromEntries(rough.byStretch.rows.map((r) => [r[0], r[3]]));
  assert.ok(stretch["Dennys Bay"] > 2 * stretch["South Bay"]);

  const blocks = csvRows("ground-by-block.csv");
  const col = (name) => blocks.head.indexOf(name);
  for (const c of ["urchinsARoughAcres", "townClamFlat", "townSaysOfClamFlat", "musselBed1943"]) assert.ok(col(c) > 0, c);
  assert.ok(blocks.rows.every((r) => Number(r[col("urchinsARoughAcres")]) <= Number(r[col("urchinsAAcres")]) + 1e-9));
  const roughSum = blocks.rows.reduce((n, r) => n + Number(r[col("urchinsARoughAcres")]), 0);
  assert.ok(Math.abs(roughSum - rough.roughAcres) < 1);
  assert.equal(blocks.rows.filter((r) => r[col("townClamFlat")]).length, flats.blocksNearANamedFlat);
  assert.equal(blocks.rows.filter((r) => r[col("musselBed1943")]).length, beds.ourMusselGround.blocksNearA1943Bed);

  const lead = csvRows("leading-blocks.csv");
  const lc = (name) => lead.head.indexOf(name);
  for (const c of ["aRoughAcres", "townClamFlat", "musselBed1943"]) assert.ok(lc(c) > 0, c);
  assert.equal(lead.head.at(-1), "airPhoto2009");
  assert.equal(lead.rows[0][lc("food")], "clams");
  assert.equal(lead.rows[0][lc("townClamFlat")], "Carrying Place Cove");   // the leading clam block is a flat Eastport names
  assert.ok(lead.rows.filter((r) => r[lc("food")] !== "urchins").every((r) => r[lc("aRoughAcres")] === ""));

  const findings = readFileSync(at("findings.md"), "utf8");
  for (const h of ["### The flats the towns name", "### Where mussel beds were found in 1943", "### Rough bottom for urchins"]) assert.ok(findings.includes(h), h);
});

test("gathering data: the eighth pass: newer low-tide pictures, the shore from a satellite in 2026, ice in February", () => {
  const foods = json("ground-summary.json").foods;
  const raw = csvRows("raw/sentinel2-2026-at-shore-points.csv");
  assert.equal(raw.rows.length, 33973);
  assert.equal(raw.head.length, 18);
  assert.ok(raw.rows.every((r) => r.every((v) => v !== "")));

  const pts = csvRows("ground-at-shore-points.csv");
  const pc = (n) => pts.head.indexOf(n);
  assert.ok(pc("look2026") > 0 && pc("icedFeb2026") > 0);
  assert.deepEqual([...new Set(pts.rows.map((r) => r[pc("look2026")]))].sort(), ["bare and dark", "bare and pale", "in between", "seaweed", "under water"]);
  assert.deepEqual([...new Set(pts.rows.map((r) => r[pc("icedFeb2026")]))].sort(), ["", "both days", "one day"]);
  assert.ok(pts.rows.every((r, i) => r[0] === raw.rows[i][0] && r[1] === raw.rows[i][1]));  // same points, same order

  const sat = json("satellite-2026.json");
  assert.match(sat.what, /A and B are unchanged/);
  assert.equal(sat.scenes.rows.length, 4);
  assert.match(sat.newerAirPhotos.verdict, /only air photos of the bay at low tide/);
  const under = Object.fromEntries(sat.underWaterByBand.rows.map((r) => [r[0], r[1]]));
  assert.ok(under["2-3"] > 85 && under["dries 3-6"] < 10);  // the water line sits where the depth map says
  const maps = Object.fromEntries(sat.againstTheMaps.rows.map((r) => [r[0], r]));
  assert.ok(maps["wetlands map: seaweed bed"][2] > 4 * maps["wetlands map: mud"][2]);
  assert.ok(maps["shore map: ledge"][2] > 2 * maps["shore map: mud flat"][2]);
  const look = sat.aGroundBy2026LookPct;
  assert.ok(look.clams["bare and pale"] > look.clams.seaweed);
  assert.ok(look.periwinkles.seaweed > 2 * look.clams.seaweed);
  assert.ok(look.urchins["under water"] > 60);
  for (const f of ["clams", "mussels", "periwinkles", "urchins"]) {
    const t = Object.values(look[f]).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(t - 100) <= 2, f);
  }
  assert.equal(sat.periwinkleLeadersBySeaweedIn2026.rows.length, 15);

  const ice = sat.iceFebruary2026;
  const st = Object.fromEntries(ice.byStretch.rows.map((r) => [r[0], r]));
  assert.equal(ice.byStretch.rows[0][0], "Pennamaquan");               // the stretch that froze
  assert.ok(st.Pennamaquan[4] > 50 && st["Bar Harbor"][4] < 5);
  assert.ok(ice.byBandEitherDayPct["dries 15+"] > 3 * ice.byBandEitherDayPct["dries 0-3"]);
  assert.ok(ice.pennamaquanClamA.icedAcres <= ice.pennamaquanClamA.acres);
  assert.ok(ice.aAcresIcedEitherDay.clams < foods.clams.aAcres / 4);

  const blocks = csvRows("ground-by-block.csv");
  const col = (name) => blocks.head.indexOf(name);
  for (const c of ["seaweed2026Pct", "barePale2026Pct", "underWater2026Pct", "periwinklesASeaweed2026Acres", "icedFeb2026Pct", "clamsAIcedFeb2026Acres"]) assert.ok(col(c) > 0, c);
  assert.ok(blocks.rows.every((r) => Number(r[col("periwinklesASeaweed2026Acres")]) <= Number(r[col("periwinklesAAcres")]) + 1e-9));
  assert.ok(blocks.rows.every((r) => Number(r[col("clamsAIcedFeb2026Acres")]) <= Number(r[col("clamsAAcres")]) + 1e-9));
  const icedSum = blocks.rows.reduce((n, r) => n + Number(r[col("clamsAIcedFeb2026Acres")]), 0);
  assert.ok(Math.abs(icedSum - ice.aAcresIcedEitherDay.clams) < 1);

  const lead = csvRows("leading-blocks.csv");
  for (const c of ["seaweed2026Pct", "icedFeb2026Pct"]) assert.ok(lead.head.indexOf(c) > 0, c);
  assert.equal(lead.head.at(-1), "airPhoto2009");

  const findings = readFileSync(at("findings.md"), "utf8");
  for (const h of ["### The shore from a satellite in 2026", "### Ice in February"]) assert.ok(findings.includes(h), h);
});
