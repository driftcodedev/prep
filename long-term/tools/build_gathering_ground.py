"""Gathering research: what the ground is at every shore point, and where the three foods could be.

Run from long-term/:  python3 tools/build_gathering_ground.py

Reads
  data/netting/shore-depth/grid.csv and blocks.csv   the ground that dries and the water 0 to 3 ft deep
  data/gathering/raw/*.csv                           what was pulled from the state's maps and survey on
                                                      Dec 5, 2026 (see raw/README.md; they cannot be
                                                      pulled again from here, so they are the record)
Writes, in data/gathering/
  ground-at-shore-points.csv   one row per shore point (about every 34 m): band, ground, shellfish areas,
                               water class, town, and which of the three it could suit
  ground-by-block.csv          the same, added up in the shore-depth blocks (about 217 m across)
  ground-summary.json          bay-wide totals, the rules used, and the leading blocks for each food
  closures.json                the pollution areas with their names, and the red tide notice
  urchin-survey.json           the state's dive survey: sites, counts by depth, and our density arithmetic
  low-tides-daylight.json      low tides in daylight at Eastport, December 2026 to December 2027
  tide-windows.json            how long each height is bare, or wadeable, and how fast the tide comes back
  sightings.csv, sightings.json  iNaturalist sightings set against the ground, and one sampled site
  rockweed-by-sector.json      harvestable rockweed by sector, per acre of rock
  houses-to-gathering.csv      each house for sale: how near, and how much, A ground of each food
  water-salt-and-temperature.json, conserved-land.json, leading-blocks.csv     the fourth pass
  water-bacteria.json, sewage-and-homes.json, shore-access.json, counts-next-door.json, landings-history.json,
  air-and-water-temperature.json, museum-records.csv                           the fifth pass
  photo-check.json, streams.json, wetlands-map.json                            the sixth pass

Nothing here is loaded by the site. The "could suit" columns are our reading of where each food
lives, set against old maps. They have not been checked on the ground.
"""
import csv
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_bay_lines as BL            # the depth map's bed heights, for open water
from build_spot_photos import photo_url  # the state's 2009 air photo of a box round a point

HERE = os.path.dirname(os.path.abspath(__file__))
SHORE = os.path.join(HERE, "..", "data", "netting", "shore-depth")
OUT = os.path.join(HERE, "..", "data", "gathering")
RAW = os.path.join(OUT, "raw")
DATA = os.path.join(HERE, "..", "data")
PULLED = "2026-12-05"

# One shore-depth point stands for one cell of the grid: 0.000305 degrees of latitude by 0.000429 of
# longitude. At 44.89 N that is 33.9 m by 33.8 m, 1,147 sq m, 0.2834 acres (ourArithmetic).
ACRES_PER_POINT = 0.2834

UNIT_NAME = {
    "M": "ledge", "Br": "boulder ramp", "B4": "boulder beach", "B3": "gravel beach",
    "B1": "sand beach", "B2": "mixed sand and gravel beach", "B5": "low-energy beach", "Bs": "spit",
    "Bw": "washover fan", "Ms": "swash bar", "Mb": "fan delta", "Mf": "flood-tidal delta",
    "Mp": "point or lateral bar", "F": "mud flat", "F5": "algal flat", "F6": "veneered ramp",
    "F1": "coarse-grained flat", "F3": "mussel bar", "Fe": "eelgrass flat", "Fm": "mud flat below low tide",
    "Fc": "coarse-grained flat below low tide", "C1": "tidal channel over 4 knots",
    "C2": "tidal channel 2 to 4 knots", "C3": "tidal channel under 2 knots", "C4": "estuarine channel",
    "C5": "estuarine flood channel", "C7": "inlet channel", "Cb": "abandoned tidal channel",
    "Mc": "river channel between the tide lines", "M1": "high salt marsh", "M2": "low salt marsh",
    "M4": "salt pannes and ponds", "Sm": "fresh-brackish marsh", "Sw": "fresh-brackish water",
    "Sd": "dunes", "Sz": "man-made land", "": "not mapped",
}
GROUP = {}
for units, group in [
    (["M"], "ledge"), (["Br", "B4"], "boulders"), (["B3"], "gravel beach"),
    (["B1", "B2", "B5", "Bs", "Bw", "Ms", "Mb", "Mf", "Mp"], "sand or mixed beach and bars"),
    (["F"], "mud flat"), (["F5"], "algal flat"), (["F6"], "veneered ramp"), (["F1"], "coarse flat"),
    (["F3"], "mussel bar"), (["Fe"], "eelgrass flat"), (["Fm"], "mud below low tide"),
    (["Fc"], "coarse flat below low tide"),
    (["C1", "C2", "C3", "C4", "C5", "C7", "Cb", "Mc"], "channel"),
    (["M1", "M2", "M4", "Sm", "Sw"], "marsh"), (["Sd", "Sz", ""], "other or not mapped"),
]:
    for u in units:
        GROUP[u] = group
GROUPS = ["ledge", "boulders", "gravel beach", "sand or mixed beach and bars", "mud flat", "algal flat",
          "veneered ramp", "coarse flat", "mussel bar", "eelgrass flat", "mud below low tide",
          "coarse flat below low tide", "channel", "marsh", "other or not mapped"]

BANDS = ["dries 15+", "dries 10-15", "dries 6-10", "dries 3-6", "dries 0-3", "0-1", "1-2", "2-3"]
BAND5 = {"dries 15+": "dries 10 ft or more", "dries 10-15": "dries 10 ft or more", "dries 6-10": "dries 6 to 10 ft",
         "dries 3-6": "dries 3 to 6 ft", "dries 0-3": "dries 0 to 3 ft", "0-1": "water 0 to 3 ft",
         "1-2": "water 0 to 3 ft", "2-3": "water 0 to 3 ft"}
BAND5_ORDER = ["dries 10 ft or more", "dries 6 to 10 ft", "dries 3 to 6 ft", "dries 0 to 3 ft", "water 0 to 3 ft"]

# The rockweed sectors carry the only names the state gives to stretches of this shore.
SECTOR_AREA = {}
for nums, area in [((1, 2, 3, 4, 5, 13), "Johnson Bay"), (range(6, 13), "South Bay"), (range(14, 20), "Bar Harbor"),
                   ((20, 21), "East Bay"), ((22, 23), "Pennamaquan"), ((24,), "The Falls"),
                   (range(25, 31), "Dennys Bay"), (range(31, 37), "Whiting Bay")]:
    for n in nums:
        SECTOR_AREA[f"A-{n}"] = area
SECTOR_AREA["Park"] = "Cobscook Bay State Park"

CLASS_WORD = {"A": "approved", "CA": "conditionally approved", "R": "restricted", "P": "prohibited"}

SOFT_FLAT = {"mud flat", "algal flat", "coarse flat", "veneered ramp"}
OTHER_SOFT = {"sand or mixed beach and bars", "gravel beach", "eelgrass flat", "mud below low tide",
              "coarse flat below low tide", "mussel bar"}
HARD = {"ledge", "boulders"}
COARSE = {"gravel beach", "coarse flat"}
HARD_SEAFLOOR = {"R", "Rr", "Gg", "Gs"}
LOW = {"dries 0-3", "0-1", "1-2", "2-3"}
WATER = {"0-1", "1-2", "2-3"}

RULES = {
    "note": "Our reading of where each food lives, set against the state's maps. Not checked on the ground. A is the better guess, B the weaker one. The facts behind the rules are in findings.md.",
    "clams": {
        "A": "Ground that dries, mapped as mud flat, algal flat, coarse-grained flat or veneered ramp, inside a clam area harvesters and towns drew in 2010.",
        "B": "Ground that dries and is one of those four flats but outside the 2010 clam areas; or inside a 2010 clam area on a beach, bar, eelgrass flat or other soft ground.",
    },
    "mussels": {
        "A": "Inside a 2010 mussel bed, or mapped as a mussel bar, in the lowest drying band (0 to 3 ft above low tide) or the water 0 to 3 ft deep.",
        "B": "Inside a 2010 mussel bed, or mapped as a mussel bar, 3 to 6 ft above low tide.",
    },
    "periwinkles": {
        "A": "Ledge or boulders that dry, from the low-tide line to 10 ft above it.",
        "B": "Ledge or boulders 10 to 15 ft above low tide or under 0 to 3 ft of water; or gravel beach and coarse-grained flat from the low-tide line to 10 ft above it.",
    },
    "urchins": {
        "A": "Water 0 to 3 ft deep over ledge, boulders, gravel or a coarse flat on the shore map; or over rock or gravel on the seafloor map where the shore map shows a channel or nothing.",
        "B": "Ledge or boulders in the lowest drying band (0 to 3 ft above low tide), bare only near low water.",
    },
}


def rows(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write_json(name, data):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")


def write_csv(name, head, body):
    for row in body:  # plain values only, so a simple split on commas reads these files
        assert not any("," in str(v) or '"' in str(v) for v in row), row
    with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(head)
        w.writerows(body)


def acres(n):
    return round(n * ACRES_PER_POINT, 1)


def fits(band, group, seafloor, clam, mussel):
    """Which of the three a point could suit: '' or 'A' or 'B' for clams, mussels, periwinkles, urchins."""
    dries = band.startswith("dries")
    c = m = p = u = ""
    if dries and group in SOFT_FLAT:
        c = "A" if clam else "B"
    elif dries and clam and group in OTHER_SOFT:
        c = "B"
    if mussel or group == "mussel bar":
        if band in LOW:
            m = "A"
        elif band == "dries 3-6":
            m = "B"
    if group in HARD:
        if band in ("dries 0-3", "dries 3-6", "dries 6-10"):
            p = "A"
        elif band == "dries 10-15" or band in WATER:
            p = "B"
    elif group in COARSE and band in ("dries 0-3", "dries 3-6", "dries 6-10"):
        p = "B"
    if band in WATER:
        if group in HARD or group in COARSE or group == "coarse flat below low tide":
            u = "A"
        elif seafloor in HARD_SEAFLOOR and group in ("channel", "other or not mapped"):
            u = "A"
    elif band == "dries 0-3" and group in HARD:
        u = "B"
    return c, m, p, u


def haversine_ft(lat1, lon1, lat2, lon2):
    r = 6371000.0
    a = math.radians(lat2 - lat1)
    b = math.radians(lon2 - lon1)
    h = math.sin(a / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(b / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h)) * 3.28084


def main():
    grid = rows(os.path.join(SHORE, "grid.csv"))
    blocks = rows(os.path.join(SHORE, "blocks.csv"))
    tags = rows(os.path.join(RAW, "state-layers-at-shore-points.csv"))
    assert len(grid) == len(tags) == 33973, (len(grid), len(tags))

    # ---------- closures ----------
    poll = rows(os.path.join(RAW, "pollution-areas-2025.csv"))
    poll_by_key = {f"{r['area']} {r['section']}": r for r in poll}

    # ---------- the sixth pass, per point: how each point looks in the 2009 low-tide air photo, and how rough it is ----------
    bed = BL.load_grid()
    photo = rows(os.path.join(RAW, "air-photo-2009-at-shore-points.csv"))
    assert len(photo) == len(grid)

    def photo_look(q):
        r, b = int(q["red"]), int(q["blue"])
        bright, tex, dark = (r + int(q["green"]) + b) / 3, float(q["texture"]), int(q["darkPct"])
        if r - b < 6 and tex < 5 and bright < 105:
            return "under water"
        if dark >= 40 or tex >= 10:
            return "dark or rough"
        if bright >= 108 and tex < 9 and dark < 25:
            return "pale and smooth"
        return "in between"

    # ---------- the eighth pass, per point: the shore at low tide in 2026, and ice in February 2026 (Sentinel-2) ----------
    sat = rows(os.path.join(RAW, "sentinel2-2026-at-shore-points.csv"))
    assert len(sat) == len(grid)
    SAT_WET, SAT_DRY, WEED_NDVI, BARE_NDVI = 200, 250, 0.40, 0.30

    def look_2026(s):
        # two low tides, Nov 1 and Dec 1, 2026; under water only if under on both, bare only if bare on both
        sw = (int(s["nov01Swir"]), int(s["dec01Swir"]))
        if max(sw) < SAT_WET:
            return "under water"
        if min(sw) <= SAT_DRY:
            return "in between"
        g = (int(s["nov01Green"]) + int(s["dec01Green"])) / 2
        r = (int(s["nov01Red"]) + int(s["dec01Red"])) / 2
        nir = (int(s["nov01Nir"]) + int(s["dec01Nir"])) / 2
        green_ness, bright = (nir - r) / (nir + r), (g + r) / 2
        if green_ness >= WEED_NDVI:
            return "seaweed"
        if green_ness < BARE_NDVI and bright >= 850:
            return "bare and pale"
        if green_ness < BARE_NDVI and bright < 800:
            return "bare and dark"
        return "in between"

    def iced_2026(s):
        # snow or ice: bright in green and dark in short-wave infrared (the usual snow index over 0.4)
        n = 0
        for d in ("feb09", "feb24"):
            g, sw = int(s[d + "Green"]), int(s[d + "Swir"])
            n += 1 if g > 2000 and (g - sw) / (g + sw) > 0.4 else 0
        return {0: "", 1: "one day", 2: "both days"}[n]

    _yy, _xx = np.mgrid[-2:3, -2:3]
    _x, _y = _xx.ravel().astype(float), _yy.ravel().astype(float)
    _A = np.c_[np.ones(25), _x, _y, _x * _x, _x * _y, _y * _y]

    def roughness_ft(lat, lon):
        # what is left of the bed's height in a 5 by 5 patch of map cells (about 110 ft) once a smooth curve is taken out
        r, c = BL.rc(lat, lon)
        if r < 2 or c < 2 or r + 3 > bed.shape[0] or c + 3 > bed.shape[1]:
            return ""
        w = bed[r - 2:r + 3, c - 2:c + 3].ravel()
        ok = np.isfinite(w)
        if ok.sum() < 20:
            return ""
        coef, *_ = np.linalg.lstsq(_A[ok], w[ok], rcond=None)
        res = w[ok] - _A[ok] @ coef
        return round(float(np.sqrt((res ** 2).sum() / max(1, ok.sum() - 6))), 2)

    wet_map = rows(os.path.join(RAW, "wetlands-map-at-shore-points.csv"))
    assert len(wet_map) == len(grid)

    def wetlands_kind(c):
        # the federal wetlands map's code, in plain words. E2 and M2 are between the tide lines; E1 and M1 below them.
        if not c:
            return "not mapped"
        main = c.split("/")[0]
        if main[:2] in ("E1", "M1"):
            return "bed below low tide" if main[2:4] == "AB" else "water at low tide"
        cls, sub = main[2:4], main[4:5]
        if cls == "AB":
            return "eelgrass or other rooted bed" if sub == "3" else "seaweed bed"
        if cls == "US":
            return {"1": "cobble and gravel", "2": "sand", "3": "mud", "4": "mud"}.get(sub, "flat or beach of no stated kind")
        if cls == "RS":
            return "bare rock"
        return "salt marsh" if cls in ("EM", "SS") else "other"

    # streams: is each shore point in a stream's path? A land stream draining a quarter square mile or more within
    # 1,000 ft, or a mapped stream channel through tidal water carrying 1 to 25 square miles within 330 ft.
    FT_PER_DEG = 6371000 * math.pi / 180 * 3.28084
    COSLAT = math.cos(math.radians(44.89))
    stream_rows = rows(os.path.join(RAW, "stream-lines-nhdplus.csv"))

    def stream_samples(sel, least):
        ll, da, ids = [], [], []
        for k, r in enumerate(stream_rows):
            if not sel(r) or float(r["drainsSqMi"]) < least:
                continue
            v = [tuple(map(float, q.split())) for q in r["line"].split(";")]
            for (la1, lo1), (la2, lo2) in zip(v, v[1:] or v):
                steps = max(1, int(math.hypot((la2 - la1) * FT_PER_DEG, (lo2 - lo1) * FT_PER_DEG * COSLAT) // 50))
                for t in range(steps + 1):
                    ll.append((la1 + (la2 - la1) * t / steps, lo1 + (lo2 - lo1) * t / steps)); da.append(float(r["drainsSqMi"])); ids.append(k)
        ll, da, ids = np.array(ll), np.array(da), np.array(ids)
        order = np.argsort(ll[:, 0])
        return ll[order], da[order], ids[order]

    g_ll = np.array([[float(g["lat"]), float(g["lon"])] for g in grid])
    stream_at = [(0.0, "")] * len(grid)
    for (ll, da, ids), limit in ((stream_samples(lambda r: r["kind"] == "stream", 0.25), 1000), (stream_samples(lambda r: r["kind"] != "stream", 1), 330)):
        pad = limit / FT_PER_DEG
        lo_i, hi_i = np.searchsorted(ll[:, 0], g_ll[:, 0] - pad), np.searchsorted(ll[:, 0], g_ll[:, 0] + pad)
        for i in range(len(grid)):
            if hi_i[i] <= lo_i[i]:
                continue
            c = ll[lo_i[i]:hi_i[i]]
            d = np.hypot((c[:, 0] - g_ll[i, 0]) * FT_PER_DEG, (c[:, 1] - g_ll[i, 1]) * FT_PER_DEG * COSLAT)
            near = d <= limit
            if near.any():
                j = int(np.argmax(np.where(near, da[lo_i[i]:hi_i[i]], -1)))
                v = float(da[lo_i[i]:hi_i[i]][j])
                if v > stream_at[i][0]:
                    stream_at[i] = (v, stream_rows[int(ids[lo_i[i]:hi_i[i]][j])]["name"] or "no name")

    # ---------- points ----------
    points = []
    for n_pt, (g, t, ph, wm) in enumerate(zip(grid, tags, photo, wet_map)):
        assert g["lat"] == wm["lat"] and g["lon"] == wm["lon"]
        assert g["lat"] == ph["lat"] and g["lon"] == ph["lon"]
        st = sat[n_pt]
        assert g["lat"] == st["lat"] and g["lon"] == st["lon"]
        assert g["lat"] == t["lat"] and g["lon"] == t["lon"]
        unit = t["shoreUnit"]
        group = GROUP[unit]
        pa = t["pollutionArea"].split()  # e.g. ["ET", "P1", "P"] or ["ET", "A", "A"]
        cls = CLASS_WORD[pa[2]] if pa else "not classed"
        closed = poll_by_key[f"{pa[0]} {pa[1]}"]["name"] if pa and pa[2] != "A" else ""
        clam, mussel = t["clam2010"] == "1", t["mussel2010"] == "1"
        c, m, p, u = fits(g["band"], group, t["seafloor"], clam, mussel)
        points.append({
            "lat": g["lat"], "lon": g["lon"], "band": g["band"], "lowTideFt": g["lowTideFt"],
            "measuredBy": g["measuredBy"], "unit": unit, "ground": UNIT_NAME[unit], "group": group,
            "seafloor": t["seafloor"], "clam": clam, "mussel": mussel, "scallop": t["scallop2010"] == "1",
            "razor": t["razorClam2010"] == "1", "cls": cls, "closed": closed,
            "eel2010": t["eelgrass2010"], "eel1997": t["eelgrass1997"], "sector": t["rockweedSector"],
            "area": SECTOR_AREA.get(t["rockweedSector"], ""), "worm": t["wormFlat"], "town": t["town"],
            "clams": c, "mussels": m, "periwinkles": p, "urchins": u,
            "chartLedge": t["chartLedge"] == "1", "fromHighWaterFt": g["toHighWaterFt"],
            "photoLook": photo_look(ph), "roughnessFt": roughness_ft(float(g["lat"]), float(g["lon"])),
            "streamSqMi": (round(stream_at[n_pt][0], 2 if stream_at[n_pt][0] < 1 else 1) if stream_at[n_pt][0] else ""), "streamName": stream_at[n_pt][1],
            "wetlandsMap": wetlands_kind(wm["wetlandsCode"]),
            "look2026": look_2026(st), "icedFeb2026": iced_2026(st),
        })
    yn = lambda b: "yes" if b else ""
    write_csv("ground-at-shore-points.csv",
              ["lat", "lon", "band", "lowTideFt", "measuredBy", "ground", "groundCode", "seafloor", "clamArea2010",
               "musselBed2010", "scallopGround2010", "waterClass", "closedArea", "eelgrass1997", "eelgrass2010",
               "wormFlat", "town", "area", "rockweedSector", "clams", "mussels", "periwinkles", "urchins",
               "chartLedge", "fromHighWaterFt", "photoLook", "roughnessFt", "streamSqMi", "streamName", "wetlandsMap",
               "look2026", "icedFeb2026"],
              [[p["lat"], p["lon"], p["band"], p["lowTideFt"], p["measuredBy"], p["ground"], p["unit"], p["seafloor"],
                yn(p["clam"]), yn(p["mussel"]), yn(p["scallop"]), p["cls"], p["closed"],
                p["eel1997"] if p["eel1997"] != "0" else "", p["eel2010"] if p["eel2010"] != "0" else "",
                p["worm"], p["town"], p["area"], p["sector"], p["clams"], p["mussels"], p["periwinkles"], p["urchins"],
                yn(p["chartLedge"]), p["fromHighWaterFt"], p["photoLook"], p["roughnessFt"], p["streamSqMi"], p["streamName"], p["wetlandsMap"],
                p["look2026"], p["icedFeb2026"]]
               for p in points])

    # ---------- urchin survey sites ----------
    sites = rows(os.path.join(RAW, "urchin-dive-survey-sites.csv"))
    site_ll = [(float(s["lat"]), float(s["lon"])) for s in sites]

    # ---------- more raw pulls: roads, chart rocks, currents, rockweed, sightings ----------
    road = {(r["row"], r["col"]): r for r in rows(os.path.join(RAW, "roads-and-chart-rocks-by-block.csv"))}
    cur = json.load(open(os.path.join(DATA, "currents.json"), encoding="utf-8"))
    # u and v are hundredths of a knot for 12 moments of an average tide; keep each model point's fastest
    cur_pts = [(pt[1], pt[0], max(math.hypot(a, b) for a, b in zip(us, vs)) / 100.0)
               for pt, us, vs in zip(cur["points"], cur["u"], cur["v"])]
    weed = {r["sector"]: r for r in rows(os.path.join(RAW, "rockweed-harvestable-by-sector-2022.csv"))}
    sector_rock = Counter(p["sector"] for p in points if p["band"].startswith("dries") and p["group"] in HARD)
    sector_pts = Counter(p["sector"] for p in points)
    weed_rate = {s: int(w["harvestableShortTons"]) / (sector_rock[s] * ACRES_PER_POINT) for s, w in weed.items() if sector_rock[s]}
    sight = rows(os.path.join(RAW, "inaturalist-sightings.csv"))
    salt = rows(os.path.join(RAW, "water-salt-by-station-2021-2026.csv"))
    salt_ll = [(float(r["lat"]), float(r["lon"]), r) for r in salt if int(r["samples"]) >= 20]
    cons = {(r["row"], r["col"]): r for r in rows(os.path.join(RAW, "conserved-land-by-block.csv"))}
    # the fifth pass: bacteria at the same stations, ways onto the shore, sewage plants, and every home
    bact = {r["station"]: r for r in rows(os.path.join(RAW, "water-bacteria-by-station-2021-2026.csv"))}
    access = rows(os.path.join(RAW, "public-shore-access-sites-2026.csv"))
    wma = rows(os.path.join(RAW, "wildlife-area-access-points.csv"))
    ways = [(float(r["lat"]), float(r["lon"]), r["name"]) for r in access] + \
           [(float(r["lat"]), float(r["lon"]), f"{r['area']}: {r['place']}") for r in wma]
    plants = rows(os.path.join(RAW, "sewage-plants.csv"))
    homes_file = json.load(open(os.path.join(DATA, "homes.json"), encoding="utf-8"))
    o_lat, o_lon = homes_file["origin"]
    def home_pts(gid):
        pts = next(g["pts"] for g in homes_file["groups"] if g["id"] == gid)
        return np.array([[o_lat + a * homes_file["unit"], o_lon + b * homes_file["unit"]] for a, b in zip(pts[0::2], pts[1::2])])
    homes_ll, other_ll = home_pts("home"), home_pts("open")
    FT_PER_DEG = 6371000 * math.pi / 180 * 3.28084
    COSLAT = math.cos(math.radians(44.89))
    mines = rows(os.path.join(RAW, "old-lead-mines.csv"))
    # the seventh pass: the clam flats the towns name, where a 1943 survey found mussel beds, and rough bottom for urchins
    town_flats = rows(os.path.join(RAW, "clam-flats-the-towns-name.csv"))
    beds_1943 = rows(os.path.join(RAW, "mussel-beds-1943-survey.csv"))
    HALF_MILE_FT = 2640
    ROUGH_FT = 0.28

    def named_near(lat, lon, places, name):
        # the nearest placed name within half a mile; names pinned to the same spot are joined
        near = sorted((haversine_ft(lat, lon, float(r["lat"]), float(r["lon"])), i) for i, r in enumerate(places) if r["lat"])
        if not near or near[0][0] > HALF_MILE_FT:
            return None
        first = places[near[0][1]]
        same = [r[name] for r in places if r["lat"] == first["lat"] and r["lon"] == first["lon"]]
        return {**first, name: " and ".join(same)}

    def rough_urchin(q):
        # urchin A ground whose bed is rough on the laser survey and does not show as bare pale flat in the 2009 photo
        return q["urchins"] == "A" and q["roughnessFt"] != "" and q["roughnessFt"] > ROUGH_FT and q["photoLook"] != "pale and smooth"

    def within_ft(house_ll, pts_ll, limit):
        # how many of the houses lie within limit feet of any of the points
        if not len(pts_ll):
            return 0
        la0, la1, lo0, lo1 = pts_ll[:, 0].min(), pts_ll[:, 0].max(), pts_ll[:, 1].min(), pts_ll[:, 1].max()
        pad_la, pad_lo = limit / FT_PER_DEG, limit / FT_PER_DEG / COSLAT
        near = house_ll[(house_ll[:, 0] >= la0 - pad_la) & (house_ll[:, 0] <= la1 + pad_la) &
                        (house_ll[:, 1] >= lo0 - pad_lo) & (house_ll[:, 1] <= lo1 + pad_lo)]
        if not len(near):
            return 0
        dy = (near[:, None, 0] - pts_ll[None, :, 0]) * FT_PER_DEG
        dx = (near[:, None, 1] - pts_ll[None, :, 1]) * FT_PER_DEG * COSLAT
        return int((np.hypot(dx, dy).min(axis=1) <= limit).sum())
    # open water: from each block, how far the water runs each way at an average high tide (18.8 ft), on the depth map
    wet = np.nan_to_num(bed, nan=99) < 18.8
    gh, gw = wet.shape
    pix_ft = 40075016.686 * math.cos(math.radians(44.89)) / 2 ** BL.Z / 256 * 3.28084
    COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]

    def open_water(lat, lon):
        r0, c0 = BL.rc(lat, lon)
        if not (0 <= r0 < gh and 0 <= c0 < gw):
            return None
        if not wet[r0, c0]:  # start from the nearest water within about 500 ft
            near = [(dr * dr + dc * dc, r0 + dr, c0 + dc) for dr in range(-22, 23, 2) for dc in range(-22, 23, 2)
                    if 0 <= r0 + dr < gh and 0 <= c0 + dc < gw and wet[r0 + dr, c0 + dc]]
            if not near:
                return None
            _, r0, c0 = min(near)
        runs = []
        for k in range(8):
            a = math.radians(k * 45)
            dr, dc = -math.cos(a), math.sin(a)
            n = 0
            while True:
                r, c = int(r0 + 0.5 + dr * (n + 1)), int(c0 + 0.5 + dc * (n + 1))
                if not (0 <= r < gh and 0 <= c < gw) or not wet[r, c]:
                    break
                n += 1
            runs.append(n * pix_ft / 5280)
        return runs

    SHORT = {"Littorina littorea": "periwinkle", "Strongylocentrotus droebachiensis": "urchin", "Mytilus": "mussel",
             "Mya arenaria": "clam", "Ascophyllum nodosum": "rockweed"}

    # ---------- blocks ----------
    souths = sorted({float(b["south"]) for b in blocks})
    wests = sorted({float(b["west"]) for b in blocks})
    by_sw = {(float(b["south"]), float(b["west"])): b for b in blocks}
    bounds = {k: (float(b["north"]), float(b["east"])) for k, b in by_sw.items()}

    def block_of(lat, lon):
        # the block whose south and west edges are the greatest not above the point
        import bisect
        i = bisect.bisect_right(souths, lat) - 1
        j = bisect.bisect_right(wests, lon) - 1
        for di in (0, -1):
            for dj in (0, -1):
                if i + di < 0 or j + dj < 0:
                    continue
                k = (souths[i + di], wests[j + dj])
                if k in bounds and lat <= bounds[k][0] and lon <= bounds[k][1]:
                    return k
        return None

    per_block = defaultdict(list)
    missed = 0
    for p in points:
        k = block_of(float(p["lat"]), float(p["lon"]))
        if k is None:
            missed += 1
            continue
        per_block[k].append(p)
    assert missed < 40, missed

    head = ["row", "col", "south", "west", "north", "east", "town", "area", "points", "shoreDepthDriesAcres",
            "shoreDepthWater0to3Acres", "driesAcres", "water0to3Acres",
            "ledgeDriesAcres", "bouldersDriesAcres", "mudFlatDriesAcres", "algalFlatDriesAcres", "coarseFlatDriesAcres",
            "beachDriesAcres", "hardWaterAcres", "softWaterAcres", "clamArea2010DriesAcres", "musselBed2010LowAcres",
            "closedToClamsAndMusselsAcres", "clamsAAcres", "clamsBAcres", "musselsAAcres", "musselsBAcres",
            "periwinklesAAcres", "periwinklesBAcres", "urchinsAAcres", "urchinsBAcres", "urchinSurveySitesWithin1000ft",
            "nearestUrchinSurveySiteFt", "chartLedgeDriesAcres", "chartRocks", "nearestRoadFt", "nearestPublicRoadFt",
            "farthestFromHighWaterFt", "peakCurrentKnots", "currentModelPointFt", "rockweedSector",
            "rockweedTonsPerRockAcre", "periwinkleSightings", "urchinSightings", "musselSightings", "clamSightings",
            "rockweedSightings", "nearestConservedLandFt", "nearestConservedLandOpenToAllFt", "saltStation",
            "saltStationFt", "saltMean", "saltLowTenth", "longestOpenWaterMi", "openWaterFrom", "meanOpenWaterMi",
            "steepnessFtPer100Ft", "homesWithin1000ft", "otherAddressesWithin1000ft", "nearestWayOntoShoreFt",
            "nearestWayOntoShore", "nearestSewagePlantMi", "bacteriaGeomean", "bacteriaPctOver31",
            "bacteriaAfterRainPctOver31", "photoUnderWaterPct", "photoPaleSmoothPct", "photoDarkOrRoughPct",
            "musselsALooksBareAcres", "periwinklesALooksBareAcres", "urchinsALooksBareAcres", "roughnessFt",
            "streamSqMi", "streamName", "pctOfPointsInAStreamsPath", "nearestOldLeadMineMi", "seaweedBedAcres",
            "periwinklesAOnSeaweedBedAcres", "seaweedBedOutsidePeriwinkleGroundAcres", "clamsAOnSeaweedBedAcres",
            "urchinsARoughAcres", "townClamFlat", "townSaysOfClamFlat", "musselBed1943",
            "seaweed2026Pct", "barePale2026Pct", "underWater2026Pct", "periwinklesASeaweed2026Acres", "icedFeb2026Pct", "clamsAIcedFeb2026Acres", "guessPct"]
    body = []
    block_rows = []
    for k, b in by_sw.items():
        ps = per_block.get(k, [])
        n = lambda f: round(sum(1 for p in ps if f(p)) * ACRES_PER_POINT, 2)
        dries = lambda p: p["band"].startswith("dries")
        water = lambda p: p["band"] in WATER
        town = Counter(p["town"] for p in ps).most_common(1)[0][0] if ps else ""
        area = Counter(p["area"] for p in ps if p["area"]).most_common(1)
        clat, clon = (float(b["south"]) + float(b["north"])) / 2, (float(b["west"]) + float(b["east"])) / 2
        d = [haversine_ft(clat, clon, la, lo) for la, lo in site_ll]
        rec = {
            "row": b["row"], "col": b["col"], "south": b["south"], "west": b["west"], "north": b["north"], "east": b["east"],
            "town": town, "area": area[0][0] if area else "", "points": len(ps),
            "shoreDepthDriesAcres": b["driesAcres"],
            "shoreDepthWater0to3Acres": round(float(b["water0to1Acres"]) + float(b["water1to2Acres"]) + float(b["water2to3Acres"]), 2),
            "driesAcres": n(dries), "water0to3Acres": n(water),
            "ledgeDriesAcres": n(lambda p: dries(p) and p["group"] == "ledge"),
            "bouldersDriesAcres": n(lambda p: dries(p) and p["group"] == "boulders"),
            "mudFlatDriesAcres": n(lambda p: dries(p) and p["group"] in ("mud flat", "veneered ramp")),
            "algalFlatDriesAcres": n(lambda p: dries(p) and p["group"] == "algal flat"),
            "coarseFlatDriesAcres": n(lambda p: dries(p) and p["group"] == "coarse flat"),
            "beachDriesAcres": n(lambda p: dries(p) and p["group"] in ("gravel beach", "sand or mixed beach and bars")),
            "hardWaterAcres": n(lambda p: water(p) and (p["group"] in HARD or p["group"] in COARSE or p["group"] == "coarse flat below low tide")),
            "softWaterAcres": n(lambda p: water(p) and p["group"] in ("mud flat", "algal flat", "mud below low tide", "eelgrass flat", "veneered ramp")),
            "clamArea2010DriesAcres": n(lambda p: dries(p) and p["clam"]),
            "musselBed2010LowAcres": n(lambda p: p["mussel"] and p["band"] in LOW),
            "closedToClamsAndMusselsAcres": n(lambda p: p["cls"] in ("prohibited", "restricted", "conditionally approved")),
        }
        for food in ("clams", "mussels", "periwinkles", "urchins"):
            for tier in "AB":
                rec[f"{food}{tier}Acres"] = n(lambda p, food=food, tier=tier: p[food] == tier)
        rec["urchinSurveySitesWithin1000ft"] = sum(1 for x in d if x <= 1000)
        rec["nearestUrchinSurveySiteFt"] = int(round(min(d), -1))
        rec["chartLedgeDriesAcres"] = n(lambda p: dries(p) and p["chartLedge"])
        rd = road[(b["row"], b["col"])]
        rec["chartRocks"], rec["nearestRoadFt"], rec["nearestPublicRoadFt"] = rd["chartRocks"], rd["nearestRoadFt"], rd["nearestPublicRoadFt"]
        rec["farthestFromHighWaterFt"] = max((int(float(p["fromHighWaterFt"])) for p in ps), default=0)
        cd, ck = min((haversine_ft(clat, clon, la, lo), k) for la, lo, k in cur_pts)
        rec["peakCurrentKnots"], rec["currentModelPointFt"] = round(ck, 2), int(round(cd, -1))
        sec = Counter(p["sector"] for p in ps if p["sector"]).most_common(1)
        rec["rockweedSector"] = sec[0][0] if sec else ""
        rec["rockweedTonsPerRockAcre"] = round(weed_rate[rec["rockweedSector"]], 1) if rec["rockweedSector"] in weed_rate else ""
        for sp, short in SHORT.items():
            rec[f"{short}Sightings"] = sum(1 for x in sight if x["species"] == sp and float(b["south"]) <= float(x["lat"]) < float(b["north"]) and float(b["west"]) <= float(x["lon"]) < float(b["east"]))
        cn = cons[(b["row"], b["col"])]
        rec["nearestConservedLandFt"], rec["nearestConservedLandOpenToAllFt"] = cn["nearestConservedLandFt"], cn["nearestConservedLandOpenToAllFt"]
        sd, sr = min(((haversine_ft(clat, clon, la, lo), r) for la, lo, r in salt_ll), key=lambda t: t[0])
        rec["saltStation"], rec["saltStationFt"], rec["saltMean"], rec["saltLowTenth"] = sr["station"], int(round(sd, -1)), sr["saltMean"], sr["saltLowTenth"]
        ow = open_water(clat, clon)
        rec["longestOpenWaterMi"] = round(max(ow), 2) if ow else ""
        rec["openWaterFrom"] = COMPASS[ow.index(max(ow))] if ow else ""
        rec["meanOpenWaterMi"] = round(sum(ow) / 8, 2) if ow else ""
        # steepness: from each drying point up to the high-water line (18.8 ft above the zero)
        sl = sorted((18.8 + float(p["lowTideFt"])) / float(p["fromHighWaterFt"]) * 100 for p in ps
                    if p["band"].startswith("dries") and float(p["fromHighWaterFt"]) >= 30)
        rec["steepnessFtPer100Ft"] = round(sl[len(sl) // 2], 1) if sl else ""
        ps_ll = np.array([[float(p["lat"]), float(p["lon"])] for p in ps]) if ps else np.zeros((0, 2))
        rec["homesWithin1000ft"] = within_ft(homes_ll, ps_ll, 1000)
        rec["otherAddressesWithin1000ft"] = within_ft(other_ll, ps_ll, 1000)
        wd, wn = min((haversine_ft(clat, clon, la, lo), name) for la, lo, name in ways)
        rec["nearestWayOntoShoreFt"], rec["nearestWayOntoShore"] = int(round(wd, -2)), wn
        rec["nearestSewagePlantMi"] = round(min(haversine_ft(clat, clon, float(r["lat"]), float(r["lon"])) for r in plants) / 5280, 1)
        bc = bact[sr["station"]]
        rec["bacteriaGeomean"], rec["bacteriaPctOver31"], rec["bacteriaAfterRainPctOver31"] = bc["geomean"], bc["pctOver31"], bc["rainPctOver31"]
        looks = Counter(p["photoLook"] for p in ps)
        for key, name in (("photoUnderWaterPct", "under water"), ("photoPaleSmoothPct", "pale and smooth"), ("photoDarkOrRoughPct", "dark or rough")):
            rec[key] = round(100 * looks[name] / len(ps)) if ps else ""
        for food in ("mussels", "periwinkles", "urchins"):
            rec[f"{food}ALooksBareAcres"] = n(lambda p, food=food: p[food] == "A" and p["photoLook"] == "pale and smooth")
        rr = sorted(p["roughnessFt"] for p in ps if p["roughnessFt"] != "")
        rec["roughnessFt"] = rr[len(rr) // 2] if rr else ""
        in_path = [p for p in ps if p["streamSqMi"] != ""]
        big = max(in_path, key=lambda p: p["streamSqMi"]) if in_path else None
        rec["streamSqMi"], rec["streamName"] = (big["streamSqMi"], big["streamName"]) if big else ("", "")
        rec["pctOfPointsInAStreamsPath"] = round(100 * len(in_path) / len(ps)) if ps else ""
        on_weed = lambda p: p["wetlandsMap"] == "seaweed bed"
        rec["seaweedBedAcres"] = n(on_weed)
        rec["periwinklesAOnSeaweedBedAcres"] = n(lambda p: on_weed(p) and p["periwinkles"] == "A")
        rec["seaweedBedOutsidePeriwinkleGroundAcres"] = n(lambda p: on_weed(p) and p["periwinkles"] == "" and p["band"] in ("dries 0-3", "dries 3-6", "dries 6-10"))
        rec["clamsAOnSeaweedBedAcres"] = n(lambda p: on_weed(p) and p["clams"] == "A")
        rec["nearestOldLeadMineMi"] = round(min(haversine_ft(clat, clon, float(r["lat"]), float(r["lon"])) for r in mines) / 5280, 1)
        rec["urchinsARoughAcres"] = n(rough_urchin)
        tf = named_near(clat, clon, town_flats, "flat")
        rec["townClamFlat"], rec["townSaysOfClamFlat"] = (tf["flat"], tf["tags"]) if tf else ("", "")
        mb = named_near(clat, clon, beds_1943, "place")
        rec["musselBed1943"] = mb["place"] if mb else ""
        l26 = Counter(p["look2026"] for p in ps)
        for key, name in (("seaweed2026Pct", "seaweed"), ("barePale2026Pct", "bare and pale"), ("underWater2026Pct", "under water")):
            rec[key] = round(100 * l26[name] / len(ps)) if ps else ""
        rec["periwinklesASeaweed2026Acres"] = n(lambda p: p["periwinkles"] == "A" and p["look2026"] == "seaweed")
        drying = [p for p in ps if p["band"].startswith("dries")]
        rec["icedFeb2026Pct"] = round(100 * sum(1 for p in drying if p["icedFeb2026"]) / len(drying)) if drying else ""
        rec["clamsAIcedFeb2026Acres"] = n(lambda p: p["clams"] == "A" and p["icedFeb2026"] != "")
        rec["guessPct"] = b["guessPct"]
        rec["_lat"], rec["_lon"], rec["_ps"] = round(clat, 5), round(clon, 5), ps
        block_rows.append(rec)
        body.append([rec[h] for h in head])
    write_csv("ground-by-block.csv", head, body)

    # ---------- summary ----------
    def table(key, order=None, where=lambda p: True):
        t = defaultdict(Counter)
        for p in points:
            if where(p):
                t[p[key] or "none"][BAND5[p["band"]]] += 1
        keys = order or sorted(t, key=lambda k: -sum(t[k].values()))
        return [{"what": k, **{b: acres(t[k][b]) for b in BAND5_ORDER}, "total": acres(sum(t[k].values()))} for k in keys if k in t]

    def tier_table(food, key):
        t = defaultdict(Counter)
        for p in points:
            if p[food]:
                t[p[key] or "none"][p[food]] += 1
        return [{"what": k, "A": acres(v["A"]), "B": acres(v["B"])} for k, v in sorted(t.items(), key=lambda kv: -kv[1]["A"])]

    def leaders(food, n=25):
        top = sorted(block_rows, key=lambda r: -r[f"{food}AAcres"])[:n]
        return [{"row": int(r["row"]), "col": int(r["col"]), "lat": r["_lat"], "lon": r["_lon"], "town": r["town"],
                 "area": r["area"], "aAcres": r[f"{food}AAcres"], "bAcres": r[f"{food}BAcres"],
                 "closedAcres": r["closedToClamsAndMusselsAcres"],
                 **({"urchinSurveySitesWithin1000ft": r["urchinSurveySitesWithin1000ft"]} if food == "urchins" else {})}
                for r in top if r[f"{food}AAcres"] > 0]

    foods = {}
    for food in ("clams", "mussels", "periwinkles", "urchins"):
        a = [p for p in points if p[food] == "A"]
        b = [p for p in points if p[food] == "B"]
        closed = lambda ps: acres(sum(1 for p in ps if p["cls"] in ("prohibited", "restricted", "conditionally approved")))
        foods[food] = {
            "rule": RULES[food],
            "aAcres": acres(len(a)), "bAcres": acres(len(b)),
            "aAcresInClosedWater": closed(a), "bAcresInClosedWater": closed(b),
            "aByBand": {k: acres(v) for k, v in sorted(Counter(BAND5[p["band"]] for p in a).items(), key=lambda kv: BAND5_ORDER.index(kv[0]))},
            "aByGround": {k: acres(v) for k, v in Counter(p["ground"] for p in a).most_common()},
            "byTown": tier_table(food, "town"),
            "byArea": tier_table(food, "area"),
            "blocksWithA": sum(1 for r in block_rows if r[f"{food}AAcres"] > 0),
            "leadingBlocks": leaders(food),
        }
    clam_flat = [p for p in points if p["band"].startswith("dries") and p["group"] in SOFT_FLAT]
    write_json("ground-summary.json", {
        "what": "Cobscook Bay's shore, added up: what the ground is in each band, where the state's clam areas and mussel beds fall, what is closed, and where each of the three foods could be. Built from the shore-depth points and the state layers pulled on Dec 5, 2026. Not used by the site.",
        "built": PULLED,
        "from": ["data/netting/shore-depth/grid.csv", "data/netting/shore-depth/blocks.csv", "data/gathering/raw/state-layers-at-shore-points.csv", "data/gathering/raw/pollution-areas-2025.csv", "data/gathering/raw/urchin-dive-survey-sites.csv"],
        "acresPerPoint": ACRES_PER_POINT,
        "acresNote": "Acres are counted points times 0.2834 (ourArithmetic). They run about 1% above the shore-depth band totals, which were added up from finer cells.",
        "points": len(points),
        "bandAcres": {b: acres(sum(1 for p in points if BAND5[p["band"]] == b)) for b in BAND5_ORDER},
        "groundByBand": table("group", GROUPS),
        "groundUnitsByBand": table("ground"),
        "seafloorByBand": table("seafloor"),
        "clamArea2010ByBand": table("group", GROUPS, lambda p: p["clam"]),
        "musselBed2010ByBand": table("group", GROUPS, lambda p: p["mussel"]),
        "softFlatsThatDry": {
            "note": "Mud flat, algal flat, coarse-grained flat and veneered ramp that dry: how much lies inside the 2010 clam areas.",
            "acres": acres(len(clam_flat)),
            "insideClamArea2010": acres(sum(1 for p in clam_flat if p["clam"])),
            "byGround": [{"what": g, "acres": acres(sum(1 for p in clam_flat if p["group"] == g)), "insideClamArea2010": acres(sum(1 for p in clam_flat if p["group"] == g and p["clam"]))} for g in ["mud flat", "algal flat", "coarse flat", "veneered ramp"]],
        },
        "waterClassByBand": table("cls", ["approved", "conditionally approved", "restricted", "prohibited", "not classed"]),
        "closedAreasByBand": table("closed", where=lambda p: p["closed"]),
        "byTown": table("town"),
        "byArea": table("area"),
        "wormFlats2005ByBand": table("worm", where=lambda p: p["worm"]),
        "eelgrass1997ByBand": table("eel1997", where=lambda p: p["eel1997"] != "0"),
        "rules": RULES,
        "foods": foods,
        "cautions": [
            "The shore map is a 1976 series at 1:24,000; mud, sand and weed move. The seafloor map is broad-brush here.",
            "The 2010 clam areas and mussel beds are harvesters' and towns' sketches around whole coves, not counts.",
            "The band comes from a laser flown in October 2022, good to about 3 ft; about 5% of the ground is a guess.",
            "No one has counted clams, mussels, periwinkles or urchins on this ground. A and B say where to look first.",
        ],
    })

    # ---------- closures ----------
    stations = rows(os.path.join(RAW, "water-quality-stations-2025.csv"))
    write_json("closures.json", {
        "what": "What is closed to digging clams and mussels on Cobscook Bay: the state's pollution areas, its water tests and the yearly red tide notice. Pulled Dec 5, 2026. Not used by the site. Closures change; the state's notices are the word on any day.",
        "pulled": PULLED,
        "pollutionAreas": {
            "note": "The state's 2025 classification layer, with names from the notices for growing areas ET (April 9, 2025) and EU (June 10, 2026). Prohibited and restricted ground may not be dug for clams, quahogs, oysters or mussels. Acres are the state's, for the whole area, water included. shorePoints counts the shore-depth points inside each.",
            "areas": [{"area": r["area"], "section": r["section"], "name": r["name"], "class": r["class"], "kind": r["kind"], "detail": r["detail"],
                       "acres": int(r["acres"]), "inForceSince": r["inForceSince"],
                       "box": [float(r[k]) for k in ("south", "west", "north", "east")] if r["south"] else None,
                       "shoreAcres": acres(sum(1 for p in points if p["closed"] == r["name"])) if r["class"] != "Approved" else None}
                      for r in poll],
            "sources": [["Maine DMR 2025 NSSP classifications (map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Public_Health_2025_NSSP_Classifications/FeatureServer/81"],
                        ["Growing Area ET notice", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/closures/ET.pdf"],
                        ["Growing Area EU notice", "https://www1.maine.gov/dmr/sites/maine.gov.dmr/files/closures/EU.pdf"]],
        },
        "waterTests2025": {
            "note": "The state's 35 water-test stations inside the bay box. Each score is from 30 samples of fecal bacteria. A station meets the approved standard when its P90 is at or under 31 and the restricted standard at or under 163.",
            "columns": ["station", "class", "samples", "geometricMean", "p90", "max", "lat", "lon"],
            "stations": [[s["station"], s["class"], int(s["samples"]), float(s["geometricMean"]), float(s["p90"]), float(s["max"]), float(s["lat"]), float(s["lon"])] for s in stations],
            "overApprovedLimit": [s["station"] for s in stations if float(s["p90"]) > 31],
            "source": ["Maine DMR P90 scores 2025 (map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/MaineDMR_Public_Health_P90_Scores_2025/FeatureServer/16"],
        },
        "redTide": {
            "note": "Shellfish poison from blooms of tiny algae. It is tested weekly from March through October.",
            "yearlyNotice": "Area 64-B, Machiasport to Calais. On April 25, 2025 the state closed it, as a precaution, to mussels, European oysters, razor clams, surf (hen) clams and meat-eating snails such as whelks. A notice dated August 29, 2025 reopened it.",
            "exception": "Exception 64-B-01 lets mussels and European oysters be taken south and west of a line from the southern tip of Estes Head (Eastport) east to the border, and north and west of a line from the northeast tip of West Quoddy Head (Lubec) east to the border, under strict sampling.",
            "exception_ourReading": "That reads as Lubec Channel, Johnson Bay and the bay inside them. Check the state's map before relying on it.",
            "softShellClams": "Not in the precautionary closure. They are closed only when tests find poison. On September 28, 2016 the state closed all of Cobscook Bay to clams for a different algae poison (ASP).",
            "periwinklesAndUrchins": "Neither is named in the notice. Periwinkles graze seaweed and urchins graze kelp; the notice names meat-eating snails.",
            "sources": [["Area 64-B notice", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/closures/64-B.pdf"],
                        ["Biotoxins in Maine (Maine DMR)", "https://www.maine.gov/dmr/fisheries/shellfish/programs/biotoxins-in-maine"],
                        ["2016 ASP closure notice", "https://issc.org/sites/default/files/uploads/closures/09-28-16_maine.pdf"],
                        ["Closure notices and hotline (Maine DMR)", "https://www.maine.gov/dmr/fisheries/shellfish/closures"]],
        },
        "hotline": "Biotoxin and shellfish sanitation hotline: 1-800-232-4733 or 207-624-7727.",
    })

    # ---------- urchin survey ----------
    counts = rows(os.path.join(RAW, "urchin-dive-survey-region9-counts.csv"))
    by_period = []
    for r in counts:
        if r["depthStratum"] == "all":
            continue
        yrs = int(r["yearsWithDives"])
        sq_m = yrs * 16 * 20  # 16 sites a year, 2 divers, 10 one-sq-m frames each in each depth band
        n = int(r["urchinsCounted"])
        by_period.append({"years": r["years"], "depthM": r["depthM"], "depthFt": {"0-5": "0 to 16", "5-10": "16 to 33", "10-15": "33 to 49"}[r["depthM"]],
                          "urchinsCounted": n, "yearsWithDives": yrs, "sqMIfEveryFrameWasDone_ourArithmetic": sq_m,
                          "perSqM_ourArithmetic": round(n / sq_m, 1), "perSqFt_ourArithmetic": round(n / sq_m / 10.764, 2), "note": r["note"]})
    periods = sorted({r["years"] for r in by_period})
    shallow_share = {}
    for y in periods:
        tot = sum(r["urchinsCounted"] for r in by_period if r["years"] == y)
        shallow_share[y] = round(100 * next(r["urchinsCounted"] for r in by_period if r["years"] == y and r["depthM"] == "0-5") / tot)
    wade = [p for p in points if p["band"] in WATER]
    wade_ll = [(float(p["lat"]), float(p["lon"])) for p in wade]
    site_out = []
    for s, (la, lo) in zip(sites, site_ll):
        if s["insideBayBox"] != "yes":
            continue
        # nearest wading-depth point; a coarse pre-filter keeps this quick
        best = min((haversine_ft(la, lo, a, b) for a, b in wade_ll if abs(a - la) < 0.02 and abs(b - lo) < 0.03), default=None)
        site_out.append([float(s["lat"]), float(s["lon"]), s["siteType"], int(s["timesShown"]), int(round(best, -1)) if best is not None else None])
    near = sum(1 for s in site_out if s[4] is not None and s[4] <= 500)
    ua = [(float(p["lat"]), float(p["lon"])) for p in points if p["urchins"] == "A"]
    for s in site_out:
        best = min((haversine_ft(s[0], s[1], a, b) for a, b in ua if abs(a - s[0]) < 0.02 and abs(b - s[1]) < 0.03), default=None)
        s.append(int(round(best, -1)) if best is not None else None)
    near_a = sum(1 for s in site_out if s[5] is not None and s[5] <= 500)
    by_block_sites = sorted((r for r in block_rows if r["urchinsAAcres"] > 0 and r["urchinSurveySitesWithin1000ft"] > 0),
                            key=lambda r: (-r["urchinSurveySitesWithin1000ft"], -r["urchinsAAcres"]))
    write_json("urchin-survey.json", {
        "what": "The state's dive survey of green sea urchins in its Region 9, Cobscook Bay and Passamaquoddy Bay: where it dived and how many urchins it counted at each depth. Read from the state's data app and reports on Dec 5, 2026. Not used by the site.",
        "pulled": PULLED,
        "how": "Since 2001, each spring, 16 sites a region: 5 fixed (sentinel) and 11 picked at random on hard bottom. Two divers each lay ten 1 sq m frames in each of three depth bands and count every urchin 10 mm or wider.",
        "regionHardBottomSqM": 52000000,
        "regionHardBottomNote": "Rock and gravel 0 to 15 m deep in Region 9, the state's figure. About 12,800 acres (ourArithmetic).",
        "countsByPeriodAndDepth": by_period,
        "shareInShallowestBandPct": shallow_share,
        "countsByYear": [{"year": r["years"], "urchinsCounted": int(r["urchinsCounted"]), "note": r["note"]} for r in counts if r["depthStratum"] == "all"],
        "densityNote": "The app gives counts, not densities. Ours divide by the frames a full survey lays (16 sites, 20 frames a depth band, each year with dives), so they are low if dives were cut short. The state's own area-weighted figures follow.",
        "stateDensityPerSqM": {"2001": 38.72, "2005": 28.42, "2010": 25.62, "2014": 29.31, "2016": 16.34, "2017": 11.73,
                               "note": "Region 9, all depths, from the state's 2020 report (Table 15b). 2016 and 2017 were read by a tool from a garbled table and are less sure."},
        "biomass2014ByDepthGPerSqM": {"0-5 m": 813.9, "5-10 m": 464.0, "10-15 m": 274.7, "note": "Region 9, spring 2014 (Table 16 of the 2020 report)."},
        "sites": {
            "note": "Every Region 9 dive site the app shows for 2001 to 2025, inside the bay box. timesShown counts the years a spot appears. nearestWadingGroundFt is the distance to the nearest shore-depth point under 0 to 3 ft of water at low tide; nearestUrchinAGroundFt, to the nearest such point over hard ground (urchins A in ground-at-shore-points.csv).",
            "columns": ["lat", "lon", "siteType", "timesShown", "nearestWadingGroundFt", "nearestUrchinAGroundFt"],
            "count": len(site_out),
            "within500ftOfWadingGround": near,
            "within500ftOfUrchinAGround": near_a,
            "list": site_out,
        },
        "urchinGroundNearDiveSites": {
            "note": "Blocks with wading-depth urchin ground (A, our reading) that have a state dive site within 1,000 ft of the block's middle. The state dives only where it expects hard bottom, so these are the blocks where two sources agree.",
            "blocks": len(by_block_sites),
            "aAcres": round(sum(r["urchinsAAcres"] for r in by_block_sites), 1),
            "leading": [{"row": int(r["row"]), "col": int(r["col"]), "lat": r["_lat"], "lon": r["_lon"], "town": r["town"], "area": r["area"],
                         "aAcres": r["urchinsAAcres"], "bAcres": r["urchinsBAcres"], "diveSitesWithin1000ft": r["urchinSurveySitesWithin1000ft"]}
                        for r in by_block_sites[:30]],
        },
        "whatTheStateSays": [
            "Region 9 has consistently had the highest urchin biomass in Zone 2 (eastern Maine).",
            "Some Region 9 sites turned out to have a soft, muddy bottom with urchins present; this usually only happened in Region 9.",
            "Region 9 has the least seaweed cover and the fewest Jonah and rock crabs of any region, which the state ties partly to frequent dragging there.",
            "A few rakers stand in the shallows and rake urchins at low tide. Divers in Zone 2 worked a median of 6 to 18 ft deep in 2019-20.",
            "Urchins run smaller in Cobscook Bay than on the Jonesport to Cutler shore.",
        ],
        "sources": [["Maine BEACON survey data explorer (Maine DMR)", "https://mainedmr.shinyapps.io/UrchinDiveShiny/"],
                    ["Monitoring and assessment of Maine's sea urchin resource, 2014-2020 (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/2020ij.pdf"],
                    ["2025 spring dive survey report (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/2025%20MEDMR%20Spring%20Dive%20Survey%20Report.pdf"],
                    ["Monitoring Maine's sea urchin resource, 2015 data report (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/datareport2015.pdf"],
                    ["Sea urchin monitoring 2005-2009 (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/2009ij.pdf"]],
    })

    # ---------- low tides in daylight ----------
    months = rows(os.path.join(RAW, "daylight-low-tides-eastport.csv"))
    good = rows(os.path.join(RAW, "daylight-lows-below-minus-1ft.csv"))
    deep = {b: acres(sum(1 for p in points if p["band"] == b)) for b in ("0-1", "1-2", "2-3")}
    write_json("low-tides-daylight.json", {
        "what": "Low tides that fall in daylight at Eastport, December 2026 through December 2027, from NOAA's predictions. For picking days to work the lowest ground. Not used by the site.",
        "pulled": PULLED,
        "station": "Eastport 8410140, feet above or below the chart's zero (mean lower low water), local time.",
        "daylight": "A low counts as in daylight when the sun is above the horizon at Eastport at that minute (our sun arithmetic, checked against midsummer noon and a midwinter sunrise).",
        "columns": ["month", "lows", "inDaylight", "daylightAtOrBelow1ft", "daylightAtOrBelow0ft", "daysWithDaylightLowAtOrBelow0ft", "daylightAtOrBelowMinus1ft", "daylightAtOrBelowMinus2ft", "lowestDaylightFt", "lowestDaylightDay", "lowestDaylightTime", "lowestAnyFt", "lowestAnyIs"],
        "byMonth": [[m["month"], int(m["lows"]), int(m["inDaylight"]), int(m["daylightAtOrBelow1ft"]), int(m["daylightAtOrBelow0ft"]), int(m["daysWithDaylightLowAtOrBelow0ft"]), int(m["daylightAtOrBelowMinus1ft"]), int(m["daylightAtOrBelowMinus2ft"]), float(m["lowestDaylightFt"]), int(m["lowestDaylightDay"]), m["lowestDaylightTime"], float(m["lowestAnyFt"]), m["lowestAnyIs"]] for m in months],
        "daylightLowsAtOrBelowMinus1ft": [[g["date"], g["time"], float(g["ft"])] for g in good],
        "year2027": {
            "daylightLowsAtOrBelow0ft": sum(int(m["daylightAtOrBelow0ft"]) for m in months if m["month"].startswith("2027")),
            "daylightLowsAtOrBelowMinus1ft": sum(int(m["daylightAtOrBelowMinus1ft"]) for m in months if m["month"].startswith("2027")),
            "daylightLowsAtOrBelowMinus2ft": sum(int(m["daylightAtOrBelowMinus2ft"]) for m in months if m["month"].startswith("2027")),
        },
        "groundBelowTheZero": {"note": "Acres of the bay's bed in each foot below the chart's zero (from the shore-depth points). A low of -1 ft bares the first; -2 ft the first two.", "acres": deep},
        "whatItMeans_ourReading": [
            "The lowest lows of winter come after dark: in December and January the big ones fall around 5 to 6 pm.",
            "From April through September the lowest lows come early in the morning, about 5:30 to 9:30 am. February and March have them late in the afternoon or soon after sunrise.",
            "August and September 2027 have the lowest daylight tides of the year, to 2.4 ft below zero on August 4 at 6:56 am.",
            "Up the bay, low water comes as much as 77 minutes later and stands about a foot higher than at Eastport (tides.json).",
        ],
        "source": ["NOAA CO-OPS tide predictions, Eastport 8410140", "https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=8410140"],
    })

    # ---------- sightings ----------
    pt_ll = [(float(p["lat"]), float(p["lon"])) for p in points]
    FOOD_OF = {"Littorina littorea": "periwinkles", "Strongylocentrotus droebachiensis": "urchins", "Mytilus": "mussels", "Mya arenaria": "clams"}
    s_rows, s_sum = [], {}
    for x in sight:
        la, lo = float(x["lat"]), float(x["lon"])
        best = None
        for i, (a, b) in enumerate(pt_ll):
            if abs(a - la) > 0.004 or abs(b - lo) > 0.006:
                continue
            d = haversine_ft(la, lo, a, b)
            if best is None or d < best[0]:
                best = (d, i)
        near = points[best[1]] if best and best[0] <= 330 else None
        k = block_of(la, lo)
        food = FOOD_OF.get(x["species"])
        s_rows.append([x["species"], x["name"], x["lat"], x["lon"], x["date"], x["placedWithin"], x["grade"],
                       int(round(best[0], -1)) if best else "", near["band"] if near else "", near["ground"] if near else "",
                       yn(near["chartLedge"]) if near else "", near["town"] if near else "", near["area"] if near else "",
                       (near[food] if near and food else ""), by_sw[k]["row"] if k else "", by_sw[k]["col"] if k else ""])
    write_csv("sightings.csv", ["species", "name", "lat", "lon", "date", "placedWithin", "grade", "nearestShorePointFt", "band",
                                "ground", "chartLedge", "town", "area", "ourAOrBForThatFood", "blockRow", "blockCol"], s_rows)
    for sp in sorted({r[0] for r in s_rows}):
        rs = [r for r in s_rows if r[0] == sp]
        on = [r for r in rs if r[8]]
        good = [r for r in on if r[5] in ("30 m or better", "31 to 100 m")]
        s_sum[sp] = {
            "name": rs[0][1], "sightings": len(rs), "years": [min(r[4] for r in rs)[:4], max(r[4] for r in rs)[:4]],
            "within330ftOfAShorePoint": len(on), "ofThosePlacedWithin100m": len(good),
            "byBand": dict(Counter(BAND5[r[8]] for r in on).most_common()),
            "byGround": dict(Counter(r[9] for r in on).most_common(8)),
            "byTown": dict(Counter(r[11] for r in on).most_common()),
            "byArea": dict(Counter(r[12] or "none" for r in on).most_common()),
            **({"onOurAGround": sum(1 for r in on if r[13] == "A"), "onOurBGround": sum(1 for r in on if r[13] == "B")} if sp in FOOD_OF else {}),
        }
    birch = rows(os.path.join(RAW, "birch-island-samples-2007-2008.csv"))
    write_json("sightings.json", {
        "what": "Where people have recorded the three foods, and what lives beside them, around Cobscook Bay: iNaturalist sightings set against the shore-depth ground, and one site sampled by height. Pulled Dec 5, 2026. Not used by the site.",
        "pulled": PULLED,
        "iNaturalist": {
            "note": "Every sighting with open coordinates in the box 44.78 to 44.99 N, 67.25 to 66.94 W. A sighting says someone photographed one there, not how many there are, and people photograph where they walk. band and ground are those of the nearest shore-depth point within 330 ft; farther ones are left blank (outside the bay data, or out in deeper water). No names of observers are kept.",
            "bySpecies": s_sum,
            "source": ["iNaturalist observations API", "https://api.inaturalist.org/v1/observations"],
        },
        "birchIsland2007and2008": {
            "note": "The one place in the bay sampled by height: Birch Island in Whiting Bay (44.8706 N, 67.1492 W), by the NaGISA project in August 2007 and July 2008. Five 1 m frames and smaller 25 cm frames at each of six levels. The record says in how many frames each species was found, not how many animals.",
            "columns": ["species", "year", "level", "frame", "framesWithIt"],
            "rows": [[r["species"], int(r["year"]), r["level"], r["frame"], int(r["framesWithIt"])] for r in birch],
            "whatItShows_ourReading": [
                "Common periwinkle: in all five 1 m frames on the low shore and four or five on the middle shore, both years; in one of five on the high shore.",
                "Mussels: on the low and middle shore and down to 10 m; in all five low-shore 1 m frames in 2008.",
                "Green sea urchin: not recorded between the tide lines. Found from 1 m deep (three of five 1 m frames in 2007) to 10 m (all five).",
                "Soft-shell clam: a few small frames from the middle shore down to 10 m.",
            ],
            "source": ["NaGISA Project, by way of OBIS", "https://obis.org/dataset/0c59dc30-cc2d-4d32-b1c0-3bd9c2b9d1b3"],
        },
        "otherRecordsInOBIS": [
            "Canada's fisheries department filmed the seafloor in Head Harbour Passage, Friar Roads and Western Passage in 2016 and 2017 and logged urchins in 503 frames, all in deep channels on or by the border.",
            "A rocky-shore survey at Hamilton Cove on Lubec's outer coast (July 2018) found the common periwinkle on the high and middle shore.",
            "The rest are museum specimens, a bay-wide checklist and water samples read for DNA; none gives counts on the shore.",
        ],
    })

    # ---------- rockweed by sector ----------
    sectors = []
    for sec in sorted(sector_pts, key=lambda x: (x == "", x == "Park", int(x.split("-")[1]) if "-" in x else 0)):
        if not sec:
            continue
        w = weed.get(sec)
        rock_acres = round(sector_rock[sec] * ACRES_PER_POINT, 1)
        sectors.append({"sector": sec, "area": SECTOR_AREA.get(sec, ""), "ledgeAndBouldersThatDryAcres": rock_acres,
                        "harvestableShortTons": int(w["harvestableShortTons"]) if w else None, "lastSurvey": int(w["lastSurvey"]) if w else None,
                        "tonsPerRockAcre_ourArithmetic": round(weed_rate[sec], 1) if sec in weed_rate else None,
                        "periwinklesAAcres": acres(sum(1 for p in points if p["sector"] == sec and p["periwinkles"] == "A"))})
    with_fig = [x for x in sectors if x["harvestableShortTons"]]
    write_json("rockweed-by-sector.json", {
        "what": "Rockweed in Cobscook Bay by harvest sector: the tons one harvester may cut, set against the rock in each sector. A guide to where the weed is thick, for periwinkles. Not used by the site.",
        "pulled": PULLED,
        "note": "Acadian Seaplants' 2022 harvest plan gives 'total harvestable biomass' for its 21 sectors, from its own surveys of 2016 to 2021. Harvestable means the weed above the cutting height (16 inches, or the lowest branch), so the whole crop is more. The other harvester's sectors (A-10 to A-12, A-18, A-24 to A-31) have no published figures; A-9, A-32, A-33 and the park are not cut.",
        "total": {"sectorsWithFigures": len(with_fig), "harvestableShortTons": sum(x["harvestableShortTons"] for x in with_fig),
                  "rockAcresInThose": round(sum(x["ledgeAndBouldersThatDryAcres"] for x in with_fig), 1)},
        "sectors": sectors,
        "thickest_ourArithmetic": [x["sector"] for x in sorted(with_fig, key=lambda x: -x["tonsPerRockAcre_ourArithmetic"])[:8]],
        "cautions": ["Tons per acre of rock divides one company's survey by our count of ledge and boulder points from a 1976 map; it sorts sectors, no more.",
                     "Rockweed also grows on stones over mud, which the shore map calls flat."],
        "sources": [["Acadian Seaplants 2022 Cobscook Bay harvest plan (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/Acadian Seaplants 2022 Cobscook Bay Harvest Plan.pdf"],
                    ["2024 Cobscook Bay sector allocation (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/2024%20Sector%20Allocations.pdf"],
                    ["Cobscook Bay Rockweed Management Area (Maine DMR)", "https://www.maine.gov/dmr/fisheries/commercial/fisheries-by-species/rockweed-cobscook-bay/cobscook-bay-rockweed-management-area"]],
    })

    # ---------- tide windows ----------
    tw = json.load(open(os.path.join(RAW, "tide-windows-eastport-2027.json"), encoding="utf-8"))
    by_h = {r[0]: r for r in tw["rows"]}
    band_rows = []
    for name, lo_h, hi_h in [("dries 10 ft or more", 10, 15), ("dries 6 to 10 ft", 6, 10), ("dries 3 to 6 ft", 3, 6), ("dries 0 to 3 ft", 0, 3)]:
        band_rows.append({"band": name, "bareHoursADay": [by_h[lo_h][1], by_h[hi_h][1]], "bareDaylightHoursADay": [by_h[lo_h][2], by_h[hi_h][2]],
                          "lowTidesAYearThatBareIt": [by_h[lo_h][3], by_h[hi_h][3]], "usualSpellHours": [by_h[lo_h][4], by_h[hi_h][4]]})
    wade = []
    for depth in (1, 2, 3):  # ground this many feet below the zero is under 3 ft or less while the tide is below 3 - depth
        r = by_h[3 - depth]
        wade.append({"groundFtBelowZero": depth, "hoursADayUnder3Ft": r[1], "daylightHoursADay": r[2], "lowTidesAYear": r[3], "usualSpellHours": r[4]})
    write_json("tide-windows.json", {
        "what": "How long the ground at each height is bare, how long the 0 to 3 ft water can be waded, and how fast the tide comes back, at Eastport through 2027. Not used by the site.",
        "pulled": PULLED,
        "from": "raw/tide-windows-eastport-2027.json (NOAA's 6-minute predictions, station 8410140)",
        "columns": tw["columns"],
        "byHeight": tw["rows"],
        "daylightHoursADayBelowByMonth": tw["daylightHoursADayBelowByMonth"],
        "bands": {"note": "Each pair is for the bottom and the top of the band.", "rows": band_rows},
        "wading": {"note": "Ground below the chart's zero, with 3 ft of water or less over it.", "rows": wade},
        "lowWatersFt": tw["lowWatersFt"], "highWatersFt": tw["highWatersFt"],
        "theTideComingBack": {"minutesToRiseFromLowWater": tw["minutesToRiseFromLowWater"], "riseFtPerHour": tw["riseFtPerHour"]},
        "whatItMeans_ourReading": [
            "Ground 3 ft above the zero is bare on nearly every low tide, for about 2.7 hours. Ground at the zero is bare on about one low tide in four (174 of 705), for about 1.6 hours.",
            "The water a foot deep at the zero can be waded on four low tides in five, for about 2 hours. The water 3 ft deep there can be waded only when the tide drops to the zero or below: 174 tides a year.",
            "After low water the tide takes about an hour to come up the first foot, then quickens: 3 ft in about 1 hour 40 minutes, 6 ft in under 2 and a half hours. At mid-tide it rises more than 4 ft an hour, and nearly 6 at the fastest.",
            "In December the ground at the zero is bare in daylight for 2 minutes a day on average; in August, 38 minutes.",
        ],
        "cautions": ["Eastport's tide. Up the bay low water comes up to 77 minutes later and stands about a foot higher (tides.json).", "Predicted tides; wind and weather shift them."],
        "source": ["NOAA CO-OPS tide predictions, Eastport 8410140", "https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=8410140"],
    })

    # ---------- houses ----------
    hs = open(os.path.join(DATA, "houses.js"), encoding="utf-8").read()
    hs = hs[hs.index("export const HOUSES"):]
    houses = []
    for blk in re.split(r"\n  \{\n    id: ", hs)[1:]:
        g = lambda k, pat: (re.search(rf"\n    {k}: {pat}", blk) or [None, ""])[1]
        la, lo = g("lat", r"([\d.-]+)"), g("lon", r"([\d.-]+)")
        if la and lo:
            houses.append(dict(id=blk[1:blk.index('"', 1)], address=g("address", r'"([^"]*)"'), town=g("town", r'"([^"]*)"'),
                               price=g("price", r"(\d+)"), status=g("status", r'"([^"]*)"'), lat=float(la), lon=float(lo)))
    food_pts = {f: [(float(p["lat"]), float(p["lon"])) for p in points if p[f] == "A"] for f in ("clams", "mussels", "periwinkles", "urchins")}
    h_head = ["id", "address", "town", "price", "status", "lat", "lon", "nearestShoreMi"]
    for f in ("clams", "mussels", "periwinkles", "urchins"):
        h_head += [f"{f}NearestAMi", f"{f}AAcresWithin1Mi", f"{f}AAcresWithin2Mi"]
    h_body = []
    for h in houses:
        row = [h["id"], h["address"].replace(",", ""), h["town"], h["price"], h["status"], h["lat"], h["lon"],
               round(min(haversine_ft(h["lat"], h["lon"], a, b) for a, b in pt_ll) / 5280, 2)]
        for f in ("clams", "mussels", "periwinkles", "urchins"):
            d = [haversine_ft(h["lat"], h["lon"], a, b) / 5280 for a, b in food_pts[f]]
            row += [round(min(d), 2), round(sum(1 for x in d if x <= 1) * ACRES_PER_POINT, 1), round(sum(1 for x in d if x <= 2) * ACRES_PER_POINT, 1)]
        h_body.append(row)
    h_body.sort(key=lambda r: r[7])
    write_csv("houses-to-gathering.csv", h_head, h_body)

    # ---------- more in the summary: getting there, currents, two maps of ledge, landings per acre ----------
    summary = json.load(open(os.path.join(OUT, "ground-summary.json"), encoding="utf-8"))
    def share(food, key, limit):
        tot = sum(r[f"{food}AAcres"] for r in block_rows)
        return round(100 * sum(r[f"{food}AAcres"] for r in block_rows if float(r[key]) <= limit) / tot)
    summary["gettingThere"] = {
        "note": "Straight-line distance from each block's middle to the nearest road on the state's E911 road map (any road, and town or state roads only), and the farthest any of its ground lies from the high-water line. Shares are of each food's A acres.",
        "pctOfAAcresWithin1000ftOfARoad": {f: share(f, "nearestRoadFt", 1000) for f in ("clams", "mussels", "periwinkles", "urchins")},
        "pctOfAAcresWithin2000ftOfARoad": {f: share(f, "nearestRoadFt", 2000) for f in ("clams", "mussels", "periwinkles", "urchins")},
        "pctOfAAcresWithin2000ftOfAPublicRoad": {f: share(f, "nearestPublicRoadFt", 2000) for f in ("clams", "mussels", "periwinkles", "urchins")},
        "clamAGroundByDistanceFromHighWater": {k: acres(v) for k, v in sorted(Counter(
            ("under 300 ft" if float(p["fromHighWaterFt"]) < 300 else "300 to 1000 ft" if float(p["fromHighWaterFt"]) < 1000 else "1000 to 2000 ft" if float(p["fromHighWaterFt"]) < 2000 else "over 2000 ft")
            for p in points if p["clams"] == "A").items())},
        "source": ["Maine E911 roads (map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_E911_Roads_Feature/FeatureServer/0"],
    }
    def cur_band(k):
        return "under 0.5 knot" if k < 0.5 else "0.5 to 1 knot" if k < 1 else "1 to 2 knots" if k < 2 else "2 knots or more"
    summary["currents"] = {
        "note": "The fastest current on an average tide at the model point nearest each block (data/currents.json, NOAA's Passamaquoddy Bay model; points are about a quarter mile apart, so this is the water nearby, not on the flat itself). Acres of A ground in the wading water.",
        **{f"{food}AAcres": {b: round(sum(r[f"{food}AAcres"] for r in block_rows if cur_band(r["peakCurrentKnots"]) == b), 1)
                             for b in ("under 0.5 knot", "0.5 to 1 knot", "1 to 2 knots", "2 knots or more")} for food in ("urchins", "mussels")},
        "fastestBlocksWithUrchinAGround": [{"row": int(r["row"]), "col": int(r["col"]), "lat": r["_lat"], "lon": r["_lon"], "town": r["town"], "area": r["area"], "peakKnots": r["peakCurrentKnots"], "urchinsAAcres": r["urchinsAAcres"]}
                                           for r in sorted((r for r in block_rows if r["urchinsAAcres"] > 0), key=lambda r: -r["peakCurrentKnots"])[:10]],
    }
    led = lambda p: p["group"] == "ledge"
    dry = [p for p in points if p["band"].startswith("dries")]
    summary["twoMapsOfLedge"] = {
        "note": "NOAA's charts mark rock that covers and uncovers; the state's 1976 shore map marks ledge. Acres of ground that dries, by which map calls it rock. Periwinkle A ground on rock both maps agree on is the surest.",
        "bothAcres": acres(sum(1 for p in dry if led(p) and p["chartLedge"])),
        "shoreMapOnlyAcres": acres(sum(1 for p in dry if led(p) and not p["chartLedge"])),
        "chartOnlyAcres": acres(sum(1 for p in dry if not led(p) and p["chartLedge"])),
        "chartOnlyIsMostlyAcres": {k: acres(v) for k, v in Counter(p["ground"] for p in dry if not led(p) and p["chartLedge"]).most_common(5)},
        "periwinklesAOnChartLedgeAcres": acres(sum(1 for p in points if p["periwinkles"] == "A" and p["chartLedge"])),
        "urchinsAOnChartLedgeAcres": acres(sum(1 for p in points if p["urchins"] == "A" and p["chartLedge"])),
        "chartRocksInBlocks": sum(int(r["chartRocks"]) for r in block_rows),
        "chartBottomNotes": dict(Counter(r["bottom"] for r in rows(os.path.join(RAW, "noaa-chart-bottom-notes.csv"))).most_common()),
        "source": ["NOAA ENC Direct, harbour charts (layers 200, 34 and 71)", "https://encdirect.noaa.gov/arcgis/rest/services/encdirect/enc_harbour/MapServer"],
    }
    harvest = json.load(open(os.path.join(OUT, "harvest-and-people.json"), encoding="utf-8"))
    land = harvest["softClamLandingsByTown"]
    a_town = {r["what"]: r["A"] for r in foods["clams"]["byTown"]}
    summary["clamLandingsPerAcre_ourArithmetic"] = {
        "note": "The latest year's landings divided by the clam A acres inside our shore data. Rough: Lubec's and Perry's landings also come from flats outside the bay data (South Lubec, Passamaquoddy Bay), so their figures are too high.",
        "rows": [{"town": t, "year": max(land[t]), "pounds": land[t][max(land[t])], "clamsAAcres": a_town[t], "poundsPerAcre": round(land[t][max(land[t])] / a_town[t])}
                 for t in ("Lubec", "Perry", "Pembroke") if t in land and t in a_town],
    }
    write_json("ground-summary.json", summary)

    # ---------- more in closures: the towns' own closures, and red tide before now ----------
    clo = json.load(open(os.path.join(OUT, "closures.json"), encoding="utf-8"))
    clo["townConservationClosures"] = {
        "note": "Towns with a shellfish program also close flats of their own for a season, to rest or seed them. They change year to year; the state posts each town's letter and map.",
        "lubec": "Lubec's map of May 26, 2026 shows Lawrence Factory/Birch Point, South Lubec and The Haul Up. Its April 2025 letter also closed Pirates Creek and the ground beside the Narrows pollution closure, with dates running into 2026.",
        "sources": [["Lubec conservation closure map (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/Lubec%20CC%20Map.pdf"],
                    ["Lubec conservation closure letter (Maine DMR)", "https://www1.maine.gov/dmr/sites/maine.gov.dmr/files/ordinances/Lubec%20CC%20Approval%20Letter.pdf"]],
    }
    clo["redTide"]["before"] = {
        "notes": ["Summer 1998: Cobscook's clams were closed for 12 days from June 27. Mussels stayed closed, as was usual there in summer; the state then let mussels be taken in Cobscook only in winter.",
                  "In a 1998 precautionary closure the western part of the bay, South Bay, Straight Bay and Whiting Bay among it, stayed open.",
                  "Mussels take up the poison first, because they pump more water than clams.",
                  "A study of the state's 1985 to 2005 tests around Cobscook found the worst years were the clearer, drier ones, and found no tie to water temperature or river flow."],
        "sources": [["Bangor Daily News, July 11, 1998, kept by Woods Hole", "https://www.whoi.edu/science/B/redtide/notedevents/Northeast/Maine987-11.html"],
                    ["Bangor Daily News, June 1998, kept by Woods Hole", "https://www.whoi.edu/science/B/redtide/notedevents/Northeast/Maine986-30.html"],
                    ["Environmental factors linked to shellfish toxicity in Cobscook Bay", "https://core.ac.uk/works/63092058"]],
    }
    write_json("closures.json", clo)

    # ---------- the fourth pass: water salt and temperature, open land, air photos, clam counts by year ----------
    monthly = rows(os.path.join(RAW, "water-temperature-by-month-2021-2026.csv"))
    fresh = [r for r in salt if int(r["samples"]) >= 20 and float(r["saltLowTenth"]) < 25]
    def salt_band(r):
        if r["saltStationFt"] > 5280:
            return "no station within a mile"
        v = float(r["saltLowTenth"])
        return "stays salty (30 or more)" if v >= 30 else "dips (25 to 29)" if v >= 25 else "goes fresh at times (under 25)"
    SALT_BANDS = ["stays salty (30 or more)", "dips (25 to 29)", "goes fresh at times (under 25)", "no station within a mile"]
    write_json("water-salt-and-temperature.json", {
        "what": "How salty and how warm the water is around Cobscook Bay, from the state's shellfish water tests, 2021 to 2026: 1,974 samples at 57 stations along the shore. Urchins want salty water; the temperatures say how cold the wading is. Not used by the site.",
        "pulled": PULLED,
        "salt": {
            "note": "Salt in parts per thousand; the open Gulf of Maine is about 32 to 33. saltLowTenth is the figure a station falls below in one sample in ten.",
            "columns": ["station", "lat", "lon", "samples", "saltMean", "saltLowTenth", "saltMedian", "saltLowest", "samplesUnder25"],
            "stations": [[r["station"], float(r["lat"]), float(r["lon"]), int(r["samples"]), float(r["saltMean"]), float(r["saltLowTenth"]), float(r["saltMedian"]), float(r["saltLowest"]), int(r["samplesUnder25"])] for r in salt],
            "goFreshAtTimes": [{"station": r["station"], "lat": float(r["lat"]), "lon": float(r["lon"]), "saltMean": float(r["saltMean"]), "saltLowTenth": float(r["saltLowTenth"])} for r in sorted(fresh, key=lambda r: float(r["saltMean"]))],
            "urchinsAAcresByNearestStation": {b: round(sum(r["urchinsAAcres"] for r in block_rows if salt_band(r) == b), 1) for b in SALT_BANDS},
            "urchinsBAcresByNearestStation": {b: round(sum(r["urchinsBAcres"] for r in block_rows if salt_band(r) == b), 1) for b in SALT_BANDS},
            "whyItMatters": "Green sea urchins do poorly in freshened water: Canada's fisheries department calls them very sensitive to reduced salinity, and in trials their young died off at a salinity of 24 or less. Clams, mussels and periwinkles stand it better.",
        },
        "temperatureF": {
            "note": "All stations together, by month. Samples are taken from the shore, so summer figures run warmer than the open bay. October to December have few samples.",
            "columns": ["month", "samples", "meanF", "coolTenthF", "warmTenthF"],
            "byMonth": [[int(m["month"]), int(m["samples"]), float(m["meanF"]), int(m["coolTenthF"]), int(m["warmTenthF"])] for m in monthly],
        },
        "whatItMeans_ourReading": [
            "Most of the bay is as salty as the open sea, 32 to 34, right up Whiting Bay, South Bay and the Pembroke shore.",
            "The water freshens at the heads of the arms: the Dennys River and the top of Dennys Bay most of all, then the Pennamaquan River, Hardscrabble River and the very head of Whiting Bay. Urchin ground there is the least likely to hold urchins.",
            "The water is 36 to 39 F from January to March, in the mid 40s in April and near 60 F from July to September.",
        ],
        "sources": [["Maine DMR shellfish water quality data (map service)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/DMRPublicHealth_Shellfish_Water_Quality_Data_view/FeatureServer/0"],
                    ["Green sea urchin, coastal zone species profile (Fisheries and Oceans Canada)", "https://waves-vagues.dfo-mpo.gc.ca/library-bibliotheque/41070513.pdf"],
                    ["Salinity and the survival of sea star and sea urchin larvae", "https://www.journals.uchicago.edu/doi/reader/10.2307/25470674"]],
    })

    land = rows(os.path.join(RAW, "conserved-land-on-the-shore.csv"))
    def near_share(food, key, limit):
        tot = sum(r[f"{food}AAcres"] for r in block_rows)
        return round(100 * sum(r[f"{food}AAcres"] for r in block_rows if float(r[key]) <= limit) / tot)
    write_json("conserved-land.json", {
        "what": "Conserved land that reaches Cobscook Bay's shore: parks, refuges, state wildlife land and land-trust preserves. Shore with no houses on it, often with a path down. Not used by the site.",
        "pulled": PULLED,
        "note": "The 45 holdings that touch the most shore, of 90 found; together they lie within 330 ft of 15,174 shore-depth points, and the other 45 of 1,520. access is what the state's list records: open to all, ask the owner, closed, or not said. lat and lon mark the middle of the shore each one touches. Six names that were a family's name had it taken out.",
        "columns": ["name", "holder", "holderKind", "access", "acres", "parcels", "shorePointsWithin330ft", "lat", "lon"],
        "holdings": [[r["name"], r["holder"], r["holderKind"], r["access"], int(r["acres"]), int(r["parcels"]), int(r["shorePointsWithin330ft"]), float(r["lat"]), float(r["lon"])] for r in land],
        "shorePointsByAccess": dict(Counter({a: sum(int(r["shorePointsWithin330ft"]) for r in land if r["access"] == a) for a in ("open to all", "ask the owner", "not said", "closed")}).most_common()),
        "pctOfAAcresWithin500ftOfConservedLand": {f: near_share(f, "nearestConservedLandFt", 500) for f in ("clams", "mussels", "periwinkles", "urchins")},
        "pctOfAAcresWithin500ftOfLandOpenToAll": {f: near_share(f, "nearestConservedLandOpenToAllFt", 500) for f in ("clams", "mussels", "periwinkles", "urchins")},
        "source": ["Maine Conserved Lands (map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_Conserved_Lands_All/FeatureServer/0"],
    })

    lead_head = ["food", "rank", "row", "col", "lat", "lon", "town", "area", "aAcres", "bAcres", "closedToClamsAndMusselsAcres",
                 "nearestRoadFt", "nearestConservedLandFt", "farthestFromHighWaterFt", "peakCurrentKnots", "saltLowTenth",
                 "longestOpenWaterMi", "steepnessFtPer100Ft", "chartLedgeDriesAcres", "sightingsOfIt", "urchinSurveySitesWithin1000ft",
                 "homesWithin1000ft", "nearestWayOntoShoreFt", "bacteriaPctOver31", "aLooksBareAcres", "streamSqMi",
                 "aOnSeaweedBedAcres", "aRoughAcres", "townClamFlat", "musselBed1943", "seaweed2026Pct", "icedFeb2026Pct",
                 "photoByEye", "whatThePhotoShows", "airPhoto2009"]
    by_eye = {(r["food"], r["row"], r["col"]): r for r in rows(os.path.join(RAW, "photo-look-at-leading-blocks.csv"))}
    lead_body = []
    for food, short in (("clams", "clam"), ("mussels", "mussel"), ("periwinkles", "periwinkle"), ("urchins", "urchin")):
        top = sorted((r for r in block_rows if r[f"{food}AAcres"] > 0), key=lambda r: -r[f"{food}AAcres"])[:25]
        for i, r in enumerate(top, 1):
            lead_body.append([food, i, r["row"], r["col"], r["_lat"], r["_lon"], r["town"], r["area"], r[f"{food}AAcres"], r[f"{food}BAcres"],
                              r["closedToClamsAndMusselsAcres"], r["nearestRoadFt"], r["nearestConservedLandFt"], r["farthestFromHighWaterFt"],
                              r["peakCurrentKnots"], r["saltLowTenth"], r["longestOpenWaterMi"], r["steepnessFtPer100Ft"], r["chartLedgeDriesAcres"],
                              r[f"{short}Sightings"], r["urchinSurveySitesWithin1000ft"], r["homesWithin1000ft"],
                              r["nearestWayOntoShoreFt"], r["bacteriaPctOver31"] if r["saltStationFt"] <= 5280 else "",
                              r.get(f"{food}ALooksBareAcres", ""), r["streamSqMi"], r.get(f"{food}AOnSeaweedBedAcres", ""),
                              r["urchinsARoughAcres"] if food == "urchins" else "", r["townClamFlat"] if food == "clams" else "",
                              r["musselBed1943"] if food == "mussels" else "", r["seaweed2026Pct"], r["icedFeb2026Pct"],
                              by_eye.get((food, r["row"], r["col"]), {}).get("byEye", "not looked at"),
                              by_eye.get((food, r["row"], r["col"]), {}).get("whatThePhotoShows", ""), photo_url(r["_lat"], r["_lon"], span_m=300).replace(",", "%2C")])
    write_csv("leading-blocks.csv", lead_head, lead_body)

    # ---------- the fifth pass: bacteria, sewage and homes, ways onto the shore, counts next door, landings, weather ----------
    F4 = ("clams", "mussels", "periwinkles", "urchins")
    def split(f, band_of, bands):
        return {b: round(sum(r[f"{f}AAcres"] for r in block_rows if band_of(r) == b), 1) for b in bands}
    def pct_within(f, key, limit):
        return round(100 * sum(r[f"{f}AAcres"] for r in block_rows if float(r[key]) <= limit) / sum(r[f"{f}AAcres"] for r in block_rows))
    def nearest_point(la, lo):
        best = None
        for i, (a, b) in enumerate(pt_ll):
            if abs(a - la) > 0.004 or abs(b - lo) > 0.006:
                continue
            d = haversine_ft(la, lo, a, b)
            if best is None or d < best[0]:
                best = (d, i)
        return best
    def place_of(la, lo):
        best = nearest_point(la, lo)
        if not best or best[0] > 1500:
            return "outside the shore data"
        q = points[best[1]]
        return f"{q['town']}, {q['area']}" if q["area"] else q["town"]
    num = lambda v: (float(v) if "." in str(v) else int(v)) if v != "" else None

    # bacteria in the water
    bmonth = rows(os.path.join(RAW, "water-bacteria-by-month-2021-2026.csv"))
    braindry = rows(os.path.join(RAW, "water-bacteria-rain-and-dry-2021-2026.csv"))
    salt_by = {r["station"]: r for r in salt}
    assert set(bact) == set(salt_by) and sum(int(r["samples"]) for r in bact.values()) == 1974
    assert sum(int(r["rainSamples"] or 0) for r in bact.values()) == int(braindry[1]["samples"])
    BACT_BANDS = ["under 5% of tests high", "5 to 10% of tests high", "over 10% of tests high", "no station within a mile"]
    def bact_band(r):
        if r["saltStationFt"] > 5280:
            return "no station within a mile"
        v = float(r["bacteriaPctOver31"])
        return BACT_BANDS[0] if v < 5 else BACT_BANDS[1] if v <= 10 else BACT_BANDS[2]
    b_full = [r for r in bact.values() if int(r["samples"]) >= 20]
    def b_row(r):
        la, lo = float(salt_by[r["station"]]["lat"]), float(salt_by[r["station"]]["lon"])
        return {"station": r["station"], "place": place_of(la, lo), "lat": la, "lon": lo, "samples": int(r["samples"]),
                "geomean": float(r["geomean"]), "pctOver31": int(r["pctOver31"]), "afterRainPctOver31": num(r["rainPctOver31"]),
                "highest": int(r["highest"])}
    write_json("water-bacteria.json", {
        "what": "Sewage and manure bacteria in the water round Cobscook Bay, from the state's shellfish water tests, 2021 to 2026: the same 1,974 samples at 57 stations as the salt figures. It bears on clams and mussels, which strain the water; periwinkles and urchins graze. Not used by the site, and not part of A or B.",
        "pulled": PULLED,
        "note": "Each test counts fecal coliform colonies in 100 mL of water. geomean is the usual level. p90 is the level one test in ten goes over, worked out the way the state does. Public health calls water clean enough for shellfish when the usual level is 14 or less and p90 is 31 or less, so a test over 31 is called high here. A sample is counted as after rain when the sampler marked rain that day or in the day before.",
        "bayWide": {"columns": ["when", "samples", "geomean", "p90", "pctOver14", "pctOver31", "highest"],
                    "rows": [[r["when"], int(r["samples"]), float(r["geomean"]), int(r["p90"]), int(r["pctOver14"]), int(r["pctOver31"]), int(r["highest"])] for r in braindry]},
        "byMonth": {"note": "October to December have few samples.",
                    "columns": ["month", "samples", "geomean", "p90", "pctOver14", "pctOver31", "highest", "samplesAfterRain"],
                    "rows": [[int(m["month"]), int(m["samples"]), float(m["geomean"]), int(m["p90"]), int(m["pctOver14"]), int(m["pctOver31"]), int(m["highest"]), int(m["rainSamples"])] for m in bmonth]},
        "stations": {"columns": ["station", "lat", "lon", "samples", "geomean", "p90", "pctOver14", "pctOver31", "highest", "rainSamples", "rainGeomean", "rainPctOver31", "drySamples", "dryGeomean", "dryPctOver31"],
                     "rows": [[r["station"], float(salt_by[r["station"]]["lat"]), float(salt_by[r["station"]]["lon"])] + [num(r[k]) for k in ("samples", "geomean", "p90", "pctOver14", "pctOver31", "highest", "rainSamples", "rainGeomean", "rainPctOver31", "drySamples", "dryGeomean", "dryPctOver31")] for r in bact.values()]},
        "mostOftenHigh": [b_row(r) for r in sorted(b_full, key=lambda r: (-int(r["pctOver31"]), -float(r["geomean"])))[:10]],
        "neverOver14": [b_row(r) for r in b_full if int(r["pctOver14"]) == 0],
        "aAcresByNearestStation": {f: split(f, bact_band, BACT_BANDS) for f in ("clams", "mussels")},
        "whatItMeans_ourReading": [
            "Most of the bay tests clean most of the time: the usual level is 3, against a line of 14.",
            "Rain is the switch. After rain 12% of tests were high; in dry weather 4%.",
            "The water is cleanest from January to April and dirtiest from June to August and in the fall.",
            "The stations that test high most often are mostly at the heads of the arms and by stream mouths: the Dennys River, the head of Whiting Bay, the head of Sipp Bay, and by Pirates Creek in Lubec.",
            "With no one testing, the cautious course for clams and mussels is the cold months, dry spells, and shores away from stream mouths and houses.",
        ],
        "source": ["Maine DMR shellfish water quality data (map service)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/DMRPublicHealth_Shellfish_Water_Quality_Data_view/FeatureServer/0"],
    })

    # sewage plants, named sources, and homes near the shore
    sources_named = rows(os.path.join(RAW, "pollution-sources-named-by-the-state.csv"))
    all_ll = np.array(pt_ll)
    HOME_BANDS = ["no home within 1,000 ft", "1 to 5 homes", "6 to 20 homes", "over 20 homes"]
    def home_band(r):
        n = r["homesWithin1000ft"]
        return HOME_BANDS[0] if n == 0 else HOME_BANDS[1] if n <= 5 else HOME_BANDS[2] if n <= 20 else HOME_BANDS[3]
    write_json("sewage-and-homes.json", {
        "what": "Where sewage and people are round Cobscook Bay: the four sewage plants, the sources the state names, and how many homes stand near each stretch of shore. A health matter for clams and mussels, and a guide to where other people will be. Not used by the site, and not part of A or B.",
        "pulled": PULLED,
        "sewagePlants": {
            "note": "zoneOnStateMapAcres is the small zone the state draws at each outfall; closedAroundItAcres is the far larger water the state keeps closed for it. All four let go on the Passamaquoddy Bay and Lubec Narrows side, not into the inner bay.",
            "columns": ["plant", "town", "lat", "lon", "zoneOnStateMapAcres", "gallonsADay", "treatment", "goesInto", "closedAroundItAcres", "note"],
            "rows": [[r["plant"], r["town"], float(r["lat"]), float(r["lon"]), float(r["zoneOnStateMapAcres"]), int(r["gallonsADay"]), r["treatment"], r["goesInto"], int(r["closedAroundItAcres"]), r["note"]] for r in plants],
        },
        "overboardDischarges": "None. The state lists 696 licensed overboard discharges (house sewage piped to the water after a small treatment unit); none is inside the bay box, and the nearest are on the outer coast at Trescott and Cutler. The state's survey of the bay says the same.",
        "septicSystems": "The state's survey counted 747 house septic systems on the Cobscook shore (Lubec to Perry) and visited each in 2015.",
        "sourcesTheStateNames": {"columns": ["place", "town", "kind", "note"], "rows": [[r["place"], r["town"], r["kind"], r["note"]] for r in sources_named]},
        "whenItRuns": [
            "Rain: in the state's survey three stations went over the line after half an inch to an inch of rain, and eleven after more than an inch.",
            "Tide: four stations in and near the Dennys River ran over the line on the ebb, when river water flows out over the flats.",
            "Season: the rivers run highest in spring and in mid to late fall; April and November are the wettest months and August the driest.",
        ],
        "homes": {
            "note": "From the state's address points, already held for the map (data/homes.json): 2,334 listed as homes and 2,256 with no kind listed, within 10 miles of the bay. A home is counted for a block when it stands within 1,000 ft of any of the block's shore points.",
            "homesWithin1000ftOfTheShoreData": within_ft(homes_ll, all_ll, 1000),
            "otherAddressesWithin1000ftOfTheShoreData": within_ft(other_ll, all_ll, 1000),
            "blocksWithNoHomeWithin1000ft": sum(1 for r in block_rows if r["homesWithin1000ft"] == 0),
            "aAcresByHomesNear": {f: split(f, home_band, HOME_BANDS) for f in F4},
        },
        "pctOfAAcresWithin1MileOfASewagePlant": {f: pct_within(f, "nearestSewagePlantMi", 1) for f in F4},
        "oldLeadMines": {
            "note": "Lead was mined on the Lubec shore from the 1860s to about 1903; none of it paid. Two sites are on record. No tests of the mud or the shellfish near them were found, so this is a caution, not a finding. Mussels and clams take up lead where there is any.",
            "columns": ["place", "town", "lat", "lon", "placedBy", "note"],
            "rows": [[r["place"], r["town"], float(r["lat"]), float(r["lon"]), r["placedBy"], r["note"]] for r in mines],
            "aAcresWithinHalfAMile": {f: round(sum(r[f"{f}AAcres"] for r in block_rows if r["nearestOldLeadMineMi"] <= 0.5), 1) for f in F4},
        },
        "withThePowerOff_ourReading": [
            "The plants give first-stage treatment and need pumps and chlorine. With the power off for long, the sewered villages (Lubec village, downtown Eastport, Quoddy Village and Sipayik) would send raw sewage to the shore beside them.",
            "Those shores are on the Passamaquoddy Bay and Lubec Narrows side. The inner bay has no plant.",
            "Away from the villages houses are on septic tanks, and most need no power. So the inner bay's risk stays what it is now: streams after rain, a few farms, and houses close to the shore.",
        ],
        "sources": [["300 to 1 wastewater treatment plant dilution zones (Maine DMR map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/300_to_1_Wastewater_Treatment_Plant_Dilution_Zone/FeatureServer/1"],
                    ["Active overboard discharges (Maine DEP map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_DEP_Active_Overboard_Discharges/FeatureServer/0"],
                    ["Growing Area ET sanitary survey, Lubec to Perry (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/ET%20Triennial%202021.pdf"],
                    ["Growing Area EU sanitary survey, Calais to Eastport, 2022 (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/EU%20Sanitary%20Survey%202022.pdf"],
                    ["Lubec wastewater permit, 2024 draft (US EPA)", "https://origin-awswest-www.epa.gov/system/files/documents/2024-10/draftme0102016permit-2024.pdf"],
                    ["Eastport main plant wastewater permit, 2024 draft (US EPA)", "https://origin-awswest-www.epa.gov/system/files/documents/2024-10/draftme0100200permit-2024.pdf"],
                    ["Maine E911 address points", homes_file["url"]],
                    ["Lubec Lead Mine (mine index)", "https://mineralresourcemap.com/detail/10100522"],
                    ["Lead mines, Lubec, about 1904 (Maine Memory Network)", "https://mainememory.net/record/41730"]],
    })

    # ways onto the shore
    yes = lambda v: v == "Y"
    write_json("shore-access.json", {
        "what": "Public ways onto Cobscook Bay's shore: the state's 2026 list of coastal access sites and the wildlife department's access points. Each is a way down with somewhere to leave a car. Not used by the site, and not part of A or B.",
        "pulled": PULLED,
        "note": "tidalFlat, rockyShore and the rest are what the state's list says is at each site. Distances in ground-by-block.csv are straight lines from a block's middle to the nearest of these 46 places.",
        "sites": {"columns": ["name", "town", "owner", "lat", "lon", "tidalFlat", "rockyShore", "cobbleBeach", "sandBeach", "trailerLaunch", "handLaunch", "steepBluff", "carSpaces", "note"],
                  "rows": [[r["name"], r["town"], r["owner"], float(r["lat"]), float(r["lon"])] + [yes(r[k]) for k in ("tidalFlat", "rockyShore", "cobbleBeach", "sandBeach", "trailerLaunch", "handLaunch", "steepBluff")] + [r["carSpaces"], r["note"]] for r in access]},
        "wildlifeAreaAccessPoints": {"columns": ["area", "place", "lat", "lon"], "rows": [[r["area"], r["place"], float(r["lat"]), float(r["lon"])] for r in wma]},
        "counts": {"sites": len(access), "withATidalFlat": sum(yes(r["tidalFlat"]) for r in access), "withRockyShore": sum(yes(r["rockyShore"]) for r in access),
                   "withAHandLaunch": sum(yes(r["handLaunch"]) for r in access), "withATrailerLaunch": sum(yes(r["trailerLaunch"]) for r in access),
                   "byTown": dict(Counter(r["town"] for r in access).most_common())},
        "pctOfAAcresWithinAQuarterMile": {f: pct_within(f, "nearestWayOntoShoreFt", 1320) for f in F4},
        "pctOfAAcresWithinHalfAMile": {f: pct_within(f, "nearestWayOntoShoreFt", 2640) for f in F4},
        "pctOfAAcresWithin1Mile": {f: pct_within(f, "nearestWayOntoShoreFt", 5280) for f in F4},
        "sources": [["Maine coastal public access sites, April 2026 (Maine Coastal Program map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/Maine_Coastal_Public_Access_Sites_April_2026/FeatureServer/74"],
                    ["Wildlife management area access points (Maine IFW map layer)", "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/WMA_AccessPoints/FeatureServer/0"]],
    })

    # counts from the shores next door, in New Brunswick
    nd = rows(os.path.join(RAW, "next-door-counts-new-brunswick.csv"))
    ub = rows(os.path.join(RAW, "urchin-biomass-next-door-1992-1994.csv"))
    SQFT_PER_M2, M2_PER_ACRE, LB_PER_KG = 10.7639, 4046.86, 2.20462
    lo_d, hi_d = 14.6, 35.0  # periwinkles per square metre in the 30 ft band above the low-tide mark, Grand Manan, 1975
    band_m2 = 30 * 100 / SQFT_PER_M2
    low_rock_acres = round(sum(1 for q in points if q["periwinkles"] == "A" and q["band"] == "dries 0-3") * ACRES_PER_POINT)
    write_json("counts-next-door.json", {
        "what": "Counts of periwinkles and urchins on the shores next to Cobscook, in southwest New Brunswick: Grand Manan, Campobello and Deer Island. No one has counted either in Cobscook's shallows, so these are the nearest numbers there are. Not used by the site.",
        "pulled": PULLED,
        "note": "From Canada's fisheries department. Campobello lies across Lubec Narrows from Lubec; Deer Island across Western Passage from Eastport; Grand Manan about 20 miles south. The urchin dives were in 1992 to 1994, before most of the fishing.",
        "facts": {"columns": ["food", "what", "low", "high", "unit", "where", "when", "source"],
                  "rows": [[r["food"], r["what"], num(r["low"]), num(r["high"]), r["unit"], r["where"], r["when"], r["source"]] for r in nd]},
        "urchinsByDepth": {
            "note": "Tonnes of urchins from dive surveys, in water under 33 ft (10 m) and deeper. Legal size there is 2 inches across.",
            "columns": ["area", "diveSurveyYears", "under33ftAllTonnes", "under33ftLegalSizeTonnes", "over33ftAllTonnes", "over33ftLegalSizeTonnes", "pctOfAllInWaterUnder33ft_ourArithmetic"],
            "rows": [[r["area"], r["diveSurveyYears"], int(r["under33ftAllTonnes"]), int(r["under33ftLegalSizeTonnes"]), int(r["over33ftAllTonnes"]), int(r["over33ftLegalSizeTonnes"]),
                      round(100 * int(r["under33ftAllTonnes"]) / (int(r["under33ftAllTonnes"]) + int(r["over33ftAllTonnes"])))] for r in ub],
        },
        "periwinkles_ourArithmetic": {
            "note": "Grand Manan's 1975 count, 14.6 to 35 to the square metre in the 30 ft band above the low-tide mark, turned into our units. The weights use 3 g a periwinkle, as the report does. This is what a like shore would hold, not a count of Cobscook.",
            "perSquareFoot": [round(lo_d / SQFT_PER_M2, 1), round(hi_d / SQFT_PER_M2, 1)],
            "perAcre": [int(round(lo_d * M2_PER_ACRE, -3)), int(round(hi_d * M2_PER_ACRE, -3))],
            "per100FtOfShoreInThe30FtBand": [int(round(lo_d * band_m2, -2)), int(round(hi_d * band_m2, -2))],
            "poundsPer100FtOfShore": [round(lo_d * band_m2 * 0.003 * LB_PER_KG), round(hi_d * band_m2 * 0.003 * LB_PER_KG)],
            "anAverageAdultPicksPerTideLb": [round(27 * LB_PER_KG), round(36 * LB_PER_KG)],
            "ourPeriwinkleAGroundInTheLowestDryingBandAcres": low_rock_acres,
            "ifThatGroundHeldAsManyMillions": [round(lo_d * M2_PER_ACRE * low_rock_acres / 1e6), round(hi_d * M2_PER_ACRE * low_rock_acres / 1e6)],
            "ifThatGroundHeldAsManyPounds": [int(round(lo_d * M2_PER_ACRE * low_rock_acres * 0.003 * LB_PER_KG, -3)), int(round(hi_d * M2_PER_ACRE * low_rock_acres * 0.003 * LB_PER_KG, -3))],
        },
        "whatItMeans_ourReading": [
            "Periwinkles: 1 to 3 to the square foot is the usual run on a picked Fundy shore near the low-tide line, with far more in cracks and pools. Under thick rockweed at mid-tide there are fewer.",
            "They are thickest near the low-tide line, and in fall and winter they move down to it or below it. The lowest tides give the best picking.",
            "They stand water as fresh as 13 parts per thousand, so the fresher heads of the arms do not rule them out.",
            "Urchins: on the islands next door about three quarters of the urchins were in water under 33 ft. In Cobscook, the state's dives found the shallowest band thinned by about nine tenths since 2001 to 2005.",
            "Urchins grow slowly here: a 2 inch urchin is 12 to 15 years old, though only 4 or 5 in Lubec Narrows. A picked spot comes back slowly.",
        ],
        "keepingPeriwinkles": "About 1930, Fundy fishermen kept picked periwinkles alive in sacks set between the tide lines, one for up to a month; one turned the sacks daily and washed them weekly. A periwinkle shut away from the air dies; left in the air it has lived 23 days.",
        "sources": [["Periwinkle (Littorina littorea), stock status report C3-46, 1998 (Fisheries and Oceans Canada)", "https://waves-vagues.dfo-mpo.gc.ca/Library/221507.pdf"],
                    ["The periwinkle fishery of the Fundy area, about 1930 (Bayne, kept by Fisheries and Oceans Canada)", "https://waves-vagues.dfo-mpo.gc.ca/Library/338084.pdf"],
                    ["Southwestern New Brunswick green sea urchin, stock status report C3-49, 2000 (Fisheries and Oceans Canada)", "https://waves-vagues.dfo-mpo.gc.ca/Library/249133.pdf"]],
    })

    # landings: clams by town for 19 years, periwinkles for Maine since 1950
    cl = rows(os.path.join(RAW, "soft-clam-landings-by-town-2007-2025.csv"))
    pw = rows(os.path.join(RAW, "periwinkle-landings-maine-1950-2025.csv"))
    towns = ["Lubec", "Pembroke", "Perry", "Whiting", "Eastport", "Trescott", "Edmunds"]
    by_ty = {(r["town"], int(r["year"])): int(r["pounds"]) for r in cl}
    def avg(vals):
        vals = [v for v in vals if v is not None]
        return int(round(sum(vals) / len(vals), -3)) if vals else None
    pwy = {int(r["year"]): int(r["wholePounds"]) for r in pw}
    write_json("landings-history.json", {
        "what": "What has been landed: soft-shell clams by Cobscook town for 19 years, and periwinkles for all Maine since 1950. Landings show what the flats have given up, and how hard they are worked. Not used by the site.",
        "pulled": PULLED,
        "softShellClamsByTown": {
            "note": "Pounds in the shell. A blank is a year the state kept back because fewer than three diggers or dealers reported, or a year with nothing listed; it is not a zero. Trip reports became a must in 2008. 2021 on is from the state's 2026 report, which changed a few 2021 figures slightly.",
            "columns": ["year"] + towns,
            "rows": [[y] + [by_ty.get((t, y)) for t in towns] for y in range(2007, 2026)],
            "averages_ourArithmetic": {t: {"2008to2012": avg([by_ty.get((t, y)) for y in range(2008, 2013)]), "2013to2017": avg([by_ty.get((t, y)) for y in range(2013, 2018)]),
                                           "2021to2025": avg([by_ty.get((t, y)) for y in range(2021, 2026)]), "bestYear": max(((v, y) for (tt, y), v in by_ty.items() if tt == t))[1]} for t in towns[:4]},
            "poundsADiggerLandsInATrip_allMaine": {"2021": 106, "2022": 107, "2023": 111, "2024": 104, "2025": 101},
        },
        "periwinklesAllMaine": {
            "note": "Whole pounds. The state does not publish periwinkle landings by town. It says 1989 may have been reported wrongly; 2025 is a first count.",
            "columns": ["year", "wholePounds"],
            "rows": [[y, pwy[y]] for y in sorted(pwy)],
            "fiveYearAverages_ourArithmetic": {f"{a}to{a + 4}": int(round(sum(pwy[y] for y in range(a, a + 5)) / 5, -3)) for a in (1990, 2000, 2010, 2015, 2020)},
        },
        "whatItMeans_ourReading": [
            "Lubec's flats have landed about 250,000 to 425,000 lb of clams a year since 2013, up from 60,000 to 110,000 before 2011.",
            "Pembroke's fell from about 200,000 lb a year in 2013 to 2015 to under 30,000 in the years reported since 2023. That fits the few clams counted on inner-bay flats.",
            "Perry swings: 350,000 lb in 2015 and 2016, 32,000 in 2019 and 2020, 184,000 in 2025.",
            "A digger lands about 105 lb of clams in a trip, on average across Maine.",
            "Maine's periwinkle landings ran near a million pounds a year from 2009 to 2013 and are under half that now.",
        ],
        "sources": [["Soft-shell clam landings by port, 2007 to 2021 (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/docs/SoftClamByPort.pdf"],
                    ["2025 soft-shell clam landings report (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/2026-03/Soft%20Clam%20Landings%20Report.pdf"],
                    ["Historical Maine periwinkle landings (Maine DMR)", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/periwinkles_table.pdf"]],
    })

    # air and open-bay water temperature, month by month
    tw = rows(os.path.join(RAW, "air-and-water-temperature-eastport-2023-2025.csv"))
    write_json("air-and-water-temperature.json", {
        "what": "Air and open-bay water temperature at Eastport by month, from NOAA's tide station, 2023 to 2025, for knowing when work on the flats or in the water is cold enough to be a danger. Not used by the site.",
        "pulled": PULLED,
        "note": "Worked out here from the station's hourly readings (ourArithmetic). The water figures are the open bay at Eastport's pier; the state's shore samples in water-salt-and-temperature.json run warmer in summer.",
        "air": {"columns": ["month", "hours", "meanF", "meanDailyLowF", "meanDailyHighF", "lowestF", "highestF", "pctHoursBelow32F", "pctHoursBelow20F", "pctDaysWithFrost", "pctDaysBelowFreezingAllDay"],
                "rows": [[int(r["month"]), int(r["hours"])] + [float(r[k]) for k in ("meanF", "meanDailyLowF", "meanDailyHighF", "lowestF", "highestF")] + [int(r[k]) for k in ("pctHoursBelow32F", "pctHoursBelow20F", "pctDaysWithFrost", "pctDaysBelowFreezingAllDay")] for r in tw if r["what"] == "air"]},
        "water": {"columns": ["month", "hours", "meanF", "meanDailyLowF", "meanDailyHighF", "lowestF", "highestF"],
                  "rows": [[int(r["month"]), int(r["hours"])] + [float(r[k]) for k in ("meanF", "meanDailyLowF", "meanDailyHighF", "lowestF", "highestF")] for r in tw if r["what"] == "water"]},
        "whatItMeans_ourReading": [
            "The open bay is never warm: 38 F in February and March, 55 F at its warmest in September. Wading is cold-water work in every month.",
            "In January and February the air is below freezing two hours in three, and four days in ten never thaw. December is little better. March still has frost on half its days.",
            "May to October has no frost to speak of.",
        ],
        "source": ["NOAA CO-OPS station 8410140, Eastport: hourly air and water temperature", "https://tidesandcurrents.noaa.gov/stationhome.html?id=8410140"],
    })

    # museum and survey records, beyond iNaturalist
    mus = rows(os.path.join(RAW, "museum-records-gbif.csv"))
    m_body = []
    for r in mus:
        best = nearest_point(float(r["lat"]), float(r["lon"]))
        near = points[best[1]] if best and best[0] <= 330 else None
        m_body.append([r["food"], r["year"], r["lat"], r["lon"], r["placedWithinM"], r["depthM"], r["collection"], r["place"], r["records"],
                       int(round(best[0], -1)) if best else "", near["band"] if near else "", near["ground"] if near else "",
                       near["town"] if near else "", near["area"] if near else "", near[r["food"]] if near else ""])
    write_csv("museum-records.csv", ["food", "year", "lat", "lon", "placedWithinM", "depthM", "collection", "place", "records",
                                     "nearestShorePointFt", "band", "ground", "town", "area", "ourAOrBForThatFood"], m_body)

    # ---------- the sixth pass: what the low-tide photos show, roughness, and streams ----------
    LOOKS = ["pale and smooth", "in between", "dark or rough", "under water"]
    def look_acres(sel):
        c = Counter(q["photoLook"] for q in points if sel(q))
        return {k: acres(c[k]) for k in LOOKS}
    def look_pct(sel):
        c = Counter(q["photoLook"] for q in points if sel(q)); tot = sum(c.values())
        return [tot] + [round(100 * c[k] / tot) for k in LOOKS]
    is_dry = lambda q: q["band"].startswith("dries")
    KINDS = ["ledge", "boulder ramp", "mud flat", "algal flat", "coarse-grained flat", "eelgrass flat"]
    HEIGHTS = [("dries 10 ft or more above low tide", ("dries 15+", "dries 10-15")), ("dries 6 to 10 ft", ("dries 6-10",)), ("dries 3 to 6 ft", ("dries 3-6",)),
               ("dries 0 to 3 ft", ("dries 0-3",)), ("water 0 to 3 ft deep", tuple(WATER))]
    eye_rows = rows(os.path.join(RAW, "photo-look-at-leading-blocks.csv"))
    blk = {(r["row"], r["col"]): r for r in block_rows}
    def pale_share(food, r):
        return r[f"{food}ALooksBareAcres"] / r[f"{food}AAcres"] if r[f"{food}AAcres"] else None
    eye_check = {}
    for food in ("mussels", "urchins"):
        for verdict in ("fits", "possible", "doubtful", "cannot tell"):
            v = [pale_share(food, blk[(e["row"], e["col"])]) for e in eye_rows if e["food"] == food and e["byEye"] == verdict]
            if v:
                eye_check[f"{food}, by eye {verdict}"] = {"blocks": len(v), "usualSharePaleAndSmoothPct": round(100 * sum(v) / len(v))}
    def after_photo(food):
        top = sorted((r for r in block_rows if r[f"{food}AAcres"] > 0), key=lambda r: -(r[f"{food}AAcres"] - r[f"{food}ALooksBareAcres"]))[:15]
        return [[r["row"], r["col"], r["_lat"], r["_lon"], r["town"], r["area"], r[f"{food}AAcres"], r[f"{food}ALooksBareAcres"],
                 round(r[f"{food}AAcres"] - r[f"{food}ALooksBareAcres"], 2), r["photoUnderWaterPct"], r["streamSqMi"],
                 by_eye.get((food, r["row"], r["col"]), {}).get("byEye", "not looked at")] for r in top]
    laser_dry = [q for q in points if is_dry(q) and q["measuredBy"] == "laser" and q["roughnessFt"] != ""]
    rock_r = [q["roughnessFt"] for q in laser_dry if q["ground"] in ("ledge", "boulder ramp")]
    flat_r = [q["roughnessFt"] for q in laser_dry if q["ground"] in ("mud flat", "algal flat")]
    med = lambda v: sorted(v)[len(v) // 2]
    write_json("photo-check.json", {
        "what": "A look at the state's 2009 low-tide air photos, to check the old maps: what every shore point looks like, read by machine, and what the 24 leading blocks for each food look like, read by eye. Also how rough the ground is on the 2022 laser survey. Not used by the site, and A and B are unchanged.",
        "pulled": PULLED,
        "how": "The photos are natural colour, about 20 inches a dot, flown near low tide in 2009 (late August where checked). Each shore point was read as the 111 ft square round it, at about 6.5 ft a dot: its colour, its texture (how much the brightness varies) and how much of it is dark. The service lists an infrared band, but it is a copy of the blue, so weed cannot be told from colour alone.",
        "looks": {
            "under water": "Dark, bluish and smooth: water covered it when the photo was taken, so the photo says nothing about the ground.",
            "pale and smooth": "Bright and even: bare flat, sand or mud. Not rock, not weed, not a shellfish bed.",
            "dark or rough": "Dark, or mottled: weed, rock, wet or weedy mud, channels, or a shellfish bed. The photo cannot say which.",
            "in between": "None of the above.",
        },
        "underWaterWhenPhotographed": {"note": "By height. Much of the ground under 0 to 3 ft of water at an average low tide was bare in the photos, so many were flown on a tide lower than average.",
                                       "columns": ["height", "points", "pctUnderWater"],
                                       "rows": [[name, sum(1 for q in points if q["band"] in bands), round(100 * sum(1 for q in points if q["band"] in bands and q["photoLook"] == "under water") / sum(1 for q in points if q["band"] in bands))] for name, bands in HEIGHTS]},
        "oldMapKindsByLook": {"note": "Drying ground only, by what the 1976 shore map calls it. Percent of points with each look.",
                              "columns": ["kind", "points"] + [k + "Pct" for k in LOOKS],
                              "rows": [[k] + look_pct(lambda q, k=k: is_dry(q) and q["ground"] == k) for k in KINDS]},
        "aAcresByLook": {f: look_acres(lambda q, f=f: q[f] == "A") for f in F4},
        "byEye": {
            "note": "The 24 leading blocks for each food, each looked at as one 720 ft square. fits: the photo shows the ground that food wants. possible: something dark that could be it. doubtful: it shows something else, mostly bare pale flat. cannot tell: under water or unclear. One person's reading of small pictures.",
            "counts": {f: dict(Counter(e["byEye"] for e in eye_rows if e["food"] == f).most_common()) for f in F4},
            "machineAgainstEye": eye_check,
        },
        "leadersAfterThePhoto": {
            "note": "The 15 blocks with the most A ground that does not look like bare pale flat in the photo. Ground under water in the photo is kept, since the photo says nothing about it.",
            "columns": ["row", "col", "lat", "lon", "town", "area", "aAcres", "looksBareAcres", "aAcresNotBare", "blockUnderWaterPct", "streamSqMi", "byEye"],
            "mussels": after_photo("mussels"), "urchins": after_photo("urchins"), "periwinkles": after_photo("periwinkles"),
        },
        "roughness": {
            "note": "From the 2022 laser survey as held for the depth map, in 22 ft cells: what is left of the height in a 110 ft patch once a smooth curve is taken out. Rock is rougher than flat, but at this cell size the two overlap. The full 3 ft survey would sort them far better.",
            "usualRoughnessFt": {"ledge and boulder ramp": med(rock_r), "mud flat and algal flat": med(flat_r)},
            "pctOfRockOver0p28Ft": round(100 * sum(1 for v in rock_r if v > 0.28) / len(rock_r)),
            "pctOfFlatAtOrUnder0p28Ft": round(100 * sum(1 for v in flat_r if v <= 0.28) / len(flat_r)),
        },
        "whatItMeans_ourReading": [
            "Clams: every leading block that could be seen is tidal flat. The maps hold up.",
            "Periwinkles: all 24 leading blocks show rock with weed on it. The maps hold up.",
            "Mussels: the leading blocks in South Bay are bare pale flat with no dark bed to be seen. The 2010 mussel area there is one sketch round the whole bay, not a bed. Treat the mussel ranking as unproven.",
            "Urchins: about half the leading blocks show pale sand or mud, most of them in South Bay. The ones that show rock and weed in the water are in Dennys Bay, at The Falls, off Eastport and in Johnson Bay.",
            "The photos are from 2009. Beds and weed move; rock does not.",
        ],
        "source": ["Coastal air photos, Down East coast, 2009 (State of Maine)", "https://gis.maine.gov/image/rest/services/Coastal/orthoCoastalDownEastCoast2009/ImageServer"],
    })

    # streams: where each meets the shore, and the ground near one
    mouths = []
    for r in stream_rows:
        if r["kind"] != "stream" or r["flowsInto"] == "a stream":
            continue
        la, lo = map(float, r["line"].split(";")[-1].split())
        best = nearest_point(la, lo)
        if best and best[0] <= 660:
            q = points[best[1]]
            mouths.append({"name": r["name"] or "no name", "lat": la, "lon": lo, "drainsSqMi": float(r["drainsSqMi"]), "meanFlowCfs": num(r["meanFlowCfs"]), "town": q["town"], "area": q["area"]})
    mouths.sort(key=lambda m: -m["drainsSqMi"])
    kept = []
    for m in mouths:  # where two ends lie within 330 ft, keep the bigger
        if all(haversine_ft(m["lat"], m["lon"], k["lat"], k["lon"]) > 330 for k in kept):
            kept.append(m)
    def in_path_acres(f, least, sel=lambda q: True):
        return acres(sum(1 for q in points if q[f] == "A" and q["streamSqMi"] != "" and q["streamSqMi"] >= least and sel(q)))
    through = defaultdict(lambda: [0.0, 0])
    for q in points:
        if q["streamSqMi"] != "" and q["streamName"] != "no name":
            t = through[q["streamName"]]; t[0] = max(t[0], q["streamSqMi"]); t[1] += 1
    far_blocks = {(r["row"], r["col"]) for r in block_rows if r["saltStationFt"] > 5280}
    far_pts = set()
    for k, ps_ in per_block.items():
        if (by_sw[k]["row"], by_sw[k]["col"]) in far_blocks:
            far_pts.update(id(q) for q in ps_)
    no_station = lambda q: id(q) in far_pts
    write_json("streams.json", {
        "what": "Every stream that reaches Cobscook Bay's shore ground, and how much land drains to it, from the federal stream map. A stream brings fresh water, which urchins cannot stand, and after rain it brings the bacteria that close clam and mussel flats. It fills in where there is no water-test station. Not used by the site, and not part of A or B.",
        "pulled": PULLED,
        "note": "drainsSqMi is the land that drains to that point. A shore point is in a stream's path when a land stream draining a quarter square mile or more runs within 1,000 ft of it, or a stream channel the map draws through tidal water, carrying 1 to 25 square miles, runs within 330 ft. The big rivers' paths through the open bay are left out: the salt stations cover those.",
        "streamEndsAtTheShore": {"count": len(kept), "drainingAQuarterSqMiOrMore": sum(1 for m in kept if m["drainsSqMi"] >= 0.25), "drainingOneSqMiOrMore": sum(1 for m in kept if m["drainsSqMi"] >= 1),
                                 "columns": ["name", "lat", "lon", "drainsSqMi", "meanFlowCfs", "town", "area"],
                                 "rows": [[m["name"], m["lat"], m["lon"], m["drainsSqMi"], m["meanFlowCfs"], m["town"], m["area"]] for m in kept if m["drainsSqMi"] >= 0.25]},
        "namedStreamsThroughTheShoreGround": {"note": "Named streams with shore points in their path: the most land draining to them there, and the acres of shore ground in the path.",
                                              "columns": ["name", "drainsSqMi", "shoreAcresInItsPath"],
                                              "rows": sorted(([k, v[0], acres(v[1])] for k, v in through.items()), key=lambda t: -t[1])},
        "pctOfShorePointsInAStreamsPath": round(100 * sum(1 for q in points if q["streamSqMi"] != "") / len(points)),
        "aAcresInAStreamsPath": {f: in_path_acres(f, 0) for f in F4},
        "aAcresInThePathOfAStreamDraining1SqMiOrMore": {f: in_path_acres(f, 1) for f in F4},
        "whereThereIsNoWaterStationWithinAMile": {f: {"aAcres": acres(sum(1 for q in points if q[f] == "A" and no_station(q))), "ofThoseInAStreamsPath": in_path_acres(f, 0, no_station)} for f in ("clams", "mussels", "urchins")},
        "whatItMeans_ourReading": [
            "Most of the shore has no stream of any size near it. Where one comes in, expect fresher water at low tide and dirtier water after rain.",
            "Mays Brook drains 7.9 square miles into the head of South Bay, where the leading mussel and urchin blocks are. That counts against the urchin ground there.",
            "For clams and mussels with no water station near, being in a stream's path is the best warning there is.",
        ],
        "source": ["NHDPlus High Resolution, network flowlines (US Geological Survey)", "https://hydro.nationalmap.gov/arcgis/rest/services/NHDPlus_HR/MapServer/3"],
    })

    # the federal wetlands map: a third map of the ground between the tide lines, from 2008 to 2011 photos
    WK = ["seaweed bed", "mud", "sand", "cobble and gravel", "flat or beach of no stated kind", "bare rock", "salt marsh", "eelgrass or other rooted bed",
          "water at low tide", "bed below low tide", "not mapped"]
    def wk_acres(sel):
        c = Counter(q["wetlandsMap"] for q in points if sel(q))
        return {k: acres(c[k]) for k in WK if c[k]}
    def wk_pct(sel):
        c = Counter(q["wetlandsMap"] for q in points if sel(q)); tot = sum(c.values())
        return {k: round(100 * c[k] / tot) for k in WK if round(100 * c[k] / tot)}
    weed_pts = [q for q in points if q["wetlandsMap"] == "seaweed bed"]
    sec_weed = Counter(q["sector"] for q in weed_pts if q["sector"])
    PERI_BANDS = ("dries 0-3", "dries 3-6", "dries 6-10")
    extra = [q for q in weed_pts if q["periwinkles"] == "" and q["band"] in PERI_BANDS]
    top_extra = sorted((r for r in block_rows if r["seaweedBedOutsidePeriwinkleGroundAcres"] > 0), key=lambda r: -r["seaweedBedOutsidePeriwinkleGroundAcres"])[:15]
    write_json("wetlands-map.json", {
        "what": "The federal wetlands map at every shore point: a third map of the ground between the tide lines, drawn from 2008 to 2011 air photos. Its seaweed beds are rock or stones under weed, where periwinkles live. Not used by the site, and A and B are unchanged.",
        "pulled": PULLED,
        "note": "From the US Fish and Wildlife Service's National Wetlands Inventory (its Rapid Coastal Update, from 1 m colour photos of 2008 to 2011). Each shore point takes the smallest shape it falls in. The map has no class for mussel beds here, and gives no bottom kind below the low-tide line.",
        "shoreAcresByKind": wk_acres(lambda q: True),
        "oldMapKindsOnTheWetlandsMap": {"note": "Drying ground only: of each kind on the 1976 shore map, the percent the wetlands map calls each thing.",
                                         **{k: wk_pct(lambda q, k=k: is_dry(q) and q["ground"] == k) for k in KINDS}},
        "aGroundOnTheWetlandsMap": {f: wk_pct(lambda q, f=f: q[f] == "A") for f in F4},
        "seaweedBed": {
            "acres": acres(len(weed_pts)),
            "howItLooksInThe2009Photo": {k: round(100 * sum(1 for q in weed_pts if q["photoLook"] == k) / len(weed_pts)) for k in LOOKS},
            "onPeriwinkleAGroundAcres": acres(sum(1 for q in weed_pts if q["periwinkles"] == "A")),
            "onPeriwinkleBGroundAcres": acres(sum(1 for q in weed_pts if q["periwinkles"] == "B")),
            "outsidePeriwinkleGroundFromLowTideTo10FtAcres": acres(len(extra)),
            "whatTheOldMapCallsThatExtraGround": dict(Counter(q["ground"] for q in extra).most_common(6)),
            "acresByRockweedSector": {k: acres(v) for k, v in sorted(sec_weed.items(), key=lambda t: -t[1])},
            "leadingBlocksOfExtraGround": {"columns": ["row", "col", "lat", "lon", "town", "area", "seaweedBedOutsidePeriwinkleGroundAcres", "periwinklesAAcres"],
                                            "rows": [[r["row"], r["col"], r["_lat"], r["_lon"], r["town"], r["area"], r["seaweedBedOutsidePeriwinkleGroundAcres"], r["periwinklesAAcres"]] for r in top_extra]},
        },
        "whatItMeans_ourReading": [
            "The two maps agree on most of the rock: three fifths of the old map's ledge is seaweed bed on the wetlands map.",
            "The wetlands map also puts seaweed beds on ground the old map calls mud or algal flat. That is weed on the flat: rockweed on stones, or green weed on mud. The map does not say which. Where it is stony, it is periwinkle ground our A and B miss.",
            "A fifth of the clam A ground is seaweed bed on the wetlands map. Expect stones and weed there, and harder digging.",
            "For mussels and urchins the wetlands map adds nothing: it has no mussel beds here and no bottom kinds under water.",
        ],
        "sources": [["National Wetlands Inventory, wetlands (US Fish and Wildlife Service)", "https://fwspublicservices.wim.usgs.gov/wetlandsmapservice/rest/services/Wetlands/MapServer/0"],
                    ["National Wetlands Inventory, data source (image years)", "https://fwspublicservices.wim.usgs.gov/wetlandsmapservice/rest/services/Data_Source/MapServer"]],
    })

    summary = json.load(open(os.path.join(OUT, "ground-summary.json"), encoding="utf-8"))
    counts = rows(os.path.join(RAW, "clam-counts-by-flat-2022-2024.csv"))
    num = lambda v: float(v) if v != "" else None
    summary["clamCountsOnFlats"] = {
        "note": "The Downeast Institute's monitoring network, lower on the middle shore. Clams of every size, nearly all tiny. newClams are that year's young caught in boxes. Edmunds and Trescott joined in 2021; the 2022 spring and fall counts could not be read.",
        "columns": ["flat", "town", "year", "springClamsPerSqFt", "fallClamsPerSqFt", "newClamsPerSqFt", "greenCrabsInBoxes"],
        "rows": [[r["flat"], r["town"], int(r["year"]), num(r["springClamsPerSqFt"]), num(r["fallClamsPerSqFt"]), num(r["newClamsPerSqFt"]), num(r["greenCrabsInBoxes"])] for r in counts],
        "sources": [["2024 results (Downeast Institute)", "https://downeastinstitute.org/wp-content/uploads/2022/09/crmn-technical-report2024_final6.27.25.pdf"],
                    ["2020-23 results (Downeast Institute, kept by the Town of Brunswick)", "https://www.brunswickme.gov/DocumentCenter/View/9806"]],
    }
    ow_rows = [r for r in block_rows if r["longestOpenWaterMi"] != ""]
    def ow_band(v):
        return "under a quarter mile" if v < 0.25 else "a quarter to 1 mile" if v < 1 else "1 to 2 miles" if v < 2 else "over 2 miles"
    summary["openWaterAndSteepness"] = {
        "note": "longestOpenWaterMi is the longest straight run of water from a block at an average high tide, on the depth map: the more open water, the bigger the waves a wind can build. steepnessFtPer100Ft is the usual rise of the ground between a block's drying points and the high-water line. Both are worked out from data already held (ourArithmetic).",
        "aAcresByLongestOpenWater": {f: {b: round(sum(r[f"{f}AAcres"] for r in ow_rows if ow_band(r["longestOpenWaterMi"]) == b), 1)
                                         for b in ("under a quarter mile", "a quarter to 1 mile", "1 to 2 miles", "over 2 miles")} for f in ("clams", "mussels", "periwinkles", "urchins")},
        "usualSteepnessFtPer100Ft": {f: (lambda v: round(v[len(v) // 2], 1))(sorted(r["steepnessFtPer100Ft"] for r in block_rows if r[f"{f}AAcres"] > 0 and r["steepnessFtPer100Ft"] != ""))
                                     for f in ("clams", "mussels", "periwinkles", "urchins")},
        "blocksWithOpenWaterFigure": len(ow_rows),
    }
    write_json("ground-summary.json", summary)

    # ---------- the seventh pass: the flats the towns name, the 1943 mussel survey, rough bottom for urchins ----------
    PULLED7 = "2026-12-06"
    pt_ll = [(float(q["lat"]), float(q["lon"])) for q in points]

    def near_pts(r):
        return [q for q, (la, lo) in zip(points, pt_ll) if haversine_ft(float(r["lat"]), float(r["lon"]), la, lo) <= HALF_MILE_FT]

    latest = {}
    for r in counts:
        if r["year"] == "2024":
            latest[r["flat"]] = [num(r["springClamsPerSqFt"]), num(r["fallClamsPerSqFt"]), num(r["newClamsPerSqFt"])]
    COUNTED_AS = {"Half Moon Cove": "Half Moon Cove", "Williams Island": "Williams (Hallowell) Island", "Marion's Cove": "Marion Cove",
                  "Burnt Cove": "Burnt Cove", "Gleason Cove": "Gleason Cove"}
    flat_rows, eastport_near = [], set()
    for r in town_flats:
        near = near_pts(r) if r["lat"] else []
        if r["town"] == "Eastport":
            eastport_near.update(id(q) for q in near)
        c = latest.get(COUNTED_AS.get(r["flat"], ""), [None, None, None])
        flat_rows.append([r["flat"], r["town"], num(r["lat"]), num(r["lon"]), r["placedBy"], r["tags"], r["whatTheTownSays"], int(r["year"]),
                          acres(sum(1 for q in near if q["clams"] == "A")) if near else None,
                          acres(sum(1 for q in near if q["clams"] == "B")) if near else None] + c)
    tag_count = Counter(t for r in town_flats for t in r["tags"].split("; "))
    by_name = {r[0]: r for r in flat_rows}
    write_json("clam-flats-the-towns-name.json", {
        "what": "The clam flats the bay's towns single out by name: the ones their diggers work hardest, the ones thick with seed clams, and the ones a town has shut for a spell to rest. The nearest thing found to a flat-by-flat account of where the clams are. Kept as facts about the flats, not as rules. Not used by the site, and A and B are unchanged.",
        "pulled": PULLED7,
        "how": "Each flat is pinned to its name on the federal list of place names, or to a road on OpenStreetMap, and the clam ground within half a mile of the pin is added up. One pin stands for a whole cove, so the acres are rough. A pin marked loose is a best guess. Six flats could not be pinned at all and one lies outside the shore data.",
        "columns": ["flat", "town", "lat", "lon", "placedBy", "tags", "whatTheTownSays", "year", "clamAAcresWithinHalfMile", "clamBAcresWithinHalfMile",
                    "spring2024ClamsPerSqFt", "fall2024ClamsPerSqFt", "newClams2024PerSqFt"],
        "flats": flat_rows,
        "flatsByTag": dict(tag_count.most_common()),
        "placed": sum(1 for r in town_flats if r["lat"]), "notPlaced": sum(1 for r in town_flats if not r["lat"]),
        "eastport": {
            "note": "Eastport's 2023 plan is the only one that says which flats carry the clams. Its pins lie close together round the west side of Moose Island; the acres are the clam ground within half a mile of any of them, counted once.",
            "clamAAcres": acres(sum(1 for q in points if id(q) in eastport_near and q["clams"] == "A")),
            "clamBAcres": acres(sum(1 for q in points if id(q) in eastport_near and q["clams"] == "B")),
            "commercialDiggers": "six to ten who live in the town; no more than three full time",
            "predators": "green crabs and moon snails",
            "seed": "Seed clams grow slowly on the island. The town means to move seed from high on the beach to lower down.",
        },
        "blocksNearANamedFlat": sum(1 for r in block_rows if r["townClamFlat"]),
        "whatItMeans_ourReading": [
            f"Eastport says where its clams are. Four flats take most of the digging: Mathews Island, Toll Bridge, Carrying Place Cove and Broad Cove. Five are thick with seed: Carrying Place Cove, Broad Cove, Half Moon Cove, Harris Point Cove and a sand bar reached by boat.",
            f"Broad Cove is worked hard, yet it lies outside the clam areas drawn in 2010, so our table has only B ground there ({by_name['Broad Cove'][9]} acres within half a mile). Read it as A.",
            f"The township's flats in Dennys Bay and Whiting Bay are mostly B in our table for the same reason: nobody drew them in 2010. Williams Island has {by_name['Williams Island'][8]} acres of A and {by_name['Williams Island'][9]} of B within half a mile. They are dug: the township shut them to rest them.",
            "The flats with counts are flats the township shut. Williams Island, Marion's Cove and Burnt Cove were closed to digging from June 2022, and in 2024, two years on, they held 0 to 3 clams a square foot.",
            "Lubec, Pembroke, Perry and Whiting name no flats in their plans. Lubec lands the most clams by far, and nothing found says which of its flats they come from.",
        ],
        "sources": [["Eastport shellfish management plan, 2023", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/ordinances/Eastport%20Shellfish%20Management%20Plan%202023.pdf"],
                    ["Washington County unorganized territory, conservation closures, May 2022", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/ordinances/WashCtyUT%20Conservation%20Closure.pdf"],
                    ["Pembroke conservation closures, June 2019", "https://www11.maine.gov/dmr/sites/maine.gov.dmr/files/ordinances/Pembroke-PerryCCapprovalletter7-1-19.pdf"],
                    ["Pembroke and Perry conservation closure map, June 2019", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/ordinances/PembPerryConservationClosureMap06-20-19.pdf"],
                    ["Lubec conservation closure map", "https://www.maine.gov/dmr/sites/maine.gov.dmr/files/inline-files/Lubec%20CC%20Map.pdf"],
                    ["Place names (US Geological Survey, Geographic Names Information System)", "https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer"],
                    ["Roads: OpenStreetMap contributors, through Nominatim", "https://nominatim.openstreetmap.org/"]],
    })

    low_hard = lambda q: q["band"] in LOW and (q["group"] in HARD or q["group"] in COARSE)
    bed_rows, bed_near = [], set()
    for r in beds_1943:
        near = near_pts(r) if r["lat"] else []
        bed_near.update(id(q) for q in near)
        ma = [q for q in near if q["mussels"] == "A"]
        bed_rows.append([r["place"], r["todaysName"], num(r["lat"]), num(r["lon"]), r["placedBy"], r["whatTheSurveyFound"]] +
                        ([acres(len(ma)), acres(sum(1 for q in near if q["mussel"] and q["band"] in LOW)),
                          acres(sum(1 for q in ma if q["photoLook"] == "pale and smooth")), acres(sum(1 for q in near if low_hard(q)))] if near else [None] * 4))
    bed = {r[0]: r for r in bed_rows}
    mussel_a = [q for q in points if q["mussels"] == "A"]
    pen = [q for q in points if q["area"] == "Pennamaquan"]
    write_json("mussel-beds-1943.json", {
        "what": "Where a federal survey found mussel beds in and beside Cobscook Bay in October 1943, set against our mussel ground. The only survey of the bay's mussels done on foot that we found. Not used by the site, and A and B are unchanged.",
        "pulled": PULLED7,
        "survey": {
            "when": "October 1943",
            "printed": "Commercial Fisheries Review, September 1949 (US Fish and Wildlife Service)",
            "how": "Beds near the low-tide line were walked at low tide or rowed round, their area measured off a chart, and samples washed and measured. Mussels 2 inches long and over counted as market size.",
            "found": "Mussel beds were not abundant. Five places had small patches; the largest bed was in Lubec Narrows; a seventh place is in the table with no word on its size. The whole Eastport and Lubec section held under 26 acres of mussel flats, and mussels over 2 inches were so scarce that no bed was worth working.",
            "acresOfMusselFlatInTheSection": "under 26",
            "bushelsCounted": "none: every bed is marked as too short of market-size mussels to estimate",
            "nextDoor": "From Jonesboro to Lubec the survey was not carried through, because wardens and fishermen said mussels there were too few for a fishery.",
        },
        "how": "Each place is pinned to its name on the federal list of place names where it has one. Jim Island is not on today's maps; the survey's own map draws it just south of Spectacle Island, where Goose Island is. Leadurny Point is not on today's maps either. The ground within half a mile of each pin is added up.",
        "columns": ["place", "todaysName", "lat", "lon", "placedBy", "whatTheSurveyFound", "musselAAcresWithinHalfMile", "in2010MusselBedLowOnShoreAcres",
                    "musselALooksBareIn2009PhotoAcres", "rockOrCoarseGroundLowOnShoreAcres"],
        "places": bed_rows,
        "ourMusselGround": {
            "aAcres": acres(len(mussel_a)),
            "aAcresWithinHalfMileOfA1943Bed": acres(sum(1 for q in mussel_a if id(q) in bed_near)),
            "aAcresInThePennamaquanStretch": acres(sum(1 for q in pen if q["mussels"] == "A")),
            "blocksNearA1943Bed": sum(1 for r in block_rows if r["musselBed1943"]),
        },
        "whatItMeans_ourReading": [
            f"Mussels were scarce here even in 1943: under 26 acres of beds, few mussels over 2 inches. Our mussel A ground is {acres(len(mussel_a))} acres, because the 2010 sketches take in whole bays. Expect patches, not beds.",
            f"Two of the 1943 patches, Long Island and Scrub Island, lie inside the South Bay mussel area drawn in 2010 ({bed['Scrub Island'][6]} acres of A within half a mile of Scrub Island, {bed['Long Island'][6]} of Long Island). The leading mussel blocks round Scrub Island showed bare flat in the 2009 photos. So the patches are small: look along the two islands' own shores, not across the flat.",
            "Three of the 1943 beds lie off the west side of Eastport: by the bridge onto Moose Island, Spectacle Island and Goose Island. The 2010 map has next to no mussel bed there, so our table has about 1 acre of mussel ground there. The ground low on the shore is boulders and coarse flat.",
            "The largest bed in 1943 was in Lubec Narrows, just outside the shore data.",
            "A small patch was on the Pennamaquan River near West Pembroke; the 2010 map has mussel ground on that stretch too.",
            "It is 83 years old, and beds come and go. Read it as where mussels have held on, and how few there were.",
        ],
        "sources": [["The mussel resources of the North Atlantic region, part 1 (Commercial Fisheries Review, September 1949)", "https://spo.nmfs.noaa.gov/sites/default/files/pdf-content/mfr1191.pdf"],
                    ["Place names (US Geological Survey, Geographic Names Information System)", "https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer"]],
    })

    urchin_a = [q for q in points if q["urchins"] == "A"]
    stretch = defaultdict(lambda: [0, 0])
    for q in urchin_a:
        k = q["area"] or q["town"]
        stretch[k][0] += 1
        stretch[k][1] += 1 if rough_urchin(q) else 0
    eye_rough = {}
    for verdict in ("fits", "possible", "doubtful", "cannot tell"):
        v = [blk[(e["row"], e["col"])] for e in eye_rows if e["food"] == "urchins" and e["byEye"] == verdict]
        if v:
            eye_rough[verdict] = {"blocks": len(v), "usualShareRoughPct": round(100 * sum(r["urchinsARoughAcres"] / r["urchinsAAcres"] for r in v) / len(v))}
    old_rank = {(r["row"], r["col"]): i for i, r in enumerate(sorted((r for r in block_rows if r["urchinsAAcres"] > 0), key=lambda r: -r["urchinsAAcres"]), 1)}
    rough_top = sorted((r for r in block_rows if r["urchinsARoughAcres"] > 0), key=lambda r: (-r["urchinsARoughAcres"], old_rank[(r["row"], r["col"])]))[:20]
    under = [q for q in urchin_a if q["photoLook"] == "under water" and q["roughnessFt"] != ""]
    write_json("urchin-rough-ground.json", {
        "what": "Urchin A ground sorted by how rough the bed is. Urchins want rock; much of the urchin ground was under water in the 2009 photos, so the photos could not say what it is. Roughness on the laser survey can. Not used by the site, and A and B are unchanged.",
        "pulled": PULLED7,
        "how": f"Rough means the bed's height varies by more than {ROUGH_FT} ft inside a 110 ft patch once a smooth curve is taken out, on the 2022 laser survey as held (22 ft cells), and the 2009 photo does not show bare pale flat there. Worked out from data already held (ourArithmetic).",
        "urchinAAcres": acres(len(urchin_a)),
        "roughAcres": acres(sum(1 for q in urchin_a if rough_urchin(q))),
        "underWaterInThePhoto": {"acres": acres(len(under)), "pctRough": round(100 * sum(1 for q in under if q["roughnessFt"] > ROUGH_FT) / len(under))},
        "againstTheEye": {"note": "The 24 leading urchin blocks, by what the 2009 photo showed by eye, and the share of each block's urchin ground that is rough. The two agree: blocks that showed rock are rough, blocks that showed pale sand or mud are not.", **eye_rough},
        "roughAcresBySaltAtTheNearestStation": {b: round(sum(r["urchinsARoughAcres"] for r in block_rows if salt_band(r) == b), 1) for b in SALT_BANDS},
        "byStretch": {"columns": ["stretch", "urchinAAcres", "roughAcres", "pctRough"],
                      "rows": [[k, acres(v[0]), acres(v[1]), round(100 * v[1] / v[0])] for k, v in sorted(stretch.items(), key=lambda kv: -kv[1][1])]},
        "leadersByRoughGround": {
            "note": "The 20 blocks with the most rough urchin ground. rankByAAcres is where the block stood before.",
            "columns": ["row", "col", "lat", "lon", "town", "area", "urchinAAcres", "roughAcres", "rankByAAcres", "byEye", "saltLowTenth", "peakCurrentKnots"],
            "rows": [[r["row"], r["col"], r["_lat"], r["_lon"], r["town"], r["area"], r["urchinsAAcres"], r["urchinsARoughAcres"], old_rank[(r["row"], r["col"])],
                      by_eye.get(("urchins", r["row"], r["col"]), {}).get("byEye", "not looked at"), r["saltLowTenth"], r["peakCurrentKnots"]] for r in rough_top],
        },
        "finerSurveyTilesTried": "The depth map's source tiles have 13 ft cells. Roughness from them told rock from flat about as well as the 22 ft figure (0.80 against 0.79 on a score where 1 is perfect and 0.5 a coin toss), and they hold no survey at all under 60% of South Bay's points. So they were not added. The 3 ft survey itself is still the one that would do better.",
        "whatItMeans_ourReading": [
            "A little over half the urchin A ground is rough. The rest is smooth, or shows as bare pale flat: more likely sand or mud than rock.",
            "Dennys Bay, Whiting Bay, East Bay and The Falls are mostly rough. South Bay, Johnson Bay and the Pennamaquan are mostly not.",
            "The leading blocks change. Blocks in Dennys Bay, Johnson Bay and at The Falls lead on rough acres. The three that led on acres, two in South Bay and one in the Pennamaquan, have next to no rough ground.",
            "Salt cuts it further, since urchins do badly in freshened water. " + (lambda v: f"Of the rough ground, {v[SALT_BANDS[0]]} acres lie where the water stays salty, {v[SALT_BANDS[1]]} where it dips and {v[SALT_BANDS[2]]} where it goes fresh at times. The rest has no station within a mile.")({b: round(sum(r["urchinsARoughAcres"] for r in block_rows if salt_band(r) == b), 1) for b in SALT_BANDS}) + " The leading Dennys Bay blocks sit in water that dips to 25.",
            "Rough means rock is likely. It does not mean urchins are there. Only the state's dive counts or a look in the water can say that.",
        ],
    })

    # ---------- the eighth pass: newer low-tide pictures, the shore at low tide in 2026, ice in February 2026 ----------
    PULLED8 = "2026-12-06"
    D010 = ("dries 0-3", "dries 3-6", "dries 6-10")
    ALL_BANDS = ("2-3", "1-2", "0-1", "dries 0-3", "dries 3-6", "dries 6-10", "dries 10-15", "dries 15+")
    LOOKS26 = ("seaweed", "bare and pale", "bare and dark", "in between", "under water")
    pct = lambda part, whole: round(100 * part / whole) if whole else None

    def look_shares(sel):
        c = Counter(q["look2026"] for q in points if sel(q)); tot = sum(c.values())
        return {k: pct(c[k], tot) for k in LOOKS26}

    lead_vs = {}
    for food in ("clams", "mussels", "periwinkles", "urchins"):
        top = sorted((r for r in block_rows if r[f"{food}AAcres"] > 0), key=lambda r: -r[f"{food}AAcres"])[:25]
        groups = defaultdict(Counter)
        for r in top:
            v = by_eye.get((food, r["row"], r["col"]), {}).get("byEye", "not looked at")
            groups[v].update(q["look2026"] for q in r["_ps"] if q[food] == "A")
        lead_vs[food] = {v: {k: pct(c[k], sum(c.values())) for k in LOOKS26} for v, c in groups.items()}

    peri_rank = {(r["row"], r["col"]): i for i, r in enumerate(sorted((r for r in block_rows if r["periwinklesAAcres"] > 0), key=lambda r: -r["periwinklesAAcres"]), 1)}
    peri_top = sorted((r for r in block_rows if r["periwinklesASeaweed2026Acres"] > 0), key=lambda r: (-r["periwinklesASeaweed2026Acres"], peri_rank[(r["row"], r["col"])]))[:15]

    def white(q, day):
        return q["icedFeb2026"] == "both days" or (q["icedFeb2026"] == "one day" and day == "either")
    by_day = {}
    for d in ("feb09", "feb24"):
        by_day[d] = []
        for q, st in zip(points, sat):
            g, sw = int(st[d + "Green"]), int(st[d + "Swir"])
            by_day[d].append(g > 2000 and (g - sw) / (g + sw) > 0.4)
    stretch_ice = []
    for k in sorted({q["area"] or q["town"] for q in points}):
        idx = [i for i, q in enumerate(points) if (q["area"] or q["town"]) == k and q["band"] in D010]
        if len(idx) >= 200:
            stretch_ice.append([k, len(idx), pct(sum(by_day["feb09"][i] for i in idx), len(idx)), pct(sum(by_day["feb24"][i] for i in idx), len(idx)),
                                pct(sum(1 for i in idx if points[i]["icedFeb2026"]), len(idx))])
    stretch_ice.sort(key=lambda r: -r[4])
    ice_by_band = [[b, pct(sum(1 for q in points if q["band"] == b and q["icedFeb2026"]), sum(1 for q in points if q["band"] == b))] for b in ALL_BANDS]
    iced_a = {f: acres(sum(1 for q in points if q[f] == "A" and q["icedFeb2026"])) for f in ("clams", "mussels", "periwinkles", "urchins")}
    pen_clam = acres(sum(1 for q in points if q["clams"] == "A" and q["icedFeb2026"] and q["area"] == "Pennamaquan"))
    pen_clam_all = acres(sum(1 for q in points if q["clams"] == "A" and q["area"] == "Pennamaquan"))
    s_ice = {r[0]: r for r in stretch_ice}
    shares = {f: look_shares(lambda q, f=f: q[f] == "A") for f in ("clams", "mussels", "periwinkles", "urchins")}
    low2 = [q for q in points if q["band"] in ("dries 0-3", "dries 3-6")]
    dark_in = [q["look2026"] == "bare and dark" for q in low2 if q["mussel"]]
    dark_out = [q["look2026"] == "bare and dark" for q in low2 if not q["mussel"]]
    dark_in_pct, dark_out_pct = round(100 * sum(dark_in) / len(dark_in), 1), round(100 * sum(dark_out) / len(dark_out), 1)
    write_json("satellite-2026.json", {
        "what": "Two checks from above. First, whether any air photos newer than 2009 caught the bay at low tide: none did. Second, the European Sentinel-2 satellite's pictures of the bay at four low tides in 2026, read at every shore point: two in November and December for what the shore looks like now, with a true infrared band that tells seaweed from bare ground, and two in February for ice. Not used by the site, and A and B are unchanged.",
        "pulled": PULLED8,
        "newerAirPhotos": {
            "note": "The federal farm photos (NAIP) are flown every two or three years in summer around midday, and the newer ones carry a true infrared band. Each flight over the bay was checked against the tide that day. None caught it low.",
            "columns": ["year", "flownOn", "eastportTideThatDay", "whatThePhotosShow"],
            "rows": [
                ["2006 to 2009", "summer", "not checked", "no infrared; the one stretch looked at shows the bays full"],
                ["2011", "Aug 31; Sep 12; Sep 17", "morning lows at 7:01 am; 5:33 am; 8:40 am", "no infrared in the state's copy, which would not draw close up"],
                ["2013", "Aug 21; Sep 9; Sep 20", "high water near midday on Aug 21 and Sep 20", "the bays full"],
                ["2015", "Jul 3", "high water at 12:31 pm", "the bays full"],
                ["2018", "Jul 12; Jul 20", "Jul 12: high water at 10:39 am; Jul 20: low water at 11:51 am", "read by infrared against the depth map: the water stood about 8 to 12 ft above low tide in every frame, the Jul 20 ones included"],
                ["2021", "Jul 11", "high water at 12:47 pm", "the bays full"],
            ],
            "verdict": "The 2009 photos remain the only air photos of the bay at low tide.",
        },
        "scenes": {
            "columns": ["date", "timeUtc", "minutesAfterEastportLow", "eastportLowFt", "cloudOverTheTile"],
            "rows": [["2026-11-01", "15:30", 63, 1.8, 0.01], ["2026-12-01", "15:30", 15, 1.5, 0.0],
                     ["2026-02-09", "15:30", 10, 2.3, 0.08], ["2026-02-24", "15:30", 30, 0.6, 0.03]],
            "note": "Low tide comes up to 77 minutes later in the inner bay, so the inner bay was at or near low water in each. Heights are above the chart's zero at Eastport.",
        },
        "how": "Each point is read as the average of the 3 by 3 pixels round it (pixels are 33 ft; the 3 by 3 is about 100 ft across). Short-wave infrared under 200 on both November and December days is water; over 250 on both is bare of water. On the bare ground, greenness (infrared against red) of 0.40 or more is seaweed, under 0.30 is bare, pale if bright and dark if dim. In February, ground bright in green and dark in short-wave infrared is snow or ice. Values are the satellite's reflectance times 10,000, before any correction for the air.",
        "underWaterByBand": {"columns": ["band", "underWaterPct", "inBetweenPct"],
                             "rows": [[b, pct(sum(1 for q in points if q["band"] == b and q["look2026"] == "under water"), sum(1 for q in points if q["band"] == b)),
                                       pct(sum(1 for q in points if q["band"] == b and q["look2026"] == "in between"), sum(1 for q in points if q["band"] == b))] for b in ALL_BANDS]},
        "againstTheMaps": {
            "note": "Drying ground from 0 to 10 ft above low tide: the share of each kind that showed as seaweed, and as bare pale ground, in 2026.",
            "columns": ["kind", "points", "seaweedPct", "barePalePct"],
            "rows": [[label, len(sel), pct(sum(1 for q in sel if q["look2026"] == "seaweed"), len(sel)), pct(sum(1 for q in sel if q["look2026"] == "bare and pale"), len(sel))]
                     for label, sel in [(lab, [q for q in points if q["band"] in D010 and test(q)]) for lab, test in (
                         ("wetlands map: seaweed bed", lambda q: q["wetlandsMap"] == "seaweed bed"), ("wetlands map: mud", lambda q: q["wetlandsMap"] == "mud"),
                         ("shore map: ledge", lambda q: q["ground"] == "ledge"), ("shore map: boulder ramp", lambda q: q["ground"] == "boulder ramp"),
                         ("shore map: mud flat", lambda q: q["ground"] == "mud flat"), ("shore map: algal flat", lambda q: q["ground"] == "algal flat"),
                         ("2009 photo: dark or rough", lambda q: q["photoLook"] == "dark or rough"), ("2009 photo: pale and smooth", lambda q: q["photoLook"] == "pale and smooth"))]]},
        "aGroundBy2026LookPct": shares,
        "leadingBlocksBy2026LookPct": {"note": "A ground in the 25 leading blocks for each food, grouped by what the 2009 photo showed by eye.", **lead_vs},
        "periwinkleLeadersBySeaweedIn2026": {
            "note": "The 15 blocks with the most periwinkle A ground that showed as seaweed in 2026. rankByAAcres is where each stood before.",
            "columns": ["row", "col", "lat", "lon", "town", "area", "periwinkleAAcres", "seaweed2026Acres", "rankByAAcres"],
            "rows": [[r["row"], r["col"], r["_lat"], r["_lon"], r["town"], r["area"], r["periwinklesAAcres"], r["periwinklesASeaweed2026Acres"], peri_rank[(r["row"], r["col"])]] for r in peri_top]},
        "iceFebruary2026": {
            "note": "Drying ground from 0 to 10 ft above low tide, at the low tides of Feb 9 and Feb 24, 2026: the share that was snow or ice. Land all round was under snow on both days.",
            "byStretch": {"columns": ["stretch", "points", "feb09Pct", "feb24Pct", "eitherDayPct"], "rows": stretch_ice},
            "byBandEitherDayPct": dict(ice_by_band),
            "aAcresIcedEitherDay": iced_a,
            "pennamaquanClamA": {"acres": pen_clam_all, "icedAcres": pen_clam},
        },
        "whatItMeans_ourReading": [
            "No newer air photo shows the bay at low tide. The 2009 photos stay the best close look, and the satellite is the only look since.",
            f"The clam flats are still bare flats. In 2026 {shares['clams']['bare and pale']}% of the clam A ground showed as bare pale ground and {shares['clams']['seaweed']}% as seaweed.",
            f"The periwinkle shores are still weedy. {shares['periwinkles']['seaweed']}% of the periwinkle A ground showed as seaweed, against {shares['clams']['seaweed']}% of the clam ground.",
            f"Mussel beds cannot be told apart at 33 ft a pixel. Dark bare ground, which is how a bed would show, is rare: {dark_in_pct}% of the lowest drying ground inside the 2010 beds and {dark_out_pct}% outside them. Half the mussel A ground was under water at these lows, which were not the lowest.",
            f"Urchin ground is under water, as it should be: {shares['urchins']['under water']}% of it.",
            f"Ice in February 2026 kept to the top of the shore and to the Pennamaquan. Across the bay the low and middle shore was mostly bare of ice at low tide; in the Pennamaquan stretch {s_ice['Pennamaquan'][2]}% and {s_ice['Pennamaquan'][3]}% of it was iced on the two days. Whiting Bay was {s_ice['Whiting Bay'][2]}% iced on Feb 9.",
            f"So in a cold winter, count on the outer flats. {pen_clam} of the Pennamaquan's {pen_clam_all} acres of clam A ground was iced on one day or both; across the bay {iced_a['clams']} acres of clam A were.",
            "One winter only. A colder one would freeze more.",
        ],
        "sources": [["Sentinel-2 Level-1C, through Esri's Sentinel-2 image service (Copernicus data, European Space Agency)", "https://sentinel.arcgis.com/arcgis/rest/services/Sentinel2/ImageServer"],
                    ["NAIP air photos, as kept by the state", "https://gis.maine.gov/image/rest/services/NAIP"],
                    ["NAIP 2021 air photos (US Geological Survey)", "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer"],
                    ["Tide predictions, Eastport 8410140 (NOAA)", "https://tidesandcurrents.noaa.gov/stationhome.html?id=8410140"]],
    })

    print("points", len(points), "blocks", len(body), "points outside any block", missed)
    for food, v in foods.items():
        print(food, "A", v["aAcres"], "B", v["bAcres"], "A closed", v["aAcresInClosedWater"], "blocks", v["blocksWithA"])


if __name__ == "__main__":
    main()
