"""Build data/net-spots.json: every net spot the map draws, with its color, its reasons and its spotted rating.

Reads the tables in data/netting/spot-data/ (see that folder's README) and data/netting/site-selection-additions.json.
The color is our rating of how likely the spot is to catch fish. The spotted rating is our rating of how likely the net
or the person tending it is to be seen. Both are worked out here, from the rules Brett set on Nov 28, 2026, and both are
ours: no source rates these spots. The method is written into the file (`method`) and shown on the page.

Run:  python3 long-term/tools/build_net_spots.py
"""
import csv, json, math, re
from collections import Counter
from pathlib import Path

import build_lidar_lines as LL
import build_spot_photos as PH

ROOT = Path(__file__).resolve().parents[1]
SD = ROOT / "data" / "netting" / "spot-data"
OUT = ROOT / "data" / "net-spots.json"
REACH_FT, NET_FT, RISE_FT, TIDE_H = 38, 3, 18.8, 12.4
MAX_SHORE_MI = 0.5
PASSES = ("agree", "depth map shows less water")
BACK = ("B050", "B058", "B060", "B061", "B083", "B095", "B099", "B104")   # failed the survey check on width only; the laser finds deep water
GREEN, YELLOW = 0.008, 0.0008          # catch score at or above which a spot is green, or yellow
STREAM_MAX_FT, STREAM_GAP_M = 250, 250  # stream stations wider than this are left out; kept ones are at least this far apart
# How many fish each stream brings, against the Dennys (our judgement, from stream-summary.csv).
RUNS = {
    "Dennys River": (1.0, "the Dennys River, which has had over a million alewives in a year"),
    "Cathance Stream": (0.1, "Cathance Stream, a branch of the Dennys above the tide; how much of the Dennys run turns up it is not known"),
    "Pennamaquan River": (0.45, "the Pennamaquan River, counted at 400,000 to 500,000 alewives"),
    "Little River (Boyden Stream)": (0.2, "Little River, which has an alewife run nobody has published a count for"),
    "Orange River": (0.1, "the Orange River, where alewives gather below the first dam and can't pass it"),
    "Hobart Stream": (0.02, "Hobart Stream, which may have a small run"),
}
SMELT = {"Dennys River": 0.03, "Wilson Stream": 0.03, "East Stream": 0.01, "Little River (Boyden Stream)": 0.01}
BASE_FISH = 0.01                        # fish that live in the bay and pass any spot
NOT_PASSAGES = {"open water all round": "water passes all round it", "water passes both sides": "water passes on both sides of it",
                "a cove mouth": "it is the mouth of a cove", "white water": "the air photo shows white water pouring through it"}


def rows(name):
    return list(csv.DictReader(open(SD / name, encoding="utf-8")))


def num(v, cast=float):
    return None if v in ("", None) else cast(v)


def ends(lat, lon, bearing, a_m, b_m):
    """The two ends of a line through a point: a_m metres toward `bearing`, b_m the other way."""
    ky, kx = 111132.0, 111320.0 * math.cos(math.radians(lat))
    ux, uy = math.sin(math.radians(bearing)), math.cos(math.radians(bearing))
    return [[round(lat + uy * a_m / ky, 6), round(lon + ux * a_m / kx, 6)], [round(lat - uy * b_m / ky, 6), round(lon - ux * b_m / kx, 6)]]


def shore_distance():
    """Miles from a point to the bay's outline in data/geo.json (the mainland shore; the outline has no small islands)."""
    g = json.load(open(ROOT / "data" / "geo.json", encoding="utf-8"))["bay"]
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    ky, kx = 111132.0, 111320.0 * math.cos(math.radians(44.89))
    segs = [(r[i - 1][0] * kx, r[i - 1][1] * ky, r[i][0] * kx, r[i][1] * ky) for p in polys for r in p for i in range(1, len(r))]

    def miles(lat, lon):
        px, py, best = lon * kx, lat * ky, 1e18
        for ax, ay, bx, by in segs:
            dx, dy = bx - ax, by - ay
            L = dx * dx + dy * dy
            t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L)) if L else 0.0
            best = min(best, (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2)
        return round(math.sqrt(best) / 1609.344, 2)
    return miles


def spotted(v):
    """1 to 5, 5 least likely to be seen. v holds the counts and distances; returns (rating, reasons)."""
    risk, why = 0.0, []
    n, n_off, near = v.get("view") or 0, v.get("viewOff") or 0, v.get("nearView")
    if n >= 3:
        risk += 2; why.append(f"{n} addresses within 800 m have a clear view of it, the nearest {near} m away.")
    elif n >= 1:
        risk += 1.5; why.append(f"{n} address{'es' if n > 1 else ''} within 800 m {'have' if n > 1 else 'has'} a clear view of it, {near} m away at the nearest.")
    elif n_off >= 1:
        risk += 0.5; why.append(f"{n_off} address{'es' if n_off > 1 else ''} can see it only when the leaves are down.")
    else:
        why.append("No address within 800 m has a line of sight to it.")
    if n >= 1 and near is not None and near < 200:
        risk += 1
    rv, rday, roff = v.get("roadView"), v.get("roadDay") or 0, v.get("roadViewOff")
    if rv is not None:
        risk += 2 if rday >= 1000 else 1 if rday >= 100 else 0.5
        why.append(f"A public road {rv} m away has a clear view ({rday:,} vehicles a day).")
    elif roff is not None:
        risk += 0.5; why.append(f"A public road {roff} m away can see it when the leaves are down.")
    else:
        why.append("No public road within 800 m can see it.")
    if (v.get("addr800") or 0) >= 20:
        risk += 1; why.append(f"{v['addr800']} addresses lie within 800 m.")
    if v.get("popular"):
        risk += 1; why.append(v["popular"])
    if v.get("launchMi") is not None and v["launchMi"] <= 0.3:
        risk += 0.5; why.append(f"A boat launch is {v['launchMi']} mile away.")
    if v.get("farmMi") is not None and v["farmMi"] <= 0.5:
        risk += 0.5; why.append(f"A fish farm lease is {v['farmMi']} mile away.")
    if v.get("vessels"):
        risk += 0.5; why.append("A tracked vessel crossed here in 2024 or 2025.")
    if v.get("shows"):
        risk += 1; why.append("The net would show at low tide.")
    if (v.get("trees") or 0) >= 70 and n == 0:
        risk -= 0.5; why.append(f"Trees cover {v['trees']}% of the land within 100 m.")
    if (v.get("shoreMi") or 0) >= 0.15:
        risk -= 0.5; why.append(f"It is {v['shoreMi']} mile out from the nearest bank.")
    if v.get("conserved"):
        why.append(f"Conserved land on the bank: {v['conserved']}.")
    rating = 5 if risk <= 0.5 else 4 if risk <= 1.5 else 3 if risk <= 3 else 2 if risk <= 4.5 else 1
    return rating, why


def catch_score(fish, width_ft, depth_high_ft, hours, current=1.0, route=1.0):
    across = min(0.75, REACH_FT / max(width_ft, 1))
    up = 1.0 if not depth_high_ft else min(1.0, NET_FT / depth_high_ft)
    return fish * across * up * hours * current * route, across * up


def color_of(score):
    return "green" if score >= GREEN else "yellow" if score >= YELLOW else "red"


def fish_for(streams):
    """Fish weight and words for a spot on the way to these streams."""
    w, names = BASE_FISH, []
    for s in streams:
        if s in RUNS:
            w += RUNS[s][0]; names.append(RUNS[s][1])
        w += SMELT.get(s, 0)
    return w, names


CURRENT = {"through the passage": (1.0, "The current runs through the passage, and fish follow the current."), "at a slant": (0.8, "The current crosses the line at a slant."),
           "along the line, past the passage": (0.5, "The current runs along the line, not through it."), "": (0.8, "")}
STRONG_KN, TOO_STRONG_KN = 1.0, 2.0     # knots at the strongest, on NOAA's model: the score is halved from the first, and the spot is left out from the second
COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]
M_FT = 3.28084
NET_M = REACH_FT / M_FT                 # the net and its wings, in metres
WIN = 12                                # laser readings (1 m apart) under the net and wings


def compass(deg):
    return COMPASS[round((deg % 360) / 45) % 8]


def along(lat, lon, bearing, d):
    """The point d metres from a point, toward `bearing` (negative d: the other way)."""
    ky, kx = 111132.0, 111320.0 * math.cos(math.radians(lat))
    return [round(lat + math.cos(math.radians(bearing)) * d / ky, 6), round(lon + math.sin(math.radians(bearing)) * d / kx, 6)]


def miles(a, b):
    la1, lo1, la2, lo2 = (math.radians(v) for v in (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371008.8 * math.asin(math.sqrt(h)) / 1609.344


def town_points():
    """The towns and villages the map itself labels (data/places.js)."""
    text = (ROOT / "data" / "places.js").read_text(encoding="utf-8")
    block = text[text.index("export const TOWNS"):]
    out = [(m[1], float(m[2]), float(m[3]), m[4]) for m in re.finditer(r'\{ name: "([^"]+)", lat: ([\d.]+), lon: (-[\d.]+),[^}]*kind: "(\w+)" \}', block[:block.index("];")])]
    assert len(out) == 21 and sum(1 for t in out if t[3] == "town") == 15, len(out)
    return out


def near_towns(lat, lon, towns):
    """The nearest town, and the nearest village when one is closer than that town."""
    by = sorted((round(miles((lat, lon), (t[1], t[2])), 1), t[0], t[3]) for t in towns)
    town = next(t for t in by if t[2] == "town")
    village = next(t for t in by if t[2] == "village")
    return dict(town=town[1], townMi=town[0], village=village[1] if village[0] < town[0] else "", villageMi=village[0] if village[0] < town[0] else None)


_MODEL = None


def model_knots(a, b):
    """The strongest current NOAA's tide model has between two points (knots, on an average tide), read the way the map reads it:
    from the model point nearest each of 11 places along the line. None where no model point is within 0.45 km."""
    global _MODEL
    if _MODEL is None:
        c = json.load(open(ROOT / "data" / "currents.json", encoding="utf-8"))
        peaks = [max([math.hypot(c["u"][i][k], c["v"][i][k]) / 100 for k in range(12) if not (p[3] >> k) & 1] or [0.0]) for i, p in enumerate(c["points"])]
        _MODEL = (c["points"], peaks)
    pts, peaks = _MODEL
    best = None
    for t in range(11):
        lat, lon = a[0] + (b[0] - a[0]) * t / 10, a[1] + (b[1] - a[1]) * t / 10
        k, near, nd = math.cos(math.radians(lat)), None, 0.45
        for i, p in enumerate(pts):
            d = math.hypot((p[0] - lon) * 111.32 * k, (p[1] - lat) * 110.57)
            if d <= nd:
                nd, near = d, i
        if near is not None:
            best = max(best or 0.0, peaks[near])
    return None if best is None else round(best, 2)


_PROFILES = None


def profile(key):
    """The laser's reading every metre along a spot's line: (metres along the line of the first reading, readings in cm above NAVD88)."""
    global _PROFILES
    if _PROFILES is None:
        _PROFILES = LL.profiles()
    return _PROFILES[key]


def stretch(z, i0, level):
    """The readings around i0 that lie at or under `level`, as (first, last). Empty cells inside count as under; None if i0 is above it."""
    if z[i0] is None or z[i0] > level:
        return None
    a = b = i0
    while a > 0 and (z[a - 1] is None or z[a - 1] <= level):
        a -= 1
    while b < len(z) - 1 and (z[b + 1] is None or z[b + 1] <= level):
        b += 1
    while a < i0 and z[a] is None:
        a += 1
    while b > i0 and z[b] is None:
        b -= 1
    return a, b


def place_net(z, lo, hi, hidden):
    """Which 12 readings of z[lo..hi] the net and wings go over. Ours, by Brett's rules (depth first, and the net must stay under water):
    where the net can stay hidden, the shallowest 38 ft that keeps 6.5 ft over it at low tide, or failing that 5 ft;
    where it can't, the deepest 38 ft. Returns the middle (in readings) and the depths at low tide, or None with no reading."""
    spans = [(lo, hi)] if hi - lo + 1 <= WIN else [(i, i + WIN - 1) for i in range(lo, hi - WIN + 2)]
    best = None
    for a, b in spans:
        cells = z[a:b + 1]
        deps = [(LL.ZERO_CM - c) / LL.FT_CM for c in cells if c is not None]
        if not deps:
            continue
        mn, mean, full = min(deps), sum(deps) / len(deps), len(deps) == len(cells)
        if hidden:
            tier = 0 if full and mn >= 6.5 else 1 if full and mn >= 5 else 2 if mn >= 5 and len(deps) * 2 >= len(cells) else 3
            key = (tier, -len(deps), mean) if tier < 3 else (3, -sum(1 for d in deps if d >= 5), -mn)
        else:
            tier, key = 9, (0 if len(deps) * 2 >= len(cells) else 1, -mean)
        if best is None or key < best[0]:
            best = (key, dict(mid=(a + b) / 2, read=len(deps), minFt=round(mn, 1), maxFt=round(max(deps), 1), meanFt=round(mean, 1), partRead=not full, tier=tier,
                              fiveFt=round(sum(1 for d in deps if d >= 5) * M_FT)))
    return best[1] if best else None


def geometry(lat, lon, bearing, prof, e0, e1, bank_a, bank_b, hidden, bank_names=("", "")):
    """What the map draws for one spot. Distances are metres along the line from the spot's point, positive toward `bearing`.
    e0, e1: the stretch the bed is looked for in. bank_a, bank_b: how far the high-tide bank is each way (both positive), or None
    where none was found. Gives the bank-to-bank line, the water at low tide, and where the net goes with the coordinates of its ends."""
    d0, z = prof
    idx = [i for i in range(len(z)) if e0 <= d0 + i <= e1 and z[i] is not None]
    low = net = None
    dc = (e0 + e1) / 2
    if idx:
        i0 = min(idx, key=lambda i: (z[i], i))
        wet = stretch(z, i0, LL.ZERO_CM)
        if wet:
            low = (d0 + wet[0] - 0.5, d0 + wet[1] + 0.5)
        lo, hi = wet if wet else (idx[0], idx[-1])
        net = place_net(z, lo, hi, hidden and wet is not None)
        room = min(WIN, sum(1 for i in range(len(z)) if e0 <= d0 + i <= e1))
        if net and net.pop("read") < room / 2 and not (hidden and wet):
            net = None                                # the laser read under half of any 38 ft here (it does not see through deep or muddy
                                                      # water), so the net is not placed by depth: it is marked at the middle of the water
        if net:
            dc = d0 + net.pop("mid")
    half = NET_M / 2
    both = bank_a is not None and bank_b is not None
    span = bank_a + bank_b if both else e1 - e0
    whole = both and span <= NET_M + 1.5              # the net and wings reach from bank to bank
    if whole:
        dc, half = (bank_a - bank_b) / 2, span / 2
    else:                                             # keep the whole net between the banks
        if bank_a is not None:
            dc = min(dc, bank_a - half)
        if bank_b is not None:
            dc = max(dc, half - bank_b)
    na, nb = dc + half, dc - half
    ext_a = max(v for v in (bank_a, e1 if bank_a is None else None, low[1] if low else None, na) if v is not None)
    ext_b = max(v for v in (bank_b, -e0 if bank_b is None else None, -low[0] if low else None, -nb) if v is not None)
    line = [along(lat, lon, bearing, ext_a), along(lat, lon, bearing, -ext_b)]
    wet = [along(lat, lon, bearing, low[1]), along(lat, lon, bearing, low[0])] if low else None
    feet = lambda pair: round(miles(*pair) * 5280)          # measured the way the map's ruler measures, so the two agree
    out = dict(line=line, lineFt=feet(line), low=wet, lowFt=feet(wet) if wet else None,
               at=along(lat, lon, bearing, dc), bankOpen=not both)
    gaps = []                                         # (how far the end is from its bank, which end, its direction, its bank)
    if bank_a is not None:
        gaps.append((max(0.0, bank_a - na), "a", compass(bearing), bank_names[0]))
    if bank_b is not None:
        gaps.append((max(0.0, nb + bank_b), "b", compass(bearing + 180), bank_names[1]))
    # with no bank found, the shore end is the end nearer the water's edge: at low tide by the laser, or else as the survey saw it
    w0, w1 = low if low else (e0, e1)
    edges = [(max(0.0, w1 - na), "a", compass(bearing), ""), (max(0.0, nb - w0), "b", compass(bearing + 180), "")]
    if not gaps:
        gaps = edges
    side = min(gaps)
    edge = next(e[0] for e in edges if e[1] == side[1])
    ea, eb = along(lat, lon, bearing, na), along(lat, lon, bearing, nb)
    out["net"] = dict(shore=ea if side[1] == "a" else eb, outer=eb if side[1] == "a" else ea, side=side[2], bank=side[3],
                      oneBank=(bank_a is None) != (bank_b is None), bankFt=round(side[0] * M_FT) if (bank_a is not None or bank_b is not None) else None,
                      edgeFt=round(edge * M_FT), edgeIs="low tide" if low else "survey", whole=whole, byDepth=net is not None, **(net or {}))
    return out


def photo_for(key, lat, lon, photos):
    p = photos.get(key)
    return dict(photo=("netting/spot-data/" + p["photo"]) if p else None, photoUrl="" if p else PH.photo_url(lat, lon), photoNote=p["whatThePhotoShows"] if p else "")


def share_words(width_ft, depth_high_ft, part, at_least=False):
    s = f"The net spans {REACH_FT} ft of {'at least ' if at_least else ''}{round(width_ft):,} ft at high tide ({min(100, round(100 * REACH_FT / max(width_ft, 1)))}%)"
    if depth_high_ft:
        s += f" and {NET_FT} ft of about {round(depth_high_ft)} ft of depth then"
    return s + f". That is about {max(0.1, round(100 * part, 1)):g}% of the water the fish pass through."


def current_words(knots):
    """(factor on the score, words for the reasons, words for the boat) from the strongest current on NOAA's model."""
    if knots is None:
        return 0.8, "", "NOAA's tide model does not reach here, so the current is not known."
    if knots >= STRONG_KN:
        return 0.5, (f"The tide runs up to about {knots:.1f} knots here. That is strong for a net with wings, so the score is halved. "
                     "It needs stakes or heavy anchors at both ends."), "Go at slack water. The current is strong between the tides."
    return 1.0, "", "A canoe or row boat can reach it at any time of the tide."


def bay_spots(shore_mi, photos, towns):
    """The bay passages: the survey's narrow places, and the first bay spots that have no narrow place beside them."""
    sn, bn = rows("survey-narrows.csv"), rows("bay-narrows.csv")
    lid = {(r["kind"], r["spot"]): r for r in rows("lidar-lines.csv") if r["kind"] != "stream"}
    snw = {r["id"]: r for r in rows("survey-narrows-water.csv")}
    snp = {r["id"]: r for r in rows("survey-narrows-people.csv")}
    snc = {r["id"]: r for r in rows("survey-narrows-current-wind.csv")}
    snb = {r["id"]: r for r in rows("survey-narrows-bottom.csv")}
    lines = {r["id"]: r for r in rows("bay-lines.csv")}
    water = {r["spot"]: r for r in rows("spot-water.csv") if r["kind"] == "bay"}
    views = {r["spot"]: r for r in rows("spot-address-views.csv") if r["kind"] == "bay"}
    vis = {r["spot"]: r for r in rows("spot-visibility.csv") if r["kind"] == "bay"}
    ppl = {r["spot"]: r for r in rows("spot-people.csv") if r["kind"] == "bay"}
    bcw = {r["id"]: r for r in rows("bay-current-wind.csv")}
    bay_by_id = {r["id"]: r for r in bn}
    out, left = [], []
    twins = {r["sameAsBaySpot"] for r in sn if r["sameAsBaySpot"]}

    def finish(rec, key, l, streams, width_high, cur, route, route_words, see, flag, kind_words, make_geo):
        if flag in NOT_PASSAGES:
            left.append(dict(id=key, why=f"Not a passage: {NOT_PASSAGES[flag]}.")); return
        if REACH_FT / max(width_high, 1) < 0.01:
            left.append(dict(id=key, why=f"About {round(width_high):,} ft of water at high tide, so the net would span under 1% of it.")); return
        verdict = l["netHiddenByLaser"]
        shows = not verdict.startswith(("always", "all but"))
        geo = make_geo(not shows)
        knots = model_knots(*(geo["low"] or geo["line"]))
        if knots is not None and knots >= TOO_STRONG_KN:
            left.append(dict(id=key, why=f"The tide runs up to about {knots:.1f} knots here at its strongest (NOAA's model, average tide). A net with wings will not hold in that.")); return
        if geo["bankOpen"]:
            # One side has no bank within the survey's reach. The line the map draws is all water at high tide, so the width is at least that.
            width_high = max(width_high, geo["lineFt"])
            if REACH_FT / max(width_high, 1) < 0.01:
                left.append(dict(id=key, why=f"At least {round(width_high):,} ft of water at high tide, so the net would span under 1% of it.")); return
        mainland = shore_mi(rec["lat"], rec["lon"])   # the half-mile rule goes by the spot's own point, as it always has
        if mainland > MAX_SHORE_MI:
            left.append(dict(id=key, why=f"{mainland} mile from shore, past the half-mile limit.")); return
        net = geo["net"]
        # How far out the net is: from its shore end to the nearest high-tide bank on the line. The bay outline is too coarse for this.
        rec["shoreFt"] = net["bankFt"] if net else None
        if geo["bankOpen"] and rec["shoreFt"] is not None and mainland < rec["shoreFt"] / 5280:
            rec["shoreFt"] = None                     # the only bank found on the line is farther off than the shore on the bay's outline
        rec["shoreMi"] = mainland if rec["shoreFt"] is None else round(rec["shoreFt"] / 5280, 2)
        depth = num(l["deepestSeenAtLowTideFt"])
        hours = num(l["hoursPerTideAtLeast3Ft"])
        fish, names = fish_for(streams)
        cf, cw = CURRENT.get(cur, CURRENT[""])
        kf, kw, bw = current_words(knots)
        at_net = net["meanFt"] if net and "meanFt" in net and not shows else depth       # the water over the net at low tide
        depth_high = max(at_net, 0) + RISE_FT if at_net is not None else None
        if not geo["bankOpen"]:
            width_high = geo["lineFt"]                # the same bank-to-bank line the map draws
        score, part = catch_score(fish, width_high, depth_high, (hours if hours is not None else TIDE_H) / TIDE_H, cf * kf, route)
        why = [("On the way to " + " and ".join(names) + ".") if names else "Not on the way to a stream with a run, so it sees only the fish that live in the bay."]
        why.append(share_words(width_high, depth_high, part, geo["bankOpen"]))
        for w in (route_words, cw, kw):
            if w:
                why.append(w)
        if hours is not None and hours < TIDE_H - 0.5:
            why.append(f"There is {NET_FT} ft of water over the bed for {hours:g} of the {TIDE_H} hours in a tide.")
        warn = []
        if verdict == "":
            warn.append("The laser got no reading here, so nothing says the net stays covered.")
        elif shows:
            warn.append(f"The net would not stay hidden: {verdict.split(',')[0]} ({depth:g} ft at the deepest reading).")
        else:
            if net and net.get("tier") == 3:
                warn.append(f"Only {net['fiveFt']} ft of the net's {REACH_FT} ft has 5 ft over it at low tide here, so the ends of the wings would be in shallower water.")
            if "or better" in verdict or l["deepestMayBeDeeper"] == "yes" or (net and net.get("partRead")):
                warn.append("Part of the channel gave the laser no reading, so it may be deeper than shown.")
        see.update(shows=shows, shoreMi=rec["shoreMi"])
        rating, swhy = spotted(see)
        rec.update(kind="bay", color=color_of(score), score=round(score, 5), why=why, widthFt=round(width_high),
                   netSharePct=min(100, round(100 * REACH_FT / max(width_high, 1))), depthLowFt=depth, hidden=verdict.split(",")[0] if verdict else "no depth reading",
                   shows=shows, warn=warn, boat=bw, knots=knots, hours=hours, spotted=rating, spottedWhy=swhy, what=kind_words, **geo,
                   **near_towns(rec["lat"], rec["lon"], towns), **photo_for(key, rec["lat"], rec["lon"], photos))
        rec["name"] = f"{key}, {rec['town']}"
        out.append(rec)

    for n, r in enumerate(sn):
        i, l, w, p, c, bt = r["id"], lid[("new narrow place", r["id"])], snw[r["id"]], snp[r["id"]], snc[r["id"]], snb[r["id"]]
        lat, lon, bearing = float(r["lat"]), float(r["lon"]), int(r["lineBearingDeg"])
        a, b = int(r["toWaterEdgeA_m"]), int(r["toWaterEdgeB_m"])
        flown = num(r["waterWidthWhenFlownFt"])
        ga, gb = num(r["groundToCrossA_ft"]), num(r["groundToCrossB_ft"])
        twin = bay_by_id.get(r["sameAsBaySpot"])
        wh = num(r["highWaterWidthFt"]) or (num(l["highWaterWidthFt"]) if l["highWaterWidthRunsOffTheLine"] == "no" else None) or (num(twin["channelFt"]) if twin else None) or num(l["highWaterWidthFt"]) or flown
        wh = max(wh, flown)
        route, rw = 1.0, ""
        other = num(r["otherWayRoundFt"])
        if r["kind"].startswith("a way past an island") and other:
            route, rw = flown / (flown + other), f"It is one of two ways past an island. The other way is {round(other):,} ft wide, so some fish go round."
        elif r["kind"].startswith("a way past an island"):
            route, rw = 0.5, "It is one of two ways past an island, so some fish go round."
        elif r["kind"].startswith("a gap"):
            route, rw = 0.5, "It is a gap past a small island or ledge, and the water joins again close by."
        ph = photos.get(i)
        see = dict(view=int(p["addressesWithView"]), viewOff=int(p["addressesWithViewLeafOff"]) - int(p["addressesWithView"]), nearView=num(p["nearestAddressWithViewM"], int),
                   roadView=num(p["roadWithViewM"], int), roadDay=num(p["roadWithViewPerDay"], int), roadViewOff=num(p["roadWithViewLeafOffM"], int), addr800=int(p["addresses800m"]),
                   launchMi=num(r["launchMi"]), farmMi=num(r["fishFarmMi"]), vessels=int(p["trackedVessels2024"]) + int(p["trackedVessels2025"]), trees=num(p["bankTreePct"], int),
                   conserved=p["conservedLandA"] or p["conservedLandB"])
        rec = dict(id=i, lat=lat, lon=lon, also=r["sameAsBaySpot"])
        make = lambda hid, n=n, lat=lat, lon=lon, bearing=bearing, a=a, b=b, ga=ga, gb=gb, bt=bt: geometry(
            lat, lon, bearing, profile(f"N{n}"), -b, a, None if ga is None else a + ga / M_FT, None if gb is None else b + gb / M_FT, hid, (bt["bankA"], bt["bankB"]))
        finish(rec, i, l, [s for s in w["onTheWayTo"].split("; ") if s], wh, c["currentRuns"], route, rw, see, ph["flag"] if ph else "",
               "A narrow place in the low-tide water: " + r["kind"] + ".", make)
    for n, r in enumerate(bn):
        i = r["id"]
        if i in twins:
            continue
        check = lines[i]["depthMapAgainstSurvey"]
        if check not in PASSES and i not in BACK:
            left.append(dict(id=i, why="The elevation survey shows ground or far less water here than the depth map drew.")); continue
        if r["note"]:
            left.append(dict(id=i, why="Not a passage: both banks are the same island, so it is a notch or a cove.")); continue
        l, w, v, s, p, c = lid[("bay", i)], water[i], views[i], vis[i], ppl[i], bcw[i]
        lat, lon, bearing = float(r["lat"]), float(r["lon"]), int(r["lineBearingDeg"])
        a, b = int(r["toBankA_m"]), int(r["toBankB_m"])
        islands = ["island of" in r["bankA"], "island of" in r["bankB"]]
        route, rw = (0.5, "One bank is an island, so fish can also go round the other side of it.") if sum(islands) == 1 else (1.0, "")
        ph = photos.get(i)
        see = dict(view=int(v["addressesWithView"]), viewOff=int(v["addressesWithViewLeafOff"]) - int(v["addressesWithView"]), nearView=num(v["nearestAddressWithViewM"], int),
                   roadView=num(s["roadWithViewM"], int), roadDay=num(s["roadWithViewPerDay"], int), roadViewOff=num(s["roadWithViewLeafOffM"], int), addr800=int(p["addresses800m"]),
                   launchMi=num(r["launchMi"]), farmMi=num(r["fishFarmMi"]), vessels=int(s["trackedVessels2024"] or 0) + int(s["trackedVessels2025"] or 0), trees=num(s["bankTreePct"], int),
                   conserved=r["conservedLandA"] or r["conservedLandB"])
        rec = dict(id=i, lat=lat, lon=lon, also="")
        words = "A narrow place between two banks." + (" It failed the first survey check because the depth map drew it too wide; the laser finds deep water." if i in BACK else "")
        make = lambda hid, n=n, lat=lat, lon=lon, bearing=bearing, a=a, b=b, r=r: geometry(lat, lon, bearing, profile(f"B{n}"), -b, a, a, b, hid, (r["bankA"], r["bankB"]))
        finish(rec, i, l, [x for x in w["onTheWayTo"].split("; ") if x], float(r["channelFt"]), c["currentRuns"], route, rw, see, ph["flag"] if ph else "", words, make)
    return out, left


def stream_spots(photos, towns):
    st, sec = rows("stream-stations.csv"), rows("stream-sections.csv")
    lid = {(r["spot"], r["upstreamM"]): r for r in rows("lidar-lines.csv") if r["kind"] == "stream"}
    views = {(r["spot"], r["upstreamM"]): r for r in rows("spot-address-views.csv") if r["kind"] == "stream"}
    vis = {(r["spot"], r["upstreamM"]): r for r in rows("spot-visibility.csv") if r["kind"] == "stream"}
    ppl = {(r["spot"], r["upstreamM"]): r for r in rows("spot-people.csv") if r["kind"] == "stream"}
    cand, left = [], []
    for n, (r, x) in enumerate(zip(st, sec)):
        key = (r["stream"], r["upstreamM"])
        width = float(r["widthFt"])
        if width > STREAM_MAX_FT:
            continue
        l, v, s, p = lid[key], views[key], vis[key], ppl[key]
        lat, lon = float(r["lat"]), float(r["lon"])
        name = r["stream"]
        up = num(r["fromHeadOfTideM"], int)
        fish = RUNS.get(name, (0, ""))[0] + SMELT.get(name, 0) + BASE_FISH
        why = []
        if name in RUNS:
            why.append("On " + RUNS[name][1] + ".")
        elif name in SMELT:
            why.append("No alewife run is known here, but the state maps a smelt run.")
        else:
            why.append("No run is known on this stream.")
        if name == "Orange River" and up is not None and up > 300:
            fish = BASE_FISH; why.append("It is above the first dam, which has no fishway, so the run does not get here.")
        elif name == "Pennamaquan River" and up is not None and up > 1100:
            fish *= 0.5; why.append("It is above the lowest fishway, so only fish that climb it get here.")
        bed, hours = num(l["bedAtOrBelowFt"]), num(l["hoursPerTideAtLeast3Ft"])
        tidal = bed is not None and bed < RISE_FT - NET_FT
        depth_high = (RISE_FT - bed) if tidal else None
        warn = []
        if tidal:
            hf = (hours or 0) / TIDE_H
            if bed > 0:
                why.append(f"The bed is {bed:g} ft above the low-tide mark, so the tide gives {NET_FT} ft of water for {hours:g} of the {TIDE_H} hours in a tide.")
        else:
            hf = 0.5
            why.append("It is above the reach of most tides. The river's own depth in May is not known, so the net may stand partly out of the water.")
        verdict = l["netHiddenByLaser"].split(",")[0] if l["netHiddenByLaser"] else ""
        shows = not verdict.startswith(("always", "all but"))
        half = width / M_FT / 2
        geo = geometry(lat, lon, int(x["lineBearingDeg"]), profile(f"T{n}"), -half, half, half, half, not shows, ("the bank", "the bank"))
        width = geo["lineFt"]                         # the line the map draws, measured the way the ruler measures
        score, part = catch_score(fish, width, depth_high, hf)
        why.insert(1, share_words(width, depth_high, part))
        if shows:
            warn.append("The net would not stay hidden at low tide: the stream is too shallow then." if tidal else "The net would not stay hidden: nothing says the river is 5 ft deep here.")
        popular = "People fish and net this river in the run, at the head of the tide." if name in ("Dennys River", "Pennamaquan River", "Orange River", "Little River (Boyden Stream)") and up is not None and abs(up) <= 700 else ""
        see = dict(view=int(v["addressesWithView"]), viewOff=int(v["addressesWithViewLeafOff"]) - int(v["addressesWithView"]), nearView=num(v["nearestAddressWithViewM"], int),
                   roadView=num(s["roadWithViewM"], int), roadDay=num(s["roadWithViewPerDay"], int), roadViewOff=num(s["roadWithViewLeafOffM"], int), addr800=int(p["addresses800m"]),
                   launchMi=num(r["launchMi"]), farmMi=num(r["fishFarmMi"]), trees=num(s["bankTreePct"], int), conserved=r["conservedLand"], popular=popular, shows=shows, shoreMi=0)
        rating, swhy = spotted(see)
        slug = name.split(" (")[0].lower().replace(" ", "-") + "-" + r["upstreamM"]
        where = f"{abs(up):,} m {'above' if up > 0 else 'below'} the head of tide" if up else ("at the head of tide" if up == 0 else f"{int(r['upstreamM']):,} m up")
        bank_ft = geo["net"]["bankFt"] if geo["net"] else round(width / 2)
        cand.append(dict(id=slug, stream=name, upM=int(r["upstreamM"]), name=f"{name.split(' (')[0]}, {where}", lat=lat, lon=lon,
                         shoreMi=round(bank_ft / 5280, 2), shoreFt=bank_ft, also="", kind="stream", color=color_of(score), score=round(score, 5), why=why,
                         widthFt=geo["lineFt"], netSharePct=min(100, round(100 * REACH_FT / width)), depthLowFt=None if bed is None else round(max(0.0, -bed), 1),
                         hidden=verdict or "no depth reading", shows=shows, warn=warn, boat="", knots=None, hours=hours if tidal else None, spotted=rating, spottedWhy=swhy,
                         what=f"A line across the stream. The tide needs to reach {l['tideForThreeFtFt']} ft to put {NET_FT} ft over the bed." if tidal and l["tideForThreeFtFt"] else "A line across the stream.",
                         **geo, **near_towns(lat, lon, towns), **photo_for(slug, lat, lon, photos)))
    out = []
    for name in sorted({c["stream"] for c in cand}):
        kept = []
        for c in sorted((c for c in cand if c["stream"] == name), key=lambda c: -c["score"]):
            if all(abs(c["upM"] - k["upM"]) >= STREAM_GAP_M for k in kept):
                kept.append(c)
        out += sorted(kept, key=lambda c: c["upM"])
    for c in out:
        del c["stream"], c["upM"]
    return out, left


def plain(text):
    """Drop pointers to this repo's own files from words that go on the page."""
    return re.sub(r"\s*\([^()]*(findings\.md|netting-data\.json|data/[a-z-]+\.js)[^()]*\)", "", text or "").strip()


REPORT_2013 = dict(title="University of Maine monitoring report, March 2013 (2012 fyke sets in Table 4, catches in Table 9)",
                   url="https://repository.library.noaa.gov/view/noaa/36331/noaa_36331_DS1.pdf")
# Fish a day, where a source gives enough to work it out. All of it is our arithmetic.
FISH_DAY = {
    "survey-fykes": ("About 4 fish a set: 94 fish in 25 sets in 2012, each set two nets fishing about 3 hours of one tide. "
                     "By month: 0.7 a set in May, 2 in June, 4.9 in August, 5.6 in September. The 25 sets were spread over 18 days "
                     "(May 28 to 30, June 24 to 28, August 25 to 29, September 23 to 27), so about 5 fish a day for the whole survey, "
                     "all three coves together. The report doesn't split the catch by cove, so this cove's own number isn't known."),
    "pennamaquan-harvest": "About 7,900 fish a day: 331,000 fish over a six-week run.",
    "pennamaquan-elvers": "About 5,000 to 7,500 elvers a night at the best, down to about 20 eels a night.",
}
EXTRA_NOTES = {
    "survey-fykes": "The 2012 report describes that year's nets a little differently: 30 ft wings, 4 ft square hoops and 1.5 in stretch mesh. "
                    "14 of the 25 sets were at night.",
}


def past_spots(streams, towns):
    """Places fishermen and studies have netted (purple). Where no source gives the place, the line is drawn at our best match and says so."""
    add = json.load(open(ROOT / "data" / "netting" / "site-selection-additions.json", encoding="utf-8"))["pastNettingSpots"]
    places = json.load(open(SD / "places.json", encoding="utf-8"))
    chart = json.load(open(SD / "chart-features.json", encoding="utf-8"))["fishWeirs"]["sites"]
    by_id = {s["id"]: s for s in add["spots"]}
    near = lambda prefix, lat, lon: min((s for s in streams if s["id"].startswith(prefix)), key=lambda s: (s["lat"] - lat) ** 2 + (s["lon"] - lon) ** 2)
    out = []

    def base(pid, src, name, lat, lon, line, where, rated=None):
        sid = src.get("id", "")
        k = src.get("caloriesPerDay_ourArithmetic") or {}
        kcal = ""
        if "kcalPerDay" in k:
            d = k["kcalPerDay"]
            kcal = f"About {d['typical']:,} calories a day ({d['cautious']:,} to {d['hopeful']:,}), our arithmetic. {k.get('how', '')}"
        elif "kcalPerNight" in k:
            kcal = f"About {k['kcalPerNight']:,} calories a night, our arithmetic: {k.get('how', '')}."
        rec = dict(id=pid, kind="past", color="purple", name=name, lat=lat, lon=lon, line=line, exact=bool(line), whereNote=where, who=plain(src.get("who", "")), gear=plain(src.get("gear", "")),
                   season=plain(src.get("season", "")), catchText=plain(src.get("catch", "")), kcal=plain(kcal) or "Not given, and not enough is given to work it out.", sources=src.get("sources", []) + ([REPORT_2013] if sid == "survey-fykes" else []),
                   notes=" ".join(x for x in (plain(src.get("notes", "")), EXTRA_NOTES.get(sid, "")) if x), fishDay=FISH_DAY.get(sid, "Not given."), shows=False, warn=[], why=["People have netted here before."], spotted=None, spottedWhy=[], shoreMi=None, town="", townMi=None,
                   photo=None, photoUrl=PH.photo_url(lat, lon), photoNote="")
        rec.update(near_towns(lat, lon, towns))
        if rated:
            for f in ("spotted", "spottedWhy", "shoreMi", "shoreFt", "widthFt", "netSharePct", "photo", "photoNote", "warn", "shows"):
                rec[f] = rated[f]
        out.append(rec)

    # the kept stream spot nearest each river's head of tide
    pn, dn, orr = near("pennamaquan-river", 44.95304, -67.16057), near("dennys-river", 44.90455, -67.22776), near("orange-river", 44.79169, -67.17265)
    base("pennamaquan-harvest", by_id["pennamaquan-harvest"], "Pennamaquan River alewife harvest", pn["lat"], pn["lon"], pn["line"],
         "Drawn at the head of the tide in Pembroke. The sources say below the fishways and give no exact place.", pn)
    e = by_id["pennamaquan-elvers"]
    base("pennamaquan-elvers", e, e["name"], e["sourceCoordinates"]["lat"], e["sourceCoordinates"]["lon"], None,
         "Marked at Garnet Point. The nets were set along the banks of the tidal river above it; no source gives each place.")
    base("dennys-dennysville", by_id["dennys-dennysville"], "Dennys River at Dennysville", dn["lat"], dn["lon"], dn["line"],
         "Drawn at the head of the tide. No source gives the place of the weir.", dn)
    base("orange-whiting", by_id["orange-whiting"], "Orange River at Whiting", orr["lat"], orr["lon"], orr["line"], "Drawn at the head of the tide, below the first dam. No source gives the place.", orr)
    dam = next(d for d in places["damsAndFishways_fromOpenStreetMap"] if d["name"] == "Perry Station Dam")
    base("little-river-perry", by_id["little-river-perry"], "Little River fishway, Perry (outside Cobscook Bay)", dam["lat"], dam["lon"], None, "Marked at the dam and fishway on OpenStreetMap.")
    for s in places["surveyNetSites"]["sites"]:
        if s["fyke"]:
            base("survey-" + s["cove"].split(" ")[0].lower(), by_id["survey-fykes"], f"Fish survey fyke nets, {s['cove']}", s["lat"], s["lon"], None,
                 "Marked at the cove's point on OpenStreetMap. The survey's own place is only on its paper's map.")
    weir = dict(by_id["herring-weirs"], catch="No catch is given for any one weir. The bay's herring catches by year are on the Fishing view.",
                season="Summer and fall, when herring are in the bay (see the Fishing view).")
    for k, s in enumerate(c for c in chart if c["inCobscookBay"] == "yes"):
        ld = s["leaders"][0] if s["leaders"] else None
        base(f"weir-chart-{k + 1}", weir, f"Herring weir on NOAA's chart ({s['status']})", s["lat"], s["lon"], [[ld["fromLat"], ld["fromLon"]], [ld["toLat"], ld["toLon"]]] if ld else None,
             f"From NOAA's chart, charted {s['charted']}. The line is the weir's leader." if ld else f"From NOAA's chart, charted {s['charted']}.")
    for k, s in enumerate(w for w in places["herringWeirs"]["sites"] if w["inCobscookBay"]):
        base(f"weir-1990-{k + 1}", weir, f"Herring weir site seen from the air in 1990 ({s['in2010']} in 2010)", s["lat"], s["lon"], None, "From the Maine Marine Patrol's 1990 air survey of weirs.")
    not_drawn = [dict(name=by_id["east-bay-brook"]["name"], why="No source gives the place of the station on East Bay Brook.", gear=by_id["east-bay-brook"]["gear"],
                      catchText=by_id["east-bay-brook"]["catch"], kcal="About 320 calories a night, our arithmetic.")]
    return out, not_drawn


METHOD = {
    "color": [
        "The color is our rating of how likely the spot is to catch fish. No source rates these spots.",
        "Score = fish that pass, times the share of the water the net covers, times the share of each tide with 3 ft of water over the bed, times a factor for the current and for any other way round.",
        "Fish that pass: the Dennys counts as 1, the Pennamaquan 0.45, Little River 0.2, the Orange River and Cathance Stream 0.1, Hobart Stream 0.02, a smelt stream 0.01 to 0.03, and 0.01 for the fish that live in the bay. A bay spot counts a stream when it lies on the shortest way by water to it.",
        "Share of the water: 38 ft over the width at high tide (no more than 75%), times 3 ft over the depth at the net at high tide. Fish move on the flood and at high tide, and nothing found says how deep they swim, so every part of the water counts the same.",
        f"Current: the score is halved where NOAA's tide model has {STRONG_KN:g} knot or more at the strongest, and the spot is left out at {TOO_STRONG_KN:g} knots or more.",
        f"Green is a score of {GREEN} or more, yellow {YELLOW} or more, red anything less. Purple is a place people have netted before.",
    ],
    "lines": [
        "The thin line runs from bank to bank at high tide. The thick part is the water at low tide. The dot, and the short dark bar when zoomed in, is the net itself: 38 ft with its wings.",
        "Where the net goes on the line is ours, from the laser's depths every metre: the shallowest 38 ft that keeps 6.5 ft of water over it at low tide, or failing that 5 ft. Where the net can't stay hidden, the deepest 38 ft. Where the laser read under half of the bed, the net is marked at the middle of the water instead. The net is always kept between the banks.",
        "The shore end is the end of the net nearer a high-tide bank.",
    ],
    "hidden": "A spot is drawn solid when the laser shows 5 ft or more of water at low tide over 13 ft of the line, room for the net. Otherwise it is dashed, and off until the Low tide switch is turned on.",
    "current": [
        "Knots are the strongest current on NOAA's tide model along the line, on an average tide. Spring tides run about 15% faster, and the model is too coarse for small gaps.",
        f"Spots with {TOO_STRONG_KN:g} knots or more are left out. A staked research fyke in the Dutch Wadden Sea works where the tide normally stays under 1 m/s, about 2 knots.",
        "Our arithmetic: two 25 ft by 3 ft wings square to the flow pull about 100 lb at 1 knot, 400 lb at 2 and 900 lb at 3, before any weed (a fifth of the wing's area is twine, drag coefficient 1.2).",
    ],
    "spotted": [
        "1 to 5, and 5 is least likely to be seen. It starts at 5 and comes down for each thing that could give the net away.",
        "Addresses and public roads with a line of sight within 800 m count most. Then crowds of addresses, a boat launch or fish farm close by, a river people fish in the run, a tracked vessel, and a net that shows at low tide.",
        "Tree cover on the bank and distance out from the shore bring it back up.",
        "It does not cover boats on the water, people on the shore, or the night.",
    ],
    "left": "Left out: bay spots the elevation survey shows as ground, notches and coves that are not passages, spots where the tide runs 2 knots or more, spots more than half a mile from shore, spots where the net would span under 1% of the water at high tide, and stream stations over 250 ft wide. Stream spots are thinned to one every 250 m.",
}


def build():
    photos = {}
    for r in rows("spot-photos.csv"):
        key = r["spot"] if r["kind"] != "stream" else r["spot"].lower().replace(" ", "-") + "-" + r["upstreamM"]
        photos[key] = r
    towns = town_points()
    bay, left = bay_spots(shore_distance(), photos, towns)
    streams, _ = stream_spots(photos, towns)
    past, not_drawn = past_spots(streams, towns)
    spots = bay + streams + past
    assert len({s["id"] for s in spots}) == len(spots)
    rated = sorted((s for s in spots if s["kind"] != "past"), key=lambda s: -s["score"])
    hidden = [s for s in rated if not s["shows"]]
    for k, s in enumerate(rated):
        s["rank"], s["of"] = k + 1, len(rated)
    for k, s in enumerate(hidden):
        s["rankHidden"], s["ofHidden"] = k + 1, len(hidden)
    data = dict(built="2026-11-28", gear="A 3 ft hoop net, 12 ft long, with two 25 ft wings: about 38 ft across and 3 ft high.", method=METHOD,
                counts=dict(Counter(s["color"] for s in spots)), leftOut=left, pastNotDrawn=not_drawn, spots=spots)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return data


if __name__ == "__main__":
    d = build()
    s = d["spots"]
    print("spots", len(s), d["counts"], "| left out", len(d["leftOut"]), "| bytes", OUT.stat().st_size)
    for kind in ("bay", "stream"):
        g = [x for x in s if x["kind"] == kind]
        print(kind, len(g), "colors", dict(Counter((x["color"], "dashed" if x["shows"] else "solid") for x in g)), "spotted", dict(sorted(Counter(x["spotted"] for x in g).items())))
    top = sorted((x for x in s if x["kind"] != "past"), key=lambda x: -x["score"])
    print("top", [(x["id"], x["score"], x["color"], "dashed" if x["shows"] else "solid", x["spotted"]) for x in top[:12]])
    print("top solid", [(x["id"], x["score"], x["color"], x["spotted"]) for x in top if not x["shows"]][:14])
