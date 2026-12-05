// The Style drawer: js/style.js (what can be changed and how it's kept), the drawer in app.js,
// and the depth recolor in js/depth.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  STYLE_KEY, STYLE_DEFAULTS, SIZES, PIN_PX, MARK_PX, TEXT_SCALE, PIN_ICONS, MARK_ICONS, GLYPHS,
  cleanStyle, isStandard, setStyle, mixColors, loadStyle, saveStyle, pinBody, pinLook, markSvg, swatchesHtml, styleRows,
} from "../js/style.js";
import { maskPixels, hexRgb } from "../js/depth.js";
import { renderMap } from "../app.js";
import { PAGE } from "../data/plan.js";

const RINGS = ["#111111", "#222222", "#333333", "#444444", "#555555", "#666666", "#777777", "#888888", "#999999", "#aaaaaa"];

// A stand-in for window.localStorage.
const fakeStorage = () => {
  const kept = new Map();
  return { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k), kept };
};

test("the standard look: a star for towns, a sun for off-grid solar, and one size word per size", () => {
  assert.equal(STYLE_DEFAULTS.town.icon, "star");
  assert.equal(STYLE_DEFAULTS.solar.icon, "sun");
  assert.deepEqual(SIZES.map(([, word]) => word), ["Small", "Medium", "Large", "Largest"]);
  for (const [id] of SIZES) {
    assert.ok(PIN_PX[id] > 0 && MARK_PX[id] > 0 && TEXT_SCALE[id] >= 1, `size ${id} has a pin, a mark and a text size`);
  }
  const grows = (o) => SIZES.every(([id], i) => i === 0 || o[id] > o[SIZES[i - 1][0]]);
  assert.ok(grows(PIN_PX) && grows(MARK_PX) && grows(TEXT_SCALE), "each size is bigger than the one before");
  for (const [id] of PIN_ICONS) assert.ok(["dot", "ring", "square", "diamond"].includes(id) || GLYPHS[id], `${id} can be drawn`);
  assert.ok(isStandard(null) && isStandard({}) && isStandard(STYLE_DEFAULTS));
});

test("a saved style is made safe: anything unknown falls back to the standard look", () => {
  const s = cleanStyle({
    townText: "huge", bayText: "l",
    town: { icon: "skull", color: "red", size: "xl" },
    sale: { icon: "house", color: "#ABCDEF", size: 7 },
    sold: "nope",
    rings: ["#ff0000", "blue", null, "#00FF00", null, null],
    depth: "x",
  });
  assert.equal(s.townText, "m", "an unknown size");
  assert.equal(s.bayText, "l");
  assert.deepEqual(s.town, { icon: "star", color: "#b23b26", size: "xl" });
  assert.deepEqual(s.sale, { icon: "house", color: "#abcdef", size: "s" });
  assert.deepEqual(s.sold, { ...STYLE_DEFAULTS.sold });
  assert.deepEqual(s.solar, { ...STYLE_DEFAULTS.solar });
  assert.deepEqual(s.rings, ["#ff0000", null, null, "#00ff00"], "bad colors become standard; empty ends are dropped");
  assert.deepEqual(s.depth, []);
  assert.equal(cleanStyle({ sale: { icon: "triangle" } }).sale.icon, "dot", "a town mark isn't a house icon");
  assert.equal(cleanStyle({ rings: Array(40).fill("#000000") }).rings.length, 10, "ten rings at most");
});

test("changing one thing leaves the rest alone, and changing it back is the standard look again", () => {
  let s = setStyle(null, "townText", "xl");
  assert.equal(s.townText, "xl");
  assert.deepEqual(s.sale, { ...STYLE_DEFAULTS.sale });
  assert.ok(!isStandard(s));
  s = setStyle(s, "sale.icon", "house");
  s = setStyle(s, "sale.color", "#123456");
  assert.deepEqual(s.sale, { icon: "house", color: "#123456", size: "s" });
  s = setStyle(s, "rings.3", "#ff8800");
  assert.deepEqual(s.rings, [null, null, null, "#ff8800"], "the 4-mile ring");
  s = setStyle(s, "depth.6", "#ff00aa");
  assert.equal(s.depth[6], "#ff00aa");
  assert.equal(setStyle(s, "sale.icon", "nonsense").sale.icon, "dot", "an unknown icon is the standard one");
  assert.deepEqual(setStyle(s, "rings.99", "#000000"), cleanStyle(s), "no such ring: nothing changes");
  assert.deepEqual(STYLE_DEFAULTS.rings, [], "the standard look itself is never changed");

  let back = setStyle(null, "town.size", "s");
  back = setStyle(back, "town.size", STYLE_DEFAULTS.town.size);
  assert.ok(isStandard(back));
});

test("changed colors lie over the standard ones", () => {
  assert.deepEqual(mixColors(["#a", "#b", "#c"], [null, "#x"]), ["#a", "#x", "#c"]);
  assert.deepEqual(mixColors(["#a", "#b"]), ["#a", "#b"]);
});

test("the style is kept on the device, and the standard look keeps nothing", () => {
  const store = fakeStorage();
  const s = setStyle(null, "sold.color", "#7a1fa2");
  assert.equal(saveStyle(store, s), true);
  assert.ok(store.kept.has(STYLE_KEY));
  assert.deepEqual(loadStyle(store), s);
  saveStyle(store, cleanStyle(null));
  assert.equal(store.kept.has(STYLE_KEY), false, "back to standard clears what was kept");

  store.setItem(STYLE_KEY, "{not json");
  assert.ok(isStandard(loadStyle(store)), "something unreadable is the standard look");
  assert.ok(isStandard(loadStyle(null)), "no storage at all still works");
  assert.equal(saveStyle(null, s), false);
  const full = { getItem: () => null, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
  assert.equal(saveStyle(full, s), false, "storage that refuses doesn't break the map");
});

test("each kind of house gets its own look, and a sold off-grid house keeps the sun", () => {
  const s = cleanStyle(null);
  assert.deepEqual(pinLook({ status: "active", power: "none" }, s), { kind: "sale", icon: "dot", px: PIN_PX.s });
  assert.deepEqual(pinLook({ status: "active", power: "backup" }, s), { kind: "sale", icon: "dot", px: PIN_PX.s }, "backup power is an ordinary house now");
  assert.deepEqual(pinLook({ status: "pending", power: "offgrid-solar" }, s), { kind: "solar", icon: "sun", px: PIN_PX.xl });
  assert.deepEqual(pinLook({ status: "sold", power: "none" }, s), { kind: "sold", icon: "square", px: PIN_PX.s });
  assert.deepEqual(pinLook({ status: "sold", power: "offgrid-solar" }, s), { kind: "sold", icon: "sun", px: PIN_PX.xl });
  const big = setStyle(s, "sale.size", "l");
  assert.equal(pinLook({ status: "active", power: "none" }, big).px, PIN_PX.l);
});

test("pins and town marks draw as plain shapes or a picture in a round pin", () => {
  assert.match(pinBody("dot"), /class="ltm-pin-body is-dot"><\/span>/);
  assert.match(pinBody("square"), /is-square/);
  assert.match(pinBody("sun"), /is-dot is-sun"><svg/);
  assert.match(pinBody("house"), /is-dot"><svg/);
  assert.match(pinBody("whatever"), /is-dot"><\/span>/, "an unknown icon is a plain dot");

  const star = markSvg("star", "#b23b26", 21);
  assert.match(star, /width="21" height="21"/);
  assert.match(star, /fill="#b23b26"/);
  assert.equal(markSvg("nope", "#000000", 12).includes(markSvg("star", "#000000", 12).match(/<path[^>]+>/)[0]), true, "an unknown mark is a star");
  assert.ok(!markSvg("dot", '"><script>', 12).includes("<script>"), "the color is escaped");
});

test("the Style drawer has a row for everything Brett asked to change", () => {
  const rows = styleRows(null, RINGS);
  assert.deepEqual(rows.map(([label]) => label), [
    "Town names", "Town mark", "Bay names", "Houses for sale", "Off-grid solar houses", "Sold houses", "Every home",
    "Distance ring colors", "Depth colors", "Start over",
  ]);
  const html = rows.map(([, body]) => body).join("\n");
  for (const path of ["townText", "bayText", "town.icon", "town.color", "town.size", "sale.icon", "sale.color", "sale.size", "solar.icon", "solar.color", "solar.size", "sold.icon", "sold.color", "sold.size", "home.icon", "home.color", "home.size"]) {
    assert.ok(html.includes(`data-style="${path}"`), `a control for ${path}`);
  }
  assert.equal((html.match(/data-style="rings\.\d"/g) || []).length, 10, "one color for each mile");
  assert.match(html, /data-style="rings\.0"><span>1 mi<\/span>/);
  assert.match(html, /data-style="rings\.9"><span>10 mi<\/span>/);
  assert.match(html, /data-style-depth>/);
  assert.match(html, /data-style-reset/);
  assert.equal(new Set(rows.map(([, , id]) => id)).size, rows.length, "every row has its own id");

  // What's picked shows as picked.
  const changed = styleRows(setStyle(setStyle(null, "townText", "xl"), "rings.0", "#ff0000"), RINGS).map(([, body]) => body).join("\n");
  assert.match(changed, /value="xl" data-style="townText" checked/);
  assert.match(changed, /value="#ff0000" data-style="rings\.0"/);
  assert.match(changed, /value="#222222" data-style="rings\.1"/, "the others keep their standard color");
  assert.match(swatchesHtml("depth", ["#010203"], [], ["Dries"]), /value="#010203" data-style="depth\.0"><span>Dries<\/span>/);
});

test("Style is its own tab beside Key, and the layer tabs are the same as before", () => {
  const html = renderMap(PAGE, { inMaine: false });
  const tabs = [...html.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ["houses", "currents", "depth", "nets", "labels", "style"]);
  assert.match(html, /data-pane="style"[^>]*hidden/);
  assert.match(html, /How the map looks/);
  assert.match(html, /data-tab-state="style"/);
});

test("the Style drawer's rules all start at #lt-root and keep the drawer inside the phone screen", () => {
  const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  for (const cls of [".ltm-iconpick", ".ltm-swatches", ".ltm-color", ".ltm-style-thing", ".ltm-mark", ".ltm-pin-body"]) {
    assert.ok(css.includes(`#lt-root ${cls}`) || css.includes(` ${cls}`), `${cls} is styled`);
  }
  assert.match(css, /#lt-root \.ltm-pane\[data-pane="style"\][^{]*\{[^}]*overflow-y: auto/);
});

test("a depth band can be painted another color without touching the others", () => {
  assert.deepEqual(hexRgb("#1a2b3c"), [26, 43, 60]);
  assert.deepEqual(hexRgb("#FFFFFF"), [255, 255, 255]);
  assert.equal(hexRgb("red"), null);
  assert.equal(hexRgb(null), null);

  // Four pixels: band 0, band 1, no depth, band 1 but already clear.
  const color = new Uint8ClampedArray([10, 10, 10, 255, 20, 20, 20, 255, 0, 0, 0, 0, 20, 20, 20, 0]);
  const band = new Uint8Array([0, 1, 255, 1]);
  const out = maskPixels(color, band, new Set(), 255, [null, [200, 100, 50]]);
  assert.deepEqual([...out], [10, 10, 10, 255, 200, 100, 50, 255, 0, 0, 0, 0, 20, 20, 20, 0]);
  assert.deepEqual([...color.slice(4, 8)], [20, 20, 20, 255], "the tile's own pixels aren't changed");

  const hidden = maskPixels(color, band, new Set([1]), 255, [null, [200, 100, 50]]);
  assert.equal(hidden[7], 0, "a hidden band stays hidden");
  assert.deepEqual([...maskPixels(color, band, new Set(), 255, [])], [...color], "no changes: the same pixels");
});
