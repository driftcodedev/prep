# Where to set the net: site-selection data

Saved Nov 28, 2026, from the netting research chat, to pick up later. Nothing in this folder is used by the site. The machine-readable version of all of this is `site-selection.json`; the earlier work is in `findings.md` and `netting-data.json`.

**Framing.** Dipping alewives (river herring) is a legal, traditional Maine food-and-bait fishery — Cobscook towns like Pembroke run licensed harvests with weekly escapement rules. Everything here is public fisheries data, gathered to pick a legal, sustainable spot. A hand-tended fyke taking roughly 6% of a run (see `findings.md`) leaves the escapement intact.

## The decision, in short

A winged fyke works **across a run stream during the run**, not on the open flats. So the question isn't a bay coordinate — it's *which stream*, then *which choke point on it*. Rank streams by:

1. Confirmed run size (more fish, more catch).
2. A natural choke point — a fishway, dam, or narrows at the head of tide where fish stack up.
3. A channel about 2½–3½ ft deep and up to ~50–60 ft wide at the net (the picked gear reaches ~38 ft).
4. Cover to stay out of sight.
5. **No endangered Atlantic salmon.**

## The streams

| Stream (town) | Run size | Choke point | Salmon? | Net verdict |
|---|---|---|---|---|
| **Pennamaquan** (Pembroke) | Large: ~400k (2018), ~500k (2023–24) | Fishway over the Pennamaquan Dam at head of tide | No | **Best** — big run, clear pinch point, proven spot. But watched (town harvest, camera). |
| **Dennys** (Dennysville) | Maybe very large (~1M reported 2025, unconfirmed) | DMR weir; flow set by Meddybemps Dam 14 mi up | **Yes — critical habitat** | **Avoid** — endangered salmon must be released; most scrutinized. |
| **Little River** (Perry) | Unknown (has a run) | Dam + 1972 fishway at Boyden Lake outlet | No | Backup — real run and a choke point, but no count and a tired fishway. |
| **Boyden Stream** (Perry) | Unknown | Feeds Boyden Lake, above Little River | No | Low — above the lake, not a tidewater mouth. |
| **Orange River** (Whiting) | Small | Rocky Lake Dam upstream has **no passage** | No | Low — spawning lakes cut off, so few fish. |

**Bottom line:** the Pennamaquan is the strongest on fish, choke point, and precedent; the only catch is that it's the most watched. The Dennys has the biggest reported run but is off the table because of the salmon. Little River is the realistic backup if someone counts its run.

## When the fish run

- **Window:** late April to early June; the peak is often mid-May (Mother's Day week).
- **Trigger:** water temperature is the main cue — fish start moving as water hits the low 50s °F, and spawn at about 55–60 °F (12.8–15.5 °C). Higher flow pushes them up too.
- **Concentration:** once it starts, ~80% of the run passes in about two weeks.
- **Live signal:** the Pennamaquan counting camera getting busy means the run is on; locally, the shadbush bloom lines up with it.

## Flow

The only live streamflow gauge on a Cobscook stream is **USGS 01021200, Dennys River at Dennysville** (record since 1955). Use it as a season-wetness proxy and to spot high-flow pushes; there's no Pennamaquan gauge, and the Dennys is dam-regulated, so it's only a rough stand-in.

## Legal / sustainability notes (normal times)

- State law protects passage **6 AM Thursday–6 AM Sunday** each week on runs not under a town plan.
- Towns harvest at **one weir at one spot** per stream under a DMR-approved plan; other spots are closed.
- Salmon streams (the Dennys) carry extra rules and protected-species duties.
- Plan a bad year at about **half** the typical run.

## What we have vs. still need

**Have:** Pennamaquan and Dennys counts; run timing and triggers; each stream's choke point; the salmon flag on the Dennys; a live flow gauge; bay depth 3–10 ft (`data/net-depth/`), tidal currents (`data/currents.json`), and the map ruler for measuring stream width.

**Still need:**
1. Counts for Little River and Boyden; confirm the Dennys 2025 number.
2. Exact fishway/dam coordinates on each stream (confirm on the map).
3. **Stream cross-section at the candidate site** — width and depth at low and high tide. BlueTopo (the net-depth data) covers the bay, not the narrow streams, so this needs Maine lidar or a tape-and-pole visit. This is the biggest remaining gap.
4. Local water-temperature records for the target stream, to time the set.
5. Sightlines, cover, and access at the chosen pinch point (use the map's parks/ownership layers and satellite view).

Sources are listed in `site-selection.json`.
