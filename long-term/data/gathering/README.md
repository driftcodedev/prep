# Gathering research

Started Dec 5, 2026. Findings and data for gathering food by hand on Cobscook Bay. Nothing here is
loaded by the site.

## What this is for

Brett wants to find the best spots to gather three foods on ground he can work on foot.

- **The three:** clams and mussels, periwinkles, and green sea urchins.
- **The ground:** what dries at low tide, and water up to 3 ft deep at low tide. Brett set 3 ft on
  Dec 5, 2026: about waist-deep, with the bottom in view.
- **Left out:** sea scallops, sea cucumbers and whelks. They live deeper. The reasons, and each of the
  three's depths, seasons and how it's gathered, are on the Gathering tab (`GATHER_PAGE` in
  `data/fishing-notes.js`).

## Where things stand

- **Dec 5, 2026:** this folder was made. The netting research (`data/netting/`) was gone through and
  what bears on gathering was copied here.
- **Not done yet, at Brett's word:** looking up where each of the three is most plentiful. Nothing
  about them has been searched for online, and nothing is built on the site from this folder.
- The map has a **Gathering spots** tab, empty, waiting for results.

## What's here

All copied from the netting research by `tools/build_gathering_data.py` (run from `long-term/`). Each
file names the file and key it came from. This README is kept by hand.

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
- `bottom-at-net-spots.csv`: the bottom type, the metres to the nearest mapped clam area, mussel bed
  and scallop ground, eelgrass and the rockweed sector at the netting research's 237 spots in the
  bay. `shoreBand` is new: the band of the nearest shore-depth point within 30 m. 135 of the 237 fall
  on ground that dries or under 0 to 3 ft of water. These are a sample, picked for nets, not a map.
- `layers-to-pull.json`: the six map layers behind those readings. For gathering they are wanted for
  the whole shore; none has been pulled yet.

## Use from the netting folder, not copied

**`data/netting/shore-depth/`** (5 MB) is the base for everything here: the ground that dries and the
water 0 to 3 ft deep at an average low tide, rebuilt on Dec 5, 2026 from NOAA's 2022 laser survey.
Start with its README.

- `blocks.csv`: acres of each band in blocks about 217 m across. Use it for "how much, and where".
- `grid.csv`: a point every 34 m with its depth, band and whether it was measured or guessed.
- `bands/`: shapes for drawing.

| Band at an average low tide | Acres | Which of the three (our reading) |
|---|---|---|
| Dries, 10 ft or more above low tide | 2,026 | Periwinkles, on rock |
| Dries, 6 to 10 ft above | 2,125 | Periwinkles on rock; clams in mud |
| Dries, 3 to 6 ft above | 1,837 | Clams in mud; periwinkles on rock |
| Dries, 0 to 3 ft above | 1,944 | Clams in mud; mussels; periwinkles on rock |
| Water 0 to 3 ft deep | 1,686 | Mussels; urchins on rock, gravel and shell |

- The ground that dries comes to 7,932 acres. At a big spring low, 3.5 ft lower, 9,864 acres are bare.
- About 95% of both was measured by laser; the rest is a guess and is marked.
- The "which of the three" column is our reading of where each lives. It has not been checked on the
  ground, and which heights clams favor here is still to be found.

## What the netting notes already say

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

1. **Closures.** Which flats are closed for red tide or pollution. Nothing in the netting folder.
2. **The bottom, for the whole shore.** The two bottom maps were read at 237 net spots only.
3. **The state's 2010 clam areas and mussel beds as shapes.** Only acres by town are kept.
4. **Urchin survey sites** inside the bay, with depths and counts.
5. **Periwinkle counts** for Cobscook's shores.
6. **Low tides in daylight, all year.** The saved calendar covers nights from April 20 to June 30, 2027.
7. **Which heights on the shore clams and mussels favor here.**

## Cautions

- The state's 2010 shellfish areas are harvesters' sketches, drawn around whole coves.
- The shore map of the bottom is a 1976 series; mud and sand move.
- A laser depth is good to about 3 ft, and the laser was flown in October 2022.
- Low tide stands about a foot higher in the inner bay than at Eastport, and comes up to 77 minutes
  later.
- The eelgrass maps are from 1997 and 2009.
