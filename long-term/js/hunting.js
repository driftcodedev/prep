// The Hunting view: one small table of the game within 10 miles of the bay, and one line on what
// the land gives in a year. Words and inputs are in data/hunting.js. The arithmetic is here, in
// estimates(), so the numbers on the page always follow from the inputs; the words carry {tokens}
// that fill() swaps for the worked figures. Nothing here needs the browser.

import { esc } from "./geo.js";
import { HUNT, HUNT_PAGE, GAME, HUNT_NOTES, HUNT_SOURCES } from "../data/hunting.js";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Two figures that mean something, no more: 4,967 → 5,000; 586 → 590; 33.3 → 33.
export function sig2(n) {
  if (!(n > 0)) return 0;
  const step = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(Math.round(n / step) * step);
}
export const num = (n) => Math.round(n).toLocaleString("en-US");

// The same rate on this land as in its district: a district's count, spread over the district,
// times the land of that district within 10 miles. Districts 27 and 28, added up.
export function scaled(d27, d28, h = HUNT) {
  const size = (d) => d.all / (d.allPer100 / 100);
  return (d27 / size(h.deer2022.d27)) * h.land.d27 + (d28 / size(h.deer2022.d28)) * h.land.d28;
}

// Every worked figure on the page. Unrounded here; fill() rounds for show.
export function estimates(h = HUNT) {
  const land = h.land.d27 + h.land.d28;
  const { d27, d28, state } = h.deer2022;
  // Deer taken a year on this land: at 2022's rates, and at this season's running count.
  const deerTake2022 = (d27.allPer100 / 100) * h.land.d27 + (d28.allPer100 / 100) * h.land.d28;
  const deerTakeNow = scaled(h.running.d27.deer, h.running.d28.deer, h);
  const bucks2022 = (d27.bucksPer100 / 100) * h.land.d27 + (d28.bucksPer100 / 100) * h.land.d28;
  // Deer on this land, if hunters here take the same share as statewide: by all deer, by bucks.
  const deerByAll = deerTake2022 * (state.herd / state.all);
  const deerByBucks = bucks2022 * (state.herd / state.bucks);
  const bearTake = scaled(h.running.d27.bear, h.running.d28.bear, h);
  const turkeyTake = scaled(h.turkeySpring.d27, h.turkeySpring.d28, h);
  const share = land / h.maineLand;
  return {
    land,
    deerTake: [Math.min(deerTake2022, deerTakeNow), Math.max(deerTake2022, deerTakeNow)],
    deer: [Math.min(deerByAll, deerByBucks), Math.max(deerByAll, deerByBucks)],
    venison: [Math.min(deerTake2022, deerTakeNow) * h.venisonLb, Math.max(deerTake2022, deerTakeNow) * h.venisonLb],
    bearTake,
    bears: (bearTake / h.running.state.bear) * h.bearState,
    mooseTake: scaled(h.running.d27.moose, h.running.d28.moose, h),
    turkeyTake,
    turkeys: (turkeyTake / h.turkeySpring.state) * h.turkeySpring.flock,
    grouse: h.grouseSpring1995.map((n) => n * share),
    woodcock: h.woodcockSpring1995.map((n) => n * share),
    hare: h.harePerSqmi.map((n) => n * land),
  };
}

// The words for each {token}.
export function tokens(est = estimates(), h = HUNT) {
  const r = (n) => num(sig2(n));
  return {
    land: num(est.land), d27: num(h.land.d27), d28: num(h.land.d28), canada: num(h.land.canada),
    deerLo: r(est.deer[0]), deerHi: r(est.deer[1]),
    deerTakeLo: r(est.deerTake[0]), deerTakeHi: r(est.deerTake[1]),
    venisonLo: r(est.venison[0]), venisonHi: r(est.venison[1]),
    bearTake: r(est.bearTake), bears: r(est.bears),
    turkeyTake: r(est.turkeyTake), turkeys: r(est.turkeys),
    grouseLo: r(est.grouse[0]), grouseHi: r(est.grouse[1]),
    woodcockLo: r(est.woodcock[0]), woodcockHi: r(est.woodcock[1]),
    hareLo: num(h.harePerSqmi[0]), hareHi: num(h.harePerSqmi[1]),
  };
}

// Swap {tokens} for their words. A token nobody knows is a mistake in the data, so it throws.
export function fill(text, tk = tokens()) {
  return String(text).replace(/\{(\w+)\}/g, (_, key) => {
    if (!(key in tk)) throw new Error(`Hunting: no figure for {${key}}`);
    return tk[key];
  });
}

// "April to November" for the strip's spoken name: the months with anything in them, as runs.
export function monthsText(months) {
  const on = months.map((m) => m > 0);
  if (on.every(Boolean)) return "All year";
  if (!on.some(Boolean)) return "Not around";
  // Start after a gap, so a run over the new year reads "October to March".
  const start = on.findIndex((v, i) => v && !on[(i + 11) % 12]);
  const runs = [];
  for (let k = 0, i = start; k < 12; k++, i = (i + 1) % 12) {
    if (!on[i]) continue;
    if (k > 0 && on[(i + 11) % 12]) runs[runs.length - 1][1] = i; else runs.push([i, i]);
  }
  return runs.map(([a, b]) => (a === b ? MONTHS[a] : `${MONTHS[a]} to ${MONTHS[b]}`)).join(", ");
}

// Twelve small squares, January to December: dark = around, light = partly, blank = not.
export function monthsHtml(months) {
  const cells = months.map((m, i) => `<span class="lth-m lth-m-${m >= 1 ? "on" : m > 0 ? "part" : "off"}">${MONTHS[i][0]}</span>`).join("");
  return `<span class="lth-months" role="img" aria-label="${esc(monthsText(months))}">${cells}</span>`;
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z]+/g, "-");

export function gameRowHtml(g, page = HUNT_PAGE, tk = tokens()) {
  const [, cHow, cMeat, cMonths] = page.columns;
  return `
          <tr data-game="${esc(g.id)}">
            <th scope="row"><span class="lth-name">${esc(g.name)}</span> <span class="ltm-badge lth-st lth-st-${slug(g.status)}">${esc(g.status)}</span></th>
            <td data-label="${esc(cHow)}"><div class="lth-val"><span class="lth-count">${esc(fill(g.count, tk))}</span>${g.sure === g.count ? "" : ` <span class="lth-sure lth-sure-${slug(g.sure)}">${esc(g.sure)}</span>`}<span class="lth-basis">${esc(fill(g.basis, tk))}</span></div></td>
            <td data-label="${esc(cMeat)}"><div class="lth-val">${esc(g.meat)}</div></td>
            <td data-label="${esc(cMonths)}"><div class="lth-val">${monthsHtml(g.months)}<span class="lth-when">${esc(g.when)}</span></div></td>
          </tr>`;
}

export function renderHunting(page = HUNT_PAGE, game = GAME, h = HUNT) {
  const tk = tokens(estimates(h), h);
  return `
    <section class="lth" aria-labelledby="lth-heading">
      <h2 id="lth-heading" class="section-title">${esc(page.heading)}</h2>
      <p class="muted lth-intro">${esc(fill(page.intro, tk))} ${esc(fill(page.landNote, tk))}</p>

      <table class="lth-tbl" aria-labelledby="lth-heading">
        <thead><tr>${page.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
        <tbody>${game.map((g) => gameRowHtml(g, page, tk)).join("")}
        </tbody>
      </table>
      <p class="lth-hint">${esc(page.monthsKey)}</p>

      <div class="lth-year">
        <h3 class="lth-h3">${esc(page.yearHeading)}</h3>
        <p>${esc(fill(page.year, tk))}</p>
      </div>

      <h3 class="lth-h3 lth-sure-h">${esc(page.sureHeading)}</h3>
      <dl class="lth-key">${page.sure.map(([name, what]) => `
        <div><dt><span class="lth-sure lth-sure-${slug(name)}">${esc(name)}</span></dt><dd>${esc(what)}</dd></div>`).join("")}
      </dl>
      <p class="lth-hint">${esc(page.leftOut)}</p>

      <details class="ltm-notes lth-notes">
        <summary>${esc(page.notesTitle)}</summary>
        <ul>${HUNT_NOTES.map((n) => `<li>${esc(fill(n, tk))}</li>`).join("")}</ul>
        <p class="lth-src-h">${esc(page.sourcesTitle)}</p>
        <ul class="lth-sources">${HUNT_SOURCES.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>
      </details>
    </section>`;
}
