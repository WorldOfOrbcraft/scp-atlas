// Search box: the index (orbcraft.search/v1) is fetched when the box is first focused; hits link to entry pages.
import {useEffect, useRef, useState} from 'react'
import {searchContent, type SearchHit} from '@dajiaohuang/orbcraft/content'
import {loadOutline, loadSearchIndex} from './data/load'
import {t, tx, type Language} from './i18n'
import {navigate} from './router'
import type {ContentPack} from '@dajiaohuang/orbcraft/content'

export const idOfRef = (ref: string) => ref.slice(ref.indexOf(':', ref.indexOf(':') + 1) + 1)

export function SearchBox({language}: {language: Language}) {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [outline, setOutline] = useState<ContentPack>()
  const [index, setIndex] = useState<Awaited<ReturnType<typeof loadSearchIndex>>>()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const warm = () => {
    loadSearchIndex().then(setIndex, () => {})
    loadOutline().then(setOutline, () => {})
  }
  useEffect(() => {
    if (!index || !query.trim()) {setHits([]); return}
    setHits(searchContent(index, query, {limit: 12, within: true}))
  }, [index, query])
  useEffect(() => {
    const close = (event: PointerEvent) => {if (!box.current?.contains(event.target as Node)) setOpen(false)}
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [])
  const label = (ref: string) => {
    const entity = outline?.entities?.find(e => e.ref === ref)
    if (entity) return tx(entity.name, language)
    const event = outline?.events?.find(e => e.ref === ref)
    return event ? tx(event.title, language) : idOfRef(ref)
  }
  const go = (hit: SearchHit) => {setOpen(false); setQuery(''); navigate(`/e/${encodeURIComponent(idOfRef(hit.ref))}`)}
  return (
    <div className="search" ref={box}>
      <input type="search" value={query} placeholder={t('searchPlaceholder', language)} aria-label={t('search', language)}
        onFocus={() => {warm(); setOpen(true)}} onChange={e => {setQuery(e.target.value); setOpen(true)}}
        onKeyDown={e => {if (e.key === 'Enter' && hits[0]) go(hits[0]); if (e.key === 'Escape') setOpen(false)}} />
      {open && query.trim() && (
        <ul className="hits" role="listbox">
          {!index && <li className="muted">{t('loading', language)}</li>}
          {index && !hits.length && <li className="muted">{t('noResults', language)}</li>}
          {hits.map(hit => <li key={hit.ref}><button onClick={() => go(hit)}>{label(hit.ref)}<span className="muted"> · {hit.kind?.replace('entity:', '')}</span></button></li>)}
        </ul>
      )}
    </div>
  )
}
