"""Build the chart tables from NOAA's electronic charts, as read in a browser on 2026-11-28.

Reads, from spot-data/raw/:
  chart_features_raw.txt   weirs, wrecks, eddies, obstructions, bridges, cables, piers, piles
  chart_spots_raw.txt      per spot: nearest rock, ledge, weir, obstruction, wreck, pile and bottom note
  chart_depth_raw.txt      per spot: the chart's depth band and nearest sounding
Writes, in spot-data/:
  spot-chart.csv           one row for each of the 352 spots
  chart-features.json      the charted features themselves, the method and the cautions

How the readings were taken is in tools/net_spot_browser.js.
Run:  python3 long-term/tools/build_chart_data.py
"""
import csv, json, math
from collections import OrderedDict, Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"
FT = 3.28084
LEVEL = {"2": "always dry", "3": "always under water", "4": "covers and uncovers", "5": "awash"}
NEAR_BAY_M = 2000          # a weir this close to one of our bay spots counts as inside Cobscook Bay


def tagged(path, tag):
    for line in (RAW / path).read_text().splitlines():
        if line.startswith(tag + " "):
            return line[len(tag) + 1:]
    raise KeyError(tag)


def sections(path):
    """The [name] blocks of chart_features_raw.txt."""
    out, cur = OrderedDict(), None
    for line in (RAW / path).read_text().splitlines():
        if line.startswith("#") or not line.strip():
            continue
        if line.startswith("["):
            cur = line[1:line.index("]")]
            out[cur] = []
        elif cur:
            out[cur].append(line)
    return out


def num(v, cast=int):
    return "" if v == "x" else cast(v)


def band_text(a, b):
    """The chart's depth band in words, from decimetres."""
    if a == "":
        return ""
    if a < 0:
        return "dries"
    return f"{round(a / 10 * FT)} to {round(b / 10 * FT)} ft"


def metres(a, b, c, d):
    return math.hypot((a - c) * 111132, (b - d) * 111320 * math.cos(math.radians(44.9)))


def date(v):
    return f"{v[:4]}-{v[4:6]}-{v[6:8]}" if len(v) == 8 else f"{v[:4]}-{v[4:6]}"


def build_spots():
    bay = list(csv.DictReader(open(OUT / "bay-narrows.csv", encoding="utf-8")))
    st = list(csv.DictReader(open(OUT / "stream-stations.csv", encoding="utf-8")))
    notes = tagged("chart_spots_raw.txt", "NOTES").split("|")
    b_rows = tagged("chart_spots_raw.txt", "BAY").split(";")
    s_rows = tagged("chart_spots_raw.txt", "ST").split(";")
    on = tagged("chart_spots_raw.txt", "ONCHART")
    b_depth = tagged("chart_depth_raw.txt", "BAY").split(";")
    s_depth = tagged("chart_depth_raw.txt", "ST").split(";")
    assert len(b_rows) == len(b_depth) == len(bay) and len(s_rows) == len(s_depth) == len(st) == len(on)
    out = []
    for b, r, d in zip(bay, b_rows, b_depth):
        rock, lev, r100, r250, ledge, line_ledge, line_rocks, weir, ob, wreck, pile, note_m, note = r.split(",")
        d1, d2, deep, dries, snd_m, snd = d.split(",")
        d1, d2 = num(d1), num(d2)
        low = float(b["lowTideFt"])
        if d1 == "":
            agrees = ""
        elif d1 < 0:
            agrees = "no: the chart draws it as drying"
        elif low < d1 / 10 * FT - 1:
            agrees = "no: the chart is deeper"
        elif low > d2 / 10 * FT + 1:
            agrees = "no: the chart is shallower"
        else:
            agrees = "yes"
        out.append(OrderedDict(
            kind="bay", spot=b["id"], upstreamM="", lat=b["lat"], lon=b["lon"], onChart="yes",
            rockM=int(rock), rockKind=LEVEL[lev], rocksWithin100m=int(r100), rocksWithin250m=int(r250), rocksOnLine=int(line_rocks),
            ledgeM=num(ledge), lineOnLedgePct=int(line_ledge),
            weirM=num(weir), obstructionM=num(ob), wreckM=num(wreck), pileM=num(pile),
            bottomNote="" if note == "x" else notes[int(note)], bottomNoteM=num(note_m),
            chartDepth=band_text(d1, d2), deepestChartDepthOnLine="" if deep == "x" else "dries" if int(deep) < 0 else f"{round(int(deep) / 10 * FT)} ft or more",
            lineDriesOnChartPct=int(dries), soundingM=num(snd_m), soundingFt="" if snd == "x" else round(int(snd) / 10 * FT, 1),
            depthMapLowTideFt=low, chartAgreesWithDepthMap=agrees))
    for s, r, d, c in zip(st, s_rows, s_depth, on):
        rock, lev, r250, ledge, weir = r.split(",")
        d1, d2 = (num(v) for v in d.split(","))
        off = c == "0"
        out.append(OrderedDict(
            kind="stream", spot=s["stream"], upstreamM=s["upstreamM"], lat=s["lat"], lon=s["lon"], onChart="no" if off else "yes",
            rockM="" if off else num(rock), rockKind="" if off or lev == "x" else LEVEL[lev], rocksWithin100m="", rocksWithin250m="" if off else int(r250), rocksOnLine="",
            ledgeM="" if off else num(ledge), lineOnLedgePct="",
            weirM="" if off else num(weir), obstructionM="", wreckM="", pileM="", bottomNote="", bottomNoteM="",
            chartDepth=band_text(d1, d2), deepestChartDepthOnLine="", lineDriesOnChartPct="", soundingM="", soundingFt="",
            depthMapLowTideFt="", chartAgreesWithDepthMap=""))
    with open(OUT / "spot-chart.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    return out


def build_features(spots):
    sec = sections("chart_features_raw.txt")
    # ---- fish weirs: a line and an area are usually one weir, so pair them by distance ----
    lines, areas = [], []
    for row in sec["weirs"]:
        v = row.split(",")
        rec = dict(kind=v[0], lat=float(v[1]), lon=float(v[2]), lengthM=int(v[3]), ruins=v[4] == "1", date=v[5], source=v[6], cell=v[7],
                   first=(float(v[8]), float(v[9])), last=(float(v[10]), float(v[11])), nearest=v[13], nearestM=int(v[14]))
        (lines if rec["kind"] == "L" else areas).append(rec)
    sites = []
    for a in areas:
        mine = [l for l in lines if metres(a["lat"], a["lon"], l["lat"], l["lon"]) <= 150]
        near_m = min([a["nearestM"]] + [l["nearestM"] for l in mine])
        near = min([a] + mine, key=lambda r: r["nearestM"])["nearest"]
        sites.append(OrderedDict(
            lat=a["lat"], lon=a["lon"], perimeterFt=round(a["lengthM"] * FT),
            status="ruins" if a["ruins"] or any(l["ruins"] for l in mine) else "charted as a fish weir, no note of ruins",
            charted=date(max([a["date"]] + [l["date"] for l in mine], key=lambda d: d.ljust(8, "0"))),
            source=", ".join(sorted({a["source"]} | {l["source"] for l in mine})), chartCell=a["cell"],
            leaders=[OrderedDict(lengthFt=round(l["lengthM"] * FT), fromLat=l["first"][0], fromLon=l["first"][1], toLat=l["last"][0], toLon=l["last"][1]) for l in mine],
            nearestBaySpot=near, nearestBaySpotM=near_m, inCobscookBay="yes" if near_m <= NEAR_BAY_M else "no"))
    used = {id(l) for a in areas for l in lines if metres(a["lat"], a["lon"], l["lat"], l["lon"]) <= 150}
    assert all(id(l) in used for l in lines), "a weir line with no area beside it"
    sites.sort(key=lambda s: s["nearestBaySpotM"])

    def rows(name, keys, casts=None):
        out = []
        for row in sec[name]:
            pos, *rest = row.split("|")
            la, lo = (float(v) for v in pos.split(","))
            rec = OrderedDict(lat=la, lon=lo)
            for k, v in zip(keys, rest):
                if v.strip() != "":
                    rec[k] = v.strip()
            out.append(rec)
        return out

    def in_bay(r):
        return -67.24 <= r["lon"] <= -66.985 and 44.79 <= r["lat"] <= 44.96

    wrecks = rows("wrecks", ["kind", "waterLevel", "depthM", "charted", "source"])
    for w in wrecks:
        w["waterLevel"] = LEVEL[w["waterLevel"]]
        w["charted"] = date(w["charted"])
    eddies = rows("eddies", ["kind", "charted", "source"])
    ob_pts = rows("obstructionPoints", ["kind", "waterLevel", "depthM", "charted", "source"])
    ob_areas = rows("obstructionAreas", ["perimeterM", "kind", "waterLevel", "condition", "charted", "source", "note"])
    bridges = rows("bridges", ["lengthM", "kind", "clearanceM", "name", "charted"])
    cables = rows("overheadCables", ["lengthM", "kind", "clearanceM", "charted"])
    piers = rows("piersAndRamps", ["perimeterM", "kind", "condition", "waterLevel", "charted"])
    piles = [tuple(float(v) for v in p.split(",")) for p in sec["piles"][0].split(";")]
    # obstruction areas that are not just the weirs drawn a second time
    weir_pts = [(a["lat"], a["lon"]) for a in areas]
    other_areas = [o for o in ob_areas if min(metres(o["lat"], o["lon"], la, lo) for la, lo in weir_pts) > 60]
    for o in ob_pts + other_areas:
        if "waterLevel" in o:
            o["waterLevel"] = LEVEL[o["waterLevel"]]
        o["charted"] = date(o["charted"])
    bay = [s for s in spots if s["kind"] == "bay"]
    st = [s for s in spots if s["kind"] == "stream"]
    agree = Counter(s["chartAgreesWithDepthMap"] or "no band drawn at the spot" for s in bay)
    doc = OrderedDict(
        what="What NOAA's charts show at and near the net spots: old fish weirs, rocks and ledges, wrecks and other obstructions, eddies, and the chart's own depths. Read it with spot-chart.csv.",
        checked="2026-11-28",
        source=OrderedDict(
            service="NOAA ENC Direct to GIS, harbour-scale charts (https://encdirect.noaa.gov/arcgis/rest/services/encdirect/enc_harbour/MapServer). It is the electronic chart turned into map layers, and NOAA says it is not for navigation.",
            cells="Twelve chart cells cover longitude -67.200 to -66.900 and latitude 44.775 to 45.000 (US5ME3FE to US5ME3HH).",
            behindTheCharts="Each feature carries its own source: paper Charts 13394 and 13396, or NOAA surveys H-12257 and H-12259 of 2010.",
        ),
        counts=OrderedDict(
            inTheBox="lon -67.25 to -66.96, lat 44.78 to 44.99",
            fishWeirSites=len(sites), fishWeirSitesInCobscookBay=sum(1 for s in sites if s["inCobscookBay"] == "yes"),
            rocks=524, ledgeAreasThatCoverAndUncover=943, bottomNotes=115, soundings=2174, depthAreas=748,
            wrecks=len(wrecks), eddies=len(eddies), obstructionPoints=len(ob_pts), obstructionAreasOtherThanWeirs=len(other_areas),
            piles=len(piles), bridges=len(bridges), overheadCables=len(cables), piersAndRamps=len(piers), marineFarmAreas=25,
            tideRipsOrOverfallsCharted=0,
        ),
        fishWeirs=OrderedDict(
            how="The chart draws each weir as a small area with one or more lines running from it. An area and the lines within 150 m of it are one site here. A site within 2,000 m of one of our bay spots is counted as inside Cobscook Bay.",
            sites=sites,
        ),
        wrecks=wrecks,
        eddies=OrderedDict(note="The only water turbulence the charts mark in the box: eight off Eastport near 44.923, -66.987 and one at 44.947, -67.014. No tide rip or overfall is charted anywhere in the box.", list=eddies),
        obstructions=OrderedDict(points=ob_pts, areas=other_areas,
                                 note="The chart gives no kind for the eight areas between 44.886 and 44.895 N, 67.165 and 67.176 W. The weirs are also drawn as obstructions and are left out here."),
        bridges=bridges, overheadCables=cables, piersAndRamps=piers,
        piles=OrderedDict(note="All charted as posts or with no kind.", list=[OrderedDict(lat=a, lon=b) for a, b in piles]),
        seaGrass=rows("seaGrass", ["kind"]),
        cautionAreaNote=sec["cautionArea"][0],
        atTheSpots=OrderedDict(
            baySpots=len(bay),
            chartAgainstDepthMap=dict(agree),
            baySpotsOnAChartedLedge=sum(1 for s in bay if s["ledgeM"] == 0),
            baySpotsWithARockWithin100m=sum(1 for s in bay if s["rocksWithin100m"] > 0),
            baySpotsWithARockOnTheLine=sum(1 for s in bay if s["rocksOnLine"] > 0),
            streamStationsOffTheCharts=sum(1 for s in st if s["onChart"] == "no"),
        ),
        columns=[
            "rockM, rockKind: metres to the nearest charted rock and the chart's word for it. rocksWithin100m and rocksWithin250m count them. rocksOnLine counts rocks within 25 m of the line across a bay passage.",
            "ledgeM: metres to the nearest charted ledge area that covers and uncovers; 0 means the spot is on one; blank means 500 m or more. lineOnLedgePct is the share of the line across the passage that lies on one.",
            "weirM: metres to the nearest charted fish weir; blank means 5,000 m or more. obstructionM, wreckM, pileM: blank means 2,000 m or more.",
            "bottomNote, bottomNoteM: the nearest bottom note printed on the chart, when one is within 1,000 m.",
            "chartDepth: the chart's depth band at the spot, turned into feet. deepestChartDepthOnLine: the shallow edge of the deepest band the line touches. lineDriesOnChartPct: share of the line the chart draws as drying.",
            "soundingM, soundingFt: the nearest charted sounding within 300 m and its depth.",
            "chartAgreesWithDepthMap: whether the depth map's lowTideFt falls inside the chart's band, give or take a foot.",
        ],
        cautions=[
            "The charts stop at longitude 67.200 W. The Dennys River, Wilson Stream, Cathance Stream and two Hobart Stream stations are off them, so their chart columns are blank. Blank there does not mean clear.",
            "A chart shows what a survey found, not everything there. The upper bays were last drawn from older paper charts.",
            "The chart's depth bands are wide (0 to 6.6 ft, 6.6 to 16 ft) and its zero is its own. Use chartAgreesWithDepthMap to spot the places to check, not to settle a depth.",
            "Weirs marked ruins were ruins when charted in 2002. The stakes may be gone or may still foul a net.",
            "The weir at Broad Cove, Eastport, was charted from the 2010 survey with no note of ruins. That does not say it was fishing.",
            "Positions are the chart's. The turbine's is marked approximate.",
        ],
    )
    (OUT / "chart-features.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return doc


if __name__ == "__main__":
    spots = build_spots()
    doc = build_features(spots)
    print(len(spots), "spots")
    print(json.dumps(doc["counts"]))
    print(json.dumps(doc["atTheSpots"]))
    for s in doc["fishWeirs"]["sites"]:
        print(s["lat"], s["lon"], s["status"], s["charted"], s["source"], len(s["leaders"]), s["nearestBaySpot"], s["nearestBaySpotM"], s["inCobscookBay"])
