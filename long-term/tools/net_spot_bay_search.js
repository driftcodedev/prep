// The bay search on the USGS elevation survey, and where the depth map's depths came from, 2026-11-28.
//
// Like tools/net_spot_browser.js and tools/net_spot_browser_survey.js, this ran as JavaScript in a
// browser tab opened on https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer,
// because this workspace can't reach map servers. Nothing was saved to disk: the data stayed in the
// page, and only small result tables were carried back, each checked with a count and a sum
// (raw/depth_source_raw.txt, raw/survey_narrows_raw.txt, raw/survey_check_raw.txt). They are the inputs
// of tools/build_depth_source.py and tools/build_survey_narrows.py. This file records the method so
// it can be run again; it is not loaded by the site. Run the parts in order, each in the page's
// console; the long ones are written to run in the background and report through a status object.
//
// ---------------------------------------------------------------------------------------------
// 0. Grids.
// ---------------------------------------------------------------------------------------------
// G: the depth map's own grid, zoom 14 tiles 5132-5143 by 5895-5906, 3072 x 3072 cells of about
//    6.8 m. G.BED holds the one-byte depth codes of data/depth/v, read from the published site
//    (https://driftcodedev.github.io/prep/long-term/data/depth/v/{x}/{y}.png). Check: 2,181,837
//    cells with a depth, codes adding up to 146,275,392, the same as in the repo.
// S: the survey grid, zoom 15 pixels over the same box, 6144 x 6144 cells of about 3.4 m.
//    Survey cell (r, c) lies in depth cell (r >> 1, c >> 1).
//
// ---------------------------------------------------------------------------------------------
// 1. Where each depth came from (NOAA BlueTopo).
// ---------------------------------------------------------------------------------------------
// The ten BlueTopo files the depth map was built from are at
//   https://noaa-ocs-nationalbathymetry-pds.s3.amazonaws.com/BlueTopo/<tile>/BlueTopo_<tile>_<date>.tiff
// with a .tiff.aux.xml beside each. A file is a GeoTIFF in UTM zone 19 (EPSG:26919) with 4 m
// cells, 512 x 512 tiles packed with zlib, three 32-bit numbers a cell: height in metres (NAVD88),
// NOAA's uncertainty in metres, and a contributor number. The .aux.xml table gives each
// contributor's survey id, institution, dates and whether the cell was sounded (coverage 1) or
// filled in (coverage 0).
// Each file was fetched whole, each tile unpacked with DecompressionStream('deflate'), and for
// every cell of G the BlueTopo cell under its centre was taken (longitude and latitude turned into
// UTM with the usual Krueger series). That gives G.SRC (contributor), G.UNC (uncertainty, tenths of
// a metre, 254 for 25.4 m or more) and G.BEL (height). Check: BEL turned into feet below the depth
// map's zero differs from G.BED by 0.27 ft on average over 2,178,449 cells.
// Contributors are sorted into kinds: M multibeam sonar (ids with _MB_), L airborne laser
// (institution NGS/RSD or JALBTCX), I filled in between old soundings (ids ending .interpolated),
// G "NBS Generalization" (filled in with no survey), S the old soundings themselves, C chart, E
// Army Corps channel surveys.
//
// ---------------------------------------------------------------------------------------------
// 2. The elevation survey over the whole bay.
// ---------------------------------------------------------------------------------------------
// exportImage on the 3DEP ImageServer, format tiff, pixelType F32, bilinear, in Web Mercator.
// The service hands back its 1 m survey only when asked for cells under about 2.4 m on the ground;
// asked for 3.4 m cells it falls back to an older, coarser map with no heights over water. So each
// request is 2048 x 2048 zoom-16 pixels (about 1.7 m), and four of them make one cell of S:
//   S.ZMIN, S.ZMAX  the lowest and highest of the four, cm above NAVD88
//   S.FL            1 where the four agree to 0.2 mm: the survey lays water flat, so that is water
// 28 requests cover every part of the box that holds a depth-map cell.
const EXP = async (bbox, w, h) => {
  const p = new URLSearchParams({ bbox: bbox.join(','), bboxSR: '3857', imageSR: '3857', size: w + ',' + h, format: 'tiff',
    pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation', compression: 'None', f: 'image' });
  const r = await fetch('/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?' + p);
  return r.arrayBuffer();           // an uncompressed, tiled, little-endian TIFF of 32-bit floats
};
//
// ---------------------------------------------------------------------------------------------
// 3. Water, shore and land.
// ---------------------------------------------------------------------------------------------
// Tide levels the flights caught: every height at or below -0.30 m that 2,000 or more flat cells
// share (S.LEV: -280, -270, -265, -250, -249, -240, -235, -200, -190, -170, -130, -120, -110, -80,
// -60 and -50 cm). A centimetre either side of a level counts as that level.
// ALLOW  cells within nine depth-map cells (about 60 m) of a cell the depth map has a depth for.
//        This keeps the search inside the bay as the depth map draws it, shut at the bay's mouth.
// WAT    water when flown:
//        a flat cell at one of those levels;
//        or a cell beside one whose own lowest reading is within a centimetre of it (the water's edge);
//        or a seam, where two flights at different tides meet: a cell that is not flat, with every
//        reading under -0.45 m, and flat water at two different levels within two cells of it, one
//        at or below its lowest reading and one at or above its highest. Without this the seams
//        cut the water into pieces: 3,902 such cells were added.
// WS     the part of WAT joined to the bay mouth (44.88793, -66.99565) through WAT, counting
//        diagonal steps. The rest is pools. Bits of ground of eight cells or fewer with water all
//        round them (89 of them) are counted as water too: rockweed, floats and small rocks.
// HS     the same for cells whose lowest reading is under 2.70 m (Eastport's average high water).
// Result: 6,551,192 cells of WS and 8,437,398 of HS, each 11.456 m2.
//
// ---------------------------------------------------------------------------------------------
// 4. Narrow places in the water the flights saw.
// ---------------------------------------------------------------------------------------------
// D: for every WS cell, the exact straight-line distance to the nearest cell that is not WS
//    (Felzenszwalb and Huttenlocher's two-pass method). In the middle of a channel D is half
//    the channel's width.
// The WS cells are then taken one at a time from the largest D down, each joining the cells
// already taken that touch it (union-find). Two things can happen at a cell whose taken
// neighbours fall into two or more groups that do not touch each other:
//   kind 0  the groups belong to bodies of water that were separate until now. The cell is the
//           narrowest point of the widest way between them. Kept when the smaller body's largest
//           D is at least 1.4 times D at the cell and at least 10 m more (so its width is 1.4
//           times the neck's and 20 m more).
//   a loop  the groups already belong to one body: the cell closes a ring round an island. It is
//           a narrower way past that island. Kept when the water opens on both sides: with the
//           line across it walled off, the largest D reachable on each side within 300 m (or three
//           widths, if more) must pass the same test.
// For a loop, the other way round: the two sides' widest points are joined by the path that
// keeps as far from the edges as it can without crossing the line (a widest-path search, given
// up after 2.5 million cells). Twice the smallest D on that path is the other way's narrowest
// width (kind 1). If the search gives up, the D it had got down to bounds it from above (kind 3).
// If the two sides join again within the 300 m, the island is small (kind 2).
// The line across: through the cell, the shortest water's-edge to water's-edge line, trying every
// 5 degrees. Lines over 305 m (1,000 ft) are dropped. The same line is run on outward to the
// high-water line each way (HS), and the highest ground within 15 m beyond that is noted.
// Kept narrowest first, dropping any within 150 m of one already kept, as in the first search.
// 5,412 cells had two groups before the seams were mended and 2,875 after; 76 passed as kind 0
// and 49 as loops, and 114 were left after the 150 m rule.
// Along each kept line the page also reads the depth map's deepest depth, the kinds of depth
// source (part 1) and NOAA's middle uncertainty, and finds the nearest of the 123 first bay spots.
//
// ---------------------------------------------------------------------------------------------
// 5. The depth map against the survey, everywhere.
// ---------------------------------------------------------------------------------------------
// For every depth-map cell, the tide level the nearest flight caught (the commonest level among
// WS cells in its 64 x 64 block of S, borrowed from a neighbouring block where there is none).
// False water: the depth map has a foot or more of water at that tide, yet none of the cell's
// four survey cells is water and the lowest of them stands 0.30 m or more above that tide.
// Missed water: all four survey cells are water, yet the depth map's bed is a foot or more above
// that tide. Both are counted by kind of depth source, and by 32 x 32 blocks of G (a block is
// marked when a tenth or more of its depth cells are false water).
