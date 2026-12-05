// How things on the map look: the icons, sizes and colors Brett can change in the Style drawer.
// Everything here is pure (data in, text out) and tested in Node. js/map.js applies a style to the
// map and keeps it on the device; app.js lays the controls out in rows.

export const STYLE_KEY = "prep-lt-map-style";

export const SIZES = [["s", "Small"], ["m", "Medium"], ["l", "Large"], ["xl", "Largest"]];
export const PIN_PX = { s: 16, m: 22, l: 27, xl: 32 };       // a house pin's width
export const MARK_PX = { s: 12, m: 16, l: 21, xl: 27 };      // a town mark's width
export const TEXT_SCALE = { s: 1, m: 1.2, l: 1.45, xl: 1.75 };

const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const svg = (inner) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;

// Drawn inside a round pin.
export const GLYPHS = {
  sun: svg('<circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g>'),
  house: svg('<path fill="currentColor" d="M12 3.4 2.9 11.2h2.7V20h4.7v-5.4h3.4V20h4.7v-8.8h2.7z"/>'),
  star: svg('<path fill="currentColor" d="m12 2.8 2.8 5.9 6.5.8-4.8 4.4 1.3 6.4L12 17.1l-5.8 3.2 1.3-6.4-4.8-4.4 6.5-.8z"/>'),
  flame: svg('<path fill="currentColor" d="M12.3 2.2c1 3.4-.9 5.1-2.5 6.9C8.5 10.6 7 12.3 7 14.9a5 5 0 0 0 10 0c0-2-.8-3.6-1.8-4.9-.3 1.3-1 2.2-2 2.7.5-2.8.4-7.2-.9-10.5z"/>'),
  bolt: svg('<path fill="currentColor" d="M13.5 2 5 13.5h5.2L9 22l9-12.2h-5.4z"/>'),
};

// What a house pin can be: four plain shapes, then a round pin with a picture in it.
export const PIN_ICONS = [["dot", "Dot"], ["ring", "Ring"], ["square", "Square"], ["diamond", "Diamond"], ["sun", "Sun"], ["house", "House"], ["star", "Star"], ["flame", "Flame"], ["bolt", "Bolt"]];
// What marks a town's exact spot.
export const MARK_ICONS = [["star", "Star"], ["dot", "Dot"], ["square", "Square"], ["diamond", "Diamond"], ["triangle", "Triangle"]];
// The dot on every home (js/homes.js draws thousands of them, so they stay plain shapes).
export const HOME_ICONS = [["dot", "Dot"], ["square", "Square"], ["diamond", "Diamond"], ["triangle", "Triangle"]];

const MARKS = {
  star: '<path d="m12 2.3 3 6.3 6.9.9-5.1 4.7 1.4 6.8-6.2-3.4-6.2 3.4 1.4-6.8-5.1-4.7 6.9-.9z"/>',
  dot: '<circle cx="12" cy="12" r="7.5"/>',
  square: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
  diamond: '<path d="M12 3.2 20.8 12 12 20.8 3.2 12z"/>',
  triangle: '<path d="M12 4.2 20.8 19.3H3.2z"/>',
};

// The standard look. A pin's standard size and color match what the map had before Style existed.
export const STYLE_DEFAULTS = Object.freeze({
  townText: "m",
  bayText: "s",
  town: Object.freeze({ icon: "star", color: "#b23b26", size: "l" }),
  sale: Object.freeze({ icon: "dot", color: "#3d4f5c", size: "s" }),
  solar: Object.freeze({ icon: "sun", color: "#1d7a4c", size: "xl" }),
  sold: Object.freeze({ icon: "square", color: "#8a4632", size: "s" }),
  home: Object.freeze({ icon: "dot", color: "#20262b", size: "s" }),   // every home, when that layer is on
  rings: Object.freeze([]),   // a color for each mile, 1 to 10; null or missing = the standard color
  depth: Object.freeze([]),   // the same for each depth band
});

const HEX = /^#[0-9a-f]{6}$/i;
const THINGS = { town: MARK_ICONS, sale: PIN_ICONS, solar: PIN_ICONS, sold: PIN_ICONS, home: HOME_ICONS };

// Whatever was saved, made safe: unknown icons, sizes and colors fall back to the standard ones.
export function cleanStyle(raw) {
  const d = STYLE_DEFAULTS;
  const r = raw && typeof raw === "object" ? raw : {};
  const size = (v, fallback) => (typeof v === "string" && v in PIN_PX ? v : fallback);
  const thing = (k) => {
    const t = r[k] && typeof r[k] === "object" ? r[k] : {};
    return {
      icon: THINGS[k].some(([id]) => id === t.icon) ? t.icon : d[k].icon,
      color: HEX.test(t.color || "") ? t.color.toLowerCase() : d[k].color,
      size: size(t.size, d[k].size),
    };
  };
  const colors = (list, max) => {
    const out = (Array.isArray(list) ? list.slice(0, max) : []).map((c) => (HEX.test(c || "") ? c.toLowerCase() : null));
    while (out.length && out.at(-1) === null) out.pop();
    return out;
  };
  return {
    townText: size(r.townText, d.townText), bayText: size(r.bayText, d.bayText),
    town: thing("town"), sale: thing("sale"), solar: thing("solar"), sold: thing("sold"), home: thing("home"),
    rings: colors(r.rings, 10), depth: colors(r.depth, 24),
  };
}

export const isStandard = (style) => JSON.stringify(cleanStyle(style)) === JSON.stringify(cleanStyle(null));

// A copy of the style with one thing changed. path: "townText", "sale.icon", "rings.3" (the 4-mile ring).
export function setStyle(style, path, value) {
  const next = JSON.parse(JSON.stringify(cleanStyle(style)));
  const [a, b] = String(path).split(".");
  if (b === undefined) next[a] = value;
  else if (a === "rings" || a === "depth") {
    const i = Number(b);
    if (!Number.isInteger(i) || i < 0 || i > 23) return cleanStyle(style);
    while (next[a].length <= i) next[a].push(null);
    next[a][i] = value;
  } else if (next[a] && typeof next[a] === "object") next[a][b] = value;
  return cleanStyle(next);
}

// The standard colors with the changed ones laid over them.
export const mixColors = (standard, changed = []) => standard.map((c, i) => changed[i] || c);

// storage: window.localStorage, which can be missing or refuse to work; then the style just isn't kept.
export function loadStyle(storage) {
  try { return cleanStyle(JSON.parse(storage.getItem(STYLE_KEY))); } catch { return cleanStyle(null); }
}
export function saveStyle(storage, style) {
  try {
    if (isStandard(style)) storage.removeItem(STYLE_KEY);
    else storage.setItem(STYLE_KEY, JSON.stringify(cleanStyle(style)));
    return true;
  } catch { return false; }
}

// ---------- drawing ----------

// The inside of a house pin. The pin's color comes from the CSS variable --pin (style.css).
export function pinBody(icon) {
  const shape = ["ring", "square", "diamond"].includes(icon) ? icon : "dot";
  return `<span class="ltm-pin-body is-${shape}${icon === "sun" ? " is-sun" : ""}">${GLYPHS[icon] || ""}</span>`;
}

// Which look a house gets. A sold off-grid house keeps the off-grid icon and size, in the sold color.
export function pinLook(house, style) {
  const sold = house.status === "sold";
  const solar = house.power === "offgrid-solar";
  const look = solar ? style.solar : sold ? style.sold : style.sale;
  return { kind: sold ? "sold" : solar ? "solar" : "sale", icon: look.icon, px: PIN_PX[look.size] };
}

// A town's mark: the shape itself, in its color, with a white edge so it shows on any map.
export function markSvg(icon, color, px) {
  return `<svg class="ltm-mark" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true" fill="${esc(color)}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" paint-order="stroke">${MARKS[icon] || MARKS.star}</svg>`;
}

// The same shape hollow: white inside with a colored edge. The key uses it for the addresses whose
// kind the state hasn't listed (js/homes.js).
export function markOutlineSvg(icon, color, px) {
  return `<svg class="ltm-mark" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true" fill="#fff" stroke="${esc(color)}" stroke-width="3.4" stroke-linejoin="round">${MARKS[icon] || MARKS.dot}</svg>`;
}

// ---------- the Style drawer's controls ----------

const sizeSeg = (path, value, label) => `<div class="ltm-seg ltm-seg-4" role="radiogroup" aria-label="${esc(label)}">${SIZES.map(([v, word]) => `
      <label class="ltm-seg-item"><input type="radio" name="ltm-st-${esc(path)}" value="${v}" data-style="${esc(path)}"${v === value ? " checked" : ""}><span>${word}</span></label>`).join("")}</div>`;

const colorInput = (path, value, label, chip = false) => `<label class="ltm-color${chip ? " ltm-color-chip" : ""}"><input type="color" value="${esc(value)}" data-style="${esc(path)}"><span>${esc(label)}</span></label>`;

function thing(key, t, icons, what) {
  const faces = icons.map(([id, word]) => {
    const face = icons === PIN_ICONS ? `<span class="ltm-key-pin">${pinBody(id)}</span>` : markSvg(id, "currentColor", icons === HOME_ICONS ? 14 : 20);
    return `<label class="ltm-iconpick" title="${word}"><input type="radio" name="ltm-st-${key}-icon" value="${id}" data-style="${key}.icon"${id === t.icon ? " checked" : ""}><span class="ltm-iconpick-face">${face}</span><span class="ltm-sr">${word}</span></label>`;
  }).join("");
  return `<div class="ltm-style-thing" data-style-thing="${key}">
                  <div class="ltm-iconpicks" role="radiogroup" aria-label="Icon for ${esc(what)}">${faces}</div>
                  <div class="ltm-style-line">${colorInput(`${key}.color`, t.color, "Color")}${sizeSeg(`${key}.size`, t.size, `Size of ${what}`)}</div>
                </div>`;
}

// One swatch for each color in a set (the rings, or the depth bands). labels: what each one is.
export function swatchesHtml(kind, standard, changed, labels) {
  return mixColors(standard, changed).map((c, i) => colorInput(`${kind}.${i}`, c, labels[i], true)).join("");
}

// [label, the controls' HTML, id] for each row of the drawer, in order. ringColors: the standard ones.
export function styleRows(style, ringColors) {
  const s = cleanStyle(style);
  return [
    ["Town names", sizeSeg("townText", s.townText, "Size of town names"), "ltm-st-towntext"],
    ["Town mark", thing("town", s.town, MARK_ICONS, "the town mark"), "ltm-st-town"],
    ["Bay names", sizeSeg("bayText", s.bayText, "Size of bay names"), "ltm-st-baytext"],
    ["Houses for sale", thing("sale", s.sale, PIN_ICONS, "houses for sale"), "ltm-st-sale"],
    ["Off-grid solar houses", thing("solar", s.solar, PIN_ICONS, "off-grid solar houses"), "ltm-st-solar"],
    ["Sold houses", thing("sold", s.sold, PIN_ICONS, "sold houses"), "ltm-st-sold"],
    ["Every home", thing("home", s.home, HOME_ICONS, "the dot on every home"), "ltm-st-home"],
    ["Distance ring colors", `<div class="ltm-swatches" data-style-rings>${swatchesHtml("rings", ringColors, s.rings, ringColors.map((_, i) => `${i + 1} mi`))}</div>`, "ltm-st-rings"],
    ["Depth colors", `<div class="ltm-swatches" data-style-depth></div>
                <p class="ltm-hint" data-style-depth-hint>Turn on Depth at low tide, in the Depth tab, and its colors show here.</p>`, "ltm-st-depth"],
    ["Start over", `<button type="button" class="btn btn-quiet" data-style-reset>Back to the standard look</button>
                <p class="ltm-hint">What you pick is kept on this device, in this browser.</p>`, "ltm-st-reset"],
  ];
}
