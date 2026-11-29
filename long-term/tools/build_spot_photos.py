"""Build spot-data/spot-photos.csv: the air photos saved for the shortlist, and what each one shows.

The photos are Maine's 2009 coastal air photos (0.5 m cells, flown in late summer 2009 for the state's eelgrass survey),
cut from the state's image service in a browser on 2026-11-28 and saved in spot-data/photos/. Each is 480 by 353 pixels,
north up, with the line across the spot drawn in yellow (the ring at each end marks the water's edge or bank the tables use)
and a 50 m bar. The notes are our reading of the photo, by eye. They are not from any source.

Run:  python3 long-term/tools/build_spot_photos.py
"""
import csv, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "netting" / "spot-data"
SERVICE = "https://gis.maine.gov/image/rest/services/Coastal/orthoCoastalDownEastCoast2009/ImageServer"

# spot: (what the photo shows, a short flag or "")
NOTES = {
    "S001": ("A notch in ledge on high ground of ledge and marsh grass, beside a wooded knob. Almost no water shows near it.", "looks dry in the photo"),
    "S002": ("A notch in a low ridge of ledge and weed. What looks like bare mud flat lies west of it, and water east.", "looks dry in the photo"),
    "S004": ("A notch across a weed-covered ledge that sits in the middle of a channel between two wooded shores. Water passes on both sides of the ledge.", "water passes both sides"),
    "S005": ("A notch near the outer end of a reef of weed-covered ledge that runs out from the shore. Open water on both sides, and rippled, broken water to the north-east.", "water passes both sides"),
    "S008": ("White, broken water pouring through a gap between a wooded point and a small island. The current model gives 0.2 knots here; the photo shows far more.", "white water"),
    "S009": ("A creek through marsh and mown fields. A paved road runs about 40 m away and a building stands at the top of the photo.", "road and building beside it"),
    "S011": ("A gap between two weed-covered ledges in a shallow cove, with flats all round.", ""),
    "S012": ("A dark drainage channel through bare mud flat. One clump of trees to the east. Nothing built in view.", "bare flats in the photo"),
    "S013": ("A narrow creek winding through marsh and flat, widening to the south-east. A few trees to the south.", ""),
    "S014": ("A gap among weedy ledges off a wooded point. Shallow water with weed on the bottom.", ""),
    "S015": ("A channel between two weed-covered ridges of ledge on a flat. A gravel shore with a light patch on it lies to the west.", ""),
    "S016": ("A shallow gap at the edge of a weedy flat, beside a round weed-covered mound. Open water to the west.", ""),
    "S017": ("A gap between a spit of weedy ledge and a shoal of sand or mud. Pale shallow water; the bottom shows through.", "bottom shows through"),
    "S018": ("One of several gaps in a chain of weed-covered ledges. Water passes through the other gaps too.", "water passes both sides"),
    "S019": ("A creek with trees on both banks and marsh on the north-east side. The water is brown and looks shallow.", "trees on both banks"),
    "S024": ("A curving channel across a wide flat of mud and ledge, near a wooded shore. The flat looks dry in the photo.", "bare flats in the photo"),
    "S025": ("A thin creek winding across a bare mud flat. No banks to speak of.", "bare flats in the photo"),
    "S027": ("A gap between a ledgy shore and weed-covered islets. Shallow water. A light-coloured object sits on the west shore.", ""),
    "S029": ("A pinch in a dark channel between a flat and a knob of ledge. The channel widens on both sides of the line.", "a clear pinch"),
    "S030": ("The line lies in open muddy-green water between a ledge shore and a wooded shore. A roof shows at the edge of the photo, about 100 m east.", "more water in the photo than the line"),
    "S031": ("The edge of a wide channel of brown water under a wooded bank. The water in the photo is wider than the line.", "more water in the photo than the line"),
    "S032": ("A gap between a gravel point and a wooded ledge island. Flats to the west, deeper water to the east. A track and a small light object on the point.", "a track on the north point"),
    "S034": ("A clean, narrow passage of dark water between a wooded point with a gravel shore and a wooded shore. Trees on both sides.", "a clear pinch"),
    "S036": ("The line lies in open water between two wooded shores about 150 m apart. The flats that make the narrow place are under water in the photo.", "more water in the photo than the line"),
    "S037": ("The line lies in open water off a wooded point. Weed or flat shows under shallow water to the east.", "more water in the photo than the line"),
    "S038": ("A narrow gut of dark water between a ledge shore and a small wooded island. A weed-covered ledge sits just east of the line.", "a clear pinch"),
    "S039": ("The line crosses brown, muddy water with no banks in view. Streaks of weed to the west.", "no banks in view"),
    "S043": ("Water between two weed-covered ledges on an open flat. Both ends of the line sit on ledge. Nothing built in view.", ""),
    "S044": ("A channel of dark water between two wide flats of mud and weed. No trees near the line but one clump to the west.", ""),
    "S045": ("Between a weedy ledge shore and a ledge with a sand flat behind it. Greenish water.", ""),
    "S046": ("Brown muddy water or flat, cut by small drainage rills. The edge of a marsh to the north.", "no banks in view"),
    "S047": ("A dark pool between the gravel shore of a wooded knob and a flat of weed and mud.", ""),
    "S048": ("From a point of ledge to a weed-covered ledge island. Dark weed in the water beside the line.", ""),
    "S049": ("Between two wooded points with a fringe of weed. The water is dark, so it looks deep.", "wooded both sides"),
    "S050": ("From a wooded shore out to a weedy ledge under water. Long streaks in the water run past the line.", ""),
    "S051": ("A muddy channel between two points, one wooded and one of trees and marsh. Brown water, mud flats on both sides.", ""),
    "S054": ("Between two wooded, rocky points. Dark water. Ledges at the south end.", "wooded both sides"),
    "S058": ("Between two shores with wide fringes of weed. The bottom shows through, with dark weed patches across the whole passage.", "bottom shows through"),
    "S061": ("From a bar of gravel or sand to a ledge shore. Clear water with a fringe of weed. No trees on the bar side.", ""),
    "S062": ("Between two wooded points with a fringe of weed. Dark water.", "wooded both sides"),
    "S065": ("The line crosses open water between a weedy shoal and a flat. Both ends are under water in the photo.", "more water in the photo than the line"),
    "S068": ("From a beach of sand or mud under woods to a steep wooded shore in shadow.", ""),
    "S069": ("From a gravel point to a wooded ledge shore. Dark water.", ""),
    "S071": ("From a small bare rocky island to a wooded point.", ""),
    "S074": ("From a wooded shore with flats to a small weedy island. Pale sand or mud shows through shallow water, with weed along the line.", "bottom shows through"),
    "S075": ("From a point of pale ledge to a steep wooded shore. Broken water shows just south-west of the line.", "broken water nearby"),
    "S076": ("Between two wooded shores with fringes of gravel and weed. Clear green water. A small float shows in the water south of the line.", "a float in the water"),
    "S077": ("From a wooded rocky point across dark water to a weedy flat.", ""),
    "S082": ("Between weed-covered ledges in dark water. More ledges and weed patches lie round about.", ""),
    "S091": ("From a ledge and flat to a spit. Pale green shallow water on the west side.", ""),
    "S095": ("From a spit of ledge off a wooded island to a small wooded point. Wide, dark water.", ""),
    "S101": ("From a marshy shore to a flat with weed on it. Pale shallow water.", ""),
    "S102": ("Between two ledge shores. Dark water with streaks of weed.", ""),
    "S110": ("From a point of pale ledge to a wooded point. Wide open water.", ""),
    "S113": ("Between weedy shoals in open water. Both ends of the line sit on weed that is awash.", "open water all round"),
    "B004": ("A gap between two small weed-covered rocks standing in open water. Water passes all round them.", "open water all round"),
    "B024": ("A straight arm of dark water between two wooded shores, the same width all the way.", "wooded both sides"),
    "B030": ("From a weedy point to a shore with several buildings. The nearest stand within about 80 m of the east end.", "buildings at the bank"),
    "B032": ("From a wooded shore to a small island of trees and ledge.", ""),
    "B034": ("Between a wooded point and a gravel spit under woods. Dark water.", ""),
    "B043": ("From a wooded shore with a fringe of weed to a small wooded ledge island. Dark water. A track shows at the edge of the photo.", ""),
    "B047": ("From a point with a building about 60 m back from the line's end to a wooded shore with a track along it.", "building at the bank"),
    "B062": ("From the point of a wooded island across wide open water to another point.", ""),
    "B068": ("Across the mouth of a cove. Both ends of the line are on the same wooded shore.", "a cove mouth"),
    "B075": ("Across a cove in front of a gravel beach. Buildings stand in the trees behind the beach and a road runs beyond them. Many small pale specks on the water.", "buildings at the bank"),
    "B077": ("From the tip of a wooded point to a wooded shore. Muddy green water.", "wooded both sides"),
    "B084": ("Between a wooded shore and a wooded point. Dark, open water.", "wooded both sides"),
    "B085": ("From a wooded point to a shore with flats. A weed-covered ledge sits beside the line. Pale shallow water.", ""),
    "B094": ("From a ledgy point across a channel to a shore with cleared ground and what looks like a causeway or road.", "built ground at the north end"),
    "B111": ("From a small ledge to a wooded point with a gravel beach. Deep, dark water.", ""),
    "B112": ("Between a ledgy point and a wooded shore. Green water.", ""),
    "B123": ("Across a muddy channel between two shores of marsh and flat. Brown water and wide flats.", ""),
    "dennys-river-3100": ("The river at its head of tide. A road runs along the west bank about 40 m off, with two buildings beside it and one more on the east bank.", "road and buildings beside it"),
    "pennamaquan-river-8250": ("A creek through open marsh and mud, mostly drained in the photo. A road curves past about 80 m to the north. Woods on the south bank.", "road in view"),
    "pennamaquan-river-8550": ("In the village: a road junction, a bridge, several buildings and parked cars within about 100 m.", "road and buildings beside it"),
    "wilson-stream-750": ("A rocky stream bed with trees on both sides. A road runs about 50 m to the west and crosses just upstream.", "road beside it"),
    "orange-river-10900": ("A wide bed of rock and boulders with little water in it. A building and a round tank stand about 70 m to the south.", "building beside it"),
    "east-stream-1850": ("A rocky stream bed beside a paved road about 40 m to the south, with buildings across the road.", "road and buildings beside it"),
}
STREAMS = {"dennys-river-3100": ("Dennys River", "3100"), "pennamaquan-river-8250": ("Pennamaquan River", "8250"), "pennamaquan-river-8550": ("Pennamaquan River", "8550"),
           "wilson-stream-750": ("Wilson Stream", "750"), "orange-river-10900": ("Orange River", "10900"), "east-stream-1850": ("East Stream", "1850")}


def utm19(lat, lon):
    """NAD83 UTM zone 19N, the image service's own grid."""
    a, f, k0, l0 = 6378137.0, 1 / 298.257222101, 0.9996, math.radians(-69)
    n = f / (2 - f)
    A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240]
    ph, la = math.radians(lat), math.radians(lon) - l0
    c = 2 * math.sqrt(n) / (1 + n)
    t = math.sinh(math.atanh(math.sin(ph)) - c * math.atanh(c * math.sin(ph)))
    xi, eta = math.atan2(t, math.cos(la)), math.atanh(math.sin(la) / math.sqrt(1 + t * t))
    E = eta + sum(al[j] * math.cos(2 * (j + 1) * xi) * math.sinh(2 * (j + 1) * eta) for j in range(3))
    N = xi + sum(al[j] * math.sin(2 * (j + 1) * xi) * math.cosh(2 * (j + 1) * eta) for j in range(3))
    return 500000 + k0 * A * E, k0 * A * N


def photo_url(lat, lon, span_m=240, width=480, height=353):
    """The state's air photo of a box `span_m` wide centred on a point: a link any spot's popup can use."""
    e, n = utm19(float(lat), float(lon))
    h = span_m * height / width
    box = ",".join(f"{v:.1f}" for v in (e - span_m / 2, n - h / 2, e + span_m / 2, n + h / 2))
    return f"{SERVICE}/exportImage?bbox={box}&bboxSR=26919&imageSR=26919&size={width},{height}&format=jpg&bandIds=0,1,2&f=image"


def build():
    read = lambda n: list(csv.DictReader(open(OUT / n, encoding="utf-8")))
    pos = {r["id"]: r for r in read("survey-narrows.csv")}
    pos.update({r["id"]: r for r in read("bay-narrows.csv")})
    st = {(r["stream"], r["upstreamM"]): r for r in read("stream-stations.csv")}
    rows = []
    for key, (text, flag) in NOTES.items():
        assert (OUT / "photos" / f"{key}.jpg").exists(), key
        if key in STREAMS:
            r = st[STREAMS[key]]
            kind, spot, up = "stream", STREAMS[key][0], STREAMS[key][1]
        else:
            r = pos[key]
            kind, spot, up = ("new narrow place" if key[0] == "S" else "bay"), key, ""
        rows.append(dict(kind=kind, spot=spot, upstreamM=up, lat=r["lat"], lon=r["lon"], photo=f"photos/{key}.jpg", photoTaken="late summer 2009",
                         whatThePhotoShows=text, flag=flag, sameViewFromTheState=photo_url(r["lat"], r["lon"])))
    assert len(rows) == len(list((OUT / "photos").glob("*.jpg"))) == 78
    with open(OUT / "spot-photos.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    return rows


if __name__ == "__main__":
    rows = build()
    print("spot-photos.csv:", len(rows))
    e, n = utm19(44.83738, -67.14876)
    print("check: S001 at", round(e, 1), round(n, 1), "(the browser gave 646318.3, 4966552.6)")
