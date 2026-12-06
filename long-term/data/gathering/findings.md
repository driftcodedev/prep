# Where to gather: findings

Dec 5, 2026. For clams and mussels, periwinkles and green sea urchins on Cobscook Bay, on ground that
dries or is under 3 ft of water at low tide. Nothing here is on the site or the map yet.

**How to read this.** "Acres" are counted from the shore-depth points (one every 34 m, 0.28 acres
each). "A" and "B" are our reading of where each food could be: A is the better guess, B the weaker
one. The rules are in section 8. No one has counted any of the three on this ground; the maps say
what the ground is, not what lives on it.

## 1. The short version

| | Where the maps point | A acres | What was found about numbers |
|---|---|---|---|
| **Clams** | Mud and algal flats inside the clam areas harvesters drew in 2010. Most in Lubec, Pembroke, Perry and Eastport. | 2,778 | Lubec landed 403,088 lb in 2025, fourth in Maine. Counts on four flats in or beside the bay in 2024 were low: 0 to 3.8 clams a square foot, nearly all tiny. |
| **Mussels** | The 2010 mussel beds, in the lowest drying band and the first 3 ft of water. Three quarters is in Lubec, mostly South Bay. | 675 | No survey of the beds. In 2002 mussels were in 60% and 95% of sample squares at two inner-bay points at the low-tide line. |
| **Periwinkles** | Ledge and boulders from the low-tide line to 10 ft above it. All around the bay. | 1,231 | No counts exist for the bay. They were in every sample line at all five places studied in 2002. |
| **Urchins** | Hard bottom under 0 to 3 ft of water. Small and scattered. | 331 | The state's divers count them every spring. The shallowest band holds the most, but counts are down about 90% since 2001-05. |

- **Closed to clams and mussels for pollution:** 375 acres of the shore ground, in eleven places
  (section 5). About 72 acres of the clam A ground is inside them.
- **Red tide:** mussels are closed as a precaution each spring and summer. Clams close only when
  tests find poison. Periwinkles and urchins are not in the notice.
- **Tides:** 2027 has 88 daylight low tides at or below the chart's zero, 43 at a foot or more
  below it and 10 at two feet or more below. The best are early mornings from June to September.
- **Time on the ground:** ground 3 ft above the zero is bare on nearly every low tide, for about
  2.7 hours. Ground at the zero is bare on one tide in four, for about 1.6 hours. The tide comes
  back 3 ft in about 1 hour 40 minutes.
- **One site sampled by height** (Birch Island, 2007 and 2008): periwinkles in nearly every frame on
  the middle and low shore; urchins only from just below low water.
- **Reach:** 89% of the clam A ground is within 2,000 ft of a road. Section 7 has this and more.
- **Salt:** most of the bay is as salty as the open sea, but the heads of the arms go fresh at
  times. Urchin ground there is the weakest.

## 2. What the ground is

From the state's 1976 shore map, read at every shore-depth point (`ground-at-shore-points.csv`,
`ground-summary.json`).

**Ground that dries at an average low tide (7,930 acres):**

| Ground | Acres | Share |
|---|---|---|
| Algal flat (mud under a mat of green weed) | 2,277 | 29% |
| Mud flat | 1,667 | 21% |
| Ledge | 1,684 | 21% |
| Eelgrass flat (below low tide on the 1976 map; the 2022 laser has it drying) | 455 | 6% |
| Channel | 427 | 5% |
| Sand or mixed beaches and bars | 401 | 5% |
| Boulder ramp | 224 | 3% |
| Coarse-grained flat | 199 | 3% |
| Marsh | 144 | 2% |
| Everything else | 452 | 6% |

Soft flats (mud, algal, coarse, veneered ramp) come to 4,168 acres, 53% of the ground that dries.
Ledge and boulders come to 1,908 acres, 24%.

**Water 0 to 3 ft deep at low tide (1,697 acres):** eelgrass flat 506, mud below low tide 318,
channel 295, mud flat 180, ledge 125, algal flat 118, boulders 56, coarse flats 68. So about 250
acres of it is over hard or coarse ground on the shore map.

**By stretch of shore** (the state's rockweed sector names, the only names it gives this shore; all
five bands together): Dennys Bay 1,777 acres, "Bar Harbor" 1,676, The Falls 1,609, Whiting Bay
1,166, South Bay 909, East Bay 630, Pennamaquan 612, Johnson Bay 532, Cobscook Bay State Park 172.
"Bar Harbor" here is the state's name for Eastport's west shore and Perry's south shore, not the
town. "The Falls" is one big sector around Falls Island, in Lubec, Trescott and Pembroke.

## 3. Clams and mussels

### Clams: where

- The state's 2010 map has 51 clam areas in the bay box, 9,145 acres by its own measure. Harvesters
  drew most of them; towns, a state specialist and Marine Patrol drew the rest
  (`raw/shellfish-areas-2010.csv`).
- They are sketches around whole coves. Of the 4,666 acres of drying ground inside them, 2,778 is
  soft flat and 985 is ledge and boulders.
- **Clams A (2,778 acres, 866 blocks):** soft flat that dries, inside a 2010 clam area.
  - By town: Lubec 917, Pembroke 574, Perry 489, Eastport 395, Trescott 206, Edmunds 196.
  - By stretch: "Bar Harbor" 671, The Falls 602, South Bay 408, Dennys Bay 344, East Bay 259,
    Pennamaquan 220, Johnson Bay 110, Whiting Bay 66.
  - By ground: algal flat 1,572, mud flat 1,077, coarse flat 113, veneered ramp 16.
- **Clams B (1,883 acres):** soft flat that dries but outside the 2010 areas, or other soft ground
  inside them. Whiting Bay (382) and Dennys Bay (452) have most of it: big flats nobody drew in 2010.
- The blocks with the most A ground are on Eastport's west shore between Shackford Head and Carlow
  Island (11 to 14 acres a block), on the Pembroke side of Dennys Bay, and in Lubec and Trescott
  south of Falls Island. The first 25 are in `ground-summary.json` (`foods.clams.leadingBlocks`).

### Clams: how many

- **Landings.** Lubec landed 403,088 lb in 2025, fourth in the state, and 356,629 lb a year over
  2021 to 2025. Perry landed 183,619 lb in 2025, Whiting 48,871, Pembroke 27,446 in 2024. Eastport
  shows one year, 38,405 lb. Landings are counted to the town where the clams were dug.
- **A crash and a recovery.** The harvest in Lubec and the other bay towns fell about 85% from 2006
  to 2009; diggers and a clam scientist blamed moon snails. Lubec's landings have since climbed
  back to about 400,000 lb a year.
- **Counts on the flats (2024).** The Downeast Institute's monitoring network sampled these, lower
  on the middle shore:

  | Flat | Spring, clams per sq ft | Fall | New clams settling in 2024, per sq ft |
  |---|---|---|---|
  | Burnt Cove, Edmunds | 1.69 | 0.85 | 2.1 |
  | Williams (Hallowell) Island, Edmunds | 0 | 0.43 | 0.56 |
  | Half Moon Cove (Sipayik's site) | 0.85 | 0.85 | 0.62 |
  | Marion Cove, Trescott (not placed on our map) | 2.97 | 0.42 | 1.28 |
  | Gleason Cove, Perry (Passamaquoddy Bay side) | 3.82 | 1.69 | 24.6 |

  These count clams of every size and nearly all were tiny (averages of 2 to 8 mm). For scale, the
  best Downeast flat in the network's 2020 survey had 28 a square foot. Downeast flats as a whole
  averaged 42 new clams a square foot in 2024; the Cobscook flats had 0.6 to 2.1. No green crabs
  turned up in the boxes at these sites.
- **So:** the landings say Lubec's flats carry a lot of clams; the few counts say the Edmunds and
  Half Moon Cove flats carry few. Nothing found gives counts flat by flat.

### Clams: which height on the shore

- Nothing found measures this in Cobscook. The A ground splits 374 acres at 10 ft or more above low
  tide, 1,018 at 6 to 10 ft, 777 at 3 to 6 ft and 609 at 0 to 3 ft, but that is the flats' shape,
  not where the clams are.
- In southern Maine the dense bands of clams are now high on the shore, because crabs and other
  hunters feed while the tide is in and the low shore is under water longest. Lower down, clams grow
  faster: about half again as fast in one Portland trial. Fenced from predators, 71% to 78% of
  planted clams lived; unfenced, 1% to 3%.
- Cobscook has colder water and, by the 2024 boxes, few green crabs, so clams may still hold lower
  on the shore here. That is our reading and wants checking with a hoe.

### Mussels: where

- The 2010 map has 36 mussel beds in the box, 3,536 acres by the state's measure, 19 of them in
  Lubec. One bed of 1,733 acres takes in most of South Bay.
- The state says mussel beds sit a few feet above and below the low-tide line: winter kills them
  higher up and predators take them lower down. Its best beds run from Casco Bay to Jonesport;
  Cobscook is east of that.
- **Mussels A (675 acres, 346 blocks):** inside a 2010 bed, or on a mapped mussel bar, in the lowest
  drying band or the 0 to 3 ft water. Half dries and half is under water.
  - By town: Lubec 513, Trescott 63, Pembroke 52, Edmunds 28, Perry 16.
  - By stretch: South Bay 313, The Falls 159, Johnson Bay 68, Whiting Bay 61, Pennamaquan 26,
    Dennys Bay 24.
- **Mussels B (220 acres):** the same beds, 3 to 6 ft above low tide.
- The shore map's own "mussel bar" unit is tiny here: 7 acres.

### Mussels: how many

- No survey of Cobscook's mussel beds was found.
- In 2002 a study sampled the low-tide fringe at five places. Mussels were in 95% of the sample
  squares at Wilbur Neck and 60% at Crow Neck, both in the inner bay, and in 23% to 47% at Outer
  Birch Island, Gleason Point and West Quoddy Head. Cobscook's beds are a mix of the blue mussel, a
  northern cousin and their crosses.
- A 2017 study put Maine's wild mussels down 60% since the 1970s. Researchers think the beds may be
  moving below the low-tide line, out of sight, rather than vanishing.

## 4. Periwinkles

- **No counts exist for the bay.** A 2000 article on Cobscook's periwinkles said no one had
  estimated the population. None was found since.
- They are common. The 2002 study found the common periwinkle in every sample line at all five of
  its places, inside the bay and out.
- They are patchy. A marine ecologist who worked the bay for 15 years found them thick at Carrying
  Place Cove on West Quoddy Head and nearly absent from the sea lettuce beds at Reversing Falls.
- **What pickers got** (2000): 40 to 60 lb on a good tide and 100 to 200 lb in a day on the big
  tides. Washington County lands about 90% of Maine's periwinkles.
- **Where on the shore.** From the middle of the shore down into shallow water. A study of nine
  rocky shores in the southern Gulf of Maine found from none to more than 56 a square foot in the
  first 2 ft above low water. There were more where the rock was rough and bare, and fewer under
  Irish moss and green weed. The young settle below the low-tide line and climb as they grow.
- **Periwinkles A (1,231 acres, 1,208 blocks):** ledge (1,057) and boulder ramp (174) from the
  low-tide line to 10 ft above it. It is spread all round the bay: Dennys Bay 277, The Falls 200,
  "Bar Harbor" 158, Whiting Bay 148, South Bay 110, Johnson Bay 96, Pennamaquan 88, East Bay 78.
- **Periwinkles B (822 acres):** ledge and boulders higher (10 to 15 ft) or just under water, and
  gravel beach and coarse flat low on the shore.
- No block stands out: the leading ones hold 4 to 6 acres. Rock is a ribbon along the shore here,
  not a field.

## 5. Urchins

### What the state's divers count

The state has dived its Region 9 (Cobscook Bay and Passamaquoddy Bay) each spring since 2001: 16
sites, each with ten square-metre frames per diver in each of three depth bands, on hard bottom.
Its data app gives the urchins counted (`urchin-survey.json`).

| Years | 0 to 16 ft deep | 16 to 33 ft | 33 to 49 ft | Share in the shallowest band |
|---|---|---|---|---|
| 2001-2005 | 70,118 | 56,695 | 42,279 | 41% |
| 2006-2010 | 49,892 | 32,263 | 20,525 | 49% |
| 2011-2015 | 37,302 | 21,275 | 13,509 | 52% |
| 2016-2020 | 24,571 | 7,506 | 3,568 | 69% |
| 2024 and 2025 | 2,388 | 720 | 204 | 72% |

- The app shows no Region 9 dives for 2021 to 2023.
- By year: 10,157 in 2016, 6,957 in 2017, 6,515 in 2018, 5,236 in 2019, 6,780 in 2020, 1,899 in
  2024 and 1,413 in 2025.
- **Per square foot, shallowest band (our arithmetic, if every frame was laid):** about 4.1 in
  2001-05, 2.9 in 2006-10, 2.2 in 2011-15, 1.4 in 2016-20 and 0.35 in 2024-25. That is a fall of
  about 90%.
- The state's own figures for all depths: 38.7 a square metre in 2001, 25.6 in 2010 and 11.7 in
  2017 (3.6, 2.4 and 1.1 a square foot).
- By weight in 2014: 814 grams a square metre at 0 to 16 ft, 464 at 16 to 33 ft and 275 at 33 to
  49 ft.

So urchins here are densest in the shallowest water the divers work, which is good for wading. But
the divers' "shallow" runs to 16 ft, and nothing found counts urchins in the first 3 ft.

### What else the state says

- Region 9 has had the most urchins by weight of any eastern Maine region, year after year.
- Some of its dive sites turned out soft and muddy with urchins on them anyway.
- It has the least seaweed and the fewest crabs, which the state ties partly to heavy dragging.
- A few "rakers" stand in the shallows and rake urchins at low tide. So wading for them is a known
  way, if a rare one. Eastern Maine's divers worked a median of 6 to 18 ft deep in 2019-20.
- Cobscook's urchins run smaller than those on the Jonesport to Cutler shore.
- Maine's 2025 wildlife plan lists low-tide bedrock and the lower gravel shore among urchin ground.
  A 1994 student count at West Quoddy Head found them in tide pools, more in the low pools.

### Where

- **The dive sites.** The app shows 210 Region 9 dive spots inside the bay box. The state picks them
  on hard bottom, so each is a place it expected rock or gravel. 151 are within 500 ft of ground
  that is under 0 to 3 ft of water at low tide.
- **The five fixed sites**, dived every year, all within about 250 ft of the shore: 44.8621,
  -66.9903 (Lubec, Johnson Bay side by the village); 44.8759, -67.0107 (Johnson Bay, Lubec);
  44.9010, -67.0664 (Lubec, north end of the South Bay stretch); 44.8821, -67.1097 (Lubec, in The
  Falls stretch); 44.9574, -67.0374 (Perry, off Sipayik).
- **Urchins A (331 acres, 545 blocks):** water 0 to 3 ft over ledge (125), channel floor the
  seafloor map calls rock or gravel (74), boulders (56), coarse flats (67). By stretch: Dennys Bay
  56, South Bay 55, "Bar Harbor" 50, The Falls 47, Johnson Bay 45, Pennamaquan 28, Whiting Bay 23.
- **Urchins B (318 acres):** ledge and boulders in the lowest drying band, bare only near low water.
- **Where two sources agree:** 200 blocks have A ground and a dive site within 1,000 ft. Together
  they hold 114 acres of A ground. Most are in Johnson Bay, along Eastport's west shore and at the
  north end of South Bay (`urchin-survey.json`, `urchinGroundNearDiveSites`). 125 of the 210 dive
  spots are within 500 ft of A ground.
- The patches are small. The leading block has 4 acres; most have under 1.

## 6. Closures and tides

### Pollution (clams and mussels only)

The state's 2025 map, with names from its notices (`closures.json`). "Shore acres" is the shore
ground inside each.

| Place | Class | Shore acres |
|---|---|---|
| Dennys River and Hardscrabble River (Pembroke, Dennysville, Edmunds) | Restricted | 114 |
| Pennamaquan River, Pembroke | Prohibited | 113 |
| Johnson Bay and Lubec Narrows, Lubec | Prohibited | 43 |
| Kendall Head, Eastport | Prohibited | 23 |
| Globe Cove, Lubec | Closes after 0.75 inch of rain in a day | 21 |
| Crane Mill Brook, Edmunds | Restricted | 20 |
| Sipayik (Pleasant Point), Perry | Prohibited | 17 |
| Near Shackford Head, Eastport | Prohibited | 11 |
| Pirates Creek in Johnson Bay, Lubec | Closed July 1 to November 30 | 6 |
| Half Moon Cove, Eastport | Restricted | 5 |
| Eastport waterfront | Prohibited | 2 (mostly outside our shore data) |

- Hobart Stream in Edmunds, west of the Route 1 bridge, is closed June 1 to December 31; it lies
  above our shore data.
- Of the shore ground, 8,912 acres are in approved water.
- The state's 35 water-test stations in the bay: three fail the approved standard, one at Pirates
  Creek in Lubec and two in the Dennys River.

### Red tide

- Each spring the state closes Machiasport to Calais, as a precaution, to **mussels**, razor clams,
  surf clams, European oysters and meat-eating snails. In 2025 that ran from April 25 to August 29.
- An exception lets mussels be taken inside lines drawn east from Estes Head in Eastport and from
  West Quoddy Head, under strict testing. That reads as Lubec Channel, Johnson Bay and the bay
  inside; check the state's map.
- **Soft-shell clams** are not in that closure. They close only when tests find poison. In
  September 2016 a different algae poison closed all of Cobscook to clams.
- **Periwinkles and urchins** are not named.

### Low tides in daylight, December 2026 to December 2027

At Eastport, in feet against the chart's zero (`low-tides-daylight.json`).

| Month | Daylight lows at or below 0 ft | At or below -1 ft | Lowest in daylight |
|---|---|---|---|
| Dec 2026 | 3 | 0 | -0.9 ft, Dec 22, 3:08 pm |
| Jan 2027 | 4 | 2 | -1.5 ft, Jan 21, 3:48 pm |
| Feb | 6 | 4 | -2.1 ft, Feb 20, 4:24 pm |
| Mar | 11 | 5 | -1.9 ft, Mar 24, 7:01 am |
| Apr | 12 | 2 | -1.5 ft, Apr 21, 5:55 am |
| May | 10 | 3 | -1.3 ft, May 8, 6:59 am |
| Jun | 8 | 5 | -1.7 ft, Jun 7, 7:33 am |
| Jul | 10 | 6 | -2.2 ft, Jul 6, 7:16 am |
| Aug | 10 | 7 | -2.4 ft, Aug 4, 6:56 am |
| Sep | 9 | 7 | -2.3 ft, Sep 2, 6:33 am |
| Oct | 4 | 2 | -1.4 ft, Oct 28, 4:40 pm |
| Nov | 2 | 0 | -0.8 ft, Nov 26, 3:24 pm |
| Dec | 2 | 0 | -0.2 ft, Dec 12, 3:41 pm |

- The lowest tides of winter fall after dark, around 5 to 6 pm in December and January.
- Each foot below the zero bares about 550 to 590 acres more of the bay's bed.
- Up the bay, low water is up to 77 minutes later and about a foot higher than at Eastport.

## 7. More to go on

Added in two further looks on Dec 5, 2026. Rules and licenses are left out on purpose, at Brett's
word: they could change. Pollution and red tide stay in as health facts.

### One place sampled by height: Birch Island

The NaGISA project sampled Birch Island in Whiting Bay (44.8706, -67.1492) in August 2007 and July
2008: five 1 m frames, and smaller 25 cm frames, at the high, middle and low shore and at 3, 16 and
33 ft deep. The record says how many frames held each species, not how many animals
(`sightings.json`, `raw/birch-island-samples-2007-2008.csv`).

| 1 m frames with it, of five (2007, 2008) | High shore | Middle shore | Low shore | 3 ft deep | 33 ft deep |
|---|---|---|---|---|---|
| Common periwinkle | 1, 1 | 5, 5 | 5, 5 | none | none |
| Mussels | none | 1, 3 | 2, 5 | none | none |
| Green sea urchin | none | none | none | 3, 1 | 5, 1 |

- In the small frames, mussels turned up at every level down to 33 ft, periwinkles down to 3 ft
  deep, and clams from the middle shore down.
- So at this inner-bay point periwinkles fill the middle and low shore, mussels thicken toward the
  low-tide line, and urchins start just below low water and were not found between the tide lines.
- It is one site, sampled twice, nearly 20 years ago.

### Sightings

iNaturalist holds 389 sightings of eleven kinds in and beside the bay, 2007 to 2026 (`sightings.csv`).
A sighting is a photograph: it shows one was there, and where people walk. It is not a count.

| | Sightings | Inside the bay's shore data | Where those fall |
|---|---|---|---|
| Green sea urchin | 65 | 42 | Dennys Bay 13, The Falls 9, Whiting Bay 5, Johnson Bay 5 |
| Common periwinkle | 55 | 17 | Every band from the low-tide line to above 10 ft |
| Mussels | 23 | 11 | All 3 to 10 ft above low tide; none inside a 2010 bed |
| Soft-shell clam | 14 | 8 | Scattered |
| Rockweed | 68 | 29 | Most 6 ft or more above low tide |
| Green crab | 90 | 43 | All round the bay |

- Urchin pins sit on every band, even high ground, so many are likely shells, washed-up animals or
  loosely placed pins. Still, people on foot do meet urchins around the inner bay.
- Mussels are seen higher than the 2010 beds: scattered mussels on middle-shore rock and gravel.
- Green crabs are plainly here, though none turned up in the 2024 clam boxes.
- Also recorded: bladderwrack 29, horse mussel 21, dog whelk 13, moon snail 8, razor clam 3.

### Rockweed by sector

One harvester's 2022 plan gives the rockweed it may cut in 21 of the 36 sectors: 17,980 short tons
in all. Set against the ledge and boulders in each sector (our count), that sorts where the weed is
thick (`rockweed-by-sector.json`).

- **Thickest, in tons to the acre of rock:** East Bay A-20 (56), Johnson Bay A-13 (47), "Bar
  Harbor" A-16 (43), Johnson Bay A-4 (41). A-3 reads 66 but has only 8 acres of rock.
- **Thinnest:** Pennamaquan A-22 (7), Whiting Bay A-34 (9), South Bay A-6 (11).
- **Most weed in all:** East Bay, 4,555 tons in two sectors.
- The other fifteen sectors, among them The Falls and all of Dennys Bay, have no published figures.

### A second map of ledge

NOAA's charts mark rock that covers and uncovers (805 areas), 454 single rocks and 82 notes on the
bottom. Set against the state's shore map on the ground that dries:

- Both maps call 1,023 acres ledge. The shore map alone adds 661; the chart alone adds 1,196, most
  of it what the shore map calls mud or algal flat. The chart draws ledge with a broad brush.
- 698 of the 1,231 acres of periwinkle A ground are rock on both maps. That is the surest of it.
- The points carry a `chartLedge` column and the blocks a count of charted rocks.

### How long you have

From NOAA's predictions for every six minutes of 2027 at Eastport (`tide-windows.json`).

| Ground | Low tides a year that bare it (of 705) | Usual spell | Hours a day, on average |
|---|---|---|---|
| 10 ft above the zero | all | 6.3 hours | 12.2 |
| 6 ft above | all | 4.4 hours | 8.4 |
| 3 ft above | 674 | 2.7 hours | 4.8 |
| 2 ft above | 560 | 2.1 hours | 3.2 |
| 1 ft above | 378 | 1.7 hours | 1.8 |
| At the zero | 174 | 1.6 hours | 0.7 |
| 1 ft below | 79 | 1.2 hours | 0.3 |
| 2 ft below | 20 | 0.7 hours | 0.04 |

- **Wading.** Ground 1 ft below the zero has 3 ft of water or less on 560 tides a year, for about
  2.1 hours. Ground 2 ft below: 378 tides, 1.7 hours. Ground 3 ft below: 174 tides, 1.6 hours.
- **The tide coming back.** From low water it takes about an hour to rise the first foot, 1 hour 40
  minutes for 3 ft and under 2 and a half hours for 6 ft. At mid-tide it rises more than 4 ft an
  hour, and nearly 6 at the fastest.
- The usual low tide stands 0.9 ft above the zero. The lowest of 2027 is 2.6 ft below it and the
  highest low 3.9 ft above.
- **Daylight.** Ground at the zero is bare in daylight about 38 minutes a day in August and 2
  minutes a day in December.

### Getting there

- **Roads.** Share of each food's A ground within 1,000 ft and 2,000 ft of a road: clams 57% and
  89%, periwinkles 40% and 79%, urchins 33% and 71%, mussels 29% and 70%. Each block carries its
  distance to the nearest road and the nearest town or state road.
- **Walking out.** Of the clam A ground, 1,879 acres lie within 300 ft of the high-water line, 862
  between 300 and 1,000 ft and 37 farther out.
- **Houses.** `houses-to-gathering.csv` gives, for each of the 97 houses for sale, the miles to the
  nearest A ground of each food and the acres within 1 and 2 miles. 59 are within a mile of the
  shore. Several Eastport houses have 320 to 350 acres of clam A ground within a mile. 125 Coffins
  Neck Road in Lubec has the most across all four: 337 acres of clam, 145 of mussel, 102 of
  periwinkle and 18 of urchin ground within a mile.

### Currents

The map's current model, read at the point nearest each block. Of the urchin A ground, 154 acres
have a fastest current under half a knot nearby, 114 half to 1 knot, 52 1 to 2 knots and 11 over 2
knots. The fastest, 3 to 3.8 knots on an average tide, are by Reversing Falls: not water to wade.

### How salty and how cold the water is

From the state's shellfish water tests, 2021 to 2026: 1,974 samples at 57 stations along the shore
(`water-salt-and-temperature.json`). Salt is in parts per thousand; the open Gulf of Maine is about
32 to 33.

- **Most of the bay is as salty as the sea,** 32 to 34: Johnson Bay, South Bay, the Pembroke shore,
  East Bay, Sipp Bay, Eastport, and Whiting Bay below its head.
- **The heads of the arms freshen.** The Dennys River station averages 15.5 and is nearly fresh in
  one sample in ten. The top of Dennys Bay averages 22 to 27, Hardscrabble River 27, the Pennamaquan
  River 28 to 29 and the head of Whiting Bay 27 to 30. All of these drop below 25 at times.
- **Why it matters.** Green sea urchins do poorly in freshened water. Canada's fisheries department
  calls them very sensitive to it, and in trials their young died off at a salinity of 24 or less.
  Clams, mussels and periwinkles stand it better.
- **Urchin A ground by its nearest station** (within a mile): 145 acres where the water stays salty,
  70 where it dips, 17 where it goes fresh at times. Another 98 acres have no station within a mile.
  Each block carries its nearest station's figures.
- **Temperature.** 36 to 39 F from January to March, mid 40s in April, 53 F in May, 58 F in June
  and near 60 F from July to September. The samples are taken at the shore, so summer runs warmer
  than the open bay. Urchin roe is best from December to April, when the water is under 45 F.

### Clam counts, a second year

The same five flats in 2023 and 2024, clams per square foot (`ground-summary.json`,
`clamCountsOnFlats`).

| Flat | Spring 2023, 2024 | Fall 2023, 2024 | New clams 2022, 2023, 2024 |
|---|---|---|---|
| Burnt Cove, Edmunds | 0, 1.69 | 0, 0.85 | 4.1, 3.4, 2.1 |
| Williams (Hallowell) Island, Edmunds | 0, 0 | 0, 0.43 | 17.9, 0.3, 0.6 |
| Half Moon Cove | 0, 0.85 | 0.43, 0.85 | not read, 10.8, 0.6 |
| Marion Cove, Trescott | 0, 2.97 | 0.85, 0.42 | 7.0, 11.9, 1.3 |
| Gleason Cove, Perry (Passamaquoddy Bay side) | 7.64, 3.82 | 1.7, 1.69 | not read, 115.9, 24.6 |

- The inner-bay flats were low in both years: under 1 clam a square foot in most counts, and none
  at all in several.
- New clams swing widely from year to year.
- Green crabs in the boxes in 2023: 109 at Gleason Cove, 16 at Marion Cove, 2 at Half Moon Cove.
  None anywhere in 2024.

### Land with no houses on it

Ninety conserved holdings reach the shore: refuge, state wildlife land, parks and land-trust
preserves (`conserved-land.json`). It is shore with no houses, often with a path down.

- **The biggest stretches:** Moosehorn National Wildlife Refuge (Dennys Bay), the Cobscook Shores
  parks (Lubec), the state's Cobscook Bay wildlife land (Whiting Bay and The Falls), Tide Mill Farm
  and Cobscook Bay State Park (Whiting Bay), and the Nature Conservancy's Long Island, Falls Island
  and Hersey Cove.
- **About half of each food's A ground is within 500 ft of conserved land:** clams 50%, mussels
  55%, periwinkles 51%, urchins 44%. Each block carries its distance.
- The state's list also records who may walk on each holding. That is kept but not used in A or B.

### Open water and steepness

Worked out from the depth map already held (`ground-summary.json`, `openWaterAndSteepness`).

- **Open water** is the longest straight run of water from a block at high tide: the longer the
  run, the bigger the waves. Clam A ground is mostly sheltered: 1,801 of its 2,778 acres have under
  a mile of open water. Urchin A ground leans the other way: 249 of 331 acres have over a mile.
- **Steepness** is the usual rise of the ground up to the high-water line. The big clam flats rise
  about 2 ft in 100.

### The leading blocks, with air photos

`leading-blocks.csv` lists the 25 leading blocks for each food with everything gathered about
them: acres, road, conserved land, how far out the ground lies, current, salt, open water,
steepness, sightings, dive sites, and a link to the state's 2009 air photo of each block.

### Closures, further

- **Red tide before now.** In summer 1998 Cobscook's clams were closed for 12 days from June 27.
  Mussels stayed closed, as was usual in summer; the state then allowed them only in winter. In
  one 1998 closure the western bay, South Bay, Straight Bay and Whiting Bay among it, stayed open.
  A study of the state's 1985 to 2005 tests found the worst years were the clearer, drier ones.
- **The towns' own closures.** Lubec closes flats of its own for a season to rest or seed them. Its
  May 2026 map shows Lawrence Factory/Birch Point, South Lubec and The Haul Up.

### Clams landed per acre

Rough arithmetic: the latest landings over the clam A acres in our shore data. Lubec 440 lb an
acre, Perry 376, Pembroke 48. Lubec's and Perry's landings also come from flats outside the bay
data, so their figures run high. Pembroke's low figure fits the few clams counted on inner-bay flats.

## 8. The rules behind A and B

Ours, from the facts above. They are in `ground-summary.json` and in the last four columns of
`ground-at-shore-points.csv`.

| | A | B |
|---|---|---|
| Clams | Dries; mud flat, algal flat, coarse-grained flat or veneered ramp; inside a 2010 clam area | Dries and one of those flats, outside the 2010 areas; or other soft ground inside one |
| Mussels | Inside a 2010 mussel bed or on a mussel bar; lowest drying band or water 0 to 3 ft | The same, 3 to 6 ft above low tide |
| Periwinkles | Ledge or boulders; low-tide line to 10 ft above it | Ledge or boulders 10 to 15 ft up or under 0 to 3 ft of water; gravel beach or coarse flat, low-tide line to 10 ft |
| Urchins | Water 0 to 3 ft over ledge, boulders, gravel or coarse flat; or over rock or gravel on the seafloor map where the shore map shows a channel or nothing | Ledge or boulders in the lowest drying band |

## 9. What does not exist, as far as we found

- Counts of periwinkles anywhere in Cobscook. Birch Island gives frames with periwinkles in them,
  not numbers.
- Counts of urchins in water under 3 ft, or between the tide lines.
- A survey of the mussel beds, or anything newer than the 2010 sketches.
- Clam counts flat by flat. Only four flats in or beside the bay were sampled, in 2024.
- Which height on Cobscook's shore holds the most clams.
- Rockweed figures for fifteen of the 36 sectors.
- A map of the bottom newer than 1976 for the ground between the tide lines.

Where there is nothing, the ground that dries and the 0 to 3 ft water are the map to use, sorted by
what the ground is made of.

## 10. For the Gathering tab (nothing was changed)

- The urchin note there says the bay's urchins have dropped by about half since 2015-19. The
  state's counts say more: 2024 and 2025 averaged 1,656 a year against 7,129 a year for 2016-20,
  about a quarter.

## Sources

**State map layers** (pulled Dec 5, 2026; see `raw/README.md`)
- [Coastal Marine Geologic Environments, 1:24,000](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MGS_Coastal_Marine_Geologic_Environment_24K_Map_Data/FeatureServer/1)
- [Surficial geology of the inner continental shelf](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MGS_Surficial_ICS_Map_Data/FeatureServer/10)
- [Molluscan shellfish, 2010](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MolluscanShellfish/FeatureServer/1)
- [Shellfish area classifications, 2025](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Public_Health_2025_NSSP_Classifications/FeatureServer/81)
- [Water-test scores, 2025](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Public_Health_P90_Scores_2025/FeatureServer/16)
- [Eelgrass](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Eelgrass/FeatureServer), [rockweed sectors](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Cobscook_Rockweed_Sectors/FeatureServer/10), [marine worms](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Marine_Worms/FeatureServer/0), [coastal towns](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Maine_Coastal_Zone_Water_Towns/FeatureServer/0)

**Clams and mussels**
- [2025 soft-shell clam landings report (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/2026-03/Soft%20Clam%20Landings%20Report.pdf)
- [2024 shellfish recruitment monitoring network results (Downeast Institute)](https://downeastinstitute.org/wp-content/uploads/2022/09/crmn-technical-report2024_final6.27.25.pdf)
- [2020 clam survey results, news release (Downeast Institute)](https://downeastinstitute.org/?p=4187)
- [Tidal height, predators and clam growth and survival (Beal, 2015)](https://repository.library.noaa.gov/view/noaa/37970/noaa_37970_DS1.pdf)
- [Moon snails and the Cobscook clam harvest (Bangor Daily News, 2010)](https://www.bangordailynews.com/2010/06/23/news/moon-snail-onslaught-devastates-maine-clam-flats/)
- [The blue mussel in Maine (Maine DMR)](https://www.maine.gov/dmr/fisheries/commercial/fisheries-by-species/mussels-blue)
- [Tracking Maine's wild mussel beds (Portland Press Herald, by way of Yahoo News)](https://www.yahoo.com/news/tracking-maines-wild-mussel-beds-080500568.html)
- [Late 20th-century intertidal faunal changes in Cobscook Bay (Trott, 2004)](https://eaglehill.us/NENAonline/articles/NENA-sp-2/26-Trott.shtml)
- [Shellfish and snail identification and recreational limits (Maine DMR)](https://www.maine.gov/dmr/shellfish-sanitation-management/shellfishidentification.html)

**Closures**
- [Growing Area ET notice](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/closures/ET.pdf), [Growing Area EU notice](https://www1.maine.gov/dmr/sites/maine.gov.dmr/files/closures/EU.pdf)
- [Area 64-B biotoxin notice](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/closures/64-B.pdf), [2016 ASP closure](https://issc.org/sites/default/files/uploads/closures/09-28-16_maine.pdf)
- [Biotoxins in Maine (Maine DMR)](https://www.maine.gov/dmr/fisheries/shellfish/programs/biotoxins-in-maine), [closure notices and hotline](https://www.maine.gov/dmr/fisheries/shellfish/closures)

**Periwinkles**
- ["Wrinkles", Cobscook Soundings (Quoddy Tides, October 2000)](https://cobscook.org/periwinkle)
- [Factors in the patchy abundance of the common periwinkle (Carlson and others, 2006)](https://www.shoalsmarinelaboratory.org/sites/default/files/media/2026-02/Carlson%20et%20al.%202006_SML133.pdf)
- [Periwinkles and whelks (Maine Sea Grant)](https://seagrant.umaine.edu/?p=827)
- [Maine DMR rules, Chapter 13](https://www1.maine.gov/dmr/sites/maine.gov.dmr/files/docs/13.pdf)

**Urchins**
- [Maine BEACON survey data explorer (Maine DMR)](https://mainedmr.shinyapps.io/UrchinDiveShiny/)
- [Monitoring and assessment of Maine's sea urchin resource, 2014-2020 (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/2020ij.pdf)
- [2025 spring dive survey report (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/2025%20MEDMR%20Spring%20Dive%20Survey%20Report.pdf)
- [Monitoring Maine's sea urchin resource, 2015 data report (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/datareport2015.pdf)
- [Sea urchin monitoring, 2005-2009 (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/2009ij.pdf)
- [Green sea urchin, 2025 wildlife action plan (Maine IFW)](https://www.maine.gov/ifw/wildlife/reports/pdfs/SGCN_Reports/SGCN/Green%20Sea%20Urchin__Strongylocentrotus%20droebachiensis.pdf)
- [Urchins in tide pools at West Quoddy Head, a 1994 student count](https://www.oocities.org/dumb95/urchins.htm)

**Tides**
- [NOAA tide predictions, Eastport 8410140](https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=8410140)

**Added in the second look**
- [iNaturalist observations](https://www.inaturalist.org/observations?nelat=44.99&nelng=-66.94&swlat=44.78&swlng=-67.25)
- [NaGISA Project, by way of OBIS](https://obis.org/dataset/0c59dc30-cc2d-4d32-b1c0-3bd9c2b9d1b3)
- [Acadian Seaplants 2022 Cobscook Bay harvest plan (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/Acadian%20Seaplants%202022%20Cobscook%20Bay%20Harvest%20Plan.pdf)
- [2024 Cobscook Bay sector allocation (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/2024%20Sector%20Allocations.pdf)
- [NOAA ENC Direct, harbour charts](https://encdirect.noaa.gov/arcgis/rest/services/encdirect/enc_harbour/MapServer)
- [Maine E911 roads](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_E911_Roads_Feature/FeatureServer/0)
- [Bangor Daily News on red tide, July 11, 1998 (kept by Woods Hole)](https://www.whoi.edu/science/B/redtide/notedevents/Northeast/Maine987-11.html) and [June 1998](https://www.whoi.edu/science/B/redtide/notedevents/Northeast/Maine986-30.html)
- [Environmental factors linked to shellfish toxicity in Cobscook Bay](https://core.ac.uk/works/63092058)
- [Lubec conservation closure map (Maine DMR)](https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/Lubec%20CC%20Map.pdf)
- [Maine DMR shellfish water quality data](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/DMRPublicHealth_Shellfish_Water_Quality_Data_view/FeatureServer/0)
- [Green sea urchin, coastal zone species profile (Fisheries and Oceans Canada)](https://waves-vagues.dfo-mpo.gc.ca/library-bibliotheque/41070513.pdf)
- [Salinity and the survival of sea star and sea urchin larvae](https://www.journals.uchicago.edu/doi/reader/10.2307/25470674)
- [2020-23 clam monitoring results (Downeast Institute, kept by the Town of Brunswick)](https://www.brunswickme.gov/DocumentCenter/View/9806)
- [Maine Conserved Lands](https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_Conserved_Lands_All/FeatureServer/0)
- [Coastal air photos, Down East coast, 2009 (State of Maine)](https://gis.maine.gov/image/rest/services/Coastal/orthoCoastalDownEastCoast2009/ImageServer)
