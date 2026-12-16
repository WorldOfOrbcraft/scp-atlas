// The measured base map: Natural Earth 1:50m countries (world-atlas 2.0.2, Natural Earth 4.1.0, public domain), with
// Chinese names and UN subregions from content/geo/countries.json. Builds one shared-arc topology with two layers,
// countries and the subregions dissolved from them, ranks its arcs for levels of detail and encodes it
// (orbcraft region encoding, version 2). The source coordinates are not changed: the encoding keeps 4 decimal places
// (about 11 m), checked below to give back a sound partition.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {feature} from 'topojson-client'
import type {Topology, GeometryCollection} from 'topojson-specification'
import type {MultiPolygon, Polygon} from 'geojson'
import {
  buildRegionTopology, checkRegionTopology, isEncodingCheckError, dissolveTopologyLayer, encodeRegionTopology, rankRegionTopology, type Region,
  type RegionLayer,
} from '@dajiaohuang/orbcraft/content'
import {splitLayerAtAntimeridian} from '@dajiaohuang/orbcraft/content/antimeridian'
import {roundingGuardWith} from '@dajiaohuang/orbcraft/content/repair'

const ROOT = join(import.meta.dir, '..')
export const DETAIL_TOLERANCES = [0.003, 0.01, 0.03, 0.08, 0.2, 0.5]
export const NE_CLAIM = 'geo:natural-earth-50m'
const GB_COAST_CLAIM = 'geo:natural-earth-10m-great-britain'

function polygonParts(geometry: Polygon | MultiPolygon): MultiPolygon['coordinates'] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
}

function southernBritishIsland(polygon: MultiPolygon['coordinates'][number]): boolean {
  return polygon[0].every(([lon, lat]) => lon >= -7 && lon <= 2 && lat >= 49.8 && lat <= 52.5)
}

function britishCoast(base: Polygon | MultiPolygon): MultiPolygon {
  const topo = JSON.parse(readFileSync(join(ROOT, 'node_modules/world-atlas/countries-10m.json'), 'utf8')) as Topology<{countries: GeometryCollection<{name: string}>}>
  const uk = feature(topo, topo.objects.countries).features.find(f => f.id === '826')
  if (!uk) throw Error('Natural Earth 1:10m is missing the United Kingdom')
  const isGreatBritain = (polygon: MultiPolygon['coordinates'][number]) => {
    // Great Britain is the only UK polygon spanning both Cornwall and eastern England.
    return polygon[0].some(([lon, lat]) => lon < -5 && lat < 51)
      && polygon[0].some(([lon]) => lon > 1)
  }
  const coarse = polygonParts(base)
  const fine = polygonParts(uk.geometry as Polygon | MultiPolygon)
  if (coarse.filter(isGreatBritain).length !== 1 || fine.filter(isGreatBritain).length !== 1) {
    throw Error('Expected one Great Britain mainland polygon at each scale')
  }
  const replace = (polygon: MultiPolygon['coordinates'][number]) => isGreatBritain(polygon) || southernBritishIsland(polygon)
  return {type: 'MultiPolygon', coordinates: [...coarse.filter(p => !replace(p)), ...fine.filter(replace)]}
}

interface CountryRow {a3: string; iso2: string | null; zh: string; continent: string; subregion: string}
export const SUBREGION_ZH: Record<string, string> = {
  'Eastern Africa': '东非', 'Middle Africa': '中非', 'Northern Africa': '北非', 'Southern Africa': '南部非洲', 'Western Africa': '西非',
  'Caribbean': '加勒比', 'Central America': '中美洲', 'South America': '南美洲', 'Northern America': '北美',
  'Central Asia': '中亚', 'Eastern Asia': '东亚', 'South-Eastern Asia': '东南亚', 'Southern Asia': '南亚', 'Western Asia': '西亚',
  'Eastern Europe': '东欧', 'Northern Europe': '北欧', 'Southern Europe': '南欧', 'Western Europe': '西欧',
  'Australia and New Zealand': '澳大利亚和新西兰', 'Melanesia': '美拉尼西亚', 'Micronesia': '密克罗尼西亚', 'Polynesia': '波利尼西亚',
  'Antarctica': '南极洲', 'Seven seas (open ocean)': '远洋岛屿',
}
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function countryLayer(): RegionLayer {
  const names = JSON.parse(readFileSync(join(ROOT, 'content/geo/countries.json'), 'utf8')) as Record<string, CountryRow>
  const topo = JSON.parse(readFileSync(join(ROOT, 'node_modules/world-atlas/countries-50m.json'), 'utf8')) as Topology<{countries: GeometryCollection<{name: string}>}>
  const collection = feature(topo, topo.objects.countries)
  const regions: Region[] = collection.features.map(f => {
    const row = names[f.properties.name]
    if (!row) throw Error(`no name row for ${f.properties.name}`)
    const geometry = f.geometry as Polygon | MultiPolygon
    const uk = row.a3.toLowerCase() === 'gbr'
    return {
      id: row.a3.toLowerCase(), name: {en: f.properties.name, zh: row.zh}, kind: 'land',
      geometry: uk ? britishCoast(geometry) : geometry,
      attributes: {iso2: row.iso2, continent: row.continent, subregion: row.subregion},
      claims: uk ? [NE_CLAIM, GB_COAST_CLAIM] : [NE_CLAIM],
    }
  })
  const ids = new Set<string>()
  for (const region of regions) {
    if (ids.has(region.id)) throw Error(`duplicate country id ${region.id}`)
    ids.add(region.id)
  }
  const layer: RegionLayer = {id: 'countries', title: {en: 'Countries (Natural Earth 1:50m with regional 1:10m)', zh: '国家（Natural Earth 1:50m，局部 1:10m）'}, frame: 'earth', regions, claims: [NE_CLAIM, GB_COAST_CLAIM]}
  // world-atlas joins Russia, Fiji and Antarctica across ±180° (Antarctica as a ring round the pole with the coast as
  // its hole): cut them so the partition is one in plain longitude and latitude too, as d3 reads the rings.
  return splitLayerAtAntimeridian(layer, {caps: 'd3', poleSnap: 1e-2})
}

export function buildGeo(): {bytes: Uint8Array; countries: RegionLayer; problems: string[]; stats: Record<string, number>} {
  const countries = countryLayer()
  const topology = buildRegionTopology(countries)
  const subregions = dissolveTopologyLayer(topology, 0, {
    group: region => slug(String(region.attributes?.subregion ?? '')) || null,
    describe: (group, members) => {
      const en = String(members[0].attributes?.subregion)
      return {id: group, name: {en, zh: SUBREGION_ZH[en] ?? en}, kind: 'land', claims: [NE_CLAIM]}
    },
  })
  const both = {...topology, layers: [...topology.layers, {...subregions, id: 'subregions', title: {en: 'UN subregions (dissolved from countries)', zh: '联合国次区域（由国界合并）'}, claims: [NE_CLAIM, GB_COAST_CLAIM]}]}
  const detail = rankRegionTopology(both, DETAIL_TOLERANCES)
  // What the site will decode must still be a partition, at every level of detail: the encoder's guard decodes the
  // bytes and checks each layer (adjacency notes aside). No repair: a problem fails the build, with its list.
  const problems: string[] = []
  let bytes: Uint8Array = new Uint8Array()
  try {
    bytes = encodeRegionTopology(both, {digits: 4, detail, version: 2, verify: roundingGuardWith({
      repair: false, check: layer => checkRegionTopology(layer, {tolerance: 1e-6}).filter(p => p.kind !== 'adjacency'),
    })})
  } catch (error) {
    if (!isEncodingCheckError(error)) throw error
    const found = error.problems
    const byKind = new Map<string, number>()
    for (const p of found) byKind.set(String(p.kind), (byKind.get(String(p.kind)) ?? 0) + 1)
    for (const [kind, count] of byKind) problems.push(`${count} ${kind}`)
  }
  return {bytes, countries, problems, stats: {countries: countries.regions.length, subregions: subregions.regions.length, arcs: both.arcs.length, bytes: bytes.length}}
}

if (import.meta.main) {
  const {problems, stats} = buildGeo()
  console.log(stats)
  console.log(problems.length ? problems.join('\n') : 'topology sound')
}
