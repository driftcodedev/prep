# Net spot data

Added Nov 28, 2026, by the netting chat. Measurements for picking where the net goes. Nothing here is used by the site, and the map is not built: wait for Brett's go-ahead.

The gear assumed throughout is the one on the Netting tab: a 3 ft hoop net, 12 ft long, with two 25 ft wings, 3 ft deep. It reaches about 38 ft across.

## Files

- `stream-stations.csv`: 229 places on 11 streams, 50 to 100 m apart, wherever the stream is 500 ft wide or less. Each has the width, the share of it the net would span, how close houses and roads are, and any park or reserve on the bank.
- `bay-narrows.csv`: 123 narrow places in the bay, each a line across a channel 1,000 ft wide or less, in water 3 to 10 ft deep at low tide and within half a mile of the mainland shore. Each has the depth at three tides, whether the net stays hidden, the channel width, the net's share, both banks, houses, roads, conserved land, and the tidal current.
- `houses-to-spots.csv`: the 100 houses for sale in `data/houses.js`, each with straight-line miles to the three run streams' heads of tide, to the nearest narrow tidal stream spot, and to the nearest hidden bay passage.
- `places.json`: dams and fishways, heads of tide, bridges, launches, seal ledges, the fish survey's net sites, conserved land and parks, the lowest tides, the Dennys River's measured width and depth, where fish swim in the water, run counts, fish farms, how the fish move, low visibility by month, bottom types, who else works the water, and the decisions Brett left to us.
- `raw/`: the measurements as they came out of the browser. `tools/build_net_spot_data.py` turns them into the three tables. How they were measured is in `tools/net_spot_browser.js`.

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

## Decisions Brett left to us

- **Spots that fail the 5 ft rule** are left off the map by default. A toggle shows them, dashed, with a warning. Past netting spots (purple) always show, with the same warning.
- **Truly always hidden needs 6.5 ft**, not 5: NOAA's lowest predicted tide is 3.46 ft below the depth data's zero.
- **Current rule:** as under `reachByBoat` above.
- **Where the shore map shows a faster channel than the current model,** the map will show both and go by the more careful one.

## Still missing

1. How deep the river itself runs at each head of tide in May. Only the Dennys gauge is measured; the rest are estimates.
2. Where alewives swim on the flood in a tidal stream. In the open bay most fish are near the bottom (see `places.json`), but that is all species in deep water.
3. The exact spots of the Dennysville weir and the Pennamaquan's lowest fishway. Neither is on the map, and an air photo didn't show them. This needs a look on the ground or a call to Maine DMR.
4. Run counts by year for the Dennys, daily counts for the Pennamaquan, and any numbers for Little River. They aren't published; Maine DMR and the Sipayik Environmental Department hold them.
5. Which way alewives come through the bay to each stream, and where they wait. Nobody has tagged them in Cobscook.
6. The current at each narrows, measured. The shore map and the current model disagree at 19 hidden passages.
7. What the bottom is at each spot, seen at low tide. The maps are broad and one is from 1976.
8. Lobster boats and trap lines inside the bay, and worm digging by town. A search found nothing for Cobscook.
