// A ruler for measuring distances on the map: drop it with the toolbar button, drag the middle to
// move it, drag either end to resize or turn it, and pick feet, yards or miles from the buttons that
// open beside the ruler button (tapping the label steps through them too). The unit math and label text are pure so the tests can check them; createRuler() is
// browser-only and js/map.js adds the toolbar button that turns it on and off.

const FT_PER_MILE = 5280;
const YD_PER_MILE = 1760;

export const RULER_UNITS = ["ft", "yd", "mi"];

export function nextRulerUnit(unit) {
  const i = RULER_UNITS.indexOf(unit);
  return RULER_UNITS[(i + 1) % RULER_UNITS.length];
}

// Miles -> a short label in the chosen unit: "5,280 ft", "1,760 yd", "0.42 mi".
export function rulerLabel(miles, unit) {
  if (!Number.isFinite(miles) || miles < 0) miles = 0;
  if (unit === "mi") return `${miles < 10 ? miles.toFixed(2) : miles.toFixed(1)} mi`;
  const per = unit === "ft" ? FT_PER_MILE : YD_PER_MILE;
  return `${Math.round(miles * per).toLocaleString("en-US")} ${unit}`;
}

// Browser only. Builds the ruler's markers and line once; setOn() adds or removes them.
export function createRuler(map, L, { milesBetween, unit = "ft", onUnit } = {}) {
  let curUnit = RULER_UNITS.includes(unit) ? unit : "ft";
  let shown = false;
  let a = null;
  let c = null;

  const endIcon = () => L.divIcon({ className: "ltm-ruler-end", iconSize: [18, 18], iconAnchor: [9, 9] });
  const group = L.layerGroup();
  const line = L.polyline([], { className: "ltm-ruler-line", interactive: false });
  const endA = L.marker([0, 0], { icon: endIcon(), draggable: true, keyboard: false, zIndexOffset: 1600, title: "Drag to move this end" });
  const endC = L.marker([0, 0], { icon: endIcon(), draggable: true, keyboard: false, zIndexOffset: 1600, title: "Drag to move this end" });
  const mid = L.marker([0, 0], {
    icon: L.divIcon({ className: "ltm-ruler-mid", iconSize: [28, 28], iconAnchor: [14, 14], html: '<span aria-hidden="true">✛</span>' }),
    draggable: true, keyboard: false, zIndexOffset: 1500, title: "Drag to move the whole ruler",
  });
  const label = L.marker([0, 0], {
    icon: L.divIcon({ className: "ltm-ruler-label-wrap", iconSize: null, html: '<button type="button" class="ltm-ruler-label" title="Tap to change units"></button>' }),
    keyboard: false, zIndexOffset: 1700,
  });

  const midpoint = (p, q) => L.latLng((p.lat + q.lat) / 2, (p.lng + q.lng) / 2);
  const miles = () => milesBetween({ lat: a.lat, lon: a.lng }, { lat: c.lat, lon: c.lng });

  function paintLabel() {
    const btn = label.getElement()?.querySelector(".ltm-ruler-label");
    if (btn) btn.textContent = rulerLabel(miles(), curUnit);
  }
  function refresh() {
    line.setLatLngs([a, c]);
    const m = midpoint(a, c);
    mid.setLatLng(m);
    label.setLatLng(m);
    paintLabel();
  }

  endA.on("drag", () => { a = endA.getLatLng(); refresh(); });
  endC.on("drag", () => { c = endC.getLatLng(); refresh(); });

  // Dragging the middle moves both ends together, keeping the ruler's length and bearing.
  let ref = null;
  mid.on("dragstart", () => { ref = { a: L.latLng(a.lat, a.lng), c: L.latLng(c.lat, c.lng), m: mid.getLatLng() }; });
  mid.on("drag", () => {
    const now = mid.getLatLng();
    const dLat = now.lat - ref.m.lat;
    const dLng = now.lng - ref.m.lng;
    a = L.latLng(ref.a.lat + dLat, ref.a.lng + dLng);
    c = L.latLng(ref.c.lat + dLat, ref.c.lng + dLng);
    endA.setLatLng(a); endC.setLatLng(c);
    line.setLatLngs([a, c]);
    label.setLatLng(now);
    paintLabel();
  });
  mid.on("dragend", () => { ref = null; refresh(); });

  // The unit can be set from the buttons beside the ruler button (js/map.js) or by tapping the label.
  function setUnit(next) {
    if (!RULER_UNITS.includes(next)) return;
    curUnit = next;
    paintLabel();
    onUnit?.(curUnit);
  }
  function cycle(e) {
    if (e) L.DomEvent.stop(e);
    setUnit(nextRulerUnit(curUnit));
  }
  label.on("add", () => {
    const btn = label.getElement()?.querySelector(".ltm-ruler-label");
    if (btn) { L.DomEvent.disableClickPropagation(btn); L.DomEvent.on(btn, "click", cycle); }
  });

  group.addLayer(line).addLayer(endA).addLayer(endC).addLayer(mid).addLayer(label);

  // Drop the ruler across the middle of whatever the map is showing now.
  function place() {
    const b = map.getBounds();
    const lat = (b.getNorth() + b.getSouth()) / 2;
    const w = b.getWest();
    const e = b.getEast();
    a = L.latLng(lat, w + (e - w) * 0.30);
    c = L.latLng(lat, w + (e - w) * 0.70);
    endA.setLatLng(a); endC.setLatLng(c);
    refresh();
  }

  return {
    get on() { return shown; },
    get unit() { return curUnit; },
    setOn(next) {
      if (next === shown) return;
      shown = next;
      if (shown) { group.addTo(map); place(); }
      else { map.removeLayer(group); }
    },
    toggle() { this.setOn(!shown); return shown; },
    setUnit,
    destroy() { map.removeLayer(group); },
  };
}
