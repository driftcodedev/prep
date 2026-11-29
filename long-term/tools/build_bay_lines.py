"""Build spot-data/bay-lines.csv: what the USGS elevation survey shows on the line across each of the 123 bay spots.

The bay spots were found on the depth map, whose cells are about 7 m across. The elevation survey has 1 m cells and sees
the ground wherever the tide was out when it was flown, so it checks the depth map at each spot.

Reads raw/bay_lines_raw.txt (read in a browser; the method is in tools/net_spot_browser_survey.js), bay-narrows.csv
and the depth map's value tiles. Writes bay-lines.csv. Run it before build_spot_water.py, which takes the bed from here.

Run:  python3 long-term/tools/build_bay_lines.py
"""
import csv, math, re
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"

Z, X0, X1, Y0, Y1 = 14, 5132, 5143, 5895, 5906    # the depth map's value tiles
NAVD_ABOVE_ZERO_M = 3.029                          # NAVD88 above the depth map's zero (Eastport's low water), as build_depth.py uses
HIGH_CM = 270                                      # Eastport's average high water, cm above NAVD88
M_FT = 3.28084
LAND_SHARE = 50                                    # percent of the line between the mapped banks above average high water that makes a spot "land"


NET_REACH_FT = 38                                  # the hoop net with its two wings


def against(says, seen_m, map_m):
    """How the depth map stands against the survey at one spot."""
    if says != "water":
        return "depth map has water where the survey has ground"
    if not map_m:
        return "depth map has no water at that tide"
    k = seen_m / map_m
    return "agree" if 0.8 <= k <= 1.25 else "depth map shows more water" if k < 0.8 else "depth map shows less water"


def ft(cm):
    """cm above NAVD88 -> feet above the depth map's zero."""
    return round((cm / 100 + NAVD_ABOVE_ZERO_M) * M_FT, 1)


def load_grid():
    g = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), np.uint8)
    for x in range(X0, X1 + 1):
        for y in range(Y0, Y1 + 1):
            f = ROOT / "data" / "depth" / "v" / str(x) / f"{y}.png"
            if f.exists():
                g[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = np.array(Image.open(f))
    c = g.astype(np.float32)
    depth = np.where(c <= 40, -c * 0.5, np.where(c <= 160, (c - 41) * 0.5, np.where(c <= 230, 60 + (c - 161) * 2, 200 + (c - 231) * 10)))
    bed = -depth
    bed[g == 0] = np.nan
    return bed


def rc(lat, lon):
    n = 2 ** Z
    x = (lon + 180) / 360 * n
    r = math.radians(lat)
    y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n
    return int((y - Y0) * 256), int((x - X0) * 256)


def read_raw():
    line = [l for l in (RAW / "bay_lines_raw.txt").read_text().splitlines() if l.startswith("LINE ")][0][5:].strip()
    recs = line.split(";")
    ints = [int(m) for r in recs for m in re.findall(r"-?\d+", r)]
    assert (len(recs), len(ints), sum(ints), line.count("x")) == (123, 1890, 176557, 126), "bay_lines_raw.txt does not match its check line"
    out = []
    for r in recs:
        v = r.split(",")
        n = lambda s: None if s == "x" else int(s)
        runs = [tuple(int(p) for p in w.split(":")) for w in v[13].split("/") if w]
        out.append(dict(low=int(v[0]), lowAt=int(v[1]), high=int(v[2]), lineLow=int(v[3]), lineLowAt=int(v[4]), frm=int(v[5]), to=int(v[6]),
                        hwA=n(v[7]), hwB=n(v[8]), a15=n(v[9]), a30=n(v[10]), b15=n(v[11]), b30=n(v[12]), runs=runs))
    return out


ABOVE = ("12/22 0/24 0/26 0/28 0/30 28/30 2/32 0/36 0/42 44/44 32/48 24/50 6/52 14/60 0/68 0/70 24/70 0/74 74/74 0/76 8/78 0/80 2/92 0/98 0/98 0/100 66/100 0/110 "
         "94/112 0/114 0/116 0/118 114/120 6/122 0/124 2/124 4/128 46/130 2/132 0/134 0/134 0/136 0/142 10/144 6/150 0/152 2/156 0/156 0/158 8/160 4/160 0/160 0/160 "
         "0/164 0/164 0/176 0/178 0/183 12/186 12/189 3/192 0/204 0/204 0/207 0/210 0/210 6/210 0/210 0/213 9/216 3/219 0/219 0/222 0/222 0/225 9/234 0/234 0/234 "
         "3/237 0/237 0/237 15/240 0/243 0/243 0/243 0/246 3/249 0/249 6/252 6/252 0/252 45/255 18/258 0/258 0/258 3/258 0/264 0/264 0/267 0/267 0/273 0/273 0/276 "
         "15/279 0/279 3/279 0/282 0/285 0/285 3/288 21/294 3/294 0/294 0/294 0/297 0/300 297/303 0/303 0/303 3/306 15/306 0/306 0/306")
# For each bay row: metres of readings between the mapped banks that stand at or above average high water / metres of readings between the banks.
# Read from the same lines in the same browser session; the two numbers add up to 23660 over the 123 rows.


def build():
    bay = list(csv.DictReader(open(OUT / "bay-narrows.csv", encoding="utf-8")))
    raw = read_raw()
    above = [tuple(int(p) for p in w.split("/")) for w in ABOVE.split()]
    assert len(above) == 123 and sum(a + b for a, b in above) == 23660
    bed = load_grid()
    h, w = bed.shape
    levels = sorted({lv for r in raw for lv, f, t in r["runs"] if t - f >= 20})       # the tide levels the flights caught
    rows = []
    for b, r, (land_m, span_m) in zip(bay, raw, above):
        a, c = int(b["toBankA_m"]), int(b["toBankB_m"])
        inside = [(lv, max(f, -c), min(t, a)) for lv, f, t in r["runs"] if min(t, a) >= max(f, -c)]
        at_low = [x for x in inside if x[0] == r["low"]]
        water_m = sum(t - f for lv, f, t in at_low)
        low_is_water = bool(at_low) or r["low"] in levels
        land_pct = round(100 * land_m / span_m)
        if r["low"] >= HIGH_CM or land_pct >= LAND_SHARE:
            says = "land"
        elif low_is_water:
            says = "water"
        else:
            says = "dries at low tide"
        # the whole width of the water the flight caught at that level, and what the depth map has under water at the same tide
        seen = [(f, t) for lv, f, t in r["runs"] if lv == r["low"]] if low_is_water else []
        seen_m = sum(t - f for f, t in seen)
        runs_off = any(f == r["frm"] or t == r["to"] for f, t in seen)
        map_m = ""
        if low_is_water:
            bearing = int(b["lineBearingDeg"])
            ux, uy = math.sin(math.radians(bearing)), math.cos(math.radians(bearing))
            kx, ky = math.cos(math.radians(44.9)) * 111320, 111132
            n = 0
            for d in range(r["frm"], r["to"] + 1):
                rr, cc = rc(float(b["lat"]) + uy * d / ky, float(b["lon"]) + ux * d / kx)
                if 0 <= rr < h and 0 <= cc < w and bed[rr, cc] < ft(r["low"]):
                    n += 1
            map_m = n
        # the nearest water on the line, for spots where none lies between the banks
        beside = ""
        tidal = [(f if f > 0 else t if t < 0 else 0) for lv, f, t in r["runs"] if lv in levels]
        if says != "water" and tidal:
            beside = min(tidal, key=abs)
        hw_w = "" if r["hwA"] is None or r["hwB"] is None else round((r["hwA"] - r["hwB"]) * M_FT)
        rise = lambda v: "" if v is None else round(v / 100 * M_FT, 1)
        map_bed = -float(b["lowTideFt"])
        rows.append(dict(
            id=b["id"], lat=b["lat"], lon=b["lon"], surveySays=says,
            lowestBetweenBanksFt=ft(r["low"]), lowestIs="water" if low_is_water else "ground", lowestFromSpotM=r["lowAt"],
            waterSeenBetweenBanksM=water_m if low_is_water else 0,
            waterWidthSeenM=seen_m if low_is_water else "", waterRunsOffTheLine=("yes" if runs_off else "no") if low_is_water else "",
            netShareOfWaterSeenPct=min(100, round(100 * NET_REACH_FT / (seen_m * M_FT))) if seen_m else "",
            depthMapWidthAtThatTideM=map_m,
            depthMapAgainstSurvey=against(says, seen_m, map_m),
            highestBetweenBanksFt=ft(r["high"]), landBetweenBanksPct=land_pct,
            nearestWaterOnLineFromSpotM=beside,
            lowestOnLineFt=ft(r["lineLow"]), lowestOnLineFromSpotM=r["lineLowAt"], lineFromM=r["frm"], lineToM=r["to"],
            highWaterWidthFt=hw_w, highWaterWidthRunsOffTheLine="yes" if hw_w == "" else "no", mappedWidthFt=b["channelFt"],
            bankARise15mFt=rise(r["a15"]), bankARise30mFt=rise(r["a30"]), bankBRise15mFt=rise(r["b15"]), bankBRise30mFt=rise(r["b30"]),
            depthMapBedFt=map_bed, surveyAboveDepthMapFt="" if low_is_water else round(ft(r["low"]) - map_bed, 1)))
    with open(OUT / "bay-lines.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=list(rows[0]))
        wr.writeheader()
        wr.writerows(rows)
    return rows, levels


if __name__ == "__main__":
    rows, levels = build()
    from collections import Counter
    print(len(rows), "rows;", dict(Counter(r["surveySays"] for r in rows)), "; tide levels caught, ft:", [ft(l) for l in levels])
