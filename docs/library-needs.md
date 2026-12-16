# Library needs / 库需求

What this site still does itself, written as general capabilities for Orbcraft (not patches for this site).
Last reviewed with 0.17.0 (2026-12-11).

1. **A post-build first-screen budget in `./site`.** Sites walk Vite's manifest from the entry (and the chunk a home
   route imports at once), Brotli the scripts and styles, and fail over a budget (`scripts/postbuild.ts`, 30 lines;
   dune and westeros have the same). `firstScreenGuard` covers only which modules land in the shell. Wanted: a
   checker or command (`orbcraft-site size`, on `next`) that takes route → entry chunks from the manifest, a budget
   per route, and the same Brotli level the host serves.
2. **Near-pole rings in `splitAtAntimeridian`.** world-atlas (and other d3-wound sources) write Antarctica as a
   ring round the pole at −89.999° with the coastline as its hole; the cut keeps that ring, so the land ends at
   −89.999° and the strip to the pole belongs to no region (and its edge is not a seam for `isSeamStep`). Wanted:
   an option (`poleSnap: 1e-3` or similar) that reads a ring within ε of a pole as the pole, reported in what the
   function returns, off by default.
3. **Granularity on `Placement`.** Fiction placed on real places (SCP, Lovecraft, any "set in our world" site) needs
   how fine the placing is — site, city, county, region, country, sea — next to the basis. This site keeps it as an
   entity attribute; a `precision` (open vocabulary, with labels like `placementBases`) on `Placement`, shown by
   `placementLabel`, counted by the audit, and usable by a map to draw a coarse point as a disc or a region.
4. **Cluster members from `groupMapPoints`.** A cluster bubble knows its count but not its members, so a site that
   lists what a tap on a cluster gathers re-projects every point and guesses the cell by distance (MapPage, ~10
   lines). Wanted: groups carry their member points (or indices), and `pickMapPoint` / `pointPicker` return them.
5. **A typed error from encoding guards.** `roundingGuardWith({repair: false})` throws a `RangeError` with a
   `problems` property; sites cast to read it. Wanted: an exported error class or `isEncodingCheckError(e)` with the
   problems typed (`TopologyProblem[]`), and the layer and detail level each was found at.
6. **`orbcraft-phone-perf --help`** throws "Unexpected argument" instead of printing its usage.
7. **Precompressed binaries without a plain copy.** For `.bin` the build keeps the plain file beside the Brotli copy
   for clients without Brotli: `dist` grows by the file's full size (here 461 KB, 2.56 → 3.04 MB), which counts
   against host upload limits. Wanted: an option to store the fallback gzip-compressed (served with
   `Content-Encoding: gzip`) or to report the upload size per folder in `orbcraft-site check`.

## Orbcraft 0.20.0 (2026-12-12)
- Adopted: `Placement.precision` (per place, replacing the facility `precision` attribute), `poleSnap` for Antarctica, `isEncodingCheckError`, `gzipFallback: ['bin']` (upload 2,783 KiB).
- Still open: the site keeps its own precision wording ("state, province or region", "sea or coast") because `precisionLabel` has shorter built-in labels; a profile-level label override for the built-in precisions would let it drop the table in EntryPage.

## Orbcraft 0.23.0 (2026-12-15)
- Adopted: `localized` behind `tx`.
- Still open: a profile-level override for the built-in precision labels (the entry page keeps its own wording).

## Orbcraft 0.24.0 (2026-12-15)
- Resolved: the profile-level precision wording. `scpProfile.relabel.placementPrecisions` holds the atlas's words and the entry page reads them with `precisionLabel(p, lang, world.registry)`; the `PRECISION` table in EntryPage is gone (same six labels in both languages).
- Resolved: the first-screen budget (`firstScreen: {from: 'manifest', include: ['MapPage']}` in site.config.mjs, `orbcraft-site size` in `bun run build`); scripts/postbuild.ts is gone (same 3 files, 124.3 KiB Brotli 11).
- Adopted: `fetchBytes` for the encoded maps (src/data/load.ts); Natural Earth II and Goode's interrupted homolosine join the projections (a smoke route draws the interrupted map).
- Still open: need 4 (cluster members from `groupMapPoints`); `createPointCloud` gives stable source indices but no clusters, so the bubbles stay.
- Not adopted this round: `EventLedger`/`EvidenceList` on the ledger and entry pages (each CC BY-SA attribution field has to be checked in the components first), precision discs with `PlacementBadge`, search facets and evidence chunks.

## Orbcraft 0.25.0 (2026-12-15)
- Resolved need 4: `groupMapPoints` groups carry `members`; a tap on a cluster lists exactly what it gathers (the 22 px guess in MapPage is gone).
- Resolved: the projection menu reads `./projections/catalog` (`<name>Choice`, `load()`, `projectionReady`); src/map/projections.ts keeps only the list (the same eleven maps).
- Closed: the first-screen budget. `firstScreen` keeps only what to measure (`{from: 'manifest', include: ['MapPage']}`); `orbcraft-site size` prints, nothing fails on bytes.
- Adopted: `EventLedger` on the ledger (sort by date, casualties or duration; cards or a table; kind filter kept) with plain CE years (`gregorianCalendar` with `grouping: false`); `EvidenceList` with `ClaimBadge` on incident pages. `EvidenceList` shows a source's title and year only, so the full CC BY-SA line (author, revision, date, licence) stays in the entry's own Sources section under it.
- Adopted: precision discs on the map (`placementRadiusM` and `geodesicCircle`, 40/200/500 km, labelled illustrative in the legend) and a precision facet in the search box (`searchFacetsOf` with `precisionFacet`, `facetFilter`, `facetCounts`).
- Not adopted: `PlacementBadge` (the placements have a precision but no basis, and the badge shows nothing without one); evidence chunks (the events chunk is the only one the ledger loads).
- New: `EvidenceList` could take a `renderSource(source, link)` so a licence-bound site shows its full attribution (authors, revision, date, licence) in the list itself rather than beside it.
- New: `EventLedger` has no kind filter of its own; a `kindFilter` control (with the registry's labels) would save each site the select box.

## Orbcraft 0.26.0 (2026-12-15)
- Resolved: `EvidenceList.renderSource(source, link, label)` — incident pages credit each page in the list itself with `SourceCredit` (title and link, authors, SCP Wiki, revision, last-edited date, licence); the Sources section below stays.
- Resolved: `EventLedger` `kindFilter={{registry}}` with `onStateChange` replaces the site's select box over the kinds (same words, from the profile's event kinds).
- Resolved: search facets over the site's own fields. `fieldFacet('objectClass', 'attributes.objectClass', {on: ['entity'], map})` joins `precisionFacet` in `facets.json` (the Wiki's Safe, Euclid, Keter, Thaumiel and Neutralized as stated, any other class filed as Other), and the search box shows both with `FacetFilter` and `facetFilter`; the site's own chip buttons and precision ordering code in src/search.tsx are gone (the options now run most items first, as `facetOptions` orders them, not finest first).
- Resolved: `PlacementBadge` on entry pages (basis and precision: "Stated in the work, city"). The 0.25 and earlier 0.26 notes were wrong that the places have no basis: scripts/build-data.ts has written `basis: 'stated'` on every placement since the content model was adopted (5c60e66), the editors' placing of a place a page states.
- Not adopted: a `basis` facet (`fieldFacet` with `missing: 'unstated'`): every placement has the same basis, `stated`, so the filter would offer one choice that keeps every hit. Nothing to filter, not a missing capability.

## Orbcraft 0.27.0
- Adopted shared shell, routing, language, badges, map projection/legend/layers and the dark-scientific map theme. The SCP palette, track of language choices, placement terminology and per-source CC BY-SA credits live here.
- Resolved ledger composition with `renderControls`: the original kind, sort and view controls remain available and the control area reports the matching count.
- Placed facilities get collision-managed labels at regional zoom, joined by other sufficiently precise placements at closer zoom. The selection reports the source record's precision; the atlas does not infer finer coordinates from it.
- Editorial coverage adds two dated events from the credited SCP-011 maintenance file and containment note. Neither event has a separate stated location in its source.
