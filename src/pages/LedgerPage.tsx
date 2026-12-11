// The incident ledger: the fiction's dated events, ordered by date or by casualties (orbcraft buildLedger), each with
// a count of its evidence by relation (tallyLinks) and the pages it rests on.
import {useState} from 'react'
import {buildLedger, ledgerComparisons, tallyLinks, type LedgerSort} from '@dajiaohuang/orbcraft/content'
import {loadChunk, useAsync} from '../data/load'
import {world} from '../data/world'
import {t, tx, type Language} from '../i18n'
import {onLink} from '../router'
import {formatYears} from './EntryPage'

export default function LedgerPage({language}: {language: Language}) {
  const {value: pack, error} = useAsync(() => loadChunk('events'), [])
  const [sort, setSort] = useState<LedgerSort>('age')
  const [kind, setKind] = useState('all')
  if (error) return <div className="list-page"><h1>{t('ledger', language)}</h1><p className="empty">{language === 'zh' ? '暂无事件。' : 'No incidents yet.'}</p></div>
  if (!pack) return <p className="empty">{t('loading', language)}</p>
  document.title = `${t('ledger', language)} · ${t('title', language)}`
  const events = pack.events ?? []
  const comparison = ledgerComparisons(events).find(c => c.metric === 'casualties')
  const rows = buildLedger(events, {sort, comparison: comparison?.key, kinds: kind === 'all' ? undefined : [kind]}).reverse()
  const claims = new Map(pack.claims.map(c => [c.id, c]))
  const kinds = [...new Set(events.map(e => e.kind))]
  return (
    <div className="list-page">
      <h1>{t('ledger', language)} <span className="muted small">{rows.length}</span></h1>
      <p className="badges"><span className="badge fiction">{t('fiction', language)}</span></p>
      <p className="muted small">{language === 'zh'
        ? 'SCP Wiki 各页面给出的故事内事件，按年份排列。不同页面可能相互矛盾：每条都列出证据链与来源。被涂黑的年份以可能的区间表示。'
        : 'In-story incidents as SCP Wiki pages date them. Pages may disagree: each row keeps its evidence and sources. Masked years are shown as the range they can still be.'}</p>
      <div className="filters">
        <select value={kind} onChange={e => setKind(e.target.value)} aria-label={t('kind', language)}>
          <option value="all">{t('all', language)}</option>
          {kinds.map(k => <option key={k} value={k}>{tx(world.registry.eventKinds.get(k)?.label, language)}</option>)}
        </select>
        <select value={sort} onChange={e => setSort(e.target.value as LedgerSort)} aria-label="Sort">
          <option value="age">{t('sortAge', language)}</option>
          {comparison && <option value="severity">{t('sortSeverity', language)}</option>}
        </select>
      </div>
      <table className="ledger">
        <thead><tr><th>{t('when', language)}</th><th>{language === 'zh' ? '事件' : 'Incident'}</th><th>{t('kind', language)}</th><th>{t('evidence', language)}</th></tr></thead>
        <tbody>
          {rows.map(({event}) => {
            const tally = tallyLinks(event.claims.flatMap(id => claims.get(id)?.links ?? []))
            return (
              <tr key={event.id}>
                <td className="nowrap">{formatYears(event.time)}</td>
                <td><a href={`/e/${encodeURIComponent(event.id)}`} onClick={onLink}>{tx(event.title, language)}</a>{event.summary && <div className="muted small">{tx(event.summary, language)}</div>}</td>
                <td className="small">{tx(world.registry.eventKinds.get(event.kind)?.label, language)}</td>
                <td className="small nowrap">+{tally.supports} −{tally.contradicts} ~{tally.contextualizes}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
