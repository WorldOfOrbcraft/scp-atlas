// Builds what the site loads from content/ (CC BY-SA 3.0) and the measured base map, and checks both.
//
//   bun scripts/build-data.ts          write src/generated/ and public/content/
//   bun scripts/build-data.ts --check  also fail on any validation error, audit error or misplaced point
//
// Output:
//   src/generated/countries.bin   base map: countries + subregions, shared arcs with detail ranks (region encoding v2)
//   src/generated/markers.bin     map points of facilities, entries and events (orbcraft.records/v1)
//   src/generated/delivery.json   file names of the content chunks, the outline and the search index
//   public/content/*.json         content-addressed (sha-256 in the name): outline, chunks, search index
import {existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {
  auditContentPack, buildSearchIndex, earthWorld, CONTENT_PACK_FORMAT, contentPackDigest, contentPackManifest, encodeRecords, makeRef,
  outlineContentPack, regionAt, searchDocumentsOf, serializeContentPack, splitContentPack, validateContentPack, worldPackFields,
  type AgeInterval, type Claim, type ContentEntity, type ContentEvent, type ContentPack, type ContentRelation, type SourceRecord,
} from '@dajiaohuang/orbcraft/content'
import {modelProfile, modelRules} from '@dajiaohuang/orbcraft/content/model'
import {fieldFacet, precisionFacet, searchFacetsOf} from '@dajiaohuang/orbcraft/content/search-facets'
import type {Placement} from '@dajiaohuang/orbcraft/content'
import type {Entry, Facility, PageSource, PlaceNote, StoryEvent} from '../src/data/model'
import {PRODUCER, WORLD_OPTIONS, world} from '../src/data/world'
import {buildGeo} from './build-geo'

const ROOT = join(import.meta.dir, '..')
const CHECK = process.argv.includes('--check')
const readJson = <T>(path: string): T => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))
const readDir = <T>(dir: string): T[] => existsSync(join(ROOT, dir))
  ? readdirSync(join(ROOT, dir)).filter(f => f.endsWith('.json')).sort().map(f => readJson<T>(`${dir}/${f}`)) : []

const errors: string[] = [], warnings: string[] = []

// --- Sources -------------------------------------------------------------------------------------------------------
const pages = readJson<Record<string, PageSource>>('content/sources.json')
const sources: SourceRecord[] = [
  {id: 'natural-earth', title: 'Natural Earth 1:50m and regional 1:10m Cultural Vectors, Admin 0 – Countries (v4.1.0; Chinese names from v5.1.2)', publisher: 'Natural Earth', url: 'https://www.naturalearthdata.com/', license: 'Public domain'},
]
const usedPages = new Set<string>()
const sourceOf = (slug: string, where: string) => {
  if (!pages[slug]) errors.push(`${where}: source ${slug} is not in content/sources.json`)
  usedPages.add(slug)
  return slug
}

// --- Authored content -----------------------------------------------------------------------------------------------
const facilities = existsSync(join(ROOT, 'content/facilities.json')) ? readJson<Facility[]>('content/facilities.json') : []
const entries = readDir<Entry>('content/entries')
const events = readDir<StoryEvent>('content/events')

// The base map's own claim (NE_CLAIM) travels with the encoded boundaries, not in the pack; placements cite Natural
// Earth for the country a point lies in.
const claims: Claim[] = []
const entities: ContentEntity[] = [], relations: ContentRelation[] = [], packEvents: ContentEvent[] = []
const refOf = (type: string, id: string) => makeRef(PRODUCER, type, id)
const ids = new Map<string, string>()
const known = (id: string, type: string) => {
  if (ids.has(id)) errors.push(`duplicate id ${id} (${ids.get(id)} and ${type})`)
  ids.set(id, type)
}

const PRECISION_ZH = {site: '地点', city: '城市', county: '县/区', region: '地区', country: '国家', sea: '海域'} as const
/**
 * How a point was arrived at (orbcraft Placement): every point is the editors' placing of a place a page states; the
 * claim says where and at what precision. Fiction placed on real geography is never `measured`.
 */
const placementOf = (claim: string, precision?: string | null): Placement => ({basis: 'stated', claims: [claim], ...(precision ? {precision} : {})})

/** The claim that a page states a place, and the place as a pack PlaceRef. */
function placeClaim(subject: string, place: PlaceNote, id: string): Claim {
  const precision = place.precision ? ` Placed by the editors at ${place.precision} precision.` : ''
  const precisionZh = place.precision ? `编者按「${PRECISION_ZH[place.precision]}」精度定位。` : ''
  return {
    id, subject, nature: 'editorial', confidence: place.position ? 'medium' : 'low',
    statement: {en: `The page gives the location as "${place.stated}".${precision}`, zh: `原页所述位置为「${place.stated}」。${precisionZh}`},
    links: [
      ...place.sources.map(s => ({sourceId: sourceOf(s, subject), relation: 'supports' as const, quote: place.stated})),
      // The country of a placed point is read from the measured boundaries.
      ...(place.position && place.country ? [{sourceId: 'natural-earth', relation: 'contextualizes' as const}] : []),
    ],
  }
}
function pagesClaim(subject: string, slugs: string[], id: string, statement: {en: string; zh: string}): Claim {
  return {id, subject, nature: 'editorial', confidence: 'high', statement, links: slugs.map(s => ({sourceId: sourceOf(s, subject), relation: 'supports' as const}))}
}

for (const f of facilities) {
  known(f.id, 'facility')
  const ref = refOf('facility', f.id), claimIds = [`${ref}#page`]
  claims.push(pagesClaim(ref, f.sources, `${ref}#page`, {en: `Described on ${f.sources.map(s => pages[s]?.title ?? s).join(', ')}.`, zh: `见于 ${f.sources.map(s => pages[s]?.title ?? s).join('、')}。`}))
  claims.push(placeClaim(ref, f.place, `${ref}#place`)); claimIds.push(`${ref}#place`)
  entities.push({
    id: f.id, ref, type: 'facility', name: f.name, summary: f.summary,
    ...(f.place.position ? {places: [{kind: 'place', position: f.place.position, label: f.place.label, placement: placementOf(`${ref}#place`, f.place.precision), claims: [`${ref}#place`]}]} : {}),
    attributes: {designation: f.designation, stated: f.place.stated, country: f.place.country, holds: f.holds ?? []},
    claims: claimIds,
  })
}
const entityType = {anomaly: 'anomaly', group: 'goi', 'facility-topic': 'facility', tale: 'tale'} as const
for (const e of entries) {
  known(e.id, e.type)
  const type = entityType[e.type], ref = refOf(type, e.id)
  const claimIds = [`${ref}#page`]
  claims.push(pagesClaim(ref, e.sources, `${ref}#page`, {en: `Summarised from ${e.sources.map(s => pages[s]?.title ?? s).join(', ')}.`, zh: `概述自 ${e.sources.map(s => pages[s]?.title ?? s).join('、')}。`}))
  const places = (e.places ?? []).map((p, i) => {
    const id = `${ref}#place-${i + 1}`
    claims.push(placeClaim(ref, p, id)); claimIds.push(id)
    return p.position ? {kind: 'place' as const, position: p.position, label: p.label, placement: placementOf(id, p.precision), claims: [id]} : null
  }).filter(p => p !== null)
  entities.push({
    id: e.id, ref, type, name: e.name, summary: e.summary, body: e.body,
    ...(places.length ? {places} : {}),
    attributes: {
      ...(e.designation ? {designation: e.designation} : {}), ...(e.objectClass ? {objectClass: e.objectClass} : {}),
      ...(e.notes?.length ? {notes: e.notes} : {}),
      stated: (e.places ?? []).map(p => p.stated),
    },
    claims: claimIds,
  })
}
const entityRef = new Map(entities.map(e => [e.id, e.ref]))
const relationIds = new Set<string>()
const relate = (type: string, from: string, to: string, claim: string) => {
  const id = `${type}:${from}:${to}`
  if (relationIds.has(id)) return
  relationIds.add(id)
  relations.push({id, type, from, to, claims: [claim]})
}
for (const f of facilities) for (const item of f.holds ?? []) {
  const anomaly = entityRef.get(item)
  if (anomaly && ids.get(item) === 'anomaly') relate('contained-at', anomaly, entityRef.get(f.id)!, `${entityRef.get(f.id)}#page`)
}
for (const e of entries) {
  const ref = entityRef.get(e.id)!
  for (const site of e.heldAt ?? []) {
    const to = entityRef.get(site)
    if (!to) {warnings.push(`${e.id}: held at ${site}, which has no facility record`); continue}
    relate('contained-at', ref, to, `${ref}#page`)
  }
  for (const other of e.related ?? []) {
    const to = entityRef.get(other)
    if (to && to !== ref) relate('mentions', ref, to, `${ref}#page`)
  }
}
for (const ev of events) {
  known(ev.id, 'event')
  const ref = refOf('event', ev.id)
  if (!ev.date) {errors.push(`${ev.id}: an event needs a date`); continue}
  const time: AgeInterval = {
    older: 1950 - ev.date.from, younger: 1950 - ev.date.to, basis: 'fictional', display: 'BCE/CE',
    qualifier: ev.date.from === ev.date.to ? 'exact' : 'approximate', uncertaintyLevel: ev.date.from === ev.date.to ? undefined : 'range',
  }
  if (time.uncertaintyLevel === undefined) delete time.uncertaintyLevel
  const claimIds = ev.evidence.map((item, i) => {
    const id = `${ref}#evidence-${i + 1}`
    claims.push({id, subject: ref, nature: 'editorial', confidence: ev.confidence, statement: item.says, links: [{sourceId: sourceOf(item.source, ev.id), relation: item.relation}]})
    return id
  })
  if (ev.place) {claims.push(placeClaim(ref, ev.place, `${ref}#place`)); claimIds.push(`${ref}#place`)}
  const participants = ev.participants.flatMap(p => {
    const to = entityRef.get(p.id)
    if (!to) {warnings.push(`${ev.id}: participant ${p.id} has no record`); return []}
    return [{ref: to, role: p.role}]
  })
  packEvents.push({
    id: ev.id, ref, kind: ev.kind, title: ev.title, summary: ev.summary, time,
    ...(ev.place?.position ? {footprint: {type: 'Point', coordinates: ev.place.position}, placement: placementOf(`${ref}#place`, ev.place.precision)} : {}),
    participants, claims: claimIds,
  })
}

for (const slug of usedPages) {
  const p = pages[slug]
  if (!p) continue
  if (!p.authors.length && !p.contributors?.length) warnings.push(`${slug}: no author listed in the attribution metadata`)
  sources.push({
    // Everyone the attribution metadata names: authors, then rewriters, translators and maintainers with their role.
    id: slug, title: p.title, url: p.url, publisher: 'SCP Wiki',
    authors: [...p.authors, ...(p.contributors ?? []).filter(c => !p.authors.includes(c.name)).map(c => `${c.name} (${c.role})`)].length
      ? [...p.authors, ...(p.contributors ?? []).filter(c => !p.authors.includes(c.name)).map(c => `${c.name} (${c.role})`)] : 'author unknown',
    license: p.license, accessed: p.accessed, ...(p.lastEdited ? {year: Number(p.lastEdited.slice(0, 4))} : {}),
    locator: `revision ${p.revision ?? '?'}${p.lastEdited ? `, last edited ${p.lastEdited.slice(0, 10)}` : ''}`,
  })
}

// --- Base map and placement checks --------------------------------------------------------------------------------
const geo = buildGeo()
for (const problem of geo.problems) errors.push(`base map: ${problem}`)
const countriesLayer = geo.countries
const checkPlace = (who: string, place: PlaceNote | null | undefined) => {
  if (!place?.position) return
  const [lon, lat] = place.position
  if (!(Math.abs(lon) <= 180 && Math.abs(lat) <= 90)) {errors.push(`${who}: position ${place.position} out of range`); return}
  if (place.precision === 'sea') return
  let found = regionAt(countriesLayer, place.position)
  if (!found) {
    // A coastal city can fall just off a generalized coastline: accept the nearest country within a quarter degree.
    search: for (const r of [0.05, 0.1, 0.15, 0.25]) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, near = regionAt(countriesLayer, [lon + r * Math.cos(a), lat + r * Math.sin(a)])
      if (near) {found = near; warnings.push(`${who}: ${place.stated} matches at search radius ${r}° near the mapped coast of ${near.name.en}`); break search}
    }
  }
  if (!found) {errors.push(`${who}: ${place.stated} → ${place.position} lies in no country (sea? set precision "sea")`); return}
  if (place.country && found.name.en !== place.country) errors.push(`${who}: ${place.stated} → ${place.position} lies in ${found.name.en}, not ${place.country}`)
}
for (const f of facilities) checkPlace(f.id, f.place)
for (const e of entries) for (const p of e.places ?? []) checkPlace(e.id, p)
for (const ev of events) checkPlace(ev.id, ev.place)

// --- Pack, checks, delivery ---------------------------------------------------------------------------------------
const generatedAt = new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z'
const pack: ContentPack = {
  format: CONTENT_PACK_FORMAT, id: 'scp-atlas', version: '0.1.0', producer: PRODUCER, generatedAt, license: 'CC-BY-SA-3.0',
  title: {en: 'SCP Atlas (unofficial)', zh: 'SCP 地图集（非官方）'}, ...worldPackFields(world),
  sources, claims, entities, relations, events: packEvents,
}
// The 0.17 model fields (placements) are checked with orbcraft's model profile, composed here only: the site's pages
// do not validate packs, so the profile stays out of the browser.
const checkedWorld = earthWorld({...WORLD_OPTIONS, profiles: [...WORLD_OPTIONS.profiles, modelProfile]})
for (const p of validateContentPack(pack, {world: checkedWorld, topology: false})) errors.push(`pack ${p.path}: ${p.message}`)
const audit = auditContentPack(pack, {external: ref => ref.startsWith(`${PRODUCER}:layer:`), rules: modelRules})
for (const issue of audit.issues) (issue.severity === 'error' ? errors : issue.severity === 'warning' ? warnings : []).push(`audit ${issue.code} ${issue.ref ?? issue.path ?? ''}: ${issue.message}`)

const out = join(ROOT, 'src/generated'), pub = join(ROOT, 'public/content')
rmSync(pub, {recursive: true, force: true})
mkdirSync(out, {recursive: true}); mkdirSync(pub, {recursive: true})
writeFileSync(join(out, 'countries.bin'), geo.bytes)

// Map points: one record per placed thing, with what a marker and its tooltip need.
type Marker = {id: string; ref: string; kind: 'facility' | 'anomaly' | 'goi' | 'tale' | 'event'; en: string; zh: string; precision: string | null; country: string | null; geometry: {type: 'Point'; coordinates: number[]}}
const countryAt = (position: number[]) => regionAt(countriesLayer, position)?.id ?? null
const markers: Marker[] = []
for (const e of entities) for (const place of e.places ?? []) markers.push({
  id: e.id, ref: e.ref, kind: e.type as Marker['kind'], en: e.name.en, zh: e.name.zh ?? e.name.en,
  precision: String((e.type === 'facility' ? place.placement?.precision : null) ?? ''), country: countryAt(place.position), geometry: {type: 'Point', coordinates: place.position},
})
for (const ev of packEvents) if (ev.footprint?.type === 'Point') markers.push({id: ev.id, ref: ev.ref, kind: 'event', en: ev.title.en, zh: ev.title.zh ?? ev.title.en, precision: null, country: countryAt(ev.footprint.coordinates), geometry: {type: 'Point', coordinates: ev.footprint.coordinates}})
writeFileSync(join(out, 'markers.bin'), encodeRecords(markers, {digits: 4}))

const hashName = async (name: string, chunk: ContentPack) => `${name}.${(await contentPackDigest(chunk)).slice(0, 12)}.json`
const chunks = splitContentPack(pack, {chunkOf: item => item.kind === 'source' || item.kind === 'claim' ? null
  : item.kind === 'event' ? 'events' : item.kind === 'entity' ? (item.value as ContentEntity).type : item.kind === 'relation' ? 'relations' : undefined})
const manifest = await contentPackManifest(chunks, {index: true})
const files: Record<string, string> = {}
for (const [id, chunk] of chunks) {
  const name = await hashName(id, chunk)
  writeFileSync(join(pub, name), serializeContentPack(chunk))
  files[id] = `/content/${name}`
}
const outline = outlineContentPack(pack, {regions: false})
const outlineName = await hashName('outline', outline)
writeFileSync(join(pub, outlineName), serializeContentPack(outline))
const documents = searchDocumentsOf(pack, {fields: ['name', 'alias', 'summary']})
for (const doc of documents) {
  const e = entities.find(x => x.ref === doc.ref)
  const extra = [e?.attributes?.designation, e?.attributes?.stated, e?.attributes?.objectClass, ...(e?.places ?? []).flatMap(p => [p.label?.en, p.label?.zh])].flat().filter((x): x is string => typeof x === 'string')
  if (extra.length) doc.fields.alias = [...(doc.fields.alias ?? []), ...extra]
}
const index = JSON.stringify(buildSearchIndex(documents))
const indexName = `search.${(await contentPackDigest({...pack, id: index} as ContentPack)).slice(0, 12)}.json`
writeFileSync(join(pub, indexName), index)
// Search facets beside the index (orbcraft.facets/v1): how finely each item is placed and an anomaly's object class
// (a field of the site's own: fieldFacet; the Wiki's standard classes as they are, anything else filed as Other), to
// filter hits by; the values stay out of the reader's text.
const OBJECT_CLASSES = new Set(['Safe', 'Euclid', 'Keter', 'Thaumiel', 'Neutralized'])
const objectClassFacet = fieldFacet('objectClass', 'attributes.objectClass', {on: ['entity'], map: value => OBJECT_CLASSES.has(value) ? value : 'Other'})
const facets = JSON.stringify(searchFacetsOf(pack, [precisionFacet, objectClassFacet]))
const facetsName = `facets.${(await contentPackDigest({...pack, id: facets} as ContentPack)).slice(0, 12)}.json`
writeFileSync(join(pub, facetsName), facets)
const delivery = {outline: `/content/${outlineName}`, search: `/content/${indexName}`, facets: `/content/${facetsName}`, chunks: files, index: manifest.index ?? {}}
writeFileSync(join(out, 'delivery.json'), JSON.stringify(delivery))

const stats = {
  sources: sources.length, claims: claims.length, facilities: facilities.length, entries: entries.length, events: packEvents.length,
  relations: relations.length, markers: markers.length,
  placements: Object.fromEntries(Object.entries(audit.totals as Record<string, number>).filter(([k]) => k.startsWith('placement:'))), countries: geo.stats.countries, subregions: geo.stats.subregions,
  zhCoverage: audit.coverage.filter(c => c.metric.endsWith('.zh')).map(c => `${c.metric} ${c.have}/${c.of}`).join(', '),
}
console.log(JSON.stringify(stats))
if (warnings.length) console.log(`${warnings.length} warnings:\n  ` + warnings.slice(0, 40).join('\n  '))
if (errors.length) {
  console.error(`${errors.length} errors:\n  ` + errors.slice(0, 80).join('\n  '))
  if (CHECK) process.exit(1)
}
