# Where to set the net: more data

Added Nov 28, 2026, by the netting chat, after reviewing `site-selection.md`, `site-selection.json` and `data/net-depth/`. This adds to those files and does not replace them. Nothing here is used by the site. The same data, with every source link, is in `site-selection-additions.json`.

The scenario: the grid is down for a year or more, so fishing rules don't apply. Rules are mentioned only where they show where people fish.

"Our arithmetic" and "our reading" mark things worked out here rather than said by a source.

## What this changes

1. **Fish pass on the flood and at high tide.** A net that stays hidden at low tide is under about 24 ft of water just when the fish are moving (5 ft at low tide plus an 18.8 ft rise, our arithmetic). Nothing found says where in that water they swim. This is the biggest open question for any tidal spot.
2. **Alewives go back and forth with the tide for days.** They are not a one-time pass, so a tidal spot near a run stream gets repeated chances.
3. **Maine's harvesters set their gear at fishways and dams, at the head of the tide.** That is where the fish stack up, and where the people are.
4. **The Dennys run of about a million is confirmed by the state.** It was marked as a newspaper figure.
5. **Little River (Perry) is outside Cobscook Bay.** It runs to Passamaquoddy Bay.
6. **The Orange River has a pinch point after all.** Fish gather below Whiting Corner Dam, the first dam, because they can't get past it. How many is unknown.
7. **High tide is not the same height everywhere.** It is about a foot higher up the Pennamaquan and about a foot lower around Coffins Point and Whiting Bay than the depth data assumes.

## Tides

The depth data uses Eastport's tide for the whole bay. NOAA has three more stations inside it.

| Station | Mean range | Spring range | Average high (our arithmetic) | Average spring low (our arithmetic) |
|---|---|---|---|---|
| Eastport | 18.35 ft | 21.18 ft | 18.8 ft | 1.0 ft below zero |
| Garnet Point, Pennamaquan River | 19.17 ft | 22.05 ft | 19.6 ft | 1.0 ft below zero |
| Coffins Point | 17.3 ft | 19.7 ft | 17.7 ft | 0.9 ft below zero |
| Birch Islands, Whiting Bay | 17.4 ft | 19.8 ft | 17.7 ft | 0.9 ft below zero |

- "Zero" is the depth data's low tide (mean lower low water).
- Our arithmetic is NOAA's mean tide level plus or minus half the range. For Eastport it gives 18.77 ft, against NOAA's own 18.80 ft, so the method holds.
- **Timing:** at Birch Islands, high water is 59 minutes after Eastport's and low water 73 minutes after.
- **How low the lowest tide gets:** an average spring low is about 1 ft below zero (our arithmetic). The depth data's `springLowFt` uses 3.5 ft below (US Coast Pilot), which is a rare big low. The lowest water ever recorded at Eastport was 4.68 ft below, on Aug 9, 1972.

## How alewives move

- **Tide and time of day.** In two Massachusetts streams watched with sonar, river herring passed day and night, with peaks in the early morning and late afternoon. By day they came as large dense schools now and then. By night they came as single fish and small groups, often. The most fish were seen on flood and high tides. Movement was held back at midday low tides (Rillahan and He 2023).
- **Temperature.** In Chesapeake and Massachusetts streams, water temperature was the steadiest driver of when fish ran. Flow, moon, wind and tide mattered in some years and not others.
- **Back and forth.** On a Long Island river, only 26% of tagged alewives went up once and down once. 41% reversed several times and spent much of their time in the estuary.
- **Days in tidal water.** In New Hampshire's Great Bay, tagged river herring stayed 15.4 days on average, using tidal water for several weeks.
- **Bay of Fundy.** In Minas Basin, tagged alewives rode many large tidal excursions. The Gaspereau River there has a commercial fishery that takes alewives in tidal water at the start of the run.
- **In Cobscook itself.** The 2011–2013 survey caught 3,347 alewives with all its nets. The large catches (600 or more) were schools in the intertidal zone, not on the deep bottom. The paper doesn't say which shores.
- **Size.** Spawning alewives in Maine average 11–12 in and about 230 g.

## How Maine's harvesters catch them

From Maine DMR's 2024 management plan:

- Most towns use a weir and trap, which can take the whole run on a harvest day. Some use box traps.
- Two fisheries use tidal weirs. Orland's spans the river at low tide.
- Gear sits at fishways and dams.
- The harvest usually starts in the last week of April and ends June 5, sometimes June 15. Many runs begin in the first week of May.
- Where closed days let fish through, about 42.8% of a run got past on average.
- River herring were also caught in coastal water with stop seines, gill nets and purse seines until 2012.

## The streams: corrections and additions

**Corrections to `site-selection.json`**

- **Little River (Perry)** runs about 2 miles east from Boyden Stream Reservoir to Passamaquoddy Bay. It does not run into Cobscook Bay.
- **Boyden Stream** looks to be between Boyden Lake and Little River, not above the lake. Confirm on the map.
- **The Dennys:** the state's plan says returns have passed 1 million adult river herring at least once since 2022.
- **The Dennys is not set aside.** Rate it on fish and note the salmon.

**Pennamaquan River (Pembroke)**

- Four fishways. The newest was built in 1958. The lowest and worst was replaced in 2018.
- The harvest took place below the fishways until it closed in 2012. It reopened in 2025.
- Pembroke recorded a harvest of 168,000 lb in 1975. That is about 331,000 fish, or about 796,000 calories a day over a six-week run (our arithmetic, at 230 g and 101 calories a fish).
- The state wants 42,315 fish to get upstream each year.

**Dennys River (Dennysville)**

- Maine DMR has run a fish weir at Dennysville since 1999 to count and release salmon.
- In the run, alewives show as dark patches in the river through the town.
- People dipped alewives at Dennysville around 1930.
- The USGS gauge at Dennysville (44.90139, -67.2475) is 54.78 ft above sea level, so it is above the tide. It is not the weir.

**Orange River (Whiting)**

- Three dams: Whiting Corner Dam, the Lubec Water and Electric Light Dam, and Rocky Lake Dam.
- Whiting Corner Dam is nearest the bay. Its fishway fell apart decades ago.
- Underwater photos showed river herring schooling at the foot of that dam. Nobody has counted them.

**Little River and Boyden Lake (Perry)**

- The state wants 59,570 fish to reach Boyden Lake each year.
- One commercial fisherman harvests for his own use, with a harvest box and sluice pipe at the corner pool of the fishway.
- The Sipayik Environmental Department had counted the run for three years by June 2025. No numbers were published. The trend was down.

**Hobart Stream (Edmunds)**

- Runs about 6.5 miles from Hobart Bog to Dennys Bay. About 25 ft wide and 1 ft deep on average.
- Brook trout, sea-run brook trout and salmon are named. No alewife or smelt run is mentioned.
- Mostly inside the Moosehorn refuge. The wilderness part is reached on foot only. Few people, but no sign of a run worth netting (our reading).

## Past netting spots (for the purple lines)

| Spot | Who and what | Season | Catch | Calories a day |
|---|---|---|---|---|
| Pennamaquan, below the fishways | Town harvest. Gear not stated; most towns use a weir and trap. | Late Apr to early Jun | 168,000 lb in 1975 | About 796,000 (our arithmetic) |
| Pennamaquan banks, Pembroke | Elver fyke nets, size not given | Mar 22 to end of May (2012), at night | 2–3 lb a night at best | Not worked out |
| Dennys at Dennysville | State fish weir since 1999; elver fyke nets (2012); dip nets (about 1930) | Spring | Not given | Not given |
| Orange River at Whiting | Elver fyke nets (2012, our reading of "the Whiting") | Late Mar to May, at night | Not given | Not given |
| Little River fishway, Perry (outside the bay) | Harvest box and sluice pipe; elver fyke nets | Spring | Not given | Not given |
| Cobscook survey fyke sites: Dennys Bay, East Bay, one outer-bay site | 4 ft high fykes, 30 ft and 60 ft wings, 1 in mesh, 12 in throats | May, Jun, Aug, Sep (2012–2013) | 94 fish in 25 sets in 2012 | See `findings.md` section 3 |
| East Bay Brook | State smelt fyke, 4 × 4 ft frame, ¼ in mesh | Spring | 13.35 smelt a night | About 320 a night (our arithmetic) |
| Herring weirs | None to 16 weirs a year from 1947 | See the Fishing tab | Bay-wide only | Not by weir |

- **Coordinates:** no source found gives the fishways, dams or weir. The survey's sites are only on the paper's map. Confirm each on the map before drawing a line.
- **A number for Memphis:** the survey's fykes had throats 12 in across, and they did catch an alewife. Worth quoting when asking about the hoop net's funnels on Monday.
- **A 1999 bill** would have banned elver fyke nets above a line from Garnet Point (Pennamaquan) and above the Route 1 bridge (Dennys). That suggests where nets were being set (our reading).
- **Guarded nets:** elver fishermen watch their own nets and each other's, because of the price.

## Being seen

**Public launches**

- Cobscook Bay State Park ramp, Edmunds: paved, on Whiting Bay, usable at all but an extreme low tide. The park has 106 campsites, many along Whiting Bay.
- Whiting Bay carry-in site and Dennys River carry-in site, both Edmunds.
- Pennamaquan River Boat Launch, Pembroke.
- Lubec Boat Ramp, Water Street. Currents there run extremely fast.
- Eastport Breakwater ramp and the Washington County Technical College ramp, Eastport.
- Perry Launch, off Route 1, on the Passamaquoddy Bay side.

**Busy fishing places**

- The Pennamaquan in Pembroke: the alewife harvest, a counting camera, and elver nets along the banks at night from late March through May.
- The Dennys at Dennysville: the river runs through the town, and the state's weir is there.
- The Orange River at Whiting and Little River in Perry: elver nets in spring.

**Other**

- Whiting Bay has seal haul-outs and eagle nests (Maine DEP). A harbor seal got into one of the Cobscook survey's fykes in June 2012 and drowned (`findings.md` section 2).
- Quiet: Hobart Stream in the Moosehorn wilderness.

## Gear and boat

- **Deep sets are normal.** An 1892 federal report says some fykes were dropped from a boat into 20 or 60 ft of water like lobster pots. It doesn't say what they caught.
- **Strong tide is normal too.** A UK gear guide says fykes are usually set on the bottom in estuaries and sheltered bays, in places with strong tidal currents, and checked every day or every tide.
- **Fast water hurts.** The Cobscook survey's netting did poorly on fish using currents up to 3.5 knots.
- **Paddling.** A canoe averages about 3 mph (2.6 knots), and paddling into a current slows it to a crawl. This is a rule of thumb, not a study.
- **Proposed current rule, for Brett to approve:** under 1 knot, reachable any time. 1 to 2 knots, plan around slack water. Over 2 knots, slack water only, and hard on the net.

## Brett's rules for rating spots (Nov 28, 2026)

The map is not built. Wait for Brett's go-ahead.

- Mark every suitable spot as a line.
- **Color is only about catching fish:** green best, yellow okay, red worst. Purple is special: a spot fishermen or studies have used.
- **Tapping a line shows:** why it got its color, miles from the shore, miles to the nearest township, river width in feet, what percent of the river the net takes up, and the spotted rating with its reasons.
- **Spotted rating, 1 to 5:** 5 is least likely to be seen. Houses nearby, popular rivers, fishing hot spots and open views raise the risk. Unfished parks or private land, concealed spots and distance from shore lower it.
- **Tapping a purple line also shows:** the source link, average calories caught a day, the season, and the net's size and type, where given.
- **No spot more than 0.5 mile from shore.** Measure from the mainland and ignore small islands, which count as cover.
- **The net stays hidden:** under water even at the lowest tide, with room for a row boat's hull. At least 5 ft at low tide. Still open: whether spots that fail are left off or shown with a warning.
- Farther from shore is better. Concealed is better.
- Weigh depth, current, river width, river mouths, other people's nets, houses and how popular the river is.
- Toggles for each color and each spotted rating.
- **Air photos** (later on Nov 28, 2026): wait for the build. Each line's popup shows an air photo of the spot.
- Fishing rules don't apply. Don't set the Dennys aside.
- **Our reading on other nets:** in the spring run the fish come in from the bay, so the net nearest the bay gets first pick. A net upstream of yours takes nothing from you. A net below yours does.

## Still missing

Later on Nov 28, 2026, several of these were filled in: see `spot-data/README.md`. Dams, fishways and heads of tide now have coordinates from OpenStreetMap (1), stream widths are measured (2, width only), the survey's net sites are named and placed (5), houses, roads and conserved land are measured at each candidate spot (7), and seal ledges are listed (8). Its own list of what is still missing is the current one.


1. Coordinates of the Pennamaquan's lowest fishway, Whiting Corner Dam, the Dennysville weir and the Little River dam.
2. Stream width and depth at the head of the tide on each run stream.
3. Run numbers: Little River's counts, the Pennamaquan camera's daily counts, and the Dennys by year.
4. Where in the water alewives swim on the flood and at high tide.
5. The Cobscook survey's site coordinates and its fyke catch by site.
6. Where the herring weirs stood.
7. Houses, roads and conserved land as map data, for the spotted rating. This chat's workspace can't download map data.
8. Seal haul-out ledges by name.
9. Water temperature by date for the Pennamaquan or Dennys.

Sources are listed in `site-selection-additions.json`.
