"""Writes data/netting/spot-data/tide-dark-2027.csv: for each night of the spring runs, when it is dark at Eastport,
which high and low tides fall in the dark, and how bright the moon is.

Tides are NOAA's predictions for Eastport (station 8410140), saved in raw/tides_eastport_2027_raw.txt.
Sun and moon are worked out here with standard low-precision formulas (good to a few minutes and a few percent).
Times are local daylight time (UTC-4)."""
import csv, math, pathlib, datetime as dt

OUT = pathlib.Path(__file__).resolve().parents[1] / "data" / "netting" / "spot-data"
LAT, LON, YEAR, TZ = 44.9043, -66.9850, 2027, -4
rad, deg = math.radians, math.degrees


def sun_event(day, zenith, rising):
    """Local clock hours of the sun crossing the given zenith angle (Almanac for Computers method)."""
    n = day.timetuple().tm_yday
    lng = LON / 15
    t = n + ((6 if rising else 18) - lng) / 24
    m = 0.9856 * t - 3.289
    l = (m + 1.916 * math.sin(rad(m)) + 0.020 * math.sin(rad(2 * m)) + 282.634) % 360
    ra = deg(math.atan(0.91764 * math.tan(rad(l)))) % 360
    ra = (ra + (math.floor(l / 90) * 90 - math.floor(ra / 90) * 90)) / 15
    sin_dec = 0.39782 * math.sin(rad(l))
    cos_dec = math.cos(math.asin(sin_dec))
    cos_h = (math.cos(rad(zenith)) - sin_dec * math.sin(rad(LAT))) / (cos_dec * math.cos(rad(LAT)))
    h = (360 - deg(math.acos(cos_h)) if rising else deg(math.acos(cos_h))) / 15
    return (h + ra - 0.06571 * t - 6.622 - lng + TZ) % 24


def moon(when_local):
    """(percent lit, waxing?, altitude in degrees) for a local clock time."""
    utc = when_local - dt.timedelta(hours=TZ)
    d = (utc - dt.datetime(2000, 1, 1, 12)).total_seconds() / 86400
    ms = rad(357.5291 + 0.98560028 * d)
    ls = 280.4665 + 0.98564736 * d + 1.915 * math.sin(ms) + 0.020 * math.sin(2 * ms)
    mm, f, dd = rad(134.963 + 13.064993 * d), rad(93.272 + 13.229350 * d), rad(297.850 + 12.190749 * d)
    lm = (218.316 + 13.176396 * d + 6.289 * math.sin(mm) - 1.274 * math.sin(mm - 2 * dd) + 0.658 * math.sin(2 * dd) - 0.186 * math.sin(ms)
          - 0.059 * math.sin(2 * mm - 2 * dd) - 0.057 * math.sin(mm - 2 * dd + ms) + 0.053 * math.sin(mm + 2 * dd) + 0.046 * math.sin(2 * dd - ms)
          + 0.041 * math.sin(mm - ms) - 0.035 * math.sin(dd) - 0.031 * math.sin(mm + ms))
    beta = 5.128 * math.sin(f) + 0.281 * math.sin(mm + f) + 0.278 * math.sin(mm - f) + 0.173 * math.sin(2 * dd - f)
    elong = math.acos(math.cos(rad(beta)) * math.cos(rad(lm - ls)))
    lit = 100 * (1 - math.cos(elong)) / 2
    waxing = (lm - ls) % 360 < 180
    eps, l, b = rad(23.439), rad(lm), rad(beta)
    ra = math.atan2(math.sin(l) * math.cos(eps) - math.tan(b) * math.sin(eps), math.cos(l))
    dec = math.asin(math.sin(b) * math.cos(eps) + math.cos(b) * math.sin(eps) * math.sin(l))
    ha = rad((280.46061837 + 360.98564736629 * d + LON) % 360) - ra
    alt = deg(math.asin(math.sin(rad(LAT)) * math.sin(dec) + math.cos(rad(LAT)) * math.cos(dec) * math.cos(ha)))
    return lit, waxing, alt - 0.95 * math.cos(rad(alt))


def phase(lit, waxing):
    if lit < 3: return "new"
    if lit > 97: return "full"
    if 43 <= lit <= 57: return "first quarter" if waxing else "last quarter"
    return ("waxing " if waxing else "waning ") + ("crescent" if lit < 50 else "gibbous")


def clock(h):
    m = int(round((h % 24) * 60)) % 1440
    return f"{m // 60:02d}:{m % 60:02d}"


def tides():
    out = []
    for e in (OUT / "raw" / "tides_eastport_2027_raw.txt").read_text().strip().split(","):
        when = dt.datetime(YEAR, int(e[0:2]), int(e[2:4]), int(e[4:6]), int(e[6:8]))
        out.append((when, e[8], float(e[9:])))
    return out


def build():
    T, rows = tides(), []
    day = dt.date(YEAR, 4, 20)
    while day <= dt.date(YEAR, 6, 30):
        nxt = day + dt.timedelta(days=1)
        at = lambda d, h: dt.datetime(d.year, d.month, d.day) + dt.timedelta(hours=h)
        sunset, dusk = sun_event(day, 90.833, False), sun_event(day, 96, False)
        dawn, sunrise = sun_event(nxt, 96, True), sun_event(nxt, 90.833, True)
        d0, d1 = at(day, dusk), at(nxt, dawn)
        highs = [t for t in T if t[1] == "H" and d0 <= t[0] <= d1]
        lows = [t for t in T if t[1] == "L" and d0 <= t[0] <= d1]
        lit, waxing, _ = moon(at(nxt, 0))
        row = dict(night=day.isoformat(), sunset=clock(sunset), darkFrom=clock(dusk), darkUntil=clock(dawn), sunrise=clock(sunrise),
                   darkHours=round((d1 - d0).total_seconds() / 3600, 1),
                   highTideInDark=" and ".join(t[0].strftime("%H:%M") for t in highs), highTideFt=" and ".join(f"{t[2]:.1f}" for t in highs),
                   lowTideInDark=" and ".join(t[0].strftime("%H:%M") for t in lows), lowTideFt=" and ".join(f"{t[2]:.1f}" for t in lows),
                   moonLitPct=round(lit), moonPhase=phase(lit, waxing), moonUpAtHighTide="", darkOfTheMoon="")
        if highs:
            l2, _, alt = moon(highs[0][0])
            up = alt > 0
            row["moonUpAtHighTide"] = "yes" if up else "no"
            row["darkOfTheMoon"] = "yes" if (not up or l2 < 25) else "no"
        rows.append(row)
        day = nxt
    with open(OUT / "tide-dark-2027.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    return rows


if __name__ == "__main__":
    rows = build()
    for m in ("05", "06"):
        r = [x for x in rows if x["night"][5:7] == m]
        print(m, "nights", len(r), "| high tide in the dark", sum(bool(x["highTideInDark"]) for x in r),
              "| of those in the dark of the moon", sum(x["darkOfTheMoon"] == "yes" for x in r), "| low tide in the dark", sum(bool(x["lowTideInDark"]) for x in r))
    for x in rows:
        if x["moonPhase"] in ("new", "full") or x["moonPhase"].endswith("quarter"):
            print(x["night"], x["moonPhase"], x["moonLitPct"], "| dark", x["darkFrom"], x["darkUntil"], "| high", x["highTideInDark"] or "-", x["highTideFt"], "| low", x["lowTideInDark"] or "-")
