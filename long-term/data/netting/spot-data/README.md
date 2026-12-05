# Net spot data

Added Nov 28, 2026, by the netting chat. Measurements for picking where the net goes. Brett gave the go-ahead on Nov 28, 2026: the map's Net spots layer is built from these tables by `tools/build_net_spots.py`, which writes `data/net-spots.json` (see "Net spots" in `long-term/README.md`). After changing any table here, run that script again.

The gear assumed throughout is the one on the Netting tab: a 3 ft hoop net, 12 ft long, with two 25 ft wings, 3 ft deep. It reaches about 38 ft across.

**Read this first (Dec 5, 2026): the depth map was rebuilt, and these tables were not.** Everywhere in this folder "the depth map" means the map as it was on Nov 28, 2026, built from NOAA BlueTopo alone. On Dec 5 the map was rebuilt from NOAA's 2022 laser survey read at 1 m. Of the ground that really dries at low tide, 92% was drying ground on the old map; of the water really 0 to 3 ft deep, 81% was. The rest was wrong, most of it in the south and west of the bay.

- **Flats and shallows:** use `../shore-depth/` (the ground that dries, and water 0 to 3 ft deep). It is the rebuilt data.
- **Depth along a spot's line:** keep going by `lidar-lines.csv`. It was read from the same laser survey at 1 m and is still right.
- **Read off the old depth map, so not to be relied on for depth:**
  - `bay-narrows.csv`: `lowTideFt`, `springLowFt`, `highTideFt`, `hidden`, `netHeightShareAtHighTidePct`, `wetAtLowTideFt`, `wetAtSpringLowFt`, `hiddenStripFt`, `deepestOnLineFt`. The 123 spots themselves were found by searching the old depth map.
  - `stream-stations.csv`: `bedFtAboveLowTide`, `depthAtHighTideFt`, `tideFtForThreeFtOfWater`.
  - `spot-water.csv` and `survey-narrows-water.csv`: `bedFt` where `bedFrom` says depth map (115 of the 352 spots, 72 of the 114 narrow places) and the hours and shares worked from it; `dryAtLowTideFromBankA_ft`, `dryAtLowTideFromBankB_ft`, `deepestPointFromBankA_ft`; `cutOffBelowTideFt` and the miles by water, which were routed over the old depth map's tiles.
  - `bay-lines.csv`: `depthMapWidthAtThatTideM`, `depthMapAgainstSurvey`, `mappedWidthFt`, `depthMapBedFt`, `surveyAboveDepthMapFt`. The elevation survey's own columns are fine.
  - `survey-narrows.csv`: `depthMapDeepestFt`, `depthMapAtPointFt`, `depthIs`, `netHidden`.
  - `spot-chart.csv`: `depthMapLowTideFt`, `chartAgreesWithDepthMap`. The chart's own columns are fine.
  - `lidar-lines.csv`: only `depthMapDeepestFt`, `depthMapDepthIs`, `laserAgainstDepthMapFt`, `earlierBedFt` and `earlierHoursPerTideAtLeast3Ft`, which are there to compare.
- **A record of the old map, not of the map now:** `spot-depth-source.csv`, `depth-source.json`, `depth-map-trust.csv` and `survey-check.json` say where the old depth map's depths came from and where it was wrong. For the map as it is now, how each depth was measured is in `../shore-depth/grid.csv` (`measuredBy`), `../shore-depth/blocks.csv` (`guessPct`, on the same blocks as `depth-map-trust.csv`) and `data/depth.json` (`sourceShare`).
- **Not touched by this:** everything that is not a depth. People, roads, sight lines, photos, currents, wind, tides, fish, charts and the elevation survey's stream beds are as they were.
- `tools/build_spot_water.py` reads the depth map's tiles, so running it again now would use the rebuilt map. It has not been run since Nov 28.

**Read this first (Nov 28, 2026).** Two earlier readings were wrong. Both are corrected below.

- **36 of the 123 bay spots are not water as the depth map shows them.** All 36 are in South Bay, where the depth map is a smooth sheet drawn across islands and ledges. The USGS elevation survey shows it. Before trusting any bay figure, look at `surveySays` and `depthMapAgainstSurvey` in `bay-lines.csv`.
- **The first house counts missed Dennysville and Wilson Stream.** They counted OpenStreetMap's buildings, and few are drawn there. `spot-people.csv` counts the state's address points and the census instead.
- **A tenth of the depth map is filled in, not measured,** and that is where it goes wrong. NOAA's own files say which cells. `spot-depth-source.csv` gives it for every spot and `depth-map-trust.csv` for the whole bay.
- **The bay search has been run again on the elevation survey itself.** `survey-narrows.csv` has 114 narrow places in the water the survey saw; 71 are new.
- **NOAA's 2022 laser survey has now been read at full detail, 1 m cells, along the line across every spot** (`lidar-lines.csv`). It gives the bed itself. Where it and the depth map can both be read they agree, and where the depth map is filled in the laser shows it wrong. Go by `lidar-lines.csv` for depth from now on.
- **The 114 narrow places now have the same layers as the first spots:** people, roads, lines of sight, bottom, charts, eelgrass, weirs, current and wind (`survey-narrows-people.csv`, `survey-narrows-bottom.csv`, `survey-narrows-current-wind.csv`).
- **Lines of sight are now counted from the state's address points for every spot** (`spot-address-views.csv`), not only from the buildings someone has drawn.
- **78 air photos are saved** (`photos/`, `spot-photos.csv`), with what each shows. One of them shows white water in a gap the current model calls slow.

## Files

- `stream-stations.csv`: 229 places on 11 streams, 50 to 100 m apart, wherever the stream is 500 ft wide or less. Each has the width, the share of it the net would span, how close houses and roads are, and any park or reserve on the bank.
- `bay-narrows.csv`: 123 narrow places in the bay, each a line across a channel 1,000 ft wide or less, in water 3 to 10 ft deep at low tide and within half a mile of the mainland shore. Each has the depth at three tides, whether the net stays hidden, the channel width, the net's share, both banks, houses, roads, conserved land, and the tidal current. 36 of the 123 fail the elevation survey's check: see `bay-lines.csv`.
- `houses-to-spots.csv`: the 100 houses for sale in `data/houses.js`, each with straight-line miles to the three run streams' heads of tide, to the nearest narrow tidal stream spot, and to the nearest hidden bay passage that passes the survey check.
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
- `bay-lines.csv`: one row for each of the 123 bay spots: what the USGS elevation survey shows on the line across it. Whether it is water, ground that dries, or land; the tide the flight caught; how wide the water was then, set against the depth map's; the width at high water; and how high the banks stand. Written by `tools/build_bay_lines.py`.
- `spot-depth-source.csv`: one row for each of the 352 spots. Where the depth map's depth there came from, by NOAA's own record: sonar, laser, an old sounding, or filled in. NOAA's uncertainty for it, and for a bay spot the share of each kind along its line. Written by `tools/build_depth_source.py`, with `depth-source.json` (the kinds, the contributors, counts and cautions).
- `survey-narrows.csv`: 114 narrow places found on the elevation survey itself, bay-wide. The width of the water when flown and the tide then, the width at high water, the ground to cross, whether there is another way round, the depth map's depth and where that depth came from, and the nearest of the first bay spots. Written by `tools/build_survey_narrows.py`.
- `survey-narrows-water.csv`: the same 114, with miles by water, the streams each is on the way to, the launch, the tide station and the hours each tide covers it. Written by `tools/build_spot_water.py`.
- `depth-map-trust.csv`: the bay in 2,760 blocks about 217 m across. For each, whether most of its depths are measured or filled in, and whether a tenth or more of it is water the survey shows as ground.
- `survey-check.json`: how the narrow places were found, the tide each flight caught, and the depth map checked against the survey over the whole bay. Also written by `tools/build_survey_narrows.py`.
- `lidar-lines.csv`: one row for each of the 466 lines: the 114 narrow places, the 123 bay spots and the 229 stream stations. The bed along the line from NOAA's 2022 laser survey at 1 m: the lowest point, how much of the line is wet at low tide and how much of it holds 3, 5 and 6.5 ft, whether the net stays hidden, the tide that puts 3 ft over the lowest point and the width of the water then, the hours each tide gives, and the same line on the depth map and the elevation survey. Written by `tools/build_lidar_lines.py`.
- `survey-narrows-people.csv`: the 114 narrow places. Census residents, addresses, roads and tracks as in `spot-people.csv`; lines of sight from addresses and public roads, tree cover and tracked vessels as in `spot-visibility.csv`; drawn buildings; conserved land at each end of the line.
- `survey-narrows-bottom.csv`: the 114. Bottom type, shellfish areas, eelgrass, rockweed sector, the state's weir points, the chart's rocks, ledges and depth band, and how far each end of the line is from the mapped shore.
- `survey-narrows-current-wind.csv`: the 114. Which way the flood and ebb run and the open water upwind, as in `bay-current-wind.csv`. All three are written by `tools/build_narrows_layers.py`.
- `spot-address-views.csv`: one row for each of the 352 first spots. How many address points within 800 m have a clear line of sight, how many are hidden by trees or ground, and the nearest one with a view. Written by the same script.
- `spot-photos.csv` and `photos/`: 78 air photos from the state's 2009 coastal set, each 480 by 353 pixels with the line drawn on it, and what each shows by eye. Written by `tools/build_spot_photos.py`, which also builds the link to the same view of any other spot.
- `spot-people.csv`: one row for each of the 352 spots. Census residents and homes within 800 m and 1,600 m, addresses within 400, 800 and 1,600 m, the share of seasonal homes in the census block group, the nearest road of any kind, and the nearest track and path.
- `spot-weed-weirs.csv`: one row for each of the 352 spots. Eelgrass in 2010 and in 1997, the rockweed harvest sector, and the nearest point on the state's 2010 weir layer.
- `bay-current-wind.csv`: one row for each of the 123 bay spots. Which way the flood and the ebb run, whether that is through the passage, when the tide turns there, and the open water lying upwind in eight directions, set against the spring wind.
- `spot-extras.json`: sources, methods, counts and cautions for those three tables, the wind by direction and month, the state's 37 weir points, and what the 2011 to 2013 fish survey says about its fyke nets. All four are written by `tools/build_spot_extras.py`.
- `water-and-tide.json`: how those figures were worked out, NOAA's tide stations inside the bay, each stream's miles from the bay mouth, the bay spots on the way to each stream, the cautions, and what is not collected yet. Written by the same script.
- `places.json`: dams and fishways, heads of tide, bridges, launches, seal ledges, the fish survey's net sites, conserved land and parks, the lowest tides, the Dennys River's measured width and depth, where fish swim in the water, run counts, fish farms, how the fish move, low visibility by month, bottom types, who else works the water, and the decisions Brett left to us.
- `raw/`: the measurements as they came out of the browser. `tools/build_net_spot_data.py` turns them into the five tables. How they were measured is in `tools/net_spot_browser.js`, and for the elevation survey and the charts in `tools/net_spot_browser_survey.js`.

To build it all again, in order: `build_net_spot_data.py`, `build_stream_beds.py`, `build_bay_lines.py`, `build_depth_source.py`, `build_survey_narrows.py`, `build_spot_water.py`, `build_chart_data.py`, `build_spot_extras.py`, `build_lidar_lines.py`, `build_narrows_layers.py`, `build_spot_photos.py`, then `build_net_spot_data.py` once more so `houses-to-spots.csv` leaves out the bay spots that fail the survey check.

How the browser readings were taken is in `tools/net_spot_browser.js`, `tools/net_spot_browser_survey.js` and, for the bay search and the depth sources, `tools/net_spot_bay_search.js`. The laser lines, the narrow places' layers, the address sight lines and the photos are sections 7 to 10 of `tools/net_spot_browser_survey.js`.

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
  - `bedFt`, `bedFrom`, `bedIsAtOrBelowThis`: the bed against the depth map's zero (negative is always under water), where the figure is from, and whether the survey saw only water there, so that the true bed is at or below it. For a bay spot the bed is the depth map's, unless the survey saw bare ground all the way between the banks; then it is the survey's lowest ground.
  - `surveySays` (bay): copied from `bay-lines.csv`.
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
- `bay-lines.csv` (heights are feet above the depth map's zero; places on the line are metres from the spot, positive toward bank A; the line runs 60 m past each mapped bank):
  - `surveySays`: **land** when the lowest point between the mapped banks is above average high water, or half or more of that stretch is. **water** when the flight caught water between the banks. **dries at low tide** otherwise: the survey saw bare ground all the way across.
  - `lowestBetweenBanksFt`, `lowestIs`, `lowestFromSpotM`: the lowest reading between the mapped banks, whether it is water or ground, and where it is. Where it is water, this is the tide when that strip was flown, and the bed is at or below it.
  - `waterSeenBetweenBanksM`, `waterWidthSeenM`, `waterRunsOffTheLine`: metres of that water between the banks, its whole width on the line, and whether it reached the end of the line (then it is wider than shown). Good to 2 or 3 m.
  - `netShareOfWaterSeenPct`: 38 ft divided by `waterWidthSeenM`.
  - `depthMapWidthAtThatTideM`, `depthMapAgainstSurvey`: metres of the same line the depth map has under water at that tide, and how the two compare. **agree**: within a quarter of each other. **depth map shows more water**: the survey saw under 0.8 times as much. **depth map shows less water**: over 1.25 times. **depth map has water where the survey has ground**: the land and drying spots. The first and third pass the check; the other two fail.
  - `highestBetweenBanksFt`, `landBetweenBanksPct`: the highest reading between the mapped banks, and the share of that stretch above average high water.
  - `nearestWaterOnLineFromSpotM`: for land and drying spots, where the nearest water on the line was.
  - `highWaterWidthFt`, `mappedWidthFt`: the stretch around the lowest point that lies below Eastport's average high water, next to the width in `bay-narrows.csv`. Blank with `highWaterWidthRunsOffTheLine` yes when the stretch reached the end of the line.
  - `bankARise15mFt` … `bankBRise30mFt`: the highest ground within 15 m and 30 m beyond each high-water line, in feet above average high water.
  - `depthMapBedFt`, `surveyAboveDepthMapFt`: the depth map's bed, and how far above it the survey's ground stands where the survey saw ground.
- `spot-depth-source.csv` (explained in `depth-source.json`):
  - `depthFrom`, `contributor`, `surveyYear`, `noaaUncertaintyFt`: the kind of source at the spot's own cell, NOAA's name for it, its year, and NOAA's own uncertainty for that depth.
  - `lineSonarPct` … `lineFilledNoSurveyPct` (bay): the share of each kind along the line between the banks.
  - `depthIs`: **measured** when sonar and laser make 80% or more of that line, **partly measured** from 20%, **filled in** below that.
- `survey-narrows.csv` (explained in `survey-check.json`):
  - `waterWidthWhenFlownFt`, `tideWhenFlownFt`, `flownNearLowTide`: the water's width on the line when the survey was flown, the tide then, and whether that was 2.5 ft or under. Only then is the width close to the low-tide channel.
  - `kind`, `otherWayRoundFt`: the widest way between two bodies of water, a way past an island (with the other way's narrowest width), or a gap past a small island or ledge.
  - `depthMapDeepestFt`, `depthIs`, `netHidden`: the depth map's deepest depth on the line at low tide, whether that depth is measured, and the hidden rule applied to it where it is.
  - `sameAsBaySpot`: the nearest of the 123 first bay spots within 200 m. Blank means new.
- `spot-people.csv`, `spot-weed-weirs.csv` and `bay-current-wind.csv`: the columns are explained in `spot-extras.json`. The ones to know:
  - `residents800m`, `housingUnits800m`: 2020 census people and homes within 800 m (each block's count times the share of the block inside the circle).
  - `addresses400m`, `addresses800m`, `nearestAddressM`: the state's address points. These replace `houses400m` and `houseM` where OpenStreetMap has few buildings drawn.
  - `blockGroupSeasonalPct`: the share of homes the census counted as seasonal, for the block group the spot is in.
  - `nearestRoadM`, `nearestRoadClass`: the nearest road of any kind, private ones included. `trackM`, `pathM`: the nearest track and path on OpenStreetMap.
  - `floodRunsToward`, `ebbRunsToward`, `currentRuns`: the way the water goes at the current model's nearest point, and whether that is through the passage, at a slant, or along the line across it.
  - `floodEndsAfterEastportHighWaterMin`, `ebbEndsAfterEastportLowWaterMin`: when the tide turns there, against Eastport.
  - `openWaterN_M` … `openWaterNW_M`: metres of water lying in each direction at high tide. A north wind builds its waves over `openWaterN_M`.
  - `windyOverOpenWaterAprJunPct`: share of April to June wind readings at 10 knots or more from a direction with half a mile or more of open water.
- `spot-chart.csv`: the columns are explained in `chart-features.json`. A blank distance means farther than the cap, or off the charts when `onChart` is no.
- `houses-to-spots.csv`: `nearestStreamSpot` is the nearest tidal stream station 120 ft wide or less. `nearestHiddenBaySpot` is the nearest bay passage where the net stays hidden. Bay spots that fail the survey check are left out.

- `lidar-lines.csv`:
  - `lineReadPct`: the share of the line with a bottom reading. The laser leaves a cell empty where it got nothing back off the bottom, in deep or cloudy water.
  - `bedFt`: the lowest reading on the line, in feet above the low-tide zero. Negative means under water at low tide. For a stream it is looked for within 40 m of the station.
  - `wetAtLowTideFt`, `threeFtDeepAtLowTideFt`, `fiveFtDeepAtLowTideFt`, `sixAndAHalfFtDeepAtLowTideFt`: how much of the line, around its lowest point, is under water at low tide, and under 3, 5 and 6.5 ft of it. `noReadingInThatFt` is the part of the wet stretch with no reading.
  - `netHiddenByLaser`: the same words as `hidden`, but a depth counts only if 13 ft of the line holds it, room for the net. `netAndWingsHiddenByLaser` asks for 38 ft. "Or better" is added where part of the channel gave no reading, so it may be deeper.
  - `tideForThreeFtFt`: the tide that puts 3 ft over the lowest point. `widthAtThatTideFt` is the water on the line then, and `netShareAtThatTidePct` is 38 ft over that.
  - `surveyLowestFt`, `surveyLowestIs`, `laserAboveSurveyFt`: the lowest thing the elevation survey saw on the same line, whether that was water or ground, and how the laser's bed sits against it. Where the survey saw water the bed is under that water, so `bedAtOrBelowFt` takes the lower of the two.
  - `hoursPerTideAtLeast3Ft` and the columns beside it: as in `spot-water.csv`, worked from `bedAtOrBelowFt`. `earlierBedFt` and `earlierHoursPerTideAtLeast3Ft` are that table's figures.
- `survey-narrows-people.csv`: `addressesWithView` and the columns beside it are lines of sight from address points; `drawnBuildings…` are OpenStreetMap's buildings. `conservedLandA` is at the end of the line toward `lineBearingDeg`.
- `survey-narrows-bottom.csv`: `mappedShoreFromEndA_M` is how far the end of the line (the water's edge when flown) is from OpenStreetMap's shoreline, which is the high-water line. `bankA` is that shore: mainland, or an island with its acres. `chartAgreesWithLaser` sets the chart's depth band against the laser's deepest reading.
- `spot-photos.csv`: `whatThePhotoShows` and `flag` are our reading by eye. `sameViewFromTheState` is the link to the photo on the state's server.

## What it shows

**Streams.** Width is at the narrow tidal stretch near the head of tide.

| Stream | Width | Net's share | Buildings drawn within 400 m | Addresses within 400 m | Run |
|---|---|---|---|---|---|
| Pennamaquan, Pembroke | 56–93 ft over the last 500 m | 41–68% | 23–38 | 10–23 | Large |
| Dennys, Dennysville | 96 ft at the head of tide; 130 ft at the US 1 bridge | 29–40% | 0–3 | 11–21 | Large |
| Orange River, Whiting | 101–117 ft below Crane Dam | 32–38% | 51–56 | 24–25 | Small, stopped at the dam |
| East Stream, Whiting | 69–106 ft | 36–55% | 10–14 | 6 | None known |
| Little River, Perry (outside the bay) | 40–83 ft | 46–95% | 0–13 | 8–23 | Has a run |
| Wilson Stream | 30–95 ft | 40–100% | 0 | 5–6 | None known |
| Crane Mill Brook | 43–105 ft | 36–88% | 1–8 | 1–4 | None known |
| Burnt Cove Stream (in the state park) | 13–56 ft | 68–100% | 0–1 | 0 | None known |

- **Go by the address column.** Buildings are OpenStreetMap's, and few are drawn in Dennysville, along Wilson Stream or by Little River. Addresses are the state's E911 points (`spot-people.csv`).

- **Above the tide on the Dennys**, USGS measured the river 110 times. In May and June it is typically 37 ft wide and about 2 ft deep at the gauge, flowing about 0.8 knots. The net spans it.
- **Both run streams' narrow stretches are in villages.** The Pennamaquan's is in Pembroke and the Dennys's in Dennysville. At the heads of tide the Dennys has 21 addresses within 400 m and the Pennamaquan 11; within 800 m they have 65 and 61. An earlier note here said the Dennys had far fewer houses close by. That was wrong: its buildings are not drawn on OpenStreetMap.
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
- **Wilson Stream** is the narrowest tidal stream we measured and is rated High for smelt. It has 5 or 6 addresses within 400 m of its narrow stretch (none drawn on OpenStreetMap), and US 1 passes 58 m from its narrowest point (see Being seen).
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
- **Clam diggers.** 71 of the 87 bay spots that pass the survey check are in or within 100 m of a clam area on the state's 2010 map. Diggers work at low tide, which is also when a shallow net shows.
- **Scallop draggers.** 5 of the 51 hidden passages that pass sit on a mapped scallop ground and 16 are within 200 m of one.
- **Rockweed cutters.** Every one of the 87 is in or within 500 m of a state rockweed harvest sector; 32 are in the sector called The Falls. The sectors say who may be working a shore, not where the weed grows.

**People near the spots** (`spot-people.csv`; 2020 census and the state's address points).

- **At the heads of tide,** residents within 800 m: Pennamaquan 114, Dennys 72, Orange River 46, Wilson Stream 28, East Stream 24, Burnt Cove Stream 10, Crane Mill Brook 10. Little River, outside the bay, 105.
- **The bay spots are far emptier.** Of the 87 that pass the survey check, 42 have no address within 400 m and 19 have none within 800 m. The middle one has about 5 residents within 800 m; four have none.
- **About a quarter of homes are seasonal.** Our spots fall in eight census block groups. Six have 21 to 31% of homes counted as seasonal, one has 43% and one 2%. Washington County as a whole has 27% (our arithmetic). So in April and May a fair share of the houses near a spot are likely empty (our reading). The address points can't say which.
- **Roads no public map shows.** For 18 of the 87 the nearest road is a private one. B047 and B075, both on the way to the Pennamaquan, have a private road 180 m off.
- **Tracks and paths.** 57 of the 229 stream stations have a mapped track or path within 100 m: 19 on the Dennys, 18 on Little River, 7 on East Stream, 6 on Burnt Cove Stream, 5 on the Orange River and 2 on Hobart Stream. Only 5 of the 87 bay spots do: B018, B037, B080, B082, B091. B037's path is 68 m off; it is beside the Reversing Falls Preserve.

**Being seen.** From `spot-visibility.csv`; the method is in `places.json` under `beingSeen`.

- **Every narrow stream spot is near a busy road.** All 40 tidal stream stations in Cobscook that are 120 ft wide or less have a road carrying over 1,000 vehicles a day within 800 m. US 1 or Route 189 crosses or follows nearly every head of tide.
- **Wilson Stream:** no building is drawn within 800 m, but the address points show 9, and US 1 is 58 m away with about 1,860 vehicles a day and a clear view.
- **The Dennys at its head of tide:** River Road at 26 m (80 a day) and US 1 at 529 m. Only 3 buildings are drawn within 800 m, but there are 65 addresses. The sight-line count there saw only the 3, so it is far too low.
- **The Pennamaquan's narrowest point:** Shore Road at 43 m (56 a day), 91 buildings within 800 m, 13 of them with a clear line of sight.
- **The bay is the opposite.** Of the 51 hidden passages that pass the survey check, 25 have no public road within 800 m, and 16 can't be seen from any building or public road within 800 m. Those include B052 and B059, two of the five near a run.
- **Tracked vessels** crossed 3 of the 123 bay spots in two years, once each. Small boats don't carry trackers, so this only rules out ships and larger boats.

**Wind and when to go.** From `timing-and-conditions.json`.

- **Mornings are calm.** From June to September the wind at Eastport averages 3 to 4 knots at dawn and 8 by afternoon.
- **May is windy.** The wind stays under 10 knots all day on only about 4 days, though about 11 mornings are calm.
- **Spring wind comes from the south and the north.** From April to June the wind is 10 knots or more in 22% of readings: 6.5% from the south, 4.4% from the southwest, 4.3% from the north, 2.5% from the northwest, and under 2% from each of the other four (`spot-extras.json`).
- **Open water upwind** (`bay-current-wind.csv`, for the 87 bay spots that pass the survey check). 7 have less than half a mile of open water in every direction: B025, B028, B032, B081, B084, B085, B107. 13 are windy over open water in under 1% of spring readings, and 21 in 10% or more. The most exposed are B040 (21%), B114 (20%), B004, B089 and B120 (19%).
- **B114, on the way to the Dennys, is one of the most exposed:** 1.5 miles of open water to the south. The three by the Reversing Falls Preserve are sheltered: B084 0%, B037 2%, B111 4%. The five near a run are too: B052, B059, B068 and B085 under 2%, B062 4%.
- **The Dennys warms to 50 F around May 16** (May 2 to May 29 over nine springs in the 1960s), to 55 F around May 23, and to 68 F around June 22. Alewives run between those temperatures.
- **May flow on the Dennys** has a middle value of 229 cubic feet a second and has ranged from 96 to 732.
- **High tide in the dark comes in two blocks a month,** each about ten nights long, centred a day or two after new moon and full moon. Around the half moons there is none. In May 2027 that gives 21 nights of 31; 10 of them are in the dark of the moon.

**Measured currents.**

- NOAA has four current stations near the mouth of the bay and none inside. Its strongest peaks there are 2.3 to 3.8 knots.
- **Our current model reads low.** NOAA's strongest peaks are 1.4 to 2.3 times the model's fastest speed at the same places.
- The pilot book puts the bay's fast narrows at 5 to 8 knots and Lubec Narrows at 6 to 8, with 5 to 15 minutes of slack water.
- Ice blocks the water near Whiting and Dennysville in winter.

**Which way the current runs** (`bay-current-wind.csv`; the current model's nearest point, for the 87 bay spots that pass the survey check).

- **At 42 the main stream sets through the passage,** at 13 it crosses at a slant, and at 22 it runs along the line, which means past the passage and not through it. Ten have under 0.1 knots or no model point.
- The flood is the stronger at 48 and the ebb at 33.
- **The tide turns late inside the bay.** At the middle spot the flood keeps running until about 35 minutes after high water at Eastport (15 to 55 minutes for the middle half), and the ebb until about an hour after Eastport's low water (45 to 105 minutes).
- **By the Reversing Falls Preserve** the model has the flood running south at 3.8 knots and the ebb north-east at 3.0. That stream sets through B084's line and along B111's. B048 shares the same model point.
- **Toward the Dennys:** through B094 and B059, at a slant at B114 and B067, all under 0.6 knots. **Toward the Pennamaquan:** through B062 (0.5 knots), but along the line at B047, B075 and B077.
- The model's point dries for part of the tide at 15 of the 87.
- These are the model's directions near the spot, not in it, and none was checked against a measured one. See the cautions.

**How it was fished in 1880.** From `old-records-1880.json`.

- **Alewives on the Dennys were taken with dip nets** at a narrow place by a dam: about 125,000 fish in 1867 and 75,000 in 1880. Salmon were taken in set nets in tidewater at the river's mouth.
- **The Pennamaquan and the Orange were already dammed out** and gave almost nothing.
- **Herring weirs** were the main gear. In 1880 there were 10 at North Lubec and 17 around Eastport. An average one took about 75 hogsheads a year, roughly 75,000 lb (our arithmetic), mostly from September to December.
- **Weirs that nearly closed the passage at Lubec shut the herring out of Cobscook Bay** after 1865, by the report's account. Lubec's weirs fell from 300 hogsheads a year each to about 60.
- **Torching:** a rowing boat with a fire on the bow and a dip net took three or four hogsheads of herring in a night near Eastport. No gear is left in the water.
- **Herring came best at night around new moon.** The fishermen called it the darks.

**Eating the catch.** The state limits fish from the Dennys between Meddybemps Lake and Dead Stream to 1 or 2 meals a month, for PCBs, dioxins or DDT. That reach is the top of the river, about 9 miles in a straight line above the tide. The state's pages say nothing about alewives, smelt or eels from salt water.

**The elevation survey's check of the bay spots** (`bay-lines.csv`). The bay spots were found on the depth map, whose cells are about 7 m across. The USGS elevation survey has 1 m cells and shows the ground wherever the tide was out when it was flown, so it checks them. A line was read across each spot.

- **36 of the 123 fail. All 36 are in South Bay,** inside a box about 3 km by 2 km centred near 44.853, -67.053.
  - **9 are land:** B001, B006, B010, B011, B019, B027, B029, B033, B117. Half or more of the line between the mapped banks stands above average high water. At B010 and B019 all of it does.
  - **13 are ground that dries:** B002, B003, B005, B007, B008, B009, B012, B013, B014, B015, B017, B021, B022. The survey saw bare ground all the way across. Its lowest point is 2.9 to 12.9 ft above the depth map's zero, where the depth map has 3.9 to 8.5 ft of water at low tide. The tide still puts 3 ft over that point for 2.6 to 8.2 hours a tide, and leaves it bare for 2.1 to 7.9.
  - **At 14 the flight caught water, but far less than the depth map has at the same tide:** B016, B020, B023, B038, B042, B049, B050, B058, B060, B061, B083, B095, B099, B104. At B016 and B020 the water was under 8 m wide where the depth map has about 190 m.
- **Why.** In South Bay the depth map is a smooth sheet that runs straight across islands. On B117's line it reads about 8 to 10 ft of water over a hill the survey puts 133 ft above the same zero. That patch looks filled in, not sounded (our reading).
- **The 36 include 18 of the 20 narrowest spots,** and 28 of the 82 that were listed as keeping the net hidden.
- **Other maps had flagged them.** The chart draws 13 of the 36 as drying, and all nine spots on a charted ledge are among them. The 1976 shore map files 29 of the 36 as ground between the tide lines. All 11 spots the seafloor map files as land are among them.
- **The other 87 pass.** At 83 the water the flight saw is within a quarter of what the depth map has under water at the same tide; at the middle one it is 1.02 times. At 4 the survey saw more water than the depth map has: B034, B065, B085, B105.
- **Every spot on the way to a stream passes:** B111, B084, B037, B114, B094, B067, B059, B057, B112, B043, B036, B123, B047, B075, B077, B062 and B052. So do the five near a run.
- **What the survey adds at the 87:**
  - **The low-tide channel, measured.** At 58 of them the flight caught the tide at 0.8 to 2.2 ft, close to low water. The water it saw then is 62 to 291 m wide, and at 9 of them it ran off the end of the line. Against it the net takes 10% or more at 13: B018, B024, B028, B031, B035, B039, B044, B047, B048, B051, B057, B059, B063. The most is 19% at B051. Five of the 13 keep the net hidden: B031, B035, B039, B044 and B059.
  - **Width at high water.** At the 67 where both high-water lines fall on the line, the survey's width is 1.1 times the mapped one at the middle spot.
  - **Banks.** At 32 of those 67, both banks stand 10 ft or more above high water within 15 m.
- **What it can't do.** Where the flight caught water it saw the top of the water, not the bed. So at the 87 it checks the depth map's widths, not its depths.

**Where the depth map's depths came from** (`spot-depth-source.csv`, `depth-source.json`). NOAA's depth files say, cell by cell, which survey each depth came from and how sure NOAA is of it.

- **57% of the depth map is an airborne laser survey** flown October 8 to 23, 2022. 29% is multibeam sonar from 2010. 4% is filled in between lead-line soundings of 1866 to 1890. **10% is filled in with no survey under it at all.**
- **In the 3 to 10 ft band, where a net goes:** 78% laser, 14% filled in with no survey, 5% filled in between old soundings, 2% sonar.
- **NOAA's own uncertainty:** about 1 ft for sonar, about 3.3 ft for the laser, about 7 ft for the old soundings and the filling between them. For cells filled in with no survey it runs from 8 ft to over 80 ft.
- **The filled-in cells are the ones that fail.** Of the 36 bay spots that fail the survey check, 34 are filled in and 2 are partly measured. All 22 that are ground or land are filled in.
- **Of the 87 that pass, 72 have measured depths,** 11 are partly measured and 4 are filled in (B028, B041, B065, B123).
- **Of the 54 that keep the net hidden, 46 are measured.** The other 8 are partly measured: B052, B053, B062, B079, B085, B090, B094 and B119. Three of those are near a run (B052, B062, B085) and one is on the way to the Dennys (B094).
- **Measured is not exact.** Nearly all of it is the laser, good to about 3 ft. A spot listed at 5 ft at low tide could have 2 ft or 8 ft. Five of the 87 have sonar on 40% or more of their line and are surer: B054, B069, B084, B097 and B119.
- **The upper tidal streams are filled in.** Of the 191 stream stations on the depth map, 145 sit on filled-in cells: 30 of 31 on the Pennamaquan, all 21 on East Stream, all 24 mapped on the Orange River, and 24 of 34 on the Dennys. That is why the depth map misread the Pennamaquan. Use `stream-sections.csv` for stream beds.

**The depth map checked against the survey, everywhere** (`survey-check.json`, `depth-map-trust.csv`). Every depth-map cell was set against the elevation survey at the tide the flight caught.

| Depth came from | Cells with a foot of water at that tide | Ground on the survey | Survey water the depth map puts above the tide |
|---|---|---|---|
| Multibeam sonar | 623,133 | none | 1 cell |
| Airborne laser | 790,566 | 0.2% | 1.0% |
| Filled in between old soundings | 60,603 | 0.3% | 8.1% |
| Filled in, no survey | 70,284 | 36.7% | 23.5% |

- **Where it is measured, the depth map holds.** Where it is filled in with no survey it is wrong more than a third of the time, in both directions.
- 93% of the false water (25,761 of 27,760 cells) is on cells filled in with no survey.
- **Where the filled-in parts are** (`depth-map-trust.csv`): 393 of the 2,760 blocks are mostly filled in. They are in and west of South Bay, at the head of Whiting Bay, up the Dennys River, and at the heads of the Pennamaquan and East Bay. 84 blocks have a tenth or more false water; 61 of them are in South Bay.
- This was item 14 under Still missing.

**The bay search on the elevation survey itself** (`survey-narrows.csv`, `survey-narrows-water.csv`, `survey-check.json`). The first search drew its spots from the depth map. This one looks for narrow places in the water the survey saw: places narrower than the water on both sides of them, 1,000 ft across or less.

- **About half the bay was flown near low tide.** 54% of its water was flown with the tide at 0.8 to 2.2 ft, 32% at 3.7 ft, and 14% at 4.4 to 8.3 ft. The high ones are in the south-west of the bay, around Whiting Bay. There the low-tide channel is narrower than the survey shows.
- **114 narrow places.** 67 are the widest way between two bodies of water. 15 are a way past an island. 32 are gaps past a small island or ledge, which matter least: the water joins again within 300 m.
- **71 are new;** 43 are within 200 m of one of the first bay spots. 65 were flown near low tide.
- **Depth is the catch.** (Written before the laser lines were read: see "NOAA's laser survey at full detail" below, which now gives the depth.) The survey can't see under water, so depth is still the depth map's. 72 have a measured depth, 16 partly, 23 filled in and 3 none.
- **40 have a measured depth of 3 ft or more at low tide; 17 of those are new.** Of the 40, the net stays hidden always at 30, on all but the biggest spring lows at 3, and shows at low tide at 7.
- **17 of the 40 are narrow enough for the net to take a tenth or more.** Six are new:

| New spot | Where | Water when flown | Net's share | Depth at low tide | What it is |
|---|---|---|---|---|---|
| S036 | 44.94112, -67.11795 (Pembroke) | 112 ft at a 0.8 ft tide | 34% | 4.5 ft, shows at low tide | The widest way between two bodies of water |
| S043 | 44.89353, -67.15897 (Edmunds) | 154 ft at 0.8 ft | 25% | 5.5 ft, hidden on all but the biggest spring lows | A gap past a small island or ledge. On the way to the Dennys and Wilson Stream |
| S048 | 44.88189, -67.14421 (Edmunds) | 197 ft at 0.8 ft | 19% | 4.5 ft, shows at low tide | A gap past a small island or ledge. On the way to the Dennys, Wilson and Hobart streams |
| S049 | 44.88502, -67.11121 (North Trescott) | 223 ft at 2.1 ft | 17% | 13 ft, always hidden | A way past an island; the other way round is 617 ft. Current model 2.2 knots |
| S061 | 44.8904, -67.03023 (North Lubec) | 289 ft at 1.7 ft | 13% | 11.5 ft, always hidden | A way past an island; the other way round was not reached (under 1,227 ft wide). Current model 1.35 knots |
| S071 | 44.88995, -67.10657 (North Trescott) | 361 ft at 3.7 ft | 11% | 18.5 ft, always hidden | A gap past a small island or ledge |

- Those six were read again straight from the survey, every 2 m along each line. The water's edges fell within 2 to 4 m of the table's. S048 has a seam between two flights in it.
- The other eleven of the 17 sit by first bay spots that pass: B025, B026, B031, B032, B035, B037, B039, B044, B063, B073 and B078.
- **24 of the 114 are on the way to a stream.** Six of those have a measured 3 ft or more: S043, S048, S075, S091, S110 and S113.
- **By the Reversing Falls Preserve:** the widest way through (S098) is 623 ft across at a 2.1 ft tide and 74 ft deep. S075, by B037, is 387 ft across and 66 ft deep, with another way round 459 ft wide. Too deep for a 3 ft net to matter there.
- **On the way to the Dennys:** S038, by B059, is 121 ft across at a 0.8 ft tide, so the net takes 31%. It is a way past an island; the other way round is 459 ft. S050, by B067, is 233 ft. Both have depths only partly measured. S110, by B114, is 784 ft.
- **On the way to the Pennamaquan:** S095, by B062, is 577 ft across at a 0.8 ft tide and 17.5 ft deep, partly measured. S113 is 942 ft.
- **South Bay does have narrow water:** 11 of the 114 are there. But at 7 the depth is filled in and at 1 only partly measured, so nothing says whether a net stays covered. The three with measured depths are S058 (by B039), S099 and S103 (by B119).
- **Small low-tide creeks.** (The laser has since read 29 of them: see below.) 32 of the 114 are under 100 ft across when flown. None has a measured 3 ft at low tide: the depth map puts them at or above low water, or has no measured depth there. Its cells are about 22 ft across, so it can't show a creek much narrower than 50 ft in any case.
- A channel that narrows steadily toward its head has no narrow place of this kind and is not listed. The stream stations cover those.

**NOAA's laser survey at full detail** (`lidar-lines.csv`). The depth map is NOAA's own blend, in cells about 22 ft across. The laser flight behind most of it is also published by itself in 1 m cells: the 2022-2023 NOAA NGS Topobathy Lidar DEM for coastal Maine. Cobscook is in its block 01_01, flown October 8 to 23, 2022. It is built from the laser's readings off the ground and off the bottom. Where an area over 9 m² gave no bottom reading the cells are left empty, not filled in. NOAA gives 0.066 m for its accuracy on open ground in this block, from 5 check points, and no figure for under water.

A reading was taken every 1 m along the line across each spot: 466 lines and 107,966 readings, 8,500 of them empty.

- **Nearly every line has readings.** 111 of the 114 narrow places, all 123 bay spots and 228 of the 229 stream stations. 272 lines are read end to end.
- **It agrees with the elevation survey.** Where that survey saw bare ground at the lowest point, the two differ by a middle value of 0.1 ft on 21 bay lines and 0.2 ft at 21 stream stations. Where it saw water, the bed must be under that water, and the laser's bed is: on all 102 such bay lines it is below the water or within half a foot of it.
- **It agrees with the depth map where the depth map was measured, and not where it was filled in.** Of the 72 bay spots with a measured depth, the laser's deepest reading is within 2 ft of the depth map's at 63. Of the 38 with a filled-in depth it is within 2 ft at 6, and the bed is a middle 9.4 ft higher than the depth map says.
- **The 36 bay spots that fail the survey check.** At the 22 where the survey has ground, the laser has it too: the bed is a middle 12.8 ft above the depth map's, and none holds 3 ft at low tide. At the other 14 the survey saw far less water than the depth map draws. The laser finds 6.5 ft or more at low tide at 8 of those: B050, B058, B060, B061, B083, B095, B099 and B104. They are real water, deep enough, and narrower than the depth map drew them. `survey-narrows.csv` has the true width for four: S076, S092, S108 and S099. See "For Brett to decide" below.
- **The 87 that pass: 67 keep the net hidden, up from 54.** By the laser, with 13 ft of the line holding the depth: always at 53, on all but the biggest spring lows at 14, shows at low tide at 17, under 3 ft at 3. The depth map had 32, 22 and 33. A 1 m cell finds the deep thread a 22 ft cell averages away. 53 are hidden on both.
  - Fourteen the depth map had as showing are hidden by the laser: B018, B024, B025, B034, B041, B043, B048, B065, B081, B092, B110, B112, B115 and B118.
  - Three hold under 3 ft where read: B028 (1.4 ft at its deepest, read end to end), and B079 and B123, where part of the channel gave no reading.
  - At 8 of the 87 the verdict could be better than shown, because part of the channel gave no reading: B059, B063, B075, B078, B079, B082, B120 and B123.
  - Net and wings together, 38 ft of the line at the depth: 62 of the 87.
- **The 114 narrow places.** Always hidden at 45, on all but the biggest spring lows at 7, shows at low tide at 6, under 3 ft at low tide at 53, no reading at 3 (S013, S025, S030). Of the 71 that are new: 17, 3, 4, 44 and 3.
  - 52 keep the net hidden. 20 of those take a tenth or more of the water when flown. Five of the 20 are new: S043, S048, S049, S061 and S071. S036, listed above from the depth map, has only 10 ft of its line at 5 ft or more, and 43 ft of its channel gave no reading.
  - At 11 part of the channel gave no reading: S019, S020, S034, S036, S054, S064, S065, S082, S085, S101 and S104.
- **The small low-tide creeks are half-tide places.** 29 of the 32 under 100 ft across now have a bed. None holds 3 ft at low tide. At 22 the bed is above the low-tide zero, by up to 7.4 ft. The tide that puts 3 ft over the bed runs from 0.8 to 10.4 ft, and the water is then 26 to 420 ft wide.
  - At 15 places that don't keep the net hidden, the net takes half or more of the water at the moment it has 3 ft: S002, S004, S008, S009, S011, S012, S014, S015, S016, S019, S024, S031, S032, S035 and S079. Every tide reaches 3 ft at all 15, for 6.6 to 12.4 hours a tide. The net would sit in the open, or dry, at low tide.
- **Stream beds.** Where the elevation survey saw water (207 stations), the laser's bed is a middle 1.0 ft lower, 1 ft or more lower at 104 and 3 ft or more at 73. Most of those are on Little River and the Orange River.
  - At 43 stations the laser's bed sits half a foot or more above the water the survey saw. It can't be: the laser's map joins across a gap of a few metres with no bottom reading, and a small stream is such a gap. `bedAtOrBelowFt` takes the lower figure.
  - Of the 40 narrow tidal stations in the bay, the bed is lower by 1 ft or more at 4, and the hours with 3 ft go up by half an hour or more at 7. The Dennys at its head of tide: bed 10.0 ft, not 11.6, so 4.5 hours a tide, not 3.6. The Pennamaquan at 8,250 m: 13.1 ft, not 14.3, so 2.9 hours, not 1.9. Crane Mill Brook at 500 m: 2.1 ft, not 5.7.

**The 114 narrow places: people, bottom and current** (`survey-narrows-people.csv`, `survey-narrows-bottom.csv`, `survey-narrows-current-wind.csv`). The same sources and rules as the first spots. Each reading was first run on the 352 first spots and matched their stored figures.

- **People.** 25 have no address within 800 m. The middle one has 4 or 5 residents within 800 m and its nearest address 522 m off. 53 have no public road within 800 m. For 18 the nearest road of any kind is private.
- **Out of sight.** 61 have no address with a clear line of sight within 800 m, and 49 have none even with the leaves down. 42 are out of sight of every address and every public road within 800 m, leaves or no leaves.
- **Hidden and out of sight.** Of the 52 where the laser keeps the net hidden, 25 are also out of sight of every address and public road within 800 m: S038, S043, S044, S054, S058, S062, S071, S074, S076, S077, S080, S081, S083, S084, S087, S091, S092, S098, S099, S103, S106, S109, S110, S112 and S113.
- **Tracked vessels:** none crossed any of the 114 in 2024. Two crossed S068 in 2025.
- **Conserved land** lies at one or both ends of 61 lines: most often the Moosehorn refuge's Edmunds Unit, Cobscook Bay State Park and Sipp Bay Preserve. The address count leaves out park buildings; `drawnBuildings800m` has them (S001 has four within 800 m, in the state park).
- **Bottom.** The shore map files 55 as tidal channel, 6 as estuarine channel, 11 as mud flat below low tide, 10 each as ledge, algal flat and eelgrass flat, and 6 as mud flat. The seafloor map has mud at 57, rock at 43, gravel at 8 and sand at 5.
- **Charts.** 111 are on the harbour charts (S019, S039 and S046 are off them). The line crosses charted ledge at 73 and passes within 25 m of a charted rock at 10. The chart's depth band agrees with the laser at 69. At 20 the chart is shallower, at 12 it draws ground that dries where the laser has water at low tide, and at 7 it is deeper.
- **Eelgrass** lay on the line at 28 in the 1990s survey and at 3 in 2009. 48 are inside a mapped clam area.
- **Current.** 98 have a model point within half a mile. The current runs through the passage at 59, at a slant at 20, and along the line at 19. Only 2 reach 2 knots on the model. One photo shows the model can be badly low in a small gap: see S008 below.

**Lines of sight from addresses** (`spot-address-views.csv`, and the same columns in `survey-narrows-people.csv`). The first pass drew its lines from OpenStreetMap's buildings, which are missing in places. This one uses the state's address points for all 466 spots. The rules are the same: ground from the 13 m grid, trees from the 2021 land-cover map, 800 m.

- **The streams change most.** Addresses find a view at 58 of the 184 first spots where drawn buildings found none. At 93 of the 229 stream stations more addresses have a view than drawn buildings did.
- **The Dennys at its head of tide:** 65 addresses within 800 m, 9 with a clear line, 11 with the leaves down, the nearest 64 m away. The first pass had 3 buildings and 2 with a view.
- **Wilson Stream's narrow stretch:** 9 addresses, 1 with a view at 101 m. The first pass had none.
- **The Pennamaquan's narrowest point** goes the other way: 57 addresses, 2 with a view, the nearest 171 m off. The first pass had 91 buildings and 13 with a view. Drawn buildings include sheds and barns.
- **The bay barely changes.** Of the 87 that pass, 46 have no address with a view, the same count as with drawn buildings. 34 are out of sight of every address and public road, leaves or no leaves.
- The code is new, not the first pass's (which was not kept). On drawn buildings it agrees with the first pass at 326 of the 352 spots on whether anything has a view.

**Air photos** (`photos/`, `spot-photos.csv`). The state's 2009 coastal set: 0.5 m cells, flown in late summer 2009 for the eelgrass survey. The state's server dates the whole set August 25, 2009, and gives no time, so the tide in each photo is not known. 78 are saved: the narrow places and bay spots the laser keeps hidden and that are 400 ft across or less, the half-tide creeks, the spots on the way to a stream, and six stream stations. What follows is our reading by eye.

- **S008** (Pembroke, by the Sipp Bay Preserve): white, broken water pours through the gap. The current model gives 0.2 knots there. A net would not hold in what the photo shows.
- **Not passages.** B004 is a gap between two rocks in open water. S004, S005 and S018 are notches in ledges with water passing on both sides. B068 runs across the mouth of a cove. S113 lies between shoals in open water.
- **Clear pinches:** S034 (105 ft, wooded on both sides, by B036 on the way to the Orange River and East Stream; most of its channel gave the laser no reading), S038 (121 ft, on the way to the Dennys) and S029 (89 ft).
- **Buildings or a road at the bank:** B030, B047 and B075 have buildings by the line's end. S009 is a creek beside Tide Mill Road with a building in view. B094's north end is at cleared ground with what looks like a causeway.
- **The tide in the photo was higher than when the survey flew** at S030, S031, S036, S037 and S065: the line lies in open water. Those narrow places only form lower in the tide.
- **Bare or nearly bare in the photo:** S001, S002, S012, S024 and S025.
- **The six stream stations** (Dennys 3,100 m, Pennamaquan 8,250 and 8,550 m, Wilson Stream 750 m, Orange River 10,900 m, East Stream 1,850 m): five show a road within about 80 m, and four show buildings.
- Any other spot's photo comes from the same link with its own position: `photo_url()` in `tools/build_spot_photos.py`.

**Bay narrows.** Counts are for the 87 that pass the survey check. The first counts, over all 123, are in this file's history.

- 123 were found on the depth map and 87 pass. Of the 87, 54 keep the net hidden (32 always, 22 on all but the biggest spring lows). 33 would show at low tide.
- 4 of the 87 are notches in a single island, not passages: B004, B024, B040, B111. Others may be coves on the mainland: check each on the map.
- Of the 51 hidden ones that are not notches, the net takes 10% or more of the channel at only 5: B026, B030, B031, B032, B035.
- Most are around North Trescott (37), North Lubec (19) and Edmunds (12).
- By boat: 43 of the 54 hidden ones can be reached any time, 5 around slack water, 6 at slack water only.
- At high tide these spots are under about 24 to 29 ft, so a 3 ft net covers 10 to 13% of the water (our arithmetic).
- **At low tide the channels shrink.** For the 51, the middle channel is 764 ft across at high tide and 472 ft of it is still wet at low tide, by the depth map. Against that low-tide channel the net takes 10% or more at 17 of them. The survey's own low-tide widths are above.
- **Few are near a run.** Only 5 of the 51 are within 3 miles of the Pennamaquan's or the Dennys's head of tide: B052, B059, B062, B068 and B085.

**Bottom.** From two Maine Geological Survey maps. Mud and sand take a stake or an anchor; ledge and boulders don't, and they snag a net (our reading).

- Of the 87 bay spots that pass the survey check, the seafloor map shows rock at 56, mud at 19, sand at 10 and gravel at 2. The 11 it files as land all fail the check.
- Of the 51 hidden passages that pass, 15 are below low tide on mud or sand. At 9 of those the net also takes 10% or more of the low-tide channel: B026, B032, B036, B039, B052, B053, B068, B078 and B085.
- Of the 5 hidden passages within 3 miles of a run, 4 are on mud (B052, B062, B068, B085) and 1 is on rock (B059).
- 2 of the 51 are on or beside ledge.
- The Pennamaquan's and the Dennys's narrow stretches read as river channel between the tide lines, mostly over mud.

**Herring weirs.** The state mapped weirs from the air in 1990. Six sites were inside Cobscook Bay: two in East Bay, one off Eastport, two in Johnson Bay and one at the mouth of South Bay. By 2010 none was active; one in Johnson Bay showed remnants. All 35 sites in the area are in `places.json`.

- `spot-weed-weirs.csv` gives each spot's distance to the nearest point on the state's 2010 weir layer. Eight bay spots that pass the survey check are within 1,000 m of one: B106 (153 m), B108 (367 m), B076 (414 m), B122 (505 m), B109 (512 m), B103 (523 m), B102 (777 m) and B082 (852 m). The state found nothing left at any of those eight points in 2010.
- Old charts were not looked at for older weir sites. See Still missing.

**Eelgrass** (`spot-weed-weirs.csv`; Maine DMR's maps).

- **Most of it went between the two maps.** In our box the map surveyed from 1993 to 1997 has 1,257 acres and the one flown in 2009 has 221.
- **In the 1990s** 24 of the 87 bay spots that pass were within 100 m of a bed, and the line across 12 of them crossed one: B026, B043, B046, B052, B059, B063, B066, B068, B073, B089, B106, B107. Three of those are near a run: B052, B059 and B068.
- **In 2009** none of the 87 was within 100 m of a bed. The nearest was B052, at 109 m.
- Up the streams, the 1990s map has eelgrass within 100 m of 17 Dennys stations, all 550 m or more below the head of tide, and 11 Orange River stations, all 1,000 m or more below. In 2009 the Dennys still had a bed 73 m from the station 300 m below its head of tide.

**The 2011 to 2013 fish survey** (`spot-extras.json`; Vieser, Zydlewski and McCleave 2018). Its fyke nets are the nearest thing to our gear that has been fished in the bay and written up. The 2012 fyke catch by month is already in `findings.md`, section 2: 94 fish in 25 sets at three sites, 60 of them tomcod and 1 an alewife.

- **The paper gives no fyke catch by place.** It uses the fyke catch only to list species, because the catch was low and the effort uneven.
- **Tomcod led the fyke catch over the whole survey:** 121 fish in 72 sets.
- **Alewives, all gears together:** 3,347 over three years, nearly all in June, August and September. June 2012 had 735 and August 2013 had 1,642. May gave 5 in 2013. The seine took a third or more of them. No place is given.
- So the survey can't say which spots catch more. The thesis behind the paper may; it is not online.
- The paper was read through a text tool, not by eye. Check it before leaning on a figure.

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
- **For 17 of the 87 bay spots that pass the survey check, the nearest launch by water is not the nearest in a straight line.** Seven are nearer the Whiting Bay carry-in in a straight line but nearer the Leighton Neck slipway by water. The farthest of the 87 from any launch is B108, 4.6 miles by water.
- **One bay spot is a pool at low tide.** B085 is cut off from the bay whenever the tide is below 3.5 ft, which is 137 of the 139 low tides predicted at Eastport from April 20 to June 30, 2027. B018 and B079 are cut off below 1 ft under zero: 11 of those 139. Five more (B025, B051, B063, B107, B123) are cut off only below 2.5 to 3 ft under zero. No low in that period goes under 1.7 ft below zero.
- **In South Bay the miles are not to be trusted.** The shortest way there can run over the depth map's false water. No spot on the way to a stream is in South Bay.

**How long the tide covers a spot** (our arithmetic, spring 2027 predictions; `spot-water.csv`).

- **The 87 bay spots that pass the survey check have 3 ft or more for at least 12.2 hours of a 12.4-hour tide,** by the depth map's bed. They were picked that way. The hours with 5 ft or more run from 10.9 to 12.4. The survey saw water at all of them, so it can't check those depths.
- **At 21 of the 36 that fail, the bed is the survey's bare ground.** The 13 that dry get 3 ft for 2.6 to 8.2 hours a tide. Of the land spots, B006, B010 and B019 never get 3 ft, and B001, B033 and B117 get it for under an hour on 16 to 53% of tides. For a land spot the hours describe only the lowest point on the line, which can be at its very edge.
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
- **The chart draws 17 of the 123 bay spots as drying at low tide,** where the depth map has 3 to 10 ft: B002, B003, B005, B008, B009, B020, B022, B023, B025, B026, B028, B029, B042, B049, B058, B099, B123. Twelve are around North Lubec. Four are spots where the depth map keeps the net hidden at any tide. **The elevation survey backs the chart at 13 of the 17:** they fail its check. At the other four (B025, B026, B028, B123) the flight caught the tide at 2.2 to 8.3 ft, too high to tell.
- At 64 spots the chart's depth band fits the depth map. At 18 the chart is shallower, at 6 deeper, and at 18 it draws no band.
- **The three spots by the Reversing Falls Preserve fit the chart** (B111, B084, B037). So do B114, B059, B077 and B062. At B094, B067 and B052 the chart is shallower than the depth map.
- **Nine bay spots sit on a charted ledge** that covers and uncovers: B002, B003, B005, B008, B013, B022, B042, B058, B099. All nine fail the survey check.
- **Eight have a charted rock within 25 m of the line:** B004, B040, B055, B078, B092, B114, B116, B120. Fourteen have one within 100 m.
- **Wrecks:** one 66 m from B056, one 136 m from B109, one 346 m from B082. A wreck reported in 2018 lies at 44.9133, -67.0767.
- **No tide rip or overfall is charted inside the bay,** not even by the Reversing Falls Preserve, where the current model has 3.8 knots. The only eddies marked are eight off Eastport, near 44.923, -66.987, and one at 44.947, -67.014.
- **An underwater turbine** is charted at 44.9101, -67.0458, position approximate.
- Eight obstruction areas with no kind given lie between 44.886 and 44.895 N, 67.165 and 67.176 W, about half a mile from B067 and B094.

**Ground to cross at low tide** (bay spots, along the line across the passage).

- Of the 87 that pass the survey check, water reaches at least one bank at an average low tide at 9, and both banks at 2.
- At the other 78, the nearer bank is 50 ft or less from the water at 25, 51 to 100 ft at 31, 101 to 200 ft at 18, and more than 200 ft at 4 (B123, B105, B085, B093).
- All 36 that fail the check were first counted as water from bank to bank. That was the depth map's smooth sheet.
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
- **The depth map is wrong in South Bay.** It shows 3 to 10 ft of water at low tide over islands, ledges and flats there. 36 bay spots fail the elevation survey's check for that reason (`bay-lines.csv`). Their rows are still in every table, with the depth map's figures. Leave them out.
- **The depth map has now been checked everywhere against the survey** (see above). A tenth of it is filled in with no survey, and more than a third of that is wrong. The depth layer on the site's map uses the same data and shows no sign of which parts are filled in.
- **A laser depth is good to about 3 ft,** by NOAA's own figure, and the laser was flown in October 2022. Mud and sand move.
- **The 1 m laser map has holes and bridges.** A cell is empty where the laser got nothing off the bottom, which is where the water was deep or cloudy, so the deepest part of a channel can be missing. Gaps of a few metres are joined across from the edges, so the bed of a creek a few metres wide can read too high. `lineReadPct`, `noReadingInThatFt` and `laserAboveSurveyFt` show where.
- **A laser line is one cut,** drawn where the water was narrowest on the day the elevation survey flew. The narrowest place at another tide can be a little way off.
- **Low tide is Eastport's zero everywhere.** Inside the bay the real low water differs and comes later, and a pool behind a bar stays full.
- **The address sight lines use new code.** Their counts are not the first pass's counts and should not be mixed with them.
- **An address point is not always the building.** Some sit on the driveway or the lot.
- **The photos are from 2009** and the tide in each is not known. Weed, ledge, mud and shallow water can look alike from above. The notes are one reading by eye.
- **The survey's narrow places are widths, not net spots.** Many are far too deep or too fast, and where the flight caught the tide above 2.5 ft the low-tide channel is narrower than shown. The thresholds behind the search are ours.
- **Small bits of ground in the water** can be rockweed, floats or boats. The search fills in the smallest, but a gap of a few metres past a ledge means little.
- **The survey sees the top of the water at the bay spots too.** At the 87 that pass it caught water, so it checks how wide the depth map's water is, not how deep.
- **A line is one cut across a spot.** Water can pass beside a ledge the line happens to cross. The land and drying verdicts say the spot is not what the depth map drew, not that no boat could get by.
- **The maps disagree on depth.** 44 of the 123 narrows sit where the shore map shows ground between the tide lines, yet the depth map gives 3 to 10 ft of water there at low tide. The survey settles 29 of them: they fail its check. At the other 15 it caught water. Check those on the water.
- **The maps disagree on current.** Of the 51 hidden passages that pass the survey check, the shore map files 22 as channels that reach 2 knots or more. The current model calls 17 of those reachable any time. The shore map's speeds are a judgement, not measurements.
- **Current directions are the model's, near the spot.** Its points are 400 m or more apart, so several spots share one, and a narrow passage steers its own water. None was checked against a measured direction. The turn of the tide is good to a quarter of an hour at best, for one average tide.
- **OpenStreetMap's buildings are patchy.** `houseM`, `houses400m` and the sight lines in `spot-visibility.csv` count only buildings someone has drawn. Few are drawn in Dennysville, along Wilson Stream or by Little River. Go by the addresses in `spot-people.csv`.
- **Census block counts carry noise** the Census Bureau adds for privacy, so the 800 m figures are rough. They count people living there on April 1, 2020, not summer people.
- **An address point is a building or lot with an address.** It doesn't say whether anyone is there.
- **Open water is measured at high tide** on the depth map, and the wind is the airport's. It sorts sheltered spots from exposed ones; it is not a wave forecast.
- **The eelgrass maps are old:** surveyed 1993 to 1997 and 2009. Neither is current.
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
- **The chart and the depth map disagree at 41 of the 123 bay spots,** and at 27 of the 87 that pass the survey check. The chart's bands are wide and partly drawn from old paper charts; the depth map is rough in the shallows. Check those spots at low tide.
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
- **Bay spots that fail the survey check** are treated like those that fail the 5 ft rule: off the map by default, shown dashed with a warning by the same toggle. Brett, Nov 28, 2026: whatever we think is best.

## Decided for the map (Brett, Nov 28, 2026: "do whatever you deem best")

- **The eight bay spots that failed the survey check but are deep by the laser are back:** B058, B060, B061 and B099 as their own lines, and B050, B083, B095 and B104 as the narrow places beside them (S076, S092, S108, S099).
- **The hidden rating goes by the laser** (`netHiddenByLaser`), not the depth map's `hidden`.
- **A narrow place stands in for the first bay spot beside it** wherever there is one, because its line follows the water the survey saw. The popup names the bay spot.
- **Left off the map:** spots the photos or the shore map show are not passages (B004, B024, B068, S004, S005, S018, S113 and others), S008 (white water), and any spot where the net would span under 1% of the water at high tide.
- **The catch score and the spotted rating are ours.** How they are worked out is in `tools/build_net_spots.py` and in the `method` block of `data/net-spots.json`.

## Changed after Brett checked the map (Nov 29, 2026)

Brett put the ruler on a line and got 576 ft where the popup said 768 ft, found a spot at Reversing Falls rated yellow in a 3.8 knot current, and asked for the coordinates of both ends of the net. What changed in `tools/build_net_spots.py`:

- **The line on the map is now the crossing at high tide, bank to bank**, and its length (`lineFt`) is measured the way the map's ruler measures. The low-tide water is a second, thicker stretch on the same line (`lowFt`). Before, the line was the low-tide water and the popup's headline was the high-tide width, so the two did not match on 91 of 143 bay spots.
- **The net has its own place on the line** (`net`): two ends 38 ft apart, with coordinates, and the shore end named. The rule is ours: the shallowest 38 ft that keeps 6.5 ft over it at low tide, or failing that 5 ft; the deepest 38 ft where the net cannot stay hidden. Where the laser read under half of the bed the net is marked at the middle of the water (9 spots) and the popup says so. The net is kept between the banks.
- **Spots with 2 knots or more on NOAA's tide model are left out:** B048, B072, B080, B084, B088, S049 and S075. At 1 to 2 knots the score is halved and the popup warns (17 spots). The cut-off is ours. What the sources say: [Seafish](https://seafish.org/responsible-sourcing/fishing-gear-database/gear/fyke-net), that fyke nets are usually set where tidal currents are strong, with wings of no more than several metres; [NIOZ](https://nioz.nl/en/expertise/wadden-delta-research-centre/facilities-technology/nioz-fyke), that its research fyke stands where tidal currents normally do not exceed 1 m/s (about 2 knots). Neither gives a limit in knots for a hoop net with 25 ft wings. The drag figures in the file's `method.current` are our arithmetic.
- **Where the survey found only one bank** (13 spots) the width is "at least" the line drawn, and never less than that line. Two such spots, S070 and S109, turn out to have 4,900 ft and 6,198 ft of water at high tide and are left out under the 1% rule.
- **"From the shore" is along the line,** from the net's shore end to its high-tide bank. The half-mile rule still goes by the bay's outline, at the spot's own point.
- **The nearest town is worked out from the town points the map uses** (`data/places.js`), not copied from the tables, with a village named when one is nearer.
- **The score uses the depth at the net** (its mean depth at low tide plus the 18.8 ft rise) on spots that stay hidden, and the line's own length as the width.

The map now has 184 spots (134 bay, 32 stream, 18 past) and leaves 62 out.

## Not collected yet

- **Air photos for every spot.** 78 are saved (see above). The rest can be linked from the state's server when the map is built, or saved the same way.

## Still missing

1. How deep the river itself runs at each head of tide in May. The laser now gives a bed at 228 of the 229 stations (`lidar-lines.csv`), but not the river's own level in May. Only the Dennys gauge is measured.
2. Where alewives swim on the flood in a tidal stream. In the open bay most fish are near the bottom (see `places.json`), but that is all species in deep water.
3. The exact spot of the Dennysville weir. It is not on any map, and an air photo didn't show it. The Pennamaquan's lowest fishway is now placed (see above).
4. Run counts by year for the Dennys, daily counts for the Pennamaquan, and any numbers for Little River. They aren't published; Maine DMR and the Sipayik Environmental Department hold them.
5. Which way alewives come through the bay to each stream, and where they wait. Nobody has tagged Cobscook's own fish, and the Canadian receivers stop outside the bay.
6. The current at each narrows, measured, with its direction. The shore map and the current model disagree at 17 hidden passages, and NOAA has no current station inside the bay.
7. What the bottom is at each spot, seen at low tide. The maps are broad and one is from 1976.
8. Lobster boats and trap lines inside the bay, and worm digging by town. A search found nothing for Cobscook.
9. Whether alewives can get past Hobart Bog Dam, and whether Little River's fishway works. The sources disagree.
10. Catch reports for striped bass, eels and flounder inside the bay. None was found with a place and a number.
11. Small-boat traffic. The vessel-tracking maps don't show skiffs or canoes.
12. Where the old weir sites at Rogers Island and Flye's Island were. Neither name is on today's map. NOAA's charts place four other old weirs inside the bay (see above).
13. Old weir sites from old charts. Not looked at. The state's mosaic of charts from 1858 to 1909 was not found online, and the charts would have to be read by eye.
14. Depths where the laser got no reading: the deep or cloudy middle of some channels (`noReadingInThatFt` in `lidar-lines.csv`), and creeks a few metres wide. The laser now covers the lines across the spots, filled-in parts of the depth map included, but only those lines: the rest of the bay has not been read at 1 m.
15. Fyke catches by place. The 2011 to 2013 survey's paper gives none, and the thesis behind it was not found online.
