"""Builds the shore depth data in the netting folder: the ground that dries at low tide and the
water 0 to 3 ft deep at low tide. NOT shown on the map by this script and not for navigation.

Run from long-term/ with the same files as the map's depth layer (see tools/build_depth.py):
    pip install rasterio numpy shapely pyproj scipy
    python3 tools/build_shore_depth.py "/path/BlueTopo_*.tiff" --laser "/path/2022_*_dem.tif"

It calls build_depth.read_merged(), the one place the two surveys are merged, so every cell here is
the cell the map shows: NOAA's 2022 laser survey read at 1 m and averaged onto the map's finest
grid, with NOAA BlueTopo where the laser has no reading. Depths are at an average low tide, below
mean lower low water (MLLW) at Eastport; one offset for the whole bay.

The two bands are the map's own first two: "Dries at low tide" (above MLLW, below mean higher high
water) and "0-3 ft". Here the drying ground is also split by how high it stands above low tide,
and the 0-3 ft water into 1-ft bands, so it joins data/net-depth's 3-10 ft bands.

Writes long-term/data/netting/shore-depth/:
    shore-depth.json        what it is, the datum, areas, how each band was measured, the ground
                            showing at each tide height, areas near each named place, and what
                            changed from the depth map of Nov 28, 2026 (BlueTopo alone)
    bands/dries.geojson     drying ground as polygons: low (0-3 ft above low tide), mid (3-10), high (10+)
    bands/0-1ft.geojson, 1-2ft.geojson, 2-3ft.geojson
    blocks.csv              the bay in blocks about 217 m across: acres of each band in each block.
                            Same rows and columns as spot-data/depth-map-trust.csv
    grid.csv                sampled points, every other point of data/net-depth/grid.csv's lattice
    README.md               columns and cautions
"""
import argparse, csv, glob, json, math, os, sys
import numpy as np
from rasterio.features import shapes, rasterize
from shapely.geometry import shape, mapping
from shapely.ops import transform as shp_transform
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_depth as bd  # noqa: E402  (read_merged, read_sources, clip_area, bay_mask, the datum)

FT = bd.FT
MHW_FT = bd.MHW * FT                 # mean high water above MLLW, feet (18.8)
MHHW_FT = bd.MHHW * FT               # mean higher high water above MLLW, feet (19.3)
SPRING_LOW_DROP_FT = 3.5             # a big spring low runs about this far below MLLW (US Coast Pilot 1)
ZMAX = 15                            # the map's finest zoom: 3.4 m cells on the ground
STRIDE = 10                          # grid.csv keeps every 10th cell each way (data/net-depth keeps every 5th)
MIN_POLY_M2 = 500                    # the polygons leave out patches smaller than this (ground area)
SIMPLIFY_M = 6.0                     # smooth the pixel staircase on the polygons (mercator m)
BLOCK = 64                           # blocks.csv: 64 cells, about 217 m
BLOCK_ROW0, BLOCK_COL0 = 4, 4        # so its row and col are spot-data/depth-map-trust.csv's
COORD_DP = 5
MILE_M = 1609.344
ACRE_M2 = 4046.8564
# Drying ground, by feet above an average low tide. The last class runs to mean higher high water.
HEIGHTS = [(0, 3), (3, 6), (6, 10), (10, 15), (15, None)]
POLY_HEIGHTS = [("low", 0, 3), ("mid", 3, 10), ("high", 10, None)]   # the polygons use three, to stay small
WET = [(0, 1), (1, 2), (2, 3)]       # water at low tide, feet deep
SOURCES = ["laser", "sonar", "blended", "old", "none"]   # build_depth's source numbers 0 to 4
SOURCE_WORDS = {
    "laser": "NOAA's laser survey of October 2022, read at 1 m. Measured.",
    "sonar": "NOAA sonar survey, 2010. Measured.",
    "blended": "A survey as blended into NOAA BlueTopo at 4 m (mostly the same 2022 laser survey). Measured.",
    "old": "Soundings of 1866 to 1890 and NOAA's filling between them. A guess.",
    "none": "Filled in by NOAA with no survey. A guess.",
}

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "data", "netting", "shore-depth")


def height_label(lo, hi):
    return f"{lo}-{hi}" if hi is not None else f"{lo}+"


def round_ll(geom, nd):
    return shp_transform(lambda x, y, z=None: (round(x, nd), round(y, nd)), geom)


def polygons(mask, tfm, to_ll, min_merc, props):
    feats = []
    m8 = mask.astype(np.uint8)
    for geom, val in shapes(m8, mask=mask, transform=tfm):
        if not val:
            continue
        poly = shape(geom)
        if poly.area < min_merc:
            continue
        poly = poly.simplify(SIMPLIFY_M)
        if poly.is_empty:
            continue
        feats.append({"type": "Feature", "properties": props, "geometry": mapping(round_ll(shp_transform(to_ll, poly), COORD_DP))})
    return feats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sources", nargs="+")
    ap.add_argument("--laser", default="")
    args = ap.parse_args()
    paths = sorted({p for s in args.sources for p in glob.glob(s)})
    laser_paths = sorted(glob.glob(args.laser)) if args.laser else []
    if not paths or not laser_paths:
        sys.exit('Usage: build_shore_depth.py "/path/BlueTopo_*.tiff" --laser "/path/2022_*_dem.tif"')

    geo = json.load(open(os.path.join(bd.DATA, "geo.json")))
    bounds_m = bd.clip_area(geo).bounds
    to_m = Transformer.from_crs(4326, 3857, always_xy=True).transform
    to_ll = Transformer.from_crs(3857, 4326, always_xy=True).transform
    _, s_lat = to_ll(bounds_m[0], bounds_m[1])
    _, n_lat = to_ll(bounds_m[2], bounds_m[3])
    lat_mid = (s_lat + n_lat) / 2
    ground_res = bd.res_at(ZMAX) * math.cos(math.radians(lat_mid))
    cell_m2 = ground_res ** 2
    acres = lambda n: round(float(n) * cell_m2 / ACRE_M2, 1)        # noqa: E731
    km2 = lambda n: round(float(n) * cell_m2 / 1e6, 2)              # noqa: E731
    min_merc = MIN_POLY_M2 / math.cos(math.radians(lat_mid)) ** 2

    print(f"{len(paths)} BlueTopo files, {len(laser_paths)} laser files, reading at zoom {ZMAX}…")
    _, tfm, elev, source, inside = bd.read_merged(paths, laser_paths, geo, bounds_m, ZMAX)
    depth_ft = -elev * FT                                  # water depth at low tide; negative = dry ground
    valid = inside & np.isfinite(depth_ft) & (elev < bd.MHHW)   # the map's rule (build_depth.colorize)
    dries = valid & (depth_ft < 0)
    wet03 = valid & (depth_ft >= 0) & (depth_ft < 3)
    keep = dries | wet03
    height_ft = -depth_ft                                  # feet above an average low tide

    # The depth map as it was before Dec 5, 2026: BlueTopo alone.
    _, _, old_elev, _ = bd.read_sources(paths, bounds_m, ZMAX)
    old_elev[~inside] = np.nan
    old_depth = -old_elev * FT

    def kind(depth, elev_m):
        k = np.full(depth.shape, 5, np.uint8)             # 5 no depth
        ok = np.isfinite(depth)
        k[ok & (elev_m >= bd.MHHW)] = 0                   # above the highest tides
        k[ok & (elev_m < bd.MHHW) & (depth < 0)] = 1      # dries
        k[ok & (depth >= 0) & (depth < 3)] = 2            # 0-3 ft
        k[ok & (depth >= 3) & (depth < 10)] = 3           # 3-10 ft
        k[ok & (depth >= 10)] = 4                         # deeper
        return k
    names = ["above the highest tides", "dries", "0-3 ft", "3-10 ft", "deeper than 10 ft", "no depth"]
    now_k, old_k = kind(depth_ft, elev), kind(old_depth, old_elev)
    changes = {}
    for i, label in ((1, "dries"), (2, "0-3"), (3, "3-10")):
        sel = now_k == i
        changes[label] = {"km2": km2(sel.sum()), "onTheOldDepthMapKm2": {names[j]: km2((sel & (old_k == j)).sum()) for j in range(6)}}
        same = (sel & (old_k == i)).sum()
        changes[label]["sameOnBothPct"] = round(100 * float(same) / max(int(sel.sum()), 1), 1)
        print(label, changes[label])
    old_37 = {"oldKm2": km2((old_k == 3).sum()), "newKm2": km2((now_k == 3).sum()),
              "inBothKm2": km2(((old_k == 3) & (now_k == 3)).sum())}

    # ---- distance out from the shore ----
    line = shp_transform(to_m, shape(geo["bay"]).boundary)
    shore_px = rasterize([(mapping(line), 1)], out_shape=elev.shape, transform=tfm, fill=0, all_touched=True, dtype="uint8").astype(bool)
    shore_m = distance_transform_edt(~shore_px) * ground_res
    # ...and from the nearest ground the survey shows above the highest tides.
    upland = np.isfinite(elev) & (elev >= bd.MHHW)
    upland_m = distance_transform_edt(~upland) * ground_res

    os.makedirs(os.path.join(OUT, "bands"), exist_ok=True)
    for old in glob.glob(os.path.join(OUT, "bands", "*.geojson")):
        os.remove(old)

    def height_mask(lo, hi):
        """Drying ground more than lo and up to hi feet above an average low tide."""
        m = dries & (height_ft > lo)
        return m & (height_ft <= hi) if hi is not None else m

    # ---- areas of the bands (every cell) ----
    band_info = []
    for lo, hi in HEIGHTS:
        m = height_mask(lo, hi)
        band_info.append({"band": f"dries {height_label(lo, hi)}", "aboveLowTideFt": [lo, hi if hi is not None else round(MHHW_FT, 1)],
                          "label": f"dries, {height_label(lo, hi)} ft above low tide", "acres": acres(m.sum()), "km2": km2(m.sum())})
        print(f"  dries {height_label(lo, hi):>5} ft above: {acres(m.sum()):8.1f} acres")
    for lo, hi in WET:
        m = wet03 & (depth_ft >= lo) & (depth_ft < hi)
        band_info.append({"band": f"{lo}-{hi}", "loFt": lo, "hiFt": hi, "label": f"{lo}-{hi} ft deep at low tide", "acres": acres(m.sum()), "km2": km2(m.sum())})
        print(f"  {lo}-{hi} ft deep: {acres(m.sum()):8.1f} acres")

    # ---- polygons (patches under MIN_POLY_M2 left out) ----
    poly_info = []
    feats = []
    in_polys = 0.0
    for name, lo, hi in POLY_HEIGHTS:
        m = height_mask(lo, hi)
        f = polygons(m, tfm, to_ll, min_merc, {"band": "dries", "height": name, "aboveLowTideFt": [lo, hi if hi is not None else round(MHHW_FT, 1)]})
        feats += f
        poly_info.append({"file": "bands/dries.geojson", "height": name, "aboveLowTideFt": [lo, hi if hi is not None else round(MHHW_FT, 1)], "acres": acres(m.sum()), "polygons": len(f)})
    with open(os.path.join(OUT, "bands", "dries.geojson"), "w") as fh:
        json.dump({"type": "FeatureCollection", "band": {"name": "dries", "acres": acres(dries.sum())}, "features": feats}, fh, separators=(",", ":"))
    for lo, hi in WET:
        m = wet03 & (depth_ft >= lo) & (depth_ft < hi)
        f = polygons(m, tfm, to_ll, min_merc, {"band": f"{lo}-{hi}", "loFt": lo, "hiFt": hi})
        with open(os.path.join(OUT, "bands", f"{lo}-{hi}ft.geojson"), "w") as fh:
            json.dump({"type": "FeatureCollection", "band": {"loFt": lo, "hiFt": hi, "acres": acres(m.sum())}, "features": f}, fh, separators=(",", ":"))
        poly_info.append({"file": f"bands/{lo}-{hi}ft.geojson", "loFt": lo, "hiFt": hi, "acres": acres(m.sum()), "polygons": len(f)})
    print("  polygons:", [(x.get("height") or f"{x['loFt']}-{x['hiFt']}", x["polygons"]) for x in poly_info])

    # ---- blocks about 217 m across, numbered as spot-data/depth-map-trust.csv numbers them ----
    block_rows = []
    H, W = keep.shape
    classes = [(f"dries{lo}to{hi}Acres" if hi is not None else f"dries{lo}upAcres", height_mask(lo, hi)) for lo, hi in HEIGHTS] + \
              [(f"water{lo}to{hi}Acres", wet03 & (depth_ft >= lo) & (depth_ft < hi)) for lo, hi in WET]
    guess = keep & (source >= 3)
    for br in range(0, H // BLOCK):
        for bc in range(0, W // BLOCK):
            sl = (slice(br * BLOCK, (br + 1) * BLOCK), slice(bc * BLOCK, (bc + 1) * BLOCK))
            n_keep = int(keep[sl].sum())
            if not n_keep:
                continue
            west, north = to_ll(tfm.c + bc * BLOCK * tfm.a, tfm.f + br * BLOCK * tfm.e)
            east, south = to_ll(tfm.c + (bc + 1) * BLOCK * tfm.a, tfm.f + (br + 1) * BLOCK * tfm.e)
            row = {"row": br + BLOCK_ROW0, "col": bc + BLOCK_COL0, "south": round(south, 5), "west": round(west, 5),
                   "north": round(north, 5), "east": round(east, 5), "driesAcres": round(float(dries[sl].sum()) * cell_m2 / ACRE_M2, 2)}
            for key, m in classes:
                row[key] = round(float(m[sl].sum()) * cell_m2 / ACRE_M2, 2)
            row["guessPct"] = round(100 * float(guess[sl].sum()) / n_keep, 1)
            block_rows.append(row)
    with open(os.path.join(OUT, "blocks.csv"), "w", newline="") as fh:
        wr = csv.DictWriter(fh, fieldnames=list(block_rows[0]), lineterminator="\n")
        wr.writeheader()
        wr.writerows(block_rows)
    # The numbering must be the old block table's, so the two join on row and col.
    trust = os.path.join(OUT, "..", "spot-data", "depth-map-trust.csv")
    if os.path.exists(trust):
        old_blocks = {(int(r["row"]), int(r["col"])): r for r in csv.DictReader(open(trust, encoding="utf-8"))}
        shared = [b for b in block_rows if (b["row"], b["col"]) in old_blocks]
        off = [b for b in shared if any(abs(float(old_blocks[(b["row"], b["col"])][k]) - b[k]) > 2e-5 for k in ("south", "west", "north", "east"))]
        assert shared and not off, f"blocks.csv does not line up with depth-map-trust.csv ({len(off)} of {len(shared)} blocks off)"
        print(f"  blocks: {len(block_rows)}, {len(shared)} also in depth-map-trust.csv, all on the same bounds")

    # ---- how each band was measured ----
    def measured(sel):
        n = max(int(sel.sum()), 1)
        return {SOURCES[i] + "Pct": round(100 * float((sel & (source == i)).sum()) / n, 1) for i in range(5)}
    how = {"dries": {"km2": km2(dries.sum()), "acres": acres(dries.sum()), **measured(dries)},
           "0-3": {"km2": km2(wet03.sum()), "acres": acres(wet03.sum()), **measured(wet03)}}
    for lo, hi in HEIGHTS:
        m = height_mask(lo, hi)
        how[f"dries {height_label(lo, hi)}"] = {"acres": acres(m.sum()), **measured(m)}

    # ---- ground showing at each tide height ----
    # Every cell the survey has in the bay below the highest tides, wet or dry: bare when the tide
    # stands below it.
    every = valid
    showing = []
    t = -SPRING_LOW_DROP_FT
    while t <= 19.01:
        showing.append({"tideFt": round(t, 1), "bareAcres": acres((every & (height_ft > t)).sum())})
        t += 0.5

    # ---- near each named place ----
    places = []
    h, w = keep.shape
    for name, la, lo_ in bd.labels(os.path.join(bd.DATA, "places.js")):
        x, y = to_m(lo_, la)
        col, row = (x - tfm.c) / tfm.a, (y - tfm.f) / tfm.e
        r_px = 800 / math.cos(math.radians(la)) / tfm.a
        r0, r1 = int(max(0, row - r_px)), int(min(h, row + r_px + 1))
        c0, c1 = int(max(0, col - r_px)), int(min(w, col + r_px + 1))
        if r0 >= r1 or c0 >= c1:
            continue
        yy, xx = np.mgrid[r0:r1, c0:c1]
        near = (yy - row) ** 2 + (xx - col) ** 2 <= r_px ** 2
        d = near & dries[r0:r1, c0:c1]
        s3 = near & wet03[r0:r1, c0:c1]
        if not (d.any() or s3.any()):
            continue
        hf = height_ft[r0:r1, c0:c1]
        src = source[r0:r1, c0:c1]
        both = d | s3
        places.append({
            "name": name,
            "driesAcres": acres(d.sum()),
            "driesLow0to3Acres": acres((d & (hf <= 3)).sum()),
            "driesMid3to10Acres": acres((d & (hf > 3) & (hf <= 10)).sum()),
            "driesHigh10upAcres": acres((d & (hf > 10)).sum()),
            "water0to3Acres": acres(s3.sum()),
            "guessPct": round(100 * float((both & (src >= 3)).sum()) / max(int(both.sum()), 1), 1),
        })
    places.sort(key=lambda p: p["driesAcres"], reverse=True)

    # ---- the grid ----
    ys, xs = np.where(keep)
    pick = (ys % STRIDE == 0) & (xs % STRIDE == 0)
    ys, xs = ys[pick], xs[pick]
    with open(os.path.join(OUT, "grid.csv"), "w", newline="") as fh:
        wr = csv.writer(fh, lineterminator="\n")
        wr.writerow(["lat", "lon", "springLowFt", "lowTideFt", "highTideFt", "band", "measuredBy", "shoreMi", "toHighWaterFt"])
        for r, c in zip(ys.tolist(), xs.tolist()):
            lon, lat = to_ll(tfm.c + (c + 0.5) * tfm.a, tfm.f + (r + 0.5) * tfm.e)
            d = float(depth_ft[r, c])
            if d < 0:
                hgt = -d
                band = next(f"dries {height_label(lo, hi)}" for lo, hi in HEIGHTS if (hi is None or hgt <= hi))
            else:
                band = f"{int(d)}-{int(d) + 1}"
            # Cut to a tenth of a foot downward, so the number always sits inside its band
            # (-0.04 is -0.1, not a dry spot reading 0.0; 2.96 is 2.9, not 3.0 in the 2-3 band).
            d = math.floor(d * 10 + 1e-9) / 10
            wr.writerow([round(lat, 6), round(lon, 6), round(d - SPRING_LOW_DROP_FT, 1), round(d, 1), round(d + MHW_FT, 1),
                         band, SOURCES[int(source[r, c])], round(float(shore_m[r, c]) / MILE_M, 3), int(round(float(upland_m[r, c]) * FT))])
    rows = int(ys.size)

    w_, s_ = to_ll(bounds_m[0], bounds_m[1])
    e_, n_ = to_ll(bounds_m[2], bounds_m[3])
    meta = {
        "what": "Cobscook Bay's shore at low tide: the ground that dries, and the water 0 to 3 ft deep. The same cells as the map's depth layer. Not for navigation.",
        "source": "NOAA's 2022 laser survey read at 1 m, and NOAA BlueTopo where the laser has no reading.",
        "checked": bd.CHECKED,
        "replaces": "Any dries or 0-3 ft figure read off the depth map before Dec 5, 2026 (BlueTopo alone).",
        "files": {"blueTopo": [os.path.basename(p) for p in paths], "laser": [os.path.basename(p) for p in laser_paths]},
        "datum": {"name": "MLLW", "navd88AboveMllwM": bd.NAVD88_ABOVE_MLLW, "mhwFt": round(MHW_FT, 1), "mhhwFt": round(MHHW_FT, 1),
                  "springLowDropFt": SPRING_LOW_DROP_FT, "station": "Eastport 8410140"},
        "lowTide": "lowTideFt is the water depth at an average low tide (mean lower low water, the chart's zero). Negative means the ground stands that many feet above the water then: it is dry.",
        "cellM": round(ground_res, 1),
        "gridSpacingM": round(STRIDE * ground_res, 1),
        "gridRows": rows,
        "bounds": [[round(s_, 5), round(w_, 5)], [round(n_, 5), round(e_, 5)]],
        "measuredBy": SOURCE_WORDS,
        "bands": band_info,
        "polygons": {"note": f"Patches under {MIN_POLY_M2} m2 are left out of the polygons and their edges are smoothed to about {SIMPLIFY_M:g} m, so take areas from bands, blocks.csv or places, not from the polygons.", "files": poly_info},
        "blocks": {"file": "blocks.csv", "rows": len(block_rows), "note": "Blocks of 64 by 64 cells, about 217 m across. row and col are the ones spot-data/depth-map-trust.csv uses."},
        "howMeasured": how,
        "bareGroundByTide": {"note": "Acres of the bay's bed standing above the water when the tide is at tideFt (feet above mean lower low water). Geometry only: every surveyed cell below mean higher high water, counted bare when it is higher than the tide.", "rows": showing},
        "places": {"note": "Within 0.8 km of each named place on the map. Low, mid and high are feet above an average low tide: 0 to 3, 3 to 10, over 10. guessPct is the share of this ground whose depth is a guess (old soundings or no survey).", "rows": places},
        "changedFromOldDepthMap": {"note": "What the depth map of Nov 28, 2026 (BlueTopo alone) showed on the same cells. km2.", **changes, "threeToTenFt": old_37},
    }
    with open(os.path.join(OUT, "shore-depth.json"), "w") as fh:
        json.dump(meta, fh, indent=1)
    write_readme(meta)
    size = sum(os.path.getsize(os.path.join(dp, fn)) for dp, _, fns in os.walk(OUT) for fn in fns)
    print(f"dries {how['dries']['acres']} acres, 0-3 ft {how['0-3']['acres']} acres, {rows} grid rows, {size / 1e6:.2f} MB in data/netting/shore-depth/")


def write_readme(m):
    how = m["howMeasured"]
    bands = "\n".join(f"- **{b['label']}:** {b['acres']:,} acres" for b in m["bands"])
    ch = m["changedFromOldDepthMap"]
    def moved(label):
        c = ch[label]["onTheOldDepthMapKm2"]
        parts = [f"{v} km² was \"{k}\"" for k, v in c.items() if v >= 0.05 and k != ("dries" if label == "dries" else "0-3 ft")]
        return "; ".join(parts)
    tide = {r["tideFt"]: r["bareAcres"] for r in m["bareGroundByTide"]["rows"]}
    top = "\n".join(f"- {p['name']}: {p['driesAcres']:,} acres dry out ({p['driesLow0to3Acres']:,} low, {p['driesMid3to10Acres']:,} mid, {p['driesHigh10upAcres']:,} high), {p['water0to3Acres']:,} acres 0 to 3 ft"
                    for p in m["places"]["rows"][:10])
    text = f"""# Shore depth: the ground that dries, and water 0 to 3 ft deep

Added Dec 5, 2026. Cobscook Bay's shore at an average low tide, from the same merged surveys as the
map's depth layer, cell for cell. **Use this for anything about the flats or the shallows.** It is
not for navigation.

## Why this is here

Until Dec 5, 2026 the depth map was built from NOAA BlueTopo alone. BlueTopo leaves out the laser
survey's tiles over the south and west of the bay and fills the depths in with no survey there, so
flats were drawn where there is land or water, and water where there are flats. On Dec 5 the map was
rebuilt from NOAA's 2022 laser survey itself, read at 1 m. This folder is that rebuilt data for the
two shore bands. On these cells the old depth map agreed only in part:

- Of the {ch['dries']['km2']} km² that dries, {ch['dries']['sameOnBothPct']}% was also "dries" on the old map; {moved('dries')}.
- Of the {ch['0-3']['km2']} km² that is 0 to 3 ft deep, {ch['0-3']['sameOnBothPct']}% was also 0 to 3 ft on the old map; {moved('0-3')}.

So do not take a dries or 0 to 3 ft figure from anything read off the depth map before Dec 5, 2026.
`../spot-data/README.md` lists which tables those are.

## What's here

- `shore-depth.json`: the datum, the area of each band, how each band was measured, the bare ground
  at each tide height, the areas near each named place, and what changed from the old depth map.
- `blocks.csv`: the bay in blocks about 217 m across ({m['blocks']['rows']:,} blocks with any of this ground).
  Acres of each band in each block, and the share that is a guess. Every cell is counted, so this
  is the table for "how much, and where". `row` and `col` are the same blocks as
  `../spot-data/depth-map-trust.csv`.
- `grid.csv`: one row per sampled spot, about every {m['gridSpacingM']} m on the ground
  ({m['gridRows']:,} rows). The cells themselves are {m['cellM']} m. For looking up a place, not for adding up areas.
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
- `springLowFt`: the same at a big spring low: `lowTideFt` minus {m['datum']['springLowDropFt']} ft.
- `highTideFt`: water over the spot at an average **high** tide: `lowTideFt` plus {m['datum']['mhwFt']} ft.
- `band`: `dries 0-3`, `dries 3-6`, `dries 6-10`, `dries 10-15`, `dries 15+` (feet above low
  tide), or `0-1`, `1-2`, `2-3` (feet of water at low tide).
- `measuredBy`: where the depth came from. `laser`, `sonar` and `blended` are measured. **`old` and
  `none` are guesses**: old soundings of 1866 to 1890, or filled in by NOAA with no survey.
- `shoreMi`: straight-line miles to the bay outline the map draws. The outline is rough.
- `toHighWaterFt`: feet to the nearest ground the survey shows above the highest tides. This is how
  far out from the high-water line the spot is. Where the survey has no land nearby it reads long.

## Area in each band

{bands}

Ground that dries: **{how['dries']['acres']:,} acres** ({how['dries']['km2']} km²). Water 0 to 3 ft: **{how['0-3']['acres']:,} acres** ({how['0-3']['km2']} km²).

## How it was measured

- Ground that dries: {how['dries']['laserPct']}% laser survey at 1 m, {how['dries']['blendedPct']}% the same kind of survey as blended by NOAA, {how['dries']['sonarPct']}% sonar, and {round(how['dries']['oldPct'] + how['dries']['nonePct'], 1)}% a guess.
- Water 0 to 3 ft: {how['0-3']['laserPct']}% laser, {how['0-3']['blendedPct']}% blended, {how['0-3']['sonarPct']}% sonar, {round(how['0-3']['oldPct'] + how['0-3']['nonePct'], 1)}% a guess.
- The laser survey was flown October 8 to 23, 2022. The map calls it good to about 3 ft, NOAA's
  own rating for these depths, and sonar good to about 1 ft. A cell is the average of the 1 m
  laser readings in it.
- The guesses are marked row by row (`measuredBy`), and on the map they are hatched.

## Bare ground by tide

Acres of the bay's bed above the water at each tide height (feet above mean lower low water):
{tide.get(-3.5, 0):,} at -3.5 ft (a big spring low), {tide.get(-2.0, 0):,} at -2 ft, {tide.get(0.0, 0):,} at 0 ft (an average low),
{tide.get(2.0, 0):,} at 2 ft, {tide.get(5.0, 0):,} at 5 ft, {tide.get(10.0, 0):,} at 10 ft, {tide.get(15.0, 0):,} at 15 ft. The full table, every half foot, is
`bareGroundByTide` in `shore-depth.json`. It is geometry only: it says nothing about when the tide
is at each height. For that see `../spot-data/water-and-tide.json` and `../spot-data/tide-dark-2027.csv`.

## The places with the most drying ground

Within 0.8 km of each named place (the whole list is `places` in `shore-depth.json`):

{top}

## Datum and cautions

- Depths are against **mean lower low water (MLLW) at Eastport** (NOAA station {m['datum']['station'].split()[-1]}), one
  offset for the whole bay. MLLW is the average of each day's lower low tide, **not** the lowest
  tide. Mean high water is {m['datum']['mhwFt']} ft above it and mean higher high water {m['datum']['mhhwFt']} ft.
- **Spring lows go below MLLW,** by about {m['datum']['springLowDropFt']} ft on the biggest tides (US Coast Pilot). Ground in
  the 0-1, 1-2 and 2-3 ft bands shows then.
- **Low tide stands higher in the inner bay.** An average low tide is about 0.7 to 1.0 ft above
  this zero at Coffins Point, Birch Islands and Gravelly Point (`../spot-data/water-and-tide.json`).
  That is not applied here, so in the inner bays the lowest foot of drying ground stays wet on an
  average low.
- "Dries" runs from MLLW up to mean higher high water. Ground above that is land and is not here.
- **`data/net-depth/` (3 to 10 ft) has not been rebuilt.** It is still BlueTopo alone, from Nov 28,
  2026. Of the {ch['threeToTenFt']['newKm2']} km² that is 3 to 10 ft deep by the laser survey, the old data has
  {ch['threeToTenFt']['inBothKm2']} km² in the same range, and it shows {ch['threeToTenFt']['oldKm2']} km² in all.
- Built by `tools/build_shore_depth.py` from {len(m['files']['laser'])} laser files and {len(m['files']['blueTopo'])} BlueTopo files (named in
  `shore-depth.json`). The source files are too big for the repo.
"""
    with open(os.path.join(OUT, "README.md"), "w") as fh:
        fh.write(text)


if __name__ == "__main__":
    main()
