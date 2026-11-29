"""Build the people, weed-and-weir, and current-and-wind tables for the net spots, and spot-extras.json.

Reads, in spot-data/raw/ (all read in a browser on 2026-11-28 and 29; the method is in tools/net_spot_browser_survey.js):
  people_raw.txt       2020 Census blocks and block groups, Maine E911 address points
  roads_weed_raw.txt   Maine E911 roads, Maine DMR eelgrass maps (2010, 1997), rockweed sectors, 2010 herring weir points
  state_weirs_raw.txt  the state's 2010 herring weir points
  wind_trails_raw.txt  wind by direction at Eastport airport 2001 to 2010, OpenStreetMap tracks and paths
and in the repo: the two spot tables, bay-lines.csv (run build_bay_lines.py first), the tidal current model
(data/currents.json) and the depth map's value tiles.

Writes spot-people.csv, spot-weed-weirs.csv, bay-current-wind.csv and spot-extras.json.

Run:  python3 long-term/tools/build_spot_extras.py
"""
import csv, json, math
from collections import Counter
from pathlib import Path

import numpy as np

import build_bay_lines as BL

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"
HIGH_FT = 18.8                       # average high tide on the depth map's zero
COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
RUN_MONTHS = (4, 5, 6)               # April to June, when the alewives run
OPEN_M = 800                         # "open water": half a mile or more
WINDY_KNOTS = 10
FAN = (-20, -10, 0, 10, 20)          # each direction's open water is the average of five lines, this many degrees off it
PASSES = ("agree", "depth map shows less water")      # bay spots where the elevation survey backs the depth map (bay-lines.csv)
WEIR_STATUS = {"0": "not found in 2010", "1": "active in 2010", "2": "remnants in 2010"}


def raw_line(name, tag):
    for l in (RAW / name).read_text(encoding="utf-8").splitlines():
        if l.startswith(tag + " "):
            return l[len(tag) + 1:].strip()
    raise KeyError(tag)


def num(s):
    return "" if s == "x" else int(s)


def spots():
    bay = list(csv.DictReader(open(OUT / "bay-narrows.csv", encoding="utf-8")))
    st = list(csv.DictReader(open(OUT / "stream-stations.csv", encoding="utf-8")))
    head = [dict(kind="bay", spot=b["id"], upstreamM="", lat=b["lat"], lon=b["lon"]) for b in bay]
    head += [dict(kind="stream", spot=s["stream"], upstreamM=s["upstreamM"], lat=s["lat"], lon=s["lon"]) for s in st]
    assert len(head) == 352
    return bay, st, head


def write(name, rows):
    with open(OUT / name, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


# ---------------------------------------------------------------- people, roads and tracks
def people(head):
    bg = {}
    for part in raw_line("people_raw.txt", "BG").split(" ; "):
        i, name, res, units, occ, vac, seas = part.split("|")
        bg[i] = dict(id=i, tract=i[5:9], blockGroup=i[11], residents=int(res), housingUnits=int(units), occupied=int(occ), vacant=int(vac), seasonal=int(seas))
    assert len(bg) == 35 and sum(b["residents"] for b in bg.values()) == 31095
    ids = raw_line("people_raw.txt", "BGIDS").split(",")
    cen = [e.split(",") for e in raw_line("people_raw.txt", "CEN").split(";")]
    assert len(cen) == 352 and sum(int(v) for e in cen for v in e) == 250856
    classes = raw_line("roads_weed_raw.txt", "ROADCLASSES").split("|")
    road = [e.split(",") for e in raw_line("roads_weed_raw.txt", "ROAD").split(";")]
    assert len(road) == 352 and sum(int(v) for e in road for v in e if v != "x") == 98202
    trail = [e.split(",") for e in raw_line("wind_trails_raw.txt", "TRAIL").split(";")]
    assert len(trail) == 352 and sum(int(v) for e in trail for v in e if v != "x") == 470837
    rows = []
    for h, c, r, t in zip(head, cen, road, trail):
        g = bg[ids[int(c[8])]]
        cls, keeper = classes[int(r[1])].split("/") if r[0] != "x" else ("", "")
        rows.append(dict(**h, residents800m=int(c[0]), housingUnits800m=int(c[1]), residents1600m=int(c[2]), housingUnits1600m=int(c[3]),
                         addresses400m=int(c[4]), addresses800m=int(c[5]), addresses1600m=int(c[6]), nearestAddressM=int(c[7]),
                         censusTract=g["tract"], censusBlockGroup=g["blockGroup"], blockGroupResidents=g["residents"], blockGroupHousingUnits=g["housingUnits"],
                         blockGroupSeasonalPct=round(100 * g["seasonal"] / g["housingUnits"]), blockGroupLivedInPct=round(100 * g["occupied"] / g["housingUnits"]),
                         nearestRoadM=num(r[0]), nearestRoadClass=cls, nearestRoadKeptBy=keeper, trackM=num(t[0]), pathM=num(t[1])))
    write("spot-people.csv", rows)
    return rows, bg, [bg[i] for i in ids]


# ---------------------------------------------------------------- eelgrass, rockweed sectors, the state's weir points
def weed(head):
    sectors = {}
    for part in raw_line("roads_weed_raw.txt", "SECTORS").split("|"):
        area, nums = part.split(":")
        for n in nums.split(","):
            sectors[n] = area
    recs = [e.split(",") for e in raw_line("roads_weed_raw.txt", "WEED").split(";")]
    assert len(recs) == 352 and sum(int(v) for e in recs for v in e if v != "x") == 539816
    rows = []
    for h, e in zip(head, recs):
        if h["kind"] == "bay":
            e10, c10, e97, c97, l10, l97, sec, secm, wm, ws = e
        else:
            (e10, c10, e97, c97, sec, secm, wm, ws), l10, l97 = e, "", ""
        rows.append(dict(**h, eelgrass2010M=num(e10), eelgrass2010Cover=num(c10), eelgrass1997M=num(e97), eelgrass1997Cover=num(c97),
                         lineOnEelgrass2010Pct=l10, lineOnEelgrass1997Pct=l97,
                         rockweedSector="" if sec == "x" else ("Park" if sec == "0" else "A-" + sec), rockweedArea="" if sec == "x" else sectors[sec], rockweedSectorM=num(secm),
                         stateWeirM=num(wm), stateWeirStatus="" if ws == "x" else WEIR_STATUS[ws]))
    write("spot-weed-weirs.csv", rows)
    weirs = []
    for l in (RAW / "state_weirs_raw.txt").read_text(encoding="utf-8").splitlines():
        if l and not l.startswith("#"):
            la, lo, status, _f1, _f2, near, m = l.split(",")
            weirs.append(dict(lat=float(la), lon=float(lo), status="Active" if status == "Acitve" else status, nearestBaySpot=near, nearestBaySpotM=int(m)))
    assert len(weirs) == 37 and sum(w["nearestBaySpotM"] for w in weirs) == 220191
    return rows, weirs


# ---------------------------------------------------------------- the tidal current at each bay spot
def miles(a, b, c, d):
    r = 3958.8
    p1, p2 = math.radians(a), math.radians(c)
    return 2 * r * math.asin(math.sqrt(math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(d - b) / 2) ** 2))


def toward(u, v):
    return math.degrees(math.atan2(u, v)) % 360


def compass(deg):
    return COMPASS[int((deg + 22.5) // 45) % 8]


def to_line(deg, line_bearing):
    """0 to 90: the angle between a current and the line across the passage. 90 is straight through, 0 is along the line."""
    d = abs((deg - line_bearing + 90) % 180 - 90)
    return round(d)


def currents(bay):
    cur = json.load(open(ROOT / "data" / "currents.json", encoding="utf-8"))
    pts, us, vs = cur["points"], cur["u"], cur["v"]
    hp, hw = cur["hoursPerPattern"], cur["hwPattern"]
    lw = (hw + 6) % 12
    flood = [p for p in range(12) if 0 < (p - lw) % 12 < 6]          # patterns while the tide rises at Eastport
    ebb = [p for p in range(12) if p not in flood]
    out = []
    for b in bay:
        lat, lon, line = float(b["lat"]), float(b["lon"]), int(b["lineBearingDeg"])
        i = min(range(len(pts)), key=lambda k: miles(lat, lon, pts[k][1], pts[k][0]))
        d = miles(lat, lon, pts[i][1], pts[i][0])
        row = dict(modelPointMi=round(d, 2), floodPeakKnots="", floodRunsToward="", floodRunsTowardDeg="", ebbPeakKnots="", ebbRunsToward="", ebbRunsTowardDeg="",
                   floodToLineDeg="", ebbToLineDeg="", currentRuns="", floodEndsAfterEastportHighWaterMin="", ebbEndsAfterEastportLowWaterMin="", modelDryHoursPerTide="")
        if d <= 0.5:
            u, v, dry = us[i], vs[i], pts[i][3]
            sp = [math.hypot(a, c) / 100 for a, c in zip(u, v)]
            fi, ei = max(flood, key=lambda p: sp[p]), max(ebb, key=lambda p: sp[p])
            row.update(floodPeakKnots=round(sp[fi], 2), ebbPeakKnots=round(sp[ei], 2), modelDryHoursPerTide=round(bin(dry).count("1") * hp, 1))
            if sp[fi] >= 0.1:
                fd = toward(u[fi], v[fi])
                row.update(floodRunsTowardDeg=round(fd), floodRunsToward=compass(fd), floodToLineDeg=to_line(fd, line))
            if sp[ei] >= 0.1:
                ed = toward(u[ei], v[ei])
                row.update(ebbRunsTowardDeg=round(ed), ebbRunsToward=compass(ed), ebbToLineDeg=to_line(ed, line))
            ang = [a for a in (row["floodToLineDeg"], row["ebbToLineDeg"]) if a != ""]
            if ang:
                m = sum(ang) / len(ang)
                row["currentRuns"] = "through the passage" if m >= 60 else "at a slant" if m >= 30 else "along the line, past the passage"
            if sp[fi] >= 0.1:
                # the turn of the tide at the point: where the current along the flood's line changes sign
                fx, fy = u[fi] / (sp[fi] * 100), v[fi] / (sp[fi] * 100)
                p = [u[k] * fx + v[k] * fy for k in range(12)]
                is_dry = [bool(dry >> k & 1) for k in range(12)]

                def turn(sign, near):
                    best = None
                    for k in range(12):
                        k2 = (k + 1) % 12
                        if is_dry[k] or is_dry[k2] or not (sign * p[k] > 0 and sign * p[k2] <= 0):
                            continue
                        x = k + p[k] / (p[k] - p[k2])
                        off = ((x - near + 6) % 12 - 6) * hp * 60
                        if best is None or abs(off) < abs(best):
                            best = off
                    return "" if best is None or abs(best) > 180 else int(round(best / 5) * 5)
                row.update(floodEndsAfterEastportHighWaterMin=turn(1, hw), ebbEndsAfterEastportLowWaterMin=turn(-1, lw))
        out.append(row)
    return out, dict(hoursBetweenPatterns=hp, highWaterPattern=hw, lowWaterPattern=round(lw, 2), points=len(pts))


# ---------------------------------------------------------------- open water upwind of each bay spot, and the wind
def wind_rose():
    rose = {}
    for l in (RAW / "wind_trails_raw.txt").read_text(encoding="utf-8").splitlines():
        if l.startswith("ROSE "):
            p = l.split()
            rose[int(p[1])] = dict(n=int(p[3]), all=[int(x) for x in p[9].split(",")], ten=[int(x) for x in p[11].split(",")])
            assert sum(rose[int(p[1])]["all"]) == int(p[5]) and sum(rose[int(p[1])]["ten"]) == int(p[7])
    assert len(rose) == 12
    return rose


MOUTH_LINE = ((-66.998, 44.8945), (-66.99, 44.8655))   # the bay's mouth line in data/geo.json; the depth map stops 300 m east of it


def east_of_mouth_m(r, c):
    """Metres east of the mouth line for a grid cell (negative: inside the bay)."""
    n = 2 ** BL.Z
    lon = (c / 256 + BL.X0) / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (r / 256 + BL.Y0) / n))))
    kx, ky = math.cos(math.radians(44.88)) * 111320, 111132
    (ax, ay), (bx, by) = MOUTH_LINE
    ux, uy = (bx - ax) * kx, (by - ay) * ky
    L = math.hypot(ux, uy)
    px, py = (lon - ax) * kx, (lat - ay) * ky
    return (px * -uy + py * ux) / L * (1 if -uy > 0 else -1)


def open_water(bay, lines):
    bed = BL.load_grid()
    h, w = bed.shape
    wet = np.nan_to_num(bed, nan=99) < HIGH_FT
    pix = 40075016.686 * math.cos(math.radians(44.89)) / 2 ** BL.Z / 256
    out = []
    for b in bay:
        r0, c0 = BL.rc(float(b["lat"]), float(b["lon"]))
        row = {f"openWater{d}_M": "" for d in COMPASS}
        row.update(longestOpenWaterM="", longestOpenWaterFrom="", openWaterRunsOffTheMap="")
        passes = lines[b["id"]]["depthMapAgainstSurvey"] in PASSES
        if passes and not wet[r0, c0]:          # the point sits on a bank cell: start from the nearest water within 20 m
            near = [(math.hypot(dr, dc), r0 + dr, c0 + dc) for dr in range(-3, 4) for dc in range(-3, 4) if 0 <= r0 + dr < h and 0 <= c0 + dc < w and wet[r0 + dr, c0 + dc]]
            if near:
                _, r0, c0 = min(near)
        if passes and wet[r0, c0]:
            off = []
            for k, d in enumerate(COMPASS):
                runs = []
                for f in FAN:
                    a = math.radians(k * 45 + f)
                    dr, dc = -math.cos(a) * 0.5, math.sin(a) * 0.5
                    n = 0
                    while True:
                        r, c = int(r0 + 0.5 + dr * (n + 1)), int(c0 + 0.5 + dc * (n + 1))
                        if not (0 <= r < h and 0 <= c < w):
                            if d not in off:
                                off.append(d)
                            break
                        if not wet[r, c]:
                            if east_of_mouth_m(r, c) >= 280 and d not in off:      # the line ran out through the bay's mouth, where the depth map stops
                                off.append(d)
                            break
                        n += 1
                    runs.append(n * 0.5 * pix)
                row[f"openWater{d}_M"] = int(round(sum(runs) / len(runs), -1))
            best = max(COMPASS, key=lambda d: row[f"openWater{d}_M"])
            row.update(longestOpenWaterM=row[f"openWater{best}_M"], longestOpenWaterFrom=best, openWaterRunsOffTheMap=" ".join(off))
        out.append(row)
    return out


def wind_columns(fetch_rows, rose):
    n = sum(rose[m]["n"] for m in RUN_MONTHS)
    ten = [sum(rose[m]["ten"][k] for m in RUN_MONTHS) for k in range(8)]
    for row in fetch_rows:
        if row["longestOpenWaterM"] == "":
            row.update(openWaterUpwindWhenWindyAprJunM="", windyOverOpenWaterAprJunPct="")
            continue
        f = [row[f"openWater{d}_M"] for d in COMPASS]
        row["openWaterUpwindWhenWindyAprJunM"] = int(round(sum(t * x for t, x in zip(ten, f)) / sum(ten), -1))
        row["windyOverOpenWaterAprJunPct"] = round(100 * sum(t for t, x in zip(ten, f) if x >= OPEN_M) / n, 1)
    by_month = []
    for m in range(1, 13):
        r = rose[m]
        by_month.append(dict(month=MONTHS[m - 1], readings=r["n"],
                             at5KnotsOrMorePct={d: round(100 * r["all"][k] / r["n"], 1) for k, d in enumerate(COMPASS)},
                             at10KnotsOrMorePct={d: round(100 * r["ten"][k] / r["n"], 1) for k, d in enumerate(COMPASS)}))
    run = dict(months="April to June", readings=n, at10KnotsOrMorePct={d: round(100 * ten[k] / n, 1) for k, d in enumerate(COMPASS)},
               at10KnotsOrMoreFromAnyDirectionPct=round(100 * sum(ten) / n, 1))
    return by_month, run


# ---------------------------------------------------------------- the lot
def build():
    bay, st, head = spots()
    lines = {r["id"]: r for r in csv.DictReader(open(OUT / "bay-lines.csv", encoding="utf-8"))}
    ppl, bg_all, bg_ours = people(head)
    wd, weirs = weed(head)
    cur, cur_meta = currents(bay)
    rose = wind_rose()
    fetch = open_water(bay, lines)
    by_month, run = wind_columns(fetch, rose)
    cw = [dict(id=b["id"], lat=b["lat"], lon=b["lon"], surveySays=lines[b["id"]]["surveySays"], depthMapAgainstSurvey=lines[b["id"]]["depthMapAgainstSurvey"],
               lineBearingDeg=b["lineBearingDeg"], **c, **f) for b, c, f in zip(bay, cur, fetch)]
    write("bay-current-wind.csv", cw)

    ok = {b["id"] for b in bay if lines[b["id"]]["depthMapAgainstSurvey"] in PASSES}
    bay_p, st_p = [r for r in ppl[:123] if r["spot"] in ok], ppl[123:]
    bay_w = [r for r in wd[:123] if r["spot"] in ok]
    water = [r for r in cw if r["id"] in ok]
    doc = {
        "what": "People, roads and tracks, eelgrass, rockweed sectors, the state's weir points, the tidal current's direction and the wind's reach at the net spots. Read it with spot-people.csv, spot-weed-weirs.csv, bay-current-wind.csv and bay-lines.csv.",
        "baySpotsThatPass": "The counts for bay spots here cover the 87 that pass the elevation survey's check: depthMapAgainstSurvey in bay-lines.csv is 'agree' or 'depth map shows less water'. The other 36, all in South Bay, are in the tables but not in the counts.",
        "checked": "2026-11-29",
        "people": {
            "sources": [
                "US Census Bureau, 2020 Census blocks (TIGERweb, Tracts_Blocks layer 12): residents (POP100) and housing units (HU100) by block.",
                "2020 Census Demographic and Housing Characteristics by block group, from Esri's copy (USA_Census_2020_DHC_Housing_Units): housing units, occupied, vacant, and vacant for seasonal, recreational or occasional use.",
                "Maine E911 address points (Maine_E911_Addresses_Feature) and roads (Maine_E911_Roads_Feature), Maine GeoLibrary.",
                "OpenStreetMap tracks, paths, footways and cycleways, through the Overpass API. © OpenStreetMap contributors.",
            ],
            "method_ourArithmetic": [
                "residents800m, housingUnits800m and the 1,600 m pair: each census block's count times the share of the block inside the circle, added up. The share is counted on points 80 m apart.",
                "addresses400m, 800m, 1600m and nearestAddressM: E911 address points, leaving out vacant lots, parking, cemeteries, towers, parks, utilities, boat landings, airports and attractions (4,374 of 4,632 kept).",
                "blockGroupSeasonalPct: homes the census counted as vacant for seasonal, recreational or occasional use, as a share of all homes in the spot's block group. blockGroupLivedInPct: occupied homes as a share.",
                "nearestRoadM, nearestRoadClass, nearestRoadKeptBy: the nearest E911 road of any kind, private roads included. Blank at 3,000 m or more.",
                "trackM, pathM: the nearest OpenStreetMap track, and the nearest path, footway or cycleway. Blank at 2,000 m or more.",
            ],
            "blockGroupsWithSpots": [dict(tract=g["tract"], blockGroup=g["blockGroup"], residents=g["residents"], housingUnits=g["housingUnits"], occupied=g["occupied"],
                                          seasonal=g["seasonal"], seasonalPct=round(100 * g["seasonal"] / g["housingUnits"]),
                                          spots=sum(1 for r in ppl if r["censusTract"] == g["tract"] and r["censusBlockGroup"] == g["blockGroup"])) for g in bg_ours],
            "washingtonCounty": dict(blockGroups=len(bg_all), residents=sum(g["residents"] for g in bg_all.values()), housingUnits=sum(g["housingUnits"] for g in bg_all.values()),
                                     occupied=sum(g["occupied"] for g in bg_all.values()), seasonal=sum(g["seasonal"] for g in bg_all.values())),
            "counts": {
                "baySpotsThatPassTheSurveyCheck": len(bay_p),
                "ofThoseWithNoAddressWithin400m": sum(1 for r in bay_p if r["addresses400m"] == 0),
                "ofThoseWithNoAddressWithin800m": sum(1 for r in bay_p if r["addresses800m"] == 0),
                "streamStationsWithNoAddressWithin400m": sum(1 for r in st_p if r["addresses400m"] == 0),
                "streamStationsWithNoAddressWithin800m": sum(1 for r in st_p if r["addresses800m"] == 0),
                "spotsWithATrackOrPathWithin100m": sum(1 for r in ppl if (r["trackM"] != "" and r["trackM"] <= 100) or (r["pathM"] != "" and r["pathM"] <= 100)),
                "nearestRoadClasses": dict(Counter((r["nearestRoadClass"] + (", " + r["nearestRoadKeptBy"] if r["nearestRoadKeptBy"] else "")) or "none within 3,000 m" for r in ppl)),
            },
            "cautions": [
                "The Census Bureau adds statistical noise to block counts to protect privacy. A block's figure can be off by a few people, so read the 800 m figures as rough.",
                "The census counted people where they lived on April 1, 2020. Summer people are not residents. The seasonal share is by block group, which is far bigger than a spot's surroundings.",
                "An E911 address point is a building or lot with an address. It does not say whether anyone is there. Only 11 in the box are marked seasonal, so the address layer can't split year-round from summer homes.",
                "OpenStreetMap's tracks and paths are whatever volunteers have drawn. A spot with none nearby may still have a woods road.",
                "No names, phone numbers or street addresses were copied.",
            ],
        },
        "weedAndWeirs": {
            "sources": [
                "Maine DMR eelgrass maps: 2010 (flown 2009) and 1997 (surveyed 1993 to 1997), MaineDMR_Eelgrass layers 2 and 3. In our box: 61 beds, 221 acres in 2010; 579 beds, 1,257 acres in 1997.",
                "Maine DMR Cobscook Bay rockweed sectors (MaineDMR_Cobscook_Rockweed_Sectors): 36 numbered sectors and one called Park.",
                "Maine DMR herring weirs 2010 (MaineDMR_Herring_Weirs_2010): 37 points in our box.",
            ],
            "columns": [
                "eelgrass2010M, eelgrass1997M: metres to the nearest mapped bed. 0 is on a bed. Blank is 1,000 m or more. Cover is the state's class, 1 thinnest to 4 thickest.",
                "lineOnEelgrass2010Pct, lineOnEelgrass1997Pct (bay): share of the line across the passage that lies on a mapped bed.",
                "rockweedSector, rockweedArea, rockweedSectorM: the state's rockweed harvest sector within 500 m, and metres to it (0 is inside).",
                "stateWeirM, stateWeirStatus: the nearest point on the state's 2010 weir layer. Blank at 5,000 m or more.",
            ],
            "stateWeirPoints": weirs,
            "stateWeirStatusCounts": dict(Counter(w["status"] for w in weirs)),
            "counts": {
                "baySpotsThatPassTheSurveyCheck": len(bay_w),
                "ofThoseWithin100mOfEelgrassIn1997": sum(1 for r in bay_w if r["eelgrass1997M"] != "" and r["eelgrass1997M"] <= 100),
                "ofThoseWithin100mOfEelgrassIn2010": sum(1 for r in bay_w if r["eelgrass2010M"] != "" and r["eelgrass2010M"] <= 100),
                "ofThoseWhoseLineCrossedEelgrassIn1997": [r["spot"] for r in bay_w if r["lineOnEelgrass1997Pct"] not in ("", "0")],
                "ofThoseWhoseLineCrossedEelgrassIn2010": [r["spot"] for r in bay_w if r["lineOnEelgrass2010Pct"] not in ("", "0")],
                "ofThoseWithin1000mOfAStateWeirPoint": [r["spot"] for r in bay_w if r["stateWeirM"] != "" and r["stateWeirM"] <= 1000],
            },
            "cautions": [
                "The two eelgrass maps were made 12 to 16 years apart and the later one shows a sixth of the earlier acreage in our box. Neither is current.",
                "The rockweed layer marks harvest sectors, not where the weed grows. It says who else may be working that shore, no more.",
                "The weir layer's status is from 2010. It also holds a name, address and phone number for each weir; those are people's details and were not copied. Its spelling 'Acitve' is read as Active.",
                "Old weir sites on old charts were not looked at by eye. The weir sites here are the state's 2010 points and the ones NOAA's current charts draw (chart-features.json).",
            ],
        },
        "currentDirection": {
            "source": "The tidal current model already in the repo (data/currents.json): NOAA's WebGNOME location file for Passamaquoddy Bay, from the Bedford Institute of Oceanography's QUODDY model. Twelve pictures of the current through one average tide.",
            "model": cur_meta,
            "method_ourArithmetic": [
                "Each bay spot takes the nearest model point within half a mile (modelPointMi). The model's points are 400 m or more apart, so several spots can share one.",
                "floodPeakKnots and ebbPeakKnots: the fastest of the pictures while the tide rises at Eastport, and while it falls. floodRunsToward and ebbRunsToward: the way the water is going then.",
                "floodToLineDeg, ebbToLineDeg: the angle between that current and the line across the passage (lineBearingDeg). 90 is straight through the passage, 0 is along the line. Blank under 0.1 knots.",
                "currentRuns: through the passage at 60 degrees or more (the two averaged), at a slant from 30 to 60, along the line under 30.",
                "floodEndsAfterEastportHighWaterMin: minutes after high water at Eastport that the current at the point stops running the flood's way. ebbEndsAfterEastportLowWaterMin: the same for the ebb, after Eastport's low water. Negative is before. Found by a straight line between two pictures 62 minutes apart, rounded to 5 minutes.",
                "modelDryHoursPerTide: hours a tide the model has its point dry.",
            ],
            "counts": {
                "baySpotsWithAModelPoint": sum(1 for r in cw if r["floodPeakKnots"] != ""),
                "ofTheSpotsThatPassTheSurveyCheck": len(water),
                "currentRuns": dict(Counter(r["currentRuns"] or "under 0.1 knots or no model point" for r in water)),
            },
            "cautions": [
                "The model point is not in the passage. In a narrow passage the water has to run along the passage whatever the model's nearest point says. Read currentRuns as: does the main stream nearby set through this passage or past it.",
                "The model reads low on speed (NOAA's strongest peaks at its four stations are 1.4 to 2.3 times the model's fastest), and no direction here was checked against a measured one.",
                "The turn of the tide is good to a quarter of an hour at best. The pilot book says slack water in the fast narrows lasts 5 to 15 minutes.",
                "It is one average tide. Spring tides run harder and neap tides slacker.",
            ],
        },
        "wind": {
            "source": "Eastport Municipal Airport (EPM), hourly and special readings 2001 to 2010, from the Iowa Environmental Mesonet's ASOS archive. Counted here by the direction the wind blows from (ourArithmetic).",
            "byMonth": by_month,
            "runSeason": run,
            "method_ourArithmetic": [
                f"openWaterN_M to openWaterNW_M: metres of water lying that way from the spot, on the depth map at an average high tide. Each is the average of five lines fanned {FAN[-1]} degrees either side. Rounded to 10 m.",
                "A wind from the north builds its waves over openWaterN_M, and so on round the compass.",
                "openWaterRunsOffTheMap: directions where a line reached the edge of the depth map, so the true figure is larger.",
                f"openWaterUpwindWhenWindyAprJunM: the open water upwind, averaged over the April to June readings of {WINDY_KNOTS} knots or more, by direction.",
                f"windyOverOpenWaterAprJunPct: share of all April to June readings with {WINDY_KNOTS} knots or more from a direction with {OPEN_M} m (half a mile) or more of open water.",
                "Blank at the 36 bay spots that fail the elevation survey's check (bay-lines.csv): the depth map's water there is not to be trusted.",
            ],
            "counts": {
                "baySpotsWithFigures": len([r for r in cw if r["longestOpenWaterM"] != ""]),
                "ofThoseWithNoHalfMileOfOpenWaterAnyWay": sum(1 for r in cw if r["longestOpenWaterM"] != "" and r["longestOpenWaterM"] < OPEN_M),
                "ofThoseWindyOverOpenWater5PctOrMore": sum(1 for r in cw if r["windyOverOpenWaterAprJunPct"] != "" and r["windyOverOpenWaterAprJunPct"] >= 5),
            },
            "cautions": [
                "The wind is from the airport, not the water, and the record is 2001 to 2010.",
                "Open water is measured at high tide. At low tide the flats cut it short.",
                "In South Bay the depth map shows water over islands and ledges (see bay-lines.csv), so open water reads too long for any line that crosses it.",
                "Waves also come round corners and the tide running against the wind steepens them. This is a first sort, not a forecast.",
            ],
        },
        "fishSurveyFykeNets": {
            "source": "Vieser, Zydlewski and McCleave (2018), Finfish diversity and distribution in a boreal, macrotidal bay, Northeastern Naturalist 25(4): 545-570. Sampling in May, June, August and September, 2011 to 2013.",
            "url": "https://www.eaglehill.us/NENAonline/articles/NENA-25-4/12-Zydlewski.shtml",
            "read": "2026-11-29, through a text reader, not by eye. Check the paper before leaning on a figure.",
            "alreadyInTheRepo": "data/netting/findings.md, section 2, has the 2012 fyke catch by month (94 fish in 25 sets, 60 tomcod, 1 alewife) and the three fyke sites.",
            "whatItGives": [
                "No fyke catch by site, sub-bay or month. The paper uses the fyke catch only to list species, because of 'low catch and variable effort'.",
                "Atlantic tomcod was the most abundant fish in the fyke nets (121 fish).",
                "The fyke nets were 1.2 m high with one wing of 9.1 m and one of 18.3 m, 2.5 cm mesh throughout, and a cod end in three sections, each behind a tapered throat 30.5 cm across.",
                "Two nets were set by hand at low tide to fish from mid-flood to mid-ebb, cod ends parallel to the shore, wings angled away in a Y.",
                "The text says fyke nets were used in 2012 and 2013, at the northern site in each sub-bay, leaving out the Pennamaquan River site.",
                "The paper counts 72 fyke sets against 390 seine hauls, 112 benthic trawls and 111 pelagic trawls.",
            ],
            "alewifeAllGears": {
                "what": "Alewives caught by all gears together, by month, as the paper's species table gives them. 3,347 in all. Alewife was taken by benthic trawl, pelagic trawl, seine and fyke net; the seine took a third or more.",
                "byMonth": [dict(year=2011, month="Sep", fish=13), dict(year=2012, month="Jun", fish=735), dict(year=2012, month="Aug", fish=289), dict(year=2012, month="Sep", fish=88),
                            dict(year=2013, month="May", fish=5), dict(year=2013, month="Aug", fish=1642), dict(year=2013, month="Sep", fish=573)],
                "note": "The other sampled months had none or one. No sub-bay or site is given for alewife, and no fyke-only count.",
            },
            "notFound": "The thesis behind the paper, which may hold catch tables by site, was not found online.",
        },
        "notDone": [
            "Old charts were not compared by eye for old weir sites.",
            "Fish-eating birds were left out at Brett's word.",
            "Air photos wait for the build.",
        ],
    }
    (OUT / "spot-extras.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return ppl, wd, cw, doc


if __name__ == "__main__":
    ppl, wd, cw, doc = build()
    print(len(ppl), len(wd), len(cw), "rows")
    print(json.dumps(doc["people"]["counts"])[:600])
    print(json.dumps(doc["weedAndWeirs"]["counts"]))
    print(json.dumps(doc["currentDirection"]["counts"]))
    print(json.dumps(doc["wind"]["counts"]), json.dumps(doc["wind"]["runSeason"]))
