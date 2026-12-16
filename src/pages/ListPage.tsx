import {Badge} from '@dajiaohuang/orbcraft/react/ui'
// Lists of the outline's entities: facilities (grouped by country) or the other entries (by type), with a filter.
import {useMemo, useState} from 'react'
import type {ContentEntity} from '@dajiaohuang/orbcraft/content'
import {loadOutline, useAsync} from '../data/load'
import {world} from '../data/world'
import {t, tx, type Language} from '../i18n'
import {onLink} from '../router'

const sortKey = (e: ContentEntity) => String(e.attributes?.designation ?? e.name.en).replace(/\d+/g, d => d.padStart(6, '0'))

export default function ListPage({kind, language}: {kind: 'facility' | 'entries'; language: Language}) {
  const {value: outline, error} = useAsync(loadOutline, [])
  const [filter, setFilter] = useState('')
  const [type, setType] = useState('all')
  const items = useMemo(() => (outline?.entities ?? [])
    .filter(e => kind === 'facility' ? e.type === 'facility' : e.type !== 'facility')
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b))), [outline, kind])
  if (error) return <p className="empty">{String(error)}</p>
  if (!outline) return <p className="empty">{t('loading', language)}</p>
  document.title = `${t(kind === 'facility' ? 'facilities' : 'entries', language)} · ${t('title', language)}`
  const types = [...new Set(items.map(e => e.type))]
  const q = filter.trim().toLowerCase()
  const shown = items.filter(e => (type === 'all' || e.type === type) && (!q || [e.name.en, e.name.zh, e.summary?.en, e.summary?.zh, e.attributes?.stated].flat().some(s => typeof s === 'string' && s.toLowerCase().includes(q))))
  const groupOf = (e: ContentEntity) => kind === 'facility'
    ? String(e.attributes?.country ?? '') || (language === 'zh' ? '位置涂黑或不在地球上' : 'Redacted or off Earth')
    : tx(world.registry.entityTypes.get(e.type)?.label, language)
  const groups = new Map<string, ContentEntity[]>()
  for (const e of shown) {const g = groupOf(e); groups.set(g, [...(groups.get(g) ?? []), e])}
  return (
    <div className="list-page">
      <h1>{t(kind === 'facility' ? 'facilities' : 'entries', language)} <span className="muted small">{shown.length}</span></h1>
      <p className="badges"><Badge tone="illustrative">{t('fiction', language)}</Badge></p>
      <div className="filters">
        <input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder={language === 'zh' ? '筛选…' : 'Filter…'} aria-label="Filter" />
        {kind === 'entries' && types.length > 1 && (
          <select value={type} onChange={e => setType(e.target.value)} aria-label={t('kind', language)}>
            <option value="all">{t('all', language)}</option>
            {types.map(x => <option key={x} value={x}>{tx(world.registry.entityTypes.get(x)?.label, language)}</option>)}
          </select>
        )}
      </div>
      {[...groups].sort(([a], [b]) => a.localeCompare(b)).map(([group, list]) => (
        <section key={group}>
          <h2>{group} <span className="muted small">{list.length}</span></h2>
          <ul className="cards">
            {list.map(e => (
              <li key={e.ref}>
                <a href={`/e/${encodeURIComponent(e.id)}`} onClick={onLink}><strong>{tx(e.name, language)}</strong></a>
                {typeof e.attributes?.objectClass === 'string' && <span className="muted small"> · {e.attributes.objectClass}</span>}
                {kind === 'facility' && typeof e.attributes?.stated === 'string' && <span className="muted small"> · “{e.attributes.stated}”</span>}
                {e.summary && <p className="small">{tx(e.summary, language)}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
