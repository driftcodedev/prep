// Long Term plan: entry point.
//
// The page frame (shell/tabs.js) imports this file only after the password is entered. It then
// calls mount(root, context) to draw the plan inside #lt-root, and unmount(root) when the tab
// locks (switching tabs, the Lock button, or reloading). Each unlock calls mount() again, so
// mount() must draw from scratch. See README.md in this folder.
//
// The tab has twelve views, picked with the tab grid at the top:
//   Map      the Cobscook Bay map. renderMap() draws the controls, list and notes as plain HTML
//            (the tests run it in Node); the first time the map is shown, mount() loads Leaflet
//            and js/map.js to bring it to life.
//   Aquatic life  how much food is in the bay, season by season (js/fishing.js; its id is still "fish").
//   Netting  the Aquatic life table cut down to the targets you can catch with a net (js/fishing.js).
//   Gathering  the same table cut down to what you'd gather by hand, rake, drag or diving (js/fishing.js).
//   Hunting  the game within 10 miles of the bay: how common, about how many, meat per animal and
//            the months each is around (js/hunting.js).
//   Diet     what one person needs each day, to survive and to be healthy, with the steps to work
//            it out by hand (js/diet.js).
//   Cooking, Agriculture, Trapping, Civilization, Supplies: only their headings so far
//            (js/topic.js, the TOPICS list).
//   Salting  a salt calculator (catch → salt → bay water → boiling and fuel) and how-to (js/salting.js).
// The last view picked is remembered in this browser (localStorage "prep-lt-view").
//
// Paper copy: "Print the full report" and "Download PDF" (top and bottom, like the Short Term tab)
// give everything on the tab in one report: js/report.js builds it once, as a list of blocks;
// reportHtml() draws them into the hidden .lt-print box that only shows when printing, and
// js/report-pdf.js turns the same blocks into a PDF with pdfmake (vendor/pdfmake).

import { PAGE, CURRENTS, DEPTH, NET_SPOTS, HOMES } from "./data/plan.js";
import { HOUSES } from "./data/houses.js";
import { SOLD } from "./data/sold.js";
import { RING_COLORS, DEFAULT_RINGS } from "./data/places.js";
import { esc, hasWoodStove, burnsWood } from "./js/geo.js";
import { styleRows } from "./js/style.js";
import { renderFishing, renderNetting, renderGathering } from "./js/fishing.js";
import { renderTopic } from "./js/topic.js";
import { renderSalting, initialInput } from "./js/salting.js";
import { renderHunting } from "./js/hunting.js";
import { renderDiet, initialInput as initialDietInput } from "./js/diet.js";

export { esc };

export const VIEWS = [
  ["map", "Map", "Houses for sale and distance rings"],
  ["fish", "Aquatic life", "Food in the bay, by season"],
  ["net", "Netting", "Targets you can catch with a net"],
  ["gather", "Gathering", "Food you pick, dig or dive for"],
  ["salt", "Salting", "Salt for fish and game"],
  ["cook", "Cooking", "Meals without power"],
  ["hunt", "Hunting", "Deer and other game"],
  ["farm", "Agriculture", "Growing your own food"],
  ["diet", "Diet", "What a person needs each day"],
  ["trap", "Trapping", "Traps on land and in the bay"],
  ["civ", "Civilization", "Neighbors, towns and trade"],
  ["supplies", "Supplies", "What to have on hand"],
];
// Tabs with nothing in them yet: only their heading (js/topic.js). Brett added them on Dec 5, 2026.
// Gathering left this list the same day, when it got its table, and Hunting (js/hunting.js) and
// Diet (js/diet.js) too.
export const TOPICS = ["cook", "farm", "trap", "civ", "supplies"];
const VIEW_KEY = "prep-lt-view";
const ICONS = {
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  fish: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c3-4.5 7-6 11-4.5 2 .8 3.5 2.3 4.5 4.5-1 2.2-2.5 3.7-4.5 4.5C10 18 6 16.5 3 12Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M18.5 12 22 8.5v7L18.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="13.5" cy="11" r="1.1" fill="currentColor"/></svg>',
  net: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 9 9 3.5M3.5 15 15 3.5M3.5 20.5l17-17M9 20.5 20.5 9M15 20.5l5.5-5.5M9 3.5 20.5 15M3.5 3.5l17 17M3.5 9l11.5 11.5M15 3.5l5.5 5.5M3.5 15 9 20.5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
  gather: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19 4.3 9.6C5.6 5.9 8.6 3.5 12 3.5s6.4 2.4 7.7 6.1L12 19Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 19 8.2 4.7M12 19V3.5M12 19l3.8-14.3M12 19 5.6 6.8M12 19l6.4-12.2" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M12 19H8.3l1.4-2.6M12 19h3.7l-1.4-2.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  salt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 9.5h7l1.2 10.2a1.2 1.2 0 0 1-1.2 1.3h-7a1.2 1.2 0 0 1-1.2-1.3L8.5 9.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 9.5C8.5 5.5 10 3 12 3s3.5 2.5 3.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="11" cy="6.2" r=".9" fill="currentColor"/><circle cx="13.2" cy="5.6" r=".9" fill="currentColor"/><circle cx="12.4" cy="7.6" r=".9" fill="currentColor"/></svg>',
  cook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v6.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5V11Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 11h18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M9 8.2c-.9-1 .9-2 0-3.2M12 8.2c-.9-1 .9-2 0-3.2M15 8.2c-.9-1 .9-2 0-3.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  hunt: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  farm: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5V10.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 14c0-3.6-2.6-6-6.5-6 0 3.6 2.6 6 6.5 6ZM12 10.5c0-4 2.6-6.5 6.5-6.5 0 4-2.6 6.5-6.5 6.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.5 20.5h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  diet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8c-1.6-1.1-5.4-1.2-6.6 2.2-1.2 3.4.6 8.3 3.4 9.7 1.2.6 2.2.4 3.2-.1 1 .5 2 .7 3.2.1 2.8-1.4 4.6-6.3 3.4-9.7C17.4 6.8 13.6 6.9 12 8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 8c0-1.9.5-3.2 1.7-4.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M13.6 5.6c1.1-1.5 2.9-2 4.4-1.6-.5 1.6-2.3 2.6-4.4 1.6Z" fill="currentColor"/></svg>',
  trap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20v-9a8 6 0 0 1 16 0v9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 20V5.8M12 20V5M16 20V5.8M4 13.5h16" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M2.8 20h18.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  civ: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 12 4l9 5H3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 11.2v6.3M10 11.2v6.3M14 11.2v6.3M18 11.2v6.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4.5 18.6h15M3 20.8h18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  supplies: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 20 7.5v9l-8 4-8-4v-9l8-4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 7.5l8 4 8-4M12 11.5v9M8 5.5l8 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
};

// The tab grid, then the views (all but Map hidden until picked). The Aquatic life view keeps the id "fish", so a saved pick still opens it.
export function render(page = PAGE, context = {}, data = undefined) {
  const tabs = VIEWS.map(([id, label, sub], i) => `
      <button type="button" role="tab" class="lt-view-tab" id="lt-tab-${id}" data-view="${id}" aria-controls="lt-panel-${id}" aria-selected="${i === 0}"${i === 0 ? "" : ' tabindex="-1"'}>
        ${ICONS[id]}<span class="lt-view-text"><span class="lt-view-label">${esc(label)}</span><span class="lt-view-sub">${esc(sub)}</span></span>
      </button>`).join("");
  return `
    <div class="lt-views" role="tablist" aria-label="Long-term plan views">${tabs}</div>
    <div class="lt-paper-top">${reportActions("top")}</div>
    <div class="lt-panel" id="lt-panel-map" role="tabpanel" aria-labelledby="lt-tab-map" data-panel="map">${renderMap(page, context, data)}</div>
    <div class="lt-panel" id="lt-panel-fish" role="tabpanel" aria-labelledby="lt-tab-fish" data-panel="fish" hidden>${renderFishing()}</div>
    <div class="lt-panel" id="lt-panel-net" role="tabpanel" aria-labelledby="lt-tab-net" data-panel="net" hidden>${renderNetting()}<p class="muted lt-net-pointer">To see where the net could go, open the Map view, tap Net spots above the map and turn it on.</p></div>
    <div class="lt-panel" id="lt-panel-gather" role="tabpanel" aria-labelledby="lt-tab-gather" data-panel="gather" hidden>${renderGathering()}</div>
    <div class="lt-panel" id="lt-panel-salt" role="tabpanel" aria-labelledby="lt-tab-salt" data-panel="salt" hidden>${renderSalting(initialInput())}</div>
    <div class="lt-panel" id="lt-panel-hunt" role="tabpanel" aria-labelledby="lt-tab-hunt" data-panel="hunt" hidden>${renderHunting()}</div>
    <div class="lt-panel" id="lt-panel-diet" role="tabpanel" aria-labelledby="lt-tab-diet" data-panel="diet" hidden>${renderDiet(initialDietInput(), context.household)}</div>${VIEWS.filter(([id]) => TOPICS.includes(id)).map(([id, label]) => `
    <div class="lt-panel" id="lt-panel-${id}" role="tabpanel" aria-labelledby="lt-tab-${id}" data-panel="${id}" hidden>${renderTopic(id, label)}</div>`).join("")}
    <div class="report-foot lt-paper-foot">
      <p>Keep a paper copy. Print everything on this tab, or save it as a PDF to print later.</p>
      ${reportActions("bottom")}
    </div>
    <div class="lt-print"></div>
  `;
}

// The same two buttons as the Short Term tab.
export function reportActions(where) {
  return `
    <div class="report-actions" data-where="${where}">
      <button type="button" class="btn" data-lt-print>Print the full report</button>
      <button type="button" class="btn btn-quiet" data-lt-pdf>Download PDF</button>
      <span class="pdf-status" role="status" aria-live="polite"></span>
    </div>`;
}

const PRICE_CHOICES = [150000, 250000, 400000, 600000, 1000000];

// ---------- the map view ----------
// The filters sit in one bar of tabs above the map. One tab's drawer is open at a time; tapping the
// open tab shuts it. Inside a drawer every line is a row: its name on the left, its controls on the
// right. Three kinds of control only: a switch turns a layer on or off, pills pick any number of
// things, and a split bar picks one. js/map.js finds each control by its data- attribute.

export const MAP_TABS = [["houses", "Houses"], ["currents", "Currents"], ["depth", "Depth"], ["nets", "Net spots"], ["gather", "Gathering spots"], ["labels", "Labels"], ["style", "Style"]];

// How many houses each "Houses to show" choice would leave, for a set of houses.
export function houseCounts(list) {
  const stove = list.filter(hasWoodStove).length;
  return { all: list.length, solar: list.filter((h) => h.power === "offgrid-solar").length, panels: list.filter((h) => h.power === "solar").length, stove, wood: list.filter(burnsWood).length - stove };
}

const row = (label, body, { id = "", attrs = "" } = {}) => `
            <div class="ltm-row"${id ? ` role="group" aria-labelledby="${id}"` : ""}${attrs ? ` ${attrs}` : ""}>
              <div class="ltm-row-label"${id ? ` id="${id}"` : ""}>${esc(label)}</div>
              <div class="ltm-row-body">${body}</div>
            </div>`;
const switchHtml = (attr, text) => `<label class="ltm-switch"><input type="checkbox" ${attr}><span class="ltm-switch-track" aria-hidden="true"></span><span class="ltm-switch-text">${text}</span></label>`;
const pickHtml = (attr, text, checked = false) => `<label class="ltm-pick"><input type="checkbox" ${attr}${checked ? " checked" : ""}><span>${esc(text)}</span></label>`;
const pane = (key, label, body, open = false) => `
          <div class="ltm-pane" id="ltm-pane-${key}" data-pane="${key}" role="region" aria-label="${esc(label)}"${open ? "" : " hidden"}>${body}
          </div>`;

// Data in, HTML out. Kept apart from mount() so the tests can run it without a browser.
// context.household is the household from the Short Term tab, or null (see README.md); the map
// doesn't use it.
export function renderMap(page = PAGE, context = {}, data = { houses: HOUSES, sold: SOLD, colors: RING_COLORS, rings: DEFAULT_RINGS }) {
  const { houses, sold = [], colors, rings } = data;
  // The map opens on the houses for sale; js/map.js keeps these counts in step with the picks.
  const counts = houseCounts(houses);
  const chips = colors.map((c, i) => {
    const m = i + 1;
    const on = rings.includes(m);
    return `<button type="button" class="ltm-chip" data-ring="${m}" aria-pressed="${on}" style="--c:${esc(c)}"><span class="ltm-swatch" aria-hidden="true"></span>${m} mi</button>`;
  }).join("");
  const market = [
    ["sale", "For sale", houses.length],
    ["sold", "Sold", sold.length],
    ["both", "Both", houses.length + sold.length],
  ].map(([v, label, n], i) => `
      <label class="ltm-seg-item"><input type="radio" name="ltm-market" value="${v}"${i === 0 ? " checked" : ""}><span>${esc(label)} <b>${n}</b></span></label>`).join("");
  const seg = [
    ["all", `All houses`, counts.all],
    ["solar", `Off-grid solar`, counts.solar],
    ["panels", `Solar, off-grid unknown`, counts.panels],
    ["stove", `Wood stove`, counts.stove],
  ].map(([v, label, n], i) => `
      <label class="ltm-seg-item"><input type="radio" name="ltm-power" value="${v}"${i === 0 ? " checked" : ""}><span>${esc(label)} <b data-power-n="${v}">${n}</b></span></label>`).join("");
  const woodPick = pickHtml("data-wood-fuel", "Also show houses that list wood as a fuel, with no stove named (WOODN)").replace("WOODN", `<span data-wood-fuel-n>${counts.wood}</span>`);
  const stylePane = styleRows(null, colors).map(([label, body, id]) => row(label, body, { id })).join("");
  const prices = PRICE_CHOICES.map((p) => `<option value="${p}">Up to $${p >= 1e6 ? p / 1e6 + " million" : p / 1000 + "k"}</option>`).join("");
  const notes = (page.notes || []).map((n) => `<li>${esc(n)}</li>`).join("");
  const state0 = { houses: `All ${counts.all}`, currents: "Off", depth: "Off", nets: "Off", gather: "None yet", labels: "3 on", style: "Standard" };
  const tabs = MAP_TABS.map(([key, name], i) => `
          <button type="button" class="ltm-tab" data-tab="${key}" aria-expanded="${i === 0}" aria-controls="ltm-pane-${key}"><span class="ltm-tab-name">${esc(name)}</span><span class="ltm-tab-state" data-tab-state="${key}">${esc(state0[key])}</span></button>`).join("");

  const housesPane = [
    row(page.ringsLabel, `
                <div class="ltm-chips ltm-ring-chips">${chips}</div>
                <div class="ltm-quick">
                  <button type="button" class="btn-link" data-rings="1">1 mi only</button>
                  <button type="button" class="btn-link" data-rings="all">All</button>
                  <button type="button" class="btn-link" data-rings="none">Clear</button>
                </div>
                <p class="ltm-hint">${esc(page.ringsHint)}</p>`, { id: "ltm-rings-label" }),
    row("For sale or sold", `<div class="ltm-seg" role="radiogroup" aria-labelledby="ltm-market-label">${market}</div>
                <p class="ltm-hint">${esc(page.soldHint)}</p>`, { id: "ltm-market-label" }),
    row(page.powerLabel, `<div class="ltm-seg ltm-seg-quad" role="radiogroup" aria-labelledby="ltm-power-label">${seg}</div>
                <div class="ltm-picks" data-wood-fuel-row hidden>${woodPick}</div>
                <p class="ltm-hint">${esc(page.powerHint)}</p>`, { id: "ltm-power-label" }),
    row("Listing status", `<div class="ltm-picks">${pickHtml('data-status="active"', "For sale", true)}${pickHtml('data-status="offer"', "Under contract or pending", true)}${pickHtml('data-status="expired"', "Expired, unsold", true)}</div>`, { id: "ltm-status-label", attrs: "data-status-row" }),
    row("Price", `<label class="ltm-field"><span class="ltm-sr">Price</span><select data-price><option value="0">Any price</option>${prices}</select></label>`),
    row("Pins", `<div class="ltm-picks">${pickHtml("data-inside", "Only houses inside the rings I picked")}${pickHtml("data-hide-approx", "Hide approximate pins")}</div>`, { id: "ltm-pins-label" }),
    renderHomesRow(),
  ].join("");
  // Gathering spots (Brett, Dec 5, 2026): the tab and its drawer are in place; what it shows is still to be decided.
  const gatherPane = row("Gathering spots", `<p class="ltm-empty">None marked yet.</p>`, { id: "ltm-gather-label" });
  const labelsPane = [
    row("Names on the map", `<div class="ltm-picks">${pickHtml('data-layer="towns"', "Towns and populations", true)}${pickHtml('data-layer="water"', "Parts of the bay", true)}${pickHtml('data-layer="spots"', "Falls, park and your plan spots", true)}</div>`, { id: "ltm-names-label" }),
    row("Coordinates", `${switchHtml("data-coords", "Grid lines and a readout of the map's middle")}
                <p class="ltm-hint">Tap the map for the coordinates of any spot. A net spot's popup gives both ends of the net.</p>`, { id: "ltm-coords-label" }),
  ].join("");

  return `
    <section class="ltm" aria-labelledby="ltm-heading">
      <h2 id="ltm-heading" class="section-title">${esc(page.heading)}</h2>
      <p class="muted ltm-intro">${esc(page.intro)}</p>

      <div class="ltm-stage" data-stage>
        <div class="ltm-controls">
          <div class="ltm-tabs" role="group" aria-label="Map filters">${tabs}
          <button type="button" class="ltm-tab ltm-tab-key" data-key-toggle aria-pressed="true"><span class="ltm-tab-name">Key</span><span class="ltm-tab-state" data-key-state>Shown</span></button>
          </div>
${pane("houses", "House filters", housesPane, true)}
${pane("currents", "Tidal currents", renderCurrentsControls())}
${pane("depth", "Water depth", renderDepthControls())}
${pane("nets", "Net spots", renderNetSpotControls())}
${pane("gather", "Gathering spots", gatherPane)}
${pane("labels", "Labels and coordinates", labelsPane)}
${pane("style", "How the map looks", stylePane)}
        </div>

        <div class="ltm-legend" data-legend></div>

        <div class="ltm-mapwrap" data-mapwrap>
          <div class="ltm-map" data-map role="region" aria-label="Map of Cobscook Bay"></div>
          <p class="ltm-map-loading" data-loading>Loading the map…</p>
        </div>
        <button type="button" class="ltm-resize" data-resize aria-label="Resize the map: drag, or use the up and down arrow keys"><span aria-hidden="true"></span></button>
      </div>

      <p class="ltm-count" data-count aria-live="polite"></p>
      <p class="ltm-changes" data-changes hidden></p>

      <div class="ltm-list-head">
        <h3 class="sub-title">${esc(page.listHeading)}</h3>
        <label class="ltm-sort">Sort
          <select data-sort>
            <option value="shore">Closest to the bay</option>
            <option value="power">Off-grid solar first</option>
            <option value="dennysville">Closest to Dennysville</option>
            <option value="priceUp">Price, low to high</option>
            <option value="priceDown">Price, high to low</option>
            <option value="newest">Newest listings or sales</option>
          </select>
        </label>
      </div>
      <ol class="ltm-list" data-list></ol>

      <details class="ltm-notes">
        <summary>${esc(page.notesHeading)}</summary>
        <ul>${notes}</ul>
      </details>
    </section>
  `;
}

// The Every home row: a switch, then the two groups once it is on. js/map.js loads the dots the
// first time the switch is turned on.
export function renderHomesRow(words = HOMES) {
  const n = (v) => v.toLocaleString("en-US");
  const picks = Object.entries(words.groups).map(([id, label]) => pickHtml(`data-home-group="${id}"`, `${label} (${n(words[id])})`, true)).join("");
  return row(words.label, `${switchHtml("data-homes", `${esc(words.checkLabel)} (${n(words.total)})`)}
                <div class="ltm-picks" data-home-groups hidden>${picks}</div>
                <p class="ltm-hint" data-homes-status>${esc(words.hint)}</p>`, { id: "ltm-homes-label" });
}

// The Tidal currents rows. js/map.js loads the data the first time one is used.
export function renderCurrentsControls(words = CURRENTS) {
  const modes = words.modes.map(([v, label]) => `
      <label class="ltm-seg-item"><input type="radio" name="ltm-cur" value="${v}"${v === "off" ? " checked" : ""}><span>${esc(label)}</span></label>`).join("");
  return [
    row(words.label, `<div class="ltm-seg ltm-seg-3" role="radiogroup" aria-labelledby="ltm-cur-label">${modes}</div>
                <div class="ltm-tide" data-tide hidden>
                  <div class="ltm-tide-head">
                    <label for="ltm-tide-hour" class="ltm-tide-label">${esc(words.tideLabel)}</label>
                    <output for="ltm-tide-hour" class="ltm-tide-out" data-tide-out aria-live="polite"></output>
                  </div>
                  <div class="ltm-tide-row">
                    <button type="button" class="btn btn-quiet ltm-tide-btn" data-tide-step="-1" aria-label="An hour earlier">‹</button>
                    <input type="range" id="ltm-tide-hour" min="0" max="11" step="1" value="0" data-tide-hour>
                    <button type="button" class="btn btn-quiet ltm-tide-btn" data-tide-step="1" aria-label="An hour later">›</button>
                    <button type="button" class="btn btn-quiet ltm-tide-play" data-tide-play aria-pressed="false">Play</button>
                  </div>
                </div>
                <p class="ltm-hint" data-cur-status>${esc(words.hint)}</p>`, { id: "ltm-cur-label" }),
    row("Flats", switchHtml("data-flats", esc(words.flatsLabel))),
  ].join("");
}

// The Water depth rows. js/map.js loads data/depth.json the first time the switch is turned on.
export function renderDepthControls(words = DEPTH) {
  return [
    row(words.label, `${switchHtml("data-depth", esc(words.checkLabel))}
                <p class="ltm-hint" data-depth-status>${esc(words.hint)}</p>`, { id: "ltm-depth-label" }),
    row("Depths to show", `<div class="ltm-chips ltm-depth-chips" data-depth-bands role="group" aria-label="${esc(words.bandsLabel)}" hidden></div>
                <div class="ltm-quick" data-depth-quick hidden>
                  <button type="button" class="btn-link" data-depth-all="all">All</button>
                  <button type="button" class="btn-link" data-depth-all="none">Clear</button>
                </div>`, { attrs: "data-depth-row hidden" }),
  ].join("");
}

// The Net spots rows: a switch to show the lines, then picks by color and by spotted rating, and a
// switch for the spots where the net would show at low tide. js/map.js fills in the pills once the
// data loads.
export function renderNetSpotControls(words = NET_SPOTS) {
  return [
    row(words.label, `${switchHtml("data-nets", esc(words.checkLabel))}
                <p class="ltm-hint" data-nets-status>${esc(words.hint)}</p>`, { id: "ltm-nets-label" }),
    `
            <div class="ltm-nets-body" data-nets-body hidden>${[
      row(words.colorsLabel, `<div class="ltm-chips" data-net-colors role="group" aria-labelledby="ltm-nets-colors"></div>`, { id: "ltm-nets-colors" }),
      row(words.ratingsLabel, `<div class="ltm-chips" data-net-ratings role="group" aria-labelledby="ltm-nets-ratings"></div>
                <p class="ltm-hint">${esc(words.ratingsHint)}</p>`, { id: "ltm-nets-ratings" }),
      row("Low tide", `${switchHtml("data-net-dashed", "<span data-net-dashed-label></span>")}
                <p class="ltm-hint">${esc(words.dashedNote)} ${esc(words.method)}</p>`),
    ].join("")}
            </div>`,
  ].join("");
}

// Loads the scoped Leaflet styles and style.css from this folder the first time the plan opens.
function loadCss(href, key) {
  if (document.querySelector(`link[data-long-term="${key}"]`)) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(href, import.meta.url).href;
    link.dataset.longTerm = key;
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

let view = null;     // the live map, once it has been shown
let fishing = null;  // the live Aquatic life view, once it has been shown
let netting = null;  // the live Netting view, once it has been shown
let gathering = null; // the live Gathering view, once it has been shown
let salting = null;  // the live Salting calculator, once it has been shown
let diet = null;     // the live Diet calculator, once it has been shown
let household = null; // the Short Term tab's household, read-only (the Diet view's fill-in buttons)
let mapStarted = false;
let cleanup = [];

function readView() {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return VIEWS.some(([id]) => id === v) ? v : "map";
  } catch { return "map"; }
}
function saveView(v) {
  try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode */ }
}

// The bay outline and distance rings, fetched once for the map and the paper copy.
let geoJson = null;
function loadGeo() {
  if (!geoJson) {
    geoJson = fetch(new URL("./data/geo.json", import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`geo.json: ${r.status}`);
      return r.json();
    });
    geoJson.catch(() => { geoJson = null; });
  }
  return geoJson;
}

async function startMap(root) {
  mapStarted = true;
  try {
    const [L, { createMap }, geo] = await Promise.all([
      import("./vendor/leaflet/leaflet.esm.min.js"),
      import("./js/map.js"),
      loadGeo(),
    ]);
    if (!root.isConnected || !mapStarted) return;
    view = createMap(root.querySelector('[data-panel="map"]'), { L, geo });
  } catch (err) {
    console.error("Cobscook map failed to load:", err);
    const msg = root.querySelector("[data-loading]");
    if (msg) msg.textContent = "The map didn't load. Check your connection and reload the page.";
  }
}

async function showView(root, id, { focus = false } = {}) {
  for (const tab of root.querySelectorAll(".lt-view-tab")) {
    const on = tab.dataset.view === id;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  }
  for (const panel of root.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== id;
  saveView(id);
  if (id === "map" && !mapStarted) await startMap(root);
  // Aquatic life, Netting and Gathering share the targets, so each redraws from the saved state when
  // shown again.
  if (id === "fish") {
    if (fishing) fishing.refresh();
    else {
      const { createFishing } = await import("./js/fishing.js");
      if (root.isConnected) fishing = createFishing(root.querySelector('[data-panel="fish"]'));
    }
  }
  if (id === "net") {
    if (netting) netting.refresh();
    else {
      const { createFishing } = await import("./js/fishing.js");
      if (root.isConnected) netting = createFishing(root.querySelector('[data-panel="net"]'), { mode: "net" });
    }
  }
  if (id === "gather") {
    if (gathering) gathering.refresh();
    else {
      const { createFishing } = await import("./js/fishing.js");
      if (root.isConnected) gathering = createFishing(root.querySelector('[data-panel="gather"]'), { mode: "gather" });
    }
  }
  if (id === "salt" && !salting) {
    const { createSalting } = await import("./js/salting.js");
    if (root.isConnected) salting = createSalting(root.querySelector('[data-panel="salt"]'));
  }
  if (id === "diet" && !diet) {
    const { createDiet } = await import("./js/diet.js");
    if (root.isConnected) diet = createDiet(root.querySelector('[data-panel="diet"]'), household);
  }
}

export async function mount(root, context = {}) {
  view = null; fishing = null; netting = null; gathering = null; salting = null; diet = null; mapStarted = false;
  household = context.household || null;
  root.classList.remove("lt-has-print");
  await Promise.all([loadCss("./vendor/leaflet/leaflet.css", "leaflet"), loadCss("./style.css", "style")]);
  root.innerHTML = render(PAGE, context);

  const tablist = root.querySelector(".lt-views");
  const onClick = (e) => {
    const tab = e.target.closest(".lt-view-tab");
    if (tab) showView(root, tab.dataset.view);
  };
  const onKey = (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const ids = VIEWS.map(([id]) => id);
    const now = ids.indexOf(document.activeElement?.dataset.view);
    if (now < 0) return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : (now + (e.key === "ArrowRight" ? 1 : -1) + ids.length) % ids.length;
    showView(root, ids[next], { focus: true });
  };
  tablist.addEventListener("click", onClick);
  tablist.addEventListener("keydown", onKey);
  cleanup = [() => tablist.removeEventListener("click", onClick), () => tablist.removeEventListener("keydown", onKey)];

  const onPaper = (e) => {
    const print = e.target.closest("[data-lt-print]");
    const pdf = e.target.closest("[data-lt-pdf]");
    if (print) printReport(root, print);
    if (pdf) downloadPdf(root, pdf);
  };
  root.addEventListener("click", onPaper);
  cleanup.push(() => root.removeEventListener("click", onPaper));

  await showView(root, readView());
  // Have the printout ready for the browser's own Print (Ctrl+P) too.
  const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  later(() => { if (root.isConnected) buildPrint(root).catch(() => {}); });
}

// ---------- paper copy ----------

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const todayText = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// The README pages, as the site publishes them (shell/readme-pages.js, in index.html).
function readmePages() {
  try { return JSON.parse(document.getElementById("rmpages")?.textContent || "[]"); } catch { return []; }
}

// The currents data and the printed currents map, as a data: URL (pdfmake needs one). Optional:
// if they don't load, the report leaves the currents section out.
async function loadReportCurrents() {
  try {
    const [data, blob] = await Promise.all([
      fetch(new URL("./data/currents.json", import.meta.url)).then((r) => (r.ok ? r.json() : null)),
      fetch(new URL("./data/currents-print.png", import.meta.url)).then((r) => (r.ok ? r.blob() : null)),
    ]);
    const image = blob ? await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => resolve("");
      fr.readAsDataURL(blob);
    }) : "";
    return { currents: data, currentsImage: image };
  } catch {
    return { currents: null, currentsImage: "" };
  }
}

// The depth data and the printed depth map, the same way. Optional too.
async function loadReportDepth() {
  try {
    const [data, blob] = await Promise.all([
      fetch(new URL("./data/depth.json", import.meta.url)).then((r) => (r.ok ? r.json() : null)),
      fetch(new URL("./data/depth-print.png", import.meta.url)).then((r) => (r.ok ? r.blob() : null)),
    ]);
    const image = blob ? await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => resolve("");
      fr.readAsDataURL(blob);
    }) : "";
    return { depth: data, depthImage: image };
  } catch {
    return { depth: null, depthImage: "" };
  }
}

let report = null; // { day, blocks }
async function reportBlocks() {
  const day = todayIso();
  if (report?.day === day) return report.blocks;
  const [{ buildReport }, geo, cur, dep] = await Promise.all([import("./js/report.js"), loadGeo(), loadReportCurrents(), loadReportDepth()]);
  const blocks = buildReport({ geo, today: day, dateText: todayText(), readme: readmePages(), ...cur, ...dep });
  report = { day, blocks };
  return blocks;
}

async function buildPrint(root) {
  const box = root.querySelector(".lt-print");
  if (!box) return;
  const blocks = await reportBlocks();
  if (box.dataset.day === report.day) return;
  const { reportHtml } = await import("./js/report.js");
  box.innerHTML = reportHtml(blocks);
  box.dataset.day = report.day;
  root.classList.add("lt-has-print");
}

function busy(button, text) {
  const status = button.parentElement.querySelector(".pdf-status");
  const label = button.textContent;
  button.disabled = true;
  button.textContent = text;
  status.textContent = "";
  return {
    say: (msg) => { status.textContent = msg; },
    done: () => { button.disabled = false; button.textContent = label; },
  };
}

async function printReport(root, button) {
  const b = busy(button, "Getting it ready…");
  try {
    await buildPrint(root);
    b.done();
    window.print();
  } catch (err) {
    console.error(err);
    b.say("The report didn't load. Check your connection and try again.");
    b.done();
  }
}

let pdfLib = null;
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Couldn't load ${src}`));
    document.head.appendChild(s);
  });
}
async function loadPdfLib() {
  if (!pdfLib) {
    pdfLib = (async () => {
      // The Short Term tab may have loaded the same pdfmake already.
      if (!window.pdfMake?.createPdf) {
        await loadScript(new URL("./vendor/pdfmake/pdfmake.min.js", import.meta.url).href);
        await loadScript(new URL("./vendor/pdfmake/vfs_fonts.js", import.meta.url).href);
      }
      return window.pdfMake;
    })();
    pdfLib.catch(() => { pdfLib = null; });
  }
  return pdfLib;
}

async function downloadPdf(root, button) {
  const b = busy(button, "Making the PDF…");
  try {
    const [pdfMake, { reportPdf }, blocks] = await Promise.all([loadPdfLib(), import("./js/report-pdf.js"), reportBlocks()]);
    const doc = reportPdf(blocks, { date: todayText() });
    await pdfMake.createPdf(doc).download(`prep-long-term-${todayIso()}.pdf`);
    b.say("PDF downloaded.");
  } catch (err) {
    console.error(err);
    b.say("The PDF didn't download. Use Print the full report and choose Save as PDF instead.");
  } finally {
    b.done();
  }
}

export function unmount(root) {
  // Stops listeners, leaves full screen and removes the map. The frame empties #lt-root after this.
  for (const fn of cleanup) fn();
  cleanup = [];
  if (view) view.destroy();
  if (fishing) fishing.destroy();
  if (netting) netting.destroy();
  if (gathering) gathering.destroy();
  if (salting) salting.destroy();
  if (diet) diet.destroy();
  view = null; fishing = null; netting = null; gathering = null; salting = null; diet = null; household = null; mapStarted = false;
  root.classList.remove("lt-has-print");
}
