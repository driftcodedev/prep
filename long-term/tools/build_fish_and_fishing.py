"""Writes data/netting/spot-data/fish-and-fishing.json. The facts were gathered by hand on 2026-11-28 (state map layers,
GBIF records, reports); this file is where they are written down. Edit here and re-run rather than editing the JSON."""
import json, collections, pathlib
OD = collections.OrderedDict
P = pathlib.Path(__file__).resolve().parents[1] / "data" / "netting" / "spot-data" / "fish-and-fishing.json"
S = lambda title, url: OD(title=title, url=url)
ARC = "https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/"

d = OD()
d["about"] = ("Which fish use which stream, where and when people have seen or caught them, and who else is on the shore. "
              "Gathered 2026-11-28 for picking net spots on Cobscook Bay. Goes with the tables in this folder; stream-summary.csv is the short version. "
              "Not used by the site. 'ourReading' and 'ourArithmetic' mark what was worked out here.")

d["alewifePonds"] = OD(
 note="Alewives spawn in ponds, so a stream's run depends on the pond acres the fish can reach. Ponds and their status are from the state's alewife habitat maps. Acres above each dam are from the state's dam survey.",
 stateRule=[
  "Maine plans on 235 adult alewives for each acre of pond. The figure dates from 1984 and comes from 1971 to 1983 harvests. It is a statewide estimate, not a count for any one water.",
  "A town's harvest must let 35 fish for each acre get upstream. If it falls short, the fishery closes the next season.",
  "Commercial fisheries must stop for 72 hours a week. The model town rule sets this from 6 am Thursday to 6 am Sunday.",
  "At counted sites, the fish let through on closed days came to about 43% of the run. So the harvest on open days took about 57% (ourArithmetic).",
  "The season usually ends June 5 and can run to June 15. Blueback herring keep spawning into the first week of July."],
 byStream=[
  OD(stream="Pennamaquan River", ponds=[["Pennamaquan Lake", 1190, "reachable; shown as closed to harvest, which was true until 2025"], ["Round Pond (Charlotte)", 542, "reachable; shown as closed to harvest"]],
     acresAboveLowestDam=1732.7, runAt235PerAcre_ourArithmetic=407000,
     counted="Nearly 400,000 in 2018 and almost 500,000 in 2023 (see places.json, runCounts).",
     note="The state plan lists the lake as 1,209 acres and sets the target at 42,315 fish. It says the target has been met since 2012 and that returns keep rising since the fishways were improved in 2014."),
  OD(stream="Dennys River", ponds=[["Meddybemps Lake", 6719, "reachable"], ["Cathance Lake (by Cathance Stream)", 3227, "reachable"], ["Great Works Pond (by Cathance Stream)", 182, "reachable"], ["two unnamed ponds", 35, "reachable"], ["Pleasant Lake (Alexander)", 337, "behind a dam with no fishway recorded"]],
     reachableAcres_ourArithmetic=10163, runAt235PerAcre_ourArithmetic=2390000,
     counted="Over 1 million at least once since 2022 (see places.json, runCounts).",
     note="The dam survey gives 10,481 acres above the Meddybemps dam alone, more than the habitat map shows. About a third of the reachable acres are up Cathance Stream, where the survey rated one fishway poor in 2022."),
  OD(stream="Little River (Perry; runs to Passamaquoddy Bay, not Cobscook)", ponds=[["Boyden Lake", 1759, "reachable; harvested"], ["Lower and Upper Penknife Lakes", 17, "reachable; harvested"], ["unnamed pond in Perry", 11, "reachable; harvested"]],
     acresAboveLowestDam=1787.7, runAt235PerAcre_ourArithmetic=420000, counted="No count published.",
     note="The state plan uses 1,702 acres and a target of 59,570 fish. It says beaver dams and low water are the main obstacles and that no fish spawn below the dam."),
  OD(stream="Orange River (Whiting)", ponds=[["Sunken Lake (also mapped as Rocky Lake)", 1051, "cut off"], ["Orange Lake", 252, "cut off"], ["Long Lake (Marion Twp)", 126, "cut off"], ["Rocky Lake (small)", 50, "cut off"], ["Little Lake", 46, "cut off"]],
     acresAboveLowestDam=1524, runAt235PerAcre_ourArithmetic=358000, counted="No count. Fish school below the lowest dam (see site-selection-additions.md).",
     note="All of it is above dams with no fishway. The figure is what the river could hold if the dams were opened, not what runs now."),
  OD(stream="Hobart Stream (Edmunds)", ponds=[["Hobart Lake", 83, "reachable on the habitat map"], ["Hobart Bog", 34, "reachable on the habitat map"]],
     acresAboveLowestDam=116.9, runAt235PerAcre_ourArithmetic=27000, counted="No count.",
     note="The sources disagree. The habitat map and a 2024 conservation map call both ponds reachable. The dam survey calls Hobart Bog Dam a barrier with no fishway recorded."),
  OD(stream="East Stream, Wilson Stream, Crane Mill Brook, Burnt Cove Stream", ponds=[], counted="No alewife pond is mapped on any of these.")],
 cautions=["235 fish an acre is a planning figure. A pond can hold far fewer or more.",
  "Acres differ a little between the state's maps.",
  "Which pond drains to which stream is from the watershed named on the habitat map."])

d["damsAndFishways"] = OD(
 note="From the state's dam survey in the Maine Stream Habitat Viewer. Heights are in feet. 'Below' is the number of barriers between the dam and the sea. Our head-of-tide points are in places.json.",
 list=[
  OD(stream="Pennamaquan River", name="Lower River Dam", lat=44.96108, lon=-67.16126, fishway="Denil, condition 'New'", heightFt=10, barriersBelow=0, surveyed="2021-01-26",
     note="The lowest fishway. About 0.6 mile in a straight line above our head-of-tide point (ourArithmetic). Our measured stations stop about 0.2 mile above the tide."),
  OD(stream="Pennamaquan River", name="unnamed structure", lat=44.96175, lon=-67.16222, fishway="none", heightFt=8.3, surveyed="2015-07-28", note="Spillway 1 ft. Rated a possible barrier."),
  OD(stream="Pennamaquan River", name="Pembroke Cottage Dam", lat=44.96255, lon=-67.16150, fishway="Denil", heightFt=12),
  OD(stream="Pennamaquan River", name="Pennamaquan River Dam (at the lake)", lat=44.98506, lon=-67.19742, fishway="pool and weir", heightFt=20, barriersBelow=3),
  OD(stream="Dennys River", name="Meddybemps Lake Dam and Fishway", lat=45.03965, lon=-67.35651, fishway="Denil", heightFt=10, barriersBelow=1,
     note="No dam is listed on the main river between here and the tide. The state's fish weir at Dennysville is seasonal and not in the survey."),
  OD(stream="Cathance Stream (joins the Dennys)", name="Great Works Dam", lat=44.88354, lon=-67.27759, fishway="steeppass, condition OK", heightFt=13, barriersBelow=0),
  OD(stream="Cathance Stream (joins the Dennys)", name="unnamed structure, Marion Twp", lat=44.88513, lon=-67.31706, fishway="Denil, 'Poor; impassable at low flow'", barriersBelow=1, surveyed="2022-08-10"),
  OD(stream="Cathance Stream (joins the Dennys)", name="Cathance Lake Dam", lat=44.93809, lon=-67.38021, fishway="steeppass, condition OK", heightFt=7, surveyed="2021-01-26"),
  OD(stream="Little River (Perry)", name="unnamed dam at the reservoir", lat=44.97205, lon=-67.08979, fishway="none", barriersBelow=0, surveyed="2014-06-24",
     note="The survey marks smelt habitat here. The state plan and OpenStreetMap both show a fishway at this spot, so the survey looks out of date (ourReading)."),
  OD(stream="Little River (Perry)", name="Boyden Lake Dam", lat=44.99431, lon=-67.12163, fishway="none recorded", heightFt=6, barriersBelow=2),
  OD(stream="Orange River", name="Orange River Lower Dam", lat=44.78987, lon=-67.17577, fishway="none", heightFt=22, barriersBelow=0, surveyed="2014-10-28", note="Spillway 20 ft. This is the dam nearest the bay."),
  OD(stream="Orange River", name="Orange River Upper Dam", lat=44.78429, lon=-67.19153, fishway="none", heightFt=9, surveyed="2014-10-28"),
  OD(stream="Orange River", name="Rocky Lake Dam", lat=44.77131, lon=-67.26359, fishway="none recorded", heightFt=14),
  OD(stream="Hobart Stream", name="Hobart Bog Dam", lat=44.84656, lon=-67.25852, fishway="none recorded", heightFt=8, barriersBelow=1),
  OD(stream="Crane Mill Brook", name="Whiting Bay Dam", lat=44.82916, lon=-67.16084, fishway="none recorded", heightFt=18, barriersBelow=0, note="Sits at the head of our measured stations on this brook."),
  OD(stream="unnamed stream, Pembroke", name="beaver dam", lat=44.91842, lon=-67.19520, fishway="none", note="4 ft drop. Rated a barrier.")],
 cautions=["Survey dates run from 2014 to 2022 and many rows have none. Fishways get built and beaver dams come and go.", "'None recorded' means the survey left the fishway field empty."])

d["smelt"] = OD(
 note="Sea-run smelt spawn at night on gravel at the head of tide in small streams.",
 stateMap=OD(note="The state's map of smelt spawning streams, in the Maine Stream Habitat Viewer. Each is [stream, town, rating, lat, lon, obstruction]. The point is the middle of the mapped stretch. The map gives the spawning time for all of them as late April to mid June. The layer is not titled smelt; its rows are labelled as smelt access routes, so taking it as the smelt map is ourReading.",
  list=[["Dennys River", "Dennysville, Edmunds", "High", 44.8962, -67.2339, ""],
   ["Wilson Stream", "Dennysville", "High", 44.9344, -67.2293, "perched and undersized culvert"],
   ["Willow Brook", "Pembroke", "High", 44.9483, -67.1767, ""],
   ["Smelt Brook", "Perry", "High", 44.9547, -67.1041, "beaver dam"],
   ["Mitchell Brook", "Perry", "High", 44.9501, -67.1087, ""],
   ["East Stream", "Trescott", "Limited", 44.7961, -67.1481, ""],
   ["Boyden Stream (Little River)", "Perry", "Limited", 44.9726, -67.0861, ""],
   ["Hobart Stream", "Edmunds", "Uncertain", 44.8802, -67.2032, ""],
   ["unnamed stream", "Pembroke", "Potential, not active", 44.9225, -67.1535, ""],
   ["unnamed stream", "Perry", "Potential, not active", 44.9603, -67.0747, ""]],
  alsoMapped="The Hardscrabble River is mapped as an access route. No smelt stream is mapped on the Pennamaquan, the Orange River, Crane Mill Brook or Burnt Cove Stream."),
 reports=OD(note="From the Downeast smelt monitoring project, where volunteers visit streams and record whether they find smelt or eggs.",
  seen=[
   OD(date="2019-05-19", place="Smelt Brook, Perry", lat=44.9547, lon=-67.1030, what="A few hundred smelt, on a full moon with high tide near midnight. The watchers were there from 11:30 pm to 12:15 am. The egg bed was about 20 ft long and 3 to 6 ft wide. The observer thought a stronger run had come earlier that week. The old Route 1 bridge had fallen in over the stream but fish could still pass."),
   OD(date="2019-05-18", place="Mitchell Brook, Perry (the observer's name for an unnamed stream)", lat=44.9500, lon=-67.1072, what="10 to 20 smelt in 40 minutes, starting an hour and a half before high tide. The egg bed was 12 ft by 3 ft. A marine patrol warden checked on the party. Earlier state work found fish marked at Smelt Brook spawning here too. Both streams run into East Bay, a third of a mile apart."),
   OD(date="2019-05-08", place="unnamed stream into South Bay, Lubec", lat=44.8154, lon=-67.0726, what="Smelt found. No details."),
   OD(date="2018-08-26", place="East Stream", lat=44.7963, lon=-67.1475, what="Recorded as smelt found. August is outside the spawning season, so treat with care (ourReading).")],
  notFound=["May 1 to 9, 2012: no smelt or eggs at 11 streams around Lubec and Trescott. Two of them carry the note that smelt used to be caught there (44.8215, -67.0535 and 44.8599, -67.0774).",
   "June 17, 2020: none at a stream into Timber Cove (44.8182, -67.1264)."]),
 whatItMeans_ourReading=["Around Cobscook the smelt run is a May affair: the state map says late April to mid June, and the dated sightings are May 8 to 19. findings.md section 9 puts smelt in March and April; that looks too early for here.",
  "Wilson Stream is the narrowest tidal stream we measured (30 ft) and has no houses close by. The state rates its smelt run High.",
  "The best-documented smelt spots are two small brooks in Perry on East Bay. They are too small to be in our stream table."])

d["tomcod"] = OD(
 note="From the Downeast tomcod monitoring project, a December and January survey.",
 reports=[OD(date="2019-12-19", place="Smelt Brook, Perry", lat=44.9549, lon=-67.1040, what="Tomcod found; the count entered is 100."),
  OD(date="2019-12-19", place="Dennys River at Dennysville", lat=44.9067, lon=-67.2255, what="Two entries for the same day disagree: one says tomcod found, one says none. Ten common mergansers were counted.")])

d["runsOnTheStateMapOf1990"] = OD(
 note="The state's 1990 map of streams with sea-run fish. The points carry no stream names; the streams here are ourReading from where the points fall.",
 list=[["Dennys River", 44.9059, -67.2208, "Atlantic salmon, rainbow smelt, American eel, alewife, American shad"],
  ["Pennamaquan River", 44.9485, -67.1642, "American eel, alewife"],
  ["Hobart Stream", 44.8900, -67.1957, "Atlantic salmon, rainbow smelt, American eel"],
  ["Orange River", 44.7930, -67.1707, "American eel, alewife"],
  ["East Stream", 44.7968, -67.1556, "sea-run brook trout, rainbow smelt, American eel"],
  ["Little River, Perry", 44.9736, -67.0723, "alewife, rainbow smelt, American eel"],
  ["stream into South Bay, Lubec", 44.8232, -67.0641, "American eel"]])

d["sightings"] = OD(
 note="Dated records with a place, from public collections and observation sites.",
 list=[OD(fish="alewife", place="Pennamaquan fishways, Pembroke", lat=44.962, lon=-67.162, dates=["2020-05-09", "2022-05-10", "2023-05-27", "2026-05-23"], source="iNaturalist"),
  OD(fish="alewife", place="shore of Whiting Bay near Cobscook Bay State Park", lat=44.8569, lon=-67.1480, dates=["2022-07-30"], source="iNaturalist"),
  OD(fish="alewife", place="Dennys River at the mill dam, Dennysville", lat=44.9044, lon=-67.2277, dates=["1893-10-07"], source="University of Michigan Museum of Zoology"),
  OD(fish="alewife", place="state trawl survey tows off West Quoddy Head, outside the bay", dates=["2003-06-06", "2004-11-18", "2007-06-08", "2012-06-01", "2019-10-26"], source="Maine DMR Inshore Trawl Survey"),
  OD(fish="alewife", place="Passamaquoddy Bay, off Perry and Deer Island", dates=["July to October in 10 of the 11 years from 2009 to 2019 (none recorded in 2010)"], source="Passamaquoddy Bay biodiversity trawl survey")],
 notUsed="A 2018 to 2019 water-sample DNA data set lists many fish off Eastport and Campobello. It was made to test lab methods, so it is left out.")

d["taggedAlewives"] = OD(
 note="Fisheries and Oceans Canada tags fish with sound transmitters and listens for them on receivers set from April to December in the passages around Passamaquoddy Bay and the Bay of Fundy. The counts below are ourArithmetic from the 5,216 alewife records in the public data.",
 noReceiversInCobscook="None of the receivers was inside Cobscook Bay. The study shows how alewives leave the St. Croix and where they go, not whether they turn into Cobscook.",
 stCroix2021=OD(
  released="32 alewives at Milltown Dam on the St. Croix River, June 17, 2021. (The project's summary says 30.)",
  inTheRiver="All 32 were heard in the St. Croix and its estuary, from June 17 to August 2. Half were last heard there 20 days or more after release.",
  westernPassage="20 of the 32 were heard on the line across Western Passage between Perry and Deer Island (about 44.977 N). The first came on June 24 and the last on August 7. Half reached it within 23 days of release (7 to 51 days). For half of them the first and last detections there were 3 days apart or less; the longest gap was 26 days.",
  byMonthAtWesternPassage=OD(June=1, July=18, August=2),
  beyond=["12 fish on receivers in and near Head Harbour Passage, July 4 to August 9.",
   "15 fish on a line of receivers east of Deer Island and the north end of Campobello, July 7 to August 10.",
   "13 fish at receivers north and east of Deer Island, by the Letete passages, July 6 to August 10.",
   "6 fish on a receiver off West Quoddy Head (44.782, -66.938), July 22 to August 17.",
   "3 fish on the outer Western Passage line off Eastport (about 44.95 N), all on July 3 to 5.",
   "1 fish at a receiver off Campobello across from Eastport (44.886, -66.960), July 7 to 11.",
   "Sorting receivers into these groups is ourReading of their positions.",
   "12 of the 32 were not heard anywhere beyond the inner Western Passage line and Deer Island."],
  lastHeardInTheQuoddyRegion="July 4 to August 17, 2021. Half by July 27."),
 saintJohn2025=OD(
  released="75 alewives in the Saint John River, New Brunswick, June 3, 2025.",
  bayOfFundy="48 were heard on receivers across the Bay of Fundy. Fish heard by month: June 13, July 39, August 17, September 4, October 5, November 2, December 1.",
  outerBayOfFundy="27 were heard on the line across the mouth of the bay (about 44.5 N), July 18 to October 24. By month: July 13, August 19, September 3, October 2.",
  grandMananChannel="5 were heard in Grand Manan Channel, off West Quoddy Head, from June 9 on: 3 fish in June, 1 in July, 1 in October.",
  gulfOfMaine=["14 were heard on Gulf of Maine receivers.",
   "June 16, 2025: one off Cutler (44.58, -67.18). June 26: one near 44.14, -68.01.",
   "August 15: one near 44.03, -68.41.",
   "September 12 to October 29: three near 44.05, -67.44.",
   "September 11 to December 14: four fish between 43.0 and 43.3 N, 68.8 to 69.7 W.",
   "November 5 to 20: three fish between 42.7 and 42.9 N, 69.2 to 70.3 W.",
   "January 7, 2026: one at 42.55, -70.05. March 1 to 8, 2026: two at 41.93, -68.18."]),
 otherStudy="Of 50 alewives tagged in Maryland's Choptank River in spring 2022, 14 were later heard in the ocean heading north to the Gulf of Maine and the Bay of Fundy. They were found in water of 7 to 16 C nearly everywhere.",
 whatItMeans_ourReading=["Alewives tagged at the St. Croix's lowest dam in mid June left through Western Passage mostly in July, about three weeks later.",
  "They don't stay long at any one line, and they leave by several passages.",
  "The Saint John fish spent July to October out in the Bay of Fundy, moved into the Gulf of Maine in fall, and were far to the south by winter. By this, adult alewives are unlikely in Cobscook from late fall to April.",
  "Alewives from rivers as far away as Maryland summer in these waters, so fish in the outer bay in summer are not only local ones."],
 cautions=["Each record is one detection event, not one fish. Fish counts above are tags heard.", "A receiver hears a tag only within a few hundred metres, and only while it is in the water.",
  "The outer Western Passage line heard fish on three days only. We can't tell if it listened all season.", "These are St. Croix and Saint John fish. Nobody has tagged Cobscook's own."])

d["mackerelAndHerringMonths"] = OD(
 note="All public records of each fish inside the map box, by month. Nearly all come from the same tagging study (2022 to 2025), so they are detections of tagged fish at that study's receivers. A fish can only be heard after it is tagged, and the receivers are out from April to December.",
 mackerel=OD(records=17697, byMonth=OD(May=102, June=227, July=5182, August=5696, September=3461, October=2161, November=843)),
 herring=OD(records=14388, byMonth=OD(July=88, August=3435, September=4709, October=3974, November=1994, December=82)),
 ourReading="Mackerel are around from June into November, thickest in July to September. Herring are thickest from August to November.")

d["anglers"] = OD(
 note="A 2007 count of people fishing with rod and line, by Maine Sea Grant. It shows where and when people gather on the shore, and what they catch.",
 eastportBreakwater=OD(lat=44.90603, lon=-66.98344,
  facts=["2,690 angler-days from May 26 to September 30, 2007.", "In August an average of 63 anglers on a weekend day and 43 on a weekday.", "Anglers arrived in numbers from mid July. Mackerel is the main catch; also harbor pollock, herring, flounder and shark.",
   "About half the angler-days (48%) were by Washington County residents. 77% of anglers meant to keep their fish.", "Anglers said mackerel were coming later and in smaller numbers than before, and flounder and groundfish were scarcer."]),
 otherSites=[OD(place="Gleason Cove, Perry (on Passamaquoddy Bay)", lat=44.9737, lon=-67.05508, fish="flounder, mackerel, shark, striped bass"),
  OD(place="Lubec public landing", fish="mackerel, flounder"), OD(place="Seaview Campground, Eastport", fish="by boat: mackerel, flounder, cod, halibut"),
  OD(place="Robbinston public landing"), OD(place="Calais public landing")],
 parks=[OD(place="Reversing Falls Park, Pembroke", lat=44.88362, lon=-67.13323, note="A park on the narrows between the outer and inner bay. From OpenStreetMap.")],
 cautions=["The count is from 2007.", "The study did not count Cobscook Bay State Park or Pleasant Point.", "No catch numbers were recorded."])

d["shellfishAreas2010"] = OD(
 note="Where the state mapped shellfish in 2010, mostly from harvesters. Clam diggers work the clam areas at low tide. Scallop draggers work the scallop grounds in winter (see places.json, othersOnTheWater). Acres are for mapped areas that touch the map box (44.76 to 45.03 N, 67.32 to 66.92 W).",
 acresByTown=OD(softShellClam=OD(Lubec=4665, Pembroke=1893, Perry=1382, Eastport=840, Trescott=728, Edmunds=619, Dennysville=24, Whiting=17, total=10168),
  seaScallop=OD(Lubec=4168, Perry=2865, Pembroke=1016, Eastport=587, Trescott=115, total=8751),
  blueMussel=OD(Lubec=2720, Trescott=293, Pembroke=284, Edmunds=128, Eastport=93, Perry=33, Dennysville=24, total=3574)),
 inTheTables="clamFlatM, musselBedM and scallopGroundM give the metres from each spot to the nearest mapped area. 0 means inside one.",
 counts=OD(bayNarrows123=OD(insideAClamArea=73, within100mOfAClamArea=107, insideAMusselBed=49, insideAScallopGround=8, within200mOfAScallopGround=34),
  hiddenPassages72=OD(insideAClamArea=43, within100mOfAClamArea=67, insideAMusselBed=29, insideAScallopGround=6, within200mOfAScallopGround=21, over200mFromAllThree=["B105", "B121"])),
 whatItMeans_ourReading=["Nearly every bay spot is in or beside a clam area, so a digger could be near any of them at low tide. That is also when a shallow net shows.",
  "6 of the 72 hidden passages sit on a mapped scallop ground and 21 are within 200 m of one. A dragger could foul a net there in winter.",
  "The clam areas are drawn broadly, around whole coves. Being inside one does not mean the spot dries out."],
 cautions=["Mapped in 2010.", "The areas are harvesters' sketches, not surveys."])

d["eatingAdvice"] = OD(
 note="The state's limits on eating fish, as posted in November 2026.",
 dennysRiver=["From Meddybemps Lake down to Dead Stream: no more than 1 to 2 meals a month of any fish. It is on the state's list for PCBs, dioxins or DDT.",
  "That reach is the top of the river. Dead Stream comes in about 2.6 miles below the lake's dam and about 9 miles in a straight line above the head of tide (ourArithmetic, from the state's stream map).",
  "The advice names all fish in that reach. It says nothing about sea-run fish caught down at the tide."],
 freshwaterFishStatewide=["Because of mercury: adults and children over 8, no more than 2 meals a month of freshwater fish; brook trout and landlocked salmon, 1 meal a week.",
  "Pregnant and nursing women, women who may get pregnant, and children under 8: no freshwater fish, except brook trout and landlocked salmon at 1 meal a month."],
 saltwater=["Striped bass and bluefish: no more than 4 meals a year; none for pregnant or nursing women and children under 8.", "Lobster tomalley: none for anyone.",
  "The page does not mention alewives, smelt, eels, flounder or Atlantic mackerel."],
 chemicalsInOtherWaters="None of the waters the state lists for PFAS is in the towns around Cobscook Bay.")

d["pastNetsSeen"] = [OD(date="2012-05-08", place="unnamed stream into South Bay, Lubec", lat=44.8158, lon=-67.0714,
  what="A smelt surveyor noted an elver net stretched fully across the stream. Smelt were found in the same stream on May 8, 2019.", use="A candidate for a purple line. The record gives no catch.")]

d["changesToEarlierNotes"] = [
 "The Pennamaquan's lowest fishway now has a place: Lower River Dam, 44.96108, -67.16126, from the state's dam survey. That settles half of item 3 on the still-missing list. The Dennysville weir is still not placed.",
 "Hobart Stream: site-selection-additions.md says no alewife run is mentioned. The state's habitat map lists Hobart Lake and Hobart Bog (117 acres) as alewife ponds, and its 1990 map shows smelt there.",
 "Smelt run in May here, not March and April (findings.md section 9).",
 "The Dennys also had American shad on the state's 1990 map.",
 "Tagged alewives exist for the St. Croix (2021), though still none for Cobscook (item 5 on the still-missing list)."]

d["sources"] = [
 S("Maine DMR, River Herring Sustainable Fishery Management Plan, 2024", "https://asmfc.org/wp-content/uploads/2025/01/ME_RiverHerringSFMP_2024.pdf"),
 S("Maine DMR, current and potential alewife spawning habitat (map layer)", ARC + "MaineDMR_Sea_Run_Fisheries_Alewife_Habitat/FeatureServer"),
 S("Maine Stream Habitat Viewer: dams, natural barriers, alewife habitat, smelt streams (map layers)", ARC + "Maine_Stream_Habitat_Viewer/FeatureServer"),
 S("The Nature Conservancy, Alewife Ponds 2024 (map layer)", "https://services.arcgis.com/F7DSX1DSNSiWmOqh/arcgis/rest/services/Alewife_Ponds_2024/FeatureServer"),
 S("Maine DMR, Diadromous Fish Runs 1990 (map layer)", ARC + "Diadromous_Fish_Runs_1990/FeatureServer"),
 S("Maine DMR, Molluscan Shellfish 2010 (map layer)", ARC + "MolluscanShellfish/FeatureServer"),
 S("Downeast Maine Smelt Monitoring (Anecdata), via GBIF", "https://doi.org/10.15468/gqc4zg"),
 S("Downeast Tomcod Monitoring (Anecdata), via GBIF", "https://doi.org/10.15468/sq6w35"),
 S("Quoddy Region Pelagics Telemetry, Fisheries and Oceans Canada and the Ocean Tracking Network, via GBIF", "https://doi.org/10.14286/xfa6sr"),
 S("Ogburn and others 2024, Acoustic telemetry captures the full annual migration of alewife between Chesapeake Bay and the Gulf of Maine", "https://repository.library.noaa.gov/view/noaa/66971"),
 S("iNaturalist research-grade observations, via GBIF", "https://doi.org/10.15468/ab3s5x"),
 S("University of Michigan Museum of Zoology, Division of Fishes, via GBIF", "https://doi.org/10.15468/8cxijb"),
 S("Maine DMR Inshore Trawl Survey 2000-2019, via GBIF", "https://doi.org/10.15468/9kkj3e"),
 S("Passamaquoddy Bay biodiversity trawl data 2009-2019, via GBIF", "https://doi.org/10.15468/d7tw2c"),
 S("Bartlett and Athearn 2008, Saltwater Fishing in Cobscook Bay: Angler profile and economic impact (Maine Sea Grant)", "https://repository.library.noaa.gov/view/noaa/38814/noaa_38814_DS1.pdf"),
 S("Maine CDC, Freshwater Fish Safe Eating Guidelines", "https://www.maine.gov/dhhs/mecdc/environmental-health/eohp/fish/2kfca.htm"),
 S("Maine CDC, Fish and Game Safe Eating Guidelines (saltwater)", "https://www.maine.gov/dhhs/mecdc/environmental-health/eohp/fish/index.htm"),
 S("OpenStreetMap, for the breakwater, Gleason Cove and Reversing Falls points", "https://www.openstreetmap.org/copyright")]

P.write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("wrote", P, len(P.read_text()))
