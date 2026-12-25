import { test } from "node:test";
import assert from "node:assert/strict";
import { splitRounded, planPerson, planHousehold, childEER, adultMaintenance, toKg, cupsText, validatePerson, strawPacks, waterCups, waterUse, infantDay } from "../js/calc.js";
import { buildPdf } from "../js/pdf.js";
import { gearItems, lineHint, withHave, shoppingNotes, cookingData, onePotData, HL_START, storeGroups } from "../js/content.js";
import { MAX_LB_PER_BUCKET, PRODUCTS } from "../js/data.js";

const brett = { name: "Brett", sex: "male", age: 30, heightIn: 72, weightLb: 200, activity: "light", flags: {} };

test("Brett reproduces the report's rations", () => {
  const pl = planPerson(brett, 182);
  assert.equal(pl.mode, "lose");
  assert.equal(pl.goalLb, 180);
  assert.equal(pl.phase1.rice, 1.25);
  assert.equal(pl.phase1.beans, 1);
  assert.equal(pl.phase1.oil, 2);
  assert.equal(Math.round(pl.phase1Kcal), 2174);
  assert.equal(Math.round(pl.phase1Protein), 78);
  assert.equal(pl.hold.rice, 1.75);
  assert.equal(Math.round(pl.holdKcal), 2631);
  assert.equal(pl.minRice, 1);
  // At "light" activity he is still losing at the end of six months.
  assert.ok(pl.sim.endLb > 179 && pl.sim.endLb < 183, `end ${pl.sim.endLb}`);
});

test("Maintenance at 180 lb, light activity, is about 2,495", () => {
  assert.equal(Math.round(adultMaintenance(brett, toKg(180))), 2495);
});

test("Child equations match the 2023 DRI", () => {
  // 1-year-old boy, 30 in, 22 lb: -716.45 - 1 + 17.82*76.2 + 15.06*9.98 + 20
  const boy = { sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light" };
  assert.equal(Math.round(childEER(boy)), Math.round(-716.45 - 1 + 17.82 * 76.2 + 15.06 * toKg(22) + 20));
  const girl = { sex: "female", age: 2, heightIn: 34, weightLb: 27, activity: "light" };
  assert.equal(Math.round(childEER(girl)), Math.round(-69.15 + 160 + 2.65 * 86.36 + 54.15 * toKg(27) + 15));
  const teen = { sex: "female", age: 15, heightIn: 64, weightLb: 120, activity: "light" };
  assert.equal(Math.round(childEER(teen)), Math.round(-297.54 - 22.25 * 15 + 12.77 * 162.56 + 14.73 * toKg(120) + 20));
});

test("Toddler gets whole milk and drops, no dieting", () => {
  const pl = planPerson({ name: "Baby", sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light", flags: {} }, 182);
  assert.equal(pl.mode, "child");
  assert.equal(pl.phase1.whole, 2);
  assert.equal(pl.phase1.milk, 0);
  assert.equal(pl.supplement.key, "drops");
  assert.ok(pl.phase1Kcal > 650 && pl.phase1Kcal < 1000, `kcal ${pl.phase1Kcal}`);
});

test("Peanut allergy removes peanut butter", () => {
  const pl = planPerson({ ...brett, flags: { peanut: true } }, 182);
  assert.equal(pl.phase1.pb, 0);
  assert.equal(pl.phase1.oil, 3);
});

test("Small woman stays at or above 1,200 kcal", () => {
  const pl = planPerson({ name: "A", sex: "female", age: 40, heightIn: 60, weightLb: 160, activity: "sedentary", flags: {} }, 182);
  assert.equal(pl.mode, "lose");
  assert.ok(pl.phase1Kcal >= 1200);
  assert.ok(pl.floorKcal >= 1200);
});

test("Pregnant women never get a loss ration", () => {
  const pl = planPerson({ name: "B", sex: "female", age: 28, heightIn: 65, weightLb: 190, activity: "light", flags: { pregnant: true } }, 182);
  assert.equal(pl.mode, "pregnant");
  assert.equal(pl.phase1.milk, 2);
});

test("Household shopping list adds up", () => {
  const hh = planHousehold({ months: 6, reservePct: 20, hasScale: false, people: [brett] });
  const rice = hh.lines.find((l) => l.key === "rice");
  assert.equal(rice.qty, 3);
  const buckets = hh.lines.find((l) => l.key === "buckets");
  assert.ok(buckets.qty >= 1);
  // Food and storage, then the one-time gear (fire, water and cooking).
  const food = hh.total - hh.byGroup.gear;
  assert.ok(food > 200 && food < 600, `food and storage ${food}`);
  assert.ok(hh.byGroup.gear > 400 && hh.byGroup.gear < 700, `gear ${hh.byGroup.gear}`);
});

test("Validation: babies of any length are fine, missing fields are caught", () => {
  // A newborn with no length entered, and one 12 inches long.
  assert.equal(validatePerson({ sex: "male", age: 0, heightIn: NaN, weightLb: 7, activity: "light", feeding: "formula" }).length, 0);
  assert.equal(validatePerson({ sex: "female", age: 0, heightIn: 12, weightLb: 5, activity: "light", feeding: "breast" }).length, 0);
  assert.ok(validatePerson({ sex: "male", age: 0, heightIn: NaN, weightLb: 2, activity: "light" }).length > 0);
  // A newborn typed in as age 1 gets pointed to age 0.
  assert.match(validatePerson({ sex: "male", age: 1, heightIn: 12, weightLb: 10, activity: "light" })[0], /set the age to 0/);
  assert.equal(validatePerson(brett).length, 0);
});

test("Cup text is easy to measure", () => {
  assert.equal(cupsText(1.25), "1¼ cups");
  assert.equal(cupsText(0.375), "¼ cup + 2 tbsp");
  assert.equal(cupsText(0.125), "2 tbsp");
  assert.equal(cupsText(0.5), "½ cup");
});

test("LifeStraw packs: cheapest mix, one straw each, spare only when cheap", () => {
  const ks = (n) => strawPacks(n).packs.map((p) => `${p.qty}x${p.key}`).join("+");
  assert.equal(ks(1), "1xstraw1");
  assert.equal(ks(2), "1xstraw3"); // a spare for $3.09 more than two singles
  assert.equal(ks(3), "1xstraw3");
  assert.equal(ks(4), "1xstraw3+1xstraw1");
  for (let n = 1; n <= 12; n++) {
    const r = strawPacks(n);
    assert.ok(r.straws >= n && r.straws <= n + 1, `n=${n} straws=${r.straws}`);
  }
});

test("Gear goes on the list unless the household already has it", () => {
  const kids = [brett, { name: "T", sex: "female", age: 2, heightIn: 34, weightLb: 27, activity: "light", flags: {} }];
  const hh = planHousehold({ months: 6, people: kids });
  const keys = hh.lines.map((l) => l.key);
  assert.ok(["lighters", "axe", "pot", "tripod", "disc"].every((k) => keys.includes(k)));
  // The 2-year-old is too young for a straw, so Brett gets a single.
  assert.equal(hh.lines.find((l) => l.key === "straw1").qty, 1);
  const owned = planHousehold({ months: 6, people: kids, owned: { lighters: true, filters: true, axe: true, scale: true, bladder: true, diverter: true, timer: true, pot: true, tripod: true, disc: true, measure: true } });
  assert.ok(!owned.lines.some((l) => l.group === "gear" || l.key === "scale"));
  assert.ok(keys.includes("measure"));
});

test("Walmart plan needs no Costco and keeps the same food amounts", () => {
  const c = planHousehold({ months: 6, people: [brett], store: "costco" });
  const w = planHousehold({ months: 6, people: [brett], store: "walmart" });
  assert.ok(!w.lines.some((l) => l.store === "Costco"));
  assert.equal(w.lines.find((l) => l.key === "rice").store, "Walmart");
  assert.equal(c.lines.find((l) => l.key === "rice").amountText, w.lines.find((l) => l.key === "rice").amountText);
  assert.equal(Math.round(c.other.total), Math.round(w.total));
  for (const l of [...c.lines, ...w.lines]) assert.ok(l.url.startsWith("https://") && l.price > 0, l.key);
});

test("Every food and vitamin on the list says how long it keeps", () => {
  const baby = { name: "Baby", sex: "female", age: 0.6, feeding: "both", heightIn: 26, weightLb: 17, activity: "light", flags: {} };
  const toddler = { name: "Toddler", sex: "male", age: 1, heightIn: 31, weightLb: 24, activity: "light", flags: {} };
  const kid = { name: "Kid", sex: "female", age: 8, heightIn: 50, weightLb: 56, activity: "light", flags: {} };
  for (const store of ["costco", "walmart"]) {
    const hh = planHousehold({ months: 6, people: [brett, kid, toddler, baby], store });
    const food = hh.lines.filter((l) => l.group === "food");
    const keys = food.map((l) => l.key);
    for (const k of ["rice", "beans", "oats", "pb", "oil", "salt", "whole", "formula", "cereal", "dropsD", "multiKids", "vitC"]) assert.ok(keys.includes(k), `${store} has ${k}`);
    for (const l of food) assert.ok(l.keeps && l.keeps.length > 5, `${store} ${l.key} has no keep time`);
    for (const l of hh.lines.filter((l) => l.group !== "food")) assert.equal(l.keeps, undefined, l.key);
  }
});

test("Vitamins: one a day per person, enough bottles for the months plus the reserve", () => {
  const her = { name: "Jo", sex: "female", age: 33, heightIn: 65, weightLb: 150, activity: "light", flags: {} };
  const older = { name: "Ann", sex: "female", age: 60, heightIn: 64, weightLb: 140, activity: "light", flags: {} };
  const small = { name: "Kai", sex: "male", age: 3, heightIn: 38, weightLb: 32, activity: "light", flags: {} };
  const hh = planHousehold({ months: 6, reservePct: 20, people: [brett, her, older, small] });
  const line = (k) => hh.lines.find((l) => l.key === k);
  const days = hh.days;
  assert.equal(line("multiMen").amountText, `${Math.ceil(days * 1.2)} tablets`);
  assert.equal(line("multiMen").qty, 1); // 300 tablets
  assert.equal(line("multiWomen").qty, 1);
  assert.equal(line("multiWomen50").qty, 2); // 200-tablet bottles
  assert.equal(line("multiKids").amountText, `${Math.ceil(days * 0.5 * 1.2)} tablets`); // ½ tablet at ages 2–3
  assert.equal(line("prenatal"), undefined);
});

test("A pregnant woman gets a prenatal vitamin instead of the regular one", () => {
  const pregnant = { name: "Jo", sex: "female", age: 30, heightIn: 65, weightLb: 150, activity: "light", flags: { pregnant: true } };
  assert.equal(planPerson(pregnant, 182).supplement.key, "prenatal");
  for (const store of ["costco", "walmart"]) {
    const hh = planHousehold({ months: 6, people: [brett, pregnant], store });
    const keys = hh.lines.map((l) => l.key);
    assert.ok(keys.includes("prenatal"), store);
    assert.ok(!keys.includes("multiWomen"), store);
    assert.equal(hh.lines.find((l) => l.key === "prenatal").qty, 1); // 250 tablets
  }
  const nursing = { ...pregnant, flags: { breastfeeding: true } };
  assert.equal(planPerson(nursing, 182).supplement.key, "multiWomen");
});

test("Bathtub water: the list has the waterBOB or the V-TOP drain cover, whichever is picked", () => {
  const bob = planHousehold({ months: 6, people: [brett] });
  const cover = planHousehold({ months: 6, people: [brett], tub: "drainCover" });
  const have = planHousehold({ months: 6, people: [brett], tub: "drainCover", owned: { bladder: true } });
  const keys = (hh) => hh.lines.map((l) => l.key);
  assert.ok(keys(bob).includes("bladder") && !keys(bob).includes("drainCover"));
  assert.ok(keys(cover).includes("drainCover") && !keys(cover).includes("bladder"));
  assert.ok(!keys(have).includes("bladder") && !keys(have).includes("drainCover"));
  // One row: the picked choice is counted, and the other is shown with it as "or".
  const bobLine = bob.lines.find((l) => l.key === "bladder");
  const coverLine = cover.lines.find((l) => l.key === "drainCover");
  assert.equal(bobLine.alt.key, "drainCover");
  assert.equal(bobLine.alt.url, PRODUCTS.drainCover.url);
  assert.equal(coverLine.alt.key, "bladder");
  assert.equal(bob.total - bobLine.cost + PRODUCTS.drainCover.price, cover.total);
  assert.match(lineHint(bobLine, true), /V-TOP drain cover/);
  assert.match(lineHint(coverLine, true), /waterBOB/);
  for (const hh of [bob, cover]) {
    const card = gearItems(hh).find((it) => it.key === "bladder");
    assert.equal(card.title, "Water: waterBOB bathtub bladder or V-TOP drain cover");
    assert.ok(card.links.some((l) => l.url === PRODUCTS.drainCover.url));
    assert.match(card.notes[0].text, /LifeStraw/);
  }
  assert.match(gearItems(cover).find((it) => it.key === "bladder").buy, /^One 2-pack/);
});

test("Food ticked Already have comes off the totals and nothing else changes", () => {
  const hh = planHousehold({ months: 6, people: [brett] });
  const rice = hh.lines.find((l) => l.key === "rice");
  const v = withHave(hh, new Set(["rice"]));
  assert.equal(v.total, hh.total - rice.cost);
  assert.equal(v.other.total, hh.other.total - hh.other.lines.find((l) => l.key === "rice").cost);
  assert.ok(!v.shopLines.some((l) => l.key === "rice"));
  assert.ok(v.lines.some((l) => l.key === "rice"), "still listed on the page");
  assert.equal(v.buckets, hh.buckets, "buckets still count the rice");
  assert.equal(withHave(hh, new Set()), hh);
});

test("Owning the pot doesn't change the cooking or one-pot text", () => {
  const a = planHousehold({ months: 6, people: [brett] });
  const b = planHousehold({ months: 6, people: [brett], owned: { pot: true, tripod: true, disc: true } });
  assert.deepEqual(cookingData(b), cookingData(a));
  assert.deepEqual(onePotData(b), onePotData(a));
});

test("Plan numbers in the cooking text are marked for the page, never in the PDF", () => {
  const hh = planHousehold({ months: 6, people: [brett] });
  assert.ok(cookingData(hh).rice.includes(HL_START));
  assert.ok(!JSON.stringify(cookingData(hh).rows).includes(HL_START), "table cells stay plain");
  assert.ok(!JSON.stringify(buildPdf(hh, { date: "today" })).includes(HL_START));
});

test("The notes say which gear is slow to arrive", () => {
  const hh = planHousehold({ months: 6, people: [brett] });
  assert.ok(shoppingNotes(hh).some((n) => /^LifeStraws, mylar bags, food buckets and the rain diverter kit can take a month or more/.test(n)));
  const owned = planHousehold({ months: 6, people: [brett], owned: { filters: true, diverter: true } });
  assert.ok(shoppingNotes(owned).some((n) => n.startsWith("Mylar bags and food buckets can take")));
});

test("The PDF reads right on paper: no page-only wording, and it says what was left off", () => {
  const kid = { name: "Kid", sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light", flags: {} };
  for (const tub of ["bladder", "drainCover"]) {
    const hh = withHave(planHousehold({ months: 6, people: [brett, kid], tub, owned: { pot: true } }), new Set(["rice"]));
    hh.ownedItems = ["White rice", "Cast iron camp Dutch oven"];
    const text = JSON.stringify(buildPdf(hh, { date: "today" }).content);
    for (const bad of ["Why?", "Tick ", "Tap ", "in its row", "at the top of the page", "Each card has a switch", "pick it at the top"]) assert.ok(!text.includes(bad), `${tub}: ${bad}`);
    assert.ok(text.includes("Left off because you already have them: "));
    // Owned food leaves the shopping table (it stays in the Shelf Life table: it still has to keep).
    const count = (x) => (JSON.stringify(buildPdf({ ...x, ownedItems: [] }, { date: "today" }).content).match(/White rice/g) || []).length;
    const full = planHousehold({ months: 6, people: [brett, kid], tub, owned: { pot: true } });
    assert.equal(count(hh), count(full) - 1, "owned food isn't printed in the shopping list");
    // Open tub water isn't safe to drink as it is, so milk water only comes from the sealed bag.
    assert.equal(text.includes("or water from the waterBOB"), tub === "bladder");
  }
});

test("Buckets, mylar bags and the scale sit in the gear table, after the other gear", () => {
  for (const store of ["costco", "walmart"]) {
    const hh = planHousehold({ months: 6, people: [brett], store });
    const groups = storeGroups(hh);
    const gear = groups[groups.length - 1];
    assert.equal(gear.title, "Fire, Water And Cooking Gear");
    assert.deepEqual(gear.lines.slice(-3).map((l) => l.key), ["buckets", "mylar", "scale"]);
    for (const g of groups.slice(0, -1)) assert.ok(g.lines.every((l) => l.group === "food"), g.title);
    assert.ok(Math.abs(groups.reduce((t, g) => t + g.total, 0) - hh.total) < 0.01);
  }
});

test("Drinking water: ½ gallon for adults, less for small children", () => {
  assert.equal(waterCups(brett), 8);
  assert.equal(waterCups({ sex: "male", age: 1, flags: {} }), 4);
  assert.equal(waterCups({ sex: "female", age: 30, flags: { breastfeeding: true } }), 13);
});

test("PDF definition covers the whole report and avoids missing glyphs", () => {
  const hh = planHousehold({ months: 6, people: [brett, { name: "Kid", sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light", flags: {} }] });
  const doc = buildPdf(hh, { date: "November 23, 2026" });
  const text = JSON.stringify(doc.content);
  for (const heading of ["Daily amounts", "Cooking", "Or all in one pot", "Cooking over a fire", "Eating it every day", "Shopping List Grand Total", "Shelf Life", "Fridge and freezer food after the grid goes down", "Fire, Water, Cooking And Storage", "Storage: mylar bags, oxygen absorbers and buckets", "How many absorbers", "Weekly Weigh-In", "Keep your muscle", "How The Numbers Are Worked Out"]) {
    assert.ok(text.includes(heading), heading);
  }
  assert.ok(!/[⅓⅔]/.test(text));
});

test("Water: Brett uses about 1.3 gallons a day, so a waterBOB lasts about 11 weeks", () => {
  const big = { ...brett, weightLb: 220 };
  const pl = planPerson(big, 182);
  const w = waterUse(pl);
  // 8 to drink; rice 1½ × 2 + oats ½ × 2 + milk 1 + beans 1 × 3 = 8 to cook; beans 1 × 5 to soak
  assert.deepEqual([w.drink, w.cook, w.soak], [8, 8, 5]);
  const hh = planHousehold({ months: 6, people: [big] });
  assert.equal(Math.round(hh.gear.bladderDays), 76);
  assert.ok(hh.lines.some((l) => l.key === "diverter" && l.store === "Home Depot"));
  assert.ok(hh.lines.some((l) => l.key === "timer" && l.price > 0));
});

test("Young children's milk water isn't counted twice", () => {
  const pl = planPerson({ name: "Leo", sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light", flags: {} }, 182);
  const w = waterUse(pl);
  assert.equal(w.drink, 2); // 4 cups including 2 cups of milk
});

test("Newborn on formula: 2½ oz per pound, capped at 32 oz, with vitamin D until 32 oz", () => {
  assert.equal(infantDay(0, 8, "formula").formula, 20);
  assert.equal(infantDay(3, 14, "formula").formula, 32);
  assert.equal(infantDay(3, 14, "formula").dropsD, 0);
  assert.equal(infantDay(0, 8, "formula").dropsD, 1);
  assert.equal(infantDay(0, 8, "breast").formula, 0);
  assert.equal(infantDay(7, 17, "breast").cereal, 5);
  const baby = { name: "B", sex: "male", age: 0, heightIn: NaN, weightLb: 8, activity: "light", flags: {}, feeding: "formula" };
  const pl = planPerson(baby, 182);
  assert.equal(pl.mode, "infant");
  // About 30 oz a day on average over six months.
  assert.ok(pl.sim.totals.formula > 5000 && pl.sim.totals.formula < 6000, `formula ${pl.sim.totals.formula}`);
  const hh = planHousehold({ months: 6, people: [baby] });
  assert.ok(hh.lines.some((l) => l.key === "formula" && l.qty > 15));
  assert.ok(hh.lines.some((l) => l.key === "dropsD"));
  assert.ok(!hh.lines.some((l) => l.key.startsWith("straw"))); // too young for a LifeStraw
});

test("A 9-month-old switches to the toddler ration at the first birthday", () => {
  const baby = { name: "C", sex: "female", age: 0.75, heightIn: NaN, weightLb: 18, activity: "light", flags: {}, feeding: "breast" };
  const pl = planPerson(baby, 182);
  assert.equal(pl.infant.infantDays, 91);
  assert.equal(pl.infant.toddlerDays, 91);
  assert.ok(pl.sim.totals.whole > 150); // whole milk after age 1
  assert.ok(pl.sim.suppByKey.dropsD > 80 && pl.sim.suppByKey.drops > 80);
});

test("Breastfeeding follows the baby on the list", () => {
  const mom = { name: "Jo", sex: "female", age: 30, heightIn: 65, weightLb: 150, activity: "light", flags: { breastfeeding: true } };
  const baby = (age, feeding, weightLb = 10) => ({ name: "Kai", sex: "male", age, heightIn: NaN, weightLb, activity: "light", flags: {}, feeding });
  const jo = (people, months = 6) => planHousehold({ months, people }).plans.find((p) => p.person.name === "Jo");

  // No baby on the list: the full 400 for the whole plan, with a note saying so.
  const alone = jo([mom]);
  assert.equal(alone.nursingExtra, 400);
  assert.equal(alone.weaning, undefined);
  assert.match(alone.warnings.join(" "), /No baby under 1 is on the list/);
  // Enough protein: 25 g over her usual need, covered by the extra ¼ cup of beans.
  assert.ok(Math.abs(alone.proteinNeed - (0.8 * 150 * 0.45359237 + 25)) < 0.01);
  assert.ok(alone.phase1Protein >= alone.proteinNeed);

  // Breast milk only: full extra. Breast milk and formula: half.
  assert.equal(jo([mom, baby(0, "breast")]).nursingExtra, 400);
  const both = jo([mom, baby(0, "both")]);
  assert.equal(both.nursingExtra, 200);
  assert.ok(both.phase1Protein >= both.proteinNeed);

  // A 9-month-old turns 1 three months in: her extra stops and the shopping list shrinks.
  const nine = jo([mom, baby(0.75, "breast", 18)]);
  assert.equal(nine.weaning.days, 91);
  assert.equal(nine.weaning.after.mode, "hold");
  assert.ok(nine.weaning.after.phase1Kcal < nine.phase1Kcal - 300);
  assert.ok(nine.sim.totals.rice < alone.sim.totals.rice);

  // A formula-fed baby doesn't change her plan, but she's told why.
  assert.match(jo([mom, baby(0, "formula")]).warnings.join(" "), /set to formula only/);

  // The baby's card names the mother once she's ticked.
  const hh = planHousehold({ months: 6, people: [mom, baby(0, "breast")] });
  assert.match(hh.plans[1].warnings[0], /Jo's card includes extra food/);
  const unticked = planHousehold({ months: 6, people: [{ ...mom, flags: {} }, baby(0, "breast")] });
  assert.match(unticked.plans[1].warnings[0], /Tick Breastfeeding/);
  assert.equal(unticked.plans[0].nursingExtra, 0);

  // An overweight mother holds weight while nursing, then loses after the baby turns 1.
  const heavy = planHousehold({ months: 12, people: [{ ...mom, weightLb: 190 }, baby(0.5, "breast", 16)] }).plans[0];
  assert.equal(heavy.mode, "breastfeeding");
  assert.equal(heavy.weaning.after.mode, "lose");
  assert.ok(heavy.sim.endLb < 190);
});

test("Keep current weight instead of the healthy-weight goal", () => {
  const dad = { name: "Dad", sex: "male", age: 53, heightIn: 72, weightLb: 215, activity: "light", flags: {} };
  const healthy = planPerson(dad, 182);
  assert.equal(healthy.mode, "lose");
  assert.equal(healthy.goalLb, 180);
  assert.deepEqual(healthy.healthyGoal, { mode: "lose", lb: 180 });

  const kept = planPerson({ ...dad, keepWeight: true }, 182);
  assert.equal(kept.mode, "hold");
  assert.equal(kept.goalLb, null);
  assert.equal(kept.keptWeight, true);
  assert.deepEqual(kept.healthyGoal, { mode: "lose", lb: 180 });
  assert.ok(kept.phase1Kcal > healthy.phase1Kcal + 300);
  assert.ok(Math.abs(kept.sim.endLb - 215) < 5); // rice rounds up to the next ¼ cup

  // At a healthy weight the switch does nothing and isn't offered.
  const fit = planPerson({ ...dad, weightLb: 170, keepWeight: true }, 182);
  assert.equal(fit.mode, "hold");
  assert.equal(fit.healthyGoal, undefined);
  assert.equal(fit.keptWeight, undefined);

  // Underweight and keeping weight: allowed, with a note.
  const thin = planPerson({ ...dad, weightLb: 125, keepWeight: true }, 182);
  assert.equal(thin.mode, "hold");
  assert.match(thin.warnings.join(" "), /Below a healthy weight/);

  // A nursing mother holds weight either way; the choice applies after the baby turns 1.
  const mom = { name: "Jo", sex: "female", age: 30, heightIn: 65, weightLb: 190, activity: "light", flags: { breastfeeding: true } };
  const kai = { name: "Kai", sex: "male", age: 0.5, heightIn: NaN, weightLb: 16, activity: "light", flags: {}, feeding: "breast" };
  const jo = (m) => planHousehold({ months: 12, people: [m, kai] }).plans[0];
  assert.equal(jo(mom).weaning.after.mode, "lose");
  assert.equal(jo({ ...mom, keepWeight: true }).weaning.after.mode, "hold");
});

test("Cooking table adds up to the household pot", () => {
  const people = [
    { name: "Sam", sex: "male", age: 34, heightIn: 70, weightLb: 210, activity: "light", flags: {}, keepWeight: true },
    { name: "Jo", sex: "female", age: 24, heightIn: 65, weightLb: 150, activity: "light", flags: {} },
    { name: "Ava", sex: "female", age: 0, heightIn: 12, weightLb: 20, activity: "light", flags: {}, feeding: "breast" },
    { name: "Leo", sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light", flags: {} },
  ];
  const hh = planHousehold({ months: 6, people });
  const sum = (k) => hh.shares.reduce((a, s) => a + s[k], 0);
  const dry = (k) => hh.plans.reduce((a, pl) => a + (pl.phase1[k] || 0), 0);
  assert.equal(sum("riceCooked"), hh.cook.riceCooked);
  assert.equal(sum("beansCooked"), hh.cook.beansCooked);
  assert.equal(dry("rice"), hh.cook.rice);
  assert.equal(dry("beans"), hh.cook.beans);
  assert.ok(Math.abs(hh.cook.riceCooked - hh.cook.rice * 3) <= 0.125);
  assert.ok(Math.abs(hh.cook.beansCooked - hh.cook.beans * 2.5) <= 0.125);
  // Everyone who eats rice gets some cooked rice.
  hh.plans.forEach((pl, i) => { if (pl.phase1.rice > 0) assert.ok(hh.shares[i].riceCooked > 0); });
  assert.deepEqual(splitRounded([3.125, 1.875, 0.625], 5.75), [3.25, 2, 0.5]);
  assert.equal(cupsText(1 / 16), "1 tbsp");
});

test("Camp Dutch oven is sized to the household", () => {
  const adult = (i) => ({ name: `A${i}`, sex: "male", age: 34, heightIn: 70, weightLb: 180, activity: "light", flags: {} });
  const pot = (n) => planHousehold({ months: 6, people: Array.from({ length: n }, (_, i) => adult(i)) }).pot;
  assert.equal(pot(1).qt, 5);
  assert.equal(pot(2).qt, 5);
  assert.equal(pot(4).qt, 8);
  assert.equal(pot(6).qt, 8);
  assert.equal(pot(7).qt, 10);
  assert.equal(pot(4).cups, 32);
  assert.equal(pot(4).batches, 1);
  assert.equal(pot(12).batches, 2);
  // The day's beans and their water fit ¾ full.
  const p = pot(6);
  assert.ok(p.needCups <= p.cups);
  // The shopping line carries the chosen size and its price.
  const hh = planHousehold({ months: 6, people: [adult(1), adult(2), adult(3)] });
  const line = hh.lines.find((l) => l.key === "pot");
  assert.equal(line.price, 99);
  assert.match(line.pack, /8 qt/);
  assert.equal(line.amountText, "holds 32 cups");
  // Babies who eat nothing from the pot don't count.
  const baby = { name: "B", sex: "male", age: 0, heightIn: NaN, weightLb: 9, activity: "light", flags: {}, feeding: "formula" };
  assert.equal(planHousehold({ months: 6, people: [adult(1), adult(2), baby] }).pot.qt, 5);
});

test("All in one pot: shares follow each card's calories and add up", () => {
  const people = [
    { name: "Sam", sex: "male", age: 34, heightIn: 70, weightLb: 210, activity: "light", flags: {} },
    { name: "Jo", sex: "female", age: 33, heightIn: 65, weightLb: 150, activity: "light", flags: {} },
    { name: "Leo", sex: "male", age: 1, heightIn: 30, weightLb: 22, activity: "light", flags: {} },
    { name: "Baby", sex: "female", age: 0.25, heightIn: NaN, weightLb: 12, activity: "light", flags: {}, feeding: "formula" },
  ];
  const hh = planHousehold({ months: 6, people });
  const o = hh.onePot;
  // A 3-month-old eats nothing from the pot.
  assert.deepEqual(o.servings.map((s) => s.name), ["Sam", "Jo", "Leo"]);
  assert.equal(o.servings.reduce((a, s) => a + s.cups, 0), o.cups);
  assert.equal(o.cups, Math.round((hh.cook.rice * 3 + hh.cook.beans * 2.5 + hh.cook.oats * 2) * 4) / 4);
  // Each share is within ¼ cup of that person's calories as a fraction of the pot.
  const kcal = (pl) => pl.phase1.rice * 675 + pl.phase1.beans * 670 + pl.phase1.oats * 300;
  const total = hh.plans.reduce((a, pl) => a + kcal(pl), 0);
  for (const s of o.servings) {
    const pl = hh.plans.find((p) => p.person.name === s.name);
    assert.ok(Math.abs(s.cups - (kcal(pl) / total) * o.cups) <= 0.25, s.name);
  }
  assert.equal(o.servings.find((s) => s.name === "Leo").young, true);
});

test("Buckets are counted from the rice and beans actually bought", () => {
  const kid = { name: "Kid", sex: "female", age: 8, heightIn: 50, weightLb: 56, activity: "light", flags: {} };
  const mom = { name: "Mom", sex: "female", age: 34, heightIn: 64, weightLb: 150, activity: "light", flags: {} };
  for (const store of ["costco", "walmart"]) {
    for (const people of [[brett], [brett, mom], [brett, mom, kid, { ...kid, name: "Kid 2", age: 12, heightIn: 58, weightLb: 85 }]]) {
      for (const months of [3, 6, 12]) {
        const hh = planHousehold({ months, store, people });
        const st = hh.storage;
        const lb = (k) => { const l = hh.lines.find((x) => x.key === k); return l ? (l.qty * l.sizeGrams) / 453.6 : 0; };
        const label = `${store}, ${people.length} people, ${months} months`;
        assert.ok(Math.abs(st.riceLb - lb("rice")) < 1e-6 && Math.abs(st.beansLb - lb("beans")) < 1e-6, label);
        // Every pound bought fits, no bucket is overfilled, and one fewer bucket wouldn't be enough.
        for (const [pounds, n] of [[st.riceLb, st.riceBuckets], [st.beansLb, st.beansBuckets]]) {
          assert.ok(pounds / n <= MAX_LB_PER_BUCKET + 1e-9, `${label}: ${pounds} lb in ${n} buckets`);
          assert.ok(pounds / (n - 1) > MAX_LB_PER_BUCKET, `${label}: ${n} buckets is one too many`);
        }
        const buckets = hh.lines.find((l) => l.key === "buckets");
        const mylar = hh.lines.find((l) => l.key === "mylar");
        assert.equal(buckets.amountText, `${st.buckets} buckets`, label);
        assert.ok(buckets.qty * PRODUCTS.buckets.size >= st.buckets && (buckets.qty - 1) * PRODUCTS.buckets.size < st.buckets, label);
        assert.ok(mylar.qty * PRODUCTS.mylar.size >= st.buckets && (mylar.qty - 1) * PRODUCTS.mylar.size < st.buckets, label);
        const card = gearItems(hh).find((it) => it.key === "storage");
        assert.ok(card.buy.startsWith(`${st.buckets} buckets for the rice and beans you buy`), card.buy);
        assert.ok(card.notes.some((n) => n.label === "How many absorbers" && n.text.startsWith("One per bucket")));
      }
    }
  }
});

test("PDF sections stay whole: each one is a block that moves to the next page instead of splitting", () => {
  const ana = { name: "Ana", sex: "female", age: 29, heightIn: 65, weightLb: 150, activity: "light", flags: {} };
  const hh = planHousehold({ months: 6, people: [brett, ana] });
  const doc = buildPdf(hh, { date: "today" });
  const blocks = doc.content.filter((n) => n.headlineLevel === 2);
  const wanted = ["Cooking", "Cooking over a fire", "Or all in one pot", "Eating it every day", "Shopping List Grand Total",
    "Shelf Life", "Fridge and freezer food after the grid goes down", "Fire, Water, Cooking And Storage", "Weekly Weigh-In",
    "How The Numbers Are Worked Out", ...storeGroups(hh).map((g) => g.title), ...gearItems(hh).map((it) => it.title)];
  const headings = blocks.flatMap((b) => b.stack.map((n) => (n.columns ? n.columns[0].text : n.text)));
  for (const title of wanted) assert.equal(headings.filter((x) => x === title).length, 1, title);
  // Nothing after the cards sits outside a block, where it could be cut off from its section.
  const first = doc.content.indexOf(blocks[0]);
  assert.ok(doc.content.slice(first).every((n) => n.headlineLevel === 2));
  const at = (pageNumbers, top) => doc.pageBreakBefore({ headlineLevel: 2, pageNumbers, startPosition: { top } }, {});
  assert.equal(at([3, 4], 400), true);  // would run over: starts on the next page
  assert.equal(at([3], 400), false);    // fits where it is
  assert.equal(at([3, 4], 54), false);  // already at the top of a page: too long for one, so it runs on
});
