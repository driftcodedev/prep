// The Hunting view: js/hunting.js (the arithmetic and the page) and data/hunting.js (inputs, words).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HUNT, HUNT_PAGE, GAME, HUNT_NOTES, HUNT_SOURCES } from "../data/hunting.js";
import { estimates, tokens, fill, sig2, num, scaled, monthsText, monthsHtml, gameRowHtml, renderHunting, MONTHS } from "../js/hunting.js";
import { render } from "../app.js";
import { PAGE } from "../data/plan.js";

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} is not within ${tol} of ${b}`);

test("the land is 407 square miles of Maine: 321 in district 27 and 86 in district 28", () => {
  assert.equal(HUNT.land.d27 + HUNT.land.d28, 407);
  assert.equal(estimates().land, 407);
  assert.equal(HUNT.land.canada, 37);
});

test("sig2 keeps two figures and num adds the commas", () => {
  assert.equal(sig2(4967.6), 5000);
  assert.equal(sig2(3487), 3500);
  assert.equal(sig2(586.6), 590);
  assert.equal(sig2(33.3), 33);
  assert.equal(sig2(22368), 22000);
  assert.equal(sig2(1.5), 2);
  assert.equal(sig2(0), 0);
  assert.equal(num(24902.4), "24,902");
});

test("the district sizes come from the state's own rates, and scaling uses them", () => {
  // 1,019 deer at 139 per 100 sq mi is 733 sq mi; 394 at 36 is 1,094.
  near(HUNT.deer2022.d27.all / (HUNT.deer2022.d27.allPer100 / 100), 733.1, 0.1, "district 27");
  near(HUNT.deer2022.d28.all / (HUNT.deer2022.d28.allPer100 / 100), 1094.4, 0.1, "district 28");
  // A district's whole count on a district's whole land gives the count back.
  const whole = { ...HUNT, land: { d27: 1019 / 1.39, d28: 394 / 0.36 } };
  near(scaled(51, 140, whole), 191, 1e-9, "all the land gives all the bears");
});

test("the worked figures follow from the inputs", () => {
  const e = estimates();
  near(e.deerTake[0], 1.39 * 321 + 0.36 * 86, 1e-9, "deer taken at 2022's rates");
  near(e.deerTake[1], (1226 / (1019 / 1.39)) * 321 + (633 / (394 / 0.36)) * 86, 1e-9, "deer taken, running count");
  near(e.deer[0], (1.39 * 321 + 0.36 * 86) * (320000 / 43787), 1e-6, "deer by all deer");
  near(e.deer[1], (1.06 * 321 + 0.34 * 86) * (320000 / 23802), 1e-6, "deer by bucks");
  near(e.venison[0], e.deerTake[0] * 52.19, 1e-6, "venison, low");
  near(e.venison[1], e.deerTake[1] * 52.19, 1e-6, "venison, high");
  near(e.bearTake, 33.33, 0.01, "bears taken");
  near(e.bears, (e.bearTake / 3161) * 25000, 1e-9, "bears");
  near(e.turkeyTake, 43.72, 0.01, "turkeys taken");
  near(e.turkeys, (e.turkeyTake / 6570) * 70000, 1e-9, "turkeys");
  near(e.mooseTake, 1.5, 0.01, "moose taken");
  near(e.grouse[0], (292286 * 407) / 30845, 1e-6, "grouse, low");
  near(e.grouse[1], (1695202 * 407) / 30845, 1e-6, "grouse, high");
  near(e.woodcock[0], (414154 * 407) / 30845, 1e-6, "woodcock, low");
  near(e.woodcock[1], (554875 * 407) / 30845, 1e-6, "woodcock, high");
  assert.deepEqual(e.hare, [45 * 407, 389 * 407]);
  // Low is never above high.
  for (const k of ["deerTake", "deer", "venison", "grouse", "woodcock", "hare"]) assert.ok(e[k][0] <= e[k][1], k);
});

test("the figures shown are the worked ones, rounded to two figures", () => {
  assert.deepEqual(tokens(), {
    land: "407", d27: "321", d28: "86", canada: "37",
    deerLo: "3,500", deerHi: "5,000", deerTakeLo: "480", deerTakeHi: "590",
    venisonLo: "25,000", venisonHi: "31,000",
    bearTake: "33", bears: "260", turkeyTake: "44", turkeys: "470",
    grouseLo: "3,900", grouseHi: "22,000", woodcockLo: "5,500", woodcockHi: "7,300",
    hareLo: "45", hareHi: "389",
  });
  // Change an input and the words change with it.
  const more = { ...HUNT, bearState: 50000 };
  assert.equal(tokens(estimates(more), more).bears, "530");
});

test("fill swaps every token and refuses one it doesn't know", () => {
  assert.equal(fill("{deerLo} to {deerHi}"), "3,500 to 5,000");
  assert.throws(() => fill("{nope}"), /no figure for \{nope\}/);
  const words = [HUNT_PAGE.intro, HUNT_PAGE.landNote, HUNT_PAGE.year, ...HUNT_NOTES, ...GAME.flatMap((g) => [g.count, g.basis, g.when, g.meat])];
  for (const w of words) assert.ok(!/[{}]/.test(fill(w)), `no braces left in: ${w}`);
});

test("every animal has a status, a number or 'No count', how sure it is, meat and twelve months", () => {
  const sure = HUNT_PAGE.sure.map(([name]) => name);
  assert.deepEqual(sure, ["Fair", "Rough", "No count"]);
  assert.deepEqual(GAME.map((g) => g.id), ["deer", "bear", "moose", "turkey", "grouse", "hare", "woodcock", "ducks"]);
  for (const g of GAME) {
    assert.ok(["Common", "Some", "Scarce"].includes(g.status), `${g.id} status`);
    assert.ok(sure.includes(g.sure), `${g.id} sure`);
    assert.equal(g.months.length, 12, `${g.id} months`);
    assert.ok(g.months.every((m) => m === 0 || m === 0.5 || m === 1), `${g.id} month values`);
    assert.ok(g.months.some((m) => m > 0), `${g.id} is around some time`);
    for (const k of ["name", "count", "basis", "meat", "when"]) assert.ok(g[k].trim(), `${g.id} ${k}`);
    // No number is shown without saying how sure it is, and "No count" rows carry no number.
    assert.equal(g.sure === "No count", g.count === "No count", `${g.id}: no count means no number`);
  }
  // Bears den in winter; woodcock leave. Everything else is around all year.
  assert.deepEqual(GAME.find((g) => g.id === "bear").months, [0, 0, 0, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0]);
  assert.deepEqual(GAME.find((g) => g.id === "woodcock").months, [0, 0, 0.5, 1, 1, 1, 1, 1, 1, 1, 0.5, 0]);
});

test("the month strip says its months in words and draws twelve squares", () => {
  assert.equal(MONTHS.length, 12);
  assert.equal(monthsText([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), "All year");
  assert.equal(monthsText([0, 0, 0, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0]), "Apr to Nov");
  assert.equal(monthsText([1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1]), "Oct to Mar");
  assert.equal(monthsText([0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0]), "Feb, May to Jun");
  assert.equal(monthsText(new Array(12).fill(0)), "Not around");
  const html = monthsHtml([0, 0, 0, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0]);
  assert.match(html, /^<span class="lth-months" role="img" aria-label="Apr to Nov">/);
  assert.equal((html.match(/class="lth-m /g) || []).length, 12);
  assert.equal((html.match(/lth-m-on/g) || []).length, 6);
  assert.equal((html.match(/lth-m-part/g) || []).length, 2);
  assert.equal((html.match(/lth-m-off/g) || []).length, 4);
  assert.match(html, />J<\/span><span class="lth-m lth-m-off">F<\/span>/);
});

test("the page: one table, one row per animal, the yearly line, the key and the sources", () => {
  const html = renderHunting();
  assert.match(html, /<section class="lth" aria-labelledby="lth-heading">\s*<h2 id="lth-heading" class="section-title">Hunting<\/h2>/);
  assert.ok(html.includes("about 407 square miles"));
  assert.ok(html.includes("The 37 square miles on the Canadian side are left out."));
  assert.equal((html.match(/<table /g) || []).length, 1);
  assert.deepEqual([...html.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((m) => m[1]), ["Animal", "How many", "Meat per animal", "Months it&#39;s around"]);
  assert.deepEqual([...html.matchAll(/<tr data-game="([a-z]+)">/g)].map((m) => m[1]), GAME.map((g) => g.id));
  // Each cell names its column, for the phone layout.
  assert.equal((html.match(/<td data-label="How many">/g) || []).length, GAME.length);
  assert.equal((html.match(/<td data-label="Meat per animal">/g) || []).length, GAME.length);
  assert.match(html, /data-game="deer">\s*<th scope="row"><span class="lth-name">White-tailed deer<\/span> <span class="ltm-badge lth-st lth-st-common">Common<\/span><\/th>\s*<td data-label="How many"><div class="lth-val"><span class="lth-count">3,500 to 5,000<\/span> <span class="lth-sure lth-sure-fair">Fair<\/span>/);
  assert.match(html, /<span class="lth-count">About 260<\/span> <span class="lth-sure lth-sure-rough">Rough<\/span>/);
  // "No count" is said once, not twice.
  assert.match(html, /data-game="moose">[\s\S]*?<span class="lth-count">No count<\/span><span class="lth-basis">/);
  assert.ok(html.includes("Hunters now take about 480 to 590 deer a year from this much land."));
  assert.ok(html.includes("about 25,000 to 31,000 lb of venison a year"));
  assert.ok(html.includes("about 33 bears, 44 turkeys and 1 or 2 moose"));
  assert.equal((html.match(/<div><dt><span class="lth-sure/g) || []).length, 3);
  assert.equal((html.match(/<li><a href="https:\/\/[^"]+" target="_blank" rel="noopener">/g) || []).length, HUNT_SOURCES.length);
  assert.equal((html.match(/<details class="ltm-notes lth-notes">/g) || []).length, 1);
  assert.ok(!/[{}]/.test(html), "no unfilled tokens");
  // Brett: no legal seasons, no map, no write-up per species.
  assert.ok(!/bag limit|licen[cs]e|season dates|open season|permit lottery/i.test(html));
  assert.ok(!/leaflet|<img|<canvas/i.test(html));
});

test("text put into the page is escaped", () => {
  const page = { ...HUNT_PAGE, heading: "<b>Hunting</b>", sure: [["Fair", "<i>x</i>"], ["Rough", "y"], ["No count", "z"]] };
  const game = [{ ...GAME[0], name: "Deer & <deer>", when: "<script>" }];
  const html = renderHunting(page, game);
  assert.ok(html.includes("&lt;b&gt;Hunting&lt;/b&gt;"));
  assert.ok(html.includes("Deer &amp; &lt;deer&gt;"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.match(gameRowHtml(game[0]), /data-game="deer"/);
});

test("the sources are links to where each number came from", () => {
  assert.ok(HUNT_SOURCES.length >= 15);
  const urls = new Set();
  for (const [title, url] of HUNT_SOURCES) {
    assert.ok(title.trim().length > 10, title);
    assert.match(url, /^https:\/\/\S+$/, url);
    assert.ok(!urls.has(url), `listed once: ${url}`);
    urls.add(url);
  }
  // The notes name what is ours.
  assert.ok(HUNT_NOTES.filter((n) => /\bours\b|Our arithmetic/i.test(n)).length >= 5);
});

test("Hunting has its own panel on the tab, and its styles stay inside #lt-root", () => {
  const html = render(PAGE, { household: null });
  assert.match(html, /id="lt-panel-hunt" role="tabpanel" aria-labelledby="lt-tab-hunt" data-panel="hunt" hidden>\s*<section class="lth" aria-labelledby="lth-heading">/);
  const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  const part = css.slice(css.indexOf("/* ---------- Hunting view ---------- */"));
  assert.ok(part.length > 500);
  for (const line of part.replace(/\/\*[\s\S]*?\*\//g, "").split("\n")) {
    const sel = line.trim();
    if (!sel || sel.startsWith("@media") || sel === "}") continue;
    assert.ok(sel.startsWith("#lt-root "), `starts with #lt-root: ${sel.slice(0, 60)}`);
  }
  for (const cls of [".lth-tbl", ".lth-months", ".lth-m-on", ".lth-m-part", ".lth-year", ".lth-key", ".lth-sure-rough", ".lth-st-scarce"]) {
    assert.ok(css.includes(`#lt-root ${cls}`), `${cls} is styled`);
  }
});
