# Gathering research

Started Dec 5, 2026. Findings and data for gathering food by hand on Cobscook Bay. Nothing here is
loaded by the site.

**Start with `findings.md`.** It says what was found, in plain words, with sources.

## What this is for

Brett wants to find the best spots to gather three foods on ground he can work on foot.

- **The three:** clams and mussels, periwinkles, and green sea urchins.
- **The ground:** what dries at low tide, and water up to 3 ft deep at low tide. Brett set 3 ft on
  Dec 5, 2026: about waist-deep, with the bottom in view.
- **Left out:** sea scallops, sea cucumbers and whelks. They live deeper. The reasons, and each of the
  three's depths, seasons and how it's gathered, are on the Gathering tab (`GATHER_PAGE` in
  `data/fishing-notes.js`).

## Where things stand

- **Dec 5, 2026, first pass:** this folder was made. The netting research (`data/netting/`) was gone
  through and what bears on gathering was copied here.
- **Dec 5, 2026, second pass, at Brett's word:** everything findable on where the three are was
  collected.
  - The state's map layers were pulled for every shore point: what the ground is, the 2010 clam
    areas and mussel beds, what is closed, eelgrass, worm flats, rockweed sectors and towns.
  - The state's urchin dive survey was read: 210 dive spots in the bay and the counts by depth.
  - Clam counts, landings, closures, red tide notices and a year of daylight low tides were
    gathered.
  - A first cut of where each food could be (A and B) was worked out for every point and block.
- **Dec 5, 2026, third pass, at Brett's word ("is there any other helpful data"):** more was found
  and added.
  - 389 iNaturalist sightings of the three foods and what lives beside them, set against the ground.
  - The one site in the bay sampled by height (Birch Island, 2007 and 2008).
  - Rockweed tons by sector, for 21 of the 36 sectors.
  - NOAA's charts as a second map of ledge, with charted rocks and bottom notes.
  - How long each height is bare or wadeable, and how fast the tide comes back.
  - Each block's distance to a road, its nearby current, and how far its ground lies from the
    high-water line. Each house for sale set against the A ground.
  - Red tide before now, Lubec's own closures, and clams landed per acre.
- **Dec 5, 2026, fourth pass, at Brett's word:** a last desk pass before choosing spots.
  - How salty and how cold the water is at 57 shore stations. The heads of the arms go fresh at
    times, which counts against urchins there.
  - Clam counts for 2023 beside 2024 on the same five flats.
  - Conserved land on the shore: 90 holdings, and each block's distance to the nearest.
  - Open water and steepness for each block, worked out from the depth map.
  - `leading-blocks.csv`: the 25 leading blocks for each food with every measure and an air photo link.
- **Dec 5, 2026, fifth pass, at Brett's word ("any other good data that doesn't require a
  request"):** what was still to be had without asking anyone.
  - Counts from the shores next door: periwinkles on Grand Manan, urchins by depth at Campobello
    and Deer Island. The nearest numbers there are.
  - Sewage and manure bacteria at the 57 water stations, by station, by month and after rain.
  - The four sewage plants, the pollution sources the state names, and the homes near each block.
  - 38 public shore access sites and 8 wildlife-area access points, and each block's distance.
  - Clam landings by town for 19 years and Maine's periwinkle landings since 1950.
  - Air and open-bay water temperature by month, and 172 museum records.
- **Dec 5, 2026, sixth pass, at Brett's word ("ones that will actually make a difference"):**
  checks on the maps themselves.
  - The state's 2009 low-tide air photos, read by machine at every shore point and by eye for
    the 24 leading blocks of each food. Clams and periwinkles hold up. The leading mussel blocks
    show bare flat, and half the leading urchin blocks show sand or mud.
  - The federal wetlands map (2008 to 2011) at every shore point: a third map of the ground, with
    seaweed beds.
  - Every stream that reaches the shore ground, and the points in each one's path.
  - Roughness from the laser survey as held, and two old lead mines on the Lubec shore.
  - A and B were not changed. The new columns say how far to trust them.
- **Dec 6, 2026, seventh pass, at Brett's word ("that would make a big difference in where we
  choose"):** three things that move the leading spots.
  - The clam flats the towns name: the ones Eastport's diggers work hardest and the ones thick
    with seed, and the flats the township and Pembroke shut to rest. Twenty flats, fourteen pinned.
  - A federal survey of the bay's mussel beds, walked in October 1943. Seven places, few mussels.
  - Rough bottom for urchins: 190 of the 331 urchin acres are rough on the laser survey. The
    leading urchin blocks change.
  - A and B were not changed.
- **Dec 6, 2026, eighth pass, at Brett's word ("any other good data ... to best pick the best
  spots"):** a look from above.
  - No air photo newer than 2009 caught the bay at low tide; every summer flight to 2021 was checked.
  - The Sentinel-2 satellite at four low tides in 2026, read at every shore point. In November and
    December the clam flats were still bare and the periwinkle shores still weedy. Mussel beds are
    too small for it to see.
  - In February the Pennamaquan's flats were iced at low tide and the rest of the bay's low shore
    was mostly open.
  - A and B were not changed.
- **Rules are left out, at Brett's word (Dec 5, 2026).** Licenses, limits and seasons could change if
  the grid were down, so they are not looked up and not used in A or B. Pollution and red tide stay
  in as health facts. Who may walk on conserved land is recorded as listed and not used.
- **Not done, at Brett's word:** nothing is on the map or the site. The map's **Gathering spots**
  tab is still empty. Shading, and filters for the three, come later.
- **Not checked on the ground.** A and B come from old maps. No one has counted any of the three
  on this ground.

## What's here

### Findings and the ground (second pass)

Built by `tools/build_gathering_ground.py` (run from `long-term/`) from `raw/` and the shore-depth
data. `findings.md` and this README are kept by hand.

- `findings.md`: the write-up. Where each of the three could be, what is known about numbers,
  closures, tides, what does not exist, and every source.
- `ground-at-shore-points.csv` (5.6 MB): one row for each of the 33,973 shore-depth points. Its
  band, what the ground is, the seafloor, whether it is in a 2010 clam area or mussel bed, the water
  class and any closed area, eelgrass, worm flat, town, stretch of shore, and A or B for each of
  clams, mussels, periwinkles and urchins. This is the base for any shading.
- `ground-by-block.csv`: the same added up in the 2,154 shore-depth blocks (about 217 m across):
  acres of each kind of ground, acres of A and B for each food, closed acres, and how near the
  state's urchin dive sites are.
- `ground-summary.json`: bay-wide totals, the A and B rules, totals by town and stretch, and the 25
  leading blocks for each food.
- `closures.json`: the eleven pollution areas with names and shore acres, the 35 water-test
  stations, and the red tide notice.
- `urchin-survey.json`: the state's dive counts by depth and span of years, our density arithmetic,
  every dive spot with its distance to wading-depth ground, and the blocks where our urchin ground
  and the dive spots agree.
- `low-tides-daylight.json`: low tides in daylight at Eastport by month, December 2026 to December
  2027, and every daylight low a foot or more below the chart's zero.
- `tide-windows.json`: for every foot of height, how many low tides bare it, for how long, and in
  daylight by month; the same for wading the 0 to 3 ft water; and how fast the tide comes back.
- `sightings.csv` and `sightings.json`: each iNaturalist sighting with the band, ground and block it
  falls on; totals by species; and the Birch Island samples by height.
- `rockweed-by-sector.json`: harvestable rockweed in each sector, and tons per acre of rock.
- `houses-to-gathering.csv`: each of the 97 houses for sale, with miles to the nearest A ground of
  each food and the acres within 1 and 2 miles.
- Added to the tables in the third pass: `ground-at-shore-points.csv` has `chartLedge` and
  `fromHighWaterFt`; `ground-by-block.csv` has chart ledge and rocks, road distances, the nearby
  current, rockweed and sightings; `ground-summary.json` has `gettingThere`, `currents`,
  `twoMapsOfLedge` and `clamLandingsPerAcre_ourArithmetic`; `closures.json` has the towns' own
  closures and red tide before now.
- `water-salt-and-temperature.json`: salt at each of 57 stations, the stations that go fresh, water
  temperature by month, and the urchin ground by its nearest station.
- `conserved-land.json`: the 45 conserved holdings that touch the most shore, and the share of each
  food's A ground near conserved land.
- `leading-blocks.csv`: the 25 leading blocks for each food, with acres, road, conserved land,
  current, salt, open water, steepness, sightings, dive sites and a link to the state's 2009 air
  photo. The place to start when picking test spots.
- Added to the tables in the fourth pass: `ground-by-block.csv` has conserved-land distances, the
  nearest water station and its salt, open water and steepness; `ground-summary.json` has
  `clamCountsOnFlats` and `openWaterAndSteepness`.
- `counts-next-door.json`: Canada's periwinkle counts and urchin dive figures for Grand Manan,
  Campobello and Deer Island, a picker's take per tide, and our arithmetic turning them into feet,
  acres and pounds.
- `water-bacteria.json`: bacteria at each station, by month, after rain and in dry weather, the
  stations most often high, and the clam and mussel A ground by its nearest station.
- `sewage-and-homes.json`: the four sewage plants, the sources the state names, when the water
  runs dirty, and each food's A ground by the homes within 1,000 ft.
- `shore-access.json`: the 38 public access sites with what is at each, the 8 wildlife-area
  access points, and the share of each food's A ground near one.
- `landings-history.json`: clams landed by town, 2007 to 2025, and periwinkles for all Maine, 1950
  to 2025.
- `air-and-water-temperature.json`: air and open-bay water at Eastport by month, with frost.
- `museum-records.csv`: 172 museum records of the four foods (117 rows), each set against the
  nearest shore point. Collections: ARC Atlantic Reference Centre, MCZ Harvard, YPM Yale, UF
  Florida, USNM Smithsonian, CMN Canadian Museum of Nature, NBM New Brunswick Museum, OGL Ocean
  Genome Legacy, CBI Cobscook Bay Inventory, and a few others by their usual letters.
- Added to the tables in the fifth pass: `ground-by-block.csv` has homes and other addresses within
  1,000 ft, the nearest way onto the shore and its distance, miles to the nearest sewage plant, and
  the nearest station's bacteria; `leading-blocks.csv` has homes, the way onto the shore and
  bacteria.
- `photo-check.json`: what the 2009 low-tide photos show: each food's A ground by its look, the
  by-eye reading of the leading blocks, the machine checked against the eye, the blocks that lead
  once bare ground is set aside, and how well roughness tells rock from flat.
- `wetlands-map.json`: the federal wetlands map: acres of each kind, how it lines up with the old
  map and with A, seaweed bed by rockweed sector, and the seaweed bed our periwinkle ground misses.
- `streams.json`: the streams that end at the shore, the named streams through the shore ground,
  and each food's A ground in a stream's path.
- Added to the tables in the sixth pass: `ground-at-shore-points.csv` has `photoLook`,
  `roughnessFt`, `streamSqMi`, `streamName` and `wetlandsMap`; `ground-by-block.csv` has the photo
  shares, A acres that look bare, roughness, the stream, the old lead mines and seaweed bed;
  `leading-blocks.csv` has `photoByEye` and `whatThePhotoShows`; `sewage-and-homes.json` has
  `oldLeadMines`.
- `clam-flats-the-towns-name.json`: the twenty flats the towns single out, what each town says
  of them, where each is pinned, the clam ground within half a mile, and the 2024 counts where
  there are any.
- `mussel-beds-1943.json`: the seven places the 1943 survey found mussel beds, what it found, and
  our mussel ground within half a mile of each.
- `urchin-rough-ground.json`: urchin A ground that is rough, by stretch and by salt, checked
  against the by-eye reading, and the 20 blocks that lead on rough ground.
- `satellite-2026.json`: the check for newer low-tide air photos, the four satellite days, the
  water line by band, how the 2026 look lines up with the maps, each food's A ground by its 2026
  look, the periwinkle blocks that lead on seaweed in 2026, and ice in February by stretch.
- Added to the tables in the eighth pass: `ground-at-shore-points.csv` has `look2026` and
  `icedFeb2026`; `ground-by-block.csv` has `seaweed2026Pct`, `barePale2026Pct`,
  `underWater2026Pct`, `periwinklesASeaweed2026Acres`, `icedFeb2026Pct` and
  `clamsAIcedFeb2026Acres`; `leading-blocks.csv` has `seaweed2026Pct` and `icedFeb2026Pct`.
- Added to the tables in the seventh pass: `ground-by-block.csv` has `urchinsARoughAcres`,
  `townClamFlat`, `townSaysOfClamFlat` and `musselBed1943`; `leading-blocks.csv` has
  `aRoughAcres` (urchins), `townClamFlat` (clams) and `musselBed1943` (mussels).
- `raw/`: what was pulled, as pulled. Its README says where each file came from. The build machine
  cannot reach those servers, so these files are the record.

**Acres here are counted points** at 0.2834 acres each. They run about 1% above the shore-depth
band totals. In a single block they are coarse (a point is a quarter acre);
`ground-by-block.csv` carries the shore-depth acres beside them.

### Copied from the netting research (first pass)

By `tools/build_gathering_data.py`. Each file names the file and key it came from.

- `tides.json`: NOAA's five tide stations inside the bay (how much later and how much higher low
  water is up the bay), the lowest tides, and the acres of the bay's bed that are bare at each tide
  height, every half foot.
- `weather-and-water.json`: wind by month at Eastport, days of low visibility by month, bay water
  temperature in spring, and NOAA's measured currents near the bay mouth.
- `harvest-and-people.json`: clam landings by town, today's urchin and scallop seasons, worm diggers,
  who is on the flats in each season, and the acres of clam area, mussel bed and scallop ground the
  state mapped in each town in 2010.
- `places.json`: 11 public launches, 33 seal ledges, 18 fish farm leases, and which conserved lands
  and parks see visitors.
- `bottom-key.json`: the key to the two state maps of the bottom (mud flat, ledge, boulder ramp,
  gravel, rock and so on), with our reading of which ground suits which of the three.
- `bottom-at-net-spots.csv`: the bottom and nearby shellfish areas at the netting research's 237
  spots. A sample picked for nets; `ground-at-shore-points.csv` now covers the whole shore.
- `layers-to-pull.json`: the six map layers behind those readings. Five are now pulled for the whole
  shore; the air photos are not.

## Use from the netting folder, not copied

**`data/netting/shore-depth/`** (5 MB) is the base for everything here: the ground that dries and the
water 0 to 3 ft deep at an average low tide, rebuilt on Dec 5, 2026 from NOAA's 2022 laser survey.
Start with its README.

- `blocks.csv`: acres of each band in blocks about 217 m across.
- `grid.csv`: a point every 34 m with its depth, band and whether it was measured or guessed.
- `bands/`: shapes for drawing.

| Band at an average low tide | Acres | Which of the three (A ground, from findings.md) |
|---|---|---|
| Dries, 10 ft or more above low tide | 2,026 | Clams 374 |
| Dries, 6 to 10 ft above | 2,125 | Clams 1,018; periwinkles 538 |
| Dries, 3 to 6 ft above | 1,837 | Clams 777; periwinkles 375 |
| Dries, 0 to 3 ft above | 1,944 | Clams 609; mussels 339; periwinkles 318 |
| Water 0 to 3 ft deep | 1,686 | Mussels 336; urchins 331 |

- The ground that dries comes to 7,932 acres. At a big spring low, 3.5 ft lower, 9,864 acres are bare.
- About 95% of both was measured by laser; the rest is a guess and is marked.

## What the netting notes already say

The first pass. `findings.md` now goes further on each point.

From section 10 of `data/netting/findings.md`, with its sources.

- About a third of Cobscook is bare at low tide, and almost 60% of the ground between the tide lines
  is mudflat.
- **Clams:** mudflats, middle to low shore. Cobscook's clam production was historically poor to fair,
  and clams grow slowly there.
- **Mussels:** beds just above and below mean low water. Statewide, shore beds may be moving below the
  low-tide line.
- **Periwinkles:** rocks and weed between the tides, all along rocky shores.
- **Urchins:** rock and gravel just below low tide, a few at the lowest tides. A statewide survey
  found about 9.5 per sq m above 15 m deep, against 0.32 at 15 to 40 m.
- Go on the lowest tides, around the new and full moons.

Sources: [About the bay (Cobscook Bay Resource Center)](https://cobscook.org/aboutthebay),
[Larsen, Cobscook Bay overview (2004)](https://eaglehill.us/NENAonline/articles/NENA-sp-2/12-Larsen.shtml),
[Kelley and Kelley, bottom materials (2004)](https://doi.org/10.1656/1092-6194(2004)11[51:COSMDI]2.0.CO;2),
[Blue mussels (Maine DMR)](https://www.maine.gov/dmr/science-research/species/bluemussel.html),
[Urchin density by depth (Grabowski and others, 2005)](https://www.thefreelibrary.com/Estimating+exploitable+stock+biomass+for+the+Maine+green+sea+urchin+...-a0133050282),
[Clam landings by town (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/2026-03/Soft%20Clam%20Landings%20Report.pdf).

## Don't use for gathering

- **Depths in the older netting tables.** Wherever `data/netting/spot-data/` says "the depth map" it
  means the old one, before Dec 5, 2026. Its README lists the columns.
- **`data/net-depth/`** (3 to 10 ft). It is still the old depth data.
- Stream measurements, fish runs, net gear, the 1880 records and the laser lines across net spots:
  they are about nets, not the flats.

## Still missing

Looked for on Dec 5, 2026 and not found. `findings.md` section 8 has the list.

1. **Periwinkle counts** for Cobscook's shores. None exist that we could find. Birch Island gives
   frames with periwinkles in them, not numbers. The nearest counts are Grand Manan's, from 1975
   (`counts-next-door.json`).
2. **Urchin counts in water under 3 ft**, or between the tide lines. The state's shallowest dive
   band runs to 16 ft.
3. **A survey of the mussel beds newer than 1943**, or a map newer than the 2010 sketches. The
   2009 photos show the leading South Bay blocks as bare flat (`photo-check.json`); the 1943
   survey found only small patches (`mussel-beds-1943.json`).
4. **Clam counts flat by flat.** Four flats in or beside the bay were sampled in 2024. Eastport's
   plan says which of its flats carry clams, without counts (`clam-flats-the-towns-name.json`).
5. **Which heights on the shore clams favor here.** Only southern Maine has been studied.
6. **Rockweed figures** for fifteen of the 36 sectors, The Falls and Dennys Bay among them. The
   wetlands map now gives acres of seaweed bed for every sector, though not tons.

Found, and no longer missing: closures, the bottom for the whole shore, the 2010 clam areas and
mussel beds at every point, the urchin dive sites and counts, and daylight low tides for a year.

### Looked at in the fifth pass and not pulled

- **NOAA's 2016 sensitivity maps (ESI).** Their shellfish shapes for the bay are the state's 2010
  areas again, and their shore types are coarse. Nothing new.
- **The state's bluff map.** It covers only the Whiting and Lubec map sheets; the rest of the bay
  is unmapped.
- **Canada's seafloor camera surveys** (2016 to 2017, 2022 to 2024). They are in deep water off
  Eastport and Deer Island, 100 ft and more.
- **Red tide test results by station.** We found none published. A University of Maine at
  Machias map server that may hold closure history refused the connection.
- **Newer low-tide air photos.** The state's photo catalog shows nothing newer than 2009 for the
  middle of the bay. The 2009 photos were read in the sixth pass. The federal farm photos were
  checked in the eighth: none caught the bay low.
- **The full 3 ft laser survey, for roughness.** Its files are not in this chat's workspace, and
  they are big. The depth map's own chat has them.
- **Red tide by part of the bay.** A 2014 University of Maine thesis ranks the bay's stations, but
  its page is gone.
- **Flat-by-flat clam counts from the Cobscook clam restoration work.** Nothing found online.
- **Canada's clam report for the Quoddy shore (1996).** The file would not open.

### Looked at in the seventh pass and not pulled

- **The depth map's source tiles, for finer roughness.** They have 13 ft cells against the 22 ft
  held. They told rock from flat no better (0.80 against 0.79, where 1 is perfect and 0.5 a coin
  toss), and they hold no survey under 60% of South Bay's points. Not added.
- **NOAA's coastal elevation model (2021).** It was built before the 2022 laser survey that the
  depth map rests on. Not read.
- **Lubec's, Whiting's, and Pembroke and Perry's shellfish plans.** They name no flats.
- **Parts 2 and 3 of the 1949 mussel report.** Part 1 holds the Cobscook table; the rest was not read.

### Looked at in the eighth pass and not pulled

- **The 1950s Passamaquoddy tidal-power studies, for clam counts by flat.** The board's summary
  report gives none for Cobscook, and its full report is out of print.
- **Sentinel-2 days that were not at low tide, or were cloudy.** Only the four used were both.
  The service keeps about 14 months, so earlier winters could not be checked.

## Cautions

- A named flat is one pin for a whole cove, and the ground "near" it is everything within half a
  mile. Four pins are best guesses, and six flats could not be pinned.
- The mussel survey is from 1943. Three of its seven places are pinned by guess and one is not
  pinned.
- Rough bottom means rock is likely. It says nothing of whether urchins are there.
- The satellite's pixels are 33 ft and each point is read over about 100 ft, so a point near the
  high-water line takes in some land. Its readings are before any correction for the air.
- February ice is from one winter, at two low tides.

- The counts next door are from other shores, and old: periwinkles 1975, urchins 1992 to 1994.
  Our arithmetic from them is a guide to scale, not a count of Cobscook.
- Bacteria figures are fecal coliform in the water, not in the shellfish, and not red tide.
  October to December have few samples.
- Homes are the state's address points. A home is not always lived in, and a septic tank is not
  always a leak.
- A way onto the shore is where the state lists a public site. It says nothing of other land.
- The photos are from 2009 and the wetlands map from 2008 to 2011. Weed and beds move; rock
  does not. The by-eye reading is one person's reading of small pictures.
- "Dark or rough" in a photo may be weed, rock, wet mud, a channel or a shellfish bed. Only "pale
  and smooth" is plain: bare flat.
- A seaweed bed on the wetlands map may be rockweed on stones or green weed on mud.
- A stream's path is drawn from a map. How far its fresh water reaches changes with rain and tide.

- The state's 2010 shellfish areas are harvesters' sketches, drawn around whole coves.
- The shore map of the bottom is a 1976 series; mud, sand and weed move.
- A laser depth is good to about 3 ft, and the laser was flown in October 2022.
- Low tide stands about a foot higher in the inner bay than at Eastport, and comes up to 77 minutes
  later.
- The eelgrass maps are from 1997 and 2009.
- Closures change. The state's notices and its hotline (1-800-232-4733) are the word on any day.
- The urchin densities worked out from the state's counts are ours, and low if dives were cut short.
- A sighting is a photograph. It shows where people walk as much as where the animals are.
- Road distances are straight lines from a block's middle, and say nothing of who owns the land.
- The current is the model's nearest point, about a quarter mile apart, on an average tide.
