// Net spots on the map: where the net could go, drawn as lines.
//
// data/net-spots.json (built by tools/build_net_spots.py) holds every spot with its color, the reasons
// for it, and its spotted rating. This file filters them, writes the popup, and draws them on the map.
// The top half is pure and tested; createNetSpots() needs Leaflet and runs in the browser only.

export const NET_COLORS = [
  { id: "green", label: "Green: best", hex: "#178a3a", title: "Best for catching fish" },
  { id: "yellow", label: "Yellow: okay", hex: "#d99a00", title: "Okay for catching fish" },
  { id: "red", label: "Red: not the best", hex: "#cf3327", title: "Good, but not the best" },
  { id: "purple", label: "Purple: used before", hex: "#7a3fc0", title: "A place people have netted before" },
];
export const RATINGS = [1, 2, 3, 4, 5];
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
  const ratings = RATINGS.map((r) => `<button type="button" class="ltm-chip ltm-net-chip" data-net-rating="${r}" aria-pressed="${state.ratings.has(r)}" aria-label="Spotted rating ${r} of 5, ${n.ratings[r]} spots" style="--c:#334">${r} <span class="ltm-net-n">(${n.ratings[r]})</span></button>`).join("");
  return { colors, ratings, dashed: n.dashed };
}

const miles = (v) => (v == null ? "" : v < 0.01 ? "at the shore" : `${v} mile${v === 1 ? "" : "s"}`);
const list = (items) => (items && items.length ? `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");
const row = (k, v) => (v === "" || v == null ? "" : `<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`);

const SEEN_WORDS = { 1: "very likely to be seen", 2: "likely to be seen", 3: "could be seen", 4: "unlikely to be seen", 5: "least likely to be seen" };

// The popup for one spot. `base` is the address of the data folder, for the saved air photos.
export function spotPopupHtml(spot, base = "") {
  const c = NET_COLORS.find((x) => x.id === spot.color) || NET_COLORS[2];
  const rank = spot.rank ? ` Number ${spot.rank} of ${spot.of} for catching fish${spot.rankHidden ? `, and ${spot.rankHidden} of the ${spot.ofHidden} that stay hidden` : ""}.` : "";
  const warn = (spot.warn || []).map((w) => `<p class="ltn-warn">${esc(w)}</p>`).join("");
  const past = spot.kind === "past";
  const facts = [
    row(past ? "Width here" : "Width at high tide", spot.widthFt ? `${spot.widthFt.toLocaleString("en-US")} ft` : ""),
    row("Net's share of it", spot.netSharePct ? `${spot.netSharePct}% (the net reaches 38 ft)` : ""),
    row("Water at low tide", spot.lowWidthFt ? `${spot.lowWidthFt.toLocaleString("en-US")} ft wide` : ""),
    row("Deepest at low tide", spot.depthLowFt == null || past ? "" : spot.depthLowFt > 0 ? `${spot.depthLowFt} ft` : spot.kind === "stream" ? "only the stream's own water" : "it dries"),
    row("Net stays hidden", past || !spot.hidden ? "" : esc(spot.hidden)),
    row("From the shore", esc(miles(spot.shoreMi))),
    row("Nearest town", spot.town ? `${esc(spot.town)}${spot.townMi != null ? `, ${spot.townMi} miles` : ""}` : ""),
    row("By boat", esc(spot.boat || "")),
    row("Also listed as", esc(spot.also || "")),
  ].join("");
  const seen = spot.spotted != null
    ? `<p class="ltn-head">How likely to be seen: ${spot.spotted} of 5 (${SEEN_WORDS[spot.spotted]})</p>${list(spot.spottedWhy)}`
    : "";
  const sources = (spot.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("");
  const pastBlock = past ? `
    <p class="ltn-head">What was done here</p>
    <table class="ltn-facts"><tbody>
      ${row("Who", esc(spot.who))}${row("Net", esc(spot.gear))}${row("Season", esc(spot.season))}${row("Catch", esc(spot.catchText))}${row("Fish a day", esc(spot.fishDay))}${row("Calories a day", esc(spot.kcal))}${row("Note", esc(spot.notes))}
    </tbody></table>
    <p class="ltn-note">${esc(spot.whereNote || "")}</p>
    ${sources ? `<p class="ltn-head">Sources</p><ul class="ltn-src">${sources}</ul>` : ""}` : "";
  const src = spot.photo ? `${base}${spot.photo}` : spot.photoUrl;
  const photo = src ? `<figure class="ltn-photo"><img src="${esc(src)}" alt="Air photo of the spot" loading="lazy" width="480" height="353"><figcaption>${esc(spot.photoNote || "Air photo from 2009 (State of Maine). The tide in it is not known.")}${spot.photo ? " Photo: State of Maine, 2009; the yellow line is the spot." : ""}</figcaption></figure>` : "";
  return `<div class="ltn">
    <p class="ltn-kicker"><span class="ltn-dot" style="--c:${c.hex}"></span>${esc(c.title)}.${esc(rank)}</p>
    <p class="ltn-title">${esc(spot.name)}</p>
    ${warn}
    ${spot.what ? `<p class="ltn-note">${esc(spot.what)}</p>` : ""}
    ${past ? "" : `<p class="ltn-head">Why this color</p>${list(spot.why)}`}
    ${facts ? `<table class="ltn-facts"><tbody>${facts}</tbody></table>` : ""}
    ${pastBlock}
    ${seen}
    ${photo}
  </div>`;
}

// ---------- browser ----------

export function createNetSpots(map, L, { data, base }) {
  const pane = map.getPane("ltmNets") || map.createPane("ltmNets");
  pane.style.zIndex = 440;
  let state = defaultNetState();
  let on = false;
  const group = L.layerGroup();
  const items = data.spots.map((spot) => {
    const hex = HEX[spot.color];
    const layers = [];
    const open = (e) => {
      if (e) L.DomEvent.stop(e);
      // From far out, close in on the spot first: the line is then long enough to see, and the map
      // has room to slide the popup into view.
      const far = map.getZoom() < 13;
      if (far) map.setView([spot.lat, spot.lon], 13, { animate: false });
      // Keep the popup shorter than the map, so its top can't slide out of sight on a phone.
      L.popup({ maxWidth: 330, maxHeight: Math.max(200, map.getSize().y - 90), className: "ltm-net-popup", autoPanPaddingTopLeft: [50, 10], autoPanPaddingBottomRight: [10, 10] })
        .setLatLng(far || !e?.latlng ? [spot.lat, spot.lon] : e.latlng)
        .setContent(spotPopupHtml(spot, base))
        .openOn(map);
    };
    if (spot.line) {
      const dash = spot.shows ? "7 7" : null;
      layers.push(L.polyline(spot.line, { pane: "ltmNets", color: "#fff", weight: 9, opacity: 0.85, lineCap: "round", interactive: false }));
      layers.push(L.polyline(spot.line, { pane: "ltmNets", color: hex, weight: 5, opacity: 1, dashArray: dash, lineCap: dash ? "butt" : "round" }).on("click", open));
    }
    const dot = L.circleMarker([spot.lat, spot.lon], {
      pane: "ltmNets", radius: spot.line ? 6 : 8, color: "#fff", weight: 2, fillColor: hex, fillOpacity: spot.shows ? 0.55 : 1, bubblingMouseEvents: false,
    }).on("click", open);
    dot.bindTooltip(spot.name, { direction: "top", offset: [0, -6] });
    layers.push(dot);
    return { spot, layers };
  });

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
    destroy() { map.removeLayer(group); group.clearLayers(); },
  };
}
