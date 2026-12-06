// The Diet view: js/diet.js (the math, the list, the by-hand steps, the page, the paper copy) and
// data/diet.js (the tables and sources). Also that nothing on the Long Term tab reads the Short
// Term tab: not its household, not its code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  DIET_PAGE, LIMITS, WORK, ENERGY, PROTEIN_PER_KG, SHARES, SURVIVE_FAT_SHARE, CARB_G, WATER, SALT, STAGES, DRI,
  SURVIVE, GROUPS, NEEDS, ADULT_BMI, BMI_FOR_AGE, KG_FOR_AGE, DIET_SOURCES, DIET_CHECKED, DIET_PEOPLE, BABY_LENGTH,
  STEPS, EXAMPLE_PEOPLE, EXAMPLES_IN,
} from "../data/diet.js";
import {
  dietPlan, cleanInput, dietPeople, restingCalories, typicalLengthIn, driFor, stageIndex, fluidSteps, healthyWeight,
  needRows, byHandSections, fmt, halves, cupsText, tspText, ageText, heightText, dietGuide, blocksHtml,
  renderDiet, resultsHtml, dietBlocks, exampleCast, energyLinesEveryWork, worksheets, DEFAULT_INPUT, STORE,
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
  assert.match(byHandSections(dietPlan(woman))[5].lines[0], /^Water to survive: 2\.5 to 3 liters for any adult\. No more than the healthy figure, so 2\.5 to 2\.7\. In cups: × 4\.2 = 10½ to 11½\.$/);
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
  assert.equal(byHandSections(n)[0].lines[1], "Length: none entered, so use the typical length at birth, 19.6 in. 19.6 in × 2.54 = 49.8 cm.");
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

const linesOf = (person, id) => byHandSections(dietPlan(person)).find((x) => x.id === id).lines;
const cellOf = (c) => (typeof c === "string" ? c : c.text);
// A block of the method as plain text: a table's rows read "a | b | c".
const blockText = (b) => (b.t === "table" ? [b.head.join(" | "), ...b.rows.map((r) => r.map(cellOf).join(" | "))].join("\n") : typeof b.runs === "string" ? b.runs : b.runs.map((r) => r.text).join(""));

test("every by-hand line checks out on a calculator, for every kind of person", () => {
  assert.equal(checkSums("Low end: 18.5 × 4,761 ÷ 703 = 125 lb. Middle: (125 + 169) ÷ 2 = 147 lb."), 2);
  assert.throws(() => checkSums("Wrong: 2 × 3 = 7."));
  assert.deepEqual(STEPS.map((x) => x.title), ["Kilograms and centimeters", "Calories", "Protein", "Fat", "Carbohydrate", "Water", "Salt", "Vitamins and minerals", "Healthy weight"]);
  let sums = 0;
  for (const person of PEOPLE) {
    const sections = byHandSections(dietPlan(person));
    // One person's sums carry the same step numbers and names as the full method.
    assert.deepEqual(sections.map((x) => [x.n, x.id, x.title]), STEPS.map((x, k) => [k + 1, x.id, x.title]));
    for (const x of sections) {
      assert.ok(x.lines.length >= 1, `${x.id} has a line`);
      for (const line of x.lines) {
        sums += checkSums(line);
        assert.ok(!/NaN|undefined|null|Infinity/.test(line), line);
      }
    }
  }
  assert.ok(sums > 150, `${sums} sums checked`);
  assert.deepEqual(byHandSections(dietPlan({})), []);
});

test("the by-hand lines show the same numbers as the list", () => {
  const p = dietPlan(man);
  const text = byHandSections(p).flatMap((x) => x.lines).join("\n");
  for (const bit of [
    "Weight: 170 lb × 0.4536 = 77.1 kg.", "Height: 5 × 12 + 9 = 69 in. 69 in × 2.54 = 175.3 cm.",
    "Resting calories: 10 × 77.1 + 6.25 × 175.3 − 5 × 35 + 5 = 1,697.",
    "To survive: 1,697 × 1.27 = 2,155 calories.", "Healthy, moderate work: 1,697 × 1.55 = 2,630 calories.",
    "Protein to survive: 77.1 kg × 0.66 = 51 g. Healthy: 77.1 × 0.8 = 62 g.",
    "2,630 × 0.35 ÷ 4 = 230 g on healthy calories", "Fat to survive: 2,155 × 0.17 ÷ 9 = 41 g.",
    "2,630 × 0.65 ÷ 9 = at least 190 g", "Carbohydrate to survive: none", "2,630 × 0.45 ÷ 4 = 296 g", "2.5 to 3 liters for any adult",
    "3.7 liters from the table for the age × 4.2 = 15½ cups", "500 mg of sodium ÷ 2,300 = about ¼ teaspoon of salt",
    "Thiamine to survive: 2,155 ÷ 1,000 × 0.33 = 0.71 mg.", "Niacin to survive: 2,155 ÷ 1,000 × 4.4 = 9.5 mg.",
    "Height times itself: 69 × 69 = 4,761.", "Low end: 18.5 × 4,761 ÷ 703 = 125 lb. High end: 24.9 × 4,761 ÷ 703 = 169 lb.",
    "Middle: (125 + 169) ÷ 2 = 147 lb.", "BMI now: 703 × 170 ÷ 4,761 = 25.1.",
  ]) assert.ok(text.includes(bit), `missing: ${bit}`);
  assert.match(linesOf(woman, "energy")[0], /− 5 × 30 − 161 = 1,317\./);
  // Feet and inches, feet alone, inches alone.
  assert.equal(linesOf({ ...man, ft: 6, inch: 0 }, "units")[1], "Height: 6 × 12 = 72 in. 72 in × 2.54 = 182.9 cm.");
  assert.equal(linesOf({ ...man, ft: 0, inch: 70 }, "units")[1], "Height: 70 in × 2.54 = 177.8 cm.");
  const kid = byHandSections(dietPlan(boy)).flatMap((x) => x.lines).join("\n");
  assert.ok(kid.includes("Not active: −447.51 + 3.68 × 10 + 13.01 × 139.7 + 13.15 × 31.8 + 25 for growing = 1,850 calories."));
  assert.ok(kid.includes("10 kg × 100 + 10 kg × 50 + 11.8 kg × 20 = 1,736 mL, or 1.7 liters"));
  assert.ok(kid.includes("Healthy BMI for a boy of 10 (table): 14.38 to 19.79, typical 16.92."));
  assert.ok(kid.includes("No survival figure is set for a child."));
  // A girl's age number is negative, and reads with a minus sign.
  assert.match(linesOf(girl, "energy")[0], /^Not active: 55\.59 − 22\.25 × 15 \+ 8\.43 × /);
  const baby = byHandSections(dietPlan(babyGirl)).flatMap((x) => x.lines).join("\n");
  assert.ok(baby.includes("Length: 24.5 in × 2.54 = 62.2 cm."));
  assert.ok(baby.includes("Calories: −69.15 + 80 × 0.33 + 2.65 × 62.2 + 54.15 × 6.35 + 60 for growing = 526."));
  assert.ok(baby.includes("Read the weight table at 4 months, girls: 5.1 to 8.1 kg, typical 6.4."));
  assert.ok(baby.includes("all as breast milk or formula"));
  assert.ok(baby.includes("Most protein: no limit is set under 1 year."));
  assert.ok(baby.includes("Fat: 31 g a day, read from the table for the age.") && baby.includes("Carbohydrate: 60 g a day, read from the table for the age."));
  // A baby whose length wasn't measured: the typical length, shown as a sum.
  assert.equal(linesOf({ ...newborn, months: 4 }, "units")[1], "Length: none entered, so use the typical length at 4 months: 19.6 + 1.5 × 3 + 0.8 × 1 = 24.9 in. 24.9 in × 2.54 = 63.2 cm.");
  assert.match(linesOf({ ...newborn, months: 9, lb: 19 }, "units")[1], /at 9 months: 19\.6 \+ 1\.5 × 3 \+ 0\.8 × 3 \+ 0\.53 × 3 = 28\.1 in\./);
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

test("the page: the form, the list, healthy weight, this person's sums, every step of the method and the sources", () => {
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
  // The whole method is on the page whatever is typed: every step open, nothing folded away but the sources.
  assert.match(html, /<h3 id="ltd-hand-heading" class="ltd-h3">Every calculation, by hand<\/h3>/);
  for (const g of dietGuide()) assert.ok(html.includes(`<section class="ltd-step ltd-card" id="ltd-step-${g.id}"`), g.id);
  assert.equal((html.match(/<span class="ltd-step-n">Step \d<\/span>/g) || []).length, 18, "nine steps in the method, the same nine in this person's sums");
  assert.equal((html.match(/data-diet-goto="/g) || []).length, 11);
  assert.equal((html.match(/<div class="ltd-ex">/g) || []).length, Object.values(EXAMPLES_IN).flat().length);
  assert.equal((html.match(/<details/g) || []).length, 1);
  assert.match(html, /<details class="ltm-notes ltd-sec" id="ltd-sec-sources">/);
  assert.doesNotMatch(html, /href="#/, "the frame treats any hash as the Short Term tab");
  // The method doesn't change with the form: a woman doing heavy work, a baby, the same steps.
  const method = (h) => h.slice(h.indexOf('<section class="ltd-hand"'));
  assert.equal(method(renderDiet(woman)), method(html));
  assert.equal(method(renderDiet(babyGirl)), method(html));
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
  assert.equal((html.match(/<h5 class="ltd-hand-h">/g) || []).length, 9);
  assert.match(html, /<h5 class="ltd-hand-h"><span class="ltd-step-n">Step 2<\/span> Calories<\/h5>\s*<ul class="ltd-lines"><li>Resting calories: /);
  assert.ok(html.includes(DIET_PAGE.byHandHint.replace(/'/g, "&#39;")));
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

// ---------- every calculation, by hand ----------

test("the method spells out every case: men and women, each kind of work, every age", () => {
  const guide = dietGuide();
  assert.deepEqual(guide.map((g) => [g.n, g.id, g.title]), [...STEPS.map((x, k) => [k + 1, x.id, x.title]), [null, "glance", "Each need at a glance"], [null, "answers", "The six examples, finished"]]);
  const step = (id) => guide.find((g) => g.id === id).blocks.filter((b) => !b.ex).map(blockText).join("\n");
  const has = (id, bits) => { const text = step(id); for (const bit of bits) assert.ok(text.includes(bit), `${id} is missing: ${bit}`); };
  has("units", ["Kilograms = pounds × 0.4536. Centimeters = inches × 2.54.", "Height in inches = feet × 12", DIET_PAGE.roundingNote, "19.6 in at birth, plus 1.5 in for each month up to 3, 0.8 in for each month from 3 to 6, and 0.53 in for each month after that."]);
  has("energy", [
    "Men | 10 × kg + 6.25 × cm − 5 × age + 5", "Women | 10 × kg + 6.25 × cm − 5 × age − 161",
    "To survive | 1.27 | ", "Healthy, light work | 1.375 | ", "Healthy, moderate work | 1.55 | ", "Healthy, heavy work | 1.725 | ",
    "Boys, not active (to survive) | −447.51 + 3.68 × age + 13.01 × cm + 13.15 × kg", "Boys, light work | 19.12 + 3.68 × age + 8.62 × cm + 20.28 × kg",
    "Boys, moderate work | −388.19 + 3.68 × age + 12.66 × cm + 20.46 × kg", "Boys, heavy work | −671.75 + 3.68 × age + 15.38 × cm + 23.25 × kg",
    "Girls, not active (to survive) | 55.59 − 22.25 × age + 8.43 × cm + 17.07 × kg", "Girls, light work | −297.54 − 22.25 × age + 12.77 × cm + 14.73 × kg",
    "Girls, moderate work | −189.55 − 22.25 × age + 11.74 × cm + 18.34 × kg", "Girls, heavy work | −709.59 − 22.25 × age + 18.22 × cm + 14.25 × kg",
    "3 years | 20 | 15", "4 to 8 years | 15 | 15", "9 to 13 years | 25 | 30", "14 to 18 years | 20 | 20",
    "Boys | −716.45 − 1 × age + 17.82 × cm + 15.06 × kg", "Girls | −69.15 + 80 × age + 2.65 × cm + 54.15 × kg", "Age in years = months ÷ 12",
    "Under 3 months | 200 | 180", "3 to 5 months | 50 | 60", "6 to 11 months | 20 | 20", "1 and 2 years | 20 | 15",
  ]);
  has("protein", ["0 to 6 months | 1.52 | 1.52", "7 to 12 months | 1 | 1.2", "1 to 3 years | 0.87 | 1.05", "4 to 13 years | 0.76 | 0.95", "14 to 18 years | 0.73 boys, 0.71 girls | 0.85", "19 and older | 0.66 | 0.8",
    "Under 1 year | No limit set.", "1 to 3 years | calories × 0.20 ÷ 4", "4 to 18 years | calories × 0.30 ÷ 4", "19 and older | calories × 0.35 ÷ 4", "rabbit starvation"]);
  has("fat", ["survival calories × 0.17 ÷ 9", "Under 1 year | 31 g a day to 6 months, 30 g from 7 to 12 months | From breast milk or formula",
    "1 to 3 years | calories × 0.30 ÷ 9, up to calories × 0.40 ÷ 9 | calories × 0.80 ÷ 9", "4 to 18 years | calories × 0.25 ÷ 9, up to calories × 0.35 ÷ 9 | calories × 0.70 ÷ 9",
    "19 and older | calories × 0.20 ÷ 9, up to calories × 0.35 ÷ 9 | calories × 0.65 ÷ 9", "only meat and fish"]);
  has("carb", ["To survive: none, if protein and fat fill the calories.", "130 g or more.", "calories × 0.45 ÷ 4, up to calories × 0.65 ÷ 4", "60 g a day to 6 months, 95 g from 7 to 12 months"]);
  has("water", ["age 19 and up: 2.5 to 3 liters,", "ages 1 to 18, by weight:", "100 mL for each of the first 10 kg, plus 50 mL for each of the next 10 kg, plus 20 mL for each kg after that. No more than 2,400 mL",
    "No plain water under 6 months.", "1 liter = 4.2 cups = 33.8 fl oz.", "0 to 6 months | 0.7 | 0.7", "9 to 13 years | 2.4 | 2.1", "14 to 18 years | 3.3 | 2.3", "19 to 30 years | 3.7 | 2.7", "Over 70 | 3.7 | 2.7"]);
  has("salt", ["Teaspoons of salt = milligrams of sodium ÷ 2,300.", "age 18 and up: about 500 mg of sodium, about ¼ teaspoon of salt.", "0 to 6 months | 110 | From breast milk or formula", "1 to 3 years | 800 | ⅓ teaspoon", "9 to 13 years | 1,200 | ½ teaspoon", "19 to 30 years | 1,500 | ⅔ teaspoon"]);
  has("vitamins", ["Vitamin C | 10 mg", "Thiamine (vitamin B1) | survival calories ÷ 1,000 × 0.33 mg", "Niacin (vitamin B3) | survival calories ÷ 1,000 × 4.4 mg", "Iodine | more than 20 mcg", "Vitamins A, D and B12, folate, iron, calcium | No set figure.",
    "0 to 6 months | 40 | 0.2 | 2 | 400 | 10", "19 to 30 years | 90 / 75 | 1.2 / 1.1 | 16 / 14 | 900 / 700 | 15", "Over 70 | 90 / 75 | 1.2 / 1.1 | 16 / 14 | 900 / 700 | 20",
    "0 to 6 months | 0.4 | 65 | 0.27 | 200 | 110", "31 to 50 years | 2.4 | 400 | 8 / 18 | 1,000 | 150", "51 to 70 years | 2.4 | 400 | 8 | 1,000 / 1,200 | 150", "1 mcg = 40 IU", DIET_PAGE.notCovered]);
  has("weight", ["Low end = 18.5 × inches × inches ÷ 703. High end = 24.9 × inches × inches ÷ 703. Middle = (low + high) ÷ 2.", "BMI = 703 × pounds ÷ inches ÷ inches.",
    "Under 18.5 is underweight, 18.5 to under 25 a healthy weight, 25 to under 30 overweight, and 30 or more obesity.", "weight in pounds = BMI × inches × inches ÷ 703",
    "10 | 14.38 | 16.92 | 19.79 | 14.21 | 17.16 | 20.43", "19 | 18.94 | 22.78 | 26.72 | 17.81 | 21.65 | 26.3", "0 | 5.5 | 7.3 | 9.5 | 5.3 | 7.1 | 9.3", "24 | 21.6 | 26.9 | 33.3 | 20.3 | 25.4 | 32.2", "kilograms × 2.2046"]);
  // The tables are whole: every row as wide as its head, nothing empty.
  const tables = guide.flatMap((g) => g.blocks).filter((b) => b.t === "table");
  assert.equal(tables.length, 20);
  for (const t of tables) {
    assert.equal(t.widths.length, t.head.length);
    for (const r of t.rows) {
      assert.equal(r.length, t.head.length);
      for (const c of r) assert.ok(String(cellOf(c)).trim() && !/NaN|undefined|null/.test(cellOf(c)), JSON.stringify(r));
    }
  }
  const rows = (id) => guide.find((g) => g.id === id).blocks.filter((b) => b.t === "table").map((t) => t.rows.length);
  assert.deepEqual(rows("energy"), [2, 4, 8, 4, 2, 4]);
  assert.deepEqual(rows("weight"), [18, 25]);
  assert.deepEqual(rows("vitamins"), [5, 10, 10]);
  assert.deepEqual([rows("units"), rows("protein"), rows("fat"), rows("water"), rows("salt")], [[6], [6, 4], [4], [10], [10]]);
  // Each need at a glance, and the six examples' finished lists (the same numbers the calculator gives).
  const glance = guide.find((g) => g.id === "glance").blocks[0];
  assert.deepEqual(glance.rows.map((r) => [cellOf(r[0]), r[1]]), NEEDS.map((n) => [n.name, n.rule]));
  const [survive, healthy] = guide.find((g) => g.id === "answers").blocks.filter((b) => b.t === "table");
  assert.deepEqual(survive.head, ["Each day", "The man", "The woman", "The boy", "The girl", "The toddler", "The baby"]);
  assert.deepEqual(survive.rows[1].map(cellOf), ["Calories", "2,155 calories", "1,673 calories", "1,850 calories", "1,982 calories", "846 calories", "562 calories"]);
  assert.deepEqual(healthy.rows[1].map(cellOf), ["Calories", "2,630 calories", "1,811 calories", "2,278 calories", "2,332 calories", "846 calories", "562 calories"]);
  assert.deepEqual(survive.rows[3].map(cellOf), ["Protein, at most", "189 g", "146 g", "139 g", "149 g", "42 g", "No limit set"]);
  assert.equal(survive.rows.length, NEEDS.length);
  const cast = exampleCast();
  cast.forEach((c, k) => NEEDS.forEach((n, r) => {
    const row = c.plan.rows.find((x) => x.id === n.id);
    if (row) assert.deepEqual([cellOf(survive.rows[r][k + 1]), cellOf(healthy.rows[r][k + 1])], [row.survive.main, row.healthy.main]);
  }));
  // On screen the same blocks draw as tables, and an example as a titled list.
  assert.match(blocksHtml(guide[1].blocks), /<table class="data ltd-table"><thead><tr><th scope="col">Resting calories<\/th><th scope="col">Sum<\/th><\/tr><\/thead><tbody><tr><th scope="row">Men<\/th><td>10 × kg \+ 6\.25 × cm − 5 × age \+ 5<\/td><\/tr>/);
  assert.match(blocksHtml(guide[1].blocks), /<div class="ltd-ex"><p class="ltd-ex-who">The man<\/p><ul><li>Resting calories: 10 × 77\.1 \+ 6\.25 × 175\.3 − 5 × 35 \+ 5 = 1,697\.<\/li>/);
  assert.match(blocksHtml([{ t: "p", runs: "<x>" }, { t: "note", runs: [{ text: "a&b", b: true }] }, { t: "ul", items: ["<y>"] }]), /<p>&lt;x&gt;<\/p><p class="ltd-note"><b>a&amp;b<\/b><\/p><ul><li>&lt;y&gt;<\/li><\/ul>/);
});

test("six examples are worked under the steps, for every kind of work, and every sum checks out", () => {
  const cast = exampleCast();
  assert.deepEqual(cast.map((c) => [c.id, c.label, c.plan.kind, c.plan.baby]), [["man", "The man", "adult", false], ["woman", "The woman", "adult", false], ["boy", "The boy", "child", false], ["girl", "The girl", "child", false], ["toddler", "The toddler", "under3", false], ["baby", "The baby", "under3", true]]);
  assert.deepEqual(cast.map((c) => c.about), ["35 years, 5 ft 9 in, 170 lb, moderate work", "30 years, 5 ft 4 in, 135 lb, light work", "10 years, 4 ft 7 in, 70 lb, heavy work", "15 years, 5 ft 3 in, 115 lb, moderate work", "1 year 6 months, 2 ft 8 in, 23 lb", "4 months, length not measured, 15 lb"]);
  assert.equal(EXAMPLE_PEOPLE.length, 6);
  assert.ok(cast[5].plan.lengthAssumed && cast.every((c) => c.plan.ok));
  // Which examples each step shows: all six for calories, then one for each way the sum goes.
  assert.deepEqual(Object.keys(EXAMPLES_IN), STEPS.slice(1).map((x) => x.id));
  const guide = dietGuide();
  for (const [id, who] of Object.entries(EXAMPLES_IN)) {
    const shown = guide.find((g) => g.id === id).blocks.filter((b) => b.ex);
    assert.deepEqual(shown.map((b) => b.lead), who.map((w) => cast.find((c) => c.id === w).label), id);
    for (const b of shown) {
      assert.equal(b.t, "p");
      assert.deepEqual(b.runs, [{ text: `${b.lead}. `, b: true }, { text: b.lines.join(" ") }]);
    }
  }
  assert.deepEqual(EXAMPLES_IN.energy, ["man", "woman", "boy", "girl", "toddler", "baby"]);
  // Step 1 lists the six, with their pounds and inches turned into kilograms and centimeters.
  const first = guide[0].blocks.find((b) => b.t === "table");
  assert.deepEqual(first.rows[0].map(cellOf), ["The man: 35 years, 5 ft 9 in, 170 lb, moderate work", "170 lb × 0.4536 = 77.1 kg.", "5 × 12 + 9 = 69 in. 69 in × 2.54 = 175.3 cm."]);
  assert.deepEqual(first.rows[5].map(cellOf), ["The baby: 4 months, length not measured, 15 lb", "15 lb × 0.4536 = 6.8 kg.", "None entered, so use the typical length at 4 months: 19.6 + 1.5 × 3 + 0.8 × 1 = 24.9 in. 24.9 in × 2.54 = 63.2 cm."]);
  // Calories: light, moderate and heavy work for each grown-up and each child, not only the one picked.
  assert.deepEqual(energyLinesEveryWork(man), [
    "Resting calories: 10 × 77.1 + 6.25 × 175.3 − 5 × 35 + 5 = 1,697.", "To survive: 1,697 × 1.27 = 2,155 calories.",
    "Healthy, light work: 1,697 × 1.375 = 2,333 calories.", "Healthy, moderate work: 1,697 × 1.55 = 2,630 calories.", "Healthy, heavy work: 1,697 × 1.725 = 2,927 calories.",
  ]);
  assert.deepEqual(energyLinesEveryWork({ ...man, work: "heavy" }), energyLinesEveryWork(man), "the same whichever work is picked");
  assert.deepEqual(energyLinesEveryWork(woman).slice(0, 3), ["Resting calories: 10 × 61.2 + 6.25 × 162.6 − 5 × 30 − 161 = 1,317.", "To survive: 1,317 × 1.27 = 1,673 calories.", "Healthy, light work: 1,317 × 1.375 = 1,811 calories."]);
  assert.deepEqual(energyLinesEveryWork(boy), [
    "Not active (to survive): −447.51 + 3.68 × 10 + 13.01 × 139.7 + 13.15 × 31.8 + 25 for growing = 1,850 calories.",
    "Healthy, light work: 19.12 + 3.68 × 10 + 8.62 × 139.7 + 20.28 × 31.8 + 25 for growing = 1,930 calories.",
    "Healthy, moderate work: −388.19 + 3.68 × 10 + 12.66 × 139.7 + 20.46 × 31.8 + 25 for growing = 2,093 calories.",
    "Healthy, heavy work: −671.75 + 3.68 × 10 + 15.38 × 139.7 + 23.25 × 31.8 + 25 for growing = 2,278 calories.",
  ]);
  assert.equal(energyLinesEveryWork(EXAMPLE_PEOPLE[3].input).length, 4);
  assert.deepEqual(energyLinesEveryWork(toddler), linesOf(toddler, "energy"));
  // Every sum in the method, examples and tables alike, worked again.
  let sums = 0;
  for (const g of guide) for (const b of g.blocks) {
    const texts = b.ex ? b.lines : b.t === "table" ? b.rows.flat().map(cellOf) : [blockText(b)];
    for (const t of texts) {
      sums += checkSums(t);
      assert.ok(!/NaN|undefined|null|Infinity|[{}]/.test(t), t);
    }
  }
  assert.ok(sums > 75, `${sums} sums checked`);
});

// ---------- the paper copy ----------

test("the paper copy: the nine steps with every table and example, three worksheets and the sources", () => {
  const blocks = dietBlocks();
  assert.deepEqual(blocks[0], { t: "part", text: "Diet: what a person needs each day" });
  assert.equal(blocks.filter((b) => b.t === "part").length, 1);
  assert.deepEqual(blocks.filter((b) => b.t === "h3").map((b) => b.text), [
    ...STEPS.map((x, k) => `Step ${k + 1}. ${x.title}`), "Each need at a glance", "The six examples, finished",
    "Worksheet: age 18 and up", "Worksheet: ages 3 to 17", "Worksheet: under 3", "Sources",
  ]);
  // Only the report's own block shapes: the screen-only parts of an example are dropped.
  for (const b of blocks) {
    assert.ok(["part", "h3", "p", "note", "ul", "table"].includes(b.t), b.t);
    if (b.t === "p") assert.deepEqual(Object.keys(b), ["t", "runs"]);
  }
  const guide = dietGuide();
  const tables = blocks.filter((b) => b.t === "table");
  assert.equal(tables.length, guide.flatMap((g) => g.blocks).filter((b) => b.t === "table").length + 3);
  assert.equal(blocks.filter((b) => b.t === "p").length, 1 + guide.flatMap((g) => g.blocks).filter((b) => b.t === "p").length);
  // Three blank worksheets, one for each way the sums go, numbered by step.
  const sheets = worksheets();
  assert.deepEqual(sheets.map((w) => [w.title, w.rows.length]), [["Worksheet: age 18 and up", 16], ["Worksheet: ages 3 to 17", 13], ["Worksheet: under 3", 12]]);
  sheets.forEach((w, k) => {
    for (const r of w.rows) assert.equal(r.length, 3);
    assert.ok(w.rows.filter((r) => r[2].includes("________")).length >= w.rows.length - 1);
    const printed = tables[tables.length - 3 + k];
    assert.deepEqual([printed.head, printed.rows], [["Step", "Sum", "Your numbers"], w.rows]);
  });
  const adult = sheets[0].rows.map((r) => r[1]).join("\n");
  for (const bit of ["Pounds × 0.4536 = kilograms", "10 × kg + 6.25 × cm − 5 × age + 5 for a man, or − 161 instead of + 5 for a woman = resting calories", "Resting × 1.27 = calories to survive", "Resting × 1.375 (light work), 1.55 (moderate) or 1.725 (heavy) = healthy calories", "kg × 0.66 = protein to survive. kg × 0.8 = healthy protein", "Healthy calories × 0.35 ÷ 4 = the most protein", "Survival calories × 0.17 ÷ 9 = fat to survive", "Healthy calories × 0.65 ÷ 9 = the least fat with no carbohydrate", "× 18.5, and × 24.9 = healthy weight"]) assert.ok(adult.includes(bit), `missing: ${bit}`);
  const child = sheets[1].rows.map((r) => r[1]).join("\n");
  for (const bit of ["The not-active sum for the sex, plus growing = calories to survive", "Healthy calories × 0.30 ÷ 4 = the most protein (age 3: × 0.20)", "× 0.25 ÷ 9, and × 0.35 ÷ 9 = healthy fat (age 3: × 0.30 and × 0.40)", "First 10 kg × 100 + next 10 kg × 50 + the rest × 20 = water to survive, in mL (2,400 at most)"]) assert.ok(child.includes(bit), `missing: ${bit}`);
  const sources = blocks.filter((b) => b.t === "ul").pop();
  assert.equal(sources.items.length, DIET_SOURCES.length);
  assert.deepEqual(sources.items[0][0], { text: DIET_SOURCES[0][0], link: DIET_SOURCES[0][1] });
  const all = JSON.stringify(blocks);
  assert.ok(!/NaN|undefined|\{fat/.test(all));
  for (const bit of ["1,697 × 1.27 = 2,155 calories", "Healthy, heavy work: 1,697 × 1.725 = 2,927 calories.", "Women", "Girls, heavy work", "Under 3 months"]) assert.ok(all.includes(bit), `the paper has: ${bit}`);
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
