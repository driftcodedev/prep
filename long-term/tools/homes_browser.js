// How the address points behind data/homes.json were read, 2026-12-05.
//
// This workspace can't reach the state's map server, so the reading ran as JavaScript in a browser
// tab opened on the server's own address (services1.arcgis.com), and only the packed points were
// carried back, as tools/source/homes-raw.txt. tools/build_homes.mjs turns that file into
// data/homes.json. This file records the method so it can be run again; the site doesn't load it.
// Paste it into the browser console in the two pieces below.
//
// Source: Maine's E911 address points (Maine Emergency Services Communication Bureau, with the
// towns and counties), layer Maine_E911_Addresses_Feature. One point for every addressed place.
// The layer said it was last edited on 2026-08-27 when this was read.
//
// What is kept: a point's position and whether the state calls it a home. PLACE_TYPE is
//   home  Residential, Single Family, Mobile Home, Seasonal, Apartment, Multi Family, Duplex, Mixed Use
//   open  blank: the state has the address but hasn't recorded what is there
// Everything else is left out (Vacant Lot, Other, Commercial, Church, School, Fire Station and so
// on). No house numbers, road names or people's names are read or kept.
// Two points on the same spot (units in one building) count once.

// ---- piece 1: read every point in the box around the 10-mile area (4 pages of 2,000) ----
const base = "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_E911_Addresses_Feature/FeatureServer/0/query";
const common = { f: "json", where: "1=1", geometry: "-67.4200,44.6679,-66.7863,45.1081", geometryType: "esriGeometryEnvelope", inSR: "4326", spatialRel: "esriSpatialRelIntersects" };
const q = (extra) => fetch(base + "?" + new URLSearchParams({ ...common, ...extra })).then((r) => r.json());
window.__all = [];
for (let offset = 0; ;) {
  const page = await q({ outFields: "OBJECTID,PLACE_TYPE,EXPIRE", returnGeometry: "true", outSR: "4326", orderByFields: "OBJECTID", resultOffset: String(offset), resultRecordCount: "2000" });
  if (page.error) throw new Error(JSON.stringify(page.error));
  for (const f of page.features) window.__all.push({ ...f.attributes, x: f.geometry.x, y: f.geometry.y });
  offset += page.features.length;
  if (!page.exceededTransferLimit || !page.features.length) break;
  await new Promise((r) => setTimeout(r, 400));
}
// 2026-12-05: 7,074 points, none expired.

// ---- piece 2: keep the two groups inside a rough outline of the 10-mile area, and pack them ----
// The outline is the 10-mile ring's hull pushed out 0.02 degrees, so nothing inside 10 miles is
// lost; build_homes.mjs applies the real 10-mile rule.
const hull = [[-67.44,44.914],[-67.432,44.875],[-67.369,44.755],[-67.35,44.727],[-67.324,44.703],[-67.292,44.682],[-67.254,44.666],[-67.214,44.655],[-67.157,44.649],[-67.1,44.65],[-66.965,44.683],[-66.91,44.703],[-66.87,44.721],[-66.837,44.742],[-66.812,44.764],[-66.788,44.795],[-66.771,44.832],[-66.766,44.865],[-66.781,44.939],[-66.806,44.986],[-66.859,45.046],[-66.9,45.082],[-66.943,45.104],[-66.975,45.116],[-67.018,45.125],[-67.077,45.128],[-67.21,45.109],[-67.251,45.1],[-67.291,45.084],[-67.357,45.042],[-67.4,45.007],[-67.421,44.981],[-67.437,44.943]];
const inside = (x, y) => { let c = false; for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) { const [xi, yi] = hull[i], [xj, yj] = hull[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const HOME = ["Residential", "Single Family", "Mobile Home", "Seasonal", "Apartment", "Multi Family", "Duplex", "Mixed Use"];
const key = (a) => Math.round((a.y - 44.6) * 1e5) + "," + Math.round((a.x + 67.5) * 1e5);
const home = new Set(), open = new Set();
for (const a of window.__all.filter((a) => inside(a.x, a.y))) {
  const t = a.PLACE_TYPE || "";
  if (HOME.includes(t)) home.add(key(a)); else if (!t) open.add(key(a));
}
for (const k of [...open]) if (home.has(k)) open.delete(k);
// Packing: points sorted south to north. Each is the step north from the one before (one letter, or
// "_" and three letters when the step is 63 or more), then three letters for how far east it is.
// Units are 0.00001 degree, north of 44.6 and east of -67.5. Letters are base 64, ABC below.
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const n3 = (v) => ABC[(v >> 12) & 63] + ABC[(v >> 6) & 63] + ABC[v & 63];
const enc = (set) => { const pts = [...set].map((k) => k.split(",").map(Number)).sort((p, q) => p[0] - q[0] || p[1] - q[1]); let prev = 0, s = ""; for (const [la, lo] of pts) { const d = la - prev; prev = la; s += (d < 63 ? ABC[d] : "_" + n3(d)) + n3(lo); } return s; };
const sum = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656; return h.toString(36).padStart(3, "0"); };
const lines = (s) => { const out = []; for (let i = 0; i < s.length; i += 100) { const part = s.slice(i, i + 100); out.push(part + ":" + sum(part)); } return out; };
console.log("# home\n" + lines(enc(home)).join("\n") + "\n# open\n" + lines(enc(open)).join("\n"));
console.log({ home: home.size, homeSum: sum(enc(home)), open: open.size, openSum: sum(enc(open)) });
// 2026-12-05: home 2,537 points (sum c5m), open 2,568 points (sum 7m8).
