// The Diet view: a calculator for one person (sex, age, height, weight, daily work) that gives the
// least to stay alive and the healthy amount of water, calories, protein, fat, carbohydrate, salt
// and the vitamins and minerals that matter most, for any age from a newborn up. Under it: the
// healthy weight for the height, and every step written out with the person's own numbers, so it
// can be redone on paper. Words, tables and sources are in data/diet.js.
//
// Below that, always on the page and the same whatever is typed: "Every calculation, by hand"
// (dietGuide()), the whole method in nine numbered steps, with every formula for men and women, for
// each kind of work and for every age, and six example people worked under the steps. Brett's rule
// (Dec 5, 2026): no by-hand sum may sit behind a choice in the form, because with the grid down
// there is no form. Keep it all open, and keep it in the paper copy.
//
// dietPlan() and the HTML helpers are pure, so the tests run them in Node; createDiet() wires up
// the form in the browser. dietBlocks() gives the paper copy.
//
// The math rounds at each step, the way you would on paper (kilograms and centimeters to a tenth,
// calories and grams to a whole number), and carries the rounded number forward. So every line of
// "Work it out by hand" checks out on a calculator, and the list shows the same numbers.
//
// Nothing here reads the Short Term tab: not its household, not its code (Brett's rule, Dec 5,
// 2026). Every formula and figure is in this file or data/diet.js, and the people the form can
// fill in for are the tab's own list, DIET_PEOPLE.
//
// The inputs are kept in this browser (localStorage "prep-lt-diet").

import {
  DIET_PAGE, DIET_CHECKED, LIMITS, WORK, ENERGY, PROTEIN_PER_KG, SHARES, KCAL_PER_G, SURVIVE_FAT_SHARE,
  CARB_G, BABY_FAT_G, BABY_CARB_G, WATER, SALT, STAGES, DRI, IU_PER_MCG_D, SURVIVE, GROUPS, NEEDS,
  ADULT_BMI, BMI_FOR_AGE, KG_FOR_AGE, LB_PER_KG, DIET_SOURCES, DIET_PEOPLE, BABY_LENGTH, STEPS,
  EXAMPLE_PEOPLE, EXAMPLES_IN,
} from "../data/diet.js";
import { esc, niceDate } from "./geo.js";

export const STORE = "prep-lt-diet";
export const DEFAULT_INPUT = { sex: "male", years: 35, months: 0, ft: 5, inch: 9, lb: 170, work: "moderate" };

// ---------- numbers and their words ----------

const r0 = (n) => Math.round(n);
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
// Grams: whole from 10 up, a tenth below (a baby's protein is under 10 g).
const rg = (n) => (n < 10 ? r1(n) : r0(n));

// 1,757 · 0.66 · −447.51 (a real minus sign). Up to two decimals, no trailing zeros.
export function fmt(n, max = 2) {
  if (!Number.isFinite(n)) return "–";
  const s = Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: max });
  return (n < 0 && Number(s.replace(/,/g, "")) !== 0 ? "−" : "") + s;
}

// To the nearest half: 15.54 → "15½", 6.9 → "7".
export function halves(n) {
  const v = Math.round(n * 2) / 2;
  const whole = Math.floor(v);
  return `${whole || (v ? "" : "0")}${v - whole ? "½" : ""}`;
}
export const cupsText = (liters) => `${halves(liters * WATER.cupsPerL)} cups`;
export const flOzText = (liters) => `${fmt(r0(liters * WATER.flOzPerL))} fl oz`;

// Milligrams of sodium as teaspoons of salt, to the nearest kitchen fraction.
const TSP = [[1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"], [1, "1"], [1.25, "1¼"], [1.5, "1½"]];
export function tspText(mg) {
  const t = mg / SALT.mgPerTsp;
  const best = TSP.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
  return `about ${best[1]} teaspoon of salt`;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;

// ---------- the inputs ----------

const toNum = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};
const within = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Anything typed or saved is cleaned here, so a bad value can't break the page. A box left empty
// stays null: the plan then says what's missing rather than guessing.
export function cleanInput(raw = {}) {
  const whole = (v, lo, hi) => { const n = toNum(v); return n === null ? null : within(Math.floor(n), lo, hi); };
  const part = (v, lo, hi) => { const n = toNum(v); return n === null ? null : within(r2(n), lo, hi); };
  return {
    sex: raw.sex === "female" ? "female" : "male",
    years: whole(raw.years, 0, 130),
    months: whole(raw.months, 0, 11) ?? 0,
    ft: whole(raw.ft, 0, 9),
    inch: part(raw.inch, 0, 120),
    lb: part(raw.lb, 0, 2000),
    work: WORK.some((w) => w.id === raw.work) ? raw.work : DEFAULT_INPUT.work,
  };
}

// The people the form can fill in for, one tap each: [{ name, input }]. The tab's own fixed list.
export function dietPeople(list = DIET_PEOPLE) {
  return list.map((p) => ({ name: String(p.name), input: cleanInput(p) }));
}

// ---------- the math ----------

// A typical baby's length in inches at an age in months, for when the length is left blank: the
// length at birth plus the monthly gains (faster to 3 months, slower after 6).
export function typicalLengthIn(months, table = BABY_LENGTH) {
  const m = Math.max(0, months);
  let len = table.birthIn, from = 0;
  for (const [to, gain] of table.gains) {
    len += gain * within(m - from, 0, to - from);
    from = to;
  }
  return len;
}

// An adult's resting calories (Mifflin-St Jeor): 10 × kg + 6.25 × cm − 5 × age, + 5 or − 161.
export function restingCalories(sex, age, kg, cm, eq = ENERGY.adult) {
  return eq.kg * kg + eq.cm * cm - eq.age * age + (sex === "male" ? eq.male : eq.female);
}

export const stageIndex = (age) => STAGES.findIndex((s) => age < s.to);
// The healthy amount (DRI) of one nutrient for a sex and age.
export function driFor(key, sex, age) {
  const i = stageIndex(age);
  return i < 4 ? DRI[key].young[i] : DRI[key][sex][i - 4];
}

const growthOf = (table, sex, x) => {
  const row = table.find((g) => x < g[0]) || table[table.length - 1];
  return sex === "male" ? row[1] : row[2];
};
// One of the children's equations: start + × age + × cm + × kg + growing.
const eqTotal = (row, age, cm, kg, growth) => r0(row[0] + row[1] * age + row[2] * cm + row[3] * kg + growth);

// The hospital rule for a child's daily fluids, in mL: [[kg in this step, mL per kg], ...] and the total.
export function fluidSteps(kg) {
  const steps = [];
  let from = 0;
  for (const [to, per] of WATER.childSteps) {
    const part = r2(Math.min(kg, to) - from);
    if (part > 0) steps.push([part, per]);
    from = to;
  }
  const sum = r0(steps.reduce((t, [part, per]) => t + part * per, 0));
  return { steps, sum, ml: Math.min(sum, WATER.childMaxMl) };
}

function checkInput(input, baby) {
  const out = [];
  const inches = input.ft === null && input.inch === null ? null : (input.ft ?? 0) * 12 + (input.inch ?? 0);
  if (input.years === null) return { problems: ["Enter an age."], inches };
  if (input.years > LIMITS.years[1]) out.push("Check the age.");
  if (baby) {
    if (inches && (inches < LIMITS.babyIn[0] || inches > LIMITS.babyIn[1])) out.push(`Check the baby's length (${LIMITS.babyIn[0]} to ${LIMITS.babyIn[1]} in), or leave it blank.`);
    if (input.lb === null) out.push("Enter the baby's weight.");
    else if (input.lb < LIMITS.babyLb[0] || input.lb > LIMITS.babyLb[1]) out.push(`Enter the baby's weight in pounds (${LIMITS.babyLb[0]} to ${LIMITS.babyLb[1]} lb).`);
  } else {
    if (!inches) out.push("Enter a height.");
    else if (inches < LIMITS.inches[0] || inches > LIMITS.inches[1]) out.push("Enter a height between 2 ft and 8 ft.");
    if (input.lb === null) out.push("Enter a weight.");
    else if (input.lb < LIMITS.lb[0] || input.lb > LIMITS.lb[1]) out.push(`Enter a weight between ${LIMITS.lb[0]} and ${LIMITS.lb[1]} lb.`);
  }
  return { problems: out, inches };
}

// Everything the page shows for one person. plan.ok is false, with plan.problems, when something
// needed is missing or out of range.
export function dietPlan(raw = DEFAULT_INPUT) {
  const input = cleanInput(raw);
  const { sex } = input;
  const years = input.years ?? 0;
  const under3 = years < 3;
  const months = under3 ? years * 12 + input.months : years * 12; // months count only under 3
  const age = under3 ? months / 12 : years;
  const baby = age < 1;
  const checked = checkInput(input, baby);
  if (checked.problems.length) return { ok: false, input, problems: checked.problems };

  const lengthAssumed = baby && !checked.inches;
  const inches = lengthAssumed ? r1(typicalLengthIn(months)) : checked.inches;
  const lb = input.lb;
  const kg = lb < 44 ? r2(lb * ENERGY.kgPerLb) : r1(lb * ENERGY.kgPerLb);
  const cm = r1(inches * ENERGY.cmPerIn);
  const work = WORK.find((w) => w.id === input.work);
  const kind = age >= ENERGY.adultFrom ? "adult" : under3 ? "under3" : "child";

  // --- calories ---
  const energy = { kind };
  if (kind === "adult") {
    energy.resting = r0(restingCalories(sex, years, kg, cm));
    energy.factor = work.factor;
    energy.survive = r0(energy.resting * ENERGY.surviveFactor);
    energy.healthy = Math.max(energy.survive, r0(energy.resting * energy.factor));
  } else if (kind === "child") {
    energy.growth = growthOf(ENERGY.childGrowth, sex, years);
    energy.rowHealthy = ENERGY.child[sex][work.child];
    energy.rowInactive = ENERGY.child[sex].inactive;
    energy.healthy = eqTotal(energy.rowHealthy, years, cm, kg, energy.growth);
    energy.inactive = eqTotal(energy.rowInactive, years, cm, kg, energy.growth);
    energy.survive = Math.min(energy.inactive, energy.healthy);
  } else {
    energy.ageYears = r2(months / 12);
    energy.growth = growthOf(ENERGY.toddlerGrowth, sex, months);
    energy.row = ENERGY.toddler[sex];
    energy.healthy = eqTotal(energy.row, energy.ageYears, cm, kg, energy.growth);
    energy.survive = energy.healthy;
  }

  // --- protein, fat, carbohydrate ---
  const pk = PROTEIN_PER_KG.find((p) => age < p.to);
  const perKgSurvive = pk.survive === null ? pk.healthy : typeof pk.survive === "object" ? pk.survive[sex] : pk.survive;
  const share = SHARES.find((s) => age >= s.from && age < s.to) || null;
  const stage = stageIndex(age);
  const grams = (kcal, pct, per) => r0((kcal * pct) / 100 / per);
  const protein = {
    perKgSurvive,
    perKgHealthy: pk.healthy,
    survive: rg(kg * perKgSurvive),
    healthy: rg(kg * pk.healthy),
    top: share && { pct: share.protein[1], survive: grams(energy.survive, share.protein[1], KCAL_PER_G.protein), healthy: grams(energy.healthy, share.protein[1], KCAL_PER_G.protein) },
  };
  const fat = share
    ? {
      survive: grams(energy.survive, SURVIVE_FAT_SHARE, KCAL_PER_G.fat),
      pct: share.fat,
      healthy: share.fat.map((pct) => grams(energy.healthy, pct, KCAL_PER_G.fat)),
      floorPct: 100 - share.protein[1],
      floor: grams(energy.healthy, 100 - share.protein[1], KCAL_PER_G.fat),
    }
    : { table: BABY_FAT_G[stage] };
  const carb = share
    ? { least: CARB_G, pct: share.carb, range: share.carb.map((pct) => grams(energy.healthy, pct, KCAL_PER_G.carb)) }
    : { table: BABY_CARB_G[stage] };

  // --- water ---
  // The flat adult figure starts at 19, where the DRI's adult water figures start; an 18-year-old
  // still goes by weight. Never more to survive than is healthy.
  const water = { healthyL: driFor("water", sex, age), flat: age >= WATER.adultFrom };
  if (water.flat) water.surviveL = WATER.surviveAdultL.map((l) => Math.min(l, water.healthyL));
  else if (!baby) {
    water.fluid = fluidSteps(kg);
    water.byRuleL = r1(water.fluid.ml / 1000);
    water.surviveL = Math.min(water.byRuleL, water.healthyL);
  }

  // --- salt and the vitamins that go by calories ---
  const sodium = { healthy: driFor("sodium", sex, age), survive: kind === "adult" ? SALT.surviveAdultMg : null };
  const thiamin = { healthy: driFor("thiamin", sex, age) };
  const niacin = { healthy: driFor("niacin", sex, age) };
  if (!baby) {
    thiamin.byRule = r2((energy.survive / 1000) * SURVIVE.thiaminPer1000);
    thiamin.survive = Math.min(thiamin.byRule, thiamin.healthy);
    niacin.byRule = r1((energy.survive / 1000) * SURVIVE.niacinPer1000);
    niacin.survive = Math.min(niacin.byRule, niacin.healthy);
  }

  const plan = { ok: true, input, problems: [], sex, years, months, age, baby, under3, kind, stage, work, lengthAssumed, inches, lb, kg, cm, energy, protein, fat, carb, water, sodium, thiamin, niacin, share };
  plan.weight = healthyWeight(plan);
  plan.who = whoText(plan);
  plan.rows = needRows(plan);
  return plan;
}

// The healthy weight for the height (age 2 and up) or the age (under 2). Never fed back into the
// needs: those always use the weight typed.
export function healthyWeight({ sex, age, years, months, inches, lb }) {
  if (age < 2) {
    const kg = KG_FOR_AGE[sex][Math.min(months, KG_FOR_AGE[sex].length - 1)];
    const [lo, mid, hi] = kg.map((k) => r1(k * LB_PER_KG));
    return { kind: "baby", kg, lo, mid, hi, months, status: lb < lo ? "under" : lb > hi ? "over" : "in" };
  }
  const sq = r1(inches * inches);
  const bmi = (703 * lb) / sq;
  const at = (b) => r0((b * sq) / 703);
  if (age < ADULT_BMI.from) {
    const [, p5, p50, p85] = BMI_FOR_AGE[sex].find((r) => r[0] === years);
    return { kind: "child", sq, bmi: r1(bmi), bmiLow: p5, bmiMid: p50, bmiHigh: p85, lo: at(p5), mid: at(p50), hi: at(p85), status: bmi < p5 ? "under" : bmi < p85 ? "in" : "over" };
  }
  const lo = at(ADULT_BMI.low), hi = at(ADULT_BMI.high);
  const category = bmi < ADULT_BMI.low ? "underweight" : bmi < ADULT_BMI.overweight ? "a healthy weight" : bmi < ADULT_BMI.obesity ? "overweight" : "obesity";
  return { kind: "adult", sq, bmi: r1(bmi), bmiLow: ADULT_BMI.low, bmiHigh: ADULT_BMI.high, lo, hi, mid: r0((lo + hi) / 2), category, status: bmi < ADULT_BMI.low ? "under" : bmi < ADULT_BMI.overweight ? "in" : "over" };
}

// ---------- words ----------

const personWord = (p) => (p.kind === "adult" ? (p.sex === "male" ? "man" : "woman") : p.baby ? (p.sex === "male" ? "baby boy" : "baby girl") : p.sex === "male" ? "boy" : "girl");
export function ageText(p) {
  if (!p.under3) return plural(p.years, "year", "years");
  const y = Math.floor(p.months / 12), m = p.months % 12;
  if (!y) return m === 0 ? "newborn" : plural(m, "month", "months");
  return m ? `${plural(y, "year", "years")} ${plural(m, "month", "months")}` : plural(y, "year", "years");
}
export function heightText(inches) {
  const ft = Math.floor(inches / 12);
  const rest = r1(inches - ft * 12);
  return rest ? `${ft} ft ${fmt(rest)} in` : `${ft} ft`;
}
export function whoText(p) {
  const age = ageText(p);
  const size = p.baby
    ? `${p.lengthAssumed ? `about ${fmt(p.inches)} in long (typical; none entered)` : `${fmt(p.inches)} in long`}, ${fmt(p.lb)} lb`
    : `${heightText(p.inches)}, ${fmt(p.lb)} lb`;
  const who = age === "newborn" ? `a newborn ${p.sex === "male" ? "boy" : "girl"}` : `a ${personWord(p)} of ${age}`;
  return `For ${who}, ${size}${p.under3 ? "" : `, ${p.work.name.toLowerCase()} work`}.`;
}

const liters = (n) => `${fmt(n)} ${n === 1 ? "liter" : "liters"}`;
const amount = (n, unit) => `${fmt(n)} ${unit}`;

// The one list: each need with what it takes to survive and what's healthy. Cells are
// { main, sub }; a missing survival figure reads "No set figure".
export function needRows(plan, page = DIET_PAGE) {
  const { sex, age, baby, energy, protein, fat, carb, water, sodium, thiamin, niacin } = plan;
  const none = { main: page.noFigure };
  const both = (cell) => ({ survive: cell, healthy: cell });
  const dri = (key) => amount(driFor(key, sex, age), DRI[key].unit);
  const cells = {
    water: () => {
      if (baby) return both({ main: liters(water.healthyL), sub: flOzText(water.healthyL) });
      const healthy = { main: liters(water.healthyL), sub: cupsText(water.healthyL) };
      if (water.flat) return { survive: { main: `${fmt(water.surviveL[0])} to ${liters(water.surviveL[1])}`, sub: `${halves(water.surviveL[0] * WATER.cupsPerL)} to ${cupsText(water.surviveL[1])}` }, healthy };
      return { survive: { main: liters(water.surviveL), sub: cupsText(water.surviveL) }, healthy };
    },
    energy: () => (plan.under3
      ? both({ main: `${fmt(energy.healthy)} calories` })
      : { survive: { main: `${fmt(energy.survive)} calories` }, healthy: { main: `${fmt(energy.healthy)} calories`, sub: `${plan.work.name} work` } }),
    protein: () => (baby && protein.survive === protein.healthy
      ? both({ main: amount(protein.healthy, "g") })
      : { survive: { main: amount(protein.survive, "g") }, healthy: { main: `${amount(protein.healthy, "g")} or more` } }),
    proteinTop: () => (protein.top ? { survive: { main: amount(protein.top.survive, "g"), sub: `${protein.top.pct}% of survival calories` }, healthy: { main: amount(protein.top.healthy, "g"), sub: `${protein.top.pct}% of healthy calories` } } : null),
    fat: () => (fat.table ? both({ main: amount(fat.table, "g") }) : { survive: { main: amount(fat.survive, "g"), sub: `${SURVIVE_FAT_SHARE}% of survival calories` }, healthy: { main: `${fmt(fat.healthy[0])} to ${amount(fat.healthy[1], "g")}`, sub: `${fat.pct[0]} to ${fat.pct[1]}% of healthy calories` } }),
    carb: () => (carb.table ? both({ main: amount(carb.table, "g") }) : { survive: { main: "None", sub: "if fat fills the calories" }, healthy: { main: `${amount(carb.least, "g")} or more`, sub: `${carb.pct[0]} to ${carb.pct[1]}% of calories is ${fmt(carb.range[0])} to ${amount(carb.range[1], "g")}` } }),
    sodium: () => {
      const healthy = { main: amount(sodium.healthy, "mg"), sub: baby ? "" : tspText(sodium.healthy) };
      if (baby) return both(healthy);
      return { survive: sodium.survive ? { main: amount(sodium.survive, "mg"), sub: tspText(sodium.survive) } : none, healthy };
    },
    vitC: () => (baby ? both({ main: dri("vitC") }) : { survive: { main: amount(Math.min(SURVIVE.vitCMg, driFor("vitC", sex, age)), "mg") }, healthy: { main: dri("vitC") } }),
    thiamin: () => (baby ? both({ main: dri("thiamin") }) : { survive: { main: amount(thiamin.survive, "mg") }, healthy: { main: dri("thiamin") } }),
    niacin: () => (baby ? both({ main: dri("niacin") }) : { survive: { main: amount(niacin.survive, "mg") }, healthy: { main: dri("niacin") } }),
    vitD: () => {
      const cell = { main: dri("vitD"), sub: `${fmt(driFor("vitD", sex, age) * IU_PER_MCG_D)} IU` };
      return baby ? both(cell) : { survive: none, healthy: cell };
    },
    iodine: () => (baby ? both({ main: dri("iodine") }) : { survive: { main: `More than ${amount(SURVIVE.iodineMcg, "mcg")}` }, healthy: { main: dri("iodine") } }),
  };
  const tableOnly = (key) => (baby ? both({ main: dri(key) }) : { survive: none, healthy: { main: dri(key) } });

  const rows = [];
  for (const need of NEEDS) {
    const c = cells[need.id] ? cells[need.id]() : tableOnly(need.id);
    if (!c) continue;
    let note = need.note;
    if (need.id === "energy") note = plan.under3 ? need.babyNote : plan.kind === "child" ? need.childNote : need.note;
    else if (need.id === "water" && baby) note = age < 0.5 ? page.waterBabyNote : page.waterOlderBabyNote;
    else if (baby && need.babyNote) note = need.babyNote;
    if (need.id === "fat" && fat.floor !== undefined) note = `${note} ${need.floorNote.replace("{fatFloor}", fmt(fat.floor)).replace("{fatFloorPct}", String(fat.floorPct))}`;
    rows.push({ id: need.id, group: need.group, name: need.name, survive: c.survive, healthy: c.healthy, note });
  }
  return rows;
}

// ---------- the steps, with a person's own numbers ----------

const signed = (c) => `${c < 0 ? "−" : "+"} ${fmt(Math.abs(c))}`;
const eqText = (row, age, cm, kg, growth) => `${fmt(row[0])} ${signed(row[1])} × ${fmt(age)} ${signed(row[2])} × ${fmt(cm)} ${signed(row[3])} × ${fmt(kg)} + ${fmt(growth)} for growing`;
// The same sum with the words left in, for the method: "−447.51 + 3.68 × age + 13.01 × cm + 13.15 × kg".
const eqWords = (row) => `${fmt(row[0])} ${signed(row[1])} × age ${signed(row[2])} × cm ${signed(row[3])} × kg`;
const asShare = (pct) => (pct / 100).toFixed(2);
const restingWords = (sex, eq = ENERGY.adult) => `${eq.kg} × kg + ${eq.cm} × cm − ${eq.age} × age ${sex === "male" ? `+ ${eq.male}` : `− ${Math.abs(eq.female)}`}`;

// A baby's typical length as a sum: "19.6 + 1.5 × 3 + 0.8 × 1".
function typicalLengthSum(months, table = BABY_LENGTH) {
  const parts = [fmt(table.birthIn)];
  let from = 0;
  for (const [to, gain] of table.gains) {
    const n = within(months - from, 0, to - from);
    if (n > 0) parts.push(`${fmt(gain)} × ${fmt(n)}`);
    from = to;
  }
  return parts.join(" + ");
}

const workWord = (p) => p.work.name.toLowerCase();
const calorieLine = {
  resting: (p) => `Resting calories: ${ENERGY.adult.kg} × ${fmt(p.kg)} + ${ENERGY.adult.cm} × ${fmt(p.cm)} − ${ENERGY.adult.age} × ${p.years} ${p.sex === "male" ? `+ ${ENERGY.adult.male}` : `− ${Math.abs(ENERGY.adult.female)}`} = ${fmt(p.energy.resting)}.`,
  survive: (p) => `To survive: ${fmt(p.energy.resting)} × ${ENERGY.surviveFactor} = ${fmt(p.energy.survive)} calories.`,
  healthy: (p) => (p.kind === "adult"
    ? `Healthy, ${workWord(p)} work: ${fmt(p.energy.resting)} × ${p.energy.factor} = ${fmt(p.energy.healthy)} calories.`
    : `Healthy, ${workWord(p)} work: ${eqText(p.energy.rowHealthy, p.years, p.cm, p.kg, p.energy.growth)} = ${fmt(p.energy.healthy)} calories.`),
  inactive: (p) => `Not active: ${eqText(p.energy.rowInactive, p.years, p.cm, p.kg, p.energy.growth)} = ${fmt(p.energy.inactive)} calories.`,
};

// One person's sums for every step: { units: [lines], energy: [...], ... }, keyed like STEPS.
function stepLines(plan) {
  const { sex, lb, kg, cm, inches, input, energy, protein, fat, carb, water, sodium, thiamin, niacin, weight, baby } = plan;
  const L = {};

  L.units = [`Weight: ${fmt(lb)} lb × ${ENERGY.kgPerLb} = ${fmt(kg)} kg.`];
  if (plan.lengthAssumed) {
    L.units.push(plan.months === 0
      ? `Length: none entered, so use the typical length at birth, ${fmt(inches)} in. ${fmt(inches)} in × ${ENERGY.cmPerIn} = ${fmt(cm)} cm.`
      : `Length: none entered, so use the typical length at ${plural(plan.months, "month", "months")}: ${typicalLengthSum(plan.months)} = ${fmt(inches)} in. ${fmt(inches)} in × ${ENERGY.cmPerIn} = ${fmt(cm)} cm.`);
  } else {
    const ft = input.ft || 0, inch = input.inch || 0;
    const toInches = ft && inch ? `${ft} × 12 + ${fmt(inch)} = ${fmt(inches)} in. ` : ft ? `${ft} × 12 = ${fmt(inches)} in. ` : "";
    L.units.push(`${baby ? "Length" : "Height"}: ${toInches}${fmt(inches)} in × ${ENERGY.cmPerIn} = ${fmt(cm)} cm.`);
  }

  if (plan.kind === "adult") L.energy = [calorieLine.resting(plan), calorieLine.survive(plan), calorieLine.healthy(plan)];
  else if (plan.kind === "child") {
    L.energy = [calorieLine.inactive(plan), calorieLine.healthy(plan), energy.inactive > energy.healthy
      ? `To survive: the not-active sum came out higher, so use the healthy figure, ${fmt(energy.survive)} calories.`
      : `To survive: the not-active figure, ${fmt(energy.survive)} calories.`];
  } else {
    L.energy = [`Age in years: ${plan.months} months ÷ 12 = ${fmt(energy.ageYears)}.`, `Calories: ${eqText(energy.row, energy.ageYears, cm, kg, energy.growth)} = ${fmt(energy.healthy)}. One figure for both columns.`];
  }

  L.protein = [protein.survive === protein.healthy
    ? `Protein: ${fmt(kg)} kg × ${protein.perKgHealthy} = ${fmt(protein.healthy)} g.`
    : `Protein to survive: ${fmt(kg)} kg × ${protein.perKgSurvive} = ${fmt(protein.survive)} g. Healthy: ${fmt(kg)} × ${protein.perKgHealthy} = ${fmt(protein.healthy)} g.`];
  if (protein.top) {
    const s = asShare(protein.top.pct);
    L.protein.push(energy.survive === energy.healthy
      ? `Most protein: ${fmt(energy.healthy)} × ${s} ÷ 4 = ${fmt(protein.top.healthy)} g.`
      : `Most protein: ${fmt(energy.survive)} × ${s} ÷ 4 = ${fmt(protein.top.survive)} g on survival calories, ${fmt(energy.healthy)} × ${s} ÷ 4 = ${fmt(protein.top.healthy)} g on healthy calories.`);
  } else {
    L.protein.push("Most protein: no limit is set under 1 year. Breast milk or formula sets the amount.");
  }

  if (fat.table) {
    L.fat = [`Fat: ${fmt(fat.table)} g a day, read from the table for the age. The same for every baby.`];
    L.carb = [`Carbohydrate: ${fmt(carb.table)} g a day, read from the table for the age. The same for every baby.`];
  } else {
    L.fat = [
      `Fat to survive: ${fmt(energy.survive)} × ${asShare(SURVIVE_FAT_SHARE)} ÷ 9 = ${fmt(fat.survive)} g. Healthy: ${fmt(energy.healthy)} × ${asShare(fat.pct[0])} ÷ 9 = ${fmt(fat.healthy[0])} g, up to ${fmt(energy.healthy)} × ${asShare(fat.pct[1])} ÷ 9 = ${fmt(fat.healthy[1])} g.`,
      `Fat with no carbohydrate at all: ${fmt(energy.healthy)} × ${asShare(fat.floorPct)} ÷ 9 = at least ${fmt(fat.floor)} g.`,
    ];
    L.carb = [
      "Carbohydrate to survive: none, if protein and fat fill the calories.",
      `Carbohydrate, healthy: ${carb.least} g or more. ${fmt(energy.healthy)} × ${asShare(carb.pct[0])} ÷ 4 = ${fmt(carb.range[0])} g, up to ${fmt(energy.healthy)} × ${asShare(carb.pct[1])} ÷ 4 = ${fmt(carb.range[1])} g.`,
    ];
  }

  if (baby) {
    L.water = [`Water: ${liters(water.healthyL)} from the table for the age (× ${WATER.flOzPerL} = ${flOzText(water.healthyL)}), ${plan.age < 0.5 ? "all as breast milk or formula" : "from breast milk or formula, other drinks and food"}.`];
    L.salt = [`Salt: ${fmt(sodium.healthy)} mg of sodium from the table, from breast milk or formula. Add none.`];
  } else {
    L.water = [];
    if (water.flat) {
      const [lo, hi] = WATER.surviveAdultL;
      const held = water.surviveL[1] < hi ? ` No more than the healthy figure, so ${fmt(water.surviveL[0])} to ${fmt(water.surviveL[1])}.` : "";
      L.water.push(`Water to survive: ${fmt(lo)} to ${liters(hi)} for any adult.${held} In cups: × ${WATER.cupsPerL} = ${halves(water.surviveL[0] * WATER.cupsPerL)} to ${halves(water.surviveL[1] * WATER.cupsPerL)}.`);
    } else {
      const f = water.fluid;
      const sum = f.steps.map(([part, per]) => `${fmt(part)} kg × ${per}`).join(" + ");
      let line = `Water to survive, by weight (${fmt(kg)} kg): ${sum} = ${fmt(f.sum)} mL`;
      if (f.sum > f.ml) line += `, held to the most the rule allows, ${fmt(f.ml)} mL`;
      line += `, or ${liters(water.byRuleL)}`;
      if (water.byRuleL > water.surviveL) line += `. That's over the healthy figure, so use ${liters(water.surviveL)}`;
      L.water.push(`${line}. In cups: × ${WATER.cupsPerL} = ${halves(water.surviveL * WATER.cupsPerL)}.`);
    }
    L.water.push(`Healthy water: ${liters(water.healthyL)} from the table for the age × ${WATER.cupsPerL} = ${cupsText(water.healthyL)}.`);
    L.salt = [sodium.survive
      ? `Salt to survive: ${fmt(sodium.survive)} mg of sodium ÷ ${fmt(SALT.mgPerTsp)} = ${tspText(sodium.survive)}. Healthy: ${fmt(sodium.healthy)} ÷ ${fmt(SALT.mgPerTsp)} = ${tspText(sodium.healthy)}.`
      : `Salt, healthy: ${fmt(sodium.healthy)} mg of sodium from the table ÷ ${fmt(SALT.mgPerTsp)} = ${tspText(sodium.healthy)}. No survival figure is set for a child.`];
  }

  if (baby) L.vitamins = ["Every vitamin and mineral is read from the table for the age."];
  else {
    const capNote = (v) => (v.byRule > v.survive ? ` That's over the healthy figure, so use ${fmt(v.survive)} mg.` : "");
    L.vitamins = [
      `Thiamine to survive: ${fmt(energy.survive)} ÷ 1,000 × ${SURVIVE.thiaminPer1000} = ${fmt(thiamin.byRule)} mg.${capNote(thiamin)}`,
      `Niacin to survive: ${fmt(energy.survive)} ÷ 1,000 × ${SURVIVE.niacinPer1000} = ${fmt(niacin.byRule)} mg.${capNote(niacin)}`,
      `Vitamin C to survive is ${SURVIVE.vitCMg} mg and iodine more than ${SURVIVE.iodineMcg} mcg, whatever the size. The healthy amounts are read from the table for the age.`,
    ];
  }

  if (weight.kind === "baby") {
    L.weight = [
      `Read the weight table at ${plural(weight.months, "month", "months")}, ${sex === "male" ? "boys" : "girls"}: ${fmt(weight.kg[0])} to ${fmt(weight.kg[2])} kg, typical ${fmt(weight.kg[1])}.`,
      `In pounds (× ${LB_PER_KG}): ${fmt(weight.lo)} to ${fmt(weight.hi)} lb, typical ${fmt(weight.mid)}.`,
    ];
  } else {
    L.weight = [`Height times itself: ${fmt(inches)} × ${fmt(inches)} = ${fmt(weight.sq)}.`];
    if (weight.kind === "child") L.weight.push(`Healthy BMI for a ${sex === "male" ? "boy" : "girl"} of ${plan.years} (table): ${weight.bmiLow} to ${weight.bmiHigh}, typical ${weight.bmiMid}.`);
    L.weight.push(`Low end: ${weight.bmiLow} × ${fmt(weight.sq)} ÷ 703 = ${fmt(weight.lo)} lb. High end: ${weight.bmiHigh} × ${fmt(weight.sq)} ÷ 703 = ${fmt(weight.hi)} lb.`);
    L.weight.push(weight.kind === "child"
      ? `Typical: ${weight.bmiMid} × ${fmt(weight.sq)} ÷ 703 = ${fmt(weight.mid)} lb.`
      : `Middle: (${fmt(weight.lo)} + ${fmt(weight.hi)}) ÷ 2 = ${fmt(weight.mid)} lb.`);
    L.weight.push(`BMI now: 703 × ${fmt(lb)} ÷ ${fmt(weight.sq)} = ${fmt(weight.bmi, 1)}.`);
  }
  return L;
}

// [{ id, n, title, lines }]: one person's sums, step by step, numbered like the full method.
export function byHandSections(plan) {
  if (!plan.ok) return [];
  const L = stepLines(plan);
  return STEPS.map((s, i) => ({ id: s.id, n: i + 1, title: s.title, lines: L[s.id] }));
}

// For the examples in the full method: the calories for every kind of work, not only the one picked.
export function energyLinesEveryWork(input) {
  const plans = WORK.map((w) => dietPlan({ ...input, work: w.id }));
  const p = plans[0];
  if (p.kind === "under3") return stepLines(p).energy;
  if (p.kind === "adult") return [calorieLine.resting(p), calorieLine.survive(p), ...plans.map(calorieLine.healthy)];
  return [calorieLine.inactive(p).replace("Not active:", "Not active (to survive):"), ...plans.map(calorieLine.healthy)];
}

// ---------- the full method, for the screen and the paper copy ----------
// Every formula for every case (men and women, each kind of work, every age), in the order of STEPS,
// with the six example people worked under each step. Blocks use the report's shapes (js/report.js):
// { t: "p" | "note", runs }, { t: "table", head, rows, widths, size }. runs: a string, or
// [{ text, b }]. An example is a "p" block that also carries { ex: true, lead, lines } so the screen
// can set it apart and list its lines; the paper copy prints its runs.

const factorOf = (id) => WORK.find((w) => w.id === id).factor;
const bold = (text) => ({ text, b: true });
const lead = (strong, text = "") => ({ t: "p", runs: text ? [bold(strong), { text: ` ${text}` }] : [bold(strong)] });
const para = (text) => ({ t: "p", runs: text });
const stageCell = (key, i) => {
  const d = DRI[key];
  if (i < 4) return fmt(d.young[i]);
  const m = d.male[i - 4], f = d.female[i - 4];
  return m === f ? fmt(m) : `${fmt(m)} / ${fmt(f)}`;
};
const perKgText = (v) => (v === null ? "" : typeof v === "object" ? `${v.male} boys, ${v.female} girls` : String(v));
const growthLabels = { child: ["3 years", "4 to 8 years", "9 to 13 years", "14 to 18 years"], toddler: ["Under 3 months", "3 to 5 months", "6 to 11 months", "1 and 2 years"] };

// The six example people with their plans: [{ id, label, input, plan, about }].
export function exampleCast(list = EXAMPLE_PEOPLE) {
  return list.map((e) => {
    const plan = dietPlan(e.input);
    const size = plan.baby && plan.lengthAssumed ? "length not measured" : plan.baby ? `${fmt(plan.inches)} in long` : heightText(plan.inches);
    return { ...e, plan, about: `${ageText(plan)}, ${size}, ${fmt(plan.lb)} lb${plan.under3 ? "" : `, ${workWord(plan)} work`}` };
  });
}

// The method: [{ id, n, title, blocks }], the nine numbered steps and then two tables with no number
// (each need at a glance, and the six examples' finished lists).
export function dietGuide() {
  const cast = exampleCast();
  const lines = Object.fromEntries(cast.map((c) => [c.id, stepLines(c.plan)]));
  const examples = (stepId) => EXAMPLES_IN[stepId].map((id) => {
    const c = cast.find((x) => x.id === id);
    const ls = stepId === "energy" ? energyLinesEveryWork(c.input) : lines[id][stepId];
    return { t: "p", ex: true, lead: c.label, lines: ls, runs: [bold(`${c.label}. `), { text: ls.join(" ") }] };
  });
  const table = (head, rows, widths, size = "s") => ({ t: "table", head, rows, widths, size });
  const dTable = (keys, heads) => table(["Age", ...heads], STAGES.map((s, i) => [bold(s.label), ...keys.map((k) => stageCell(k, i))]), [86, ...keys.map(() => "*")]);
  const lb = (kg) => fmt(r1(kg * LB_PER_KG), 1);
  const [g3, g6] = BABY_LENGTH.gains;
  const gRest = BABY_LENGTH.gains[2];
  const childRows = [];
  for (const [sex, word] of [["male", "Boys"], ["female", "Girls"]]) {
    childRows.push([bold(`${word}, not active (to survive)`), eqWords(ENERGY.child[sex].inactive)]);
    for (const w of WORK) childRows.push([bold(`${word}, ${w.name.toLowerCase()} work`), eqWords(ENERGY.child[sex][w.child])]);
  }
  const shareRows = (fn, babies) => [[bold("Under 1 year"), ...babies], ...SHARES.map((s) => [bold(s.label), ...fn(s)])];
  const top = SURVIVE_FAT_SHARE;

  const blocks = {
    units: [
      lead(`Kilograms = pounds × ${ENERGY.kgPerLb}. Centimeters = inches × ${ENERGY.cmPerIn}.`, "Height in inches = feet × 12, plus the inches left over."),
      para(DIET_PAGE.roundingNote),
      lead("A baby's length, if it can't be measured:", `${BABY_LENGTH.birthIn} in at birth, plus ${g3[1]} in for each month up to ${g3[0]}, ${g6[1]} in for each month from ${g3[0]} to ${g6[0]}, and ${gRest[1]} in for each month after that.`),
      para("Six made-up people are worked through under every step, one for each way the sums go:"),
      table(["The six examples", "Kilograms", "Centimeters"], cast.map((c) => [bold(`${c.label}: ${c.about}`), lines[c.id].units[0].replace(/^Weight: /, ""), lines[c.id].units[1].replace(/^(Height|Length): /, "").replace(/^n/, "N")]), [150, 130, "*"]),
    ],
    energy: [
      lead("Age 18 and up.", "First the resting calories, then multiply."),
      table(["Resting calories", "Sum"], [[bold("Men"), restingWords("male")], [bold("Women"), restingWords("female")]], [100, "*"]),
      table(["Then, for", "Resting calories ×", "What it means"], [[bold("To survive"), String(ENERGY.surviveFactor), "Resting and moving about a little: no work, no cooking. Not safe for long."], ...WORK.map((w) => [bold(`Healthy, ${w.name.toLowerCase()} work`), String(w.factor), w.hint])], [130, 90, "*"]),
      ...examples("energy").slice(0, 2),
      lead("Ages 3 to 17.", "Work the sum for the child's sex and work, then add the calories for growing. The not-active sum is the survival figure. If it comes out higher than the work sum, use the work sum for both. Age is in whole years."),
      table(["Ages 3 to 17", "Sum, before growing"], childRows, [170, "*"]),
      table(["Then add for growing", "Boys", "Girls"], ENERGY.childGrowth.map((g, i) => [bold(growthLabels.child[i]), String(g[1]), String(g[2])]), [170, "*", "*"]),
      ...examples("energy").slice(2, 4),
      lead("Under 3 years.", "One sum whatever the child does, used in both columns. Age in years = months ÷ 12."),
      table(["Under 3", "Sum, before growing"], [[bold("Boys"), eqWords(ENERGY.toddler.male)], [bold("Girls"), eqWords(ENERGY.toddler.female)]], [100, "*"]),
      table(["Then add for growing", "Boys", "Girls"], ENERGY.toddlerGrowth.map((g, i) => [bold(growthLabels.toddler[i]), String(g[1]), String(g[2])]), [170, "*", "*"]),
      ...examples("energy").slice(4),
    ],
    protein: [
      lead("Grams of protein = kilograms × the number for the age.", "To survive is the average need, enough for half of people. Healthy is enough for nearly everyone."),
      table(["Age", "To survive, g per kg", "Healthy, g per kg"], PROTEIN_PER_KG.map((p) => [bold(p.label), perKgText(p.survive === null ? p.healthy : p.survive), String(p.healthy)]), [110, "*", "*"]),
      lead("The most protein in a day = calories × the share ÷ 4.", "Work it on the survival calories and again on the healthy calories. Past it comes rabbit starvation: nausea, diarrhea and, if it goes on, death."),
      table(["Age", "The most protein, grams"], shareRows((s) => [`calories × ${asShare(s.protein[1])} ÷ 4`], ["No limit set. Breast milk or formula sets the amount."]), [110, "*"]),
      ...examples("protein"),
    ],
    fat: [
      lead(`To survive, from age 1 = survival calories × ${asShare(top)} ÷ 9.`, "Relief rations are planned to this share."),
      lead("Healthy = healthy calories × the low share ÷ 9, up to × the high share ÷ 9."),
      table(["Age", "Healthy fat, grams", "With no carbohydrate, at least"], shareRows((s) => [`calories × ${asShare(s.fat[0])} ÷ 9, up to calories × ${asShare(s.fat[1])} ÷ 9`, `calories × ${asShare(100 - s.protein[1])} ÷ 9`], [`${BABY_FAT_G[0]} g a day to 6 months, ${BABY_FAT_G[1]} g from 7 to 12 months`, "From breast milk or formula"]), [110, "*", 150]),
      para("The last column is for eating only meat and fish: fat has to supply every calorie that protein isn't allowed to."),
      ...examples("fat"),
    ],
    carb: [
      lead("To survive: none,", "if protein and fat fill the calories."),
      lead(`Healthy, from age 1: ${CARB_G} g or more.`, `The healthy share is calories × ${asShare(SHARES[0].carb[0])} ÷ 4, up to calories × ${asShare(SHARES[0].carb[1])} ÷ 4, at every age.`),
      lead("Under 1 year:", `${BABY_CARB_G[0]} g a day to 6 months, ${BABY_CARB_G[1]} g from 7 to 12 months, from breast milk or formula.`),
      ...examples("carb"),
    ],
    water: [
      lead(`To survive, age ${WATER.adultFrom} and up: ${WATER.surviveAdultL[0]} to ${WATER.surviveAdultL[1]} liters,`, "whatever the size, and never more than the healthy figure."),
      lead(`To survive, ages 1 to ${WATER.adultFrom - 1}, by weight:`, `100 mL for each of the first 10 kg, plus 50 mL for each of the next 10 kg, plus 20 mL for each kg after that. No more than ${fmt(WATER.childMaxMl)} mL, and never more than the healthy figure. 1,000 mL = 1 liter.`),
      lead("Under 1 year:", "the healthy figure in both columns, as breast milk or formula. No plain water under 6 months."),
      lead("Healthy:", `read from the table. 1 liter = ${WATER.cupsPerL} cups = ${WATER.flOzPerL} fl oz.`),
      table(["Age", "Males, liters", "Females, liters"], STAGES.map((s, i) => [bold(s.label), fmt(i < 4 ? DRI.water.young[i] : DRI.water.male[i - 4]), fmt(i < 4 ? DRI.water.young[i] : DRI.water.female[i - 4])]), [110, "*", "*"]),
      ...examples("water"),
    ],
    salt: [
      lead(`Teaspoons of salt = milligrams of sodium ÷ ${fmt(SALT.mgPerTsp)}.`),
      lead(`To survive, age ${ENERGY.adultFrom} and up: about ${SALT.surviveAdultMg} mg of sodium,`, `${tspText(SALT.surviveAdultMg)}. No figure is set for children. Hard sweating loses more.`),
      lead("Healthy:", "read from the table. Under 1 year it comes from breast milk or formula: add none."),
      table(["Age", "Sodium, mg", "About this much salt"], STAGES.map((s, i) => { const mg = i < 4 ? DRI.sodium.young[i] : DRI.sodium.male[i - 4]; return [bold(s.label), fmt(mg), i < 2 ? "From breast milk or formula" : tspText(mg).replace(/^about /, "").replace(/ of salt$/, "")]; }), [110, "*", "*"]),
      ...examples("salt"),
    ],
    vitamins: [
      lead("To survive, from age 1,", "and never more than the healthy amount:"),
      table(["Need", "To survive"], [
        [bold("Vitamin C"), `${SURVIVE.vitCMg} mg`],
        [bold("Thiamine (vitamin B1)"), `survival calories ÷ 1,000 × ${SURVIVE.thiaminPer1000} mg`],
        [bold("Niacin (vitamin B3)"), `survival calories ÷ 1,000 × ${SURVIVE.niacinPer1000} mg`],
        [bold("Iodine"), `more than ${SURVIVE.iodineMcg} mcg`],
        [bold("Vitamins A, D and B12, folate, iron, calcium"), "No set figure. Aim for the healthy amount when you can."],
      ], [190, "*"]),
      lead("Healthy, and both columns under 1 year:", "read from the tables. Where there are two numbers, the first is for males and the second for females."),
      dTable(["vitC", "thiamin", "niacin", "vitA", "vitD"], ["Vitamin C, mg", "Thiamine, mg", "Niacin, mg", "Vitamin A, mcg", "Vitamin D, mcg"]),
      dTable(["b12", "folate", "iron", "calcium", "iodine"], ["B12, mcg", "Folate, mcg", "Iron, mg", "Calcium, mg", "Iodine, mcg"]),
      para(`Vitamin D: 1 mcg = ${IU_PER_MCG_D} IU. ${DIET_PAGE.notCovered}`),
      ...examples("vitamins"),
    ],
    weight: [
      lead(`Age ${ADULT_BMI.from} and up, men and women alike.`, `Low end = ${ADULT_BMI.low} × inches × inches ÷ 703. High end = ${ADULT_BMI.high} × inches × inches ÷ 703. Middle = (low + high) ÷ 2.`),
      lead("BMI = 703 × pounds ÷ inches ÷ inches.", `Under ${ADULT_BMI.low} is underweight, ${ADULT_BMI.low} to under ${ADULT_BMI.overweight} a healthy weight, ${ADULT_BMI.overweight} to under ${ADULT_BMI.obesity} overweight, and ${ADULT_BMI.obesity} or more obesity.`),
      lead(`Ages 2 to ${ADULT_BMI.from - 1}.`, "The same sum with the low and high BMI for the age and sex: weight in pounds = BMI × inches × inches ÷ 703. Low to high is the range the CDC growth charts count as a healthy weight."),
      table(["Age", "Boys: low BMI", "Typical", "High", "Girls: low BMI", "Typical", "High"], BMI_FOR_AGE.male.map((m, i) => { const f = BMI_FOR_AGE.female[i]; return [bold(String(m[0])), String(m[1]), String(m[2]), String(m[3]), String(f[1]), String(f[2]), String(f[3])]; }), [40, "*", "*", "*", "*", "*", "*"]),
      lead("Under 2.", `Read the weight for the age in months. The chart goes by age, not length. Nearly all healthy babies (94 in 100) fall between low and high. The chart is in kilograms; the pounds here are kilograms × ${LB_PER_KG}.`),
      table(["Age in months", "Boys: low, lb", "Typical", "High", "Girls: low, lb", "Typical", "High"], KG_FOR_AGE.male.map((m, i) => { const f = KG_FOR_AGE.female[i]; return [bold(String(i)), lb(m[0]), lb(m[1]), lb(m[2]), lb(f[0]), lb(f[1]), lb(f[2])]; }), [70, "*", "*", "*", "*", "*", "*"]),
      ...examples("weight"),
    ],
  };

  const finished = (col) => table(["Each day", ...cast.map((c) => c.label)], NEEDS.map((n) => [bold(n.name), ...cast.map((c) => { const r = c.plan.rows.find((x) => x.id === n.id); return r ? r[col].main : "No limit set"; })]), [84, ...cast.map(() => "*")], "xs");
  return [
    ...STEPS.map((s, i) => ({ id: s.id, n: i + 1, title: s.title, blocks: blocks[s.id] })),
    {
      id: "glance",
      n: null,
      title: "Each need at a glance",
      blocks: [
        table(["Need", "To survive", "Why it matters"], NEEDS.map((n) => [bold(n.name), n.rule, n.note]), [86, 130, "*"]),
        { t: "note", runs: `${DIET_PAGE.noFigureHint} ${DIET_PAGE.babyLine}` },
      ],
    },
    {
      id: "answers",
      n: null,
      title: "The six examples, finished",
      blocks: [
        para("Work an example yourself, then check it here. To survive:"),
        finished("survive"),
        para("Healthy:"),
        finished("healthy"),
      ],
    },
  ];
}

// ---------- HTML ----------

function runsHtml(runs) {
  if (typeof runs === "string") return esc(runs);
  return runs.map((r) => (r.b ? `<b>${esc(r.text)}</b>` : esc(r.text))).join("");
}
const cellText = (c) => (typeof c === "string" ? esc(c) : runsHtml([c]));

export function blocksHtml(blocks) {
  return blocks.map((bk) => {
    switch (bk.t) {
      case "p":
        if (bk.ex) return `<div class="ltd-ex"><p class="ltd-ex-who">${esc(bk.lead)}</p><ul>${bk.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`;
        return `<p>${runsHtml(bk.runs)}</p>`;
      case "note": return `<p class="ltd-note">${runsHtml(bk.runs)}</p>`;
      case "ul": case "ol": return `<${bk.t}>${bk.items.map((it) => `<li>${runsHtml(it)}</li>`).join("")}</${bk.t}>`;
      case "table":
        return `<div class="table-scroll"><table class="data ltd-table"><thead><tr>${bk.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${bk.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${cellText(c).replace(/<\/?b>/g, "")}</th>` : `<td>${cellText(c)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
      default: return "";
    }
  }).join("");
}

const valueHtml = (c, label, cls) => `<td class="${cls}" data-label="${esc(label)}"><span class="ltd-val">${esc(c.main)}</span>${c.sub ? `<span class="ltd-sub">${esc(c.sub)}</span>` : ""}</td>`;

export function weightHtml(plan, page = DIET_PAGE) {
  const w = plan.weight;
  const him = plan.sex === "male" ? "his" : "her";
  let range, detail;
  if (w.kind === "baby") {
    range = `${fmt(w.lo)} to ${fmt(w.hi)} lb`;
    const where = { under: "under that range", in: "in that range", over: "over that range" }[w.status];
    detail = `For a ${plan.sex === "male" ? "boy" : "girl"} of ${plan.months === 0 ? "0 months (a newborn)" : plural(plan.months, "month", "months")}. Typical: ${fmt(w.mid)} lb. ${fmt(plan.lb)} lb is ${where}. A baby's chart goes by age, not length.`;
  } else if (w.kind === "child") {
    range = `${fmt(w.lo)} to ${fmt(w.hi)} lb`;
    const where = { under: `under the healthy range for ${him} age`, in: `in the healthy range for ${him} age`, over: `over the healthy range for ${him} age` }[w.status];
    detail = `For ${heightText(plan.inches)} at ${plan.years}. Typical: ${fmt(w.mid)} lb. At ${fmt(plan.lb)} lb the BMI is ${fmt(w.bmi, 1)}, ${where} (${w.bmiLow} to ${w.bmiHigh}).`;
  } else {
    range = `${fmt(w.lo)} to ${fmt(w.hi)} lb`;
    detail = `For ${heightText(plan.inches)}. Middle of the range: ${fmt(w.mid)} lb. At ${fmt(plan.lb)} lb the BMI is ${fmt(w.bmi, 1)}, which the CDC calls ${w.category}.`;
  }
  const use = w.status === "in" ? "" : `<button type="button" class="btn btn-quiet ltd-use" data-diet-use="${esc(String(w.mid))}">Use ${esc(fmt(w.mid))} lb as the weight</button>`;
  return `
    <div class="ltd-card ltd-weight">
      <h4 class="ltd-out-h">${esc(page.weightHeading)}</h4>
      <p class="ltd-big">${esc(range)}</p>
      <p>${esc(detail)}</p>
      <p class="ltd-hint">${esc(page.weightHint)}</p>
      ${use}
    </div>`;
}

export function resultsHtml(plan, page = DIET_PAGE) {
  if (!plan.ok) {
    return `<ul class="ltd-problems">${plan.problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`;
  }
  let body = "";
  for (const g of GROUPS) {
    const rows = plan.rows.filter((r) => r.group === g.id);
    if (!rows.length) continue;
    body += `<tr class="ltd-group"><th scope="colgroup" colspan="3">${esc(g.name)}</th></tr>`;
    body += rows.map((r) => `
          <tr data-need="${esc(r.id)}">
            <th scope="row"><span class="ltd-name">${esc(r.name)}</span><span class="ltd-why">${esc(r.note)}</span></th>
            ${valueHtml(r.survive, page.surviveHead, "ltd-col-s")}${valueHtml(r.healthy, page.healthyHead, "ltd-col-h")}
          </tr>`).join("");
  }
  const hand = byHandSections(plan).map((s) => `
        <h5 class="ltd-hand-h"><span class="ltd-step-n">Step ${s.n}</span> ${esc(s.title)}</h5>
        <ul class="ltd-lines">${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("");
  return `
    <p class="ltd-for">${esc(plan.who)}</p>
    <div class="ltd-card">
      <table class="ltd-needs">
        <caption>${esc(page.listCaption)}</caption>
        <thead><tr><th scope="col">Need</th><th scope="col" class="ltd-col-s">${esc(page.surviveHead)}</th><th scope="col" class="ltd-col-h">${esc(page.healthyHead)}</th></tr></thead>
        <tbody>${body}
        </tbody>
      </table>
      <p class="ltd-hint">${esc(plan.baby ? page.babyLine : page.noFigureHint)} ${esc(page.notCovered)}</p>
    </div>
    <div class="ltd-below">
      ${weightHtml(plan, page)}
      <div class="ltd-card ltd-steps">
        <h4 class="ltd-out-h">${esc(page.byHandHeading)}</h4>
        <p class="ltd-hint ltd-hand-hint">${esc(page.byHandHint)}</p>${hand}
      </div>
    </div>`;
}

const choice = (name, value, label, sub, checked) => `
          <label class="ltd-choice"><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}>
            <span><b>${esc(label)}</b>${sub ? `<span class="ltd-choice-sub">${esc(sub)}</span>` : ""}</span></label>`;
const box = (id, name, value, unit, label, { step = "any", max = "" } = {}) => `
              <span class="ltd-unit"><input type="number" id="${id}" name="${name}" inputmode="decimal" min="0"${max ? ` max="${max}"` : ""} step="${step}" value="${esc(value === null ? "" : String(value))}" aria-label="${esc(label)}"><span aria-hidden="true">${esc(unit)}</span></span>`;

export function renderDiet(input = DEFAULT_INPUT, page = DIET_PAGE) {
  const inp = cleanInput(input);
  const plan = dietPlan(inp);
  const people = dietPeople();
  const fill = people.length ? `
          <div class="ltd-fill" role="group" aria-labelledby="ltd-fill-label">
            <span class="field-label" id="ltd-fill-label">${esc(page.fillLabel)}</span>
            <div class="ltd-chips">${people.map((p, i) => `<button type="button" class="ltd-chip" data-diet-person="${i}">${esc(p.name)}</button>`).join("")}</div>
          </div>` : "";
  const guide = dietGuide().map((s) => `
        <section class="ltd-step ltd-card" id="ltd-step-${esc(s.id)}" aria-labelledby="ltd-step-${esc(s.id)}-h">
          <h4 class="ltd-step-h" id="ltd-step-${esc(s.id)}-h" tabindex="-1">${s.n ? `<span class="ltd-step-n">Step ${s.n}</span> ` : ""}${esc(s.title)}</h4>
          ${blocksHtml(s.blocks)}
        </section>`).join("");
  // No "#" links here (the page frame reads any hash as the Short Term tab), so the jump row is buttons.
  const jump = dietGuide().map((s) => `<button type="button" class="ltd-jump-btn" data-diet-goto="${esc(s.id)}">${s.n ? `<span class="ltd-jump-n">${s.n}</span> ` : ""}${esc(s.title)}</button>`).join("");
  return `
    <section class="ltd" aria-labelledby="ltd-heading">
      <h2 id="ltd-heading" class="section-title">${esc(page.heading)}</h2>
      <p class="muted ltd-intro">${esc(page.intro)}</p>

      <form class="ltd-form ltd-card" data-diet-form novalidate>
          <h3 class="ltd-h3">${esc(page.formHeading)}</h3>${fill}
          <fieldset class="ltd-set">
            <legend class="field-label">${esc(page.sexLabel)}</legend>
            <div class="ltd-two">${choice("ltd-sex", "male", "Male", "", inp.sex === "male")}${choice("ltd-sex", "female", "Female", "", inp.sex === "female")}
            </div>
          </fieldset>
          <fieldset class="ltd-set">
            <legend class="field-label">${esc(page.ageLabel)}</legend>
            <div class="ltd-two">${box("ltd-years", "years", inp.years, "years", "Age in years", { step: "1" })}${box("ltd-months", "months", inp.months, "months", "Months past the last birthday", { step: "1", max: "11" })}
            </div>
            <span class="field-hint">${esc(page.ageHint)}</span>
          </fieldset>
          <fieldset class="ltd-set">
            <legend class="field-label">${esc(page.heightLabel)}</legend>
            <div class="ltd-two">${box("ltd-ft", "ft", inp.ft, "ft", "Height: feet", { step: "1" })}${box("ltd-inch", "inch", inp.inch, "in", "Height: inches")}
            </div>
            <span class="field-hint">${esc(page.heightHint)}</span>
          </fieldset>
          <fieldset class="ltd-set">
            <legend class="field-label">${esc(page.weightLabel)}</legend>${box("ltd-lb", "lb", inp.lb, "lb", "Weight in pounds")}
          </fieldset>
          <fieldset class="ltd-set ltd-work">
            <legend class="field-label">${esc(page.workLabel)}</legend>
            <div class="ltd-work-choices">${WORK.map((w) => choice("ltd-work", w.id, w.name, w.hint, w.id === inp.work)).join("")}
            </div>
            <span class="field-hint">${esc(page.workHint)}</span>
          </fieldset>
      </form>
      <div class="ltd-out" data-diet-out aria-live="polite">${resultsHtml(plan, page)}</div>

      <section class="ltd-hand" aria-labelledby="ltd-hand-heading">
        <h3 id="ltd-hand-heading" class="ltd-h3">${esc(page.guideHeading)}</h3>
        <p class="ltd-hint">${esc(page.guideHint)}</p>
        <div class="ltd-jump" role="group" aria-label="${esc(page.jumpLabel)}">${jump}</div>
        <div class="ltd-guide">${guide}
        </div>
      </section>

      <div class="ltd-sections">
        <details class="ltm-notes ltd-sec" id="ltd-sec-sources">
          <summary>Sources</summary>
          <ul class="ltd-sources">${DIET_SOURCES.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>
          <p class="ltd-hint">Checked ${esc(niceDate(DIET_CHECKED))}.</p>
        </details>
      </div>
    </section>`;
}

// ---------- paper copy ----------

// Blank worksheets for the paper copy, one for each way the sums go: [{ title, rows: [[step, sum, blanks]] }].
export function worksheets() {
  const b = "________";
  const kg = ["1", `Pounds × ${ENERGY.kgPerLb} = kilograms`, `${b} kg`];
  const cm = ["1", `Feet × 12 + inches = inches. Inches × ${ENERGY.cmPerIn} = centimeters`, `${b} in   ${b} cm`];
  const vit = (cal) => ["8", `${cal} ÷ 1,000 × ${SURVIVE.thiaminPer1000} = thiamine to survive. ${cal} ÷ 1,000 × ${SURVIVE.niacinPer1000} = niacin to survive`, `${b} mg   ${b} mg`];
  const fatSurvive = asShare(SURVIVE_FAT_SHARE);
  const [toddler, child, adult] = SHARES;
  return [
    {
      title: `Worksheet: age ${ENERGY.adultFrom} and up`,
      rows: [
        kg, cm,
        ["2", `${restingWords("male")} for a man, or ${restingWords("female").replace(/^.* − 161$/, "− 161 instead of + 5")} for a woman = resting calories`, b],
        ["2", `Resting × ${ENERGY.surviveFactor} = calories to survive`, b],
        ["2", `Resting × ${factorOf("light")} (light work), ${factorOf("moderate")} (moderate) or ${factorOf("heavy")} (heavy) = healthy calories`, b],
        ["3", "kg × 0.66 = protein to survive. kg × 0.8 = healthy protein", `${b} g   ${b} g`],
        ["3", `Healthy calories × ${asShare(adult.protein[1])} ÷ 4 = the most protein`, `${b} g`],
        ["4", `Survival calories × ${fatSurvive} ÷ 9 = fat to survive`, `${b} g`],
        ["4", `Healthy calories × ${asShare(adult.fat[0])} ÷ 9, and × ${asShare(adult.fat[1])} ÷ 9 = healthy fat`, `${b} to ${b} g`],
        ["4", `Healthy calories × ${asShare(100 - adult.protein[1])} ÷ 9 = the least fat with no carbohydrate`, `${b} g`],
        ["5", `Healthy calories × ${asShare(adult.carb[0])} ÷ 4, and × ${asShare(adult.carb[1])} ÷ 4 = healthy carbohydrate`, `${b} to ${b} g`],
        ["6", `Water to survive: ${WATER.surviveAdultL[0]} to ${WATER.surviveAdultL[1]} liters. Healthy: from the table`, `${b} liters`],
        ["7", `Healthy sodium from the table ÷ ${fmt(SALT.mgPerTsp)} = teaspoons of salt`, `${b} tsp`],
        vit("Survival calories"),
        ["9", "Inches × inches ÷ 703 = (keep this number)", b],
        ["9", `That number × ${ADULT_BMI.low}, and × ${ADULT_BMI.high} = healthy weight (to age 19, use the BMI table)`, `${b} to ${b} lb`],
      ],
    },
    {
      title: `Worksheet: ages 3 to ${ENERGY.adultFrom - 1}`,
      rows: [
        kg, cm,
        ["2", "The not-active sum for the sex, plus growing = calories to survive", b],
        ["2", "The sum for the sex and the work, plus growing = healthy calories", b],
        ["3", "kg × the survive number for the age. kg × the healthy number for the age", `${b} g   ${b} g`],
        ["3", `Healthy calories × ${asShare(child.protein[1])} ÷ 4 = the most protein (age 3: × ${asShare(toddler.protein[1])})`, `${b} g`],
        ["4", `Survival calories × ${fatSurvive} ÷ 9 = fat to survive`, `${b} g`],
        ["4", `Healthy calories × ${asShare(child.fat[0])} ÷ 9, and × ${asShare(child.fat[1])} ÷ 9 = healthy fat (age 3: × ${asShare(toddler.fat[0])} and × ${asShare(toddler.fat[1])})`, `${b} to ${b} g`],
        ["5", `Healthy calories × ${asShare(child.carb[0])} ÷ 4, and × ${asShare(child.carb[1])} ÷ 4 = healthy carbohydrate`, `${b} to ${b} g`],
        ["6", `First 10 kg × 100 + next 10 kg × 50 + the rest × 20 = water to survive, in mL (${fmt(WATER.childMaxMl)} at most)`, `${b} mL`],
        ["7", `Healthy sodium from the table ÷ ${fmt(SALT.mgPerTsp)} = teaspoons of salt`, `${b} tsp`],
        vit("Survival calories"),
        ["9", "Low BMI for the age × inches × inches ÷ 703, then the same with the high BMI = healthy weight", `${b} to ${b} lb`],
      ],
    },
    {
      title: "Worksheet: under 3",
      rows: [
        kg,
        ["1", `Inches × ${ENERGY.cmPerIn} = centimeters (under 1 year, the typical length if it can't be measured)`, `${b} cm`],
        ["2", "Months ÷ 12 = age in years", b],
        ["2", "The sum for the sex, plus growing = calories, for both columns", b],
        ["3", "kg × the number for the age = protein (two numbers from 7 months)", `${b} g   ${b} g`],
        ["3", `From 1 year: calories × ${asShare(toddler.protein[1])} ÷ 4 = the most protein`, `${b} g`],
        ["4", `From 1 year: calories × ${fatSurvive} ÷ 9 = fat to survive. Calories × ${asShare(toddler.fat[0])} ÷ 9, and × ${asShare(toddler.fat[1])} ÷ 9 = healthy fat`, `${b} g   ${b} to ${b} g`],
        ["5", `From 1 year: calories × ${asShare(toddler.carb[0])} ÷ 4, and × ${asShare(toddler.carb[1])} ÷ 4 = healthy carbohydrate`, `${b} to ${b} g`],
        ["6", "From 1 year: first 10 kg × 100 + the rest × 50 = water to survive, in mL", `${b} mL`],
        vit("From 1 year: calories"),
        ["9", "Under 2: read the weight table. From 2: BMI for the age × inches × inches ÷ 703", `${b} to ${b} lb`],
        ["", "Under 1 year: fat, carbohydrate, water, salt, vitamins and minerals are read straight from the tables.", ""],
      ],
    },
  ];
}

export function dietBlocks() {
  const h3 = (text) => ({ t: "h3", text });
  const out = [{ t: "part", text: "Diet: what a person needs each day" }];
  out.push({ t: "p", runs: "The least to stay alive and the healthy amount of water, calories, protein, fat, carbohydrate, salt and the vitamins and minerals that matter most, for anyone from a newborn up. The nine steps below are the whole method: every formula for men and women, for light, moderate and heavy work, and for every age, with six worked examples and blank worksheets at the end. They are what the website's calculator does, so you can work out anyone's needs without it." });

  for (const s of dietGuide()) {
    out.push(h3(s.n ? `Step ${s.n}. ${s.title}` : s.title));
    // The paper copy prints an example's runs; the screen-only fields are dropped.
    out.push(...s.blocks.map((bk) => (bk.ex ? { t: "p", runs: bk.runs } : bk)));
  }

  for (const w of worksheets()) {
    out.push(h3(w.title));
    out.push({ t: "table", head: ["Step", "Sum", "Your numbers"], rows: w.rows, widths: [28, "*", 150], size: "s" });
  }

  out.push(h3("Sources"));
  out.push({ t: "ul", items: DIET_SOURCES.map(([title, url]) => [{ text: title, link: url }, { text: ` (${url})` }]) });
  out.push({ t: "note", runs: `Checked ${niceDate(DIET_CHECKED)}.` });
  return out;
}

// ---------- browser ----------

function readInput() {
  try {
    const saved = localStorage.getItem(STORE);
    return cleanInput(saved ? JSON.parse(saved) : DEFAULT_INPUT);
  } catch { return cleanInput(DEFAULT_INPUT); }
}
function saveInput(input) {
  try { localStorage.setItem(STORE, JSON.stringify(input)); } catch { /* private mode */ }
}

export function initialInput() {
  return typeof localStorage === "undefined" ? cleanInput(DEFAULT_INPUT) : readInput();
}

export function createDiet(panel) {
  const form = panel.querySelector("[data-diet-form]");
  const out = panel.querySelector("[data-diet-out]");
  if (!form || !out) return { refresh() {}, destroy() {} };
  const people = dietPeople();

  const read = () => {
    const data = new FormData(form);
    return cleanInput({ sex: data.get("ltd-sex"), years: data.get("years"), months: data.get("months"), ft: data.get("ft"), inch: data.get("inch"), lb: data.get("lb"), work: data.get("ltd-work") });
  };
  const draw = () => {
    const input = read();
    out.innerHTML = resultsHtml(dietPlan(input));
    saveInput(input);
  };
  // Put a set of inputs into the form (one of the tab's saved people), then redraw.
  const fill = (input) => {
    for (const key of ["years", "months", "ft", "inch", "lb"]) form.elements[key].value = input[key] === null ? "" : String(input[key]);
    for (const [name, value] of [["ltd-sex", input.sex], ["ltd-work", input.work]]) {
      for (const radio of form.querySelectorAll(`input[name="${name}"]`)) radio.checked = radio.value === value;
    }
    draw();
  };
  const onClick = (e) => {
    const person = e.target.closest("[data-diet-person]");
    if (person) {
      const p = people[Number(person.dataset.dietPerson)];
      if (p) fill(p.input);
      return;
    }
    const use = e.target.closest("[data-diet-use]");
    if (use) {
      form.elements.lb.value = use.dataset.dietUse;
      draw();
      form.elements.lb.focus();
      return;
    }
    // Jump to a step of the full method: scroll its card to the top and put focus on its heading.
    const go = e.target.closest("[data-diet-goto]");
    const head = go && panel.querySelector(`#ltd-step-${go.dataset.dietGoto}-h`);
    if (head) {
      head.scrollIntoView({ block: "start" });
      head.focus({ preventScroll: true });
    }
  };

  const stop = (e) => e.preventDefault();
  form.addEventListener("input", draw);
  form.addEventListener("change", draw);
  form.addEventListener("submit", stop);
  panel.addEventListener("click", onClick);
  draw();
  return {
    refresh() {},
    destroy() {
      form.removeEventListener("input", draw);
      form.removeEventListener("change", draw);
      form.removeEventListener("submit", stop);
      panel.removeEventListener("click", onClick);
    },
  };
}
