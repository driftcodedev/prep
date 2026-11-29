"""Build spot-data/spot-depth-source.csv and depth-source.json: where the depth map's depth at each net spot came from.

NOAA's BlueTopo files, which the depth map is built from, say for every cell which survey its depth came from and
how sure NOAA is of it. raw/depth_source_raw.txt holds those readings for our spots, taken in a browser
(the method is in tools/net_spot_browser_survey.js). This script only tidies them.

Run:  python3 long-term/tools/build_depth_source.py      (after build_bay_lines.py)
"""
import csv, json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"
M_FT = 3.28084
CLASS_WORDS = {"M": "multibeam sonar", "L": "airborne laser", "S": "old lead-line sounding", "I": "filled in between old soundings",
               "G": "filled in, no survey", "C": "read off a chart", "E": "Army Corps channel survey"}
MEASURED, PARTLY = 80, 20            # percent of the line between the banks that is sonar or laser


def raw(tag):
    return [l[len(tag) + 1:] for l in (RAW / "depth_source_raw.txt").read_text(encoding="utf-8").splitlines() if l.startswith(tag + " ")]


def unc_ft(dm):
    """NOAA's uncertainty, tenths of a metre -> feet. 254 is the cap."""
    if dm in ("x", ""):
        return ""
    return "83 or more" if int(dm) >= 254 else round(int(dm) / 10 * M_FT, 1)


def build():
    ct = []
    for l in raw("CT"):
        n, cid, inst, d0, d1, cov, vf, vv, hf, cells, in_map = l.split("|")
        ct.append(dict(number=int(n), contributor=cid, institution=inst, surveyStart=d0, surveyEnd=d1, sounded=cov == "1",
                       cellsOnOurGrid=int(cells), cellsTheDepthMapUses=int(in_map)))
    letters = raw("CLASS")[0]
    assert len(ct) == 65 == len(letters) and sum(c["cellsTheDepthMapUses"] for c in ct) == 2178449
    for c, k in zip(ct, letters):
        c["kind"] = CLASS_WORDS[k]
    bay_src = [e.split(",") for e in raw("SRCBAY")[0].split(";")]
    st_src = [e.split(",") for e in raw("SRCST")[0].split(";")]
    assert len(bay_src) == 123 and sum(int(v) for e in bay_src for v in e if v.isdigit()) == 36282
    assert len(st_src) == 229 and sum(int(e[1]) + int(e[2]) for e in st_src if e[0] != "x") == 25878
    bay = list(csv.DictReader(open(OUT / "bay-narrows.csv", encoding="utf-8")))
    st = list(csv.DictReader(open(OUT / "stream-stations.csv", encoding="utf-8")))
    lines = {r["id"]: r for r in csv.DictReader(open(OUT / "bay-lines.csv", encoding="utf-8"))}

    def year(c):
        return "" if c["contributor"] == "NBS Generalization" else c["surveyStart"][:4]

    rows = []
    for b, e in zip(bay, bay_src):
        c = ct[int(e[1])]
        m, l, s, i, g, none = (int(v) for v in e[3:9])
        measured = m + l
        rows.append(dict(kind="bay", spot=b["id"], upstreamM="", lat=b["lat"], lon=b["lon"],
                         depthFrom=CLASS_WORDS[e[0]], contributor=c["contributor"], surveyYear=year(c), noaaUncertaintyFt=unc_ft(e[2]),
                         lineSonarPct=m, lineLaserPct=l, lineOldSoundingPct=s, lineFilledBetweenSoundingsPct=i, lineFilledNoSurveyPct=g, lineNoDepthPct=none,
                         lineUncertaintyLowestFt=unc_ft(e[9]), lineUncertaintyMiddleFt=unc_ft(e[10]),
                         depthIs="measured" if measured >= MEASURED else "partly measured" if measured >= PARTLY else "filled in",
                         surveySays=lines[b["id"]]["surveySays"], depthMapAgainstSurvey=lines[b["id"]]["depthMapAgainstSurvey"]))
    for s, e in zip(st, st_src):
        base = dict(kind="stream", spot=s["stream"], upstreamM=s["upstreamM"], lat=s["lat"], lon=s["lon"])
        blank = dict(lineSonarPct="", lineLaserPct="", lineOldSoundingPct="", lineFilledBetweenSoundingsPct="", lineFilledNoSurveyPct="", lineNoDepthPct="",
                     lineUncertaintyLowestFt="", lineUncertaintyMiddleFt="", surveySays="", depthMapAgainstSurvey="")
        if e[0] == "x":
            rows.append(dict(**base, depthFrom="off the depth map", contributor="", surveyYear="", noaaUncertaintyFt="", **blank, depthIs=""))
        else:
            c = ct[int(e[1])]
            rows.append(dict(**base, depthFrom=CLASS_WORDS[e[0]], contributor=c["contributor"], surveyYear=year(c), noaaUncertaintyFt=unc_ft(e[2]), **blank,
                             depthIs="measured" if e[0] in "ML" else "old sounding" if e[0] == "S" else "filled in"))
    cols = list(rows[0])
    with open(OUT / "spot-depth-source.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)

    tot = json.loads(raw("TOT")[0])
    bands = {"dries": "dries at low tide", "0to3": "0 to 3 ft deep at low tide", "3to10": "3 to 10 ft deep at low tide", "over10": "over 10 ft deep at low tide"}
    by_band = []
    for k, name in bands.items():
        n = sum(tot[k].values())
        by_band.append(dict(band=name, cells=n, **{CLASS_WORDS[c].replace(",", "") + "Pct": round(100 * tot[k][c] / n, 1) for c in "MLSIG"}))
    allc = Counter()
    for k in tot:
        allc.update(tot[k])
    n_all = sum(allc.values())
    unc = dict(p.split(":") for p in raw("UNCDM")[0].split())
    brows = [r for r in rows if r["kind"] == "bay"]
    passes = [r for r in brows if r["depthMapAgainstSurvey"] in ("agree", "depth map shows less water")]
    fails = [r for r in brows if r not in passes]
    doc = {
        "what": "Where the depth map's depths came from, by NOAA's own record. Read it with spot-depth-source.csv.",
        "checked": "2026-11-28",
        "source": "NOAA Office of Coast Survey, BlueTopo (National Bathymetric Source): the ten files the depth map was built from. Each has a height band, an uncertainty band and a contributor band, with a table naming each contributor.",
        "kinds": {
            "multibeam sonar": "NOAA's 2010 surveys H12257, H12258 and H12259 by launch. The best depths in the bay. NOAA's uncertainty: 0.5 m plus 1% of depth.",
            "airborne laser": "Flown October 8 to 23, 2022, by NOAA's National Geodetic Survey, Remote Sensing Division. It measures dry ground and the bottom through clear shallow water. NOAA's uncertainty: 1 m plus 2% of depth.",
            "old lead-line sounding": "Single soundings from the surveys of 1866 to 1890 (and one of 1968). NOAA's uncertainty: 2 m plus 5% of depth, and 500 m sideways.",
            "filled in between old soundings": "NOAA's own filling-in between those old soundings (contributors ending .interpolated).",
            "filled in, no survey": "Contributor 'NBS Generalization'. No survey lies under these cells. NOAA's uncertainty for them runs from 2.5 m to over 25 m.",
        },
        "theDepthMapByKind": {CLASS_WORDS[c]: dict(cells=allc[c], pct=round(100 * allc[c] / n_all, 1)) for c in "MLSIG"},
        "byDepthBand": by_band,
        "noaaUncertaintyByKind_m": {CLASS_WORDS[k]: dict(zip(("tenthOfCells", "middle", "nineTenthsOfCells"), [("25.4 or more" if int(x) >= 254 else int(x) / 10) for x in v.split("/")])) for k, v in unc.items()},
        "contributors": [c for c in ct if c["cellsOnOurGrid"]],
        "noaaSurveyList": {
            "source": "NOAA NCEI, NOS Hydrographic Surveys map service (nos_hydro_dynamic), surveys whose outline touches the bay, read 2026-11-28.",
            "withFullData2010": ["H12257 Falls Island, Dennys Bay and Whiting Bay", "H12258 Cobscook Bay", "H12259 Eastern Cobscook Bay and Friar Roads", "H12270 Passamaquoddy Bay"],
            "olderWithSoundings": ["H00848 (1861)", "H00895 Swash Channel (1866)", "H01692 and H01693 Quoddy Head (1886, 1887)", "H01793 Eastport (1887)", "H01798 Broad Bay (1887)",
                                   "H01838 Leightons Point (1888)", "H01839 Dram Island to Dennysville (1888)", "H01840 Red Island (1888)", "H02027 Cobscook Bay entrance (1890)",
                                   "H09037 Deep Cove and Eastport Harbor (1968)", "F00446 Estes Head terminal (1998)"],
            "withNoDigitalData": ["H00847", "H04027", "H04031"],
        },
        "method": [
            "Each BlueTopo file was read whole in a browser and its three bands laid onto the depth map's own grid, taking the 4 m cell nearest each grid cell's centre.",
            "Check: 2,178,449 of the depth map's 2,181,837 cells got a BlueTopo cell, and the depth read this way differs from the depth map's by 0.27 ft on average.",
            "For a bay spot: the kind at the spot's own cell (depthFrom), and the share of each kind along the line between the mapped banks, a sample every 3 m.",
            f"depthIs (bay): measured when sonar and laser together make {MEASURED}% or more of that line, partly measured from {PARTLY}% up, filled in below that.",
            "For a stream station: the nearest depth cell within 20 m.",
            "noaaUncertaintyFt is NOAA's own figure for the cell, turned into feet. 83 or more means the file's figure was 25.4 m or over.",
        ],
        "counts": {
            "baySpots": Counter(r["depthIs"] for r in brows),
            "baySpotsThatPassTheSurveyCheck": Counter(r["depthIs"] for r in passes),
            "baySpotsThatFailTheSurveyCheck": Counter(r["depthIs"] for r in fails),
            "streamStations": Counter(r["depthIs"] or "off the depth map" for r in rows if r["kind"] == "stream"),
        },
        "cautions": [
            "A laser depth is a real measurement, but NOAA rates it to about 1 m (3.3 ft). A spot the depth map calls 5 ft deep at low tide could be 2 ft or 8 ft.",
            "The laser was flown in October 2022. Mud and sand move.",
            "Filled-in cells are not measurements at all. The elevation survey showed how wrong they can be: all 22 bay spots it found to be ground or land are on filled-in cells.",
            "Most stream stations on the depth map sit on filled-in cells. Their depth-map bed heights should not be used; stream-sections.csv has the elevation survey's.",
        ],
    }
    (OUT / "depth-source.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return rows, doc


if __name__ == "__main__":
    rows, doc = build()
    print(len(rows), "rows")
    print(json.dumps(doc["theDepthMapByKind"]))
    print(json.dumps(doc["counts"]))
    for b in doc["byDepthBand"]:
        print(b)
