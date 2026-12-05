"""Gathering research: copy what the netting research already found that bears on gathering by hand.

Run from long-term/:  python3 tools/build_gathering_data.py

Writes the data files in data/gathering/ (not README.md, which is kept by hand). Nothing there is
loaded by the site. Everything is copied from data/netting/, with the file and key it came from.
The one thing worked out here is `shoreBand` in bottom-at-net-spots.csv: the band of the nearest
point in data/netting/shore-depth/grid.csv.

Brett asked for this folder on Dec 5, 2026, for the three foods worth gathering on foot (clams and
mussels, periwinkles, green sea urchins) on ground that dries or is under 3 ft of water at low tide.
"""
import csv
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
NET = os.path.join(HERE, "..", "data", "netting")
SPOT = os.path.join(NET, "spot-data")
SHORE = os.path.join(NET, "shore-depth")
OUT = os.path.join(HERE, "..", "data", "gathering")
COPIED = "2026-12-05"


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def rows(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write_json(name, data):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")


def main():
    os.makedirs(OUT, exist_ok=True)
    places = load(os.path.join(SPOT, "places.json"))
    water = load(os.path.join(SPOT, "water-and-tide.json"))
    timing = load(os.path.join(SPOT, "timing-and-conditions.json"))
    fish = load(os.path.join(SPOT, "fish-and-fishing.json"))
    shore = load(os.path.join(SHORE, "shore-depth.json"))

    # ---------- tides ----------
    tide = water["tide"]
    write_json("tides.json", {
        "what": "The tide on Cobscook Bay, for timing a trip to the flats: NOAA's stations inside the bay, the lowest tides, and how much of the bay's bed is bare at each tide height. Copied from the netting research; not used by the site.",
        "copied": COPIED,
        "from": ["data/netting/spot-data/water-and-tide.json (tide)", "data/netting/spot-data/places.json (lowestTides)", "data/netting/shore-depth/shore-depth.json (datum, bareGroundByTide)"],
        "datum": shore["datum"],
        "stations": tide["stations"],
        "stationsSource": tide["stationsSource"],
        "stationsNote": tide["stationsNote"],
        "zeroNote": tide["zeroNote"],
        "lowestTides": places["lowestTides"],
        "bareGroundByTide": shore["bareGroundByTide"],
        "whatItMeans_ourReading": [
            "Low water comes later up the bay: 14 minutes after Eastport on the Pennamaquan, 34 at Coffins Point, 73 at Birch Islands and 77 at Gravelly Point in Whiting Bay.",
            "An average low tide stands 0.7 to 1.0 ft above the depth data's zero at Coffins Point, Birch Islands and Gravelly Point, so in the inner bays the lowest foot of drying ground stays wet on an average low.",
            "The biggest spring lows drop about 3.5 ft below an average low. Ground under 0 to 3 ft of water at an average low shows then.",
        ],
        "notCopied": "data/netting/spot-data/tide-dark-2027.csv lists high and low tides in the dark from April 20 to June 30, 2027 only. Gathering needs low tides in daylight, all year: not collected yet.",
        "cautions": [
            "The inner stations' records are short: three months in 1985 at Garnet Point and Coffins Point, six months in 2010 at Gravelly Point.",
            "bareGroundByTide is geometry only. It says how much ground is bare when the tide is at each height, not when the tide is there.",
        ],
    })

    # ---------- weather and water ----------
    write_json("weather-and-water.json", {
        "what": "Wind, low visibility, bay water temperature and measured currents, for when it is safe to be on the flats or in the water. Copied from the netting research; not used by the site.",
        "copied": COPIED,
        "from": ["data/netting/spot-data/timing-and-conditions.json (windAtEastport, measuredCurrents)", "data/netting/spot-data/places.json (lowVisibilityAtEastport, bayWaterTemperatureF)"],
        "windAtEastport": timing["windAtEastport"],
        "lowVisibilityAtEastport": places["lowVisibilityAtEastport"],
        "bayWaterTemperatureF": places["bayWaterTemperatureF"],
        "measuredCurrents": timing["measuredCurrents"],
        "cautions": [
            "Wind and visibility are from Eastport's airport, 2001 to 2010, not from the water.",
            "The bay water temperatures cover April to June only. The Fishing sources give Eastport's normals for every month (37 F in February to 52 F in September).",
            "NOAA has no current station inside the inner bays, and the map's current model reads low: NOAA's strongest peaks are 1.4 to 2.3 times the model's.",
        ],
    })

    # ---------- who harvests what, and where the state mapped shellfish ----------
    others = places["othersOnTheWater"]
    areas = fish["shellfishAreas2010"]
    layer = next(s for s in fish["sources"] if "MolluscanShellfish" in s.get("url", ""))
    write_json("harvest-and-people.json", {
        "what": "Who works the flats and the shallows today, what the towns land, and where the state mapped shellfish in 2010. Copied from the netting research; not used by the site.",
        "copied": COPIED,
        "from": ["data/netting/spot-data/places.json (othersOnTheWater)", "data/netting/spot-data/fish-and-fishing.json (shellfishAreas2010)"],
        "softClamLandingsByTown": others["softClams"],
        "urchins": others["urchins"],
        "scallops": others["scallops"],
        "marineWorms": others["marineWorms"],
        "bySeason_ourReading": others["bySeason_ourReading"],
        "notCovered": others["notCovered"],
        "sources": others["sources"],
        "shellfishAreas2010": {
            "note": areas["note"],
            "acresByTown": areas["acresByTown"],
            "cautions": areas["cautions"] + ["The clam areas are drawn broadly, around whole coves. Being inside one does not mean the spot dries out.", "Only the acres by town are kept here. The shapes are on the state's layer and have not been pulled."],
            "source": layer,
        },
    })

    # ---------- places ----------
    write_json("places.json", {
        "what": "Places that bear on getting to the shore and working it: public launches, seal ledges, fish farms, and conserved land and parks. Copied from the netting research; not used by the site.",
        "copied": COPIED,
        "from": ["data/netting/spot-data/places.json (publicLaunches, sealLedges, fishFarms, conservedLandAndParks)"],
        "publicLaunches": places["publicLaunches"],
        "sealLedges": places["sealLedges"],
        "fishFarms": places["fishFarms"],
        "conservedLandAndParks": places["conservedLandAndParks"],
    })

    # ---------- the key to the two bottom maps ----------
    bottom = places["bottomTypes"]
    write_json("bottom-key.json", {
        "what": "The key to the two Maine Geological Survey maps of the bottom. The netting research read them at its net spots only (bottom-at-net-spots.csv); the maps themselves have not been pulled for the whole shore. Not used by the site.",
        "copied": COPIED,
        "from": ["data/netting/spot-data/places.json (bottomTypes)"],
        "shoreMap": bottom["shoreMap"],
        "seafloorMap": bottom["seafloorMap"],
        "whichGroundForWhich_ourReading": {
            "note": "Our reading of where each of the three lives, set against the maps' units. Not checked on the ground. The facts behind it are on the Gathering tab (GATHER_PAGE in data/fishing-notes.js).",
            "clams": "Shore map: mud flat, and coarse-grained flat, between the tide lines. Clams burrow in mud, sand and gravel that dries.",
            "mussels": "Neither map marks mussel beds. They sit a few feet above and below the low-tide line, so look in the lowest drying band and the 0 to 3 ft water, and at the state's 2010 mussel areas.",
            "periwinkles": "Shore map: ledge, boulder ramp and other rocky ground between the tide lines, where rockweed grows. The rockweed sectors say who may cut a shore, not where the weed is.",
            "urchins": "Seafloor map: rock and gravel, below the low-tide line. On foot that is the 0 to 3 ft water over rock, and more on the biggest spring lows.",
        },
        "cautions": [
            "The shore map is a 1976 series, and the seafloor map is broad-brush in Cobscook (edges drawn from charts, no sonar).",
            "Bottom type was read at one point for each spot. A spot near the edge of a map unit may read as its neighbour.",
        ],
    })

    # ---------- bottom, shellfish areas, eelgrass and rockweed at the net spots ----------
    grid = [(float(r["lat"]), float(r["lon"]), r["band"], r["measuredBy"]) for r in rows(os.path.join(SHORE, "grid.csv"))]

    def shore_band(lat, lon):
        """The nearest shore-depth grid point within 30 m: its band, how it was measured, and the metres to it."""
        kx = 111320.0 * math.cos(math.radians(lat))
        best = None
        for glat, glon, band, by in grid:
            dy = (glat - lat) * 110540.0
            if abs(dy) > 30:
                continue
            dx = (glon - lon) * kx
            if abs(dx) > 30:
                continue
            d = math.hypot(dx, dy)
            if d <= 30 and (best is None or d < best[0]):
                best = (d, band, by)
        return ("", "", "") if best is None else (best[1], best[2], str(round(best[0])))

    weeds = {r["spot"]: r for r in rows(os.path.join(SPOT, "spot-weed-weirs.csv")) if r["kind"] == "bay"}
    survey = {r["id"]: r["surveySays"] for r in rows(os.path.join(SPOT, "bay-lines.csv"))}
    head = ["kind", "id", "lat", "lon", "bottom", "betweenTheTideLinesOnShoreMap", "seafloor", "clamAreaM", "musselBedM", "scallopGroundM",
            "eelgrass2010M", "eelgrass1997M", "rockweedSector", "rockweedArea", "rockweedSectorM", "surveySays", "shoreBand", "shoreBandMeasuredBy", "shoreBandPointM"]
    out = []
    for r in rows(os.path.join(SPOT, "bay-narrows.csv")):
        w = weeds.get(r["id"], {})
        out.append(["bay spot", r["id"], r["lat"], r["lon"], r["bottom"], r["mappedBetweenTideLines"], r["seafloor"], r["clamFlatM"], r["musselBedM"], r["scallopGroundM"],
                    w.get("eelgrass2010M", ""), w.get("eelgrass1997M", ""), w.get("rockweedSector", ""), w.get("rockweedArea", ""), w.get("rockweedSectorM", ""),
                    survey.get(r["id"], ""), *shore_band(float(r["lat"]), float(r["lon"]))])
    for r in rows(os.path.join(SPOT, "survey-narrows-bottom.csv")):
        out.append(["narrow place", r["id"], r["lat"], r["lon"], r["bottom"], r["mappedBetweenTideLines"], r["seafloor"], r["clamFlatM"], r["musselBedM"], r["scallopGroundM"],
                    r["eelgrass2010M"], r["eelgrass1997M"], r["rockweedSector"], r["rockweedArea"], r["rockweedSectorM"],
                    "", *shore_band(float(r["lat"]), float(r["lon"]))])
    with open(os.path.join(OUT, "bottom-at-net-spots.csv"), "w", encoding="utf-8", newline="") as f:
        wr = csv.writer(f, lineterminator="\n")
        wr.writerow(head)
        wr.writerows(out)

    # ---------- the map layers behind those readings, for pulling the whole shore later ----------
    base = "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/"
    write_json("layers-to-pull.json", {
        "what": "The map layers the netting research read at its net spots. For gathering they were wanted for the whole shore: the first five were pulled for every shore point on Dec 5, 2026 (raw/state-layers-at-shore-points.csv, built into ground-at-shore-points.csv). The air photos were not. Layer names are as the netting research recorded them (tools/net_spot_browser_survey.js); the netting research read them in a browser. Not used by the site.",
        "recorded": COPIED,
        "base": base,
        "layers": [
            {"name": "Coastal Marine Geologic Environments, 1:24,000 (Maine Geological Survey)", "layer": base + "MGS_Coastal_Marine_Geologic_Environment_24K_Map_Data/FeatureServer/1", "field": "UNIT",
             "has": "What the shore is made of, from the upland edge to about 25 to 30 ft below low tide: mud flat, ledge, boulder ramp, coarse-grained flat, gravel beach and more. The key is bottom-key.json.",
             "keptSoFar": "The unit at each net spot (bottom-at-net-spots.csv).", "wantedFor": "Clam ground (mud and coarse flats) and periwinkle ground (ledge and boulders), for every block of shore."},
            {"name": "Surficial Geology of the Maine Inner Continental Shelf (Maine Geological Survey)", "layer": base + "MGS_Surficial_ICS_Map_Data/FeatureServer/10", "field": "POLYTYPE",
             "has": "Rock, gravel, sand or mud on the seafloor, broad-brush in Cobscook.", "keptSoFar": "The unit at each net spot.", "wantedFor": "Urchin ground: rock and gravel under the 0 to 3 ft water."},
            {"name": "Molluscan Shellfish 2010 (Maine DMR)", "layer": base + "MolluscanShellfish/FeatureServer/1", "field": "SPECIES (Softshell Clam, Blue Mussel, Sea Scallop)",
             "has": "Where the state mapped shellfish in 2010, mostly from harvesters' sketches.", "keptSoFar": "Acres by town (harvest-and-people.json) and each net spot's metres to the nearest area.", "wantedFor": "The clam areas and mussel beds themselves, to set against the ground that dries."},
            {"name": "Eelgrass (Maine DMR)", "layer": base + "MaineDMR_Eelgrass/FeatureServer/2 (2010, flown 2009) and /3 (1997, surveyed 1993 to 1997)", "field": "bed polygons with a cover class",
             "has": "Eelgrass beds: 221 acres in 2010 and 1,257 in 1997 in the netting box.", "keptSoFar": "Each net spot's metres to the nearest bed.", "wantedFor": "Beds to keep off when digging, and a sign of soft bottom."},
            {"name": "Cobscook Bay rockweed sectors (Maine DMR)", "layer": base + "MaineDMR_Cobscook_Rockweed_Sectors/FeatureServer/10", "field": "sector polygons",
             "has": "36 numbered rockweed harvest sectors and one called Park. They say who may cut a shore, not where the weed grows.", "keptSoFar": "The sector at each net spot.", "wantedFor": "A rough guide to rocky, weedy shore for periwinkles."},
            {"name": "Coastal air photos, Down East coast, 2009 (State of Maine)", "layer": "https://gis.maine.gov/image/rest/services/Coastal/orthoCoastalDownEastCoast2009/ImageServer", "field": "0.5 m air photos, late summer 2009; the tide in each is not known",
             "has": "What a stretch of shore looks like from above.", "keptSoFar": "78 photos of net spots (data/netting/spot-data/photos/). photo_url() in tools/build_spot_photos.py makes the link for any other place.", "wantedFor": "A look at any gathering spot before going."},
        ],
    })
    print(f"wrote data/gathering/: tides.json, weather-and-water.json, harvest-and-people.json, places.json, bottom-key.json, layers-to-pull.json, bottom-at-net-spots.csv ({len(out)} spots)")


if __name__ == "__main__":
    main()
