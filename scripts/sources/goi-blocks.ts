// Splits the reader text of "Groups of Interest" into one block per main group (the names of its table of contents),
// for the writers: .local/drafts/goi-blocks.json. Not part of the build.
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
const lines = readFileSync(join(ROOT, '.local/sources/pages/groups-of-interest.txt'), 'utf8').split('\n').map(l => l.trim())
const start = lines.indexOf('Alphabetical Order'), end = lines.indexOf('Additional Groups of Interest')
const names = lines.slice(start + 3, end).filter(Boolean)
// Headings follow the table of contents; take the first occurrence after it.
const at: number[] = []
// The briefs begin after the three sorted lists; the first brief is the first group named just before an "Overview:" line.
const firstOverview = lines.findIndex(l => l.startsWith('Overview:'))
let from = Math.max(end + 1, firstOverview - 12)
for (const name of names) {
  let i = lines.findIndex((l, j) => j >= from && (l === name || l === name.replace(/^The /, 'The ') || l.replace(/^The /, '') === name.replace(/^The /, '')))
  if (i < 0) i = lines.findIndex((l, j) => j >= from && l.startsWith(name.replace(/^The /, '').replace(/\s*\(.*$/, '')) && l.length < name.length + 12)
  at.push(i)
  if (i > 0) from = i + 1
}
// A heading the ordered pass missed (sorted differently on the page): look for it anywhere among the briefs.
for (let k = 0; k < names.length; k++) if (at[k] < 0) at[k] = lines.findIndex((l, j) => j >= firstOverview - 12 && l.startsWith(names[k].replace(/^The /, '').replace(/\s*[(,].*$/, '')) && l.length < names[k].length + 12 && lines[j + 1]?.startsWith('GoI'))
const blocks = names.map((name, k) => {
  if (at[k] < 0) return {name, text: ''}
  const stop = Math.min(...at.filter(i => i > at[k]), lines.length)
  return {name, text: lines.slice(at[k] + 1, Math.min(stop, at[k] + 60)).filter(l => l.length > 2).join('\n').slice(0, 6000)}
})
writeFileSync(join(ROOT, '.local/drafts/goi-blocks.json'), JSON.stringify(blocks, null, 1))
console.log(blocks.length, 'groups;', blocks.filter(b => !b.text).map(b => b.name).join(', ') || 'all found', ';', blocks.map(b => b.text.length).join(' '))
