# Raw pulls for the gathering research

Pulled on Dec 5, 2026, in a browser, because the build machine cannot reach these servers. The files
here are the record: `tools/build_gathering_ground.py` reads them and cannot fetch them again.
Nothing here is loaded by the site.

## state-layers-at-shore-points.csv

One row for each of the 33,973 points in `data/netting/shore-depth/grid.csv`, in the same order,
saying which shape of each state map layer the point falls in. The layers were fetched for the bay
box (44.80679 to 44.96911 N, 67.2243 to 66.98437 W) from
`https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/`.

| Column | Layer | Shapes in the box |
|---|---|---|
| `shoreUnit` | MGS_Coastal_Marine_Geologic_Environment_24K_Map_Data, layer 1 (`UNIT`) | 5,254 |
| `seafloor` | MGS_Surficial_ICS_Map_Data, layer 10 (`POLYTYPE`) | 294 |
| `clam2010`, `mussel2010`, `scallop2010`, `razorClam2010` | MolluscanShellfish, layer 1 (`SPECIES`) | 51 clam, 36 mussel, 95 scallop, 1 razor clam |
| `pollutionArea` | MaineDMR_Public_Health_2025_NSSP_Classifications, layer 81 (area, section, class) | 16 |
| `eelgrass2010`, `eelgrass1997` | MaineDMR_Eelgrass, layers 2 and 3 (`COVER`, 1 to 4) | 54 and 554 |
| `rockweedSector` | MaineDMR_Cobscook_Rockweed_Sectors, layer 10 | 37 |
| `wormFlat` | Marine_Worms, layer 0 (2005) | 20 |
| `town` | MaineDMR_Maine_Coastal_Zone_Water_Towns, layer 0 | 10 |
| `chartLedge` | NOAA ENC Direct, harbour charts, layer 200 (rock that covers and uncovers) | 805 |

- A 1 in a shellfish column means the point is inside one of that kind's 2010 areas.
- `pollutionArea` reads growing area, section, class: `ET P1 P` is area ET, section P1, prohibited.
  A is approved, CA conditionally approved, R restricted, P prohibited.
- The key to `shoreUnit` and `seafloor` is `../bottom-key.json`.
- Where shapes overlap, the smallest one wins.
- Checked: twelve counts by band matched the browser's own tallies, and the transfer was checked by
  checksum.

## The smaller files

- `shellfish-areas-2010.csv`: the 51 clam areas, 36 mussel beds and 1 razor clam area in the box,
  with town, acres, who drew each and its bounding box. Same layer as above.
- `pollution-areas-2025.csv`: the 16 pollution areas, with class, acres, date in force and
  bounding box from the layer. The names come from the state's notices for growing areas ET (April
  9, 2025) and EU (June 10, 2026), matched by place.
- `water-quality-stations-2025.csv`: the state's 35 water-test stations in the box
  (MaineDMR_Public_Health_P90_Scores_2025, layer 16).
- `urchin-dive-survey-sites.csv`: every Region 9 dive site the state's data app shows for 2001 to
  2025: 252 spots from 360 site-years. Read off the app's map (https://mainedmr.shinyapps.io/UrchinDiveShiny/).
- `urchin-dive-survey-region9-counts.csv`: urchins counted in Region 9, by five-year span and depth
  band, and by year for 2016 to 2025. Read off the same app's region map. The app shows no Region 9
  dives for 2021 to 2023.
- `daylight-low-tides-eastport.csv` and `daylight-lows-below-minus-1ft.csv`: from NOAA's high and
  low predictions for Eastport (station 8410140), December 2026 to December 2027. A low is "in
  daylight" when the sun is above the horizon at that minute; the sun arithmetic is ours.

## Added in the third pass

- `inaturalist-sightings.csv`: 389 sightings of eleven kinds from iNaturalist's API, box 44.78 to
  44.99 N, 67.25 to 66.94 W, open coordinates only. Rounded to four decimals. No observers' names.
- `birch-island-samples-2007-2008.csv`: the NaGISA project's records at Birch Island, read from
  OBIS (api.obis.org): the number of sample frames in which each of four species was recorded, by
  year, level and frame size. Levels and frame sizes come from each record's field number.
- `rockweed-harvestable-by-sector-2022.csv`: the table in Acadian Seaplants' 2022 Cobscook Bay
  harvest plan, as a search engine showed it (the file itself would not load). The six subtotals and
  the grand total of 17,980 tons add up. Sector A-6 to A-8 are South Bay on the state's map; the
  plan lists them under Johnson Bay.
- `roads-and-chart-rocks-by-block.csv`: for each shore-depth block, the distance from its middle to
  the nearest road and the nearest town or state road (Maine_E911_Roads_Feature, layer 0; 938 road
  lines in the box; rounded to 100 ft and capped at 9,900), and the charted rocks inside it (ENC
  Direct layer 34; capped at 9).
- `noaa-chart-bottom-notes.csv`: the 82 bottom notes on the harbour charts (ENC Direct layer 71).
- `tide-windows-eastport-2027.json`: worked out in the browser from NOAA's 6-minute predictions for
  2027 (87,600 readings).

## Added in the fourth pass

- `water-salt-by-station-2021-2026.csv` and `water-temperature-by-month-2021-2026.csv`: summed in
  the browser from the 1,974 samples in the bay box in the state's shellfish water quality table
  (DMRPublicHealth_Shellfish_Water_Quality_Data_view, table 0). Temperatures were turned from
  Celsius to Fahrenheit; months are in Eastern Standard Time.
- `conserved-land-on-the-shore.csv`: from Maine_Conserved_Lands_All, layer 0: 370 parcels near the
  bay, 254 of them within 330 ft of a shore-depth point, grouped into 90 holdings by project,
  holder and access. The 45 that touch the most shore are kept by name. Six names
  that were a family's name had it taken out, as private people are not named here.
- `conserved-land-by-block.csv`: each block's distance to the nearest conserved parcel, and to the
  nearest the list marks "Allowed" (rounded to 100 ft, capped at 9,900).
- `clam-counts-by-flat-2022-2024.csv`: typed from the Downeast Institute's 2024 report and its
  2020-23 report. The 2020-23 appendix tables would not read, so only 2023 and the 2022 young are in.

## Added in the fifth pass

- `next-door-counts-new-brunswick.csv` and `urchin-biomass-next-door-1992-1994.csv`: typed from
  three reports of Canada's fisheries department: the periwinkle stock status report (1998), a
  report on the Fundy periwinkle fishery of about 1930, and the southwest New Brunswick urchin
  stock status report (2000). Figures are as given, in metric.
- `water-bacteria-by-station-2021-2026.csv`, `water-bacteria-by-month-2021-2026.csv` and
  `water-bacteria-rain-and-dry-2021-2026.csv`: summed in the browser from the same 1,974 samples
  as the salt files (the CFU_100mL and Adversity fields). The usual level is the geometric mean,
  with 1.9 standing for "under 2"; p90 is 10 to the power of (mean of logs + 1.28 x their spread).
  A sample counts as after rain when Adversity has P (rain that day or in the day before).
  Checked against a checksum taken in the browser.
- `sewage-plants.csv`: places and zone acres from the state's layer of treatment plant dilution
  zones (four in the bay box); flows, treatment and closed acres from the state's two sanitary
  surveys and the EPA permits. Which zone is which plant is our matching, by place.
- `pollution-sources-named-by-the-state.csv`: typed from the state's sanitary survey of Growing
  Area ET (Lubec to Perry). The file is named 2021; its text is a 2015 draft.
- `public-shore-access-sites-2026.csv`: the 38 sites in the bay box from the state's April 2026
  coastal public access layer, with what the list says is at each. Notes are in our words; staff
  notes naming people were left out.
- `wildlife-area-access-points.csv`: the 8 points in the bay box from the wildlife department's
  layer.
- `soft-clam-landings-by-town-2007-2025.csv`: from the state's landings by port (2007 to 2021,
  pulled March 2022) and its 2026 report (2021 to 2025). Where the two give 2021, the later is kept.
- `periwinkle-landings-maine-1950-2025.csv`: the state's historical table, whole pounds and value.
- `air-and-water-temperature-eastport-2023-2025.csv`: worked out in the browser from NOAA's hourly
  readings at Eastport (station 8410140), three years, local standard time.
- `museum-records-gbif.csv`: from GBIF, the four foods in the bay box, leaving out iNaturalist,
  the NaGISA samples and two Canadian camera surveys. 172 records in 117 rows; like records are
  joined and counted. Three place notes cut short by the pull were filled in from the full
  records. Checked against a checksum taken in the browser.
- The overboard discharge layer was counted, not kept: 696 in Maine, none in the bay box.

## Added in the sixth pass

- `air-photo-2009-at-shore-points.csv`: one row for each shore point, in the same order: the
  state's 2009 low-tide air photo (Coastal/orthoCoastalDownEastCoast2009, natural colour) read as
  the 17 by 17 dots round the point at about 6.5 ft a dot, 1,413 tiles in all. `red`, `green` and
  `blue` are averages; `texture` is how much the brightness varies; `darkPct` and `whitePct` are
  the shares of dots darker than 95 and brighter than 185 of 255. Checked against a checksum taken
  in the browser. The service's fourth band is a copy of the blue, not infrared.
- `photo-look-at-leading-blocks.csv`: the 24 leading blocks for each food, each looked at by eye
  as one 720 ft square of the same photo, with a word for what it shows. Rank 25 was not looked at.
- `wetlands-map-at-shore-points.csv`: the National Wetlands Inventory code of the smallest shape
  each shore point falls in, from 1,115 estuarine and marine shapes in the bay box. Checked
  against a checksum. The inventory's source layer gives 2008 to 2011 photos for this stretch.
- `stream-lines-nhdplus.csv`: 826 lines from NHDPlus High Resolution (network flowlines) in and
  round the bay box: land streams draining 0.05 square mile or more, and the paths the map draws
  through tidal water or ponds up to 25 square miles. `flowsInto` is the kind of the next line
  downstream. Checked against a checksum.
- `old-lead-mines.csv`: two sites typed from a mine index and the state's access list.
- Roughness is worked out in the build from the depth map's own grid; nothing was pulled for it.

## Added in the seventh pass

- `clam-flats-the-towns-name.csv`: twenty flats typed from Eastport's 2023 shellfish plan, the
  state's letters approving the flats the township (May 2022) and Pembroke (June 2019) shut, the
  Pembroke and Perry closure map, and Lubec's closure map. `tags` are ours: main digging ground,
  thick with seed, easy to reach, rested by the town, dug on set days, named by the town. `lat`
  and `lon` are the place's name on the federal names list (USGS, read Dec 6, 2026) or a road on
  OpenStreetMap; `placedBy` says which, and "loose" marks a best guess. Private people's names
  in the letters are left out.
- `mussel-beds-1943-survey.csv`: the seven places in the Eastport and Lubec section of table 1 of
  "The mussel resources of the North Atlantic region, part 1" (Commercial Fisheries Review,
  September 1949), read off the page, with the text's word on each. The table gives no acres or
  bushels for any of them. Pinned the same way; Jim Island is placed from the report's own map.
- Rough bottom for urchins is worked out in the build from columns already here; nothing was
  pulled for it.

## Added in the eighth pass

- `sentinel2-2026-at-shore-points.csv`: one row for each shore point, in the same order: green,
  red, near-infrared and short-wave infrared from Sentinel-2 Level-1C (bands 3, 4, 8 and 11) on
  four days at low tide: Nov 1 and Dec 1, 2026 (scenes 20261101T153039 and 20261201T153041,
  tile 19TFK) and Feb 9 and Feb 24, 2026 (20260209T153039 and 20260224T153036). Each value is
  the average of the 3 by 3 pixels round the point (pixels 33 ft), as reflectance times 10,000
  with the satellite's offset of 1,000 taken off. Pulled through Esri's Sentinel-2 image service,
  one raster at a time; checked against a checksum taken in the browser.

## Not kept

- Fish farm leases: already in `../places.json`.
- Five small licensed sites (three kelp sites near Sipayik, two oyster and clam tray sites
  northeast of Cat Island, Pembroke). Their holders are private people and are not recorded.
- The scallop tow notes in the 2010 shellfish layer.
