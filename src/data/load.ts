// Loading what scripts/build-data.ts delivers. Content files are content-addressed (their name holds a digest) and
// fetched once per page view; the two encoded maps are Vite assets, stored gzipped by the build (vite.config.ts).
import {useEffect, useState} from 'react'
import {fillContentOutline, mergeContentPacks, type ContentPack} from '@dajiaohuang/orbcraft/content'
import delivery from '../generated/delivery.json'

const memo = new Map<string, Promise<unknown>>()
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let found = memo.get(key) as Promise<T> | undefined
  if (!found) {
    found = load()
    found.catch(() => memo.delete(key))
    memo.set(key, found)
  }
  return found
}
async function json<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
  return response.json() as Promise<T>
}

/** Bytes of an encoded map, inflated when the build stored it gzipped (the dev server serves it plain). */
export async function binary(url: string): Promise<Uint8Array> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export const loadOutline = () => once('outline', () => json<ContentPack>(delivery.outline))
export const loadSearchIndex = () => once('search', () => json<import('@dajiaohuang/orbcraft/content').SearchIndex>(delivery.search))
export const loadChunk = (id: string) => once(`chunk:${id}`, () => {
  const url = (delivery.chunks as Record<string, string>)[id]
  if (!url) return Promise.reject(Error(`no chunk ${id}`))
  return json<ContentPack>(url)
})
/** The chunk that holds an item (by ref), per the manifest index. */
export const chunkOfRef = (ref: string): string | undefined => (delivery.index as Record<string, string>)[ref]

/** The full pack: every chunk merged (credits page, ledger). */
export const loadFullPack = () => once('full', async () => {
  const chunks = await Promise.all(Object.keys(delivery.chunks).map(loadChunk))
  return mergeContentPacks('scp-atlas', chunks).pack
})
/** The outline filled with the chunks that hold these refs: entities, their claims and sources. */
export async function loadFilled(refs: readonly string[]): Promise<ContentPack> {
  const outline = await loadOutline()
  const ids = [...new Set(refs.map(chunkOfRef).filter((id): id is string => !!id)), 'relations'].filter(id => id in delivery.chunks)
  const chunks = await Promise.all(ids.map(loadChunk))
  return fillContentOutline(outline, chunks).pack
}

export function useAsync<T>(load: () => Promise<T>, deps: readonly unknown[]): {value?: T; error?: Error} {
  const [state, setState] = useState<{value?: T; error?: Error}>({})
  useEffect(() => {
    let live = true
    setState({})
    load().then(value => live && setState({value}), error => live && setState({error}))
    return () => {live = false}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}
