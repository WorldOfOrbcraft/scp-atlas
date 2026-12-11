// Moves reviewed writer drafts from .local/drafts/out into content/: entries to content/entries/<id>.json, events to
// content/events/<id>.json. Normalises what writers vary on (country names to Natural Earth's, empty lists dropped,
// facility ids lower-cased) and refuses drafts that miss required fields. `bun scripts/import-drafts.ts [--force]`
// (without --force an existing content file is kept).
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import type {Entry, PlaceNote, StoryEvent} from '../src/data/model'

const ROOT = join(import.meta.dir, '..')
const FORCE = process.argv.includes('--force')
const COUNTRY: Record<string, string> = {
  'United States': 'United States of America', USA: 'United States of America', US: 'United States of America', 'U.S.': 'United States of America',
  UK: 'United Kingdom', England: 'United Kingdom', Scotland: 'United Kingdom', Wales: 'United Kingdom', 'Northern Ireland': 'United Kingdom',
  'Russian Federation': 'Russia', 'South Korea': 'South Korea', 'Republic of Korea': 'South Korea', 'Czech Republic': 'Czechia',
  'Democratic Republic of the Congo': 'Dem. Rep. Congo', 'DR Congo': 'Dem. Rep. Congo', 'Bosnia and Herzegovina': 'Bosnia and Herz.',
}
const names = new Set(Object.keys(JSON.parse(readFileSync(join(ROOT, 'content/geo/countries.json'), 'utf8'))))
const problems: string[] = []

function place(p: PlaceNote, who: string): PlaceNote {
  const country = p.country ? COUNTRY[p.country] ?? p.country : null
  if (country && !names.has(country)) problems.push(`${who}: unknown country "${p.country}"`)
  if (p.position && (!Array.isArray(p.position) || p.position.length !== 2)) problems.push(`${who}: bad position`)
  const position = p.position ? [Number(p.position[0].toFixed(3)), Number(p.position[1].toFixed(3))] as [number, number] : null
  return {stated: p.stated, label: p.label, position, precision: position ? p.precision : null, country: position ? country : null, sources: p.sources}
}
const text = (t: {en?: string; zh?: string} | undefined, who: string, field: string) => {
  if (!t?.en?.trim() || !t?.zh?.trim()) problems.push(`${who}: ${field} needs en and zh`)
  return t as {en: string; zh: string}
}

let imported = 0
for (const [dir, kind] of [['entries', 'entry'], ['events', 'event']] as const) {
  const from = join(ROOT, '.local/drafts/out', dir), to = join(ROOT, 'content', dir)
  if (!existsSync(from)) continue
  mkdirSync(to, {recursive: true})
  for (const file of readdirSync(from).filter(f => f.endsWith('.json')).sort()) {
    let draft: Entry & StoryEvent
    try {draft = JSON.parse(readFileSync(join(from, file), 'utf8'))} catch (e) {problems.push(`${file}: ${e}`); continue}
    const target = join(to, `${draft.id}.json`)
    if (existsSync(target) && !FORCE) continue
    const before = problems.length
    let out: Entry | StoryEvent
    if (kind === 'entry') {
      const e = draft as Entry
      out = {
        id: e.id, type: e.type, ...(e.designation ? {designation: e.designation} : {}), name: text(e.name, e.id, 'name'),
        ...(e.objectClass ? {objectClass: e.objectClass} : {}), summary: text(e.summary, e.id, 'summary'), body: text(e.body, e.id, 'body'),
        ...(e.places?.length ? {places: e.places.map(p => place(p, e.id))} : {}),
        ...(e.heldAt?.length ? {heldAt: e.heldAt.map(s => s.toLowerCase())} : {}),
        ...(e.related?.length ? {related: e.related.map(s => s.toLowerCase())} : {}),
        ...(e.notes?.length ? {notes: e.notes} : {}),
        sources: e.sources,
      }
    } else {
      const ev = draft as StoryEvent
      if (!ev.date || !(ev.date.from <= ev.date.to)) problems.push(`${ev.id}: date needs from <= to`)
      out = {
        id: ev.id, kind: ev.kind, title: text(ev.title, ev.id, 'title'), summary: text(ev.summary, ev.id, 'summary'), date: ev.date,
        place: ev.place ? place(ev.place, ev.id) : null, participants: ev.participants ?? [],
        evidence: (ev.evidence ?? []).map(x => ({source: x.source, says: text(x.says, ev.id, 'evidence'), relation: x.relation ?? 'supports'})),
        confidence: ev.confidence ?? 'medium',
      }
    }
    if (problems.length > before) continue
    writeFileSync(target, JSON.stringify(out, null, 1) + '\n')
    imported++
  }
}
console.log(`${imported} imported`)
if (problems.length) {console.log(problems.join('\n')); process.exitCode = 1}
