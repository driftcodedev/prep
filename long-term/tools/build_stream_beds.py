"""Build the stream bed tables from the elevation survey readings gathered in a browser on 2026-11-28.

Reads, from spot-data/raw/:
  stream_sections_raw.txt        a line across the stream at each of the 229 stations
  stream_profiles_raw.txt        the height along each stream, 300 m below its head of tide to 1,600 m above
  stream_profile_points_raw.txt  where those profile lines run
Writes, in spot-data/:
  stream-sections.csv   one row a station: the lowest point, the widths and the banks
  stream-profiles.csv   one row every 10 m along each stream
  stream-beds.json      how far the tide reaches, the first rises and ponds, the method and the cautions

How the readings were taken is in tools/net_spot_browser.js. Heights are turned into feet above the depth map's zero
(NAVD88 plus 3.029 m: average lower low water at Eastport), so they sit on the same footing as data/net-depth.

Run:  python3 long-term/tools/build_stream_beds.py
"""
import csv, json, math
from collections import OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
RAW = OUT / "raw"

FT = 3.28084
ZERO_M = 3.029            # NAVD88 above the depth map's zero, metres (Eastport 8410140)
HIGH_FT = 18.79           # average high water at Eastport
HIGHEST_FT = 22.76        # highest predicted tide at Eastport
WATER_FLAT_M = 6          # a lowest stretch this long, level to 5 cm, is read as water or level ground, not a bed seen dry
STEP_FT = 1.5             # a rise of this much within 20 m is listed as a step
POND_M = 100              # a stretch this long that stays level to 6 cm is listed as a pond or still water


def ft_above_zero(cm):
    return round((cm / 100 + ZERO_M) * FT, 1)


def stations():
    return list(csv.DictReader(open(OUT / "stream-stations.csv", encoding="utf-8")))


def build_sections():
    st = stations()
    raw = []
    for line in (RAW / "stream_sections_raw.txt").read_text().splitlines():
        if line.startswith("SEC "):
            raw += line[4:].split(";")
    assert len(raw) == len(st), (len(raw), len(st))
    rows = []
    for s, r in zip(st, raw):
        b, tried, sp, low, flat, smooth, off, w_hi, w3, bank_a, bank_b = r.split(",")
        low_cm, flat_m, w_hi, w3 = int(low), int(flat) / 10, int(w_hi), int(w3)
        low_ft = ft_above_zero(low_cm)
        water = flat_m >= WATER_FLAT_M
        rise = lambda v: "" if v == "x" else round((int(v) - low_cm) / 100 * FT, 1)
        rows.append(OrderedDict(
            stream=s["stream"], upstreamM=s["upstreamM"], fromHeadOfTideM=s["fromHeadOfTideM"], lat=s["lat"], lon=s["lon"], widthFt=s["widthFt"],
            lineBearingDeg=b, lowestFt=low_ft,
            lowestIs="water or level ground" if water else "the bed",
            bedSeen="no" if water else "yes",
            bedFtAboveLowTide=low_ft,
            levelStretchFt=round(flat_m * FT), lowestPointFromStationFt=round(int(off) / 10 * FT),
            widthAtHighWaterFt=round(abs(w_hi) / 10 * FT), highWaterWidthRunsOffTheLine="yes" if w_hi < 0 else "no",
            widthThreeFtUpFt=round(abs(w3) / 10 * FT), threeFtWidthRunsOffTheLine="yes" if w3 < 0 else "no",
            bankARiseFt=rise(bank_a), bankBRiseFt=rise(bank_b),
            readingEveryFt=round(int(sp) / 10 * FT, 1),
            survey="2010, about 3 m cells" if s["stream"].startswith("Little River") else "2021 to 2022, 1 m cells"))
    with open(OUT / "stream-sections.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    return rows


# Where each profile's zero sits against the head of tide in stream-stations.csv, metres.
PROFILE_ZERO = {"Hobart Stream": 500}
PROFILE_ZERO_NOTE = {"Hobart Stream": "Zero in the raw file is the lowest station, 500 m above the head of tide; distances here are from the head of tide.",
                     "Cathance Stream": "Distances are from where it meets the Dennys. The stream has no head of tide of its own in our tables."}


def dams():
    """Dams from the state's survey and from OpenStreetMap, as (name, lat, lon, source)."""
    out = []
    d = json.loads((OUT / "fish-and-fishing.json").read_text())
    for row in d["damsAndFishways"]["list"]:
        out.append((row["name"], float(row["lat"]), float(row["lon"]), "state survey"))
    d = json.loads((OUT / "places.json").read_text())
    for row in d["damsAndFishways_fromOpenStreetMap"]:
        if row.get("lat") and row.get("lon"):
            out.append((row["name"], float(row["lat"]), float(row["lon"]), "OpenStreetMap"))
    return out


def metres(a, b, c, d):
    return math.hypot((a - c) * 111132, (b - d) * 111320 * math.cos(math.radians(44.9)))


def build_profiles():
    pts = {}
    for line in (RAW / "stream_profile_points_raw.txt").read_text().splitlines():
        if line.startswith("#") or not line.strip():
            continue
        name, snap, s0, body = line.split("|")
        pts[name] = (int(snap), int(s0), [tuple(float(v) for v in p.split(",")) for p in body.split(";")])

    def where(name, s):
        """Lat and lon at distance s (raw file distances) along the profile line, between the 100 m points."""
        snap, s0, p = pts[name]
        t = (s - s0) / 100
        i = max(0, min(len(p) - 2, int(math.floor(t))))
        f = t - i
        return round(p[i][0] + (p[i + 1][0] - p[i][0]) * f, 5), round(p[i][1] + (p[i + 1][1] - p[i][1]) * f, 5)

    known = dams()
    rows, summary = [], OrderedDict()
    for line in (RAW / "stream_profiles_raw.txt").read_text().splitlines():
        if line.startswith("#") or not line.strip():
            continue
        name, s0, n, body = line.split("|")
        s0, z = int(s0), [int(v) for v in body.split(",")]
        shift = PROFILE_ZERO.get(name, 0)
        S = [s0 + 10 * i for i in range(len(z))]
        # the water can't be lower upstream than downstream: a higher reading with lower ones above it missed the channel
        zc = z[:]
        for i in range(len(zc) - 2, -1, -1):
            zc[i] = min(zc[i], zc[i + 1])
        for s, raw_cm, cm in zip(S, z, zc):
            la, lo = where(name, s)
            rows.append(OrderedDict(stream=name, fromHeadOfTideM=s + shift, lat=la, lon=lo, heightFt=ft_above_zero(cm), readingFt=ft_above_zero(raw_cm)))

        def first(level_ft):
            """Where the profile first stands above a tide height; None if it starts above it or never gets there."""
            if ft_above_zero(zc[0]) >= level_ft:
                return None
            for s, cm in zip(S, zc):
                if ft_above_zero(cm) >= level_ft:
                    return s + shift
            return None

        steps, i = [], 0
        while i < len(zc) - 2:
            if (zc[i + 2] - zc[i]) / 100 * FT >= STEP_FT:
                j = i + 2
                while j < len(zc) - 1 and zc[j + 1] - zc[j] >= 15:
                    j += 1
                la, lo = where(name, (S[i] + S[j]) / 2)
                near = min(known, key=lambda d: metres(la, lo, d[1], d[2])) if known else None
                step = OrderedDict(fromM=S[i] + shift, toM=S[j] + shift, fromFt=ft_above_zero(zc[i]), toFt=ft_above_zero(zc[j]),
                                   riseFt=round(ft_above_zero(zc[j]) - ft_above_zero(zc[i]), 1),
                                   coveredAtAverageHighWater="yes" if ft_above_zero(zc[j]) <= HIGH_FT else "no", lat=la, lon=lo)
                if near and metres(la, lo, near[1], near[2]) <= 150:
                    step["nearestKnownDam"] = f"{near[0]} ({near[3]}), {round(metres(la, lo, near[1], near[2]))} m away"
                steps.append(step)
                i = j
            else:
                i += 1
        ponds, i = [], 0
        while i < len(zc):
            j = i
            while j + 1 < len(zc) and abs(zc[j + 1] - zc[i]) <= 6:
                j += 1
            if (j - i) * 10 >= POND_M:
                ponds.append(OrderedDict(fromM=S[i] + shift, toM=S[j] + shift, heightFt=ft_above_zero(zc[i])))
            i = j + 1
        above = [st for st in steps if st["coveredAtAverageHighWater"] == "no"]
        info = OrderedDict(
            readFromM=S[0] + shift, readToM=S[-1] + shift,
            heightAtHeadOfTideFt=ft_above_zero(zc[S.index(-shift)]) if -shift in S and name != "Cathance Stream" else None,
            heightAtLowestReadingFt=ft_above_zero(zc[0]), heightAtTopReadingFt=ft_above_zero(zc[-1]),
            averageHighWaterReachesM=first(HIGH_FT), highestPredictedTideReachesM=first(HIGHEST_FT),
            firstStepTheTideDoesNotCover=above[0] if above else None, steps=steps, levelStretches=ponds,
            lineSnapM=pts[name][0], survey="2010, about 3 m cells" if name.startswith("Little River") else "2021 to 2022, 1 m cells")
        if name in PROFILE_ZERO_NOTE:
            info["note"] = PROFILE_ZERO_NOTE[name]
        summary[name] = info
    with open(OUT / "stream-profiles.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    return rows, summary


def build():
    sections = build_sections()
    profile_rows, profiles = build_profiles()
    water = [r for r in sections if r["bedSeen"] == "no"]
    doc = OrderedDict(
        what="The shape of each stream from the USGS elevation survey: a line across it at every station (stream-sections.csv), and the height along it from below the head of tide to 1,600 m above (stream-profiles.csv).",
        checked="2026-11-28",
        source=OrderedDict(
            survey="USGS 3D Elevation Program, read through its public elevation service (https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer).",
            flights="Every stream but one is on the Maine Midcoast survey, flown between May 9, 2021 and May 11, 2022, with 1 m cells. Little River (Boyden Stream) is on a 2010 survey (Oct 24 to Dec 1) with cells of about 3 m.",
            streamLines="The lines followed for the profiles are the USGS National Hydrography Dataset flowlines carrying each stream's name (https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6). NHD calls Burnt Cove Stream 'Burnt Cove Brook' and Little River (Boyden Stream) 'Little River'.",
        ),
        zero="Heights are feet above the depth map's zero: average lower low water at Eastport, which is 3.029 m below NAVD88. On that footing average high water at Eastport is 18.8 ft and the highest predicted tide 22.8 ft.",
        howToReadIt=[
            "The survey sees the top of the water, not the bed under it. Where the lowest stretch of a line is level for 6 m or more, we call it water or level ground and the bed is at or below that height (bedSeen: no).",
            "Where the lowest point is narrower than that, we call it the bed (bedSeen: yes). A trickle a metre or two wide would still read as bed.",
            "lineBearingDeg is the compass direction of the line across the stream. Positive offsets and bank A are on that side.",
            "widthAtHighWaterFt is the stretch of the line below Eastport's average high water (18.8 ft). widthThreeFtUpFt is the stretch less than 3 ft above the lowest point: what the net has to close when 3 ft of water stands over it.",
            "bankARiseFt and bankBRiseFt are how far the highest ground within 15 m (49 ft) beyond each end of the three-foot stretch stands above the lowest point.",
            "In the profiles, heightFt is the reading with misses taken out: a reading higher than one upstream of it was off the channel, so it takes the upstream height. readingFt is the reading as it came.",
        ],
        counts=OrderedDict(stations=len(sections), lowestIsWaterOrLevelGround=len(water), bedSeen=len(sections) - len(water), profileReadings=len(profile_rows)),
        streams=profiles,
        cautions=[
            "These are our readings of a survey, not measurements made for the purpose. Nobody has checked them on the ground.",
            "The tide was at a different height for each flight. Water stood at 0.8 ft above zero on the lower Dennys and Pennamaquan, about 2 ft on Hardscrabble River, 5.7 ft on the Orange River, and about 8 ft on Wilson Stream, Burnt Cove Stream and Crane Mill Brook. Where it stood high, 'bed at or below' says little.",
            "On Little River every station read about 19 ft, level for a long way. Either that survey caught high tide or the reach is ponded. We can't tell which.",
            "The river adds its own water. A height here is the surface on the day of the flight, at that day's flow.",
            "A step can be a ledge, a dam, a culvert or a road bank. The survey doesn't say which. Where a known dam is within 150 m it is named.",
            "The profile lines are from a map older than the survey and can sit beside the channel. Each reading takes the lowest of 11 points across 30 m to allow for that. A reading that still misses shows up as a spike in readingFt.",
            "averageHighWaterReachesM and highestPredictedTideReachesM use Eastport's tide heights. Up the bay average high water is within about half a foot of that (water-and-tide.json).",
            "Heads of tide in stream-stations.csv are where OpenStreetMap's coastline stops. The profiles show the tide runs past several of them.",
        ],
    )
    (OUT / "stream-beds.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return sections, profiles


if __name__ == "__main__":
    sections, profiles = build()
    print(len(sections), "stations;", sum(1 for r in sections if r["bedSeen"] == "yes"), "with the bed seen")
    for name, p in profiles.items():
        print(name, "| head", p["heightAtHeadOfTideFt"], "| high water reaches", p["averageHighWaterReachesM"], "| highest tide", p["highestPredictedTideReachesM"])
        for st in p["steps"]:
            print("   ", st["fromM"], st["toM"], st["fromFt"], "->", st["toFt"], st["coveredAtAverageHighWater"], st["lat"], st["lon"], st.get("nearestKnownDam", ""))
        print("    level:", [(q["fromM"], q["toM"], q["heightFt"]) for q in p["levelStretches"]])
