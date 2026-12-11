// Checks on what scripts/build-data.ts delivers (run it first; `bun run check` does): the base map decodes to a sound
// partition, every marker lies where its record says, search finds records by designation, place and Chinese name,
// and every SCP Wiki source carries the attribution the licence asks for.
import {describe, expect, test} from 'bun:test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {
  checkRegionTopology, decodeRecords, decodeRegionTopology, mergeContentPacks, regionAt, searchContent, topologyToLayers,
  validateContentPack, type ContentPack, type SearchIndex,
} from '@dajiaohuang/orbcraft/content'
import delivery from '../src/generated/delivery.json'
import {world} from '../src/data/world'

const ROOT = join(import.meta.dir, '..')
const pub = (url: string) => JSON.parse(readFileSync(join(ROOT, 'public', url), 'utf8'))
const topology = decodeRegionTopology(readFileSync(join(ROOT, 'src/generated/countries.bin'))).topology
const [countries, subregions] = topologyToLayers(topology)
const markers = decodeRecords<{id: string; kind: string; country: string | null; geometry: {coordinates: [number, number]}}>(readFileSync(join(ROOT, 'src/generated/markers.bin')))
const chunks: ContentPack[] = Object.values(delivery.chunks).map(pub)
const pack = mergeContentPacks('scp-atlas', chunks).pack

describe('base map', () => {
  test('countries and subregions are sound partitions', () => {
    expect(countries.regions.length).toBe(241)
    expect(subregions.regions.length).toBeGreaterThan(20)
    for (const layer of [countries, subregions]) expect(checkRegionTopology(layer, {tolerance: 1e-6}).filter(p => p.kind !== 'adjacency')).toEqual([])
  })
  test('both sides of the antimeridian are found', () => {
    expect(regionAt(countries, [178.5, -17.8])?.name.en).toBe('Fiji')
    expect(regionAt(countries, [-179.5, 67.5])?.name.en).toBe('Russia')
    expect(regionAt(countries, [179.5, 67.5])?.name.en).toBe('Russia')
    expect(regionAt(countries, [0, -85])?.name.en).toBe('Antarctica')
    expect(regionAt(countries, [-84.555, 42.733])?.name.zh).toBe('美国')
  })
})

describe('content', () => {
  test('the merged pack validates against the world', () => {
    expect(validateContentPack(pack, {world, topology: false})).toEqual([])
  })
  test('markers carry their country as the base map finds it', () => {
    expect(markers.length).toBeGreaterThan(50)
    for (const m of markers) if (m.country) {
      const at = regionAt(countries, m.geometry.coordinates)
      if (at) expect(at.id).toBe(m.country)
    }
  })
  test('every SCP Wiki source names its authors, link, revision and licence', () => {
    const wiki = pack.sources.filter(s => s.publisher === 'SCP Wiki')
    expect(wiki.length).toBeGreaterThan(0)
    for (const s of wiki) {
      expect(s.url).toStartWith('https://scp-wiki.wikidot.com/')
      expect(s.authors && s.authors.length).toBeTruthy()
      expect(s.locator).toMatch(/^revision \d+, last edited \d{4}-\d\d-\d\d$/)
      expect(s.license).toBe('CC BY-SA 3.0')
    }
  })
  test('every entity has English and Chinese names and summaries, and cites a page', () => {
    for (const e of pack.entities ?? []) {
      expect(e.name.zh?.length).toBeGreaterThan(0)
      expect(e.summary?.en.length).toBeGreaterThan(20)
      expect(e.summary?.zh?.length).toBeGreaterThan(5)
      expect(e.claims.length).toBeGreaterThan(0)
    }
  })
  test('fiction and measured data stay apart', () => {
    for (const claim of pack.claims) expect(claim.nature).toBe('editorial')
    expect(pack.sources.some(s => s.id === 'natural-earth')).toBe(true)
  })
})

describe('search', () => {
  const index: SearchIndex = pub(delivery.search)
  const first = (q: string) => searchContent(index, q, {limit: 5, within: true}).map(h => h.ref)
  test('finds by designation, stated place and Chinese name', () => {
    expect(first('Site-11')).toContain('scp-atlas:facility:site-11')
    expect(first('Lansing')).toContain('scp-atlas:facility:site-11')
    expect(first('兰辛')).toContain('scp-atlas:facility:site-11')
  })
})
