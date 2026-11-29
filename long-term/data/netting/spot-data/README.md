# Net spot data

Added Nov 28, 2026, by the netting chat. Measurements for picking where the net goes. Nothing here is used by the site, and the map is not built: wait for Brett's go-ahead.

The gear assumed throughout is the one on the Netting tab: a 3 ft hoop net, 12 ft long, with two 25 ft wings, 3 ft deep. It reaches about 38 ft across.

## Files

- `stream-stations.csv`: 229 places on 11 streams, 50 to 100 m apart, wherever the stream is 500 ft wide or less. Each has the width, the share of it the net would span, how close houses and roads are, and any park or reserve on the bank.
- `bay-narrows.csv`: 123 narrow places in the bay, each a line across a channel 1,000 ft wide or less, in water 3 to 10 ft deep at low tide and within half a mile of the mainland shore. Each has the depth at three tides, whether the net stays hidden, the channel width, the net's share, both banks, houses, roads, conserved land, and the tidal current.
- `houses-to-spots.csv`: the 100 houses for sale in `data/houses.js`, each with straight-line miles to the three run streams' heads of tide, to the nearest narrow tidal stream spot, and to the nearest hidden bay passage.
- `stream-summary.csv`: one row a stream. The narrowest tidal width we measured, next to its alewife pond acres, the run those acres could carry, the smelt rating, the fish on the state's maps, and the lowest dam and fishway.
- `fish-and-fishing.json`: which fish use which stream and when. Alewife ponds, dams and fishways from the state's survey, smelt streams and dated smelt and tomcod sightings, tagged alewives, anglers, shellfish areas, and the state's limits on eating fish. Written by `tools/build_fish_and_fishing.py`.
- `spot-visibility.csv`: one row for each of the 352 spots. The public road beside it and its traffic, how many buildings have a clear line of sight, tree cover on the banks, and for bay spots the count of tracked vessels.
- `tide-dark-2027.csv`: every night from April 20 to June 30, 2027. When it is dark at Eastport, any high or low tide in the dark, and the moon. Written by `tools/build_tide_dark.py`.
- `timing-and-conditions.json`: wind by month, when the Dennys warms in spring, river flow, the tide-and-dark rule, and measured currents. Written by `tools/build_conditions.py`.
- `old-records-1880.json`: how the bay was fished before engines, from the 1880 federal survey: alewife dip nets on the Dennys, herring weirs, torching, and what they caught. Also written by `tools/build_conditions.py`.
- `spot-water.csv`: one row for each of the 352 spots. Miles by water from the bay mouth and from the nearest launch, which streams a bay spot is on the way to, which tide station to go by, how many hours each tide covers the spot, and the ground to cross at low tide. Written by `tools/build_spot_water.py`.
- `stream-sections.csv`: a line across the stream at each of the 229 stations, read from the USGS elevation survey. The lowest point, whether that is water or bed, where it sits, the width at high water, the width 3 ft above the lowest point, and how high the banks stand. Written by `tools/build_stream_beds.py`.
- `stream-profiles.csv`: the height along ten streams, every 10 m, from 300 m below the head of tide to 1,600 m above.
- `stream-beds.json`: for each stream, how far the tide reaches, every step and level stretch on the way up, the dam beside a step where one is known, the method and the cautions.
- `spot-chart.csv`: one row for each of the 352 spots, from NOAA's charts. The nearest rock, ledge, old fish weir, obstruction, wreck and bottom note, and the chart's own depth set beside the depth map's. Written by `tools/build_chart_data.py`.
- `chart-features.json`: the charted features themselves: eleven fish weir sites with their leader lines, wrecks, eddies, obstructions, bridges, overhead cables, piers and piles.
- `water-and-tide.json`: how those figures were worked out, NOAA's tide stations inside the bay, each stream's miles from the bay mouth, the bay spots on the way to each stream, the cautions, and what is not collected yet. Written by the same script.
- `places.json`: dams and fishways, heads of tide, bridges, launches, seal ledges, the fish survey's net sites, conserved land and parks, the lowest tides, the Dennys River's measured width and depth, where fish swim in the water, run counts, fish farms, how the fish move, low visibility by month, bottom types, who else works the water, and the decisions Brett left to us.
- `raw/`: the measurements as they came out of the browser. `tools/build_net_spot_data.py` turns them into the five tables. How they were measured is in `tools/net_spot_browser.js`, and for the elevation survey and the charts in `tools/net_spot_browser_survey.js`.

Map data © OpenStreetMap contributors (Open Database License), as of Nov 28, 2026.

## Columns worth knowing

- `netSharePct`: 38 ft divided by the width, as a percent. The calculator caps a net's effect at 75%.
- `hidden` (bay): "always" at 6.5 ft or more at low tide, "all but the biggest spring lows" at 5 to 6.5 ft, "shows at low tide" under 5 ft.
- `netHeightShareAtHighTidePct` (bay): 3 ft divided by the depth at an average high tide.
- `mainlandShoreMi` (bay): miles from the mainland shore, small islands ignored (from `data/net-depth`).
- `lineBearingDeg`, `toBankA_m`, `toBankB_m` (bay): the line across the channel through the point, as a compass bearing, and the metres to each bank.
- `wetAtLowTideFt`, `wetAtSpringLowFt`, `hiddenStripFt`, `deepestOnLineFt` (bay): read off the depth map along the line. How much of the line is under water at an average low tide, how much on the lowest predicted tide, how much is 5 ft or deeper (where the net can sit hidden), and the deepest point.
- `bedFtAboveLowTide`, `depthAtHighTideFt`, `tideFtForThreeFtOfWater` (streams): where the depth map reaches up a stream. The bed against average low tide, the water over it at an average high tide, and how high the tide must be for 3 ft of water.
- `toPennamaquanHeadMi`, `toDennysHeadMi`, `toOrangeRiverHeadMi` (bay): straight-line miles to those streams' heads of tide.
- `houseM`, `houses400m`, `houses800m`, `houses1600m`: metres to the nearest building and buildings within each distance. Buildings include sheds and barns.
- `reachByBoat` (bay): from the fastest tidal current nearby. Under 1 knot, any time. 1 to 2 knots, around slack water. Over 2 knots, slack water only.
- `fishFarmMi`: miles to the nearest active salmon farm lease. Farms have boats and crews most days.
- `sealLedgeMi`, `sealLedgeMostSeals`: the nearest seal haul-out ledge and the most seals counted there (1981 to 2001).
- `bottom`, `mappedBetweenTideLines`: what the state's shore map (1976) shows at the point, and whether it files that ground between the tide lines.
- `seafloor`: rock, gravel, sand or mud from the state's seafloor map (1:100,000). Broad-brush.
- `channelSpeedOnMap`: for tidal channels, the shore map's guess at the fastest current, in knots. Compare with `fastestKnots`, which is from the current model.
- `clamFlatM`, `musselBedM`, `scallopGroundM`: metres to the nearest soft-shell clam area, mussel bed and scallop ground on the state's 2010 shellfish map. 0 means inside one. Streams have `clamFlatM` only.
- `stream-summary.csv`: `runAt235PerAcre` is pond acres times the state's planning figure of 235 alewives an acre (our arithmetic). It is not a count.
- `spot-visibility.csv`:
  - `publicRoadM`, `publicRoad`, `publicRoadPerDay`: the nearest public road on the state's map, and the state's figure for vehicles a day. Private and woods roads are not on that map.
  - `busiestRoad800m…`: the busiest public road within 800 m.
  - `roadWithViewM`: metres to the nearest point on a public road with a clear line of sight to the spot. Blank if none within 800 m. `…LeafOff` counts leafy trees as no screen.
  - `buildingsWithView`: buildings within 800 m with a clear line of sight. `buildingsWithViewLeafOff` adds those hidden only by leafy trees.
  - `bankTreePct`, `bankEvergreenPct`: share of the land within 100 m that is forest, and evergreen forest.
  - `trackedVessels2024`, `…2025`: vessels with a tracking transponder that crossed the spot's map cell in the year.
- `spot-water.csv` (all our arithmetic; the method is in `water-and-tide.json`):
  - `fromBayMouthMi`: miles by water from mid-channel off Estes Head, Eastport, by the shortest way at high tide. For a stream station, `alongStreamLineM` of that is along the stream line above the depth map, and `straightGapM` is a straight line over water the depth map doesn't cover.
  - `cutOffBelowTideFt`: the tide height at which water first joins the spot to the bay mouth. -4 means it is joined at any predicted tide.
  - `onTheWayTo` (bay): the streams a fish would pass this spot to reach, give or take 0.1 mile.
  - `to…HeadByWaterMi`, `extraMilesVia…Route` (bay): miles by water to that stream's head of tide, and the miles added by going through this spot on the way there from the bay mouth. 0 means it is dead on the way.
  - `launchByWater`, `launchByWaterMi`: the nearest public launch by water, and the miles.
  - `tideStation`, `highWaterAfterEastportMin`: the NOAA tide station nearest by water, and how many minutes after Eastport its high water comes.
  - `bedFt`, `bedFrom`, `bedIsAtOrBelowThis`: the bed against the depth map's zero (negative is always under water), where the figure is from, and whether the survey saw only water there, so that the true bed is at or below it.
  - `hoursPerTideAtLeast3Ft`, `tidesGiving3FtPct`: hours each tide with 3 ft or more over the bed, enough to cover the net, and the share of high tides that get there at all.
  - `hoursPerTideAtLeast5Ft`, `tidesGiving5FtPct`: the same for 5 ft, the net hidden by 2 ft of water.
  - `hoursTideBelowBedPerTide`: hours each tide the tide is below `bedFt`. A stream still carries its own water then.
  - `dryAtLowTideFromBankA_ft`, `dryAtLowTideFromBankB_ft` (bay): feet of ground not under water at an average low tide, from each bank out to the water, along the line across the passage.
  - `deepestPointFromBankA_ft` (bay): where the deepest point on that line is, in feet from bank A. That is where the low-tide channel runs.
- `stream-sections.csv` (heights are feet above the depth map's zero; lengths are feet):
  - `lineBearingDeg`: the compass direction of the line across the stream. Bank A and positive offsets are on that side.
  - `lowestFt`, `lowestIs`, `bedSeen`: the lowest point on the line, and whether it is the bed or water. Where the lowest stretch is level for 6 m or more we call it water or level ground, and the bed is at or below it.
  - `levelStretchFt`: how wide that level stretch is. Where it is water, this is the width of the water on the day of the flight.
  - `lowestPointFromStationFt`: where the lowest point is, in feet from the mapped centre line.
  - `widthAtHighWaterFt`: the stretch below Eastport's average high water. `widthThreeFtUpFt`: the stretch less than 3 ft above the lowest point. `…RunsOffTheLine` says the stretch reached the end of the line, so it is wider than shown.
  - `bankARiseFt`, `bankBRiseFt`: how far the highest ground within 49 ft beyond each end of the three-foot stretch stands above the lowest point.
- `stream-profiles.csv`: `heightFt` is the height along the stream with misses taken out; `readingFt` is the reading as it came.
- `spot-chart.csv`: the columns are explained in `chart-features.json`. A blank distance means farther than the cap, or off the charts when `onChart` is no.
- `houses-to-spots.csv`: `nearestStreamSpot` is the nearest tidal stream station 120 ft wide or less. `nearestHiddenBaySpot` is the nearest bay passage where the net stays hidden.

## What it shows

**Streams.** Width is at the narrow tidal stretch near the head of tide.

| Stream | Width | Net's share | Houses within 400 m | Run |
|---|---|---|---|---|
| Pennamaquan, Pembroke | 56–93 ft over the last 500 m | 41–68% | 23–38 | Large |
| Dennys, Dennysville | 96 ft at the head of tide; 130 ft at the US 1 bridge | 29–40% | 0–3 | Large |
| Orange River, Whiting | 101–117 ft below Crane Dam | 32–38% | 51–56 | Small, stopped at the dam |
| East Stream, Whiting | 69–106 ft | 36–55% | 10–14 | None known |
| Little River, Perry (outside the bay) | 40–83 ft | 46–95% | 0–13 | Has a run |
| Wilson Stream | 30–95 ft | 40–100% | 0 | None known |
| Crane Mill Brook | 43–105 ft | 36–88% | 1–8 | None known |
| Burnt Cove Stream (in the state park) | 13–56 ft | 68–100% | 0–1 | None known |

- **Above the tide on the Dennys**, USGS measured the river 110 times. In May and June it is typically 37 ft wide and about 2 ft deep at the gauge, flowing about 0.8 knots. The net spans it.
- **The Pennamaquan's narrow stretch is in Pembroke village.** The Dennys has far fewer houses close by.
- **The Pennamaquan's narrow stretch is a river most of the day.** Its bed there is 15 to 18.5 ft above average low tide, so the tide reaches it only near high water, and is then about 0 to 4 ft deep. The depth map is good to about 3 to 4 ft.
- **The lower Dennys is deep at high tide.** At its narrows, 1,300 to 1,650 m below the head of tide, there is 16 to 23 ft of water at high tide and 0 to 4 ft at low tide. The depth map stops just west of there.
- **Natural size of the streams** (USGS rule, our arithmetic): at a full flow the Pennamaquan is about 61 ft wide and 2.3 ft deep, the Orange River 49 ft and 2 ft, Little River 37 ft and 1.7 ft. These match the widths measured off the map.

**Fish by stream.** From `stream-summary.csv`. Alewives spawn in ponds, so pond acres set the size of a run.

| Stream | Narrowest tidal width | Alewife pond acres | Run by the state's rule | Smelt on the state map |
|---|---|---|---|---|
| Dennys | 96 ft | 10,163 | about 2.4 million | High |
| Pennamaquan | 56 ft | 1,733 | about 407,000 | none mapped |
| Little River, Perry (outside the bay) | 40 ft | 1,788 | about 420,000 | Limited |
| Orange River | 101 ft | 1,524, all cut off by dams | none now (about 358,000 if opened) | none mapped |
| Hobart Stream | not measured in the tide | 117; sources disagree on whether fish can reach them | about 27,000 | Uncertain |
| Wilson Stream | 30 ft | none | none | High |
| East Stream | 69 ft | none | none | Limited |
| Crane Mill Brook | 43 ft | none | none | none mapped |
| Burnt Cove Stream | 13 ft | none | none | none mapped |

- **The Pennamaquan's lowest fishway is placed.** The state's dam survey puts it at Lower River Dam, 44.96108, -67.16126, a Denil fishway rated new. That is about 0.6 mile above the head of tide. Two more structures sit within 200 m upstream.
- **The Orange River's lowest dam** is 22 ft high with no fishway, at 44.78987, -67.17577.
- **Crane Mill Brook** has an 18 ft dam right at the head of the tide.
- **Smelt run in May here.** The state map gives late April to mid June. Volunteers saw a few hundred smelt at Smelt Brook in Perry on May 19, 2019, at a midnight high tide on a full moon, and 10 to 20 at Mitchell Brook the night before. Both are small brooks on East Bay. No smelt were found at 11 streams around Lubec and Trescott in May 2012.
- **Wilson Stream** is the narrowest tidal stream we measured, has no houses close by, and is rated High for smelt. But US 1 passes 58 m from its narrowest point (see Being seen).
- **Tomcod:** about 100 were recorded at Smelt Brook, Perry, on December 19, 2019.
- **The Dennys had shad** on the state's 1990 map, with salmon, smelt, eels and alewives.
- **An elver net was seen stretched across** an unnamed stream into South Bay, Lubec (44.8158, -67.0714) on May 8, 2012. Smelt were found there in May 2019.

**Tagged alewives.** Canada's fisheries department tags alewives and listens for them on receivers in the passages. None of the receivers is inside Cobscook Bay.

- Of 32 alewives tagged at the St. Croix's lowest dam on June 17, 2021, 20 were heard crossing Western Passage between Perry and Deer Island: 1 in June, 18 in July, 2 in August. Half got there within 23 days.
- They left by several passages, and 6 were heard off West Quoddy Head from July 22 to August 17.
- Of 75 tagged in the Saint John River on June 3, 2025, 48 were heard out in the Bay of Fundy, mostly in July and August. Fourteen were heard in the Gulf of Maine: off Cutler in June, as far south as 42.7 N by November, and two at 41.9 N in March 2026.
- So adult alewives are unlikely in Cobscook from late fall to April (our reading).

**People on the shore.**

- **Anglers.** In 2007 the Eastport breakwater had 2,690 angler-days from late May through September, with 63 anglers on an average August weekend day. Mackerel is the main catch, from mid July.
- **Clam diggers.** 107 of the 123 bay narrows are in or within 100 m of a clam area on the state's 2010 map. Diggers work at low tide, which is also when a shallow net shows.
- **Scallop draggers.** 6 of the 72 hidden passages sit on a mapped scallop ground and 21 are within 200 m of one.

**Being seen.** From `spot-visibility.csv`; the method is in `places.json` under `beingSeen`.

- **Every narrow stream spot is near a busy road.** All 40 tidal stream stations in Cobscook that are 120 ft wide or less have a road carrying over 1,000 vehicles a day within 800 m. US 1 or Route 189 crosses or follows nearly every head of tide.
- **Wilson Stream:** no building within 800 m, but US 1 is 58 m away with about 1,860 vehicles a day and a clear view.
- **The Dennys at its head of tide:** River Road at 26 m (80 a day), US 1 at 529 m, and 3 buildings within 800 m.
- **The Pennamaquan's narrowest point:** Shore Road at 43 m (56 a day), 91 buildings within 800 m, 13 of them with a clear line of sight.
- **The bay is the opposite.** Of the 72 hidden passages, 46 have no public road within 800 m, and 28 can't be seen from any building or public road within 800 m. Those include B052 and B059, two of the five near a run.
- **Tracked vessels** crossed 3 of the 123 bay spots in two years, once each. Small boats don't carry trackers, so this only rules out ships and larger boats.

**Wind and when to go.** From `timing-and-conditions.json`.

- **Mornings are calm.** From June to September the wind at Eastport averages 3 to 4 knots at dawn and 8 by afternoon.
- **May is windy.** The wind stays under 10 knots all day on only about 4 days, though about 11 mornings are calm.
- **The Dennys warms to 50 F around May 16** (May 2 to May 29 over nine springs in the 1960s), to 55 F around May 23, and to 68 F around June 22. Alewives run between those temperatures.
- **May flow on the Dennys** has a middle value of 229 cubic feet a second and has ranged from 96 to 732.
- **High tide in the dark comes in two blocks a month,** each about ten nights long, centred a day or two after new moon and full moon. Around the half moons there is none. In May 2027 that gives 21 nights of 31; 10 of them are in the dark of the moon.

**Measured currents.**

- NOAA has four current stations near the mouth of the bay and none inside. Its strongest peaks there are 2.3 to 3.8 knots.
- **Our current model reads low.** NOAA's strongest peaks are 1.4 to 2.3 times the model's fastest speed at the same places.
- The pilot book puts the bay's fast narrows at 5 to 8 knots and Lubec Narrows at 6 to 8, with 5 to 15 minutes of slack water.
- Ice blocks the water near Whiting and Dennysville in winter.

**How it was fished in 1880.** From `old-records-1880.json`.

- **Alewives on the Dennys were taken with dip nets** at a narrow place by a dam: about 125,000 fish in 1867 and 75,000 in 1880. Salmon were taken in set nets in tidewater at the river's mouth.
- **The Pennamaquan and the Orange were already dammed out** and gave almost nothing.
- **Herring weirs** were the main gear. In 1880 there were 10 at North Lubec and 17 around Eastport. An average one took about 75 hogsheads a year, roughly 75,000 lb (our arithmetic), mostly from September to December.
- **Weirs that nearly closed the passage at Lubec shut the herring out of Cobscook Bay** after 1865, by the report's account. Lubec's weirs fell from 300 hogsheads a year each to about 60.
- **Torching:** a rowing boat with a fire on the bow and a dip net took three or four hogsheads of herring in a night near Eastport. No gear is left in the water.
- **Herring came best at night around new moon.** The fishermen called it the darks.

**Eating the catch.** The state limits fish from the Dennys between Meddybemps Lake and Dead Stream to 1 or 2 meals a month, for PCBs, dioxins or DDT. That reach is the top of the river, about 9 miles in a straight line above the tide. The state's pages say nothing about alewives, smelt or eels from salt water.

**Bay narrows.**

- 123 found. 82 keep the net hidden (47 always, 35 on all but the biggest spring lows). 41 would show at low tide.
- 14 of the 123 are notches in a single island, not passages. Others may be coves on the mainland: check each on the map.
- Of the 72 hidden ones that are not notches, the net takes 10% or more of the channel at only 15.
- Most are around North Lubec and South Bay (38) and North Trescott (26).
- By boat: 68 of the 82 hidden ones can be reached any time, 8 around slack water, 6 at slack water only.
- At high tide these spots are under about 24 to 29 ft, so a 3 ft net covers 10 to 13% of the water (our arithmetic).
- **At low tide the channels shrink.** For the 72 hidden passages the middle channel is 709 ft across at high tide and 453 ft of it is still wet at low tide. Against the low-tide channel the net takes 10% or more at 28 of them.
- **Few are near a run.** Only 5 of the 72 are within 3 miles of the Pennamaquan's or the Dennys's head of tide.

**Bottom.** From two Maine Geological Survey maps. Mud and sand take a stake or an anchor; ledge and boulders don't, and they snag a net (our reading).

- Of the 123 narrows the seafloor map shows rock at 62, mud at 28, sand at 20 and gravel at 2. Eleven fall off its edge.
- Of the 72 hidden passages, 20 are below low tide on mud or sand. At 9 of those the net also takes 10% or more of the low-tide channel: B026, B032, B036, B039, B052, B053, B068, B078 and B085.
- Of the 5 hidden passages within 3 miles of a run, 4 are on mud (B052, B062, B068, B085) and 1 is on rock (B059).
- 12 of the 72 hidden passages are on or beside ledge.
- The Pennamaquan's and the Dennys's narrow stretches read as river channel between the tide lines, mostly over mud.

**Herring weirs.** The state mapped weirs from the air in 1990. Six sites were inside Cobscook Bay: two in East Bay, one off Eastport, two in Johnson Bay and one at the mouth of South Bay. By 2010 none was active; one in Johnson Bay showed remnants. All 35 sites in the area are in `places.json`.

**Houses for sale.** Straight-line miles, our arithmetic.

- Nearest the Pennamaquan's head of tide: 265 US Route 1 (0.5 mi), 31 Hardy Point Road (0.7) and 498 Old County Road (1.0), all in Pembroke.
- Nearest the Dennys's: 130 Shipyard Road, Dennysville (0.6 mi). Three more are 1.5 mi away.
- 7 of the 100 are within 2 miles of one of those two heads of tide.
- 38 are within a mile of a hidden bay passage: 23 in Eastport and 15 in Lubec. 255 and 254 Coffins Neck Road, Lubec, have 14 within a mile.
- None is close to both a run and a hidden bay passage.

**Also in `places.json`.**

- **Fish farms.** 18 aquaculture leases in the bay, 13 of them active salmon sites, nearly all around Eastport, Johnson Bay and South Bay.
- **How the fish move.** Young alewives go back down from late August, in pulses after fall rain. They pass through 1 in mesh, but mackerel, striped bass and seals follow them. Birds and seals at a stream mouth in May are the cheapest sign that a run is on.
- **Low visibility at Eastport** (2001 to 2010, our arithmetic). July has about 14 days when you can't see half a mile at some point; June, August and September 8 to 10; May about 6; October to April 4 to 5. That is fog, snow or heavy rain.
- **Who else works the water.** Scallop draggers and divers from December through February. Urchin boats from December through March. Elver nets on the stream banks at night from late March to the end of May. The Pennamaquan's alewife harvest from early May to early June. Clam and worm diggers on the flats at low tide all year; Lubec lands the most clams.
- **A measured catch to compare.** North Carolina's pound nets, a much bigger passive net with a leader in a tidal river, averaged about 273 lb of river herring a week for each net from 2009 to 2025. That is roughly 77 fish, or 7,800 calories, a day (our arithmetic).

**By water** (`spot-water.csv`, our arithmetic).

- **Heads of tide from the bay mouth:** the Pennamaquan 10.9 miles, Burnt Cove Stream 12.6, Crane Mill Brook 13.2, the Dennys 13.7, the Orange River 15.0. Wilson Stream (about 14.1) and East Stream (about 15.0) are rough: the depth map stops short of them.
- **Three spots are on the way to every stream but the Pennamaquan:** B111, B084 and B037, 7.4 to 7.6 miles in. B084 and B037 touch the Reversing Falls Preserve. Fish bound for the Dennys, the Orange River, Wilson, Hobart, Hardscrabble, Crane Mill, Burnt Cove and East Stream all pass there. B084 and B037 keep the net hidden at any tide. The current model gives B111 and B084 3.8 knots, so slack water only, and B037 1.5 knots. B111 is a notch in an island's shore, not a passage.
- **After that the ways part.** To the Dennys and Wilson Stream: B114, B094, B067, B059. The first three keep the net hidden at any tide, and the current model has them under 1 knot. To the Orange River and East Stream: B057, B112, B043, B036, B123. None of those five keeps the net hidden at any tide. To Hobart Stream: B114, B052.
- **To the Pennamaquan:** B047 (5.1 miles in), B075, B077 and B062 (9.1 miles). None of the four keeps the net hidden at any tide: three show at low tide and B062 shows on the biggest spring lows.
- **For 48 of the 123 bay spots the nearest launch by water is not the nearest in a straight line.** 33 of them, around North Lubec, are close to the Johnson Bay launch in a straight line, but by water the Leighton Neck slipway is nearer. The farthest bay spot from any launch is B008, 5.5 miles by water.
- **One bay spot is a pool at low tide.** B085 is cut off from the bay whenever the tide is below 3.5 ft, which is 137 of the 139 low tides predicted at Eastport from April 20 to June 30, 2027. B018 and B079 are cut off below 1 ft under zero: 11 of those 139. Six more (B025, B033, B051, B063, B107, B123) are cut off only below 2.5 to 3 ft under zero. No low in that period goes under 1.7 ft below zero.

**How long the tide covers a spot** (our arithmetic, spring 2027 predictions; `spot-water.csv`).

- **Every bay spot has 3 ft or more for at least 12.2 hours of a 12.4-hour tide.** They were picked that way. The hours with 5 ft or more run from 10.9 to 12.4.
- **Every stream station now has a bed height.** 216 are from the elevation survey and 13 from the depth map, where it read lower. At 196 the survey saw water or level ground, not the bed, so the bed is at or below the figure and the hours are the least the spot gets.
- **This corrects an earlier note.** The depth map put the upper Pennamaquan's bed 15 to 18.5 ft above low tide. The survey found water at 0.8 ft there, 1,150 m below the head of tide. The depth map was reading the top of the water on some other day.
- **Near the heads of tide the tide gives a short window.** Hours each tide with 3 ft or more over the lowest point, and the share of tides that get there. These are the least each spot gets: the survey mostly saw water, so the bed is lower by the depth of the stream that day.

| Stream | 500 m below the head | 200 m below | At the head | Above the head |
|---|---|---|---|---|
| Pennamaquan | 3.7 hours, every tide | 1.3 hours, 63% | 0.2 hours, 17% | 0.1 hours and 8% at 50 m; almost none from 250 m up |
| Dennys | 6.5 hours, every tide | 4.9 hours, every tide | 3.6 hours, every tide | 1.8 hours and 83% at 200 m; none from 600 m up |
| Orange River | no station | 6.7 hours, every tide | 0.1 hours, 12% | none |
| East Stream | 5.5 hours, every tide | 3.7 hours, every tide | 1.2 hours, 63% | not read |
| Wilson Stream | 5.5 hours, every tide | 5.4 hours, every tide | 1.2 hours, 63% | not read |
| Burnt Cove Stream | 5.4 hours, every tide | 5.4 hours, every tide | 0.3 hours, 24% | not read |
| Crane Mill Brook | 5.4 hours, every tide | 5.4 hours, every tide | 5.4 hours, every tide | not read |

- A stream carries its own water as well, so there is more than this in the channel. How much is not known.
- **Hobart Stream is tidal well past its mapped head.** Its six stations are 500 to 1,000 m above it, and the tide still gives them 3 ft for 4.9 to 6.8 hours.
- **Little River can't be read this way.** Every station showed water at about 19 ft. See the cautions.

**The stream beds** (USGS elevation survey; `stream-sections.csv`, `stream-beds.json`).

- **The survey's channel is wider than the mapped one.** At the 141 stations where both could be measured, the stretch under average high water is 1.2 times the mapped width at the middle one.
- **What the net has to close** is the stretch within 3 ft of the lowest point (`widthThreeFtUpFt`). In the last 500 m below each head of tide:

| Stream | Mapped width | Width 3 ft up | Net's share at that width |
|---|---|---|---|
| Pennamaquan | 56–160 ft | 94–177 ft | 21–40% |
| Dennys | 96–488 ft | 133–443 ft or more | 9–29% |
| Orange River, last 200 m | 101–356 ft | 59–190 ft | 20–64% |
| East Stream, last 350 m | 69–106 ft | 69–98 ft | 39–55% |
| Wilson Stream, last 150 m | 30–121 ft | 64–128 ft | 30–59% |
| Burnt Cove Stream, last 100 m | 13–123 ft | 39–69 ft | 55–97% |
| Crane Mill Brook, last 300 m | 43–98 ft | 64–108 ft | 35–59% |

- `bankARiseFt` and `bankBRiseFt` give the banks. At the Dennys head of tide they stand 29 ft and 18 ft above the water within 49 ft of the channel. On the Pennamaquan 250 to 300 m below the head they stand 6 to 9 ft.
- `lowestPointFromStationFt` says which side of the mapped centre line the low channel runs.

**Above each head of tide** (`stream-profiles.csv`, `stream-beds.json`). Distances are from the mapped head of tide. Heights are above the depth map's zero, where average high water is 18.8 ft.

| Stream | Average high water reaches | First rise the tide doesn't cover |
|---|---|---|
| Dennys | 770 m above the mapped head | None in 1,600 m. The river climbs evenly, then lies level at 21 to 22.5 ft from 970 m up |
| Pennamaquan | 270 m | 1.6 ft at 550 m. Then 19 ft over 40 m at the Lower River Dam, 1,140 m up (the state gives the dam itself as 10 ft). Another 5.8 ft at 1,270 m |
| Orange River | 70 m | 9.8 ft between 150 and 220 m, then 13 ft at the Lower Dam at 310 m |
| Wilson Stream | 50 m | 2.7 ft at 40 to 60 m, on top of 3.4 ft just below it that the tide does cover |
| East Stream | 130 m | 2.4 ft at 110 to 140 m. More small steps to a pond at 45 ft from 890 m |
| Hobart Stream | 1,720 m | 2.9 ft at 1,700 m |
| Burnt Cove Stream | 20 m | 1.5 ft at 70 m and 7.9 ft at 110 m. The 10 ft climb up to the head is covered at high water |
| Crane Mill Brook | 90 m | 18 ft between 10 and 110 m: the Whiting Bay Dam |
| Little River | 460 m | None in 1,600 m |

- **Fish heading up meet these rises first.** A dam with no fishway stops them for good. The state's survey lists no fishway at the Orange River Lower Dam and records none at the Whiting Bay Dam.
- **Several mapped heads of tide are too low.** The tide runs 770 m past the Dennys' and 1,720 m past Hobart Stream's.
- Cathance Stream, from where it meets the Dennys: a 2.2 ft step at 300 m and a level stretch at 40.6 ft from 440 to 720 m.

**What the charts show** (NOAA; `spot-chart.csv`, `chart-features.json`).

- **Four old fish weirs are charted inside Cobscook Bay.** These are past netting spots for the purple lines.
  - Eastport, by the Broad Cove fish farm lease (44.9009, -67.0093), about 500 m from B109. Charted from NOAA's 2010 survey with no note of ruins.
  - Pembroke (44.9312, -67.1447), 690 m from B077 and 860 m from B062. Ruins.
  - Two sites 300 m apart, north of the East Bay fish farm lease (44.9393, -67.1073 and 44.9402, -67.1035). Ruins.
  - Seven more are charted outside the bay, to the north and east.
- **The chart draws 17 of the 123 bay spots as drying at low tide,** where the depth map has 3 to 10 ft: B002, B003, B005, B008, B009, B020, B022, B023, B025, B026, B028, B029, B042, B049, B058, B099, B123. Twelve are around North Lubec. Four are spots where the depth map keeps the net hidden at any tide.
- At 64 spots the chart's depth band fits the depth map. At 18 the chart is shallower, at 6 deeper, and at 18 it draws no band.
- **The three spots by the Reversing Falls Preserve fit the chart** (B111, B084, B037). So do B114, B059, B077 and B062. At B094, B067 and B052 the chart is shallower than the depth map.
- **Nine bay spots sit on a charted ledge** that covers and uncovers: B002, B003, B005, B008, B013, B022, B042, B058, B099.
- **Eight have a charted rock within 25 m of the line:** B004, B040, B055, B078, B092, B114, B116, B120. Fourteen have one within 100 m.
- **Wrecks:** one 66 m from B056, one 136 m from B109, one 346 m from B082. A wreck reported in 2018 lies at 44.9133, -67.0767.
- **No tide rip or overfall is charted inside the bay,** not even by the Reversing Falls Preserve, where the current model has 3.8 knots. The only eddies marked are eight off Eastport, near 44.923, -66.987, and one at 44.947, -67.014.
- **An underwater turbine** is charted at 44.9101, -67.0458, position approximate.
- Eight obstruction areas with no kind given lie between 44.886 and 44.895 N, 67.165 and 67.176 W, about half a mile from B067 and B094.

**Ground to cross at low tide** (bay spots, along the line across the passage).

- At 45 of the 123, water reaches at least one bank at an average low tide. At 34 of those it reaches both.
- At the other 78, the nearer bank is 50 ft or less from the water at 25, 51 to 100 ft at 31, 101 to 200 ft at 18, and more than 200 ft at 4 (B123, B105, B085, B093).
- `bottom` in `bay-narrows.csv` says whether that ground is mud flat, ledge or beach.

**The tide inside the bay** (NOAA's stations; `water-and-tide.json`).

| Station | Average high water above its own zero | Above the depth map's zero | High water after Eastport |
|---|---|---|---|
| Eastport | 18.8 ft | 18.8 ft | |
| Garnet Point, Pennamaquan River | 19.6 ft | 19.2 ft | 11 minutes |
| Coffins Point | 17.6 ft | 18.3 ft | 31 minutes |
| Birch Islands | about 17.7 ft (0.94 of Eastport's) | 18.3 ft | 59 minutes |
| Gravelly Point, Whiting Bay | 18.2 ft | 18.6 ft | 67 minutes |

- Each station measures from its own low water. The depth map measures everything from Eastport's. The third column lines the stations up by their mean tide levels (our reading), and it is what the hours use.
- On that footing average high water is 0.4 ft higher on the Pennamaquan than at Eastport and 0.2 to 0.5 ft lower elsewhere in the bay. Low water is higher up the bay: about 1 ft above zero at Coffins Point and Birch Islands.
- The tide-and-dark calendar is in Eastport time. Up the bay, add the minutes above.

## Cautions

- **Widths are at high tide.** OpenStreetMap's coastline is the high-water line. At low tide the wet channel is narrower, often much narrower.
- **Stream depth is unknown** everywhere except the Dennys gauge.
- **A narrow reading is not always a passage.** It can be the mouth of a cove.
- **Depth is rough.** NOAA rates the bay's shallow depths to about 3 to 4 ft.
- **No current for streams.** The tidal model doesn't reach into them, so `stream-stations.csv` has no current columns.
- **Seal counts are old** (1981 to 2001). Read them as where seals gather.
- **Heads of tide** are where OpenStreetMap's coastline stops, not surveyed points.
- **The maps disagree on depth.** 44 of the 123 narrows sit where the shore map shows ground between the tide lines, yet the depth map gives 3 to 10 ft of water there at low tide. The shore map is from 1976 and the depth map is rough. Check those on the water.
- **The maps disagree on current.** The shore map files 28 of the 72 hidden passages as channels that reach 2 knots or more. The current model calls 19 of those reachable any time. The shore map's speeds are a judgement, not measurements.
- **Bottom type is read at one point.** A spot near the edge of a map unit may read as its neighbour.
- **House distances are straight lines**, not road miles or miles by water.
- **Low visibility is from one station**, at Eastport, and the record ends in 2011.
- **The run figures are a rule of thumb.** 235 alewives an acre is the state's planning number, not a count.
- **The state's dam survey is patchy.** Dates run from 2014 to 2022 and some rows disagree with other sources. At Little River it records no fishway where the state plan and the map both show one.
- **Tagged fish were not Cobscook's.** They were from the St. Croix and the Saint John, and no receiver was inside the bay.
- **Shellfish areas are harvesters' sketches from 2010,** drawn around whole coves. Being inside a clam area does not mean the spot dries out.
- **Sightings are few.** One smelt night or one tomcod count shows the fish use a stream, not how many.
- **Sight lines are a first sort.** The ground and tree maps have cells of 13 and 30 m. They miss a row of trees on a bank, a hedge, or a cleared view from a house. They cover buildings and public roads within 800 m only, by day.
- **Traffic figures are the state's,** and most are estimates rather than counts.
- **Wind is from the airport,** not the water, and the record is 2001 to 2010.
- **The river temperatures are from the 1960s.**
- **The tide-and-dark calendar is for 2027.** The rule holds every year; the dates don't.
- **The 1880 records are what fishermen told a surveyor,** and the fish and the dams have changed since.
- **The elevation survey sees the top of the water, not the bed.** At 208 of the 229 stations the lowest stretch was water or level ground. The flights caught the tide low on the Dennys and Pennamaquan (0.8 ft) and higher elsewhere (5.7 ft on the Orange River, about 8 ft on Wilson Stream, Burnt Cove Stream and Crane Mill Brook), so there the bed could be well below the figure.
- **Little River's survey is older and coarser** (2010, cells of about 3 m), and every station showed water at about 19 ft. The chart draws most of it as water at low tide too. That points to a pond held behind something, but a flight at high tide would look the same (our reading).
- **A step in a profile can be a ledge, a dam, a culvert or a road bank.** The survey doesn't say which.
- **The charts stop at longitude 67.200 W.** The Dennys, Wilson Stream, Cathance Stream and two Hobart Stream stations are off them. A blank there does not mean clear.
- **The chart and the depth map disagree at 41 of the 123 bay spots.** The chart's bands are wide and partly drawn from old paper charts; the depth map is rough in the shallows. Neither settles it. Check those spots at low tide.
- **Old weirs can foul a net.** The ruins were ruins when charted in 2002.
- **Miles by water are the shortest way at high tide.** That way cuts across flats that are bare at low tide. Fish and boats don't have to take it.
- **The depth map's cells are about 7 m across.** A narrow channel through a flat can be missed, so a spot can read as cut off when it isn't, and the dry-ground figures are good to about 10 ft. A bar in mid-channel is not counted as ground to cross.
- **Tide hours are predictions,** moved from Eastport to the inner stations by our arithmetic. Wind, pressure and river flow move the real water. The inner stations' records are short: three months in 1985 at Garnet Point and Coffins Point, six months in 2010 at Gravelly Point.
- **Four launches are off the depth map** and left out of `launchByWater`: both on the east side of Eastport, Perry's Passamaquoddy Bay side, and the outer coast at Trescott.

## Decisions Brett left to us

- **Spots that fail the 5 ft rule** are left off the map by default. A toggle shows them, dashed, with a warning. Past netting spots (purple) always show, with the same warning.
- **Truly always hidden needs 6.5 ft**, not 5: NOAA's lowest predicted tide is 3.46 ft below the depth data's zero.
- **Current rule:** as under `reachByBoat` above.
- **Where the shore map shows a faster channel than the current model,** the map will show both and go by the more careful one. NOAA's stations back this: the model reads low.

## Not collected yet

- **Air photos.** Brett, Nov 28, 2026: wait for the build. They go in the popup when a line is clicked.

## Still missing

1. How deep the river itself runs at each head of tide in May. The elevation survey gives the top of the water on the day of the flight, not the depth under it. Only the Dennys gauge is measured.
2. Where alewives swim on the flood in a tidal stream. In the open bay most fish are near the bottom (see `places.json`), but that is all species in deep water.
3. The exact spot of the Dennysville weir. It is not on any map, and an air photo didn't show it. The Pennamaquan's lowest fishway is now placed (see above).
4. Run counts by year for the Dennys, daily counts for the Pennamaquan, and any numbers for Little River. They aren't published; Maine DMR and the Sipayik Environmental Department hold them.
5. Which way alewives come through the bay to each stream, and where they wait. Nobody has tagged Cobscook's own fish, and the Canadian receivers stop outside the bay.
6. The current at each narrows, measured. The shore map and the current model disagree at 19 hidden passages, and NOAA has no current station inside the bay.
7. What the bottom is at each spot, seen at low tide. The maps are broad and one is from 1976.
8. Lobster boats and trap lines inside the bay, and worm digging by town. A search found nothing for Cobscook.
9. Whether alewives can get past Hobart Bog Dam, and whether Little River's fishway works. The sources disagree.
10. Catch reports for striped bass, eels and flounder inside the bay. None was found with a place and a number.
11. Small-boat traffic. The vessel-tracking maps don't show skiffs or canoes.
12. Where the old weir sites at Rogers Island and Flye's Island were. Neither name is on today's map. NOAA's charts place four other old weirs inside the bay (see above).
