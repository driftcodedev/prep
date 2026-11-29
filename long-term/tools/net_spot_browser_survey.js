// How the elevation-survey and chart readings behind data/netting/spot-data/ were taken, 2026-11-28.
//
// Like tools/net_spot_browser.js, this ran as JavaScript in a browser tab, because this workspace
// can't reach map servers. Only small result tables were carried back, each checked with a count and
// a sum: raw/stream_sections_raw.txt, raw/stream_profiles_raw.txt, raw/stream_profile_points_raw.txt,
// raw/chart_features_raw.txt, raw/chart_spots_raw.txt and raw/chart_depth_raw.txt. They are the
// inputs of tools/build_stream_beds.py and tools/build_chart_data.py. This file records the method
// so it can be run again; it is not loaded by the site.
//
// Inputs loaded into the page first: ST, the 229 rows of stream-stations.csv as
// {si, name, head, u, lat, lon, w} (stream index, name, upstreamM of the head of tide, upstreamM,
// lat, lon, widthFt); BAY, the 123 rows of bay-narrows.csv as {lat, lon, b, a, c} (lineBearingDeg,
// toBankA_m, toBankB_m). Metres on a flat grid: KX = cos(44.9 deg) * 111320 per degree of
// longitude, KY = 111132 per degree of latitude.
//
// ---------------------------------------------------------------------------------------------
// 1. Elevation: the USGS 3DEP service, one height for each point asked.
//    The service answers at most 1,000 points a request and sometimes fails, so ask 900 at a time
//    and try again on a failure. A reply shorter than the request is an error, not "no data".
// ---------------------------------------------------------------------------------------------
const DEM = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples';
async function GS1(pts) {            // pts: [[lon, lat], ...]
  const body = new URLSearchParams({
    geometry: JSON.stringify({ points: pts, spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryMultipoint', returnFirstValueOnly: 'true',
    interpolation: 'RSP_BilinearInterpolation', f: 'json' });
  const r = await fetch(DEM, { method: 'POST', body }).then(r => r.json());
  if (r.error) throw new Error(JSON.stringify(r.error));
  const out = new Array(pts.length).fill(undefined);
  for (const s of r.samples) out[s.locationId] = (s.value === 'NoData' || s.value == null) ? null : +s.value;
  if (out.some(v => v === undefined)) throw new Error('short reply');
  return out;                        // metres above NAVD88
}
async function GS(pts) {
  const v = [];
  for (let k = 0; k < pts.length; k += 900) {
    let r = null;
    for (let a = 0; a < 5 && !r; a++) {
      try { r = await GS1(pts.slice(k, k + 900)); } catch (e) { await new Promise(q => setTimeout(q, 1500 + a * 1500)); }
    }
    if (!r) throw new Error('elevation request failed');
    v.push(...r);
  }
  return v;
}
// Which survey a point comes from: the reply's "resolution" is 1 for the 2021-22 Maine Midcoast
// survey (1 m cells) and about 0.00003 degrees for the 2010 survey. The catalogue row behind a
// reply's rasterId (.../ImageServer/query?objectIds=...&outFields=*) names the survey and its dates.

// ---------------------------------------------------------------------------------------------
// 2. A line across the stream at each station (raw/stream_sections_raw.txt).
// ---------------------------------------------------------------------------------------------
// The stream's direction at a station runs from the nearest station below it to the nearest above,
// within 150 m along the stream (or the nearest one at any distance). Three lines are tried: square
// to that direction, and 30 degrees either way. The one station with no neighbour (Cathance Stream)
// gets twelve, every 15 degrees.
// A line reaches half the mapped width plus 30 m each way (160 m at most), with a reading every
// 1.5 m where the stream is 40 m wide or less, every 2 m up to 90 m, and every 3 m beyond.
const MHW = 2.70;                    // Eastport's average high water, metres above NAVD88
function mkLine(s, bearingDeg) {
  const Wm = s.w * 0.3048, Lh = Math.min(160, Wm / 2 + 30), sp = Wm <= 40 ? 1.5 : (Wm <= 90 ? 2 : 3);
  const n = Math.floor(Lh / sp), r = bearingDeg * Math.PI / 180, ux = Math.sin(r), uy = Math.cos(r), pts = [];
  for (let k = -n; k <= n; k++) pts.push([+(s.lon + ux * k * sp / KX).toFixed(6), +(s.lat + uy * k * sp / KY).toFixed(6)]);
  return { pts, sp, n };
}
function summarise(z, sp, n) {       // z: the heights along one line
  let im = -1, zm = 1e9;
  for (let i = 0; i < z.length; i++) if (z[i] != null && z[i] < zm) { zm = z[i]; im = i; }
  if (im < 0) return null;
  const run = lim => {               // the stretch around the lowest point that stays under lim
    let a = im, b = im;
    while (a > 0 && z[a - 1] != null && z[a - 1] < lim) a--;
    while (b < z.length - 1 && z[b + 1] != null && z[b + 1] < lim) b++;
    return [a, b];
  };
  const flat = run(zm + 0.05), high = zm < MHW ? run(MHW) : null, three = run(zm + 0.914);
  const open = r => r[0] === 0 || r[1] === z.length - 1;      // ran off the end of the line
  let a = im, b = im;                // the stretch that stays smooth: under 1.2 cm between readings
  while (a > 0 && z[a - 1] != null && Math.abs(z[a - 1] - z[a]) <= 0.012) a--;
  while (b < z.length - 1 && z[b + 1] != null && Math.abs(z[b + 1] - z[b]) <= 0.012) b++;
  const bank = (i0, step) => {       // the highest ground within 15 m beyond an end of the 3 ft stretch
    let mx = -1e9;
    for (let k = 1; k * sp <= 15; k++) { const j = i0 + step * k; if (j < 0 || j >= z.length || z[j] == null) break; if (z[j] > mx) mx = z[j]; }
    return mx < -1e8 ? null : mx;
  };
  return { lowest: zm, flat: (flat[1] - flat[0]) * sp, smooth: (b - a) * sp, offset: ((flat[0] + flat[1]) / 2 - n) * sp,
           widthHigh: high ? (high[1] - high[0] + 1) * sp : 0, openHigh: high ? open(high) : false,
           widthThree: (three[1] - three[0] + 1) * sp, openThree: open(three), bankA: bank(three[1], 1), bankB: bank(three[0], -1) };
}
// The line kept is the narrowest at high water among those whose high-water stretch does not run
// off the end; failing that, the narrowest 3 ft stretch that does not run off; failing that, the
// square one. Each kept line is written as:
//   bearing, which line (0, 1, 2; 3 for the twelve-way station), spacing in dm, lowest in cm,
//   flat, smooth, offset, widthHigh, widthThree in dm (a width is negative when it ran off the line),
//   bankA, bankB in cm (x when none).

// ---------------------------------------------------------------------------------------------
// 3. The height along each stream (raw/stream_profiles_raw.txt, raw/stream_profile_points_raw.txt).
// ---------------------------------------------------------------------------------------------
// The line is the USGS National Hydrography Dataset flowline carrying the stream's name:
//   https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6/query
//   with a box 0.035 degrees of latitude either side of the head of tide, outFields gnis_name,
//   returnGeometry=true, outSR=4326, geometryPrecision=6.
// NHD names: Dennys River, Pennamaquan River, Wilson Stream, Orange River, East Stream, Hobart Stream,
// Little River, Burnt Cove Brook, Crane Mill Brook, Cathance Stream.
// NHD lines are drawn downstream. Starting from the vertex nearest the head of tide in
// stream-stations.csv, walk against the drawing direction, stepping to the named segment that ends
// where this one starts (the longest, if more than one), for 1,600 m; and with it for 300 m.
// (Hobart Stream starts from its lowest station, 500 m above the head of tide. Cathance Stream starts
// from its one station and has no downstream part.)
// Every 10 m along that line, 11 points are read across it, 3 m apart (15 m each side), and the
// lowest is kept. Values are written in cm above NAVD88. A point every 100 m gives where the line runs.

// ---------------------------------------------------------------------------------------------
// 4. NOAA's charts (raw/chart_features_raw.txt, raw/chart_spots_raw.txt, raw/chart_depth_raw.txt).
// ---------------------------------------------------------------------------------------------
// Service: https://encdirect.noaa.gov/arcgis/rest/services/encdirect/enc_harbour/MapServer
// Each layer asked with: where=1=1, geometry=-67.25,44.78,-66.96,44.99 (envelope, inSR=4326),
// spatialRel=esriSpatialRelIntersects, outFields=*, returnGeometry=true, outSR=4326,
// geometryPrecision=6, in pages (resultOffset, resultRecordCount) while exceededTransferLimit is set.
// Layers used, by id:
//   98, 155  Fishing_Facility line and area        33, 99, 156  Obstruction point, line, area
//   34  Underwater_Awash_Rock point                 35  Water_Turbulence point
//   36  Wreck point                                 58  Pile point
//   71  Seabed_Area point (bottom notes)            200 Seabed_Area (ledges that cover and uncover)
//   74  Weed_Kelp point                             87, 88  Bridge line, Cable_Overhead line
//   138 Shoreline_Construction area                 154 Caution_Area
//   196 Marine_Farm_Culture area                    219 Coverage area
//   227 Depth_Area (DRVAL1, DRVAL2 in metres)       76  Sounding point (depth in the geometry's z)
// The approach-scale service (enc_approach) has nothing in the box.
//
// For each spot (the bay spot's point, or the stream station's point), on the flat grid:
//   rock: distance to the nearest rock and its WATLEV; rocks within 100 m and 250 m.
//   ledge: distance to the nearest ledge polygon's edge, 0 if inside one, capped at 500 m.
//   weir: distance to the nearest fishing-facility line or area edge, capped at 5,000 m.
//   obstruction: nearest obstruction point, line or area edge, capped at 2,000 m (the weirs are also
//     drawn as obstructions, so this is often the same distance as the weir).
//   wreck, pile: nearest point. bottom note: nearest Seabed_Area point and its NATSUR.
//   depth band: DRVAL1 and DRVAL2 of the Depth_Area polygon holding the point.
//   sounding: the nearest Sounding point and its depth, when within 300 m.
// For a bay spot, along its line across the passage (from toBankB_m behind the point to toBankA_m
// ahead, toward lineBearingDeg, a sample every 3 m): the share of samples inside a ledge polygon,
// the share inside a drying depth band (DRVAL1 below 0), the deepest band touched, and the number of
// rocks within 25 m of any sample.
// A stream station counts as on the charts when it lies inside a Coverage polygon.

// ---------------------------------------------------------------------------------------------
// 5. The line across each bay spot (raw/bay_lines_raw.txt), 2026-11-28 and 29.
// ---------------------------------------------------------------------------------------------
// For each row of BAY: points along lineBearingDeg through the spot, from 60 m behind bank B
// (-toBankB_m - 60) to 60 m past bank A (toBankA_m + 60), every 2 m, or every 3 m where that
// line is longer than 300 m. 14,537 points in all, read with GS() above. Heights are rounded to cm.
// Kept for each line:
//   the lowest and the highest reading between the two mapped banks, and where the lowest is;
//   the lowest reading on the whole line, and where;
//   going out each way from the lowest point between the banks, the first reading at or above
//     2.70 m NAVD88 (Eastport's average high water), and the highest reading within 15 m and 30 m
//     beyond it, less 2.70 m;
//   every run of four or more readings in a row at exactly the same cm. The survey lays water flat,
//     so such a run is water, and its height is the tide when that strip was flown;
//   the metres of readings between the banks at or above 2.70 m (the ABOVE list in
//     tools/build_bay_lines.py).
// Check: 123 entries, 1,890 whole numbers adding up to 176557, and 126 x.

// ---------------------------------------------------------------------------------------------
// 6. People, roads, weed, weirs, wind and tracks (raw/people_raw.txt, raw/roads_weed_raw.txt,
//    raw/state_weirs_raw.txt, raw/wind_trails_raw.txt), 2026-11-28, in Chrome.
// ---------------------------------------------------------------------------------------------
// SP is the 352 spots in order: the 123 bay rows, then the 229 stream stations.
// All ArcGIS layers were asked in pages with where=1=1 and an envelope (inSR=4326, outSR=4326).
//
// Census blocks: https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/12
//   fields GEOID, POP100, HU100, AREALAND, AREAWATER, with geometry. For each spot and each radius
//   (800 m, 1,600 m): lay points 80 m apart over the circle, count the points in each block, and
//   add up count x (points of the block inside the circle / points in the whole block), the whole
//   block being counted on the same 80 m grid. (The Census API itself now needs a key, so the
//   block-group housing table came from Esri's copy:)
// Block groups: https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/USA_Census_2020_DHC_Housing_Units/FeatureServer/4
//   where GEOID like '23029%': P0010001 residents, H0010001 housing units, H0030002 occupied,
//   H0030003 vacant, H0050006 vacant for seasonal, recreational or occasional use.
//   A spot's block group is the one holding its point.
// Maine layers are under https://services1.arcgis.com/RbMX0mRVOFNTdLzd/arcgis/rest/services/ :
//   Maine_E911_Addresses_Feature/FeatureServer/0   address points. Dropped by place type: vacant
//     lots, parking, cemeteries, towers, parks, utilities, boat landings, airports, attractions.
//     Counted within 400, 800 and 1,600 m; nearest distance. No name or street address was kept.
//   Maine_E911_Roads_Feature/FeatureServer/0       road lines with class and who keeps them.
//     Nearest distance from the spot to any segment, capped at 3,000 m.
//   MaineDMR_Eelgrass/FeatureServer/2 (2010) and /3 (1997)   bed polygons with a cover class.
//     Distance to the nearest bed's edge (0 inside), capped at 1,000 m. For a bay spot, the share
//     of its line across the passage (a sample every 3 m between the banks) that lies inside a bed.
//   MaineDMR_Cobscook_Rockweed_Sectors/FeatureServer/10   sector polygons. The sector holding the
//     spot, or the nearest within 500 m.
//   MaineDMR_Herring_Weirs_2010/FeatureServer/0    weir points with a status. Only the position
//     and status were kept: the layer's name, address and phone fields are people's details.
// Wind: Iowa Environmental Mesonet, station EPM, 2001-01-01 to 2010-12-31, fields drct and sknt
//   (https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py, comma separated, missing as M).
//   Each reading with a speed is counted in its month; those at 5 knots or more and at 10 knots or
//   more are counted by direction, index = round(drct / 45) mod 8 (0 is north, going clockwise).
// Tracks and paths: Overpass API, way[highway~"^(track|path|footway|cycleway)$"] in the box
//   44.76,-67.30,45.02,-66.94, with geometry. Nearest distance from each spot to a track, and to a
//   path, footway or cycleway, capped at 2,000 m.
//
// The current direction and the open water upwind of each bay spot need no browser: they come from
// data/currents.json and the depth map's tiles, in tools/build_spot_extras.py.

// ---------------------------------------------------------------------------------------------
// 7. The same layers for the 114 narrow places of survey-narrows.csv, and sight lines from
//    address points for every spot (raw/narrows_layers_raw.txt, raw/address_views_raw.txt),
//    2026-11-28, in Chrome.
// ---------------------------------------------------------------------------------------------
// NS is the 114 rows of survey-narrows.csv in order. The line across each runs through its point
// along lineBearingDeg, from toWaterEdgeB_m behind it to toWaterEdgeA_m ahead.
// Flat grid as in tools/net_spot_browser.js: x = (lon + 67.32) * cos(44.895 deg) * 111320,
// y = (lat - 44.76) * 111132. All layers asked for the box lon -67.32 to -66.92, lat 44.74 to 45.04
// (the charts for -67.25,44.78 to -66.96,44.99, as before).
//
// Every reading below was first run on the 352 first spots and compared with their stored rows.
// What matched: block groups 352 of 352; addresses within 400, 800 and 1,600 m all but 9 spots
// (off by one address); nearest road, eelgrass, rockweed, weirs, tracks, chart features, chart depth
// and shellfish to within 1 m of rounding; bottom type all but the order of two units at 3 spots;
// island sizes 123 of 123.
//
// Census: as section 6, but the share of each block inside the circle is counted on one fixed grid
//   of points 20 m apart (2,273,549 points in the 492 blocks), not 80 m. Run on the first spots,
//   the 20 m count differs from their stored 80 m figures by a middle value of 0 to 1 and by 3 to 6
//   at one spot in ten; the largest gaps (50 to 65 residents) are in the towns, where blocks are small.
//   A spot's block group is the first twelve digits of the block that holds its point.
// Addresses: 4,719 points in the box; 258 dropped by place type as before (4,461 kept).
// Bottom: MGS_Coastal_Marine_Geologic_Environment_24K_Map_Data/FeatureServer/1 (field UNIT) and
//   MGS_Surficial_ICS_Map_Data/FeatureServer/10 (field POLYTYPE), both under the Maine services
//   address in section 6. The unit holding the point; if none holds it, every unit within 15 m.
// Shellfish: MolluscanShellfish/FeatureServer/1 (field SPECIES: Softshell Clam, Blue Mussel,
//   Sea Scallop). Distance to the nearest polygon's edge of each, 0 inside.
// Conserved land: OpenStreetMap (the "conserved" query of tools/net_spot_browser.js). For each end of
//   the line: the nearest area whose edge is within 150 m, or that holds the end.
// Mapped shore: OpenStreetMap coastline ways. For each end of the line, the nearest way and the
//   distance to it; a closed way is an island and its area is given.
// Drawn buildings and roads: OpenStreetMap buildings (5,819 in the box) and public roads (1,049 ways).
// Tracked vessels: https://coast.noaa.gov/arcgis/rest/services/MarineCadastre/AISVesselTransitCounts2024/MapServer
//   and ...2025, identify at the point (layers=all, tolerance=0); the pixel value, 0 where there is none.
//
// Lines of sight. Ground: terrain tiles (https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/x/y.png,
//   x 2564 to 2573, y 2945 to 2955; height = red * 256 + green + blue / 256 - 32768), read at the
//   nearest cell. Land cover: NLCD 2021 from the MRLC map service (GetMap, EPSG:3857, the box above,
//   1500 by 1588 pixels), classes told apart by colour: 41 leafy forest, 42 evergreen, 43 mixed, 11 water.
//   Target: the ground value at the spot plus 1 m. Viewer: the ground value at the address plus 1.7 m,
//   or at the road point plus 1.5 m. Along the straight line between them, a step every 10 m or less:
//   if the ground is above the line at any step, "hidden by ground". Otherwise add up the steps that
//   fall in forest (41, 42, 43) where the line is under 12 m above the ground: 30 m or more of that in
//   evergreen is "hidden by evergreens"; 30 m or more in any forest is "hidden by leafy trees only";
//   otherwise "with view". Viewers: every kept address point within 800 m, and a point every 25 m
//   along every MaineDOT public road (layer 52 of section 2's service: 967 pieces, 18,929 points)
//   within 800 m. The road with a view is the nearest such point with a view.
//   Bank cover: points 10 m apart within 100 m of the spot; land is anything but open water;
//   trees are classes 41 to 43.
//   This is new code, not the code of the first pass (which was not kept). Run on the first spots
//   with OpenStreetMap buildings, it agrees with the first pass on whether any building has a view
//   at 326 of the 352 spots. It counts more buildings than the first pass did (9,552 lines against
//   7,252), so the two passes' counts are not the same thing.
//
// ---------------------------------------------------------------------------------------------
// 8. NOAA's 2022 laser survey at 1 m (raw/lidar_profiles_raw.txt, raw/lidar_browser_sums.txt).
// ---------------------------------------------------------------------------------------------
// Files: https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NGS_CoastalMaine_Topobathy_2022_10422/
//   urllist10422.txt lists them. Each is a 5 km tile named for its north-west corner,
//   block01_01/2022_{east}e_{north}n_dem.tif: 5000 by 5000 cells of 1 m, NAD83(2011) UTM zone 19N,
//   32-bit floats in metres above NAVD88, -999999 where there is no reading, held in 64 by 64 cell
//   tiles packed with deflate. The page reads a file's header and tile table, then only the tiles a
//   line crosses, by byte range, and unpacks them with DecompressionStream("deflate").
//   The cell holding a point: column floor(E - tieE), row floor(tieN - N), tie point from the header
//   (tieE = east + 0.5, tieN = north - 0.5).
// Longitude and latitude to UTM: the Krueger series for GRS80, central meridian -69, scale 0.9996.
// For each line a reading every 1 m:
//   narrow places (N) and bay spots (B): from 60 m behind edge or bank B to 60 m past A;
//   stream stations (T): 100 m each way along lineBearingDeg of stream-sections.csv.
// 466 lines, 107,966 readings, 8,500 of them empty; 2,077 tiles read from 16 files, 13 MB in all.
// Nothing was saved on the computer.
//
// ---------------------------------------------------------------------------------------------
// 9. Air photos (photos/, spot-photos.csv).
// ---------------------------------------------------------------------------------------------
// Service: https://gis.maine.gov/image/rest/services/Coastal/orthoCoastalDownEastCoast2009/ImageServer
//   exportImage with bbox (UTM zone 19N metres) centred on the spot, bboxSR=26919, imageSR=26919,
//   size=480,353, format=jpg, bandIds=0,1,2. The box is 200 m wide or 1.6 times the line plus 80 m,
//   whichever is more (240 m for the six stream photos). identify on the service gives one date for
//   the whole set: August 25, 2009.
// Six photos at a time were laid out on the page with the line drawn on top, and the page was
// captured. tools/build_spot_photos.py holds what each shows and builds the same link for any spot.
//
// ---------------------------------------------------------------------------------------------
// 10. How the tables left the browser.
// ---------------------------------------------------------------------------------------------
// Earlier tables were copied out by hand. These were too long for that, so the page packed the text
// with CompressionStream("deflate"), drew the bytes as a grid of black and white squares 2 pixels
// wide (8 pixel margin, first row and column alternating, then ten bytes of header: C1 A7, frame
// number, frame count, length, CRC-32), and the screen capture of that grid was read back here and
// checked against the CRC. The mouse pointer has to be parked in a corner first: it spoils a frame.
