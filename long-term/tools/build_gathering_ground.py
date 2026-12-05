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

Nothing here is loaded by the site. The "could suit" columns are our reading of where each food
lives, set against old maps. They have not been checked on the ground.
"""
import csv
import json
import math
import os
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
SHORE = os.path.join(HERE, "..", "data", "netting", "shore-depth")
OUT = os.path.join(HERE, "..", "data", "gathering")
RAW = os.path.join(OUT, "raw")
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

    # ---------- points ----------
    points = []
    for g, t in zip(grid, tags):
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
        })
    yn = lambda b: "yes" if b else ""
    write_csv("ground-at-shore-points.csv",
              ["lat", "lon", "band", "lowTideFt", "measuredBy", "ground", "groundCode", "seafloor", "clamArea2010",
               "musselBed2010", "scallopGround2010", "waterClass", "closedArea", "eelgrass1997", "eelgrass2010",
               "wormFlat", "town", "area", "rockweedSector", "clams", "mussels", "periwinkles", "urchins"],
              [[p["lat"], p["lon"], p["band"], p["lowTideFt"], p["measuredBy"], p["ground"], p["unit"], p["seafloor"],
                yn(p["clam"]), yn(p["mussel"]), yn(p["scallop"]), p["cls"], p["closed"],
                p["eel1997"] if p["eel1997"] != "0" else "", p["eel2010"] if p["eel2010"] != "0" else "",
                p["worm"], p["town"], p["area"], p["sector"], p["clams"], p["mussels"], p["periwinkles"], p["urchins"]]
               for p in points])

    # ---------- urchin survey sites ----------
    sites = rows(os.path.join(RAW, "urchin-dive-survey-sites.csv"))
    site_ll = [(float(s["lat"]), float(s["lon"])) for s in sites]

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
            "nearestUrchinSurveySiteFt", "guessPct"]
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
        rec["guessPct"] = b["guessPct"]
        rec["_lat"], rec["_lon"] = round(clat, 5), round(clon, 5)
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

    print("points", len(points), "blocks", len(body), "points outside any block", missed)
    for food, v in foods.items():
        print(food, "A", v["aAcres"], "B", v["bAcres"], "A closed", v["aAcresInClosedWater"], "blocks", v["blocksWithA"])


if __name__ == "__main__":
    main()
