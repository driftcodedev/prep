"""Build long-term/data/netting/spot-data/ from the raw measurements gathered on 2026-11-28.

The raw rows were measured in a browser from OpenStreetMap (Overpass API) because this
workspace cannot reach map servers: tools/net_spot_browser.js is the method. This script only
tidies them and adds what the repo already knows (towns, tidal currents, launches, seal ledges).

Run:  python3 long-term/tools/build_net_spot_data.py
It reads stream_rows_raw.txt, bay_rows_raw.txt and bay_islands_raw.txt from spot-data/raw/.
houses-to-spots.csv also reads bay-lines.csv when it is there (build_bay_lines.py writes it from bay-narrows.csv),
so on a first build run this script, then build_bay_lines.py, then this script again.
"""
import csv, json, math, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT / "raw"

REACH_FT = 38      # 3 ft mouth plus two 25 ft wings at 45 degrees
NET_FT = 3         # hoop diameter and wing depth
RISE_FT = 18.8     # average tide rise used by data/net-depth

PROT = {2: "Cobscook Bay State Park", 9: "Hersey Cove Preserve", 18: "Cobscook Bay Wildlife Management Area",
        21: "Cobscook Bay WMA, Race Point Unit", 22: "Cobscook Bay WMA, Commissary Point", 23: "Cobscook Bay WMA, Dennison Point Unit",
        25: "Dennys River Sportsman's Club Preserve", 26: "Treat Island Preserve", 27: "Mathews Island Preserve",
        28: "Reversing Falls Preserve", 37: "Island Coves (Cobscook Shores)", 38: "Morrison Cove Park (Cobscook Shores)",
        40: "Denbow Bluffs (Cobscook Shores)", 43: "Race Point (Cobscook Shores)", 44: "Birch Islands Preserve (Cobscook Shores)",
        45: "Clark Point Preserve (Cobscook Shores)", 46: "Hardscrabble River Preserve (Cobscook Shores)",
        47: "Riverside Fields Preserve (Cobscook Shores)", 52: "Sipp Bay Preserve", 56: "Cobscook Bay WMA, Horan Head Unit",
        62: "Denbow Point Preserve", 63: "Moosehorn National Wildlife Refuge, Edmunds Unit", 64: "Hog Island (The Nature Conservancy)",
        65: "Rodgers Island (Town of Lubec)", 66: "Long Island Preserve (The Nature Conservancy)", -1: ""}

# Public launches (OpenStreetMap slipways not marked private, with the names sources give them).
LAUNCHES = [("Pennamaquan River Boat Launch, Pembroke", 44.92428, -67.12816), ("Pembroke, head of tide (tidal slipway)", 44.95324, -67.16043),
            ("Whiting Bay carry-in (tidal canoe launch)", 44.85734, -67.14794), ("Johnson Bay Boat Launch, Lubec", 44.86246, -66.98384),
            ("Bucknam Place, Eastport", 44.91029, -66.98463), ("Eastport (tidal slipway)", 44.90623, -66.98447),
            ("Eastport, Deep Cove side (tidal slipway)", 44.90714, -67.01613), ("Perry (slipway)", 44.94955, -67.03834),
            ("Perry, Passamaquoddy Bay side (tidal slipway)", 44.9728, -67.0535), ("Leighton Neck, Pembroke (slipway)", 44.89752, -67.11277),
            ("Outer coast, Trescott (tidal slipway)", 44.77384, -67.05695)]

# Seal haul-out ledges: [lat, lon, most seals counted in one survey, survey years] (Gilbert aerial surveys, 1981-2001, via GBIF).
SEALS = [(44.870, -67.060, 1, "2001"), (44.915, -67.116, 45, "1981-2001"), (44.887, -67.059, 35, "1981-2001"), (44.816, -67.153, 43, "1997-2001"),
         (44.878, -67.076, 27, "2001"), (44.882, -67.144, 6, "1986-2001"), (44.864, -67.052, 23, "1993-2001"), (44.848, -67.043, 12, "1981-2001"),
         (44.864, -67.118, 123, "1993-2001"), (44.873, -67.113, 34, "1997-2001"), (44.844, -67.147, 14, "1981-1997"), (44.824, -67.143, 42, "1981-1997"),
         (44.905, -67.173, 19, "1986-1997"), (44.892, -67.168, 60, "1981-1997"), (44.860, -67.117, 2, "1997"), (44.860, -67.111, 5, "1993-1997"),
         (44.839, -66.975, 18, "1997"), (44.827, -66.975, 19, "1997"), (44.864, -67.115, 15, "1993"), (44.867, -67.112, 48, "1993"),
         (44.931, -67.149, 8, "1993"), (44.914, -67.119, 1, "1993"), (44.915, -67.067, 2, "1993"), (44.873, -67.150, 78, "1986-1993"),
         (44.879, -67.127, 2, "1993"), (44.846, -67.045, 2, "1993"), (44.896, -67.120, 1, "1993"), (44.904, -67.102, 37, "1981-1993"),
         (44.917, -67.044, 18, "1986-1993"), (44.853, -67.114, 9, "1986"), (44.848, -67.109, 23, "1986"), (44.926, -67.052, 9, "1986"),
         (44.912, -67.195, 5, "1981")]

# Aquaculture leases in Cobscook Bay: lat, lon, site, place, status (A active, T ended), what is grown.
# Maine DMR lease service, last changed 2023-09-22. Salmon sites have pens, boats and crews.
LEASES = [(44.8985, -67.0093, "COB BC", "Broad Cove, Eastport", "A", "salmon"), (44.9346, -67.1041, "COB EB", "East Bay, southeast of Leach Point, Perry", "T", "shellfish and seaweed"),
          (44.8744, -66.9869, "COB TE", "southeast of Treat Island, Johnson Bay", "A", "salmon"), (44.8915, -67.0254, "COB CC", "Comstock Point, Lubec", "A", "salmon"),
          (44.8938, -66.9901, "COB PC", "Prince Cove, Eastport", "A", "salmon"), (44.8977, -67.0165, "COB SH", "off Shackford Head, Eastport", "T", "salmon"),
          (44.9052, -67.0219, "COB DC", "Deep Cove, Eastport", "A", "salmon"), (44.9054, -67.0474, "COB GS", "off Gove Point, Seward Neck, Lubec", "T", "salmon"),
          (44.9119, -67.0278, "COB MI2", "south of Matthews Island, Eastport", "A", "salmon"), (44.9149, -67.0526, "COB BS", "between Birch Point and Goose Island", "T", "salmon"),
          (44.9312, -67.0116, "COB JK", "south of Kendall Head, Johnson Cove, Eastport", "A", "salmon"), (44.8743, -67.0087, "COB RN2", "north of Rodgers Island, Lubec", "A", "salmon"),
          (44.8646, -66.9936, "COB LU2", "eastern Johnson Bay, Lubec", "A", "salmon"), (44.9189, -66.9955, "COB HP", "Harris Cove, Eastport", "A", "salmon"),
          (44.896, -67.0618, "COB SB", "South Bay, Lubec", "A", "salmon"), (44.9172, -67.0574, "COB BP", "Birch Point, Perry", "A", "salmon"),
          (44.876, -66.9948, "COB TW", "southeast of Treat Island", "A", "salmon"), (44.8644, -67.0584, "COB FH", "between Hog and Long Islands, South Bay", "T", "shellfish")]

# Bottom type, read at each spot from two Maine Geological Survey maps (raw/bottom_raw.txt, "shore unit/seafloor unit").
# Shore units are the Coastal Marine Geologic Environments map (1976 series). Each is (name, the map files it between the tide lines,
# the map's guess at the fastest current). The map gives speeds in metres a second; 1 m/s is about 2 knots.
SHORE = {"F": ("mud flat", True, ""), "M": ("ledge", True, ""), "B5": ("low-energy beach", True, ""), "Mp": ("point or lateral bar", True, ""),
         "F1": ("coarse-grained flat", True, ""), "F5": ("algal flat", True, ""), "F6": ("veneered ramp", True, ""), "Br": ("boulder ramp", True, ""),
         "B3": ("gravel beach", True, ""), "Mc": ("river channel between the tide lines", True, ""), "M1": ("high salt marsh", True, ""),
         "M2": ("low salt marsh", True, ""), "Fe": ("eelgrass flat", False, ""), "Fm": ("mud flat below low tide", False, ""),
         "Fc": ("coarse-grained flat below low tide", False, ""), "C1": ("tidal channel", False, "over 4 knots"),
         "C2": ("tidal channel", False, "2 to 4 knots"), "C3": ("tidal channel", False, "under 2 knots"),
         "C4": ("estuarine channel", False, ""), "C5": ("estuarine flood channel", False, ""), "C7": ("inlet channel", False, ""),
         "Sz": ("man-made land", False, ""), "-": ("not mapped", False, "")}
# Seafloor units are the Inner Continental Shelf map (1:100,000): R rock, G gravel, S sand, M mud.
SEAFLOOR = {"Rr": "rock", "Mm": "mud", "Ss": "sand", "Gg": "gravel", "LAND": "mapped as land", "unmapped": "not mapped", "?": "not mapped", "": "not mapped"}


def bottom(code):
    shore, _, sea = code.partition("/")
    units = [SHORE.get(u, (u, False, "")) for u in shore.split("+")]
    return dict(bottom=" and ".join(dict.fromkeys(u[0] for u in units)), mappedBetweenTideLines="yes" if any(u[1] for u in units) else "no",
                seafloor=SEAFLOOR.get(sea, sea), channelSpeedOnMap=next((u[2] for u in units if u[2]), ""))


# Stream notes: where OpenStreetMap's coastline stops (its head of tide) and whether the stream reaches Cobscook Bay.
STREAMS = {
    "Dennys River": dict(inBay=True, run="large", coastEnd=(3100, 44.90455, -67.22776), end=(44.91022, -67.19651)),
    "Cathance Stream": dict(inBay=True, run="joins the Dennys", coastEnd=None, end=(44.89344, -67.23439)),
    "Pennamaquan River": dict(inBay=True, run="large", coastEnd=(8550, 44.95304, -67.16057), end=(44.90707, -67.09413)),
    "Hardscrabble River": dict(inBay=True, run="none known", coastEnd=None, end=(44.90734, -67.09384)),
    "Wilson Stream": dict(inBay=True, run="none known", coastEnd=(750, 44.93336, -67.22552), end=(44.92836, -67.2197)),
    "Orange River": dict(inBay=True, run="small, blocked at the first dam", coastEnd=(11000, 44.79169, -67.17265), end=(44.87986, -67.14601)),
    "East Stream": dict(inBay=True, run="none known", coastEnd=(1900, 44.79624, -67.14931), end=(44.79856, -67.17007)),
    "Hobart Stream": dict(inBay=True, run="none known", coastEnd=(900, 44.89069, -67.19237), end=(44.88965, -67.1821)),
    "Boyden Stream": dict(inBay=False, run="has a run (Little River; outside Cobscook Bay)", coastEnd=(3800, 44.97487, -67.0768), end=(44.96861, -67.03601)),
    "Burnt Cove Stream": dict(inBay=True, run="none known", coastEnd=(2450, 44.84588, -67.16263), end=(44.83712, -67.14325)),
    "Crane Mill Brook": dict(inBay=True, run="none known", coastEnd=(1500, 44.82901, -67.16044), end=(44.81904, -67.15122)),
}


# Heads of tide of the streams with a run (OpenStreetMap's coastline ends), for straight-line distances.
RUN_HEADS = {"Pennamaquan": (44.95304, -67.16057), "Dennys": (44.90455, -67.22776), "OrangeRiver": (44.79169, -67.17265)}

_tiles = {}


def depth_ft(lat, lon, z=14):
    """Feet below average low tide (MLLW) from the depth map's value tiles; negative where it dries; None off the data."""
    import numpy as np
    from PIL import Image
    n = 2 ** z
    x = (lon + 180) / 360 * n
    r = math.radians(lat)
    y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n
    key = (int(x), int(y))
    if key not in _tiles:
        f = ROOT / "data" / "depth" / "v" / str(key[0]) / f"{key[1]}.png"
        _tiles[key] = np.array(Image.open(f)) if f.exists() else None
    t = _tiles[key]
    if t is None:
        return None
    c = int(t[min(255, int((y - key[1]) * 256)), min(255, int((x - key[0]) * 256))])
    if not c:
        return None
    return -c * 0.5 if c <= 40 else (c - 41) * 0.5 if c <= 160 else 60 + (c - 161) * 2 if c <= 230 else 200 + (c - 231) * 10


KX, KY = math.cos(math.radians(44.9)) * 111320, 111132


def deepest_near(lat, lon, radius=18, step=6):
    """The deepest reading within `radius` metres: the stream's channel rather than its bank."""
    vals = [depth_ft(lat + dy / KY, lon + dx / KX) for dx in range(-radius, radius + 1, step) for dy in range(-radius, radius + 1, step)]
    vals = [v for v in vals if v is not None]
    return max(vals) if vals else None


def line_profile(lat, lon, bearing, to_a, to_b, step=3):
    """Depths every `step` metres along the line from bank A (toward `bearing`) to bank B."""
    ux, uy = math.sin(math.radians(bearing)), math.cos(math.radians(bearing))
    out = []
    for d in range(-to_b, to_a + 1, step):
        out.append(depth_ft(lat + uy * d / KY, lon + ux * d / KX))
    return out


def miles(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 3958.8 * 2 * math.asin(math.sqrt(h))


def towns():
    s = (ROOT / "data" / "places.js").read_text(encoding="utf-8")
    block = s[s.index("export const TOWNS"):]
    block = block[:block.index("];")]
    return [(m[0], float(m[1]), float(m[2])) for m in re.findall(r'name: "([^"]+)", lat: ([\d.-]+), lon: ([\d.-]+)', block)]


TOWNS = towns()
CUR = json.loads((ROOT / "data" / "currents.json").read_text())


def nearest(lat, lon, items):
    best = min(items, key=lambda t: miles(lat, lon, t[1], t[2]))
    return best[0], round(miles(lat, lon, best[1], best[2]), 2)


def current(lat, lon):
    """Fastest and average knots at the nearest tidal-model point within half a mile, or blanks."""
    best, bd = None, 9
    for i, (plon, plat, _lvl, _dry) in enumerate(CUR["points"]):
        d = miles(lat, lon, plat, plon)
        if d < bd:
            best, bd = i, d
    if best is None or bd > 0.5:
        return "", "", ""
    k = [math.hypot(u, v) / 100 for u, v in zip(CUR["u"][best], CUR["v"][best])]
    return round(max(k), 2), round(sum(k) / len(k), 2), round(bd, 2)


def reach_rule(knots):
    if knots == "":
        return "no current data"
    return "any time" if knots < 1 else "around slack water" if knots <= 2 else "slack water only"


def hidden(low):
    return "always" if low >= 6.5 else "all but the biggest spring lows" if low >= 5 else "shows at low tide"


def common(lat, lon):
    town, tmi = nearest(lat, lon, TOWNS)
    fast, avg, cd = current(lat, lon)
    launch, lmi = nearest(lat, lon, LAUNCHES)
    seal = min(SEALS, key=lambda s: miles(lat, lon, s[0], s[1]))
    farm = min((l for l in LEASES if l[4] == "A"), key=lambda l: miles(lat, lon, l[0], l[1]))
    return dict(nearestTown=town, townMi=tmi, fishFarmMi=round(miles(lat, lon, farm[0], farm[1]), 2), fastestKnots=fast, averageKnots=avg, reachByBoat=reach_rule(fast),
                nearestLaunch=launch, launchMi=lmi, sealLedgeMi=round(miles(lat, lon, seal[0], seal[1]), 2), sealLedgeMostSeals=seal[2])


def bed(lat, lon):
    """Where the depth map covers a stream station: the bed against average low tide, and the water over it at an average high tide."""
    d = deepest_near(lat, lon)
    if d is None:
        return dict(bedFtAboveLowTide="", depthAtHighTideFt="", tideFtForThreeFtOfWater="")
    return dict(bedFtAboveLowTide=round(-d, 1), depthAtHighTideFt=round(RISE_FT + d, 1), tideFtForThreeFtOfWater=round(max(0, NET_FT - d), 1))


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    raw_bottom = dict(l.split(" ", 1) for l in (RAW / "bottom_raw.txt").read_text().strip().splitlines())
    bay_bottom, st_bottom = raw_bottom["BAY"].split(","), raw_bottom["ST"].split(",")
    # Metres to the nearest mapped soft-shell clam area, mussel bed and scallop ground (Maine DMR, 2010); 0 means inside one.
    # One "clam,mussel,scallop" entry per spot: the 123 bay rows first, then the stream stations.
    shell = [tuple(int(v) for v in e.split(",")) for e in (RAW / "shellfish_raw.txt").read_text().strip().split(";")]
    # ---- stream stations ----
    rows = []
    for line in (RAW / "stream_rows_raw.txt").read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        name, body = line.split("|")
        info = STREAMS[name]
        ce = info["coastEnd"][0] if info["coastEnd"] else None
        for r in body.split(";"):
            d, lat, lon, w, bank, nb, c4, c8, road, prot = r.split(",")
            d, w, lat, lon = int(d), int(w), float(lat), float(lon)
            rows.append(dict(stream="Little River (Boyden Stream)" if name == "Boyden Stream" else name, inCobscookBay="yes" if info["inBay"] else "no",
                             upstreamM=d, fromHeadOfTideM="" if ce is None else d - ce, lat=lat, lon=lon, widthFt=w,
                             water={"c": "tidal", "m": "edge of the mapped coastline", "w": "river above the mapped coastline"}[bank],
                             netSharePct=min(100, round(100 * REACH_FT / w)), houseM=int(nb), houses400m=int(c4), houses800m=int(c8),
                             roadM=int(road), conservedLand=PROT[int(prot)], **bed(lat, lon), **bottom(st_bottom[len(rows)]), clamFlatM=shell[123 + len(rows)][0],
                             **{k: v for k, v in common(lat, lon).items() if k not in ("fastestKnots", "averageKnots", "reachByBoat")}))
    with open(OUT / "stream-stations.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=list(rows[0]))
        wr.writeheader(); wr.writerows(rows)
    # ---- bay narrows ----
    isl = [x.split("/") for x in (RAW / "bay_islands_raw.txt").read_text().strip().split(";")]
    bay = []
    for i, line in enumerate(l for l in (RAW / "bay_rows_raw.txt").read_text().splitlines() if l.strip()):
        v = line.split(",")
        lat, lon, low, spring, shore = (float(x) for x in v[:5])
        w, bearing, da, db, nb, c4, c8, c16, road, pa, pb = (int(x) for x in v[5:])
        ia, ib = (float(x) for x in isl[i])
        if bearing > 90:  # the raw distances and conserved land run the other way for these rows
            da, db, pa, pb = db, da, pb, pa
        prof = [v for v in line_profile(lat, lon, bearing, da, db)]
        seen = [v for v in prof if v is not None]
        ft_per = 3 * 3.28084
        wet = lambda lim: round(sum(1 for v in seen if v > lim) * ft_per) if seen else ""
        heads = {f"to{k}HeadMi": round(miles(lat, lon, *v), 1) for k, v in RUN_HEADS.items()}
        high = low + RISE_FT
        bay.append(dict(id=f"B{i + 1:03d}", lat=lat, lon=lon, lowTideFt=low, springLowFt=spring, highTideFt=round(high, 1), hidden=hidden(low),
                        mainlandShoreMi=shore, channelFt=w, netSharePct=min(100, round(100 * REACH_FT / w)),
                        netHeightShareAtHighTidePct=round(100 * NET_FT / high), lineBearingDeg=bearing, toBankA_m=da, toBankB_m=db,
                        bankA="mainland or a large island" if ia == 0 else f"island of {ia:g} acres", bankB="mainland or a large island" if ib == 0 else f"island of {ib:g} acres",
                        note="both banks are the same island: a notch or cove, not a passage" if ia > 0 and ia == ib else "",
                        wetAtLowTideFt=wet(0), wetAtSpringLowFt=wet(3.5), hiddenStripFt=wet(5), deepestOnLineFt=max(seen) if seen else "",
                        lineCoveredPct=round(100 * len(seen) / len(prof)) if prof else 0, **bottom(bay_bottom[i]), clamFlatM=shell[i][0], musselBedM=shell[i][1], scallopGroundM=shell[i][2],
                        houseM=nb, houses400m=c4, houses800m=c8, houses1600m=c16, roadM=road, conservedLandA=PROT[pa], conservedLandB=PROT[pb],
                        **heads, **common(lat, lon)))
    with open(OUT / "bay-narrows.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=list(bay[0]))
        wr.writeheader(); wr.writerows(bay)
    return rows, bay


def houses():
    """Each house for sale: id, address, town, price, status, lat, lon (from data/houses.js)."""
    s = (ROOT / "data" / "houses.js").read_text(encoding="utf-8")
    s = s[s.index("export const HOUSES"):]
    out = []
    for block in re.split(r"\n  \{\n    id: ", s)[1:]:
        g = lambda k, pat: (re.search(rf"\n    {k}: {pat}", block) or [None, ""])[1]
        lat, lon = g("lat", r"([\d.-]+)"), g("lon", r"([\d.-]+)")
        if lat and lon:
            out.append(dict(id=block[1:block.index('"', 1)], address=g("address", r'"([^"]*)"'), town=g("town", r'"([^"]*)"'),
                            price=g("price", r"(\d+)"), status=g("status", r'"([^"]*)"'), lat=float(lat), lon=float(lon)))
    return out


def build_houses(rows, bay):
    """houses-to-spots.csv: straight-line miles from each house for sale to the run streams and the net spots."""
    # Leave out the bay spots the elevation survey shows are not water as mapped (bay-lines.csv, once build_bay_lines.py has run).
    fails = set()
    if (OUT / "bay-lines.csv").exists():
        fails = {r["id"] for r in csv.DictReader(open(OUT / "bay-lines.csv", encoding="utf-8"))
                 if r["depthMapAgainstSurvey"] in ("depth map has water where the survey has ground", "depth map shows more water")}
    good_bay = [b for b in bay if b["hidden"] != "shows at low tide" and not b["note"] and b["id"] not in fails]
    narrow = [r for r in rows if r["water"] == "tidal" and r["widthFt"] <= 120]
    out = []
    for h in houses():
        d = lambda b: miles(h["lat"], h["lon"], b["lat"], b["lon"])
        nb = min(good_bay, key=d)
        ns = min(narrow, key=d)
        out.append(dict(**h, pennamaquanHeadMi=round(miles(h["lat"], h["lon"], *RUN_HEADS["Pennamaquan"]), 1),
                        dennysHeadMi=round(miles(h["lat"], h["lon"], *RUN_HEADS["Dennys"]), 1),
                        orangeRiverHeadMi=round(miles(h["lat"], h["lon"], *RUN_HEADS["OrangeRiver"]), 1),
                        nearestStreamSpot=ns["stream"], streamSpotWidthFt=ns["widthFt"], streamSpotMi=round(d(ns), 1),
                        nearestHiddenBaySpot=nb["id"], hiddenBaySpotMi=round(d(nb), 1),
                        hiddenBaySpotsWithin1Mi=sum(1 for b in good_bay if d(b) <= 1), hiddenBaySpotsWithin2Mi=sum(1 for b in good_bay if d(b) <= 2)))
    with open(OUT / "houses-to-spots.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=list(out[0]))
        wr.writeheader(); wr.writerows(out)
    return out


# One row a stream: what the measurements and fish-and-fishing.json say, side by side. Keys match the "stream" column of the stations table
# where the stream was measured. Facts and their sources are in fish-and-fishing.json.
SUMMARY = [
    dict(stream="Pennamaquan River", town="Pembroke", inCobscookBay="yes", alewifePondAcres=1733, pondsReachable="yes", runAt235PerAcre=407000,
         counted="nearly 400,000 (2018); almost 500,000 (2023)", smeltOnStateMap="none mapped", fishOn1990Map="American eel, alewife",
         lowestDam="Lower River Dam", lowestDamLat=44.96108, lowestDamLon=-67.16126, lowestFishway="Denil, new"),
    dict(stream="Dennys River", town="Dennysville", inCobscookBay="yes", alewifePondAcres=10163, pondsReachable="yes", runAt235PerAcre=2390000,
         counted="over 1 million at least once since 2022", smeltOnStateMap="High", tomcodSeen="Dec 19, 2019 (two entries disagree)",
         fishOn1990Map="Atlantic salmon, rainbow smelt, American eel, alewife, American shad", lowestDam="none listed below Meddybemps Lake",
         lowestFishway="Denil at Meddybemps", note="A third of the pond acres are up Cathance Stream. The eating limit covers only the top of the river."),
    dict(stream="Orange River", town="Whiting", inCobscookBay="yes", alewifePondAcres=1524, pondsReachable="no", runAt235PerAcre=358000,
         counted="none", smeltOnStateMap="none mapped", fishOn1990Map="American eel, alewife", lowestDam="Orange River Lower Dam",
         lowestDamLat=44.78987, lowestDamLon=-67.17577, lowestFishway="none", note="The run figure is what the ponds could hold if the dams were opened."),
    dict(stream="Hobart Stream", town="Edmunds", inCobscookBay="yes", alewifePondAcres=117, pondsReachable="sources disagree", runAt235PerAcre=27000,
         counted="none", smeltOnStateMap="Uncertain", fishOn1990Map="Atlantic salmon, rainbow smelt, American eel", lowestDam="Hobart Bog Dam",
         lowestDamLat=44.84656, lowestDamLon=-67.25852, lowestFishway="none recorded"),
    dict(stream="East Stream", town="Whiting and Trescott", inCobscookBay="yes", alewifePondAcres=0, smeltOnStateMap="Limited",
         smeltSeen="Aug 26, 2018 (an odd date)", fishOn1990Map="sea-run brook trout, rainbow smelt, American eel", lowestDam="none listed"),
    dict(stream="Wilson Stream", town="Dennysville", inCobscookBay="yes", alewifePondAcres=0, smeltOnStateMap="High", lowestDam="none listed",
         note="The smelt map notes a perched and undersized culvert."),
    dict(stream="Hardscrabble River", town="Dennysville and Pembroke", inCobscookBay="yes", alewifePondAcres=0, smeltOnStateMap="access route only", lowestDam="none listed"),
    dict(stream="Crane Mill Brook", town="Edmunds", inCobscookBay="yes", alewifePondAcres=0, smeltOnStateMap="none mapped", lowestDam="Whiting Bay Dam",
         lowestDamLat=44.82916, lowestDamLon=-67.16084, lowestFishway="none recorded"),
    dict(stream="Burnt Cove Stream", town="Edmunds", inCobscookBay="yes", alewifePondAcres=0, smeltOnStateMap="none mapped", lowestDam="none listed"),
    dict(stream="Little River (Boyden Stream)", town="Perry", inCobscookBay="no", alewifePondAcres=1788, pondsReachable="yes", runAt235PerAcre=420000,
         counted="none published", smeltOnStateMap="Limited", fishOn1990Map="alewife, rainbow smelt, American eel", lowestDam="unnamed dam at the reservoir",
         lowestDamLat=44.97205, lowestDamLon=-67.08979, lowestFishway="sources disagree"),
    dict(stream="Smelt Brook", town="Perry", inCobscookBay="yes", smeltOnStateMap="High", smeltSeen="May 19, 2019: a few hundred",
         tomcodSeen="Dec 19, 2019: about 100", note="Too small to be in the stations table. Runs into East Bay at about 44.9547, -67.1030."),
    dict(stream="Mitchell Brook", town="Perry", inCobscookBay="yes", smeltOnStateMap="High", smeltSeen="May 18, 2019: 10 to 20 in 40 minutes",
         note="Too small to be in the stations table. Runs into East Bay at about 44.9500, -67.1072."),
    dict(stream="Willow Brook", town="Pembroke", inCobscookBay="yes", smeltOnStateMap="High", note="Not measured. Mapped at about 44.9483, -67.1767."),
    dict(stream="unnamed stream into South Bay", town="Lubec", inCobscookBay="yes", smeltOnStateMap="not on the map", smeltSeen="May 8, 2019",
         fishOn1990Map="American eel (a point nearby)", note="An elver net was seen stretched across it on May 8, 2012. About 44.8158, -67.0714."),
]
SUMMARY_COLS = ["stream", "town", "inCobscookBay", "narrowestTidalFt", "housesWithin400mThere", "alewifePondAcres", "pondsReachable", "runAt235PerAcre", "counted",
                "smeltOnStateMap", "smeltSeen", "tomcodSeen", "fishOn1990Map", "lowestDam", "lowestDamLat", "lowestDamLon", "lowestFishway", "note"]


def build_summary(rows):
    """stream-summary.csv: the narrowest tidal width we measured on each stream, next to what is known about its fish."""
    out = []
    for srow in SUMMARY:
        tidal = [r for r in rows if r["stream"] == srow["stream"] and r["water"] == "tidal"]
        n = min(tidal, key=lambda r: r["widthFt"]) if tidal else None
        out.append({c: "" for c in SUMMARY_COLS} | srow | (dict(narrowestTidalFt=n["widthFt"], housesWithin400mThere=n["houses400m"]) if n else {}))
    with open(OUT / "stream-summary.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=SUMMARY_COLS)
        wr.writeheader(); wr.writerows(out)
    return out


def road_name(code):
    name, _, town = code.partition("|")
    name = " ".join(w if w in ("US", "INV") or w.isdigit() else w.capitalize() for w in name.split())
    return f"{name}, {town.replace('PASSAMAQUODDY(PL PT)', 'Pleasant Point').replace(' Twp', '')}"


def build_visibility(rows, bay):
    """spot-visibility.csv: for every spot, the public road beside it and its traffic, how many buildings have a clear line of sight,
    the tree cover on the banks, and (bay spots) the vessel-tracking count. Measured in the browser on 2026-11-28; see the README."""
    raw = [[int(v) for v in e.split(",")] for e in (RAW / "sightlines_raw.txt").read_text().strip().split(";")]
    names = dict(e.split("=", 1) for e in (RAW / "road_names_raw.txt").read_text().strip().split(";"))
    ais = {2024: {54: 1}, 2025: {81: 1, 104: 1}}     # bay rows (counting from 0) where a tracked vessel crossed; every other row had none
    blank = lambda v: "" if v < 0 else v
    out = []
    spots = [("bay", b["id"], "", b["lat"], b["lon"]) for b in bay] + [("stream", r["stream"], r["upstreamM"], r["lat"], r["lon"]) for r in rows]
    for i, (kind, sid, up, lat, lon) in enumerate(spots):
        (n_b, n_open, n_leafy, n_ever, n_ground, near_open, near_leafoff, road_m, road_aadt, road_i, busy_aadt, busy_i, busy_m,
         view_m, view_aadt, view_i, view_leafoff, land, tree, ever, _tz) = raw[i]
        out.append(dict(kind=kind, spot=sid, upstreamM=up, lat=lat, lon=lon,
                        publicRoadM=road_m, publicRoad=road_name(names[str(road_i)]), publicRoadPerDay=road_aadt,
                        busiestRoad800m=road_name(names[str(busy_i)]) if busy_m >= 0 else "", busiestRoad800mPerDay=busy_aadt if busy_m >= 0 else "",
                        busiestRoad800mM=blank(busy_m), roadWithViewM=blank(view_m), roadWithViewPerDay=view_aadt if view_m >= 0 else "",
                        roadWithViewLeafOffM=blank(view_leafoff), buildings800m=n_b, buildingsWithView=n_open, buildingsWithViewLeafOff=n_open + n_leafy,
                        buildingsBehindEvergreens=n_ever, buildingsBehindGround=n_ground, nearestBuildingWithViewM=blank(near_open),
                        nearestBuildingWithViewLeafOffM=blank(near_leafoff), bankTreePct=blank(tree), bankEvergreenPct=blank(ever),
                        trackedVessels2024=ais[2024].get(i, 0) if kind == "bay" else "", trackedVessels2025=ais[2025].get(i, 0) if kind == "bay" else ""))
    with open(OUT / "spot-visibility.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=list(out[0]))
        wr.writeheader(); wr.writerows(out)
    return out


if __name__ == "__main__":
    rows, bay = build()
    print("visibility:", len(build_visibility(rows, bay)))
    hs = build_houses(rows, bay)
    print("streams:", len(build_summary(rows)))
    print("houses:", len(hs))
    print("stream stations:", len(rows), "| bay narrows:", len(bay))
    from collections import Counter
    print(Counter(b["hidden"] for b in bay))
    print(Counter(b["reachByBoat"] for b in bay))
    for b in sorted(bay, key=lambda b: b["channelFt"])[:6]:
        print(b["id"], b["lat"], b["lon"], b["lowTideFt"], b["channelFt"], b["netSharePct"], b["hidden"], b["fastestKnots"], b["nearestTown"], b["townMi"], b["bankA"], "|", b["bankB"], b["conservedLandA"])
