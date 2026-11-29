"""Give the 114 narrow places of survey-narrows.csv the same layers the first spots have, and build the address sight lines.

Writes, in spot-data/:
  survey-narrows-people.csv        people, roads, tracks, lines of sight, tree cover, tracked vessels, conserved land
  survey-narrows-bottom.csv        bottom type, shellfish, eelgrass, rockweed, weirs, the chart's rocks and ledges, the mapped shore
  survey-narrows-current-wind.csv  which way the current runs, and the open water upwind
  spot-address-views.csv           for the 352 first spots: lines of sight from address points (the first pass used drawn buildings)

Reads raw/narrows_layers_raw.txt and raw/address_views_raw.txt (worked out in a browser; the method is in
tools/net_spot_browser_survey.js, section 7) and the tables the other build scripts write.

Run:  python3 long-term/tools/build_narrows_layers.py     (after build_survey_narrows.py and build_lidar_lines.py)
"""
import csv, re
from collections import Counter
from pathlib import Path

import build_chart_data as C
import build_net_spot_data as B
import build_spot_extras as X

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"
FT = 3.28084
SUMS = dict(CEN=(1026, 80857), ROAD=(228, 54833), WEED=(894, 195582), TRAIL=(186, 177333), CHART=(989, 268404), CDEP=(567, 15145), SHELL=(342, 191693),
            HOUSE=(570, 157646), CONS=(228, 641), ISL=(456, 39456), SIGHT=(2394, 269006), AIS=(228, 2))


def tagged(name):
    out = {}
    for l in (RAW / name).read_text(encoding="utf-8").splitlines():
        if l and not l.startswith("#"):
            k, _, v = l.partition(" ")
            out[k] = v
    return out


def recs(t, key, n=114):
    line = t[key]
    ints = [int(m) for m in re.findall(r"-?\d+", line)]
    assert (len(ints), sum(ints)) == SUMS[key], (key, len(ints), sum(ints))
    out = [e.split(",") for e in line.split(";")]
    assert len(out) == n, (key, len(out))
    return out


def num(v):
    return "" if v in ("x", "-1") else int(v)


def seafloor(word):
    """The seafloor map also has mixed units, two letters with the main one first (Gs: gravel with sand)."""
    names = dict(R="rock", G="gravel", S="sand", M="mud")
    if len(word) == 2 and word[0] in names and word[1].upper() in names and word[0] != word[1].upper():
        return f"{names[word[0]]} with {names[word[1].upper()]}"
    return word


def bank(m, tenths):
    return "mainland or a large island" if tenths == 0 else f"island of {tenths / 10:g} acres"


def view_columns(v, names):
    (n, o, lf, ev, gr, near, near_off, road_m, road_n, road_i, busy_n, busy_i, busy_m, view_m, view_n, view_i, view_off, land, tree, ever, _tz) = (int(x) for x in v)
    blank = lambda x: "" if x < 0 else x
    return dict(publicRoadM=road_m, publicRoad=B.road_name(names[road_i]), publicRoadPerDay=road_n,
                busiestRoad800m=B.road_name(names[busy_i]) if busy_m >= 0 else "", busiestRoad800mPerDay=busy_n if busy_m >= 0 else "", busiestRoad800mM=blank(busy_m),
                roadWithViewM=blank(view_m), roadWithViewPerDay=view_n if view_m >= 0 else "", roadWithViewLeafOffM=blank(view_off),
                addressesWithView=o, addressesWithViewLeafOff=o + lf, addressesBehindEvergreens=ev, addressesBehindGround=gr,
                nearestAddressWithViewM=blank(near), nearestAddressWithViewLeafOffM=blank(near_off),
                landWithin100mPct=land, bankTreePct=blank(tree), bankEvergreenPct=blank(ever))


def write(name, rows):
    with open(OUT / name, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    return rows


def build():
    t = tagged("narrows_layers_raw.txt")
    sn = list(csv.DictReader(open(OUT / "survey-narrows.csv", encoding="utf-8")))
    laser = {r["spot"]: r for r in csv.DictReader(open(OUT / "lidar-lines.csv", encoding="utf-8")) if r["kind"] == "new narrow place"}
    head = [dict(id=r["id"], lat=r["lat"], lon=r["lon"]) for r in sn]
    assert len(sn) == 114
    # ---- people, roads, lines of sight
    bg = {}
    for part in X.raw_line("people_raw.txt", "BG").split(" ; "):
        i, _name, res, units, occ, _vac, seas = part.split("|")
        bg[i] = dict(tract=i[5:9], blockGroup=i[11], residents=int(res), housingUnits=int(units), occupied=int(occ), seasonal=int(seas))
    ids, classes, names = t["BGIDS"].split(","), t["RC"].split("|"), t["RNAMES"].split(";")
    cons_names = [""] + t["CONSNAMES"].split("|")
    cen, road, trail, house, cons, sight, ais = (recs(t, k) for k in ("CEN", "ROAD", "TRAIL", "HOUSE", "CONS", "SIGHT", "AIS"))
    people = []
    for h, c, r, tr, ho, co, si, a in zip(head, cen, road, trail, house, cons, sight, ais):
        g = bg[ids[int(c[8])]]
        cls, keeper = classes[int(r[1])].split("/") if r[0] != "x" else ("", "")
        assert int(si[0]) == int(c[5])          # the two counts of addresses within 800 m are the same thing
        people.append(dict(**h, residents800m=int(c[0]), housingUnits800m=int(c[1]), residents1600m=int(c[2]), housingUnits1600m=int(c[3]),
                           addresses400m=int(c[4]), addresses800m=int(c[5]), addresses1600m=int(c[6]), nearestAddressM=int(c[7]),
                           censusTract=g["tract"], censusBlockGroup=g["blockGroup"], blockGroupResidents=g["residents"], blockGroupHousingUnits=g["housingUnits"],
                           blockGroupSeasonalPct=round(100 * g["seasonal"] / g["housingUnits"]), blockGroupLivedInPct=round(100 * g["occupied"] / g["housingUnits"]),
                           nearestRoadM=num(r[0]), nearestRoadClass=cls, nearestRoadKeptBy=keeper, trackM=num(tr[0]), pathM=num(tr[1]),
                           **view_columns(si, names), trackedVessels2024=int(a[0]), trackedVessels2025=int(a[1]),
                           drawnBuildingM=int(ho[0]), drawnBuildings400m=int(ho[1]), drawnBuildings800m=int(ho[2]), drawnBuildings1600m=int(ho[3]), drawnPublicRoadM=int(ho[4]),
                           conservedLandA=cons_names[int(co[0]) + 1], conservedLandB=cons_names[int(co[1]) + 1]))
    write("survey-narrows-people.csv", people)
    # ---- bottom, shellfish, weed, weirs, chart, shore
    sectors = {}
    for part in X.raw_line("roads_weed_raw.txt", "SECTORS").split("|"):
        area, nums = part.split(":")
        for n in nums.split(","):
            sectors[n] = area
    bot, notes = t["BOT"].split(","), t["NOTES"].split("|")
    assert len(bot) == 114 and len(t["ONCHART"]) == 114
    shell, weed, chart, cdep, isl = (recs(t, k) for k in ("SHELL", "WEED", "CHART", "CDEP", "ISL"))
    bottom = []
    for i, (h, r) in enumerate(zip(head, sn)):
        e10, c10, e97, c97, l10, l97, sec, secm, wm, ws = weed[i]
        rock, lev, r100, r250, ledge, line_ledge, line_rocks, weir, ob, wreck, pile, note_m, note = chart[i]
        d1, d2, deep, dries, snd_m, snd = cdep[i]
        d1, d2 = C.num(d1), C.num(d2)
        la = laser[r["id"]]
        low = None if la["bedFt"] == "" else -float(la["bedFt"])          # the laser's deepest reading on the line, as a depth at low tide
        if d1 == "" or low is None:
            agrees = ""
        elif d1 < 0:
            agrees = "yes: both have it drying" if low <= 0 else "no: the chart draws it as drying"
        elif low < d1 / 10 * FT - 1:
            agrees = "no: the chart is deeper"
        elif low > d2 / 10 * FT + 1:
            agrees = "no: the chart is shallower"
        else:
            agrees = "yes"
        on = t["ONCHART"][i] == "1"
        sa, ia, sb, ib = (int(v) for v in isl[i])
        bt = B.bottom(bot[i])
        bt["seafloor"] = seafloor(bt["seafloor"])
        bottom.append(dict(**h, **bt, clamFlatM=int(shell[i][0]), musselBedM=int(shell[i][1]), scallopGroundM=int(shell[i][2]),
                           eelgrass2010M=X.num(e10), eelgrass2010Cover=X.num(c10), eelgrass1997M=X.num(e97), eelgrass1997Cover=X.num(c97),
                           lineOnEelgrass2010Pct=int(l10), lineOnEelgrass1997Pct=int(l97),
                           rockweedSector="" if sec == "x" else ("Park" if sec == "0" else "A-" + sec), rockweedArea="" if sec == "x" else sectors[sec], rockweedSectorM=X.num(secm),
                           stateWeirM=X.num(wm), stateWeirStatus="" if ws == "x" else X.WEIR_STATUS[ws],
                           onChart="yes" if on else "no", rockM=C.num(rock), rockKind="" if lev == "x" else C.LEVEL[lev], rocksWithin100m=int(r100), rocksWithin250m=int(r250),
                           rocksOnLine=int(line_rocks), ledgeM=C.num(ledge), lineOnLedgePct=int(line_ledge), weirM=C.num(weir), obstructionM=C.num(ob), wreckM=C.num(wreck),
                           pileM=C.num(pile), bottomNote="" if note == "x" else notes[int(note)], bottomNoteM=C.num(note_m),
                           chartDepth=C.band_text(d1, d2), deepestChartDepthOnLine="" if deep == "x" else "dries" if int(deep) < 0 else f"{round(int(deep) / 10 * FT)} ft or more",
                           lineDriesOnChartPct=int(dries), soundingM=C.num(snd_m), soundingFt="" if snd == "x" else round(int(snd) / 10 * FT, 1),
                           laserDeepestAtLowTideFt="" if low is None else round(max(0.0, low), 1), chartAgreesWithLaser=agrees,
                           mappedShoreFromEndA_M=sa, bankA=bank(sa, ia), mappedShoreFromEndB_M=sb, bankB=bank(sb, ib)))
    write("survey-narrows-bottom.csv", bottom)
    # ---- current and wind
    cur, _ = X.currents(sn)
    fetch = X.open_water(sn, {r["id"]: dict(depthMapAgainstSurvey="agree") for r in sn})
    X.wind_columns(fetch, X.wind_rose())
    wind = [dict(**h, lineBearingDeg=r["lineBearingDeg"], **c, **f) for h, r, c, f in zip(head, sn, cur, fetch)]
    write("survey-narrows-current-wind.csv", wind)
    # ---- address sight lines for the first spots
    line = tagged("address_views_raw.txt")["ADDR"]
    ints = [int(m) for m in re.findall(r"-?\d+", line)]
    assert (len(ints), sum(ints)) == (2464, 136248)
    old = list(csv.DictReader(open(OUT / "spot-visibility.csv", encoding="utf-8")))
    ppl = list(csv.DictReader(open(OUT / "spot-people.csv", encoding="utf-8")))
    addr = [[int(x) for x in e.split(",")] for e in line.split(";")]
    assert len(addr) == len(old) == len(ppl) == 352
    views = []
    blank = lambda x: "" if x < 0 else x
    for o, p, (n, op, lf, ev, gr, near, near_off) in zip(old, ppl, addr):
        assert n == op + lf + ev + gr and abs(n - int(p["addresses800m"])) <= 1      # the same address points as spot-people.csv (a point on the 800 m ring can fall either way)
        views.append(dict(kind=o["kind"], spot=o["spot"], upstreamM=o["upstreamM"], lat=o["lat"], lon=o["lon"], addresses800m=n, addressesWithView=op,
                          addressesWithViewLeafOff=op + lf, addressesBehindEvergreens=ev, addressesBehindGround=gr, nearestAddressWithViewM=blank(near),
                          nearestAddressWithViewLeafOffM=blank(near_off), drawnBuildings800m=o["buildings800m"], drawnBuildingsWithView=o["buildingsWithView"],
                          roadWithViewM=o["roadWithViewM"], roadWithViewLeafOffM=o["roadWithViewLeafOffM"]))
    write("spot-address-views.csv", views)
    return people, bottom, wind, views


if __name__ == "__main__":
    people, bottom, wind, views = build()
    print("narrow places:", len(people), "| first spots with address sight lines:", len(views))
    print("no address in view within 800 m:", sum(1 for p in people if p["addressesWithView"] == 0), "of 114; none even leaf-off:",
          sum(1 for p in people if p["addressesWithViewLeafOff"] == 0), "; out of sight of roads too:",
          sum(1 for p in people if p["addressesWithViewLeafOff"] == 0 and p["roadWithViewLeafOffM"] == ""))
    print("bottom:", Counter(b["bottom"] for b in bottom).most_common(6))
    print("current:", Counter(w["currentRuns"] for w in wind))
