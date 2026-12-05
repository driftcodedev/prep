// Long Term plan: page words. Keep facts, amounts, prices and links in data/, and the code that draws
// them in ../app.js and ../js/, the same way the Short Term plan keeps short-term/js/data.js.

export const PAGE = {
  heading: "Cobscook Bay map",
  intro: "Pick how far from the bay you want to look. Every house for sale within 10 miles is on the map; tap one for details, or show only the off-grid solar ones or the ones with a wood stove. Sold houses are there too.",
  ringsLabel: "Distance from the bay",
  ringsHint: "Tap more than one to compare. Each gets its own color.",
  powerLabel: "Houses to show",
  powerHint: "Solar, off-grid unknown: the listing shows solar panels, but nothing says the house can run without the grid.",
  soldHint: "Sold houses go back to June 2026 and are added to each week. They show what they were listed with when they sold.",
  listHeading: "Houses for sale",
  notesHeading: "About this map",
  notes: [
    "Houses: every single-family house the Maine MLS shows as for sale, under contract or pending in the towns around the bay, plus 44 Cobscook Drive, whose listing expired unsold. Land-only lots are left out. The list is checked every Sunday: withdrawn and expired listings come off, new ones go on, and listings from the last 14 days get a New badge. Check the listing page before you act.",
    "Sold houses: houses the Maine MLS shows as sold since June 2026, within 10 miles of the bay. A house that sells moves from For sale to Sold at the next Sunday check. Private sales with no listing are not here. Heat and power are as listed when the house sold.",
    "Solar, off-grid unknown: a house whose listing shows solar panels that make electricity, where nothing says it can run without the grid. A solar water heater doesn't count. On Dec 5, 2026 no listed or sold house fit; the Sunday check adds any that do. No public record lists home solar by address: the state's 911 list, the towns' online tax books (Whiting, Perry, Eastport), OpenStreetMap and the national Tracking the Sun file were all checked that day.",
    "Wood stove: a house counts when its listing names a wood stove. Some listings only name wood as a fuel; those can be added with the box under the filter.",
    "Pins: most sit on the state's E911 address point for the house, which is the house or its driveway. A few addresses have no address point: those use the listing's map point, which can be a few hundred meters east or west of the house, or a dashed pin at the nearest numbered address or the village, named in the details.",
    "Every home: the dots come from Maine's E911 address list, read Dec 5, 2026 (the state last changed it Aug 27, 2026). A filled dot is an address the list calls a home: a house, mobile home, seasonal home or apartments. A hollow dot is an address with no kind listed. Vacant lots, shops, churches and other places the list names as something else are left out. Only positions are kept, with no names or addresses. Maine only.",
    "Depth: NOAA's surveys, measured from the average of each day's lower low tide at Eastport. About 95% of the ground that dries and of the 0–3 ft water comes from NOAA's laser survey of October 2022, read at full detail and good to about 3 ft. The deep water is NOAA's 2010 sonar survey. The few hatched parts were never surveyed: NOAA filled them in, so treat them as a guess. Inside the bay an average low tide stops up to a foot above the map's zero. Low tides differ by several feet from day to day, so go by the day's tide table.",
    "Rings: straight-line distance from the shore of Cobscook Bay, over land and water, using a detailed world coastline (GSHHS). The bay ends at a line from the south tip of Eastport to the Lubec shore. The coastline stops a little short of the tidal Dennys River, so Dennysville shows at the edge of the first ring even though the tide reaches it.",
    "Populations: 2020 US census and 2021 Canadian census. Edmunds and Trescott are counted together with four other townships.",
    "Solar numbers: power per kW of panels is the average for Perry, on the bay (profileSOLAR, NASA POWER data). Part lifespans are typical ranges. None of the solar listings name the panels, battery or inverter, so ask the agent.",
    "Photos: the picture in each house's details is satellite imagery of the spot (Esri). Listing photos belong to the agents; open the listing to see them.",
    "Currents and flats: NOAA's WebGNOME model of Passamaquoddy and Cobscook Bays (Bedford Institute of Oceanography): 12 snapshots through an average tide, on a grid about 100 to 200 m apart. It matches NOAA's measured current at Estes Head, Eastport (2.3 knots). It misses small rips and eddies, chop when the wind blows against the tide, and probably the very fastest water in the Falls. Spring tides run about 15% faster. Times are hours from high or low tide at Eastport, so use an Eastport tide table.",
  ],
};

// The Tidal currents control on the map, and the currents section of the paper copy.
// The Water depth control on the map, and the depth part of the paper copy (js/depth.js, js/map.js).
export const DEPTH = {
  label: "Water depth",
  checkLabel: "Depth at low tide",
  bandsLabel: "Depths to show, in feet",
  hint: "From NOAA's depth surveys, at the lowest normal tide. Tap a depth to hide or show it, zoom in for more detail, and tap the water for the depth there and how it was measured. Hatched areas were never surveyed: NOAA filled the depth in, so Dries and 0–3 ft are a guess there. Not for navigation.",
  guessKey: "Not surveyed: a guess",
  noBands: "No depths picked",
  loading: "Loading the depths…",
  failed: "The depths didn't load. Check your connection and try again.",
  keyTitle: "Depth at low tide:",
  reportHeading: "Water depth",
  reportIntro: "Depth at low tide (mean lower low water, the level nautical charts use), from NOAA: its October 2022 laser survey for the shore and the flats, its 2010 sonar surveys for the deep water, and older soundings in the few places with nothing newer. Add the tide for the depth at other times: an average high tide here is about 19 ft above low tide. Not for navigation.",
};

// Every home: the dots from the state's 911 address list (data/homes.json, js/homes.js).
// total, home and open must match homes.json; a test checks them.
export const HOMES = {
  label: "Every home",
  checkLabel: "A dot on every home",
  total: 4590,
  home: 2334,
  open: 2256,
  groups: { home: "Listed as a home", open: "Kind not listed" },
  hint: "From the state's 911 address list, last updated Aug 27, 2026: every addressed home within 10 miles of the bay in Maine. A hollow dot is an address the list doesn't describe. That is most of Perry, Pembroke, Robbinston, Charlotte and Whiting; most of them are homes, some are shops, barns or camps. Campobello and Deer Island aren't in the list. No names or addresses are kept. Pick the dot's shape, color and size in Style.",
  loading: "Loading the homes…",
  failed: "The homes didn't load. Check your connection and try again.",
  keyHome: "Home",
  keyOpen: "Address, kind not listed",
};

export const CURRENTS = {
  label: "Tidal currents",
  modes: [["off", "Off"], ["peak", "Strongest"], ["hour", "By hour of the tide"]],
  tideLabel: "Hour of the tide",
  flatsLabel: "Flats that dry at low tide",
  hint: "From NOAA's tidal model of the bay, on an average tide; spring tides run about 15% faster. Tap the water to see the speed there.",
  loading: "Loading the currents…",
  failed: "The currents didn't load. Check your connection and try again.",
  reportHeading: "Tidal currents and flats",
  reportIntro: "Colors show the strongest current on an average tide, from NOAA's tidal model of the bay. Sand marks flats that dry at low tide. A loaded rowboat or canoe makes roughly 2 to 3 knots, so the inner bays are workable at any time, but cross the main channel and pass the Falls only near slack water.",
  // Places in the table, in this order. Names must match WATER_NAMES and SPOTS in places.js.
  reportAreas: [
    "Dennys Bay", "Edmunds shore: your home zone", "Dennysville: your fishing base", "Whiting Bay", "Straight Bay",
    "South Bay", "East Bay", "Pennamaquan River", "Sipp Bay", "Johnson Bay", "Cobscook Bay", "Broad Cove",
    "Reversing Falls (Cobscook Falls)", "Lubec Narrows",
  ],
};

// The Net spots control on the map (js/net-spots.js, js/map.js). The spots, their colors and their
// reasons are in data/net-spots.json, built by tools/build_net_spots.py.
export const NET_SPOTS = {
  label: "Net spots",
  checkLabel: "Where to set the net",
  hint: "Each line is a crossing where the net could go, and its dot is the net. Color says how likely the spot is to catch fish.",
  loading: "Loading the net spots…",
  failed: "The net spots didn't load. Check the connection, then turn the switch off and on again.",
  colorsLabel: "Color",
  ratingsLabel: "How likely to be seen",
  ratingsHint: "1 is most likely to be seen, 5 least.",
  dashedLabel: (n) => `Also show the ${n} spots where the net would show at low tide (dashed)`,
  shown: (n, total) => `${n} of ${total} spots showing. Tap a line or its dot: both open the same notes.`,
  dashedNote: "The best catching spots are on the streams, where the net would show at low tide. They are dashed, and off until you turn this on.",
  method: "Colors and ratings are our own, worked out from the measurements. Tap a spot for its reasons.",
};
