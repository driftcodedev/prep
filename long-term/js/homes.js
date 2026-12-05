// Every home: a small dot on each addressed home within 10 miles of the bay, from the state's 911
// address list (data/homes.json, built by tools/build_homes.mjs). Brett asked for it on Dec 5, 2026.
// The top half is pure and tested in Node; createHomes() is the browser part and needs Leaflet.
//
// The list says what some addresses are and not others, so there are two groups:
//   home  the state lists it as a home; drawn as a filled dot
//   open  the state has the address but not what is there; drawn hollow. Most are homes.
// Only positions are kept: no house numbers, road names or people's names.

export const HOME_GROUPS = [["home", "Listed as a home"], ["open", "Kind not listed"]];

// How wide a dot is, in screen pixels, for each Style size once the map is zoomed in.
export const HOME_PX = { s: 5, m: 7, l: 10, xl: 14 };

// Dots shrink when the map is zoomed out, so thousands of them don't run into one blob.
export function homePx(size, zoom) {
  const base = HOME_PX[size] || HOME_PX.s;
  const k = zoom >= 14 ? 1 : zoom >= 12 ? 0.75 : 0.55;
  return Math.round(base * k * 100) / 100;
}

// homes.json's groups as plain positions. Each point also gets its place on a flat world map
// (x and y from 0 to 1, the web-map projection), worked out once so drawing a tile is quick.
export function unpackHomes(data) {
  const [lat0, lon0] = data.origin;
  const unit = data.unit;
  return data.groups.map((g) => {
    const n = g.pts.length / 2;
    const lat = new Float64Array(n), lon = new Float64Array(n), x = new Float64Array(n), y = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      lat[i] = lat0 + g.pts[i * 2] * unit;
      lon[i] = lon0 + g.pts[i * 2 + 1] * unit;
      x[i] = (lon[i] + 180) / 360;
      const s = Math.sin(lat[i] * Math.PI / 180);
      y[i] = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    }
    return { id: g.id, label: g.label, n, lat, lon, x, y };
  });
}

// The points of one group that fall on a map tile (256 px square), as [px, py, px, py ...] inside
// the tile. margin: how far outside the tile a point may sit and still be drawn, so a dot on a
// tile's edge shows on both tiles.
export function tilePoints(group, z, tx, ty, margin = 8) {
  const scale = 256 * 2 ** z;
  const out = [];
  for (let i = 0; i < group.n; i++) {
    const px = group.x[i] * scale - tx * 256;
    if (px < -margin || px > 256 + margin) continue;
    const py = group.y[i] * scale - ty * 256;
    if (py < -margin || py > 256 + margin) continue;
    out.push(px, py);
  }
  return out;
}

// "4,590" and the like.
const fmt = (n) => n.toLocaleString("en-US");

// The line under the switch: how many dots show. "Dots", since some may turn out not to be homes.
export function homesCountText(groups, shown) {
  const n = groups.filter((g) => shown.has(g.id)).reduce((s, g) => s + g.n, 0);
  return `${fmt(n)} ${n === 1 ? "dot" : "dots"} showing`;
}

// Draws one shape centered on x, y. hollow: white inside with a colored edge (the "open" group).
export function drawShape(g, icon, x, y, px, color, hollow) {
  const r = px / 2;
  g.beginPath();
  if (icon === "square") g.rect(x - r, y - r, px, px);
  else if (icon === "diamond") { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); }
  else if (icon === "triangle") { g.moveTo(x, y - r * 1.2); g.lineTo(x + r * 1.2, y + r); g.lineTo(x - r * 1.2, y + r); g.closePath(); }
  else g.arc(x, y, r, 0, Math.PI * 2);
  if (hollow) {
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.fill();
    g.lineWidth = Math.max(1, px * 0.24);
    g.strokeStyle = color;
    g.stroke();
  } else {
    // A thin white edge keeps a dark dot readable on the satellite map.
    if (px >= 3.5) { g.lineWidth = px >= 7 ? 1.6 : 1.1; g.strokeStyle = "rgba(255,255,255,0.9)"; g.stroke(); }
    g.fillStyle = color;
    g.fill();
  }
}

// ---------- browser ----------

// look: { icon, color, size } from the Style drawer.
export function createHomes(map, L, { data, look }) {
  const pane = map.getPane("ltmHomes") || map.createPane("ltmHomes");
  pane.style.zIndex = 425;               // over the rings and depths, under net spots, names and pins
  pane.style.pointerEvents = "none";     // a tap goes through to the map
  const groups = unpackHomes(data);
  const shown = new Set(groups.map((g) => g.id));
  let on = false;
  let style = { icon: "dot", color: "#20262b", size: "s", ...look };

  const HomesLayer = L.GridLayer.extend({
    createTile(c) {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const tile = document.createElement("canvas");
      tile.width = 256 * ratio; tile.height = 256 * ratio;
      const g = tile.getContext("2d");
      g.scale(ratio, ratio);
      const px = homePx(style.size, c.z);
      // Hollow dots first, so a listed home next to one stays on top.
      for (const group of [...groups].reverse()) {
        if (!shown.has(group.id)) continue;
        const pts = tilePoints(group, c.z, c.x, c.y, px + 2);
        for (let i = 0; i < pts.length; i += 2) drawShape(g, style.icon, pts[i], pts[i + 1], px, style.color, group.id === "open");
      }
      return tile;
    },
  });
  const layer = new HomesLayer({ pane: "ltmHomes", tileSize: 256, updateWhenZooming: false, keepBuffer: 1 });

  return {
    data,
    groups,
    get on() { return on; },
    get shown() { return new Set(shown); },
    setOn(next) {
      on = next;
      if (on) layer.addTo(map); else map.removeLayer(layer);
    },
    setShown(ids) {
      shown.clear();
      for (const id of ids) shown.add(id);
      layer.redraw();
    },
    setLook(next) {
      style = { ...style, ...next };
      layer.redraw();
    },
    destroy() { map.removeLayer(layer); },
  };
}
