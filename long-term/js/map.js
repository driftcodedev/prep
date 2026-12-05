// The live Cobscook Bay map: Leaflet, the filter tabs, the key, full screen, resizing and the list.
// Browser only; app.js loads it after the password is entered. Everything it adds to window or
// document is removed again by destroy().

import { HOUSES, HOUSES_CHECKED, HOUSES_CHANGES } from "../data/houses.js";
import { SOLD, SOLD_SINCE } from "../data/sold.js";
import {
  MAP_VIEW, DENNYSVILLE, RING_COLORS, DEFAULT_RINGS, TOWNS, WATER_NAMES, SPOTS, BASE_MAPS, PHOTO_TILES,
} from "../data/places.js";
import * as POWER from "../data/power.js";
import {
  esc, makeShoreDistance, milesBetween, ringOf, ringStyles, filterHouses, sortHouses, milesText, niceDate,
  changesText, nearestPlace, hasWoodStove, burnsWood, isSold,
} from "./geo.js";
import {
  loadStyle, saveStyle, setStyle, cleanStyle, isStandard, mixColors, pinBody, pinLook, markSvg, markOutlineSvg, swatchesHtml,
  MARK_PX, TEXT_SCALE,
} from "./style.js";
import { popupHtml, cardHtml } from "./popup.js";
import { createCurrents, tideLabel, CURRENT_BANDS, FLATS_COLOR } from "./currents.js";
import { createDepth, depthChipsHtml } from "./depth.js";
import { createRuler, RULER_UNITS } from "./ruler.js";
import { createNetSpots, netChipsHtml, netKeyHtml, defaultNetState } from "./net-spots.js";
import { createCoords, degText, degMinText } from "./coords.js";
import { CURRENTS, DEPTH, NET_SPOTS, HOMES } from "../data/plan.js";
import { createHomes, homesCountText } from "./homes.js";

const RULER_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="7.5" width="19" height="9" rx="1"/><path d="M7 7.5v4M12 7.5v5M17 7.5v4" stroke-width="1.6"/></g></svg>';

const HEIGHT_KEY = "prep-lt-map-height";

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function createMap(root, { L, geo }) {
  const $ = (sel) => root.querySelector(sel);
  const stage = $("[data-stage]");
  const wrap = $("[data-mapwrap]");
  const listEl = $("[data-list]");
  const countEl = $("[data-count]");
  const legendEl = $("[data-legend]");
  const today = localToday();
  const changesEl = $("[data-changes]");
  const changes = changesText(HOUSES_CHANGES);
  if (changesEl && changes) { changesEl.textContent = changes; changesEl.hidden = false; }
  const cleanups = [];
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };

  // ---------- distances for every house, once ----------
  const shoreMiles = makeShoreDistance(geo.bay);
  // For sale and sold together; the For sale or sold choice decides which show.
  const ALL = [...HOUSES, ...SOLD];
  const info = new Map(ALL.map((h) => {
    const shore = shoreMiles(h.lat, h.lon);
    return [h.id, { shore, ring: ringOf(shore), dennysville: milesBetween(h, DENNYSVILLE) }];
  }));

  const state = {
    picked: new Set(DEFAULT_RINGS),
    market: "sale",
    power: "all",
    woodFuel: false,
    statuses: new Set(["active", "offer", "expired"]),
    maxPrice: 0,
    insideRings: false,
    hideApprox: false,
    sort: "shore",
  };

  // ---------- how things look (the Style drawer; js/style.js) ----------
  const storage = (() => { try { return window.localStorage; } catch { return null; } })();
  let style = loadStyle(storage);
  let towns = null;            // the town labels' layer, made further down
  const listHeading = root.querySelector(".ltm-list-head .sub-title")?.textContent || "";
  // The depth bands in the colors now picked.
  const depthBands = () => (depth ? depth.data.bands.map((b, i) => ({ ...b, color: style.depth[i] || b.color })) : []);

  // ---------- map ----------
  let savedHeight = null;
  try { savedHeight = Number(localStorage.getItem(HEIGHT_KEY)) || null; } catch { /* storage blocked */ }
  if (savedHeight) wrap.style.height = `${Math.max(260, Math.min(savedHeight, window.innerHeight * 0.92))}px`;

  // The whole 10-mile area: the outside of the 10-mile ring.
  const wholeArea = L.geoJSON({ type: "FeatureCollection", features: geo.rings.map((r) => ({ type: "Feature", geometry: r.geometry })) }).getBounds();

  const map = L.map($("[data-map]"), {
    center: MAP_VIEW.center,
    zoom: MAP_VIEW.zoom,
    minZoom: MAP_VIEW.minZoom,
    maxZoom: MAP_VIEW.maxZoom,
    maxBounds: wholeArea.pad(0.08),
    maxBoundsViscosity: 1,
    zoomSnap: 0.5,
    worldCopyJump: false,
  });
  $("[data-loading]")?.remove();

  const bases = {};
  for (const b of BASE_MAPS) {
    bases[b.name] = L.tileLayer(b.url, { attribution: b.credit, maxZoom: b.maxZoom, subdomains: b.subdomains || "abc", detectRetina: false });
  }
  bases.Map.addTo(map);

  // Open on the whole 10-mile area, whatever the screen size, and don't let it zoom out past that.
  // The limit is worked out again whenever the map changes size (full screen, the resize handle).
  const showWholeArea = () => map.fitBounds(wholeArea, { padding: [8, 8] });
  const limitZoomOut = () => map.setMinZoom(map.getBoundsZoom(wholeArea, false, L.point(16, 16)));
  limitZoomOut();
  showWholeArea();
  map.on("resize", limitZoomOut);

  map.createPane("ltmRings").style.zIndex = 350;
  map.createPane("ltmBay").style.zIndex = 360;
  map.createPane("ltmLabels").style.zIndex = 450;
  map.getPane("ltmLabels").style.pointerEvents = "none";

  // Rings, drawn once and recolored when the picks change.
  const ringLayers = geo.rings.map((r) => L.geoJSON(r.geometry, { pane: "ltmRings", interactive: false }));

  function drawRings() {
    const { ringColors, legend } = ringStyles([...state.picked], mixColors(RING_COLORS, style.rings));
    ringLayers.forEach((layer, i) => {
      const c = ringColors[i];
      if (!c) { if (map.hasLayer(layer)) map.removeLayer(layer); return; }
      // Lighter while the currents or depths are shown, so their colors don't blend with the rings'.
      const quiet = (currents && currents.mode !== "off") || depth?.on;
      layer.setStyle({ color: c, weight: 0.6, opacity: quiet ? 0.45 : 0.7, fillColor: c, fillOpacity: quiet ? 0.12 : 0.32 });
      if (!map.hasLayer(layer)) layer.addTo(map);
    });
    ringKey = legend.length
      ? legend.map((l) => `<li><span class="ltm-key-swatch" style="background:${esc(l.color)}"></span>${l.from}–${l.to} mi</li>`).join("")
      : '<li class="muted">No distance rings picked</li>';
    renderLegend();
    const mixed = mixColors(RING_COLORS, style.rings);
    root.querySelectorAll("[data-ring]").forEach((b) => {
      b.setAttribute("aria-pressed", String(state.picked.has(Number(b.dataset.ring))));
      b.style.setProperty("--c", mixed[Number(b.dataset.ring) - 1]);
    });
  }

  let ringKey = "";
  function renderLegend() {
    const mode = currents?.mode || "off";
    const bands = mode === "off" ? "" : `
      <li class="ltm-key-cur"><span class="ltm-key-title">${mode === "peak" ? "Strongest current" : "Current now (arrows)"}, knots:</span>
        ${CURRENT_BANDS.map((b) => `<span class="ltm-key-band"><span class="ltm-key-swatch" style="background:${esc(mode === "peak" ? b.color : b.arrow)}"></span>${esc(b.label)}</span>`).join("")}
      </li>`;
    const flats = currents?.flats ? `<li><span class="ltm-key-swatch" style="background:${FLATS_COLOR}"></span>Dries at low tide</li>` : "";
    const shownBands = depth?.on ? depthBands().filter((_, i) => !depthHidden.has(i)) : [];
    const depthKey = depth?.on ? `
      <li class="ltm-key-cur ltm-key-depth"><span class="ltm-key-title">${esc(DEPTH.keyTitle)}</span>
        ${shownBands.length
          ? shownBands.map((b) => `<span class="ltm-key-band"><span class="ltm-key-swatch" style="background:${esc(b.color)}"></span>${esc(b.label)}</span>`).join("")
          : `<span class="muted">${esc(DEPTH.noBands)}</span>`}
        ${depth.trust ? `<span class="ltm-key-band"><span class="ltm-key-swatch ltm-key-hatch"></span>${esc(DEPTH.guessKey)}</span>` : ""}
      </li>` : "";
    legendEl.innerHTML = `
      <ul class="ltm-key" aria-label="Map key">
        ${ringKey}
        ${state.market !== "sold" ? `<li><span class="ltm-key-pin ltm-pin-k-sale">${pinBody(style.sale.icon)}</span>House for sale</li>` : ""}
        ${state.market !== "sale" ? `<li><span class="ltm-key-pin ltm-pin-k-sold">${pinBody(style.sold.icon)}</span>Sold house</li>` : ""}
        <li><span class="ltm-key-pin ltm-pin-k-${state.market === "sold" ? "sold" : "solar"}">${pinBody(style.solar.icon)}</span>Off-grid solar</li>
        <li><span class="ltm-key-pin ltm-pin-k-${state.market === "sold" ? "sold" : "sale"} is-approx">${pinBody(state.market === "sold" ? style.sold.icon : style.sale.icon)}</span>Approximate pin</li>
        ${homes?.on && homes.shown.has("home") ? `<li><span class="ltm-key-mark">${markSvg(style.home.icon, style.home.color, 11)}</span>${esc(HOMES.keyHome)}</li>` : ""}
        ${homes?.on && homes.shown.has("open") ? `<li><span class="ltm-key-mark">${markOutlineSvg(style.home.icon, style.home.color, 11)}</span>${esc(HOMES.keyOpen)}</li>` : ""}
        ${towns && map.hasLayer(towns) ? `<li><span class="ltm-key-mark">${markSvg(style.town.icon, style.town.color, 15)}</span>Town</li>` : ""}
        ${bands}${flats}${depthKey}${nets?.on ? netKeyHtml(netState) : ""}
      </ul>`;
  }

  // ---------- filter tabs ----------
  // One drawer open at a time; tapping the open tab shuts it. Each tab carries a short note of what
  // its layer is doing, so the state shows with every drawer shut.
  function openTab(key) {
    root.querySelectorAll("[data-tab]").forEach((t) => t.setAttribute("aria-expanded", String(t.dataset.tab === key)));
    root.querySelectorAll("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== key; });
  }
  // On a phone the drawers start shut, so the map is on the first screen; a tap on a tab opens one.
  const isNarrow = () => typeof window.matchMedia === "function" && window.matchMedia("(max-width: 43.99rem)").matches;
  if (isNarrow()) openTab(null);

  // A net spot's popup fills a phone's map, so the map's buttons step aside while it is open (style.css).
  map.on("popupopen", (e) => wrap.classList.toggle("has-net-popup", e.popup?.options?.className === "ltm-net-popup"));
  map.on("popupclose", () => wrap.classList.remove("has-net-popup"));
  function tabState(key, text, isOn) {
    const el = root.querySelector(`[data-tab-state="${key}"]`);
    if (el) el.textContent = text;
    if (isOn !== undefined) root.querySelector(`[data-tab="${key}"]`)?.classList.toggle("is-on", isOn);
  }
  const CUR_WORDS = { off: "Off", peak: "Strongest", hour: "By hour" };
  const paintCurrentsTab = () => {
    const mode = currents?.mode || "off";
    tabState("currents", mode === "off" && currents?.flats ? "Flats" : CUR_WORDS[mode], mode !== "off" || Boolean(currents?.flats));
  };
  const paintLabelsTab = () => {
    const n = root.querySelectorAll("[data-layer]:checked").length + (coords.on ? 1 : 0);
    tabState("labels", n ? `${n} on` : "Off");
  };

  // The bay itself, and the line where it ends.
  L.geoJSON(geo.bay, { pane: "ltmBay", interactive: false, style: { color: "#164659", weight: 1.2, fillColor: "#2f7fb5", fillOpacity: 0.18 } }).addTo(map);
  L.polyline(geo.mouth.map(([lon, lat]) => [lat, lon]), { pane: "ltmBay", color: "#164659", weight: 2, dashArray: "4 5", interactive: false }).addTo(map);

  // Labels.
  const fmt = (n) => n.toLocaleString("en-US");
  // A town's mark sits on its exact spot, with its name and population above it (Brett, Dec 5, 2026).
  // Villages get a small dot. The mark's icon, color and size come from the Style drawer.
  const townIcon = (t) => {
    const px = t.kind === "town" ? MARK_PX[style.town.size] : 8;
    const mark = t.kind === "town" ? markSvg(style.town.icon, style.town.color, px) : markSvg("dot", "#34413f", px);
    const pop = t.kind === "town" ? `<span class="ltm-town-pop">${t.pop ? `${fmt(t.pop)} people` : "724 in 6 townships"}</span>` : "";
    return L.divIcon({
      className: `ltm-label-town ltm-label-${t.kind}`, iconSize: null,
      html: `<div class="ltm-tl" style="--mark:${px}px"><span class="ltm-town-name">${esc(t.name)}</span>${pop}${mark}</div>`,
    });
  };
  const townMarkers = TOWNS.map((t) => [t, L.marker([t.lat, t.lon], { pane: "ltmLabels", interactive: false, keyboard: false, icon: townIcon(t) })]);
  towns = L.layerGroup(townMarkers.map(([, m]) => m));
  const water = L.layerGroup(WATER_NAMES.map((w) => L.marker([w.lat, w.lon], {
    pane: "ltmLabels", interactive: false, keyboard: false,
    icon: L.divIcon({ className: `ltm-label-water ltm-water-t${w.tier}${w.outside ? " is-outside" : ""}`, iconSize: null, html: `<div class="ltm-tl">${esc(w.name)}</div>` }),
  })));
  const spots = L.layerGroup(SPOTS.map((s) => L.marker([s.lat, s.lon], {
    title: s.name,
    icon: L.divIcon({ className: `ltm-spot ltm-spot-${s.kind}`, iconSize: [26, 26], iconAnchor: [13, 13], html: `<span aria-hidden="true">${s.kind === "danger" ? "!" : s.kind === "park" ? "▲" : "★"}</span>` }),
  }).bindPopup(`<strong>${esc(s.name)}</strong><br>${esc(s.note)}`, { className: "ltm-popup" })));
  towns.addTo(map); water.addTo(map); spots.addTo(map);
  const overlays = { "Towns": towns, "Parts of the bay": water, "Spots": spots };

  // Bay names get crowded when zoomed out: show the small ones only when zoomed in.
  const zoomClasses = () => {
    const z = map.getZoom();
    for (const level of [11, 12, 13]) wrap.classList.toggle(`ltm-z${level}`, z >= level);
  };
  map.on("zoomend", zoomClasses);
  zoomClasses();

  // ---------- houses ----------
  const pins = L.layerGroup().addTo(map);
  const markers = new Map();
  const ctx = { tileUrl: PHOTO_TILES, today, power: POWER };
  // One pin for each house, for sale or sold. Its shape and size come from the Style drawer; its
  // color from the CSS variable for its kind (--pin-sale, --pin-solar, --pin-sold in style.css).
  const houseIcon = (h) => {
    const look = pinLook(h, style);
    const cls = ["ltm-pin", `ltm-pin-k-${look.kind}`, `ltm-pin-${h.status}`, h.approx ? "is-approx" : ""].join(" ");
    return L.divIcon({ className: cls, iconSize: [look.px, look.px], iconAnchor: [look.px / 2, look.px / 2], popupAnchor: [0, -look.px / 2], html: pinBody(look.icon) });
  };
  for (const h of ALL) {
    const m = L.marker([h.lat, h.lon], {
      title: `${h.address}, ${h.town}`,
      alt: `${h.address}, ${h.town}`,
      riseOnHover: true,
      zIndexOffset: h.power === "offgrid-solar" ? 1000 : isSold(h) ? -200 : 0,
      icon: houseIcon(h),
    });
    m.bindPopup(() => popupHtml(h, info.get(h.id), ctx), { className: "ltm-popup", maxWidth: 300, minWidth: 260, autoPanPadding: [12, 12] });
    markers.set(h.id, m);
  }

  // Tap anywhere else: how far is this spot?
  map.on("click", (e) => {
    const { lat, lng } = e.latlng;
    const shore = shoreMiles(lat, lng);
    const ring = ringOf(shore);
    const where = shore === 0 ? "This spot is on the water of Cobscook Bay."
      : shore < 0.05 ? "This spot is at the edge of the bay."
      : `This spot is ${milesText(shore)} from the bay${ring <= 10 ? ` (the ${ring - 1}–${ring} mi ring)` : ", past the 10-mile ring"}.`;
    const tide = currents ? currents.describe(lat, lng) : [];
    // The nearest town first, then Dennysville (the plan's home town) when that is a different place.
    const mi = (m) => `${m.toFixed(1)} mi`;
    const near = nearestPlace(lat, lng, TOWNS.filter((t) => t.kind === "town"));
    const towns = [`Nearest town: ${near.place.name}, ${mi(near.miles)}.`];
    if (near.place.name !== "Dennysville") towns.push(`Dennysville: ${mi(milesBetween({ lat, lon: lng }, DENNYSVILLE))}.`);
    const html = (depthText) => `<p class="ltm-measure">${esc(where)}<br>${towns.map(esc).join("<br>")}</p>${depthText}${tide.length ? `<p class="ltm-measure ltm-measure-cur">${tide.map(esc).join("<br>")}</p>` : ""}<p class="ltm-measure ltm-measure-coords">${esc(degText(lat, lng))}<br>${esc(degMinText(lat, lng))}</p>`;
    const depthP = (lines) => (lines.length ? `<p class="ltm-measure ltm-measure-depth">${lines.map(esc).join("<br>")}</p>` : "");
    const popup = L.popup({ className: "ltm-popup" })
      .setLatLng(e.latlng)
      .setContent(html(depth?.on ? depthP([DEPTH.loading]) : ""))
      .openOn(map);
    // The depth comes from a small tile, so it fills in a moment later.
    if (depth?.on) {
      depth.describe(lat, lng).then((lines) => { if (map.hasLayer(popup)) popup.setContent(html(depthP(lines))); });
    }
  });

  const MARKET_WORDS = { sale: ["houses for sale", `checked ${niceDate(HOUSES_CHECKED)}`], sold: ["sold houses", `sold since ${niceDate(SOLD_SINCE)}`], both: ["houses, for sale and sold", `checked ${niceDate(HOUSES_CHECKED)}`] };
  function applyFilters() {
    const f = { ...state, picked: [...state.picked] };
    const pool = filterHouses(ALL, { market: state.market }, info);
    const shown = filterHouses(ALL, f, info);
    const ids = new Set(shown.map((h) => h.id));
    for (const [id, m] of markers) {
      if (ids.has(id)) { if (!pins.hasLayer(m)) pins.addLayer(m); }
      else if (pins.hasLayer(m)) pins.removeLayer(m);
    }
    const [what, when] = MARKET_WORDS[state.market];
    countEl.textContent = shown.length === pool.length
      ? `Showing all ${pool.length} ${what} (${when}).`
      : `Showing ${shown.length} of ${pool.length} ${what}.`;
    // The Houses tab also says when every home is marked.
    tabState("houses", `${shown.length === pool.length ? `All ${pool.length}${state.market === "sold" ? " sold" : ""}` : `${shown.length} of ${pool.length}`}${homes?.on ? " + homes" : ""}`);
    // The counts on the Houses to show choices follow the For sale or sold pick.
    const n = { all: pool.length, solar: pool.filter((h) => h.power === "offgrid-solar").length, panels: pool.filter((h) => h.power === "solar").length, stove: pool.filter(hasWoodStove).length };
    for (const [k, v] of Object.entries(n)) { const el = root.querySelector(`[data-power-n="${k}"]`); if (el) el.textContent = v; }
    const woodN = root.querySelector("[data-wood-fuel-n]");
    if (woodN) woodN.textContent = pool.filter((h) => burnsWood(h) && !hasWoodStove(h)).length;
    const woodRow = root.querySelector("[data-wood-fuel-row]");
    if (woodRow) woodRow.hidden = state.power !== "stove";
    const statusRow = root.querySelector("[data-status-row]");
    if (statusRow) statusRow.hidden = state.market === "sold";
    const heading = root.querySelector(".ltm-list-head .sub-title");
    if (heading) heading.textContent = state.market === "sold" ? "Sold houses" : state.market === "both" ? "Houses for sale and sold" : listHeading;
    const sorted = sortHouses(shown, state.sort, info);
    listEl.innerHTML = sorted.length
      ? sorted.map((h) => cardHtml(h, info.get(h.id), today)).join("")
      : '<li class="ltm-empty muted">No houses match these filters.</li>';
  }

  function showHouse(id) {
    const h = ALL.find((x) => x.id === id);
    const m = markers.get(id);
    if (!h || !m) return;
    if (!pins.hasLayer(m)) pins.addLayer(m);
    if (!stage.classList.contains("is-full")) stage.scrollIntoView({ behavior: "smooth", block: "start" });
    map.setView([h.lat, h.lon], Math.max(map.getZoom(), 14));
    setTimeout(() => m.openPopup(), 250);
  }

  // ---------- controls ----------
  on(root, "click", (e) => {
    const tab = e.target.closest("[data-tab]");
    if (tab) { openTab(tab.getAttribute("aria-expanded") === "true" ? null : tab.dataset.tab); return; }
    const keyBtn = e.target.closest("[data-key-toggle]");
    if (keyBtn) {
      const show = legendEl.hidden;
      legendEl.hidden = !show;
      keyBtn.setAttribute("aria-pressed", String(show));
      const note = root.querySelector("[data-key-state]");
      if (note) note.textContent = show ? "Shown" : "Hidden";
      return;
    }
    const netChip = e.target.closest("[data-net-color], [data-net-rating]");
    if (netChip && nets) {
      const isColor = netChip.dataset.netColor !== undefined;
      const key = isColor ? netChip.dataset.netColor : Number(netChip.dataset.netRating);
      const set = new Set(isColor ? netState.colors : netState.ratings);
      set.has(key) ? set.delete(key) : set.add(key);
      netState = { ...netState, [isColor ? "colors" : "ratings"]: set };
      drawNets();
      root.querySelector(isColor ? `[data-net-color="${key}"]` : `[data-net-rating="${key}"]`)?.focus();
      return;
    }
    const chip = e.target.closest("[data-ring]");
    if (chip) {
      const m = Number(chip.dataset.ring);
      state.picked.has(m) ? state.picked.delete(m) : state.picked.add(m);
      drawRings(); applyFilters();
      return;
    }
    const quick = e.target.closest("[data-rings]");
    if (quick) {
      const v = quick.dataset.rings;
      state.picked = new Set(v === "all" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : v === "none" ? [] : [Number(v)]);
      drawRings(); applyFilters();
      return;
    }
    const show = e.target.closest("[data-show]");
    if (show) { showHouse(show.dataset.show); return; }
    const band = e.target.closest("[data-depth-band]");
    if (band && depth) {
      const i = Number(band.dataset.depthBand);
      depthHidden.has(i) ? depthHidden.delete(i) : depthHidden.add(i);
      drawDepthBands();
      root.querySelector(`[data-depth-band="${i}"]`)?.focus();
      return;
    }
    const allBands = e.target.closest("[data-depth-all]");
    if (allBands && depth) {
      depthHidden.clear();
      if (allBands.dataset.depthAll === "none") depth.data.bands.forEach((_, i) => depthHidden.add(i));
      drawDepthBands();
      return;
    }
    const step = e.target.closest("[data-tide-step]");
    if (step) { stopPlay(); setTideStep((tideStep + Number(step.dataset.tideStep) + 12) % 12); return; }
    if (e.target.closest("[data-tide-play]")) togglePlay();
  });

  // ---------- tidal currents and flats ----------
  // The data (about 250 KB) and pictures load the first time either control is used.
  let currents = null;
  let currentsLoading = null;
  let destroyed = false;
  let tideStep = 0;
  let playTimer = null;
  const curStatus = $("[data-cur-status]");
  const tideBox = $("[data-tide]");
  const tideRange = $("[data-tide-hour]");
  const tideOut = $("[data-tide-out]");
  const playBtn = $("[data-tide-play]");

  function loadCurrents() {
    if (currents) return Promise.resolve(currents);
    if (!currentsLoading) {
      if (curStatus) curStatus.textContent = CURRENTS.loading;
      currentsLoading = fetch(new URL("../data/currents.json", import.meta.url))
        .then((r) => { if (!r.ok) throw new Error(`currents.json: ${r.status}`); return r.json(); })
        .then((data) => {
          if (destroyed) return null;
          currents = createCurrents(map, L, {
            data,
            peakUrl: new URL("../data/currents-peak.png", import.meta.url).href,
            flatsUrl: new URL("../data/currents-flats.png", import.meta.url).href,
          });
          if (curStatus) curStatus.textContent = CURRENTS.hint;
          return currents;
        })
        .catch((err) => {
          console.error("Currents failed to load:", err);
          currentsLoading = null;
          if (curStatus) curStatus.textContent = CURRENTS.failed;
          return null;
        });
    }
    return currentsLoading;
  }

  async function setCurrentsMode(mode) {
    if (mode !== "hour") stopPlay();
    if (tideBox) tideBox.hidden = mode !== "hour";
    if (mode === "off" && !currents) return;
    const c = await loadCurrents();
    if (!c) return;
    c.setMode(mode);
    if (mode === "hour") setTideStep(tideStep);
    drawRings();
    paintCurrentsTab();
  }

  function setTideStep(k) {
    tideStep = k;
    if (tideRange) tideRange.value = String(k);
    if (!currents) return;
    const p = currents.order[k];
    currents.setPattern(p);
    if (tideOut) tideOut.textContent = `${tideLabel(p, currents.data)} at Eastport`;
  }

  function stopPlay() {
    if (playTimer) clearInterval(playTimer);
    playTimer = null;
    if (playBtn) { playBtn.textContent = "Play"; playBtn.setAttribute("aria-pressed", "false"); }
  }
  function togglePlay() {
    if (playTimer) { stopPlay(); return; }
    playTimer = setInterval(() => setTideStep((tideStep + 1) % 12), 1100);
    if (playBtn) { playBtn.textContent = "Pause"; playBtn.setAttribute("aria-pressed", "true"); }
  }

  // ---------- water depth ----------
  // depth.json (the list of tiles, about 20 KB) loads the first time the switch is turned on. Each depth
  // band has a toggle; the turned-off bands are kept here.
  let depth = null;
  let depthLoading = null;
  const depthHidden = new Set();
  const depthStatus = $("[data-depth-status]");
  const depthChips = $("[data-depth-bands]");
  const depthQuick = $("[data-depth-quick]");
  const depthRow = $("[data-depth-row]");

  function drawDepthBands() {
    if (!depth) return;
    depth.setHidden(depthHidden);
    // The Style drawer gets a swatch for each band once the bands are known.
    const sw = root.querySelector("[data-style-depth]");
    if (sw && !sw.children.length) {
      sw.innerHTML = swatchesHtml("depth", depth.data.bands.map((b) => b.color), style.depth, depth.data.bands.map((b) => b.short));
      const hint = root.querySelector("[data-style-depth-hint]");
      if (hint) hint.hidden = true;
      depth.setColors(style.depth);
    }
    if (depthChips) {
      depthChips.innerHTML = depthChipsHtml(depthBands(), depthHidden);
      depthChips.hidden = !depth.on;
    }
    if (depthQuick) depthQuick.hidden = !depth.on;
    if (depthRow) depthRow.hidden = !depth.on;
    tabState("depth", depth.on ? "On" : "Off", depth.on);
    renderLegend();
  }

  function loadDepth() {
    if (depth) return Promise.resolve(depth);
    if (!depthLoading) {
      if (depthStatus) depthStatus.textContent = DEPTH.loading;
      // depth-trust.json says where the depths are measured and where they are a guess. The depths
      // still show if it fails to load; they just have no hatch.
      const trustFile = fetch(new URL("../data/depth-trust.json", import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      depthLoading = fetch(new URL("../data/depth.json", import.meta.url))
        .then((r) => { if (!r.ok) throw new Error(`depth.json: ${r.status}`); return r.json(); })
        .then(async (data) => {
          const trust = await trustFile;
          if (destroyed) return null;
          depth = createDepth(map, L, { data, base: new URL("../data/depth", import.meta.url).href, trust });
          if (depthStatus) depthStatus.textContent = DEPTH.hint;
          return depth;
        })
        .catch((err) => {
          console.error("Depths failed to load:", err);
          depthLoading = null;
          if (depthStatus) depthStatus.textContent = DEPTH.failed;
          return null;
        });
    }
    return depthLoading;
  }

  async function setDepth(on) {
    if (!on && !depth) return;
    const d = await loadDepth();
    if (!d) return;
    d.setOn(on);
    drawDepthBands();
    drawRings();
  }

  // ---------- every home ----------
  // homes.json (about 58 KB: a dot for every addressed home) loads the first time the switch is
  // turned on. The two groups, listed as a home and kind not listed, each have a pick.
  let homes = null;
  let homesLoading = null;
  const homesStatus = $("[data-homes-status]");
  const homeGroupsRow = $("[data-home-groups]");

  function paintHomes() {
    if (homeGroupsRow) homeGroupsRow.hidden = !homes?.on;
    if (homesStatus && homes) homesStatus.textContent = homes.on ? `${homesCountText(homes.groups, homes.shown)}. ${HOMES.hint}` : HOMES.hint;
    renderLegend();
    applyFilters();
  }

  function loadHomes() {
    if (homes) return Promise.resolve(homes);
    if (!homesLoading) {
      if (homesStatus) homesStatus.textContent = HOMES.loading;
      homesLoading = fetch(new URL("../data/homes.json", import.meta.url))
        .then((r) => { if (!r.ok) throw new Error(`homes.json: ${r.status}`); return r.json(); })
        .then((data) => {
          if (destroyed) return null;
          homes = createHomes(map, L, { data, look: style.home });
          return homes;
        })
        .catch((err) => {
          console.error("Homes failed to load:", err);
          homesLoading = null;
          if (homesStatus) homesStatus.textContent = HOMES.failed;
          const box = $("[data-homes]");
          if (box) box.checked = false;
          return null;
        });
    }
    return homesLoading;
  }

  async function setHomes(on) {
    if (!on && !homes) return;
    const h = await loadHomes();
    if (!h) return;
    h.setOn(on);
    paintHomes();
  }

  // ---------- net spots ----------
  // net-spots.json (about 340 KB) loads the first time the switch is turned on.
  let nets = null;
  let netsLoading = null;
  let netState = defaultNetState();
  const netsStatus = $("[data-nets-status]");
  const netsBody = $("[data-nets-body]");

  function drawNets() {
    if (!nets) return;
    const shown = nets.setState(netState);
    const chips = netChipsHtml(nets.data.spots, netState);
    const colorsEl = $("[data-net-colors]"), ratingsEl = $("[data-net-ratings]"), dashedEl = $("[data-net-dashed-label]");
    if (colorsEl) colorsEl.innerHTML = chips.colors;
    if (ratingsEl) ratingsEl.innerHTML = chips.ratings;
    if (dashedEl) dashedEl.textContent = NET_SPOTS.dashedLabel(chips.dashed);
    if (netsBody) netsBody.hidden = !nets.on;
    if (netsStatus) netsStatus.textContent = nets.on ? NET_SPOTS.shown(shown, nets.data.spots.length) : NET_SPOTS.hint;
    tabState("nets", nets.on ? `${shown} showing` : "Off", nets.on);
    renderLegend();
  }

  function loadNets() {
    if (nets) return Promise.resolve(nets);
    if (!netsLoading) {
      if (netsStatus) netsStatus.textContent = NET_SPOTS.loading;
      netsLoading = fetch(new URL("../data/net-spots.json", import.meta.url))
        .then((r) => { if (!r.ok) throw new Error(`net-spots.json: ${r.status}`); return r.json(); })
        .then((data) => {
          if (destroyed) return null;
          nets = createNetSpots(map, L, { data, base: new URL("../data/", import.meta.url).href });
          return nets;
        })
        .catch((err) => {
          console.error("Net spots failed to load:", err);
          netsLoading = null;
          if (netsStatus) netsStatus.textContent = NET_SPOTS.failed;
          const box = $("[data-nets]");
          if (box) box.checked = false;
          return null;
        });
    }
    return netsLoading;
  }

  async function setNets(on) {
    if (!on && !nets) return;
    const first = !nets;
    const n = await loadNets();
    if (!n) return;
    n.setOn(on);
    drawNets();
    // The first time, close in on the bay so the lines are big enough to see and tap.
    if (on && first) map.fitBounds(L.latLngBounds(n.data.spots.map((s) => [s.lat, s.lon])), { padding: [16, 16] });
  }

  async function setFlats(on) {
    if (!on && !currents) return;
    const c = await loadCurrents();
    if (!c) return;
    c.setFlats(on);
    renderLegend();
    paintCurrentsTab();
  }

  on(root, "change", (e) => {
    const t = e.target;
    if (t.dataset.style) { changeStyle(t.dataset.style, t.value); return; }
    if (t.name === "ltm-power") state.power = t.value;
    else if (t.name === "ltm-market") { state.market = t.value; renderLegend(); }
    else if (t.matches("[data-wood-fuel]")) state.woodFuel = t.checked;
    else if (t.dataset.status) t.checked ? state.statuses.add(t.dataset.status) : state.statuses.delete(t.dataset.status);
    else if (t.matches("[data-price]")) state.maxPrice = Number(t.value);
    else if (t.matches("[data-inside]")) state.insideRings = t.checked;
    else if (t.matches("[data-hide-approx]")) state.hideApprox = t.checked;
    else if (t.matches("[data-sort]")) state.sort = t.value;
    else if (t.name === "ltm-cur") { setCurrentsMode(t.value); return; }
    else if (t.matches("[data-tide-hour]")) { setTideStep(Number(t.value)); return; }
    else if (t.matches("[data-flats]")) { setFlats(t.checked); return; }
    else if (t.matches("[data-depth]")) { setDepth(t.checked); return; }
    else if (t.matches("[data-nets]")) { setNets(t.checked); return; }
    else if (t.matches("[data-homes]")) { setHomes(t.checked); return; }
    else if (t.dataset.homeGroup) {
      if (homes) { homes.setShown([...root.querySelectorAll("[data-home-group]:checked")].map((b) => b.dataset.homeGroup)); paintHomes(); }
      return;
    }
    else if (t.matches("[data-net-dashed]")) { netState = { ...netState, dashed: t.checked }; drawNets(); return; }
    else if (t.matches("[data-coords]")) { coords.setOn(t.checked); paintLabelsTab(); return; }
    else if (t.dataset.layer) {
      const layer = { towns, water, spots }[t.dataset.layer];
      t.checked ? layer.addTo(map) : map.removeLayer(layer);
      paintLabelsTab();
      renderLegend();
      return;
    } else return;
    applyFilters();
  });

  on(root, "input", (e) => {
    if (e.target.matches("[data-tide-hour]")) { stopPlay(); setTideStep(Number(e.target.value)); }
  });

  // Keep the label checkboxes in step with the map's own layer menu.
  const syncLayerBoxes = () => {
    for (const [key, layer] of Object.entries({ towns, water, spots })) {
      const box = root.querySelector(`[data-layer="${key}"]`);
      if (box) box.checked = map.hasLayer(layer);
    }
    paintLabelsTab();
  };
  map.on("overlayadd overlayremove", syncLayerBoxes);

  L.control.layers(bases, overlays, { collapsed: true, position: "topright" }).addTo(map);
  L.control.scale({ imperial: true, metric: false, position: "bottomleft" }).addTo(map);

  // Coordinates: a grid, a cross at the middle and a readout. Off until its switch is turned on.
  const coords = createCoords(map, L);

  // The ruler for measuring distances. Built now, shown only when its button is pressed. While it is
  // out, three buttons beside the ruler button pick its units.
  const paintUnits = (unit) => root.querySelectorAll("[data-ruler-unit]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rulerUnit === unit)));
  const ruler = createRuler(map, L, { milesBetween, onUnit: paintUnits });
  function toggleRuler() {
    const nowOn = ruler.toggle();
    const btn = root.querySelector(".ltm-btn-ruler");
    if (btn) { btn.setAttribute("aria-pressed", String(nowOn)); btn.classList.toggle("is-on", nowOn); }
    const units = root.querySelector(".ltm-ruler-units");
    if (units) units.hidden = !nowOn;
  }

  // Full screen and ruler buttons, and under them a button that goes back to the opening view.
  const UNIT_WORDS = { ft: "Feet", yd: "Yards", mi: "Miles" };
  const Buttons = L.Control.extend({
    options: { position: "topleft" },
    onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar ltm-mapbtns");
      box.innerHTML = `
        <a href="#" role="button" class="ltm-btn-full" title="Full screen" aria-label="Full screen" aria-pressed="false"><span aria-hidden="true">⤢</span></a>
        <a href="#" role="button" class="ltm-btn-ruler" title="Measure distance" aria-label="Measure distance" aria-pressed="false">${RULER_ICON}</a>
        <div class="ltm-ruler-units" role="group" aria-label="Ruler units" hidden>
          ${RULER_UNITS.map((u) => `<button type="button" data-ruler-unit="${u}" aria-pressed="${u === ruler.unit}">${UNIT_WORDS[u]}</button>`).join("")}
        </div>`;
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.on(box.querySelector(".ltm-btn-full"), "click", (e) => { L.DomEvent.preventDefault(e); toggleFull(); });
      L.DomEvent.on(box.querySelector(".ltm-btn-ruler"), "click", (e) => { L.DomEvent.preventDefault(e); toggleRuler(); });
      box.querySelectorAll("[data-ruler-unit]").forEach((b) => L.DomEvent.on(b, "click", () => ruler.setUnit(b.dataset.rulerUnit)));
      return box;
    },
  });
  map.addControl(new Buttons());
  const Reset = L.Control.extend({
    options: { position: "topleft" },
    onAdd() {
      const box = L.DomUtil.create("div", "leaflet-bar ltm-resetbar");
      box.innerHTML = '<a href="#" role="button" class="ltm-btn-reset" title="Back to the whole 10-mile area">Reset zoom</a>';
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.on(box.firstChild, "click", (e) => { L.DomEvent.preventDefault(e); map.closePopup(); showWholeArea(); });
      return box;
    },
  });
  map.addControl(new Reset());

  // ---------- full screen ----------
  // The map and its filters fill the screen. Uses the browser's full screen where it exists (not on
  // iPhone), and a fixed overlay either way.
  let full = false;
  let oldOverflow = "";
  function setFull(next) {
    if (next === full) return;
    full = next;
    stage.classList.toggle("is-full", full);
    const btn = root.querySelector(".ltm-btn-full");
    if (btn) { btn.setAttribute("aria-pressed", String(full)); btn.title = full ? "Leave full screen" : "Full screen"; btn.setAttribute("aria-label", btn.title); }
    if (full) {
      if (isNarrow()) openTab(null);                 // on a phone, give the room to the map; the tabs stay
      oldOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      stage.requestFullscreen?.().catch(() => { /* fixed overlay still works */ });
    } else {
      document.body.style.overflow = oldOverflow;
      if (document.fullscreenElement === stage) document.exitFullscreen?.().catch(() => {});
    }
    setTimeout(() => map.invalidateSize(), 60);
  }
  function toggleFull() { setFull(!full); }
  on(document, "fullscreenchange", () => { if (!document.fullscreenElement && full) setFull(false); });
  on(document, "keydown", (e) => { if (e.key === "Escape" && full) setFull(false); });

  // ---------- resizing ----------
  const handle = $("[data-resize]");
  let drag = null;
  const setHeight = (px) => {
    const h = Math.round(Math.max(260, Math.min(px, window.innerHeight * 0.92)));
    wrap.style.height = `${h}px`;
    try { localStorage.setItem(HEIGHT_KEY, String(h)); } catch { /* storage blocked */ }
  };
  on(handle, "pointerdown", (e) => {
    drag = { y: e.clientY, h: wrap.getBoundingClientRect().height };
    handle.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  on(handle, "pointermove", (e) => { if (drag) setHeight(drag.h + e.clientY - drag.y); });
  const endDrag = () => { drag = null; };
  on(handle, "pointerup", endDrag);
  on(handle, "pointercancel", endDrag);
  on(handle, "keydown", (e) => {
    const step = e.shiftKey ? 120 : 40;
    if (e.key === "ArrowUp") { setHeight(wrap.getBoundingClientRect().height - step); e.preventDefault(); }
    if (e.key === "ArrowDown") { setHeight(wrap.getBoundingClientRect().height + step); e.preventDefault(); }
  });
  const ro = new ResizeObserver(() => map.invalidateSize());
  ro.observe(wrap);

  // ---------- the Style drawer ----------
  // Sizes and colors go to CSS variables on the stage, so the map, the key and the drawer's own
  // previews all follow; icons and pin sizes are redrawn.
  function applyStyle() {
    const set = (k, v) => stage.style.setProperty(k, v);
    set("--town-scale", TEXT_SCALE[style.townText]);
    set("--bay-scale", TEXT_SCALE[style.bayText]);
    set("--pin-sale", style.sale.color);
    set("--pin-solar", style.solar.color);
    set("--pin-sold", style.sold.color);
    set("--mark-town", style.town.color);
    for (const [t, m] of townMarkers) m.setIcon(townIcon(t));
    for (const h of ALL) markers.get(h.id).setIcon(houseIcon(h));
    if (depth) { depth.setColors(style.depth); drawDepthBands(); }
    if (homes) homes.setLook(style.home);
    drawRings();
    tabState("style", isStandard(style) ? "Standard" : "Changed");
  }
  // Put the drawer's controls in step with the style (after loading a kept style, or a reset).
  function syncStyleControls() {
    const get = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), style);
    const mixed = { rings: mixColors(RING_COLORS, style.rings), depth: depth ? depthBands().map((b) => b.color) : [] };
    root.querySelectorAll("[data-style]").forEach((el) => {
      const [a, b] = el.dataset.style.split(".");
      const value = a === "rings" || a === "depth" ? mixed[a][Number(b)] : get(el.dataset.style);
      if (el.type === "radio") el.checked = el.value === value;
      else if (value && el.value !== value && document.activeElement !== el) el.value = value;
    });
  }
  function changeStyle(path, value) {
    style = setStyle(style, path, value);
    saveStyle(storage, style);
    applyStyle();
  }
  // A color follows the picker while it is dragged.
  on(root, "input", (e) => { if (e.target.matches('input[type="color"][data-style]')) changeStyle(e.target.dataset.style, e.target.value); });
  on(root, "click", (e) => {
    if (!e.target.closest("[data-style-reset]")) return;
    style = cleanStyle(null);
    saveStyle(storage, style);
    applyStyle();
    syncStyleControls();
  });

  applyStyle();
  syncStyleControls();
  applyFilters();

  return {
    map,
    destroy() {
      destroyed = true;
      stopPlay();
      if (currents) currents.destroy();
      currents = null;
      if (depth) depth.destroy();
      depth = null;
      if (nets) nets.destroy();
      nets = null;
      if (homes) homes.destroy();
      homes = null;
      ruler.destroy();
      coords.destroy();
      setFull(false);
      ro.disconnect();
      for (const off of cleanups) off();
      map.off();
      map.remove();
    },
  };
}
