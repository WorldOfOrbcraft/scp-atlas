// Splits the reader text of "Secure Facilities Locations" into one block per facility (designation, the location line
// as stated, the description that follows), for the writers: .local/drafts/facility-blocks.json. Not part of the build.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
const lines = readFileSync(join(ROOT, '.local/sources/pages/secure-facilities-locations.txt'), 'utf8').split('\n').map(l => l.trim())
const HEADING = /^(SITE|AREA)[-‑ ][\w\-‑θ⌘]+(\s*\([^)]*\))?$/i
const blocks: {designation: string; stated: string; text: string}[] = []
for (let i = 0; i < lines.length; i++) {
  if (!lines[i].startsWith('Location:')) continue
  let designation = ''
  for (let b = i - 1; b >= Math.max(0, i - 5); b--) if (HEADING.test(lines[b])) {designation = lines[b]; break}
  if (!designation) continue
  const text: string[] = []
  for (let k = i + 1; k < lines.length && text.length < 8; k++) {
    if (lines[k].startsWith('Location:') || HEADING.test(lines[k])) break
    if (lines[k].length > 40) text.push(lines[k])
  }
  blocks.push({designation: designation.replace(/‑/g, '-'), stated: lines[i].slice(9).trim(), text: text.join('\n')})
}
mkdirSync(join(ROOT, '.local/drafts'), {recursive: true})
writeFileSync(join(ROOT, '.local/drafts/facility-blocks.json'), JSON.stringify(blocks, null, 1))
console.log(blocks.length, 'facilities;', blocks.filter(b => !/REDACTED|EXPUNGED|Unknown|N\/A/i.test(b.stated)).length, 'with a stated place')
