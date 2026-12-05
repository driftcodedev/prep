# To do: find homes with solar panels from air photos

**Status: not started.** Brett asked for these notes on Dec 5, 2026. He didn't want to spend the
time then and may ask for it later. Don't start until he does.

When Brett says something like "the solar panel photo scan", "the air photo thing" or "the 7-hour
solar job", this is it.

## The goal

A list of the homes around Cobscook Bay that have solar panels and are **not** known to be tied to
the power grid. Two steps:

1. Look at an air photo of every home dot and note which ones have panels.
2. Take out the ones that are grid-connected, using Berkeley Lab's Tracking the Sun file (Brett's
   idea, below). What's left is "panels, and not in the grid-connected list".

Nothing public lists home solar by address, and nothing records off-grid, so this is the only way
left that needs no records request. What was already checked is in `../README.md` under "Where home
solar was looked for".

## How long it takes

Timed on a sample of 12 dots on Dec 5, 2026, so these are rough.

| What | Dots | Time |
|---|---|---|
| Every home within 10 miles | 4,590 | about 7 hours |
| Only homes within 1 mile of the bay | 2,682 | about 4 hours |
| Rule of thumb | 1,000 | about 1½ hours |

Where the 7 hours comes from:

- **First look, about 5 hours.** 12 homes fit on one screen. One screen takes about 45 seconds
  (load, screenshot, look, write down). 4,590 ÷ 12 = 383 screens.
- **Second looks, about 2 hours.** On 3 of the 12 sample dots the pin sat on the road or driveway
  and the house was out of frame. Those need a wider view, 6 to a screen.

Dots by distance from the bay, to pick a smaller job:

| Within | 1 mi | 2 mi | 3 mi | 4 mi | 5 mi | 6 mi | 7 mi | 8 mi | 9 mi | 10 mi |
|---|---|---|---|---|---|---|---|---|---|---|
| Dots | 2,682 | 3,170 | 3,401 | 3,530 | 3,773 | 3,960 | 4,131 | 4,225 | 4,361 | 4,590 |

**What Brett has to do:** keep his computer on and awake with the Claude desktop app open the whole
time. The photos load through the app's built-in browser, not through Claude's own workspace, which
can't reach map servers. It will take several sittings.

## What it will and won't find

- **The photos:** Esri World Imagery. Around the bay it is satellite imagery, 30 cm a pixel, taken
  between April 18 and September 29, 2025 (checked with the service's own "identify" on Dec 5, 2026).
- **Shows clearly:** solar farms. The one in Pembroke (44.96378, -67.15015) and the one near East
  Machias (44.69293, -67.28393) are easy to see, row by row.
- **Should show:** a home's ground array, or a large array on a roof.
- **Probably won't show:** a few panels on a roof, panels under trees.
- **Won't show:** anything put in after the photo was taken.
- **Not tested against a known home system.** 44 Cobscook Drive, Perry got its solar in spring
  2026, after the photo. The other known solar houses have rounded pins, so the photo can't be
  matched to the house.
- **None of the 12 sample dots had panels.**
- **A photo can't say off-grid.** Record what is seen: "panels" or "possible", never "off-grid".
- **Better photos weren't found.** The state's orthophoto services for 2012 to 2022
  (gis.maine.gov/image, Regional/orthoRegional2012 to 2022, and the aggregate) have no data here.
  NAIP is 60 cm, too coarse. The 2009 coastal flight is older than most home solar.

## How to do it

This is the method that worked in the sample.

1. **Points.** The dots are in `../data/homes.json` (how to read it is in the file's `note`). Sort
   them closest to the bay first (`makeShoreDistance` in `../js/geo.js`), so stopping early still
   leaves a finished inner area.
2. **Open the built-in browser** on any World Imagery tile, for example
   `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/15/11779/10278`.
   No approval was needed for that site.
3. **Draw a grid of 12 homes** in that page with JavaScript: 4 across and 3 down, each cell 252 px,
   zoom 19 (a cell is then about 53 m across), a thin ring at the middle of each cell and a number
   in its corner. Each cell is a few `<img>` tiles from
   `.../World_Imagery/MapServer/tile/{z}/{y}/{x}` placed so the dot is at the middle:
   ```js
   const n = 2 ** z, fx = (lon + 180) / 360 * n;
   const s = Math.sin(lat * Math.PI / 180);
   const fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
   // tile (tx, ty) goes at left = cell / 2 + (tx - fx) * 256, top = cell / 2 + (ty - fy) * 256
   ```
   Wait for the images to load, then take one screenshot. At a 1024 × 768 view the screenshot comes
   back 800 × 600, which is about the photo's own detail.
4. **Write down each dot:** `none`, `panels`, `possible`, or `no house in frame`.
5. **Second pass.** `no house in frame`: zoom 18, 6 to a screen. `possible`: zoom 20, or the
   screenshot tool's zoom on that cell.
6. **Save as you go.** Keep the results in `../tools/source/solar-scan.tsv` (lat, lon, result, zoom,
   date looked) and commit every few hundred dots, so a break loses nothing and the next sitting
   knows where to start.
7. **Don't load outside code libraries in Brett's browser.** That was blocked on Dec 5, 2026. Plain
   page JavaScript and `<img>` tiles are fine.
8. **Privacy.** Keep positions and what was seen. No house numbers, road names or people's names,
   the same rule as the home dots.

## Putting it on the map

- A third group in **Every home**: "Solar panels seen", with its own pick and a color of its own,
  beside "Listed as a home" and "Kind not listed" (`../js/homes.js`, `HOMES` in `../data/plan.js`).
- The wording must say off-grid is unknown, the same as the "Solar, off-grid unknown" choice for
  listed houses.
- Say on the map when the photos were taken, and that small roof arrays are missed.
- Tests and `../README.md`, as for any other layer.

## Brett's idea: take out the grid-connected ones

Brett, Dec 5, 2026: of the panels found, don't show the ones already connected to the grid. Those
are the ones in Berkeley Lab's Tracking the Sun. What's left is a list of houses with panels that
aren't in Tracking the Sun, which are the ones that may be off-grid.

What is known about the file:

- It lists grid-connected home and small business solar, reported by utilities and state programs.
- **The public copy gives each system's zip code and city, not its street address.** Berkeley Lab
  holds addresses but doesn't publish them. Its guide says the zip code can be zip+4 "when
  applicable".
- It doesn't hold every system. Berkeley Lab says coverage differs a lot by state.
- Maine is in it. The 2024 edition (the newest on Dec 5, 2026) has one Maine file, 272,535 bytes,
  dated Feb 28, 2025:
  `https://oedi-data-lake.s3.amazonaws.com/tracking-the-sun/2024/state=ME/part-00003-975d0624-ef42-4442-a6b6-46e6cbd8f20b.c000.snappy.parquet`
- **It has not been opened.** Claude's workspace can't reach that server, and reading a parquet
  file in the browser needs an outside code library, which was blocked.

What that means for the idea:

- **House by house won't work from zip codes alone.** A zip code covers a whole town.
- **Check first whether Maine's rows carry zip+4.** A zip+4 is about one side of one road, which
  would be close enough to match a house found in the photos. This decides how well the idea works.
- **If there is only a 5-digit zip,** the most it can give is a count: "the photos found 9 homes
  with panels in Lubec, and Tracking the Sun lists 6 grid-connected systems there". That says
  roughly how many may be off-grid, not which ones. Install dates and sizes in the file might
  narrow it a little.
- **Not in the file is not proof of off-grid,** because the file misses some grid-connected
  systems. Label what's left "panels, not in the grid-connected list".

Steps when the time comes:

1. Brett downloads that one file and attaches it to the chat. That is the simple way around the
   two blocks above. Claude can then read it in its workspace (Python, `pyarrow`).
2. List its columns. Count the Maine rows, then the rows for the zip codes around the bay: 04628,
   04631, 04652, 04666, 04667, 04671, 04691, and the next towns out if needed.
3. See whether the zip codes are zip+4, and what the newest install date is.
4. Pick the matching rule from what the file allows, and tell Brett plainly which it is before
   building anything.

Other ways to tell grid-connected from off-grid, not tried:

- Each town office holds the applications for Maine's solar property tax exemption. Those name the
  property, but getting them needs a records request to each town, and they mix both kinds too.
- The power company knows which addresses have a meter. That isn't public.
