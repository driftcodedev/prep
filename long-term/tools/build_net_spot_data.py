"""Build long-term/data/netting/spot-data/ from the raw measurements gathered on 2026-11-28.

The raw rows were measured in a browser from OpenStreetMap (Overpass API) because this
workspace cannot reach map servers: tools/net_spot_browser.js is the method. This script only
tidies them and adds what the repo already knows (towns, tidal currents, launches, seal ledges).

Run:  python3 long-term/tools/build_net_spot_data.py
It reads stream_rows_raw.txt, bay_rows_raw.txt and bay_islands_raw.txt from spot-data/raw/.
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
    return dict(nearestTown=town, townMi=tmi, fastestKnots=fast, averageKnots=avg, reachByBoat=reach_rule(fast),
                nearestLaunch=launch, launchMi=lmi, sealLedgeMi=round(miles(lat, lon, seal[0], seal[1]), 2), sealLedgeMostSeals=seal[2])


def build():
    OUT.mkdir(parents=True, exist_ok=True)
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
                             roadM=int(road), conservedLand=PROT[int(prot)],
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
        high = low + RISE_FT
        bay.append(dict(id=f"B{i + 1:03d}", lat=lat, lon=lon, lowTideFt=low, springLowFt=spring, highTideFt=round(high, 1), hidden=hidden(low),
                        mainlandShoreMi=shore, channelFt=w, netSharePct=min(100, round(100 * REACH_FT / w)),
                        netHeightShareAtHighTidePct=round(100 * NET_FT / high), lineBearingDeg=bearing, toBankA_m=da, toBankB_m=db,
                        bankA="mainland or a large island" if ia == 0 else f"island of {ia:g} acres", bankB="mainland or a large island" if ib == 0 else f"island of {ib:g} acres",
                        note="both banks are the same island: a notch or cove, not a passage" if ia > 0 and ia == ib else "",
                        houseM=nb, houses400m=c4, houses800m=c8, houses1600m=c16, roadM=road, conservedLandA=PROT[pa], conservedLandB=PROT[pb], **common(lat, lon)))
    with open(OUT / "bay-narrows.csv", "w", newline="", encoding="utf-8") as f:
        wr = csv.DictWriter(f, fieldnames=list(bay[0]))
        wr.writeheader(); wr.writerows(bay)
    return rows, bay


if __name__ == "__main__":
    rows, bay = build()
    print("stream stations:", len(rows), "| bay narrows:", len(bay))
    from collections import Counter
    print(Counter(b["hidden"] for b in bay))
    print(Counter(b["reachByBoat"] for b in bay))
    for b in sorted(bay, key=lambda b: b["channelFt"])[:6]:
        print(b["id"], b["lat"], b["lon"], b["lowTideFt"], b["channelFt"], b["netSharePct"], b["hidden"], b["fastestKnots"], b["nearestTown"], b["townMi"], b["bankA"], "|", b["bankB"], b["conservedLandA"])
