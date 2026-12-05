// The Diet view: a calculator for one person (sex, age, height, weight, daily work) that gives the
// least to stay alive and the healthy amount of water, calories, protein, fat, carbohydrate, salt
// and the vitamins and minerals that matter most, for any age from a newborn up. Under it: the
// healthy weight for the height, and every step written out with the person's own numbers, so it
// can be redone on paper. Words, tables and sources are in data/diet.js.
//
// dietPlan() and the HTML helpers are pure, so the tests run them in Node; createDiet() wires up
// the form in the browser. dietBlocks() gives the paper copy.
//
// The math rounds at each step, the way you would on paper (kilograms and centimeters to a tenth,
// calories and grams to a whole number), and carries the rounded number forward. So every line of
// "Work it out by hand" checks out on a calculator, and the list shows the same numbers.
//
// Adults' resting calories, the work factors and a baby's typical length come from the Short Term
// tab's own code (read-only): mifflin() in short-term/js/calc.js, ACTIVITY and INFANT in
// short-term/js/data.js. test/diet.test.js checks each, and that the children's table here still
// matches the Short Term tab's.
//
// The inputs are kept in this browser (localStorage "prep-lt-diet").

import {
  DIET_PAGE, DIET_CHECKED, LIMITS, WORK, ENERGY, PROTEIN_PER_KG, SHARES, KCAL_PER_G, SURVIVE_FAT_SHARE,
  CARB_G, BABY_FAT_G, BABY_CARB_G, WATER, SALT, STAGES, DRI, IU_PER_MCG_D, SURVIVE, GROUPS, NEEDS,
  ADULT_BMI, BMI_FOR_AGE, KG_FOR_AGE, LB_PER_KG, DIET_SOURCES,
} from "../data/diet.js";
import { esc, niceDate } from "./geo.js";
import { mifflin } from "../../short-term/js/calc.js";
import { ACTIVITY, INFANT } from "../../short-term/js/data.js";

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
  const work = raw.work === "sedentary" ? "light" : raw.work;
  return {
    sex: raw.sex === "female" ? "female" : "male",
    years: whole(raw.years, 0, 130),
    months: whole(raw.months, 0, 11) ?? 0,
    ft: whole(raw.ft, 0, 9),
    inch: part(raw.inch, 0, 120),
    lb: part(raw.lb, 0, 2000),
    work: WORK.some((w) => w.id === work) ? work : DEFAULT_INPUT.work,
  };
}

// One person from the Short Term tab's household (strings as typed there), as this form's inputs.
// The same reading as toPerson() in short-term/js/app.js: age "0" is a baby, whose months give the
// age. "Mostly sitting" there becomes light work here.
export function fromHousehold(raw = {}) {
  const years = toNum(raw.age);
  return cleanInput({
    sex: raw.sex,
    years,
    months: years === 0 ? raw.months : 0,
    ft: raw.ft,
    inch: raw.inch,
    lb: raw.weight,
    work: raw.activity,
  });
}

// The people to offer as one-tap fill-ins: [{ name, input }]. Read-only; nothing is written back.
export function peopleOf(household) {
  const list = household && Array.isArray(household.people) ? household.people : [];
  return list.map((p, i) => ({ name: String(p?.name ?? "").trim() || `Person ${i + 1}`, input: fromHousehold(p || {}) }));
}

// ---------- the math ----------

// A typical baby's length in inches at an age in months, for when the length is left blank: the
// Short Term tab's birth length plus its monthly gains (faster to 3 months, slower after 6).
export function typicalLengthIn(months, infant = INFANT) {
  const m = Math.max(0, months);
  const gain = infant.gainInPerMonth;
  return infant.birthLengthIn + gain(0) * Math.min(m, 3) + gain(3) * within(m - 3, 0, 3) + gain(6) * Math.max(0, m - 6);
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
    energy.resting = r0(mifflin(sex, years, kg, cm));
    energy.factor = ACTIVITY[work.id].factor;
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

// ---------- the steps, with the person's own numbers ----------

const signed = (c) => `${c < 0 ? "−" : "+"} ${fmt(Math.abs(c))}`;
const eqText = (row, age, cm, kg, growth) => `${fmt(row[0])} ${signed(row[1])} × ${fmt(age)} ${signed(row[2])} × ${fmt(cm)} ${signed(row[3])} × ${fmt(kg)} + ${fmt(growth)} for growing`;
const asShare = (pct) => (pct / 100).toFixed(2);

// [{ title, lines }]: the same sums the calculator did, in the order you'd do them on paper.
export function byHandSections(plan) {
  if (!plan.ok) return [];
  const { sex, lb, kg, cm, inches, energy, protein, fat, carb, water, sodium, thiamin, niacin, weight, baby } = plan;
  const out = [];

  // Calories
  const cal = [`Weight: ${fmt(lb)} lb × ${ENERGY.kgPerLb} = ${fmt(kg)} kg.`];
  if (plan.lengthAssumed) cal.push(`Length: none entered, so the typical length at ${plan.months === 0 ? "birth" : plural(plan.months, "month", "months")} is used: about ${fmt(inches)} in × ${ENERGY.cmPerIn} = ${fmt(cm)} cm.`);
  else cal.push(`${baby ? "Length" : "Height"}: ${fmt(inches)} in × ${ENERGY.cmPerIn} = ${fmt(cm)} cm.`);
  if (plan.kind === "adult") {
    cal.push(`Resting calories: 10 × ${fmt(kg)} + 6.25 × ${fmt(cm)} − 5 × ${plan.years} ${sex === "male" ? "+ 5" : "− 161"} = ${fmt(energy.resting)}.`);
    cal.push(`To survive: ${fmt(energy.resting)} × ${ENERGY.surviveFactor} = ${fmt(energy.survive)} calories.`);
    cal.push(`Healthy, ${plan.work.name.toLowerCase()} work: ${fmt(energy.resting)} × ${energy.factor} = ${fmt(energy.healthy)} calories.`);
  } else if (plan.kind === "child") {
    cal.push(`Not active: ${eqText(energy.rowInactive, plan.years, cm, kg, energy.growth)} = ${fmt(energy.inactive)} calories.`);
    cal.push(`Healthy, ${plan.work.name.toLowerCase()} work: ${eqText(energy.rowHealthy, plan.years, cm, kg, energy.growth)} = ${fmt(energy.healthy)} calories.`);
    cal.push(energy.inactive > energy.healthy
      ? `To survive: the not-active sum came out higher, so use the healthy figure, ${fmt(energy.survive)} calories.`
      : `To survive: the not-active figure, ${fmt(energy.survive)} calories.`);
  } else {
    cal.push(`Age in years: ${plan.months} months ÷ 12 = ${fmt(energy.ageYears)}.`);
    cal.push(`Calories: ${eqText(energy.row, energy.ageYears, cm, kg, energy.growth)} = ${fmt(energy.healthy)}. One figure for both columns.`);
  }
  out.push({ title: "Calories", lines: cal });

  // Protein, fat and carbohydrate
  const mac = [];
  if (protein.survive === protein.healthy) mac.push(`Protein: ${fmt(kg)} kg × ${protein.perKgHealthy} = ${fmt(protein.healthy)} g.`);
  else mac.push(`Protein to survive: ${fmt(kg)} kg × ${protein.perKgSurvive} = ${fmt(protein.survive)} g. Healthy: ${fmt(kg)} × ${protein.perKgHealthy} = ${fmt(protein.healthy)} g.`);
  if (protein.top) {
    const s = asShare(protein.top.pct);
    mac.push(energy.survive === energy.healthy
      ? `Most protein: ${fmt(energy.healthy)} × ${s} ÷ 4 = ${fmt(protein.top.healthy)} g.`
      : `Most protein: ${fmt(energy.survive)} × ${s} ÷ 4 = ${fmt(protein.top.survive)} g on survival calories, ${fmt(energy.healthy)} × ${s} ÷ 4 = ${fmt(protein.top.healthy)} g on healthy calories.`);
  }
  if (fat.table) {
    mac.push(`Fat and carbohydrate: read from the table for the age: ${fmt(fat.table)} g of fat and ${fmt(carb.table)} g of carbohydrate, the same for every baby.`);
  } else {
    mac.push(`Fat to survive: ${fmt(energy.survive)} × ${asShare(SURVIVE_FAT_SHARE)} ÷ 9 = ${fmt(fat.survive)} g. Healthy: ${fmt(energy.healthy)} × ${asShare(fat.pct[0])} ÷ 9 = ${fmt(fat.healthy[0])} g, up to ${fmt(energy.healthy)} × ${asShare(fat.pct[1])} ÷ 9 = ${fmt(fat.healthy[1])} g.`);
    mac.push(`Fat with no carbohydrate at all: ${fmt(energy.healthy)} × ${asShare(fat.floorPct)} ÷ 9 = at least ${fmt(fat.floor)} g.`);
    mac.push(`Carbohydrate, healthy: ${carb.least} g or more. ${fmt(energy.healthy)} × ${asShare(carb.pct[0])} ÷ 4 = ${fmt(carb.range[0])} g, up to ${fmt(energy.healthy)} × ${asShare(carb.pct[1])} ÷ 4 = ${fmt(carb.range[1])} g.`);
  }
  out.push({ title: "Protein, fat and carbohydrate", lines: mac });

  // Water and salt
  const wat = [];
  if (baby) {
    wat.push(`Water: ${liters(water.healthyL)} from the table for the age (× ${WATER.flOzPerL} = ${flOzText(water.healthyL)}), ${plan.age < 0.5 ? "all as breast milk or formula" : "from breast milk or formula, other drinks and food"}.`);
    wat.push(`Salt: ${fmt(sodium.healthy)} mg of sodium from the table, from breast milk or formula. Add none.`);
  } else {
    if (water.flat) {
      const [lo, hi] = WATER.surviveAdultL;
      const held = water.surviveL[1] < hi ? ` No more than the healthy figure, so ${fmt(water.surviveL[0])} to ${fmt(water.surviveL[1])}.` : "";
      wat.push(`Water to survive: ${fmt(lo)} to ${liters(hi)} for any adult.${held} In cups: × ${WATER.cupsPerL} = ${halves(water.surviveL[0] * WATER.cupsPerL)} to ${halves(water.surviveL[1] * WATER.cupsPerL)}.`);
    } else {
      const f = water.fluid;
      const sum = f.steps.map(([part, per]) => `${fmt(part)} kg × ${per}`).join(" + ");
      let line = `Water to survive, by weight (${fmt(kg)} kg): ${sum} = ${fmt(f.sum)} mL`;
      if (f.sum > f.ml) line += `, held to the most the rule allows, ${fmt(f.ml)} mL`;
      line += `, or ${liters(water.byRuleL)}`;
      if (water.byRuleL > water.surviveL) line += `. That's over the healthy figure, so use ${liters(water.surviveL)}`;
      wat.push(`${line}. In cups: × ${WATER.cupsPerL} = ${halves(water.surviveL * WATER.cupsPerL)}.`);
    }
    wat.push(`Healthy water: ${liters(water.healthyL)} from the table for the age × ${WATER.cupsPerL} = ${cupsText(water.healthyL)}.`);
    wat.push(sodium.survive
      ? `Salt to survive: ${fmt(sodium.survive)} mg of sodium ÷ ${fmt(SALT.mgPerTsp)} = ${tspText(sodium.survive)}. Healthy: ${fmt(sodium.healthy)} ÷ ${fmt(SALT.mgPerTsp)} = ${tspText(sodium.healthy)}.`
      : `Salt, healthy: ${fmt(sodium.healthy)} mg of sodium from the table ÷ ${fmt(SALT.mgPerTsp)} = ${tspText(sodium.healthy)}.`);
  }
  out.push({ title: "Water and salt", lines: wat });

  // Vitamins and minerals
  const vit = [];
  if (!baby) {
    const capNote = (v) => (v.byRule > v.survive ? ` That's over the healthy figure, so use ${fmt(v.survive)} mg.` : "");
    vit.push(`Thiamine to survive: ${fmt(energy.survive)} ÷ 1,000 × ${SURVIVE.thiaminPer1000} = ${fmt(thiamin.byRule)} mg.${capNote(thiamin)}`);
    vit.push(`Niacin to survive: ${fmt(energy.survive)} ÷ 1,000 × ${SURVIVE.niacinPer1000} = ${fmt(niacin.byRule)} mg.${capNote(niacin)}`);
    vit.push(`Vitamin C to survive is ${SURVIVE.vitCMg} mg and iodine more than ${SURVIVE.iodineMcg} mcg, whatever the size. The healthy amounts are read from the table for the age.`);
  } else {
    vit.push("Every vitamin and mineral is read from the table for the age.");
  }
  out.push({ title: "Vitamins and minerals", lines: vit });

  // Healthy weight
  const w = [];
  if (weight.kind === "baby") {
    w.push(`Read the weight table at ${plural(weight.months, "month", "months")}, ${sex === "male" ? "boys" : "girls"}: ${fmt(weight.kg[0])} to ${fmt(weight.kg[2])} kg, typical ${fmt(weight.kg[1])}.`);
    w.push(`In pounds (× ${LB_PER_KG}): ${fmt(weight.lo)} to ${fmt(weight.hi)} lb, typical ${fmt(weight.mid)}.`);
  } else {
    w.push(`Height times itself: ${fmt(inches)} × ${fmt(inches)} = ${fmt(weight.sq)}.`);
    if (weight.kind === "child") w.push(`Healthy BMI for a ${sex === "male" ? "boy" : "girl"} of ${plan.years} (table): ${weight.bmiLow} to ${weight.bmiHigh}, typical ${weight.bmiMid}.`);
    w.push(`Low end: ${weight.bmiLow} × ${fmt(weight.sq)} ÷ 703 = ${fmt(weight.lo)} lb. High end: ${weight.bmiHigh} × ${fmt(weight.sq)} ÷ 703 = ${fmt(weight.hi)} lb.`);
    w.push(weight.kind === "child"
      ? `Typical: ${weight.bmiMid} × ${fmt(weight.sq)} ÷ 703 = ${fmt(weight.mid)} lb.`
      : `Middle: (${fmt(weight.lo)} + ${fmt(weight.hi)}) ÷ 2 = ${fmt(weight.mid)} lb.`);
    w.push(`BMI now: 703 × ${fmt(lb)} ÷ ${fmt(weight.sq)} = ${fmt(weight.bmi, 1)}.`);
  }
  out.push({ title: "Healthy weight", lines: w });
  return out;
}

// ---------- the formulas and tables, for the screen and the paper copy ----------
// Blocks use the report's shapes (js/report.js): { t: "p" | "note", runs }, { t: "ol", items },
// { t: "table", head, rows, widths, size }. runs: a string, or [{ text, b }].

const factorOf = (id) => ACTIVITY[id].factor;

export const FORMULAS = [
  [{ text: "Kilograms = pounds × 0.4536. Centimeters = inches × 2.54.", b: true }, { text: " Every formula below uses these." }],
  [{ text: "Resting calories, age 18 and up = 10 × kg + 6.25 × cm − 5 × age,", b: true }, { text: " then + 5 for a man or −\u00a0161 for a woman." }],
  [{ text: `Calories to survive = resting × ${ENERGY.surviveFactor}.`, b: true }, { text: ` Healthy calories = resting × ${factorOf("light")} for light work, ${factorOf("moderate")} for moderate, ${factorOf("heavy")} for heavy.` }],
  [{ text: "Ages 3 to 17: calories = start + age × its number + cm × its number + kg × its number + growing,", b: true }, { text: " all from the children's table. The not-active row is the survival figure; the row for the work is the healthy one." }],
  [{ text: "Under 3: boys −716.45 − 1 × age + 17.82 × cm + 15.06 × kg; girls −69.15 + 80 × age + 2.65 × cm + 54.15 × kg,", b: true }, { text: " with age in years (months ÷ 12), then add for growing from the table. One figure for both columns." }],
  [{ text: "Protein (grams) = kg × the number for the age.", b: true }, { text: " Adults: 0.66 to survive, 0.8 healthy. The most protein = calories × 0.35 ÷ 4 (0.30 for ages 4 to 18, 0.20 for ages 1 to 3)." }],
  [{ text: `Fat (grams) to survive = survival calories × ${asShare(SURVIVE_FAT_SHARE)} ÷ 9.`, b: true }, { text: " Healthy = healthy calories × 0.20 ÷ 9, up to × 0.35 ÷ 9 (children's shares are in the table). Eating only meat and fish: fat is at least calories × 0.65 ÷ 9, or protein goes past its limit." }],
  [{ text: `Carbohydrate: none needed to survive if protein and fat fill the calories. Healthy: ${CARB_G} g or more,`, b: true }, { text: " and calories × 0.45 ÷ 4 up to × 0.65 ÷ 4." }],
  [{ text: "Water to survive: adults 2.5 to 3 liters. Ages 1 to 18, by weight: 100 mL for each of the first 10 kg, 50 mL for each of the next 10, 20 mL for each kg after that, and no more than 2,400 mL.", b: true }, { text: ` Healthy water is in the table. 1 liter = ${WATER.cupsPerL} cups.` }],
  [{ text: `Thiamine (mg) to survive = survival calories ÷ 1,000 × ${SURVIVE.thiaminPer1000}. Niacin (mg) = survival calories ÷ 1,000 × ${SURVIVE.niacinPer1000}.`, b: true }, { text: " Neither goes above the healthy amount in the table." }],
  [{ text: `Teaspoons of salt = milligrams of sodium ÷ ${fmt(SALT.mgPerTsp)}.`, b: true }, { text: ` Adults need about ${SALT.surviveAdultMg} mg to survive: about ¼ teaspoon.` }],
  [{ text: `Healthy weight, age 20 and up: inches × inches ÷ 703, then × ${ADULT_BMI.low} for the low end and × ${ADULT_BMI.high} for the high end.`, b: true }, { text: " BMI = 703 × pounds ÷ inches ÷ inches. Ages 2 to 19: the same sum with the low and high BMI for the age from the table. Under 2: read the weight table." }],
];

const stageCell = (key, i) => {
  const d = DRI[key];
  if (i < 4) return fmt(d.young[i]);
  const m = d.male[i - 4], f = d.female[i - 4];
  return m === f ? fmt(m) : `${fmt(m)} / ${fmt(f)}`;
};
const perKgText = (v) => (v === null ? "" : typeof v === "object" ? `${v.male} boys, ${v.female} girls` : String(v));
const growthLabels = { child: ["3 years", "4 to 8 years", "9 to 13 years", "14 to 18 years"], toddler: ["Under 3 months", "3 to 5 months", "6 to 11 months", "1 and 2 years"] };
const bold = (text) => ({ text, b: true });

// The guide: one section per table group. Each: { id, title, blocks }.
export function dietGuide() {
  const eqRow = (label, row) => [bold(label), fmt(row[0]), fmt(row[1]), fmt(row[2]), fmt(row[3])];
  const childRows = [];
  for (const [sex, word] of [["male", "Boys"], ["female", "Girls"]]) {
    childRows.push(eqRow(`${word}, not active (to survive)`, ENERGY.child[sex].inactive));
    for (const w of WORK) childRows.push(eqRow(`${word}, ${w.name.toLowerCase()} work`, ENERGY.child[sex][w.child]));
  }
  const dTable = (keys, heads) => ({
    t: "table",
    head: ["Age", ...heads],
    rows: STAGES.map((s, i) => [bold(s.label), ...keys.map((k) => stageCell(k, i))]),
    widths: [86, ...keys.map(() => "*")],
    size: "s",
  });
  const lb = (kg) => fmt(r1(kg * LB_PER_KG), 1);
  return [
    {
      id: "calories",
      title: "Tables: calories",
      blocks: [
        { t: "table", head: ["Adults (18 and up)", "What it means", "Resting calories ×"], rows: [[bold("To survive"), "Resting and moving about a little: no work, no cooking", String(ENERGY.surviveFactor)], ...WORK.map((w) => [bold(`${w.name} work`), w.hint, String(factorOf(w.id))])], widths: [100, "*", 90], size: "s" },
        { t: "table", head: ["Ages 3 to 17", "Start", "× age", "× height in cm", "× weight in kg"], rows: childRows, widths: [150, "*", "*", "*", "*"], size: "s" },
        { t: "table", head: ["Add for growing, ages 3 to 17", "Boys", "Girls"], rows: ENERGY.childGrowth.map((g, i) => [bold(growthLabels.child[i]), String(g[1]), String(g[2])]), widths: [170, "*", "*"], size: "s" },
        { t: "table", head: ["Add for growing, under 3", "Boys", "Girls"], rows: ENERGY.toddlerGrowth.map((g, i) => [bold(growthLabels.toddler[i]), String(g[1]), String(g[2])]), widths: [170, "*", "*"], size: "s" },
        { t: "note", runs: "The survival figure for adults is for a short crisis only. It leaves nothing for work, and for a child we use the not-active row, which still covers growing." },
      ],
    },
    {
      id: "macros",
      title: "Tables: protein, fat and carbohydrate",
      blocks: [
        { t: "table", head: ["Age", "Protein to survive, g per kg", "Healthy, g per kg"], rows: PROTEIN_PER_KG.map((p) => [bold(p.label), perKgText(p.survive === null ? p.healthy : p.survive), String(p.healthy)]), widths: [110, "*", "*"], size: "s" },
        { t: "table", head: ["Healthy share of calories", "Fat", "Carbohydrate", "Protein", "Protein limit"], rows: SHARES.map((s) => [bold(s.label), `${s.fat[0]} to ${s.fat[1]}%`, `${s.carb[0]} to ${s.carb[1]}%`, `${s.protein[0]} to ${s.protein[1]}%`, `${s.protein[1]}%`]), widths: [130, "*", "*", "*", "*"], size: "s" },
        { t: "p", runs: `Grams = calories × the share ÷ 4 for protein and carbohydrate, ÷ 9 for fat. Babies have no shares: ${BABY_FAT_G[0]} g of fat and ${BABY_CARB_G[0]} g of carbohydrate a day to 6 months, ${BABY_FAT_G[1]} g and ${BABY_CARB_G[1]} g from 7 to 12 months, all from breast milk or formula.` },
      ],
    },
    {
      id: "amounts",
      title: "Tables: water, salt, vitamins and minerals by age",
      blocks: [
        { t: "p", runs: "The healthy amount a day. Where there are two numbers, the first is for males and the second for females." },
        dTable(["water", "sodium", "vitC", "thiamin", "niacin", "vitA"], ["Water, liters", "Sodium, mg", "Vitamin C, mg", "Thiamine, mg", "Niacin, mg", "Vitamin A, mcg"]),
        dTable(["vitD", "b12", "folate", "iron", "calcium", "iodine"], ["Vitamin D, mcg", "B12, mcg", "Folate, mcg", "Iron, mg", "Calcium, mg", "Iodine, mcg"]),
        { t: "p", runs: `Vitamin D: 1 mcg = ${IU_PER_MCG_D} IU. ${DIET_PAGE.notCovered}` },
        { t: "table", head: ["Need", "To survive", "Why it matters"], rows: NEEDS.map((n) => [bold(n.name), n.rule, n.note]), widths: [86, 130, "*"], size: "s" },
        { t: "note", runs: `${DIET_PAGE.noFigureHint} ${DIET_PAGE.babyLine}` },
      ],
    },
    {
      id: "weight",
      title: "Tables: healthy weight",
      blocks: [
        { t: "p", runs: `Age 20 and up, men and women alike: a BMI of ${ADULT_BMI.low} to ${ADULT_BMI.high} is a healthy weight, under ${ADULT_BMI.low} is underweight, ${ADULT_BMI.overweight} to under ${ADULT_BMI.obesity} is overweight, and ${ADULT_BMI.obesity} or more is obesity.` },
        { t: "table", head: ["Age", "Boys: low BMI", "Typical", "High", "Girls: low BMI", "Typical", "High"], rows: BMI_FOR_AGE.male.map((m, i) => { const f = BMI_FOR_AGE.female[i]; return [bold(String(m[0])), String(m[1]), String(m[2]), String(m[3]), String(f[1]), String(f[2]), String(f[3])]; }), widths: [40, "*", "*", "*", "*", "*", "*"], size: "s" },
        { t: "p", runs: "Ages 2 to 19: weight in pounds = BMI × inches × inches ÷ 703. Low to high is the range the CDC growth charts count as a healthy weight for the age." },
        { t: "table", head: ["Age in months", "Boys: low, lb", "Typical", "High", "Girls: low, lb", "Typical", "High"], rows: KG_FOR_AGE.male.map((m, i) => { const f = KG_FOR_AGE.female[i]; return [bold(String(i)), lb(m[0]), lb(m[1]), lb(m[2]), lb(f[0]), lb(f[1]), lb(f[2])]; }), widths: [70, "*", "*", "*", "*", "*", "*"], size: "s" },
        { t: "p", runs: `Under 2 the chart goes by age, not length. Nearly all healthy babies (94 in 100) fall between low and high. The chart is in kilograms; the pounds here are kilograms × ${LB_PER_KG}.` },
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
      case "p": return `<p>${runsHtml(bk.runs)}</p>`;
      case "note": return `<p class="ltd-note">${runsHtml(bk.runs)}</p>`;
      case "ol": return `<ol>${bk.items.map((it) => `<li>${runsHtml(it)}</li>`).join("")}</ol>`;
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
      <h5 class="ltd-hand-h">${esc(s.title)}</h5>
      <ol class="ltd-lines">${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>`).join("");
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
        <h4 class="ltd-out-h">${esc(page.byHandHeading)}</h4>${hand}
      </div>
    </div>`;
}

const choice = (name, value, label, sub, checked) => `
          <label class="ltd-choice"><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}>
            <span><b>${esc(label)}</b>${sub ? `<span class="ltd-choice-sub">${esc(sub)}</span>` : ""}</span></label>`;
const box = (id, name, value, unit, label, { step = "any", max = "" } = {}) => `
              <span class="ltd-unit"><input type="number" id="${id}" name="${name}" inputmode="decimal" min="0"${max ? ` max="${max}"` : ""} step="${step}" value="${esc(value === null ? "" : String(value))}" aria-label="${esc(label)}"><span aria-hidden="true">${esc(unit)}</span></span>`;

export function renderDiet(input = DEFAULT_INPUT, household = null, page = DIET_PAGE) {
  const inp = cleanInput(input);
  const plan = dietPlan(inp);
  const people = peopleOf(household);
  const fill = people.length ? `
          <div class="ltd-fill" role="group" aria-labelledby="ltd-fill-label">
            <span class="field-label" id="ltd-fill-label">${esc(page.fillLabel)}</span>
            <div class="ltd-chips">${people.map((p, i) => `<button type="button" class="ltd-chip" data-diet-person="${i}">${esc(p.name)}</button>`).join("")}</div>
          </div>` : "";
  const sections = dietGuide().map((s) => `
      <details class="ltm-notes ltd-sec" id="ltd-sec-${esc(s.id)}">
        <summary>${esc(s.title)}</summary>
        ${blocksHtml(s.blocks)}
      </details>`).join("");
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
        <h3 id="ltd-hand-heading" class="ltd-h3">${esc(page.paperHeading)}</h3>
        <p class="ltd-hint">${esc(page.paperHint)}</p>
        <ol class="ltd-formulas">${FORMULAS.map((f) => `<li>${runsHtml(f)}</li>`).join("")}</ol>
      </section>

      <div class="ltd-sections">${sections}
        <details class="ltm-notes ltd-sec" id="ltd-sec-sources">
          <summary>Sources</summary>
          <ul class="ltd-sources">${DIET_SOURCES.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>
          <p class="ltd-hint">Checked ${esc(niceDate(DIET_CHECKED))}.</p>
        </details>
      </div>
    </section>`;
}

// ---------- paper copy ----------

// Two worked examples for the paper copy: a grown man and a baby girl.
export const EXAMPLES = [
  DEFAULT_INPUT,
  { sex: "female", years: 0, months: 4, ft: null, inch: 24.5, lb: 14, work: "moderate" },
];

export function dietBlocks() {
  const part = (text) => ({ t: "part", text });
  const h3 = (text) => ({ t: "h3", text });
  const p = (runs) => ({ t: "p", runs });
  const out = [part("Diet: what a person needs each day")];
  out.push(p("The least to stay alive and the healthy amount of water, calories, protein, fat, carbohydrate, salt and the vitamins and minerals that matter most, for anyone from a newborn up. The formulas and tables below are the ones the website's calculator uses, so you can work out anyone's needs without a phone."));

  out.push(h3("Work it out by hand"));
  out.push({ t: "ol", items: FORMULAS });

  for (const s of dietGuide()) {
    out.push(h3(s.title.replace(/^Tables: /, "").replace(/^./, (c) => c.toUpperCase())));
    out.push(...s.blocks);
  }

  for (const ex of EXAMPLES) {
    const plan = dietPlan(ex);
    out.push(h3(`Example: ${plan.who.replace(/^For /, "").replace(/\.$/, "")}`));
    out.push({
      t: "table",
      head: ["Each day", DIET_PAGE.surviveHead, DIET_PAGE.healthyHead],
      rows: plan.rows.map((r) => [{ text: r.name, b: true }, [r.survive.main, r.survive.sub].filter(Boolean).join(" (") + (r.survive.sub ? ")" : ""), [r.healthy.main, r.healthy.sub].filter(Boolean).join(" (") + (r.healthy.sub ? ")" : "")]),
      widths: [120, "*", "*"],
      size: "s",
    });
    for (const sec of byHandSections(plan)) {
      out.push(p([{ text: `${sec.title}. `, b: true }, { text: sec.lines.join(" ") }]));
    }
  }

  out.push(h3("Worksheet, age 18 and up"));
  const blank = "________";
  out.push({
    t: "table",
    head: ["Step", "Your numbers"],
    rows: [
      ["Pounds × 0.4536 = kilograms", `${blank} kg`],
      ["Inches × 2.54 = centimeters", `${blank} cm`],
      ["10 × kg + 6.25 × cm − 5 × age, then + 5 (man) or − 161 (woman) = resting calories", `${blank}`],
      [`Resting × ${ENERGY.surviveFactor} = calories to survive`, `${blank}`],
      [`Resting × ${factorOf("light")}, ${factorOf("moderate")} or ${factorOf("heavy")} = healthy calories`, `${blank}`],
      ["kg × 0.66 = protein to survive; kg × 0.8 = healthy protein", `${blank} g   ${blank} g`],
      ["Healthy calories × 0.35 ÷ 4 = the most protein", `${blank} g`],
      [`Survival calories × ${asShare(SURVIVE_FAT_SHARE)} ÷ 9 = fat to survive`, `${blank} g`],
      ["Healthy calories × 0.20 ÷ 9, and × 0.35 ÷ 9 = healthy fat", `${blank} to ${blank} g`],
      ["Healthy calories × 0.65 ÷ 9 = the least fat on meat and fish alone", `${blank} g`],
      ["Healthy calories × 0.45 ÷ 4, and × 0.65 ÷ 4 = healthy carbohydrate", `${blank} to ${blank} g`],
      [`Survival calories ÷ 1,000 × ${SURVIVE.thiaminPer1000} = thiamine to survive`, `${blank} mg`],
      [`Survival calories ÷ 1,000 × ${SURVIVE.niacinPer1000} = niacin to survive`, `${blank} mg`],
      ["Inches × inches ÷ 703 = (keep this number)", `${blank}`],
      [`That number × ${ADULT_BMI.low}, and × ${ADULT_BMI.high} = healthy weight`, `${blank} to ${blank} lb`],
    ],
    widths: [330, "*"],
    size: "m",
  });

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

export function createDiet(panel, household = null) {
  const form = panel.querySelector("[data-diet-form]");
  const out = panel.querySelector("[data-diet-out]");
  if (!form || !out) return { refresh() {}, destroy() {} };
  const people = peopleOf(household);

  const read = () => {
    const data = new FormData(form);
    return cleanInput({ sex: data.get("ltd-sex"), years: data.get("years"), months: data.get("months"), ft: data.get("ft"), inch: data.get("inch"), lb: data.get("lb"), work: data.get("ltd-work") });
  };
  const draw = () => {
    const input = read();
    out.innerHTML = resultsHtml(dietPlan(input));
    saveInput(input);
  };
  // Put a set of inputs into the form (a person from the Short Term tab), then redraw.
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
