// The incident ledger: the fiction's dated events in orbcraft's EventLedger (sortable by date or casualties, cards or
// a table), each with a count of its evidence by relation (tallyLinks) and a link to its entry, where the pages it
// rests on are credited in full.
import {useCallback, useMemo, useState} from 'react'
import {ledgerComparisons, tallyLinks, type ContentEvent} from '@dajiaohuang/orbcraft/content'
import {EventLedger} from '@dajiaohuang/orbcraft/react/content'
import {loadChunk, useAsync} from '../data/load'
import {world, YEARS} from '../data/world'
import {t, tx, type Language} from '../i18n'
import {navigate, onLink} from '../router'

const entryHref = (event: ContentEvent) => `/e/${encodeURIComponent(event.id)}`

export default function LedgerPage({language}: {language: Language}) {
  const {value: pack, error} = useAsync(() => loadChunk('events'), [])
  const [kind, setKind] = useState('all')
  const claims = useMemo(() => new Map((pack?.claims ?? []).map(c => [c.id, c])), [pack])
  const actions = useCallback((event: ContentEvent) => {
    const tally = tallyLinks(event.claims.flatMap(id => claims.get(id)?.links ?? []))
    return <p className="ledger-actions small">
      <span className="muted">{tx(world.registry.eventKinds.get(event.kind)?.label, language)}</span>{' · '}
      <span title={t('evidence', language)}>{t('supports', language)} {tally.supports} · {t('contradicts', language)} {tally.contradicts} · {t('contextualizes', language)} {tally.contextualizes}</span>{' · '}
      <a href={entryHref(event)} onClick={onLink}>{language === 'zh' ? '证据与来源' : 'Evidence and sources'}</a>
    </p>
  }, [claims, language])
  if (error) return <div className="list-page"><h1>{t('ledger', language)}</h1><p className="empty">{language === 'zh' ? '暂无事件。' : 'No incidents yet.'}</p></div>
  if (!pack) return <p className="empty">{t('loading', language)}</p>
  document.title = `${t('ledger', language)} · ${t('title', language)}`
  const events = pack.events ?? []
  const kinds = [...new Set(events.map(e => e.kind))]
  const shown = kind === 'all' ? events.length : events.filter(e => e.kind === kind).length
  return (
    <div className="list-page">
      <h1>{t('ledger', language)} <span className="muted small">{shown}</span></h1>
      <p className="badges"><span className="badge fiction">{t('fiction', language)}</span></p>
      <p className="muted small">{language === 'zh'
        ? 'SCP Wiki 各页面给出的故事内事件，按年份排列。不同页面可能相互矛盾：每条都列出证据链与来源。被涂黑的年份以可能的区间表示。'
        : 'In-story incidents as SCP Wiki pages date them. Pages may disagree: each row keeps its evidence and sources. Masked years are shown as the range they can still be.'}</p>
      <div className="filters">
        <select value={kind} onChange={e => setKind(e.target.value)} aria-label={t('kind', language)}>
          <option value="all">{t('all', language)}</option>
          {kinds.map(k => <option key={k} value={k}>{tx(world.registry.eventKinds.get(k)?.label, language)}</option>)}
        </select>
      </div>
      <EventLedger className="ledger" events={events} kinds={kind === 'all' ? undefined : [kind]} axis={YEARS} language={language}
        initialComparison={ledgerComparisons(events).find(c => c.metric === 'casualties')?.key}
        labels={{sortAge: t('sortAge', language), sortSeverity: t('sortSeverity', language)}}
        onSelect={event => navigate(entryHref(event))} renderActions={actions} />
    </div>
  )
}
