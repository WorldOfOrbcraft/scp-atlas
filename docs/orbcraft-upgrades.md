# Orbcraft upgrades / 库升级记录

## 0.15.9 → 0.17.0 (2026-12-11)

Upgrade alone first (commit "Upgrade orbcraft 0.15.9 → 0.17.0"): typecheck, check, build and tests exit 0;
`countries.bin`, `markers.bin`, `delivery.json` and `public/content` byte-identical; 15 fixed map views pixel-identical
(9 projections at 1280 × 800, two phone views, two zoomed views with country labels, a country pick with subregions,
a marker cluster pick; canvas RGBA hashed, side-panel text compared). None of the behaviour changes reach this site:
`featurePaths` draws only the sphere and the graticule here (no polygons, so no `asWound`), `sphereLength` and
`ringWinding` are not called, and no pack declares a `textPolicy`.

### Inventory / 逐项盘点

| Capability | Decision | Why |
|---|---|---|
| **0.16.0** `featurePaths` winding as `drawRegions` | not applicable | only Sphere and graticule go through it |
| `auditContentPack` options (`verbatim`, `nonEntityRefs`, `orphans`), `regionLayerRef` | not applicable | no verbatim quotations (own words only), region layers are not in the pack |
| `FrameLink`, `/content/frames` | not applicable | one frame: present-day Earth |
| `outlineContentPack({datings})` | not applicable | events carry `time`, no datings |
| `/content/seeds` `seedPartition` | not applicable | the partition is measured (Natural Earth), not seeded |
| `/content/days` | not applicable | dates are years (CE), no in-world calendar |
| `/content/antimeridian` `splitLayerAtAntimeridian` | **adopted** (with 0.17 `caps: 'd3'`) | replaces `scripts/geo/antimeridian.ts` (77 lines, polygon-clipping) and the snap that put back a vertex the old cut lost |
| `/content/nearest`, `/content/transform`, `/content/union` | not applicable | country lookup is `regionAt` with a coast tolerance; no transforms; subregions are dissolved by topology |
| `/content/repair` `repairRegionLayer` | not applicable | the encoding is sound at 4 digits at every level (checked, see `roundingGuardWith`) |
| `/data/shapefile`, `/data/contours`, `/geodesy/locate` | not applicable | world-atlas TopoJSON; no fields; positions are the editors' placings, not solved from statements |
| `/raster` Worker | not applicable | home TBT is 0 ms on the mobile preset; 241 regions draw on the main thread |
| `/view` plane cameras, `fitCamera`, `afterFirstPaint` | not applicable | sphere maps only; the home camera is `fitZoom`; the map is the first paint |
| `/perf`, `orbcraft-phone-perf` | **adopted** | the before/after measurement below (`measurePages`) |
| **0.17.0** `ringWinding` at poles, `rewindForD3`, `windForSphere` | not applicable at run time | used once in checking the cut (areas unchanged) |
| `seedPartition` masks | not applicable | as above |
| refined `surface`, `/content/sphere-surface` | not applicable | no refinement |
| encoding `verify` + `roundingGuardWith` | **adopted** | replaces the decode-and-check loop of `build-geo.ts`; now every level of detail is checked (before: the full level only), no repair, the build fails with the list |
| `/content/levels` | not applicable | one file with ranked arcs; its 460 KB load is the map's only data and Brotli takes it to 256 KB |
| `/content/model`: `placement` | **adopted** | every placed point (201) is `basis: 'stated'` with its place claim; validated and audited with `modelProfile` / `modelRules` at build time only (the browser does not validate). The site's `precision` attribute stays: Placement has no granularity (library need 3) |
| `/content/model`: `ClaimLink.locator`, `textPolicy`, name verification, relative ages, ordinal eras, `realm`, `level`, schematic frames | not applicable | the revision is per source (`SourceRecord.locator`), not per claim; summaries are allowed under CC BY-SA, so no names-only policy; one present-day frame; dates in years |
| `/labels` `layoutLabels`, graticule labels | not applicable (for now) | the only labels are country names from the region painter above zoom 3.2; no graticule labels; no hand-written label merging to replace |
| `/view/interact` (`mountCameraView`, `mapCameras`, gestures) | not applicable | the site has no gesture code of its own: `mountMapView` (unchanged to the byte) does it |
| `/overlays/pick` (`pickFirst`, `regionPicker`) | not applicable | the site already picks with library calls (`pickMapPoint`, `painter.pick`); no hit test of its own. The cluster member list is site code (library need 4) |
| `borderClasses` | not applicable | one border style; subregion outlines are a second painter |
| `/site`, `orbcraft-site` | **adopted** | `site.config.mjs` replaces `scripts/vercel-json.ts`, `serve.ts`, `smoke.ts` and the precompression in `postbuild.ts` |
| `/bundler` `extensions`, `PRECOMPRESS_DATA_EXTENSIONS` | **adopted** | `.bin` is now Brotli'd with the rest; the Vite gzip plugin and the client-side inflation are gone |

### Code removed / 删掉的站内代码

| File | Lines | Replaced by |
|---|---:|---|
| `scripts/geo/antimeridian.ts` | 77 | `splitLayerAtAntimeridian(layer, {caps: 'd3'})`; also the `snapRegionLayer` step and the polygon-clipping dependency |
| `scripts/smoke.ts` | 74 | `orbcraft-site smoke` with the routes and checks in `site.config.mjs` |
| `scripts/serve.ts` | 41 | `orbcraft-site serve` (`serveVercel`, by the generated vercel.json) |
| `scripts/vercel-json.ts` | 27 | `orbcraft-site vercel` |
| `scripts/postbuild.ts` | −6 (net) | precompression moved to `orbcraft-site precompress`; the first-screen budget stays (library need 1) |
| `vite.config.ts`, `src/data/load.ts` | −16 (net) | the gzip plugin for `.bin` and its inflation: Brotli by the host |
| `scripts/build-geo.ts` | +5 (net) | the decode-and-check loop became `verify: roundingGuardWith`; the lines added read the guard's problem list (library need 5) |

241 lines out, `site.config.mjs` (72 lines) in. vercel.json is generated; it is 63 lines shorter (one `no-cache` rule
for everything but the hashed folders instead of one per page).

### What changed in the output / 输出差异

- **Map geometry.** The library cut keeps what world-atlas wrote: Antarctica's coastline is the hole of a ring round
  the pole at −89.999°, so the cut Antarctica ends at −89.999° rather than −90° (area −0.039 km², the 0.001° polar
  cap; the old code dropped that ring and closed the land at the pole). Russia keeps a vertex on its border with
  Kazakhstan that the old cut dropped and a snap put back; Fiji and Russia's rings start at other vertices. Every
  other region is identical; areas of Russia and Fiji are unchanged. `countries.bin` 459,401 → 460,687 B.
- **Pixels.** The 15 views differ by anti-aliasing only: 2–54 pixels per view, colour Δ ≤ 5 except 5 pixels (Δ ≤ 11)
  on a subregion outline; the largest (Mollweide, 54 px) is Antarctica's bottom edge. Zoomed views are identical.
  More correct in the sense of AGENTS.md (source data preserved); no `asWound` or other switch is involved.
- **Content.** Entity places and event footprints carry `placement: {basis: 'stated', claims}`; the outline keeps
  the basis. `/content` +22.5 KB raw, +1.1 KB Brotli.
- **Delivery.** The encoded maps are sent with `Content-Encoding: br` (Brotli 11) instead of stored gzip:
  countries 298,691 B (gzip) → 255,597 B (br), −43 KB per first visit of the map. Clients without Brotli get the
  plain file. `dist` grows 2.56 → 3.04 MB because the plain `.bin` is kept beside the Brotli copy.

### Measurements / 测量

Alternating A (0.15.9 build, its vercel.json) and B (this build, the generated one), both served by `serveVercel`,
5 rounds, medians; `measurePages` mobile preset, Chrome headless; interactions at 1280 × 800.

| | A (before) | B (after) |
|---|---:|---:|
| home LCP (mobile) | 1,012 ms | 1,036 ms |
| home TBT | 0 ms | 0 ms |
| home transfer / scripts | 116.2 / 104.9 KB | 114.8 / 105.3 KB |
| entry `/e/site-11` LCP | 2,164 ms | 2,168 ms |
| map ready (desktop, data decoded) | 90 ms | 75 ms |
| projection switch to Robinson (lazy chunk) | 415 ms | 423 ms |
| country pick → side panel | 19 ms | 17 ms |
| 10 wheel steps | 683 ms | 684 ms |
| first screen, Brotli 11 (`postbuild.ts`) | 105.8 KB | 106.2 KB (budget 160) |

`orbcraft-site size` is not in 0.17.0 (it is on `next`), so the first screen is measured by `postbuild.ts` only;
`measurePages`' home transfer (scripts 105.3 KB) agrees with it within Brotli level differences.
