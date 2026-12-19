# SCP Atlas / SCP 地图集

An unofficial, non-commercial, bilingual (中文 / English) atlas of the SCP Wiki's fiction on a real-world map:
Foundation facilities, anomalies, Groups of Interest and dated incidents, placed where the wiki's pages put them, over
measured country boundaries. Built on [Orbcraft](https://github.com/WorldOfOrbcraft) (upstream GitHub release tarball; version in `package.json` and `bun.lock`).

非官方、非商业的 SCP Wiki 双语地图集：把基金会设施、异常、相关组织与有年代的事件，按 Wiki 原页所述放到真实地球上。

## Licences

- **Content** (`content/`, and every text the site shows from it): CC BY-SA 3.0, as a derivative of the SCP Wiki.
  Every entry credits the page(s) it is based on — title, authors, link, revision and revision date.
- **Code**: MIT. **Country boundaries**: Natural Earth (public domain) via world-atlas (ISC).

See [LICENSE.md](LICENSE.md) and [docs/licensing.md](docs/licensing.md) (the licence check, with quotes from the
SCP Wiki's Licensing Guide, Image Use Policy and Site Rules). Not affiliated with the SCP Wiki. No wiki images, logos
or fonts are used.

## What is where

| Path | What |
|---|---|
| `content/facilities.json` | Foundation facilities from "Foundation Facilities" (`secure-facilities-locations`): stated location, placement, summary |
| `content/entries/*.json` | Anomalies (`scp-*`) and Groups of Interest (`goi-*`), bilingual summary and body, places, facilities |
| `content/events/*.json` | Dated in-story incidents with places and evidence (each statement tied to a page) |
| `content/sources.json` | Every SCP Wiki page read: title, URL, authors and contributors (Crom attribution metadata), revision, last-edit time, day read |
| `content/geo/countries.json` | Chinese names, ISO codes and UN subregions of the Natural Earth countries |
| `src/data/model.ts` | The authored record shapes; `src/data/world.ts` the vocabulary (orbcraft profile) |
| `scripts/build-data.ts` | Builds the orbcraft content pack (each placed point with its orbcraft `placement`), validates and audits it (with orbcraft's model profile), checks every placed point against the country it claims, splits it into content-addressed chunks, builds the search index, encodes the map points (records/v1) |
| `scripts/build-geo.ts` | The base map: countries cut at the antimeridian (orbcraft `splitLayerAtAntimeridian`), subregions dissolved from them, shared arcs ranked for levels of detail, region encoding v2 checked at every level (`roundingGuardWith`) |
| `site.config.mjs` | Host rules (vercel.json is generated from it), Brotli precompression, the site checks and the smoke test (`orbcraft-site`) |
| `orbcraft-site size` (site.config.mjs `firstScreen`) | Reports the home page's first screen (Brotli 11), run by `bun run build`; no budget |
| `scripts/check-overlap.ts` | Fails when a text shares 10+ consecutive words with the page it cites (own-words check; needs the local page snapshots) |
| `scripts/sources/fetch.ts` | Fetches pages and their attribution into `.local/` and `content/sources.json` (1.5 s between requests) |

## Commands

```
bun install
bun run dev                     # local dev server
bun run check                   # typecheck, data build with --check, unit tests
bun run build                   # data, vite build, the first-screen size report, Brotli 11 precompression
bun run site:check              # vercel.json up to date; vercel.json against the build, .vercelignore, docs/licensing.md
bun run smoke                   # every route in headless Chrome, served by vercel.json (orbcraft-site smoke)
bun scripts/check-overlap.ts    # own-words check (after bun run sources:fetch)
```

Data and scientific/geographic facts stay apart from the fiction: the map legend has two groups, every setting record
is marked as fiction from the SCP Wiki, and placements record how precisely the editors could place what the page
names.
