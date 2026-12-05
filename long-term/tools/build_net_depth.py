"""Builds a detailed 3-10 ft depth dataset for picking net spots. NOT shown on the map.

Run from long-term/ when the source files change (same files the map's depth layer uses):
    pip install rasterio numpy shapely pyproj scipy
    python3 tools/build_net_depth.py "/path/to/BlueTopo_*.tiff" --laser "/path/to/2022_*_dem.tif"

It reuses tools/build_depth.py for the source reading and the datum, so the depths match the map
exactly: depth below mean lower low water (MLLW) at Eastport, at low tide, one offset for the whole
bay. Only cells 3-10 ft deep at low tide are kept, split into 1-ft bands (3-4 … 9-10).

--laser: NOAA's 2022 laser survey files. Since Dec 5, 2026 the map's depth layer lays that survey
over BlueTopo (build_depth.read_merged); give --laser here to build this folder the same way.
Without it the build is BlueTopo alone, as the folder was on Nov 28, 2026, and the README says so.
THE FOLDER IN THE REPO HAS NOT BEEN REBUILT WITH --laser YET (see data/net-depth/README.md).

Writes long-term/data/net-depth/:
    net-depth.json              metadata, the area of each 1-ft band, and each band's area near every
                                named place on the bay
    bands/<lo>-<hi>ft.geojson   polygons (lon/lat) of each 1-ft band from 3-4 ft to 9-10 ft
    grid.csv                    sampled points: lat, lon, low tide ft, high tide ft, shore mi, band ft
    README.md                   what the columns mean and the caveats
"""
import argparse, csv, glob, json, math, os, sys
import numpy as np
import rasterio
from rasterio.features import shapes, rasterize
from shapely.geometry import shape, mapping
from shapely.ops import transform as shp_transform
from pyproj import Transformer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_depth as bd  # noqa: E402  (reuse read_sources, clip_area, bay_mask, the datum)

FT = bd.FT
MHW_FT = bd.MHW * FT                 # mean high water above MLLW, in feet (~18.8)
SPRING_LOW_DROP_FT = 3.5             # a big spring (new/full-moon) low runs this far below MLLW here
                                     # (US Coast Pilot 1, Quoddy area: "3 or 4 feet below the average")
LO_FT, HI_FT = 3.0, 10.0             # the depth range we keep, feet below MLLW at low tide
EDGES = [3, 4, 5, 6, 7, 8, 9, 10]    # 1-ft band edges -> bands 3-4, 4-5, … 9-10
ZMAX = 15                            # finest zoom; ~3.4 m mercator pixels for 4 m source cells
GRID_SPACING_M = 18                  # sample the CSV about this far apart on the ground
MIN_POLY_M2 = 300                    # drop band patches smaller than this (ground area; ~17 m across)
SIMPLIFY_M = 4.0                     # smooth the pixel staircase on the band polygons (mercator m)
COORD_DP = 5                         # polygon coordinate decimals (~1 m); the grid keeps 6
MILE_M = 1609.344
ACRE_M2 = 4046.8564

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "data", "net-depth")


def band_label(lo):
    return f"{lo}-{lo + 1}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sources", nargs="+")
    ap.add_argument("--laser", default="")
    args = ap.parse_args()
    paths = sorted({p for s in args.sources for p in glob.glob(s)})
    laser_paths = sorted(glob.glob(args.laser)) if args.laser else []
    if not paths:
        sys.exit('Usage: build_net_depth.py "/path/to/BlueTopo_*.tiff" --laser "/path/to/2022_*_dem.tif"')

    geo = json.load(open(os.path.join(bd.DATA, "geo.json")))
    bounds_m = bd.clip_area(geo).bounds
    to_m = Transformer.from_crs(4326, 3857, always_xy=True).transform
    to_ll = Transformer.from_crs(3857, 4326, always_xy=True).transform

    print(f"{len(paths)} source files, reading at zoom {ZMAX}…")
    if laser_paths:                                          # as the map's depth layer is built
        _, tfm, elev, _, inside = bd.read_merged(paths, laser_paths, geo, bounds_m, ZMAX)
    else:                                                    # BlueTopo alone
        _, tfm, elev, _ = bd.read_sources(paths, bounds_m, ZMAX)   # metres above MLLW, NaN where no data
        inside = bd.bay_mask(geo, tfm, elev.shape)
        elev[~inside] = np.nan

    lat_mid = (bounds_m_to_ll(bounds_m, to_ll))
    ground_res = bd.res_at(ZMAX) * math.cos(math.radians(lat_mid))
    cell_area = ground_res ** 2

    depth_ft = -elev * FT
    sel = np.isfinite(depth_ft) & (depth_ft >= LO_FT) & (depth_ft <= HI_FT)
    # Band number 3..9 for each kept cell (10.0 ft falls in the 9-10 band).
    bi = np.clip(np.floor(np.where(sel, depth_ft, 0)).astype(int), EDGES[0], EDGES[-2])

    # Distance to the nearest shore (the bay outline), for every pixel.
    from scipy.ndimage import distance_transform_edt
    line = shp_transform(to_m, shape(geo["bay"]).boundary)
    shore_px = rasterize([(mapping(line), 1)], out_shape=elev.shape, transform=tfm,
                         fill=0, all_touched=True, dtype="uint8").astype(bool)
    shore_m = distance_transform_edt(~shore_px) * ground_res

    os.makedirs(os.path.join(OUT, "bands"), exist_ok=True)
    for old in glob.glob(os.path.join(OUT, "bands", "*.geojson")):
        os.remove(old)

    # ---- per-band polygons and areas ----
    band_info = []
    min_merc = MIN_POLY_M2 / math.cos(math.radians(lat_mid)) ** 2
    for lo in EDGES[:-1]:
        mask = (sel & (bi == lo)).astype(np.uint8)
        feats = []
        for geom, val in shapes(mask, mask=mask.astype(bool), transform=tfm):
            if not val:
                continue
            poly = shape(geom)
            if poly.area < min_merc:
                continue
            poly = poly.simplify(SIMPLIFY_M)
            if poly.is_empty:
                continue
            feats.append({"type": "Feature", "properties": {"loFt": lo, "hiFt": lo + 1},
                          "geometry": mapping(round_ll(shp_transform(to_ll, poly), COORD_DP))})
        acres = round(float((mask.sum()) * cell_area / ACRE_M2), 1)
        path = os.path.join(OUT, "bands", f"{band_label(lo)}ft.geojson")
        with open(path, "w") as f:
            json.dump({"type": "FeatureCollection",
                       "band": {"loFt": lo, "hiFt": lo + 1, "acres": acres},
                       "features": feats}, f, separators=(",", ":"))
        band_info.append({"loFt": lo, "hiFt": lo + 1, "acres": acres, "polygons": len(feats)})
        print(f"  {band_label(lo)} ft: {acres:6.1f} acres, {len(feats)} polygons")

    # ---- per-place area in each band (within 0.8 km, like the map's table) ----
    places = place_stats(bd.labels(os.path.join(bd.DATA, "places.js")), sel, bi, tfm, cell_area, lat_mid)

    # ---- sampled CSV of every kept cell on a coarser grid ----
    stride = max(1, round(GRID_SPACING_M / ground_res))
    rows = write_grid(sel, bi, depth_ft, shore_m, tfm, to_ll, stride)

    # ---- metadata + README ----
    total_acres = round(sum(b["acres"] for b in band_info), 1)
    w, s = to_ll(bounds_m[0], bounds_m[1])
    e, n = to_ll(bounds_m[2], bounds_m[3])
    meta = {
        "what": "Cobscook Bay depth 3-10 ft at low tide, in 1-ft bands, for choosing net spots. Not shown on the map; not for navigation.",
        "source": ("NOAA's 2022 laser survey read at 1 m, and NOAA BlueTopo where the laser has no reading." if laser_paths
                   else "NOAA BlueTopo (NOAA multibeam surveys, lidar and older soundings)."),
        "laserFiles": len(laser_paths),
        "checked": bd.CHECKED,
        "files": [os.path.basename(p) for p in paths],
        "datum": {"name": "MLLW", "navd88AboveMllwM": bd.NAVD88_ABOVE_MLLW,
                  "mhwFt": round(MHW_FT, 1), "mhhwFt": round(bd.MHHW * FT, 1), "station": "Eastport 8410140"},
        "lowTide": "lowTideFt is depth below mean lower low water (the chart datum) - the 19-year average of each day's lower low tide, NOT the lowest tide.",
        "springLow": f"springLowFt subtracts {SPRING_LOW_DROP_FT} ft for a big spring (new/full-moon) low; a value at or below 0 means the spot is likely exposed or awash then. US Coast Pilot gives spring lows 3-4 ft below average for this area.",
        "springLowDropFt": SPRING_LOW_DROP_FT,
        "highTide": f"highTideFt adds about {MHW_FT:.1f} ft (mean high water) for the depth at an average high tide.",
        "depthRangeFt": [LO_FT, HI_FT],
        "bandEdgesFt": EDGES,
        "sourceCellM": round(bd.res_at(ZMAX) * math.cos(math.radians(lat_mid)), 1),
        "gridSpacingM": round(stride * ground_res, 1),
        "bounds": [[round(s, 5), round(w, 5)], [round(n, 5), round(e, 5)]],
        "accuracyNote": ("NOAA rates the laser survey good to about 3 ft, so a 1-ft band is a guide, not a survey." if laser_paths
                         else "NOAA rates most shallow BlueTopo cells accurate to about 3-4 ft; about a quarter is rougher. Treat a band as a guide, not a survey."),
        "totalAcres3to10": total_acres,
        "gridRows": rows,
        "bands": band_info,
        "places": places,
    }
    with open(os.path.join(OUT, "net-depth.json"), "w") as f:
        json.dump(meta, f, separators=(",", ":"), indent=0)
    write_readme(meta)

    size = sum(os.path.getsize(os.path.join(dp, fn)) for dp, _, fns in os.walk(OUT) for fn in fns)
    print(f"total {total_acres} acres in 3-10 ft, {rows} grid rows, {size / 1e6:.2f} MB in data/net-depth/")


def bounds_m_to_ll(bounds_m, to_ll):
    _, s = to_ll(bounds_m[0], bounds_m[1])
    _, n = to_ll(bounds_m[2], bounds_m[3])
    return (s + n) / 2


def round_ll(geom, nd):
    return shp_transform(lambda x, y, z=None: (round(x, nd), round(y, nd)), geom)


def place_stats(places, sel, bi, tfm, cell_area, lat_mid, km=0.8):
    h, w = sel.shape
    to_m = Transformer.from_crs(4326, 3857, always_xy=True).transform
    out = []
    for name, la, lo in places:
        x, y = to_m(lo, la)
        col = (x - tfm.c) / tfm.a
        row = (y - tfm.f) / tfm.e
        r_px = km * 1000 / math.cos(math.radians(la)) / tfm.a
        r0, r1 = int(max(0, row - r_px)), int(min(h, row + r_px + 1))
        c0, c1 = int(max(0, col - r_px)), int(min(w, col + r_px + 1))
        if r0 >= r1 or c0 >= c1:
            continue
        yy, xx = np.mgrid[r0:r1, c0:c1]
        near = ((yy - row) ** 2 + (xx - col) ** 2 <= r_px ** 2) & sel[r0:r1, c0:c1]
        if not near.any():
            continue
        bands = {}
        for edge in EDGES[:-1]:
            n_cells = int((near & (bi[r0:r1, c0:c1] == edge)).sum())
            if n_cells:
                bands[band_label(edge)] = round(n_cells * cell_area / ACRE_M2, 2)
        total = round(int(near.sum()) * cell_area / ACRE_M2, 2)
        out.append({"name": name, "acres3to10": total, "bandsAcres": bands})
    out.sort(key=lambda p: p["acres3to10"], reverse=True)
    return out


def write_grid(sel, bi, depth_ft, shore_m, tfm, to_ll, stride):
    ys, xs = np.where(sel)
    keep = ((ys % stride == 0) & (xs % stride == 0))
    ys, xs = ys[keep], xs[keep]
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "grid.csv"), "w", newline="") as f:
        wr = csv.writer(f, lineterminator="\n")
        wr.writerow(["lat", "lon", "springLowFt", "lowTideFt", "highTideFt", "shoreMi", "bandFt"])
        for r, c in zip(ys.tolist(), xs.tolist()):
            mx = tfm.c + (c + 0.5) * tfm.a
            my = tfm.f + (r + 0.5) * tfm.e
            lon, lat = to_ll(mx, my)
            d = float(depth_ft[r, c])
            wr.writerow([round(lat, 6), round(lon, 6), round(d - SPRING_LOW_DROP_FT, 1), round(d, 1),
                         round(d + MHW_FT, 1), round(float(shore_m[r, c]) / MILE_M, 3), band_label(int(bi[r, c]))])
    return int(ys.size)


OLD_NOTE = """
**Caution: this is BlueTopo alone.** BlueTopo leaves out the laser survey over the south and west
of the bay, and since Dec 5, 2026 the map's depth layer is built from the laser survey itself. Build
this folder with `--laser` to match it. For the ground that dries and the water 0 to 3 ft deep, use
`data/netting/shore-depth/`.
"""


def write_readme(meta):
    b = "\n".join(f"- **{x['loFt']}–{x['hiFt']} ft:** {x['acres']} acres" for x in meta["bands"])
    text = f"""# Net-depth data: 3–10 ft at low tide

Detailed depth for Cobscook Bay in the 3–10 ft range, for picking where to set a net. This is **not**
shown on the map and is **not for navigation**. Source checked {meta['checked']}.
{"" if meta.get("laserFiles") else OLD_NOTE}
## What's here

- `net-depth.json` — this dataset's metadata, the area of each 1-ft band, and each band's area within
  0.8 km of every named place on the bay (sorted by how much 3–10 ft water each place has nearby).
- `bands/3-4ft.geojson` … `bands/9-10ft.geojson` — polygons (lon/lat, WGS84) of each 1-ft band.
- `grid.csv` — one row per sampled spot, about every {meta['gridSpacingM']} m on the ground.

## grid.csv columns

- `lat`, `lon` — WGS84 degrees, the centre of the spot.
- `springLowFt` — estimated depth at a big **spring low** (new/full moon): `lowTideFt` minus
  {meta['springLowDropFt']} ft. At or below 0 means the spot is likely exposed or awash then.
- `lowTideFt` — depth at an average **low** tide (below mean lower low water, the chart datum).
- `highTideFt` — depth at an average **high** tide (lowTideFt + {meta['datum']['mhwFt']} ft).
- `shoreMi` — straight-line distance to the nearest shore (the bay outline), in miles.
- `bandFt` — which 1-ft band the spot is in by `lowTideFt` (e.g. `4-5`).

## Datum and caveats

- Depths are below **{meta['datum']['name']}** at Eastport (NOAA station {meta['datum']['station']}):
  one offset for the whole bay. MLLW is the 19-year average of each day's lower low tide, **not** the
  lowest tide. The tide here swings about {meta['datum']['mhwFt']} ft from low to an average high.
- **Spring lows go below MLLW.** On the biggest new/full-moon tides the water drops about
  {meta['springLowDropFt']} ft below MLLW here (US Coast Pilot), so the `springLowFt` column is the
  rough worst case: a spot reading 3 ft at low tide may be nearly dry on a spring low.
- {meta['accuracyNote']}
- Source: {meta['source']} Built by `tools/build_net_depth.py` from the BlueTopo files
  ({', '.join(meta['files'])}){f" and {meta['laserFiles']} laser survey files" if meta.get("laserFiles") else ""}.

## Area in each band

{b}

Total 3–10 ft: **{meta['totalAcres3to10']} acres**.
"""
    with open(os.path.join(OUT, "README.md"), "w") as f:
        f.write(text)


if __name__ == "__main__":
    main()
