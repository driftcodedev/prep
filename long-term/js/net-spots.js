// Net spots on the map: where the net could go.
//
// data/net-spots.json (built by tools/build_net_spots.py) holds every spot with its color, the reasons
// for it, its spotted rating, the line to draw and where on that line the net goes. This file filters
// the spots, writes the popup, and draws them. The top half is pure and tested; createNetSpots() needs
// Leaflet and runs in the browser only.
//
// What is drawn for a spot:
//   thin line   bank to bank at high tide
//   thick part  the water at low tide (only where the net can stay hidden)
//   dot         the net; zoomed far in, a short dark bar shows its own 38 ft
// Tapping any of them opens the same popup, at the dot.

import { degText, degMinText } from "./coords.js";

export const NET_COLORS = [
  { id: "green", label: "Green: best", hex: "#178a3a", title: "Best for catching fish" },
  { id: "yellow", label: "Yellow: okay", hex: "#d99a00", title: "Okay for catching fish" },
  { id: "red", label: "Red: not the best", hex: "#cf3327", title: "Good, but not the best" },
  { id: "purple", label: "Purple: used before", hex: "#7a3fc0", title: "A place people have netted before" },
];
export const RATINGS = [1, 2, 3, 4, 5];
export const NET_BAR = "#10212b";
const HEX = Object.fromEntries(NET_COLORS.map((c) => [c.id, c.hex]));

const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

export function defaultNetState() {
  return { colors: new Set(NET_COLORS.map((c) => c.id)), ratings: new Set(RATINGS), dashed: false };
}

// A spot shows when its color and its spotted rating are both picked. A spot where the net would show
// at low tide needs the dashed box too. Past netting spots (purple) skip that box, and those with no
// rating skip the rating picks.
export function spotShows(spot, state) {
  if (!state.colors.has(spot.color)) return false;
  if (spot.spotted != null && !state.ratings.has(spot.spotted)) return false;
  if (spot.shows && spot.color !== "purple" && !state.dashed) return false;
  return true;
}

export function visibleSpots(spots, state) {
  return spots.filter((s) => spotShows(s, state));
}

// How many spots each pick would show, for the numbers on the chips.
export function netCounts(spots, state) {
  const colors = {}, ratings = {};
  for (const c of NET_COLORS) colors[c.id] = spots.filter((s) => s.color === c.id && spotShows(s, { ...state, colors: new Set([c.id]) })).length;
  for (const r of RATINGS) ratings[r] = spots.filter((s) => s.spotted === r && spotShows(s, { ...state, ratings: new Set([r]) })).length;
  const dashed = spots.filter((s) => s.shows && s.color !== "purple").length;
  return { colors, ratings, dashed };
}

export function netChipsHtml(spots, state) {
  const n = netCounts(spots, state);
  const colors = NET_COLORS.map((c) => `<button type="button" class="ltm-chip ltm-net-chip" data-net-color="${c.id}" aria-pressed="${state.colors.has(c.id)}" title="${esc(c.title)}" style="--c:${c.hex}"><span class="ltm-swatch" aria-hidden="true"></span>${esc(c.label)} <span class="ltm-net-n">(${n.colors[c.id]})</span></button>`).join("");
  const ratings = RATINGS.map((r) => `<button type="button" class="ltm-chip ltm-net-chip" data-net-rating="${r}" aria-pressed="${state.ratings.has(r)}" aria-label="Spotted rating ${r} of 5, ${n.ratings[r]} spots" style="--c:#334"><span class="ltm-swatch" aria-hidden="true"></span>${r} <span class="ltm-net-n">(${n.ratings[r]})</span></button>`).join("");
  return { colors, ratings, dashed: n.dashed };
}

const ft = (n) => `${Math.round(n).toLocaleString("en-US")} ft`;
const list = (items) => (items && items.length ? `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");
const row = (k, v) => (v === "" || v == null ? "" : `<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`);
const coord = (p) => `<span class="ltsp-deg">${esc(degText(p[0], p[1]))}</span><span class="ltsp-dm">${esc(degMinText(p[0], p[1]))}</span>`;

const SEEN_WORDS = { 1: "very likely to be seen", 2: "likely to be seen", 3: "could be seen", 4: "unlikely to be seen", 5: "least likely to be seen" };

// "0.04 mile (219 ft)", or just feet when it is very close.
export function shoreText(spot) {
  if (spot.shoreFt != null) return spot.shoreMi >= 0.01 ? `${spot.shoreMi} mile (${ft(spot.shoreFt)})` : ft(spot.shoreFt);
  if (spot.shoreMi == null) return "";
  return spot.shoreMi < 0.01 ? "at the shore" : `about ${spot.shoreMi} mile${spot.bankOpen ? ", by the bay's outline" : ""}`;
}

// The words under "Where the net goes": which end is the shore end, and the water over the net.
export function netLines(net) {
  const out = [];
  if (net.whole) out.push("The net and its wings reach from bank to bank here.");
  else if (net.bankFt != null) {
    const bank = net.bank && net.bank.startsWith("island") ? ` (an ${net.bank})` : "";
    out.push(`The shore end is ${ft(net.bankFt)} out from the high-tide bank to the ${net.side}${bank}${net.edgeFt != null && net.edgeFt > 0 ? `, and ${ft(net.edgeFt)} in from the edge of the water at low tide` : ""}.`);
    if (net.oneBank) out.push("The survey found no bank on the other side of the line, so this is the only bank it is measured from.");
  } else if (net.edgeFt != null) out.push(`The shore end is ${ft(net.edgeFt)} in from the edge of the water ${net.edgeIs === "survey" ? "the survey saw" : "at low tide"}, on the ${net.side} side. No high-tide bank was found within reach.`);
  if (net.byDepth === false) out.push("The laser read too little of the bed here to place the net by depth, so it is marked at the middle of the water.");
  else if (net.minFt != null) {
    if (net.maxFt <= 0) out.push(`The bed under the net is ${Math.abs(net.maxFt)} to ${Math.abs(net.minFt)} ft above the low-tide mark, so the net is dry at low tide.`);
    else out.push(`Water over the net's place at low tide: ${Math.max(0, net.minFt)} to ${net.maxFt} ft.`);
  }
  return out;
}

// The popup for one spot. `base` is the address of the data folder, for the saved air photos.
export function spotPopupHtml(spot, base = "") {
  const c = NET_COLORS.find((x) => x.id === spot.color) || NET_COLORS[2];
  const rank = spot.rank ? ` Number ${spot.rank} of ${spot.of} for catching fish${spot.rankHidden ? `, and ${spot.rankHidden} of the ${spot.ofHidden} that stay hidden` : ""}.` : "";
  const warn = (spot.warn || []).map((w) => `<p class="ltsp-warn">${esc(w)}</p>`).join("");
  const past = spot.kind === "past";
  const net = spot.net;
  const netBlock = past ? "" : net ? `
    <p class="ltsp-head">Where the net goes</p>
    <p class="ltsp-note">The dot on the map. Zoom in close to see the net's own 38 ft as a dark bar.</p>
    <table class="ltsp-facts ltsp-ends"><tbody>
      ${row("Shore end", coord(net.shore))}
      ${row("Outer end", coord(net.outer))}
    </tbody></table>
    ${list(netLines(net))}` : `
    <p class="ltsp-head">Where the net goes</p>
    <p class="ltsp-note">The laser has no depth reading on this line, so the net's place is not worked out.</p>`;
  const town = spot.town ? `${esc(spot.town)}, ${spot.townMi} miles${spot.village ? `<br><span class="ltsp-dm">${esc(spot.village)} village is nearer: ${spot.villageMi} miles</span>` : ""}` : "";
  const high = spot.widthFt
    ? (spot.bankOpen ? `about ${ft(spot.widthFt)} or more<br><span class="ltsp-dm">One side has no bank within reach, so the thin line (${ft(spot.lineFt)}) stops short there.</span>` : ft(spot.widthFt))
    : "";
  const facts = past ? [
    row("Width here", spot.widthFt ? ft(spot.widthFt) : ""),
    row("Nearest town", town),
  ].join("") : [
    row(spot.bankOpen ? "Width at high tide" : "Bank to bank at high tide (the thin line)", high),
    row(spot.shows ? "Water at low tide" : "Water at low tide (the thick line)", spot.lowFt ? ft(spot.lowFt) : spot.kind === "stream" ? "only the stream's own water" : "none: it dries"),
    row("Net's share at high tide", spot.netSharePct ? `${spot.netSharePct}% (the net reaches 38 ft)` : ""),
    row("Deepest at low tide", spot.depthLowFt == null ? "" : spot.depthLowFt > 0 ? `${spot.depthLowFt} ft` : spot.kind === "stream" ? "only the stream's own water" : "it dries"),
    row("Net stays hidden", esc(spot.hidden || "")),
    row("Strongest current", spot.knots == null ? (spot.kind === "bay" ? "not known: the tide model does not reach here" : "") : `about ${spot.knots < 0.1 ? "0" : spot.knots.toFixed(1)} knots (NOAA's model, average tide)`),
    row("From the shore", esc(shoreText(spot))),
    row("Nearest town", town),
    row("By boat", esc(spot.boat || "")),
    row("Ends of the line", spot.line ? `${esc(degText(...spot.line[0]))}<br>${esc(degText(...spot.line[1]))}` : ""),
    row("Also listed as", esc(spot.also || "")),
  ].join("");
  const seen = spot.spotted != null
    ? `<p class="ltsp-head">How likely to be seen: ${spot.spotted} of 5 (${SEEN_WORDS[spot.spotted]})</p>${list(spot.spottedWhy)}`
    : "";
  const sources = (spot.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("");
  const pastBlock = past ? `
    <p class="ltsp-head">What was done here</p>
    <table class="ltsp-facts"><tbody>
      ${row("Who", esc(spot.who))}${row("Net", esc(spot.gear))}${row("Season", esc(spot.season))}${row("Catch", esc(spot.catchText))}${row("Fish a day", esc(spot.fishDay))}${row("Calories a day", esc(spot.kcal))}${row("Note", esc(spot.notes))}
      ${row("Marked at", esc(degText(spot.lat, spot.lon)))}
    </tbody></table>
    <p class="ltsp-note">${esc(spot.whereNote || "")}</p>
    ${sources ? `<p class="ltsp-head">Sources</p><ul class="ltsp-src">${sources}</ul>` : ""}` : "";
  const src = spot.photo ? `${base}${spot.photo}` : spot.photoUrl;
  const photo = src ? `<figure class="ltsp-photo"><img src="${esc(src)}" alt="Air photo of the spot" loading="lazy" width="480" height="353"><figcaption>${esc(spot.photoNote || "Air photo from 2009 (State of Maine). The tide in it is not known.")}${spot.photo ? " Photo: State of Maine, 2009. Its yellow line is the water the survey saw, not the net." : ""}</figcaption></figure>` : "";
  return `<div class="ltsp">
    <p class="ltsp-kicker"><span class="ltsp-dot" style="--c:${c.hex}"></span>${esc(c.title)}.${esc(rank)}</p>
    <p class="ltsp-title">${esc(spot.name)}</p>
    ${warn}
    ${spot.what ? `<p class="ltsp-note">${esc(spot.what)}</p>` : ""}
    ${past ? "" : `<p class="ltsp-head">Why this color</p>${list(spot.why)}`}
    ${netBlock}
    ${facts ? `${past ? "" : '<p class="ltsp-head">The line on the map</p>'}<table class="ltsp-facts"><tbody>${facts}</tbody></table>` : ""}
    ${pastBlock}
    ${seen}
    ${photo}
  </div>`;
}

// The key for the lines, for the strip above the map.
export function netKeyHtml(state) {
  const colors = NET_COLORS.filter((c) => state.colors.has(c.id))
    .map((c) => `<span class="ltm-key-band"><span class="ltm-key-line" style="--c:${c.hex}"></span>${esc(c.label.replace(":", ",").toLowerCase())}</span>`).join("");
  return `<li class="ltm-key-cur ltm-key-nets"><span class="ltm-key-title">Net spots:</span>
      ${colors || '<span class="muted">no colors picked</span>'}
      <span class="ltm-key-band"><span class="ltm-key-line is-thin" style="--c:#555"></span>bank to bank at high tide</span>
      <span class="ltm-key-band"><span class="ltm-key-line" style="--c:#555"></span>water at low tide</span>
      <span class="ltm-key-band"><span class="ltm-key-netdot"></span>the net</span>
      ${state.dashed ? '<span class="ltm-key-band"><span class="ltm-key-line is-dashed" style="--c:#555"></span>net would show at low tide</span>' : ""}
    </li>`;
}

// ---------- browser ----------

export function createNetSpots(map, L, { data, base }) {
  const pane = map.getPane("ltmNets") || map.createPane("ltmNets");
  pane.style.zIndex = 440;
  let state = defaultNetState();
  let on = false;
  const group = L.layerGroup();
  const dots = [];
  const items = data.spots.map((spot) => {
    const hex = HEX[spot.color];
    const at = spot.at || [spot.lat, spot.lon];
    const layers = [];
    // One popup for the spot, at its dot, whatever part was tapped.
    const open = (e) => {
      if (e) L.DomEvent.stop(e);
      // From far out, close in on the spot first: the line is then long enough to see, and the map
      // has room to slide the popup into view.
      if (map.getZoom() < 13) map.setView(at, 13, { animate: false });
      // Keep the popup shorter than the map, so its top can't slide out of sight on a phone.
      // On a wide map the popup keeps clear of the buttons at the left and the layers button at the right.
      const wide = map.getSize().x >= 640;
      L.popup({ maxWidth: 330, maxHeight: Math.max(200, map.getSize().y - 90), className: "ltm-net-popup", autoPanPaddingTopLeft: [wide ? 116 : 10, 10], autoPanPaddingBottomRight: [wide ? 66 : 10, 10] })
        .setLatLng(at)
        .setContent(spotPopupHtml(spot, base))
        .openOn(map);
    };
    const quiet = { pane: "ltmNets", interactive: false };
    if (spot.line) {
      const dashed = spot.shows && spot.color !== "purple";
      layers.push(L.polyline(spot.line, { ...quiet, color: "#fff", weight: dashed ? 7 : 6, opacity: 0.85, lineCap: "round" }));
      layers.push(L.polyline(spot.line, { ...quiet, color: hex, weight: dashed ? 4 : 3, opacity: 1, dashArray: dashed ? "7 7" : null, lineCap: dashed ? "butt" : "round" }));
      if (spot.low && !dashed) {
        layers.push(L.polyline(spot.low, { ...quiet, color: "#fff", weight: 11, opacity: 0.85, lineCap: "round" }));
        layers.push(L.polyline(spot.low, { ...quiet, color: hex, weight: 7, opacity: 1, lineCap: "round" }));
      }
      if (spot.net) {
        const bar = [spot.net.shore, spot.net.outer];
        layers.push(L.polyline(bar, { ...quiet, color: "#fff", weight: 9, opacity: 0.95, lineCap: "butt" }));
        layers.push(L.polyline(bar, { ...quiet, color: NET_BAR, weight: 5, opacity: 1, lineCap: "butt" }));
      }
      // A wide, see-through line on top, so a tap near the line counts as a tap on it.
      layers.push(L.polyline(spot.line, { pane: "ltmNets", color: "#000", opacity: 0, weight: 28, bubblingMouseEvents: false }).on("click", open));
    }
    const dot = L.circleMarker(at, {
      pane: "ltmNets", radius: spot.line ? 6 : 8, color: "#fff", weight: 2, fillColor: hex, fillOpacity: spot.shows && spot.color !== "purple" ? 0.55 : 1, bubblingMouseEvents: false,
    }).on("click", open);
    dot.bindTooltip(spot.name, { direction: "top", offset: [0, -6] });
    layers.push(dot);
    if (spot.net) dots.push(dot);
    return { spot, layers };
  });

  // Zoomed far in, the dot shrinks so the net's own bar shows under it.
  const sizeDots = () => { const r = map.getZoom() >= 16.5 ? 3 : 6; for (const d of dots) d.setRadius(r); };
  map.on("zoomend", sizeDots);
  sizeDots();

  function draw() {
    group.clearLayers();
    if (!on) return 0;
    let n = 0;
    for (const it of items) {
      if (!spotShows(it.spot, state)) continue;
      n++;
      for (const l of it.layers) group.addLayer(l);
    }
    return n;
  }

  return {
    data,
    get on() { return on; },
    get state() { return state; },
    setOn(next) { on = next; next ? group.addTo(map) : map.removeLayer(group); return draw(); },
    setState(next) { state = next; return draw(); },
    shown() { return on ? visibleSpots(data.spots, state).length : 0; },
    destroy() { map.off("zoomend", sizeDots); map.removeLayer(group); group.clearLayers(); },
  };
}
