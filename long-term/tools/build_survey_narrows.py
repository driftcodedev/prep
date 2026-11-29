"""Build spot-data/survey-narrows.csv, depth-map-trust.csv and survey-check.json.

The first bay search drew its spots from the depth map. This one finds narrow places in the water the USGS
elevation survey itself saw, and checks the depth map against the survey over the whole bay.

Reads raw/survey_narrows_raw.txt and raw/survey_check_raw.txt (worked out in a browser; the method is in
tools/net_spot_bay_search.js) and the tables build_net_spot_data.py and build_bay_lines.py write.

Run:  python3 long-term/tools/build_survey_narrows.py     (then build_spot_water.py, which adds the miles by water)
"""
import csv, json, math, re
from collections import Counter
from pathlib import Path

import build_net_spot_data as B

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"
M_FT = 3.28084
NAVD_ABOVE_ZERO_M = 3.029
NET_REACH_FT = 38
LOW_TIDE_FT = 2.5                    # a flight that caught the tide at or under this saw close to the low-tide channel
Z, X0, Y0 = 14, 5132, 5895           # the depth map's grid
KINDS = {0: "the widest way between two bodies of water", 1: "a way past an island", 2: "a gap past a small island or ledge", 3: "a way past an island"}
CLASS_WORDS = {"M": "multibeam sonar", "L": "airborne laser", "S": "old lead-line sounding", "I": "filled in between old soundings", "G": "filled in, no survey"}


def ft(cm):
    return round((cm / 100 + NAVD_ABOVE_ZERO_M) * M_FT, 1)


def raw(name, tag):
    return [l[len(tag) + 1:] for l in (RAW / name).read_text(encoding="utf-8").splitlines() if l.startswith(tag + " ")]


def hidden(deepest_ft):
    return "always" if deepest_ft >= 6.5 else "all but the biggest spring lows" if deepest_ft >= 5 else "shows at low tide" if deepest_ft >= 3 else "under 3 ft at low tide"


def narrows():
    line = raw("survey_narrows_raw.txt", "NECKS")[0]
    recs = line.split(";")
    assert len(recs) == 114 and sum(int(m) for m in re.findall(r"-?\d+", line)) == 8978580
    bay = list(csv.DictReader(open(OUT / "bay-narrows.csv", encoding="utf-8")))
    lines = {r["id"]: r for r in csv.DictReader(open(OUT / "bay-lines.csv", encoding="utf-8"))}
    rows = []
    for k, rec in enumerate(recs):
        v = rec.split(",")
        num = lambda s: None if s == "x" else int(s)
        lat, lon = 44 + int(v[0]) / 1e5, -67 + int(v[1]) / 1e5
        a, b, ha, hb = int(v[3]), int(v[4]), int(v[5]), int(v[6])
        fa, fb = int(v[7]) // 10, int(v[7]) % 10
        tide_ft = ft(int(v[8]))
        kind = int(v[9])
        width_m = a + b
        deep, at = num(v[14]), num(v[15])
        meas, gen, itp = int(v[16]), int(v[17]), int(v[18])
        has_depth = deep is not None
        depth_is = "" if not has_depth else "measured" if meas >= 80 else "partly measured" if meas >= 20 else "filled in"
        deep_ft = None if deep is None else deep / 10
        same = bay[int(v[20]) - 1]["id"] if int(v[20]) else ""
        other = int(v[11])
        rows.append(dict(
            id="", lat=round(lat, 5), lon=round(lon, 5), lineBearingDeg=int(v[2]), toWaterEdgeA_m=a, toWaterEdgeB_m=b,
            waterWidthWhenFlownFt=round(width_m * M_FT), tideWhenFlownFt=tide_ft, flownNearLowTide="yes" if tide_ft <= LOW_TIDE_FT else "no",
            netSharePct=min(100, round(100 * NET_REACH_FT / (width_m * M_FT))),
            highWaterWidthFt=round((ha + hb) * M_FT) if fa == 0 and fb == 0 else "",
            groundToCrossA_ft=round((ha - a) * M_FT) if fa == 0 else "", groundToCrossB_ft=round((hb - b) * M_FT) if fb == 0 else "",
            kind=KINDS[kind], otherWayRoundFt=round(other * M_FT) if kind == 1 else "", otherWayRoundUnderFt=round(other * M_FT) if kind == 3 else "",
            opensToFt=round(int(v[10]) * M_FT),
            bankARiseFt=round(int(v[12]) / 10 * M_FT, 1) if fa == 0 and v[12] != "x" else "", bankBRiseFt=round(int(v[13]) / 10 * M_FT, 1) if fb == 0 and v[13] != "x" else "",
            depthMapDeepestFt="" if deep_ft is None else deep_ft, depthMapAtPointFt="" if at is None else at / 10,
            depthIs=depth_is, lineMeasuredPct=meas if has_depth else "", lineFilledNoSurveyPct=gen if has_depth else "", lineFilledBetweenSoundingsPct=itp if has_depth else "",
            noaaUncertaintyFt="" if v[19] == "x" else ("83 or more" if int(v[19]) >= 254 else round(int(v[19]) / 10 * M_FT, 1)),
            netHidden="" if deep_ft is None else hidden(deep_ft) if depth_is == "measured" else "depth not measured",
            sameAsBaySpot=same, sameAsM=int(v[21]) if same else "", thatSpotsSurveyCheck=lines[same]["depthMapAgainstSurvey"] if same else "",
            **{f"to{key}HeadMi": round(B.miles(lat, lon, *pos), 1) for key, pos in B.RUN_HEADS.items()}, **B.common(lat, lon)))
    rows.sort(key=lambda r: (r["waterWidthWhenFlownFt"], r["lat"]))
    for k, r in enumerate(rows):
        r["id"] = f"S{k + 1:03d}"
    with open(OUT / "survey-narrows.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    return rows


def cell_bounds(r0, c0, r1, c1):
    """South, west, north, east of depth-map cells r0..r1 by c0..c1 (r1, c1 exclusive)."""
    n = 2 ** Z * 256
    lon = lambda c: (X0 * 256 + c) / n * 360 - 180
    lat = lambda r: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (Y0 * 256 + r) / n))))
    return round(lat(r1), 5), round(lon(c0), 5), round(lat(r0), 5), round(lon(c1), 5)


def check():
    text = (RAW / "survey_check_raw.txt").read_text(encoding="utf-8").splitlines()
    i = text.index("BLOCKMAP")
    grid = [re.sub(r"(\d+)(.)", lambda m: m.group(2) * int(m.group(1)), r) for r in text[i + 1:] if r]
    tally = Counter("".join(grid))
    assert len(grid) == 96 and all(len(r) == 96 for r in grid)
    assert dict(tally) == {".": 6456, "G": 260, "I": 57, "L": 1732, "M": 627, "g": 74, "i": 2, "l": 7, "m": 1}
    blocks = []
    for br, row in enumerate(grid):
        for bc, ch in enumerate(row):
            if ch == ".":
                continue
            s, w, n, e = cell_bounds(br * 32, bc * 32, br * 32 + 32, bc * 32 + 32)
            blocks.append(dict(row=br, col=bc, south=s, west=w, north=n, east=e, mostDepthsFrom=CLASS_WORDS[ch.upper()],
                               depthIs="measured" if ch.upper() in "ML" else "filled in", falseWaterTenthOrMore="yes" if ch.islower() else "no"))
    with open(OUT / "depth-map-trust.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(blocks[0]))
        w.writeheader()
        w.writerows(blocks)
    water = dict(zip(*[iter(raw("survey_check_raw.txt", "WATER")[0].split())] * 2))
    cell_m2 = 11.456
    levels = [(int(a), int(b)) for a, b in (p.split(":") for p in raw("survey_check_raw.txt", "LEVELS")[0].split())]
    n_lev = sum(n for _, n in levels)
    chk = raw("survey_check_raw.txt", "CHECK")[0]
    parts = dict(re.findall(r"(\w+) (\{[^}]*\})", chk))
    cmp_, fal, srv, mis = (json.loads(parts[k]) for k in ("compared", "falseWater", "surveyWater", "missed"))
    by_kind = []
    for k in "MLSIG":
        by_kind.append(dict(depthFrom=CLASS_WORDS[k], cellsWithAFootOfWaterAtThatTide=cmp_[k], ofThoseGroundOnTheSurvey=fal[k],
                            falseWaterPct=round(100 * fal[k] / cmp_[k], 1) if cmp_[k] else None,
                            cellsTheSurveyShowsAsWater=srv[k], ofThoseTheDepthMapPutsAboveThatTide=mis[k],
                            missedWaterPct=round(100 * mis[k] / srv[k], 1) if srv[k] else None))
    zones = [[ft(int(x)) for x in r.split(",")] for r in raw("survey_check_raw.txt", "ZONES")[0].split(" / ")]
    return dict(
        water=dict(joinedToTheBayMouthWhenFlownKm2=round(int(water["WS"]) * cell_m2 / 1e6, 1), coveredAtAverageHighWaterKm2=round(int(water["HS"]) * cell_m2 / 1e6, 1),
                   note="Inside the area the depth map covers, shut at the bay's mouth. Survey cells are about 3.4 m across."),
        tideWhenFlown=dict(
            byLevel=[dict(tideFt=ft(cm), shareOfTheWaterPct=round(100 * n / n_lev, 1)) for cm, n in levels if n >= 5000],
            flownAt2_5FtOrUnderPct=round(100 * sum(n for cm, n in levels if ft(cm) <= LOW_TIDE_FT) / n_lev, 1),
            flownAt3_7FtPct=round(100 * sum(n for cm, n in levels if LOW_TIDE_FT < ft(cm) <= 4) / n_lev, 1),
            flownAbove4FtPct=round(100 * sum(n for cm, n in levels if ft(cm) > 4) / n_lev, 1),
            zonesNorthToSouthWestToEast_ft=zones,
            zonesNote="The tide the nearest flight caught, feet above the depth map's zero, on a coarse grid of blocks about 1.7 km across, from the north-west corner of the depth map."),
        depthMapAgainstSurvey=dict(
            byKindOfDepth=by_kind,
            falseWaterCells=sum(fal.values()), ofThoseOnFilledInCells=fal["G"] + fal["I"],
            missedWaterCells=sum(mis.values()),
            rule=["False water: the depth map has a foot or more of water at the tide the flight caught, yet none of the cell's four survey cells is water and the lowest of them stands 0.30 m or more above that tide.",
                  "Missed water: all four survey cells are water, yet the depth map's bed is a foot or more above that tide."]),
        blocks=dict(file="depth-map-trust.csv", blocksWithDepths=len(blocks), mostlyMeasured=tally["L"] + tally["M"] + tally["l"] + tally["m"],
                    mostlyFilledIn=tally["G"] + tally["I"] + tally["g"] + tally["i"], withATenthOrMoreFalseWater=tally["g"] + tally["i"] + tally["l"] + tally["m"],
                    ofThoseMostlyFilledIn=tally["g"] + tally["i"],
                    note="Blocks of 32 by 32 depth-map cells, about 217 m across."))


def build():
    rows = narrows()
    chk = check()
    usable = [r for r in rows if r["depthIs"] == "measured" and r["depthMapDeepestFt"] != "" and r["depthMapDeepestFt"] >= 3]
    doc = {
        "what": "Narrow places found on the USGS elevation survey itself, and the depth map checked against that survey over the whole bay. Read it with survey-narrows.csv and depth-map-trust.csv.",
        "checked": "2026-11-28",
        "ourArithmetic": "All of this is our arithmetic on the USGS 3DEP elevation survey (1 m cells, flown May 2021 to May 2022), NOAA's BlueTopo depths and the depth map built from them.",
        "narrows": {
            "method": [
                "The survey lays water flat, so water when flown is found by its flatness, at the tide each flight caught.",
                "Only water joined to the bay mouth through other water counts. Pools cut off at that tide are left out.",
                "For every point of that water, the distance to its nearest edge is worked out. In mid-channel that is half the channel's width.",
                "A narrow place is where two bodies of water meet at their narrowest: taking the water from its widest parts down, the point where two separate bodies first join.",
                "Kept when it is 1,000 ft across or less and the water opens on both sides to at least 1.4 times that width and at least 20 m more.",
                "Narrow places past an island are kept too, with the width of the other way round where it could be measured.",
                "The line across each one is the shortest water's edge to water's edge line through the point, trying every 5 degrees.",
                "Narrowest first, dropping any within 150 m of one already kept, as the first search did.",
            ],
            "columns": {
                "waterWidthWhenFlownFt, tideWhenFlownFt": "the width of the water on the line when the survey was flown, and the tide then, in feet above the depth map's zero. Good to about 11 ft (one survey cell each side).",
                "flownNearLowTide": f"yes when that tide was {LOW_TIDE_FT} ft or under. Then the width is close to the low-tide channel. Otherwise the low-tide channel is narrower than shown.",
                "netSharePct": "38 ft divided by that width.",
                "highWaterWidthFt": "the same line run out to Eastport's average high-water line each way. Blank where it ran out of the searched area.",
                "groundToCrossA_ft, groundToCrossB_ft": "ground between the water's edge when flown and the high-water line, on each side.",
                "kind, otherWayRoundFt, otherWayRoundUnderFt": "whether this is the widest way between two bodies of water, or a way past an island. For an island, the narrowest point of the way round the other side, or an upper bound on it where the search gave out.",
                "opensToFt": "how wide the water opens beyond the narrow place (the smaller side).",
                "bankARiseFt, bankBRiseFt": "the highest ground within 15 m beyond each high-water line, above average high water.",
                "depthMapDeepestFt, depthMapAtPointFt": "the depth map's deepest depth at low tide on the line between the water's edges, and its depth at the point. Negative dries.",
                "depthIs, lineMeasuredPct, lineFilledNoSurveyPct, lineFilledBetweenSoundingsPct, noaaUncertaintyFt": "where those depths came from, as in spot-depth-source.csv.",
                "netHidden": "from depthMapDeepestFt, by the same rule as bay-narrows.csv, but only where the depth is measured.",
                "sameAsBaySpot, sameAsM, thatSpotsSurveyCheck": "the nearest of the 123 first bay spots within 200 m, the metres to it, and how that spot fared in bay-lines.csv.",
            },
            "counts": {
                "found": len(rows),
                "byKind": Counter(r["kind"] for r in rows),
                "flownNearLowTide": sum(1 for r in rows if r["flownNearLowTide"] == "yes"),
                "nearOneOfTheFirstBaySpots": sum(1 for r in rows if r["sameAsBaySpot"]),
                "new": sum(1 for r in rows if not r["sameAsBaySpot"]),
                "depthIs": Counter(r["depthIs"] or "no depth on the depth map" for r in rows),
                "measuredAnd3FtOrMoreAtLowTide": len(usable),
                "ofThoseNetHidden": Counter(r["netHidden"] for r in usable),
                "ofThoseNew": sum(1 for r in usable if not r["sameAsBaySpot"]),
            },
            "checkedByLine": "S036, S043, S048, S049, S061 and S071 were read again straight from the survey, a reading every 2 m along each line. The water's edges fell within 2 to 4 m of the ones here. S048 has a seam between two flights in it (0.8 ft on one side, 2.1 ft on the other).",
            "cautions": [
                "The survey sees the top of the water, never the bed. Depths here are the depth map's, and they are only as good as depthIs says.",
                "Where the flight caught the tide above 2.5 ft the low-tide channel is narrower than the width shown, and may have other narrow places the survey could not see.",
                "The search finds places that are narrower than the water on both sides of them. A channel that narrows steadily toward its head has no such place and is not listed: the stream stations cover those.",
                "The thresholds (1,000 ft, 1.4 times, 20 m, 150 m) are ours.",
                "Rockweed, floats and boats can show as small bits of ground in the water. Gaps of a few metres past a small ledge are listed but mean little.",
                "Many of these are far too deep, fast or wide for a 3 ft net from a canoe. This is a list of where the water narrows, not of net spots.",
            ],
        },
        **chk,
    }
    (OUT / "survey-check.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return rows, doc


if __name__ == "__main__":
    rows, doc = build()
    print(len(rows), "narrow places")
    print(json.dumps(doc["narrows"]["counts"]))
    print(json.dumps(doc["depthMapAgainstSurvey"]["byKindOfDepth"]))
    print(json.dumps(doc["tideWhenFlown"]["byLevel"]), doc["tideWhenFlown"]["flownAt2_5FtOrUnderPct"], doc["tideWhenFlown"]["flownAt3_7FtPct"], doc["tideWhenFlown"]["flownAbove4FtPct"])
    print(json.dumps(doc["blocks"]), json.dumps(doc["water"]))
