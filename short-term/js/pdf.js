// Builds the full report as a pdfmake document. Pure: takes the household plan, returns a definition.
import { PRICES_CHECKED } from "./data.js";
import {
  money, planSummary, personSummary, statusLine, cardRows, cardEnergy, cardNotes, cookingData, onePotData, gearItems,
  storeGroups, shoppingLead, compareText, shoppingNotes, lineHint, KEEPS_LEAD, keepsNotes, KEEPS_SOURCES, COOK_NOTE, WEIGH_INTRO, WEIGH_RULES, WEIGH_KIDS,
  COOK_HABITS, WEIGH_MUSCLE, FRIDGE_LEAD, FRIDGE_NOTES, FRIDGE_SOURCES, keepsTable, ABOUT, SOURCES, DISCLAIMER, SITE_URL, VIDEOS, GEAR_INTRO,
} from "./content.js";

const C = { ink: "#1c2a29", ink2: "#4a5957", line: "#c6cfcb", lid: "#1f5f7a", bean: "#8a4632", beanTint: "#f5e8e1", lidTint: "#ddeaf0", money: "#2a7a3b" };

// Roboto has no glyph for thirds.
// The highlight marks around plan numbers (see HL_START in content.js) are page-only.
const t = (s) => String(s ?? "").replace(/[\uE000\uE001]/g, "").replace(/⅓/g, "1/3").replace(/⅔/g, "2/3");

const h2 = (text, opts = {}) => ({ text: t(text), style: "h2", headlineLevel: 1, ...opts });
const para = (text, opts = {}) => ({ text: typeof text === "string" ? t(text) : text, style: "p", ...opts });
const bullets = (items, opts = {}) => ({ ul: items.map((x) => (typeof x === "string" ? t(x) : x)), style: "p", markerColor: C.lid, ...opts });
// A section that stays on one page: if it would run onto the next one, it starts there instead (see
// pageBreakBefore in buildPdf). One too long for any page starts on a fresh page and runs on; a
// keep() inside it then says where it may split.
const KEEP = 2;
const keep = (...parts) => ({ stack: parts.flat().filter(Boolean), headlineLevel: KEEP });
const sourcesPara = (label, list) => para([{ text: label, bold: true }, ...list.flatMap(([name, url], i) => [
  { text: t(name), link: url, color: C.lid, decoration: "underline" }, i < list.length - 1 ? ", " : ".",
])], { fontSize: 8.5 });
const leadBullets = (items) => bullets(items.map((it) => ({ text: [{ text: `${t(it.lead)}: `, bold: true }, t(it.text)] })));

const tableLayout = {
  hLineWidth: (i, node) => (i === 0 ? 0 : i === 1 ? 1 : 0.5),
  vLineWidth: () => 0,
  hLineColor: (i) => (i === 1 ? C.ink : C.line),
  paddingLeft: (i) => (i === 0 ? 0 : 5),
  paddingRight: (i, node) => (i === node.table.widths.length - 1 ? 0 : 5),
  paddingTop: () => 3,
  paddingBottom: () => 3,
};

function dataTable(head, rows, widths, opts = {}) {
  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths,
      body: [head.map((h, i) => ({ text: t(h), style: "th", alignment: opts.align?.[i] || "left" })),
        ...rows.map((r) => r.map((c, i) => (typeof c === "object" && c !== null ? c : { text: t(c), alignment: opts.align?.[i] || "left" })))],
    },
    layout: tableLayout,
    style: "table",
  };
}

function card(pl, hh) {
  const rows = cardRows(pl).map((r) => [
    { text: [{ text: t(r.label), bold: true }, r.sub ? { text: ` ${t(r.sub)}`, color: C.ink2, fontSize: 7.5 } : ""] },
    { text: t(r.amount) },
  ]);
  const notes = cardNotes(pl, hh);
  const inner = [
    { text: t(pl.person.name), style: "cardName" },
    { text: t(statusLine(pl)), bold: true, color: C.lid, margin: [0, 1, 0, 0] },
    { text: t(personSummary(pl.person)), fontSize: 8, color: C.ink2, margin: [0, 1, 0, 0] },
    { canvas: [{ type: "line", x1: 0, y1: 0, x2: 241, y2: 0, lineWidth: 1, dash: { length: 3 }, lineColor: C.line }], margin: [0, 5, 0, 4] },
    { text: t(cardEnergy(pl)), fontSize: 8, color: C.ink2, margin: [0, 0, 0, 3] },
    {
      table: { widths: [72, "*"], body: rows },
      layout: {
        hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.5),
        vLineWidth: () => 0, hLineColor: () => C.line,
        paddingLeft: (i) => (i === 0 ? 0 : 4), paddingRight: () => 0, paddingTop: () => 2.5, paddingBottom: () => 2.5,
      },
      fontSize: 9,
    },
  ];
  if (notes.length) inner.push(bullets(notes, { fontSize: 8, margin: [0, 5, 0, 0] }));
  if (pl.warnings.length) {
    inner.push({
      table: { widths: ["*"], body: [[{ ul: pl.warnings.map(t), fontSize: 8, color: C.ink, markerColor: C.bean }]] },
      layout: {
        hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => C.bean,
        fillColor: () => C.beanTint, paddingLeft: () => 6, paddingRight: () => 5, paddingTop: () => 4, paddingBottom: () => 4,
      },
      margin: [0, 5, 0, 0],
    });
  }
  return {
    table: { widths: ["*"], body: [[{ stack: inner }]] },
    layout: {
      hLineWidth: () => 1, vLineWidth: () => 1, hLineColor: () => C.ink, vLineColor: () => C.ink,
      paddingLeft: () => 9, paddingRight: () => 9, paddingTop: () => 8, paddingBottom: () => 9,
    },
  };
}

function cardsGrid(hh) {
  const out = [];
  for (let i = 0; i < hh.plans.length; i += 2) {
    const a = card(hh.plans[i], hh);
    const b = hh.plans[i + 1] ? card(hh.plans[i + 1], hh) : { text: "" };
    out.push({ columns: [a, b], columnGap: 14, margin: [0, 0, 0, 12], unbreakable: true });
  }
  return out;
}

function cooking(hh) {
  const c = cookingData(hh);
  const d = onePotData(hh);
  // Like the page: each person's share if it's all cooked in one pot is the table's last column.
  const share = d ? new Map(d.rows) : null;
  const head = d ? [...c.head, "Or all in one pot"] : c.head;
  return [
    keep(
      h2("Cooking"),
      para([{ text: "Each day, cook " }, { text: t(c.rice), bold: true }, " and ", { text: t(c.beans), bold: true }, ` ${t(c.rest)}`]),
      dataTable(head, [...c.rows, c.total].map((r, i, all) => {
        const bold = i === all.length - 1;
        const amount = (x) => ({ text: [{ text: t(x.cooked), bold }, x.dry ? { text: `\n${t(x.dry)}`, fontSize: 7.5, color: C.ink2, bold } : ""] });
        const row = [{ text: t(r.name), bold: true }, amount(r.rice), amount(r.beans), { text: t(r.oats), bold }];
        if (d) row.push({ text: t(bold ? d.total[1] : share.get(r.name) || "none"), bold });
        return row;
      }), d ? [80, "*", "*", 60, 80] : [90, "*", "*", "*"]),
      c.milk ? para(c.milk) : null,
    ),
    keep(
      { text: "Cooking over a fire", style: "h3", margin: [0, 4, 0, 3] },
      para(c.fireLead),
      bullets(c.water.map((w) => ({ text: [{ text: `${t(w.label)}: `, bold: true }, t(w.text)] }))),
      para(c.waterTotal),
    ),
    ...onePot(d),
    keep(
      { text: "Eating it every day", style: "h3", margin: [0, 4, 0, 3] },
      leadBullets(COOK_HABITS),
      para(COOK_NOTE, { color: C.ink2 }),
    ),
  ];
}

function onePot(d) {
  if (!d) return [];
  return [keep(
    { text: "Or all in one pot", style: "h3", margin: [0, 4, 0, 3] },
    para(d.lead),
    { ol: d.steps.map((st) => ({ text: t(st), margin: [0, 0, 0, 2] })), margin: [0, 0, 0, 6] },
    para(d.servingLeadTable),
    para(d.note),
  )];
}

function shopping(hh) {
  const top = [
    {
      columns: [
        { text: "Shopping List Grand Total", decoration: "underline" },
        { text: money(hh.total), color: C.money, alignment: "right", width: "auto" },
      ],
      style: "h2", fontSize: 17, id: "shopping-start",
    },
    para(`${t(shoppingLead(hh))}.`, { fontSize: 11 }),
    para(compareText(hh), { color: C.ink2 }),
    // Ticked "Already have" on the website: say so, since those rows aren't printed.
    hh.ownedItems && hh.ownedItems.length
      ? para([{ text: "Left off because you already have them: ", bold: true }, t(hh.ownedItems.join(", ")), "."], { color: C.ink2 })
      : null,
  ];
  const stores = storeGroups({ ...hh, lines: hh.shopLines || hh.lines }).map((g) => [
    { columns: [{ text: t(g.title), style: "h3", decoration: "underline" }, { text: money(g.total), style: "h3", alignment: "right", width: 80 }], margin: [0, 8, 0, 2] },
    dataTable(
      ["Item", "Buy", "How many", "Covers", "Cost"],
      g.lines.map((l) => [
        { stack: [
          { text: t(l.item), link: l.url, color: C.lid, bold: true, decoration: "underline" },
          lineHint(l, true) ? { text: t(lineHint(l, true)), fontSize: 7, color: C.ink2, margin: [0, 1, 0, 0] } : "",
        ] },
        { text: t(l.pack), color: C.ink2 },
        { text: String(l.qty), alignment: "right" },
        { text: t(l.amountText) },
        { stack: [{ text: money(l.cost), alignment: "right" }, l.priceNote ? { text: t(l.priceNote), fontSize: 7, color: C.ink2, alignment: "right" } : ""] },
      ]),
      [118, "*", 42, 92, 62],
      { align: ["left", "left", "right", "left", "right"] },
    ),
  ]);
  // The grand total stays with the first store's list, and the notes with the last one.
  const lists = stores.length ? stores : [[]];
  lists[0] = [...top, ...lists[0]];
  lists[lists.length - 1].push(keep(bullets(shoppingNotes(hh), { margin: [0, 8, 0, 0], color: C.ink2 })));
  return [
    ...lists.map((x) => keep(x)),
    keep(
      { text: "Shelf Life", style: "h3", margin: [0, 8, 0, 3] },
      para(KEEPS_LEAD),
      keepsTable(hh).length ? dataTable(["Food on your list", "Keeps, unopened, somewhere cool and dry"], keepsTable(hh).map(([food, keeps]) => [{ text: t(food), bold: true }, t(keeps)]), [170, "*"]) : null,
      keep(leadBullets(keepsNotes(hh)), sourcesPara("Shelf-life sources: ", KEEPS_SOURCES)),
    ),
    keep(
      { text: "Fridge and freezer food after the grid goes down", style: "h3", margin: [0, 8, 0, 3] },
      para(FRIDGE_LEAD),
      leadBullets(FRIDGE_NOTES),
      sourcesPara("Sources: ", FRIDGE_SOURCES),
    ),
  ];
}

function gear(hh) {
  // The heading and intro stay with the first item.
  let top = [h2("Fire, Water, Cooking And Storage"), para(GEAR_INTRO)];
  const out = [];
  for (const it of gearItems(hh)) {
    const block = [
      { text: t(it.title), style: "h3", margin: [0, 8, 0, 2] },
      para(it.buy, { bold: true, color: C.lid }),
      para([it.links.length > 1 ? "On Amazon: " : "", ...it.links.flatMap((l, i) => [
        { text: t(l.label), link: l.url, color: C.lid, decoration: "underline" }, i < it.links.length - 1 ? ", " : "",
      ])]),
      ...(it.notes || []).map((n) => para([{ text: `${n.label}: `, bold: true }, t(n.text)])),
      para([{ text: "How long it lasts: ", bold: true }, t(it.lasts)]),
    ];
    if (it.sizes) {
      block.push(dataTable(it.sizesHead, it.sizes.map((s) => [
        { text: [t(s.size), s.pick ? { text: "  your size", color: C.lid, bold: true, fontSize: 7.5 } : ""], bold: s.pick },
        ...[s.cups, s.fill, s.weight].map((x) => ({ text: t(x), bold: s.pick })),
        { text: t(s.price), bold: s.pick, alignment: "right" },
      ]), [80, "*", "*", "*", 55], { align: [, , , , "right"] }));
      block.push(para(it.sizesNote, { color: C.ink2, fontSize: 8.5 }));
    }
    if (it.drink) block.push(para([{ text: "How much to drink: ", bold: true }, t(it.drink)]));
    block.push(bullets(it.tips));
    if (it.packs) block.push(para(it.packs, { color: C.ink2, fontSize: 8.5 }));
    out.push(keep(top, block));
    top = [];
  }
  return top.length ? [keep(top)] : out;
}

function weighIn(hh) {
  const hasAdults = hh.plans.some((pl) => !pl.isChild);
  const hasKids = hh.plans.some((pl) => pl.isChild);
  return [keep(
    h2("Weekly Weigh-In"),
    para(WEIGH_INTRO),
    hasAdults ? dataTable(["If you're", "And the scale shows", "Do this"], WEIGH_RULES, [90, "*", "*"]) : null,
    hasKids ? para(WEIGH_KIDS) : null,
    hasAdults ? para([{ text: `${t(WEIGH_MUSCLE.lead)}: `, bold: true }, t(WEIGH_MUSCLE.text)]) : null,
  )];
}

export function buildPdf(hh, { date = "" } = {}) {
  const content = [
    {
      columns: [
        { text: "Prep", fontSize: 40, bold: true, color: C.lid, width: "auto", margin: [0, -6, 0, 0] },
        {
          stack: [
            { text: "Food for a long power outage, worked out person by person.", fontSize: 13, bold: true },
            { text: t(`${planSummary(hh)} Made ${date} at ${SITE_URL.replace("https://", "")}. Prices checked ${PRICES_CHECKED}.`), fontSize: 8.5, color: C.ink2, margin: [0, 3, 0, 0] },
          ],
          margin: [16, 4, 0, 0],
        },
      ],
    },
    { canvas: [{ type: "line", x1: 0, y1: 0, x2: 532, y2: 0, lineWidth: 2, lineColor: C.ink }], margin: [0, 8, 0, 6] },
    ...VIDEOS.map((v, i) => ({
      text: [{ text: `${v.title}  `, bold: true }, { text: v.linkText, link: v.url, color: C.lid, decoration: "underline" }],
      margin: [0, 0, 0, i === VIDEOS.length - 1 ? 10 : 2],
    })),
    h2("Daily amounts", { margin: [0, 0, 0, 2] }),
    para("Measure dry food with level cups and spoons. Each card shows one person's day.", { color: C.ink2, margin: [0, 0, 0, 8] }),
    ...cardsGrid(hh),
    ...cooking(hh),
    ...shopping(hh),
    ...gear(hh),
    ...weighIn(hh),
    keep(
      h2("How The Numbers Are Worked Out"),
      leadBullets(ABOUT),
      para([{ text: "Sources: ", bold: true }, ...SOURCES.flatMap(([label, url], i) => [
        { text: t(label), link: url, color: C.lid, decoration: "underline" }, i < SOURCES.length - 1 ? ", " : ".",
      ])], { fontSize: 8.5 }),
      para(DISCLAIMER, { color: C.ink2, fontSize: 8.5 }),
    ),
  ];

  return {
    pageSize: "LETTER",
    // Keep headings with what follows them.
    pageBreakBefore: (node, nodeQueries) => {
      // The shopping list starts on a fresh page (easy to take to the store), unless only a few
      // lines of cooking ran onto the page it would start on.
      if (node.id === "shopping-start") return node.startPosition.top > 200;
      // A section that would run onto the next page starts there instead, unless it's already at
      // the top of this one.
      if (node.headlineLevel === KEEP) return node.pageNumbers.length > 1 && node.startPosition.top > 75;
      if (node.headlineLevel !== 1) return false;
      const after = nodeQueries.getFollowingNodesOnPage ? nodeQueries.getFollowingNodesOnPage() : node.followingNodesOnPage;
      return !after || after.length === 0 || (node.startPosition && node.startPosition.top > 680);
    },
    pageMargins: [40, 40, 40, 44],
    info: { title: "Prep: food plan", author: "Prep", subject: t(planSummary(hh)) },
    defaultStyle: { font: "Roboto", fontSize: 9.5, lineHeight: 1.2, color: C.ink },
    styles: {
      h2: { fontSize: 15, bold: true, margin: [0, 14, 0, 5] },
      h3: { fontSize: 11, bold: true },
      p: { margin: [0, 0, 0, 5] },
      th: { fontSize: 8, color: C.ink2, bold: true },
      table: { margin: [0, 2, 0, 8], fontSize: 8.5 },
      cardName: { fontSize: 18, bold: true, lineHeight: 1 },
    },
    footer: (page, pages) => ({
      columns: [
        { text: SITE_URL.replace("https://", ""), color: C.ink2 },
        { text: `Page ${page} of ${pages}`, alignment: "right", color: C.ink2 },
      ],
      fontSize: 7.5,
      margin: [40, 14, 40, 0],
    }),
    content,
  };
}
