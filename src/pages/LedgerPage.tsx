import {Badge} from '@dajiaohuang/orbcraft/react/ui'
// The incident ledger: the fiction's dated events in orbcraft's EventLedger (sortable by date or casualties, cards or
// a table, with the ledger's own filter by kind), each with a count of its evidence by relation (tallyLinks) and a
// link to its entry, where the pages it rests on are credited in full.
import {useCallback, useMemo} from 'react'
import {ledgerComparisons, tallyLinks, type ContentEvent} from '@dajiaohuang/orbcraft/content'
import {EventLedger} from '@dajiaohuang/orbcraft/react/content'
import {loadChunk, useAsync} from '../data/load'
import {world, YEARS} from '../data/world'
import {t, tx, type Language} from '../i18n'
import {navigate, onLink} from '../router'

const entryHref = (event: ContentEvent) => `/e/${encodeURIComponent(event.id)}`

export default function LedgerPage({language}: {language: Language}) {
  const {value: pack, error} = useAsync(() => loadChunk('events'), [])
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
  return (
    <div className="list-page">
      <h1>{t('ledger', language)}</h1>
      <p className="badges"><Badge tone="illustrative">{t('fiction', language)}</Badge></p>
      <p className="muted small">{language === 'zh'
        ? 'SCP Wiki 各页面给出的故事内事件，按年份排列。不同页面可能相互矛盾：每条都列出证据链与来源。被涂黑的年份以可能的区间表示。'
        : 'In-story incidents as SCP Wiki pages date them. Pages may disagree: each row keeps its evidence and sources. Masked years are shown as the range they can still be.'}</p>
      <EventLedger className="ledger" events={events} kindFilter={{registry: world.registry}} renderControls={({defaults, state}) => <>
          {defaults}
          <p role="status" className="muted small">
            {state.kinds?.length ? events.filter(event => state.kinds?.includes(event.kind)).length : events.length} / {events.length}
          </p>
        </>} axis={YEARS} language={language}
        initialComparison={ledgerComparisons(events).find(c => c.metric === 'casualties')?.key}
        labels={{sortAge: t('sortAge', language), sortSeverity: t('sortSeverity', language)}}
        onSelect={event => navigate(entryHref(event))} renderActions={actions} />
    </div>
  )
}
