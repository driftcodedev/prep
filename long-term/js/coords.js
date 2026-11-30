// Coordinates on the map: how a position is written, and the grid and readout the Coordinates
// switch turns on. The top half is pure and tested; createCoords() needs Leaflet.

// Decimal degrees to five places, about 1 m: "44.90238, -67.16309". The form a phone map takes.
export const degText = (lat, lon) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

// Degrees and decimal minutes, the form most handheld GPS units and charts use:
// "44° 54.143′ N, 67° 09.785′ W".
export function degMinText(lat, lon) {
  const one = (v, pos, neg) => {
    const a = Math.abs(v);
    let d = Math.floor(a);
    let m = (a - d) * 60;
    if (m >= 59.9995) { d += 1; m = 0; }
    return `${d}° ${m.toFixed(3).padStart(6, "0")}′ ${v >= 0 ? pos : neg}`;
  };
  return `${one(lat, "N", "S")}, ${one(lon, "E", "W")}`;
}

// The spacing of the grid lines, in degrees, for a view this many degrees across: 3 to 7 lines.
const STEPS = [1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005, 0.0002, 0.0001];
export function gridStep(spanDeg) {
  return STEPS.find((s) => spanDeg / s >= 3) ?? STEPS[STEPS.length - 1];
}

// The grid values between two bounds, on whole steps.
export function gridValues(min, max, step) {
  const out = [];
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + 1e-9; k++) out.push(Number((k * step).toFixed(6)));
  return out;
}

const places = (step) => Math.max(0, Math.min(5, -Math.floor(Math.log10(step) + 1e-9)));
export const gridLabel = (value, step, axis) => `${Math.abs(value).toFixed(places(step))}° ${axis === "lat" ? (value >= 0 ? "N" : "S") : (value >= 0 ? "E" : "W")}`;

// ---------- browser ----------

// A grid of latitude and longitude lines with their values, a cross at the middle of the map, and a
// box that gives the middle's position (and the pointer's, on a screen with a mouse).
export function createCoords(map, L) {
  const pane = map.getPane("ltmCoords") || map.createPane("ltmCoords");
  pane.style.zIndex = 430;
  pane.style.pointerEvents = "none";
  const grid = L.layerGroup();
  let on = false;
  let pointer = null;

  const Box = L.Control.extend({
    options: { position: "bottomleft" },
    onAdd() {
      const el = L.DomUtil.create("div", "ltm-coords");
      el.setAttribute("aria-live", "off");
      return el;
    },
  });
  const box = new Box();
  const cross = L.DomUtil.create("div", "ltm-coords-cross");
  cross.setAttribute("aria-hidden", "true");

  function paintBox() {
    const el = box.getContainer();
    if (!el) return;
    const c = map.getCenter();
    el.innerHTML = `<span><b>Middle of the map</b> ${degText(c.lat, c.lng)}</span>${pointer ? `<span><b>Pointer</b> ${degText(pointer.lat, pointer.lng)}</span>` : ""}`;
  }

  function draw() {
    grid.clearLayers();
    if (!on) return;
    const b = map.getBounds();
    const step = gridStep(Math.max(b.getEast() - b.getWest(), (b.getNorth() - b.getSouth()) * 1.4));
    const line = { pane: "ltmCoords", color: "#17384a", weight: 1, opacity: 0.55, dashArray: "2 5", interactive: false };
    const label = (lat, lon, text, cls) => L.marker([lat, lon], {
      pane: "ltmCoords", interactive: false, keyboard: false,
      icon: L.divIcon({ className: `ltm-coords-label ${cls}`, iconSize: null, html: `<span>${text}</span>` }),
    });
    // Labels sit just inside the right and top edges of what the map shows, clear of the map's buttons.
    const inset = map.containerPointToLatLng(L.point(map.getSize().x - 6, 6));
    for (const lat of gridValues(b.getSouth(), b.getNorth(), step)) {
      grid.addLayer(L.polyline([[lat, b.getWest()], [lat, b.getEast()]], line));
      grid.addLayer(label(lat, inset.lng, gridLabel(lat, step, "lat"), "is-lat"));
    }
    for (const lon of gridValues(b.getWest(), b.getEast(), step)) {
      grid.addLayer(L.polyline([[b.getSouth(), lon], [b.getNorth(), lon]], line));
      grid.addLayer(label(inset.lat, lon, gridLabel(lon, step, "lon"), "is-lon"));
    }
    paintBox();
  }

  const onMove = (e) => { pointer = e.latlng; paintBox(); };
  const onOut = () => { pointer = null; paintBox(); };

  return {
    get on() { return on; },
    setOn(next) {
      if (next === on) return;
      on = next;
      if (on) {
        grid.addTo(map);
        map.addControl(box);
        map.getContainer().appendChild(cross);
        map.on("moveend zoomend resize", draw);
        map.on("move", paintBox);
        map.on("mousemove", onMove);
        map.on("mouseout", onOut);
        draw();
      } else {
        map.off("moveend zoomend resize", draw);
        map.off("move", paintBox);
        map.off("mousemove", onMove);
        map.off("mouseout", onOut);
        map.removeLayer(grid);
        map.removeControl(box);
        cross.remove();
        pointer = null;
      }
    },
    destroy() { this.setOn(false); },
  };
}
