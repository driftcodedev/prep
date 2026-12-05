// The Diet view: js/diet.js (the math, the list, the by-hand steps, the page, the paper copy) and
// data/diet.js (the tables and sources). Also that nothing on the Long Term tab reads the Short
// Term tab: not its household, not its code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  DIET_PAGE, LIMITS, WORK, ENERGY, PROTEIN_PER_KG, SHARES, SURVIVE_FAT_SHARE, CARB_G, WATER, SALT, STAGES, DRI,
  SURVIVE, GROUPS, NEEDS, ADULT_BMI, BMI_FOR_AGE, KG_FOR_AGE, DIET_SOURCES, DIET_CHECKED, DIET_PEOPLE, BABY_LENGTH,
} from "../data/diet.js";
import {
  dietPlan, cleanInput, dietPeople, restingCalories, typicalLengthIn, driFor, stageIndex, fluidSteps, healthyWeight,
  needRows, byHandSections, fmt, halves, cupsText, tspText, ageText, heightText, FORMULAS, dietGuide, blocksHtml,
  renderDiet, resultsHtml, dietBlocks, EXAMPLES, DEFAULT_INPUT, STORE,
} from "../js/diet.js";
import { render } from "../app.js";
import { PAGE } from "../data/plan.js";

const man = { sex: "male", years: 35, months: 0, ft: 5, inch: 9, lb: 170, work: "moderate" };
const woman = { sex: "female", years: 30, months: 0, ft: 5, inch: 4, lb: 135, work: "light" };
const boy = { sex: "male", years: 10, months: 0, ft: 4, inch: 7, lb: 70, work: "moderate" };
const girl = { sex: "female", years: 15, months: 0, ft: 5, inch: 3, lb: 115, work: "heavy" };
const toddler = { sex: "female", years: 1, months: 6, ft: 2, inch: 8, lb: 23, work: "moderate" };
const babyGirl = { sex: "female", years: 0, months: 4, ft: null, inch: 24.5, lb: 14, work: "moderate" };
const newborn = { sex: "male", years: 0, months: 0, ft: null, inch: null, lb: 7.5, work: "moderate" };
const PEOPLE = [man, woman, boy, girl, toddler, babyGirl, newborn,
  { sex: "male", years: 2, months: 3, ft: 2, inch: 11, lb: 29, work: "light" },
  { sex: "female", years: 70, months: 0, ft: 5, inch: 2, lb: 190, work: "light" },
  { sex: "male", years: 18, months: 0, ft: 6, inch: 1, lb: 150, work: "heavy" },
  { sex: "female", years: 5, months: 0, ft: 3, inch: 7, lb: 40, work: "light" },
  { sex: "male", years: 0, months: 9, ft: 2, inch: 4, lb: 20, work: "heavy" },
];

// ---------- the tables ----------

test("the healthy amounts match the DRI summary tables", () => {
  assert.equal(STAGES.length, 10);
  for (const [key, row] of Object.entries(DRI)) {
    assert.equal(row.young.length, 4, `${key}: four young groups`);
    assert.equal(row.male.length, 6, `${key}: six male groups`);
    assert.equal(row.female.length, 6, `${key}: six female groups`);
    for (const v of [...row.young, ...row.male, ...row.female]) assert.ok(v > 0, `${key} is positive`);
    assert.ok(["L", "mg", "mcg"].includes(row.unit));
  }
  const at = (key, sex, age) => driFor(key, sex, age);
  // Adults 19 to 50.
  assert.deepEqual([at("vitC", "male", 35), at("vitC", "female", 35)], [90, 75]);
  assert.deepEqual([at("vitA", "male", 35), at("vitA", "female", 35)], [900, 700]);
  assert.deepEqual([at("iron", "male", 35), at("iron", "female", 35), at("iron", "female", 60)], [8, 18, 8]);
  assert.deepEqual([at("thiamin", "male", 35), at("thiamin", "female", 35)], [1.2, 1.1]);
  assert.deepEqual([at("niacin", "male", 35), at("niacin", "female", 35)], [16, 14]);
  assert.deepEqual([at("water", "male", 35), at("water", "female", 35)], [3.7, 2.7]);
  assert.deepEqual(["b12", "folate", "iodine", "sodium", "vitD", "calcium"].map((k) => at(k, "female", 40)), [2.4, 400, 150, 1500, 15, 1000]);
  // The edges of the age groups.
  assert.deepEqual([at("vitD", "male", 70), at("vitD", "male", 71)], [15, 20]);
  assert.deepEqual([at("calcium", "female", 50), at("calcium", "female", 51), at("calcium", "male", 51), at("calcium", "male", 71)], [1000, 1200, 1000, 1200]);
  assert.deepEqual([at("calcium", "male", 8), at("calcium", "male", 9), at("calcium", "male", 18), at("calcium", "male", 19)], [1000, 1300, 1300, 1000]);
  assert.deepEqual([at("iron", "female", 13), at("iron", "female", 14), at("iron", "male", 14)], [8, 15, 11]);
  // Babies and small children.
  assert.deepEqual(["vitC", "vitA", "vitD", "iron", "calcium", "iodine", "sodium", "water"].map((k) => at(k, "female", 0.3)), [40, 400, 10, 0.27, 200, 110, 110, 0.7]);
  assert.deepEqual(["vitC", "iron", "calcium", "sodium", "water"].map((k) => at(k, "male", 0.75)), [50, 11, 260, 370, 0.8]);
  assert.deepEqual(["vitC", "iron", "calcium", "sodium", "water", "thiamin", "niacin"].map((k) => at(k, "male", 2)), [15, 7, 700, 800, 1.3, 0.5, 6]);
  assert.deepEqual([stageIndex(0), stageIndex(0.5), stageIndex(1), stageIndex(3.9), stageIndex(4), stageIndex(120)], [0, 1, 2, 2, 3, 9]);
});

test("protein per kg, the shares of calories and the survival figures are the sourced ones", () => {
  const perKg = (age) => PROTEIN_PER_KG.find((p) => age < p.to);
  assert.deepEqual([perKg(30).survive, perKg(30).healthy], [0.66, 0.8]);
  assert.deepEqual([perKg(16).survive, perKg(16).healthy], [{ male: 0.73, female: 0.71 }, 0.85]);
  assert.deepEqual([perKg(10).survive, perKg(10).healthy, perKg(5).survive], [0.76, 0.95, 0.76]);
  assert.deepEqual([perKg(2).survive, perKg(2).healthy], [0.87, 1.05]);
  assert.deepEqual([perKg(0.7).survive, perKg(0.7).healthy], [1.0, 1.2]);
  assert.deepEqual([perKg(0.2).survive, perKg(0.2).healthy], [null, 1.52]);
  assert.deepEqual(SHARES.map((s) => [s.fat, s.carb, s.protein]), [[[30, 40], [45, 65], [5, 20]], [[25, 35], [45, 65], [10, 30]], [[20, 35], [45, 65], [10, 35]]]);
  assert.equal(ENERGY.surviveFactor, 1.27);
  assert.equal(SURVIVE_FAT_SHARE, 17);
  assert.equal(CARB_G, 130);
  assert.deepEqual(WATER.surviveAdultL, [2.5, 3]);
  assert.deepEqual([SALT.surviveAdultMg, SALT.mgPerTsp], [500, 2300]);
  assert.deepEqual([SURVIVE.vitCMg, SURVIVE.thiaminPer1000, SURVIVE.niacinPer1000, SURVIVE.iodineMcg], [10, 0.33, 4.4, 20]);
  assert.deepEqual([ADULT_BMI.low, ADULT_BMI.high, ADULT_BMI.overweight, ADULT_BMI.obesity, ADULT_BMI.from], [18.5, 24.9, 25, 30, 20]);
});

test("the growth tables: every age 2 to 19 and every month 0 to 24, low under typical under high", () => {
  for (const sex of ["male", "female"]) {
    assert.deepEqual(BMI_FOR_AGE[sex].map((r) => r[0]), Array.from({ length: 18 }, (_, i) => i + 2));
    for (const [, lo, mid, hi] of BMI_FOR_AGE[sex]) assert.ok(lo < mid && mid < hi && lo > 13 && hi < 27);
    assert.equal(KG_FOR_AGE[sex].length, 25);
    KG_FOR_AGE[sex].forEach(([lo, mid, hi], m) => {
      assert.ok(lo < mid && mid < hi, `month ${m}`);
      if (m) assert.ok(mid >= KG_FOR_AGE[sex][m - 1][1], `month ${m} is no lighter than the month before`);
    });
  }
  assert.deepEqual(BMI_FOR_AGE.male[8], [10, 14.38, 16.92, 19.79]);
  assert.deepEqual(BMI_FOR_AGE.female[17], [19, 17.81, 21.65, 26.3]);
  assert.deepEqual([KG_FOR_AGE.male[0], KG_FOR_AGE.male[12], KG_FOR_AGE.female[6], KG_FOR_AGE.female[24]], [[2.5, 3.3, 4.3], [7.8, 9.6, 11.8], [5.8, 7.3, 9.2], [9.2, 11.5, 14.6]]);
});

// ---------- the calorie formulas: the tab's own, with the sourced numbers ----------

test("the calorie tables are the sourced ones: adults, the work factors, children and babies", () => {
  // Mifflin-St Jeor: 10 × kg + 6.25 × cm − 5 × age, + 5 for men, − 161 for women.
  assert.deepEqual(ENERGY.adult, { kg: 10, cm: 6.25, age: 5, male: 5, female: -161 });
  assert.equal(restingCalories("male", 30, 80, 180), 800 + 1125 - 150 + 5);
  assert.equal(restingCalories("female", 30, 80, 180), 800 + 1125 - 150 - 161);
  assert.deepEqual(WORK.map((w) => [w.id, w.name, w.factor, w.child]), [["light", "Light", 1.375, "low"], ["moderate", "Moderate", 1.55, "active"], ["heavy", "Heavy", 1.725, "very"]]);
  for (const w of WORK) assert.ok(w.factor > ENERGY.surviveFactor && w.hint, `${w.id} is above the survival factor`);
  // National Academies 2023, ages 3 to 18: [start, × age, × cm, × kg], and the growing allowance.
  assert.deepEqual(ENERGY.child, {
    male: { inactive: [-447.51, 3.68, 13.01, 13.15], low: [19.12, 3.68, 8.62, 20.28], active: [-388.19, 3.68, 12.66, 20.46], very: [-671.75, 3.68, 15.38, 23.25] },
    female: { inactive: [55.59, -22.25, 8.43, 17.07], low: [-297.54, -22.25, 12.77, 14.73], active: [-189.55, -22.25, 11.74, 18.34], very: [-709.59, -22.25, 18.22, 14.25] },
  });
  assert.deepEqual(ENERGY.childGrowth, [[4, 20, 15], [9, 15, 15], [14, 25, 30], [19, 20, 20]]);
  // Under 3: one equation, and growing by month.
  assert.deepEqual(ENERGY.toddler, { male: [-716.45, -1.0, 17.82, 15.06], female: [-69.15, 80.0, 2.65, 54.15] });
  assert.deepEqual(ENERGY.toddlerGrowth, [[3, 200, 180], [6, 50, 60], [12, 20, 20], [36, 20, 15]]);
});

test("an adult's calories are the formula's, to within the paper rounding", () => {
  for (const p of [man, woman, PEOPLE[8], PEOPLE[9]]) {
    const plan = dietPlan(p);
    const kg = p.lb * 0.45359237, cm = ((p.ft ?? 0) * 12 + p.inch) * 2.54;
    const resting = 10 * kg + 6.25 * cm - 5 * p.years + (p.sex === "male" ? 5 : -161);
    const factor = { light: 1.375, moderate: 1.55, heavy: 1.725 }[p.work];
    assert.ok(Math.abs(plan.energy.resting - resting) <= 2, `resting: ${plan.energy.resting} vs ${resting}`);
    assert.ok(Math.abs(plan.energy.healthy - resting * factor) <= 3, `healthy: ${plan.energy.healthy} vs ${resting * factor}`);
    assert.ok(Math.abs(plan.energy.survive - resting * 1.27) <= 3);
  }
  // A child's sum, worked here from the table with the exact kilograms and centimeters.
  const kid = dietPlan(boy);
  const exact = -388.19 + 3.68 * 10 + 12.66 * (55 * 2.54) + 20.46 * (70 * 0.45359237) + 25;
  assert.ok(Math.abs(kid.energy.healthy - exact) <= 3, `${kid.energy.healthy} vs ${exact}`);
});

test("a baby's typical length: 19.6 in at birth, then the monthly gains", () => {
  assert.deepEqual(BABY_LENGTH, { birthIn: 19.6, gains: [[3, 1.5], [6, 0.8], [Infinity, 0.53]] });
  const near = (m, want) => assert.ok(Math.abs(typicalLengthIn(m) - want) < 1e-9, `month ${m}: ${typicalLengthIn(m)} ≠ ${want}`);
  near(0, 19.6); near(1, 21.1); near(3, 24.1); near(4.5, 25.3); near(6, 26.5); near(9, 28.09); near(11, 29.15);
});

// ---------- the math ----------

test("a man of 35, 5 ft 9 in, 170 lb, moderate work", () => {
  const p = dietPlan(man);
  assert.ok(p.ok);
  assert.deepEqual([p.kg, p.cm], [77.1, 175.3]);
  assert.deepEqual([p.energy.resting, p.energy.survive, p.energy.healthy], [1697, 2155, 2630]);
  assert.deepEqual([p.protein.survive, p.protein.healthy, p.protein.top.survive, p.protein.top.healthy], [51, 62, 189, 230]);
  assert.deepEqual([p.fat.survive, p.fat.healthy, p.fat.floor, p.fat.floorPct], [41, [58, 102], 190, 65]);
  assert.deepEqual(p.carb.range, [296, 427]);
  assert.deepEqual([p.water.surviveL, p.water.healthyL], [[2.5, 3], 3.7]);
  // A woman's healthy figure (2.7 liters) is under the top of the survival range, so the range stops there.
  assert.deepEqual(dietPlan(woman).water.surviveL, [2.5, 2.7]);
  assert.match(byHandSections(dietPlan(woman))[2].lines[0], /^Water to survive: 2\.5 to 3 liters for any adult\. No more than the healthy figure, so 2\.5 to 2\.7\. In cups: × 4\.2 = 10½ to 11½\.$/);
  // At 18 water still goes by weight: the adult figures start at 19.
  assert.deepEqual([dietPlan(PEOPLE[9]).water.flat, dietPlan(PEOPLE[9]).water.surviveL, dietPlan({ ...man, years: 19 }).water.flat], [false, 2.4, true]);
  assert.deepEqual([p.thiamin.survive, p.niacin.survive, p.sodium.survive, p.sodium.healthy], [0.71, 9.5, 500, 1500]);
  assert.equal(p.who, "For a man of 35 years, 5 ft 9 in, 170 lb, moderate work.");
  // More work, more healthy calories; the survival figure doesn't move.
  const heavy = dietPlan({ ...man, work: "heavy" }), light = dietPlan({ ...man, work: "light" });
  assert.ok(light.energy.healthy < p.energy.healthy && p.energy.healthy < heavy.energy.healthy);
  assert.equal(heavy.energy.survive, p.energy.survive);
  // A woman of the same size needs fewer calories (the − 161).
  assert.equal(dietPlan({ ...man, sex: "female" }).energy.resting, 1697 - 166);
});

test("children: the not-active row to survive, the work row for healthy, the hospital rule for water", () => {
  const p = dietPlan(boy);
  assert.equal(p.kind, "child");
  assert.deepEqual([p.energy.inactive, p.energy.survive, p.energy.healthy, p.energy.growth], [1850, 1850, 2093, 25]);
  assert.deepEqual([p.protein.perKgSurvive, p.protein.perKgHealthy, p.protein.top.pct], [0.76, 0.95, 30]);
  assert.deepEqual([p.fat.pct, p.fat.floorPct], [[25, 35], 70]);
  assert.deepEqual([p.water.fluid.sum, p.water.byRuleL, p.water.surviveL, p.water.healthyL], [1736, 1.7, 1.7, 2.4]);
  assert.equal(p.sodium.survive, null, "no survival figure for a child's salt");
  assert.equal(dietPlan(girl).protein.perKgSurvive, 0.71);
  assert.equal(dietPlan({ ...girl, sex: "male" }).protein.perKgSurvive, 0.73);
  // The rule's steps: 100 mL a kg to 10 kg, 50 to 20 kg, 20 after, and a ceiling.
  assert.deepEqual(fluidSteps(8), { steps: [[8, 100]], sum: 800, ml: 800 });
  assert.deepEqual(fluidSteps(15), { steps: [[10, 100], [5, 50]], sum: 1250, ml: 1250 });
  assert.deepEqual(fluidSteps(30).sum, 1700);
  assert.deepEqual([fluidSteps(80).sum, fluidSteps(80).ml], [2700, 2400]);
  // A teenage girl: the rule's ceiling (2.4 liters) is over her healthy figure (2.3), so that is used.
  const teen = dietPlan({ ...girl, lb: 180 });
  assert.deepEqual([teen.water.byRuleL, teen.water.surviveL], [2.4, 2.3]);
  // Never more to survive than is healthy, whatever the size.
  for (const sex of ["male", "female"]) for (let years = 3; years < 18; years++) for (const [inch, lb] of [[36, 30], [50, 60], [60, 100], [75, 100], [70, 250]]) {
    const q = dietPlan({ sex, years, ft: 0, inch, lb, work: "light" });
    assert.ok(q.energy.survive <= q.energy.healthy, `${sex} ${years} ${inch} in ${lb} lb`);
  }
});

test("under 3: one calorie figure, with the growing allowance by month", () => {
  const t = dietPlan(toddler);
  assert.equal(t.kind, "under3");
  assert.deepEqual([t.months, t.energy.ageYears, t.energy.growth, t.energy.healthy, t.energy.survive], [18, 1.5, 15, 846, 846]);
  assert.equal(t.protein.top.pct, 20);
  const b = dietPlan(babyGirl);
  assert.ok(b.baby);
  assert.deepEqual([b.kg, b.cm, b.energy.growth, b.energy.healthy], [6.35, 62.2, 60, 526]);
  assert.deepEqual([b.protein.survive, b.protein.healthy, b.fat.table, b.carb.table, b.protein.top], [9.7, 9.7, 31, 60, null]);
  assert.equal(b.who, "For a baby girl of 4 months, 24.5 in long, 14 lb.");
  // Growing: 200 or 180 to 3 months, 50 or 60 to 6, 20 to a year, then 20 or 15.
  const growth = (sex, years, months) => dietPlan({ sex, years, months, ft: 2, inch: 2, lb: 18 }).energy.growth;
  assert.deepEqual([growth("male", 0, 2), growth("female", 0, 2), growth("male", 0, 3), growth("female", 0, 5), growth("male", 0, 6), growth("female", 0, 11), growth("male", 1, 0), growth("female", 2, 11)], [200, 180, 50, 60, 20, 20, 20, 15]);
  // No length entered: the typical length for the age, and the page says so.
  const n = dietPlan(newborn);
  assert.ok(n.ok && n.lengthAssumed);
  assert.equal(n.inches, 19.6);
  assert.equal(n.who, "For a newborn boy, about 19.6 in long (typical; none entered), 7.5 lb.");
  assert.match(byHandSections(n)[0].lines[1], /none entered, so the typical length at birth is used/);
  // 7 to 12 months: protein has both figures, fat and carbohydrate the second table row.
  const older = dietPlan(PEOPLE[11]);
  assert.deepEqual([older.protein.perKgSurvive, older.protein.perKgHealthy, older.fat.table, older.carb.table, older.water.healthyL], [1.0, 1.2, 30, 95, 0.8]);
});

test("healthy weight: BMI 18.5 to 24.9 from age 20, the CDC chart from 2, the WHO chart under 2", () => {
  const w = dietPlan(man).weight;
  assert.deepEqual([w.kind, w.lo, w.hi, w.mid, w.bmi, w.category, w.status], ["adult", 125, 169, 147, 25.1, "overweight", "over"]);
  const cat = (lb) => dietPlan({ ...man, lb }).weight.category;
  assert.deepEqual([cat(120), cat(126), cat(168), cat(170), cat(203), cat(204)], ["underweight", "a healthy weight", "a healthy weight", "overweight", "overweight", "obesity"]);
  const c = dietPlan(boy).weight;
  assert.deepEqual([c.kind, c.lo, c.mid, c.hi, c.bmi, c.status], ["child", 62, 73, 85, 16.3, "in"]);
  assert.equal(dietPlan({ ...boy, lb: 100 }).weight.status, "over");
  assert.equal(dietPlan({ ...boy, lb: 55 }).weight.status, "under");
  // 18 and 19: adults for calories, still on the growth chart for weight.
  const young = dietPlan(PEOPLE[9]);
  assert.deepEqual([young.kind, young.weight.kind, young.weight.bmiLow, young.weight.bmiHigh], ["adult", "child", 18.5, 26.01]);
  assert.equal(dietPlan({ ...man, years: 20 }).weight.kind, "adult");
  const b = dietPlan(babyGirl).weight;
  assert.deepEqual([b.kind, b.lo, b.mid, b.hi, b.status], ["baby", 11.2, 14.1, 17.9, "in"]);
  assert.equal(dietPlan(toddler).weight.kind, "baby");
  assert.equal(dietPlan(PEOPLE[7]).weight.kind, "child", "from 2 years the chart goes by height");
  assert.equal(healthyWeight({ sex: "male", age: 0, years: 0, months: 0, inches: 19.6, lb: 12 }).status, "over");
});

test("bad or missing input is cleaned, and the plan says what's missing", () => {
  assert.deepEqual(cleanInput({}), { sex: "male", years: null, months: 0, ft: null, inch: null, lb: null, work: "moderate" });
  assert.deepEqual(cleanInput({ sex: "x", years: "abc", months: 40, ft: -2, inch: "5.126", lb: "1,200", work: "sedentary" }), { sex: "male", years: null, months: 11, ft: 0, inch: 5.13, lb: 1200, work: "moderate" });
  assert.deepEqual(cleanInput({ sex: "female", years: "34.9", months: "", ft: "5", inch: "", lb: "140", work: "heavy" }), { sex: "female", years: 34, months: 0, ft: 5, inch: null, lb: 140, work: "heavy" });
  assert.deepEqual(dietPlan({}).problems, ["Enter an age."]);
  assert.deepEqual(dietPlan({ years: 40 }).problems, ["Enter a height.", "Enter a weight."]);
  assert.deepEqual(dietPlan({ years: 40, ft: 1, inch: 0, lb: 5 }).problems, ["Enter a height between 2 ft and 8 ft.", `Enter a weight between ${LIMITS.lb[0]} and ${LIMITS.lb[1]} lb.`]);
  assert.deepEqual(dietPlan({ years: 0, months: 3 }).problems, ["Enter the baby's weight."]);
  assert.deepEqual(dietPlan({ years: 0, months: 3, inch: 60, lb: 80 }).problems, ["Check the baby's length (12 to 40 in), or leave it blank.", "Enter the baby's weight in pounds (3 to 40 lb)."]);
  assert.deepEqual(dietPlan({ years: 125, ft: 5, inch: 5, lb: 130 }).problems, ["Check the age."]);
  assert.equal(dietPlan({ years: 40, ft: 0, inch: 70, lb: 170 }).inches, 70, "inches alone work");
  assert.equal(dietPlan({ ...man, months: 7 }).age, 35, "months count only under 3");
  assert.equal(STORE, "prep-lt-diet");
});

test("the form fills in for the tab's own people: just Brett, with his numbers kept here", () => {
  assert.deepEqual(DIET_PEOPLE, [{ name: "Brett", sex: "male", years: 29, months: 0, ft: 6, inch: 0, lb: 220, work: "heavy" }]);
  const people = dietPeople();
  assert.deepEqual(people, [{ name: "Brett", input: { sex: "male", years: 29, months: 0, ft: 6, inch: 0, lb: 220, work: "heavy" } }]);
  const plan = dietPlan(people[0].input);
  assert.ok(plan.ok);
  assert.equal(plan.who, "For a man of 29 years, 6 ft, 220 lb, heavy work.");
  const html = renderDiet();
  assert.equal((html.match(/data-diet-person="/g) || []).length, 1);
  assert.match(html, /<span class="field-label" id="ltd-fill-label">Fill in for<\/span>\s*<div class="ltd-chips"><button type="button" class="ltd-chip" data-diet-person="0">Brett<\/button><\/div>/);
  assert.ok(!/Person \d|Short Term/.test(html), "no people or words from the Short Term tab");
  // A name is escaped, and an empty list leaves the buttons out.
  assert.deepEqual(dietPeople([{ name: "<b>", sex: "female", years: 3, ft: 3, inch: 2, lb: 31, work: "light" }])[0], { name: "<b>", input: { sex: "female", years: 3, months: 0, ft: 3, inch: 2, lb: 31, work: "light" } });
  assert.deepEqual(dietPeople([]), []);
});

test("the Short Term tab changes nothing on the Long Term tab: not its household, not its code", () => {
  // Whatever household the frame hands over, the tab draws the same page.
  const household = { months: 6, people: [
    { id: "a", name: "Zed", sex: "female", age: "34", months: "", ft: "5", inch: "4", weight: "140", activity: "sedentary", flags: {} },
    { id: "b", name: "Brett", sex: "male", age: "60", months: "", ft: "5", inch: "2", weight: "120", activity: "light", flags: {} },
  ] };
  const without = render(PAGE, { household: null });
  assert.equal(render(PAGE, { household }), without);
  assert.equal(render(PAGE, {}), without);
  assert.ok(!without.includes("Zed"));
  assert.match(without, /data-diet-person="0">Brett<\/button>/);
  // No Long Term code imports from the Short Term folder or reads the household. Comments may name them.
  const root = new URL("../", import.meta.url);
  const files = ["app.js", ...readdirSync(new URL("js/", root)).map((f) => `js/${f}`), ...readdirSync(new URL("data/", root)).map((f) => `data/${f}`)].filter((f) => f.endsWith(".js"));
  assert.ok(files.includes("js/diet.js") && files.includes("data/diet.js") && files.length > 20);
  for (const f of files) {
    const code = readFileSync(new URL(f, root), "utf8").split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
    assert.ok(!/short-term/.test(code), `${f} doesn't reach into the Short Term folder`);
    assert.ok(!/household/i.test(code), `${f} doesn't read the household`);
  }
});

// ---------- the list ----------

test("one list: each need with what it takes to survive and what's healthy", () => {
  const rows = dietPlan(man).rows;
  assert.deepEqual(rows.map((r) => r.id), NEEDS.map((n) => n.id));
  assert.deepEqual(rows.map((r) => r.id), ["water", "energy", "protein", "proteinTop", "fat", "carb", "sodium", "vitC", "thiamin", "niacin", "vitA", "vitD", "b12", "folate", "iron", "calcium", "iodine"]);
  const row = (id, list = rows) => list.find((r) => r.id === id);
  assert.deepEqual(row("water").survive, { main: "2.5 to 3 liters", sub: "10½ to 12½ cups" });
  assert.deepEqual(row("water").healthy, { main: "3.7 liters", sub: "15½ cups" });
  assert.deepEqual([row("energy").survive.main, row("energy").healthy.main, row("energy").healthy.sub], ["2,155 calories", "2,630 calories", "Moderate work"]);
  assert.deepEqual([row("protein").survive.main, row("protein").healthy.main], ["51 g", "62 g or more"]);
  assert.deepEqual([row("proteinTop").survive, row("proteinTop").healthy], [{ main: "189 g", sub: "35% of survival calories" }, { main: "230 g", sub: "35% of healthy calories" }]);
  assert.deepEqual([row("fat").survive.main, row("fat").healthy.main], ["41 g", "58 to 102 g"]);
  assert.match(row("fat").note, /at least 190 g \(65% of calories\), or protein goes past its limit/);
  assert.deepEqual([row("carb").survive.main, row("carb").healthy.main, row("carb").healthy.sub], ["None", "130 g or more", "45 to 65% of calories is 296 to 427 g"]);
  assert.deepEqual([row("sodium").survive, row("sodium").healthy], [{ main: "500 mg", sub: "about ¼ teaspoon of salt" }, { main: "1,500 mg", sub: "about ⅔ teaspoon of salt" }]);
  assert.deepEqual([row("vitC").survive.main, row("vitC").healthy.main], ["10 mg", "90 mg"]);
  assert.deepEqual([row("thiamin").survive.main, row("niacin").survive.main, row("iodine").survive.main], ["0.71 mg", "9.5 mg", "More than 20 mcg"]);
  assert.deepEqual(row("vitD").healthy, { main: "15 mcg", sub: "600 IU" });
  for (const id of ["vitA", "vitD", "b12", "folate", "iron", "calcium"]) assert.equal(row(id).survive.main, DIET_PAGE.noFigure, `${id} has no survival figure`);
  for (const r of rows) assert.ok(r.note.length > 20 && !/[{}]/.test(r.note), `${r.id} says why`);
  assert.deepEqual(GROUPS.map((g) => g.id), ["base", "macro", "micro"]);
  for (const n of NEEDS) assert.ok(GROUPS.some((g) => g.id === n.group) && n.name && n.rule && n.note, n.id);

  // A baby: one figure in both columns, no protein limit, no salt spoon, milk in fluid ounces.
  const baby = dietPlan(babyGirl).rows;
  assert.ok(!row("proteinTop", baby));
  for (const r of baby) assert.deepEqual(r.survive, r.healthy, `${r.id}: both columns match for a baby`);
  assert.deepEqual(row("water", baby).healthy, { main: "0.7 liters", sub: "24 fl oz" });
  assert.equal(row("water", baby).note, DIET_PAGE.waterBabyNote);
  assert.equal(row("water", dietPlan(PEOPLE[11]).rows).note, DIET_PAGE.waterOlderBabyNote);
  assert.equal(row("sodium", baby).healthy.sub, "");
  assert.equal(row("energy", baby).note, NEEDS[1].babyNote);
  assert.equal(row("energy", dietPlan(boy).rows).note, NEEDS[1].childNote);
  // A child: the salt has no survival figure, and the spoon is smaller.
  const kid = dietPlan(boy).rows;
  assert.deepEqual([row("sodium", kid).survive.main, row("sodium", kid).healthy.sub], [DIET_PAGE.noFigure, "about ½ teaspoon of salt"]);
  assert.deepEqual(needRows(dietPlan(man)), rows);
});

test("everyone from a newborn to 100: whole numbers, nothing missing, never more to survive than is healthy", () => {
  const sizes = (years, months) => {
    const m = years * 12 + months;
    if (years < 1) return [null, [7 + m * 1.5]];
    if (years < 3) return [28 + (m - 12) * 0.4, [20 + (m - 12) * 0.5]];
    if (years < 18) return [36 + (years - 3) * 2.2, [30 + (years - 3) * 8, 45 + (years - 3) * 12]];
    return [66, [110, 170, 320]];
  };
  let count = 0;
  for (const sex of ["male", "female"]) for (const work of WORK.map((w) => w.id)) {
    for (let years = 0; years <= 100; years += years < 20 ? 1 : 10) for (const months of years < 3 ? [0, 1, 2, 3, 5, 6, 8, 11] : [0]) {
      const [inch, weights] = sizes(years, months);
      for (const lb of weights) {
        const p = dietPlan({ sex, years, months, ft: inch === null ? null : 0, inch, lb, work });
        assert.ok(p.ok, `${sex} ${years}y ${months}m: ${p.problems}`);
        count++;
        for (const v of [p.energy.survive, p.energy.healthy, p.protein.survive, p.protein.healthy, p.water.healthyL, p.weight.lo, p.weight.mid, p.weight.hi]) assert.ok(Number.isFinite(v) && v > 0);
        assert.ok(p.energy.survive <= p.energy.healthy && p.protein.survive <= p.protein.healthy);
        assert.ok(p.weight.lo < p.weight.mid && p.weight.mid < p.weight.hi);
        if (!p.baby) {
          assert.ok(p.thiamin.survive <= p.thiamin.healthy && p.niacin.survive <= p.niacin.healthy);
          assert.ok((Array.isArray(p.water.surviveL) ? p.water.surviveL[0] : p.water.surviveL) <= p.water.healthyL);
          assert.ok(p.fat.survive <= p.fat.healthy[0] && p.fat.healthy[1] < p.fat.floor);
          assert.ok(p.protein.healthy < p.protein.top.survive, "the healthy protein is under the limit");
        }
        const html = resultsHtml(p);
        assert.ok(!/NaN|undefined|Infinity|null|[{}]/.test(html), `${sex} ${years}y ${months}m ${lb} lb reads cleanly`);
      }
    }
  }
  assert.ok(count > 300);
});

// ---------- the by-hand steps ----------

// Every "a × b + c = d" in a line, worked again: the left side must give the number on the right,
// to the decimals shown. Units are dropped first ("170 lb × 0.4536" → "170 × 0.4536").
function checkSums(line) {
  const bare = line.replace(/ (kg|lb|in|cm|g|mL|mg of sodium|months|for growing)\b/g, "");
  const sum = /(\(?−?[\d,]*\.?\d+\)?(?:\s*[×÷+−]\s*\(?−?[\d,]*\.?\d+\)?)+)\s*=\s*(?:about |at least )?([\d,]*\.?\d+)(?![\d½¼⅓⅔¾⅛])/g;
  let n = 0;
  for (const m of bare.matchAll(sum)) {
    const left = Function(`"use strict"; return (${m[1].replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")});`)();
    const right = Number(m[2].replace(/,/g, ""));
    const decimals = (m[2].split(".")[1] || "").length;
    assert.ok(Math.abs(left - right) <= 0.5 * 10 ** -decimals + 1e-9, `${m[1]} = ${left}, not ${m[2]}, in: ${line}`);
    n++;
  }
  return n;
}

test("every by-hand line checks out on a calculator, for every kind of person", () => {
  assert.equal(checkSums("Low end: 18.5 × 4,761 ÷ 703 = 125 lb. Middle: (125 + 169) ÷ 2 = 147 lb."), 2);
  assert.throws(() => checkSums("Wrong: 2 × 3 = 7."));
  let sums = 0;
  for (const person of PEOPLE) {
    const plan = dietPlan(person);
    const sections = byHandSections(plan);
    assert.deepEqual(sections.map((s) => s.title), ["Calories", "Protein, fat and carbohydrate", "Water and salt", "Vitamins and minerals", "Healthy weight"]);
    for (const s of sections) for (const line of s.lines) {
      sums += checkSums(line);
      assert.ok(!/NaN|undefined|null|Infinity/.test(line), line);
    }
  }
  assert.ok(sums > 120, `${sums} sums checked`);
  assert.deepEqual(byHandSections(dietPlan({})), []);
});

test("the by-hand lines show the same numbers as the list", () => {
  const p = dietPlan(man);
  const text = byHandSections(p).flatMap((s) => s.lines).join("\n");
  for (const bit of [
    "Weight: 170 lb × 0.4536 = 77.1 kg.", "Height: 69 in × 2.54 = 175.3 cm.",
    "Resting calories: 10 × 77.1 + 6.25 × 175.3 − 5 × 35 + 5 = 1,697.",
    "To survive: 1,697 × 1.27 = 2,155 calories.", "Healthy, moderate work: 1,697 × 1.55 = 2,630 calories.",
    "Protein to survive: 77.1 kg × 0.66 = 51 g. Healthy: 77.1 × 0.8 = 62 g.",
    "2,630 × 0.35 ÷ 4 = 230 g on healthy calories", "Fat to survive: 2,155 × 0.17 ÷ 9 = 41 g.",
    "2,630 × 0.65 ÷ 9 = at least 190 g", "2,630 × 0.45 ÷ 4 = 296 g", "2.5 to 3 liters for any adult",
    "3.7 liters from the table for the age × 4.2 = 15½ cups", "500 mg of sodium ÷ 2,300 = about ¼ teaspoon of salt",
    "Thiamine to survive: 2,155 ÷ 1,000 × 0.33 = 0.71 mg.", "Niacin to survive: 2,155 ÷ 1,000 × 4.4 = 9.5 mg.",
    "Height times itself: 69 × 69 = 4,761.", "Low end: 18.5 × 4,761 ÷ 703 = 125 lb. High end: 24.9 × 4,761 ÷ 703 = 169 lb.",
    "Middle: (125 + 169) ÷ 2 = 147 lb.", "BMI now: 703 × 170 ÷ 4,761 = 25.1.",
  ]) assert.ok(text.includes(bit), `missing: ${bit}`);
  assert.match(byHandSections(dietPlan(woman))[0].lines[2], /− 5 × 30 − 161 = 1,317\./);
  const kid = byHandSections(dietPlan(boy)).flatMap((s) => s.lines).join("\n");
  assert.ok(kid.includes("Not active: −447.51 + 3.68 × 10 + 13.01 × 139.7 + 13.15 × 31.8 + 25 for growing = 1,850 calories."));
  assert.ok(kid.includes("10 kg × 100 + 10 kg × 50 + 11.8 kg × 20 = 1,736 mL, or 1.7 liters"));
  assert.ok(kid.includes("Healthy BMI for a boy of 10 (table): 14.38 to 19.79, typical 16.92."));
  // A girl's age number is negative, and reads with a minus sign.
  assert.match(byHandSections(dietPlan(girl))[0].lines[2], /^Not active: 55\.59 − 22\.25 × 15 \+ 8\.43 × /);
  const baby = byHandSections(dietPlan(babyGirl)).flatMap((s) => s.lines).join("\n");
  assert.ok(baby.includes("Calories: −69.15 + 80 × 0.33 + 2.65 × 62.2 + 54.15 × 6.35 + 60 for growing = 526."));
  assert.ok(baby.includes("Read the weight table at 4 months, girls: 5.1 to 8.1 kg, typical 6.4."));
  assert.ok(baby.includes("all as breast milk or formula"));
});

test("numbers read plainly", () => {
  assert.deepEqual([fmt(1757), fmt(0.66), fmt(-447.51), fmt(-0.001), fmt(12.345), fmt(25.06, 1), fmt(NaN)], ["1,757", "0.66", "−447.51", "0", "12.35", "25.1", "–"]);
  assert.deepEqual([halves(15.54), halves(6.9), halves(0.2), halves(0.4), halves(10.5)], ["15½", "7", "0", "½", "10½"]);
  assert.equal(cupsText(3.7), "15½ cups");
  assert.deepEqual([500, 800, 1000, 1200, 1500, 2300].map(tspText), ["about ¼ teaspoon of salt", "about ⅓ teaspoon of salt", "about ½ teaspoon of salt", "about ½ teaspoon of salt", "about ⅔ teaspoon of salt", "about 1 teaspoon of salt"]);
  assert.deepEqual([heightText(69), heightText(72), heightText(55.5)], ["5 ft 9 in", "6 ft", "4 ft 7.5 in"]);
  assert.deepEqual([ageText(dietPlan(man)), ageText(dietPlan(toddler)), ageText(dietPlan(babyGirl)), ageText(dietPlan(newborn)), ageText(dietPlan({ ...toddler, years: 2, months: 0, ft: 2, inch: 10 }))], ["35 years", "1 year 6 months", "4 months", "newborn", "2 years"]);
});

// ---------- the page ----------

test("the page: the form, the list, healthy weight, the by-hand steps, the formulas, tables and sources", () => {
  const html = renderDiet();
  assert.match(html, /<h2 id="ltd-heading" class="section-title">Diet<\/h2>/);
  assert.match(html, /data-diet-form/);
  for (const name of ["years", "months", "ft", "inch", "lb"]) assert.match(html, new RegExp(`<input type="number" id="ltd-${name}" name="${name}"`), name);
  assert.match(html, /name="ltd-sex" value="male" checked/);
  assert.match(html, /name="ltd-sex" value="female">/);
  assert.equal((html.match(/name="ltd-work"/g) || []).length, 3);
  assert.match(html, /name="ltd-work" value="moderate" checked/);
  assert.match(html, /id="ltd-years"[^>]*value="35"/);
  assert.match(html, /id="ltd-lb"[^>]*value="170"/);
  assert.match(html, /data-diet-out aria-live="polite"/);
  assert.equal((html.match(/<tr data-need="/g) || []).length, NEEDS.length);
  assert.equal((html.match(/<ol class="ltd-formulas">[\s\S]*?<\/ol>/)[0].match(/<li>/g) || []).length, FORMULAS.length);
  for (const s of dietGuide()) assert.ok(html.includes(`id="ltd-sec-${s.id}"`), s.id);
  for (const [title, url] of DIET_SOURCES) assert.ok(html.includes(`<a href="${url}" target="_blank" rel="noopener">${title.replace(/&/g, "&amp;").replace(/'/g, "&#39;")}</a>`), title);
  assert.match(html, /Checked Dec 5, 2026\./);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  for (const id of ids) assert.ok(id.startsWith("ltd-"), id);
  assert.ok(!/NaN|undefined|[{}]/.test(html));
  // A saved blank box stays blank, and the results ask for it.
  const blank = renderDiet({ ...man, lb: null });
  assert.match(blank, /id="ltd-lb"[^>]*value=""/);
  assert.match(blank, /<ul class="ltd-problems"><li>Enter a weight\.<\/li><\/ul>/);
});

test("the results: who it's for, both columns, healthy weight and its button, the steps", () => {
  const html = resultsHtml(dietPlan(man));
  assert.match(html, /<p class="ltd-for">For a man of 35 years, 5 ft 9 in, 170 lb, moderate work\.<\/p>/);
  assert.match(html, /<th scope="col" class="ltd-col-s">To survive<\/th><th scope="col" class="ltd-col-h">Healthy<\/th>/);
  assert.match(html, /<tr data-need="energy">[\s\S]*?<td class="ltd-col-s" data-label="To survive"><span class="ltd-val">2,155 calories<\/span><\/td><td class="ltd-col-h" data-label="Healthy"><span class="ltd-val">2,630 calories<\/span><span class="ltd-sub">Moderate work<\/span><\/td>/);
  for (const g of GROUPS) assert.ok(html.includes(`<th scope="colgroup" colspan="3">${g.name}</th>`));
  assert.match(html, /<p class="ltd-big">125 to 169 lb<\/p>/);
  assert.match(html, /At 170 lb the BMI is 25\.1, which the CDC calls overweight\./);
  assert.match(html, /data-diet-use="147">Use 147 lb as the weight<\/button>/);
  assert.ok(html.includes(DIET_PAGE.weightHint) && html.includes(DIET_PAGE.noFigureHint) && html.includes(DIET_PAGE.notCovered));
  assert.equal((html.match(/<h5 class="ltd-hand-h">/g) || []).length, 5);
  // In the healthy range: no button. The needs never switch to the healthy weight on their own.
  const ok = resultsHtml(dietPlan(woman));
  assert.ok(!ok.includes("data-diet-use"));
  assert.match(ok, /which the CDC calls a healthy weight\./);
  assert.equal(dietPlan(man).kg, 77.1, "the plan uses the weight typed, not the healthy weight");
  const kid = resultsHtml(dietPlan({ ...boy, lb: 100 }));
  assert.match(kid, /At 100 lb the BMI is 23\.2, over the healthy range for his age \(14\.38 to 19\.79\)\./);
  assert.match(kid, /data-diet-use="73"/);
  const baby = resultsHtml(dietPlan(babyGirl));
  assert.match(baby, /<p class="ltd-big">11\.2 to 17\.9 lb<\/p>/);
  assert.match(baby, /For a girl of 4 months\. Typical: 14\.1 lb\. 14 lb is in that range\. A baby&#39;s chart goes by age, not length\./);
  assert.ok(baby.includes(DIET_PAGE.babyLine));
});

test("Diet has its own panel on the tab, and its styles stay inside #lt-root", () => {
  const html = render(PAGE, { household: null });
  assert.match(html, /id="lt-panel-diet" role="tabpanel" aria-labelledby="lt-tab-diet" data-panel="diet" hidden>\s*<section class="ltd" aria-labelledby="ltd-heading">/);
  const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  const part = css.slice(css.indexOf("/* ---------- Diet view ---------- */"));
  assert.ok(part.length > 2000);
  for (const line of part.replace(/\/\*[\s\S]*?\*\//g, "").split("\n")) {
    const sel = line.trim();
    if (!sel || sel.startsWith("@media") || sel === "}") continue;
    assert.ok(sel.startsWith("#lt-root "), `starts with #lt-root: ${sel.slice(0, 60)}`);
  }
  const used = new Set([...renderDiet().matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(" ")).filter((c) => c.startsWith("ltd-")));
  for (const cls of used) {
    if (["ltd", "ltd-fill", "ltd-work", "ltd-steps", "ltd-sec", "ltd-weight", "ltd-col-s", "ltd-col-h"].includes(cls)) continue;
    assert.ok(part.includes(`.${cls}`), `.${cls} is styled`);
  }
});

// ---------- the paper copy ----------

test("the formulas and tables: every table full, the same numbers as the data", () => {
  assert.equal(FORMULAS.length, 12);
  for (const f of FORMULAS) assert.ok(f[0].b && f[0].text.length > 20);
  const text = FORMULAS.map((f) => f.map((r) => r.text).join("")).join("\n");
  for (const bit of ["pounds × 0.4536", "inches × 2.54", "10 × kg + 6.25 × cm − 5 × age", "resting × 1.27", "1.375 for light work, 1.55 for moderate, 1.725 for heavy", "−716.45 − 1 × age + 17.82 × cm + 15.06 × kg", "−69.15 + 80 × age + 2.65 × cm + 54.15 × kg", "0.66 to survive, 0.8 healthy", "calories × 0.35 ÷ 4", "survival calories × 0.17 ÷ 9", "calories × 0.65 ÷ 9", "130 g or more", "no more than 2,400 mL", "1 liter = 4.2 cups", "÷ 1,000 × 0.33", "÷ 1,000 × 4.4", "sodium ÷ 2,300", "× 18.5 for the low end and × 24.9 for the high end", "703 × pounds ÷ inches ÷ inches"]) assert.ok(text.includes(bit), `missing: ${bit}`);
  const guide = dietGuide();
  assert.deepEqual(guide.map((s) => s.id), ["calories", "macros", "amounts", "weight"]);
  const tables = guide.flatMap((s) => s.blocks).filter((b) => b.t === "table");
  assert.equal(tables.length, 11);
  for (const t of tables) {
    assert.equal(t.widths.length, t.head.length);
    for (const r of t.rows) {
      assert.equal(r.length, t.head.length);
      for (const c of r) assert.ok(String(typeof c === "string" ? c : c.text).trim() && !/NaN|undefined|null/.test(typeof c === "string" ? c : c.text));
    }
  }
  const [work, child, grow3, growBaby, perKg, shares, driA, driB, least, bmiTable, lbTable] = tables;
  assert.deepEqual(work.rows.map((r) => r[2]), ["1.27", "1.375", "1.55", "1.725"]);
  assert.equal(child.rows.length, 8);
  assert.deepEqual(child.rows[0].slice(1), ["−447.51", "3.68", "13.01", "13.15"]);
  assert.deepEqual(child.rows[4].slice(1), ["55.59", "−22.25", "8.43", "17.07"]);
  assert.deepEqual(grow3.rows.map((r) => [r[1], r[2]]), [["20", "15"], ["15", "15"], ["25", "30"], ["20", "20"]]);
  assert.deepEqual(growBaby.rows.map((r) => [r[1], r[2]]), [["200", "180"], ["50", "60"], ["20", "20"], ["20", "15"]]);
  assert.deepEqual(perKg.rows.map((r) => [r[1], r[2]]), [["1.52", "1.52"], ["1", "1.2"], ["0.87", "1.05"], ["0.76", "0.95"], ["0.73 boys, 0.71 girls", "0.85"], ["0.66", "0.8"]]);
  assert.deepEqual(shares.rows[2].slice(1), ["20 to 35%", "45 to 65%", "10 to 35%", "35%"]);
  assert.equal(driA.rows.length, 10);
  assert.deepEqual(driA.rows[6].slice(1), ["3.7 / 2.7", "1,500", "90 / 75", "1.2 / 1.1", "16 / 14", "900 / 700"]);
  assert.deepEqual(driB.rows[7].slice(1), ["15", "2.4", "400", "8 / 18", "1,000", "150"]);
  assert.deepEqual(driB.rows[0].slice(1), ["10", "0.4", "65", "0.27", "200", "110"]);
  assert.equal(least.rows.length, NEEDS.length);
  assert.equal(bmiTable.rows.length, 18);
  assert.deepEqual(bmiTable.rows[8].map((c) => c.text ?? c), ["10", "14.38", "16.92", "19.79", "14.21", "17.16", "20.43"]);
  assert.equal(lbTable.rows.length, 25);
  assert.deepEqual(lbTable.rows[0].map((c) => c.text ?? c), ["0", "5.5", "7.3", "9.5", "5.3", "7.1", "9.3"]);
  // On screen the same blocks draw as tables.
  assert.match(blocksHtml(guide[0].blocks), /<table class="data ltd-table"><thead><tr><th scope="col">Adults \(18 and up\)<\/th>/);
  assert.match(blocksHtml([{ t: "p", runs: "<x>" }, { t: "note", runs: [{ text: "a&b", b: true }] }]), /<p>&lt;x&gt;<\/p><p class="ltd-note"><b>a&amp;b<\/b><\/p>/);
});

test("the paper copy: formulas, every table, two worked examples, a worksheet and the sources", () => {
  const blocks = dietBlocks();
  assert.deepEqual(blocks[0], { t: "part", text: "Diet: what a person needs each day" });
  assert.equal(blocks.filter((b) => b.t === "part").length, 1);
  const h3 = blocks.filter((b) => b.t === "h3").map((b) => b.text);
  assert.deepEqual(h3, ["Work it out by hand", "Calories", "Protein, fat and carbohydrate", "Water, salt, vitamins and minerals by age", "Healthy weight", "Example: a man of 35 years, 5 ft 9 in, 170 lb, moderate work", "Example: a baby girl of 4 months, 24.5 in long, 14 lb", "Worksheet, age 18 and up", "Sources"]);
  assert.deepEqual(blocks.find((b) => b.t === "ol").items, FORMULAS);
  assert.equal(EXAMPLES.length, 2);
  const tables = blocks.filter((b) => b.t === "table");
  assert.equal(tables.length, 11 + 2 + 1);
  const example = tables.find((t) => t.head[0] === "Each day");
  assert.deepEqual(example.rows[1], [{ text: "Calories", b: true }, "2,155 calories", "2,630 calories (Moderate work)"]);
  assert.deepEqual(example.rows[0], [{ text: "Water", b: true }, "2.5 to 3 liters (10½ to 12½ cups)", "3.7 liters (15½ cups)"]);
  const sheet = tables.find((t) => t.head[0] === "Step");
  assert.equal(sheet.rows.length, 15);
  assert.ok(sheet.rows.every((r) => r[1].includes("________")));
  const sources = blocks.filter((b) => b.t === "ul").pop();
  assert.equal(sources.items.length, DIET_SOURCES.length);
  assert.deepEqual(sources.items[0][0], { text: DIET_SOURCES[0][0], link: DIET_SOURCES[0][1] });
  const all = JSON.stringify(blocks);
  assert.ok(!/NaN|undefined|\{fat/.test(all));
  assert.ok(all.includes("1,697 × 1.27 = 2,155 calories"), "the example shows its steps");
});

test("the sources: each one linked once, and the date they were checked", () => {
  assert.equal(DIET_CHECKED, "2026-12-05");
  const urls = new Set();
  for (const [title, url] of DIET_SOURCES) {
    assert.ok(title.length > 10);
    assert.match(url, /^https:\/\//);
    assert.ok(!urls.has(url), `listed once: ${url}`);
    urls.add(url);
  }
  assert.ok(DIET_SOURCES.length >= 25);
});
