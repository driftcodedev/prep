# Shore depth: the ground that dries, and water 0 to 3 ft deep

Added Dec 5, 2026. Cobscook Bay's shore at an average low tide, from the same merged surveys as the
map's depth layer, cell for cell. **Use this for anything about the flats or the shallows.** It is
not for navigation.

## Why this is here

Until Dec 5, 2026 the depth map was built from NOAA BlueTopo alone. BlueTopo leaves out the laser
survey's tiles over the south and west of the bay and fills the depths in with no survey there, so
flats were drawn where there is land or water, and water where there are flats. On Dec 5 the map was
rebuilt from NOAA's 2022 laser survey itself, read at 1 m. This folder is that rebuilt data for the
two shore bands. On these cells the old depth map agreed only in part:

- Of the 32.1 km² that dries, 92.3% was also "dries" on the old map; 1.89 km² was "above the highest tides"; 0.24 km² was "0-3 ft"; 0.33 km² was "3-10 ft".
- Of the 6.82 km² that is 0 to 3 ft deep, 81.4% was also 0 to 3 ft on the old map; 0.98 km² was "dries"; 0.27 km² was "3-10 ft".

So do not take a dries or 0 to 3 ft figure from anything read off the depth map before Dec 5, 2026.
`../spot-data/README.md` lists which tables those are.

## What's here

- `shore-depth.json`: the datum, the area of each band, how each band was measured, the bare ground
  at each tide height, the areas near each named place, and what changed from the old depth map.
- `blocks.csv`: the bay in blocks about 217 m across (2,154 blocks with any of this ground).
  Acres of each band in each block, and the share that is a guess. Every cell is counted, so this
  is the table for "how much, and where". `row` and `col` are the same blocks as
  `../spot-data/depth-map-trust.csv`.
- `grid.csv`: one row per sampled spot, about every 33.8 m on the ground
  (33,973 rows). The cells themselves are 3.4 m. For looking up a place, not for adding up areas.
- `bands/dries.geojson`: polygons (lon/lat, WGS84) of the ground that dries, in three heights above
  an average low tide: `low` (0 to 3 ft), `mid` (3 to 10 ft) and `high` (10 ft up to the highest
  tides). Each feature has `height` and `aboveLowTideFt`.
- `bands/0-1ft.geojson`, `bands/1-2ft.geojson`, `bands/2-3ft.geojson`: the water 0 to 3 ft deep at
  low tide, in 1-ft bands. They join `data/net-depth/bands/` (3 to 10 ft), but see the caution below.

The polygons are for drawing. Patches under 500 m² are left out of them and their edges are
smoothed, so take areas from `blocks.csv` or `shore-depth.json`.

## blocks.csv columns

- `row`, `col`, `south`, `west`, `north`, `east`: the block, and its edges in WGS84 degrees.
- `driesAcres`: all the ground in the block that dries at an average low tide.
- `dries0to3Acres`, `dries3to6Acres`, `dries6to10Acres`, `dries10to15Acres`, `dries15upAcres`: the
  same ground by feet above an average low tide. They add up to `driesAcres`.
- `water0to1Acres`, `water1to2Acres`, `water2to3Acres`: water that deep at an average low tide.
- `guessPct`: the share of all of that whose depth is a guess (old soundings or no survey).

## grid.csv columns

- `lat`, `lon`: WGS84 degrees, the centre of the spot.
- `lowTideFt`: water depth at an average **low** tide. **Negative means dry ground** standing that
  many feet above the water. -4.0 is ground 4 ft above low tide; 2.0 is 2 ft of water.
- `springLowFt`: the same at a big spring low: `lowTideFt` minus 3.5 ft.
- `highTideFt`: water over the spot at an average **high** tide: `lowTideFt` plus 18.8 ft.
- `band`: `dries 0-3`, `dries 3-6`, `dries 6-10`, `dries 10-15`, `dries 15+` (feet above low
  tide), or `0-1`, `1-2`, `2-3` (feet of water at low tide).
- `measuredBy`: where the depth came from. `laser`, `sonar` and `blended` are measured. **`old` and
  `none` are guesses**: old soundings of 1866 to 1890, or filled in by NOAA with no survey.
- `shoreMi`: straight-line miles to the bay outline the map draws. The outline is rough.
- `toHighWaterFt`: feet to the nearest ground the survey shows above the highest tides. This is how
  far out from the high-water line the spot is. Where the survey has no land nearby it reads long.

## Area in each band

- **dries, 0-3 ft above low tide:** 1,944.0 acres
- **dries, 3-6 ft above low tide:** 1,836.8 acres
- **dries, 6-10 ft above low tide:** 2,124.7 acres
- **dries, 10-15 ft above low tide:** 1,277.1 acres
- **dries, 15+ ft above low tide:** 749.3 acres
- **0-1 ft deep at low tide:** 582.6 acres
- **1-2 ft deep at low tide:** 558.2 acres
- **2-3 ft deep at low tide:** 544.9 acres

Ground that dries: **7,931.9 acres** (32.1 km²). Water 0 to 3 ft: **1,685.7 acres** (6.82 km²).

## How it was measured

- Ground that dries: 94.7% laser survey at 1 m, 1.7% the same kind of survey as blended by NOAA, 0.0% sonar, and 3.7% a guess.
- Water 0 to 3 ft: 95.0% laser, 1.5% blended, 0.3% sonar, 3.2% a guess.
- The laser survey was flown October 8 to 23, 2022. The map calls it good to about 3 ft, NOAA's
  own rating for these depths, and sonar good to about 1 ft. A cell is the average of the 1 m
  laser readings in it.
- The guesses are marked row by row (`measuredBy`), and on the map they are hatched.

## Bare ground by tide

Acres of the bay's bed above the water at each tide height (feet above mean lower low water):
9,864.0 at -3.5 ft (a big spring low), 9,072.7 at -2 ft, 7,931.9 at 0 ft (an average low),
6,618.8 at 2 ft, 4,770.6 at 5 ft, 2,026.4 at 10 ft, 749.3 at 15 ft. The full table, every half foot, is
`bareGroundByTide` in `shore-depth.json`. It is geometry only: it says nothing about when the tide
is at each height. For that see `../spot-data/water-and-tide.json` and `../spot-data/tide-dark-2027.csv`.

## The places with the most drying ground

Within 0.8 km of each named place (the whole list is `places` in `shore-depth.json`):

- Straight Bay: 212.7 acres dry out (70.2 low, 91.7 mid, 50.9 high), 75.9 acres 0 to 3 ft
- Dennys Bay: 101.3 acres dry out (37.2 low, 46.6 mid, 17.5 high), 32.4 acres 0 to 3 ft
- Whiting Bay: 86.3 acres dry out (20.8 low, 41.2 mid, 24.2 high), 50.6 acres 0 to 3 ft
- East Bay: 56.1 acres dry out (14.3 low, 25.1 mid, 16.8 high), 26.6 acres 0 to 3 ft
- South Bay: 35.8 acres dry out (10.1 low, 14.6 mid, 11.1 high), 18.9 acres 0 to 3 ft
- Cobscook Bay: 26.4 acres dry out (4.0 low, 11.5 mid, 10.9 high), 5.0 acres 0 to 3 ft
- Pennamaquan River: 15.6 acres dry out (5.3 low, 6.6 mid, 3.7 high), 11.9 acres 0 to 3 ft
- Johnson Bay: 13.6 acres dry out (4.6 low, 6.1 mid, 3.0 high), 5.1 acres 0 to 3 ft

## Datum and cautions

- Depths are against **mean lower low water (MLLW) at Eastport** (NOAA station 8410140), one
  offset for the whole bay. MLLW is the average of each day's lower low tide, **not** the lowest
  tide. Mean high water is 18.8 ft above it and mean higher high water 19.3 ft.
- **Spring lows go below MLLW,** by about 3.5 ft on the biggest tides (US Coast Pilot). Ground in
  the 0-1, 1-2 and 2-3 ft bands shows then.
- **Low tide stands higher in the inner bay.** An average low tide is about 0.7 to 1.0 ft above
  this zero at Coffins Point, Birch Islands and Gravelly Point (`../spot-data/water-and-tide.json`).
  That is not applied here, so in the inner bays the lowest foot of drying ground stays wet on an
  average low.
- "Dries" runs from MLLW up to mean higher high water. Ground above that is land and is not here.
- **`data/net-depth/` (3 to 10 ft) has not been rebuilt.** It is still BlueTopo alone, from Nov 28,
  2026. Of the 11.05 km² that is 3 to 10 ft deep by the laser survey, the old data has
  10.2 km² in the same range, and it shows 11.89 km² in all.
- Built by `tools/build_shore_depth.py` from 20 laser files and 10 BlueTopo files (named in
  `shore-depth.json`). The source files are too big for the repo.
