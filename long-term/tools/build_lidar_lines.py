"""Build spot-data/lidar-lines.csv: the bed along a line across every spot, from NOAA's 2022 laser survey at 1 m.

The depth map's cells are about 22 ft, too coarse for a creek 13 ft wide, and where it was filled in it can be wrong.
The same NOAA flight that gave the depth map its laser depths is published at full detail, in 1 m cells, with empty
cells wherever the laser got no reading off the bottom. raw/lidar_profiles_raw.txt holds a reading every metre along
the line across each of the 466 spots (read in a browser; the method is in tools/net_spot_browser_survey.js, section 8).

Run:  python3 long-term/tools/build_lidar_lines.py
"""
import csv, json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"
M_FT = 3.28084
ZERO_CM = -303            # the low-tide zero (Eastport's average lowest daily tide) is 3.029 m below NAVD88
HIGH_CM = 270             # Eastport's average high water, 2.70 m above NAVD88
NET_FT = 3
NET_REACH_FT = 38
FT_CM = 30.48
STREAM_SEARCH_M = 40      # a stream's bed is looked for within this far of the station
ROOM_M = 4                # the net itself needs about this much of the line at a depth (13 ft; the net is 12 ft long and 3 ft across)
REACH_M = 12              # net and wings together span 38 ft
ND = None
CHECK = dict(lines=466, readings=107966, noReading=8500, total=19192962)


def ft_above_zero(cm):
    return round((cm - ZERO_CM) / FT_CM, 1)


def hidden(s, room_m):
    """How well the net is hidden at low tide, from how much of the line holds each depth (the same depths as the first tables: 6.5, 5 and 3 ft)."""
    return ("always" if s["six"][0] >= room_m else "all but the biggest spring lows" if s["five"][0] >= room_m
            else "shows at low tide" if s["three"][0] >= room_m else "under 3 ft at low tide")


def profiles():
    out = {}
    for l in (RAW / "lidar_profiles_raw.txt").read_text(encoding="utf-8").splitlines():
        if not l or l.startswith("#"):
            continue
        p = l.split()
        z, prev = [], None
        for tok in p[2:]:
            if tok == "x":
                z.append(ND); prev = None
            elif tok[0] == "=":
                prev = int(tok[1:]); z.append(prev)
            else:
                prev = prev + int(tok); z.append(prev)
        out[p[0]] = (int(p[1]), z)
    n = sum(len(z) for _, z in out.values())
    nd = sum(1 for _, z in out.values() for v in z if v is ND)
    tot = sum(v for _, z in out.values() for v in z if v is not ND)
    assert (len(out), n, nd, tot) == (CHECK["lines"], CHECK["readings"], CHECK["noReading"], CHECK["total"]), (len(out), n, nd, tot)
    return out


def run(z, i0, level):
    """The stretch of the line around reading i0 that lies at or under `level`: (metres, of which no reading, ran off end flags)."""
    if i0 is None or z[i0] > level:
        return 0, 0, 0
    a = b = i0
    n = len(z)
    while a > 0 and (z[a - 1] is ND or z[a - 1] <= level):
        a -= 1
    while b < n - 1 and (z[b + 1] is ND or z[b + 1] <= level):
        b += 1
    while a < i0 and z[a] is ND:      # a stretch never ends on an empty cell
        a += 1
    while b > i0 and z[b] is ND:
        b -= 1
    return b - a + 1, sum(1 for v in z[a:b + 1] if v is ND), (1 if a == 0 else 0) + (2 if b == n - 1 else 0)


def summarise(d0, z, e0, e1):
    """Lowest reading between distances e0 and e1 along the line, and the water around it at the levels that matter."""
    idx = [i for i in range(len(z)) if e0 <= d0 + i <= e1]
    seen = [i for i in idx if z[i] is not ND]
    if not seen:
        return dict(n=len(idx), nd=0, zmin=None)
    i0 = min(seen, key=lambda i: (z[i], i))
    zmin = z[i0]
    return dict(n=len(idx), nd=len(seen), zmin=zmin, dmin=d0 + i0, low=run(z, i0, ZERO_CM), three=run(z, i0, ZERO_CM - round(3 * FT_CM)),
                five=run(z, i0, ZERO_CM - round(5 * FT_CM)), six=run(z, i0, ZERO_CM - round(6.5 * FT_CM)),
                float3raw=run(z, i0, zmin + round(NET_FT * FT_CM)), float3=run(z, i0, max(zmin + round(NET_FT * FT_CM), ZERO_CM)),
                high=run(z, i0, HIGH_CM), at=z[-d0] if 0 <= -d0 < len(z) else ND)


def columns(s):
    """The table's columns from one line's summary."""
    blank = dict(lineReadPct=0, bedFt="", bedFromSpotM="", wetAtLowTideFt="", noReadingInThatFt="", threeFtDeepAtLowTideFt="", fiveFtDeepAtLowTideFt="",
                 sixAndAHalfFtDeepAtLowTideFt="", deepestSeenAtLowTideFt="", deepestMayBeDeeper="", netHiddenByLaser="", netAndWingsHiddenByLaser="", tideForThreeFtFt="", widthAtThatTideFt="",
                 thatWidthRunsOffTheLine="", netShareAtThatTidePct="", highWaterWidthFt="", highWaterWidthRunsOffTheLine="")
    if s["zmin"] is None:
        return blank
    bed = ft_above_zero(s["zmin"])
    depth = round(max(0.0, -bed), 1)
    f = lambda m: round(m * M_FT)
    w3 = f(s["float3"][0])
    unsure = s["low"][1] > 0
    return dict(lineReadPct=round(100 * s["nd"] / s["n"]), bedFt=bed, bedFromSpotM=s["dmin"], wetAtLowTideFt=f(s["low"][0]), noReadingInThatFt=f(s["low"][1]),
                threeFtDeepAtLowTideFt=f(s["three"][0]), fiveFtDeepAtLowTideFt=f(s["five"][0]), sixAndAHalfFtDeepAtLowTideFt=f(s["six"][0]),
                deepestSeenAtLowTideFt=depth, deepestMayBeDeeper="yes" if unsure else "no",
                netHiddenByLaser=hidden(s, ROOM_M) + (", or better: part of the channel gave no reading" if unsure and s["six"][0] < ROOM_M else ""),
                netAndWingsHiddenByLaser=hidden(s, REACH_M) + (", or better: part of the channel gave no reading" if unsure and s["six"][0] < REACH_M else ""),
                tideForThreeFtFt=round(max(0.0, bed + NET_FT), 1), widthAtThatTideFt=w3, thatWidthRunsOffTheLine="yes" if s["float3"][2] else "no",
                netShareAtThatTidePct=min(100, round(100 * NET_REACH_FT / max(w3, 1))), highWaterWidthFt=f(s["high"][0]) if s["high"][0] else "",
                highWaterWidthRunsOffTheLine=("yes" if s["high"][2] else "no") if s["high"][0] else "")


def against_survey(c, survey_ft, saw_water):
    """The laser's bed beside the lowest thing the USGS elevation survey saw on the same line. Where that survey saw water, the bed
    is under it, so a laser bed above that water is too high (the laser map bridges gaps under about 3 m with no bottom reading)."""
    out = dict(surveyLowestFt="" if survey_ft is None else survey_ft, surveyLowestIs="" if survey_ft is None else "water" if saw_water else "ground",
               laserAboveSurveyFt="", bedAtOrBelowFt=c["bedFt"])
    if survey_ft is not None and c["bedFt"] != "":
        out["laserAboveSurveyFt"] = round(c["bedFt"] - survey_ft, 1)
        if saw_water:
            out["bedAtOrBelowFt"] = min(c["bedFt"], survey_ft)
    elif survey_ft is not None and saw_water:
        out["bedAtOrBelowFt"] = survey_ft
    return out


def check_against_browser(prof, narrows, bay, st):
    """The browser worked the same sums before the readings were carried over. They must agree."""
    want = {}
    for l in (RAW / "lidar_browser_sums.txt").read_text(encoding="utf-8").splitlines():
        if l and not l.startswith("#"):
            k, v = l.split(" ", 1)
            want[k] = [e.split(",") for e in v.split(";")]
    x = lambda v: "x" if v is ND else str(v)
    for tag, rows, key in (("LIDN", narrows, "N"), ("LIDB", bay, "B")):
        assert len(want[tag]) == len(rows)
        for i, r in enumerate(rows):
            d0, z = prof[f"{key}{i}"]
            s = summarise(d0, z, -int(r["b"]), int(r["a"]))
            if s["zmin"] is None:      # no reading between the edges: the browser then took the lowest on the whole line
                s = summarise(d0, z, d0, d0 + len(z))
                s["n"], s["nd"] = int(r["a"]) + int(r["b"]) + 1, 0
            got = [s["n"], s["nd"], s["zmin"], s["dmin"], s["low"][0], s["low"][1], s["three"][0], s["five"][0], s["six"][0], s["float3raw"][0], s["float3raw"][2], s["high"][0], s["high"][2], x(s["at"])]
            assert [str(v) for v in got] == want[tag][i], (tag, i, got, want[tag][i])
    assert len(want["LIDT"]) == len(st)
    for i in range(len(st)):
        d0, z = prof[f"T{i}"]
        s30, s = summarise(d0, z, -30, 30), summarise(d0, z, -100, 100)
        got = [s["nd"], x(s30["zmin"]), s30.get("dmin", 0), s["zmin"], s["dmin"], s["float3raw"][0], s["float3raw"][2], s["high"][0], s["high"][2], x(s["at"])]
        assert [str(v) for v in got] == want["LIDT"][i], ("LIDT", i, got, want["LIDT"][i])


def build():
    import build_spot_water as W          # for the tide at each spot (slow to load: it reads the whole depth map)
    prof = profiles()
    read = lambda n: list(csv.DictReader(open(OUT / n, encoding="utf-8")))
    sn, bn, st, sec = read("survey-narrows.csv"), read("bay-narrows.csv"), read("stream-stations.csv"), read("stream-sections.csv")
    water = {(r["kind"], r["spot"], r["upstreamM"]): r for r in read("spot-water.csv")}
    water.update({("new narrow place", r["id"], ""): r for r in read("survey-narrows-water.csv")})
    lines = {r["id"]: r for r in read("bay-lines.csv")}
    narrows = [dict(a=r["toWaterEdgeA_m"], b=r["toWaterEdgeB_m"]) for r in sn]
    bay = [dict(a=r["toBankA_m"], b=r["toBankB_m"]) for r in bn]
    check_against_browser(prof, narrows, bay, st)
    rows = []
    num = lambda v: None if v in ("", None) else float(v)
    for i, r in enumerate(sn):
        d0, z = prof[f"N{i}"]
        c = columns(summarise(d0, z, -int(r["toWaterEdgeB_m"]), int(r["toWaterEdgeA_m"])))
        dm = num(r["depthMapDeepestFt"])
        rows.append(dict(kind="new narrow place", spot=r["id"], upstreamM="", lat=r["lat"], lon=r["lon"], lineBearingDeg=r["lineBearingDeg"], lineLengthFt=round((int(r["toWaterEdgeA_m"]) + int(r["toWaterEdgeB_m"])) * M_FT), **c,
                         depthMapDeepestFt="" if dm is None else dm, depthMapDepthIs=r["depthIs"],
                         laserAgainstDepthMapFt="" if dm is None or c["bedFt"] == "" else round(-c["bedFt"] - dm, 1), **against_survey(c, float(r["tideWhenFlownFt"]), True), surveySays=""))
    for i, r in enumerate(bn):
        d0, z = prof[f"B{i}"]
        c = columns(summarise(d0, z, -int(r["toBankB_m"]), int(r["toBankA_m"])))
        dm = num(r["deepestOnLineFt"])
        rows.append(dict(kind="bay", spot=r["id"], upstreamM="", lat=r["lat"], lon=r["lon"], lineBearingDeg=r["lineBearingDeg"], lineLengthFt=round((int(r["toBankA_m"]) + int(r["toBankB_m"])) * M_FT), **c,
                         depthMapDeepestFt="" if dm is None else dm, depthMapDepthIs="",
                         laserAgainstDepthMapFt="" if dm is None or c["bedFt"] == "" else round(-c["bedFt"] - dm, 1),
                         **against_survey(c, float(lines[r["id"]]["lowestBetweenBanksFt"]), lines[r["id"]]["lowestIs"] == "water"), surveySays=lines[r["id"]]["depthMapAgainstSurvey"]))
    for i, (r, x) in enumerate(zip(st, sec)):
        assert r["lat"] == x["lat"] and r["lon"] == x["lon"]
        d0, z = prof[f"T{i}"]
        c = columns(summarise(d0, z, -STREAM_SEARCH_M, STREAM_SEARCH_M))
        sv = num(x["lowestFt"])
        rows.append(dict(kind="stream", spot=r["stream"], upstreamM=r["upstreamM"], lat=r["lat"], lon=r["lon"], lineBearingDeg=x["lineBearingDeg"], lineLengthFt=round(2 * STREAM_SEARCH_M * M_FT), **c,
                         depthMapDeepestFt="", depthMapDepthIs="", laserAgainstDepthMapFt="", **against_survey(c, sv, x["bedSeen"] == "no"), surveySays=""))
    for r in rows:          # hours each tide covers the laser's bed, by the same sums as spot-water.csv
        w = water[(r["kind"], r["spot"], r["upstreamM"])]
        bed = r["bedAtOrBelowFt"]
        r["tideStation"] = w["tideStation"]
        r.update(W.cover(None if bed == "" else float(bed), w["tideStation"]) if w["tideStation"] else W.BLANK_COVER)
        r["earlierBedFt"], r["earlierHoursPerTideAtLeast3Ft"] = w["bedFt"], w["hoursPerTideAtLeast3Ft"]
    with open(OUT / "lidar-lines.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    return rows


if __name__ == "__main__":
    rows = build()
    print("lidar-lines.csv:", len(rows))
    for k in ("new narrow place", "bay", "stream"):
        g = [r for r in rows if r["kind"] == k]
        have = [r for r in g if r["bedFt"] != ""]
        print(k, len(g), "with a reading", len(have), "| fully read", sum(1 for r in g if r["lineReadPct"] == 100),
              "| hidden:", dict(Counter(r["netHiddenByLaser"] for r in have)))
