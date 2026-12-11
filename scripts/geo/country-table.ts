// One-off: writes content/geo/countries.json, the Chinese name, ISO codes, continent and subregion of each country of
// world-atlas's countries-50m (Natural Earth 4.1.0), taken from Natural Earth 5.1.2's admin-0 table (public domain).
// Needs the two Natural Earth GeoJSON files in .local/ne (see docs/licensing.md); the result is committed.
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
type Props = Record<string, string | number | null>
const read = (path: string) => (JSON.parse(readFileSync(join(ROOT, path), 'utf8')).features as {properties: Props}[]).map(f => f.properties)
const ne4 = read('.local/ne/ne_50m_admin_0_countries.geojson'), ne5 = read('.local/ne/ne5.geojson')
const atlas = JSON.parse(readFileSync(join(ROOT, 'node_modules/world-atlas/countries-50m.json'), 'utf8')).objects.countries.geometries as {id?: string; properties: {name: string}}[]
const by4 = new Map(ne4.map(p => [p.NAME as string, p])), by5 = new Map(ne5.map(p => [p.ADM0_A3 as string, p]))
const table: Record<string, {a3: string; iso2: string | null; zh: string; continent: string; subregion: string}> = {}
for (const g of atlas) {
  const ALIASES: Record<string, string> = {eSwatini: 'Swaziland'}
  const p4 = by4.get(ALIASES[g.properties.name] ?? g.properties.name) ?? ne4.find(p => (p.NAME as string).toLowerCase() === g.properties.name.toLowerCase())
  if (!p4) throw Error(`no Natural Earth 4.1 row for ${g.properties.name}`)
  const p5 = by5.get(p4.ADM0_A3 as string)
  if (!p5?.NAME_ZH) throw Error(`no NAME_ZH for ${g.properties.name}`)
  const iso2 = p4.ISO_A2 === '-99' ? null : p4.ISO_A2 as string
  table[g.properties.name] = {a3: p4.ADM0_A3 as string, iso2, zh: p5.NAME_ZH as string, continent: p4.CONTINENT as string, subregion: p4.SUBREGION as string}
}
writeFileSync(join(ROOT, 'content/geo/countries.json'), JSON.stringify(table, null, 1) + '\n')
console.log(Object.keys(table).length, 'countries')
