// Builds data/homes.json, the "every home" layer, from tools/source/homes-raw.txt.
// Run from long-term/:  node tools/build_homes.mjs
// The raw file comes from tools/homes_browser.js (this workspace can't reach the state's server).
import { readFileSync, writeFileSync } from "node:fs";
import { makeShoreDistance } from "../js/geo.js";

// What the browser reported when the raw file was made. Change these with the raw file.
const READ = "2026-12-05";          // the day the points were read
const EDITED = "2026-08-27";        // the layer's own "last edited" date that day
const EXPECT = { home: { n: 2537, sum: "c5m" }, open: { n: 2568, sum: "7m8" } };

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const checksum = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656; return h.toString(36).padStart(3, "0"); };
const v3 = (s, i) => (ABC.indexOf(s[i]) << 12) | (ABC.indexOf(s[i + 1]) << 6) | ABC.indexOf(s[i + 2]);

// The packed text back into [lat, lon] pairs (see homes_browser.js for the packing).
export function unpackRaw(s) {
  const out = [];
  for (let i = 0, lat = 0; i < s.length;) {
    if (s[i] === "_") { lat += v3(s, i + 1); i += 4; } else { lat += ABC.indexOf(s[i]); i += 1; }
    out.push([+(44.6 + lat / 1e5).toFixed(5), +(-67.5 + v3(s, i) / 1e5).toFixed(5)]);
    i += 3;
  }
  return out;
}

// The raw file as { home: text, open: text }, with every line's checksum checked.
export function readRaw(text) {
  const groups = {};
  let name = null;
  text.split("\n").forEach((line, i) => {
    if (!line) return;
    if (line.startsWith("#")) { const m = /^# (home|open)$/.exec(line); if (m) { name = m[1]; groups[name] = ""; } return; }
    const [part, sum] = line.split(":");
    if (checksum(part) !== sum) throw new Error(`homes-raw.txt line ${i + 1}: the checksum doesn't match`);
    groups[name] += part;
  });
  return groups;
}

const here = (p) => new URL(p, import.meta.url);
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const raw = readRaw(readFileSync(here("source/homes-raw.txt"), "utf8"));
  const geo = JSON.parse(readFileSync(here("../data/geo.json"), "utf8"));
  const shore = makeShoreDistance(geo.bay);
  const ORIGIN = [44, -68];
  const groups = [];
  for (const [id, label] of [["home", "Listed as a home"], ["open", "Kind not listed"]]) {
    const pts = unpackRaw(raw[id]);
    if (pts.length !== EXPECT[id].n || checksum(raw[id]) !== EXPECT[id].sum) throw new Error(`${id}: the raw file doesn't match what the browser reported`);
    const near = pts.filter(([lat, lon]) => shore(lat, lon) <= 10);
    groups.push({ id, label, n: near.length, pts: near.flatMap(([lat, lon]) => [Math.round((lat - ORIGIN[0]) * 1e5), Math.round((lon - ORIGIN[1]) * 1e5)]) });
    console.log(id, pts.length, "read,", near.length, "within 10 miles");
  }
  const data = {
    source: "Maine E911 address points (Maine Emergency Services Communication Bureau, with towns and counties), layer Maine_E911_Addresses_Feature",
    url: "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_E911_Addresses_Feature/FeatureServer/0",
    read: READ,
    edited: EDITED,
    area: "Within 10 miles of Cobscook Bay's shore, Maine only. The list doesn't cover Campobello or Deer Island.",
    kept: "Positions only. No house numbers, road names or people's names.",
    origin: ORIGIN,
    unit: 0.00001,
    note: "pts is lat, lon, lat, lon ... as whole numbers: degrees = origin + number * unit.",
    groups,
  };
  // One group per line, so the file stays readable and a change shows clearly in a diff.
  const json = JSON.stringify(data, null, 2).replace(/"pts": \[[^\]]*\]/g, (m) => m.replace(/\s+/g, "").replace('"pts":', '"pts": '));
  writeFileSync(here("../data/homes.json"), json + "\n");
  console.log("wrote data/homes.json,", json.length, "bytes");
}
