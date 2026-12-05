"""Builds data/depth-trust.json: where the depth map is measured and where NOAA filled it in.

Run from long-term/:  python3 tools/build_depth_trust.py   (needs numpy and pillow)

It reads data/netting/spot-data/depth-map-trust.csv (written by tools/build_survey_narrows.py from
NOAA's own record of where each depth came from, and from the check against the USGS elevation
survey) and the depth map's value tiles, and writes a small grid the map can draw: one letter for
each block of about 217 m.

  l  most depths from NOAA's airborne laser survey (October 2022)
  s  most depths from multibeam sonar (2010)
  o  filled in between lead-line soundings of 1866 to 1890
  f  filled in with no survey under it
  .  no depths in this block
A capital letter means the elevation survey found bare ground on a tenth or more of the block's
water ("false water").

The map hatches o, f and every capital: there the Dries and 0-3 ft bands are a guess.
"""
import csv, json, math, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LETTER = {"airborne laser": "l", "multibeam sonar": "s", "filled in between old soundings": "o", "filled in, no survey": "f"}

rows = list(csv.DictReader(open(os.path.join(ROOT, "data/netting/spot-data/depth-map-trust.csv"))))
norths = sorted({float(r["north"]) for r in rows}, reverse=True)
souths = sorted({float(r["south"]) for r in rows}, reverse=True)
wests = sorted({float(r["west"]) for r in rows})
easts = sorted({float(r["east"]) for r in rows})
assert len(norths) == len(souths) and len(wests) == len(easts)
grid = [["."] * len(wests) for _ in norths]
for r in rows:
    i = min(range(len(norths)), key=lambda k: abs(norths[k] - float(r["north"])))
    j = min(range(len(wests)), key=lambda k: abs(wests[k] - float(r["west"])))
    letter = LETTER[r["mostDepthsFrom"]]
    grid[i][j] = letter.upper() if r["falseWaterTenthOrMore"] == "yes" else letter
text = ["".join(g) for g in grid]

# How much of each shallow band lies in each kind of block (the value tiles, zoom 14).
z = 14; n = 2 ** z
N = np.array(norths); S = np.array(souths); W = np.array(wests); E = np.array(easts)
code_of = {".": -1, "l": 0, "s": 1, "o": 2, "f": 3}
garr = np.array([[code_of[c.lower()] + (10 if c.isupper() else 0) if c != "." else -1 for c in row] for row in text], np.int16)
names = ["dries", "0-3", "3-6", "deeper"]
count = np.zeros((4, 6), np.int64)
vdir = os.path.join(ROOT, "data/depth/v")
for xs in sorted(os.listdir(vdir)):
    for f in sorted(os.listdir(os.path.join(vdir, xs))):
        tx, ty = int(xs), int(f.split(".")[0])
        a = np.array(Image.open(os.path.join(vdir, xs, f)).convert("L")).astype(np.int16)
        py, px = np.nonzero(a)
        code = a[py, px]
        band = np.where(code <= 40, 0, np.where(code <= 46, 1, np.where(code <= 52, 2, 3)))
        lon = (tx + (px + 0.5) / 256) / n * 360 - 180
        lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (ty + (py + 0.5) / 256) / n))))
        i = np.searchsorted(-N, -lat, side="right") - 1
        j = np.searchsorted(W, lon, side="right") - 1
        ok = (i >= 0) & (j >= 0) & (lat >= S[np.clip(i, 0, len(S) - 1)]) & (lon < E[np.clip(j, 0, len(E) - 1)])
        g = np.where(ok, garr[np.clip(i, 0, garr.shape[0] - 1), np.clip(j, 0, garr.shape[1] - 1)], -1)
        for b in range(4):
            gb = g[band == b]
            for s in range(4):
                count[b, s] += int(np.sum((gb >= 0) & (gb % 10 == s)))
            count[b, 4] += int(np.sum(gb < 0))
            count[b, 5] += int(np.sum(gb >= 10))
m2 = (40075016.686 * math.cos(math.radians(44.9)) / n / 256) ** 2
bands = {}
for b, name in enumerate(names):
    tot = int(count[b, :5].sum())
    pct = lambda v: round(100 * int(v) / tot, 1)
    bands[name] = {"km2": round(tot * m2 / 1e6, 1), "laserPct": pct(count[b, 0]), "sonarPct": pct(count[b, 1]),
                   "betweenOldSoundingsPct": pct(count[b, 2]), "noSurveyPct": pct(count[b, 3]), "falseWaterBlocksPct": pct(count[b, 5])}
    print(name, bands[name])

out = {
    "what": "Where the depth map's depths are measured and where NOAA filled them in, in blocks about 217 m across.",
    "from": "data/netting/spot-data/depth-map-trust.csv: NOAA BlueTopo's own record of each depth's source, and our check of the depth map against the USGS 3DEP elevation survey (1 m, flown May 2021 to May 2022).",
    "checked": "2026-11-28",
    "letters": {"l": "airborne laser, October 2022", "s": "multibeam sonar, 2010", "o": "filled in between soundings of 1866 to 1890", "f": "filled in, no survey", ".": "no depths", "capital": "the elevation survey found bare ground on a tenth or more of this block's water"},
    "blocks": {"all": len(rows), "measured": sum(1 for r in rows if r["depthIs"] == "measured"), "filledIn": sum(1 for r in rows if r["depthIs"] != "measured"), "falseWater": sum(1 for r in rows if r["falseWaterTenthOrMore"] == "yes")},
    "bandsNote": "Share of each band's area lying in blocks whose depths come mostly from each source. dries = ground above the map's zero; 0-3 = 0 to 3 ft of water at the map's zero.",
    "bands": bands,
    "rowNorth": [round(v, 5) for v in norths], "rowSouth": [round(v, 5) for v in souths],
    "colWest": [round(v, 5) for v in wests], "colEast": [round(v, 5) for v in easts],
    "rows": text,
}
with open(os.path.join(ROOT, "data/depth-trust.json"), "w") as fh:
    json.dump(out, fh, indent=1)
    fh.write("\n")
print("wrote data/depth-trust.json:", len(norths), "rows x", len(wests), "cols,", os.path.getsize(os.path.join(ROOT, "data/depth-trust.json")), "bytes")
