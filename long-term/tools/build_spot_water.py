"""Build spot-data/spot-water.csv: the way by water to each net spot, how long each tide covers it, and the ground to cross at low tide.

Everything here is our arithmetic on files already in the repo:
  - the depth map's value tiles (data/depth/v, NOAA BlueTopo, about 7 m cells, feet against average low tide),
  - the two spot tables (bay-narrows.csv, stream-stations.csv),
  - NOAA's predicted high and low tides at Eastport for spring 2027 (raw/tides_eastport_2027_raw.txt),
  - NOAA's tidal datums for its four other stations inside the bay (TIDE_STATIONS below, read 2026-11-28),
  - bed heights from the elevation survey (stream-sections.csv, written by build_stream_beds.py, and bay-lines.csv,
    written by build_bay_lines.py: run those two first).

It writes spot-water.csv and water-and-tide.json, and survey-narrows-water.csv when survey-narrows.csv is there
(build_survey_narrows.py writes that one: run it first too).

Run:  python3 long-term/tools/build_spot_water.py
"""
import csv, json, math
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"

Z, X0, X1, Y0, Y1 = 14, 5132, 5143, 5895, 5906    # the depth map's value tiles
PIX_M = 40075016.686 * math.cos(math.radians(44.89)) / 2 ** Z / 256
MI = 1609.344
HIGH_FT = 18.8                                     # average high tide, as data/net-depth uses
NET_FT, HIDE_FT = 3, 5                             # water to cover the 3 ft net; water to hide it by 2 ft
MOUTH = (44.88793, -66.99565)                      # mid-channel off Estes Head, Eastport: where we start counting
ON_ROUTE_MI = 0.1                                  # a bay spot is "on the way" when passing it adds this much or less

LAUNCHES = [("Pennamaquan River Boat Launch, Pembroke", 44.92428, -67.12816), ("Pembroke, head of tide (tidal slipway)", 44.95324, -67.16043),
            ("Whiting Bay carry-in (tidal canoe launch)", 44.85734, -67.14794), ("Johnson Bay Boat Launch, Lubec", 44.86246, -66.98384),
            ("Eastport, Deep Cove side (tidal slipway)", 44.90714, -67.01613), ("Perry (slipway)", 44.94955, -67.03834),
            ("Leighton Neck, Pembroke (slipway)", 44.89752, -67.11277)]
LAUNCHES_OFF_THE_MAP = ["Bucknam Place, Eastport", "Eastport (tidal slipway)", "Perry, Passamaquoddy Bay side (tidal slipway)", "Outer coast, Trescott (tidal slipway)"]
RUN_STREAMS = {"Pennamaquan River": "Pennamaquan", "Dennys River": "Dennys", "Orange River": "OrangeRiver"}

# NOAA tide stations (api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/{id}/datums.json and tidepredoffsets.json).
# Heights are feet above each station's own average lower low water (NOAA's datums minus its MLLW).
# highLaterMin and lowLaterMin: how long after Eastport (NOAA's high and low water intervals, or its offsets for Birch Islands).
TIDE_STATIONS = [
    dict(name="Eastport", id="8410140", lat=44.9046, lon=-66.9829, meanHighFt=18.79, meanLowFt=0.44, meanTideFt=9.62, meanRangeFt=18.35, highLaterMin=0, lowLaterMin=0,
         lowestPredictedFt=-3.46, highestPredictedFt=22.76, measured="1983 to 2001"),
    dict(name="Garnet Point, Pennamaquan River", id="8410715", lat=44.9233, lon=-67.1300, meanHighFt=19.62, meanLowFt=0.45, meanTideFt=10.04, meanRangeFt=19.17, highLaterMin=11, lowLaterMin=14,
         lowestPredictedFt=-3.75, highestPredictedFt=23.89, measured="August to October 1985"),
    dict(name="Coffins Point", id="8410714", lat=44.8700, lon=-67.1083, meanHighFt=17.61, meanLowFt=0.35, meanTideFt=8.98, meanRangeFt=17.27, highLaterMin=31, lowLaterMin=34,
         lowestPredictedFt=-3.06, highestPredictedFt=21.26, measured="August to October 1985"),
    dict(name="Birch Islands", id="8410875", lat=44.8750, lon=-67.1583, highFactor=0.94, lowFactor=0.75, highLaterMin=59, lowLaterMin=73,
         measured="a short record; NOAA predicts it from Eastport with these factors"),
    dict(name="Gravelly Point, Whiting Bay", id="8410864", lat=44.8233, lon=-67.1517, meanHighFt=18.22, meanLowFt=0.32, meanTideFt=9.27, meanRangeFt=17.90, highLaterMin=67, lowLaterMin=77,
         lowestPredictedFt=-2.17, highestPredictedFt=21.06, measured="May to October 2010"),
]
# The depth map has one zero for the whole bay: Eastport's low water. Each station's own zero is its own low water, and inside the bay
# that sits higher or lower. To put a station's tide on the depth map's footing we line up the mean tide levels (our reading: the
# average water level is taken to be the same height all over the bay).
_e = TIDE_STATIONS[0]
for _t in TIDE_STATIONS:
    if "highFactor" in _t:
        _t["meanHighFt"] = round(_t["highFactor"] * _e["meanHighFt"], 2)
        _t["meanLowFt"] = round(_t["lowFactor"] * _e["meanLowFt"], 2)
        _t["meanTideFt"] = round((_t["meanHighFt"] + _t["meanLowFt"]) / 2, 2)
    _t["ownZeroAboveDepthMapZeroFt"] = round(_e["meanTideFt"] - _t["meanTideFt"], 2)
    _t["meanHighAboveDepthMapZeroFt"] = round(_t["meanHighFt"] + _t["ownZeroAboveDepthMapZeroFt"], 2)
    _t["meanLowAboveDepthMapZeroFt"] = round(_t["meanLowFt"] + _t["ownZeroAboveDepthMapZeroFt"], 2)


def load_grid():
    g = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), np.uint8)
    for x in range(X0, X1 + 1):
        for y in range(Y0, Y1 + 1):
            f = ROOT / "data" / "depth" / "v" / str(x) / f"{y}.png"
            if f.exists():
                g[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = np.array(Image.open(f))
    c = g.astype(np.float32)
    depth = np.where(c <= 40, -c * 0.5, np.where(c <= 160, (c - 41) * 0.5, np.where(c <= 230, 60 + (c - 161) * 2, 200 + (c - 231) * 10)))
    bed = -depth                                   # feet above average low tide; negative is always under water
    bed[g == 0] = np.nan
    return bed


def rc(lat, lon):
    n = 2 ** Z
    x = (lon + 180) / 360 * n
    r = math.radians(lat)
    y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n
    return int((y - Y0) * 256), int((x - X0) * 256)


BED = load_grid()
H, W = BED.shape
WET = np.nan_to_num(BED, nan=99) < HIGH_FT          # covered at an average high tide
IDX = -np.ones(BED.shape, np.int32)
IDX[WET] = np.arange(WET.sum())


def graph():
    def edges(dr, dc, w):
        a = IDX[max(0, -dr):H - max(0, dr), max(0, -dc):W - max(0, dc)]
        c = IDX[max(0, dr):H - max(0, -dr), max(0, dc):W - max(0, -dc)]
        m = (a >= 0) & (c >= 0)
        return a[m], c[m], np.full(m.sum(), w, np.float32)
    p = [edges(0, 1, PIX_M), edges(1, 0, PIX_M), edges(1, 1, PIX_M * 2 ** .5), edges(1, -1, PIX_M * 2 ** .5)]
    n = int(WET.sum())
    return coo_matrix((np.concatenate([q[2] for q in p]), (np.concatenate([q[0] for q in p]), np.concatenate([q[1] for q in p]))), shape=(n, n)).tocsr()


G = graph()
SEA_RC = rc(*MOUTH)
MAIN = ndimage.label(WET, structure=np.ones((3, 3)))[0]
MAIN = MAIN == MAIN[SEA_RC]                         # water joined to the bay mouth at high tide
_mr, _mc = np.where(MAIN)
TREE = cKDTree(np.c_[_mr, _mc])


def field(r, c):
    """Metres by water from cell (r, c) to every wet cell."""
    return dijkstra(G, directed=False, indices=[IDX[r, c]])[0]


def snap_deepest(lat, lon, radius_m):
    """The deepest joined-up wet cell within radius_m: the channel rather than the bank."""
    r0, c0 = rc(lat, lon)
    k = int(radius_m / PIX_M) + 1
    best = None
    for r in range(max(0, r0 - k), min(H, r0 + k + 1)):
        for c in range(max(0, c0 - k), min(W, c0 + k + 1)):
            if MAIN[r, c] and math.hypot(r - r0, c - c0) * PIX_M <= radius_m:
                key = (BED[r, c], math.hypot(r - r0, c - c0))
                if best is None or key < best[0]:
                    best = (key, r, c)
    return best and (best[1], best[2])


def snap_nearest(lat, lon):
    """The nearest joined-up wet cell and how far off it is, metres."""
    r0, c0 = rc(lat, lon)
    d, j = TREE.query([r0, c0])
    return (int(_mr[j]), int(_mc[j])), d * PIX_M


def tide_events():
    ev = []
    for e in (RAW / "tides_eastport_2027_raw.txt").read_text().strip().split(","):
        ev.append((datetime(2027, int(e[0:2]), int(e[2:4]), int(e[4:6]), int(e[6:8])), e[8], float(e[9:])))
    return ev


EVENTS = tide_events()
E0 = TIDE_STATIONS[0]


def local_height(station, kind, h):
    """Eastport's predicted high or low, moved to another station and put on the depth map's zero.

    Birch Islands: NOAA's own factors. The others: a straight line through Eastport's average low and high water
    and the station's own (our arithmetic). Then the station's zero is shifted so the mean tide levels line up."""
    if "highFactor" in station:
        own = h * (station["highFactor"] if kind == "H" else station["lowFactor"])
    else:
        b = (station["meanHighFt"] - station["meanLowFt"]) / (E0["meanHighFt"] - E0["meanLowFt"])
        own = station["meanLowFt"] + b * (h - E0["meanLowFt"])
    return own + station["ownZeroAboveDepthMapZeroFt"]


def tide_series(station):
    """The tide at a station, feet, each minute from April 20 to June 30, 2027, and the height of each high tide."""
    ev = [(t, k, local_height(station, k, h)) for t, k, h in EVENTS]
    a, b = datetime(2027, 4, 20), datetime(2027, 7, 1)
    out, highs = [], [h for t, k, h in ev if k == "H" and a <= t < b]
    for (t1, _, h1), (t2, _, h2) in zip(ev, ev[1:]):
        n = int((t2 - t1).total_seconds() // 60)
        for i in range(n):
            if a <= t1 + timedelta(minutes=i) < b:
                out.append((h1 + h2) / 2 + (h1 - h2) / 2 * math.cos(math.pi * i / n))
    return np.array(out), np.array(highs)


SERIES = {st["name"]: tide_series(st) for st in TIDE_STATIONS}
HOURS_PER_TIDE = len(SERIES["Eastport"][0]) / 60 / len(SERIES["Eastport"][1])
BLANK_COVER = dict(hoursPerTideAtLeast3Ft="", tidesGiving3FtPct="", hoursPerTideAtLeast5Ft="", tidesGiving5FtPct="", hoursTideBelowBedPerTide="")


def cover(bed_ft, station):
    """How long each tide the water over a bed at bed_ft is deep enough, from the 2027 predictions moved to `station`."""
    if bed_ft == "" or bed_ft is None:
        return dict(BLANK_COVER)
    tide, highs = SERIES[station]
    f = lambda need: round(float((tide >= bed_ft + need).mean()) * HOURS_PER_TIDE, 1)
    p = lambda need: round(100 * float((highs >= bed_ft + need).mean()))
    return dict(hoursPerTideAtLeast3Ft=f(NET_FT), tidesGiving3FtPct=p(NET_FT), hoursPerTideAtLeast5Ft=f(HIDE_FT), tidesGiving5FtPct=p(HIDE_FT),
                hoursTideBelowBedPerTide=round(float((tide < bed_ft).mean()) * HOURS_PER_TIDE, 1))


def sills(cells):
    """For each cell: the lowest tide, to half a foot, at which water joins it to the bay mouth."""
    out = [None] * len(cells)
    for lvl in np.arange(-4, 19.01, 0.5):
        lab = ndimage.label(np.nan_to_num(BED, nan=99) <= lvl, structure=np.ones((3, 3)))[0]
        sea = lab[SEA_RC]
        for i, c in enumerate(cells):
            if out[i] is None and c is not None and lab[c] == sea and sea:
                out[i] = float(lvl)
    return out


def survey_beds():
    """Bed heights from the elevation survey, keyed by (stream, upstreamM); empty until that file exists."""
    f = OUT / "stream-sections.csv"
    if not f.exists():
        return {}
    return {(r["stream"], int(r["upstreamM"])): r for r in csv.DictReader(open(f, encoding="utf-8"))}


def bay_survey():
    """What the elevation survey shows on the line across each bay spot, keyed by id; empty until that file exists."""
    f = OUT / "bay-lines.csv"
    if not f.exists():
        return {}
    return {r["id"]: r for r in csv.DictReader(open(f, encoding="utf-8"))}


def build():
    bay = list(csv.DictReader(open(OUT / "bay-narrows.csv", encoding="utf-8")))
    bay_sv = bay_survey()
    st = list(csv.DictReader(open(OUT / "stream-stations.csv", encoding="utf-8")))
    dsea = field(*SEA_RC)

    # ---- where each stream line meets the depth map: its "foot" ----
    by = defaultdict(list)
    for s in st:
        by[s["stream"]].append(s)
    foot, on_map, head = {}, {}, {}                # foot: stream -> (cell, upstreamM there, straight gap in metres)
    for name, rows in by.items():
        hits = [(int(s["upstreamM"]), snap_deepest(float(s["lat"]), float(s["lon"]), 20)) for s in rows]
        on_map[name] = {u: c for u, c in hits if c}
        if on_map[name]:
            u = min(on_map[name])
            foot[name] = (on_map[name][u], u, 0.0)
        else:
            low = min(rows, key=lambda s: int(s["upstreamM"]))
            c, gap = snap_nearest(float(low["lat"]), float(low["lon"]))
            foot[name] = (c, int(low["upstreamM"]), gap)
        z = [int(s["upstreamM"]) for s in rows if s["fromHeadOfTideM"] == "0"]
        if z:
            head[name] = z[0]
    in_bay = sorted(n for n, rows in by.items() if rows[0]["inCobscookBay"] == "yes" and n != "Cathance Stream")
    dfoot = {n: field(*foot[n][0]) for n in in_bay}

    def up_the_line(name, u):
        """Metres from the stream's foot to upstreamM u: the straight gap, if any, then along the stream line."""
        return foot[name][2] + (u - foot[name][1])

    # ---- launches: on the depth map, or on a stream line above it ----
    launch = []                                    # (name, metres to every wet cell, metres to add, (stream, upstreamM) or None)
    for name, la, lo in LAUNCHES:
        near = min(st, key=lambda s: (float(s["lat"]) - la) ** 2 + ((float(s["lon"]) - lo) * 0.708) ** 2)
        d_m = math.hypot((float(near["lat"]) - la) * 111132, (float(near["lon"]) - lo) * 111320 * 0.708)
        cell, gap = snap_nearest(la, lo)
        if d_m < 100 and gap > 50 and near["stream"] in dfoot:
            launch.append((name, dfoot[near["stream"]], up_the_line(near["stream"], int(near["upstreamM"])), (near["stream"], int(near["upstreamM"]))))
        else:
            launch.append((name, field(*cell), gap, None))

    def to_launch(cell, extra_m, on=None):
        best = None
        for name, d, add, where in launch:
            m = abs(on[1] - where[1]) if on and where and on[0] == where[0] else d[IDX[cell]] + add + extra_m
            if best is None or m < best[1]:
                best = (name, m)
        return best[0], round(best[1] / MI, 2)

    # ---- the NOAA tide station nearest by water (Eastport's gauge is off the depth map, so the bay mouth stands in for it) ----
    tfield = []
    for t in TIDE_STATIONS:
        cell = SEA_RC if t["name"] == "Eastport" else snap_nearest(t["lat"], t["lon"])[0]
        tfield.append((t, dsea if t["name"] == "Eastport" else field(*cell)))

    def tide_at(cell):
        t = min(tfield, key=lambda x: x[1][IDX[cell]])[0]
        return dict(tideStation=t["name"], highWaterAfterEastportMin=t["highLaterMin"])

    out = []
    # ---- bay narrows ----
    cells = [snap_deepest(float(b["lat"]), float(b["lon"]), 25) for b in bay]
    scells = [on_map[s["stream"]].get(int(s["upstreamM"])) for s in st]
    all_sills = sills(cells + scells)
    for b, cell, sl in zip(bay, cells, all_sills):
        i = IDX[cell]
        low = float(b["lowTideFt"])
        ways, runs = [], {}
        for n in in_bay:
            c = foot[n][0]
            extra = max(0.0, dsea[i] + dfoot[n][i] - dsea[IDX[c]])
            if extra / MI <= ON_ROUTE_MI and dsea[i] < dsea[IDX[c]]:
                ways.append(n)
            if n in RUN_STREAMS:
                runs[f"to{RUN_STREAMS[n]}HeadByWaterMi"] = round((dfoot[n][i] + up_the_line(n, head[n])) / MI, 1)
                runs[f"extraMilesVia{RUN_STREAMS[n]}Route"] = round(extra / MI, 2)
        runs = {k: runs[k] for key in RUN_STREAMS.values() for k in (f"to{key}HeadByWaterMi", f"extraMilesVia{key}Route")}
        # ground that is not under water at average low tide, between each bank and the water, along the line across the passage
        bearing, to_a, to_b = int(b["lineBearingDeg"]), int(b["toBankA_m"]), int(b["toBankB_m"])
        ux, uy = math.sin(math.radians(bearing)), math.cos(math.radians(bearing))
        kx, ky = math.cos(math.radians(44.9)) * 111320, 111132
        prof = []
        for d in range(-to_b, to_a + 1, 3):
            r, c = rc(float(b["lat"]) + uy * d / ky, float(b["lon"]) + ux * d / kx)
            prof.append(float(BED[r, c]) if 0 <= r < H and 0 <= c < W else float("nan"))
        ft = 3 * 3.28084
        wetv = [j for j, v in enumerate(prof) if v < 0]
        known = [j for j, v in enumerate(prof) if v == v]
        if wetv:
            dry_b, dry_a = round(wetv[0] * ft), round((len(prof) - 1 - wetv[-1]) * ft)
        else:
            dry_a = dry_b = round((len(prof) - 1) * ft)
        deepest = min(known, key=lambda j: prof[j]) if known else None
        lname, lmi = to_launch(cell, 0)
        # The bed: the depth map's, unless the elevation survey saw bare ground all the way between the banks. Then the survey's lowest ground is the bed.
        sv = bay_sv.get(b["id"])
        bed_ft, src, at_or_below = -low, "depth map", "not known"
        if sv and sv["lowestIs"] == "ground":
            bed_ft, src, at_or_below = float(sv["lowestBetweenBanksFt"]), "elevation survey", "no"
        out.append(dict(kind="bay", spot=b["id"], upstreamM="", lat=b["lat"], lon=b["lon"], fromBayMouthMi=round(dsea[i] / MI, 2), alongStreamLineM="", straightGapM="",
                        cutOffBelowTideFt=sl, onTheWayTo="; ".join(ways), **runs, launchByWater=lname, launchByWaterMi=lmi,
                        **tide_at(cell), bedFt=bed_ft, bedFrom=src, bedIsAtOrBelowThis=at_or_below, **cover(bed_ft, tide_at(cell)["tideStation"]),
                        dryAtLowTideFromBankA_ft=dry_a, dryAtLowTideFromBankB_ft=dry_b,
                        deepestPointFromBankA_ft="" if deepest is None else round((len(prof) - 1 - deepest) * ft),
                        surveySays=sv["surveySays"] if sv else ""))

    # ---- narrow places found on the elevation survey itself (survey-narrows.csv, from build_survey_narrows.py) ----
    if (OUT / "survey-narrows.csv").exists():
        extra = []
        for n in csv.DictReader(open(OUT / "survey-narrows.csv", encoding="utf-8")):
            cell = snap_deepest(float(n["lat"]), float(n["lon"]), 25) or snap_nearest(float(n["lat"]), float(n["lon"]))[0]
            i = IDX[cell]
            ways, runs = [], {}
            for name in in_bay:
                c = foot[name][0]
                add = max(0.0, dsea[i] + dfoot[name][i] - dsea[IDX[c]])
                if add / MI <= ON_ROUTE_MI and dsea[i] < dsea[IDX[c]]:
                    ways.append(name)
                if name in RUN_STREAMS:
                    runs[f"to{RUN_STREAMS[name]}HeadByWaterMi"] = round((dfoot[name][i] + up_the_line(name, head[name])) / MI, 1)
                    runs[f"extraMilesVia{RUN_STREAMS[name]}Route"] = round(add / MI, 2)
            runs = {k: runs[k] for key in RUN_STREAMS.values() for k in (f"to{key}HeadByWaterMi", f"extraMilesVia{key}Route")}
            lname, lmi = to_launch(cell, 0)
            measured = n["depthIs"] == "measured" and n["depthMapDeepestFt"] != ""
            bed_ft = -float(n["depthMapDeepestFt"]) if measured else ""
            extra.append(dict(id=n["id"], lat=n["lat"], lon=n["lon"], fromBayMouthMi=round(dsea[i] / MI, 2), onTheWayTo="; ".join(ways), **runs,
                              launchByWater=lname, launchByWaterMi=lmi, **tide_at(cell), bedFt=bed_ft, bedFrom="depth map, measured" if measured else "",
                              **cover(bed_ft, tide_at(cell)["tideStation"])))
        with open(OUT / "survey-narrows-water.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(extra[0]))
            w.writeheader()
            w.writerows(extra)

    # ---- stream stations ----
    survey = survey_beds()
    for s, cell, sl in zip(st, scells, all_sills[len(cells):]):
        name, u = s["stream"], int(s["upstreamM"])
        c, fu, gap = foot[name]
        lname, lmi = to_launch(c, up_the_line(name, u), (name, u))
        tide = tide_at(c) if s["inCobscookBay"] == "yes" else dict(tideStation="Eastport", highWaterAfterEastportMin="")
        # The bed: the lower of the depth map's reading and the elevation survey's. Either can be the top of the water, so the lower is nearer the truth.
        bed_ft, src, at_or_below = "", "", ""
        if s["bedFtAboveLowTide"] != "":
            bed_ft, src, at_or_below = float(s["bedFtAboveLowTide"]), "depth map", "not known"
        sv = survey.get((name, u))
        if sv and (bed_ft == "" or float(sv["bedFtAboveLowTide"]) < bed_ft):
            bed_ft, src, at_or_below = float(sv["bedFtAboveLowTide"]), "elevation survey", "no" if sv["bedSeen"] == "yes" else "yes"
        out.append(dict(kind="stream", spot=name, upstreamM=u, lat=s["lat"], lon=s["lon"], fromBayMouthMi=round((dsea[IDX[c]] + up_the_line(name, u)) / MI, 2),
                        alongStreamLineM=u - fu, straightGapM=round(gap), cutOffBelowTideFt="" if sl is None else sl, onTheWayTo="",
                        **{k: "" for key in RUN_STREAMS.values() for k in (f"to{key}HeadByWaterMi", f"extraMilesVia{key}Route")},
                        launchByWater=lname, launchByWaterMi=lmi, **tide, bedFt=bed_ft, bedFrom=src, bedIsAtOrBelowThis=at_or_below, **cover(bed_ft, tide["tideStation"]),
                        dryAtLowTideFromBankA_ft="", dryAtLowTideFromBankB_ft="", deepestPointFromBankA_ft="", surveySays=""))
    with open(OUT / "spot-water.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    heads = {}
    for n in in_bay:
        c, u, gap = foot[n]
        heads[n] = dict(meetsTheDepthMapMi=round(dsea[IDX[c]] / MI, 1), straightGapM=round(gap))
        if n in head:
            heads[n].update(headOfTideFromBayMouthMi=round((dsea[IDX[c]] + up_the_line(n, head[n])) / MI, 1), alongStreamLineM=head[n] - u)
    write_json(out, heads, launch)
    return out


def write_json(rows, heads, launch):
    bay = [r for r in rows if r["kind"] == "bay"]
    st = [r for r in rows if r["kind"] == "stream"]
    ways = defaultdict(list)
    for r in sorted(bay, key=lambda r: r["fromBayMouthMi"]):
        for n in filter(None, r["onTheWayTo"].split("; ")):
            ways[n].append(dict(spot=r["spot"], fromBayMouthMi=r["fromBayMouthMi"]))
    with_bed = [r for r in st if r["bedFt"] != ""]
    doc = {
        "what": "How far each net spot is by water, how long each tide covers it, and the ground to cross at low tide. Read it with spot-water.csv.",
        "checked": "2026-11-29",
        "ourArithmetic": "Every figure here and in spot-water.csv is our arithmetic on the depth map, the two spot tables and NOAA's tide figures. None was measured at the spot.",
        "byWater": {
            "start": {"what": "The bay mouth: mid-channel off Estes Head, Eastport. Miles are counted from here.", "lat": MOUTH[0], "lon": MOUTH[1]},
            "method": [
                "The shortest way through water the depth map shows as covered at an average high tide (bed below 18.8 ft), stepping between cells about 7 m across.",
                "Above the point where a stream line meets the depth map, distance is counted along OpenStreetMap's stream line (upstreamM in stream-stations.csv).",
                "Where the depth map stops short of a stream's lowest station, the gap is a straight line (straightGapM).",
            ],
            "streams": heads,
            "onTheWayRule": f"A bay spot is on the way to a stream when passing through it adds {ON_ROUTE_MI} mile or less to the shortest way from the bay mouth to that stream. extraMilesVia...Route gives the added miles for the three run streams.",
            "onTheWay": dict(sorted(ways.items())),
            "cutOffAtLowTide": {
                "what": "cutOffBelowTideFt is the tide height, to half a foot, at which water first joins the spot to the bay mouth. -4 means it stays joined at any predicted tide (Eastport's lowest predicted is 3.46 ft below zero).",
                "baySpotsNotAlwaysJoined": [dict(spot=r["spot"], cutOffBelowTideFt=r["cutOffBelowTideFt"]) for r in bay if r["cutOffBelowTideFt"] > -4],
            },
            "launchesUsed": [dict(name=l[0], straightGapToMappedWaterM=round(l[2]) if l[3] is None else 0,
                                  onStreamLine=None if l[3] is None else f"{l[3][0]}, {l[3][1]} m up its line") for l in launch],
            "launchesOffTheDepthMap": LAUNCHES_OFF_THE_MAP,
        },
        "tide": {
            "stations": TIDE_STATIONS,
            "stationsSource": "NOAA CO-OPS station datums and prediction offsets, read 2026-11-28: https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/8410715/datums.json?units=english (and 8410140, 8410714, 8410864), https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/8410875/tidepredoffsets.json. Station positions are from NOAA's station list.",
            "stationsNote": "meanHighFt, meanLowFt and meanTideFt are feet above each station's own average lower low water: NOAA's datum values minus its MLLW value (our arithmetic). highLaterMin and lowLaterMin are NOAA's high and low water intervals minus Eastport's, in minutes (our arithmetic), except Birch Islands, where they are NOAA's own offsets.",
            "zeroNote": "The depth map has one zero for the whole bay: Eastport's average lower low water. Each inner station's own zero sits higher or lower than that. ownZeroAboveDepthMapZeroFt is Eastport's mean tide level minus the station's, which lines the mean tide levels up (our reading: the average water level is taken to be the same height all over the bay). meanHighAboveDepthMapZeroFt and meanLowAboveDepthMapZeroFt are the result, and they are what the hours use. NOAA gives a land-survey height for Eastport's datums only, so this can't be checked against the others.",
            "method": [
                "Start from NOAA's predicted highs and lows at Eastport, April 20 to June 30, 2027 (raw/tides_eastport_2027_raw.txt).",
                "Each spot uses the NOAA station nearest by water (tideStation). Eastport's gauge is off the depth map, so the bay mouth stands in for it.",
                "Birch Islands: each high times 0.94 and each low times 0.75, as NOAA does. Garnet Point, Coffins Point and Gravelly Point: a straight line through Eastport's average low and high water and the station's own.",
                "Then each station's heights are moved onto the depth map's zero (see zeroNote).",
                "Between a high and the next low the water follows half a cosine wave.",
                f"A tide here is {round(HOURS_PER_TIDE, 2)} hours: the {len(SERIES['Eastport'][1])} high tides in the period, evenly shared.",
                "bedFt is the bed against the depth map's zero. For a bay spot it is the depth map's lowTideFt, as a negative number, unless the elevation survey saw bare ground all the way between the mapped banks (bay-lines.csv): then it is the survey's lowest ground there, and bedFrom says so. For a stream station it is the lower of the depth map's reading and the elevation survey's (stream-sections.csv): either can be the top of the water, so the lower one is nearer the bed.",
                "surveySays (bay): the elevation survey's reading of the line across the spot, from bay-lines.csv: water, dries at low tide, or land.",
                "bedIsAtOrBelowThis: yes where the survey's lowest stretch was water or level ground, so the true bed is at or below bedFt and the hours are at least what is shown.",
                f"hoursPerTideAtLeast3Ft: hours with {NET_FT} ft or more over the bed, enough to cover the net. hoursPerTideAtLeast5Ft: {HIDE_FT} ft or more, the net hidden by 2 ft. tidesGiving...Pct: share of high tides that reach that depth at all. hoursTideBelowBedPerTide: hours the tide is below bedFt. A stream still carries its own water then.",
            ],
        },
        "counts": {
            "baySpots": len(bay),
            "baySpotsTheSurveyCallsWater": sum(1 for r in bay if r["surveySays"] == "water"),
            "baySpotsTheSurveyCallsDryAtLowTide": sum(1 for r in bay if r["surveySays"] == "dries at low tide"),
            "baySpotsTheSurveyCallsLand": sum(1 for r in bay if r["surveySays"] == "land"),
            "baySpotsWith3FtOnEveryTide": sum(1 for r in bay if r["tidesGiving3FtPct"] == 100),
            "baySpotsTheTideNeverGives3Ft": sum(1 for r in bay if r["tidesGiving3FtPct"] == 0),
            "streamStations": len(st),
            "streamStationsWithABedHeight": len(with_bed),
            "ofThoseWith3FtOnEveryTide": sum(1 for r in with_bed if r["tidesGiving3FtPct"] == 100),
            "ofThoseWith3FtOnHalfTheTidesOrFewer": sum(1 for r in with_bed if r["tidesGiving3FtPct"] <= 50),
            "bedFromTheElevationSurvey": sum(1 for r in with_bed if r["bedFrom"] == "elevation survey"),
            "bedIsAtOrBelowTheFigure": sum(1 for r in with_bed if r["bedIsAtOrBelowThis"] == "yes"),
            "ofThoseTheTideNeverGives3Ft": sum(1 for r in with_bed if r["tidesGiving3FtPct"] == 0),
        },
        "cautions": [
            "In South Bay the depth map is a smooth sheet that runs across islands and ledges. The elevation survey shows 22 of the 123 bay spots are bare ground or land on the line between their mapped banks, and at 14 more the water it saw was under 0.8 times what the depth map has under water at the same tide. All 36 are in South Bay. For those the miles by water, cutOffBelowTideFt and the dry-ground figures rest on water that is not there. See bay-lines.csv.",
            "The depth map's cells are about 7 m across. A narrow channel through a flat can be missed, so cutOffBelowTideFt can read too high and the dry-ground figures are good to about 10 ft.",
            "The way by water is the shortest one at high tide. It cuts across flats that are bare at low tide, and neither fish nor boats have to take the shortest way.",
            "Wilson Stream and East Stream lie beyond the depth map: 1.3 km and 1.5 km of their figures are straight lines over water the map does not cover. Treat them as rough.",
            "The tide figures are predictions for spring 2027. Wind, pressure and river flow move the real water. In the upper tidal streams the river keeps some water in the channel at low tide, which a bed height against the tide does not show.",
            "The inner-bay records are short: three months in 1985 at Garnet Point and Coffins Point, six months in 2010 at Gravelly Point.",
            "Putting the inner stations on the depth map's zero rests on one assumption: that the average water level is the same height all over the bay. It moves average high water by up to 0.6 ft.",
            "For most stream stations the survey saw water, not the bed. Their hours are the least the spot gets. Where the flight caught the tide high (about 8 ft on Wilson Stream, Burnt Cove Stream and Crane Mill Brook, 5.7 ft on the Orange River), the true bed may be well below and the true hours well above.",
            "Four launches are off the depth map and left out of launchByWater: both on the east side of Eastport, Perry's Passamaquoddy Bay side, and the outer coast at Trescott.",
            "Just below the Pembroke slipway at the head of tide, the depth map puts the river bed 15 to 18.5 ft above low tide. Expect that slipway to float a boat only near high water (our reading).",
            "Bank A and bank B are the ones in bay-narrows.csv: bank A is toward lineBearingDeg.",
        ],
        "notCollectedYet": [
            "Air photos of each spot. Brett: wait for the build; they go in the popup when a line is clicked.",
        ],
    }
    (OUT / "water-and-tide.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    rows = build()
    print(len(rows), "rows;", round(HOURS_PER_TIDE, 2), "hours a tide;", len(SERIES["Eastport"][1]), "high tides")
