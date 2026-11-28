"""Writes two data files in data/netting/spot-data/: timing-and-conditions.json and old-records-1880.json.
The facts were gathered by hand on 2026-11-28 (weather archive, USGS gauge, NOAA predictions, the 1887 fisheries report);
this file is where they are written down. Edit here and re-run rather than editing the JSON."""
import json, collections, pathlib, csv
OD = collections.OrderedDict
OUT = pathlib.Path(__file__).resolve().parents[1] / "data" / "netting" / "spot-data"
S = lambda title, url: OD(title=title, url=url)
F = lambda c: round(c * 9 / 5 + 32, 1)
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()

# ---------------------------------------------------------------- timing and conditions
t = OD()
t["about"] = ("When to fish and what the weather and water do: wind, the river warming in spring, river flow, which nights have a high tide in the dark, "
              "and measured currents. Gathered 2026-11-28 for picking net spots on Cobscook Bay. Not used by the site. "
              "'ourReading' and 'ourArithmetic' mark what was worked out here.")

wind = [  # mean, %>=10, %>=15, dawn mean, afternoon mean, calm days, days under 15, gust-25 days, calm mornings, from
    (5.7, 17.4, 3.1, 4.9, 7.4, 11.4, 25.4, 3.7, 13.6, "NW 30%, N 25%"), (6.5, 23.5, 4.7, 5.3, 8.5, 6.4, 20.0, 5.3, 9.8, "NW 31%, N 19%"),
    (7.2, 29.0, 7.0, 6.0, 9.5, 3.7, 19.5, 5.1, 8.8, "N 20%, NW 20%"), (6.9, 26.5, 5.8, 5.2, 9.6, 3.8, 18.5, 4.4, 8.6, "S 21%, N 20%"),
    (6.5, 24.4, 4.4, 4.7, 9.5, 4.2, 19.5, 3.9, 10.7, "S 24%, SW 19%"), (5.4, 14.3, 1.1, 3.7, 8.0, 6.0, 24.8, 0.9, 15.5, "S 27%, SW 20%"),
    (5.3, 14.3, 1.2, 3.1, 8.3, 7.0, 25.1, 0.6, 17.8, "S 38%, SW 29%"), (5.0, 13.4, 1.1, 2.8, 8.0, 7.3, 26.6, 0.7, 18.4, "S 36%, SW 26%"),
    (5.4, 15.5, 2.0, 3.5, 8.4, 6.9, 24.5, 0.7, 14.7, "S 34%, SW 21%"), (6.2, 20.1, 5.1, 4.8, 8.6, 6.7, 23.7, 4.0, 11.2, "N 20%, S 19%"),
    (6.4, 21.6, 5.9, 5.6, 8.0, 9.2, 22.0, 5.1, 10.3, "N 22%, NW 20%"), (6.4, 22.1, 5.7, 5.7, 7.5, 10.1, 22.2, 5.3, 10.9, "NW 25%, N 23%")]
t["windAtEastport"] = OD(
    note="Wind at Eastport by month, worked out here from the airport's hourly readings (ourArithmetic). Speeds are in knots.",
    station="Eastport Municipal Airport (EPM)", years="2001 to 2010", readings=252519,
    columns=OD(meanKnots="average of all readings", pctOfReadings10KnotsOrMore="share of readings at 10 knots or more", pctOfReadings15KnotsOrMore="the same for 15 knots",
               dawnKnots="average from 4 to 8 am", afternoonKnots="average from noon to 4 pm",
               calmDaysAMonth="days a month when the wind stayed under 10 knots from 6 am to 6 pm",
               daysUnder15KnotsAMonth="days a month when it stayed under 15 knots from 6 am to 6 pm",
               daysWithGust25AMonth="days a month with a gust of 25 knots or more in those hours",
               calmMorningsAMonth="days a month when the wind stayed under 8 knots from 5 to 10 am",
               windFrom="the two commonest directions, as a share of readings at 5 knots or more"),
    byMonth=[OD(month=m, meanKnots=w[0], pctOfReadings10KnotsOrMore=w[1], pctOfReadings15KnotsOrMore=w[2], dawnKnots=w[3], afternoonKnots=w[4], calmDaysAMonth=w[5],
                daysUnder15KnotsAMonth=w[6], daysWithGust25AMonth=w[7], calmMorningsAMonth=w[8], windFrom=w[9]) for m, w in zip(MONTHS, wind)],
    whatItMeans_ourReading=[
        "Mornings are the calm time. From June to September the average at dawn is 3 to 4 knots and by afternoon it is 8, a southerly sea breeze.",
        "March to May is the windiest stretch. In May the wind stays under 10 knots all day on only about 4 days, but about 11 mornings are calm.",
        "Days with gusts of 25 knots or more are rare from June to September (under 1 a month) and come 4 to 5 times a month from October to May.",
        "For a canoe or row boat, plan the work for early morning. In May the wind reaches 10 knots or more at some point on most days."],
    cautions=["The readings are from the airport, not from the water. Wind funnels in the passages and against the tide it raises a chop.",
              "The archive for this station ends in 2011.", "Gusts are only in the record when the station reported them."],
    source=S("Iowa Environmental Mesonet, ASOS archive, station EPM", "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py"))

warm = OD([(1960, ["05-05", "05-07", "05-27", "06-27"]), (1962, ["05-16", "05-19", "05-28", "06-16"]), (1963, ["05-17", "05-25", "06-01", "06-25"]),
           (1964, ["05-02", "05-23", "05-25", "06-22"]), (1965, ["05-06", "05-23", "06-06", "06-19"]), (1966, ["05-16", "05-23", "05-27", "06-21"]),
           (1967, ["05-29", "06-03", "06-05", "07-10"]), (1968, ["05-10", "05-29", "06-11", "07-03"]), (1969, ["05-16", "05-24", "05-29", "06-10"])])
med = lambda k: sorted(v[k] for v in warm.values())[4]
rng = lambda k: [min(v[k] for v in warm.values()), max(v[k] for v in warm.values())]
ten = [("Apr 1-10", 1.6), ("Apr 11-20", 2.5), ("Apr 21-30", 4.8), ("May 1-10", 7.9), ("May 11-20", 10.1), ("May 21-31", 13.0), ("Jun 1-10", 15.7), ("Jun 11-20", 18.1), ("Jun 21-30", 19.8)]
mon = [0.4, 0.4, 0.5, 2.9, 10.6, 18.0, 21.3, 21.0, 16.9, 10.2, 4.4, 1.3]
flow = [(66, 140, 345), (68, 132, 365), (86.9, 203, 535), (184, 364, 774), (99, 213, 516), (66.9, 133, 285), (35, 81, 182), (26, 62, 123), (28, 62, 133), (28, 84, 250), (49, 157, 454), (60, 165, 545)]
t["dennysRiver"] = OD(
    note="The US Geological Survey gauge on the Dennys River at Dennysville, above the tide. It logged water temperature from 1959 to 2006 with long gaps and daily flow from 1955 to 2012. Worked out here from the daily values (ourArithmetic).",
    warmingInSpring=OD(
        note="The first day of a run of three days at or above each temperature, for the nine springs with a full record. Daily temperature is the middle of the day's high and low.",
        columns=["50 F (10 C)", "55 F (12.8 C)", "60 F (15.5 C)", "68 F (20 C)"],
        byYear=OD((str(y), v) for y, v in warm.items()),
        middleYear=[med(0), med(1), med(2), med(3)], earliest=[rng(k)[0] for k in range(4)], latest=[rng(k)[1] for k in range(4)]),
    tenDayAveragesF=OD((k, F(v)) for k, v in ten),
    monthlyAveragesF=OD((m, F(v)) for m, v in zip(MONTHS, mon)),
    daysOfTemperature=4842,
    flowCubicFeetPerSecond=OD(note="Daily flow, 1955 to 2012 (19,853 days). Each month is [low: 1 day in 10 is below this, middle, high: 1 day in 10 is above this].",
                              byMonth=OD((m, list(f)) for m, f in zip(MONTHS, flow)),
                              mayByYear="The average for May over 54 years has a middle value of 229. The driest Mays were 96 (1957) and 100 (2010); the wettest were 732 (1972) and 609 (2005)."),
    whatItMeans_ourReading=[
        "Our notes say alewives start up at about 50 F and spawn from about 55 F to 68 F. By this gauge the Dennys reached 50 F around May 16 (May 2 to May 29), 55 F around May 23 and 68 F around June 22.",
        "So on the Dennys the run is a mid May to late June affair, and a cold spring can hold it back to the end of May.",
        "The smelt sightings in Perry (May 8 to 19) fall when this river is at about 46 to 50 F.",
        "May flow differs more than seven-fold between the driest year and the wettest. At a middle flow the river at the gauge is 37 ft wide and about 2 ft deep (places.json)."],
    cautions=["The full springs are all from the 1960s.", "The gauge is above the tide. Tidal water at the head of tide will differ.", "The flow record stops in September 2012."],
    source=S("USGS Water Data, Dennys River at Dennysville (01021200)", "https://waterdata.usgs.gov/monitoring-location/USGS-01021200/"))

rows = list(csv.DictReader(open(OUT / "tide-dark-2027.csv")))
cnt = lambda m, f: sum(1 for r in rows if r["night"][5:7] == m and f(r))
t["tideAndDark"] = OD(
    note="tide-dark-2027.csv lists every night from April 20 to June 30, 2027: when it gets dark and light at Eastport, any high or low tide in the dark, and the moon. Tides are NOAA's predictions for Eastport; the sun and moon are worked out here (ourArithmetic). 'Dark' is from the end of evening twilight to the start of morning twilight.",
    rule_ourReading=["Around new moon and full moon, high tide at Eastport comes near midnight (and near noon). These are also the biggest tides.",
                     "Around the half moons, high tide comes near 5 or 6 in the morning and evening, so in May and June there is no high tide in the dark at all. Low tide comes near 11 pm.",
                     "So nights with a high tide in the dark come in two blocks a month, each about ten nights long, centred a day or two after new moon and full moon.",
                     "The block after new moon is the dark one. After full moon the same tide comes under a bright moon."],
    spring2027=OD(may=OD(nights=31, withAHighTideInTheDark=cnt("05", lambda r: r["highTideInDark"]), ofThoseWithTheMoonDownOrUnderAQuarterLit=cnt("05", lambda r: r["darkOfTheMoon"] == "yes")),
                  june=OD(nights=30, withAHighTideInTheDark=cnt("06", lambda r: r["highTideInDark"]), ofThoseWithTheMoonDownOrUnderAQuarterLit=cnt("06", lambda r: r["darkOfTheMoon"] == "yes")),
                  newMoons=["May 5 to 6", "June 4"], fullMoons=["May 19 to 20", "June 18 to 19"],
                  darkHours="About 8.4 hours of dark in early May, 7.2 at the end of June."),
    whyItMatters=["Smelt run up the brooks on the night high tide. The one dated sighting (May 19, 2019) was at a midnight high tide on a full moon.",
                  "In the 1880s the weir fishermen here said herring came into the weirs best at night around new moon, and each weir had its own hours of high water when it fished (old-records-1880.json).",
                  "A boat tending a net at night is hardest to see in the dark of the moon."],
    cautions=["The calendar is for 2027 only. The rule holds every year, the dates don't.", "Tides at the heads of the inner bays run later than at Eastport (site-selection-additions.md has the offsets).",
              "Weather can lift or drop the tide by a foot or more."],
    sources=[S("NOAA CO-OPS tide predictions, Eastport (station 8410140), through its data API", "https://api.tidesandcurrents.noaa.gov/api/prod/")])

cur = [("Estes Head, Eastport (mouth of Cobscook Bay)", 44.88793, -66.99565, "13 ft down, in 112 ft of water", 2.19, 2.58, 2.45, 3.01, 2.12),
       ("Eastport, Friar Roads", 44.9, -66.98333, "", 2.57, 3.06, 2.81, 3.47, 1.51),
       ("Western Passage, off Kendall Head", 44.93167, -67.0, "", 3.00, 3.57, 3.03, 3.76, 2.18),
       ("Western Passage, off Frost Ledge", 44.965, -67.03167, "", 1.93, 2.29, 1.64, 2.03, 1.55)]
t["measuredCurrents"] = OD(
    note="NOAA's current stations near Cobscook Bay, with its predicted peak speeds for May 2027 in knots, next to the fastest speed our current model gives at the same place. None of the stations is inside the inner bays.",
    stations=[OD(place=c[0], lat=c[1], lon=c[2], depth=c[3], floodTypicalPeak=c[4], floodStrongestPeak=c[5], ebbTypicalPeak=c[6], ebbStrongestPeak=c[7],
                 ourModelFastest=c[8], modelAsShareOfStrongestPeak_ourArithmetic=round(c[8] / max(c[5], c[7]), 2)) for c in cur],
    estesHead="NOAA measured here with a bottom-mounted current meter from June 28 to September 6, 2000. Near the bottom (78 ft down) the typical peaks are 1.9 knots.",
    coastPilot=["Lubec Narrows: flood about 6 knots within the narrows on spring tides and ebb about 8. Slack water lasts only 5 to 15 minutes.",
                "Western Passage off Deer Island Point and Dog Island: flood about 6 to 7 knots, with whirlpools and eddies dangerous to open boats.",
                "Cobscook Bay: currents estimated at 5 to 8 knots, with strong reverse eddies in the coves and heavy overfalls over sunken rocks and ledges. Some buoys are towed under at the strength of the tide.",
                "On low-pressure days tides can be up to 3 ft higher than predicted.",
                "Ice blocks navigation near Whiting and Dennysville in winter, and other parts of the bay in severe winters. Eastport is never closed by ice.",
                "Eastport has fog on 112 days a year on average, most in July and August."],
    circulationModel=["A university model of the bay shows a pair of large eddies in the central bay on each flood, near the mouth of the Pennamaquan and at the head of South Bay.",
                      "They form because the flood can't all get past the narrow openings on each side of Falls Island.",
                      "The innermost parts of Whiting Bay and South Bay flush slowly; water lingers there and in the eddies."],
    whatItMeans_ourReading=["Our current model reads low. NOAA's strongest peaks are 1.4 to 2.3 times the model's fastest speed at the four stations.",
                            "So fastestKnots in bay-narrows.csv is an under-estimate, and the pilot book's 5 to 8 knots for the bay's narrows is far above anything the model shows.",
                            "This backs the decision to go by the more careful source where the shore map and the model disagree.",
                            "Slack water is short. In the fastest narrows it is a matter of minutes."],
    cautions=["No current has been measured at any of our net spots.", "The pilot book's figure for Cobscook Bay is an estimate for its fast narrows, not for every cove."],
    sources=[S("NOAA CO-OPS current predictions (stations EPT0003, ACT0091, ACT0101, ACT0106), through its data API", "https://api.tidesandcurrents.noaa.gov/api/prod/"),
             S("NOAA, United States Coast Pilot 1, chapter 4", "https://nauticalcharts.noaa.gov/publications/coast-pilot/files/cp1/CPB1_C04_WEB.pdf"),
             S("Cobscook Bay Resource Center, Tidal Currents (Quoddy Tides, February 11, 2000), on David Brooks's model", "https://www.cobscook.org/tidal-currents"),
             S("Brooks 2004, Modeling Tidal Circulation and Exchange in Cobscook Bay, Maine, Northeastern Naturalist 11 (special issue 2)", "https://eaglehill.us/NENAonline/articles/NENA-sp-2/14-Brooks.shtml")])
(OUT / "timing-and-conditions.json").write_text(json.dumps(t, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

# ---------------------------------------------------------------- the 1880s records
o = OD()
o["about"] = ("How people fished Cobscook and Passamaquoddy Bays before engines, from the US Fish Commission's survey of 1880 (printed 1884 to 1887). "
              "It records where gear stood, how it was built and what it caught. Facts only, in our words. Gathered 2026-11-28 for the past-use (purple) net spots. "
              "'ourReading' and 'ourArithmetic' mark what was worked out here.")
o["units"] = ["A hogshead of herring is 5 barrels.", "The report's own tables put a barrel of fresh fish at 200 lb, so a hogshead is about 1,000 lb (ourArithmetic)."]
o["riverFisheries"] = OD(
    note="From Charles Atkins's chapter on the river fisheries of Maine.",
    dennysRiver=["Salmon and alewives were plentiful in early times, and shad by tradition. Alewives bred in Meddybemps Lake.",
                 "A dam stood at Dennysville near the mouth from first settlement, and fish could pass it. A dam built a mile up in 1846 could not be passed and nearly wiped out the alewives. It burned in 1858. A fishway into Meddybemps Lake was built in 1863.",
                 "Alewives taken: about 2 barrels in 1865, 15 barrels in 1866 and 240 barrels (about 125,000 fish) in 1867. So the run came back within four years of the lake being opened (ourReading).",
                 "A later dam cut the catch again. In 1880 about 75,000 alewives were taken; 30,000 were pickled and shipped to New York and most of the rest were smoked and eaten at home.",
                 "The dip net was the only gear used for alewives here.",
                 "Salmon were taken mainly in set nets at the mouth of the river in tidewater: four nets and about 200 salmon in 1880.",
                 "The town section of the same survey says several weirs had been built at Dennysville for salmon and alewives."],
    pennamaquanRiver=["Alewives once abounded and there were said to have been many salmon. Dams built long before without fish passage ended that. By 1880 the salmon were gone and very few alewives were left."],
    orangeRiver=["Called the Cobscook or Orange River. Three dams near the head of tide could not be passed. The salmon were wiped out and the alewife catch fell to about a dozen fish a year. An effort to bring them back from 1861 only partly worked, and by 1880 the river gave nothing."],
    dipNets=["Dip nets were the main alewife gear at Dennysville, East Machias, Damariscotta Mills and Warren.",
             "The report's rule for a dip-net fishery: every fish must be made to pass a narrow or difficult place within reach of the net. That happens only where the spawning ground is above the tide and something, natural or built, narrows the way.",
             "At Damariscotta and Warren the net had a wooden bow bent to an oval 2 ft wide with a bag about 3 ft deep, worked in narrow basins the fish were let into.",
             "At East Machias, where fish were dipped from the open river, the nets were 5 ft deep on a steel bow 3.5 ft across, on a pole 10 to 17 ft long, worked from platforms."],
    otherGear=["Drift nets of about 2.5 in mesh were cast from a boat at night for alewives on the Kennebec, off the channel banks just outside the weirs. Few fish were ever taken that way.", "Seines were used in the tidal parts of rivers with many alewives."],
    whatItMeans_ourReading=["The old alewife fishery on the Dennys was a dip net at a narrow place by a dam, not a net in the bay.",
                            "125,000 fish in a season from one river with dip nets shows what a narrow place is worth.",
                            "The Pennamaquan and the Orange were already dammed out by 1880, so there is no old record of how they fished."])
o["herringWeirs"] = OD(
    note="From Edward Earll's chapters on the herring fishery and the sardine industry.",
    history=["Until 1828 herring were taken by torching (below). The first large brush weir for herring was built that year at Rogers Island, North Lubec, by a man who had used them at Digby, Nova Scotia.",
             "By about 1849 there were some 45 weirs in Lubec and 20 more at Eastport and along the Maine shore to Calais.",
             "In 1880 the American weirs were: outer shore of Lubec 4, American shore of West Quoddy Bay 10, the English shore of West Quoddy Bay (owned in Lubec) 7, North Lubec 10, Eastport and the small islands near it 17, the west shore of the St. Croix between Eastport and Robbinston 12, above Robbinston about 6 (the scan is unclear). Seven more stood unfished.",
             "Perry had two weirs in 1880 and Robbinston ten. Trescott's weirs at Haycock's Harbor and Moose River, on the ocean side, had been given up.",
             "Before 1865 all weirs stood on the flats, some dry at low tide and the largest in 2 to 5 ft of water. After that they were built out into 12 to 14 ft at low tide."],
    whatHappenedToCobscook=["Herring once came into Cobscook Bay in large numbers and stayed most of the season. The report took the bay for a spawning ground.",
                            "From 1865 big deep-water weirs were built out from both shores of the passage between Lubec and Campobello until they nearly met. The herring were shut out and moved a few miles east, to Deer Island.",
                            "Lubec's weirs had averaged fully 300 hogsheads a year each before 1865. By 1880 they took 60 to 65."],
    kinds=["Shore weir: built close to the land, which serves as one side, with a long leader running out at a slant.", "Bar weir: beside a ledge or bar that shows at half tide. Fish cross the bar at high water and are held as the tide drops.",
           "Channel weir: built between two ledges or islands so that every fish passing between them must enter.", "Patent weir: shaped like a pound net, with a leader from near high-water mark out to 12 to 18 ft at low tide and a mouth on each side, so it fishes on both tides."],
    whereToPutOne=["The best place is the very end of a point that runs well out, or a channel between islands and ledges.", "It should stand where the tide runs hard. Herring keep to the strongest current and it carries them in.",
                   "Many weirs fish on one tide only. Most mouths faced west, because the best fishing was in the early morning.",
                   "At low water herring stay in the channel where the tide is strong. At high water they come in to the shore to feed."],
    howItWasBuilt=["Posts 6 to 12 in thick were driven into the mud 6 to 7 ft apart. Between them went sections of smaller stakes, 3 ft apart, woven with brush. The part below low water was woven tight; above it the brush could be loose.",
                   "White birch with the bark on lasted about ten years. Spruce lasted two or three before the worms had it.", "On rock, the posts were fixed to a platform and held down with tons of stone.",
                   "An average weir on mud took 300 to 400 posts and rails and about 4,000 pieces of brush, and took four men about a month. It cost $200 to $250 then. The smallest cost $40 to $50; the largest on rock $800 to $900."],
    howItWasFished=["Three to five men, at low water, with two or three boats 18 to 25 ft long.", "A man rowed out first to see if there were enough fish, by torchlight at night. One or two hogsheads made it worth seining.",
                    "The fish were gathered with a seine 15 to 25 fathoms long and 10 to 20 ft deep, then lifted out with a dip net 3 to 4 ft across and 5 to 6 ft deep. Two men could load 20 hogsheads an hour."],
    tideAndMoon=["Fishing was best at night. Herring were shy of the weir by day and under a full moon.", "The best was at new moon or on very dark nights, which the fishermen called the darks.",
                 "Each weir had its hours. Some fished when high water came between 8 pm and 2 am, others between 1 and 4 am, others near sunrise. When the tide did not serve, the men often did not go out."],
    catch=["Very uneven. A month or more could pass with nothing, then huge catches for several nights running.", "One Eastport weir, at Flye's Island, took 572 hogsheads in 1878 and 303 in 1879, with fish on 45 days in 1879.",
           "In 1880 the average weir on the American shore took no more than about 75 hogsheads a year. Deer Island's averaged about 100 and Grand Manan's about 225.",
           "Records: 400 hogsheads at one tide in a Grand Manan weir; 200 to 250 hogsheads in a day at the Treat's Island weir near Eastport in earlier years; 150 at one tide at Flye's Island in 1880.",
           "A weir a few rods from a good one might take almost nothing."],
    season=["Small herring came in early spring and stayed among the islands and ledges through the summer, often to the middle of December.", "Spring fish were 3 to 4 in long, midsummer fish 5 to 7 in, and the larger fall fish were the ones smoked.",
            "Weirs were at first put in order about June 1 and fished mainly from September to the end of the year. By 1880 they were tended from April 1 to January.", "Fall fish were much fatter: 2 to 2.5 hogsheads made a barrel of oil in fall against 5 in spring."],
    places=[OD(place="Treat Island (Treat's Island), between Eastport and Lubec", lat=44.87933, lon=-66.99043, note="A famous weir site. Coordinates from OpenStreetMap."),
            OD(place="Rogers Island, North Lubec", note="Site of the first herring weir, 1828. Not found on today's map under that name."),
            OD(place="Flye's Island, near Eastport", note="Site of the weir with the 1878 and 1879 records. Not found on today's map under that name."),
            OD(place="West Quoddy Bay, between Lubec and West Quoddy Head", note="Thirty weirs within 3 or 4 miles by about 1850. Outside Cobscook Bay.")],
    whatItMeans_ourReading=["A weir is the same idea as our net and wings, at many times the size: a leader that turns fish into a pocket. The report's advice on where to put one applies to both.",
                            "The best sites were out toward the mouth of the bay and in the passages, where the tide runs hard. That is the opposite of where a small boat is safe.",
                            "At about 1,000 lb a hogshead, an average 1880 weir took some 75,000 lb of herring a year, most of it between September and December.",
                            "Nets that nearly closed a passage emptied the bay behind them. Whoever nets the mouth of a stream or a narrows takes the fish from everyone above."])
o["torching"] = OD(
    note="The oldest way of taking herring here, and the only one in much use before 1828. Also called driving.",
    how=["A rowing boat carries an iron basket on the bow in which birch bark is kept burning.", "The crew reach the ground just after sunset. One man steers, one stands in the bow with a dip net, the rest row hard. Herring gather in front of the light and are dipped into the boat.",
         "Where the tide is strong they row out into the channel and work in toward the shore, to bring the fish into shallower, stiller water."],
    catch=["Fifteen to twenty barrels in a few hours was not uncommon.", "Near Eastport a crew of four or five often dipped three or four hogsheads in a night. Twenty to thirty boats were still at it in 1880, in summer and fall."],
    whatItMeans_ourReading=["This needs a boat, oars, a dip net and a fire, and no net left in the water. It can't be found by someone walking the shore at low tide.", "A fire on the water at night can be seen for miles."])
o["gillNets"] = ["Herring gill nets were 15 to 20 fathoms long and 2 to 3 fathoms deep, of cotton twine, with a mesh of roughly 2.25 to 2.75 in (the scan is hard to read here).",
                 "Near Eastport they were held with iron anchors of 20 to 50 lb. In a strong current a net was anchored at one end only and left to swing with the tide.",
                 "In winter, when weirs could not be fished, most men used nets and took large herring in great numbers."]
o["otherFish"] = ["Pollock: the best pollock grounds in New England were in this district. Farmers from Pembroke, Dennysville, Edmunds and Perry went down the bay in small boats in summer to hand-line pollock for their own tables. A Perry man might take 25 quintals in a season.",
                  "Lobsters: the Pembroke River (the Pennamaquan's tidal part) was once fished to within about 2 miles of Pembroke, and its lobsters and South Bay's ran larger than most. Broad Cove behind Eastport was another old ground. All had fallen off by 1880."]
o["cautions"] = ["This is 1880. Herring, alewives and lobsters have all changed since, and so have the dams.", "The numbers are what fishermen told the surveyors.", "The text was read from a scanned copy, and one table of monthly catches could not be read."]
o["sources"] = [S("Goode 1887, The Fisheries and Fishery Industries of the United States, Section V, volume 1 (herring fishery; sardine industry; river fisheries of Maine)", "https://archive.org/details/fisheriesfishery51goodrich"),
                S("Goode 1887, Section II, A Geographical Review of the Fisheries Industries and Fishing Communities for the Year 1880 (Passamaquoddy district)", "https://archive.org/details/fisheriesfishery02good"),
                S("Goode 1887, Section V, volume 2 (lobster fishery)", "https://archive.org/details/fisheriesfishery52goodrich")]
(OUT / "old-records-1880.json").write_text(json.dumps(o, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("wrote timing-and-conditions.json and old-records-1880.json")
