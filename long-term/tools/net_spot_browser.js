// How the raw rows behind data/netting/spot-data/ were measured, 2026-11-28.
//
// This workspace can't reach map servers, so the work ran as JavaScript in a browser tab and only
// the small result tables were carried back (stream_rows_raw.txt, bay_rows_raw.txt,
// bay_islands_raw.txt, the inputs of tools/build_net_spot_data.py). This file records the method so
// it can be run again; it is not loaded by the site. Paste it into a browser console in pieces.
//
// 1. Data: OpenStreetMap through an Overpass API server, box 44.76,-67.32,45.03,-66.92, one query at
//    a time: coastline ways; buildings (centres); public roads (motorway to residential); water
//    polygons; named rivers and streams; parks, reserves and protected areas; dams, weirs, fish
//    passes, slipways, bridges; named bays and points.
// 2. Everything is turned into metres on a flat grid: x = (lon + 67.32) * cos(44.895 deg) * 111320,
//    y = (lat - 44.76) * 111132.
// 3. Stream widths. Each named stream's ways are joined end to end. Every 50 m, going upstream from
//    the mapped end of its centre line, rays are cast to both sides at right angles and at 10, 20
//    and 30 degrees either way; the width is the shortest pair of hits on the coastline or on a
//    water polygon's edge within 1,500 m. "tidal" means both hits were coastline.
// 4. Bay narrows. Every third point each way of data/net-depth/grid.csv (about 50 m apart) gets a
//    channel width: the shortest shore-to-shore line through it, trying every 10 degrees, against
//    the coastline (islands included), up to 1,500 m each way. Points with a channel of 1,000 ft or
//    less and within 0.5 mile of the mainland shore are kept, narrowest first, dropping any within
//    150 m of one already kept (220 m for points under 5 ft at low tide).
// 5. People. For each kept point: metres to the nearest building, buildings within 400 m, 800 m
//    and (bay only) 1,600 m, metres to the nearest public road, and the park or reserve whose
//    boundary is within 120 m (streams) or within 150 m of either end of the line (bay).
// 6. Islands. A bank that is a closed coastline way is an island; its area is given in acres.

const BOX = "44.76,-67.32,45.03,-66.92";
const overpass = async (server, body) => (await fetch(server, { method: "POST", body: "data=" + encodeURIComponent(`[out:json][timeout:120][bbox:${BOX}];` + body), headers: { "Content-Type": "application/x-www-form-urlencoded" } })).json();
const QUERIES = {
  coast: `way["natural"="coastline"];out geom;`,
  buildings: `nwr["building"];out center;`,
  roads: `way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"];out geom;`,
  water: `(way["natural"="water"];relation["natural"="water"];);out geom;`,
  streams: `way["waterway"~"^(river|stream)$"]["name"];out geom;`,
  conserved: `(way["boundary"="protected_area"];relation["boundary"="protected_area"];way["leisure"="nature_reserve"];relation["leisure"="nature_reserve"];way["leisure"="park"];);out geom;`,
  features: `(nwr["waterway"~"^(dam|weir|fish_pass|waterfall)$"];nwr["leisure"="slipway"];);out center tags;`,
  names: `(nwr["natural"~"^(bay|strait|cape|peninsula)$"]["name"];);out center tags;`,
};
const xy = (lat, lon) => [(lon + 67.32) * Math.cos(44.895 * Math.PI / 180) * 111320, (lat - 44.76) * 111132];
// Nearest hit of the ray p + t*u on a list of segments [ax, ay, bx, by], or `max` when none.
const rayHit = (segs, px, py, ux, uy, max) => { let best = max; for (const [ax, ay, bx, by] of segs) { const ex = bx - ax, ey = by - ay, den = ux * ey - uy * ex; if (!den) continue; const wx = ax - px, wy = ay - py, t = (wx * ey - wy * ex) / den; if (t <= 0.5 || t >= best) continue; const s = (wx * uy - wy * ux) / den; if (s >= 0 && s <= 1) best = t; } return best; };
// Shortest shore-to-shore line through a point: [width m, angle deg, to bank A, to bank B] or null.
const channel = (segs, px, py, max = 1500) => { let best = null; for (let a = 0; a < 180; a += 10) { const ux = Math.cos(a * Math.PI / 180), uy = Math.sin(a * Math.PI / 180); const t1 = rayHit(segs, px, py, ux, uy, max); if (t1 >= max) continue; const t2 = rayHit(segs, px, py, -ux, -uy, max); if (t2 >= max) continue; if (!best || t1 + t2 < best[0]) best = [t1 + t2, a, t1, t2]; } return best; };
