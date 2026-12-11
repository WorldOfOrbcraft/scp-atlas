// Checks that the site's English texts are written in its own words: for every facility, entry and event, the longest
// run of consecutive words it shares with the SCP Wiki page(s) it cites. Runs of 10 words or more fail; 7 to 9 are
// listed for a look. Needs the page snapshots in .local/sources/pages (bun run sources:fetch); run before committing
// content. Names, designations and stated place names are short and do not reach these lengths.
import {existsSync, readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {Entry, Facility, StoryEvent} from '../src/data/model'

const ROOT = join(import.meta.dir, '..')
const FAIL = 10, LOOK = 7
const words = (text: string) => text.toLowerCase().replace(/[^a-z0-9█\- ]+/g, ' ').split(/\s+/).filter(Boolean)
const pageWords = new Map<string, Set<string>>()
function grams(slug: string, n: number): Set<string> {
  const key = `${slug}:${n}`
  let found = pageWords.get(key)
  if (found) return found
  const path = join(ROOT, '.local/sources/pages', `${slug}.txt`)
  const w = existsSync(path) ? words(readFileSync(path, 'utf8')) : []
  found = new Set<string>()
  for (let i = 0; i + n <= w.length; i++) found.add(w.slice(i, i + n).join(' '))
  pageWords.set(key, found)
  return found
}
function longestShared(text: string, slugs: readonly string[]): {length: number; run: string} {
  const w = words(text)
  let best = {length: 0, run: ''}
  for (let n = LOOK; n <= Math.min(w.length, 40); n++) {
    let hit = ''
    for (let i = 0; i + n <= w.length && !hit; i++) {
      const gram = w.slice(i, i + n).join(' ')
      if (slugs.some(slug => grams(slug, n).has(gram))) hit = gram
    }
    if (!hit) break
    best = {length: n, run: hit}
  }
  return best
}

const items: {id: string; text: string; slugs: string[]}[] = []
const facilities: Facility[] = existsSync(join(ROOT, 'content/facilities.json')) ? JSON.parse(readFileSync(join(ROOT, 'content/facilities.json'), 'utf8')) : []
for (const f of facilities) items.push({id: f.id, text: f.summary.en, slugs: f.sources})
for (const dir of ['entries', 'events']) {
  const path = join(ROOT, 'content', dir)
  if (!existsSync(path)) continue
  for (const file of readdirSync(path).filter(f => f.endsWith('.json'))) {
    const item = JSON.parse(readFileSync(join(path, file), 'utf8')) as Entry & StoryEvent
    if (dir === 'entries') items.push({id: item.id, text: `${item.summary.en}\n${item.body.en}\n${(item.notes ?? []).map(n => n.en).join('\n')}`, slugs: item.sources})
    else for (const e of item.evidence) items.push({id: item.id, text: `${item.summary.en}\n${e.says.en}`, slugs: [e.source]})
  }
}
let failed = 0
for (const item of items) {
  // Paragraph by paragraph, so a run never spans two of them.
  for (const part of item.text.split(/\n+/)) {
    const {length, run} = longestShared(part, item.slugs)
    if (length >= FAIL) {failed++; console.log(`FAIL ${item.id}: ${length} words: "${run}"`)}
    else if (length >= LOOK) console.log(`look ${item.id}: ${length} words: "${run}"`)
  }
}
console.log(`${items.length} texts checked, ${failed} over ${FAIL - 1} shared words`)
if (failed) process.exit(1)
