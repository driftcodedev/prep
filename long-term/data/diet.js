// Diet: what one person needs each day, the least to stay alive and what's healthy, for any age
// from a newborn up. The words, tables and sources are here; the arithmetic is in js/diet.js.
//
// Every figure is from a source in DIET_SOURCES, checked Dec 5, 2026. Where a figure is our own
// arithmetic on a sourced number, the comment beside it says "ours". Nothing here is a guess: where
// no source gives a survival minimum, the page says "No set figure".
//
// Sources in short (the links are at the bottom):
//   DRI    Dietary Reference Intakes, National Academies: the healthy amounts by age and sex
//          (RDA, or AI where there is no RDA), protein per kg, and the shares of calories.
//   NASEM  Dietary Reference Intakes for Energy, 2023: calories for children.
//   FAO    Energy and protein requirements, FAO/WHO/UNU 1985: the survival requirement.
//   WFP    WFP/UNHCR ration guidelines: the fat share relief rations are planned to.
//   Sphere The Sphere standards' table of water for survival.
//   ODS    NIH Office of Dietary Supplements fact sheets: what happens without each vitamin.
//   WHO    Reports on scurvy, thiamine deficiency and pellagra in emergencies; growth standards.
//   CDC    Adult BMI categories and the BMI-for-age growth charts.

export const DIET_CHECKED = "2026-12-05";

export const DIET_PAGE = {
  heading: "Diet",
  intro: "What one person needs each day: the least to stay alive, and what's healthy. It works for anyone, a baby included. Every number comes with the steps to work it out on paper.",
  formHeading: "Who is it for?",
  fillLabel: "Fill in for",
  sexLabel: "Male or female",
  ageLabel: "Age",
  ageHint: "Add months for a child under 3.",
  heightLabel: "Height",
  heightHint: "A baby's length. Under 1 year you can leave it blank.",
  weightLabel: "Weight",
  workLabel: "Daily work",
  workHint: "Sets the healthy calories from age 3 up.",
  listCaption: "Each day",
  surviveHead: "To survive",
  healthyHead: "Healthy",
  noFigure: "No set figure",
  noFigureHint: "No set figure: no source gives a survival minimum. Aim for the healthy amount when you can.",
  notCovered: "Not covered: pregnancy and breastfeeding, which need more than this.",
  babyLine: "Under 1 year most needs have a single table figure: what healthy breast-fed babies get. Both columns show it.",
  waterBabyNote: "Under 6 months a baby gets all its water from breast milk or formula. Give no plain water.",
  waterOlderBabyNote: "From breast milk or formula, other drinks and food.",
  weightHeading: "Healthy weight",
  weightHint: "The needs above use the weight you typed. To plan for the healthy weight instead, type it in.",
  byHandHeading: "Work it out by hand",
  byHandHint: "This person's sums. The step numbers match the steps under Every calculation, by hand, further down.",
  guideHeading: "Every calculation, by hand",
  jumpLabel: "Jump to a step",
  guideHint: "The whole method for anyone: man or woman, any age, light, moderate or heavy work. It stays the same whatever is in the boxes above. All of it is in the printed report and the PDF, with blank worksheets, so print a copy before you need it.",
  roundingNote: "Round as you go: kilograms and centimeters to one decimal (kilograms to two under 44 lb), calories and grams to whole numbers. Carry the rounded number into the next sum and your answers will match the calculator's.",
};

// The steps of the by-hand method, in the order you'd work them. The same numbers and titles head
// one person's sums under the list, the full method below it, and the paper copy.
export const STEPS = [
  { id: "units", title: "Kilograms and centimeters" },
  { id: "energy", title: "Calories" },
  { id: "protein", title: "Protein" },
  { id: "fat", title: "Fat" },
  { id: "carb", title: "Carbohydrate" },
  { id: "water", title: "Water" },
  { id: "salt", title: "Salt" },
  { id: "vitamins", title: "Vitamins and minerals" },
  { id: "weight", title: "Healthy weight" },
];

// Six made-up people, one for each way the sums go, worked through under the steps. step: which
// steps each one is shown in (calories shows all six, for every kind of work).
export const EXAMPLE_PEOPLE = [
  { id: "man", label: "The man", input: { sex: "male", years: 35, months: 0, ft: 5, inch: 9, lb: 170, work: "moderate" } },
  { id: "woman", label: "The woman", input: { sex: "female", years: 30, months: 0, ft: 5, inch: 4, lb: 135, work: "light" } },
  { id: "boy", label: "The boy", input: { sex: "male", years: 10, months: 0, ft: 4, inch: 7, lb: 70, work: "heavy" } },
  { id: "girl", label: "The girl", input: { sex: "female", years: 15, months: 0, ft: 5, inch: 3, lb: 115, work: "moderate" } },
  { id: "toddler", label: "The toddler", input: { sex: "female", years: 1, months: 6, ft: 2, inch: 8, lb: 23, work: "moderate" } },
  { id: "baby", label: "The baby", input: { sex: "male", years: 0, months: 4, ft: null, inch: null, lb: 15, work: "moderate" } },
];
export const EXAMPLES_IN = {
  energy: ["man", "woman", "boy", "girl", "toddler", "baby"],
  protein: ["man", "girl", "toddler", "baby"],
  fat: ["man", "boy", "toddler", "baby"],
  carb: ["man", "toddler", "baby"],
  water: ["man", "woman", "boy", "toddler", "baby"],
  salt: ["man", "boy", "baby"],
  vitamins: ["man", "boy", "baby"],
  weight: ["man", "girl", "toddler", "baby"],
};

// The tab's own saved people: one tap fills the form. Brett asked on Dec 5, 2026 for just himself,
// with his numbers kept here, so nothing on the Short Term tab can change them. To change them or
// add someone, edit this list.
export const DIET_PEOPLE = [
  { name: "Brett", sex: "male", years: 29, months: 0, ft: 6, inch: 0, lb: 220, work: "heavy" },
];

// What can be typed.
export const LIMITS = { years: [0, 110], babyLb: [3, 40], babyIn: [12, 40], lb: [12, 600], inches: [24, 96] };

// Daily work. factor: an adult's healthy calories are resting calories × this (the usual activity
// factors: 1.375 light, 1.55 moderate, 1.725 heavy). child: the matching row of the children's table
// below. "Mostly sitting" (1.2) is left out: the survival column already covers a day without work.
export const WORK = [
  { id: "light", name: "Light", hint: "On your feet part of the day, short walks", factor: 1.375, child: "low" },
  { id: "moderate", name: "Moderate", hint: "Active most of the day: hauling water, chopping wood, long walks", factor: 1.55, child: "active" },
  { id: "heavy", name: "Heavy", hint: "Hard physical work all day", factor: 1.725, child: "very" },
];

// ---------- calories ----------

export const ENERGY = {
  kgPerLb: 0.4536,
  cmPerIn: 2.54,
  // Adults (18 and up): resting calories by Mifflin-St Jeor,
  // 10 × kg + 6.25 × cm − 5 × age, then + 5 for men or − 161 for women.
  adultFrom: 18,
  adult: { kg: 10, cm: 6.25, age: 5, male: 5, female: -161 },
  // FAO: the survival requirement is 1.27 × resting (8 hours in bed, 16 hours at 1.4 × resting).
  // It covers no work and no cooking, and "is not compatible with long-term health". Using it on
  // Mifflin-St Jeor's resting calories is ours (FAO used its own resting equations).
  surviveFactor: 1.27,
  // NASEM 2023, ages 3 to 18: calories = start + (× age in years) + (× height in cm) + (× weight in
  // kg) + growth.
  child: {
    male: { inactive: [-447.51, 3.68, 13.01, 13.15], low: [19.12, 3.68, 8.62, 20.28], active: [-388.19, 3.68, 12.66, 20.46], very: [-671.75, 3.68, 15.38, 23.25] },
    female: { inactive: [55.59, -22.25, 8.43, 17.07], low: [-297.54, -22.25, 12.77, 14.73], active: [-189.55, -22.25, 11.74, 18.34], very: [-709.59, -22.25, 18.22, 14.25] },
  },
  // Calories a day added for growing, ages 3 to 18: [up to this age, boys, girls].
  childGrowth: [[4, 20, 15], [9, 15, 15], [14, 25, 30], [19, 20, 20]],
  // NASEM 2023, under 3 years (one equation whatever the activity): [start, × age in years, × cm, × kg].
  toddler: { male: [-716.45, -1.0, 17.82, 15.06], female: [-69.15, 80.0, 2.65, 54.15] },
  // Calories a day added for growing, under 3: [up to this many months, boys, girls].
  toddlerGrowth: [[3, 200, 180], [6, 50, 60], [12, 20, 20], [36, 20, 15]],
};

// A typical baby's length, for when it's left blank: inches at birth, then inches gained a month,
// [up to this many months, inches a month]. The site's long-standing baby figures (about 19.6 in at
// birth, 1½ in a month to 3 months, then slowing).
export const BABY_LENGTH = { birthIn: 19.6, gains: [[3, 1.5], [6, 0.8], [Infinity, 0.53]] };

// ---------- protein, fat, carbohydrate ----------

// Grams of protein a day for each kg of body weight (DRI). survive is the average need (EAR): enough
// for half of healthy people. healthy is the RDA, enough for nearly everyone. Under 6 months there
// is only one figure (an AI, from breast milk), used in both columns.
export const PROTEIN_PER_KG = [
  { to: 0.5, label: "0 to 6 months", survive: null, healthy: 1.52 },
  { to: 1, label: "7 to 12 months", survive: 1.0, healthy: 1.2 },
  { to: 4, label: "1 to 3 years", survive: 0.87, healthy: 1.05 },
  { to: 14, label: "4 to 13 years", survive: 0.76, healthy: 0.95 },
  { to: 19, label: "14 to 18 years", survive: { male: 0.73, female: 0.71 }, healthy: 0.85 },
  { to: Infinity, label: "19 and older", survive: 0.66, healthy: 0.8 },
];

// The healthy share of calories from each (DRI's ranges), in percent. The top of the protein range
// is also the limit: Bilsborough and Mann call more than 35% of calories too much, with nausea,
// diarrhea and death ("rabbit starvation") as the dangers. Under 1 year there are no shares.
export const SHARES = [
  { from: 1, to: 4, label: "1 to 3 years", fat: [30, 40], carb: [45, 65], protein: [5, 20] },
  { from: 4, to: 19, label: "4 to 18 years", fat: [25, 35], carb: [45, 65], protein: [10, 30] },
  { from: 19, to: Infinity, label: "19 and older", fat: [20, 35], carb: [45, 65], protein: [10, 35] },
];
export const KCAL_PER_G = { protein: 4, carb: 4, fat: 9 };
// WFP/UNHCR: a relief ration gives at least 17% of its calories as fat.
export const SURVIVE_FAT_SHARE = 17;
// DRI: 130 g of carbohydrate a day from age 1 (what the brain uses). Babies: 60 g, then 95 g (AI).
// To survive: none, if protein and fat fill the calories (DRI macronutrient report, chapter 6).
export const CARB_G = 130;
// Babies' fat, grams a day (DRI AI): 0 to 6 months, 7 to 12 months. No figure after that.
export const BABY_FAT_G = [31, 30];
export const BABY_CARB_G = [60, 95];

// ---------- water ----------

export const WATER = {
  // Sphere: to survive, 2.5 to 3 liters a day from drink and food, more in heat or hard work.
  // Used from 19, the age the DRI's adult water figures start.
  surviveAdultL: [2.5, 3],
  adultFrom: 19,
  // Ages 1 to 18: the hospital rule for a child's daily fluids (Holliday-Segar, as in the Merck
  // Manual): 100 mL per kg for the first 10 kg, 50 mL per kg for the next 10, 20 mL per kg after
  // that, and no more than 2,400 mL. Using it as the survival figure is ours.
  childSteps: [[10, 100], [20, 50], [Infinity, 20]],
  childMaxMl: 2400,
  cupsPerL: 4.2,
  flOzPerL: 33.8,
};

// ---------- salt ----------

export const SALT = {
  // Harvard: the body needs about 500 mg of sodium a day. (The DRI report puts the least to replace
  // losses at no more than 180 mg, for someone used to it and not sweating.)
  surviveAdultMg: 500,
  // Harvard: 1 teaspoon of table salt has 2,300 mg of sodium.
  mgPerTsp: 2300,
};

// ---------- healthy amounts by age and sex (DRI) ----------

// The DRI age groups. young: one figure for both sexes; from 9 years the tables split by sex.
export const STAGES = [
  { to: 0.5, label: "0 to 6 months" },
  { to: 1, label: "7 to 12 months" },
  { to: 4, label: "1 to 3 years" },
  { to: 9, label: "4 to 8 years" },
  { to: 14, label: "9 to 13 years" },
  { to: 19, label: "14 to 18 years" },
  { to: 31, label: "19 to 30 years" },
  { to: 51, label: "31 to 50 years" },
  { to: 71, label: "51 to 70 years" },
  { to: Infinity, label: "Over 70" },
];

// Each row: the four youngest groups, then males and females for the six groups from 9 years up.
// The babies' figures (the first two) are AIs: what healthy breast-fed babies get.
const same = (list) => ({ male: list, female: list });
export const DRI = {
  water: { unit: "L", young: [0.7, 0.8, 1.3, 1.7], male: [2.4, 3.3, 3.7, 3.7, 3.7, 3.7], female: [2.1, 2.3, 2.7, 2.7, 2.7, 2.7] },
  sodium: { unit: "mg", young: [110, 370, 800, 1000], ...same([1200, 1500, 1500, 1500, 1500, 1500]) },
  vitC: { unit: "mg", young: [40, 50, 15, 25], male: [45, 75, 90, 90, 90, 90], female: [45, 65, 75, 75, 75, 75] },
  thiamin: { unit: "mg", young: [0.2, 0.3, 0.5, 0.6], male: [0.9, 1.2, 1.2, 1.2, 1.2, 1.2], female: [0.9, 1.0, 1.1, 1.1, 1.1, 1.1] },
  niacin: { unit: "mg", young: [2, 4, 6, 8], male: [12, 16, 16, 16, 16, 16], female: [12, 14, 14, 14, 14, 14] },
  vitA: { unit: "mcg", young: [400, 500, 300, 400], male: [600, 900, 900, 900, 900, 900], female: [600, 700, 700, 700, 700, 700] },
  vitD: { unit: "mcg", young: [10, 10, 15, 15], ...same([15, 15, 15, 15, 15, 20]) },
  b12: { unit: "mcg", young: [0.4, 0.5, 0.9, 1.2], ...same([1.8, 2.4, 2.4, 2.4, 2.4, 2.4]) },
  folate: { unit: "mcg", young: [65, 80, 150, 200], ...same([300, 400, 400, 400, 400, 400]) },
  iron: { unit: "mg", young: [0.27, 11, 7, 10], male: [8, 11, 8, 8, 8, 8], female: [8, 15, 18, 18, 8, 8] },
  calcium: { unit: "mg", young: [200, 260, 700, 1000], male: [1300, 1300, 1000, 1000, 1000, 1200], female: [1300, 1300, 1000, 1000, 1200, 1200] },
  iodine: { unit: "mcg", young: [110, 130, 90, 90], ...same([120, 150, 150, 150, 150, 150]) },
};
// Vitamin D is also sold by the IU: 1 mcg = 40 IU.
export const IU_PER_MCG_D = 40;

// ---------- the least to survive, where a source gives one (from age 1) ----------

export const SURVIVE = {
  // ODS: scurvy can show within a month below about 10 mg a day.
  vitCMg: 10,
  // WHO 1999: the least thiamine is 0.33 mg for each 1,000 calories eaten.
  thiaminPer1000: 0.33,
  // WHO 2000: the least niacin that prevents pellagra in adults is 4.4 mg for each 1,000 calories.
  // Using it per 1,000 calories for children is ours.
  niacinPer1000: 4.4,
  // ODS: the thyroid slows below about 10 to 20 mcg of iodine a day.
  iodineMcg: 20,
};

// ---------- the one list ----------
// Each row of the list, in order. The amounts are worked out in js/diet.js; note says why it matters
// and where it comes from; rule is the survival figure in a few words, for the paper copy.
// floorNote is added to the fat row on screen, with {fatFloor} and {fatFloorPct} filled from the
// person's numbers.

export const GROUPS = [
  { id: "base", name: "Water and calories" },
  { id: "macro", name: "Protein, fat and carbohydrate" },
  { id: "micro", name: "Salt, vitamins and minerals" },
];

export const NEEDS = [
  { id: "water", group: "base", name: "Water", rule: "Adults: 2.5 to 3 liters. Ages 1 to 18: by weight (step 6).", note: "Counts every drink and the water in food. Heat and hard work need more." },
  { id: "energy", group: "base", name: "Calories", rule: "Resting calories × 1.27. Children: the not-active row.", note: "The survival figure covers resting and moving about a little: no work, no cooking. It isn't safe for long.", childNote: "For a child the survival figure is the calories of a child who isn't active. It still covers growing.", babyNote: "Under 3 years the formula gives one figure, so both columns show it." },
  { id: "protein", group: "macro", name: "Protein", rule: "Weight in kg × the survive number for the age.", note: "The survival figure is the average need: enough for half of people, short for the rest.", babyNote: "From breast milk or formula." },
  { id: "proteinTop", group: "macro", name: "Protein, at most", rule: "Calories × 0.35 ÷ 4 (0.30 for ages 4 to 18, 0.20 for ages 1 to 3).", note: "Past this comes rabbit starvation: nausea, diarrhea and, if it goes on, death. Eating only lean fish or lean meat does it, so eat fat or carbohydrate with them." },
  { id: "fat", group: "macro", name: "Fat", rule: "Survival calories × 0.17 ÷ 9.", note: "Relief rations are planned with at least 17% of calories from fat, the survival figure here.", floorNote: "With no carbohydrate at all, fat has to be at least {fatFloor} g ({fatFloorPct}% of calories), or protein goes past its limit.", babyNote: "From breast milk or formula." },
  { id: "carb", group: "macro", name: "Carbohydrate", rule: "None, if protein and fat fill the calories.", note: "The body can run with none if protein and fat fill the calories. 130 g is what the brain uses in a day.", babyNote: "From breast milk or formula." },
  { id: "sodium", group: "micro", name: "Salt (sodium)", rule: "Adults: 500 mg of sodium, about ¼ teaspoon of salt.", note: "Hard sweating loses more." },
  { id: "vitC", group: "micro", name: "Vitamin C", rule: "10 mg.", note: "Below about 10 mg a day scurvy can show within a month, and it kills if it isn't treated. Fresh fruit and vegetables have the most. Cooking and long storage cut it down." },
  { id: "thiamin", group: "micro", name: "Thiamine (vitamin B1)", rule: "0.33 mg for each 1,000 calories.", note: "The body stores about two weeks' worth. Without it comes beriberi, usually within 2 to 3 months. Raw herring, carp and shellfish, and raw fermented fish, work against it." },
  { id: "niacin", group: "micro", name: "Niacin (vitamin B3)", rule: "4.4 mg for each 1,000 calories.", note: "Without it comes pellagra. Meat, fish, milk and other animal foods protect against it. A diet of mostly corn is the risk." },
  { id: "vitA", group: "micro", name: "Vitamin A", rule: "No set figure.", note: "Without it night blindness comes first, then blindness, and infections hit harder. Liver has by far the most, and too much is poison: the adult limit is 3,000 mcg a day from animal foods, and 3 oz of beef liver has 6,582." },
  { id: "vitD", group: "micro", name: "Vitamin D", rule: "No set figure.", note: "Sun on bare skin makes it. Some researchers suggest 5 to 30 minutes around midday, at least twice a week, and not through glass. Fatty fish and fish liver oil have the most. Without it: rickets in children, soft bones in adults." },
  { id: "b12", group: "micro", name: "Vitamin B12", rule: "No set figure.", note: "Only animal foods have it. The body stores enough to last years." },
  { id: "folate", group: "micro", name: "Folate", rule: "No set figure.", note: "Without it comes anemia: weakness and tiredness. Spinach, liver, asparagus and Brussels sprouts have the most." },
  { id: "iron", group: "micro", name: "Iron", rule: "No set figure.", note: "Without it comes anemia: weakness and tiredness. Meat, fish and poultry have the kind the body takes up best." },
  { id: "calcium", group: "micro", name: "Calcium", rule: "No set figure.", note: "Without it bones weaken over the years, and children get rickets. Milk, yogurt and cheese are rich in it. Fish eaten with its bones (canned sardines, canned salmon) and kale have it too." },
  { id: "iodine", group: "micro", name: "Iodine", rule: "More than 20 mcg.", note: "Below about 10 to 20 mcg a day the thyroid slows, often with a swollen neck (goiter). Seaweed is one of the best sources, then fish, shellfish and eggs. Sea salt isn't usually iodized." },
];

// ---------- healthy weight ----------

// CDC, age 20 and up, both sexes: BMI under 18.5 underweight, 18.5 to under 25 healthy weight,
// 25 to under 30 overweight, 30 and up obesity. BMI = 703 × pounds ÷ inches ÷ inches.
export const ADULT_BMI = { from: 20, low: 18.5, high: 24.9, overweight: 25, obesity: 30 };

// CDC growth charts, ages 2 to 19: BMI at the 5th, 50th and 85th percentile for each age (read at
// the middle of the year, from the CDC's bmiagerev.csv). The CDC counts the 5th up to the 85th as a
// healthy weight. Each row: [age, 5th, 50th, 85th].
export const BMI_FOR_AGE = {
  male: [
    [2, 14.51, 16.25, 17.67], [3, 14.17, 15.79, 17.08], [4, 13.92, 15.5, 16.85], [5, 13.78, 15.38, 16.9],
    [6, 13.72, 15.43, 17.18], [7, 13.75, 15.63, 17.66], [8, 13.87, 15.96, 18.28], [9, 14.08, 16.4, 19.0],
    [10, 14.38, 16.92, 19.79], [11, 14.76, 17.5, 20.61], [12, 15.21, 18.14, 21.44], [13, 15.72, 18.81, 22.26],
    [14, 16.27, 19.51, 23.06], [15, 16.84, 20.21, 23.83], [16, 17.42, 20.9, 24.58], [17, 17.98, 21.57, 25.3],
    [18, 18.5, 22.21, 26.01], [19, 18.94, 22.78, 26.72],
  ],
  female: [
    [2, 14.18, 16.01, 17.51], [3, 13.85, 15.46, 16.93], [4, 13.61, 15.2, 16.76], [5, 13.46, 15.16, 16.92],
    [6, 13.42, 15.32, 17.34], [7, 13.47, 15.63, 17.95], [8, 13.63, 16.06, 18.71], [9, 13.88, 16.58, 19.55],
    [10, 14.21, 17.16, 20.43], [11, 14.61, 17.78, 21.31], [12, 15.07, 18.42, 22.17], [13, 15.56, 19.05, 22.97],
    [14, 16.06, 19.65, 23.71], [15, 16.55, 20.2, 24.36], [16, 17.01, 20.69, 24.94], [17, 17.39, 21.1, 25.45],
    [18, 17.68, 21.43, 25.89], [19, 17.81, 21.65, 26.3],
  ],
};

// WHO child growth standards, weight for age in kg, months 0 to 24: 3rd percentile, median, 97th.
// Each row is one month, starting at birth. Nearly all healthy babies (94 in 100) fall in the range.
export const KG_FOR_AGE = {
  male: [
    [2.5, 3.3, 4.3], [3.4, 4.5, 5.7], [4.4, 5.6, 7.0], [5.1, 6.4, 7.9], [5.6, 7.0, 8.6], [6.1, 7.5, 9.2], [6.4, 7.9, 9.7],
    [6.7, 8.3, 10.2], [7.0, 8.6, 10.5], [7.2, 8.9, 10.9], [7.5, 9.2, 11.2], [7.7, 9.4, 11.5], [7.8, 9.6, 11.8],
    [8.0, 9.9, 12.1], [8.2, 10.1, 12.4], [8.4, 10.3, 12.7], [8.5, 10.5, 12.9], [8.7, 10.7, 13.2], [8.9, 10.9, 13.5],
    [9.0, 11.1, 13.7], [9.2, 11.3, 14.0], [9.3, 11.5, 14.3], [9.5, 11.8, 14.5], [9.7, 12.0, 14.8], [9.8, 12.2, 15.1],
  ],
  female: [
    [2.4, 3.2, 4.2], [3.2, 4.2, 5.4], [4.0, 5.1, 6.5], [4.6, 5.8, 7.4], [5.1, 6.4, 8.1], [5.5, 6.9, 8.7], [5.8, 7.3, 9.2],
    [6.1, 7.6, 9.6], [6.3, 7.9, 10.0], [6.6, 8.2, 10.4], [6.8, 8.5, 10.7], [7.0, 8.7, 11.0], [7.1, 8.9, 11.3],
    [7.3, 9.2, 11.6], [7.5, 9.4, 11.9], [7.7, 9.6, 12.2], [7.8, 9.8, 12.5], [8.0, 10.0, 12.7], [8.2, 10.2, 13.0],
    [8.3, 10.4, 13.3], [8.5, 10.6, 13.5], [8.7, 10.9, 13.8], [8.8, 11.1, 14.1], [9.0, 11.3, 14.3], [9.2, 11.5, 14.6],
  ],
};
export const LB_PER_KG = 2.2046;

// ---------- sources ----------

export const DIET_SOURCES = [
  ["National Academies: Dietary Reference Intakes, the summary tables (vitamins, minerals, water, protein, fat, carbohydrate, shares of calories)", "https://www.ncbi.nlm.nih.gov/books/NBK545442/"],
  ["Health Canada: Dietary Reference Intakes, macronutrients (protein per kg of body weight by age)", "https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients-dietary-reference-intakes-tables-2005.html"],
  ["Health Canada: equations to estimate energy requirement (National Academies 2023, children and babies)", "https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/equations-estimate-energy-requirement.html"],
  ["Mifflin and others 1990: a new predictive equation for resting energy expenditure (adults' resting calories)", "https://pubmed.ncbi.nlm.nih.gov/2305711/"],
  ["FAO/WHO/UNU 1985: Energy and protein requirements (the survival requirement, 1.27 × resting)", "https://www.fao.org/3/aa040e/aa040e06.htm"],
  ["Bilsborough and Mann 2006: a review of issues of dietary protein intake in humans (the protein limit, rabbit starvation)", "https://www.unboundmedicine.com/medline/citation/16779921/full_citation"],
  ["WFP/UNHCR guidelines for estimating food and nutritional needs in emergencies, summary (fat share of a ration)", "https://ennonline.net/fex/3/summary"],
  ["National Academies: Dietary Reference Intakes for energy, carbohydrate, fat and protein, chapter 6 (carbohydrate)", "https://nap.nationalacademies.org/read/10490/chapter/8"],
  ["The Sphere standards: water for survival", "https://sphereprototype.conted.ox.ac.uk/standards/watersupply/accessAndWaterQuantity.html"],
  ["Merck Manual: maintenance fluids for children (the Holliday-Segar rule)", "https://www.merckmanuals.com/iframe/manual/medical-calculators/maintenancefluidchildren.htm"],
  ["WHO: infant and young child feeding (breast milk only for the first 6 months)", "https://www.who.int/News-Room/Fact-Sheets/Detail/Infant-and-Young-Child-Feeding"],
  ["Harvard Nutrition Source: salt and sodium", "https://nutritionsource.hsph.harvard.edu/salt/"],
  ["National Academies 2005: Dietary Reference Intakes for water, potassium, sodium, chloride and sulfate, chapter 6 (sodium)", "https://www.nationalacademies.org/read/10925/chapter/8"],
  ["NIH Office of Dietary Supplements: vitamin C", "https://ods.od.nih.gov/factsheets/VitaminC-HealthProfessional/"],
  ["WHO 1999: Scurvy and its prevention and control in major emergencies", "https://wkc.who.int/resources/publications/i/item/WHO-NHD-99.11"],
  ["WHO 1999: Thiamine deficiency and its prevention and control in major emergencies", "https://www.unhcr.org/ie/sites/en-ie/files/legacy-pdf/4cbef0959.pdf"],
  ["NIH Office of Dietary Supplements: thiamin", "https://ods.od.nih.gov/factsheets/Thiamin-HealthProfessional/"],
  ["WHO 2000: Pellagra and its prevention and control in major emergencies", "https://www.unhcr.org/uk/sites/uk/files/legacy-pdf/4cbeefad9.pdf"],
  ["NIH Office of Dietary Supplements: vitamin A", "https://ods.od.nih.gov/factsheets/VitaminA-HealthProfessional/"],
  ["NIH Office of Dietary Supplements: vitamin D", "https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/"],
  ["NIH Office of Dietary Supplements: vitamin B12", "https://ods.od.nih.gov/factsheets/VitaminB12-HealthProfessional/"],
  ["NIH Office of Dietary Supplements: folate", "https://ods.od.nih.gov/factsheets/Folate-HealthProfessional/"],
  ["NIH Office of Dietary Supplements: iron", "https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/"],
  ["NIH Office of Dietary Supplements: calcium", "https://ods.od.nih.gov/factsheets/Calcium-HealthProfessional/"],
  ["NIH Office of Dietary Supplements: iodine", "https://ods.od.nih.gov/factsheets/Iodine-HealthProfessional/"],
  ["CDC: adult BMI categories", "https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html"],
  ["CDC growth charts: BMI for age, 2 to 20 years (data file)", "https://www.cdc.gov/growthcharts/data/zscore/bmiagerev.csv"],
  ["WHO child growth standards: weight for age, boys, birth to 5 years", "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/sft-wfa-boys-p-0-5.pdf"],
  ["WHO child growth standards: weight for age, girls, birth to 5 years", "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/sft-wfa-girls-p-0-5.pdf"],
];
