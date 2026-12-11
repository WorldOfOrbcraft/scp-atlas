// Fetches SCP Wiki pages for drafting and attribution. For each slug it keeps, under .local/sources (not committed),
// the page HTML and its reader text, and records in content/sources.json (committed) what attribution needs: the
// page title, its URL, its authors (from the Crom API, which reads the wiki's attribution metadata), the revision
// number and the time it was last edited as the page footer gives them, and the day it was read.
//
//   bun scripts/sources/fetch.ts scp-3000 secure-facilities-locations ...   fetch these (skips slugs already kept)
//   bun scripts/sources/fetch.ts --file list.txt                             one slug a line
//   bun scripts/sources/fetch.ts --refresh scp-3000                          fetch again
//
// Requests go one at a time with a pause between them, so the wiki is not loaded.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')
const RAW = join(ROOT, '.local', 'sources', 'raw')
const PAGES = join(ROOT, '.local', 'sources', 'pages')
const REGISTRY = join(ROOT, 'content', 'sources.json')
const PAUSE_MS = 1500
const AGENT = 'Mozilla/5.0 (compatible; scp-atlas source check)'

export interface PageSource {
  slug: string
  title: string
  url: string
  authors: string[]
  /** Attribution kinds other than author, as Crom lists them (translator, rewrite, ...). */
  contributors?: {name: string; role: string}[]
  revision: number | null
  /** ISO time of the last edit, from the footer. */
  lastEdited: string | null
  accessed: string
  license: 'CC BY-SA 3.0'
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

export function readerText(html: string): string {
  const start = html.indexOf('id="page-content"'), end = html.indexOf('<div class="page-tags"')
  let body = html.slice(start < 0 ? 0 : start, end < 0 ? undefined : end)
  body = body.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '')
  body = body.replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>|<\/tr>|<\/blockquote>/g, '\n')
  body = body.replace(/<[^>]+>/g, '')
  body = body.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  return body.replace(/^id="page-content"[^>]*>/, '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim()
}

function footer(html: string): {revision: number | null; lastEdited: string | null; title: string} {
  const revision = /page revision:\s*(\d+)/.exec(html)
  const edited = /last edited:\s*<span class="odate time_(\d+)/.exec(html)
  const title = /<div id="page-title">\s*([\s\S]*?)\s*<\/div>/.exec(html)
  return {
    revision: revision ? Number(revision[1]) : null,
    lastEdited: edited ? new Date(Number(edited[1]) * 1000).toISOString() : null,
    title: title ? title[1].replace(/<[^>]+>/g, '').trim() : '',
  }
}

async function crom(slug: string): Promise<{title?: string; authors: string[]; contributors: {name: string; role: string}[]}> {
  const query = `{ page(url: "http://scp-wiki.wikidot.com/${slug}") { wikidotInfo { title } attributions { type user { name } } } }`
  const response = await fetch('https://api.crom.avn.sh/graphql', {method: 'POST', headers: {'content-type': 'application/json', 'user-agent': AGENT}, body: JSON.stringify({query})})
  if (!response.ok) throw Error(`crom ${slug}: HTTP ${response.status}`)
  const json = await response.json() as {data?: {page?: {wikidotInfo?: {title?: string}; attributions?: {type: string; user: {name: string}}[]}}}
  const page = json.data?.page
  const attributions = page?.attributions ?? []
  return {
    title: page?.wikidotInfo?.title,
    authors: [...new Set(attributions.filter(a => a.type === 'AUTHOR' || a.type === 'SUBMITTER').map(a => a.user.name))],
    contributors: attributions.filter(a => a.type !== 'AUTHOR' && a.type !== 'SUBMITTER').map(a => ({name: a.user.name, role: a.type.toLowerCase()})),
  }
}

export function readRegistry(): Record<string, PageSource> {
  return existsSync(REGISTRY) ? JSON.parse(readFileSync(REGISTRY, 'utf8')) : {}
}

async function main() {
  const args = process.argv.slice(2)
  const refresh = args.includes('--refresh')
  const fileAt = args.indexOf('--file')
  let slugs = args.filter((arg, i) => !arg.startsWith('--') && i !== fileAt + 1)
  if (fileAt >= 0) slugs = slugs.concat(readFileSync(args[fileAt + 1], 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#')))
  mkdirSync(RAW, {recursive: true}); mkdirSync(PAGES, {recursive: true})
  const registry = readRegistry()
  const today = new Date().toISOString().slice(0, 10)
  let fetched = 0
  for (const slug of [...new Set(slugs)]) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {console.error(`skip ${slug}: not a page slug`); continue}
    if (!refresh && registry[slug] && existsSync(join(PAGES, `${slug}.txt`))) continue
    if (fetched++) await sleep(PAUSE_MS)
    const response = await fetch(`https://scp-wiki.wikidot.com/${slug}`, {headers: {'user-agent': AGENT}})
    if (!response.ok) {console.error(`${slug}: HTTP ${response.status}`); continue}
    const html = await response.text()
    writeFileSync(join(RAW, `${slug}.html`), html)
    const text = readerText(html)
    writeFileSync(join(PAGES, `${slug}.txt`), text)
    const foot = footer(html)
    let people: Awaited<ReturnType<typeof crom>> = {authors: [], contributors: []}
    try {people = await crom(slug)} catch (error) {console.error(String(error))}
    registry[slug] = {
      slug, title: people.title || foot.title || slug, url: `https://scp-wiki.wikidot.com/${slug}`,
      authors: people.authors, ...(people.contributors.length ? {contributors: people.contributors} : {}),
      revision: foot.revision, lastEdited: foot.lastEdited, accessed: today, license: 'CC BY-SA 3.0',
    }
    console.log(`${slug}: ${text.length} chars, rev ${foot.revision}, ${people.authors.join(', ') || 'no author listed'}`)
  }
  const sorted = Object.fromEntries(Object.entries(registry).sort(([a], [b]) => a.localeCompare(b, 'en', {numeric: true})))
  writeFileSync(REGISTRY, JSON.stringify(sorted, null, 1) + '\n')
}

if (import.meta.main) await main()
