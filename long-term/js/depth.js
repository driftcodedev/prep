// Water depth at low tide on the Cobscook Bay map, from NOAA's BlueTopo (built by tools/build_depth.py
// into data/depth.json and the tiles in data/depth/). The colored tiles get sharper as you zoom in,
// and each depth band can be turned off with its toggle; tapping the water reads the depth from a
// one-byte "value" tile.
//
// The pure helpers (decodeDepth, tileAt, depthLines, bandFor) run in Node for the tests; createDepth()
// needs the browser and Leaflet.

const FT_PER_M = 3.28084;

// One byte per spot. Keep in step with encode() in tools/build_depth.py:
// 0 no data; 1–40 dries, 0.5 to 20 ft above MLLW; 41–160 depth 0 to 59.5 ft by 0.5 ft;
// 161–230 depth 60 to 198 ft by 2 ft; 231–255 depth 200 to 440 ft by 10 ft.
// Returns feet below mean lower low water (negative where it dries), or null.
export function decodeDepth(code) {
  if (!code) return null;
  if (code <= 40) return -code * 0.5;
  if (code <= 160) return (code - 41) * 0.5;
  if (code <= 230) return 60 + (code - 161) * 2;
  return 200 + (code - 231) * 10;
}

// The web mercator tile and the pixel inside it for a spot, at zoom z.
export function tileAt(lat, lon, z) {
  const n = 2 ** z;
  const x = ((lon + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  return { x: tx, y: ty, px: Math.min(255, Math.floor((x - tx) * 256)), py: Math.min(255, Math.floor((y - ty) * 256)) };
}

export const bandFor = (bands, ft) => bands.find((b) => ft < b.maxFt) || bands[bands.length - 1];

const ftText = (ft) => {
  const a = Math.abs(ft);
  const v = a < 10 ? Math.round(a * 2) / 2 : Math.round(a);
  return `${v} ft`;
};

// The lines for the popup when someone taps the water. ft: feet below MLLW (negative = dries).
export function depthLines(ft, datum) {
  if (ft === null || ft === undefined || !Number.isFinite(ft)) return [];
  const mhw = datum.mhwFt;
  if (ft < 0) {
    const covered = mhw + ft;
    return covered > 0
      ? [`Dries at low tide: about ${ftText(-ft)} above the lowest tides.`, `About ${ftText(covered)} of water here at an average high tide.`]
      : ["Dry at an average high tide."];
  }
  return [`Water depth at low tide: about ${ftText(ft)}.`, `At an average high tide: about ${ftText(ft + mhw)}.`];
}

// ---------- how far to trust a depth ----------
// data/depth-trust.json (tools/build_depth_trust.py) says, for each block of about 217 m, where most
// of its depths came from: l laser, s sonar, o filled in between soundings of the 1800s, f filled in
// with no survey. A capital letter means a land survey found bare ground on a tenth or more of the
// block's water. Where NOAA filled a depth in, the Dries and 0-3 ft bands are a guess.
const TRUST_FROM = { l: "laser", s: "sonar", o: "old", f: "none" };

// What the trust grid says about a spot: { from, falseWater }, or null where it has nothing.
export function trustAt(trust, lat, lon) {
  if (!trust) return null;
  const i = trust.rowNorth.findIndex((n, k) => lat <= n && lat >= trust.rowSouth[k]);
  const j = trust.colWest.findIndex((w, k) => lon >= w && lon < trust.colEast[k]);
  const c = i < 0 || j < 0 ? "." : trust.rows[i][j];
  if (!c || c === ".") return null;
  return { from: TRUST_FROM[c.toLowerCase()], falseWater: c !== c.toLowerCase() };
}

// True where the map hatches: the depth was filled in, or the land survey disagrees with it.
export const isGuess = (t) => Boolean(t) && (t.from === "old" || t.from === "none" || t.falseWater);

// The line for the popup about how good the depth at a spot is.
export function trustLines(t) {
  if (!t) return [];
  if (t.from === "none") return ["Not surveyed here. NOAA filled this depth in, so treat it as a guess."];
  if (t.from === "old") return ["Not surveyed here. NOAA filled this depth in between soundings from the 1800s, so treat it as a guess."];
  const how = t.from === "sonar" ? "Measured by NOAA's sonar survey in 2010. Good to about 1 ft." : "Measured by NOAA's laser survey in October 2022. Good to about 3 ft.";
  return t.falseWater ? [how, "A land survey found bare ground in parts of this block where the map shows water."] : [how];
}

export const depthTileUrl = (base, z, x, y) => `${base}/${z}/${x}/${y}.png`;
export const bandTileUrl = (base, z, x, y) => `${base}/b/${z}/${x}/${y}.png`;

// The color tile's pixels with the turned-off bands made clear. color: RGBA bytes; band: one band
// number per pixel (noBand where there's no depth); hidden: a Set of band numbers. recolor: for each
// band, [r, g, b] to paint it instead of its own color, or nothing to leave it. Returns new bytes.
export function maskPixels(color, band, hidden, noBand = 255, recolor = []) {
  const out = new Uint8ClampedArray(color);
  if (!hidden.size && !recolor.some(Boolean)) return out;
  for (let i = 0; i < band.length; i++) {
    const b = band[i];
    if (b === noBand) continue;
    if (hidden.has(b)) { out[i * 4 + 3] = 0; continue; }
    const c = recolor[b];
    if (c && out[i * 4 + 3]) { out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; }
  }
  return out;
}

// "#1a2b3c" as [26, 43, 60]; null for anything else.
export function hexRgb(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

// The depth toggles: one chip per band, pressed while that band shows.
export function depthChipsHtml(bands, hidden = new Set()) {
  const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  return bands.map((b, i) => `<button type="button" class="ltm-chip ltm-depth-chip" data-depth-band="${i}" aria-pressed="${!hidden.has(i)}" title="${esc(b.label)}" aria-label="${esc(b.label)}" style="--c:${esc(b.color)}"><span class="ltm-swatch" aria-hidden="true"></span>${esc(b.short || b.label)}</button>`).join("");
}

// ---------- browser ----------

const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

export function createDepth(map, L, { data, base, trust = null }) {
  const pane = map.getPane("ltmDepth") || map.createPane("ltmDepth");
  pane.style.zIndex = 361;
  pane.style.pointerEvents = "none";

  const have = {};
  for (const [z, list] of Object.entries(data.tiles)) have[z] = new Set(list);

  // Each tile is drawn on a canvas from its color tile, with the bands someone turned off cut out
  // using the matching band tile. Only tiles listed in depth.json are fetched, so land tiles never
  // 404.
  const hidden = new Set();
  let recolor = [];   // a changed color for a band, as [r, g, b] (the Style drawer)
  const noBand = data.noBand ?? 255;
  const live = new Set();
  const loadImg = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`depth tile ${src}`));
    img.src = src;
  });
  const paint = (tile) => {
    const d = tile._depth;
    if (!d) return;
    const g = tile.getContext("2d");
    g.putImageData(new ImageData(maskPixels(d.color, d.band, hidden, noBand, recolor), 256, 256), 0, 0);
  };
  const DepthLayer = L.GridLayer.extend({
    createTile(c, done) {
      const tile = document.createElement("canvas");
      tile.width = 256; tile.height = 256;
      if (!have[String(c.z)]?.has(`${c.x},${c.y}`)) { setTimeout(() => done(null, tile), 0); return tile; }
      Promise.all([loadImg(depthTileUrl(base, c.z, c.x, c.y)), loadImg(bandTileUrl(base, c.z, c.x, c.y))])
        .then(([colorImg, bandImg]) => {
          const g = tile.getContext("2d", { willReadFrequently: true });
          g.drawImage(bandImg, 0, 0);
          const bandPx = g.getImageData(0, 0, 256, 256).data;
          const band = new Uint8Array(256 * 256);
          for (let i = 0; i < band.length; i++) band[i] = bandPx[i * 4];
          g.clearRect(0, 0, 256, 256);
          g.drawImage(colorImg, 0, 0);
          tile._depth = { color: g.getImageData(0, 0, 256, 256).data.slice(), band };
          live.add(tile);
          if (hidden.size || recolor.some(Boolean)) paint(tile);
          done(null, tile);
        })
        .catch((err) => { console.error(err); done(err, tile); });
      return tile;
    },
  });
  const layer = new DepthLayer({
    pane: "ltmDepth",
    minZoom: 0,
    maxZoom: 22,
    minNativeZoom: data.zmin,
    maxNativeZoom: data.zmax,
    bounds: L.latLngBounds(data.bounds),
    opacity: 0.92,
    keepBuffer: 2,
    className: "ltm-depth-tiles",
  });
  layer.on("tileunload", (e) => { live.delete(e.tile); e.tile._depth = null; });

  // The hatch over the blocks where the depth is a guess. It is drawn on its own canvas tiles so
  // the lines stay thin at any zoom, then cut to the shape of the depths with the color tile.
  let guessLayer = null;
  if (trust) {
    const gPane = map.getPane("ltmDepthGuess") || map.createPane("ltmDepthGuess");
    gPane.style.zIndex = 362;
    gPane.style.pointerEvents = "none";
    const worldX = (lon) => (lon + 180) / 360;
    const worldY = (lat) => { const sn = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI); };
    const colX = trust.colWest.map(worldX), colX2 = trust.colEast.map(worldX);
    const rowY = trust.rowNorth.map(worldY), rowY2 = trust.rowSouth.map(worldY);
    const hatched = trust.rows.map((row) => [...row].map((ch) => ch === "o" || ch === "f" || (ch !== "." && ch !== ch.toLowerCase())));
    const GuessLayer = L.GridLayer.extend({
      createTile(c, done) {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const size = 256 * ratio;
        const tile = document.createElement("canvas");
        tile.width = size; tile.height = size;
        // The depth tile this one sits over. Past the finest depth zoom it is a part of one.
        const up = Math.max(0, c.z - data.zmax);
        const pz = c.z - up, pxT = c.x >> up, pyT = c.y >> up;
        if (!have[String(pz)]?.has(`${pxT},${pyT}`)) { setTimeout(() => done(null, tile), 0); return tile; }
        const g = tile.getContext("2d");
        // Thin diagonal lines 8 pixels apart, so they join up from one tile to the next.
        const p = document.createElement("canvas");
        p.width = 8; p.height = 8;
        const pg = p.getContext("2d");
        pg.strokeStyle = "rgba(40, 46, 50, 0.62)";
        pg.lineWidth = 1.3;
        pg.beginPath(); pg.moveTo(-2, 10); pg.lineTo(10, -2); pg.moveTo(-6, 6); pg.lineTo(6, -6); pg.moveTo(2, 14); pg.lineTo(14, 2); pg.stroke();
        const lines = g.createPattern(p, "repeat");
        const scale = 256 * 2 ** c.z * ratio, ox = c.x * size, oy = c.y * size;
        let any = false;
        for (let i = 0; i < rowY.length; i++) {
          const y1 = Math.floor(rowY[i] * scale - oy), y2 = Math.ceil(rowY2[i] * scale - oy);
          if (y2 < 0 || y1 > size) continue;
          for (let j = 0; j < colX.length; j++) {
            if (!hatched[i][j]) continue;
            const x1 = Math.floor(colX[j] * scale - ox), x2 = Math.ceil(colX2[j] * scale - ox);
            if (x2 < 0 || x1 > size) continue;
            g.fillStyle = "rgba(255, 255, 255, 0.3)";
            g.fillRect(x1, y1, x2 - x1, y2 - y1);
            g.fillStyle = lines;
            g.fillRect(x1, y1, x2 - x1, y2 - y1);
            any = true;
          }
        }
        if (!any) { setTimeout(() => done(null, tile), 0); return tile; }
        // Keep the hatch only where the depth tile has a depth.
        loadImg(depthTileUrl(base, pz, pxT, pyT)).then((img) => {
          const part = 256 / 2 ** up;
          g.globalCompositeOperation = "destination-in";
          g.imageSmoothingEnabled = false;
          g.drawImage(img, (c.x - (pxT << up)) * part, (c.y - (pyT << up)) * part, part, part, 0, 0, size, size);
          done(null, tile);
        }).catch((err) => { g.clearRect(0, 0, size, size); done(err, tile); });
        return tile;
      },
    });
    guessLayer = new GuessLayer({ pane: "ltmDepthGuess", tileSize: 256, minNativeZoom: data.zmin, bounds: L.latLngBounds(data.bounds), updateWhenZooming: false, keepBuffer: 1 });
  }

  // Value tiles, decoded once each.
  const cache = new Map();
  function valueTile(x, y) {
    const key = `${x},${y}`;
    if (!have.v?.has(key)) return Promise.resolve(null);
    if (!cache.has(key)) {
      cache.set(key, new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const c = document.createElement("canvas");
            c.width = 256; c.height = 256;
            const g = c.getContext("2d", { willReadFrequently: true });
            g.drawImage(img, 0, 0);
            const px = g.getImageData(0, 0, 256, 256).data;
            const codes = new Uint8Array(256 * 256);
            for (let i = 0; i < codes.length; i++) codes[i] = px[i * 4];
            resolve(codes);
          } catch (err) { console.error("Depth value tile failed:", err); resolve(null); }
        };
        img.onerror = () => { cache.delete(key); resolve(null); };
        img.src = `${base}/v/${x}/${y}.png`;
      }));
    }
    return cache.get(key);
  }

  async function depthAt(lat, lon) {
    const t = tileAt(lat, lon, data.valueZoom);
    const codes = await valueTile(t.x, t.y);
    if (!codes) return null;
    // The spot itself, or the nearest spot with data within 2 pixels (taps right at the shore).
    for (let r = 0; r <= 2; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const px = t.px + dx; const py = t.py + dy;
          if (px < 0 || py < 0 || px > 255 || py > 255) continue;
          const ft = decodeDepth(codes[py * 256 + px]);
          if (ft !== null) return ft;
        }
      }
    }
    return null;
  }

  let on = false;
  return {
    data,
    get on() { return on; },
    get hidden() { return new Set(hidden); },
    // Which bands to hide (a Set of band numbers); redraws the tiles already on the map.
    setHidden(next) {
      hidden.clear();
      for (const b of next) hidden.add(b);
      for (const tile of live) paint(tile);
    },
    // Changed colors for the bands (hex text, or null for a band's own color); redraws the tiles.
    setColors(list) {
      recolor = (list || []).map(hexRgb);
      for (const tile of live) paint(tile);
    },
    setOn(next) {
      on = next;
      if (on) layer.addTo(map); else layer.remove();
      if (guessLayer) { if (on) guessLayer.addTo(map); else guessLayer.remove(); }
    },
    // The depth at a spot, then how far to trust it.
    async describe(lat, lon) {
      if (!on) return [];
      const lines = depthLines(await depthAt(lat, lon), data.datum);
      return lines.length ? [...lines, ...trustLines(trustAt(trust, lat, lon))] : lines;
    },
    depthAt,
    trust,
    destroy() { layer.remove(); if (guessLayer) guessLayer.remove(); cache.clear(); live.clear(); },
  };
}
