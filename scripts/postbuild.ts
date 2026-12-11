// After vite build, before precompression (orbcraft-site precompress): the home page's first screen against its
// budget, at Brotli quality 11 as it is served. Orbcraft has no post-build budget over Vite's manifest yet
// (docs/library-needs.md).
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {brotliCompressSync, constants} from 'node:zlib'

const DIST = join(import.meta.dir, '..', 'dist')
const FIRST_SCREEN_BUDGET = 160 * 1024

// The home page's first screen: the entry and its static imports, and the map page chunk with its static imports
// (the home route imports it at once), from Vite's manifest, before the files move.
type Chunk = {file: string; name?: string; imports?: string[]; css?: string[]; isEntry?: boolean}
const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf8')) as Record<string, Chunk>
const files = new Set<string>()
const visit = (key: string) => {
  const chunk = manifest[key]
  if (!chunk || files.has(chunk.file)) return
  files.add(chunk.file)
  for (const css of chunk.css ?? []) files.add(css)
  for (const next of chunk.imports ?? []) visit(next)
}
for (const [key, chunk] of Object.entries(manifest)) if (chunk.isEntry) visit(key)
const mapKey = Object.keys(manifest).find(key => manifest[key].file.includes('/MapPage-'))
if (!mapKey) throw Error('no MapPage chunk in the manifest')
visit(mapKey)
let first = 0
for (const file of files) if (/\.(js|css)$/.test(file)) first += brotliCompressSync(readFileSync(join(DIST, file)), {params: {[constants.BROTLI_PARAM_QUALITY]: 11}}).length
console.log(`home first screen (entry + map page, ${files.size} files): ${(first / 1024).toFixed(1)} KB brotli of ${FIRST_SCREEN_BUDGET / 1024} KB`)
if (first > FIRST_SCREEN_BUDGET) {console.error('first-screen budget exceeded'); process.exit(1)}

