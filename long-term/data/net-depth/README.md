# Net-depth data: 3–10 ft at low tide

Detailed depth for Cobscook Bay in the 3–10 ft range, for picking where to set a net. This is **not**
shown on the map and is **not for navigation**. Source checked 2026-11-28.

## What's here

- `net-depth.json` — this dataset's metadata, the area of each 1-ft band, and each band's area within
  0.8 km of every named place on the bay (sorted by how much 3–10 ft water each place has nearby).
- `bands/3-4ft.geojson` … `bands/9-10ft.geojson` — polygons (lon/lat, WGS84) of each 1-ft band.
- `grid.csv` — one row per sampled spot, about every 16.9 m on the ground.

## grid.csv columns

- `lat`, `lon` — WGS84 degrees, the centre of the spot.
- `springLowFt` — estimated depth at a big **spring low** (new/full moon): `lowTideFt` minus
  3.5 ft. At or below 0 means the spot is likely exposed or awash then.
- `lowTideFt` — depth at an average **low** tide (below mean lower low water, the chart datum).
- `highTideFt` — depth at an average **high** tide (lowTideFt + 18.8 ft).
- `shoreMi` — straight-line distance to the nearest shore (the bay outline), in miles.
- `bandFt` — which 1-ft band the spot is in by `lowTideFt` (e.g. `4-5`).

## Datum and caveats

- Depths are below **MLLW** at Eastport (NOAA station Eastport 8410140):
  one offset for the whole bay. MLLW is the 19-year average of each day's lower low tide, **not** the
  lowest tide. The tide here swings about 18.8 ft from low to an average high.
- **Spring lows go below MLLW.** On the biggest new/full-moon tides the water drops about
  3.5 ft below MLLW here (US Coast Pilot), so the `springLowFt` column is the
  rough worst case: a spot reading 3 ft at low tide may be nearly dry on a spring low.
- NOAA rates most shallow BlueTopo cells accurate to about 3-4 ft; about a quarter is rougher. Treat a band as a guide, not a survey.
- Source: NOAA BlueTopo (NOAA multibeam surveys, lidar and older soundings). Built by `tools/build_net_depth.py` from the BlueTopo files
  (BlueTopo_BH54P5HM_20260831.tiff, BlueTopo_BH54Q5HL_20260727.tiff, BlueTopo_BH54Q5HM_20260727.tiff, BlueTopo_BH54Q5HN_20260727.tiff, BlueTopo_BH54R5HL_20260727.tiff, BlueTopo_BH54R5HM_20260727.tiff, BlueTopo_BH54R5HN_20260727.tiff, BlueTopo_BH54S5HL_20260727.tiff, BlueTopo_BH54S5HM_20260727.tiff, BlueTopo_BH54S5HN_20260727.tiff).

## Area in each band

- **3–4 ft:** 509.7 acres
- **4–5 ft:** 461.5 acres
- **5–6 ft:** 425.9 acres
- **6–7 ft:** 409.8 acres
- **7–8 ft:** 387.7 acres
- **8–9 ft:** 378.3 acres
- **9–10 ft:** 364.6 acres

Total 3–10 ft: **2937.5 acres**.
