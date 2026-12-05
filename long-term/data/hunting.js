// Hunting view words and numbers: the game on the Maine land within 10 miles of Cobscook Bay.
// One small table (how common, about how many, meat per animal, months around) and one line on
// what the land gives in a year. js/hunting.js does the arithmetic from HUNT and draws the view.
//
// Brett's brief, Dec 5, 2026: not a deep tab like Aquatic life. No legal seasons: show when each
// animal is really around (bears den all winter). No map, no write-up per species. Within 10 miles
// of the shore.
//
// Rules for the numbers:
//   - Every input below has its source in HUNT_SOURCES. Checked Dec 5, 2026.
//   - Nobody has counted game on this land. The "about how many" figures are OUR arithmetic from
//     the state's records, and each row says how sure it is. HUNT_NOTES says how each was worked.
//   - Where there is no fair basis, the table says "No count" instead of guessing.

export const HUNT_CHECKED = "2026-12-05";

export const HUNT = {
  // Square miles of land within 10 miles of the bay shore (the map's rings, data/geo.json).
  // Maine land is 407: 321 in the state's wildlife district 27 and 86 in district 28. District 27's
  // line follows the Downeast Sunrise Trail to Route 214 in Pembroke, then the old rail line north;
  // west of it is district 28. Worked on a 0.0025-degree grid from the state's district shapes; the
  // 13 sq mi of shore and island land the simplified shape missed went to 27, which holds the coast
  // and islands by its written bounds. The Canadian land (Campobello, Deer Island, the St. Andrews
  // shore) is left out.
  land: { d27: 321, d28: 86, canada: 37 },
  maineLand: 30845,                        // Maine's land area, sq mi (Census, 2020)

  // Deer hunters tagged in 2022, by district (state report, Table 1). per100 = per 100 sq mi of
  // deer range, the state's own rate, so all / allPer100 gives each district's size.
  deer2022: {
    d27: { bucks: 780, all: 1019, bucksPer100: 106, allPer100: 139 },
    d28: { bucks: 367, all: 394, bucksPer100: 34, allPer100: 36 },
    state: { bucks: 23802, all: 43787, herd: 320000 },
  },

  // The state's running count for the season in progress, read Dec 5, 2026. The layer does not
  // name its year; the state's harvest page says it holds current data, updated daily. Bear season
  // had closed; a week of late deer season was still open in places. Turkey here is not used (the
  // layer doesn't say which season it covers).
  running: {
    read: "2026-12-05",
    d27: { bear: 51, deer: 1226, moose: 2, turkey: 41 },
    d28: { bear: 140, deer: 633, moose: 8, turkey: 74 },
    state: { bear: 3161, deer: 48398, moose: 2405, turkey: 2307 },
  },

  bearState: 25000,                        // bears in Maine (state bear page, read Nov 2026)
  // Spring turkeys tagged, 2019 to 2023 average, and the state's spring flock (2018 to 2020 banding).
  turkeySpring: { d27: 88, d28: 66, state: 6570, flock: 70000 },
  moosePermits: { permits: 40, taken: 21 }, // districts 27 and 28 together, in the state's 2022-23 report

  // Statewide spring 1995 figures from the state's 2001 reports, low to high. Worked from forest
  // types, not counts; the grouse report says grouse numbers by forest type were never measured in
  // Maine and borrowed them from other states.
  grouseSpring1995: [292286, 1695202],
  woodcockSpring1995: [414154, 554875],
  // Hares a square mile of woods can hold in districts 20 to 30, least (uncut hardwoods) to most
  // (young thick growth), state hare report, 2001. Measured in Maine in spring: 26 to 440.
  harePerSqmi: [45, 389],

  venisonLb: 52.19,                        // boneless meat per deer, average of 115 Ohio deer
};

export const HUNT_PAGE = {
  heading: "Hunting",
  intro: "Game on the Maine land within 10 miles of the bay: about {land} square miles. For each animal: how common it is, roughly how many there are, how much meat one gives, and the months you can find it.",
  landNote: "Maine side only. The {canada} square miles on the Canadian side are left out.",
  columns: ["Animal", "How many", "Meat per animal", "Months it's around"],
  monthsKey: "Dark: around. Light: part of the month, or fewer. Blank: not around.",
  sureHeading: "How sure the numbers are",
  sure: [
    ["Fair", "Worked from the state's records of animals hunters tagged here."],
    ["Rough", "One season's records, or a statewide figure shared out by land. Could be off by half or more."],
    ["No count", "Nobody has counted them here, so there is no number."],
  ],
  yearHeading: "What the land gives in a year",
  year: "Hunters now take about {deerTakeLo} to {deerTakeHi} deer a year from this much land. The take has not dropped, so the herd stands it. That is about {venisonLo} to {venisonHi} lb of venison a year. Bear, turkey and moose add little: about {bearTake} bears, {turkeyTake} turkeys and 1 or 2 moose.",
  leftOut: "Not in the table: squirrels, porcupine, raccoon and beaver. No counts were found for them.",
  notesTitle: "How these numbers were worked out",
  sourcesTitle: "Sources",
};

// months: January to December. 1 = around, 0.5 = part of the month or fewer, 0 = not around.
// count may hold {tokens} that js/hunting.js fills from its arithmetic. sure is one of the names in
// HUNT_PAGE.sure. status is Common, Some or Scarce.
const ALL_YEAR = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

export const GAME = [
  {
    id: "deer", name: "White-tailed deer", status: "Common",
    count: "{deerLo} to {deerHi}", sure: "Fair",
    basis: "From deer tagged in the two wildlife districts here, scaled to this land.",
    meat: "40 to 100 lb",
    months: ALL_YEAR, when: "All year. In deep snow they gather under thick softwoods.",
  },
  {
    id: "bear", name: "Black bear", status: "Some",
    count: "About {bears}", sure: "Rough",
    basis: "From bears tagged this season, scaled to this land. More inland than on the coast.",
    meat: "Not measured. 150 to 250 lb live",
    months: [0, 0, 0, 0.5, 1, 1, 1, 1, 1, 1, 0.5, 0],
    when: "April to November. In dens the rest of the year, from as early as mid-October when nuts fail.",
  },
  {
    id: "moose", name: "Moose", status: "Scarce",
    count: "No count", sure: "No count",
    basis: "Hunters take 1 or 2 a year from an area this size, on a few permits.",
    meat: "300 to 400 lb",
    months: ALL_YEAR, when: "All year.",
  },
  {
    id: "turkey", name: "Wild turkey", status: "Some",
    count: "About {turkeys}", sure: "Fair",
    basis: "From spring birds tagged 2019 to 2023, scaled to this land.",
    meat: "5 to 13 lb",
    months: ALL_YEAR, when: "All year. In flocks of 6 to 25 from late summer through winter.",
  },
  {
    id: "grouse", name: "Ruffed grouse", status: "Common",
    count: "{grouseLo} to {grouseHi}", sure: "Rough",
    basis: "This land's share of the state's spring figure for all of Maine. About double in fall.",
    meat: "Just under 1 lb",
    months: ALL_YEAR, when: "All year.",
  },
  {
    id: "hare", name: "Snowshoe hare", status: "Common",
    count: "Tens of thousands", sure: "Rough",
    basis: "What woods like these can hold: {hareLo} to {hareHi} a square mile, most in young thick growth.",
    meat: "2½ to 4 lb whole",
    months: ALL_YEAR, when: "All year. Heaviest in November, lighter by March.",
  },
  {
    id: "woodcock", name: "Woodcock", status: "Common",
    count: "{woodcockLo} to {woodcockHi}", sure: "Rough",
    basis: "This land's share of the state's spring figure for all of Maine. About double in fall.",
    meat: "4 to 10 oz whole",
    months: [0, 0, 0.5, 1, 1, 1, 1, 1, 1, 1, 0.5, 0],
    when: "March or April to mid-November. Gone in winter.",
  },
  {
    id: "ducks", name: "Black ducks and geese", status: "Common",
    count: "No count", sure: "No count",
    basis: "In some winters up to a quarter of Maine's black ducks are on the bay.",
    meat: "About 1½ lb a duck, 4 lb or more a goose",
    months: [1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1],
    when: "Most in winter, when the tide keeps the bay mostly free of ice. Fewer the rest of the year.",
  },
];

// How each number was worked. {tokens} are filled by js/hunting.js, so the words can't drift from
// the arithmetic.
export const HUNT_NOTES = [
  "The land: {land} square miles of Maine land lie within 10 miles of the bay shore (ours, from the map's rings). {d27} are in the state's wildlife district 27, the coast, and {d28} in district 28, inland of the old rail line. District lines read from the state's map on Dec 5, 2026.",
  "Deer: in 2022 hunters tagged 139 deer for every 100 square miles of district 27 and 36 in district 28 (106 and 34 of them bucks). Maine had about 320,000 deer that year and hunters took 43,787, of them 23,802 bucks. If hunters here take the same share as statewide, this land holds about {deerLo} deer going by all deer, and about {deerHi} going by bucks. Bucks are the better guide, because the state limits does district by district. Our arithmetic.",
  "Deer taken a year: 2022's rates give about {deerTakeLo} on this land. The state's running count for the season in progress (1,226 in district 27 and 633 in district 28, read Dec 5, 2026) gives about {deerTakeHi}.",
  "Bear: the running count shows 51 bears tagged in district 27, 140 in district 28 and 3,161 in all of Maine. Scaled to this land that is about {bearTake} taken, and the same share of Maine's 25,000 bears is about {bears}. One season only, and baiting differs from place to place, so it is rough. Our arithmetic.",
  "Moose: no count for this part of Maine. The running count shows 2 moose in district 27 and 8 in district 28. In the state's 2022-23 report the two districts shared 40 permits and hunters took 21.",
  "Turkey: spring birds tagged, 2019 to 2023 average: 88 in district 27, 66 in district 28, 6,570 in all of Maine. The state puts its spring flock at 70,000, from banding in 2018 to 2020. The same-share arithmetic gives about {turkeyTake} taken and about {turkeys} birds here. Ours.",
  "Grouse and woodcock: the state's 2001 reports put Maine's spring 1995 numbers at 292,000 to 1.7 million grouse and 414,000 to 555,000 woodcock, worked from forest types, not counts. Shared out evenly over Maine's 30,845 square miles of land, this land's part is {grouseLo} to {grouseHi} grouse and {woodcockLo} to {woodcockHi} woodcock. Ours, and rough: the grouse report says grouse numbers by forest type were never measured in Maine.",
  "Hare: the state's 2001 report gives what each kind of woods in districts 20 to 30 can hold, from 45 hares a square mile in uncut hardwoods to 389 in young thick growth. Over {land} square miles that is tens of thousands. Spring numbers measured in Maine ran from 26 to 440 a square mile (1981 to 1983).",
  "Ducks and geese: no count was found. The state's report on the bay says up to a quarter of Maine's black ducks may be there in some winters, and that the open water draws Canada geese too.",
  "Meat: 115 Ohio deer averaged 52 lb of boneless meat each, 48.5% of the gutted weight. Maine's grown does weigh 120 to 175 lb and bucks 200 to 300 lb alive, and a gutted deer is about 70% of its live weight (University of Wyoming), so that is about 40 to 100 lb of meat. Moose: 36.5% of live weight in a 2016 meat study, on Maine's 836 lb cows and 1,106 lb bulls. Birds: 65% of the whole bird (Alaska Fish and Game), which is 0.85 lb for a ruffed grouse, 1.6 lb for a mallard (standing in for a black duck) and 4.2 to 4.8 lb for geese of 6½ to 7½ lb; turkey is that rule on hens of 8 lb up to toms of 20 lb, ours. No measured figure was found for bear; Maine's grown bears average 150 lb (females) and 250 lb (males) alive.",
  "Months: bears enter dens between mid-October and late November, earlier when nuts fail, and come out in April (state bear report, 1999). Woodcock arrive in March and April and most leave in the first three weeks of November (state woodcock report, 2001). Hares are heaviest in November and can lose 14% by March (state hare report, 2001).",
];

export const HUNT_SOURCES = [
  ["Maine IFW: big game tagged by wildlife district, running count (read Dec 5, 2026)", "https://gis.maine.gov/mapservices/rest/services/ifw/Wildlife_Management_District_Harvest/MapServer/0"],
  ["Maine IFW: harvest information (the running count is current, updated daily)", "https://www.maine.gov/ifw/hunting-trapping/harvest-information.html"],
  ["Maine IFW: 2022-23 research and management report (deer by district 2022, spring turkeys 2019 to 2023, moose permits)", "https://www.maine.gov/ifw/docs/23-MDIFW-21-23%20Game%20Species-R+M.pdf"],
  ["Maine IFW: wildlife district 27, written bounds", "https://www1.maine.gov/IFW/docs/wmd/wmd27_description.pdf"],
  ["Portland Press Herald, 2022: Maine's deer herd estimated at 320,000", "https://www.yahoo.com/now/hunters-set-record-deer-harvests-235100298.html"],
  ["Maine IFW: white-tailed deer (live weights, winter cover)", "https://www.maine.gov/IFW/fish-wildlife/wildlife/species-information/mammals/deer.html"],
  ["Maine IFW: black bears (about 25,000 bears, weights)", "https://www1.maine.gov/ifw/fish-wildlife/wildlife/species-information/mammals/bear.html"],
  ["Maine IFW: black bear assessment, 1999 (when bears den)", "https://www.maine.gov/IFW/docs/bear-species.pdf"],
  ["Maine IFW: moose (weights)", "https://www.maine.gov/ifw/fish-wildlife/wildlife/species-information/mammals/moose.html"],
  ["Maine IFW: wild turkey (70,000 in spring, weights, flocks)", "https://www.maine.gov/ifw/fish-wildlife/wildlife/species-information/birds/wild-turkey.html"],
  ["Maine IFW: ruffed grouse assessment, 2001", "https://www1.maine.gov/IFW/docs/ruffed-grouse-assessment.pdf"],
  ["Maine IFW: snowshoe hare assessment, 2001", "https://www.maine.gov/ifw/docs/species_planning/mammals/snowshoehare/speciesassessment.pdf"],
  ["Maine IFW: American woodcock assessment, 2001", "https://www.maine.gov/IFW/docs/woodcockassessment2001.pdf"],
  ["Maine Natural Areas Program: Cobscook Bay focus area (black ducks and geese in winter)", "https://www1.maine.gov/DACF/mnap/focusarea/cobscook_bay_focus_area.pdf"],
  ["U.S. Census Bureau: Maine land area, 30,845 square miles", "https://www.census.gov/quickfacts/ME"],
  ["Ohio Division of Wildlife: venison yield from 115 deer", "https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/wildlife/wild-ohio-harvest-community/Venison%20Yield.pdf"],
  ["University of Wyoming Extension: a gutted deer is 70% of its live weight", "https://www.wyoextension.org/agpubs/pubs/B-589R.pdf"],
  ["American Society of Animal Science, 2016: lean meat from wild game (moose, 36.5% of live weight)", "https://asas.confex.com/asas/mw16/webprogram/Paper13458.html"],
  ["Alaska Fish and Game: edible weight of birds (65% of the whole bird)", "https://www.adfg.alaska.gov/static/home/subsistence/pdfs/04_Naves%20and%20Fall%20(2017)%20Bird%20and%20egg%20conversion%20factors.pdf"],
];
